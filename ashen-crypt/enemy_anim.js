// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-11-18
'use strict';
// Enemy animation layer (prefix ea2_). Gives every enemy a small animator: smoothed velocity,
// a ground-speed-driven walk phase, a squash/stretch spring (landing, hits, attack starts,
// jumps), lean, hit recoil + a decaying hit glow, windup anticipation crouch and an attack
// lunge stretch. Applied by wrapping each enemy class's draw() in a feet-pivot transform.
// Also: a short collapsing "death ghost", and shared limb helpers (ea2_capsule, ea2_leg,
// ea2_gait) used by art.js / enemy_art.js to draw filled, tapered limbs.

const ea2_WINDUP = new Set(['windup', 'tremble', 'cast', 'breath']);
const ea2_ATTACK = new Set(['attack', 'bite', 'lunge', 'slam', 'swing', 'dive', 'staff', 'lash', 'toll', 'throw']);
const ea2_FLY = new Set(['wisp', 'moth']);

/** The enemy being drawn right now (null outside a wrapped draw). Read by ea2_gait. */
let ea2_cur = null;
let ea2_ghosts = [];
let ea2_prev = [];


/**
 * Filled tapered limb from p1 (radius r1) to p2 (radius r2): a quad hull plus round end caps.
 * outline: optional colour drawn 1px larger underneath for a crisp silhouette.
 */
function ea2_capsule(p1, p2, r1, r2, color, outline) {
  if (outline) ea2_capsule(p1, p2, r1 + 1, r2 + 1, outline, null);
  const dx = p2[0] - p1[0], dy = p2[1] - p1[1], L = Math.hypot(dx, dy) || 0.001;
  const nx = -dy / L, ny = dx / L;
  poly(color, [[p1[0] + nx * r1, p1[1] + ny * r1], [p2[0] + nx * r2, p2[1] + ny * r2],
    [p2[0] - nx * r2, p2[1] - ny * r2], [p1[0] - nx * r1, p1[1] - ny * r1]]);
  circle(color, p1[0], p1[1], r1);
  circle(color, p2[0], p2[1], r2);
}

/** 2-bone IK: knee position for hip->foot with bone lengths l1,l2, knee bending toward dir (+1/-1 x). */
function ea2_ik(hip, foot, l1, l2, dir) {
  const dx = foot[0] - hip[0], dy = foot[1] - hip[1];
  let d = Math.hypot(dx, dy) || 0.001;
  d = Math.min(d, l1 + l2 - 0.01);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const ux = dx / (Math.hypot(dx, dy) || 0.001), uy = dy / (Math.hypot(dx, dy) || 0.001);
  // perpendicular; pick the side whose x points toward dir
  let px = -uy, py = ux;
  if (px * dir < 0) { px = -px; py = -py; }
  return [hip[0] + ux * a + px * h, hip[1] + uy * a + py * h];
}

/**
 * One full leg: IK knee, tapered thigh + shin capsules, small filled foot wedge.
 * r = [hipR, kneeR, ankleR]. Returns the knee point (for joint decorations).
 */
function ea2_leg(hip, foot, l1, l2, f, r, col, outline) {
  const knee = ea2_ik(hip, foot, l1, l2, f);
  ea2_capsule(hip, knee, r[0], r[1], col, outline);
  ea2_capsule(knee, foot, r[1], r[2], col, outline);
  const fx = foot[0], fy = foot[1];
  poly(col, [[fx - f * (r[2] + 1), fy - r[2] - 1], [fx + f * (r[2] + 4), fy - 1],
    [fx + f * (r[2] + 4), fy + 1], [fx - f * (r[2] + 1), fy + 1]]);
  return knee;
}

/**
 * Gait for the enemy being drawn: { ph, amt } — ph advances with real ground speed (no foot
 * sliding), amt 0..1 how much it is walking. Falls back to time for un-animated draws.
 */
function ea2_gait(stateT, state) {
  const en = ea2_cur;
  if (en && en.ea2) return { ph: en.ea2.phase, amt: en.ea2.walk, air: en.ea2.air };
  return { ph: (stateT || 0) * 12, amt: state === 'chase' ? 1 : 0, air: 0 };
}

/** Foot target for leg side s (-1/+1) under a hip, given the gait. */
function ea2_footPos(cx, groundY, s, f, spread, stride, lift, gait) {
  const [x, up] = an_step(gait.ph + (s > 0 ? 0 : Math.PI), 0.5);
  return [cx + s * spread * (1 - 0.6 * gait.amt) + f * stride * x * gait.amt, groundY - up * gait.amt * lift * 1.5 - (gait.air || 0) * lift * (s > 0 ? 0.6 : 1)];
}

/**
 * Pose channel `ch` (a px or degree value of the enemy being drawn) that melts from the last shown value into the new
 * state's instead of popping; attacks melt fast so the hit stays crisp. Call once per drawn frame and channel.
 */
function ea2_blend(ch, v, a = ea2_cur && ea2_cur.ea2) {
  if (!a) return v;
  const c = a.ch[ch] || (a.ch[ch] = { v, off: 0, n: a.stN });
  if (c.n !== a.stN) { c.off = c.v - v; c.n = a.stN; }
  const k = clamp01(1 - a.stT / (ea2_ATTACK.has(a.st) || a.st === 'stagger' ? tuneOr('ea2_blend_fast', 0.05) : tuneOr('ea2_blend_time', 0.18)));
  return (c.v = v + c.off * k * k * (3 - 2 * k));
}
/** Runs draw() without the body's lean and squash: shadows and bars stay level while the body moves. */
function ea2_level(draw) {
  const a = ea2_cur && ea2_cur.ea2;
  if (!a || !a.base) return draw();
  G.save(); G.setTransform(a.base); draw(); G.restore();
}

function ea2_isBoss(en) { return !!(en.boss_name || en.bs_boss); }

