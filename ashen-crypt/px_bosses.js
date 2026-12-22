// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does hand-drawn pixel art (free packs) look less machine-made than the painted pieces? (bosses)
// The three bosses, their attacks and their deaths as pixel sheets (assets/px/boss-*.png, made by
// design/v11/boss_build.py). Drawing only: states, timing and hitboxes stay in enemies.js and bosses.js,
// and every function falls back to the older drawing until its sheets have loaded.

const PB_FILES = ['kiln-idle', 'kiln-attack', 'kiln-leap', 'kiln2-idle', 'kiln2-attack', 'kiln2-leap', 'breath', 'breath-low', 'pillar-slim', 'orb', 'burst', 'bomb', 'flame', 'pillar',
  'bell-figure', 'bell-figure2', 'bell', 'clapper', 'chain', 'staff', 'staff-low', 'staff-diag', 'slash', 'hand',
  'root1', 'root2', 'root3', 'root-glow', 'root-dead', 'face1', 'face2', 'face3', 'lash', 'hollow', 'claw', 'reach', 'reach-arm'];
for (const f of PB_FILES) px_load('boss-' + f + '.png');
let pb_ok = false;
/** True once every boss sheet has loaded. */
function pb_ready() { return pb_ok || (pb_ok = PB_FILES.every(f => PX_IMG['boss-' + f + '.png'])); }

/** Colours used for the few plain pixels drawn by code, all taken from the sheets. */
const PBC = { RED: [204, 28, 28], ORANGE: [241, 95, 37], AMBER: [255, 171, 0], CREAM: [255, 236, 170], GOLD: [240, 190, 100], BRASS: [146, 84, 50], INK: [24, 12, 26], ASH: [66, 54, 68], BONE: [214, 200, 178] };

/** Draws frame i (of n in a row) of boss sheet f, its art point (ax, ay) at screen (x, y).
 *  o: { s: game px per art px, flip, a: alpha, flash, row, rows, top: show only the top rows } */
function pb(f, i, n, ax, ay, x, y, o = {}) {
  const file = 'boss-' + f + '.png', im = PX_IMG[file]; if (!im) return;
  const s = o.s || 2, w = im.width / n, h = im.height / (o.rows || 1), sy = (o.row || 0) * h, vh = o.top === undefined ? h : Math.max(0, Math.min(h, Math.round(o.top)));
  if (!vh || o.a <= 0) return;
  G.save(); G.imageSmoothingEnabled = false;
  G.translate(Math.round(x), Math.round(y)); G.scale(o.flip ? -s : s, s);
  if (o.a !== undefined) G.globalAlpha *= o.a;
  G.drawImage(im, i * w, sy, w, vh, -ax, -ay, w, vh);
  if (o.flash) { const wh = px_white(file); if (wh) { G.globalAlpha *= o.flash; G.drawImage(wh, i * w, sy, w, vh, -ax, -ay, w, vh); } }
  G.restore();
}
/** One square pixel of size s, snapped to the s grid. */
function pb_dot(c, x, y, s = 2, a) { G.fillStyle = css(c, a); G.fillRect(Math.round(x / s) * s, Math.round(y / s) * s, s, s); }
/** An ellipse outline of square pixels; u0..u1 is the drawn part in turns (0 = right, .25 = down), gap: every n-th run left out. */
function pb_ring(c, x, y, rx, ry, s = 2, a = 255, u0 = 0, u1 = 1, gap = 0) {
  if (rx < s || a <= 0) return;
  const n = Math.ceil(7 * Math.max(rx, ry) / s * (u1 - u0)); let px, py;
  G.fillStyle = css(c, a);
  for (let i = 0; i <= n; i++) {
    if (gap && Math.floor(i / 9) % gap === gap - 1) continue;
    const t = (u0 + (u1 - u0) * i / n) * Math.PI * 2, X = Math.round((x + Math.cos(t) * rx) / s) * s, Y = Math.round((y + Math.sin(t) * ry) / s) * s;
    if (X === px && Y === py) continue;
    G.fillRect(X, Y, s, s); px = X; py = Y;
  }
}
/** Flat pixel ellipse (floor shadows and danger spots), filled row by row. */
function pb_oval(c, x, y, rx, ry, s = 2, a = 255) {
  G.fillStyle = css(c, a);
  for (let j = -Math.round(ry / s); j <= Math.round(ry / s); j++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * s / (ry + s)) ** 2)) / s) * s;
    if (w > 0) G.fillRect(Math.round(x / s) * s - w, Math.round(y / s) * s + j * s, w * 2, s);
  }
}
/** Danger spot on the floor: a filled red oval, its rim, and a hot ring closing in as k goes 0..1. */
function pb_spot(x, fy, rx, k) {
  pb_oval(PBC.RED, x, fy, rx, 9, 2, 70 + 90 * k);
  pb_ring(PBC.ORANGE, x, fy, rx, 9, 2, 255);
  pb_ring(k > 0.75 ? PBC.CREAM : PBC.AMBER, x, fy, Math.max(4, rx * (1 - k)), Math.max(2, 9 * (1 - k)), 2, 255);
}
/** Danger strip on the floor from x0 to x1: red band with running notches. */
function pb_strip(x0, x1, fy, k, T) {
  const l = Math.min(x0, x1), w = Math.abs(x1 - x0);
  rect(PBC.RED, l, fy - 6, w, 8, 0, 0, 70 + 90 * k); rect(PBC.ORANGE, l, fy - 8, w, 2); rect(PBC.ORANGE, l, fy + 2, w, 2);
  const d = x1 >= x0 ? 1 : -1, o = Math.floor(T * 12) * 2 % 16;
  for (let u = o; u < w - 6; u += 16) for (let j = 0; j < 3; j++) rect(PBC.AMBER, x0 + d * (u + (j === 1 ? 4 : 0)) - (d < 0 ? 4 : 0), fy - 5 + j * 2, 4, 2, 0, 0, 120 + 135 * k);
}
/** Sparks flying up (dir -1) or down (1) in a column, as square pixels. */
function pb_sparks(x, y, w, h, T, n, seed, dir = -1) {
  for (let i = 0; i < n; i++) {
    const u = _artMod(T * (0.5 + 0.5 * hh(seed + i)) + hh(seed + i * 5), 1);
    pb_dot(u < 0.4 ? PBC.CREAM : u < 0.7 ? PBC.AMBER : PBC.RED, x + (hh(seed + i * 3) - 0.5) * w + Math.sin(T * 3 + i) * 4, y + dir * u * h, 2 + (i % 3 === 0 ? 2 : 0));
  }
}
/** One explosion of the pack (the sheet's frames 0 and 1 are a sorcerer and a blank flash) at (x, y centre), t seconds in; returns true while it plays. */
function pb_burst(x, y, t, s = 2) { const i = 2 + Math.floor(t * 14); if (t < 0 || i > 8) return false; pb('burst', i, 9, 40, 33, x, y, { s }); return true; }
/** A run of explosions over an area, timed by hh(): n of them starting between t0 and t1. */
function pb_bursts(x, y, w, h, t, t0, t1, n, seed) {
  for (let i = 0; i < n; i++) pb_burst(x + (hh(seed + i * 3) - 0.5) * w, y + (hh(seed + i * 7) - 0.5) * h, t - (t0 + (t1 - t0) * i / n), i % 3 ? 1.5 : 2);
}
const pb_seq = (t, fps, arr) => arr[((Math.floor(t * fps) % arr.length) + arr.length) % arr.length];

