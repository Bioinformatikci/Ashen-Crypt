// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-11-18
'use strict';
// Four more skulls, each built on one verb:
//   Wick (throw fire) · Hush (parry) · Gravedigger (raise the ground) · Glass Crown (cursed: hit twice as hard, live half as long).
// Plugs into game.js through TABLES.skulls, SPECIALS and the hook layer. Icons live in art.js drawSkullIcon.

// ---------------------------------------------------------------- skull table rows
// reach [0, 0] on Wick: its melee box never exists; the fireball does the work.
Object.assign(TABLES.skulls, {
  wick: { name: 'Wick', desc: 'Throws arcing fire.', color: [255, 170, 90], dmg: 14, atk_time: 0.36, active: [0.08, 0.16], reach: [0, 0], speed: 300, jumps: 1, special: 'pyre', sp_name: 'Pyre Bloom', sp_cost: 35, sp_cd: 4.0, sp_dur: 0.4 },
  hush: { name: 'Hush', desc: 'Quick cuts. Parries.', color: [236, 214, 140], dmg: 10, atk_time: 0.16, active: [0.03, 0.10], reach: [38, 28], speed: 330, jumps: 1, special: 'stillhour', sp_name: 'Still Hour', sp_cost: 20, sp_cd: 2.5, sp_dur: 0.5 },
  gravedigger: { name: 'Gravedigger', desc: 'Slow shovel. Raises earth.', color: [176, 140, 96], dmg: 22, atk_time: 0.50, active: [0.20, 0.32], reach: [58, 38], speed: 250, jumps: 1, special: 'upheaval', sp_name: 'Upheaval', sp_cost: 35, sp_cd: 3.5, sp_dur: 0.55 },
  glasscrown: { name: 'Glass Crown', desc: 'Cursed: double damage, half max HP.', color: [150, 230, 240], dmg: 15, atk_time: 0.28, active: [0.06, 0.16], reach: [44, 30], speed: 310, jumps: 1, special: 'shatter', sp_name: 'Shatterglass', sp_cost: 30, sp_cd: 3.0, sp_dur: 0.35 },
});

// ---------------------------------------------------------------- shared helpers
/** True when the skull currently worn (selected) is key. */
function sp_wearing(p, key) { const g = p && p.game; return !!(g && g.skulls && g.skulls[g.skullIdx] === key); }
/** Damage multiplier for a player's own effects (strength, curses, resonance). */
function sp_mult(p) { return p.dmgMult * (p.actionResonant ? tune.resonance_mult : 1); }
/** Hit one enemy from one of this module's effects through Game.damageEnemy (pipes, feedback,
 *  kill bookkeeping). source: 'projectile' | 'dot' | 'special' | 'parry'. Returns died. */
function sp_damage(g, en, dmg, fromX, color, source = 'projectile') {
  if (!en || !en.alive) return false;
  return g.damageEnemy(en, dmg, fromX, source, { color: color || PAL.BONE });
}
function sp_solid(r, solids) { for (const s of solids) if (r.colliderect(s)) return true; return false; }
function sp_ground(x, y, g) { return groundBelow(x, y, g.room.solids, g.room.floor_y); }
/** Cosmetic particle without the burst's spread: [x, y, vx, vy, life, total, color, size, gravity]. */
function sp_spark(g, x, y, vx, vy, life, color, size, grav) { g.particles.p.push([x, y, vx, vy, life, life, color, size, grav]); }

