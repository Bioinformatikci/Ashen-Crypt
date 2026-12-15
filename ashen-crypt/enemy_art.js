// PROTOTYPE - NOT FOR PRODUCTION
// Question: Pygame sürümünün dövüş hissi ve Ash Echo döngüsü tarayıcıda, ayarlanabilir değerlerle aynı şekilde çalışıyor mu?
// Date: 2026-11-18
'use strict';
// Port of enemy_art.py (Ash Wisp, Reassembler, Pyre Priest, Mourner, flame pillar) and the
// draw() methods of boss.py (SlagDrop, Shockwave, KilnMatron). All coords are SCREEN coords
// unless noted. Draws only through gfx.js primitives on G.
// Telegraph colour language: white eye = normal attack, orange eye = heavy / rising,
// translucent red ground area = area attack.

const EA = {
  ASH: [74, 66, 78], ASH_DARK: [36, 31, 40], ASH_LIGHT: [122, 112, 120], SOOT: [18, 14, 20],
  BONE: [222, 212, 188], BONE_SHADE: [150, 138, 118], EMBER: [255, 140, 60], EMBER_HOT: [255, 214, 130],
  CRIMSON: [96, 26, 34], CRIMSON_DARK: [58, 18, 26], IRON: [88, 82, 84], IRON_RIM: [146, 134, 116],
  EYE_IDLE: [210, 84, 48], EYE_WHITE: [255, 250, 236], EYE_ORANGE: [255, 150, 36], EYE_HOT: [255, 120, 70],
  WHITE: [255, 255, 255],
};
const KILN = { BODY: [120, 74, 52], DARK: [78, 46, 34], EDGE: [160, 104, 70], DANGER: [255, 70, 50] };

// ---------------------------------------------------------------- helpers
function ea_same(a, b) { return a[0] === b[0] && a[1] === b[1] && a[2] === b[2]; }

/** _eye: dot, with a glow when it is a telegraph colour (white / orange). */
function ea_eye(x, y, color, r = 2) {
  if (ea_same(color, EA.EYE_WHITE) || ea_same(color, EA.EYE_ORANGE)) glowAlpha(x, y, r * 5, color, 120);
  circle(color, Math.trunc(x), Math.trunc(y), r);
}

/** eye_color: windup → white (or orange if heavy), else idle. */
function ea_eyeColor(state, heavy = false) {
  if (state === 'windup') return heavy ? EA.EYE_ORANGE : EA.EYE_WHITE;
  return EA.EYE_IDLE;
}

/** hp_bar: thin bar above the rect, hidden at full / zero hp. */
function ea_hpBar(r, ratio) {
  if (ratio >= 1 || ratio <= 0) return;
  const w = Math.max(30, r.w);
  const x = r.centerx - Math.floor(w / 2), y = r.top - 11;
  rect(EA.SOOT, x - 1, y - 1, w + 2, 5);
  rect([200, 50, 60], x, y, Math.trunc(w * ratio), 3);
}

/** Hurt flash (bible §9): ~70% white over the sprite, not an opaque silhouette. */
const EV_FLASH = 0.7;
function ea_c(color, flash) { return flash ? lerpCol(color, EA.WHITE, EV_FLASH) : color; }

/** Tiny seeded PRNG (mulberry32) standing in for random.Random(seed). */
function ea_rng(seed) {
  let s = (Math.trunc(seed) ^ 0x9E3779B9) | 0;
  const next = () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    uniform: (a, b) => a + (b - a) * next(),
    randint: (a, b) => a + Math.floor(next() * (b - a + 1)),
  };
}

// ---------------------------------------------------------------- Ash Wisp
/** r: screen rect. trail: [x,y] movement dir. target: dive target [x,y] during windup, or null. */
function drawWisp_v05(r, state, stateT, flash, hpRatio, time, trail = [0, -1], target = null) {
  let cx = r.centerx, cy = r.centery;
  if (state === 'stunned') {
    // ash lump smashed into the ground: dim, flat, smoking
    const base = r.bottom;
    ellipse(ea_c(EA.ASH_DARK, flash), cx - 15, base - 12, 30, 12);
    ellipse(ea_c(EA.ASH, flash), cx - 11, base - 15, 22, 10);
    circle([120, 60, 40], cx, base - 9, 3);
    for (let i = 0; i < 3; i++) {
      const k = (((stateT * 1.4 + i / 3) % 1) + 1) % 1;
      circle([70, 64, 72], Math.trunc(cx + Math.sin(k * 6 + i) * 5), Math.trunc(base - 16 - k * 22),
        Math.max(1, Math.trunc(4 * (1 - k))));
    }
    ea_hpBar(r, hpRatio);
    return;
  }

  if (state === 'windup') {
    cx += vrandint(-2, 2);
    cy += vrandint(-2, 2);
    if (target) {                                   // dive path: thin dashed line
      const tx = target[0], ty = target[1];
      const dx = tx - cx, dy = ty - cy;
      const d = Math.hypot(dx, dy) || 1;
      const ux = dx / d, uy = dy / d;
      const seg = 10;
      const prog = Math.min(1.0, stateT / 0.55);
      const n = Math.trunc((d + 60) / seg);
      for (let i = 0; i < n; i += 2) {
        const a = [cx + ux * i * seg, cy + uy * i * seg];
        const b = [cx + ux * (i + 1) * seg, cy + uy * (i + 1) * seg];
        line(i * seg < (d + 60) * prog ? [255, 225, 205] : [120, 96, 92], a, b, 1);
      }
      circle([255, 225, 205], Math.trunc(tx), Math.trunc(ty), Math.trunc(8 + 6 * (1 - prog)), 1);
    }
  }

  // tail (ash wisps trailing opposite to movement)
  const tx = -trail[0], ty = -trail[1];
  for (let i = 1; i < 5; i++) {
    const wob = Math.sin(time * 9 + i) * 3;
    const px = cx + tx * i * 6 + (-ty) * wob;
    const py = cy + ty * i * 6 + tx * wob + 3;
    circle(ea_c([90 - i * 10, 70 - i * 8, 74 - i * 8], flash), Math.trunc(px), Math.trunc(py), Math.trunc(8 - i * 1.5));
  }

  const flick = 0.8 + 0.2 * Math.sin(time * 17) + vuniform(-0.05, 0.05);
  glowAlpha(cx, cy, 22 * flick, EA.EMBER, state !== 'windup' ? 110 : 170);
  circle(ea_c(EA.ASH, flash), cx, cy, 10);
  circle(ea_c(EA.SOOT, flash), cx, cy, 10, 2);
  circle(ea_c(EA.EMBER, flash), cx, cy + 3, 4);
  circle(ea_c(EA.EMBER_HOT, flash), cx, cy + 3, 2);
  const ec = ea_eyeColor(state);
  ea_eye(cx - 4, cy - 3, ec, 2);
  ea_eye(cx + 4, cy - 3, ec, 2);
  ea_hpBar(r, hpRatio);
}

// ---------------------------------------------------------------- Reassembler
const EA_PILE_BONES = [[-12, -3, 10, -6], [-4, -2, 13, -1], [-14, -5, -2, -9], [2, -6, 14, -10],
  [-8, -8, 6, -11], [-10, -1, -16, -6], [6, -1, 15, -4]];

function drawReassembler_v05(r, facing, state, stateT, windup, flash, hpRatio, pileLeft = null) {
  const cx = r.centerx;
  if (state === 'pile') {
    let shake = 0.0;
    if (pileLeft !== null && pileLeft !== undefined && pileLeft < 1.0) shake = (1.0 - pileLeft) * 3 + 1;
    const ox = Math.trunc(Math.sin(stateT * 55) * shake);
    const base = r.bottom;
    ellipse(EA.ASH_DARK, cx - 20, base - 8, 40, 9);
    for (const [x0, y0, x1, y1] of EA_PILE_BONES) {
      const jy = Math.trunc(Math.sin(stateT * 47 + x0) * shake * 0.6);
      const a = [cx + x0 + ox, base + y0 + jy];
      const b = [cx + x1 + ox, base + y1 + jy];
      line(ea_c(EA.BONE_SHADE, flash), a, b, 3);
      circle(ea_c(EA.BONE, flash), a[0], a[1], 2);
      circle(ea_c(EA.BONE, flash), b[0], b[1], 2);
    }
    const sx = cx + 4 + ox, sy = base - 16;
    circle(ea_c(EA.BONE, flash), sx, sy, 7);
    rect(ea_c(EA.BONE, flash), sx - 4, sy + 3, 8, 5);
    if (shake) {                                    // rising warning: orange eye + embers
      ea_eye(sx + 2 * facing, sy, EA.EYE_ORANGE, 2);
      if (Math.trunc(stateT * 12) % 2 === 0) {
        for (let i = 0; i < EA_PILE_BONES.length; i += 2) {
          const [x0, y0] = EA_PILE_BONES[i];
          circle(EA.EMBER, cx + x0 + ox, base + y0, 2);
        }
      }
    } else {
      circle(EA.SOOT, sx + 2 * facing, sy, 2);
    }
    return;
  }

  const top = r.top;
  const bone = ea_c(EA.BONE, flash);
  const shade = ea_c(EA.BONE_SHADE, flash);
  const phase = r.x * 0.16;
  const walk = state === 'chase' ? Math.sin(phase) : 0.0;
  const hip = [cx, top + 32];
  const cap = typeof ea2_capsule === 'function' ? ea2_capsule : null;
  // chunky bone: shaft + knobbed ends (falls back to a line)
  const boneSeg = (a, b, col, w) => {
    if (!cap) { line(col, a, b, w); return; }
    cap(a, b, w * 0.75, w * 0.6, col);
    circle(col, a[0], a[1], w * 0.95); circle(col, b[0], b[1], w * 0.85);
  };
  if (cap && typeof ea2_gait === 'function') {
    const gait = ea2_gait(stateT, state);
    for (const s of [-facing, facing]) {            // legs: IK knees, far leg darker
      const h = [cx + s * 2, hip[1]];
      const foot = ea2_footPos(cx, r.bottom - 1, s, facing, 4, 8, 4, gait);
      const knee = ea2_ik(h, foot, 9.5, 9.5, facing);
      const col = s === facing ? shade : ea_c(scaleCol(EA.BONE_SHADE, 0.7), flash);
      boneSeg(h, knee, col, 3); boneSeg(knee, foot, col, 3);
      poly(col, [[foot[0] - facing * 3, foot[1] - 3], [foot[0] + facing * 6, foot[1] - 1], [foot[0] + facing * 6, foot[1] + 1], [foot[0] - facing * 3, foot[1] + 1]]);
      circle(EA.EMBER, knee[0], knee[1], 2);
    }
  } else {
    for (const s of [-1, 1]) {                        // legs
      const knee = [cx + s * 3 + Math.trunc(walk * 5 * s), top + 41];
      const foot = [cx + s * 5 + Math.trunc(walk * 8 * s), r.bottom];
      line(shade, hip, knee, 3);
      line(shade, knee, foot, 3);
      circle(EA.EMBER, knee[0], knee[1], 2);
    }
  }
  boneSeg([cx, top + 15], hip, bone, 3);            // spine
  for (let i = 0; i < 3; i++) {                     // ribs
    const y = top + 18 + i * 4;
    const w = 9 - i * 2;
    arc(bone, cx - w, y - 2, w * 2, 7, Math.PI, Math.PI * 2, 2);
  }
  rect(shade, cx - 6, hip[1] - 2, 12, 4);
  // arm + bone club
  const sh = [cx + facing * 3, top + 18];
  let hand;
  if (state === 'windup') {
    const k = Math.min(1.0, stateT / Math.max(0.01, windup));
    hand = [cx - facing * (6 + 6 * k), top + 6 - 4 * k];
  } else if (state === 'attack') {
    hand = [cx + facing * 22, top + 22];
  } else {
    hand = [cx + facing * 9, top + 30];
  }
  const clubEnd = [hand[0] + (hand[0] - sh[0]) * 0.9, hand[1] + (hand[1] - sh[1]) * 0.9];
  if (cap) {
    const elbow = typeof ea2_ik === 'function' ? ea2_ik(sh, hand, 11, 11, -facing) : [(sh[0] + hand[0]) / 2, (sh[1] + hand[1]) / 2];
    boneSeg(sh, elbow, bone, 3); boneSeg(elbow, hand, bone, 2.6);
    circle(EA.EMBER, sh[0], sh[1], 2);
    cap(hand, clubEnd, 2.2, 4.4, shade);
  } else {
    line(bone, sh, hand, 3);
    circle(EA.EMBER, sh[0], sh[1], 2);
    line(shade, hand, clubEnd, 4);
  }
  circle(bone, Math.trunc(clubEnd[0]), Math.trunc(clubEnd[1]), 3);
  // skull (cracked, jaw on backwards)
  const hx = cx + facing * 2, hy = top + 8;
  circle(bone, hx, hy, 8);
  rect(bone, hx - 5, hy + 4, 10, 5);
  line(EA.SOOT, [hx - facing * 3, hy - 7], [hx - facing * 1, hy - 1], 1);
  circle(EA.SOOT, hx + facing * 3, hy, 3);
  ea_eye(hx + facing * 3, hy, ea_eyeColor(state), 2);
  ea_hpBar(r, hpRatio);
}

// ---------------------------------------------------------------- Pyre Priest
function drawPriest_v05(r, facing, state, stateT, flash, hpRatio, time, fade = 1) {
  if (fade < 1.0) {
    G.save();
    G.globalAlpha = Math.max(0.0, fade);
    drawPriest_v05(r, facing, state, stateT, flash, 0, time, 1);
    G.restore();
    ea_hpBar(r, hpRatio);
    return;
  }
  const cx = r.centerx, top = r.top, bot = r.bottom;
  const robe = ea_c(EA.CRIMSON, flash);
  const sway = Math.trunc(Math.sin(time * 2.2) * 1.5);
  const pts = [[cx - 7, top + 14], [cx + 7, top + 14],
    [cx + Math.floor(r.w / 2) + 3 + sway, bot], [cx - Math.floor(r.w / 2) - 3 + sway, bot]];
  poly(robe, pts);
  poly(ea_c(EA.CRIMSON_DARK, flash), [[cx - 2, top + 16], [cx + 2, top + 16], [cx + 5 + sway, bot], [cx - 5 + sway, bot]]);
  line(ea_c(EA.EMBER, flash), pts[3], pts[2], 2);  // ember-embroidered hem
  for (let i = 0; i < 4; i++) {                     // ash stains
    const x = cx - 10 + i * 7 + sway;
    line(ea_c(EA.ASH_DARK, flash), [x, bot - 2], [x + 2, bot - 9], 1);
  }
  // hood
  const hx = cx + facing * 2;
  poly(ea_c(EA.CRIMSON_DARK, flash), [[hx - 9, top + 18], [hx - 7, top + 4], [hx + facing * 2, top - 3],
    [hx + 8, top + 5], [hx + 9, top + 18]]);
  ellipse(EA.SOOT, hx - 5 + facing * 2, top + 6, 10, 10);
  const casting = state === 'cast';
  const ec = state === 'blink' ? EA.EYE_WHITE : (casting ? EA.EYE_HOT : EA.EYE_IDLE);
  ea_eye(hx + facing * 1 - 2, top + 11, ec, 1);
  ea_eye(hx + facing * 1 + 2, top + 11, ec, 1);
  // staff + censer flame
  const sx = cx + facing * 13;
  const raise = casting ? 10 : 0;
  line(ea_c([90, 70, 60], flash), [sx, top + 2 - raise], [sx, bot], 3);
  line(ea_c(EA.ASH_LIGHT, flash), [sx - 4, top + 4 - raise], [sx + 4, top + 4 - raise], 2);
  line(robe, [cx + facing * 4, top + 20], [sx, top + 22 - raise], 4);   // arm
  const fl = 1 + 0.15 * Math.sin(time * 13) + (casting ? 0.6 : 0);
  const fx = sx, fy = top - 4 - raise;
  glowAlpha(fx, fy, 14 * fl, EA.EMBER, casting ? 150 : 90);
  circle(EA.EMBER, fx, fy, Math.trunc(4 * fl));
  circle(EA.EMBER_HOT, fx, fy, Math.max(1, Math.trunc(2 * fl)));
  ea_hpBar(r, hpRatio);
}

/** Teleport ash cloud. k: 0..1 progress. Stable per seed. */
function drawAshCloud(x, y, k, seed = 0) {
  const rnd = ea_rng(seed);
  for (let i = 0; i < 9; i++) {
    const a = rnd.uniform(0, Math.PI * 2);
    const d = rnd.uniform(4, 22) * (0.4 + k);
    const rad = Math.trunc(rnd.uniform(5, 10) * (1.2 - k * 0.6));
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d * 0.7 - k * 10;
    const v = 80 + rnd.randint(0, 30);
    circle([v, v, v], Math.trunc(px), Math.trunc(py), Math.max(1, rad));
  }
}

// ---------------------------------------------------------------- Mourner
function drawMourner_v05(r, facing, state, stateT, windup, flash, hpRatio, shield, time) {
  let cx = r.centerx;
  const top = r.top, bot = r.bottom;
  const jit = state === 'broken' ? vrandint(-1, 1) : 0;
  cx += jit;
  // legs
  if (typeof ea2_leg === 'function' && typeof ea2_gait === 'function') {
    const gait = ea2_gait(stateT, state);
    for (const s of [-facing, facing]) {             // heavy filled legs, short stride
      const col = s === facing ? ea_c(EA.ASH_DARK, flash) : ea_c(scaleCol(EA.ASH_DARK, 0.7), flash);
      const foot = ea2_footPos(cx, bot - 1, s, facing, 7, 5, 3, gait);
      ea2_leg([cx + s * 7, bot - 16], foot, 8.5, 8.5, facing, [5, 4.2, 3.4], col, null);
    }
  } else {
    for (const s of [-1, 1]) rect(ea_c(EA.ASH_DARK, flash), cx + s * 7 - 4, bot - 14, 8, 14);
  }
  // body (hunched, heavy)
  rect(ea_c(EA.ASH, flash), cx - 15, top + 14, 30, r.h - 26, 0, 8);
  // mourning veil: torn shroud over head and shoulders
  const hx = cx + facing * 5;
  const veil = [[hx - 12, top + 2], [hx + 10, top], [facing > 0 ? hx + 16 * facing : hx + 12, top + 12],
    [cx + 18, top + 30], [cx + 10, top + 36], [cx, top + 30], [cx - 10, top + 37], [cx - 18, top + 28]];
  poly(ea_c([52, 47, 58], flash), veil);
  for (let i = 0; i < 3; i++) {
    const x = cx - 12 + i * 10;
    line(ea_c(EA.ASH_DARK, flash), [x, top + 18], [x + 2, top + 34], 1);
  }
  ellipse(EA.SOOT, hx - 6 + facing * 3, top + 6, 13, 9);
  let ec = ea_eyeColor(state);
  if (state === 'broken') ec = [120, 60, 50];
  ea_eye(hx + facing * 4, top + 10, ec, 2);

  if (shield) {
    let off = state === 'windup' ? -6 : state === 'attack' ? 12 : 0;
    if (state === 'windup') off = Math.trunc(-6 * Math.min(1.0, stateT / Math.max(0.01, windup)));
    const sx = cx + facing * (16 + off) - (facing > 0 ? 0 : 14);
    const sr = new R(sx, top + 6, 14, r.h - 10);
    rectR(ea_c(EA.IRON, flash), sr, 0, 4);
    rectR(ea_c(EA.IRON_RIM, flash), sr, 2, 4);
    // teardrop emblem
    const ex = sr.centerx, ey = sr.centery - 4;
    circle([150, 70, 40], ex, ey + 4, 4);
    poly([150, 70, 40], [[ex - 3, ey + 2], [ex + 3, ey + 2], [ex, ey - 6]]);
    for (let i = 0; i < 3; i++) circle(EA.IRON_RIM, sr.centerx, sr.y + 6 + i * Math.floor((sr.h - 12) / 2), 1);
    // rear hand holds the shield
    line(ea_c(EA.ASH_LIGHT, flash), [cx, top + 26], [sr.centerx - facing * 6, top + 28], 4);
  } else {
    // shieldless: two bare bony hands reaching forward
    const reach = state === 'attack' ? 14 : 6;
    for (const dy of [22, 30]) {
      line(ea_c(EA.BONE_SHADE, flash), [cx + facing * 8, top + dy], [cx + facing * (14 + reach), top + dy + 2], 3);
    }
  }
  ea_hpBar(r, hpRatio);
}

function drawShieldShards_v05(x, y, k) {
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.6;
    const d = 10 + k * 40;
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d + k * k * 60;
    rect(EA.IRON_RIM, Math.trunc(px), Math.trunc(py), 5, 4);
  }
}

// ---------------------------------------------------------------- Flame pillar
function drawFlamePillar(x, groundY, t, tele, active, w, h) {
  x = Math.trunc(x); groundY = Math.trunc(groundY);
  if (t < tele) {                                   // red ground area (area attack)
    const k = t / tele;
    const rw = w + 18, rh = 16;
    const bx = x - Math.floor(rw / 2), by = groundY - Math.floor(rh / 2);
    ellipse([210, 30, 30], bx, by, rw, rh, 0, Math.trunc(60 + 80 * k));
    ellipse([255, 70, 50], bx, by, rw, rh, 2, 200);
    const iw = Math.max(4, Math.trunc(rw * (1 - k)));
    const ih = Math.max(3, Math.trunc(rh * (1 - k)));
    ellipse([255, 150, 120], bx + Math.floor((rw - iw) / 2), by + Math.floor((rh - ih) / 2), iw, ih, 1, 200);
    return;
  }
  const k = (t - tele) / active;
  const fade = k <= 1 ? 1.0 : Math.max(0.0, 1 - (k - 1) * 4);
  const hh = Math.trunc(h * Math.min(1.0, k * 5 + 0.2));
  const ox = 12;
  const sx = x - Math.floor(w / 2) - ox, sy = groundY - h - 8;   // offscreen-surface origin
  G.save();
  G.beginPath(); G.rect(sx, sy, w + 24, h + 16); G.clip();       // pygame surface bounds
  for (const [cw0, col, a] of [[w + 20, [255, 70, 30], 110], [w, [255, 130, 50], 190], [w * 0.5, [255, 225, 150], 235]]) {
    const cw = Math.trunc(cw0 * (0.9 + vuniform(0, 0.15)));
    rect(col, sx + ox + Math.floor(w / 2) - Math.floor(cw / 2), sy + h + 8 - hh, cw, hh, 0, Math.floor(cw / 2), Math.trunc(a * fade));
  }
  for (let i = 0; i < 5; i++) {
    const fx = ox + Math.floor(w / 2) + vrandint(Math.floor(-w / 2), Math.floor(w / 2));
    const fy = h + 8 - vrandint(0, hh);
    circle([255, 240, 190], sx + fx, sy + fy, vrandint(1, 3), 0, Math.trunc(220 * fade));
  }
  ellipse([255, 200, 120], sx + ox - 6, sy + h, w + 12, 14, 0, Math.trunc(220 * fade));
  G.restore();
}

