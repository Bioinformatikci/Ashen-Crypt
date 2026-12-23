// PROTOTYPE - NOT FOR PRODUCTION
// Question: does one more skill per skull (Wanderer, Shade, Warden, Wick, Hush, Gravedigger) deepen the fight?
// Date: 2026-12-22
'use strict';
// Slot 1 (W) of the six old skulls. Each answers what its Q lacks:
//   Wanderer  Cinder Rise   a climbing cut that takes light foes up with him (Q strikes ahead)
//   Shade     Gloam Mark    a thrown knife that marks; Phantom Dash through the mark bursts it and is ready again
//   Warden    Bulwark Rush  a guarded charge that carries light foes along (Q strikes where he stands)
//   Wick      Backdraft     a blast that throws foes back and him away; it feeds a burning Pyre Bloom
//   Hush      Second Toll   for a moment every blow is kept, then all of them ring again (Q's counter counts)
//   Gravedigger Headstone   cover that stops shots and small foes; a blow or a pillar of Q topples it
// Running state: g.ska = { mark, toll, fx }. Projectile-like things live in g.projectiles (cleared with the room).

Object.assign(CONFIG, {
  ska_rise_dmg: { value: 1.7, min: 0, max: 4, step: 0.1 },        // Cinder Rise: x skull damage
  ska_rise_vy: { value: 740, min: 200, max: 1200, step: 10 },     // px/s upward
  ska_rise_vx: { value: 130, min: 0, max: 500, step: 10 },        // px/s forward
  ska_rise_lift: { value: 640, min: 0, max: 1200, step: 10 },     // px/s, light foes thrown up
  ska_knife_dmg: { value: 8, min: 0, max: 40, step: 1 },          // Gloam Mark: the knife
  ska_knife_speed: { value: 760, min: 200, max: 1500, step: 10 }, // px/s
  ska_knife_life: { value: 0.6, min: 0.1, max: 2, step: 0.05 },   // s in the air
  ska_mark_time: { value: 4, min: 0.5, max: 10, step: 0.5 },      // s the mark lasts
  ska_mark_burst: { value: 30, min: 0, max: 100, step: 1 },       // damage when the dash goes through it
  ska_rush_wind: { value: 0.14, min: 0, max: 0.6, step: 0.01 },   // Bulwark Rush: s of bracing
  ska_rush_time: { value: 0.42, min: 0.1, max: 1, step: 0.02 },   // s of running
  ska_rush_speed: { value: 520, min: 100, max: 1000, step: 10 },  // px/s
  ska_rush_dmg: { value: 0.6, min: 0, max: 3, step: 0.05 },       // x skull damage, on contact
  ska_rush_end: { value: 0.8, min: 0, max: 3, step: 0.05 },       // x skull damage, the shove at the end
  ska_rush_guard: { value: 0.5, min: 0, max: 1, step: 0.05 },     // share of a frontal hit that gets through
  ska_rush_stun: { value: 0.8, min: 0, max: 3, step: 0.1 },       // s, light foes rammed into a wall
  ska_draft_dmg: { value: 22, min: 0, max: 80, step: 1 },         // Backdraft: blast damage
  ska_draft_reach: { value: 130, min: 40, max: 300, step: 5 },    // px ahead
  ska_draft_throw: { value: 460, min: 0, max: 1000, step: 10 },   // px/s, light foes thrown back
  ska_draft_hop: { value: 330, min: 0, max: 800, step: 10 },      // px/s, his own leap away
  ska_draft_iframes: { value: 0.2, min: 0, max: 0.6, step: 0.02 },// s untouchable as it goes off
  ska_draft_burn: { value: 1, min: 0, max: 5, step: 1 },          // Burn stacks
  ska_toll_time: { value: 2.6, min: 0.5, max: 6, step: 0.1 },     // Second Toll: s it listens
  ska_toll_k: { value: 0.5, min: 0, max: 1.5, step: 0.05 },       // share of the kept damage that rings again
  ska_toll_cap: { value: 60, min: 0, max: 200, step: 5 },         // at most, per foe (x damage multiplier)
  ska_stone_life: { value: 4.5, min: 1, max: 12, step: 0.5 },     // Headstone: s it stands
  ska_stone_hp: { value: 4, min: 1, max: 12, step: 1 },           // shots it stops
  ska_stone_dmg: { value: 42, min: 0, max: 120, step: 1 },        // damage when it falls on something
  ska_stone_reach: { value: 84, min: 30, max: 200, step: 2 },     // px it covers when it falls
});

