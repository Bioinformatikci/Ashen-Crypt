// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-12-07
'use strict';
// v0.6 statuses and reactions (owner A1). Design: design/v06/final.md §4, weapons-status-relics.md §3.
//   STATUS[id] = { name, color, shape, max, dur, tick, boss:'immune'|'resist'|undefined, onApply(g,en,rec), tickDmg(rec,en), decay }
//   en.st = null on untouched enemies, else { id: { n: stacks, t: seconds left, src, acc } }
//   en.st_w = per-enemy runtime (stun, grounded, shock immunity, reaction cooldown, slow) — created on first status.
//   st_apply(g, en, id, stacks, src, dur?) -> new stack count (0 if immune/unknown)   st_get(en, id) -> stacks
//   st_slow(g, en, dur, k, src)  st_stun(en, t)  st_clear(en)  st_immune(en, id)  st_update(g, dt)  st_takenMult(en)
//   REACT['a+b'] = { id, name, recipe, desc, color, a, b, fn(g,en) } resolved inside st_apply (depth guard + cooldown).
//   CODEX_REACT = [{ id, name, recipe, desc, color }], codexSeen(id) — localStorage 'ashen-crypt-codex' {seen:{id:true}}.
// Status damage uses g.damageEnemy(en, dmg, fromX, 'status') (no stagger, no Ember); 'status' hits never re-trigger anything here.

Object.assign(CONFIG, {
  st_burn_dur: { value: 3, min: 0.5, max: 10, step: 0.1 },        // Burn: s, refreshes on reapply
  st_burn_dmg: { value: 2, min: 0, max: 20, step: 0.5 },          // Burn: damage per stack per tick
  st_burn_retrofit: { value: 1, min: 0, max: 5, step: 1 },        // Burn stacks from existing fire (Pyre Bloom, Grave Candle, Ashen Spur, Kiln Heart)
  st_tick: { value: 0.5, min: 0.1, max: 2, step: 0.05 },          // shared DoT tick, s
  st_shock_dur: { value: 4, min: 0.5, max: 10, step: 0.1 },       // Shock: s
  st_shock_stun: { value: 0.6, min: 0, max: 3, step: 0.05 },      // Shock overload (3 stacks): stun, s
  st_shock_imm: { value: 3, min: 0, max: 10, step: 0.1 },         // Shock overload: immunity afterwards, s
  st_rot_dps: { value: 2, min: 0, max: 20, step: 0.5 },           // Rot: damage per stack per second (ticked every st_tick)
  st_rot_decay: { value: 2, min: 0.2, max: 10, step: 0.1 },       // Rot: s without reapply before losing 1 stack
  st_slow_dur: { value: 2, min: 0.2, max: 10, step: 0.1 },        // Slow: default s
  st_slow_k: { value: 0.6, min: 0.1, max: 1, step: 0.05 },        // Slow: enemy time scale (lower = slower); strongest wins
  st_weight_dur: { value: 3, min: 0.5, max: 10, step: 0.1 },      // Weighted: s
  st_weight_grav: { value: 0.5, min: 0, max: 2, step: 0.05 },     // Weighted: extra gravity per stack (x base gravity)
  st_weight_knock: { value: 0.3, min: 0, max: 0.33, step: 0.01 }, // Weighted: knockback reduction per stack
  st_ground_t: { value: 1, min: 0, max: 3, step: 0.05 },          // flyer grounded (Weighted 3 / Grounding), s
  st_snare_dur: { value: 1.2, min: 0.2, max: 5, step: 0.1 },      // Snare: s
  st_rent_dur: { value: 0.5, min: 0.1, max: 3, step: 0.05 },      // Rent: s after the last reapply (Tear keeps reapplying)
  st_rent_mult: { value: 0.2, min: 0, max: 1, step: 0.05 },       // Rent: extra damage taken
  st_taken_cap: { value: 1.5, min: 1, max: 3, step: 0.05 },       // cap on all status damage-taken multipliers together
  st_boss_factor: { value: 0.5, min: 0, max: 1, step: 0.05 },     // bosses: slow and rot effect multiplier
  st_stun_guard: { value: 1.0, min: 0, max: 5, step: 0.1 },       // after a stun ends, no new stun for this long (no stun-lock)
  st_react_cd: { value: 0.8, min: 0, max: 5, step: 0.05 },        // per-enemy reaction cooldown, s
  st_react_depth: { value: 2, min: 1, max: 4, step: 1 },          // reactions may trigger reactions this deep
  st_arc_base: { value: 25, min: 0, max: 200, step: 1 },          // Arc Flash: base damage
  st_arc_per: { value: 3, min: 0, max: 30, step: 1 },             // Arc Flash: + per stack consumed
  st_arc_r: { value: 70, min: 10, max: 300, step: 5 },            // Arc Flash: radius px
  st_arc_stun: { value: 0.4, min: 0, max: 2, step: 0.05 },        // Arc Flash: stun s
  st_fever_mult: { value: 1.25, min: 0, max: 3, step: 0.05 },     // Fever Spark: remaining Rot damage x this, at once
  st_fever_r: { value: 160, min: 20, max: 400, step: 5 },         // Fever Spark: arc range px (Rot 1 to 2 enemies)
  st_miasma_per: { value: 4, min: 0, max: 30, step: 0.5 },        // Miasma Flare: damage per burn+rot stack
  st_miasma_r: { value: 90, min: 10, max: 300, step: 5 },         // Miasma Flare: radius px
  st_miasma_rot: { value: 2, min: 0, max: 6, step: 1 },           // Miasma Flare: Rot applied to everything hit
  st_ground_dmg: { value: 30, min: 0, max: 200, step: 1 },        // Grounding: bolt damage
  st_ground_r: { value: 60, min: 10, max: 300, step: 5 },         // Grounding: radius px
  st_collapse_r: { value: 140, min: 20, max: 400, step: 5 },      // Collapse: pull radius px
  st_collapse_t: { value: 0.5, min: 0.1, max: 2, step: 0.05 },    // Collapse: pull time s
  st_collapse_dmg: { value: 20, min: 0, max: 200, step: 1 },      // Collapse: damage after the pull
  st_hold_snare: { value: 1.0, min: 0, max: 3, step: 0.05 },      // Static Hold: snare s
  st_first_slowmo: { value: 0.25, min: 0, max: 0.25, step: 0.01 },// first discovery slow-mo, real s
  st_first_slowmo_k: { value: 0.35, min: 0.05, max: 1, step: 0.05 }, // first discovery slow-mo time scale
});

