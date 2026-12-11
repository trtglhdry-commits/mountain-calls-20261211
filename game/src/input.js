// Keyboard input for a turn-based game: every keypress is one queued
// action, taken once by the loop, so a press between two frames is never
// lost and never counted twice. Arrows and WASD move, '.' waits, E eats a
// ration, B breaks the curse, 1/2/3 answer a choice, Space starts or
// restarts, P pauses.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const MOVES = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput() {
  const queue = [];
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (MOVES[event.code]) {
      const [dx, dy] = MOVES[event.code];
      queue.push({ type: 'move', dx, dy });
    } else if (event.code === 'Period') {
      queue.push({ type: 'wait' });
    } else if (event.code === 'KeyE') {
      queue.push({ type: 'eat' });
    } else if (event.code === 'KeyB') {
      queue.push({ type: 'break' });
    } else if (event.code === 'Digit1' || event.code === 'Numpad1') {
      queue.push({ type: 'choose', n: 1 });
    } else if (event.code === 'Digit2' || event.code === 'Numpad2') {
      queue.push({ type: 'choose', n: 2 });
    } else if (event.code === 'Digit3' || event.code === 'Numpad3') {
      queue.push({ type: 'choose', n: 3 });
    } else if (CONFIRM.has(event.code)) {
      actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      actions |= ACTION_PAUSE;
    } else {
      return;
    }
    event.preventDefault();
  });

  return {
    /** The next queued turn action, or null. */
    take() {
      return queue.shift() || null;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
