// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-11-18
'use strict';
// enemies2: four new crypt dwellers, plugged in through spawnEnemy / update / moveSpeed / drawBack.
//   gnawer    — hangs from the ceiling; falling dust (0.35 s) warns, then it drops and bites fast (HP 20).
//   censer    — Censer Bearer: orange aura (+25% damage to nearby enemies), slow 180° censer swing
//               (orange eye, 0.7 s) that leaves a lingering smoke cloud which slows the player.
//   lantern   — Lantern Widow: a cone of light; 0.8 s inside it marks you and she releases three
//               slow homing ember moths (attacks destroy them). Breaking line of sight resets the mark.
//   bonehound — skeletal hound in packs of two: white-eye crouch (0.4 s), lunge-bite, then backs off.
// Tuning: tune.e2_* (config.js, [enemies2] block). Gameplay randomness: rng(); cosmetics: vrand().

const e2_COL = {
  BONE: [222, 212, 188], BONE_SHADE: [150, 138, 118], SOOT: [18, 14, 20], ASH: [74, 66, 78], ASH_DARK: [36, 31, 40],
  EMBER: [255, 140, 60], EMBER_HOT: [255, 214, 130], EYE_IDLE: [210, 84, 48], EYE_WHITE: [255, 250, 236],
  EYE_ORANGE: [255, 150, 36], WHITE: [255, 255, 255], DUST: [118, 106, 104], DUST_LIGHT: [160, 148, 140],
  SACK: [72, 60, 58], SACK_DARK: [46, 38, 40], BRASS: [168, 124, 64], BRASS_DARK: [102, 72, 40],
  SMOKE: [104, 94, 112], SMOKE_DARK: [70, 62, 78], WIDOW: [44, 36, 54], WIDOW_DARK: [26, 20, 32],
  LIGHT: [255, 214, 140], MOTH: [236, 220, 176], IRON: [88, 82, 84], IRON_RIM: [146, 134, 116],
};
const e2_CEIL = 84; // y of the ceiling line a Gnawer hangs from

// ---------------------------------------------------------------- helpers
function e2_mults(depth) { return depthMults(depth || 1); }
function e2_c(color, flash) { return flash ? e2_COL.WHITE : color; }
function e2_burst(g, x, y, color, n, speed, life, size, gravity) {
  if (g && g.particles) g.particles.burst(x, y, color, n, speed, life === undefined ? 0.5 : life, size === undefined ? 3 : size, gravity === undefined ? 600 : gravity);
}
/** One raw particle [x, y, vx, vy, life, total, color, size, gravity] (the Particles format). */
function e2_particle(g, x, y, vx, vy, life, color, size, gravity) {
  if (g && g.particles && g.particles.p) g.particles.p.push([x, y, vx, vy, life, life, color, size, gravity]);
}
function e2_sfx(g, name) { if (g && g.sfx) g.sfx(name); }
const e2_eye = (x, y, color, r = 2) => ea_eye(x, y, color, r);
function e2_shadow(r, w) { ea2_level(() => ellipse(PAL.BLACK, r.centerx - w / 2, r.bottom - 3, w, 6, 0, 100)); }
/** True when the segment does not pass through any solid (platforms block the view). */
function e2_los(x0, y0, x1, y1, solids) {
  const n = 16;
  for (let i = 1; i < n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    for (const s of solids) if (x > s.x && x < s.right && y > s.y && y < s.bottom) return false;
  }
  return true;
}
function e2_angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

// ---------------------------------------------------------------- shared base
/** Common enemy-contract plumbing: hp/souls with depth scaling, state timer, flash, gravity move. */
class e2_Base {
  constructor(kind, w, h, x, yBottom, depth, hp, dmg, souls, g) {
    const [hm, dm, sm] = e2_mults(depth);
    this.kind = kind;
    this.max_hp = this.hp = Math.max(1, Math.trunc(hp * hm));
    this.dmg = Math.max(1, Math.trunc(dmg * dm));
    this.souls = Math.trunc(souls * sm);
    this.rect = new R(Math.trunc(x), Math.trunc(yBottom - h), w, h);
    this.pos = { x: this.rect.x, y: this.rect.y };
    this.vel = { x: 0, y: 0 };
    this.facing = -1; this.state = 'idle'; this.state_t = 0; this.flash = 0; this.hit_player = false;
    this.g = g || null; this.time = (x % 97) * 0.07; this.onGround = false;
  }
  get alive() { return this.hp > 0; }
  setState(s) { this.state = s; this.state_t = 0; }
  /** Applies damage; true when it died (death particles fire here). */
  hurt(dmg) {
    this.hp -= Math.trunc(dmg); this.flash = 0.12;
    if (this.hp <= 0) { this.hp = 0; this.deathFx(this.g); return true; }
    return false;
  }
  deathFx(g) {}
  tick(dt, world) { if (world) this.g = world; this.state_t += dt; this.time += dt; this.flash = Math.max(0, this.flash - dt); }
  fall(dt, solids) {
    this.vel.y = Math.min(this.vel.y + tune.gravity * dt, tune.max_fall);
    this.onGround = moveAndCollide(this.rect, this.pos, this.vel, dt, solids);
  }
  /** Approach vx toward target with a soft accel; refuse to walk off ledges. */
  steer(dt, targetVx, solids, k = 10) {
    this.vel.x += (targetVx - this.vel.x) * Math.min(1, k * dt);
    if (this.vel.x && this.onGround && edgeBlocked(this.rect, this.vel.x, solids)) this.vel.x = 0;
  }
  strike(box, player, world, dmg = this.dmg) {
    if (box && !this.hit_player && !player.dead && box.colliderect(player.rect) && player.takeHit(dmg, this.rect.centerx)) {
      this.hit_player = true; world.onPlayerHit(); return true;
    }
    return false;
  }
}

