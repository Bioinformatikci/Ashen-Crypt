// PROTOTYPE - NOT FOR PRODUCTION
// Question: does one more skill per skull (Glass Crown, Millstone, Rotbeak, Ebb, Cat's Cradle) deepen the fight?
// Glass Crown  W  Glass Double  he slips back and leaves his reflection standing; it bursts by itself, or answers a Shatterglass with its own.
// Millstone    R  Runaway Stone a rolling stone that shoves light foes along; it eats all Weight held, and hits Weighted foes harder.
// Rotbeak      R  Carrion Flies a swarm that sits on the most rotten foe: Rot does not fade under it; it moves on when its host dies.
// Ebb          R  Neap Tide     a low wave of sand that runs out and comes back to you, dragging light foes; its hits gather Sand.
// Cat's Cradle R  Reel In       the thread pulls YOU to a foe; a snared one is struck much harder.
// State lives in NB (one run at a time, cleared on every room). Drawing uses the effect sheets of px_vfx.js.
'use strict';
Object.assign(CONFIG, {
  nb_dbl_speed: { value: 620, min: 100, max: 1200, step: 20 },  // Glass Double: px/s of the slip back
  nb_dbl_slip: { value: 0.2, min: 0.05, max: 0.5, step: 0.01 }, // s it lasts; nothing can hit him meanwhile
  nb_dbl_time: { value: 1.1, min: 0.2, max: 4, step: 0.1 },     // s the reflection stands
  nb_dbl_n: { value: 8, min: 3, max: 16, step: 1 },             // shards when it bursts
  nb_dbl_dmg: { value: 12, min: 1, max: 40, step: 1 },          // per shard (before Glass Crown's own doubling)
  nb_dbl_nq: { value: 13, min: 3, max: 24, step: 1 },           // shards when a Shatterglass sets it off
  nb_stone_cd: { value: 8, min: 1, max: 20, step: 0.5 },        // Runaway Stone
  nb_stone_speed: { value: 340, min: 100, max: 800, step: 10 },
  nb_stone_dist: { value: 560, min: 100, max: 1400, step: 20 },
  nb_stone_dmg: { value: 16, min: 0, max: 80, step: 1 },
  nb_stone_per: { value: 9, min: 0, max: 40, step: 1 },         // + per Weight spent
  nb_stone_weighted: { value: 1.4, min: 1, max: 3, step: 0.1 }, // x against a Weighted foe
  nb_stone_wall: { value: 0.5, min: 0, max: 2, step: 0.1 },     // share of the blow dealt again when it breaks on a wall
  nb_stone_wall_r: { value: 64, min: 20, max: 200, step: 4 },
  nb_flies_cd: { value: 9, min: 1, max: 20, step: 0.5 },        // Carrion Flies
  nb_flies_time: { value: 5, min: 1, max: 12, step: 0.5 },
  nb_flies_range: { value: 420, min: 100, max: 900, step: 10 },
  nb_flies_speed: { value: 460, min: 100, max: 1200, step: 20 },
  nb_flies_tick: { value: 0.5, min: 0.1, max: 2, step: 0.05 },
  nb_flies_dmg: { value: 3, min: 0, max: 20, step: 0.5 },       // per sting
  nb_tide_cd: { value: 7, min: 1, max: 20, step: 0.5 },         // Neap Tide
  nb_tide_dist: { value: 250, min: 60, max: 600, step: 10 },
  nb_tide_out: { value: 430, min: 100, max: 1000, step: 10 },   // px/s going out
  nb_tide_back: { value: 500, min: 100, max: 1200, step: 10 },  // px/s coming home
  nb_tide_dmg1: { value: 12, min: 0, max: 60, step: 1 },
  nb_tide_dmg2: { value: 16, min: 0, max: 60, step: 1 },
  nb_tide_slow: { value: 1.2, min: 0, max: 5, step: 0.1 },      // s of Slow from the way out
  nb_reel_cd: { value: 6, min: 1, max: 20, step: 0.5 },         // Reel In
  nb_reel_range: { value: 340, min: 80, max: 700, step: 10 },
  nb_reel_speed: { value: 940, min: 300, max: 1600, step: 20 },
  nb_reel_dmg: { value: 28, min: 0, max: 100, step: 1 },
  nb_reel_snared: { value: 1.7, min: 1, max: 4, step: 0.1 },    // x against a snared foe
  nb_reel_iframes: { value: 0.22, min: 0, max: 0.8, step: 0.02 },
});