// ---------------------------------------------------------------- Wick: fireball + Pyre Bloom
class sp_Fireball {
  /** k: size multiplier (the combo's third throw is big); vy: launch speed up or down. */
  constructor(x, y, dir, dmg, k = 1, vy = -160) {
    this.k = k; this.pos = { x, y }; this.vel = { x: tune.sp_fireball_speed * dir, y: vy };
    this.dmg = dmg; this.alive = true; this.life = 1.4; this.t = 0; this.hit = new Set(); this.friendly = true;
  }
  get rect() { const h = Math.round(7 * this.k); return new R(Math.trunc(this.pos.x - h), Math.trunc(this.pos.y - h), h * 2, h * 2); }
  explode(world) {
    this.alive = false;
    world.particles.burst(this.pos.x, this.pos.y, PAL.EMBER, 14, 220, 0.45, 3, 300);
    world.particles.burst(this.pos.x, this.pos.y, PAL.GOLD, 6, 140, 0.3, 2, 200);
  }
  update(dt, solids, player, world) {
    this.t += dt; this.life -= dt;
    this.vel.y += tune.sp_fireball_gravity * dt;
    this.pos.x += this.vel.x * dt; this.pos.y += this.vel.y * dt;
    if (vrand() < 0.7) sp_spark(world, this.pos.x + vuniform(-3, 3), this.pos.y + vuniform(-3, 3), -this.vel.x * 0.08, vuniform(-60, -10), vuniform(0.2, 0.4), vrand() < 0.5 ? PAL.EMBER : PAL.GOLD, 2.5, -80);
    const r = this.rect;
    for (const en of world.enemies) {
      if (en.alive && !this.hit.has(en) && r.colliderect(hurtBox(en))) {
        this.hit.add(en);
        sp_damage(world, en, this.dmg, this.pos.x - Math.sign(this.vel.x) * 30, PAL.EMBER, 'projectile');
        this.explode(world); return;
      }
    }
    if (this.life <= 0 || sp_solid(r, solids)) this.explode(world);
  }
  draw(cam) {
    const x = this.pos.x - cam, y = this.pos.y, d = Math.sign(this.vel.x) || 1;
    const a = Math.atan2(this.vel.y, this.vel.x);
    const k = this.k;
    glowAdd(x, y, 34 * k, [130, 60, 18], 1.0);
    // comet tail along the velocity
    const tail = [[x + Math.cos(a + 1.6) * 6 * k, y + Math.sin(a + 1.6) * 6 * k], [x - Math.cos(a) * 22 * k, y - Math.sin(a) * 22 * k], [x + Math.cos(a - 1.6) * 6 * k, y + Math.sin(a - 1.6) * 6 * k]];
    poly(PAL.EMBER, tail, 0, 190);
    const fl = (1 + 0.15 * Math.sin(this.t * 40)) * k;
    circle(PAL.EMBER, x, y, 7 * fl); circle(PAL.GOLD, x + d, y - 1, 4.5 * fl); circle([255, 245, 220], x + d * 1.5, y - 1, 2.2 * k);
  }
}

