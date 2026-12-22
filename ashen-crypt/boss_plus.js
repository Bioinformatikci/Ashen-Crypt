// PROTOTYPE - NOT FOR PRODUCTION
// Question: can the bosses be harder and stranger without more life? "What the crypt burns, it keeps."
// Kiln Matron: leaps at you, fires the floor tile by tile, chains her attacks. Bellwarden: the bell keeps your last steps and
// sends them back at you. Mother of Cinders: an ash tide over the floor, a hand that hunts you, a shroud with one cold lane, and
// the bosses she remembers, all of them together in her last lullaby.
// The choice of attack sits in each boss's update (enemies.js, bosses.js); this file holds the hazards and their numbers.
Object.assign(CONFIG, {
  // Kiln Matron
  bp_kiln_idle: { value: 0.6, min: 0.2, max: 2, step: 0.05 },         // s between her attacks
  bp_kiln_idle2: { value: 0.4, min: 0.2, max: 2, step: 0.05 },        // the same, lid off
  bp_kiln_recover: { value: 0.95, min: 0.3, max: 3, step: 0.05 },     // s of rest after a chain
  bp_kiln_open: { value: 1.7, min: 0.5, max: 4, step: 0.05 },         // s she stands open (weak) after a chain, lid off
  bp_kiln_chain: { value: 0.35, min: 0, max: 1, step: 0.05 },         // chance of a second attack straight after the first, lid on
  bp_kiln_rage: { value: 0.25, min: 0, max: 0.5, step: 0.05 },        // life share under which she chains three
  bp_leap_min: { value: 170, min: 0, max: 800, step: 10 },            // px: further than this her slam becomes a leap
  bp_leap_extra: { value: 0.25, min: 0, max: 1, step: 0.05 },         // s more warning before a leap
  bp_tile_w: { value: 92, min: 60, max: 200, step: 2 },               // px, one floor tile of the firing
  bp_tile_tele: { value: 0.8, min: 0.5, max: 2, step: 0.05 },         // s a tile glows before it fires
  bp_tile_burn: { value: 0.32, min: 0.1, max: 1, step: 0.02 },        // s it burns
  bp_tile_dmg: { value: 18, min: 0, max: 80, step: 1 },
  // Bellwarden
  bp_bell_idle: { value: 0.6, min: 0.2, max: 2, step: 0.05 },         // s between his attacks
  bp_echo_len: { value: 3, min: 1, max: 6, step: 0.25 },              // s of your own past the bell keeps
  bp_echo_wait: { value: 0.7, min: 0.3, max: 2, step: 0.05 },         // s the echo stands harmless before it moves
  bp_echo_dmg: { value: 20, min: 0, max: 80, step: 1 },
  bp_hands_again: { value: 0.6, min: 0, max: 1, step: 0.05 },         // bell cracked: chance the hands rise twice
  // Mother of Cinders
  bp_tide_tele: { value: 1.45, min: 0.8, max: 3, step: 0.05 },        // s of warning before the floor burns
  bp_tide_burn: { value: 1.2, min: 0.3, max: 3, step: 0.05 },
  bp_tide_dmg: { value: 18, min: 0, max: 80, step: 1 },
  bp_tide_reach: { value: 260, min: 0, max: 800, step: 10 },          // px: a ledge further off than this is never the only safe one
  bp_root_idle: { value: 0.5, min: 0.1, max: 2, step: 0.05 },         // s she waits between attacks, first phase
  bp_root_rest: { value: 0.75, min: 0.2, max: 2, step: 0.05 },        // s she rests after one, first phase
  bp_root_quick: { value: 0.72, min: 0.4, max: 1, step: 0.02 },       // both times this for each later phase
  bp_reach_track: { value: 0.75, min: 0.3, max: 2, step: 0.05 },      // s her hand follows you
  bp_reach_speed: { value: 270, min: 0, max: 600, step: 10 },         // px/s it follows with: a little slower than you run
  bp_reach_hold: { value: 0.5, min: 0.3, max: 1.5, step: 0.05 },      // s it hangs still, the spot burning, before it falls
  bp_reach_rest: { value: 1.1, min: 0.3, max: 3, step: 0.05 },        // s it lies on the floor, open to your blade
  bp_reach_gap: { value: 1.2, min: 0.5, max: 3, step: 0.05 },         // s between one hand and the next
  bp_reach_dmg: { value: 22, min: 0, max: 80, step: 1 },
  bp_thorn_near: { value: 1.3, min: 0.3, max: 6, step: 0.1 },         // s you may stand against her before the floor there bursts
  bp_shroud_lane: { value: 64, min: 50, max: 120, step: 2 },          // px between two falling cinders; one of them is missing
  bp_shroud_tele: { value: 1.05, min: 0.7, max: 2, step: 0.05 },      // s of warning
  bp_shroud_gap: { value: 1.0, min: 0.5, max: 2, step: 0.05 },        // s until the next curtain, whose lane lies elsewhere
  bp_shroud_dmg: { value: 18, min: 0, max: 80, step: 1 },
  bp_lull_open: { value: 3.2, min: 1, max: 6, step: 0.1 },            // s her heart lies bare after the lullaby
  bp_lash_every: { value: 3, min: 1, max: 8, step: 1 },               // the lash, which bares her heart, comes at least every n attacks
});
/** True while a hazard of class C is still out. */
const bp_out = (world, C) => world.projectiles.some(p => p instanceof C && p.alive);

