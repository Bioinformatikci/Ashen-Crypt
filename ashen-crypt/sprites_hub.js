// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does painted furniture make the hub feel like part of the same crypt?
// Painted hub: gate, gravestone, shrines, banners, cage, skull wall, candle shelf, weapon rack. Drawing only; without the images the old drawing stays.
const SH_TINT = { c: [40, 30, 84], k: 0.08 }, SH_BACK = { c: [34, 26, 72], k: 0.26 }; // things to use stand out, things on the wall sink back
const sh_ready = () => !!(sp_img.hub && SE_IMG.fire);
const sh_part = (name, x, y, ang = 0, tint = SH_TINT) => sp_with(tint, () => sp_part('hub', name, x, y, ang));
/** Soft dark contact shadow under something standing on the floor. */
const sh_foot = (x, y, w) => { ellipse([8, 6, 18], x - w / 2, y - 4, w, 9, 0, 110); };
/** Replaces an old drawing function with a painted one; the old one runs until the images are there. */
const sh_over = (old, draw) => (...a) => sh_ready() ? draw(...a) : old(...a);

meta_drawSealedGate = sh_over(meta_drawSealedGate, (x, fy, time) => {
  x += 14; if (x < -120) return;
  const p = 0.75 + 0.25 * Math.sin(time * 1.7);
  sh_foot(x, fy, 124); sh_part('gate', x, fy + 2);
  glowAdd(x + 1, fy - 75, 34 * p, [96, 30, 12], 0.8); // the seal still burns a little
});
meta_drawTombstone = sh_over(meta_drawTombstone, (x, fy) => {
  sh_foot(x, fy, 86); sh_part('stone', x, fy + 2);
  for (let i = 0; i < 4; i++) { // worn lines of writing
    const w = 34 - (i % 2) * 9, y = fy - 62 + i * 10;
    line([34, 28, 34], [x - w / 2, y], [x + w / 2, y], 1.6, 190); line([150, 140, 150], [x - w / 2, y + 1.4], [x + w / 2, y + 1.4], 0.8, 70);
  }
});
meta_drawShrine = sh_over(meta_drawShrine, (r, sh, tier, time, near, flash) => {
  if (r.right < -60 || r.left > W + 60) return;
  const cx = r.centerx, by = r.bottom, lit = tier > 0, k = tier / sh.max, pulse = 0.75 + 0.25 * Math.sin(time * 2.2 + sh.x);
  const heat = Math.min(1, (lit ? 0.55 + 0.45 * k : 0.2) * pulse + (near ? 0.35 : 0) + flash);
  glowAdd(cx, by - 64, 95, [64, 28, 10], 0.35 + heat * 0.5);
  sh_foot(cx, by, 78); sh_part('shrine', cx, by + 2);
  glowAdd(cx, by - 80, 26, [150, 70, 20], heat * 0.8);
  G.save(); G.translate(cx, by - 80); G.scale(0.82, 0.82); meta_drawRune(sh.key, 0, 0, lerpCol([104, 62, 54], PAL.EMBER, heat)); G.restore();
  for (let i = 0; i < sh.max; i++) { // one diamond per level on the lowest step
    const x = cx - (sh.max - 1) * 7 + i * 14, y = by - 5, on = i < tier, d = [[x, y - 4], [x + 4, y], [x, y + 4], [x - 4, y]];
    poly(on ? PAL.EMBER : [24, 20, 32], d); lines(on ? PAL.GOLD : [96, 84, 116], true, d, 0.8); if (on) glowAdd(x, y, 11, [140, 60, 20], 1);
  }
  if (lit) { se_fire('wide', cx, by - 43, 15 + 11 * k, time, sh.x, 0.62); glowAdd(cx, by - 52, 42, [110, 50, 16], 0.9); artLight(cx, by - 56, 150, _artTheme.warm, 0.5 + 0.3 * k); }
});
meta_drawBanner = sh_over(meta_drawBanner, (x, y, h, time, seed) => { if (x > -60 && x < W + 60) sh_part('banner', x, y, Math.sin(time * 0.8 + seed) * 0.018, SH_BACK); });

/** A painted chain from y0 down to len, hanging at angle a; returns its lower end. */
function sh_chain(x, y0, len, a) {
  const L = 372 / 6.5, dx = -Math.sin(a), dy = Math.cos(a), top = Math.ceil(len / L) * L;
  for (let d = len - L; d > -L; d -= L) sh_part('links', x + dx * d, y0 + dy * d, a, SH_BACK);
  return [x + dx * len, y0 + dy * len];
}
meta_drawChain = sh_over(meta_drawChain, (x, y0, len, time, seed) => {
  if (x < -40 || x > W + 40) return;
  const a = Math.sin(time * 0.7 + seed) * 0.03; sh_part('hook', ...sh_chain(x, y0, len - 60, a), a, SH_BACK);
});
meta_drawCage = sh_over(meta_drawCage, (x, y0, len, time) => {
  if (x < -80 || x > W + 80) return;
  const a = Math.sin(time * 0.9) * 0.045, end = sh_chain(x, y0, len - 14, a); sh_part('cage', ...end, a * 1.5);
});
meta_drawNiche = sh_over(meta_drawNiche, (x, y, time) => { x -= 34; if (x > -60 && x < W + 60) { sh_foot(x, FLOOR_Y, 70); sh_part('niche', x, FLOOR_Y + 2, 0, SH_BACK); } });