const ST_ON = CONFIG.v06_content.value === 1;
const ST_ORDER = ['burn', 'shock', 'rot', 'slow', 'weighted', 'snare', 'rent']; // icon priority (first 3 present are drawn)

// ---------------------------------------------------------------- per-enemy runtime + update wrapper
function st_flyer(en) { return !!(en && (en.flying || en.kind === 'wisp' || en.kind === 'moth')); }
/** Per-enemy runtime; wraps en.update once (stun freeze, slow time-scale, snare root, weighted gravity, grounded fall). */
function st_w(en) {
  let w = en.st_w; if (w) return w;
  w = en.st_w = { stun: 0, guard: 0, gnd: 0, imm: 0, rcd: 0, slowT: 0, slowK: 1, nextK: 0 };
  const orig = en.update;
  if (typeof orig !== 'function') return w;
  en.update = function (dt, solids, player, world) {
    const s = this.st_w, real = dt;
    if (s.imm > 0) s.imm -= real; if (s.rcd > 0) s.rcd -= real; if (s.guard > 0) s.guard -= real;
    if (s.stun > 0 || s.gnd > 0) { // frozen: the enemy's own logic does not run
      s.stun = Math.max(0, s.stun - real);
      if (s.gnd > 0) { s.gnd -= real; st_fall(this, real, world); }
      if (this.flash > 0) this.flash = Math.max(0, this.flash - real);
      return undefined;
    }
    if (s.slowT > 0) { s.slowT -= real; dt *= s.slowK; }
    const st = this.st, boss = !!this.boss_name;
    const snared = !!(st && st.snare) && !boss, x0 = this.rect.x, px0 = this.pos ? this.pos.x : 0;
    const ret = orig.call(this, dt, solids, player, world);
    if (snared) { this.rect.x = x0; if (this.pos) this.pos.x = px0; if (this.vel) this.vel.x = 0; }
    const wt = st && st.weighted;
    if (wt && !boss && this.vel && !st_flyer(this))
      this.vel.y = Math.min(this.vel.y + tune.gravity * tune.st_weight_grav * wt.n * dt, tune.max_fall * (1 + 0.25 * wt.n));
    return ret;
  };
  return w;
}
function st_fall(en, dt, g) {
  if (!g || !g.room) return;
  const r = en.rect, fy = groundBelow(r.centerx, r.bottom - 2, g.room.solids, g.room.floor_y);
  if (r.bottom < fy) { const dy = Math.min(fy - r.bottom, 900 * dt); r.y += dy; if (en.pos) en.pos.y += dy; if (en.vel) en.vel.y = 0; }
}
/** Stun (freeze) a non-boss enemy for t s; refused inside the post-stun guard window (no stun-lock). */
function st_stun(en, t) {
  if (!en || !en.alive || en.boss_name || !(t > 0)) return false;
  const w = st_w(en);
  if (w.guard > 0 && w.stun <= 0) return false;
  w.stun = Math.max(w.stun, t); w.guard = w.stun + tune.st_stun_guard;
  if (en.vel) en.vel.x = 0;
  return true;
}

