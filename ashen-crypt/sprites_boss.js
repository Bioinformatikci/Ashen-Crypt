// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do painted cut-out characters fit the game better than code-drawn ones?
/** One arm, shoulder -> fist: dark upper arm, forearm and fist pieces, the spiked plate on top. */
function sp_kilnArm(sh, fist, side) {
  const f = [fist[0], fist[1] < -100 ? fist[1] + (fist[1] + 100) * 0.7 : fist[1]]; // raised fists clear the tall shoulders
  const dx = f[0] - sh[0], dy = f[1] - sh[1], bend = Math.max(0, 150 - Math.hypot(dx, dy)) * 0.3;
  const el = [lerp(sh[0], f[0], 0.45) + side * bend, lerp(sh[1], f[1], 0.45) + 4], a = Math.atan2(f[1] - el[1], f[0] - el[0]), L = Math.hypot(f[0] - el[0], f[1] - el[1]);
  line(BSA.OUT, sh, el, 34, undefined, 'round'); line(BSA.OUT, el, f, 34, undefined, 'round'); line(BSA.IRON_D, sh, el, 28, undefined, 'round');
  sp_bone('kiln', 'forearm', sh, el, 0.72);
  sp_part('kiln', 'forearm', el[0] - Math.cos(a) * 9, el[1] - Math.sin(a) * 9, a, Math.max(0.8, Math.min(1.5, L / 62)), 0.95);
  sp_part('kiln', 'fist', f[0] - Math.cos(a) * 34, f[1] - Math.sin(a) * 34, a, 0.95);
  const down = Math.atan2(el[1] - sh[1], el[0] - sh[0]) - Math.PI / 2; // the plate follows most of the way
  sp_part('kiln', 'pauldron', sh[0], sh[1], Math.PI / 2 + Math.atan2(Math.sin(down), Math.cos(down)) * 0.75, 1.08);
}
/** The painted Kiln Matron in the local space of bs_drawKiln (x 0 = centre, y 0 = floor, facing +x). */
function sp_kiln(o) {
  const { fb, ff, heat, slamK, wake, p2, T, st, breathe } = o, P = (n, x, y, s = 1, sy = s, a = 0) => sp_part('kiln', n, x, y, a, s, sy);
  // eyes: WHITE = Bellows Breath, ORANGE = Kiln Slam, as on the drawn figure
  const tell = st === 'breath_windup' ? EA.EYE_WHITE : st === 'slam_windup' ? EA.EYE_ORANGE : null;
  const brow = ea2_blend('brow', tell || st === 'rain_windup' ? 3 : 0), hx = 26, hy = -164 - breathe * 0.6, hs = 0.85;
  const draw = () => {
    P('stack2', -14, -166, 1.05); P('stack1', -44, -164, 1.3);
    sp_kilnArm([60, -150], ff, 1);
    P('legF', 48, 0); P('legB', -50, 0);
    P('body', 0, -8, 1.16, 1.02 + breathe * 0.004);
    P('door', 36, -98, 0.8);
    P('head', hx, hy, hs, hs, brow * 0.02);
    sp_kilnArm([-66, -152], fb, -1);
  };
  if (o.fl) sp_with({ c: [255, 241, 214], k: 0.7 }, draw); else draw();
  const pulse = 0.5 + 0.5 * Math.sin(T * (p2 ? 6 : 3)), hot = Math.max(heat, slamK);
  glowAdd(38, -122, 40 + 46 * hot, slamK > 0 ? lerpCol([160, 70, 20], [150, 120, 30], slamK) : [160, 70, 20], (0.25 + 0.75 * hot) * wake);
  glowAdd(-10, -140, 46, [140, 50, 14], (p2 ? 0.6 : 0.2) + 0.2 * pulse);
  for (const [ex, ey] of [[13, -32.3], [28.4, -33.9]]) {
    const x = hx + ex * hs, y = hy + ey * hs;
    if (tell) { glowAlpha(x, y, 13, tell, 110); ellipse(tell, x - 5, y - 2.5, 10, 5); } else if (p2) glowAdd(x, y, 16, [170, 70, 16], 0.5 + 0.3 * pulse);
  }
  if (p2) { glowAdd(-34, -70, 50, [170, 70, 16], 0.4 + 0.4 * pulse); glowAdd(20, -190, 44, [170, 70, 16], 0.4 + 0.3 * pulse); }
}