/** The firing: every other floor tile glows and burns, then the ones between. beats = how many times. */
class bp_Firing {
  constructor(owner, x0, x1, beats) { this.owner = owner; this.x0 = x0; this.x1 = x1; this.beats = beats; this.floor_y = owner.floor_y; this.t = 0; this.alive = true; this.hit = -1; this.odd = rngInt(0, 1); }
  get step() { return tune.bp_tile_tele + tune.bp_tile_burn; }
  update(dt, solids, player, world) {
    const S = this.step, prev = this.t; this.t += dt;
    if (!this.owner.alive || this.t >= S * this.beats) { this.alive = false; return; }
    const b = Math.floor(this.t / S), u = this.t - b * S, w = tune.bp_tile_w;
    if (u < tune.bp_tile_tele) return;
    if (prev - b * S < tune.bp_tile_tele) { world.addShake(5); world.sfx('bs_cinder'); }
    if (this.hit === b || player.rect.bottom < this.floor_y - 58) return;
    const i = Math.floor((player.rect.centerx - this.x0) / w);        // the tile under the player's middle decides: a foot over the line is safe
    if (player.rect.centerx >= this.x0 && player.rect.centerx <= this.x1 && ((i + b + this.odd) & 1) === 0 && bs_hit(world, player, tune.bp_tile_dmg * this.owner.dmg, player.rect.centerx - player.facing)) this.hit = b;
  }
  draw(cam) {
    const S = this.step, b = Math.floor(this.t / S), u = this.t - b * S, w = tune.bp_tile_w, T = tune.bp_tile_tele, fy = this.floor_y;
    for (let i = 0, x = this.x0 - cam; x < this.x1 - cam && x < W; i++, x += w) {
      if (((i + b + this.odd) & 1) || x + w < 0) continue;
      const r = Math.min(x + w, this.x1 - cam) - 3, l = x + 3;
      if (u < T) {
        const k = u / T; rect(PBC.RED, l, fy - 6, r - l, 10, 0, 0, 60 + 110 * k); rect(k > 0.75 ? PBC.CREAM : PBC.ORANGE, l, fy - 8, r - l, 2); rect(PBC.ORANGE, l, fy + 4, r - l, 2);
        rect(PBC.AMBER, l, fy - 4, (r - l) * k, 6, 0, 0, 200);         // fills up like a gauge: full = fire
      } else for (let j = 0; j < 3; j++) pb('flame', (Math.floor(u * 16) + i + j) % 4, 4, 16, 20, l + (r - l) * (j + 0.5) / 3, fy + 4, { s: j === 1 ? 3 : 2.5, flip: j & 1 });
    }
  }
}

