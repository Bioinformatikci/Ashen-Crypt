// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does hand-drawn pixel art (free packs) look less machine-made than the painted pieces? (effects)
// Combat effects of the player side as pixel sprites. Sheets are made by design/v11/fx_build.py and fx_bits.py from
// ansimuz's Gothicvania packs (CC0) and tbbk's sword slash (CC0): columns are frames, rows are elements (palettes).
// Drawing only: reads game state, never writes it, never calls rng()/vrand(). Until the sheets have loaded the old drawing runs.
'use strict';

// ---------------------------------------------------------------- sheets
const PV_ALL = ['ivory', 'fire', 'blue', 'void', 'gold', 'glass', 'slate', 'rot', 'earth', 'sand', 'rose'];
/** name: [frame w, frame h, frames, rows, anchor x, anchor y] */
const PV_SHEET = {
  burst: [64, 64, 7, PV_ALL, 32, 63], jab: [64, 64, 7, PV_ALL, 1, 32], ring: [64, 64, 4, PV_ALL, 32, 32], glint: [32, 32, 3, PV_ALL, 16, 16],
  dome: [64, 64, 7, ['fire', 'rot', 'void', 'glass', 'gold'], 32, 50], bolt: [64, 128, 9, ['src', 'blue'], 32, 126],
  spark: [32, 32, 7, ['blue', 'void', 'gold', 'rose', 'slate', 'rot'], 16, 16], cloud: [39, 49, 6, ['dust', 'rot', 'sand', 'slate', 'earth', 'fire', 'void'], 19, 49],
  puff: [16, 16, 4, ['dust', 'rot', 'sand', 'slate', 'earth', 'fire', 'void', 'ivory'], 8, 15], flame: [44, 52, 5, ['fire', 'rot', 'blue', 'gold'], 21, 51],
  fireball: [19, 16, 3, ['fire'], 13, 8], bigball: [26, 26, 3, ['fire'], 13, 13], breath: [160, 96, 5, ['fire'], 80, 95],
  slash: [64, 47, 9, PV_ALL, 32, 24], spire: [72, 80, 1, ['earth'], 34, 80], stones: [27, 40, 4, ['earth'], 13, 40], bits: [13, 13, 38, ['bits'], 6, 6],
};
const PV_BITS = ['chip0', 'chip1', 'chip2', 'rib', 'tooth', 'rock0', 'rock1', 'clod0', 'clod1', 'slab0', 'slab1', 'shardR', 'shardDR', 'shardD', 'flameA', 'flameB', 'flameC', 'bubble', 'bubpop', 'drop',
  'arcA', 'arcB', 'vial0', 'vial1', 'needle', 'ember0', 'ember1', 'soul0', 'soul1', 'glass_a', 'glass_b', 'i_burn', 'i_shock', 'i_rot', 'i_slow', 'i_weighted', 'i_snare', 'i_rent'];
const PV_BI = {}; PV_BITS.forEach((n, i) => { PV_BI[n] = i; });
for (const n in PV_SHEET) px_load('fx-' + n + '.png');
let _pvOK = false;
/** True once every effect sheet is in. */
function pv_ready() {
  if (_pvOK) return true;
  for (const n in PV_SHEET) if (!PX_IMG['fx-' + n + '.png']) return false;
  return (_pvOK = true);
}
/** The hero wears a sheet whose attack frames already hold the drawn sword arc. */
function pv_heroSheet(key) { const k = PX_DEF.hero[key] || PX_DEF.hero.default; return !!k && px_ready(k); }

const PV_U = 1.5; // game px per art px
/** Five tones per element, dark to light, as in fx_build.py. */
const PV_RAMP = {
  ivory: ['#5c3747', '#af9785', '#ffd9b9', '#ffecd0', '#ffffff'], fire: ['#a62a21', '#de4a20', '#ff9420', '#ffde6a', '#ffffff'],
  blue: ['#2058d0', '#007fda', '#00a0f8', '#a6fcdb', '#ffffff'], void: ['#57197c', '#8a3a9c', '#ea5ee1', '#fc95fe', '#ffffff'],
  gold: ['#671915', '#bc6c17', '#ffcc61', '#ffde6a', '#ffffff'], glass: ['#2058d0', '#00a0f8', '#20d6c7', '#a6fcdb', '#ffffff'],
  slate: ['#2d2c56', '#5a6088', '#8c94b4', '#c0cbdc', '#ffffff'], rot: ['#134908', '#2e6f00', '#57a805', '#a8d84a', '#ecffa8'],
  dust: ['#40354e', '#5c4c66', '#7d6b82', '#a494a4', '#c8bcc4'], earth: ['#331a19', '#5f2e25', '#9b5e42', '#c5785a', '#e1924d'],
  sand: ['#7a5a52', '#af9785', '#e1b48a', '#ffd9b9', '#ffffff'], rose: ['#810936', '#c23a5e', '#e6788c', '#ffbecd', '#ffffff'],
  blood: ['#331a19', '#810936', '#cc1c1c', '#ed053e', '#f15f25'],
};
const _pvEl = new Map();
/** The element nearest to a game colour [r,g,b]. */
function pv_el(c) {
  if (!c) return 'ivory';
  const key = ((c[0] | 0) << 16) | ((c[1] | 0) << 8) | (c[2] | 0); let e = _pvEl.get(key); if (e) return e;
  const [r, g, b] = c, mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx - mn;
  if (s < 46) e = mx < 170 ? (r > b + 18 ? 'earth' : 'dust') : b > r + 6 ? 'slate' : 'ivory';
  else {
    let h = mx === r ? 60 * ((g - b) / s) : mx === g ? 120 + 60 * ((b - r) / s) : 240 + 60 * ((r - g) / s); if (h < 0) h += 360;
    if (h < 10 || h > 345) e = mx < 220 ? 'blood' : 'rose';
    else if (h < 46) e = s > 110 ? (h < 38 ? 'fire' : 'gold') : mx < 190 ? 'earth' : 'sand';
    else if (h < 62) e = 'gold'; else if (h < 150) e = 'rot'; else if (h < 199) e = 'glass';
    else if (h < 240) e = s < 60 ? 'slate' : 'blue'; else if (h < 315) e = 'void'; else e = 'rose';
  }
  if (_pvEl.size > 300) _pvEl.clear(); _pvEl.set(key, e); return e;
}
function pv_row(rows, el) { let i = rows.indexOf(el); if (i < 0) i = rows.indexOf(PV_NEAR[el]); return i < 0 ? 0 : i; }
const PV_NEAR = { blood: 'rose', rose: 'void', glass: 'blue', dust: 'slate', earth: 'sand', sand: 'ivory', ivory: 'dust', gold: 'fire', slate: 'dust', fire: 'gold', blue: 'slate', void: 'slate' };
/** Draws frame i of a sheet in element el with its anchor at (x, y), screen px. flip: -1 mirrors it. */
function pv(name, el, i, x, y, flip = 1, a = 1, k = PV_U, up = 1) {
  const d = PV_SHEET[name], im = PX_IMG['fx-' + name + '.png']; if (!im || i < 0 || i >= d[2] || a <= 0.02) return;
  const w = d[0], h = d[1], sy = pv_row(d[3], el) * h; x = Math.round(x * 2) / 2; y = Math.round(y * 2) / 2;
  const sm = G.imageSmoothingEnabled, ga = G.globalAlpha; G.imageSmoothingEnabled = false; if (a < 1) G.globalAlpha = ga * a;
  if (flip < 0 || up < 0) { G.save(); G.translate(x, y); G.scale(flip, up); G.drawImage(im, i * w, sy, w, h, -d[4] * k, -d[5] * k, w * k, h * k); G.restore(); }
  else G.drawImage(im, i * w, sy, w, h, x - d[4] * k, y - d[5] * k, w * k, h * k);
  G.imageSmoothingEnabled = sm; G.globalAlpha = ga;
}
function pv_bit(name, x, y, flip = 1, a = 1, up = 1) { pv('bits', 'bits', PV_BI[name], x, y, flip, a, PV_U, up); }
/** Frame number between a and b for q in 0..1. */
function pv_f(q, a, b) { return a + Math.min(b - a, Math.floor(clamp01(q) * (b - a + 1))); }

