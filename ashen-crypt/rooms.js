// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-11-18
'use strict';
// rooms.js — floor variety: special room kinds (elite, shrine, trial, peddler, hall, altar),
// the post-treasure two-door fork, the Sealed Crypt wall, per-floor colour washes.
// Everything plugs in through the extension layer in game.js (pipe/ask/on, ROOM_KINDS, MODES).

// ---------------------------------------------------------------- data
const RM_SPECIALS = ['elite', 'shrine', 'trial', 'peddler', 'hall', 'altar'];
const RM_WEIGHTS = { elite: 15, shrine: 10, trial: 10, peddler: 10, hall: 10, altar: 5 };
const RM_COLORS = {
  elite: [235, 95, 35], shrine: [215, 206, 182], trial: [255, 90, 120],
  peddler: [120, 200, 150], hall: [120, 150, 205], altar: [170, 80, 215],
};
const RM_LABEL = {
  combat: 'Combat', elite: 'Elite — Charm', shrine: 'Shrine — Charm for blood', trial: 'Ember Trial — Souls',
  peddler: 'Ash Peddler — Wares', hall: 'Collapsed Hall — Cache', altar: 'Cursed Altar — Relic', rest: 'Bonfire', treasure: 'Treasure',
};
const RM_ENEMY_NAMES = { hollow: 'Hollow', archer: 'Archer', knight: 'Knight', wisp: 'Wisp', reassembler: 'Reassembler', priest: 'Pyre Priest', mourner: 'Mourner' };
const RM_WARES = {
  charm: { name: 'Bone Charm', desc: 'A random charm, worn until death.', price: 160 },
  whetstone: { name: 'Ember Whetstone', desc: '+10% damage for this run.', price: 150 },
  refill: { name: 'Ash Draught', desc: 'Refill every flask.', price: 50 },
  flask: { name: 'Spare Flask', desc: '+1 flask charge for this run.', price: 200 },
  glue: { name: 'Bone Glue', desc: 'Mend 50 HP at once.', price: 40 },
};
const RM_CURSES = {
  wrath: { name: 'Curse of Wrath', short: 'Wrath', desc: () => `Enemies deal +${Math.round(tune.rm_curse_dmg * 100)}% damage` },
  thin: { name: 'Curse of Thin Blood', short: 'Thin Blood', desc: () => 'Flasks heal 30% less' },
  brittle: { name: 'Curse of Brittle Breath', short: 'Brittle Breath', desc: () => 'No stamina regen for 1s after a hit' },
};
// The Ash Peddler: Mardle, who sold urns to mourners and now sells to the dead. Wry, tired, never cruel.
const RM_PEDDLER_NAME = 'Mardle';
/** Greeting on entering his room, by META.runs: [minRuns, line] (last match wins). */
const RM_PEDDLER_GREET = [
  [0, 'A customer! Fresh-dug, by the smell. I am Mardle. I sell.'],
  [1, 'Back again? The crypt spits you out, you crawl back. Good.'],
  [3, 'You again. Mardle remembers faces. Even ones without skin.'],
  [6, 'My oldest customer. No discount. I am a man of principle.'],
  [12, 'Still descending? Still buying? Then we are both still here.'],
];
/** What he says about the head you wear (current skull key). */
const RM_PEDDLER_SKULL = {
  wanderer: 'A plain head. Nobody robs a plain head.',
  shade: 'A Shade. Mind it does not leave without you.',
  warden: 'Warden bone. Heavy. Your neck must hate you.',
  wick: 'A Wick! Keep it well away from my canvas.',
  hush: 'The Hush. Say nothing, then. I will talk for two.',
  gravedigger: 'A Gravedigger. Dug his own way down, I expect.',
  glasscrown: 'The Glass Crown. Do not sit near my wares.',
};
/** On your candles: none left / one left / all burning. */
const RM_PEDDLER_CANDLES = {
  none: 'No candles left? Buy as if it were your last. It is.',
  one: 'One candle. I have seen brighter wakes.',
  full: 'Every candle lit. Someone up there still misses you.',
};
const RM_PEDDLER_LINES = [
  'Souls for ash, ash for souls.', 'Mind the wagon. It is my home.', 'I sold urns to the grieving. Now I sell to the buried.',
  'Buy something. The dead are poor company.', 'Bone Glue! Sticks to anything. Mostly you.', 'Do not lean on the wagon. It leans back.',
  'Every soul spent here is one the Mother never eats.', 'Haggle? With what tongue?',
];
/** Shop opened: picked by runs + depth. */
const RM_PEDDLER_OPEN = ['Look, but do not lick.', 'Everything is used. So are you.', 'Prices are fixed. Like my axle.', 'Touch nothing you cannot afford.'];
const RM_PEDDLER_THANKS = [
  'Robbery. I accept.', 'At that price I weep. Inside. Quietly.', 'Done. Tell no one what you paid.',
  'Ash to ash, coin to me.', 'Spend it well, little bones.', 'A fair trade. I hate fair trades.',
];
/** Not enough souls. */
const RM_PEDDLER_BROKE = ['Not enough souls. Come back heavier.', 'Your purse is lighter than your skull.', 'I give no credit. The dead default.'];
function rm_runs() { return typeof META === 'object' && META ? META.runs || 0 : 0; }
/** The greeting line for this many finished runs. */
function rm_peddlerGreet() { let l = RM_PEDDLER_GREET[0][1]; for (const [n, s] of RM_PEDDLER_GREET) if (rm_runs() >= n) l = s; return l; }
/** A remark on what the player carries: candles when they are telling, else the skull. */
function rm_peddlerCarry(g) {
  const c = g.meta_candles, m = g.meta_maxCandles;
  if (c !== undefined && c <= 0) return RM_PEDDLER_CANDLES.none;
  if (c === 1) return RM_PEDDLER_CANDLES.one;
  const sk = RM_PEDDLER_SKULL[g.skulls && g.skulls[g.skullIdx]];
  if (sk && (g.depth + rm_runs()) % 2 === 0) return sk;
  if (c !== undefined && c === m) return RM_PEDDLER_CANDLES.full;
  return sk || RM_PEDDLER_LINES[0];
}
const RM_FLOOR_TINT = [[96, 70, 170], [210, 84, 40], [112, 132, 156]]; // floor 1 cold violet, 2 kiln orange-red, 3 ashen blue-grey

let rm_T = 0; // last known game time, for wrapped enemy draws

// ---------------------------------------------------------------- helpers
function rm_param(name) {
  try { return typeof location !== 'undefined' ? new URLSearchParams(location.search).get(name) : null; } catch (e) { return null; }
}
/** Per-run state of this module (created lazily on the Game). */
function rm_st(g) {
  if (!g.rm) g.rm = { hpMult: 1, curses: [], extraFlasks: 0, dmgBonus: 0, rooms: null, fork: null };
  return g.rm;
}
function rm_hasCurse(g, id) { return !!(g && g.rm && g.rm.curses.includes(id)); }
/** Gives a Bone Charm through combat.js when it exists. Returns the charm's name or null. */
function rm_giveCharm(g) {
  let def = null;
  try { def = grantCharm(g); } catch (e) { def = null; }
  return def ? (def.name || 'Bone Charm') : null;
}
function rm_spawnRows(depth) { return TABLES.spawn_table.filter(r => r[1] <= depth); }
function rm_pickEnemy(depth) {
  const t = rm_spawnRows(depth);
  const i = rngWeighted(t.map((_, k) => k), t.map(r => r[2]));
  return { kind: t[i][0], place: t[i][3] };
}
function rm_burstSouls(g, x, y, n) {
  g.souls += n;
  g.floaters.add(`+${n}`, x, y - 20, PAL.GOLD, 1.4);
  g.particles.burst(x, y, PAL.GOLD, 34, 260, 0.9, 4);
  g.sfx('souls');
}
/** Rounded plaque with a label, used over the fork doors and the altar. */
function rm_plaque(text, x, y, col, a = 255) {
  G.font = 'bold 14px ' + SANS;
  const w = Math.ceil(G.measureText(text).width) + 22;
  rect(PAL.UI_BG, x - w / 2, y - 12, w, 24, 0, 6, 210 * a / 255);
  rect(col, x - w / 2, y - 12, w, 24, 1, 6, a);
  circle(col, x - w / 2 + 7, y, 2, 0, a); circle(col, x + w / 2 - 7, y, 2, 0, a);
  textC(text, 'bold 14px ' + SANS, col, x, y + 1, a);
}
function rm_speech(text, x, y) {
  G.font = '14px ' + SERIF;
  const w = Math.ceil(G.measureText(text).width) + 20, h = 26;
  const bx = Math.max(8, Math.min(960 - w - 8, x - w / 2));
  rect([28, 24, 34], bx, y - h, w, h, 0, 8, 230);
  rect(PAL.BONE_DARK, bx, y - h, w, h, 1, 8);
  poly([28, 24, 34], [[x - 7, y - 1], [x + 7, y - 1], [x + 2, y + 9]]);
  line(PAL.BONE_DARK, [x - 7, y], [x + 2, y + 9], 1); line(PAL.BONE_DARK, [x + 7, y], [x + 2, y + 9], 1);
  textC(text, '14px ' + SERIF, PAL.BONE, bx + w / 2, y - h / 2);
}
/** Small bone charm amulet icon. */
function rm_charmIcon(x, y, col, time, k = 1) {
  glowAdd(x, y, 22 * k, scaleCol(col, 0.35), 0.9);
  circle(col, x, y - 2 * k, 8 * k, Math.max(1, 2 * k));
  line(col, [x - 9 * k, y - 10 * k], [x, y - 16 * k], Math.max(1, k)); line(col, [x + 9 * k, y - 10 * k], [x, y - 16 * k], Math.max(1, k));
  poly(PAL.BONE, [[x - 3 * k, y + 3 * k], [x + 3 * k, y + 3 * k], [x, y + 13 * k]]);
  circle(PAL.EMBER, x, y - 2 * k, 3 * k);
  glowAdd(x, y - 2 * k, 8 * k, [120, 60, 20], 0.6 + 0.4 * Math.sin(time * 4));
}
function rm_flaskIcon(x, y, fill = true) {
  rect(PAL.UI_BG, x - 3, y - 12, 6, 5); rect([80, 60, 50], x - 2, y - 11, 4, 4);
  circle(fill ? PAL.EMBER : PAL.UI_PANEL, x, y, 8); circle(PAL.UI_BG, x, y, 8, 2);
  if (fill) circle([255, 214, 130], x - 2, y - 2, 2);
}
function rm_glueIcon(x, y) {
  rect([110, 96, 80], x - 8, y - 6, 16, 16, 0, 3); rect(PAL.BONE_DARK, x - 8, y - 6, 16, 16, 1, 3);
  rect([70, 52, 44], x - 9, y - 10, 18, 5, 0, 2);
  poly(PAL.BONE, [[x - 5, y - 6], [x + 4, y - 6], [x + 2, y + 2], [x - 1, y - 1]]);
  _bone([x - 6, y + 5], [x + 6, y + 5], PAL.BONE, 2);
}
function rm_whetIcon(x, y) {
  poly(PAL.STONE_LIGHT, [[x - 11, y + 6], [x + 9, y - 8], [x + 12, y - 4], [x - 8, y + 10]]);
  line(PAL.EMBER, [x - 8, y + 5], [x + 9, y - 6], 2);
  glowAdd(x, y, 14, [120, 50, 16], 0.8);
}
function rm_wareIcon(id, x, y, time) {
  if (id === 'charm') rm_charmIcon(x, y, PAL.BONE, time, 1);
  else if (id === 'refill') rm_flaskIcon(x, y, true);
  else if (id === 'flask') { rm_flaskIcon(x - 4, y, false); line(PAL.GOLD, [x + 6, y - 8], [x + 14, y - 8], 2); line(PAL.GOLD, [x + 10, y - 12], [x + 10, y - 4], 2); }
  else if (id === 'glue') rm_glueIcon(x, y);
  else rm_whetIcon(x, y);
}