Object.assign(TABLES.skulls.wanderer, { skills: [{ id: 'cinderrise', name: 'Cinder Rise', desc: 'A climbing cut. Light foes rise with you.', dur: 0.46 }] });
Object.assign(TABLES.skulls.shade, { skills: [{ id: 'gloammark', name: 'Gloam Mark', desc: 'Mark a foe. Dash through it: a burst, and the dash is ready again.', dur: 0.24 }] });
Object.assign(TABLES.skulls.warden, { skills: [{ id: 'bulwark', name: 'Bulwark Rush', desc: 'A guarded charge that carries light foes along.', dur: 0.8 }] });
Object.assign(TABLES.skulls.wick, { skills: [{ id: 'backdraft', name: 'Backdraft', desc: 'Blast foes back and leap away. Feeds Pyre Bloom.', dur: 0.42 }] });
Object.assign(TABLES.skulls.hush, { skills: [{ id: 'secondtoll', name: 'Second Toll', desc: 'Your next blows are kept, then ring again at once.', dur: 0.28 }] });
Object.assign(TABLES.skulls.gravedigger, { skills: [{ id: 'headstone', name: 'Headstone', desc: 'Raise cover. Strike it to topple it on foes.', dur: 0.4 }] });

(() => {
  // -------------------------------------------------------------- helpers
  const st = g => g.ska || (g.ska = { mark: null, toll: null, fx: [] });
  const reset = g => { g.ska = { mark: null, toll: null, fx: [] }; if (g.player) g.player.skaRush = null; };
  on('runStart', reset); on('roomEnter', reset); on('respawn', reset); on('playerDied', reset);
  const doing = (p, id) => !!p && p.action === 'special' && p.skillId === id;
  const small = en => !en.boss_name && !(en.t && en.t.poise) && en.rect.h <= 64;
  const movable = en => en.alive && en.pos && typeof en.pos.x === 'number' && Object.prototype.hasOwnProperty.call(en, 'rect');
  /** A hostile shot small enough to be stopped by a shield or a stone (never waves, fires or boss bodies). */
  const shot = pr => pr && pr.alive && !pr.friendly && !pr.harmless && pr.pos && pr.vel && typeof pr.vel.x === 'number' && pr.dmg > 0 && pr.rect && pr.rect.w <= 44 && pr.rect.h <= 44;
  const none = () => null;
  /** A drawn effect: sheet, element, frames a..b, place, facing, seconds; back: under the figures. */
  function fx(g, sheet, el, a, b, x, y, f, dur, o) { st(g).fx.push(Object.assign({ sheet, el, a, b, x, y, f, dur, t: 0, back: false, up: 1 }, o)); }
  /** Holds the hero at vx (px/s) this step: cancels the ramp Player.update applies right after a skill's update. */
  function drive(p, dt, vx) {
    if (p.hurtT > 0 || p.dead) return;
    const k = p._kd, dir = k ? (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0) : 0, f = Math.sign(vx) || 1;
    const acc = !p.onGround ? tune.pf_air_accel : dir === 0 ? tune.pf_ground_decel : dir !== f ? tune.pf_turn_accel : tune.pf_ground_decel;
    p.vel.x = vx + f * acc * dt;
  }
  /** Ground under x no deeper than `drop` px below the hero's feet, or null. */
  function floorAt(g, p, x, drop) {
    if (x < 8 || x > g.room.width - 8) return null;
    const y = groundBelow(x, p.rect.bottom - 8, g.room.solids, 1e9); return y - p.rect.bottom <= drop ? y : null;
  }
  function breakShot(g, pr) {
    pr.alive = false; g.sfx('block'); g.particles.star(pr.pos.x, pr.pos.y, 14, 0.08, [255, 236, 200]);
    g.particles.spray(pr.pos.x, pr.pos.y, pr.vel.x > 0 ? Math.PI : 0, 0.8, 'spark', [230, 225, 210], 5, 300, 0.2, 2, 500);
  }

  // -------------------------------------------------------------- Wanderer: Cinder Rise
  const RISE0 = 0.08, RISE1 = 0.34;
  SKILLS.cinderrise = {
    start(p) { p.skaUp = false; },
    update(p, dt, g) {
      if (p.dead || p.hurtT > 0 || p.actionT < RISE0) return;
      if (!p.skaUp) {
        p.skaUp = true; p.vel.y = -tune.ska_rise_vy; p.onGround = false; p.coyote = 0;
        const fy = floorAt(g, p, p.rect.centerx, 30); if (fy !== null) fx(g, 'burst', 'fire', 2, 6, p.rect.centerx, fy + 2, p.facing, 0.3, { back: true });
        g.sfx('fireball'); g.sfx('attack2');
      }
      if (p.actionT < RISE1) {
        drive(p, dt, p.facing * tune.ska_rise_vx);
        if (vrand() < 0.8) sp_spark(g, p.rect.centerx + vuniform(-10, 10), p.rect.bottom - vuniform(0, 14), vuniform(-30, 30), vuniform(20, 90), 0.4, vrand() < 0.5 ? PAL.EMBER : PAL.GOLD, 3, -60);
      }
    },
    hitbox(p, t, s) {
      if (t < RISE0 || t > RISE1 || p.hurtT > 0) return null;
      const w = 66, r = p.rect; return [new R(p.facing > 0 ? r.centerx - 8 : r.centerx + 8 - w, r.bottom - 88, w, 88), s.dmg * tune.ska_rise_dmg * p.dmgMult];
    },
  };

  // -------------------------------------------------------------- Shade: Gloam Mark
  class ska_Knife {
    constructor(x, y, dir, dmg) { this.pos = { x, y }; this.vel = { x: dir * tune.ska_knife_speed, y: 0 }; this.dir = dir; this.dmg = dmg; this.t = 0; this.alive = true; this.friendly = true; }
    get rect() { return new R(Math.trunc(this.pos.x - 10), Math.trunc(this.pos.y - 6), 20, 12); }
    update(dt, solids, player, g) {
      this.t += dt; this.pos.x += this.vel.x * dt; const r = this.rect;
      for (const en of g.enemies) if (en.alive && r.colliderect(hurtBox(en))) {
        this.alive = false; const died = sp_damage(g, en, this.dmg, this.pos.x - this.dir * 30, SK('shade').color);
        if (!died && en.alive) { st(g).mark = { en, t: tune.ska_mark_time }; g.sfx('stance'); fx(g, 'ring', 'blue', 1, 3, en.rect.centerx, en.rect.centery, 1, 0.2); }
        return;
      }
      if (this.t >= tune.ska_knife_life || sp_solid(r, solids)) { this.alive = false; g.particles.burst(this.pos.x, this.pos.y, SK('shade').color, 6, 120, 0.3, 2, 0); }
    }
    draw(cam) {
      if (!pv_ready()) return; const x = this.pos.x - cam, y = this.pos.y;
      for (let i = 1; i < 6; i++) { G.fillStyle = PV_RAMP.blue[i < 3 ? 3 : i < 5 ? 1 : 0]; pv_sq(x - this.dir * (6 + i * 6), y, i < 3 ? 2 : 1); }
      pv_bit('shardR', x, y, this.dir);
    }
  }
  SKILLS.gloammark = {
    start(p) { p.skaThrown = false; },
    update(p, dt, g) {
      if (p.skaThrown || p.dead || p.actionT < 0.06) return; p.skaThrown = true; if (p.hurtT > 0) return;
      const x = p.facing > 0 ? p.rect.right : p.rect.left; g.sfx('attack');
      g.projectiles.push(new ska_Knife(x, p.rect.bottom - 30, p.facing, tune.ska_knife_dmg * sp_mult(p)));
    },
    hitbox: none,
  };
  on('enemyHit', (g, en, out, died, src) => {
    const p = g.player, S = st(g); if (!p || !en || !en.rect) return;
    if (src === 'special' && doing(p, 'cinderrise') && !died && !en.blocked && small(en) && en.vel) { en.vel.y = -tune.ska_rise_lift; en.vel.x = p.facing * tune.ska_rise_vx; }
    if (src === 'special' && p.dashing && S.mark && S.mark.en === en) {
      S.mark = null; p.specialCd = 0; // once per mark: the knife has its own wait
      const x = en.rect.centerx, y = en.rect.centery;
      fx(g, 'spark', 'blue', 2, 6, x, y, 1, 0.3); fx(g, 'slash', 'blue', 2, 8, x, y, -p.facing, 0.26); g.sfx('resonance'); g.addTrauma(0.2);
      g.floaters.add('GLOAM', x, en.rect.top - 34, SK('shade').color, 0.8, { size: 15 });
      if (!died) sp_damage(g, en, tune.ska_mark_burst * sp_mult(p), p.rect.centerx, SK('shade').color, 'projectile');
    }
    const T = S.toll; // Second Toll keeps what Hush's own blows do
    if (T && !en.blocked && p.skull.key === 'hush' && (src === 'melee' || src === 'parry' || src === 'special')) T.kept.set(en, (T.kept.get(en) || 0) + out);
  });

  // -------------------------------------------------------------- Warden: Bulwark Rush
  const rushing = p => doing(p, 'bulwark') && !!p.skaRush && !p.skaRush.done;
  const fromFront = (p, x) => (x - p.rect.centerx) * p.facing >= 0;
  on('playerPoise', p => (rushing(p) ? true : undefined));
  on('playerTakeDamage', (v, p, x) => (rushing(p) && fromFront(p, x) ? v * tune.ska_rush_guard : undefined));
  function rushEnd(p, g, wall) {
    const R0 = p.skaRush, f = p.facing, dmg = SK('warden').dmg * tune.ska_rush_end * sp_mult(p); R0.done = true;
    p.vel.x = 0; p.actionDur = p.actionT + 0.2; R0.endT = p.actionT;
    for (const en of R0.hit) if (en.alive && (en === R0.body || R0.carry.has(en))) {
      const died = g.damageEnemy(en, dmg, p.rect.centerx, 'special', { color: SK('warden').color });
      if (!died && en.alive && small(en) && !en.blocked) { if (wall) st_stun(en, tune.ska_rush_stun); else if (en.vel) { en.vel.x = f * 380; en.vel.y = -200; } }
    }
    const x = p.rect.centerx + f * 34;
    if (wall || R0.hit.size) { fx(g, 'jab', 'ivory', 1, 6, x - f * 14, p.rect.centery, f, 0.28); g.addShake(wall ? 9 : 6); g.sfx('slam'); } else g.sfx('dodge');
    const fy = floorAt(g, p, p.rect.centerx, 20); if (fy !== null) for (const d of [-1, 1]) fx(g, 'puff', 'dust', 0, 3, p.rect.centerx + f * 22 + d * 14, fy, d, 0.3, { back: true });
  }
  SKILLS.bulwark = {
    start(p, g) { p.skaRush = { hit: new Set(), carry: new Set(), body: null, done: false, ran: false, endT: 0 }; g.sfx('stance'); },
    update(p, dt, g) {
      const Q = p.skaRush, f = p.facing; if (!Q || Q.done || p.dead) return;
      const box = new R(f > 0 ? p.rect.right - 6 : p.rect.left - 28, p.rect.top + 2, 34, p.rect.h - 4);
      for (const pr of g.projectiles) if (shot(pr) && pr.vel.x * f <= 0 && box.colliderect(pr.rect)) breakShot(g, pr);
      if (p.actionT < tune.ska_rush_wind) return;
      if (p.actionT > tune.ska_rush_wind + tune.ska_rush_time) return rushEnd(p, g, false);
      if (Q.ran && Math.abs(p.vel.x) < 1) return rushEnd(p, g, true); // the wall stopped him
      const ax = p.rect.centerx + f * 44;
      if (p.onGround && ax > 8 && ax < g.room.width - 8 && floorAt(g, p, ax, 6) === null && !sp_solid(new R(f > 0 ? p.rect.right : p.rect.left - 32, p.rect.top, 32, p.rect.h - 4), g.room.solids)) return rushEnd(p, g, false); // never over a ledge
      if (!Q.ran) g.sfx('dodge');
      Q.ran = true; drive(p, dt, f * tune.ska_rush_speed);
      for (const en of g.enemies) {
        if (!en.alive || Q.hit.has(en) || !box.colliderect(hurtBox(en))) continue;
        Q.hit.add(en); const died = g.damageEnemy(en, SK('warden').dmg * tune.ska_rush_dmg * sp_mult(p), p.rect.centerx, 'special', { color: SK('warden').color });
        if (died || !en.alive) continue;
        if (small(en) && movable(en) && !en.blocked) Q.carry.add(en); else { Q.body = en; return rushEnd(p, g, false); }
      }
      for (const en of Q.carry) if (en.alive && movable(en)) { // held against the shield; walls still stop them
        const want = (f > 0 ? p.rect.right + 4 : p.rect.left - 4 - en.rect.w) + f * tune.ska_rush_speed * dt, dx = want - en.pos.x;
        if (Math.abs(dx) < 90) moveAndCollide(en.rect, en.pos, { x: dx, y: 0 }, 1, g.room.solids); if (en.vel) en.vel.x = 0;
        if (Math.abs(dx) < 90 && Math.abs(want - en.pos.x) > 14) return rushEnd(p, g, true); // rammed into a wall
      }
      if (p.onGround && vrand() < 0.5) g.particles.burst(p.rect.centerx - f * 12, p.rect.bottom - 3, [142, 130, 136], 1, 90, 0.35, 3, 200);
    },
    hitbox: none,
  };

  // -------------------------------------------------------------- Wick: Backdraft
  SKILLS.backdraft = {
    start(p) { p.skaBlown = false; p.skaHop = 0; },
    update(p, dt, g) {
      if (p.dead || p.hurtT > 0 || p.actionT < 0.08) return;
      const f = p.facing, r = p.rect;
      if (!p.skaBlown) {
        p.skaBlown = true; const w = tune.ska_draft_reach, x0 = r.centerx, box = new R(f > 0 ? x0 - 14 : x0 + 14 - w, r.bottom - 78, w, 82), dmg = tune.ska_draft_dmg * sp_mult(p);
        for (const en of g.enemies) if (en.alive && box.colliderect(hurtBox(en))) {
          const died = g.damageEnemy(en, dmg, x0 - f * 20, 'special', { color: PAL.EMBER }); if (died || !en.alive || en.blocked) continue;
          if (tune.ska_draft_burn > 0) st_apply(g, en, 'burn', tune.ska_draft_burn, 'wick');
          if (small(en) && en.vel) { en.vel.x = f * tune.ska_draft_throw; en.vel.y = -160; }
        }
        for (const pr of g.projectiles) if (pr instanceof sp_PyrePatch && pr.alive && !pr.skaFed && box.inflate(120, 40).colliderect(pr.rect)) { // the fire already on the floor takes the draught: it burns on
          pr.skaFed = true; pr.t = Math.min(pr.t, 0.2); pr.tickT = Math.min(pr.tickT, 0.05); fx(g, 'breath', 'fire', 1, 4, pr.x0 + pr.w / 2, pr.y + 2, f, 0.4, { back: true });
        }
        p.iframes = Math.max(p.iframes, tune.ska_draft_iframes);
        p.skaHop = floorAt(g, p, x0 - f * 100, 60) !== null && floorAt(g, p, x0 - f * 50, 60) !== null ? 1 : 0; // no leap into a pit
        p.vel.y = -300; p.onGround = false;
        fx(g, 'breath', 'fire', 1, 4, x0 + f * 66, r.bottom + 2, f, 0.36, { back: true }); fx(g, 'jab', 'fire', 1, 5, x0 + f * 16, r.centery, f, 0.24);
        g.particles.burst(x0 + f * 50, r.centery, PAL.EMBER, 18, 280, 0.5, 3, 100); g.addShake(5); g.sfx('pyre_bloom');
      }
      if (p.skaHop && p.actionT < 0.36) drive(p, dt, -f * tune.ska_draft_hop);
    },
    hitbox: none,
  };

  // -------------------------------------------------------------- Hush: Second Toll
  SKILLS.secondtoll = {
    start(p, g) {
      p.sp_parried = true; // this is not the Still Hour's stance
      st(g).toll = { t: tune.ska_toll_time, max: tune.ska_toll_time, kept: new Map() };
      fx(g, 'ring', 'gold', 1, 3, p.rect.centerx, p.rect.top - 20, 1, 0.25); g.sfx('stance');
    },
    hitbox: none,
  };
  function toll(g, T) {
    const p = g.player, cap = tune.ska_toll_cap * p.dmgMult; let n = 0; st(g).toll = null; // closed first: what rings is not kept again
    for (const [en, kept] of T.kept) {
      if (!en.alive || !en.rect || !g.enemies.includes(en)) continue; n++;
      const x = en.rect.centerx, y = en.rect.centery; fx(g, 'spark', 'gold', 2, 6, x, y, 1, 0.36); fx(g, 'ring', 'gold', 1, 3, x, y, 1, 0.3, { back: true });
      g.damageEnemy(en, Math.min(cap, kept * tune.ska_toll_k), p.rect.centerx, 'echo', { color: SK('hush').color });
    }
    fx(g, 'ring', 'gold', 1, 3, p.rect.centerx, p.rect.top - 20, 1, 0.3); g.sfx(n ? 'v6_knell' : 'stance');
    if (n) { g.hitstop = Math.max(g.hitstop, tune.pf_hitstop_heavy); g.addShake(5); }
  }

  // -------------------------------------------------------------- Gravedigger: Headstone
  class ska_Stone {
    constructor(x, y, dmg, face) { this.face = face; this.x = x; this.y = y; this.dmg = dmg; this.t = 0; this.left = tune.ska_stone_life; this.hp = tune.ska_stone_hp; this.fall = 0; this.dir = 1; this.shake = 0; this.alive = true; this.friendly = true; this.seed = vrandint(0, 1) * 2; }
    get rect() { return new R(Math.trunc(this.x - 16), Math.trunc(this.y - 58), 32, 58); }
    crumble(g) {
      this.alive = false; g.sfx('dig'); fx(g, 'cloud', 'earth', 2, 5, this.x, this.y + 2, 1, 0.35);
      g.particles.burst(this.x, this.y - 26, PAL.GROUND_EDGE, 14, 240, 0.6, 3, 900);
    }
    topple(g, dir) { this.fall = 0.0001; this.dir = dir; g.sfx('v6_snap'); }
    update(dt, solids, p, g) {
      this.t += dt; this.shake = Math.max(0, this.shake - dt);
      if (this.fall > 0) {
        const was = this.fall; this.fall += dt;
        if (was < 0.12 && this.fall >= 0.12) {
          const w = tune.ska_stone_reach, box = new R(this.dir > 0 ? this.x - 12 : this.x + 12 - w, this.y - 46, w, 50);
          for (const en of g.enemies) if (en.alive && box.colliderect(hurtBox(en))) g.damageEnemy(en, this.dmg, this.x - this.dir * 20, 'special', { color: SK('gravedigger').color });
          g.addShake(8); g.sfx('slam'); for (const d of [-1, 1]) fx(g, 'cloud', 'earth', 1, 5, this.x + this.dir * w * 0.5 + d * 30, this.y + 2, d, 0.36);
          g.particles.burst(this.x + this.dir * w * 0.5, this.y - 6, PAL.GROUND_EDGE, 16, 300, 0.6, 3, 900);
        }
        if (this.fall > 0.55) this.crumble(g); return;
      }
      if (this.t < 0.12) return;
      this.left -= dt; const r = this.rect;
      for (const pr of g.projectiles) if (shot(pr) && r.colliderect(pr.rect)) { breakShot(g, pr); this.shake = 0.15; if (--this.hp <= 0) return this.crumble(g); }
      if (p && !p.dead && p.action === 'attack' && this.t > 0.25) { const h = p.hitbox(); if (h && h[0].colliderect(r)) return this.topple(g, p.facing); }
      for (const pr of g.projectiles) if (pr instanceof sp_Pillar && pr.erupted && pr.t - pr.delay < 0.2 && Math.abs(pr.x - this.x) < 40) return this.topple(g, this.x >= pr.fromX ? 1 : -1);
      for (const en of g.enemies) { // as it rises it throws small ones to the far side; then they are held back, and wear it down; big ones walk through it
        if (!en.alive || !en.rect || !r.colliderect(en.rect)) continue;
        if (!small(en)) return this.crumble(g);
        if (st_flyer(en) || !movable(en)) continue;
        const nx = (this.t < 0.25 ? this.face < 0 : en.rect.centerx < this.x) ? r.left - en.rect.w : r.right; moveAndCollide(en.rect, en.pos, { x: nx - en.pos.x, y: 0 }, 1, solids); this.left -= dt; this.shake = 0.05;
      }
      if (this.left <= 0) this.crumble(g);
    }
    draw(cam) {
      if (!pv_ready() || !this.fall && this.left < 0.6 && Math.floor(this.left * 14) & 1) return; // blinks before it goes
      const im = PX_IMG['fx-stones.png'], u = PV_U, h = Math.round(40 * Math.min(1, this.t / 0.12)), x = Math.round(this.x - cam + (this.shake > 0 ? (Math.floor(this.shake * 40) & 1 ? 1.5 : -1.5) : 0));
      G.save(); G.imageSmoothingEnabled = false; G.translate(x, this.y); if (this.fall > 0) { G.scale(this.dir, 1); if (this.fall >= 0.12) { G.translate(-6, 0); G.rotate(Math.PI / 2); G.translate(-20, 0); } else G.translate(6, 0); }
      G.drawImage(im, this.seed * 27, 0, 27, h, -13 * u, -h * u + (this.fall >= 0.12 ? 0 : 1), 27 * u, h * u); G.restore();
      if (this.t < 0.3) for (const d of [-1, 1]) pv('puff', 'earth', pv_f(this.t / 0.3, 0, 3), this.x - cam + d * (18 + this.t * 50), this.y, d);
    }
  }
  SKILLS.headstone = {
    start(p) { p.skaSet = false; },
    update(p, dt, g) {
      if (p.skaSet || p.dead || p.actionT < 0.16) return; p.skaSet = true; if (p.hurtT > 0) return;
      let x = p.rect.centerx + p.facing * 50, y = floorAt(g, p, x, 150);
      if (y !== null && sp_solid(new R(x - 14, y - 56, 28, 52), g.room.solids)) y = null; // a wall ahead: raise it where he stands
      if (y === null) { x = p.rect.centerx; y = floorAt(g, p, x, 400); }
      if (y === null) { p.skillCd[1] = 0; g.sfx('deny'); return; }
      for (const pr of g.projectiles) if (pr instanceof ska_Stone && pr.alive) pr.crumble(g); // one at a time
      g.projectiles.push(new ska_Stone(x, y, tune.ska_stone_dmg * sp_mult(p), p.facing)); g.sfx('upheaval'); g.addShake(4);
    },
    hitbox: none,
  };

  // -------------------------------------------------------------- clocks
  on('update', (g, dt) => {
    const S = st(g), M = S.mark, T = S.toll, p = g.player;
    if (M && ((M.t -= dt) <= 0 || !M.en.alive)) S.mark = null;
    if (T && !p.dead && (T.t -= dt) <= 0) toll(g, T);
    for (const f of S.fx) f.t += dt; keepIf(S.fx, f => f.t < f.dur);
  });

  // -------------------------------------------------------------- drawing
  const drawFx = (g, cam, back) => { for (const f of st(g).fx) if (f.back === back) pv(f.sheet, f.el, pv_f(f.t / f.dur, f.a, f.b), f.x - cam, f.y, f.f, 1, PV_U, f.up); };
  on('drawBack', (g, cam) => { if (pv_ready()) drawFx(g, cam, true); });
  on('drawFront', (g, cam) => {
    const p = g.player, S = st(g); if (!p || !pv_ready()) return;
    drawFx(g, cam, false);
    const x = p.rect.centerx - cam, f = p.facing, t = p.actionT;
    if (doing(p, 'cinderrise') && t >= RISE0 && t < 0.42) { // the burning cut climbs with him
      pv('slash', 'fire', pv_f((t - RISE0) / 0.34, 2, 8), x + f * 26, p.rect.top + 4, f, 1, PV_U, -1);
      for (let i = 0; i < 3; i++) pv_bit(PV_FLAME[(Math.floor(g.time * 12) + i) % 3], x - f * (4 + i * 5), p.rect.bottom + 6 + i * 12, i & 1 ? -1 : 1);
    }
    if (rushing(p)) { // a bent front of pressed air ahead of the shield
      const run = p.skaRush.ran, fx0 = x + f * (run ? 26 : 18), y = p.rect.centery;
      pv('slash', 'ivory', run ? 3 + (Math.floor(g.time * 14) & 1) : 5, fx0, y, f);
      if (run) for (let i = 0; i < 5; i++) { const L = 18 + 34 * hh(i + Math.floor(g.time * 16) * 5); G.fillStyle = PV_RAMP.ivory[i & 1 ? 1 : 2]; G.fillRect(Math.round(f > 0 ? x - 16 - L : x + 16), p.rect.top + 6 + i * 10.5, Math.round(L / 1.5) * 1.5, 1.5); }
    }
    if (S.mark) { const M = S.mark; if (M.t > 1 || Math.floor(M.t * 10) & 1) { const r = M.en.rect; pv('spark', 'blue', 1, r.centerx - cam, r.centery); pv_bit('shardD', r.centerx - cam, hurtBox(M.en).top - 14 - (Math.floor(g.time * 5) & 1) * 1.5); } }
    if (S.toll) { // the little clock over his head, and a gold mote per foe that will hear it
      const T = S.toll, y = p.rect.top - 24, a = (1 - T.t / T.max) * Math.PI * 2;
      pv_with(false, cam, () => { circle([19, 10, 27], x, y, 13, 0, 255); circle([255, 204, 97], x, y, 12, 1.5, 255); line([255, 255, 255], [x, y], [x + Math.sin(a) * 9, y - Math.cos(a) * 9], 1.5, 255); });
      for (const en of T.kept.keys()) if (en.alive) pv('glint', 'gold', Math.floor(g.time * 6) % 3, en.rect.centerx - cam, hurtBox(en).top - 12);
    }
  });

  // -------------------------------------------------------------- poses: existing drawings, one body language per skill
  const at = (t, lim) => { let i = 0; while (i < lim.length && t >= lim[i]) i++; return i; };
  const POSE = {
    cinderrise: t => ['attack2', at(t, [0.04, 0.08, 0.13, 0.2, 0.28, 0.35, 0.41])],
    gloammark: t => ['cast', at(t, [0.03, 0.06, 0.12, 0.17, 0.21])],
    bulwark(t, dur) {
      const w = tune.ska_rush_wind, p = typeof run !== 'undefined' && run ? run.player : null, Q = p && p.skaRush;
      if (Q && Q.done) return ['attack3', Math.min(7, 4 + at(t - Q.endT, [0.07, 0.13, 0.17]))];
      return t < w ? ['land', t < w / 2 ? 0 : 1] : ['run', Math.floor((t - w) * 24) % 12];
    },
    backdraft: t => (t < 0.3 ? ['cast', at(t, [0.04, 0.08, 0.18])] : ['fall', 0]),
    secondtoll: t => ['attack1', at(t, [0.04, 0.12, 0.16, 0.2, 0.23, 0.25, 0.27])],
    headstone: t => (t < 0.14 ? ['land', t < 0.05 ? 0 : 1] : ['attack2', at(t - 0.14, [0.05, 0.12, 0.17, 0.22, 0.26]) + 2]),
  };
  const prevAction = pxh_action;
  pxh_action = function (A, action, t, dur, sk, o) { // eslint-disable-line no-func-assign
    const f = action === 'special' && o && POSE[o.special]; if (!f) return prevAction(A, action, t, dur, sk, o);
    const q = f(t, dur); return [q[0], Math.max(0, Math.min(A[q[0]].frames.length - 1, q[1]))];
  };
})();