/** The bell gives your last steps back: a shade of you walks them again, and your own blade swings again. */
class bp_Echo {
  constructor(owner, track, wait) { this.owner = owner; this.track = track; this.wait = wait; this.t = 0; this.alive = track.length > 1; this.done = false; }
  /** The recorded moment being replayed. */
  get now() { return this.track[clamp(Math.floor((this.t - this.wait) * 60), 0, this.track.length - 1)]; }
  update(dt, solids, player, world) {
    this.t += dt; const end = this.wait + this.track.length / 60;
    if (!this.owner.alive || this.t > end + 0.3) { this.alive = false; return; }
    const m = this.now;
    if (vrand() < 0.4) world.particles.p.push([m.x + vuniform(4, 24), m.b - vuniform(0, 50), 0, vuniform(-50, -15), 0.5, 0.5, BS.GOLD, 2, 0]);
    if (this.done || this.t < this.wait || this.t > end) return;
    const h = m.h; // your swing reaches as far as it did then
    if (new R(m.x + 5, m.b - 44, 18, 42).colliderect(player.rect) || h && new R(h[0], h[1], h[2], h[3]).colliderect(player.rect)) this.done = bs_hit(world, player, tune.bp_echo_dmg * this.owner.dmg, m.x + 14);
  }
  draw(cam) {
    const m = this.now, end = this.wait + this.track.length / 60, a = this.t < this.wait ? 0.2 + 0.4 * (this.t / this.wait) : this.t > end ? 0.6 * Math.max(0, 1 - (this.t - end) / 0.3) : 0.75, x = m.x + 14 - cam;
    if (x < -60 || x > W + 60) return;
    if (this.t < this.wait) pb_ring(PBC.GOLD, x, m.b - 26, 52 - 26 * this.t / this.wait, 52 - 26 * this.t / this.wait, 2, 220, 0, 1, 3);  // a ring closes on it: then it walks
    // the path it is about to take, as fading footmarks
    const i0 = clamp(Math.floor((this.t - this.wait) * 60), 0, this.track.length - 1);
    for (let i = i0 + 8; i < Math.min(this.track.length, i0 + 64); i += 8) { const q = this.track[i]; rect(PBC.GOLD, Math.round(q.x + 11 - cam), q.b - 3, 6, 2, 0, 0, 170 * (1 - (i - i0) / 70)); }
    if (m.key && px_ready(m.key)) pxh_draw(m.key, m.anim, m.i, x, m.b, m.f, { wash: [255, 208, 110], k: 0.8, alpha: a }); else rect(PBC.GOLD, x - 10, m.b - 46, 20, 46, 0, 0, 200 * a);
    glowAdd(x, m.b - 26, 40, [90, 66, 26], a);
  }
}
/** Keeps the last bp_echo_len seconds of the player on boss b. Called every step of the Bellwarden's update. */
function bp_record(b, p) {
  const L = b.trail || (b.trail = []), key = typeof pxh_key === 'function' ? pxh_key(SK(p.action ? p.actionSkull : p.game.skulls[p.game.skullIdx]).key) : null, h = p.hitbox(), m = { x: p.rect.x, b: p.rect.bottom, f: p.facing, h: h && h[0] ? [h[0].x, h[0].y, h[0].w, h[0].h] : null, key: null, anim: 'idle', i: 0 };
  if (key && px_ready(key)) { [m.anim, m.i] = pxh_pose(p, PX_DEF.chars[key].anims); m.key = key; }
  L.push(m); if (L.length > tune.bp_echo_len * 60) L.shift();
}

/** Ash tide: the whole floor glows, then burns; one ledge is going to burn too, and shows it from the start. */
class bp_AshTide {
  constructor(owner, x0, x1) { this.owner = owner; this.x0 = x0; this.x1 = x1; this.floor_y = owner.floor_y; this.t = 0; this.alive = true; this.done = false; }
  update(dt, solids, player, world) {
    const T = tune.bp_tide_tele, prev = this.t; this.t += dt;
    if (!this.owner.alive || this.t > T + tune.bp_tide_burn) { this.alive = false; return; }
    if (prev < T && this.t >= T) { world.addShake(12); world.sfx('bs_burst'); world.particles.line(this.x0, this.x1, this.floor_y, BS.EMBER, 50); }
    if (this.t >= T && !this.done && player.rect.bottom >= this.floor_y - 8 && player.rect.centerx < this.x1) this.done = bs_hit(world, player, tune.bp_tide_dmg * this.owner.dmg, this.x1);
  }
  draw(cam) {
    const T = tune.bp_tide_tele, a = this.t - T, fy = this.floor_y, l = this.x0 - cam, r = Math.min(this.x1 - cam, W);
    if (a < 0) { const k = this.t / T; pb_strip(r, l, fy, k, this.t); pb_sparks((l + r) / 2, fy, r - l, 20 + 60 * k, this.t, 26, 31); return; }
    const left = tune.bp_tide_burn - a, low = left < 0.25 || a < 0.06;
    for (let x = l + 14, i = 0; x < r; x += 34, i++) if (x > -30) pb('flame', (Math.floor(this.t * 12) + i * 3) % 4, 4, 16, 20, x, fy + 4, { s: low ? 1.5 : 2.5, flip: i & 1 });
  }
}

