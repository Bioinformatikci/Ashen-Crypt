// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-11-18
// Shared drawing layer: a pygame-like Rect, colours, and primitives that draw on the current
// target context G. art.js and enemy_art.js draw only through these. Colours are [r,g,b] arrays.
'use strict';

/** pygame.Rect stand-in. Integer-ish box with pygame's edge semantics (touching != colliding). */
class R {
  constructor(x, y, w, h) { this.x = x; this.y = y; this.w = w; this.h = h; }
  get left() { return this.x; } set left(v) { this.x = v; }
  get top() { return this.y; } set top(v) { this.y = v; }
  get right() { return this.x + this.w; } set right(v) { this.x = v - this.w; }
  get bottom() { return this.y + this.h; } set bottom(v) { this.y = v - this.h; }
  get centerx() { return this.x + Math.floor(this.w / 2); } set centerx(v) { this.x = v - Math.floor(this.w / 2); }
  get centery() { return this.y + Math.floor(this.h / 2); } set centery(v) { this.y = v - Math.floor(this.h / 2); }
  get center() { return [this.centerx, this.centery]; }
  copy() { return new R(this.x, this.y, this.w, this.h); }
  move(dx, dy) { return new R(this.x + dx, this.y + dy, this.w, this.h); }
  inflate(dx, dy) { return new R(this.x - Math.floor(dx / 2), this.y - Math.floor(dy / 2), this.w + dx, this.h + dy); }
  colliderect(o) {
    return this.x < o.x + o.w && o.x < this.x + this.w && this.y < o.y + o.h && o.y < this.y + this.h
      && this.w > 0 && this.h > 0 && o.w > 0 && o.h > 0;
  }
  clip(o) {
    const x = Math.max(this.x, o.x), y = Math.max(this.y, o.y);
    const r = Math.min(this.right, o.right), b = Math.min(this.bottom, o.bottom);
    return r > x && b > y ? new R(x, y, r - x, b - y) : new R(x, y, 0, 0);
  }
}

// --- Palette (settings.py + art.py locals) ---
const PAL = {
  BG_TOP: [14, 12, 22], BG_BOTTOM: [36, 26, 40], GROUND: [52, 44, 58], GROUND_DARK: [40, 34, 46],
  GROUND_EDGE: [90, 78, 96], BONE: [230, 222, 200], BONE_DARK: [150, 140, 120], EMBER: [255, 140, 60],
  BLOOD: [200, 50, 60], STAMINA: [90, 200, 120], GOLD: [240, 200, 90], UI_BG: [20, 18, 26],
  UI_PANEL: [32, 28, 42], TEXT: [235, 230, 220], MUTED: [140, 130, 150], VOID: [150, 110, 230],
  ENEMY_BODY: [96, 82, 108], ENEMY_DARK: [58, 48, 68], ENEMY_CLOTH: [70, 52, 62], EYE_RED: [255, 70, 70],
  EYE_WARN: [255, 240, 220], EYE_HEAVY: [255, 150, 50], IRON: [78, 74, 86], IRON_LIGHT: [128, 122, 138],
  STEEL: [196, 200, 214], WOOD: [92, 64, 44], STONE: [74, 66, 82], STONE_LIGHT: [104, 94, 112],
  WHITE: [255, 255, 255], BLACK: [0, 0, 0],
};

// --- Target context: every primitive draws on G. setTarget() switches it (offscreen layers). ---
let G = null;
function setTarget(c) { const old = G; G = c; return old; }
/** Make an offscreen canvas of w×h and return its 2D context. */
/** Pixels per view pixel for cached sprites, so they stay sharp at the highest render scale. */
const SPRITE_K = 3;
function makeLayer(w, h) {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c.getContext('2d');
}

