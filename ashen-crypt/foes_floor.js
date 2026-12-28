// PROTOTYPE - NOT FOR PRODUCTION
// Question: does each floor feel like a place of its own when its foes are its own, and three of them ask for something new?
//   bloat   (floor 1) - slow and soft. Killed, it swells where it fell and bursts: step away, or fell it among the others.
//   stoker  (floor 2) - throws a hook on a chain along the ground and drags you to him, then strikes. Jump it, crouch or roll; roll to tear loose.
//   vigil   (floor 3) - a ghost that keeps one other foe from nearly all harm by a thread of light. Find it first. Left alone it comes and cries out.
// The kindled runs at you and bursts alive, in fire; the bloat never does: only its death is dangerous, and it cannot be hurried.
// Floors: FF_MIX is the share of each kind on its floor, FF_SQUADS the groups that come together. Later runs let in foes of other floors.
// Sheets: design/v102/foes_floor_build.py (Gothicvania, ansimuz, CC0). Checks: design/v102/foes_check.js, foes_mix.js.

// <data>
PX_DEF.chars['foe_bloat'] = {"scale":1.5,"facesLeft":false,"fw":104,"fh":84,"foot":[48,78],"anims":{"idle":{"file":"foe-bloat.png","frames":[[0,0],[1,0],[2,0],[3,0]],"fps":3,"loop":true},"walk":{"file":"foe-bloat.png","frames":[[0,1],[1,1],[2,1],[3,1],[4,1],[5,1]],"fps":5,"loop":true},"windup":{"file":"foe-bloat.png","frames":[[0,2],[1,2],[2,2],[3,2]],"fps":7,"loop":false},"attack":{"file":"foe-bloat.png","frames":[[0,3],[1,3],[2,3]],"fps":12,"loop":false},"recover":{"file":"foe-bloat.png","frames":[[0,4],[1,4],[2,4],[3,4]],"fps":5,"loop":false},"hurt":{"file":"foe-bloat.png","frames":[[0,5],[1,5],[2,5]],"fps":11,"loop":false},"swell":{"file":"foe-bloat.png","frames":[[0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6]],"fps":10,"loop":false},"death":{"file":"foe-bloat.png","frames":[[0,7],[1,7],[2,7],[3,7]],"fps":10,"loop":false}}};
PX_DEF.chars['foe_bloat_ash'] = {"scale":1.5,"facesLeft":false,"fw":104,"fh":84,"foot":[48,78],"anims":{"idle":{"file":"foe-bloat-ash.png","frames":[[0,0],[1,0],[2,0],[3,0]],"fps":3,"loop":true},"walk":{"file":"foe-bloat-ash.png","frames":[[0,1],[1,1],[2,1],[3,1],[4,1],[5,1]],"fps":5,"loop":true},"windup":{"file":"foe-bloat-ash.png","frames":[[0,2],[1,2],[2,2],[3,2]],"fps":7,"loop":false},"attack":{"file":"foe-bloat-ash.png","frames":[[0,3],[1,3],[2,3]],"fps":12,"loop":false},"recover":{"file":"foe-bloat-ash.png","frames":[[0,4],[1,4],[2,4],[3,4]],"fps":5,"loop":false},"hurt":{"file":"foe-bloat-ash.png","frames":[[0,5],[1,5],[2,5]],"fps":11,"loop":false},"swell":{"file":"foe-bloat-ash.png","frames":[[0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6]],"fps":10,"loop":false},"death":{"file":"foe-bloat-ash.png","frames":[[0,7],[1,7],[2,7],[3,7]],"fps":10,"loop":false}}};
PX_DEF.chars['foe_stoker'] = {"scale":1.5,"facesLeft":false,"fw":100,"fh":80,"foot":[44,74],"anims":{"idle":{"file":"foe-stoker.png","frames":[[0,0],[1,0],[2,0],[3,0]],"fps":4,"loop":true},"walk":{"file":"foe-stoker.png","frames":[[0,1],[1,1],[2,1],[3,1],[4,1],[5,1]],"fps":8,"loop":true},"windup":{"file":"foe-stoker.png","frames":[[0,2],[1,2],[2,2],[3,2],[4,2]],"fps":8,"loop":false},"attack":{"file":"foe-stoker.png","frames":[[0,3],[1,3]],"fps":12,"loop":false},"recover":{"file":"foe-stoker.png","frames":[[0,4],[1,4],[2,4],[3,4]],"fps":5,"loop":false},"hurt":{"file":"foe-stoker.png","frames":[[0,5],[1,5],[2,5]],"fps":11,"loop":false},"death":{"file":"foe-stoker.png","frames":[[0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],[8,6],[9,6]],"fps":12,"loop":false}}};
PX_DEF.chars['foe_stoker_ash'] = {"scale":1.5,"facesLeft":false,"fw":100,"fh":80,"foot":[44,74],"anims":{"idle":{"file":"foe-stoker-ash.png","frames":[[0,0],[1,0],[2,0],[3,0]],"fps":4,"loop":true},"walk":{"file":"foe-stoker-ash.png","frames":[[0,1],[1,1],[2,1],[3,1],[4,1],[5,1]],"fps":8,"loop":true},"windup":{"file":"foe-stoker-ash.png","frames":[[0,2],[1,2],[2,2],[3,2],[4,2]],"fps":8,"loop":false},"attack":{"file":"foe-stoker-ash.png","frames":[[0,3],[1,3]],"fps":12,"loop":false},"recover":{"file":"foe-stoker-ash.png","frames":[[0,4],[1,4],[2,4],[3,4]],"fps":5,"loop":false},"hurt":{"file":"foe-stoker-ash.png","frames":[[0,5],[1,5],[2,5]],"fps":11,"loop":false},"death":{"file":"foe-stoker-ash.png","frames":[[0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],[8,6],[9,6]],"fps":12,"loop":false}}};
PX_DEF.chars['foe_vigil'] = {"scale":1.5,"facesLeft":false,"fw":72,"fh":76,"foot":[34,68],"anims":{"idle":{"file":"foe-vigil.png","frames":[[0,0],[1,0],[2,0],[3,0]],"fps":7,"loop":true},"walk":{"file":"foe-vigil.png","frames":[[0,1],[1,1],[2,1],[3,1]],"fps":9,"loop":true},"windup":{"file":"foe-vigil.png","frames":[[0,2],[1,2],[2,2],[3,2],[4,2]],"fps":8,"loop":false},"attack":{"file":"foe-vigil.png","frames":[[0,3],[1,3]],"fps":10,"loop":false},"recover":{"file":"foe-vigil.png","frames":[[0,4],[1,4],[2,4],[3,4]],"fps":5,"loop":false},"hurt":{"file":"foe-vigil.png","frames":[[0,5],[1,5],[2,5]],"fps":11,"loop":false},"death":{"file":"foe-vigil.png","frames":[[0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],[8,6],[9,6]],"fps":12,"loop":false}}};
PX_DEF.chars['foe_vigil_ash'] = {"scale":1.5,"facesLeft":false,"fw":72,"fh":76,"foot":[34,68],"anims":{"idle":{"file":"foe-vigil-ash.png","frames":[[0,0],[1,0],[2,0],[3,0]],"fps":7,"loop":true},"walk":{"file":"foe-vigil-ash.png","frames":[[0,1],[1,1],[2,1],[3,1]],"fps":9,"loop":true},"windup":{"file":"foe-vigil-ash.png","frames":[[0,2],[1,2],[2,2],[3,2],[4,2]],"fps":8,"loop":false},"attack":{"file":"foe-vigil-ash.png","frames":[[0,3],[1,3]],"fps":10,"loop":false},"recover":{"file":"foe-vigil-ash.png","frames":[[0,4],[1,4],[2,4],[3,4]],"fps":5,"loop":false},"hurt":{"file":"foe-vigil-ash.png","frames":[[0,5],[1,5],[2,5]],"fps":11,"loop":false},"death":{"file":"foe-vigil-ash.png","frames":[[0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,6],[7,6],[8,6],[9,6]],"fps":12,"loop":false}}};
const FF_FX = {"bile":[[0,0,24,21],[25,0,36,31],[62,0,47,39],[110,0,54,44],[165,0,58,48],[224,0,58,48]],"scrap":[[0,49,4,4],[5,49,3,3],[9,49,5,3],[15,49,2,2]],"pool":[[0,54,20,3]],"hook":[[0,58,11,9],[12,58,11,9]],"link":[[0,68,4,3],[5,68,3,1]],"ward":[[0,72,30,30],[31,72,28,28],[60,72,23,23]],"mote":[[0,103,3,3],[4,103,1,1]]};
// </data>

