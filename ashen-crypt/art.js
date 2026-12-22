// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-11-18
'use strict';
// Port of rougelike/art.py: pure drawing, no game state. Draws through gfx.js primitives on G.
// All coordinates are screen coordinates (camera already subtracted) except drawBackground (takes cam).

/** Python-style modulo (result has the sign of b). */
function _artMod(a, b) { return ((a % b) + b) % b; }

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------
/** Bone line with knobbed ends. */
function _bone(p1, p2, color, w = 3) {
  line(color, p1, p2, w);
  const kr = Math.max(1, Math.floor(w / 2) + 1);
  circle(color, Math.trunc(p1[0]), Math.trunc(p1[1]), kr);
  circle(color, Math.trunc(p2[0]), Math.trunc(p2[1]), kr);
}

/** Layered flickering flame (outer ember, mid gold, inner white). */
function _flame(base, w, h, time, seed = 0, scale = 1.0) {
  const bx = base[0], by = base[1];
  const layers = [[PAL.EMBER, 1.0], [PAL.GOLD, 0.62], [[255, 245, 220], 0.3]];
  for (let li = 0; li < layers.length; li++) {
    const col = layers[li][0], k = layers[li][1];
    const fw = w * k * scale;
    const fh = h * k * scale * (0.85 + 0.15 * Math.sin(time * 13 + seed + li));
    const sway = Math.sin(time * 7.3 + seed * 1.7 + li) * fw * 0.35;
    poly(col, [
      [bx - fw / 2, by],
      [bx - fw * 0.42, by - fh * 0.45],
      [bx + sway * 0.5 - fw * 0.15, by - fh * 0.8],
      [bx + sway, by - fh],
      [bx + sway * 0.5 + fw * 0.2, by - fh * 0.7],
      [bx + fw * 0.45, by - fh * 0.4],
      [bx + fw / 2, by],
    ]);
  }
}

// ---------------------------------------------------------------------------
// Background
// ---------------------------------------------------------------------------
// Each floor re-dresses the same crypt: palette, pillar silhouettes, arches, motes, floor bricks.
// 0 The Ossuary (cold violet, bone niches) · 1 Kiln Depths (brick, glowing kiln cracks, warm haze)
// 2 Choir of Ash (blue-grey, falling ash, broken organ pipes). Deeper floors cycle and darken.
const ART_THEMES = [
  { key: 'ossuary', top: [12, 10, 24], bot: [36, 28, 54], far: [28, 24, 44], farCap: [38, 33, 58], mid: [18, 15, 30], midCap: [29, 25, 44],
    ambient: [96, 86, 142], shaft: [176, 164, 255], haze: [34, 22, 64], fog: [118, 104, 176], mote: 'dust',
    ground: [52, 45, 62], groundDark: [34, 30, 44], edge: [100, 90, 122], brick: [48, 20], warm: [255, 186, 136] },
  { key: 'kiln', top: [20, 8, 8], bot: [70, 28, 18], far: [50, 23, 18], farCap: [66, 31, 22], mid: [30, 13, 11], midCap: [46, 21, 15],
    ambient: [140, 88, 72], shaft: [255, 140, 70], haze: [120, 40, 10], fog: [176, 92, 52], mote: 'ember',
    ground: [70, 42, 36], groundDark: [42, 23, 21], edge: [130, 76, 54], brick: [34, 14], warm: [255, 166, 96] },
  { key: 'choir', top: [9, 12, 18], bot: [38, 45, 58], far: [31, 36, 48], farCap: [44, 50, 65], mid: [18, 21, 29], midCap: [30, 34, 45],
    ambient: [92, 104, 132], shaft: [196, 218, 255], haze: [34, 46, 70], fog: [150, 160, 182], mote: 'ash',
    ground: [58, 60, 68], groundDark: [37, 39, 47], edge: [118, 124, 140], brick: [64, 24], warm: [255, 196, 146] },
];
/** The theme drawBackground last used; drawSolid and the light pass read it. */
let _artTheme = ART_THEMES[0], _artDeep = 0, _artTime = 0;
function artTheme(depth) { return ART_THEMES[(Math.max(1, depth | 0) - 1) % ART_THEMES.length]; }

const _artGradCache = new Map();
function _gradient(depth) {
  const th = artTheme(depth), deep = Math.min(3, Math.floor((Math.max(1, depth) - 1) / ART_THEMES.length));
  const key = th.key + deep;
  let g = _artGradCache.get(key);
  if (!g) {
    const top = lerpCol(th.top, [16, 6, 10], deep * 0.25), bot = lerpCol(th.bot, [50, 18, 22], deep * 0.25);
    const ctx = makeLayer(W, H);
    for (let y = 0; y < H; y++) {
      const k = y / (H - 1);
      ctx.fillStyle = rgb(lerpCol(top, bot, k ** 1.3));
      ctx.fillRect(0, y, W, 1);
    }
    // a soft pale wash high up, where the arches let the light in
    const gr = ctx.createRadialGradient(W / 2, -40, 10, W / 2, -40, W * 0.7);
    gr.addColorStop(0, rgba(th.shaft, 26)); gr.addColorStop(1, rgba(th.shaft, 0));
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    g = ctx.canvas;
    _artGradCache.set(key, g);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Device-resolution copies of the background's big 1x images. Measured (software canvas, 2560x1440,
// drawBackground ~27 ms): upscaling the 960x540 gradient cost ~10 ms and the two floor-haze glows
// ~12 ms, while all arch and pillar geometry together cost ~1-3 ms (and was slower when cached as
// sprites, so it stays live). Each image is resampled once into a canvas at G's device scale, with the
// same transform and smoothing the live draw would use, then copied 1:1 at whole device pixels.
// Not thread-safe (canvas main thread only).
// ---------------------------------------------------------------------------
const _artHi = new Map();   // key -> { cv, ox, oy }; a handful of entries, oldest dropped past _ART_HI_MAX
const _ART_HI_MAX = 6;
let _artHiScratch = null;

/**
 * Like G.drawImage(img, x, y, w, h) (optionally with composite op), but from a cached copy resampled
 * at G's current scale. Only image rows [r0, r1) (view px, image-local) are kept. m = G.getTransform().
 * Example: _artHiBlit('grad' + key, _gradient(d), 0, 0, W, H, 0, H, m, 'source-over');
 */
function _artHiBlit(key, img, x, y, w, h, r0, r1, m, op) {
  // the copy is placed at the nearest whole device pixel (exact when k*x, k*y are whole, as for the
  // gradient and the static haze; the moving kiln glow shifts by under half a device pixel)
  const k = Math.hypot(m.a, m.b);
  const ck = key + '|' + k + '|' + r0 + '|' + r1 + '|' + G.imageSmoothingEnabled;
  let e = _artHi.get(ck);
  if (!e) {
    if (_artHi.size >= _ART_HI_MAX) _artHi.delete(_artHi.keys().next().value);
    // device rows/cols covered by the kept part, relative to the image's origin
    const X0 = 0, X1 = Math.ceil(k * w), Y0 = Math.floor(k * r0), Y1 = Math.ceil(k * r1);
    const L = makeLayer(X1 - X0, Y1 - Y0);
    L.imageSmoothingEnabled = G.imageSmoothingEnabled;
    if ('imageSmoothingQuality' in G) L.imageSmoothingQuality = G.imageSmoothingQuality;
    L.setTransform(k, 0, 0, k, -X0, -Y0);
    L.drawImage(img, 0, 0, w, h);
    e = { cv: L.canvas, ox: X0, oy: Y0 };
    _artHi.set(ck, e);
  }
  G.setTransform(1, 0, 0, 1, 0, 0);
  const prev = G.globalCompositeOperation; G.globalCompositeOperation = op;
  G.drawImage(e.cv, Math.round(k * x + m.e) + e.ox, Math.round(k * y + m.f) + e.oy);
  G.globalCompositeOperation = prev;
  G.setTransform(m);
}

/** glowAdd() for the big background glows, via _artHiBlit (falls back to glowAdd). m = G.getTransform(). */
function _artGlowHi(x, y, radius, color, strength, m) {
  // same sprite and placement as gfx.js glowAdd
  const r = Math.max(4, Math.floor(Math.trunc(radius) / 4) * 4);
  const s = Math.max(1, Math.min(10, Math.round(strength * 10)));
  const gk = r + '|' + color.join(',') + '|' + s;
  let cv = typeof _glowCache !== 'undefined' ? _glowCache.get(gk) : null;
  if (!cv && typeof _glowCache !== 'undefined') {   // let glowAdd build it, off-screen
    if (!_artHiScratch) _artHiScratch = makeLayer(1, 1);
    const old = setTarget(_artHiScratch);
    try { glowAdd(-1e5, -1e5, radius, color, strength); } finally { setTarget(old); }
    cv = _glowCache.get(gk);
  }
  if (!cv || cv.width !== r * 2) { glowAdd(x, y, radius, color, strength); return; }
  const gx = Math.trunc(x) - r, gy = Math.trunc(y) - r;
  // keep only the rows that can be on screen (40 px slack for screen shake)
  const r0 = Math.max(0, Math.min(2 * r, -40 - gy)), r1 = Math.max(r0, Math.min(2 * r, H + 40 - gy));
  if (r1 <= r0) return;
  _artHiBlit('glow' + gk, cv, gx, gy, 2 * r, 2 * r, r0, r1, m, 'lighter');
}

/** Small arched wall niche stacked with skulls (Ossuary pillars). */
function _artBoneNiche(x, y, w, col, boneCol) {
  const nw = Math.max(10, w * 0.62), nh = nw * 1.25, nx = x + (w - nw) / 2;
  rect(col, nx, y, nw, nh);
  ellipse(col, nx, y - nw / 2, nw, nw);
  const r = Math.max(2, nw / 7);
  for (let row = 0; row < 2; row++) {
    const yy = y + nh - r * 1.4 - row * r * 2.3;
    for (let i = 0; i < 3 - row; i++) {
      const sx = nx + nw / 2 + (i - (2 - row) / 2) * r * 2.3;
      circle(boneCol, sx, yy, r);
      circle(col, sx - r * 0.38, yy, Math.max(1, r * 0.32));
      circle(col, sx + r * 0.38, yy, Math.max(1, r * 0.32));
    }
  }
  line(boneCol, [nx + 2, y + nh - 2], [nx + nw - 2, y + nh - 3], 2);
}

/** A cluster of organ pipes, some snapped off (Choir of Ash far layer). */
function _artPipes(x, w, i, seed, color, capCol, topY, time) {
  const n = 3 + Math.floor(hh(i * 5 + seed) * 3), cw = w * 1.9, pw = cw / n;
  for (let j = 0; j < n; j++) {
    const px = x - (cw - w) / 2 + j * pw, mid = 1 - Math.abs(j - (n - 1) / 2) / n;
    const top = topY + 40 + (1 - mid) * 150 + hh(i * 17 + j * 3 + seed) * 70;
    const broken = hh(i * 23 + j * 7 + seed) < 0.32;
    const bw = pw - 3;
    if (broken) {
      const cut = 8 + hh(i * 3 + j) * 18;
      poly(color, [[px, H], [px, top + cut], [px + bw * 0.45, top + cut * 0.3], [px + bw * 0.7, top + cut * 0.8], [px + bw, top], [px + bw, H]]);
    } else {
      rect(color, px, top, bw, H - top);
      rect(capCol, px - 1, top, bw + 2, 4);
    }
    // mouth: the slit near the pipe foot
    const my = H - 120 - hh(i * 29 + j) * 60;
    poly(capCol, [[px + 2, my], [px + bw - 2, my], [px + bw / 2, my - bw * 0.6]]);
    rect(scaleCol(color, 0.6), px + 3, my + 1, bw - 6, 5);
    line(capCol, [px + bw - 2, top + 6], [px + bw - 2, H], 1);
  }
}

function _pillarLayer(cam, factor, spacing, width, color, capCol, topY, seed, th, near, time) {
  const off = _artMod(cam * factor, spacing);
  const n = Math.floor(W / spacing) + 2;
  const baseI = Math.floor(cam * factor / spacing);
  for (let k = 0; k < n; k++) {
    const x = k * spacing - off;
    const i = baseI + k;
    const w = Math.trunc(width * (0.8 + 0.4 * hh(i * 7 + seed)));
    if (th.key === 'choir' && !near) { _artPipes(x, w, i, seed, color, capCol, topY, time); continue; }
    const broken = hh(i * 13 + seed) < 0.18;
    let y0 = topY;
    if (broken) {      // broken pillar
      y0 = topY + Math.trunc(120 + 140 * hh(i * 3 + seed));
      rect(color, x, y0, w, H - y0);
      poly(color, [[x, y0], [x + w * 0.4, y0 - 14], [x + w * 0.7, y0 - 5], [x + w, y0 - 18], [x + w, y0]]);
    } else {
      rect(color, x, topY, w, H - topY);
      if (th.key === 'choir') {          // gothic: thin cap and a pointed blind arch
        rect(capCol, x - 4, topY + 34, w + 8, 6);
        const ax = x + w / 2, ay = topY + 120;
        G.beginPath(); G.moveTo(x + 6, ay + 70); G.lineTo(x + 6, ay + 10); G.quadraticCurveTo(x + 6, ay - 18, ax, ay - 30);
        G.quadraticCurveTo(x + w - 6, ay - 18, x + w - 6, ay + 10); G.lineTo(x + w - 6, ay + 70);
        G.strokeStyle = rgb(capCol); G.lineWidth = 1.5; G.stroke();
      } else {
        rect(capCol, x - 6, topY + 30, w + 12, 10);
        rect(capCol, x - 3, topY + 40, w + 6, 6);
      }
      if (th.key !== 'kiln') {
        for (let gx = 1; gx < 3; gx++) {   // flutes
          const xx = x + Math.floor(w * gx / 3);
          line(capCol, [xx, topY + 50], [xx, H], 1);
        }
      }
    }
    if (th.key === 'ossuary' && near && !broken) {
      // bone niches carved into the nearer pillars
      const nc = scaleCol(color, 0.55), bc = scaleCol(capCol, 1.35);
      _artBoneNiche(x, 120 + hh(i * 31) * 40, w, nc, bc);
      if (hh(i * 37) < 0.6) _artBoneNiche(x, 290 + hh(i * 41) * 40, w, nc, bc);
    } else if (th.key === 'kiln') {
      // brick courses, staggered joints
      G.beginPath();
      const bh = near ? 14 : 11;
      for (let yy = y0 + 48, row = 0; yy < H; yy += bh, row++) {
        G.moveTo(x, yy); G.lineTo(x + w, yy);
        for (let bx = x + (row % 2 ? w / 4 : w / 2); bx < x + w - 2; bx += w / 2) { G.moveTo(bx, yy); G.lineTo(bx, yy + bh); }
      }
      G.strokeStyle = rgb(capCol); G.lineWidth = 1; G.stroke();
      // a glowing kiln crack running down the brick
      if (hh(i * 19 + seed) < 0.6) {
        const cy0 = Math.max(y0 + 60, 90 + hh(i * 43) * 160), pulse = 0.6 + 0.4 * Math.sin(time * 1.7 + i * 2.3);
        const pts = [];
        for (let s = 0; s < 7; s++) pts.push([x + w * (0.3 + 0.4 * hh(i * 53 + s * 11)), cy0 + s * 18 + hh(i + s) * 8]);
        const hot = lerpCol([120, 34, 10], [255, 140, 50], pulse * (near ? 1 : 0.6));
        lines(scaleCol(hot, 0.5), false, pts, near ? 4 : 3);
        lines(hot, false, pts, near ? 2 : 1);
        glowAdd(pts[3][0], pts[3][1], near ? 46 : 30, scaleCol([120, 40, 10], pulse), 0.8);
      }
    }
  }
}

/** Distant ceiling arches, dressed per floor. */
function _arches(cam, factor, spacing, color, y, th) {
  const off = _artMod(cam * factor, spacing);
  for (let k = 0; k < Math.floor(W / spacing) + 2; k++) {
    const x = k * spacing - off;
    if (th.key === 'choir') {   // pointed gothic arch
      const l = x - spacing / 2, r = x + spacing / 2, base = y + spacing * 0.45, apex = y - 10;
      G.beginPath(); G.moveTo(l, base); G.quadraticCurveTo(l + 8, apex + 40, x, apex); G.quadraticCurveTo(r - 8, apex + 40, r, base);
      G.strokeStyle = rgb(color); G.lineWidth = 6; G.stroke();
      G.lineWidth = 2; G.beginPath(); G.moveTo(l + 14, base); G.quadraticCurveTo(l + 20, apex + 52, x, apex + 16); G.quadraticCurveTo(r - 20, apex + 52, r - 14, base); G.stroke();
    } else if (th.key === 'kiln') {  // squat brick vault with voussoirs
      arc(color, x - Math.floor(spacing / 2), y + 10, spacing, spacing * 0.7, 0, Math.PI, 12);
      const cx = x, cy = y + 10 + spacing * 0.35, rx = spacing / 2, ry = spacing * 0.35;
      G.beginPath();
      for (let a = 0.12; a < Math.PI; a += 0.2) {
        G.moveTo(cx + Math.cos(a) * (rx - 12), cy - Math.sin(a) * (ry - 12)); G.lineTo(cx + Math.cos(a) * rx, cy - Math.sin(a) * ry);
      }
      G.strokeStyle = rgb(scaleCol(color, 0.6)); G.lineWidth = 2; G.stroke();
    } else {                        // round arch with an inner rib
      arc(color, x - Math.floor(spacing / 2), y, spacing, spacing * 0.9, 0, Math.PI, 6);
      arc(color, x - Math.floor(spacing / 2) + 12, y + 12, spacing - 24, spacing * 0.9 - 24, 0, Math.PI, 2);
    }
  }
}

/** Light shafts falling through the far arches, screen-space quads [x0top, x1top, x0bot, x1bot, strength]. */
function artShafts(cam, time) {
  const spacing = 260, factor = 0.12, off = _artMod(cam * factor, spacing), baseI = Math.floor(cam * factor / spacing);
  const out = [];
  for (let k = 0; k < Math.floor(W / spacing) + 3; k++) {
    const i = baseI + k;
    if (hh(i * 41 + 7) > 0.55) continue;
    const x = k * spacing - off + spacing / 2 - 60, wT = 30 + 26 * hh(i * 3 + 1), slant = 110 + 60 * hh(i * 9);
    const a = (0.65 + 0.35 * Math.sin(time * 0.35 + i * 1.9)) * (0.6 + 0.4 * hh(i * 5));
    out.push([x, x + wT, x + slant - wT * 0.4, x + slant + wT * 2.2, a]);
  }
  return out;
}

/** Gradient, arches, pillar layers, haze, chains, motes. cam = world x of camera. */
const _artChainCache = new Map();
/** A hanging chain of ln px as a cached sprite (links drawn once). */
function _artChain(col, ln) {
  const key = col.join(',') + '|' + ln; let c = _artChainCache.get(key);
  if (!c) {
    const L = makeLayer(7 * SPRITE_K, (ln + 12) * SPRITE_K), old = setTarget(L);
    L.setTransform(SPRITE_K, 0, 0, SPRITE_K, 0, 0); // drawn at sprite resolution so it stays crisp when scaled
    try { for (let yy = 0; yy < ln; yy += 8) ellipse(col, 1, yy + 1, 5, 9, 1); } finally { setTarget(old); }
    c = L.canvas; c._w = 7; c._h = ln + 12; _artChainCache.set(key, c); // drawn at 1x size
    if (_artChainCache.size > 120) _artChainCache.clear();
  }
  return c;
}
// ===========================================================================
// Environments v0.6 (V4): five parallax layers per floor, each cached once per floor.
//   far 0.2  : sky + distant crypt + the floor's landmark (opaque tile, ART_TW wide, wraps)
//   mid 0.45 : architecture and prop kits, kept above the play band (alpha tile)
//   near 0.75: dark pillar sprites           gameplay 1.0: solids, torches, props (game.js)
//   fg 1.2   : bottom/top silhouettes, artForeground() from the drawFront hook (rooms.js)
// Tiles are built at the device scale of G and copied 1:1 (no per-frame gradients or shadowBlur).
// Background emissives queue lights (_artBgLights) that artLightBegin() seeds into the light pass.
// ===========================================================================
const ART_ENV = {
  ossuary: { far: [20, 16, 42], mid: [43, 35, 80], near: [28, 22, 54], top: [90, 76, 140], face: [47, 39, 82], emit: [255, 179, 71] },
  kiln: { far: [23, 10, 8], mid: [58, 23, 18], near: [34, 14, 11], top: [122, 58, 36], face: [59, 26, 18], emit: [255, 106, 26] },
  choir: { far: [14, 20, 32], mid: [37, 50, 74], near: [22, 30, 46], top: [92, 110, 142], face: [44, 56, 80], emit: [159, 196, 255] },
};
const ART_TW = 1600, ART_BAND = 340;   // tile width; the mid layer fades toward the far colour below ART_BAND
const ART_BONE_D = [126, 110, 88], ART_CRIMSON = [122, 22, 34], ART_CRIMSON_D = [74, 12, 22], ART_GOLD_D = [138, 94, 30];
let _artEnvKey = '', _artEnv = null;
const _artBgLights = [];

/** The bible palette of theme th, darkened on deeper loops. */
function _artEnvCols(th, deep) {
  const e = ART_ENV[th.key] || ART_ENV.ossuary, dk = 1 - (deep || 0) * 0.12, o = {};
  for (const k in e) o[k] = k === 'emit' ? e[k] : scaleCol(e[k], dk);
  return o;
}
/** Fill the path built by fn with col (alpha a 0..255, optional). */
function _artPath(col, a, fn, evenodd) {
  G.beginPath(); fn(G); G.fillStyle = a === undefined ? rgb(col) : rgba(col, a); G.fill(evenodd ? 'evenodd' : 'nonzero');
}
/** Arch outline from (x, ys) over the apex to (x + w, ys); pointed = gothic lancet. */
function _artArchTo(g, x, w, ys, pointed) {
  if (pointed) { const rise = w * 0.85; g.moveTo(x, ys); g.quadraticCurveTo(x, ys - rise * 0.55, x + w / 2, ys - rise); g.quadraticCurveTo(x + w, ys - rise * 0.55, x + w, ys); }
  else { g.moveTo(x, ys); g.arc(x + w / 2, ys, w / 2, Math.PI, 0); }
}
/** Arcade across the tile: pillars every sp (width pw) from yTop down, spandrels over bays springing at ys. */
function _artArcade(col, yTop, ys, sp, pw, pointed, capCol) {
  for (let x = 0; x < ART_TW + sp; x += sp) {
    const bx = x + pw / 2, bw = sp - pw;
    _artPath(col, undefined, g => { g.rect(bx - 1, yTop, bw + 2, ys - yTop); _artArchTo(g, bx, bw, ys, pointed); g.closePath(); }, true);
    rect(col, x - pw / 2, yTop, pw, H - yTop);
    if (capCol) { rect(capCol, x - pw / 2 - 6, ys - 9, pw + 12, 6); rect(capCol, x - pw / 2 - 2, ys - 3, pw + 4, 3); }
  }
}
/** Additive baked glow (cache-build only). */
function _artBake(x, y, r, col, a) {
  G.save(); G.globalCompositeOperation = 'lighter'; G.globalAlpha = a;
  G.drawImage(_artLightSprite(col), x - r, y - r, r * 2, r * 2); G.restore();
}
function _artMiniSkull(x, y, r, col, hole) {
  circle(col, x, y, r); rect(col, x - r * 0.55, y + r * 0.45, r * 1.1, r * 0.7);
  const e = Math.max(0.7, r * 0.27);
  circle(hole, x - r * 0.38, y + r * 0.08, e); circle(hole, x + r * 0.38, y + r * 0.08, e);
}
function _artCandle(x, by, h, wax, flame) {
  rect(wax, x - 2, by - h, 4, h); rect(scaleCol(wax, 0.72), x + 1, by - h, 1, h);
  poly(flame, [[x - 2, by - h - 1], [x, by - h - 8], [x + 2, by - h - 1]]); circle([255, 236, 196], x, by - h - 2, 1);
}
/** Candle cluster of n on a ledge at by; adds its light. */
function _artCandles(x, by, n, seed, c, lights) {
  const wax = lerpCol([200, 186, 160], c.mid, 0.35);
  for (let i = 0; i < n; i++) _artCandle(x + (i - (n - 1) / 2) * 6 + hh(seed + i) * 2, by, 5 + Math.trunc(hh(seed * 3 + i) * 13), wax, c.emit);
  _artBake(x, by - 12, 30, c.emit, 0.55);
  if (lights) lights.push([x, by - 14, 120, c.emit, 0.45]);
}
/** Brick joints over what is already drawn in (x, y, w, h). */
function _artBricks(x, y, w, h, bw, bh, col, a, lw = 1) {
  G.save(); G.globalCompositeOperation = 'source-atop'; G.beginPath();
  for (let yy = y, row = 0; yy < y + h; yy += bh, row++) {
    G.moveTo(x, yy); G.lineTo(x + w, yy);
    for (let bx = x + (row % 2) * bw / 2; bx < x + w; bx += bw) { G.moveTo(bx, yy); G.lineTo(bx, yy + bh); }
  }
  G.strokeStyle = rgba(col, a); G.lineWidth = lw; G.stroke(); G.restore();
}
/** Hooded statue standing on by, h tall. */
function _artStatue(cx, by, h, col, shade, rim) {
  const w = h * 0.36, hw = h * 0.12;
  poly(col, [[cx - w / 2, by], [cx - w * 0.33, by - h * 0.55], [cx - hw, by - h * 0.8], [cx, by - h], [cx + hw, by - h * 0.8], [cx + w * 0.33, by - h * 0.55], [cx + w / 2, by]]);
  poly(shade, [[cx + w * 0.06, by], [cx + w * 0.1, by - h * 0.55], [cx + hw * 0.4, by - h * 0.8], [cx, by - h], [cx + hw, by - h * 0.8], [cx + w * 0.33, by - h * 0.55], [cx + w / 2, by]]);
  ellipse(scaleCol(shade, 0.55), cx - hw * 0.6, by - h * 0.88, hw * 1.2, hw * 1.1);
  for (const f of [-0.3, -0.1, 0.14, 0.32]) line(shade, [cx + w * f * 0.5, by - h * 0.5], [cx + w * f, by - 2], 1.5);
  ellipse(col, cx - hw * 0.8, by - h * 0.63, hw * 1.6, hw * 0.8);
  if (rim) { line(rim, [cx - w / 2, by], [cx - w * 0.33, by - h * 0.55], 1.5); line(rim, [cx - w * 0.33, by - h * 0.55], [cx - hw, by - h * 0.8], 1.5); line(rim, [cx - hw, by - h * 0.8], [cx, by - h], 1.5); }
}
function _artBanner(x, y, w, h, col, shade, sigil) {
  rect([40, 34, 40], x - w / 2 - 6, y - 3, w + 12, 4);
  poly(col, [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x + w / 4, y + h - 14], [x, y + h + 2], [x - w / 4, y + h - 12], [x - w / 2, y + h]]);
  poly(shade, [[x + w * 0.18, y], [x + w / 2, y], [x + w / 2, y + h], [x + w / 4, y + h - 14], [x + w * 0.18, y + h - 6]]);
  line(sigil, [x - w / 2 + 3, y + 7], [x + w / 2 - 3, y + 7], 1); line(sigil, [x - w / 2 + 3, y + h - 22], [x + w / 2 - 3, y + h - 22], 1);
  rect(sigil, x - 1.5, y + h * 0.24, 3, h * 0.42); rect(sigil, x - 9, y + h * 0.34, 18, 3);
}
function _artGear(cx, cy, r, teeth, col, hole) {
  G.save(); G.translate(cx, cy); G.fillStyle = rgb(col);
  for (let i = 0; i < teeth; i++) { G.rotate(Math.PI * 2 / teeth); G.fillRect(-r * 0.08, -r - r * 0.13, r * 0.16, r * 0.22); }
  G.restore();
  circle(col, cx, cy, r, Math.max(4, r * 0.15));
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.2; line(col, [cx, cy], [cx + Math.cos(a) * r * 0.93, cy + Math.sin(a) * r * 0.93], Math.max(3, r * 0.09)); }
  circle(col, cx, cy, r * 0.22); circle(hole, cx, cy, r * 0.09);
}
function _artChainAt(x, y, ln, col) { const ch = _artChain(col, ln); G.drawImage(ch, x - 3, y, ch._w, ch._h); }
function _artLancetWin(x, ytop, w, h, frame, glass, mull) {
  const ys = ytop + w * 0.85;
  _artPath(frame, undefined, g => { _artArchTo(g, x - 7, w + 14, ys + 6, true); g.lineTo(x + w + 7, ytop + h + 6); g.lineTo(x - 7, ytop + h + 6); g.closePath(); });
  const gr = G.createLinearGradient(0, ytop, 0, ytop + h); gr.addColorStop(0, rgb(glass[0])); gr.addColorStop(1, rgb(glass[1]));
  G.beginPath(); _artArchTo(G, x, w, ys, true); G.lineTo(x + w, ytop + h); G.lineTo(x, ytop + h); G.closePath(); G.fillStyle = gr; G.fill();
  line(mull, [x + w / 2, ytop + w * 0.3], [x + w / 2, ytop + h], 3);
  for (let yy = ys + 40; yy < ytop + h - 10; yy += 50) line(mull, [x, yy], [x + w, yy], 2);
  circle(mull, x + w / 2, ytop + w * 0.5, w * 0.17, 2);
  for (const s of [-1, 1]) { G.beginPath(); _artArchTo(G, x + w / 2 + (s < 0 ? -w / 2 + 4 : 0), w / 2 - 4, ys + 26, true); G.strokeStyle = rgb(mull); G.lineWidth = 2; G.stroke(); }
}
function _artRose(cx, cy, r, frame, gin, gout, mull) {
  circle(frame, cx, cy, r + 14);
  const gr = G.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, rgb(gin)); gr.addColorStop(1, rgb(gout));
  G.beginPath(); G.arc(cx, cy, r, 0, Math.PI * 2); G.fillStyle = gr; G.fill();
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, b = a + Math.PI / 12;
    line(mull, [cx + Math.cos(a) * r * 0.26, cy + Math.sin(a) * r * 0.26], [cx + Math.cos(a) * r, cy + Math.sin(a) * r], 3);
    circle(mull, cx + Math.cos(b) * r * 0.66, cy + Math.sin(b) * r * 0.66, r * 0.16, 2);
  }
  circle(mull, cx, cy, r * 0.26, 3); circle(mull, cx, cy, r * 0.45, 2); circle(mull, cx, cy, r, 5);
}
/** Mid-layer fade toward the far colour inside and below the play band (bible: band contrast <= 15 V). */
function _artBandCalm(F, y0, a1) {
  G.save(); G.globalCompositeOperation = 'source-atop';
  const gr = G.createLinearGradient(0, y0, 0, 470); gr.addColorStop(0, rgba(F, 0)); gr.addColorStop(1, rgba(F, a1));
  G.fillStyle = gr; G.fillRect(0, y0, ART_TW, H - y0); G.restore();
}

