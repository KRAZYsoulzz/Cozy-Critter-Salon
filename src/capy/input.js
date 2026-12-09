// ============================================================================
// XBOX CONTROLLER + HAPTIC RUMBLE + KEYBOARD/MOUSE + VIRTUAL TOUCH INPUT
// ============================================================================
import { clamp } from './config.js';
import { SFX } from './audio.js';
import { App } from './state.js';

const UI_SELECTOR = '[data-ui-interactive], .touch-stick, .touch-stick-zone, .touch-arc, .touch-btn, button, input, select, [role="button"]';

function isUiTarget(target) {
  return !!target?.closest?.(UI_SELECTOR);
}

function isTextInputActive() {
  const el = typeof document !== 'undefined' ? document.activeElement : null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || !!el.isContentEditable;
}

function normVirtualBtn(btn) {
  const s = String(btn || '');
  if (s === 'Menu' || s === 'Pause') return 'Start';
  if (s === 'MapKey') return 'Map';
  if (s === 'Jump') return 'A';
  if (s === 'Dash') return 'B';
  if (s === 'Sing') return 'X';
  if (s === 'Closet') return 'Y';
  return s;
}

const INITIAL_TOUCH_MODE = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);

// Kid-friendly analog stick shaping: kills micro-jitter deadzone & gives smooth fine control at low deflection
function shapeAnalogStick(x, y, deadzone = 0.16, exp = 1.55) {
  const mag = Math.hypot(x, y);
  if (mag <= deadzone) return [0, 0];
  const norm = clamp((mag - deadzone) / (1 - deadzone), 0, 1);
  const curved = Math.pow(norm, exp);
  const scale = curved / mag;
  return [x * scale, y * scale];
}

