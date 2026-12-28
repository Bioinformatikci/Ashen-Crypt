// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-12-07
'use strict';
// Owner A5: unlock tiers (v06Unlocked), Mardle's 4th "Curio" shelf + depth price curve + floor-2 guarantee + Temper
// anvil, the Boss Boon (pick 1 of 3 after the floor 1 and 2 bosses), and the Armory of Ash hub station.
// Design: design/v06/economy.md, design/v06/final.md §6. Registers nothing when CONFIG.v06_content is 0.
// Save: META.v06.unlocked (ids and set ids), META.v06.armory {tier: bought}, META.v06.pity (dry runs in a row).

/** Armory tiers: gate(META) -> open; items [id, name, costKey]. Ids are skull/weapon/legend ids, or relic sets 'relics_a'/'relics_b'. */
const EC_TIERS = [
  { name: 'I', gate: () => true, need: '', items: [['afterknell', 'Afterknell', 'meta_unlock_t1'], ['millstone', 'Millstone', 'meta_unlock_t1']] },
  { name: 'II', gate: m => m.bestDepth >= 2, need: 'Reach the second floor', items: [['stormrib', 'Stormrib', 'meta_unlock_t2'], ['rotbeak', 'Rotbeak', 'meta_unlock_t2'], ['relics_a', 'Relic set A', 'meta_unlock_t2']] },
  { name: 'III', gate: m => m.bestDepth >= 3, need: 'Reach the third floor', items: [['hollowfang', 'Hollowfang', 'meta_unlock_t3'], ['cradle', "Cat's Cradle", 'meta_unlock_t3'], ['crook', 'Mourning Crook', 'meta_unlock_t3'], ['relics_b', 'Relic set B', 'meta_unlock_t3']] },
  { name: 'IV', gate: m => m.wins >= 1, need: 'Win once', items: [['ebb', 'Ebb', 'meta_unlock_t4'], ['twin_rite', 'Twin Rite', 'meta_legend_cost'], ['ninth_bell', 'The Ninth Bell', 'meta_legend_cost'], ['ashen_covenant', 'Ashen Covenant', 'meta_legend_cost']] },
];
const EC_ALL = /[?&]v06all=1(&|$)/.test(typeof location === 'object' ? location.search : '');
/** True when v0.6 content `id` may appear in a run (skull, weapon, relic or legendary id). Ids the Armory does not gate are always true. */
function v06Unlocked(id) {
  if (EC_ALL) return true;
  const un = typeof META === 'object' && META && META.v06 ? META.v06.unlocked : [];
  if (typeof RELICS === 'object' && RELICS[id] && RELICS[id].set) return un.includes('relics_' + RELICS[id].set);
  for (const t of EC_TIERS) for (const it of t.items) if (it[0] === id) return un.includes(id);
  return true;
}

