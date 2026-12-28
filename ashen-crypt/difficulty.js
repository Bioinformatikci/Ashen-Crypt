// PROTOTYPE - NOT FOR PRODUCTION
// Question: do four difficulties let anyone see the crypt, while the hard game stays exactly what it was?
// Hard is the game itself: nothing here changes it. The others are Hard with these differences:
//   Easy    weaker blows, fewer foes that rest longer between blows, more flasks; the bonfire raises the hero twice
//   Normal  the rules of Hard, with weaker blows, fewer foes, and longer rests between blows
//   Real    the hero rises once a run, where they fell; the bonfire heals (its one use) but never raises, and there is no map
// A blow's warning is never touched, and a boss keeps its own pace everywhere: only its damage differs.
// df_n is the difficulty being played (foes are made without knowing their game), g.diff the same for the saved game, df_pick the one a new
// game would get. Chosen on the title (up / down), fixed for that game. A saved game from before this is Hard.
// Stash, record and quickest run are kept for each: META.stash, META.record and META.bestTime always mean those of df_n. In the save file Hard's
// stand where they always stood, the rest under `diffs`. Embers and unlocks are shared.
// Tests: &diff=easy|normal|hard|real; with scene=play and no diff it is Hard. Check: design/v102/diff_check.js.
Object.assign(CONFIG, {
  df_dmg_easy: { value: 0.5, min: 0.2, max: 1, step: 0.05 },      // damage taken x this
  df_dmg_normal: { value: 0.75, min: 0.2, max: 1, step: 0.05 },
  df_foes_easy: { value: 0.7, min: 0.3, max: 1, step: 0.05 },     // share of a fight's foes that is there (always at least one)
  df_foes_normal: { value: 0.85, min: 0.3, max: 1, step: 0.05 },
  df_pace_easy: { value: 0.7, min: 0.4, max: 1, step: 0.05 },     // speed of the time between blows, common foes only
  df_pace_normal: { value: 0.85, min: 0.4, max: 1, step: 0.05 },
  df_flasks_easy: { value: 2, min: 0, max: 5, step: 1 },          // flasks more
  df_calls_easy: { value: 2, min: 1, max: 4, step: 1 },           // times a bonfire takes the hero back
});
const DF = [
  ['easy', 'Easy', 'Weaker blows, more flasks, more lives'],
  ['normal', 'Normal', 'Weaker blows and fewer foes'],
  ['hard', 'Hard', 'The full crypt: every foe, every blow'],
  ['real', 'Real Experience', 'One rise, no bonfire revival, no map'],
];
const DF_KEY = 'ashen-crypt-diff';                               // the last choice
const df_ok = d => DF.some(q => q[0] === d);
const df_name = (d = df_n) => DF.find(q => q[0] === d)[1];

// ---------------------------------------------------------------- what is kept for each
const df_own = (() => {
  let o = null; try { o = JSON.parse(localStorage.getItem(META_KEY) || 'null'); } catch (e) { /* no storage */ }
  return df_parts(o);
})();
/** Reads the four parts out of a save. The old places are Hard's; whatever does not make sense is empty. */
function df_parts(o) {
  const num = v => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0), D = o && o.diffs && typeof o.diffs === 'object' ? o.diffs : {};
  return Object.fromEntries(DF.map(([d]) => { const q = (d === 'hard' ? o : D[d]) || {}, r = q.record || {}; return [d, { stash: meta_items(q.stash), record: { run: Math.floor(num(r.run)), t: num(r.t) }, bestTime: num(q.bestTime) }]; }));
}
for (const k of ['stash', 'record', 'bestTime']) Object.defineProperty(META, k, { enumerable: true, configurable: true, get: () => df_own[df_n][k], set: v => { df_own[df_n][k] = v; } });
Object.defineProperty(META, 'toJSON', { value() { const { easy, normal, hard, real } = df_own; return { ...META, ...hard, diffs: { easy, normal, real } }; } });
/** A whole save put back (meta_devSwap): takes the four parts, returns what is shared. */
function df_take(o) { Object.assign(df_own, df_parts(o)); for (const k of ['stash', 'record', 'bestTime', 'diffs']) delete o[k]; return o; }

