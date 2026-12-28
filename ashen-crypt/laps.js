// PROTOTYPE - NOT FOR PRODUCTION
// Question: does a game that never ends, only hardens, make players count how far they came and how fast?
// A game is a row of runs. The last boss dead, the next run starts on floor 1 with everything the hero carries, and the crypt is harder:
//   hero is hit harder (lp_dmg), foes have more health (lp_hp; bosses far less: lp_boss_hp), rest less between blows (lp_haste; a blow's
//   warning is never shortened), and more of them are elites (lp_elite). The game ends when the hero does.
//   g.lap this run, from 1   g.clock s played (menus outside the game do not count)   g.lapAt clock when this run began   g.fast quickest run, s
// Record: the furthest run, and the clock on reaching it (META.record). Quickest single run: META.bestTime.
// Save: one game, written at each floor's start (LP_KEY). Continue starts that floor over, freshly laid out. It is gone when the game ends.
// The clock goes on in it (every lp_clock_s, on leaving, on closing), and what was used up on this floor
// stays used: the rise, the bonfire's rest and its call (lp_used). The boss gift keeps the three things it offered.
// The stash is saved on its own, so what moves into or out of it is changed in the saved game too: nothing is doubled by quitting.
// Check: design/v102/laps_check.js.
Object.assign(CONFIG, {
  lp_dmg: { value: 0.22, min: 0, max: 0.6, step: 0.01 },        // damage taken: + this x (run - 1) ^ lp_curve
  lp_blow_max: { value: 0.85, min: 0.5, max: 2, step: 0.05 },   // later runs: the most one blow takes from full health, as a share of it
  lp_hp: { value: 0.26, min: 0, max: 0.8, step: 0.01 },          // foes' health, the same way
  lp_curve: { value: 0.85, min: 0.4, max: 1.2, step: 0.05 },    // under 1: each run adds a little less than the one before
  lp_boss_hp: { value: 0.04, min: 0, max: 0.2, step: 0.01 },    // bosses' health: + this a run, five runs at most
  lp_haste: { value: 0.07, min: 0, max: 0.2, step: 0.01 },      // foes move and recover faster: + this a run
  lp_haste_max: { value: 0.3, min: 0, max: 0.6, step: 0.05 },
  lp_elite: { value: 0.07, min: 0, max: 0.3, step: 0.01 },      // chance that a common foe is an elite: + this a run
  lp_elite_max: { value: 0.35, min: 0, max: 0.8, step: 0.05 },
  lp_clock_s: { value: 5, min: 1, max: 60, step: 1 },           // s between two times the clock is written into the saved game
  lp_souls: { value: 0.15, min: 0, max: 0.6, step: 0.01 },      // souls from foes: + this a run
});
const LP_KEY = 'ashen-crypt-game';
let lp_n = 1;                                                    // the run being played; foes are made without knowing their game
const lp_grow = () => Math.pow(lp_n - 1, tune.lp_curve);
const lp_foe = () => [1 + tune.lp_hp * lp_grow(), 1 + tune.lp_souls * (lp_n - 1)];
/** States between blows: only these run faster. Everything else (warnings, blows, stagger) keeps its length. */
const LP_REST = new Set(['idle', 'chase', 'recover', 'move', 'hover', 'stalk', 'retreat']);
const lp_haste = en => (lp_n > 1 && LP_REST.has(en.state) && !(en.mark > 0) && !(en.ccWait > 0) ? // the lantern's light and a waking guardian are warnings too
  1 + Math.min(tune.lp_haste_max, tune.lp_haste * (lp_n - 1)) : 1) * df_pace(en);
on('playerTakeDamage', dmg => (lp_n > 1 ? dmg * (1 + tune.lp_dmg * lp_grow()) : undefined));
/** From run 2 on, one blow at full health takes no more than this share of it. Pits and graves do not come through here. */
const lp_cap = (dmg, p) => (lp_n > 1 && p.hp >= p.maxHp ? Math.min(dmg, p.maxHp * tune.lp_blow_max) : dmg);
/** The kind to spawn: in later runs a common foe may come as an elite. */
function lp_kind(g, kind) {
  if (lp_n < 2 || typeof kind !== 'string' || kind.includes(':') || g.room.kind !== 'combat') return kind;
  return rng() < Math.min(tune.lp_elite_max, tune.lp_elite * (lp_n - 1)) ? 'elite:' + kind : kind;
}
function lp_boss(en) { if (lp_n > 1 && en.boss_name) en.hp = en.max_hp = Math.round(en.max_hp * (1 + tune.lp_boss_hp * Math.min(5, lp_n - 1))); return en; }

