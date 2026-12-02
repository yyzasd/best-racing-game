// Ember Ridge GP — keyboard and mouse input.
// One clear job: turn raw DOM events into the game's control state.
// The race reads `keys` and `pressed` edges; the menus read clicks.

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'brake',
  ShiftLeft: 'brake',
  ShiftRight: 'brake',
  KeyP: 'pause',
  Escape: 'pause',
  KeyM: 'mute',
  KeyR: 'restart',
  Enter: 'confirm',
  KeyT: 'title',
  KeyH: 'help',
};

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    clicks: [],
    mouse: { x: 0, y: 0 },
    // True while any of the driving keys is held — used by the title
    // screen to ignore a stray keypress.
    anyDriveKey() {
      return ['up', 'down', 'left', 'right'].some((k) => input.keys.has(k));
    },
    // Driving control for this frame: throttle 0..1, brake 0..1, steer -1..1.
    drive() {
      const left = input.keys.has('left') ? 1 : 0;
      const right = input.keys.has('right') ? 1 : 0;
      return {
        throttle: input.keys.has('up') ? 1 : 0,
        brake: input.keys.has('down') || input.keys.has('brake') ? 1 : 0,
        steer: right - left,
      };
    },
    endFrame() {
      input.pressed.clear();
      input.clicks.length = 0;
    },
  };

  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(action);
    input.keys.add(action);
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) input.keys.delete(action);
  });
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  });

  return input;
}