// ---------------------------------------------------------------- statuses
const STATUS = {
  burn: { name: 'Burn', color: [255, 140, 50], shape: 'flame', max: 5, get dur() { return tune.st_burn_dur; }, get tick() { return tune.st_tick; },
    tickDmg: r => r.n * tune.st_burn_dmg },
  shock: { name: 'Shock', color: [150, 190, 255], shape: 'bolt', max: 3, get dur() { return tune.st_shock_dur; },
    onApply(g, en, r) {
      if (r.n < 3) return;
      delete en.st.shock; st_w(en).imm = tune.st_shock_imm; // overload: stacks clear, immune for a while
      st_stun(en, tune.st_shock_stun);
      if (g) { g.sfx('v6_shock'); g.floaters.add('OVERLOAD', en.rect.centerx, en.rect.top - 14, this.color, 0.7, { size: 14 }); }
    } },
  rot: { name: 'Rot', color: [130, 200, 70], shape: 'drop', max: 6, decay: true, get dur() { return tune.st_rot_decay; }, get tick() { return tune.st_tick; },
    tickDmg: (r, en) => r.n * tune.st_rot_dps * tune.st_tick * (en && en.boss_name ? tune.st_boss_factor : 1) },
  slow: { name: 'Slow', color: [120, 220, 235], shape: 'hourglass', max: 1, get dur() { return tune.st_slow_dur; },
    onApply(g, en, r) {
      const w = st_w(en); let k = w.nextK || tune.st_slow_k; w.nextK = 0;
      if (en.boss_name) k = 1 - (1 - k) * tune.st_boss_factor;
      w.slowK = w.slowT > 0 ? Math.min(w.slowK, k) : k; w.slowT = Math.max(w.slowT, r.t);
    } },
  weighted: { name: 'Weighted', color: [175, 140, 225], shape: 'anvil', max: 3, get dur() { return tune.st_weight_dur; },
    onApply(g, en, r) { if (r.n >= 3 && !r.gnd && !en.boss_name && st_flyer(en)) { r.gnd = 1; st_w(en).gnd = tune.st_ground_t; } } },
  snare: { name: 'Snare', color: [215, 180, 110], shape: 'cross', max: 1, boss: 'immune', get dur() { return tune.st_snare_dur; } },
  rent: { name: 'Rent', color: [235, 70, 100], shape: 'split', max: 1, get dur() { return tune.st_rent_dur; } },
};
const REACT = {};
let st_depth = 0;