const pb_prevPhaseFx = bs_phaseFx;
bs_phaseFx = function (x, y, age, col, glowC) {
  if (!pb_ready()) return pb_prevPhaseFx(x, y, age, col, glowC);
  if (age < 0 || age > 0.9) return;
  const k = age / 0.9;
  for (let i = 0; i < 3; i++) { const r = 24 + (270 - i * 60) * easeOut(k); pb_ring(i === 1 ? PBC.CREAM : col, x, y, r, r, i ? 4 : 6, k > 0.7 ? 120 : 255, 0, 1, k > 0.35 ? 3 - i % 2 : 0); }
  pb_burst(x, y, age, 2);
};

// ================================================================ 1. The Kiln Matron
/** The art point under her robe in each sheet, and the frames per sheet. */
const PB_K = { idle: [6, 63, 127], attack: [11, 135, 171], leap: [8, 87, 171] };
/** Sheet, frame, lift (px off the floor) for the state she is in. */
function pb_kilnPose(b) {
  const st = b.state, t = b.state_t, T = b.anim_t || 0;
  if (st === 'intro') {
    if (t < 1.1) return ['idle', t < 0.7 ? 3 : t < 0.9 ? 2 : 1, 0];
    if (t < 2) return ['leap', pb_seq(t, 8, [6, 7]), 0];
  }
  if (st === 'breath_windup') return ['attack', Math.min(5, Math.floor(t / 0.7 * 6)), 0];
  if (st === 'breath') return ['attack', t < 0.07 ? 6 : t < 1.06 ? pb_seq(t - 0.07, 12, [7, 8, 9]) : 10, 0];
  if (st === 'rain_windup') return ['leap', t >= 0 && t < 0.3 ? 3 + Math.floor(t / 0.1) : pb_seq(t, 9, [6, 7]), 0];
  if (st === 'slam_windup') {                                 // crouch, leap, and land exactly on the hit
    if (t < 0.22) return ['leap', Math.max(0, Math.min(2, Math.floor(t / 0.074))), 0];
    const u = (t - 0.22) / 0.38; return ['leap', u < 0.72 ? 3 : 2, 78 * Math.sin(Math.PI * Math.min(1, u ** 0.8))];
  }
  if (st === 'slam') return ['leap', t < 0.24 ? 2 : 1, 0];
  if (st === 'open') return ['leap', pb_seq(t, 3, [2, 1]), 0];
  if (st === 'recover' && t < 0.3) return ['leap', 1, 0];
  return ['idle', Math.floor(T * (b.phase2 ? 10 : 7.5)) % 6, 0];
}
const pb_prevKiln = bs_drawKiln;
bs_drawKiln = function (b, cam) {
  if (!pb_ready()) return pb_prevKiln(b, cam);
  const st = b.state, t = b.state_t, T = b.anim_t || 0, fy = b.floor_y, fl = b.facing >= 0, f = fl ? 1 : -1, cx = b.rect.centerx - cam;
  const [sh, i, lift] = pb_kilnPose(b), [n, ax, ay] = PB_K[sh], p2 = b.phase2, S = 2;
  const shake = (st === 'rain_windup' || (st === 'breath_windup' && t > 0.4)) ? (Math.floor(T * 30) % 2) * 2 : 0;
  const hover = 16 + (st === 'idle' || st === 'recover' ? Math.round(Math.sin(T * 2.6)) * 2 : st === 'open' ? -8 : st === 'slam' ? -10 : 0);
  // telegraphs lie on the floor, under her
  if (st === 'breath_windup') { const m = b.mouthRect().move(-cam, 0), x0 = fl ? m.right : m.left, k = clamp01(t / 0.7); pb_strip(x0, x0 + f * 380, fy, k, T); }
  if (st === 'slam_windup' && b.leap_x !== null && b.leap_x !== undefined) pb_spot(b.leap_x + b.rect.w / 2 - cam, fy, 90, clamp01((t + tune.bp_leap_extra) / (0.6 + tune.bp_leap_extra))); // where she will land
  else if (st === 'slam_windup') { const k = clamp01(t / 0.6), l = b.rect.left - 15 - cam, r = l + b.rect.w + 30; pb_strip(cx, l, fy, k, T); pb_strip(cx, r, fy, k, T); }
  pb_oval([8, 4, 14], cx, fy - 2, 84 - lift * 0.4, 7, 2, 150);
  if (p2) for (const [ox, k] of [[-62, 0], [58, 2], [-20, 1]]) pb('flame', (Math.floor(T * 10) + k) % 4, 4, 16, 20, cx + ox, fy + 2);
  if (st === 'intro' && t < 0.62) pb('pillar', Math.floor(t * 14) % 2, 2, 33, 359, cx, fy + 4, { s: 2 });   // she steps out of a column of fire
  if (st !== 'intro' || t > 0.3) pb(p2 ? 'kiln2-' + sh : 'kiln-' + sh, i, n, ax, ay, cx + shake, fy - hover - lift, { s: S, flip: fl, flash: b.flash > 0 ? 0.8 : 0 });
  if (st === 'intro') pb_burst(cx, fy - 90, t - 0.5, 2);
  // the breath rolls on along the floor to the end of its reach
  if (st === 'breath' && t > 0.1) {
    const m = b.mouthRect().move(-cam, 0), end = (fl ? m.right : m.left) + f * 380 * Math.min(1, t / 0.15);
    pb('breath-low', t < 1.06 ? pb_seq(t - 0.02, 12, [2, 3, 1]) : 4, 5, 21, 59, end, fy + 6, { s: 1.5, flip: fl });
  }
  // Slag Rain: she spits molten stones up into the vault
  if (st === 'rain_windup' && t > 0.3 && !b.firing) for (let j = 0; j < 6; j++) {
    const u = (t - 0.3 - j * 0.16) / 0.45; if (u < 0 || u > 1) continue;
    pb('orb', Math.floor(T * 14 + j) % 3, 3, 13, 13, cx + f * (62 + (j % 3 - 1) * 16 * u), fy - 176 - u * 380, { s: 1.5 });
  }
  // the slam: the pack's fire dome on both sides, sparks in the middle
  if (b.slam_t >= 0 && b.slam_t < 0.5) { const j = Math.min(6, Math.floor(b.slam_t * 14)); for (const s of [-1, 1]) pb('bomb', j + 7, 14, 32, 50, cx + s * 84, fy + 4, { s: 2, flip: s < 0 }); }
  if (p2 && st !== 'open') pb_sparks(cx, fy - 60, 130, 150, T, 9, 40);
  if (st === 'open') {                                         // spent: smoking, sparks pouring out, twice as soft
    pb_sparks(cx + f * 20, fy - 90, 60, 110, T * 1.4, 16, 70);
    const m = b.mouthRect().move(-cam, 0); ea_label('WEAK', m.centerx, fy - 196);
  }
  bs_phaseFx(cx, fy - 120, bs_phaseAge(b), PBC.AMBER);
};
KilnMatron.prototype.draw = function (cam) { bs_drawKiln(this, cam); };
KilnMatron.prototype.draw.__ea2 = true;