// ---------------------------------------------------------------- the row of runs
function lp_first(g) { g.diff = df_n; lp_n = g.lap = 1; g.clock = g.lapAt = g.fast = 0; g.lp_record = false; }
function lp_tick(g, dt) {
  if (!g.lap || ['victory', 'ending', 'runEnd'].includes(g.mode)) return; const s = tune.lp_clock_s; g.clock += dt; if (Math.floor(g.clock / s) !== Math.floor((g.clock - dt) / s)) lp_keepClock(g);
}
/** Better than the record? Further, or as far in less time. */
function lp_mark(g) {
  const r = META.record || { run: 0, t: 0 }; if (g.lap < r.run || (g.lap === r.run && !(g.lap > 1 && g.lapAt < r.t))) return;
  META.record = { run: g.lap, t: Math.round(g.lapAt * 10) / 10 }; if (g.lap > 1) g.lp_record = true; meta_save();
}
/** The last boss is dead: how long this run took. Called once, by ending.js on 'victory'. */
function lp_done(g) {
  const s = g.clock - g.lapAt; g.fast = g.fast ? Math.min(g.fast, s) : s; g.end_time = s; g.end_newBest = !META.bestTime || s < META.bestTime;
  if (g.end_newBest) META.bestTime = Math.round(s * 10) / 10;
}
/** The next run: floor 1 again, with all that is carried. */
function lp_next(g) {
  const p = g.player; g.lap++; lp_n = g.lap; g.lapAt = g.clock; g.depth = 1; g.end = null; g.end_time = undefined; g.victoryT = 0;
  g.meta_award = null; g.meta_bosses = 0; g.meta_earned = 0; g.v6legendOffered = !!g.legend; g.secondWind = 1; g.ash = g.echo = null; g.rx_in = null; g.bagFell = null; WP.drops.length = 0;
  g.rooms = generateFloor(1, lp_skulls(g)); g.checkpoint = 0; g.mode = 'play'; g.quitAsk = false; p.restore(); g.enterRoom(0); g.trans = { t: 0, fn: null, phase: 'in' };
  lp_mark(g); lp_save(g); g.toast(`Run ${g.lap}. Everything hits harder now`); g.sfx('levelup');
}
const lp_skulls = g => [...g.skulls, ...g.bag.filter(o => o.t === 'skull').map(o => o.id)];