// --- Cosmetic randomness (particles, jitter). Never used for gameplay: that is rng(). ---
let _vseed = 12345;
function vrand() {
  _vseed = (_vseed + 0x6D2B79F5) | 0;
  let t = Math.imul(_vseed ^ (_vseed >>> 15), _vseed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function vuniform(a, b) { return a + (b - a) * vrand(); }
function vrandint(a, b) { return a + Math.floor(vrand() * (b - a + 1)); }

// --- Colour helpers ---
// Colour strings are memoised: every primitive call builds one, and the same few colours repeat
// hundreds of times a frame. The cached strings are character-for-character what was built before.
const _rgbS = new Map(), _rgbaS = new Map();
function _colKey(r, g, b) { return r >= -512 && r < 512 && g >= -512 && g < 512 && b >= -512 && b < 512 ? ((r + 512) * 1024 + g + 512) * 1024 + b + 512 : -1; }
function rgb(c) {
  const r = c[0] | 0, g = c[1] | 0, b = c[2] | 0, k = _colKey(r, g, b);
  let s = k < 0 ? undefined : _rgbS.get(k);
  if (s === undefined) { s = `rgb(${r},${g},${b})`; if (k >= 0) { if (_rgbS.size > 4096) _rgbS.clear(); _rgbS.set(k, s); } }
  return s;
}
/** a is 0..255 like pygame alpha. */
function rgba(c, a) {
  const r = c[0] | 0, g = c[1] | 0, b = c[2] | 0, k = _colKey(r, g, b), al = Math.max(0, Math.min(255, a)) / 255;
  if (k < 0 || al !== al) return `rgba(${r},${g},${b},${al})`;
  let m = _rgbaS.get(k);
  if (!m) { if (_rgbaS.size > 2048) _rgbaS.clear(); m = new Map(); _rgbaS.set(k, m); }
  let s = m.get(al);
  if (s === undefined) { s = `rgba(${r},${g},${b},${al})`; if (m.size > 256) m.clear(); m.set(al, s); }
  return s;
}
function css(c, a) { return a === undefined ? rgb(c) : rgba(c, a); }
function lerp(a, b, t) { return a + (b - a) * t; }
function lerpCol(c1, c2, t) {
  t = Math.max(0, Math.min(1, t));
  return [Math.trunc(c1[0] + (c2[0] - c1[0]) * t), Math.trunc(c1[1] + (c2[1] - c1[1]) * t), Math.trunc(c1[2] + (c2[2] - c1[2]) * t)];
}
function scaleCol(c, k) { const f = v => Math.max(0, Math.min(255, Math.trunc(v * k))); return c.length === 3 ? [f(c[0]), f(c[1]), f(c[2])] : c.map(f); }
function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
/** Removes items failing keep(), in place and in order (no new array each step); returns arr. */
function keepIf(arr, keep) { let w = 0; for (let i = 0; i < arr.length; i++) if (keep(arr[i])) arr[w++] = arr[i]; arr.length = w; return arr; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
/** Numeric tune[name], else def (tune is defined by ashen-crypt-run.html's inline script; only call inside functions). */
function tuneOr(name, def) { try { const v = tune[name]; return typeof v === 'number' ? v : def; } catch (e) { return def; } }
function easeOut(p) { return 1 - (1 - p) ** 3; }
function easeInOut(p) { return 3 * p * p - 2 * p * p * p; }
/** art.py _h: deterministic pseudo-random in [0,1). */
function hh(i) {
  i = (Math.imul(i | 0, 2654435761 | 0) + 0x9E3779B9) >>> 0;
  i ^= i >>> 15; i = Math.imul(i, 2246822519 | 0) >>> 0; i ^= i >>> 13;
  return (i & 0xFFFFFF) / 0x1000000;
}
/** art.py _pt: point from pivot at angle (deg, y down) and length, mirrored by facing. */
function pt(p, angDeg, len, f) { const a = angDeg * Math.PI / 180; return [p[0] + Math.cos(a) * len * f, p[1] + Math.sin(a) * len]; }

// --- Primitives (pygame.draw equivalents). c = colour array, a = optional alpha 0..255. ---
// lw = 0 means filled, like pygame's width argument.
function line(c, p1, p2, lw = 1, a, cap = 'butt') {
  G.strokeStyle = css(c, a); G.lineWidth = Math.max(1, lw); G.lineCap = cap;
  G.beginPath(); G.moveTo(p1[0], p1[1]); G.lineTo(p2[0], p2[1]); G.stroke();
}
function lines(c, closed, pts, lw = 1, a) {
  if (pts.length < 2) return;
  G.strokeStyle = css(c, a); G.lineWidth = Math.max(1, lw); G.lineCap = 'butt'; G.lineJoin = 'miter';
  G.beginPath(); G.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) G.lineTo(pts[i][0], pts[i][1]);
  if (closed) G.closePath(); G.stroke();
}
function circle(c, x, y, r, lw = 0, a) {
  if (r <= 0) return;
  if (lw > 0) { G.strokeStyle = css(c, a); G.lineWidth = lw; G.beginPath(); G.arc(x, y, Math.max(0.5, r - lw / 2), 0, Math.PI * 2); G.stroke(); }
  else { G.fillStyle = css(c, a); G.beginPath(); G.arc(x, y, r, 0, Math.PI * 2); G.fill(); }
}
/** Ellipse inscribed in the box x,y,w,h. */
function ellipse(c, x, y, w, h, lw = 0, a) {
  if (w <= 0 || h <= 0) return;
  G.beginPath();
  if (lw > 0) {
    G.ellipse(x + w / 2, y + h / 2, Math.max(0.5, w / 2 - lw / 2), Math.max(0.5, h / 2 - lw / 2), 0, 0, Math.PI * 2);
    G.strokeStyle = css(c, a); G.lineWidth = lw; G.stroke();
  } else { G.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); G.fillStyle = css(c, a); G.fill(); }
}
function rect(c, x, y, w, h, lw = 0, radius = 0, a) {
  if (w <= 0 || h <= 0) return;
  G.beginPath();
  if (lw > 0) {
    const o = lw / 2;
    if (radius > 0 && G.roundRect) G.roundRect(x + o, y + o, w - lw, h - lw, Math.max(0, radius - o)); else G.rect(x + o, y + o, w - lw, h - lw);
    G.strokeStyle = css(c, a); G.lineWidth = lw; G.stroke();
  } else {
    if (radius > 0 && G.roundRect) G.roundRect(x, y, w, h, Math.min(radius, w / 2, h / 2)); else G.rect(x, y, w, h);
    G.fillStyle = css(c, a); G.fill();
  }
}
/** rect() taking an R. */
function rectR(c, r, lw = 0, radius = 0, a) { rect(c, r.x, r.y, r.w, r.h, lw, radius, a); }
function poly(c, pts, lw = 0, a) {
  if (pts.length < 3) return;
  G.beginPath(); G.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) G.lineTo(pts[i][0], pts[i][1]);
  G.closePath();
  if (lw > 0) { G.strokeStyle = css(c, a); G.lineWidth = lw; G.lineJoin = 'miter'; G.stroke(); }
  else { G.fillStyle = css(c, a); G.fill(); }
}
/** pygame.draw.arc: box x,y,w,h; angles in radians counter-clockwise from +x with y up. */
function arc(c, x, y, w, h, a0, a1, lw = 1, a) {
  if (w <= 0 || h <= 0) return;
  G.beginPath(); G.ellipse(x + w / 2, y + h / 2, Math.max(0.5, w / 2 - lw / 2), Math.max(0.5, h / 2 - lw / 2), 0, -a1, -a0);
  G.strokeStyle = css(c, a); G.lineWidth = lw; G.lineCap = 'butt'; G.stroke();
}