// ---------------------------------------------------------------- Boss pieces (boss.py)
/** SlagDrop.draw: x is screen x. Red floor ring (area telegraph, 0.8 s) while molten slag gathers
 *  in the vault, then a slag column crashes down and splashes. */
function drawSlagDrop(x, floorY, t) {
  if (t < 0) return;
  x = Math.trunc(x);
  if (t < 0.8) {
    const k = t / 0.8;
    const bx = x - 40, by = floorY - 12;
    ellipse(KILN.DANGER, bx, by, 80, 24, 0, Math.trunc(50 + 110 * k));
    ellipse(KILN.DANGER, bx + 40 - 40 * k, by + 12 - 12 * k, 80 * k, 24 * k, 2, 230);
    ellipse([255, 170, 120], bx, by, 80, 24, 1, 120 + 100 * k);
    // the drip gathering at the ceiling: a swelling bead with a hot rim
    const r = 4 + 9 * k;
    glowAdd(x, 4 + r, 26 + 26 * k, [110, 40, 12], 0.5 + 0.5 * k);
    ellipse(KILN.DARK, x - r, -r, r * 2, r * 3.2);
    ellipse([255, 120, 40], x - r * 0.7, r * 0.2, r * 1.4, r * 1.6, 0, 200);
    for (let i = 0; i < 3; i++) {                     // falling sparks warn of the column
      const yy = (t * 260 + i * 70) % (floorY * 0.6);
      circle(EA.EMBER_HOT, x + (hh(i * 5 + x) - 0.5) * 30, yy, 1.5, 0, 200 * k);
    }
    return;
  }
  const a = t - 0.8, fade = Math.max(0.0, 1 - a / 0.5), drop = Math.min(1, a / 0.08);
  const bottom = floorY * drop;
  glowAdd(x, floorY - 20, 90, [140, 56, 16], fade);
  rect([255, 90, 30], x - 26, 0, 52, bottom, 0, 0, Math.trunc(150 * fade));
  rect([255, 150, 50], x - 18, 0, 36, bottom, 0, 0, Math.trunc(210 * fade));
  rect([255, 228, 150], x - 7, 0, 14, bottom, 0, 0, Math.trunc(240 * fade));
  for (let i = 0; i < 6; i++) {                       // lumps of slag in the stream
    const yy = (a * 1100 + i * 83) % Math.max(1, bottom);
    ellipse([120, 50, 30], x - 9 + (hh(i) - 0.5) * 22, yy, 14, 18, 0, 220 * fade);
    ellipse([255, 200, 110], x - 5 + (hh(i) - 0.5) * 22, yy + 3, 7, 8, 0, 220 * fade);
  }
  if (drop >= 1) {                                     // splash crown and a molten puddle
    const s = Math.min(1, a / 0.2);
    ellipse([255, 110, 40], x - 34 - 20 * s, floorY - 8, 68 + 40 * s, 14, 0, 200 * fade);
    ellipse([255, 220, 140], x - 18, floorY - 6, 36, 8, 0, 230 * fade);
    for (let i = 0; i < 7; i++) {
      const ang = Math.PI * (0.12 + i * 0.127), rr = 18 + 50 * s;
      const px = x + Math.cos(ang) * rr, py = floorY - 4 - Math.sin(ang) * rr * 0.9 + 60 * s * s;
      circle(i % 2 ? EA.EMBER_HOT : EA.EMBER, px, py, 3 - s * 1.5, 0, 230 * fade);
    }
  }
}

/** Shockwave.draw: r is the shockwave's screen rect, dir is ±1. A low ripple of cracked floor
 *  stone and embers thrown up in front of it (stays inside r's 26 px height: jump it). */
function drawShockwave(r, dir) {
  const x = r.centerx, b = r.bottom;
  glowAdd(x, b - 6, 40, [110, 50, 18], 0.8);
  for (let i = 3; i >= 1; i--) {                      // trailing dust echoes
    const tx = x - dir * i * 14, h = r.h * (1 - i * 0.2);
    poly(lerpCol([90, 70, 70], EA.SOOT, i / 4), [[tx - 16, b], [tx + dir * 4, b - h], [tx + 16, b]], 0, 170 - i * 40);
  }
  const shards = [[-16, 0], [-10, -14], [-3, -8], [dir * 2, -r.h], [8, -10], [16, 0]];
  poly(EA.ASH_LIGHT, shards.map(([dx, dy]) => [x + dx, b + dy]));
  poly(EA.EMBER, [[x - 8, b], [x + dir * 3, b - r.h + 6], [x + 9, b]]);
  poly(EA.EMBER_HOT, [[x - 3, b], [x + dir * 2, b - r.h * 0.55], [x + 4, b]]);
  lines([60, 40, 34], false, shards.map(([dx, dy]) => [x + dx, b + dy]), 2);
  ellipse([255, 200, 120], x - 20, b - 4, 40, 7, 0, 160);
}

/** KilnMatron._label: bold centred text. */
function ea_label(text, x, y) {
  textC(text, 'bold 14px ' + SANS, [40, 20, 10], x + 1, y + 1);
  textC(text, 'bold 14px ' + SANS, [255, 230, 160], x, y);
}

/** One thick clay limb: shoulder -> elbow -> fist, dark rim under a lighter fill. */
function ea_kilnArm(sh, el, fist, w, body, flash, f) {
  const rim = flash ? [220, 200, 190] : KILN.DARK, fill = flash ? [255, 255, 255] : body;
  line(rim, sh, el, w + 4, undefined, 'round'); line(rim, el, fist, w + 2, undefined, 'round');
  line(fill, sh, el, w, undefined, 'round'); line(fill, el, fist, w - 2, undefined, 'round');
  line(KILN.EDGE, [sh[0], sh[1] - w * 0.25], [el[0], el[1] - w * 0.25], 2, 150, 'round');
  // heavy clay fist in an iron cuff: knuckle ridges toward the facing side
  const ang = Math.atan2(fist[1] - el[1], fist[0] - el[0]);
  G.save(); G.translate(fist[0], fist[1]); G.rotate(ang);
  rect(rim, -w * 0.55, -w * 0.72, w * 1.45, w * 1.44, 0, w * 0.45);
  rect(fill, -w * 0.45, -w * 0.62, w * 1.25, w * 1.24, 0, w * 0.4);
  rect([46, 40, 44], -w * 0.62, -w * 0.66, w * 0.34, w * 1.32, 0, 3);            // iron cuff
  line([120, 110, 112], [-w * 0.5, -w * 0.6], [-w * 0.5, w * 0.6], 2);
  for (let i = -1; i <= 1; i++) line(rim, [w * 0.55, i * w * 0.36], [w * 0.78, i * w * 0.36], 2, 200, 'round');
  G.restore();
}

/** KilnMatron.draw. b.rect is in WORLD coords; cam is the camera x offset.
 *  A hunched bottle kiln of soot-black brick: arched firebox mouth (breath, phase-2 weak point),
 *  two grilled vent eyes (white = Bellows Breath, orange = Kiln Slam), a chimney that smokes, and
 *  two heavy clay arms that rise overhead before the slam. Phase 2 splits her with magma seams. */
function drawKiln(b, cam) {
  const st = b.state, t = b.state_t, T = b.anim_t || 0, f = b.facing, fl = b.flash > 0;
  const fy = b.floor_y;
  let lift = 0;
  if (st === 'slam_windup') lift = -22 * easeOut(Math.min(1, t / 0.6));
  else if (st === 'intro') lift = 50 * Math.max(0, 1 - t / 0.8) ** 2;
  let shake = 0;
  if (st === 'rain_windup' || (st === 'breath_windup' && t > 0.4) || (st === 'slam_windup' && t > 0.45)) shake = Math.sin(T * 70) * 2;
  const cx = b.rect.centerx - cam + shake, base = fy + lift;          // base = bottom of the body
  const breathe = Math.sin(T * 2.2) * 2;                               // idle heave
  const wake = st === 'intro' ? clamp01(t / 1.2) : 1;
  const body = fl ? [255, 240, 230] : KILN.BODY, dark = fl ? [230, 210, 200] : KILN.DARK;
  const heat = st === 'breath' ? 1 : st === 'breath_windup' ? t / 0.7 : st === 'open' ? 0.85 : b.phase2 ? 0.45 : 0.25;

  // shadow, heat glow on the floor
  ellipse([0, 0, 0], cx - 92, fy - 9, 184, 18, 0, 120);
  glowAdd(cx + f * 30, fy - 30, 110 + 60 * heat, [110, 46, 14], (0.4 + 0.6 * heat) * wake);

  // squat stone feet
  for (const s of [-1, 1]) {
    poly(dark, [[cx + s * 30, fy], [cx + s * 34, base - 22], [cx + s * 64, base - 22], [cx + s * 72, fy]]);
    rect(dark, cx + s * 51 - 24, fy - 6, 48, 6, 0, 2);
  }

  // bottle-kiln body (local half-profile, mirrored)
  const P = [[78, 0], [80, -26], [76, -58], [66, -92], [50, -118], [30, -136], [17, -144]];
  const top = base - 18 + breathe * 0.3;
  const shape = P.map(([x, y]) => [cx + x, top + y + (y < -60 ? breathe : 0)]).concat(P.slice().reverse().map(([x, y]) => [cx - x, top + y + (y < -60 ? breathe : 0)]));
  // back arm first (behind the body)
  const armPose = () => {
    // fists for [back, front] arms, relative to cx / base
    if (st === 'slam_windup') { const k = easeOut(Math.min(1, t / 0.5)); return [[-f * (90 - 30 * k), -14 - 170 * k], [f * (90 - 30 * k), -14 - 176 * k]]; }
    if (st === 'slam') { const k = Math.min(1, t / 0.08); return [[-f * (60 + 40 * k), -190 + 180 * k], [f * (60 + 44 * k), -190 + 180 * k]]; }
    if (st === 'breath_windup' || st === 'breath') { const pump = st === 'breath' ? Math.sin(T * 24) * 6 : -12 * Math.min(1, t / 0.7); return [[-f * 96, -34], [f * (70 + pump), -96 + pump]]; }
    if (st === 'rain_windup') { const w = Math.sin(T * 9) * 10; return [[-f * 100, -150 + w], [f * 104, -156 - w]]; }
    if (st === 'intro') return [[-f * 94, -10], [f * 94, -10]];
    return [[-f * 94, -12 + breathe], [f * 96, -14 - breathe]];
  };
  const [fb, ff] = armPose();
  const shoulder = s => [cx + s * 66, top - 78 + breathe];
  const elbow = (sh, fist, s) => [(sh[0] + cx + fist[0]) / 2 + s * 22, (sh[1] + base + fist[1]) / 2 + 10];
  { const sh = shoulder(-f), fist = [cx + fb[0], base + fb[1]]; ea_kilnArm(sh, elbow(sh, fb, -f), fist, 22, scaleCol(body, 0.8), fl, f); }

  poly(body, shape);
  G.save(); G.beginPath(); G.moveTo(shape[0][0], shape[0][1]); for (const p of shape) G.lineTo(p[0], p[1]); G.closePath(); G.clip();
  // brick courses (staggered), soot on the crown, a lit belly from the fire inside
  for (let row = 0; row < 9; row++) {
    const y = top - row * 17, off = row % 2 ? 13 : 0;
    line(dark, [cx - 90, y], [cx + 90, y], 2, 200);
    for (let x = cx - 90 + off; x < cx + 90; x += 26) {
      line(dark, [x, y], [x, y - 17], 2, 170);
      if (hh(row * 13 + Math.trunc((x - cx) / 26)) < 0.18) rect(scaleCol(body, 1.15), x + 3, y - 14, 20, 11, 0, 2, 90);
    }
  }
  { // soot rising from the crown, fire-lit belly near the mouth
    // drawn translated to the crown so the one cached gradient serves every frame of the breathing
    G.save(); G.translate(0, top);
    G.fillStyle = artGradCached('kilnSoot', g => {
      const gr = g.createLinearGradient(0, -160, 0, 0);
      gr.addColorStop(0, css(EA.SOOT, 0.85)); gr.addColorStop(0.45, css(EA.SOOT, 0.35)); gr.addColorStop(0.8, css(EA.SOOT, 0.1)); gr.addColorStop(1, css(EA.SOOT, 0.45));
      return gr;
    });
    G.fillRect(cx - 90, -160, 180, 165); G.restore();
  }
  rect(dark, f > 0 ? cx - 90 : cx + 40, top - 160, 50, 170, 0, 0, 110);          // shadow side away from facing
  rect(KILN.EDGE, f > 0 ? cx + 44 : cx - 56, top - 140, 12, 130, 0, 0, 70);        // lit rim
  if (b.phase2) {                                     // magma seams splitting the brick
    const seams = [[[-10, -150], [-24, -118], [-8, -92], [-30, -60], [-18, -30]], [[30, -132], [44, -100], [34, -70], [52, -44]], [[-60, -70], [-40, -54], [-52, -20]]];
    const pulse = 0.6 + 0.4 * Math.sin(T * 6);
    for (const s of seams) {
      const pts = s.map(([dx, dy]) => [cx + dx, top + dy + breathe]);
      lines([40, 14, 10], false, pts, 6); lines([255, 110, 40], false, pts, 3, 230 * pulse); lines([255, 230, 160], false, pts, 1, 200 * pulse);
    }
  }
  G.restore();
  lines(dark, true, shape, 3);
  // iron bands
  for (const yy of [-40, -100]) {
    const wv = yy === -40 ? 79 : 62, y = top + yy + (yy < -60 ? breathe : 0);
    line([38, 32, 36], [cx - wv, y], [cx + wv, y], 7); line([96, 88, 92], [cx - wv, y - 2], [cx + wv, y - 2], 2);
    for (let x = -wv + 12; x < wv; x += 24) circle([130, 122, 120], cx + x, y, 2);
  }

  // chimney with an iron cap (knocked askew in phase 2), smoke and, in phase 2, fire
  const chY = top - 144 + breathe, capTilt = b.phase2 ? 0.35 : 0;
  rect(dark, cx - 15, chY - 30, 30, 34); rect(scaleCol(body, 0.85), cx - 11, chY - 30, 8, 34, 0, 0, 160);
  G.save(); G.translate(cx + (b.phase2 ? 10 : 0), chY - 32 - (b.phase2 ? 6 : 0)); G.rotate(capTilt);
  rect([40, 34, 38], -22, -6, 44, 9, 0, 2); rect([96, 88, 92], -22, -6, 44, 2);
  G.restore();
  const puffs = st === 'rain_windup' ? 7 : 4;
  for (let i = 0; i < puffs; i++) {
    const p = _artMod(T * (st === 'rain_windup' ? 0.9 : 0.35) + i / puffs, 1);
    const sx = cx + Math.sin(T * 1.3 + i * 2.1) * (6 + 22 * p), sy = chY - 40 - p * 130;
    circle(lerpCol([70, 62, 70], [30, 26, 34], p), sx, sy, 6 + 16 * p, 0, 170 * (1 - p) * wake);
  }
  if ((b.phase2 || st === 'rain_windup') && typeof _flame === 'function') {
    _flame([cx, chY - 34], st === 'rain_windup' ? 30 : 20, st === 'rain_windup' ? 70 : 40, T, 3, 1);
    glowAdd(cx, chY - 50, 60, [130, 56, 16], 0.9);
  }

  // firebox mouth: arched opening with grate teeth, glowing by heat
  const m = b.mouthRect().move(-cam + shake, lift);
  const mx = m.centerx, my = m.bottom;
  const arch = [[mx - 30, my + 6], [mx - 30, my - 18], [mx - 22, my - 34], [mx, my - 42], [mx + 22, my - 34], [mx + 30, my - 18], [mx + 30, my + 6]];
  poly(dark, arch.map(([x, y]) => [x + (x - mx) * 0.25, y + (y - my) * 0.2 - 2]));
  for (let i = 0; i < 7; i++) {                       // voussoir bricks
    const a0 = Math.PI * (0.05 + i * 0.15), r0 = 38;
    const p0 = [mx + Math.cos(a0) * r0, my - 14 - Math.sin(a0) * r0 * 0.75];
    line(KILN.EDGE, [mx + Math.cos(a0) * 30, my - 14 - Math.sin(a0) * 24], p0, 3, 150);
  }
  const mouthCol = lerpCol([60, 24, 16], [255, 170, 70], heat);
  poly([20, 10, 8], arch);
  poly(mouthCol, arch.map(([x, y]) => [mx + (x - mx) * 0.82, y + (my - y) * 0.12]), 0, 255 * (0.4 + 0.6 * wake));
  if (heat > 0.3) {
    circle([255, 230, 160], mx, my - 12, 14 * heat, 0, 200 * heat);
    glowAdd(mx, my - 14, 50 + 50 * heat, [160, 70, 20], heat);
  }
  for (let i = -2; i <= 2; i++) line([34, 26, 26], [mx + i * 11, my + 6], [mx + i * 9, my - 20 + Math.abs(i) * 3], 3);  // grate
  line([34, 26, 26], [mx - 28, my - 6], [mx + 28, my - 6], 3);
  if (st === 'open') ea_label('WEAK', mx, my - 62);

  // vent eyes: iron grilles over coals; WHITE = breath (normal), ORANGE = slam (heavy)
  let eyeCol = lerpCol([40, 20, 14], EA.EYE_IDLE, wake), glow = false;
  if (st === 'breath_windup') { eyeCol = EA.EYE_WHITE; glow = true; }
  else if (st === 'slam_windup') { eyeCol = EA.EYE_ORANGE; glow = true; }
  else if (b.phase2) eyeCol = EA.EYE_HOT;
  for (const dx of [-26, 26]) {
    const ex = cx + dx + f * 10, ey = top - 98 + breathe;
    ellipse([20, 12, 10], ex - 12, ey - 8, 24, 17);
    if (glow) glowAlpha(ex, ey, 22, eyeCol, 110);
    ellipse(eyeCol, ex - 8, ey - 4, 16, 9);
    for (let i = -1; i <= 1; i++) line([30, 22, 22], [ex + i * 5, ey - 7], [ex + i * 5, ey + 7], 2);
    line(dark, [ex - 13, ey - 10 - (st.endsWith('windup') ? 3 : 0) * (dx * f > 0 ? 1 : -1)], [ex + 13, ey - 10 + (st.endsWith('windup') ? 3 : 0) * (dx * f > 0 ? 1 : -1)], 4);  // brow
  }

  // front arm (in front of the body)
  { const sh = shoulder(f), fist = [cx + ff[0], base + ff[1]]; ea_kilnArm(sh, elbow(sh, ff, f), fist, 24, body, fl, f); }

  // Bellows Breath: a roaring flame cone with layered tongues
  if (st === 'breath') {
    const reach = Math.min(1, t / 0.15), box = b.breathBox(reach).move(-cam, 0);
    const end = t > 1.0 ? 1 - (t - 1.0) / 0.2 : 1, L = box.w * end;
    const x0 = f > 0 ? box.x : box.right, y0 = my - 14;
    glowAdd(x0 + f * L * 0.5, fy - 36, L * 0.55, [150, 60, 16], 1);
    const layers = [[[200, 50, 24], 1, 150], [[255, 120, 40], 0.78, 200], [[255, 200, 100], 0.52, 220], [[255, 246, 210], 0.26, 230]];
    for (const [col, k, a] of layers) {
      const pts = [[x0, y0 - 10 * k]];
      for (let i = 1; i <= 8; i++) {
        const u = i / 8, wob = Math.sin(T * 28 + i * 1.9 + k * 5) * 6 * u;
        pts.push([x0 + f * L * u * (0.55 + 0.45 * k), y0 - (10 + 34 * u) * k * (1 - 0.9 * u ** 4) - wob - 6 * u]);
      }
      for (let i = 8; i >= 1; i--) {
        const u = i / 8, wob = Math.sin(T * 31 + i * 2.3 + k * 3) * 5 * u;
        pts.push([x0 + f * L * u * (0.55 + 0.45 * k), Math.min(fy - 2, y0 + (12 + 24 * u) * k * (1 - 0.9 * u ** 4) + wob)]);
      }
      pts.push([x0, y0 + 10 * k]);
      poly(col, pts, 0, a * end);
    }
    for (let i = 0; i < 10; i++) {                      // sparks
      const u = _artMod(T * 2.4 + hh(i * 7), 1);
      circle(EA.EMBER_HOT, x0 + f * L * u, y0 + (hh(i * 3) - 0.5) * 50 * u - 20 * u * u, 2, 0, 230 * (1 - u) * end);
    }
  }
  // Kiln Slam impact: dust ring and floor cracks for a moment after the fists land
  if (b.slam_t >= 0 && b.slam_t < 0.5) {
    const k = b.slam_t / 0.5;
    ellipse([150, 130, 120], cx - 120 - 120 * k, fy - 10, 240 + 240 * k, 20, 3, 200 * (1 - k));
    ellipse([255, 140, 60], cx - 100 - 60 * k, fy - 6, 200 + 120 * k, 10, 0, 120 * (1 - k));
    for (const s of [-1, 1]) lines([20, 14, 16], false, [[cx + s * 90, fy], [cx + s * 120, fy + 6], [cx + s * 150, fy + 3], [cx + s * 180, fy + 9]], 2, 220 * (1 - k));
  }
}