/** A boss she burned, called back as a shade for one attack: 'bell' tolls three rings, 'kiln' fires the floor twice. */
class bp_Memory {
  constructor(owner, kind, at = 0.42) { this.owner = owner; this.kind = kind; this.t = 0; this.n = 0; this.alive = true; this.x = Math.round(owner.rect.x * at); }
  update(dt, solids, player, world) {
    this.t += dt; if (!this.owner.alive || this.t > 3) { this.alive = false; return; }
    if (this.kind === 'kiln') { if (!this.n && this.t > 0.5) { this.n = 1; world.projectiles.push(new bp_Firing(this.owner, 0, this.owner.rect.x - 10, 2)); world.sfx('slam'); } return; }
    if (this.n < 3 && this.t > 0.7 + this.n * 0.78) { this.n++; world.sfx('bs_toll'); world.addShake(5); world.projectiles.push(new bs_TollWave(this.owner, -10, this.owner.rect.x - 14, this.owner.floor_y, Math.trunc(16 * this.owner.dmg), tune.bs_toll_speed)); }
  }
  draw(cam) {
    const a = 0.7 * clamp01(this.t / 0.5) * clamp01((3 - this.t) / 0.6), x = this.x - cam, fy = this.owner.floor_y; if (a <= 0 || !pb_ready()) return;
    if (this.kind === 'bell') { const s = 0.4 * Math.sin((this.t - 0.7) / 0.78 * Math.PI), i = clamp(Math.round(s * 36 / Math.PI), -7, 7) + 7; pb('bell', i, 15, 75, 22, x, fy - 330, { rows: 5, a }); }
    else pb('kiln-idle', Math.floor(this.t * 7) % 6, 6, 63, 127, x, fy - 20, { a });
    pb_sparks(x, fy - 60, 150, 170, this.t, 16, 57);
  }
}

/** s she waits (what = 'idle') or rests ('rest') in her present phase. */
const bp_pace = (b, what) => tune['bp_root_' + what] * tune.bp_root_quick ** (b.phase - 1);

/** Her hand comes down out of the roof, follows the player, hangs still, falls, and lies there: striking it hurts her.
 *  cracks: the floor beside it bursts shortly after, so nobody strikes for free. */