// ================================================================ 1. Gnawer
/** hang -> tremble (dust) -> drop -> landed -> chase/windup/bite/recover. */
class e2_Gnawer extends e2_Base {
  constructor(x, yBottom, depth, g, hanging = true) {
    super('gnawer', 30, 20, x, hanging ? e2_CEIL + 20 : yBottom, depth, tune.e2_gnawer_hp, tune.e2_gnawer_dmg, 22, g);
    this.state = hanging ? 'hang' : 'chase';
    this.dustT = 0;
  }
  takeHit(dmg, fromX) {
    const died = this.hurt(dmg);
    const d = this.rect.centerx > fromX ? 1 : -1;
    if (this.state === 'hang' || this.state === 'tremble') { this.setState('drop'); this.vel.y = 60; return died; }
    if (this.state !== 'drop') { this.vel.x = 320 * d; this.vel.y = -220; this.setState('stagger'); }
    return died;
  }
  deathFx(g) {
    const x = this.rect.centerx, y = this.rect.centery;
    e2_burst(g, x, y, e2_COL.DUST, 18, 220, 0.7, 3, 500);
    e2_burst(g, x, y, e2_COL.BONE, 7, 260, 0.6, 2, 900);   // teeth and knuckles
    e2_burst(g, x, y, e2_COL.EMBER, 5, 140, 0.4, 2, 200);
  }
  update(dt, solids, player, world) {
    this.tick(dt, world);
    const dx = player.rect.centerx - this.rect.centerx, dy = player.rect.centery - this.rect.centery;
    const st = this.state;
    if (st === 'hang') {
      this.vel.x = this.vel.y = 0;
      if (!player.dead && Math.abs(dx) < tune.e2_gnawer_trigger && player.rect.top > this.rect.bottom) {
        this.setState('tremble'); e2_sfx(world, 'e2_skitter');
      }
      return;
    }
    if (st === 'tremble') {
      // the telegraph: grit sifting down from the ceiling right above the player
      this.dustT -= dt;
      while (this.dustT <= 0) {
        this.dustT += 0.025;
        const c = vrand() < 0.5 ? e2_COL.DUST : e2_COL.DUST_LIGHT;
        e2_particle(world, this.rect.centerx + vuniform(-16, 16), this.rect.bottom + vuniform(-4, 4), vuniform(-15, 15), vuniform(20, 90), 0.9, c, vuniform(1.5, 3), 700);
      }
      if (this.state_t >= tune.e2_gnawer_tremble) {
        this.setState('drop'); this.vel.y = 120; this.hit_player = false;
        e2_burst(world, this.rect.centerx, this.rect.top, e2_COL.DUST_LIGHT, 10, 120, 0.6, 2, 400);
      }
      return;
    }
    if (st === 'drop') {
      this.vel.x *= 0.9;
      this.fall(dt, solids);
      this.strike(this.rect.inflate(6, 6), player, world);
      if (this.onGround) {
        this.setState('landed');
        e2_burst(world, this.rect.centerx, this.rect.bottom, e2_COL.DUST, 14, 200, 0.5, 3, 500);
        world.addShake(3);
      }
      return;
    }
    let targetVx = 0;
    if (st === 'landed') { if (this.state_t >= 0.4) this.setState('chase'); }
    else if (st === 'chase' || st === 'idle') {
      if (!player.dead && Math.abs(dx) < 600 && Math.abs(dy) < 200) {
        this.state = 'chase';
        this.facing = dx > 0 ? 1 : -1;
        if (Math.abs(dx) < 58 && Math.abs(dy) < 50) this.setState('windup');
        else targetVx = this.facing * tune.e2_gnawer_speed;
        // the player waits below its ledge: after a moment it runs off the edge and drops on them
        this.perchT = dy > 50 && this.onGround ? (this.perchT || 0) + dt : 0;
        if (this.perchT > 0.8) {
          this.leapDir = this.leapDir || this.facing; this.facing = this.leapDir;
          this.vel.x = this.leapDir * tune.e2_gnawer_speed; this.fall(dt, solids);
          if (!this.onGround) { this.perchT = this.leapDir = 0; this.hit_player = false; this.setState('drop'); }
          return;
        }
        this.leapDir = 0;
      } else this.state = 'idle';
    } else if (st === 'windup') {
      if (this.state_t >= tune.e2_gnawer_windup) {
        this.setState('bite'); this.hit_player = false;
        this.vel.x = this.facing * 380; this.vel.y = -170; e2_sfx(world, 'e2_bite');
      }
    } else if (st === 'bite') { if (this.state_t >= 0.22) this.setState('recover'); }
    else if (st === 'recover') { if (this.state_t >= 0.45) this.setState('chase'); }
    else if (st === 'stagger') { if (this.state_t >= 0.3) this.setState('chase'); }
    if (st === 'bite' || st === 'stagger') this.vel.x *= Math.max(0, 1 - 5 * dt);
    else this.steer(dt, targetVx, solids, 12);
    this.fall(dt, solids);
    if (this.state === 'bite') {
      const w = 22, box = new R(this.facing > 0 ? this.rect.right - 6 : this.rect.left - w + 6, this.rect.y - 4, w, this.rect.h + 4);
      this.strike(box, player, world);
    }
  }
  draw(cam) {
    const r = this.rect.move(-cam, 0), fl = this.flash > 0;
    if (this.state === 'hang' || this.state === 'tremble') this.drawHanging(r, fl);
    else this.drawGround(r, fl);
    ea_hpBar(r, this.hp / this.max_hp);
  }
  drawHanging(r, fl) {
    const tremble = this.state === 'tremble';
    const jx = tremble ? Math.trunc(Math.sin(this.state_t * 80) * 2) : 0;
    const sway = Math.sin(this.time * 1.6) * 2;
    const cx = r.centerx + jx + sway, top = r.top;
    // sinew strands vanishing into the dark ceiling
    for (const [ox, k] of [[-9, 0.9], [-2, 1.0], [6, 0.85], [11, 0.7]]) {
      line(e2_c([62, 52, 60], fl), [r.centerx + ox * 1.4, top - 34], [cx + ox, top + 3], 1, 200 * k);
    }
    ellipse(e2_COL.ASH_DARK, r.centerx - 18, top - 12, 36, 12, 0, 200); // nest clot
    ellipse(e2_COL.SOOT, r.centerx - 10, top - 10, 20, 6, 0, 220);
    // clinging claws (reach up), body hanging head-down
    for (const s of [-1, 1]) for (const k of [0, 1]) {
      const hx = cx + s * (6 + k * 5), hy = top + 6 + k * 3;
      const kx = hx + s * 5, ky = hy - 6;
      line(e2_c(e2_COL.BONE_SHADE, fl), [hx, hy], [kx, ky], 2);
      line(e2_c(e2_COL.BONE_SHADE, fl), [kx, ky], [kx - s * 2, top - 2], 2);
    }
    ellipse(e2_c(e2_COL.ASH, fl), cx - 10, top + 1, 20, 17);           // hunched back
    for (let i = 0; i < 4; i++) circle(e2_c(e2_COL.BONE_SHADE, fl), Math.trunc(cx - 6 + i * 4), top + 2, 2); // spine nubs
    // tail curls up to the ceiling
    lines(e2_c(e2_COL.BONE_SHADE, fl), false, [[cx + 8, top + 4], [cx + 14, top - 2], [cx + 13, top - 9], [cx + 9, top - 12]], 2);
    // head hangs below: skull with long incisors
    const hy = r.bottom - 4;
    ellipse(e2_c(e2_COL.BONE, fl), cx - 7, hy - 9, 14, 12);
    rect(e2_c(e2_COL.EMBER_HOT, fl), cx - 3, hy + 2, 2, 6); rect(e2_c(e2_COL.EMBER_HOT, fl), cx + 1, hy + 2, 2, 6);
    const ec = tremble ? e2_COL.EYE_WHITE : e2_COL.EYE_IDLE;
    e2_eye(cx - 3, hy - 3, ec, tremble ? 2 : 1); e2_eye(cx + 3, hy - 3, ec, tremble ? 2 : 1);
  }
  drawGround(r, fl) {
    const f = this.facing, st = this.state;
    const q = st === 'windup' ? clamp01(this.state_t / tune.e2_gnawer_windup) : 0;
    const run = (st === 'chase') ? this.time * 22 : 0;
    const cx = r.centerx - f * Math.trunc(q * 3), bot = r.bottom;
    e2_shadow(r, r.w + 10);
    // six spindly legs
    for (let i = 0; i < 3; i++) {
      const lx = cx - f * 8 + f * i * 8, ph = Math.sin(run + i * 2.1) * 4;
      line(e2_c(e2_COL.BONE_SHADE, fl), [lx, bot - 9], [lx - f * 3 + ph, bot - 13 - (i === 1 ? 2 : 0)], 2);
      line(e2_c(e2_COL.BONE_SHADE, fl), [lx - f * 3 + ph, bot - 13], [lx + f * 2 + ph, bot - 1], 2);
    }
    // naked tail
    lines(e2_c(e2_COL.BONE_SHADE, fl), false, [[cx - f * 13, bot - 9], [cx - f * 20, bot - 12 + Math.sin(this.time * 7) * 2], [cx - f * 27, bot - 8]], 2);
    // hunched body, spine ridge
    ellipse(e2_c(e2_COL.ASH, fl), cx - 14, bot - 19 - q * 2, 28, 15);
    ellipse(e2_c(e2_COL.ASH_DARK, fl), cx - 11, bot - 11, 22, 6);
    for (let i = 0; i < 5; i++) circle(e2_c(e2_COL.BONE, fl), Math.trunc(cx - f * 9 + f * i * 4), Math.trunc(bot - 19 - q * 2 - Math.sin(i / 4 * Math.PI) * 2), 2);
    // head low and forward, jaw gaping on the windup / bite
    const hx = cx + f * 14, hy = bot - 11;
    const gape = st === 'windup' ? 3 * q : st === 'bite' ? 4 : 0;
    poly(e2_c(e2_COL.BONE, fl), [[hx - f * 5, hy - 6], [hx + f * 8, hy - 3], [hx + f * 9, hy], [hx - f * 4, hy + 2]]);
    rect(e2_c(e2_COL.EMBER_HOT, fl), Math.min(hx + f * 6, hx + f * 8), hy - 1, 2, 5 + gape);
    line(e2_c(e2_COL.BONE_SHADE, fl), [hx - f * 4, hy + 3 + gape], [hx + f * 7, hy + 3 + gape], 2);
    const ec = st === 'windup' || st === 'bite' ? e2_COL.EYE_WHITE : st === 'stagger' || st === 'landed' ? [120, 60, 50] : e2_COL.EYE_IDLE;
    e2_eye(hx + f * 1, hy - 3, ec, st === 'windup' ? 2 : 1);
  }
}

