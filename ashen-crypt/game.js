// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-11-18
// Game logic: physics, skulls, effects, player, Ash Echo, floor generation and the Game itself
// (ported from physics.py, skulls.py, effects.py, player.py, echo.py, level.py, main.py).
// Enemies and the boss live in enemies.js; drawing in art.js / enemy_art.js.
'use strict';

// ---------------------------------------------------------------- extension layer (hooks + registries)
// Feature modules (meta.js, combat.js, skulls_plus.js, rooms.js, bosses.js, enemies2.js, audio.js)
// plug in through these, so the core loop stays one file.
const HOOKS = {};
/** Register fn for an event. */
function on(evt, fn) { (HOOKS[evt] || (HOOKS[evt] = [])).push(fn); }
/** Call every handler. */
function emit(evt, a, b, c, d, e, f) { const l = HOOKS[evt]; if (l) for (let i = 0; i < l.length; i++) l[i](a, b, c, d, e, f); } // fixed arity: no arg array per call
/** Pass v through every handler; a handler returning non-undefined replaces it. */
function pipe(evt, v, a, b, c, d, e) { const l = HOOKS[evt]; if (l) for (let i = 0; i < l.length; i++) { const r = l[i](v, a, b, c, d, e); if (r !== undefined) v = r; } return v; }
/** First handler returning a truthy value wins; null when none does. */
function ask(evt, a, b, c, d, e, f) { const l = HOOKS[evt]; if (l) for (let i = 0; i < l.length; i++) { const r = l[i](a, b, c, d, e, f); if (r) return r; } return null; }
/** Skull specials beyond ember/dash/slam: key -> { hitbox(p, t, skull) -> [R, dmg]|null, update(p, dt, game), start(p, game) }. */
const SPECIALS = {};
/** v0.6 skills (skull skill B / Rite and new A-skills): id -> same shape as SPECIALS { start, update, hitbox }. */
const SKILLS = {};
/** Skill body by id: SKILLS first, then SPECIALS. */
function skillDef(id) { return (id && (SKILLS[id] || SPECIALS[id])) || null; }
/** Room kinds beyond rest/combat/treasure/boss: kind -> { setup(room, depth), mapColor:[r,g,b], width?(depth) }. */
const ROOM_KINDS = {};
/** Extra game modes (overlays/screens inside a run): name -> { input(g, pressed, released) -> 'title'|'pause'|null, update(g, dt), draw(g) }. */
const MODES = {};
/** Extra entries for the figures scene: { name, make: () => drawable with draw(cam) and rect }. */
const EXTRA_FIGURES = [];

// ---------------------------------------------------------------- gameplay random helpers
/** Inclusive integer in [a, b] from the seeded rng(). */
function rngInt(a, b) { return a + Math.floor(rng() * (b - a + 1)); }
/** One element of arr from the seeded rng(). */
function rngChoice(arr) { return arr[Math.floor(rng() * arr.length)]; }
/** Weighted pick like random.choices(kinds, weights)[0]. */
function rngWeighted(items, weights) {
  const total = weights.reduce((s, w) => s + w, 0);
  let x = rng() * total;
  for (let i = 0; i < items.length; i++) { x -= weights[i]; if (x < 0) return items[i]; }
  return items[items.length - 1];
}

// ---------------------------------------------------------------- physics.py
/** AABB move: horizontal then vertical. Mutates rect/pos/vel. Returns true when standing on ground. */
function moveAndCollide(rect, pos, vel, dt, solids) {
  pos.x += vel.x * dt;
  rect.x = Math.round(pos.x);
  for (const s of solids) {
    if (rect.colliderect(s)) {
      if (vel.x > 0) rect.right = s.left; else if (vel.x < 0) rect.left = s.right;
      pos.x = rect.x; vel.x = 0;
    }
  }
  let onGround = false;
  pos.y += vel.y * dt;
  rect.y = Math.round(pos.y);
  for (const s of solids) {
    if (rect.colliderect(s)) {
      if (vel.y > 0) { rect.bottom = s.top; onGround = true; } else if (vel.y < 0) rect.top = s.bottom;
      pos.y = rect.y; vel.y = 0;
    }
  }
  return onGround;
}

// ---------------------------------------------------------------- skulls.py
/** Skull definition by key, from TABLES.skulls (key added). */
function SK(key) { const s = TABLES.skulls[key] || TABLES.skulls.wanderer; s.key = key in TABLES.skulls ? key : 'wanderer'; return s; }
const SKULL_KEYS = () => Object.keys(TABLES.skulls).filter(k => pipe('skullAvailable', true, k));

// ---------------------------------------------------------------- effects.py
// Particle rows: [x, y, vx, vy, life, total, color, size, gravity, kind?, rot?, vrot?, floorY?].
// kind: undefined = round mote · 'spark' = streak along its velocity · 'chip' = tumbling bone
// fragment that bounces once on floorY · 'star' = the white impact flash at a hit point.
class Particles {
  constructor() { this.p = []; }
  burst(x, y, color, n = 10, speed = 220, life = 0.5, size = 3, gravity = 600) {
    for (let i = 0; i < n; i++) {
      const a = vuniform(0, Math.PI * 2), s = vuniform(0.3, 1.0) * speed;
      this.p.push([x, y, Math.cos(a) * s, Math.sin(a) * s - speed * 0.3, life, life, color, size, gravity]);
    }
  }
  line(x0, x1, y, color, n = 20, life = 0.4) {
    for (let i = 0; i < n; i++) this.p.push([vuniform(x0, x1), y, vuniform(-40, 40), vuniform(-260, -80), life, life, color, 3, 700]);
  }
  /** Directional spray: n particles of kind around angle ang (rad) +- spread. */
  spray(x, y, ang, spread, kind, color, n, speed, life, size, gravity, floorY) {
    for (let i = 0; i < n; i++) {
      const a = ang + vuniform(-spread, spread), sp = speed * vuniform(0.55, 1.0), l = life * vuniform(0.7, 1.0);
      this.p.push([x, y, Math.cos(a) * sp, Math.sin(a) * sp, l, l, color, size * vuniform(0.8, 1.2), gravity, kind,
        vuniform(0, Math.PI), vuniform(-18, 18), floorY]);
    }
  }
  /** The white star at a hit point. */
  star(x, y, size, life = 0.09, color = PAL.WHITE) { this.p.push([x, y, 0, 0, life, life, color, size, 0, 'star', vuniform(0, 1.2), 0]); }
  update(dt) {
    for (const p of this.p) {
      p[0] += p[2] * dt; p[1] += p[3] * dt; p[3] += p[8] * dt; p[4] -= dt;
      if (p[9] === 'chip') {
        p[10] += p[11] * dt;
        if (p[12] !== undefined && p[1] > p[12] && p[3] > 0) { p[1] = p[12]; p[3] *= -0.32; p[2] *= 0.5; p[11] *= 0.4; }
      } else if (p[9] === 'spark') { p[2] *= 1 - Math.min(1, 3 * dt); }
    }
    keepIf(this.p, p => p[4] > 0);
  }
  draw(cam) {
    for (const q of this.p) {
      const [x, y, vx, vy, life, total, color, size, , kind, rot] = q;
      const k = life / total, sx = x - cam;
      if (sx < -60 || sx > 1020) continue;
      if (kind === 'spark') {
        const L = 0.026 + 0.026 * k;
        line(color, [sx - vx * L, y - vy * L], [sx, y], Math.max(1, size * k), 255 * Math.min(1, k * 1.6), 'round');
      } else if (kind === 'chip') {
        const c = Math.cos(rot) * size * 1.3, s = Math.sin(rot) * size * 1.3, a = 255 * Math.min(1, k * 2.5);
        line(color, [sx - c, y - s], [sx + c, y + s], Math.max(1.5, size * 0.75), a, 'round');
        circle(color, sx - c, y - s, size * 0.55, 0, a); circle(color, sx + c, y + s, size * 0.55, 0, a);
      } else if (kind === 'star') {
        const r = size * (1.25 - 0.6 * k), a = 255 * k;
        glowAdd(sx, y, size * 2.2, color, 0.7 * k);
        for (let i = 0; i < 2; i++) {
          const an = rot + i * Math.PI / 2, c = Math.cos(an) * r, s = Math.sin(an) * r;
          line(color, [sx - c, y - s], [sx + c, y + s], Math.max(1, 3 * k), a, 'round');
        }
        circle(color, sx, y, Math.max(1, size * 0.35 * k), 0, a);
      } else if (Math.max(...color) - Math.min(...color) > 80) { // ember: a hot core with a glowing tail
        const r = Math.max(0.6, size * k * 0.8), dx = vx * 0.03 * k, dy = vy * 0.03 * k, v = Math.hypot(dx, dy) || 1, nx = -dy / v * r, ny = dx / v * r;
        glowAdd(sx, y, size * CONFIG.fx_ember_glow.value, color, 0.3 * k);
        poly(color, [[sx + nx, y + ny], [sx - dx, y - dy], [sx - nx, y - ny]]); circle(color, sx, y, r);
        circle(lerpCol(color, PAL.WHITE, 0.7), sx, y, r * 0.5);
      } else dustPuff(color, sx, y, size * (CONFIG.fx_dust_size.value - k), k * 0.9);
    }
  }
}
/** Floating text. add(text, x, y, color, life, opts) — opts.size (px, default 16), opts.pop
 *  (damage number: punches in big, settles, drifts sideways and eases upward). */
class Floaters {
  constructor() { this.items = []; }
  add(text, x, y, color, life = 0.8, opts) {
    const o = opts || {};
    this.items.push({ text, x, y, color, life, total: life, size: o.size || 16, pop: !!o.pop, vx: o.pop ? vuniform(-30, 30) : 0, vy: o.pop ? -120 : -45 });
  }
  update(dt) {
    for (const f of this.items) {
      f.x += f.vx * dt; f.y += f.vy * dt; f.life -= dt;
      if (f.pop) { f.vy *= 1 - Math.min(1, 4.5 * dt); f.vx *= 1 - Math.min(1, 3 * dt); }
    }
    keepIf(this.items, f => f.life > 0);
  }
  draw(cam) {
    for (const f of this.items) {
      const age = f.total - f.life, a = 255 * Math.min(1, f.life * 3);
      let sc = 1;
      if (f.pop) sc = age < 0.06 ? 0.7 + 0.9 * (age / 0.06) : 1 + 0.6 * Math.max(0, 1 - (age - 0.06) / 0.14);
      const font = 'bold ' + Math.round(f.size * sc) + 'px ' + SANS;
      G.font = font; const hw = G.measureText(f.text).width / 2 + 6; // keep long texts fully on screen
      const x = Math.trunc(Math.max(hw, Math.min(960 - hw, f.x - cam))), y = Math.trunc(Math.max(12, f.y));
      textC(f.text, font, PAL.BLACK, x + 1.5, y + 2, a * 0.75);
      textC(f.text, font, f.color, x, y, a);
    }
  }
}

