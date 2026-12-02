// Ironclad Arena: World Fighter — keyboard, mouse and gamepad input.
// Player 1: WASD + U/I/J/K + L + Space. Player 2: arrows + numpad (or
// laptop fallback , . ; ' and / + Enter). Menus work with mouse clicks and
// the keyboard. A short input buffer keeps dial-a-combo inputs alive for a
// few frames, so special moves still come out when pressed a beat early.

export const P1_KEYS = {
  left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
  lp: ['KeyU'], rp: ['KeyI'], lk: ['KeyJ'], rk: ['KeyK'],
  throw: ['KeyL'], rage: ['Space', 'KeyO'], dash: ['ShiftLeft'],
  confirm: ['Enter', 'Space'], back: ['Escape'], pause: ['KeyP'],
};

export const P2_KEYS = {
  left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
  lp: ['Numpad7', 'Comma'], rp: ['Numpad8', 'Period'], lk: ['Numpad4', 'Semicolon'], rk: ['Numpad5', 'Quote'],
  throw: ['Numpad6', 'Slash'], rage: ['Numpad0', 'Enter'], dash: ['ShiftRight'],
};

const BUFFER_FRAMES = 10;

function emptyHeld() {
  return { left: false, right: false, up: false, down: false, lp: false, rp: false, lk: false, rk: false, throw: false, rage: false, dash: false };
}

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
  const buffer1 = [];
  const buffer2 = [];
  let padPrev = [];
  let anyKey = false;

  function codeToAction(code, map) {
    const names = Object.keys(map);
    for (let i = 0; i < names.length; i += 1) {
      if (map[names[i]].indexOf(code) !== -1) return names[i];
    }
    return null;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    pressed.add(event.code);
    anyKey = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(event.code) !== -1) event.preventDefault();
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
    anyKey = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  function heldFor(map) {
    const held = emptyHeld();
    const names = Object.keys(map);
    for (let i = 0; i < names.length; i += 1) {
      const list = map[names[i]];
      for (let j = 0; j < list.length; j += 1) {
        if (keys.has(list[j])) {
          held[names[i]] = true;
          break;
        }
      }
    }
    return held;
  }

  function freshFor(map) {
    const out = [];
    pressed.forEach((code) => {
      const action = codeToAction(code, map);
      if (action) out.push(action);
    });
    return out;
  }

  /** Poll the first two gamepads; returns held actions per pad (or null). */
  function pollPads() {
    let pads = [];
    try {
      pads = navigator.getGamepads ? navigator.getGamepads() : [];
    } catch {
      pads = [];
    }
    const result = [null, null];
    for (let p = 0; p < 2; p += 1) {
      const pad = pads[p];
      if (!pad || !pad.connected) continue;
      const b = pad.buttons;
      const ax = pad.axes[0] || 0;
      const ay = pad.axes[1] || 0;
      const held = emptyHeld();
      held.left = (b[14] && b[14].pressed) || ax < -0.4;
      held.right = (b[15] && b[15].pressed) || ax > 0.4;
      held.up = (b[12] && b[12].pressed) || ay < -0.5;
      held.down = (b[13] && b[13].pressed) || ay > 0.5;
      held.lp = !!(b[2] && b[2].pressed);
      held.rp = !!(b[3] && b[3].pressed);
      held.lk = !!(b[0] && b[0].pressed);
      held.rk = !!(b[1] && b[1].pressed);
      held.throw = !!(b[4] && b[4].pressed);
      held.rage = !!(b[5] && b[5].pressed);
      held.dash = !!(b[6] && b[6].pressed);
      const fresh = [];
      const prev = padPrev[p] || {};
      const names = Object.keys(held);
      for (let i = 0; i < names.length; i += 1) {
        if (held[names[i]] && !prev[names[i]]) fresh.push(names[i]);
      }
      padPrev[p] = held;
      result[p] = { held, fresh };
    }
    return result;
  }

  function pushBuffer(buffer, actions) {
    for (let i = 0; i < actions.length; i += 1) buffer.push({ action: actions[i], age: 0 });
    while (buffer.length > 24) buffer.shift();
  }

  /** Advance one frame: age buffers, merge pads, and return both players' state. */
  function poll() {
    const pads = pollPads();
    const p1 = { held: heldFor(P1_KEYS), fresh: freshFor(P1_KEYS) };
    const p2 = { held: heldFor(P2_KEYS), fresh: freshFor(P2_KEYS) };
    for (let p = 0; p < 2; p += 1) {
      if (!pads[p]) continue;
      const target = p === 0 ? p1 : p2;
      const names = Object.keys(pads[p].held);
      for (let i = 0; i < names.length; i += 1) {
        if (pads[p].held[names[i]]) target.held[names[i]] = true;
      }
      for (let i = 0; i < pads[p].fresh.length; i += 1) {
        if (target.fresh.indexOf(pads[p].fresh[i]) === -1) target.fresh.push(pads[p].fresh[i]);
      }
    }
    pushBuffer(buffer1, p1.fresh);
    pushBuffer(buffer2, p2.fresh);
    for (let i = 0; i < buffer1.length; i += 1) buffer1[i].age += 1;
    for (let i = 0; i < buffer2.length; i += 1) buffer2[i].age += 1;
    for (let i = buffer1.length - 1; i >= 0; i -= 1) if (buffer1[i].age > BUFFER_FRAMES) buffer1.splice(i, 1);
    for (let i = buffer2.length - 1; i >= 0; i -= 1) if (buffer2[i].age > BUFFER_FRAMES) buffer2.splice(i, 1);
    pressed.clear();
    return { p1, p2, buffer1, buffer2, mouse, anyKey };
  }

  /** True when the named action was freshly pressed this frame (player 1 map). */
  function actionPressed(action) {
    const list = P1_KEYS[action] || [];
    for (let i = 0; i < list.length; i += 1) {
      if (pressed.has(list[i])) return true;
    }
    return false;
  }

  function consumeClick() {
    if (!mouse.clicked) return null;
    mouse.clicked = false;
    return { x: mouse.clickX, y: mouse.clickY };
  }

  return { poll, actionPressed, consumeClick, mouse };
}
