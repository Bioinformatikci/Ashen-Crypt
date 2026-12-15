// PROTOTYPE - NOT FOR PRODUCTION
// Question: Pygame sürümünün dövüş hissi ve Ash Echo döngüsü tarayıcıda, ayarlanabilir değerlerle aynı şekilde çalışıyor mu?
// Date: 2026-11-18
'use strict';
// Performance layer, loaded last. Measured (headless, no GPU, 1280x720): a combat frame cost 27 ms,
// of which ~11 ms was HUD text (letter-spaced fillText re-shaped every frame) and ~11 ms the floor
// and platforms (hundreds of brick strokes every frame). Both are static, so they are drawn once
// into offscreen canvases and copied each frame. Drawing code itself is unchanged.

/** Current device scale of G (view scale), rounded so caches are reused. */
function pf_scale() { const m = G.getTransform(); return Math.max(0.5, Math.round(Math.hypot(m.a, m.b) * 4) / 4); }

// ---------------------------------------------------------------- solids (floor + platforms)
// Cached in column chunks (PF_CHUNK logical px) built only when they come on screen, instead of the whole
// solid at once: a new floor or room used to render every floor segment over the full room width in its
// first frame (the floor-entry hitch, durum-2026-12-07 \u00a73). Each chunk is drawn with PF_MARGIN extra
// pixels on both sides of the raw drawer's screen clip, so bricks, tufts and bones that start left of a
// chunk edge are still drawn whole (no seams). Chunks are evicted least-recently-used over a byte budget.
const _pfSolidRaw = drawSolid, _pfSolids = new Map();
const PF_PAD = 14, PF_CHUNK = 480, PF_MARGIN = 120;   // PF_CHUNK + 2 * PF_MARGIN must stay <= W
let _pfSolidBytes = 0, _pfSolidFrame = 0;
/** One cached chunk ci of a solid (padded local x from ci * PF_CHUNK), built on first use. */
function pf_solidChunk(key, ci, w, h, isFloor, k) {
  const ck = key + '|' + ci;
  let c = _pfSolids.get(ck);
  if (c) { _pfSolids.delete(ck); _pfSolids.set(ck, c); c.used = _pfSolidFrame; return c; }   // LRU order
  const cw = Math.min(PF_CHUNK, w + PF_PAD * 2 - ci * PF_CHUNK), L = makeLayer(cw * k, (h + PF_PAD * 2) * k), old = setTarget(L);
  try {
    // raw x 0 sits PF_MARGIN left of the chunk, so the raw drawer's [0, W] clip spans the chunk plus margins
    L.setTransform(k, 0, 0, k, -PF_MARGIN * k, 0);
    _pfSolidRaw(new R(PF_PAD + PF_MARGIN - ci * PF_CHUNK, PF_PAD, w, h), isFloor);
  } finally { setTarget(old); }
  c = { cv: L.canvas, bytes: L.canvas.width * L.canvas.height * 4, used: _pfSolidFrame };
  _pfSolids.set(ck, c); _pfSolidBytes += c.bytes;
  const budget = 24e6 * Math.max(1, k * k);              // ~96 MB at 2x; a frame needs well under half of it
  for (const [kk, v] of _pfSolids) {
    if (_pfSolidBytes <= budget) break;
    if (v.used === _pfSolidFrame) break;                // never evict what this frame draws
    _pfSolids.delete(kk); _pfSolidBytes -= v.bytes;
  }
  return c;
}
drawSolid = function (r, isFloor) {
  const th = (typeof _artTheme !== 'undefined' && _artTheme) ? _artTheme.key : 0;
  const k = pf_scale(), w = r.w, h = Math.min(r.h, H), key = th + '|' + w + '|' + h + '|' + (isFloor ? 1 : 0) + '|' + k;
  // the visible part, in padded local x (0 = r.x - PF_PAD)
  const x0 = Math.max(r.x - PF_PAD, -2), x1 = Math.min(r.x + w + PF_PAD, W + 2);
  if (x1 <= x0) return;
  const l0 = x0 - (r.x - PF_PAD), l1 = x1 - (r.x - PF_PAD);
  for (let ci = Math.floor(l0 / PF_CHUNK); ci * PF_CHUNK < l1; ci++) {
    const c = pf_solidChunk(key, ci, w, h, isFloor, k), a = Math.max(l0, ci * PF_CHUNK), b = Math.min(l1, ci * PF_CHUNK + c.cv.width / k);
    if (b <= a) continue;
    G.drawImage(c.cv, (a - ci * PF_CHUNK) * k, 0, (b - a) * k, c.cv.height, r.x - PF_PAD + a, r.y - PF_PAD, b - a, c.cv.height / k);
  }
};
if (typeof on === 'function') on('drawFront', () => { _pfSolidFrame++; });

// ---------------------------------------------------------------- next-floor background prewarm
// In a floor's last room, once it is cleared (or while the wipe to the next floor runs), the next floor's
// background layers are built a few milliseconds per frame (art.js artEnvPrewarm), so descending swaps them
// in without a build. Drawing only: reads the room, never touches gameplay state or rng().
if (typeof on === 'function' && typeof artEnvPrewarm === 'function') on('drawFront', g => {
  const r = g && g.room;
  if (!r || !r.last || g.depth >= tune.final_depth) { if (r && !r.last) artEnvPrewarmDrop(); return; }
  if (r.cleared || g.trans) artEnvPrewarm(g.depth + 1, g.trans ? 6 : 2);
});

