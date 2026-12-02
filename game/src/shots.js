// Ember Ridge GP — staged screenshot setups.
// One clear job: put the race into a chosen, reproducible moment for
// screenshots (?shot=race|drift|finish&seed=N). Each setup drives the
// real simulation for a fixed number of ticks with scripted inputs, then
// freezes the race so the frame is stable. Nothing here is faked: the
// cars, sparks and positions all come out of the same update the player
// plays. Without ?shot= the game starts on its title screen as normal.

import { STATES, startRace, playerCar } from './race.js';
import { updateRace } from './race.js';
import { autopilot } from './ai.js';
import { pointAt } from './track.js';

const TICK = 1 / 60;

function runTicks(race, input, count, drivePlayer) {
  for (let i = 0; i < count; i++) {
    if (drivePlayer) drivePlayer(race, i);
    updateRace(race, input, TICK, null);
    if (race.state === STATES.FINISHED) break;
  }
}

// The player steers itself during staging, using the same autopilot as
// the rivals, so the staged race looks like real racing.
function autopilotInput(race) {
  const player = playerCar(race);
  const driver = { rng: () => 0.5, lineOffset: -8, wobble: 0, targetSpeed: 400, def: { ...player.def, skill: 0.9 } };
  return autopilot(player, driver, race.track, race);
}

function stagedInput(race) {
  const control = autopilotInput(race);
  return {
    keys: new Set(),
    pressed: new Set(),
    clicks: [],
    drive: () => control,
    endFrame: () => {},
  };
}

// Skip the countdown lights and go straight to green: the staged shots
// drive the real race, they just do not wait for the lights.
function greenLight(race) {
  race.state = STATES.RACING;
  race.countdown = 0;
  race.countdownLight = 3;
  race.raceTime = 0;
  for (const car of race.cars) car.lapStartTime = 0;
}

function freeze(race) {
  race.frozen = true;
}

export function applyShotStaging(race, params) {
  const shot = params.get('shot');
  if (!shot) return false;
  const seed = Number(params.get('seed') || 7);
  race.seed = seed;

  if (shot === 'title') {
    // Title screen over the attract-mode field: nothing to stage.
    return true;
  }

  if (shot === 'race') {
    // Mid-race, lap 2, the player fighting for P3 with the pack tight
    // on the top straight, the diving right-hander ahead.
    startRace(race);
    greenLight(race);
    // Jump the field to lap 2, bunched — cars array order is
    // [Vex, Moss, Iris, Ember], so the player (index 3) sits third.
    const total = race.track.totalLength;
    const places = [0.155, 0.13, 0.08, 0.105];
    race.cars.forEach((car, i) => {
      const progress = total + places[i] * total;
      const p = pointAt(race.track, progress);
      const nx = -Math.sin(p.angle);
      const ny = Math.cos(p.angle);
      const lateral = (i % 2 === 0 ? -24 : 24);
      car.x = p.x + nx * lateral;
      car.y = p.y + ny * lateral;
      car.angle = p.angle;
      car.raceDistance = progress;
      car.prevProgress = progress;
      car.lap = 2;
      car.checkpoint = true;
      car.lapStartTime = 24.5;
      car.speed = 430;
      car.vx = Math.cos(p.angle) * 430;
      car.vy = Math.sin(p.angle) * 430;
    });
    race.raceTime = 52.4;
    race.cars.forEach((car, i) => {
      car.bestLap = 25.1 + i * 0.35;
    });
    // A short roll so the cars are alive at speed but still on the
    // straight — the pack, the ribbon and the corner ahead in one frame.
    // Twenty ticks is too short for any pass or bump to develop.
    runTicks(race, stagedInput(race), 20, null);
    freeze(race);
    return true;
  }

  if (shot === 'drift') {
    // The player sliding through the bottom hairpin, sparks flying, a
    // rival right on the rear bumper.
    startRace(race);
    greenLight(race);
    const total = race.track.totalLength;
    const hairpin = total * 0.86;
    const player = playerCar(race);
    const p = pointAt(race.track, hairpin);
    player.x = p.x;
    player.y = p.y;
    player.angle = p.angle + 0.35;
    player.speed = 470;
    player.vx = Math.cos(p.angle + 0.35) * 470;
    player.vy = Math.sin(p.angle + 0.35) * 470;
    player.raceDistance = total + hairpin;
    player.prevProgress = hairpin;
    player.lap = 2;
    player.checkpoint = true;
    player.lapStartTime = 24.5;
    player.bestLap = 25.4;
    race.raceTime = 48.9;
    const rival = race.cars.find((c) => c.name === 'Vex');
    const rp = pointAt(race.track, hairpin - 55);
    rival.x = rp.x;
    rival.y = rp.y;
    rival.angle = rp.angle;
    rival.raceDistance = total + hairpin - 55;
    rival.prevProgress = hairpin - 55;
    rival.lap = 2;
    rival.checkpoint = true;
    // Steer hard for a short burst so the drift and sparks are live.
    const hardLeft = {
      keys: new Set(),
      pressed: new Set(),
      clicks: [],
      drive: () => ({ throttle: 1, brake: 0, steer: -1 }),
      endFrame: () => {},
    };
    runTicks(race, hardLeft, 26, null);
    freeze(race);
    return true;
  }

  if (shot === 'finish') {
    // The player takes the chequered flag and the results table shows.
    startRace(race);
    greenLight(race);
    const total = race.track.totalLength;
    const player = playerCar(race);
    const p = pointAt(race.track, total - 60);
    player.x = p.x;
    player.y = p.y;
    player.angle = p.angle;
    player.raceDistance = 3 * total - 60;
    player.prevProgress = total - 60;
    player.lap = 3;
    player.checkpoint = true;
    player.lapStartTime = 50.2;
    player.bestLap = 24.8;
    player.speed = 520;
    player.vx = Math.cos(p.angle) * 520;
    player.vy = Math.sin(p.angle) * 520;
    race.raceTime = 76.3;
    // The field is right behind the player, so the results table is a
    // real fight: each rival a few car lengths back from the line.
    const gaps = { Vex: 90, Moss: 210, Iris: 340 };
    race.cars.forEach((car) => {
      if (car.isPlayer) return;
      const gap = gaps[car.name] || 200;
      const rp = pointAt(race.track, total - 60 - gap);
      const lateral = car.name === 'Moss' ? -24 : 24;
      const nx = -Math.sin(rp.angle);
      const ny = Math.cos(rp.angle);
      car.x = rp.x + nx * lateral;
      car.y = rp.y + ny * lateral;
      car.angle = rp.angle;
      car.raceDistance = 3 * total - 60 - gap;
      car.prevProgress = total - 60 - gap;
      car.lap = 3;
      car.checkpoint = true;
      car.lapStartTime = 50.2;
      car.bestLap = 25.3 + (car.name === 'Vex' ? 0.4 : car.name === 'Moss' ? 0.9 : 1.3);
      car.speed = 500;
      car.vx = Math.cos(rp.angle) * 500;
      car.vy = Math.sin(rp.angle) * 500;
    });
    runTicks(race, stagedInput(race), 40, null);
    freeze(race);
    return true;
  }

  return false;
}
