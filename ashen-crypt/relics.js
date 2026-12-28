// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-12-07
'use strict';
// Owner A5: RELICS, the Reliquary slot (run.relic), legendaries (run.legend) and legendary pity.
// Design: design/v06/weapons-status-relics.md §4, design/v06/final.md §5. Registers nothing when CONFIG.v06_content is 0.
//
// RELICS[id] = { name, desc, tier:'relic'|'legend', color:[r,g,b], target:<skull or weapon id or null>, set:'a'|'b'|null }
// Weapon relics (second_mouth, lightning_rod, censer_of_motes, hung_bell) are flags only: weapons.js (A4) reads
// `run.relic === '<id>'` inside its own code. Skull relics are implemented here through hooks.
// Shared helpers: rl_give(g, id) (relic or legendary; returns true when taken), rl_pool(tier, g) (unlocked ids).

/** Relic registry (read-only for everyone but A5). Empty when v0.6 content is off. */
const RELICS = {};
/** Gives relic/legendary `id` to run `g`. A relic replaces the held one; a legendary is capped at one per run. */
function rl_give(g, id) {
  const d = RELICS[id];
  if (!g || !d) return false;
  if (d.tier === 'legend') {
    if (g.legend) { const kept = bag_add(g, { t: 'legend', id }); g.toast(kept ? `${d.name} goes into the bag` : 'The bag is full'); if (kept) g.sfx('v6_legend'); return kept; }
    g.legend = id; g.v6legendSeen = true;
    if (typeof rl_onLegend === 'function') rl_onLegend(g, id);
    g.sfx('v6_legend');
    if (g.particles && g.player) g.particles.burst(g.player.rect.centerx, g.player.rect.centery, d.color, 30, 240);
  } else {
    const old = g.relic && RELICS[g.relic];
    if (old && old !== d) bag_keep(g, { t: 'relic', id: g.relic });
    g.relic = id;
    g.sfx('v6_relic');
    if (g.particles && g.player) g.particles.burst(g.player.rect.centerx, g.player.rect.centery, d.color, 18, 180);
    if (old && old !== d && g.floaters && g.player) g.floaters.add(`${old.name} comes off`, g.player.rect.centerx, g.player.rect.y - 20, old.color, 1.2); // one Reliquary slot
  }
  if (g.toast) g.toast(`${d.tier === 'legend' ? 'LEGEND' : 'Relic'}: ${d.name} — ${d.desc}`);
  return true;
}
/** Unlocked ids of a tier ('relic' | 'legend'), minus what `g` already holds. */
function rl_pool(tier, g) {
  return Object.keys(RELICS).filter(k => RELICS[k].tier === tier && (typeof v06Unlocked !== 'function' || v06Unlocked(k)) && (!g || (k !== g.relic && k !== g.legend && !bag_has(g, tier, k))));
}