// ---------------------------------------------------------------- text (HUD, prompts, titles)
const _pfTextRaw = typeof artText === 'function' ? artText : null, _pfTexts = new Map();
if (_pfTextRaw) artText = function (s, font, col, x, y, a = 255, align = 'center', spacing = 0, shadow = true) {
  if (a <= 0 || s === '' || s === undefined || s === null) return;
  s = String(s);
  const k = pf_scale(), key = s + '\u0001' + font + '\u0001' + col + '\u0001' + spacing + '\u0001' + shadow + '\u0001' + k;
  let c = _pfTexts.get(key);
  if (!c) {
    if (_pfTexts.size > 500) _pfTexts.clear();
    const m = makeLayer(4, 4); m.font = font; if (spacing && 'letterSpacing' in m) m.letterSpacing = spacing + 'px';
    const tw = Math.ceil(m.measureText(s).width), fs = Number((/(\d+(?:\.\d+)?)px/.exec(font) || [0, 16])[1]);
    const pw = tw + 12, ph = Math.ceil(fs * 1.9) + 4;
    const L = makeLayer(pw * k, ph * k), old = setTarget(L);
    try { L.setTransform(k, 0, 0, k, 0, 0); _pfTextRaw(s, font, col, 6, ph / 2, 255, 'left', spacing, shadow); }
    finally { setTarget(old); }
    c = { cv: L.canvas, tw, pw, ph };
    _pfTexts.set(key, c);
  }
  const dx = spacing && align === 'center' ? spacing / 2 : 0;
  const left = align === 'left' ? x - 6 : align === 'right' ? x - c.tw - 6 : x + dx - c.tw / 2 - 6;
  if (a < 255) { const ga = G.globalAlpha; G.globalAlpha = ga * a / 255; G.drawImage(c.cv, left, y - c.ph / 2, c.pw, c.ph); G.globalAlpha = ga; }
  else G.drawImage(c.cv, left, y - c.ph / 2, c.pw, c.ph);
};

// ---------------------------------------------------------------- room layer (lower resolution)
// The room (background, floor, torches, darkness and back fog) is 3/4 of a frame's fill cost and
// can draw on its own canvas capped at world_scale_max, copied up once. By default the cap equals the
// render scale (full sharpness, no extra copy); adaptive quality never lowers it.
let _pfWorld = null;
/** Points G at the room layer when it is cheaper than the screen; returns what pf_worldEnd needs. */
function pf_worldBegin() {
  const k = Math.min(pf_scale(), tune.world_scale_max);
  if (k >= pf_scale()) return null;
  const w = Math.round(W * k), h = Math.round(H * k);
  if (!_pfWorld || _pfWorld.canvas.width !== w || _pfWorld.canvas.height !== h) _pfWorld = makeLayer(w, h);
  const L = _pfWorld;
  L.setTransform(k, 0, 0, k, 0, 0); L.globalAlpha = 1; L.globalCompositeOperation = 'source-over'; L.imageSmoothingEnabled = true;
  return setTarget(L);
}
/** Copies the room layer onto the screen (under its shake transform) and points G back. */
function pf_worldEnd(old) {
  if (!old) return;
  const L = G; setTarget(old);
  G.drawImage(L.canvas, 0, 0, W, H);
}

// ---------------------------------------------------------------- adaptive quality (holds 60 fps)
// Watches the real frame rate of the page (presentation only: game logic still runs on the fixed
// step). When frames stay slow it sheds the costliest visual layers one at a time; it never turns
// anything back up during a session, so the picture does not flicker between levels.
// Sharpness is never traded away: the user asked for full resolution over frame rate, so the
// ladder only drops effect layers and leaves render scale and room scale alone.
const PF_STEPS = [
  ['light shafts', () => { CONFIG.pr_shafts.value = 0; }],
  ['floor colour wash', () => { CONFIG.rm_tint.value = 0; }], // a full-screen soft-light blend: cheap on a GPU, slow in software
  ['floor fog', () => { CONFIG.pr_fog.value = 0; }],
  ['v0.6 effect density', () => { if (CONFIG.v06_vfx) CONFIG.v06_vfx.value = 0.5; }], // appended last: the ladder order above is unchanged
];
const PF = { level: 0, last: 0, acc: 0, n: 0, slow: 0, on: !/[?&]quality=fixed/.test(location.search) && !window.GAME_CLOCK };
function pf_watch(t) {
  if (PF.last && document.visibilityState === 'visible') {
    const dt = t - PF.last;
    if (dt < 250) { PF.acc += dt; PF.n++; }            // ignore stalls (tab switch, load)
    if (PF.acc >= 1500) {                               // judge every ~1.5 s
      const avg = PF.acc / PF.n;
      PF.slow = avg > 18.5 ? PF.slow + 1 : 0;           // ~54 fps or worse
      if (PF.slow >= 2 && PF.level < PF_STEPS.length) { PF_STEPS[PF.level][1](); PF.level++; PF.slow = 0; }
      PF.acc = 0; PF.n = 0;
    }
  }
  PF.last = t;
  requestAnimationFrame(pf_watch);
}
if (PF.on) requestAnimationFrame(pf_watch);