// ---------------------------------------------------------------- far layer (0.2)
function _artBuildFar(th, c, depth, lights, falls) {
  G.drawImage(_gradient(depth), 0, 0, ART_TW, H);
  const F = c.far, M = c.mid;
  if (th.key === 'ossuary') {
    const r1 = lerpCol(F, M, 0.3), r1d = lerpCol(r1, F, 0.45);
    _artArcade(r1, 150, 300, 100, 16, false, r1d);                    // the distant crypt rank
    for (let x = 50; x < ART_TW; x += 100) for (let j = 0; j < 9; j++) _artMiniSkull(x - 28 + (j % 5) * 14 + (j > 4 ? 7 : 0), 380 - (j > 4 ? 11 : 0), 4, lerpCol(r1, ART_BONE_D, 0.22), r1d);
    const r2 = F, rib = lerpCol(F, M, 0.4);
    _artArcade(r2, 0, 210, 200, 40, false, rib);
    for (let x = 0; x <= ART_TW; x += 200) { line(rib, [x - 14, 210], [x - 14, H], 1); line(lerpCol(F, [0, 0, 0], 0.3), [x + 12, 210], [x + 12, H], 3); }
    for (let x = 100; x < ART_TW; x += 200) { G.beginPath(); G.arc(x, 210, 72, Math.PI, 0); G.strokeStyle = rgb(rib); G.lineWidth = 2; G.stroke(); }
    // landmark: the giant statue alcove
    const ax = 800, fr = lerpCol(F, M, 0.45), voidC = lerpCol(F, [0, 0, 0], 0.4);
    _artPath(fr, undefined, g => { _artArchTo(g, ax - 170, 340, 300, true); g.lineTo(ax + 170, H); g.lineTo(ax - 170, H); g.closePath(); });
    _artPath(voidC, undefined, g => { _artArchTo(g, ax - 130, 260, 290, true); g.lineTo(ax + 130, H); g.lineTo(ax - 130, H); g.closePath(); });
    G.beginPath(); _artArchTo(G, ax - 130, 260, 290, true); G.strokeStyle = rgb(lerpCol(M, c.emit, 0.18)); G.lineWidth = 2; G.stroke();
    for (const s of [-1, 1]) rect(fr, ax + s * 150 - 14, 290, 28, H);
    _artBake(ax, 300, 190, c.emit, 0.16);
    rect(lerpCol(F, M, 0.7), ax - 80, 384, 160, 100); rect(lerpCol(M, c.top, 0.25), ax - 86, 378, 172, 7);
    circle(lerpCol(F, c.emit, 0.42), ax, 160, 46, 3); _artBake(ax, 160, 90, c.emit, 0.3);
    _artStatue(ax, 378, 250, lerpCol(F, M, 0.95), lerpCol(F, M, 0.45), lerpCol(M, c.emit, 0.35));
    _artCandle(ax - 6, 230, 10, [200, 186, 160], c.emit); _artBake(ax - 6, 226, 26, c.emit, 0.6);
    _artCandles(ax - 58, 378, 4, 11, c, lights); _artCandles(ax + 58, 378, 4, 23, c, lights);
    lights.push([ax, 190, 210, c.emit, 0.3]);
  } else if (th.key === 'kiln') {
    const r1 = lerpCol(F, M, 0.3), slot = lerpCol(r1, c.emit, 0.4);
    for (let x = 0; x < ART_TW; x += 80) {                            // the distant foundry skyline
      const top = 110 + Math.trunc(hh(x * 0.37 + 3) * 170);
      rect(r1, x, top, 81, H - top);
      if (hh(x * 0.11 + 9) < 0.35) rect(r1, x + 22, top - 80, 24, 81);
      if (hh(x * 0.13 + 1) < 0.5) { rect(slot, x + 30, top + 36, 16, 7); _artBake(x + 38, top + 40, 22, [255, 110, 40], 0.35); }
    }
    _artBricks(0, 0, ART_TW, H, 40, 14, lerpCol(r1, F, 0.6), 200);
    for (const [fx, fw, fy] of [[300, 46, 140], [1330, 64, 120]]) {   // lava falls (amendment: background only, no stripe)
      rect([120, 34, 12], fx - fw / 2 - 7, fy, fw + 14, H - fy);
      const gr = G.createLinearGradient(0, fy, 0, H);
      gr.addColorStop(0, rgb([255, 172, 78])); gr.addColorStop(0.45, rgb([246, 112, 34])); gr.addColorStop(1, rgb([196, 60, 18]));
      G.fillStyle = gr; G.fillRect(fx - fw / 2, fy, fw, H - fy);
      rect([255, 214, 150], fx - fw * 0.12, fy, fw * 0.24, H - fy, 0, 0, 150);
      _artBake(fx, fy + 140, fw * 3.2, [255, 110, 40], 0.6); _artBake(fx, 430, fw * 4, [255, 90, 30], 0.55);
      rect([44, 24, 20], fx - fw / 2 - 14, fy - 16, fw + 28, 18); rect([70, 40, 30], fx - fw / 2 - 14, fy - 16, fw + 28, 3);
      falls.push([fx, fw, fy]); lights.push([fx, 330, 230, [255, 110, 40], 0.5]);
    }
    const rib = lerpCol(F, M, 0.4);
    _artArcade(F, 0, 160, 400, 64, false, rib);
    for (let x = 0; x <= ART_TW; x += 400) { _artBricks(x - 32, 0, 64, H, 32, 12, lerpCol(F, M, 0.3), 255); rect([30, 18, 16], x - 34, 250, 68, 6); rect([30, 18, 16], x - 34, 380, 68, 6); }
    // landmark: the kiln wheel
    const wx = 820, wy = 240, wc = lerpCol(F, M, 0.8);
    for (const s of [-1, 1]) poly(lerpCol(F, M, 0.55), [[wx - 10, wy], [wx + 10, wy], [wx + s * 100 + 16, H], [wx + s * 100 - 16, H]]);
    _artGear(wx, wy, 150, 28, wc, F);
    G.beginPath(); G.arc(wx, wy, 152, 0.12 * Math.PI, 0.88 * Math.PI); G.strokeStyle = rgb(lerpCol(M, c.emit, 0.45)); G.lineWidth = 3; G.stroke();
    _artGear(wx + 205, wy + 120, 62, 14, lerpCol(F, M, 0.6), F);
    _artBake(wx, 440, 220, [255, 100, 34], 0.35);
  } else {
    const wall = lerpCol(F, M, 0.14), fr = lerpCol(F, M, 0.42), mull = lerpCol(F, M, 0.3), glass = [[58, 80, 120], [26, 34, 54]];
    rect(wall, 0, 40, ART_TW, H);
    _artBricks(0, 40, ART_TW, H, 70, 26, lerpCol(wall, F, 0.6), 200);
    for (const x of [160, 480, 1120, 1440]) {
      _artLancetWin(x - 36, 70, 72, 320, fr, glass, mull); _artBake(x, 210, 110, c.emit, 0.2);
      lights.push([x, 230, 140, c.emit, 0.2]);
    }
    // landmark: the rose window over a pair of lancets
    _artRose(800, 170, 112, fr, [104, 132, 180], [34, 46, 76], mull); _artBake(800, 170, 200, c.emit, 0.16);
    for (const s of [-1, 1]) _artLancetWin(800 + s * 44 - 24, 306, 48, 94, fr, glass, mull);
    lights.push([800, 200, 260, c.emit, 0.38]);
    _artArcade(lerpCol(F, M, 0.28), -20, 300, 320, 24, true, lerpCol(F, M, 0.4));
    for (const x of [320, 640, 960, 1280]) {                         // distant saints on corbels
      rect(lerpCol(F, M, 0.4), x - 26, 330, 52, 10); poly(lerpCol(F, M, 0.4), [[x - 20, 340], [x + 20, 340], [x, 362]]);
      _artStatue(x, 330, 136, lerpCol(F, M, 0.6), lerpCol(F, M, 0.3), lerpCol(M, c.emit, 0.3));
    }
  }
}

