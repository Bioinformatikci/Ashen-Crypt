// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do painted cut-out characters fit the game better than code-drawn ones?
// Painted pieces (assets/sprites, cut by design/v10/cut_sheets.py) hung on the existing skeletons.
// Until an atlas has loaded, or if it is missing, the code-drawn figure is shown instead.
const sp_img = {}, sp_tinted = new Map();
if (!window.PX_ONLY) for (const c in SP_DATA) { const im = new Image(); im.src = 'assets/sprites/' + c + '.webp'; im.decode().then(() => { // decoded before its first frame, so nothing hitches
  sp_img[c] = im; AN_ICONS.clear(); if (c === 'env') { _pfSolids.clear(); _pfSolidBytes = 0; } }, () => {}); }
/** Colour laid over every piece drawn while set: { c: [r,g,b], k: 0..1 }; null = as painted. */
let sp_tint = null;
/** Runs draw() with a colour over the pieces. */
function sp_with(tint, draw) { const old = sp_tint; sp_tint = tint; try { draw(); } finally { sp_tint = old; } }
function sp_atlas(char) {
  const im = sp_img[char]; if (!sp_tint) return im;
  const id = char + sp_tint.c + '|' + sp_tint.k; let cv = sp_tinted.get(id);
  if (!cv) {
    if (sp_tinted.size > 24) sp_tinted.clear();
    const L = makeLayer(im.width, im.height); L.drawImage(im, 0, 0);
    L.globalCompositeOperation = 'source-atop'; L.globalAlpha = sp_tint.k; L.fillStyle = rgb(sp_tint.c); L.fillRect(0, 0, im.width, im.height);
    sp_tinted.set(id, cv = L.canvas);
  }
  return cv;
}
/** One piece with its joint at (x, y), turned so joint -> far end points along ang (radians). sx scales along that axis, sy across it. */
function sp_part(char, name, x, y, ang, sx = 1, sy = sx) {
  const D = SP_DATA[char], [px, py, w, h, ax, ay, bx, by] = D.p[name];
  G.save(); G.translate(x, y); G.rotate(ang); G.scale(sx / D.k, sy / D.k); G.rotate(-Math.atan2(by - ay, bx - ax));
  G.imageSmoothingQuality = 'high'; G.drawImage(sp_atlas(char), px, py, w, h, -ax, -ay, w, h); G.restore();
}
/** A limb piece from p1 to p2: its length follows the joints, its thickness is s. */
function sp_bone(char, name, p1, p2, s = 1) {
  const D = SP_DATA[char], q = D.p[name], L = Math.hypot(q[6] - q[4], q[7] - q[5]) / D.k, dx = p2[0] - p1[0], dy = p2[1] - p1[1];
  sp_part(char, name, p1[0], p1[1], Math.atan2(dy, dx), Math.hypot(dx, dy) / L, s);
}
/** Cloth: the piece bent along a chain of points ([x, y] from joint to far end). s = width scale, flip = -1 mirrors it, len = length scale. */
function sp_cloth(char, name, chain, s = 1, flip = 1, len = 1) {
  // the chain again in shorter steps that may only bend a little each, so the picture never folds over itself
  const pts = [chain[0]], steps = (chain.length - 1) * 2; let dir = null;
  for (let i = 0; i < steps; i++) {
    const a = chain[i >> 1], b = chain[(i >> 1) + 1], want = Math.atan2(b[1] - a[1], b[0] - a[0]), d = dir === null ? 0 : Math.atan2(Math.sin(want - dir), Math.cos(want - dir));
    dir = dir === null ? want : dir + Math.max(-0.26, Math.min(0.26, d));
    pts.push(an_ptA(pts[i], dir, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 * len));
  }
  const D = SP_DATA[char], [px, py, w, h, ax, ay, bx, by] = D.p[name], im = sp_atlas(char), n = pts.length - 1;
  const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, H = Math.max(w, h); // image axis; H = half width that surely covers it
  const over = 0.12, rows = [];
  for (let i = 0; i <= n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d;
    rows.push([pts[i], nx * flip * s / D.k, ny * flip * s / D.k]);
  }
  // a little of the image lies before the joint and past the far end: one extra row each side
  const t0 = -0.35, t1 = 1.25, ext = (r, p, q, k) => [[r[0][0] + (p[0] - q[0]) * k, r[0][1] + (p[1] - q[1]) * k], r[1], r[2]];
  rows.unshift(ext(rows[0], pts[0], pts[1], -t0 * n)); rows.push(ext(rows[n + 1], pts[n], pts[n - 1], (t1 - 1) * n));
  const at = i => i === 0 ? t0 : i === n + 2 ? t1 : (i - 1) / n;
  for (let i = 0; i < n + 2; i++) {
    const A = rows[i], B = rows[i + 1], ta = at(i) * L, tb = at(i + 1) * L;
    for (const m of [-1, 1]) { // each band is two triangles; every one is an affine copy of the image, clipped
      const S = m < 0 ? [[ta, -H], [ta, H], [tb, -H]] : [[tb, H], [tb, -H], [ta, H]], row = t => t === ta ? A : B;
      const P = S.map(([t, v]) => { const r = row(t); return [r[0][0] + r[1] * v, r[0][1] + r[2] * v]; });
      const Q = S.map(([t, v]) => [ax + ux * t - uy * v, ay + uy * t + ux * v]);
      const e1 = [Q[1][0] - Q[0][0], Q[1][1] - Q[0][1]], e2 = [Q[2][0] - Q[0][0], Q[2][1] - Q[0][1]], det = e1[0] * e2[1] - e2[0] * e1[1];
      const f1 = [P[1][0] - P[0][0], P[1][1] - P[0][1]], f2 = [P[2][0] - P[0][0], P[2][1] - P[0][1]];
      const a = (f1[0] * e2[1] - f2[0] * e1[1]) / det, c = (f2[0] * e1[0] - f1[0] * e2[0]) / det, b = (f1[1] * e2[1] - f2[1] * e1[1]) / det, d = (f2[1] * e1[0] - f1[1] * e2[0]) / det;
      const gx = (P[0][0] + P[1][0] + P[2][0]) / 3, gy = (P[0][1] + P[1][1] + P[2][1]) / 3;
      G.save(); G.beginPath();
      P.forEach((p, j) => { const r = Math.hypot(p[0] - gx, p[1] - gy) || 1, x = p[0] + (p[0] - gx) / r * over * 4, y = p[1] + (p[1] - gy) / r * over * 4; if (j) G.lineTo(x, y); else G.moveTo(x, y); }); // grown a hair, so no seams show
      G.clip(); G.transform(a, b, c, d, P[0][0] - a * Q[0][0] - c * Q[0][1], P[0][1] - b * Q[0][0] - d * Q[0][1]);
      G.imageSmoothingQuality = 'high'; G.drawImage(im, px, py, w, h, 0, 0, w, h); G.restore();
    }
  }
}