/** True when `en` cannot take status `id` (boss immunity, post-overload shock immunity). */
function st_immune(en, id) {
  const d = STATUS[id];
  if (!en || !d) return false;
  if (en.boss_name && d.boss === 'immune') return true;
  return id === 'shock' && !!en.st_w && en.st_w.imm > 0;
}
/** Current stacks of status `id` on enemy `en` (0 when none). */
function st_get(en, id) { const r = en && en.st && en.st[id]; return r ? r.n : 0; }
/** Has the status (Slow also counts the older Hush slow, sp_slowEnemy). */
function st_has(en, id) { return st_get(en, id) > 0 || (id === 'slow' && en.sp_slowT > 0); }
/** Removes status `id` and returns the stacks it had. */
function st_take(en, id) { const n = st_get(en, id); if (n) delete en.st[id]; return n; }
/** Applies `stacks` of `id` to `en` (duration `dur` s, default the status's); resolves reactions; returns the new stack count. */
function st_apply(g, en, id, stacks = 1, src, dur) {
  const d = STATUS[id];
  if (!d || !en || !en.alive || st_immune(en, id)) return 0;
  if (!en.st) { en.st = {}; if (g) (g.stActive || (g.stActive = new Set())).add(en); }
  if (ST_ON) st_w(en);
  const r = en.st[id] || (en.st[id] = { n: 0, t: 0, src, acc: 0 });
  r.n = Math.min(d.max || 1, r.n + stacks); r.t = dur > 0 ? dur : (d.dur || 3); r.src = src;
  if (ST_ON && g && st_depth < tune.st_react_depth) st_react(g, en, id);
  const cur = en.st && en.st[id];
  if (cur && d.onApply) d.onApply(g, en, cur);
  return st_get(en, id);
}
/** Slow with an explicit time scale k (strongest wins). */
function st_slow(g, en, dur, k, src) { if (!en || !en.alive) return 0; st_w(en).nextK = k; return st_apply(g, en, 'slow', 1, src, dur); }
/** Removes every status from `en` (death, room change). */
function st_clear(en) { if (en) en.st = null; }
/** Damage-taken multiplier from statuses, capped at st_taken_cap. */
function st_takenMult(en) {
  let m = 1;
  if (st_get(en, 'rent')) m *= 1 + tune.st_rent_mult;
  return Math.min(m, tune.st_taken_cap);
}
/** Ticks every afflicted enemy: timers, DoT, Rot decay. */
function st_update(g, dt) {
  const act = g.stActive; if (!act || !act.size) return;
  for (const en of act) {
    if (!en.alive || !en.st) { en.st = null; act.delete(en); continue; }
    let any = false;
    for (const id in en.st) {
      const r = en.st[id], d = STATUS[id]; r.t -= dt;
      if (d && d.tick && r.n > 0) {
        r.acc += dt;
        while (r.acc >= d.tick) { r.acc -= d.tick; if (d.tickDmg && en.alive) { const v = d.tickDmg(r, en); if (v > 0) g.damageEnemy(en, v, en.rect.centerx, 'status', { color: d.color }); } }
      }
      if (!en.st) break; // died inside a tick
      if (r.t <= 0 && d && d.decay && r.n > 1) { r.n -= 1; r.t += d.dur; }
      if (r.t <= 0) { if (d && d.onExpire) d.onExpire(g, en, r); delete en.st[id]; } else any = true;
    }
    if (!any || !en.st) { en.st = null; act.delete(en); }
  }
}

