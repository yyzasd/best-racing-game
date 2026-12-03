// Ember Ridge GP — skid marks.
// One clear job: the dark tyre lines a sliding car leaves on the
// ribbon. Marks are laid down at the rear wheels while a car drifts,
// fade slowly, and are capped so a long race never grows the list
// without bound. They are drawn under the cars, so a drift reads on
// the road even with the sound off.

import { SKID } from './config.js';

export function createSkidMarks() {
  return { segments: [] };
}

function rearWheels(car) {
  const backX = car.x - Math.cos(car.angle) * 15;
  const backY = car.y - Math.sin(car.angle) * 15;
  const nx = -Math.sin(car.angle);
  const ny = Math.cos(car.angle);
  return {
    left: { x: backX + nx * 9, y: backY + ny * 9 },
    right: { x: backX - nx * 9, y: backY - ny * 9 },
  };
}

// Record this frame's wheel positions for a drifting car. Called once
// per car per tick from the race update.
export function addSkidMarks(marks, car) {
  if (!car.drifting || car.speed < 300) {
    car.skidPrev = null;
    return;
  }
  const wheels = rearWheels(car);
  if (car.skidPrev) {
    for (const side of ['left', 'right']) {
      marks.segments.push({
        x1: car.skidPrev[side].x,
        y1: car.skidPrev[side].y,
        x2: wheels[side].x,
        y2: wheels[side].y,
        life: SKID.lifeSeconds,
      });
    }
    if (marks.segments.length > SKID.maxSegments) {
      marks.segments.splice(0, marks.segments.length - SKID.maxSegments);
    }
  }
  car.skidPrev = wheels;
}

export function updateSkidMarks(marks, dt) {
  for (let i = marks.segments.length - 1; i >= 0; i--) {
    marks.segments[i].life -= dt;
    if (marks.segments[i].life <= 0) marks.segments.splice(i, 1);
  }
}

export function drawSkidMarks(ctx, marks) {
  if (marks.segments.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = SKID.lineWidth;
  for (const s of marks.segments) {
    const alpha = Math.min(1, s.life / 8) * 0.55;
    ctx.strokeStyle = `rgba(18, 18, 18, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.restore();
}