if (CONFIG.v06_content.value === 1) {
  Object.assign(CONFIG, {
    ec_price_depth_k: { value: 0.6, min: 0, max: 1.5, step: 0.05 },     // price = base x (1 + k(d-1))
    ec_curio_relic: { value: 350, min: 50, max: 1500, step: 25 },
    ec_curio_weapon: { value: 300, min: 50, max: 1500, step: 25 },
    ec_curio_legend: { value: 700, min: 100, max: 3000, step: 50 },
    ec_curio_w_relic: { value: 55, min: 0, max: 100, step: 5 },
    ec_curio_w_weapon: { value: 30, min: 0, max: 100, step: 5 },
    ec_curio_w_legend: { value: 15, min: 0, max: 100, step: 5 },
    ec_temper_cost_1: { value: 250, min: 50, max: 1500, step: 25 },
    ec_temper_cost_2: { value: 600, min: 100, max: 3000, step: 25 },
    ec_peddler_from: { value: 2, min: 1, max: 4, step: 1 },              // Mardle guaranteed from this floor
    ec_boon_purse: { value: 180, min: 0, max: 1500, step: 25 },           // soul purse x boss floor
    ec_boon_legend: { value: 0.2, min: 0, max: 1, step: 0.05 },           // F2 boon: legendary chance in slot 3
    ec_legend_pity: { value: 2, min: 0, max: 6, step: 1 },                // dry runs before the F2 boon guarantees one
    meta_unlock_t1: { value: 70, min: 0, max: 1000, step: 5 },
    meta_unlock_t2: { value: 110, min: 0, max: 1000, step: 5 },
    meta_unlock_t3: { value: 150, min: 0, max: 1000, step: 5 },
    meta_unlock_t4: { value: 200, min: 0, max: 1000, step: 5 },
    meta_legend_cost: { value: 180, min: 0, max: 1000, step: 10 },
  });

  const ec_curve = d => 1 + tune.ec_price_depth_k * (Math.max(1, d) - 1);
  const ec_weapons = g => (typeof WEAPONS === 'object' && typeof weaponGive === 'function'
    ? Object.keys(WEAPONS).filter(k => v06Unlocked(k) && !(g && g.weapon && g.weapon.id === k)) : []);
  const ec_wname = id => (WEAPONS[id] && WEAPONS[id].name) || id;
  const ec_canLegend = g => !g.legend && !g.v6legendOffered;
  /** Gives weapon `id` through weapons.js; with Twin Rite the held weapon goes to the spare slot. */
  function ec_giveWeapon(g, id) {
    if (g.legend === 'twin_rite' && g.weapon && !g.v6twinSpare) g.v6twinSpare = g.weapon;
    weaponGive(g, id); g.sfx('v6_buy');
    if (g.toast) g.toast(`Weapon: ${ec_wname(id)}`);
  }
  function ec_markLegendOffered(g) { g.v6legendOffered = true; META.v06.pity = 0; meta_save(); }

  // Pity: every new game begun on the title (laps.js: lp_start) counts as dry until a legendary is offered (then it resets to 0). Lazy registrations that must run
  // after rooms.js (loaded later) happen on the first run start.
  let ec_ready = false;
  on('runStart', g => {
    g.v6legendOffered = false; g.v6boonPending = 0; g.v6boon = g.v6gift = null;
    if (ec_ready) return; ec_ready = true;
    // Mardle guaranteed from ec_peddler_from (runs after rooms.js's own floorPlan)
    on('floorPlan', (kinds, depth) => {
      if (depth < tune.ec_peddler_from || kinds.includes('peddler')) return undefined;
      const k = kinds.slice(), sh = k.indexOf('shrine');
      if (sh >= 0) { k[sh] = 'peddler'; return k; }
      const last = k.lastIndexOf('combat'), slots = [];
      for (let i = 1; i < k.length; i++) if (k[i] === 'combat' && i !== last) slots.push(i);
      if (slots.length) k[rngChoice(slots)] = 'peddler';
      return k;
    });
    ec_wrapPeddler();
  });

  // ---------------------------------------------------------------- Mardle
  on('peddlerStock', (stock, g, room) => {
    const d = room && room.depth ? room.depth : (g && g.depth) || 1, k = ec_curve(d);
    for (const it of stock) if (RM_WARES[it.id]) it.price = Math.max(5, Math.round(RM_WARES[it.id].price * k * tune.rm_price_mult));
    const kinds = [], w = [];
    if (rl_pool('relic', g).length) { kinds.push('relic'); w.push(tune.ec_curio_w_relic); }
    if (ec_weapons(g).length) { kinds.push('weapon'); w.push(tune.ec_curio_w_weapon); }
    if (d >= 2 && g && ec_canLegend(g) && rl_pool('legend', g).length) { kinds.push('legend'); w.push(tune.ec_curio_w_legend); }
    if (!kinds.length) return stock;
    const kind = rngWeighted(kinds, w);
    const ref = rngChoice(kind === 'weapon' ? ec_weapons(g) : rl_pool(kind, g));
    const base = kind === 'relic' ? tune.ec_curio_relic : kind === 'weapon' ? tune.ec_curio_weapon : tune.ec_curio_legend;
    const id = 'v6c_' + ref;
    RM_WARES[id] = kind === 'weapon'
      ? { name: `${ec_wname(ref)} (weapon)`, desc: (WEAPONS[ref] && WEAPONS[ref].desc) || 'A weapon.', price: base }
      : { name: `${RELICS[ref].name} (${kind === 'legend' ? 'LEGEND' : 'relic'})`, desc: RELICS[ref].desc, price: base };
    if (kind === 'legend' && g) ec_markLegendOffered(g);
    stock.push({ id, sold: false, price: Math.max(5, Math.round(base * k)), v6kind: kind, v6ref: ref });
    return stock;
  });

  /** Wraps rooms.js's rm_buy (Curio wares) and MODES.peddler (anvil: key 5 / T, drawn under the panel).
   *  Requested shared edit: a pipe('peddlerBuy') hook and a 5th shelf in rm_pick, so this wrapper can go. */
  function ec_wrapPeddler() {
    const buy0 = rm_buy;
    rm_buy = function (g, idx) {
      const sh = g.rm_shop, it = sh && sh.room.rm_stock[idx];
      if (!it || !it.v6kind) return buy0(g, idx);
      if (it.sold) { sh.quip = 'Sold, friend. I have no more.'; g.sfx('deny'); return; }
      if (g.souls < it.price) { sh.quip = RM_PEDDLER_BROKE[(idx + g.depth) % RM_PEDDLER_BROKE.length]; g.sfx('deny'); return; }
      if (it.v6kind === 'weapon') ec_giveWeapon(g, it.v6ref);
      else if (!rl_give(g, it.v6ref)) { sh.quip = 'And where would you put it? Your bag is full.'; g.sfx('deny'); return; }
      g.souls -= it.price; it.sold = true;
      sh.quip = RM_PEDDLER_THANKS[(idx + g.souls) % RM_PEDDLER_THANKS.length]; sh.quipT = 0;
      g.sfx('v6_buy');
    };
    const M = MODES.peddler, in0 = M.input, draw0 = M.draw;
    M.input = function (g, pressed, released) {
      for (const c of pressed) if ((c === 'Digit5' || c === 'Numpad5') && g.rm_shop) ec_temper(g);
      return in0.call(this, g, pressed, released);
    };
    M.draw = function (g) {
      draw0.call(this, g);
      const sh = g.rm_shop; if (!sh || !g.weapon) return;
      const lv = g.weapon.temper || 0, cost = lv === 0 ? tune.ec_temper_cost_1 : tune.ec_temper_cost_2;
      const y = 540 / 2 + 372 / 2 + 22;
      rect(PAL.UI_PANEL, 960 / 2 - 250, y - 18, 500, 36, 0, 8, 230); rect(RM_COLORS.peddler, 960 / 2 - 250, y - 18, 500, 36, 2, 8);
      const nm = ec_wname(g.weapon.id);
      textC(lv >= 2 ? `ANVIL  ·  ${nm} +2  ·  fully tempered` : `[5] ANVIL  ·  Temper ${nm} to +${lv + 1}`,
        '16px ' + SANS, lv >= 2 ? PAL.MUTED : PAL.TEXT, 960 / 2 - 230, y, undefined, 'left');
      if (lv < 2) textC(`${cost}`, 'bold 18px ' + SANS, g.souls >= cost ? PAL.GOLD : PAL.BLOOD, 960 / 2 + 214, y, undefined, 'right');
    };
  }
  /** Mardle's anvil: +1 (ec_temper_cost_1) then +2 (ec_temper_cost_2). The damage bonus itself lives in weapons.js (temper field). */
  function ec_temper(g) {
    const sh = g.rm_shop, w = g.weapon;
    if (!w) { sh.quip = 'Temper what? Your fists?'; g.sfx('deny'); return; }
    const lv = w.temper || 0;
    if (lv >= 2) { sh.quip = 'Any harder and it shatters.'; g.sfx('deny'); return; }
    const cost = lv === 0 ? tune.ec_temper_cost_1 : tune.ec_temper_cost_2;
    if (g.souls < cost) { sh.quip = RM_PEDDLER_BROKE[(lv + g.depth) % RM_PEDDLER_BROKE.length]; g.sfx('deny'); return; }
    g.souls -= cost; w.temper = lv + 1;
    sh.quip = 'Hammered and quenched. Mind the edge.'; sh.quipT = 0;
    g.sfx('v6_temper');
    g.particles.burst(g.player.rect.centerx, g.player.rect.centery, PAL.EMBER, Math.round(20 * CONFIG.v06_vfx.value), 200);
  }

  // ---------------------------------------------------------------- Boss Boon
  // 'descend' fires inside the screen wipe; the overlay opens on the first play-mode update after the wipe ends.
  on('descend', g => { const bf = g.depth - 1; g.v6gift = null; if (bf === 1 || bf === 2) g.v6boonPending = bf; });
  on('update', g => {
    if (!g.v6boonPending || g.trans || g.mode !== 'play') return;
    const bf = g.v6boonPending; g.v6boonPending = 0;
    const kept = g.v6gift; // continued: what was offered before, not a new roll (laps.js)
    if (kept) { if (kept.some(o => o.kind === 'legend')) ec_markLegendOffered(g); g.v6boon = { opts: kept, bf, t: 0 }; g.mode = 'v6boon'; g.sfx('v6_relic'); return; }
    const opts = [];
    const rp = rl_pool('relic', g), wp = ec_weapons(g);
    opts.push(rp.length ? { kind: 'relic', ref: rngChoice(rp) } : { kind: 'charm', ref: ec_charm(g) });
    opts.push(wp.length ? { kind: 'weapon', ref: rngChoice(wp) } : { kind: 'flask' });
    const lp = rl_pool('legend', g);
    const legend = bf === 2 && ec_canLegend(g) && lp.length && (META.v06.pity > tune.ec_legend_pity || rng() < tune.ec_boon_legend);
    if (legend) { opts.push({ kind: 'legend', ref: rngChoice(lp) }); ec_markLegendOffered(g); }
    else opts.push({ kind: 'purse', n: Math.round(tune.ec_boon_purse * bf) });
    g.v6gift = opts; lp_patch(g, o => { if (o.boon === bf) o.gift = opts; });
    g.v6boon = { opts, bf, t: 0 }; g.mode = 'v6boon'; g.sfx('v6_relic');
  });
  function ec_optText(o) {
    if (o.kind === 'relic' || o.kind === 'legend') return [RELICS[o.ref].name + (o.kind === 'legend' ? '  (LEGEND)' : '  (relic)'), RELICS[o.ref].desc, RELICS[o.ref].color];
    if (o.kind === 'weapon') return [ec_wname(o.ref) + '  (weapon)', (WEAPONS[o.ref] && WEAPONS[o.ref].desc) || '', (WEAPONS[o.ref] && WEAPONS[o.ref].color) || PAL.BONE];
    if (o.kind === 'charm') return ['Bone Charm', 'A random charm, worn until death.', PAL.BONE];
    if (o.kind === 'flask') return ['Spare Flask', '+1 flask charge for this run.', PAL.EMBER];
    return [`Soul Purse`, `${o.n} souls.`, PAL.GOLD];
  }
  /** The charm in the gift is drawn as it is offered, by the odds of grantCharm (combat.js), so leaving cannot draw another. */
  function ec_charm(g) { const l = Object.keys(CHARMS).filter(k => !g.charms.includes(k) && !bag_has(g, 'charm', k)); return l.length ? rngWeighted(l, l.map(k => (CB_RARITY[CHARMS[k].rarity] || CB_RARITY.common).w)) : undefined; }
  function ec_takeBoon(g, o) {
    const p = g.player;
    if (o.kind === 'relic' || o.kind === 'legend') rl_give(g, o.ref);
    else if (o.kind === 'weapon') ec_giveWeapon(g, o.ref);
    else if (o.kind === 'charm') grantCharm(g, bag_has(g, 'charm', o.ref) ? undefined : o.ref);
    else if (o.kind === 'flask') { rm_st(g).extraFlasks++; p.flasks = Math.min(p.maxFlasks, p.flasks + 1); g.toast('A spare flask'); }
    else { g.souls += o.n; g.sfx('souls'); g.toast(`+${o.n} souls`); }
  }
  MODES.v6boon = {
    input(g, pressed) {
      const b = g.v6boon; if (!b || b.t < 0.4) return null;
      for (const c of pressed) {
        const i = menuPick(c);
        if (i !== undefined && b.opts[i]) { ec_takeBoon(g, b.opts[i]); g.v6boon = null; g.mode = 'play'; return null; }
      }
      return null;
    },
    update(g, dt) { if (g.v6boon) g.v6boon.t += dt; else g.mode = 'play'; },
    draw(g) {
      const b = g.v6boon; if (!b) return;
      g.overlay(170);
      const panel = new R(960 / 2 - 270, 540 / 2 - 150, 540, 300);
      rectR(PAL.UI_PANEL, panel, 0, 10); rectR(PAL.GOLD, panel, 2, 10);
      textC('BOSS BOON', 'bold 26px ' + SERIF, PAL.GOLD, panel.centerx, panel.y + 34);
      textC('The fallen leave a gift. Take one.', 'italic 16px ' + SERIF, PAL.BONE, panel.centerx, panel.y + 64);
      b.opts.forEach((o, i) => {
        const y = panel.y + 112 + i * 60, [nm, desc, col] = ec_optText(o);
        rect(PAL.UI_BG, panel.x + 20, y - 24, panel.w - 40, 50, 0, 6, 180);
        circle(col, panel.x + 54, y, 10 + (o.kind === 'legend' ? 2 * Math.sin(g.time * 4) : 0));
        textC(`[${menuKeyLabel(i)}]  ${nm}`, '20px ' + SERIF, o.kind === 'legend' ? PAL.GOLD : PAL.TEXT, panel.x + 78, y - 8, undefined, 'left');
        textC(desc, '14px ' + SANS, PAL.MUTED, panel.x + 78, y + 13, undefined, 'left');
      });
      textC('[1-3] choose', '15px ' + SANS, PAL.TEXT, panel.centerx, panel.bottom - 18);
    },
  };

  // ---------------------------------------------------------------- Armory of Ash (hub station, added on room enter)
  /** Next purchasable item: {tier, item} | {gated: tier} | null when everything is bought. */
  function ec_nextArmory() {
    const un = META.v06.unlocked;
    for (let ti = 0; ti < EC_TIERS.length; ti++) {
      const t = EC_TIERS[ti], left = t.items.filter(it => !un.includes(it[0]));
      if (!left.length) continue;
      return t.gate(META) ? { ti, item: left[0] } : { gated: t };
    }
    return null;
  }
  function ec_armoryBuy(g) {
    const n = ec_nextArmory();
    if (!n) { g.toast('The Armory is full'); return; }
    if (n.gated) { g.sfx('deny'); g.toast(`Tier ${n.gated.name} is sealed — ${n.gated.need}`); return; }
    const [id, name, ck] = n.item, cost = tune[ck];
    if (META.embers < cost) { g.sfx('deny'); g.toast(`The Armory needs ${cost} Embers`); return; }
    META.embers -= cost; META.v06.unlocked.push(id);
    const tk = EC_TIERS[n.ti].name; META.v06.armory[tk] = (META.v06.armory[tk] || 0) + 1;
    if (TABLES.skulls[id] && typeof meta_unlock === 'function') meta_unlock(id); // a bought skull is kindled in the Ossuary
    meta_save();
    g.sfx('v6_relic'); g.toast(`Armory of Ash: ${name} unlocked`);
    g.particles.burst(g.player.rect.centerx, g.player.rect.centery, PAL.EMBER, Math.round(24 * CONFIG.v06_vfx.value), 220);
  }
  function ec_armoryProp(x) {
    const rr = new R(x - 45, FLOOR_Y - 120, 90, 120);
    return {
      rect: rr, v6armory: true,
      get active() { const n = ec_nextArmory(); return !!(n && !n.gated && META.embers >= tune[n.item[2]]); }, // asks only when you can pay
      interact: {
        prompt() {
          const n = ec_nextArmory();
          if (!n) return 'Armory of Ash  ·  every rack is full';
          if (n.gated) return `Armory of Ash  ·  Tier ${n.gated.name}: ${n.gated.need}`;
          return `F  Armory: unlock ${n.item[1]}  (${tune[n.item[2]]} Embers  ·  you have ${META.embers})`;
        },
        use: g => ec_armoryBuy(g),
      },
      draw(cam, time) {
        const r = rr.move(-cam, 0), n = META.v06.unlocked.length;
        if (typeof sh_drawArmory === 'function' && sh_drawArmory(r, time)) return; // painted rack (sprites_hub.js)
        rect([40, 36, 44], r.x, r.y + 10, r.w, r.h - 10, 0, 4);
        rect([90, 80, 96], r.x, r.y + 10, r.w, r.h - 10, 2, 4);
        for (let i = 0; i < 4; i++) {          // weapon rack: four pegs, lit as items unlock
          const px = r.x + 16 + i * 19, lit = n > i * 4;
          line(lit ? [220, 170, 110] : [80, 74, 84], [px, r.y + 24], [px, r.y + 92], 3);
          circle(lit ? PAL.EMBER : [60, 56, 64], px, r.y + 22, 4);
        }
        line([120, 110, 124], [r.x + 6, r.y + 98], [r.right - 6, r.y + 98], 3);
        const glow = 0.5 + 0.5 * Math.sin(time * 2.2);
        circle(PAL.EMBER, r.centerx, r.bottom - 10, 3 + glow * 2, 0, 120 + 100 * glow);
        textC('ARMORY OF ASH', 'bold 11px ' + SANS, PAL.MUTED, r.centerx, r.y + 2);
      },
    };
  }
  on('roomEnter', (g, room) => {
    if (!room || room.kind !== 'hub' || room.props.some(p => p.v6armory)) return;
    room.props.push(ec_armoryProp(Math.min(room.width - 70, 1250)));
  });

  // New skulls come into the run pool only once unlocked (bought at the Armory or ?v06all=1).
  on('skullAvailable', (v, key) => (v && EC_TIERS.some(t => t.items.some(it => it[0] === key)) && !v06Unlocked(key) && !metaUnlocked(key) ? false : undefined));
}
