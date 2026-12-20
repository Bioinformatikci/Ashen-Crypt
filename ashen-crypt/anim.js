// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-11-18
'use strict';
// Fluid player animation: a procedural skeleton with filled, volumetric limbs, posed every step
// from the player's real motion. Each skull wears its own body (proportions, armour/robe/coat,
// stance and idle personality) on the same skeleton. State transitions are blended: run start
// lean-in, skid on reversing, stop settle, take-off crouch, apex float, fall reach, landing
// crouch scaled by fall speed, attack anticipation / strike / overshoot with cape fling, hurt
// flinch with a white flash, death collapse into a bone pile, flask sip, and a skull-swap
// flourish (the old head pops off, the new one drops onto the neck). Blade smears are crisp
// Dead Cells style crescents tinted per skull with a fading trail of previous arcs.
// Replaces art.js's line-figure drawPlayer. The player owns a PlayerAnim (game.js) stepped with
// the simulation; the echo and the figures scene draw a stateless pose.

// ---------------------------------------------------------------- small math
const an_TAU = Math.PI * 2, an_D = Math.PI / 180;
function an_t(name, def) { try { const c = CONFIG[name]; return c && typeof c.value === 'number' ? c.value : def; } catch (e) { return def; } }
function an_damp(a, b, rate, dt) { return a + (b - a) * (1 - Math.exp(-rate * dt)); }
function an_easeIn(p) { return p * p * p; }
function an_easeOutBack(p) { const c = 1.7; return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2; }
function an_bounce(p) { // ease out with two small bounces
  if (p < 0.6) return (p / 0.6) ** 2;
  if (p < 0.85) { const q = (p - 0.725) / 0.125; return 1 - 0.12 * (1 - q * q); }
  const q = (p - 0.925) / 0.075; return 1 - 0.035 * (1 - q * q);
}
function an_seg(p, a, b) { return clamp01((p - a) / Math.max(1e-6, b - a)); }
function an_mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }
/** Two-bone IK: joint between root and target, bending toward `bend` (+1 forward / -1 back). */
function an_ik(root, target, l1, l2, bend) {
  const dx = target[0] - root[0], dy = target[1] - root[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01) || 0.01;
  const a = Math.atan2(dy, dx);
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const off = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const ang = a - bend * off;
  return [root[0] + Math.cos(ang) * l1, root[1] + Math.sin(ang) * l1];
}
/**
 * One foot of a walk/run cycle at phase ph: [x -1..1, lift 0..1, pitch rad]. It is planted and slides back at
 * ground speed for `duty` of the cycle (contact at ph = PI/2), then the heel kicks up and the leg swings through.
 */
function an_step(ph, duty) {
  const u = (((ph / (Math.PI * 2) - 0.25) % 1) + 1) % 1;
  if (u < duty) return [1 - 2 * u / duty, 0, 0];
  const v = (u - duty) / (1 - duty), s = Math.sin(Math.PI * v);
  return [lerp(-1, 1, easeInOut(v)) - 0.4 * s * (1 - v), Math.sin(Math.PI * Math.pow(v, 0.75)), 1.1 * s * (1 - v) - 0.4 * s * v];
}
/** Point of a shoe: (dx, dy) from the ankle, turned by the foot's pitch. */
function an_toe(foot, dx, dy) { const c = Math.cos(foot.a || 0), s = Math.sin(foot.a || 0); return [foot[0] + dx * c - dy * s, foot[1] + dx * s + dy * c]; }
/** Foot reach (px) and planted share of the cycle at a run speed (0..1+). */
function an_gait(speedN, B) { const k = Math.min(1, speedN); return { R: lerp(an_t('an_step_walk', 7), an_t('an_step_run', 13), k) * B.leg, duty: lerp(an_t('an_duty_walk', 0.56), an_t('an_duty_run', 0.34), k) }; }
function an_ptA(p, ang, len) { return [p[0] + Math.cos(ang) * len, p[1] + Math.sin(ang) * len]; }

// ---------------------------------------------------------------- filled shapes (art bible §4: outline behind, base, shade, rim)
const AN_OUT = [26, 15, 18];                       // character outline #1A0F12
const AN_BONE = [232, 220, 196], AN_BONE_S = [184, 168, 140], AN_BONE_D = [126, 110, 88], AN_VOID = [18, 12, 16];
const AN_RIM_FIRE = [255, 241, 214], AN_RIM_CHOIR = [207, 226, 255];
let an_rim = AN_RIM_FIRE, an_now = 0;          // per-floor rim colour + animation clock, set per draw (cosmetic only)
const AN_LX = 0.6, AN_LY = -0.8;                    // key light: upper-front of the facing direction (local space)
function an_capsPath(p1, p2, r1, r2) {
  const dx = p2[0] - p1[0], dy = p2[1] - p1[1], d = Math.hypot(dx, dy) || 0.001;
  const nx = -dy / d, ny = dx / d;
  G.beginPath();
  G.moveTo(p1[0] + nx * r1, p1[1] + ny * r1); G.lineTo(p2[0] + nx * r2, p2[1] + ny * r2);
  G.arc(p2[0], p2[1], r2, Math.atan2(ny, nx), Math.atan2(ny, nx) - Math.PI, true);
  G.lineTo(p1[0] - nx * r1, p1[1] - ny * r1);
  G.arc(p1[0], p1[1], r1, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) - Math.PI, true);
  G.closePath();
}
/** Tapered limb: a capsule from p1 (radius r1) to p2 (radius r2). edge (any truthy value) = outline behind the fill. */
function an_capsule(p1, p2, r1, r2, fill, edge, a) {
  an_capsPath(p1, p2, r1, r2);
  if (edge) { G.strokeStyle = css(AN_OUT, a === undefined ? 255 : a); G.lineWidth = 2.4; G.lineJoin = 'round'; G.stroke(); }
  G.fillStyle = css(fill, a); G.fill();
}
/** Limb with the 2-tone recipe: outline, base, a shade capsule on the side away from the light, a rim line on the lit side. */
function an_limb(p1, p2, r1, r2, base, shade, a, mono) {
  if (mono) { an_capsule(p1, p2, r1, r2, mono, null, a); return; }
  an_capsule(p1, p2, r1, r2, base, 1, a);
  const dx = p2[0] - p1[0], dy = p2[1] - p1[1], d = Math.hypot(dx, dy) || 0.001;
  let nx = -dy / d, ny = dx / d; if (nx * -AN_LX + ny * -AN_LY < 0) { nx = -nx; ny = -ny; }
  an_capsPath([p1[0] + nx * r1 * 0.42, p1[1] + ny * r1 * 0.42], [p2[0] + nx * r2 * 0.42, p2[1] + ny * r2 * 0.42], r1 * 0.56, r2 * 0.56);
  G.fillStyle = css(shade, a); G.fill();
  line(an_rim, [p1[0] - nx * r1 * 0.58, p1[1] - ny * r1 * 0.58], [p2[0] - nx * r2 * 0.58, p2[1] - ny * r2 * 0.58], 0.9, a === undefined ? 170 : a * 0.66, 'round');
}
function an_path(pts, smooth) {
  const n = pts.length; G.beginPath();
  if (smooth) {
    const m = (i) => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2];
    const s = m(n - 1); G.moveTo(s[0], s[1]);
    for (let i = 0; i < n; i++) { const e = m(i); G.quadraticCurveTo(pts[i][0], pts[i][1], e[0], e[1]); }
  } else { G.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < n; i++) G.lineTo(pts[i][0], pts[i][1]); }
  G.closePath();
}
function an_blob(pts, fill, edge, a) { // smooth closed shape through points (quadratic midpoints); edge = outline behind
  an_path(pts, true);
  if (edge) { G.strokeStyle = css(AN_OUT, a === undefined ? 255 : a); G.lineWidth = 2.4; G.lineJoin = 'round'; G.stroke(); }
  G.fillStyle = css(fill, a); G.fill();
}
/** Any path with the full recipe: outline, base, shade half-plane away from the light (clipped), inner rim on the lit edges. */
function an_shape(path, base, shade, a, cx, cy, ow) {
  path(); G.lineJoin = 'round'; G.strokeStyle = css(AN_OUT, a === undefined ? 255 : a); G.lineWidth = ow || 2.4; G.stroke();
  G.fillStyle = css(base, a); G.fill();
  if (!shade) return;
  G.save(); G.clip();
  const tx = 0.8, ty = 0.6, bx = cx + AN_LX * 0.6, by = cy + AN_LY * 0.6;
  G.beginPath(); G.moveTo(bx + tx * 60, by + ty * 60); G.lineTo(bx - tx * 60, by - ty * 60);
  G.lineTo(bx - tx * 60 - AN_LX * 60, by - ty * 60 - AN_LY * 60); G.lineTo(bx + tx * 60 - AN_LX * 60, by + ty * 60 - AN_LY * 60); G.closePath();
  G.fillStyle = css(shade, a); G.fill();
  G.translate(-0.75, 0.95); path(); G.strokeStyle = css(an_rim, a === undefined ? 190 : a * 0.75); G.lineWidth = 1.3; G.stroke();
  G.restore();
}
/** Polygon plate (angular unless smooth) with the full recipe. */
function an_plate(pts, base, shade, a, smooth) {
  let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; }
  an_shape(() => an_path(pts, smooth), base, shade, a, cx / pts.length, cy / pts.length);
}
/** Outlined stroke (outline line under the colour line). */
function an_lineO(c, p1, p2, w, a, cap) { line(AN_OUT, p1, p2, w + 2.2, a, cap || 'round'); line(c, p1, p2, w, a, cap || 'round'); }
/** Outlined flat polygon. */
function an_polyO(c, pts, a, ow) { an_path(pts, false); G.lineJoin = 'round'; G.strokeStyle = css(AN_OUT, a === undefined ? 255 : a); G.lineWidth = ow || 2.2; G.stroke(); G.fillStyle = css(c, a); G.fill(); }
function an_spec(x, y, a) { rect([255, 241, 214], x - 1, y - 0.5, 2, 1, 0, 0, a === undefined ? 230 : a * 0.9); }

// ---------------------------------------------------------------- hero materials (art bible §5 + the user's hero directions)
const AN_LOOK = {
  wanderer: { cloth: [52, 58, 78], clothS: [32, 36, 52], metal: [176, 186, 200], metalS: [98, 108, 124], trim: [110, 126, 154], cape: [122, 22, 34], capeS: [74, 12, 22], scarf: [110, 126, 154] },
  shade: { cloth: [34, 38, 60], clothS: [20, 22, 38], metal: [72, 80, 108], metalS: [40, 44, 64], trim: [127, 178, 255], cape: [34, 38, 62], capeS: [18, 20, 34], scarf: [52, 62, 104] },
  warden: { cloth: [58, 42, 38], clothS: [34, 24, 24], metal: [104, 108, 122], metalS: [58, 60, 72], trim: [150, 80, 44], cape: [96, 22, 30], capeS: [58, 12, 18], scarf: [96, 22, 30] },
  wick: { cloth: [128, 26, 36], clothS: [78, 14, 24], metal: [217, 164, 65], metalS: [138, 94, 30], trim: [255, 140, 40], cape: [128, 26, 36], capeS: [78, 14, 24], scarf: [214, 92, 34] },
  hush: { cloth: [124, 122, 134], clothS: [82, 80, 94], metal: [217, 164, 65], metalS: [138, 94, 30], trim: [217, 164, 65], cape: [128, 126, 140], capeS: [82, 80, 96], scarf: [217, 164, 65], bone: [242, 238, 228], boneS: [196, 188, 172], boneD: [134, 124, 108] },
  gravedigger: { cloth: [107, 82, 50], clothS: [66, 50, 30], metal: [122, 118, 128], metalS: [70, 68, 78], trim: [62, 80, 48], cape: [107, 82, 50], capeS: [66, 50, 30], scarf: [62, 80, 48] },
  glasscrown: { cloth: [38, 54, 96], clothS: [22, 32, 62], metal: [182, 194, 212], metalS: [104, 116, 138], trim: [159, 216, 255], cape: [42, 62, 112], capeS: [24, 36, 72], scarf: [159, 216, 255] },
};
const AN_LOOKS = new Map();
/** Material set for a skull. A call with a non-canonical colour (Echo Step ash, tinted echoes) tints every material toward it. */
function an_look(key, skColor) {
  const canon = (typeof SK === 'function' && SK(key) && SK(key).color) || null;
  const same = !skColor || !canon || (skColor[0] === canon[0] && skColor[1] === canon[1] && skColor[2] === canon[2]);
  const ck = key + '|' + (same ? '' : skColor.join(','));
  let o = AN_LOOKS.get(ck); if (o) return o;
  const base = AN_LOOK[key], c = skColor || canon || PAL.BONE;
  if (base) o = Object.assign({ bone: AN_BONE, boneS: AN_BONE_S, boneD: AN_BONE_D }, base);
  else o = { cloth: lerpCol(c, [30, 24, 40], 0.72), clothS: lerpCol(c, [16, 12, 22], 0.84), metal: PAL.IRON_LIGHT, metalS: PAL.IRON, trim: c, cape: lerpCol(c, [30, 24, 40], 0.78), capeS: lerpCol(c, [14, 10, 20], 0.88), scarf: c, bone: AN_BONE, boneS: AN_BONE_S, boneD: AN_BONE_D };
  if (!same && base) for (const k in o) o[k] = lerpCol(o[k], c, 0.6);
  AN_LOOKS.set(ck, o); if (AN_LOOKS.size > 64) AN_LOOKS.clear();
  return o;
}
// ---------------------------------------------------------------- bodies per skull
// Numbers blend during a swap; `idle` picks the idle personality. hip/spine in px, the rest are
// multipliers or radians. rest: weapon angle at rest; cape/scarf: verlet node counts (0 = none).
const AN_BODY = {
  wanderer: { hip: 21, spine: 15, leg: 1.0, limb: 1.0, shW: 1.0, hipW: 1.0, stance: 1.0, hunch: 0.0, bob: 2.6, armSwing: 1.0, breathR: 2.4, breathA: 0.8, headTilt: 0, rest: 0.42, cape: 6, capeW: 1.0, scarf: 5, armour: 0, robe: 0, coat: 0, mantle: 0, sash: 0, idle: 'calm' },
  warden: { hip: 19.5, spine: 15.5, leg: 0.95, limb: 1.38, shW: 1.5, hipW: 1.3, stance: 1.55, hunch: 0.07, bob: 3.4, armSwing: 0.35, breathR: 1.5, breathA: 1.4, headTilt: 0.06, rest: -2.2, cape: 5, capeW: 1.55, scarf: 0, armour: 1, robe: 0, coat: 0, mantle: 0, sash: 0, idle: 'heavy' },
  shade: { hip: 23, spine: 15.5, leg: 1.08, limb: 0.78, shW: 0.8, hipW: 0.8, stance: 0.8, hunch: 0.12, bob: 1.6, armSwing: 0.3, breathR: 3.4, breathA: 0.5, headTilt: 0.1, rest: 2.55, cape: 7, capeW: 0.62, scarf: 8, armour: 0, robe: 0, coat: 0, mantle: 0, sash: 0, idle: 'bounce' },
  wick: { hip: 21, spine: 15, leg: 1.0, limb: 0.92, shW: 0.95, hipW: 1.0, stance: 0.9, hunch: 0.05, bob: 2.2, armSwing: 0.55, breathR: 2.0, breathA: 0.8, headTilt: 0, rest: -0.3, cape: 0, capeW: 0, scarf: 4, armour: 0, robe: 1, coat: 0, mantle: 0, sash: 0, idle: 'lantern' },
  hush: { hip: 21.5, spine: 15.5, leg: 1.05, limb: 0.8, shW: 0.85, hipW: 0.85, stance: 1.0, hunch: -0.02, bob: 2.0, armSwing: 0.7, breathR: 2.8, breathA: 0.6, headTilt: -0.04, rest: -0.12, cape: 4, capeW: 0.75, scarf: 0, armour: 0, robe: 0, coat: 0, mantle: 0, sash: 1, idle: 'fencer' },
  gravedigger: { hip: 19, spine: 14, leg: 0.92, limb: 1.12, shW: 1.15, hipW: 1.15, stance: 1.15, hunch: 0.36, bob: 3.0, armSwing: 0.7, breathR: 1.7, breathA: 1.1, headTilt: 0.2, rest: 1.05, cape: 0, capeW: 0, scarf: 0, armour: 0, robe: 0, coat: 1, mantle: 0, sash: 0, idle: 'dig' },
  glasscrown: { hip: 22.5, spine: 16.5, leg: 1.05, limb: 0.9, shW: 1.05, hipW: 0.95, stance: 0.8, hunch: -0.07, bob: 1.8, armSwing: 0.55, breathR: 1.8, breathA: 0.5, headTilt: -0.14, rest: 1.5, cape: 8, capeW: 1.3, scarf: 0, armour: 0, robe: 0, coat: 0, mantle: 1, sash: 0, idle: 'regal' },
};
function an_body(key) { return AN_BODY[key] || AN_BODY.wanderer; }
function an_blendBody(a, b, t) {
  const o = {};
  for (const k in b) o[k] = typeof b[k] === 'number' ? lerp(a[k], b[k], t) : (t < 0.5 ? a[k] : b[k]);
  return o;
}
/** Attack swing per skull (degrees): back = wind-up angle, thru = end of strike, rest = recovery. */
const AN_SWING = {
  wanderer: { back: -125, thru: 70, rest: 40, step: 7, lunge: 4, crouch: 3 },
  shade: { back: -95, thru: 78, rest: 60, step: 9, lunge: 6, crouch: 4 },
  warden: { back: -142, thru: 88, rest: 72, step: 11, lunge: 5, crouch: 6 },
  wick: { back: -150, thru: 5, rest: -20, step: 6, lunge: 3, crouch: 2 },
  hush: { thrust: true, back: -115, thru: 62, rest: 38, step: 15, lunge: 10, crouch: 4 },
  gravedigger: { back: -150, thru: 55, rest: 30, step: 8, lunge: 4, crouch: 6 },
  glasscrown: { back: -150, thru: 18, rest: 25, step: 7, lunge: 4, crouch: 2 },
};
/** Smear colours per skull: [core, rim]. */
const AN_SMEAR = {
  wanderer: [[255, 236, 200], [255, 255, 245]], shade: [[130, 170, 255], [225, 238, 255]],
  warden: [[255, 150, 70], [255, 232, 190]], wick: [[255, 130, 50], [255, 225, 150]],
  hush: [[240, 210, 110], [255, 250, 220]], gravedigger: [[205, 160, 100], [250, 230, 190]],
  glasscrown: [[120, 230, 255], [235, 255, 255]],
};