// --- Glows ---
const _glowCache = new Map();
/** art.py _glow: additive soft halo (quadratic falloff). Cached as offscreen sprites. */
function glowAdd(x, y, radius, color, strength = 1) {
  const r = Math.max(4, Math.floor(Math.trunc(radius) / 4) * 4);
  const s = Math.max(1, Math.min(10, Math.round(strength * 10)));
  const key = r + '|' + color.join(',') + '|' + s;
  let cv = _glowCache.get(key);
  if (!cv) {
    const g = makeLayer(r * 2, r * 2);
    const k = s / 10;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    for (let i = 0; i <= 8; i++) { const t = i / 8; grad.addColorStop(t, rgb(scaleCol(color, (1 - t) ** 2 * k))); }
    g.fillStyle = grad; g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.fill();
    cv = g.canvas; _glowCache.set(key, cv);
    if (_glowCache.size > 400) _glowCache.clear();
  }
  const op = G.globalCompositeOperation; G.globalCompositeOperation = 'lighter';
  G.drawImage(cv, Math.trunc(x) - r, Math.trunc(y) - r);
  G.globalCompositeOperation = op;
}
/** enemy_art.py _glow: three stacked translucent circles (alpha 0..255). */
function glowAlpha(x, y, radius, color, alpha) {
  radius = Math.max(2, Math.trunc(radius));
  circle(color, x, y, Math.max(1, Math.trunc(radius)), 0, alpha * 0.3);
  circle(color, x, y, Math.max(1, Math.trunc(radius * 0.66)), 0, alpha * (0.3 + 0.35));
  circle(color, x, y, Math.max(1, Math.trunc(radius * 0.36)), 0, alpha * (0.3 + 0.35 * 2));
}

// --- Text ---
const SERIF = 'Georgia, "Times New Roman", serif', SANS = 'system-ui, "Segoe UI", Arial, sans-serif';
/** Centered text like main.py's text(). font: e.g. 'bold 30px ' + SERIF. */
function textC(s, font, c, x, y, a, align = 'center') {
  G.font = font; G.fillStyle = css(c, a); G.textAlign = align; G.textBaseline = 'middle'; G.fillText(s, x, y);
}