class sp_PyrePatch {
  constructor(cx, groundY, w, dmg, fromX) {
    this.x0 = cx - w / 2; this.w = w; this.y = groundY; this.dmg = dmg; this.fromX = fromX;
    this.t = 0; this.tickT = 0.12; this.alive = true; this.seed = vrandint(0, 999); this.friendly = true;
  }
  get rect() { return new R(Math.trunc(this.x0), this.y - 70, Math.trunc(this.w), 70); }
  update(dt, solids, player, world) {
    this.t += dt; this.tickT -= dt;
    if (this.tickT <= 0) {
      this.tickT += tune.sp_pyre_tick;
      const r = this.rect;
      for (const en of world.enemies) {
        if (!en.alive || !r.colliderect(hurtBox(en))) continue;
        sp_damage(world, en, this.dmg, en.rect.centerx < this.fromX ? en.rect.centerx + 1 : en.rect.centerx - 1, PAL.EMBER, 'dot');
        if (en.vel) en.vel.x *= 0.25; // burn, don't fling them out of the fire
      }
    }
    if (vrand() < 0.6) sp_spark(world, this.x0 + vuniform(0, this.w), this.y - vuniform(2, 20), vuniform(-20, 20), vuniform(-120, -50), vuniform(0.4, 0.8), vrand() < 0.6 ? PAL.EMBER : PAL.GOLD, 2, -40);
    if (this.t >= tune.sp_pyre_time) this.alive = false;
  }
  /** Front pass (after enemies): only the thin ember lip, so burning enemies stay readable. */
  draw(cam) {
    const dur = tune.sp_pyre_time, k = Math.min(1, this.t / 0.2) * Math.min(1, (dur - this.t) / 0.35);
    if (k <= 0) return;
    line([255, 150, 60], [this.x0 - cam, this.y - 1], [this.x0 - cam + this.w, this.y - 1], 2, 150 * k);
  }
  /** Back pass (drawBack, under every figure): scorch, heat glow and the flame tongues. */
  drawBody(cam) {
    const dur = tune.sp_pyre_time, k = Math.min(1, this.t / 0.2) * Math.min(1, (dur - this.t) / 0.35);
    if (k <= 0) return;
    const x0 = this.x0 - cam, y = this.y, w = this.w;
    // scorched floor and heat glow
    ellipse([20, 10, 8], x0 - 6, y - 5, w + 12, 10, 0, 170 * k);
    for (let i = 0; i <= 4; i++) glowAdd(x0 + w * i / 4, y - 10, 46, [110, 44, 12], k);
    // flame tongues
    const n = Math.max(4, Math.round(w / 20));
    for (let i = 0; i < n; i++) {
      const fx = x0 + (i + 0.5) * w / n + (hh(this.seed + i) - 0.5) * 8;
      const h = (22 + 26 * hh(this.seed + i * 7)) * k * (0.8 + 0.2 * Math.sin(this.t * 9 + i));
      _flame([fx, y], 16, h, this.t + i * 0.37, this.seed + i, 1.0);
    }
    // ember lip along the edge
    line([255, 120, 40], [x0, y - 1], [x0 + w, y - 1], 2, 200 * k);
  }
}

SPECIALS.pyre = {
  start(p, g) {
    const w = tune.sp_pyre_width, cx = Math.max(w / 2, Math.min(g.room.width - w / 2, p.rect.centerx + p.facing * (34 + w / 2)));
    const gy = sp_ground(cx, p.rect.bottom, g);
    g.projectiles.push(new sp_PyrePatch(cx, gy, w, tune.sp_pyre_dmg * sp_mult(p), p.rect.centerx));
    g.particles.burst(cx, gy - 10, PAL.EMBER, 24, 260, 0.6, 3);
    g.addShake(4); g.sfx('pyre_bloom');
  },
  hitbox() { return null; },
};