// ---------------------------------------------------------------- round 2 tuning
Object.assign(CONFIG, {
  ea2_idle_amt: { value: 1, min: 0, max: 2, step: 0.05 },          // scale of every idle breath / sway / twitch
  ea2_hold_tremble: { value: 1.6, min: 0, max: 4, step: 0.1 },     // px tremble of a held (delayed) knight windup
  ea2_smear_alpha: { value: 235, min: 0, max: 255, step: 5 },      // enemy weapon smear opacity
  ea2_smear_width: { value: 1, min: 0.3, max: 2, step: 0.05 },     // enemy smear thickness multiplier
  ea2_smear_fade: { value: 0.11, min: 0.03, max: 0.4, step: 0.01 },// s a finished smear lingers
  ea2_hit_shove: { value: 5, min: 0, max: 14, step: 0.5 },         // px knockback lean shove on a hit
  ea2_hit_squash: { value: 0.14, min: 0, max: 0.4, step: 0.01 },   // horizontal impact squash on a hit
  ea2_settle: { value: 1, min: 0, max: 2, step: 0.05 },            // recover follow-through lean/settle scale
  ea2_bow_recoil: { value: 0.16, min: 0, max: 0.4, step: 0.01 },   // rad archer lean-back on release
  ea2_shards: { value: 8, min: 0, max: 16, step: 1 },              // bone shards thrown on a death
  ea2_shard_life: { value: 1.3, min: 0.3, max: 3, step: 0.1 },     // s shards stay on the floor
});

// Per-kind idle: [breath rad/s, breath scale amp, sway rad, sway rad/s, style]
// style: 0 plain, 1 rattle bursts (loose bones), 2 sob hitch, 3 pant, 4 loll (head-heavy sway)
const EA2_IDLE = {
  hollow: [2.1, 0.034, 0.05, 1.1, 4], archer: [3.3, 0.022, 0.018, 1.7, 0], knight: [1.45, 0.03, 0.01, 0.7, 0],
  reassembler: [2.0, 0.026, 0.025, 1.3, 1], mourner: [1.25, 0.04, 0.02, 0.6, 2], priest: [1.8, 0.02, 0.045, 1.2, 0],
  gnawer: [6.5, 0.05, 0.015, 3.1, 1], censer: [1.15, 0.026, 0.05, 0.9, 0], lantern: [1.6, 0.03, 0.035, 0.8, 4],
  bonehound: [8.5, 0.04, 0.0, 1, 3], wisp: [5.2, 0.07, 0, 1, 0],
};
const EA2_IDLE_DEF = [2, 0.03, 0.02, 1, 0];
// Per-kind windup: [crouch, rear rad, stretch up, quiver]
const EA2_WU = {
  hollow: [0.14, 0.22, 0, 0], archer: [0, 0.1, 0.05, 0], knight: [0.16, 0.15, 0, 0.35], reassembler: [0.12, 0.2, 0, 1],
  mourner: [0.15, 0.12, 0, 0.3], gnawer: [0.24, 0.14, 0, 1], bonehound: [0.2, 0.16, 0, 0.8], censer: [0.08, 0.17, 0, 0.3],
  lantern: [0, 0.13, 0.06, 0], priest: [0, 0.06, 0.07, 0.2], wisp: [0, 0, 0, 0],
};
const EA2_WU_DEF = [0.12, 0.16, 0, 0];
// Melee smears. pivot = [x from centre * facing, y from rect top] at the art's attack pose; R radius;
// a0/a1 sweep (deg, art.js pt() convention); dur sweep time; w width; core / rim colours.
const EA2_SMEAR = {
  hollow: { piv: [4, 22], tilt: 1, R: 34, a0: -130, a1: 70, dur: 0.18, w: 9, core: [232, 224, 206], rim: [255, 255, 250] },
  reassembler: { piv: [3, 18], tilt: 0, R: 40, a0: -133, a1: 14, dur: 0.12, w: 10, core: [236, 222, 190], rim: [255, 214, 150] },
  knight: { piv: [6, 22], tilt: 1, R: 54, a0: -130, a1: 85, dur: 0.22, w: 17, core: [255, 150, 50], rim: [255, 236, 180] },
  censer: { piv: [12, 26], tilt: 0, R: 31, a0: 240, a1: 60, dur: 0.3, w: 11, core: [255, 168, 90], rim: [255, 240, 200] },
};
const EA2_DUR = { hollow: 0.15, reassembler: 0.15, knight: 0.2, censer: 0.32 };
// Death shard palettes (first is the bone colour used for skulls)
const EA2_BONE = [226, 216, 192], EA2_BONE_D = [150, 138, 118];
const EA2_SHARD_COL = {
  hollow: [EA2_BONE, EA2_BONE_D, [64, 58, 72]], archer: [EA2_BONE, [96, 26, 38], [100, 70, 46]],
  knight: [EA2_BONE, [106, 58, 40], [128, 124, 128]], reassembler: [EA2_BONE, EA2_BONE_D, [255, 140, 60]],
  mourner: [EA2_BONE, [74, 66, 78], [146, 134, 116]], priest: [EA2_BONE, [96, 26, 34], [58, 18, 26]],
  gnawer: [EA2_BONE, EA2_BONE_D, [74, 66, 78]], bonehound: [EA2_BONE, EA2_BONE_D, EA2_BONE],
  censer: [EA2_BONE, [72, 60, 58], [168, 124, 64]], lantern: [EA2_BONE, [44, 36, 54], [88, 82, 84]],
  wisp: [[168, 154, 130], [104, 92, 78], [255, 138, 30]],
};
const EA2_SKULL = new Set(['hollow', 'archer', 'reassembler', 'mourner', 'priest', 'knight']);

function ea2_state(en) {
  if (!en.ea2) {
    en.ea2 = { x: en.rect.x, y: en.rect.y, vx: 0, vy: 0, rawVy: 0, phase: (en.rect.x % 50) * 0.13, walk: 0, air: 0,
      s: 0, sv: 0, lean: 0, recoil: 0, recoilDir: 1, glow: 0, hp: en.hp, st: en.state, hooked: false, t: 0,
      ph0: ((en.rect.x * 0.618) % 1) * 6.283, stT: 0, prevSt: '', combo: false, atkT: 9, smear: false,
      settle: 0, hitK: 0, shove: 0, ch: {}, stN: 0, f: en.facing, turnK: 1 };
  }
  return en.ea2;
}

/** Windup length for the current windup (held knight windups included). */
function ea2_wuLen(en) {
  if (en.windup_len) return en.windup_len;
  switch (en.kind) {
    case 'gnawer': return tuneOr('e2_gnawer_windup', 0.4);
    case 'censer': return tuneOr('e2_censer_windup', 0.7);
    case 'bonehound': return tuneOr('e2_hound_windup', 0.4);
    case 'lantern': return 0.45;
    case 'wisp': return (typeof TABLES !== 'undefined' && TABLES.wisp && TABLES.wisp.windup) || 0.55;
    default: return (en.t && en.t.windup) || 0.5;
  }
}

