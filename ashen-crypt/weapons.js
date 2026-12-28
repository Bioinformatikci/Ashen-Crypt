// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-12-07
'use strict';
// Owner A4: the v0.6 weapon layer (design/v06/final.md §3, weapons-status-relics.md §1-2, economy.md Temper).
// One weapon is carried at a time (run.weapon = {id, temper:0..2, res}); it survives skull swaps and never changes
// swing timing. Every connected basic J hit (src 'melee' during an 'attack' action) feeds the weapon's trigger; the
// hold-J release (emit('weaponCharge')) fires its charged action. All weapon effect damage uses src 'status'
// (no Ember, no stagger, never re-triggers anything). Everything registers only when CONFIG.v06_content.value === 1.
//
// Public API (for A5 economy / A6 HUD):
//   WEAPONS[id] = {name, desc, color:[r,g,b], res:{name,max}, temperDmg}   ids: hollowfang stormrib crook afterknell
//   weaponGive(g, id, temper=0)  equip id; the held weapon (if any) drops as a floor pickup (F re-takes it). Returns true.
//   weaponTemper(g)              raise the held weapon's temper by 1 (max wp_temper_max). Returns the new level or -1.
//   weaponReady(g)               true when the charged release would fire now (HUD pulse).
//   weaponDrop(g, id, temper, x) place a floor pickup in the current room.
//   emit('weaponChanged', g, id|null)  after every equip.
//   Dev: ?weapon=<id> equips at run start.

Object.assign(CONFIG, {
  wp_temper_dmg: { value: 0.15, min: 0, max: 0.5, step: 0.05 },   // +dmg per Temper level (basic hits and weapon effects)
  wp_temper_max: { value: 2, min: 0, max: 3, step: 1 },
  // Hollowfang
  wp_hf_every: { value: 3, min: 1, max: 6, step: 1 },            // connected swings per Tear (ground finisher always opens one)
  wp_hf_r: { value: 90, min: 40, max: 200, step: 5 },            // Tear radius px
  wp_hf_dur: { value: 2.5, min: 0.5, max: 6, step: 0.1 },        // Tear life s
  wp_hf_rent: { value: 0.2, min: 0, max: 1, step: 0.05 },        // own Rent: +dmg taken inside (when STATUS.rent is absent)
  wp_hf_linger: { value: 0.5, min: 0, max: 2, step: 0.05 },      // Rent linger after leaving the Tear s
  wp_hf_collapse: { value: 1.5, min: 0, max: 4, step: 0.1 },     // collapse dmg × skull dmg
  wp_hf_pull: { value: 60, min: 0, max: 200, step: 5 },          // collapse pull px toward the centre
  // Stormrib Spear
  wp_sr_max: { value: 5, min: 2, max: 10, step: 1 },             // Static cap; at cap the next hit calls the Toll
  wp_sr_bolt: { value: 0.8, min: 0, max: 3, step: 0.05 },        // Toll dmg × skull dmg
  wp_sr_r: { value: 70, min: 20, max: 200, step: 5 },            // Toll AoE radius px
  wp_sr_shock: { value: 2, min: 0, max: 5, step: 1 },            // Shock stacks from the Toll
  wp_sr_reach: { value: 1.15, min: 1, max: 1.6, step: 0.05 },    // melee reach multiplier (width, forward)
  wp_sr_lunge: { value: 160, min: 40, max: 320, step: 10 },      // lunge distance px
  wp_sr_lunge_t: { value: 0.16, min: 0.05, max: 0.5, step: 0.01 }, // lunge duration s
  wp_sr_lunge_min: { value: 3, min: 0, max: 10, step: 1 },       // Static needed to lunge (spends all)
  wp_sr_lunge_dmg: { value: 0.5, min: 0, max: 2, step: 0.05 },   // lunge dmg × skull dmg per Static spent
  // Mourning Crook
  wp_cr_max: { value: 6, min: 3, max: 12, step: 1 },             // Grave Mote cap
  wp_cr_elite: { value: 2, min: 1, max: 4, step: 1 },            // motes per elite kill
  wp_cr_boss_per: { value: 150, min: 25, max: 600, step: 25 },   // boss damage per mote
  wp_cr_min: { value: 3, min: 1, max: 6, step: 1 },              // motes needed for the Reaping Spin
  wp_cr_r: { value: 130, min: 60, max: 260, step: 5 },           // spin radius px
  wp_cr_hits: { value: 3, min: 1, max: 6, step: 1 },
  wp_cr_dur: { value: 0.5, min: 0.2, max: 1.5, step: 0.05 },     // spin length s (hits spread across it)
  wp_cr_dmg: { value: 0.6, min: 0, max: 2, step: 0.05 },         // per-hit dmg × skull dmg
  wp_cr_extra: { value: 0.1, min: 0, max: 0.5, step: 0.05 },     // +dmg per mote above the minimum
  // Afterknell Gauntlets
  wp_ak_delay: { value: 0.3, min: 0.05, max: 1, step: 0.05 },    // ring pop delay s
  wp_ak_dmg: { value: 0.2, min: 0, max: 1, step: 0.05 },         // ring dmg × skull BASE dmg (no finisher mult)
  wp_ak_r: { value: 38, min: 10, max: 120, step: 2 },            // ring pop radius px
  wp_ak_max: { value: 6, min: 1, max: 12, step: 1 },             // live ring cap
  // weapon relics (flags owned by A5's relics.js)
  wp_rl_rent: { value: 0.25, min: 0, max: 1, step: 0.05 },       // Second Mouth: Rent bonus (and 2 Tears)
  wp_rl_rod_max: { value: 4, min: 2, max: 10, step: 1 },          // Lightning Rod: Static needed to toll
  wp_rl_rod_r: { value: 1.3, min: 1, max: 2, step: 0.05 },        // Lightning Rod: Toll radius multiplier
  wp_rl_censer_max: { value: 9, min: 3, max: 15, step: 1 },       // Censer of Motes: mote cap
  wp_rl_censer_pull: { value: 30, min: 0, max: 120, step: 5 },    // Censer of Motes: pull px per spin hit
  wp_rl_bell_n: { value: 1, min: 0, max: 3, step: 1 },            // Hung Bell: stacks a ring carries
  wp_ak_fin_gap: { value: 0.15, min: 0, max: 0.6, step: 0.05 },  // finisher's second ring delay s
});

