// Ember Ridge GP — the rival drivers.
// One clear job: decide what each AI car does each frame. A driver aims
// at a point ahead on the racing line, brakes for the corner it can see
// coming, ducks aside for a slower car ahead, and gets a small pace
// adjustment that keeps the field bunched — a close field all race, not
// a procession. The same steering is reused as an autopilot for the
// staged screenshots and for the player's car during attract mode.

import { AI } from './config.js';
import { pointAt } from './track.js';
import { mulberry32 } from './random.js';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createDriver(def, seed) {
  return {
    def,
    rng: mulberry32(seed),
    // Each driver holds their own line: a fixed lateral offset from the
    // centreline, so the three rivals fan out instead of queuing.
    lineOffset: (def.id.charCodeAt(0) % 3 - 1) * 26,
    wobble: 0,
    targetSpeed: 400,
  };
}

// Steer + pedals for a car chasing the racing line. `progress` is the
// car's lap progress, `speed` its current speed, `race` the race state
// (for the car ahead and the leader's distance).
export function autopilot(car, driver, track, race) {
  const lookahead = AI.lookaheadBase + car.speed * AI.lookaheadSpeed;
  const target = pointAt(track, car.lapProgress + lookahead);

  // A driver drifts gently across their line; the wobble is seeded, so
  // the same race always plays the same way from the same seed.
  driver.wobble += (driver.rng() - 0.5) * 0.12;
  driver.wobble = clamp(driver.wobble, -1, 1);
  const lateral = driver.lineOffset + driver.wobble * 14;

  // Duck aside when a slower car is right ahead on a straight, instead
  // of ramming it. In a corner, hold the line: a swerve there runs
  // wide off the ribbon.
  let avoid = 0;
  const aheadTurn = race
    ? Math.abs(wrapAngle(pointAt(track, car.lapProgress + 150).angle - pointAt(track, car.lapProgress + 50).angle))
    : 0;
  if (race && aheadTurn < 0.3) {
    for (const other of race.cars) {
      if (other === car || other.finished) continue;
      const ahead = other.raceDistance - car.raceDistance;
      if (ahead > 0 && ahead < AI.avoidDistance) {
        const dx = other.x - car.x;
        const dy = other.y - car.y;
        const side = dx * -Math.sin(car.angle) + dy * Math.cos(car.angle);
        avoid = side > 0 ? -AI.avoidLateral : AI.avoidLateral;
        break;
      }
    }
  }

  const nx = -Math.sin(target.angle);
  const ny = Math.cos(target.angle);
  const aimX = target.x + nx * (lateral + avoid);
  const aimY = target.y + ny * (lateral + avoid);
  const desired = Math.atan2(aimY - car.y, aimX - car.x);
  const steer = clamp(wrapAngle(desired - car.angle) * 3.0, -1, 1);
  // AI drivers never drift on purpose: capping the steer below the
  // drift threshold keeps the rear planted, so a correction never
  // becomes a slide off the ribbon. (The player may drift at will.)
  const cappedSteer = car.speed > 320 ? clamp(steer, -0.68, 0.68) : steer;

  // Corner speed: scan the road ahead for the tightest radius and brake
  // for it as soon as it is inside the braking distance — the same
  // discipline the player needs. The speed a bend allows comes from
  // the car's own maximum turn rate, so the car is never asked to turn
  // harder than it can.
  let cornerSpeed = AI.cornerSpeedMax;
  const maxTurnRate = 3.0 * 0.68;
  for (let s = 60; s <= AI.cornerSampleFar; s += 40) {
    const before = pointAt(track, car.lapProgress + s - 60);
    const after = pointAt(track, car.lapProgress + s + 60);
    const turn = Math.abs(wrapAngle(after.angle - before.angle));
    const radius = turn < 0.05 ? Infinity : 120 / turn;
    const speedAtCorner = clamp(
      radius * maxTurnRate * 0.9,
      AI.cornerSpeedMin,
      AI.cornerSpeedMax,
    );
    const brakingDistance = (car.speed * car.speed - speedAtCorner * speedAtCorner) / (2 * 880);
    if (s <= brakingDistance + 80) {
      cornerSpeed = Math.min(cornerSpeed, speedAtCorner);
    }
  }

  // Rubber-banding against the field average keeps the field close:
  // a car behind the average gains pace, the leader above it lifts.
  let targetSpeed = cornerSpeed;
  if (race) {
    const average = race.cars.reduce((sum, c) => sum + c.raceDistance, 0) / race.cars.length;
    const gap = average - car.raceDistance;
    const band = clamp(gap * AI.rubberBandPerMetre, AI.rubberBandMin, AI.rubberBandMax);
    targetSpeed = cornerSpeed * (1 + band) * (0.94 + (driver.def.skill ?? 0.9) * 0.06);
  }
  driver.targetSpeed = targetSpeed;

  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed * 1.12 ? 1 : 0;
  return { throttle, brake, steer: cappedSteer };
}