const pb_prevSlag = drawSlagDrop;
drawSlagDrop = function (x, fy, t) {
  if (!pb_ready()) return pb_prevSlag(x, fy, t);
  if (t < 0) return;
  if (t < 0.8) {
    pb_spot(x, fy, 40, t / 0.8); pb_sparks(x, 0, 30, fy * 0.6, t * 1.6, 5, Math.trunc(x) & 63, 1);
    const u = (t - 0.56) / 0.24;                                // the stone falls and strikes as the hit begins
    if (u > 0) { const y = u * u * (fy - 20); pb('orb', Math.floor(t * 20) % 3, 3, 13, 13, x, y, { s: 2 }); for (let i = 1; i < 6; i++) pb_ring(i < 3 ? PBC.AMBER : PBC.RED, x, y - 14 - i * 12, 15 - i * 2.4, 5, 2, 255, 0.5, 1); }
    return;
  }
  const a = t - 0.8;
  if (a < 0.3) pb('pillar-slim', Math.floor(a * 16) % 2, 2, 22, 359, x, fy + 4, { s: 1.5 });
  pb('bomb', Math.min(13, 7 + Math.floor(a * 14)), 14, 32, 50, x, fy + 4, { s: 2 });
};
const pb_prevShock = drawShockwave;
drawShockwave = function (r, dir) {
  if (!pb_ready()) return pb_prevShock(r, dir);
  const j = Math.floor(r.x / 26), y = r.bottom + 2;             // the flame flickers as it runs
  for (let i = 2; i >= 1; i--) pb('flame', (((j + i) % 4) + 4) % 4, 4, 16, 20, r.centerx - dir * i * 24, y, { s: 1.5, top: 21 - i * 4 });
  pb('flame', ((j % 4) + 4) % 4, 4, 16, 20, r.centerx, y, { s: 2, flip: dir < 0 });
  for (let i = 0; i < 3; i++) pb_dot(PBC.INK, r.centerx - dir * (8 + i * 9), y - 2, 3);
};