// =====================================================================================
// V2 enemy visual upgrade (2026-12-07). Art bible §3, §4, §6: every enemy is outlined
// (#1A0F12), two-tone shaded (shade on the side away from the upper-front key light), rim-lit
// on the lit edge, darker than the heroes (bone dimmed, bodies V10–35) with red eyes.
// Telegraph (§6): windup eyes + weapon edge brighten to #FFD24A, a 2 px glint sits on the
// strike point, ranged/dive attacks show a thin #FF3A2E aim line at 40% alpha.
// Elites (§6): asymmetric armor + molten fissures (#FF8A1E).
// This file loads after art.js, so the declarations below replace art.js's drawEnemy and
// drawArrow, and drawWisp (the v0.5 wisp is kept above as drawWisp_v05).
// Draw-only: reads state, never writes gameplay state, never calls rng(); geometry anchors
// (shoulders, hands, weapon reach) match the v0.5 art so the smears in enemy_anim.js line up.
// =====================================================================================
const EV = {
  OL: [26, 15, 18], WHITE: [255, 255, 255], SPEC: [255, 241, 214],
  GOLD: [255, 210, 74], AIM: [255, 58, 46], EYE: [255, 58, 46], MOLT: [255, 138, 30], MOLT_HOT: [255, 206, 120],
  BONE: [178, 166, 140], BONE_S: [122, 110, 92], BONE_D: [84, 74, 62], BONE_HI: [214, 202, 176],
  ROBE: [64, 58, 72], ROBE_S: [42, 37, 50], ROBE_D: [27, 23, 33], ROBE_HI: [118, 110, 132],
  T1: [54, 44, 66], T2: [40, 33, 52], T3: [27, 22, 36], HOOD_HI: [104, 92, 128],
  CRIM: [96, 26, 38], CRIM_S: [60, 15, 26], CRIM_HI: [150, 52, 60],
  RUST: [106, 58, 40], RUST_S: [58, 34, 24], RUST_HI: [158, 96, 62], RUST_SPOT: [134, 70, 38],
  IRON: [62, 58, 66], IRON_S: [38, 35, 42], IRON_HI: [124, 118, 130],
  BLADE: [128, 124, 128], BLADE_S: [86, 82, 90], BLADE_HI: [196, 196, 204],
  WOOD: [100, 70, 46], WOOD_S: [62, 42, 30], WOOD_HI: [150, 112, 74], LEATHER: [70, 44, 34],
  CHIT: [168, 154, 130], CHIT_S: [104, 92, 78], CHIT_HI: [210, 196, 168],
  ASHB: [58, 52, 62], ASHB_S: [36, 32, 40], VOID: [14, 10, 16],
};
let ev_fl = false;
const ev_TAU = Math.PI * 2;
/** Flash-aware colour: the hurt flash is ~70% white over each tone (bible §9) and keeps the outline. */
function ev_c(c) { return ev_fl ? lerpCol(c, EV.WHITE, EV_FLASH) : c; }
function ev_path(pts) {
  G.beginPath(); G.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) G.lineTo(pts[i][0], pts[i][1]);
  G.closePath();
}
/** Outline pass + base fill on the current path (one path, two raster ops). */
function ev_ink(fill, lw = 2) {
  G.lineJoin = 'round'; G.lineCap = 'round';
  G.strokeStyle = rgb(EV.OL); G.lineWidth = lw; G.stroke();
  G.fillStyle = rgb(fill); G.fill();
}
function ev_poly(fill, pts, lw) { ev_path(pts); ev_ink(fill, lw); }
/** Shade / detail pass: flat fill, no outline (skipped during the white flash). */
function ev_flat(fill, pts, a) {
  ev_path(pts); G.fillStyle = a === undefined ? rgb(ev_c(fill)) : rgba(ev_c(fill), a); G.fill();
}
function ev_circ(fill, x, y, r, lw) { G.beginPath(); G.arc(x, y, Math.max(0.5, r), 0, ev_TAU); ev_ink(fill, lw); }
function ev_ell(fill, x, y, rx, ry, rot, lw) { G.beginPath(); G.ellipse(x, y, rx, ry, rot || 0, 0, ev_TAU); ev_ink(fill, lw); }
/** Outlined tapered capsule p1(r1) -> p2(r2) as a single path. */
function ev_cap(p1, p2, r1, r2, fill, lw) {
  const a = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]), h = Math.PI / 2;
  G.beginPath(); G.arc(p1[0], p1[1], r1, a + h, a + 3 * h); G.arc(p2[0], p2[1], r2, a - h, a + h); G.closePath();
  ev_ink(fill, lw);
}
/** Outlined open stroke (thin limbs, bow limbs, tails). */
function ev_limb(pts, col, w) {
  G.lineJoin = 'round'; G.lineCap = 'round';
  G.beginPath(); G.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) G.lineTo(pts[i][0], pts[i][1]);
  G.strokeStyle = rgb(EV.OL); G.lineWidth = w + 2; G.stroke();
  G.strokeStyle = rgb(col); G.lineWidth = w; G.stroke();
}
/** Rim / edge highlight: 1 px open stroke on the lit edge. */
function ev_rim(pts, col, a = 200, w = 1) {
  if (ev_fl) return;
  G.lineJoin = 'round'; G.lineCap = 'round';
  G.beginPath(); G.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) G.lineTo(pts[i][0], pts[i][1]);
  G.strokeStyle = rgba(col, a); G.lineWidth = w; G.stroke();
}
/** Enemy eye: red at rest, brightening to #FFD24A with the telegraph q (0..1); dim = knocked out. */
function ev_eye(x, y, q, r, dim) {
  if (dim) { circle([96, 36, 34], x, y, r); return; }
  const k = Math.min(1, q * 1.6);
  glowAdd(x, y, 8 + 14 * q, k > 0.05 ? [150, 112, 30] : [110, 22, 16], 0.5 + 0.5 * q);
  circle(lerpCol(EV.EYE, EV.GOLD, k), x, y, r + 0.6 * k);
  if (q > 0.3) circle([255, 246, 214], x, y, Math.max(0.6, r * 0.45));
}
/** 2 px warning glint (4-point star) at a strike point; a 0..255. */
function ev_glint(x, y, s, a) {
  if (a <= 2) return;
  glowAdd(x, y, 8 + s * 2, [160, 120, 40], Math.min(1, a / 255));
  line(EV.GOLD, [x - s, y], [x + s, y], 2, a); line(EV.GOLD, [x, y - s], [x, y + s], 2, a);
  circle([255, 250, 230], x, y, 1.3, 0, a);
}
/** Molten fissure (elite marker): dark crack with a pulsing #FF8A1E core. */
function ev_fissure(pts, time) {
  if (ev_fl) return;
  const k = 0.75 + 0.25 * Math.sin(time * 5 + pts[0][0] * 0.3);
  G.lineJoin = 'round'; G.lineCap = 'round';
  G.beginPath(); G.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) G.lineTo(pts[i][0], pts[i][1]);
  G.strokeStyle = rgb(EV.OL); G.lineWidth = 2.6; G.stroke();
  G.strokeStyle = rgba(EV.MOLT, 255 * k); G.lineWidth = 1.4; G.stroke();
  const m = pts[pts.length >> 1];
  circle(EV.MOLT_HOT, m[0], m[1], 0.9, 0, 255 * k);
}
function ev_time(fallback) { return ea2_cur && ea2_cur.ea2 ? ea2_cur.ea2.t : fallback; }

/** Outlined IK legs (near leg = col, far leg = far); same foot placement as art.js _artLegs. */
function ev_legs(r, f, state, t, o) {
  const gait = ea2_gait(t, state);
  for (const s of [-f, f]) {
    const near = s === f, hip = [r.centerx + s * o.hx, o.hipY];
    let foot = ea2_footPos(r.centerx, r.bottom - 1, s, f, o.spread * 0.6, 4 + o.spread * 0.55, 4, gait);
    if (state === 'stagger') foot = [r.centerx + s * o.spread - f * 3, r.bottom - 1];
    else if (state === 'windup' || state === 'attack') foot = [r.centerx + s * o.spread * 0.9 + (near ? f * 3 : 0), r.bottom - 1];
    foot[0] = r.centerx + f * ea2_blend(near ? 'footN' : 'footF', f * (foot[0] - r.centerx));
    const knee = ea2_ik(hip, foot, o.l, o.l, f);
    const col = ev_c(near ? o.col : o.far);
    ev_cap(hip, knee, o.w, o.w * 0.8, col);
    ev_cap(knee, foot, o.w * 0.8, o.w * 0.6, col);
    const bw = o.w * 0.6;
    ev_poly(ev_c(near ? o.boot : o.bootFar), [[foot[0] - f * 3, foot[1] - bw - 1.5], [foot[0] + f * (bw + 4), foot[1] - 1],
      [foot[0] + f * (bw + 4), foot[1] + 1], [foot[0] - f * 3, foot[1] + 1]]);
    if (o.kneeCap) ev_circ(ev_c(near ? o.kneeCap : o.far), knee[0], knee[1], o.w * 0.95);
  }
}

/** Enemy skull (hollow): dimmed bone cranium, shaded back, deep socket, hanging jaw. */
function ev_skull(x, y, f, R, q, gape, dim) {
  ev_cap([x - f * R * 0.15, y + R * 0.3], [x + f * R * 0.45, y + R * 0.75 + gape], R * 0.55, R * 0.42, ev_c(EV.BONE_S)); // jaw
  ev_circ(ev_c(EV.BONE), x, y, R);
  if (!ev_fl) {
    G.save(); G.beginPath(); G.arc(x, y, R - 0.5, 0, ev_TAU); G.clip();
    circle(EV.BONE_S, x - f * R * 0.75, y + R * 0.45, R);
    G.restore();
    ev_rim([[x - f * R * 0.2, y - R * 0.95], [x + f * R * 0.55, y - R * 0.75], [x + f * R * 0.92, y - R * 0.2]], EV.BONE_HI, 220);
    line(EV.OL, [x - f * R * 0.1, y - R * 0.95], [x + f * R * 0.05, y - R * 0.45], 1);         // crack
    line(EV.OL, [x + f * R * 0.05, y - R * 0.45], [x - f * R * 0.2, y - R * 0.15], 1);
    for (let i = 0; i < 3; i++) line(EV.OL, [x + f * R * (0.15 + i * 0.22), y + R * 0.72 + gape * 0.5], [x + f * R * (0.15 + i * 0.22), y + R * 0.95 + gape * 0.5], 1);
  }
  ellipse(EV.VOID, x + f * R * 0.35 - R * 0.36, y - R * 0.35, R * 0.72, R * 0.66);
  ev_eye(x + f * R * 0.38, y - R * 0.02, q, R * 0.24, dim);
}

/** Rusty spear (hollow). Returns the strike point. */
function ev_spear(hand, ang, f, q, time) {
  const butt = pt(hand, ang, -9, f), base = pt(hand, ang, 15, f), mid = pt(hand, ang, 19, f), tip = pt(hand, ang, 27, f);
  ev_cap(butt, base, 1.3, 1.3, ev_c(EV.WOOD));
  const nb = pt(mid, ang, -2, f);
  ev_poly(ev_c(EV.RUST), [pt(base, ang + 90, 1.6, f), pt(mid, ang + 90, 3.4, f), tip, pt(mid, ang - 90, 3, f),
    pt(nb, ang - 90, 1.8, f), pt(base, ang - 90, 1.6, f)]);
  if (!ev_fl) {
    ev_flat(EV.RUST_S, [base, pt(mid, ang - 90, 3, f), tip, mid]);
    line(lerpCol(EV.RUST_HI, EV.GOLD, Math.min(1, q * 1.5)), pt(mid, ang + 90, 3.2, f), tip, q > 0.2 ? 1.7 : 1);
    const fl = Math.sin(time * 9) * 2, k0 = pt(base, ang, -2, f), k1 = pt(base, ang, -5, f);
    poly(EV.CRIM, [k0, k1, [k1[0] - f * 5, k1[1] + 6 + fl], [k0[0] - f * 7, k0[1] + 3 + fl]]);   // rag
  }
  return tip;
}

/** Notched, chipped greatsword (Ashen Guard). Returns the strike point (tip). */
function ev_sword(hand, ang, f, q) {
  const P = (d, s) => pt(pt(hand, ang, d, f), ang + 90, s, f);
  ev_cap(pt(hand, ang, -8, f), pt(hand, ang, 5, f), 1.7, 1.7, ev_c(EV.LEATHER));
  ev_circ(ev_c(EV.IRON), ...pt(hand, ang, -9, f), 2.6);
  ev_poly(ev_c(EV.BLADE), [P(6, -2.8), P(19, -3), P(21, -1.2), P(23, -3), P(32, -2.8), P(34, -0.8), P(36, -2.6), P(44, -1.4),
    P(42, 2.8), P(6, 2.8)]);
  if (!ev_fl) {
    ev_flat(EV.BLADE_S, [P(6, 0), P(43, 0.3), P(42, 2.8), P(6, 2.8)]);
    line(EV.BLADE_S, P(8, -0.2), P(30, -0.2), 1);                                    // fuller
    circle(EV.RUST_SPOT, ...P(15, 1.4), 1.6); circle(EV.RUST_SPOT, ...P(27, -1), 1.3); circle(EV.RUST_S, ...P(38, 1.2), 1.2);
    const eg = lerpCol(EV.BLADE_HI, EV.GOLD, Math.min(1, q * 1.5)), w = 1 + q;
    lines(eg, false, [P(6, -2.8), P(19, -3)], w); lines(eg, false, [P(23, -3), P(32, -2.8)], w); lines(eg, false, [P(36, -2.6), P(44, -1.4)], w);
  }
  ev_poly(ev_c(EV.IRON), [P(4, -7.5), P(6.5, -8), P(6.5, 8), P(4, 7.5)]);                // crossguard
  return P(43, 0);
}

/** Elite marks for humanoids: one cracked bone pauldron on the back shoulder + molten fissures. */
function ev_eliteHumanoid(X, T, top, hipY, time) {
  ev_poly(ev_c(EV.BONE_S), [[X(-13) + T, top + 7], [X(-11) + T, top - 1], [X(-4) + T, top - 4], [X(-1) + T, top + 2], [X(-7) + T, top + 8]]);
  ev_flat(EV.BONE_D, [[X(-13) + T, top + 7], [X(-8) + T, top + 3], [X(-1) + T, top + 2], [X(-7) + T, top + 8]]);
  ev_fissure([[X(-10) + T, top + 1], [X(-7) + T, top + 3], [X(-4) + T, top], [X(-2) + T, top + 2]], time);
  ev_fissure([[X(-3), hipY - 2], [X(0) + T * 0.5, top + 15], [X(-3) + T, top + 11], [X(0) + T, top + 7]], time);
}

// ---------------------------------------------------------------- humanoid roster
/** Enemy of kind 'hollow'|'archer'|'knight' (anything else draws as hollow). Same signature as art.js. */
function drawEnemy(rr, kind, facing, state, stateT, windup, flash, hpRatio) {
  const f = facing >= 0 ? 1 : -1;
  const q = (state === 'windup' && windup && windup > 0) ? clamp01(stateT / windup) : 0.0;
  const jx = state === 'windup' ? Math.sin(stateT * 70) * 2 * q : 0;
  const bob = (state === 'idle' || state === 'chase') ? Math.sin(stateT * (state === 'chase' ? 9 : 3)) * 1.5 : 0;
  const r = rr.move(jx, 0);
  ea2_level(() => ellipse(PAL.BLACK, r.x - 7, r.bottom - 3, r.w + 14, 6, 0, 100));
  let tilt = 0;
  if (state === 'stagger') tilt = -f * 5;
  else if (state === 'windup') tilt = -f * 4 * q;
  else if (state === 'attack') tilt = f * 4;
  else if (state === 'recover') tilt = f * 2;
  tilt = f * ea2_blend('tilt', f * tilt);
  const en = ea2_cur && ea2_cur.rect ? ea2_cur : null, a = en && en.ea2;
  const o = { r, rr, f, state, t: stateT, q, tilt, bob, en, elite: !!(en && en.rm_elite),
    heavy: !!(a && a.heavy && a.hitK > 0.2), time: a ? a.t : stateT };
  ev_fl = !!flash;
  try {
    if (kind === 'archer') ev_archer(o);
    else if (kind === 'knight') ev_knight(o);
    else ev_hollow(o);
  } finally { ev_fl = false; }
  if (state === 'windup') _artWarnMark([r.centerx, r.top - 14], EV.GOLD, q);
  if (state === 'stagger') _artStaggerStars([r.centerx, r.top - 4], stateT);
  _artHpBar(rr, hpRatio);
}

/** Hollow (M): hunched, bare-skulled revenant in a tattered grey robe, rusty spear. */
function ev_hollow(o) {
  const { r, f, state, t, q, tilt: T, bob } = o, cx = r.centerx, X = dx => cx + f * dx;
  const top = r.top + 12 + bob, hipY = r.bottom - 18;
  ev_legs(r, f, state, t, { hx: 3, hipY, l: 10, w: 2.4, spread: 6, col: EV.BONE_S, far: EV.BONE_D, boot: EV.BONE_S, bootFar: EV.BONE_D });
  // back arm: limp, swinging opposite the near leg
  const gait = ea2_gait(t, state);
  const bsh = [cx - f * 2 + T, top + 9], sw = Math.sin(gait.ph) * gait.amt * 30 + (state === 'windup' ? -30 * q : 0);
  const bel = pt(bsh, 95 + sw, 8, f), bha = pt(bel, 80 + sw * 1.3, 8, f);
  ev_cap(bsh, bel, 2.1, 1.7, ev_c(EV.BONE_D)); ev_cap(bel, bha, 1.7, 1.5, ev_c(EV.BONE_D));
  // tattered robe, hunched
  const s = Math.sin(o.time * 2.3) * 1.2;
  ev_poly(ev_c(EV.ROBE), [[X(-10), hipY + 6], [X(-6), hipY + 11 + s], [X(-2), hipY + 7], [X(2), hipY + 12 - s], [X(6), hipY + 6], [X(9), hipY + 1],
    [X(8) + T, top + 8], [X(3) + T, top + 1], [X(-6) + T, top], [X(-11) + T * 0.5, top + 9]]);
  ev_flat(EV.ROBE_S, [[X(-10), hipY + 6], [X(-6), hipY + 11 + s], [X(-2), hipY + 7], [X(-1) + T * 0.5, top + 6], [X(-6) + T, top], [X(-11) + T * 0.5, top + 9]]);
  ev_flat(EV.ROBE_D, [[X(2) + T, top + 8], [X(7) + T, top + 10], [X(6), hipY - 2], [X(2), hipY - 4]]);   // torn front
  if (!ev_fl) {
    for (let i = 0; i < 3; i++) { const y = top + 11 + i * 3.6; line(EV.BONE_S, [X(2.5) + T * 0.8, y], [X(6.5) + T * 0.8, y + 1], 1.4); }
    line(EV.ROBE_D, [X(-9), hipY - 1], [X(8), hipY - 3], 2);                                         // rope belt
    line(EV.ROBE_D, [X(-6), hipY + 2], [X(-5), hipY + 9 + s], 1); line(EV.ROBE_D, [X(3), hipY + 3], [X(2), hipY + 10 - s], 1);
  }
  ev_rim([[X(3) + T, top + 1], [X(8) + T, top + 8], [X(9), hipY + 1]], EV.ROBE_HI);
  // ragged cowl around the neck
  ev_poly(ev_c(EV.ROBE_D), [[X(-10) + T, top + 2], [X(-2) + T, top - 2], [X(6) + T, top + 3], [X(4) + T, top + 8], [X(-3) + T, top + 7], [X(-8), top + 13], [X(-12) + T * 0.5, top + 8]]);
  if (o.elite) ev_eliteHumanoid(X, T, top, hipY, o.time);
  // head: thrust forward on a long neck
  const hx = X(7) + T - (o.heavy ? f * 2 : 0), hy = top + 2 + (o.heavy ? -1 : 0);
  ev_skull(hx, hy, f, 6.5, q, state === 'windup' ? 2.5 * q : state === 'attack' ? 2.5 : 0.6, o.heavy || state === 'stagger');
  // weapon arm + rusty spear
  const sh = [X(4) + T, top + 10];
  let ang;
  if (state === 'windup') ang = -40 - 90 * easeOut(q);
  else if (state === 'attack') {
    const p = clamp01(t / 0.18);
    ang = -130 + 200 * easeOut(p);
    _swingTrail(sh, -130, ang, 30, f, [220, 210, 200], Math.trunc(140 * (1 - p * 0.5)), 0.45);
  } else if (state === 'recover') ang = 70;
  else if (state === 'stagger') ang = 62;
  else ang = 40 + Math.sin(t * 3) * 5;
  ang = ea2_blend('ang', ang);
  const hand = pt(sh, ang, 8, f);
  const tip = ev_spear(hand, ang, f, q, o.time);
  const elbow = pt(sh, ang + 25, 5, f);
  ev_cap(sh, elbow, 2.6, 2.1, ev_c(EV.BONE)); ev_cap(elbow, hand, 2.1, 1.8, ev_c(EV.BONE));
  ev_circ(ev_c(EV.BONE_S), hand[0], hand[1], 2.4);
  if (state === 'windup') ev_glint(tip[0], tip[1], 2 + 4 * q, 255 * Math.min(1, q * 2.2));
}

