// Ember Ridge GP — shared tuning constants.
// One clear job: every number the game balances on lives here, so the
// physics, the AI and the renderer all agree on the same values.

export const WORLD = {
  width: 2600,
  height: 2000,
};

export const RACE = {
  laps: 3,
  countdownSeconds: 3,
  // A car's lap only counts once it has passed the halfway checkpoint,
  // so cutting back across the start line can never steal a lap.
  checkpointFraction: 0.5,
};

export const TRACK = {
  width: 96,
  // Samples per Catmull-Rom segment; more samples, smoother ribbon.
  samplesPerSegment: 48,
  // Boost pads sit at these fractions of the lap distance: one on the
  // long start straight, one on the run back onto it, so both reward
  // carrying speed rather than sitting in a braking zone.
  boostPads: [0.1, 0.85],
  boostPadLength: 130,
};

// Chase camera: close enough that the cars read at a glance, pulling
// back a little at speed, and looking ahead along the heading so the
// next corner stays in frame.
export const CAMERA = {
  zoomClose: 1.42,
  zoomFar: 1.22,
  lookaheadMax: 170,
  followRate: 6,
  zoomRate: 3,
};

// Skid marks: dark tyre lines a drifting car leaves on the ribbon.
export const SKID = {
  maxSegments: 600,
  lifeSeconds: 30,
  lineWidth: 5,
};

// Car definitions. Each rival plays differently: top speed, punch out of
// corners and grip are traded against each other, and each silhouette is
// drawn differently so the cars read apart at a glance.
export const CARS = [
  {
    id: 'ember',
    name: 'Ember',
    driver: 'You',
    color: '#ff7a1a',
    dark: '#c24e00',
    light: '#ffb066',
    silhouette: 'wedge',
    topSpeed: 560,
    accel: 430,
    grip: 1.0,
    isPlayer: true,
  },
  {
    id: 'vex',
    name: 'Vex',
    driver: 'Vex',
    color: '#19c2b8',
    dark: '#0a7d78',
    light: '#7fe8e0',
    silhouette: 'dart',
    topSpeed: 548,
    accel: 398,
    grip: 0.97,
    skill: 0.92,
    aggression: 0.55,
  },
  {
    id: 'moss',
    name: 'Moss',
    driver: 'Moss',
    color: '#8fd400',
    dark: '#5a8a00',
    light: '#c4f25e',
    silhouette: 'compact',
    topSpeed: 532,
    accel: 468,
    grip: 1.04,
    skill: 0.88,
    aggression: 0.8,
  },
  {
    id: 'iris',
    name: 'Iris',
    driver: 'Iris',
    color: '#9b6bff',
    dark: '#5f34c2',
    light: '#c9aaff',
    silhouette: 'wide',
    topSpeed: 556,
    accel: 388,
    grip: 0.94,
    skill: 0.95,
    aggression: 0.35,
  },
];

// Physics tuning for the car step (car.js).
export const PHYSICS = {
  brakeDecel: 880,
  reverseTopSpeed: 140,
  drag: 0.32,
  rollingDrag: 26,
  steerRate: 3.0,
  // Steering fades in with speed so the car is not twitchy at a standstill.
  steerSpeedFloor: 220,
  offTrackTopSpeedFactor: 0.55,
  offTrackGripFactor: 0.8,
  offTrackDrag: 1.6,
  boostTopSpeedFactor: 1.3,
  boostAccelFactor: 1.6,
  boostSeconds: 1.2,
  driftSteer: 0.72,
  driftMinSpeed: 320,
  driftGrip: 3.1,
  normalGrip: 8.5,
  carRadius: 17,
};

export const AI = {
  // How far ahead (px) the driver aims, plus a speed-scaled term. Short
  // enough that the car follows the ribbon instead of cutting its chords.
  lookaheadBase: 80,
  lookaheadSpeed: 0.22,
  // Corner speed: the sharpest turn in the window ahead sets the target,
  // and braking starts when the corner is inside the braking distance.
  cornerSampleNear: 50,
  cornerSampleFar: 440,
  cornerSpeedMin: 190,
  cornerSpeedMax: 560,
  // Rubber-banding that keeps the field close all race: a trailing car
  // gains a little pace, a runaway leader lifts a little.
  rubberBandPerMetre: 1 / 1800,
  rubberBandMax: 0.15,
  rubberBandMin: -0.1,
  avoidDistance: 70,
  avoidLateral: 38,
};
