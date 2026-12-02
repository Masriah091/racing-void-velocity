// Void Velocity — keyboard and mouse input: arrows/WASD to drive, Space/Enter
// to confirm menus, P or Escape to pause, M to mute. Clicking also confirms.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'confirm', Enter: 'confirm',
  KeyP: 'pause', Escape: 'pause',
  KeyM: 'mute',
};

export function createInput(canvas) {
  const held = { left: false, right: false, up: false, down: false };
  let actions = 0;

  function onKey(event, down) {
    const name = KEYMAP[event.code];
    if (!name) return;
    event.preventDefault();
    if (name === 'confirm' && down) actions |= ACTION_CONFIRM;
    else if (name === 'pause' && down) actions |= ACTION_PAUSE;
    else if (name === 'mute' && down) actions |= ACTION_MUTE;
    else held[name] = down;
  }

  function onClick() {
    actions |= ACTION_CONFIRM;
  }

  window.addEventListener('keydown', (e) => onKey(e, true));
  window.addEventListener('keyup', (e) => onKey(e, false));
  canvas.addEventListener('pointerdown', onClick);

  return {
    /** -1 (left) .. 1 (right) from the keys currently held. */
    direction() {
      return (held.right ? 1 : 0) - (held.left ? 1 : 0);
    },
    throttle() {
      return held.up ? 1 : 0;
    },
    brake() {
      return held.down ? 1 : 0;
    },
    /** One-shot actions since the last call; clears them. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