/** Advance one animator by dt. player may be null (figures scene). */
function ea2_step(en, a, dt, player) {
  if (dt <= 0) return;
  a.t += dt; a.stT += dt; a.atkT += dt;
  const r = en.rect;
  let rvx = (r.x - a.x) / dt, rvy = (r.y - a.y) / dt;
  if (Math.abs(rvx) > 1500) rvx = 0;          // teleports
  if (Math.abs(rvy) > 1500) rvy = 0;
  a.x = r.x; a.y = r.y;
  const k = Math.min(1, dt * 14);
  a.vx += (rvx - a.vx) * k;
  const prevVy = a.rawVy; a.rawVy = rvy;
  a.vy += (rvy - a.vy) * k;
  const boss = ea2_isBoss(en), fly = ea2_FLY.has(en.kind);

  // walk phase follows ground speed signed by facing (backing off reverses the stride)
  const f = (en.facing || 1) >= 0 ? 1 : -1;
  const spd = a.vx * f;
  if (a.f !== en.facing) { a.f = en.facing; a.turnK = 0; }
  a.turnK = Math.min(1, a.turnK + dt / 0.12);
  const air = !fly && Math.abs(a.vy) > 60 ? 1 : 0;
  a.air += (air - a.air) * Math.min(1, dt * 10);
  a.phase += spd * dt * tuneOr('ea2_stride_rate', 0.16);
  a.walk += (clamp(Math.abs(a.vx) / 70, 0, 1) * (1 - a.air) - a.walk) * Math.min(1, dt * 10);

  // spring kicks
  if (!fly && prevVy > 220 && Math.abs(rvy) < 5) a.sv -= tuneOr('ea2_land_kick', 5) * clamp(prevVy / 700, 0.3, 1);
  if (!fly && rvy < -250 && prevVy > -60) a.sv += tuneOr('ea2_jump_kick', 4);
  if (en.hp < a.hp) {
    // light vs heavy hit reaction (visual only): a big chunk of max hp reads as a heavy hit
    const dmg = a.hp - en.hp;
    a.heavy = dmg >= Math.max(18, (en.max_hp || 60) * 0.2);
    a.sv -= tuneOr('ea2_hit_kick', 6) * (a.heavy ? 1.5 : 1);
    a.glow = 1;
    a.recoil = a.heavy ? 1.3 : 1;
    a.hitK = 1; a.shove = a.heavy ? 1.35 : 1;
    a.recoilDir = player ? (r.centerx >= player.rect.centerx ? 1 : -1) : -f;
  }
  a.hp = en.hp;
  if (en.state !== a.st) {
    const from = a.st;
    a.prevSt = from; a.st = en.state; a.stT = 0; a.stN++;
    if (ea2_ATTACK.has(en.state)) { a.sv += tuneOr('ea2_attack_kick', 5); a.atkT = 0; a.smear = true; }
    a.combo = ea2_WINDUP.has(en.state) && ea2_ATTACK.has(from);
    if (en.state === 'recover' && ea2_ATTACK.has(from)) { a.settle = 1; a.sv -= 2.5 * tuneOr('ea2_settle', 1); }
    if (en.state === 'pile') ea2_burstShards(en, 6, 0.6);   // reassembler falls apart (still alive)
    if (en.state === 'recover' && from === 'pile') a.sv += 6; // ...and snaps back together
  }
  const K = tuneOr('ea2_spring_k', 320), C = tuneOr('ea2_spring_damp', 14);
  a.sv += (-K * a.s - C * a.sv) * dt;
  a.s += a.sv * dt;
  a.s = clamp(a.s, -0.35, 0.35);
  if (boss) { const m = tuneOr('ea2_boss_squash', 0.04); a.s = clamp(a.s, -m, m); }

  // lean toward motion
  const leanT = boss ? 0 : clamp(a.vx / 250, -1, 1) * tuneOr('ea2_lean', 0.12);
  a.lean += (leanT - a.lean) * Math.min(1, dt * 8);
  a.recoil = Math.max(0, a.recoil - dt / tuneOr('ea2_recoil_time', 0.25));
  a.glow = Math.max(0, a.glow - dt / tuneOr('ea2_flash_time', 0.18));
  a.hitK = Math.max(0, a.hitK - dt / 0.13);
  a.shove = Math.max(0, a.shove - dt / 0.2);
  a.settle = Math.max(0, a.settle - dt / (en.kind === 'knight' ? 0.55 : 0.38));
  if (a.smear && a.atkT > 0.6) a.smear = false;
}

// ---------------------------------------------------------------- overlays (drawn in the enemy's transform)
/**
 * Crisp crescent smear around (hx, hy): sweep a0 -> a1 (deg, pt() convention, mirrored by f),
 * thin at the trailing end, full width at the leading edge, bright rim. Builds the path in place.
 */
function ea2_crescent(hx, hy, R, w, a0, a1, f, core, rim, alpha) {
  if (alpha < 4 || Math.abs(a1 - a0) < 3) return;
  const n = 14, d2r = Math.PI / 180;
  G.beginPath();
  for (let j = 0; j <= n; j++) {
    const ang = (a0 + (a1 - a0) * j / n) * d2r;
    const x = hx + Math.cos(ang) * R * f, y = hy + Math.sin(ang) * R;
    if (j === 0) G.moveTo(x, y); else G.lineTo(x, y);
  }
  for (let j = n; j >= 0; j--) {
    const u = j / n, ang = (a0 + (a1 - a0) * u) * d2r;
    const th = w * Math.pow(u, 0.7) * (u > 0.9 ? 1 - (u - 0.9) * 4 : 1), rr = R - th;
    G.lineTo(hx + Math.cos(ang) * rr * f, hy + Math.sin(ang) * rr);
  }
  G.closePath();
  G.fillStyle = rgba(core, alpha); G.fill();
  G.beginPath();
  for (let j = 4; j <= n; j++) {
    const ang = (a0 + (a1 - a0) * j / n) * d2r;
    const x = hx + Math.cos(ang) * (R + 0.5) * f, y = hy + Math.sin(ang) * (R + 0.5);
    if (j === 4) G.moveTo(x, y); else G.lineTo(x, y);
  }
  G.strokeStyle = rgba(rim, Math.min(255, alpha + 20)); G.lineWidth = 2; G.lineCap = 'round'; G.stroke();
}