// ---------------------------------------------------------------- weapons per skull
const AN_WEAPON = {
  wanderer: { kind: 'sword', len: 1.0, w: 3.2, col: [196, 200, 214] },
  shade: { kind: 'dagger', len: 0.78, w: 2.6, col: [190, 205, 240] },
  warden: { kind: 'great', len: 1.05, w: 5.2, col: [176, 180, 196] },
  wick: { kind: 'lantern', len: 0.9, w: 2.4, col: [150, 110, 80] },
  hush: { kind: 'rapier', len: 1.1, w: 1.8, col: [220, 220, 235] },
  gravedigger: { kind: 'shovel', len: 1.0, w: 3, col: [120, 96, 70] },
  glasscrown: { kind: 'crystal', len: 1.0, w: 3.4, col: [200, 235, 255] },
};
/** Weapon in local space: grip at hand, pointing along ang (radians). swing: lantern pendulum (rad). Returns the tip. */
function an_weapon(key, hand, ang, len, A, swing) {
  const wd = AN_WEAPON[key] || AN_WEAPON.wanderer, L = len * wd.len;
  const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
  const P = (t, o = 0) => [hand[0] + ux * t + nx * o, hand[1] + uy * t + ny * o];
  const ra = A === undefined ? 210 : A * 0.82;
  if (wd.kind === 'shovel') { // gravedigger: worn haft, T-grip, spade-shaped iron head with a dirt stain
    an_lineO([112, 80, 52], P(-5), P(L - 9), 3.2, A);
    line([150, 112, 76], P(-4, -0.8), P(L - 10, -0.8), 0.9, ra);
    an_lineO([70, 50, 36], P(-6, -2.8), P(-6, 2.8), 3, A);
    an_lineO([84, 80, 90], P(L - 13), P(L - 10), 4.2, A, 'butt');
    const head = [P(L - 11, -5.8), P(L - 1, -6), P(L + 5, 0), P(L - 1, 6), P(L - 11, 5.8)];
    an_polyO([132, 128, 140], head, A);
    poly([82, 78, 90], [P(L - 11, 0), P(L + 5, 0), P(L - 1, 6), P(L - 11, 5.8)], 0, A);
    poly([92, 66, 40], [P(L - 2, 2), P(L + 4, 0.5), P(L + 1, 4.5), P(L - 4, 5)], 0, A === undefined ? 200 : A * 0.8);
    line([200, 194, 208], P(L - 10, -4.6), P(L - 1, -4.8), 1, ra);
    line(AN_OUT, P(L - 10), P(L - 2), 0.8, A);
    return P(L + 4);
  }
  if (wd.kind === 'lantern') { // wick: brass censer staff, the burning censer swings like a pendulum
    an_lineO([138, 94, 30], P(-6), P(L - 6), 2.5, A);
    line([217, 164, 65], P(-5, -0.6), P(L - 7, -0.6), 0.9, ra);
    circle(AN_OUT, ...P(-7), 2.8, 0, A); circle([217, 164, 65], ...P(-7), 1.8, 0, A);
    an_polyO([217, 164, 65], [P(L - 8, -2.5), P(L - 3, -1.2), P(L - 3, 1.2), P(L - 8, 2.5)], A);
    const hook = P(L - 4);
    const ha = Math.PI / 2 + (swing || 0), c = an_ptA(hook, ha, 7);
    line(AN_OUT, hook, c, 2.4, A); line([150, 140, 150], hook, c, 1, A);
    glowAdd(c[0], c[1] + 4, 26, [120, 60, 20], 1);
    G.save(); G.translate(c[0], c[1] + 5); G.rotate(swing || 0);
    an_polyO([70, 52, 40], [[-3, -7], [3, -7], [5.5, -4], [5.5, 5], [-5.5, 5], [-5.5, -4]], A);
    const fl = [3.2, 4.4, 3.7][Math.floor(an_now * 12) % 3];
    poly([255, 120, 36], [[-3.6, 4], [-2.4, -1.5], [0, -2.5 - fl], [2.4, -1.5], [3.6, 4]], 0, A);
    poly([255, 214, 120], [[-1.8, 4], [0, -1 - fl * 0.6], [1.8, 4]], 0, A);
    for (const x of [-3.2, 0, 3.2]) line([217, 164, 65], [x, -6], [x, 5], 1, A);
    line(AN_OUT, [-6.2, 5.2], [6.2, 5.2], 2.6, A); line([217, 164, 65], [-6, 5], [6, 5], 1.4, A);
    G.restore();
    return c;
  }
  // grip + pommel
  const gripC = key === 'wanderer' ? [110, 126, 154] : key === 'shade' ? [40, 44, 66] : key === 'hush' ? [217, 164, 65] : key === 'warden' ? [70, 44, 30] : PAL.WOOD;
  an_lineO(gripC, P(-6), P(2), 3, A);
  circle(AN_OUT, ...P(-7), 3.1, 0, A); circle(wd.kind === 'rapier' ? [217, 164, 65] : [168, 176, 192], ...P(-7), 2, 0, A);
  // crossguard
  if (wd.kind === 'rapier') {
    arc(AN_OUT, ...P(-1, -4), 7, 8, -Math.PI / 2, Math.PI / 2, 2.6, A); arc([217, 164, 65], ...P(-1, -4), 7, 8, -Math.PI / 2, Math.PI / 2, 1.2, A);
    an_lineO([217, 164, 65], P(2, -4), P(2, 4), 2, A);
  } else if (wd.kind === 'great') an_lineO([84, 88, 100], P(2, -7), P(2, 7), 4, A, 'butt');
  else if (wd.kind === 'crystal') an_lineO([182, 194, 212], P(2, -5.5), P(2, 5.5), 2.8, A);
  else an_lineO(wd.kind === 'dagger' ? [60, 66, 92] : [168, 176, 192], P(2, -5.5), P(2, 5.5), wd.kind === 'dagger' ? 2.4 : 2.8, A);
  const w = wd.w, tipT = L;
  if (wd.kind === 'great') { // warden: executioner's blade, broad and squared, rust bloom, a hole at the end
    const bl = [P(3, -w * 0.55), P(L - 3, -w * 1.0), P(L + 1, -w * 0.35), P(L + 1, w * 0.62), P(3, w * 0.55)];
    an_polyO([104, 108, 122], bl, A, 2.6);
    poly([62, 64, 76], [P(3, 0.4), P(L + 1, 0.4), P(L + 1, w * 0.62), P(3, w * 0.55)], 0, A);
    poly([132, 70, 38], [P(L * 0.55, w * 0.1), P(L * 0.7, -w * 0.3), P(L * 0.78, w * 0.45), P(L * 0.6, w * 0.5)], 0, A === undefined ? 190 : A * 0.75);
    line(an_rim, P(6, -w * 0.5), P(L - 3, -w * 0.92), 1.2, ra);
    circle(AN_OUT, ...P(L - 5, 0), 1.6, 0, A);
    an_spec(...P(L * 0.4, -w * 0.6), A);
    return P(tipT);
  }
  const blade = [P(3, -w / 2), P(tipT - w * 1.5, -w / 2), P(tipT, 0), P(tipT - w * 1.5, w / 2), P(3, w / 2)];
  if (wd.kind === 'crystal') { // glass crown: faceted translucent greatsword
    const ca = A === undefined ? 205 : A * 0.8;
    an_path(blade, false); G.lineJoin = 'round'; G.strokeStyle = css(AN_OUT, A); G.lineWidth = 2.2; G.stroke();
    poly([159, 216, 255], blade, 0, ca);
    poly([84, 146, 212], [P(3, 0), P(tipT, 0), P(tipT - w * 1.5, w / 2), P(3, w / 2)], 0, ca);
    line([245, 252, 255], P(4, -0.2), P(tipT - 1, -0.2), 1, ra);
    for (const u of [0.32, 0.55, 0.76]) line([235, 250, 255], P(L * u, -w / 2), P(L * u + 3, w / 2), 0.8, ca * 0.8);
    glowAdd(...P(L * 0.6), 16, [40, 70, 90], 0.8);
    poly([245, 255, 255], [P(L * 0.45, -1), P(L * 0.62, -w), P(L * 0.7, 0)], 0, A === undefined ? 200 : A * 0.8);
    return P(tipT);
  }
  const bc = wd.kind === 'dagger' ? [78, 88, 122] : wd.kind === 'rapier' ? [214, 218, 232] : [184, 190, 204];
  const bs = wd.kind === 'dagger' ? [44, 50, 74] : wd.kind === 'rapier' ? [140, 146, 164] : [112, 120, 138];
  an_polyO(bc, blade, A);
  poly(bs, [P(3, 0), P(tipT, 0), P(tipT - w * 1.5, w / 2), P(3, w / 2)], 0, A);
  if (wd.kind === 'sword') { // wanderer: weathered longsword, notched edge, worn fuller
    line([128, 136, 152], P(5, -0.3), P(L * 0.72, -0.3), 0.9, A);
    for (const u of [0.46, 0.63]) poly(AN_OUT, [P(L * u - 1.4, w / 2 + 0.3), P(L * u, w / 2 - 1.2), P(L * u + 1.4, w / 2 + 0.3)], 0, A);
    circle([120, 76, 50], ...P(L * 0.3, 0.6), 1, 0, A === undefined ? 170 : A * 0.66);
  }
  const edgeC = wd.kind === 'dagger' ? [127, 178, 255] : an_rim;
  line(edgeC, P(L * (wd.kind === 'dagger' ? 0.1 : 0.3), -w / 2 + 0.4), P(tipT - 1.5, -0.4), wd.kind === 'dagger' ? 1.2 : 1, ra);
  if (wd.kind !== 'dagger') an_spec(...P(L * 0.55, -w / 2 + 0.8), A);
  return P(tipT);
}
/** A small flask with ember liquid, neck along ang. fill 0..1. */
function an_flask(hand, ang, fill) {
  G.save(); G.translate(hand[0], hand[1]); G.rotate(ang);
  poly([70, 56, 52], [[-1, -2], [6, -2], [6, 2], [-1, 2]]);                 // neck
  circle([60, 48, 46], -4, 0, 5); circle([96, 80, 76], -4, 0, 5, 1);      // belly
  if (fill > 0.02) {
    const r = 4 * Math.sqrt(fill);
    glowAdd(-4, 0, 14 + 8 * fill, [130, 60, 18], 0.8 * fill + 0.2);
    circle(PAL.EMBER, -4, 0, r); circle([255, 220, 150], -5, -1, r * 0.4);
  }
  rect([120, 90, 60], 5.5, -2.5, 2, 5);                                     // cork
  G.restore();
}