// ---------------------------------------------------------------- Hush: Still Hour (parry)
const sp_STAGGER_KINDS = ['hollow', 'archer', 'knight', 'reassembler', 'mourner', 'wisp', 'priest'];
/** Slow one enemy's own clock (wraps its update once, instance-level, so any enemy type works). */
function sp_slowEnemy(en, dur, k) {
  if (!en.sp_slowWrapped) {
    const orig = en.update;
    if (typeof orig !== 'function') return;
    en.sp_slowWrapped = true;
    en.update = function (dt, solids, player, world) {
      if (this.sp_slowT > 0) { this.sp_slowT -= dt; dt *= this.sp_slowK; }
      return orig.call(this, dt, solids, player, world);
    };
  }
  en.sp_slowT = Math.max(en.sp_slowT || 0, dur); en.sp_slowK = k;
}
function sp_stillHour(p, fromX) {
  const g = p.game; p.sp_parried = true;
  const cx = p.rect.centerx, cy = p.rect.centery;
  g.sp_slowT = tune.sp_hush_slowmo;
  g.sp_fx.push({ kind: 'ripple', x: cx, y: cy, t: 0, dur: 0.9 });
  g.floaters.add('STILL', cx, p.rect.top - 20, SK('hush').color, 1.0);
  g.particles.burst(cx, cy, PAL.GOLD, 30, 320, 0.7, 3, 0);
  g.hitstop = Math.max(g.hitstop, 0.08); g.addShake(6); g.sfx('parry');
  p.iframes = Math.max(p.iframes, 0.45);
  let nearest = null, nd = 1e9;
  for (const en of g.enemies) {
    if (!en.alive) continue;
    const d = Math.abs(en.rect.centerx - cx);
    sp_slowEnemy(en, tune.sp_hush_enemy_slow, tune.sp_hush_enemy_slow_k);
    if (d <= tune.sp_hush_radius && !en.boss_name && sp_STAGGER_KINDS.includes(en.kind) && en.state !== 'pile' && en.state !== 'broken'
      && typeof en.setState === 'function') { en.setState('stagger'); en.flash = 0.12; }
    const da = Math.abs(en.rect.centerx - fromX);
    if (da < nd && d <= tune.sp_hush_radius + 200) { nd = da; nearest = en; }
  }
  if (nearest) {
    g.sp_fx.push({ kind: 'slash', x: nearest.rect.centerx, y: nearest.rect.centery, t: 0, dur: 0.35, dir: nearest.rect.centerx >= cx ? 1 : -1 });
    sp_damage(g, nearest, tune.sp_hush_counter * p.dmgMult, cx, PAL.GOLD, 'parry');
  }
}
SPECIALS.stillhour = {
  start(p, g) { p.sp_parried = false; g.sfx('stance'); },
  hitbox() { return null; },
};

