// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does hand-drawn pixel art (free packs) look less machine-made than the painted pieces? (ui)
// The whole interface as pixel art: two bitmap-sampled OFL fonts (Jacquard 12 for big titles, Pixelify Sans for
// everything to be read), frames from Buch's golden UI, icons from 7Soul1's CC0 set, small signs pixelled here,
// and a title scene built from Gothicvania. Drawing only: no state, no rng(). Until the fonts and pictures have
// loaded every function falls back to the one it replaces.
const UI = { m: 0, ready: false, U: 1.5, ink: [8, 6, 12] };
for (const f of ['icons', 'campfire', 'title-sky', 'title-mountains', 'title-graveyard', 'title-objects', 'title-ground', 'title-church']) px_load(`ui-${f}.png`);
const ui_img = f => PX_IMG[`ui-${f}.png`];
/** Runs fn with the pixel versions of rect, circle, poly, line... (UI mode) switched on. */
function ui_in(fn) { UI.m++; try { return fn(); } finally { UI.m--; } }

// ================================================================ type
// A font is sampled cell by cell on its own grid (em = cells per em), so letters are whole pixels at any size.
const UI_FONTS = {
  jac: { fam: 'AC Jacquard', file: 'Jacquard12-Regular.ttf', em: 21, x0: 0, y0: 0, up: 15, dn: 5, cap: 12 },
  pix: { fam: 'AC Pixelify', file: 'PixelifySans-wght.ttf', em: 1000 / 90.4, x0: -0.34, y0: -0.13, up: 10, dn: 3, cap: 7 },
};
/** Signs the fonts do not have, and plain redrawings of the letters and digits Pixelify Sans makes hard to tell apart
 *  (its Z reads as 2, S as 5, B as G...), on the text font's grid (top row = cap height). */