Object.assign(CONFIG, {
  ff_blo_hp: { value: 55, min: 5, max: 200, step: 5 },           // Bloat
  ff_blo_dmg: { value: 11, min: 1, max: 60, step: 1 },           // its slap
  ff_blo_speed: { value: 52, min: 10, max: 200, step: 2 },
  ff_blo_windup: { value: 0.62, min: 0.3, max: 1.5, step: 0.02 },
  ff_blo_swell: { value: 0.95, min: 0.7, max: 2, step: 0.05 },   // s from its death to the burst; no affix or run shortens it
  ff_blo_radius: { value: 92, min: 30, max: 200, step: 2 },      // px of the burst, from its middle
  ff_blo_burst: { value: 1.6, min: 0.5, max: 4, step: 0.1 },     // burst damage to the hero, times its own
  ff_blo_foes: { value: 3.2, min: 0, max: 8, step: 0.1 },        // burst damage to other foes, times its own
  ff_stk_hp: { value: 65, min: 5, max: 250, step: 5 },           // Stoker
  ff_stk_dmg: { value: 16, min: 1, max: 60, step: 1 },           // his blow
  ff_stk_speed: { value: 88, min: 20, max: 300, step: 2 },
  ff_stk_windup: { value: 0.75, min: 0.4, max: 1.5, step: 0.05 },// s the hook whirls before it flies
  ff_stk_close: { value: 0.6, min: 0.4, max: 1.5, step: 0.05 },  // s before the blow at arm's length
  ff_stk_hook: { value: 0.4, min: 0, max: 1, step: 0.05 },       // damage of the hook, times his own
  ff_stk_reach: { value: 330, min: 100, max: 600, step: 10 },    // px the chain runs
  ff_stk_fly: { value: 640, min: 200, max: 1200, step: 10 },     // px/s of the hook
  ff_stk_drag: { value: 430, min: 100, max: 900, step: 10 },     // px/s the hero is dragged
  ff_stk_cd: { value: 2.2, min: 0.5, max: 6, step: 0.1 },        // s between throws
  ff_vig_hp: { value: 38, min: 5, max: 150, step: 1 },           // Vigil
  ff_vig_dmg: { value: 14, min: 1, max: 60, step: 1 },           // its cry
  ff_vig_speed: { value: 95, min: 20, max: 300, step: 5 },
  ff_vig_reach: { value: 460, min: 100, max: 900, step: 10 },    // px of the thread
  ff_vig_bind: { value: 0.9, min: 0.1, max: 4, step: 0.1 },      // s to tie a new thread
  ff_vig_cut: { value: 2.2, min: 0.2, max: 8, step: 0.1 },       // s without one after a blow
  ff_vig_let: { value: 0.12, min: 0, max: 1, step: 0.02 },       // share of a blow that still reaches the foe it keeps
  ff_vig_windup: { value: 0.85, min: 0.4, max: 2, step: 0.05 },
  ff_vig_radius: { value: 80, min: 30, max: 200, step: 2 },      // px of the cry
  ff_vig_max: { value: 1, min: 1, max: 6, step: 1 },             // vigils in one fight
  ff_stray: { value: 0.3, min: 0, max: 1, step: 0.05 },          // later runs: foes of other floors, share of their old weight more each run
  ff_stray_max: { value: 0.9, min: 0, max: 1, step: 0.05 },
});

