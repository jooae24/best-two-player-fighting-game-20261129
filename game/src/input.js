// Keyboard input for both fighters on one keyboard, plus the confirm /
// pause / restart keys. Held keys read every frame; attack keys fire once
// per press (edge-triggered), so holding a punch does not repeat it.
//
//   Player 1 — KAI:  A/D move, W jump, S block,
//                    F jab, G heavy, H sweep, J uppercut, K fireball, L dash strike
//   Player 2 — MIRA: arrows move/jump/block,
//                    , jab, . heavy, / sweep, M uppercut, N fireball, B dash strike
//   Both: Enter start/confirm, P pause, R rematch, T back to title.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_TITLE = 'title';

const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', heavy: 'KeyG', sweep: 'KeyH',
  uppercut: 'KeyJ', fireball: 'KeyK', dashstrike: 'KeyL',
};
const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'Comma', heavy: 'Period', sweep: 'Slash',
  uppercut: 'KeyM', fireball: 'KeyN', dashstrike: 'KeyB',
};
const META_KEYS = {
  [ACTION_CONFIRM]: ['Enter', 'Space'],
  [ACTION_PAUSE]: ['KeyP'],
  [ACTION_RESTART]: ['KeyR'],
  [ACTION_TITLE]: ['KeyT'],
};

/** An empty per-fighter input: every control released. */
export function emptyInput() {
  return {
    left: false, right: false, jump: false, block: false,
    jab: false, heavy: false, sweep: false,
    uppercut: false, fireball: false, dashstrike: false,
  };
}

/**
 * Reads the keyboard. `read()` returns fresh per-fighter inputs plus the
 * meta actions pressed since the last read; attack keys are edges, movement
 * keys are held state. The handler prevents the page scrolling on arrows
 * and space while the game has focus.
 */
export function createInput(target) {
  const down = new Set();
  const pressed = new Set();
  const allCodes = new Set([
    ...Object.values(P1_KEYS), ...Object.values(P2_KEYS),
    ...Object.values(META_KEYS).flat(),
  ]);

  function onKeyDown(event) {
    if (!allCodes.has(event.code)) return;
    event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    down.add(event.code);
  }
  function onKeyUp(event) {
    down.delete(event.code);
  }
  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => { down.clear(); pressed.clear(); });

  function fighterInput(keys) {
    const input = emptyInput();
    for (const [action, code] of Object.entries(keys)) {
      // Movement and block read held state; jump and every attack fire once
      // per press, so holding a key never repeats the move.
      input[action] = action === 'left' || action === 'right' || action === 'block'
        ? down.has(code)
        : pressed.has(code);
    }
    return input;
  }

  return {
    read() {
      const out = {
        p1: fighterInput(P1_KEYS),
        p2: fighterInput(P2_KEYS),
        actions: new Set(),
      };
      for (const [action, codes] of Object.entries(META_KEYS)) {
        if (codes.some((code) => pressed.has(code))) out.actions.add(action);
      }
      pressed.clear();
      return out;
    },
    /** For tests and the autopilot: press a code as if the keyboard did. */
    inject(code) { pressed.add(code); down.add(code); },
    release(code) { down.delete(code); },
  };
}