// ---------------------------------------------------------------- the choice
var df_n = 'hard', df_pick = 'hard';                              // var: read above, while this file loads
(() => {
  let q = null, last = null, game = null; try { q = new URLSearchParams(location.search); last = localStorage.getItem(DF_KEY); game = localStorage.getItem(LP_KEY); } catch (e) { /* no storage */ }
  const want = q && q.get('diff'), old = META.runs || META.wins || df_own.hard.stash.length || df_own.hard.record.run || (game && game !== 'null'); // someone who has played before this file: they played Hard
  df_n = df_pick = df_ok(want) ? want : q && q.get('scene') === 'play' ? 'hard' : df_ok(last) ? last : old ? 'hard' : 'normal';
})();
/** A game begins with difficulty d, or with the one picked. Called by lp_start before the game is made. */
function df_begin(d) { df_n = d || df_pick; if (!d) try { localStorage.setItem(DF_KEY, df_pick); } catch (e) { /* not remembered */ } }
const df_locked = () => lp_choice() === 'continue';               // a game goes on as it began
const df_shown = () => (df_locked() ? lp_read().diff : df_pick);
function df_move(d) {
  const i = DF.findIndex(q => q[0] === df_pick), to = DF[clamp(i + d, 0, DF.length - 1)][0]; if (df_locked() || to === df_pick) return;
  df_pick = to; lp_sure = false; try { localStorage.setItem(DF_KEY, to); } catch (e) { /* not remembered */ } sfx('swap');
}
on('titleTick', () => { if (MENU_UP.some(pressed)) df_move(1); else if (MENU_DOWN.some(pressed)) df_move(-1); df_n = df_shown(); }); // the title shows this difficulty's record
/** The title's second row: all four, the chosen one lit. A game that goes on shows only its own. */
function df_drawRow(y) {
  const now = df_shown(), lock = df_locked(), f = 'bold 13px ' + SANS, l = lock ? DF.filter(q => q[0] === now) : DF, ws = l.map(q => artTextW(q[1], f)), gap = 22, w = ws.reduce((a, b) => a + b, 0) + gap * (l.length - 1), W0 = w + (lock ? 36 : 96), b = Math.round(Math.sin(titleT * 3));
  rect([10, 7, 14], 480 - W0 / 2, y - 13, W0, 26, 0, 8, 215); rect(lock ? [104, 92, 120] : [150, 122, 84], 480 - W0 / 2, y - 13, W0, 26, 1.2, 8, 200);
  let x = 480 - w / 2; l.forEach((q, i) => { const on_ = q[0] === now; artText(q[1], f, on_ ? PAL.GOLD : [150, 138, 160], x, y, 255, 'left'); if (on_ && !lock) rect(PAL.GOLD, x, y + 9, ws[i], 1.5); x += ws[i] + gap; });
  if (!lock) for (const d of [-1, 1]) artKeycap(480 + d * (W0 / 2 - 20 + b), y, d < 0 ? '↓' : '↑', 255, 'center'); // up is harder
  artText(DF.find(q => q[0] === now)[2], f, [206, 190, 200], 480, y + 25);
}

// ---------------------------------------------------------------- the rules
/** This difficulty's value of a rule, or d where it has none. */
const df_v = (k, d) => (CONFIG[`df_${k}_${df_n}`] ? tune[`df_${k}_${df_n}`] : d);
on('playerTakeDamage', dmg => { const k = df_v('dmg', 1); return k === 1 ? undefined : dmg * k; });
on('flaskCharges', v => { const n = df_v('flasks', 0); return n ? v + n : undefined; });
/** Times a bonfire takes the hero back. */
const df_calls = () => (df_n === 'real' ? 0 : df_v('calls', 1));
/** Does a rest give back the rise? */
const df_restRaises = () => df_n !== 'real';
const df_mapClosed = () => df_n === 'real';
/** Common foes take longer between blows. Warnings, blows and bosses keep their length. */
const df_pace = en => (!en.boss_name && LP_REST.has(en.state) ? df_v('pace', 1) : 1);
/** Fewer foes in a common fight: chosen once, on the first visit. Those left carry the souls of the missing, so levels come as fast. */
function df_thin(room) {
  const k = df_v('foes', 1); if (k >= 1 || room.kind !== 'combat' || room.df_pay) return; const n = room.spawns.length, cut = Math.min(n - 1, Math.floor(n * (1 - k) + rng())); room.df_pay = 1; if (cut < 1) return;
  room.spawns = room.spawns.slice(); for (let i = 0; i < cut; i++) room.spawns.splice(rngInt(0, room.spawns.length - 1), 1); room.df_pay = n / (n - cut);
}
on('soulGain', (v, g) => (g.room && g.room.df_pay > 1 ? v * g.room.df_pay : undefined));