// ---------------------------------------------------------------- Gravedigger: Upheaval
class sp_Pillar {
  constructor(x, groundY, delay, dmg, fromX) {
    this.x = x; this.y = groundY; this.delay = delay; this.dmg = dmg; this.fromX = fromX;
    this.t = 0; this.alive = true; this.hit = new Set(); this.erupted = false; this.H = 104; this.seed = vrandint(0, 999); this.friendly = true;
  }
  /** Height fraction: rise 0.1 s, hold 0.3 s, sink 0.25 s. */
  k() {
    const t = this.t - this.delay;
    if (t < 0) return 0;
    if (t < 0.1) return easeOut(t / 0.1);
    if (t < 0.4) return 1;
    return Math.max(0, 1 - (t - 0.4) / 0.25);
  }
  update(dt, solids, player, world) {
    this.t += dt;
    const t = this.t - this.delay;
    if (t >= 0 && !this.erupted) {
      this.erupted = true; world.addShake(7); world.sfx('upheaval');
      world.particles.burst(this.x, this.y - 6, PAL.GROUND_EDGE, 16, 300, 0.6, 3, 900);
      world.particles.burst(this.x, this.y - 10, PAL.BONE_DARK, 6, 260, 0.6, 2, 900);
    }
    const k = this.k();
    if (t >= 0 && t < 0.4 && k > 0.4) {
      const box = new R(Math.trunc(this.x - 24), Math.trunc(this.y - this.H * k), 48, Math.trunc(this.H * k));
      for (const en of world.enemies) {
        if (en.alive && !this.hit.has(en) && box.colliderect(hurtBox(en))) {
          this.hit.add(en);
          const died = sp_damage(world, en, this.dmg, this.fromX, PAL.GROUND_EDGE, 'special');
          const small = !en.boss_name && en.vel && en.kind !== 'wisp' && !(en.t && en.t.poise) && en.rect.h <= 64;
          if (!died && small && en.alive) en.vel.y = -tune.sp_pillar_launch;
        }
      }
    }
    if (t > 0.7) this.alive = false;
  }
  draw(cam) {
    const t = this.t - this.delay, x = this.x - cam, y = this.y;
    if (t < 0) { // telegraph: a crack and trembling dust where it will rise
      const q = 1 + t / Math.max(0.01, this.delay);
      lines([30, 24, 30], false, [[x - 14, y - 1], [x - 5, y - 3], [x + 3, y], [x + 13, y - 2]], 2, 200 * q);
      line([255, 150, 70], [x - 5, y - 2], [x + 3, y - 1], 1, 160 * q); // ember glint in the crack
    }
    // the column itself is drawn by drawBody() in drawBack, under the enemies it launches
  }
  /** Back pass: the earth column (jagged dirt, stone cap, bones). */
  drawBody(cam) {
    const t = this.t - this.delay, x = this.x - cam, y = this.y;
    if (t < 0) return;
    const k = this.k(); if (k <= 0) return;
    const h = this.H * k, w = 40;
    // dirt column: jagged sides, darker toward the base, stone layers
    const L = [], Rt = [];
    for (let i = 0; i <= 5; i++) {
      const yy = y - h * i / 5, j = (hh(this.seed + i) - 0.5) * 8;
      L.push([x - w / 2 + j + i * 1.4, yy]); Rt.push([x + w / 2 + j * 0.7 - i * 1.4, yy]);
    }
    poly([70, 54, 46], L.concat(Rt.reverse()));
    // stone cap
    poly(PAL.STONE_LIGHT, [[x - w / 2 + 4, y - h + 6], [x - 8, y - h - 8], [x + 5, y - h - 12], [x + w / 2 - 3, y - h + 4]]);
    poly(PAL.STONE, [[x - w / 2 + 4, y - h + 6], [x + w / 2 - 3, y - h + 4], [x + w / 2 - 6, y - h + 12], [x - w / 2 + 7, y - h + 14]]);
    for (let i = 1; i < 5; i++) {
      const yy = y - h * i / 5;
      line(i % 2 ? [92, 74, 60] : PAL.STONE, [x - w / 2 + 6, yy], [x + w / 2 - 6, yy + (hh(this.seed + i * 3) - 0.5) * 6], 2);
    }
    // bone fragments in the earth
    for (let i = 0; i < 3; i++) {
      const by = y - h * (0.25 + 0.25 * i), bx = x + (hh(this.seed + i * 11) - 0.5) * 20;
      if (by < y - h + 12) continue;
      const a = hh(this.seed + i * 5) * Math.PI;
      _bone([bx - Math.cos(a) * 6, by - Math.sin(a) * 3], [bx + Math.cos(a) * 6, by + Math.sin(a) * 3], PAL.BONE_DARK, 2);
    }
    // a skull peeking out of the middle one
    if (this.seed % 3 === 0 && h > 60) { circle(PAL.BONE_DARK, x + 4, y - h * 0.55, 5); circle([30, 24, 30], x + 2, y - h * 0.55, 1.5); circle([30, 24, 30], x + 6, y - h * 0.55, 1.5); }
    ellipse([40, 30, 28], x - w / 2 - 8, y - 5, w + 16, 9);
  }
}
SPECIALS.upheaval = {
  start(p, g) {
    for (let i = 0; i < 3; i++) {
      const x = p.rect.centerx + p.facing * (56 + i * tune.sp_pillar_spacing);
      if (x < 16 || x > g.room.width - 16) break;
      g.projectiles.push(new sp_Pillar(x, sp_ground(x, p.rect.bottom, g), 0.12 + i * tune.sp_pillar_gap, tune.sp_pillar_dmg * sp_mult(p), p.rect.centerx));
    }
    g.sfx('dig');
  },
  hitbox() { return null; },
};

// ---------------------------------------------------------------- Glass Crown: curse + Shatterglass
on('dmgMult', (v, p) => (sp_wearing(p, 'glasscrown') ? v * tune.sp_glass_dmg_mult : undefined));
on('maxHp', (v, p) => (sp_wearing(p, 'glasscrown') ? v * tune.sp_glass_hp_mult : undefined));