// ================================================================ 2. Censer Bearer
/** Lingering smoke left by the censer: slows the player (moveSpeed pipe). Lives in g.projectiles. */
class e2_Smoke {
  constructor(x, floorY, life) {
    this.x = x; this.y = floorY; this.life = life; this.total = life; this.alive = true; this.t = 0;
    this.seed = Math.trunc(x * 7) % 1000;
  }
  get rect() { return new R(Math.trunc(this.x - 62), Math.trunc(this.y - 74), 124, 74); }
  contains(r) { return this.alive && this.t > 0.08 && this.rect.colliderect(r); }
  update(dt, solids, player, world) {
    this.t += dt; this.life -= dt;
    if (this.life <= 0) this.alive = false;
    if (vrand() < dt * 10) e2_particle(world, this.x + vuniform(-50, 50), this.y - vuniform(5, 40), vuniform(-10, 10), vuniform(-50, -20), 0.6, e2_COL.EMBER, 1.5, -20);
  }
  draw(cam) {
    const k = Math.min(1, this.t / 0.25) * Math.min(1, this.life / 0.6);
    const x = this.x - cam, y = this.y;
    for (let i = 0; i < 11; i++) {
      const a = hh(this.seed + i * 13), b = hh(this.seed + i * 31 + 7);
      const px = x + (a - 0.5) * 100 + Math.sin(this.t * 0.9 + i) * 6;
      const py = y - 14 - b * 44 - Math.sin(this.t * 0.7 + i * 2) * 4;
      const rad = (16 + 12 * hh(this.seed + i)) * (0.75 + 0.25 * k);
      circle(i % 3 === 0 ? e2_COL.SMOKE_DARK : e2_COL.SMOKE, Math.trunc(px), Math.trunc(py), Math.trunc(rad), 0, 95 * k);
    }
    ellipse([150, 90, 60], x - 58, y - 8, 116, 12, 0, 50 * k); // ember-lit base
  }
}