// ---------------------------------------------------------------- mid layer (0.45)
function _artNicheGrid(x, y, cols, rows, c, back) {
  const nw = 36, nh = 42, gap = 10, bone = lerpCol(back, ART_BONE_D, 0.6), hole = scaleCol(back, 0.5);
  const x0 = x - (cols * nw + (cols - 1) * gap) / 2;
  rect(lerpCol(back, c.top, 0.12), x0 - 10, y - 14, cols * (nw + gap) + 10, rows * (nh + gap) + 16);
  for (let rr = 0; rr < rows; rr++) for (let cc = 0; cc < cols; cc++) {
    const nx = x0 + cc * (nw + gap), ny = y + rr * (nh + gap);
    _artPath(hole, undefined, g => { _artArchTo(g, nx, nw, ny + 14, false); g.lineTo(nx + nw, ny + nh); g.lineTo(nx, ny + nh); g.closePath(); });
    for (let i = 0; i < 3; i++) _artMiniSkull(nx + 8 + i * 10, ny + nh - 9, 4.4, bone, hole);
    _artMiniSkull(nx + 13, ny + nh - 19, 4.4, scaleCol(bone, 0.85), hole); _artMiniSkull(nx + 23, ny + nh - 19, 4.4, scaleCol(bone, 0.85), hole);
    line(lerpCol(back, c.top, 0.35), [nx - 2, ny + nh + 1], [nx + nw + 2, ny + nh + 1], 2);
  }
}
function _artBuildMid(th, c, lights) {
  const F = c.far, M = c.mid, lit = lerpCol(M, c.top, 0.32), dark = lerpCol(M, F, 0.4);
  if (th.key === 'ossuary') {
    _artArcade(M, 0, 150, 320, 56, false, lit);
    for (let x = 0; x <= ART_TW; x += 320) {
      rect(dark, x + 8, 150, 20, H); line(lit, [x - 27, 150], [x - 27, H], 1);
      _artPath(scaleCol(M, 0.55), undefined, g => { _artArchTo(g, x - 16, 32, 240, false); g.lineTo(x + 16, 282); g.lineTo(x - 16, 282); g.closePath(); });
      for (let i = 0; i < 2; i++) _artMiniSkull(x - 7 + i * 14, 274, 5, lerpCol(M, ART_BONE_D, 0.55), scaleCol(M, 0.5));
      _artMiniSkull(x, 262, 5, lerpCol(M, ART_BONE_D, 0.5), scaleCol(M, 0.5));
    }
    for (let i = 0; i < 5; i++) {
      const bx = 160 + i * 320;
      if (i === 0 || i === 4) { _artNicheGrid(bx, 196, i === 0 ? 4 : 3, 2, c, lerpCol(M, F, 0.2)); _artCandles(bx - 96, 304, 3, i * 7 + 1, c, lights); }
      else if (i === 1) { _artBanner(bx, 120, 54, 210, ART_CRIMSON, ART_CRIMSON_D, ART_GOLD_D); _artCandles(bx - 72, 330, 3, 5, c, null); _artCandles(bx + 72, 330, 4, 9, c, lights); }
      else if (i === 2) {                                                     // wall tomb with an effigy
        rect(lerpCol(M, F, 0.15), bx - 92, 312, 184, 46); rect(dark, bx - 92, 312, 184, 46, 2);
        for (let k = 0; k < 3; k++) rect(dark, bx - 80 + k * 56, 320, 44, 30, 1);
        poly(lerpCol(M, F, 0.05), [[bx - 86, 312], [bx - 70, 298], [bx + 74, 298], [bx + 86, 312]]);
        ellipse(lerpCol(M, ART_BONE_D, 0.45), bx - 72, 290, 18, 14);
        poly(lerpCol(M, c.top, 0.12), [[bx - 54, 298], [bx - 50, 288], [bx + 60, 290], [bx + 66, 298]]);
        _artCandles(bx - 70, 298, 2, 31, c, null); _artCandles(bx + 80, 298, 3, 37, c, lights);
        _artChainAt(bx - 130, 0, 130, lit); _artMiniSkull(bx - 130, 146, 7, lerpCol(M, ART_BONE_D, 0.6), dark);
      } else {                                                                // broken statue on its plinth
        rect(lerpCol(M, F, 0.1), bx - 38, 312, 76, 78); rect(lerpCol(M, c.top, 0.08), bx - 44, 306, 88, 7);
        _artStatue(bx, 306, 160, lerpCol(M, c.top, 0.22), dark, lerpCol(M, c.emit, 0.25));
        G.save(); G.globalCompositeOperation = 'destination-out';
        poly([0, 0, 0], [[bx - 40, 140], [bx + 40, 140], [bx + 40, 186], [bx + 14, 178], [bx + 2, 190], [bx - 12, 176], [bx - 40, 184]]);
        poly([0, 0, 0], [[bx + 14, 236], [bx + 40, 226], [bx + 40, 262], [bx + 22, 254]]);
        G.restore();
        for (const [dx, s] of [[-52, 9], [48, 7], [60, 5]]) poly(lerpCol(M, c.top, 0.2), [[bx + dx - s, 306], [bx + dx - s * 0.4, 306 - s], [bx + dx + s, 306 - s * 0.6], [bx + dx + s, 306]]);
        _artBanner(bx + 110, 150, 40, 150, ART_CRIMSON, ART_CRIMSON_D, ART_GOLD_D);
      }
      if (i % 2 === 1) { _artChainAt(bx - 120, 0, 90 + i * 12, lit); }
    }
  } else if (th.key === 'kiln') {
    // v0.6.1 calm pass: the arcade sits 30% nearer the far colour and its bricks/cracks/molten accents are
    // dimmer and sparser, so the play band reads first (durum-2026-12-07 §3: kiln mid too bright/busy)
    const KM = lerpCol(M, F, 0.3), Kl = lerpCol(KM, c.top, 0.24);
    _artArcade(KM, 0, 130, 320, 80, false, Kl);
    for (let i = 0; i < 5; i += 4) {                                          // ruined brick walls
      const bx = 160 + i * 320, pts = [[bx - 160, H]];
      for (let k = 0; k <= 8; k++) pts.push([bx - 160 + k * 40, 250 + Math.trunc(hh(i * 9 + k) * 60) - (k % 2) * 16]);
      pts.push([bx + 160, H]); poly(lerpCol(KM, F, 0.2), pts);
    }
    const fb = 160 + 320;                                                     // furnace body
    poly(lerpCol(KM, c.top, 0.1), [[fb - 90, H], [fb - 70, 236], [fb + 70, 236], [fb + 90, H]]);
    rect(lerpCol(KM, c.top, 0.1), fb - 26, 120, 52, 120);
    _artBricks(0, 0, ART_TW, H, 36, 13, lerpCol(KM, F, 0.55), 130);
    for (let x = 0; x <= ART_TW; x += 320) {
      for (const y of [190, 320]) { rect([38, 24, 22], x - 44, y, 88, 7); for (let r = -36; r <= 36; r += 18) circle([76, 50, 40], x + r, y + 3, 1.5); }
      line(Kl, [x - 39, 130], [x - 39, H], 1);
      if (hh(x * 0.3 + 5) < 0.4) {
        const pts = []; for (let s = 0; s < 6; s++) pts.push([x - 20 + 30 * hh(x + s * 11), 210 + s * 16]);
        lines([84, 28, 10], false, pts, 3); lines([170, 76, 32], false, pts, 1); _artBake(pts[3][0], pts[3][1], 26, [255, 100, 30], 0.2);
      }
    }
    // furnace mouth, grate, chimney band
    rect([30, 18, 16], fb - 30, 160, 60, 6); rect([30, 18, 16], fb - 76, 236, 152, 8);
    _artPath([60, 18, 8], undefined, g => { _artArchTo(g, fb - 38, 76, 300, false); g.lineTo(fb + 38, 360); g.lineTo(fb - 38, 360); g.closePath(); });
    { const gr = G.createLinearGradient(0, 270, 0, 360); gr.addColorStop(0, rgb([214, 124, 54])); gr.addColorStop(1, rgb([140, 44, 14]));
      G.beginPath(); _artArchTo(G, fb - 30, 60, 304, false); G.lineTo(fb + 30, 356); G.lineTo(fb - 30, 356); G.closePath(); G.fillStyle = gr; G.fill(); }
    for (let gx = fb - 24; gx <= fb + 24; gx += 12) line([34, 20, 18], [gx, 276], [gx, 358], 3);
    line([34, 20, 18], [fb - 32, 318], [fb + 32, 318], 3);
    _artBake(fb, 330, 110, [255, 110, 40], 0.38); lights.push([fb, 330, 210, [255, 120, 50], 0.45]);
    // molten channel across a bay, pouring into a crucible
    const mc = 160 + 2 * 320;
    rect([44, 26, 22], mc - 160, 96, 320, 14); rect([196, 96, 40], mc - 160, 96, 320, 3); _artBake(mc, 98, 160, [255, 110, 40], 0.22);
    for (const dx of [-110, 0, 110]) poly([44, 26, 22], [[mc + dx - 8, 110], [mc + dx + 8, 110], [mc + dx, 124]]);
    rect([206, 104, 40], mc + 54, 110, 4, 96); _artBake(mc + 56, 170, 40, [255, 110, 40], 0.3);
    poly([46, 28, 24], [[mc + 30, 206], [mc + 82, 206], [mc + 74, 240], [mc + 38, 240]]); rect([196, 96, 40], mc + 32, 206, 48, 3);
    _artChainAt(mc + 34, 0, 200, [52, 34, 30]); _artChainAt(mc + 78, 0, 200, [52, 34, 30]);
    lights.push([mc, 110, 170, [255, 120, 50], 0.3]);
    // gears
    const gb = 160 + 3 * 320, gc = lerpCol(KM, [72, 60, 56], 0.4);
    _artGear(gb - 20, 220, 64, 16, gc, dark); _artGear(gb + 72, 296, 34, 10, gc, dark);
    // cage lantern on a chain
    const lb = 160 + 4 * 320 + 60;
    _artChainAt(lb, 0, 160, [52, 34, 30]);
    rect([214, 116, 48], lb - 10, 176, 20, 30); _artBake(lb, 190, 60, [255, 110, 40], 0.45);
    for (let k = -12; k <= 12; k += 8) line([34, 20, 18], [lb + k, 172], [lb + k, 212], 2);
    rect([46, 28, 24], lb - 15, 168, 30, 6); rect([46, 28, 24], lb - 15, 208, 30, 6);
    lights.push([lb, 192, 130, [255, 130, 60], 0.4]);
    for (const x of [40, 1000, 1500]) _artChainAt(x, 0, 120 + Math.trunc(hh(x) * 80), [52, 34, 30]);
  } else {
    _artArcade(M, 0, 210, 320, 70, true, lit);
    const half = lerpCol(M, c.top, 0.1), moon = lerpCol(M, c.emit, 0.3);
    for (let x = 0; x <= ART_TW; x += 320) {
      rect(half, x - 48, 200, 13, H); rect(half, x + 35, 200, 13, H); rect(dark, x + 14, 210, 10, H);
      line(moon, [x - 48, 200], [x - 48, H], 1);
      for (let k = -40; k <= 40; k += 13) ellipse(lerpCol(M, c.top, 0.25), x + k - 6, 196, 13, 10);
    }
    // broken arch over bay 0, ivy and violet flowers falling from the break
    G.save(); G.globalCompositeOperation = 'destination-out';
    poly([0, 0, 0], [[110, 0], [210, 0], [200, 40], [176, 70], [160, 58], [140, 76], [120, 44]]); G.restore();
    const ivy = [44, 54, 62], vio = [124, 86, 170];
    for (const [vx, vl] of [[130, 160], [186, 120], [296, 210], [1290, 180]]) {
      const pts = []; for (let s = 0; s <= 10; s++) pts.push([vx + Math.sin(s * 1.3 + vx) * 6, 50 + s * vl / 10]);
      lines(ivy, false, pts, 2); for (let s = 2; s <= 10; s += 3) circle(vio, pts[s][0] + 3, pts[s][1], 2);
    }
    for (const i of [1, 4]) {                                                 // saints on pedestals
      const bx = 160 + i * 320;
      rect(lerpCol(M, F, 0.1), bx - 30, 332, 60, 60); rect(lerpCol(M, c.top, 0.08), bx - 36, 326, 72, 7);
      _artStatue(bx, 326, 160, lerpCol(M, c.top, 0.2), dark, moon);
      circle(lerpCol(M, c.emit, 0.35), bx, 186, 20, 2);
    }
    // hanging cage, tattered banners, censer
    const cb = 160 + 2 * 320;
    _artChainAt(cb, 0, 150, lit);
    G.beginPath(); G.arc(cb, 172, 24, Math.PI, 0); G.strokeStyle = rgb(lit); G.lineWidth = 3; G.stroke();
    for (let k = -24; k <= 24; k += 8) line(lit, [cb + k, 172 - (Math.abs(k) > 20 ? 0 : 0)], [cb + k, 236], 2);
    rect(lit, cb - 27, 234, 54, 5); _artMiniSkull(cb - 4, 222, 6, lerpCol(M, ART_BONE_D, 0.5), dark);
    const bb = 160 + 3 * 320;
    for (const s of [-1, 1]) _artBanner(bb + s * 56, 130, 40, 170, [60, 72, 100], [36, 44, 64], lerpCol([60, 72, 100], c.emit, 0.4));
    _artChainAt(bb, 0, 110, lit); poly(lit, [[bb - 10, 120], [bb + 10, 120], [bb + 7, 136], [bb - 7, 136]]);
    _artBake(bb, 130, 26, c.emit, 0.4);
  }
  _artBandCalm(F, ART_BAND, th.key === 'kiln' ? 175 : 150);
}

// ---------------------------------------------------------------- near layer (0.75): dark pillar sprites
function _artBuildNear(th, c, k, v) {
  const NW = 140, L = makeLayer(Math.ceil(NW * k), Math.ceil(H * k)), old = setTarget(L);
  try {
    L.setTransform(k, 0, 0, k, 0, 0);
    const N = c.near, rim = lerpCol(N, th.key === 'choir' ? c.emit : c.top, 0.3), sh = lerpCol(N, [0, 0, 0], 0.35);
    if (th.key === 'choir') {
      rect(N, 40, 0, 60, H); rect(N, 26, 0, 16, H); rect(N, 98, 0, 16, H); rect(sh, 78, 0, 20, H);
      line(rim, [26, 0], [26, H], 1); line(sh, [56, 0], [56, H], 2);
      for (let i = 0; i < 9; i++) ellipse(N, 18 + i * 12, 60, 16, 14);
      rect(N, 14, 72, 112, 10); rect(N, 14, 448, 112, 20);
    } else if (th.key === 'kiln') {
      rect(N, 24, 0, 92, H); rect(sh, 84, 0, 32, H); line(rim, [24, 0], [24, H], 1);
      _artBricks(24, 0, 92, H, 30, 14, lerpCol(N, [0, 0, 0], 0.4), 255);
      for (const y of [120, 300, 430]) { rect([20, 12, 10], 18, y, 104, 9); for (let r = 28; r < 120; r += 22) circle([60, 36, 28], r, y + 4, 1.5); }
      if (v) { const pts = []; for (let s = 0; s < 7; s++) pts.push([50 + 30 * hh(s * 7 + 3), 160 + s * 18]); lines([90, 26, 8], false, pts, 2); }
    } else {
      rect(N, 30, 0, 80, H); rect(sh, 82, 0, 28, H); line(rim, [30, 0], [30, H], 1);
      rect(N, 16, 70, 108, 14); rect(N, 22, 84, 96, 8); rect(N, 18, 440, 104, H);
      if (v) {
        _artPath(sh, undefined, g => { _artArchTo(g, 46, 48, 190, false); g.lineTo(94, 250); g.lineTo(46, 250); g.closePath(); });
        for (let i = 0; i < 3; i++) _artMiniSkull(56 + i * 14, 242, 5, lerpCol(N, ART_BONE_D, 0.3), sh);
      } else _artChainAt(70, 84, 140, lerpCol(N, c.top, 0.2));
    }
  } finally { setTarget(old); }
  const cv = L.canvas; cv._w = NW; return cv;
}

// ---------------------------------------------------------------- foreground (1.2): silhouettes
function _artBuildFg(th, c, k, top) {
  const FW = 320, FH = top ? 60 : 70, L = makeLayer(Math.ceil(FW * k), Math.ceil(FH * k)), old = setTarget(L);
  try {
    L.setTransform(k, 0, 0, k, 0, 0);
    const S = scaleCol(c.far, 0.75);
    if (top) {
      if (th.key === 'choir') { poly(S, [[0, 0], [320, 0], [300, 20], [250, 36], [200, 30], [160, 46], [120, 28], [70, 34], [30, 18]]); lines(S, false, [[200, 30], [204, 50], [198, 58]], 2); }
      else if (th.key === 'kiln') { G.drawImage(_artChain(S, 40), 60, 0, 7, 52); poly(S, [[54, 44], [72, 44], [70, 54], [58, 56]]); poly(S, [[0, 0], [320, 0], [320, 10], [180, 16], [120, 12], [0, 18]]); }
      else { G.drawImage(_artChain(S, 30), 240, 0, 7, 42); circle(S, 243, 48, 7); poly(S, [[0, 0], [320, 0], [320, 8], [200, 14], [90, 22], [0, 12]]); }
    } else {
      const base = [[0, FH]];
      for (let i = 0; i <= 10; i++) base.push([i * 32, FH - 14 - Math.sin(i / 10 * Math.PI) * 30 - hh(i + (th.key.length * 13)) * 10]);
      base.push([FW, FH]); poly(S, base);
      if (th.key === 'ossuary') { for (const [x, y] of [[90, 26], [140, 20], [200, 28]]) circle(S, x, y, 9); _bone([60, 30], [110, 10], S, 4); _bone([210, 22], [260, 8], S, 4); }
      else if (th.key === 'kiln') { G.save(); G.beginPath(); G.rect(0, 0, FW, FH); G.clip(); _artGear(170, 46, 40, 12, S, S); G.restore(); rect(S, 230, 8, 12, 50); }
      else { rect(S, 110, 4, 70, 50); rect(S, 104, 4, 82, 8); poly(S, [[230, 30], [262, 18], [276, 40], [244, 48]]); }
    }
  } finally { setTarget(old); }
  const cv = L.canvas; cv._w = FW; cv._h = FH; return cv;
}

// Floor-entry hitch (durum-2026-12-07 §3): the far + mid tiles (ART_TW x H at device scale, ~28 MB at 2x) used
// to be built in the first frame of a new floor. The build is now a list of jobs: _artEnvGet runs them all at
// once (same as before), artEnvPrewarm() runs them a few at a time, the tiles split into vertical strips
// clipped on device pixels so the result is identical. perf.js starts the prewarm for the next floor in the
// floor's last room once it is cleared (and during the wipe), so the swap on descend costs no build. The old
// floor's set is released on the swap; at most two sets exist, only while the next one is being prepared.
const ART_WARM_STRIPS = 8;
let _artTouchG = null;
/** Canvas 2D records draw calls and rasterises them when the canvas is first read: read one pixel's worth now. */
function _artTouch(cv) { if (!_artTouchG) _artTouchG = makeLayer(1, 1); _artTouchG.drawImage(cv, 0, 0, 1, 1, 0, 0, 1, 1); }
let _artEnvK = 0, _artWarm = null;
/** Resumable build of the layer set for theme th (depth, deep) at device scale k, in `strips` strips per tile. */
function _artEnvJobs(th, depth, deep, k, strips) {
  const c = _artEnvCols(th, deep), env = { c }, jobs = [], sw = ART_TW / strips;
  const tile = (name, build) => {
    let t = null;
    jobs.push(() => { const L = makeLayer(Math.ceil(ART_TW * k), Math.ceil(H * k)); t = env[name] = { cv: L.canvas, k, lights: [], falls: [], _g: L }; });
    for (let s = 0; s < strips; s++) jobs.push(() => {
      const L = t._g, old = setTarget(L);
      try {
        if (strips > 1) {
          L.save(); L.setTransform(1, 0, 0, 1, 0, 0);
          const dx0 = Math.round(s * sw * k), dx1 = s === strips - 1 ? L.canvas.width : Math.round((s + 1) * sw * k);
          L.beginPath(); L.rect(dx0, 0, dx1 - dx0, L.canvas.height); L.clip();
        }
        L.setTransform(k, 0, 0, k, 0, 0);
        build(s === 0 ? t : { lights: [], falls: [] });           // lights/falls are collected once
      } finally { if (strips > 1) L.restore(); setTarget(old); }
      if (strips > 1) _artTouch(t.cv);                              // rasterise this strip now, not at first use
      if (s === strips - 1) t._g = null;
    });
  };
  if (!se_ready(th)) { // painted rooms (sprites_env.js) need no drawn tiles
  tile('far', t => _artBuildFar(th, c, depth, t.lights, t.falls));
  tile('mid', t => _artBuildMid(th, c, t.lights));
  }
  jobs.push(() => {
    env.near = [_artBuildNear(th, c, k, 0), _artBuildNear(th, c, k, 1)];
    env.fgBot = _artBuildFg(th, c, k, false); env.fgTop = _artBuildFg(th, c, k, true);
    if (strips > 1) for (const cv of [...env.near, env.fgBot, env.fgTop]) _artTouch(cv);
  });
  return { env, jobs, next: 0, key: '' };
}
/** The cached layer set for theme th at G's current scale (a finished or part-built prewarm is used when it matches). */
function _artEnvGet(th, depth, m) {
  const k = Math.round(Math.hypot(m.a, m.b) * 1000) / 1000, key = th.key + '|' + _artDeep + '|' + k;
  _artEnvK = k;
  if (_artEnvKey === key && _artEnv) return _artEnv;
  const w = _artWarm && _artWarm.key === key ? _artWarm : _artEnvJobs(th, depth, _artDeep, k, 1);
  while (w.next < w.jobs.length) w.jobs[w.next++]();
  _artWarm = null; _artEnv = w.env; _artEnvKey = key;   // the previous floor's set is released here
  return _artEnv;
}
/**
 * Build the layer set of floor `depth` ahead of time, spending about budgetMs this call (at least one job).
 * Drawing only: no rng(), no game state. Returns true when that set is ready (or already current).
 */