/** Crypt Archer (M): pointed hood, 3-tier layered robe, weathered recurve bow, red eyes under the hood. */
function ev_archer(o) {
  const { r, f, state, t, q, tilt: T, bob } = o, cx = r.centerx, X = dx => cx + f * dx;
  const top = r.top + 8 + bob, hipY = r.bottom - 18;
  ev_legs(r, f, state, t, { hx: 2.5, hipY, l: 10, w: 2.3, spread: 5, col: EV.T2, far: EV.T3, boot: EV.LEATHER, bootFar: EV.ROBE_D });
  // quiver on the back, red-fletched
  ev_poly(ev_c(EV.WOOD_S), [[X(-4) + T, top + 12], [X(-9) + T, top + 10], [X(-13), top + 27], [X(-8), top + 29]]);
  if (!ev_fl) {
    line(EV.LEATHER, [X(-6) + T, top + 15], [X(-11), top + 18], 2);
    for (let i = 0; i < 3; i++) {
      const bx = X(-6 - i * 1.8) + T, by = top + 10 - i * 0.6;
      line(EV.WOOD_HI, [bx, by + 2], [bx - f * 1.5, by - 4], 1);
      poly(EV.CRIM_HI, [[bx - f * 1.5, by - 4], [bx - f * 3.8, by - 8], [bx - f * 0.2, by - 8.5]]);
    }
  }
  const s = Math.sin(o.time * 2.6) * 1.2;
  // tier 3: long under-robe
  ev_poly(ev_c(EV.T3), [[X(-6) + T, top + 12], [X(6) + T, top + 12], [X(8), hipY + 6], [X(5), hipY + 10 + s], [X(1), hipY + 6], [X(-3), hipY + 11 + s], [X(-8), hipY + 7]]);
  // tier 2: mid cape
  ev_poly(ev_c(EV.T1), [[X(-8) + T, top + 11], [X(6) + T, top + 11], [X(8) + T * 0.6, hipY - 2], [X(4), hipY + 2 - s], [X(0), hipY - 3], [X(-4), hipY + 2 + s], [X(-9), hipY - 1]]);
  ev_flat(EV.T2, [[X(-8) + T, top + 11], [X(-1) + T, top + 11], [X(0), hipY - 3], [X(-4), hipY + 2 + s], [X(-9), hipY - 1]]);
  if (!ev_fl) line(EV.LEATHER, [X(-7), hipY - 6], [X(7), hipY - 7], 2);
  ev_rim([[X(6) + T, top + 12], [X(8) + T * 0.6, hipY - 2]], EV.HOOD_HI, 170);
  // tier 1: crimson mantle
  ev_poly(ev_c(EV.CRIM_S), [[X(-10) + T, top + 9], [X(7) + T, top + 9], [X(8) + T, top + 15], [X(4) + T, top + 19], [X(0) + T, top + 16], [X(-4) + T, top + 20], [X(-11) + T, top + 16]]);
  ev_flat(EV.CRIM, [[X(-1) + T, top + 9], [X(7) + T, top + 9], [X(8) + T, top + 15], [X(4) + T, top + 19], [X(0) + T, top + 16]]);
  ev_rim([[X(-2) + T, top + 9], [X(7) + T, top + 9], [X(8) + T, top + 15]], EV.CRIM_HI, 220);
  if (o.elite) ev_eliteHumanoid(X, T, top + 6, hipY, o.time);
  // pointed hood, tip flopped back
  const hx = cx + T + f - (o.heavy ? f * 2 : 0), hy = top + 6, H = dx => hx + f * dx;
  ev_poly(ev_c(EV.T1), [[H(-8), hy + 9], [H(-8), hy - 2], [H(-6), hy - 8], [H(-13), hy - 15], [H(-1), hy - 11], [H(6), hy - 6], [H(9), hy + 2], [H(8), hy + 9]]);
  ev_flat(EV.T2, [[H(-8), hy + 9], [H(-8), hy - 2], [H(-6), hy - 8], [H(-13), hy - 15], [H(-3), hy - 9], [H(-2), hy + 9]]);
  ev_rim([[H(-1), hy - 11], [H(6), hy - 6], [H(9), hy + 2]], EV.HOOD_HI, 220);
  ellipse(ev_fl ? [40, 34, 44] : EV.VOID, H(3.5) - 4.5, hy - 4, 9, 11);
  const dim = o.heavy || state === 'stagger';
  ev_eye(H(2.2), hy + 0.5, q, 1.2, dim); ev_eye(H(5.2), hy, q, 1.5, dim);
  // weathered recurve bow + arms
  const sh = [X(4) + T, top + 18], bowX = sh[0] + f * 12, by = sh[1];
  const pull = ea2_blend('pull', state === 'windup' ? 12 * easeOut(q) : 0);
  const B = (dx, dy) => [bowX + f * dx, by + dy];
  const stringMid = [bowX - f * (3 + pull), by], bowTop = B(-2, -15), bowBot = B(-2, 15);
  ev_limb([B(1, -17), B(-2, -15), B(-1, -11), B(1, -5), B(1.5, 0), B(1, 5), B(-1, 11), B(-2, 15), B(1, 17)], ev_c(EV.WOOD), 2.4);
  if (!ev_fl) {
    ev_rim([B(0, -14), B(1.8, -8), B(2.3, -2)], EV.WOOD_HI, 220); ev_rim([B(2.3, 2), B(1.8, 8), B(0, 14)], EV.WOOD_HI, 160);
    line(EV.OL, B(0.2, -9), B(2, -10), 1); line(EV.OL, B(0.5, 8), B(2.4, 9), 1);        // weathered cracks
    line(EV.LEATHER, B(1.5, -3.5), B(1.5, 3.5), 3.6);                                    // grip wrap
  }
  line([196, 186, 164], bowTop, stringMid, 1); line([196, 186, 164], bowBot, stringMid, 1);
  const grip = [bowX - f, by];
  ev_cap([sh[0] + f, sh[1] - 2], grip, 2.3, 1.9, ev_c(EV.T2));
  ev_circ(ev_c(EV.BONE_S), grip[0], grip[1], 2.1);
  const elbow = [sh[0] - f * (2 + pull * 0.5), sh[1] - 3];
  ev_cap([sh[0] - f, sh[1]], elbow, 2.4, 2.1, ev_c(EV.T3));
  ev_cap(elbow, stringMid, 2.1, 1.7, ev_c(EV.T3));
  ev_circ(ev_c(EV.BONE_S), stringMid[0], stringMid[1], 1.7);
  if (state === 'windup') {
    const tip = [bowX + f * 8, by];
    ev_limb([stringMid, tip], ev_c(EV.WOOD_HI), 1.2);
    poly(lerpCol(EV.BLADE_HI, EV.GOLD, Math.min(1, q * 1.5)), [[tip[0] + f * 4, tip[1]], [tip[0] - f * 1, tip[1] - 2.5], [tip[0] - f * 1, tip[1] + 2.5]]);
    // aim line toward the target (#FF3A2E, 40% alpha), growing with the draw
    let ax = f, ay = 0;
    const P = typeof run !== 'undefined' && run && run.player && run.player.rect ? run.player : null;
    if (P && o.en) {
      const cam = o.en.rect.x - o.rr.x, dx = P.rect.centerx - cam - tip[0], dy = P.rect.centery - tip[1];
      if (dx * f > 24) { const d = Math.hypot(dx, dy); ax = dx / d; ay = dy / d; }
    }
    const L = 50 + 270 * easeOut(q);
    line(EV.AIM, [tip[0] + ax * 6, tip[1] + ay * 6], [tip[0] + ax * L, tip[1] + ay * L], 1, 102 * Math.min(1, q * 2.5));
    ev_glint(tip[0] + f * 4, tip[1], 2 + 3 * q, 255 * Math.min(1, q * 2.2));
  }
}

/** Ashen Guard (L): rusted plate, one oversized pauldron, notched greatsword, forward-leaning stance. */
function ev_knight(o) {
  const { r, f, state, t, q, tilt: T, bob } = o, cx = r.centerx, X = dx => cx + f * dx;
  const top = r.top + 16 + bob, hipY = r.bottom - 20, L = 3;
  ev_legs(r, f, state, t, { hx: 5, hipY, l: 11, w: 4, spread: 10, col: EV.RUST, far: EV.RUST_S, boot: EV.IRON, bootFar: EV.IRON_S, kneeCap: EV.RUST_HI });
  // back pauldron + chain skirt
  ev_poly(ev_c(EV.RUST_S), [[X(-14 + L) + T, top + 6], [X(-12 + L) + T, top - 2], [X(-5 + L) + T, top - 3], [X(-4 + L) + T, top + 5]]);
  ev_poly(ev_c(EV.IRON_S), [[X(-11), hipY - 4], [X(11), hipY - 4], [X(12), hipY + 7], [X(6), hipY + 5], [X(0), hipY + 8], [X(-6), hipY + 5], [X(-12), hipY + 7]]);
  if (!ev_fl) for (let i = 0; i < 5; i++) line(EV.IRON, [X(-9 + i * 4.5), hipY - 2], [X(-9 + i * 4.5), hipY + 4], 1);
  // breastplate, pitched forward
  ev_poly(ev_c(EV.RUST), [[X(-12 + L) + T, top + 1], [X(10 + L) + T, top + 1], [X(13 + L) + T, top + 8], [X(10), hipY - 2], [X(-10), hipY - 2], [X(-12), top + 12]]);
  ev_flat(EV.RUST_S, [[X(-12 + L) + T, top + 1], [X(-1 + L) + T, top + 1], [X(-1), hipY - 2], [X(-10), hipY - 2], [X(-12), top + 12]]);
  if (!ev_fl) {
    line(EV.RUST_S, [X(-10), hipY - 8], [X(11), hipY - 9], 1.5); line(EV.RUST_S, [X(-10), hipY - 4.5], [X(10.5), hipY - 5], 1.5);
    line(EV.RUST_HI, [X(5 + L) + T, top + 3], [X(3), hipY - 10], 1, 160);
    circle(EV.RUST_SPOT, X(7 + L) + T, top + 12, 1.8); circle(EV.RUST_SPOT, X(-4), hipY - 13, 1.5); circle([84, 46, 32], X(1), top + 8, 1.4);
    lines(EV.OL, false, [[X(9 + L) + T, top + 5], [X(6 + L) + T, top + 9], [X(8 + L), top + 13]], 1);   // dent crack
    for (const [dx, dy] of [[-8, 3], [8, 3]]) circle(EV.IRON_HI, X(dx + L) + T, top + dy, 0.9);
    rect(EV.SPEC, X(8 + L) + T - 1, top + 3, 2, 1);
  }
  ev_rim([[X(10 + L) + T, top + 1], [X(13 + L) + T, top + 8], [X(10), hipY - 2]], EV.RUST_HI, 210);
  // torn crimson tabard + belt
  ev_poly(ev_c(EV.CRIM), [[X(-2), hipY - 3], [X(5), hipY - 3], [X(6), hipY + 12], [X(3.5), hipY + 9], [X(1.5), hipY + 13], [X(-2), hipY + 10]]);
  ev_flat(EV.CRIM_S, [[X(-2), hipY - 3], [X(1.5), hipY - 3], [X(1.5), hipY + 13], [X(-2), hipY + 10]]);
  ev_poly(ev_c(EV.IRON), [[X(-11), hipY - 4], [X(11), hipY - 5], [X(11), hipY - 2], [X(-11), hipY - 1]]);
  if (o.elite) {
    ev_fissure([[X(-8), hipY - 6], [X(-3) + T, top + 14], [X(1 + L) + T, top + 10], [X(-1 + L) + T, top + 5]], o.time);
    ev_fissure([[X(4), hipY - 6], [X(7 + L), top + 15], [X(10 + L) + T, top + 10]], o.time);
  }
  // sword arm: same shoulder / reach as v0.5 so the smear matches
  const sh = [X(6) + T, top + 6];
  let ang;
  if (state === 'windup') ang = -60 - 70 * easeOut(q);
  else if (state === 'attack') {
    const p = clamp01(t / 0.22);
    ang = -130 + 215 * easeOut(p);
    _swingTrail(sh, -130, ang, 44, f, PAL.EYE_HEAVY, Math.trunc(130 * (1 - p * 0.4)), 0.5);
  } else if (state === 'recover') ang = 85;
  else if (state === 'stagger') ang = 68;
  else ang = 50 + Math.sin(t * 2.5) * 3;
  ang = ea2_blend('ang', ang);
  const hand = pt(sh, ang, 10, f);
  const tip = ev_sword(hand, ang, f, q);
  const elbow = pt(sh, ang + 30, 6, f);
  ev_cap(sh, elbow, 4.2, 3.6, ev_c(EV.RUST_S)); ev_cap(elbow, hand, 3.6, 3.2, ev_c(EV.RUST));
  ev_circ(ev_c(EV.IRON), hand[0], hand[1], 3.9);
  ev_rim([[hand[0] - 2, hand[1] - 3], [hand[0] + 2, hand[1] - 3]], EV.IRON_HI, 200);
  // the oversized pauldron (sword shoulder)
  const p0 = sh[0] + f, p1 = sh[1] + 2, Pp = (dx, dy) => [p0 + f * dx * 0.85, p1 + dy * 0.85];
  ev_poly(ev_c(EV.IRON), [Pp(-2, -9), Pp(-7, -18), Pp(2, -10)]);                               // spike
  ev_poly(ev_c(EV.RUST_S), [Pp(-9, 3), Pp(-8, -7), Pp(2, -11), Pp(11, -6), Pp(12, 4), Pp(4, 8)]);
  ev_poly(ev_c(EV.RUST), [Pp(-7, -1), Pp(-5, -9), Pp(3, -11), Pp(10, -6), Pp(9, 1)]);
  ev_rim([Pp(-5, -9), Pp(3, -11), Pp(10, -6)], EV.RUST_HI, 230);
  if (!ev_fl) {
    line(EV.RUST_S, Pp(-6, -3), Pp(9, -2), 1.2);
    circle(EV.IRON_HI, ...Pp(-3, -6), 0.9); circle(EV.IRON_HI, ...Pp(5, -7), 0.9);
    rect(EV.SPEC, Pp(4, -9)[0] - 1, Pp(4, -9)[1], 2, 1);
  }
  // helm: low between the shoulders, jutting visor, broken horn
  const hx = X(5) + T - (o.heavy ? f * 2 : 0), hb = top + 2 - (o.heavy ? 1 : 0), H = dx => hx + f * dx;
  ev_poly(ev_c(EV.BONE_S), [[H(-3), hb - 16], [H(-9), hb - 25], [H(-13), hb - 25], [H(-7), hb - 13]]);
  ev_poly(ev_c(EV.IRON), [[H(-8), hb], [H(-9), hb - 12], [H(-5), hb - 18], [H(3), hb - 19], [H(8), hb - 14], [H(12), hb - 7], [H(9), hb]]);
  ev_flat(EV.IRON_S, [[H(-8), hb], [H(-9), hb - 12], [H(-5), hb - 18], [H(-1), hb - 18], [H(0), hb]]);
  ev_rim([[H(-5), hb - 18], [H(3), hb - 19], [H(8), hb - 14], [H(12), hb - 7]], EV.IRON_HI, 220);
  ev_poly(ev_fl ? [40, 34, 44] : EV.VOID, [[H(0), hb - 10.5], [H(12), hb - 8.5], [H(11.5), hb - 5.5], [H(0), hb - 7]], 1);
  if (!ev_fl) for (let i = 0; i < 3; i++) circle(EV.VOID, H(4 + i * 2.4), hb - 3, 0.8);
  ev_poly(ev_c(EV.IRON_S), [[H(3), hb - 19], [H(5), hb - 23], [H(6), hb - 17]]);                // snapped front horn
  const dim = o.heavy || state === 'stagger';
  ev_eye(H(5), hb - 8.6, q, 1.7, dim); ev_eye(H(9), hb - 8, q, 1.3, dim);
  if (state === 'windup') {
    glowAdd(tip[0], tip[1], 14 + 18 * q, [130, 60, 16], q);
    ev_glint(tip[0], tip[1], 3 + 4 * q, 255 * Math.min(1, q * 2));
  }
  if (state === 'recover') for (let i = 0; i < 4; i++) circle(PAL.MUTED, Math.trunc(tip[0] + (i - 1.5) * 7), r.bottom - 3, 2);
}

// v0.5 helper names kept as adapters (contract §4: the enemy functions of art.js may be redefined here).
function _artDrawHollow(r, f, state, t, q, body, dark, cloth, eyeCol, eyeGlow, tilt, bob, flash) {
  ev_fl = !!flash; try { ev_hollow({ r, rr: r, f, state, t, q, tilt, bob, en: null, elite: false, heavy: false, time: t }); } finally { ev_fl = false; }
}
function _artDrawArcher(r, f, state, t, q, body, dark, cloth, eyeCol, eyeGlow, tilt, bob, flash) {
  ev_fl = !!flash; try { ev_archer({ r, rr: r, f, state, t, q, tilt, bob, en: null, elite: false, heavy: false, time: t }); } finally { ev_fl = false; }
}
function _artDrawKnight(r, f, state, t, q, body, dark, cloth, eyeCol, eyeGlow, tilt, bob, flash) {
  ev_fl = !!flash; try { ev_knight({ r, rr: r, f, state, t, q, tilt, bob, en: null, elite: false, heavy: false, time: t }); } finally { ev_fl = false; }
}

/** Arrow at (x, y) flying with velocity (vx, vy): outlined shaft, iron head, crimson fletching. */
function drawArrow(x, y, vx, vy) {
  const sp = Math.hypot(vx, vy) || 1.0, dx = vx / sp, dy = vy / sp, Ln = 22;
  const tail = [x - dx * Ln, y - dy * Ln], nx = -dy, ny = dx;
  line([110, 60, 50], tail, [x - dx * (Ln + 26), y - dy * (Ln + 26)], 1, 140);
  ev_limb([[x, y], tail], EV.WOOD_HI, 1.6);
  ev_poly(EV.BLADE, [[x + dx * 7, y + dy * 7], [x + nx * 3.5 - dx, y + ny * 3.5 - dy], [x - nx * 3.5 - dx, y - ny * 3.5 - dy]], 1.6);
  for (const s of [-1, 1]) {
    poly(EV.CRIM_HI, [[tail[0] + dx * 6, tail[1] + dy * 6], [tail[0] + nx * 4 * s - dx, tail[1] + ny * 4 * s - dy], [tail[0] + dx * 1, tail[1] + dy * 1]]);
  }
  glowAdd(x, y, 10, [60, 40, 30], 0.7);
}

