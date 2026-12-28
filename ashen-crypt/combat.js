// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-11-18
'use strict';
// Combat depth: the Ember Gauge (aggression fuels the skull's empowerment), perfect dodges with slow-motion,
// Bone Charms (3 passive slots per run, CHARMS registry, grantCharm), charm reliquaries in
// cleared rooms, and the final-kill freeze. Everything plugs in through the game.js hooks.
// Shared names: grantCharm, CHARMS, addEmber, g.ember, g.charms.

// ---------------------------------------------------------------- data
const CB_SLOTS = 3;
const CB_RARITY = {
  common: { w: 6, col: [176, 164, 140] },
  uncommon: { w: 3, col: [150, 110, 230] },
  rare: { w: 1, col: [240, 200, 90] },
};
const CB_WAX = [226, 212, 178], CB_FLAME = [255, 190, 90], CB_ASH = [170, 160, 190];

// ---------------------------------------------------------------- state helpers
function cb_state(g) {
  if (!g.cb) g.cb = { slowT: 0, slowScale: 1, flashT: 0, denyT: 0, readyPulse: 0, wasReady: false, perfectDone: true,
    veilUsed: false, rings: [], trails: [], curTrail: null, prevEcho: null, prevRoom: null, newSlotT: 0, newSlot: -1,
    // behaviour charms: action counter (actionStart), per-action "already fired" marks, live effects
    actId: 0, finAct: -1, pogoAct: -1, kilnAct: -1, pogoN: 0, toothArmed: false, stepEcho: null, ghosts: [], waves: [],
    bolts: [], unhurtT: 0, glassFull: false, hollowCd: 0, marrowCd: 0, lastSkull: null, lastSkulls: '', fx: {} };
  return g.cb;
}
/** Effect counters (g.cb.fx) — what checks read to see that a charm fired. */
function cb_fx(g, k) { const f = cb_state(g).fx; f[k] = (f[k] || 0) + 1; }
function cb_has(g, id) { return !!(g && g.charms && g.charms.includes(id)); }
/** A charm's tuning value: CHARMS[id].v maps a short name to its CONFIG key. */
function cb_val(id, k) { const key = CHARMS[id] && CHARMS[id].v ? CHARMS[id].v[k] : null; return key && CONFIG[key] ? tune[key] : 0; }

/** Add n Ember to the gauge (clamped 0..100). Returns the new value. */
function addEmber(g, n) {
  if (!g) return 0;
  if (n > 0 && g.em) n *= tune.em_gain; // slower while empowered, so it cannot run forever
  g.ember = Math.max(0, Math.min(100, (g.ember || 0) + n));
  return g.ember;
}
/** Ember cost of player p's empowerment (empower.js). Specials are free since v0.8. */
function cb_cost(p) {
  const c = tune.em_cost - (p && cb_has(p.game, 'pyre_eye') ? cb_val('pyre_eye', 'cost') : 0);
  return Math.max(0, pipe('empowerCost', c, p));
}
/** Slow-motion: scale for `real` seconds of real time (the stronger slow wins). */
function cb_slow(g, scale, real) {
  const c = cb_state(g);
  if (c.slowT <= 0 || scale < c.slowScale) c.slowScale = scale;
  c.slowT = Math.max(c.slowT, real);
}
function cb_ring(g, x, y, col, r0, r1, dur, lw = 3) { cb_state(g).rings.push({ x, y, col, r0, r1, dur, t: 0, lw }); }

/** Damage an enemy from a charm effect (no damage pipes, no Ember); Game.damageEnemy does the
 *  feedback and the kill bookkeeping. */