/** Straight piercing streak from (x0,y) to (x1,y) (shield bash / claw thrust). */
function ea2_streak(x0, x1, y, w, core, rim, alpha) {
  if (alpha < 4) return;
  const f = x1 >= x0 ? 1 : -1;
  G.beginPath(); G.moveTo(x0, y); G.lineTo(x1 - f * 5, y - w); G.lineTo(x1 + f * 5, y); G.lineTo(x1 - f * 5, y + w); G.closePath();
  G.fillStyle = rgba(core, alpha); G.fill();
  G.beginPath(); G.moveTo(x0 + (x1 - x0) * 0.35, y); G.lineTo(x1 + f * 4, y);
  G.strokeStyle = rgba(rim, alpha); G.lineWidth = 1.4; G.lineCap = 'round'; G.stroke();
}

/** Speed lines trailing behind a lunging body. */
function ea2_speedLines(r, f, k, col) {
  if (k <= 0.05) return;
  G.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const y = r.top + r.h * (0.3 + i * 0.22), x0 = r.centerx - f * (r.w * 0.4 + i * 3), L = (14 + i * 6) * k;
    G.beginPath(); G.moveTo(x0, y); G.lineTo(x0 - f * L, y);
    G.strokeStyle = rgba(col, 150 * k); G.lineWidth = 2 - i * 0.4; G.stroke();
  }
}

/** Four-point glint (held windup / bow release). */
function ea2_glint(x, y, s, col, alpha) {
  G.strokeStyle = rgba(col, alpha); G.lineWidth = 1.5; G.lineCap = 'round';
  G.beginPath(); G.moveTo(x - s, y); G.lineTo(x + s, y); G.moveTo(x, y - s); G.lineTo(x, y + s);
  G.moveTo(x - s * 0.4, y - s * 0.4); G.lineTo(x + s * 0.4, y + s * 0.4); G.moveTo(x - s * 0.4, y + s * 0.4); G.lineTo(x + s * 0.4, y - s * 0.4);
  G.stroke();
}

/** Nocked arrow from (x,y) along angle (deg, up negative) facing f, length L. */
function ea2_arrow(x, y, ang, L, f, alpha) {
  const c = Math.cos(ang * Math.PI / 180) * f, s = Math.sin(ang * Math.PI / 180);
  const tx = x + c * L, ty = y + s * L;
  G.strokeStyle = rgba([190, 170, 140], alpha); G.lineWidth = 2; G.lineCap = 'butt';
  G.beginPath(); G.moveTo(x, y); G.lineTo(tx, ty); G.stroke();
  G.fillStyle = rgba([170, 176, 186], alpha);
  G.beginPath(); G.moveTo(tx + c * 5, ty + s * 5); G.lineTo(tx - s * 3, ty + c * 3 * f); G.lineTo(tx + s * 3, ty - c * 3 * f); G.closePath(); G.fill();
  circle([255, 236, 200], tx + c * 4, ty + s * 4, 1.6, 0, alpha);
}

/** Smear / weapon overlays for the current frame (screen coords, inside the enemy transform). */
function ea2_over(en, a, r, f) {
  const st = en.state, kind = en.kind, A = tuneOr('ea2_smear_alpha', 235), W = tuneOr('ea2_smear_width', 1);
  const sm = EA2_SMEAR[kind];
  if (sm && a.smear) {
    const fade = tuneOr('ea2_smear_fade', 0.11), p = clamp01(a.atkT / sm.dur);
    const out = a.atkT > sm.dur ? clamp01((a.atkT - sm.dur) / fade) : 0;
    if (out < 1) {
      const tilt = st === 'attack' ? 4 : st === 'recover' ? 2 : 0;
      const hx = r.centerx + f * (sm.piv[0] + (sm.tilt ? tilt : 0)), hy = r.top + sm.piv[1];
      let a1 = sm.a0 + (sm.a1 - sm.a0) * easeOut(p);
      if (kind === 'censer' && typeof en.ang === 'number' && st === 'swing') a1 = 90 - en.ang;
      const tail = sm.a0 + (a1 - sm.a0) * (out * 0.85);   // the trailing end catches up while it fades
      const alpha = A * (1 - out) * (en.antiair ? 1 : 0.95);
      const R = sm.R * (1 + 0.06 * out), w = sm.w * W * (1 - 0.5 * out);
      // anti-air swings: the arc is tilted up so the read matches the taller hitbox
      const lift = en.antiair ? -28 : 0;
      ea2_crescent(hx, hy, R, w, tail + lift, a1 + lift, f, sm.core, sm.rim, alpha);
      if (kind === 'knight' && out < 0.5 && p > 0.6) glowAdd(hx + Math.cos(a1 * Math.PI / 180) * R * f, hy + Math.sin(a1 * Math.PI / 180) * R, 30, [130, 60, 16], 1 - out * 2);
    }
  }
  if (kind === 'knight' && st === 'windup') {
    // axe head at the top of the raise; a held (delayed) windup trembles and its glint builds
    const q = clamp01((en.state_t || 0) / ((en.t && en.t.windup) || 0.75));
    const ax = r.centerx + f * 2 - 32 * f * easeOut(q), ay = r.top + 22 - 38 * easeOut(q);
    if (en.delayed && (en.state_t || 0) > ((en.t && en.t.windup) || 0.75)) {
      const left = ea2_wuLen(en) - en.state_t, hold = clamp01(1 - left / Math.max(0.05, ea2_wuLen(en) - en.t.windup));
      const pulse = 0.6 + 0.4 * Math.sin(a.t * 26);
      glowAdd(ax, ay, 18 + 18 * hold, [150, 70, 20], (0.5 + 0.5 * hold) * pulse);
      ea2_glint(ax, ay, 5 + 7 * hold, left < 0.12 ? [255, 255, 255] : [255, 190, 110], 140 + 110 * hold);
    }
  } else if (kind === 'archer') {
    ea2_archerOver(en, a, r, f);
  } else if (kind === 'mourner' && (st === 'attack' || (a.smear && a.atkT < 0.25))) {
    const k = clamp01(a.atkT / 0.15), fade = 1 - clamp01((a.atkT - 0.15) / 0.1);
    if (en.shield) {
      const x0 = r.centerx + f * 10, y = r.centery - 2 + (en.antiair ? -14 : 0);
      ea2_streak(x0, x0 + f * (20 + 26 * easeOut(k)), y, 9 * W, [196, 184, 160], [255, 240, 210], A * 0.8 * fade);
      ea2_streak(x0, x0 + f * (12 + 18 * easeOut(k)), y - 14, 4 * W, [196, 184, 160], [255, 240, 210], A * 0.5 * fade);
      ea2_streak(x0, x0 + f * (12 + 18 * easeOut(k)), y + 14, 4 * W, [196, 184, 160], [255, 240, 210], A * 0.5 * fade);
    } else {
      ea2_crescent(r.centerx + f * 14, r.top + 26, 18, 6 * W, -70, -70 + 140 * easeOut(k), f, [222, 212, 188], [255, 250, 236], A * 0.9 * fade);
    }
  } else if ((kind === 'gnawer' && st === 'bite') || (kind === 'bonehound' && st === 'lunge')) {
    // jaw snap: two fang arcs closing on each other at the snout
    const k = clamp01(a.atkT / 0.14), fade = 1 - clamp01((a.atkT - 0.14) / 0.12);
    const hx = kind === 'gnawer' ? r.centerx + f * 20 : r.centerx + f * 26, hy = kind === 'gnawer' ? r.bottom - 11 : r.bottom - 24;
    const R = kind === 'gnawer' ? 11 : 14, cl = 70 * (1 - easeOut(k));
    ea2_crescent(hx, hy, R, 4 * W, -150, -150 + 100 + cl * 0.2, f, [240, 232, 214], [255, 255, 255], A * fade);
    ea2_crescent(hx, hy, R, 4 * W, 150, 150 - 100 - cl * 0.2, f, [240, 232, 214], [255, 255, 255], A * fade);
  }
}

