// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-12-07
'use strict';
// Owner A3: Ebb and Cat's Cradle (SKILLS + TABLES.skulls rows). Spec: design/v06/skulls.md §3 (Ebb, Cat's Cradle),
// design/v06/final.md §1–2, contract design/v06/contract.md.
//   Ebb    — Sand (cap 5). A Retrace (rewind 1.5 s along own path), B Stillsand (hourglass that freezes hostile
//            projectiles; v1: no enemy slow), Rite Reprise (replay last N hits, reverse order, 60 %, cap 40).
//   Cradle — Threads (cap 3). A Snare (thread -> root), B Cross-stitch (link 2 foes, 50 % mirrored as 'status'),
//            Rite Curtain Call (lift the nearest normal foe, hurl it through the others).
// Everything below registers only when CONFIG.v06_content.value === 1 (v0.5 golden trace untouched).
// Damage sources: Retrace streak / Curtain path / boss snare 'special'; Reprise 'echo' (a replay: no Ember,
// no stagger, never feeds Sand); mirrored + thrown-self damage 'status' (never re-triggers anything).

Object.assign(CONFIG, {
  v6b_ebb_sand_max: { value: 5, min: 1, max: 10, step: 1 },        // Sand cap
  v6b_ebb_sand_window: { value: 1.2, min: 0.3, max: 3, step: 0.1 }, // a hit within this of the previous one grants +1 Sand
  v6b_ebb_sand_decay: { value: 2.0, min: 0.5, max: 6, step: 0.1 },  // seconds without a hit before Sand resets
  v6b_rt_back: { value: 1.5, min: 0.5, max: 3, step: 0.1 },         // Retrace: seconds rewound
  v6b_rt_min: { value: 0.3, min: 0.05, max: 1, step: 0.05 },        // Retrace: refused with less history than this
  v6b_rt_width: { value: 30, min: 10, max: 80, step: 2 },           // Retrace: sand streak width (px)
  v6b_rt_mult: { value: 1.0, min: 0, max: 3, step: 0.05 },          // Retrace: streak damage x skull dmg
  v6b_rt_iframes: { value: 0.15, min: 0, max: 0.6, step: 0.01 },
  v6b_rt_ember: { value: 25, min: 0, max: 100, step: 1 },
  v6b_rt_cd: { value: 2.0, min: 0, max: 10, step: 0.1 },
  v6b_ss_radius: { value: 110, min: 40, max: 260, step: 5 },        // Stillsand radius
  v6b_ss_time: { value: 3.0, min: 0.5, max: 8, step: 0.1 },
  v6b_ss_ember: { value: 30, min: 0, max: 100, step: 1 },
  v6b_ss_cd: { value: 5.0, min: 0, max: 15, step: 0.1 },
  v6b_rp_sand: { value: 3, min: 1, max: 10, step: 1 },              // Reprise: Sand needed (spends all)
  v6b_rp_gap: { value: 0.08, min: 0.02, max: 0.3, step: 0.01 },     // Reprise: seconds between replayed hits
  v6b_rp_mult: { value: 0.45, min: 0, max: 2, step: 0.05 },
  v6b_rp_cap: { value: 40, min: 1, max: 200, step: 1 },
  v6b_rp_retarget: { value: 150, min: 0, max: 400, step: 10 },
  v6b_rp_cd: { value: 1.0, min: 0, max: 10, step: 0.1 },
  v6b_cc_threads_max: { value: 3, min: 1, max: 9, step: 1 },        // Threads cap
  v6b_cc_boss_hits: { value: 10, min: 1, max: 50, step: 1 },        // boss hits per Thread
  v6b_sn_speed: { value: 600, min: 200, max: 1500, step: 20 },      // Snare thread speed
  v6b_sn_range: { value: 380, min: 100, max: 900, step: 10 },
  v6b_sn_root: { value: 1.4, min: 0.2, max: 5, step: 0.1 },         // root time, normal foes
  v6b_sn_root_elite: { value: 0.8, min: 0.1, max: 5, step: 0.1 },
  v6b_sn_boss_dmg: { value: 15, min: 0, max: 100, step: 1 },
  v6b_sn_ember: { value: 25, min: 0, max: 100, step: 1 },
  v6b_sn_cd: { value: 2.5, min: 0, max: 10, step: 0.1 },
  v6b_xs_range: { value: 260, min: 60, max: 600, step: 10 },        // Cross-stitch search radius
  v6b_xs_time: { value: 5.0, min: 0.5, max: 15, step: 0.1 },
  v6b_xs_share: { value: 0.5, min: 0, max: 1, step: 0.05 },
  v6b_xs_ember: { value: 20, min: 0, max: 100, step: 1 },
  v6b_xs_cd: { value: 3.0, min: 0, max: 10, step: 0.1 },
  v6b_cc_threads: { value: 3, min: 1, max: 9, step: 1 },            // Curtain Call: Threads needed
  v6b_cc_range: { value: 260, min: 60, max: 600, step: 10 },        // Curtain Call: target search radius
  v6b_cc_lift: { value: 0.5, min: 0.1, max: 2, step: 0.05 },
  v6b_cc_speed: { value: 800, min: 200, max: 2000, step: 20 },
  v6b_cc_travel: { value: 560, min: 100, max: 1500, step: 20 },     // max throw distance (stops early on a wall)
  v6b_cc_frac: { value: 0.5, min: 0, max: 2, step: 0.05 },          // impact = frac x thrown foe's max HP ...
  v6b_cc_min: { value: 20, min: 0, max: 200, step: 1 },             // ... clamped to [min, max]
  v6b_cc_max: { value: 70, min: 0, max: 400, step: 1 },
  v6b_cc_boss: { value: 50, min: 0, max: 400, step: 1 },            // flat damage when the nearest target is a boss
  v6b_xs_lone: { value: 1.6, min: 0, max: 5, step: 0.1 },             // Cross-stitch with one foe near: skull damage x this, and it is pinned
  v6b_cc_cd: { value: 2.0, min: 0, max: 10, step: 0.1 },
});