// ================================================================ 1. Bloat
class ff_Bloat extends nf_Base {
  constructor(x, yBottom, depth, g) { super('bloat', 38, 60, x, yBottom, depth, tune.ff_blo_hp, tune.ff_blo_dmg, 40, g); this.stats(tune.ff_blo_windup); }
  takeHit(dmg, fromX) { const died = this.hurt(dmg); if (!died) this.flinch(fromX, 120, -70); return died; }
  deathFx(g) { e2_burst(g, this.rect.centerx, this.rect.centery, FF_BILE, 8, 160, 0.5, 2, 700); }
  attackHitbox() { return this.state === 'attack' ? new R(this.rect.centerx + (this.facing > 0 ? 0 : -58), this.rect.y + 12, 58, 42) : null; }
  update(dt, solids, player, world) {
    this.tick(dt, world);
    const dx = player.rect.centerx - this.rect.centerx, dy = player.rect.bottom - this.rect.bottom, st = this.state; let vx = 0;
    if (st === 'idle' || st === 'chase') {
      if (!player.dead && Math.abs(dx) < 520 && Math.abs(dy) < 260) {
        this.state = 'chase'; if (Math.abs(dx) > 8) this.facing = dx > 0 ? 1 : -1;
        if (Math.abs(dx) < 62 && Math.abs(dy) < 56 && this.onGround) { this.enterWindup(); e2_sfx(world, 'e2_growl'); }
        else if (Math.abs(dx) > 30) vx = this.facing * tune.ff_blo_speed;
      } else this.state = 'idle';
    } else if (st === 'windup') { if (this.state_t >= this.windup_len) { this.setState('attack'); this.hit_player = false; this.vel.x = this.facing * 130; e2_sfx(world, 'e2_bite'); } }
    else if (st === 'attack') { if (this.state_t >= 0.18) this.setState('recover'); }
    else if (st === 'recover') { if (this.state_t >= 0.85) this.setState('chase'); }
    else if (st === 'stagger') { if (this.state_t >= 0.32) this.setState('chase'); }
    if (this.state === 'chase') this.walk(dt, vx, dy, solids, 7);
    else { this.vel.x *= Math.max(0, 1 - 7 * dt); if (this.vel.x && this.onGround && edgeBlocked(this.rect, this.vel.x, solids)) this.vel.x = 0; this.fall(dt, solids); }
    this.strike(this.attackHitbox(), player, world);
  }
}
const FF_BILE = [211, 214, 124], FF_ROT = [95, 106, 66];
// The swelling body is no foe any more and no shot either: it cannot be struck, thrown back or wiped away, and the room is not
// clear until it has burst (ff_busy, asked by Game.update). It belongs to its room: a hero who leaves finds it as it was.
on('runStart', g => { g.ff_swell = []; }); on('respawn', g => { g.ff_swell = []; }); on('rest', g => { g.ff_swell = []; }); on('descend', g => { g.ff_swell = []; });
on('enemyKilled', (g, en) => {
  if (en.kind !== 'bloat') return;
  (g.ff_swell || (g.ff_swell = [])).push({ en, room: g.room, x: en.rect.centerx, y: en.rect.bottom, vy: 0, t: 0, len: Math.max(0.7, tune.ff_blo_swell), pow: en.dmg, boom: -1 }); e2_sfx(g, 'bs_heart');
});
/** Is a dead bloat still swelling here? The room waits for it. */
const ff_busy = g => !!g.ff_swell && g.ff_swell.some(s => s.room === g.room && s.boom < 0);
on('update', (g, dt) => {
  const L = g.ff_swell; if (!L || !L.length) return;
  for (const s of L.slice()) {
    if (s.room !== g.room) continue;
    if (s.boom >= 0) { s.boom += dt; continue; }
    const was = s.t; s.t += dt; const gy = groundBelow(s.x, s.y - 6, g.room.solids, null);              // killed in the air: it comes down first
    if (gy !== null && s.y < gy) { s.vy = Math.min(900, s.vy + tune.gravity * dt); s.y = Math.min(gy, s.y + s.vy * dt); }
    if (Math.floor(s.t / 0.3) !== Math.floor(was / 0.3) && s.t < s.len - 0.1) e2_sfx(g, 'bs_heart');
    if (vrand() < dt * 30 * s.t / s.len) e2_particle(g, s.x + vuniform(-20, 20), s.y - vuniform(20, 50), vuniform(-60, 60), vuniform(-110, -30), 0.4, FF_BILE, 2, 500);
    if (s.t >= s.len) ff_burst(g, s);
  }
  keepIf(L, s => s.boom < 0.6);
});
/** The hero is hit once, unless he rolls through it; the other dead are hurt far more. */
function ff_burst(g, s) {
  const p = g.player, x = s.x, y = s.y - 30, rad = tune.ff_blo_radius; s.boom = 0;
  e2_sfx(g, 'bs_burst'); g.addShake(7); e2_burst(g, x, y, FF_BILE, 30, 420, 0.6, 3, 900); e2_burst(g, x, y, FF_ROT, 20, 300, 0.7, 4, 900);
  if (p && !p.dead && nf_dist(x, y, p.rect) <= rad && p.takeHit(s.pow * tune.ff_blo_burst, x)) g.onPlayerHit();
  if (tune.ff_blo_foes > 0) for (const o of g.enemies.slice()) if (o.alive && !o.boss_name && !o.rm_sentinel && o.rect && nf_dist(x, y, o.rect) <= rad) g.damageEnemy(o, s.pow * tune.ff_blo_foes, x, 'status', { color: FF_BILE });
}