class sp_Shard {
  constructor(x, y, ang, dmg) {
    this.pos = { x, y }; this.ang = ang; this.vel = { x: Math.cos(ang) * tune.sp_shard_speed, y: Math.sin(ang) * tune.sp_shard_speed };
    this.dmg = dmg; this.alive = true; this.life = 0.6; this.t = 0; this.hit = new Set(); this.friendly = true;
  }
  get rect() { return new R(Math.trunc(this.pos.x - 5), Math.trunc(this.pos.y - 5), 10, 10); }
  shatter(world) {
    this.alive = false;
    world.particles.burst(this.pos.x, this.pos.y, SK('glasscrown').color, 6, 160, 0.35, 2, 500);
  }
  update(dt, solids, player, world) {
    this.t += dt; this.life -= dt;
    this.pos.x += this.vel.x * dt; this.pos.y += this.vel.y * dt;
    const r = this.rect;
    for (const en of world.enemies) {
      if (en.alive && !this.hit.has(en) && r.colliderect(hurtBox(en))) {
        this.hit.add(en); sp_damage(world, en, this.dmg, this.pos.x - this.vel.x * 0.05, SK('glasscrown').color, 'projectile');
        this.shatter(world); return;
      }
    }
    if (this.life <= 0 || sp_solid(r, solids)) this.shatter(world);
  }
  draw(cam) {
    const x = this.pos.x - cam, y = this.pos.y, c = Math.cos(this.ang), s = Math.sin(this.ang);
    const col = SK('glasscrown').color, a = 255 * Math.min(1, this.life / 0.15);
    const P = (f, q) => [x + c * f - s * q, y + s * f + c * q];
    line(col, P(-26, 0), P(-6, 0), 2, 70 * a / 255);
    const pts = [P(10, 0), P(0, 4), P(-9, 0), P(0, -4)];
    poly(col, pts, 0, 150 * a / 255);
    poly(PAL.WHITE, pts, 1, 220 * a / 255);
    line(PAL.WHITE, P(6, -1), P(-2, -1), 1, a);
  }
}
SPECIALS.shatter = {
  start(p, g) {
    const n = Math.round(tune.sp_shard_count), cx = p.rect.centerx, cy = p.rect.centery - 4, dmg = tune.sp_shard_dmg * sp_mult(p);
    for (let i = 0; i < n; i++) g.projectiles.push(new sp_Shard(cx, cy, i * Math.PI * 2 / n - Math.PI / 2, dmg));
    g.particles.burst(cx, cy, SK('glasscrown').color, 22, 280, 0.5, 2, 300);
    g.sp_fx.push({ kind: 'flash', x: cx, y: cy, t: 0, dur: 0.25 });
    g.addShake(5); g.sfx('shatter');
  },
  hitbox() { return null; },
};

// ---------------------------------------------------------------- hooks
function sp_reset(g) { g.sp_fx = []; g.sp_slowT = 0; if (g.player) g.player.sp_throwT = null; }
on('runStart', g => { sp_reset(g); g.sp_lastSkull = g.skulls[g.skullIdx]; });
on('roomEnter', g => sp_reset(g));
on('respawn', g => sp_reset(g));

on('actionStart', (p, name) => {
  if (name === 'attack' && p.actionSkull === 'wick') p.sp_throwT = tune.sp_fireball_delay * p.swingK;
});

on('playerHitIntercept', (p, dmg, fromX) => {
  if (p.action === 'special' && p.actionSkull === 'hush' && !p.skillId) {
    if (!p.sp_parried) sp_stillHour(p, fromX);
    return true;
  }
  return null;
});

on('timeScale', (dt, g) => {
  if (g.sp_slowT > 0) { g.sp_slowT -= dt; return dt * tune.sp_hush_slowmo_scale; }
  return undefined;
});

