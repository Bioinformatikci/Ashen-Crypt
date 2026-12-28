// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-11-18
'use strict';
// Enemies (state machines), projectiles and the Kiln Matron boss. Port of enemies.py + boss.py.
// States: idle -> chase -> windup (telegraph) -> attack -> recover -> chase; a hit without poise
// staggers (cancels the windup). Tuning comes from tune.<name> and TABLES (config.js).
// Gameplay randomness uses rng()/rngInt()/rngChoice(); particle jitter uses vrand()/vuniform().

const DANGER = [255, 70, 50];

// ---------------------------------------------------------------- small helpers
function _sign(v) { return v > 0 ? 1 : -1; }
function _len(x, y) { return Math.hypot(x, y); }
function _burst(world, x, y, color, n = 10, speed = 200, life, size, gravity) {
  const ps = world && world.particles;
  if (!ps) return;
  const args = [x, y, color, n, speed];
  if (life !== undefined) args.push(life);
  if (size !== undefined) args.push(size);
  if (gravity !== undefined) args.push(gravity);
  ps.burst(...args);
}
function _anySolid(r, solids) {
  for (const s of solids) if (r.colliderect(s)) return true;
  return false;
}

/** Depth multipliers [hp, dmg, souls] — same formula as Enemy. */
function depthMults(depth) {
  const d = depth - 1;
  const [hp, souls] = lp_foe(); // laps.js: later runs
  return [(1 + tune.enemy_hp_per_depth * d) * hp, 1 + tune.enemy_dmg_per_depth * d, (1 + tune.enemy_souls_per_depth * d) * souls];
}

/** Nearest ground top below y in column x (default when none). */
function groundBelow(x, y, solids, def) {
  let best = null;
  for (const s of solids) {
    if (s.left <= x && x <= s.right && s.top >= y - 4) {
      if (best === null || s.top < best) best = s.top;
    }
  }
  return best === null ? def : best;
}

/** Edge probe that keeps walkers on their platform. True = no ground ahead. */
function edgeBlocked(rect, vx, solids) {
  const px = vx > 0 ? rect.right + 2 : rect.left - 6;
  return !_anySolid(new R(px, rect.bottom, 4, 6), solids);
}

// ---------------------------------------------------------------- Enemy (hollow/archer/knight)
class Enemy {
  /** kind: key of TABLES.enemies; x/yBottom world coords; depth >= 1. */
  constructor(kind, x, yBottom, depth) {
    const t = TABLES.enemies[kind];
    this.kind = kind; this.t = t;
    const [hm, dm, sm] = depthMults(depth);
    this.max_hp = Math.trunc(t.hp * hm);
    this.hp = this.max_hp;
    this.dmg = Math.trunc(t.dmg * dm);
    this.souls = Math.trunc(t.souls * sm);
    const [w, h] = t.size;
    this.rect = new R(Math.trunc(x), Math.trunc(yBottom - h), w, h);
    this.pos = { x: this.rect.x, y: this.rect.y };
    this.vel = { x: 0, y: 0 };
    this.facing = -1;
    this.state = 'idle';
    this.state_t = 0;
    this.flash = 0;
    this.hit_player = false;
    this.depth = depth;
    // attack-variety flags, decided once on entering windup (rooms.js elites may force them)
    this.comboLeft = 0;      // extra follow-up swings queued after this one (hollow, reassembler)
    this.delayed = false;    // knight: held windup (normal + ep_delay_extra)
    this.antiair = false;    // this swing uses a taller, upward hitbox
    this.volley = 1;         // archer: arrows fired by this shot
    this.windup_len = t.windup;
  }

  get alive() { return this.hp > 0; }

  /** Enters windup and rolls the attack variant once (rng only past the onboarding floor). */
  _enterWindup(player) {
    const t = this.t;
    this.setState('windup');
    this.windup_len = t.windup;
    this.comboLeft = 0; this.delayed = false; this.volley = 1;
    if (this.depth >= tune.ep_combo_depth) {
      if (t.ranged) {
        if (rng() < tune.ep_volley_chance) this.volley = Math.max(1, Math.round(tune.ep_volley_count));
      } else if (this.kind === 'hollow' || this.kind === 'reassembler') {
        if (rng() < tune.ep_combo_chance) this.comboLeft = 1;
      } else if (this.kind === 'knight') {
        if (rng() < tune.ep_delay_chance) { this.delayed = true; this.windup_len = t.windup + tune.ep_delay_extra; }
      }
    }
    this._decideAntiAir(player);
  }

  /** Melee only: airborne player above our head -> taller upward hitbox for this swing. */
  _decideAntiAir(player) {
    this.antiair = !this.t.ranged && !!player && !player.onGround && player.rect.bottom < this.rect.top + 12;
  }

  /** Extends a melee hitbox upward when the current swing is anti-air. */
  _antiAirBox(hb) {
    if (hb && this.antiair) { hb.y -= tune.ep_antiair_h; hb.h += tune.ep_antiair_h; }
    return hb;
  }