// ---------------------------------------------------------------- pixel primitives: shapes the packs cannot give (threads, long rings)
// They fill whole 1.5 px cells of a grid fixed to the world, so nothing is smoothed and nothing crawls when the camera moves.
let _pvFx = 0; // cam's offset inside a cell
const _pvC = v => Math.floor(v / PV_U);
function pv_cells(x, y, w, h) { G.rect(x * PV_U - _pvFx, y * PV_U, w * PV_U, h * PV_U); }
/** Alpha in quarter steps: a pixel artist fades in a few clear steps. */
function pv_a(a) { return a === undefined ? 1 : Math.ceil(clamp01(a / 255) * 4 - 0.15) / 4; }
function pv_begin() { G.beginPath(); }
function pv_end(c, a) { const k = pv_a(a); if (k > 0) { G.fillStyle = rgb(c); const o = G.globalAlpha; G.globalAlpha = o * k; G.fill(); G.globalAlpha = o; } }
function pv_ellipseCells(cx, cy, rx, ry, lw) {
  const X = _pvC(cx + _pvFx), Y = _pvC(cy), A = Math.max(0.5, rx / PV_U), B = Math.max(0.5, ry / PV_U), n = Math.floor(B), t = Math.max(1, Math.round(lw / PV_U));
  for (let j = -n; j <= n; j++) {
    const o = Math.floor(A * Math.sqrt(Math.max(0, 1 - (j * j) / (B * B + 0.5)))), jj = Math.abs(j) + 1;
    if (!lw) { pv_cells(X - o, Y + j, o * 2 + 1, 1); continue; }
    // the outline's run on this row reaches in to where the next row's edge begins
    const nx = jj > B ? -1 : Math.floor(A * Math.sqrt(Math.max(0, 1 - (jj * jj) / (B * B + 0.5)))), inn = Math.min(o - t + 1, nx + 1);
    if (inn <= 0) pv_cells(X - o, Y + j, o * 2 + 1, 1); else { pv_cells(X - o, Y + j, o - inn + 1, 1); pv_cells(X + inn, Y + j, o - inn + 1, 1); }
  }
}
function pv_lineCells(x0, y0, x1, y1, lw) {
  let x = _pvC(x0 + _pvFx), y = _pvC(y0); const X = _pvC(x1 + _pvFx), Y = _pvC(y1), dx = Math.abs(X - x), dy = Math.abs(Y - y), sx = x < X ? 1 : -1, sy = y < Y ? 1 : -1, t = Math.max(1, Math.round(lw / PV_U)), o = t >> 1;
  let e = dx - dy, n = Math.min(900, Math.max(dx, dy));
  for (; n >= 0; n--) { pv_cells(x - o, y - o, t, t); const f = 2 * e; if (f > -dy) { e -= dy; x += sx; } if (f < dx) { e += dx; y += sy; } }
}
function pv_polyCells(p) {
  let y0 = 1e9, y1 = -1e9; for (const q of p) { if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
  const a = _pvC(y0), b = Math.min(_pvC(y1), 400);
  for (let j = Math.max(a, -20); j <= b; j++) {
    const yy = (j + 0.5) * PV_U; _pvX.length = 0;
    for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; if ((q[1] <= yy) !== (r[1] <= yy)) _pvX.push(q[0] + (yy - q[1]) / (r[1] - q[1]) * (r[0] - q[0])); }
    _pvX.sort(_pvNum);
    for (let i = 0; i + 1 < _pvX.length; i += 2) { const l = _pvC(_pvX[i] + _pvFx + 0.5), r = _pvC(_pvX[i + 1] + _pvFx + 0.5); if (r > l) pv_cells(l, j, r - l, 1); }
  }
}
const _pvX = [], _pvNum = (a, b) => a - b;
const PV_PRIM = {
  circle(c, x, y, r, lw = 0, a) { if (r <= 0) return; if (lw > 0 && r > 60) { if (lw > 1) pv_bigRing(pv_el(c), x, y, r, r, r * 0.02, a, 0.2); return; } pv_begin(); pv_ellipseCells(x, y, r, r, lw); pv_end(c, a); },
  ellipse(c, x, y, w, h, lw = 0, a) { if (w <= 0 || h <= 0) return; pv_begin(); pv_ellipseCells(x + w / 2, y + h / 2, w / 2, h / 2, lw); pv_end(c, a); },
  line(c, p, q, lw = 1, a) { pv_begin(); pv_lineCells(p[0], p[1], q[0], q[1], lw); pv_end(c, a); },
  lines(c, closed, p, lw = 1, a) { pv_begin(); for (let i = 1; i < p.length; i++) pv_lineCells(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], lw); if (closed) pv_lineCells(p[p.length - 1][0], p[p.length - 1][1], p[0][0], p[0][1], lw); pv_end(c, a); },
  poly(c, p, lw = 0, a) { if (p.length < 3) return; if (lw > 0) return PV_PRIM.lines(c, true, p, lw, a); pv_begin(); pv_polyCells(p); pv_end(c, a); },
  arc(c, x, y, w, h, a0, a1, lw = 1, a) {
    const r = w / 2, r2 = h / 2, cx = x + r, cy = y + r2, n = Math.max(3, Math.ceil(Math.abs(a1 - a0) * r / 5)); pv_begin();
    let px = cx + Math.cos(-a0) * r, py = cy + Math.sin(-a0) * r2;
    for (let i = 1; i <= n; i++) { const t = -(a0 + (a1 - a0) * i / n), qx = cx + Math.cos(t) * r, qy = cy + Math.sin(t) * r2; pv_lineCells(px, py, qx, qy, lw); px = qx; py = qy; }
    pv_end(c, a);
  },
  rect(c, x, y, w, h, lw = 0, rad = 0, a) {
    if (w <= 0 || h <= 0) return; if (w > 900) return _pvOld.rect(c, x, y, w, h, lw, rad, a); // full-screen flashes stay as they are
    const X = _pvC(x + _pvFx + 0.75), Y = _pvC(y + 0.75), Wc = Math.max(1, Math.round(w / PV_U)), Hc = Math.max(1, Math.round(h / PV_U)); pv_begin();
    if (lw > 0) { pv_cells(X, Y, Wc, 1); pv_cells(X, Y + Hc - 1, Wc, 1); pv_cells(X, Y, 1, Hc); pv_cells(X + Wc - 1, Y, 1, Hc); } else pv_cells(X, Y, Wc, Hc);
    pv_end(c, a);
  },
  glowAdd(x, y, r, c, k = 1) { if (_pvBack) _pvOld.glowAdd(x, y, r, c, k * 0.5); }, // light pools only under the figures, never on them
  glowAlpha() {},
  cb_flame(x, y, h, t, s = 0) { if (h > 24) pv('flame', 'fire', 1 + Math.floor(t * 12 + s * 3) % 3, x, y + 2, Math.sin(s * 9) < 0 ? -1 : 1); else if (h > 3) pv_bit(PV_FLAME[Math.floor(t * 11 + s * 5) % 3], x, y - 6); },
};
const PV_FLAME = ['flameA', 'flameB', 'flameC'];
let _pvBack = true; const _pvOld = {};
/** Runs an old effect hook with the shape functions swapped for the pixel ones. */
function pv_with(back, cam, fn, a, b) {
  const o = _pvOld; if (o.on) return fn(a, b);
  o.on = true; _pvBack = back; _pvFx = cam % PV_U;
  Object.assign(o, { circle, ellipse, line, lines, poly, arc, rect, glowAdd, glowAlpha, cb_flame });
  ({ circle, ellipse, line, lines, poly, arc, rect, glowAdd, glowAlpha, cb_flame } = PV_PRIM); // eslint-disable-line no-func-assign
  try { return fn(a, b); } finally { ({ circle, ellipse, line, lines, poly, arc, rect, glowAdd, glowAlpha, cb_flame } = o); o.on = false; }
}

// ---------------------------------------------------------------- replacing the hooks that draw
/** Finds the draw hook whose source holds `mark` and puts fn(g, cam) in its place (old one until the sheets are in; no fn: old drawing on the pixel grid). */
function pv_swapHook(evt, mark, fn) {
  const l = HOOKS[evt] || [], i = l.findIndex(f => Function.prototype.toString.call(f).includes(mark)); if (i < 0) { console.warn('px_vfx: hook not found', evt, mark); return; }
  const old = l[i], back = evt === 'drawBack';
  l[i] = (g, cam) => { if (!pv_ready()) return old(g, cam); return pv_with(back, cam, fn || old, g, cam); };
}