// ================================================================ 2. The Bellwarden
/** Frame of the figure sheet: 0-7 wingbeat, 8-10 arms and wings raised. */
function pb_bellPose(b) {
  const st = b.state, t = b.state_t, T = b.anim_t;
  if (st === 'intro') return t < 0.7 ? 3 : t < 1.2 ? 5 : t < 1.9 ? 8 + Math.floor(t * 8) % 3 : Math.floor(T * 8) % 8;
  if (st === 'toll_windup' || st === 'toll' || st === 'dissonance' || st === 'echo') return b.bell_glow > 0.55 ? 7 : pb_seq(T, 8, [8, 9, 10, 9]);
  if (st === 'hands_windup') return t < 0.12 ? 5 : t < 0.24 ? 6 : 7;
  if (st === 'hands') return t < 0.08 ? 1 : t < 0.55 ? 2 : pb_seq(t, 5, [3, 2]);
  if (st === 'staff_windup') return t < 0.14 ? 5 : t < 0.28 ? 6 : 7;
  if (st === 'staff') return t < 0.12 ? 0 : 1;
  if (st === 'stunned') return pb_seq(T, 2, [2, 3]);
  return Math.floor(T * (b.phase2 ? 10 : 7.5)) % 8;
}
const pb_prevPriest = bs_drawPriest;
bs_drawPriest = function (b, cam, bake) {
  if (bake || !pb_ready()) return pb_prevPriest(b, cam, bake);
  const st = b.state, t = b.state_t, T = b.anim_t, f = b.facing >= 0 ? 1 : -1, fy = b.floor_y, x = b.rect.centerx - cam;
  const bob = st === 'stunned' ? 26 : st === 'staff' ? 0 : Math.round(Math.sin(T * 2.2) * 2) * 2, lift = st === 'intro' ? 300 * (1 - easeOut(clamp01(t / 1.2))) : 0;
  const y = fy - 6 + bob - lift, sheet = b.phase2 ? 'bell-figure2' : 'bell-figure', flash = b.flash > 0 ? 0.8 : 0;
  if (st === 'staff_windup') pb_strip(x, x + f * 130, fy, clamp01(t / 0.5), T);
  pb_oval([8, 4, 14], x, fy - 2, 36 - lift * 0.05, 5, 2, 150);
  if (st === 'staff_windup') pb('staff-diag', 0, 1, 26, 26, x - f * 18, y - 118, { flip: f < 0, flash });
  else if (st === 'stunned') pb('staff-low', 0, 1, 31, 6, x + f * 40, fy - 8, { flip: f > 0 });
  else if (st !== 'staff') pb('staff', 0, 1, 7, 61, x + f * 30, y - 2 - (st === 'hands_windup' ? 14 : 0), { flip: f < 0, flash });
  pb(sheet, pb_bellPose(b), 11, 61, 112, x + (st === 'staff' ? f * 10 : 0), y, { flip: f > 0, flash });
  if (st === 'staff') {
    pb('staff-low', 0, 1, 0, 6, x + f * 130, fy - 52, { flip: f > 0 });
    pb('slash', Math.min(2, Math.floor(t * 9)), 3, 0, 24, x + f * 4, fy - 46, { flip: f < 0, row: t < 0.11 ? 1 : t < 0.22 ? 1 : 2, rows: 3 });
  }
  if (st === 'staff_windup') { const q = pb_seq(t, 14, [0, 1, 2]), gx = x - f * 64, gy = y - 160; for (let i = -q; i <= q; i++) { pb_dot(PBC.CREAM, gx + i * 4, gy, 4); pb_dot(PBC.CREAM, gx, gy + i * 4, 4); } }
  if (b.phase2 && st !== 'stunned') pb_sparks(x, fy - 30, 60, 130, T, 7, 11);
};
/** The bell, its clapper and yoke, turned by `ang` (rad) about the axle; the sheet holds a drawing for every 5 degrees. */
function pb_bell(b, x, axleY, ang, flash) {
  const i = clamp(Math.round(ang * 36 / Math.PI), -7, 7) + 7, a = (i - 7) * Math.PI / 36, lag = a * 0.55, y = axleY + 4;
  pb('clapper', 0, 1, 4, 4, x - Math.sin(lag) * 124, y + Math.cos(lag) * 124 + 2, { s: 2.5 - 0.5 });
  pb('bell', i, 15, 75, 22, x, y, { row: b.phase2 ? 1 : 0, rows: 5, flash });
  for (let k = 0; k < Math.min(3, b.bell_hits || 0); k++) pb('bell', i, 15, 75, 22, x, y, { row: 2 + k, rows: 5 });
}
const pb_chainCv = [null, null];
/** A chain of n links hanging down to y1; the links are strung together once per colour. */
function pb_chain(x, y1, hot, n = 40) {
  const k = hot ? 1 : 0;
  if (!pb_chainCv[k]) { const L = makeLayer(7, 480); L.imageSmoothingEnabled = false; for (let i = 0; i < 40; i++) L.drawImage(PX_IMG['boss-chain.png'], k * 7, 0, 7, 12, 0, i * 12, 7, 12); pb_chainCv[k] = L.canvas; }
  const links = Math.min(n, Math.ceil((y1 + 24) / 24)); if (links <= 0) return;
  G.save(); G.imageSmoothingEnabled = false; G.drawImage(pb_chainCv[k], 0, 0, 7, links * 12, Math.round(x) - 6, Math.round(y1) - links * 24, 14, links * 24); G.restore();
}
const pb_prevBellwarden = bs_drawBellwarden;
bs_drawBellwarden = function (b, cam) {
  if (!pb_ready()) return pb_prevBellwarden(b, cam);
  const fy = b.floor_y, bx = b.bell_x - cam, bottom = b.bellBottom(), axleY = bottom - 126, st = b.state, t = b.state_t, T = b.anim_t;
  if (b.bell_state !== 'down') for (const o of [-46, 46]) pb_chain(bx + o, axleY + 2, b.phase2);
  else for (const o of [-46, 46]) pb_chain(bx + o + Math.round(Math.sin(T * 2 + o)) * 2, 68, b.phase2);
  if (b.bell_state === 'down' || b.bell_state === 'fall') pb_oval([8, 4, 14], bx, fy - 1, 76, 6, 2, 150);
  // one gold ring pair per counted swing, and before each Dissonance toll
  if (st === 'toll_windup' || b.flashT > 0) {
    const p = st === 'toll_windup' ? (t % 0.55) / 0.55 : 1 - b.flashT / BS_FLASH, cy = bottom - 62;
    for (let i = 0; i < 3; i++) { const u = (p + i / 3) % 1, r = 74 + u * 90, c = u < 0.4 ? PBC.CREAM : u < 0.75 ? PBC.GOLD : PBC.BRASS; pb_ring(c, bx, cy, r, r, 3, 255, -0.11, 0.11); pb_ring(c, bx, cy, r, r, 3, 255, 0.39, 0.61); }
  }
  const ang = b.bell_state === 'hang' ? b.bell_angle : b.bell_state === 'fall' ? 0.18 * clamp01(b.bell_t / 0.35) : b.bell_state === 'down' ? 0.09 * Math.exp(-4 * b.bell_t) * Math.cos(13 * b.bell_t) : 0;
  pb_bell(b, bx, axleY, ang, b.flashT > 0 ? 0.75 : b.bell_glow > 0.75 ? 0.5 : 0);
  if (st === 'toll_windup' || st === 'toll') for (let i = 0; i < b.toll_n; i++) {        // the count under the bell
    const lit = st === 'toll' ? i >= b.toll_done : i < b.toll_done, px = bx + (i - (b.toll_n - 1) / 2) * 22, py = bottom + 26;
    pb_oval(PBC.INK, px, py, 8, 8); pb_oval(lit ? PBC.CREAM : PBC.BRASS, px, py, 5, 5);
  }
  bs_drawPriest(b, cam);
  bs_phaseFx(bx, bottom - 60, bs_phaseAge(b), PBC.GOLD);
  if (st === 'stunned') bs_label('WEAK', b.rect.centerx - cam, fy - 136);
};
const pb_over = (cls, fn) => { const prev = cls.prototype.draw; cls.prototype.draw = function (cam) { return pb_ready() ? fn.call(this, cam) : prev.call(this, cam); }; };
pb_over(bs_TollWave, function (cam) {
  const x = this.x - cam, y = this.floor_y, d = this.dir, C = [PBC.CREAM, PBC.GOLD, PBC.BRASS, [95, 46, 37]];
  for (let i = 3; i >= 0; i--) { const k = Math.floor(this.t * 12) % 2; for (let w = 0; w < (i ? 1 : 3); w++) pb_ring(C[w ? 1 : i], x - d * i * 13, y, 15 + i * 2 - w * 2, 30 - i * 5 - w * 2, 2, 255, 0.5, 1, i ? 2 + k : 0); }
  for (let w = 0; w < 2; w++) pb_ring(PBC.CREAM, x, y, 7 - w * 2, 14 - w * 2, 2, 255, 0.5, 1);
  for (let i = 0; i < 4; i++) pb_dot(PBC.GOLD, x - d * (i * 12 + (this.t * 90 % 12)), y - 2 - (i % 2) * 4, 2);
});
pb_over(bs_ChoirHands, function (cam) {
  const t = this.t, T = this.tele, fy = this.floor_y, x0 = Math.min(...this.xs) - 40 - cam, x1 = Math.max(...this.xs) + 40 - cam, mid = (x0 + x1) / 2;
  if (t < T + 0.2) {
    const k = clamp01(t / T), half = (x1 - x0) / 2 * Math.min(1, k * 1.4);
    pb_oval(PBC.RED, mid, fy, half + 6, 7, 2, 70 + 90 * k);
    let y = 0; for (let x = -half, i = 0; x < half; x += 6, i++) { const n = Math.round((hh(this.seed + i) - 0.5) * 3) * 2; rect(PBC.INK, mid + x, fy - 4 + n, 6, 4); rect(PBC.ORANGE, mid + x, fy - 2 + n, 6, 2); if (n !== y) rect(PBC.INK, mid + x, fy - 4 + Math.min(n, y), 2, Math.abs(n - y) + 4); y = n; }
    if (t < T) for (const wx of this.xs) pb_ring(k > 0.75 ? PBC.CREAM : PBC.AMBER, wx - cam, fy, 20, 6, 2);
  }
  // fingertips feel their way out just before the strike, then the arms shoot up
  const h = t < T ? Math.max(0, (t / T - 0.55) / 0.45) * 9 : t < T + 0.45 ? 48 * Math.min(1, 0.3 + (t - T) / 0.08) : 48 * Math.max(0, 1 - (t - T - 0.45) / 0.3);
  this.xs.forEach((wx, i) => { pb('hand', 0, 1, 10, 0, wx - cam, fy + 2 - Math.round(h) * 1.5, { s: 1.5, flip: i % 2 === 1, top: h }); if (h > 9) pb_oval(PBC.INK, wx - cam, fy + 1, 20, 3, 2, 230); });
});