/** Heavy, poised support. Aura is applied by the module 'update' hook (it scales enemy.dmg). */
class e2_Censer extends e2_Base {
  constructor(x, yBottom, depth, g) {
    super('censer', 40, 64, x, yBottom, depth, tune.e2_censer_hp, tune.e2_censer_dmg, 85, g);
    this.ang = 0; this.angV = 0; this.smoked = false; this.puffT = 0;
  }
  takeHit(dmg, fromX) {
    const died = this.hurt(dmg);
    this.vel.x = 70 * (this.rect.centerx > fromX ? 1 : -1); // poise: never staggers
    return died;
  }
  deathFx(g) {
    const x = this.rect.centerx, y = this.rect.centery;
    e2_burst(g, x, y, e2_COL.EMBER, 34, 320, 0.9, 3, 300);
    e2_burst(g, x, y, e2_COL.EMBER_HOT, 12, 220, 0.6, 2, 200);
    e2_burst(g, x, y - 10, e2_COL.SMOKE, 16, 90, 1.2, 6, -60);
    e2_burst(g, x, this.rect.bottom - 6, e2_COL.BRASS, 8, 260, 0.7, 3, 1100);
    if (g && g.projectiles && g.room) g.projectiles.push(new e2_Smoke(x, g.room.floor_y, tune.e2_smoke_time * 0.6)); // the spilled censer
  }
  /** Censer position from the hand pivot (screen-agnostic, world coords). */
  censerPos(rr = this.rect) {
    const f = this.facing, piv = [rr.centerx + f * 12, rr.top + 26], L = 30, a = this.ang * Math.PI / 180;
    return [piv, [piv[0] + Math.sin(a) * L * f, piv[1] + Math.cos(a) * L]];
  }
  update(dt, solids, player, world) {
    this.tick(dt, world);
    const dx = player.rect.centerx - this.rect.centerx, dy = player.rect.centery - this.rect.centery;
    let targetVx = 0;
    const st = this.state;
    if (st === 'idle' || st === 'chase') {
      if (!player.dead && Math.abs(dx) < 560 && Math.abs(dy) < 220) {
        this.state = 'chase'; this.facing = dx > 0 ? 1 : -1;
        if (Math.abs(dx) < 92 && Math.abs(dy) < 70) { this.setState('windup'); e2_sfx(world, 'e2_censer'); }
        else targetVx = this.facing * tune.e2_censer_speed;
      } else this.state = 'idle';
    } else if (st === 'windup') {
      if (this.state_t >= tune.e2_censer_windup) { this.setState('swing'); this.hit_player = false; this.smoked = false; e2_sfx(world, 'slam'); }
    } else if (st === 'swing') {
      if (this.state_t >= 0.24 && !this.smoked) {
        this.smoked = true;
        const [, cp] = this.censerPos();
        world.projectiles.push(new e2_Smoke(cp[0] + this.facing * 12, world.room.floor_y, tune.e2_smoke_time));
        e2_burst(world, cp[0], world.room.floor_y - 6, e2_COL.EMBER, 16, 260, 0.5, 2, 700);
        world.addShake(5);
      }
      if (this.state_t >= 0.32) this.setState('recover');
    } else if (st === 'recover') { if (this.state_t >= tune.e2_censer_recover) this.setState('chase'); }
    // censer chain angle (deg; 0 = hanging, + = forward, - = hoisted behind)
    if (this.state === 'windup') {
      const q = clamp01(this.state_t / tune.e2_censer_windup);
      this.ang = lerp(this.ang, -150 * easeOut(q), Math.min(1, 12 * dt)); this.angV = 0;
    } else if (this.state === 'swing') {
      this.ang = lerp(-150, 75, easeOut(clamp01(this.state_t / 0.24))); this.angV = 300;
    } else {
      const rest = this.state === 'chase' ? -10 + 6 * Math.sin(this.time * 3) : 0;
      this.angV += (-(this.ang - rest) * 30 - this.angV * 2.2) * dt; this.ang += this.angV * dt;
    }
    if (this.state === 'swing') this.vel.x *= Math.max(0, 1 - 6 * dt);
    else this.steer(dt, targetVx, solids, 6);
    this.fall(dt, solids);
    if (this.state === 'swing' && this.ang > -40) {
      const box = new R(this.facing > 0 ? this.rect.centerx : this.rect.centerx - 88, this.rect.y - 18, 88, this.rect.h + 18);
      this.strike(box, player, world);
    }
    // thin smoke rising from the censer
    this.puffT -= dt;
    if (this.puffT <= 0) {
      this.puffT = 0.12;
      const [, cp] = this.censerPos();
      e2_particle(world, cp[0] + vuniform(-2, 2), cp[1] - 6, vuniform(-8, 8), vuniform(-45, -25), 0.9, e2_COL.SMOKE, vuniform(2.5, 4), -10);
    }
  }
  draw(cam) {
    const r = this.rect.move(-cam, 0), fl = this.flash > 0, f = this.facing, st = this.state;
    const q = st === 'windup' ? clamp01(this.state_t / tune.e2_censer_windup) : 0;
    const cx = r.centerx + (st === 'windup' ? Math.trunc(Math.sin(this.state_t * 50) * 1.5 * q) : 0), top = r.top, bot = r.bottom;
    const lean = st === 'swing' ? f * 4 : st === 'windup' ? -f * 3 * q : 0;
    e2_shadow(r, r.w + 20);
    // feet
    for (const s of [-1, 1]) rect(e2_c(e2_COL.SACK_DARK, fl), cx + s * 9 - 5, bot - 6, 10, 6, 0, 2);
    // broad sackcloth robe
    poly(e2_c(e2_COL.SACK, fl), [[cx - 9 + lean, top + 18], [cx + 9 + lean, top + 18], [cx + 22, bot - 3], [cx - 22, bot - 3]]);
    poly(e2_c(e2_COL.SACK_DARK, fl), [[cx - 3 + lean, top + 22], [cx + 3 + lean, top + 22], [cx + 6, bot - 3], [cx - 6, bot - 3]]);
    for (let i = 0; i < 5; i++) line(e2_c(e2_COL.SACK_DARK, fl), [cx - 20 + i * 10, bot - 3], [cx - 18 + i * 10, bot - 9 - (i % 2) * 4], 2); // frayed hem
    line(e2_c(e2_COL.BRASS_DARK, fl), [cx - 15 + lean * 0.5, top + 38], [cx + 15 + lean * 0.5, top + 38], 3);   // rope belt
    // prayer beads (bone) hanging from the belt
    for (let i = 0; i < 4; i++) circle(e2_c(e2_COL.BONE_SHADE, fl), cx - f * 10, top + 42 + i * 4, 2);
    // tall pointed hood with a dark face slit
    const hx = cx + f * 3 + lean;
    poly(e2_c(e2_COL.SACK_DARK, fl), [[hx - 11, top + 22], [hx - 9, top + 6], [hx - f * 4, top - 8], [hx + 9, top + 6], [hx + 11, top + 22]]);
    poly(e2_c(e2_COL.SOOT, fl), [[hx + f * 1 - 4, top + 8], [hx + f * 1 + 4, top + 8], [hx + f * 2 + 3, top + 18], [hx + f * 2 - 3, top + 18]]);
    const ec = st === 'windup' || st === 'swing' ? e2_COL.EYE_ORANGE : e2_COL.EYE_IDLE;
    e2_eye(hx + f * 3, top + 12, ec, st === 'windup' ? 2 : 1);
    // arm, chain, censer
    const [piv, cp] = this.censerPos(r);
    const sh = [cx + f * 6 + lean, top + 22];
    line(e2_c(e2_COL.SACK, fl), sh, piv, 5);
    circle(e2_c(e2_COL.BONE_SHADE, fl), piv[0], piv[1], 3);
    for (let i = 1; i < 6; i++) { const t = i / 6; circle(e2_c(e2_COL.IRON_RIM, fl), Math.trunc(lerp(piv[0], cp[0], t)), Math.trunc(lerp(piv[1], cp[1], t)), 1); }
    const hot = st === 'windup' ? 0.6 + q : st === 'swing' ? 1.6 : 0.5 + 0.1 * Math.sin(this.time * 6);
    glowAlpha(cp[0], cp[1], 14 + 10 * hot, e2_COL.EMBER, 70 + 60 * Math.min(1, hot));
    circle(e2_c(e2_COL.BRASS, fl), Math.trunc(cp[0]), Math.trunc(cp[1]), 8);
    arc(e2_c(e2_COL.BRASS_DARK, fl), cp[0] - 8, cp[1] - 11, 16, 10, 0, Math.PI, 2);   // domed cap
    circle(e2_c(e2_COL.BRASS_DARK, fl), Math.trunc(cp[0]), Math.trunc(cp[1]), 8, 2);
    for (const [ox, oy] of [[-5, 2], [-1.5, 3], [1.5, 3], [5, 2]]) circle(e2_c(e2_COL.EMBER_HOT, fl), Math.trunc(cp[0] + ox), Math.trunc(cp[1] + oy), 1);
    if (st === 'swing') { // smear of the 180° arc
      for (let i = 0; i < 9; i++) {
        const a = lerp(-150, this.ang, i / 8) * Math.PI / 180;
        circle([255, 190, 120], Math.trunc(piv[0] + Math.sin(a) * 30 * f), Math.trunc(piv[1] + Math.cos(a) * 30), 3 + Math.trunc(i / 3), 0, 40 + i * 14);
      }
    }
    ea_hpBar(r, this.hp / this.max_hp);
  }
}