const UI_SIGNS = {
  '←': ['.......', '..#....', '.##....', '#######', '.##....', '..#....', '.......'],
  '→': ['.......', '....#..', '....##.', '#######', '....##.', '....#..', '.......'],
  '↑': ['...#...', '..###..', '.#####.', '...#...', '...#...', '...#...', '...#...'],
  '↓': ['...#...', '...#...', '...#...', '...#...', '.#####.', '..###..', '...#...'],
  '·': ['..', '..', '##', '##', '..', '..', '..'],
  'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  'C': ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  'F': ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  'G': ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  'Z': ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  'J': ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  'e': ['.....', '.....', '.###.', '#...#', '#####', '#....', '.###.'],
  'f': ['..##', '.#..', '####', '.#..', '.#..', '.#..', '.#..'],
  'j': ['...#', '....', '..##', '...#', '...#', '...#', '...#', '#..#', '.##.'],
  't': ['.#..', '.#..', '####', '.#..', '.#..', '.#..', '..##'],
  'r': ['....', '....', '#.##', '##..', '#...', '#...', '#...'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['.###.', '#...#', '....#', '..##.', '....#', '#...#', '.###.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  ':': ['.', '.', '#', '.', '.', '.', '#'],
  ';': ['..', '..', '.#', '..', '..', '.#', '.#', '#.'],
  '(': ['.#', '#.', '#.', '#.', '#.', '#.', '.#'],
  ')': ['#.', '.#', '.#', '.#', '.#', '.#', '#.'],
  ',': ['..', '..', '..', '..', '..', '.#', '.#', '#.'],
  ' ': ['...', '...', '...', '...', '...', '...', '...'],
  "'": ['.#', '.#', '#.', '..', '..', '..', '..'],
  '’': ['.#', '.#', '#.', '..', '..', '..', '..'],
  '"': ['#.#', '#.#', '#.#', '...', '...', '...', '...'],
  '›': ['.....', '#....', '##...', '.##..', '##...', '#....', '.....'],
};
/** Blackletter capitals redrawn (12 rows): the font's own O reads as D, its U as I and its K as R. */
const UI_JAC = {
  O: ['...#####...', '..##...##..', '.###....##.', '.###.#..###', '.###.#..###', '.###.#..###', '.###.#..###', '.###.#..###', '.###.#..##.', '.###....##.', '..###..##..', '...#####...'],
  U: ['####...###.', '.###....###', '.###....###', '.###.#..###', '.###.#..###', '.###.#..###', '.###.#..###', '.###.#..###', '.###....###', '.###...####', '..####.####', '...####..##'],
  K: ['#####..###.', '.###..####.', '.###..##.#.', '.###.##....', '.#####.....', '.#####.....', '.######....', '.###.###...', '.###..###..', '.###..###..', '.###...###.', '#####...###'],
};
let ui_probe = null;
/** One glyph: { w: advance in cells, runs: [[x, y, len]...] }, y counted from the baseline (negative = up). */
function ui_glyph(F, ch) {
  let g = F.g.get(ch); if (g) return g;
  const jac = F === UI_FONTS.jac && Object.hasOwn(UI_JAC, ch) ? UI_JAC[ch] : null, sign = jac || (F === UI_FONTS.pix || !F.has(ch) ? Object.hasOwn(UI_SIGNS, ch) ? UI_SIGNS[ch] : null : null), up = jac ? 12 : 7, runs = [];
  if (sign) {
    sign.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') { let n = 1; while (row[i + n] === '#') n++; runs.push([i, j - up, n]); i += n; } });
    g = { w: sign[0].length + 1, runs };
  } else {
    const c = 8, L = ui_probe || (ui_probe = Object.assign(document.createElement('canvas'), { width: 400, height: 240 }).getContext('2d', { willReadFrequently: true }));
    L.font = `${F.em * c}px "${F.fam}"`; L.textBaseline = 'alphabetic'; L.textAlign = 'left';
    const w = Math.max(1, Math.round(ui_rawMeasure.call(L, ch).width / c)), n = w + 4, h = F.up + F.dn;
    L.clearRect(0, 0, 400, 240); L.fillStyle = '#fff'; ui_rawFill.call(L, ch, (2 - F.x0) * c, (F.up - F.y0) * c);
    const d = L.getImageData(0, 0, n * c, h * c).data, on = (x, y) => d[((y * c + 4) * n * c + x * c + 4) * 4 + 3] > 120;
    for (let y = 0; y < h; y++) for (let x = 0; x < n; x++) if (on(x, y)) { let k = 1; while (x + k < n && on(x + k, y)) k++; runs.push([x - 2, y - F.up, k]); x += k; }
    g = { w, runs };
  }
  F.g.set(ch, g); return g;
}
const ui_rawFill = CanvasRenderingContext2D.prototype.fillText, ui_rawMeasure = CanvasRenderingContext2D.prototype.measureText;
const ui_specs = new Map();
/** The game's font string -> { style, size, serif }, or null for a font this file does not own. */
function ui_spec(font) {
  let s = ui_specs.get(font); if (s !== undefined) return s;
  const m = /([\d.]+)px\s*(.*)$/.exec(font);
  s = !m || !/system-ui|Georgia/.test(m[2]) ? null : { size: +m[1], serif: m[2].includes('Georgia'), bold: /bold|700/.test(font), it: /italic/.test(font) };
  ui_specs.set(font, s); return s;
}
/** Which face, at which whole pixel size, a text of this kind gets; blackletter only for big capitals. */
function ui_pick(s, sp) {
  s = s.replace(/\u200a/g, '');
  const z = sp.size;
  if (sp.serif && z >= 26 && /[A-Z]/.test(s) && (s === s.toUpperCase() || z >= 34) && !/[\d+]/.test(s)) {
    if (s === s.toUpperCase()) s = s.toLowerCase().replace(/(^|[\s-])[a-z]/g, c => c.toUpperCase()).replace(/ (Of|The|And|A) /g, c => c.toLowerCase());
    return { s, F: UI_FONTS.jac, k: z < 38 ? 2 : z < 56 ? 3 : 4 };
  }
  const num = !/[a-z]/i.test(s);
  return { s, F: UI_FONTS.pix, k: z < 13 ? 1 : z < 20 || (z < 21 && !sp.bold) ? 1.5 : z < 28 || (z < 34 && !num) ? 2 : z < 40 ? 3 : 4 };
}
function ui_gap(p, spacing) { return p.F === UI_FONTS.jac ? (spacing > 6 ? 1 : 0) : (spacing >= 3 ? 1 : 0); }
function ui_width(p, spacing) {
  const g = ui_gap(p, spacing); let w = 0;
  for (const ch of p.s) w += ui_glyph(p.F, ch).w + g;
  return Math.max(0, w - g);
}
const ui_runs = new Map();
/** A whole line drawn once on the font's grid. edge: 0 none, 1 drop shadow, 2 full outline; tones: [colour, colour...] top to bottom. */
function ui_line(p, spacing, col, edge, tones) {
  const key = p.s + '\u0001' + p.F.fam + spacing + '|' + col + '|' + edge + (tones ? tones.join() : '');
  let c = ui_runs.get(key); if (c) return c;
  const g = ui_gap(p, spacing), w = ui_width(p, spacing), F = p.F, L = makeLayer(w + 6, F.up + F.dn + 4), by = F.up + 2;
  const put = (dx, dy, fill) => { let x = 3 + dx; L.fillStyle = fill; for (const ch of p.s) { const q = ui_glyph(F, ch); for (const [a, b, n] of q.runs) L.fillRect(x + a, by + b + dy, n, 1); x += q.w + g; } };
  if (edge) for (const [dx, dy] of edge === 2 ? [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [0, 2], [1, 2]] : [[1, 0], [0, 1], [1, 1]]) put(dx, dy, rgb(UI.ink));
  if (tones) {
    let x = 3; for (const ch of p.s) { const q = ui_glyph(F, ch); for (const [a, b, n] of q.runs) { L.fillStyle = tones[Math.max(0, Math.min(tones.length - 1, Math.floor((b + F.cap) / F.cap * tones.length)))]; L.fillRect(x + a, by + b, n, 1); } x += q.w + g; }
  } else put(0, 0, col);
  c = { cv: L.canvas, w, by };
  if (ui_runs.size > 700) ui_runs.clear();
  ui_runs.set(key, c); return c;
}
/** Copies a pixel picture so that its cells land on whole screen pixels. */
function ui_put(cv, x, y, w, h, sx, sy, sw, sh) {
  const m = G.getTransform(), was = G.imageSmoothingEnabled;
  if (!m.b && !m.c && m.a > 0) { x = (Math.round(x * m.a + m.e) - m.e) / m.a; y = (Math.round(y * m.d + m.f) - m.f) / m.d; }
  const cell = m.a * w / (sw || cv.width);
  G.imageSmoothingEnabled = Math.abs(cell - Math.round(cell)) > 0.02 && cell < 3; // odd window sizes: soft edges beat uneven letters
  if (sw) G.drawImage(cv, sx, sy, sw, sh, x, y, w, h); else G.drawImage(cv, x, y, w, h);
  G.imageSmoothingEnabled = was;
}
/** Draws s with its middle at y. */
function ui_text(s, font, col, x, y, a = 255, align = 'center', spacing = 0, edge = 1, tones = null, k = 0) {
  if (s === undefined || s === null || s === '' || a <= 0) return 0;
  const p = ui_pick(String(s), ui_spec(font)); if (k) p.k = k;
  if (p.k === 1 && Array.isArray(col) && Math.max(...col) < 190) col = lerpCol(col, PAL.BONE, 0.4); // small grey print needs more light
  const c = ui_line(p, spacing, typeof col === 'string' ? col : rgb(col || PAL.BONE), edge, tones), w = c.w * p.k;
  const left = align === 'left' || align === 'start' ? x : align === 'right' || align === 'end' ? x - w : x - w / 2, base = y + p.F.cap * p.k / 2;
  const ga = G.globalAlpha; G.globalAlpha = ga * Math.min(1, a / 255);
  ui_put(c.cv, left - 3 * p.k, base - c.by * p.k, c.cv.width * p.k, c.cv.height * p.k);
  G.globalAlpha = ga; return w;
}
const ui_measure = (s, font, sp = 0) => { const p = ui_pick(String(s), ui_spec(font)); return ui_width(p, sp) * p.k; };
CanvasRenderingContext2D.prototype.measureText = function (s) {
  const sp = UI.ready ? ui_spec(this.font) : null; if (!sp) return ui_rawMeasure.call(this, s);
  const p = ui_pick(String(s), sp), sg = 'letterSpacing' in this ? parseFloat(this.letterSpacing) || 0 : 0;
  return { width: ui_width(p, sg) * p.k };
};
CanvasRenderingContext2D.prototype.fillText = function (s, x, y, mw) {
  const sp = UI.ready ? ui_spec(this.font) : null; if (!sp) return mw === undefined ? ui_rawFill.call(this, s, x, y) : ui_rawFill.call(this, s, x, y, mw);
  let col = this.fillStyle, a = 255; if (typeof col !== 'string') col = '#e6dec8';
  const m = /rgba\((\d+), ?(\d+), ?(\d+), ?([\d.]+)\)/.exec(col); if (m) { col = `rgb(${m[1]},${m[2]},${m[3]})`; a = 255 * m[4]; }
  const old = setTarget(this); try { ui_text(s, this.font, col, x, this.textBaseline === 'middle' ? y : y - sp.size * 0.35, a, this.textAlign, 0, 1); } finally { setTarget(old); }
};
const ui_was = {}; // what this file replaces
for (const k of ['artText', 'textC', 'rect', 'circle', 'ellipse', 'poly', 'line', 'lines', 'glowAdd', 'artPanel', 'artDivider', 'artKeycap', 'artFrame', 'artBar', 'artSoulIcon', 'artSmokyWords', 'artAshWipe',
  'drawSkullIcon', 'cb_drawIcon', 'rm_wareIcon', 'meta_drawCandle', '_artHpBar', 'st_icon', 'artTitleOverlay', 'st_title', 'bs_drawCard', 'st_drawSub', 'rm_plaque', 'rm_speech', 'ob_card']) ui_was[k] = eval(k);
artText = function (s, font, col, x, y, a = 255, align = 'center', spacing = 0, shadow = true) {
  if (!UI.ready || !ui_spec(font)) return ui_was.artText(s, font, col, x, y, a, align, spacing, shadow);
  ui_text(s, font, col, x, y, a, align, spacing, shadow ? 1 : 0);
};
textC = function (s, font, c, x, y, a, align = 'center') {
  if (!UI.ready || !ui_spec(font)) return ui_was.textC(s, font, c, x, y, a, align);
  if (c[0] + c[1] + c[2] < 90 && a !== undefined) return; // the old hand-made drop shadows: the line brings its own
  if (UI.limit && align === 'left' && x + ui_measure(s, font) > UI.limit) { // a long line in a list row: small print, on two lines if it must
    const f = '12px ' + SANS, ls = ['']; for (const w of String(s).split(' ')) { const t = ls[ls.length - 1] ? ls[ls.length - 1] + ' ' + w : w; if (x + ui_measure(t, f) > UI.limit && ls[ls.length - 1]) ls.push(w); else ls[ls.length - 1] = t; }
    ls.forEach((l, i) => ui_text(l, f, c, x, y + (i - (ls.length - 1) / 2) * 11, a === undefined ? 255 : a, 'left', 0, 1)); return;
  }
  ui_text(s, font, c, x, y, a === undefined ? 255 : a, align, 0, 1);
};

// ================================================================ pixel primitives (UI mode only)
const ui_h = v => Math.round(v * 2) / 2; // whole screen pixels at 2x
const ui_cell = (x, y, w, h) => G.fillRect(x, y, w, h);
/** Slab with its corners bitten off by c. */
function ui_slab(x, y, w, h, c) {
  if (c <= 0 || w <= 2 * c || h <= 2 * c) return ui_cell(x, y, w, h);
  ui_cell(x + c, y, w - 2 * c, h); ui_cell(x, y + c, c, h - 2 * c); ui_cell(x + w - c, y + c, c, h - 2 * c);
}
rect = function (c, x, y, w, h, lw = 0, radius = 0, a) {
  if (!UI.m || !UI.ready || w <= 0 || h <= 0) return ui_was.rect(c, x, y, w, h, lw, radius, a);
  if (radius >= 10 && w >= 300 && h >= 200) { if (lw > 0) artPanel(x, y, w, h, c, a === undefined ? 255 : a); return; } // old menu slabs
  const r = ui_h(x + w), b = ui_h(y + h); x = ui_h(x); y = ui_h(y); w = Math.max(0.5, r - x); h = Math.max(0.5, b - y);
  const cut = radius <= 0 || Math.min(w, h) < 5 ? 0 : radius > 10 ? 3 : 1.5;
  if (lw <= 0) { G.fillStyle = css(c, a); ui_slab(x, y, w, h, cut); return; }
  const t = lw >= 2 ? 1.5 * Math.round(lw / 1.5) : 1.5, d = scaleCol(c, 0.62);
  G.fillStyle = css(c, a); ui_cell(x + cut, y, w - 2 * cut, t); ui_cell(x, y + cut, t, h - 2 * cut); if (cut) ui_cell(x + cut, y + cut, t, t);
  G.fillStyle = css(d, a); ui_cell(x + cut, y + h - t, w - 2 * cut, t); ui_cell(x + w - t, y + cut, t, h - 2 * cut); if (cut) ui_cell(x + w - cut - t, y + h - cut - t, t, t);
};
ellipse = function (c, x, y, w, h, lw = 0, a) {
  if (!UI.m || !UI.ready || w <= 0 || h <= 0) return ui_was.ellipse(c, x, y, w, h, lw, a);
  const U = UI.U, nx = Math.max(1, Math.round(w / U)), ny = Math.max(1, Math.round(h / U)), x0 = ui_h(x + w / 2 - nx * U / 2), y0 = ui_h(y + h / 2 - ny * U / 2);
  const half = (j, rx, ry) => { const q = (j + 0.5 - ny / 2) / ry; return q * q >= 1 ? 0 : Math.max(1, Math.round(rx * Math.sqrt(1 - q * q) * 2 - (nx % 2)) + nx % 2) / 2; };
  G.fillStyle = css(c, a);
  for (let j = 0; j < ny; j++) {
    const o = Math.min(nx / 2, half(j, nx / 2, ny / 2) || 0.5), i = lw > 0 ? half(j, nx / 2 - Math.max(1, lw / U), ny / 2 - Math.max(1, lw / U)) : 0, l = nx / 2 - o;
    if (i > 0 && i < o) { ui_cell(x0 + l * U, y0 + j * U, (o - i) * U, U); ui_cell(x0 + (nx / 2 + i) * U, y0 + j * U, (o - i) * U, U); }
    else ui_cell(x0 + l * U, y0 + j * U, o * 2 * U, U);
  }
};
circle = function (c, x, y, r, lw = 0, a) { if (!UI.m || !UI.ready || r <= 0) return ui_was.circle(c, x, y, r, lw, a); ellipse(c, x - r, y - r, r * 2, r * 2, lw, a); };
line = function (c, p1, p2, lw = 1, a, cap) {
  if (!UI.m || !UI.ready) return ui_was.line(c, p1, p2, lw, a, cap);
  const U = UI.U, t = Math.max(U, Math.round(lw / U) * U), n = Math.max(1, Math.round(Math.max(Math.abs(p2[0] - p1[0]), Math.abs(p2[1] - p1[1])) / U));
  G.fillStyle = css(c, a);
  if (p1[1] === p2[1]) return ui_cell(ui_h(Math.min(p1[0], p2[0])), ui_h(p1[1] - t / 2), ui_h(Math.abs(p2[0] - p1[0])), t);
  if (p1[0] === p2[0]) return ui_cell(ui_h(p1[0] - t / 2), ui_h(Math.min(p1[1], p2[1])), t, ui_h(Math.abs(p2[1] - p1[1])));
  for (let i = 0; i <= n; i++) ui_cell(Math.round((p1[0] + (p2[0] - p1[0]) * i / n - t / 2) / U) * U, Math.round((p1[1] + (p2[1] - p1[1]) * i / n - t / 2) / U) * U, t, t);
};
lines = function (c, closed, pts, lw = 1, a) {
  if (!UI.m || !UI.ready) return ui_was.lines(c, closed, pts, lw, a);
  for (let i = 1; i < pts.length; i++) line(c, pts[i - 1], pts[i], lw, a);
  if (closed) line(c, pts[pts.length - 1], pts[0], lw, a);
};
poly = function (c, pts, lw = 0, a) {
  if (!UI.m || !UI.ready || pts.length < 3) return ui_was.poly(c, pts, lw, a);
  if (lw > 0) return lines(c, true, pts, lw, a);
  const U = UI.U, ys = pts.map(p => p[1]), y0 = Math.floor(Math.min(...ys) / U) * U, y1 = Math.max(...ys);
  G.fillStyle = css(c, a);
  for (let y = y0; y < y1; y += U) {
    const m = y + U / 2, xs = [];
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; if ((p[1] <= m) !== (q[1] <= m)) xs.push(p[0] + (m - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) { const l = Math.round(xs[i] / U) * U, r = Math.max(l + U, Math.round(xs[i + 1] / U) * U); ui_cell(l, y, r - l, U); }
  }
};
glowAdd = function (x, y, r, col, k) { if (UI.m && UI.ready) return; ui_was.glowAdd(x, y, r, col, k); }; // the interface does not glow

// ================================================================ pixel maps
/** Draws a map once per palette; digits index pal, '.' is empty. */
const ui_maps = new Map();
function ui_map(rows, pal, id) {
  const key = id + pal.join('|'); let c = ui_maps.get(key);
  if (!c) {
    const L = makeLayer(rows[0].length, rows.length);
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.' && pal[+r[x]]) { L.fillStyle = rgb(pal[+r[x]]); L.fillRect(x, y, 1, 1); } });
    if (ui_maps.size > 300) ui_maps.clear(); ui_maps.set(key, c = L.canvas);
  }
  return c;
}
/** A map centred at (x, y), k view px per pixel. */
function ui_sign(id, pal, x, y, k = 1.5, a = 255) {
  const c = ui_map(UI_MAPS[id], pal, id), ga = G.globalAlpha; G.globalAlpha = ga * a / 255;
  ui_put(c, x - c.width * k / 2, y - c.height * k / 2, c.width * k, c.height * k); G.globalAlpha = ga;
}
/** [_, outline, deep, dark, mid, light] of a colour, the way the frames are shaded. */
const ui_ramp = c => [null, UI.ink, scaleCol(lerpCol(c, [60, 40, 90], 0.45), 0.4), scaleCol(lerpCol(c, [60, 40, 90], 0.25), 0.55), scaleCol(c, 0.82), lerpCol(c, [255, 246, 224], 0.45)];
const UI_MAPS = {
  gem: ['...1...', '..141..', '.15441.', '1544331', '.14331.', '..131..', '...1...'],
  skull: ['..11111..', '.1554431.', '155444431', '151141131', '151141131', '155414431', '.1444331.', '.1414131.', '..11111..'],
  soul: ['....1....', '...141...', '...1441..', '..14541..', '.1455441.', '.1455541.', '145555541', '145155141', '145155141', '145555541', '.1455541.', '..11111..'],
  cross: ['11...11', '1511151', '.15151.', '..141..', '.14141.', '1411141', '11...11'],
  fire: ['...1...', '..131..', '..1341.', '.13441.', '1344531', '1345531', '.13531.', '..111..'],
  flask: ['...1111...', '..123321..', '..122331..', '...1661...', '..166671..', '.16866671.', '1688995671', '1699999971', '1694949471', '.17444471.', '..111111..'],
  candle: ['.1111.', '143321', '144321', '143221', '143321', '143321', '142321', '143321', '111111'],
  stub: ['.1111.', '133221', '132221', '133221', '111111'],
  fl0: ['..5..', '.56..', '.565.', '56765', '.676.'], fl1: ['...5.', '..65.', '.566.', '56765', '.676.'], fl2: ['.5...', '.56..', '.665.', '56765', '.676.'],
  crown: ['4.....4.....4', '1....141....1', '41...151...14', '141.14541.141', '1441455541441', '1454554554541', '1455555555541', '1333333333331', '1454245424541', '1111111111111'],
  // statuses, 8 x 8
  flame: ['...4....', '...44...', '..444...', '.44544..', '.45554..', '.45554..', '..454...', '........'],
  bolt: ['....44..', '...44...', '..44....', '.55555..', '...55...', '..54....', '.44.....', '........'],
  drop: ['...4....', '...4....', '..444...', '.45444..', '.45444..', '.44444..', '..444...', '........'],
  hourglass: ['.55555..', '..444...', '...4....', '...4....', '..454...', '.55555..', '........', '........'],
  anvil: ['55555555', '.444444.', '...44...', '..4444..', '.444444.', '........', '........', '........'],
  thread: ['4.....4.', '.4...4..', '..5.5...', '...5....', '..5.5...', '.4...4..', '4.....4.', '........'],
  split: ['..4.4...', '.44.54..', '444.554.', '.44.54..', '444.554.', '.44.54..', '..4.4...', '........'],
};
const UI_FRAME = [
  '..11111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111..',
  '.1444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444441.',
  '145545455555554544454444454444544455454444454454444445445444454455545454455545454555545454444444444441',
  '145443333333334333333433333333443433333434333333434333434333334443433333434444344444334443433443444441',
  '144431111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111144441',
  '145312222222222222222222222222222222222222222222222222222222222222222222222222222222222222222222614431',
  '145312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666614431',
  '145312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666614431',
  '144312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666615441',
  '145312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666614441',
  '144312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666614431',
  '145312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666614431',
  '145312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666615431',
  '144312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666614431',
  '145312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666614431',
  '145312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666615431',
  '144312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666614431',
  '144412666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666615441',
  '144312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666614431',
  '145312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666614431',
  '145312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666614431',
  '145312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666614431',
  '144312666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666615441',
  '144412666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666614441',
  '145412666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666614431',
  '145416666666666666666666666666666666666666666666666666666666666666666666666666666666666666666666614431',
  '144441111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111144441',
  '144444445544544455444455544544445444555554544445444445445454444445544544445544445444544455554544544431',
  '.1444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444444441.',
  '..14444443344343333443444334443333334443443344333444333433343333333344333333343333433433333333443331..',
  '...111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111...',
]; // Buch's golden message box (CC0), see design/v11/ui_build.py

// ================================================================ frames, bars, keys
const ui_panels = new Map();
/** The pack's frame stretched by repeating its own edge pixels, in the colours of accent. */
function ui_panel(w, h, accent) {
  const key = w + 'x' + h + accent; let c = ui_panels.get(key); if (c) return c;
  const r = ui_ramp(accent), pal = [null, UI.ink, [11, 8, 16], r[3], r[4], r[5], [24, 19, 33]].map(q => q && rgb(q)), L = makeLayer(w, h), e = 8, sw = UI_FRAME[0].length, sh = UI_FRAME.length;
  const at = (v, n, s) => v < e ? v : v >= n - e ? s - (n - v) : e + (v - e) % (s - 2 * e);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x > e && x < w - e && y > e && y < h - e) { x = w - e - 1; continue; }
    const q = UI_FRAME[at(y, h, sh)][at(x, w, sw)]; if (q !== '.') { L.fillStyle = pal[+q]; L.fillRect(x, y, 1, 1); }
  }
  L.fillStyle = pal[6]; L.fillRect(e, e, w - 2 * e, h - 2 * e);
  if (ui_panels.size > 40) ui_panels.clear(); ui_panels.set(key, c = L.canvas); return c;
}
artPanel = function (x, y, w, h, accent, a = 255) {
  if (!UI.ready) return ui_was.artPanel(x, y, w, h, accent, a);
  const c = ui_panel(Math.round(w / 1.5), Math.round(h / 1.5), accent), ga = G.globalAlpha; G.globalAlpha = ga * a / 255;
  G.fillStyle = 'rgba(0,0,0,0.45)'; G.fillRect(x + 4.5, y + 4.5, w, h); ui_put(c, x, y, c.width * 1.5, c.height * 1.5); G.globalAlpha = ga;
};
artDivider = function (cx, y, w, col, a = 255) {
  if (!UI.ready) return ui_was.artDivider(cx, y, w, col, a);
  const n = Math.round(w / 2 / 1.5) * 1.5; cx = ui_h(cx); y = ui_h(y);
  for (const s of [-1, 1]) for (const [p, q, k] of [[9, n * 0.55, 1], [n * 0.55, n * 0.8, 0.6], [n * 0.8, n, 0.3]]) {
    G.fillStyle = css(scaleCol(col, 0.8 * k + 0.1), a); ui_cell(s > 0 ? cx + p : cx - q, y - 0.5, q - p, 1.5);
  }
  ui_sign('gem', ui_ramp(col), cx, y + 0.25, 1.5, a);
};
artKeycap = function (x, y, label, a = 255, align = 'left') {
  if (!UI.ready) return ui_was.artKeycap(x, y, label, a, align);
  const f = 'bold 12px ' + SANS, w = Math.max(18, artTextW(label, f) + 10), h = 18, x0 = ui_h(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x), t = ui_h(y - 9);
  const ga = G.globalAlpha; G.globalAlpha = ga * a / 255;
  G.fillStyle = rgb(UI.ink); ui_slab(x0 - 1.5, t - 1.5, w + 3, h + 3, 1.5);
  G.fillStyle = 'rgb(66,56,82)'; ui_slab(x0, t, w, h, 1.5);
  G.fillStyle = 'rgb(112,99,128)'; ui_cell(x0 + 1.5, t, w - 3, 1.5);
  G.fillStyle = 'rgb(38,31,50)'; ui_cell(x0 + 1.5, t + h - 3, w - 3, 3);
  ui_text(label, f, PAL.TEXT, x0 + w / 2, t + 7.5, 255, 'center', 0, 0);
  G.globalAlpha = ga; return w;
};
artFrame = function (x, y, w, h, rad, rim = ART_UI.iron, a = 255) {
  if (!UI.ready) return ui_was.artFrame(x, y, w, h, rad, rim, a);
  const hi = lerpCol(rim, [230, 220, 230], 0.25), lo = scaleCol(rim, 0.6);
  G.fillStyle = css(UI.ink, a); ui_slab(x - 4.5, y - 4.5, w + 9, h + 9, 1.5);
  G.fillStyle = css(rim, a); ui_slab(x - 3, y - 3, w + 6, h + 6, 1.5);
  G.fillStyle = css(hi, a); ui_cell(x - 1.5, y - 3, w + 3, 1.5); G.fillStyle = css(lo, a); ui_cell(x - 1.5, y + h + 1.5, w + 3, 1.5);
  G.fillStyle = css(UI.ink, a); ui_cell(x - 1.5, y - 1.5, w + 3, h + 3);
};
artBar = function (x, y, w, h, ratio, ghost, col, o = {}) {
  if (!UI.ready) return ui_was.artBar(x, y, w, h, ratio, ghost, col, o);
  x = ui_h(x); y = ui_h(y); w = ui_h(w);
  const rim = o.flash > 0 ? lerpCol(ART_UI.iron, o.flashCol || [255, 240, 220], o.flash) : o.rim || ART_UI.iron, fw = ui_h(w * clamp01(ratio)), t = h >= 11 ? 3 : 1.5;
  artFrame(x, y, w, h, 0, rim);
  G.fillStyle = 'rgb(26,19,32)'; ui_cell(x, y, w, h);
  if (ghost > ratio) { G.fillStyle = rgb(o.ghostCol || [236, 196, 160]); ui_cell(x, y, ui_h(w * clamp01(ghost)), h); }
  if (fw > 0) {
    const c = o.pulse > 0 ? lerpCol(col, [255, 200, 190], 0.45 * o.pulse) : col;
    G.fillStyle = rgb(c); ui_cell(x, y, fw, h);
    G.fillStyle = rgb(lerpCol(c, [255, 236, 214], 0.42)); ui_cell(x, y, fw, 1.5);
    G.fillStyle = rgb(scaleCol(lerpCol(c, [60, 20, 70], 0.25), 0.62)); ui_cell(x, y + h - t, fw, t);
    if (fw < w) { G.fillStyle = rgb(lerpCol(c, [255, 236, 214], 0.6)); ui_cell(x + fw - 1.5, y, 1.5, h); }
  }
  for (const ex of [x - 3.75, x + w + 3.75]) ui_sign('gem', ui_ramp(o.cap || [168, 156, 138]), ex, y + h / 2, 1.5);
};
const UI_SOUL = [null, [30, 16, 10], null, [170, 96, 34], [240, 190, 88], [255, 240, 196]];
artSoulIcon = function (x, y, s, t, k = 0) {
  if (!UI.ready) return ui_was.artSoulIcon(x, y, s, t, k);
  ui_sign('soul', UI_SOUL, x, y - 3 + (Math.floor(t * 2.5) % 2) * 1.5, s < 1 ? 1.5 : 2);
};
_artHpBar = function (r, k) {
  if (!UI.ready) return ui_was._artHpBar(r, k);
  if (k >= 1 || k <= 0) return;
  const w = Math.max(24, r.w), x = ui_h(r.centerx - w / 2), y = ui_h(r.top - 12), f = Math.max(1.5, ui_h(w * k));
  ea2_level(() => { rect(UI.ink, x - 1.5, y - 1.5, w + 3, 6); rect([64, 24, 34], x, y, w, 3); rect(PAL.BLOOD, x, y, f, 3); rect([240, 120, 104], x, y, f, 1); });
};

// ================================================================ icons
const UI_ICON_KEYS = ['ember_tooth', 'hollow_rib', 'ashen_spur', 'kiln_heart', 'mourners_veil', 'choir_tooth', 'grave_candle', 'gravebound', 'echo_step', 'marrow_knot', 'glass_rhythm', 'echo_sigil', 'pyre_eye', 'brittle_crown', 'hollowfang', 'stormrib', 'crook', 'afterknell', 'tolling_anvil', 'stopped_clock', 'twin_wick', 'lacquered_shade', 'hung_bell', 'lightning_rod', 'second_mouth', 'censer_of_motes', 'lodestone_core', 'wormwood_phial', 'cracked_hourglass', 'spindle_of_knots', 'twin_rite', 'ninth_bell', 'ashen_covenant', 'w_charm', 'w_whetstone', 'w_refill', 'w_flask', 'w_glue'];
/** Draws a 34 px icon from the pack (its middle 30, the slots' size) centred at (x, y); k: view px per art px. False when there is none. */
function ui_icon(id, x, y, k = 1, a = 255) {
  if (id === 'brittle_crown') { ui_sign('crown', ui_ramp([170, 226, 238]), x, y, 1.5 * k, a); return true; }
  const i = UI_ICON_KEYS.indexOf(id), im = ui_img('icons'); if (i < 0 || !im) return false;
  const ga = G.globalAlpha; G.globalAlpha = ga * a / 255;
  ui_put(im, x - 15 * k, y - 15 * k, 30 * k, 30 * k, i % 10 * 34 + 2, Math.floor(i / 10) * 34 + 2, 30, 30); G.globalAlpha = ga; return true;
}
/** The weapon or relic icon hud_v06.js asks for (it calls this before its own drawing). */
function ui_hudIcon(id, x, y, size, a) {
  if (!UI.ready) return false;
  if (size < 20) { ui_sign('gem', ui_ramp(PAL.GOLD), x, y, 1.5, a); return true; }
  return ui_icon(id, x, y, 1, a);
}
cb_drawIcon = function (def, x, y, s = 1, t = 0, alpha = 1) {
  if (!UI.ready || !def || !ui_icon(def.id, x, y, 1, 255 * alpha)) return ui_was.cb_drawIcon(def, x, y, s, t, alpha);
};
rm_wareIcon = function (id, x, y, time) {
  if (!UI.ready || !ui_icon('w_' + id, x, y - 2, 1)) return ui_was.rm_wareIcon(id, x, y, time);
};
drawSkullIcon = function (x, y, key, color, facing = 1, r = 12) {
  if (!UI.ready || !UI.m) return ui_was.drawSkullIcon(x, y, key, color, facing, r);
  if (r > 8 && typeof px_skullIcon === 'function') { if (px_skullIcon(key, x, y, 1.5) !== false) return; }
  if (r <= 8) { ui_sign('skull', ui_ramp(lerpCol(color, PAL.BONE, 0.45)), x, y, 1.5); return; }
  ui_was.drawSkullIcon(x, y, key, color, facing, r);
};
const UI_STATUS = { flame: 'flame', bolt: 'bolt', drop: 'drop', hourglass: 'hourglass', anvil: 'anvil', cross: 'thread', split: 'split' };
st_icon = function (id) {
  const d = STATUS[id], m = d && UI_STATUS[d.shape]; if (!UI.ready || !m) return ui_was.st_icon(id);
  const key = 'st' + id; let c = ui_maps.get(key);
  if (!c) { // drawn 3 to 1 so status.js can copy it at 12 view px with the letters' pixel size
    const src = ui_map(UI_MAPS[m], ui_ramp(d.color), m), L = makeLayer(36, 36); L.imageSmoothingEnabled = false;
    L.fillStyle = rgb(UI.ink); L.fillRect(3, 0, 30, 36); L.fillRect(0, 3, 36, 30); L.fillStyle = rgb(scaleCol(d.color, 0.3)); L.fillRect(3, 3, 30, 30); L.drawImage(src, 6, 6, 24, 24);
    ui_maps.set(key, c = L.canvas);
  }
  return c;
};
const UI_WAX = [null, [22, 14, 20], [150, 116, 84], [214, 188, 142], [246, 232, 196], [200, 66, 26], [255, 142, 52], [255, 222, 128]], UI_WAX0 = [null, [16, 13, 20], [70, 62, 74], [98, 88, 98], [128, 118, 122]];
meta_drawCandle = function (x, by, lit, t, seed, k = 1, smokeT = -1) {
  if (!UI.ready) return ui_was.meta_drawCandle(x, by, lit, t, seed, k, smokeT);
  const s = k >= 1.6 ? 3 : 1.5, c = ui_map(UI_MAPS[lit ? 'candle' : 'stub'], lit ? UI_WAX : UI_WAX0, lit ? 'candle' : 'stub'), w = c.width * s, h = c.height * s;
  if (!UI.m && lit) glowAdd(x, by - h - 4, 20 * k, [96, 46, 14], 0.7);
  ui_put(c, x - w / 2, by - h, w, h);
  if (lit) { const f = 'fl' + Math.floor(t * 8 + hh(seed) * 3) % 3, fc = ui_map(UI_MAPS[f], UI_WAX, f); ui_put(fc, x - 2.5 * s, by - h - 4 * s, 5 * s, 5 * s); }
  else if (smokeT >= 0 && smokeT < 2.5) for (let i = 0; i < 3; i++) { const p = (t * 0.6 + i / 3) % 1; rect([150, 140, 160], x + Math.round(Math.sin(t * 2 + i * 2)) * s, by - h - s * 2 - Math.round(p * 10) * s, s, s, 0, 0, 170 * (1 - p) * (1 - smokeT / 2.5)); }
};

// ================================================================ the HUD
const UI_GLASS = [null, [16, 10, 20], [214, 128, 56], [128, 70, 44], [196, 70, 24], null, [128, 120, 128], [82, 76, 92], [246, 240, 224], [255, 140, 52]];
const UI_GLASS0 = [null, [16, 10, 20], [120, 84, 60], [80, 54, 44], [34, 28, 44], null, [104, 98, 110], [66, 60, 76], [170, 166, 176], [34, 28, 44]];
const UI_ROOM = { combat: 'cross', treasure: 'gem', rest: 'fire', boss: 'skull' };
/** A square slot: dark well, iron or coloured rim. */
function ui_slot(x, y, s, col, on) {
  G.fillStyle = rgb(UI.ink); ui_slab(x - 3, y - 3, s + 6, s + 6, 1.5);
  rect(col, x - 1.5, y - 1.5, s + 3, s + 3, 1.5, 5);
  G.fillStyle = on ? 'rgb(44,36,56)' : 'rgb(24,20,31)'; ui_cell(x, y, s, s);
  G.fillStyle = on ? 'rgb(30,24,40)' : 'rgb(15,12,20)'; ui_cell(x, y, s, 1.5); ui_cell(x, y, 1.5, s);
}
const ui_key = (code, fb) => (typeof padLast !== 'undefined' && padLast ? padLabelFor(code) : typeof keyLabelFor === 'function' ? keyLabelFor(code) : fb) || fb;
/** Same places and the same information as game.js's HUD, in pixels. */
function ui_drawHud(g) {
  if (['victory', 'ending', 'runEnd'].includes(g.mode)) { if (typeof au_tick === 'function') au_tick(); return; } // the run is over: its bars go with it
  UC.box = null; const p = g.player, t = g.time, s = g.hudState(); uc_layout(g);
  const hpR = p.hp / p.maxHp, low = hpR < 0.3 && p.hp > 0, step4 = Math.floor(t * 6) % 2;
  uc_waxBar(24, 22, hpBarW(p), 12, hpR, s.ghost / p.maxHp, PAL.BLOOD, { pulse: low ? step4 : 0 }, t);
  const empty = p.stamina < 2;
  artBar(24, 42, 1.8 * p.maxStamina, 7.5, p.stamina / p.maxStamina, 0, empty ? [82, 140, 94] : [86, 172, 104], { flash: Math.max(s.stFlash, empty ? 0.5 * step4 : 0), flashCol: [255, 120, 100] });
  for (let i = 0; i < p.maxFlasks; i++) ui_sign('flask', i < p.flasks ? UI_GLASS : UI_GLASS0, 32 + i * 20, 82);
  if (p.resonance) artText('RESONANCE', 'bold 13px ' + SANS, step4 ? PAL.GOLD : [255, 234, 170], 32 + p.maxFlasks * 20 + 4, 84, 255, 'left', 1);
  // the floor's map: rooms seen so far
  const map = dg_map(g);
  for (const [c, w] of [[rgb(UI.ink), 4.5], ['rgb(134,118,150)', 1.5]]) { G.fillStyle = c; for (const [x1, y1, x2, y2] of map.links) ui_cell(Math.min(x1, x2) - w / 2, Math.min(y1, y2) - w / 2, Math.abs(x2 - x1) + w, Math.abs(y2 - y1) + w); }
  for (const { i, room: rm, x, y: ty, cur, known } of map.cells) {
    const cx = x + 8, cy = ty + 8;
    ui_slot(x, ty, 16, cur ? PAL.GOLD : rm.visited ? [104, 92, 120] : [62, 54, 74], rm.visited);
    if (cur) { G.fillStyle = rgb(PAL.GOLD); ui_cell(cx - 3.5, ty - 9, 7, 1.5); ui_cell(cx - 2, ty - 7.5, 4, 1.5); ui_cell(cx - 0.5, ty - 6, 1, 1.5); }
    const custom = ROOM_KINDS[rm.kind] && ROOM_KINDS[rm.kind].mapColor, done = rm.cleared && !cur;
    if (!known) { G.fillStyle = 'rgb(92,82,106)'; ui_cell(cx - 1.5, cy - 1.5, 3, 3); }
    else if (rm.kind === 'rest') ui_sign('fire', [null, UI.ink, null, [206, 70, 26], [255, 146, 54], [255, 226, 140]], cx, cy);
    else ui_sign(UI_ROOM[rm.kind] || 'gem', ui_ramp(rm.kind === 'boss' ? [214, 84, 78] : rm.kind === 'treasure' ? PAL.GOLD : rm.kind === 'combat' ? (done ? [128, 118, 138] : PAL.BONE) : custom || PAL.MUTED), cx, cy, rm.kind === 'boss' ? 1.5 : 1.5);
    if ((g.ash && g.ash.depth === g.depth && g.ash.room === i) || bag_lies(rm)) ui_sign('gem', ui_ramp([210, 200, 240]), x + 15, ty + 1, 1);
    const way = sp_found(rm); if (way) { G.fillStyle = rgb(UI.ink); ui_cell(x - 2, ty + 11, 7, 7); G.fillStyle = rgb(sp_mapColor(way)); ui_cell(x - 0.5, ty + 12.5, 4, 4); } // passages.js
  }
  artText(`${g.lap > 1 ? `RUN ${g.lap}  ·  ` : ''}FLOOR ${g.depth}  ·  ${floorName(g.depth).toUpperCase()}`, 'bold 13px ' + SANS, [182, 172, 192], 480, map.bottom + 18, 255, 'center', 1);
  artText(end_fmtTime(g.clock), '12px ' + SANS, [140, 130, 152], 936, 78, 255, 'right');
  // souls
  const sv = String(Math.floor(s.souls)), sf = 'bold 30px ' + SERIF, sw = artTextW(sv, sf);
  artText(sv, sf, lerpCol(PAL.GOLD, [255, 250, 226], s.soulPulse), 936, 33, 255, 'right');
  artSoulIcon(936 - sw - 18, 36, 1.05, t, s.soulPulse);
  artText('SOULS', 'bold 13px ' + SANS, [160, 150, 170], 936, 58, 255, 'right', 1);
  // skulls
  for (let i = 0; i < 2; i++) {
    const key = g.skulls[i], x = 24 + i * 52, y = 482, cur = key && i === g.skullIdx;
    ui_slot(x + 1.5, y + 1.5, 43, cur ? PAL.GOLD : ART_UI.iron, cur);
    if (!key) { ui_sign('skull', [null, [15, 12, 20], null, [40, 34, 50], [40, 34, 50], [40, 34, 50]], x + 23, y + 23, 2); continue; }
    const sk = SK(key);
    G.save(); G.beginPath(); G.rect(x + 1.5, y + 1.5, 43, 43); G.clip(); if (!cur) G.globalAlpha *= 0.7;
    drawSkullIcon(x + 23, y + 23, key, sk.color, 1, 13); G.restore(); bag_gold(key, x + 1.5, y + 1.5, 43);
    if (cur && p.specialCd > 0) { const h = Math.round(43 * clamp01(p.specialCd / tune.sp_free_cd) / 1.5) * 1.5; G.fillStyle = 'rgba(8,6,12,0.72)'; G.fillRect(x + 1.5, y + 44.5 - h, 43, h); }
    if (!cur && g.skulls.length > 1) artKeycap(x + 44, y + 42, ui_key('KeyL', 'L'), 255, 'right');
  }
  const cur = SK(g.skulls[g.skullIdx]); let lx = 136;
  artText(cur.name, 'bold 13px ' + SANS, PAL.TEXT, lx, 485, 255, 'left'); lx += artTextW(cur.name, 'bold 13px ' + SANS) + 10;
  lx += artKeycap(lx, 485, ui_key('KeyU', 'U')) + 6;
  artText(cur.sp_name + (p.specialCd > 0 ? '  ' + p.specialCd.toFixed(1) : ''), 'bold 13px ' + SANS, p.specialCd > 0 ? PAL.MUTED : [212, 200, 184], lx, 485, 255, 'left');
  const labelEnd = Math.max(250 + 34, lx + artTextW(cur.sp_name + '  0.0', 'bold 13px ' + SANS));
  // the boss
  const boss = g.enemies.find(e => e.boss_name || e.guardian);
  if (boss) {
    if (s.bossRef !== boss) { s.bossRef = boss; s.bossGhost = boss.hp; s.bossLast = boss.hp; s.bossT = 0; }
    if (boss.hp < s.bossLast) s.bossT = tune.pr_ghost_delay;
    s.bossLast = boss.hp;
    if ((s.bossT -= s.dt) <= 0) s.bossGhost = Math.max(boss.hp, s.bossGhost - boss.max_hp * tune.pr_ghost_rate * 0.5 * s.dt);
    const nm = boss.boss_name || boss.guardian, nw = artTextW(nm, '17px ' + SERIF), x1 = typeof hv_rowsLeft === 'function' ? hv_rowsLeft(p) - 10 : 920, bw = Math.min(360, x1 - (labelEnd + 24)), bcx = Math.max(Math.min(490, x1 - bw / 2), labelEnd + 24 + Math.max(bw, nw) / 2), bx = ui_h(bcx - bw / 2);
    artText(nm, '17px ' + SERIF, [240, 224, 200], bcx, 487, 255, 'center', 1);
    uc_waxBar(bx, 508, bw, 10.5, boss.hp / boss.max_hp, s.bossGhost / boss.max_hp, boss.bp_seal > 0 ? [206, 150, 62] : [184, 42, 48], { rim: [134, 88, 66], cap: [214, 160, 90] }, t, true);
    if (boss.boss_name) uc_bossSeals(boss, bx, bw, 513); // where she will seal herself; cracked once she has answered
  }
  emit('drawHud', g);
  uc_toast(g);
}
{
  const GP = Game.prototype, hud0 = GP.drawHud;
  GP.drawHud = function () { return UI.ready ? ui_in(() => ui_drawHud(this)) : hud0.call(this); };
  for (const k of ['drawPause', 'drawBonfireMenu', 'drawVictory', 'drawPrompt']) { const f = GP[k]; GP[k] = function (...a) { return ui_in(() => f.apply(this, a)); }; }
  const band0 = GP.band;
  GP.band = function (y, h, a, col = [0, 0, 0]) {
    if (!UI.ready) return band0.call(this, y, h, a, col);
    G.fillStyle = rgba(col, 255 * a); for (const k of [1, 0.86, 0.72]) { const q = Math.round(h * k / 6) * 6; G.globalAlpha = 0.5; G.fillRect(0, y - q / 2, 960, q); } G.globalAlpha = 1;
  };
  Floaters.prototype.draw = (draw0 => function (cam) {
    if (!UI.ready) return draw0.call(this, cam);
    for (const f of this.items) {
      const age = f.total - f.life, sc = !f.pop ? 1 : age < 0.06 ? 0.7 + 15 * age : 1 + 0.6 * Math.max(0, 1 - (age - 0.06) / 0.14), font = 'bold ' + Math.round(f.size * sc) + 'px ' + SANS;
      const hw = artTextW(f.text, font) / 2 + 6;
      ui_text(f.text, font, f.color, Math.max(hw, Math.min(960 - hw, f.x - cam)), Math.max(12, f.y), 255 * Math.min(1, f.life * 3), 'center', 0, 2);
    }
  })(Floaters.prototype.draw);
}

// ================================================================ cards, banners, wipes
/** A dark band behind words, its ends stepping away. */
function ui_ribbon(x0, x1, y, h, a) {
  x0 = ui_h(x0); x1 = ui_h(x1); y = ui_h(y); h = ui_h(h); G.fillStyle = `rgba(9,6,14,${0.72 * a})`; ui_cell(x0, y, x1 - x0, h);
  for (let i = 0; i < 6; i++) { G.fillStyle = `rgba(9,6,14,${0.72 * a * (0.8 - i * 0.13)})`; ui_cell(x0 - (i + 1) * 6, y, 6, h); ui_cell(x1 + i * 6, y, 6, h); }
}
bs_drawCard = function (card, t, dur, intro, box) {
  if (!UI.ready) return ui_was.bs_drawCard(card, t, dur, intro, box);
  if (run && ['victory', 'ending', 'runEnd'].includes(run.mode)) return;
  const a = Math.min(1, t / 0.4, (dur - t) / 0.6); if (a <= 0) return;
  const x0 = box ? box.x0 : 0, x1 = box ? box.x1 : 960, cx = (x0 + x1) / 2, bw = x1 - x0, cy = 250, rise = Math.round((1 - easeOut(clamp01(t / 0.5))) * 5) * 2;
  ui_ribbon(x0 + 20, x1 - 20, cy - 66, intro ? 176 : 128, a);
  const f = [50, 30].find(z => artTextW(card[0].toUpperCase(), `bold ${z}px ` + SERIF) < bw - 30) || 30;
  ui_text(card[0].toUpperCase(), `bold ${f}px ` + SERIF, null, cx, cy - 16 + rise, 255 * a, 'center', 0, 2, ['rgb(255,240,206)', 'rgb(240,206,140)', 'rgb(204,146,84)']);
  artDivider(cx, cy + 22, Math.min(600, bw - 80) * easeOut(clamp01(t / 0.9)) + 24, [214, 164, 92], 255 * a);
  const fit = s => artTextW(s, '17px ' + SERIF) < bw - 30 ? '17px ' + SERIF : '12px ' + SERIF;
  artText(card[1], fit(card[1]), [208, 196, 212], cx, cy + 46, 255 * a * clamp01((t - 0.35) / 0.4));
  if (intro) { const q = `"${intro}"`; artText(q, fit(q), [255, 196, 140], cx, cy + 86, 255 * a * clamp01((t - 0.6) / 0.35)); }
};
st_drawSub = function (s) {
  if (!UI.ready) return ui_was.st_drawSub(s);
  const f = tune.st_sub_fade, a = 255 * clamp01(Math.min(s.t / (f * 0.5), (s.dur - s.t) / f)); if (a <= 1) return;
  let font = '18px ' + SERIF, w = artTextW(s.text, font); if (w > 860) w = artTextW(s.text, font = '12px ' + SERIF);
  const y = UC.sub; ui_ribbon(480 - w / 2 - 18, 480 + w / 2 + 18, y - (s.who ? 34 : 18), s.who ? 52 : 36, a / 255);
  if (s.who) artText(s.who, 'bold 13px ' + SANS, [226, 176, 112], 480, y - 22, a, 'center', 1);
  artText(s.text, font, s.col, 480, y, a);
};
artSmokyWords = function (s, size, col, x, y, k, time, glowCol) {
  if (!UI.ready) return ui_was.artSmokyWords(s, size, col, x, y, k, time, glowCol);
  const kk = Math.ceil(clamp01(k * 1.6) * 5) / 5, hi = lerpCol(col, [255, 230, 200], 0.45), lo = scaleCol(col, 0.6);
  ui_text(s, `bold ${size}px ` + SERIF, null, x, y, 255 * kk, 'center', 0, 2, [rgb(hi), rgb(col), rgb(col), rgb(lo)]);
};
artAshWipe = function (t, phase, time) {
  if (!UI.ready) return ui_was.artAshWipe(t, phase, time);
  const e = lerp(-200, 1160, easeInOut(clamp01(t))), out = phase === 'out', S = 6;
  for (let y = 0; y < 540; y += S) {
    const x = Math.round((e + (y - 270) * 0.28 + (hh(Math.floor(y / 18) + 11) - 0.5) * 56 + (hh(y) - 0.5) * 24) / S) * S;
    G.fillStyle = 'rgb(9,7,12)'; if (out) G.fillRect(-10, y, x + 10, S); else G.fillRect(x, y, 970 - x, S);
    G.fillStyle = 'rgb(122,40,18)'; G.fillRect(out ? x - S : x, y, S, S); G.fillStyle = 'rgb(255,140,52)'; G.fillRect(out ? x : x - S / 2, y, S / 2, S);
    const d = Math.round((10 + hh(y * 13) * 80) / 3) * 3, q = hh(y * 3); G.fillStyle = q < 0.35 ? 'rgb(255,176,84)' : 'rgb(120,112,130)'; G.fillRect(out ? x + d : x - d, y - Math.round(d * 0.13) * 3, 3, 3);
  }
};
for (const k of ['rm_plaque', 'rm_speech', 'ob_card']) { const f = ui_was[k]; self[k] = function (...a) { return ui_in(() => f.apply(null, a)); }; }

// ================================================================ the title
const UI_LOGO = ['rgb(255,246,220)', 'rgb(246,224,176)', 'rgb(236,186,116)', 'rgb(220,124,62)', 'rgb(168,62,34)'];
let ui_logoC = null;
/** ASHEN CRYPT in blackletter: bone cooling to ember, a dark edge, and two rings of ember light that breathe. */
function ui_logo() {
  if (ui_logoC) return ui_logoC;
  const p = { s: 'Ashen Crypt', F: UI_FONTS.jac, k: 1 }, w = ui_width(p, 1) + 1, L0 = ui_line(p, 1, 'rgb(0,0,0)', 0), pad = 8, W0 = w + pad * 2, H0 = 24 + pad * 2;
  const grow = (n, fill, dst) => { const S = makeLayer(W0, H0); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (Math.abs(i) + Math.abs(j) <= n + (n > 1 ? 1 : 0)) S.drawImage(L0.cv, pad - 3 + i, pad + j); S.globalCompositeOperation = 'source-in'; S.fillStyle = fill; S.fillRect(0, 0, W0, H0); dst.drawImage(S.canvas, 0, 0); };
  const mk = rings => { const D = makeLayer(W0, H0); for (const [n, f] of rings) grow(n, f, D); grow(1, 'rgb(26,8,14)', D); D.drawImage(ui_line(p, 1, 'rgb(1,1,1)', 0, UI_LOGO).cv, pad - 3, pad); return D.canvas; };
  return (ui_logoC = [mk([[2, 'rgb(150,40,24)']]), mk([[3, 'rgb(92,22,24)'], [2, 'rgb(196,60,26)']])]);
}
artTitleOverlay = function (t, controlsLine, metaLine, ly) {
  if (!UI.ready) return ui_was.artTitleOverlay(t, controlsLine, metaLine, ly);
  const [a, b] = ui_logo(), k = 6, lg = Math.sin(t * 1.6) > 0.2 ? b : a;
  ui_put(lg, 480 - lg.width * k / 2, 44, lg.width * k, lg.height * k);
  artText("A Skeleton's Descent", 'bold 20px ' + SERIF, [232, 206, 176], 480, 244, 255, 'center', 1);
  if (metaLine) { const w = artTextW(metaLine, 'bold 13px ' + SANS); ui_ribbon(480 - w / 2 - 10, 480 + w / 2 + 10, 273, 22, 0.9); artText(metaLine, 'bold 13px ' + SANS, [222, 200, 190], 480, 284, 255); }
  const f = 'bold 20px ' + SANS, on = Math.floor(t * 1.6) % 4 !== 3, a0 = on ? 255 : 130, w1 = artTextW('Press', f), w2 = artTextW('to descend', f), kw = Math.max(18, artTextW('ENTER', 'bold 12px ' + SANS) + 10);
  let x = 480 - (w1 + w2 + kw + 20) / 2;
  artText('Press', f, PAL.TEXT, x, 318, a0, 'left'); x += w1 + 10; artKeycap(x, 318, 'ENTER', a0); x += kw + 10; artText('to descend', f, PAL.TEXT, x, 318, a0, 'left');
  rect([8, 6, 12], 0, 488, 960, 52, 0, 0, 190); rect([74, 48, 52], 0, 486.5, 960, 1.5);
  artControls(controlsLine, 480, 514, 255);
};
st_title = function (t, controlsLine, metaLine) {
  const I = ['title-sky', 'title-mountains', 'title-graveyard', 'title-objects', 'title-ground', 'title-church', 'campfire'].map(ui_img);
  if (!UI.ready || I.some(i => !i)) return ui_was.st_title(t, controlsLine, metaLine);
  const [sky, mon, grave, obj, gnd, church, fire] = I, s = 2, dr = (im, x, y) => ui_put(im, x, y, im.width * s, im.height * s);
  const piece = (x, w, dx, foot) => ui_put(obj, dx, foot - 192 * s, w * s, 192 * s, x, 0, w, 192); // everything in objects.png stands on row 192
  G.fillStyle = 'rgb(14,10,20)'; G.fillRect(0, 0, 960, 540);
  dr(sky, -40, -26);
  for (let x = -Math.round(t * 1.5) % 384; x < 960; x += 384) dr(mon, x, 224);
  for (let x = -Math.round(t * 4) % 768; x < 960; x += 768) dr(grave, x, 296);
  const F = 474;
  dr(church, 648, F - church.height * s + 6);
  piece(780, 212, -96, F); piece(528, 68, 214, F); // the great tree, the hooded statue
  piece(56, 34, 330, F); piece(368, 80, 846, F + 4); piece(476, 40, 128, F + 4);
  for (let x = 0; x < 960; x += 128) dr(gnd, x, F - 22);
  const hero = PX_DEF.hero.wanderer || PX_DEF.hero.default;
  if (hero && px_ready(hero)) { const d = PX_DEF.chars[hero]; px_draw(hero, 'idle', px_frame(d.anims.idle, t, false), 668, F + 2, -1); }
  ui_put(fire, 572, F - 58, 64, 64, Math.floor(t * 9) % 4 * 32, 0, 32, 32);
  for (let i = 0; i < 34; i++) { // embers, square like everything else
    const p = _artMod(t * (0.05 + 0.05 * hh(i)) + hh(i * 3), 1), from = i % 3 ? 604 : 960 * hh(i * 11), x = from + Math.sin(t * (0.5 + hh(i * 5)) + i) * (6 + p * 60) - p * 80 * (hh(i * 7) - 0.2), y = F - 30 - p * 440;
    G.fillStyle = p < 0.35 ? 'rgb(255,196,104)' : p < 0.7 ? 'rgb(232,104,42)' : 'rgb(140,40,30)'; const q = i % 5 ? 2 : 4; G.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, q, q);
  }
  ui_in(() => artTitleOverlay(t, controlsLine, metaLine));
  return true;
};