// ---------------------------------------------------------------- floor plan
on('floorPlan', (kinds, depth) => {
  const k = kinds.slice();
  const lastCombat = k.lastIndexOf('combat');
  const slots = [];
  for (let i = 1; i < k.length; i++) if (k[i] === 'combat' && i !== lastCombat && k[i] !== 'boss') slots.push(i);
  if (depth === 1) slots.splice(0, tune.start_fights); // the run opens with plain fights
  if (!slots.length) return k;
  const items = RM_SPECIALS.concat(['combat']);
  const weights = RM_SPECIALS.map(n => RM_WEIGHTS[n]).concat([tune.rm_combat_weight]);
  let specials = 0;
  for (const i of slots) {
    if (specials >= tune.rm_max_specials) break;
    const pick = rngWeighted(items, weights);
    if (pick !== 'combat') { k[i] = pick; specials++; }
  }
  if (!k.includes('peddler') && !k.includes('shrine')) k[rngChoice(slots)] = rng() < 0.5 ? 'peddler' : 'shrine';
  const force = rm_param('rmforce'); // dev check only: ?rmforce=<kind> puts that kind in the first free slot
  if (force && RM_SPECIALS.includes(force) && !k.includes(force)) k[slots[0]] = force;
  return k;
});

// ---------------------------------------------------------------- COMBAT room layouts
/** Hand-shaped ledge arrangements for ordinary combat rooms, built from the same stone ledges.
 *  Each row: [x as a fraction of the fighting span, height above the floor, width]. Heights stay
 *  within one jump (~135 px) of the floor or of the ledge below, so every ledge is reachable. */
const RM_LAYOUTS = {
  perch:  [[0.5, 118, 190]],                                         // one archer perch over an open pit of a fight
  tower:  [[0.3, 92, 150], [0.5, 184, 170], [0.7, 92, 150]],         // steps up to a high nest: climb to silence it
  twin:   [[0.22, 108, 200], [0.78, 108, 200]],                      // two balconies, open middle
  bridge: [[0.5, 104, 440]],                                         // a long mezzanine splits the room in two levels
  stairs: [[0.18, 86, 150], [0.36, 160, 150], [0.62, 96, 170], [0.84, 96, 130]], // a rise and a run
};
const RM_LAYOUT_W = { perch: 3, tower: 2, twin: 3, bridge: 2, stairs: 2 };
const RM_ENTRY_CLEAR = 420; // px from the left wall kept free of enemies at the entrance
function rm_combatLayout(room) {
  const w = room.width, x0 = 360, x1 = w - 360, span = Math.max(200, x1 - x0);
  const keys = Object.keys(RM_LAYOUTS), name = rngWeighted(keys, keys.map(k => RM_LAYOUT_W[k]));
  room.solids = room.solids.filter(s => !room.platforms.includes(s));
  room.platforms = RM_LAYOUTS[name].map(([fx, h, pw]) => {
    const cx = x0 + fx * span + rngInt(-30, 30);
    return new R(Math.round(cx - pw / 2), FLOOR_Y - h, pw, 18);
  });
  room.solids.push(...room.platforms);
  room.rm_layout = name;
  // Re-place the chosen enemies by role: shooters take the highest ledge, a melee guard stands
  // beneath it, the rest spread out past the entrance; flyers hover above the open floor.
  const byHeight = room.platforms.slice().sort((a, b) => a.y - b.y);
  const placeOf = Object.fromEntries(TABLES.spawn_table.map(r => [r[0], r[3]]));
  const kinds = room.spawns.map(s => s[0]);
  const out = [], ground = [];
  let perch = 0, guardX = null;
  for (const k of kinds) {
    const pl = placeOf[k];
    if (pl === 'platform' && perch < byHeight.length) {
      const p = byHeight[perch++];
      out.push([k, p.centerx - 14, p.top]);
      if (guardX === null && p.centerx > RM_ENTRY_CLEAR + 80) guardX = p.centerx;
    } else if (pl === 'air') out.push([k, rngInt(RM_ENTRY_CLEAR + 120, w - 220), FLOOR_Y - 160]);
    else ground.push(k);
  }
  const gx0 = RM_ENTRY_CLEAR + 100, gx1 = w - 240, n = ground.length;
  ground.forEach((k, i) => {
    let x = n === 1 ? (gx0 + gx1) / 2 : gx0 + (gx1 - gx0) * (i / (n - 1));
    if (i === 0 && guardX !== null) x = guardX + rngInt(-50, 50);   // the guard under the perch
    else x += rngInt(-60, 60);
    out.push([k, Math.round(Math.max(gx0, Math.min(gx1, x))), FLOOR_Y]);
  });
  room.spawns = out;
}
// Floors 2 and 3 open on a landing, not a bonfire: the only bonfire of a floor burns before its boss.
ROOM_KINDS.landing = { mapColor: PAL.MUTED, setup(room) { room.cleared = true; } };
ROOM_KINDS.combat = {
  mapColor: PAL.MUTED,
  setup(room) { if (room.spawns.length) rm_combatLayout(room); },
};

// ---------------------------------------------------------------- run-wide pipes (shrine, peddler, altar)
on('runStart', g => { g.rm = null; rm_st(g); });
on('maxHp', (v, p) => (p.game && p.game.rm ? v * p.game.rm.hpMult : undefined));
on('flaskCharges', (v, p) => (p.game && p.game.rm && p.game.rm.extraFlasks ? v + p.game.rm.extraFlasks : undefined));
on('dmgMult', (v, p) => (p.game && p.game.rm && p.game.rm.dmgBonus ? v + p.game.rm.dmgBonus : undefined));
on('playerTakeDamage', (dmg, p) => (rm_hasCurse(p.game, 'wrath') ? dmg * (1 + tune.rm_curse_dmg) : undefined));
on('flaskHeal', (v, p) => (rm_hasCurse(p.game, 'thin') ? v * 0.7 : undefined));
on('playerHurt', p => { if (rm_hasCurse(p.game, 'brittle')) p.staminaWait = Math.max(p.staminaWait, 1.0); });

// ---------------------------------------------------------------- ELITE ("Ashen" enemies)
function rm_makeElite(en) {
  if (!en || en.rm_elite) return en;
  en.rm_elite = true;
  if (typeof en.max_hp === 'number') { en.max_hp = Math.round(en.max_hp * tune.rm_elite_hp); en.hp = en.max_hp; }
  else if (typeof en.hp === 'number') en.hp = Math.round(en.hp * tune.rm_elite_hp);
  if (typeof en.dmg === 'number') en.dmg = Math.max(1, Math.round(en.dmg * tune.rm_elite_dmg));
  if (typeof en.souls === 'number') en.souls = Math.round(en.souls * tune.rm_elite_souls);
  rm_applyAffix(en);
  const orig = en.draw.bind(en);
  en.draw = cam => { rm_eliteBack(en, cam); orig(cam); rm_eliteFront(en, cam); };
  return en;
}
/** Elite affixes (room variety): each elite gets ONE, drawn with rng() from those its class supports.
 *  Swift: own copy of the stat table with windup x rm_aff_swift (min 0.4 s) — classes with t.windup.
 *  Relentless: always follows a swing with a second one — base Enemy melee (uses enemies.js
 *  `comboLeft` when that field exists, else re-enters windup once after the attack itself).
 *  Stalwart: the first rm_aff_poise hits that would stagger it only shove it — any takeHit + state. */
