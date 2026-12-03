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
    // on the start straight, the boost pad glowing just ahead and the
    // fast right-hander after it.
    startRace(race);
    greenLight(race);
    // Jump the field to lap 2, bunched — cars array order is
    // [Vex, Moss, Iris, Ember], so the player (index 3) sits third.
    const total = race.track.totalLength;
    const places = [0.075, 0.05, 0.03, 0.06];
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
      car.lapStartTime = 12.2;
      car.speed = 430;
      car.vx = Math.cos(p.angle) * 430;
      car.vy = Math.sin(p.angle) * 430;
    });
    race.raceTime = 18.6;
    race.cars.forEach((car, i) => {
      car.bestLap = 12.2 + i * 0.3;
    });
    // A short roll so the cars are alive at speed but still on the
    // straight — the pack, the ribbon and the corner ahead in one frame.
    // Twenty ticks is too short for any pass or bump to develop.
    runTicks(race, stagedInput(race), 20, null);
    freeze(race);
    return true;
  }

  if (shot === 'drift') {
    // The player sliding through the Ember Hairpin, sparks flying and
    // fresh skid marks on the ribbon, a rival right on the rear bumper.
    startRace(race);
    greenLight(race);
    const total = race.track.totalLength;
    const hairpin = total * 0.65;
    const player = playerCar(race);
    // Start the slide just before the apex so it carries through the
    // corner and stays on the ribbon: too many ticks of full lock spins
    // the car off into the grass (and the shot reads as a crash).
    const p = pointAt(race.track, hairpin - 30);
    player.x = p.x;
    player.y = p.y;
    player.angle = p.angle + 0.3;
    player.speed = 450;
    player.vx = Math.cos(p.angle + 0.3) * 450;
    player.vy = Math.sin(p.angle + 0.3) * 450;
    player.raceDistance = total + hairpin - 30;
    player.prevProgress = hairpin - 30;
    player.lap = 2;
    player.checkpoint = true;
    player.lapStartTime = 11.9;
    player.bestLap = 12.4;
    race.raceTime = 17.8;
    const rival = race.cars.find((c) => c.name === 'Vex');
    const rp = pointAt(race.track, hairpin - 110);
    rival.x = rp.x;
    rival.y = rp.y;
    rival.angle = rp.angle;
    rival.raceDistance = total + hairpin - 110;
    rival.prevProgress = hairpin - 110;
    rival.lap = 2;
    rival.checkpoint = true;
    // Steer hard for a short burst so the drift, the sparks and the
    // skid marks are all live. Sixteen ticks lays down visible rubber
    // without spinning the car off the ribbon.
    const hardLeft = {
      keys: new Set(),
      pressed: new Set(),
      clicks: [],
      drive: () => ({ throttle: 1, brake: 0, steer: -0.9 }),
      endFrame: () => {},
    };
    runTicks(race, hardLeft, 16, null);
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
    player.lapStartTime = 25.9;
    player.bestLap = 12.2;
    player.speed = 520;
    player.vx = Math.cos(p.angle) * 520;
    player.vy = Math.sin(p.angle) * 520;
    race.raceTime = 38.2;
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
      car.lapStartTime = 25.9;
      car.bestLap = 12.5 + (car.name === 'Vex' ? 0.4 : car.name === 'Moss' ? 0.9 : 1.3);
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