// ================================================================ 2. Stoker
/** chase -> windup (the hook whirls) -> throw (it flies out and back) -> reel (it holds) -> windup, close -> attack -> recover. */
class ff_Stoker extends nf_Base {
  constructor(x, yBottom, depth, g) { super('stoker', 32, 62, x, yBottom, depth, tune.ff_stk_hp, tune.ff_stk_dmg, 60, g); this.stats(tune.ff_stk_windup); this.cd = 0.7; this.hook = null; this.close = false; }
  takeHit(dmg, fromX) { const died = this.hurt(dmg); this.hook = null; if (!died) { this.cd = Math.max(this.cd, 0.8); this.flinch(fromX, 230, -140); } return died; }
  /** Where the chain leaves his hand. */
  hand() { return [this.rect.centerx + this.facing * 34, this.rect.bottom - 46]; }
  attackHitbox() { return this.state === 'attack' ? new R(this.rect.centerx + (this.facing > 0 ? 4 : -80), this.rect.y + 8, 76, 48) : this.state === 'throw' && this.hook && !this.hook.back ? this.hookBox() : null; }
  hookBox() { return new R(Math.round(this.hook.x - 11), Math.round(this.hook.y - 7), 22, 14); }
  begin(close, world) { this.close = close; this.enterWindup(); if (close) this.windup_len = Math.max(0.4, tune.ff_stk_close); e2_sfx(world, close ? 'e2_censer' : 'bs_chain'); }
  update(dt, solids, player, world) {
    this.tick(dt, world); this.cd = Math.max(0, this.cd - dt);
    const dx = player.rect.centerx - this.rect.centerx, dy = player.rect.bottom - this.rect.bottom, ad = Math.abs(dx), st = this.state, level = Math.abs(dy) < 60; let vx = 0;
    if (st === 'idle' || st === 'chase') {
      if (!player.dead && ad < 620 && Math.abs(dy) < 260) {
        this.state = 'chase'; if (ad > 6) this.facing = dx > 0 ? 1 : -1;
        if (ad < 72 && level && this.onGround) this.begin(true, world);
        else if (this.cd <= 0 && ad > 110 && ad < tune.ff_stk_reach - 20 && Math.abs(dy) < 40 && this.onGround) this.begin(false, world);
        else if (ad > 230 || !level || this.cd <= 0) vx = this.facing * tune.ff_stk_speed;
        else if (ad < 150) vx = -this.facing * tune.ff_stk_speed * 0.7;
      } else this.state = 'idle';
    } else if (st === 'windup') {
      if (this.state_t >= this.windup_len) {
        if (this.close) { this.setState('attack'); this.hit_player = false; this.vel.x = this.facing * 160; e2_sfx(world, 'e2_lunge'); }
        else { const [x, y] = this.hand(); this.hook = { x, y, x0: x, back: false }; this.setState('throw'); this.cd = tune.ff_stk_cd; e2_sfx(world, 'bs_chain'); }
      }
    } else if (st === 'throw') {
      const h = this.hook, [x0] = this.hand();
      if (!h) this.setState('recover');
      else if (!h.back) {
        h.x += this.facing * tune.ff_stk_fly * dt; const box = this.hookBox();
        if (!player.dead && box.colliderect(player.rect) && player.takeHit(this.dmg * tune.ff_stk_hook, this.rect.centerx)) { world.onPlayerHit(); this.setState('reel'); return; }
        if (_anySolid(box, solids)) { h.back = true; e2_sfx(world, 'bs_clang'); e2_burst(world, h.x, h.y, e2_COL.EMBER_HOT, 8, 200, 0.3, 2, 500); } else if (Math.abs(h.x - h.x0) >= tune.ff_stk_reach) h.back = true;
      } else { h.x -= this.facing * tune.ff_stk_fly * 0.8 * dt; if ((h.x - x0) * this.facing <= 0) { this.hook = null; this.setState('recover'); } }
    } else if (st === 'reel') {                                    // dragged in; a roll tears loose, and so does a blow to him
      const free = player.dead || player.action === 'dodge' || player.dashing || !this.hook || this.state_t > 0.9;
      if (free || ad < 62) { this.hook = null; this.setState(free ? 'recover' : 'idle'); if (!free) this.begin(true, world); }
      else { const v = { x: -Math.sign(dx) * tune.ff_stk_drag, y: 0 }; player.vel.x = 0; moveAndCollide(player.rect, player.pos, v, dt, solids); this.hook.x = player.rect.centerx; this.hook.y = player.rect.centery; if (!v.x) this.state_t += 1; }
    } else if (st === 'attack') { if (this.state_t >= 0.2) this.setState('recover'); }
    else if (st === 'recover') { if (this.state_t >= 0.85) this.setState('chase'); }
    else if (st === 'stagger') { if (this.state_t >= 0.36) this.setState('chase'); }
    if (this.state === 'chase') this.walk(dt, vx, vx * dx > 0 ? dy : 0, solids, 7);
    else { this.vel.x *= Math.max(0, 1 - 8 * dt); if (this.vel.x && this.onGround && edgeBlocked(this.rect, this.vel.x, solids)) this.vel.x = 0; this.fall(dt, solids); }
    if (this.state === 'attack') this.strike(this.attackHitbox(), player, world);
  }
}