function ea2_archerOver(en, a, r, f) {
  const st = en.state;
  if (st === 'windup' && (en.volley || 1) > 1) {
    // volley: two more arrows fanned off the string (the art draws the centre one)
    const q = clamp01((en.state_t || 0) / ((en.t && en.t.windup) || 0.7));
    const jx = Math.trunc(Math.sin((en.state_t || 0) * 70) * 2 * q), tilt = -f * Math.trunc(4 * q);
    const shx = r.centerx + jx + f * 4 + tilt, shy = r.top + 8 + 18;
    const pull = Math.trunc(12 * easeOut(q)), bowX = shx + f * 12;
    const smx = bowX - f * (3 + pull), L = 11 + pull, spread = tuneOr('ep_volley_spread', 9) * 1.4 * easeOut(Math.min(1, q * 1.5));
    const al = 255 * Math.min(1, q * 3);
    ea2_arrow(smx, shy, -spread, L, f, al);
    ea2_arrow(smx, shy, spread, L, f, al);
  } else if (a.atkT < 0.4 && (st === 'attack' || st === 'recover')) {
    // release: the string thrums and the bow hand kicks
    const tilt = st === 'attack' ? 4 : 2, shx = r.centerx + f * (4 + tilt), shy = r.top + 26;
    const bowX = shx + f * 12, dec = 1 - a.atkT / 0.4, vib = Math.sin(a.atkT * 110) * 4 * dec * dec;
    G.strokeStyle = rgba([255, 244, 220], 220 * dec); G.lineWidth = 1; G.lineCap = 'butt';
    G.beginPath(); G.moveTo(bowX - f * 3, shy - 15); G.lineTo(bowX - f * 3 + f * vib, shy); G.lineTo(bowX - f * 3, shy + 15); G.stroke();
    if (a.atkT < 0.12) ea2_glint(bowX + f * 8, shy, 7 * (1 - a.atkT / 0.12), [255, 236, 200], 230);
  }
}