const RM_AFFIXES = {
  swift: { name: 'Swift', col: [150, 210, 255], ok: en => !!(en.t && typeof en.t.windup === 'number') },
  relentless: { name: 'Relentless', col: [255, 120, 90], ok: en => en instanceof Enemy && en.t && !en.t.ranged },
  stalwart: { name: 'Stalwart', col: [220, 205, 160], ok: en => typeof en.takeHit === 'function' && 'state' in en },
};
function rm_applyAffix(en) {
  const keys = Object.keys(RM_AFFIXES).filter(k => RM_AFFIXES[k].ok(en));
  if (!keys.length) return;
  const a = rngChoice(keys); en.rm_affix = a;
  if ((a === 'swift' || a === 'relentless') && typeof en._enterWindup === 'function') {
    // enemies.js resets windup_len / comboLeft on every new windup: adjust right after it
    const ew = en._enterWindup.bind(en);
    en._enterWindup = (...args) => {
      const r = ew(...args);
      if (a === 'swift') en.windup_len = Math.max(0.4, en.windup_len * tune.rm_aff_swift);
      else { en.rm_relentless = true; en.comboLeft = Math.max(en.comboLeft | 0, 1); }
      return r;
    };
  } else if (a === 'swift') en.t = Object.assign({}, en.t, { windup: Math.max(0.4, en.t.windup * tune.rm_aff_swift) });
  else if (a === 'relentless') {
    en.rm_relentless = true; en.rm_followed = false;
    const up = en.update.bind(en);
    en.update = (...args) => {
      const prev = en.state, r = up(...args), st = en.state;
      if (st === 'windup' && prev !== 'windup') {
        if (typeof en.comboLeft === 'number') en.comboLeft = Math.max(en.comboLeft, 1);
        else if (prev !== 'recover' && prev !== 'attack') en.rm_followed = false;
      } else if (typeof en.comboLeft !== 'number' && prev === 'attack' && st === 'recover' && !en.rm_followed && en.alive) {
        en.rm_followed = true; en.setState('windup'); // the follow-up swing
      }
      return r;
    };
  } else if (a === 'stalwart') {
    en.rm_poise = tune.rm_aff_poise;
    const hit = en.takeHit.bind(en);
    en.takeHit = (dmg, fromX, ...rest) => {
      const s0 = en.state, t0 = en.state_t, vy = en.vel ? en.vel.y : 0;
      const died = hit(dmg, fromX, ...rest);
      if (!died && en.rm_poise > 0 && en.state === 'stagger' && s0 !== 'stagger') {
        en.rm_poise--; en.state = s0; en.state_t = t0;
        if (en.vel) { en.vel.y = vy; en.vel.x = tune.pf_knock_heavy * (en.rect.centerx > fromX ? 1 : -1); }
      }
      return died;
    };
  }
}
function rm_eliteBack(en, cam) {
  const r = en.rect, cx = r.centerx - cam, cy = r.centery, t = rm_T;
  const pulse = 0.5 + 0.5 * Math.sin(t * 5 + r.x * 0.01);
  glowAdd(cx, cy, Math.max(r.w, r.h) * 1.2 + 8 * pulse, [110, 44, 12], 0.9);
  // ash flames licking up the silhouette
  for (let i = 0; i < 5; i++) {
    const fx = r.x - cam + (i + 0.5) * r.w / 5;
    _flame([fx, r.bottom - 2], 10, 18 + 14 * hh(i * 13 + 5), t, i * 2.3, 0.9);
  }
  ellipse([255, 110, 40], cx - r.w * 0.8, r.bottom - 5, r.w * 1.6, 10, 0, 50 + 40 * pulse);
}
const RM_OWN_EYES = new Set(['hollow', 'archer', 'reassembler', 'gnawer', 'bonehound', 'wisp']); // painted: their eyes burn already
function rm_eliteFront(en, cam) {
  const r = en.rect, cx = r.centerx - cam, t = rm_T, f = en.facing || 1;
  // burning eyes: an ember glare over the head
  const ey = r.y + Math.max(8, r.h * 0.2), ex = cx + f * r.w * 0.12;
  if (!RM_OWN_EYES.has(en.kind)) for (const dx of [-5, 5]) {
    glowAdd(ex + dx, ey, 12 + 3 * Math.sin(t * 9 + dx), [200, 90, 20], 1.0);
    circle([255, 200, 110], ex + dx, ey, 2);
  }
  // rising cinders
  for (let i = 0; i < 6; i++) {
    const p = _artMod(t * 0.8 + hh(i * 7 + (r.w | 0)), 1);
    const px = r.x - cam + hh(i * 3 + 1) * r.w + Math.sin(t * 3 + i) * 4;
    const py = r.y - p * 40;
    rect(lerpCol(PAL.EMBER, [80, 40, 30], p), Math.trunc(px), Math.trunc(py), 2, 2);
  }
}
/** Name and affix over an elite, upright above its hp bar. */
function rm_eliteLabel(en, cam) {
  const top = hurtBox(en).top - 16, cx = en.rect.centerx - cam;
  const nm = 'Ashen ' + (RM_ENEMY_NAMES[en.kind] || (String(en.kind || 'Vessel').charAt(0).toUpperCase() + String(en.kind || 'vessel').slice(1)));
  const lx = Math.max(70, Math.min(960 - 70, cx)); // keep the label on screen near the edges
  textC(nm, 'bold 13px ' + SANS, PAL.EMBER, lx, top - 23);
  const af = RM_AFFIXES[en.rm_affix];
  if (af) {
    const extra = en.rm_affix === 'stalwart' ? ' ' + '◆'.repeat(Math.max(0, en.rm_poise | 0)) : '';
    textC(af.name + extra, 'bold 11px ' + SANS, af.col, lx, top - 9);
  }
}
on('drawFront', (g, cam) => { for (const en of g.enemies) if (en.rm_elite && en.alive && en.rect && en.rect.x > -9000) rm_eliteLabel(en, cam); });
on('spawnEnemy', (kind, x, yb, depth, g) => {
  if (typeof kind !== 'string' || kind.indexOf('elite:') !== 0) return null;
  const base = kind.slice(6);
  const en = ask('spawnEnemy', base, x, yb, depth, g) || makeEnemy(base, x, yb, depth);
  return rm_makeElite(en);
});
/** Scorched banner hanging from the ceiling (elite arena dressing). */
function rm_bannerProp(x) {
  return {
    draw(cam, time) {
      const sx = x - cam; if (sx < -60 || sx > 1020) return;
      line(PAL.IRON, [sx - 26, 120], [sx + 26, 120], 4);
      for (const dx of [-20, 20]) line(PAL.IRON_LIGHT, [sx + dx, 0], [sx + dx, 120], 1);
      const sway = Math.sin(time * 1.3 + x) * 4;
      poly([70, 28, 30], [[sx - 22, 122], [sx + 22, 122], [sx + 22 + sway, 230], [sx + 8 + sway, 214], [sx + sway, 236], [sx - 10 + sway, 216], [sx - 22 + sway, 226]]);
      lines([40, 16, 18], false, [[sx - 22, 122], [sx - 22 + sway, 226]], 2);
      // charred lower edge glows
      for (let i = 0; i < 4; i++) circle(PAL.EMBER, sx - 15 + i * 10 + sway, 222 - (i % 2) * 8, 1);
      drawSkullIcon(sx + sway * 0.5, 162, 'wanderer', [150, 60, 44], 1, 11);
    },
  };
}
ROOM_KINDS.elite = {
  mapColor: RM_COLORS.elite,
  width: () => 1400,
  setup(room, depth) {
    const w = room.width;
    const pl = [new R(300, FLOOR_Y - 110, 200, 18), new R(w - 560, FLOOR_Y - 110, 200, 18)];
    room.platforms.push(...pl); room.solids.push(...pl);
    const e = rm_pickEnemy(depth);
    room.spawns.push(['elite:' + e.kind, w - 460, e.place === 'air' ? FLOOR_Y - 160 : FLOOR_Y]);
    room.cleared = false; room.rm_rewarded = false; room.rm_lastX = w - 460;
    room.props.push(rm_bannerProp(Math.floor(w * 0.35)), rm_bannerProp(Math.floor(w * 0.7)));
  },
};

// ---------------------------------------------------------------- SHRINE (Ossuary Shrine)
function rm_drawShrine(pr, cam, time) {
  const r = pr.rect, sx = r.x - cam, cx = sx + r.w / 2, b = r.bottom;
  if (sx < -200 || sx > 1160) return;
  const lit = !pr.used;
  if (lit) glowAdd(cx, b - 60, 110, [60, 40, 30], 0.8);
  // base slab and steps
  rect(PAL.STONE, sx - 26, b - 14, r.w + 52, 14, 0, 2); rect(PAL.STONE_LIGHT, sx - 26, b - 14, r.w + 52, 3);
  rect(PAL.STONE, sx - 10, b - 34, r.w + 20, 22, 0, 2); rect(PAL.STONE_LIGHT, sx - 10, b - 34, r.w + 20, 3);
  // stacked skulls in the altar's face
  for (let i = 0; i < 5; i++) drawSkullIcon(sx - 2 + i * (r.w + 4) / 4, b - 22, 'wanderer', lit ? [200, 190, 166] : [130, 122, 108], 1, 6);
  // rib arch
  for (let i = 0; i < 4; i++) {
    const k = 0.55 + i * 0.15;
    arc(lit ? PAL.BONE : PAL.BONE_DARK, cx - r.w * k * 0.6, b - 34 - r.w * k * 0.9, r.w * k * 1.2, r.w * k * 1.6, 0.15, Math.PI - 0.15, 3);
  }
  line(PAL.BONE_DARK, [cx, b - 34], [cx, b - 34 - r.w * 1.2], 4); // spine
  for (let y = b - 44; y > b - 34 - r.w * 1.15; y -= 9) line(PAL.BONE, [cx - 4, y], [cx + 4, y], 2);
  // femur crossbar and offering bowl
  _bone([sx - 6, b - 40], [sx + r.w + 6, b - 40], PAL.BONE, 3);
  ellipse([60, 30, 34], cx - 16, b - 46, 32, 10); ellipse(PAL.BLOOD, cx - 12, b - 45, 24, 6, 0, lit ? 200 : 90);
  // candles
  for (const [dx, h] of [[-30, 22], [-20, 14], [r.w + 20, 18], [r.w + 30, 12]]) {
    const x = sx + dx;
    rect([226, 214, 190], x - 3, b - 14 - h, 6, h); rect(PAL.BONE_DARK, x - 3, b - 14 - h, 6, h, 1);
    if (lit) { _flame([x, b - 14 - h], 6, 12, time, dx, 1); glowAdd(x, b - 22 - h, 18, [90, 50, 18], 0.8); }
    else line(PAL.MUTED, [x, b - 16 - h], [x + Math.sin(time * 2 + dx) * 3, b - 30 - h], 1);
  }
  // the offered charm hovers in the arch
  if (lit) rm_charmIcon(cx, b - 76 + Math.sin(time * 2) * 4, PAL.BONE, time, 1.1);
  else textC('The bones are sated', 'italic 13px ' + SERIF, PAL.MUTED, cx, b - 130);
}
function rm_shrineUse(g, room, pr) {
  if (pr.used) return;
  const st = rm_st(g), p = g.player;
  st.hpMult *= 1 - tune.rm_shrine_cost;
  p.hp = Math.max(1, Math.min(p.hp, p.maxHp));
  pr.used = true; pr.active = false;
  g.particles.burst(p.rect.centerx, p.rect.centery, PAL.BLOOD, 22, 220);
  g.particles.burst(pr.rect.centerx, pr.rect.y + 10, PAL.BONE, 30, 240, 0.8, 3);
  g.addShake(6); g.sfx('hurt');
  const nm = rm_giveCharm(g);
  if (nm) { g.toast(`The bones accept — ${nm}`); g.sfx('pickup'); }
  else { st.dmgBonus += 0.12; g.toast('Ossuary Blessing: +12% damage'); g.sfx('levelup'); }
  g.floaters.add(`-${Math.round(tune.rm_shrine_cost * 100)}% max HP`, p.rect.centerx, p.rect.top - 14, PAL.BLOOD, 1.4);
}
ROOM_KINDS.shrine = {
  mapColor: RM_COLORS.shrine,
  width: () => 1100,
  setup(room) {
    const mid = Math.floor(room.width / 2);
    const pr = {
      rect: new R(mid - 34, FLOOR_Y - 96, 68, 96), used: false, active: true,
      interact: { prompt: () => `F  Offer ${Math.round(tune.rm_shrine_cost * 100)}% max HP for a Bone Charm`, use: g => rm_shrineUse(g, room, pr) },
      draw(cam, time) { rm_drawShrine(this, cam, time); },
    };
    room.props.push(pr);
  },
};