// ---------------------------------------------------------------- Ember Mite (wisp kind)
/** Ember Mite (S): bone-shelled flying insect, glowing molten abdomen, 4 wings, thin legs. */
function drawWisp(r, state, stateT, flash, hpRatio, time, trail = [0, -1], target = null) {
  let cx = r.centerx, cy = r.centery;
  let f = 1;
  if (target) f = target[0] >= cx ? 1 : -1;
  else if (Math.abs(trail[0]) > 0.08) f = trail[0] > 0 ? 1 : -1;
  else if (ea2_cur && ea2_cur.ea2) f = ea2_cur.ea2.vx >= 0 ? 1 : -1;
  const X = dx => cx + f * dx;
  ev_fl = !!flash;
  try {
    if (state === 'stunned') {
      const b = r.bottom;
      ellipse(PAL.BLACK, cx - 14, b - 4, 28, 6, 0, 100);
      for (let i = 0; i < 3; i++) {                                   // on its back, legs kicking
        const lx = cx - 6 + i * 6, k = Math.sin(time * 14 + i * 2) * 3;
        ev_limb([[lx, b - 8], [lx - 3 + k, b - 15], [lx + 1 + k, b - 20]], ev_c(EV.CHIT_S), 1.1);
      }
      ev_ell(ev_c([120, 62, 30]), cx - 8, b - 6, 7, 5, 0.2);
      ev_poly(ev_c(EV.CHIT_S), [[cx - 9, b - 6], [cx - 5, b - 1], [cx + 8, b - 1], [cx + 11, b - 6], [cx + 6, b - 10], [cx - 5, b - 10]]);
      ev_rim([[cx - 5, b - 10], [cx + 6, b - 10]], EV.CHIT_HI, 160);
      for (let i = 0; i < 3; i++) {
        const k = (((stateT * 1.4 + i / 3) % 1) + 1) % 1;
        circle([70, 64, 72], Math.trunc(cx + Math.sin(k * 6 + i) * 5), Math.trunc(b - 16 - k * 22), Math.max(1, Math.trunc(4 * (1 - k))), 0, 200);
      }
      ea_hpBar(r, hpRatio);
      return;
    }
    let q = 0;
    if (state === 'windup') {
      q = clamp01(stateT / ((typeof TABLES !== 'undefined' && TABLES.wisp && TABLES.wisp.windup) || 0.55));
      cx += vrandint(-2, 2) * q; cy += vrandint(-2, 2) * q;
      if (target) {                                    // dive aim line (#FF3A2E, 40%) + progress
        const tx = target[0], ty = target[1], dx = tx - cx, dy = ty - cy, d = Math.hypot(dx, dy) || 1;
        line(EV.AIM, [cx + dx / d * 10, cy + dy / d * 10], [tx, ty], 1, 102);
        const pe = Math.min(d, (d + 10) * easeOut(q));
        line(EV.GOLD, [cx + dx / d * 10, cy + dy / d * 10], [cx + dx / d * pe, cy + dy / d * pe], 1, 150);
        circle(EV.AIM, Math.trunc(tx), Math.trunc(ty), Math.trunc(8 + 6 * (1 - q)), 1, 160);
      }
    }
    const dive = state === 'dive';
    // ember trail behind the motion
    if (!ev_fl) for (let i = 1; i < 5; i++) {
      const wob = Math.sin(time * 9 + i) * 2;
      circle(EV.MOLT, Math.trunc(cx - trail[0] * i * 6 + trail[1] * wob), Math.trunc(cy - trail[1] * i * 6 + 3 + trail[0] * wob), 2.6 - i * 0.45, 0, 200 - i * 40);
    }
    const flap = Math.sin(time * 38), root = [X(-1), cy - 4];
    const wing = (a0, Lw, al) => {
      const a = a0 + flap * 32, tip = pt(root, a, Lw, f);
      const w = [root, pt(root, a + 9, Lw * 0.62, f), tip, pt(root, a - 11, Lw * 0.5, f)];
      ev_path(w); G.fillStyle = rgba(ev_fl ? EV.WHITE : [206, 186, 164], al); G.fill();
      G.strokeStyle = rgba([232, 214, 186], al * 1.6); G.lineWidth = 0.8; G.stroke();
    };
    wing(dive ? -175 : -150, 13, 55); wing(dive ? -165 : -125, 10, 50);         // far pair
    // molten abdomen
    const pul = 0.8 + 0.2 * Math.sin(time * 11), ax = X(-9), ay = cy + 3;
    glowAdd(ax, ay, 18 + 8 * pul + 8 * q, [170, 80, 16], Math.min(1, 0.7 + 0.3 * q));
    ev_ell(ev_c(lerpCol(EV.MOLT, EV.GOLD, q)), ax, ay, 7.5, 5.5, f * 0.35);
    if (!ev_fl) {
      for (const k of [-3, 1]) line(EV.OL, [ax + f * k - 1.5 * f, ay - 4.6], [ax + f * k + 1.5 * f, ay + 4.6], 1.2);
      G.beginPath(); G.ellipse(ax - f * 1, ay + 0.5, 3.6 * pul, 2.4 * pul, f * 0.35, 0, ev_TAU); G.fillStyle = rgb(EV.MOLT_HOT); G.fill();
    }
    // thin articulated legs, tucked back in a dive
    for (let i = 0; i < 3; i++) {
      const lx = X(-3 + i * 3), sw = Math.sin(time * 6 + i * 1.7) * 1.5, tuck = dive ? -5 : 0;
      const kn = [lx + f * (2 + tuck * 0.5) + sw, cy + 8], ft = [lx - f * (1 - tuck) + sw * 1.4, cy + 14 + (dive ? -4 : 0)];
      ev_limb([[lx, cy + 2], kn, ft], ev_c(i === 1 ? EV.CHIT : EV.CHIT_S), 1.1);
    }
    // bone carapace thorax with dorsal spines
    ev_poly(ev_c(EV.CHIT_S), [[X(-4), cy - 5], [X(-3), cy - 10], [X(-1), cy - 6]]);
    ev_poly(ev_c(EV.CHIT_S), [[X(0), cy - 6], [X(2), cy - 11], [X(3), cy - 5.5]]);
    ev_poly(ev_c(EV.CHIT), [[X(-5), cy + 3], [X(-6.5), cy - 2], [X(-2), cy - 6.5], [X(4), cy - 5.5], [X(6.5), cy], [X(3), cy + 4]]);
    ev_flat(EV.CHIT_S, [[X(-5), cy + 3], [X(-6.5), cy], [X(6.5), cy + 0.5], [X(3), cy + 4]]);
    ev_rim([[X(-6), cy - 2], [X(-2), cy - 6], [X(4), cy - 5]], EV.CHIT_HI, 230);
    if (!ev_fl) line(EV.CHIT_S, [X(-1), cy - 5.5], [X(0.5), cy + 2], 1);
    // skull-like head with mandibles
    const hx = X(8), hy = cy - 1;
    ev_limb([[X(9), hy + 2], [X(12.5), hy + 3.5], [X(11), hy + 5.5]], ev_c(EV.CHIT_S), 1);
    ev_circ(ev_c(EV.CHIT), hx, hy, 3.8);
    ellipse(EV.VOID, X(8.6) - 1.8, hy - 2.8, 3.6, 3.2);
    ev_eye(X(8.8), hy - 1.3, q, 1.1, state === 'stagger');
    wing(dive ? -170 : -140, 15, 70); wing(dive ? -160 : -112, 11, 62);          // near pair
    if (state === 'windup') ev_glint(X(12), hy + 3, 2 + 3 * q, 255 * Math.min(1, q * 2));
  } finally { ev_fl = false; }
  ea_hpBar(r, hpRatio);
}

// ---------------------------------------------------------------- Gnawer (enemies2.js; hooked from enemy_anim.js)
/** Ground pose of the Gnawer: cracked bone-plated crawler; elites gain asymmetric slag armor + molten fissures. */
function ev_gnawerGround(en, r, fl) {
  const f = en.facing >= 0 ? 1 : -1, st = en.state;
  const q = st === 'windup' ? clamp01(en.state_t / tuneOr('e2_gnawer_windup', 0.4)) : 0;
  const gait = ea2_gait(en.state_t, st), tm = en.time;
  const cx = r.centerx - f * q * 3, bot = r.bottom, X = dx => cx + f * dx;
  const elite = !!en.rm_elite;
  ev_fl = !!fl;
  try {
    e2_shadow(r, r.w + 10);
    for (let i = 0; i < 3; i++) {                                   // six spindly legs (three visible pairs)
      const lx = X(-8 + i * 8), [sx, up] = an_step(gait.ph * 1.6 + i * 2.1, 0.5), ph = sx * 5 * gait.amt, lift = up * 4 * gait.amt;
      ev_limb([[lx, bot - 9], [lx - f * 3 + f * ph * 0.6, bot - 14 - lift * 0.6 - (i === 1 ? 2 : 0)], [lx + f * 2 + f * ph, bot - 1 - lift]], ev_c(EV.BONE_S), 1.5);
    }
    const tw = Math.sin(tm * 7) * 2;
    ev_limb([[X(-12), bot - 10], [X(-18), bot - 13 + tw], [X(-24), bot - 11 + tw * 0.5], [X(-29), bot - 7]], ev_c(EV.BONE_D), 1.6);
    const by = bot - 12 - q * 2;
    ev_ell(ev_c(EV.ASHB), cx, by, 14, 7.5, 0);
    ev_flat(EV.ASHB_S, [[X(-13), by + 1], [X(13), by + 1], [X(9), by + 6], [X(-9), by + 6]]);
    for (let i = 0; i < 3; i++) {                                   // cracked bone plates along the back
      const px = X(-9 + i * 7), py = by - 4 - Math.sin((i + 0.5) / 3 * Math.PI) * 1.5;
      ev_poly(ev_c(i === 1 ? EV.BONE : EV.BONE_S), [[px - f * 5, py + 4], [px - f * 4, py - 2], [px + f * 1, py - 4], [px + f * 5, py - 1.5], [px + f * 4, py + 4]]);
      if (!ev_fl) {
        lines(EV.OL, false, [[px - f * 0.5, py - 3.5], [px + f * 0.5, py], [px - f * 1.5, py + 3]], 1);
        ev_rim([[px - f * 4, py - 2], [px + f * 1, py - 4], [px + f * 5, py - 1.5]], EV.BONE_HI, 200);
      }
    }
    if (elite) {                                                    // asymmetric slag armor, near shoulder only
      ev_poly(ev_c(EV.IRON_S), [[X(5), by - 12], [X(4), by - 20], [X(8), by - 12]]);
      ev_poly(ev_c(EV.IRON_S), [[X(9), by - 10], [X(11), by - 16], [X(12), by - 8]]);
      ev_poly(ev_c(EV.IRON), [[X(1), by - 4], [X(3), by - 11], [X(8), by - 13], [X(13), by - 8], [X(13), by - 1], [X(6), by + 1]]);
      ev_rim([[X(3), by - 11], [X(8), by - 13], [X(13), by - 8]], EV.IRON_HI, 200);
      ev_fissure([[X(-15), by - 1], [X(-10), by - 5], [X(-6), by - 2], [X(-2), by - 7], [X(1), by - 4]], tm);
      ev_fissure([[X(4), by - 9], [X(7), by - 6], [X(10), by - 9], [X(12), by - 4]], tm + 1);
      ev_fissure([[X(-6), by + 3], [X(-2), by + 1], [X(3), by + 4]], tm + 2);
      if (!ev_fl) glowAdd(X(-2), by - 3, 22, [150, 60, 12], 0.6);
    }
    // skull head low and forward; jaw gapes on the windup / bite
    const hx = X(14), hy = bot - 11, gape = st === 'windup' ? 3 * q : st === 'bite' ? 4 : 0;
    ev_poly(ev_c(EV.BONE_S), [[hx - f * 4, hy + 1], [hx + f * 8, hy + 1 + gape * 0.6], [hx + f * 7, hy + 3 + gape], [hx - f * 3, hy + 3 + gape * 0.5]]);
    const tc = ev_c(lerpCol(EV.BONE_HI, EV.GOLD, q));
    rect(tc, Math.min(hx + f * 6, hx + f * 8), hy - 1, 2, 4 + gape);
    ev_poly(ev_c(EV.BONE), [[hx - f * 5, hy - 6], [hx + f * 6, hy - 5], [hx + f * 10, hy - 1], [hx + f * 9, hy + 1], [hx - f * 4, hy + 2]]);
    ev_flat(EV.BONE_S, [[hx - f * 5, hy - 2], [hx + f * 9, hy], [hx + f * 9, hy + 1], [hx - f * 4, hy + 2]]);
    ev_rim([[hx - f * 4, hy - 6], [hx + f * 6, hy - 5], [hx + f * 10, hy - 1]], EV.BONE_HI, 220);
    if (elite) ev_poly(ev_c(EV.BONE_S), [[hx - f * 3, hy - 5], [hx - f * 7, hy - 12], [hx - f * 1, hy - 5]]);
    ellipse(EV.VOID, hx + f * 1 - 2.5, hy - 5, 5, 4);
    const dim = st === 'stagger' || st === 'landed';
    ev_eye(hx + f * 1, hy - 3, q, st === 'windup' ? 1.6 : 1.2, dim);
    if (st === 'windup') ev_glint(hx + f * 10, hy + 1, 2 + 3 * q, 255 * Math.min(1, q * 2));
  } finally { ev_fl = false; }
}

// =====================================================================================
// V2b enemy visual upgrade: Reassembler, Pyre Priest, Mourner, Censer Bearer, Lantern Widow,
// Bonehound. Same recipe and telegraph language as the V2 block above (outline, two-tone shade,
// rim, red eyes -> #FFD24A + strike-point glint on the windup, elite = molten fissures).
// The v0.5 drawings are kept above as drawReassembler_v05 / drawPriest_v05 / drawMourner_v05.
// Draw-only: reads state, never writes gameplay state, never calls rng(). Anchors the game
// reads elsewhere (censerPos, lanternPos, smear pivots in enemy_anim.js) are kept.
// =====================================================================================
const EV2 = {
  BRASS: [170, 122, 52], BRASS_S: [104, 70, 30], BRASS_HI: [226, 178, 96],
  SACK: [80, 66, 58], SACK_S: [54, 43, 40], SACK_D: [36, 28, 29], SACK_HI: [134, 112, 94],
  WID: [44, 36, 56], WID_S: [29, 23, 38], WID_D: [18, 14, 24], WID_HI: [96, 84, 122], LACE: [120, 108, 138],
  SHR: [70, 64, 78], SHR_S: [48, 43, 56], SHR_D: [32, 28, 38], SHR_HI: [130, 122, 142],
  CRIM2: [122, 22, 34], CRIM2_S: [74, 12, 22], CRIM2_HI: [178, 60, 60], GILT: [190, 140, 60],
  SMOKE: [96, 88, 104], LIGHT: [255, 214, 140],
};
/** Context of the enemy being drawn (ea2 wrapper): animator, elite, heavy-hit, animation clock. */
function ev_ctxOf(en, fallbackT) {
  const a = en && en.ea2;
  return { en, a, elite: !!(en && en.rm_elite), heavy: !!(a && a.heavy && a.hitK > 0.2), time: a ? a.t : fallbackT };
}
/** Smooth idle/walk bob (no integer stepping). */
function ev_bob(state, t, k = 1.2) {
  return (state === 'idle' || state === 'chase' || state === 'move' || state === 'stalk') ? Math.sin(t * (state === 'idle' ? 3 : 9)) * k : 0;
}
/** Shortens segment a->b by g0 at a and g1 at b. */
function ev_short(a, b, g0, g1) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 0.001, ux = dx / L, uy = dy / L;
  return [[a[0] + ux * g0, a[1] + uy * g0], [b[0] - ux * g1, b[1] - uy * g1]];
}
/** Outlined bone: tapered shaft with double-knob ends (epiphyses); r1/r2 = end radii. Rim on the top edge. */
function ev_boneSeg(a, b, r1, r2, col) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 0.001, nx = -dy / L, ny = dx / L;
  for (let pass = 0; pass < 2; pass++) {
    const e = pass ? 0 : 1, w1 = r1 * 0.5 + e, w2 = r2 * 0.5 + e;
    G.fillStyle = pass ? rgb(col) : rgb(EV.OL);
    G.beginPath();
    G.moveTo(a[0] + nx * w1, a[1] + ny * w1); G.lineTo(b[0] + nx * w2, b[1] + ny * w2);
    G.lineTo(b[0] - nx * w2, b[1] - ny * w2); G.lineTo(a[0] - nx * w1, a[1] - ny * w1); G.closePath(); G.fill();
    G.beginPath();
    for (let i = 0; i < 4; i++) {
      const p = i < 2 ? a : b, rr = i < 2 ? r1 : r2, s = i % 2 ? 1 : -1, k = rr * 0.6 + e;
      const x = p[0] + nx * s * rr * 0.42, y = p[1] + ny * s * rr * 0.42;
      G.moveTo(x + k, y); G.arc(x, y, k, 0, ev_TAU);
    }
    G.fill();
  }
  if (!ev_fl) {
    const s = ny < 0 ? 1 : -1;
    line(EV.BONE_D, [a[0] - nx * s * r1 * 0.3, a[1] - ny * s * r1 * 0.3], [b[0] - nx * s * r2 * 0.3, b[1] - ny * s * r2 * 0.3], 1, 200);
    ev_rim([[a[0] + nx * s * r1 * 0.35, a[1] + ny * s * r1 * 0.35], [b[0] + nx * s * r2 * 0.35, b[1] + ny * s * r2 * 0.35]], EV.BONE_HI, 190);
  }
}
/** Ember thread binding two loose bones + a hot joint node (the Reassembler's sinew). */
function ev_thread(a, b, k = 1) {
  if (ev_fl) { circle(EV.WHITE, b[0], b[1], 1.4, 0, 200); return; }
  line(EV.MOLT, a, b, 1, 150 * k);
  circle(EV.MOLT, b[0], b[1], 1.6 * Math.max(0.5, k)); circle(EV.MOLT_HOT, b[0], b[1], 0.8 * Math.max(0.5, k));
}
/** Two gapped bones p0->p1->p2 tied at p1 by an ember thread. */
function ev_gapLimb(p0, p1, p2, r0, r1, r2, col, gap, k) {
  const [a0, a1] = ev_short(p0, p1, 0, gap), [b0, b1] = ev_short(p1, p2, gap, 0);
  ev_boneSeg(a0, a1, r0, r1, col); ev_boneSeg(b0, b1, r1, r2, col);
  ev_thread(a1, p1, k); ev_thread(b0, p1, k);
}
/** Glowing mended seam (the Reassembler's cracked skull), always lit. */
function ev_seam(pts, time, k) {
  if (ev_fl) return;
  G.lineJoin = 'round'; G.lineCap = 'round';
  G.beginPath(); G.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) G.lineTo(pts[i][0], pts[i][1]);
  G.strokeStyle = rgb(EV.OL); G.lineWidth = 1.8; G.stroke();
  G.strokeStyle = rgba(lerpCol(EV.MOLT, EV.GOLD, k), 170 + 60 * Math.sin(time * 4)); G.lineWidth = 0.8; G.stroke();
}

// ---------------------------------------------------------------- Reassembler (M)
/** Loose bones held by ember threads; a femur club; an ember heart in the ribs. Same signature as v0.5. */
function drawReassembler(r, facing, state, stateT, windup, flash, hpRatio, pileLeft = null) {
  const f = facing >= 0 ? 1 : -1;
  const en = ea2_cur && ea2_cur.rect ? ea2_cur : null, c = ev_ctxOf(en, stateT);
  ev_fl = !!flash;
  try {
    if (state === 'pile') { ev_reaPile(r, f, stateT, pileLeft, c); return; }
    const wl = (en && en.windup_len) || windup;
    const q = state === 'windup' && wl > 0 ? clamp01(stateT / wl) : 0;
    ea2_level(() => ellipse(PAL.BLACK, r.x - 6, r.bottom - 3, r.w + 12, 6, 0, 100));
    ev_reassembler(r, f, state, stateT, q, c);
    if (state === 'windup') _artWarnMark([r.centerx, r.top - 14], EV.GOLD, q);
    if (state === 'stagger') _artStaggerStars([r.centerx, r.top - 4], stateT);
  } finally { ev_fl = false; }
  _artHpBar(r, hpRatio);
}

function ev_reassembler(r, f, state, t, q, c) {
  const cx = r.centerx, X = dx => cx + f * dx, a = c.a;
  const bob = ev_bob(state, t, 1.3);
  let T = 0;
  if (state === 'stagger') T = -f * 5; else if (state === 'windup') T = -f * 4 * easeOut(q);
  else if (state === 'attack') T = f * 4; else if (state === 'recover') T = f * 2;
  T = f * ea2_blend('tilt', f * T);
  // freshly risen: pieces fly in along arcs and snap together
  const loose = a && a.prevSt === 'pile' && state === 'recover' ? Math.pow(1 - clamp01(a.stT / 0.24), 2) : 0;
  const rattle = a && a.hitK > 0 ? Math.sin(c.time * 70) * 1.4 * a.hitK : 0;
  const top = r.top + bob, hipY = r.bottom - 19, gap = 1.6 + loose * 5 + Math.abs(rattle) * 0.6;
  const fly = (p, k) => (loose ? [p[0] + (p[0] - cx) * loose * k, p[1] + (p[1] - (top + 25)) * loose * k - loose * 6 * k] : p);
  const thr = 0.85 + 0.15 * Math.sin(c.time * 5);
  // legs: gapped thigh + shin, IK knee, far leg darker
  const gait = ea2_gait(t, state);
  for (const s of [-f, f]) {
    const near = s === f, hip = [cx + s * 2.5, hipY];
    let foot = ea2_footPos(cx, r.bottom - 1, s, f, 4, 8, 4, gait);
    if (state === 'stagger') foot = [cx + s * 6 - f * 3, r.bottom - 1];
    else if (state === 'windup' || state === 'attack') foot = [cx + s * 6 + (near ? f * 3 : 0), r.bottom - 1];
    foot[0] = cx + f * ea2_blend(near ? 'footN' : 'footF', f * (foot[0] - cx));
    const knee = ea2_ik(hip, foot, 9.5, 9.5, f);
    ev_gapLimb(fly(hip, 0.3), fly(knee, 0.6), foot, 2.6, 2.2, 2, ev_c(near ? EV.BONE_S : EV.BONE_D), gap, thr);
    ev_poly(ev_c(near ? EV.BONE_S : EV.BONE_D), [[foot[0] - f * 2.5, foot[1] - 3], [foot[0] + f * 5.5, foot[1] - 1], [foot[0] + f * 5.5, foot[1] + 1], [foot[0] - f * 2.5, foot[1] + 1]], 1.5);
  }
  // back arm: limp, swinging against the near leg; raised for balance on the windup
  const bsh = fly([X(-2) + T, top + 18], 1), sw = Math.sin(gait.ph) * gait.amt * 30 + (state === 'windup' ? 40 * easeOut(q) : 0);
  const bel = pt(bsh, 100 - sw, 8, f), bha = pt(bel, 80 - sw * 1.2, 8, f);
  ev_gapLimb(bsh, fly(bel, 1), fly(bha, 1.2), 2, 1.8, 1.6, ev_c(EV.BONE_D), gap, thr);
  // pelvis
  const pv = fly([X(0) + T * 0.2, hipY - 2], 0.4);
  ev_poly(ev_c(EV.BONE_S), [[pv[0] - 6, pv[1]], [pv[0] - 4, pv[1] - 3.5], [pv[0] + 4, pv[1] - 3.5], [pv[0] + 6, pv[1]], [pv[0] + 3.5, pv[1] + 3], [pv[0], pv[1] + 1.5], [pv[0] - 3.5, pv[1] + 3]], 1.5);
  if (!ev_fl) { circle(EV.VOID, pv[0] - 2.5, pv[1] - 0.5, 1.1); circle(EV.VOID, pv[0] + 2.5, pv[1] - 0.5, 1.1); }
  // spine: lumbar vertebrae with gaps between pelvis and ribcage, one neck vertebra above it
  const sp0 = fly([X(0) + T * 0.2, hipY - 4], 0.4), sp1 = fly([X(2) + T, top + 13], 0.6);
  for (let i = 0; i < 3; i++) {
    const u = i * 0.17, x = lerp(sp0[0], sp1[0], u), y = lerp(sp0[1], sp1[1], u);
    ev_ell(ev_c(i % 2 ? EV.BONE_S : EV.BONE), x, y, 2.1, 1.5, 0, 1.4);
  }
  ev_ell(ev_c(EV.BONE_S), sp1[0], sp1[1], 1.8, 1.5, 0, 1.4);
  // ribcage: one bone cage with dark gaps; the ember heart shows through and brightens to gold
  // through the windup (telegraph)
  const ch = fly([X(1.5) + T * 0.8, top + 21], 0.5), pul = 0.85 + 0.15 * Math.sin(c.time * 6), C = (dx, dy) => [ch[0] + f * dx, ch[1] + dy];
  ev_poly(ev_c(EV.BONE_S), [C(-4.5, -5.5), C(2.5, -6.5), C(6.5, -3.5), C(7, 1.5), C(4.5, 5.5), C(-0.5, 6.5), C(-4.5, 4), C(-5.5, -0.5)], 1.5);
  ev_flat(EV.BONE_D, [C(-4.5, -5.5), C(-1, -6), C(-1.5, 6.2), C(-4.5, 4), C(-5.5, -0.5)]);
  const heart = lerpCol(EV.MOLT, EV.GOLD, q);
  if (!ev_fl) {
    for (let i = 0; i < 3; i++) { const y = -3 + i * 3.2, w = 5.2 - Math.abs(i - 0.8) * 0.9; line(EV.VOID, C(-3.5, y), C(w, y + 0.6), 1.5); }
    glowAdd(ch[0], ch[1], 12 + 12 * q, q > 0.05 ? [160, 110, 30] : [140, 56, 14], 0.55 + 0.45 * q);
    for (let i = 0; i < 3; i++) { const y = -3 + i * 3.2; line(heart, C(-0.5, y + 0.3), C(2.5, y + 0.4), 1.2, (i === 1 ? 255 : 170) * pul); }
    line(EV.BONE_HI, C(4.8, -4.5), C(5.6, 3.5), 1, 200);                                              // sternum
    ev_rim([C(-3, -5.8), C(2.5, -6.5), C(6.5, -3.5)], EV.BONE_HI, 210);
  }
  circle(ev_c(heart), ch[0] + f * 1, ch[1] + 0.4, 1.5 * pul + 0.8 * q);
  if (c.elite) ev_eliteHumanoid(X, T, top + 12, hipY, c.time);
  // skull: cracked, mended with a glowing seam; jaw hangs crooked
  const hs = fly([X(3) + T - (c.heavy ? f * 2 : 0), top + 8 + rattle * 0.5], 1.2);
  ev_skull(hs[0], hs[1], f, 7, q, state === 'windup' ? 2.5 * q : state === 'attack' ? 3 : 1, c.heavy || state === 'stagger');
  ev_seam([[hs[0] - f * 0.5, hs[1] - 6.8], [hs[0] - f * 2.2, hs[1] - 4], [hs[0] - f * 1.2, hs[1] - 2], [hs[0] - f * 3.2, hs[1] + 0.5]], c.time, q);
  // club arm: same shoulder / sweep as the v0.5 art + the enemy_anim.js smear (pivot [3, 18], -133 -> 14)
  const sh = fly([X(3) + T, top + 18], 0.6);
  let ang;
  if (state === 'windup') ang = -40 - 93 * easeOut(q);
  else if (state === 'attack') ang = -133 + 147 * easeOut(clamp01(t / 0.12));
  else if (state === 'recover') ang = 14 + 26 * easeOut(clamp01(t / 0.4));
  else if (state === 'stagger') ang = 62;
  else ang = 55 + Math.sin(t * 2.6) * 6 + Math.sin(gait.ph) * gait.amt * 10;
  ang = ea2_blend('ang', ang);
  const hand = fly(pt(sh, ang, 11, f), 1), elbow = fly(pt(sh, ang + 28, 6, f), 0.8);
  ev_gapLimb(sh, elbow, hand, 2.3, 2, 1.8, ev_c(EV.BONE), gap * 0.8, thr);
  // the club: a big femur, knobbed head outward
  const c0 = fly(pt(hand, ang, -4, f), 1.4), c1 = fly(pt(hand, ang, 23, f), 1.4);
  ev_boneSeg(c0, c1, 2.6, 4.6, ev_c(EV.BONE));
  if (!ev_fl) {
    line(EV.OL, pt(c1, ang, -8, f), pt(pt(c1, ang, -5, f), ang + 90, 1.5, f), 1);              // chip
    if (q > 0) ev_rim([pt(pt(c1, ang, -6, f), ang - 90, 2.2, f), pt(c1, ang - 70, 3.5, f), pt(c1, ang - 10, 4.4, f)], EV.GOLD, 255 * Math.min(1, q * 1.6), 1 + q);
  }
  ev_circ(ev_c(EV.BONE_S), hand[0], hand[1], 2.2, 1.4);
  if (state === 'windup') ev_glint(c1[0], c1[1], 2 + 4 * q, 255 * Math.min(1, q * 2.2));
}