// ---------------------------------------------------------------- reactions
const ST_SCR = [[], [], [], [], []]; // per-depth neighbour scratch (no per-frame allocation)
function st_near(g, x, y, R, skip) {
  const out = ST_SCR[Math.min(st_depth, 4)]; out.length = 0;
  for (const e of g.enemies) {
    if (!e.alive || e === skip || !e.rect) continue;
    const dx = e.rect.centerx - x, dy = e.rect.centery - y, rr = R + e.rect.w * 0.5;
    if (dx * dx + dy * dy <= rr * rr) out.push(e);
  }
  return out;
}
function st_hit(g, en, dmg, x, col) { if (en.alive && dmg > 0) g.damageEnemy(en, dmg, x, 'status', { color: col }); }
function st_vfx() { return Math.max(0, Math.min(1, CONFIG.v06_vfx.value)); }
function st_fxAdd(g, kind, x, y, col, dur, r, pts) { (g.st_fx || (g.st_fx = [])).push({ kind, x, y, col, dur, r, pts, t: 0 }); }
function st_fork(x0, y0, x1, y1) { // jagged bolt points, flat [x,y,...] (allocated once per effect)
  const pts = [x0, y0], n = 5;
  for (let i = 1; i < n; i++) { const k = i / n; pts.push(x0 + (x1 - x0) * k + vuniform(-10, 10), y0 + (y1 - y0) * k + vuniform(-12, 12)); }
  pts.push(x1, y1); return pts;
}
const REACT_LIST = [
  { id: 'arcflash', a: 'burn', b: 'shock', name: 'Arc Flash', color: [255, 214, 150], desc: 'A burst around the target; the target is stunned.',
    fn(g, en) {
      const n = st_take(en, 'burn') + st_take(en, 'shock'), x = en.rect.centerx, y = en.rect.centery, dmg = tune.st_arc_base + tune.st_arc_per * n;
      st_stun(en, tune.st_arc_stun);
      for (const e of st_near(g, x, y, tune.st_arc_r)) st_hit(g, e, dmg, x, this.color);
      st_fxAdd(g, 'star', x, y, this.color, 0.35, tune.st_arc_r);
    } },
  { id: 'feverspark', a: 'shock', b: 'rot', name: 'Fever Spark', color: [160, 255, 120], desc: 'All remaining Rot damage lands at once; Rot arcs to 2 nearby enemies.',
    fn(g, en) {
      const n = st_take(en, 'rot'); st_take(en, 'shock');
      const x = en.rect.centerx, y = en.rect.centery;
      const dmg = tune.st_rot_dps * tune.st_rot_decay * n * (n + 1) / 2 * tune.st_fever_mult * (en.boss_name ? tune.st_boss_factor : 1);
      st_hit(g, en, dmg, x, this.color);
      const near = st_near(g, x, y, tune.st_fever_r, en);
      for (let k = 0; k < 2 && near.length; k++) { // two nearest
        let bi = 0, bd = 1e9;
        for (let i = 0; i < near.length; i++) { const dx = near[i].rect.centerx - x; if (dx * dx < bd) { bd = dx * dx; bi = i; } }
        const e = near[bi]; near.splice(bi, 1);
        st_fxAdd(g, 'fork', x, y, this.color, 0.3, 0, st_fork(x, y, e.rect.centerx, e.rect.centery));
        st_apply(g, e, 'rot', 1, 'react');
      }
      st_fxAdd(g, 'ring', x, y, this.color, 0.3, 40);
    } },
  { id: 'miasma', a: 'burn', b: 'rot', name: 'Miasma Flare', color: [220, 175, 60], desc: 'A flare that scales with Burn and Rot, spreading Rot.',
    fn(g, en) {
      const n = st_take(en, 'burn') + st_take(en, 'rot'), x = en.rect.centerx, y = en.rect.centery;
      const near = st_near(g, x, y, tune.st_miasma_r);
      for (const e of near) st_hit(g, e, tune.st_miasma_per * n, x, this.color);
      st_depth++; for (const e of near) if (e.alive) st_apply(g, e, 'rot', tune.st_miasma_rot, 'react'); st_depth--;
      st_fxAdd(g, 'cloud', x, y, this.color, 0.5, tune.st_miasma_r);
    } },
  { id: 'grounding', a: 'weighted', b: 'shock', name: 'Grounding', color: [110, 160, 255], desc: 'A bolt from above; flyers are slammed to the floor.',
    fn(g, en) {
      st_take(en, 'shock');
      const x = en.rect.centerx, y = en.rect.centery;
      for (const e of st_near(g, x, y, tune.st_ground_r)) {
        st_hit(g, e, tune.st_ground_dmg, x, this.color);
        if (e.alive && !e.boss_name && st_flyer(e)) st_w(e).gnd = tune.st_ground_t;
      }
      st_fxAdd(g, 'pillar', x, en.rect.bottom, this.color, 0.4, 18);
    } },
  { id: 'collapse', a: 'weighted', b: 'rent', name: 'Collapse', color: [190, 110, 255], desc: 'Everything nearby is dragged to the target, then crushed.',
    fn(g, en) {
      st_take(en, 'weighted');
      const x = en.rect.centerx, y = en.rect.centery;
      (g.st_pulls || (g.st_pulls = [])).push({ x, t: 0, list: st_near(g, x, y, tune.st_collapse_r).slice() });
      st_fxAdd(g, 'implode', x, y, this.color, tune.st_collapse_t, tune.st_collapse_r);
    } },
  { id: 'pyrestake', a: 'snare', b: 'burn', name: 'Pyre Stake', color: [255, 110, 40], desc: 'A rooted enemy is set fully alight.',
    ok: en => !en.st.snare.spent,
    fn(g, en) {
      en.st.snare.spent = 1; const r = en.st.burn; r.n = STATUS.burn.max; r.t = tune.st_burn_dur;
      st_fxAdd(g, 'column', en.rect.centerx, en.rect.bottom, this.color, 0.6, 16);
    } },
  { id: 'statichold', a: 'slow', b: 'shock', name: 'Static Hold', color: [170, 230, 255], desc: 'A slowed enemy is locked in place by static.',
    fn(g, en) {
      st_take(en, 'slow'); en.sp_slowT = 0; if (en.st_w) en.st_w.slowT = 0;
      st_apply(g, en, 'snare', 1, 'react', tune.st_hold_snare);
      st_fxAdd(g, 'shell', en.rect.centerx, en.rect.centery, this.color, tune.st_hold_snare, Math.max(en.rect.w, en.rect.h) * 0.75);
    } },
];
for (const rx of REACT_LIST) { rx.recipe = STATUS[rx.a].name + ' + ' + STATUS[rx.b].name; REACT[rx.a + '+' + rx.b] = rx; }
const CODEX_REACT = REACT_LIST.map(rx => ({ id: rx.id, name: rx.name, recipe: rx.recipe, desc: rx.desc, color: rx.color }));