// ---------------------------------------------------------------- player.py
/** Developer mode, chosen on the title screen: every hit kills, and nothing the run earns is saved. */
let devMode = /[?&]dev=1\b/.test(location.search);
class Player {
  constructor(game) {
    this.game = game;
    this.W = 28; this.H = 52;
    this.rect = new R(0, 0, this.W, this.H);
    this.pos = { x: 0, y: 0 }; this.vel = { x: 0, y: 0 };
    this.facing = 1; this.onGround = false; this.jumpsLeft = 0; this.coyote = 0; this.jumpBuffer = 0;
    this.hp = 1; this.stamina = 0; this.staminaWait = 0; this.flasks = tune.flask_charges;
    this.action = null; this.actionT = 0; this.actionDur = 0; this.actionSkull = 'wanderer';
    this.healed = false; this.slamFired = false; this.iframes = 0; this.hurtT = 0;
    this._cds = {}; this.skillId = null; this._skillPend = null; this._skillTry = null; this.skRes = {}; // _cds: per-skull cooldowns [special, skill B, Rite]; id of the running skill, per-skull resources
    this.holdT = 0; this.chargeArmed = false; this._kd = null; // v0.6 hold-J charge
    this.swapCd = 0; this.hitTargets = new Set(); this.buffered = null;
    this.lastHitT = 99; this.resonance = false; this.actionResonant = false; this.events = [];
    // [player variety] three-hit chain (comboStep 0..2, comboT = time left to chain) and air slash
    this.comboStep = 0; this.comboT = 0; this.airAtk = false; this.pogoUsed = false;
    this.crouching = false; this.riseT = 0;
    this.comboLock = 0; this.swingK = 1; // v0.8: s until the next attack after a full combo; time scale of the running swing
    this.anim = typeof PlayerAnim === 'function' ? new PlayerAnim() : null; // anim.js: fluid animation state
  }
  get skull() { return SK(this.game.skulls[this.game.skullIdx]); }
  get maxHp() { return Math.max(1, Math.round(pipe('maxHp', tune.player_hp + this.game.stats.vigor * tune.vigor_hp, this))); }
  get maxStamina() { return pipe('maxStamina', tune.player_stamina + this.game.stats.endurance * tune.endurance_stamina, this); }
  get dmgMult() { return pipe('dmgMult', 1 + this.game.stats.strength * tune.strength_mult, this); }
  get dead() { return this.hp <= 0; }
  get maxFlasks() { return pipe('flaskCharges', tune.flask_charges, this); }
  /** Cooldowns of the worn skull: [special, skill B, Rite, skill 4], s. Each skull keeps its own, so a swap never skips a wait. */
  get skillCd() { const k = this.skull.key; return this._cds[k] || (this._cds[k] = [0, 0, 0, 0]); }
  get specialCd() { return this.skillCd[0]; }
  set specialCd(v) { this.skillCd[0] = v; }
  /** Id of the special/skill the current action runs (skill B / Rite id, else the skull's special). */
  get activeSpecialId() { return this.skillId || SK(this.actionSkull).special; }
  /** Skill definition {id,name,res,cost,cd,dur} for slot 1 (B) or 2 (Rite) of the worn skull, or null. */
  /** Keeps a skill pressed during another move until that move ends (a later press replaces it). */
  bufferSkill(name) { this.buffered = [name, Math.min(tune.skill_buffer, Math.max(tune.input_buffer, this.actionDur - this.actionT + 0.05))]; }
  skillAt(idx) { const s = this.skull; return (s.skills && s.skills[idx - 1]) || null; }
  /** Amount of skull resource `id` stored for skull `key` (default: worn skull). */
  resGet(id, key) { const o = this.skRes[key || this.skull.key]; return (o && o[id]) || 0; }
  /** Adds n (may be negative) to resource `id`, clamped to [0,max]; returns the new value. */
  resAdd(id, n, max = Infinity, key) {
    const k = key || this.skull.key, o = this.skRes[k] || (this.skRes[k] = {});
    return (o[id] = Math.max(0, Math.min(max, (o[id] || 0) + n)));
  }
  get dashing() { return this.action === 'special' && !this.skillId && SK(this.actionSkull).special === 'dash'; }
  get invincible() {
    const di = this.action === 'dodge' && tune.dodge_iframe_start <= this.actionT && this.actionT <= tune.dodge_iframe_end;
    return di || this.dashing || this.iframes > 0 || !!ask('playerInvincible', this);
  }
  canCancelIntoDodge() { return this.action === 'attack' && this.actionT > SK(this.actionSkull).active[1] * this.atkK; }
  /** Timing scale of the current attack (duration and active window), fixed when the swing starts. */
  get atkK() { return this.action === 'attack' ? this.swingK : 1; }
  /** Starts combo swing `step` (0 down, 1 up, 2 thrust) or an air slash; the third hit locks attacks for pc_combo_lock s. */
  startSwing(step, air) {
    const base = this.skull.atk_time, speed = pipe('attackSpeed', 1, this);
    this.swingK = Math.max(base * (air ? tune.pc_air_time : step === 2 ? tune.pc_fin_time : tune.pc_swing_time), tune.pc_min_swing) / base / speed;
    this.start('attack', base * this.swingK);
    this.comboStep = step; this.comboT = 0; this.airAtk = air;
    if (step > 0) this.vel.x = this.facing * Math.max(tune.pc_step_in, this.vel.x * this.facing);
    if (step === 2) this.comboLock = this.actionDur + tune.pc_combo_lock;
  }
  /** Clear the ground chain (dodge, hurt, skull swap, special, heal). */
  resetCombo() { this.comboStep = 0; this.comboT = 0; }
  /** Game calls this for every enemy a melee swing connects with: the first hit of an air slash pogoes once. */
  onMeleeHit(en) {
    if (this.action === 'attack' && !this.airAtk && this.comboStep < 2 && en && en.vel && !en.boss_name && typeof en.vel.x === 'number') {
      en.vel.x *= tune.pc_hold_knock; if (en.vel.y < 0) en.vel.y *= 0.4; // held in front for the next hit; the thrust throws them
    }
    if (this.action === 'attack' && this.airAtk && !this.pogoUsed && (!en || !en.rect || hurtBox(en).bottom > this.rect.bottom - 8)) { // only off something at or under the feet
      this.pogoUsed = true; this.vel.y = -tune.pc_pogo_speed; this.events.push(['pogo']);
    }
  }
  /** Crouch (hold S): a shorter body with the feet in place. Standing up waits for headroom. */
  setCrouch(on_) {
    if (on_ === this.crouching) return;
    const h = on_ ? tune.pc_crouch_h : this.H, top = this.rect.bottom - h;
    if (!on_ && this.game.room && this.game.room.solids.some(s => s.colliderect(new R(this.rect.x, top, this.W, h)) && s.top < this.rect.top)) return;
    this.crouching = on_; this.rect.h = h; this.rect.y = top; this.pos.y = top;
  }
  place(x, y) { this.crouching = false; this.rect.h = this.H; this.pos.x = x; this.pos.y = y; this.rect.x = x; this.rect.y = y; this.vel.x = this.vel.y = 0; this.facing = 1; }
  restore() {
    this.hp = this.maxHp; this.stamina = this.maxStamina; this.flasks = this.maxFlasks;
    this.action = null; this.iframes = this.hurtT = this.comboLock = 0; this._cds = {};
  }
  spend(cost) {
    if (this.stamina <= 0) return false; // souls-style: allowed while > 0, may go negative
    this.stamina -= cost; this.staminaWait = tune.stamina_delay; return true;
  }
  start(name, dur) {
    if (name !== 'attack') this.setCrouch(false);
    this.action = name; this.actionT = 0; this.actionDur = dur; this.actionSkull = this.skull.key;
    this.hitTargets.clear(); this.events.push(['start', name]);
    this.healed = false; this.slamFired = false; this.actionResonant = false;
    this.airAtk = false; this.pogoUsed = false;
    this.skillId = name === 'special' ? this._skillPend : null; this._skillPend = null;
    if (name !== 'attack') this.resetCombo();
    if ((name === 'attack' || name === 'special') && this.resonance) { this.actionResonant = true; this.resonance = false; }
    emit('actionStart', this, name);
  }
  /** Active attack box and damage, or null. */
  hitbox() {
    if (this.action !== 'attack' && this.action !== 'special') return null;
    const h = this._rawHitbox();
    if (h && this.actionResonant) return [h[0], h[1] * tune.resonance_mult];
    return h;
  }
  _rawHitbox() {
    const s = SK(this.actionSkull), t = this.actionT;
    const front = (w, h, dy) => new R(this.facing > 0 ? this.rect.right : this.rect.left - w, this.rect.bottom - this.H + dy + (this.crouching ? 12 : 0), w, h);
    if (this.action === 'attack') {
      const k = this.atkK;
      if (s.active[0] * k <= t && t <= s.active[1] * k) {
        if (this.airAtk) { // air slash: everything the arc crosses, from head height in front down to under the feet
          const back = s.reach[0] / 2 - tune.pc_air_fwd, w = back + this.W / 2 + s.reach[0], top = this.rect.bottom - this.H + 4;
          return [new R(this.facing > 0 ? this.rect.centerx - back : this.rect.centerx + back - w, top, w, this.rect.bottom + 4 + s.reach[1] - top), s.dmg * this.dmgMult];
        }
        if (this.comboStep === 2) { // finisher: a long forward thrust, heavy damage
          const fw = s.reach[0] * tune.pc_fin_reach, fh = s.reach[1];
          return [front(fw, fh, 8 - (fh - s.reach[1]) / 2), s.dmg * tune.pc_dmg * tune.pc_fin_dmg * this.dmgMult];
        }
        return [front(s.reach[0], s.reach[1], 8), s.dmg * tune.pc_dmg * (this.comboStep === 1 ? tune.pc_hit2_dmg : 1) * this.dmgMult];
      }
    } else if (this.skillId && skillDef(this.skillId)) {
      const d = skillDef(this.skillId);
      return d.hitbox ? d.hitbox(this, t, s) : null;
    } else if (s.special === 'ember') {
      if (t >= 0.12 && t <= 0.30) return [front(92, 60, -6), s.dmg * 2.2 * this.dmgMult];
    } else if (s.special === 'dash') {
      return [this.rect.inflate(24, 10), s.dmg * 1.6 * this.dmgMult];
    } else if (s.special === 'slam') {
      if (t >= 0.25 && t <= 0.36) return [new R(this.rect.centerx - 170, this.rect.bottom - 44, 340, 48), s.dmg * 2.5 * this.dmgMult];
    } else if (skillDef(s.special) && skillDef(s.special).hitbox) {
      return skillDef(s.special).hitbox(this, t, s);
    }
    return null;
  }
  keyUp(code) {
    if (this.dead) return;
    if (code === 'Space' && this.vel.y < 0 && this.action === null) this.vel.y *= tune.jump_cut;
  }
  keyDown(code) {
    if (this.dead) return;
    const free = this.action === null, g = this.game;
    if (code === 'Space') {
      this.jumpBuffer = tune.jump_buffer;
      if (free && !(this.onGround || this.coyote > 0) && this.jumpsLeft > 0) {
        this.vel.y = -tune.jump_speed * 0.9; this.jumpsLeft--; this.jumpBuffer = 0; this.events.push(['double_jump']);
      }
    } else if (code === 'KeyJ') this.tryAction('attack');
    else if (code === 'KeyK') this.tryAction('dodge');
    else if (code === 'KeyU') this.tryAction('special'); // skill 1
    else if (code === 'KeyI') this.trySkill(1); // skill 2
    else if (code === 'KeyO') this.trySkill(2); // skill 3 (Rite)
    else if (code === 'Skill4') this.trySkill(3); // skill 4
    else if (code === 'KeyE' && free && this.flasks > 0 && this.onGround) { this.flasks--; this.start('heal', tune.flask_time); }
    else if (code === 'KeyL' && free && this.swapCd <= 0 && g.skulls.length > 1) {
      g.skullIdx = (g.skullIdx + 1) % g.skulls.length;
      this.swapCd = tune.swap_cd; this.resetCombo();
      this.events.push(['swap', this.skull.key]);
      if (this.lastHitT <= tune.resonance_window) {
        this.resonance = true;
        this.stamina = Math.min(this.maxStamina, this.stamina + tune.resonance_stamina);
        this.events.push(['resonance']);
      }
    }
  }
  /** Try to start an action; when busy remember it for input_buffer seconds. */
  tryAction(name, buffer = true) {
    const free = this.action === null || (name === 'dodge' && this.canCancelIntoDodge());
    let ok = false;
    if (free && !this.dead) {
      const s = this.skull;
      if (name === 'attack' && this.comboLock <= 0 && this.spend(tune.attack_cost)) {
        // [player variety] airborne -> air slash (never advances the chain); grounded -> chain 0,1,2
        // when pressed (or buffered) within pc_chain_window of the previous swing.
        const air = !this.onGround, chain = !air && this.comboT > 0 && this.comboStep < 2;
        this.startSwing(chain ? this.comboStep + 1 : 0, air); ok = true;
      }
      else if (name === 'dodge' && this.spend(tune.dodge_cost)) { this.start('dodge', tune.dodge_time); ok = true; }
      else if (name === 'special' && pipe('canSpecial', this.specialCd <= 0, this, s) && this._spendSpecial(pipe('specialCost', s.sp_cost, this, s))) {
        this.start('special', s.sp_dur); this.specialCd = tune.sp_free_cd; this.events.push(['special', s.special]); ok = true;
        { const sd = skillDef(s.special); if (sd && sd.start) sd.start(this, this.game); }
        emit('specialUsed', this, s);
        emit('skillUsed', this.game, this, s.special, 0);
      }
    }
    if (ok) this.buffered = null;
    else if (buffer && (!free || (name === 'special' && this.specialCd > 0 && this.specialCd <= tune.input_buffer)
      || (name === 'attack' && this.comboLock > 0 && this.comboLock <= tune.input_buffer))) // busy, or a few frames from ready
      this.buffered = [name, Math.max(tune.input_buffer, name === 'attack' && this.action === 'attack' ? this.actionDur - this.actionT + 0.05 : name === 'special' && this.action !== null ? Math.min(tune.skill_buffer, this.actionDur - this.actionT + 0.05) : 0)]; // a press during a swing always chains
    else if (name === 'attack' && this.comboLock > 0 && free && !this.dead) this.events.push(['combo_wait']);
    return ok;
  }
  /** v0.6 skill slot 1 (B) or 2 (Rite). Old skulls: B does their normal special, Rite is denied.
   *  Gates: free action, skillCd[idx], own resource (def.res/def.cost), pipes canSkill/skillCost. No skill costs Ember. Returns true when it started. */
  trySkill(idx) {
    const s = this.skull, def = this.skillAt(idx), g = this.game;
    if (!def) { if (idx === 1) return this.tryAction('special'); if (g && !this.dead && this.action === null) g.sfx('deny'); return false; }
    if (this.dead) return false;
    if (this.action !== null) { this.bufferSkill('skill' + idx); return false; } // busy: it comes out when the move ends
    const cost = def.cost ? pipe('skillCost', def.cost, this, def.id) : 0;
    this._skillTry = { idx, def };
    const weak = this.skillWeak = !!def.res && this.resGet(def.res) < cost; // a Rite without its full resource still works, only weaker
    let ok = this.skillCd[idx] <= 0 && pipe('canSkill', true, this, def, idx);
    if (!ok) { if (this.skillCd[idx] > 0 && this.skillCd[idx] <= tune.input_buffer) this.buffered = ['skill' + idx, tune.input_buffer + 0.05]; else if (g) g.sfx('deny'); }
    else if (idx === 1 && !pipe('canSpecial', true, this, s)) ok = false; // another module may refuse
    else if (!this._spendSpecial(idx === 1 ? pipe('specialCost', def.sp_cost || 0, this, s) : (def.sta || 0))) ok = false;
    if (ok) {
      this._skillPend = def.id;
      this.start('special', def.dur || s.sp_dur); this.skillCd[idx] = idx === 1 ? tune.sp_free_cd : weak ? Math.max(def.cd || 0, tune.skill_weak_cd) : def.cd || 0; this.events.push(['special', def.id]);
      if (def.res && cost && !weak) this.resAdd(def.res, -cost);
      const sd = skillDef(def.id); if (sd && sd.start) sd.start(this, g);
      if (idx === 1) emit('specialUsed', this, s);
      emit('skillUsed', g, this, def.id, idx);
      this.buffered = null;
    }
    this._skillTry = null;
    return ok;
  }
  /** Hold-J charge: after a swing ends, holding J for wp_hold_s arms it; releasing fires emit('weaponCharge', g, p). Never delays a tap. */
  _chargeStep(dt, keyDown) {
    const held = keyDown('KeyJ');
    if (!held) { if (this.chargeArmed && this.action === null && !this.dead) emit('weaponCharge', this.game, this); this.chargeArmed = false; this.holdT = 0; }
    else if (this.action !== null || this.dead) { this.chargeArmed = false; this.holdT = 0; }
    else { this.holdT += dt; if (this.holdT >= tune.wp_hold_s) this.chargeArmed = true; }
  }
  /** A special's stamina: a cost of 0 always passes. */
  _spendSpecial(cost) { return cost <= 0 ? true : this.spend(cost); }
  /** Returns true when damage was applied. */
  takeHit(dmg, fromX) {
    if (this.invincible || this.dead) return false;
    if (ask('playerHitIntercept', this, dmg, fromX)) return false; // e.g. a parry or a perfect dodge
    const poise = !!ask('playerPoise', this); // v0.8: an empowered Warden is hurt but never moved or interrupted
    dmg = lp_cap(pipe('playerTakeDamage', dmg, this, fromX), this);
    this.hp = Math.max(0, this.hp - Math.trunc(dmg));
    emit('playerHurt', this, dmg, fromX);
    this.iframes = tune.hurt_iframes; if (poise && this.hp > 0) return true;
    this.hurtT = 0.22;
    this.vel.x = this.rect.centerx > fromX ? 260 : -260; this.vel.y = -300;
    if (this.action === 'attack' || this.action === 'heal') this.action = null; // the flask is spent
    this.resetCombo();
    return true;
  }
  update(dt, solids, keyDown) {
    for (const k of ['iframes', 'hurtT', 'swapCd', 'coyote', 'jumpBuffer', 'comboT', 'comboLock']) this[k] = Math.max(0, this[k] - dt);
    this.lastHitT += dt;
    for (const k in this._cds) { const c = this._cds[k]; for (let i = 0; i < c.length; i++) c[i] = Math.max(0, c[i] - dt); }
    this._kd = keyDown;
    if (tune.v06_content) this._chargeStep(dt, keyDown);
    if (this.action) {
      this.actionT += dt;
      if (this.action === 'heal' && !this.healed && this.actionT >= tune.flask_time * 0.55) {
        this.healed = true; this.hp = Math.min(this.maxHp, this.hp + pipe('flaskHeal', tune.flask_heal, this)); this.events.push(['healed']);
      }
      if (this.action === 'special' && !this.skillId && SK(this.actionSkull).special === 'slam' && !this.slamFired && this.actionT >= 0.25) {
        this.slamFired = true; this.events.push(['slam']);
      }
      const spd = this.action === 'special' && skillDef(this.activeSpecialId);
      if (spd && spd.update) spd.update(this, dt, this.game);
      if (this.action && this.actionT >= this.actionDur) {
        // leave a roll at run speed at most, so the exit is crisp, not an ice slide
        if (this.action === 'dodge' || this.dashing) this.vel.x = Math.sign(this.vel.x) * Math.min(Math.abs(this.vel.x), this.skull.speed);
        if (this.action === 'attack' && !this.airAtk && this.comboStep < 2) this.comboT = tune.pc_chain_window; // open the chain window
        this.action = null;
      }
    }
    if (this.buffered) {
      const name = this.buffered[0], left = this.buffered[1] - dt;
      this.buffered = left > 0 ? [name, left] : null;
      if (this.buffered && (this.action === null || (name === 'dodge' && this.canCancelIntoDodge()))
        && !(name === 'special' && this.specialCd > 0) && !(name === 'attack' && this.comboLock > 0)) {
        if (name.startsWith('skill')) { if (this.skillCd[+name[5]] <= 0) { this.buffered = null; this.trySkill(+name[5]); } }
        else { this.tryAction(name, false); this.buffered = null; }
      }
    }
    const s = this.skull;
    this.setCrouch(this.onGround && !this.dead && this.hurtT <= 0 && (this.action === null || this.action === 'attack') && keyDown('KeyS'));
    if (this.dead) this.vel.x *= 0.9;
    else if (this.action === 'dodge') this.vel.x = tune.dodge_speed * this.facing;
    else if (this.dashing) { this.vel.x = 950 * this.facing; this.vel.y = 0; }
    else if (this.hurtT > 0) { /* keep knockback */ }
    else {
      const dir = (keyDown('KeyD') ? 1 : 0) - (keyDown('KeyA') ? 1 : 0);
      const mult = this.action === 'attack' && this.airAtk ? tune.pc_air_move : ({ attack: 0.35, heal: 0.3, special: 0.15 }[this.action] || 1) * (this.crouching ? tune.pc_crouch_move : 1);
      const target = dir * pipe('moveSpeed', s.speed, this) * mult, v = this.vel.x;
      // short ramp up / down (a few frames), near-instant reversal: responsive, never floaty
      let acc;
      if (!this.onGround) acc = tune.pf_air_accel;
      else if (target === 0) acc = tune.pf_ground_decel;
      else if (v !== 0 && Math.sign(target) !== Math.sign(v)) acc = tune.pf_turn_accel;
      else acc = Math.abs(target) > Math.abs(v) ? tune.pf_ground_accel : tune.pf_ground_decel;
      const step = acc * dt;
      this.vel.x = Math.abs(target - v) <= step ? target : v + Math.sign(target - v) * step;
      if (dir && this.action === null) this.facing = dir;
    }
    if (this.jumpBuffer > 0 && this.action === null && !this.dead && (this.onGround || this.coyote > 0)) {
      this.vel.y = -tune.jump_speed; this.events.push(['jump']);
      this.jumpBuffer = 0; this.coyote = 0; this.onGround = false;
    }
    if (!this.dashing) {
      let g = tune.gravity;
      const held = keyDown('Space');
      if (this.vel.y > 0) g *= tune.fall_gravity_mult;
      if (Math.abs(this.vel.y) < tune.apex_hang_speed && held && !this.onGround) g *= tune.apex_hang_mult;
      this.vel.y = Math.min(this.vel.y + g * dt, tune.max_fall);
    }
    const was = this.onGround;
    this.onGround = moveAndCollide(this.rect, this.pos, this.vel, dt, solids);
    if (this.onGround) this.jumpsLeft = s.jumps - 1;
    else if (was && this.vel.y >= 0) this.coyote = tune.coyote_time;
    if (this.staminaWait > 0) this.staminaWait -= dt;
    else if (!['dodge', 'attack', 'special'].includes(this.action)) this.stamina = Math.min(this.maxStamina, this.stamina + tune.stamina_regen * dt);
    if (this.anim) this.anim.step(this, dt);
  }
  draw(cam) {
    const blink = this.iframes > 0 && this.action !== 'dodge' && Math.trunc(this.iframes * 20) % 2 === 0;
    const sk = this.action ? SK(this.actionSkull) : this.skull;
    drawPlayer(this.rect.move(-cam, 0), this.facing, sk.key, sk.color, this.action, this.actionT, this.actionDur, (this.action === 'special' && this.skillId) || sk.special, sk.reach, blink, this.anim);
  }
}