function cb_dealDamage(g, en, dmg, fromX) {
  if (!en || !en.alive || typeof en.takeHit !== 'function') return false;
  g.particles.burst(en.rect.centerx, en.rect.bottom - 10, PAL.EMBER, 5, 140, 0.4, 2);
  return g.damageEnemy(en, dmg, fromX, 'charm', { color: PAL.EMBER });
}
/** Nearest live enemy to (x, y) within range px, skipping `skip`; null when none. */
function cb_nearest(g, x, y, range, skip) {
  let best = null, bd = range * range;
  for (const e of g.enemies) {
    if (!e || !e.alive || e === skip || !e.rect) continue;
    const dx = e.rect.centerx - x, dy = e.rect.centery - y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
/** Marrow Chain: a hit on `en` worth `dmg` arcs to the nearest other enemy while the Ember gauge is full.
 *  Called from melee / special hits (playerHitEnemy) and from Grave Candle's wave (synergy). */
function cb_marrowArc(g, en, dmg) {
  const c = cb_state(g);
  if (!cb_has(g, 'marrow_knot') || (g.ember || 0) < tune.cb_marrow_full || c.marrowCd > 0 || !en || !en.rect) return false;
  const to = cb_nearest(g, en.rect.centerx, en.rect.centery, tune.cb_marrow_range, en);
  if (!to) return false;
  c.marrowCd = tune.cb_marrow_cd;
  const x1 = en.rect.centerx, y1 = en.rect.centery, x2 = to.rect.centerx, y2 = to.rect.centery, pts = [[x1, y1]];
  for (let i = 1; i < 7; i++) { const k = i / 7; pts.push([x1 + (x2 - x1) * k + vuniform(-8, 8), y1 + (y2 - y1) * k + vuniform(-16, 16)]); }
  pts.push([x2, y2]);
  c.bolts.push({ pts, t: 0, dur: 0.2 }); cb_fx(g, 'marrow');
  g.particles.burst(x2, y2, [190, 220, 255], 10, 220, 0.35, 2, 0);
  g.sfx('resonance');
  return cb_dealDamage(g, to, Math.max(1, dmg * tune.cb_marrow_frac), x1);
}
/** Glass Rhythm crit chance now (0 without the charm). */
function cb_glassChance(g) {
  if (!cb_has(g, 'glass_rhythm')) return 0;
  const c = cb_state(g), k = (c.unhurtT - tune.cb_glass_delay) / Math.max(0.01, tune.cb_glass_ramp);
  return Math.max(0, Math.min(1, k)) * tune.cb_glass_max;
}

// ---------------------------------------------------------------- charm icons (drawn in a ~20 px box, centre 0,0)
function cb_bone(x1, y1, x2, y2, c = PAL.BONE) {
  line(c, [x1, y1], [x2, y2], 3, undefined, 'round');
  const a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a) * 1.8, ny = Math.cos(a) * 1.8;
  for (const [x, y] of [[x1, y1], [x2, y2]]) { circle(c, x + nx, y + ny, 2.1); circle(c, x - nx, y - ny, 2.1); }
}
function cb_flame(x, y, h, t, seed = 0) {
  const w = h * 0.45, sway = Math.sin(t * 9 + seed) * h * 0.12;
  poly(PAL.EMBER, [[x - w, y], [x + sway, y - h], [x + w, y]]);
  poly(CB_FLAME, [[x - w * 0.5, y], [x + sway * 0.6, y - h * 0.6], [x + w * 0.5, y]]);
}
const CB_ICONS = {
  ember_tooth(t) {
    poly(PAL.BONE, [[-6, -8], [6, -8], [5, -3], [1.5, 9], [-1.5, 9], [-5, -3]]);
    poly(PAL.BONE_DARK, [[-6, -8], [6, -8], [5, -6], [-5, -6]]);
    line(PAL.UI_BG, [0, -8], [0, -4], 1.5);
    glowAdd(0, 7, 10, PAL.EMBER, 0.6 + 0.2 * Math.sin(t * 6));
    poly(PAL.EMBER, [[-1.5, 4], [1.5, 4], [0.8, 8.5], [-0.8, 8.5]]);
  },
  hollow_rib(t) {
    rect(PAL.BONE_DARK, -9, -9, 3, 18, 0, 1);
    for (let k = 0; k < 3; k++) {
      const y0 = -6 + k * 5;
      lines(PAL.BONE, false, [[-7, y0], [-2, y0 - 3], [4, y0 - 1.5], [8, y0 + 3]], 2.4);
    }
    circle(PAL.UI_BG, 1.5, 0, 2.2);
  },
  ashen_spur(t) {
    cb_bone(-9, 2, -2, 2, PAL.BONE_DARK);
    const pts = [];
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + t * 2, r = i % 2 ? 3 : 7.5; pts.push([3 + Math.cos(a) * r, 1 + Math.sin(a) * r]); }
    glowAdd(3, 1, 12, PAL.EMBER, 0.5);
    poly(PAL.EMBER, pts); poly(CB_FLAME, pts.map(([x, y]) => [3 + (x - 3) * 0.5, 1 + (y - 1) * 0.5]));
    circle(PAL.UI_BG, 3, 1, 1.6);
  },
  kiln_heart(t) {
    const pts = [];
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2, s = Math.sin(a);
      pts.push([16 * s * s * s * 0.52, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.52 - 1]);
    }
    poly([140, 58, 50], pts); lines([90, 40, 40], true, pts, 1.2);
    glowAdd(0, 1, 10, PAL.EMBER, 0.6 + 0.3 * Math.sin(t * 5));
    rect([60, 30, 30], -4, -1, 8, 5, 0, 1); rect(CB_FLAME, -3, 0, 6, 3);
    for (const x of [-1.5, 0.5, 2.5]) line([60, 30, 30], [x, 0], [x, 3], 1);
  },
  mourners_veil(t) {
    const sw = Math.sin(t * 2) * 0.8;
    poly([118, 108, 138], [[0, -9], [6, -5], [8 + sw, 8], [4, 6], [0, 9 + sw], [-4, 6], [-8 - sw, 8], [-6, -5]], 0, 220);
    ellipse(PAL.BLACK, -4, -6, 8, 9, 0, 230);
    circle(PAL.EYE_WARN, -1.6, -2, 1); circle(PAL.EYE_WARN, 1.6, -2, 1);
    line([160, 150, 180], [-6, -5], [-7.5, 7], 1, 150);
  },
  choir_tooth(t) {
    poly(PAL.BONE, [[-7, -7], [3, -7], [3, 1], [1.5, 8], [-0.5, 2], [-3.5, 2], [-5.5, 8], [-7, 1]]);
    line(PAL.BONE_DARK, [-2, -7], [-2, -3], 1.2);
    for (let i = 0; i < 3; i++) {
      const ph = (t * 1.5 + i / 3) % 1;
      const rr = 3 + 5 * ph;
      arc(PAL.GOLD, 2 - rr, -2 - rr, 2 * rr, 2 * rr, -0.7, 0.7, 1.4, 255 * (1 - ph));
    }
  },
  gravebound(t) {
    // a femur diving point-down, chevrons stacking above it (pogo bounces)
    cb_bone(0, -2, 0, 9, PAL.BONE);
    for (let i = 0; i < 3; i++) {
      const ph = (t * 1.6 + i / 3) % 1, y = -9 + i * 3.2;
      lines(i === 2 ? PAL.EMBER : PAL.BONE_DARK, false, [[-5, y], [0, y + 3], [5, y]], 1.8, 255 * (0.5 + 0.5 * (1 - ph)));
    }
    glowAdd(0, 9, 8, PAL.EMBER, 0.4 + 0.2 * Math.sin(t * 7));
  },
  echo_step(t) {
    // the wearer and a trailing ash afterimage
    const off = 3 + Math.sin(t * 3) * 1.5;
    for (const [dx, col, a] of [[-off, CB_ASH, 150], [off * 0.3, [220, 212, 236], 240]]) {
      circle(col, dx, -5, 3, 0, a);
      poly(col, [[dx - 3.5, -1.5], [dx + 3.5, -1.5], [dx + 2.5, 6], [dx + 4, 9], [dx - 4, 9], [dx - 2.5, 6]], 0, a);
    }
    lines(PAL.GOLD, false, [[-9, 4], [-6, 2], [-3, 4]], 1, 200);
  },
  glass_rhythm(t) {
    // a cracked glass shard with a travelling gleam
    const pts = [[-2, -10], [6, -3], [3, 10], [-6, 6], [-7, -3]];
    poly([170, 200, 220], pts, 0, 150); lines([225, 240, 250], true, pts, 1.2);
    lines([90, 110, 130], false, [[-1, -6], [1, -1], [-2, 3], [0, 8]], 1);
    const g = ((t * 0.8) % 1.4) - 0.2;
    if (g > 0 && g < 1) line(PAL.WHITE, [-6 + g * 12, -8], [-9 + g * 12, 8], 1.6, 220 * Math.sin(g * Math.PI));
    glowAdd(0, 0, 9, [200, 230, 255], 0.3);
  },
  brittle_crown(t) {
    const pts = [[-8, 6], [-8, -3], [-5, 1], [-3, -7], [0, 0], [3, -7], [5, 1], [8, -3], [8, 6]];
    poly(PAL.BONE, pts); lines(PAL.BONE_DARK, true, pts, 1);
    rect(PAL.BONE_DARK, -8, 3, 16, 3);
    lines(PAL.UI_BG, false, [[1, -4], [-1, -1], [1.5, 1], [-0.5, 5]], 1.2);
    circle(PAL.BLOOD, -5, 4.5, 1.1); circle(PAL.BLOOD, 5, 4.5, 1.1);
  },
  echo_sigil(t) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    circle(CB_ASH, 0, 0, 8.5, 1.5, 160 + 80 * pulse);
    const tri = [0, 1, 2].map(i => { const a = -Math.PI / 2 + i * 2.094 + t * 0.6; return [Math.cos(a) * 7, Math.sin(a) * 7]; });
    lines(CB_ASH, true, tri, 1, 200);
    circle([200, 190, 220], 0, -2.5, 2.2, 0, 210); poly([200, 190, 220], [[-2.5, 0], [2.5, 0], [1.5, 5], [-1.5, 5]], 0, 180);
    for (const [x, y] of tri) circle(PAL.GOLD, x, y, 1.1);
  },
  pyre_eye(t) {
    for (let i = -1; i <= 1; i++) cb_flame(i * 4, -4.5 + Math.abs(i), 4.5, t, i);
    const lid = [[-9, 1], [-4, -4], [4, -4], [9, 1], [4, 6], [-4, 6]];
    poly(PAL.BONE, lid); lines(PAL.BONE_DARK, true, lid, 1);
    glowAdd(0, 1, 9, PAL.EMBER, 0.5);
    circle(PAL.EMBER, 0, 1, 3.6); circle(CB_FLAME, 0, 1, 2);
    rect(PAL.UI_BG, -0.7, -1.8, 1.4, 5.6);
  },
  marrow_knot(t) {
    cb_bone(-7, -7, 7, 7); cb_bone(7, -7, -7, 7);
    circle([150, 50, 60], 0, 0, 3.2); circle([200, 80, 80], -0.8, -0.8, 1.2);
    line(PAL.BONE_DARK, [-3, -1], [3, 1], 1);
    // the arc: a jagged spark jumping off the knot
    const f = Math.sin(t * 11) > 0 ? 1 : -1;
    lines([190, 220, 255], false, [[2, -2], [5, -6 * f], [7, -3 * f], [10, -8 * f]], 1.3, 230);
    glowAdd(6, -4, 7, [170, 200, 255], 0.5);
  },
  grave_candle(t) {
    circle(PAL.BONE, 0, 4, 6); rect(PAL.BONE, -3.5, 6.5, 7, 3.5, 0, 1);
    circle(PAL.UI_BG, -2.2, 4, 1.6); circle(PAL.UI_BG, 2.2, 4, 1.6);
    line(PAL.UI_BG, [-1, 9.5], [-1, 7.5], 1); line(PAL.UI_BG, [1, 9.5], [1, 7.5], 1);
    rect(CB_WAX, -1.8, -5, 3.6, 5.5); rect(CB_WAX, -3, -1, 1.6, 2.5, 0, 1);
    glowAdd(0, -7, 9, PAL.EMBER, 0.55); cb_flame(0, -5, 5, t, 2);
  },
};
/** Draw charm def's icon centred at x,y; s = scale (1 = ~20 px). */
function cb_drawIcon(def, x, y, s = 1, t = 0, alpha = 1) {
  if (!def || !CB_ICONS[def.id]) return;
  G.save(); G.translate(x, y); G.scale(s, s); if (alpha < 1) G.globalAlpha *= alpha;
  try { CB_ICONS[def.id](t); } finally { G.restore(); }
}