/** Collapsed heap. pileLeft (s) < 1: the bones tremble, ember threads reach for the skull and it lights. */
function ev_reaPile(r, f, t, pileLeft, c) {
  const cx = r.centerx, base = r.bottom, time = c.time;
  const k = pileLeft !== null && pileLeft !== undefined && pileLeft < 1 ? 1 - pileLeft : 0;
  const shake = k ? k * 2.5 + 0.6 : 0, ox = Math.sin(t * 55) * shake;
  ellipse(PAL.BLACK, cx - 22, base - 5, 44, 8, 0, 110);
  ellipse(EV.VOID, cx - 18, base - 6, 36, 6, 0, 120);                                 // ash
  const sk = [cx + 4 * f + ox, base - 8 - k * k * 5];
  for (let i = 0; i < EA_PILE_BONES.length; i++) {
    const [x0, y0, x1, y1] = EA_PILE_BONES[i], jy = Math.sin(t * 47 + x0) * shake * 0.6;
    const lift = k * k * 3 * (i % 2 ? 1 : 0.5);
    const a = [cx + x0 * f + ox, base + y0 + jy - lift], b = [cx + x1 * f + ox, base + y1 + jy - lift];
    ev_boneSeg(a, b, 2.2, 2, ev_c(i % 3 === 0 ? EV.BONE_D : EV.BONE_S));
    if (k > 0 && !ev_fl) {                                                            // threads reach for the skull
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], e = [lerp(m[0], sk[0], k), lerp(m[1], sk[1], k)];
      line(EV.MOLT, m, e, 1, 200 * k); circle(EV.MOLT_HOT, e[0], e[1], 0.9, 0, 255 * k);
    }
  }
  // ribs half-buried
  for (let i = 0; i < 3; i++) ev_limb([[cx - f * (10 - i * 3) + ox, base - 2], [cx - f * (8 - i * 3) + ox, base - 8 - i], [cx - f * (4 - i * 3) + ox, base - 9 - i]], ev_c(EV.BONE_S), 1.4);
  // the ember heart, faint until it rekindles
  if (!ev_fl) glowAdd(cx - f * 2, base - 5, 10 + 18 * k, k > 0.3 ? [160, 110, 30] : [110, 40, 12], 0.35 + 0.65 * k);
  circle(lerpCol([120, 50, 24], EV.GOLD, k), cx - f * 2 + ox, base - 5, 2 + k * 1.5);
  ev_skull(sk[0], sk[1], f, 6.5, k, 0.5, k <= 0);
  if (k > 0.35) ev_glint(sk[0] + f * 2.5, sk[1], 2 + 3 * k, 255 * Math.min(1, (k - 0.35) * 3));
}

// ---------------------------------------------------------------- Pyre Priest (M)
/** Tall hooded fire-cultist: crimson robe with gilt stole and burnt hem, bone mask, brazier staff. */
function drawPriest(r, facing, state, stateT, flash, hpRatio, time, fade = 1) {
  const f = facing >= 0 ? 1 : -1;
  const en = ea2_cur && ea2_cur.rect ? ea2_cur : null, c = ev_ctxOf(en, time);
  if (fade < 1) { G.save(); G.globalAlpha *= Math.max(0, fade); }
  ev_fl = !!flash;
  try {
    ea2_level(() => ellipse(PAL.BLACK, r.x - 8, r.bottom - 3, r.w + 16, 6, 0, 100 * fade));
    ev_priest(r, f, state, stateT, c, en);
  } finally { ev_fl = false; if (fade < 1) G.restore(); }
  if (state === 'stagger') _artStaggerStars([r.centerx, r.top - 6], stateT);
  _artHpBar(r, hpRatio);
}

function ev_priest(r, f, state, t, c, en) {
  const cx = r.centerx, X = dx => cx + f * dx, bot = r.bottom, a = c.a, time = c.time;
  const P = typeof TABLES !== 'undefined' && TABLES.priest ? TABLES.priest : { cast_gap: 0.35, cast_count: 3, blink_windup: 0.5 };
  const gait = ea2_gait(t, state);
  // cast: staff hoisted (0.18 s), then a stamp on every pillar; recover lowers it again
  let raise = 0, stamp = 0, heat = 0;
  if (state === 'cast') {
    raise = easeOut(clamp01(t / 0.18));
    if (t < P.cast_gap * P.cast_count) { const u = (t % P.cast_gap) / P.cast_gap; stamp = (1 - u) ** 3; }
    heat = 1;
  } else if (state === 'recover' && a && a.prevSt === 'cast') { raise = 1 - easeOut(clamp01(t / 0.35)); heat = raise; }
  // flame builds as the next cast comes off cooldown (visual anticipation only)
  if ((state === 'move' || state === 'idle') && en && typeof en.cast_cd === 'number' && en.cast_cd < 0.4) heat = Math.max(heat, 0.5 * (1 - en.cast_cd / 0.4));
  const blink = state === 'blink' ? clamp01(t / (P.blink_windup || 0.5)) : 0;
  let T = 0;
  if (state === 'stagger') T = -f * 5; else if (state === 'cast') T = -f * 2 * raise + f * 1.5 * stamp;
  T = f * ea2_blend('tilt', f * T);
  const crouch = blink * 4, top = r.top + crouch + ev_bob(state, t, 0.8);
  const sway = Math.sin(time * 2.2) * 1.2 + Math.sin(gait.ph) * gait.amt * 2.4;
  // feet peeking under the hem
  for (const s of [-f, f]) {
    const foot = ea2_footPos(cx, bot - 1, s, f, 3.5, 6, 2.5, gait);
    ev_poly(ev_c(s === f ? EV.IRON_S : EV.VOID), [[foot[0] - f * 2.5, foot[1] - 3], [foot[0] + f * 4.5, foot[1] - 1.5], [foot[0] + f * 4.5, foot[1] + 1], [foot[0] - f * 2.5, foot[1] + 1]], 1.4);
  }
  // back sleeve (behind the robe)
  const bsh = [X(-4) + T, top + 18];
  const bha = state === 'cast' ? [X(9) + T, top + 21 - 6 * raise] : [X(-7) + T * 0.5 - f * sway * 0.4, top + 33];
  ev_cap(bsh, bha, 3.2, 4.2, ev_c(EV2.CRIM2_S));
  ev_circ(ev_c(EV.BONE_S), bha[0] + f * 1.5, bha[1] + 1, 1.8, 1.4);
  // the robe: long A-line, ragged hem swinging with the walk
  const hem = [[X(13) + sway, bot - 1], [X(10) + sway * 0.8, bot + 1], [X(5) + sway * 0.5, bot - 2], [X(0) + sway * 0.4, bot + 1],
    [X(-5) + sway * 0.6, bot - 2], [X(-10) + sway, bot + 1], [X(-14) + sway * 1.2, bot - 1]];
  const robe = [[X(-5) + T, top + 12], [X(5) + T, top + 12], [X(9) + T, top + 18], ...hem, [X(-10) + T * 0.5, top + 20]];
  ev_poly(ev_c(EV2.CRIM2), robe);
  ev_flat(EV2.CRIM2_S, [[X(-5) + T, top + 12], [X(-1) + T, top + 12], [X(-2) + sway * 0.5, bot - 1], hem[4], hem[5], hem[6], [X(-10) + T * 0.5, top + 20]]);
  if (!ev_fl) {
    // burnt hem: ember edge + ash stains climbing the cloth
    lines(EV.MOLT, false, hem, 1.4, 170 + 50 * Math.sin(time * 3));
    for (let i = 0; i < 4; i++) { const hx = X(-9 + i * 6) + sway * 0.7; line(EV.ROBE_D, [hx, bot - 2], [hx + f * 1.5, bot - 8 - (i % 2) * 3], 1.2, 200); }
    // gilt stole down the front, folds
    const s0 = X(3) + T, s1 = X(6) + sway * 0.6;
    poly(EV2.CRIM2_S, [[s0 - f * 1.5, top + 13], [s0 + f * 1.5, top + 13], [s1 + f * 2, bot - 4], [s1 - f * 2, bot - 4]]);
    line(EV2.GILT, [s0 - f * 1.5, top + 14], [s1 - f * 2, bot - 4], 1, 220); line(EV2.GILT, [s0 + f * 1.5, top + 14], [s1 + f * 2, bot - 4], 1, 220);
    for (let i = 0; i < 3; i++) { const y = top + 24 + i * 8, x = lerp(s0, s1, (y - top - 13) / (bot - top - 17)); poly(EV2.GILT, [[x, y - 2], [x + 1.6, y], [x, y + 2], [x - 1.6, y]]); }
    line(EV2.CRIM2_S, [X(-6) + T * 0.6, top + 24], [X(-8) + sway, bot - 3], 1.2); line(EV2.CRIM2_HI, [X(9) + T * 0.4, top + 26], [X(11) + sway, bot - 4], 1, 120);
    line(EV.ROBE_D, [X(-8) + T * 0.5, top + 27], [X(8) + T * 0.5, top + 26], 2);                    // cord belt
  }
  ev_rim([[X(5) + T, top + 12], [X(9) + T, top + 18], [X(13) + sway, bot - 1]], EV2.CRIM2_HI, 200);
  if (c.elite) {
    ev_fissure([[X(-6) + T * 0.5, top + 22], [X(-3), top + 32], [X(-6), top + 40], [X(-3) + sway, bot - 6]], time);
    ev_fissure([[X(6), top + 30], [X(8) + sway * 0.5, top + 38], [X(6) + sway, bot - 8]], time + 1);
  }
  // tall hood, tip swept back; bone mask in the dark with red eyes
  const hx = X(2) + T - (c.heavy ? f * 2 : 0), hy = top + 7, H = dx => hx + f * dx;
  ev_poly(ev_c(EV2.CRIM2_S), [[H(-8), hy + 9], [H(-8), hy - 1], [H(-5), hy - 8], [H(-11), hy - 16], [H(0), hy - 11], [H(6), hy - 5], [H(8), hy + 3], [H(7), hy + 10]]);
  ev_flat(EV.CRIM_S, [[H(-8), hy + 9], [H(-8), hy - 1], [H(-5), hy - 8], [H(-11), hy - 16], [H(-3), hy - 9], [H(-2), hy + 10]]);
  ev_rim([[H(0), hy - 11], [H(6), hy - 5], [H(8), hy + 3]], EV2.CRIM2_HI, 220);
  ellipse(ev_fl ? [40, 34, 44] : EV.VOID, H(3) - 4.5, hy - 4, 9, 12);
  ev_poly(ev_c(EV.BONE_S), [[H(1), hy - 1], [H(6.5), hy - 1.5], [H(6), hy + 4], [H(4), hy + 6.5], [H(1.5), hy + 4]], 1);    // bone mask
  if (!ev_fl) { line(EV.OL, [H(3), hy + 4.5], [H(5.5), hy + 4], 1); line(EV.BONE_HI, [H(2), hy - 1], [H(6), hy - 1.4], 1, 200); }
  const eq = state === 'cast' ? 1 : blink > 0 ? blink : heat * 0.5, dim = c.heavy || state === 'stagger';
  ev_eye(H(2.6), hy + 1, eq, 1.1, dim); ev_eye(H(5.2), hy + 0.8, eq, 1.3, dim);
  // staff: hoisted on the cast, stamped down on every pillar
  const lift = raise * 11 - stamp * 5, hand = [X(12) + T, top + 25 - lift];
  const sTop = [X(13.5) + T, top - 3 - lift], sBot = [X(11) + T * 0.4, bot - lift * 0.9];
  ev_cap(sBot, sTop, 1.3, 1.5, ev_c(EV.WOOD));
  if (!ev_fl) { line(EV.WOOD_HI, [sBot[0] + f * 0.6, sBot[1] - 4], [sTop[0] + f * 0.6, sTop[1] + 6], 1, 140); line(EV.LEATHER, [hand[0] - 2, hand[1] - 2.5], [hand[0] + 2, hand[1] + 2.5], 2.5); }
  // brazier head: two iron horns cradling the flame
  ev_poly(ev_c(EV.IRON), [[sTop[0] - 5, sTop[1] - 2], [sTop[0] - 3.5, sTop[1] + 3], [sTop[0] + 3.5, sTop[1] + 3], [sTop[0] + 5, sTop[1] - 2], [sTop[0] + 2, sTop[1] + 0.5], [sTop[0] - 2, sTop[1] + 0.5]], 1.4);
  ev_rim([[sTop[0] - 3.5, sTop[1] + 2.5], [sTop[0] + 3.5, sTop[1] + 2.5]], EV.IRON_HI, 180);
  const fl = 1 + 0.12 * Math.sin(time * 13) + 0.6 * heat + 0.5 * stamp - 0.5 * blink - (state === 'stagger' ? 0.35 : 0);
  if (!ev_fl) glowAdd(sTop[0], sTop[1] - 5, 16 + 18 * fl, heat > 0.5 ? [170, 110, 30] : [150, 60, 16], Math.min(1, 0.55 + 0.35 * fl));
  if (typeof _flame === 'function') _flame([sTop[0], sTop[1] - 1], 7 * fl, 11 * fl, time, 2, 1);
  if (heat > 0.5 && !ev_fl) circle(EV.GOLD, sTop[0], sTop[1] - 4, 1.6 * fl, 0, 220);
  if (state === 'cast' || heat > 0.3) ev_glint(sTop[0], sTop[1] - 8 * fl, 2 + 3 * Math.max(stamp, heat * 0.5), 255 * Math.min(1, heat * (0.5 + stamp)));
  // front sleeve + bony hand on the staff
  ev_cap([X(4) + T, top + 16], hand, 3, 3.8, ev_c(EV2.CRIM2));
  ev_rim([[X(4) + T, top + 14], [hand[0], hand[1] - 3]], EV2.CRIM2_HI, 160);
  ev_circ(ev_c(EV.BONE_S), hand[0], hand[1], 2.1, 1.4);
  // blink: the robe sheds embers and ash as it is drawn under
  if (blink > 0 && !ev_fl) for (let i = 0; i < 6; i++) {
    const u = (blink * 1.4 + hh(i * 7)) % 1, ex = X(-10 + hh(i * 3) * 22), ey = bot - 4 - u * 34;
    circle(i % 2 ? EV.MOLT : [120, 110, 118], ex + Math.sin(u * 6 + i) * 3, ey, 1.6 * (1 - u) + 0.5, 0, 230 * (1 - u));
  }
}

// ---------------------------------------------------------------- Mourner (M)
/** Hunched shrouded mourner behind an iron tower shield with a crimson tear sigil. Same signature as v0.5. */
function drawMourner(r, facing, state, stateT, windup, flash, hpRatio, shield, time) {
  const f = facing >= 0 ? 1 : -1;
  const en = ea2_cur && ea2_cur.rect ? ea2_cur : null, c = ev_ctxOf(en, stateT);
  const wl = (en && en.windup_len) || windup;
  const q = state === 'windup' && wl > 0 ? clamp01(stateT / wl) : 0;
  ev_fl = !!flash;
  try {
    ea2_level(() => ellipse(PAL.BLACK, r.x - 8, r.bottom - 3, r.w + 16, 6, 0, 110));
    ev_mourner(r, f, state, stateT, q, !!shield, c);
    if (state === 'windup') _artWarnMark([r.centerx, r.top - 14], EV.GOLD, q);
    if (state === 'stagger' || state === 'broken') _artStaggerStars([r.centerx, r.top - 4], stateT);
  } finally { ev_fl = false; }
  _artHpBar(r, hpRatio);
}