export const Input = {
  keys: {}, pKeys: {}, _kEdge: {}, gp: {}, pGp: {},
  vBtns: {}, pVBtns: {}, _vEdge: {},
  touchMoveX: 0, touchMoveY: 0,
  touchMode: INITIAL_TOUCH_MODE,
  usingGP: false, gpConnected: false, gpName: '',
  invertCamX: (() => { try { return localStorage.getItem('capy_invert_cam_x') === '1'; } catch { return false; } })(),
  invertCamY: (() => { try { const v = localStorage.getItem('capy_invert_cam_y'); return v === null ? true : v === '1'; } catch { return true; } })(),
  toggleInvertCamX() {
    this.invertCamX = !this.invertCamX;
    try { localStorage.setItem('capy_invert_cam_x', this.invertCamX ? '1' : '0'); } catch {}
  },
  toggleInvertCamY() {
    this.invertCamY = !this.invertCamY;
    try { localStorage.setItem('capy_invert_cam_y', this.invertCamY ? '1' : '0'); } catch {}
  },
  mx: 0, my: 0, camX: 0, camY: 0, mdx: 0, mdy: 0, rx: 0, ry: 0,
  wheelDelta: 0,
  pointer: { x: 0, y: 0, clicked: false, down: false, dragX: 0, dragY: 0 },
  typed: [],
  pad() {
    if (!navigator.getGamepads) return null;
    const pads = Array.from(navigator.getGamepads() || []).filter(p => p && p.connected);
    if (!pads.length) return null;
    const active = pads.find(p =>
      p.buttons?.some(b => b && (b.pressed || b.value > 0.55)) ||
      (Math.hypot(p.axes?.[0] || 0, p.axes?.[1] || 0) > 0.22)
    );
    return active || pads.find(p => p.mapping === 'standard') || pads[0];
  },
  rumble(w = 0.2, s = 0.35, ms = 130) {
    const p = this.pad();
    if (p?.vibrationActuator?.playEffect) {
      p.vibrationActuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration: ms,
        weakMagnitude: clamp(w, 0, 1),
        strongMagnitude: clamp(s, 0, 1)
      }).catch(() => {});
    }
  },
  setVirtualMove(dx = 0, dz = 0) {
    this.touchMoveX = clamp(Number(dx) || 0, -1, 1);
    this.touchMoveY = clamp(Number(dz) || 0, -1, 1);
    if (Math.hypot(this.touchMoveX, this.touchMoveY) > 0.05) {
      this.usingGP = false;
      this.touchMode = true;
    }
  },
  setVirtualButton(btn, down = true) {
    const k = normVirtualBtn(btn);
    if (!k) return;
    const next = !!down;
    if (next) {
      SFX.init();
      this.usingGP = false;
      this.touchMode = true;
      if (!this.vBtns[k]) this._vEdge[k] = true;
    }
    this.vBtns[k] = next;
  },
  update(dt) {
    this.pGp = { ...this.gp };
    this.gp = {};
    const p = this.pad();
    let gx = 0, gy = 0;
    this.camX = 0; this.camY = 0;
    if (p) {
      if (!this.gpConnected) { this.gpConnected = true; this.usingGP = true; }
      this.gpName = String(p.id || 'Controller').slice(0, 28);
      const btns = p.buttons || [];
      for (let i = 0; i < btns.length; i++) {
        const b = btns[i];
        const pr = Boolean(b && (b.pressed || b.value > 0.45));
        this.gp[i] = pr;
        if (pr && !this.pGp[i]) {
          this.usingGP = true;
          if (App.touchModePref !== 'on') this.touchMode = false;
          document.body.classList.add('hide-cursor');
          SFX.init();
        }
      }
      const ax0 = p.axes?.[0] || 0, ax1 = p.axes?.[1] || 0;
      if (Math.hypot(ax0, ax1) > 0.18) {
        [gx, gy] = shapeAnalogStick(ax0, ax1, 0.18, 1.55);
        this.usingGP = true;
        if (App.touchModePref !== 'on') this.touchMode = false;
        document.body.classList.add('hide-cursor');
      }
      const rx = p.axes?.[2] || 0;
      const ryStd = p.axes?.[3] || 0;
      const ryAlt = (p.mapping !== 'standard' && p.axes && p.axes.length > 5) ? (p.axes[5] || 0) : 0;
      const ry = Math.abs(ryStd) > 0.20 ? ryStd : ryAlt;
      const [crx, cry] = shapeAnalogStick(rx, ry, 0.20, 1.65);
      if (Math.abs(crx) > 0.001) this.camX = this.invertCamX ? -crx : crx;
      if (Math.abs(cry) > 0.001) this.camY = this.invertCamY ? -cry : cry;
      if (this.gp[14]) gx = -1; if (this.gp[15]) gx = 1;
      if (this.gp[12]) gy = -1; if (this.gp[13]) gy = 1;
      if (!gx && !gy && p.mapping !== 'standard' && p.axes && p.axes.length > 9) {
        const hat = p.axes[9];
        if (hat >= -1.05 && hat <= 1.05) {
          const ang = (hat + 1) * Math.PI * (7 / 8);
          gx = Math.round(Math.sin(ang));
          gy = Math.round(-Math.cos(ang));
        }
      }
    } else {
      this.gpConnected = false;
      this.gpName = '';
    }
    let kx = (this.keys.ArrowRight || this.keys.KeyD ? 1 : 0) - (this.keys.ArrowLeft || this.keys.KeyA ? 1 : 0);
    let ky = (this.keys.ArrowDown || this.keys.KeyS ? 1 : 0) - (this.keys.ArrowUp || this.keys.KeyW ? 1 : 0);
    if (kx || ky) {
      this.usingGP = false;
      const m = Math.hypot(kx, ky);
      kx /= m; ky /= m;
    }
    const [tx, ty] = shapeAnalogStick(clamp(this.touchMoveX || 0, -1, 1), clamp(this.touchMoveY || 0, -1, 1), 0.14, 1.50);
    if (Math.hypot(gx, gy) > 0.01) {
      this.mx = gx;
      this.my = gy;
    } else {
      this.mx = kx + tx;
      this.my = ky + ty;
    }
    const m = Math.hypot(this.mx, this.my);
    if (m > 1) { this.mx /= m; this.my /= m; }
    this.mdx = 0; this.mdy = 0;
    const sx = this.mx > 0.55 ? 1 : (this.mx < -0.55 ? -1 : 0);
    const sy = this.my > 0.55 ? 1 : (this.my < -0.55 ? -1 : 0);
    if (sx) { this.rx -= dt; if (this.rx <= 0) { this.mdx = sx; this.rx = this.rx === -dt ? 0.28 : 0.15; } } else this.rx = 0;
    if (sy) { this.ry -= dt; if (this.ry <= 0) { this.mdy = sy; this.ry = this.ry === -dt ? 0.28 : 0.15; } } else this.ry = 0;
  },
  end() {
    this.pKeys = { ...this.keys };
    this._kEdge = {};
    this.pVBtns = { ...this.vBtns };
    this._vEdge = {};
    this.pointer.clicked = false;
    this.pointer.dragX = 0;
    this.pointer.dragY = 0;
    this.wheelDelta = 0;
    this.typed.length = 0;
  },
  kj(c)     { return !!this._kEdge[c] || (!!this.keys[c] && !this.pKeys[c]); },
  gj(b)     { return !!this.gp[b] && !this.pGp[b]; },
  vj(b)     { const k = normVirtualBtn(b); return !!this._vEdge[k] || (!!this.vBtns[k] && !this.pVBtns[k]); },
  A()         { return this.gj(0) || this.kj('Space') || this.kj('Enter') || this.vj('A'); },
  Jump()      { return this.gj(0) || this.kj('Space') || this.vj('A'); },
  Interact()  { return this.kj('KeyF') || this.kj('Enter') || this.vj('Interact'); },
  SprintHeld(){ return Boolean(this.keys.ShiftLeft || this.keys.ShiftRight || this.gp[5] || this.vBtns.Sprint); },
  CamReset()  { return this.kj('KeyR') || this.gj(11) || this.vj('CamReset'); },
  B()         { return this.gj(1) || this.kj('ShiftLeft') || this.kj('ShiftRight') || this.kj('KeyZ') || this.vj('B'); },
  X()         { return this.gj(2) || this.kj('KeyE') || this.kj('KeyX') || this.vj('X'); },
  Y()         { return this.gj(3) || this.kj('KeyQ') || this.kj('KeyC') || this.vj('Y'); },
  LB()        { return this.gj(4) || this.kj('BracketLeft') || this.vj('LB'); },
  RB()        { return this.gj(5) || this.kj('BracketRight') || this.vj('RB'); },
  LT()        { return this.gj(6) || this.vj('LT'); },
  RT()        { return this.gj(7) || this.kj('KeyR') || this.vj('RT'); },
  Select()    { return this.gj(8) || this.kj('KeyV') || this.vj('Select'); },
  Start()     { return this.gj(9) || this.kj('Escape') || this.vj('Start'); },
  MapKey()    { return this.gj(8) || this.kj('KeyM') || this.kj('Tab') || this.vj('Map'); },
  CamToggle() { return this.kj('KeyV') || this.vj('CamLock'); },
  Slam()      { return this.kj('ControlLeft') || this.kj('ControlRight') || this.vj('Slam'); },
  Floatie()   { return this.kj('KeyG') || this.vj('Floatie'); },
  SkyTime()   { return this.kj('KeyT') || this.vj('SkyTime'); }
};