// ---------------------------------------------------------------- the charms
// Charm tuning: every number a charm uses is a CONFIG key (cb_*), read live through tune.
Object.assign(CONFIG, {
  cb_tooth_ember: { value: 10, min: 0, max: 50, step: 1 },          // Ember Tooth: extra Ember per perfect dodge
  cb_tooth_mult: { value: 2, min: 1, max: 4, step: 0.1 },            // Ember Tooth: damage multiplier of the next hit after a perfect dodge
  cb_hollow_cd: { value: 2.5, min: 0, max: 10, step: 0.1 },          // Hollow Swap: s between two swap strikes
  cb_spur_life: { value: 1.4, min: 0.2, max: 5, step: 0.1 },         // Ashen Spur: s a trail burns
  cb_spur_perfect_mult: { value: 2, min: 1, max: 4, step: 0.1 },     // Ashen Spur: trail damage x this when the dodge was perfect
  cb_kiln_heal: { value: 0.75, min: 0.1, max: 1, step: 0.05 },       // Kiln Heart: flask heal multiplier
  cb_kiln_dmg: { value: 30, min: 0, max: 150, step: 1 },             // Kiln Heart: ember burst damage when a flask heals
  cb_kiln_radius: { value: 150, min: 40, max: 400, step: 5 },        // Kiln Heart: burst radius, px
  cb_choir_mult: { value: 0.5, min: 0, max: 2, step: 0.05 },         // Choir Tooth: added resonance multiplier
  cb_brittle_dmg: { value: 0.3, min: 0, max: 1, step: 0.05 },        // Brittle Crown: + damage dealt
  cb_brittle_taken: { value: 0.3, min: 0, max: 1, step: 0.05 },      // Brittle Crown: + damage taken
  cb_sigil_mult: { value: 1.5, min: 0, max: 5, step: 0.1 },          // Echo Sigil: the allied echo's strike x this (on top of echo_damage_mult)
  cb_pyre_cost: { value: 10, min: 0, max: 50, step: 1 },             // Pyre Eye: Ember off each empowerment's cost
  cb_marrow_full: { value: 100, min: 10, max: 100, step: 5 },        // Marrow Chain: Ember needed for hits to arc
  cb_marrow_frac: { value: 0.5, min: 0, max: 2, step: 0.05 },        // Marrow Chain: arc damage, fraction of the hit
  cb_marrow_range: { value: 280, min: 50, max: 700, step: 10 },      // Marrow Chain: px to the second enemy
  cb_marrow_cd: { value: 0.12, min: 0, max: 1, step: 0.01 },         // Marrow Chain: s between two arcs (burn ticks never machine-gun)
  cb_candle_dmg: { value: 18, min: 0, max: 100, step: 1 },           // Grave Candle: fire wave damage (x player damage multiplier)
  cb_candle_speed: { value: 520, min: 100, max: 1500, step: 10 },    // Grave Candle: wave speed, px/s
  cb_candle_range: { value: 360, min: 60, max: 1000, step: 10 },     // Grave Candle: wave travel, px
  cb_pogo_step: { value: 0.25, min: 0, max: 1, step: 0.05 },         // Gravebound: + damage per pogo bounce without landing
  cb_pogo_max: { value: 4, min: 1, max: 10, step: 1 },               // Gravebound: stacks cap
  cb_echostep_delay: { value: 0.18, min: 0, max: 1, step: 0.01 },    // Echo Step: s after your swing the echo repeats it
  cb_echostep_mult: { value: 0.8, min: 0, max: 3, step: 0.05 },      // Echo Step: echo strike damage, x the skull's
  cb_echostep_life: { value: 4, min: 0.5, max: 15, step: 0.5 },      // Echo Step: s the echo waits for your attack
  cb_glass_delay: { value: 3, min: 0, max: 15, step: 0.5 },          // Glass Rhythm: s unhurt before crits start to build
  cb_glass_ramp: { value: 6, min: 0.5, max: 30, step: 0.5 },         // Glass Rhythm: s from the delay to the full crit chance
  cb_glass_max: { value: 0.35, min: 0, max: 1, step: 0.05 },         // Glass Rhythm: crit chance cap
  cb_glass_mult: { value: 1.75, min: 1, max: 4, step: 0.05 },        // Glass Rhythm: crit damage multiplier
});
/** Bone Charms registry: id -> { id, name, desc, rarity, v (k -> CONFIG key), draw(x, y, s, t), onGain?(g), onLose?(g) }.
 *  desc is a getter so the pause list shows the live tuned numbers. Most charms change a verb:
 *  the chain finisher, air slash / pogo, dodge / perfect dodge, flask, skull swap, Ember, Ash Echo. */
const CHARMS = {};
const cb_pct = k => Math.round(tune[k] * 100);
[
  ['ember_tooth', 'Ember Tooth', () => `Perfect dodge: next hit strikes ${tune.cb_tooth_mult}x.`, 'common', { ember: 'cb_tooth_ember', mult: 'cb_tooth_mult' }],
  ['hollow_rib', 'Hollow Swap', () => 'Swapping skulls strikes at once.', 'uncommon', { cd: 'cb_hollow_cd' }],
  ['ashen_spur', 'Ashen Spur', () => 'Dodges leave a trail of burning ash.', 'uncommon', { dmg: 'cb_spur_dmg' }],
  ['kiln_heart', 'Kiln Heart', () => `Flasks erupt in fire, heal ${100 - cb_pct('cb_kiln_heal')}% less.`, 'common', { heal: 'cb_kiln_heal', dmg: 'cb_kiln_dmg' }],
  ['mourners_veil', "Mourner's Veil", () => 'First hit in each room is blocked.', 'uncommon', {}],
  ['choir_tooth', 'Choir Tooth', () => `Resonant strikes hit +${tune.cb_choir_mult}x harder.`, 'common', { mult: 'cb_choir_mult' }],
  ['grave_candle', 'Grave Candle', () => 'Chain finisher sends a fire wave.', 'common', { dmg: 'cb_candle_dmg' }],
  ['gravebound', 'Gravebound', () => `Pogo chains: +${cb_pct('cb_pogo_step')}% damage per bounce.`, 'uncommon', { step: 'cb_pogo_step' }],
  ['echo_step', 'Echo Step', () => 'Perfect dodge: an echo repeats you.', 'uncommon', { mult: 'cb_echostep_mult' }],
  ['marrow_knot', 'Marrow Chain', () => 'Hits at full Ember arc to a 2nd foe.', 'uncommon', { frac: 'cb_marrow_frac' }],
  ['glass_rhythm', 'Glass Rhythm', () => 'Stay unhurt to build crit chance.', 'uncommon', { max: 'cb_glass_max' }],
  ['echo_sigil', 'Echo Sigil', () => 'Your Ash Echo fights at your side.', 'rare', { mult: 'cb_sigil_mult' }],
  ['pyre_eye', 'Pyre Eye', () => `Ember never fades; empowerment -${tune.cb_pyre_cost}.`, 'rare', { cost: 'cb_pyre_cost' }],
  ['brittle_crown', 'Brittle Crown', () => `+${cb_pct('cb_brittle_dmg')}% damage dealt and taken.`, 'rare', { dmg: 'cb_brittle_dmg', taken: 'cb_brittle_taken' }],
].forEach(([id, name, desc, rarity, v]) => {
  CHARMS[id] = { id, name, get desc() { return desc(); }, rarity, v, draw: (x, y, s = 1, t = 0) => cb_drawIcon(CHARMS[id], x, y, s, t) };
});

/** Give a Bone Charm (id, or a weighted random one not owned). Full slots: it goes into the bag; full bag: the oldest falls to the floor.
 *  Returns the def, or null when nothing could be given. */