// ---------------------------------------------------------------- TRIAL (Ember Trial)
/** Invisible stand-in that keeps the room uncleared while a trial runs. Never hittable. */
class rm_Sentinel {
  constructor() { this.kind = 'rm_sentinel'; this.rm_sentinel = true; this.rect = new R(-99999, -99999, 1, 1); this.hp = 1; this.max_hp = 1; this.souls = 0; this.gone = false; }
  get alive() { return !this.gone; }
  takeHit() { return false; }
  update() {}
  draw() {}
}
const RM_TRIAL_WAVES = [1.2, 10, 20];
function rm_trialStart(g, room) {
  const sen = new rm_Sentinel();
  room.rm_trial = { t: 0, wave: 0, sen, done: false };
  g.enemies.push(sen);
  g.toast('EMBER TRIAL — endure the waves'); g.sfx('slam'); g.addShake(6);
}
function rm_trialSpawnWave(g, room, tr) {
  const n = Math.min(5, 1 + tr.wave + (g.depth - 1)); // floor 1: 1-2-3, floor 3: 3-4-5
  const px = g.player.rect.centerx;
  for (let i = 0; i < n; i++) {
    const e = rm_pickEnemy(g.depth);
    let x = rngInt(220, room.width - 220);
    for (let k = 0; k < 8 && Math.abs(x - px) < 280; k++) x = rngInt(220, room.width - 220);
    const yb = e.place === 'air' ? FLOOR_Y - 160 : FLOOR_Y;
    const en = g.spawn(e.kind, x, yb);
    g.enemies.push(en);
    g.particles.line(x - 24, x + 24, FLOOR_Y, PAL.EMBER, 26, 0.6);
    g.particles.burst(x, yb - 30, [255, 110, 60], 16, 200, 0.6, 3);
  }
  tr.wave++;
  g.floaters.add(`WAVE ${tr.wave}`, px, g.player.rect.top - 40, PAL.EMBER, 1.2);
  g.sfx('slam'); g.addShake(5);
}
function rm_trialUpdate(g, room, dt) {
  const tr = room.rm_trial; if (!tr || tr.done || g.player.dead) return;
  tr.t += dt;
  const foes = g.enemies.filter(e => e !== tr.sen && e.alive);
  if (tr.wave < 3 && !foes.length && tr.t > 2 && tr.t < RM_TRIAL_WAVES[tr.wave] - 1.5) tr.t = RM_TRIAL_WAVES[tr.wave] - 1.5; // cleared early: next wave comes sooner
  if (tr.wave < 3 && tr.t >= RM_TRIAL_WAVES[tr.wave]) rm_trialSpawnWave(g, room, tr);
  if (tr.wave >= 3 && (!foes.length || tr.t >= tune.rm_trial_time)) {
    for (const e of foes) g.particles.burst(e.rect.centerx, e.rect.centery, [150, 140, 160], 24, 220, 0.8, 4);
    g.enemies = g.enemies.filter(e => e !== tr.sen && !foes.includes(e));
    tr.sen.gone = true; tr.done = true; room.rm_trialDone = true; room.cleared = true;
    const p = g.player;
    rm_burstSouls(g, p.rect.centerx, p.rect.top, Math.round(tune.rm_trial_souls * g.depth));
    g.toast('TRIAL ENDURED'); g.sfx('clear'); g.addShake(10);
    g.particles.line(p.rect.centerx - 200, p.rect.centerx + 200, FLOOR_Y, PAL.GOLD, 40, 0.7);
  }
}
function rm_drawBrazier(pr, cam, time) {
  const room = pr.room, tr = room.rm_trial, sx = pr.x - cam, b = FLOOR_Y;
  if (sx < -120 || sx > 1080) return;
  const heat = room.rm_trialDone ? 0.25 : tr ? 0.5 + 0.5 * Math.min(1, tr.wave / 3) : 0.3;
  glowAdd(sx, b - 150, 120 * heat + 30, [110, 46, 14], 0.9);
  // obelisk
  poly(PAL.STONE, [[sx - 26, b], [sx + 26, b], [sx + 16, b - 120], [sx - 16, b - 120]]);
  poly(PAL.STONE_LIGHT, [[sx - 26, b], [sx - 18, b], [sx - 10, b - 120], [sx - 16, b - 120]]);
  rect(PAL.STONE_LIGHT, sx - 34, b - 10, 68, 10, 0, 2);
  // three wave runes, lit as waves come
  for (let i = 0; i < 3; i++) {
    const y = b - 30 - i * 28, on = tr ? tr.wave > i : room.rm_trialDone;
    const c = on ? PAL.EMBER : [60, 50, 66];
    lines(c, true, [[sx, y - 9], [sx + 7, y], [sx, y + 9], [sx - 7, y]], 2);
    if (on) glowAdd(sx, y, 16, [120, 50, 14], 0.9);
  }
  // bowl and fire
  poly(PAL.IRON, [[sx - 34, b - 128], [sx + 34, b - 128], [sx + 22, b - 144], [sx - 22, b - 144]].map(([x, y]) => [x, y + 16]));
  rect(PAL.IRON_LIGHT, sx - 36, b - 132, 72, 4, 0, 2);
  _flame([sx, b - 132], 40 * heat + 14, 70 * heat + 20, time, 3, 1);
  if (!tr && !room.rm_trialDone) textC('The flame waits for a challenger', 'italic 13px ' + SERIF, PAL.MUTED, sx, b - 230);
}
ROOM_KINDS.trial = {
  mapColor: RM_COLORS.trial,
  width: () => 1400,
  setup(room) {
    const w = room.width;
    const pl = [new R(250, FLOOR_Y - 105, 180, 18), new R(w - 470, FLOOR_Y - 105, 180, 18)];
    room.platforms.push(...pl); room.solids.push(...pl);
    room.cleared = false; room.rm_trialDone = false; room.rm_trial = null;
    room.props.push({ room, x: Math.floor(w / 2), draw(cam, time) { rm_drawBrazier(this, cam, time); } });
  },
};