  /** Fires this.volley arrows fanned by ±ep_volley_spread degrees (single arrow via world.spawnArrow). */
  _fire(world, player) {
    const n = this.volley;
    if (n <= 1 || !world.projectiles) { world.spawnArrow(this, player); return; }
    const spread = tune.ep_volley_spread * Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const a = aimArrow(this, player);
      const ang = (i / (n - 1) * 2 - 1) * spread;
      const c = Math.cos(ang), sn = Math.sin(ang);
      const vx = a.vel.x * c - a.vel.y * sn, vy = a.vel.x * sn + a.vel.y * c;
      a.vel.x = vx; a.vel.y = vy;
      world.projectiles.push(a);
    }
  }

  setState(s) { this.state = s; this.state_t = 0; }

  /** Applies damage; returns true when it died. */
  takeHit(dmg, fromX) {
    this.hp -= Math.trunc(dmg);
    this.flash = 0.12;
    const d = this.rect.centerx > fromX ? 1 : -1;
    if (this.t.poise && this.hp > 0) {
      this.vel.x = tune.pf_knock_heavy * d; // poised: a shove, no stagger
    } else {
      this.vel.x = tune.pf_knock_light * d; // light bodies are thrown and slide out (friction in update)
      this.vel.y = -tune.pf_knock_lift;
      this.setState('stagger');
    }
    return this.hp <= 0;
  }

  /** Melee hitbox while attacking (null otherwise / for ranged). */
  attackHitbox() {
    if (this.state !== 'attack' || this.t.ranged) return null;
    const [w, h] = this.t.reach;
    const x = this.facing > 0 ? this.rect.right : this.rect.left - w;
    return this._antiAirBox(new R(x, this.rect.y + 10, w, h));
  }

  update(dt, solids, player, world) {
    const t = this.t;
    this.state_t += dt;
    this.flash = Math.max(0, this.flash - dt);
    const dx = player.rect.centerx - this.rect.centerx;
    const dy = player.rect.centery - this.rect.centery;
    const dist = Math.abs(dx);
    let targetVx = 0;

    if (this.state === 'idle' || this.state === 'chase') {
      if (dist < t.aggro && Math.abs(dy) < 220 && !player.dead) {
        this.state = 'chase';
        this.facing = dx > 0 ? 1 : -1;
        if (t.ranged) {
          if (dist < t.keep) targetVx = -this.facing * t.speed;
          else if (dist > t.range) targetVx = this.facing * t.speed;
          if (dist <= t.range && this.state_t > 0.3) this._enterWindup(player);
        } else if (dist <= t.range && Math.abs(dy) < 60) {
          this._enterWindup(player);
        } else {
          targetVx = this.facing * t.speed;
        }
      } else {
        this.state = 'idle';
      }
    } else if (this.state === 'windup') {
      if (this.state_t >= this.windup_len) {
        this.setState('attack');
        this.hit_player = false;
        if (t.ranged) this._fire(world, player);
        else this.vel.x = this.facing * tune.ep_lunge; // lunge on the swing
      }
    } else if (this.state === 'attack') {
      if (this.state_t >= t.active) {
        if (this.comboLeft > 0 && !player.dead) {
          // follow-up swing: re-face and re-telegraph (ep_combo_gap >= 0.4 s)
          this.comboLeft--;
          this.facing = dx > 0 ? 1 : -1;
          this.setState('windup');
          this.windup_len = Math.max(0.4, tune.ep_combo_gap);
          this._decideAntiAir(player);
        } else this.setState('recover');
      }
    } else if (this.state === 'recover') {
      if (this.state_t >= t.recover) this.setState('chase');
    } else if (this.state === 'stagger') {
      if (this.state_t >= 0.3) this.setState('chase');
    }

    if (this.state === 'stagger') this.vel.x *= Math.max(0, 1 - tune.pf_knock_friction * dt);
    else if (this.state === 'attack') this.vel.x *= Math.max(0, 1 - 6 * dt);
    else this.vel.x += (targetVx - this.vel.x) * Math.min(1, 10 * dt);

    // do not walk off platform edges
    if (this.vel.x && this.state !== 'stagger' && edgeBlocked(this.rect, this.vel.x, solids)) this.vel.x = 0;

    this.vel.y = Math.min(this.vel.y + tune.gravity * dt, tune.max_fall);
    moveAndCollide(this.rect, this.pos, this.vel, dt, solids);

    const hb = this.attackHitbox();
    if (hb && !this.hit_player && hb.colliderect(player.rect)) {
      if (player.takeHit(this.dmg, this.rect.centerx)) {
        this.hit_player = true;
        world.onPlayerHit();
      }
    }
  }

  draw(cam) {
    drawEnemy(this.rect.move(-cam, 0), this.kind, this.facing, this.state, this.state_t,
      this.t.windup, this.flash > 0, this.hp / this.max_hp);
  }
}

// ---------------------------------------------------------------- Arrow
class Arrow {
  constructor(x, y, vx, vy, dmg) {
    this.pos = { x, y };
    this.vel = { x: vx, y: vy };
    this.dmg = dmg;
    this.alive = true;
    this.life = 4.0;
  }

  get rect() { return new R(Math.trunc(this.pos.x - 8), Math.trunc(this.pos.y - 3), 16, 6); }

  update(dt, solids, player, world) {
    this.vel.y += tune.arrow_gravity * dt;
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;
    this.life -= dt;
    const r = this.rect;
    if (this.life <= 0 || _anySolid(r, solids)) {
      this.alive = false;
    } else if (r.colliderect(player.rect) && player.takeHit(this.dmg, this.pos.x - this.vel.x)) {
      this.alive = false;
      world.onPlayerHit();
    }
  }