function grantCharm(g, id) {
  if (!g) return null;
  if (!g.charms) g.charms = [];
  let def = id && CHARMS[id] && !g.charms.includes(id) ? CHARMS[id] : null;
  if (!def) {
    const pool = Object.keys(CHARMS).filter(k => !g.charms.includes(k) && !bag_has(g, 'charm', k));
    if (!pool.length) return null;
    def = CHARMS[rngWeighted(pool, pool.map(k => (CB_RARITY[CHARMS[k].rarity] || CB_RARITY.common).w))];
  }
  const c = cb_state(g), p = g.player;
  let lost = null;
  if (g.charms.length >= CB_SLOTS && bag_add(g, { t: 'charm', id: def.id })) { g.toast(`${def.name} goes into the bag`); g.sfx('charm'); return def; }
  if (g.charms.length >= CB_SLOTS) { lost = CHARMS[g.charms.shift()]; if (lost && lost.onLose) lost.onLose(g); if (lost) bag_drop(g, { t: 'charm', id: lost.id }); }
  g.charms.push(def.id);
  if (def.onGain) def.onGain(g);
  c.newSlot = g.charms.length - 1; c.newSlotT = 1.6;
  g.toast(`${def.name} — ${def.desc}`);
  if (p) {
    if (lost) g.floaters.add(`${lost.name} falls`, p.rect.centerx, p.rect.top - 40, PAL.MUTED, 1.6);
    g.particles.burst(p.rect.centerx, p.rect.centery, (CB_RARITY[def.rarity] || CB_RARITY.common).col, 22, 200, 0.7, 3);
  }
  g.sfx('charm');
  return def;
}

// ---------------------------------------------------------------- perfect dodge
/** True when an enemy attack or projectile would hit the player this frame. */
function cb_threatened(g) {
  const p = g.player, pr = p.rect;
  for (const en of g.enemies) {
    if (!en || !en.alive) continue;
    try {
      if (typeof en.attackHitbox === 'function' && !en.hit_player) {
        let hb = en.attackHitbox(); if (Array.isArray(hb)) hb = hb[0];
        if (hb && hb.colliderect && hb.colliderect(pr)) return true;
      }
      if (en.state === 'dive' && !en.hit_player && en.rect.inflate(6, 6).colliderect(pr)) return true;
      if (en.state === 'breath' && typeof en.breathBox === 'function' && en.breathBox().colliderect(pr)) return true;
      if (en.state === 'slam' && en.state_t < 0.05 && en.rect.inflate(30, 0).colliderect(pr)) return true; // the slam lands on its first frame
    } catch (e) { /* a foreign enemy without these shapes */ }
  }
  for (const q of g.projectiles) {
    // only a live, damaging, enemy-owned hazard counts: never the player's own fire / shards / pillars,
    // smoke, death effects, a hazard that already struck, or one still in its telegraph
    if (!q || !q.alive || q.friendly || q.harmless || q.done || q.hit === true) continue;
    if (!(typeof q.dmg === 'number' && q.dmg > 0)) continue;
    let r = null;
    try {
      if (q instanceof SlagDrop) { if (q.t >= 0.8 && q.t <= 1.1) r = new R(q.x - 26, 0, 52, q.floor_y); }
      else if (q.TELE !== undefined && q.t !== undefined) { if (q.t >= q.TELE && q.t < q.TELE + (q.ACTIVE || 0.3)) r = q.rect; }
      else if (q.tele !== undefined && q.t !== undefined && q.t < q.tele) r = null;
      else if (q.delay !== undefined && q.t !== undefined && q.t < q.delay) r = null;
      else if (q.t !== undefined && q.t < 0) r = null; // scheduled, not yet there
      else r = q.rect;
    } catch (e) { r = null; }
    if (r && r.colliderect && r.colliderect(pr)) return true;
  }
  const ec = g.echo;
  if (ec && !cb_has(g, 'echo_sigil') && typeof ec.attackHitbox === 'function' && ec.hitPlayerCycle !== ec.cycle) {
    const h = ec.attackHitbox();
    if (h && h[0].colliderect(pr)) return true;
  }
  return false;
}
function cb_perfect(g) {
  const c = cb_state(g), p = g.player;
  if (c.perfectDone) return;
  c.perfectDone = true;
  let n = tune.cb_ember_perfect;
  if (cb_has(g, 'ember_tooth')) n += cb_val('ember_tooth', 'ember');
  addEmber(g, n);
  p.iframes = Math.max(p.iframes, 0.12);
  cb_slow(g, tune.cb_perfect_slow_scale, tune.cb_perfect_slow_time);
  // Ember Tooth: the next hit strikes harder
  if (cb_has(g, 'ember_tooth')) c.toothArmed = true;
  // Ashen Spur: a perfect dodge's trail burns gold and hotter
  if (c.curTrail && cb_has(g, 'ashen_spur')) c.curTrail.hot = true;
  // Echo Step: an ash echo stays where the dodge began and repeats the next attack
  if (cb_has(g, 'echo_step')) {
    const ox = c.dodgeFrom ? c.dodgeFrom[0] : p.rect.x, oy = c.dodgeFrom ? c.dodgeFrom[1] : p.rect.y;
    c.stepEcho = { x: ox, y: oy, facing: p.facing, key: p.skull.key, t: 0 };
    cb_ring(g, ox + 14, oy + 26, CB_ASH, 6, 40, 0.4, 2);
    g.particles.burst(ox + 14, oy + 26, CB_ASH, 14, 160, 0.6, 3, 0);
  }
  c.flashT = 0.14;
  const x = p.rect.centerx, y = p.rect.centery;
  cb_ring(g, x, y, [255, 244, 210], 8, 70, 0.32, 3);
  cb_ring(g, x, y, PAL.GOLD, 4, 46, 0.26, 2);
  g.particles.burst(x, y, [255, 236, 190], 14, 260, 0.45, 2, 0);
  g.floaters.add('PERFECT', x, p.rect.top - 22, PAL.GOLD, 0.9);
  g.sfx('perfect');
  emit('perfectDodge', g, p);
}

// ---------------------------------------------------------------- reliquary prop
function cb_drawReliquary(cx, fy, time, def, rise = 1) {
  const a = clamp01(rise), dy = (1 - easeOut(a)) * 18;
  G.save(); G.globalAlpha *= a;
  const by = fy + dy;
  ellipse(PAL.BLACK, cx - 24, by - 5, 48, 10, 0, 90);
  rect(PAL.STONE, cx - 19, by - 11, 38, 11, 0, 2); rect(PAL.STONE_LIGHT, cx - 20, by - 13, 40, 4, 0, 2);
  // femur pillars and a rib arch
  cb_bone(cx - 15, by - 14, cx - 15, by - 40, PAL.BONE_DARK); cb_bone(cx + 15, by - 14, cx + 15, by - 40, PAL.BONE_DARK);
  arc(PAL.BONE_DARK, cx - 16, by - 52, 32, 24, 0.1, Math.PI - 0.1, 3);
  arc(PAL.BONE, cx - 12, by - 49, 24, 18, 0.3, Math.PI - 0.3, 2);
  // little skull keystone
  circle(PAL.BONE, cx, by - 51, 5); rect(PAL.BONE, cx - 3, by - 49, 6, 4, 0, 1);
  circle(PAL.UI_BG, cx - 2, by - 51.5, 1.3); circle(PAL.UI_BG, cx + 2, by - 51.5, 1.3);
  // the floating charm
  const col = def ? (CB_RARITY[def.rarity] || CB_RARITY.common).col : PAL.EMBER;
  const fyc = by - 28 + Math.sin(time * 2.4) * 2.5;
  glowAdd(cx, fyc, 26, scaleCol(col, 0.8), 0.55 + 0.15 * Math.sin(time * 3));
  glowAdd(cx, by - 14, 16, PAL.EMBER, 0.35);
  if (def) cb_drawIcon(def, cx, fyc, 0.75, time);
  for (let i = 0; i < 3; i++) {
    const ph = (time * 0.7 + i / 3) % 1;
    circle(col, cx - 8 + i * 8 + Math.sin(time * 3 + i) * 2, by - 14 - ph * 30, 1.3, 0, 200 * (1 - ph));
  }
  G.restore();
}
function cb_makeReliquary(x, floorY, id) {
  const prop = {
    cbReliquary: true, charmId: id, active: true, t: 0,
    rect: new R(Math.trunc(x - 20), Math.trunc(floorY - 50), 40, 50),
    update(g, dt) { this.t += dt; },
    draw(cam, time) { if (this.active) cb_drawReliquary(this.rect.centerx - cam, floorY, time, CHARMS[this.charmId], this.t / 0.7); },
    interact: {
      prompt: () => { const d = CHARMS[prop.charmId]; return d ? `F  Take ${d.name}  (${d.desc})` : 'F  Take charm'; },
      use(g) {
        if (!prop.active) return;
        prop.active = false;
        grantCharm(g, prop.charmId);
        g.particles.burst(prop.rect.centerx, prop.rect.top + 20, PAL.BONE, 16, 180);
        if (g.room) g.room.props = g.room.props.filter(o => o !== prop);
      },
    },
  };
  return prop;
}