// ---------------------------------------------------------------- the animator
const AN_REST_ARM = 62 * an_D;
/** Per-player animation state, stepped with the simulation. */
class PlayerAnim {
  constructor() {
    this.t = 0; this.phase = 0; this.speedN = 0; this.lean = 0; this.sq = 0; this.sqv = 0;
    this.prevGround = true; this.prevVy = 0; this.prevVx = 0; this.facing = 1; this.turnK = 1; this.air = 0; this.fall = 0; this.apex = 0;
    this.hurt = 0; this.prevHurtT = 0; this.flash = 0; this.hurtDir = 1; this.deadT = 0;
    this.cape = null; this.scarf = null; this.capeN = -1; this.scarfN = -1; this.rectX = 0; this.rectY = 0;
    this.ghosts = []; this.ghostTick = 0; this.lastAction = null; this.landDust = 0;
    this.skid = 0; this.settle = 0; this.kick = 0; this.land = 0; this.landK = 0; this.jumpT = 9; this.takeY = 0; this.flipT = 9;
    this.key = null; this.swapFrom = null; this.swapT = 9; this.body = null; this.idleKind = 'calm';
    this.arcs = []; this.prevBlade = null; this.swingStart = null; this.puffs = []; this.headLag = 0; this.swingLean = 0;
    this.lanternSwing = 0; this.lanternV = 0;
  }
  /** Spawn a dust puff in world space. */
  puff(x, y, vx, vy, r, life) { if (this.puffs.length < 40) this.puffs.push({ x, y, vx, vy, r, life, max: life }); }
  /** Advance from the player's state. */
  step(p, dt) {
    this.t += dt;
    const sk = p.skull, vx = p.vel.x, vy = p.vel.y, ground = p.onGround;
    const key = p.action ? p.actionSkull : sk.key;
    const feetX = p.rect.centerx, feetY = p.rect.bottom;
    // skull swap: remember the old head, blend the body over the swap
    if (this.key === null) this.key = key;
    if (key !== this.key) { this.swapFrom = this.key; this.key = key; this.swapT = 0; }
    this.swapT += dt;
    const swapDur = an_t('an_swap_time', 0.46);
    if (this.swapFrom && this.swapT < swapDur) {
      const s = easeOut(an_seg(this.swapT, 0.1, swapDur * 0.8));
      this.body = an_blendBody(an_body(this.swapFrom), an_body(key), s);
      if (this.swapT - dt < swapDur * 0.62 && this.swapT >= swapDur * 0.62) this.sqv -= 4.5; // new skull lands
    } else { this.body = an_body(key); this.swapFrom = null; }
    this.idleKind = this.body.idle;
    // [player variety] which swing is playing: 0/1/2 = ground chain hit 1/2/3, 3 = air slash
    this.combo = p.action === 'attack' ? (p.airAtk ? 3 : p.comboStep || 0) : 0;
    this.atkK = p.atkK;
    this.rectX = p.rect.x; this.rectY = p.rect.y;
    // facing flip: a quick squash through zero instead of an instant mirror
    if (p.facing !== this.facing) { this.facing = p.facing; this.turnK = 0; }
    this.turnK = Math.min(1, this.turnK + dt / 0.09);
    // run cycle from real speed
    const spd = Math.max(60, sk.speed), sp = Math.abs(vx) / spd;
    this.speedN = an_damp(this.speedN, ground ? Math.min(1.3, sp) : 0, 14, dt);
    const gait = an_gait(this.speedN, this.body), prevPhase = this.phase;
    if (ground) this.phase += Math.abs(vx) * dt * gait.duty / gait.R * Math.PI;
    // transitions on the ground: run start, skid on reversing, settle on stopping
    const free = !p.action && !p.dead && p.hurtT <= 0;
    if (ground && free) {
      if (Math.abs(vx) > 0.5 * spd && Math.abs(this.prevVx) < 0.2 * spd) this.kick = 1;
      if (vx * this.prevVx < 0 && Math.abs(this.prevVx) > 0.55 * spd) {
        this.skid = an_t('an_skid_time', 0.2); this.sqv -= 3;
        for (let i = 0; i < 6; i++) this.puff(feetX + vuniform(-6, 6), feetY - 2, -Math.sign(vx) * vuniform(40, 120) + this.prevVx * 0.25, vuniform(-50, -10), vuniform(2.5, 4.5), vuniform(0.3, 0.5));
      } else if (Math.abs(vx) < 1 && Math.abs(this.prevVx) > 0.6 * spd) {
        this.settle = an_t('an_settle_time', 0.26); this.settleDir = Math.sign(this.prevVx) * p.facing;
        for (let i = 0; i < 3; i++) this.puff(feetX + p.facing * vuniform(2, 10), feetY - 2, p.facing * vuniform(30, 80), vuniform(-30, -5), vuniform(2, 3.5), vuniform(0.25, 0.4));
      }
    }
    if (!ground || p.action) { this.skid = 0; }
    this.kick = Math.max(0, this.kick - dt / 0.22); this.skid = Math.max(0, this.skid - dt); this.settle = Math.max(0, this.settle - dt);
    // running dust: a small kick at each footfall at speed
    if (this.speedN > 0.7 && Math.floor(prevPhase / Math.PI - 0.5) !== Math.floor(this.phase / Math.PI - 0.5))
      this.puff(feetX - p.facing * 4, feetY - 2, -p.facing * vuniform(20, 60), vuniform(-25, -8), vuniform(1.8, 2.8), 0.3);
    // lean into motion, extra on the first strides, back when braking or hurt
    let leanT = (vx * p.facing) / spd * an_t('an_lean', 0.14) + this.kick * 0.24;
    if (!ground) leanT += clamp01(-vy / 900) * -0.05 + clamp01(vy / 900) * 0.08;
    // hurt: flinch + knockback pose with a short white flash
    if (p.hurtT > this.prevHurtT + 0.05) {
      this.hurt = 0.3; this.flash = 0.08;
      this.hurtDir = vx * p.facing < 0 ? 1 : -1; // 1 = thrown backward
      this.sqv -= 3; this.fling(-p.facing * this.hurtDir * 3, -2);
    }
    this.prevHurtT = p.hurtT;
    this.hurt = Math.max(0, this.hurt - dt); this.flash = Math.max(0, this.flash - dt);
    this.lean = an_damp(this.lean, leanT, 12, dt);
    // air blend (0 ground .. 1 air), fall blend and apex float
    this.air = an_damp(this.air, ground ? 0 : 1, 18, dt);
    this.fall = an_damp(this.fall, vy > 120 ? 1 : 0, 10, dt);
    this.apex = an_damp(this.apex, !ground && Math.abs(vy) < 170 ? 1 : 0, 14, dt);
    // take-off: hold the crouch for a couple of frames with the feet on the ground, then stretch
    this.jumpT += dt;
    if (!ground && this.prevGround && vy < -200) { this.jumpT = 0; this.takeY = this.prevFeetY !== undefined ? this.prevFeetY : feetY; }
    const hold = an_t('an_jump_hold', 2) / 60;
    if (this.jumpT - dt < hold && this.jumpT >= hold && hold > 0) this.sqv += an_t('an_jump_stretch', 6);
    if (hold <= 0 && this.jumpT === 0) this.sqv += an_t('an_jump_stretch', 6);
    for (const ev of p.events || []) if (ev[0] === 'double_jump') { this.flipT = 0; this.sqv += 3; }
    this.flipT += dt;
    // landing: squash + recovery crouch scaled by fall speed, dust
    if (ground && !this.prevGround) {
      const k = clamp01(this.prevVy / 1000);
      this.sqv -= an_t('an_land_squash', 7) * (0.35 + k); this.landDust = 0.3 * (0.4 + k);
      this.landK = k; this.land = (0.08 + an_t('an_land_time', 0.3) * k);
      this.landMax = this.land;
      for (let i = 0; i < 4 + Math.round(6 * k); i++) { const s = i % 2 ? 1 : -1; this.puff(feetX + s * vuniform(2, 8), feetY - 2, s * vuniform(40, 140) * (0.5 + k), vuniform(-40, -10), vuniform(2, 4) * (0.6 + k * 0.6), vuniform(0.3, 0.5)); }
    }
    this.land = Math.max(0, this.land - dt);
    if (p.action !== this.lastAction && p.action) {
      if (p.action === 'attack' || p.action === 'special') this.sqv -= 2.5;
      if (p.action === 'dodge') this.sqv -= 4;
    }
    this.lastAction = p.action;
    const k = an_t('an_spring_k', 300), c = an_t('an_spring_c', 16);
    this.sqv += (-k * this.sq - c * this.sqv) * dt; this.sq += this.sqv * dt;
    this.sq = Math.max(-0.35, Math.min(0.35, this.sq));
    this.landDust = Math.max(0, this.landDust - dt);
    this.prevGround = ground; this.prevVy = vy; this.prevVx = vx; this.prevFeetY = feetY;
    this.deadT = !p.dead ? 0 : p.riseT > 0 ? Math.min(this.deadT + dt, p.riseT * 1.6) : this.deadT + dt; // Second Wind: the fall plays back
    this.crouchK = an_damp(this.crouchK || 0, p.crouching ? 1 : 0, 20, dt);
    // lantern pendulum (driven by body motion)
    this.lanternV += (-40 * this.lanternSwing - 3 * this.lanternV - (vx - (this.lvx || 0)) / Math.max(dt, 1e-3) * 0.0035) * dt;
    this.lvx = vx; this.lanternSwing = Math.max(-0.9, Math.min(0.9, this.lanternSwing + this.lanternV * dt));
    // pose now (for blade history and cape anchor)
    const clip = [p.action, this.combo, p.dead, this.hurt > 0, this.skid > 0, this.jumpT < hold, this.flipT < 0.38, ground].join();
    if (clip !== this.clip) { this.clip = clip; this.from = this.pose; this.fromT = 0; this.fromD = p.action === 'attack' || this.hurt > 0 ? an_t('an_blend_fast', 0.06) : an_t('an_blend_time', 0.14); }
    this.fromT = Math.min(this.fromD, this.fromT + dt);
    const pose = this.pose = an_posed(p.action, p.actionT, p.actionDur, { special: SK(key).special, active: SK(key).active }, this, key);
    this.headLag = an_damp(this.headLag, pose.lean, 9, dt);
    // smears: crisp crescents while the blade sweeps, previous ones fade behind
    const life = an_t('an_smear_life', 0.11);
    for (const a of this.arcs) a.life -= dt;
    // a held ring (chakram) has no blade to trace: its smear follows the ring itself, swung around the shoulder
    const wd = AN_WEAPON[key] || AN_WEAPON.wanderer, ring = wd.kind === 'chakram' && pose.blade !== null ? an_ringArc(pose, wd) : null;
    const sweep = ring ? ring.ang : pose.blade;
    if (ring && !pose.thrust && !pose.strike) this.ringWind = p.action === 'attack' ? sweep : null;
    keepIf(this.arcs, a => a.life > 0);
    if ((p.action === 'attack' || p.action === 'special') && pose.blade !== null && !p.dashing && pose.strike) {
      const len = an_len(SK(key).reach) * wd.len;
      if (ring && this.prevBlade === null && typeof this.ringWind === 'number') this.prevBlade = this.ringWind; // keep the first, fastest frame
      if (pose.thrust) {
        if (ring) pose.tipEst = an_ptA(pose.handF, pose.blade, wd.ring + 12);
        if (this.prevTip && pose.tipEst[0] - this.prevTip[0] > 2.5) {
          if (!this.swingStart) { this.swingStart = this.prevTip.slice(); this.fling(-3, -1); }
          this.arcs.unshift({ thrust: true, p0: this.swingStart.slice(), p1: pose.tipEst.slice(), life, max: life, key, sp: p.action === 'special', heavy: this.combo === 2, c: this.combo });
        } else if (this.swingStart && this.prevTip && pose.tipEst[0] - this.prevTip[0] < 0.5) this.swingStart = null;
        this.prevTip = pose.tipEst.slice();
      } else {
        const d = this.prevBlade === null ? 0 : sweep - this.prevBlade;
        if (Math.abs(d) > 0.07) {
          if (this.swingStart === null) { this.swingStart = this.prevBlade; this.fling(-3.2, -2.2); this.swingLean = 1; }
          let a0 = this.swingStart, a1 = sweep;
          const span = a1 - a0, maxSpan = this.combo === 2 ? 3.6 : 2.7; // the finisher may sweep wider
          if (Math.abs(span) > maxSpan) a0 = a1 - Math.sign(span) * maxSpan;
          this.arcs.unshift({ h: (ring ? pose.shF : pose.handF).slice(), a0, a1, R: ring ? ring.R : len + 5 + (this.combo === 2 ? 6 : 0), life: life * (this.combo === 2 ? 1.5 : 1), max: life * (this.combo === 2 ? 1.5 : 1), key, sp: p.action === 'special', heavy: this.combo === 2, c: this.combo });
        } else if (this.swingStart !== null && Math.abs(d) < 0.02) this.swingStart = null;
        this.prevBlade = sweep;
      }
      if (this.arcs.length > 4) this.arcs.length = 4;
    } else { this.prevBlade = null; this.swingStart = null; this.prevTip = null; }
    this.swingLean = Math.max(0, this.swingLean - dt / 0.3);
    // afterimages during dodge / dash / fast specials
    const fast = p.action === 'dodge' || p.dashing || (p.action === 'special' && Math.abs(vx) > 500);
    if (fast && (this.ghostTick = (this.ghostTick + 1) % 2) === 0)
      { const sh = key === 'shade', gl = sh ? 0.3 : 0.22; this.ghosts.push({ x: feetX, y: feetY, f: p.facing, pose, life: gl, max: gl, col: sh ? [127, 178, 255] : sk.color, sx: 1, sy: 1 }); } // Shade: spectral blue, longer trail
    for (const gh of this.ghosts) gh.life -= dt;
    keepIf(this.ghosts, gh => gh.life > 0);
    for (const q of this.puffs) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - 4 * dt; q.vy = q.vy * (1 - 3 * dt) - 10 * dt; q.life -= dt; }
    keepIf(this.puffs, q => q.life > 0);
    // verlet cape + scarf anchored at the neck (world space)
    const sx = p.facing, B = an_body(key);
    const pinY = this.jumpT < hold ? this.takeY - feetY : 0;
    const cr = Math.cos(pose.roll), sr = Math.sin(pose.roll), nx = pose.neck[0], ny = pose.neck[1] + pose.rollPivot; // the cloth follows the neck through a roll
    const neckW = [feetX + (nx * cr - ny * sr) * sx, feetY + pinY - pose.rollPivot + nx * sr + ny * cr];
    if (B.cape !== this.capeN) { this.cape = null; this.capeN = B.cape; }
    if (B.scarf !== this.scarfN) { this.scarf = null; this.scarfN = B.scarf; }
    this.cape = B.cape ? an_chain(this.cape, [neckW[0] - sx * 3, neckW[1] + 2], B.cape, 7, dt, vx, 760) : null;
    this.scarf = B.scarf ? an_chain(this.scarf, [neckW[0] - sx * 4, neckW[1] + 1], B.scarf, 6, dt, vx, 340) : null;
  }
  /** Give the cloth a sudden velocity (dx along facing-relative world x, dy up negative). */
  fling(dx, dy) {
    const f = this.facing;
    for (const ch of [this.cape, this.scarf]) if (ch) ch.forEach((q, i) => { const k = i / ch.length; q.px -= f * dx * k; q.py -= dy * k; });
  }
}
/** Verlet rope: n nodes of segment length seg hanging from anchor, dragged by motion. */
function an_chain(nodes, anchor, n, seg, dt, vx, grav) {
  if (!nodes || nodes.length !== n) { nodes = []; for (let i = 0; i < n; i++) nodes.push({ x: anchor[0], y: anchor[1] + i * seg, px: anchor[0], py: anchor[1] + i * seg }); }
  // a teleport (respawn, room change) would whip the cloth across the screen: reset instead
  if (Math.hypot(nodes[0].x - anchor[0], nodes[0].y - anchor[1]) > 80) return an_chain(null, anchor, n, seg, dt, vx, grav);
  const wind = Math.min(400, Math.abs(vx)) / 400 * an_t('an_flutter', 0.16); // running flutter, travelling down the cloth
  nodes[0].x = anchor[0]; nodes[0].y = anchor[1]; nodes[0].px = anchor[0]; nodes[0].py = anchor[1];
  for (let i = 1; i < n; i++) {
    const q = nodes[i], vxn = (q.x - q.px) * 0.9, vyn = (q.y - q.py) * 0.9;
    q.px = q.x; q.py = q.y;
    q.x += vxn + Math.sin((i + q.y * 0.05)) * 0.02; q.y += vyn + grav * dt * dt + Math.sin(an_now * 13 - i * 1.1) * wind * i;
  }
  for (let it = 0; it < 3; it++) for (let i = 1; i < n; i++) {
    const a = nodes[i - 1], b = nodes[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.001, df = (d - seg) / d;
    if (i === 1) { b.x -= dx * df; b.y -= dy * df; } else { a.x += dx * df * 0.5; a.y += dy * df * 0.5; b.x -= dx * df * 0.5; b.y -= dy * df * 0.5; }
  }
  return nodes;
}
/** Both edges of a cloth strip along a chain, tapering from half-width w0 to w1; the second edge runs back to the start. */
function an_ribbon(c, w0, w1, ox, oy) {
  const n = c.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = c[Math.max(0, i - 1)], b = c[Math.min(n - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, k = lerp(w0, w1, i / Math.max(1, n - 1)) / (Math.hypot(dx, dy) || 1);
    L.push([c[i].x + ox - dy * k, c[i].y + oy + dx * k]); R.unshift([c[i].x + ox + dy * k, c[i].y + oy - dx * k]);
  }
  return [L, R];
}
function an_len(reach) { return Math.max(26, (reach && reach[0] ? reach[0] : 46) * 0.72 + 8); }

// ---------------------------------------------------------------- idle / run personalities
// Each returns arm angles (upper af, forearm afe, back ab, abe), weapon angle w, feet, crouch,
// hip shift, chest rise, extra lean and head tilt — all in local space (facing +x, y down).
function an_idle(kind, t, B) {
  const br = Math.sin(t * B.breathR) * B.breathA;
  const o = { af: 104 * an_D, afe: 50 * an_D, ab: 108 * an_D, abe: 62 * an_D, w: B.rest, feet: [[5.5 * B.stance, 0], [-4.5 * B.stance, 0]], crouch: 0, hipX: 0, chest: br, lean: 0, head: 0, lift: 0 };
  if (kind === 'calm') {
    o.hipX = Math.sin(t * 0.6) * 1.4; o.w += Math.sin(t * 1.3) * 0.05; o.head = Math.sin(t * 0.45) * 0.07;
  } else if (kind === 'heavy') { // planted, wide, greatsword on the shoulder, deep slow heave
    o.crouch = 2 + br * 0.5; o.chest = br * 1.5; o.feet = [[7, 0], [-6, 0]];
    o.af = 80 * an_D; o.afe = -75 * an_D + br * 0.03; o.w = B.rest + br * 0.02; o.ab = 75 * an_D; o.abe = 100 * an_D;
    o.lean = 0.02 * br;
  } else if (kind === 'bounce') { // on the toes, dagger low in reverse grip, never still
    const b = Math.abs(Math.sin(t * 5.2));
    o.crouch = 2.5 - b * 1.6; o.lift = b * 1.2; o.feet = [[5, -b * 1.5], [-4, -0.5 - (1 - b) * 1.2]];
    o.af = 95 * an_D; o.afe = 150 * an_D; o.w = B.rest + Math.sin(t * 2.6) * 0.06; o.ab = 50 * an_D; o.abe = 20 * an_D;
    o.lean = 0.06; o.head = Math.sin(t * 1.7) * 0.06;
  } else if (kind === 'lantern') { // lantern raised forward, slowly scanning the dark
    const sc = Math.sin(t * 0.9);
    o.af = -15 * an_D + sc * 0.08; o.afe = -25 * an_D + sc * 0.1; o.w = B.rest + sc * 0.12; o.head = -0.04 + sc * 0.06;
    o.ab = 80 * an_D; o.abe = 120 * an_D; o.feet = [[5, 0], [-3, 0]];
  } else if (kind === 'fencer') { // en garde: front foot forward, rapier level, back hand raised
    const b = Math.sin(t * 4.2);
    o.crouch = 3.2 + b * 0.8; o.feet = [[10, 0], [-9, 0]]; o.lean = -0.03;
    o.af = -6 * an_D; o.afe = -4 * an_D; o.w = -0.1 + Math.sin(t * 3.1) * 0.05;
    o.ab = -125 * an_D; o.abe = -55 * an_D;
  } else if (kind === 'dig') { // hunched, leaning on the shovel, the odd tired nod
    const nod = Math.max(0, Math.sin(t * 0.55)) ** 8;
    o.af = 35 * an_D; o.afe = 40 * an_D; o.w = B.rest; o.ab = 55 * an_D; o.abe = 15 * an_D;
    o.chest = br * 1.2; o.head = nod * 0.25; o.crouch = 1.5; o.feet = [[5, 0], [-5, 0]];
  } else if (kind === 'regal') { // upright, chin high, blade raised before the face
    o.af = 62 * an_D; o.afe = 10 * an_D; o.w = B.rest + br * 0.01; o.ab = 60 * an_D; o.abe = 5 * an_D;
    o.feet = [[2.5, 0], [-2.5, 0]]; o.chest = br * 0.7;
  }
  // every stance breathes: the knees give as the chest empties, the arms and the head follow a beat later
  const late = Math.sin(t * B.breathR - 0.9);
  o.crouch += 0.8 - 0.6 * br; o.af -= late * 0.05; o.afe -= late * 0.07; o.ab += late * 0.06; o.abe += late * 0.09; o.head += late * 0.025;
  return o;
}
function an_runArms(kind, phase, B) {
  const s = Math.sin(phase), sw = 38 * an_D * B.armSwing;
  const o = { af: 100 * an_D + s * sw, afe: 48 * an_D + s * sw * 0.8, ab: 104 * an_D - s * sw * 1.2, abe: 34 * an_D - s * sw, w: 0.42 + s * 0.12 };
  if (kind === 'heavy') { o.af = 80 * an_D; o.afe = -75 * an_D; o.w = B.rest + s * 0.05; }
  else if (kind === 'bounce') { o.af = 150 * an_D; o.afe = 165 * an_D; o.ab = 155 * an_D + s * 0.2; o.abe = 170 * an_D + s * 0.2; o.w = 2.95; }
  else if (kind === 'lantern') { o.af = -5 * an_D; o.afe = -15 * an_D; o.w = B.rest + s * 0.06; }
  else if (kind === 'fencer') { o.af = 20 * an_D + s * 0.1; o.afe = 0; o.w = 0.15; }
  else if (kind === 'dig') { o.af = 75 * an_D; o.afe = -70 * an_D; o.w = -2.35 + s * 0.06; o.ab = 70 * an_D + s * 0.4; }
  else if (kind === 'regal') { o.w = 0.55 + s * 0.05; }
  return o;
}

// ---------------------------------------------------------------- posing (local space: feet at 0,0, facing +x, up is -y)
/** Build the pose for an action at a time. A may be null (stateless: echo, figures). */
function an_pose(action, actionT, actionDur, sk, A, key) {
  key = key || (A && A.key) || 'wanderer';
  const B = A && A.body ? A.body : an_body(key);
  const kind = A ? A.idleKind : B.idle;
  const p = actionDur > 0 ? clamp01(actionT / actionDur) : 0;
  const t = A ? A.t : actionT;
  const speedN = A ? A.speedN : 0, phase = A ? A.phase : 0, air = A ? A.air : 0, fall = A ? A.fall : 0, apex = A ? A.apex * (1 - fall) : 0;
  const run = Math.min(1, speedN);
  let lean = (A ? A.lean : 0) + B.hunch, roll = 0, rollPivot = 14, crouch = 0, hipX = 0, head = B.headTilt, thrust = false;
  let handTarget = null, flask = null, strike = false;
  // idle personality blended with the run
  const I = an_idle(kind, t, B), Rn = an_runArms(kind, phase, B);
  const still = (1 - run) * (1 - air);
  let af = lerp(I.af, Rn.af, run), afe = lerp(I.afe, Rn.afe, run), ab = lerp(I.ab, Rn.ab, run), abe = lerp(I.abe, Rn.abe, run);
  let wAng = lerp(I.w, Rn.w, run);
  crouch += I.crouch * still; hipX += I.hipX * still; lean += I.lean * still; head += I.head * still;
  const chest = I.chest * still;
  const bob = (Math.cos(2 * phase - 0.9) * 0.6 - 0.2) * B.bob * run;
  let twist = -Math.sin(phase) * 2.2 * run * (1 - air);
  let hipY = -B.hip + bob - I.lift * still;
  // legs: foot targets
  const legs = [], footA = [], gait = an_gait(speedN, B);
  for (let i = 0; i < 2; i++) {
    const [sx, up, pitch] = an_step(phase + i * Math.PI, gait.duty), go = Math.min(1, speedN * 4);
    let fx = lerp(I.feet[i][0], sx * gait.R + 1, go), fy = lerp(I.feet[i][1], -up * (4 + 8 * run), go);
    footA.push(lerp(pitch * go, i ? 0.9 : 0.5 - fall * 0.5, air));
    // air: tuck when rising, float at the apex, reach when falling
    fx = lerp(fx, i ? -5 + fall * 2 - apex * 2 : 6 - fall * 1 + apex * 2, air);
    fy = lerp(fy, i ? -9 + fall * 6 - apex * 2 : -5 + fall * 4 - apex * 3, air);
    legs.push([fx, fy]);
  }
  if (air > 0.01) {
    // arms: up and back on the rise, out at the apex, raised for balance when falling
    const up = (1 - fall) * (1 - apex);
    af = lerp(af, lerp(lerp(AN_REST_ARM - 0.5, 20 * an_D, apex), -30 * an_D, fall), air * (kind === 'heavy' ? 0.3 : 0.8));
    ab = lerp(ab, lerp(lerp(110 * an_D, 160 * an_D, apex), -140 * an_D, fall), air);
    abe = lerp(abe, ab + 0.4, air); afe = lerp(afe, af + 0.5 * up, air * (kind === 'heavy' || kind === 'lantern' ? 0.3 : 0.8));
    if (kind !== 'heavy' && kind !== 'lantern' && kind !== 'regal') wAng = lerp(wAng, lerp(0.9, 0.2, apex), air * 0.6);
  }
  // ground transitions: run-start lean-in is in A.lean; skid, settle, landing crouch
  if (A) {
    if (A.skid > 0 && !action) {
      const k = A.skid / an_t('an_skid_time', 0.2), e = Math.sin(k * Math.PI * 0.5);
      lean = lerp(lean, -0.34, e); crouch += 5 * e; hipX -= 3 * e;
      legs[0] = an_mix(legs[0], [11, 0], e); legs[1] = an_mix(legs[1], [-3, 0], e);
      af = lerp(af, -40 * an_D, e); afe = lerp(afe, -20 * an_D, e); ab = lerp(ab, 200 * an_D, e); abe = lerp(abe, 210 * an_D, e);
    }
    if (A.settle > 0 && !action) {
      const q = 1 - A.settle / an_t('an_settle_time', 0.26);
      const w = Math.sin(q * Math.PI * 2.2) * (1 - q) * (A.settleDir || 1);
      lean += 0.16 * w; crouch += 2.5 * Math.sin(q * Math.PI); hipX += 2 * w;
    }
    if (A.land > 0) {
      const q = 1 - A.land / Math.max(1e-3, A.landMax || 0.1);
      const depth = (3 + 10 * A.landK) * (q < 0.25 ? an_seg(q, 0, 0.25) : 1 - easeOut(an_seg(q, 0.25, 1)));
      crouch += depth; lean += 0.12 * depth / 13;
      if (!action) { af = lerp(af, 30 * an_D, depth / 13); ab = lerp(ab, 40 * an_D, depth / 13); }
      legs[0][0] += depth * 0.25; legs[1][0] -= depth * 0.2;
    }
    if (A.jumpT < an_t('an_jump_hold', 2) / 60 + 1e-4) { crouch += 6; lean += 0.12; legs[0] = [5, 0]; legs[1] = [-4, 0]; af = 120 * an_D; ab = 140 * an_D; }
    if (A.flipT < 0.38 && air > 0.3 && !action) { // double jump: a tight forward flip
      const q = A.flipT / 0.38;
      roll = lerp(0, an_TAU, easeInOut(q)); rollPivot = 22;
      legs[0] = [5, -12]; legs[1] = [-1, -13]; af = 110 * an_D; ab = 140 * an_D;
    }
  }

  let blade = null;
  if (action === 'attack' || action === 'special') {
    const sp = sk.special, combo = action === 'attack' && A ? A.combo || 0 : 0;
    let act = sk.active || [0.1, 0.25];
    if (action === 'attack' && A && A.atkK) act = [act[0] * A.atkK, act[1] * A.atkK]; // combo timing (game.js startSwing)
    const a0 = act[0] / Math.max(0.01, actionDur), a1 = act[1] / Math.max(0.01, actionDur);
    const SW = AN_SWING[key] || AN_SWING.wanderer;
    if (action === 'special' && sp === 'slam') {
      // leap up, hold overhead, smash down into a deep crouch
      const up = an_seg(p, 0, 0.42), down = an_seg(p, 0.42, 0.62);
      blade = lerp(-100 * an_D, -125 * an_D, Math.sin(up * Math.PI / 2));
      if (down > 0) blade = lerp(-125 * an_D, 82 * an_D, an_easeIn(down) * 0.4 + down * 0.6);
      strike = down > 0 && down < 1;
      crouch = down > 0 ? 11 * (1 - an_seg(p, 0.75, 1)) : -4 * Math.sin(up * Math.PI);
      lean = lerp(-0.2, 0.5, down);
      if (down > 0) { legs[0] = [11, 0]; legs[1] = [-9, 0]; }
    } else if (action === 'special' && sp === 'dash') {
      blade = (6 + Math.sin(p * 30) * 4) * an_D; lean = 0.48; hipX = 2; crouch = 3;
      legs[0] = [-6, -6]; legs[1] = [-13, -3];
    } else if (combo === 2 || (SW.thrust && (action === 'special' || combo === 3))) {
      // fencer lunge: draw the hand back, then extend arm and front leg in one line
      const wide = action === 'special' || combo === 2;
      const ant = an_seg(p, 0, Math.max(0.05, a0)), hit = an_seg(p, a0, Math.max(a0 + 0.05, a1)), rec = an_seg(p, a1, 1);
      let ext;
      if (hit <= 0) ext = -easeOut(ant) * 0.6;
      else if (rec <= 0) ext = lerp(-0.6, 1, easeOut(hit));
      else ext = lerp(1, 0.15, easeInOut(rec));
      const e = Math.max(0, ext);
      twist = ext * 3; footA[1] = 0.6 * e;
      hipX = Math.max(SW.lunge, combo === 2 ? 8 : 0) * e * (wide ? 1.3 : 1); crouch = SW.crouch * (0.5 + 0.6 * e); lean = lerp(-0.08, 0.26, e);
      legs[0] = [lerp(10, 10 + SW.step, e), 0]; legs[1] = [-9 - 2 * e, 0];
      strike = hit > 0 && rec <= 0;
      thrust = true; blade = -0.05 + (wide ? Math.sin(p * 40) * 0.05 : 0);
      if (combo === 3) { blade = 0.8; lean = lerp(0.1, 0.45, e); } // air: stab down-forward
      handTarget = ext; ab = -125 * an_D + e * 0.9; abe = -55 * an_D + e * 1.6;
    } else {
      // anticipation → strike → follow-through with overshoot
      const wide = action === 'special';
      let back = SW.back * an_D * (wide ? 1.15 : 1), thru = SW.thru * an_D + (wide ? 25 * an_D * Math.sign(SW.thru - SW.back) : 0), rest = SW.rest * an_D;
      let cr = SW.crouch;
      if (combo === 1) { // hit 2, backhand: wind low-forward, sweep up and over the other way
        const b = back, th = thru; back = th + 18 * an_D; thru = b * 0.8; rest = thru + 35 * an_D;
      } else if (combo === 3) { // air slash: overhead to straight down-forward
        back = -115 * an_D; thru = 105 * an_D; rest = 78 * an_D; cr = 0;
      }
      const ant = an_seg(p, 0, Math.max(0.05, a0)), hit = an_seg(p, a0, Math.max(a0 + 0.05, a1)), rec = an_seg(p, a1, 1);
      strike = hit > 0 && rec < 0.25;
      if (hit <= 0) { blade = lerp(wAng, back, 1 - (1 - ant) ** 2); lean = B.hunch - 0.18 * ant; crouch = cr * ant; hipX = -1.5 * ant; }
      else if (rec <= 0) { blade = lerp(back, thru, easeOut(hit)); lean = lerp(B.hunch - 0.18, B.hunch + 0.32, easeOut(hit)); hipX = SW.lunge * easeOut(hit); crouch = cr - cr * 0.6 * hit; }
      else { blade = lerp(thru, rest, an_easeOutBack(rec)); lean = lerp(B.hunch + 0.32, B.hunch + 0.04, easeOut(rec)); hipX = SW.lunge * (1 - easeOut(rec)); crouch = cr * 0.4 * (1 - rec); }
      twist = hit > 0 ? lerp(-3, 4, easeOut(hit)) * (1 - rec) : -3 * ant; footA[1] = hit > 0 ? 0.6 * (1 - rec) : 0;
      if (combo === 3) lean += 0.18 * (hit > 0 ? 1 - rec : ant);
      if (wide && hit > 0 && rec <= 0) { legs[0] = [SW.step + 2, 0]; legs[1] = [-9, 0]; }
      else if (hit > 0) { legs[0] = [lerp(SW.step, 6, rec) + hipX, 0]; legs[1] = [-6, 0]; }
      else { legs[0] = [4, 0]; legs[1] = [-5 - 2 * ant, 0]; }
    }
    if (!thrust) { af = blade - 0.15; afe = blade; ab = 100 * an_D + lean; abe = ab + 0.6; }
    if (air > 0.5) { legs[0] = [6, -5]; legs[1] = [-5, -8]; }
  } else if (action === 'dodge') {
    // a ball: back rounded over the knees, chin in, arms around the shins
    roll = easeInOut(p) * an_TAU; hipY = -14; crouch = 0; hipX = -9; rollPivot = 17; lean = 1.05; head = 0.75; footA[0] = footA[1] = 0.5; twist = 0;
    legs[0] = [9, -8]; legs[1] = [5, -7]; af = 95 * an_D; afe = 140 * an_D; ab = 80 * an_D; abe = 130 * an_D; wAng = 2.6;
  } else if (action === 'heal') {
    // lift the flask, tip the head back and drink, lower it; back hand on the hip
    const lift = an_seg(p, 0, 0.3), drink = an_seg(p, 0.3, 0.68), lower = an_seg(p, 0.68, 1);
    const up = easeOut(lift) * (1 - easeInOut(lower));
    crouch = 2 + 2 * Math.sin(p * Math.PI); legs[0] = [6, 0]; legs[1] = [-6, -0];
    head = lerp(head, -0.5, Math.sin(drink * Math.PI) * 0.9 + (drink > 0 && drink < 1 ? 0.1 : 0)); lean = lerp(lean, -0.1, up);
    handTarget = { heal: up, drink };
    flask = { fill: p < 0.55 ? 1 : 1 - an_seg(p, 0.55, 0.7), drink, up };
    ab = 120 * an_D; abe = 20 * an_D;
  }
  // hurt: flinch away from the hit, limbs flung
  if (A && A.hurt > 0 && action !== 'dodge') {
    const q = 1 - A.hurt / 0.3, k = q < 0.15 ? q / 0.15 : 1 - easeOut(an_seg(q, 0.15, 1));
    lean = lerp(lean, -0.55 * A.hurtDir, k); head = lerp(head, -0.55 * A.hurtDir, k); crouch += 2 * k; hipX -= 3 * k * A.hurtDir;
    af = lerp(af, -45 * an_D, k); afe = lerp(afe, -20 * an_D, k); ab = lerp(ab, -110 * an_D, k); abe = lerp(abe, -70 * an_D, k);
    legs[0] = an_mix(legs[0], [6, -5], k * air); legs[1] = an_mix(legs[1], [-7, -2], k);
    if (!action) wAng = lerp(wAng, -0.6, k);
  }
  // death: stagger back, knees buckle, slump forward (the bone pile is drawn separately)
  if (A && A.deadT > 0) {
    const T = an_t('an_death_time', 1.3), d = Math.min(A.deadT, T * 0.38) / T;
    const q1 = an_seg(d, 0, 0.12), q2 = easeInOut(an_seg(d, 0.1, 0.38));
    lean = lerp(lerp(lean, -0.4, q1), 0.75, q2); head = lerp(-0.4 * q1, 0.6, q2);
    crouch = 14 * an_easeIn(q2) + 2 * q1; legs[0] = [7, 0]; legs[1] = [-6, 0];
    af = lerp(-30 * an_D, 100 * an_D, q2); afe = af + 0.3; ab = lerp(-90 * an_D, 110 * an_D, q2); abe = ab + 0.3;
    wAng = lerp(-0.5, 1.3, q2); blade = null; strike = false; roll = 0; thrust = false; handTarget = null; flask = null;
  }
  if (A && A.crouchK > 0.01 && action !== 'dodge' && !(A.deadT > 0)) { // crouch: deep knees, wide feet, torso folded, weapon low
    const k = A.crouchK;
    crouch = lerp(crouch, Math.max(crouch, an_t('an_crouch_drop', 14)), k); lean += an_t('an_crouch_fold', 0.6) * k; head -= 0.3 * k;
    legs[0] = [legs[0][0] + 5 * k, legs[0][1]]; legs[1] = [legs[1][0] + (action ? -1 : 1) * k, legs[1][1]];
    if (!action) { af = lerp(af, 60 * an_D, k * 0.8); afe = lerp(afe, 15 * an_D, k * 0.8); ab = lerp(ab, 120 * an_D, k * 0.7); abe = lerp(abe, 60 * an_D, k * 0.7); wAng = lerp(wAng, key === 'wick' ? -0.5 : 0.12, k * 0.8); } // Wick holds the lantern off the floor
  }
  if (action && action !== 'dodge' && action !== 'attack' && action !== 'special') footA.fill(0);
  const hip = [hipX, hipY + crouch];
  const S = B.spine;
  const spine = [Math.sin(lean) * S, -Math.cos(lean) * S];
  const neck = [hip[0] + spine[0], hip[1] + spine[1] - chest * 0.8];
  const hl = A ? A.headLag * 0.5 + lean * 0.5 : lean; // the head trails the torso a little
  const headDrop = Math.max(0, B.hunch) * 6;
  const headP = action === 'dodge' ? [neck[0] + 4, neck[1] - 1] : [neck[0] + Math.sin(hl) * 8 + 1 + headDrop * 0.6, neck[1] - 8 + headDrop];
  const L1 = 11 * B.leg, L2 = 11.5 * B.leg;
  const feet = legs.map(([x, y], i) => { const q = [x + hipX * 0.5, Math.min(0, y - 2.5 * Math.max(0, Math.sin(footA[i])))]; q.a = footA[i]; return q; }); // a raised heel lifts the ankle
  const knees = feet.map((ft, i) => an_ik([hip[0] + (i ? -2 : 2) * B.hipW, hip[1]], ft, L1, L2, -1));
  if (A && A.crouchK > 0.01) feet.forEach((ft, i) => { if (knees[i][1] > -5) knees[i] = an_ik([hip[0] + (i ? -2 : 2) * B.hipW, hip[1]], ft, L1, L2, 1); }); // deep squat: knees fold up, never into the floor
  const shF = [neck[0] + 2 * B.shW + twist, neck[1] + 3], shB = [neck[0] - 3 * B.shW - twist, neck[1] + 3];
  const UA = 8, FA = 8;
  let elbowF, handF;
  if (thrust && typeof handTarget === 'number') {
    const e = handTarget;
    handF = [shF[0] + lerp(-5, 15, (e + 0.6) / 1.6), shF[1] + lerp(5, 1.5, (e + 0.6) / 1.6)];
    elbowF = an_ik(shF, handF, UA, FA, -1);
  } else if (handTarget && handTarget.heal !== undefined) {
    const rest = an_ptA(an_ptA(shF, AN_REST_ARM, UA), AN_REST_ARM + 0.5, FA);
    const mouth = [headP[0] + 6, headP[1] + 7];
    handF = an_mix(rest, mouth, handTarget.heal); elbowF = an_ik(shF, handF, UA, FA, 1);
  } else {
    elbowF = an_ptA(shF, af, UA); handF = an_ptA(elbowF, afe, FA);
  }
  let elbowB = an_ptA(shB, ab, 7.5), handB = an_ptA(elbowB, abe, 7.5);
  if (action === 'heal') { handB = [hip[0] - 4, hip[1] - 3]; elbowB = an_ik(shB, handB, 7.5, 7.5, -1); }
  if ((kind === 'dig' || kind === 'regal') && !action && !(A && A.deadT > 0)) { // both hands on the shovel / pommel at rest
    const k = (1 - run) * (1 - air);
    const grip = an_ptA(handF, wAng, kind === 'regal' ? -2 : 7);
    handB = an_mix(handB, grip, k); elbowB = an_ik(shB, handB, 7.5, 7.5, 1);
  }
  const blendW = blade !== null ? blade : wAng;
  const tipEst = an_ptA(handF, blendW, an_len(SK(key).reach) * (AN_WEAPON[key] || AN_WEAPON.wanderer).len);
  return { hip, neck, head: headP, headRot: head, feet, knees, shF, shB, elbowF, handF, elbowB, handB, blade, wAng, roll, rollPivot, lean, crouch, heal: action === 'heal', flask, thrust, strike, tipEst, B, kind };
}

const AN_JOINTS = ['hip', 'neck', 'head', 'shF', 'shB', 'elbowF', 'handF', 'elbowB', 'handB'];
/** Pose a plus (b - a) * k, joint by joint; a is changed in place. Weapon and head angles take the short way round. */
function an_mixPose(a, b, k) {
  const pt = (p, q) => { p[0] += (q[0] - p[0]) * k; p[1] += (q[1] - p[1]) * k; };
  const short = (x, y) => Math.atan2(Math.sin(y - x), Math.cos(y - x)), ang = (x, y) => x + short(x, y) * k;
  for (const j of AN_JOINTS) pt(a[j], b[j]);
  for (let i = 0; i < 2; i++) { pt(a.feet[i], b.feet[i]); pt(a.knees[i], b.knees[i]); a.feet[i].a = ang(a.feet[i].a, b.feet[i].a); }
  a.headRot = ang(a.headRot, b.headRot);
  const w0 = a.blade !== null ? a.blade : a.wAng; let d = short(w0, b.blade !== null ? b.blade : b.wAng);
  if (!b.turn) b.turn = Math.sign(d) * (Math.abs(d) > 2 && Math.sin(w0 + d / 2) > 0 ? -1 : 1); // a wide turn goes overhead, not through the floor; chosen once per clip
  if (Math.abs(d) > 1.5 && d * b.turn < 0) d += b.turn * an_TAU;
  const w = w0 + d * k;
  if (a.blade !== null) a.blade = w; else a.wAng = w;
  return a;
}
/** The pose to show: an_pose, melting out of the pose held when the current clip began, so no change of action ever pops. */
function an_posed(action, actionT, actionDur, sk, A, key) {
  const P = an_pose(action, actionT, actionDur, sk, A, key), k = A && A.from ? 1 - A.fromT / A.fromD : 0;
  return k > 0 ? an_mixPose(P, A.from, k * k * (3 - 2 * k)) : P;
}

// ---------------------------------------------------------------- drawing
// Hero heads: the static art is baked once per skull (and per tint) at SPRITE_K, eyes/flames/glints are drawn live.
function an_ell(cx, cy, rx, ry) { return () => { G.beginPath(); G.ellipse(cx, cy, rx, ry, 0, 0, an_TAU); }; }
function an_skullBase(K, o) {
  o = o || {};
  const rx = o.rx || 10, ry = o.ry || 10, cy = o.cy !== undefined ? o.cy : -2;
  if (o.jaw !== false) {
    const jw = o.jawW || 13;
    an_shape(() => { G.beginPath(); G.roundRect(-5, 2, jw, 7.5, 2.5); }, K.bone, K.boneS, undefined, -5 + jw / 2, 5.5);
    for (let x = -1.8; x < jw - 6; x += 3) line(K.boneD, [x, 5.2], [x, 8.6], 1);
  }
  an_shape(an_ell(0, cy, rx, ry), K.bone, K.boneS, undefined, 0, cy);
}
function an_sockets(K, o) {
  o = o || {};
  ellipse(AN_VOID, 4.5 - 3.3, -1.6 - 3.6, 6.6, 7.2);
  ellipse(AN_VOID, -2.8 - 2.8, -1.6 - 3.2, 5.6, 6.4);
  poly(AN_VOID, [[2.2, 3.2], [1, 5.6], [3.6, 5.6]]);
}
const AN_HEAD_ART = {
  wanderer: { // undead knight: silver half-helm with blue-grey band and nasal, short horns, cracked cheek
    eyes: [[5, -1.6, 1.6], [-2.4, -1.6, 1.3]],
    draw(K) {
      an_plate([[-4, -8], [-9, -11], [-11.5, -16.5], [-7.5, -13.5], [-2, -11]], K.bone, K.boneS);
      an_plate([[3, -9], [6.5, -13], [7.8, -18.5], [9, -13], [7, -8.5]], K.bone, K.boneS);
      an_skullBase(K); an_sockets(K);
      lines(K.boneD, false, [[-6.5, -2.5], [-4.6, 0.4], [-5.6, 2.6]], 1);
      an_shape(() => { G.beginPath(); G.ellipse(0, -2, 10.9, 10.9, 0, Math.PI + 0.22, -0.22); G.lineTo(10.3, -3); G.lineTo(-10.3, -3); G.closePath(); }, K.metal, K.metalS, undefined, 0, -8);
      line(K.trim, [-10.2, -4.4], [10.2, -4.4], 1.8);
      an_polyO(K.metal, [[0.4, -4.6], [2.6, -4.6], [2.2, 1.2], [0.8, 1.2]], undefined, 1.6);
      for (const x of [-7, -3.5, 4.5, 8]) circle(K.metalS, x, -4.4, 0.6);
      an_spec(4, -10.5);
    },
  },
  shade: { // spectral rogue: tall pointed hood trailing up-back, half-hooded narrow skull, ghost-blue edge, one glowing eye
    eyes: [[5, -1.6, 1.8, 1], [-2.4, -1.6, 0.9]],
    draw(K) {
      an_plate([[-12, 9], [-13, -3], [-9, -12], [-12.5, -24], [-1.5, -13.5], [6, -12.5], [11, -6], [12, 2], [9, 9]], K.cloth, K.clothS, undefined, true);
      line(K.trim, [11, -6], [12, 2], 1.1, 200); line(K.trim, [12, 2], [9, 8.5], 1.1, 200);
      an_skullBase(K, { rx: 8.6, ry: 9.8, jawW: 11 }); an_sockets(K);
      an_plate([[-9, -12], [-1.5, -13.8], [6.5, -12.4], [10.8, -6.2], [6, -6.6], [1, -8.6], [-6, -7.6], [-9.5, -6]], K.cloth, K.clothS);
      lines(K.trim, false, [[10.6, -6.3], [6, -6.8], [1, -8.8], [-6, -7.8]], 1.1, 220);
    },
  },
  warden: { // heavy executioner: full horned iron helm, visor slit, rust rivets; the jaw shows under the cheek plates
    eyes: [[6.6, -2.2, 1.2], [2, -2.2, 1.1]],
    draw(K) {
      const horn = [214, 200, 170], hornS = [150, 134, 108];
      an_plate([[-7, -4], [-13, -6], [-18, -12.5], [-17.5, -19], [-14.5, -12], [-8, -9.5]], horn, hornS);
      an_plate([[6, -6], [12.5, -9], [16, -15], [14.5, -21], [11, -13], [5, -10]], horn, hornS);
      for (const [x0, y0, x1, y1] of [[-14.5, -9.5, -12.5, -7], [12.5, -11.5, 10.5, -8]]) line(hornS, [x0, y0], [x1, y1], 1);
      an_skullBase(K, { jawW: 15 });
      an_plate([[-11.5, 5], [-11.8, -5], [-8, -11.8], [0.5, -13.8], [8.5, -11.8], [11.8, -5], [11.8, 3.5], [7.5, 6], [-6, 6]], K.metal, K.metalS);
      rect(AN_VOID, -2.5, -3.8, 14.5, 3.4);
      line(K.metalS, [0.5, -13.2], [1.5, -4.5], 1.2);
      for (const [x, y] of [[-8, -6], [-4, -8.5], [7, -8.5], [-9, 1], [9.5, 1.5]]) { circle(AN_OUT, x, y, 1.15); circle(K.trim, x, y, 0.75); }
      for (const x of [3, 5.5, 8]) circle(AN_VOID, x, 2.5, 0.6);
      an_spec(5, -10.5);
    },
  },
  wick: { // pyromancer: three wax candles on a brass band, wax dripping down the dome; flames are live
    eyes: [[5, -1.6, 1.6], [-2.4, -1.6, 1.3]], candles: [[-5.5, -18.2], [0.2, -21], [5.8, -17.4]],
    draw(K) {
      an_skullBase(K); an_sockets(K);
      const wax = [243, 230, 200], waxS = [204, 186, 150];
      for (const [x, y0, y1] of [[-5.5, -10.5, -6], [0.5, -11.5, -8.5], [6.5, -9.5, -4.5], [-8.5, -8, -4]]) an_capsule([x, y0], [x, y1], 1.3, 1.1, wax, 1);
      an_plate([[-9.5, -9], [9.5, -9], [8.6, -12.6], [-8.6, -12.6]], K.metal, K.metalS);
      for (const [x, y] of this.candles) { an_plate([[x - 1.7, -12.4], [x + 1.7, -12.4], [x + 1.6, y + 0.5], [x - 1.6, y + 0.5]], wax, waxS); line(AN_OUT, [x, y + 0.5], [x, y - 1], 0.8); }
      circle(AN_OUT, 0.2, -10.8, 1.7); circle(K.trim, 0.2, -10.8, 1.1);
    },
  },
  hush: { // silent: elongated pale skull with no jaw, closed lids, one vertical gold seam sewing the mouth; grey veil behind
    eyes: [[5, -1.2, 0, 2], [-2.4, -1.2, 0, 2]],
    draw(K) {
      an_plate([[-1, -16.5], [-9, -13.5], [-12.5, -2], [-11.5, 11], [-6, 9], [-7, -4]], K.cloth, K.clothS, 230, true);
      an_shape(an_ell(0, -3.5, 8.6, 12.6), K.bone, K.boneS, undefined, 0, -3.5);
      for (const x of [5, -2.4]) { arc(AN_VOID, x - 3, -4.6, 6, 5, Math.PI * 1.05, Math.PI * 1.95, 1.8); }
      line(K.trim, [2.4, -16], [2.4, 8.5], 1.2);
      for (let y = -12; y <= 7.5; y += 2.4) line(K.trim, [1.2, y], [3.6, y + 0.6], y > 2 ? 1.2 : 0.8);
      circle(AN_OUT, 2.4, -16.2, 1.5); circle(K.trim, 2.4, -16.2, 1);
    },
  },
  gravedigger: { // rugged digger: wide-brim hat with a patched band, brim shadow over the eyes, cracked skull
    eyes: [[5, -1.4, 1.4], [-2.4, -1.4, 1.2]],
    draw(K) {
      an_skullBase(K, { jawW: 14 }); an_sockets(K);
      lines(K.boneD, false, [[6.5, -6.5], [5.2, -3.8], [6.6, -2.2]], 1);
      G.save(); an_ell(0, -2, 10, 10)(); G.clip(); rect([30, 20, 16], -11, -8, 22, 6, 0, 0, 120); G.restore();
      an_plate([[-7, -9.5], [-6.5, -19.5], [6.5, -20], [8, -9.5]], [86, 64, 42], [52, 38, 26]);
      rect(AN_OUT, -7.4, -13, 15.6, 3.6); rect(K.trim, -7, -12.6, 14.8, 2.8);
      rect([150, 120, 80], 2.5, -12.6, 2.4, 2.8);
      an_plate([[-16, -8], [-10, -10.6], [10, -11], [17.5, -8], [12, -6.8], [-11, -6.8]], [96, 72, 46], [58, 42, 28], undefined, true);
    },
  },
  glasscrown: { // crystal crown: steel circlet, three translucent crystal spikes with white facets; a glint sweeps every 2 s
    eyes: [[5, -1.6, 1.6], [-2.4, -1.6, 1.3]], spikes: [[-6.5, -8.5, -9, -19.5], [0, -9.5, 0.6, -26], [6.5, -8.5, 9.4, -20]],
    draw(K) {
      an_skullBase(K, { jawW: 12 }); an_sockets(K);
      for (const [bx, by, tx, ty] of this.spikes) {
        const pts = [[bx - 2.6, by], [tx, ty], [bx + 2.6, by]];
        an_path(pts, false); G.strokeStyle = css(AN_OUT); G.lineWidth = 2; G.lineJoin = 'round'; G.stroke();
        poly([159, 216, 255], pts, 0, 185); poly([84, 146, 212], [[bx, by], [tx, ty], [bx + 2.6, by]], 0, 190);
        line([245, 252, 255], [bx - 0.6, by], [tx, ty + 1.5], 0.9, 220);
      }
      an_plate([[-10, -7.5], [10, -7.5], [9.4, -10.2], [-9.4, -10.2]], K.metal, K.metalS);
      poly(K.trim, [[0.3, -10.6], [1.6, -8.9], [0.3, -7.2], [-1, -8.9]]);
    },
  },
};
const AN_HEADS = new Map();
/** Draw a skull head at a local point with a rotation, optional alpha. tint: the colour the figure is drawn with (materials). */
function an_head(x, y, rot, key, color, a, tint) {
  G.save(); G.translate(x, y); if (rot) G.rotate(rot);
  if (a !== undefined && a < 255) G.globalAlpha *= Math.max(0, a) / 255;
  const H = AN_HEAD_ART[key];
  if (!H) { an_prevSkullIcon(0, 0, key, color, 1, 11); G.restore(); return; }
  const K = an_look(key, tint || (SK(key) && SK(key).color));
  let cv = AN_HEADS.get(K);
  if (!cv) {
    const g = makeLayer(84 * SPRITE_K, 88 * SPRITE_K); g.setTransform(SPRITE_K, 0, 0, SPRITE_K, 42 * SPRITE_K, 54 * SPRITE_K);
    const old = setTarget(g); try { H.draw(K); } finally { setTarget(old); }
    cv = g.canvas; AN_HEADS.set(K, cv); if (AN_HEADS.size > 40) AN_HEADS.clear();
  }
  G.drawImage(cv, -42, -54, 84, 88);
  for (const [ex, ey, er, kind] of H.eyes) {
    if (kind === 2) { line(color, [ex - 1.8, ey], [ex + 1.8, ey + 0.2], 1); continue; }
    circle(color, ex, ey, er);
    if (kind === 1) { glowAdd(ex, ey, 12, scaleCol(color, 0.45), 0.9); circle([235, 245, 255], ex + 0.4, ey - 0.4, er * 0.45); }
  }
  if (H.candles) { // three candle flames, a 3-frame flicker, one shared glow
    glowAdd(0, -20, 20, [120, 60, 18], 0.8);
    H.candles.forEach(([cx, cy], i) => {
      const fl = [2.6, 3.6, 3.0][(Math.floor(an_now * 12) + i) % 3];
      poly([255, 120, 36], [[cx - 1.6, cy + 0.2], [cx, cy - 1.4 - fl], [cx + 1.6, cy + 0.2]]);
      poly([255, 214, 120], [[cx - 0.8, cy + 0.2], [cx, cy - 0.6 - fl * 0.55], [cx + 0.8, cy + 0.2]]);
    });
  }
  if (H.spikes) { // facet glint sweeping across the crown every 2 s
    const q = (an_now % 2) / 0.5;
    if (q < 1) { const s = H.spikes[Math.min(2, Math.floor(q * 3))], u = (q * 3) % 1, gx = lerp(s[0], s[2], 0.35 + 0.5 * u), gy = lerp(s[1], s[3], 0.35 + 0.5 * u);
      poly([255, 255, 245], [[gx, gy - 2.2], [gx + 0.9, gy], [gx, gy + 2.2], [gx - 0.9, gy]], 0, 230 * Math.sin(u * Math.PI)); }
  }
  if (H.live) H.live(K, color); // per-skull live bits (beak click, thread halo); deterministic, an_now only
  G.restore();
}
// ---------------------------------------------------------------- HUD / pedestal icons in the character art
// drawSkullIcon (art.js) still draws the old flat skulls. A hero key drawn in its own colour (HUD slot,
// dimmed slot at x0.7, pause list, pedestal, Ossuary grid, locked grey) now gets the baked character head
// instead; every other call (decor skulls in rooms/meta, map markers) keeps the old drawing untouched.
// Icons are baked once per key|radius|colour at SPRITE_K, so a HUD frame costs one drawImage per slot.
const AN_ICONS = new Map(), AN_ICON_LOCKED = [70, 64, 78];
/** Icon fit box per head [x0, y0, x1, y1] in head space (skull centre 0,-2, radius 10). */
const AN_ICON_BOX = { wanderer: [-12, -19, 11, 10], shade: [-13, -24, 12, 10], warden: [-18, -21, 16, 10], wick: [-11, -25, 10, 10], hush: [-12, -17, 9, 11], gravedigger: [-16, -20, 17, 10], glasscrown: [-11, -26, 11, 10] };
function an_iconHero(key, color) {
  if (!AN_HEAD_ART[key] || !Array.isArray(color) || typeof SK !== 'function' || !SK(key)) return false;
  const c = SK(key).color; if (!c) return false;
  const eq = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  return eq(color, c) || eq(color, scaleCol(c, 0.7)) || eq(color, AN_ICON_LOCKED);
}
/** Baked hero head icon, centred at (x, y), sized like drawSkullIcon's r. */
function an_heroIcon(x, y, key, color, facing, r) {
  r = Math.max(4, Math.trunc(r));
  const ck = key + '|' + r + '|' + color.join(',');
  let c = AN_ICONS.get(ck);
  if (!c) {
    const box = AN_HEAD_ART[key].box || AN_ICON_BOX[key] || [-13, -21, 13, 10], S = Math.ceil(r * 3.1);
    const k = Math.min(r * 2.75 / (box[2] - box[0]), r * 2.75 / (box[3] - box[1]));
    const g = makeLayer(S * SPRITE_K, S * SPRITE_K);
    g.setTransform(SPRITE_K * k, 0, 0, SPRITE_K * k, SPRITE_K * (S / 2 - k * (box[0] + box[2]) / 2), SPRITE_K * (S / 2 - k * (box[1] + box[3]) / 2));
    const canon = SK(key).color, locked = color[0] === AN_ICON_LOCKED[0] && color[1] === AN_ICON_LOCKED[1] && color[2] === AN_ICON_LOCKED[2];
    const old = setTarget(g), now = an_now; an_now = 0.37; // a fixed moment for flames/threads
    try { an_head(0, 0, 0, key, color, undefined, locked ? color : canon); } catch (e) { /* draw nothing */ } finally { an_now = now; setTarget(old); }
    c = g.canvas; c._s = S;
    if (AN_ICONS.size > 80) AN_ICONS.clear();
    AN_ICONS.set(ck, c);
  }
  const S = c._s;
  G.save(); G.translate(Math.trunc(x), Math.trunc(y)); if (facing < 0) G.scale(-1, 1);
  G.drawImage(c, -S / 2, -S / 2, S, S); G.restore();
}
const an_prevSkullIcon = drawSkullIcon;
drawSkullIcon = function (x, y, key, color, facing = 1, r = 12) {
  if (an_iconHero(key, color)) return an_heroIcon(x, y, key, color, facing, r);
  return an_prevSkullIcon(x, y, key, color, facing, r);
};
/** Hero pieces drawn behind the body: tools on the back, back pauldrons, the veil, Shade's cloth tail. */
function an_behind(H, pose, K, B, a, A) {
  const { hip, neck, shB } = pose, trail = A ? -A.lean * 14 - A.speedN * 6 : 0, wv = Math.sin((A ? A.t : an_now) * 5) * 1.4;
  if (H === 'gravedigger') { // a pick slung across the back
    const p0 = [neck[0] - 3, neck[1] - 4], p1 = [hip[0] - 11, hip[1] + 7];
    an_lineO([112, 80, 52], p0, p1, 2.2, a);
    an_polyO([122, 118, 128], [[p0[0] - 6, p0[1] + 3.5], [p0[0] - 1, p0[1] - 2.6], [p0[0] + 6, p0[1] - 2], [p0[0] - 0.5, p0[1] + 0.4]], a, 2);
    circle(AN_OUT, hip[0] - 6, hip[1] + 1, 3.6, 0, a); circle([150, 120, 80], hip[0] - 6, hip[1] + 1, 2.6, 0, a); circle([110, 86, 56], hip[0] - 6, hip[1] + 1, 1.4, 1, a); // rope coil
  } else if (H === 'shade') { // ragged cloth tail streaming from the waist
    an_plate([[hip[0] - 2, hip[1] - 3], [hip[0] - 12 + trail * 0.6, hip[1] + 2 + wv], [hip[0] - 21 + trail, hip[1] + 7 + wv * 1.5], [hip[0] - 15 + trail * 0.8, hip[1] + 8], [hip[0] - 18 + trail * 0.9, hip[1] + 12 + wv], [hip[0] - 6, hip[1] + 6]], K.cloth, K.clothS, a);
    line(K.trim, [hip[0] - 12 + trail * 0.6, hip[1] + 2 + wv], [hip[0] - 21 + trail, hip[1] + 7 + wv * 1.5], 1, a === undefined ? 190 : a * 0.75);
  } else if (H === 'hush') { // grey veil from the shoulders, gold thread at the hem
    const pts = [[neck[0] - 1, neck[1] - 1], [neck[0] - 9, neck[1] + 4], [hip[0] - 11 + trail * 0.5, hip[1] + 9 + wv], [hip[0] - 3 + trail * 0.4, hip[1] + 11], [hip[0] - 1, hip[1] - 2]];
    an_plate(pts, K.cloth, K.clothS, a === undefined ? 225 : a * 0.88, true);
    line(K.trim, [hip[0] - 10 + trail * 0.5, hip[1] + 8.5 + wv], [hip[0] - 3.5 + trail * 0.4, hip[1] + 10.4], 1, a);
  } else if (H === 'warden') an_plate([[shB[0] - 9, shB[1] + 3], [shB[0] - 6, shB[1] - 7], [shB[0] + 5, shB[1] - 7.5], [shB[0] + 8, shB[1] + 2], [shB[0], shB[1] + 7]], K.metalS, scaleCol(K.metalS, 0.7), a);
  else if (H === 'wanderer') an_plate([[shB[0] - 5, shB[1] + 2], [shB[0] - 3, shB[1] - 4.5], [shB[0] + 4.5, shB[1] - 4.5], [shB[0] + 6, shB[1] + 2], [shB[0], shB[1] + 5]], K.metalS, scaleCol(K.metalS, 0.7), a);
  else if (H === 'glasscrown') { const x = shB[0], y = shB[1]; an_polyO([110, 170, 220], [[x - 4, y - 2], [x - 7, y - 11], [x - 1, y - 3]], a, 1.8); }
}
/** Chest dressing over the tunic. */
function an_chest(H, B, pose, K, rc, sw, a) {
  const { hip, neck } = pose, x = rc[0], y = rc[1];
  if (H === 'wanderer' || H === 'warden' || H === 'glasscrown' || (!H && B.armour > 0.5)) {
    const s = sw * 0.9, big = H === 'warden' ? 1.12 : 1;
    an_plate([[x - 6.5 * s * big, y - 6], [x + 7.5 * s * big, y - 6.5], [x + 6.8 * s, y + 4], [x + 1, y + 8.5], [x - 6 * s, y + 5]], K.metal, K.metalS, a);
    if (H === 'wanderer') { line(K.trim, [x - 5.5 * s, y - 4.8], [x + 6.5 * s, y - 5.2], 1.6, a); line(K.metalS, [x + 1.5, y - 4], [x + 1, y + 7], 1, a); an_spec(x + 4, y - 2, a); }
    else if (H === 'warden') { for (const [u, v] of [[-4, -3], [4.5, -3.5], [0.5, 4]]) { circle(AN_OUT, x + u, y + v, 1.3, 0, a); circle(K.trim, x + u, y + v, 0.9, 0, a); } line(K.metalS, [x - 5, y], [x + 6, y - 0.5], 1.2, a); }
    else if (H === 'glasscrown') { line(K.trim, [x + 1.5, y - 5.5], [x + 1, y + 7.5], 1.2, a); poly(K.trim, [[x + 1, y - 2.5], [x + 3, y], [x + 1, y + 2.5], [x - 1, y]], 0, a === undefined ? 230 : a * 0.9); }
    else for (let i = 0; i < 3; i++) line(PAL.IRON_LIGHT, [x - 5 * sw * 0.8, y - 3 + i * 3.4], [x + 5 * sw * 0.8, y - 3 + i * 3.4], 1.4, a);
    return;
  }
  if (H === 'shade') { // wrapped cloth, crossing straps
    line(K.clothS, [x - 5, y - 5], [x + 5, y + 5], 1.4, a); line(K.clothS, [x + 5, y - 5], [x - 3, y + 6], 1.4, a);
    line(K.trim, [neck[0] + 6, neck[1] + 3], [hip[0] + 6, hip[1] + 3], 1, a === undefined ? 170 : a * 0.66);
  } else if (H === 'gravedigger') { // turned-up collar, wide lapels, a patch, a braces strap
    an_plate([[neck[0] - 7, neck[1] + 5], [neck[0] - 8.5, neck[1] - 3.5], [neck[0] - 3, neck[1] - 1.5], [neck[0] + 1, neck[1] + 3]], K.clothS, scaleCol(K.clothS, 0.7), a);
    an_plate([[x - 3, y - 8], [x + 1.5, y - 7.5], [x - 0.5, y + 1], [x - 2.5, y - 2]], K.clothS, scaleCol(K.clothS, 0.7), a);
    an_plate([[x + 1, y - 7], [x + 6.5, y - 6.5], [x + 3, y + 2]], K.clothS, scaleCol(K.clothS, 0.7), a);
    line([60, 44, 30], [x + 0.5, y - 6], [x + 1.6, y + 8], 1.4, a);
    an_polyO(K.trim, [[x - 5, y - 1], [x - 1, y - 1.5], [x - 0.6, y + 3], [x - 4.8, y + 3.4]], a, 1.6);
    line([150, 120, 80], [x - 4.6, y + 0.4], [x - 1, y + 0.1], 0.6, a);
  } else { // bone rib cage (wick, hush, other skulls)
    an_plate([[x - 6, y - 5], [x + 6, y - 5], [x + 5, y + 4], [x, y + 7], [x - 5, y + 4]], K.bone, K.boneS, a, true);
    for (let i = 0; i < 3; i++) line(K.boneD, [x - 4 + i * 0.3, y - 2 + i * 3], [x + 4 - i * 0.6, y - 2 + i * 3], 1.2, a);
    if (H === 'wick') { an_plate([[neck[0] - 8, neck[1] + 5], [neck[0] - 4, neck[1] - 1], [neck[0] + 6, neck[1] - 1], [neck[0] + 9, neck[1] + 5], [neck[0], neck[1] + 7]], K.cloth, K.clothS, a, true); line(K.metal, [neck[0] - 6, neck[1] + 5], [neck[0] + 8, neck[1] + 5], 1.2, a); }
    if (H === 'hush') { arc(AN_OUT, neck[0] - 4, neck[1] + 0.5, 9, 5, Math.PI, an_TAU, 2.6, a); arc(K.trim, neck[0] - 4, neck[1] + 0.5, 9, 5, Math.PI, an_TAU, 1.2, a); }
  }
  if (B.sash > 0.5) an_lineO(K.trim, [neck[0] + 5, neck[1] + 3], [hip[0] - 5, hip[1] + 1], 1.8, a);
}
/** Belts, tassets and hanging ornaments, over the legs and any robe or coat. */
function an_waist(H, B, pose, K, a, t) {
  const { hip } = pose, hw = B.hipW;
  if (H === 'wanderer' || H === 'warden' || H === 'glasscrown') {
    an_plate([[hip[0] + 1, hip[1] + 0.5], [hip[0] + 8 * hw, hip[1] + 0.5], [hip[0] + 7.6 * hw, hip[1] + 6.5], [hip[0] + 2, hip[1] + 7]], K.metal, K.metalS, a);
    if (H === 'warden') an_plate([[hip[0] - 8 * hw, hip[1]], [hip[0], hip[1]], [hip[0] - 1, hip[1] + 8], [hip[0] - 8 * hw, hip[1] + 7]], [52, 44, 46], [34, 28, 30], a);
    const bc = H === 'warden' ? [80, 50, 32] : H === 'glasscrown' ? K.metalS : [60, 44, 36];
    an_lineO(bc, [hip[0] - 7 * hw, hip[1] - 1], [hip[0] + 8 * hw, hip[1] - 1], 2.4, a, 'butt');
    rect(AN_OUT, hip[0] + 2, hip[1] - 3, 4, 4, 0, 0, a); rect(H === 'glasscrown' ? K.trim : K.metal, hip[0] + 2.6, hip[1] - 2.4, 2.8, 2.8, 0, 0, a);
  } else if (!H && B.armour > 0.5) line([210, 170, 140], [hip[0] - 7, hip[1] - 1], [hip[0] + 8, hip[1] - 1], 2.4, a);
  else if (H === 'shade') { an_lineO(K.clothS, [hip[0] - 6, hip[1] - 1], [hip[0] + 7, hip[1] - 1], 2.2, a, 'butt'); line(K.trim, [hip[0] - 6, hip[1] - 1.6], [hip[0] + 7, hip[1] - 1.6], 0.8, a === undefined ? 200 : a * 0.8); }
  else if (H === 'gravedigger') { an_lineO([150, 120, 80], [hip[0] - 7, hip[1] - 1], [hip[0] + 8, hip[1] - 1], 1.8, a, 'butt'); }
  else if (H === 'wick') { // two burning brass charms on the belt
    for (const [ox, oy] of [[-4, 6], [5, 5]]) {
      const x = hip[0] + ox, y = hip[1] + oy;
      line(AN_OUT, [x, hip[1] - 1], [x, y - 2], 1.6, a); line(K.metal, [x, hip[1] - 1], [x, y - 2], 0.8, a);
      an_polyO(K.metal, [[x - 1.6, y - 2], [x + 1.6, y - 2], [x + 1.2, y + 1.6], [x - 1.2, y + 1.6]], a, 1.6);
      const fl = [1.6, 2.4, 2][(Math.floor(t * 12) + (ox > 0 ? 1 : 0)) % 3];
      poly([255, 150, 50], [[x - 1, y - 2], [x, y - 2.6 - fl], [x + 1, y - 2]], 0, a);
    }
  }
}
/** Shins: greaves and sabatons, wraps, work boots. */
function an_shin(H, B, knee, foot, L, K, a, back) {
  const k = back ? 0.78 : 1;
  if (H === 'wanderer' || H === 'warden' || H === 'glasscrown') {
    const r = H === 'warden' ? 3.4 : 2.8, kr = H === 'warden' ? 3.6 : 3.0;
    an_limb(an_mix(knee, foot, 0.3), [foot[0], foot[1] - 1.5], r * L, (r - 0.6) * L, scaleCol(K.metal, k), scaleCol(K.metalS, k), a);
    an_limb(an_toe(foot, -2, -1.5), an_toe(foot, 5.5, -1.2), 2.6 * L, 2.1 * L, scaleCol(K.metalS, k * 1.2), scaleCol(K.metalS, k * 0.75), a);
    if (!back) { circle(AN_OUT, knee[0] + 1, knee[1], kr + 1.1, 0, a); circle(K.metal, knee[0] + 1, knee[1], kr, 0, a); an_spec(knee[0] + 2, knee[1] - 1.2, a); }
  } else if (H === 'shade') an_limb(an_mix(knee, foot, 0.35), an_toe(foot, 1, -1), 2.6 * L, 2.3 * L, scaleCol(K.cloth, k), K.clothS, a);
  else if (H === 'gravedigger') {
    an_limb(an_mix(knee, foot, 0.55), [foot[0], foot[1] - 2], 2.9 * L, 2.8 * L, scaleCol([74, 54, 36], k), [44, 32, 22], a);
    an_limb(an_toe(foot, -2.5, -2), an_toe(foot, 5, -1.5), 2.9 * L, 2.3 * L, scaleCol([74, 54, 36], k), [44, 32, 22], a);
  } else if (!H && B.armour > 0.5) {
    if (!back) { an_capsule(an_toe(foot, -2, -1.5), an_toe(foot, 6, -1.5), 3, 2.4, PAL.IRON, 1, a); circle(PAL.IRON_LIGHT, knee[0] + 1, knee[1], 3.6, 0, a); }
    else an_capsule(an_toe(foot, -2, -1.5), an_toe(foot, 5, -1.5), 2.8, 2.2, scaleCol(PAL.IRON, 0.8), 1, a);
  }
}
/** Shoulder pieces over the front arm. */
function an_pauldron(H, B, shF, K, a) {
  const x = shF[0], y = shF[1];
  if (H === 'warden') { // oversized, layered, a short spike
    an_polyO(K.metal, [[x - 2, y - 7.5], [x + 1.5, y - 13.5], [x + 3, y - 7.8]], a, 2);
    an_plate([[x - 9.5, y + 3], [x - 7, y - 8.5], [x + 6.5, y - 9], [x + 11, y + 2], [x + 1, y + 8]], K.metal, K.metalS, a);
    an_plate([[x - 7.5, y + 4], [x + 9.5, y + 3], [x + 7.5, y + 9], [x - 4.5, y + 9]], K.metalS, scaleCol(K.metalS, 0.7), a);
    for (const [u, v] of [[-5, -5], [0, -6.5], [5, -6]]) { circle(AN_OUT, x + u, y + v, 1.3, 0, a); circle(K.trim, x + u, y + v, 0.85, 0, a); }
    an_spec(x + 3, y - 6.5, a);
  } else if (H === 'wanderer') {
    an_plate([[x - 5, y + 2], [x - 3.5, y - 4.8], [x + 4.5, y - 4.8], [x + 6.5, y + 2.5], [x + 0.5, y + 5]], K.metal, K.metalS, a);
    line(K.trim, [x - 4.5, y + 2.2], [x + 6, y + 2.6], 1.2, a);
  } else if (H === 'glasscrown') {
    an_plate([[x - 4.5, y + 2], [x - 3, y - 4.5], [x + 4.5, y - 4.5], [x + 6, y + 2.5], [x + 0.5, y + 4.5]], K.metal, K.metalS, a);
    for (const pts of [[[x - 3, y - 4], [x - 5.5, y - 11], [x - 0.8, y - 4.5]], [[x, y - 4.5], [x + 1.2, y - 14.5], [x + 3, y - 4.5]], [[x + 3.5, y - 4], [x + 7.5, y - 10], [x + 5.5, y - 3]]]) {
      an_path(pts, false); G.strokeStyle = css(AN_OUT, a); G.lineWidth = 1.8; G.lineJoin = 'round'; G.stroke();
      poly([159, 216, 255], pts, 0, a === undefined ? 190 : a * 0.75); line([245, 252, 255], pts[0], pts[1], 0.8, a === undefined ? 220 : a * 0.86);
    }
  } else if (!H && B.armour > 0.5) {
    an_blob([[x - 7, y + 2], [x - 4, y - 6], [x + 5, y - 6], [x + 8, y + 3], [x, y + 6]], PAL.IRON, 1, a);
    arc(PAL.IRON_LIGHT, x - 6, y - 5, 12, 9, Math.PI * 1.05, Math.PI * 1.95, 1.4, a);
  }
}
/** Skull-specific sleeves / glove colours (v0.6 relic skulls register theirs in anim_v06.js). */
const AN_SLEEVE = {}, AN_HAND = {};
/** Long coats (Gravedigger; Rotbeak registers its own): len = hem below the hip, sway, and dressing. */
const AN_COAT = {
  gravedigger: { len: 12, sway: 1, flare: 1, patch: true, buttons: [150, 120, 80], pocket: false, fray: true },
};
/** A long work coat over the legs: a split back tail that trails the motion and flares on the run, a front panel
 * open at the facing edge, buttons, a pocket flap, a patched and frayed tail. Two tones + outline, nothing per-frame heavy. */
function an_coat(H, B, pose, K, a, t, trail) {
  const S = AN_COAT[H], { hip } = pose, hw = B.hipW, x = hip[0], y = hip[1];
  const hem = y + S.len, tr = Math.max(-16, Math.min(16, trail)) * S.flare;
  const w1 = Math.sin(t * 5.2) * 1.2 * S.sway, w2 = Math.sin(t * 5.2 - 1.1) * 1.8 * S.sway;
  // back tail (the split hangs behind the legs and trails furthest)
  const tail = [[x - 5 * hw, y - 3], [x + 1, y - 2], [x - 1 + tr * 0.35, hem + 0.5], [x - 7 * hw + tr * 0.8 + w2, hem + 2.2], [x - 13 * hw + tr * 1.05 + w2, hem - 1.5]];
  an_plate(tail, K.clothS, scaleCol(K.clothS, 0.72), a);
  if (S.fray) for (const u of [0.35, 0.7]) { const px = lerp(tail[2][0], tail[4][0], u), py = lerp(tail[2][1], tail[4][1], u) + 0.6; poly(AN_OUT, [[px - 1.3, py + 0.4], [px, py - 2], [px + 1.3, py + 0.4]], 0, a); }
  if (S.patch) { const px = x - 7 * hw + tr * 0.6 + w2 * 0.5, py = hem - 6; an_polyO(K.trim, [[px - 2.6, py - 2.4], [px + 2.4, py - 2.8], [px + 2.8, py + 2.2], [px - 2.2, py + 2.6]], a, 1.4); for (const o of [-1.6, 0, 1.6]) line([150, 120, 80], [px + o - 0.5, py - 3], [px + o + 0.5, py - 1.8], 0.6, a); }
  // front panel: open at the facing edge, the hem swings a little less than the tail
  const front = [[x - 6 * hw, y - 3.5], [x + 6.5 * hw, y - 3.5], [x + 9.5 * hw + tr * 0.2 + w1 * 0.4, hem - 3.5], [x + 3 + tr * 0.35 + w1, hem - 0.5], [x - 5 + tr * 0.55 + w1, hem + 0.8], [x - 8.5 * hw + tr * 0.4, y + 5]];
  an_plate(front, K.cloth, K.clothS, a, true);
  const ex0 = [x + 5.4 * hw, y - 2.5], ex1 = [x + 8 * hw + tr * 0.2 + w1 * 0.4, hem - 3.4];
  line(scaleCol(K.clothS, 0.7), ex0, ex1, 1.1, a);                                     // the opening
  line(an_rim, [ex0[0] + 1.1, ex0[1]], [ex1[0] + 1.1, ex1[1]], 0.8, a === undefined ? 150 : a * 0.6); // lit edge
  if (S.sheen) line(lerpCol(K.cloth, an_rim, 0.45), [x - 2, y + 1], [x - 1 + tr * 0.3, hem - 2], 1, a === undefined ? 120 : a * 0.5);
  if (S.buttons) for (const u of [0.18, 0.5]) { const bx = lerp(ex0[0], ex1[0], u) - 1.6, by = lerp(ex0[1], ex1[1], u); circle(AN_OUT, bx, by, 1.25, 0, a); circle(S.buttons, bx, by, 0.75, 0, a); }
  if (S.pocket) { an_polyO(K.clothS, [[x - 1, y + 5], [x + 5, y + 4.6], [x + 4.6, y + 7.2], [x - 0.6, y + 7.5]], a, 1.4); line(K.cloth, [x - 0.4, y + 5.6], [x + 4.4, y + 5.3], 0.6, a); }
  // seam where the tail splits from the panel
  line(scaleCol(K.clothS, 0.6), [x - 4 + tr * 0.4, y + 5], [x - 4 + tr * 0.55 + w1, hem + 0.3], 0.9, a);
}
/** Draw one posed figure in local space. mono: [r,g,b] silhouette colour (afterimages, flash). */
function an_figure(pose, key, skColor, special, reach, A, mono, alpha, opts) {
  opts = opts || {};
  const B = pose.B || an_body(key);
  const a = alpha, L = B.limb;
  const K = mono ? null : an_look(key, skColor), H = !mono && AN_LOOK[key] ? key : null;
  const bone = mono || K.bone, boneS = mono || K.boneS, boneD = mono || K.boneD;
  const { hip, neck, head, feet, knees, shF, shB, elbowF, handF, elbowB, handB } = pose;
  const t = A ? A.t : an_now;
  const sleeve = H === 'wick' || H === 'gravedigger' || !!(H && AN_SLEEVE[H]);
  if (pose.heal && !mono && !opts.noWeapon) an_weapon(key, [shB[0] + 2, shB[1] + 14], -2.0, an_len(reach) * 0.85, a, 0.3);
  if (H) an_behind(H, pose, K, B, a, A);
  // back leg + back arm (darker, behind)
  an_limb([hip[0] - 2 * B.hipW, hip[1]], knees[1], 3.6 * L, 3.0 * L, boneS, boneD, a, mono);
  an_limb(knees[1], feet[1], 3.0 * L, 2.2 * L, boneS, boneD, a, mono);
  an_limb(an_toe(feet[1], -2, -1), an_toe(feet[1], 4 * L, -1), 2.2 * L, 1.8 * L, boneS, boneD, a, mono);
  if (!mono) an_shin(H, B, knees[1], feet[1], L, K, a, true);
  if (sleeve) an_limb(shB, elbowB, 3.3 * L, 2.8 * L, K.clothS, scaleCol(K.clothS, 0.7), a);
  else an_limb(shB, elbowB, 2.8 * L, 2.3 * L, boneS, boneD, a, mono);
  an_limb(elbowB, handB, 2.3 * L, 2.0 * L, boneS, boneD, a, mono);
  if (H === 'shade') { const pts = [[handB[0] - 1, handB[1] + 1], [handB[0] - 2.4, handB[1] + 9], [handB[0] + 1, handB[1] + 2]]; an_polyO([78, 88, 122], pts, a, 1.8); line(K.trim, pts[0], pts[1], 0.9, a); } // reversed off-hand dagger
  else if (B.armour > 0.5 && !H && !mono) ellipse(scaleCol(PAL.IRON_LIGHT, 0.75), shB[0] - 6, shB[1] - 4, 12, 9, 0, a);
  // tunic / cloak body, then the chest dressing
  const sp = [neck[0] - hip[0], neck[1] - hip[1]], sw = B.shW, hw = B.hipW;
  const torso = [[hip[0] - 7 * hw, hip[1] + 4], [hip[0] + 7 * hw, hip[1] + 4], [neck[0] + 7 * sw, neck[1] + 4], [neck[0] + 1, neck[1] - 1], [neck[0] - 7 * sw, neck[1] + 3]];
  const rc = [hip[0] + sp[0] * 0.62, hip[1] + sp[1] * 0.62];
  if (mono) an_blob(torso, mono, null, a);
  else {
    an_plate(torso, K.cloth, K.clothS, a, true);
    if (!(B.armour > 0.5 || H === 'wanderer' || H === 'glasscrown' || H === 'shade' || H === 'gravedigger')) ellipse(boneS, hip[0] - 6, hip[1] - 2, 12, 6, 0, a); // pelvis
    an_chest(H, B, pose, K, rc, sw, a);
  }
  // front leg
  an_limb([hip[0] + 2 * hw, hip[1]], knees[0], 3.8 * L, 3.1 * L, bone, boneS, a, mono);
  an_limb(knees[0], feet[0], 3.1 * L, 2.3 * L, bone, boneS, a, mono);
  an_limb(an_toe(feet[0], -2, -1), an_toe(feet[0], 5 * L, -1), 2.4 * L, 1.9 * L, boneS, boneD, a, mono);
  if (!mono) an_shin(H, B, knees[0], feet[0], L, K, a, false);
  // robe (Wick) / coat (Gravedigger): the hem trails the motion
  const trail = A ? -A.lean * 14 - A.speedN * 5 : 0;
  if (B.robe > 0.5 || B.coat > 0.5) {
    const robe = B.robe > 0.5, robeCol = mono || (H ? K.cloth : robe ? lerpCol(skColor, [40, 22, 20], 0.7) : [92, 72, 54]);
    const hemY = robe ? -4 : hip[1] + 12, len = robe ? 1 : 0.6;
    const wv = Math.sin(t * 6) * 1.2;
    const p2 = [hip[0] + 12 * hw + trail * 0.3 * len, hemY], p4 = [hip[0] - 12 * hw + trail * len + wv, hemY + 1];
    const pts = [[hip[0] - 7 * hw, hip[1] - 4], [hip[0] + 8 * hw, hip[1] - 4], p2, [hip[0] + 4 + trail * 0.6 + wv, hemY + 2], p4];
    if (mono) an_blob(pts, mono, null, a);
    else if (!robe && H && AN_COAT[H]) an_coat(H, B, pose, K, a, t, trail);
    else {
      an_plate(pts, robeCol, H ? K.clothS : scaleCol(robeCol, 0.65), a, true);
      if (robe) {
        line(H && H !== 'wick' ? K.trim : PAL.EMBER, [hip[0] - 6, hip[1] - 2], [hip[0] + 7, hip[1] - 2], 1.6, a);
        if (H === 'wick') { // fire cloth: the hem burns, a 3-frame flicker
          const f3 = Math.floor(t * 12) % 3;
          for (let i = 0; i < 5; i++) {
            const u = (i + 0.5) / 5, x = lerp(p2[0], p4[0], u) - 1, y = lerp(p2[1], p4[1], u) + 1, h = [3.2, 4.4, 2.6][(f3 + i) % 3];
            poly(K.trim, [[x - 2.2, y], [x - 0.3, y - h - 1.2], [x + 2.2, y]], 0, a);
            poly([255, 210, 110], [[x - 1, y], [x - 0.2, y - h * 0.55], [x + 1, y]], 0, a);
          }
          glowAdd(lerp(p2[0], p4[0], 0.5), hemY - 2, 22, [110, 46, 12], 0.7);
        } else line(scaleCol(robeCol, 1.4), [p2[0] - 1, hemY - 1], [p4[0] + 1, hemY], 1.4, a);
      } else {
        if (H === 'gravedigger') { an_polyO(K.trim, [[hip[0] - 8, hip[1] + 4], [hip[0] - 3, hip[1] + 3.5], [hip[0] - 3.4, hip[1] + 8.5], [hip[0] - 8.6, hip[1] + 8.5]], a, 1.6); line([150, 120, 80], [hip[0] - 7.6, hip[1] + 5.5], [hip[0] - 4, hip[1] + 5.2], 0.6, a); }
        rect(AN_OUT, hip[0] + 1.4, hip[1] + 2.4, 6.2, 5.2, 0, 1, a); rect(H ? K.clothS : [120, 96, 70], hip[0] + 2, hip[1] + 3, 5, 4, 0, 1, a);
        if (!H) line([60, 46, 34], [hip[0] - 7, hip[1] - 1], [hip[0] + 8, hip[1] - 1], 2, a);
      }
    }
  }
  if (!mono) an_waist(H, B, pose, K, a, t);
  if (B.mantle > 0.5 && !H) { // fur mantle on the shoulders (non-hero skulls)
    an_blob([[neck[0] - 8, neck[1] + 5], [neck[0] - 4, neck[1] - 1], [neck[0] + 5, neck[1] - 1], [neck[0] + 9, neck[1] + 5], [neck[0], neck[1] + 8]], mono || [236, 240, 248], mono ? null : 1, a);
    if (!mono) for (let i = -1; i <= 1; i++) circle(skColor, neck[0] + i * 4, neck[1] + 4, 1.1, 0, a);
  } else if (B.mantle > 0.5 && H === 'glasscrown') { // short steel gorget with a crystal clasp
    an_plate([[neck[0] - 6, neck[1] + 4], [neck[0] - 3, neck[1] - 0.5], [neck[0] + 5, neck[1] - 0.5], [neck[0] + 7, neck[1] + 4], [neck[0], neck[1] + 6]], K.metal, K.metalS, a);
  }
  // head (the skull is the character)
  if (!opts.noHead) {
    if (mono) circle(mono, head[0], head[1], 9, 0, a);
    else an_head(head[0], head[1], pose.headRot, key, opts.eyeCol || skColor, a, skColor);
  }
  // front arm + weapon
  if (B.armour > 0.5 && !H && !mono) ellipse(PAL.IRON_LIGHT, shF[0] - 7, shF[1] - 5, 14, 10, 0, a);
  if (sleeve) an_limb(shF, elbowF, 3.5 * L, 3.0 * L, K.cloth, K.clothS, a);
  else an_limb(shF, elbowF, 3.0 * L, 2.5 * L, bone, boneS, a, mono);
  an_limb(elbowF, handF, 2.5 * L, 2.2 * L, bone, boneS, a, mono);
  if (H === 'shade') an_limb(an_mix(elbowF, handF, 0.2), an_mix(elbowF, handF, 0.85), 2.7 * L, 2.4 * L, K.cloth, K.clothS, a);
  if (!mono) an_pauldron(H, B, shF, K, a);
  if (!mono && !opts.noWeapon) {
    const len = an_len(reach);
    if (pose.heal) {
      if (pose.flask) an_flask(handF, lerp(-0.5, -1.9, pose.flask.up) + pose.flask.drink * -0.4, pose.flask.fill);
    } else {
      let ang = pose.blade !== null ? pose.blade : pose.wAng;
      const Lw = len * (AN_WEAPON[key] || AN_WEAPON.wanderer).len;
      { const maxS = (2 - handF[1]) / Lw; if (Math.sin(ang) > maxS) { const c = Math.asin(Math.max(-1, Math.min(1, maxS))); ang = Math.cos(ang) >= 0 ? c : Math.PI - c; } }
      pose.tip = an_weapon(key, handF, ang, len, a, A ? A.lanternSwing : 0);
    }
    const metalHand = B.armour > 0.5 || H === 'wanderer' || H === 'glasscrown';
    const hc = metalHand ? K.metal : H === 'gravedigger' ? [74, 54, 36] : H === 'shade' ? K.clothS : (H && AN_HAND[H]) || bone;
    circle(AN_OUT, handF[0], handF[1], (metalHand ? 3.2 : 2.6 * L) + 1.1, 0, a); circle(hc, handF[0], handF[1], metalHand ? 3.2 : 2.6 * L, 0, a);
  } else if (mono) circle(mono, handF[0], handF[1], 2.6, 0, a);
}

/** Where a hand-held ring is on its path around the shoulder: { ang (continuous with the blade angle), R (its outer edge) }. */
function an_ringArc(pose, wd) {
  const c = an_ptA(pose.handF, pose.blade, 6), dx = c[0] - pose.shF[0], dy = c[1] - pose.shF[1];
  let ang = Math.atan2(dy, dx);
  while (ang - pose.blade > Math.PI) ang -= Math.PI * 2;
  while (ang - pose.blade < -Math.PI) ang += Math.PI * 2;
  return { ang, R: Math.hypot(dx, dy) + wd.ring - 6 };
}

/** Crisp smears. Each combo step has its own shape: hit 1 a thin clean crescent, hit 2 (backhand) a streaked crescent with
 * speed lines, hit 3 a wide heavy crescent with a secondary arc in the skull colour, air slash a long narrow blade. */
function an_drawSmears(A) {
  if (!A || !A.arcs.length) return;
  const W = an_t('an_smear_width', 11);
  G.save(); if (A.prevGround) { G.beginPath(); G.rect(-300, -300, 600, 301); G.clip(); } // never below the floor (in the air there is none)
  for (let i = A.arcs.length - 1; i >= 0; i--) {
    const s = A.arcs[i], k = clamp01(s.life / s.max), age = i, c = s.c || 0;
    const cols = AN_SMEAR[s.key] || AN_SMEAR.wanderer;
    const core = s.sp ? lerpCol(cols[0], PAL.EMBER, s.key === 'wanderer' ? 0.7 : 0.25) : cols[0];
    const alpha = 255 * k * (age === 0 ? 0.95 : age === 1 ? 0.55 : 0.3);
    if (alpha < 4) continue;
    if (s.thrust) { // straight piercing streak, sharp at the tip
      const [x0, y0] = s.p0, [x1, y1] = s.p1, w = (s.sp ? 6 : s.heavy ? 9 : c === 1 ? 3.6 : 4.5) * (age === 0 ? 1 : 0.75);
      poly(core, [[x0, y0], [x1 - 4, y1 - w], [x1 + 6, y1], [x1 - 4, y1 + w]], 0, alpha);
      poly(cols[1], [[x0 + (x1 - x0) * 0.35, y1], [x1 - 3, y1 - w * 0.42], [x1 + 6, y1], [x1 - 3, y1 + w * 0.42]], 0, alpha);
      if (s.heavy && age === 0) for (const o of [-1, 1]) line(core, [x0 + (x1 - x0) * 0.45, y1 + o * (w + 2.5)], [x1 - 3, y1 + o * (w + 0.8)], 1.2, alpha * 0.7);
      if (age === 0 && s.sp) glowAdd(x1, y1, 22, scaleCol(core, 0.45), k);
      continue;
    }
    const h = s.h, a0 = s.a0, a1 = s.a1, R = s.R * (age === 0 ? 1 : 1 - 0.05 * age), n = 14;
    const wMul = s.sp ? 1.35 : s.heavy ? 1.7 : c === 1 ? 1.15 : c === 3 ? 0.85 : 1.1;
    const w = W * wMul * (age === 0 ? 1 : 0.8 - 0.15 * age), pw = c === 1 ? 0.45 : c === 3 ? 0.5 : 0.7;
    const outer = [], inner = [], band = [];
    for (let j = 0; j <= n; j++) {
      const u = j / n, ang = lerp(a0, a1, u), th = w * Math.pow(u, pw) * (u > 0.92 ? 1 - (u - 0.92) / 0.16 : 1);
      const cx = Math.cos(ang), cy = Math.sin(ang);
      outer.push([h[0] + cx * R, h[1] + cy * R]); inner.push([h[0] + cx * (R - th), h[1] + cy * (R - th)]); band.push([h[0] + cx * (R - th * 0.36), h[1] + cy * (R - th * 0.36)]);
    }
    poly(core, outer.concat(inner.slice().reverse()), 0, alpha);
    if (age === 0) poly(cols[1], outer.concat(band.reverse()), 0, alpha * 0.85); // crisp bright leading band
    G.beginPath();
    for (let j = Math.floor(n * 0.3); j <= n; j++) { const q = outer[j]; if (j === Math.floor(n * 0.3)) G.moveTo(q[0], q[1]); else G.lineTo(q[0], q[1]); }
    G.strokeStyle = rgba(cols[1], alpha); G.lineWidth = age === 0 ? (s.heavy ? 3 : 1.6) : 1.1; G.lineCap = 'round'; G.stroke();
    if (age === 0 && c === 1) for (const f of [0.6, 0.84]) { // backhand: speed lines through the body
      G.beginPath();
      for (let j = 3; j < n; j++) { const u = j / n, ang = lerp(a0, a1, u), rr = R - w * f * Math.pow(u, pw); const x = h[0] + Math.cos(ang) * rr, y = h[1] + Math.sin(ang) * rr; if (j === 3) G.moveTo(x, y); else G.lineTo(x, y); }
      G.strokeStyle = rgba(cols[1], alpha * 0.6); G.lineWidth = 0.9; G.stroke();
    }
    if (age === 0 && s.heavy) { // finisher: a secondary arc in the skull colour just outside the main one
      const sc = (SK(s.key) && SK(s.key).color) || core;
      G.beginPath();
      for (let j = Math.floor(n * 0.2); j <= n; j++) { const u = j / n, ang = lerp(a0, a1, u - 0.06), rr = R + 2.5 + 3 * u; const x = h[0] + Math.cos(ang) * rr, y = h[1] + Math.sin(ang) * rr; if (j === Math.floor(n * 0.2)) G.moveTo(x, y); else G.lineTo(x, y); }
      G.strokeStyle = rgba(sc, alpha * 0.8); G.lineWidth = 2; G.stroke();
    }
    if (age === 0 && (s.sp || s.heavy || s.key === 'glasscrown' || s.key === 'wick')) glowAdd(outer[n][0], outer[n][1], 26, scaleCol(core, 0.4), k * 0.9);
  }
  G.restore();
}

/** The bone pile: every bone flies from the slumped pose to its rest place on the floor. */
const AN_PILE = [ // [segment, rest p1, rest p2, r1, r2]
  ['thighB', [-15, -2.5], [-5, -5.5], 3.2, 2.7], ['shinB', [-7, -2.5], [-18, -4.5], 2.7, 2.1],
  ['armB', [-11, -7], [-4, -9.5], 2.4, 2.0], ['thighF', [-9, -3], [2, -3.5], 3.4, 2.9],
  ['shinF', [4, -2.6], [15, -2.4], 2.9, 2.2], ['armF', [5, -6.5], [12, -4], 2.6, 2.2], ['foreF', [-2, -8.5], [6, -10], 2.3, 2.0],
];
function an_drawPile(A, pose, key, skColor, reach, q) {
  const segs = { thighB: [pose.hip, pose.knees[1]], shinB: [pose.knees[1], pose.feet[1]], armB: [pose.shB, pose.elbowB], thighF: [pose.hip, pose.knees[0]], shinF: [pose.knees[0], pose.feet[0]], armF: [pose.shF, pose.elbowF], foreF: [pose.elbowF, pose.handF] };
  const edge = [70, 62, 72], B = pose.B || an_body(key);
  // the cloak puddles under the bones
  const cl = lerpCol(skColor, [30, 24, 40], 0.78), cq = easeOut(an_seg(q, 0.05, 0.6));
  an_blob([[-22 * cq - 4, -1], [-10, -4 - 3 * cq], [8, -5 - 2 * cq], [20 * cq + 4, -1], [0, 1]], cl, [20, 16, 26]);
  // weapon falls flat in front
  const wq = an_bounce(an_seg(q, 0, 0.55));
  const len = an_len(reach);
  const wh = an_mix(pose.handF, [9, -3], wq);
  an_weapon(key, wh, lerp(0.35, -0.04, wq), len, undefined, 0.6);
  // ribs + pelvis tumble, then the long bones
  const rq = an_bounce(an_seg(q, 0.05, 0.6)), rc0 = [pose.hip[0] + (pose.neck[0] - pose.hip[0]) * 0.6, pose.hip[1] + (pose.neck[1] - pose.hip[1]) * 0.6];
  const rc = an_mix(rc0, [-3, -6], rq); rc[1] -= Math.sin(an_seg(q, 0.05, 0.6) * Math.PI) * 6;
  G.save(); G.translate(rc[0], rc[1]); G.rotate(lerp(pose.lean, 1.45, rq));
  if (B.armour > 0.5) an_blob([[-7, -6], [7, -6], [6, 5], [0, 8], [-6, 5]], PAL.IRON, [40, 36, 48]);
  else { an_blob([[-6, -5], [6, -5], [5, 4], [0, 7], [-5, 4]], PAL.BONE, edge); for (let i = 0; i < 3; i++) line([90, 80, 88], [-4, -2 + i * 3], [4, -2 + i * 3], 1.2); }
  G.restore();
  ellipse([196, 186, 160], -14, -6, 12, 6);
  AN_PILE.forEach(([name, r1, r2, w1, w2], i) => {
    const s = segs[name], e = an_bounce(an_seg(q, 0.08 + i * 0.035, 0.55 + i * 0.035)), lift = Math.sin(an_seg(q, 0.08 + i * 0.035, 0.55 + i * 0.035) * Math.PI) * 7;
    const p1 = an_mix(s[0], r1, e), p2 = an_mix(s[1], r2, e); p1[1] -= lift; p2[1] -= lift;
    an_capsule(p1, p2, w1 * B.limb, w2 * B.limb, i < 3 ? [168, 158, 136] : PAL.BONE, edge);
  });
  // the skull drops last, rolls a little and settles on top with its light going out
  const sq = an_seg(q, 0.25, 0.85), se = an_bounce(sq);
  const hx = lerp(pose.head[0], 6, se), hy = lerp(pose.head[1], -13, se) - Math.sin(sq * Math.PI) * 5;
  const rot = pose.headRot + (hx - pose.head[0]) / 11 * 1.2 + lerp(0, -0.35, se);
  const eye = lerpCol(skColor, [40, 30, 40], an_seg(q, 0.7, 1));
  an_head(hx, hy, rot, key, eye, undefined, skColor);
}

/** One-colour silhouette of an afterimage, painted once into a recycled layer so overlapping limbs never show through. */
const an_ghostCv = []; let an_ghostN = 0, an_blinkLayer = null;
function an_ghostSprite(gh, key, special, reach) {
  if (gh.cv) return gh.cv;
  const i = an_ghostN++ % 12, L = an_ghostCv[i] || (an_ghostCv[i] = makeLayer(180 * SPRITE_K, 170 * SPRITE_K)), old = setTarget(L), P = gh.pose;
  L.setTransform(SPRITE_K, 0, 0, SPRITE_K, 0, 0); L.clearRect(0, 0, 180, 170);
  L.translate(90, 110 - P.rollPivot); L.scale(gh.f, 1); L.rotate(P.roll); L.translate(0, P.rollPivot);
  try { an_figure(P, key, gh.col, special, reach, null, gh.col, 255); } finally { setTarget(old); }
  return gh.cv = L.canvas;
}
/** Replacement for art.js drawPlayer. A (PlayerAnim) is optional: without it the pose is stateless. */
function an_drawPlayer(r, facing, skullKey, skullColor, action, actionT, actionDur, special, reach, blink, A) {
  const sk = { special, active: (TABLES.skulls[skullKey] || TABLES.skulls.wanderer).active };
  const key = skullKey, f = facing >= 0 ? 1 : -1;
  const feetX = r.centerx;
  const hold = an_t('an_jump_hold', 2) / 60;
  const pin = A && A.jumpT < hold ? Math.max(0, A.takeY - (A.rectY + r.h)) : 0; // take-off crouch stays on the ground
  const feetY = r.bottom + pin;
  const pose = an_posed(action, actionT, actionDur, sk, A, key);
  if (A) an_now = A.t;
  an_rim = typeof run !== 'undefined' && run && run.depth && (run.depth - 1) % 3 === 2 ? AN_RIM_CHOIR : AN_RIM_FIRE;
  const offX = A ? r.x - A.rectX : 0, offY = A ? r.y - A.rectY : 0;
  const T = an_t('an_death_time', 1.3), dying = A && A.deadT > 0, pileQ = dying ? an_seg(A.deadT, T * 0.36, T) : 0;
  // contact shadow fades while airborne
  ellipse(PAL.BLACK, feetX - 13, r.bottom - 3, 26, 6, 0, 90 * (A ? 1 - 0.7 * A.air : 1));
  // dust puffs (world space)
  if (A) for (const q of A.puffs) { const k = q.life / q.max; dustPuff(PAL.MUTED, q.x + offX, q.y + offY, q.r * (3.2 - k * 1.4), k * 0.8); }
  // afterimages (world-space snapshots)
  if (A) for (const gh of A.ghosts) {
    G.save(); G.globalAlpha = 0.5 * gh.life / gh.max; G.drawImage(an_ghostSprite(gh, key, special, reach), gh.x + offX - 90, gh.y + offY - 110, 180, 170); G.restore();
  }
  if (dying && pileQ > 0) { // collapsed: the bone pile replaces the figure
    G.save(); G.translate(feetX, feetY); G.scale(f, 1);
    const slump = an_pose(null, 0, 0, sk, { ...A, deadT: T * 0.38, hurt: 0, arcs: [] }, key);
    an_drawPile(A, slump, key, skullColor, reach, pileQ);
    G.restore();
    if (pileQ > 0.02 && pileQ < 0.4) { const k = 1 - pileQ / 0.4; for (let i = 0; i < 6; i++) { const d = (1 - k) * 26 + i * 3; circle(PAL.MUTED, feetX - d, feetY - 3 - (i % 3), 3 * k + 0.5, 0, 150 * k); circle(PAL.MUTED, feetX + d, feetY - 3 - (i % 3), 3 * k + 0.5, 0, 150 * k); } }
    return;
  }
  // hit blink: the whole figure is painted into one layer first, so it fades as one shape
  const screen = G;
  if (blink) {
    an_blinkLayer = an_blinkLayer || makeLayer(260 * SPRITE_K, 210 * SPRITE_K);
    an_blinkLayer.setTransform(SPRITE_K, 0, 0, SPRITE_K, 0, 0); an_blinkLayer.clearRect(0, 0, 260, 210); an_blinkLayer.translate(130 - feetX, 150 - feetY);
    setTarget(an_blinkLayer);
  }
  try {
  // cape (world space verlet), drawn behind the body
  const B = pose.B, painted = sp_drapes(key, A, offX, offY + pin, [feetX, feetY], f, skullColor);
  if (A && A.cape && !painted) {
    const c = A.cape, n = c.length, cw = B.capeW || 1;
    const [L, R2] = an_ribbon(c, cw * 6.5, cw * 2.7, offX, offY + pin);
    const KC = an_look(key, skullColor), capeCol = B.mantle > 0.5 && !AN_LOOK[key] ? lerpCol(skullColor, [40, 30, 70], 0.7) : KC.cape;
    const M = []; for (let i = 0; i < n; i++) M.push([c[i].x + offX, c[i].y + offY + pin]);
    an_blob(L.concat(R2), capeCol, 1);
    an_blob(M.concat(R2), B.mantle > 0.5 && !AN_LOOK[key] ? scaleCol(capeCol, 0.65) : KC.capeS); // lining: second tone
    if (key === 'wanderer') { // torn crimson hem
      const tl = c[n - 1], x = tl.x + offX, y = tl.y + offY + pin;
      for (const o of [-3.5, 1.5]) an_polyO(capeCol, [[x + o - 2, y - 1], [x + o + 0.5, y + 6], [x + o + 2.2, y - 1]], undefined, 1.8);
    }
    if (B.idle === 'bounce') { // tattered tails
      const tl = c[n - 1], tp = c[n - 2];
      for (const o of [-3, 3]) line(capeCol, [tp.x + offX + o, tp.y + offY + pin], [tl.x + offX + o * 1.6, tl.y + offY + 6 + pin], 2, undefined, 'round');
    }
  }
  G.save();
  // squash/stretch about the feet, quick squash on turning
  const sq = A ? A.sq : 0, turn = A ? 0.4 + 0.6 * easeOut(A.turnK) : 1;
  G.translate(feetX, feetY);
  G.scale(f * (1 - sq * 0.55) * turn, 1 + sq);
  if (pose.roll) { G.translate(0, -pose.rollPivot - 7 * Math.sin(pose.roll / 2) ** 2); G.rotate(pose.roll); G.translate(0, pose.rollPivot); }
  // swap flourish: old head pops off and tumbles away, the new one drops onto the neck
  let swapQ = -1;
  const swapDur = an_t('an_swap_time', 0.46);
  if (A && A.swapFrom && A.swapT < swapDur) swapQ = A.swapT / swapDur;
  const landAt = 0.62;
  an_figure(pose, key, skullColor, special, reach, A, null, undefined, { noHead: swapQ >= 0 && swapQ < landAt });
  if (swapQ >= 0) {
    const h = pose.head;
    const oq = an_seg(swapQ, 0, 0.7);
    if (oq < 1) { // old skull: popped up and back, spinning, fading
      const ox = h[0] - 30 * oq, oy = h[1] - 24 * Math.sin(oq * Math.PI * 0.8) + 14 * oq * oq;
      const old = TABLES.skulls[A.swapFrom] || TABLES.skulls.wanderer;
      an_head(ox, oy, -oq * 4.2, A.swapFrom, old.color, 255 * (1 - an_seg(oq, 0.5, 1)));
    }
    if (swapQ < landAt) { // new skull falling into place
      const nq = an_seg(swapQ, 0.28, landAt);
      if (nq > 0) an_head(h[0] + 3 * (1 - nq), h[1] - 40 * (1 - nq * nq), (1 - nq) * 0.6, key, skullColor, 255 * Math.min(1, nq * 4));
    } else { // a small spark ring when it seats
      const k = 1 - an_seg(swapQ, landAt, 1);
      circle(skullColor, h[0], h[1], 10 + (1 - k) * 12, 2, 200 * k);
    }
  }
  an_drawSmears(A);
  // special flourishes on the blade tip
  if (action === 'special' && special === 'ember' && pose.tip) glowAdd(pose.tip[0], pose.tip[1], 30, [130, 56, 16], 1);
  // hurt flash: a white silhouette over the figure for a few frames
  if (A && A.flash > 0) { G.save(); G.globalAlpha *= 0.85 * A.flash / 0.08; an_figure(pose, key, skullColor, special, reach, null, [255, 255, 255], 255); G.restore(); }
  G.restore();
  // scarf on top (world space)
  if (A && A.scarf && !painted) {
    const [L, R2] = an_ribbon(A.scarf, 2.3, 0.7, offX, offY + pin);
    an_blob(L.concat(R2), an_look(key, skullColor).scarf, 1);
  }
  } finally { if (blink) setTarget(screen); }
  if (blink) { G.save(); G.globalAlpha = 0.45; G.drawImage(an_blinkLayer.canvas, feetX - 130, feetY - 150, 260, 210); G.restore(); }
  // landing dust ring
  if (A && A.landDust > 0) {
    const k = A.landDust / 0.3;
    for (let i = 0; i < 4; i++) { const d = (1 - k) * 18 + i * 5; for (const s of [-d, d]) dustPuff(PAL.MUTED, feetX + s, feetY - 2 - i % 2 * 2, 6 - 2 * k, 0.8 * k); }
  }
  // slam impact ring
  if (action === 'special' && special === 'slam' && actionDur > 0 && actionT / actionDur > 0.6) {
    const q = clamp01((actionT / actionDur - 0.6) / 0.4);
    ellipse(PAL.EMBER, feetX - 30 - q * 150, feetY - 6, 60 + q * 300, 12, 3, 220 * (1 - q));
    glowAdd(feetX + f * 30, feetY - 4, 50 + 40 * q, [110, 50, 16], 1 - q * 0.6);
  }
}
// Take over drawPlayer everywhere (player, echo, figures, hub).
/** The hero at tune.player_scale about the feet. */
drawPlayer = function (r, ...a) {
  const s = an_t('player_scale', 1), x = r.centerx, y = r.bottom;
  G.save(); G.translate(x, y); G.scale(s, s); G.translate(-x, -y);
  const A = a[a.length - 1];
  if (A && (A.crouchK > 0.05 || (a[3] === 'dodge' && A.air < 0.1))) { G.beginPath(); G.rect(x - 400, y - 400, 800, 405); G.clip(); } // coat tails and a rolling blade stay above the floor
  try { an_drawPlayer(r, ...a); } finally { G.restore(); }
};