// ================================================================ switching over
/** The boon's three gifts shown by their icons, in the slots the coloured dots stood in. */
function ui_boonIcons(opts, t) {
  opts.forEach((o, i) => {
    const y = 233 + i * 60, d = RELICS[o.ref] || WEAPONS[o.ref]; ui_slot(249, y - 15, 30, d ? scaleCol(d.color, 0.8) : ART_UI.iron, true);
    if (o.kind === 'purse') artSoulIcon(264, y + 3, 1, t); else ui_icon(o.ref || 'w_' + o.kind, 264, y);
  });
}
/** Functions of ashen-crypt-run.html's inline script and late wrappers: put in UI mode once they all exist. */
function ui_late() {
  if (typeof scenes === 'undefined') return;
  for (const k of Object.keys(MODES)) { const f = MODES[k].draw; if (f && !f.__ui) {
    MODES[k].draw = function (g) {
      UI.limit = k === 'peddler' ? 654 : k === 'v6boon' ? 726 : 0;
      try { ui_in(() => { f.call(this, g); if (k === 'v6boon' && UI.ready && g.v6boon) ui_boonIcons(g.v6boon.opts, g.time); }); } finally { UI.limit = 0; }
    };
    MODES[k].draw.__ui = true;
  } }
  for (const k of ['drawSettings', 'drawControls', 'drawModePick']) { if (k === 'drawModePick' && !drawModePick.__ui) drawModePick = uc_modePick; const f = self[k]; if (typeof f === 'function' && !f.__ui) { self[k] = function (...a) { return ui_in(() => f.apply(null, a)); }; self[k].__ui = true; } }
  const T = scenes.title.draw; if (!T.__ui) { scenes.title.draw = function (h) { return ui_in(() => T.call(this, h)); }; scenes.title.draw.__ui = true; }
  if (typeof meta_drawAfter === 'function' && !meta_drawAfter.__ui) { const f = meta_drawAfter; meta_drawAfter = function (g) { return ui_in(() => f(g)); }; meta_drawAfter.__ui = true; }
}
Promise.all(Object.values(UI_FONTS).map(F => { F.g = new Map(); return new FontFace(F.fam, `url("assets/px/fonts/${F.file}")`).load().then(f => document.fonts.add(f)); })).then(() => {
  UI_FONTS.jac.has = UI_FONTS.pix.has = c => !'←→↑↓›'.includes(c);
  ui_late(); UI.ready = true;
  _artTextWs.clear(); if (typeof _pfTexts !== 'undefined') _pfTexts.clear(); if (typeof AN_ICONS !== 'undefined') AN_ICONS.clear(); for (const k in ST_ICON) delete ST_ICON[k];
}, () => { /* no fonts: the old interface stays */ });