function ev_mourner(r, f, state, t, q, shield, c) {
  const cx0 = r.centerx, bot = r.bottom, time = c.time;
  const brokenK = state === 'broken' ? 1 - clamp01(t / 1.5) : 0;
  const cx = cx0 + Math.sin(time * 37) * 0.8 * brokenK, X = dx => cx + f * dx;
  let T = 0;
  if (state === 'stagger' || state === 'broken') T = -f * 4; else if (state === 'windup') T = -f * 3 * easeOut(q);
  else if (state === 'attack') T = f * 4; else if (state === 'recover') T = f * 2;
  T = f * ea2_blend('tilt', f * T);
  const top = r.top + 2 + ev_bob(state, t, 1) + brokenK * 3;
  const hipY = bot - 15;
  ev_legs(r, f, state, t, { hx: 6, hipY, l: 8.5, w: 4.2, spread: 8, col: EV2.SHR_S, far: EV2.SHR_D, boot: EV.IRON_S, bootFar: EV.VOID });
  // shield offset: pulled back on the windup, driven forward on the bash, eased home on the recover
  let off = 0;
  if (state === 'windup') off = -7 * easeOut(q);
  else if (state === 'attack') off = -7 + 19 * easeOut(clamp01(t / 0.07));
  else if (state === 'recover') off = 12 * (1 - easeOut(clamp01(t / 0.35)));
  off = ea2_blend('shield', off);
  // back arm (shieldless: a second bony claw)
  if (!shield) {
    const reach = state === 'attack' ? 1 : state === 'windup' ? -0.5 * q : 0;
    const sh = [X(-3) + T, top + 20], hd = [X(9 + 10 * reach) + T, top + 30 - 4 * reach];
    ev_cap(sh, hd, 3, 2.2, ev_c(EV2.SHR_D));
    ev_mClaw(hd, f, EV.BONE_D, reach);
  }
  // the shroud: heavy, hunched, ragged at the hem
  const s = Math.sin(time * 1.6) * 1.2;
  const body = [[X(-16), hipY + 3 + s], [X(-18) + T * 0.3, top + 26], [X(-15) + T * 0.6, top + 12], [X(-7) + T, top + 4], [X(4) + T, top + 3],
    [X(12) + T, top + 10], [X(15) + T * 0.5, top + 24], [X(15), hipY + 4 - s], [X(10), hipY + 1], [X(5), hipY + 6 + s], [X(0), hipY + 1],
    [X(-5), hipY + 6 - s], [X(-10), hipY + 1]];
  ev_poly(ev_c(EV2.SHR), body);
  ev_flat(EV2.SHR_S, [[X(-16), hipY + 3 + s], [X(-18) + T * 0.3, top + 26], [X(-15) + T * 0.6, top + 12], [X(-7) + T, top + 4], [X(-2) + T, top + 4],
    [X(-4) + T * 0.5, top + 26], [X(-5), hipY + 6 - s], [X(-10), hipY + 1]]);
  if (!ev_fl) {
    for (let i = 0; i < 4; i++) { const x = -12 + i * 7; line(EV2.SHR_D, [X(x) + T * 0.6, top + 14 + (i % 2) * 3], [X(x + 1.5), hipY + 2], 1.2, 200); }
    if (brokenK > 0 || !shield) {                                                              // torn: a ripped flap hanging off
      poly(EV2.SHR_D, [[X(9), top + 22], [X(15), top + 30], [X(12), top + 33 + s], [X(10), top + 29]]);
    }
  }
  ev_rim([[X(-7) + T, top + 4], [X(4) + T, top + 3], [X(12) + T, top + 10], [X(15) + T * 0.5, top + 24]], EV2.SHR_HI, 190);
  if (c.elite) {
    ev_poly(ev_c(EV.IRON_S), [[X(-17) + T * 0.5, top + 16], [X(-14) + T, top + 6], [X(-6) + T, top + 3], [X(-8) + T, top + 12]]);
    ev_fissure([[X(-15) + T * 0.5, top + 14], [X(-11) + T, top + 9], [X(-8) + T, top + 11]], time);
    ev_fissure([[X(-8), hipY], [X(-5) + T * 0.5, top + 26], [X(-9) + T * 0.5, top + 20], [X(-6) + T, top + 12]], time + 1);
  }
  // mourning veil: low hood, lace trim, face in shadow with a bone tear-streak
  const hx = X(7) + T - (c.heavy ? f * 2 : 0), hy = top + 9, H = dx => hx + f * dx;
  ev_poly(ev_c(EV2.SHR_S), [[H(-11), hy + 7], [H(-10), hy - 3], [H(-4), hy - 8], [H(4), hy - 8], [H(9), hy - 3], [H(10), hy + 6], [H(6), hy + 11], [H(-4), hy + 12]]);
  ev_flat(EV2.SHR_D, [[H(-11), hy + 7], [H(-10), hy - 3], [H(-4), hy - 8], [H(-1), hy - 8], [H(-2), hy + 12], [H(-4), hy + 12]]);
  ev_rim([[H(-4), hy - 8], [H(4), hy - 8], [H(9), hy - 3]], EV2.SHR_HI, 200);
  ellipse(ev_fl ? [40, 34, 44] : EV.VOID, H(3.5) - 4.5, hy - 4, 9, 11);
  if (!ev_fl) {
    for (let i = 0; i < 5; i++) circle(EV2.SHR_HI, H(-2 + i * 2.6), hy + 11.5 - Math.abs(i - 2) * 0.6, 0.8, 0, 200);   // lace
    line(EV.BONE_D, [H(4.6), hy + 1], [H(4.2), hy + 6], 1.2, 220);                                                   // tear streak
  }
  const dim = c.heavy || state === 'stagger' || state === 'broken';
  ev_eye(H(2.4), hy - 0.5, q, 1.1, dim); ev_eye(H(5), hy - 0.8, q, 1.5, dim);
  if (shield) {
    const sx = X(15 + off) + T * 0.4, sy = top + 6, sh = r.h - 12, sw = 14, E = (dx, dy) => [sx + f * dx, sy + dy];
    // grip arm reaching to the back of the shield
    ev_cap([X(2) + T, top + 20], E(-2, sh * 0.48), 3.2, 2.6, ev_c(EV2.SHR_S));
    // edge thickness (toward the body), then the face: gothic pointed top, chamfered foot
    ev_poly(ev_c(EV.IRON_S), [E(-3, 3), E(-1, -1), E(-1, sh + 1), E(-3, sh - 2)]);
    const face = [E(-1, 4), E(sw * 0.5 - 1, -2), E(sw - 1, 4), E(sw - 1, sh - 3), E(sw - 4, sh + 1), E(2, sh + 1), E(-1, sh - 3)];
    ev_poly(ev_c(EV.IRON), face);
    ev_flat(EV.IRON_S, [E(sw * 0.5 - 1, -2), E(sw - 1, 4), E(sw - 1, sh - 3), E(sw - 4, sh + 1), E(sw * 0.5 - 1, sh + 1)], 150);
    // rusted rim band brightening to gold on the windup (telegraph)
    const rimC = lerpCol(EV.RUST_HI, EV.GOLD, Math.min(1, q * 1.5));
    if (!ev_fl) lines(rimC, true, [E(0.6, 4.6), E(sw * 0.5 - 1, -0.4), E(sw - 2.4, 4.6), E(sw - 2.4, sh - 3.4), E(sw - 4.6, sh - 0.4), E(2.6, sh - 0.4), E(0.6, sh - 3.4)], 1 + q * 0.8, 200 + 55 * q);
    // crimson tear sigil
    const ex = sx + f * (sw * 0.5 - 1), ey = sy + sh * 0.46;
    ev_poly(ev_c(EV2.CRIM2), [[ex, ey - 8], [ex + 3.6, ey + 1], [ex + 3, ey + 4.5], [ex, ey + 6], [ex - 3, ey + 4.5], [ex - 3.6, ey + 1]], 1.4);
    if (!ev_fl) {
      poly(EV2.CRIM2_S, [[ex, ey - 8], [ex, ey + 6], [ex - 3, ey + 4.5], [ex - 3.6, ey + 1]]);
      line(EV2.CRIM2_HI, [ex + f * 0.8, ey - 5], [ex + f * 2.4, ey + 1], 1, 220);
      for (const dy of [5, sh - 6]) for (const dx of [2.5, sw - 3.5]) circle(EV.IRON_HI, ...E(dx, dy), 0.9);
      rect(EV.SPEC, E(sw - 4, 7)[0] - 1, sy + 7, 2, 1);
      circle(EV.RUST_SPOT, ...E(3, sh * 0.75), 1.4); circle(EV.RUST_SPOT, ...E(sw - 4, sh * 0.3), 1.1);
    }
    if (state === 'windup') ev_glint(...E(sw - 1, sh * 0.4), 2 + 4 * q, 255 * Math.min(1, q * 2.2));
  } else {
    // shieldless: the front claw reaches and rakes
    const reach = state === 'attack' ? 1 : state === 'windup' ? -0.6 * easeOut(q) : state === 'recover' ? 1 - easeOut(clamp01(t / 0.3)) : 0.1 * Math.sin(time * 2);
    const sh = [X(5) + T, top + 18], el = [X(10 + 4 * reach) + T, top + 24 - 2 * reach], hd = [X(14 + 12 * reach) + T, top + 24 + 4 * reach];
    ev_cap(sh, el, 3.2, 2.4, ev_c(EV2.SHR));
    ev_cap(el, hd, 2, 1.7, ev_c(EV.BONE_S));
    ev_mClaw(hd, f, EV.BONE_S, reach);
    if (state === 'windup') ev_glint(hd[0] + f * 5, hd[1], 2 + 3 * q, 255 * Math.min(1, q * 2.2));
  }
}
/** Four long bony fingers fanned forward (curled when reach < 0). */
function ev_mClaw(hd, f, col, reach) {
  for (let i = 0; i < 4; i++) {
    const a = -35 + i * 22 + (reach < 0 ? 30 : 0), L = 5 + (i === 1 || i === 2 ? 1.5 : 0) + Math.max(0, reach) * 1.5;
    const k = pt(hd, a, L * 0.55, f), e = pt(k, a + 35 - Math.max(0, reach) * 25, L * 0.5, f);
    ev_limb([hd, k, e], ev_c(col), 1);
  }
}

/** Mourner shield breaking: outlined iron shards tumbling out and down. */
function drawShieldShards(x, y, k) {
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.55, d = 10 + k * 42;
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d + k * k * 64, rot = (i - 2.5) * 0.9 + k * (i % 2 ? 9 : -7);
    const al = 255 * Math.min(1, (1 - k) * 4);
    G.save(); G.translate(px, py); G.rotate(rot); G.globalAlpha *= al / 255;
    ev_poly(i === 2 ? EV2.CRIM2 : EV.IRON, [[-4, -2.5], [3.5, -3], [4.5, 1.5], [-1, 3], [-4.5, 1]], 1.4);
    if (i !== 2) line(EV.RUST_HI, [-3, -1.8], [3, -2.2], 1, 200);
    G.restore();
  }
}

// ---------------------------------------------------------------- Censer Bearer (L, enemies2.js; hooked from enemy_anim.js)
/** Broad sackcloth monk, tall hood, a heavy brass thurible on a chain. The censer is drawn at
 *  en.censerPos() (the same point the game uses for its smoke). */
function ev_censer(en, r, fl) {
  const f = en.facing >= 0 ? 1 : -1, st = en.state, t = en.state_t, c = ev_ctxOf(en, en.time), time = c.time;
  const wl = tuneOr('e2_censer_windup', 0.7), q = st === 'windup' ? clamp01(t / wl) : 0;
  const cx = r.centerx, X = dx => cx + f * dx, bot = r.bottom;
  let T = 0;
  if (st === 'windup') T = -f * 4 * easeOut(q); else if (st === 'swing') T = f * 5 * easeOut(clamp01(t / 0.2));
  else if (st === 'recover') T = f * 5 * (1 - easeOut(clamp01(t / 0.5)));
  T = f * ea2_blend('tilt', f * T);
  const top = r.top + ev_bob(st, t, 1), gait = ea2_gait(t, st);
  const [piv, cp] = en.censerPos(r);
  let heat = 0.45 + 0.08 * Math.sin(time * 6);
  if (st === 'windup') heat = 0.45 + 0.55 * q; else if (st === 'swing') heat = 1; else if (st === 'recover') heat = 0.45 + 0.55 * (1 - clamp01(t / 0.6));
  ev_fl = !!fl;
  try {
    e2_shadow(r, r.w + 20);
    ev_legs(r, f, st === 'swing' ? 'attack' : st, t, { hx: 6, hipY: bot - 12, l: 6.5, w: 4, spread: 9, col: EV2.SACK_S, far: EV2.SACK_D, boot: EV.LEATHER, bootFar: EV.VOID });
    // back arm: hangs; thrown forward for balance as the censer is hoisted
    const bsh = [X(-7) + T, top + 24], bk = st === 'windup' ? easeOut(q) : st === 'swing' ? 1 - easeOut(clamp01(t / 0.2)) : 0;
    const bha = [X(-11 + 14 * bk) + T * 0.5 - f * Math.sin(gait.ph) * gait.amt * 2, top + 41 - 8 * bk];
    ev_cap(bsh, bha, 3.6, 4.4, ev_c(EV2.SACK_D));
    ev_circ(ev_c(EV.BONE_D), bha[0], bha[1] + 2, 2.2, 1.4);
    // smoke trail along the arc behind the censer (swing + early recover)
    if (!ev_fl && (st === 'swing' || (st === 'recover' && t < 0.5))) {
      const fade = st === 'swing' ? 1 : 1 - t / 0.5, ang = en.ang, L = Math.hypot(cp[0] - piv[0], cp[1] - piv[1]) || 30;
      for (let i = 1; i <= 6; i++) {
        const ai = Math.max(-150, ang - i * 17) * Math.PI / 180;
        circle(i % 2 ? EV2.SMOKE : [78, 70, 86], piv[0] + Math.sin(ai) * L * f, piv[1] + Math.cos(ai) * L - i * 1.5, 3 + i * 0.9, 0, 150 * fade * (1 - i / 7));
      }
    }
    // robe: broad bell of sackcloth, ragged hem swinging with the walk
    const sw = Math.sin(time * 1.7) * 1.2 + Math.sin(gait.ph) * gait.amt * 2.2;
    const hem = [[X(20) + sw, bot - 4], [X(15) + sw, bot - 1], [X(9) + sw * 0.6, bot - 4], [X(3) + sw * 0.5, bot - 1], [X(-3) + sw * 0.5, bot - 4],
      [X(-9) + sw * 0.7, bot - 1], [X(-15) + sw, bot - 4], [X(-21) + sw * 1.1, bot - 2]];
    ev_poly(ev_c(EV2.SACK), [[X(-10) + T, top + 18], [X(9) + T, top + 18], [X(15) + T * 0.5, top + 29], ...hem, [X(-17) + T * 0.5, top + 31]]);
    ev_flat(EV2.SACK_S, [[X(-10) + T, top + 18], [X(-1) + T, top + 18], [X(-2) + sw * 0.5, bot - 3], hem[5], hem[6], hem[7], [X(-17) + T * 0.5, top + 31]]);
    if (!ev_fl) {
      for (let i = 0; i < 5; i++) { const hx = X(-16 + i * 8) + sw * 0.7; line(EV2.SACK_D, [hx, bot - 3], [hx + f, bot - 10 - (i % 2) * 4], 1.4, 220); }   // frayed
      rect(EV2.SACK_S, X(8) - 3 + sw * 0.4, top + 46, 6, 5, 0, 1); line(EV2.SACK_D, [X(8) - 3 + sw * 0.4, top + 46], [X(8) + 3 + sw * 0.4, top + 51], 1);  // patch
      line(EV2.SACK_HI, [X(12) + T * 0.5, top + 31], [X(18) + sw, bot - 6], 1, 110);
    }
    ev_rim([[X(9) + T, top + 18], [X(15) + T * 0.5, top + 29], [X(20) + sw, bot - 4]], EV2.SACK_HI, 190);
    // rope belt, knotted, with a string of bone prayer beads
    if (!ev_fl) {
      line(EV.OL, [X(-15) + T * 0.4, top + 38], [X(15) + T * 0.4, top + 37], 4.4);
      line(EV2.BRASS_S, [X(-15) + T * 0.4, top + 38], [X(15) + T * 0.4, top + 37], 2.6);
      ev_limb([[X(-4) + T * 0.4, top + 38], [X(-5) + sw * 0.5, top + 46], [X(-4) + sw * 0.7, top + 50]], EV2.BRASS_S, 1.6);
    }
    for (let i = 0; i < 5; i++) ev_circ(ev_c(i === 4 ? EV.BONE : EV.BONE_S), X(-10) + T * 0.3 + sw * i * 0.12, top + 41 + i * 3.6, i === 4 ? 2.4 : 1.6, 1.2);
    if (c.elite) {
      ev_fissure([[X(-14), top + 34], [X(-10) + T * 0.5, top + 27], [X(-6) + T, top + 22]], time);
      ev_fissure([[X(4), top + 44], [X(8), top + 52], [X(5) + sw, bot - 6]], time + 1);
    }
    // shoulder mantle
    ev_poly(ev_c(EV2.SACK_S), [[X(-14) + T, top + 28], [X(-13) + T, top + 18], [X(11) + T, top + 17], [X(15) + T, top + 26], [X(9) + T, top + 30],
      [X(3) + T, top + 27], [X(-4) + T, top + 31]]);
    ev_flat(EV2.SACK_D, [[X(-14) + T, top + 28], [X(-13) + T, top + 18], [X(-2) + T, top + 18], [X(-4) + T, top + 31]]);
    ev_rim([[X(-2) + T, top + 17], [X(11) + T, top + 17], [X(15) + T, top + 26]], EV2.SACK_HI, 200);
    // tall pointed hood, tip flopped back; face slit with red eyes
    const hx = X(3) + T - (c.heavy ? f * 2 : 0), H = dx => hx + f * dx, hy = top;
    ev_poly(ev_c(EV2.SACK_S), [[H(-10), hy + 22], [H(-9), hy + 7], [H(-6), hy - 2], [H(-10), hy - 10], [H(1), hy - 4], [H(8), hy + 5], [H(10), hy + 14], [H(9), hy + 22]]);
    ev_flat(EV2.SACK_D, [[H(-10), hy + 22], [H(-9), hy + 7], [H(-6), hy - 2], [H(-10), hy - 10], [H(-3), hy - 3], [H(-1), hy + 22]]);
    ev_rim([[H(1), hy - 4], [H(8), hy + 5], [H(10), hy + 14]], EV2.SACK_HI, 210);
    ev_poly(ev_fl ? [40, 34, 44] : EV.VOID, [[H(1), hy + 7], [H(6.5), hy + 6], [H(7.5), hy + 17], [H(2), hy + 18]], 1);
    const dim = c.heavy || st === 'stagger';
    ev_eye(H(3), hy + 11, q, 1.1, dim); ev_eye(H(5.8), hy + 10.6, q, 1.4, dim);
    // front sleeve to the chain hand
    ev_cap([X(6) + T, top + 21], piv, 3.6, 4.6, ev_c(EV2.SACK));
    ev_rim([[X(6) + T, top + 19], [piv[0], piv[1] - 4]], EV2.SACK_HI, 150);
    ev_circ(ev_c(EV.BONE_S), piv[0], piv[1], 2.8, 1.4);
    // chain
    ev_limb([piv, cp], ev_c(EV.IRON), 1.3);
    if (!ev_fl) for (let i = 1; i < 7; i += 2) { const u = i / 7; circle(EV.IRON_HI, lerp(piv[0], cp[0], u), lerp(piv[1], cp[1], u), 0.9); }
    // the thurible: pierced dome lid, rim band, bowl of coals (oriented along the chain)
    const dx = cp[0] - piv[0], dy = cp[1] - piv[1], rot = Math.atan2(dy, dx) - Math.PI / 2;
    const coal = lerpCol(EV.MOLT, EV.GOLD, clamp01((heat - 0.45) / 0.55));
    if (!ev_fl) glowAdd(cp[0], cp[1], 16 + 16 * heat, heat > 0.7 ? [170, 110, 30] : [150, 64, 16], Math.min(1, 0.45 + 0.5 * heat));
    G.save(); G.translate(cp[0], cp[1]); G.rotate(rot);
    circle(EV.OL, 0, -10.5, 2.4); circle(ev_c(EV.IRON_HI), 0, -10.5, 1.4); circle(EV.OL, 0, -10.5, 0.6);
    ev_poly(ev_c(EV2.BRASS_S), [[-6.5, -2.5], [-5.5, -6.5], [-2.5, -9], [2.5, -9], [5.5, -6.5], [6.5, -2.5]], 1.4);
    if (!ev_fl) for (const [hx2, hy2] of [[-3.2, -5], [0, -6.4], [3.2, -5]]) circle(coal, hx2, hy2, 1, 0, 200 + 55 * heat);
    ev_poly(ev_c(EV2.BRASS), [[-8, -3], [8, -3], [8, -0.5], [-8, -0.5]], 1.4);
    G.beginPath(); G.moveTo(-7.5, -0.5); G.lineTo(7.5, -0.5); G.ellipse(0, -0.5, 7.5, 7.5, 0, 0, Math.PI); G.closePath(); ev_ink(ev_c(EV2.BRASS), 1.4);
    if (!ev_fl) {
      G.beginPath(); G.moveTo(0, -0.5); G.lineTo(-7.5, -0.5); G.ellipse(0, -0.5, 7.5, 7.5, 0, Math.PI, Math.PI * 0.55, true); G.closePath(); G.fillStyle = rgb(EV2.BRASS_S); G.fill();
      for (let i = -2; i <= 2; i++) circle(coal, i * 2.6, 2.6 - Math.abs(i) * 0.3, 0.9, 0, 230);                   // glowing pierce row
      line(lerpCol(EV2.BRASS_HI, EV.GOLD, q), [-7, -2.6], [7, -2.6], 1, 230);
      line(EV.SPEC, [2.5, -8.5], [4.5, -6.5], 1, 200);
    }
    poly(ev_c(EV2.BRASS_S), [[-2.5, 6.5], [2.5, 6.5], [3.5, 8.5], [-3.5, 8.5]]);
    G.restore();
    if (st === 'windup') {
      ev_glint(cp[0], cp[1], 2 + 4 * q, 255 * Math.min(1, q * 2));
      _artWarnMark([r.centerx, r.top - 18], EV.GOLD, q);
    }
  } finally { ev_fl = false; }
  _artHpBar(r, en.hp / en.max_hp);
}

// ---------------------------------------------------------------- Lantern Widow (M, enemies2.js; hooked from enemy_anim.js)
/** Hunched widow in a lace veil and long ragged skirt; a crook pole with a cage lantern at en.lanternPos().
 *  Draws the cone (en.drawCone) and the MARK sigil like the v0.5 draw. */
