// Ember Ridge GP — the chase camera.
// One clear job: where the eye sits. The camera follows the player
// closely so the cars read at a glance, looks ahead along the heading
// so the next corner stays in frame, and pulls back a little at full
// speed so the road ahead opens up. All movement is smoothed, so the
// frame never jumps — except on a fresh start, when it snaps to the grid.

import { CAMERA } from './config.js';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function createCamera(x, y) {
  return {
    x,
    y,
    zoom: CAMERA.zoomClose,
    lookX: 0,
    lookY: 0,
    snapped: false,
  };
}

// Ease the camera toward the player each frame. `snap` recentres it at
// once (race start, restart); otherwise it chases with a short lag,
// which is what makes speed read in the frame.
export function updateCamera(camera, player, dt, snap) {
  const speedRatio = clamp(Math.abs(player.speed) / player.def.topSpeed, 0, 1);
  const look = CAMERA.lookaheadMax * speedRatio;
  const targetLookX = Math.cos(player.angle) * look;
  const targetLookY = Math.sin(player.angle) * look;
  const targetX = player.x + targetLookX;
  const targetY = player.y + targetLookY;
  const targetZoom = CAMERA.zoomClose - (CAMERA.zoomClose - CAMERA.zoomFar) * speedRatio;
  if (snap || !camera.snapped) {
    camera.x = targetX;
    camera.y = targetY;
    camera.lookX = targetLookX;
    camera.lookY = targetLookY;
    camera.zoom = targetZoom;
    camera.snapped = true;
    return;
  }
  const follow = 1 - Math.exp(-CAMERA.followRate * dt);
  const zoomEase = 1 - Math.exp(-CAMERA.zoomRate * dt);
  camera.x += (targetX - camera.x) * follow;
  camera.y += (targetY - camera.y) * follow;
  camera.lookX += (targetLookX - camera.lookX) * follow;
  camera.lookY += (targetLookY - camera.lookY) * follow;
  camera.zoom += (targetZoom - camera.zoom) * zoomEase;
}