function artEnvPrewarm(depth, budgetMs) {
  if (!_artEnvK) return false;
  const th = artTheme(depth), deep = Math.min(3, Math.floor((Math.max(1, depth) - 1) / ART_THEMES.length));
  const key = th.key + '|' + deep + '|' + _artEnvK;
  if (key === _artEnvKey && _artEnv) return true;
  if (!_artWarm || _artWarm.key !== key) { _artWarm = _artEnvJobs(th, depth, deep, _artEnvK, ART_WARM_STRIPS); _artWarm.key = key; }
  const w = _artWarm, t0 = performance.now();
  if (w.next >= w.jobs.length) return true;
  do w.jobs[w.next++](); while (w.next < w.jobs.length && performance.now() - t0 < budgetMs);
  return w.next >= w.jobs.length;
}
/** Drop a prewarmed set that will not be used (the player left the floor's last room). */
function artEnvPrewarmDrop() { _artWarm = null; }
/** Copy a wrapped tile at device resolution, scrolled by scroll logical px. */
function _artBlitTile(t, scroll, m) {
  const tw = t.cv.width, sx = _artMod(Math.round(scroll * t.k), tw);
  G.setTransform(1, 0, 0, 1, 0, 0);
  const ox = Math.round(m.e) - sx, oy = Math.round(m.f);
  G.drawImage(t.cv, ox, oy);
  if (ox + tw < G.canvas.width) G.drawImage(t.cv, ox + tw, oy);
  G.setTransform(m);
}
function _artTileLights(t, scroll) {
  const o = _artMod(scroll, ART_TW);
  for (const l of t.lights) for (const xx of [l[0] - o, l[0] - o + ART_TW]) if (xx > -l[2] && xx < W + l[2]) _artBgLights.push([xx, l[1], l[2], l[3], l[4]]);
}

function drawBackground(cam, time, depth) {
  const th = artTheme(depth);
  _artTheme = th; _artTime = time; _artDeep = Math.min(3, Math.floor((Math.max(1, depth) - 1) / ART_THEMES.length));
  const m = G.getTransform(), env = _artEnvGet(th, depth, m);
  _artBgLights.length = 0;
  const sf = cam * 0.2, sm = cam * 0.45;
  if (se_ready(th)) env.far = env.mid = null; // tiles drawn before the pictures had loaded: never used again
  if (env.far || !se_background(th, cam, time)) {
  _artBlitTile(env.far, sf, m);
  // lava falls flow (kiln, far layer)
  for (const [fx, fw, fy] of env.far.falls) {
    const o = _artMod(sf, ART_TW);
    for (const x of [fx - o, fx - o + ART_TW]) {
      if (x < -fw || x > W + fw) continue;
      for (let j = 0; j < 7; j++) {
        const y = fy + _artMod(time * (110 + 40 * hh(j)) + hh(j * 5 + fx) * 400, H - fy);
        rect([255, 222, 160], Math.trunc(x - fw * 0.36 + hh(j * 3 + fx) * fw * 0.72), Math.trunc(y), 2, 14 + 10 * hh(j), 0, 0, 120);
      }
    }
  }
  _artTileLights(env.far, sf);
  // distant haze at floor level (kiln: a furnace glow)
  _artGlowHi(W * 0.5, H + 120, 420, th.haze, th.key === 'kiln' ? 0.9 : 0.6, m);
  if (th.key === 'kiln') _artGlowHi(W * 0.5 + Math.sin(time * 0.4) * 120, H + 40, 300, [90, 30, 8], 0.5 + 0.1 * Math.sin(time * 1.3), m);
  _artBlitTile(env.mid, sm, m);
  _artTileLights(env.mid, sm);
  // near pillars (0.75)
  { const sp = 760, f = cam * 0.75, off = _artMod(f, sp), b0 = Math.floor(f / sp);
    for (let k = 0; k < Math.floor(W / sp) + 2; k++) {
      const i = b0 + k; if (hh(i * 13 + 5) > 0.8) continue;
      const cv = env.near[(i & 1)], x = k * sp - off + 260 + Math.trunc(hh(i * 7) * 160);
      if (x > -cv._w && x < W) G.drawImage(cv, x, 0, cv._w, H);
    } }
  }

  // motes: rising embers (kiln: many), dust (ossuary), falling ash (choir)
  const nEmb = th.mote === 'ember' ? 64 : th.mote === 'dust' ? 30 : 12;
  for (let i = 0; i < nEmb; i++) {
    const sp = 18 + 40 * hh(i * 3 + 1);
    const y = H + 20 - _artMod(time * sp + hh(i * 7 + 2) * (H + 60), H + 60);
    const bx = hh(i * 11 + 5) * (W + 200);
    const par = 0.3 + 0.5 * hh(i * 17 + 4);
    const x = _artMod(bx + Math.sin(time * (0.6 + hh(i)) + i) * 22 - cam * par, W + 200) - 100;
    const life = 1 - (H - y) / H;
    const flick = 0.6 + 0.4 * Math.sin(time * 9 + i * 2.1);
    const c = lerpCol([120, 40, 20], PAL.EMBER, life * flick);
    const sz = hh(i * 23) < 0.6 ? 1 : 2;
    rect(c, Math.trunc(x), Math.trunc(y), sz, sz);
    if (sz === 2 && life > 0.5) glowAdd(x, y, 8, [90, 36, 12], 0.6);
  }
  if (th.mote === 'dust') {
    for (let i = 0; i < 36; i++) {
      const x = _artMod(hh(i * 13) * (W + 100) + Math.sin(time * 0.3 + i) * 30 - cam * 0.6, W + 100) - 50;
      const y = 60 + hh(i * 19) * (H - 140) + Math.sin(time * 0.5 + i * 1.3) * 14;
      rect([150, 138, 200], Math.trunc(x), Math.trunc(y), 1, 1, 0, 0, 90 + 80 * Math.sin(time * 1.5 + i));
    }
  } else if (th.mote === 'ash') {
    for (let i = 0; i < 80; i++) {
      const sp = 14 + 26 * hh(i * 3 + 9), par = 0.35 + 0.55 * hh(i * 17 + 2);
      const y = _artMod(time * sp + hh(i * 7) * (H + 40), H + 40) - 20;
      const x = _artMod(hh(i * 11) * (W + 200) + Math.sin(time * (0.5 + hh(i)) + i) * 26 - cam * par, W + 200) - 100;
      const s = 1 + 2 * hh(i * 29), a = time * (1 + hh(i)) + i;
      const c = hh(i * 31) < 0.15 ? [200, 120, 80] : [150 + 40 * par, 156 + 40 * par, 172 + 40 * par];
      const ca = Math.cos(a) * s, sa = Math.sin(a) * s * 0.5;
      poly(c, [[x + ca, y + sa], [x - sa, y + ca * 0.6], [x - ca, y - sa], [x + sa, y - ca * 0.6]], 0, 90 + 110 * par);
    }
  }
}

/**
 * Foreground silhouettes (parallax 1.2): bottom 15% (below the floor top, never over a hazard gap) and
 * top 10%. Called from the drawFront hook in rooms.js after the figures. room may be null.
 */
function artForeground(cam, time, room) {
  if (!_artEnv || !room || !_artEnv.far) return; // painted rooms keep the front clear
  const fy = room.floor_y || FLOOR_Y, f = cam * 1.2, gaps = room.rm_gaps || [];
  { const sp = 1100, off = _artMod(f, sp), b0 = Math.floor(f / sp), cv = _artEnv.fgBot;
    for (let k = 0; k < 3; k++) {
      const i = b0 + k; if (hh(i * 17 + 3) > 0.7) continue;
      const x = k * sp - off + Math.trunc(hh(i * 5) * 500);
      if (x > W || x + cv._w < 0) continue;
      if (gaps.some(gp => x < gp.right - cam + 40 && x + cv._w > gp.x - cam - 40)) continue;
      G.globalAlpha = 0.9; G.drawImage(cv, x, Math.max(fy + 16, H - cv._h), cv._w, cv._h); G.globalAlpha = 1;
    } }
  { const sp = 1300, off = _artMod(f, sp), b0 = Math.floor(f / sp), cv = _artEnv.fgTop;
    for (let k = 0; k < 3; k++) {
      const i = b0 + k; if (hh(i * 29 + 1) > 0.6) continue;
      const x = k * sp - off + Math.trunc(hh(i * 11) * 600);
      if (x > W || x + cv._w < 0) continue;
      G.globalAlpha = 0.9; G.drawImage(cv, x, 0, cv._w, cv._h); G.globalAlpha = 1;
    } }
}

// ---------------------------------------------------------------------------
// Floor / platform / torch
// ---------------------------------------------------------------------------
/** Brick floor (isFloor) or stone platform, dressed for the current floor theme. r in screen coordinates. */
function drawSolid(r, isFloor) {
  const clip = r.clip(new R(0, 0, W, H));
  if (clip.w <= 0 || clip.h <= 0) return;
  const th = _artTheme, c = _artEnvCols(th, _artDeep);
  if (se_solid(r, isFloor, clip, th, c)) return;
  // Ossuary floors sat at the face value of the fog and far layer and vanished (durum §3): the floor face
  // (not platforms) is lifted 40% toward the platform top and its cap course brightened toward a pale violet (the light pass halves floor values). Other floors unchanged.
  const lift = isFloor && th.key === 'ossuary', FACE = lift ? lerpCol(c.face, c.top, 0.4) : c.face, TOP = lift ? lerpCol(c.top, [176, 162, 226], 0.5) : c.top;
  const mortar = lerpCol(FACE, c.far, 0.55), slab = lerpCol(TOP, FACE, 0.45), lip = lerpCol(TOP, [255, 255, 255], 0.12);
  if (isFloor) {
    rectR(FACE, clip);
    const bw = th.brick[0], bh = th.brick[1];
    let row = 0, y = r.top + 10;
    const hot = [], tint = [], inlay = [], seg = [];
    while (y < r.bottom) {
      if (y + bh >= clip.top && y <= clip.bottom) {
        if (clip.top <= y && y <= clip.bottom) seg.push(clip.left, y, clip.right - 1, y);
        const off = Math.floor(bw / 2) * (row % 2);
        const k0 = Math.floor((clip.left - r.left - off) / bw);
        let x = r.left + off + k0 * bw;
        while (x <= clip.right) {
          if (x >= clip.left) {
            const y1 = Math.max(y, clip.top), y2 = Math.min(y + bh, clip.bottom);
            if (y2 > y1) seg.push(x, y1, x, y2);
            const hv = hh(Math.floor((x - r.left) / bw) * 31 + row * 7);
            // block tint (<= 8 V either way) and a darker lower lip per block
            if (y2 > y1) tint.push(hv < 0.5 ? lerpCol(FACE, TOP, 0.1 * hv) : lerpCol(FACE, c.far, 0.16 * (hv - 0.5)), x + 1, y1 + 1, bw - 2, y2 - y1 - 2);
            if (hv < 0.12 && y + 6 < clip.bottom) {
              if (th.key === 'kiln' && row < 4) hot.push([x, y, hv]);
              else if (th.key === 'ossuary' && hv < 0.05 && row < 3) inlay.push(x + bw / 2, y + bh / 2 - 1);
              else seg.push(x + 10, y + 4, x + 18, y + Math.min(bh - 4, 12));
            }
          }
          x += bw;
        }
      }
      y += bh; row += 1;
    }
    for (let i = 0; i < tint.length; i += 5) rect(tint[i], tint[i + 1], tint[i + 2], tint[i + 3], tint[i + 4]);
    G.beginPath();
    for (let i = 0; i < seg.length; i += 4) { G.moveTo(seg[i], seg[i + 1]); G.lineTo(seg[i + 2], seg[i + 3]); }
    G.strokeStyle = rgb(mortar); G.lineWidth = 2; G.stroke();
    for (let i = 0; i < inlay.length; i += 2) _artMiniSkull(inlay[i], inlay[i + 1], 4, lerpCol(FACE, ART_BONE_D, 0.32), mortar);
    for (const [x, yy, hv] of hot) {          // kiln: a few mortar seams still glow
      const pulse = 0.55 + 0.45 * Math.sin(_artTime * 1.6 + hv * 90);
      const col = lerpCol([110, 30, 8], [255, 130, 40], pulse);
      line(col, [x + 3, yy + 1], [x + bw * (0.4 + hv * 3), yy + 1], 1.5, 120 + 100 * pulse);
      glowAdd(x + bw * 0.3, yy + 2, 20, scaleCol([90, 32, 8], pulse), 0.6);
    }
    if (th.key === 'choir' && clip.top <= r.top + 24) {   // carved frieze of blind lancets under the cap
      G.beginPath();
      for (let x = r.left + 6 - _artMod(r.left + 6 - clip.left, 22) - 22; x < clip.right; x += 22) { _artArchTo(G, x + 4, 14, r.top + 22, true); G.moveTo(x + 18, r.top + 22); }
      G.strokeStyle = rgb(lerpCol(FACE, TOP, 0.3)); G.lineWidth = 1; G.stroke();
    }
    if (r.h > 40) {                            // depth darkening
      const shH = Math.max(1, Math.min(clip.h, 60)), yy = Math.max(clip.top, r.bottom - shH);
      const gr = G.createLinearGradient(0, yy, 0, yy + shH);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.36)');
      G.fillStyle = gr; G.fillRect(clip.left, yy, clip.w, shH);
    }
    if (clip.top <= r.top + 10) {             // cap course: lit 2 px top edge, slab, shadow line, joints
      rect(slab, clip.left, r.top, clip.w, 8);
      rect(TOP, clip.left, r.top, clip.w, 2);
      line(lip, [clip.left, r.top], [clip.right - 1, r.top], 1);
      rect(mortar, clip.left, r.top + 8, clip.w, 2);
      rect(PAL.BLACK, clip.left, r.top + 10, clip.w, 3, 0, 0, 60);
      for (let x = r.left + 64 * Math.floor((clip.left - r.left) / 64); x < clip.right; x += 64) if (x > clip.left) line(mortar, [x, r.top + 2], [x, r.top + 8], 1);
      const x0 = clip.left - _artMod(clip.left - r.left, 14);
      for (let x = x0; x < clip.right; x += 14) {
        const hv = hh(Math.floor((x - r.left) / 14) + 77);
        if (th.key === 'ossuary' && hv < 0.07) _bone([x, r.top - 1], [x + 7, r.top - 2 - hv * 20], PAL.BONE_DARK, 2);
        else if (th.key === 'kiln' && hv < 0.1) rect(lerpCol([140, 40, 10], PAL.EMBER, 0.5 + 0.5 * Math.sin(_artTime * 3 + x)), x, r.top - 1, 2, 2);
        else if (th.key === 'choir' && hv < 0.3) ellipse([140, 146, 160], x - 4, r.top - 2, 10 + hv * 20, 4, 0, 120);
        else if (hv < 0.35) line(hv < 0.05 ? PAL.BONE_DARK : PAL.MUTED, [x, r.top], [x + 2, r.top - 2 - Math.trunc(hv * 8)], 1);
      }
    }
  } else {
    // stone platform: lit top edge, slab, block face, under-trim and corbels
    rectR(FACE, r);
    const seam = th.key === 'kiln' ? 24 : th.key === 'choir' ? 48 : 32;
    for (let x = r.x, i = 0; x < r.right; x += seam, i++) rect(lerpCol(FACE, i % 2 ? c.far : TOP, 0.07), x + 1, r.y + 7, Math.min(seam, r.right - x) - 2, r.h - 10);
    for (let x = r.x + seam; x < r.right - 4; x += seam) line(mortar, [x, r.y + 7], [x, r.bottom - 3], 1);
    rect(slab, r.x - 2, r.y, r.w + 4, 6);
    rect(TOP, r.x - 2, r.y, r.w + 4, 2);
    line(lip, [r.x - 2, r.y], [r.right + 1, r.y], 1);
    rect(mortar, r.x - 2, r.y + 6, r.w + 4, 1);
    rect(lerpCol(FACE, c.far, 0.4), r.x, r.bottom - 3, r.w, 3);
    if (th.key === 'kiln') {
      for (const bx of [r.x + 10, r.right - 18]) { rect([40, 26, 22], bx, r.y + 6, 8, r.h - 6); circle([96, 64, 50], bx + 4, r.y + 11, 1.5); }
      const pulse = 0.5 + 0.5 * Math.sin(_artTime * 1.4 + r.x * 0.01);
      line(lerpCol([90, 24, 8], [220, 100, 30], pulse), [r.x + 20, r.bottom - 2], [r.right - 20, r.bottom - 2], 1);
    } else if (th.key === 'choir') {
      for (let x = r.x + 4; x < r.right - 6; x += 9) rect(lerpCol(FACE, c.far, 0.3), x, r.bottom, 5, 3);
    }
    // corbels
    if (r.w > 40) for (const bx of [r.x + 6, r.right - 22]) {
      poly(lerpCol(FACE, c.far, 0.25), [[bx, r.bottom], [bx + 16, r.bottom], [bx + 13, r.bottom + 6], [bx + 9, r.bottom + 12], [bx + 7, r.bottom + 12], [bx + 3, r.bottom + 6]]);
      line(lerpCol(FACE, TOP, 0.3), [bx, r.bottom], [bx + 3, r.bottom + 6], 1);
    }
    if (th.key === 'ossuary' && r.w > 80) _artMiniSkull(r.centerx, r.bottom + 4, 5, lerpCol(PAL.BONE_DARK, FACE, 0.3), mortar);
    const gr = G.createLinearGradient(0, r.bottom, 0, r.bottom + 9);
    gr.addColorStop(0, 'rgba(0,0,0,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    G.fillStyle = gr; G.fillRect(r.x, r.bottom, r.w, 9);
  }
}

