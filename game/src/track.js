// Ember Ridge GP — the Ember Ridge circuit.
// One clear job: the track's shape. A closed Catmull-Rom loop through
// hand-placed control points becomes a sampled centreline with arc-length
// lookups, so cars, AI and the renderer all share one notion of "where on
// the track" something is. Also owns the boost pads, the start line, the
// corner curbs and the off-track dressing (trees and rocks).

import { TRACK, WORLD } from './config.js';
import { mulberry32, range } from './random.js';

// Control points of the circuit, in world pixels. The shape is a
// paperclip with a sting: a long start straight along the bottom, a
// fast right-hander up the right side, the tight Ember Hairpin doubling
// back across the top, an S through the middle and a sweeping left
// hander back onto the straight. The hairpin and the esses are the
// braking corners; the straights are where the boost pads live.
const CONTROL = [
  [480, 1620],
  [920, 1640],
  [1360, 1620],
  [1760, 1550],
  [2080, 1360],
  [2200, 1060],
  [2180, 780],
  [2020, 600],
  [1820, 580],
  [1700, 720],
  [1620, 950],
  [1400, 1080],
  [1180, 1000],
  [780, 980],
  [540, 1140],
  [380, 1380],
  [400, 1540],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildCentreline() {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < TRACK.samplesPerSegment; s++) {
      pts.push(catmullRom(p0, p1, p2, p3, s / TRACK.samplesPerSegment));
    }
  }
  return pts;
}

// Curvature at a centreline sample, as the turn of the tangent over a
// short window. Used for corner speeds and for placing the curbs.
function curvatureAt(pts, i) {
  const n = pts.length;
  const a = pts[(i - 6 + n) % n];
  const b = pts[(i + 6) % n];
  const angA = Math.atan2(pts[(i - 5 + n) % n][1] - a[1], pts[(i - 5 + n) % n][0] - a[0]);
  const angB = Math.atan2(b[1] - pts[(i + 5) % n][1], b[0] - pts[(i + 5) % n][0]);
  let d = angB - angA;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function buildTrack(seed = 20261203) {
  const centre = buildCentreline();
  const count = centre.length;
  const cumulative = new Float64Array(count + 1);
  for (let i = 0; i < count; i++) {
    const a = centre[i];
    const b = centre[(i + 1) % count];
    cumulative[i + 1] = cumulative[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const totalLength = cumulative[count];

  // Corner curbs: red/white blocks along both edges wherever the track
  // turns hard, so braking zones read at a glance.
  const curbs = [];
  for (let i = 0; i < count; i += 2) {
    const curve = Math.abs(curvatureAt(centre, i));
    if (curve < 0.16) continue;
    const p = centre[i];
    const q = centre[(i + 1) % count];
    const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const half = TRACK.width / 2 + 5;
    const block = Math.floor(i / 2) % 2 === 0 ? 'red' : 'white';
    curbs.push({ x: p[0] + nx * half, y: p[1] + ny * half, angle: ang, color: block });
    curbs.push({ x: p[0] - nx * half, y: p[1] - ny * half, angle: ang, color: block });
  }

  const boostPads = TRACK.boostPads.map((fraction) => ({
    progress: fraction * totalLength,
    length: TRACK.boostPadLength,
  }));

  // Tyre stacks guard the sharpest corners: at each tight apex a stack
  // sits just outside the ribbon, on the side the arc bulges toward
  // (away from the chord between the points either side of the apex),
  // so a late braker meets rubber, not grass.
  const tireStacks = [];
  const peaks = [];
  for (let i = 0; i < count; i += 2) {
    if (Math.abs(curvatureAt(centre, i)) < 0.22) continue;
    if (peaks.length && i - peaks[peaks.length - 1] < 40) continue;
    peaks.push(i);
  }
  peaks.sort((a, b) => Math.abs(curvatureAt(centre, b)) - Math.abs(curvatureAt(centre, a)));
  for (const i of peaks.slice(0, 6)) {
    const p = centre[i];
    const a = centre[(i - 10 + count) % count];
    const b = centre[(i + 10) % count];
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    let dx = p[0] - mx;
    let dy = p[1] - my;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const off = TRACK.width / 2 + 30;
    tireStacks.push({ x: p[0] + dx * off, y: p[1] + dy * off, size: 13 });
  }

  // The stands are built once: the track draws them, and the decoration
  // scatter keeps trees and rocks off them.
  const grandstands = buildGrandstands(seed, { centre, count, cumulative, totalLength });
  const track = {
    centre,
    count,
    cumulative,
    totalLength,
    halfWidth: TRACK.width / 2,
    curbs,
    boostPads,
    tireStacks,
    grandstands,
    groundBlotches: buildGroundBlotches(seed),
    decorations: buildDecorations(seed, centre, cumulative, totalLength, grandstands),
  };
  return track;
}

// Two spectator stands with a crowd in them: a big one on the infield
// side of the start straight, where the cover shot looks, and a smaller
// one outside the Ember Hairpin, where the drift shot looks. The crowd
// dots are seeded, so the same stand fills the same way every run.
function buildGrandstands(seed, t) {
  const rng = mulberry32(seed ^ 0x6a11);
  const palette = ['#ff7a1a', '#19c2b8', '#ffd23e', '#f5f5f5', '#9b6bff', '#8fd400', '#ff5a5a', '#39d5ff'];
  const stands = [];

  function crowdFor(length, width) {
    const crowd = [];
    const rows = 4;
    const cols = Math.floor((length - 20) / 14);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rng() < 0.14) continue; // an empty seat here and there
        crowd.push({
          dx: -length / 2 + 12 + c * 14 + (rng() - 0.5) * 6,
          dy: -width / 2 + 13 + r * 14 + (rng() - 0.5) * 5,
          color: palette[Math.floor(rng() * palette.length)],
        });
      }
    }
    return crowd;
  }

  // Main stand: beside the start straight, infield side (north of the
  // bottom straight, where the loop's interior is).
  const s = pointAt(t, 0.045 * t.totalLength);
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  const off = TRACK.width / 2 + 100;
  stands.push({
    x: s.x - nx * off,
    y: s.y - ny * off,
    angle: s.angle,
    length: 460,
    width: 78,
    crowd: crowdFor(460, 78),
  });

  // Hairpin stand: outside the tightest corner, on the side the arc
  // bulges toward (away from the chord), the way the tyre stacks sit.
  const hp = pointAt(t, 0.66 * t.totalLength);
  const ha = pointAt(t, 0.66 * t.totalLength - 140);
  const hb = pointAt(t, 0.66 * t.totalLength + 140);
  let dx = hp.x - (ha.x + hb.x) / 2;
  let dy = hp.y - (ha.y + hb.y) / 2;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  const hpOff = TRACK.width / 2 + 88;
  stands.push({
    x: hp.x + dx * hpOff,
    y: hp.y + dy * hpOff,
    angle: hp.angle,
    length: 300,
    width: 70,
    crowd: crowdFor(300, 70),
  });

  return stands;
}