const WEAPONS = {};
let WP_ON = false;
const WP = { tears: [], rings: [], bolts: [], lunge: null, spin: null, drops: [], hitSet: new Set(), prevAction: null, holdOk: false, swing: 0, lastSwing: -1, bossAcc: 0 };

/** Equip weapon `id` (temper level `temper`); the held one goes into the bag, or to the player's feet when that is full. Returns true on success. */
function weaponGive(g, id, temper = 0) {
  if (!WP_ON || !g || !WEAPONS[id]) return false;
  const old = g.weapon;
  if (old && g.player && g.room && !bag_add(g, { t: 'weapon', id: old.id, temper: old.temper })) weaponDrop(g, old.id, old.temper, g.player.rect.centerx - g.player.facing * 30);
  g.weapon = { id, temper: Math.max(0, Math.min(tune.wp_temper_max, temper | 0)), res: 0 };
  wp_clearFx(); WP.bossAcc = 0;
  if (g.player && g.particles) g.particles.burst(g.player.rect.centerx, g.player.rect.centery, WEAPONS[id].color, 18, 240, 0.5, 3);
  emit('weaponChanged', g, id);
  return true;
}
/** Temper the held weapon by one level; returns the new level, or -1 when none held / already maxed. */
function weaponTemper(g) {
  const w = g && g.weapon; if (!w || w.temper >= tune.wp_temper_max) return -1;
  w.temper++; return w.temper;
}
/** True when releasing a hold-J charge now would fire the held weapon's charged action. */
function weaponReady(g) {
  const w = g && g.weapon; if (!w) return false;
  if (w.id === 'hollowfang') return WP.tears.length > 0;
  if (w.id === 'stormrib') return w.res >= tune.wp_sr_lunge_min && !WP.lunge;
  if (w.id === 'crook') return w.res >= tune.wp_cr_min && !WP.spin;
  return false;
}
/** Leaves a floor pickup of weapon `id` in the current room at world x. */
function weaponDrop(g, id, temper, x) {
  if (!WEAPONS[id] || !g.room) return;
  const r = g.room, cx = Math.max(30, Math.min(r.width - 30, x)), y = groundBelow(cx, g.player ? g.player.rect.bottom - 4 : r.floor_y - 10, r.solids, r.floor_y);
  const d = { id, temper, x: cx, y, room: r, t: 0, it: null, use: gg => { wp_take(gg, d); } };
  d.it = ['weapon', `F  Take the ${WEAPONS[id].name}${temper ? ' +' + temper : ''}`, d];
  WP.drops.push(d);
}
function wp_take(g, d) {
  const i = WP.drops.indexOf(d); if (i < 0) return;
  WP.drops.splice(i, 1); weaponGive(g, d.id, d.temper); g.sfx('v6_relic');
}
function wp_clearFx() {
  WP.tears.length = 0; WP.rings.length = 0; WP.bolts.length = 0; WP.lunge = null; WP.spin = null;
}
/** Temper multiplier for weapon effects and basic hits. */
function wp_tmul(g) { return 1 + (g.weapon ? g.weapon.temper : 0) * tune.wp_temper_dmg; }
/** Effect damage base: skull dmg × strength (dmgMult) × temper. */
function wp_base(g, p) { return SK(p.action ? p.actionSkull : p.skull.key).dmg * p.dmgMult * wp_tmul(g); }
/** Deals weapon effect damage (src 'status': no Ember, no stagger, no re-trigger). */
function wp_hit(g, en, dmg, fromX) { if (en.alive && dmg > 0) g.damageEnemy(en, dmg, fromX, 'status', null); }
function wp_inR(en, x, y, r) { const dx = en.rect.centerx - x, dy = en.rect.centery - y; return dx * dx + dy * dy <= r * r; }
function wp_status(g, en, id, n) { if (n > 0 && typeof STATUS !== 'undefined' && STATUS[id]) st_apply(g, en, id, n, 'weapon'); }
const _wpPull = { x: 0, y: 0 };
// Weapon relics (relics.js flags, read from run.relic): second_mouth, lightning_rod, censer_of_motes, hung_bell
function wp_tearMax(g) { return g && g.relic === 'second_mouth' ? 2 : 1; }
function wp_srMax(g) { return g && g.relic === 'lightning_rod' ? tune.wp_rl_rod_max : tune.wp_sr_max; }
function wp_crMax(g) { return g && g.relic === 'censer_of_motes' ? tune.wp_rl_censer_max : tune.wp_cr_max; }
function wp_firstStatus(en) { for (const id in en.st) return id; return null; }