// ---------------------------------------------------------------- hooks: run / room lifecycle
on('runStart', g => {
  g.ember = 0; g.charms = []; g.cb = null; cb_state(g);
  try { // dev view for checks: ?cb_charms=id,id,id
    const want = typeof params !== 'undefined' && params.get('cb_charms');
    if (want) for (const id of want.split(',')) if (CHARMS[id]) { g.charms.push(id); if (g.charms.length >= CB_SLOTS) break; }
    const em = typeof params !== 'undefined' && params.get('cb_ember');
    if (em) g.ember = Math.max(0, Math.min(100, Number(em) || 0));
  } catch (e) { /* no params */ }
});
on('roomEnter', (g, room) => {
  const c = cb_state(g);
  c.veilUsed = false; c.rings = []; c.trails = []; c.curTrail = null; c.prevEcho = g.echo; c.prevRoom = room;
  c.ghosts = []; c.waves = []; c.bolts = []; c.stepEcho = null; c.pogoN = 0;
});

// ---------------------------------------------------------------- hooks: Ember sources and costs
on('playerHitEnemy', (g, en, dmg, died) => {
  addEmber(g, tune.cb_ember_hit);
  const pre = en._cbState || '', post = en.state || '';
  const broke = (pre.includes('windup') && (post === 'stagger' || post === 'broken')) || (post === 'broken' && pre !== 'broken');
  if (died) addEmber(g, tune.cb_ember_stagger);
  else if (broke) {
    addEmber(g, tune.cb_ember_stagger);
    g.floaters.add('BROKEN', en.rect.centerx, en.rect.top - 26, PAL.EMBER, 0.8);
  }
  en._cbState = post;
  cb_marrowArc(g, en, dmg); // Marrow Chain
});
on('specialCost', () => 0); // v0.8: specials cost neither Ember nor stamina, only their cooldown

// ---------------------------------------------------------------- hooks: charm effects
on('dmgMult', (v, p) => {
  const g = p && p.game; if (!g || !g.charms || !g.charms.length) return undefined;
  if (cb_has(g, 'brittle_crown')) v *= 1 + cb_val('brittle_crown', 'dmg');
  return v;
});
// Damage-shaping charms on the player's own hits (melee, special, projectiles; never charm damage).
on('playerDamage', (dmg, g, en) => {
  if (!g || !g.charms || !g.charms.length || !g.player) return undefined;
  const p = g.player, c = cb_state(g), r = en && en.rect;
  let v = dmg;
  if (cb_has(g, 'choir_tooth') && p.actionResonant && tune.resonance_mult > 0)
    v *= (tune.resonance_mult + cb_val('choir_tooth', 'mult')) / tune.resonance_mult;
  // Ember Tooth: the first hit after a perfect dodge
  if (c.toothArmed && cb_has(g, 'ember_tooth') && (p.action === 'attack' || p.action === 'special')) {
    c.toothArmed = false; v *= cb_val('ember_tooth', 'mult'); cb_fx(g, 'tooth');
    if (r) {
      g.floaters.add(`EMBER x${+cb_val('ember_tooth', 'mult').toFixed(1)}`, r.centerx, r.top - 34, PAL.EMBER, 0.9, { size: 18, pop: true });
      g.particles.star(r.centerx, r.centery, 34, 0.14, CB_FLAME);
      cb_ring(g, r.centerx, r.centery, PAL.EMBER, 6, 56, 0.3, 3);
    }
    g.sfx('resonance');
  }
  // Gravebound: air slashes after consecutive pogo bounces
  if (c.pogoN > 0 && cb_has(g, 'gravebound') && p.action === 'attack' && p.airAtk) v *= 1 + cb_val('gravebound', 'step') * c.pogoN;
  // Glass Rhythm: a crit roll (the only rng() here, and only while the charm is worn)
  const ch = cb_glassChance(g);
  if (ch > 0 && rng() < ch) {
    v *= tune.cb_glass_mult; cb_fx(g, 'crit');
    if (r) {
      g.floaters.add('CRIT', r.centerx + 18, r.top - 30, [210, 235, 255], 0.8, { size: 17, pop: true });
      g.particles.star(r.centerx, r.centery, 30, 0.12, [220, 240, 255]);
      g.particles.spray(r.centerx, r.centery, -Math.PI / 2, 1.4, 'spark', [200, 230, 255], 8, 520, 0.3, 2.2, 600);
    }
  }
  return v;
});
on('playerTakeDamage', (dmg, p) => (cb_has(p && p.game, 'brittle_crown') ? dmg * (1 + cb_val('brittle_crown', 'taken')) : undefined));
on('flaskHeal', (v, p) => (cb_has(p && p.game, 'kiln_heart') ? Math.round(v * cb_val('kiln_heart', 'heal')) : undefined));
on('playerHurt', p => {
  const g = p && p.game; if (!g || !g.cb) return;
  const c = g.cb;
  // Glass Rhythm shatters
  if (cb_has(g, 'glass_rhythm') && cb_glassChance(g) > 0) {
    g.floaters.add('SHATTERED', p.rect.centerx, p.rect.top - 30, [170, 200, 225], 0.9, { size: 15 });
    g.particles.spray(p.rect.centerx, p.rect.centery, -Math.PI / 2, 2.6, 'chip', [200, 230, 255], 10, 360, 0.6, 2, 1400, p.rect.bottom);
  }
  c.unhurtT = 0; c.glassFull = false;
});