class bp_Reach {
  constructor(owner, x, cracks) { this.owner = owner; this.floor_y = owner.floor_y; this.x1 = owner.rect.x - 50; this.x = clamp(x, 60, this.x1); this.cracks = cracks; this.t = 0; this.alive = true; this.done = false; this.down = false; this.seed = Math.trunc(x) & 63; }
  get still() { return tune.bp_reach_track; }
  get fall() { return tune.bp_reach_track + tune.bp_reach_hold; }
  get rect() { return new R(Math.round(this.x) - 52, this.floor_y - 76, 104, 76); }
  update(dt, solids, player, world) {
    this.t += dt; const t = this.t, F = this.fall; if (!this.owner.alive || t > F + tune.bp_reach_rest + 0.5) { this.alive = false; return; }
    if (t < this.still) { const d = clamp(player.rect.centerx, 60, this.x1) - this.x, m = tune.bp_reach_speed * dt; this.x += clamp(d, -m, m); return; }
    if (t < F) return;
    if (!this.down && t >= F + 0.08) {
      this.down = true; world.addShake(9); world.sfx('slam'); world.particles.line(this.x - 50, this.x + 50, this.floor_y, BS.BARK_LIGHT, 18);
      if (this.cracks) for (const s of [-1, 1]) world.projectiles.push(new bs_RootLash(this.owner, this.x + s * 56, this.x + s * (56 + 44 * 2), this.floor_y, Math.trunc(18 * this.owner.dmg), 4000, BS_AREA_MIN));
    }
    if (t < F + 0.16 && !this.done && new R(this.x - 42, 0, 84, this.floor_y).colliderect(player.rect)) this.done = bs_hit(world, player, tune.bp_reach_dmg * this.owner.dmg, this.x);
    if (this.down && t < F + tune.bp_reach_rest) {
      const h = player.hitbox();
      if (h && h[0] && !player.hitTargets.has(this) && !player.hitTargets.has(this.owner) && h[0].colliderect(this.rect)) {
        player.hitTargets.add(this); player.hitTargets.add(this.owner); this.flash = t + 0.1;
        world.damageEnemy(this.owner, h[1], player.rect.centerx, player.action === 'special' ? 'special' : 'melee', null); world.particles.burst(this.x, this.floor_y - 40, BS.EMBER, 10, 240, 0.5, 3);
      }
    }
  }
  draw(cam) {
    if (!pb_ready()) return; const t = this.t, F = this.fall, x = Math.round(this.x - cam), fy = this.floor_y, end = F + tune.bp_reach_rest;
    let y = 256, i = 0;                                          // y: where its fingertips are
    if (t < this.still) { y = -20 + 276 * easeOut(clamp01(t / 0.35)); i = 0; }
    else if (t < F) { const k = (t - this.still) / tune.bp_reach_hold; y = 256 - 34 * easeOut(Math.min(1, k * 1.6)) + (k > 0.6 ? Math.floor(t * 30) % 2 * 2 : 0); i = 1; }
    else if (t < F + 0.08) { const u = (t - F) / 0.08; y = 222 + (fy + 4 - 222) * u * u; i = 1; }
    else if (t < end) { y = fy + 4; i = 2; }
    else { y = fy + 4 - (fy + 40) * easeInOut(clamp01((t - end) / 0.5)); i = 0; }
    if (t < F + 0.08) { const k = clamp01(t / F); if (t < this.still) { pb_ring(PBC.AMBER, x, fy, 46, 9, 2, 200, 0, 1, 2); pb_oval([8, 4, 14], x, fy, 20 + 22 * k, 5, 2, 120); } else pb_spot(x, fy, 46, (t - this.still) / (tune.bp_reach_hold + 0.08)); }
    else if (t < end) pb_oval([8, 4, 14], x, fy + 1, 60, 5, 2, 150);
    if (this.down && t < F + 0.45) for (const s of [-1, 1]) pb('bomb', Math.min(13, 8 + Math.floor((t - F - 0.08) * 14)), 14, 32, 50, x + s * 50, fy + 4, { s: 1.5, flip: s < 0 });
    const sway = t < F ? Math.round(Math.sin(t * 5 + this.seed)) * 2 : 0, top = Math.round(y - 124);
    for (let yy = top + 8 - 480; yy < top + 8; yy += 480) pb('reach-arm', 0, 1, 14, 0, x + sway, yy, {});
    pb('reach', i, 3, 36, 62, x + sway, y, { flash: this.flash > t ? 0.8 : 0 });
    if (t > F + 0.1 && t < end) pb_sparks(x, fy - 30, 90, 70, t, 6, this.seed);
  }
}