// THE CRYPT'S OWN INTERFACE (last part of this file). Drawing only: no rng(), no change of any run state. What it adds or replaces:
//   * one message column under the room map (ui_msg): banner, hint card and boss words never cover each other or the fight
//   * life bars that burn down like a candle; a boss's marks are wax seals that crack when she answers
//   * candles standing on every menu panel (snuffed on the run-end screen)
//   * the pause, bonfire and victory screens, with nothing smaller than the reading size where there is room
Object.assign(CONFIG, {
  ui_msg_y: { value: 74, min: 60, max: 200, step: 2 },        // view y where the message column starts
  ui_msg_ease: { value: 0.25, min: 0.05, max: 1, step: 0.05 }, // share of the way a message slides per frame when the column shifts
});
const UC = { hint: 0, sub: 0, READ: 'bold 13px ' + SANS };
/** Seconds for flames in menus (the run's own clock stands still on the pause screen). */
const uc_t = () => performance.now() / 1000;

// ================================================================ the message column
const uc_toastOn = g => g.toastT > 0 && (!g.st_open || g.st_open.done) && g.mode === 'play' && scene === 'play';
/** A banner is a title and, after a dash, its explanation. */
function uc_split(s) { const i = s.indexOf(' — '); return i > 0 && s.length > 30 ? [s.slice(0, i), s.slice(i + 3)] : [s, '']; }
/** Middle y of each message this frame. Called once, before anything in the column is drawn. */
function uc_layout(g) {
  const tr = g.room && g.room.kind === 'trial' && g.room.rm_trial && !g.room.rm_trial.done; // the trial's own bar comes first
  let y = tr ? Math.max(104, tune.ui_msg_y) : g.dev ? Math.max(82, tune.ui_msg_y) : tune.ui_msg_y;
  if (g.room && g.room.doors) y = Math.max(y, dg_map(g).bottom + 32);                  // under the map and the floor's name
  UC.toast = y + 14; if (uc_toastOn(g)) y += uc_split(g.toastText)[1] ? 58 : 40;
  // making room is instant (nothing may overlap, not even for a frame); closing a gap slides
  const go = (k, v) => { UC[k] = UC[k] - v > 1 && UC[k] - v < 120 ? UC[k] + (v - UC[k]) * tune.ui_msg_ease : v; };
  go('hint', y + 20); if (typeof OB === 'object' && (OB.cur || OB.out)) y += 42;
  go('sub', y + 34);
}
function uc_toast(g) {
  if (!uc_toastOn(g)) return;
  const a = Math.min(1, g.toastT * 2), rise = Math.round((1 - Math.min(1, (2.2 - g.toastT) * 4)) * 4) * 2, y = UC.toast + rise;
  let [s, d] = uc_split(g.toastText); if (s === s.toUpperCase()) s = s[0] + s.slice(1).toLowerCase();
  let f = 'bold 26px ' + SERIF; if (artTextW(s, f) > 880) f = 'bold 16px ' + SERIF;
  const df = d && artTextW(d, UC.READ) > 900 ? '12px ' + SANS : UC.READ, w = Math.max(artTextW(s, f), d ? artTextW(d, df) : 0);
  ui_ribbon(480 - w / 2 - 14, 480 + w / 2 + 14, y - 15, d ? 50 : 32, 0.85 * a);
  ui_text(s, f, [248, 232, 200], 480, y, 255 * a, 'center', 0, 2);
  if (d) ui_text(d, df, [214, 196, 190], 480, y + 22, 255 * a, 'center', 0, 1);
}