// ---------------------------------------------------------------- particles (game.js)
/** One cell-aligned square of n art px. */
function pv_sq(x, y, n) { G.fillRect(Math.round(x * 2) / 2 - n * PV_U / 2, Math.round(y * 2) / 2 - n * PV_U / 2, n * PV_U, n * PV_U); }
const pv_prevParticles = Particles.prototype.draw;
Particles.prototype.draw = function (cam) {
  if (!pv_ready()) return pv_prevParticles.call(this, cam);
  const ga = G.globalAlpha;
  for (const q of this.p) {
    const x = q[0] - cam, y = q[1]; if (x < -60 || x > 1020) continue;
    const k = q[4] / q[5], kind = q[9], size = q[7], el = pv_el(q[6]), R = PV_RAMP[el], id = (q[5] * 9973) | 0;
    if (kind === 'spark') { // a hot head with two cells of tail behind it
      const v = Math.hypot(q[2], q[3]) || 1, ux = q[2] / v * 3, uy = q[3] / v * 3, n = v > 260 ? 3 : 2;
      for (let i = n; i >= 1; i--) { G.fillStyle = R[Math.max(1, 3 - i + (k > 0.5 ? 1 : 0))]; pv_sq(x - ux * i, y - uy * i, 1); }
      G.fillStyle = R[k > 0.35 ? 4 : 3]; pv_sq(x, y, size > 2.6 && k > 0.5 ? 2 : 1);
    } else if (kind === 'chip') {
      if (k < 0.25 && (Math.floor(q[4] * 30) & 1)) continue; // blinks out instead of fading
      const t = ((Math.floor(q[10] / 0.8) % 4) + 4) % 4, s = id % 4;
      if (el === 'blue' || el === 'glass' || el === 'slate') pv_bit(t === 1 || t === 3 ? 'shardDR' : t ? 'shardD' : 'shardR', x, y, t === 3 ? -1 : 1);
      else if (s < 1) pv_bit(t === 0 ? 'chip0' : t === 2 ? 'chip2' : 'chip1', x, y, t === 3 ? -1 : 1);
      else pv_bit(s === 1 ? 'rib' : 'tooth', x, y, t & 1 ? -1 : 1, 1, t > 1 ? -1 : 1);
    } else if (kind === 'star') {
      if (size >= 30) pv('spark', el === 'ivory' ? 'gold' : el, pv_f(1 - k, 3, 6), x, y); else pv('glint', el, pv_f(1 - k, 0, 2), x, y);
    } else if (size >= 7) pv_bit(id & 1 ? 'soul0' : 'soul1', x, y); // the dash's spectral trail
    else { // mote: a square that cools through the element's tones and shrinks
      const n = Math.max(1, Math.min(3, Math.round(size * (0.35 + 0.65 * k) / PV_U)));
      G.fillStyle = R[Math.min(k > 0.88 && (id & 1) ? 4 : 3, 1 + Math.floor(k * 2.6) + (id & 1))]; pv_sq(x, y, n);
    }
  }
  G.globalAlpha = ga;
};
/** Soft dust balls become the smoke lumps of the packs. */
const pv_prevDust = dustPuff;
dustPuff = function (col, x, y, r, a) { // eslint-disable-line no-func-assign
  if (!pv_ready()) return pv_prevDust(col, x, y, r, a);
  pv('puff', pv_el(col), a > 0.62 ? 0 : a > 0.4 ? 1 : a > 0.2 ? 2 : 3, x, y + 6, (x | 0) & 1 ? 1 : -1);
};