  draw(cam) { drawArrow(this.pos.x - cam, this.pos.y, this.vel.x, this.vel.y); }
}

/** Arrow aimed at the player, compensating for arrow gravity. */
function aimArrow(enemy, player) {
  const speed = tune.arrow_speed, grav = tune.arrow_gravity;
  const x = enemy.rect.centerx + enemy.facing * 16;
  const y = enemy.rect.y + 18;
  const dx = player.rect.centerx - x;
  const dy = player.rect.bottom - 36 - y; // a standing chest: crouching lets the arrow pass over
  const sgnSrc = dx ? dx : enemy.facing;
  const vx = sgnSrc < 0 ? -speed : speed;
  const t = Math.max(0.15, Math.abs(dx) / speed);
  let vy = (dy - 0.5 * grav * t * t) / t;
  vy = Math.max(-320, Math.min(320, vy));
  return new Arrow(x, y, vx, vy, enemy.dmg);
}

// ---------------------------------------------------------------- Ash Wisp
/** Flying ash spirit. hover -> windup (shake + dive line) -> dive -> stunned -> hover. */
class Wisp {
  constructor(x, yBottom, depth) {
    const T = TABLES.wisp;
    this.kind = 'wisp';
    this.W = 26; this.H = 24;
    const [hm, dm, sm] = depthMults(depth);
    this.max_hp = this.hp = Math.trunc(T.hp * hm);
    this.dmg = Math.trunc(T.dmg * dm);
    this.souls = Math.trunc(T.souls * sm);
    this.rect = new R(Math.trunc(x), Math.trunc(yBottom - this.H), this.W, this.H);
    this.pos = { x: this.rect.x, y: this.rect.y };
    this.vel = { x: 0, y: 0 };
    this.facing = -1;
    this.state = 'hover'; this.state_t = 0;
    this.flash = 0;
    this.cd = 0.8;
    this.time = x * 0.01;
    this.dive_target = { x: 0, y: 0 };
    this.dive_dir = { x: 0, y: 1 };
    this.dive_left = 0;
    this.hit_player = false;
  }

  get alive() { return this.hp > 0; }

  setState(s) { this.state = s; this.state_t = 0; }

  takeHit(dmg, fromX) {
    this.hp -= Math.trunc(dmg);
    this.flash = 0.12;
    const d = _sign(this.rect.centerx - fromX);
    if (this.state === 'hover' || this.state === 'windup' || this.state === 'stagger') {
      this.setState('stagger'); // cancels the windup
      this.vel.x = 240 * d; this.vel.y = -80;
    } else {
      this.vel.x += 120 * d;
    }
    return this.hp <= 0;
  }

  update(dt, solids, player, world) {
    const T = TABLES.wisp;
    this.time += dt;
    this.state_t += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.cd = Math.max(0, this.cd - dt);
    const cx = this.rect.centerx, cy = this.rect.centery;
    const px = player.rect.centerx, py = player.rect.centery;
    if (Math.abs(px - cx) > 4) this.facing = _sign(px - cx);
    const st = this.state;

    if (st === 'hover') {
      const engaged = !player.dead && _len(px - cx, py - cy) < T.aggro;
      let tx, ty;
      if (engaged) {
        tx = px + 36 * Math.sin(this.time * 1.3);
        ty = Math.max(30, player.rect.top - T.hover_h + 8 * Math.sin(this.time * 2.1));
      } else {
        tx = cx; ty = cy + 10 * Math.sin(this.time * 1.7);
      }
      const ox = tx - cx, oy = ty - cy, ol = _len(ox, oy);
      let wx = 0, wy = 0;
      if (ol > 1) { const s = Math.min(T.speed, ol * 3) / ol; wx = ox * s; wy = oy * s; }
      const k = Math.min(1, 5 * dt);
      this.vel.x += (wx - this.vel.x) * k;
      this.vel.y += (wy - this.vel.y) * k;
      if (engaged && this.cd <= 0 && ol < 55) {
        this.setState('windup');
        this.dive_target = { x: px, y: py };
      }
    } else if (st === 'windup') {
      const k = Math.max(0, 1 - 10 * dt);
      this.vel.x *= k; this.vel.y *= k;
      if (this.state_t >= T.windup) {
        const dx = this.dive_target.x - cx, dy = this.dive_target.y - cy, dl = _len(dx, dy);
        this.dive_dir = dl > 1 ? { x: dx / dl, y: dy / dl } : { x: 0, y: 1 };
        this.dive_left = Math.min(560, dl + 150);
        this.vel = { x: this.dive_dir.x * T.dive_speed, y: this.dive_dir.y * T.dive_speed };
        this.hit_player = false;
        this.setState('dive');
      }
    } else if (st === 'dive') {
      this.vel = { x: this.dive_dir.x * T.dive_speed, y: this.dive_dir.y * T.dive_speed };
      this.dive_left -= T.dive_speed * dt;
    } else if (st === 'stunned') {
      this.vel.x *= Math.max(0, 1 - 8 * dt);
      this.vel.y = Math.min(this.vel.y + tune.gravity * dt, tune.max_fall);
      if (this.state_t >= T.stun) {
        this.setState('hover');
        this.cd = T.cooldown;
        this.vel.x = 0; this.vel.y = -120;
        _burst(world, this.rect.centerx, this.rect.centery, PAL.EMBER, 8, 140);
      }
    } else if (st === 'stagger') {
      const k = Math.max(0, 1 - 6 * dt);
      this.vel.x *= k; this.vel.y *= k;
      if (this.state_t >= 0.3) {
        this.setState('hover');
        this.cd = Math.max(this.cd, 0.5);
      }
    }

    const bx = this.vel.x, by = this.vel.y;
    const grounded = moveAndCollide(this.rect, this.pos, this.vel, dt, solids);

    if (this.state === 'dive') {
      if (!this.hit_player && this.rect.inflate(6, 6).colliderect(player.rect)
        && player.takeHit(this.dmg, this.rect.centerx)) {
        this.hit_player = true;
        world.onPlayerHit();
      }
      const bumped = grounded || (bx && !this.vel.x) || (by && !this.vel.y);
      if (bumped || this.dive_left <= 0) {
        this.setState('stunned');
        this.vel.x = bx * 0.15; this.vel.y = 0;
        _burst(world, this.rect.centerx, this.rect.bottom, [90, 84, 92], 12, 180);
      }
    }
  }