// ================================================================ 3. Lantern Widow
/** Slow homing ember moth. Any player attack box overlapping it destroys it. */
class e2_Moth {
  constructor(x, y, vx, vy, dmg, delay = 0) {
    this.pos = { x, y }; this.vel = { x: vx, y: vy }; this.dmg = dmg; this.alive = true;
    this.life = 6.5; this.t = 0; this.delay = delay; this.seed = Math.trunc(Math.abs(x * 3 + vy)) % 997;
  }
  get rect() { return new R(Math.trunc(this.pos.x - 7), Math.trunc(this.pos.y - 6), 14, 12); }
  pop(world, color = e2_COL.MOTH) {
    this.alive = false;
    e2_burst(world, this.pos.x, this.pos.y, color, 10, 150, 0.45, 2, 120);
    e2_burst(world, this.pos.x, this.pos.y, e2_COL.EMBER, 5, 90, 0.4, 2, 60);
  }
  update(dt, solids, player, world) {
    this.t += dt; this.life -= dt;
    if (this.life <= 0) { this.pop(world, e2_COL.SMOKE); return; }
    // steer toward the player at a capped turn rate, easing to the slow cruise speed
    const tx = player.rect.centerx - this.pos.x, ty = player.rect.centery - 6 - this.pos.y;
    const sp = Math.hypot(this.vel.x, this.vel.y) || 1, cruise = tune.e2_moth_speed;
    let a = Math.atan2(this.vel.y, this.vel.x);
    if (this.t > 0.35 && !player.dead) {
      const d = e2_angDiff(Math.atan2(ty, tx), a), m = tune.e2_moth_turn * dt;
      a += Math.max(-m, Math.min(m, d));
    }
    const ns = sp + (cruise - sp) * Math.min(1, 2.5 * dt);
    this.vel.x = Math.cos(a) * ns; this.vel.y = Math.sin(a) * ns;
    const wob = Math.sin(this.t * 9 + this.seed) * 30;
    this.pos.x += (this.vel.x - Math.sin(a) * wob) * dt; this.pos.y += (this.vel.y + Math.cos(a) * wob) * dt;
    if (vrand() < dt * 14) e2_particle(world, this.pos.x, this.pos.y, vuniform(-10, 10), vuniform(-10, 10), 0.35, e2_COL.EMBER, 1.5, 0);
    const r = this.rect;
    const hb = player.hitbox ? player.hitbox() : null;
    if (hb && hb[0].colliderect(r)) { this.pop(world); if (world.sfx) world.sfx('hit'); return; }
    if (r.colliderect(player.rect)) {
      if (player.takeHit(this.dmg, this.pos.x - this.vel.x)) world.onPlayerHit();
      this.pop(world);
    }
  }
  draw(cam) {
    const x = this.pos.x - cam, y = this.pos.y, flap = Math.abs(Math.sin(this.t * 22 + this.seed));
    glowAlpha(x, y, 13, e2_COL.EMBER, 90);
    const f = this.vel.x >= 0 ? 1 : -1;
    for (const s of [-1, 1]) {
      const wy = y + s * (2 + 6 * flap);
      poly(e2_COL.MOTH, [[x, y], [x - f * 8, wy - s * 1], [x - f * 3, wy + s * 2]], 0, 220);
      poly([200, 150, 100], [[x, y], [x + f * 2, y + s * (1 + 4 * flap)], [x - f * 2, y + s * (2 + 3 * flap)]], 0, 200);
    }
    ellipse(e2_COL.EMBER_HOT, x - 3, y - 1.5, 6, 3);
    circle(e2_COL.EMBER, Math.trunc(x + f * 3), Math.trunc(y), 1);
  }
}