// ================================================================ 3. Vigil
/** hover (behind the foe it keeps, away from the hero) -> alone: it drifts in, windup -> attack (one cry) -> recover. */
class ff_Vigil extends nf_Base {
  constructor(x, yBottom, depth, g) { super('vigil', 34, 54, x, yBottom, depth, tune.ff_vig_hp, tune.ff_vig_dmg, 70, g); this.stats(tune.ff_vig_windup); this.ward = null; this.bindT = 0; this.cd = 0.8; this.cryT = 9; }
  takeHit(dmg, fromX) { const died = this.hurt(dmg); this.ward = null; this.bindT = -tune.ff_vig_cut; if (!died) this.flinch(fromX, 240, -40); return died; }
  deathFx(g) { const x = this.rect.centerx, y = this.rect.centery; e2_burst(g, x, y, FF_COLD, 26, 260, 0.8, 3, 60); e2_burst(g, x, y, [240, 232, 230], 8, 200, 0.6, 2, 500); }
  /** Has it tied its thread? */
  get kept() { return this.bindT >= tune.ff_vig_bind && this.ward && this.ward.alive ? this.ward : null; }
  canKeep(o) { return o !== this && o.alive && o.kind !== 'vigil' && !o.boss_name && !o.rm_sentinel && o.rect && !ff_kept(this.g, o, this) && Math.hypot(o.rect.centerx - this.rect.centerx, o.rect.centery - this.rect.centery) < tune.ff_vig_reach; }
  update(dt, solids, player, world) {
    this.tick(dt, world); this.cd = Math.max(0, this.cd - dt); this.cryT += dt;
    const pr = player.rect, r = this.rect, dx = pr.centerx - r.centerx, st = this.state, busy = st === 'windup' || st === 'attack' || st === 'stagger';
    if (this.ward && !this.canKeep(this.ward)) { this.ward = null; this.bindT = Math.min(this.bindT, 0); }
    if (!this.ward && !busy) { let best = 1e9; for (const o of world.enemies) if (this.canKeep(o)) { const d = Math.abs(o.rect.centerx - r.centerx); if (d < best) { best = d; this.ward = o; } } }
    if (!busy && (this.ward || this.bindT < 0)) { const b = this.bindT; this.bindT += dt; if (this.ward && b < tune.ff_vig_bind && this.bindT >= tune.ff_vig_bind) e2_sfx(world, 'bs_summon'); }
    let tx = r.centerx, ty = r.bottom, v = 0; const others = world.enemies.some(o => o !== this && o.alive && o.kind !== 'vigil' && !o.rm_sentinel);
    if (st === 'idle' || st === 'hover') {
      if (!player.dead && (Math.abs(dx) < 720 || this.ward)) {
        this.state = 'hover'; this.facing = dx > 0 ? 1 : -1; v = tune.ff_vig_speed;
        if (others) { const w = this.ward || this; tx = this.ward ? w.rect.centerx - Math.sign(pr.centerx - w.rect.centerx || 1) * 150 : r.centerx - Math.sign(dx) * 80; ty = (this.ward ? w.rect.bottom : r.bottom) - (this.ward ? 34 : 0); if (Math.abs(dx) < 150 && (tx - r.centerx) * dx > 0) tx = r.centerx - Math.sign(dx) * 60; } // never past the hero
        else { tx = pr.centerx - Math.sign(dx) * 46; ty = pr.bottom - 14; if (this.cd <= 0 && Math.abs(dx) < 66 && Math.abs(pr.centery - r.centery) < 50) { this.enterWindup(); e2_sfx(world, 'bs_flash'); } }
      } else this.state = 'idle';
    } else if (st === 'windup') { if (this.state_t >= this.windup_len) { this.setState('attack'); this.cd = 1.4; this.cryT = 0; e2_sfx(world, 'shatter'); world.addShake(4); if (!player.dead && nf_dist(r.centerx, r.centery, pr) <= tune.ff_vig_radius && player.takeHit(this.dmg, r.centerx)) world.onPlayerHit(); } }
    else if (st === 'attack') { if (this.state_t >= 0.2) this.setState('recover'); }
    else if (st === 'recover') { if (this.state_t >= 0.9) this.setState('hover'); }
    else if (st === 'stagger') { if (this.state_t >= 0.4) this.setState('hover'); }
    if (this.state === 'hover' && v) {
      const lim = (world.room ? world.room.width : 1e9) - 70, gy = world.room ? world.room.floor_y : 470; tx = clamp(tx, 70, lim); ty = clamp(ty, 150, gy - 12);
      const ax = tx - r.centerx, ay = ty - r.bottom, k = Math.min(1, 5 * dt); this.vel.x += (clamp(ax * 3, -v, v) - this.vel.x) * k; this.vel.y += (clamp(ay * 3, -v, v) - this.vel.y) * k;
    } else { const k = Math.max(0, 1 - 6 * dt); this.vel.x *= k; this.vel.y *= k; }
    this.pos.x += this.vel.x * dt; this.pos.y += this.vel.y * dt; if (world.room) this.pos.x = clamp(this.pos.x, 40, world.room.width - 40 - r.w); r.x = Math.round(this.pos.x); r.y = Math.round(this.pos.y); this.onGround = false;
  }
}
const FF_COLD = [0, 185, 255];
/** Does a vigil (other than `but`) keep this foe? */
function ff_kept(g, en, but) { return !!g && !!g.enemies && g.enemies.some(v => v !== but && v.kind === 'vigil' && v.alive && v.ward === en && (but || v.kept)); }
on('enemyDamageIn', (dmg, g, en) => { if (!ff_kept(g, en)) return undefined; en.ff_clang = g.time; return dmg * tune.ff_vig_let; });
on('enemyHit', (g, en, out, died, src) => { // told by picture and sound, a few times also in words
  if (en.ff_clang !== g.time || died || src === 'dot' || src === 'status') return; en.ff_wardT = g.time; g.sfx('stance');
  if ((g.ff_told = (g.ff_told || 0) + 1) <= 3) g.floaters.add('KEPT', en.rect.centerx, en.rect.top - 28, FF_COLD, 0.9, { size: 15 });
});
on('runStart', g => { g.ff_told = 0; });