// ================================================================ 3. Mother of Cinders
/** Branch ends that burn, in sheet px from the left edge and up from the floor: phase 2 lights the first five. */
const PB_BRANCH = [[212, 170], [272, 145], [158, 136], [170, 94], [158, 37], [150, 122], [158, 72], [190, 128], [244, 179], [60, 214], [120, 209], [200, 206]];
/** Her body: x is the rect's left edge on screen. */
function pb_root(n, x, fy, o) { pb(n, 0, 1, 0, 240, x - 370, fy + 2, o); }
const pb_prevRoot = bs_drawEmberRoot;
bs_drawEmberRoot = function (b, cam) {
  if (!pb_ready()) return pb_prevRoot(b, cam);
  const st = b.state, t = b.state_t, T = b.anim_t, fy = b.floor_y, ph = b.phase, fl = b.flash > 0;
  const tremble = (st === 'lash_windup' || st === 'heart_windup' || st === 'thorns_windup') ? (Math.floor(T * 30) % 2) * 2 : 0, X0 = b.rect.x - cam + tremble;
  const beat = st === 'heart' ? Math.max(0, 1 - ((t % (0.8 * b.k)) / (0.8 * b.k)) * 2.5) : b.beat, awake = st !== 'intro' || t > 0.9;
  // branches on fire: drawn behind the trees, so the bark covers the foot of every flame
  const nf = !awake ? 0 : ph === 1 ? 0 : ph === 2 ? 5 : PB_BRANCH.length;
  for (let i = 0; i < nf; i++) { const [ax, up] = PB_BRANCH[i]; pb('flame', (Math.floor(T * 10) + i) % 4, 4, 16, 20, X0 - 370 + ax * 2, fy - up * 2 + 8, { s: i % 2 && ph < 3 ? 1.5 : 2, flip: i % 2 === 1 }); }
  pb_root(awake ? 'root' + ph : 'root-dead', X0, fy, { flash: fl ? 0.4 : 0 });
  const lashK = st === 'lash_windup' ? clamp01(t / (0.7 * b.k)) : st === 'lash' ? Math.max(0, 1 - t / 0.5) : 0;
  const glow = !awake ? 0 : lashK > 0 ? (Math.floor(T * 12) % 2 ? 1 : 0.6) * lashK : Math.round(beat * 3) / 3 * (0.4 + 0.2 * ph);
  if (glow > 0.05) pb_root('root-glow', X0, fy, { a: glow });
  // the heart in its hollow: a cracked ember in burnt hands; from phase 2 they are pulled apart when it is exposed
  const [hx0, hy] = b.heartPos(), hx = hx0 - cam + tremble, bare = b.exposed > 0;
  pb('hollow', 0, 1, 22, 24, hx, hy, { flash: fl ? 0.7 : 0 });
  if (awake) {
    if (bare) pb('burst', pb_seq(T, 9, [3, 4]), 9, 40, 33, hx, hy, { s: 1.5 });
    else if (ph > 1) pb('flame', Math.floor(T * 10) % 4, 4, 16, 20, hx, hy + 26);
    pb('orb', Math.floor(T * (4 + 3 * ph)) % 3, 3, 13, 13, hx, hy, { s: 2, flash: bare ? (Math.floor(T * 9) % 2 ? 0.5 : 0) : beat > 0.6 ? 0.4 : 0 });
  }
  const grip = bare ? 38 : (ph > 1 ? 24 : 18) + Math.round(beat * 3) * 2;
  pb('claw', 0, 1, 33, 10, hx + 12 - grip, hy - 14, { flash: fl ? 0.7 : 0 }); pb('claw', 0, 1, 33, 10, hx - 12 + grip, hy + 14, { flip: true, flash: fl ? 0.7 : 0 });
  if (bare) { pb_sparks(hx, hy, 90, 110, T * 1.4, 14, 90); }
  // the face: draws back on a windup, lunges with the lash; jaw open whenever she attacks
  const push = st === 'lash' ? -18 * Math.exp(-3 * t) : st.endsWith('_windup') ? 8 * easeOut(clamp01(t / 0.5)) : 0;
  const fx = X0 + 112 + Math.round(push / 2) * 2, fc = fy - 262 + Math.round(Math.sin(T * 1.1)) * 2, roar = (st === 'intro' && t > 0.9 && t < 1.8) || st.endsWith('_windup') || (st === 'lash' && t < 1.2) || st === 'heart' || st === 'reach' || (st === 'lull' && t % 1.4 < 0.9);
  const flash = fl ? 0.8 : 0;
  if (ph >= 3 || (ph === 2 && (roar || bs_phaseAge(b) < 1.2))) {                       // alight: the pack's burning skull
    const i = roar ? pb_seq(T, 10, [0, 7, 0, 1]) : Math.floor(T * 9) % 8; pb('face3', i, 8, 42, 71, fx, fc, { flash });
  } else pb(awake && ph > 1 ? 'face2' : 'face1', roar ? 0 : pb_seq(T, 1.6, [1, 1, 3, 2, 3, 1]), 4, 27, 39, fx, fc, { flash });
  if (st === 'rain_windup' || st === 'summon_windup' || st === 'rain') pb_sparks(fx, fc - 50, 120, 200, T * 1.6, 20, 130);
  if (ph >= 2) pb_sparks(X0 + 60, fy - 60, 240, 300, T * 0.6, 8 * (ph - 1), 160);
  // the grab: "!" before the heart (cannot be blocked)
  if (st === 'heart_windup' || st === 'heart') {
    const gx = hx - 96, gy = hy - 8, r = 28 + Math.round(beat * 3) * 2;
    pb_oval([74, 8, 38], gx, gy, r, r, 2, 220); pb_ring(PBC.RED, gx, gy, r, r, 4); pb_ring(PBC.AMBER, gx, gy, r + 6, r + 6, 2, 255, T % 1, T % 1 + 0.5);
    for (const [c, o] of [[PBC.INK, 2], [PBC.CREAM, 0]]) { rect(c, gx - 4 + o, gy - 18 + o, 8, 14); rect(c, gx - 2 + o, gy - 4 + o, 4, 8); rect(c, gx - 4 + o, gy + 10 + o, 8, 6); }
  }
  if (bare) bs_label('WEAK', hx, hy + 74);
  bs_phaseFx(hx, hy, bs_phaseAge(b), PBC.AMBER);
};
pb_over(bs_RootLash, function (cam) {
  const fy = this.floor_y;
  for (let i = 0; i < this.xs.length; i++) {
    const st = this.segT(i), x = this.xs[i] - cam; if (st < 0 || x < -60 || x > 1020) continue;
    if (st < this.tele) {                                       // the floor splits and glows, tips poking through
      const k = st / this.tele, l = x - this.seg / 2, n = Math.round((hh(i) - 0.5) * 3) * 2;
      rect(PBC.RED, l, fy - 6, this.seg, 9, 0, 0, 70 + 100 * k); rect(PBC.INK, l, fy - 4 + n, this.seg, 4); rect(k > 0.75 ? PBC.CREAM : PBC.ORANGE, l, fy - 2 + n, this.seg, 2);
      if (k > 0.5) pb('lash', i % 4, 4, 18, 0, x, fy - (k - 0.5) * 18, { s: 1.5, top: (k - 0.5) * 14 });
      continue;
    }
    const a = st - this.tele, h = 46 * (a < 0.08 ? 0.35 + 0.65 * a / 0.08 : a < 0.35 ? 1 : Math.max(0, 1 - (a - 0.35) / 0.4));
    if (h <= 0) continue;
    if (a < 0.3) pb('flame', (i + Math.floor(a * 14)) % 4, 4, 16, 20, x, fy + 2, { s: 1.5 });
    pb('lash', Math.floor(hh(i * 3) * 4), 4, 18, 0, x, fy + 3 - Math.round(h) * 1.5, { s: 1.5, top: h });
    pb_oval(PBC.INK, x, fy + 2, 20, 3, 2);
  }
});
pb_over(bs_CinderFall, function (cam) {
  if (this.t < 0) return;
  const x = this.x - cam, fy = this.floor_y, T = this.tele, a = this.t - T;
  if (a < 0) { pb_spot(x, fy, 38, this.t / T); pb_sparks(x, 0, 34, fy * 0.8, this.t * 1.8, 8, Math.trunc(this.x) & 63, 1); return; }
  if (a < 0.32) pb('pillar-slim', Math.floor(a * 16) % 2, 2, 22, 359, x, fy + 4, { s: 1.5 });
  else for (const o of [-18, 14]) pb('flame', Math.floor(a * 14 + o) & 3, 4, 16, 20, x + o, fy + 2, { s: 1.5 });
});