/** Every enemy but the bosses is drawn at tune.enemy_scale: about the feet, the ceiling or the middle of a flyer. */
function ea2_draw(en, orig, cam) {
  const s = tuneOr('enemy_scale', 1);
  if (en.__ea2big || !en.rect || ea2_isBoss(en) || s === 1) return ea2_drawPose(en, orig, cam);
  const r = en.rect, x = r.centerx - cam, hang = en.state === 'hang' || en.state === 'tremble';
  const y = ea2_FLY.has(en.kind) ? r.centery : hang ? r.top : r.bottom;
  en.__ea2big = true; G.save(); G.translate(x, y); G.scale(s, s); G.translate(-x, -y);
  try { return ea2_drawPose(en, orig, cam); } finally { G.restore(); en.__ea2big = false; }
}
/** The wrapped draw: feet-pivot transform around the original draw. */
function ea2_drawPose(en, orig, cam) {
  if (en.__ea2in || !en.rect || en.rm_sentinel || en.rect.x < -9000) return orig.call(en, cam);
  const a = ea2_state(en);
  if (!a.hooked) ea2_step(en, a, 1 / 60, null);
  const r = en.rect, boss = ea2_isBoss(en), fly = ea2_FLY.has(en.kind);
  const f = (en.facing || 1) >= 0 ? 1 : -1;
  const st = en.state, t = en.state_t || 0, kind = en.kind;
  const hang = st === 'hang' || st === 'tremble';
  const px = r.centerx - cam;
  const py = fly ? r.centery : hang ? r.top : r.bottom;
  let sx = 1 - a.s * 0.7, sy = 1 + a.s, rot = 0, tx = 0, ty = 0;
  const idleAmt = tuneOr('ea2_idle_amt', 1);
  const calm = !(ea2_WINDUP.has(st) || ea2_ATTACK.has(st) || st === 'stagger');
  if (calm && !boss) {
    // idle loop: per-kind breathing (feet-pivot scale), sway and style twitches
    const P = EA2_IDLE[kind] || EA2_IDLE_DEF, T = a.t + a.ph0, damp = idleAmt * (1 - 0.55 * a.walk);
    let b = Math.sin(T * P[0]);
    if (P[4] === 2) b = b + 0.45 * Math.max(0, Math.sin(T * P[0] * 2)) ** 6;          // sob hitch on the in-breath
    else if (P[4] === 3) b = Math.abs(Math.sin(T * P[0] * 0.5)) * 2 - 1;              // panting
    sy *= 1 + P[1] * b * damp; sx *= 1 - P[1] * 0.55 * b * damp;
    let sway = Math.sin(T * P[3]) * P[2];
    if (P[4] === 4) sway += f * P[2] * 0.6 * (0.5 + 0.5 * Math.sin(T * P[3] * 0.5));    // head-heavy forward loll
    if (P[4] === 1) sway += Math.sin(T * 47) * 0.035 * Math.max(0, Math.sin(T * 0.9 + a.ph0)) ** 10; // bone rattle burst
    rot += sway * damp;
  }
  if (fly) {
    ty += Math.sin(a.t * 3.1 + r.x * 0.01) * tuneOr('ea2_fly_bob', 3);
    if (calm) { const b = Math.sin((a.t + a.ph0) * 5.2) * 0.06 * idleAmt; sx *= 1 + b; sy *= 1 - b * 0.7; }
    if (st === 'windup') {             // wisp gathers itself before the dive: shrinks, then swells
      const q = clamp01(t / ea2_wuLen(en)), c = q < 0.75 ? -0.18 * easeOut(q / 0.75) : -0.18 + 0.4 * (q - 0.75) / 0.25;
      sx *= 1 + c; sy *= 1 + c;
    }
    if (st === 'stagger' || a.hitK > 0) { sx *= 1 + 0.2 * a.hitK; sy *= 1 - 0.2 * a.hitK; tx += a.recoilDir * a.shove * a.shove * tuneOr('ea2_hit_shove', 5); }
  } else if (!boss) {
    rot += a.lean + a.recoilDir * a.recoil * a.recoil * tuneOr('ea2_recoil_tilt', 0.22);
    // walk bob: body dips on each footfall
    if (!hang) {
      ty -= Math.abs(Math.sin(a.phase)) * a.walk * tuneOr('ea2_walk_bob', 2);
      const wq = Math.cos(a.phase * 2) * a.walk * 0.025;
      sy += wq; sx -= wq * 0.6;
    }
    if (hang) {
      if (st === 'tremble') { const q = clamp01(t / 0.6); sy *= 1 + 0.08 * q; tx += Math.sin(a.t * 90) * 1.5 * q; }
    } else if (ea2_WINDUP.has(st)) {
      const P = EA2_WU[kind] || EA2_WU_DEF, an = tuneOr('ea2_anticipation', 0.12) / 0.12;
      const base = (en.t && en.t.windup) || ea2_wuLen(en);
      const q = clamp01(t / (en.delayed ? base : ea2_wuLen(en))), e = easeOut(q);
      // last 15%: a small extra cock before the release
      const cock = q > 0.85 ? (q - 0.85) / 0.15 : 0;
      const cr = P[0] * an * (e + 0.25 * cock);
      sy *= 1 - cr + P[2] * e; sx *= 1 + cr * 0.7 - P[2] * 0.5 * e;
      rot -= f * P[1] * an * (e + 0.2 * cock);
      if (a.combo) rot += f * 0.14 * (1 - e) * (1 - e);           // follow-up: still leaning into the last swing
      if (P[3]) tx += Math.sin(a.t * 63) * P[3] * 1.2 * e;
      if (en.delayed && t > base) {
        // held windup: frozen at the top, trembling harder the longer it holds
        const hold = clamp01((t - base) / Math.max(0.05, ea2_wuLen(en) - base)), m = tuneOr('ea2_hold_tremble', 1.6);
        tx += Math.sin(a.t * 83) * m * (0.6 + 0.8 * hold);
        rot += Math.sin(a.t * 71) * 0.012 * (1 + hold);
        sy *= 1 - 0.03 * hold; rot -= f * 0.04 * hold;
      }
      if (en.antiair && kind !== 'archer') { sy *= 1.04; rot -= f * 0.05 * e; }
    } else if (ea2_ATTACK.has(st)) {
      const p = clamp01(a.atkT / 0.16);
      if (kind === 'archer') {
        // release recoil: lean back, bow hand kicks
      } else if (kind === 'gnawer' || kind === 'bonehound') {
        // leap: stretch along the jump and pitch with the arc
        const sp = clamp(Math.abs(a.vx) / 500, 0, 1);
        sx *= 1 + 0.16 * sp; sy *= 1 - 0.1 * sp;
        rot += f * clamp(a.vy / 700, -0.45, 0.45);
      } else {
        const ln = tuneOr('ea2_lunge', 0.14) * (1 - p) * (kind === 'knight' ? 1.3 : 1);
        sx *= 1 + ln; sy *= 1 - ln * 0.45;
        tx += f * ln * 30;
        rot += f * ln * 0.6;
        if (kind === 'knight' && p >= 1) { sy *= 0.96; sx *= 1.03; }   // axe lands: weight drops
        if (en.antiair) rot -= f * 0.08 * (1 - p);
      }
    }
    if (kind === 'archer' && a.atkT < 0.45 && (st === 'attack' || st === 'recover')) {
      const k = 1 - a.atkT / 0.45, rc = tuneOr('ea2_bow_recoil', 0.16) * k * k;
      rot -= f * rc; tx -= f * 6 * rc / 0.16 * 0.5;
    }
    if (st === 'recover' && a.settle > 0 && kind !== 'archer') {
      // follow-through: still carried forward by the swing, settling back with a soft dip
      const s = a.settle * tuneOr('ea2_settle', 1), hv = kind === 'knight' ? 1.6 : 1;
      rot += f * 0.09 * hv * s * s;
      sy *= 1 - 0.05 * hv * Math.sin(a.settle * Math.PI); sx *= 1 + 0.03 * hv * Math.sin(a.settle * Math.PI);
    }
    if (st === 'stagger') rot += a.recoilDir * 0.12 * (1 - clamp01(t / 0.3));
    if (a.hitK > 0) {
      const h = a.hitK * a.hitK * tuneOr('ea2_hit_squash', 0.14) * (a.heavy ? 1.6 : 1);
      sx *= 1 + h; sy *= 1 - h * 0.8;
    }
    tx += a.recoilDir * a.shove * a.shove * tuneOr('ea2_hit_shove', 5);
  } else if (ea2_WINDUP.has(st)) {
    const m = tuneOr('ea2_boss_squash', 0.04);
    sy *= 1 - m * 0.6; sx *= 1 + m * 0.4;
  }
  if (!boss) {
    rot = ea2_blend('rot', rot, a); tx = ea2_blend('tx', tx, a); sx = ea2_blend('sx', sx, a) * (0.35 + 0.65 * easeOut(a.turnK)); sy = ea2_blend('sy', sy, a);
  }
  en.__ea2in = true;
  a.base = G.getTransform();
  const prevCur = ea2_cur;
  ea2_cur = en;
  G.save();
  try {
    G.translate(px + tx, py + ty);
    if (fly && (Math.abs(a.vx) + Math.abs(a.vy)) > 40) {
      // stretch along velocity
      const ang = Math.atan2(a.vy, a.vx);
      const k = clamp(Math.hypot(a.vx, a.vy) / 600, 0, 1) * tuneOr('ea2_fly_stretch', 0.3);
      G.rotate(ang); G.scale(1 + k, 1 - k * 0.5); G.rotate(-ang);
    }
    if (rot) G.rotate(rot);
    G.scale(sx, sy);
    G.translate(-px, -py);
    if (!boss && ((kind === 'bonehound' && st === 'lunge') || (kind === 'gnawer' && st === 'bite') || (kind === 'wisp' && st === 'dive'))) {
      const sr = ea2_tmpR; sr.x = r.x - cam; sr.y = r.y; sr.w = r.w; sr.h = r.h;
      ea2_speedLines(sr, a.vx >= 0 ? 1 : -1, clamp(Math.hypot(a.vx, a.vy) / 500, 0, 1), kind === 'wisp' ? [255, 170, 110] : [200, 190, 175]);
    }
    orig.call(en, cam);
    if (!boss && !hang) {
      const sr = ea2_tmpR; sr.x = r.x - cam; sr.y = r.y; sr.w = r.w; sr.h = r.h;
      ea2_over(en, a, sr, f);
    }
  } finally {
    G.restore();
    ea2_cur = prevCur;
    en.__ea2in = false;
  }
  if (a.glow > 0) {
    const rad = Math.max(r.w, r.h) * (boss ? 0.6 : 0.9);
    glowAdd(px, r.centery + ty, rad, [255, 236, 210], a.glow * (boss ? 0.35 : 0.55));
  }
}
const ea2_tmpR = new R(0, 0, 1, 1);