addEventListener('gamepadconnected', () => {
  Input.gpConnected = true;
  Input.usingGP = true;
  if (App.touchModePref !== 'on') Input.touchMode = false;
  SFX.init();
  SFX.glam();
  Input.rumble(0.25, 0.4, 180);
});
addEventListener('gamepaddisconnected', () => {
  Input.gpConnected = Boolean(Input.pad());
  if (!Input.gpConnected) Input.gp = {};
});

// True multi-touch canvas tracker (never steals joystick or action-button touches!)
const canvasTouches = new Map();
let camTouchId = null;
let pinchDist = 0;
let lastTouchTapMs = 0;
let dragStartX = 0;
let dragStartY = 0;
let dragMoved = false;
let downBtn = -1;
let suppressCtxMenu = false;

addEventListener('keydown', e => {
  SFX.init();
  Input.usingGP = false;
  if (App.touchModePref !== 'on') Input.touchMode = false;
  if (isTextInputActive()) {
    if (e.code === 'Escape') Input.keys[e.code] = true;
    return;
  }
  if (!Input.keys[e.code]) {
    Input._kEdge[e.code] = true;
    if (e.code === 'Backquote') {
      App.debug.open = !App.debug.open;
    } else if (e.key.length === 1 && /^[a-zA-Z0-9 !♥★-]$/.test(e.key)) {
      Input.typed.push(e.key);
    } else if (e.key === 'Backspace') {
      Input.typed.push('DEL');
    } else if (e.key === 'Enter') {
      Input.typed.push('OK');
    }
  }
  Input.keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
});

addEventListener('keyup', e => {
  Input.keys[e.code] = false;
});

addEventListener('blur', () => {
  Input.keys = {};
  Input._kEdge = {};
  Input.pointer.down = false;
  canvasTouches.clear();
  camTouchId = null;
  pinchDist = 0;
  dragMoved = false;
  downBtn = -1;
  suppressCtxMenu = false;
});

addEventListener('mousemove', e => {
  if (Input.pointer.down) {
    if (e.buttons === 0) {
      Input.pointer.down = false;
      downBtn = -1;
    } else {
      Input.pointer.dragX += e.clientX - Input.pointer.x;
      Input.pointer.dragY += e.clientY - Input.pointer.y;
      if (!dragMoved && Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) >= 6) {
        dragMoved = true;
      }
    }
  }
  Input.pointer.x = e.clientX;
  Input.pointer.y = e.clientY;
  document.body.classList.remove('hide-cursor');
});

