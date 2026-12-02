// Ember Ridge GP — shell: canvas, loop, menus, sound wiring.
// One clear job: glue. It owns the animation frame, resizes the canvas,
// routes input to the race, plays the audio hooks and exposes a small
// debug handle (window.__ember) for automated play-testing.

import { createRace, updateRace, startRace, STATES, playerCar } from './race.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render } from './render.js';
import { applyShotStaging } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();
const params = new URLSearchParams(window.location.search);

const race = createRace(Number(params.get('seed') || 20261203));
race.onCountdown = (final) => audio.countdownTick(final);
race.onBoost = () => audio.boost();
race.onCollide = () => audio.thud();
race.onFinish = () => {
  audio.engineOff();
  audio.fanfare();
};

// A staged screenshot (?shot=...) runs the real simulation to a chosen
// moment and freezes it; otherwise the game opens on its title screen.
const staged = applyShotStaging(race, params);

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function hitButton(x, y) {
  for (const b of race.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

function handleClicks() {
  for (const click of input.clicks) {
    const id = hitButton(click.x, click.y);
    if (!id) continue;
    audio.ensure();
    if (id === 'start' || id === 'again') startRace(race);
    else if (id === 'help') race.showHelp = true;
    else if (id === 'close-help') race.showHelp = false;
    else if (id === 'title') {
      race.state = STATES.TITLE;
      race.showHelp = false;
    }
  }
}

function handleKeys() {
  if (input.pressed.has('mute')) {
    race.muted = !race.muted;
    audio.setMuted(race.muted);
  }
  if (race.state === STATES.TITLE) {
    if (input.pressed.has('confirm')) {
      audio.ensure();
      startRace(race);
    } else if (input.pressed.has('help')) {
      race.showHelp = !race.showHelp;
    }
    return;
  }
  if (input.pressed.has('pause')) {
    if (race.state === STATES.RACING) {
      race.state = STATES.PAUSED;
      audio.engineOff();
    } else if (race.state === STATES.PAUSED) {
      race.state = STATES.RACING;
    }
  }
  if (input.pressed.has('restart') && race.state !== STATES.COUNTDOWN) {
    audio.ensure();
    startRace(race);
  }
  if (race.state === STATES.FINISHED) {
    if (input.pressed.has('confirm')) startRace(race);
    else if (input.pressed.has('title')) race.state = STATES.TITLE;
  }
  if (input.pressed.has('help') && race.state === STATES.RACING) {
    race.state = STATES.PAUSED;
    race.showHelp = true;
  }
}

function hoverButton() {
  race.hoverButton = hitButton(input.mouse.x, input.mouse.y);
}

let last = performance.now();
let time = 0;
function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
  last = now;
  time += dt;

  handleClicks();
  handleKeys();
  hoverButton();

  if (!staged || !race.frozen) {
    updateRace(race, input, dt, audio);
  }

  render(ctx, race, window.innerWidth, window.innerHeight, time);

  // Screen-reader status, updated sparingly.
  const player = playerCar(race);
  if (race.state === STATES.RACING && Math.floor(time * 2) !== Math.floor((time - dt) * 2)) {
    status.textContent = `Lap ${Math.min(player.lap, 3)} of 3, position ${player.position} of 4, ${Math.round(Math.abs(player.speed) * 0.36)} kilometres per hour.`;
  }

  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Play-test handle: the automated checks drive the real game through
// this (state, lap, position, speed) instead of poking at internals.
window.__ember = {
  race,
  start: () => startRace(race),
  state: () => race.state,
  player: () => {
    const p = playerCar(race);
    return { lap: p.lap, position: p.position, speed: p.speed, x: p.x, y: p.y, finished: p.finished };
  },
};