  draw(cam) {
    const r = this.rect.move(-cam, 0);
    let trail = [0, -1];
    const vl = _len(this.vel.x, this.vel.y);
    if (this.state === 'dive') trail = [this.dive_dir.x, this.dive_dir.y];
    else if (vl > 30) trail = [this.vel.x / vl * 0.5, this.vel.y / vl * 0.5 - 0.5];
    const tgt = this.state === 'windup' ? [this.dive_target.x - cam, this.dive_target.y] : null;
    drawWisp(r, this.state, this.state_t, this.flash > 0, this.hp / this.max_hp, this.time, trail, tgt);
  }
}

// ---------------------------------------------------------------- Reassembler
/** Fights like a Hollow. HP 0 -> 'pile' (still alive, takeHit returns false). After the pile
 *  time it rises at full HP; one hit while piled kills it for good. */
class Reassembler extends Enemy {
  constructor(x, yBottom, depth) {
    super('reassembler', x, yBottom, depth);
    this.PILE_H = 24;
    this.destroyed = false;
    this.fx = [];
  }

  get alive() { return !this.destroyed && (this.hp > 0 || this.state === 'pile'); }

  _resize(h) {
    const bottom = this.rect.bottom;
    this.rect.h = h;
    this.rect.bottom = bottom;
    this.pos.y = this.rect.y;
  }

  takeHit(dmg, fromX) {
    if (this.state === 'pile') {
      this.destroyed = true;
      this.flash = 0.12;
      return true;
    }
    if (super.takeHit(dmg, fromX)) {
      this.hp = 0;
      this.setState('pile');
      this.vel.x *= 0.3; this.vel.y = 0;
      this._resize(this.PILE_H);
      this.fx.push('collapse');
    }
    return false;
  }

  update(dt, solids, player, world) {
    for (const f of this.fx) {
      if (f === 'collapse') _burst(world, this.rect.centerx, this.rect.bottom - 8, PAL.BONE_DARK, 14, 200);
      else if (f === 'rise') _burst(world, this.rect.centerx, this.rect.centery, PAL.EMBER, 18, 220);
    }
    this.fx.length = 0;
    if (this.state === 'pile' && this.state_t >= TABLES.reassembler_pile_time) {
      this._resize(this.t.size[1]);
      this.hp = this.max_hp;
      this.setState('recover'); // short recovery after rising
      this.fx.push('rise');
    }
    super.update(dt, solids, player, world);
  }

  draw(cam) {
    const r = this.rect.move(-cam, 0);
    const left = this.state === 'pile' ? TABLES.reassembler_pile_time - this.state_t : null;
    drawReassembler(r, this.facing, this.state, this.state_t, this.t.windup, this.flash > 0,
      this.hp / this.max_hp, left);
  }
}

// ---------------------------------------------------------------- Pyre Priest
/** Floor ring (red telegraph) -> flame column. Pushed into world.projectiles. */
class FlamePillar {
  constructor(x, groundY, dmg) {
    this.TELE = 0.8; this.ACTIVE = 0.35; this.W = 44; this.H = 170;
    this.x = x; this.ground_y = groundY; this.dmg = dmg;
    this.t = 0;
    this.alive = true;
    this.fired = false;
    this.hit = false;
  }

  get rect() {
    return new R(Math.trunc(this.x - Math.floor(this.W / 2)), Math.trunc(this.ground_y - this.H), this.W, this.H);
  }

  update(dt, solids, player, world) {
    this.t += dt;
    if (this.t >= this.TELE && !this.fired) {
      this.fired = true;
      _burst(world, this.x, this.ground_y - 10, PAL.EMBER, 16, 320);
      if ('shake' in world) world.shake = Math.max(world.shake, 3);
    }
    if (this.TELE <= this.t && this.t < this.TELE + this.ACTIVE && !this.hit
      && this.rect.colliderect(player.rect) && player.takeHit(this.dmg, this.x)) {
      this.hit = true;
      world.onPlayerHit();
    }
    if (this.t >= this.TELE + this.ACTIVE + 0.15) this.alive = false;
  }