meta_drawVotive = sh_over(meta_drawVotive, (x, y, time) => {
  if (x < -90 || x > W + 90) return;
  y -= 10; sh_part('shelf', x, y); glowAdd(x, y + 70, 90, [70, 34, 12], 0.8);
  [[7, 46.5], [6, 71], [5, 96]].forEach(([n, sy], row) => {
    for (let i = 0; i < n; i++) { const seed = 401 + row * 17 + i * 5; meta_drawCandle(x + (i - (n - 1) / 2) * 11, y + sy, hh(seed) > 0.42, time, seed, 0.5); }
  });
});

const SH_WICKS = [[1381, 613], [1300, 717], [1457, 705], [1243, 793]].map(([x, y]) => [(x - 1362) / 7.2, (y - 893) / 7.2]);
meta_drawFloorCandles = sh_over(meta_drawFloorCandles, (cam, fy, time) => {
  for (const wx of [143, 490, 668, 915]) {
    const x = wx - cam; if (x < -60 || x > W + 60) continue;
    sh_part('wax', x, fy + 2); SH_WICKS.forEach(([dx, dy], i) => se_fire('candle', x + dx, fy + dy + 4, 11, time, wx + i * 3));
    glowAdd(x, fy - 28, 52, [84, 42, 16], 0.85); artLight(x, fy - 28, 140, _artTheme.warm, 0.6);
  }
});

/** A carved stone slab, cut from the foot of the skull wall: the two ends keep their shape, the middle stretches. */
function sh_slab(x, y, w, h) {
  if (!sh_ready()) return false;
  const [px, py, pw, ph] = SP_DATA.hub.p.wall, im = sp_img.hub, v = 0.924, sh = ph * 0.073, e = pw * 0.18, ew = Math.min(w / 3, h * 1.9);
  G.save(); G.imageSmoothingQuality = 'high';
  for (const [u, uw, dx, dw] of [[e, Math.min(pw - 2 * e, (w - 2 * ew) * sh / h), x + ew - 0.5, w - 2 * ew + 1], [2, e, x, ew], [pw - e - 2, e, x + w - ew, ew]]) G.drawImage(im, px + u, py + v * ph, uw, sh, dx, y, dw, h);
  G.restore(); rect([10, 6, 22], x + 4, y + 4, w - 8, h - 8, 0, 4, 70); return true;
}
/** Skull wall: every skull of the game in its own niche, lit once kindled. */
function sh_drawOssuary(r, keys, time) {
  if (!sh_ready()) return false;
  const cx = r.centerx, by = r.bottom, at = (x, y) => [cx + (x - 360) / 4.24, by + 2 + (y - 854) / 4.24];
  sh_foot(cx, by, 170); sh_part('wall', cx, by + 2);
  const [tx, ty] = at(360, 222);
  textC('OSSUARY', 'bold 12px ' + SERIF, [26, 20, 38], tx, ty + 1); textC('OSSUARY', 'bold 12px ' + SERIF, [176, 160, 208], tx, ty);
  keys.forEach((k, i) => {
    const [x, y] = at(215 + (i % 3) * 146, 338 + Math.floor(i / 3) * 129.5), s = TABLES.skulls[k], on = metaUnlocked(k);
    if (on) glowAdd(x, y, 24, scaleCol(s.color || PAL.BONE, 0.42), 0.8 + 0.2 * Math.sin(time * 2 + i));
    G.save(); G.beginPath(); G.rect(x - 14.5, y - 14, 29, 26); G.clip(); if (!on) G.globalAlpha = 0.26; drawSkullIcon(x, y, k, on ? (s.color || PAL.BONE) : [70, 64, 78], 1, 9.5); G.restore();
  });
  return true;
}
/** Weapon rack: each unlocked weapon hangs on its hook. */
function sh_drawArmory(r, time) {
  if (!sh_ready()) return false;
  const cx = r.centerx, by = r.bottom, p = 0.5 + 0.5 * Math.sin(time * 2.2);
  sh_foot(cx, by, 122); sh_part('rack', cx, by + 2);
  Object.keys(WEAPONS).slice(0, 4).forEach((id, i) => {
    const x = cx + (1257 + i * 92.5 - 1388) / 4.58, y = by + (205 - 565) / 4.58; if (!v06Unlocked(id)) return;
    glowAdd(x, y, 20, scaleCol(WEAPONS[id].color, 0.5), 0.6 + 0.3 * p); const ic = hv_weaponIcon(id, 22); G.drawImage(ic, x - 11, y - 11, 22, 22);
  });
  glowAdd(cx - 22, by - 50, 22 + 6 * p, [120, 52, 16], 0.5 + 0.3 * p); // warm anvil
  textC('ARMORY OF ASH', 'bold 11px ' + SANS, [176, 160, 208], cx, by - 130);
  return true;
}