// Large soft patches of varied grass tone, seeded so the ridge looks
// the same on every run.
function buildGroundBlotches(seed) {
  const rng = mulberry32(seed ^ 0x51ab);
  const tones = ['#232d1e', '#26331f', '#1d271a', '#2a3622'];
  const blotches = [];
  for (let i = 0; i < 26; i++) {
    blotches.push({
      x: range(rng, 0, WORLD.width),
      y: range(rng, 0, WORLD.height),
      rx: range(rng, 120, 320),
      ry: range(rng, 90, 240),
      rot: range(rng, 0, Math.PI),
      color: tones[Math.floor(rng() * tones.length)],
    });
  }
  return blotches;
}

// Trees, rocks and grass tufts scattered outside the ribbon, seeded so
// every run of the game dresses the ridge the same way. Nothing is
// planted on a grandstand (or right in front of it).
function buildDecorations(seed, centre, cumulative, totalLength, stands = []) {
  const rng = mulberry32(seed);
  const items = [];
  const kinds = ['pine', 'pine', 'pine', 'rock', 'bush', 'bush', 'tuft', 'tuft', 'tuft'];
  const onStand = (x, y) => stands.some((s) => {
    const rx = x - s.x;
    const ry = y - s.y;
    const along = rx * Math.cos(s.angle) + ry * Math.sin(s.angle);
    const across = -rx * Math.sin(s.angle) + ry * Math.cos(s.angle);
    return Math.abs(along) < s.length / 2 + 24 && Math.abs(across) < s.width / 2 + 24;
  });
  for (let tries = 0; tries < 900 && items.length < 150; tries++) {
    const x = range(rng, 60, WORLD.width - 60);
    const y = range(rng, 60, WORLD.height - 60);
    const near = nearestOnTrack(centre, cumulative, totalLength, x, y);
    if (near.distance < TRACK.width / 2 + 46) continue;
    if (onStand(x, y)) continue;
    const kind = kinds[Math.floor(rng() * kinds.length)];
    items.push({
      kind,
      x,
      y,
      size: kind === 'pine' ? range(rng, 16, 30) : kind === 'rock' ? range(rng, 8, 18) : range(rng, 6, 12),
      shade: rng(),
    });
  }
  return items;
}

// Nearest centreline sample to a point. Brute force over the samples is
// cheap at this size and keeps the answer exact.
export function nearestOnTrack(centre, cumulative, totalLength, x, y) {
  let best = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < centre.length; i++) {
    const dx = centre[i][0] - x;
    const dy = centre[i][1] - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  return { index: best, distance: Math.sqrt(bestD2), progress: cumulative[best] };
}

export function nearest(track, x, y) {
  return nearestOnTrack(track.centre, track.cumulative, track.totalLength, x, y);
}

// Point on the centreline at an arc-length distance, with the tangent
// angle there. Progress wraps around the loop.
export function pointAt(track, progress) {
  const total = track.totalLength;
  let p = ((progress % total) + total) % total;
  const cum = track.cumulative;
  let lo = 0;
  let hi = track.count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= p) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(0, lo - 1);
  const j = (i + 1) % track.count;
  const span = cum[i + 1] - cum[i] || 1;
  const t = (p - cum[i]) / span;
  const a = track.centre[i];
  const b = track.centre[j];
  const x = a[0] + (b[0] - a[0]) * t;
  const y = a[1] + (b[1] - a[1]) * t;
  return { x, y, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}

// Starting grid: staggered slots just behind the line, player at the back
// so the race is a fight forward from the green light.
export function gridSlot(track, slotIndex) {
  const back = 46 + slotIndex * 42;
  const lateral = slotIndex % 2 === 0 ? -26 : 26;
  const p = pointAt(track, track.totalLength - back);
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  return {
    x: p.x + nx * lateral,
    y: p.y + ny * lateral,
    angle: p.angle,
  };
}

// The start/finish line pose, for the checkered paint.
export function startLine(track) {
  return pointAt(track, 0);
}