// ---------------------------------------------------------------- vfx.js: particles and shapes
const pv_prevVxP = vx_drawParticles, pv_prevVxF = vx_drawFx;
vx_drawParticles = function (layer, cam) { // eslint-disable-line no-func-assign
  if (!pv_ready()) return pv_prevVxP(layer, cam);
  const P = vxP;
  for (let i = 0; i < VX_CAP; i++) {
    if (P.life[i] <= 0 || P.layer[i] !== layer) continue;
    const x = P.x[i] - cam, y = P.y[i]; if (x < -40 || x > 1000) continue;
    const kd = P.kind[i], q = P.life[i] / P.tot[i], s = P.size[i], t = ((Math.floor(P.rot[i] / 0.8) % 4) + 4) % 4, gone = q < 0.25 && (Math.floor(P.life[i] * 30) & 1);
    if (kd === 0) { if (!gone) { if (i % 3 === 0) pv_bit(t === 0 ? 'chip0' : t === 2 ? 'chip2' : 'chip1', x, y, t === 3 ? -1 : 1); else pv_bit('tooth', x, y, t & 1 ? -1 : 1, 1, t > 1 ? -1 : 1); } }
    else if (kd === 1) pv('puff', P.col[i] ? pv_el(P.col[i]) : 'dust', pv_f(1 - q, 0, 3), x, y + 6, i & 1 ? 1 : -1);
    else if (kd === 2) { const R = PV_RAMP[pv_el(P.col[i] || VX_ORANGE)]; G.fillStyle = R[Math.min(4, 1 + Math.floor(q * 3.4))]; pv_sq(x, y, s > 2.2 && q > 0.4 ? 2 : 1); }
    else if (kd === 3) { if (!gone) { G.fillStyle = PV_RAMP.dust[1 + (i % 3)]; pv_sq(x, y, i % 3 ? 1 : 2); } }
    else if (kd === 4) {
      const R = PV_RAMP[pv_el(P.col[i] || VX_IVORY)], v = Math.hypot(P.vx[i], P.vy[i]) || 1, ux = P.vx[i] / v * 3, uy = P.vy[i] / v * 3;
      for (let j = 3; j >= 0; j--) { G.fillStyle = R[Math.max(1, 4 - j)]; pv_sq(x - ux * j, y - uy * j, j ? 1 : 2); }
    } else if (kd === 5) { if (!gone) pv_bit((P.col[i] ? 'clod' : 'rock') + (s > 3 ? 0 : 1), x, y, t & 1 ? -1 : 1); }
    else if (kd === 6) { if (!gone) pv_bit(t === 0 ? 'shardR' : t === 2 ? 'shardD' : 'shardDR', x, y, t === 3 ? -1 : 1); }
    else pv_bit(i & 1 ? 'soul0' : 'soul1', x, y, 1, 0.85);
  }
};
/** A wide ring broken into swelling strokes, after the pack's own blue ring: thin ends, a thick middle, a bright inner edge. */
function pv_bigRing(el, x, y, rx, ry, turn, a, q = 0) {
  const R = PV_RAMP[el], n = 5;
  for (let i = 0; i < n; i++) {
    const c = i * 1.2566 + turn, l = (0.36 + 0.22 * hh(i * 3 + 1)) * (1 - q * 0.45);
    PV_PRIM.arc(_pvHex(R[1]), x - rx, y - ry, rx * 2, ry * 2, c - l, c + l, 1.5, a);
    PV_PRIM.arc(_pvHex(R[2]), x - rx, y - ry, rx * 2, ry * 2, c - l * 0.6, c + l * 0.6, q < 0.6 ? 4.5 : 3, a);
    PV_PRIM.arc(_pvHex(R[3]), x - rx, y - ry, rx * 2, ry * 2, c - l * 0.35, c + l * 0.45, 1.5, a);
  }
}
/** A clock face in cells: ring, ticks and two hands. r about 34..70. */
function pv_clock(x, y, r, hand, a, col = [255, 204, 97]) {
  const P = PV_PRIM; P.circle([103, 25, 21], x, y, r + 1.5, 1.5, a); P.circle(col, x, y, r, 2, a);
  for (let i = 0; i < 12; i++) { const b = i * Math.PI / 6, c = Math.cos(b), s = Math.sin(b), l = i % 3 ? 3 : 7; P.line(i % 3 ? [188, 108, 23] : [255, 222, 106], [x + c * (r - 4 - l), y + s * (r - 4 - l)], [x + c * (r - 4), y + s * (r - 4)], i % 3 ? 1 : 3, a); }
  P.line([255, 255, 255], [x, y], [x + Math.sin(hand) * r * 0.7, y - Math.cos(hand) * r * 0.7], 2, a); P.line([255, 222, 106], [x, y], [x + Math.sin(hand / 12) * r * 0.45, y - Math.cos(hand / 12) * r * 0.45], 3, a);
}
/** A zigzag crack along the floor, ember in its seam. */
function pv_crack(x, y, half, a) {
  for (const s of [-1, 1]) { let px = x, py = y; const n = Math.max(2, Math.round(half / 16)); for (let i = 1; i <= n; i++) { const qx = x + s * half * i / n, qy = y + (i % 2 ? 3 : -1.5); PV_PRIM.line([19, 10, 27], [px, py], [qx, qy], i < n * 0.6 ? 4.5 : 3, a); PV_PRIM.line(i < n * 0.6 ? [255, 148, 32] : [166, 42, 33], [px, py], [qx, qy], 1, a); px = qx; py = qy; } }
}
const PV_LIGHTER = [1, 5, 6], PV_HEAVY = [1, 2, 5, 6]; // bosses: the big star shows once, then only its splinters: the enemy stays in view
vx_drawFx = function (layer, cam) { // eslint-disable-line no-func-assign
  if (!pv_ready()) return pv_prevVxF(layer, cam);
  _pvFx = cam % PV_U;
  for (const f of VX_FX) {
    if (!f.on || f.layer !== layer || f.t < 0) continue;
    const q = clamp01(f.t / f.dur), x = f.x - cam, y = f.y, k = f.kind, el = pv_el(f.col || VX_IVORY); if (x < -300 || x > 1260) continue;
    if (k === 'flash') { if (el === 'blue') pv(layer ? 'glint' : 'ring', 'blue', layer ? pv_f(q, 0, 2) : pv_f(q, 1, 3), x, y); else if (f.s1 > 34) pv('jab', f.el || (el === 'ivory' ? 'ivory' : 'gold'), f.s1 > 46 ? PV_HEAVY[pv_f(q, 0, 3)] : PV_LIGHTER[pv_f(q, 0, 2)], x - f.dir * 10, y, f.dir); else pv('jab', f.el || 'ivory', pv_f(q, 0, 1), x - f.dir * 6, y, f.dir); }
    else if (k === 'burst') { if (f.s1 > 80) pv('burst', el, pv_f(q, 1, 6), x, y + 14); else if (el === 'fire' ) pv('jab', 'fire', pv_f(q, 2, 6), x - f.dir * 14, y, f.dir); else pv('spark', el, pv_f(q, 2, 6), x, y); }
    else if (k === 'ring') {
      const r = f.s + (f.s1 - f.s) * easeOut(q), c = f.col || VX_IVORY, a = 255 * Math.min(1, f.a * (1 - q) * 1.5);
      if (f.sy < 1) { for (const d of [-1, 1]) pv('puff', el === 'earth' || el === 'sand' ? 'earth' : 'dust', pv_f(q, 0, 3), x + d * r * 0.9, y + 4, d); } // a shock along the floor is dust thrown both ways
      else if (f.s1 < 60) continue; // a plain heavy hit: the star is enough
      else if (f.s1 <= 75) pv('ring', el, pv_f(q, 1, 3), x, y); else if (f.s1 >= 100) pv_bigRing(el, x, y, r, r, f.seed + f.t, a, q);
    } else if (k === 'glow') { if (!layer) glowAdd(x, y, Math.min(110, (f.s + (f.s1 - f.s) * q) * 1.3), scaleCol(f.col || VX_IVORY, 0.45), 0.55 * f.a * (1 - q)); } // light on the room, under the figures
    else if (k === 'crack') { if (q < 0.8 || Math.floor(f.t * 24) & 1) pv_crack(x, y, 105 * f.s, 255); }
    else if (k === 'dustring') { const r = f.s + (f.s1 - f.s) * easeOut(q); for (let i = 0; i < 4; i++) { const d = r * (0.45 + i * 0.18), fr = pv_f(q + i * 0.08, 0, 3); pv('puff', 'dust', fr, x - d, y, -1); pv('puff', 'dust', fr, x + d, y); } pv('cloud', 'dust', pv_f(q, 2, 5), x - r * 0.4, y, -1); pv('cloud', 'dust', pv_f(q, 2, 5), x + r * 0.4, y); }
    else if (k === 'crescent') pv('slash', 'fire', pv_f(q, 2, 7), x + f.dir * (14 + 46 * easeOut(q)), y, f.dir);
    else if (k === 'bloom') pv('breath', 'fire', pv_f(q, 0, 4), x, y + 2, f.dir);
    else if (k === 'clock') pv_clock(x, y, Math.min(70, f.s + (f.s1 - f.s) * easeOut(q)), 5.4 + 0.6 * easeOut(Math.min(1, q * 3)), 255 * f.a * (1 - q) * 1.4);
    else if (k === 'streak') { // Phantom Dash: broken speed lines, longest in the middle
      const x1 = f.x1 - cam, L = x1 - x; if (Math.abs(L) < 6) continue;
      for (let i = 0; i < 7; i++) { const w = 1 - Math.abs(i - 3) * 0.2, h0 = hh(f.seed + i) * 0.3 + q * 0.95, yy = y - 20 + i * 7.5; if (h0 >= w) continue; PV_PRIM.line(_pvHex(PV_RAMP.blue[i === 3 ? 4 : i % 2 ? 2 : 1]), [x + L * h0, yy], [x + L * w, yy], i === 3 ? 3 : 1.5, 255); }
    }
  }
};
const _pvHexC = {};
function _pvHex(s) { return _pvHexC[s] || (_pvHexC[s] = [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]); }

// ---------------------------------------------------------------- what the hero's old figure used to draw: dust under the feet
on('drawBack', (g, cam) => {
  const p = g.player; if (!p || !p.anim || !pv_ready() || !pv_heroSheet(p.skull.key)) return;
  const A = p.anim, x = p.rect.centerx - cam, y = p.rect.bottom;
  if (p.action === 'dodge' && p.onGround && p.actionT < 0.24) pv('puff', 'dust', pv_f(p.actionT / 0.24, 0, 3), x - p.facing * (16 + p.actionT * 260), y, -p.facing); // running dust is in px_hero.js
  if (A.landDust > 0.14 && p.onGround) { const k = 1 - A.landDust / 0.42, d = 10 + 22 * k; pv('puff', 'dust', pv_f(k, 0, 3), x - d, y, -1); pv('puff', 'dust', pv_f(k, 0, 3), x + d, y); }
});

// ---------------------------------------------------------------- own cosmetic pool: souls that fly to the hero, skull swap, healing
const PV_SOUL = []; for (let i = 0; i < 40; i++) PV_SOUL.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, t: 0 });
const PV_ME = { key: null, swapT: 9, healT: 9, healed: false, col: null };
on('roomEnter', () => { for (const s of PV_SOUL) s.on = false; });
on('enemyHit', (g, en, out, died) => {
  if (!died || !en || !en.rect) return;
  let n = en.boss_name ? 16 : en.rm_elite ? 8 : 5;
  for (let i = 0; i < PV_SOUL.length && n > 0; i++) { const s = PV_SOUL[i]; if (s.on) continue; n--; const a = hh(i * 13 + n) * Math.PI * 2; s.on = true; s.t = -0.05 * n; s.x = en.rect.centerx; s.y = en.rect.centery; s.vx = Math.cos(a) * 150; s.vy = Math.sin(a) * 110 - 90; }
});
on('update', (g, dt) => {
  const p = g.player; if (!p) return; const cx = p.rect.centerx, cy = p.rect.centery;
  for (const s of PV_SOUL) {
    if (!s.on) continue; s.t += dt; if (s.t < 0) continue;
    if (s.t < 0.35) { s.vx *= 1 - 4 * dt; s.vy *= 1 - 4 * dt; } else { const dx = cx - s.x, dy = cy - s.y, d = Math.hypot(dx, dy) || 1, v = 160 + (s.t - 0.35) * 1500; if (d < v * dt + 10 || s.t > 2) { s.on = false; continue; } s.vx = dx / d * v; s.vy = dy / d * v; }
    s.x += s.vx * dt; s.y += s.vy * dt;
  }
  const M = PV_ME; M.swapT += dt; M.healT += dt;
  if (M.key !== p.skull.key) { if (M.key) { M.swapT = 0; M.col = p.skull.color; } M.key = p.skull.key; }
  if (p.healed && !M.healed) M.healT = 0; M.healed = p.healed;
});
on('drawFront', (g, cam) => {
  if (!pv_ready()) return; const p = g.player, M = PV_ME; if (!p) return; _pvFx = cam % PV_U;
  for (const s of PV_SOUL) if (s.on && s.t >= 0) { const v = Math.hypot(s.vx, s.vy) || 1; if (s.t > 0.35) { G.fillStyle = PV_RAMP.blue[2]; pv_sq(s.x - cam - s.vx / v * 9, s.y - s.vy / v * 9, 2); G.fillStyle = PV_RAMP.blue[1]; pv_sq(s.x - cam - s.vx / v * 15, s.y - s.vy / v * 15, 1); } pv_bit(Math.floor(s.t * 12) & 1 ? 'soul0' : 'soul1', s.x - cam, s.y); }
  const x = p.rect.centerx - cam, y = p.rect.centery;
  if (M.swapT < 0.28) pv('ring', pv_el(M.col), pv_f(M.swapT / 0.28, 1, 3), x, y);
  if (M.swapT < 0.14) pv('glint', pv_el(M.col), pv_f(M.swapT / 0.14, 0, 2), x, p.rect.top + 8);
  if (M.healT < 0.7) for (let i = 0; i < 8; i++) { const q = M.healT / 0.7 * 1.3 - i * 0.04; if (q <= 0 || q >= 1) continue; pv_bit(i & 1 ? 'ember0' : 'ember1', x + (hh(i * 5 + 2) - 0.5) * 44, p.rect.bottom - 6 - q * 58); }
});