/** Wall torch at (x, y): wrought sconce on a pointed backplate. */
function drawTorch(x, y, time) {
  x = Math.trunc(x); y = Math.trunc(y);
  const seed = _artMod(x * 7 + y * 3, 97);
  const flick = 0.85 + 0.1 * Math.sin(time * 11 + seed) + 0.05 * Math.sin(time * 23 + seed * 2);
  glowAdd(x, y - 10, 90 * flick, [70, 34, 12], 0.9);
  glowAdd(x, y - 10, 34 * flick, [120, 60, 20], 1.0);
  const c = _artEnvCols(_artTheme, _artDeep), plate = lerpCol(c.face, c.far, 0.2), plateL = lerpCol(c.face, c.top, 0.45);
  poly(plate, [[x - 9, y + 30], [x - 9, y + 12], [x, y + 2], [x + 9, y + 12], [x + 9, y + 30], [x, y + 36]]);
  lines(plateL, true, [[x - 9, y + 30], [x - 9, y + 12], [x, y + 2], [x + 9, y + 12], [x + 9, y + 30], [x, y + 36]], 1);
  line(PAL.IRON, [x, y + 26], [x, y + 12], 3);
  arc(PAL.IRON, x - 8, y + 6, 16, 14, 0, Math.PI, 2);
  poly(PAL.IRON, [[x - 7, y - 2], [x + 7, y - 2], [x + 4, y + 8], [x - 4, y + 8]]);
  line(PAL.IRON_LIGHT, [x - 7, y - 2], [x + 7, y - 2], 2);
  circle(PAL.IRON_LIGHT, x, y + 22, 2);
  _flame([x, y - 3], 12, 24 * flick, time, seed);
  for (let i = 0; i < 3; i++) {
    const p = _artMod(time * 1.4 + i / 3 + seed * 0.1, 1.0);
    const sx = x + Math.sin(time * 5 + i * 2) * 4 * (1 + p * 2);
    const sy = y - 10 - p * 34;
    rect(lerpCol(PAL.GOLD, [120, 40, 20], p), Math.trunc(sx), Math.trunc(sy), 2, 2);
  }
}

// ---------------------------------------------------------------------------
// Skull icon (HUD, player head, pedestal)
// ---------------------------------------------------------------------------
/** Skull of type key ('wanderer'|'shade'|'warden') centred at (x, y). */
function drawSkullIcon(x, y, key, color, facing = 1, r = 12) {
  const cx = Math.trunc(x), cy = Math.trunc(y);
  const f = facing >= 0 ? 1 : -1;
  r = Math.max(4, Math.trunc(r));
  key = ['wanderer', 'shade', 'warden', 'wick', 'hush', 'gravedigger', 'glasscrown'].includes(key) ? key : 'wanderer';
  const bone = PAL.BONE;
  const dark = [24, 20, 30];

  if (key === 'shade') {
    const hood = [52, 46, 78], hoodL = [78, 70, 110];
    const pts = [[cx - r * 1.35, cy + r * 1.0], [cx - r * 1.2, cy - r * 0.6],
      [cx - f * r * 0.2, cy - r * 1.45], [cx - f * r * 1.1, cy - r * 1.2],
      [cx + r * 1.2, cy - r * 0.5], [cx + r * 1.35, cy + r * 1.0]];
    poly(hood, pts);
    poly(hoodL, pts, Math.max(1, Math.floor(r / 8)));
  }
  if (key === 'warden') {
    // horns curling forward from the back of the head
    const horn = [200, 186, 156];
    for (const s of [-1, 1]) {
      const base = [cx + s * r * 0.7, cy - r * 0.55];
      const pts = [base, [cx + s * r * 1.35, cy - r * 0.9], [cx + s * r * 1.55, cy - r * 1.6],
        [cx + s * r * 1.15, cy - r * 1.05], [cx + s * r * 0.45, cy - r * 0.85]];
      poly(horn, pts);
      poly(PAL.BONE_DARK, pts, 1);
    }
  }

  if (key === 'gravedigger') {
    // miner's hood: heavy earth-brown cloth, squared brim
    const hood = [86, 66, 50], hoodL = [128, 100, 72];
    const pts = [[cx - r * 1.45, cy + r * 1.1]];
    for (let i = 0; i <= 8; i++) { const a = Math.PI + i * Math.PI / 8; pts.push([cx + Math.cos(a) * r * 1.3, cy - r * 0.2 + Math.sin(a) * r * 1.25]); }
    pts.push([cx + r * 1.45, cy + r * 1.1], [cx + r * 0.95, cy + r * 0.6], [cx - r * 0.95, cy + r * 0.6]);
    poly(hood, pts);
    poly(hoodL, pts, Math.max(1, Math.floor(r / 8)));
  }
  if (key === 'wick') {
    // lantern cage on the crown: glow first, then iron bars around a flame
    const top = cy - r * 2.05, base = cy - r * 1.05, hw = r * 0.5;
    glowAdd(cx, cy - r * 1.5, r * 2.4, [120, 60, 18], 0.9);
    poly(PAL.EMBER, [[cx - hw * 0.7, base], [cx - hw * 0.55, base - r * 0.45], [cx - hw * 0.1, base - r * 0.75],
      [cx + f * hw * 0.15, top + r * 0.12], [cx + hw * 0.35, base - r * 0.55], [cx + hw * 0.7, base]]);
    poly(PAL.GOLD, [[cx - hw * 0.4, base], [cx - hw * 0.2, base - r * 0.45], [cx + f * hw * 0.08, base - r * 0.68],
      [cx + hw * 0.3, base - r * 0.3], [cx + hw * 0.4, base]]);
    poly([255, 245, 220], [[cx - hw * 0.18, base], [cx, base - r * 0.32], [cx + hw * 0.18, base]]);
    const lw = Math.max(1, Math.floor(r / 9));
    for (const s of [-1, -0.33, 0.33, 1]) line(PAL.IRON_LIGHT, [cx + s * hw, base], [cx + s * hw * 0.75, top + r * 0.2], lw);
    line(PAL.IRON_LIGHT, [cx - hw * 1.1, base], [cx + hw * 1.1, base], lw + 1);
    line(PAL.IRON_LIGHT, [cx - hw * 0.85, top + r * 0.2], [cx + hw * 0.85, top + r * 0.2], lw + 1);
    arc(PAL.IRON_LIGHT, cx - hw * 0.45, top - r * 0.25, hw * 0.9, r * 0.9, 0, Math.PI, lw);
  }

  // dome + jaw
  const skullR = Math.trunc(r * (key === 'shade' ? 0.9 : 1.0));
  circle(bone, cx, cy - Math.floor(r / 6), skullR);
  const jawW = Math.trunc(skullR * (key === 'warden' ? 1.25 : 1.05));
  const jaw = new R(0, 0, jawW, Math.max(3, Math.trunc(skullR * 0.6)));
  jaw.centerx = cx + Math.floor(f * r / 6);
  jaw.top = cy + Math.floor(skullR / 2);
  rectR(bone, jaw, 0, Math.max(1, Math.floor(r / 5)));
  // teeth
  for (let i = 1; i < 4; i++) {
    const tx = jaw.left + Math.floor(jaw.w * i / 4);
    line(PAL.BONE_DARK, [tx, jaw.top + 1], [tx, jaw.bottom - 1], 1);
  }
  circle(PAL.BONE_DARK, cx, cy - Math.floor(r / 6), skullR, 1);

  if (key === 'warden') {
    // brow band (helm)
    const band = new R(0, 0, Math.trunc(skullR * 2), Math.max(2, Math.floor(r / 4)));
    band.centerx = cx; band.centery = cy - Math.trunc(r * 0.55);
    rectR(PAL.IRON_LIGHT, band, 0, 1);
  }
  if (key === 'wanderer') {
    // crack
    lines(PAL.BONE_DARK, false, [[cx - f * r * 0.1, cy - r * 1.05], [cx - f * r * 0.3, cy - r * 0.7],
      [cx - f * r * 0.15, cy - r * 0.5]], 1);
  }

  if (key === 'gravedigger') {
    // deep cracks, a shovel notch bitten out of the crown, the hood brim over the brow
    const cw = Math.max(1, Math.floor(r / 9));
    lines(PAL.BONE_DARK, false, [[cx + f * r * 0.35, cy - r * 1.1], [cx + f * r * 0.15, cy - r * 0.75],
      [cx + f * r * 0.35, cy - r * 0.55], [cx + f * r * 0.2, cy - r * 0.3]], cw);
    lines(PAL.BONE_DARK, false, [[cx - f * r * 0.85, cy - r * 0.6], [cx - f * r * 0.5, cy - r * 0.5], [cx - f * r * 0.45, cy - r * 0.2]], cw);
    poly([86, 66, 50], [[cx - f * r * 0.5, cy - r * 1.2], [cx - f * r * 0.25, cy - r * 0.78], [cx - f * r * 0.02, cy - r * 1.2]]);
    const brim = new R(0, 0, Math.trunc(skullR * 2.2), Math.max(2, Math.floor(r / 3.5)));
    brim.centerx = cx + Math.floor(f * r / 8); brim.centery = cy - Math.trunc(r * 0.72);
    rectR([128, 100, 72], brim, 0, 1);
    line([70, 52, 40], [brim.x, brim.bottom], [brim.right, brim.bottom], 1);
  }
  if (key === 'glasscrown') {
    // translucent crystal crown with loose shards
    const by = cy - r * 0.95, cw = r * 1.05;
    const spikes = [[-1, 0.5], [-0.55, 0.95], [0, 1.35], [0.55, 0.95], [1, 0.5]];
    const pts = [[cx - cw, by + r * 0.12]];
    spikes.forEach(([sx, sh], i) => {
      pts.push([cx + sx * cw, by - r * sh]);
      if (i < spikes.length - 1) pts.push([cx + (sx + spikes[i + 1][0]) / 2 * cw, by - r * 0.15]);
    });
    pts.push([cx + cw, by + r * 0.12]);
    glowAdd(cx, by - r * 0.5, r * 2.0, scaleCol(color, 0.3), 0.8);
    poly(color, pts, 0, 120);
    poly(lerpCol(color, PAL.WHITE, 0.7), pts, Math.max(1, Math.floor(r / 10)), 230);
    for (const [sx, sh] of spikes) line(PAL.WHITE, [cx + sx * cw * 0.6, by], [cx + sx * cw, by - r * sh], 1, 150);
    for (const [ox, oy, k] of [[-1.55, -0.9, 0.3], [1.6, -0.5, 0.25], [1.25, -1.45, 0.2]]) {
      const sx = cx + ox * r, sy = cy + oy * r, q = r * k;
      poly(color, [[sx, sy - q * 1.4], [sx + q * 0.6, sy], [sx, sy + q * 1.1], [sx - q * 0.6, sy]], 0, 170);
      poly(PAL.WHITE, [[sx, sy - q * 1.4], [sx + q * 0.6, sy], [sx, sy + q * 1.1], [sx - q * 0.6, sy]], 1, 200);
    }
  }

  // eye sockets (shifted toward facing)
  const ex = cx + f * Math.trunc(r * 0.22);
  const ey = cy - Math.floor(r / 8);
  const sock = Math.max(2, Math.trunc(r * 0.32));
  for (const s of [-1, 1]) {
    const px = ex + s * Math.trunc(r * 0.42);
    if (key === 'hush') {
      // closed eyes: a heavy lid line curving down, a thread of light beneath
      arc(dark, px - sock, ey - sock, sock * 2, sock * 2, Math.PI * 1.1, Math.PI * 1.9, Math.max(2, Math.floor(r / 5)));
      line(color, [px - sock * 0.6, ey + sock * 0.55], [px + sock * 0.6, ey + sock * 0.55], 1);
      continue;
    }
    if (key === 'shade') ellipse(dark, px - sock, ey - Math.floor(sock / 2), sock * 2, sock + 1);
    else circle(dark, px, ey, sock);
    circle(color, px + f, ey, Math.max(1, Math.floor(sock / 2)));
  }
  // nose
  const nh = Math.max(2, Math.floor(r / 4));
  poly(dark, [[ex, ey + sock], [ex - 2, ey + sock + nh], [ex + 2, ey + sock + nh]]);
  if (key === 'hush') {
    // a finger bone pressed over the jaw: shh
    const fx = cx + f * r * 0.05, fw = Math.max(2, Math.floor(r / 4.5));
    const p0 = [fx, cy + r * 1.45], p1 = [fx, cy + r * 0.95], p2 = [fx + f * r * 0.05, cy + r * 0.45];
    line(dark, p0, p2, fw + 2, undefined, 'round');
    _bone(p0, p1, bone, fw); _bone(p1, p2, bone, fw);
    circle(PAL.BONE_DARK, Math.trunc(p1[0]), Math.trunc(p1[1]), Math.max(1, Math.floor(fw / 2)));
  }
}

// ---------------------------------------------------------------------------
// Player
// ---------------------------------------------------------------------------
/** Translucent crescent trail between angles a0 -> a1. */
function _swingTrail(pivot, a0, a1, length, facing, color, alpha = 150, thick = 0.45) {
  if (Math.abs(a1 - a0) < 2) return;
  const n = Math.max(4, Math.trunc(Math.abs(a1 - a0) / 8));
  const outer = [], inner = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * i / n;
    const k = i / n;
    outer.push(pt(pivot, a, length, facing));
    inner.push(pt(pivot, a, length * (1 - thick * k), facing));
  }
  poly(color, outer.concat(inner.slice().reverse()), 0, alpha);
  lines(lerpCol(color, PAL.WHITE, 0.6), false, outer, 2, Math.min(255, alpha + 80));
}

// Placeholder: anim.js reassigns drawPlayer = an_drawPlayer (the real player renderer).
function drawPlayer() {}

// ---------------------------------------------------------------------------
// Enemies (art.py basic set). Private helpers carry an _art prefix to avoid
// colliding with enemy_art.js globals.
// ---------------------------------------------------------------------------
function _artHpBar(r, hpRatio) {
  if (hpRatio >= 1 || hpRatio <= 0) return;
  const w = Math.max(24, r.w);
  const bar = new R(0, 0, w, 4);
  bar.centerx = r.centerx; bar.bottom = r.top - 8;
  ea2_level(() => {
    rectR(PAL.UI_BG, bar.inflate(2, 2));
    rectR([70, 20, 26], bar);
    rect(PAL.BLOOD, bar.x, bar.y, Math.trunc(w * hpRatio), 4);
  });
}

function _artEyes(positions, col, size, glowK) {
  for (const [x, y] of positions) {
    if (glowK > 0) glowAdd(x, y, 10 + 14 * glowK, scaleCol(col, 0.5), Math.min(1.0, 0.4 + glowK));
    circle(col, Math.trunc(x), Math.trunc(y), size);
  }
}

function _artStaggerStars(center, t) {
  for (let i = 0; i < 3; i++) {
    const a = t * 6 + i * Math.PI * 2 / 3;
    const x = center[0] + Math.cos(a) * 11;
    const y = center[1] + Math.sin(a) * 4;
    circle(PAL.GOLD, Math.trunc(x), Math.trunc(y), 2);
  }
}

/** Exclamation mark: appears in the last 35% of the windup. */
function _artWarnMark(pos, col, q) {
  if (q < 0.65) return;
  const x = Math.trunc(pos[0]), y = Math.trunc(pos[1]);
  rect(col, x - 2, y - 12, 4, 8);
  rect(col, x - 2, y - 2, 4, 3);
}

/** Enemy of kind 'hollow'|'archer'|'knight' (anything else draws as hollow). */
function drawEnemy(rr, kind, facing, state, stateT, windup, flash, hpRatio) {
  const f = facing >= 0 ? 1 : -1;
  const q = (state === 'windup' && windup && windup > 0) ? clamp01(stateT / windup) : 0.0;
  const heavyTel = kind === 'knight';
  const telCol = heavyTel ? PAL.EYE_HEAVY : PAL.EYE_WARN;

  // shake (windup) and breathing (idle)
  const jx = state === 'windup' ? Math.trunc(Math.sin(stateT * 70) * 2 * q) : 0;
  const bob = (state === 'idle' || state === 'chase') ? Math.trunc(Math.sin(stateT * (state === 'chase' ? 9 : 3)) * 1.5) : 0;
  const r = rr.move(jx, 0);

  const body = flash ? PAL.WHITE : PAL.ENEMY_BODY;
  const dark = flash ? PAL.WHITE : PAL.ENEMY_DARK;
  const cloth = flash ? PAL.WHITE : PAL.ENEMY_CLOTH;

  // shadow
  ellipse(PAL.BLACK, r.x - 7, r.bottom - 3, r.w + 14, 6, 0, 100);

  let eyeCol, eyeGlow;
  if (state === 'stagger') { eyeCol = [120, 60, 60]; eyeGlow = 0.0; }
  else if (state === 'windup') { eyeCol = lerpCol(PAL.EYE_RED, telCol, Math.min(1.0, q * 1.6)); eyeGlow = q; }
  else if (state === 'attack') { eyeCol = telCol; eyeGlow = 0.6; }
  else { eyeCol = PAL.EYE_RED; eyeGlow = 0.15; }

  let tilt = 0;
  if (state === 'stagger') tilt = -f * 5;
  else if (state === 'windup') tilt = -f * Math.trunc(4 * q);
  else if (state === 'attack') tilt = f * 4;
  else if (state === 'recover') tilt = f * 2;

  if (kind === 'archer') _artDrawArcher(r, f, state, stateT, q, body, dark, cloth, eyeCol, eyeGlow, tilt, bob, flash);
  else if (kind === 'knight') _artDrawKnight(r, f, state, stateT, q, body, dark, cloth, eyeCol, eyeGlow, tilt, bob, flash);
  else _artDrawHollow(r, f, state, stateT, q, body, dark, cloth, eyeCol, eyeGlow, tilt, bob, flash);

  if (state === 'windup') _artWarnMark([r.centerx, r.top - 14], telCol, q);
  if (state === 'stagger') _artStaggerStars([r.centerx, r.top - 4], stateT);
  _artHpBar(rr, hpRatio);
}

function _artLegs(r, f, col, state, stateT, spread = 6, thick = 1) {
  const hipY = r.bottom - 18;
  if (typeof ea2_leg === 'function' && typeof ea2_gait === 'function') {
    // filled tapered legs (enemy_anim.js): IK knees, ground-speed walk cycle, far leg darker
    const gait = ea2_gait(stateT, state);
    const white = col[0] === 255 && col[1] === 255 && col[2] === 255;
    const far = white ? col : scaleCol(col, 0.7);
    const stride = 4 + spread * 0.55;
    for (const s of [-f, f]) {
      const hip = [r.centerx + s * 3 * thick, hipY];
      let foot = ea2_footPos(r.centerx, r.bottom - 1, s, f, spread * 0.6, stride, 4, gait);
      if (state === 'stagger') foot = [r.centerx + s * spread - f * 3, r.bottom - 1];
      else if (state === 'windup' || state === 'attack') foot = [r.centerx + s * spread * 0.9 + (s === f ? f * 3 : 0), r.bottom - 1];
      ea2_leg(hip, foot, 10, 10, f, [3.3 * thick, 2.5 * thick, 1.8 * thick], s === f ? col : far, null);
    }
    return;
  }
  const walk = state === 'chase' ? Math.sin(stateT * 12) * 4 : 0;
  for (const s of [-1, 1]) {
    const hx = r.centerx + s * 4;
    const fx = r.centerx + s * spread + (walk * s);
    const kx = (hx + fx) / 2 + f * 3;
    line(col, [hx, hipY], [kx, hipY + 9], 4);
    line(col, [kx, hipY + 9], [fx, r.bottom - 1], 4);
  }
}