// ---------------------------------------------------------------- echo.py (Ash Echo)
const FLOOR_Y = 540 - 70;
class Recorder {
  constructor() { this.frames = []; }
  clear() { this.frames = []; }
  record(p) {
    const key = p.action ? SK(p.actionSkull).key : p.skull.key;
    this.frames.push([p.rect.x, p.rect.bottom - p.H, p.facing, key, p.action, p.actionT, p.actionDur]);
    const max = Math.round(tune.echo_seconds * 60);
    if (this.frames.length > max) this.frames.splice(0, this.frames.length - max);
  }
}
let _echoLayer = null;
class AshEcho {
  constructor(frames, souls) {
    frames = frames.slice();
    if (frames.length < 30) {
      const base = frames.length ? frames : [[100, FLOOR_Y - 52, 1, 'wanderer', null, 0, 0]];
      frames = []; for (let i = 0; i < 30; i++) frames.push(...base);
    }
    this.frames = frames; this.souls = souls; this.i = 0;
    this.rect = new R(0, 0, 28, 52); this.hitPlayerCycle = -1; this.cycle = 0; this.alive = true; this.t = 0;
    this._apply();
  }
  _apply() {
    const [x, y, facing, key, action, at, ad] = this.frames[this.i];
    this.rect.x = x; this.rect.y = y;
    Object.assign(this, { facing, key, action, actionT: at, actionDur: ad });
  }
  get dodging() { return this.action === 'dodge'; }
  attackHitbox() {
    if (this.action !== 'attack') return null;
    const s = SK(this.key);
    if (!(s.active[0] <= this.actionT && this.actionT <= s.active[1])) return null;
    const [w, h] = s.reach;
    const x = this.facing > 0 ? this.rect.right : this.rect.left - w;
    return [new R(x, this.rect.y + 8, w, h), s.dmg * tune.echo_damage_mult];
  }
  update(dt, player, world) {
    this.t += dt; this.i++;
    if (this.i >= this.frames.length) { this.i = 0; this.cycle++; }
    this._apply();
    const hit = this.attackHitbox();
    if (hit && this.hitPlayerCycle !== this.cycle && hit[0].colliderect(player.rect)) {
      if (player.takeHit(hit[1], this.rect.centerx)) { this.hitPlayerCycle = this.cycle; world.onPlayerHit(); }
    }
  }
  draw(cam) {
    const r = this.rect.move(-cam, 0), s = SK(this.key);
    if (!_echoLayer) _echoLayer = makeLayer(240 * SPRITE_K, 140 * SPRITE_K);
    const L = _echoLayer; L.setTransform(SPRITE_K, 0, 0, SPRITE_K, 0, 0); L.globalCompositeOperation = 'source-over'; L.clearRect(0, 0, 240, 140);
    const old = setTarget(L);
    drawPlayer(new R(106, 60, r.w, r.h), this.facing, s.key, s.color, this.action, this.actionT, this.actionDur, s.special, s.reach, false);
    setTarget(old);
    // ash tint: keep the shape, recolour it toward ash grey
    L.globalCompositeOperation = 'source-atop'; L.fillStyle = 'rgba(150,140,170,0.62)'; L.fillRect(0, 0, 240, 140);
    L.globalCompositeOperation = 'source-over';
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 4);
    G.save(); G.globalAlpha = (120 + 60 * pulse) / 255; G.drawImage(L.canvas, r.x - 106, r.y - 60, 240, 140); G.restore();
    textC(String(this.souls), 'bold 16px ' + SANS, PAL.GOLD, r.centerx, r.top - 16, 150 + 100 * pulse);
  }
}