on('playerHitIntercept', (p, dmg, fromX) => {
  const g = p.game; if (!g) return null;
  const c = cb_state(g);
  // Echo Sigil: the allied echo's blade passes through you
  if (g.echo && cb_has(g, 'echo_sigil') && fromX === g.echo.rect.centerx && g.echo.action === 'attack') { cb_fx(g, 'sigilSpare'); return true; }
  // a hit before the dodge's i-frames start still counts as a perfect dodge
  if (p.action === 'dodge' && p.actionT <= tune.cb_perfect_window && !c.perfectDone) { cb_perfect(g); return true; }
  if (cb_has(g, 'mourners_veil') && !c.veilUsed) {
    c.veilUsed = true; p.iframes = Math.max(p.iframes, 0.5);
    const x = p.rect.centerx, y = p.rect.centery;
    cb_ring(g, x, y, [190, 180, 215], 10, 48, 0.4, 3);
    g.particles.burst(x, y, [170, 160, 200], 18, 180, 0.6, 3, 0);
    g.floaters.add('VEILED', x, p.rect.top - 22, [200, 190, 225], 0.9);
    g.sfx('block'); g.hitstop = Math.max(g.hitstop, 0.05);
    return true;
  }
  return null;
});
on('actionStart', (p, name) => {
  const g = p.game; if (!g) return;
  const c = cb_state(g);
  c.actId++;
  if (name === 'dodge') {
    c.perfectDone = false; c.dodgeFrom = [p.rect.x, p.rect.y];
    if (cb_has(g, 'ashen_spur')) { c.curTrail = { pts: [], hit: new Set(), t: 0, life: tune.cb_spur_life, hot: false }; c.trails.push(c.curTrail); }
  } else if (name === 'attack' && c.stepEcho && cb_has(g, 'echo_step')) {
    // Echo Step: the waiting echo repeats this swing (and an armed Ember Tooth doubles it too: synergy)
    const e = c.stepEcho, s = SK(p.skull.key), ex = e.x + 14;
    const tgt = cb_nearest(g, ex, e.y + 26, 600, null);
    const facing = tgt ? (tgt.rect.centerx >= ex ? 1 : -1) : p.facing;
    const mult = tune.cb_echostep_mult * (c.toothArmed && cb_has(g, 'ember_tooth') ? cb_val('ember_tooth', 'mult') : 1);
    c.ghosts.push({ x: e.x, y: e.y, facing, key: s.key, t: 0, done: false, dmg: s.dmg * p.dmgMult * mult, tooth: mult > tune.cb_echostep_mult });
    c.stepEcho = null;
  }
});
/** Hollow Swap: the skull you swap to strikes at once (no stamina). With Choir Tooth the strike is always Resonant. */
function cb_hollowStrike(g) {
  const p = g.player, c = cb_state(g), s = p.skull;
  if (!(s.reach && s.reach[0] > 0)) return; // a skull without a blade (e.g. a caster) has nothing to swing
  if (cb_has(g, 'choir_tooth')) p.resonance = true; // synergy
  p.startSwing(0, !p.onGround);
  c.hollowCd = cb_val('hollow_rib', 'cd'); cb_fx(g, 'hollow');
  const x = p.rect.centerx, y = p.rect.centery;
  cb_ring(g, x, y, s.color, 8, 60, 0.3, 3); cb_ring(g, x + p.facing * 30, y, PAL.WHITE, 4, 34, 0.18, 2);
  g.particles.spray(x, y, p.facing > 0 ? 0 : Math.PI, 0.5, 'spark', s.color, 10, 600, 0.25, 2.4, 300);
  g.floaters.add('HOLLOW STRIKE', x, p.rect.top - 44, s.color, 0.8, { size: 14 });
  g.sfx('special');
}
/** Kiln Heart: the flask's heal erupts in an ember burst around the player. */
function cb_kilnBurst(g) {
  const p = g.player, x = p.rect.centerx, y = p.rect.centery, R2 = tune.cb_kiln_radius;
  cb_ring(g, x, y, PAL.EMBER, 10, R2, 0.4, 5); cb_ring(g, x, y, CB_FLAME, 6, R2 * 0.7, 0.3, 3);
  g.particles.burst(x, y, PAL.EMBER, 34, 380, 0.6, 3, 300);
  g.particles.line(x - R2 * 0.8, x + R2 * 0.8, p.rect.bottom, CB_FLAME, 24, 0.5);
  g.addTrauma(0.3); g.sfx('slam'); cb_fx(g, 'kiln');
  for (const en of g.enemies.slice()) {
    if (!en.alive || !en.rect) continue;
    const dx = en.rect.centerx - x, dy = en.rect.centery - y;
    if (dx * dx + dy * dy <= R2 * R2) cb_dealDamage(g, en, cb_val('kiln_heart', 'dmg') * p.dmgMult, x);
  }
}