// ---------------------------------------------------------------- status effects
const pv_prevIcons = st_drawIcons, pv_prevStFx = st_drawFx;
st_drawIcons = function (g, cam) { // eslint-disable-line no-func-assign
  if (!pv_ready()) return pv_prevIcons(g, cam);
  const act = g.stActive; if (!act || !act.size) return; const t = g.time; _pvFx = cam % PV_U;
  for (const en of act) {
    const st = en.st; if (!en.alive || !st) continue; const r = en.rect, x = r.centerx - cam, hw = r.w / 2, sd = r.w * 7 | 0;
    // on the body: a few small marks at its edges, so the pose and the telegraph stay readable
    if (st.burn) for (let i = 0; i < Math.min(4, 1 + st.burn.n); i++) pv_bit(PV_FLAME[(Math.floor(t * 11) + i) % 3], x + (i % 2 ? 1 : -1) * hw * (0.35 + 0.5 * hh(sd + i)), r.bottom - 6 - r.h * (0.12 + 0.24 * i), i % 2 ? 1 : -1);
    if (st.rot) for (let i = 0; i < Math.min(4, 1 + st.rot.n); i++) { const q = (t * 0.8 + hh(sd + i * 3)) % 1; pv_bit(q > 0.86 ? 'bubpop' : i % 2 ? 'bubble' : 'drop', x + (hh(sd + i * 5) - 0.5) * r.w * 1.1, i % 2 ? r.bottom - r.h * q : r.top + r.h * (0.4 + 0.5 * q)); }
    if (st.shock && Math.floor(t * 14) % 3) for (let i = 0; i < st.shock.n; i++) { const j = Math.floor(t * 9) + i * 7; pv_bit(j & 1 ? 'arcA' : 'arcB', x + (hh(j) - 0.5) * r.w, r.top + r.h * hh(j * 3), j & 2 ? -1 : 1); }
    if (st.slow || st.slowed) for (let i = 0; i < 3; i++) { G.fillStyle = PV_RAMP.glass[2 + i % 2]; pv_sq(x + (hh(sd + i) - 0.5) * r.w * 1.2, r.top + r.h * ((t * 0.25 + i / 3) % 1), 1); }
    if (st.rent) for (let i = 0; i < 3; i++) { const q = (t * 0.9 + i / 3) % 1; G.fillStyle = PV_RAMP.blood[q < 0.5 ? 3 : 2]; pv_sq(x + (i - 1) * hw * 0.5, r.centery + r.h * 0.45 * q * q, q < 0.7 ? 2 : 1); }
    let cnt = 0; for (let i = 0; i < ST_ORDER.length && cnt < 3; i++) if (st[ST_ORDER[i]]) cnt++; if (!cnt) continue;
    let ix = x - (cnt - 1) * 11; const iy = hurtBox(en).top - 27 - (en.rm_elite ? 32 : 0); let k = 0;
    for (let i = 0; i < ST_ORDER.length && k < 3; i++) {
      const id = ST_ORDER[i], s = st[id]; if (!s) continue; k++;
      if (s.t < 0.5 && !STATUS[id].decay && Math.floor(s.t * 12) & 1) { ix += 22; continue; } // about to run out: blinks
      pv_bit('i_' + id, ix, iy);
      const mx = STATUS[id].max || 1; if (mx > 1) { G.fillStyle = '#130a1b'; G.fillRect(ix - s.n * 2.25 - 0.75, iy + 10.5, s.n * 4.5, 4.5); G.fillStyle = PV_RAMP[pv_el(STATUS[id].color)][3]; for (let j = 0; j < s.n; j++) G.fillRect(ix - s.n * 2.25 + j * 4.5 + 0.75 - 0.75, iy + 12, 3, 1.5); }
      ix += 22;
    }
  }
};
st_drawFx = function (g, cam) { // eslint-disable-line no-func-assign
  if (!pv_ready()) return pv_prevStFx(g, cam);
  const L = g.st_fx; if (!L || !L.length) return; _pvFx = cam % PV_U;
  for (const f of L) {
    const k = clamp01(f.t / f.dur), x = f.x - cam, y = f.y, el = pv_el(f.col);
    if (f.kind === 'star') { pv('spark', el, pv_f(k, 2, 6), x, y); const rr = f.r * easeOut(k); if (rr > 40) pv_bigRing(el, x, y, rr, rr, 0.4, 255 * (1 - k), k); }
    else if (f.kind === 'ring') pv('ring', el, pv_f(k, 1, 3), x, y);
    else if (f.kind === 'fork') { const p = f.pts; if (k > 0.5 && Math.floor(f.t * 40) & 1) continue; for (let i = 2; i < p.length; i += 2) { PV_PRIM.line(_pvHex(PV_RAMP.blue[1]), [p[i - 2] - cam, p[i - 1]], [p[i] - cam, p[i + 1]], 4.5, 255); PV_PRIM.line(_pvHex(PV_RAMP.blue[4]), [p[i - 2] - cam, p[i - 1]], [p[i] - cam, p[i + 1]], 1.5, 255); } pv('spark', 'blue', pv_f(k, 3, 6), p[p.length - 2] - cam, p[p.length - 1]); }
    else if (f.kind === 'cloud') for (let i = -1; i < 2; i++) pv('cloud', el, pv_f(k + Math.abs(i) * 0.1, 2, 5), x + i * f.r * 0.6, y + 34 - Math.abs(i) * 8, i || 1, 0.9);
    else if (f.kind === 'pillar') pv('bolt', el === 'gold' || el === 'fire' ? 'src' : 'blue', pv_f(k, 0, 8), x, y);
    else if (f.kind === 'implode') { pv('ring', el, 3 - pv_f(k, 0, 3), x, y); if (k > 0.8) pv('spark', el, 1, x, y); }
    else if (f.kind === 'column') { pv('flame', 'fire', pv_f(k, 0, 4), x, y); pv('dome', 'fire', pv_f(k, 1, 6), x, y); }
    else if (f.kind === 'shell') PV_PRIM.circle(f.col, x, y, f.r, 1.5, 230 * (1 - k * 0.7));
  }
};