// ---------------------------------------------------------------- PEDDLER (Ash Peddler)
function rm_drawPeddler(pr, cam, time) {
  const r = pr.rect, sx = r.x - cam, cx = sx + r.w / 2;
  if (sx < -200 || sx > 1160) return;
  const bob = Math.sin(time * 2.1) * 3, b = r.bottom;
  // rug with wares
  poly([70, 34, 40], [[cx + 34, b], [cx + 150, b], [cx + 140, b - 6], [cx + 42, b - 6]]);
  for (let x = cx + 46; x < cx + 140; x += 10) line([120, 70, 50], [x, b - 1], [x + 2, b - 5], 1);
  rm_flaskIcon(cx + 64, b - 16, true);
  rm_glueIcon(cx + 92, b - 14);
  rm_charmIcon(cx + 122, b - 18 + Math.sin(time * 2.5) * 2, PAL.BONE_DARK, time, 0.8);
  // shadow
  ellipse(PAL.BLACK, cx - 34, b - 6, 68, 10, 0, 120);
  const top = b - 74 + bob;
  glowAdd(cx, top + 30, 70, [50, 36, 30], 0.8);
  // urn body
  const body = [[cx - 14, b - 2], [cx + 14, b - 2], [cx + 22, b - 14], [cx + 30, top + 36], [cx + 26, top + 18], [cx + 14, top + 8],
    [cx + 12, top], [cx - 12, top], [cx - 14, top + 8], [cx - 26, top + 18], [cx - 30, top + 36], [cx - 22, b - 14]];
  poly([108, 92, 98], body);
  poly([84, 70, 78], [[cx + 4, b - 2], [cx + 14, b - 2], [cx + 22, b - 14], [cx + 30, top + 36], [cx + 26, top + 18], [cx + 14, top + 8], [cx + 8, top + 8]]);
  lines([60, 50, 58], true, body, 2);
  // bands and glyphs
  line([150, 120, 90], [cx - 27, top + 26], [cx + 27, top + 26], 2);
  line([150, 120, 90], [cx - 22, b - 14], [cx + 22, b - 14], 2);
  for (let i = -2; i <= 2; i++) circle([150, 120, 90], cx + i * 9, b - 20, 1);
  // crack
  lines([50, 42, 50], false, [[cx - 20, top + 40], [cx - 14, top + 46], [cx - 17, top + 54], [cx - 10, top + 60]], 1);
  // handles
  arc([96, 80, 88], cx - 40, top + 14, 18, 22, Math.PI * 0.5, Math.PI * 1.5, 3);
  arc([96, 80, 88], cx + 22, top + 14, 18, 22, -Math.PI * 0.5, Math.PI * 0.5, 3);
  // lid (tilts when talking)
  const talk = pr.talkT > 0 ? Math.abs(Math.sin(time * 14)) : 0;
  const lidY = top - 2 - talk * 4;
  rect([120, 104, 110], cx - 15, lidY - 5, 30, 7, 0, 3); rect([60, 50, 58], cx - 15, lidY - 5, 30, 7, 1, 3);
  circle([150, 120, 90], cx, lidY - 8, 4);
  // face: ember eyes and a mouth
  const blink = _artMod(time, 4.2) < 0.12;
  for (const dx of [-9, 9]) {
    if (blink) line(PAL.EMBER, [cx + dx - 4, top + 34], [cx + dx + 4, top + 34], 2);
    else { poly([20, 14, 18], [[cx + dx - 5, top + 31], [cx + dx + 5, top + 31], [cx + dx + 3, top + 37], [cx + dx - 3, top + 37]]); circle(PAL.EMBER, cx + dx, top + 34, 2); glowAdd(cx + dx, top + 34, 10, [140, 60, 20], 0.9); }
  }
  const mo = 2 + talk * 5;
  ellipse([20, 14, 18], cx - 7, top + 44, 14, mo + 2);
  if (mo > 4) ellipse([120, 50, 30], cx - 4, top + 45 + mo * 0.4, 8, 2);
  // ash breathing out of the lid
  for (let i = 0; i < 4; i++) {
    const p = _artMod(time * 0.5 + i / 4, 1);
    const px = cx + Math.sin(time * 1.7 + i * 2) * (4 + p * 10), py = lidY - 10 - p * 36;
    circle(lerpCol([150, 140, 150], [40, 36, 46], p), px, py, Math.max(1, 4 - p * 3), 0, 200 * (1 - p));
  }
  if (pr.near && pr.say) rm_speech(pr.say, cx, top - 52); // above the "F Trade" prompt
}
function rm_peddlerProp(room) {
  const mid = Math.floor(room.width / 2) - 60;
  const pr = {
    rect: new R(mid - 30, FLOOR_Y - 80, 60, 80), room, near: false, lineT: 0, lineI: 0, say: '', talkT: 0, greeted: false,
    interact: { prompt: () => `F  Trade with ${RM_PEDDLER_NAME}, the Ash Peddler`, use: g => { g.rm_shop = { room, quip: RM_PEDDLER_OPEN[(rm_runs() + g.depth) % RM_PEDDLER_OPEN.length], quipT: 0 }; g.mode = 'peddler'; pr.talkT = 0.8; } },
    update(g, dt) {
      const d = Math.abs(g.player.rect.centerx - this.rect.centerx);
      this.near = d < 340;
      this.talkT = Math.max(0, this.talkT - dt);
      if (!this.near) return;
      if (!this.greeted) { this.greeted = true; this.say = rm_peddlerGreet(); this.lineT = 0; this.talkT = 1.2; this.carried = false; }
      this.lineT += dt;
      if (this.lineT > 4.2) {
        this.lineT = 0; this.talkT = 1.1;
        if (!this.carried) { this.carried = true; this.say = rm_peddlerCarry(g); } // first: a word on what you carry
        else this.say = RM_PEDDLER_LINES[(this.lineI++ + rm_runs()) % RM_PEDDLER_LINES.length];
      }
    },
    draw(cam, time) { rm_drawPeddler(this, cam, time); },
  };
  return pr;
}
ROOM_KINDS.peddler = {
  mapColor: RM_COLORS.peddler,
  width: () => 1100,
  setup(room, depth) {
    const pool = ['charm', 'refill', 'flask', 'glue'];
    if (CONFIG.v06_content.value) pool.push('whetstone'); // v0.6: the whetstone was defined but never stocked (v0.5 pool kept as is when off)
    for (let i = pool.length - 1; i > 0; i--) { const j = rngInt(0, i); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const stock = pool.slice(0, 3).map(id => ({ id, sold: false, price: Math.max(5, Math.round(RM_WARES[id].price * depth * tune.rm_price_mult)) }));
    room.rm_stock = pipe('peddlerStock', stock, typeof run !== 'undefined' ? run : null, room); // v0.6: economy_v06.js may extend to 4 shelves
    room.props.push(rm_peddlerProp(room));
  },
};
/** Shelf 0..3: keys 1-4 (Digit/Numpad); pad X/Y/LB for shelves 1-3 and B (KeyK) for shelf 4 (only while the pad is the active device). */
function rm_pick(c) {
  if (c === 'Digit4' || c === 'Numpad4') return 3;
  if (c === 'KeyK' && typeof padLast !== 'undefined' && padLast) return 3;
  return menuPick(c);
}
function rm_buy(g, idx) {
  const sh = g.rm_shop, item = sh && sh.room.rm_stock[idx];
  if (!item) return;
  const p = g.player, st = rm_st(g);
  const deny = q => { sh.quip = q; g.sfx('deny'); };
  if (item.sold) return deny('Sold, friend. I have no more.');
  if (g.souls < item.price) return deny(RM_PEDDLER_BROKE[(idx + g.depth + rm_runs()) % RM_PEDDLER_BROKE.length]);
  if (item.id === 'refill' && p.flasks >= p.maxFlasks) return deny('Your flasks are full already.');
  if (item.id === 'glue' && p.hp >= p.maxHp) return deny('You are in one piece. For now.');
  if (item.id === 'charm') {
    const nm = rm_giveCharm(g);
    if (!nm) return deny('You cannot carry another charm.');
    g.toast(`Bought ${nm}`);
  } else if (item.id === 'whetstone') st.dmgBonus += 0.10;
  else if (item.id === 'refill') p.flasks = p.maxFlasks;
  else if (item.id === 'flask') { st.extraFlasks++; p.flasks = Math.min(p.maxFlasks, p.flasks + 1); }
  else if (item.id === 'glue') p.hp = Math.min(p.maxHp, p.hp + 50);
  g.souls -= item.price; item.sold = true;
  sh.quip = RM_PEDDLER_THANKS[(idx + g.souls) % RM_PEDDLER_THANKS.length]; sh.quipT = 0;
  g.sfx('pickup');
  g.particles.burst(p.rect.centerx, p.rect.centery, PAL.GOLD, 16, 160);
}
MODES.peddler = {
  input(g, pressed) {
    for (const c of pressed) {
      const idx = rm_pick(c);
      if (idx !== undefined) rm_buy(g, idx);
      else if (c === 'KeyF' || c === 'Escape') { g.mode = 'play'; g.rm_shop = null; }
    }
    return null;
  },
  update(g, dt) { if (g.rm_shop) g.rm_shop.quipT += dt; else g.mode = 'play'; },
  draw(g) {
    const sh = g.rm_shop; if (!sh) return;
    g.overlay(150);
    const n4 = sh.room.rm_stock.length > 3, ph = n4 ? 372 : 320;
    const panel = new R(960 / 2 - 250, 540 / 2 - ph / 2, 500, ph);
    rectR(PAL.UI_PANEL, panel, 0, 10); rectR(RM_COLORS.peddler, panel, 2, 10);
    textC(`${RM_PEDDLER_NAME.toUpperCase()}  ·  ASH PEDDLER`, 'bold 26px ' + SERIF, RM_COLORS.peddler, panel.centerx, panel.y + 34);
    textC(`"${sh.quip}"`, 'italic 16px ' + SERIF, PAL.BONE, panel.centerx, panel.y + 68);
    textC(`Souls ${g.souls}`, 'bold 16px ' + SANS, PAL.GOLD, panel.centerx, panel.y + 94);
    sh.room.rm_stock.forEach((it, i) => {
      const y = panel.y + 134 + i * 52, w = RM_WARES[it.id], can = !it.sold && g.souls >= it.price;
      rect(PAL.UI_BG, panel.x + 20, y - 22, panel.w - 40, 44, 0, 6, 180);
      rm_wareIcon(it.id, panel.x + 56, y + 2, g.time);
      textC(`[${menuKeyLabel(i)}]  ${w.name}`, '22px ' + SERIF, it.sold ? PAL.MUTED : PAL.TEXT, panel.x + 84, y - 7, undefined, 'left');
      textC(w.desc, '14px ' + SANS, PAL.MUTED, panel.x + 84, y + 13, undefined, 'left');
      textC(it.sold ? 'SOLD' : `${it.price}`, 'bold 18px ' + SANS, it.sold ? PAL.MUTED : can ? PAL.GOLD : PAL.BLOOD, panel.right - 36, y, undefined, 'right');
    });
    textC(n4 ? '[1-4] buy   [F] leave' : '[1-3] buy   [F] leave', '16px ' + SANS, PAL.TEXT, panel.centerx, panel.bottom - 20);
  },
};

// ---------------------------------------------------------------- HALL (Collapsed Hall)
/** A rock that drops after a red shadow telegraph. Lives in g.projectiles. */
class rm_Rock {
  constructor(x, groundY) { this.x = x; this.gy = groundY; this.t = 0; this.y = -60; this.vy = 0; this.alive = true; this.falling = false; this.hit = false; this.seed = (x | 0) % 97; }
  update(dt, solids, player, world) {
    this.t += dt;
    if (!this.falling) { if (this.t >= tune.rm_rock_tele) { this.falling = true; this.y = Math.max(-60, this.gy - 560); } return; }
    this.vy += 3200 * dt; this.y += this.vy * dt;
    const box = new R(this.x - 16, this.y - 16, 32, 32);
    if (!this.hit && box.colliderect(player.rect) && player.takeHit(tune.rm_rock_dmg, this.x)) { this.hit = true; world.onPlayerHit(); }
    if (this.y + 14 >= this.gy) {
      this.alive = false;
      world.particles.burst(this.x, this.gy - 6, PAL.STONE_LIGHT, 18, 260, 0.6, 3);
      world.particles.burst(this.x, this.gy - 4, [90, 80, 96], 10, 140, 0.9, 2);
      world.addShake(4); world.sfx('slam');
    }
  }
  draw(cam) {
    const sx = this.x - cam;
    const k = Math.min(1, this.t / tune.rm_rock_tele);
    // red translucent floor area = incoming area attack
    const w = 20 + 44 * k;
    ellipse([200, 40, 40], sx - w / 2, this.gy - 7, w, 12, 0, 70 + 90 * k);
    ellipse([255, 80, 70], sx - w / 2, this.gy - 7, w, 12, 1, 160);
    if (!this.falling) {
      // dust trickling from the ceiling crack
      for (let i = 0; i < 3; i++) rect([120, 110, 120], sx - 6 + i * 6, _artMod(this.t * 300 + i * 40, 200), 2, 3);
      return;
    }
    const y = this.y, s = this.seed;
    poly([92, 84, 98], [[sx - 16, y - 4], [sx - 9, y - 15], [sx + 6, y - 16], [sx + 16, y - 6], [sx + 13, y + 10], [sx - 3, y + 15], [sx - 14, y + 9]]);
    poly([118, 108, 124], [[sx - 9, y - 15], [sx + 6, y - 16], [sx + 2, y - 6], [sx - 8, y - 5]]);
    line([60, 54, 66], [sx - 6 + (s % 5), y - 2], [sx + 6, y + 7], 1);
    line([150, 140, 150], [sx - 10, y - 30], [sx - 10, y - 18], 1, 120); line([150, 140, 150], [sx + 10, y - 34], [sx + 10, y - 20], 1, 120);
  }
}
function rm_hallSetup(room, depth) {
  const w = room.width;
  room.platforms.length = 0;
  room.solids = room.solids.filter(s => s !== room.floor);
  const gaps = [];
  let x = 380;
  while (x < w - 440) { const gw = rngInt(80, 112); gaps.push(new R(x, FLOOR_Y, gw, 200)); x += gw + rngInt(250, 380); }
  const segs = []; let sx0 = -200;
  for (const gp of gaps) { segs.push(new R(sx0, FLOOR_Y, gp.x - sx0, 200)); sx0 = gp.right; }
  segs.push(new R(sx0, FLOOR_Y, w + 200 - sx0, 200));
  room.floor = segs[0];
  const beds = gaps.map(gp => new R(gp.x, FLOOR_Y + 60, gp.w, 140));
  room.solids.unshift(...segs, ...beds);
  // extra platforms over solid ground only (never over a gap, so a jump never bonks)
  for (let i = 1; i < segs.length; i++) {
    const s = segs[i], a = Math.max(s.x, 0) + 60, b = Math.min(s.right, w - 120) - 60;
    if (b - a > 170 && rng() < 0.65) {
      const pw = rngInt(110, Math.min(170, b - a));
      const pl = new R(rngInt(a, b - pw), FLOOR_Y - rngInt(95, 120), pw, 18);
      room.platforms.push(pl); room.solids.push(pl);
    }
  }
  room.rm_gaps = gaps;
  room.cache = 90 * depth; room.cacheRect = new R(w - 230, FLOOR_Y - 30, 30, 30);
  const hall = { safe: { x: 70, y: FLOOR_Y - 52, f: 1 }, rockT: 2.0 };
  room.rm_hall = hall;
  gaps.forEach((gp, gi) => room.props.push({
    rect: null,
    update(g, dt) {
      const p = g.player; if (p.dead) return;
      const spikes = new R(gp.x, FLOOR_Y + 36, gp.w, 30);
      if (p.rect.colliderect(spikes)) {
        // the spikes wound but never kill: the pit costs HP and a walk back, not the run
        const dmg = Math.min(tune.rm_spike_dmg, Math.max(0, Math.ceil(p.hp) - 1));
        if (dmg > 0 && p.takeHit(dmg, gp.centerx)) g.onPlayerHit();
        g.particles.burst(p.rect.centerx, FLOOR_Y + 40, PAL.BLOOD, 12, 200);
        if (!p.dead) { p.place(hall.safe.x, hall.safe.y); p.facing = hall.safe.f; p.iframes = Math.max(p.iframes, 0.5); g.cam = Math.max(0, Math.min(room.width - 960, p.rect.centerx - 480)); }
      }
    },
    draw(cam, time) {
      const sx = gp.x - cam; if (sx > 980 || sx + gp.w < -20) return;
      for (let i = 0; i < 60; i++) rect(PAL.BLACK, sx, FLOOR_Y + i, gp.w, 1, 0, 0, 120 + i * 2);
      // broken brick lips with the reserved hazard stripe (bible: #FF4A1C + #FFD24A, nothing else uses it)
      poly(PAL.GROUND_EDGE, [[sx - 2, FLOOR_Y], [sx + 8, FLOOR_Y], [sx + 2, FLOOR_Y + 8]]);
      poly(PAL.GROUND_EDGE, [[sx + gp.w + 2, FLOOR_Y], [sx + gp.w - 8, FLOOR_Y], [sx + gp.w - 2, FLOOR_Y + 8]]);
      const by = FLOOR_Y + 60;
      // v0.6.1 (first seen on screen, durum §3): everything inside the pit is clipped to the gap, so the
      // stripe no longer runs into the floor face; dark inner walls frame it; each stake gets a hazard-red
      // lit edge so the silhouettes read against the dark pit, not only their tips.
      G.save(); G.beginPath(); G.rect(sx, FLOOR_Y, gp.w, 70); G.clip();
      for (const [wx, d] of [[sx, 1], [sx + gp.w, -1]]) for (let i = 0; i < 6; i++) rect([18, 4, 6], wx + (d > 0 ? i : -i - 1), FLOOR_Y, 1, 64, 0, 0, 190 - i * 30);
      glowAlpha(sx + gp.w / 2, by - 10, gp.w * 0.55, [255, 74, 28], 40 + 14 * Math.sin(time * 3 + gi));
      // spikes: hazard silhouettes with a lit edge and molten tips
      if (!se_spikes(sx, by, gp.w)) for (let k = 4; k < gp.w - 2; k += 10) {
        const h = 18 + 6 * hh(gi * 31 + k);
        poly([42, 6, 6], [[sx + k - 5, by], [sx + k + 5, by], [sx + k, by - h]]);
        line([255, 74, 28], [sx + k - 4, by - 1], [sx + k, by - h + 1], 1, 150);
        poly([255, 74, 28], [[sx + k - 2, by - h + 7], [sx + k + 2, by - h + 7], [sx + k, by - h]]);
        line([255, 210, 74], [sx + k, by - h + 1], [sx + k, by - h + 4], 1);
      }
      // striped bed edge and bright top lip
      rect([255, 74, 28], sx, by, gp.w, 4);
      for (let k = -6; k < gp.w; k += 12) poly([255, 210, 74], [[sx + k, by + 4], [sx + k + 6, by + 4], [sx + k + 10, by], [sx + k + 4, by]]);
      rect([255, 210, 74], sx, by - 1, gp.w, 1);
      G.restore();
      // sparks rising off the stakes
      for (let j = 0; j < 4; j++) {
        const p = _artMod(time * 0.9 + j / 4 + gi * 0.37, 1);
        rect(lerpCol([255, 210, 74], [255, 74, 28], p), Math.trunc(sx + gp.w * (0.15 + 0.7 * hh(gi * 13 + j)) + Math.sin(time * 4 + j) * 3), Math.trunc(by - 8 - p * 34), 2, 2, 0, 0, 255 * (1 - p));
      }
    },
  }));
  // collapsed pillar and ceiling cracks (dressing)
  room.props.push({
    draw(cam) {
      for (let i = 0; i < gaps.length; i++) {
        const cx = gaps[i].centerx - cam; if (cx < -120 || cx > 1080) continue;
        lines([30, 26, 40], false, [[cx - 40, 0], [cx - 20, 14], [cx - 26, 30], [cx - 6, 44], [cx + 4, 40]], 2);
        lines([30, 26, 40], false, [[cx - 20, 14], [cx + 10, 18], [cx + 30, 8]], 1);
      }
      for (let i = 0; i < segs.length - 1; i++) {
        const s = segs[i + 1], bx = s.x + 120 - cam; if (bx < -160 || bx > 1120 || s.w < 260) continue;
        if (typeof pr_ok === 'function' && pr_ok()) { pr_s('rubble', bx + 50, FLOOR_Y + 1, { dim: 0.25 }); continue; }
        if (se_env()) { sp_with(SE_THEME[_artTheme.key].prop, () => sp_part('env', 'skulls', bx + 50, FLOOR_Y + 1, 0)); continue; }
        poly(PAL.STONE, [[bx, FLOOR_Y], [bx + 8, FLOOR_Y - 34], [bx + 70, FLOOR_Y - 46], [bx + 92, FLOOR_Y - 20], [bx + 96, FLOOR_Y]]);
        poly(PAL.STONE_LIGHT, [[bx + 8, FLOOR_Y - 34], [bx + 70, FLOOR_Y - 46], [bx + 66, FLOOR_Y - 38], [bx + 12, FLOOR_Y - 28]]);
        for (let k = 0; k < 4; k++) line([54, 48, 62], [bx + 20 + k * 18, FLOOR_Y - 34 - k * 3], [bx + 22 + k * 18, FLOOR_Y - 2], 1);
        poly(PAL.STONE, [[bx + 104, FLOOR_Y], [bx + 112, FLOOR_Y - 12], [bx + 126, FLOOR_Y - 9], [bx + 130, FLOOR_Y]]);
      }
    },
  });
}
function rm_hallUpdate(g, room, dt) {
  const hall = room.rm_hall, p = g.player; if (!hall || p.dead) return;
  const near = room.rm_gaps.some(gp => p.rect.right > gp.x - 26 && p.rect.left < gp.right + 26);
  if (p.onGround && p.rect.bottom <= FLOOR_Y + 1 && !near) { hall.safe.x = p.pos.x; hall.safe.y = p.pos.y; hall.safe.f = p.facing; }
  hall.rockT -= dt;
  if (hall.rockT <= 0) {
    hall.rockT = 1.3 + rng() * 1.0;
    if (p.rect.centerx > 260 && p.rect.centerx < room.width - 320) {
      let x = p.rect.centerx + p.vel.x * 0.55 + rngInt(-40, 40);
      x = Math.max(120, Math.min(room.width - 160, x));
      const overGap = room.rm_gaps.find(gp => x > gp.x && x < gp.right);
      g.projectiles.push(new rm_Rock(x, overGap ? FLOOR_Y + 60 : FLOOR_Y));
    }
  }
}
ROOM_KINDS.hall = {
  mapColor: RM_COLORS.hall,
  width: () => 2000,
  setup(room, depth) { rm_hallSetup(room, depth); },
};

// ---------------------------------------------------------------- ALTAR (Cursed Altar)
function rm_drawAltar(pr, cam, time) {
  const r = pr.rect, sx = r.x - cam, cx = sx + r.w / 2, b = r.bottom;
  if (sx < -200 || sx > 1160) return;
  const live = !pr.used, pulse = 0.5 + 0.5 * Math.sin(time * 3);
  if (live) { glowAdd(cx, b - 70, 120 + 10 * pulse, [70, 14, 40], 0.9); }
  // dais
  rect([44, 34, 50], sx - 40, b - 12, r.w + 80, 12, 0, 2); rect([70, 56, 78], sx - 40, b - 12, r.w + 80, 2);
  // slab with runes
  poly(PAL.STONE, [[sx - 4, b - 12], [sx + r.w + 4, b - 12], [sx + r.w - 4, b - 58], [sx + 4, b - 58]]);
  rect(PAL.STONE_LIGHT, sx - 8, b - 64, r.w + 16, 8, 0, 2);
  for (let i = 0; i < 4; i++) {
    const rx = sx + 14 + i * (r.w - 28) / 3, ry = b - 35;
    const c = live ? lerpCol([120, 20, 40], [255, 60, 80], 0.5 + 0.5 * Math.sin(time * 4 + i)) : [70, 56, 74];
    lines(c, false, [[rx - 5, ry - 8], [rx + 4, ry - 2], [rx - 4, ry + 3], [rx + 5, ry + 9]], 2);
  }
  // chains to the floor
  for (const dx of [-30, r.w + 30]) for (let k = 0; k < 6; k++) ellipse(PAL.IRON, sx + dx - 3 + (dx < 0 ? k * 4 : -k * 4), b - 60 + k * 9, 7, 10, 2);
  // the floating cursed skull with a red stare and a crown of thorns
  if (live) {
    const hy = b - 110 + Math.sin(time * 1.6) * 6;
    drawSkullIcon(cx, hy, 'wanderer', [160, 150, 150], 1, 15);
    for (const dx of [-5, 5]) { glowAdd(cx + dx, hy - 1, 12, [160, 20, 30], 1); circle(PAL.EYE_RED, cx + dx, hy - 1, 2); }
    for (let i = 0; i < 7; i++) { const a = Math.PI + i * Math.PI / 6; line([110, 30, 50], [cx + Math.cos(a) * 14, hy - 8 + Math.sin(a) * 8], [cx + Math.cos(a) * 22, hy - 10 + Math.sin(a) * 14], 2); }
    for (let i = 0; i < 6; i++) {
      const p = _artMod(time * 0.6 + i / 6, 1);
      circle([200, 40, 70], cx + Math.sin(i * 2 + time) * 26, b - 60 - p * 70, 2, 0, 220 * (1 - p));
    }
    rm_plaque(`${RM_CURSES[pr.curse].name}: ${RM_CURSES[pr.curse].desc()}`, cx, b - 170, [235, 90, 120]);
  } else {
    textC('The altar has taken its due', 'italic 13px ' + SERIF, PAL.MUTED, cx, b - 100);
  }
}
/** The curse this altar really gives: another one when you already carry the one it was made with. The sign shows the same. */
function rm_altarCurse(g, pr) {
  const st = rm_st(g);
  if (!pr.used && st.curses.includes(pr.curse)) pr.curse = Object.keys(RM_CURSES).find(c => !st.curses.includes(c)) || pr.curse;
  return pr.curse;
}
function rm_altarUse(g, room, pr) {
  if (pr.used) return;
  const st = rm_st(g);
  const curse = rm_altarCurse(g, pr);
  if (!st.curses.includes(curse)) st.curses.push(curse);
  pr.used = true; pr.active = false;
  g.addShake(10); g.sfx('boss_die');
  g.particles.burst(pr.rect.centerx, pr.rect.y + 10, [200, 40, 70], 50, 300, 1.0, 4);
  const avail = SKULL_KEYS().filter(k => !g.skulls.includes(k) && k !== room.skullKey);
  if (avail.length) {
    room.skullKey = rngChoice(avail);
    room.pedestal = new R(pr.rect.right + 120, FLOOR_Y - 40, 40, 40);
    g.toast(`${RM_CURSES[curse].name} — a ${SK(room.skullKey).name} skull rises`);
  } else {
    const nm = rm_giveCharm(g);
    if (nm) g.toast(`${RM_CURSES[curse].name} — ${nm} granted`);
    else { rm_burstSouls(g, pr.rect.centerx, pr.rect.y, 250 * g.depth); g.toast(`${RM_CURSES[curse].name} — souls pour out`); }
  }
}
ROOM_KINDS.altar = {
  mapColor: RM_COLORS.altar,
  width: () => 1100,
  setup(room) {
    const mid = Math.floor(room.width / 2) - 80;
    const ids = Object.keys(RM_CURSES);
    const pr = {
      rect: new R(mid - 40, FLOOR_Y - 64, 80, 64), used: false, active: true, curse: ids[rngInt(0, ids.length - 1)],
      interact: { prompt: () => `F  Take the ${RM_CURSES[rm_altarCurse(run, pr)].name} for a skull or charm`, use: g => rm_altarUse(g, room, pr) },
      draw(cam, time) { rm_altarCurse(run, pr); rm_drawAltar(this, cam, time); },
    };
    room.props.push(pr);
  },
};

// ---------------------------------------------------------------- Two-door fork after the treasure room
function rm_drawBreach(r, cam, time, used) {
  const sx = r.x - cam, cx = sx + r.w / 2, b = r.bottom;
  if (sx < -120 || sx > 1080) return;
  const hole = [[sx + 2, b], [sx - 4, b - 50], [sx + 6, b - 84], [cx - 8, b - r.h + 2], [cx + 14, b - r.h - 4], [sx + r.w + 2, b - 78], [sx + r.w + 6, b - 40], [sx + r.w - 2, b]];
  // broken masonry around the hole
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.05 + i * 0.11), rr = r.h * 0.62;
    const bx = cx + Math.cos(a) * rr * 0.75, by = b - 30 - Math.sin(a) * rr;
    rect(i % 2 ? PAL.STONE : PAL.STONE_LIGHT, bx - 10, by - 7, 20, 14, 0, 2);
    rect([46, 40, 54], bx - 10, by - 7, 20, 14, 1, 2);
  }
  if (used) {
    poly([40, 34, 46], hole);
    for (let i = 0; i < 7; i++) rect(i % 2 ? PAL.STONE : PAL.STONE_LIGHT, sx - 6 + i * 11, b - 14 - (i % 3) * 12, 18, 14, 0, 3);
    return;
  }
  poly([16, 10, 26], hole);
  glowAdd(cx, b - 50, 60 + 8 * Math.sin(time * 2), [50, 30, 90], 0.9);
  // faint passage beyond: receding steps
  for (let i = 0; i < 5; i++) rect(lerpCol([70, 56, 110], [26, 18, 40], i / 5), cx - 22 + i * 3, b - 6 - i * 10, 44 - i * 6, 3);
  // hanging roots
  for (let i = 0; i < 4; i++) lines([60, 44, 40], false, [[sx + 10 + i * 13, b - r.h + 10], [sx + 12 + i * 13 + Math.sin(time + i) * 2, b - r.h + 28 + i * 5], [sx + 9 + i * 13, b - r.h + 40 + i * 6]], 1);
  // rubble pile in front
  poly(PAL.STONE, [[sx - 22, b], [sx - 10, b - 12], [sx + 4, b - 8], [sx + 10, b]]);
  poly(PAL.STONE_LIGHT, [[sx + r.w - 8, b], [sx + r.w + 4, b - 14], [sx + r.w + 18, b - 6], [sx + r.w + 24, b]]);
}
function rm_setupFork(g, st) {
  const t = g.rooms.findIndex(r => r.kind === 'treasure');
  if (t < 0 || t + 1 >= g.rooms.length - 1) return;
  const room = g.rooms[t], nextKind = g.rooms[t + 1].kind;
  const alt = ['combat', 'elite', 'trial'].includes(nextKind) ? rngChoice(['shrine', 'peddler', 'hall']) : rngChoice(['elite', 'trial']);
  const fork = { idx: t, alt, done: false, rooms: g.rooms };
  st.fork = fork;
  const pr = {
    rect: new R(room.width - 330, FLOOR_Y - 110, 60, 110), fork,
    get active() { return !fork.done; },
    interact: {
      prompt: () => `F  Take the side passage (${RM_LABEL[alt] || alt})`,
      use: gg => {
        if (fork.done) return;
        fork.done = true;
        gg.rooms[t + 1] = new Room(alt, t + 1, gg.depth);
        gg.sfx('door');
        gg.transition(() => gg.enterRoom(t + 1));
      },
    },
    draw(cam, time) {
      rm_drawBreach(this.rect, cam, time, fork.done);
      if (fork.done) return;
      const sx = this.rect.centerx - cam;
      rm_plaque(RM_LABEL[alt] || alt, sx, this.rect.y - 30, RM_COLORS[alt] || PAL.TEXT);
      const nk = fork.rooms[t + 1].kind, dr = room.door;
      rm_plaque(RM_LABEL[nk] || nk, dr.centerx - cam, dr.y - (typeof pc_im === 'function' && pc_im() ? 126 : 30), RM_COLORS[nk] || PAL.BONE_DARK);
      textC('Two ways onward', 'italic 13px ' + SERIF, PAL.MUTED, (sx + dr.centerx - cam) / 2, this.rect.y - 62);
    },
  };
  room.props.push(pr);
}

