// Ember Ridge GP — the race itself.
// One clear job: the state machine (title → countdown → racing →
// results), lap counting, positions, timing, particles and collisions.
// Rendering lives in render.js; physics in car.js; drivers in ai.js.

import { CARS, RACE } from './config.js';
import { buildTrack, gridSlot } from './track.js';
import { createCar, stepCar, completeLap, collideCars, clampToWorld } from './car.js';
import { createDriver, autopilot } from './ai.js';
import { createCamera, updateCamera } from './camera.js';
import { createSkidMarks, addSkidMarks, updateSkidMarks } from './skidmarks.js';
import { mulberry32 } from './random.js';

export const STATES = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  RACING: 'racing',
  PAUSED: 'paused',
  FINISHED: 'finished',
};

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '--:--.---';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(3).padStart(6, '0')}`;
}

export function createRace(seed = 20261203) {
  const track = buildTrack(seed);
  const race = {
    seed,
    track,
    state: STATES.TITLE,
    showHelp: false,
    cars: [],
    drivers: new Map(),
    raceTime: 0,
    countdown: 0,
    countdownLight: 0,
    leaderDistance: 0,
    particles: [],
    skidMarks: createSkidMarks(),
    camera: null,
    shake: 0,
    results: null,
    frozen: false,
    muted: false,
    message: '',
    messageTime: 0,
    lastPlayerPosition: 4,
    // Screen-space buttons the renderer lays out; main.js hit-tests them.
    buttons: [],
    // Hooks the shell (main.js) wires to audio.
    onCountdown: null,
    onBoost: null,
    onCollide: null,
    onFinish: null,
    rng: mulberry32(seed ^ 0x9e3779b9),
  };
  resetGrid(race);
  return race;
}

export function resetGrid(race) {
  race.cars = [];
  race.drivers = new Map();
  // Grid order: rivals ahead, player at the back (slot 3).
  const order = [CARS[1], CARS[2], CARS[3], CARS[0]];
  order.forEach((def, slot) => {
    const pose = gridSlot(race.track, slot);
    const car = createCar(def, pose.x, pose.y, pose.angle);
    car.prevProgress = race.track.totalLength - (46 + slot * 42);
    car.raceDistance = 0;
    car.lapStartTime = 0;
    race.cars.push(car);
    if (!def.isPlayer) {
      race.drivers.set(car, createDriver(def, race.seed + slot * 7919));
    }
  });
  race.raceTime = 0;
  race.leaderDistance = 0;
  race.particles = [];
  race.skidMarks = createSkidMarks();
  const player = race.cars.find((car) => car.isPlayer);
  race.camera = createCamera(player.x, player.y);
  race.results = null;
  race.shake = 0;
  race.message = '';
  race.lastPlayerPosition = 4;
}

export function startRace(race) {
  resetGrid(race);
  race.camera.snapped = false;
  race.state = STATES.COUNTDOWN;
  race.countdown = RACE.countdownSeconds;
  race.countdownLight = 0;
  race.showHelp = false;
}

export function playerCar(race) {
  return race.cars.find((car) => car.isPlayer);
}

export function positions(race) {
  const sorted = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.raceDistance - a.raceDistance;
  });
  sorted.forEach((car, i) => {
    car.position = i + 1;
  });
  return sorted;
}

function spawnParticles(race, car, events) {
  const push = (kind, x, y, vx, vy, life, size, color) => {
    if (race.particles.length > 320) return;
    race.particles.push({ kind, x, y, vx, vy, life, maxLife: life, size, color });
  };
  if (events.sparked) {
    const backX = car.x - Math.cos(car.angle) * 16;
    const backY = car.y - Math.sin(car.angle) * 16;
    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? 1 : -1;
      const nx = -Math.sin(car.angle) * side * 10;
      const ny = Math.cos(car.angle) * side * 10;
      push('spark', backX + nx, backY + ny,
        -car.vx * 0.15 + (race.rng() - 0.5) * 160,
        -car.vy * 0.15 + (race.rng() - 0.5) * 160,
        0.35 + race.rng() * 0.25, 3, race.rng() > 0.5 ? '#ffb066' : '#ffd23e');
    }
  }
  if (car.offTrack && car.speed > 120) {
    push('dust', car.x - Math.cos(car.angle) * 14, car.y - Math.sin(car.angle) * 14,
      (race.rng() - 0.5) * 60, (race.rng() - 0.5) * 60,
      0.6 + race.rng() * 0.4, 5 + race.rng() * 4, '#a98f68');
  }
  if (events.boosted) {
    for (let i = 0; i < 10; i++) {
      push('flame', car.x - Math.cos(car.angle) * 18, car.y - Math.sin(car.angle) * 18,
        -Math.cos(car.angle) * 120 + (race.rng() - 0.5) * 80,
        -Math.sin(car.angle) * 120 + (race.rng() - 0.5) * 80,
        0.3 + race.rng() * 0.2, 3.5, '#39d5ff');
    }
  }
  if (car.drifting && car.speed > 300) {
    // White tyre smoke off the rear wheels while the slide lasts —
    // the drift reads even with the sound off.
    const backX = car.x - Math.cos(car.angle) * 15;
    const backY = car.y - Math.sin(car.angle) * 15;
    const side = race.rng() > 0.5 ? 1 : -1;
    const nx = -Math.sin(car.angle) * side * 9;
    const ny = Math.cos(car.angle) * side * 9;
    push('smoke', backX + nx, backY + ny,
      (race.rng() - 0.5) * 50, (race.rng() - 0.5) * 50,
      0.7 + race.rng() * 0.5, 7 + race.rng() * 5, '#e8e8e8');
  }
}

function updateParticles(race, dt) {
  for (let i = race.particles.length - 1; i >= 0; i--) {
    const p = race.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      race.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 2.4 * dt;
    p.vy *= 1 - 2.4 * dt;
  }
}

function finishRace(race) {
  const ordered = positions(race);
  race.results = ordered.map((car) => ({
    name: car.name,
    driver: car.driver,
    color: car.color,
    isPlayer: car.isPlayer,
    position: car.position,
    bestLap: car.bestLap,
    totalTime: car.finished ? car.finishTime : 0,
    laps: Math.min(car.lap, RACE.laps),
  }));
  race.state = STATES.FINISHED;
  if (race.onFinish) race.onFinish();
}

function checkLapAndFinish(race, car) {
  // A lap counts when the car wraps past the line with the halfway
  // checkpoint set; the finish is the end of lap 3.
  if (car.checkpoint && car.lapProgress < race.track.totalLength * 0.2
    && car.raceDistance >= car.lap * race.track.totalLength - 1
    && car.raceDistance > race.track.totalLength * 0.5) {
    // Guard: only count when the car genuinely crossed the line this
    // frame, i.e. its distance passed the lap boundary.
    const boundary = car.lap * race.track.totalLength;
    if (car.raceDistance - boundary > -80 && car.raceDistance >= boundary) {
      completeLap(car, race.raceTime);
      if (car.isPlayer && car.lap === RACE.laps) {
        race.message = 'FINAL LAP!';
        race.messageTime = 3;
      }
      if (car.lap > RACE.laps && !car.finished) {
        car.finished = true;
        car.finishTime = race.raceTime;
        if (car.isPlayer) {
          race.message = `Finished P${car.position}!`;
          race.messageTime = 3;
        }
      }
    }
  }
}

export function updateRace(race, input, dt, audio) {
  if (race.frozen) return;
  if (race.messageTime > 0) race.messageTime -= dt;
  if (race.shake > 0) race.shake = Math.max(0, race.shake - dt * 30);

  if (race.state === STATES.TITLE) {
    // Attract mode: the rivals cruise the circuit behind the title.
    for (const car of race.cars) {
      if (car.isPlayer) continue;
      const driver = race.drivers.get(car);
      const control = autopilot(car, driver, race.track, null);
      stepCar(car, control, dt, race.track);
      clampToWorld(car);
    }
    race.leaderDistance = Math.max(...race.cars.map((c) => c.raceDistance));
    updateParticles(race, dt);
    updateCamera(race.camera, playerCar(race), dt, false);
    return;
  }

  if (race.state === STATES.COUNTDOWN) {
    const previousLight = race.countdownLight;
    race.countdown -= dt;
    race.countdownLight = Math.min(3, Math.floor((RACE.countdownSeconds - race.countdown) / 1) + 1);
    if (race.countdownLight !== previousLight && race.onCountdown) {
      race.onCountdown(race.countdownLight >= 3);
    }
    if (race.countdown <= 0) {
      race.state = STATES.RACING;
      race.raceTime = 0;
      for (const car of race.cars) car.lapStartTime = 0;
    }
    updateParticles(race, dt);
    updateCamera(race.camera, playerCar(race), dt, false);
    return;
  }

  if (race.state === STATES.PAUSED) return;

  if (race.state === STATES.FINISHED) {
    updateParticles(race, dt);
    updateCamera(race.camera, playerCar(race), dt, false);
    return;
  }

  // RACING
  race.raceTime += dt;
  const player = playerCar(race);
  const control = input.drive();
  for (const car of race.cars) {
    let events;
    if (car.isPlayer) {
      events = stepCar(car, control, dt, race.track);
      if (events.boosted && race.onBoost) race.onBoost();
    } else {
      const driver = race.drivers.get(car);
      const aiControl = autopilot(car, driver, race.track, race);
      events = stepCar(car, aiControl, dt, race.track);
    }
    spawnParticles(race, car, events);
    addSkidMarks(race.skidMarks, car);
    clampToWorld(car);
    checkLapAndFinish(race, car);
  }
  updateSkidMarks(race.skidMarks, dt);

  // Car-to-car contact: a nudge, a thud, a little shake.
  for (let i = 0; i < race.cars.length; i++) {
    for (let j = i + 1; j < race.cars.length; j++) {
      if (collideCars(race.cars[i], race.cars[j])) {
        race.shake = Math.min(10, race.shake + 5);
        if (race.onCollide) race.onCollide();
      }
    }
  }

  positions(race);
  race.leaderDistance = Math.max(...race.cars.map((c) => c.raceDistance));
  // A pass is worth a shout: the player sees the gain the moment it
  // happens, not just on the position tower.
  if (player.position < race.lastPlayerPosition) {
    race.message = `P${player.position} — nice pass!`;
    race.messageTime = 2.5;
  }
  race.lastPlayerPosition = player.position;
  updateParticles(race, dt);
  updateCamera(race.camera, player, dt, false);

  const playerFinished = player.finished;
  const allFinished = race.cars.every((car) => car.finished);
  if (playerFinished || allFinished) {
    // Give the stragglers a projected finish so the table is complete.
    for (const car of race.cars) {
      if (!car.finished) {
        car.finished = true;
        const remaining = Math.max(0, RACE.laps * race.track.totalLength - car.raceDistance);
        car.finishTime = race.raceTime + remaining / Math.max(200, car.speed || 300);
      }
    }
    finishRace(race);
  }

  if (audio) {
    audio.engine(
      Math.min(1, player.speed / player.def.topSpeed),
      player.drifting,
      player.offTrack,
    );
  }
}

export { formatTime };