// ================================================================ into the rooms: each floor its own
const ff_CLASSES = { bloat: ff_Bloat, stoker: ff_Stoker, vigil: ff_Vigil };
TABLES.spawn_table.push(['bloat', 1, 3, 'ground'], ['stoker', 2, 3, 'ground'], ['vigil', 3, 2, 'air']);
Object.assign(RM_ENEMY_NAMES, { bloat: 'Bloat', stoker: 'Stoker', vigil: 'Vigil' });
on('spawnEnemy', (kind, x, yBottom, depth, g) => { const C = ff_CLASSES[kind]; return C ? new C(x, yBottom, depth, g) : null; });
/** Share of each kind, by floor: the grave, the kiln, the choir. */
const FF_MIX = {
  1: { hollow: 4, bloat: 4, sunken: 3, reassembler: 2, gnawer: 2, bonehound: 2, archer: 2, wisp: 1 },
  2: { spitter: 4, kindled: 4, stoker: 4, priest: 2, knight: 2, hollow: 2, archer: 2, wisp: 2 },
  3: { nightmare: 4, mourner: 2, lantern: 3, vigil: 3, censer: 1, archer: 2, reassembler: 3, gnawer: 3 },
};
/** [name, weight, kinds] of the groups that open about half the fights. */
const FF_SQUADS = {
  1: [['nest', 2, ['archer', 'archer', 'hollow']], ['pack', 2, ['bonehound', 'hollow']], ['swarm', 2, ['wisp', 'gnawer', 'gnawer', 'reassembler']], ['graveyard', 3, ['sunken', 'archer', 'sunken']], ['rot', 3, ['bloat', 'hollow', 'hollow']]],
  2: [['wall', 2, ['knight', 'archer', 'archer']], ['forge', 3, ['spitter', 'kindled', 'hollow']], ['stokehole', 3, ['stoker', 'kindled', 'hollow']], ['kiln', 2, ['priest', 'stoker', 'wisp']]],
  3: [['choir', 2, ['mourner', 'lantern', 'censer']], ['hunt', 3, ['nightmare', 'lantern', 'gnawer']], ['watch', 3, ['vigil', 'mourner', 'archer']], ['wake', 3, ['vigil', 'reassembler', 'lantern', 'reassembler']]],
};
let ff_mixLap = 0;                                               // a check may ask for a run's mix without playing it
const ff_floor = depth => (depth - 1) % 3 + 1;
const ff_mixIn = () => Math.min(tune.ff_stray_max, tune.ff_stray * ((ff_mixLap || lp_n) - 1));
/** A floor's spawn_table: its own weights; from the second run on, foes of other floors come in by and by. */
function ff_rows(depth) {
  const m = FF_MIX[ff_floor(depth)], q = ff_mixIn();
  return TABLES.spawn_table.filter(r => (m[r[0]] || q > 0)).map(r => [r[0], 1, m[r[0]] || r[2] * q * 0.5, r[3]]);
}
function ff_squads(depth) {
  const f = ff_floor(depth), q = ff_mixIn(), out = []; for (const k in FF_SQUADS) for (const [n, w, kinds] of FF_SQUADS[k]) if (+k === f || q > 0) out.push([n, 1, +k === f ? w : w * q * 0.4, kinds]);
  return out;
}
{ // never two threads in one fight: the vigils too many become others of the floor
  const K = ROOM_KINDS.combat, prev = K.setup;
  K.setup = function (room, ...a) { let n = 0; for (const s of room.spawns) if (s[0] === 'vigil' && ++n > tune.ff_vig_max) { s[0] = 'lantern'; } return prev.call(this, room, ...a); };
}
/** s between two blows of a foe left alone (design/v102/foes_mix.js). A vigil with company does not strike at all. */
const FF_CYCLE = () => ({ bloat: tune.ff_blo_windup + 0.18 + 0.85, stoker: tune.ff_stk_windup + 0.9 + 0.85, vigil: 2 * (tune.ff_vig_windup + 1.4) });