(() => {
  const NB = { dbl: null, stones: [], flies: null, tide: null, reel: null, fx: [] };
  const NONE = 1e9, COL = { glass: [150, 230, 240], slate: [120, 130, 170], rot: [150, 200, 90], sand: [226, 196, 150], rose: [230, 120, 150] };
  const reset = () => { NB.dbl = NB.flies = NB.tide = NB.reel = null; NB.stones.length = 0; NB.fx.length = 0; };
  on('runStart', reset); on('roomEnter', reset); on('respawn', reset);
  const fx = (sheet, el, a, b, x, y, dur, flip = 1) => NB.fx.push({ sheet, el, a, b, x, y, dur, flip, t: 0 });
  const amt = n => Math.round(n * CONFIG.v06_vfx.value);
  const drop = (g, x, y) => groundBelow(x, y, g.room.solids, NONE); // NONE: no floor there
  const inSolid = (g, x, y) => g.room.solids.some(s => x > s.left && x < s.right && y > s.top && y < s.bottom);
  /** Feet that can be pushed: nothing that flies, no boss, no elite, nothing another skill is holding. */
  const light = en => en.alive && !en.boss_name && !en.rm_elite && !st_flyer(en) && en.pos && typeof en.pos.x === 'number' && en.vel && en.state !== 'pile';
  /** Slides a light foe dx px along its floor: walls stop it, and it is never pushed over an edge. */
  function slide(g, en, dx) {
    const r = en.rect, lead = dx > 0 ? r.right + dx : r.left + dx;
    if (lead < 4 || lead > g.room.width - 4 || inSolid(g, lead, r.bottom - 8) || inSolid(g, lead, r.top + 6) || drop(g, lead, r.bottom - 2) - r.bottom > 6) return;
    en.pos.x += dx; r.x = Math.round(en.pos.x);
  }
  const deny = (g, p, s, col) => { g.floaters.add(s, p.rect.centerx, p.rect.top - 22, col, 0.7, { size: 15 }); return false; };

  // ---------------------------------------------------------------- the rows
  const add = (key, def) => { const s = TABLES.skulls[key]; if (s) (s.skills || (s.skills = [])).push(def); };
  add('glasscrown', { id: 'glassdouble', name: 'Glass Double', desc: 'Slip back; the reflection left behind bursts, and repeats Shatterglass.', dur: 0.3 }); // slot 2: waits sp_free_cd like every other
  add('millstone', { id: 'runawaystone', name: 'Runaway Stone', desc: 'spends all Weight to roll harder', dur: 0.45, get cd() { return tune.nb_stone_cd; } });
  add('rotbeak', { id: 'carrionflies', name: 'Carrion Flies', desc: 'Rot does not fade under them', dur: 0.4, get cd() { return tune.nb_flies_cd; } });
  add('ebb', { id: 'neaptide', name: 'Neap Tide', desc: 'runs out, returns, gathers Sand', dur: 0.4, get cd() { return tune.nb_tide_cd; } });
  add('cradle', { id: 'reelin', name: 'Reel In', desc: 'pulls you to a foe; best if snared', dur: 0.6, get cd() { return tune.nb_reel_cd; } });
  Object.assign(PXH_SPECIAL, { runawaystone: 'attack1', reelin: 'attack3' }); // the others point with the open hand
  on('canSkill', (v, p, def) => {
    if (!v || !def) return undefined; const g = p.game;
    if (def.id === 'carrionflies' && !host(g, p.rect.centerx, p.rect.centery)) return deny(g, p, 'NO FOE NEAR', COL.rot);
    if (def.id === 'reelin' && !reelTarget(g, p)) return deny(g, p, 'NOTHING TO HOLD', COL.rose);
    return undefined;
  });

  // ---------------------------------------------------------------- Glass Crown: Glass Double
  SKILLS.glassdouble = {
    start(p, g) {
      if (NB.dbl) dblBurst(g, tune.nb_dbl_n);
      NB.dbl = { x: p.rect.centerx, y: p.rect.bottom, f: p.facing, t: 0, m: sp_mult(p) };
      fx('ring', 'glass', 1, 3, p.rect.centerx, p.rect.centery, 0.25); g.sfx('stance');
    },
    update(p, dt, g) {
      if (p.actionT > tune.nb_dbl_slip || p.hurtT > 0) return;
      const d = -p.facing, edge = d > 0 ? p.rect.right + 10 : p.rect.left - 10; p.iframes = Math.max(p.iframes, 0.06);
      p.vel.x = p.onGround && drop(g, edge, p.rect.bottom - 4) - p.rect.bottom > 60 ? 0 : d * tune.nb_dbl_speed; // never slips off an edge
      if (vrand() < CONFIG.v06_vfx.value) g.particles.p.push([p.rect.centerx + vuniform(-8, 8), p.rect.bottom - vuniform(4, 44), p.facing * 60, vuniform(-20, 40), 0.35, 0.35, COL.glass, 2, 300]);
    },
    hitbox() { return null; },
  };
  /** The reflection breaks into shards thrown all round. */
  function dblBurst(g, count) {
    const D = NB.dbl, n = Math.round(count), y = D.y - 30; NB.dbl = null;
    for (let i = 0; i < n; i++) g.projectiles.push(new sp_Shard(D.x, y, (i + 0.5) * Math.PI * 2 / n, tune.nb_dbl_dmg * D.m)); // set between the directions of his own
    fx('burst', 'glass', 1, 6, D.x, D.y + 2, 0.35, D.f); g.particles.spray(D.x, y, -Math.PI / 2, 1.4, 'chip', COL.glass, amt(10), 300, 0.6, 3, 900, D.y);
    g.hitstop = Math.max(g.hitstop, 0.04); g.addShake(4); g.sfx('shatter');
  }
  on('skillUsed', (g, p, id) => { if (id === 'shatter' && NB.dbl) dblBurst(g, tune.nb_dbl_nq); });
  function dblStep(g, dt) { const D = NB.dbl; if (D && (D.t += dt) >= tune.nb_dbl_time) dblBurst(g, tune.nb_dbl_n); }

  // ---------------------------------------------------------------- Millstone: Runaway Stone
  const SR = 24; // radius
  SKILLS.runawaystone = {
    start(p, g) {
      const w = p.resGet('weight', 'millstone'); if (w) p.resAdd('weight', -w, 99, 'millstone');
      p.nbStone = { w, m: sp_mult(p) }; g.sfx('dig');
      if (w) g.floaters.add(`WEIGHT -${w}`, p.rect.centerx, p.rect.top - 30, COL.slate, 0.7, { size: 14 });
    },
    update(p, dt, g) {
      const q = p.nbStone; if (!q || p.actionT < 0.14) return; p.nbStone = null;
      const d = p.facing, r = new R(d > 0 ? p.rect.right : p.rect.left - SR * 2, p.rect.bottom - SR * 2, SR * 2, SR * 2);
      NB.stones.push({ r, pos: { x: r.x, y: r.y }, vel: { x: d * tune.nb_stone_speed, y: 0 }, d, go: 0, w: q.w, m: q.m, hit: new Set(), spin: 0, y0: p.rect.bottom });
      g.addShake(3 + q.w); g.sfx('upheaval'); fx('puff', 'slate', 0, 3, r.centerx, r.bottom, 0.3, -d);
    },
    hitbox() { return null; },
  };
  const stoneDmg = s => (tune.nb_stone_dmg + tune.nb_stone_per * s.w) * s.m;
  function stoneStep(g, dt) {
    for (const s of NB.stones) {
      const r = s.r, v = tune.nb_stone_speed, x0 = r.x; let end = false, wall = false;
      if (inSolid(g, r.centerx, r.centery)) wall = end = true; // made inside a wall
      else {
        s.vel.x = s.d * v; s.vel.y = Math.min(s.vel.y + tune.gravity * dt, 900);
        const vy = s.vel.y, on_ = moveAndCollide(r, s.pos, s.vel, dt, g.room.solids);
        if (on_ && vy > 300) { g.addShake(3); g.sfx('v6_crash'); fx('puff', 'slate', 0, 3, r.centerx, r.bottom, 0.3); }
        s.go += Math.abs(r.x - x0); s.spin += s.d * Math.abs(r.x - x0) / SR;
        if (s.vel.x === 0 || r.left <= 0 || r.right >= g.room.width) wall = end = true;
        if (s.go >= tune.nb_stone_dist || r.top > 620) end = true;
        if (on_ && vrand() < 0.4 * CONFIG.v06_vfx.value) g.particles.p.push([r.centerx - s.d * 14, r.bottom - 3, -s.d * vuniform(20, 90), vuniform(-120, -40), 0.4, 0.4, COL.slate, 2.4, 600]);
      }
      for (const en of g.enemies) {
        if (!en.alive || !en.rect || !r.colliderect(hurtBox(en))) continue;
        if (!s.hit.has(en)) {
          s.hit.add(en); const heavy = st_get(en, 'weighted') > 0;
          g.damageEnemy(en, stoneDmg(s) * (heavy ? tune.nb_stone_weighted : 1), r.centerx - s.d * 30, 'special', { color: COL.slate });
          if (heavy) g.floaters.add('GROUND DOWN', en.rect.centerx, en.rect.top - 28, COL.slate, 0.7, { size: 14 });
        }
        if (!end && light(en)) { en.vel.x = 0; slide(g, en, s.d * v * dt); }
      }
      if (!end) continue;
      s.done = true; const x = r.centerx, y = r.centery;
      if (wall) for (const en of g.enemies) if (en.alive && en.rect && Math.abs(en.rect.centerx - x) < tune.nb_stone_wall_r + en.rect.w / 2 && Math.abs(en.rect.bottom - r.bottom) < 90) g.damageEnemy(en, stoneDmg(s) * tune.nb_stone_wall, x, 'special', { color: COL.slate });
      if (r.top < 560) {
        fx('burst', 'slate', 1, 6, x, r.bottom, 0.4); g.particles.spray(x, y, wall ? (s.d > 0 ? Math.PI : 0) : -Math.PI / 2, 0.9, 'chip', COL.slate, amt(12), 340, 0.6, 3, 900, r.bottom);
        g.addShake(wall ? 6 : 3); g.sfx('v6_crash');
      }
    }
    keepIf(NB.stones, s => !s.done);
  }

  // ---------------------------------------------------------------- Rotbeak: Carrion Flies
  /** The most rotten foe in range of (x, y); the nearest among equals. */
  function host(g, x, y, skip) {
    let best = null, bv = -NONE;
    for (const en of g.enemies) {
      if (!en.alive || !en.rect || en === skip || en.state === 'intro') continue;
      const d = Math.hypot(en.rect.centerx - x, en.rect.centery - y) - en.rect.w / 2; if (d > tune.nb_flies_range) continue;
      const v = st_get(en, 'rot') * 1000 - d; if (v > bv) { bv = v; best = en; }
    }
    return best;
  }
  SKILLS.carrionflies = {
    start(p, g) {
      const x = p.rect.centerx + p.facing * 20, y = p.rect.top + 16;
      NB.flies = { x, y, en: host(g, p.rect.centerx, p.rect.centery), on: false, t: 0, tick: 0, m: sp_mult(p) };
      fx('puff', 'rot', 0, 3, x, y + 8, 0.35, p.facing); g.sfx('v6_rot');
    },
    hitbox() { return null; },
  };
  function fliesStep(g, dt) {
    const F = NB.flies; if (!F) return; F.t += dt;
    if (F.t >= tune.nb_flies_time) { NB.flies = null; return; }
    if (!F.en || !F.en.alive) { F.en = host(g, F.x, F.y); F.on = false; if (!F.en) return; } // hovers until something rots, or its time is up
    const r = F.en.rect, tx = r.centerx, ty = r.top + r.h * 0.35, dx = tx - F.x, dy = ty - F.y, d = Math.hypot(dx, dy) || 1, s = tune.nb_flies_speed * dt;
    if (d > s) { F.x += dx / d * s; F.y += dy / d * s; } else { F.x = tx; F.y = ty; }
    if (d > 26 && !F.on) return;
    if (!F.on) { F.on = true; F.tick = 0; st_apply(g, F.en, 'rot', 1, 'flies'); g.sfx('v6_rot'); }
    const rot = F.en.st && F.en.st.rot; if (rot) rot.t = Math.max(rot.t, tune.st_rot_decay); // nothing dries under them
    F.tick += dt;
    if (F.tick >= tune.nb_flies_tick) { F.tick -= tune.nb_flies_tick; g.damageEnemy(F.en, tune.nb_flies_dmg * F.m, tx, 'status', { color: COL.rot }); } // status: no stagger, never feeds Rot again
  }

  // ---------------------------------------------------------------- Ebb: Neap Tide
  SKILLS.neaptide = {
    start(p, g) {
      const x = p.rect.centerx + p.facing * 22, gy = groundBelow(x, p.rect.bottom - 6, g.room.solids, g.room.floor_y);
      NB.tide = { x, y: gy, d: p.facing, x0: x, back: false, t: 0, m: sp_mult(p), hit: new Set() };
      g.sfx('v6_sand'); g.addShake(2); fx('cloud', 'sand', 2, 5, x, gy, 0.35, p.facing);
    },
    hitbox() { return null; },
  };
  function tideStep(g, p, dt) {
    const T = NB.tide; if (!T) return; T.t += dt;
    if (!T.back) {
      const nx = T.x + T.d * tune.nb_tide_out * dt;
      if (Math.abs(nx - T.x0) >= tune.nb_tide_dist || nx < 10 || nx > g.room.width - 10 || inSolid(g, nx + T.d * 16, T.y - 18)) { T.back = true; T.hit.clear(); g.sfx('v6_rewind'); fx('burst', 'sand', 2, 6, T.x, T.y + 2, 0.35, -T.d); }
      else T.x = nx;
    } else {
      const dx = p.rect.centerx - T.x, s = tune.nb_tide_back * dt;
      if (Math.abs(dx) <= s + 14 || T.t > 3 || inSolid(g, T.x + Math.sign(dx) * 16, T.y - 18)) { fx('cloud', 'sand', 2, 5, T.x, T.y, 0.35, -T.d); g.particles.burst(T.x, T.y - 8, COL.sand, amt(12), 170, 0.45, 2, 500); NB.tide = null; return; }
      T.d = Math.sign(dx); T.x += T.d * s;
    }
    const gy = drop(g, T.x, T.y - 8); if (gy !== NONE && gy - T.y < 40) T.y = gy; // follows small steps, runs flat over a gap
    if (vrand() < 0.7 * CONFIG.v06_vfx.value) g.particles.p.push([T.x + vuniform(-18, 18), T.y - vuniform(4, 34), -T.d * vuniform(20, 80), vuniform(-60, 10), 0.45, 0.45, COL.sand, 2, 260]);
    const box = new R(Math.trunc(T.x - 26), Math.trunc(T.y - 46), 52, 48);
    for (const en of g.enemies) {
      if (!en.alive || !en.rect || !box.colliderect(hurtBox(en))) continue;
      if (!T.hit.has(en)) {
        T.hit.add(en);
        g.damageEnemy(en, (T.back ? tune.nb_tide_dmg2 : tune.nb_tide_dmg1) * T.m, T.x - T.d * 30, 'special', { color: COL.sand });
        if (en.alive && !T.back) st_apply(g, en, 'slow', 1, 'tide', tune.nb_tide_slow);
      }
      if (T.back && light(en) && Math.abs(p.rect.centerx - en.rect.centerx) > 52) { en.vel.x = 0; slide(g, en, T.d * tune.nb_tide_back * dt); }
    }
  }

  // ---------------------------------------------------------------- Cat's Cradle: Reel In
  const landX = (en, side) => en.rect.centerx + side * (en.rect.w / 2 + 20);
  /** The foe the thread would take: ahead before behind, snared before free, then the nearest; only where there is floor to land on. */
  function reelTarget(g, p) {
    let best = null, bv = NONE; const px = p.rect.centerx, py = p.rect.centery;
    for (const en of g.enemies) {
      if (!en.alive || !en.rect || en.state === 'intro') continue;
      const dx = en.rect.centerx - px, dy = en.rect.centery - py, d = Math.hypot(dx, dy) - en.rect.w / 2; if (d > tune.nb_reel_range) continue;
      const lx = landX(en, dx > 0 ? -1 : 1), fy = drop(g, lx, Math.min(p.rect.bottom, en.rect.bottom) - 6); if (fy === NONE || fy - en.rect.bottom > 150 || lx < 20 || lx > g.room.width - 20) continue;
      let clear = true; for (let i = 1; i < 12 && clear; i++) clear = !inSolid(g, px + (lx - px) * i / 12, py + (en.rect.bottom - 26 - py) * i / 12); if (!clear) continue;
      const v = d + (Math.sign(dx) === p.facing ? 0 : 2000) - (st_get(en, 'snare') > 0 ? 1000 : 0); if (v < bv) { bv = v; best = en; }
    }
    return best;
  }
  SKILLS.reelin = {
    start(p, g) {
      const en = reelTarget(g, p); NB.reel = en ? { en, t: 0, done: false, fade: 0.16, sx: p.rect.centerx, m: sp_mult(p) } : null;
      if (en) p.facing = en.rect.centerx >= p.rect.centerx ? 1 : -1;
      g.sfx('v6_thread');
    },
    update(p, dt, g) {
      const L = NB.reel; if (L && L.done) return;
      if (!L || !L.en.alive || p.hurtT > 0 || p.dead) { NB.reel = null; p.actionDur = p.actionT; return; } // a blow taken on the way cuts the thread
      const r = L.en.rect, d = r.centerx >= p.rect.centerx ? 1 : -1, tx = landX(L.en, -d), dx = tx - p.rect.centerx, stuck = L.t > 0.05 && p.vel.x === 0; L.t += dt;
      if (Math.abs(dx) <= 16 || dx * d < 0 || stuck || L.t > 0.5) {
        L.done = true; p.vel.x = 0; p.vel.y = Math.min(p.vel.y, 0); p.facing = d; p.actionDur = p.actionT + 0.16;
        if (Math.abs(dx) > 60 || Math.abs(r.centery - p.rect.centery) > r.h / 2 + 50) return; // stopped short: no blow
        const snared = st_get(L.en, 'snare') > 0; p.iframes = Math.max(p.iframes, tune.nb_reel_iframes);
        g.damageEnemy(L.en, tune.nb_reel_dmg * L.m * (snared ? tune.nb_reel_snared : 1), p.rect.centerx, 'special', { color: COL.rose });
        fx('jab', 'rose', 0, 5, p.rect.centerx + d * 14, p.rect.centery, 0.26, d); if (snared) { fx('spark', 'rose', 2, 6, r.centerx, r.centery, 0.3); g.hitstop = Math.max(g.hitstop, 0.09); }
        g.addShake(snared ? 6 : 4); g.sfx('v6_snap'); return;
      }
      p.facing = d; p.vel.x = d * tune.nb_reel_speed; // the walk's own brake eats a little of it
      p.vel.y = Math.max(-620, Math.min(620, (r.bottom - 10 - p.rect.bottom) / Math.max(0.05, Math.min(0.1, Math.abs(dx) / tune.nb_reel_speed)))) - tune.gravity * dt; // carried just off the floor, so a gap's far lip cannot catch him
      if (vrand() < 0.8 * CONFIG.v06_vfx.value) g.particles.p.push([p.rect.centerx - d * 12, p.rect.centery + vuniform(-16, 16), -d * 60, 0, 0.3, 0.3, COL.rose, 2, 0]);
    },
    hitbox() { return null; },
  };

  // ---------------------------------------------------------------- clock
  on('actionStart', (p, name) => { if (name !== 'special' || p.skillId !== 'runawaystone') p.nbStone = null; });
  on('update', (g, dt) => {
    const p = g.player; if (!p || !g.room) return;
    dblStep(g, dt); stoneStep(g, dt); fliesStep(g, dt); tideStep(g, p, dt);
    if (NB.reel && NB.reel.done && (NB.reel.fade -= dt) <= 0) NB.reel = null;
    for (const f of NB.fx) f.t += dt; keepIf(NB.fx, f => f.t < f.dur);
  });

  // ---------------------------------------------------------------- drawing (sheets and cells of px_vfx.js)
  const P = PV_PRIM, tone = (el, i) => _pvHex(PV_RAMP[el][i]);
  on('drawBack', (g, cam) => {
    if (!pv_ready()) return; _pvFx = cam % PV_U;
    const T = NB.tide;
    if (T) { // a curl of sand: smoke lumps for its body, the crest leaning the way it runs
      const x = T.x - cam, f = Math.floor(T.t * 14);
      for (let i = 3; i >= 1; i--) pv('cloud', 'sand', 2 + (f + i) % 3, x - T.d * i * 17, T.y + 2 + i, i & 1 ? T.d : -T.d, 0.75);
    }
  });
  on('drawFront', (g, cam) => {
    const p = g.player; if (!pv_ready() || !p) return; _pvFx = cam % PV_U;
    const D = NB.dbl;
    if (D) { // his own shape in glass, cracking as its time runs out
      const x = D.x - cam, q = D.t / tune.nb_dbl_time, hot = q > 0.75 && Math.floor(D.t * 18) & 1, key = 'hero_glasscrown';
      if (px_ready(key)) pxh_draw(key, 'idle', 0, x, D.y, D.f, { wash: hot ? [255, 255, 255] : COL.glass, k: 0.72, alpha: 0.9 });
      const C = [[0, -58, 5, -44], [5, -44, -5, -34], [-5, -34, 4, -20], [4, -20, -3, -6], [5, -44, 13, -38], [-5, -34, -13, -26]], n = Math.ceil(q * C.length); // one more crack at a time
      for (let i = 0; i < n; i++) P.line(tone('glass', 4), [x + C[i][0] * D.f, D.y + C[i][1]], [x + C[i][2] * D.f, D.y + C[i][3]], 1.5, 255);
      if (Math.floor(D.t * 10) % 5 < 3) pv('glint', 'glass', Math.floor(D.t * 10) % 5, x + 6, D.y - 52);
    }
    for (const s of NB.stones) { // a millstone on its edge, its furrows turning in eight steps
      const x = s.r.centerx - cam, y = s.r.centery, a = Math.round(s.spin / (Math.PI / 12)) * Math.PI / 12, C = [19, 10, 27];
      P.circle(C, x, y, SR + 1.5, 0, 255); P.circle(tone('slate', 1), x, y, SR - 1.5, 0, 255); P.circle(tone('slate', 2), x - 1.5, y - 1.5, SR - 6, 0, 255);
      for (let i = 0; i < 6; i++) { const b = a + i * Math.PI / 3; P.line(tone('slate', 0), [x + Math.cos(b) * 9, y + Math.sin(b) * 9], [x + Math.cos(b + 0.35) * (SR - 5), y + Math.sin(b + 0.35) * (SR - 5)], 2.6, 255); }
      P.arc(tone('slate', 3), x - SR + 2, y - SR + 2, SR * 2 - 4, SR * 2 - 4, Math.PI * 0.55, Math.PI * 1.05, 1.5, 255); P.circle(C, x, y, 7, 0, 255); P.circle(tone('slate', s.w ? 4 : 3), x, y, 7, 1.5, 255);
      if (s.w) for (let i = 0; i < s.w; i++) pv_bit('slab0', x - s.d * (26 + i * 13), y - 8 + i * 12 - 6 * (Math.floor(g.time * 12 + i) & 1), s.d); // the Weight that went into it
      pv('puff', 'slate', Math.floor(s.go / 14) % 4, x - s.d * 20, s.r.bottom + 1, -s.d);
    }
    const T = NB.tide;
    if (T) { const i = Math.floor(T.t * 14), x = T.x - cam; pv('burst', 'sand', 3 + i % 3, x, T.y + 3, T.d); pv('slash', 'sand', 3 + i % 4, x + T.d * 8, T.y - 24, T.d); if (T.back) for (let j = 0; j < 3; j++) P.line(tone('sand', 3 - j), [x - T.d * (20 + j * 9), T.y - 9 - j * 10], [x - T.d * (44 + j * 12), T.y - 9 - j * 10], 1.5, 255); }
    const F = NB.flies;
    if (F && (tune.nb_flies_time - F.t > 0.6 || Math.floor(F.t * 14) & 1)) { // each fly: a dark body, a pale wing on every other picture
      const x = F.x - cam, y = F.y, w = F.on && F.en ? Math.min(40, F.en.rect.w * 0.6) : 16, k = Math.floor(g.time * 16);
      for (let i = 0; i < 13; i++) {
        const a = g.time * (3 + 3 * hh(i)) * (i & 1 ? 1 : -1) + i * 2.4, fx_ = x + Math.cos(a) * w * (0.4 + 0.8 * hh(i * 3)), fy = y + Math.sin(a * 1.7) * (10 + 16 * hh(i * 7));
        G.fillStyle = '#130a1b'; pv_sq(fx_, fy, 3); G.fillStyle = PV_RAMP.rot[i % 3 ? 2 : 3]; pv_sq(fx_, fy, 1); if ((k + i) & 1) { G.fillStyle = PV_RAMP.rot[4]; pv_sq(fx_ + (i & 1 ? 2.5 : -2.5), fy - 3, 1); }
      }
    }
    const L = NB.reel;
    if (L && L.en.rect) { // the taut thread, with a needle through the foe
      const r = L.en.rect, d = p.facing, x0 = p.rect.centerx + d * 12 - cam, y0 = p.rect.centery - 2, x1 = r.centerx - cam, y1 = r.centery;
      if (!L.done) { P.line(tone('rose', 0), [x0, y0 + 1.5], [x1, y1 + 1.5], 3, 255); P.line(tone('rose', 3), [x0, y0], [x1, y1], 1.5, 255); pv_bit('needle', x1, y1, d); for (let i = 0; i < 4; i++) P.line(tone('rose', 1 + (i & 1)), [x0 - d * (26 + 18 * hh(i)), y0 - 18 + i * 12], [x0 - d * (52 + 36 * hh(i + 5)), y0 - 18 + i * 12], 1.5, 255); }
    }
    for (const f of NB.fx) pv(f.sheet, f.el, pv_f(f.t / f.dur, f.a, f.b), f.x - cam, f.y, f.flip);
  });
})();