let st_codex = null;
function st_codexLoad() {
  if (st_codex) return st_codex;
  try { st_codex = JSON.parse(localStorage.getItem('ashen-crypt-codex')) || null; } catch (e) { st_codex = null; }
  if (!st_codex || typeof st_codex !== 'object' || !st_codex.seen) st_codex = { seen: {} };
  return st_codex;
}
/** True once reaction `id` has been discovered (persisted). */
function codexSeen(id) { return !!st_codexLoad().seen[id]; }
function st_codexMark(id) {
  const c = st_codexLoad(); if (c.seen[id]) return false;
  c.seen[id] = true;
  try { localStorage.setItem('ashen-crypt-codex', JSON.stringify(c)); } catch (e) { /* private mode: session only */ }
  return true;
}

/** Fires the first reaction whose pair is present (one per apply, per-enemy cooldown). */
function st_react(g, en, id) {
  const w = st_w(en); if (w.rcd > 0) return;
  for (const rx of REACT_LIST) {
    if (rx.a !== id && rx.b !== id) continue;
    if (!st_has(en, rx.a) || !st_has(en, rx.b) || (rx.ok && !rx.ok(en))) continue;
    w.rcd = tune.st_react_cd;
    const x = en.rect.centerx, top = en.rect.top;
    st_depth++;
    try { rx.fn(g, en); } finally { st_depth--; }
    st_announce(g, rx, x, top);
    emit('reaction', g, en, rx.id); // A5 relics (The Ninth Bell) listen here
    return;
  }
}
function st_announce(g, rx, x, top) {
  g.floaters.add(rx.name, x, top - 26, rx.color, 1.0, { size: 18 });
  g.sfx('v6_react');
  const n = Math.round(16 * st_vfx()); if (n > 0) g.particles.burst(x, top + 10, rx.color, n, 220, 0.45, 2.5);
  if (st_codexMark(rx.id)) {
    g.toast('New reaction: ' + rx.name + ' — ' + rx.recipe);
    g.st_slowmoT = tune.st_first_slowmo;
    (g.st_found || (g.st_found = [])).push(rx.id);
  }
}