// ================================================================ deaths
/** Cinders left on the floor, burning lower and lower until 8 s. */
function pb_ashes(x, fy, w, t, seed) {
  if (t < 0 || t > 7) return;
  pb_oval([32, 14, 36], x, fy, w / 2, 6); pb_oval(PBC.ASH, x, fy - 3, w / 3, 4);
  for (let i = 0; i < 5; i++) if (t < 2 + hh(seed + i) * 4) pb('flame', Math.floor(t * 10 + i) % 4, 4, 16, 20, x + (hh(seed + i * 3) - 0.5) * w * 0.8, fy + 1, { s: 1.5 });
}
const pb_prevRem = bs_drawRem;
bs_drawRem = function (r, cam) {
  if (!pb_ready()) return pb_prevRem(r, cam);
  const t = r.tv, fy = r.fy, x = r.x - cam;
  if (r.kind === 'kiln') {                                      // white, burning from within, gone in one last explosion
    if (t > 0.95) pb_ashes(x, fy, 170, t - 1, 5);
    if (t < 1) pb(r.p2 ? 'kiln2-leap' : 'kiln-leap', t < 0.35 ? 3 : t < 0.7 ? 1 : 2, 8, 87, 171, x + (Math.floor(r.t * 30) % 2) * 3, fy - 8, { flip: r.f > 0, flash: t < 0.12 ? 1 : Math.floor(r.t * 14) % 2 ? 0.75 : 0 });
    pb_bursts(x, fy - 100, 170, 150, t, 0.12, 0.9, 8, 21);
    for (const [ox, oy] of [[0, -70], [-62, -110], [62, -120], [0, -160]]) pb_burst(x + ox, fy + oy, t - 0.92, 2);
    if (t > 0.9 && t < 4) pb_sparks(x, fy - 20, 180, 220, t, 24, 33);
  } else if (r.kind === 'bellwarden') {
    if (t < 0.8) pb(r.p2 ? 'bell-figure2' : 'bell-figure', t < 0.3 ? 9 : t < 0.55 ? 3 : 2, 11, 61, 112, x + (Math.floor(r.t * 30) % 2) * 2, fy - 6 + t * 10, { flip: r.f > 0, flash: t < 0.12 ? 1 : Math.floor(r.t * 14) % 2 ? 0.8 : 0 });
    pb_bursts(x, fy - 70, 60, 90, t, 0.3, 0.8, 4, 9);
    if (t > 0.8 && t < 6) pb('staff-low', 0, 1, 31, 6, x, fy - 6, { flip: r.f > 0 });
    // the bell drops on its snapped chains, cracks on the floor and stays there
    const bx = r.bx - cam, g = 1500, h0 = Math.max(0, fy - r.bb), tf = Math.sqrt(2 * h0 / g), u = clamp(t - 0.1, 0, tf), hit = t - 0.1 - tf, by = r.bb - 126 + 0.5 * g * u * u;
    if (hit < 0) for (const o of [-46, 46]) pb_chain(bx + o, by, r.p2, 6);
    if (hit < 6.4 && (hit < 5.6 || Math.floor(hit * 10) % 2)) {
      pb_oval([8, 4, 14], bx, fy, 78, 7, 2, 160);
      pb_bell({ phase2: true, bell_hits: hit >= 0 ? 3 : 0 }, bx, hit < 0 ? by : fy - 124, hit < 0 ? r.ba * (1 - u / (tf || 1)) : 0.14 * Math.exp(-5 * hit) * Math.cos(16 * hit) + 0.09, hit >= 0 && hit < 0.08 ? 1 : 0);
    }
    if (hit >= 0 && hit < 0.7) { const k = hit / 0.7; pb_ring(PBC.GOLD, bx, fy, 80 + 240 * k, 8 + 14 * k, 3, 255, 0, 1, k > 0.4 ? 2 : 0); pb_ring(PBC.CREAM, bx, fy - 70, 70 + 150 * k, 70 + 150 * k, 3, 255, 0.5, 1, k > 0.3 ? 2 : 0); }
    for (const s of [-1, 1]) pb_burst(bx + s * 60, fy - 30, hit, 1.5);
  } else {
    const B = 1.6, a = r.t - B, sh = a < 0 ? (Math.floor(r.t * 30) % 2) * 3 : 0, hx = r.hx - cam;
    if (a < 0) PB_BRANCH.forEach(([ax, up], i) => pb('flame', (Math.floor(r.t * 12) + i) % 4, 4, 16, 20, x - 370 + ax * 2, fy - up * 2 + 8));
    pb_root(a < 0 ? 'root3' : 'root-dead', x + sh, fy, { flash: r.t < 0.12 ? 0.8 : a > 0 && a < 0.12 ? 1 : 0 });
    if (a < 0) pb_root('root-glow', x + sh, fy, { a: Math.floor(r.t * (8 + 10 * r.t)) % 2 ? 1 : 0.3 });
    pb('hollow', 0, 1, 22, 24, hx + sh, r.hy);
    if (a < 0) {
      pb('burst', pb_seq(r.t, 12, [3, 4]), 9, 40, 33, hx + sh, r.hy, { s: r.t > 1 ? 2 : 1.5 });
      pb('face3', pb_seq(r.t, 14, [0, 4]), 8, 42, 71, x + 112 + sh, r.fc, { flash: Math.floor(r.t * 14) % 2 ? 0.7 : 0 });
    }
    pb_bursts(x + 60, fy - 170, 260, 280, r.t, 0.1, B, 14, 51);
    for (const [ox, oy, d] of [[112, -262, 0], [74, -150, 0.03], [20, -90, 0.12], [150, -120, 0.16], [60, -330, 0.1], [150, -40, 0.2], [-60, -200, 0.24]]) pb_burst(x + ox, fy + oy, a - d, 2);
    if (a > 0 && a < 9) pb_sparks(x + 20, fy - 20, 340, 380, a * 0.7, a < 5 ? 30 : 12, 77);
    if (a > 0.5) for (let i = 0; i < 4; i++) if (a < 3 + i * 2) pb('flame', (Math.floor(r.t * 9) + i) % 4, 4, 16, 20, x + [-60, 40, 150, 90][i], fy - [0, 10, 0, 90][i], { s: 1.5 });
  }
};
pb_over(bs_DeathFx, function (cam) {
  const x = this.x - cam, y = this.y, t = this.t, root = this.kind === 'ember_root';
  for (let i = 0; i < 3; i++) {
    const r = root ? (t * 260 + i * 120) % 420 : (t * 380 + i * 90) % 360, far = r > 230;
    if (root) pb_ring(i % 2 ? PBC.AMBER : PBC.CREAM, x, y, r, r, 3, far ? 130 : 255, 0, 1, far ? 2 : 3);
    else pb_ring(i % 2 ? PBC.GOLD : PBC.CREAM, x, this.floor_y, r, r * 0.35, 3, far ? 130 : 255, 0.5, 1, far ? 2 : 0);
  }
  if (root && t > 1.5 && t < 2.3) rect(PBC.CREAM, 0, 0, 960, 540, 0, 0, 255 * Math.ceil(4 * Math.max(0, 1 - (t - 1.5) / 0.8)) / 4);
  if (!root && t < 0.25) rect(PBC.CREAM, 0, 0, 960, 540, 0, 0, 160 * (1 - t / 0.25));
});