// ================================================================ drawing
for (const k in ff_CLASSES) { PX_DEF.enemies[k] = 'foe_' + k; px_load(`foe-${k}.png`); px_load(`foe-${k}-ash.png`); }
px_load('foe-fx3.png');
Object.assign(EA2_SHARD_COL, { bloat: [[95, 106, 66], [185, 184, 120], [122, 51, 72]], stoker: [EA2_BONE_D, [140, 44, 36], [44, 34, 48]], vigil: [[184, 180, 196], [0, 141, 240], [90, 90, 120]] });
Object.assign(PXF_EYE, { bloat: [-10, -34], stoker: [-12, -42] });
Object.assign(FK_CROWN, { bloat: [2, -48], stoker: [2, -54], vigil: [6, -48] });
for (const [n, C] of Object.entries(ff_CLASSES)) EXTRA_FIGURES.push({ name: RM_ENEMY_NAMES[n], make: () => { const e = new C(0, 150, 1, null); e.facing = 1; e.setState('idle'); return e; } });
/** nf_fx for the pieces of foe-fx3.png. */
function ff_fx(name, i, x, y, ax = 0.5, ay = 0.5, o = {}) {
  const im = PX_IMG['foe-fx3.png'], l = FF_FX[name]; if (!im || !l) return false; const [sx, sy, w, h] = l[clamp(i, 0, l.length - 1)];
  G.save(); G.imageSmoothingEnabled = false; G.translate(Math.round(x), Math.round(y)); G.scale(o.flip ? -PXF_S : PXF_S, PXF_S); if (o.alpha !== undefined) G.globalAlpha *= o.alpha; if (o.rot) G.rotate(o.rot * Math.PI / 2);
  G.drawImage(im, sx, sy, w, h, -Math.round(w * ax), -Math.round(h * ay), w, h); G.restore(); return true;
}
const ff_prevPose = pxf_pose;
pxf_pose = function (en, d) {
  if (en.kind === 'stoker' && en.alive) { const n = d.anims.attack.frames.length - 1; if (en.state === 'throw') return ['attack', Math.min(n, Math.floor(en.state_t * 12))]; if (en.state === 'reel') return ['recover', 0]; }
  return ff_prevPose(en, d);
};
/** A chain from a to b, link by link; it sags a little when slack. */
function ff_chain(x0, y0, x1, y1, sag = 0) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 7)), flat = Math.abs(x1 - x0) > Math.abs(y1 - y0);
  for (let i = 0; i <= n; i++) { const u = i / n, x = lerp(x0, x1, u), y = lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag; i & 1 ? ff_fx('link', 1, pxf_r(x), pxf_r(y), 0.5, 0.5, flat ? {} : { rot: 1 }) : ff_fx('link', 0, pxf_r(x), pxf_r(y)); }
}
ff_Stoker.prototype.draw = function (cam) {
  const r = this.rect, x = r.centerx - cam, f = this.facing, st = this.state, t = this.state_t; if (x < -500 || x > W + 500) return;
  if (!pxf_key(this) || !PX_IMG['foe-fx3.png']) return px_shadow(x, r.bottom, r.w);
  const far = st === 'windup' && !this.close, q = st === 'windup' ? clamp01(t / this.windup_len) : 0, y = r.bottom - 46;
  if (far) pxf_dots(DANGER, x + f * 34, y, x + f * (34 + tune.ff_stk_reach * easeOut(q)), y, 15, (t * 4) % 1, 110 + 145 * q); // the way the hook will go, at its height
  pxf_draw(this, cam, () => {});
  if (st === 'windup') {
    const bx = x - f * 26, by = r.bottom - 36, a = t * (far ? 9 + 8 * q : 5) * f - Math.PI / 2, L = far ? 26 : 16 + 8 * q, hx = far ? bx + Math.cos(a) * L : bx - f * 6, hy = far ? by + Math.sin(a) * L * 0.9 : by - L * 1.2; // far: it whirls; close: hoisted over the shoulder
    ff_chain(bx, by, hx, hy); ff_fx('hook', q > 0.6 ? 1 : 0, hx, hy, 0.4, 0.5, { flip: f < 0 }); if (q > 0.6) glowAdd(hx, hy, 24, [150, 66, 18], 0.8);
    if (!far && q > 0.25) for (let i = 0; i < 4; i++) rect(DANGER, pxf_r(x + f * (22 + i * 16)), r.bottom - 1.5, 9, 3, 0, 0, 90 + 150 * q); // the ground his blow covers
  } else if (this.hook) {
    const [hx, hy] = this.hand(), e = this.hook.x - cam; ff_chain(hx - cam, hy, e - f * 8, this.hook.y, this.hook.back ? 9 : 0); ff_fx('hook', this.hook.back ? 0 : 1, e, this.hook.y, 0.4, 0.5, { flip: f < 0 }); if (!this.hook.back) glowAdd(e, this.hook.y, 26, [150, 66, 18], 0.8);
  } else if (st === 'attack' || (st === 'recover' && t < 0.25)) {
    const k = st === 'attack' ? clamp01(t / 0.12) : 1, a = lerp(-1.9, 0.75, k), L = 34, px = x + f * 20, py = r.bottom - 48, hx = px + Math.cos(a) * L * f, hy = py + Math.sin(a) * L; ff_chain(px, py, hx, hy); ff_fx('hook', 1, hx, hy, 0.4, 0.5, { flip: f < 0 });
    if (st === 'attack') for (let i = 1; i < 6; i++) { const b = a - i * 0.2; if (b > -1.9) rect(i < 3 ? [255, 200, 18] : [233, 82, 0], pxf_r(px + Math.cos(b) * (L + 6) * f), pxf_r(py + Math.sin(b) * (L + 6)), 4.5, 4.5, 0, 0, 230 - i * 34); }
  } else if (this.alive) { const hx = x - f * 12, hy = r.bottom - 34, w = Math.sin((this.pxT || 0) * 4) * 3; ff_chain(hx, hy, hx + w, hy + 18); ff_fx('hook', 0, hx + w, hy + 21, 0.4, 0.3, { flip: f < 0 }); }
};
ff_Bloat.prototype.draw = function (cam) {
  const r = this.rect, x = r.centerx - cam; if (x < -260 || x > W + 260) return; if (!pxf_key(this)) return px_shadow(x, r.bottom, r.w);
  if (this.state === 'windup') { const q = clamp01(this.state_t / this.windup_len); for (let i = 0; i < 3; i++) rect(DANGER, pxf_r(x + this.facing * (18 + i * 16)), r.bottom - 1.5, 9, 3, 0, 0, 80 + 160 * q); }
  pxf_draw(this, cam, () => {});
  if (hh(Math.floor((this.pxT || 0) * 2) + (r.w | 0)) < 0.4) { const u = _artMod((this.pxT || 0) * 2, 1); rect(FF_ROT, pxf_r(x + this.facing * 10), pxf_r(r.bottom - 26 + u * u * 24), 1.5, 3, 0, 0, 220); } // it leaks
};
/** The dead bloat, blowing up: how far it will reach (a red ring that stays) and when (a pale ring that grows into it). */
function ff_drawSwell(s, cam) {
  const x = s.x - cam, y = s.y, rad = tune.ff_blo_radius, cy = y - 30, t = s.t; if (x < -260 || x > W + 260) return;
  if (s.boom < 0) {
    const q = clamp01(t / s.len), key = pxf_key(s.en), n = 44, on_ = q > 0.65 && Math.floor(t * 18) & 1;
    const ring = (rr, col, a, step) => { for (let i = 0; i < n; i += step) { const b = i / n * Math.PI * 2, py = cy + Math.sin(b) * rr; if (py < y + 2) rect(col, pxf_r(x + Math.cos(b) * rr) - 1, pxf_r(py) - 1, 3, 3, 0, 0, a); } };
    ring(rad, DANGER, 150 + 105 * q, 1); ring(20 + (rad - 20) * q, FF_BILE, 200, 2);
    const w = Math.sqrt(Math.max(0, rad * rad - 900)); for (const e of [-1, 1]) rect(DANGER, pxf_r(x + e * w) - 1.5, y - 9, 3, 9, 0, 0, 255); rect(DANGER, pxf_r(x - w), y - 1.5, pxf_r(w * 2), 1.5, 0, 0, 90 + 110 * q); // its span on the ground
    glowAdd(x, cy, 30 + 50 * q, [96, 100, 34], 0.4 + 0.6 * q); px_shadow(x, y, 40 + 16 * q);
    if (key) px_draw(key, 'swell', Math.min(7, Math.floor(q * 8)), x + (q > 0.55 ? (Math.floor(t * 30) & 1 ? 1.5 : -1.5) : 0), y, s.en.facing || 1, { flash: on_ ? 0.45 : 0 });
    return;
  }
  const b = s.boom; glowAdd(x, cy, 150, [130, 134, 50], Math.max(0, 1 - b / 0.4));
  for (const [ox, oy, d] of [[0, 0, 0], [-46, 2, 0.05], [44, 2, 0.07], [-22, -34, 0.09], [26, -30, 0.11]]) { const i = Math.floor((b - d) / 0.065); if (i >= 0 && i < 6) ff_fx('bile', i, x + ox, y + oy + 4, 0.5, 1); }
  for (let i = 0; i < 12; i++) { const a = -Math.PI * (0.06 + 0.88 * i / 11), v = 150 + 130 * hh(i * 7), px = x + Math.cos(a) * v * b, py = cy + Math.sin(a) * v * b + 520 * b * b; if (py < y) ff_fx('scrap', i % 4, px, py, 0.5, 0.5, { rot: Math.floor(b * 14 + i) % 4 }); }
  if (b > 0.12) ff_fx('pool', 0, x, y + 2, 0.5, 1, { alpha: Math.min(1, (0.6 - b) * 4) });
}
on('drawFront', (g, cam) => { if (g.ff_swell) for (const s of g.ff_swell) if (s.room === g.room) ff_drawSwell(s, cam); });
const ff_vigilY = en => en.rect.bottom + pxf_r(Math.sin((en.pxT || 0) * 2.6) * 4);
ff_Vigil.prototype.draw = function (cam) {
  const r = this.rect, x = r.centerx - cam, key = pxf_key(this), st = this.state, t = this.state_t, g = this.g; if (!key || x < -700 || x > W + 700) return;
  const y = ff_vigilY(this), q = st === 'windup' ? clamp01(t / this.windup_len) : 0, cy = r.centery;
  if (g && g.room) px_shadow(x, groundBelow(r.centerx, r.bottom - 4, g.room.solids, g.room.floor_y), r.w, 60);
  if (st === 'windup') { const rad = tune.ff_vig_radius, n = 34; for (let i = 0; i < n; i++) { const a = (i - t * 1.5) / n * Math.PI * 2; rect(i % 3 ? DANGER : [0, 255, 240], pxf_r(x + Math.cos(a) * rad), pxf_r(cy + Math.sin(a) * rad), 3, 3, 0, 0, 110 + 145 * q); } }
  glowAdd(x, r.bottom - 14, 40 + 40 * q, [10, 70, 120], 0.7 + 0.3 * q);
  const [anim, i] = pxf_pose(this, PX_DEF.chars[key]); px_draw(key, anim, i, x + (q > 0.7 && Math.floor(t * 30) & 1 ? 1.5 : 0), y, this.facing, { flash: this.flash > 0 ? 0.85 : 0 });
  if (this.cryT < 0.35) for (let j = 0; j < 40; j++) { const a = j / 40 * Math.PI * 2, rr = tune.ff_vig_radius * easeOut(this.cryT / 0.35) * (j & 1 ? 1 : 0.8); ff_fx('mote', j % 3 ? 1 : 0, pxf_r(x + Math.cos(a) * rr), pxf_r(cy + Math.sin(a) * rr)); }
  _artHpBar(r.move(-cam, 0), this.hp / this.max_hp);
};
on('drawFront', (g, cam) => {                                    // the thread, over everybody: it leads from the foe that will not fall to the one to strike
  for (const v of g.enemies) {
    if (v.kind !== 'vigil' || !v.alive || !v.ward || v.bindT <= 0 || !pxf_key(v)) continue;
    const o = v.ward.rect, k = clamp01(v.bindT / tune.ff_vig_bind), x0 = v.rect.centerx + v.facing * 24 - cam, y0 = ff_vigilY(v) - 40, x1 = lerp(x0, o.centerx - cam, k), y1 = lerp(y0, o.centery, k), n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 11)), tt = g.time, col = v.rm_elite ? [255, 144, 0] : FF_COLD;
    for (let i = 0; i <= n; i++) { const u = i / n, x = lerp(x0, x1, u), y = lerp(y0, y1, u) + Math.sin(u * Math.PI) * 14 + Math.sin(u * 9 - tt * 6) * 3; rect(col, pxf_r(x), pxf_r(y), 3, 3, 0, 0, 210); if ((i + Math.floor(tt * 12)) % 5 === 0) ff_fx('mote', 0, pxf_r(x) + 1, pxf_r(y) + 1); }
    if (v.kept) { const hit = v.ward.ff_wardT !== undefined && tt - v.ward.ff_wardT < 0.25, nn = 22, rx = o.w / 2 + 14, ry = o.h / 2 + 10; for (let i = 0; i < nn; i++) { const a = i / nn * Math.PI * 2 + tt * 0.9, big = hit || i % 4 === 0; rect(hit ? [255, 255, 255] : big ? [0, 255, 240] : col, pxf_r(o.centerx - cam + Math.cos(a) * rx), pxf_r(o.centery + Math.sin(a) * ry), big ? 4.5 : 3, big ? 4.5 : 3, 0, 0, hit ? 255 : 190); } if (hit) ff_fx('ward', Math.floor((tt - v.ward.ff_wardT) * 12), o.centerx - cam, o.centery); }
  }
});
for (const C of Object.values(ff_CLASSES)) C.prototype.draw.__ea2 = true;
const ff_prevGhost = ea2_drawGhost;
ea2_drawGhost = function (gh, cam) {
  const en = gh.en; if (en.kind === 'bloat') return;              // it is still there: ff_drawSwell
  if (en.kind !== 'vigil' || !pxf_key(en)) return ff_prevGhost(gh, cam);
  const n = PX_DEF.chars[pxf_key(en)].anims.death.frames.length, p = clamp01(gh.t / pxf_dieTime(en)); px_draw(pxf_key(en), 'death', Math.min(n - 1, Math.floor(p * n)), en.rect.centerx - cam - gh.dir * 10 * easeOut(clamp01(p * 3)), en.rect.bottom, en.facing || 1, { flash: gh.t < 0.07 ? 1 : 0 });
};