if (CONFIG.v06_content.value === 1) {
  Object.assign(CONFIG, {
    rl_anvil_pull: { value: 80, min: 0, max: 200, step: 5 },     // Tolling Anvil: px pulled toward you on Grave Slam
    rl_anvil_r: { value: 260, min: 60, max: 600, step: 10 },      // Tolling Anvil: pull radius
    rl_anvil_weighted: { value: 2, min: 0, max: 5, step: 1 },     // Tolling Anvil: Weighted stacks
    rl_clock_slow: { value: 1, min: 0, max: 5, step: 1 },         // Stopped Clock: Slow stacks on a parried enemy
    rl_clock_shock: { value: 1, min: 0, max: 5, step: 1 },        // Stopped Clock: Shock stacks
    rl_wick_burn: { value: 2, min: 0, max: 5, step: 1 },          // Twin Wick: Burn stacks from Pyre Bloom hits
    rl_shade_shock: { value: 1, min: 0, max: 5, step: 1 },        // Lacquered Shade: Shock stacks from Phantom Dash hits
    rl_rite_discount: { value: 1, min: 0, max: 5, step: 1 },      // new-skull relics: Rite costs this much less (min 1)
    rl_cov_hp: { value: 0.08, min: 0, max: 0.3, step: 0.01 },     // Ashen Covenant: special cost as a share of max HP
    rl_cov_res: { value: 1, min: 0, max: 5, step: 1 },            // Ashen Covenant: weapon resource per landed hit (stands in for Ember gain x2)
    rl_bell_cd: { value: 1.5, min: 0, max: 5, step: 0.1 },        // Ninth Bell: seconds between spreads
    rl_bell_r: { value: 140, min: 40, max: 400, step: 10 },       // Ninth Bell: spread radius
  });

  [
    // set A: the four old skulls + two weapons (Armory tier II)
    ['tolling_anvil', 'Tolling Anvil', 'Grave Slam drags foes inward and Weighs them.', 'relic', [170, 170, 190], 'warden', 'a'],
    ['stopped_clock', 'Stopped Clock', 'Parried foes are Slowed and Shocked.', 'relic', [150, 200, 230], 'hush', 'a'],
    ['twin_wick', 'Twin Wick', 'Pyre Bloom sets foes Burning (2).', 'relic', [255, 150, 60], 'wick', 'a'],
    ['lacquered_shade', 'Lacquered Shade', 'Phantom Dash Shocks what it passes.', 'relic', [140, 110, 220], 'shade', 'a'],
    ['hung_bell', 'Hung Bell', "Afterknell's rings carry the hit's status.", 'relic', [220, 200, 140], 'afterknell', 'a'],
    ['lightning_rod', 'Lightning Rod', 'Stormrib tolls at 4 Static, wider.', 'relic', [120, 200, 255], 'stormrib', 'a'],
    // set B: two weapons + the four new skulls (Armory tier III)
    ['second_mouth', 'Second Mouth', 'Hollowfang keeps 2 Tears; Rent +25%.', 'relic', [200, 60, 70], 'hollowfang', 'b'],
    ['censer_of_motes', 'Censer of Motes', 'Mourning Crook holds 9 Motes; Spin pulls.', 'relic', [180, 220, 150], 'crook', 'b'],
    ['lodestone_core', 'Lodestone Core', "Millstone's Rite costs 1 less Weight.", 'relic', [130, 120, 150], 'millstone', 'b'],
    ['wormwood_phial', 'Wormwood Phial', "Rotbeak's Rite costs 1 less.", 'relic', [140, 180, 80], 'rotbeak', 'b'],
    ['cracked_hourglass', 'Cracked Hourglass', "Ebb's Rite costs 1 less Sand.", 'relic', [230, 200, 130], 'ebb', 'b'],
    ['spindle_of_knots', 'Spindle of Knots', "Cat's Cradle's Rite costs 1 less Thread.", 'relic', [230, 150, 190], 'cradle', 'b'],
    // legendaries (Armory tier IV)
    ['twin_rite', 'Twin Rite', 'Carry a second weapon; swapping skulls swaps weapons and fires it.', 'legend', [255, 210, 120], null, null],
    ['ninth_bell', 'The Ninth Bell', 'Reactions spread both their statuses around them.', 'legend', [255, 230, 160], null, null],
    ['ashen_covenant', 'Ashen Covenant', 'Empowerment costs 8% HP, not Ember; hits feed your weapon.', 'legend', [255, 120, 90], null, null],
  ].forEach(([id, name, desc, tier, color, target, set]) => { RELICS[id] = { id, name, desc, tier, color, target, set }; });

  const rl_skull = g => (g && g.skulls ? g.skulls[g.skullIdx] : null);
  const rl_has = (g, id) => !!g && (g.relic === id || g.legend === id);
  const rl_special = key => (typeof TABLES === 'object' && TABLES.skulls[key] ? TABLES.skulls[key].special : null);
  const rl_st = (g, en, id, n) => { if (n > 0 && typeof STATUS === 'object' && STATUS[id]) st_apply(g, en, id, n, 'status'); };

  on('runStart', g => {
    g.relic = null; g.legend = null; g.v6legendSeen = false; g.v6twinSpare = null; g.v6bellT = 0; g.v6lastSkull = null;
    const q = new URLSearchParams(location.search);  // dev: ?relic=<id>, ?legend=<id>
    const r = q.get('relic'), l = q.get('legend');
    if (r && RELICS[r]) { g.relic = r; }
    if (l && RELICS[l] && RELICS[l].tier === 'legend') { g.legend = l; g.v6legendSeen = true; rl_onLegend(g, l); }
  });

  // ---- skull relics
  on('skillUsed', (g, p, skillId) => {
    if (!rl_has(g, 'tolling_anvil') || rl_skull(g) !== 'warden' || skillId !== rl_special('warden')) return;
    const cx = p.rect.centerx, R2 = tune.rl_anvil_r, pull = tune.rl_anvil_pull;
    for (const en of g.enemies) {
      if (!en.alive || en.boss_name) continue;
      const dx = cx - en.rect.centerx;
      if (Math.abs(dx) > R2 || Math.abs(dx) < 30) continue;
      const step = Math.sign(dx) * Math.min(pull, Math.abs(dx) - 30);
      en.rect.x = Math.max(0, Math.min(g.room.width - en.rect.w, en.rect.x + step));
      rl_st(g, en, 'weighted', tune.rl_anvil_weighted);
    }
    if (g.particles) g.particles.burst(cx, p.rect.bottom - 4, RELICS.tolling_anvil.color, Math.round(14 * CONFIG.v06_vfx.value), 220);
  });
  on('enemyHit', (g, en, out, died, src) => {
    if (died || src === 'status' || !g.relic) return;
    const sk = rl_skull(g);
    if (src === 'parry' && g.relic === 'stopped_clock' && sk === 'hush') { rl_st(g, en, 'slow', tune.rl_clock_slow); rl_st(g, en, 'shock', tune.rl_clock_shock); }
    else if (src === 'special' && g.relic === 'twin_wick' && sk === 'wick') rl_st(g, en, 'burn', tune.rl_wick_burn);
    else if (src === 'special' && g.relic === 'lacquered_shade' && sk === 'shade') rl_st(g, en, 'shock', tune.rl_shade_shock);
  });
  // new-skull relics: the Rite (skills[1]) of the target skull costs less
  on('skillCost', (cost, p, skillId) => {
    const g = p && p.game, d = g && g.relic && RELICS[g.relic];
    if (!d || d.set !== 'b' || !TABLES.skulls[d.target] || rl_skull(g) !== d.target) return undefined;
    const sk = TABLES.skulls[d.target].skills, rite = sk && sk[1];
    return rite && rite.id === skillId ? Math.max(1, cost - tune.rl_rite_discount) : undefined;
  });

  // ---- legendaries
  /** Called when a legendary is taken (also from the dev param). */
  function rl_onLegend(g, id) { if (id === 'twin_rite') g.v6twinSpare = null; }
  window.rl_onLegend = rl_onLegend;

  // Ashen Covenant: empowerment costs HP instead of Ember; landed hits feed the weapon's resource.
  on('empowerCost', (c, p) => (p && p.game && p.game.legend === 'ashen_covenant' ? 0 : undefined));
  on('canEmpower', (v, p) => (p && p.game && p.game.legend === 'ashen_covenant' ? v && p.hp > p.maxHp * tune.rl_cov_hp + 1 : undefined));
  on('empowerUsed', p => {
    const g = p && p.game; if (!g || g.legend !== 'ashen_covenant') return;
    p.hp = Math.max(1, p.hp - p.maxHp * tune.rl_cov_hp);
  });
  on('playerHitEnemy', g => {
    if (g.legend !== 'ashen_covenant' || !g.weapon || typeof WEAPONS !== 'object') return;
    const w = WEAPONS[g.weapon.id], mx = w && w.res ? w.res.max : 0;
    if (mx) g.weapon.res = Math.min(mx, (g.weapon.res || 0) + tune.rl_cov_res);
  });

  // Twin Rite (simplified): one spare weapon. Swapping skulls swaps held and spare weapons and fires the incoming trigger once.
  on('update', g => {
    const sk = rl_skull(g);
    if (g.legend !== 'twin_rite') { g.v6lastSkull = sk; return; }
    if (g.v6lastSkull && sk !== g.v6lastSkull && g.v6twinSpare) {
      const w = g.weapon; g.weapon = g.v6twinSpare; g.v6twinSpare = w;
      emit('weaponCharge', g, g.player);
    }
    g.v6lastSkull = sk;
  });

  // The Ninth Bell: needs status.js (A1) to emit('reaction', g, en, key) where key is a REACT key 'a+b' (requested).
  on('reaction', (g, en, key) => {
    if (g.legend !== 'ninth_bell' || !en || g.time - (g.v6bellT || -99) < tune.rl_bell_cd) return;
    let k = typeof key === 'string' ? key : '';
    if (k.indexOf('+') < 0) for (const kk in REACT) if (REACT[kk] && REACT[kk].id === k) { k = kk; break; }
    const pair = k.split('+'); if (pair.length !== 2) return;
    g.v6bellT = g.time;
    const cx = en.rect.centerx, r = tune.rl_bell_r;
    for (const o of g.enemies) {
      if (!o.alive || Math.abs(o.rect.centerx - cx) > r) continue;
      rl_st(g, o, pair[0], 1); rl_st(g, o, pair[1], 1);
    }
    g.sfx('v6_knell');
  });
}