// ================================================================ lives that burn
UI_MAPS.seal = ['..1111..', '.133431.', '13444331', '14315341', '13443331', '13333321', '.132221.', '..1111..'];
UI_MAPS.sealb = ['..11.11.', '.133.131', '1343.131', '143.1341', '133.1331', '1331.121', '.131.11.', '..1.....'];
const UC_SEAL = [null, UI.ink, [96, 16, 26], [158, 26, 34], [214, 62, 54], [255, 170, 140]], UC_SEAL0 = [null, UI.ink, [40, 26, 34], [66, 40, 48], [92, 60, 66], [120, 86, 88]];
/** A life bar that is a candle lying on its side: melted wax and a flame where the life ends, smoke when it is out. */
function uc_waxBar(x, y, w, h, ratio, ghost, col, o, t, big) {
  artBar(x, y, w, h, ratio, ghost, col, o);
  const ex = ui_h(x + Math.max(4.5, w * clamp01(ratio))), low = ratio < 0.3, k = 1.5;
  if (ratio <= 0) { for (let i = 0; i < 3; i++) { const p = (t * 0.6 + i / 3) % 1; rect([150, 140, 160], x + Math.round(Math.sin(t * 2 + i * 2)) * k, y - 4 - Math.round(p * 8) * k, k, k, 0, 0, 170 * (1 - p)); } return; }
  G.fillStyle = 'rgb(255,226,176)'; ui_cell(ex - 3, y, 3, h); G.fillStyle = 'rgb(255,168,96)'; ui_cell(ex - 4.5, y + 1.5, 1.5, h - 3);   // wax running soft at the wick
  G.fillStyle = 'rgb(60,34,30)'; ui_cell(ex - 2.5, y - 3, 1.5, 3);
  if (low && !big && Math.floor(t * 9) % 7 === 0) return;                                                                                    // nearly out: the flame misses a beat
  const f = ui_map(UI_MAPS['fl' + Math.floor(t * 9) % 3], UI_WAX, 'fl' + Math.floor(t * 9) % 3), s = big ? 2 : low ? 1 : 1.5;
  ui_put(f, ex - 1.75 - 2.5 * s, y - 1.5 - 5 * s, 5 * s, 5 * s);
}
function uc_bossSeals(boss, bx, bw, y) {
  if (typeof bp_marks !== 'function') return;
  bp_marks(boss).forEach((m, i) => { const done = i < (boss.bp_n || 0); ui_sign(done ? 'sealb' : 'seal', done ? UC_SEAL0 : UC_SEAL, ui_h(bx + bw * m), y, 1.5 * (done ? 1 : 1.34)); });
}