// ---------------------------------------------------------------- the saved game
/** Everything a game needs to go on from the start of its floor. */
function lp_pack(g) {
  const m = g.rm || {}, w = q => (q ? { id: q.id, temper: q.temper || 0 } : null);
  return { v: 1, diff: g.diff, lap: g.lap, depth: g.depth, clock: g.clock, lapAt: g.lapAt, fast: g.fast, stats: { ...g.stats }, skulls: g.skulls.slice(), skullIdx: g.skullIdx, weapon: w(g.weapon), twin: w(g.v6twinSpare), relic: g.relic || null, legend: g.legend || null,
    charms: (g.charms || []).slice(), bag: g.bag.map(o => ({ ...o })), bound: (g.bagBound || []).slice(), souls: g.souls, ember: g.ember || 0, hp: g.player.hp, flasks: g.player.flasks, wind: g.secondWind, kills: g.kills, deaths: g.deaths,
    rm: { hpMult: m.hpMult, curses: (m.curses || []).slice(), extraFlasks: m.extraFlasks, dmgBonus: m.dmgBonus }, count: [g.meta_bosses, g.meta_roomsCleared, g.meta_earned, g.meta_offered].map(n => n || 0), boon: g.v6boonPending || 0, gift: (g.v6boonPending && g.v6gift) || null, fire: lp_fire(g), offered: !!g.v6legendOffered, chest: cc_seen && !g.rooms.some(r => r.props.some(q => q.cursed)) }; // chest: one came before this floor, which is laid out anew
}
/** This floor's bonfire: [rested, times it called, its altar is cold]. */
function lp_fire(g) { const f = bonfireOf(g) || {}; return [f.bf_used ? 1 : 0, f.bf_n || 0, f.meta_cold ? 1 : 0]; }
/** The boss gift as it was offered (economy_v06.js), or null: then a new one is rolled. */
function lp_gift(l) {
  const ok = q => !!q && (['relic', 'legend'].includes(q.kind) ? !!RELICS[q.ref] && RELICS[q.ref].tier === q.kind : q.kind === 'weapon' ? !!WEAPONS[q.ref] : q.kind === 'charm' ? !q.ref || !!CHARMS[q.ref] : q.kind === 'flask' || (q.kind === 'purse' && q.n >= 0 && q.n < 1e4));
  return Array.isArray(l) && l.length === 3 && l.every(ok) ? l.map(q => ({ ...q })) : null;
}
function lp_write(o) { try { localStorage.setItem(LP_KEY, JSON.stringify(o)); } catch (e) { /* no storage: the game is simply not kept */ } }
/** The saved game, or null. Whatever does not make sense is refused or left out. */
function lp_read() {
  try {
    const o = JSON.parse(localStorage.getItem(LP_KEY) || 'null'), n = (v, d, hi = 1e9) => (Number.isFinite(v) && v >= 0 ? Math.min(v, hi) : d); if (!o || o.v !== 1 || !(o.lap >= 1) || !(o.depth >= 1)) return null;
    const it = q => !!(q && ['skull', 'weapon', 'relic', 'legend', 'charm'].includes(q.t) && bag_def(q)), ids = (l, T) => (Array.isArray(l) ? l.filter((k, i) => T[k] && l.indexOf(k) === i) : []), w = q => (q && WEAPONS[q.id] ? { id: q.id, temper: n(q.temper, 0, tune.wp_temper_max) } : null), tier = (k, t) => (RELICS[k] && RELICS[k].tier === t ? k : null), s = o.stats || {}, m = o.rm || {}, c = Array.isArray(o.count) ? o.count : [];
    const skulls = ids(o.skulls, TABLES.skulls).slice(0, 2); if (!skulls.length) skulls.push(CR_KEY);
    return { v: 1, diff: df_ok(o.diff) ? o.diff : 'hard', lap: Math.floor(n(o.lap, 1, 999)), depth: Math.floor(n(o.depth, 1, tune.final_depth)), clock: n(o.clock, 0), lapAt: Math.min(n(o.lapAt, 0), n(o.clock, 0)), fast: n(o.fast, 0), stats: { vigor: n(s.vigor, 0, 999), endurance: n(s.endurance, 0, 999), strength: n(s.strength, 0, 999) },
      skulls, skullIdx: o.skullIdx === 1 && skulls.length > 1 ? 1 : 0, weapon: w(o.weapon), twin: w(o.twin), relic: tier(o.relic, 'relic'), legend: tier(o.legend, 'legend'), charms: ids(o.charms, CHARMS).slice(0, CB_SLOTS), bag: Array.isArray(o.bag) ? o.bag.filter(it) : [], bound: ids(o.bound, TABLES.skulls),
      souls: Math.floor(n(o.souls, 0)), ember: n(o.ember, 0, 100), hp: n(o.hp, 1), flasks: Math.floor(n(o.flasks, 0, 99)), wind: o.wind ? 1 : 0, kills: n(o.kills, 0), deaths: n(o.deaths, 0), rm: { hpMult: n(m.hpMult, 1, 9) || 1, curses: ids(m.curses, RM_CURSES), extraFlasks: n(m.extraFlasks, 0, 99), dmgBonus: n(m.dmgBonus, 0, 9) },
      count: [0, 1, 2, 3].map(i => n(c[i], 0)), boon: o.boon === 1 || o.boon === 2 ? o.boon : 0, gift: lp_gift(o.gift), fire: [0, 1, 2].map(i => Math.floor(n(Array.isArray(o.fire) ? o.fire[i] : 0, 0, 9))), offered: !!o.offered, chest: !!o.chest };
  } catch (e) { return null; }
}
function lp_save(g) { if (!g.dev && g.lp_keep) lp_write(lp_pack(g)); }
function lp_clear(g) { if (!g.dev && g.lp_keep) lp_write(null); }
/** Changes the saved game without saving this moment of it. */
function lp_patch(g, fn) { if (g.dev || !g.lp_keep) return; const o = lp_read(); if (o) { fn(o); lp_write(o); } }
/** The time played goes into the saved game, and nothing else of the moment: leaving never turns the clock back. */
function lp_keepClock(g) { if (g && g.lap) lp_patch(g, o => { if (o.lap === g.lap && o.depth === g.depth) o.clock = Math.max(o.clock, g.clock); }); }
addEventListener('pagehide', () => lp_keepClock(run)); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') lp_keepClock(run); });
/** Something of this floor was used up: it stays used. A rest also keeps what it gave (the rise, full health and flasks). */
function lp_used(g, rested) { lp_patch(g, o => { o.wind = g.secondWind; o.fire = lp_fire(g); if (rested) { o.hp = g.player.hp; o.flasks = g.player.flasks; } }); }
/** An item left the hero for good (stash, offering): out of the saved game too, wherever it was then. */
function lp_gone(g, it) {
  lp_patch(g, o => {
    const as = it.t !== 'weapon' || [...o.bag.filter(q => q.t === 'weapon'), o.weapon, o.twin].some(q => q && q.id === it.id && (q.temper || 0) === (it.temper || 0)); // tempered since the save: known by its name alone
    const same = q => q && q.id === it.id && (it.t !== 'weapon' || !as || (q.temper || 0) === (it.temper || 0)), i = o.bag.findIndex(q => q.t === it.t && same(q)); if (i >= 0) { o.bag.splice(i, 1); return; }
    if (it.t === 'skull') { o.skulls = o.skulls.filter(k => k !== it.id); o.skullIdx = 0; } else if (it.t === 'charm') o.charms = o.charms.filter(k => k !== it.id); else if (it.t === 'weapon') { if (same(o.weapon)) o.weapon = null; else if (same(o.twin)) o.twin = null; } else if (o[it.t] === it.id) { o[it.t] = null; if (it.id === 'twin_rite' && o.twin) { o.bag.push({ t: 'weapon', ...o.twin }); o.twin = null; } } // its second weapon comes off with it
  });
}
/** Puts a saved game into a fresh one. */
function lp_unpack(g, o) {
  const p = g.player; lp_n = g.lap = o.lap; Object.assign(g, { clock: o.clock, lapAt: o.lapAt, fast: o.fast, stats: o.stats, skulls: o.skulls, skullIdx: o.skullIdx, weapon: o.weapon && { ...o.weapon, res: 0 }, v6twinSpare: o.twin && { ...o.twin, res: 0 }, relic: o.relic, legend: o.legend, v6legendSeen: !!o.legend, charms: [], bagBound: o.bound, souls: o.souls,
    ember: o.ember, secondWind: o.wind, kills: o.kills, deaths: o.deaths, meta_bosses: o.count[0], meta_roomsCleared: o.count[1], meta_earned: o.count[2], meta_offered: o.count[3], v6boonPending: o.boon, v6gift: o.gift, v6legendOffered: o.offered, depth: o.depth });
  g.lp_record = o.lap > 1 && META.record.run === o.lap && Math.abs(META.record.t - o.lapAt) < 0.051; // it still holds the record it set (kept to a tenth)
  Object.assign(rm_st(g), o.rm); for (const id of o.charms) { g.charms.push(id); if (CHARMS[id].onGain) CHARMS[id].onGain(g); }
  g.bag = o.bag.slice(0, tune.bag_slots); cc_seen = o.chest; g.rooms = generateFloor(g.depth, lp_skulls(g)); g.checkpoint = 0; const f = bonfireOf(g); if (f) { f.bf_used = !!o.fire[0]; f.bf_n = o.fire[1]; f.meta_cold = !!o.fire[2]; f.bf_back = f.bf_n > 0 && bonfireCalls(f) < 1; } p.restore(); p.hp = clamp(o.hp, 1, p.maxHp); p.flasks = Math.min(o.flasks, p.maxFlasks); g.enterRoom(0);
  for (const it of o.bag.slice(tune.bag_slots)) bag_drop(g, it); // taken from the stash into a bag that was full when the floor began
  g.toast(`Run ${g.lap}, floor ${g.depth}. You go on`);
}