/** The shroud: cinders fall in every lane but one; then again with the free lane elsewhere. n curtains. */
class bp_Shroud {
  constructor(owner, x0, x1, n, px) {
    this.owner = owner; this.floor_y = owner.floor_y; this.x0 = x0; this.L = tune.bp_shroud_lane; this.m = Math.floor((x1 - x0) / this.L); this.n = n; this.t = 0; this.alive = true; this.hit = -1; this.free = [];
    let at = clamp(Math.floor((px - x0) / this.L), 0, this.m - 1);
    for (let i = 0; i < n; i++) {                                // the next free lane is two or three away: far enough to run, near enough to reach
      const o = [-3, -2, 2, 3].map(d => at + d).filter(q => q >= 0 && q < this.m); at = rngChoice(o); this.free.push(at);
    }
  }
  update(dt, solids, player, world) {
    const T = tune.bp_shroud_tele, G2 = tune.bp_shroud_gap, prev = this.t; this.t += dt; if (!this.owner.alive || this.t > T + (this.n - 1) * G2 + 0.5) { this.alive = false; return; }
    for (let i = 0; i < this.n; i++) {
      const a = this.t - T - i * G2; if (a < 0 || a > 0.25) continue;
      if (prev - T - i * G2 < 0) { world.addShake(8); world.sfx('bs_cinder'); }
      if (this.hit === i) continue; const fx = this.x0 + this.free[i] * this.L, c = player.rect.centerx;
      if ((c < fx - 2 || c > fx + this.L + 2) && c < this.x0 + this.m * this.L && bs_hit(world, player, tune.bp_shroud_dmg * this.owner.dmg, c - player.facing)) this.hit = i; // the middle of the body decides
    }
  }
  draw(cam) {
    const T = tune.bp_shroud_tele, G2 = tune.bp_shroud_gap, fy = this.floor_y, L = this.L;
    for (let i = 0; i < this.n; i++) {
      const a = this.t - T - i * G2; if (a > 0.45 || a < -Math.min(T, i ? G2 - 0.12 : T)) continue;
      const k = clamp01(1 + a / T);
      for (let j = 0; j < this.m; j++) {
        const x = this.x0 + (j + 0.5) * L - cam; if (x < -50 || x > W + 50) continue;
        if (j === this.free[i]) { if (a < 0) { rect(PBC.CREAM, x - L / 2 + 2, fy - 4, L - 4, 2, 0, 0, 230); for (const s of [-1, 1]) for (let q = 0; q < 5; q++) rect(PBC.CREAM, x + s * (L / 2 - 2) - 1, fy - 12 - q * 14, 2, 8, 0, 0, 230 - q * 36); } continue; } // the lane that stays cold is marked in bone white
        if (a < 0) { rect(PBC.RED, x - L / 2, fy - 6, L, 8, 0, 0, 60 + 110 * k); rect(k > 0.8 ? PBC.CREAM : PBC.ORANGE, x - L / 2 + L / 2 * (1 - k), fy - 8, L * k, 2); pb_sparks(x, 0, L - 10, 60 + 200 * k, this.t * 1.5, 3, j * 7 + i, 1); }
        else if (a < 0.3) pb('pillar-slim', (Math.floor(a * 16) + j) % 2, 2, 22, 359, x, fy + 4, { s: 1.5 });
        else pb('flame', (Math.floor(a * 14) + j) & 3, 4, 16, 20, x, fy + 2, { s: 1.5 });
      }
    }
  }
}

/** The lullaby, once, at her last mark: the crypt plays back every boss she burned (bell, kiln, her own tide) while she is sealed; then her heart lies bare. */
const BP_LULL = [[0.5, (b, p, g) => g.projectiles.push(new bp_Memory(b, 'bell', 0.24))], [3.5, (b, p, g) => g.projectiles.push(new bp_Memory(b, 'kiln', 0.6))], [6.7, (b, p, g) => b.spawnTide(p, g)]], BP_LULL_END = 9.5;
function bp_lullaby(b, t, dt, p, g) {
  for (const [at, fn] of BP_LULL) if (t >= at && t - dt < at) { fn(b, p, g); g.sfx('bs_heart'); }
  if (t >= BP_LULL_END) { b.bp_seal = 0; b.exposed = tune.bp_lull_open; b.long = tune.bp_lull_open; b.setState('exposed'); g.sfx('bs_burst'); g.addShake(14); g.particles.burst(...b.heartPos(), BS.EMBER, 50, 360, 0.9, 4); }
}

