// Void Velocity 2D — keyboard and mouse input, kept as a plain object of
// currently-held keys plus one-shot actions consumed by the loop.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);

export function createInput(canvas) {
  const down = new Set();
  let queued = 0;

  function key(e, pressed) {
    if (LEFT.has(e.code) || RIGHT.has(e.code) || UP.has(e.code) || DOWN.has(e.code)) {
      e.preventDefault();
      if (pressed) down.add(e.code);
      else down.delete(e.code);
      return;
    }
    if (!pressed) return;
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      queued |= ACTION_CONFIRM;
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      queued |= ACTION_PAUSE;
    } else if (e.code === 'KeyM') {
      queued |= ACTION_MUTE;
    }
  }

  window.addEventListener('keydown', (e) => key(e, true));
  window.addEventListener('keyup', (e) => key(e, false));
  canvas.addEventListener('pointerdown', () => { queued |= ACTION_CONFIRM; });

  const has = (set) => [...set].some((code) => down.has(code));

  return {
    direction() {
      return (has(RIGHT) ? 1 : 0) - (has(LEFT) ? 1 : 0);
    },
    throttle() {
      return has(UP) ? 1 : 0;
    },
    brake() {
      return has(DOWN) ? 1 : 0;
    },
    takeActions() {
      const taken = queued;
      queued = 0;
      return taken;
    },
  };
}