// ---------------------------------------------------------------- Sealed Crypt (breakable wall)
function rm_setupSealed(g, st, force) {
  if (!force && rng() >= tune.rm_sealed_chance) return;
  const cands = g.rooms.filter(r => r.kind === 'combat' && !r.last);
  if (!cands.length) return;
  const room = force ? cands[0] : rngChoice(cands);
  const charm = rng() < 0.4;
  const wall = {
    rect: new R(130, FLOOR_Y - 120, 84, 120), hits: 0, broken: false, lastAct: -1, looted: false, charm, souls: 120 * g.depth, shakeT: 0,
    get active() { return this.broken && !this.looted; },
    interact: {
      prompt: () => 'F  Search the alcove',
      use: gg => {
        wall.looted = true;
        const nm = wall.charm ? rm_giveCharm(gg) : null;
        if (nm) { gg.toast(`Hidden in the crypt: ${nm}`); gg.sfx('pickup'); gg.particles.burst(wall.rect.centerx, wall.rect.centery, PAL.BONE, 24, 200); }
        else rm_burstSouls(gg, wall.rect.centerx, wall.rect.centery, wall.souls);
      },
    },
    update(gg, dt) {
      this.shakeT = Math.max(0, this.shakeT - dt);
      if (this.broken) return;
      const p = gg.player, h = p.hitbox();
      if (h && h[0].colliderect(this.rect) && this.lastAct !== p.rm_actId) {
        this.lastAct = p.rm_actId; this.hits++; this.shakeT = 0.2;
        gg.particles.burst(this.rect.centerx, this.rect.centery, PAL.STONE_LIGHT, 12, 200, 0.6, 3);
        gg.addShake(4); gg.sfx('block');
        if (this.hits >= 2) {
          this.broken = true;
          gg.particles.burst(this.rect.centerx, this.rect.centery, PAL.STONE, 40, 320, 0.9, 5);
          gg.addShake(10); gg.sfx('slam'); gg.toast('A sealed crypt!');
        }
      }
    },
    draw(cam, time) {
      const r = this.rect, jx = this.shakeT > 0 ? Math.sin(time * 90) * 2 : 0, sx = r.x - cam + jx, b = r.bottom;
      if (sx < -120 || sx > 1080) return;
      if (!this.broken) {
        rect([58, 50, 66], sx, r.y, r.w, r.h, 0, 2);
        for (let row = 0; row < 6; row++) {
          const y = r.y + row * 20, off = row % 2 ? 14 : 0;
          line([42, 36, 50], [sx, y], [sx + r.w, y], 2);
          for (let x = sx + off; x < sx + r.w; x += 28) line([42, 36, 50], [x, y], [x, y + 20], 2);
        }
        const c = this.hits ? [20, 14, 24] : [36, 30, 42];
        lines(c, false, [[sx + 40, r.y + 18], [sx + 34, r.y + 42], [sx + 46, r.y + 60], [sx + 38, r.y + 86], [sx + 44, b - 8]], this.hits ? 3 : 1);
        lines(c, false, [[sx + 34, r.y + 42], [sx + 18, r.y + 52]], 1);
        lines(c, false, [[sx + 46, r.y + 60], [sx + 64, r.y + 66], [sx + 70, r.y + 80]], 1);
        if (this.hits) for (let i = 0; i < 3; i++) rect([120, 110, 120], sx + 30 + i * 9, b - 4 - _artMod(time * 60 + i * 20, 30), 2, 2);
        return;
      }
      // the opened alcove
      rect([12, 8, 16], sx + 8, r.y + 18, r.w - 16, r.h - 18);
      circle([12, 8, 16], sx + r.w / 2, r.y + 22, (r.w - 16) / 2);
      for (let i = 0; i < 6; i++) rect(i % 2 ? PAL.STONE : PAL.STONE_LIGHT, sx - 8 + i * 17, b - 10 - (i % 3) * 5, 18, 12, 0, 3);
      drawSkullIcon(sx + 18, b - 18, 'wanderer', [120, 112, 100], 1, 6);
      if (!this.looted) {
        if (this.charm) rm_charmIcon(sx + r.w / 2, b - 50 + Math.sin(time * 2) * 3, PAL.BONE, time, 1);
        else drawSoulCache(new R(sx + r.w / 2 - 15, b - 42, 30, 30), time);
      }
    },
  };
  room.props.push(wall);
  room.rm_sealed = true;
}
on('actionStart', p => { p.rm_actId = (p.rm_actId || 0) + 1; });