function ev_lantern(en, r, fl) {
  const f = en.facing >= 0 ? 1 : -1, st = en.state, t = en.state_t, c = ev_ctxOf(en, en.time), time = c.time;
  const [lx, ly] = en.lanternPos(r);
  if (st !== 'stagger' || t > 0.2) en.drawCone(r, lx, ly);
  const markK = typeof tune === 'object' ? clamp01(en.mark / tune.e2_lantern_mark) : 0;
  const q = st === 'windup' ? clamp01(t / 0.45) : 0;
  let pulse = 0;
  if (st === 'throw' && t < 0.48) { const u = (t % 0.16) / 0.16; pulse = (1 - u) ** 2; }
  const lit = st === 'windup' ? 1 + 0.6 * q : st === 'throw' ? 1.6 + 0.4 * pulse : st === 'stagger' ? 0.6 : 1 + 0.6 * markK;
  const cx = r.centerx, X = dx => cx + f * dx, bot = r.bottom;
  let T = 0;
  if (st === 'windup') T = -f * 2 * easeOut(q); else if (st === 'throw') T = f * 2 * pulse; else if (st === 'stagger') T = -f * 4;
  T = f * ea2_blend('tilt', f * T);
  const top = r.top + ev_bob(st, t, 0.8), gait = ea2_gait(t, st);
  ev_fl = !!fl;
  try {
    e2_shadow(r, r.w + 12);
    for (const s of [-f, f]) {                                                     // pointed shoes under the hem
      const foot = ea2_footPos(cx, bot - 1, s, f, 3, 5, 2, gait);
      ev_poly(ev_c(s === f ? EV.IRON_S : EV.VOID), [[foot[0] - f * 2, foot[1] - 2.5], [foot[0] + f * 5, foot[1] - 0.5], [foot[0] + f * 5, foot[1] + 1], [foot[0] - f * 2, foot[1] + 1]], 1.4);
    }
    const sw = Math.sin(time * 1.8) * 1.8 + Math.sin(gait.ph) * gait.amt * 2;
    // under-skirt (longer, torn lace points) then the over-skirt
    const under = [[X(-6), top + 24]];
    for (let i = 0; i <= 7; i++) { const x = -15 + i * 4.3; under.push([X(x) + sw, bot + (i % 2 ? 2 : -1)]); }
    under.push([X(9), top + 24]);
    ev_poly(ev_c(EV2.WID_D), under);
    ev_poly(ev_c(EV2.WID), [[X(-7) + T * 0.5, top + 20], [X(8) + T * 0.5, top + 21], [X(13) + sw, bot - 5], [X(7) + sw * 0.8, bot - 2], [X(1) + sw * 0.6, bot - 5],
      [X(-5) + sw * 0.7, bot - 2], [X(-12) + sw, bot - 5]]);
    ev_flat(EV2.WID_S, [[X(-7) + T * 0.5, top + 20], [X(0) + T * 0.5, top + 20], [X(1) + sw * 0.6, bot - 5], [X(-5) + sw * 0.7, bot - 2], [X(-12) + sw, bot - 5]]);
    if (!ev_fl) {
      for (let i = 0; i < 3; i++) line(EV2.WID_D, [X(-4 + i * 5) + T * 0.4, top + 26], [X(-6 + i * 6) + sw, bot - 6], 1.1, 220);
      lines(EV2.LACE, false, [[X(-12) + sw, bot - 5], [X(-5) + sw * 0.7, bot - 2], [X(1) + sw * 0.6, bot - 5], [X(7) + sw * 0.8, bot - 2], [X(13) + sw, bot - 5]], 1, 150);
    }
    ev_rim([[X(8) + T * 0.5, top + 21], [X(13) + sw, bot - 5]], EV2.WID_HI, 170);
    // hunched back: a hump with the spine showing through torn cloth
    ev_poly(ev_c(EV2.WID), [[X(-8) + T * 0.5, top + 24], [X(-12) + T * 0.6, top + 12], [X(-9) + T, top + 2], [X(-2) + T, top - 1], [X(5) + T, top + 4],
      [X(9) + T, top + 12], [X(8) + T * 0.5, top + 24]]);
    ev_flat(EV2.WID_S, [[X(-8) + T * 0.5, top + 24], [X(-12) + T * 0.6, top + 12], [X(-9) + T, top + 2], [X(-4) + T, top + 1], [X(-2) + T * 0.5, top + 24]]);
    ev_poly(ev_fl ? [40, 34, 44] : EV.VOID, [[X(-10) + T * 0.7, top + 12], [X(-7) + T, top + 3], [X(-3) + T, top + 2], [X(-5) + T * 0.8, top + 9], [X(-8) + T * 0.6, top + 17]], 1);
    for (let i = 0; i < 4; i++) ev_circ(ev_c(i % 2 ? EV.BONE_S : EV.BONE_D), X(-7.5 + i * 1.4) + T * (0.65 + i * 0.1), top + 4 + i * 3.6, 1.6, 1.2);
    ev_rim([[X(-2) + T, top - 1], [X(5) + T, top + 4], [X(9) + T, top + 12]], EV2.WID_HI, 190);
    if (c.elite) {
      ev_fissure([[X(-11) + T * 0.6, top + 14], [X(-8) + T * 0.6, top + 20], [X(-6) + T * 0.4, top + 26]], time);
      ev_fissure([[X(2), top + 30], [X(5) + sw * 0.5, top + 40], [X(3) + sw, bot - 7]], time + 1);
    }
    // head low and forward: bone comb spikes, lace veil flowing back, pale face sliver
    const hx = X(10) + T - (c.heavy ? f * 2 : 0), hy = top + 13, H = dx => hx + f * dx, lift = 3 * easeOut(q);
    for (let i = 0; i < 3; i++) ev_limb([[H(-3 + i * 2.6), hy - 6], [H(-5 + i * 2.2), hy - 12 - (i === 1 ? 2 : 0)]], ev_c(EV.BONE_S), 1);
    ev_poly(ev_c(EV2.WID_S), [[H(-4), hy - 8], [H(3), hy - 8], [H(7), hy - 3], [H(8), hy + 6], [H(3), hy + 10], [H(-6), hy + 8 - lift],
      [H(-14) - sw * 0.3, hy + 16 - lift * 2], [H(-16) - sw * 0.5, hy + 10 - lift * 2], [H(-9), hy - 2]]);
    ev_flat(EV2.WID_D, [[H(-4), hy - 8], [H(-1), hy - 8], [H(-3), hy + 8], [H(-6), hy + 8 - lift], [H(-14) - sw * 0.3, hy + 16 - lift * 2], [H(-16) - sw * 0.5, hy + 10 - lift * 2], [H(-9), hy - 2]]);
    if (!ev_fl) lines(EV2.LACE, false, [[H(-16) - sw * 0.5, hy + 10 - lift * 2], [H(-14) - sw * 0.3, hy + 16 - lift * 2], [H(-6), hy + 8 - lift], [H(3), hy + 10], [H(8), hy + 6]], 1, 190);
    ev_rim([[H(-1), hy - 8], [H(3), hy - 8], [H(7), hy - 3]], EV2.WID_HI, 200);
    ev_ell(ev_c(EV.BONE_S), H(3.6), hy + 1.5, 3, 4.6, 0, 1.2);
    ellipse(EV.VOID, H(3.8) - 2, hy - 1.6, 4, 3.4);
    const dim = c.heavy || st === 'stagger';
    ev_eye(H(3.9), hy - 0.2, st === 'throw' ? Math.max(0.6, pulse) : q, 1.3, dim);
    if (!ev_fl) line(EV.OL, [H(2.6), hy + 4], [H(5), hy + 3.6], 1);
    // thin arm and the crook pole up to the hook
    const sh = [X(4) + T, top + 16], hand = [X(12) + T * 0.5, top + 28 - pulse * 2], el = [X(9) + T * 0.7, top + 25];
    const butt = [X(6) + T * 0.3, top + 41], pTop = [lx - f * 5, ly - 16];
    ev_cap(sh, el, 2.6, 2.2, ev_c(EV2.WID));
    ev_limb([butt, hand, pTop, [lx - f * 2, ly - 20.5], [lx + f * 1.8, ly - 19], [lx + f * 0.4, ly - 15.5]], ev_c(EV.WOOD), 1.7);
    if (!ev_fl) line(EV.WOOD_HI, [hand[0], hand[1] - 1], [pTop[0], pTop[1] - 1], 1, 130);
    ev_cap(el, hand, 1.6, 1.4, ev_c(EV.BONE_S));
    ev_circ(ev_c(EV.BONE_S), hand[0], hand[1], 1.9, 1.2);
    // the cage lantern, swinging slightly on its hook
    if (!ev_fl) glowAdd(lx, ly, 14 + 12 * lit, st === 'windup' || st === 'throw' ? [170, 130, 50] : [150, 100, 40], Math.min(1, 0.4 + 0.35 * lit));
    const swing = Math.sin(time * 2) * 0.12 + f * 0.25 * pulse - f * 0.15 * easeOut(q);
    line(EV.OL, [lx + f * 0.4, ly - 15.5], [lx, ly - 9], 2); line(ev_c(EV.IRON_HI), [lx + f * 0.4, ly - 15.5], [lx, ly - 9], 1);
    G.save(); G.translate(lx, ly - 9); G.rotate(swing);
    const glass = lerpCol([255, 170, 80], EV.GOLD, Math.min(1, (lit - 1) / 0.6));
    ev_poly(ev_fl ? EV.WHITE : lerpCol([120, 70, 30], glass, Math.min(1, 0.45 + 0.35 * lit)), [[-5, 3], [5, 3], [5, 14], [-5, 14]], 1.4);
    if (!ev_fl) {
      const fk = 0.85 + 0.15 * Math.sin(time * 13), fs = Math.min(1.6, 0.6 + 0.45 * lit) * fk;
      circle(EV.MOLT, 0, 10, 2.6 * fs); circle(glass, 0, 9.5, 1.7 * fs); circle([255, 248, 220], 0, 9.8, 0.9 * fs);
      for (const bx of [-1.7, 1.7]) line(EV.IRON, [bx, 3], [bx, 14], 1);
    }
    ev_poly(ev_c(EV.IRON), [[-4, -0.5], [4, -0.5], [6.5, 3.5], [-6.5, 3.5]], 1.4);
    ev_poly(ev_c(EV.IRON), [[-6, 13.5], [6, 13.5], [4, 16.5], [-4, 16.5]], 1.4);
    if (!ev_fl) { ev_rim([[-4, -0.5], [4, -0.5], [6.5, 3.5]], EV.IRON_HI, 200); rect(EV.SPEC, 2, 0.5, 2, 1); }
    G.restore();
    if (st === 'windup') {
      ev_glint(lx + f * 6, ly + 2, 2 + 4 * q, 255 * Math.min(1, q * 2));
      _artWarnMark([r.centerx, r.top - 16], EV.GOLD, q);
    }
  } finally { ev_fl = false; }
  // the mark sigil over the player's head (as v0.5)
  const g = en.g, p = g && g.player;
  if (p && g.enemies && g.enemies.includes(en) && (en.mark > 0.02 || st === 'windup')) {
    const cam = en.rect.x - r.x, k = st === 'windup' ? 1 : markK, px = p.rect.centerx - cam, py = p.rect.top - 18;
    ellipse(e2_COL.LIGHT, px - 9, py - 5, 18, 10, 2, 90 + 120 * k);
    circle(e2_COL.LIGHT, px, py, Math.max(1, Math.trunc(1 + 3 * k)), 0, 120 + 130 * k);
    if (k < 1) arc(e2_COL.EMBER_HOT, px - 12, py - 12, 24, 24, Math.PI / 2, Math.PI / 2 + Math.PI * 2 * k, 2, 220);
  }
  _artHpBar(r, en.hp / en.max_hp);
}

// ---------------------------------------------------------------- Bonehound (S-M, enemies2.js; hooked from enemy_anim.js)
/** Skeletal hound: cracked bone plates over shoulder and hip, ember in the ribs, long fanged skull.
 *  Rotary gallop on the animator's ground-speed phase; coils on its haunches before the lunge. */
function ev_bonehound(en, r, fl) {
  const f = en.facing >= 0 ? 1 : -1, st = en.state, t = en.state_t, c = ev_ctxOf(en, en.time), time = c.time;
  const q = st === 'windup' ? clamp01(t / tuneOr('e2_hound_windup', 0.4)) : 0, e = ea2_blend('coil', easeOut(q));
  const lunge = st === 'lunge', air = lunge && !en.onGround;
  const ext = ea2_blend('ext', lunge ? (air ? 1 : clamp01(t / 0.08)) : 0);
  const gait = ea2_gait(t, st), P = gait.ph * 1.15, amt = lunge ? 0 : gait.amt;
  const cx = r.centerx - f * 3 * e, X = dx => cx + f * dx, bot = r.bottom;
  const crouch = 6 * e, rock = Math.sin(P * 2) * 1.2 * amt;
  const sh = [X(11 + 2 * ext), bot - 18 + crouch * 0.5 - rock - 2 * ext + Math.sin(time * 8.5) * 0.4 * (1 - amt)];
  const hp = [X(-12 - 2 * ext), bot - 17 + crouch + rock + ext];
  const spine = u => [lerp(hp[0], sh[0], u), lerp(hp[1], sh[1], u) - Math.sin(u * Math.PI) * (3.5 + 1.5 * e - 2 * ext)];
  ev_fl = !!fl;
  const bone = ev_c(EV.BONE), shade = ev_c(EV.BONE_S), deep = ev_c(EV.BONE_D);
  try {
    e2_shadow(r, r.w + 8);
    const leg = (front, ph, near) => {
      const j = front ? sh : hp, s = Math.sin(P + ph) * amt, lift = Math.max(0, Math.cos(P + ph)) * amt * 4.5;
      const col = near ? shade : deep;
      if (front) {
        let paw = [j[0] + f * (2 + s * 7), bot - 1 - lift];
        if (st === 'windup') paw = [j[0] + f * (5 + (near ? 1 : -1)), bot - 1];
        if (ext) paw = [lerp(paw[0], j[0] + f * 13, ext), lerp(paw[1], j[1] + 6, ext)];
        const elb = ea2_ik(j, paw, 7.5, 8, -f);
        ev_boneSeg(j, elb, 2.4, 1.9, col); ev_boneSeg(elb, paw, 1.9, 1.5, col);
        ev_poly(col, [[paw[0] - f * 2, paw[1] - 2.2], [paw[0] + f * 3.5, paw[1] - 1], [paw[0] + f * 4.5, paw[1] + 1], [paw[0] - f * 2, paw[1] + 1]], 1.3);
      } else {
        let paw = [j[0] + f * (s * 7 - 1), bot - 1 - lift];
        if (st === 'windup') paw = [j[0] + f * (3 + 4 * e + (near ? 0 : -1.5)), bot - 1];
        if (ext) paw = [lerp(paw[0], j[0] - f * 13, ext), lerp(paw[1], j[1] + 9, ext)];
        const hock = [paw[0] - f * (3.5 + 1.5 * e), paw[1] - 6 + 1.5 * e];
        const knee = ea2_ik(j, hock, 7.5, 7, f);
        ev_boneSeg(j, knee, 2.8, 2.1, col); ev_boneSeg(knee, hock, 2.1, 1.6, col); ev_boneSeg(hock, paw, 1.6, 1.4, col);
        ev_poly(col, [[paw[0] - f * 2, paw[1] - 2], [paw[0] + f * 3.5, paw[1] - 1], [paw[0] + f * 4, paw[1] + 1], [paw[0] - f * 2, paw[1] + 1]], 1.3);
      }
    };
    leg(true, 0.7, false); leg(false, Math.PI + 0.7, false);                        // far pair
    // tail: bone beads streaming back, stiff and raised while coiled
    for (let i = 6; i >= 1; i--) {
      const wag = Math.sin(time * 8 + i * 0.8) * i * 0.45 * (1 - e) * (1 - ext);
      const up = e * i * 1.3 - ext * i * 0.4;
      ev_circ(i % 2 ? shade : deep, hp[0] - f * i * 3.4, hp[1] - 1 - i * 1.2 - up + wag, Math.max(0.9, 2.1 - i * 0.2), 1.2);
    }
    // ribcage cradling an ember (far ribs, the ember, near ribs)
    for (let i = 0; i < 4; i++) { const [x, y] = spine(0.42 + i * 0.13); ev_limb([[x, y + 1], [x - f * 2, y + 6], [x - f * 1, y + 9 - i * 0.4]], deep, 1.2); }
    const [ex, ey] = spine(0.63), pul = 0.85 + 0.15 * Math.sin(time * 7);
    if (!ev_fl) glowAdd(ex, ey + 6, 10 + 8 * e, e > 0.05 ? [160, 110, 30] : [140, 56, 14], 0.6 + 0.4 * e);
    circle(ev_c(lerpCol(EV.MOLT, EV.GOLD, e)), ex, ey + 6, 2 * pul + e * 0.8);
    for (let i = 0; i < 4; i++) { const [x, y] = spine(0.4 + i * 0.13); ev_limb([[x, y + 1], [x + f * 1.5, y + 6], [x, y + 9.5 - i * 0.5]], bone, 1.5); }
    // spine: vertebrae + hackle spikes (rise on the windup)
    for (let i = 0; i <= 7; i++) {
      const [x, y] = spine(i / 7);
      if (i > 0 && i < 7) ev_poly(i % 2 ? shade : bone, [[x - f * 1.4, y - 1], [x - f * (2.6 + e), y - 3.5 - 2.6 * e - (i % 2 ? 0 : 1)], [x + f * 0.6, y - 1.2]], 1.2);
      ev_circ(i % 2 ? shade : bone, x, y, 1.9, 1.3);
    }
    // cracked bone plates: pelvis + scapula
    ev_poly(shade, [[hp[0] - f * 5, hp[1] + 2], [hp[0] - f * 4, hp[1] - 3], [hp[0] + f * 2, hp[1] - 4.5], [hp[0] + f * 5, hp[1] - 1], [hp[0] + f * 2, hp[1] + 3]], 1.4);
    ev_poly(bone, [[sh[0] - f * 6, sh[1] + 1], [sh[0] - f * 4.5, sh[1] - 4], [sh[0] + f * 1, sh[1] - 5], [sh[0] + f * 4, sh[1] - 1.5], [sh[0] + f * 1, sh[1] + 3.5]], 1.4);
    if (!ev_fl) {
      lines(EV.OL, false, [[sh[0] - f * 1, sh[1] - 4.5], [sh[0] - f * 0.2, sh[1] - 1.5], [sh[0] - f * 1.6, sh[1] + 2]], 1);
      lines(EV.OL, false, [[hp[0] + f * 0.5, hp[1] - 4], [hp[0] - f * 0.6, hp[1] - 0.5]], 1);
      ev_rim([[sh[0] - f * 4.5, sh[1] - 4], [sh[0] + f * 1, sh[1] - 5], [sh[0] + f * 4, sh[1] - 1.5]], EV.BONE_HI, 210);
      ev_rim([[hp[0] - f * 4, hp[1] - 3], [hp[0] + f * 2, hp[1] - 4.5]], EV.BONE_HI, 170);
    }
    if (c.elite) {
      ev_poly(ev_c(EV.IRON), [[sh[0] - f * 5, sh[1] - 3], [sh[0] - f * 3, sh[1] - 8], [sh[0] + f * 3, sh[1] - 7], [sh[0] + f * 5, sh[1] - 2], [sh[0], sh[1] - 1]]);
      ev_poly(ev_c(EV.IRON_S), [[sh[0] - f * 2, sh[1] - 7], [sh[0] - f * 4, sh[1] - 12], [sh[0] + f * 1, sh[1] - 7.5]]);
      ev_rim([[sh[0] - f * 3, sh[1] - 8], [sh[0] + f * 3, sh[1] - 7]], EV.IRON_HI, 200);
      const pts = []; for (let i = 0; i <= 4; i++) { const [x, y] = spine(0.1 + i * 0.2); pts.push([x, y + 2 + (i % 2) * 2]); }
      ev_fissure(pts, time);
      ev_fissure([[hp[0] - f * 4, hp[1]], [hp[0], hp[1] - 2.5], [hp[0] + f * 3, hp[1] + 1]], time + 1);
    }
    leg(false, Math.PI, true); leg(true, 0, true);                                   // near pair
    // neck + skull: lowered and thrust forward on the windup, jaw gaping on the lunge
    const hx = sh[0] + f * (6 + 2 * e + 2 * ext), hy = sh[1] - 5 + 4.5 * e - 1.5 * ext, H = dx => hx + f * dx;
    ev_circ(shade, lerp(sh[0], hx, 0.45), lerp(sh[1], hy, 0.45) - 1, 1.8, 1.2);
    const gape = (st === 'windup' ? 12 * e : lunge ? 30 * (1 - clamp01(en.hit_player ? 1 : 0) * 0.6) : st === 'retreat' ? 6 + 3 * Math.sin(time * 9) : 3) * Math.PI / 180;
    const hinge = [H(-2), hy + 1.6];
    const J = (dx, dy) => { const ca = Math.cos(gape), sa = Math.sin(gape); return [hinge[0] + f * (dx * ca - dy * sa), hinge[1] + dx * sa + dy * ca]; };
    const fang = ev_c(lerpCol(EV.BONE_HI, EV.GOLD, Math.min(1, q * 1.5)));
    ev_poly(shade, [J(0, -0.5), J(14, -0.5), J(15, 1), J(10, 2.5), J(1, 2.6)], 1.4);                       // lower jaw
    for (let i = 0; i < 3; i++) poly(fang, [J(6 + i * 2.8, -0.4), J(7 + i * 2.8, -2.8), J(8 + i * 2.8, -0.4)]);
    ev_poly(bone, [[H(-5), hy - 4], [H(0), hy - 7], [H(5.5), hy - 5.5], [H(15), hy - 1.8], [H(16), hy + 0.6], [H(12), hy + 2], [H(-1), hy + 2.4], [H(-4.5), hy + 1]], 1.4);
    ev_flat(EV.BONE_S, [[H(-4.5), hy + 1], [H(-1), hy - 0.2], [H(16), hy + 0.2], [H(16), hy + 0.6], [H(12), hy + 2], [H(-1), hy + 2.4]]);
    for (let i = 0; i < 3; i++) poly(fang, [[H(7 + i * 2.8), hy + 1.8], [H(8 + i * 2.8), hy + 4.4 - (i === 0 ? 0 : 0.8)], [H(9 + i * 2.8), hy + 1.8]]);
    ev_poly(shade, [[H(-3.5), hy - 4.5], [H(-8.5), hy - 10.5 - 1.5 * e], [H(-0.5), hy - 6]], 1.2);             // horn stub
    ev_rim([[H(0), hy - 7], [H(5.5), hy - 5.5], [H(15), hy - 1.8]], EV.BONE_HI, 220);
    if (!ev_fl) { lines(EV.OL, false, [[H(3), hy - 6.4], [H(4), hy - 3.8], [H(2.6), hy - 2]], 1); circle(EV.VOID, H(14.2), hy - 0.8, 0.9); }
    ellipse(EV.VOID, H(1.7) - 2.6, hy - 4.6, 5.2, 4.2);
    ev_eye(H(1.9), hy - 2.6, q, st === 'windup' ? 1.5 : 1.2, c.heavy || st === 'stagger');
    if (st === 'windup') {
      ev_glint(H(15.5), hy + 1, 2 + 3 * e, 255 * Math.min(1, q * 2.2));
      _artWarnMark([r.centerx, r.top - 16], EV.GOLD, q);
    }
  } finally { ev_fl = false; }
  _artHpBar(r, en.hp / en.max_hp);
}