// ---------------------------------------------------------------- level.py
function floorName(depth) {
  const N = TABLES.floor_names, base = N[(depth - 1) % N.length];
  return depth <= N.length ? base : `${base} ${Math.floor(depth / N.length) + 1}`;
}
class Room {
  constructor(kind, index, depth, last = false, skullKey = null) {
    this.kind = kind; this.index = index; this.depth = depth; this.last = last; this.visited = false;
    this.floor_y = FLOOR_Y;
    const rk = ROOM_KINDS[kind];
    this.width = rk && rk.width ? rk.width(depth) : kind === 'combat' ? rngInt(1400, 2200) : kind === 'boss' ? 1300 : 1100;
    const w = this.width;
    this.floor = new R(-200, FLOOR_Y, w + 400, 200);
    this.solids = [this.floor, new R(-60, -400, 60, 540 + 400), new R(w, -400, 60, 540 + 400)];
    this.platforms = [];
    if (kind === 'combat') {
      let x = 320;
      while (x < w - 420) {
        const pw = rngInt(140, 240);
        if (rng() < 0.7) this.platforms.push(new R(x, FLOOR_Y - rngInt(85, 125), pw, 18));
        x += pw + rngInt(180, 380);
      }
    } else if (kind === 'boss') {
      this.platforms = [new R(170, FLOOR_Y - 110, 170, 18), new R(w - 340, FLOOR_Y - 110, 170, 18)];
    }
    this.solids.push(...this.platforms);
    this.torches = []; const stepT = rngInt(380, 520);
    for (let x = 220; x < w - 100; x += stepT) this.torches.push([x, rngInt(150, 230)]);
    this.door = new R(w - 90, FLOOR_Y - 110, 60, 110);
    this.props = []; // extra objects: { update?(g, dt), draw(cam, time), rect?, interact?: {prompt(g), use(g)} }
    this.spawns = []; this.bonfire = null; this.pedestal = null; this.skullKey = null; this.cache = 0; this.cacheRect = null;
    const mid = Math.floor(w / 2);
    if (kind === 'rest') this.bonfire = new R(mid - 20, FLOOR_Y - 50, 40, 50);
    else if (kind === 'treasure') {
      if (skullKey) { this.skullKey = skullKey; this.pedestal = new R(mid - 20, FLOOR_Y - 40, 40, 40); }
      else { this.cache = tune.cache_souls * depth; this.cacheRect = new R(mid - 15, FLOOR_Y - 30, 30, 30); }
    } else if (kind === 'combat') {
      const n = Math.min(tune.enemies_per_room_max, rngInt(2, 3) + (depth - 1) + Math.floor(index / 4));
      const table = ff_rows(depth); // foes_floor.js: each floor has its own mix
      const kinds = table.map(r => r[0]), weights = table.map(r => r[2]), place = Object.fromEntries(table.map(r => [r[0], r[3]]));
      // Room variety: sometimes open with a themed squad (ff_squads) whose kinds all belong to this
      // floor's pool, trimmed to n; the rest of the room is topped up with normal weighted picks.
      const squads = ff_squads(depth).filter(s => s[3].every(k => k in place));
      this.rm_squad = null;
      let pre = [];
      if (squads.length && rng() < tune.rm_squad_chance) {
        const sq = squads[rngWeighted(squads.map((_, k) => k), squads.map(s => s[2]))];
        this.rm_squad = sq[0]; pre = sq[3].slice(0, n);
      }
      for (let i = 0; i < n; i++) {
        const ek = i < pre.length ? pre[i] : rngWeighted(kinds, weights), pl = place[ek];
        if (pl === 'platform' && this.platforms.length && rng() < 0.6) { const p = rngChoice(this.platforms); this.spawns.push([ek, p.centerx - 14, p.top]); }
        else if (pl === 'air') this.spawns.push([ek, rngInt(480, w - 220), FLOOR_Y - 160]);
        else this.spawns.push([ek, rngInt(480, w - 220), FLOOR_Y]);
      }
    } else if (kind === 'boss') this.spawns.push([pipe('bossKind', 'kiln', depth), w - 420, FLOOR_Y]);
    this.cleared = !(kind === 'combat' || kind === 'boss');
    if (rk && rk.setup) rk.setup(this, depth); // may add spawns, props, interactables, and set cleared
  }
}
/** The body a blow can hit: the enemy's box grown with its drawn size, feet (or a flyer's middle) in place. */
function hurtBox(en) {
  const r = en.rect, s = en.boss_name ? 1 : Math.max(1, tune.enemy_scale) * (en.big || 1), w = Math.round(r.w * s), h = Math.round(r.h * s);
  return new R(Math.round(r.centerx - w / 2), en.kind === 'wisp' ? Math.round(r.centery - h / 2) : r.bottom - h, w, h);
}
/** HP bar width on the HUD: grows with max HP, but stops short of the room map. */
const hpBarW = p => Math.min(300, 2.2 * p.maxHp);
/** A random skull out of every skull in the game, except the ones in not and those only the cursed chest holds. */
function randomSkull(not) { const l = Object.keys(TABLES.skulls).filter(k => !not.includes(k) && !CC_SKULLS.includes(k)); return l.length ? rngChoice(l) : null; }
/** A skull lying on the floor at x: F takes it, or swaps it for the worn one. */
function skullDrop(x, y, key) {
  const d = { skullDrop: true, key, t: 0, rect: new R(Math.round(x) - 14, y - 34, 28, 34) };
  d.update = (g, dt) => { d.t += dt; };
  d.interact = {
    prompt: g => `F  ${g.skulls.length < 2 || cr_at(g) >= 0 || bag_room(g) ? 'Take' : `Swap ${SK(g.skulls[g.skullIdx]).name} for`} ${SK(d.key).name}  ·  ${SK(d.key).desc}`,
    use: g => { const old = g.takeSkull(d.key, d.rect.centerx, d.rect.y); if (old) d.key = old; else g.room.props = g.room.props.filter(o => o !== d); },
  };
  d.draw = (cam, time) => {
    const sx = d.rect.centerx - cam; if (sx < -60 || sx > W + 60) return;
    const c = SK(d.key).color, fall = Math.max(0, 1 - d.t / 0.35), sy = d.rect.y + 12 + Math.sin(time * 2.4) * 3 - fall * fall * 46;
    px_shadow(sx, y, 30, 120); glowAdd(sx, sy, 34 + 4 * Math.sin(time * 3), scaleCol(c, 0.5), 0.9); artLight(sx, sy, 130, lerpCol(c, PAL.WHITE, 0.4), 0.7);
    drawSkullIcon(sx, sy, d.key, c, 1, 13);
  };
  return d;
}
on('enemyKilled', (g, en) => {
  if (en.boss_name || en.guardian || rng() >= tune.skull_drop_chance) return;
  const lying = g.room.props.filter(o => o.skullDrop);
  const key = randomSkull([...g.skulls, ...g.bag.filter(o => o.t === 'skull').map(o => o.id), ...lying.map(o => o.key), ...g.rooms.map(o => o.skullKey)]); if (!key) return; // never one held, lying here or on a pedestal
  let x = Math.max(170, Math.min(g.room.width - 190, en.rect.centerx)); // clear of the doors at both ends: walking to it must not walk you out
  for (let i = 0; i < 8 && lying.some(o => Math.abs(o.rect.centerx - x) < 60); i++) x = x > 320 ? x - 60 : x + 420; // beside another drop, not on it
  for (const p of g.room.rm_gaps || []) if (x > p.x - 24 && x < p.right + 24) x = x < p.centerx ? p.x - 40 : p.right + 40; // never over a pit
  g.room.props.push(skullDrop(x, g.room.floor_y, key)); g.sfx('pickup'); g.toast(`${SK(key).name} skull dropped`);
});
function generateFloor(depth, owned) {
  const kinds = [depth > 1 ? 'landing' : 'rest'];
  for (let i = rngInt(2, 3); i > 0; i--) kinds.push('combat');
  kinds.push('treasure');
  for (let i = rngInt(1, 2); i > 0; i--) kinds.push('combat');
  kinds.push('combat', 'rest', 'boss'); // the bonfire is always the last room before the boss
  const plan = pipe('floorPlan', kinds.slice(), depth).slice();
  kinds.length = 0; kinds.push(...plan);
  const avail = SKULL_KEYS().filter(k => !owned.includes(k));
  const skull = avail.length ? rngChoice(avail) : null;
  const rooms = kinds.map((k, i) => new Room(k, i, depth, i === kinds.length - 1, k === 'treasure' && depth > 1 ? skull : null)); // floor 1's first fight already gives a skull: its treasure is souls
  dg_connect(rooms, depth); // dungeon.js: which room leads where
  cc_place(rooms, depth);   // cursed.js: the chained chest
  sp_place(rooms);          // passages.js: what waits behind a cracked wall
  return rooms;
}

// ---------------------------------------------------------------- main.py (Game)
const STATS = [['vigor', 'More life', () => `+${tune.vigor_hp} max HP`], ['endurance', 'More stamina', () => `+${tune.endurance_stamina} max stamina`],
  ['strength', 'More damage', () => `+${Math.round(tune.strength_mult * 100)}% damage`]];
const CONTROLS_LINE = '←/→ move   SPACE jump   ↓ crouch   Z attack   SHIFT dodge   A swap   Q/W/E skills   S empower   D heal   F use   G bag   ESC pause';

/** Menu choice 0..2 from a key: 1/2/3 on the keyboard; X/Y/LB on a gamepad (ashen-crypt-run.html synthesises
 *  them as KeyJ/KeyU/KeyL, accepted only while the pad is the active device so J never buys by accident). */