/** Projects a cone of light; inside it 0.8 s (with line of sight) = marked -> three moths. */
class e2_Lantern extends e2_Base {
  constructor(x, yBottom, depth, g) {
    super('lantern', 30, 56, x, yBottom, depth, tune.e2_lantern_hp, tune.e2_moth_dmg, 60, g);
    this.mark = 0; this.cd = 1.0; this.turnT = 0; this.thrown = 0; this.lit = false;
  }
  takeHit(dmg, fromX) {
    const died = this.hurt(dmg);
    const d = this.rect.centerx > fromX ? 1 : -1;
    this.vel.x = 260 * d; this.vel.y = -160;
    if (this.state !== 'throw') { this.setState('stagger'); this.mark = 0; }
    return died;
  }
  deathFx(g) {
    const [lx, ly] = this.lanternPos();
    e2_burst(g, lx, ly, e2_COL.LIGHT, 22, 260, 0.6, 2, 500);        // glass and flame
    e2_burst(g, lx, ly, e2_COL.MOTH, 12, 120, 1.1, 2, -40);          // freed moths drift up
    e2_burst(g, this.rect.centerx, this.rect.centery, e2_COL.WIDOW, 16, 200, 0.8, 4, 400);
    e2_burst(g, lx, ly, e2_COL.IRON_RIM, 6, 200, 0.6, 2, 1000);
  }
  lanternPos(rr = this.rect) { return [rr.centerx + this.facing * 26, rr.top + 22 + Math.sin(this.time * 2) * 1.5]; }
  coneDir() { const tilt = 9 * Math.PI / 180; return this.facing > 0 ? tilt : Math.PI - tilt; }
  /** Is the point lit (inside the cone and not blocked)? */
  lights(x, y, solids) {
    const [lx, ly] = this.lanternPos(), dx = x - lx, dy = y - ly, d = Math.hypot(dx, dy);
    if (d > tune.e2_lantern_range || d < 1) return false;
    if (Math.abs(e2_angDiff(Math.atan2(dy, dx), this.coneDir())) > tune.e2_lantern_cone * Math.PI / 180) return false;
    return e2_los(lx, ly, x, y, solids);
  }
  update(dt, solids, player, world) {
    this.tick(dt, world);
    this.cd = Math.max(0, this.cd - dt);
    const dx = player.rect.centerx - this.rect.centerx, dy = player.rect.centery - this.rect.centery;
    const dist = Math.abs(dx);
    let targetVx = 0;
    const st = this.state;
    // light test on the player's head and chest
    const pr = player.rect;
    const inCone = !player.dead && (this.lights(pr.centerx, pr.top + 10, solids) || this.lights(pr.centerx, pr.centery, solids));
    this.lit = inCone && (st === 'idle' || st === 'stalk');
    if (st === 'idle' || st === 'stalk') {
      if (!player.dead && dist < 640 && Math.abs(dy) < 260) {
        this.state = 'stalk';
        const want = dx > 0 ? 1 : -1;
        if (want !== this.facing) { this.turnT += dt; if (this.turnT >= 0.75) { this.facing = want; this.turnT = 0; this.mark = 0; } }
        else this.turnT = 0;
        if (dist < 150) targetVx = -want * 70; else if (dist > 300) targetVx = want * 45;
        if (inCone) this.mark += dt;
        else {
          const [lx, ly] = this.lanternPos();
          if (!e2_los(lx, ly, pr.centerx, pr.centery, solids)) this.mark = 0; // broke line of sight: reset
          else this.mark = Math.max(0, this.mark - dt * 1.5);
        }
        if (this.mark >= tune.e2_lantern_mark && this.cd <= 0) { this.setState('windup'); e2_sfx(world, 'e2_mark'); if (world.floaters) world.floaters.add('MARKED', pr.centerx, pr.top - 26, e2_COL.LIGHT, 0.9); }
      } else { this.state = 'idle'; this.mark = Math.max(0, this.mark - dt); }
    } else if (st === 'windup') {
      if (this.state_t >= 0.45) { this.setState('throw'); this.thrown = 0; }
    } else if (st === 'throw') {
      while (this.thrown < 3 && this.state_t >= this.thrown * 0.16) {
        const [lx, ly] = this.lanternPos();
        const a = (-70 - this.thrown * 25) * Math.PI / 180, s = 230;
        world.projectiles.push(new e2_Moth(lx, ly, Math.cos(a) * s * this.facing, Math.sin(a) * s, this.dmg));
        e2_burst(world, lx, ly, e2_COL.LIGHT, 6, 120, 0.3, 2, 0);
        e2_sfx(world, 'e2_moth');
        this.thrown++;
      }
      if (this.state_t >= 0.7) { this.setState('recover'); this.mark = 0; this.cd = tune.e2_lantern_cd; }
    } else if (st === 'recover') { if (this.state_t >= 0.6) this.setState('stalk'); }
    else if (st === 'stagger') { if (this.state_t >= 0.35) this.setState('stalk'); }
    if (st === 'stagger') this.vel.x *= Math.max(0, 1 - 6 * dt);
    else this.steer(dt, targetVx, solids, 5);
    this.fall(dt, solids);
  }
  drawCone(r, lx, ly) {
    const st = this.state, dir = this.coneDir(), half = tune.e2_lantern_cone * Math.PI / 180;
    const len = this.g ? tune.e2_lantern_range : 90;
    const markK = clamp01(this.mark / tune.e2_lantern_mark);
    const flick = 0.9 + 0.1 * Math.sin(this.time * 13) + vuniform(-0.03, 0.03);
    const base = (st === 'stagger' ? 10 : st === 'windup' || st === 'throw' ? 34 : 16 + 16 * markK) * flick;
    G.save(); G.globalCompositeOperation = 'lighter';
    if (this.g && this.g.room) { G.beginPath(); G.rect(-4000, -4000, 9000, this.g.room.floor_y + 4000); G.clip(); } // light stops at the floor
    for (const [k, w, a] of [[1.0, 1.0, base * 0.5], [0.7, 0.8, base * 0.7], [0.42, 0.6, base]]) {
      const L = len * k, h = half * w, pts = [[lx, ly]];
      for (let i = 0; i <= 8; i++) { const t = dir - h + (2 * h) * i / 8; pts.push([lx + Math.cos(t) * L, ly + Math.sin(t) * L]); }
      poly(e2_COL.LIGHT, pts, 0, a);
    }
    G.restore();
  }
  draw(cam) {
    const r = this.rect.move(-cam, 0), fl = this.flash > 0, f = this.facing, st = this.state;
    const [lx, ly] = this.lanternPos(r);
    if (st !== 'stagger' || this.state_t > 0.2) this.drawCone(r, lx, ly);
    const cx = r.centerx, top = r.top, bot = r.bottom;
    e2_shadow(r, r.w + 12);
    // long ragged skirt
    const sway = Math.sin(this.time * 1.8) * 2;
    poly(e2_c(e2_COL.WIDOW, fl), [[cx - 6, top + 16], [cx + 8, top + 18], [cx + 16 + sway, bot], [cx - 16 + sway, bot]]);
    for (let i = 0; i < 6; i++) poly(e2_c(e2_COL.WIDOW_DARK, fl), [[cx - 15 + i * 5.5 + sway, bot - 1], [cx - 12 + i * 5.5 + sway, bot - 1], [cx - 13.5 + i * 5.5 + sway, bot + 3]]);
    // hunched back: hump with a spine of knots, head low and forward
    ellipse(e2_c(e2_COL.WIDOW, fl), cx - 14 - f * 3, top + 4, 26, 26);
    for (let i = 0; i < 3; i++) circle(e2_c(e2_COL.BONE_SHADE, fl), Math.trunc(cx - f * (8 - i * 3)), top + 6 + i * 4, 2);
    const hx = cx + f * 10, hy = top + 14;
    poly(e2_c(e2_COL.WIDOW_DARK, fl), [[hx - f * 8, hy - 8], [hx + f * 5, hy - 7], [hx + f * 8, hy + 6], [hx - f * 2, hy + 10]]); // veil
    ellipse(e2_c(e2_COL.BONE, fl), hx + f * 1 - 3, hy - 2, 7, 9);           // pale face sliver
    const ec = st === 'windup' || st === 'throw' ? e2_COL.EYE_WHITE : st === 'stagger' ? [120, 60, 50] : e2_COL.EYE_IDLE;
    e2_eye(hx + f * 2, hy, ec, st === 'windup' ? 2 : 1);
    // thin arm and crooked pole, cage lantern hanging from its tip
    const hand = [cx + f * 12, top + 28], tip = [lx, ly - 13];
    line(e2_c(e2_COL.BONE_SHADE, fl), [cx + f * 2, top + 18], hand, 2);
    line(e2_c(PAL.WOOD, fl), [hand[0] - f * 4, hand[1] + 6], [tip[0] - f * 3, tip[1] - 2], 2);
    line(e2_c(PAL.WOOD, fl), [tip[0] - f * 3, tip[1] - 2], tip, 2);
    line(e2_c(e2_COL.IRON_RIM, fl), tip, [lx, ly - 7], 1);
    const lit = st === 'windup' || st === 'throw' ? 1.6 : 1 + 0.6 * clamp01(this.mark / tune.e2_lantern_mark);
    glowAlpha(lx, ly, 12 * lit, e2_COL.LIGHT, 120);
    circle(e2_COL.EMBER, Math.trunc(lx), Math.trunc(ly + 1), 3);
    circle(e2_COL.EMBER_HOT, Math.trunc(lx), Math.trunc(ly), 2);
    rect(e2_c(e2_COL.IRON, fl), lx - 6, ly - 7, 12, 14, 2, 3);
    for (const ox of [-2, 2]) line(e2_c(e2_COL.IRON, fl), [lx + ox, ly - 7], [lx + ox, ly + 7], 1);
    arc(e2_c(e2_COL.IRON, fl), lx - 4, ly - 11, 8, 8, 0, Math.PI, 2);
    // the mark sigil over the player's head
    const p = this.g && this.g.player;
    if (p && this.g.enemies && this.g.enemies.includes(this) && (this.mark > 0.02 || st === 'windup')) {
      const k = st === 'windup' ? 1 : clamp01(this.mark / tune.e2_lantern_mark);
      const px = p.rect.centerx - cam, py = p.rect.top - 18;
      ellipse(e2_COL.LIGHT, px - 9, py - 5, 18, 10, 2, 90 + 120 * k);
      circle(e2_COL.LIGHT, px, py, Math.max(1, Math.trunc(1 + 3 * k)), 0, 120 + 130 * k);
      if (k < 1) arc(e2_COL.EMBER_HOT, px - 12, py - 12, 24, 24, Math.PI / 2, Math.PI / 2 + Math.PI * 2 * k, 2, 220);
    }
    ea_hpBar(r, this.hp / this.max_hp);
  }
}