// ================================================================ candles on the panels
const UC_DRIP = ['4444444444444', '3444344434443', '.33..3..33.3.', '.3...3...3...', '.....3.......'];
{
  const panel0 = artPanel;
  artPanel = function (x, y, w, h, accent, a = 255) {
    panel0(x, y, w, h, accent, a); UC.box = { cx: x + w / 2, w };
    if (!UI.ready || !UI.m || w < 400 || a < 40) return;
    const t = uc_t(), lit = !(typeof run !== 'undefined' && run && run.mode === 'runEnd'), ga = G.globalAlpha, d = ui_map(UC_DRIP, lit ? UI_WAX : UI_WAX0, 'drip');
    G.globalAlpha = ga * a / 255;
    for (const s of [0, 1]) {
      const at = v => ui_h(s ? x + w - v : x + v);
      ui_put(d, at(29) - 9.75, y - 1.5, 19.5, 7.5);
      for (const [v, dy] of [[20, 0], [29, -3], [38, 1.5]]) meta_drawCandle(at(v), y + 1.5 + dy, lit, t, v + s * 7, 1, lit ? -1 : (t + v) % 2.4);
    }
    G.globalAlpha = ga;
  };
}

/** A centred line wider than the panel it stands on falls back to small print instead of running over the frame. */
artText = (old => function (s, font, c, x, y, a, align = 'center', ...more) {
  const b = UC.box; if (b && align === 'center' && Math.abs(x - b.cx) < 1 && /^13px/.test(font) && artTextW(s, font) > b.w - 24) font = font.replace('13px', '12px');
  return old(s, font, c, x, y, a, align, ...more);
})(artText);