const MENU_DIGITS = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }, MENU_PAD = { KeyJ: 0, KeyU: 1, KeyL: 2 };
function menuPick(c) { return c in MENU_DIGITS ? MENU_DIGITS[c] : (typeof padLast !== 'undefined' && padLast ? MENU_PAD[c] : undefined); }
function menuKeyLabel(i) { return typeof padLast !== 'undefined' && padLast ? ['X', 'Y', 'LB', 'B'][i] : String(i + 1); }
/** One run of Ashen Crypt. mode: play | dead | bonfire | victory. sfx(name) plays a sound. */
class Game {
  constructor(sfx) {
    this.sfx = sfx || (() => {});
    this.time = 0; this.particles = new Particles(); this.floaters = new Floaters(); this.recorder = new Recorder();
    this.player = null; this.shake = 0; this.trauma = 0; this._shakeOut = 0; this.hitstop = 0; this.mode = 'play';
  }
  newRun() {
    this.dev = devMode; if (typeof meta_devSwap === 'function') meta_devSwap(devMode);
    lp_first(this); this.depth = 1; this.stats = { vigor: 0, endurance: 0, strength: 0 };
    this.bag = []; this.skulls = [CR_KEY]; this.skullIdx = 0; // one poor skull (first_skull.js)
    this.souls = 0; this.ash = null; this.echo = null;
    this.shake = this.hitstop = this.trauma = this._shakeOut = 0; this.trans = null; this.toastText = ''; this.toastT = 0; this.deadT = 0; this.victoryT = 0;
    this.kills = 0; this.deaths = 0;
    this.rooms = generateFloor(this.depth, this.skulls); this.checkpoint = 0;
    this.player = new Player(this); this.player.restore();
    this.enterRoom(0); this.toast('One skull. The first fight you win leaves another'); this.mode = 'play';
    emit('runStart', this);
  }
  spawn(kind, x, yb) {
    kind = lp_kind(this, kind); const e = lp_boss(ask('spawnEnemy', kind, x, yb, this.depth, this) || makeEnemy(kind, x, yb, this.depth)); // laps.js: later runs are harder
    if (e.room_w !== undefined) e.room_w = this.room.width;
    return e;
  }
  win() { this.mode = 'victory'; this.victoryT = 0; this.sfx('victory'); }
  /** via: the door of room i the hero steps out of; none at a floor's start or a bonfire. */
  enterRoom(i, via) {
    this.roomIdx = i; this.room = this.rooms[i]; this.room.visited = true;
    const x = dg_arrive(this, via), kept = this.room.kept; this.room.kept = null;
    this.enemies = this.room.cleared ? [] : kept || dg_spawns(this, x).map(([k, sx, yb]) => this.spawn(k, sx, yb));
    this.projectiles = []; this.particles.p = []; this.floaters.items = []; this.recorder.clear();
    const a = this.ash;
    this.echo = a && a.depth === this.depth && a.room === i ? new AshEcho(a.frames, a.souls) : null;
    if (this.echo) this.toast('Your ashen echo lingers here');
    const bossE = this.enemies.find(e => e.boss_name);
    if (bossE) this.toast(bossE.boss_name);
    emit('roomEnter', this, this.room);
  }
  descend() {
    this.depth++; emit('descend', this); this.rooms = generateFloor(this.depth, [...this.skulls, ...this.bag.filter(o => o.t === 'skull').map(o => o.id)]); this.checkpoint = 0; this.ash = null;
    const p = this.player; p.hp = Math.min(p.maxHp, Math.round(p.hp + (p.maxHp - p.hp) * tune.landing_heal));
    this.enterRoom(0); this.toast(`Floor ${this.depth} — ${floorName(this.depth)}`); lp_save(this);
  }
  transition(fn) { if (!this.trans) this.trans = { t: 0, fn, phase: 'out' }; }
  repopulate() { for (const r of this.rooms) { r.kept = null; if (r.kind === 'combat') r.cleared = false; } }
  respawn() {
    this.ash = this.souls > 0 ? { depth: this.depth, room: this.roomIdx, frames: this.recorder.frames.slice(), souls: this.souls } : null;
    this.souls = 0; this.repopulate(); this.player.restore(); this.enterRoom(this.checkpoint); this.mode = 'play';
    emit('respawn', this);
  }
  rest() {
    this.player.restore(); this.repopulate(); this.checkpoint = this.roomIdx;
    this.particles.burst(this.room.bonfire.centerx, this.room.bonfire.top, PAL.EMBER, 30, 260);
    this.sfx('bonfire'); this.mode = 'bonfire'; emit('rest', this);
  }
  level() { return this.stats.vigor + this.stats.endurance + this.stats.strength; }
  levelCost() { return Math.trunc(tune.level_base_cost * tune.level_cost_growth ** this.level()); }
  toast(t) { this.toastText = t; this.toastT = 2.2; }
  spawnArrow(enemy, player) { this.projectiles.push(aimArrow(enemy, player)); }
  /** Legacy shake request (v ~ px); feeds the trauma model. */
  addShake(v) { this.addTrauma(v * tune.pf_trauma_per_shake); }
  /** Trauma 0..1 stacks; the visible shake is trauma^2 * pf_shake_max, so small hits barely move
   *  the screen and big ones rattle it. Decays at pf_trauma_decay per second. */
  addTrauma(t) { this.trauma = Math.min(1, (this.trauma || 0) + t); this._syncShake(); }
  /** Trauma for one landed hit: raises to at least t, stacking only a quarter on top, so one
   *  slam through five enemies rattles like one big hit, not five. */
  hitTrauma(t) { this.trauma = Math.min(1, Math.max(this.trauma || 0, t) + t * 0.25 * Math.min(1, (this.trauma || 0) / Math.max(t, 0.01))); this._syncShake(); }
  _syncShake() {
    const max = tune.pf_shake_max * tune.shake_scale;
    // a direct write to g.shake by older code (g.shake = Math.max(g.shake, n)) becomes trauma
    if (max > 0 && this.shake > this._shakeOut + 0.05) this.trauma = Math.max(this.trauma, Math.min(1, Math.sqrt(this.shake / max)));
    this.shake = this._shakeOut = this.trauma * this.trauma * max;
  }
  /** Kick the camera px toward dir (+1 right); the camera's smoothing pulls it back. */
  punch(dir, px) {
    if (!this.room || !px) return;
    this.cam = Math.max(0, Math.min(Math.max(0, this.room.width - 960), this.cam + dir * px));
  }
  /** Every hit the player deals goes through here: damage pipes, the enemy's takeHit, layered
   *  feedback (white star, directional sparks and bone chips, number pop, hitstop scaled by weight,
   *  trauma shake, camera punch) and the kill bookkeeping (souls, kills, enemyKilled, boss death).
   *  source: 'melee' | 'special' | 'projectile' | 'parry' | 'dot' | 'charm' | 'status' | 'echo'. opts.color tints the
   *  sparks. Returns true when the enemy died. */
  damageEnemy(en, dmg, fromX, source = 'melee', opts) {
    if (!en || !en.alive || typeof en.takeHit !== 'function') return false;
    const p = this.player, o = opts || {}, charm = source === 'charm', stat = source === 'status', dot = source === 'dot' || stat;
    if (!charm && !stat && p) p.lastHitT = 0;
    const out = pipe('enemyDamageIn', charm ? dmg : pipe('playerDamage', dmg, this, en), this, en, source);
    // v0.6: status / echo damage never staggers or shoves (restored below when the enemy survives)
    const snap = (stat || source === 'echo') && !en.boss_name ? { s: en.state, t: en.state_t, vx: en.vel && en.vel.x, vy: en.vel && en.vel.y } : null;
    let died = !!en.takeHit(this.dev ? Math.max(out, (en.max_hp || en.hp) * 3) : out, fromX);
    if (this.dev && !died) { en.hp = 0; en.destroyed = true; en.blocked = false; died = true; } // shields, boss intros and bone piles too
    if (snap && !died) { en.state = snap.s; en.state_t = snap.t; if (en.vel) { en.vel.x = snap.vx; en.vel.y = snap.vy; } }
    if (!charm && !stat && source !== 'echo') emit('playerHitEnemy', this, en, out, died);
    emit('enemyHit', this, en, out, died, source);
    const r = en.rect, dir = r.centerx >= fromX ? 1 : -1;
    const resonant = !!(p && p.actionResonant && (source === 'melee' || source === 'special'));
    const thrust = !!(p && source === 'melee' && p.action === 'attack' && !p.airAtk && p.comboStep === 2);
    const heavy = source === 'special' || source === 'parry' || resonant || thrust || out >= tune.pf_heavy_dmg;
    const ix = dir > 0 ? r.left + Math.min(10, r.w * 0.3) : r.right - Math.min(10, r.w * 0.3), iy = r.centery - r.h * 0.12;
    const fy = this.room ? groundBelow(r.centerx, r.bottom - 2, this.room.solids, this.room.floor_y) : r.bottom;
    const tint = o.color || (charm ? PAL.EMBER : PAL.BONE);
    if (en.blocked) {
      this.floaters.add('BLOCK', r.centerx, r.top - 10, PAL.MUTED, 0.7, { size: 16, pop: true });
      this.sfx('block');
      this.particles.star(ix, iy, 14, 0.07, [200, 200, 215]);
      this.particles.spray(ix, iy, dir > 0 ? Math.PI : 0, 0.9, 'spark', [230, 225, 210], 6, 360, 0.2, 2, 500);
      this.hitstop = Math.max(this.hitstop, tune.pf_hitstop_light); this.hitTrauma(0.12);
    } else {
      const big = heavy || died;
      const col = resonant ? PAL.GOLD : charm || dot ? PAL.EMBER : big ? [255, 236, 200] : PAL.TEXT;
      const size = dot || charm ? 14 : resonant || out >= tune.pf_heavy_dmg * 1.5 ? 24 : big ? 20 : 17;
      this.floaters.add(String(Math.trunc(out)) + (resonant ? '!' : ''), r.centerx, r.top - 10, col, dot ? 0.55 : 0.8, { size, pop: true });
      this.sfx('hit');
      // the impact: star, sparks thrown away from the attacker, bone chips tumbling to the floor
      const ang = dir > 0 ? -0.35 : Math.PI + 0.35;
      this.particles.star(ix, iy, dot || charm ? 10 : heavy ? 28 : 18, heavy ? 0.12 : 0.09);
      this.particles.spray(ix, iy, ang, 0.55, 'spark', [255, 248, 228], dot ? 2 : heavy ? 11 : 7, heavy ? 820 : 640, 0.24, heavy ? 3.2 : 2.4, 700);
      this.particles.spray(ix, iy, ang, 0.7, 'spark', tint, dot ? 1 : heavy ? 5 : 3, 420, 0.3, 2, 900);
      if (!dot && !charm) this.particles.spray(ix, iy, dir > 0 ? -0.9 : Math.PI + 0.9, 0.5, 'chip', PAL.BONE, heavy ? 5 : 3, heavy ? 380 : 300, 0.75, 2.4, 1500, fy);
    }
    // weight: hitstop, trauma, camera punch (damage over time stays light so it never stutters)
    if (!dot && !en.blocked) {
      this.hitstop = Math.max(this.hitstop, died ? tune.pf_hitstop_kill : heavy ? tune.pf_hitstop_heavy : charm ? 0.02 : tune.pf_hitstop_light);
      this.hitTrauma(died ? 0.42 : heavy ? 0.32 : source === 'projectile' ? 0.16 : 0.2);
      this.punch(dir, tune.pf_punch * (died || heavy ? 1 : 0.5));
      // light bodies slide further on a heavy hit; poised / boss bodies barely move
      if (en.vel && !en.boss_name && heavy && typeof en.vel.x === 'number' && Math.abs(en.vel.x) > 120) en.vel.x *= 1.25;
    }
    if (died) {
      this.souls += Math.round(pipe('soulGain', en.souls * tune.soul_gain, this, en)); this.kills++; this.sfx('enemy_die');
      emit('enemyKilled', this, en);
      this.floaters.add(`+${en.souls}`, r.centerx, r.top - 54, PAL.GOLD, 1.1, { size: 16 });
      this.particles.burst(r.centerx, r.centery, PAL.VOID, 26, 300, 0.8, 4);
      this.particles.spray(r.centerx, r.centery, dir > 0 ? -1.0 : Math.PI + 1.0, 0.8, 'chip', PAL.BONE, 7, 420, 0.9, 2.8, 1500, fy);
      if (en.boss_name) {
        for (const q of this.projectiles) q.alive = false; // her fires die with her
        this.toast('VESSEL EXTINGUISHED'); this.sfx('boss_die'); this.hitstop = Math.max(this.hitstop, 0.25); this.addTrauma(0.85);
        this.particles.burst(r.centerx, r.centery, PAL.EMBER, 80, 420, 1.2, 5);
      }
    }
    return died;
  }
  onPlayerHit() {
    const p = this.player;
    this.addShake(9); this.hitstop = Math.max(this.hitstop, tune.hitstop_hurt);
    this.particles.burst(p.rect.centerx, p.rect.centery, PAL.BLOOD, 14, 240); this.sfx('hurt');
  }
  /** Takes a skull at (x, y): worn when a place is free or the poor first skull holds one, else into the bag; with a full bag the worn one is swapped out and returned. */
  takeSkull(key, x, y) {
    let old = null, last = '';
    if (cr_replace(this, key)) last = `. The ${SK(CR_KEY).name} one falls apart`;
    else if (this.skulls.length < 2) { this.skulls.push(key); this.skullIdx = this.skulls.length - 1; }
    else if (bag_add(this, { t: 'skull', id: key })) { this.toast(`${SK(key).name} skull goes into the bag`); this.sfx('pickup'); this.particles.burst(x, y, SK(key).color, 24, 200); return null; }
    else { old = this.skulls[this.skullIdx]; this.skulls[this.skullIdx] = key; }
    delete this.player._cds[key]; // its skills are ready at once
    this.toast(`${SK(key).name} skull acquired${last}`); this.sfx('pickup'); this.particles.burst(x, y, SK(key).color, 24, 200);
    return old;
  }
  /** The interactable near the player: [kind, prompt] or null. */
  interactable() {
    const p = this.player, r = this.room;
    const near = o => o.interact && o.rect && (o.active === undefined || o.active) && p.rect.colliderect(o.rect.inflate(60, 20));
    const drop = r.props.find(o => o.skullDrop && near(o)), take = drop && ['prop', drop.interact.prompt(this), drop];
    if (drop && Math.abs(drop.rect.centerx - p.rect.centerx) < 20) return take; // standing right on it; from further off, whatever lies beside it comes first
    for (const o of r.props) if (!o.skullDrop && near(o)) return ['prop', o.interact.prompt(this), o];
    const extra = ask('interactable', this); if (extra) return extra; // [kind, prompt, {use(g)}]
    if (r.bonfire && p.rect.colliderect(r.bonfire.inflate(80, 20))) { const said = bonfirePrompt(this, r); if (said) return ['bonfire', said]; }
    if (r.skullKey && r.pedestal && p.rect.colliderect(r.pedestal.inflate(60, 20))) {
      const s = SK(r.skullKey), verb = this.skulls.length < 2 || cr_at(this) >= 0 ? 'Take' : 'Swap for';
      return ['skull', `F  ${verb} ${s.name} skull  (${s.desc} Special: ${s.sp_name})`];
    }
    if (r.cache && r.cacheRect && p.rect.colliderect(r.cacheRect.inflate(60, 20))) return ['cache', 'F  Open soul cache'];
    return take || null;
  }
  interact() {
    const it = this.interactable(); if (!it) return;
    const r = this.room;
    if (it[0] === 'prop') { it[2].interact.use(this); this.sfx('interact'); return; }
    if (it[2] && it[2].use) { it[2].use(this); return; }
    if (it[0] === 'bonfire') bonfireUse(this, r);
    else if (it[0] === 'skull') {
      r.skullKey = this.takeSkull(r.skullKey, r.pedestal.centerx, r.pedestal.top - 20); // held skull goes on the pedestal
    } else if (it[0] === 'cache') {
      this.souls += r.cache;
      this.floaters.add(`+${r.cache}`, r.cacheRect.centerx, r.cacheRect.top - 10, PAL.GOLD, 1.2);
      this.particles.burst(r.cacheRect.centerx, r.cacheRect.centery, PAL.GOLD, 30, 240);
      r.cache = 0; this.sfx('chest'); this.sfx('souls');
    }
  }
  /** Input for one step. pressed/released: arrays of key codes this step. Returns 'pause' or 'title' to change scene. */
  input(pressed, released) {
    if (MODES[this.mode]) return MODES[this.mode].input(this, pressed, released) || null;
    if (this.mode === 'play') {
      if (this.trans && this.trans.phase !== 'in') return null;
      for (const c of pressed) {
        if (c === 'Escape') return 'pause';
        if (ask('input', this, c)) continue;
        if (c === 'KeyF') this.interact(); else this.player.keyDown(c);
      }
      for (const c of released) this.player.keyUp(c);
      return null;
    }
    for (const c of pressed) {
      if (this.mode === 'victory') { // ENTER/ESC: on to the ending (ending.js), else straight to the title
        if ((c === 'Enter' || c === 'Escape') && this.victoryT > 2) { if (META.endOwed) ending_begin(this); else lp_next(this); return null; } // the first win ever shows the ending, or the next one if it was left halfway
      }
      else if (this.mode === 'dead') { if (c === 'Enter' && this.deadT > 1.2) this.transition(() => this.respawn()); }
      else if (this.mode === 'bonfire') {
        const idx = menuPick(c);
        if (idx !== undefined) {
          const cost = this.levelCost();
          if (this.souls >= cost) {
            this.souls -= cost; this.stats[STATS[idx][0]]++; this.sfx('levelup'); this.player.restore();
            this.particles.burst(this.player.rect.centerx, this.player.rect.centery, PAL.GOLD, 20, 200);
          } else this.sfx('deny');
        } else if (c === 'KeyF' || c === 'Escape') this.mode = 'play';
      }
    }
    return null;
  }
  update(dt, keyDown) {
    lp_tick(this, dt);
    if (MODES[this.mode]) { this.time += dt; this.trauma = Math.max(0, (this.trauma || 0) - tune.pf_trauma_decay * dt); this._syncShake(); MODES[this.mode].update(this, dt); this.particles.update(dt); this.floaters.update(dt); return; }
    dt = pipe('timeScale', dt, this); // slow-motion
    this.time += dt;
    if (!this.st_open || this.st_open.done) this.toastT = Math.max(0, this.toastT - dt); // a banner waits for the opening card to close
    this.trauma = Math.max(0, (this.trauma || 0) - tune.pf_trauma_decay * dt); this._syncShake();
    if (this.trans) {
      const tr = this.trans; tr.t += dt / 0.3;
      if (tr.phase === 'out') { if (tr.t >= 1) { tr.fn(); tr.phase = 'in'; tr.t = 0; } return; }
      if (tr.t >= 1) this.trans = null;
    }
    if (this.mode === 'dead') this.deadT += dt;
    if (this.mode === 'victory') { if (!this.victoryT) emit('victory', this); this.victoryT += dt; this.particles.update(dt); return; }
    if (this.hitstop > 0) { this.hitstop -= dt; return; }
    const p = this.player;
    if (this.mode !== 'bonfire') p.update(dt, this.room.solids, keyDown);
    this.handlePlayerEvents();

    const hit = p.hitbox();
    if (hit) {
      const [box, dmg] = hit;
      for (const en of this.enemies) {
        if (en.alive && !p.hitTargets.has(en) && box.colliderect(hurtBox(en))) {
          p.hitTargets.add(en);
          this.damageEnemy(en, dmg, p.rect.centerx, p.action === 'special' ? 'special' : 'melee',
            p.action === 'special' ? { color: SK(p.actionSkull).color } : null);
          p.onMeleeHit(en); // [player variety] air-slash pogo
        }
      }
      const ec = this.echo; // hitting the Ash Echo reclaims the souls
      if (ec && !ec.dodging && box.colliderect(ec.rect)) {
        this.souls += ec.souls;
        this.floaters.add(`+${ec.souls}`, ec.rect.centerx, ec.rect.top - 20, PAL.GOLD, 1.4);
        this.particles.burst(ec.rect.centerx, ec.rect.centery, [170, 160, 190], 40, 300, 0.9, 4);
        this.toast('Echo dispelled — souls reclaimed'); this.sfx('souls'); this.hitstop = 0.08;
        this.echo = this.ash = null;
      }
    }
    for (const en of this.enemies) if (en.alive) en.update(dt * lp_haste(en), this.room.solids, p, this);
    this.enemies = this.enemies.filter(en => en.alive);
    if (this.echo) this.echo.update(dt, p, this);
    if (this.mode === 'play' && !p.dead) this.recorder.record(p);
    for (const pr of this.projectiles) pr.update(dt, this.room.solids, p, this);
    for (const o of this.room.props) if (o.update) o.update(this, dt);
    emit('update', this, dt);
    this.projectiles = this.projectiles.filter(pr => pr.alive);
    this.particles.update(dt); this.floaters.update(dt);

    const r = this.room;
    if (!r.cleared && !this.enemies.length && !ff_busy(this)) { r.cleared = true; this.sfx('clear'); if (r.kind !== 'boss') this.toast('The way is open'); }
    if (r.doors) dg_update(this);
    else if (r.cleared && !p.dead && p.rect.colliderect(r.door) && !this.trans) ask('doorBlocked', this); // a side chamber (rooms_explore.js) has its own way out
    if (p.rect.top > 540 + 200 && !p.dead) p.hp = 0;
    if (p.dead && this.mode === 'play' && !ask('deathIntercept', this)) {
      this.mode = 'dead'; this.deaths++; this.sfx('death'); this.deadT = 0;
      emit('playerDied', this); // a handler may switch this.mode (e.g. the run ends)
    }
    let target = p.rect.centerx + p.facing * tune.camera_lookahead - 960 / 2;
    target = Math.max(0, Math.min(r.width - 960, target));
    this.cam += (target - this.cam) * (1 - Math.exp(-6 * dt));
  }
  handlePlayerEvents() {
    const p = this.player, map = { swap: 'swap', special: 'special', healed: 'heal', slam: 'slam', resonance: 'resonance', double_jump: 'jump', jump: 'jump' };
    for (const ev of p.events) {
      if (ev[0] === 'combo_wait') { this.comboWaitT = 0.25; continue; } // combo lock: empower.js flashes the wait bar
      this.sfx(ev[0] === 'start' ? ev[1] + (ev[1] === 'attack' && !p.airAtk && p.comboStep ? p.comboStep + 1 : '') : map[ev[0]] || ev[0]);
      if (ev[0] === 'swap') {
        const s = SK(ev[1]);
        this.particles.burst(p.rect.centerx, p.rect.y + 12, s.color, 18, 180); this.floaters.add(s.name, p.rect.centerx, p.rect.y - 14, s.color, 0.9);
      } else if (ev[0] === 'slam') {
        this.addShake(12); this.particles.line(p.rect.centerx - 170, p.rect.centerx + 170, p.rect.bottom, PAL.BONE_DARK, 40);
      } else if (ev[0] === 'special') {
        if (ev[1] === 'ember') this.particles.burst(p.rect.centerx + p.facing * 40, p.rect.centery, PAL.EMBER, 16, 240);
      } else if (ev[0] === 'healed') this.particles.burst(p.rect.centerx, p.rect.centery, PAL.EMBER, 18, 140, 0.7);
      else if (ev[0] === 'resonance') {
        this.floaters.add('RESONANCE', p.rect.centerx, p.rect.y - 34, PAL.GOLD, 1.0);
        this.particles.burst(p.rect.centerx, p.rect.centery, PAL.GOLD, 26, 260, 0.6, 4); this.hitstop = Math.max(this.hitstop, 0.05);
      } else if (ev[0] === 'double_jump') this.particles.burst(p.rect.centerx, p.rect.bottom, SK('shade').color, 10, 120);
    }
    p.events = [];
    if (p.dashing) this.particles.p.push([p.rect.centerx, p.rect.centery, 0, 0, 0.25, 0.25, SK('shade').color, 9, 0]);
  }

