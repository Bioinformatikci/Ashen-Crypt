// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-12-07
'use strict';
// Owner A2: Millstone and Rotbeak (SKILLS + TABLES.skulls rows). Implements design/v06/skulls.md §3
// (Millstone, Rotbeak) and design/v06/final.md §1–2 (U = A, S+U = B, I = Rite; pulls never cross a ledge).
// Everything below registers only when CONFIG.v06_content.value === 1 (checked once at load).

// ---------------------------------------------------------------- tuning (always added; unused at v06=0)
Object.assign(CONFIG, {
  // Millstone — Weight resource
  v6m_weight_max: { value: 3, min: 1, max: 6, step: 1 },        // Weight cap (Rite cost below)
  v6m_drain_s: { value: 4, min: 1, max: 12, step: 0.5 },         // s per -1 Weight while no enemy is alive
  v6m_sing_cost: { value: 3, min: 1, max: 6, step: 1 },          // Weight spent by Singularity
  // Lodepull (A)
  v6m_pull_dist: { value: 160, min: 60, max: 300, step: 10 },    // well distance ahead (px)
  v6m_pull_r: { value: 220, min: 80, max: 400, step: 10 },       // well radius (px)
  v6m_pull_time: { value: 1.2, min: 0.3, max: 3, step: 0.1 },    // well life (s)
  v6m_pull_speed: { value: 260, min: 60, max: 600, step: 10 },   // pull speed (px/s)
  v6m_pull_elite: { value: 0.5, min: 0, max: 1, step: 0.05 },    // elite pull multiplier
  // Heavy Drop (B)
  v6m_hop: { value: 140, min: 40, max: 260, step: 10 },          // ground hop height (px)
  v6m_plunge: { value: 900, min: 400, max: 1400, step: 25 },     // plunge speed (px/s)
  v6m_crash_w: { value: 200, min: 80, max: 400, step: 10 },      // crash width (px)
  v6m_crash_base: { value: 20, min: 0, max: 60, step: 1 },       // crash dmg = base + k * fall
  v6m_crash_k: { value: 0.06, min: 0, max: 0.2, step: 0.01 },
  v6m_crash_cap: { value: 50, min: 10, max: 120, step: 1 },
  v6m_crash_pull: { value: 40, min: 0, max: 120, step: 5 },      // inward tug on crash (px)
  // Singularity (Rite)
  v6m_sing_dist: { value: 140, min: 40, max: 300, step: 10 },
  v6m_sing_r: { value: 180, min: 60, max: 360, step: 10 },
  v6m_sing_time: { value: 2.0, min: 0.5, max: 4, step: 0.1 },
  v6m_sing_speed: { value: 420, min: 100, max: 800, step: 10 },
  v6m_sing_boss: { value: 0.15, min: 0, max: 1, step: 0.05 },    // boss pull multiplier
  v6m_sing_base: { value: 16, min: 0, max: 60, step: 1 },        // crush = base + per * caught, capped
  v6m_sing_per: { value: 8, min: 0, max: 30, step: 1 },
  v6m_sing_cap: { value: 56, min: 10, max: 150, step: 1 },
  v6m_sing_shake: { value: 8, min: 0, max: 16, step: 1 },
  // Rotbeak
  v6r_need: { value: 6, min: 1, max: 20, step: 1 },              // room Rot needed for Rupture
  v6r_vial_vx: { value: 380, min: 100, max: 800, step: 10 },     // Rot Vial throw (px/s)
  v6r_vial_vy: { value: 420, min: 100, max: 800, step: 10 },
  v6r_vial_grav: { value: 1400, min: 300, max: 3000, step: 50 },
  v6r_cloud_w: { value: 130, min: 60, max: 260, step: 5 },       // cloud width (px)
  v6r_cloud_time: { value: 3.0, min: 0.5, max: 6, step: 0.1 },
  v6r_cloud_tick: { value: 0.5, min: 0.1, max: 2, step: 0.05 },  // +1 Rot per tick inside
  v6r_lance_reach: { value: 50, min: 20, max: 120, step: 2 },
  v6r_lance_mult: { value: 1.3, min: 0, max: 4, step: 0.1 },     // Lance dmg = skull dmg x this (not in spec: assumption)
  v6r_lance_r: { value: 200, min: 40, max: 400, step: 10 },      // copy radius
  v6r_lance_clean: { value: 2, min: 0, max: 6, step: 1 },        // stacks on a clean target
  v6r_rupt_per: { value: 7, min: 0, max: 20, step: 1 },          // Rupture dmg per stack
  v6r_rupt_cap: { value: 42, min: 5, max: 120, step: 1 },
  v6r_rupt_pass: { value: 2, min: 0, max: 6, step: 1 },          // stacks a Rupture kill passes on
  v6r_rupt_pass_r: { value: 120, min: 20, max: 300, step: 10 },
  v6r_rupt_gap: { value: 0.06, min: 0, max: 0.3, step: 0.01 },   // left-to-right bloom stagger (s)
});