// ---------------------------------------------------------------- the title: continue, new game, developer
let lp_pick = null, lp_sure = false;                              // what is chosen, and whether losing the saved game was confirmed
const lp_choices = () => [...(lp_read() ? ['continue'] : []), 'new', 'developer'];
function lp_choice() { const l = lp_choices(); if (!l.includes(lp_pick)) lp_pick = devMode ? 'developer' : l[0]; devMode = lp_pick === 'developer'; return lp_pick; }
function lp_move(d) { lp_choice(); const l = lp_choices(); lp_pick = l[(l.indexOf(lp_pick) + d + l.length) % l.length]; devMode = lp_pick === 'developer'; lp_sure = false; }
/** [label, note under it] for the chosen row. */
function lp_label() {
  const c = lp_choice(), o = c === 'continue' || c === 'new' ? lp_read() : null;
  return c === 'continue' ? [`CONTINUE  ·  RUN ${o.lap}, FLOOR ${o.depth}`, `${end_fmtTime(o.clock)} played`] : c === 'developer' ? ['DEVELOPER MODE', 'every enemy falls in one hit; progress is not saved'] : ['NEW GAME', !o ? '' : lp_sure ? 'Enter again: the saved game is lost' : `ends the saved game (run ${o.lap}, floor ${o.depth})`];
}
/** Enter on the title. begin() makes a fresh game in run. False: asked to confirm first. */
function lp_start(begin) {
  const c = lp_choice(), o = lp_read(); if (c === 'new' && o && !lp_sure) { lp_sure = true; return false; }
  df_begin(c === 'continue' && o ? o.diff : ''); begin(); run.lp_keep = true; lp_sure = false; lp_pick = null;
  if (c === 'continue' && o) { lp_unpack(run, o); lp_mark(run); ending_late(run); } else { META.v06.pity = (META.v06.pity || 0) + 1; lp_mark(run); lp_save(run); meta_save(); } return true;
}