function ea2_wrapProto(C) {
  if (typeof C !== 'function' || !C.prototype) return;
  const p = C.prototype;
  if (!Object.prototype.hasOwnProperty.call(p, 'draw') || typeof p.draw !== 'function' || p.draw.__ea2) return;
  const orig = p.draw;
  const w = function (cam) { return ea2_draw(this, orig, cam); };
  w.__ea2 = true; w.__orig = orig;
  p.draw = w;
}
function ea2_wrapInstance(en) {
  if (!en || typeof en.draw !== 'function' || en.draw.__ea2 || !en.rect) return;
  const orig = en.draw;
  const w = function (cam) { return ea2_draw(this, orig, cam); };
  w.__ea2 = true; w.__orig = orig;
  en.draw = w;
}

// Hurt flash for the enemies2.js roster: ~70% white over each tone (bible §9) instead of opaque white.
function e2_c(color, flash) { return flash ? lerpCol(color, e2_COL.WHITE, typeof EV_FLASH === 'number' ? EV_FLASH : 0.7) : color; }

// V2 art (enemy_art.js): the Gnawer's ground pose is redrawn there (hanging pose unchanged).
try {
  if (typeof ev_gnawerGround === 'function' && !e2_Gnawer.prototype.drawGround.__ev) {
    const g = function (r, fl) { ev_gnawerGround(this, r, fl); };
    g.__ev = true; e2_Gnawer.prototype.drawGround = g;
  }
} catch (e) { /* enemies2.js not loaded */ }
// V2b art (enemy_art.js): Censer Bearer, Lantern Widow and Bonehound are redrawn there. The
// class draw() is replaced before the ea2 wrap below, so the animator still wraps the new art.
[[() => e2_Censer, () => ev_censer], [() => e2_Lantern, () => ev_lantern], [() => e2_Bonehound, () => ev_bonehound]].forEach(([C, D]) => {
  try {
    const cls = C(), fn = D();
    if (typeof fn !== 'function' || cls.prototype.draw.__ev) return;
    const d = function (cam) { fn(this, this.rect.move(-cam, 0), this.flash > 0); };
    d.__ev = true; cls.prototype.draw = d;
  } catch (e) { /* enemies2.js / enemy_art.js not loaded */ }
});
// figures catalogue: an elite Gnawer next to the elite Hollow (debug scene only)
try {
  if (typeof EXTRA_FIGURES !== 'undefined' && typeof rm_makeElite === 'function') {
    EXTRA_FIGURES.push({ name: 'Ashen Gnawer (elite)', make: () => { const en = rm_makeElite(new e2_Gnawer(0, 150, 1, null, false)); en.state = 'idle'; return en; } });
  }
} catch (e) { /* not available */ }

// class bindings live in the shared global lexical scope; guard each (a file may fail to load)
[
  () => Enemy, () => Wisp, () => Reassembler, () => PyrePriest, () => Mourner, () => KilnMatron,
  () => e2_Gnawer, () => e2_Censer, () => e2_Lantern, () => e2_Bonehound,
  () => bs_Bellwarden, () => bs_EmberRoot,
].forEach(get => { try { ea2_wrapProto(get()); } catch (e) { /* class not loaded */ } });

// ---------------------------------------------------------------- death: collapse ghost + bone shards
function ea2_drawGhost(gh, cam) {
  const en = gh.en, p = clamp01(gh.t / tuneOr('ea2_ghost_time', 0.4));
  const r = en.rect, px = r.centerx - cam, py = r.bottom;
  const ea = easeOut(p);
  G.save();
  try {
    G.globalAlpha = Math.max(0, 1 - p) * 0.85;
    G.translate(px + gh.dir * 6 * ea, py);
    G.rotate(-gh.dir * 0.35 * ea);
    G.scale(1 + 0.35 * ea, 1 - 0.75 * ea);
    G.translate(-px, -py);
    en.__ea2in = true;
    const fl = en.flash; en.flash = p < 0.25 ? 1 : 0;
    try { en.draw(cam); } finally { en.flash = fl; en.__ea2in = false; }
  } catch (e) { gh.t = 99; } finally { G.restore(); }
  if (p < 0.6) glowAdd(px, py - r.h * 0.4 * (1 - ea), r.w * 1.2, [120, 90, 160], (0.6 - p));
}

