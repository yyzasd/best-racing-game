// Ember Ridge GP — canvas rendering.
// One clear job: everything the player sees. The world (ridge, ribbon,
// curbs, boost pads, cars, particles) is drawn in world space under a
// camera that follows the player; the HUD (lap, speed, positions,
// minimap) and the screens (title, help, countdown, results) are drawn
// in screen space, off the road.

import { RACE, TRACK } from './config.js';
import { startLine, pointAt } from './track.js';
import { STATES, formatTime, playerCar } from './race.js';
import { updateCamera } from './camera.js';
import { drawSkidMarks } from './skidmarks.js';

const HUD = {
  pad: 16,
  barHeight: 54,
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, font, color, align = 'left', baseline = 'alphabetic') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

// ---- world ----

function drawGround(ctx, race) {
  const track = race.track;
  ctx.fillStyle = '#20261c';
  ctx.fillRect(-400, -400, 3400, 2800);
  // Ridge grass: large soft blotches so the ground is not flat.
  const rng = track.groundBlotches;
  ctx.save();
  for (const b of rng) {
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, b.rx, b.ry, b.rot, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  for (const d of track.decorations) {
    if (d.kind === 'pine') {
      ctx.fillStyle = '#12200f';
      ctx.beginPath();
      ctx.arc(d.x + 2, d.y + 3, d.size * 0.95, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = d.shade > 0.5 ? '#2f5d2a' : '#274d24';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f7a35';
      ctx.beginPath();
      ctx.arc(d.x - d.size * 0.25, d.y - d.size * 0.25, d.size * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'rock') {
      ctx.fillStyle = '#6d6f75';
      ctx.beginPath();
      ctx.moveTo(d.x - d.size, d.y + d.size * 0.6);
      ctx.lineTo(d.x - d.size * 0.4, d.y - d.size * 0.7);
      ctx.lineTo(d.x + d.size * 0.7, d.y - d.size * 0.3);
      ctx.lineTo(d.x + d.size * 0.8, d.y + d.size * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#8b8d93';
      ctx.beginPath();
      ctx.moveTo(d.x - d.size * 0.4, d.y - d.size * 0.7);
      ctx.lineTo(d.x + d.size * 0.7, d.y - d.size * 0.3);
      ctx.lineTo(d.x + d.size * 0.2, d.y + d.size * 0.2);
      ctx.closePath();
      ctx.fill();
    } else if (d.kind === 'bush') {
      ctx.fillStyle = '#2c4a26';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#3a5a30';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(d.x - d.size, d.y);
      ctx.lineTo(d.x, d.y - d.size);
      ctx.lineTo(d.x + d.size, d.y);
      ctx.stroke();
    }
  }
  drawGrandstands(ctx, race.track.grandstands);
}

// Spectator stands: a roofed block with rows of seats, a coloured crowd
// in them, an EMBER RIDGE fascia facing the track, and a flag on a pole
// at each end. All drawn, no images.
function drawGrandstands(ctx, stands) {
  for (const s of stands || []) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    const L = s.length;
    const W = s.width;
    // Shadow under the block.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    roundRect(ctx, -L / 2 + 4, -W / 2 + 6, L, W, 6);
    ctx.fill();
    // Seat rows.
    ctx.fillStyle = '#23272e';
    roundRect(ctx, -L / 2, -W / 2, L, W, 6);
    ctx.fill();
    for (let r = 0; r < 4; r++) {
      ctx.fillStyle = '#2e333b';
      ctx.fillRect(-L / 2 + 4, -W / 2 + 10 + r * 14, L - 8, 8);
    }
    // The crowd, one dot a head.
    for (const fan of s.crowd) {
      ctx.fillStyle = fan.color;
      ctx.beginPath();
      ctx.arc(fan.dx, fan.dy, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Roof: an orange band over the back edge, on two posts.
    ctx.fillStyle = '#1b1e24';
    ctx.fillRect(-L / 2 + 6, -W / 2 - 12, 4, 12);
    ctx.fillRect(L / 2 - 10, -W / 2 - 12, 4, 12);
    ctx.fillStyle = '#ff7a1a';
    ctx.fillRect(-L / 2 - 6, -W / 2 - 18, L + 12, 10);
    // Fascia facing the track, with the circuit's name on it. The
    // frame is rotated by the stand's angle, so a stand facing the
    // other way gets its text turned right-side up again.
    ctx.fillStyle = '#0c0e11';
    ctx.fillRect(-L / 2, W / 2 - 16, L, 16);
    ctx.save();
    ctx.translate(0, W / 2 - 8);
    if (Math.cos(s.angle) < 0) ctx.rotate(Math.PI);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EMBER RIDGE', 0, 0);
    ctx.restore();
    ctx.restore();

    // A flag on a pole at each end, flying along the racing direction.
    const fx = Math.cos(s.angle);
    const fy = Math.sin(s.angle);
    for (const end of [-1, 1]) {
      const px = s.x + fx * (L / 2) * end;
      const py = s.y + fy * (L / 2) * end;
      ctx.strokeStyle = '#d8d8d8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py - W / 2);
      ctx.lineTo(px, py - W / 2 - 44);
      ctx.stroke();
      ctx.fillStyle = end < 0 ? '#ff7a1a' : '#111';
      ctx.beginPath();
      ctx.moveTo(px, py - W / 2 - 44);
      ctx.lineTo(px + fx * 22, py - W / 2 - 37);
      ctx.lineTo(px, py - W / 2 - 30);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawTrack(ctx, race, time) {
  const track = race.track;
  const pts = track.centre;
  const path = new Path2D();
  path.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]);
  path.closePath();

  // Shoulder, edge line, asphalt, centre dashes.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#23262c';
  ctx.lineWidth = TRACK.width + 18;
  ctx.stroke(path);
  ctx.strokeStyle = '#e8e6df';
  ctx.lineWidth = TRACK.width + 4;
  ctx.stroke(path);
  ctx.strokeStyle = '#3d4149';
  ctx.lineWidth = TRACK.width;
  ctx.stroke(path);
  ctx.strokeStyle = 'rgba(232, 230, 223, 0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([20, 26]);
  ctx.stroke(path);
  ctx.setLineDash([]);

  // Corner curbs.
  for (const curb of track.curbs) {
    ctx.save();
    ctx.translate(curb.x, curb.y);
    ctx.rotate(curb.angle);
    ctx.fillStyle = curb.color === 'red' ? '#c33' : '#eee';
    ctx.fillRect(-7, -4, 14, 8);
    ctx.restore();
  }

  // Boost pads: pulsing cyan chevrons on the ribbon.
  for (const pad of track.boostPads) {
    const p = pointAt(track, pad.progress);
    const pulse = 0.55 + 0.35 * Math.sin(time * 5);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = `rgba(57, 213, 255, ${0.25 * pulse})`;
    roundRect(ctx, -pad.length / 2, -TRACK.width / 2 + 8, pad.length, TRACK.width - 16, 10);
    ctx.fill();
    ctx.fillStyle = `rgba(180, 240, 255, ${0.85 * pulse})`;
    for (let i = -1; i <= 1; i++) {
      const cx = i * 34;
      ctx.beginPath();
      ctx.moveTo(cx - 12, -22);
      ctx.lineTo(cx + 10, 0);
      ctx.lineTo(cx - 12, 22);
      ctx.lineTo(cx + 2, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Start/finish: a checkered band across the ribbon, with the
  // Ember Ridge gantry standing just before it.
  const line = startLine(track);
  ctx.save();
  ctx.translate(line.x, line.y);
  ctx.rotate(line.angle);
  const cols = 8;
  const cell = TRACK.width / cols;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111' : '#f5f5f5';
      ctx.fillRect(-9 + r * 9, -TRACK.width / 2 + c * cell, 9, cell);
    }
  }
  // Gantry posts and banner.
  ctx.fillStyle = '#1b1e24';
  ctx.fillRect(-28, -TRACK.width / 2 - 8, 10, 16);
  ctx.fillRect(-28, TRACK.width / 2 - 8, 10, 16);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(-28, -TRACK.width / 2, 10, TRACK.width);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(-23, 0);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('EMBER RIDGE', 0, 0);
  ctx.restore();
  ctx.restore();

  // Tyre stacks guarding the sharpest corners.
  for (const stack of track.tireStacks) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.arc(stack.x + 2, stack.y + 3, stack.size, 0, Math.PI * 2);
    ctx.fill();
    for (const [ox, oy] of [[-7, -4], [7, -4], [0, 5]]) {
      ctx.fillStyle = '#151515';
      ctx.beginPath();
      ctx.arc(stack.x + ox, stack.y + oy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e8e6df';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

// One car, drawn by silhouette so the four read apart at a glance:
// wedge (player), dart (long nose), compact (short round), wide (broad
// wing). All art is drawn here — no images.
function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  // Soft shadow, offset down-right.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 20, 12, car.angle * 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(car.angle);
  const w = car.silhouette === 'wide' ? 26 : car.silhouette === 'compact' ? 20 : 22;
  const len = car.silhouette === 'dart' ? 46 : car.silhouette === 'compact' ? 34 : 40;

  // Wheels.
  ctx.fillStyle = '#141414';
  const wheelY = w / 2 - 1;
  ctx.fillRect(-len / 2 + 3, -wheelY - 3, 10, 5);
  ctx.fillRect(-len / 2 + 3, wheelY - 2, 10, 5);
  ctx.fillRect(len / 2 - 13, -wheelY - 3, 10, 5);
  ctx.fillRect(len / 2 - 13, wheelY - 2, 10, 5);

  // Body by silhouette.
  ctx.fillStyle = car.color;
  ctx.strokeStyle = car.dark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (car.silhouette === 'wedge') {
    ctx.moveTo(len / 2, 0);
    ctx.lineTo(len / 2 - 10, -w / 2);
    ctx.lineTo(-len / 2 + 4, -w / 2 + 2);
    ctx.lineTo(-len / 2, 0);
    ctx.lineTo(-len / 2 + 4, w / 2 - 2);
    ctx.lineTo(len / 2 - 10, w / 2);
  } else if (car.silhouette === 'dart') {
    ctx.moveTo(len / 2, 0);
    ctx.lineTo(len / 2 - 22, -w / 2 + 2);
    ctx.lineTo(-len / 2 + 6, -w / 2 + 4);
    ctx.lineTo(-len / 2, 0);
    ctx.lineTo(-len / 2 + 6, w / 2 - 4);
    ctx.lineTo(len / 2 - 22, w / 2 - 2);
  } else if (car.silhouette === 'compact') {
    ctx.moveTo(len / 2 - 6, -w / 2 + 3);
    ctx.quadraticCurveTo(len / 2 + 2, 0, len / 2 - 6, w / 2 - 3);
    ctx.lineTo(-len / 2 + 6, w / 2 - 3);
    ctx.quadraticCurveTo(-len / 2 - 3, 0, -len / 2 + 6, -w / 2 + 3);
  } else {
    ctx.moveTo(len / 2 - 4, -w / 2);
    ctx.lineTo(-len / 2 + 8, -w / 2);
    ctx.lineTo(-len / 2, -w / 2 + 6);
    ctx.lineTo(-len / 2, w / 2 - 6);
    ctx.lineTo(-len / 2 + 8, w / 2);
    ctx.lineTo(len / 2 - 4, w / 2);
    ctx.lineTo(len / 2, 0);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rear wing.
  ctx.fillStyle = car.dark;
  if (car.silhouette === 'wide') ctx.fillRect(-len / 2 - 2, -w / 2 - 3, 5, w + 6);
  else ctx.fillRect(-len / 2 - 2, -w / 2 + 2, 4, w - 4);

  // Cockpit + nose stripe.
  ctx.fillStyle = '#1b2430';
  ctx.beginPath();
  ctx.ellipse(2, 0, car.silhouette === 'dart' ? 9 : 7, w / 2 - 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = car.light;
  ctx.fillRect(len / 2 - 16, -2, 12, 4);

  // Boost flame.
  if (car.boost > 0) {
    ctx.fillStyle = '#39d5ff';
    ctx.beginPath();
    ctx.moveTo(-len / 2 - 2, -6);
    ctx.lineTo(-len / 2 - 16 - Math.random() * 8, 0);
    ctx.lineTo(-len / 2 - 2, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Position tag above the car, so the field reads without the HUD.
  if (!car.isPlayer) {
    text(ctx, `P${car.position}`, car.x, car.y - 30, 'bold 12px system-ui, sans-serif', '#fff', 'center');
  }
}

function drawParticles(ctx, race) {
  for (const p of race.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'spark') {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    } else if (p.kind === 'dust') {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha * 0.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - alpha * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'smoke') {
      // White tyre smoke: grows as it thins, so a slide leaves a
      // cloud behind it instead of a wisp.
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha * 0.32;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.8 - alpha * 0.8), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// ---- HUD (screen space) ----

function drawHud(ctx, race, w, h) {
  const player = playerCar(race);
  const pad = HUD.pad;
  ctx.save();

  // Top bar: lap, position, time, best lap.
  ctx.fillStyle = 'rgba(10, 12, 16, 0.72)';
  roundRect(ctx, pad, pad, w - pad * 2, HUD.barHeight, 10);
  ctx.fill();
  text(ctx, `LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, pad + 16, pad + 34, 'bold 24px system-ui, sans-serif', '#fff');
  const posColor = player.position === 1 ? '#ffd23e' : '#fff';
  text(ctx, `P${player.position} / 4`, pad + 130, pad + 34, 'bold 24px system-ui, sans-serif', posColor);
  if (player.lap >= RACE.laps && race.state === STATES.RACING) {
    text(ctx, 'FINAL LAP', pad + 246, pad + 34, 'bold 20px system-ui, sans-serif', '#ffd23e');
  }
  text(ctx, formatTime(race.raceTime), w / 2, pad + 30, 'bold 22px system-ui, sans-serif', '#fff', 'center');
  text(ctx, `BEST ${formatTime(player.bestLap)}`, w / 2, pad + 48, '13px system-ui, sans-serif', '#c8ccd4', 'center');
  // Speed readout, top right.
  const kmh = Math.round(Math.abs(player.speed) * 0.36);
  text(ctx, `${kmh}`, w - pad - 16, pad + 32, 'bold 30px system-ui, sans-serif', '#fff', 'right');
  text(ctx, 'km/h', w - pad - 16, pad + 50, '12px system-ui, sans-serif', '#c8ccd4', 'right');
  // Boost meter under the speed.
  if (player.boost > 0) {
    ctx.fillStyle = '#39d5ff';
    roundRect(ctx, w - pad - 116, pad + HUD.barHeight + 8, 100 * (player.boost / 1.2), 6, 3);
    ctx.fill();
    text(ctx, 'BOOST', w - pad - 16, pad + HUD.barHeight + 26, 'bold 12px system-ui, sans-serif', '#39d5ff', 'right');
  }

  // Position tower, left edge under the bar.
  const order = [...race.cars].sort((a, b) => a.position - b.position);
  order.forEach((car, i) => {
    const y = pad + HUD.barHeight + 18 + i * 24;
    ctx.fillStyle = car.isPlayer ? 'rgba(255, 122, 26, 0.25)' : 'rgba(10, 12, 16, 0.55)';
    roundRect(ctx, pad, y, 132, 20, 5);
    ctx.fill();
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(pad + 12, y + 10, 5, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `P${i + 1}  ${car.name}`, pad + 24, y + 14, 'bold 12px system-ui, sans-serif', '#fff');
    text(ctx, car.isPlayer ? 'YOU' : '', pad + 124, y + 14, '10px system-ui, sans-serif', '#ffb066', 'right');
  });

  // Off-track warning.
  if (player.offTrack && race.state === 'racing') {
    text(ctx, 'OFF TRACK — SLOWING', w / 2, pad + HUD.barHeight + 26, 'bold 15px system-ui, sans-serif', '#ffb066', 'center');
  }
  if (race.messageTime > 0 && race.state === STATES.RACING) {
    ctx.globalAlpha = Math.min(1, race.messageTime);
    text(ctx, race.message, w / 2, h - 120, 'bold 26px system-ui, sans-serif', '#ffd23e', 'center');
    ctx.globalAlpha = 1;
  }

  // Controls hint, bottom left.
  text(ctx, 'WASD / arrows — drive    SPACE — brake    P — pause    M — mute', pad, h - pad - 4, '12px system-ui, sans-serif', 'rgba(255,255,255,0.6)');

  drawMinimap(ctx, race, w, h);
  ctx.restore();
}

function drawMinimap(ctx, race, w, h) {
  const mw = 190;
  const mh = 146;
  const x0 = w - HUD.pad - mw;
  const y0 = h - HUD.pad - mh;
  ctx.fillStyle = 'rgba(10, 12, 16, 0.72)';
  roundRect(ctx, x0, y0, mw, mh, 10);
  ctx.fill();
  const track = race.track;
  const sx = (mw - 20) / 2600;
  const sy = (mh - 20) / 2000;
  const s = Math.min(sx, sy);
  const ox = x0 + (mw - 2600 * s) / 2;
  const oy = y0 + (mh - 2000 * s) / 2;
  ctx.strokeStyle = '#5a6068';
  ctx.lineWidth = 3;
  ctx.beginPath();
  track.centre.forEach((p, i) => {
    const px = ox + p[0] * s;
    const py = oy + p[1] * s;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * s, oy + car.y * s, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  text(ctx, 'EMBER RIDGE', x0 + 10, y0 + 14, 'bold 10px system-ui, sans-serif', '#c8ccd4');
}

// ---- screens ----

function drawCountdown(ctx, race, w, h) {
  const lights = race.countdownLight;
  const cy = h * 0.32;
  const cx = w / 2;
  for (let i = 0; i < 3; i++) {
    const lit = lights > i;
    ctx.fillStyle = lit ? '#ff3b30' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(cx - 70 + i * 70, cy, 26, 0, Math.PI * 2);
    ctx.fill();
    if (lit) {
      ctx.strokeStyle = 'rgba(255,59,48,0.5)';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }
  // Giant numeral: 3-2-1 punches in big, then GO! in green. The scale
  // punch is what makes the start feel like a start.
  const going = race.countdown <= 0.5;
  const numeral = going ? 'GO!' : String(Math.max(1, Math.ceil(race.countdown)));
  const frac = race.countdown - Math.floor(race.countdown);
  const scale = going ? 1.15 : 1 + 0.35 * frac;
  ctx.save();
  ctx.translate(cx, h * 0.58);
  ctx.scale(scale, scale);
  ctx.globalAlpha = going ? 1 : 0.6 + 0.4 * (1 - frac);
  text(ctx, numeral, 0, 0, 'bold 120px system-ui, sans-serif', going ? '#39ff6a' : '#fff', 'center', 'middle');
  ctx.restore();
  text(ctx, '3 laps · first across the line wins', cx, cy + 104, '15px system-ui, sans-serif', '#c8ccd4', 'center');
}

function button(ctx, race, id, label, x, y, bw, bh, primary) {
  const hover = race.hoverButton === id;
  ctx.fillStyle = primary ? (hover ? '#ff8c2e' : '#ff7a1a') : (hover ? '#3a3f47' : '#262a31');
  roundRect(ctx, x, y, bw, bh, 10);
  ctx.fill();
  ctx.strokeStyle = primary ? '#ffb066' : '#4a5058';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, x + bw / 2, y + bh / 2 + 7, 'bold 18px system-ui, sans-serif', '#fff', 'center');
  race.buttons.push({ id, x, y, w: bw, h: bh });
}

function drawTitle(ctx, race, w, h) {
  ctx.fillStyle = 'rgba(8, 10, 14, 0.62)';
  ctx.fillRect(0, 0, w, h);
  const cx = w / 2;
  text(ctx, 'EMBER RIDGE GP', cx, h * 0.26, 'bold 64px system-ui, sans-serif', '#ff7a1a', 'center');
  text(ctx, 'A 3-lap sprint around the ridge — out-brake the field, ride the boost pads, mind the grass.', cx, h * 0.26 + 36, '17px system-ui, sans-serif', '#e8e6df', 'center');
  race.buttons = [];
  button(ctx, race, 'start', 'START RACE', cx - 130, h * 0.38, 260, 52, true);
  button(ctx, race, 'help', 'HOW TO PLAY', cx - 130, h * 0.38 + 64, 260, 52, false);
  text(ctx, 'WASD / arrows to drive · SPACE to brake · P pause · M mute', cx, h * 0.38 + 160, '14px system-ui, sans-serif', '#c8ccd4', 'center');
  text(ctx, '4 drivers · 3 laps · boost pads glow cyan · grass slows you down', cx, h * 0.38 + 184, '14px system-ui, sans-serif', '#c8ccd4', 'center');
  if (race.showHelp) drawHelp(ctx, race, w, h);
}

function drawHelp(ctx, race, w, h) {
  const bw = Math.min(560, w - 80);
  const bh = 330;
  const x = (w - bw) / 2;
  const y = (h - bh) / 2;
  ctx.fillStyle = 'rgba(12, 14, 18, 0.96)';
  roundRect(ctx, x, y, bw, bh, 14);
  ctx.fill();
  ctx.strokeStyle = '#ff7a1a';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'HOW TO PLAY', x + 24, y + 38, 'bold 22px system-ui, sans-serif', '#ff7a1a');
  const lines = [
    ['Drive', 'WASD or arrow keys. Up accelerates, Down / Space brakes.'],
    ['Corners', 'Brake early, turn in late — the hairpin punishes late braking.'],
    ['Drift', 'Steer hard at speed to slide. Sparks fly, grip comes back on exit.'],
    ['Boost pads', 'Cyan chevrons on the road: cross one for a burst of speed.'],
    ['Off track', 'Grass and dirt slow you down and dull the steering.'],
    ['Win', '3 laps. First across the line after lap 3 takes the race.'],
  ];
  lines.forEach(([head, body], i) => {
    const ly = y + 72 + i * 36;
    text(ctx, head, x + 24, ly, 'bold 15px system-ui, sans-serif', '#fff');
    text(ctx, body, x + 130, ly, '14px system-ui, sans-serif', '#c8ccd4');
  });
  race.buttons = race.buttons.filter((b) => b.id !== 'close-help');
  button(ctx, race, 'close-help', 'CLOSE', x + bw - 130, y + bh - 52, 106, 36, true);
}

function drawResults(ctx, race, w, h) {
  const results = race.results || [];
  const player = results.find((r) => r.isPlayer);
  ctx.fillStyle = 'rgba(8, 10, 14, 0.72)';
  ctx.fillRect(0, 0, w, h);
  const cx = w / 2;
  const headline = player
    ? player.position === 1
      ? 'YOU WIN THE RIDGE!'
      : `YOU FINISHED ${ordinal(player.position).toUpperCase()}`
    : 'RACE OVER';
  text(ctx, headline, cx, h * 0.2, 'bold 46px system-ui, sans-serif', player && player.position === 1 ? '#ffd23e' : '#fff', 'center');
  const bw = Math.min(560, w - 80);
  const x = cx - bw / 2;
  let y = h * 0.2 + 40;
  ctx.fillStyle = 'rgba(12, 14, 18, 0.95)';
  roundRect(ctx, x, y, bw, 46 + results.length * 34, 12);
  ctx.fill();
  text(ctx, 'POS', x + 20, y + 30, 'bold 13px system-ui, sans-serif', '#c8ccd4');
  text(ctx, 'DRIVER', x + 80, y + 30, 'bold 13px system-ui, sans-serif', '#c8ccd4');
  text(ctx, 'BEST LAP', x + bw - 170, y + 30, 'bold 13px system-ui, sans-serif', '#c8ccd4');
  text(ctx, 'TIME', x + bw - 20, y + 30, 'bold 13px system-ui, sans-serif', '#c8ccd4', 'right');
  results.forEach((r, i) => {
    const ry = y + 46 + i * 34;
    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.arc(x + 28, ry - 4, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, ordinal(r.position), x + 46, ry, 'bold 15px system-ui, sans-serif', '#fff');
    text(ctx, r.isPlayer ? `${r.name}  (YOU)` : r.name, x + 80, ry, '15px system-ui, sans-serif', '#fff');
    text(ctx, formatTime(r.bestLap), x + bw - 170, ry, '15px system-ui, sans-serif', '#e8e6df');
    text(ctx, r.totalTime > 0 ? formatTime(r.totalTime) : '—', x + bw - 20, ry, '15px system-ui, sans-serif', '#e8e6df', 'right');
  });
  race.buttons = [];
  button(ctx, race, 'again', 'RACE AGAIN  (R)', cx - 130, y + 66 + results.length * 34, 260, 50, true);
  button(ctx, race, 'title', 'TITLE SCREEN  (T)', cx - 130, y + 126 + results.length * 34, 260, 50, false);
}

function drawPaused(ctx, race, w, h) {
  ctx.fillStyle = 'rgba(8, 10, 14, 0.6)';
  ctx.fillRect(0, 0, w, h);
  text(ctx, 'PAUSED', w / 2, h / 2 - 10, 'bold 44px system-ui, sans-serif', '#fff', 'center');
  text(ctx, 'P to resume · R to restart · M to mute', w / 2, h / 2 + 30, '16px system-ui, sans-serif', '#c8ccd4', 'center');
}

// ---- main entry ----

export function render(ctx, race, w, h, time) {
  const player = playerCar(race);
  const speedRatio = Math.min(1, Math.abs(player.speed) / player.def.topSpeed);

  // Camera: the chase camera from camera.js — close, looking ahead,
  // pulling back a little at speed. Shake on hits is layered on top.
  const cam = race.camera;
  if (cam && !cam.snapped) updateCamera(cam, player, 0, true);
  const zoom = cam ? cam.zoom : 1;
  const shakeX = race.shake > 0 ? (Math.random() - 0.5) * race.shake : 0;
  const shakeY = race.shake > 0 ? (Math.random() - 0.5) * race.shake : 0;
  const camX = (cam ? cam.x : player.x) + shakeX;
  const camY = (cam ? cam.y : player.y) + shakeY;

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);
  drawGround(ctx, race);
  drawTrack(ctx, race, time);
  drawSkidMarks(ctx, race.skidMarks);
  drawParticles(ctx, race);
  // Draw the field far-to-near so the player sits on top.
  const ordered = [...race.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const car of ordered) drawCar(ctx, car);
  ctx.restore();

  // Speed streaks at the screen edge when flat out.
  if (speedRatio > 0.75 && race.state === STATES.RACING) {
    ctx.save();
    ctx.globalAlpha = (speedRatio - 0.75) * 1.6;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const yy = ((i * 97 + time * 900) % (h + 80)) - 40;
      ctx.beginPath();
      ctx.moveTo(6, yy);
      ctx.lineTo(6 + 34 * speedRatio, yy + 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(w - 6, h - yy);
      ctx.lineTo(w - 6 - 34 * speedRatio, h - yy - 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (race.state === STATES.TITLE) {
    drawTitle(ctx, race, w, h);
  } else {
    drawHud(ctx, race, w, h);
    if (race.state === STATES.COUNTDOWN) drawCountdown(ctx, race, w, h);
    else if (race.state === STATES.PAUSED) drawPaused(ctx, race, w, h);
    else if (race.state === STATES.FINISHED) drawResults(ctx, race, w, h);
  }
}