on('update', (g, dt) => {
  const p = g.player;
  if (!g.sp_fx) sp_reset(g);
  // Wick: throw once the wind-up has passed; a hit that cancels the attack cancels the throw
  if (p.sp_throwT !== null && p.sp_throwT !== undefined) {
    if (p.action !== 'attack' || p.actionSkull !== 'wick') p.sp_throwT = null;
    else {
      p.sp_throwT -= dt;
      if (p.sp_throwT <= 0) {
        p.sp_throwT = null;
        const x = p.facing > 0 ? p.rect.right + 4 : p.rect.left - 4;
        const fin = !p.airAtk && p.comboStep === 2, dmg = tune.sp_fireball_dmg * sp_mult(p) * (p.airAtk ? 1 : tune.pc_dmg) * (fin ? tune.pc_fin_dmg : 1);
        for (const b of pipe('wickShots', [[1, -160]], p)) g.projectiles.push(new sp_Fireball(x, p.rect.y + 18, p.facing, dmg * b[0], fin ? tune.pc_wick_big : 1, b[1]));
        g.particles.burst(x, p.rect.y + 18, PAL.EMBER, 6, 120, 0.3, 2, 0);
        g.sfx('fireball');
      }
    }
  }
  // Glass Crown: max HP falls the moment it is worn and comes back when it is taken off. HP keeps
  // its fraction of the cap both ways (100/100 -> 50/50 -> 100/100; 30/50 -> 60/100), so the curse
  // can neither strand you at half HP nor be swapped for a free heal.
  const cur = g.skulls[g.skullIdx], max = p.maxHp;
  if (cur !== g.sp_lastSkull) {
    const was = g.sp_lastSkull;
    if (g.sp_lastMax > 0 && max !== g.sp_lastMax && !p.dead && (cur === 'glasscrown' || was === 'glasscrown'))
      p.hp = Math.max(1, Math.min(max, Math.round(p.hp * max / g.sp_lastMax)));
    if (cur === 'glasscrown') { g.floaters.add('CURSED: MAX HP HALVED', p.rect.centerx, p.rect.top - 40, PAL.BLOOD, 1.4, { size: 15 }); g.sfx('curse'); }
    else if (was === 'glasscrown') g.floaters.add('CURSE LIFTED', p.rect.centerx, p.rect.top - 40, SK('glasscrown').color, 1.2, { size: 15 });
    g.sp_lastSkull = cur;
  }
  g.sp_lastMax = max;
  if (p.hp > max) p.hp = max;
  // Hush stance motes
  if (p.action === 'special' && p.actionSkull === 'hush' && !p.skillId && vrand() < 0.5) {
    const a = vuniform(0, Math.PI * 2);
    sp_spark(g, p.rect.centerx + Math.cos(a) * 30, p.rect.centery + Math.sin(a) * 30, -Math.cos(a) * 40, -Math.sin(a) * 40, 0.4, PAL.GOLD, 2, 0);
  }
  for (const f of g.sp_fx) f.t += dt;
  keepIf(g.sp_fx, f => f.t < f.dur);
});