// ---------------------------------------------------------------- icons (cached, one shape per status)
const ST_ICON = {}, ST_ICON_PX = 12;
function st_icon(id) {
  let c = ST_ICON[id]; if (c) return c;
  const K = SPRITE_K, s = ST_ICON_PX, ctx = makeLayer(s * K, s * K), old = setTarget(ctx), d = STATUS[id], col = d.color, m = s / 2;
  ctx.scale(K, K);
  circle([16, 12, 18], m, m, m, 0, 215); circle(col, m, m, m - 0.5, 1, 160);
  switch (d.shape) {
    case 'flame': poly(col, [[m, 2], [m + 3.6, m + 1], [m + 2, s - 2.5], [m - 2, s - 2.5], [m - 3.6, m + 1]]); break; // pointed flame
    case 'bolt': poly(col, [[m + 1.5, 1.8], [m - 3, m + 0.8], [m - 0.2, m + 0.8], [m - 1.5, s - 1.8], [m + 3, m - 0.8], [m + 0.2, m - 0.8]]); break;
    case 'drop': circle(col, m, m + 1.2, 3.2); poly(col, [[m, 2], [m + 2.8, m], [m - 2.8, m]]); break; // droplet
    case 'hourglass': poly(col, [[m - 3.5, 2.5], [m + 3.5, 2.5], [m, m]]); poly(col, [[m, m], [m + 3.5, s - 2.5], [m - 3.5, s - 2.5]]); break;
    case 'anvil': rect(col, m - 4, 3, 8, 2.5); poly(col, [[m - 2, 5.5], [m + 2, 5.5], [m + 3.5, s - 2.5], [m - 3.5, s - 2.5]]); break; // weight
    case 'cross': line(col, [3.2, 3.2], [s - 3.2, s - 3.2], 2.2); line(col, [s - 3.2, 3.2], [3.2, s - 3.2], 2.2); break;
    case 'split': poly(col, [[m - 1, 2], [m - 1, s - 2], [m - 4.5, m]]); poly(col, [[m + 1, 2], [m + 4.5, m], [m + 1, s - 2]]); break; // torn diamond
  }
  setTarget(old);
  return (ST_ICON[id] = ctx.canvas);
}
function st_drawIcons(g, cam) {
  const act = g.stActive; if (!act || !act.size) return;
  const s = ST_ICON_PX;
  for (const en of act) {
    const st = en.st; if (!en.alive || !st) continue;
    let cnt = 0; for (let i = 0; i < ST_ORDER.length && cnt < 3; i++) if (st[ST_ORDER[i]]) cnt++;
    if (!cnt) continue;
    let x = en.rect.centerx - cam - (cnt * (s + 2) - 2) / 2; const y = hurtBox(en).top - 18 - s - (en.rm_elite ? 32 : 0); // above the hp bar and an elite's name
    let k = 0;
    for (let i = 0; i < ST_ORDER.length && k < 3; i++) {
      const id = ST_ORDER[i], r = st[id]; if (!r) continue;
      const fade = r.t < 0.5 && !STATUS[id].decay ? 0.4 + 0.6 * Math.abs(Math.sin(r.t * 18)) : 1;
      const ga = G.globalAlpha; G.globalAlpha = ga * fade; G.drawImage(st_icon(id), x, y, s, s); G.globalAlpha = ga;
      const mx = STATUS[id].max || 1;
      if (mx > 1) for (let j = 0; j < r.n; j++) rect(STATUS[id].color, x + 0.5 + j * 2, y + s + 1, 1.5, 1.5); // stack pips
      x += s + 2; k++;
    }
  }
}

function st_drawFx(g, cam) {
  const L = g.st_fx; if (!L || !L.length) return;
  const v = st_vfx();
  for (const f of L) {
    const k = f.t / f.dur, a = 255 * (1 - k), x = f.x - cam, y = f.y;
    switch (f.kind) {
      case 'star': {
        circle(f.col, x, y, f.r * easeOut(k), 3, a);
        G.strokeStyle = css(f.col, a); G.lineWidth = 2; G.beginPath();
        for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4 + 0.2, r0 = f.r * 0.25 * easeOut(k), r1 = f.r * (0.5 + 0.5 * easeOut(k)); G.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0); G.lineTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1); }
        G.stroke(); if (v > 0) glowAdd(x, y, f.r, f.col, 0.8 * (1 - k) * v); break;
      }
      case 'ring': circle(f.col, x, y, f.r * easeOut(k), 2, a); break;
      case 'fork': {
        const p = f.pts; G.strokeStyle = css(f.col, a); G.lineWidth = 2; G.beginPath(); G.moveTo(p[0] - cam, p[1]);
        for (let i = 2; i < p.length; i += 2) G.lineTo(p[i] - cam, p[i + 1]);
        G.stroke(); if (v > 0) glowAdd(p[p.length - 2] - cam, p[p.length - 1], 20, f.col, 0.6 * (1 - k) * v); break;
      }
      case 'cloud': circle(f.col, x, y, f.r * (0.4 + 0.6 * easeOut(k)), 0, 90 * (1 - k)); circle(f.col, x, y, f.r * easeOut(k), 2, a); break;
      case 'pillar': rect(f.col, x - f.r * (1 - k * 0.6) / 2, y - 320, f.r * (1 - k * 0.6), 320, 0, 0, a * 0.8); rect([240, 248, 255], x - 2, y - 320, 4, 320, 0, 0, a);
        if (v > 0) glowAdd(x, y - 20, 50, f.col, (1 - k) * v); break;
      case 'implode': circle(f.col, x, y, f.r * (1 - easeOut(k)) + 4, 3, 180 + 75 * k); if (v > 0) glowAdd(x, y, 40, f.col, k * 0.7 * v); break;
      case 'column': { const h = 110 * Math.min(1, k * 4); rect(f.col, x - f.r / 2, y - h, f.r, h, 0, 4, a); rect([255, 220, 140], x - f.r / 4, y - h * 0.8, f.r / 2, h * 0.8, 0, 3, a);
        if (v > 0) glowAdd(x, y - h / 2, 40, f.col, (1 - k) * v); break; }
      case 'shell': circle(f.col, x + vuniform(-1, 1), y, f.r, 2, 200 * (1 - k * 0.7)); break;
    }
  }
}