  draw(cam) { drawFlamePillar(this.x - cam, this.ground_y, this.t, this.TELE, this.ACTIVE, this.W, this.H); }
}

/** Keeps its distance, calls 3 flame pillars under the player; blinks away when approached. */
class PyrePriest {
  constructor(x, yBottom, depth) {
    const T = TABLES.priest;
    this.kind = 'priest';
    this.W = 30; this.H = 54;
    const [hm, dm, sm] = depthMults(depth);
    this.max_hp = this.hp = Math.trunc(T.hp * hm);
    this.dmg = Math.trunc(T.dmg * dm);
    this.souls = Math.trunc(T.souls * sm);
    this.rect = new R(Math.trunc(x), Math.trunc(yBottom - this.H), this.W, this.H);
    this.pos = { x: this.rect.x, y: this.rect.y };
    this.vel = { x: 0, y: 0 };
    this.facing = -1;
    this.state = 'idle'; this.state_t = 0;
    this.flash = 0;
    this.time = 0;
    this.cast_cd = 1.0;
    this.blink_cd = 0;
    this.casts = 0;
    this.clouds = []; // [x, y, t] ash clouds (visual)
  }

  get alive() { return this.hp > 0; }

  setState(s) { this.state = s; this.state_t = 0; }

  takeHit(dmg, fromX) {
    this.hp -= Math.trunc(dmg);
    this.flash = 0.12;
    if (this.state !== 'blink') { // a hit does not cancel the blink
      const d = _sign(this.rect.centerx - fromX);
      this.vel.x = 260 * d; this.vel.y = -180;
      this.setState('stagger');
    }
    return this.hp <= 0;
  }

  _blink(player, solids, world) {
    const room = world && world.room;
    const width = room ? room.width : 1400;
    const floorY = room ? room.floor_y : this.rect.bottom;
    const px = player.rect.centerx;
    const lo = 80, hi = width - 130;
    let cands = [];
    for (const s of [-1, 1]) for (const d of [380, 440, 500]) cands.push(px + s * d);
    cands = cands.filter(x => lo <= x && x <= hi);
    const x = cands.length ? rngChoice(cands) : (px > width / 2 ? lo : hi);
    this.clouds.push([this.rect.centerx, this.rect.centery, 0]);
    this.rect.centerx = Math.trunc(x);
    this.rect.bottom = floorY;
    this.pos.x = this.rect.x; this.pos.y = this.rect.y;
    this.vel.x = 0; this.vel.y = 0;
    this.clouds.push([this.rect.centerx, this.rect.centery, 0]);
    _burst(world, this.rect.centerx, this.rect.centery, [96, 90, 96], 16, 160);
  }

  update(dt, solids, player, world) {
    const T = TABLES.priest;
    this.time += dt;
    this.state_t += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.cast_cd = Math.max(0, this.cast_cd - dt);
    this.blink_cd = Math.max(0, this.blink_cd - dt);
    for (const c of this.clouds) c[2] += dt;
    this.clouds = this.clouds.filter(c => c[2] < 0.6);

    const dx = player.rect.centerx - this.rect.centerx;
    const dy = player.rect.centery - this.rect.centery;
    const dist = Math.abs(dx);
    let targetVx = 0;
    const st = this.state;

    if (st === 'idle' || st === 'move') {
      if (player.dead || dist > T.aggro || Math.abs(dy) > 320) {
        this.state = 'idle';
      } else {
        this.state = 'move';
        this.facing = _sign(dx);
        if (dist < T.blink_dist && this.blink_cd <= 0) {
          this.setState('blink');
          _burst(world, this.rect.centerx, this.rect.centery, [96, 90, 96], 8, 90);
        } else if (this.cast_cd <= 0 && dist <= T.cast_range) {
          this.setState('cast');
          this.casts = 0;
        } else if (dist < T.keep_near) {
          targetVx = -this.facing * T.speed;
        } else if (dist > T.keep_far) {
          targetVx = this.facing * T.speed;
        }
      }
    } else if (st === 'cast') {
      this.facing = _sign(dx);
      while (this.casts < T.cast_count && this.state_t >= this.casts * T.cast_gap) {
        const x = player.rect.centerx;
        const def = world && world.room && world.room.floor_y !== undefined ? world.room.floor_y : player.rect.bottom;
        const gy = groundBelow(x, player.rect.bottom, solids, def);
        world.projectiles.push(new FlamePillar(x, gy, this.dmg));
        this.casts += 1;
      }
      if (this.casts >= T.cast_count && this.state_t >= (T.cast_count - 1) * T.cast_gap + 0.3) {
        this.cast_cd = T.cast_cd;
        this.setState('recover');
      }
    } else if (st === 'blink') {
      if (this.state_t >= T.blink_windup) {
        this._blink(player, solids, world);
        this.blink_cd = T.blink_cd;
        this.cast_cd = Math.min(this.cast_cd, 0.6);
        this.setState('recover');
      }
    } else if (st === 'recover') {
      if (this.state_t >= 0.7) this.setState('move');
    } else if (st === 'stagger') {
      if (this.state_t >= 0.3) this.setState('move');
    }

    if (st === 'stagger') this.vel.x *= Math.max(0, 1 - 6 * dt);
    else this.vel.x += (targetVx - this.vel.x) * Math.min(1, 10 * dt);
    if (this.vel.x && st !== 'stagger' && edgeBlocked(this.rect, this.vel.x, solids)) this.vel.x = 0;
    this.vel.y = Math.min(this.vel.y + tune.gravity * dt, tune.max_fall);
    moveAndCollide(this.rect, this.pos, this.vel, dt, solids);
  }