function _artDrawHollow(r, f, state, t, q, body, dark, cloth, eyeCol, eyeGlow, tilt, bob, flash) {
  _artLegs(r, f, dark, state, t, 6);
  const top = r.top + 12 + bob;
  const hipY = r.bottom - 18;
  const cap = typeof ea2_capsule === 'function' ? ea2_capsule : null;
  if (cap) {
    // back arm: limp, swinging opposite the near leg
    const gait = typeof ea2_gait === 'function' ? ea2_gait(t, state) : { ph: 0, amt: 0 };
    const bsh = [r.centerx - f * 2 + tilt, top + 9];
    const sw = Math.sin(gait.ph) * gait.amt * 30 + (state === 'windup' ? -30 * q : 0);
    const bel = pt(bsh, 95 + sw, 8, f), bha = pt(bel, 80 + sw * 1.3, 8, f);
    const bc = flash ? PAL.WHITE : scaleCol(body, 0.7);
    cap(bsh, bel, 2.6, 2.1, bc); cap(bel, bha, 2.1, 1.8, bc);
  }
  // hunched torso + torn cloak
  poly(body, [[r.centerx - 9, hipY], [r.centerx + 9, hipY],
    [r.centerx + f * 6 + tilt, top + 6], [r.centerx - f * 6 + tilt, top]]);
  poly(cloth, [[r.centerx - f * 4 + tilt, top], [r.centerx - f * 12, hipY + 6],
    [r.centerx - f * 8, hipY + 2], [r.centerx - f * 10, hipY + 10], [r.centerx - f * 2, hipY]]);
  // head (leaning forward)
  const head = [r.centerx + f * 7 + tilt, top + 2];
  circle(body, head[0], head[1], 8);
  circle(dark, head[0], head[1], 8, 1);
  _artEyes([[head[0] + f * 3, head[1] - 1]], eyeCol, 2 + Math.trunc(q * 1.5), eyeGlow);
  // weapon: rusty short sword
  const sh = [r.centerx + f * 4 + tilt, top + 10];
  let ang;
  if (state === 'windup') ang = -40 - 90 * easeOut(q);
  else if (state === 'attack') {
    const p = clamp01(t / 0.18);
    ang = -130 + 200 * easeOut(p);
    _swingTrail(sh, -130, ang, 30, f, [220, 210, 200], Math.trunc(140 * (1 - p * 0.5)), 0.45);
  } else if (state === 'recover') ang = 70;
  else if (state === 'stagger') ang = 100;
  else ang = 40 + Math.sin(t * 3) * 5;
  const hand = pt(sh, ang, 8, f);
  const blade = flash ? PAL.WHITE : [150, 120, 100];
  const tip = pt(hand, ang, 24, f);
  if (cap) {
    const elbow = pt(sh, ang + 25, 5, f);
    cap(sh, elbow, 3, 2.5, body); cap(elbow, hand, 2.5, 2.3, body);
    cap(hand, tip, 2.0, 0.6, blade);
    line(flash ? PAL.WHITE : [90, 70, 60], pt(hand, ang + 90, 4, f), pt(hand, ang - 90, 4, f), 2);  // crossguard
    circle(body, hand[0], hand[1], 2.6);
  } else {
    line(body, sh, hand, 3);
    line(blade, hand, tip, 3);
  }
  if (state === 'windup' && q > 0.3) glowAdd(tip[0], tip[1], 12 + 10 * q, [90, 90, 90], q);
}

function _artDrawArcher(r, f, state, t, q, body, dark, cloth, eyeCol, eyeGlow, tilt, bob, flash) {
  _artLegs(r, f, dark, state, t, 5);
  const top = r.top + 8 + bob;
  const hipY = r.bottom - 18;
  const cx = r.centerx;
  poly(body, [[cx - 7, hipY], [cx + 7, hipY], [cx + 5 + tilt, top + 12], [cx - 5 + tilt, top + 12]]);
  // hood
  const head = [cx + tilt + f, top + 6];
  poly(cloth, [[head[0] - 9, head[1] + 8], [head[0] - 7, head[1] - 6], [head[0] - f * 4, head[1] - 12],
    [head[0] + 8, head[1] - 4], [head[0] + 9, head[1] + 8]]);
  circle(flash ? PAL.WHITE : [20, 16, 24], head[0] + f * 2, head[1] + 1, 5);
  _artEyes([[head[0] + f * 4, head[1]]], eyeCol, 2 + Math.trunc(q * 1.5), eyeGlow);
  // quiver
  rect(flash ? PAL.WHITE : PAL.WOOD, cx - f * 9 - 2, top + 12, 5, 16);
  // bow
  const sh = [cx + f * 4 + tilt, top + 18];
  const bowX = sh[0] + f * 12;
  const bowTop = [bowX - f * 3, sh[1] - 15];
  const bowBot = [bowX - f * 3, sh[1] + 15];
  const bowCol = flash ? PAL.WHITE : [130, 96, 66];
  arc(bowCol, f > 0 ? bowX - 10 : bowX - 4, sh[1] - 16, 14, 32,
    f > 0 ? -Math.PI / 2 : Math.PI / 2, f > 0 ? Math.PI / 2 : 3 * Math.PI / 2, 3);
  let pull = 0;
  if (state === 'windup') pull = Math.trunc(12 * easeOut(q));
  const stringMid = [bowX - f * (3 + pull), sh[1]];
  line([200, 190, 170], bowTop, stringMid, 1);
  line([200, 190, 170], bowBot, stringMid, 1);
  if (typeof ea2_capsule === 'function') {
    // bow arm to the grip, draw arm bent back to the string
    const grip = [bowX - f * 1, sh[1]];
    ea2_capsule([sh[0] + f, sh[1] - 2], grip, 2.6, 2.1, body);
    circle(body, grip[0], grip[1], 2.4);
    const elbow = [sh[0] - f * (2 + pull * 0.5), sh[1] - 3];
    ea2_capsule([sh[0] - f, sh[1]], elbow, 2.6, 2.2, scaleCol(body, flash ? 1 : 0.85));
    ea2_capsule(elbow, stringMid, 2.2, 1.9, scaleCol(body, flash ? 1 : 0.85));
  } else line(body, sh, stringMid, 3);
  if (state === 'windup') {
    const tip = [bowX + f * 8, sh[1]];
    line([190, 170, 140], stringMid, tip, 2);
    glowAdd(tip[0], tip[1], 10 + 16 * q, [120, 110, 100], q);
    circle(PAL.EYE_WARN, tip[0], tip[1], 2);
    // aim line (second half)
    if (q > 0.5) {
      const ln = Math.trunc(120 * (q - 0.5) * 2);
      for (let i = 0; i < ln; i += 10) line([120, 60, 60], [tip[0] + f * i, tip[1]], [tip[0] + f * (i + 4), tip[1]], 1);
    }
  }
}

function _artDrawKnight(r, f, state, t, q, body, dark, cloth, eyeCol, eyeGlow, tilt, bob, flash) {
  const armor = flash ? PAL.WHITE : PAL.IRON;
  const armorL = flash ? PAL.WHITE : PAL.IRON_LIGHT;
  _artLegs(r, f, armor, state, t, 9, 1.4);
  const cx = r.centerx;
  const top = r.top + 16 + bob;
  const hipY = r.bottom - 20;
  // tabard + torso
  const torso = new R(0, 0, 26, hipY - top);
  torso.centerx = cx + Math.floor(tilt / 2); torso.bottom = hipY + 2;
  rectR(armor, torso, 0, 5);
  rectR(armorL, torso, 2, 5);
  const th = Math.floor(tilt / 2);
  poly(cloth, [[cx - 6 + th, top + 8], [cx + 6 + th, top + 8], [cx + 5, hipY + 10], [cx - 5, hipY + 10]]);
  // pauldrons
  for (const s of [-1, 1]) ellipse(armorL, cx + s * 12 - 8 + tilt, top - 2, 16, 10);
  // helm
  const helm = new R(0, 0, 18, 20);
  helm.centerx = cx + tilt + f * 2; helm.bottom = top + 2;
  rectR(armor, helm, 0, 6);
  rectR(armorL, helm, 2, 6);
  line(armorL, [helm.centerx, helm.top - 5], [helm.centerx, helm.top + 2], 3);  // crest
  const slitY = helm.top + 8;
  line(flash ? PAL.WHITE : [16, 12, 18], [helm.centerx - 1, slitY], [helm.centerx + f * 9, slitY], 3);
  _artEyes([[helm.centerx + f * 4, slitY]], eyeCol, 2 + Math.trunc(q * 2), eyeGlow);
  // great axe / hammer
  const sh = [cx + f * 6 + tilt, top + 6];
  let ang;
  if (state === 'windup') ang = -60 - 70 * easeOut(q);       // raise overhead
  else if (state === 'attack') {
    const p = clamp01(t / 0.22);
    ang = -130 + 215 * easeOut(p);
    _swingTrail(sh, -130, ang, 44, f, PAL.EYE_HEAVY, Math.trunc(130 * (1 - p * 0.4)), 0.5);
  } else if (state === 'recover') ang = 85;
  else if (state === 'stagger') ang = 110;
  else ang = 50 + Math.sin(t * 2.5) * 3;
  const hand = pt(sh, ang, 10, f);
  const shaftEnd = pt(hand, ang, 40, f);
  if (typeof ea2_capsule === 'function') {
    const elbow = pt(sh, ang + 30, 6, f);
    ea2_capsule(sh, elbow, 4.6, 3.8, armor); ea2_capsule(elbow, hand, 3.8, 3.4, armor);
    ea2_capsule(pt(hand, ang, -6, f), shaftEnd, 2.4, 2.0, flash ? PAL.WHITE : PAL.WOOD);
    circle(armorL, hand[0], hand[1], 4.2);   // gauntlet
    circle(armor, hand[0], hand[1], 2.6);
  } else {
    line(armor, sh, hand, 5);
    line(flash ? PAL.WHITE : PAL.WOOD, pt(hand, ang, -6, f), shaftEnd, 4);
  }
  // axe head
  const back = pt(shaftEnd, ang, -10, f);
  const hb = [pt(shaftEnd, ang + 90, 10, f), pt(shaftEnd, ang + 90, -10, f),
    pt(back, ang + 90, -14, f), pt(back, ang + 90, 14, f)];
  poly(flash ? PAL.WHITE : PAL.STEEL, hb);
  poly(armorL, hb, 1);
  if (state === 'windup') glowAdd(shaftEnd[0], shaftEnd[1], 16 + 22 * q, [130, 60, 16], q);
  if (state === 'recover') {
    // ground hit: dust
    for (let i = 0; i < 4; i++) circle(PAL.MUTED, Math.trunc(shaftEnd[0] + (i - 1.5) * 7), r.bottom - 3, 2);
  }
}

/** Arrow at (x, y) flying with velocity (vx, vy). */
function drawArrow(x, y, vx, vy) {
  const sp = Math.hypot(vx, vy) || 1.0;
  const dx = vx / sp, dy = vy / sp;
  const L = 22;
  const tail = [x - dx * L, y - dy * L];
  const nx = -dy, ny = dx;
  // trail
  const tl = [x - dx * (L + 26), y - dy * (L + 26)];
  line([70, 50, 50], tail, tl, 1);
  line([170, 140, 110], [x, y], tail, 2);
  poly(PAL.STEEL, [[x + dx * 6, y + dy * 6], [x + nx * 4, y + ny * 4], [x - nx * 4, y - ny * 4]]);
  for (const s of [-1, 1]) {
    line([200, 70, 70], [tail[0] + dx * 5, tail[1] + dy * 5],
      [tail[0] + nx * 4 * s - dx * 2, tail[1] + ny * 4 * s - dy * 2], 2);
  }
  glowAdd(x, y, 10, [60, 40, 30], 0.7);
}

// ---------------------------------------------------------------------------
// World objects
// ---------------------------------------------------------------------------
function drawBonfire(r, time) {
  const cx = r.centerx, by = r.bottom;
  const flick = 0.9 + 0.1 * Math.sin(time * 9) + 0.05 * Math.sin(time * 21);
  glowAdd(cx, by - 22, 130 * flick, [70, 30, 10], 0.9);
  glowAdd(cx, by - 18, 50 * flick, [140, 70, 20], 1.0);
  // ring of fire-blackened stones
  { const ec = _artEnvCols(_artTheme, _artDeep), st = lerpCol(ec.face, ec.top, 0.3), sd = lerpCol(ec.face, ec.far, 0.3);
    for (let i = 0; i < 7; i++) { const sx = r.x - 12 + i * (r.w + 24) / 6, sw = 9 + hh(i * 3) * 5;
      poly(sd, [[sx - sw / 2, by], [sx - sw * 0.4, by - 6 - hh(i) * 3], [sx + sw * 0.3, by - 8 - hh(i * 5) * 3], [sx + sw / 2, by]]);
      line(st, [sx - sw * 0.4, by - 6 - hh(i) * 3], [sx + sw * 0.3, by - 8 - hh(i * 5) * 3], 1); } }
  // ash mound
  ellipse([60, 54, 62], r.x - 6, by - 10, r.w + 12, 14);
  ellipse([90, 82, 88], r.x - 2, by - 12, r.w + 4, 8);
  // bone pile
  const bones = [[-16, -4, -2, -9], [2, -10, 16, -4], [-12, -8, 6, -13], [-4, -14, 12, -9]];
  for (const [x1, y1, x2, y2] of bones) _bone([cx + x1, by + y1], [cx + x2, by + y2], PAL.BONE_DARK, 3);
  drawSkullIcon(cx - 13, by - 9, 'wanderer', PAL.EMBER, 1, 5);
  // planted sword (bent, tilted)
  const hilt = [cx + 3, by - 44];
  const tip = [cx - 1, by - 8];
  line([110, 100, 96], hilt, tip, 4);
  line([60, 50, 50], [hilt[0] - 7, hilt[1] + 6], [hilt[0] + 7, hilt[1] + 5], 3);
  line(PAL.WOOD, [hilt[0] + 1, hilt[1] - 8], hilt, 3);
  circle(PAL.GOLD, hilt[0] + 1, hilt[1] - 9, 2);
  // flames
  _flame([cx - 6, by - 8], 12, 26 * flick, time, 1);
  _flame([cx + 7, by - 8], 11, 22 * flick, time, 4);
  _flame([cx, by - 8], 16, 34 * flick, time, 2);
  // sparks
  for (let i = 0; i < 7; i++) {
    const p = _artMod(time * (0.6 + 0.3 * hh(i)) + hh(i * 3), 1.0);
    const sx = cx + Math.sin(time * 3 + i * 1.9) * (4 + p * 14);
    const sy = by - 20 - p * 70;
    rect(lerpCol(PAL.GOLD, [90, 30, 14], p), Math.trunc(sx), Math.trunc(sy), 2, 2);
  }
}

function drawDoor(r, isOpen, descend, time) {
  const cx = r.centerx;
  const archR = Math.floor(r.w / 2);
  const inner = r.inflate(-12, -8).move(0, 4);
  // gothic stone surround in the floor's stone: pointed hood, pilasters with capitals, voussoirs, skull keystone
  const ec = _artEnvCols(_artTheme, _artDeep), ST = lerpCol(ec.face, ec.top, 0.38), STL = lerpCol(ec.top, [255, 255, 255], 0.08), STD = lerpCol(ec.face, ec.far, 0.35);
  const frame = new R(r.x - 6, r.y + archR - 6, r.w + 12, r.h - archR + 6);
  _artPath(STD, undefined, g => { _artArchTo(g, r.x - 20, r.w + 40, r.y + archR + 10, true); g.lineTo(r.right + 20, r.bottom); g.lineTo(r.x - 20, r.bottom); g.closePath(); });
  rectR(ST, frame);
  circle(ST, cx, r.y + archR, archR + 6);
  for (const px of [r.x - 18, r.right + 6]) {
    rect(ST, px, r.y + archR - 4, 12, r.h - archR + 4); rect(STD, px + 8, r.y + archR - 4, 4, r.h - archR + 4);
    line(STL, [px, r.y + archR - 4], [px, r.bottom], 1);
    rect(STL, px - 3, r.y + archR - 8, 18, 5); rect(ST, px - 3, r.bottom - 8, 18, 8);
  }
  for (let y = frame.y + 14; y < frame.bottom; y += 18) {
    line(STD, [frame.x, y], [frame.x + 5, y], 2);
    line(STD, [frame.right - 6, y], [frame.right - 1, y], 2);
  }
  G.beginPath(); _artArchTo(G, r.x - 20, r.w + 40, r.y + archR + 10, true); G.strokeStyle = rgb(STL); G.lineWidth = 2; G.stroke();
  for (let a = 0.25; a < Math.PI; a += Math.PI / 7) line(STD, [cx + Math.cos(a) * (archR - 1), r.y + archR - Math.sin(a) * (archR - 1)], [cx + Math.cos(a) * (archR + 6), r.y + archR - Math.sin(a) * (archR + 6)], 1);
  circle(STL, cx, r.y + archR, archR + 6, 2);
  poly(STL, [[cx - 7, r.y - 10], [cx + 7, r.y - 10], [cx + 5, r.y + 6], [cx - 5, r.y + 6]]);
  _artMiniSkull(cx, r.y - 3, 4, lerpCol(STL, ART_BONE_D, 0.5), STD);

  const opening = (col) => {
    rect(col, inner.x, inner.y + archR - 6, inner.w, inner.h - archR + 6);
    circle(col, cx, inner.y + archR - 6 + 0, Math.floor(inner.w / 2));
  };

  if (!isOpen) {
    opening(descend ? [22, 12, 34] : [10, 8, 14]);
    if (descend) glowAdd(cx, r.bottom - 30, 40, [30, 16, 50], 0.6);
    // iron bars
    for (let x = inner.x + 5; x < inner.right; x += 9) {
      const topY = inner.y + archR - 6 - Math.trunc(Math.sqrt(Math.max(0, (inner.w / 2) ** 2 - (x - cx) ** 2)));
      line(PAL.IRON, [x, topY + 2], [x, r.bottom - 1], 3);
      line(PAL.IRON_LIGHT, [x - 1, topY + 2], [x - 1, r.bottom - 1], 1);
      poly(PAL.IRON_LIGHT, [[x - 3, r.bottom], [x + 2, r.bottom], [x, r.bottom - 5]]);
    }
    for (const y of [r.y + 45, r.y + 80]) line(PAL.IRON, [inner.x, y], [inner.right, y], 4);
    // lock: red eye
    const lock = new R(0, 0, 14, 14);
    lock.centerx = cx; lock.centery = r.y + 62;
    rectR(PAL.IRON, lock, 0, 3);
    rectR(PAL.IRON_LIGHT, lock, 1, 3);
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    circle(lerpCol([120, 30, 30], PAL.EYE_RED, pulse), lock.centerx, lock.centery, 3);
    glowAdd(lock.centerx, lock.centery, 14, [90, 20, 20], pulse);
    return;
  }

  const pulse = 0.5 + 0.5 * Math.sin(time * 2.5);
  if (descend) {
    opening([30, 16, 52]);
    // descending stairs (perspective)
    for (let i = 0; i < 6; i++) {
      const k = i / 6;
      const y = inner.bottom - 6 - i * 9;
      const w = inner.w * (0.95 - k * 0.6);
      rect(lerpCol([110, 80, 170], [40, 24, 70], k), cx - w / 2, y, w, 4);
    }
    // swirling soul particles
    for (let i = 0; i < 10; i++) {
      const a = time * 1.8 + i * Math.PI * 2 / 10;
      const rr = 12 + 8 * Math.sin(time * 2 + i);
      const px = cx + Math.cos(a) * rr;
      const py = r.y + 44 + Math.sin(a) * rr * 0.6;
      circle(lerpCol(PAL.VOID, PAL.WHITE, 0.3 * (i % 3)), Math.trunc(px), Math.trunc(py), 2);
    }
    glowAdd(cx, r.y + 50, 70 + 10 * pulse, [60, 40, 100], 0.9);
    // down arrows
    for (let j = 0; j < 2; j++) {
      const oy = r.y + 70 + j * 10 + Math.trunc(4 * _artMod(time * 2, 1.0));
      lines(PAL.VOID, false, [[cx - 6, oy], [cx, oy + 5], [cx + 6, oy]], 2);
    }
  } else {
    opening([64, 50, 40]);
    // warm light gradient, limited to the rectangular part below the arch (pygame area= mask)
    const y0 = inner.y + archR - 6;
    const rows = inner.h - archR + 6;
    for (let i = 0; i < Math.min(rows, inner.h); i++) {
      const a = Math.trunc(160 * (1 - i / inner.h) * (0.6 + 0.4 * pulse));
      rect(PAL.BONE, inner.x, y0 + i, inner.w, 1, 0, 0, a);
    }
    glowAdd(cx, r.y + 55, 70 + 12 * pulse, [70, 60, 40], 0.9);
    // raised portcullis tips
    for (let x = inner.x + 5; x < inner.right; x += 9) {
      poly(PAL.IRON, [[x - 2, r.y + archR - 2], [x + 2, r.y + archR - 2], [x, r.y + archR + 5]]);
    }
    // drifting dust
    for (let i = 0; i < 6; i++) {
      const p = _artMod(time * 0.4 + hh(i), 1.0);
      const px = inner.x + 4 + hh(i * 7) * (inner.w - 8);
      const py = r.bottom - 8 - p * (inner.h - 20);
      rect(PAL.BONE, Math.trunc(px), Math.trunc(py), 2, 2);
    }
  }
}