// ---------------------------------------------------------------- hooks: time, per-step logic
on('timeScale', (dt, g) => {
  const c = g.cb; if (!c) return undefined;
  c.flashT = Math.max(0, c.flashT - dt); c.denyT = Math.max(0, c.denyT - dt);
  c.readyPulse = Math.max(0, c.readyPulse - dt); c.newSlotT = Math.max(0, c.newSlotT - dt);
  if (c.slowT > 0) { c.slowT -= dt; if (g.mode === 'play') return dt * c.slowScale; }
  return undefined;
});
on('update', (g, dt) => {
  const c = cb_state(g), p = g.player, r = g.room;
  if (g.ember === undefined) g.ember = 0;
  // perfect dodge: an attack overlapping the player in the first moments of the roll
  if (p && p.action === 'dodge' && p.actionT <= tune.cb_perfect_window && !c.perfectDone && cb_threatened(g)) cb_perfect(g);
  // Ember fades outside combat
  if (!g.enemies.some(e => e.alive) && !cb_has(g, 'pyre_eye')) g.ember = Math.max(0, g.ember - tune.cb_ember_decay * dt);
  const ready = p && g.ember >= cb_cost(p, p.skull);
  if (ready && !c.wasReady) { c.readyPulse = 0.6; if (g.ember > 0) g.sfx('ember_ready'); }
  c.wasReady = !!ready;
  for (const en of g.enemies) en._cbState = en.state;
  c.hollowCd = Math.max(0, c.hollowCd - dt); c.marrowCd = Math.max(0, c.marrowCd - dt);
  if (p && !p.dead) {
    // Hollow Swap: the held skull changed by a swap (same skulls, new index), not by a pedestal pickup
    const key = g.skulls[g.skullIdx], all = g.skulls.join(',');
    if (c.lastSkull !== null && key !== c.lastSkull && all === c.lastSkulls && cb_has(g, 'hollow_rib') && c.hollowCd <= 0 && p.action === null) cb_hollowStrike(g);
    c.lastSkull = key; c.lastSkulls = all;
    // Grave Candle: the chain finisher's swing releases a fire wave along the ground
    if (p.action === 'attack' && !p.airAtk && p.comboStep === 2 && c.finAct !== c.actId && cb_has(g, 'grave_candle')
      && p.actionT >= SK(p.actionSkull).active[0] * p.atkK) {
      c.finAct = c.actId;
      const x = p.rect.centerx + p.facing * 24;
      c.waves.push({ x, x0: x, y: p.rect.bottom, dir: p.facing, hit: new Set(), t: 0, dead: false });
      g.particles.spray(x, p.rect.bottom - 6, p.facing > 0 ? -0.3 : Math.PI + 0.3, 0.4, 'spark', PAL.EMBER, 12, 520, 0.35, 2.6, 500);
      g.sfx('slam'); g.addTrauma(0.15); cb_fx(g, 'wave');
    }
    // Gravebound: count pogo bounces without landing
    if (p.action === 'attack' && p.airAtk && p.pogoUsed && c.pogoAct !== c.actId) {
      c.pogoAct = c.actId;
      if (cb_has(g, 'gravebound')) {
        c.pogoN = Math.min(Math.round(tune.cb_pogo_max), c.pogoN + 1);
        const x = p.rect.centerx, y = p.rect.bottom, k = c.pogoN;
        g.floaters.add(`POGO x${k}  +${Math.round(k * cb_val('gravebound', 'step') * 100)}%`, x, p.rect.top - 30, k >= 3 ? PAL.GOLD : PAL.EMBER, 0.8, { size: 14 + k * 2 });
        cb_ring(g, x, y, k >= 3 ? PAL.GOLD : PAL.EMBER, 6, 30 + k * 10, 0.3, 2 + k);
        g.particles.spray(x, y, Math.PI / 2, 0.9, 'spark', PAL.EMBER, 4 + k * 2, 380, 0.3, 2, 300);
        if (k >= 2) g.sfx('resonance');
        cb_fx(g, 'pogo'); c.fx.pogoMax = Math.max(c.fx.pogoMax || 0, k);
      }
    } else if (p.onGround && c.pogoN > 0) c.pogoN = 0;
    // Kiln Heart: the flask's heal moment erupts
    if (p.action === 'heal' && p.healed && c.kilnAct !== c.actId) { c.kilnAct = c.actId; if (cb_has(g, 'kiln_heart')) cb_kilnBurst(g); }
    // Glass Rhythm: time unhurt
    c.unhurtT += dt;
    if (cb_has(g, 'glass_rhythm') && !c.glassFull && cb_glassChance(g) >= tune.cb_glass_max - 1e-6 && tune.cb_glass_max > 0) {
      c.glassFull = true;
      g.floaters.add('GLASS EDGE', p.rect.centerx, p.rect.top - 30, [210, 235, 255], 0.9, { size: 14 });
      cb_ring(g, p.rect.centerx, p.rect.centery, [210, 235, 255], 8, 44, 0.35, 2);
    }
  }
  // Echo Step: the waiting echo fades; the repeat strike lands after a beat
  if (c.stepEcho) { c.stepEcho.t += dt; if (c.stepEcho.t > tune.cb_echostep_life) c.stepEcho = null; }
  for (const gh of c.ghosts) {
    gh.t += dt;
    if (!gh.done && gh.t >= tune.cb_echostep_delay) {
      gh.done = true;
      const s = SK(gh.key), w = Math.max(s.reach[0], 50) * 1.2, h = Math.max(s.reach[1], 34) * 1.2;
      const box = new R(gh.facing > 0 ? gh.x + 28 : gh.x - w, gh.y + 26 - h / 2, w, h);
      for (const en of g.enemies.slice()) if (en.alive && en.rect && box.colliderect(hurtBox(en))) cb_dealDamage(g, en, gh.dmg, gh.x + 14);
      g.particles.spray(gh.x + 14 + gh.facing * 20, gh.y + 26, gh.facing > 0 ? 0 : Math.PI, 0.6, 'spark', gh.tooth ? PAL.EMBER : CB_ASH, 10, 560, 0.25, 2.4, 200);
      g.sfx('hit'); cb_fx(g, 'ghost');
    }
  }
  keepIf(c.ghosts, gh => gh.t < tune.cb_echostep_delay + 0.4);
  // Grave Candle waves
  for (const wv of c.waves) {
    wv.t += dt; wv.x += wv.dir * tune.cb_candle_speed * dt;
    if (Math.abs(wv.x - wv.x0) > tune.cb_candle_range || (r && (wv.x < 0 || wv.x > r.width))) { wv.dead = true; continue; }
    const box = new R(wv.x - 20, wv.y - 52, 40, 52);
    for (const en of g.enemies.slice()) {
      if (!en.alive || !en.rect || wv.hit.has(en) || !box.colliderect(hurtBox(en))) continue;
      wv.hit.add(en); cb_fx(g, 'waveHit');
      const d = cb_val('grave_candle', 'dmg') * (p ? p.dmgMult : 1);
      cb_dealDamage(g, en, d, wv.x - wv.dir * 10);
      cb_marrowArc(g, en, d); // synergy: Marrow Chain arcs from the wave too
    }
    if (vrand() < 0.7) g.particles.burst(wv.x, wv.y - 6, vrand() < 0.5 ? PAL.EMBER : CB_FLAME, 2, 160, 0.4, 2.5, -200);
  }
  keepIf(c.waves, wv => !wv.dead);
  for (const b of c.bolts) b.t += dt;
  keepIf(c.bolts, b => b.t < b.dur);
  // Echo Sigil: the Ash Echo is an ally — its swing cuts enemies once per loop
  const ec = g.echo;
  if (ec && cb_has(g, 'echo_sigil') && typeof ec.attackHitbox === 'function') {
    const h = ec.attackHitbox();
    if (h) for (const en of g.enemies.slice()) {
      if (!en.alive || !en.rect || en._cbSigil === ec.cycle || !h[0].colliderect(hurtBox(en))) continue;
      en._cbSigil = ec.cycle; cb_fx(g, 'sigil');
      cb_dealDamage(g, en, h[1] * cb_val('echo_sigil', 'mult') * (p ? p.dmgMult : 1), ec.rect.centerx);
      g.particles.spray(en.rect.centerx, en.rect.centery, -Math.PI / 2, 1.2, 'spark', CB_ASH, 8, 420, 0.3, 2, 400);
    }
  }
  // Ashen Spur trail
  if (c.curTrail && p) {
    if (p.action === 'dodge' && p.onGround) {
      const last = c.curTrail.pts[c.curTrail.pts.length - 1];
      if (!last || Math.abs(last[0] - p.rect.centerx) > 14) c.curTrail.pts.push([p.rect.centerx, p.rect.bottom, vrand() * 6]);
    } else if (p.action !== 'dodge') c.curTrail = null;
  }
  for (const tr of c.trails) {
    tr.t += dt;
    if (tr.t > tr.life) continue;
    for (const en of g.enemies) {
      if (!en.alive || tr.hit.has(en)) continue;
      const er = en.rect; let touch = false;
      if (er.w > 0 && er.h > 0) for (const q of tr.pts) { const x = q[0], y = q[1]; if (er.x < x + 10 && x - 10 < er.x + er.w && er.y < y && y - 16 < er.y + er.h) { touch = true; break; } } // = colliderect with a 20x16 box
      if (touch) {
        tr.hit.add(en); cb_fx(g, tr.hot ? 'spurHot' : 'spur'); cb_dealDamage(g, en, cb_val('ashen_spur', 'dmg') * (tr.hot ? tune.cb_spur_perfect_mult : 1) * (p ? p.dmgMult : 1), en.rect.centerx - 1);
      }
    }
  }
  keepIf(c.trails, tr => tr.t <= tr.life || tr === c.curTrail);
  // rings
  for (const rg of c.rings) rg.t += dt;
  keepIf(c.rings, rg => rg.t < rg.dur);
  c.prevEcho = g.echo; c.prevRoom = r;
  // charm reliquary: a cleared combat room may leave one at its centre
  if (r && r.kind === 'combat' && !r.cleared && !r._cbRolled && !g.enemies.some(e => e.alive)) {
    r._cbRolled = true;
    if (rng() < tune.cb_charm_drop_chance) {
      const pool = Object.keys(CHARMS).filter(k => !(g.charms || []).includes(k) && !bag_has(g, 'charm', k));
      if (pool.length) {
        const id = rngWeighted(pool, pool.map(k => (CB_RARITY[CHARMS[k].rarity] || CB_RARITY.common).w));
        const x = Math.floor(bag_spot(r, r.width / 2)); // clear of doors and hatches
        r.props.push(cb_makeReliquary(x, r.floor_y, id));
        g.particles.burst(x, r.floor_y - 20, PAL.BONE_DARK, 20, 220);
        g.floaters.add('A reliquary rises', x, r.floor_y - 70, PAL.BONE, 1.6);
      }
    }
  }
});