// ---------------------------------------------------------------- per-room / per-floor hooks
on('roomEnter', (g, room) => {
  const st = rm_st(g);
  if (st.rooms !== g.rooms) { // a new floor: decide its fork and sealed crypt once
    st.rooms = g.rooms; st.fork = null;
    const force = rm_param('rmforce');
    rm_setupFork(g, st);
    rm_setupSealed(g, st, force === 'sealed');
  }
  if (st.fork && room.index > st.fork.idx) st.fork.done = true;
  if (room.kind === 'trial' && !room.rm_trialDone) rm_trialStart(g, room);
  if (room.kind === 'peddler') { const pr = room.props.find(o => o.greeted !== undefined); if (pr) pr.greeted = false; }
});
on('update', (g, dt) => {
  rm_T = g.time;
  const room = g.room; if (!room) return;
  if (room.kind === 'trial') rm_trialUpdate(g, room, dt);
  else if (room.kind === 'hall') rm_hallUpdate(g, room, dt);
  else if (room.kind === 'elite') {
    const el = g.enemies.find(e => e.rm_elite);
    if (el) room.rm_lastX = el.rect.centerx;
    if (room.cleared && !room.rm_rewarded) {
      room.rm_rewarded = true;
      const nm = rm_giveCharm(g), x = room.rm_lastX, y = FLOOR_Y - 60;
      g.particles.burst(x, y, PAL.EMBER, 50, 340, 1.0, 4);
      if (nm) { g.toast(`ASHEN VESSEL FELLED — ${nm}`); g.sfx('pickup'); }
      else { rm_burstSouls(g, x, y, 200 * g.depth); g.toast('ASHEN VESSEL FELLED'); }
    }
  }
});
on('doorBlocked', g => !!(g.room && g.room.kind === 'trial' && !g.room.rm_trialDone));