// ================================================================ words with keys in them
/** "[4] buy   [F] leave": brackets become keycaps carrying the key or button the player really has. */
function uc_keyLine(s, font, c, x, y, a, align) {
  const pad = typeof padLast !== 'undefined' && padLast, bits = s.split(/(\[[^\]]+\])/).filter(q => q !== '');
  const lab = k => k === 'F' ? ui_key('KeyF', 'F') : pad && k === '5' ? null : k, W0 = q => { const m = /^\[(.+)\]$/.exec(q); return m ? Math.max(18, artTextW(lab(m[1]) || m[1], 'bold 12px ' + SANS) + 10) : artTextW(q.trim(), font); };
  const gap = q => /^\[/.test(q) ? 7 : 16; let w = 0; bits.forEach((q, i) => { w += W0(q) + (i < bits.length - 1 ? gap(q) : 0); });
  let X = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
  for (const q of bits) { const m = /^\[(.+)\]$/.exec(q); if (m) artKeycap(X, y, lab(m[1]) || m[1], a); else ui_text(q.trim(), font, c, X, y, a, 'left', 0, 1); X += W0(q) + gap(q); }
}
{
  const tc0 = textC;
  textC = function (s, font, c, x, y, a, align = 'center') {
    if (UI.ready && UI.m && typeof s === 'string' && /\[[^\]]+\]/.test(s)) return uc_keyLine(s, font, c, x, y, a === undefined ? 255 : a, align);
    return tc0(s, font, c, x, y, a, align);
  };
  // The first letter of a prompt is the default key of "use": show the key that is bound now.
  const pr0 = Game.prototype.drawPrompt;
  Game.prototype.drawPrompt = function (text, x, y) {
    if (!UI.ready || !/^F\s/.test(text)) return pr0.call(this, text, x, y);
    ui_in(() => {
      const f = '15px ' + SANS, key = ui_key('KeyF', 'F'), rest = text.replace(/^F\s+/, ''), kw = Math.max(18, artTextW(key, 'bold 12px ' + SANS) + 10);
      let ls = [rest]; // a long offer stands on two lines instead of hanging out of the screen
      if (artTextW(rest, f) > 560) { const m = rest.lastIndexOf('  ', rest.length * 0.75); const i = m > 0 ? m : rest.indexOf(' ', rest.length / 2); if (i > 0) ls = [rest.slice(0, i).trim(), rest.slice(i).replace(/^\s*·\s*/, '').trim()]; }
      const tw = Math.max(...ls.map(l => artTextW(l, f))), w = tw + kw + 30, h = 12 + ls.length * 17, x0 = Math.max(8, Math.min(952 - w, x - w / 2)), t = y + 14 - h;
      rect(UI.ink, x0, t, w, h, 0, 14, 225); rect(ART_UI.iron, x0, t, w, h, 1, 14, 220); artKeycap(x0 + 11, t + h / 2, key);
      ls.forEach((l, i) => ui_text(l, f, i ? [190, 176, 190] : PAL.TEXT, x0 + 19 + kw, t + 6 + 8.5 + i * 17, 255, 'left', 0, 1));
    });
  };
}
/** The line of controls: in reading size, on as many centred rows as it needs. */
artControls = (old => function (s, cx, y, a = 255) {
  if (!UI.ready) return old(s, cx, y, a);
  const f = UC.READ, items = s.trim().split(/\s{2,}/).map(q => { const i = q.indexOf(' '), k = q.slice(0, i), l = q.slice(i + 1); return [k, l, Math.max(18, artTextW(k, 'bold 12px ' + SANS) + 10) + 5 + artTextW(l, f)]; });
  const gap = 14, sum = r => r.reduce((v, q) => v + q[2], 0) + gap * (r.length - 1), rows = sum(items) <= 930 ? [items] : [items.slice(0, Math.ceil(items.length / 2)), items.slice(Math.ceil(items.length / 2))];
  rows.forEach((r, j) => { let x = cx - sum(r) / 2; const yy = y + (j - (rows.length - 1) / 2) * 23; for (const [k, l, w] of r) { const kw = artKeycap(x, yy, k, a); ui_text(l, f, [190, 178, 194], x + kw + 5, yy, a, 'left', 0, 1); x += w + gap; } });
})(artControls);

// ================================================================ screens
/** Lines of s no wider than w. */
function uc_wrap(s, f, w) { const out = ['']; for (const q of String(s).split(/\s+/)) { const t = out[out.length - 1] ? out[out.length - 1] + ' ' + q : q; if (artTextW(t, f) > w && out[out.length - 1]) out.push(q); else out[out.length - 1] = t; } return out; }
const uc_head = (s, x, y) => artText(s, UC.READ, [190, 160, 130], x, y, 255, 'left', 3);
function uc_enter(lab, y, a) { const pad = typeof padLast !== 'undefined' && padLast, k = pad ? 'A' : 'ENTER', f = 'bold 15px ' + SANS, kw = Math.max(18, artTextW(k, 'bold 12px ' + SANS) + 10), x = 480 - (kw + 8 + artTextW(lab, f)) / 2; artKeycap(x, y, k, a); ui_text(lab, f, PAL.TEXT, x + kw + 8, y, a, 'left', 0, 1); }