if (CONFIG.v06_content.value === 1) (() => {
  const EBB_COL = [200, 160, 220], SAND = [226, 196, 150], SAND_DK = [150, 112, 150];
  const ROSE = [230, 120, 150], ROSE_LT = [255, 190, 205];
  const pmult = p => p.dmgMult * (p.actionResonant ? tune.resonance_mult : 1);
  const wearing = (g, key) => !!(g && g.skulls && g.skulls[g.skullIdx] === key);
  const vfx = () => (CONFIG.v06_vfx ? CONFIG.v06_vfx.value : 1);
  const spark = (g, x, y, vx, vy, life, col, size, grav) => g.particles.p.push([x, y, vx, vy, life, life, col, size, grav]);
  const PLAYER_SRC = { melee: 1, special: 1, projectile: 1, parry: 1 }; // hits that count for Sand / Threads

  // ------------------------------------------------------------------ skull rows
  Object.assign(TABLES.skulls, {
    ebb: {
      name: 'Ebb', desc: 'Walks back through his own footsteps.', color: EBB_COL,
      dmg: 16, atk_time: 0.26, active: [0.06, 0.15], reach: [44, 30], speed: 320, jumps: 1,
      special: 'retrace', sp_name: 'Retrace', sp_dur: 0.2,
      get sp_cost() { return tune.v6b_rt_ember; }, get ember() { return tune.v6b_rt_ember; }, get sp_cd() { return tune.v6b_rt_cd; },
      skills: [
        { id: 'stillsand', name: 'Stillsand', res: null, cost: 0, dur: 0.3, get cd() { return tune.v6b_ss_cd; }, get ember() { return tune.v6b_ss_ember; } },
        { id: 'reprise', name: 'Reprise', res: 'sand', dur: 0.3, get cost() { return tune.v6b_rp_sand; }, get cd() { return tune.v6b_rp_cd; } },
      ],
      passive: { key: 'sand', name: 'Sand', get max() { return tune.v6b_ebb_sand_max; }, color: SAND },
    },
    cradle: {
      name: "Cat's Cradle", desc: 'Every foe hangs from a thread you tied.', color: ROSE,
      dmg: 14, atk_time: 0.30, active: [0.08, 0.18], reach: [70, 18], speed: 300, jumps: 1,
      special: 'snare', sp_name: 'Snare', sp_dur: 0.22,
      get sp_cost() { return tune.v6b_sn_ember; }, get ember() { return tune.v6b_sn_ember; }, get sp_cd() { return tune.v6b_sn_cd; },
      skills: [
        { id: 'crossstitch', name: 'Cross-stitch', res: null, cost: 0, dur: 0.3, get cd() { return tune.v6b_xs_cd; }, get ember() { return tune.v6b_xs_ember; } },
        { id: 'curtaincall', name: 'Curtain Call', res: 'threads', dur: 0.5, get cost() { return tune.v6b_cc_threads; }, get cd() { return tune.v6b_cc_cd; } },
      ],
      passive: { key: 'threads', name: 'Threads', get max() { return tune.v6b_cc_threads_max; }, color: ROSE },
    },
  });
  on('skullAvailable', (v, k) => (k === 'ebb' || k === 'cradle') ? (v && (typeof v06Unlocked !== 'function' || v06Unlocked(k))) : undefined);

  // ------------------------------------------------------------------ module state (one run at a time)
  const S = {
    clock: 0,
    // Ebb: private position ring buffer [x, y, t] (independent of g.recorder)
    hist: new Float64Array(3 * 360), head: 0, count: 0,
    lastHit: -99, hits: [], hitN: 0, hitHead: 0, // hit records ring (max 8)
    ribbon: new Float32Array(64), ribbonN: 0, ribbonT: 0, ghostX: 0, ghostY: 0, ghostF: 1,
    zone: null, frozen: [],
    replay: null, replaying: false, sils: [],
    // Cradle
    roots: new Map(), link: null, cc: null, bossHits: 0, thread: null,
  };
  for (let i = 0; i < 8; i++) S.hits.push({ en: null, dmg: 0, x: 0, y: 0, f: 1 });
  for (let i = 0; i < 8; i++) S.sils.push({ x: 0, y: 0, f: 1, t: 0 });

  function resetRoom() {
    S.count = 0; S.head = 0; S.ribbonT = 0; S.zone = null; S.frozen.length = 0;
    S.replay = null; S.replaying = false; S.hitN = 0; S.lastHit = -99;
    for (const s of S.sils) s.t = 0;
    for (const h of S.hits) h.en = null;
    S.roots.clear(); S.link = null; S.cc = null; S.thread = null;
  }
  on('runStart', () => { resetRoom(); S.bossHits = 0; });
  on('roomEnter', () => resetRoom());

  // ------------------------------------------------------------------ Ebb: history
  function histPush(x, y) {
    const i = S.head * 3; S.hist[i] = x; S.hist[i + 1] = y; S.hist[i + 2] = S.clock;
    S.head = (S.head + 1) % 360; if (S.count < 360) S.count++;
  }
  /** Index (0 = newest) of sample k back from the head. */
  const histAt = k => ((S.head - 1 - k) % 360 + 360) % 360 * 3;
  function histSpan() { return S.count ? S.clock - S.hist[histAt(S.count - 1) + 2] : 0; }

  // ------------------------------------------------------------------ Ebb: Retrace (A)
  on('canSpecial', (v, p, s) => {
    if (p._skillTry || !s || s.key !== 'ebb' || v === false) return undefined;
    if (histSpan() >= tune.v6b_rt_min) return undefined;
    const g = p.game; if (g) { g.sfx('deny'); g.floaters.add('NO TRAIL', p.rect.centerx, p.rect.top - 22, EBB_COL, 0.7, { size: 15 }); }
    return false;
  });
  SKILLS.retrace = {
    start(p, g) {
      const back = tune.v6b_rt_back, now = S.clock;
      let k = 0; // walk back to the first sample at least `back` old (or the oldest)
      while (k < S.count - 1 && now - S.hist[histAt(k) + 2] < back) k++;
      const ti = histAt(k), tx = S.hist[ti], ty = S.hist[ti + 1];
      const half = tune.v6b_rt_width / 2, dmg = Math.round(SK('ebb').dmg * tune.v6b_rt_mult * pmult(p));
      // ribbon: up to 32 points from now back to the target
      const n = Math.min(32, k + 1); S.ribbonN = n;
      for (let j = 0; j < n; j++) { const hi = histAt(Math.round(j * k / Math.max(1, n - 1))); S.ribbon[j * 2] = S.hist[hi] + 14; S.ribbon[j * 2 + 1] = S.hist[hi + 1] + 26; }
      S.ribbonT = 0.5; S.ghostX = p.rect.x; S.ghostY = p.rect.y; S.ghostF = p.facing;
      // the sand streak hits each enemy once along the path
      for (const en of g.enemies) {
        if (!en.alive) continue; const r = en.rect;
        for (let j = 0; j <= k; j++) {
          const hi = histAt(j), cx = S.hist[hi] + 14, cy = S.hist[hi + 1] + 26;
          if (cx >= r.left - half && cx <= r.right + half && cy >= r.top - half && cy <= r.bottom + half) {
            g.damageEnemy(en, dmg, cx, 'special', { color: SAND }); break;
          }
        }
      }
      // move: position only, never HP
      p.pos.x = tx; p.pos.y = ty; p.rect.x = Math.round(tx); p.rect.y = Math.round(ty); p.vel.x = 0; p.vel.y = 0;
      p.iframes = Math.max(p.iframes, tune.v6b_rt_iframes);
      S.count = Math.max(0, S.count - k); S.head = ((S.head - k) % 360 + 360) % 360; // the undone future is gone
      const np = Math.round(24 * vfx());
      for (let j = 0; j < np; j++) {
        const q = Math.floor(vrand() * n);
        spark(g, S.ribbon[q * 2] + vuniform(-6, 6), S.ribbon[q * 2 + 1] + vuniform(-10, 10), vuniform(-40, 40), vuniform(-60, 10), vuniform(0.3, 0.6), vrand() < 0.5 ? SAND : EBB_COL, 2.2, 120);
      }
      g.addShake(2); g.sfx('v6_rewind');
    },
    hitbox() { return null; },
  };

  // ------------------------------------------------------------------ Ebb: Stillsand (B)
  const canFreeze = pr => pr && pr.alive && !pr.friendly && !pr.harmless && !pr.v6bFz && pr.pos && pr.vel
    && typeof pr.dmg === 'number' && pr.dmg > 0 && typeof pr.update === 'function';
  function frozenUpdate(dt, solids, player, world) {
    if (this.v6bFz === 1) return;
    if (this.v6bFz === 2) {
      this.v6bFallT += dt; this.vel.y += 900 * dt; this.pos.x += this.vel.x * dt; this.pos.y += this.vel.y * dt;
      if (this.v6bFallT > 1.2 || (world && world.room && this.pos.y > world.room.floor_y)) this.alive = false;
      return;
    }
    return this.v6bOrig.call(this, dt, solids, player, world);
  }
  function freeze(g, pr) {
    if (!pr.v6bOrig) { pr.v6bOrig = pr.update; pr.update = frozenUpdate; }
    pr.v6bFz = 1; pr.harmless = true; S.frozen.push(pr);
    spark(g, pr.pos.x, pr.pos.y, 0, -20, 0.35, SAND, 3, 0);
  }
  SKILLS.stillsand = {
    start(p, g) {
      S.zone = { x: p.rect.centerx, y: p.rect.centery, t: 0 }; S.frozen.length = 0;
      g.sfx('v6_sand'); g.addShake(1.5);
      const np = Math.round(20 * vfx());
      for (let j = 0; j < np; j++) { const a = j / Math.max(1, np) * Math.PI * 2; spark(g, S.zone.x + Math.cos(a) * 20, S.zone.y + Math.sin(a) * 20, Math.cos(a) * 160, Math.sin(a) * 160, 0.5, SAND, 2.4, 0); }
    },
    hitbox() { return null; },
  };
  function zoneUpdate(g, dt) {
    const z = S.zone; if (!z) return;
    z.t += dt;
    const r2 = tune.v6b_ss_radius * tune.v6b_ss_radius;
    if (z.t < tune.v6b_ss_time) {
      for (const pr of g.projectiles) if (canFreeze(pr)) { const dx = pr.pos.x - z.x, dy = pr.pos.y - z.y; if (dx * dx + dy * dy <= r2) freeze(g, pr); }
      if (vrand() < 0.5 * vfx()) { const a = vrand() * Math.PI * 2, d = vrand() * tune.v6b_ss_radius; spark(g, z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, 0, 30, 0.6, SAND, 1.8, 40); }
    } else {
      for (const pr of S.frozen) if (pr.alive) { pr.v6bFz = 2; pr.v6bFallT = 0; pr.vel.x *= 0.05; pr.vel.y = -40; }
      S.frozen.length = 0; S.zone = null; g.sfx('v6_sand');
    }
  }

  // ------------------------------------------------------------------ Ebb: Sand + hit records
  function recordHit(g, en, out) {
    const h = S.hits[S.hitHead]; h.en = en; h.dmg = out; h.x = en.rect.centerx; h.y = en.rect.centery; h.f = g.player ? g.player.facing : 1;
    S.hitHead = (S.hitHead + 1) % 8; if (S.hitN < 8) S.hitN++;
  }
  on('playerHurt', p => { if (p && p.skRes && p.skRes.ebb) p.resAdd('sand', -99, 99, 'ebb'); });

  // ------------------------------------------------------------------ Ebb: Reprise (Rite)
  let repriseN = 0;
  /** Says why a skill does not start: it never just stays silent. */
  const refuse = (g, p, why, col) => { if (g && p.skillCd.length) g.floaters.add(why, p.rect.centerx, p.rect.top - 22, col, 0.7, { size: 15 }); return false; };
  on('canSkill', (v, p, def) => {
    if (!def || v === false) return undefined;
    const g = p.game;
    if (def.id === 'reprise') { repriseN = Math.max(1, p.resGet('sand', 'ebb')); return S.hitN > 0 ? undefined : refuse(g, p, 'NO BLOW TO REPEAT', EBB_COL); }
    if (def.id === 'crossstitch') return pickPair(g, p) || pickNear(g, p) ? undefined : refuse(g, p, 'NO FOE NEAR', ROSE);
    if (def.id === 'curtaincall') return pickThrow(g, p) ? undefined : refuse(g, p, 'NO FOE NEAR', ROSE);
    return undefined;
  });
  SKILLS.reprise = {
    start(p, g) {
      const n = Math.min(repriseN, S.hitN, tune.v6b_ebb_sand_max);
      p.resAdd('sand', -99, 99, 'ebb');
      S.replay = { n, i: 0, t: 0, mult: tune.v6b_rp_mult };
      p.actionDur = Math.max(p.actionDur, n * tune.v6b_rp_gap + 0.12);
      g.sfx('v6_rewind');
    },
    hitbox() { return null; },
  };
  function replayUpdate(g, dt) {
    const R_ = S.replay; if (!R_) return;
    R_.t -= dt;
    while (R_ && R_.t <= 0 && R_.i < R_.n) {
      R_.t += tune.v6b_rp_gap;
      const h = S.hits[((S.hitHead - 1 - R_.i) % 8 + 8) % 8]; R_.i++; // newest first = reverse order
      let en = h.en && h.en.alive ? h.en : null;
      if (!en) { // retarget: nearest alive within range of where the hit landed
        let best = tune.v6b_rp_retarget * tune.v6b_rp_retarget;
        for (const e of g.enemies) { if (!e.alive) continue; const dx = e.rect.centerx - h.x, dy = e.rect.centery - h.y, d = dx * dx + dy * dy; if (d <= best) { best = d; en = e; } }
      }
      const s = S.sils[(R_.i - 1) % 8]; s.x = en ? en.rect.centerx : h.x; s.y = en ? en.rect.centery : h.y; s.f = h.f; s.t = 0.35;
      if (en) {
        S.replaying = true;
        g.damageEnemy(en, Math.min(tune.v6b_rp_cap, h.dmg * R_.mult), en.rect.centerx - h.f * 20, 'echo', { color: SAND });
        S.replaying = false;
      }
      g.sfx('v6_sand');
    }
    if (R_.i >= R_.n) S.replay = null;
  }

  // ------------------------------------------------------------------ Cradle: Snare (A)
  class v6b_Thread {
    constructor(p) {
      this.p = p; this.dir = p.facing; this.x0 = p.rect.centerx + p.facing * 12; this.y = p.rect.y + 32; // low enough for short foes (bonehounds)
      this.pos = { x: this.x0, y: this.y }; this.vel = { x: 0, y: 0 }; // pos/vel present but friendly: never frozen
      this.alive = true; this.friendly = true; this.done = false; this.fade = 0; this.dmg = 0;
    }
    get rect() { return new R(Math.trunc(Math.min(this.pos.x, this.pos.x - this.dir * 10)), Math.trunc(this.y - 5), 10, 10); }
    update(dt, solids, player, world) {
      if (this.done) { this.fade -= dt; if (this.fade <= 0) this.alive = false; return; }
      this.pos.x += this.dir * tune.v6b_sn_speed * dt;
      const tip = this.pos.x;
      for (const en of world.enemies) {
        const r = en.rect;
        if (en.alive && tip >= r.left && tip <= r.right && this.y + 10 >= r.top && this.y - 10 <= r.bottom) { snareHit(world, en, this.p); this.end(world); return; }
      }
      for (const s of solids) if (tip >= s.x && tip <= s.x + s.w && this.y >= s.y && this.y <= s.y + s.h) { this.end(world); return; }
      if (Math.abs(tip - this.x0) >= tune.v6b_sn_range || tip < 0 || (world.room && tip > world.room.width)) this.end(world);
    }
    end(world) { this.done = true; this.fade = 0.18; spark(world, this.pos.x, this.y, 0, -30, 0.3, ROSE_LT, 2.5, 0); }
    draw(cam) {
      const a = this.done ? 255 * Math.max(0, this.fade / 0.18) : 255, hx = this.p.rect.centerx + this.dir * 10 - cam, hy = this.p.rect.y + 30;
      // v0.7 look: the thread ripples while it flies and goes taut on contact; a silver needle leads it
      const tx = this.pos.x - cam, ty = this.y, amp = this.done ? 0 : 3, ph = this.pos.x * 0.12;
      const pts = []; for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push([lerp(hx, tx, u), lerp(hy, ty, u) + Math.sin(ph - u * 9) * amp * Math.sin(u * Math.PI)]); }
      lines(ROSE, false, pts, 2, a); lines(ROSE_LT, false, pts.map(q => [q[0], q[1] - 1]), 1, a * 0.7);
      const d = this.dir;
      poly([26, 15, 18], [[tx + d * 9, ty], [tx - d * 5, ty - 2.6], [tx - d * 5, ty + 2.6]], 0, a);
      poly([210, 214, 226], [[tx + d * 8, ty], [tx - d * 4, ty - 1.6], [tx - d * 4, ty + 1.6]], 0, a);
      circle([26, 15, 18], tx - d * 2.5, ty, 0.8, 0, a);
    }
  }
  function snareHit(g, en, p) {
    g.sfx('v6_thread');
    if (en.boss_name) { g.damageEnemy(en, tune.v6b_sn_boss_dmg * pmult(p), p.rect.centerx, 'special', { color: ROSE }); return; }
    const dur = en.rm_elite ? tune.v6b_sn_root_elite : tune.v6b_sn_root;
    if (typeof STATUS !== 'undefined' && STATUS.snare && typeof st_apply === 'function') {
      if (st_apply(g, en, 'snare', 1, 'cradle') > 0 && en.st && en.st.snare) en.st.snare.t = dur;
    }
    // own pin as well (works whether or not A1's snare roots): x is held, the enemy still attacks
    S.roots.set(en, { x: en.pos ? en.pos.x : en.rect.x, t: dur, total: dur });
    g.floaters.add('SNARED', en.rect.centerx, en.rect.top - 26, ROSE, 0.7, { size: 14 });
  }
  SKILLS.snare = {
    start(p, g) { g.projectiles.push(new v6b_Thread(p)); g.sfx('v6_thread'); },
    hitbox() { return null; },
  };
  function rootsUpdate(g, dt) {
    if (!S.roots.size) return;
    for (const [en, r] of S.roots) {
      r.t -= dt;
      if (!en.alive || r.t <= 0) { S.roots.delete(en); continue; }
      if (en.pos) en.pos.x = r.x;
      en.rect.x = Math.round(r.x); if (en.vel) en.vel.x = 0;
    }
  }

  // ------------------------------------------------------------------ Cradle: Cross-stitch (B)
  function pickPair(g, p) {
    const R2 = tune.v6b_xs_range * tune.v6b_xs_range, cx = p.rect.centerx, cy = p.rect.centery;
    let a = null, da = Infinity, b = null, db = Infinity;
    for (const e of g.enemies) {
      if (!e.alive) continue; const dx = e.rect.centerx - cx, dy = e.rect.centery - cy, d = dx * dx + dy * dy;
      if (d > R2) continue;
      if (d < da) { b = a; db = da; a = e; da = d; } else if (d < db) { b = e; db = d; }
    }
    return a && b ? [a, b] : null;
  }
  /** The nearest foe in stitching range, or null. */
  function pickNear(g, p) {
    let best = null, bd = tune.v6b_xs_range;
    for (const e of g.enemies) { if (!e.alive) continue; const d = Math.hypot(e.rect.centerx - p.rect.centerx, e.rect.centery - p.rect.centery); if (d < bd) { bd = d; best = e; } }
    return best;
  }
  SKILLS.crossstitch = {
    start(p, g) {
      const pr = pickPair(g, p);
      if (!pr) { // one foe alone: the needle goes through it and into the floor
        const en = pickNear(g, p); if (!en) return;
        g.damageEnemy(en, SK('cradle').dmg * tune.v6b_xs_lone * pmult(p), p.rect.centerx, 'special', { color: ROSE });
        if (en.alive && !en.boss_name) snareHit(g, en, p); else g.sfx('v6_thread');
        return;
      }
      S.link = { a: pr[0], b: pr[1], t: tune.v6b_xs_time };
      g.sfx('v6_thread');
      for (const e of pr) g.floaters.add('STITCHED', e.rect.centerx, e.rect.top - 26, ROSE, 0.7, { size: 14 });
    },
    hitbox() { return null; },
  };

  // ------------------------------------------------------------------ Cradle: Curtain Call (Rite)
  function pickThrow(g, p) {
    const R2 = tune.v6b_cc_range * tune.v6b_cc_range, cx = p.rect.centerx, cy = p.rect.centery;
    let best = null, bd = Infinity, boss = null, bb = Infinity;
    for (const e of g.enemies) {
      if (!e.alive) continue; const dx = e.rect.centerx - cx, dy = e.rect.centery - cy, d = dx * dx + dy * dy;
      if (d > R2) continue;
      if (e.boss_name) { if (d < bb) { bb = d; boss = e; } } else if (!e.rm_elite && d < bd) { bd = d; best = e; }
    }
    return best || boss;
  }
  function heldUpdate(dt, solids, player, world) { if (S.cc && S.cc.en === this) return; return this.v6bOrigU.call(this, dt, solids, player, world); }
  SKILLS.curtaincall = {
    start(p, g) {
      const en = pickThrow(g, p); if (!en) return;
      g.sfx('v6_snap');
      if (en.boss_name) { g.damageEnemy(en, tune.v6b_cc_boss * pmult(p) * (p.skillWeak ? tune.skill_weak : 1), p.rect.centerx, 'special', { color: ROSE }); S.cc = { en: null, boss: en, phase: 'flash', t: 0.4 }; return; }
      if (!en.v6bOrigU) { en.v6bOrigU = en.update; en.update = heldUpdate; }
      S.roots.delete(en);
      const dmg = Math.round(Math.max(tune.v6b_cc_min, Math.min(tune.v6b_cc_max, en.max_hp * tune.v6b_cc_frac)) * p.dmgMult * (p.skillWeak ? tune.skill_weak : 1));
      S.cc = { en, phase: 'lift', t: 0, dir: p.facing, y0: en.pos ? en.pos.y : en.rect.y, x: en.pos ? en.pos.x : en.rect.x, travel: 0, dmg, hit: new Set([en]) };
      if (en.vel) { en.vel.x = 0; en.vel.y = 0; }
    },
    hitbox() { return null; },
  };
  function setEnPos(en, x, y) { if (en.pos) { en.pos.x = x; en.pos.y = y; } en.rect.x = Math.round(x); en.rect.y = Math.round(y); }
  function ccUpdate(g, dt) {
    const c = S.cc; if (!c) return;
    if (!c.en) { c.t -= dt; if (c.t <= 0) S.cc = null; return; }
    const en = c.en;
    if (!en.alive) { S.cc = null; return; }
    c.t += dt;
    if (c.phase === 'lift') {
      const k = Math.min(1, c.t / tune.v6b_cc_lift);
      setEnPos(en, c.x, c.y0 - 46 * easeOut(k));
      if (k >= 1) { c.phase = 'throw'; c.t = 0; g.sfx('v6_snap'); g.addShake(3); }
      return;
    }
    // throw
    const step = tune.v6b_cc_speed * dt; c.x += c.dir * step; c.travel += step;
    setEnPos(en, c.x, c.y0 - 30);
    const r = en.rect;
    for (const o of g.enemies) {
      if (!o.alive || c.hit.has(o) || !r.colliderect(hurtBox(o))) continue;
      c.hit.add(o); g.damageEnemy(o, c.dmg, r.centerx - c.dir * 10, 'special', { color: ROSE });
    }
    if (vrand() < 0.7 * vfx()) spark(g, r.centerx - c.dir * 10, r.centery + vuniform(-8, 8), -c.dir * 80, vuniform(-30, 30), 0.35, ROSE_LT, 2, 0);
    let stop = c.travel >= tune.v6b_cc_travel || c.x < 0 || (g.room && c.x + r.w > g.room.width);
    if (!stop) for (const s of g.room.solids) if (r.colliderect(s)) { stop = true; break; }
    if (stop) {
      c.x -= c.dir * step; setEnPos(en, Math.max(0, c.x), c.y0 - 30);
      S.cc = null; // releases the hold before the self-hit so the enemy reacts normally afterwards
      g.particles.burst(r.centerx, r.centery, ROSE, Math.round(16 * vfx()), 240, 0.45, 3);
      g.damageEnemy(en, c.dmg, r.centerx + c.dir * 10, 'status', { color: ROSE });
      g.addShake(4); g.sfx('v6_snap');
    }
  }
  on('enemyDamageIn', (dmg, g, en) => (S.cc && S.cc.en === en ? 0 : undefined)); // lifted / thrown foe is untouchable

  // ------------------------------------------------------------------ hit bookkeeping (Sand, Threads, mirror)
  on('enemyHit', (g, en, out, died, src) => {
    if (!g || !g.player) return;
    const p = g.player;
    if (PLAYER_SRC[src] && !S.replaying && wearing(g, 'ebb')) {
      if (S.clock - S.lastHit <= tune.v6b_ebb_sand_window) p.resAdd('sand', 1, tune.v6b_ebb_sand_max, 'ebb');
      S.lastHit = S.clock;
      if (out > 0) recordHit(g, en, out);
    }
    if (wearing(g, 'cradle')) {
      if (died) p.resAdd('threads', 1, tune.v6b_cc_threads_max, 'cradle');
      else if (en.boss_name && PLAYER_SRC[src] && ++S.bossHits >= tune.v6b_cc_boss_hits) { S.bossHits = 0; p.resAdd('threads', 1, tune.v6b_cc_threads_max, 'cradle'); }
    }
    const L = S.link;
    if (L && src !== 'status' && out > 0 && (en === L.a || en === L.b)) {
      const o = en === L.a ? L.b : L.a;
      if (o && o.alive) g.damageEnemy(o, out * tune.v6b_xs_share, en.rect.centerx, 'status', { color: ROSE });
    }
  });

  // ------------------------------------------------------------------ per-step
  on('update', (g, dt) => {
    if (!g.player || g.mode !== 'play') return;
    S.clock += dt;
    const p = g.player;
    if (g.skulls.indexOf('ebb') >= 0 && !p.dead) histPush(p.rect.x, p.rect.bottom - 52);
    if (p.skRes.ebb && p.skRes.ebb.sand && S.clock - S.lastHit > tune.v6b_ebb_sand_decay) p.resAdd('sand', -99, 99, 'ebb');
    if (S.ribbonT > 0) S.ribbonT -= dt;
    for (const s of S.sils) if (s.t > 0) s.t -= dt;
    zoneUpdate(g, dt); replayUpdate(g, dt); rootsUpdate(g, dt); ccUpdate(g, dt);
    const L = S.link;
    if (L) { L.t -= dt; if (L.t <= 0 || !L.a.alive || !L.b.alive) { S.link = null; g.sfx('v6_snap'); } }
  });

  // ------------------------------------------------------------------ drawing (world space)
  // v0.7 look pass (drawing only): every effect reads S, never writes it; noise is hh()/time, never rng()/vrand().
  /** A sand silhouette of Ebb (stateless pose), for Retrace footsteps and Reprise echoes. */
  function sandGhost(x, by, f, a, attack) {
    if (typeof an_pose !== 'function' || typeof an_figure !== 'function') { ellipse(EBB_COL, x - 12, by - 46, 24, 46, 0, a); return; }
    try {
      const sk = { special: 'retrace', active: [0.06, 0.15] };
      const pose = an_pose(attack ? 'attack' : null, attack ? 0.1 : 0, attack ? 0.26 : 0, sk, null, 'ebb');
      G.save(); G.translate(x, by); G.scale(f, 1);
      an_figure(pose, 'ebb', SAND, 'retrace', [44, 30], null, SAND, a, { noWeapon: true });
      G.restore();
    } catch (e) { /* a broken pose draws nothing */ }
  }
  function drawHourglass(x, y, k, a, sc = 1) {
    const w = 14 * sc, h = 20 * sc;
    for (const yy of [y - h - 3 * sc, y + h]) { rect([26, 15, 18], x - w - 3 * sc, yy - 1, (w + 3 * sc) * 2, 5 * sc, 0, 2, a); rect([176, 140, 84], x - w - 2 * sc, yy, (w + 2 * sc) * 2, 3 * sc, 0, 2, a); }
    for (const s of [-1, 1]) line([150, 112, 70], [x + s * (w + 1), y - h], [x + s * (w + 1), y + h], 2 * sc, a);
    poly([200, 190, 230], [[x - w, y - h], [x + w, y - h], [x, y], [x + w, y + h], [x - w, y + h], [x, y]], 0, a * 0.35);
    poly(SAND_DK, [[x - w, y - h], [x + w, y - h], [x, y], [x + w, y + h], [x - w, y + h], [x, y]], 2, a);
    const top = (1 - k) * h, bot = k * h; // sand drains from top to bottom
    if (top > 1) poly(SAND, [[x - w * top / h, y - top], [x + w * top / h, y - top], [x, y]], 0, a * 0.9);
    if (bot > 1) poly(SAND, [[x - w, y + h], [x + w, y + h], [x + w * (1 - bot / h), y + h - bot], [x - w * (1 - bot / h), y + h - bot]], 0, a * 0.9);
    line(SAND, [x, y], [x, y + h - bot], 1, a);
  }
  on('drawBack', (g, cam) => {
    const z = S.zone;
    if (z) { // Stillsand: a dome of suspended sand, an hourglass sigil on the floor, the hourglass draining at its heart
      const T = tune.v6b_ss_time, k = Math.min(1, z.t / T), fade = Math.min(1, z.t / 0.15) * Math.min(1, (T - z.t) / 0.25 + 0.2);
      const rr = tune.v6b_ss_radius * Math.min(1, 0.6 + z.t / 0.2 * 0.4), x = z.x - cam;
      glowAlpha(x, z.y, rr, EBB_COL, 28 * fade);
      circle(SAND, x, z.y, rr, 2, 150 * fade);
      circle(EBB_COL, x, z.y, rr - 6 - 4 * Math.sin(g.time * 3), 1, 90 * fade);
      const fy = z.y + 26; // floor sigil, flattened onto the ground
      ellipse(SAND_DK, x - rr * 0.8, fy - rr * 0.12, rr * 1.6, rr * 0.24, 1.5, 160 * fade);
      poly(SAND, [[x - 26, fy - 5], [x + 26, fy - 5], [x, fy], [x + 26, fy + 5], [x - 26, fy + 5], [x, fy]], 1, 170 * fade);
      for (let i = 0; i < 40; i++) { // grains hang in the dome, drifting at a crawl (time is slow in here)
        const a = hh(i * 7 + 1) * Math.PI * 2 + g.time * 0.12 * (i % 2 ? 1 : -1), d = rr * (0.25 + 0.72 * hh(i * 13 + 5));
        circle(i % 4 ? SAND : EBB_COL, x + Math.cos(a) * d, z.y + Math.sin(a) * d + Math.sin(g.time * 0.8 + i) * 2, 1.1 + hh(i) * 0.8, 0, 200 * fade);
      }
      drawHourglass(x, z.y, k, 230 * fade, 1.15);
    }
    if (S.roots.size) for (const [en, r] of S.roots) { // Snare root: thread coils round the body and pins it to the floor
      const rc = en.rect, a = 220 * Math.min(1, r.t / 0.3), bx = rc.centerx - cam, fy = rc.bottom + 1;
      for (const s of [-1, 1]) {
        const px = bx + s * (rc.w / 2 + 8);
        line(ROSE, [px, fy - 2], [bx + s * 3, rc.centery + 4], 1.5, a);
        line([200, 204, 216], [px - s * 2, fy - 9], [px + s * 1, fy + 2], 2, a); circle([26, 15, 18], px - s * 2, fy - 9, 1.3, 0, a);
      }
      line(ROSE_LT, [bx - 12, rc.centery + 4], [bx + 12, rc.centery - 2], 1.5, a);
    }
  });
  on('drawFront', (g, cam) => {
    if (S.ribbonT > 0 && S.ribbonN > 1) { // Retrace: the ribbon rewinds from the departure point, sand footsteps, reversed chevrons
      const k = S.ribbonT / 0.5, n = S.ribbonN, first = Math.floor((1 - k) * (n - 1));
      for (let j = Math.max(1, first + 1); j < n; j++) {
        const x0 = S.ribbon[(j - 1) * 2] - cam, y0 = S.ribbon[(j - 1) * 2 + 1], x1 = S.ribbon[j * 2] - cam, y1 = S.ribbon[j * 2 + 1];
        line(SAND_DK, [x0, y0], [x1, y1], 8 * k + 2, 120 * k, 'round');
        line(SAND, [x0, y0], [x1, y1], 3 * k + 1, 220 * k, 'round');
        if (j % 4 === 0) { // chevron pointing back along the path (toward the arrival)
          const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
          lines([255, 240, 210], false, [[x1 - ux * 5 - uy * 5, y1 - uy * 5 + ux * 5], [x1 + ux * 1, y1 + uy * 1], [x1 - ux * 5 + uy * 5, y1 - uy * 5 - ux * 5]], 1.6, 230 * k);
        }
      }
      for (const u of [0.35, 0.7]) { // fading sand echoes of the walk back
        const j = Math.min(n - 1, Math.floor(u * (n - 1)));
        if (j > first) sandGhost(S.ribbon[j * 2] - cam, S.ribbon[j * 2 + 1] + 26, S.ghostF, 90 * k * (1 - u * 0.5), false);
      }
      sandGhost(S.ghostX + 14 - cam, S.ghostY + 52, S.ghostF, 150 * k, false); // the self he left behind
    }
    for (const s of S.sils) if (s.t > 0) { // Reprise: a sand echo of Ebb swings again where each hit landed
      const k = s.t / 0.35, x = s.x - cam;
      sandGhost(x - s.f * 26, s.y + 22, s.f, 140 * k, true);
      arc(SAND, x - 30, s.y - 30, 60, 60, -Math.PI * 0.6, Math.PI * 0.3, 3, 230 * k);
      arc(EBB_COL, x - 26, s.y - 26, 52, 52, -Math.PI * 0.5, Math.PI * 0.2, 2, 200 * k);
      for (let i = 0; i < 6; i++) { const a = -Math.PI * 0.6 + i * 0.3, rr = 30 + (1 - k) * 14; circle(SAND, x + Math.cos(a) * rr, s.y + Math.sin(a) * rr, 1.4, 0, 220 * k); }
    }
    for (const pr of S.frozen) if (pr.alive) { // projectiles caught in sand: a grain shell with orbiting motes
      const px = pr.pos.x - cam, py = pr.pos.y;
      circle(SAND, px, py, 9, 1, 160); circle(EBB_COL, px, py, 12, 1, 70);
      for (let i = 0; i < 3; i++) { const a = g.time * 1.2 + i * 2.094; circle(SAND, px + Math.cos(a) * 11, py + Math.sin(a) * 5, 1.2, 0, 220); }
    }
    const L = S.link;
    if (L && L.a.alive && L.b.alive) { // Cross-stitch: a sagging rose thread sewn with X stitches, a needle at each end
      const a = L.a.rect, b = L.b.rect, x0 = a.centerx - cam, y0 = a.centery, x1 = b.centerx - cam, y1 = b.centery;
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + 14 + 3 * Math.sin(g.time * 4), al = 220 * Math.min(1, L.t / 0.4);
      line(ROSE, [x0, y0], [mx, my], 2, al); line(ROSE, [mx, my], [x1, y1], 2, al);
      line(ROSE_LT, [x0, y0 - 3], [mx, my - 3], 1, al * 0.6); line(ROSE_LT, [mx, my - 3], [x1, y1 - 3], 1, al * 0.6);
      for (let i = 1; i < 8; i++) {
        const u = i / 8, qx = u < 0.5 ? lerp(x0, mx, u * 2) : lerp(mx, x1, u * 2 - 1), qy = u < 0.5 ? lerp(y0, my, u * 2) : lerp(my, y1, u * 2 - 1), sz = 3.2;
        line(ROSE_LT, [qx - sz, qy - sz], [qx + sz, qy + sz], 1.3, al); line(ROSE_LT, [qx + sz, qy - sz], [qx - sz, qy + sz], 1.3, al);
      }
      for (const [x, y, s] of [[x0, y0, -1], [x1, y1, 1]]) { line([26, 15, 18], [x, y], [x + s * 9, y - 9], 3.4, al); line([200, 204, 216], [x, y], [x + s * 9, y - 9], 1.6, al); }
      const pulse = 0.5 + 0.5 * Math.sin(g.time * 6);
      glowAlpha(mx, my, 18, ROSE, 50 * pulse * al / 220);
    }
    const c = S.cc;
    if (c && c.en && c.en.alive) { // Curtain Call: a spotlight, a wooden control bar, strings that lift and hurl the foe
      const r = c.en.rect, x = r.centerx - cam, barY = Math.max(16, r.top - 60);
      if (c.phase === 'lift') {
        poly([255, 220, 230], [[x - 18, 0], [x + 18, 0], [x + r.w + 10, r.bottom + 4], [x - r.w - 10, r.bottom + 4]], 0, 34); // spotlight ≤ 20% α
        for (const s of [-1, 1]) poly([150, 40, 70], [[x + s * 60, 0], [x + s * 18, 0], [x + s * 30, 20], [x + s * 52, 36]], 0, 200); // curtain swags
      }
      rect([26, 15, 18], x - 17, barY - 3, 34, 6, 0, 2, 230); rect([170, 122, 84], x - 16, barY - 2, 32, 4, 0, 2, 255);
      rect([26, 15, 18], x - 3, barY - 12, 6, 22, 0, 2, 230); rect([170, 122, 84], x - 2, barY - 11, 4, 20, 0, 2, 255);
      for (const [bx, by, ex, ey] of [[x - 14, barY, r.left + 3 - cam, r.top + 6], [x + 14, barY, r.right - 3 - cam, r.top + 6], [x, barY + 9, x, r.top + 2]]) line(ROSE_LT, [bx, by], [ex, ey], 1, 200);
      glowAlpha(x, r.centery, 40, ROSE, 60);
      if (c.phase === 'throw') for (let i = 1; i <= 4; i++) line(ROSE, [x - c.dir * (r.w / 2 + i * 12), r.centery - 8 + i * 4], [x - c.dir * (r.w / 2 + i * 12 + 22), r.centery - 8 + i * 4], 2, 200 - i * 40);
    }
  });
})();
