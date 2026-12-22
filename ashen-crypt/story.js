// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-12-01
'use strict';
// story.js — the world's voice. Premise: the crypt was dug to keep a fire, and the dead were laid in
// it as fuel for the Mother of Cinders. The player is the last body laid down, the one that did not
// burn (the Unburned), going down to put the fire out.
//   * STORY: every line of text (opening card, lore fragments, ending, credits epigraph).
//   * storySay(g, text, {who, dur, delay}): the subtitle / bark helper (bottom-centre, serif, fades),
//     used by bosses.js for boss barks and death lines.
//   * The opening card: first run only (localStorage 'ashen-crypt-story'); never pauses the game.
//   * Lore fragments on the hub lore stone: one more each run (META.runs).
// Text only: nothing here touches gameplay state or rng().
// Dev: ?story=0 hides the opening card, ?story=1 shows it even when it was seen (?warp also hides it).

Object.assign(CONFIG, {
  st_sub_boss_y: { value: 176, min: 60, max: 470, step: 2 },   // the same in a boss fight: high up, clear of the warnings on the floor
  st_sub_y: { value: 450, min: 300, max: 470, step: 2 },        // view y of the subtitle line (HUD skull row starts at 479)
  st_sub_time: { value: 4.2, min: 1, max: 10, step: 0.1 },      // s a subtitle stays (default)
  st_sub_fade: { value: 0.6, min: 0.1, max: 2, step: 0.05 },    // s fade out (fade in is half)
  st_open_time: { value: 12, min: 3, max: 30, step: 0.5 },      // s the opening card stays unless a key dismisses it
  st_open_skip: { value: 1.5, min: 0, max: 5, step: 0.1 },      // s before a key press may dismiss the opening card
  st_lore_y: { value: 292, min: 200, max: 360, step: 2 },       // view y of the lore fragment above the stone's own lines
});

/** All story text. STORY.ending / STORY.credits_epigraph are for the victory / ending screen. */
const STORY = {
  key: 'ashen-crypt-story',
  openTitle: 'THE UNBURNED',
  opening: [
    'They laid the dead in the crypt to feed its fire.',
    'You were the last laid down. You did not burn.',
    'Below, the Mother of Cinders eats every soul the crypt keeps.',
    'Go down. Wear the heads you find. Put out the fire.',
  ],
  /** One more is carved each run (index = META.runs, held on the last). */
  lore: [
    'The crypt was dug for a fire. The dead came after, as fuel.',
    'Every skull you wear was someone\'s. The bone remembers.',
    'The Kiln Matron fired the dead hard, that they might last.',
    'Candles burn for the remembered. Yours are borrowed.',
    'Ash holds a shape a little while. So does grief.',
    'The Bellwarden sang the dead to sleep, and would not stop.',
    'The Peddler sold urns to mourners. Now he sells to the dead.',
    'Embers are what the fire left unfinished. It wants them.',
    'The Mother was a hearth once, before it learned our names.',
    'You were the last log laid on the fire. You would not burn.',
  ],
  ending: [
    'The last cinder gutters, and the crypt is only dark.',
    'No fire below. Nothing left to feed.',
    'The heads you wore grow light, and one by one, lie down.',
    'Above, a single candle burns for someone no one remembers.',
    'You climb toward it, unburned.',
  ],
  credits_epigraph: 'What the crypt burned, it kept. What it kept, you gave back.',
};
const ST_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const ST_URL = (() => { try { return new URLSearchParams(location.search); } catch (e) { return null; } })();
const ST_LORE_X = 205; // world x of the hub lore stone (meta.js: meta_loreStone(205))

function st_seen() { try { return !!(window.localStorage && localStorage.getItem(STORY.key)); } catch (e) { return true; } }
function st_markSeen() { try { if (window.localStorage) localStorage.setItem(STORY.key, '1'); } catch (e) { /* ignore */ } }
/** Index of the newest lore fragment the stone shows this run. */
function storyLoreIndex() { const n = typeof META === 'object' && META ? META.runs || 0 : 0; return Math.max(0, Math.min(STORY.lore.length - 1, n)); }

// ---------------------------------------------------------------- subtitles / barks
/** Queue a subtitle: bottom-centre serif line with an optional speaker name; replaces the current
 *  one when its delay is up. o: { who, dur (s), delay (s), col }. Times follow the run's own update. */