// ---------------------------------------------------------------- drawing: world
/** An ash-tinted copy of the player figure (Echo Step's echo). */
function cb_drawGhost(x, y, facing, key, cam, action, at, alpha) {
  const s = SK(key);
  G.save(); G.globalAlpha *= alpha;
  try { drawPlayer(new R(x - cam, y, 28, 52), facing, s.key, CB_ASH, action, at, s.atk_time, s.special, s.reach, false); } finally { G.restore(); }
}
on('drawBack', (g, cam) => {
  const c = g.cb; if (!c) return;
  for (const tr of c.trails) {
    const k = 1 - tr.t / tr.life; if (k <= 0) continue;
    for (const [x, y, s] of tr.pts) {
      const sx = x - cam; if (sx < -30 || sx > 990) continue;
      glowAdd(sx, y - 4, 16, tr.hot ? PAL.GOLD : PAL.EMBER, 0.45 * k);
      cb_flame(sx - 4, y, (tr.hot ? 14 : 10) * k + 2 * Math.sin(g.time * 13 + s), g.time, s);
      cb_flame(sx + 5, y, 7 * k, g.time, s + 2);
      rect([60, 50, 56], sx - 8, y - 2, 16, 2, 0, 1, 200 * k);
    }
  }
  // Grave Candle: a running wall of flame tongues with a cooling tail
  for (const wv of c.waves) {
    const sx = wv.x - cam; if (sx < -60 || sx > 1020) continue;
    const k = 1 - Math.abs(wv.x - wv.x0) / Math.max(1, tune.cb_candle_range);
    glowAdd(sx, wv.y - 16, 46, PAL.EMBER, 0.6 * k + 0.2);
    for (let i = 0; i < 4; i++) cb_flame(sx - wv.dir * i * 12, wv.y, (34 - i * 7) * (0.5 + 0.5 * k), g.time, i * 1.7 + wv.x0);
    rect([60, 40, 40], Math.min(sx, wv.x0 - cam), wv.y - 2, Math.abs(wv.x - wv.x0), 2, 0, 1, 120 * k);
  }
  // Echo Step: the echo waiting where the dodge began
  if (c.stepEcho && g.player) {
    const e = c.stepEcho, fade = Math.min(1, (tune.cb_echostep_life - e.t) / 0.5);
    glowAdd(e.x + 14 - cam, e.y + 46, 22, CB_ASH, 0.35 * fade);
    cb_drawGhost(e.x, e.y, e.facing, e.key, cam, null, 0, (0.38 + 0.12 * Math.sin(g.time * 6)) * fade);
  }
  for (const gh of c.ghosts) {
    const s = SK(gh.key), at = Math.max(0, Math.min(s.atk_time, gh.t - tune.cb_echostep_delay + s.active[0]));
    const a = gh.t < tune.cb_echostep_delay + 0.15 ? 0.6 : 0.6 * (1 - (gh.t - tune.cb_echostep_delay - 0.15) / 0.25);
    if (gh.tooth) glowAdd(gh.x + 14 - cam, gh.y + 26, 30, PAL.EMBER, 0.5 * a);
    cb_drawGhost(gh.x, gh.y, gh.facing, gh.key, cam, 'attack', at, Math.max(0, a));
  }
});
on('drawFront', (g, cam) => {
  const c = g.cb; if (!c) return;
  for (const rg of c.rings) {
    const k = rg.t / rg.dur, rr = rg.r0 + (rg.r1 - rg.r0) * easeOut(k);
    circle(rg.col, rg.x - cam, rg.y, rr, Math.max(1, rg.lw * (1 - k) + 1), 255 * (1 - k));
  }
  // Marrow Chain bolts
  for (const b of c.bolts) {
    const k = 1 - b.t / b.dur, pts = b.pts.map(([x, y]) => [x - cam, y]);
    lines([120, 160, 255], false, pts, 5 * k + 1, 120 * k);
    lines([235, 245, 255], false, pts, 2, 255 * k);
    const e = pts[pts.length - 1]; glowAdd(e[0], e[1], 24, [170, 200, 255], 0.7 * k);
  }
  const p = g.player;
  if (p && !p.dead) {
    const px = p.rect.centerx - cam, py = p.rect.centery;
    // Ember Tooth armed: the blade hand smoulders
    if (c.toothArmed && cb_has(g, 'ember_tooth')) glowAdd(px + p.facing * 12, py, 18, PAL.EMBER, 0.45 + 0.2 * Math.sin(g.time * 14));
    // Glass Rhythm: a thin glass halo that brightens with the crit chance
    const gc = cb_glassChance(g);
    if (gc > 0) {
      const k = gc / Math.max(0.01, tune.cb_glass_max);
      circle([200, 230, 255], px, py, 34 + 3 * Math.sin(g.time * 3), 1 + k, 40 + 110 * k);
      if (c.glassFull) { const a = g.time * 2.2; circle(PAL.WHITE, px + Math.cos(a) * 34, py + Math.sin(a) * 34, 2, 0, 200); }
    }
    // Gravebound stacks: chevrons over the head while airborne
    if (c.pogoN > 0) for (let i = 0; i < c.pogoN; i++) lines(i >= 2 ? PAL.GOLD : PAL.EMBER, false, [[px - 6, p.rect.top - 10 - i * 5], [px, p.rect.top - 6 - i * 5], [px + 6, p.rect.top - 10 - i * 5]], 2, 230);
  }
  // Echo Sigil: the allied echo glows gold at its feet
  if (g.echo && cb_has(g, 'echo_sigil')) glowAdd(g.echo.rect.centerx - cam, g.echo.rect.bottom - 4, 26, PAL.GOLD, 0.35 + 0.15 * Math.sin(g.time * 4));
  if (c.flashT > 0) rect([255, 246, 220], 0, 0, 960, 540, 0, 0, 70 * c.flashT / 0.14);
});

// ---------------------------------------------------------------- drawing: HUD
on('drawHud', g => {
  const p = g.player, c = g.cb; if (!p || !c) return;
  const t = g.time, x = 24, y = 58, w = 180, h = 5, e = g.ember || 0;
  const cost = cb_cost(p, p.skull), ready = e >= cost;
  // Ember gauge: a framed flickering orange bar under the stamina bar (presentation pass: shared HUD frame)
  artFrame(x, y, w, h, 2, c.denyT > 0 ? lerpCol([88, 80, 98], PAL.BLOOD, c.denyT / 0.45) : [88, 80, 98]);
  rect([18, 14, 22], x, y, w, h, 0, 2);
  const flick = 0.5 + 0.25 * Math.sin(t * 23) + 0.25 * Math.sin(t * 37 + 1.3);
  const fw = w * e / 100;
  rect(lerpCol([196, 74, 26], [255, 160, 64], ready ? 0.55 + 0.45 * flick : flick * 0.6), x, y, fw, h, 0, 2);
  if (fw > 2) rect([255, 222, 150], x + 1, y, fw - 2, 1, 0, 0, 90 + 80 * flick);
  if (ready && fw > 0) glowAdd(x + fw, y + 2, 14, PAL.EMBER, 0.35 + 0.2 * Math.sin(t * 6) + c.readyPulse);
  // notch at the current skull's cost
  const nx = Math.round(x + w * Math.min(100, cost) / 100);
  rect(ready ? PAL.GOLD : PAL.MUTED, nx - 1, y - 2, 2, h + 4);
  if (c.readyPulse > 0) circle(PAL.GOLD, nx, y + 2, 4 + (0.6 - c.readyPulse) * 20, 2, 255 * c.readyPulse / 0.6);
  // charm slots: same bottom row as the skull slots (x 136.., bottom-aligned at y 528); names live on the pause screen
  const sy = 498, cs = 30;
  for (let i = 0; i < CB_SLOTS; i++) {
    const sx = 136 + i * 36, id = g.charms && g.charms[i], def = id && CHARMS[id];
    const glow = i === c.newSlot && c.newSlotT > 0 ? c.newSlotT / 1.6 : 0;
    const rc = def ? (CB_RARITY[def.rarity] || CB_RARITY.common).col : null;
    if (glow > 0) glowAdd(sx + cs / 2, sy + cs / 2, 30, rc || PAL.EMBER, glow);
    rect([12, 10, 16], sx - 3, sy - 3, cs + 6, cs + 6, 0, 7, 220);
    rect(def ? [44, 38, 54] : [26, 23, 32], sx, sy, cs, cs, 0, 5);
    rect(def ? scaleCol(rc, 0.8) : [70, 64, 80], sx, sy, cs, cs, 1.5, 5);
    if (def) cb_drawIcon(def, sx + cs / 2, sy + cs / 2, 1.05, t);
    else { poly([52, 46, 62], [[sx + 15, sy + 10], [sx + 20, sy + 15], [sx + 15, sy + 20], [sx + 10, sy + 15]], 1); }
    if (def && glow > 0) artText(def.name, 'bold 13px ' + SANS, rc, sx + cs / 2, sy - 30, 255 * Math.min(1, glow * 2), 'left');
  }
});

// ---------------------------------------------------------------- sounds (fallbacks when audio.js has none)
on('audioReady', () => {
  try {
    if (typeof SFX !== 'object' || typeof tone !== 'function') return;
    if (!SFX.perfect) SFX.perfect = () => { tone(1568, 0.18, 'sine', 0.16); tone(2093, 0.3, 'triangle', 0.08); };
    if (!SFX.charm) SFX.charm = () => { tone(392, 0.12, 'triangle', 0.15); tone(587, 0.2, 'triangle', 0.13); tone(880, 0.35, 'sine', 0.1); };
    if (!SFX.ember_ready) SFX.ember_ready = () => tone(740, 0.12, 'sine', 0.08);
  } catch (e) { /* inline audio not reachable */ }
});

// ---------------------------------------------------------------- figures scene
if (typeof EXTRA_FIGURES !== 'undefined') {
  EXTRA_FIGURES.push({ name: 'Charm Reliquary', make: () => ({
    rect: new R(0, 0, 40, 56), t: 0,
    draw(cam) { this.t += 1 / 60; cb_drawReliquary(this.rect.centerx - cam, this.rect.bottom, this.t, CHARMS.ember_tooth, 1); },
  }) });
}