// Fixed pool of shards (no per-frame allocation): x,y world; floor y; spin; length; colour; skull flag
const EA2_SHARD_MAX = 64;
const ea2_shards = [];
for (let i = 0; i < EA2_SHARD_MAX; i++) ea2_shards.push({ on: false, x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, L: 0, w: 0, floor: 0, t: 0, col: EA2_BONE, skull: false, rest: false });
let ea2_shardNext = 0;
let ea2_floorY = null;

/** Throws `n` bone/cloth/iron pieces out of en's body (cosmetic: vrand only). */
function ea2_burstShards(en, n, power) {
  if (!en || !en.rect || n <= 0) return;
  const r = en.rect, cols = EA2_SHARD_COL[en.kind] || EA2_SHARD_COL.hollow, fly = ea2_FLY.has(en.kind);
  const a = en.ea2, dir = a ? -a.recoilDir : 0;
  const floor = fly && ea2_floorY !== null ? ea2_floorY : r.bottom;
  for (let i = 0; i < n; i++) {
    const s = ea2_shards[ea2_shardNext]; ea2_shardNext = (ea2_shardNext + 1) % EA2_SHARD_MAX;
    s.on = true; s.rest = false; s.t = 0; s.floor = floor;
    s.skull = i === 0 && EA2_SKULL.has(en.kind);
    s.x = r.centerx + vuniform(-r.w * 0.35, r.w * 0.35);
    s.y = s.skull ? r.top + 8 : r.top + vuniform(r.h * 0.2, r.h * 0.85);
    s.vx = (vuniform(-140, 140) - dir * 90) * power; s.vy = vuniform(-330, -140) * power;
    s.a = vuniform(0, 6.28); s.va = vuniform(-14, 14);
    s.L = s.skull ? 0 : vuniform(5, 11); s.w = vuniform(2, 3.2);
    s.col = s.skull ? cols[0] : cols[i % cols.length];
  }
}

function ea2_stepShards(dt) {
  const life = tuneOr('ea2_shard_life', 1.3), g = 900;
  for (let i = 0; i < EA2_SHARD_MAX; i++) {
    const s = ea2_shards[i]; if (!s.on) continue;
    s.t += dt;
    if (s.t > life) { s.on = false; continue; }
    if (s.rest) continue;
    s.vy += g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.va * dt;
    const bottom = s.floor - (s.skull ? 4 : s.w * 0.5);
    if (s.y > bottom) {
      s.y = bottom;
      if (s.vy < 90) { s.vy = 0; s.vx *= 0.8; s.va = s.skull ? s.vx / 4 : s.va * 0.5; if (Math.abs(s.vx) < 8) { s.rest = true; if (!s.skull) s.a = Math.round(s.a / Math.PI) * Math.PI + 0.15; } }
      else { s.vy *= -0.38; s.vx *= 0.62; s.va *= -0.6; }
    }
  }
}

function ea2_drawShards(cam) {
  const life = tuneOr('ea2_shard_life', 1.3);
  for (let i = 0; i < EA2_SHARD_MAX; i++) {
    const s = ea2_shards[i]; if (!s.on) continue;
    const al = 255 * Math.min(1, (life - s.t) / 0.35), x = s.x - cam, y = s.y;
    if (s.skull) {
      G.save(); G.translate(x, y); G.rotate(s.a);
      circle(s.col, 0, -1, 4.5, 0, al); rect(s.col, -3, 1, 6, 3.5, 0, 1, al);
      circle([18, 14, 20], 1.6, -1, 1.4, 0, al); circle([18, 14, 20], -1.6, -1, 1.4, 0, al);
      G.restore();
    } else {
      const c = Math.cos(s.a) * s.L * 0.5, sn = Math.sin(s.a) * s.L * 0.5;
      G.strokeStyle = rgba(s.col, al); G.lineWidth = s.w; G.lineCap = 'round';
      G.beginPath(); G.moveTo(x - c, y - sn); G.lineTo(x + c, y + sn); G.stroke();
      circle(s.col, x - c, y - sn, s.w * 0.75, 0, al); circle(s.col, x + c, y + sn, s.w * 0.75, 0, al);
    }
  }
}

function ea2_clearShards() { for (let i = 0; i < EA2_SHARD_MAX; i++) ea2_shards[i].on = false; }

on('roomEnter', () => { ea2_ghosts = []; ea2_prev = []; ea2_clearShards(); });
const ea2_now = new Set(); // reused each step
on('runStart', () => { ea2_ghosts = []; ea2_prev = []; ea2_clearShards(); });

on('update', (g, dt) => {
  const p = g.player || null;
  ea2_floorY = g.room && typeof g.room.floor_y === 'number' ? g.room.floor_y : null;
  const now = ea2_now; now.clear(); for (const en of g.enemies) now.add(en);
  for (const en of ea2_prev) {
    if (!now.has(en) && en.hp <= 0 && en.rect && !en.rm_sentinel && !ea2_isBoss(en) && typeof en.draw === 'function') {
      const d = p ? (en.rect.centerx >= p.rect.centerx ? 1 : -1) : 1;
      if (ea2_ghosts.length < 12) ea2_ghosts.push({ en, t: 0, dir: -d });
      if (en.ea2) en.ea2.recoilDir = d;
      ea2_burstShards(en, Math.round(tuneOr('ea2_shards', 8)) + (en.kind === 'knight' ? 2 : 0), en.kind === 'wisp' ? 0.6 : 1);
    }
  }
  for (const en of g.enemies) {
    if (!en || !en.rect || en.rm_sentinel) continue;
    ea2_wrapInstance(en);
    const a = ea2_state(en);
    a.hooked = true;
    ea2_step(en, a, dt, p);
  }
  ea2_prev.length = 0; for (const en of g.enemies) ea2_prev.push(en);
  const life = tuneOr('ea2_ghost_time', 0.4);
  for (const gh of ea2_ghosts) gh.t += dt;
  keepIf(ea2_ghosts, gh => gh.t < life);
  ea2_stepShards(dt);
});

on('drawBack', (g, cam) => { for (const gh of ea2_ghosts) ea2_drawGhost(gh, cam); ea2_drawShards(cam); });