addEventListener('pointerdown', e => {
  if (isUiTarget(e.target)) return;
  SFX.init();
});

addEventListener('mousedown', e => {
  if (isUiTarget(e.target)) return;
  if (e.button !== 0 && e.button !== 2) return;
  if (performance.now() - lastTouchTapMs < 450) return;
  SFX.init();
  Input.usingGP = false;
  Input.pointer.x = e.clientX;
  Input.pointer.y = e.clientY;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  dragMoved = false;
  downBtn = e.button;
  suppressCtxMenu = (e.button === 2);
  Input.pointer.down = true;
});

addEventListener('mouseup', e => {
  if (!Input.pointer.down) return;
  const moved = Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY);
  if (downBtn === 0 && !dragMoved && moved < 6 && performance.now() - lastTouchTapMs >= 450) {
    Input.pointer.clicked = true;
  }
  Input.pointer.down = false;
  downBtn = -1;
});

function computePinchDist() {
  if (canvasTouches.size < 2) return 0;
  const it = canvasTouches.values();
  const a = it.next().value;
  const b = it.next().value;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

addEventListener('touchstart', e => {
  Input.touchMode = true;
  Input.usingGP = false;
  if (!e.changedTouches) return;
  for (const t of e.changedTouches) {
    if (isUiTarget(t.target)) continue;
    SFX.init();
    canvasTouches.set(t.identifier, {
      x: t.clientX, y: t.clientY,
      startX: t.clientX, startY: t.clientY,
      moved: false
    });
    if (canvasTouches.size === 1) {
      camTouchId = t.identifier;
      Input.pointer.x = t.clientX;
      Input.pointer.y = t.clientY;
    } else if (canvasTouches.size >= 2) {
      pinchDist = computePinchDist();
      for (const rec of canvasTouches.values()) rec.moved = true;
    }
  }
}, { passive: true });

addEventListener('touchmove', e => {
  if (!canvasTouches.size || !e.changedTouches) return;
  for (const t of e.changedTouches) {
    const rec = canvasTouches.get(t.identifier);
    if (!rec) continue;
    const dx = t.clientX - rec.x;
    const dy = t.clientY - rec.y;
    rec.x = t.clientX;
    rec.y = t.clientY;
    if (!rec.moved && Math.hypot(t.clientX - rec.startX, t.clientY - rec.startY) >= 8) {
      rec.moved = true;
    }
    if (canvasTouches.size === 1 && t.identifier === camTouchId) {
      Input.pointer.dragX += dx;
      Input.pointer.dragY += dy;
      Input.pointer.x = t.clientX;
      Input.pointer.y = t.clientY;
    }
  }
  if (canvasTouches.size >= 2) {
    const curDist = computePinchDist();
    if (pinchDist > 10 && curDist > 10) {
      const delta = pinchDist - curDist;
      Input.wheelDelta = clamp((Input.wheelDelta || 0) + delta * 0.028, -4, 4);
    }
    pinchDist = curDist;
  }
}, { passive: true });

function clearTouch(e) {
  if (!canvasTouches.size || !e.changedTouches) return;
  for (const t of e.changedTouches) {
    const rec = canvasTouches.get(t.identifier);
    if (!rec) continue;
    if (e.type === 'touchend' && canvasTouches.size === 1 && !rec.moved && Math.hypot(t.clientX - rec.startX, t.clientY - rec.startY) < 10) {
      Input.pointer.clicked = true;
      lastTouchTapMs = performance.now();
    }
    canvasTouches.delete(t.identifier);
    if (t.identifier === camTouchId) camTouchId = null;
  }
  if (canvasTouches.size < 2) pinchDist = 0;
  if (canvasTouches.size === 1 && camTouchId === null) {
    const [remId, remRec] = canvasTouches.entries().next().value;
    camTouchId = remId;
    Input.pointer.x = remRec.x;
    Input.pointer.y = remRec.y;
  }
}
addEventListener('touchend', clearTouch, { passive: true });
addEventListener('touchcancel', clearTouch, { passive: true });

addEventListener('wheel', e => {
  if (isUiTarget(e.target) || !e.deltaY) return;
  Input.wheelDelta = clamp((Input.wheelDelta || 0) + Math.sign(e.deltaY), -4, 4);
}, { passive: true });

addEventListener('contextmenu', e => {
  if (!isUiTarget(e.target) || suppressCtxMenu) e.preventDefault();
  suppressCtxMenu = false;
});