  // ------------------------------------------------------------ drawing
  drawWorld() {
    const r = this.room, cam = Math.trunc(this.cam), t = this.time;
    const wl = pf_worldBegin(); // the room itself goes on a lighter-resolution layer (perf.js)
    drawBackground(this.cam, t, this.depth);
    artLightBegin();
    const warm = _artTheme.warm;
    for (const [tx, ty] of r.torches) {
      if (tx - cam > -260 && tx - cam < 960 + 260) {
        const flick = 0.9 + 0.07 * Math.sin(t * 11 + tx) + 0.04 * Math.sin(t * 23 + ty);
        artLight(tx - cam, ty - 10, tune.pr_torch_light * flick, warm, 0.95);
        if (tx - cam > -50 && tx - cam < 960 + 50) drawTorch(tx - cam, ty, t);
      }
    }
    se_decor(r, cam, t);
    for (const s of r.solids) { const sr = s.move(-cam, 0); if (sr.right > 0 && sr.left < 960) drawSolid(sr, s === r.floor || s.h > 100); }
    if (r.doors) dg_drawDoors(this, cam, t);
    else { const dr = r.door.move(-cam, 0); drawDoor(dr, r.cleared, false, t); artLight(dr.centerx, dr.y + 55, 160, [255, 222, 170], 0.85); }
    if (r.bonfire) {
      const b = r.bonfire.move(-cam, 0);
      const lit = bonfireLit(r); // 1 burning, 0.5 low (rested here), 0 out
      if (lit === 1) drawBonfire(b, t); else drawLowBonfire(b, t, lit);
      if (lit) artLight(b.centerx, b.bottom - 26, 330 * lit * (0.94 + 0.06 * Math.sin(t * 9)), warm, 1);
    }
    if (r.pedestal) {
      const col = r.skullKey ? SK(r.skullKey).color : PAL.BONE, pr = r.pedestal.move(-cam, 0);
      drawPedestal(pr, r.skullKey, col, t);
      if (r.skullKey) artLight(pr.centerx, pr.y - 16, 160, lerpCol(col, PAL.WHITE, 0.4), 0.8);
    }
    if (r.cache && r.cacheRect) { const cr = r.cacheRect.move(-cam, 0); drawSoulCache(cr, t); artLight(cr.centerx, cr.centery, 120, [180, 150, 255], 0.7); }
    if (this.echo) {
      drawBloodstain(this.echo.rect.centerx - cam, r.floor_y, t);
      artLight(this.echo.rect.centerx - cam, this.echo.rect.centery, 130, [230, 120, 130], 0.7);
    }
    for (const o of r.props) {
      o.draw(cam, t);
      if (o.rect && (o.active === undefined || o.active)) artLight(o.rect.centerx - cam, o.rect.centery, Math.max(90, o.rect.w * 1.6), warm, 0.5);
    }
    // the living cast their own faint light, so the floor under them always reads
    const p = this.player;
    artLight(p.rect.centerx - cam, p.rect.centery, tune.pr_player_light, [214, 206, 236], 0.6);
    for (const en of this.enemies) {
      const er = en.rect; if (!er) continue;
      if (en.boss_name) artLight(er.centerx - cam, er.y + er.h * 0.35, 300, [255, 140, 70], 0.75);
      else artLight(er.centerx - cam, er.centery, Math.max(70, er.h * 1.5), [176, 164, 196], 0.4);
    }
    for (const pr of this.projectiles) {
      const q = pr.rect; const x = q ? q.centerx : pr.x, y = q ? q.centery : pr.y;
      if (typeof x === 'number' && typeof y === 'number') artLight(x - cam, y, 70, [255, 150, 80], 0.5);
    }
    if (_artTheme.key === 'kiln') for (let i = 0; i < 4; i++) artLight(i * 320 - _artMod(cam * 0.6, 320) + 160, H + 40, 280, [255, 110, 40], 0.45);
    if (tune.pr_dark > 0) artLightApply(t, artShafts(this.cam, t));
    artFog(this.cam, t, r.floor_y - 120, 0.55, 0.42, 7);
    pf_worldEnd(wl); // figures, effects and HUD below draw at full resolution
    if (this.echo) this.echo.draw(cam);
    emit('drawBack', this, cam);
    for (const en of this.enemies) en.draw(cam);
    this.player.draw(cam);
    for (const pr of this.projectiles) pr.draw(cam);
    this.particles.draw(cam);
    artFog(this.cam, t, r.floor_y - 34, 1.25, 0.16, 14);
    this.floaters.draw(cam);
    emit('drawFront', this, cam);
    const it = this.mode === 'play' && !this.trans ? this.interactable() : null;
    if (it) this.drawPrompt(it[1], p.rect.centerx - cam, p.rect.top - (this.room.kind === 'hub' && !(it[2] && it[2].low) ? 76 : 34)); // in the hub, above the shrine's symbol; at the stone (talks.js) under its words
  }
  /** Interaction prompt above the player: a dark pill with a keycap for the leading key. */
  drawPrompt(text, x, y) {
    let key = null, rest = text;
    const m = /^([A-Z0-9])\s{1,3}(.*)$/.exec(text);
    if (m) { key = m[1]; rest = m[2]; }
    const font = '15px ' + SANS, tw = artTextW(rest, font), w = tw + (key ? 30 : 0) + 22;
    const x0 = Math.max(8, Math.min(960 - 8 - w, x - w / 2));
    rect(ART_UI.ink, x0, y - 14, w, 28, 0, 14, 200);
    rect(ART_UI.iron, x0, y - 14, w, 28, 1, 14, 200);
    let cx = x0 + 11;
    if (key) cx += artKeycap(cx, y, key) + 8;
    textC(rest, font, PAL.TEXT, cx, y, undefined, 'left');
  }
  /** Plain bar kept for other modules; draws in the framed HUD style. */
  bar(x, y, w, h, v, max, c) { artBar(x, y, w, h, Math.max(0, v) / max, 0, c); }
  /** Per-frame HUD animation state (count-up, damage trail, flashes). */
  hudState() {
    let s = this._prHud;
    const p = this.player;
    if (!s) s = this._prHud = { t: this.time, souls: this.souls, soulPulse: 0, ghost: p.hp, ghostT: 0, lastHp: p.hp, stFlash: 0, lastSt: p.stamina, bossGhost: 0, bossRef: null, bossT: 0 };
    const dt = Math.max(0, Math.min(0.1, this.time - s.t)); s.t = this.time; s.dt = dt;
    // souls count-up
    if (this.souls < s.souls) s.souls = this.souls;
    else if (this.souls > s.souls) { s.souls = Math.min(this.souls, s.souls + Math.max(dt * 30, (this.souls - s.souls) * Math.min(1, dt * tune.pr_soul_count))); s.soulPulse = 1; }
    s.soulPulse = Math.max(0, s.soulPulse - dt * 2.5);
    // HP damage trail
    if (p.hp < s.lastHp) s.ghostT = tune.pr_ghost_delay;
    s.lastHp = p.hp;
    if (p.hp >= s.ghost) s.ghost = p.hp;
    else if ((s.ghostT -= dt) <= 0) s.ghost = Math.max(p.hp, s.ghost - p.maxHp * tune.pr_ghost_rate * dt);
    // stamina ran dry
    if (p.stamina < 2 && s.lastSt >= 2) s.stFlash = 1;
    s.lastSt = p.stamina; s.stFlash = Math.max(0, s.stFlash - dt * 2);
    return s;
  }
  drawHud() {
    const p = this.player, t = this.time, s = this.hudState();
    artHudShade();
    // ---- top-left: HP, stamina (ember gauge from combat.js sits under it), flasks, candles (meta.js)
    const hpR = p.hp / p.maxHp, low = hpR < 0.3 && p.hp > 0;
    artBar(24, 22, hpBarW(p), 12, hpR, s.ghost / p.maxHp, PAL.BLOOD, { pulse: low ? 0.5 + 0.5 * Math.sin(t * 7) : 0 });
    if (low) glowAdd(24, 28, 40, [120, 16, 20], 0.5 + 0.3 * Math.sin(t * 7));
    const empty = p.stamina < 2;
    artBar(24, 42, 1.8 * p.maxStamina, 8, p.stamina / p.maxStamina, 0, empty ? lerpCol(PAL.STAMINA, [80, 90, 80], 0.6) : PAL.STAMINA,
      { flash: Math.max(s.stFlash, empty ? 0.25 + 0.25 * Math.sin(t * 14) : 0), flashCol: [255, 120, 100] });
    for (let i = 0; i < p.maxFlasks; i++) {
      const cx = 32 + i * 20, cy = 84, full = i < p.flasks;
      rect(ART_UI.ink, cx - 8, cy - 7, 16, 17, 0, 7, 160);
      rect([120, 84, 56], cx - 2.5, cy - 13, 5, 4, 0, 1);                       // cork
      rect(full ? [90, 50, 30] : [44, 38, 52], cx - 2, cy - 9, 4, 4);             // neck
      circle(full ? [150, 56, 20] : [30, 26, 38], cx, cy + 1, 7);                 // belly
      if (full) {
        circle(PAL.EMBER, cx, cy + 2.5, 5.2);
        circle([255, 200, 110], cx - 1, cy + 3, 2.4);
        glowAdd(cx, cy + 2, 16, [90, 40, 10], 0.55 + 0.1 * Math.sin(t * 3 + i));
      }
      circle([150, 140, 160], cx, cy + 1, 7, 1.2, full ? 200 : 140);               // glass rim
      rect([255, 255, 255], cx - 4, cy - 3, 2, 4, 0, 1, full ? 160 : 70);         // glint
    }
    if (p.resonance) {
      const rx = 32 + p.maxFlasks * 20 + 4;
      glowAdd(rx + 50, 84, 50, [90, 64, 10], 0.6 + 0.3 * Math.sin(t * 6));
      artText('RESONANCE', 'bold 13px ' + SANS, PAL.GOLD, rx, 84, 255, 'left', 2);
    }
    // ---- top-centre: the floor's map (dungeon.js), rooms seen so far
    const map = dg_map(this);
    for (const [x1, y1, x2, y2] of map.links) line([110, 98, 126], [x1, y1], [x2, y2], 2);
    for (const { i, room: rm, x, y: ty, cur, known } of map.cells) {
      const cx = x + 8, cy = ty + 8;
      if (cur) { glowAdd(cx, cy, 26, [110, 84, 30], 0.7); poly(PAL.GOLD, [[cx - 4, ty - 7], [cx + 4, ty - 7], [cx, ty - 3]]); }
      rect(ART_UI.ink, x - 1, ty - 1, 18, 19, 0, 4);
      rect(rm.visited ? [62, 55, 72] : [38, 34, 46], x, ty, 16, 16, 0, 3);
      line(rm.visited ? [98, 90, 110] : [60, 54, 70], [x + 2, ty + 0.5], [x + 14, ty + 0.5], 1);
      rect(ART_UI.ink, x + 2, ty + 14, 12, 2, 0, 1, 120);
      if (cur) rect(PAL.GOLD, x - 1, ty - 1, 18, 18, 1.5, 4);
      const custom = ROOM_KINDS[rm.kind] && ROOM_KINDS[rm.kind].mapColor;
      if (!known) circle([70, 64, 80], cx, cy, 1.5);
      else if (rm.kind === 'boss') drawSkullIcon(cx, cy, 'wanderer', PAL.BLOOD, 1, 5);
      else if (rm.kind === 'rest') { poly(PAL.EMBER, [[cx - 4, cy + 5], [cx - 3, cy - 1], [cx, cy - 6], [cx + 3, cy - 1], [cx + 4, cy + 5]]); poly(PAL.GOLD, [[cx - 2, cy + 5], [cx, cy], [cx + 2, cy + 5]]); }
      else if (rm.kind === 'treasure') { poly(PAL.GOLD, [[cx, cy - 5], [cx + 4, cy], [cx, cy + 5], [cx - 4, cy]]); poly([255, 240, 190], [[cx, cy - 2], [cx + 1.5, cy], [cx, cy + 2], [cx - 1.5, cy]]); }
      else if (rm.kind === 'combat') { line(rm.cleared ? [130, 120, 140] : PAL.BONE, [cx - 4, cy - 4], [cx + 4, cy + 4], 2); line(rm.cleared ? [130, 120, 140] : PAL.BONE, [cx + 4, cy - 4], [cx - 4, cy + 4], 2); }
      else { circle(custom || PAL.MUTED, cx, cy, 4); circle([255, 255, 255], cx - 1, cy - 1, 1.2, 0, 120); }
      if ((this.ash && this.ash.depth === this.depth && this.ash.room === i) || bag_lies(rm)) { glowAdd(cx + 6, cy - 6, 10, [80, 70, 100], 0.8); circle([220, 210, 240], cx + 6, cy - 6, 2.5); }
    }
    artText(`FLOOR ${this.depth}  ·  ${floorName(this.depth).toUpperCase()}`, 'bold 13px ' + SANS, [170, 160, 180], 960 / 2, map.bottom + 18, 230, 'center', 2);
    // ---- top-right: souls
    const sv = String(Math.floor(s.souls)), sf = 'bold 30px ' + SERIF, sw = artTextW(sv, sf);
    G.save(); if (s.soulPulse > 0) { G.shadowColor = `rgba(255,200,90,${0.6 * s.soulPulse})`; G.shadowBlur = 14; }
    artText(sv, sf, lerpCol(PAL.GOLD, [255, 244, 210], s.soulPulse * 0.6), 936, 32, 255, 'right');
    G.restore();
    artSoulIcon(936 - sw - 18, 34, 1.05 + 0.15 * s.soulPulse, t, s.soulPulse);
    artText('SOULS', 'bold 13px ' + SANS, [150, 140, 160], 936, 58, 220, 'right', 3);
    // ---- bottom-left: skull slots on one row; label and charm slots (combat.js) share the row
    for (let i = 0; i < 2; i++) {
      const key = this.skulls[i], x = 24 + i * 52, y = 482, cur = key && i === this.skullIdx;
      rect(ART_UI.ink, x - 3, y - 3, 52, 52, 0, 9, 220);
      G.fillStyle = artGradCached('slot|' + y + '|' + !!cur, g => {
        const gr = g.createLinearGradient(0, y, 0, y + 46);
        gr.addColorStop(0, cur ? 'rgb(52,44,62)' : 'rgb(34,30,42)'); gr.addColorStop(1, 'rgb(18,15,24)');
        return gr;
      });
      G.beginPath(); G.roundRect ? G.roundRect(x, y, 46, 46, 7) : G.rect(x, y, 46, 46); G.fill();
      rect(cur ? PAL.GOLD : ART_UI.iron, x, y, 46, 46, cur ? 2 : 1.5, 7);
      if (!key) { rect([60, 54, 70], x + 9, y + 9, 28, 28, 1, 5, 160); circle([60, 54, 70], x + 23, y + 23, 2); continue; }
      const sk = SK(key);
      if (cur) glowAdd(x + 23, y + 22, 34, scaleCol(sk.color, 0.3), 0.8);
      drawSkullIcon(x + 23, y + 22, key, cur ? sk.color : scaleCol(sk.color, 0.7), 1, cur ? 13 : 11);
      if (cur && p.specialCd > 0) {
        const fr = clamp01(p.specialCd / tune.sp_free_cd);
        G.save(); G.beginPath(); G.moveTo(x + 23, y + 23); G.arc(x + 23, y + 23, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fr); G.closePath();
        G.clip(); rect(ART_UI.ink, x + 1, y + 1, 44, 44, 0, 6, 170); G.restore();
      }
      if (!cur && this.skulls.length > 1) artKeycap(x + 44, y + 42, typeof padLast !== 'undefined' && padLast ? padLabelFor('KeyL') : keyLabelFor('KeyL'), 230, 'right');
    }
    const cur = SK(this.skulls[this.skullIdx]);
    let lx = 136;
    artText(cur.name, 'bold 13px ' + SANS, PAL.TEXT, lx, 488, 255, 'left', 1);
    lx += artTextW(cur.name, 'bold 13px ' + SANS, 1) + 8;
    lx += artKeycap(lx, 488, typeof keyLabelFor === 'function' ? (typeof padLast !== 'undefined' && padLast ? padLabelFor('KeyU') : keyLabelFor('KeyU')) : 'U', 230) + 5;
    artText(cur.sp_name + (p.specialCd > 0 ? '  ' + p.specialCd.toFixed(1) : ''), '13px ' + SANS, p.specialCd > 0 ? PAL.MUTED : [212, 200, 184], lx, 488, 255, 'left');
    const labelEnd = Math.max(136 + 3 * 36, lx + artTextW(cur.sp_name + '  0.0', '13px ' + SANS));
    // ---- bottom-centre: boss
    const boss = this.enemies.find(e => e.boss_name);
    if (boss) {
      if (s.bossRef !== boss) { s.bossRef = boss; s.bossGhost = boss.hp; s.bossLast = boss.hp; s.bossT = 0; }
      if (boss.hp < s.bossLast) s.bossT = tune.pr_ghost_delay;
      s.bossLast = boss.hp;
      if ((s.bossT -= s.dt) <= 0) s.bossGhost = Math.max(boss.hp, s.bossGhost - boss.max_hp * tune.pr_ghost_rate * 0.5 * s.dt);
      // keep the boss name and bar clear of the skull label / charm row on the left
      const bname = boss.boss_name.toUpperCase(), nw = artTextW(bname, '17px ' + SERIF, 3);
      const bw = Math.min(360, 960 - 40 - (labelEnd + 24)), bcx = Math.max(960 / 2 + 10, labelEnd + 24 + Math.max(bw, nw) / 2);
      const bx = bcx - bw / 2;
      artText(bname, '17px ' + SERIF, [232, 220, 206], bcx, 489, 255, 'center', 3);
      artBar(bx, 508, bw, 9, boss.hp / boss.max_hp, s.bossGhost / boss.max_hp, [180, 40, 46], { rim: [110, 70, 60] });
      for (const ex of [bx - 12, bx + bw + 12]) { poly([110, 70, 60], [[ex, 505], [ex + 5, 512.5], [ex, 520], [ex - 5, 512.5]]); }
    }
    emit('drawHud', this);
    if (this.toastT > 0 && (!this.st_open || this.st_open.done) && this.mode === 'play' && (typeof scene === 'undefined' || scene === 'play')) { // never behind a menu panel
      const a = 255 * Math.min(1, this.toastT * 2), rise = (1 - Math.min(1, (2.2 - this.toastT) * 4)) * 8;
      artText(this.toastText, 'bold 28px ' + SERIF, [238, 230, 214], 960 / 2, dg_map(this).bottom + 58 + rise, a, 'center', 2);
      artDivider(960 / 2, dg_map(this).bottom + 82 + rise, Math.min(520, artTextW(this.toastText, 'bold 28px ' + SERIF, 2) + 80), [190, 150, 110], a * 0.8);
    }
  }
  overlay(a) { rect(PAL.BLACK, 0, 0, 960, 540, 0, 0, a); }
  /** Soft dark wash with a band through the middle (death / victory / pause). */
  band(y, h, a, col = [0, 0, 0]) {
    const gr = G.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(0.25, rgba(col, a)); gr.addColorStop(0.75, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
    G.fillStyle = gr; G.fillRect(0, y - h / 2, 960, h);
  }
  drawBonfireMenu() {
    this.overlay(150);
    const pw = 480, ph = 300, px = 960 / 2 - pw / 2, py = 540 / 2 - ph / 2 - 6;
    glowAdd(960 / 2, py + 20, 220, [70, 30, 10], 0.7);
    artPanel(px, py, pw, ph, PAL.EMBER);
    _flame([960 / 2, py + 30], 14, 26, this.time, 3);
    glowAdd(960 / 2, py + 20, 40, [140, 70, 20], 0.9);
    artText('BONFIRE', 'bold 26px ' + SERIF, [255, 196, 140], 960 / 2, py + 50, 255, 'center', 8);
    artDivider(960 / 2, py + 72, 300, [200, 120, 70], 200);
    const cost = this.levelCost(), can = this.souls >= cost;
    const info = `LEVEL ${this.level() + 1}`;
    artText(info, 'bold 13px ' + SANS, [180, 170, 186], px + 40, py + 94, 255, 'left', 2);
    const sv = String(this.souls), sw = artTextW(sv, 'bold 16px ' + SERIF);
    artSoulIcon(px + pw - 46 - sw - 14, py + 95, 0.8, this.time);
    artText(sv, 'bold 16px ' + SERIF, PAL.GOLD, px + pw - 40, py + 94, 255, 'right');
    artText(`cost ${cost}`, '13px ' + SANS, can ? PAL.GOLD : [200, 90, 90], 960 / 2, py + 94, 255, 'center', 1);
    STATS.forEach(([key, name, desc], i) => {
      const y = py + 130 + i * 40;
      rect(can ? [255, 200, 140] : [255, 255, 255], px + 24, y - 16, pw - 48, 32, 0, 6, can ? 14 : 6);
      artKeycap(px + 34, y, menuKeyLabel(i), can ? 255 : 150);
      artText(name, '20px ' + SERIF, can ? PAL.TEXT : PAL.MUTED, px + 64, y, 255, 'left');
      artText(String(this.stats[key]), 'bold 18px ' + SERIF, can ? PAL.GOLD : PAL.MUTED, px + 190, y, 255, 'center');
      artText(desc(), '14px ' + SANS, PAL.MUTED, px + pw - 36, y, 255, 'right');
    });
    artText('HP, stamina and flasks restored. Enemies have returned.', 'italic 14px ' + SERIF, [160, 150, 166], 960 / 2, py + ph - 46, 255);
    const lw = artTextW('Leave', '14px ' + SANS) + 26;
    const kx = 960 / 2 - lw / 2;
    artKeycap(kx, py + ph - 20, 'F'); textC('Leave', '14px ' + SANS, PAL.TEXT, kx + 26, py + ph - 20, undefined, 'left');
  }
  drawVictory() {
    const vt = this.victoryT;
    this.overlay(Math.min(170, vt * 140));
    this.band(540 / 2 - 20, 260, Math.min(0.7, vt * 0.5));
    if (vt > 0.5) glowAdd(960 / 2, 540 / 2 - 60, 300, [90, 64, 16], clamp01((vt - 0.5) / 1.2));
    if (vt > 0.8) {
      const k = clamp01((vt - 0.8) / 1.0);
      artSmokyWords('THE CRYPT FALLS SILENT', 46, PAL.GOLD, 960 / 2, 540 / 2 - 64, k, this.time, [255, 170, 60]);
    }
    if (vt > 1.5) {
      const k = clamp01((vt - 1.5) / 0.6);
      artDivider(960 / 2, 540 / 2 - 24, 420, [200, 160, 90], 220 * k);
      artText(`Souls carried out  ${this.souls}      Level  ${this.level() + 1}      Deaths  ${this.deaths}`, '20px ' + SERIF, PAL.TEXT, 960 / 2, 540 / 2 + 10, 255 * k);
    }
    if (vt > 2.0) {
      const a = 150 + 105 * (0.5 + 0.5 * Math.sin(this.time * 2.6));
      const lab = typeof ending_begin === 'function' ? 'to continue' : 'to return';
      const w = artTextW(lab, '14px ' + SANS) + 62, x = 960 / 2 - w / 2;
      artKeycap(x, 540 - 40, 'ENTER', a); textC(lab, '14px ' + SANS, PAL.MUTED, x + 62, 540 - 40, a, 'left');
    }
  }
  /** The pause screen over the frozen frame: what you carry, and the controls. */
  drawPause(controlsLine) {
    this.overlay(165);
    const pw = 560, ph = 300, px = 960 / 2 - pw / 2, py = 74;
    artPanel(px, py, pw, ph, [170, 150, 190]);
    artText('PAUSED', 'bold 30px ' + SERIF, PAL.TEXT, 960 / 2, py + 38, 255, 'center', 10);
    artDivider(960 / 2, py + 62, 320, [170, 150, 190], 200);
    artText('SKULLS', 'bold 13px ' + SANS, [150, 140, 160], px + 36, py + 88, 255, 'left', 3);
    this.skulls.forEach((key, i) => {
      const s = SK(key), y = py + 116 + i * 58, em = typeof EMPOWER === 'object' && EMPOWER[key];
      drawSkullIcon(px + 50, y, key, s.color, 1, 11);
      artText(`${s.name}${i === this.skullIdx ? '' : ''}`, 'bold 15px ' + SERIF, i === this.skullIdx ? PAL.GOLD : PAL.TEXT, px + 70, y - 8, 255, 'left');
      artText(`${s.sp_name}`, '13px ' + SANS, PAL.MUTED, px + 70, y + 9, 255, 'left');
      if (em) { artText(em.name, 'bold 12px ' + SANS, [235, 150, 90], px + 70, y + 24, 255, 'left'); artText(em.desc, '11px ' + SANS, PAL.MUTED, px + 70, y + 37, 255, 'left'); }
    });
    artText('BONE CHARMS', 'bold 13px ' + SANS, [150, 140, 160], px + 280, py + 88, 255, 'left', 3);
    const charms = (this.charms || []).filter(id => typeof CHARMS === 'object' && CHARMS[id]);
    if (!charms.length) artText('None yet. Elites and reliquaries carry them.', 'italic 13px ' + SERIF, PAL.MUTED, px + 280, py + 116, 255, 'left');
    charms.slice(0, 4).forEach((id, i) => {
      const d = CHARMS[id], y = py + 116 + i * 40;
      if (typeof d.draw === 'function') d.draw(px + 292, y, 0.9, this.time);
      artText(d.name, 'bold 14px ' + SERIF, PAL.TEXT, px + 312, y - 8, 255, 'left');
      const desc = d.desc.length > 36 ? d.desc.slice(0, 35) + '…' : d.desc;
      artText(desc, '13px ' + SANS, PAL.MUTED, px + 312, y + 9, 255, 'left');
    });
    // resume / settings / quit / mute, centred on the panel
    const items = [['ESC', 'resume'], ['O', 'settings'], ['Q', 'quit to title'], ['M', muted ? 'sound is off' : 'mute']];
    const kw = k => Math.max(18, artTextW(k, 'bold 12px ' + SANS) + 10), gap = 22;
    const total = items.reduce((s, [k, l]) => s + kw(k) + 6 + artTextW(l, '14px ' + SANS), 0) + gap * (items.length - 1);
    let x = 960 / 2 - total / 2;
    for (const [k, l] of items) { x += artKeycap(x, py + ph - 26, k) + 6; textC(l, '14px ' + SANS, PAL.TEXT, x, py + ph - 26, undefined, 'left'); x += artTextW(l, '14px ' + SANS) + gap; }
    rect(PAL.BLACK, 0, py + ph + 12, 960, 36, 0, 0, 200); // a dark band, so the line reads over the world and the player
    artControls(controlsLine || CONTROLS_LINE, 960 / 2, py + ph + 30, 230); // under the panel, clear of the skull HUD
  }
  /** The whole frame (world, HUD and this run's overlays). */
  draw() {
    this.drawWorld(); this.drawHud();
    if (this.mode === 'dead') {
      const dt = this.deadT;
      this.overlay(Math.min(120, dt * 160));
      this.band(540 / 2 - 20, 200, Math.min(0.78, dt * 0.9));
      if (dt > 0.35) artSmokyWords('YOU DIED', 70, [196, 36, 44], 960 / 2, 540 / 2 - 34, clamp01((dt - 0.35) / 1.3), this.time, [140, 10, 20]);
      if (dt > 1.2) {
        const k = clamp01((dt - 1.2) / 0.5);
        if (this.souls) artText(`Your ${this.souls} souls remain where you fell`, 'italic 19px ' + SERIF, [180, 168, 176], 960 / 2, 540 / 2 + 26, 255 * k);
        const a = k * (150 + 105 * (0.5 + 0.5 * Math.sin(this.time * 2.6)));
        const w = artTextW('to rise again', '14px ' + SANS) + 62, x = 960 / 2 - w / 2, y = 540 / 2 + (this.souls ? 60 : 34);
        artKeycap(x, y, typeof padLast !== 'undefined' && padLast ? 'A' : 'ENTER', a); textC('to rise again', '14px ' + SANS, PAL.MUTED, x + 62, y, a, 'left');
      }
    } else if (this.mode === 'bonfire') this.drawBonfireMenu();
    else if (this.mode === 'victory') this.drawVictory();
    else if (MODES[this.mode]) MODES[this.mode].draw(this);
    if (this.trans) artAshWipe(this.trans.t, this.trans.phase, this.time);
  }
}