// ---------------------------------------------------------------- gates: no phase can be skipped
// At each mark on her life bar a boss seals herself, answers with her greatest attack, and only then can be hurt again.
Object.assign(CONFIG, {
  bp_gate_time: { value: 2.4, min: 0, max: 6, step: 0.1 },            // s a boss is sealed at a mark (the Matron: as long as her fire lasts)
  bp_bell_gate: { value: 0.7, min: 0, max: 1, step: 0.05 },           // life share of the Bellwarden's first mark (the second is bs_bell_phase2)
});
const bp_marks = b => b.kind === 'kiln' ? [0.5, tune.bp_kiln_rage] : b.kind === 'bellwarden' ? [tune.bp_bell_gate, tune.bs_bell_phase2] : [0.5, 0.2];
const BP_ANSWER = {
  // the floor fires three times while slag falls on the tiles that are safe; at the second mark she leaps three times
  kiln(b, n, p, g) {
    b.chain = 0; b.leap_x = null; b.firing = false;
    if (n === 1) { b.leaps = 3; b.setState('idle'); g.toast('She will not be put out'); return; }
    const f = new bp_Firing(b, 0, b.room_w, 3), S = f.step; g.projectiles.push(f);
    for (let i = 0; i < 2; i++) for (const x of [p.rect.centerx, rngInt(120, b.room_w - 120), rngInt(120, b.room_w - 120)]) g.projectiles.push(new SlagDrop(x, b.floor_y, Math.trunc(18 * b.dmg), 0.45 + i * S));
    b.chain = 9; b.setState('rain_windup'); b.state_t = 1.4 - S * 3; b.bp_seal = S * 3;
  },
  // your own steps come back while the bell tolls
  bellwarden(b, n, p, g) {
    b.again = false; b.startAttack(n ? 'dissonance' : 'toll', p, g); if (!n) b.toll_n = 3; b.last = n ? 'dissonance' : 'toll';
    g.projectiles.push(new bp_Echo(b, b.trail.slice(), tune.bp_echo_wait + 0.6)); g.floaters.add('IT KEPT YOUR STEPS', b.bell_x, b.floor_y - 290, BS.GOLD, 1.4);
  },
  // the whole floor burns, then her heart lies bare; at the second mark she sings the lullaby
  ember_root(b, n, p, g) {
    if (!n) { b.spawnTide(p, g); b.setState('tide'); b.last = 'tide'; b.sinceLash = tune.bp_lash_every; return; }
    b.remember = 'bell'; b.last = 'lash'; b.sinceLash = 0; b.bp_seal = BP_LULL_END + 0.1; b.setState('lull');
  },
};
for (const C of [KilnMatron, bs_Bellwarden, bs_EmberRoot]) {
  const P = C.prototype, hit = P.takeHit, upd = P.update, drw = P.draw;
  P.takeHit = function (dmg, fromX) {
    this.blocked = false; if (typeof run !== 'undefined' && run && run.dev) return hit.call(this, dmg, fromX);
    if (this.bp_seal > 0) { this.blocked = true; return false; }
    const M = bp_marks(this), n = this.bp_n || 0, free = this.state === 'stunned'; // a stunned priest cannot seal himself: that is what the bell is for
    const dead = hit.call(this, dmg, fromX);
    if (n < M.length && this.hp <= this.max_hp * M[n] && this.state !== 'intro') {
      if (free) { while ((this.bp_n || 0) < M.length && this.hp <= this.max_hp * M[this.bp_n || 0]) this.bp_n = (this.bp_n || 0) + 1; return dead; }
      this.hp = Math.max(1, Math.floor(this.max_hp * M[n])); this.bp_n = n + 1; this.bp_seal = tune.bp_gate_time; this.bp_due = n; return false;
    }
    return dead;
  };
  P.update = function (dt, solids, player, world) {
    if (this.bp_seal > 0) this.bp_seal = Math.max(0, this.bp_seal - dt);
    upd.call(this, dt, solids, player, world);                        // first: her phase change belongs to the same moment
    if (this.bp_due !== undefined && this.bp_due !== null) { const n = this.bp_due; this.bp_due = null; for (const q of world.projectiles) if (q.owner === this) q.alive = false; BP_ANSWER[this.kind](this, n, player, world); world.addShake(12); }
  };
  P.draw = function (cam) {
    drw.call(this, cam); if (!(this.bp_seal > 0) || !pb_ready()) return;
    const root = this.kind === 'ember_root', x = (root ? this.heartPos()[0] : this.rect.centerx) - cam, y = root ? this.heartPos()[1] : this.rect.centery, r = root ? 70 : this.kind === 'kiln' ? 118 : 86, t = this.anim_t || 0;
    for (let i = 0; i < 6; i++) { const u = _artMod(i / 6 + t * 0.12, 1); pb_ring(PBC.GOLD, x, y, r, r, 4, 235, u, u + 0.1); }          // six turning plates of a seal
    pb_ring(PBC.CREAM, x, y, r - 12, r - 12, 2, this.bp_seal < 0.5 && Math.floor(t * 14) % 2 ? 60 : 160, 0, 1, 2);                     // it flickers just before it breaks
  };
}