function storySay(g, text, o) {
  if (!g || !text) return;
  o = o || {};
  (g.st_subs || (g.st_subs = [])).push({ text, who: o.who || '', dur: o.dur || tune.st_sub_time, t: -(o.delay || 0), col: o.col || [236, 226, 208] });
}
/** Draw one subtitle (view coords 960x540). Kept above the bottom-left skull panel and the boss bar (y >= 479). */
function st_drawSub(s) {
  const f = tune.st_sub_fade, a = 255 * clamp01(Math.min(s.t / (f * 0.5), (s.dur - s.t) / f));
  if (a <= 1) return;
  const y = tune.st_sub_y, font = 'italic 21px ' + SERIF, w = artTextW(s.text, font) + 120;
  G.save();
  const gr = G.createLinearGradient(480 - w / 2, 0, 480 + w / 2, 0);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.18, 'rgba(6,4,10,0.62)'); gr.addColorStop(0.82, 'rgba(6,4,10,0.62)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  G.globalAlpha = a / 255; G.fillStyle = gr; G.fillRect(480 - w / 2, y - (s.who ? 34 : 18), w, s.who ? 52 : 36);
  G.restore();
  if (s.who) artText(s.who.split('').join(String.fromCharCode(8202)), 'bold 11px ' + SANS, [176, 140, 96], 480, y - 22, a * 0.9, 'center', 2);
  artText(s.text, font, s.col, 480, y, a, 'center', 0);
}
on('update', (g, dt) => {
  const l = g.st_subs;
  if (l && l.length) {
    for (const s of l) s.t += dt;
    // the newest started line wins; drop finished and superseded ones
    let cur = -1;
    for (let i = 0; i < l.length; i++) if (l[i].t >= 0) cur = i;
    g.st_subs = l.filter((s, i) => (i >= cur || s.t < 0) && s.t < s.dur);
  }
  const op = g.st_open;
  if (op && !op.done) {
    if (op.t === 0) st_markSeen();
    op.t += dt;
    const keyed = typeof hit !== 'undefined' && hit && hit.size > 0;
    if (!op.out && ((keyed && op.t > tune.st_open_skip) || op.t > tune.st_open_time || !g.room || g.room.kind !== 'hub')) op.out = op.t;
    if (op.out && op.t - op.out > 0.9) op.done = true;
  }
});
on('drawHud', g => {
  const l = g.st_subs;
  if (l && l.length) for (let i = l.length - 1; i >= 0; i--) if (l[i].t >= 0) { st_drawSub(l[i]); break; }
  if (g.st_open && !g.st_open.done) st_drawOpening(g.st_open);
});

// ---------------------------------------------------------------- the opening card (first run only)
on('runStart', g => {
  g.st_subs = [];
  const q = ST_URL && ST_URL.get('story');
  const show = q === '1' || (q !== '0' && !(ST_URL && ST_URL.get('warp')) && !st_seen());
  g.st_open = show ? { t: 0, out: 0, done: false } : null;
});
function st_drawOpening(op) {
  const fin = clamp01(op.t / 0.9), fout = op.out ? 1 - clamp01((op.t - op.out) / 0.9) : 1, k = fin * fout;
  if (k <= 0) return;
  rect(PAL.BLACK, 0, 0, 960, 540, 0, 0, 205 * k);
  const title = STORY.openTitle.split('').join(String.fromCharCode(8202));
  artText(title, 'bold 30px ' + SERIF, [236, 212, 160], 480, 168, 255 * k, 'center', 4);
  const dw = 160 * easeOut(clamp01(op.t / 1.2));
  line(PAL.GOLD, [480 - dw - 14, 194], [466, 194], 1, 190 * k); line(PAL.GOLD, [494, 194], [480 + dw + 14, 194], 1, 190 * k);
  poly(PAL.GOLD, [[480, 189], [485, 194], [480, 199], [475, 194]], 0, 220 * k);
  STORY.opening.forEach((s, i) => {
    const li = clamp01((op.t - 0.6 - i * 0.7) / 0.8);
    artText(s, 'italic 21px ' + SERIF, i === STORY.opening.length - 1 ? [255, 206, 150] : PAL.TEXT, 480, 236 + i * 34, 255 * k * li, 'center', 0);
  });
  if (op.t > tune.st_open_skip + 1) artText('press any key', '13px ' + SANS, PAL.MUTED, 480, 396, 200 * k * clamp01(op.t - tune.st_open_skip - 1), 'center', 2);
}

// ---------------------------------------------------------------- lore fragment on the hub stone
on('drawFront', (g, cam) => {
  if (!g.room || g.room.kind !== 'hub' || !g.player) return;
  const sx = ST_LORE_X - cam;
  if (sx < -300 || sx > 960 + 300) return;
  const k = clamp01((240 - Math.abs(g.player.rect.centerx - ST_LORE_X)) / 90);   // same reveal as the stone's own lines
  if (k <= 0) return;
  const i = storyLoreIndex(), y = tune.st_lore_y;
  const s = `${ST_NUMERALS[i]}  ·  ${STORY.lore[i]}`, half = 16 + artTextW(s, 'italic 17px ' + SERIF) / 2, tx = Math.max(half, Math.min(960 - half, sx + 40));
  glowAdd(tx, y, 150, [70, 34, 12], 0.5 * k);
  textC(s, 'italic 17px ' + SERIF, [255, 206, 150], tx, y, 245 * k);
});

// ending.js (loaded before this file) owns the ending screen; its lines become STORY.ending when both are present.
if (typeof ENDING_LINES !== 'undefined' && Array.isArray(ENDING_LINES)) ENDING_LINES.splice(0, ENDING_LINES.length, ...STORY.ending);