  draw(cam) {
    for (const [x, y, t] of this.clouds) drawAshCloud(x - cam, y, t / 0.6, Math.trunc(x));
    const r = this.rect.move(-cam, 0);
    let fade = 1.0;
    if (this.state === 'blink') {
      const k = this.state_t / TABLES.priest.blink_windup;
      fade = Math.trunc(this.state_t * 20) % 2 ? 1.0 - 0.7 * k : 0.35;
      drawAshCloud(r.centerx, r.centery, k * 0.5, 7);
    } else if (this.state === 'recover' && this.clouds.length) {
      fade = Math.min(1.0, 0.3 + this.state_t * 3);
    }
    drawPriest(r, this.facing, this.state, this.state_t, this.flash > 0, this.hp / this.max_hp, this.time, fade);
  }
}

// ---------------------------------------------------------------- Mourner
/** Shielded. Blocks frontal hits under break_dmg (block_chip damage, sparks). A hit from behind,
 *  or one of >= break_dmg, breaks the shield -> 'broken' stagger for broken_time. */
class Mourner extends Enemy {
  constructor(x, yBottom, depth) {
    super('mourner', x, yBottom, depth);
    this.shield = true;
    this.behind_t = 0;
    this.blocked = false; // true on the frame a block happened
    this.fx = [];
    this.shard_t = null;
  }

  takeHit(dmg, fromX) {
    const M = TABLES.mourner;
    const side = _sign(fromX - this.rect.centerx);
    if (this.shield) {
      if (side === this.facing && dmg < M.break_dmg) {
        this.hp -= Math.trunc(dmg * M.block_chip);
        this.blocked = true;
        this.vel.x = -side * 70;
        this.fx.push(['block', side]);
        return this.hp <= 0;
      }
      this.shield = false;
      this.t = Object.assign({}, this.t, { poise: false });
      this.hp -= Math.trunc(dmg);
      this.flash = 0.12;
      this.vel.x = -side * 180; this.vel.y = -160;
      this.setState('broken');
      this.shard_t = 0;
      this.fx.push(['break', side]);
      return this.hp <= 0;
    }
    return super.takeHit(dmg, fromX);
  }

  update(dt, solids, player, world) {
    const M = TABLES.mourner;
    for (const [kind, side] of this.fx) {
      const x = this.rect.centerx + side * 20;
      if (kind === 'block') {
        _burst(world, x, this.rect.centery - 4, PAL.EMBER, 10, 260, 0.25, 2);
        _burst(world, x, this.rect.centery - 4, [255, 240, 200], 5, 200, 0.18, 2);
      } else {
        _burst(world, x, this.rect.centery, [146, 134, 116], 18, 300);
        _burst(world, x, this.rect.centery, PAL.EMBER, 10, 220);
      }
    }
    this.fx.length = 0;
    this.blocked = false;
    if (this.shard_t !== null) {
      this.shard_t += dt;
      if (this.shard_t > 0.8) this.shard_t = null;
    }
    if (this.state === 'broken' && this.state_t >= M.broken_time) this.setState('chase');

    const prevFacing = this.facing, prevState = this.state, hadHit = this.hit_player;
    super.update(dt, solids, player, world);

    // with the shield up it turns slowly: getting behind it opens a window
    if (this.shield && this.facing !== prevFacing && (prevState === 'idle' || prevState === 'chase')) {
      this.behind_t += dt;
      if (this.behind_t < M.turn_delay) {
        this.facing = prevFacing;
        if (this.state === 'windup') this.state = 'chase';
      } else {
        this.behind_t = 0;
      }
    } else if (this.facing === prevFacing) {
      this.behind_t = 0;
    }

    // shield bash: strong knockback
    if (this.hit_player && !hadHit && this.shield) {
      player.vel.x = this.facing * M.bash_push;
      player.vel.y = -260;
    }
  }

  attackHitbox() {
    const hb = super.attackHitbox();
    if (hb && this.shield) {
      hb.y = this.rect.y + 6;
      hb.h = this.rect.h - 10;
      this._antiAirBox(hb);
    }
    return hb;
  }

  draw(cam) {
    const r = this.rect.move(-cam, 0);
    drawMourner(r, this.facing, this.state, this.state_t, this.t.windup, this.flash > 0,
      this.hp / this.max_hp, this.shield, this.state_t);
    if (this.shard_t !== null) drawShieldShards(r.centerx + this.facing * 18, r.centery, this.shard_t / 0.8);
  }
}

// ---------------------------------------------------------------- Boss: The Kiln Matron
/** Red floor circle telegraph, then a slag column from above. */
class SlagDrop {
  constructor(x, floorY, dmg, delay) {
    this.x = x; this.floor_y = floorY; this.dmg = dmg;
    this.t = -delay;
    this.alive = true;
    this.done = false;
  }