// ================================================================ 4. Bonehound
/** Fast skeletal hound. chase -> windup (crouch, white eye) -> lunge -> retreat. Spawns with a sibling. */
class e2_Bonehound extends e2_Base {
  constructor(x, yBottom, depth, g, leader = true) {
    super('bonehound', 46, 28, x, yBottom, depth, tune.e2_hound_hp, tune.e2_hound_dmg, 32, g);
    this.leader = leader; this.depth = depth; this.cd = leader ? 0.3 : 1.1; this.gait = 0; this.packed = !leader;
    this.circleDir = leader ? 1 : -1;
  }
  takeHit(dmg, fromX) {
    const died = this.hurt(dmg);
    const d = this.rect.centerx > fromX ? 1 : -1;
    this.vel.x = 340 * d; this.vel.y = -200;
    this.setState('stagger');
    return died;
  }
  deathFx(g) {
    const x = this.rect.centerx, y = this.rect.centery;
    e2_burst(g, x, y, e2_COL.BONE, 22, 300, 0.8, 3, 1100);
    e2_burst(g, x, y, e2_COL.BONE_SHADE, 10, 220, 0.7, 2, 1100);
    e2_burst(g, x, y, e2_COL.EMBER, 10, 160, 0.6, 2, 100);           // the ember in its ribs goes out
    if (g && g.particles && g.room) g.particles.line(x - 26, x + 26, this.rect.bottom, e2_COL.BONE_SHADE, 12, 0.5);
  }
  update(dt, solids, player, world) {
    this.tick(dt, world);
    if (!this.packed) { // the pack: a sibling joins on the first step (g.enemies exists by then)
      this.packed = true;
      if (world && world.enemies) {
        const off = this.rect.centerx > (world.room ? world.room.width / 2 : 0) ? -64 : 64;
        const sib = new e2_Bonehound(this.rect.x + off, this.rect.bottom, this.depth, world, false);
        world.enemies.push(sib);
      }
    }
    this.cd = Math.max(0, this.cd - dt);
    const dx = player.rect.centerx - this.rect.centerx, dy = player.rect.centery - this.rect.centery, dist = Math.abs(dx);
    let targetVx = 0;
    const st = this.state;
    if (st === 'idle' || st === 'chase') {
      if (!player.dead && dist < 620 && Math.abs(dy) < 220) {
        this.state = 'chase'; this.facing = dx > 0 ? 1 : -1;
        if (dist < 175 && this.cd <= 0 && Math.abs(dy) < 70 && this.onGround) { this.setState('windup'); e2_sfx(world, 'e2_growl'); }
        else if (dist > 150) targetVx = this.facing * tune.e2_hound_speed;
        else targetVx = this.circleDir * this.facing * -60; // prowl at the edge of the lunge while waiting
      } else this.state = 'idle';
    } else if (st === 'windup') {
      if (this.state_t >= tune.e2_hound_windup) {
        this.setState('lunge'); this.hit_player = false;
        this.vel.x = this.facing * tune.e2_hound_lunge; this.vel.y = -260; e2_sfx(world, 'e2_lunge');
      }
    } else if (st === 'lunge') {
      if ((this.onGround && this.state_t > 0.12) || this.state_t > 0.6 || this.hit_player) {
        this.setState('retreat');
        e2_burst(world, this.rect.centerx, this.rect.bottom, e2_COL.DUST, 6, 120, 0.4, 2, 500);
      }
    } else if (st === 'retreat') {
      this.facing = dx > 0 ? 1 : -1;
      targetVx = -this.facing * tune.e2_hound_speed * 0.75;
      if (this.state_t >= tune.e2_hound_retreat) { this.setState('chase'); this.cd = 0.5 + rng() * 0.7; this.circleDir = -this.circleDir; }
    } else if (st === 'stagger') { if (this.state_t >= 0.35) { this.setState('retreat'); } }
    if (st === 'lunge' || st === 'stagger') this.vel.x *= Math.max(0, 1 - (st === 'lunge' ? 1.5 : 6) * dt);
    else if (st === 'windup') this.vel.x *= Math.max(0, 1 - 12 * dt);
    else this.steer(dt, targetVx, solids, 9);
    this.fall(dt, solids);
    this.gait += Math.abs(this.vel.x) * dt * 0.09;
    if (this.state === 'lunge') {
      const w = 26, box = new R(this.facing > 0 ? this.rect.right - 14 : this.rect.left - w + 14, this.rect.y - 4, w, this.rect.h);
      this.strike(box, player, world);
    }
  }
  draw(cam) {
    const r = this.rect.move(-cam, 0), fl = this.flash > 0, f = this.facing, st = this.state;
    const q = st === 'windup' ? clamp01(this.state_t / tune.e2_hound_windup) : 0;
    const crouch = Math.trunc(q * 5), cx = r.centerx - f * Math.trunc(q * 4), bot = r.bottom;
    const air = st === 'lunge' && !this.onGround;
    e2_shadow(r, r.w + 8);
    const bone = e2_c(e2_COL.BONE, fl), shade = e2_c(e2_COL.BONE_SHADE, fl);
    const sh = [cx + f * 12, bot - 20 + crouch * 0.5], hip = [cx - f * 13, bot - 19 + crouch];
    // legs: two-segment, galloping
    const legs = [[sh, 0], [sh, Math.PI], [hip, Math.PI * 0.5], [hip, Math.PI * 1.5]];
    legs.forEach(([j, ph], i) => {
      const s = air ? (j === sh ? 1 : -1) * 0.9 : Math.sin(this.gait + ph);
      const back = i % 2 === 1 ? shade : bone;
      const knee = [j[0] + f * (j === sh ? 3 : -4) + s * 4 * f, j[1] + 9];
      const foot = [j[0] + s * 8 * f + (air ? (j === sh ? 10 : -10) * f : 0), air ? bot - 6 : bot - 1];
      line(back, j, knee, 2); line(back, knee, foot, 2);
    });
    // spine with vertebrae, arched; tail of bone beads
    const mid = [cx, bot - 25 + crouch * 0.6];
    lines(bone, false, [hip, mid, sh], 3);
    for (let i = 0; i <= 4; i++) { const t = i / 4; circle(bone, Math.trunc(lerp(hip[0], sh[0], t)), Math.trunc(lerp(hip[1], sh[1], t) - Math.sin(t * Math.PI) * 5 + 3) - 2, 2); }
    for (let i = 1; i <= 4; i++) circle(shade, Math.trunc(hip[0] - f * i * 4), Math.trunc(hip[1] - i * 2 + Math.sin(this.time * 8 + i) * 1.5), Math.max(1, 3 - Math.floor(i / 2)));
    // ribcage cradling an ember
    glowAlpha(cx + f * 4, bot - 16, 10, e2_COL.EMBER, 90);
    circle(e2_COL.EMBER, cx + f * 4, bot - 16, 2);
    for (let i = 0; i < 4; i++) { const x = cx + f * (-2 + i * 4); arc(shade, x - 3, bot - 23, 6, 14, Math.PI, Math.PI * 2, 2); }
    // skull: long snout, jaw drops on the windup / lunge
    const nx = sh[0] + f * 6, ny = sh[1] - 6 + (st === 'windup' ? 4 * q : 0);
    const gape = st === 'windup' ? 4 * q : st === 'lunge' ? 6 : 1;
    poly(bone, [[nx - f * 5, ny - 6], [nx + f * 5, ny - 5], [nx + f * 15, ny - 1], [nx + f * 15, ny + 2], [nx - f * 3, ny + 3]]);
    poly(shade, [[nx - f * 2, ny + 3], [nx + f * 13, ny + 3 + gape], [nx + f * 12, ny + 5 + gape], [nx - f * 3, ny + 6]]); // jaw
    for (let i = 0; i < 3; i++) line(bone, [nx + f * (6 + i * 3), ny + 2], [nx + f * (6 + i * 3), ny + 4], 1);
    poly(shade, [[nx - f * 4, ny - 6], [nx - f * 8, ny - 13], [nx - f * 1, ny - 7]]); // ear stub
    circle(e2_COL.SOOT, Math.trunc(nx + f * 2), Math.trunc(ny - 2), 3);
    const ec = st === 'windup' || st === 'lunge' ? e2_COL.EYE_WHITE : st === 'stagger' ? [120, 60, 50] : e2_COL.EYE_IDLE;
    e2_eye(nx + f * 2, ny - 2, ec, st === 'windup' ? 2 : 1);
    ea_hpBar(r, this.hp / this.max_hp);
  }
}