function drawPedestal(r, skullKey, color, time) {
  const cx = r.centerx;
  const base = new R(r.x - 4, r.bottom - 8, r.w + 8, 8);
  const col = new R(r.x + 8, r.y + 10, r.w - 16, r.h - 18);
  const cap = new R(r.x, r.y + 4, r.w, 8);
  rectR(PAL.STONE, base);
  rectR(PAL.STONE, col);
  rectR(PAL.STONE_LIGHT, cap);
  line(PAL.STONE_LIGHT, [base.x, base.y], [base.right - 1, base.y], 1);
  for (let y = col.y + 6; y < col.bottom; y += 7) line([60, 54, 68], [col.x + 2, y], [col.right - 3, y], 1);
  if (!skullKey) {
    // empty: faint dead dust
    circle([90, 84, 96], cx, cap.y - 1, 3);
    return;
  }
  const bob = Math.sin(time * 2.2) * 4;
  const sc = [cx, r.y - 18 + bob];
  // light column
  for (let i = 0; i < 60; i++) {
    const a = Math.trunc(70 * (i / 60));
    rect(color, r.x + r.w * 0.2, cap.y - 60 + i, r.w * 0.6, 1, 0, 0, a);
  }
  glowAdd(sc[0], sc[1], 40 + 6 * Math.sin(time * 3), scaleCol(color, 0.35), 1.0);
  drawSkullIcon(sc[0], sc[1], skullKey, color, 1, 12);
  // orbiting particles
  for (let i = 0; i < 4; i++) {
    const a = time * 2 + i * Math.PI * 2 / 4;
    const px = sc[0] + Math.cos(a) * 18;
    const py = sc[1] + Math.sin(a) * 6;
    rect(color, Math.trunc(px), Math.trunc(py), 2, 2);
  }
}

function drawSoulCache(r, time) {
  const cx = r.centerx, cy = r.centery;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3);
  glowAdd(cx, cy, 36 + 6 * pulse, [60, 44, 90], 0.9);
  const box = r.inflate(-2, -8).move(0, 4);
  rectR([54, 40, 46], box, 0, 3);
  // lid
  const lid = new R(box.x - 2, box.y - 6, box.w + 4, 8);
  rectR([70, 52, 58], lid, 0, 3);
  rectR(PAL.GOLD, lid, 1, 3);
  rectR(PAL.GOLD, box, 1, 3);
  // corner studs
  for (const [x, y] of [[box.left, box.bottom], [box.right, box.bottom]]) {
    circle(PAL.GOLD, x + (x === box.left ? 2 : -3), y - 3, 2);
  }
  // centre gem
  const gem = [[cx, cy - 3], [cx + 5, cy + 3], [cx, cy + 9], [cx - 5, cy + 3]];
  poly(lerpCol(PAL.VOID, PAL.WHITE, pulse * 0.4), gem);
  poly(PAL.GOLD, gem, 1);
  glowAdd(cx, cy + 3, 12 + 6 * pulse, [70, 50, 110], 1.0);
  // soul wisps leaking from the lid
  for (let i = 0; i < 3; i++) {
    const p = _artMod(time * 0.7 + i / 3, 1.0);
    const px = cx + (i - 1) * 8 + Math.sin(time * 4 + i) * 3;
    const py = lid.y - p * 22;
    circle(lerpCol(PAL.VOID, [40, 30, 60], p), Math.trunc(px), Math.trunc(py), p < 0.6 ? 2 : 1);
  }
}

function drawBloodstain(x, y, time) {
  x = Math.trunc(x); y = Math.trunc(y);
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
  glowAdd(x, y - 6, 34 + 12 * pulse, [110, 16, 24], 0.8 + 0.2 * pulse);
  // stain spread on the ground
  const w = 30 + Math.trunc(4 * pulse);
  ellipse([110, 24, 32], x - Math.floor(w / 2), y - 4, w, 7);
  ellipse(PAL.BLOOD, x - Math.floor(w / 3), y - 3, Math.floor(w * 2 / 3), 5);
  for (let i = 0; i < 5; i++) {
    const dx = Math.trunc((hh(i * 3) - 0.5) * 40);
    circle([130, 28, 36], x + dx, y + Math.trunc(hh(i * 5) * 3) - 1, 1 + i % 2);
  }
  // rising red motes
  for (let i = 0; i < 6; i++) {
    const p = _artMod(time * 0.6 + i / 6, 1.0);
    const px = x + Math.sin(time * 2 + i * 1.7) * (4 + 6 * p);
    const py = y - 4 - p * 34;
    rect(lerpCol([255, 90, 100], [90, 20, 30], p), Math.trunc(px), Math.trunc(py), 2, 2);
  }
}

// ---------------------------------------------------------------------------
// Lighting: a darkness layer multiplied over the room, with warm light holes
// ---------------------------------------------------------------------------
// Game.drawWorld collects lights each frame (artLightBegin / artLight), then artLightApply()
// multiplies a half-resolution light map over everything drawn so far. Enemies, the player,
// projectiles and telegraphs are drawn AFTER it, so they are never dimmed.
const ART_LM_PAD = 24, ART_LM_K = 0.5, ART_LM_UPK = 3;
const _artLights = [];
const _artLightSprites = new Map();
let _artLM = null, _artLMUp = null, _artVig = null;
function _artLightSprite(col) {
  const key = col.join(',');
  let c = _artLightSprites.get(key);
  if (!c) {
    const g = makeLayer(128, 128), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, rgba(col, 255)); gr.addColorStop(0.22, rgba(col, 205)); gr.addColorStop(0.5, rgba(col, 95));
    gr.addColorStop(0.78, rgba(col, 26)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    c = g.canvas; _artLightSprites.set(key, c);
    if (_artLightSprites.size > 80) _artLightSprites.clear();
  }
  return c;
}
function _artVignette() {
  if (!_artVig) {
    const g = makeLayer(320, 180), gr = g.createRadialGradient(160, 96, 40, 160, 96, 200);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.55, '#f2f0f4'); gr.addColorStop(1, '#6a6470');
    g.fillStyle = gr; g.fillRect(0, 0, 320, 180); _artVig = g.canvas;
  }
  return _artVig;
}
function artLightBegin() { _artLights.length = 0; for (const l of _artBgLights) _artLights.push(l); } // background emissives (drawBackground) seed the pass
/** A light at screen (x, y), radius r, colour col, strength k (0..1). */
function artLight(x, y, r, col, k = 1) {
  if (k <= 0.01 || r < 4 || x + r < -40 || x - r > W + 40 || y + r < -40 || y - r > H + 40) return;
  _artLights.push([x, y, r, col, Math.min(1, k)]);
}
// Gradients whose stops and endpoints depend only on constants or the theme are built once and
// reused: a CanvasGradient lives in user space, so it is unaffected by the transform or the
// context it is filled on. key must capture every input of make().
const _artGrads = new Map();
/** Returns the cached gradient for key, creating it with make(G) on first use. */
function artGradCached(key, make) {
  let gr = _artGrads.get(key);
  if (!gr) {
    if (_artGrads.size > 300) _artGrads.clear();
    gr = make(G); _artGrads.set(key, gr);
  }
  return gr;
}
/** One light shaft in 2 px cells: stepped edges with a ragged rim, fading downwards in 9 flat bands. s as in artShafts. */
function artPixelShaft(s, col) {
  for (let b = 0; b < 9; b++) {
    const p = (b + 0.5) / 9, k = p < 0.7 ? 0.22 - 0.16 * p / 0.7 : 0.06 * (1 - p) / 0.3;
    G.fillStyle = rgb(scaleCol(col, k)); G.beginPath();
    for (let y = b * 60; y < b * 60 + 60; y += 6) {
      const q = (y + 20) / (H + 20), rag = (y / 6) & 1 ? 2 : 0, l = Math.round(lerp(s[0], s[2], q) / 2) * 2 + rag, r = Math.round(lerp(s[1], s[3], q) / 2) * 2 - rag;
      G.rect(l, y, r - l, 6);
    }
    G.fill();
  }
}
/** Multiply the darkness (with its light holes) over G, then add the volumetric shafts. */
function artLightApply(time, shafts) {
  const th = _artTheme, dark = clamp01(tune.pr_dark) * (1 + _artDeep * 0.1);
  const lw = Math.ceil((W + ART_LM_PAD * 2) * ART_LM_K), lh = Math.ceil((H + ART_LM_PAD * 2) * ART_LM_K);
  if (!_artLM) _artLM = makeLayer(lw, lh);
  const L = _artLM;
  L.setTransform(1, 0, 0, 1, 0, 0); L.globalAlpha = 1; L.globalCompositeOperation = 'source-over';
  L.fillStyle = rgb(lerpCol([255, 255, 255], th.ambient, Math.min(1, dark))); L.fillRect(0, 0, lw, lh);
  L.setTransform(ART_LM_K, 0, 0, ART_LM_K, ART_LM_PAD * ART_LM_K, ART_LM_PAD * ART_LM_K);
  L.globalCompositeOperation = 'lighter';
  for (const [x, y, r, col, k] of _artLights) { L.globalAlpha = k; L.drawImage(_artLightSprite(col), x - r, y - r, r * 2, r * 2); }
  const sk = clamp01(tune.pr_shafts);
  if (shafts && sk > 0) {
    L.fillStyle = artGradCached('shaftL|' + th.shaft + '|' + H, () => {
      const gr = L.createLinearGradient(0, -20, 0, H);
      gr.addColorStop(0, rgba(th.shaft, 120)); gr.addColorStop(0.6, rgba(th.shaft, 40)); gr.addColorStop(1, rgba(th.shaft, 0));
      return gr;
    });
    for (const s of shafts) {
      L.globalAlpha = s[4] * sk;
      L.beginPath(); L.moveTo(s[0], -20); L.lineTo(s[1], -20); L.lineTo(s[3], H); L.lineTo(s[2], H); L.closePath(); L.fill();
    }
  }
  L.globalAlpha = 1; L.globalCompositeOperation = 'multiply';
  L.drawImage(_artVignette(), -ART_LM_PAD, -ART_LM_PAD, W + ART_LM_PAD * 2, H + ART_LM_PAD * 2);
  // Multiply it over the room. A smooth upscale straight to a large screen is the costliest blit of
  // the frame, so it goes in two steps: smooth up to 1/ART_LM_UPK of the screen, then a plain
  // (nearest) blit. The light map is soft, so the picture differs by at most 2/255.
  const vw = W + ART_LM_PAD * 2, vh = H + ART_LM_PAD * 2, m = G.getTransform(), sc = m.a;
  G.save();
  G.globalCompositeOperation = 'multiply';
  if (m.b === 0 && m.c === 0 && sc / ART_LM_K >= ART_LM_UPK * 1.25) {
    const uw = Math.ceil(vw * sc / ART_LM_UPK), uh = Math.ceil(vh * sc / ART_LM_UPK);
    if (!_artLMUp || _artLMUp.canvas.width !== uw || _artLMUp.canvas.height !== uh) _artLMUp = makeLayer(uw, uh);
    const U = _artLMUp;
    U.setTransform(1, 0, 0, 1, 0, 0); U.globalCompositeOperation = 'copy'; U.imageSmoothingEnabled = true;
    U.drawImage(L.canvas, 0, 0, lw, lh, 0, 0, lw / ART_LM_K * sc / ART_LM_UPK, lh / ART_LM_K * sc / ART_LM_UPK);
    G.imageSmoothingEnabled = false;
    G.drawImage(U.canvas, -ART_LM_PAD, -ART_LM_PAD, uw * ART_LM_UPK / sc, uh * ART_LM_UPK / sc);
    G.imageSmoothingEnabled = true;
  } else G.drawImage(L.canvas, -ART_LM_PAD, -ART_LM_PAD, vw, vh);
  // volumetric haze in the shafts (additive, faint)
  if (shafts && sk > 0) {
    G.globalCompositeOperation = 'lighter';
    const gr = artGradCached('shaftG|' + th.shaft + '|' + H, g => {
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, rgba(scaleCol(th.shaft, 0.22), 255)); gr.addColorStop(0.7, rgba(scaleCol(th.shaft, 0.06), 255)); gr.addColorStop(1, 'rgba(0,0,0,0)');
      return gr;
    });
    G.fillStyle = gr;
    for (const s of shafts) {
      G.globalAlpha = s[4] * sk * 0.55;
      if (window.PX_ONLY) artPixelShaft(s, th.shaft);
      else { G.beginPath(); G.moveTo(s[0], -20); G.lineTo(s[1], -20); G.lineTo(s[3], H); G.lineTo(s[2], H); G.closePath(); G.fill(); }
      // dust glinting in the beam
      for (let i = 0; i < 6; i++) {
        const p = _artMod(time * 0.05 + hh(i * 7 + (s[0] | 0)) , 1), yy = p * H * 0.85;
        const xx = lerp(lerp(s[0], s[2], p), lerp(s[1], s[3], p), hh(i * 13 + 3)) + Math.sin(time + i) * 4;
        G.fillStyle = rgba(th.shaft, 120 * Math.sin(p * Math.PI)); if (window.PX_ONLY) G.fillRect(Math.round(xx / 2) * 2, Math.round(yy / 2) * 2, 2, 2); else G.fillRect(xx, yy, 1.5, 1.5);
        G.fillStyle = gr;
      }
    }
  }
  G.restore();
}

// ---------------------------------------------------------------------------
// Fog near the floor
// ---------------------------------------------------------------------------
const _artFogCache = new Map();
function _artFogTex(th) {
  let c = _artFogCache.get(th.key);
  if (!c) {
    const g = makeLayer(1024, 170), spr = _artLightSprite(th.fog);
    for (let i = 0; i < 54; i++) {
      const x = hh(i * 7 + 1) * 1024, y = 60 + hh(i * 11 + 2) * 80, rx = 70 + 110 * hh(i * 13), ry = 16 + 26 * hh(i * 17);
      g.globalAlpha = 0.25 + 0.35 * hh(i * 19);
      for (const ox of [-1024, 0, 1024]) g.drawImage(spr, x + ox - rx, y - ry, rx * 2, ry * 2);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in';
    const gr = g.createLinearGradient(0, 0, 0, 170);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.45, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0.5)');
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 170);
    c = g.canvas; _artFogCache.set(th.key, c);
  }
  return c;
}
/** One scrolling fog band with its top at y. */
function artFog(cam, time, y, factor, alpha, drift) {
  const a = alpha * tune.pr_fog; if (a <= 0) return;
  const tex = _artFogTex(_artTheme), ox = _artMod(cam * factor + time * drift, 1024);
  G.save(); G.globalAlpha = Math.min(1, a);
  G.drawImage(tex, -ox, y); G.drawImage(tex, 1024 - ox, y);
  G.restore();
}