// ---------------------------------------------------------------- skulls_plus: Wick, Hush, Gravedigger, Glass Crown
function pv_draw(cls, name, fn) { const prev = cls.prototype[name]; cls.prototype[name] = function (cam) { if (!pv_ready()) return prev.call(this, cam); _pvFx = cam % PV_U; return fn.call(this, cam); }; }
pv_draw(sp_Fireball, 'draw', function (cam) {
  const x = this.pos.x - cam, y = this.pos.y, d = this.vel.x < 0 ? -1 : 1, i = Math.floor(this.t * 14) % 3;
  if (this.k > 1.2) { pv('bigball', 'fire', i, x, y, d); return; }
  pv('fireball', 'fire', i, x, y, d);
});
pv_draw(sp_PyrePatch, 'draw', function () {});
pv_draw(sp_PyrePatch, 'drawBody', function (cam) {
  const dur = tune.sp_pyre_time, left = dur - this.t, x0 = this.x0 - cam, w = this.w, n = Math.max(3, Math.round(w / 34));
  glowAdd(x0 + w / 2, this.y - 20, Math.min(120, w * 0.7), [110, 44, 12], 0.8 * Math.min(1, left / 0.35));
  for (let i = 0; i < n; i++) {
    const f = left < 0.35 ? pv_f(1 - left / 0.35, 3, 4) : this.t < 0.12 ? 0 : 1 + (Math.floor(this.t * 11 + i * 1.7) % 3);
    pv('flame', 'fire', f, x0 + (i + 0.5) * w / n + (hh(this.seed + i) - 0.5) * 8, this.y + 2, hh(this.seed + i * 3) < 0.5 ? -1 : 1);
  }
  for (let i = 0; i < n * 2; i++) pv_bit(PV_FLAME[(Math.floor(this.t * 12) + i) % 3], x0 + (i + 0.5) * w / (n * 2), this.y - 5, i & 1 ? 1 : -1);
});
pv_draw(sp_Pillar, 'draw', function (cam) { const t = this.t - this.delay; if (t < 0) { const q = 1 + t / Math.max(0.01, this.delay); pv_crack(this.x - cam, this.y - 1.5, 8 + 14 * q, 255); } });
pv_draw(sp_Pillar, 'drawBody', function (cam) {
  if (this.t < this.delay) return; const k = this.k(); if (k <= 0) return;
  const h = Math.round(80 * k), im = PX_IMG['fx-spire.png'], u = PV_U, f = this.seed & 1 ? -1 : 1; // rises out of the floor whole: only the part above ground is drawn
  G.save(); G.imageSmoothingEnabled = false; G.translate(Math.round(this.x - cam), this.y); G.scale(f, 1); G.drawImage(im, 0, 0, 72, h, -34 * u, -h * u, 72 * u, h * u); G.restore();
  const t = this.t - this.delay; if (t < 0.4) { pv('puff', 'earth', pv_f(t / 0.4, 0, 3), this.x - cam - 30 - t * 40, this.y, -1); pv('puff', 'earth', pv_f(t / 0.4, 0, 3), this.x - cam + 30 + t * 40, this.y); }
});
pv_draw(sp_Shard, 'draw', function (cam) {
  const x = this.pos.x - cam, y = this.pos.y, c = Math.cos(this.ang), s = Math.sin(this.ang), fx = c < 0 ? -1 : 1, fy = s < 0 ? -1 : 1, ac = Math.abs(c), as = Math.abs(s);
  G.fillStyle = PV_RAMP.glass[1]; pv_sq(x - c * 14, y - s * 14, 2); pv_sq(x - c * 21, y - s * 21, 1);
  pv_bit(ac > 0.92 ? 'shardR' : as > 0.92 ? 'shardD' : 'shardDR', x, y, fx, 1, fy);
});
pv_swapHook('drawFront', 'g.sp_slowT > 0) rect', (g, cam) => {
  const p = g.player; if (!g.sp_fx) return;
  if (g.sp_slowT > 0) _pvOld.rect([230, 200, 120], 0, 0, 960, 540, 0, 0, 40 * Math.min(1, g.sp_slowT / 0.15));
  if (p.action === 'special' && p.actionSkull === 'hush' && !p.sp_parried) pv_clock(p.rect.centerx - cam, p.rect.centery, 36, clamp01(p.actionT / p.actionDur) * Math.PI * 2, 255);
  for (const f of g.sp_fx) { const q = clamp01(f.t / f.dur); if (f.kind === 'slash') pv('slash', 'gold', pv_f(q, 1, 8), f.x - cam, f.y, f.dir); else if (f.kind === 'flash') pv('ring', 'glass', pv_f(q, 1, 3), f.x - cam, f.y); }
  if (sp_wearing(p, 'glasscrown') && !p.dead) for (let i = 0; i < 3; i++) { const a = g.time * 1.4 + i * 2.1; if (Math.floor(g.time * 5 + i) % 3) { G.fillStyle = PV_RAMP.glass[2 + i % 2]; pv_sq(p.rect.centerx - cam + Math.cos(a) * 22, p.rect.top + 16 + Math.sin(a) * 8, 1 + (i === 0)); } }
});
pv_swapHook('drawBack', "f.kind !== 'ripple'", (g, cam) => {
  for (const pr of g.projectiles) if (pr instanceof sp_PyrePatch || pr instanceof sp_Pillar) pr.drawBody(cam);
  // the Still Hour's rings and frozen clock come from vx_parry (vfx.js), drawn once
});

// ---------------------------------------------------------------- weapons
pv_swapHook('drawBack', 'of WP.tears', (g, cam) => {
  for (const t of WP.tears) { // a rift standing in the air: dark lens, bright broken rim, sparks drawn in along its reach
    const k = t.t / t.dur, x = t.x - cam, h = 40 * Math.min(1, t.t / 0.12) * Math.min(1, (1 - k) / 0.12), w = 7 + 1.5 * (Math.floor(g.time * 8) & 1); if (h < 3) continue;
    glowAdd(x, t.y, 70, [90, 40, 130], 0.6);
    const y = Math.min(t.y, g.room.floor_y - 46), fl = Math.floor(g.time * 9); // ragged edges that jump every few frames
    for (const [grow, col] of [[4.5, '#57197c'], [1.5, '#fc95fe'], [0, '#130a1b']]) {
      G.beginPath(); for (let j = -Math.floor((h + grow * 2) / 6); j <= (h + grow * 2) / 6; j++) { const q = 1 - Math.abs(j * 6) / (h + grow * 2 + 3), l = w * q + (hh(j * 7 + fl) - 0.3) * 5 * q + grow * 0.8, rr = w * q + (hh(j * 11 + fl + 5) - 0.3) * 5 * q + grow * 0.8, sk = Math.round(Math.sin(j * 0.9) * 2) * 1.5; pv_cells(_pvC(x + sk - l + _pvFx), _pvC(y) + j * 4, Math.max(1, Math.round((l + rr) / PV_U)), 4); }
      G.fillStyle = col; G.fill();
    }
    pv('burst', 'void', 4 + fl % 3, x, y + 46, fl & 1 ? 1 : -1);
    for (let i = 0; i < 12; i++) { const a = i * 0.5236 + g.time * 0.3, q = (g.time * 0.8 + hh(i)) % 1, r = t.r * (1 - q); G.fillStyle = PV_RAMP.void[1 + Math.floor(q * 3)]; pv_sq(x + Math.cos(a) * r, t.y + Math.sin(a) * r, q > 0.6 ? 2 : 1); G.fillStyle = PV_RAMP.void[1]; pv_sq(x + Math.cos(a) * t.r, t.y + Math.sin(a) * t.r, 1); }
  }
});
/** The hook that draws the dropped weapons (px_props.js wraps the old one): run with the held weapon hidden, so only the drops come out. */
let pv_drops = null;
{ const l = HOOKS.drawFront, i = l.findIndex(f => /WP\.drops = \[\]/.test(f.toString()));
  if (i >= 0) { const prev = l[i]; pv_drops = (g, cam) => { const w = g.weapon; if (!WP.drops.length) return; g.weapon = null; try { prev(g, cam); } finally { g.weapon = w; } }; l[i] = (g, cam) => { if (!pv_ready()) return prev(g, cam); pv_drops(g, cam); return pv_with(false, cam, pv_weaponFront, g, cam); }; }
  else pv_swapHook('drawFront', 'of WP.rings', (g, cam) => pv_weaponFront(g, cam)); }