if (CONFIG.v06_content.value === 1) (function () {
  const MS_COL = [120, 130, 170], MS_DARK = [52, 56, 76], MS_DUST = [150, 150, 160];
  const RB_COL = [150, 200, 90], RB_DARK = [60, 90, 40], RB_GLOW = [70, 110, 30];
  const NOPE = 1e9;

  // -------------------------------------------------------------- skull rows
  Object.assign(TABLES.skulls, {
    millstone: { name: 'Millstone', desc: 'The room leans toward him.', color: MS_COL, dmg: 24, atk_time: 0.40, active: [0.12, 0.24], reach: [52, 34], speed: 275, jumps: 1,
      special: 'lodepull', sp_name: 'Lodepull', sp_cost: 30, ember: 30, sp_cd: 3.5, sp_dur: 0.3, tier: 'relic',
      skills: [{ id: 'heavydrop', name: 'Heavy Drop', ember: 25, cd: 2.5, dur: 1.4 }, { id: 'singularity', name: 'Singularity', res: 'weight', cost: 3, cd: 1.0, dur: 0.4 }],
      passive: { key: 'weight', name: 'Weight', max: 3, color: MS_COL } },
    rotbeak: { name: 'Rotbeak', desc: 'A bone beak full of bad air.', color: RB_COL, dmg: 11, atk_time: 0.24, active: [0.05, 0.14], reach: [42, 28], speed: 310, jumps: 1,
      special: 'rotvial', sp_name: 'Rot Vial', sp_cost: 30, ember: 30, sp_cd: 3.0, sp_dur: 0.3, tier: 'relic',
      skills: [{ id: 'lance', name: 'Lance', ember: 20, cd: 2.5, dur: 0.24 }, { id: 'rupture', name: 'Rupture', res: 'rot', cost: 6, cd: 4.0, dur: 0.35 }],
      passive: { key: 'rot', name: 'Rot', max: 6, color: RB_COL } },
  });
  const MINE = { millstone: 1, rotbeak: 1 };
  // Relic pool: available only when unlocked (A5's v06Unlocked); rarity is meta.js's locked-skull roll.
  on('skullAvailable', (v, key) => (MINE[key] && typeof v06Unlocked === 'function' && !v06Unlocked(key) ? false : undefined));

  // Fallback Rot status for when status.js (A1) has not defined it yet: spec numbers, whole-stack expiry.
  if (typeof STATUS === 'object' && !STATUS.rot) STATUS.rot = { max: 6, dur: 2.0, tick: 0.5, boss: 'resist', color: RB_COL, tickDmg: r => r.n };

  // -------------------------------------------------------------- helpers
  const stGet = (en, id) => (typeof st_get === 'function' ? st_get(en, id) : 0);
  const stApply = (g, en, id, n) => (typeof st_apply === 'function' && n > 0 ? st_apply(g, en, id, n, 'a2') : 0);
  const mult = p => p.dmgMult * (p.actionResonant ? tune.resonance_mult : 1);
  const vfx = () => (CONFIG.v06_vfx ? CONFIG.v06_vfx.value : 1);
  function st(g) { return g.v6a || (g.v6a = { fx: [], rupt: [], drainT: 0 }); }
  function reset(g) { const s = st(g); s.fx.length = 0; s.rupt.length = 0; s.drainT = 0; }
  const isFlyer = en => en.kind === 'wisp' || (typeof Wisp === 'function' && en instanceof Wisp);
  const movable = en => en.alive && en.rect && Object.prototype.hasOwnProperty.call(en, 'rect') && en.pos && typeof en.pos.x === 'number';

  /** Moves enemy en by dx px horizontally — never into a wall and never over a ledge or a pit:
   *  a grounded enemy stops when its leading edge reaches a drop; an airborne one never moves over
   *  ground lower than what is under it now. Returns the distance actually moved. */
  function shove(g, en, dx) {
    if (!dx || !movable(en)) return 0;
    const room = g.room, sol = room.solids, r = en.rect;
    let nx = r.x + dx;
    nx = Math.max(0, Math.min(room.width - r.w, nx));
    dx = nx - r.x; if (Math.abs(dx) < 0.01) return 0;
    const L = Math.round(nx), top = r.y, h = r.h - 2;
    for (const s of sol) if (L < s.x + s.w && s.x < L + r.w && top < s.y + s.h && s.y < top + h) return 0; // wall
    if (!isFlyer(en)) {
      const b = r.bottom, now = groundBelow(r.centerx, b - 2, sol, NOPE);
      if (now - b <= 4) { // grounded: the leading foot must still stand on ground
        const lead = dx > 0 ? nx + r.w - 1 : nx + 1;
        if (groundBelow(lead, b - 2, sol, NOPE) - b > 4) return 0;
      } else if (groundBelow(nx + r.w / 2, b - 2, sol, NOPE) > now + 4) return 0; // airborne: never drift over a deeper drop
    }
    en.pos.x += dx; r.x = Math.round(en.pos.x);
    return dx;
  }
  /** Pull every eligible enemy toward x at speed (px/s). kind: 'lode' (bosses/Stalwart immune, elites x0.5) or 'sing'. */
  function pullAll(g, x, y, rad, speed, dt, kind, seen) {
    for (const en of g.enemies) {
      if (!en.alive || !en.rect) continue;
      const r = en.rect, dx = x - r.centerx, dy = y - r.centery;
      if (Math.abs(dx) > rad || Math.abs(dy) > rad || dx * dx + dy * dy > rad * rad) continue;
      let k = 1;
      if (en.boss_name) { if (kind === 'lode') continue; k = tune.v6m_sing_boss; }
      else if (kind === 'lode' && en.rm_affix === 'stalwart') continue;
      else if (kind === 'lode' && en.rm_elite) k = tune.v6m_pull_elite;
      if (seen && !seen.has(en)) { seen.add(en); stApply(g, en, 'weighted', 1); }
      const step = Math.min(Math.abs(dx) - 4, speed * k * dt);
      if (step > 0) shove(g, en, Math.sign(dx) * step);
    }
  }
  function addWeight(g, n) {
    const p = g.player; if (!p) return;
    const before = p.resGet('weight', 'millstone'), now = p.resAdd('weight', n, tune.v6m_weight_max, 'millstone');
    if (now > before && n > 0) {
      g.floaters.add('WEIGHT ' + now, p.rect.centerx, p.rect.top - 30, MS_COL, 0.6, { size: 14 });
      g.particles.burst(p.rect.centerx, p.rect.bottom - 6, MS_DUST, Math.round(6 * vfx()), 120, 0.4, 2, 400);
    }
  }
  function roomRot(g) { let n = 0; for (const en of g.enemies) if (en.alive) n += stGet(en, 'rot'); return n; }
  function groundAt(g, x, y) { return groundBelow(x, y, g.room.solids, g.room.floor_y); }

  // -------------------------------------------------------------- cached sprites
  let _puff = null, _stone = null;
  function puff() {
    if (_puff) return _puff;
    const s = 64, c = makeLayer(s, s), gr = c.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(150,200,90,0.55)'); gr.addColorStop(0.55, 'rgba(90,140,50,0.32)'); gr.addColorStop(1, 'rgba(40,70,25,0)');
    c.fillStyle = gr; c.fillRect(0, 0, s, s); return (_puff = c.canvas);
  }
  function stoneSprite() {
    if (_stone) return _stone;
    const c = makeLayer(14, 12), old = setTarget(c);
    poly(MS_DARK, [[1, 6], [4, 1], [10, 0], [13, 5], [11, 11], [3, 11]]);
    poly(MS_COL, [[4, 2], [10, 1], [11, 5], [5, 6]]);
    line([190, 196, 220], [5, 2], [9, 2], 1, 200);
    setTarget(old); return (_stone = c.canvas);
  }
  function blit(cv, x, y, w, h, a) {
    const o = G.globalAlpha; G.globalAlpha = Math.max(0, Math.min(1, a));
    G.drawImage(cv, Math.trunc(x - w / 2), Math.trunc(y - h / 2), w, h); G.globalAlpha = o;
  }

  // -------------------------------------------------------------- world effects (own list, g.v6a.fx)
  // kinds: well (Lodepull), core (Singularity), cloud (Rot Vial), vial (projectile), ring, bloom
  function fxWell(g, x, y, rad, dur, kind) { st(g).fx.push({ k: kind, x, y, rad, dur, t: 0, seen: new Set(), seed: vrandint(0, 999) }); }
  function fxRing(g, x, y, r0, r1, dur, col, lw) { st(g).fx.push({ k: 'ring', x, y, r0, r1, dur, t: 0, col, lw }); }
  function fxBloom(g, x, y, delay, big) { st(g).fx.push({ k: 'bloom', x, y, dur: 0.55 + delay, delay, t: 0, big }); }

  function crush(g, f) {
    const p = g.player, rad = f.rad;
    const caught = [];
    for (const en of g.enemies) {
      if (!en.alive || !en.rect) continue;
      const dx = en.rect.centerx - f.x, dy = en.rect.centery - f.y;
      if (dx * dx + dy * dy <= rad * rad) caught.push(en);
    }
    const dmg = Math.min(tune.v6m_sing_cap, tune.v6m_sing_base + tune.v6m_sing_per * caught.length) * (p ? p.dmgMult : 1) * (f.weak ? tune.skill_weak : 1);
    for (const en of caught) g.damageEnemy(en, dmg, f.x, 'special', { color: MS_COL });
    g.addShake(tune.v6m_sing_shake); g.hitstop = Math.max(g.hitstop, caught.length ? 0.09 : 0.03); g.sfx('v6_crash');
    fxRing(g, f.x, f.y, 10, rad + 40, 0.45, [210, 215, 240], 5); fxRing(g, f.x, f.y, 6, rad * 0.7, 0.35, MS_COL, 3);
    g.particles.burst(f.x, f.y, MS_DUST, Math.round(30 * vfx()), 420, 0.6, 3, 500);
    g.floaters.add(caught.length ? 'CRUSH x' + caught.length : 'CRUSH', f.x, f.y - 60, [210, 215, 240], 0.9, { size: 18 });
  }

  function stepFx(g, dt) {
    const s = st(g), V = vfx();
    for (const f of s.fx) {
      f.t += dt;
      if (f.k === 'well' || f.k === 'core') {
        const sing = f.k === 'core';
        if (f.t < f.dur) {
          pullAll(g, f.x, f.y, f.rad, sing ? tune.v6m_sing_speed : tune.v6m_pull_speed, dt, sing ? 'sing' : 'lode', sing ? null : f.seen);
          if (vrand() < (sing ? 0.9 : 0.6) * V) { // inward dust (life-bounded: ~30 alive at most)
            const a = vuniform(0, Math.PI * 2), r = f.rad * vuniform(0.6, 1.0), life = 0.45;
            g.particles.p.push([f.x + Math.cos(a) * r, f.y + Math.sin(a) * r * 0.6, -Math.cos(a) * r / life, -Math.sin(a) * r * 0.6 / life, life, life, vrand() < 0.5 ? MS_DUST : MS_COL, sing ? 3 : 2, 0]);
          }
        } else if (sing && !f.done) { f.done = true; crush(g, f); }
      } else if (f.k === 'vial') {
        f.vy += tune.v6r_vial_grav * dt; f.x += f.vx * dt; f.y += f.vy * dt;
        if (vrand() < 0.5 * V) g.particles.p.push([f.x, f.y, vuniform(-20, 20), vuniform(20, 60), 0.4, 0.4, RB_COL, 2, 300]);
        let pop = f.t > 1.6 || f.x < 0 || f.x > g.room.width;
        const gy = groundAt(g, f.x, f.y - 6);
        if (f.y >= gy) { pop = true; f.y = gy; }
        if (!pop) for (const en of g.enemies) if (en.alive && en.rect && en.rect.colliderect({ x: f.x - 5, y: f.y - 5, w: 10, h: 10 })) { pop = true; break; }
        if (!pop) for (const so of g.room.solids) if (f.x > so.x && f.x < so.x + so.w && f.y > so.y && f.y < so.y + so.h) { pop = true; break; }
        if (pop) {
          f.t = f.dur = 0; // retire
          const cy = groundAt(g, f.x, f.y - 8);
          s.fx.push({ k: 'cloud', x: f.x, y: cy, dur: tune.v6r_cloud_time, t: 0, tick: 0, seed: vrandint(0, 999) });
          g.particles.burst(f.x, f.y, RB_COL, Math.round(16 * V), 200, 0.5, 2, 200);
          g.particles.burst(f.x, f.y, [220, 240, 200], Math.round(6 * V), 160, 0.3, 2, 400);
          g.sfx('v6_rot');
        }
      } else if (f.k === 'cloud') {
        f.tick += dt;
        while (f.tick >= tune.v6r_cloud_tick && f.t <= f.dur) {
          f.tick -= tune.v6r_cloud_tick;
          const w = tune.v6r_cloud_w, x0 = f.x - w / 2, top = f.y - 96;
          for (const en of g.enemies) {
            if (!en.alive || !en.rect) continue; const r = en.rect;
            if (r.right > x0 && r.left < x0 + w && r.bottom > top && r.top < f.y + 4) stApply(g, en, 'rot', 1);
          }
        }
        if (vrand() < 0.35 * V) g.particles.p.push([f.x + vuniform(-0.45, 0.45) * tune.v6r_cloud_w, f.y - vuniform(4, 60), vuniform(-10, 10), vuniform(-40, -15), 0.8, 0.8, RB_COL, 2, -20]);
      }
    }
    keepIf(s.fx, f => f.t < f.dur || (f.k === 'core' && !f.done));
    // Rupture queue: left-to-right sequence
    if (s.rupt.length) {
      for (const q of s.rupt) {
        q.t -= dt; if (q.t > 0 || q.done) continue;
        q.done = true; const en = q.en; if (!en.alive) continue;
        const dmg = Math.min(tune.v6r_rupt_cap, tune.v6r_rupt_per * q.n) * q.m;
        const cx = en.rect.centerx, cy = en.rect.centery;
        fxBloom(g, cx, cy, 0, q.n >= 4);
        g.particles.burst(cx, cy, RB_COL, Math.round(Math.min(40, 8 + q.n * 4) * V), 260, 0.55, 3, 150);
        g.sfx('v6_burst');
        const died = g.damageEnemy(en, dmg, g.player ? g.player.rect.centerx : cx, 'special', { color: RB_COL });
        if (died) { // one generation: spread stacks are never ruptured by this cast (rot was cleared at cast)
          for (const o of g.enemies) {
            if (o === en || !o.alive || !o.rect) continue;
            const dx = o.rect.centerx - cx, dy = o.rect.centery - cy;
            if (dx * dx + dy * dy <= tune.v6r_rupt_pass_r * tune.v6r_rupt_pass_r) stApply(g, o, 'rot', tune.v6r_rupt_pass);
          }
          fxRing(g, cx, cy, 10, tune.v6r_rupt_pass_r, 0.4, RB_COL, 2);
        }
      }
      keepIf(s.rupt, q => !q.done);
    }
  }

  // -------------------------------------------------------------- Millstone skills
  SKILLS.lodepull = {
    start(p, g) {
      const x = Math.max(20, Math.min(g.room.width - 20, p.rect.centerx + p.facing * tune.v6m_pull_dist));
      const y = groundAt(g, x, p.rect.bottom - 4) - 34;
      fxWell(g, x, y, tune.v6m_pull_r, tune.v6m_pull_time, 'well');
      g.particles.burst(x, y, MS_COL, Math.round(14 * vfx()), 200, 0.4, 3, 0);
      g.addShake(2); g.sfx('v6_pull');
    },
    hitbox() { return null; },
  };
  SKILLS.heavydrop = {
    start(p, g) {
      p.v6Drop = { ph: p.onGround ? 'hop' : 'plunge', y0: p.rect.bottom, t: 0 };
      if (p.onGround) { p.vel.y = -Math.sqrt(2 * tune.gravity * tune.v6m_hop); g.particles.burst(p.rect.centerx, p.rect.bottom, MS_DUST, Math.round(8 * vfx()), 140, 0.35, 2, 500); }
      g.sfx('dodge');
    },
    update(p, dt, g) {
      const d = p.v6Drop; if (!d) return;
      d.t += dt;
      if (d.ph === 'hop') {
        if (p.vel.y >= -30) { d.ph = 'plunge'; d.y0 = p.rect.bottom; d.t = 0; }
      } else if (d.ph === 'plunge') {
        if (p.onGround && d.t > 0.01) {
          d.ph = 'done'; p.actionDur = p.actionT; // end the action
          landCrash(p, g, Math.max(0, p.rect.bottom - d.y0));
        } else {
          p.vel.y = tune.v6m_plunge; p.vel.x *= 0.5;
          if (vrand() < 0.7 * vfx()) g.particles.p.push([p.rect.centerx + vuniform(-10, 10), p.rect.top + vuniform(0, 20), 0, -80, 0.25, 0.25, MS_COL, 2, 0]);
        }
      }
    },
    hitbox() { return null; },
  };
  function landCrash(p, g, fall) {
    const w = tune.v6m_crash_w, cx = p.rect.centerx, by = p.rect.bottom;
    const box = new R(Math.trunc(cx - w / 2), by - 60, w, 64);
    const dmg = Math.min(tune.v6m_crash_cap, tune.v6m_crash_base + tune.v6m_crash_k * fall) * mult(p);
    let hits = 0;
    for (const en of g.enemies) {
      if (!en.alive || !en.rect || !box.colliderect(hurtBox(en))) continue;
      hits++;
      g.damageEnemy(en, dmg, cx, 'special', { color: MS_COL });
      if (en.alive && !en.boss_name) { const dx = cx - en.rect.centerx; shove(g, en, Math.sign(dx) * Math.min(Math.abs(dx) - 6, tune.v6m_crash_pull)); }
    }
    if (hits) { addWeight(g, 1); g.hitstop = Math.max(g.hitstop, 0.06); }
    g.addShake(hits ? 6 : 4); g.sfx('v6_crash');
    fxRing(g, cx, by - 4, 8, w / 2, 0.3, MS_COL, 4);
    const V = vfx();
    g.particles.spray(cx, by - 2, Math.PI, 0.5, 'chip', MS_DUST, Math.round(10 * V), 360, 0.5, 3, 900, by);
    g.particles.spray(cx, by - 2, 0, 0.5, 'chip', MS_DUST, Math.round(10 * V), 360, 0.5, 3, 900, by);
    g.particles.line(cx - w / 2, cx + w / 2, by - 2, MS_DARK, Math.round(16 * V));
  }
  SKILLS.singularity = {
    start(p, g) {
      const x = Math.max(20, Math.min(g.room.width - 20, p.rect.centerx + p.facing * tune.v6m_sing_dist));
      const y = groundAt(g, x, p.rect.bottom - 4) - 50;
      const weak = p.skillWeak; fxWell(g, x, y, tune.v6m_sing_r * (weak ? 0.7 : 1), tune.v6m_sing_time * (weak ? 0.6 : 1), 'core');
      if (weak) { const f = st(g).fx; f[f.length - 1].weak = true; }
      g.floaters.add('SINGULARITY', x, y - 70, [210, 215, 240], 1.0, { size: 18 });
      g.addShake(3); g.sfx('v6_pull');
    },
    hitbox() { return null; },
  };

  // -------------------------------------------------------------- Rotbeak skills
  SKILLS.rotvial = {
    start(p, g) {
      const x = p.rect.centerx + p.facing * 14, y = p.rect.y + 16;
      st(g).fx.push({ k: 'vial', x, y, vx: tune.v6r_vial_vx * p.facing, vy: -tune.v6r_vial_vy, t: 0, dur: 99 });
      g.sfx('fireball');
    },
    hitbox() { return null; },
  };
  SKILLS.lance = {
    start(p) { p.v6Lance = false; },
    update(p, dt, g) {
      if (p.v6Lance || p.actionT < 0.05) return;
      p.v6Lance = true;
      const reach = tune.v6r_lance_reach, s = SK('rotbeak');
      const box = new R(p.facing > 0 ? p.rect.right : p.rect.left - reach, p.rect.y + 14, reach, 22);
      const dmg = s.dmg * tune.v6r_lance_mult * mult(p);
      st(g).fx.push({ k: 'ring', x: p.rect.centerx + p.facing * (p.rect.w / 2 + reach), y: p.rect.y + 25, r0: 2, r1: 18, dur: 0.2, t: 0, col: RB_COL, lw: 2 });
      st(g).lance = { x0: p.rect.centerx, x1: p.rect.centerx + p.facing * (p.rect.w / 2 + reach), y: p.rect.y + 25, t: 0 };
      for (const en of g.enemies) {
        if (!en.alive || !en.rect || !box.colliderect(hurtBox(en))) continue;
        const n = stGet(en, 'rot'), cx = en.rect.centerx, cy = en.rect.centery;
        g.damageEnemy(en, dmg, p.rect.centerx, 'special', { color: RB_COL });
        if (n > 0) { // copy its stacks to everyone within lance_r, up to its count
          let spread = 0;
          for (const o of g.enemies) {
            if (o === en || !o.alive || !o.rect) continue;
            const dx = o.rect.centerx - cx, dy = o.rect.centery - cy;
            if (dx * dx + dy * dy > tune.v6r_lance_r * tune.v6r_lance_r) continue;
            const add = n - stGet(o, 'rot');
            if (add > 0) { stApply(g, o, 'rot', add); spread++; g.particles.spray(cx, cy, Math.atan2(dy, dx), 0.15, 'spark', RB_COL, Math.round(5 * vfx()), 420, 0.3, 2, 0); }
          }
          if (spread) { g.floaters.add('SPREAD', cx, en.rect.top - 24, RB_COL, 0.7, { size: 14 }); fxRing(g, cx, cy, 8, tune.v6r_lance_r, 0.35, RB_COL, 2); }
        } else stApply(g, en, 'rot', tune.v6r_lance_clean);
        g.sfx('v6_rot');
      }
    },
    hitbox() { return null; },
  };
  SKILLS.rupture = {
    start(p, g) {
      const list = [];
      for (const en of g.enemies) { const n = en.alive && stGet(en, 'rot'); if (n > 0) list.push([en, n]); }
      if (!list.length) { // nothing rots yet: the nearest foe takes a first dose, and that bursts
        let best = null, bd = tune.v6r_lance_r * 1.5;
        for (const en of g.enemies) { if (!en.alive || !en.rect) continue; const d = Math.hypot(en.rect.centerx - p.rect.centerx, en.rect.centery - p.rect.centery); if (d < bd) { bd = d; best = en; } }
        if (best) list.push([best, 2]);
      }
      list.sort((a, b) => a[0].rect.centerx - b[0].rect.centerx);
      const s = st(g), m = p.dmgMult;
      list.forEach(([en, n], i) => { if (en.st) delete en.st.rot; s.rupt.push({ en, n, m, t: i * tune.v6r_rupt_gap, done: false }); });
      g.floaters.add('RUPTURE', p.rect.centerx, p.rect.top - 40, RB_COL, 1.0, { size: 18 });
      g.addShake(4); g.sfx('v6_burst');
    },
    hitbox() { return null; },
  };
  // Below v6r_need Rot it still bursts whatever rots, or doses the nearest foe; it then waits longer (trySkill: weak).

  // -------------------------------------------------------------- hooks
  on('runStart', g => {
    reset(g);
    TABLES.skulls.millstone.skills[1].cost = tune.v6m_sing_cost; TABLES.skulls.millstone.passive.max = tune.v6m_weight_max;
    TABLES.skulls.rotbeak.skills[1].cost = tune.v6r_need;
  });
  on('roomEnter', g => { reset(g); if (g.player) g.player.v6Drop = null; });
  on('respawn', g => reset(g));
  on('actionStart', (p, name) => { p.v6Got = false; if (name !== 'special' && p.v6Drop) p.v6Drop = null; });

  // Weight: +1 per chain-finisher hit or pogo hit (once per swing); Rot: +1 per Rotbeak melee hit.
  on('enemyHit', (g, en, out, died, src) => {
    const p = g.player; if (!p || src !== 'melee' || p.action !== 'attack') return;
    if (p.actionSkull === 'millstone' && !p.v6Got && (p.airAtk || p.comboStep === 2)) { p.v6Got = true; addWeight(g, 1); }
    else if (p.actionSkull === 'rotbeak' && !died) stApply(g, en, 'rot', 1);
  });

  on('update', (g, dt) => {
    if (!g.room || !g.player) return;
    stepFx(g, dt);
    const p = g.player, s = st(g);
    // Weight drains 1 per v6m_drain_s while no enemy is alive
    if (p.resGet('weight', 'millstone') > 0 && !g.enemies.some(e => e.alive)) {
      s.drainT += dt;
      if (s.drainT >= tune.v6m_drain_s) { s.drainT = 0; p.resAdd('weight', -1, tune.v6m_weight_max, 'millstone'); }
    } else s.drainT = 0;
    // Rot mirror: the room total, so trySkill's res gate and the HUD pips read it like any resource
    const rr = Math.min(6, roomRot(g)), cur = p.resGet('rot', 'rotbeak');
    if (rr !== cur) p.resAdd('rot', rr - cur, 6, 'rotbeak');
    if (s.lance) { s.lance.t += dt; if (s.lance.t > 0.16) s.lance = null; }
  });

  on('drawBack', (g, cam) => {
    const s = g.v6a; if (!s) return;
    for (const f of s.fx) {
      const x = f.x - cam;
      if (x < -300 || x > 1260) continue;
      if (f.k === 'cloud') {
        const k = Math.min(1, f.t / 0.25) * Math.min(1, (f.dur - f.t) / 0.5), w = tune.v6r_cloud_w;
        for (let i = 0; i < 6; i++) {
          const a = f.t * (0.6 + 0.1 * i) + i * 1.7 + f.seed;
          const px = x + (i - 2.5) / 2.5 * w * 0.38 + Math.cos(a) * 6, py = f.y - 22 - (i % 3) * 16 + Math.sin(a * 1.3) * 5;
          const sz = 56 + 14 * Math.sin(a * 0.7 + i);
          blit(puff(), px, py, sz * 1.2, sz, k);
        }
        glowAdd(x, f.y - 30, 70, RB_GLOW, 0.5 * k);
        // v0.7 look: a beaked plague mask surfaces in the miasma mid-life, rot bubbles swell and pop
        const mk = k * Math.sin(Math.PI * clamp01(f.t / f.dur)) * 0.55, my = f.y - 46 + Math.sin(f.t * 1.4) * 3;
        if (mk > 0.02) {
          ellipse([40, 60, 26], x - 15, my - 13, 30, 26, 0, 150 * mk);
          for (const s of [-1, 1]) circle([190, 230, 120], x + s * 6, my - 2, 3.6, 0, 200 * mk);
          poly([40, 60, 26], [[x - 4, my + 4], [x + 18, my + 14], [x - 2, my + 11]], 0, 150 * mk);
        }
        for (let i = 0; i < 5; i++) {
          const q = (f.t * 0.7 + hh(f.seed + i * 13)) % 1, bx = x + (hh(f.seed + i * 7) - 0.5) * w * 0.8, by = f.y - 4 - q * 30, br = 1.5 + 3.5 * q;
          if (q < 0.85) circle([170, 220, 110], bx, by, br, 1, 200 * k);
          else circle([200, 240, 150], bx, by, br + (q - 0.85) * 40, 1, 255 * k * (1 - q) / 0.15);
        }
      }
    }
  });

  on('drawFront', (g, cam) => {
    const s = g.v6a, p = g.player; if (!s || !p) return;
    for (const f of s.fx) {
      const x = f.x - cam, q = clamp01(f.t / Math.max(0.01, f.dur));
      if (x < -300 || x > 1260) continue;
      if (f.k === 'well' || f.k === 'core') {
        const sing = f.k === 'core', life = f.t < f.dur ? 1 : 0;
        if (!life) continue;
        const fade = Math.min(1, f.t / 0.12) * Math.min(1, (f.dur - f.t) / 0.15);
        // contracting rings: each one shrinks from the rim to the core on a loop (flattened onto the room plane)
        const n = sing ? 4 : 3, per = sing ? 0.5 : 0.4;
        for (let i = 0; i < n; i++) {
          const ph = ((f.t / per) + i / n) % 1, r = f.rad * (1 - ph);
          ellipse(sing ? [200, 205, 235] : MS_COL, x - r, f.y - r * 0.55, r * 2, r * 1.1, sing ? 3 : 2, 200 * fade * ph);
        }
        // v0.7 look: gravel and dust streaks spiral inward along the pull (deterministic, no particles)
        const arms = sing ? 14 : 10;
        for (let i = 0; i < arms; i++) {
          const ph = (f.t * (sing ? 1.6 : 1.2) + hh(f.seed + i * 5)) % 1, r = f.rad * (1 - ph) * 0.95 + 10, ang = i * 2.399 + f.seed + ph * (sing ? 2.4 : 1.4);
          const ca = Math.cos(ang), sa = Math.sin(ang) * 0.55, tl = 10 + 14 * (1 - ph);
          const p0 = [x + ca * r, f.y + sa * r], p1 = [x + Math.cos(ang - 0.25) * (r + tl), f.y + Math.sin(ang - 0.25) * 0.55 * (r + tl)];
          line(i % 3 ? MS_DUST : [210, 215, 240], p1, p0, i % 3 ? 1.2 : 1.8, 190 * fade * Math.min(1, ph * 3));
          if (i % 3 === 0) blit(stoneSprite(), p0[0], p0[1], 8, 7, fade * Math.min(1, ph * 3));
        }
        // core: a dark lens with a pale rim; Singularity adds a spinning accretion band and orbiting stones
        const cr = sing ? 16 + 10 * q : 10;
        glowAdd(x, f.y, sing ? 90 : 60, sing ? [60, 64, 110] : [44, 48, 80], fade);
        if (sing) {
          ellipse([20, 20, 34], x - cr * 2.4, f.y - cr * 0.7, cr * 4.8, cr * 1.4, 0, 150 * fade);
          for (let i = 0; i < 3; i++) { const a0 = f.t * (4 + 4 * q) + i * 2.094; arc([220, 225, 255], x - cr * 2.1, f.y - cr * 0.6, cr * 4.2, cr * 1.2, a0, a0 + 1.1, 2, 200 * fade); }
        }
        circle([16, 16, 26], x, f.y, cr, 0, 230 * fade);
        circle(sing ? [210, 215, 240] : MS_COL, x, f.y, cr + 2, 2, 220 * fade);
        arc([235, 238, 255], x - cr - 1, f.y - cr - 1, cr * 2 + 2, cr * 2 + 2, Math.PI * 1.1, Math.PI * 1.7, 1.5, 200 * fade);
        if (sing) for (let i = 0; i < 6; i++) {
          const a = f.t * (3 + q * 6) + i * Math.PI / 3, rr = (60 - 40 * q) + 6 * Math.sin(i + f.t * 4);
          blit(stoneSprite(), x + Math.cos(a) * rr, f.y + Math.sin(a) * rr * 0.6, 14, 12, fade);
        }
      } else if (f.k === 'ring') {
        const rr = f.r0 + (f.r1 - f.r0) * easeOut(q);
        if (f.col === MS_COL || f.col[0] === 210) { // Millstone: a flattened ground shock with chevrons pointing inward
          ellipse(f.col, x - rr, f.y - rr * 0.32, rr * 2, rr * 0.64, Math.max(1, f.lw * (1 - q)), 230 * (1 - q));
          for (const s of [-1, 1]) for (let j = 0; j < 2; j++) {
            const cx = x + s * (rr - 6 - j * 12), w = 5;
            lines([225, 230, 255], false, [[cx + s * w, f.y - w], [cx, f.y], [cx + s * w, f.y + w]], 2, 220 * (1 - q) * (j ? 0.6 : 1));
          }
        } else circle(f.col, x, f.y, rr, Math.max(1, f.lw * (1 - q)), 230 * (1 - q));
      } else if (f.k === 'vial') {
        const a = Math.atan2(f.vy, f.vx) + f.t * 10;
        const c = Math.cos(a), sn = Math.sin(a);
        glowAdd(x, f.y, 26, RB_GLOW, 0.8);
        for (let i = 1; i <= 3; i++) circle(RB_COL, x - f.vx * 0.02 * i, f.y - f.vy * 0.02 * i + i * 2, 2.4 - i * 0.5, 0, 200 - i * 50); // drip trail
        circle([26, 15, 18], x, f.y, 7.2, 0, 255);
        circle([200, 220, 200], x, f.y, 6, 0, 200); circle(RB_COL, x, f.y + 1.2, 4.6, 0, 255);
        circle([230, 250, 200], x - 2, f.y - 2, 1.2, 0, 230);
        line([26, 15, 18], [x + c * 5, f.y + sn * 5], [x + c * 10, f.y + sn * 10], 5, 255);
        line([200, 220, 200], [x + c * 5, f.y + sn * 5], [x + c * 10, f.y + sn * 10], 3, 230);
        line([120, 90, 60], [x + c * 10, f.y + sn * 10], [x + c * 12.5, f.y + sn * 12.5], 3.4, 255);
      } else if (f.k === 'bloom') {
        const t = f.t - f.delay; if (t < 0) continue;
        const k = clamp01(t / 0.55), R0 = f.big ? 46 : 30;
        if (k < 0.2) { // swell
          const u = k / 0.2, r = 6 + (f.big ? 10 : 6) * u;
          glowAdd(x, f.y, r * 3, RB_GLOW, 0.6 + 0.4 * u);
          circle([40, 60, 26], x, f.y, r + 1.5, 0, 230); circle(RB_COL, x, f.y, r, 0, 240); circle([220, 245, 190], x - r * 0.3, f.y - r * 0.35, r * 0.3, 0, 230);
          continue;
        }
        const u = (k - 0.2) / 0.8, r = R0 * easeOut(u);
        glowAdd(x, f.y, r * 2.2 + 10, RB_GLOW, 1 - u);
        circle(RB_COL, x, f.y, r, Math.max(1, 4 * (1 - u)), 220 * (1 - u));
        for (let i = 0; i < 7; i++) { // splatter petals thrown out radially, droplets arc and fall
          const a = i * 0.8976 + (f.x % 7), d = r * 0.75, px = x + Math.cos(a) * d, py = f.y + Math.sin(a) * d;
          G.save(); G.translate(px, py); G.rotate(a);
          ellipse(i % 2 ? RB_COL : [110, 160, 60], -r * 0.22, -2.4 * (1 - u) - 1, r * 0.44, 4.8 * (1 - u) + 2, 0, 210 * (1 - u));
          G.restore();
          const dx = x + Math.cos(a) * (r * 1.1 + 10 * u), dy = f.y + Math.sin(a) * r * 1.1 + 40 * u * u;
          circle([180, 230, 110], dx, dy, 2.2 * (1 - u) + 0.6, 0, 230 * (1 - u));
        }
        circle([220, 245, 190], x, f.y, r * 0.3 * (1 - u), 0, 220 * (1 - u));
      }
    }
    if (s.lance) { // beak lance: a tapering bone spike, speed lines along it, a venom splash at the tip
      const L = s.lance, k = 1 - L.t / 0.16, d = Math.sign(L.x1 - L.x0) || 1, x0 = L.x0 - cam, x1 = L.x1 - cam + d * 12;
      for (const o of [-9, 8]) line([225, 215, 190], [x0 + d * 8, L.y + o], [x1 - d * 18, L.y + o * 0.6], 1, 140 * k);
      poly([26, 15, 18], [[x0, L.y - 5], [x1 + d * 2, L.y], [x0, L.y + 5]], 0, 255 * k);
      poly([232, 220, 196], [[x0, L.y - 3.6], [x1, L.y], [x0, L.y + 3.6]], 0, 255 * k);
      poly([184, 168, 140], [[x0, L.y], [x1, L.y], [x0, L.y + 3.6]], 0, 255 * k);
      poly(RB_COL, [[x1 + d * 2, L.y], [x1 - d * 12, L.y - 2.6], [x1 - d * 12, L.y + 2.6]], 0, 255 * k);
      glowAdd(x1, L.y, 30, RB_GLOW, k);
      for (let i = 0; i < 4; i++) { const a = (d > 0 ? 0 : Math.PI) + (i - 1.5) * 0.5, rr = 6 + 14 * (1 - k); circle([180, 230, 110], x1 + Math.cos(a) * rr, L.y + Math.sin(a) * rr, 1.8 * k + 0.5, 0, 230 * k); }
    }
    // Heavy Drop plunge: a slate streak above the falling body, stone motes shed upward
    if (p.v6Drop && p.v6Drop.ph === 'plunge' && p.action === 'special') {
      const cx = p.rect.centerx - cam, top = p.rect.top;
      for (let i = 0; i < 3; i++) line(i === 1 ? [225, 230, 255] : MS_COL, [cx + (i - 1) * 7, top - 70 + i * 8], [cx + (i - 1) * 5, top + 6], i === 1 ? 2 : 4, 120 - i * 20);
      for (let i = 0; i < 4; i++) { const q = (g.time * 4 + i * 0.25) % 1; blit(stoneSprite(), cx + (hh(i * 3 + 1) - 0.5) * 20, top - q * 50, 7, 6, 0.8 * (1 - q)); }
    }
    // Millstone worn: Weight stones circling above the head
    const key = g.skulls && g.skulls[g.skullIdx];
    if (key === 'millstone' && !p.dead) {
      const n = p.resGet('weight', 'millstone');
      for (let i = 0; i < n; i++) {
        const a = g.time * 1.6 + i * 2.094;
        blit(stoneSprite(), p.rect.centerx - cam + Math.cos(a) * 18, p.rect.top - 14 + Math.sin(a) * 4, 12, 10, 0.9);
      }
    } else if (key === 'rotbeak' && !p.dead && vrand() < 0.15 * vfx()) {
      g.particles.p.push([p.rect.centerx + p.facing * 10, p.rect.y + 10, p.facing * 10, -20, 0.6, 0.6, RB_COL, 1.5, -30]);
    }
  });
})();