// ---------------------------------------------------------------------------
// UI kit: one panel style, framed bars, keycaps, spaced display type
// ---------------------------------------------------------------------------
const ART_UI = {
  ink: [12, 10, 16], iron: [88, 80, 98], ironHi: [140, 130, 150], bone: [214, 204, 180], boneDim: [150, 140, 122],
  panelTop: [36, 30, 46], panelBot: [17, 14, 23],
};
/** Text with optional letter spacing and a soft drop shadow. */
function artText(s, font, col, x, y, a = 255, align = 'center', spacing = 0, shadow = true) {
  G.save();
  G.font = font; G.textAlign = align; G.textBaseline = 'middle';
  const ls = 'letterSpacing' in G;
  if (spacing && ls) G.letterSpacing = spacing + 'px';
  const dx = spacing && ls && align === 'center' ? spacing / 2 : 0;
  if (shadow) { G.fillStyle = rgba([0, 0, 0], a * 0.7); G.fillText(s, x + dx, y + 2); }
  G.fillStyle = css(col, a); G.fillText(s, x + dx, y);
  G.restore();
}
const _artTextWs = new Map();
/** Width of s in font (cached: the HUD measures the same few labels every frame). */
function artTextW(s, font, spacing = 0) {
  const key = s + '\u0001' + font + '\u0001' + spacing;
  let w = _artTextWs.get(key);
  if (w === undefined) {
    G.save(); G.font = font; if (spacing && 'letterSpacing' in G) G.letterSpacing = spacing + 'px';
    w = G.measureText(s).width; G.restore();
    if (_artTextWs.size > 500) _artTextWs.clear();
    _artTextWs.set(key, w);
  }
  return w;
}
/** Ornamental rule: fading lines, a centre diamond and end dots. */
function artDivider(cx, y, w, col, a = 255) {
  for (const s of [-1, 1]) {
    G.fillStyle = artGradCached('div|' + cx + '|' + w + '|' + s + '|' + col + '|' + a, g => {
      const gr = g.createLinearGradient(cx, 0, cx + s * w / 2, 0);
      gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
      return gr;
    });
    G.fillRect(Math.min(cx + s * 9, cx + s * w / 2), y - 0.5, w / 2 - 9, 1);
    circle(col, cx + s * (w * 0.32), y, 1.5, 0, a * 0.7);
  }
  poly(col, [[cx, y - 5], [cx + 5, y], [cx, y + 5], [cx - 5, y]], 0, a);
  poly(ART_UI.ink, [[cx, y - 2], [cx + 2, y], [cx, y + 2], [cx - 2, y]], 0, a);
}
/** The game's panel: dark gradient slab, iron rim, inner bone hairline, corner studs. */
function artPanel(x, y, w, h, accent, a = 255) {
  rect(PAL.BLACK, x + 3, y + 6, w, h, 0, 10, a * 0.45);
  G.fillStyle = artGradCached('panel|' + y + '|' + h + '|' + a, g => {
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, rgba(ART_UI.panelTop, a * 0.96)); gr.addColorStop(1, rgba(ART_UI.panelBot, a * 0.96));
    return gr;
  });
  G.beginPath(); G.roundRect ? G.roundRect(x, y, w, h, 9) : G.rect(x, y, w, h); G.fill();
  rect(ART_UI.ink, x, y, w, h, 3, 9, a);
  rect(scaleCol(accent, 0.75), x + 2, y + 2, w - 4, h - 4, 1.5, 8, a);
  rect([255, 255, 255], x + 6, y + 6, w - 12, h - 12, 1, 5, a * 0.06);
  for (const [cx, cy] of [[x + 9, y + 9], [x + w - 9, y + 9], [x + 9, y + h - 9], [x + w - 9, y + h - 9]]) {
    poly(accent, [[cx, cy - 4], [cx + 4, cy], [cx, cy + 4], [cx - 4, cy]], 0, a);
    circle(ART_UI.ink, cx, cy, 1.2, 0, a);
  }
}
/** A small keycap with a label; returns its width. */
function artKeycap(x, y, label, a = 255, align = 'left') {
  const font = 'bold 12px ' + SANS;
  const w = Math.max(18, artTextW(label, font) + 10), h = 18;
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  rect(ART_UI.ink, x0, y - h / 2 + 2, w, h, 0, 4, a);
  rect([58, 52, 68], x0, y - h / 2, w, h - 1, 0, 4, a);
  rect([86, 78, 96], x0, y - h / 2, w, h - 1, 1, 4, a);
  textC(label, font, PAL.TEXT, x0 + w / 2, y - 0.5, a);
  return w;
}
/** Carved frame around a bar or slot (iron rim, dark shadow, bone highlight). */
function artFrame(x, y, w, h, rad, rim = ART_UI.iron, a = 255) {
  rect(ART_UI.ink, x - 3, y - 3, w + 6, h + 6, 0, rad + 3, a * 0.9);
  rect(rim, x - 2, y - 2, w + 4, h + 4, 1.5, rad + 2, a);
  line(scaleCol(rim, 1.5), [x + rad, y - 2], [x + w - rad, y - 2], 1, a * 0.6);
}
/** Framed, rounded bar. ratio and ghost are 0..1; flash 0..1 lights the rim; pulse 0..1 makes it throb. */
function artBar(x, y, w, h, ratio, ghost, col, opts = {}) {
  const rad = Math.min(h / 2, 6);
  const rim = opts.flash > 0 ? lerpCol(ART_UI.iron, opts.flashCol || [255, 240, 220], opts.flash) : (opts.rim || ART_UI.iron);
  artFrame(x, y, w, h, rad, rim);
  rect([18, 14, 22], x, y, w, h, 0, rad);
  if (ghost > ratio) rect(opts.ghostCol || [236, 196, 160], x, y, w * clamp01(ghost), h, 0, rad, 200);
  const fw = w * clamp01(ratio);
  if (fw > 0.5) {
    G.fillStyle = artGradCached('bar|' + col + '|' + y + '|' + h, g => {
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, rgb(lerpCol(col, [255, 255, 255], 0.28))); gr.addColorStop(0.45, rgb(col)); gr.addColorStop(1, rgb(scaleCol(col, 0.55)));
      return gr;
    });
    G.beginPath(); G.roundRect ? G.roundRect(x, y, fw, h, Math.min(rad, fw / 2)) : G.rect(x, y, fw, h); G.fill();
    rect([255, 255, 255], x + 2, y + 1, Math.max(0, fw - 4), 1, 0, 0, 70);
    if (opts.pulse > 0) rect([255, 255, 255], x, y, fw, h, 0, rad, 70 * opts.pulse);
  }
  // bone end caps
  for (const ex of [x - 4, x + w + 4]) {
    poly(ART_UI.boneDim, [[ex, y + h / 2 - 5], [ex + 3, y + h / 2], [ex, y + h / 2 + 5], [ex - 3, y + h / 2]]);
  }
}
/** Soul icon: a pale-gold ghost flame. */
function artSoulIcon(x, y, s, t, k = 0) {
  glowAdd(x, y, 26 * s * (1 + k * 0.6), [110, 80, 40], 0.7 + 0.3 * k);
  const sway = Math.sin(t * 5) * 2 * s;
  const outer = [[x - 7 * s, y + 3 * s], [x - 6 * s, y - 4 * s], [x - 1 * s + sway * 0.5, y - 9 * s], [x + sway, y - 15 * s],
    [x + 3 * s + sway * 0.4, y - 7 * s], [x + 7 * s, y - 2 * s], [x + 6 * s, y + 4 * s], [x, y + 8 * s]];
  poly(lerpCol([210, 150, 70], PAL.GOLD, 0.5 + 0.5 * k), outer);
  poly([255, 236, 180], [[x - 3.5 * s, y + 3 * s], [x - 2 * s, y - 3 * s], [x + sway * 0.6, y - 8 * s], [x + 3 * s, y - 1 * s], [x + 3 * s, y + 4 * s], [x, y + 5.5 * s]]);
  circle([40, 28, 20], x - 2 * s, y + 1 * s, 1.1 * s); circle([40, 28, 20], x + 1.6 * s, y + 1 * s, 1.1 * s);
}
/** Soft dark corners behind the HUD so it reads over bright rooms. */
let _artHudShadeC = null;
function artHudShade() {
  if (!_artHudShadeC) {
    const g = makeLayer(W, H);
    for (const [cx, cy, rx, ry, a] of [[0, 0, 360, 150, 0.62], [W, 0, 260, 110, 0.55], [0, H, 380, 110, 0.62], [W / 2, 0, 260, 70, 0.35]]) {
      g.save(); g.translate(cx, cy); g.scale(1, ry / rx);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      gr.addColorStop(0, `rgba(4,3,8,${a})`); gr.addColorStop(0.6, `rgba(4,3,8,${a * 0.6})`); gr.addColorStop(1, 'rgba(4,3,8,0)');
      g.fillStyle = gr; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
    }
    _artHudShadeC = g.canvas;
  }
  // copy only the four shaded corners: the rest of the layer is empty, and a full-screen blend
  // per frame was a large share of the HUD's cost at high render scales
  for (const [x, y, w, h] of _ART_HUD_SHADE_RECTS) G.drawImage(_artHudShadeC, x, y, w, h, x, y, w, h);
}
const _ART_HUD_SHADE_RECTS = [[0, 0, 360, 150], [360, 0, 340, 70], [700, 0, 260, 110], [0, 430, 380, 110]]; // 960x540 view; disjoint, cover every shaded pixel
/** Draw the controls line as keycaps + labels, centred at (cx, y). Items are separated by 3 spaces in the text. */
function artControls(line_, cx, y, a = 255) {
  const items = line_.split(/\s{2,}/).map(s => { const i = s.indexOf(' '); return [s.slice(0, i), s.slice(i + 1)]; });
  const font = '13px ' + SANS, gap = 16;
  const widths = items.map(([k, l]) => Math.max(18, artTextW(k, 'bold 12px ' + SANS) + 10) + 5 + artTextW(l, font));
  let x = cx - (widths.reduce((s, v) => s + v, 0) + gap * (items.length - 1)) / 2;
  items.forEach(([k, l], i) => {
    const kw = artKeycap(x, y, k, a);
    textC(l, font, PAL.MUTED, x + kw + 5, y, a, 'left');
    x += widths[i] + gap;
  });
}

// ---------------------------------------------------------------------------
// Screens: ash wipe, smoky text, title
// ---------------------------------------------------------------------------
/** Ash-wipe room transition. phase 'out' covers left to right, 'in' uncovers continuing the sweep. */
function artAshWipe(t, phase, time) {
  const p = easeInOut(clamp01(t));
  const e = lerp(-260, W + 260, p);
  const edgeX = y => e + (y - H / 2) * 0.28 + (hh(Math.floor(y / 18) + 11) - 0.5) * 56 + Math.sin(time * 9 + y * 0.05) * 6;
  const pts = [];
  for (let y = -20; y <= H + 20; y += 18) pts.push([edgeX(y), y]);
  const cover = phase === 'out' ? [[-50, -20], ...pts, [-50, H + 20]] : [[W + 50, -20], ...pts, [W + 50, H + 20]];
  poly([9, 7, 12], cover);
  // smouldering edge
  G.save(); G.globalCompositeOperation = 'lighter';
  lines([120, 44, 14], false, pts, 7, 140); lines([255, 140, 60], false, pts, 2, 220);
  G.restore();
  for (let i = 0; i < 70; i++) {
    const y = hh(i * 7) * H, d = hh(i * 13) * 90 * (0.4 + p);
    const x = edgeX(y) + (phase === 'out' ? d : -d);
    const ember = hh(i * 3) < 0.3;
    rect(ember ? lerpCol(PAL.EMBER, PAL.GOLD, hh(i)) : [120, 116, 130], x, y - d * 0.4, ember ? 2 : 3, ember ? 2 : 2, 0, 0, 255 * (1 - d / 140));
  }
}
const _artSmokeC = [];
function _artSmokePuff(i) {
  if (!_artSmokeC[i]) {
    const g = makeLayer(96, 96);
    for (let k = 0; k < 6; k++) {
      const x = 30 + hh(i * 9 + k) * 36, y = 30 + hh(i * 5 + k * 3) * 36, r = 14 + hh(i + k * 7) * 18;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(70,60,66,0.5)'); gr.addColorStop(1, 'rgba(70,60,66,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 96, 96);
    }
    _artSmokeC[i] = g.canvas;
  }
  return _artSmokeC[i];
}
/** Big display words revealed out of smoke (blur clears, spacing widens, puffs drift away). k: 0..1 reveal. */
function artSmokyWords(s, size, col, x, y, k, time, glowCol) {
  const kk = clamp01(k);
  // smoke behind
  for (let i = 0; i < 14; i++) {
    const a = (1 - kk * 0.55) * 0.9, sp = 1 + kk * 0.6;
    const px = x + (hh(i * 3) - 0.5) * size * 7 * sp + Math.sin(time * 0.4 + i) * 10, py = y + (hh(i * 5) - 0.5) * size * 1.1 - kk * 14 * hh(i);
    const sc = 1.2 + hh(i * 7) * 1.4;
    G.save(); G.globalAlpha = a * (0.5 + 0.5 * hh(i * 11)); G.drawImage(_artSmokePuff(i % 6), px - 48 * sc, py - 48 * sc, 96 * sc, 96 * sc); G.restore();
  }
  const font = 'bold ' + size + 'px ' + SERIF, spacing = 4 + 10 * easeOut(kk);
  G.save();
  if ('filter' in G) G.filter = `blur(${((1 - kk) * 10).toFixed(1)}px)`;
  if (glowCol) { G.shadowColor = rgba(glowCol, 200 * kk); G.shadowBlur = 24; }
  artText(s, font, col, x, y, 255 * Math.min(1, kk * 1.6), 'center', spacing, false);
  G.restore();
}

const _artLogoGlows = new Map();
/** The logo's shadow alone (rgb(255,120,40), blur 26 canvas px), padded 40 px, at the current scale. */
function _artLogoGlow(logo) {
  const m = G.getTransform(), k = Math.max(0.5, Math.round(Math.hypot(m.a, m.b) * 4) / 4);
  let c = _artLogoGlows.get(k);
  if (!c) {
    const g = makeLayer((logo._w + 80) * k, (logo._h + 80) * k), off = 10000;
    g.shadowColor = 'rgb(255,120,40)'; g.shadowBlur = 26; g.shadowOffsetX = off; // the logo itself lands off the canvas
    g.drawImage(logo, 40 * k - off, 40 * k, logo._w * k, logo._h * k);
    c = g.canvas; _artLogoGlows.set(k, c);
  }
  return c;
}
/** The title scene: layered crypt, the skeleton at its bonfire, drifting embers, the logo. */
let _artLogo = null;
function _artLogoCanvas() {
  if (_artLogo) return _artLogo;
  const w = 860, h = 150, g = makeLayer(w * SPRITE_K, h * SPRITE_K), old = setTarget(g);
  g.setTransform(SPRITE_K, 0, 0, SPRITE_K, 0, 0);
  g.font = 'bold 84px ' + SERIF; g.textAlign = 'center'; g.textBaseline = 'middle';
  if ('letterSpacing' in g) g.letterSpacing = '14px';
  const gr = g.createLinearGradient(0, 30, 0, 120);
  gr.addColorStop(0, '#f3ead6'); gr.addColorStop(0.5, '#d9c7a6'); gr.addColorStop(0.78, '#c9875a'); gr.addColorStop(1, '#8c3c1e');
  g.fillStyle = '#120c10'; g.fillText('ASHEN CRYPT', w / 2 + 7, h / 2 + 4);
  g.fillStyle = gr; g.fillText('ASHEN CRYPT', w / 2 + 7, h / 2);
  // weathered cracks: erase thin jagged lines through the letters
  g.globalCompositeOperation = 'destination-out'; g.strokeStyle = '#000'; g.lineWidth = 1.4;
  g.lineWidth = 1;
  for (let i = 0; i < 9; i++) {
    let x = 60 + hh(i * 7) * (w - 120), y = 48 + hh(i * 3) * 50;
    g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 3; s++) { x += (hh(i * 11 + s) - 0.5) * 12; y += 4 + hh(i * 5 + s) * 6; g.lineTo(x, y); }
    g.stroke();
  }
  setTarget(old);
  _artLogo = g.canvas; _artLogo._w = w; _artLogo._h = h; return _artLogo; // _w/_h: size in view pixels
}
let _artTitleFig = null;
function artDrawTitle(t, controlsLine, metaLine) {
  if (typeof st_title === 'function' && st_title(t, controlsLine, metaLine)) return; // painted title (sprites_title.js)
  const cam = t * 14, wl = typeof pf_worldBegin === 'function' ? pf_worldBegin() : null; // room layer (perf.js)
  drawBackground(cam, t, 1);
  const floorY = 452;
  // ground and bonfire
  drawSolid(new R(-10, floorY, W + 20, H - floorY + 10), true);
  const bfx = W / 2 + 150;
  G.save(); G.translate(bfx, floorY); G.scale(1.5, 1.5); drawBonfire(new R(-20, -50, 40, 50), t); G.restore();
  // light
  artLightBegin();
  const flick = 0.9 + 0.1 * Math.sin(t * 9) + 0.05 * Math.sin(t * 21);
  artLight(bfx, floorY - 40, 420 * flick, _artTheme.warm, 1);
  artLight(W / 2, 170, 380, [150, 120, 120], 0.55);
  artLightApply(t, artShafts(cam, t));
  artFog(cam, t, floorY - 110, 0.5, 0.5, 8);
  if (wl) pf_worldEnd(wl);
  // the skeleton, a silhouette rim-lit by the fire
  if (!_artTitleFig) _artTitleFig = makeLayer(160 * SPRITE_K, 240 * SPRITE_K);
  const L = _artTitleFig, sx = W / 2 - 150, scale = 2.1;
  L.setTransform(SPRITE_K, 0, 0, SPRITE_K, 0, 0); L.globalCompositeOperation = 'source-over'; L.clearRect(0, 0, 160, 240);
  const old = setTarget(L);
  L.save(); L.translate(80, 232); L.scale(scale, scale);
  try { drawPlayer(new R(-14, -52, 28, 52), 1, 'wanderer', PAL.BONE, null, 0, 0, 'ember', [60, 40], false); } catch (e) { /* stateless pose unavailable */ }
  L.restore(); setTarget(old);
  L.globalAlpha = 1; L.globalCompositeOperation = 'source-in';
  L.fillStyle = 'rgb(236,128,56)'; L.fillRect(0, 0, 160, 240);           // rim light from the fire
  G.save(); G.globalAlpha = 0.9; G.drawImage(L.canvas, sx - 80 + 2.5, floorY - 232 - 1, 160, 240); G.restore();
  L.fillStyle = 'rgb(13,10,17)'; L.fillRect(0, 0, 160, 240);             // the silhouette itself
  G.drawImage(L.canvas, sx - 80, floorY - 232, 160, 240);
  L.globalCompositeOperation = 'source-over';
  // two pin-point eyes in the dark
  const eb = 0.6 + 0.4 * Math.sin(t * 1.3);
  for (const ex of [sx + 4, sx + 13]) { circle([255, 170, 90], ex, floorY - 92, 1.6, 0, 200 * eb); glowAdd(ex, floorY - 92, 10, [90, 40, 10], 0.6 * eb); }
  glowAdd(sx + 18, floorY - 60, 60, [50, 22, 8], 0.6);
  // embers drifting up from the fire
  for (let i = 0; i < 40; i++) {
    const p = _artMod(t * (0.12 + 0.1 * hh(i)) + hh(i * 3), 1);
    const x = bfx + Math.sin(t * (0.7 + hh(i * 5)) + i) * (10 + p * 140) + (hh(i * 7) - 0.5) * 60 - p * 120;
    const y = floorY - 40 - p * 420;
    const c = lerpCol([255, 210, 120], [140, 40, 16], p);
    rect(c, x, y, 2, 2, 0, 0, 255 * (1 - p));
    if (i % 4 === 0) glowAdd(x, y, 10, [100, 40, 12], 0.7 * (1 - p));
  }
  artFog(cam, t, floorY - 40, 1.1, 0.28, 16);
  artTitleOverlay(t, controlsLine, metaLine);
}
/** Logo, subtitle, prompt and controls of the title screen. ly = top of the logo. */
function artTitleOverlay(t, controlsLine, metaLine, ly = 92) {
  if (!_artTitleFig) _artTitleFig = makeLayer(160 * SPRITE_K, 240 * SPRITE_K);
  const logo = _artLogoCanvas(), lx = W / 2 - logo._w / 2;
  const pulse = 0.5 + 0.5 * Math.sin(t * 1.6);
  glowAdd(W / 2 - 200, ly + 74, 170, [70, 28, 10], 0.5 + 0.3 * pulse);
  glowAdd(W / 2 + 200, ly + 74, 170, [70, 28, 10], 0.5 + 0.3 * (1 - pulse));
  // the logo's fire glow: the blurred shadow is rendered once per scale, then faded by the pulse
  // (same picture as a live shadowBlur, which re-blurred the whole logo every frame)
  G.save(); G.globalAlpha = 0.35 + 0.25 * pulse; G.drawImage(_artLogoGlow(logo), lx - 40, ly - 40, logo._w + 80, logo._h + 80); G.restore();
  G.drawImage(logo, lx, ly, logo._w, logo._h);
  // a slow glint crossing the letters
  if (!_artTitleFig.glint) _artTitleFig.glint = makeLayer(logo.width, logo.height);
  const S = _artTitleFig.glint, gx = _artMod(t * 160, logo._w + 900) - 300;
  S.setTransform(1, 0, 0, 1, 0, 0); S.globalCompositeOperation = 'source-over'; S.clearRect(0, 0, logo.width, logo.height); S.drawImage(logo, 0, 0);
  S.globalCompositeOperation = 'source-in'; S.setTransform(SPRITE_K, 0, 0, SPRITE_K, 0, 0);
  const sg = S.createLinearGradient(gx - 70, 0, gx + 70, 0);
  sg.addColorStop(0, 'rgba(255,240,210,0)'); sg.addColorStop(0.5, 'rgba(255,244,220,0.75)'); sg.addColorStop(1, 'rgba(255,240,210,0)');
  S.fillStyle = sg; S.fillRect(0, 0, logo._w, logo._h);
  G.save(); G.globalCompositeOperation = 'lighter'; G.globalAlpha = 0.55; G.drawImage(S.canvas, lx, ly, logo._w, logo._h); G.restore();
  artDivider(W / 2, ly + 136, 420, [190, 120, 70], 220);
  artText("A SKELETON'S DESCENT", 'italic 17px ' + SERIF, [196, 184, 196], W / 2, ly + 160, 230, 'center', 5);
  // prompt
  const br = 0.55 + 0.45 * Math.sin(t * 2.6);
  const pw = artTextW('PRESS', 'bold 15px ' + SANS, 4) + artTextW('TO DESCEND', 'bold 15px ' + SANS, 4) + 70;
  let px = W / 2 - pw / 2;
  artText('PRESS', 'bold 15px ' + SANS, PAL.TEXT, px, 320, 150 + 105 * br, 'left', 4);
  px += artTextW('PRESS', 'bold 15px ' + SANS, 4) + 10;
  px += artKeycap(px, 320, 'ENTER', 150 + 105 * br) + 10;
  artText('TO DESCEND', 'bold 15px ' + SANS, PAL.TEXT, px, 320, 150 + 105 * br, 'left', 4);
  if (metaLine) artText(metaLine, '13px ' + SANS, PAL.MUTED, W / 2, 286, 200, 'center', 1); // above the prompt, clear of the walking figure
  // controls
  rect(PAL.BLACK, 0, H - 52, W, 52, 0, 0, 120);
  artControls(controlsLine, W / 2, H - 26, 230);
}