  update(dt, solids, player, world) {
    this.t += dt;
    if (this.t >= 0.8 && this.t <= 1.1 && !this.done) {
      const col = new R(Math.trunc(this.x - 26), 0, 52, Math.trunc(this.floor_y));
      if (col.colliderect(player.rect) && player.takeHit(this.dmg, this.x)) {
        this.done = true;
        world.onPlayerHit();
      }
    }
    if (this.t >= 0.8 && this.t - dt < 0.8) world.particles.burst(this.x, this.floor_y - 4, PAL.EMBER, 12, 220);
    if (this.t > 1.3) this.alive = false;
  }

  draw(cam) {
    if (this.t < 0) return;
    drawSlagDrop(this.x - cam, this.floor_y, this.t);
  }
}

/** Low shockwave travelling along the floor (jump over it). */
class Shockwave {
  constructor(x, floorY, direction, dmg) {
    this.x = x; this.floor_y = floorY; this.dir = direction; this.dmg = dmg;
    this.life = 1.8;
    this.alive = true;
  }

  get rect() { return new R(Math.trunc(this.x - 18), Math.trunc(this.floor_y - 26), 36, 26); }

  update(dt, solids, player, world) {
    this.x += this.dir * 430 * dt;
    this.life -= dt;
    if (this.life <= 0) this.alive = false;
    else if (this.rect.colliderect(player.rect) && player.takeHit(this.dmg, this.x - this.dir * 50)) world.onPlayerHit();
    if (vrand() < 0.5) world.particles.burst(this.x, this.floor_y - 4, PAL.BONE_DARK, 1, 120, 0.3, 3);
  }

  draw(cam) { drawShockwave(this.rect.move(-cam, 0), this.dir); }
}

/** Giant dome kiln. Bellows Breath / Slag Rain / Kiln Slam; phase 2 (<50% HP) leaves the lid
 *  open for 1.1 s after each attack (mouth weak point, x2 damage). */
class KilnMatron {
  constructor(x, yBottom, depth) {
    this.kind = 'kiln';
    this.boss_name = 'The Kiln Matron';
    this.room_w = 1300; // caller assigns the room width
    this.max_hp = Math.trunc(tune.boss_hp * (1 + tune.boss_hp_per_depth * (depth - 1)));
    this.hp = this.max_hp;
    this.souls = Math.trunc(tune.boss_souls * (1 + 0.5 * (depth - 1)));
    this.dmg = 1 + tune.enemy_dmg_per_depth * (depth - 1);
    this.rect = new R(Math.trunc(x), Math.trunc(yBottom - 150), 150, 150);
    this.floor_y = yBottom;
    this.pos_x = x;
    this.facing = -1;
    this.state = 'intro';
    this.state_t = 0;
    this.flash = 0;
    this.phase2 = false;
    this.last_attack = null;
    this.breath_hit = false;
    this.anim_t = 0; this.slam_t = -1; // cosmetic clocks for drawKiln
  }

  get alive() { return this.hp > 0; }

  setState(s) { this.state = s; this.state_t = 0; }

  /** Mouth box (world coords) — the phase-2 weak point and breath origin. */
  mouthRect() {
    const w = 46, h = 34;
    const cx = this.rect.centerx + this.facing * 30;
    return new R(cx - Math.floor(w / 2), this.rect.bottom - 70, w, h);
  }

  takeHit(dmg, fromX) {
    if (this.state === 'intro') return false;
    if (this.state === 'open') dmg *= 2;
    this.hp -= Math.trunc(dmg);
    this.flash = 0.1;
    return this.hp <= 0;
  }

  /** Low horizontal flame box in front of the mouth (world coords). */
  breathBox(reach = 1) {
    const m = this.mouthRect(), L = Math.max(1, Math.trunc(380 * reach));
    const x = this.facing > 0 ? m.right : m.left - L;
    return new R(x, Math.trunc(this.floor_y - 72), L, 72);
  }