function pv_weaponFront(g, cam) {
  const P = PV_PRIM;
  if (!pv_drops) for (const d of WP.drops) {
    if (d.room !== g.room) continue; const c = WEAPONS[d.id].color, R = PV_RAMP[pv_el(c)], x = d.x - cam, y = d.y - 12 + Math.round(Math.sin(d.t * 3) * 2) * 1.5;
    P.line([19, 10, 27], [x - 15, y + 9], [x + 15, y - 9], 6, 255); P.line(_pvHex(R[2]), [x - 13, y + 8], [x + 13, y - 8], 3, 255); P.line(_pvHex(R[4]), [x - 6, y + 2], [x + 13, y - 9], 1, 255); P.line([95, 46, 37], [x - 11, y + 1], [x - 5, y + 10], 3, 255);
    pv('glint', pv_el(c), Math.floor(d.t * 5) % 9 < 3 ? Math.floor(d.t * 5) % 9 : -1, x + 12, y - 8);
  }
  const w = g.weapon, p = g.player; if (!w || !p) return;
  const el = pv_el(WEAPONS[w.id].color), R = PV_RAMP[el], px = p.rect.centerx - cam, py = p.rect.centery;
  if (!p.dead) { // the resource as small orbiting marks; ready = a glint on the blade hand
    const ready = weaponReady(g), bx = px + p.facing * 16, by = py - 2;
    if (ready && p.action === null) { const f = Math.floor(g.time * 9) % 14; if (f < 3) pv('glint', el, f, bx, by); }
    if (p.chargeArmed && ready) pv('ring', el, 1 + (Math.floor(g.time * 14) % 2), px, py);
    if (w.id === 'crook') for (let i = 0; i < w.res; i++) { const a = g.time * 2 + i * Math.PI * 2 / Math.max(1, w.res); pv_bit((Math.floor(g.time * 8) + i) & 1 ? 'soul0' : 'soul1', px + Math.cos(a) * 28, py - 12 + Math.sin(a) * 10); }
    if (w.id === 'stormrib' && w.res >= wp_srMax(g) && Math.floor(g.time * 12) % 4 < 2) pv_bit(Math.floor(g.time * 12) & 1 ? 'arcA' : 'arcB', bx + p.facing * 8, by);
  }
  for (const rg of WP.rings) { if (rg.t < 0) continue; const x = rg.x - cam; if (!rg.done) pv('ring', 'gold', 2 - pv_f(rg.t / rg.dur, 0, 1), x, rg.y, 1, 0.9); else pv('spark', 'gold', pv_f((rg.t - rg.dur) / 0.18, 3, 6), x, rg.y); }
  for (const b of WP.bolts) { pv('bolt', 'blue', pv_f(b.t / b.dur, 0, 8), b.x - cam, b.y); if (b.t < b.dur * 0.45) for (let i = 1; i < b.pts.length - 2; i++) { const a = b.pts[i - 1], q = b.pts[i]; P.line([0, 127, 218], [a[0] - cam, a[1]], [q[0] - cam, q[1]], 4.5, 255); P.line([255, 255, 255], [a[0] - cam, a[1]], [q[0] - cam, q[1]], 1.5, 255); } }
  const S = WP.spin; if (S) { const k = S.t / S.dur, a0 = -g.time * 18 * p.facing, r = tune.wp_cr_r; for (let i = 0; i < 3; i++) P.arc(_pvHex(PV_RAMP.slate[4 - i]), px - r + i * 5, py - r + i * 5, (r - i * 5) * 2, (r - i * 5) * 2, a0 + i * 0.25 * p.facing, a0 + 2.1 * p.facing, i ? 6 : 3, 255); }
  if (WP.lunge) { const L = WP.lunge, d = L.dir; for (let i = 0; i < 5; i++) P.line(_pvHex(PV_RAMP.blue[i === 2 ? 4 : 2 - (i & 1)]), [px - d * (20 + 50 * hh(i)), py - 16 + i * 8], [px - d * 8, py - 16 + i * 8], i === 2 ? 3 : 1.5, 255); pv('jab', 'blue', 1, px + d * 14, py, d); }
}

// ---------------------------------------------------------------- empowered blade
pv_swapHook('drawBack', 'em_ebb_r * (1 -', (g, cam) => {
  const p = g.player; if (!p || p.dead || !em_active(g)) return;
  const c = SK(g.em.key).color, el = g.em.key === 'wanderer' ? 'fire' : pv_el(c), R = PV_RAMP[el], x = p.rect.centerx - cam, y = p.rect.centery, t = g.time;
  if (g.em.t < 1.5 && Math.floor(t * 9) & 1) return; // blinks in its last second and a half
  _pvOld.glowAdd(x, y, 60, scaleCol(el === 'fire' ? [255, 140, 50] : c, 0.4), 0.55); // light on the wall behind him
  for (let i = 0; i < 9; i++) { const u = (t * (0.7 + 0.25 * hh(i)) + hh(i * 7)) % 1; G.fillStyle = R[Math.max(1, 4 - Math.floor(u * 4))]; pv_sq(x + (hh(i * 3) - 0.5) * 40, p.rect.bottom - u * 66, u < 0.45 ? 2 : 1); }
  if (el === 'fire') for (let i = -1; i < 2; i += 2) pv_bit(PV_FLAME[(Math.floor(t * 11) + i + 1) % 3], x + i * 11, p.rect.bottom - 6, i);
  if (p.action === 'attack') { // the element rides just ahead of the drawn sword arc
    const s = SK(p.actionSkull), k = p.atkK || 1, q = (p.actionT - s.active[0] * k) / Math.max(0.05, p.actionDur - s.active[0] * k);
    if (q >= 0 && q < 0.8) pv('slash', el, pv_f(q / 0.8, 3, 8), x + p.facing * (s.reach[0] * 0.5 + 14), y - 2, p.facing, 1, PV_U, p.comboStep === 1 ? -1 : 1);
  }
  if (g.em.key === 'ebb') { pv_bigRing(el, x, y, tune.em_ebb_r, tune.em_ebb_r, t * 0.3, 255, 0.5); }
});
pv_swapHook('drawFront', 'g.em_spikes || []', (g, cam) => {
  const p = g.player; if (!p) return;
  let i = 0; for (const s of g.em_spikes || []) { i++; if (s.t <= 0) continue; const h = Math.round(38 * Math.min(1, s.t / 0.06) * (1 - clamp01((s.t - 0.25) / 0.2))); if (h < 2) continue; const im = PX_IMG['fx-stones.png'], f = Math.floor(hh((s.x | 0) + 3) * 4), y0 = f === 2 ? 7 : 1; // gravestones punch out of the floor
    G.imageSmoothingEnabled = false; G.drawImage(im, f * 27, y0, 27, h, Math.round(s.x - cam) - 20, s.y - h * PV_U, 40.5, h * PV_U); G.imageSmoothingEnabled = true; if (s.t < 0.3) pv('puff', 'earth', pv_f(s.t / 0.3, 0, 3), s.x - cam, s.y + 2, f & 1 ? -1 : 1); }
  let prev = null; if (g.em_thr) for (const en of g.em_thr.keys()) { if (prev) pv_thread(prev.rect.centerx - cam, prev.rect.centery, en.rect.centerx - cam, en.rect.centery, 12, 255); prev = en; }
  if (em_active(g, 'shade') && p.action === 'attack' && !p.dead) {
    { G.save(); G.globalAlpha = 0.4; try { const s = SK('shade'); drawPlayer(new R(p.rect.x - cam - p.facing * 22, p.rect.y, 28, 52), p.facing, 'shade', s.color, 'attack', Math.max(0, p.actionT - 0.05), p.actionDur, s.special, s.reach, false); } finally { G.restore(); } }
  }
  if (p.comboLock > 0 && p.comboLock <= tune.pc_combo_lock && !p.dead) { // the wait after a full combo
    const x = Math.round(p.rect.centerx - cam) - 18, y = p.rect.bottom + 7, k = 1 - p.comboLock / Math.max(0.01, tune.pc_combo_lock);
    G.fillStyle = '#130a1b'; G.fillRect(x, y, 36, 6); G.fillStyle = g.comboWaitT > 0 ? '#de4a20' : '#ffd9b9'; G.fillRect(x + 1.5, y + 1.5, Math.round(33 * k / 1.5) * 1.5, 3);
  }
});
/** A sagging rose thread. */
function pv_thread(x0, y0, x1, y1, sag, a) { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + sag; for (const [ax, ay, bx, by] of [[x0, y0, (x0 + mx) / 2, (y0 + my) / 2 + sag * 0.25], [(x0 + mx) / 2, (y0 + my) / 2 + sag * 0.25, mx, my], [mx, my, (x1 + mx) / 2, (y1 + my) / 2 + sag * 0.25], [(x1 + mx) / 2, (y1 + my) / 2 + sag * 0.25, x1, y1]]) PV_PRIM.line([230, 120, 140], [ax, ay], [bx, by], 1.5, a); }