on('drawFront', (g, cam) => {
  const p = g.player;
  if (!g.sp_fx) return;
  // slow-motion wash
  if (g.sp_slowT > 0) rect([230, 200, 120], 0, 0, 960, 540, 0, 0, 40 * Math.min(1, g.sp_slowT / 0.15));
  // Hush stance: a thin golden clock-ring around the body
  if (p.action === 'special' && p.actionSkull === 'hush' && !p.sp_parried) {
    const cx = p.rect.centerx - cam, cy = p.rect.centery, q = clamp01(p.actionT / p.actionDur);
    circle(PAL.GOLD, cx, cy, 34, 2, 200 * (1 - q * 0.6));
    const a = -Math.PI / 2 + q * Math.PI * 2;
    line(PAL.GOLD, [cx, cy], [cx + Math.cos(a) * 28, cy + Math.sin(a) * 28], 2, 200);
    for (let i = 0; i < 12; i++) { const b = i * Math.PI / 6; line(PAL.GOLD, [cx + Math.cos(b) * 30, cy + Math.sin(b) * 30], [cx + Math.cos(b) * 35, cy + Math.sin(b) * 35], 1, 160); }
  }
  for (const f of g.sp_fx) {
    const q = clamp01(f.t / f.dur), x = f.x - cam;
    if (f.kind === 'ripple') continue; // drawn in drawBack (rings cross enemies; telegraphs stay on top)
    if (f.kind === 'slash') { // counter-cut over the enemy: capped at 60% alpha (bible §9)
      const L = 50, d = f.dir;
      line([255, 245, 200], [x - d * L * (1 - q), f.y - L * 0.6], [x + d * L, f.y + L * 0.4], Math.max(1, 5 * (1 - q)), 153 * (1 - q));
      glowAdd(x, f.y, 40, [140, 110, 40], 1 - q);
    } else if (f.kind === 'flash') {
      glowAdd(x, f.y, 60 + 60 * q, scaleCol(SK('glasscrown').color, 0.5), 1 - q);
    }
  }
  // Glass Crown worn: faint cracks of light around the wearer
  if (sp_wearing(p, 'glasscrown') && !p.dead) {
    const cx = p.rect.centerx - cam, top = p.rect.top;
    const tw = 0.5 + 0.5 * Math.sin(g.time * 5);
    for (let i = 0; i < 3; i++) {
      const a = g.time * 1.4 + i * 2.1, sx = cx + Math.cos(a) * 22, sy = top + 16 + Math.sin(a) * 8;
      poly(SK('glasscrown').color, [[sx, sy - 4], [sx + 2, sy], [sx, sy + 3], [sx - 2, sy]], 0, 120 + 80 * tw);
    }
  }
});

on('drawHud', g => {
  const p = g.player;
  if (!sp_wearing(p, 'glasscrown')) return;
  // the shrunken HP bar gets a glass rim and the curse is named under the flasks
  rect(SK('glasscrown').color, 21, 19, hpBarW(p) + 6, 18, 1, 2, 200);
  textC('CURSED · half max HP', 'bold 13px ' + SANS, SK('glasscrown').color, hpBarW(p) + 38, 28, 220, 'left');
});

// One figures-scene card with the four new skulls' icons.
EXTRA_FIGURES.push({
  name: 'New skulls',
  make: () => ({
    rect: new R(0, 0, 104, 64),
    draw(cam) {
      const keys = ['wick', 'hush', 'gravedigger', 'glasscrown'];
      keys.forEach((k, i) => drawSkullIcon(this.rect.x - cam + 14 + (i % 2) * 52 + 12, this.rect.y + 18 + Math.floor(i / 2) * 32, k, SK(k).color, 1, 10));
    },
  }),
});

// Back layer (V5): bodies of ground effects and the Still Hour ripple sit under every figure, so
// enemies, the player, hazards and windup telegraphs are always drawn on top of them.
on('drawBack', (g, cam) => {
  for (const pr of g.projectiles) if (pr.drawBody && (pr instanceof sp_PyrePatch || pr instanceof sp_Pillar)) pr.drawBody(cam);
  if (!g.sp_fx) return;
  for (const f of g.sp_fx) {
    if (f.kind !== 'ripple') continue;
    const q = clamp01(f.t / f.dur), x = f.x - cam;
    for (let i = 0; i < 3; i++) {
      const k = clamp01(q * 1.3 - i * 0.15); if (k <= 0) continue;
      circle(PAL.GOLD, x, f.y, 20 + k * tune.sp_hush_radius, 3 - i, 200 * (1 - k));
    }
    glowAdd(x, f.y, 80 * (1 - q) + 10, [120, 100, 40], 1 - q);
    // frozen clock hands
    const r = 46 + q * 30;
    line([255, 240, 190], [x, f.y], [x, f.y - r], 3, 230 * (1 - q));
    line([255, 240, 190], [x, f.y], [x + r * 0.55, f.y + r * 0.2], 3, 230 * (1 - q));
  }
});