if (CONFIG.v06_content.value === 1) {
  WP_ON = true;
  Object.assign(WEAPONS, {
    hollowfang: { name: 'Hollowfang', get desc() { return `Every 3rd hit tears the air (Rent). Hold ${keyLabelFor('KeyJ')}: collapse the Tear.`; }, color: [150, 90, 210], res: { name: 'Rift', max: 3 } },
    stormrib: { name: 'Stormrib Spear', get desc() { return `Hits build Static; at full the next hit calls a bolt (Shock). Longer reach. Hold ${keyLabelFor('KeyJ')}: lunge.`; }, color: [150, 200, 255], res: { name: 'Static', max: 5 } },
    crook: { name: 'Mourning Crook', get desc() { return `Kills give Grave Motes. Hold ${keyLabelFor('KeyJ')} with 3+: Reaping Spin.`; }, color: [190, 195, 210], res: { name: 'Motes', max: 6 } },
    afterknell: { name: 'Afterknell Gauntlets', desc: 'Every hit leaves a knell ring that pops a moment later.', color: [215, 160, 80], res: { name: 'Rings', max: 6 } },
  });
  for (const k in WEAPONS) Object.defineProperty(WEAPONS[k], 'temperDmg', { get: () => tune.wp_temper_dmg, enumerable: true });
  Object.defineProperty(WEAPONS.stormrib.res, 'max', { get: () => wp_srMax(run), enumerable: true });
  Object.defineProperty(WEAPONS.crook.res, 'max', { get: () => wp_crMax(run), enumerable: true });
  Object.defineProperty(WEAPONS.afterknell.res, 'max', { get: () => tune.wp_ak_max, enumerable: true });
  Object.defineProperty(WEAPONS.hollowfang.res, 'max', { get: () => tune.wp_hf_every, enumerable: true });

  const WP_DEV = (() => { try { return new URLSearchParams(location.search).get('weapon'); } catch (e) { return null; } })();
  on('runStart', g => {
    g.weapon = null; WP.drops.length = 0; wp_clearFx(); WP.bossAcc = 0; WP.prevAction = null; WP.holdOk = false;
    if (WP_DEV && WEAPONS[WP_DEV]) g.weapon = { id: WP_DEV, temper: 0, res: 0 };
  });
  on('roomEnter', g => { wp_clearFx(); const w = g.weapon; if (w && w.id === 'afterknell') w.res = 0; });
  const wpDeath = g => { wp_clearFx(); const w = g.weapon; if (w) w.res = 0; WP.bossAcc = 0; };
  on('playerDied', wpDeath); on('respawn', wpDeath);
  on('actionStart', (p, name) => { if (name === 'attack') WP.swing++; });

  // Temper: basic J hits (melee during an attack) deal +wp_temper_dmg per level. Own Rent: +20% inside a Tear.
  on('enemyDamageIn', (dmg, g, en, src) => {
    const w = g.weapon; if (!w) return dmg;
    if (w.temper && src === 'melee' && g.player && g.player.action === 'attack') dmg *= wp_tmul(g);
    const stRent = typeof STATUS !== 'undefined' && STATUS.rent;
    if (!stRent) { if (en._wpRentT !== undefined && en._wpRentT > g.time) dmg *= 1 + (g.relic === 'second_mouth' ? tune.wp_rl_rent : tune.wp_hf_rent); }
    else if (g.relic === 'second_mouth' && st_get(en, 'rent')) dmg *= (1 + tune.wp_rl_rent) / (1 + tuneOr('st_rent_mult', 0.2)); // A1 applies the base Rent
    return dmg;
  });

  // ---- triggers: connected basic hits
  on('enemyHit', (g, en, out, died, src) => {
    const w = g.weapon; if (!w || src === 'status') return;
    const p = g.player; if (!p) return;
    if (w.id === 'crook') {
      if (en.boss_name) {
        WP.bossAcc += out;
        while (WP.bossAcc >= tune.wp_cr_boss_per) { WP.bossAcc -= tune.wp_cr_boss_per; w.res = Math.min(wp_crMax(g), w.res + 1); }
      } else if (died) w.res = Math.min(wp_crMax(g), w.res + (en.rm_elite ? tune.wp_cr_elite : 1));
    }
    if (src !== 'melee' || p.action !== 'attack') return; // basic hits only (J swing, air slash, pogo)
    const x = en.rect.centerx, y = en.rect.centery, newSwing = WP.lastSwing !== WP.swing;
    WP.lastSwing = WP.swing;
    const fin = !p.airAtk && p.comboStep === 2;
    if (w.id === 'hollowfang') {
      if (!newSwing) return;
      w.res++;
      if (fin || w.res >= tune.wp_hf_every) {
        w.res = 0;
        if (WP.tears.length >= wp_tearMax(g)) WP.tears.shift(); // a new Tear replaces the oldest
        WP.tears.push({ x, y: Math.min(y, g.room.floor_y - 40), t: 0, dur: tune.wp_hf_dur, r: tune.wp_hf_r, tick: 0 });
        g.sfx('v6_tear');
        g.particles.burst(x, y, WEAPONS.hollowfang.color, Math.round(16 * tune.v06_vfx), 260, 0.5, 3, 0);
      }
    } else if (w.id === 'stormrib') {
      if (!newSwing) return;
      if (w.res >= wp_srMax(g)) { w.res = 0; wp_bolt(g, p, x, en.rect.bottom); }
      else w.res = Math.min(wp_srMax(g), w.res + 1);
    } else if (w.id === 'afterknell') {
      const sid = g.relic === 'hung_bell' && en.st ? wp_firstStatus(en) : null;
      wp_ring(g, x, y, 0, sid);
      if (fin) wp_ring(g, x, y, tune.wp_ak_fin_gap, sid);
    }
  });

  function wp_ring(g, x, y, extra, sid) {
    if (WP.rings.length >= tune.wp_ak_max) return;
    WP.rings.push({ x, y, t: -extra, dur: tune.wp_ak_delay, sid });
    g.weapon.res = WP.rings.length;
  }
  function wp_bolt(g, p, x, yb) {
    const r = tune.wp_sr_r * (g.relic === 'lightning_rod' ? tune.wp_rl_rod_r : 1), dmg = wp_base(g, p) * tune.wp_sr_bolt;
    const pts = []; let px = x;
    for (let i = 0; i <= 7; i++) { pts.push([px, yb - 420 + i * 60]); px = x + vuniform(-18, 18); }
    pts[7][0] = x; pts[7][1] = yb;
    WP.bolts.push({ pts, t: 0, dur: 0.28, x, y: yb });
    for (const en of g.enemies) if (en.alive && wp_inR(en, x, yb - 20, r + en.rect.w * 0.5)) { wp_hit(g, en, dmg, x); wp_status(g, en, 'shock', tune.wp_sr_shock); }
    g.sfx('v6_shock'); g.hitTrauma(0.25);
    g.particles.burst(x, yb - 6, [200, 225, 255], Math.round(22 * tune.v06_vfx), 380, 0.4, 3);
  }

  // ---- charged release (hold J after a swing; a hold that armed after a failed press is ignored)
  on('weaponCharge', (g, p) => {
    const w = g.weapon; if (!w) return;
    if (p.chargeArmed && !WP.holdOk) return; // a hold that armed after a stamina-failed press (other emitters, e.g. Twin Rite, pass)
    WP.holdOk = false;
    if (w.id === 'hollowfang') {
      if (!WP.tears.length) { g.sfx('deny'); return; }
      const dmg = wp_base(g, p) * tune.wp_hf_collapse, pull = tune.wp_hf_pull, sol = g.room.solids;
      for (const t of WP.tears) {
      for (const en of g.enemies) {
        if (!en.alive || !wp_inR(en, t.x, t.y, t.r + en.rect.w * 0.5)) continue;
        if (!en.boss_name && pull > 0) {
          const dx = t.x - en.rect.centerx, mv = Math.sign(dx) * Math.min(Math.abs(dx), pull);
          _wpPull.x = mv; _wpPull.y = 0; moveAndCollide(en.rect, en.pos, _wpPull, 1, sol);
        }
        wp_hit(g, en, dmg, t.x);
      }
      g.particles.burst(t.x, t.y, WEAPONS.hollowfang.color, Math.round(30 * tune.v06_vfx), 420, 0.5, 4, 0);
      g.particles.star(t.x, t.y, 40, 0.14, [230, 200, 255]);
      }
      g.sfx('v6_tear'); g.hitTrauma(0.35); WP.tears.length = 0;
    } else if (w.id === 'stormrib') {
      if (w.res < tune.wp_sr_lunge_min || WP.lunge) { g.sfx('deny'); return; }
      WP.lunge = { t: 0, dur: tune.wp_sr_lunge_t, dir: p.facing, spent: w.res, x0: p.rect.centerx };
      WP.hitSet.clear(); w.res = 0; g.sfx('v6_shock');
    } else if (w.id === 'crook') {
      if (w.res < tune.wp_cr_min || WP.spin) { g.sfx('deny'); return; }
      WP.spin = { t: 0, dur: tune.wp_cr_dur, n: 0, motes: w.res };
      w.res = 0; g.sfx('v6_spin');
    }
  });

  on('update', (g, dt) => {
    const p = g.player, w = g.weapon;
    if (!p) return;
    // hold-J validity: the hold started right after an attack swing (not after a stamina-failed press)
    // (valid only when J has stayed down since during an attack swing; a press that failed on stamina never sets it)
    const jHeld = !!(p._kd && p._kd('KeyJ'));
    if (!jHeld || (p.action !== null && p.action !== 'attack')) WP.holdOk = false;
    else if (p.action === 'attack') WP.holdOk = true;
    WP.prevAction = p.action;
    for (const d of WP.drops) d.t += dt;
    if (!w) return;
    // Stormrib: longer melee reach — hits enemies the extended box reaches that the skull's own box missed
    if (w.id === 'stormrib' && p.action === 'attack' && tune.wp_sr_reach > 1) {
      const h = p.hitbox();
      if (h) {
        const box = h[0], ext = box.w * (tune.wp_sr_reach - 1);
        const x0 = p.facing > 0 ? box.x : box.x - ext, x1 = x0 + box.w + ext;
        for (const en of g.enemies) {
          if (!en.alive || p.hitTargets.has(en)) continue;
          const r = en.rect;
          if (r.right > x0 && r.left < x1 && r.bottom > box.y && r.top < box.y + box.h) {
            p.hitTargets.add(en); g.damageEnemy(en, h[1], p.rect.centerx, 'melee', null); p.onMeleeHit();
          }
        }
      }
    }
    // Hollowfang Tear: Rent on enemies inside
    for (const t of WP.tears) {
      t.t += dt;
      if (t.t < t.dur) {
        t.tick -= dt;
        const st = typeof STATUS !== 'undefined' && STATUS.rent, refresh = t.tick <= 0;
        if (refresh) t.tick = 0.2;
        for (const en of g.enemies) {
          if (!en.alive || !wp_inR(en, t.x, t.y, t.r + en.rect.w * 0.5)) continue;
          en._wpRentT = g.time + tune.wp_hf_linger;
          if (st && refresh) st_apply(g, en, 'rent', 1, 'weapon');
        }
      }
    }
    if (WP.tears.length) keepIf(WP.tears, t => t.t < t.dur);
    // Afterknell rings
    if (WP.rings.length) {
      const base = SK(p.skull.key).dmg * p.dmgMult * wp_tmul(g) * tune.wp_ak_dmg, r = tune.wp_ak_r;
      let popped = false;
      for (const rg of WP.rings) {
        rg.t += dt;
        if (rg.t >= rg.dur && !rg.done) {
          rg.done = true; popped = true;
          for (const en of g.enemies) if (en.alive && wp_inR(en, rg.x, rg.y, r + en.rect.w * 0.5)) { wp_hit(g, en, base, rg.x); if (rg.sid) wp_status(g, en, rg.sid, tune.wp_rl_bell_n); }
          g.particles.burst(rg.x, rg.y, WEAPONS.afterknell.color, Math.round(8 * tune.v06_vfx), 200, 0.3, 2, 0);
        }
      }
      if (popped) g.sfx('v6_knell');
      keepIf(WP.rings, rg => !rg.done || rg.t < rg.dur + 0.18);
      w.res = 0; for (const rg of WP.rings) if (!rg.done) w.res++;
    }
    for (const b of WP.bolts) b.t += dt;
    if (WP.bolts.length) keepIf(WP.bolts, b => b.t < b.dur);
    // Stormrib lunge
    const L = WP.lunge;
    if (L) {
      const step = Math.min(dt, L.dur - L.t); L.t += dt;
      if (!p.dead && step > 0 && p.action === null) {
        _wpPull.x = L.dir * tune.wp_sr_lunge / L.dur; _wpPull.y = 0;
        moveAndCollide(p.rect, p.pos, _wpPull, step, g.room.solids);
        const room = g.room; if (p.pos.x < 0 || p.pos.x > room.width - p.rect.w) { p.pos.x = Math.max(0, Math.min(room.width - p.rect.w, p.pos.x)); p.rect.x = Math.round(p.pos.x); }
        p.vel.x = 0;
        const dmg = wp_base(g, p) * tune.wp_sr_lunge_dmg * L.spent;
        for (const en of g.enemies) {
          if (!en.alive || WP.hitSet.has(en)) continue;
          if (p.rect.inflate(30, 10).colliderect(en.rect)) { WP.hitSet.add(en); wp_hit(g, en, dmg, p.rect.centerx - L.dir * 20); wp_status(g, en, 'shock', 1); }
        }
        if (vrand() < tune.v06_vfx) g.particles.burst(p.rect.centerx, p.rect.centery, WEAPONS.stormrib.color, 2, 120, 0.25, 2, 0);
      } else L.t = L.dur;
      if (L.t >= L.dur) { WP.lunge = null; p.vel.x = L.dir * Math.min(p.skull.speed, 200); }
    }
    // Crook Reaping Spin
    const S = WP.spin;
    if (S) {
      S.t += dt;
      const hits = tune.wp_cr_hits, due = Math.min(hits, Math.floor(S.t / (S.dur / hits)) + 1);
      while (S.n < due && !p.dead) {
        S.n++;
        const mult = tune.wp_cr_dmg * (1 + tune.wp_cr_extra * Math.max(0, S.motes - tune.wp_cr_min)), dmg = wp_base(g, p) * mult;
        const cx = p.rect.centerx, cy = p.rect.centery, r = tune.wp_cr_r;
        const pull = g.relic === 'censer_of_motes' ? tune.wp_rl_censer_pull : 0;
        for (const en of g.enemies) {
          if (!en.alive || !wp_inR(en, cx, cy, r + en.rect.w * 0.5)) continue;
          if (pull > 0 && !en.boss_name) { const dx = cx - en.rect.centerx; _wpPull.x = Math.sign(dx) * Math.min(Math.max(0, Math.abs(dx) - 24), pull); _wpPull.y = 0; moveAndCollide(en.rect, en.pos, _wpPull, 1, g.room.solids); }
          wp_hit(g, en, dmg, cx);
        }
        g.particles.burst(cx, cy, [170, 170, 185], Math.round(10 * tune.v06_vfx), 300, 0.35, 3, 0);
      }
      if (S.t >= S.dur || p.dead) WP.spin = null;
    }
  });

  // ---- floor pickups (the dropped weapon) — F re-takes it
  on('interactable', g => {
    const p = g.player; if (!p || !WP.drops.length) return null;
    for (const d of WP.drops) if (d.room === g.room && Math.abs(p.rect.centerx - d.x) < 40 && Math.abs(p.rect.bottom - d.y) < 60) return d.it;
    return null;
  });

  // ---- drawing (world space, screen x = world x - cam)
  on('drawBack', (g, cam) => {
    for (const t of WP.tears) {
      const k = t.t / t.dur, a = k < 0.1 ? k / 0.1 : k > 0.85 ? (1 - k) / 0.15 : 1, x = t.x - cam, c = WEAPONS.hollowfang.color;
      circle(c, x, t.y, t.r, 1.5, 70 * a);
      circle([20, 8, 30], x, t.y, t.r * 0.95, 0, 40 * a);
      const sl = 26 + 4 * Math.sin(g.time * 9);
      ellipse([10, 0, 18], x - 5, t.y - sl, 10, sl * 2, 0, 230 * a);
      ellipse([190, 150, 230], x - 6, t.y - sl - 2, 12, sl * 2 + 4, 1.5, 200 * a);
      glowAdd(x, t.y, 70, c, 0.35 * a);
    }
  });
  on('drawFront', (g, cam) => {
    for (const d of WP.drops) {
      if (d.room !== g.room) continue;
      const c = WEAPONS[d.id].color, x = d.x - cam, y = d.y - 10 + Math.sin(d.t * 3) * 3;
      glowAdd(x, y, 26, c, 0.45);
      line(c, [x - 14, y + 6], [x + 14, y - 6], 4, 255, 'round');
      line([245, 240, 230], [x - 14, y + 6], [x + 14, y - 6], 1.5, 220, 'round');
      line([90, 70, 60], [x - 10, y + 1], [x - 6, y + 9], 3, 255);
    }
    const w = g.weapon, p = g.player;
    if (!w || !p) return;
    const def = WEAPONS[w.id], c = def.color, px = p.rect.centerx - cam, py = p.rect.centery;
    // blade glint: brightens with the resource, pulses when the charge is ready
    if (!p.dead) {
      const ready = weaponReady(g), fill = Math.min(1, w.res / Math.max(1, def.res.max));
      const bx = px + p.facing * (p.action === 'attack' ? 26 : 12), by = py - 2;
      glowAdd(bx, by, 14 + 8 * fill, c, (0.25 + 0.35 * fill) * (ready ? 0.75 + 0.25 * Math.sin(g.time * 12) : 1));
      if (p.chargeArmed && ready) circle(c, px, py, 30 + 3 * Math.sin(g.time * 16), 2, 200);
      if (w.id === 'crook') for (let i = 0; i < w.res; i++) { const a = g.time * 2 + i * Math.PI * 2 / Math.max(1, w.res); circle(c, px + Math.cos(a) * 26, py - 10 + Math.sin(a) * 10, 2.5, 0, 220); }
      if (w.id === 'stormrib' && w.res >= wp_srMax(g) && vrand() < 0.3 * tune.v06_vfx) g.particles.burst(bx, by, [210, 230, 255], 1, 90, 0.18, 2, 0);
    }
    for (const rg of WP.rings) {
      const x = rg.x - cam, cc = WEAPONS.afterknell.color;
      if (rg.t < 0) continue;
      if (!rg.done) { const k = Math.min(1, rg.t / rg.dur); circle(cc, x, rg.y, tune.wp_ak_r * (1 - 0.6 * k), 2, 120 + 120 * k); }
      else { const k = (rg.t - rg.dur) / 0.18; circle([255, 225, 160], x, rg.y, tune.wp_ak_r * (0.6 + 0.9 * k), 3 * (1 - k) + 1, 255 * (1 - k)); }
    }
    for (const b of WP.bolts) {
      const k = 1 - b.t / b.dur;
      for (let i = 1; i < b.pts.length; i++) {
        const a = b.pts[i - 1], q = b.pts[i];
        line([120, 160, 255], [a[0] - cam, a[1]], [q[0] - cam, q[1]], 6 * k + 1, 140 * k);
        line([240, 248, 255], [a[0] - cam, a[1]], [q[0] - cam, q[1]], 2, 255 * k);
      }
      glowAdd(b.x - cam, b.y - 10, tune.wp_sr_r, [170, 200, 255], 0.8 * k);
    }
    const S = WP.spin;
    if (S) {
      const k = S.t / S.dur, a0 = g.time * 18 * p.facing;
      arc([200, 200, 215], px - tune.wp_cr_r, py - tune.wp_cr_r, tune.wp_cr_r * 2, tune.wp_cr_r * 2, a0, a0 + 2.2, 5, 200 * (1 - k * 0.5));
      circle([150, 150, 165], px, py, tune.wp_cr_r, 1, 90 * (1 - k));
    }
    if (WP.lunge) glowAdd(px, py, 40, WEAPONS.stormrib.color, 0.6);
  });
}
