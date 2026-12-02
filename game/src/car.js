// Ember Ridge GP — car physics.
// One clear job: how a car moves. Arcade handling with a real slide:
// the velocity vector lags the heading, so hard steering at speed breaks
// the rear loose (drift), and the grip that pulls the slide back in is
// what makes a corner reward braking early. Off the ribbon the car loses
// grip and top speed; a boost pad stretches both for a short while.

import { PHYSICS, RACE } from './config.js';
import { nearest } from './track.js';

export function createCar(def, x, y, angle) {
  return {
    def,
    name: def.name,
    color: def.color,
    dark: def.dark,
    light: def.light,
    silhouette: def.silhouette,
    isPlayer: !!def.isPlayer,
    x,
    y,
    angle,
    vx: 0,
    vy: 0,
    speed: 0,
    drifting: false,
    driftAmount: 0,
    offTrack: false,
    boost: 0,
    boostCooldown: 0,
    padCooldown: 0,
    // Race progress, maintained by the race module from nearest().
    raceDistance: 0,
    lap: 1,
    lapProgress: 0,
    checkpoint: false,
    prevProgress: 0,
    finished: false,
    finishTime: 0,
    lapTimes: [],
    lapStartTime: 0,
    bestLap: 0,
    position: 4,
    // The AI writes its lateral offset here; the renderer reads it.
    lateralOffset: 0,
  };
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

// One physics step. `control` is { throttle 0..1, brake 0..1, steer -1..1 }.
// Returns events the race turns into sound and particles.
export function stepCar(car, control, dt, track) {
  const events = { sparked: false, boosted: false, wentOffTrack: false };
  const wasOffTrack = car.offTrack;

  // Where am I on the track, and am I still on it?
  const near = nearest(track, car.x, car.y);
  car.offTrack = near.distance > track.halfWidth + 6;
  if (car.offTrack && !wasOffTrack) events.wentOffTrack = true;

  // Boost pads: crossing one with the cooldown clear lights the boost.
  if (car.padCooldown > 0) car.padCooldown -= dt;
  if (car.boostCooldown > 0) car.boostCooldown -= dt;
  if (car.padCooldown <= 0) {
    for (const pad of track.boostPads) {
      const d = Math.abs(near.progress - pad.progress);
      const wrapped = Math.min(d, track.totalLength - d);
      if (wrapped < pad.length / 2 && near.distance < track.halfWidth) {
        car.boost = PHYSICS.boostSeconds;
        car.padCooldown = 2;
        car.boostCooldown = 0.5;
        events.boosted = true;
        break;
      }
    }
  }
  if (car.boost > 0) car.boost -= dt;

  const boosting = car.boost > 0;
  const topSpeed = car.def.topSpeed
    * (car.offTrack ? PHYSICS.offTrackTopSpeedFactor : 1)
    * (boosting ? PHYSICS.boostTopSpeedFactor : 1);
  const accel = car.def.accel * (boosting ? PHYSICS.boostAccelFactor : 1);

  // Longitudinal: throttle, brake (or reverse from a standstill), drag.
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  let forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  if (control.throttle > 0 && forwardSpeed < topSpeed) {
    forwardSpeed += accel * control.throttle * dt * (1 - Math.max(0, forwardSpeed) / (topSpeed * 1.15));
  }
  if (control.brake > 0) {
    if (forwardSpeed > 12) forwardSpeed -= PHYSICS.brakeDecel * dt;
    else forwardSpeed = Math.max(forwardSpeed - accel * 0.6 * dt, -PHYSICS.reverseTopSpeed);
  }
  const drag = PHYSICS.drag * (car.offTrack ? PHYSICS.offTrackDrag : 1);
  forwardSpeed -= forwardSpeed * drag * dt;
  forwardSpeed -= Math.sign(forwardSpeed) * Math.min(Math.abs(forwardSpeed), PHYSICS.rollingDrag * dt);

  // Steering: rate scales with speed and grip; reversing flips it.
  const speedFactor = clamp(Math.abs(forwardSpeed) / PHYSICS.steerSpeedFloor, 0, 1);
  const gripFactor = car.offTrack ? PHYSICS.offTrackGripFactor : 1;
  const steerRate = control.steer * PHYSICS.steerRate * speedFactor * gripFactor
    * (forwardSpeed < 0 ? -1 : 1);
  car.angle += steerRate * dt;

  // Drift: hard steering at speed breaks the rear loose. While drifting
  // the lateral slide decays slowly (the car slides) instead of snapping
  // back, and the renderer draws sparks off the rear wheels.
  const wantDrift = Math.abs(control.steer) > PHYSICS.driftSteer
    && forwardSpeed > PHYSICS.driftMinSpeed
    && control.throttle > 0.2;
  car.drifting = wantDrift;
  car.driftAmount = clamp(car.driftAmount + (wantDrift ? dt * 3 : -dt * 4), 0, 1);

  // Rebuild velocity from the (possibly new) heading and the forward
  // speed, then let the old lateral slide decay at the grip rate.
  const newForwardX = Math.cos(car.angle);
  const newForwardY = Math.sin(car.angle);
  const lateralX = -newForwardY;
  const lateralY = newForwardX;
  let lateralSpeed = car.vx * lateralX + car.vy * lateralY;
  const grip = (wantDrift ? PHYSICS.driftGrip : PHYSICS.normalGrip) * car.def.grip;
  lateralSpeed *= Math.max(0, 1 - grip * dt);
  car.vx = newForwardX * forwardSpeed + lateralX * lateralSpeed;
  car.vy = newForwardY * forwardSpeed + lateralY * lateralSpeed;
  car.speed = Math.hypot(car.vx, car.vy);
  if (wantDrift && car.speed > 300) events.sparked = true;

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Lap progress from the centreline, with wrap handling so the distance
  // only ever grows while the car moves forward around the loop. The
  // step is clamped to what the car could actually have travelled: a
  // nearest-point jump (cutting across a corner's grass) can never bank
  // free progress.
  const progress = near.progress;
  let delta = progress - car.prevProgress;
  if (delta < -track.totalLength / 2) delta += track.totalLength;
  else if (delta > track.totalLength / 2) delta -= track.totalLength;
  const maxStep = Math.abs(car.speed) * dt + 30;
  delta = clamp(delta, -maxStep, maxStep);
  car.prevProgress = progress;
  car.raceDistance += delta;
  car.lapProgress = ((car.raceDistance % track.totalLength) + track.totalLength) % track.totalLength;
  if (car.lapProgress > track.totalLength * RACE.checkpointFraction) car.checkpoint = true;

  return events;
}

// Called by the race when a car crosses the line with its checkpoint set.
export function completeLap(car, raceTime) {
  const lapTime = raceTime - car.lapStartTime;
  car.lapTimes.push(lapTime);
  if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
  car.lap += 1;
  car.lapStartTime = raceTime;
  car.checkpoint = false;
}

// Simple circle push-apart between two cars, with a small speed trade.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = PHYSICS.carRadius * 2 - 2;
  if (dist >= min || dist === 0) return false;
  const push = (min - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const damp = 0.86;
  const ax = a.vx * damp;
  const ay = a.vy * damp;
  a.vx = b.vx * 0.3 + ax * 0.7;
  a.vy = b.vy * 0.3 + ay * 0.7;
  b.vx = ax * 0.3 + b.vx * 0.7;
  b.vy = ay * 0.3 + b.vy * 0.7;
  return true;
}

// Keep a point inside the world so a wild slide never leaves the map.
export function clampToWorld(car) {
  car.x = clamp(car.x, 30, 2570);
  car.y = clamp(car.y, 30, 1970);
}