// ---------------------------------------------------------------- registration
const e2_CLASSES = { gnawer: e2_Gnawer, censer: e2_Censer, lantern: e2_Lantern, bonehound: e2_Bonehound };

if (typeof TABLES !== 'undefined' && Array.isArray(TABLES.spawn_table)) {
  // censer is a support piece: rarer, so it mostly shows up buffing a pair rather than alone
  TABLES.spawn_table.push(['gnawer', 1, 2, 'ground'], ['censer', 2, 1, 'ground'], ['lantern', 2, 2, 'ground'], ['bonehound', 1, 2, 'ground']);
}

on('spawnEnemy', (kind, x, yBottom, depth, g) => {
  const C = e2_CLASSES[kind];
  return C ? new C(x, yBottom, depth, g) : null;
});

// Censer aura (never on a boss): +e2_censer_buff damage for every other enemy within e2_censer_aura px of a living Censer.
// The original damage is kept on the enemy and restored when it leaves the aura (or the censer dies).
on('update', (g, dt) => {
  if (!g.enemies) return;
  const cens = g.enemies.filter(e => e instanceof e2_Censer && e.alive);
  const R2 = tune.e2_censer_aura * tune.e2_censer_aura;
  for (const e of g.enemies) {
    if (e instanceof e2_Censer || typeof e.dmg !== 'number' || !e.rect) continue;
    const inAura = e.alive && !e.boss_name && cens.some(c => { const dx = c.rect.centerx - e.rect.centerx, dy = c.rect.centery - e.rect.centery; return dx * dx + dy * dy <= R2; });
    if (inAura && !e._e2_buffed) { e._e2_baseDmg = e.dmg; e.dmg = Math.round(e.dmg * (1 + tune.e2_censer_buff)); e._e2_buffed = true; }
    else if (!inAura && e._e2_buffed) { e.dmg = e._e2_baseDmg; e._e2_buffed = false; }
    if (e._e2_buffed && vrand() < dt * 8) e2_particle(g, e.rect.centerx + vuniform(-e.rect.w / 2, e.rect.w / 2), e.rect.bottom - vuniform(0, e.rect.h * 0.6), 0, vuniform(-60, -30), 0.5, e2_COL.EMBER, 2, -30);
  }
});

// Aura on the floor (drawn under the enemies) and an orange halo under each empowered enemy.
on('drawBack', (g, cam) => {
  if (!g.enemies) return;
  const fy = g.room ? g.room.floor_y : 470;
  for (const c of g.enemies) {
    if (!(c instanceof e2_Censer) || !c.alive) continue;
    const a = tune.e2_censer_aura, x = c.rect.centerx - cam, pulse = 0.5 + 0.5 * Math.sin(g.time * 3);
    if (x + a < 0 || x - a > 960) continue;
    ellipse(e2_COL.EMBER, x - a, fy - 14, a * 2, 28, 0, 18 + 10 * pulse);
    ellipse(e2_COL.EMBER, x - a, fy - 14, a * 2, 28, 2, 70 + 40 * pulse);
  }
  for (const e of g.enemies) {
    if (!e._e2_buffed || !e.alive || !e.rect) continue;
    const x = e.rect.centerx - cam;
    glowAlpha(x, e.rect.bottom - 4, Math.max(14, e.rect.w * 0.7), e2_COL.EMBER, 70);
  }
});

// Censer smoke slows the player.
on('moveSpeed', (v, p) => {
  const g = p && p.game;
  if (!g || !g.projectiles) return undefined;
  for (const pr of g.projectiles) if (pr instanceof e2_Smoke && pr.contains(p.rect)) return v * tune.e2_smoke_slow;
  return undefined;
});

// Figures scene (rect is positioned by the scene; no game: draws statically).
EXTRA_FIGURES.push(
  { name: 'Gnawer', make: () => { const e = new e2_Gnawer(0, 150, 1, null, false); e.facing = 1; return e; } },
  { name: 'Censer Bearer', make: () => { const e = new e2_Censer(0, 150, 1, null); e.facing = 1; return e; } },
  { name: 'Lantern Widow', make: () => { const e = new e2_Lantern(0, 150, 1, null); e.facing = 1; return e; } },
  { name: 'Bonehound', make: () => { const e = new e2_Bonehound(0, 150, 1, null, false); e.facing = 1; return e; } },
);