// ---------------------------------------------------------------- drawing hooks
// V4: foreground silhouettes (parallax 1.2, bottom and top edges only; skips hazard gaps)
on('drawFront', (g, cam) => { if (typeof artForeground === 'function' && g.room) artForeground(g.cam, g.time, g.room); });
on('drawBack', (g, cam) => {
  rm_T = g.time;
  const k = tune.rm_tint; if (k <= 0) return;
  const c = RM_FLOOR_TINT[(g.depth - 1) % RM_FLOOR_TINT.length];
  G.save();
  G.globalCompositeOperation = 'soft-light';
  rect(c, 0, 0, 960, 540, 0, 0, Math.min(255, 110 * k));
  G.globalCompositeOperation = 'source-over';
  rect(c, 0, 0, 960, 540, 0, 0, Math.min(255, 14 * k));
  G.restore();
});
on('drawHud', g => {
  const room = g.room;
  if (room && room.kind === 'trial' && room.rm_trial && !room.rm_trial.done) {
    const tr = room.rm_trial, T = tune.rm_trial_time, left = Math.max(0, T - tr.t);
    const bw = 250, bx = 960 / 2 - bw / 2, y = 73; // below the empower line
    rect(PAL.UI_BG, bx - 2, y - 2, bw + 4, 12, 0, 3);
    rect(lerpCol(PAL.BLOOD, PAL.EMBER, left / T), bx, y, bw * left / T, 8, 0, 2);
    glowAdd(bx + bw * left / T, y + 4, 14, [120, 50, 14], 0.8);
    textC(`EMBER TRIAL  ·  wave ${Math.max(1, tr.wave)}/3  ·  ${Math.ceil(left)}s`, 'bold 13px ' + SANS, PAL.EMBER, 960 / 2, y + 17);
  }
  const st = g.rm;
  if (st && st.curses.length) {
    const txt = 'Cursed: ' + st.curses.map(c => RM_CURSES[c].short).join(' · ');
    const y = 540 - 92;
    lines([200, 50, 80], true, [[30, y - 7], [37, y], [30, y + 7], [23, y]], 2);
    textC(txt, 'bold 13px ' + SANS, [225, 95, 125], 44, y, undefined, 'left');
  }
});

// ---------------------------------------------------------------- figures scene
EXTRA_FIGURES.push({
  name: 'Ashen Hollow (elite)',
  make: () => rm_makeElite(makeEnemy('hollow', 0, 150, 1)),
});
EXTRA_FIGURES.push({
  name: 'Ash Peddler',
  make: () => {
    const pr = rm_peddlerProp({ width: 1100 });
    pr.near = true; pr.say = '';
    return { rect: new R(0, 0, 60, 80), draw(cam) { pr.rect.x = this.rect.x; pr.rect.y = this.rect.y; rm_drawPeddler(pr, cam, rm_T); } };
  },
});