// ---------------------------------------------------------------- dev: ?status=<id> makes every melee hit apply it
const ST_DEV = (() => { try { const s = new URLSearchParams(location.search).get('status'); return s && STATUS[s] ? s : null; } catch (e) { return null; } })();
let st_fireArm = 0; // > 0: the next charm hits are existing fire (Grave Candle wave, Ashen Spur trail, Kiln Heart burst)

// ---------------------------------------------------------------- hooks (v0.6 only)
if (ST_ON) {
  on('update', (g, dt) => {
    st_fireArm = 0;
    st_update(g, dt);
    const L = g.st_fx; if (L && L.length) { for (const f of L) f.t += dt; keepIf(L, f => f.t < f.dur); }
    const P = g.st_pulls;
    if (P && P.length) {
      for (const pl of P) {
        pl.t += dt; const done = pl.t >= tune.st_collapse_t;
        for (const e of pl.list) {
          if (!e.alive || e.boss_name) continue;
          if (!done) { const dx = (pl.x - e.rect.centerx) * Math.min(1, dt * 8); e.rect.x += dx; if (e.pos) e.pos.x += dx; }
        }
        if (done) { for (const e of pl.list) st_hit(g, e, tune.st_collapse_dmg, pl.x, REACT['weighted+rent'].color); g.sfx('v6_crash'); if (g.addTrauma) g.addTrauma(0.25); }
      }
      keepIf(P, pl => pl.t < tune.st_collapse_t);
    }
  });
  on('runStart', g => { g.stActive = new Set(); g.st_fx = []; g.st_pulls = []; g.st_slowmoT = 0; });
  on('roomEnter', g => {
    if (g.stActive) { for (const en of g.stActive) en.st = null; g.stActive.clear(); }
    if (g.st_fx) g.st_fx.length = 0; if (g.st_pulls) g.st_pulls.length = 0;
  });
  on('timeScale', (dt, g) => { if (g.st_slowmoT > 0) { g.st_slowmoT -= dt; return dt * tune.st_first_slowmo_k; } return undefined; });
  on('enemyDamageIn', (dmg, g, en) => { if (!en || !en.st) return undefined; const m = st_takenMult(en); return m !== 1 ? dmg * m : undefined; });
  on('enemyHit', (g, en, out, died, src) => {
    if (src === 'status' || died || !en || !en.alive) return;
    if (ST_DEV && src === 'melee') { if (ST_DEV === 'slow') st_slow(g, en, tune.st_slow_dur, tune.st_slow_k, 'dev'); else st_apply(g, en, ST_DEV, 1, 'dev'); }
    if (src === 'dot' || (src === 'charm' && st_fireArm > 0)) { // existing fire = Burn (Wick Pyre Bloom ticks are the only 'dot' source)
      if (src === 'charm') st_fireArm--;
      if (tune.st_burn_retrofit > 0) st_apply(g, en, 'burn', tune.st_burn_retrofit, 'fire');
    }
    const wt = en.st && en.st.weighted;
    if (wt && en.vel && !en.boss_name) en.vel.x *= Math.max(0, 1 - tune.st_weight_knock * wt.n);
  });
  on('drawFront', (g, cam) => { st_drawFx(g, cam); st_drawIcons(g, cam); });
  // Burn retrofit for charm fire without editing combat.js: the fire charms call cb_fx(g, 'waveHit'|'spur'|'spurHot') right
  // before their cb_dealDamage, and Kiln Heart deals all its hits inside cb_kilnBurst. Wrap both globals to mark those hits.
  if (typeof cb_fx === 'function') {
    const cbFx0 = cb_fx;
    cb_fx = function (g, k) { if (k === 'waveHit' || k === 'spur' || k === 'spurHot') st_fireArm = 1; return cbFx0(g, k); }; // eslint-disable-line no-global-assign
  }
  if (typeof cb_kilnBurst === 'function') {
    const kiln0 = cb_kilnBurst;
    cb_kilnBurst = function (g) { st_fireArm = 1e6; try { return kiln0(g); } finally { st_fireArm = 0; } }; // eslint-disable-line no-global-assign
  }
}