  update(dt, solids, player, world) {
    this.state_t += dt; this.anim_t += dt;
    if (this.slam_t >= 0) this.slam_t += dt;
    this.flash = Math.max(0, this.flash - dt);
    const st = this.state, t = this.state_t;
    if (!this.phase2 && this.hp <= this.max_hp / 2) {
      this.phase2 = true;
      world.toast('The kiln lid cracks open!');
      world.shake = Math.max(world.shake, 14);
      world.particles.burst(this.rect.centerx, this.rect.top + 20, PAL.EMBER, 40, 320);
    }

    if (st === 'intro') {
      // waits out the boss title card (bosses.js) before the first attack
      if (t > bs_introTime()) this.setState('idle');
    } else if (st === 'idle') {
      // slide slowly toward the player
      const dx = player.rect.centerx - this.rect.centerx;
      this.facing = dx > 0 ? 1 : -1;
      if (Math.abs(dx) > 160) this.pos_x += this.facing * 45 * dt;
      if (t > (this.phase2 ? tune.bp_kiln_idle2 : tune.bp_kiln_idle)) {
        const options = ['breath', 'rain', 'slam', 'firing'].filter(a => a !== this.last_attack);
        if (Math.abs(dx) < 420) options.push('breath'); // prefer breath when close
        const atk = this.leaps > 0 ? 'slam' : rngChoice(options); // three leaps at her last mark (boss_plus.js)
        if (this.leaps > 0) this.leaps--;
        this.last_attack = atk;
        this.firing = atk === 'firing'; this.leap_x = null;
        this.setState((this.firing ? 'rain' : atk) + '_windup');              // she rears up the same way to fire the floor
        if (this.firing) world.projectiles.push(new bp_Firing(this, 0, this.room_w, this.phase2 ? 3 : 2));
        if (atk === 'slam' && (this.phase2 || Math.abs(dx) > tune.bp_leap_min)) { // out of reach is not out of danger: she leaps to where you stand
          this.leap_x = Math.max(40, Math.min(this.room_w - this.rect.w - 40, player.rect.centerx - this.rect.w / 2)); this.state_t = -tune.bp_leap_extra;
        }
        if (atk === 'rain') {
          const xs = [player.rect.centerx];
          const n = this.phase2 ? 4 : 3;
          for (let i = 0; i < n; i++) xs.push(rngInt(120, this.room_w - 120));
          xs.forEach((x, i) => world.projectiles.push(new SlagDrop(x, this.floor_y, Math.trunc(20 * this.dmg), i * 0.18)));
        }
      }
    } else if (st === 'breath_windup') {
      if (t > 0.7) {
        this.setState('breath');
        this.breath_hit = false;
      }
    } else if (st === 'breath') {
      // the flame reaches full length over 0.15 s; one burn per breath (no chain hits)
      const box = this.breathBox(Math.min(1, t / 0.15));
      if (!this.breath_hit && box.colliderect(player.rect) && player.takeHit(Math.trunc(22 * this.dmg), this.rect.centerx)) {
        this.breath_hit = true; world.onPlayerHit();
      }
      const m = this.mouthRect();
      const cols = [PAL.EMBER, [255, 200, 90], DANGER];
      for (let i = 0; i < 3; i++) {
        world.particles.p.push([m.centerx, m.centery + vuniform(-10, 20),
          this.facing * vuniform(300, 520), vuniform(-40, 30),
          0.7, 0.7, cols[Math.floor(vrand() * cols.length)], 6, 0]);
      }
      if (t > 1.2) this.afterAttack();
    } else if (st === 'rain_windup') {
      if (vrand() < 0.3) world.particles.burst(this.rect.centerx, this.rect.top, [90, 80, 90], 2, 80, 0.8, 5, -100);
      if (t > 1.4) this.afterAttack();
    } else if (st === 'slam_windup') {
      if (this.leap_x !== null && this.leap_x !== undefined && t > 0.1) this.pos_x += (this.leap_x - this.pos_x) * Math.min(1, dt / Math.max(dt, 0.56 - t));
      if (t > 0.6) {
        this.setState('slam'); this.slam_t = 0;
        world.shake = Math.max(world.shake, 16);
        world.particles.line(this.rect.left, this.rect.right, this.floor_y, PAL.BONE_DARK, 30);
        for (const d of [-1, 1]) {
          const x = this.rect.centerx + d * 80;
          world.projectiles.push(new Shockwave(x, this.floor_y, d, Math.trunc(18 * this.dmg)));
        }
        if (this.rect.inflate(30, 0).colliderect(player.rect)
          && player.takeHit(Math.trunc(30 * this.dmg), this.rect.centerx)) world.onPlayerHit();
      }
    } else if (st === 'slam') {
      if (t > 0.4) this.afterAttack();
    } else if (st === 'recover' || st === 'open') {
      if (t > (st === 'open' ? tune.bp_kiln_open : tune.bp_kiln_recover)) this.setState('idle');
    }

    this.pos_x = Math.max(40, Math.min(this.room_w - this.rect.w - 40, this.pos_x));
    this.rect.x = Math.round(this.pos_x);

    // body contact: push the player out
    const flying = this.state === 'slam_windup' && this.leap_x !== null && this.leap_x !== undefined && this.state_t > 0.1;
    if (!flying && this.rect.colliderect(player.rect) && !player.dead) {
      if (player.rect.centerx < this.rect.centerx) player.rect.right = this.rect.left;
      else player.rect.left = this.rect.right;
      player.pos.x = player.rect.x;
    }
  }

  /** Another attack straight away while her chain lasts, else the rest that is your turn. */
  afterAttack() {
    if (this.leaps > 0) { this.setState('idle'); this.state_t = 0.2; return; }
    this.chain = (this.chain || 0) + 1;
    const n = this.phase2 ? (this.hp < this.max_hp * tune.bp_kiln_rage ? 3 : 2) : 2;
    if (this.chain < n && (this.phase2 || rng() < tune.bp_kiln_chain)) { this.setState('idle'); this.state_t = 0.25; return; }
    this.chain = 0; this.setState(this.phase2 ? 'open' : 'recover');
  }

  draw(cam) { drawKiln(this, cam); }
}

// ---------------------------------------------------------------- factory
const _ENEMY_CLASSES = { wisp: Wisp, reassembler: Reassembler, priest: PyrePriest, mourner: Mourner, kiln: KilnMatron };

/** Right enemy instance for a kind name (hollow/archer/knight go to Enemy; 'kiln' = boss). */
function makeEnemy(kind, x, yBottom, depth) {
  const C = _ENEMY_CLASSES[kind];
  if (C) return new C(x, yBottom, depth);
  return new Enemy(kind, x, yBottom, depth);
}