/** Pause: the skulls, the charms, what is in the hands, the reactions found, and the keys. */
function uc_pause(g, controls) {
  g.overlay(185); const y0 = 34, h = 384, B = [170, 140, 120], R1 = UC.READ, S = '12px ' + SANS;
  artPanel(232, y0, 496, h, B); artPanel(12, y0, 210, h, B); artPanel(738, y0, 210, h, B);
  artText('PAUSED', 'bold 30px ' + SERIF, PAL.TEXT, 480, y0 + 34, 255); artDivider(480, y0 + 56, 320, B);
  artText(df_name(), R1, PAL.MUTED, 712, y0 + 34, 255, 'right');
  uc_head('SKULLS', 256, y0 + 80);
  g.skulls.forEach((key, i) => {
    const s = SK(key), y = y0 + 105 + i * 117, em = EMPOWER[key], on = i === g.skullIdx;
    ui_slot(258, y - 12, 34, on ? PAL.GOLD : ART_UI.iron, on); drawSkullIcon(275, y + 5, key, s.color, 1, 11);
    artText(s.name, 'bold 15px ' + SANS, on ? PAL.GOLD : PAL.TEXT, 304, y - 6, 255, 'left');
    artText(on ? 'worn' : 'carried', S, PAL.MUTED, 304, y + 11, 255, 'left');
    const cell = (code, name, c, x, yy, f = S) => { const kw = artKeycap(x, yy, ui_key(code, '?')) + 5; artText(name, f, c, x + kw, yy, 255, 'left'); }, sk = s.skills || [];
    ['KeyU', 'KeyI', 'KeyO', 'Skill4'].forEach((code, k) => { // two by two; a skill still waiting is dim and says how long
      const d = k ? sk[k - 1] : { name: s.sp_name }; if (!d) return; const cd = ((g.player._cds || {})[key] || [])[k] || 0;
      cell(code, d.name + (cd > 0 ? '  ' + Math.ceil(cd) : ''), cd > 0 ? PAL.MUTED : [236, 224, 206], k & 1 ? 370 : 258, y + 33 + (k >> 1) * 19);
    });
    const last = sk[sk.length - 1]; // the newest skill in a few words
    if (last && last.desc) uc_wrap((sk.length > 1 ? ui_key('Skill4', 'R') + ': ' : '') + last.desc, S, 230).slice(0, sk.length > 1 ? 1 : 2).forEach((l, k) => artText(l, S, [196, 182, 196], 258, y + (sk.length > 1 ? 67 : 49) + k * 12, 255, 'left'));
    if (em) { cell('KeyR', em.name, [240, 160, 96], 258, y + 83, R1); artText(em.desc, S, [196, 182, 196], 258, y + 98, 255, 'left'); }
  });
  if (g.skulls.length < 2) { const y = y0 + 234; ui_slot(258, y - 12, 34, ART_UI.iron); ui_sign('skull', [null, [15, 12, 20], null, [40, 34, 50], [40, 34, 50], [40, 34, 50]], 275, y + 5, 1.5); artText('No second skull yet', 'bold 15px ' + SANS, PAL.MUTED, 304, y - 6, 255, 'left'); artText('fallen foes sometimes leave one', S, PAL.MUTED, 304, y + 11, 255, 'left'); }
  uc_head('BONE CHARMS', 492, y0 + 80);
  const charms = (g.charms || []).filter(id => CHARMS[id]); let cy = y0 + 108;
  if (!charms.length) uc_wrap('None yet. Elites and reliquaries carry them.', R1, 210).forEach((l, i) => artText(l, R1, PAL.MUTED, 492, cy + i * 16, 255, 'left'));
  charms.slice(0, 4).forEach(id => { const d = CHARMS[id]; ui_slot(494, cy - 12, 32, scaleCol(d.color || PAL.GOLD, 0.7), true); if (!ui_icon(id, 510, cy + 4)) d.draw && d.draw(510, cy + 4, 0.9, g.time); artText(d.name, R1, PAL.TEXT, 536, cy - 4, 255, 'left');
    const ls = uc_wrap(d.desc, S, 172); ls.forEach((l, i) => artText(l, S, [196, 182, 196], 536, cy + 12 + i * 12, 255, 'left')); cy += Math.max(48, 24 + ls.length * 12 + 10); });
  if (g.rm && g.rm.curses.length) { uc_head('CURSES', 492, cy + 4); g.rm.curses.forEach((c, i) => { artText(RM_CURSES[c].short, R1, [235, 110, 130], 492, cy + 24 + i * 30, 255, 'left'); artText(RM_CURSES[c].desc(), S, [196, 182, 196], 492, cy + 38 + i * 30, 255, 'left'); }); }
  const items = [['ESC', 'resume'], ['O', 'settings'], ['T', 'to title'], ['Q', g.quitAsk ? 'again: give up' : 'give up']], kw = k => Math.max(18, artTextW(k, 'bold 12px ' + SANS) + 10);
  const pads = typeof padLast !== 'undefined' && padLast ? [['B', 'resume'], ['VIEW', 'settings'], ['LB', 'to title'], ['Y', g.quitAsk ? 'again: give up' : 'give up']] : items, tot = pads.reduce((v, [k, l]) => v + kw(k) + 6 + artTextW(l, R1), 0) + 18 * (pads.length - 1); let x = 480 - tot / 2;
  artDivider(480, y0 + h - 50, 440, B, 160);
  for (const [k, l] of pads) { x += artKeycap(x, y0 + h - 34, k) + 6; artText(l, R1, k === 'Q' || k === 'Y' ? [235, 130, 110] : PAL.TEXT, x, y0 + h - 34, 255, 'left'); x += artTextW(l, R1) + 18; }
  if (g.quitAsk) artText(g.meta_roomsCleared > 0 ? 'The game ends here. You keep the Embers it earned.' : 'Nothing burned yet, so nothing is earned.', S, [196, 150, 140], 480, y0 + h - 15);
  rect([8, 6, 12], 0, 430, 960, 60, 0, 0, 225); rect([74, 48, 52], 0, 430, 960, 1.5); rect([74, 48, 52], 0, 488.5, 960, 1.5);
  const L = c => padLabelFor(c) || '?';
  artControls(pads === items ? controls || controlsLine() : [['KeyA', 'move'], ['Space', 'jump'], ['KeyS', 'crouch'], ['KeyJ', 'attack'], ['KeyK', 'dodge'], ['KeyL', 'swap'], ['KeyU', 'skill 1'], ['KeyI', 'skill 2'], ['KeyO', 'skill 3'], ['Skill4', 'skill 4'], ['KeyR', 'empower'], ['KeyE', 'heal'], ['KeyF', 'use']].map(([c, n]) => `${L(c)} ${n}`).join('   '), 480, 460);
  uc_centre(hv_ok(g) ? `Hold ${ui_key('KeyJ', 'Z')}, then let go: one heavy blow` : `Hold ${ui_key('KeyJ', 'Z')} after a swing to charge your weapon`, 506);
}
const uc_centre = (s, y) => { const w = artTextW(s, UC.READ); ui_ribbon(480 - w / 2 - 10, 480 + w / 2 + 10, y - 11, 22, 1); artText(s, UC.READ, [214, 190, 160], 480, y); };

/** Bonfire: three choices, each with what it is now and what one step makes it (bonfire.js); one price for all. */
function uc_bonfire(g) {
  g.overlay(150); const pw = 500, ph = 306, px = 230, py = 104, cost = g.levelCost(), can = g.souls >= cost, R1 = UC.READ, B = 'bold 20px ' + SANS;
  artPanel(px, py, pw, ph, PAL.EMBER);
  const fi = ui_img('campfire'); if (fi) ui_put(fi, 448, py - 50, 64, 64, Math.floor(uc_t() * 9) % 4 * 32, 0, 32, 32);
  artText('BONFIRE', 'bold 30px ' + SERIF, [255, 206, 150], 480, py + 38, 255); artDivider(480, py + 60, 300, [200, 120, 70]);
  artText(can ? `Pick one for ${cost} souls` : `One step costs ${cost} souls`, R1, can ? PAL.GOLD : [236, 120, 104], px + 26, py + 86, 255, 'left');
  const sv = String(g.souls); artText(sv, B, PAL.GOLD, px + pw - 26, py + 86, 255, 'right'); artSoulIcon(px + pw - 26 - artTextW(sv, B) - 14, py + 88, 0.8, uc_t());
  bf_rows(g).forEach(([name, now, next], i) => {
    const y = py + 122 + i * 40; rect(can ? [70, 44, 34] : [34, 28, 40], px + 22, y - 17, pw - 44, 34, 0, 6, 255); if (can) rect([150, 84, 44], px + 22, y - 17, pw - 44, 34, 1, 6, 255);
    artKeycap(px + 34, y, menuKeyLabel(i), can ? 255 : 150); artText(name, '20px ' + SANS, can ? PAL.TEXT : PAL.MUTED, px + 66, y, 255, 'left');
    artText(`${now} now`, R1, can ? [236, 214, 190] : PAL.MUTED, px + 334, y, 255, 'right'); artText('→', R1, PAL.MUTED, px + 354, y, 255); artText(`${next} next`, R1, can ? PAL.GOLD : PAL.MUTED, px + pw - 34, y, 255, 'right');
  });
  artText('You are whole again. So are the dead.', R1, [190, 170, 180], 480, py + ph - 56);
  uc_keyLine('[F] Leave', 'bold 15px ' + SANS, PAL.TEXT, 480, py + ph - 28, 255, 'center');
}
function uc_victory(g) {
  UC.box = null; const v = g.victoryT; g.overlay(Math.min(190, v * 150)); g.band(250, 270, Math.min(0.75, v * 0.5));
  if (v > 0.8) artSmokyWords('THE CRYPT FALLS SILENT', 46, PAL.GOLD, 480, 196, clamp01(v - 0.8), g.time, [255, 170, 60]);
  if (v > 1.5) { const k = clamp01((v - 1.5) / 0.6); artDivider(480, 238, 420, [200, 160, 90], 220 * k); artText(`${df_name()}   ·   Run ${g.lap}  in  ${end_fmtTime(g.end_time)}${g.end_newBest ? ', the quickest yet' : ''}   ·   Level  ${g.level() + 1}   ·   Deaths  ${g.deaths}`, '20px ' + SANS, PAL.TEXT, 480, 274, 255 * k); }
  if (v > 2) uc_enter(`to run ${g.lap + 1}`, 470, 255 * clamp01((v - 2) * 2) * (Math.floor(g.time * 1.6) % 4 === 3 ? 0.6 : 1));
}
{
  const GP = Game.prototype, was = { p: GP.drawPause, b: GP.drawBonfireMenu, v: GP.drawVictory };
  GP.drawPause = function (c) { if (!UI.ready) return was.p.call(this, c); ui_in(() => { uc_pause(this, c); if (typeof hv_sides === 'function') hv_sides(this, 34, 384); }); };
  GP.drawBonfireMenu = function () { return UI.ready ? ui_in(() => uc_bonfire(this)) : was.b.call(this); };
  GP.drawVictory = function () { return UI.ready ? ui_in(() => uc_victory(this)) : was.v.call(this); };
}
/** The title's mode row, in reading size (ashen-crypt-run.html's drawModePick, taken over once it exists). */
function uc_modePick() {
  const [lab, note] = lp_label(), y = 348, w = Math.max(268, artTextW(lab, 'bold 15px ' + SANS) + 110), c = devMode ? PAL.EMBER : PAL.GOLD, b = Math.round(Math.sin(titleT * 3)) * 2;
  rect([10, 7, 14], 480 - w / 2, y - 15, w, 30, 0, 8, 215); rect(c, 480 - w / 2, y - 15, w, 30, 1.2, 8, 200);
  artText(lab, 'bold 15px ' + SANS, c, 480, y, 255);
  for (const d of [-1, 1]) artKeycap(480 + d * (w / 2 - 20 + b), y, padLast ? (d < 0 ? 'L' : 'R') : d < 0 ? '←' : '→', 255, 'center');
  if (note) artText(note, UC.READ, [226, 190, 170], 480, y + 25);
  df_drawRow(396);
}