// ---------------------------------------------------------------- Millstone and Rotbeak (g.v6a.fx)
pv_swapHook('drawBack', 'v6r_cloud_w', (g, cam) => {
  const s = g.v6a; if (!s) return;
  for (const f of s.fx) {
    if (f.k !== 'cloud') continue; const x = f.x - cam, w = tune.v6r_cloud_w, end = f.dur - f.t; if (x < -300 || x > 1260) continue;
    glowAdd(x, f.y - 30, 70, [70, 110, 30], 0.35);
    for (let i = 0; i < 7; i++) { // smoke lumps that swell, thin out and start again, each on its own beat
      const q = (f.t * 0.55 + hh(f.seed + i * 3)) % 1, fr = end < 0.4 ? pv_f(1 - end / 0.4, 3, 5) : f.t < 0.2 ? 5 - pv_f(f.t / 0.2, 0, 2) : [3, 2, 3, 4][Math.floor(q * 4)];
      pv('cloud', 'rot', fr, x + (i - 3) / 3 * w * 0.42, f.y + 2 - (i & 1) * 9 - Math.round(q * 4) * 1.5, i & 1 ? -1 : 1, 0.42); // see-through: gas, not a bush
    }
    for (let i = 0; i < 5; i++) { const q = (f.t * 0.7 + hh(f.seed + i * 13)) % 1; pv_bit(q > 0.88 ? 'bubpop' : 'bubble', x + (hh(f.seed + i * 7) - 0.5) * w * 0.8, f.y - 6 - q * 48); }
  }
});
pv_swapHook('drawFront', 's.lance', (g, cam) => {
  const s = g.v6a, p = g.player, P = PV_PRIM; if (!s || !p) return;
  for (const f of s.fx) {
    const x = f.x - cam, y = f.y, q = clamp01(f.t / Math.max(0.01, f.dur)); if (x < -300 || x > 1260) continue;
    if (f.k === 'well' || f.k === 'core') {
      if (f.t >= f.dur) continue; const sing = f.k === 'core', n = sing ? 3 : 2, per = sing ? 0.5 : 0.4;
      for (let i = 0; i < n; i++) { const ph = ((f.t / per) + i / n) % 1, r = f.rad * (1 - ph); if (r > 26) pv_bigRing('slate', x, y, r, r * 0.55, f.t * 2 + i, 130 + 125 * ph, 1 - ph); }
      for (let i = 0; i < (sing ? 14 : 9); i++) { // stones and grit spiral in
        const ph = (f.t * (sing ? 1.6 : 1.2) + hh(f.seed + i * 5)) % 1, r = f.rad * (1 - ph) * 0.95 + 10, a = i * 2.399 + f.seed + ph * (sing ? 2.4 : 1.4), sx = x + Math.cos(a) * r, sy = y + Math.sin(a) * 0.55 * r;
        if (i % 3 === 0) pv_bit(i % 2 ? 'slab1' : 'slab0', sx, sy); else { G.fillStyle = PV_RAMP.slate[1 + i % 3]; pv_sq(sx, sy, 2); pv_sq(sx + Math.cos(a) * 5, sy + Math.sin(a) * 3, 1); }
      }
      const cr = sing ? 18 + 8 * q : 11; P.circle([90, 96, 136], x, y, cr + 3, 0, 255); P.circle([192, 203, 220], x, y, cr + 1.5, 1.5, 255); P.circle([19, 10, 27], x, y, cr, 0, 255);
      pv('ring', 'slate', 1 + (Math.floor(f.t * 12) % 2), x, y);
      if (sing) for (let i = 0; i < 6; i++) { const a = f.t * (3 + q * 6) + i * Math.PI / 3, rr = 60 - 36 * q; pv_bit('slab0', x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.6, i & 1 ? 1 : -1); }
    } else if (f.k === 'ring') {
      const el = pv_el(f.col), rr = f.r0 + (f.r1 - f.r0) * easeOut(q); if (f.r1 < 60) { pv(el === 'rot' ? 'spark' : 'ring', el, el === 'rot' ? pv_f(q, 3, 6) : pv_f(q, 1, 3), x, y); continue; }
      pv_bigRing(el, x, y, rr, rr * 0.32, 0.3, 255 * (1 - q), q);
      if (el === 'slate') for (const d of [-1, 1]) { pv('puff', 'slate', pv_f(q, 0, 3), x + d * rr, y + 4, d); pv_bit('slab0', x + d * rr * 0.8, y - 14 * Math.sin(q * Math.PI)); }
    } else if (f.k === 'vial') { const t = Math.floor(f.t * 14) % 4; pv_bit(t & 1 ? 'vial1' : 'vial0', x, y, t > 1 ? -1 : 1, 1, t === 2 ? -1 : 1); G.fillStyle = PV_RAMP.rot[3]; pv_sq(x - f.vx * 0.03, y - f.vy * 0.03 + 3, 2); G.fillStyle = PV_RAMP.rot[2]; pv_sq(x - f.vx * 0.055, y - f.vy * 0.055 + 6, 1); }
    else if (f.k === 'bloom') { const t = f.t - f.delay; if (t < 0) continue; const k = clamp01(t / 0.55); if (f.big) pv('dome', 'rot', pv_f(k, 0, 6), x, y + 22); else pv('burst', 'rot', pv_f(k, 0, 6), x, y + 16); for (let i = 0; i < 5; i++) { const a = i * 1.257 + (f.x % 7), r = 34 * easeOut(k); if (k < 0.8) pv_bit('drop', x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7 + 34 * k * k); } }
  }
  if (s.lance) { // beak lance: the drawn thrust, a venom splash at its tip
    const L = s.lance, k = 1 - L.t / 0.16, d = Math.sign(L.x1 - L.x0) || 1, x0 = L.x0 - cam, x1 = L.x1 - cam + d * 12, h = 6 * k + 1.5;
    P.poly([92, 55, 71], [[x0, L.y - h], [x1, L.y], [x0, L.y + h]], 0, 255); P.poly([255, 217, 185], [[x0, L.y - h + 2], [x1 - d * 3, L.y], [x0, L.y + h - 3]], 0, 255); P.line([255, 255, 255], [x0 + d * 10, L.y], [x1 - d * 4, L.y], 1.5, 255);
    pv('jab', 'rot', pv_f(1 - k, 0, 3), x1 - d * 8, L.y, d);
  }
  if (p.v6Drop && p.v6Drop.ph === 'plunge' && p.action === 'special') { const cx = p.rect.centerx - cam, top = p.rect.top; for (let i = 0; i < 5; i++) P.line(_pvHex(PV_RAMP.slate[i === 2 ? 4 : 1 + (i & 1)]), [cx + (i - 2) * 7.5, top - 30 - 50 * hh(i + 1)], [cx + (i - 2) * 7.5, top + 4], i === 2 ? 3 : 1.5, 255); for (let i = 0; i < 3; i++) { const q = (g.time * 4 + i * 0.33) % 1; pv_bit('slab1', cx + (hh(i * 3 + 1) - 0.5) * 26, top - q * 50); } }
  const key = g.skulls && g.skulls[g.skullIdx];
  if (key === 'millstone' && !p.dead) { const n = p.resGet('weight', 'millstone'); for (let i = 0; i < n; i++) { const a = g.time * 1.6 + i * 2.094; pv_bit('slab0', p.rect.centerx - cam + Math.cos(a) * 18, p.rect.top - 14 + Math.sin(a) * 4); } }
});

// ---------------------------------------------------------------- Ebb, Cradle, charms, second wind: their own drawing on the pixel grid
pv_swapHook('drawBack', 'S.zone');
pv_swapHook('drawFront', 'S.ribbonT > 0');
pv_swapHook('drawBack', 'of c.trails');
pv_swapHook('drawFront', 'of c.rings');
pv_swapHook('drawBack', 'g.swT / tune.sw_time');
on('update', g => { // Cradle's thread is a class inside its own module: caught when the first one flies
  for (const pr of g.projectiles) { const pt = Object.getPrototypeOf(pr); if (pt.__pv || !pt.constructor || pt.constructor.name !== 'v6b_Thread') continue; pt.__pv = true; const old = pt.draw;
    pt.draw = function (cam) { if (!pv_ready()) return old.call(this, cam); pv_with(false, cam, () => old.call(this, cam)); pv_bit('needle', this.pos.x - cam + this.dir * 4, this.y, this.dir); }; }
});
