// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-11-18
'use strict';
// Bosses beyond the Kiln Matron. Floor 1 keeps the Kiln; floor 2 = The Bellwarden of the Choir;
// the final floor = Mother of Cinders (the Ember Root). Registered via pipe('bossKind') and
// ask('spawnEnemy'); hazards go to g.projectiles; intro title cards and phase effects through
// drawBack / drawFront. Telegraphs: white eye = normal, orange eye = heavy, red floor = area, "!" = grab.

const BS = {
  BRONZE: [132, 98, 56], BRONZE_DARK: [72, 52, 32], BRONZE_LIGHT: [196, 158, 98], VERDIGRIS: [84, 134, 112],
  WOOD: [70, 48, 34], IRON: [70, 66, 76], IRON_LIGHT: [124, 118, 134],
  ROBE: [58, 30, 50], ROBE_DARK: [30, 16, 28], ROBE_EDGE: [104, 60, 82], STOLE: [206, 192, 160], GOLD: [214, 170, 90],
  BONE: [228, 218, 194], BONE_SHADE: [150, 138, 118], SOCKET: [18, 12, 18], SOUND: [255, 236, 196],
  BARK: [62, 40, 34], BARK_DARK: [34, 22, 22], BARK_LIGHT: [98, 66, 52], CHAR: [24, 16, 16],
  EMBER: [255, 140, 60], EMBER_HOT: [255, 214, 130], CORE: [255, 244, 200], MAGMA: [190, 50, 24],
  DANGER: [255, 70, 50], WHITE: [255, 255, 255], EYE_W: [255, 250, 236], EYE_O: [255, 150, 36],
};
const BS_NUMERALS = ['I', 'II', 'III', 'IV'];
const BS_CARDS = {
  kiln: ['THE KILN MATRON', 'She Who Fires the Dead'],
  bellwarden: ['THE BELLWARDEN', 'Keeper of the Last Choir'],
  ember_root: ['MOTHER OF CINDERS', 'Root of the Crypt'],
};
/** Boss voices (text only): intro under the title card, barks once each when `at` first holds
 *  (phase changes, low HP), and a death line as a fading subtitle (storySay, story.js). */
const BS_LINES = {
  kiln: {
    who: 'THE KILN MATRON', intro: 'Lie still, little pot. I will make you last.',
    barks: [[e => e.phase2, 'The lid is off. Come closer, and be fired.'],
      [e => e.hp <= e.max_hp * 0.25, 'Go on, then. It is watching.']],
    death: 'Cold at last. Until it lights me again.', deathDelay: 0.9,
  },
  bellwarden: {
    who: 'THE BELLWARDEN', intro: 'Hush. The choir is singing you down.',
    barks: [[e => e.phase2, 'You cracked the bell. Now hear what it held.'],
      [e => e.hp <= e.max_hp * 0.2, 'Louder... or I will hear it laugh.']],
    death: 'Quiet. How long will it let me have it?', deathDelay: 1.1,
  },
  ember_root: {
    who: 'MOTHER OF CINDERS', intro: 'Little ember. You came home to be eaten.',
    barks: [[e => e.phase >= 2, 'Every head you wore, I have tasted.'],
      [e => e.phase >= 3, 'Sleep. I will sing you everyone I burned.']],
    death: 'Out again. Rest while you can, little bone.', deathDelay: 2.4,
  },
};

// ---------------------------------------------------------------- helpers
/** s a boss waits in its intro: never attacks while its title card is still on screen. */
function bs_introTime() { return Math.max(1.4, tune.bs_card_time - 0.3); }
const BS_FLASH = 0.45;   // s white flash before each Dissonance toll (normal-attack telegraph floor 0.4 s)
const BS_AREA_MIN = 0.7; // s shortest red-floor (area) telegraph, even in a boss's fastest phase
function bs_hit(world, player, dmg, fromX) { if (player.takeHit(Math.trunc(dmg), fromX)) { world.onPlayerHit(); return true; } return false; }
/** Path through pts (no fill/stroke) on G. */
function bs_path(pts) { G.beginPath(); G.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) G.lineTo(pts[i][0], pts[i][1]); G.closePath(); }
/** Smooth open curve through pts (quadratic midpoints). */
function bs_curve(c, pts, lw, a) {
  if (pts.length < 2) return;
  G.strokeStyle = css(c, a); G.lineWidth = Math.max(1, lw); G.lineCap = 'round'; G.lineJoin = 'round';
  G.beginPath(); G.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    G.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const l = pts[pts.length - 1]; G.lineTo(l[0], l[1]); G.stroke();
}
/** Root/tendril: a curve that tapers from w0 to w1 (drawn as segments). */
function bs_taper(c, pts, w0, w1, a) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) line(c, pts[i], pts[i + 1], Math.max(1, w0 + (w1 - w0) * (i / n)), a, 'round');
}
function bs_label(text, x, y) {
  ea_label(text, x, y);
}
/** Eye: socket glow when it carries a telegraph colour. */
function bs_eye(x, y, c, r, glow) {
  if (glow) glowAlpha(x, y, r * 4.5, c, 130);
  circle(c, x, y, Math.max(1, r));
}
/** A limb pose (px or degrees) that melts into the next state's, number by number. */
function bs_pose(ch, v) { return v.map((n, i) => ea2_blend(ch + i, n)); }
/** Push the player horizontally out of a boss body. */
function bs_pushOut(rect, player) {
  if (player.dead || !rect.colliderect(player.rect)) return;
  if (player.rect.centerx < rect.centerx) player.rect.right = rect.left; else player.rect.left = rect.right;
  const w = typeof run !== 'undefined' && run && run.room ? run.room.width : 0;
  if (w) player.rect.x = Math.max(30, Math.min(w - 30 - player.rect.w, player.rect.x)); // never through a wall
  player.pos.x = player.rect.x;
}

// ================================================================ V3 boss art: cached sprites (draw-only)
// Art bible §7. Static bodies are painted once (outline, base, shade, rim, detail) into offscreen
// canvases and blitted each frame; only telegraphs, emissives, limbs and expressions draw live.
// Nothing here calls rng() or writes boss state; cosmetic per-boss memory lives in bs_vis.
const BSA = {
  OUT: [26, 15, 18], IRON: [62, 58, 68], IRON_D: [36, 33, 40], IRON_L: [112, 106, 118], IRON_RIM: [168, 156, 146],
  RUST: [116, 60, 36], RIVET: [176, 164, 150], MAGMA: [255, 106, 26], MAGMA_D: [150, 36, 14], MAGMA_HOT: [255, 214, 120],
  LEATHER: [86, 52, 34], LEATHER_D: [52, 30, 22], TELE: [255, 210, 74],
  BRONZE: [192, 138, 58], BRONZE_D: [110, 74, 30], BRONZE_L: [230, 186, 110], VERD: [86, 146, 120],
  ROBE: [74, 30, 64], ROBE_D: [40, 16, 38], ROBE_L: [124, 60, 98], CRIMSON: [122, 22, 34], CRIMSON_D: [74, 12, 22],
  ERMINE: [222, 214, 198], ERMINE_D: [160, 150, 138], GOLD: [217, 164, 65], GOLD_D: [138, 94, 30], MOON: [159, 196, 255],
  WOOD: [60, 38, 28], WOOD_D: [34, 22, 18], WOOD_L: [104, 70, 50], CHAR: [20, 13, 12],
  BONE: [204, 188, 160], BONE_S: [150, 134, 108], BONE_D: [100, 86, 68],
};
const _bsSpr = new Map();
/** Cached sprite: draw() paints in local coords; box (x0,y0,w,h) is local. k = pixels per unit. */
function bs_spr(key, x0, y0, w, h, draw, k = SPRITE_K) {
  let s = _bsSpr.get(key);
  if (s) return s;
  const L = makeLayer(w * k, h * k), old = setTarget(L);
  L.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); L.lineJoin = 'round';
  try { draw(); } finally { setTarget(old); }
  s = { cv: L.canvas, x0, y0, w, h };
  _bsSpr.set(key, s);
  return s;
}
/** Pre-baked white silhouette of a cached sprite (hit flash, defeat flash). */
function bs_white(key, s) {
  let w = _bsSpr.get(key + '|W');
  if (w) return w;
  const L = makeLayer(s.cv.width, s.cv.height);
  L.drawImage(s.cv, 0, 0); L.globalCompositeOperation = 'source-in'; L.fillStyle = '#fff1d6'; L.fillRect(0, 0, s.cv.width, s.cv.height);
  w = { cv: L.canvas, x0: s.x0, y0: s.y0, w: s.w, h: s.h };
  _bsSpr.set(key + '|W', w);
  return w;
}
/** Blit sprite s with its local origin at (x,y) of the current transform. */
function bs_blit(s, x, y, a) {
  if (a === undefined) { G.drawImage(s.cv, x + s.x0, y + s.y0, s.w, s.h); return; }
  if (a <= 0) return;
  const o = G.globalAlpha; G.globalAlpha = o * Math.min(1, a); G.drawImage(s.cv, x + s.x0, y + s.y0, s.w, s.h); G.globalAlpha = o;
}
/** Outline pass + base fill in one: 2 px warm-black outline (boss weight), then the flat colour. */
function bs_fo(pts, c, ow = 2) {
  if (pts.length < 3) return;
  bs_path(pts); G.lineJoin = 'round'; G.strokeStyle = css(BSA.OUT); G.lineWidth = ow * 2; G.stroke();
  G.fillStyle = css(c); G.fill();
}
function bs_clip(pts, fn) { G.save(); bs_path(pts); G.clip(); fn(); G.restore(); }
/** Right half-profile (bottom -> top centre) mirrored into a closed outline. */
function bs_mirror(half) { return half.concat(half.slice().reverse().map(([x, y]) => [-x, y])); }
/** Tapered ribbon polygon along pts (root, branch, tendril). */
function bs_ribbon(pts, w0, w1) {
  const L = [], Rr = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = (w0 + (w1 - w0) * i / Math.max(1, n - 1)) / 2;
    L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); Rr.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  return L.concat(Rr.reverse());
}
/** A burnt root: outline, base, shaded underside, lit top edge, optional ember seam. Cache-only. */
function bs_root(pts, w0, w1, col, ember) {
  bs_fo(bs_ribbon(pts, w0, w1), col, 1.6);
  poly(BSA.WOOD_D, bs_ribbon(pts.map(([x, y]) => [x + w0 * 0.06, y + w0 * 0.2]), w0 * 0.55, w1 * 0.5), 0, 210);
  bs_curve(BSA.WOOD_L, pts.map(([x, y], i) => [x - 1, y - (w0 + (w1 - w0) * i / pts.length) * 0.32]), Math.max(1, w0 * 0.08), 190);
  if (ember) { bs_curve(BSA.MAGMA_D, pts.slice(0, Math.ceil(pts.length * ember)), Math.max(1.5, w0 * 0.12), 230); bs_curve(BSA.MAGMA, pts.slice(0, Math.ceil(pts.length * ember)), Math.max(1, w0 * 0.05), 240); }
}
/** Sampled wavy path from (x0,y0) to (x1,y1): sag bends it, amp/freq add the twist. */
function bs_wave(x0, y0, x1, y1, n, amp, freq, ph, sag = 0) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    pts.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * freq + ph) * amp * Math.sin(u * Math.PI * 0.9 + 0.2) + sag * 4 * u * (1 - u)]);
  }
  return pts;
}
/** Iron chain along a sagging curve (cache-only: one path per link). */
function bs_chain(x0, y0, x1, y1, sag, hot) {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0 + sag) / 7));
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + sag * 4 * u * (1 - u);
    if (i % 2) { circle(BSA.OUT, x, y, 2.6); circle(hot ? BSA.GOLD_D : BSA.IRON_D, x, y, 1.6); }
    else { circle(BSA.OUT, x, y, 4.4); circle(hot ? BSA.GOLD : BSA.IRON_L, x, y, 3.4, 1.6); }
  }
}
/** Ember flower: five petals around a hot centre (cache-only). */
function bs_flower(x, y, r, seed) {
  G.save(); G.translate(x, y); G.rotate(hh(seed) * 6.28);
  for (let k = 0; k < 5; k++) { G.rotate(Math.PI * 2 / 5); ellipse(BSA.OUT, -r * 0.45 - 0.8, -r * 1.15 - 0.8, r * 0.9 + 1.6, r * 1.2 + 1.6); ellipse(k % 2 ? [214, 60, 24] : BSA.MAGMA, -r * 0.4, -r * 1.1, r * 0.8, r * 1.1); }
  G.restore();
  circle(BSA.MAGMA_HOT, x, y, r * 0.42);
}
/** Per-boss cosmetic memory (phase-change moments). Never read by gameplay. */
const bs_vis = new WeakMap();
function bs_v(b) { let v = bs_vis.get(b); if (!v) { v = { ph: b.phase || (b.phase2 ? 2 : 1), phT: -9 }; bs_vis.set(b, v); } return v; }
/** Seconds since this boss last changed phase (large when it never has). */
function bs_phaseAge(b) {
  const v = bs_v(b), ph = b.phase || (b.phase2 ? 2 : 1);
  if (ph !== v.ph) { v.ph = ph; v.phT = b.anim_t || 0; }
  return (b.anim_t || 0) - v.phT;
}
/** Phase-change burst: a ring and a flare from (x,y), 0.9 s. */
function bs_phaseFx(x, y, age, col, glowC) {
  if (age < 0 || age > 0.9) return;
  const k = age / 0.9;
  glowAdd(x, y, 90 + 180 * k, glowC, 1 - k);
  circle(col, x, y, 30 + 260 * easeOut(k), 4 * (1 - k) + 1, 150 * (1 - k));
  circle(col, x, y, 20 + 170 * easeOut(k), 2, 110 * (1 - k));
}

/** Drawn size vs hitbox (art only). The art is scaled about the boss's floor point; rects, hitboxes,
 *  telegraph geometry (breath cone, slam line, sweep arc, toll rings, heart zone) never scale.
 *  Read through tuneOr so config.js may expose them later without a code change. */
function bs_artK(kind) {
  if (kind === 'kiln') return tuneOr('bs_art_kiln', 1.2);
  if (kind === 'priest') return tuneOr('bs_art_priest', 1.3);
  return tuneOr('bs_art_face', 1.12);
}

// ================================================================ Kiln Matron art (overrides KilnMatron.draw)
// Local sprite coords: x = 0 at rect.centerx, y = 0 on the floor, facing +x (mirrored for -1).
const BS_KDOOR = (r, cx = 30, by = -62) => { const p = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; p.push([cx - Math.cos(a) * r, by - 22 - Math.sin(a) * r * 0.95]); } p.push([cx + r, by]); p.push([cx - r, by]); return p; };
const BS_KCRACK = [[[-30, -170], [-22, -150], [-34, -132], [-26, -112]], [[58, -132], [48, -116], [60, -100]], [[-62, -72], [-48, -62], [-56, -42]]];
const BS_KCRACK2 = [[[10, -176], [2, -158], [14, -142], [4, -126]], [[-78, -104], [-60, -96], [-70, -82], [-52, -72]], [[72, -62], [62, -46], [74, -32]], [[-14, -100], [-4, -112]]];
const BS_KDRIP = [[-26, -112], [60, -100], [-56, -42], [4, -126], [-52, -72], [74, -32], [-40, -100], [44, -142]];
function bs_kilnBody(p2) {
  const I = BSA;
  // chimney stacks at the back
  for (const [x, w, y0] of [[-44, 16, -214], [-24, 10, -200]]) {
    bs_fo([[x - w / 2, -140], [x - w / 2, y0], [x + w / 2, y0], [x + w / 2, -140]], I.IRON_D);
    rect(I.IRON, x - w / 2 + 2, y0, w * 0.35, 70, 0, 0, 200);
    bs_fo([[x - w / 2 - 4, y0 + 4], [x - w / 2 - 4, y0 - 4], [x + w / 2 + 4, y0 - 4], [x + w / 2 + 4, y0 + 4]], I.IRON);
    rect(I.CHAR, x - w / 2 + 2, y0 - 3, w - 4, 3);
  }
  // greaves and sabatons
  for (const s of [-1, 1]) {
    bs_fo([[s * 24, 2], [s * 28, -34], [s * 72, -34], [s * 82, 2]], s < 0 ? I.IRON_D : I.IRON);
    poly(I.IRON_L, [[s * 28, -34], [s * 72, -34], [s * 73, -29], [s * 27, -29]], 0, 210);
    bs_fo([[s * 20, 2], [s * 22, -8], [s * 84, -8], [s * 88, 2]], I.IRON_D, 1.4);
    for (let i = 0; i < 3; i++) { circle(I.OUT, s * (38 + i * 14), -20, 2.2); circle(I.RIVET, s * (38 + i * 14) - 0.4, -20.4, 1.4); }
  }
  // back pauldron (the front one is drawn over the front arm)
  bs_kPauldron(-1);
  // hanging chain off the back shoulder, with a hook
  bs_chain(-86, -104, -92, -34, 6, false);
  line(I.OUT, [-92, -34], [-92, -22], 5); arc(I.IRON_L, -100, -30, 12, 14, Math.PI, Math.PI * 2, 2.4);
  // the armoured furnace dome
  const D = [[74, -24], [86, -50], [90, -84], [85, -118], [72, -146], [50, -166], [26, -177], [0, -180]];
  const dome = bs_mirror(D);
  bs_fo(dome, I.IRON, 2.5);
  bs_clip(dome, () => {
    const B = [-20, -58, -94, -128, -160, -186];
    for (let i = 0; i < B.length - 1; i++) {
      const y0 = B[i], y1 = B[i + 1];
      rect(i % 2 ? I.IRON : scaleCol(I.IRON, 1.1), -100, y1, 200, y0 - y1 + 1);
      rect(I.IRON_L, -100, y1, 200, 3, 0, 0, 220);
      rect(I.IRON_D, -100, y0 - 5, 200, 5, 0, 0, 230);
      for (let x = -96 + (i % 2) * 17; x < 100; x += 34) { line(I.OUT, [x, y1 + 3], [x + 2, y0 - 4], 2, 200); line(I.IRON_L, [x + 2, y1 + 3], [x + 4, y0 - 4], 1, 90); }
      for (let x = -90 + (i % 2) * 8; x < 92; x += 16) { circle(I.OUT, x, y1 + 7, 2.2); circle(I.RIVET, x - 0.4, y1 + 6.6, 1.4); }
    }
    for (let i = 0; i < 10; i++) ellipse(I.RUST, -76 + hh(i * 3) * 140, -172 + hh(i * 7) * 140, 8 + hh(i) * 18, 4 + hh(i + 2) * 8, 0, 110);
    rect(I.IRON_D, -100, -190, 56, 200, 0, 0, 150); rect(I.OUT, -100, -190, 28, 200, 0, 0, 120);   // shade side
    const gr = G.createLinearGradient(0, -186, 0, -110);                                          // soot crown
    gr.addColorStop(0, 'rgba(12,9,12,0.75)'); gr.addColorStop(1, 'rgba(12,9,12,0)'); G.fillStyle = gr; G.fillRect(-100, -190, 200, 80);
    ellipse(I.MAGMA, -20, -96, 110, 70, 0, 26);                                                     // furnace-lit belly
    if (p2) {                                          // plates torn away: the magma core shows
      for (const [hx, hy, hw, hhh] of [[-44, -112, 40, 30], [36, -150, 34, 22], [-66, -52, 30, 26]]) {
        const hole = []; for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, r = 0.75 + 0.35 * hh(k + hx); hole.push([hx + Math.cos(a) * hw / 2 * r, hy + Math.sin(a) * hhh / 2 * r]); }
        bs_fo(hole, I.MAGMA_D, 1.5);
        ellipse(I.MAGMA, hx - hw * 0.3, hy - hhh * 0.25, hw * 0.6, hhh * 0.5);
        ellipse(I.MAGMA_HOT, hx - hw * 0.12, hy - hhh * 0.1, hw * 0.24, hhh * 0.2);
        lines(I.IRON_RIM, true, hole, 1, 170);
      }
    }
    for (const c of (p2 ? BS_KCRACK.concat(BS_KCRACK2) : BS_KCRACK)) { lines(I.CHAR, false, c, 5); lines(I.MAGMA_D, false, c, 3); lines(I.MAGMA, false, c, 1.4); }
    // belt and leather apron
    rect(I.LEATHER_D, -100, -66, 200, 11); rect(I.LEATHER, -100, -66, 200, 3, 0, 0, 200);
  });
  line(I.IRON_RIM, [38, -170], [70, -146], 2, 200); line(I.IRON_RIM, [76, -138], [86, -104], 2, 170);   // lit rim
  bs_fo([[-4, -60], [9, -60], [9, -52], [-4, -52]], I.GOLD_D, 1.2);
  const apron = [[0, -58], [66, -58], [62, -10], [46, -4], [30, -9], [12, -4], [2, -10]];
  bs_fo(apron, I.LEATHER);
  bs_clip(apron, () => { rect(I.LEATHER_D, -10, -60, 22, 60, 0, 0, 220); for (let i = 0; i < 5; i++) ellipse(I.CHAR, 14 + hh(i * 5) * 44, -50 + hh(i * 9) * 36, 6 + hh(i) * 8, 4, 0, 120); });
  lines([130, 90, 60], false, [[6, -54], [60, -54], [57, -14]], 1, 140);
  // drooping chain across the lap, tongs and a hammer at the back hip
  bs_chain(-82, -60, -4, -56, 22, false);
  line(I.OUT, [-58, -60], [-68, -10], 5); line(I.OUT, [-52, -60], [-48, -10], 5);
  line(I.IRON_L, [-58, -60], [-68, -10], 2.4); line(I.IRON_L, [-52, -60], [-48, -10], 2.4);
  line(I.OUT, [-80, -62], [-88, -26], 6); line(I.WOOD_L, [-80, -62], [-88, -26], 3);
  bs_fo([[-98, -30], [-78, -26], [-80, -14], [-100, -18]], I.IRON_D, 1.5);
  // furnace door: iron arch, dark recess (the live core fills it)
  bs_fo(BS_KDOOR(32), I.IRON_D);
  lines(I.IRON_RIM, false, BS_KDOOR(31).slice(0, 11), 2, 190);
  for (let i = 0; i <= 10; i += 2) { const p = BS_KDOOR(28)[i]; circle(I.OUT, p[0], p[1], 2.2); circle(I.RIVET, p[0], p[1], 1.4); }
  poly(I.CHAR, BS_KDOOR(24));
  // helmet: blacksmith's visor with vent slits
  const H = [[-6, -166], [-10, -192], [0, -212], [20, -221], [40, -213], [50, -194], [46, -166]];
  bs_fo(H, I.IRON);
  bs_clip(H, () => {
    rect(I.IRON_D, -20, -230, 24, 70, 0, 0, 210); rect(I.IRON_L, 34, -220, 6, 56, 0, 0, 120);
    poly(I.IRON_D, [[-12, -203], [52, -203], [52, -181], [-12, -181]]);
    rect(I.IRON_L, -12, -204, 64, 2, 0, 0, 200);
    for (let x = 6; x <= 34; x += 7) rect(I.CHAR, x, -177, 3, 8);
  });
  line(I.IRON_L, [20, -219], [20, -206], 3);
  ellipse(I.CHAR, 4, -197, 17, 10); ellipse(I.CHAR, 26, -197, 17, 10);
  for (const x of [-4, 44]) { circle(I.OUT, x, -170, 2.2); circle(I.RIVET, x, -170.4, 1.4); }
  if (p2) { lines(I.CHAR, false, [[30, -220], [24, -206], [32, -196]], 3); lines(I.MAGMA, false, [[30, -220], [24, -206], [32, -196]], 1.2); }
}
function bs_kPauldron(s) {
  const I = BSA, x = s * 64;
  for (let i = 2; i >= 0; i--) {
    const y = -108 + i * 11, w = 46 - i * 6, h = 24 - i * 3;
    ellipse(I.OUT, x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4);
    ellipse(s < 0 ? I.IRON_D : I.IRON, x - w / 2, y - h / 2, w, h);
    arc(I.IRON_L, x - w / 2 + 2, y - h / 2 + 1, w - 4, h - 2, 0.35, 2.6, 2, 200);
  }
  bs_fo([[x - 6, -118], [x, -134], [x + 6, -118]], I.IRON_D, 1.3);
  for (const dx of [-14, 0, 14]) { circle(I.OUT, x + dx, -108, 2.2); circle(I.RIVET, x + dx, -108.4, 1.4); }
}
/** Iron arm, shoulder -> fist (local mirrored coords), molten seam along the forearm. */
function bs_kArm(sh, fist, side, w, col, fl, hot) {
  const I = BSA, el = [(sh[0] + fist[0]) / 2 + side * 22, (sh[1] + fist[1]) / 2 + 10];
  const c = fl ? [255, 241, 214] : col;
  line(I.OUT, sh, el, w + 5, undefined, 'round'); line(I.OUT, el, fist, w + 3, undefined, 'round');
  line(c, sh, el, w, undefined, 'round'); line(c, el, fist, w - 2, undefined, 'round');
  line(I.IRON_L, [sh[0], sh[1] - w * 0.3], [el[0], el[1] - w * 0.3], 2, 170, 'round');
  line(I.MAGMA_D, el, [(el[0] + fist[0]) / 2, (el[1] + fist[1]) / 2], 3, 230); line(I.MAGMA, el, [(el[0] + fist[0]) / 2, (el[1] + fist[1]) / 2], 1.3, 120 + 135 * hot);
  circle(I.OUT, el[0], el[1], w * 0.55 + 2); circle(c, el[0], el[1], w * 0.55); circle(I.RIVET, el[0], el[1], 2);
  const ang = Math.atan2(fist[1] - el[1], fist[0] - el[0]);
  G.save(); G.translate(fist[0], fist[1]); G.rotate(ang);
  rect(I.OUT, -w * 0.6, -w * 0.8, w * 1.6, w * 1.6, 0, w * 0.3);
  rect(c, -w * 0.5, -w * 0.7, w * 1.4, w * 1.4, 0, w * 0.25);
  rect(I.IRON_D, -w * 0.5, -w * 0.7, w * 0.36, w * 1.4, 0, 2);
  for (let i = -1; i <= 1; i++) circle(I.RIVET, w * 0.62, i * w * 0.4, 1.8);
  G.restore();
}
function bs_drawKiln(b, cam) {
  const I = BSA, st = b.state, t = b.state_t, T = b.anim_t || 0, f = b.facing >= 0 ? 1 : -1, fl = b.flash > 0, fy = b.floor_y, p2 = b.phase2;
  let lift = 0;
  if (st === 'slam_windup') lift = -22 * easeOut(Math.min(1, t / 0.6));
  else if (st === 'intro') lift = 50 * Math.max(0, 1 - t / 0.8) ** 2;
  lift = ea2_blend('lift', lift);
  let shake = 0;
  if (st === 'rain_windup' || (st === 'breath_windup' && t > 0.4) || (st === 'slam_windup' && t > 0.45)) shake = Math.sin(T * 70) * 2;
  const cx = b.rect.centerx - cam + shake, base = fy + lift;
  const breathe = Math.sin(T * 2.2) * 2, wake = st === 'intro' ? clamp01(t / 1.2) : 1;
  const slamK = st === 'slam_windup' ? clamp01(t / 0.6) : 0;
  const heat = ea2_blend('heat', st === 'breath' ? 1 : st === 'breath_windup' ? t / 0.7 : st === 'open' ? 0.85 : slamK > 0 ? 0.5 + 0.5 * slamK : p2 ? 0.45 : 0.25);
  // she rears back on the windups and throws her weight into the slam and the breath (art only)
  const lean = ea2_blend('lean', st === 'slam_windup' ? -0.07 * slamK : st === 'slam' ? 0.07 * Math.exp(-5 * t) : st === 'breath_windup' ? -0.06 * clamp01(t / 0.6) : st === 'breath' ? 0.05 : Math.sin(T * 1.1) * 0.008);
  const age = bs_phaseAge(b), S = bs_artK('kiln');
  ellipse([0, 0, 0], cx - 98 * S, fy - 9, 196 * S, 18, 0, 130);
  glowAdd(cx + f * 30 * S, fy - 30, (110 + 60 * heat) * S, [110, 46, 14], (0.4 + 0.6 * heat) * wake);
  if (st === 'intro') glowAdd(cx, fy - 20, 220, [120, 48, 14], 0.4 + 0.6 * wake);      // lit from below by her own fire
  // arm poses (fists relative to the floor point, local facing +x)
  let fb, ff;
  if (st === 'slam_windup') { const k = easeOut(Math.min(1, t / 0.5)); fb = [-(90 - 30 * k), -14 - 170 * k]; ff = [90 - 30 * k, -14 - 176 * k]; }
  else if (st === 'slam') { const k = Math.min(1, t / 0.08); fb = [-(60 + 40 * k), -190 + 180 * k]; ff = [60 + 44 * k, -190 + 180 * k]; }
  else if (st === 'breath_windup' || st === 'breath') { const pump = st === 'breath' ? Math.sin(T * 24) * 6 : -12 * Math.min(1, t / 0.7); fb = [-96, -34]; ff = [70 + pump, -96 + pump]; }
  else if (st === 'rain_windup') { const w = Math.sin(T * 9) * 10; fb = [-100, -150 + w]; ff = [104, -156 - w]; }
  else if (st === 'intro') { fb = [-94, -10]; ff = [94, -10]; }
  else { fb = [-94, -12 + breathe]; ff = [96, -14 - breathe]; }
  fb = bs_pose('fb', fb); ff = bs_pose('ff', ff);
  const key = 'kBody' + (p2 ? 2 : 1), body = bs_spr(key, -112, -236, 214, 244, () => bs_kilnBody(p2));
  const paul = bs_spr('kPaul', 30, -140, 70, 60, () => bs_kPauldron(1));
  const grille = bs_spr('kGrille', -4, -112, 68, 54, () => {
    G.save(); bs_path(BS_KDOOR(24)); G.clip();
    for (let x = 12; x <= 48; x += 9) { line(I.OUT, [x, -60], [x, -112], 5); line(I.IRON_L, [x, -60], [x, -112], 2.2); }
    line(I.OUT, [0, -78], [60, -78], 5); line(I.IRON_L, [0, -78], [60, -78], 2.2);
    G.restore();
  });
  G.save();
  if (st === 'intro') { G.beginPath(); G.rect(cx - 240 * S, -200, 480 * S, fy + 200); G.clip(); }
  G.translate(cx, base); G.rotate(f * lean); G.scale(f * S, S * (1 + breathe * 0.004));
  const painted = typeof sp_kiln === 'function' && sp_img.kiln;   // sprites_boss.js: the painted figure on these same poses
  if (painted) sp_kiln({ fb, ff, heat, slamK, wake, p2, T, st, fl, breathe }); else {
  bs_kArm([-66, -96], fb, -1, 21, I.IRON_D, fl, heat);
  bs_blit(body, 0, 0);
  if (fl) bs_blit(bs_white(key, body), 0, 0, 0.7);
  // the magma core behind the grille: telegraph colour #FFD24A as the slam winds up
  const coreC = slamK > 0 ? lerpCol([255, 120, 40], I.TELE, slamK) : lerpCol([70, 26, 16], [255, 170, 70], heat);
  poly(coreC, BS_KDOOR(22), 0, 255 * (0.4 + 0.6 * wake));
  ellipse(slamK > 0 ? [255, 246, 214] : I.MAGMA_HOT, 18, -84, 24, 18, 0, 255 * Math.max(heat, slamK) * wake);
  bs_blit(grille, 0, 0);
  if (heat > 0.3) glowAdd(30, -80, 50 + 50 * heat, slamK > 0 ? [150, 120, 30] : [160, 70, 20], heat);
  // seams breathe; phase 2 runs hotter
  const pulse = 0.5 + 0.5 * Math.sin(T * (p2 ? 6 : 3));
  glowAdd(-28, -140, 34, [140, 50, 14], (p2 ? 0.6 : 0.3) + 0.3 * pulse);
  glowAdd(-56, -58, 28, [140, 50, 14], (p2 ? 0.5 : 0.2) + 0.3 * pulse);
  if (p2) { glowAdd(-44, -112, 46, [170, 70, 16], 0.6 + 0.4 * pulse); glowAdd(36, -150, 40, [170, 70, 16], 0.5 + 0.4 * pulse); }
  // molten drips sliding off the cracks (doubled in phase 2)
  for (let i = 0, n = p2 ? 8 : 4; i < n; i++) {
    const [sx, sy] = BS_KDRIP[i], u = _artMod(T * (0.45 + 0.2 * hh(i)) + hh(i * 7), 1), y = sy + u * u * (-sy - 4);
    line(I.MAGMA, [sx + u * 3, y - 2 - 7 * u], [sx + u * 3, y], 2.4, 230 * (1 - u * 0.5));
    circle(I.MAGMA_HOT, sx + u * 3, y, 1.8, 0, 240 * (1 - u * 0.4));
  }
  // vent eyes: WHITE = Bellows Breath, ORANGE = Kiln Slam
  let eyeCol = lerpCol([40, 20, 14], EA.EYE_IDLE, wake), glow = false;
  if (st === 'breath_windup') { eyeCol = EA.EYE_WHITE; glow = true; }
  else if (st === 'slam_windup') { eyeCol = EA.EYE_ORANGE; glow = true; }
  else if (p2) eyeCol = EA.EYE_HOT;
  const brow = ea2_blend('brow', glow || st === 'rain_windup' ? 3 : 0);
  for (const ex of [12, 34]) {
    if (glow) glowAlpha(ex, -192, 20, eyeCol, 120);
    ellipse(eyeCol, ex - 6, -195, 12, 6);
    line(I.IRON_D, [ex - 9, -201 + (ex > 20 ? brow : -brow)], [ex + 9, -201 - (ex > 20 ? brow : -brow)], 3);
  }
  bs_kArm([66, -96], ff, 1, 24, I.IRON, fl, heat);
  const pl = (ff[1] + 14) * 0.05;                       // the shoulder plate rides up with the arm
  bs_blit(paul, 0, pl);
  if (fl) bs_blit(bs_white('kPaul', paul), 0, pl, 0.7);
  }
  G.restore();
  // chimney smoke; fire from the stack in phase 2 and before Slag Rain
  const chx = cx - f * 44 * S, chy = base - 222 * S;
  const puffs = st === 'rain_windup' ? 7 : 4;
  for (let i = 0; i < puffs; i++) {
    const p = _artMod(T * (st === 'rain_windup' ? 0.9 : 0.35) + i / puffs, 1);
    circle(lerpCol([70, 62, 70], [30, 26, 34], p), chx + Math.sin(T * 1.3 + i * 2.1) * (6 + 22 * p), chy - 6 - p * 120, 6 + 16 * p, 0, 160 * (1 - p) * wake);
  }
  if (p2 || st === 'rain_windup') { _flame([chx, chy + 2], st === 'rain_windup' ? 26 : 16, st === 'rain_windup' ? 64 : 34, T, 3, 1); glowAdd(chx, chy - 16, 60, [130, 56, 16], 0.9); }
  bs_phaseFx(cx, base - 110 * S, age, I.MAGMA_HOT, [170, 70, 16]);
  // Bellows Breath: telegraph aim line, then the flame cone
  const m = b.mouthRect().move(-cam + shake, lift), my = m.bottom;
  if (st === 'breath_windup') {
    const k = clamp01(t / 0.7), x0 = f > 0 ? m.right : m.left, y0 = my - 14;
    line([255, 58, 46], [x0, y0], [x0 + f * 380 * k, y0], 2, 102);
    circle(I.TELE, x0 + f * 4, y0, 3 + 2 * k, 0, 230);
  }
  if (st === 'breath') {
    const reach = Math.min(1, t / 0.15), box = b.breathBox(reach).move(-cam, 0);
    const end = t > 1.0 ? 1 - (t - 1.0) / 0.2 : 1, L = box.w * end;
    const x0 = f > 0 ? box.x : box.right, y0 = my - 14;
    glowAdd(x0 + f * L * 0.5, fy - 36, L * 0.55, [150, 60, 16], 1);
    const layers = [[[200, 50, 24], 1, 150], [[255, 120, 40], 0.78, 200], [[255, 200, 100], 0.52, 220], [[255, 246, 210], 0.26, 230]];
    for (const [col, k, a] of layers) {
      const pts = [[x0, y0 - 10 * k]];
      for (let i = 1; i <= 8; i++) { const u = i / 8, wob = Math.sin(T * 28 + i * 1.9 + k * 5) * 6 * u; pts.push([x0 + f * L * u * (0.55 + 0.45 * k), y0 - (10 + 34 * u) * k * (1 - 0.9 * u ** 4) - wob - 6 * u]); }
      for (let i = 8; i >= 1; i--) { const u = i / 8, wob = Math.sin(T * 31 + i * 2.3 + k * 3) * 5 * u; pts.push([x0 + f * L * u * (0.55 + 0.45 * k), Math.min(fy - 2, y0 + (12 + 24 * u) * k * (1 - 0.9 * u ** 4) + wob)]); }
      pts.push([x0, y0 + 10 * k]);
      poly(col, pts, 0, a * end);
    }
    for (let i = 0; i < 10; i++) { const u = _artMod(T * 2.4 + hh(i * 7), 1); circle(EA.EMBER_HOT, x0 + f * L * u, y0 + (hh(i * 3) - 0.5) * 50 * u - 20 * u * u, 2, 0, 230 * (1 - u) * end); }
  }
  // Kiln Slam telegraph: a hot line across the landing zone, arrows where the shockwaves start
  if (slamK > 0) {
    const z0 = b.rect.left - 15 - cam, zw = b.rect.w + 30;
    rect(I.TELE, z0, fy - 3, zw, 4, 0, 0, 90 + 150 * slamK);
    rect([255, 70, 50], z0, fy - 10, zw, 7, 0, 0, 40 + 60 * slamK);
    for (const d of [-1, 1]) { const ax = b.rect.centerx - cam + d * 80 + d * 14 * slamK; poly(I.TELE, [[ax, fy - 16], [ax + d * 10, fy - 9], [ax, fy - 2]], 0, 120 + 120 * slamK); }
  }
  if (b.slam_t >= 0 && b.slam_t < 0.5) {
    const k = b.slam_t / 0.5;
    ellipse([150, 130, 120], cx - 120 - 120 * k, fy - 10, 240 + 240 * k, 20, 3, 200 * (1 - k));
    ellipse([255, 140, 60], cx - 100 - 60 * k, fy - 6, 200 + 120 * k, 10, 0, 120 * (1 - k));
    for (const s of [-1, 1]) lines([20, 14, 16], false, [[cx + s * 90, fy], [cx + s * 120, fy + 6], [cx + s * 150, fy + 3], [cx + s * 180, fy + 9]], 2, 220 * (1 - k));
  }
  if (st === 'open') ea_label('WEAK', m.centerx, my - 62);
}
if (typeof KilnMatron === 'function') KilnMatron.prototype.draw = function (cam) { bs_drawKiln(this, cam); };

// ================================================================ hazards (g.projectiles)
/** Sonic ring travelling along the floor from x toward endX (jump it). */
class bs_TollWave {
  constructor(owner, x, endX, floorY, dmg, speed) {
    this.owner = owner; this.x = x; this.endX = endX; this.dir = endX > x ? 1 : -1; this.floor_y = floorY;
    this.dmg = dmg; this.speed = speed; this.alive = true; this.done = false; this.t = 0;
  }
  get rect() { return new R(Math.trunc(this.x - 16), Math.trunc(this.floor_y - 28), 32, 28); }
  update(dt, solids, player, world) {
    this.t += dt;
    if (!this.owner.alive) { this.alive = false; return; }
    this.x += this.dir * this.speed * dt;
    if ((this.endX - this.x) * this.dir <= 0) {
      this.alive = false;
      world.particles.burst(this.x, this.floor_y - 10, BS.SOUND, 6, 140, 0.4, 2);
      return;
    }
    if (!this.done && this.rect.colliderect(player.rect) && bs_hit(world, player, this.dmg, this.x - this.dir * 40)) this.done = true;
    if (vrand() < 0.35) world.particles.p.push([this.x, this.floor_y - 2, -this.dir * vuniform(20, 80), vuniform(-90, -30), 0.35, 0.35, BS.BRONZE_LIGHT, 2, 300]);
  }
  draw(cam) {
    const x = this.x - cam, y = this.floor_y, d = this.dir;
    glowAdd(x, y - 10, 46, [70, 56, 30], 1);
    for (let i = 3; i >= 0; i--) {            // trailing echoes
      const bx = x - d * i * 13, k = 1 - i / 4;
      const w = 26 + i * 8, h = 54 - i * 10;
      arc(i === 0 ? BS.SOUND : BS.BRONZE_LIGHT, bx - w / 2, y - h / 2, w, h, 0, Math.PI, i === 0 ? 3 : 2, 230 * k);
    }
    ellipse(BS.SOUND, x - 18, y - 4, 36, 8, 0, 120);
  }
}

/** A crack line on the floor, then bone hands burst up at xs. */
class bs_ChoirHands {
  constructor(owner, xs, floorY, dmg, tele) {
    this.owner = owner; this.xs = xs; this.floor_y = floorY; this.dmg = dmg; this.tele = tele;
    this.t = 0; this.alive = true; this.done = false; this.burst = false;
    this.seed = Math.trunc(xs[0] * 7) | 0;
  }
  update(dt, solids, player, world) {
    this.t += dt;
    if (!this.owner.alive) { this.alive = false; return; }
    const t = this.t, T = this.tele;
    if (!this.burst && t >= T) {
      this.burst = true; world.addShake(5); world.sfx('bs_hands');
      for (const x of this.xs) world.particles.burst(x, this.floor_y - 4, BS.BONE_SHADE, 8, 220, 0.5, 3);
    }
    if (t >= T && t <= T + 0.32 && !this.done) {
      for (const x of this.xs) {
        if (new R(x - 18, this.floor_y - 76, 36, 76).colliderect(player.rect) && bs_hit(world, player, this.dmg, x)) { this.done = true; break; }
      }
    }
    if (t > T + 0.8) this.alive = false;
  }
  draw(cam) {
    const t = this.t, T = this.tele, fy = this.floor_y;
    const x0 = Math.min(...this.xs) - 40 - cam, x1 = Math.max(...this.xs) + 40 - cam;
    if (t < T + 0.2) {                      // red area + crack spreading from the middle
      const k = clamp01(t / T), mid = (x0 + x1) / 2, half = (x1 - x0) / 2 * Math.min(1, k * 1.4);
      const fade = t < T ? 1 : 1 - (t - T) / 0.2;
      ellipse(BS.DANGER, mid - half - 8, fy - 9, half * 2 + 16, 18, 0, (50 + 90 * k) * fade);
      const pts = []; let i = 0;
      for (let x = mid - half; x <= mid + half; x += 14) pts.push([x, fy - 2 + (hh(this.seed + i++) - 0.5) * 6]);
      if (pts.length > 1) { lines(BS.SOCKET, false, pts, 4, 230 * fade); lines([255, 120, 80], false, pts, 1, 220 * fade); }
    }
    if (t < T) return;
    const rk = Math.min(1, (t - T) / 0.1), back = t > T + 0.45 ? Math.max(0, 1 - (t - T - 0.45) / 0.35) : 1;
    const h = 72 * rk * back;
    this.xs.forEach((wx, i) => {
      const x = wx - cam, s = i % 2 ? -1 : 1, top = fy - h;
      G.save(); G.beginPath(); G.rect(x - 40, fy - 120, 80, 120); G.clip();
      line(BS.BONE_SHADE, [x - 4, fy + 4], [x - 2 * s, top + 18], 6, undefined, 'round');   // forearm
      line(BS.BONE, [x + 3, fy + 4], [x + 3 * s, top + 18], 5, undefined, 'round');
      ellipse(BS.BONE, x - 9, top + 8, 18, 14);                                               // palm
      for (let f = -2; f <= 2; f++) {                                                          // clawed fingers
        const bx = x + f * 4, tip = [bx + f * 3 + s * 2, top - 8 - (2 - Math.abs(f)) * 3];
        line(BS.BONE, [bx, top + 8], [bx + f * 2, top - 2], 3, undefined, 'round');
        line(BS.BONE_SHADE, [bx + f * 2, top - 2], tip, 2, undefined, 'round');
      }
      G.restore();
      ellipse(BS.SOCKET, x - 20, fy - 5, 40, 10, 0, 180);
    });
  }
}

/** A line of roots erupting along the floor from startX toward endX (red telegraph runs ahead). */
class bs_RootLash {
  constructor(owner, startX, endX, floorY, dmg, speed, tele) {
    this.owner = owner; this.floor_y = floorY; this.dmg = dmg; this.speed = speed; this.tele = tele;
    this.t = 0; this.alive = true; this.done = false; this.seg = 44;
    const dir = endX > startX ? 1 : -1, n = Math.max(1, Math.floor(Math.abs(endX - startX) / this.seg));
    this.xs = []; for (let i = 0; i < n; i++) this.xs.push(startX + dir * (i + 0.5) * this.seg);
    this.dur = (n * this.seg) / speed + tele + 0.8;
  }
  segT(i) { return this.t - (i * this.seg) / this.speed; }   // time since this segment's telegraph began
  update(dt, solids, player, world) {
    const prev = this.t; this.t += dt;
    if (!this.owner.alive) { this.alive = false; return; }
    for (let i = 0; i < this.xs.length; i++) {
      const st = this.segT(i), x = this.xs[i];
      if (st >= this.tele && st - dt < this.tele) {
        world.particles.burst(x, this.floor_y - 4, i % 2 ? BS.EMBER : BS.BARK_LIGHT, 3, 200, 0.45, 3);
        if (i % 4 === 0) world.addShake(3);
      }
      if (!this.done && st >= this.tele && st <= this.tele + 0.3
        && new R(x - this.seg / 2, this.floor_y - 62, this.seg, 62).colliderect(player.rect)
        && bs_hit(world, player, this.dmg, x + 30)) this.done = true;
    }
    if (prev < this.dur && this.t >= this.dur) this.alive = false;
  }
  draw(cam) {
    const fy = this.floor_y;
    for (let i = 0; i < this.xs.length; i++) {
      const st = this.segT(i), x = this.xs[i] - cam;
      if (st < 0 || x < -60 || x > 1020) continue;
      if (st < this.tele) {
        const k = st / this.tele;
        rect(BS.DANGER, x - this.seg / 2, fy - 7, this.seg + 1, 10, 0, 0, 50 + 110 * k);
        line([255, 120, 80], [x - this.seg / 2, fy - 1], [x + this.seg / 2, fy - 1 + (hh(i) - 0.5) * 4], 2, 120 + 120 * k);
        continue;
      }
      const a = st - this.tele;
      let h = a < 0.08 ? a / 0.08 : a < 0.35 ? 1 : Math.max(0, 1 - (a - 0.35) / 0.4);
      if (h <= 0) continue;
      h *= 52 + hh(i * 3 + 1) * 18;
      const lean = (hh(i * 5) - 0.5) * 16, w = 16 + hh(i) * 6;
      const tip = [x + lean, fy - h];
      poly(BS.BARK_DARK, [[x - w, fy + 2], tip, [x + w, fy + 2]]);
      poly(BS.BARK, [[x - w * 0.6, fy + 2], tip, [x + w * 0.4, fy + 2]]);
      line(BS.EMBER, [x, fy], [x + lean * 0.6, fy - h * 0.7], 2, 200);    // ember vein
      line(BS.BARK_LIGHT, [x + lean * 0.3 - 2, fy - h * 0.45], [x + lean * 0.3 - 10, fy - h * 0.6], 2);   // thorn
      if (a < 0.35) glowAdd(x, fy - 8, 30, [90, 40, 16], 1);
    }
  }
}

/** Embers rain from the ceiling in a column after a red ring telegraph. */
class bs_CinderFall {
  constructor(owner, x, floorY, dmg, delay, tele) {
    this.owner = owner; this.x = x; this.floor_y = floorY; this.dmg = dmg; this.tele = tele;
    this.t = -delay; this.alive = true; this.done = false;
  }
  update(dt, solids, player, world) {
    this.t += dt;
    if (!this.owner.alive) { this.alive = false; return; }
    const T = this.tele;
    if (this.t >= T && this.t - dt < T) { world.particles.burst(this.x, this.floor_y - 4, BS.EMBER, 14, 240, 0.6, 3); world.sfx('bs_cinder'); }
    if (!this.done && this.t >= T && this.t <= T + 0.3
      && new R(this.x - 24, 0, 48, this.floor_y).colliderect(player.rect) && bs_hit(world, player, this.dmg, this.x)) this.done = true;
    if (this.t > T + 0.6) this.alive = false;
  }
  draw(cam) {
    if (this.t < 0) return;
    const x = this.x - cam, fy = this.floor_y, T = this.tele;
    if (this.t < T) {
      const k = this.t / T;
      ellipse(BS.DANGER, x - 38, fy - 11, 76, 22, 0, 50 + 110 * k);
      ellipse(BS.DANGER, x - 38 * k, fy - 11 * k, 76 * k, 22 * k, 2, 230);
      for (let i = 0; i < 4; i++) {           // embers gathering at the ceiling
        const yy = 10 + ((this.t * 120 + i * 37) % 60);
        circle(BS.EMBER, x + (hh(i + Math.trunc(this.x)) - 0.5) * 30, yy, 2, 0, 160 * k);
      }
      glowAdd(x, 6, 40 + 20 * k, [80, 30, 10], 1);
      return;
    }
    const a = this.t - T, fade = a < 0.3 ? 1 : Math.max(0, 1 - (a - 0.3) / 0.3);
    rect([255, 90, 30], x - 24, 0, 48, fy, 0, 0, 110 * fade);
    rect(BS.EMBER, x - 14, 0, 28, fy, 0, 0, 170 * fade);
    rect(BS.EMBER_HOT, x - 5, 0, 10, fy, 0, 0, 220 * fade);
    for (let i = 0; i < 9; i++) {             // falling cinder chunks
      const yy = (a * 900 + i * 61) % fy;
      poly(BS.CORE, [[x - 6 + (hh(i) - 0.5) * 30, yy], [x + (hh(i) - 0.5) * 30, yy - 10], [x + 5 + (hh(i) - 0.5) * 30, yy + 2]], 0, 230 * fade);
    }
    glowAdd(x, fy - 10, 70, [120, 50, 16], fade);
  }
}

/** Death spectacle: a bell that shatters, or the Ember Root blowing apart. Harmless. */
class bs_DeathFx {
  constructor(kind, x, y, floorY, world) {
    this.kind = kind; this.x = x; this.y = y; this.floor_y = floorY; this.t = 0; this.alive = true; this.n = 0;
    this.dur = kind === 'ember_root' ? 2.6 : 1.8;
  }
  update(dt, solids, player, world) {
    this.t += dt;
    const root = this.kind === 'ember_root';
    if (this.t > this.n * 0.14 && this.t < this.dur - 0.6) {
      this.n++;
      const ox = vuniform(-90, 90), oy = vuniform(-160, 40);
      world.particles.burst(this.x + ox, this.y + oy, root ? (this.n % 2 ? BS.EMBER : BS.EMBER_HOT) : (this.n % 2 ? BS.BRONZE_LIGHT : BS.SOUND), root ? 22 : 12, root ? 380 : 260, 0.9, root ? 5 : 4);
      world.addShake(root ? 10 : 6);
      world.sfx(root ? 'bs_burst' : 'bs_clang');
    }
    if (root && this.t >= 1.6 && this.t - dt < 1.6) {
      world.particles.burst(this.x, this.y, BS.CORE, 120, 620, 1.4, 6, 200);
      world.particles.burst(this.x, this.y, BS.EMBER, 90, 460, 1.8, 5);
      world.addShake(26); world.sfx('boss_die'); world.toast('The Root of the Crypt is ash');
    }
    if (!root && this.t >= 0.3 && this.t - dt < 0.3) world.toast('The last choir falls silent');
    if (this.t > this.dur) this.alive = false;
  }
  draw(cam) {
    const x = this.x - cam, y = this.y, t = this.t;
    if (this.kind === 'ember_root') {
      const k = clamp01(t / 1.6);
      glowAdd(x, y, 120 + 260 * k, [150, 60, 20], 1);
      for (let i = 0; i < 3; i++) {
        const r = ((t * 260 + i * 120) % 420);
        circle(BS.EMBER_HOT, x, y, r, 3, Math.max(0, 200 - r / 2.2));
      }
      if (t > 1.5 && t < 2.3) rect(BS.CORE, 0, 0, 960, 540, 0, 0, 255 * Math.max(0, 1 - (t - 1.5) / 0.8));
    } else {
      const k = clamp01(t / 0.5);
      glowAdd(x, y, 80 + 160 * k, [90, 76, 50], 1 - k * 0.5);
      for (let i = 0; i < 3; i++) {
        const r = (t * 380 + i * 90) % 360;
        arc(BS.SOUND, x - r, this.floor_y - r * 0.35, r * 2, r * 0.7, 0, Math.PI, 2, Math.max(0, 200 - r * 0.55));
      }
      if (t < 0.25) rect(BS.WHITE, 0, 0, 960, 540, 0, 0, 160 * (1 - t / 0.25));
    }
  }
}

// ================================================================ Boss 1: The Bellwarden of the Choir
/** Tall thin priest beneath a hanging bell. Toll (count the swings, jump that many rings), Choir
 *  Hands (crack line, then 3 hands), Crozier sweep when close, and in phase 2 (<40%) Dissonance:
 *  off-rhythm tolls, each after a 0.3 s white flash. Heavy hits on the bell (>= bs_bell_heavy dmg or
 *  any special) crack it; bs_bell_hits of them drop it and stun the priest (x bs_weak_mult damage). */
class bs_Bellwarden {
  constructor(x, yBottom, depth) {
    this.kind = 'bellwarden'; this.bs_boss = true;
    this.boss_name = 'The Bellwarden of the Choir';
    this.room_w = Math.max(900, Math.round(x + 420));
    this.depth = depth;
    this.max_hp = this.hp = Math.trunc(tune.bs_bell_hp * (1 + tune.boss_hp_per_depth * Math.max(0, depth - 2)));
    this.souls = Math.trunc(tune.boss_souls * (1 + 0.5 * (depth - 1)));
    this.dmg = 1 + tune.enemy_dmg_per_depth * (depth - 1);
    this.floor_y = yBottom; this.W = 40; this.H = 120;
    this.rect = new R(Math.trunc(x), Math.trunc(yBottom - this.H), this.W, this.H);
    this.pos_x = x; this.facing = -1;
    this.state = 'intro'; this.state_t = 0; this.flash = 0; this.anim_t = 0;
    this.phase2 = false; this.last = null;
    this.bell_angle = 0; this.bell_av = 0; this.bell_glow = 0; this.bell_hits = 0;
    this.bell_state = 'hang'; this.bell_t = 0; this.bell_token = { bs_bell: true };
    this.toll_n = 0; this.toll_done = 0; this.sched = []; this.flashT = 0;
    this.bs_layout();
  }
  get alive() { return this.hp > 0; }
  setState(s) { this.state = s; this.state_t = 0; }
  bs_layout() {
    this.bell_x = Math.round(this.room_w / 2);
    this.pos_x = this.bell_x - this.W / 2 + 70; this.rect.x = Math.round(this.pos_x);
    this.laid_w = this.room_w;
  }
  figCenter() { return this.bell_x; }
  /** Bell bottom y (world), following intro descent and the fall. */
  bellBottom() {
    const hang = this.floor_y - 142;
    if (this.state === 'intro') return hang - 330 * (1 - easeOut(clamp01(this.state_t / 1.2)));
    if (this.bell_state === 'fall') return hang + 142 * clamp01(this.bell_t / 0.35) ** 2;
    if (this.bell_state === 'down') return this.floor_y;
    if (this.bell_state === 'rise') return this.floor_y - 142 * easeInOut(clamp01(this.bell_t / 1.2));
    return hang;
  }
  bellRect() { const b = this.bellBottom(); return new R(this.bell_x - 64, b - 120, 128, 126); }
  takeHit(dmg, fromX) {
    if (this.state === 'intro') return false;
    if (this.state === 'stunned') dmg *= tune.bs_weak_mult;
    this.hp -= Math.trunc(dmg);
    this.flash = 0.1;
    return this.hp <= 0;
  }
  ring(world, power) {
    this.bell_av += (this.bell_angle >= 0 ? -1 : 1) * power; this.bell_glow = 1;
    world.sfx('bs_toll');
  }
  update(dt, solids, player, world) {
    if (this.laid_w !== this.room_w) this.bs_layout();
    this.anim_t += dt; this.state_t += dt; this.flash = Math.max(0, this.flash - dt);
    this.flashT = Math.max(0, this.flashT - dt); this.bell_glow = Math.max(0, this.bell_glow - dt * 1.6);
    // bell pendulum on its headstock
    this.bell_av += (-42 * this.bell_angle - 2.2 * this.bell_av) * dt;
    this.bell_angle = clamp(this.bell_angle + this.bell_av * dt, -0.6, 0.6);
    const st = this.state, t = this.state_t, fast = this.phase2 ? 0.88 : 1;
    if (!this.phase2 && this.hp <= this.max_hp * tune.bs_bell_phase2) {
      this.phase2 = true;
      world.toast('The bell cracks — Dissonance!'); world.addShake(14); world.sfx('bs_crack');
      world.particles.burst(this.bell_x, this.bellBottom() - 60, BS.SOUND, 40, 320, 0.8, 3);
      this.ring(world, 2.4);
    }
    this.updateBell(dt, player, world); bp_record(this, player);

    if (st === 'intro') {
      if (t > bs_introTime()) this.setState('idle');
    } else if (st === 'idle') {
      const dx = player.rect.centerx - this.rect.centerx;
      this.facing = dx > 0 ? 1 : -1;
      const goal = clamp(player.rect.centerx, this.bell_x - 230, this.bell_x + 230);
      if (Math.abs(goal - this.rect.centerx) > 120) this.pos_x += Math.sign(goal - this.rect.centerx) * 55 * dt;
      if (t > tune.bp_bell_idle * fast) {
        let atk;
        if (Math.abs(dx) < 110 && this.last !== 'staff' && rng() < 0.65) atk = 'staff';
        else {
          const opts = ['toll', 'hands'];
          if (this.phase2) opts.push('dissonance', 'dissonance');
          if (this.trail.length > 90 && !bp_out(world, bp_Echo)) opts.push('echo', 'echo');
          atk = rngChoice(opts.filter(a => a !== this.last));
        }
        this.last = atk; this.startAttack(atk, player, world);
      }
    } else if (st === 'toll_windup') {
      // the bell swings toll_n times: count them, that many rings will come
      const k = Math.floor(t / 0.55);
      if (k < this.toll_n && k >= this.toll_done) {
        this.toll_done = k + 1; this.ring(world, 1.6);
        world.floaters.add(BS_NUMERALS[k], this.bell_x, this.bellBottom() - 150, BS.GOLD, 1.0);
      }
      if (t > this.toll_n * 0.55 + 0.35) { this.setState('toll'); this.toll_done = 0; }
    } else if (st === 'toll') {
      const k = Math.floor(t / 0.62);
      if (k < this.toll_n && k >= this.toll_done) {
        this.toll_done = k + 1; this.ring(world, 2.2); world.addShake(6);
        const spd = tune.bs_toll_speed, d = Math.trunc(18 * this.dmg);
        world.projectiles.push(new bs_TollWave(this, -10, this.bell_x - 20, this.floor_y, d, spd));
        world.projectiles.push(new bs_TollWave(this, this.room_w + 10, this.bell_x + 20, this.floor_y, d, spd));
      }
      if (t > this.toll_n * 0.62 + 0.3) this.afterAttack();
    } else if (st === 'hands_windup') {
      if (t > 0.35) {
        const c = clamp(player.rect.centerx, 130, this.room_w - 130);
        world.projectiles.push(new bs_ChoirHands(this, [c - 100, c, c + 100], this.floor_y, Math.trunc(22 * this.dmg), tune.bs_hands_tele));
        world.sfx('bs_crack');
        this.setState('hands');
      }
    } else if (st === 'hands') {
      if (t > tune.bs_hands_tele + 0.45) {
        if (this.phase2 && !this.again && rng() < tune.bp_hands_again) { this.again = true; this.setState('hands_windup'); } // cracked: they rise twice
        else { this.again = false; this.afterAttack(); }
      }
    } else if (st === 'echo') {
      if (t > 0.6) this.afterAttack(); // he goes on fighting beside your shade
    } else if (st === 'staff_windup') {
      if (t > 0.5) this.setState('staff');
    } else if (st === 'staff') {
      if (t < 0.2 && !this.staff_hit && this.staffBox().colliderect(player.rect)
        && bs_hit(world, player, 20 * this.dmg, this.rect.centerx)) this.staff_hit = true;
      if (t > 0.3) this.afterAttack();
    } else if (st === 'dissonance') {
      for (const s of this.sched) {
        if (!s.flashed && t >= s.at - BS_FLASH) { s.flashed = true; this.flashT = BS_FLASH; this.bell_glow = 1; world.sfx('bs_flash'); }
        if (!s.fired && t >= s.at) {
          s.fired = true; this.ring(world, 2.6); world.addShake(7);
          const d = Math.trunc(18 * this.dmg), spd = tune.bs_toll_speed * 1.1;
          world.projectiles.push(new bs_TollWave(this, this.bell_x - 50, -20, this.floor_y, d, spd));
          world.projectiles.push(new bs_TollWave(this, this.bell_x + 50, this.room_w + 20, this.floor_y, d, spd));
        }
      }
      if (t > this.sched[this.sched.length - 1].at + 0.6) this.afterAttack();
    } else if (st === 'recover') {
      if (t > (this.phase2 ? tune.bs_recover * 0.85 : tune.bs_recover)) this.setState('idle');
    } else if (st === 'stunned') {
      if (t > tune.bs_bell_stun) { this.bell_state = 'rise'; this.bell_t = 0; this.setState('recover'); world.sfx('bs_chain'); }
    }
    this.pos_x = clamp(this.pos_x, 60, this.room_w - this.W - 60);
    this.rect.x = Math.round(this.pos_x);
  }
  startAttack(atk, player, world) {
    if (atk === 'echo') {                                     // the bell kept your last steps
      this.ring(world, 2); this.setState('echo'); world.floaters.add('IT KEPT YOUR STEPS', this.bell_x, this.bellBottom() - 150, BS.GOLD, 1.4);
      const tr = this.trail.slice(); world.projectiles.push(new bp_Echo(this, tr, tune.bp_echo_wait));
      if (this.phase2) world.projectiles.push(new bp_Echo(this, tr, tune.bp_echo_wait + 0.8)); // cracked: a second one follows the first
    } else if (atk === 'toll') { this.toll_n = this.phase2 ? rngInt(2, 3) : rngInt(1, 3); this.toll_done = 0; this.setState('toll_windup'); }
    else if (atk === 'hands') this.setState('hands_windup');
    else if (atk === 'staff') { this.staff_hit = false; this.setState('staff_windup'); }
    else if (atk === 'dissonance') {
      this.sched = []; let at = 0.6;
      for (let i = rngInt(3, 4); i > 0; i--) { this.sched.push({ at, flashed: false, fired: false }); at += 0.45 + rng() * 0.7; }
      this.setState('dissonance');
    }
  }
  afterAttack() { this.setState('recover'); }
  staffBox() {
    const w = 130;
    return new R(this.facing > 0 ? this.rect.centerx : this.rect.centerx - w, this.floor_y - 80, w, 80);
  }
  updateBell(dt, player, world) {
    this.bell_t += dt; if (player.onGround) this.bounced = false;
    if (this.bell_state === 'hang' && this.state !== 'intro') {
      const h = player.hitbox();
      if (h && h[0] && !player.hitTargets.has(this.bell_token) && h[0].colliderect(this.bellRect())) {
        player.hitTargets.add(this.bell_token);
        if (!this.bounced) { player.onMeleeHit(); this.bounced = true; } // an air slash on the bell bounces too, but once until you land: nobody lives on top of it
        const heavy = h[1] >= tune.bs_bell_heavy || player.action === 'special';
        const bx = this.bell_x, by = this.bellBottom() - 40;
        this.bell_av += (player.rect.centerx < bx ? 1 : -1) * (heavy ? 2.4 : 0.9);
        if (heavy) {
          this.bell_hits++; this.bell_glow = 1;
          world.floaters.add(`BELL ${this.bell_hits}/${tune.bs_bell_hits}`, bx, by - 70, BS.GOLD, 1.1);
          world.particles.burst(bx, by, BS.BRONZE_LIGHT, 16, 260, 0.5, 3);
          world.hitstop = Math.max(world.hitstop, 0.06); world.addShake(7); world.sfx('bs_clang');
          if (this.bell_hits >= tune.bs_bell_hits) { this.bell_state = 'fall'; this.bell_t = 0; world.sfx('bs_chain'); }
        } else {
          world.floaters.add('CLANG', bx, by - 70, PAL.MUTED, 0.8);
          world.particles.burst(bx, by, BS.BRONZE, 5, 160, 0.3, 2); world.sfx('block');
        }
      }
    } else if (this.bell_state === 'fall' && this.bell_t >= 0.35) {
      this.bell_state = 'down'; this.bell_t = 0; this.bell_angle = 0; this.bell_av = 0;
      world.addShake(18); world.sfx('slam'); world.toast('The bell has fallen — strike the Bellwarden!');
      world.particles.line(this.bell_x - 90, this.bell_x + 90, this.floor_y, BS.BRONZE_LIGHT, 40);
      // the priest is thrown clear of the bell and kneels, stunned
      if (Math.abs(this.rect.centerx - this.bell_x) < 100) this.pos_x = this.bell_x + (this.rect.centerx < this.bell_x ? -110 : 110) - this.W / 2;
      this.setState('stunned');
      bs_pushOut(this.bellRect(), player);
    } else if (this.bell_state === 'down') {
      bs_pushOut(new R(this.bell_x - 64, this.floor_y - 120, 128, 120), player);
    } else if (this.bell_state === 'rise' && this.bell_t >= 1.2) {
      this.bell_state = 'hang'; this.bell_hits = 0;
    }
  }
  draw(cam) { bs_drawBellwarden(this, cam); }
}

/** Church bell on its headstock, local coords: axle at (0,0), bell crown at y=8, lip at y=124.
 *  Painted once per variant (normal / phase-2 fissure) into a cached sprite. */
const BS_BELL_P = [[-28, 10], [-35, 22], [-38, 42], [-40, 64], [-45, 86], [-55, 103], [-67, 116], [-70, 125]];
function bs_bellPts() { const P = BS_BELL_P; return [[-20, 4], [0, 1], [20, 4]].concat(P.map(([x, y]) => [-x, y])).concat(P.slice().reverse()); }
function bs_paintBell(p2) {
  const I = BSA, pts = bs_bellPts();
  // headstock beam with iron straps and bolts
  bs_fo([[-58, -14], [58, -14], [58, 2], [-58, 2]], BS.WOOD, 1.6);
  rect(I.WOOD_L, -56, -13, 112, 3, 0, 0, 200); rect(I.WOOD_D, -56, -3, 112, 4, 0, 0, 220);
  for (const sx of [-30, 18]) { bs_fo([[sx, -16], [sx + 12, -16], [sx + 12, 14], [sx, 14]], I.IRON, 1.3); circle(I.RIVET, sx + 6, -9, 1.6); circle(I.RIVET, sx + 6, 6, 1.6); }
  // crown loops
  for (const x of [-12, 0, 12]) { arc(I.OUT, x - 6, -1, 12, 14, 0, Math.PI, 4.5); arc(I.BRONZE_D, x - 5, 0, 10, 12, 0, Math.PI, 2.4); }
  bs_fo(pts, I.BRONZE, 2.2);
  bs_clip(pts, () => {
    const gr = G.createLinearGradient(-72, 0, 72, 0);
    gr.addColorStop(0, css(I.OUT)); gr.addColorStop(0.18, css(I.BRONZE_D)); gr.addColorStop(0.5, css(I.BRONZE)); gr.addColorStop(0.66, css(I.BRONZE_L)); gr.addColorStop(0.8, css(I.BRONZE)); gr.addColorStop(1, css(I.BRONZE_D));
    G.fillStyle = gr; G.fillRect(-80, 0, 160, 132);
    rect([255, 241, 214], 21, 12, 3, 96, 0, 0, 70);                                         // specular streak
    for (const [y, h] of [[28, 8], [60, 5], [98, 6], [108, 4]]) { rect(I.BRONZE_D, -80, y, 160, h, 0, 0, 220); rect(I.BRONZE_L, -80, y, 160, 1.5, 0, 0, 220); }
    for (let x = -34; x <= 32; x += 7) { rect(I.BRONZE_D, x, 40, 4, 6, 0, 1, 210); rect(I.BRONZE_L, x, 40, 4, 1, 0, 0, 200); }   // inscription
    circle(I.OUT, 0, 80, 13); circle(I.BRONZE_L, 0, 80, 11); circle(I.BRONZE_D, 0, 80, 11, 1.6);              // skull medallion
    ellipse(I.BRONZE_D, -5, 75, 4, 5); ellipse(I.BRONZE_D, 1, 75, 4, 5); rect(I.BRONZE_D, -3, 84, 6, 3);
    for (let i = 0; i < 9; i++) {                                                                // verdigris runs
      const x = -38 + i * 9 + hh(i) * 5, y0 = hh(i + 4) < 0.5 ? 36 : 66, len = 14 + hh(i + 9) * 34;
      line(I.VERD, [x, y0], [x + 1, y0 + len], 2.6, 130, 'round'); circle(I.VERD, x + 1, y0 + len, 2, 0, 130);
    }
    for (let i = 0; i < 6; i++) ellipse(I.VERD, -50 + hh(i * 5) * 90, 16 + hh(i * 3) * 90, 10, 5, 0, 70);
    if (p2) { const F = [[2, 8], [-6, 30], [6, 52], [-8, 76], [4, 98], [-4, 124]]; lines(I.OUT, false, F, 6); }
  });
  ellipse(I.OUT, -72, 116, 144, 16); ellipse(I.BRONZE_L, -70, 117, 140, 12); ellipse(I.BRONZE, -66, 120, 132, 8);   // lip
  ellipse(BS.SOCKET, -60, 121, 120, 8);
}
/** Chain strip, cached once: drawn as one blit per chain, cut to length. */
function bs_chainStrip(hot) {
  return bs_spr('bChain' + (hot ? 'H' : ''), -7, 0, 14, 640, () => {
    for (let y = 0, i = 0; y < 640; y += 11, i++) {
      if (i % 2) { line(BSA.OUT, [0, y - 1], [0, y + 12], 5); line(hot ? BSA.GOLD : BSA.IRON_L, [0, y], [0, y + 11], 2.2); }
      else { ellipse(BSA.OUT, -5, y - 3, 10, 16); ellipse(hot ? [176, 92, 34] : BSA.IRON, -4, y - 2, 8, 14); ellipse(BSA.OUT, -1.5, y + 1, 3, 8); line(hot ? BSA.MAGMA_HOT : BSA.IRON_RIM, [-3, y], [-3, y + 6], 1, 200); }
    }
  }, 2);
}
function bs_drawBellBody(b, flash) {
  const key = 'bBell' + (b.phase2 ? 2 : 1), s = bs_spr(key, -78, -20, 156, 152, () => bs_paintBell(b.phase2));
  bs_blit(s, 0, 0);
  if (flash) bs_blit(bs_white(key, s), 0, 0, 0.7);
  if (b.bell_glow > 0.05 || b.flashT > 0) {
    const g = Math.max(b.bell_glow, b.flashT / BS_FLASH);
    ellipse(b.flashT > 0 ? [255, 241, 214] : BS.SOUND, -60, 121, 120, 8, 0, 200 * g);
  }
  const CR = [[[-18, 46], [-11, 60], [-22, 74], [-15, 92]], [[20, 26], [27, 46], [17, 64], [24, 80]], [[-4, 66], [7, 84], [-1, 100], [9, 116]]];
  for (let i = 0; i < Math.min(b.bell_hits, CR.length); i++) { lines(BS.SOCKET, false, CR[i], 3); lines(BS.GOLD, false, CR[i], 1, 200); }
  if (b.phase2) lines([255, 170, 90], false, [[2, 8], [-6, 30], [6, 52], [-8, 76], [4, 98], [-4, 124]], 2, 150 + 100 * Math.sin(b.anim_t * 9));
}

function bs_drawBellwarden(b, cam) {
  const fy = b.floor_y, bx = b.bell_x - cam, bottom = b.bellBottom(), axleY = bottom - 126;
  const st = b.state, t = b.state_t, I = BSA, age = bs_phaseAge(b);
  if (st === 'intro') glowAdd(b.rect.centerx - cam, fy - 20, 200, [60, 70, 110], 0.4 + 0.6 * clamp01(t / 1.4));   // moonlit uplight
  // chains from the vault (one cached strip blit each); they glow in phase 2
  const ch = bs_chainStrip(b.phase2);
  if (b.bell_state !== 'down') {
    const L = Math.min(640, axleY - 12 + 14);
    if (L > 0) for (const cx of [bx - 46, bx + 46]) G.drawImage(ch.cv, 0, (640 - L) * 2, ch.cv.width, L * 2, cx - 7, -14, 14, L);
    if (b.phase2) for (const cx of [bx - 46, bx + 46]) glowAdd(cx, axleY - 40, 40, [110, 60, 20], 0.5 + 0.3 * Math.sin(b.anim_t * 5));
  } else {
    for (const cx of [bx - 46, bx + 46]) G.drawImage(ch.cv, 0, 0, ch.cv.width, 120, cx - 7 + Math.sin(b.anim_t * 2) * 2, -4, 14, 60);
  }
  // telegraph: concentric gold rings on each counted swing / before each Dissonance toll (30% a)
  const ringOn = st === 'toll_windup' || b.flashT > 0;
  if (ringOn) {
    const ph = st === 'toll_windup' ? (t % 0.55) / 0.55 : 1 - b.flashT / BS_FLASH, cy = bottom - 62;
    for (let i = 0; i < 3; i++) {
      const u = (ph + i / 3) % 1, r = 70 + u * 90, a = 77 * (1 - u) + 20;
      arc(I.GOLD, bx - r, cy - r, r * 2, r * 2, -0.7, 0.7, 3, a); arc(I.GOLD, bx - r, cy - r, r * 2, r * 2, Math.PI - 0.7, Math.PI + 0.7, 3, a);
    }
  }
  G.save(); G.translate(bx, axleY);
  G.rotate(b.bell_state === 'hang' ? b.bell_angle : b.bell_state === 'fall' ? 0.18 * clamp01(b.bell_t / 0.35) : b.bell_state === 'down' ? 0.08 + 0.1 * Math.exp(-4 * b.bell_t) * Math.cos(13 * b.bell_t) : 0.08 * (1 - clamp01(b.bell_t / 0.6)));
  if (b.bell_glow > 0.1) glowAdd(0, 90, 90 + 60 * b.bell_glow, b.flashT > 0 ? [120, 120, 130] : [80, 66, 36], b.bell_glow);
  bs_drawBellBody(b, b.flash > 0 && b.state === 'stunned');
  const clap = [-b.bell_angle * 60, 132];
  line(I.OUT, [0, 60], clap, 7); line(I.IRON, [0, 60], clap, 4);
  circle(I.OUT, clap[0], clap[1], 10); circle(I.IRON_L, clap[0], clap[1], 8); circle(I.IRON, clap[0] - 2, clap[1] - 2, 4);
  G.restore();
  if (st === 'toll_windup' || st === 'toll') {
    for (let i = 0; i < b.toll_n; i++) {
      const lit = st === 'toll' ? i >= b.toll_done : i < b.toll_done;
      const px = bx + (i - (b.toll_n - 1) / 2) * 20, py = bottom + 22;
      if (lit) glowAlpha(px, py, 14, BS.GOLD, 120);
      circle(I.OUT, px, py, 6.5); circle(lit ? BS.SOUND : BS.BRONZE_DARK, px, py, 5);
    }
  }
  bs_drawPriest(b, cam);
  bs_phaseFx(bx, bottom - 60, age, [210, 200, 255], [90, 80, 130]);
  if (st === 'stunned') bs_label('WEAK', b.rect.centerx - cam, fy - 150 * bs_artK('priest') - 16);
}

/** Robe sprite (local: floor at the priest's centre, facing +x). kneel lowers the shoulders; torn = phase 2. */
function bs_paintRobe(kneel, torn) {
  const I = BSA, top = -112 + kneel;
  bs_fo([[-12, top + 30], [-30, -34], [-52, -4], [-62, 2], [-14, 2]], I.ROBE_D);                       // train
  const hem = [];
  for (let i = 0; i <= 10; i++) { const x = 38 - i * 8; hem.push([x, 2 - (torn ? (i % 2 ? 12 + hh(i) * 10 : 0) : (i % 2 ? 3 : 0))]); }
  const robe = [[-17, top], [15, top], [22, top + 30], [30, -40]].concat(hem).concat([[-34, -40], [-24, top + 30]]);
  bs_fo(robe, I.ROBE);
  bs_clip(robe, () => {
    poly(I.ROBE_D, [[-70, top - 10], [-3, top - 10], [-9, 10], [-70, 10]], 0, 190);
    for (const x of [-26, -14, 20, 28]) bs_curve(x < 0 ? I.OUT : I.ROBE_D, [[x * 0.5, top + 26], [x * 0.85, -60], [x, 2]], 2, 150);
    poly(I.CRIMSON, [[5, top + 14], [14, top + 14], [24, 4], [6, 4]]);
    poly(I.CRIMSON_D, [[5, top + 14], [8, top + 14], [10, 4], [6, 4]]);
    for (let y = top + 30; y < -6; y += 16) { rect(I.GOLD_D, 10, y, 6, 2); rect(I.GOLD, 12, y - 3, 2, 8); }   // stole crosses
    for (const [x0, x1] of [[2, 4], [17, 26]]) {                                                              // ermine front edges
      poly(I.ERMINE, [[x0, top + 12], [x0 + 5, top + 12], [x1 + 5, 4], [x1, 4]]);
      for (let y = top + 20; y < -4; y += 12) { const u = (y - top) / (-top); rect(I.OUT, x0 + (x1 - x0) * u + 1.5, y, 2, 3.5); }
    }
    rect(I.ERMINE, -80, -11, 160, 12); for (let x = -60; x < 44; x += 9) rect(I.OUT, x, -7, 2, 3.5);        // ermine hem
    rect(I.ERMINE_D, -80, -11, 60, 12, 0, 0, 120);
    line(I.ROBE_L, [15, top + 4], [36, 0], 2, 200);                                                         // lit edge
    if (torn) {
      bs_fo([[-22, -70], [-12, -80], [-6, -56], [-16, -40]], I.CHAR, 1);
      for (let i = 0; i < 3; i++) line(I.BONE_S, [-19, -70 + i * 9], [-9, -72 + i * 9], 2);
      lines(I.MAGMA, false, hem, 1.4, 160);
    }
  });
  // rope belt, hanging chain with small bells
  line(I.OUT, [-26, -66 + kneel * 0.5], [26, -66 + kneel * 0.5], 5); line(I.GOLD_D, [-26, -66 + kneel * 0.5], [26, -66 + kneel * 0.5], 2.5);
  bs_chain(-18, -64 + kneel * 0.5, -22, -24 + kneel * 0.3, 0, false);
  bs_fo([[-26, -24 + kneel * 0.3], [-18, -24 + kneel * 0.3], [-15, -14 + kneel * 0.3], [-29, -14 + kneel * 0.3]], I.BRONZE, 1.2);
  // ermine mozzetta over the shoulders
  const cape = [[-22, top + 2], [20, top + 2], [27, top + 26], [12, top + 36], [-8, top + 36], [-27, top + 24]];
  bs_fo(cape, I.ERMINE);
  bs_clip(cape, () => { rect(I.ERMINE_D, -40, top, 32, 40, 0, 0, 200); for (let i = 0; i < 8; i++) rect(I.OUT, -20 + i * 5.4, top + 12 + (i % 2) * 9, 2, 3.5); });
  rect(I.GOLD, -3, top + 6, 6, 6, 0, 1);
}
/** Head sprite (local: skull centre, facing +x): tall mitre with orphreys, long skull, deep sockets. */
function bs_paintHead() {
  const I = BSA;
  bs_fo([[-14, 2], [-10, 2], [-8, 26], [-15, 26]], I.CRIMSON, 1.2);                                 // lappet
  const mitre = [[-14, -6], [-13, -22], [-6, -42], [1, -52], [8, -42], [15, -22], [15, -6]];
  bs_fo(mitre, I.ROBE_D);
  bs_clip(mitre, () => { rect(I.GOLD, -20, -24, 40, 3); rect(I.GOLD, -1, -52, 3, 30); rect(I.ROBE, 4, -52, 14, 50, 0, 0, 120); });
  rect(I.GOLD, -5, -38, 11, 2.4); rect(I.GOLD, -0.5, -42, 2.4, 10);
  const sk = [[-11, -12], [-8, -20], [0, -23], [9, -20], [12, -10], [10, 4], [5, 13], [-4, 13], [-10, 4]];
  bs_fo(sk, I.BONE, 1.6);
  bs_clip(sk, () => { rect(I.BONE_S, -14, -24, 8, 40, 0, 0, 220); rect(I.BONE_D, -14, 6, 30, 10, 0, 0, 150); });
  ellipse(BS.SOCKET, -8, -10, 7, 8); ellipse(BS.SOCKET, 1.5, -10, 7, 8);
  poly(BS.SOCKET, [[0, -1], [3, -1], [1.5, 3]]);
  line(I.BONE_D, [-7, 8], [8, 8], 1.2);
}
/** The Bellwarden himself: towering hunched keeper in a choir robe with ermine, mitre and crozier. */
function bs_drawPriest(b, cam, bake) {
  const I = BSA, st = b.state, t = b.state_t, f = b.facing >= 0 ? 1 : -1, fy = b.floor_y, T = b.anim_t;
  const x = b.rect.centerx - cam, fl = b.flash > 0, S = bake ? 1 : bs_artK('priest');
  const kneel = st === 'stunned' ? 34 : 0;
  const drop = ea2_blend('kneel', kneel), sway = ea2_blend('sway', st === 'stunned' ? 0 : st === 'staff' ? 9 * f * easeOut(clamp01(t / 0.16)) : st === 'staff_windup' ? -7 * f * easeOut(clamp01(t / 0.4)) : Math.sin(T * 1.7) * 2.5);
  if (!bake) ellipse([0, 0, 0], x - 40 * S, fy - 7, 80 * S, 14, 0, 120);
  G.save();
  if (S !== 1) { G.translate(x, fy); G.scale(S, S); G.translate(-x, -fy); }   // art only: rect stays 40x120
  if (st === 'intro') {
    const k = easeOut(clamp01((t - 0.2) / 1.2));
    G.beginPath(); G.rect(x - 160, -50, 320, fy + 50); G.clip(); G.translate(0, (1 - k) * 170);
  }
  const top = fy - 112 + drop, sx = x + sway;
  const rk = 'bRobe' + kneel + (b.phase2 ? 't' : ''), robe = bs_spr(rk, -66, -120, 120, 126, () => bs_paintRobe(kneel, b.phase2));
  G.save(); G.translate(x, fy); G.transform(1, 0, -sway / 112, 1, 0, 0); G.scale(f, (112 - drop) / (112 - kneel));
  bs_blit(robe, 0, 0);
  if (fl) bs_blit(bs_white(rk, robe), 0, 0, 0.7);
  G.restore();
  const sleeve = fl ? [255, 241, 214] : I.ROBE;
  const shF = [sx + f * 12, top + 10], shB = [sx - f * 12, top + 10];
  let aF = [70, 160], aB = [110, 30], staffAng = 90, beat = 0;
  if (st === 'toll_windup' || st === 'toll' || st === 'dissonance') {
    beat = Math.sin(T * (st === 'dissonance' ? 17 : 11.4)) * 22;
    aF = [-55 + beat, -80 + beat]; aB = [-125 - beat, -100 - beat];
  } else if (st === 'hands_windup' || st === 'hands') { aF = [30, 55]; aB = [150, 125]; }
  else if (st === 'staff_windup') { aF = [-120, -150]; staffAng = -150 + 20 * Math.sin(T * 30) * clamp01(t / 0.5); }
  else if (st === 'staff') { const k = clamp01(t / 0.16); aF = [-120 + 140 * k, -150 + 160 * k]; staffAng = -150 + 165 * k; }
  else if (st === 'stunned') { aF = [95, 90]; aB = [85, 92]; staffAng = 165; }
  else if (st === 'intro') { aF = [-60, -90]; aB = [-120, -90]; }
  aF = bs_pose('aF', aF); aB = bs_pose('aB', aB);
  const was = ea2_cur && ea2_cur.ea2.ch.staff;                       // the crozier turns the short way round
  staffAng = ea2_blend('staff', was ? staffAng + 360 * Math.round((was.v - staffAng) / 360) : staffAng);
  const arm = (sh, a) => {
    const el = pt(sh, a[0], 26, f), hd = pt(el, a[1], 24, f), cuff = pt(el, a[1], 17, f);
    line(I.OUT, sh, el, 12, undefined, 'round'); line(I.OUT, el, cuff, 14, undefined, 'round');
    line(sleeve, sh, el, 8, undefined, 'round'); line(sleeve, el, cuff, 10, undefined, 'round');
    circle(I.OUT, cuff[0], cuff[1], 6); circle(I.ERMINE, cuff[0], cuff[1], 4.6);
    circle(I.OUT, hd[0], hd[1], 4.2); circle(I.BONE, hd[0], hd[1], 3);
    for (let i = -1; i <= 1; i++) line(I.BONE, hd, pt(hd, a[1] + i * 25, 7, f), 1.4);
    return hd;
  };
  arm(shB, aB);
  const hand = arm(shF, aF);
  // crozier: dark shaft with gold bands, gold crook carrying a little bell
  const sTop = pt(hand, staffAng, -64, f), sBot = pt(hand, staffAng, 76, f);
  line(I.OUT, sBot, sTop, 6); line([86, 60, 44], sBot, sTop, 3.2);
  for (const u of [0.2, 0.55]) { const p = [sBot[0] + (sTop[0] - sBot[0]) * u, sBot[1] + (sTop[1] - sBot[1]) * u]; circle(I.GOLD, p[0], p[1], 2.6); }
  const hk = pt(sTop, staffAng - 90, 11, f), cc = [(sTop[0] + hk[0]) / 2, (sTop[1] + hk[1]) / 2];
  circle(I.OUT, cc[0], cc[1], 9, 4.5); circle(I.GOLD, cc[0], cc[1], 8, 2.4);
  bs_fo([[hk[0] - 3, hk[1] + 2], [hk[0] + 3, hk[1] + 2], [hk[0] + 5, hk[1] + 11], [hk[0] - 5, hk[1] + 11]], I.BRONZE, 1.2);
  if (st === 'staff_windup') {                                      // glint at the strike point
    const k = clamp01(t / 0.5);
    glowAlpha(cc[0], cc[1], 10 + 8 * k, I.TELE, 150);
    line([255, 241, 214], [cc[0] - 8 * k, cc[1]], [cc[0] + 8 * k, cc[1]], 1.5, 230); line([255, 241, 214], [cc[0], cc[1] - 8 * k], [cc[0], cc[1] + 8 * k], 1.5, 230);
  }
  if (st === 'staff' && t < 0.2) {                                  // the sweep arc matches staffBox: unscaled
    const c = [x, fy - 40];
    G.save(); G.translate(x, fy); G.scale(1 / S, 1 / S); G.translate(-x, -fy);
    arc(BS.EYE_W, c[0] - 120, c[1] - 60, 240, 120, f > 0 ? -0.6 : Math.PI - 0.3, f > 0 ? 0.3 : Math.PI + 0.6, 4, 180);
    G.restore();
  }
  // neck and head
  const bow = ea2_blend('bow', st === 'stunned' ? 10 : st.endsWith('_windup') ? -3 : st === 'staff' ? 6 : 0);
  const hx = sx + sway * 0.6 + f * (6 + bow * 0.6), hy = top - 24 + bow;
  line(I.OUT, [sx, top + 2], [hx, hy + 10], 5); line(I.BONE_S, [sx, top + 2], [hx, hy + 10], 3);
  const head = bs_spr('bHead', -22, -56, 44, 86, bs_paintHead);
  G.save(); G.translate(hx, hy); G.scale(f, 1);
  bs_blit(head, 0, 0);
  if (fl) bs_blit(bs_white('bHead', head), 0, 0, 0.7);
  // expression: eyes + choir mouth (white = normal, orange = heavy)
  let eyeC = I.MOON, glow = false, eyeR = 2, mouthH = 3 + Math.sin(T * 3) * 1.2;
  if (st === 'toll_windup' || st === 'staff_windup' || st === 'dissonance') { eyeC = st === 'staff_windup' ? BS.EYE_W : BS.EYE_O; glow = true; mouthH = 8; }
  else if (st === 'hands_windup' || st === 'hands') { eyeC = BS.EYE_W; glow = st === 'hands_windup'; mouthH = 6; }
  else if (st === 'toll') { eyeC = BS.EYE_O; mouthH = 9; }
  else if (st === 'stunned') { eyeC = [90, 70, 80]; eyeR = 1; mouthH = 5; }
  else if (st === 'intro') eyeC = lerpCol([40, 30, 40], I.MOON, clamp01(t / 1.4));
  else if (b.phase2) { eyeC = [255, 80, 90]; mouthH = 7 + Math.sin(T * 8) * 2; }
  mouthH = ea2_blend('mouth', mouthH);
  if (!glow && st !== 'stunned') glowAlpha(-1, -6, 9, eyeC, 60);
  bs_eye(-4.5, -6, eyeC, eyeR, glow); bs_eye(5, -6, eyeC, eyeR, glow);
  ellipse(BS.SOCKET, -3, 4, 7, Math.max(2, mouthH));
  if (b.phase2) lines(BS.SOCKET, false, [[-6, -22], [-2, -15], [-5, -9], [-1, -3]], 2);
  G.restore();
  if (b.phase2 && st !== 'stunned') for (let i = 0; i < 3; i++) {   // embers leaking from the torn robe
    const u = _artMod(T * 0.6 + i / 3, 1);
    circle(BS.EMBER, x - f * 14 + Math.sin(T * 3 + i) * 4, fy - 60 - u * 70, 1.4, 0, 220 * (1 - u));
  }
  G.restore();
}

// ================================================================ Boss 2: Mother of Cinders (Ember Root)
/** A colossal burning root-heart grown into the right wall. Root Lash (travelling root line, red
 *  telegraph), Cinder Fall (columns with telegraph rings), Heartbeat ("!" grab: pulses pull the
 *  player toward the heart, then the red zone bursts), Summon (2 Ash Wisps, at most twice per phase),
 *  Reach (a root hand follows you, then falls: strike it while it lies there), Thorns when you lean on her.
 *  Phase 2 (<50%): the heart splits; its core is exposed (x2) during and after each Root Lash, which now comes
 *  back from the wall; Shroud (cinders everywhere but in one lane, twice); memories of the first two bosses.
 *  Phase 3 (<20%): the lullaby (boss_plus.js), then the same at 85% of the time, one more pass or lane each. */
class bs_EmberRoot {
  constructor(x, yBottom, depth) {
    this.kind = 'ember_root'; this.bs_boss = true;
    this.boss_name = 'Mother of Cinders';
    this.room_w = Math.max(900, Math.round(x + 420));
    this.depth = depth;
    this.max_hp = this.hp = Math.trunc(tune.bs_root_hp * (1 + tune.boss_hp_per_depth * Math.max(0, depth - 3)));
    this.souls = Math.trunc(tune.boss_souls * (1 + 0.5 * (depth - 1)));
    this.dmg = 1 + tune.enemy_dmg_per_depth * (depth - 1);
    this.floor_y = yBottom; this.W = 220; this.H = 330;
    this.rect = new R(0, Math.trunc(yBottom - this.H), this.W, this.H);
    this.facing = -1;
    this.state = 'intro'; this.state_t = 0; this.flash = 0; this.anim_t = 0;
    this.phase = 1; this.last = null; this.summons = { 1: 0, 2: 0, 3: 0 };
    this.exposed = 0; this.beat = 0; this.beatT = 0; this.lash2 = false; this.crashT = 0;
    this.bs_layout();
  }
  get alive() { return this.hp > 0; }
  setState(s) { this.state = s; this.state_t = 0; }
  bs_layout() { this.rect.x = this.room_w - this.W - 10; this.laid_w = this.room_w; }
  figCenter() { return this.rect.x + 70; }
  heartPos() { return [this.rect.x + 74, this.floor_y - 150]; }
  get k() { return this.phase >= 3 ? 0.85 : 1; }          // pattern speed-up (telegraph floor: 85%)
  takeHit(dmg, fromX) {
    if (this.state === 'intro') return false;
    if (this.exposed > 0) dmg *= tune.bs_weak_mult;
    this.hp -= Math.trunc(dmg);
    this.flash = 0.1;
    return this.hp <= 0;
  }
  update(dt, solids, player, world) {
    if (this.laid_w !== this.room_w) this.bs_layout();
    this.anim_t += dt; this.state_t += dt; this.flash = Math.max(0, this.flash - dt);
    this.crashT = Math.max(0, this.crashT - dt);
    const st = this.state, t = this.state_t, k = this.k, [hx, hy] = this.heartPos();
    // resting heartbeat (cosmetic) — faster with each phase
    this.beatT += dt * (0.9 + 0.35 * this.phase);
    this.beat = Math.max(0, Math.sin(this.beatT * Math.PI * 2)) ** 6;
    if (this.exposed > 0 && !(st === 'lash')) this.exposed = Math.max(0, this.exposed - dt);
    if (this.phase === 1 && this.hp <= this.max_hp * 0.5) {
      this.phase = 2; world.addShake(16); world.sfx('bs_roar');
      world.particles.burst(hx, hy, BS.EMBER, 50, 360, 0.9, 4);
    } else if (this.phase === 2 && this.hp <= this.max_hp * 0.2) {
      this.phase = 3; world.addShake(16); world.sfx('bs_roar');
      world.particles.burst(hx, hy - 100, BS.EMBER_HOT, 60, 420, 1.0, 4);
    }
    if (st === 'intro') {
      if (vrand() < 0.4) world.particles.p.push([vuniform(this.rect.x - 200, this.rect.right), 0, 0, vuniform(40, 120), 1.2, 1.2, [80, 70, 80], 3, 200]);
      if (t > 0.9 && t - dt <= 0.9) { world.addShake(10); world.sfx('bs_roar'); }
      if (t > bs_introTime()) this.setState('idle');
    } else if (st === 'idle') {
      if (t > bp_pace(this, 'idle') && !bp_out(world, bp_AshTide)) { // nothing new starts while her floor burns: one ledge must stay enough
        const opts = ['rain', 'heart'], busy = bp_out(world, bp_Memory) || bp_out(world, bp_Firing);
        if (!busy) { opts.push('lash', 'tide', 'reach', 'reach'); if (this.phase >= 2) opts.push('memory', 'shroud', 'shroud'); }
        const wisps = world.enemies.filter(e => e.bs_summoned && e.alive).length;
        if (this.summons[this.phase] < tune.bs_summons_per_phase && wisps === 0 && rng() < 0.45) opts.push('summon', 'summon');
        let atk = rngChoice(opts.filter(a => a !== this.last));
        this.sinceLash = (this.sinceLash || 0) + 1; if (this.sinceLash >= tune.bp_lash_every) atk = 'lash'; // her heart is never hidden for long
        if (atk === 'lash') { this.sinceLash = 0; if (busy) { this.state_t = 0; this.sinceLash = tune.bp_lash_every; return; } } // the lash needs the floor free: you jump it
        if (this.close > tune.bp_thorn_near && !busy && atk !== 'lash') atk = 'thorns'; // she does not let you lean on her
        this.last = atk; this.setState(atk + '_windup');
      }
    } else if (st === 'lash_windup') {
      if (vrand() < 0.5) world.particles.burst(this.rect.x + vuniform(-30, 10), this.floor_y - 4, BS.BARK_LIGHT, 1, 120, 0.4, 3);
      if (t > 0.7 * k) {
        this.spawnLash(world); this.lashN = 1; this.setState('lash');
      }
    } else if (st === 'lash') {
      const L = this.lashRef;
      if (this.phase >= 2 && t > Math.max(BS_AREA_MIN, tune.bs_root_tele * k) + 0.4) this.exposed = tune.bs_core_window;
      // from her second phase on the roots turn at the wall and come back; in the last they run out once more
      if (L && this.lashN < this.phase && L.t > L.xs.length * L.seg / L.speed) { this.lashN++; this.spawnLash(world, this.lashN % 2 === 0); }
      else if (!L || !L.alive || t > 8) this.setState(this.phase >= 2 ? 'exposed' : 'recover');
    } else if (st === 'exposed') {
      if (t > (this.long || tune.bs_core_window)) { this.long = 0; this.setState('recover'); }
    } else if (st === 'rain_windup') {
      if (t > 0.6 * k) {
        const n = this.phase >= 3 ? 7 : 5, xs = [clamp(player.rect.centerx, 50, this.rect.x - 40)];
        for (let i = 1; i < n; i++) xs.push(rngInt(50, Math.max(60, this.rect.x - 40)));
        xs.forEach((x, i) => world.projectiles.push(new bs_CinderFall(this, x, this.floor_y, Math.trunc(20 * this.dmg), i * 0.16 * k, Math.max(BS_AREA_MIN, 0.8 * k))));
        world.sfx('bs_roar');
        this.setState('rain');
      }
    } else if (st === 'rain') {
      if (t > 1.6) this.setState('recover');
    } else if (st === 'heart_windup') {
      if (t > 0.85 * k) { this.setState('heart'); this.pulseN = 0; }
    } else if (st === 'heart') {
      const per = 0.8 * k, i = Math.floor(t / per), ph = t - i * per;
      if (i < 3) {
        if (i >= this.pulseN) {
          this.pulseN = i + 1; world.addShake(6);
          if (this.phase >= 2) world.projectiles.push(new bs_CinderFall(this, clamp(player.rect.centerx, 50, this.rect.x - 30), this.floor_y, Math.trunc(20 * this.dmg), 0, 0.8)); // a cinder on every beat: keep walking
          world.sfx('bs_heart'); world.particles.burst(hx, hy, BS.EMBER, 16, 260, 0.5, 3); }
        if (ph < per * 0.6 && !player.dead) this.pull(player, solids, tune.bs_heart_pull * dt);
      } else {
        // the burst: the red zone in front of the heart erupts
        this.crashT = 0.4; world.addShake(16); world.sfx('bs_burst');
        const zone = new R(this.rect.x - tune.bs_heart_zone, this.floor_y - 120, tune.bs_heart_zone + 20, 120);
        world.particles.line(zone.x, this.rect.x, this.floor_y, BS.EMBER, 40);
        if (zone.colliderect(player.rect)) bs_hit(world, player, 30 * this.dmg, this.rect.right);
        this.setState('recover');
      }
    } else if (st === 'tide_windup') {
      if (t > 0.3) { this.spawnTide(player, world); this.setState('tide'); }
    } else if (st === 'tide') {
      if (t > (this.phase >= 2 ? 0.8 : tune.bp_tide_tele + 0.4)) this.setState('recover'); // later she does not wait for her own fire
    } else if (st === 'memory_windup') {
      if (t > 0.5 * k) {
        this.remember = this.remember === 'bell' ? 'kiln' : 'bell';
        world.projectiles.push(new bp_Memory(this, this.remember)); world.sfx('bs_roar');
        this.setState('memory');
      }
    } else if (st === 'memory') {
      if (t > 1.6) this.setState('recover');
    } else if (st === 'thorns_windup') {
      if (t > 0.3) {                                          // the floor at her foot bursts, all at once
        world.projectiles.push(new bs_RootLash(this, this.rect.x - 4, this.rect.x - 4 - 44 * 4, this.floor_y, Math.trunc(20 * this.dmg), 4000, BS_AREA_MIN)); world.sfx('bs_crack'); this.close = 0;
        this.setState('thorns');
      }
    } else if (st === 'thorns') {
      if (t > 0.55) this.setState('idle');
    } else if (st === 'reach_windup') {
      if (t > 0.3) { this.reachN = 0; this.setState('reach'); }
    } else if (st === 'reach') {
      const n = Math.min(3, this.phase);
      if (this.reachN < n && t > this.reachN * tune.bp_reach_gap) { this.reachN++; world.projectiles.push(new bp_Reach(this, player.rect.centerx, this.phase >= 2)); }
      if (t > (n - 1) * tune.bp_reach_gap + tune.bp_reach_track + tune.bp_reach_hold + 0.5) this.setState('recover');
    } else if (st === 'shroud_windup') {
      if (t > 0.3) { this.setState('shroud'); world.sfx('bs_roar'); world.projectiles.push(new bp_Shroud(this, 10, this.rect.x, this.phase, player.rect.centerx)); }
    } else if (st === 'shroud') {
      if (t > tune.bp_shroud_tele + (this.phase - 1) * tune.bp_shroud_gap) this.setState('recover');
    } else if (st === 'lull') {
      bp_lullaby(this, t, dt, player, world);
    } else if (st === 'summon_windup') {
      if (vrand() < 0.6) world.particles.p.push([hx + vuniform(-20, 20), hy, vuniform(-160, -60), vuniform(-200, -60), 0.6, 0.6, BS.EMBER, 4, 0]);
      if (t > 0.9) {
        this.summons[this.phase]++;
        for (const [ox, oy] of [[-150, -230], [-320, -190]]) {
          const x = clamp(this.rect.x + ox, 60, this.room_w - 60);
          const w = makeEnemy('wisp', x, this.floor_y + oy, this.depth);
          w.bs_summoned = true; world.enemies.push(w);
          world.particles.burst(x, this.floor_y + oy - 12, BS.EMBER, 20, 200, 0.6, 3);
        }
        world.sfx('bs_summon'); this.setState('recover');
      }
    } else if (st === 'recover') {
      if (t > bp_pace(this, 'rest')) this.setState('idle');
    }
    this.close = player.rect.right > this.rect.x - 90 && this.exposed <= 0 ? (this.close || 0) + dt : Math.max(0, (this.close || 0) - dt * 2);
    bs_pushOut(this.rect, player);
  }
  /** The floor will burn, and so will one ledge: never the only one the player can reach in time. */
  spawnTide(player, world) {
    world.projectiles.push(new bp_AshTide(this, 0, this.rect.x)); world.sfx('bs_roar');
    const L = (world.room.platforms || []).filter(p => p.right < this.rect.x); if (L.length < 2) return;
    const far = p => Math.max(0, p.x - player.rect.right, player.rect.x - p.right), ok = L.filter(p => L.some(q => q !== p && far(q) <= tune.bp_tide_reach));
    if (!ok.length) return;
    const p = rngChoice(ok);
    for (const x of [p.x + p.w * 0.25, p.x + p.w * 0.75]) world.projectiles.push(new bs_CinderFall(this, x, p.y, Math.trunc(18 * this.dmg), 0, tune.bp_tide_tele + 0.15));
  }
  /** Roots run along the floor away from her, or (back) from the far wall home to her. */
  spawnLash(world, back = false) {
    const spd = tune.bs_root_lash_speed * (this.phase >= 3 ? 1.15 : 1);
    this.lashRef = new bs_RootLash(this, back ? 30 : this.rect.x - 8, back ? this.rect.x - 8 : 30, this.floor_y, Math.trunc(24 * this.dmg), spd, Math.max(BS_AREA_MIN, tune.bs_root_tele * this.k));
    world.projectiles.push(this.lashRef); world.sfx('bs_roar'); world.addShake(8);
  }
  /** Drag the player toward the heart without pushing them through a solid. */
  pull(player, solids, dx) {
    const old = player.pos.x;
    player.pos.x += dx; player.rect.x = Math.round(player.pos.x);
    for (const s of solids) if (player.rect.colliderect(s)) { player.pos.x = old; player.rect.x = Math.round(old); return; }
  }
  draw(cam) { bs_drawEmberRoot(this, cam); }
}

/** Root-mass sprite, local origin (rect.x, 0): ceiling roots, back tangle, trunk, floor roots,
 *  ribcage around the heart, skeletal remains and ember flowers. Cached once at 2x. */
function bs_paintRootMass(fy) {
  const I = BSA, hx = 74, hy = fy - 150;
  for (let i = 0; i < 5; i++) bs_root(bs_wave(80, fy - 60 - i * 50, -160 - i * 60, fy - 280 - i * 40, 12, 14, 5, i, -30), 26 - i * 2, 4, [44, 28, 22]);   // back tangle
  const flowers = [];
  for (let i = 0; i < 4; i++) {                                                     // ceiling roots
    const pts = bs_wave(110 + i * 6, 14 + i * 26, -320 - i * 60, -24 + i * 18, 14, 14 + i * 3, 6 + i, i * 1.7, i % 2 ? 26 : -12);
    bs_root(pts, 42 - i * 6, 5, I.WOOD, i % 2 ? 0 : 0.45);
    for (const s of [4, 8, 11]) {                                                    // hanging tendrils
      const [x, y] = pts[s], len = 40 + hh(i * 9 + s) * 70;
      bs_root(bs_wave(x, y, x - 10 + hh(s + i) * 20, y + len, 6, 4, 4, s, 0), 8 - i, 1.5, I.WOOD);
      if (hh(i * 5 + s) < 0.6) flowers.push([x - 10 + hh(s + i) * 20, y + len, 4.5]);
    }
  }
  // trunk grown into the wall
  const mass = [[300, -40], [102, -40], [120, 40], [80, 110], [40, fy - 330], [16, fy - 262], [26, fy - 186], [-2, fy - 116], [-24, fy - 46], [-74, fy + 4], [300, fy + 4]];
  bs_fo(mass, I.WOOD, 2.5);
  bs_clip(mass, () => {
    rect(I.WOOD_D, 150, -40, 160, fy + 60, 0, 0, 200);
    for (let i = 0; i < 10; i++) {
      const x = 20 + i * 27, pts = []; for (let y = -40; y <= fy; y += 40) pts.push([x + Math.sin(y * 0.02 + i) * 9 + (y > fy - 120 ? -(y - fy + 120) * 0.3 : 0), y]);
      bs_curve(I.CHAR, pts, 4, 200); bs_curve(I.WOOD_L, pts.map(([a, b]) => [a + 4, b]), 1.5, 120);
    }
    for (let i = 0; i < 9; i++) ellipse(I.CHAR, 20 + hh(i * 4) * 240, hh(i * 7) * fy, 30 + hh(i) * 40, 20 + hh(i + 3) * 50, 0, 150);
    for (let i = 0; i < 4; i++) { const c = bs_wave(30 + i * 50, 40 + i * 70, 60 + i * 50, 200 + i * 70, 6, 10, 9, i, 0); bs_curve(I.MAGMA_D, c, 4, 220); bs_curve(I.MAGMA, c, 1.5, 230); }
  });
  lines(I.WOOD_L, false, mass.slice(2, 10).map(([x, y]) => [x + 3, y]), 2, 170);
  // floor roots hugging the ground
  for (let i = 0; i < 5; i++) {
    const pts = bs_wave(20 + i * 10, fy - 20 - i * 6, -200 - i * 60, fy - 4, 14, 5 + i, 7 + i, i * 2.1, -8 - i * 3);
    bs_root(pts, 46 - i * 7, 5, i % 2 ? [52, 32, 24] : I.WOOD, i === 0 ? 0.5 : 0);
    if (i % 2 === 0) flowers.push([pts[7][0], pts[7][1] - 10, 5]);
  }
  // skeletal remains tangled in the roots
  for (const [sx, sy, r] of [[-150, fy - 16, 9], [-62, fy - 30, 8], [-300, fy - 10, 7]]) {
    ellipse(I.OUT, sx - r - 1.5, sy - r - 1.5, 2 * r + 3, 1.8 * r + 3); ellipse(I.BONE_S, sx - r, sy - r, 2 * r, 1.8 * r);
    ellipse(BS.SOCKET, sx - r * 0.6, sy - r * 0.3, r * 0.55, r * 0.6); ellipse(BS.SOCKET, sx + r * 0.1, sy - r * 0.3, r * 0.55, r * 0.6);
  }
  for (const [x0, y0, x1, y1] of [[-240, fy - 8, -200, fy - 18], [-110, fy - 6, -80, fy - 20], [-380, fy - 4, -350, fy - 12]]) { line(I.OUT, [x0, y0], [x1, y1], 6, undefined, 'round'); line(I.BONE_S, [x0, y0], [x1, y1], 3.5, undefined, 'round'); }
  // ribcage around the heart: a spine and curved ribs
  for (let y = hy - 90; y <= hy + 80; y += 14) { ellipse(I.OUT, hx + 54, y - 6, 18, 13); ellipse(I.BONE_S, hx + 55.5, y - 4.5, 15, 10); }
  for (let i = 0; i < 5; i++) {
    const y = hy - 70 + i * 32, rib = []; for (let k = 0; k <= 8; k++) { const a = -0.3 + k / 8 * 2.4; rib.push([hx + 62 - Math.sin(a) * (66 - i * 4) * 1.1, y + (1 - Math.cos(a)) * 16 - 10]); }
    bs_curve(I.OUT, rib, 8, 255); bs_curve(I.BONE_S, rib, 5, 255); bs_curve(I.BONE, rib.slice(0, 5), 1.5, 200);
  }
  for (const [x, y, r] of flowers.concat([[130, 60, 6], [40, fy - 300, 5], [180, fy - 60, 6], [-30, fy - 60, 4], [140, fy - 220, 5]])) bs_flower(x, y, r, Math.trunc(x * 3 + y));
}
/** Ember veins from the heart (local: heart centre). Blitted with the heartbeat as alpha. */
function bs_paintVeins() {
  const V = [[[0, 0], [40, -60], [30, -140], [70, -230]], [[10, 10], [70, 40], [120, 20], [180, 60]], [[-10, 20], [-20, 80], [-50, 140]],
    [[20, -20], [90, -90], [130, -200], [150, -300]], [[0, 30], [40, 90], [100, 140]], [[-20, -30], [-60, -90], [-40, -170]]];
  for (const v of V) { bs_curve([120, 40, 20], v, 7, 220); bs_curve(BSA.MAGMA, v, 3, 240); bs_curve(BSA.MAGMA_HOT, v.slice(0, 3), 1.2, 220); }
}
/** Floor-root glow overlay for the Root Lash telegraph (local: rect.x, 0). */
function bs_paintRootGlow(fy) {
  for (let i = 0; i < 5; i++) {
    const pts = bs_wave(20 + i * 10, fy - 20 - i * 6, -200 - i * 60, fy - 4, 14, 5 + i, 7 + i, i * 2.1, -8 - i * 3);
    bs_curve(BSA.MAGMA, pts, 7 - i, 200); bs_curve(BSA.MAGMA_HOT, pts, 2.5, 255);
  }
}
const BS_CROWN = [];
for (let i = 0; i < 11; i++) { const a = (-168 + i * 15.6) * Math.PI / 180, L = 70 + hh(i * 13) * 60; BS_CROWN.push([Math.cos(a) * 46, -40 + Math.sin(a) * 40, Math.cos(a) * (46 + L), -40 + Math.sin(a) * (40 + L) - L * 0.3, i]); }
/** Face sprite (local: face centre): crown of burnt branches, the great skull grown over with bark. */
function bs_paintFace(p2) {
  const I = BSA;
  for (const [x0, y0, x1, y1, i] of BS_CROWN) {
    const pts = bs_wave(x0, y0, x1, y1, 8, 6, 5, i, 0);
    bs_root(pts, 16 - (i % 3) * 2, 2.5, i % 2 ? [48, 30, 22] : I.WOOD, p2 ? 0.6 : 0);
    const m = pts[5], fx = m[0] + (x1 - x0) * 0.25 + (i % 2 ? 18 : -18), fyy = m[1] - 22;
    bs_root([m, [(m[0] + fx) / 2, (m[1] + fyy) / 2 + 4], [fx, fyy]], 7, 1.5, I.WOOD);
  }
  const sk = [[-56, -4], [-60, -40], [-46, -74], [-18, -90], [18, -90], [46, -74], [60, -40], [56, -4], [42, 16], [32, 30], [-32, 30], [-42, 16]];
  bs_fo(sk, I.BONE, 2.5);
  bs_clip(sk, () => {
    rect(I.BONE_S, 18, -100, 60, 140, 0, 0, 230); rect(I.BONE_D, 40, -100, 40, 140, 0, 0, 160);
    ellipse(I.BONE_S, -52, 6, 40, 22, 0, 200); ellipse(I.BONE_S, 14, 6, 40, 22, 0, 200);
    for (let i = 0; i < 6; i++) bs_curve(I.WOOD_D, [[-50 + i * 20, -92], [-44 + i * 21, -60 + (i % 2) * 10], [-48 + i * 22, -30]], 6, 230);
    if (p2) { const c = [[-6, -88], [2, -66], [-8, -50], [4, -34]]; lines(I.CHAR, false, c, 6); lines(I.MAGMA, false, c, 2.4); }
  });
  for (const s of [-1, 1]) bs_fo([[s * 8, -26], [s * 40, -32], [s * 44, -10], [s * 30, 4], [s * 10, -2]], BS.SOCKET, 1.4);
  poly(BS.SOCKET, [[-7, 6], [7, 6], [0, 20]]);
  line(I.BONE_D, [-34, 24], [34, 24], 2);
  for (let i = 0; i < 7; i++) { const tx = -24 + i * 8; bs_fo([[tx, 22], [tx + 6, 22], [tx + 5, 32], [tx + 1, 32]], [214, 196, 160], 0.8); }
}
function bs_drawEmberRoot(b, cam) {
  const I = BSA, st = b.state, t = b.state_t, T = b.anim_t, fy = b.floor_y, fl = b.flash > 0;
  const X0 = b.rect.x - cam, ph = b.phase, age = bs_phaseAge(b);
  const wake = st === 'intro' ? easeOut(clamp01(t / 1.4)) : 1;
  const shake = (st === 'lash_windup' || st === 'heart_windup') ? Math.sin(T * 60) * 2 : 0;
  const beat = st === 'heart' ? Math.max(0, 1 - ((t % (0.8 * b.k)) / (0.8 * b.k)) * 2.5) : b.beat;
  const glowK = (0.35 + 0.65 * wake) * (0.6 + 0.4 * beat) * (ph >= 3 ? 1.25 : 1);
  if (st === 'intro') glowAdd(X0 + 60, fy - 30, 260, [130, 50, 16], 0.3 + 0.7 * wake);
  G.save(); G.translate(shake, 0);
  const mk = 'rMass' + fy, mass = bs_spr(mk, -560, -40, 860, fy + 60, () => bs_paintRootMass(fy), 2);
  bs_blit(mass, X0, 0);
  if (fl) bs_blit(bs_white(mk, mass), X0, 0, 0.45);
  // Root Lash telegraph: the floor roots glow along their path, then the line erupts
  const lashK = st === 'lash_windup' ? clamp01(t / (0.7 * b.k)) : st === 'lash' ? Math.max(0, 1 - t / 0.5) : 0;
  if (lashK > 0) { bs_blit(bs_spr('rGlow' + fy, -500, fy - 70, 560, 80, () => bs_paintRootGlow(fy), 2), X0, 0, 0.3 + 0.7 * lashK); glowAdd(X0 - 60, fy - 14, 120, [150, 56, 16], lashK); }
  const [hx0, hy] = b.heartPos(), hx = hx0 - cam;
  bs_blit(bs_spr('rVeins', -70, -310, 260, 470, bs_paintVeins, 2), hx, hy, Math.min(1, glowK));
  // the heart
  const R0 = 44 * (1 + 0.08 * beat) * (0.85 + 0.15 * wake);
  glowAdd(hx, hy, R0 * (ph >= 2 ? 3.2 : 2.2) * (0.8 + 0.4 * beat), [150, 56, 18], glowK);
  const bark = fl ? [255, 241, 214] : BS.BARK;
  ellipse(I.OUT, hx - R0 - 2, hy - R0 * 1.1 - 2, R0 * 2 + 4, R0 * 2.2 + 4);
  ellipse(BS.MAGMA, hx - R0, hy - R0 * 1.1, R0 * 2, R0 * 2.2);
  if (ph === 1) {
    ellipse(bark, hx - R0 + 4, hy - R0 * 1.1 + 4, R0 * 2 - 8, R0 * 2.2 - 8);
    ellipse(I.WOOD_D, hx, hy - R0 * 0.9, R0 * 0.9, R0 * 1.9, 0, 180);
    const S = [[[-20, -40], [-6, -10], [-18, 20], [-4, 40]], [[14, -36], [6, -4], [20, 24]], [[-30, 0], [-6, -10], [24, 4], [32, -6]]];
    for (const s of S) { const p = s.map(([x, y]) => [hx + x * R0 / 44, hy + y * R0 / 44]); lines([120, 40, 20], false, p, 5, 220); lines(BS.EMBER_HOT, false, p, 2, 200 * glowK); }
  } else {
    const open = ea2_blend('open', b.exposed > 0 ? 1 : 0.45 + 0.1 * beat);
    circle(BS.EMBER, hx, hy, R0 * 0.8); circle(BS.EMBER_HOT, hx, hy, R0 * 0.55); circle(BS.CORE, hx, hy, R0 * 0.3 * (1 + beat * 0.3));
    if (b.exposed > 0) glowAdd(hx, hy, R0 * 2.6, [160, 120, 60], 1);
    for (const s of [-1, 1]) {
      const g = s * (10 + 22 * open), flap = [[hx + g, hy - R0 * 1.15], [hx + g + s * R0 * 1.05, hy - R0 * 0.5], [hx + g + s * R0 * 1.1, hy + R0 * 0.5], [hx + g, hy + R0 * 1.15], [hx + g + s * 8, hy]];
      bs_fo(flap, bark, 1.5);
      lines(BS.EMBER, false, [[hx + g, hy - R0 * 1.15], [hx + g + s * 8, hy], [hx + g, hy + R0 * 1.15]], 3, 230);
    }
    if (b.exposed > 0) bs_label('WEAK', hx, hy - R0 * 1.3 - 12);
  }
  // the face: bobs slowly; the crown ignites from phase 2
  const push = ea2_blend('push', st === 'lash' ? -16 * Math.exp(-3 * t) : st.endsWith('_windup') ? 8 * easeOut(clamp01(t / 0.5)) : 0);   // draws back, then lunges with the lash
  const fx = X0 + 112 + push, fc = fy - 262 + Math.sin(T * 1.1) * 2 - push * 0.3;
  const fk = 'rFace' + (ph >= 2 ? 2 : 1), face = bs_spr(fk, -150, -200, 300, 250, () => bs_paintFace(ph >= 2));
  const FS = bs_artK('face');
  G.save(); G.translate(fx, fc); G.scale(FS, FS); G.translate(-fx, -fc);   // art only: rect and heart unscaled
  bs_blit(face, fx, fc);
  if (fl) bs_blit(bs_white(fk, face), fx, fc, 0.6);
  if (ph >= 2) for (let i = 1; i < BS_CROWN.length; i += 2) {
    const c = BS_CROWN[i]; _flame([fx + c[2], fc + c[3] + 4], 10, 22 + 8 * (ph - 2), T, i, 1);
    if (i % 4 === 1) glowAdd(fx + c[2], fc + c[3] - 6, 44, [150, 60, 16], 0.7);
  }
  // brows: level in phase 1, slanting with rage later
  const tilt = ph === 1 ? 2 : ph === 2 ? 9 : 15;
  for (const s of [-1, 1]) { line(I.OUT, [fx + s * 46, fc - 36 - tilt], [fx + s * 10, fc - 28 + tilt], 12, undefined, 'round'); line(I.WOOD, [fx + s * 46, fc - 36 - tilt], [fx + s * 10, fc - 28 + tilt], 8, undefined, 'round'); }
  let eyeC = lerpCol([60, 20, 10], BS.EMBER, wake), glow = false;
  if (st === 'lash_windup' || st === 'heart_windup') { eyeC = BS.EYE_O; glow = true; }
  else if (st === 'rain_windup' || st === 'summon_windup') { eyeC = BS.EYE_W; glow = true; }
  else if (ph >= 3) { eyeC = [255, 70, 40]; glow = true; }
  else if (ph === 2) eyeC = BS.EMBER_HOT;
  const eh = Math.max(3, 12 * wake * ea2_blend('lids', st === 'rain_windup' ? 1.2 : 1));
  for (const ex of [fx - 24, fx + 24]) {
    glowAlpha(ex, fc - 12, glow ? 22 : 14, eyeC, glow ? 130 : 70);
    ellipse(eyeC, ex - 8, fc - 12 - eh / 2, 16, eh);
    if (ph >= 3) for (let i = 0; i < 3; i++) { const yy = fc + 6 + ((T * 50 + i * 14) % 40); circle(BS.EMBER, ex + Math.sin(yy * 0.2) * 2, yy, 2, 0, 220 - (yy - fc) * 4); }
  }
  // jaw drops with the attack (mouth opens before Root Lash and the windups)
  let mouth = 4;
  if (st === 'intro') mouth = t > 0.9 ? 20 : 4;
  else if (st.endsWith('_windup') || st === 'lash') mouth = 18;
  else if (ph === 2) mouth = 9 + 3 * beat; else if (ph >= 3) mouth = 20 + 4 * beat;
  mouth = ea2_blend('mouth', mouth);
  ellipse(BS.CHAR, fx - 30, fc + 28, 60, mouth + 8);
  if (mouth > 8) { ellipse(BS.EMBER, fx - 18, fc + 32, 36, mouth - 2, 0, 170 * glowK); glowAdd(fx, fc + 34 + mouth / 2, 30, [140, 50, 14], glowK); }
  const jy = fc + 32 + mouth;
  bs_fo([[fx - 34, jy - 4], [fx + 34, jy - 4], [fx + 28, jy + 12], [fx, jy + 18], [fx - 28, jy + 12]], fl ? [255, 241, 214] : I.BONE_S, 1.6);
  for (let i = 0; i < 6; i++) { const tx = fx - 22 + i * 8; poly([214, 196, 160], [[tx, jy - 3], [tx + 6, jy - 3], [tx + 3, jy - 10]]); }
  G.restore();
  // grab telegraph: "!" in front of the heart, pulsing on each beat (unblockable)
  if (st === 'heart_windup' || st === 'heart') {
    const a = st === 'heart_windup' ? 255 : 200, gx = hx - 96, gy = hy - 6 - (st === 'heart_windup' ? Math.min(1, t / 0.2) * 8 : 0);
    const s = 1 + 0.15 * beat;
    glowAlpha(gx, gy, 30 * s, BS.DANGER, 140);
    circle([122, 22, 34], gx, gy, 30 * s, 3, 220);
    textC('!', `bold ${Math.round(48 * s)}px ` + SERIF, [40, 8, 6], gx + 2, gy + 2, a);
    textC('!', `bold ${Math.round(48 * s)}px ` + SERIF, [255, 236, 210], gx, gy, a);
  }
  if (ph >= 3) for (let i = 0; i < 6; i++) { const yy = fy - ((T * 70 + i * 60) % 340); circle(BS.EMBER_HOT, X0 + 30 + hh(i) * 170 + Math.sin(T * 2 + i) * 8, yy, 2, 0, 200); }
  bs_phaseFx(hx, hy, age, BS.EMBER_HOT, [170, 70, 16]);
  G.restore();
}

// ================================================================ wiring
on('bossKind', (kind, depth) => {
  if (kind !== 'kiln') return undefined;              // another module already chose
  const fin = tune.final_depth;
  if (depth >= fin && depth > 1) return 'ember_root';
  if (depth === 2) return 'bellwarden';
  if (depth >= 3) return depth % 2 ? 'kiln' : 'bellwarden';
  return undefined;
});
/** Arena shape per boss: platforms that answer that boss's attacks (jump the Root Lash from the
 *  middle ledge; dodge toll rings on the side ledges). The Kiln keeps the default two ledges. */
ROOM_KINDS.boss = {
  mapColor: PAL.BLOOD,
  // Mother of Cinders fills the right wall: a near single-screen arena keeps her face and heart
  // (the telegraphs) in view wherever the player stands. Others keep the classic 1300 px hall.
  width: depth => (pipe('bossKind', 'kiln', depth) === 'ember_root' ? 1000 : 1300),
  setup(room) {
    const kind = room.spawns[0] && room.spawns[0][0], w = room.width;
    let pl = null;
    if (kind === 'ember_root') pl = [new R(140, FLOOR_Y - 104, 160, 18), new R(500, FLOOR_Y - 128, 150, 18)];
    else if (kind === 'bellwarden') pl = [new R(150, FLOOR_Y - 112, 160, 18), new R(w - 330, FLOOR_Y - 112, 160, 18)];
    if (!pl) return;
    room.solids = room.solids.filter(s => !room.platforms.includes(s));
    room.platforms = pl; room.solids.push(...pl);
  },
};
on('spawnEnemy', (kind, x, yb, depth) => {
  if (kind === 'bellwarden') return new bs_Bellwarden(x, yb, depth);
  if (kind === 'ember_root') return new bs_EmberRoot(x, yb, depth);
  return null;
});
on('roomEnter', g => {
  for (const e of g.enemies) if (e.boss_name && BS_CARDS[e.kind]) { e.bs_card_t = 0; g.toastT = 0; }  // the title card replaces the toast
});
on('update', (g, dt) => {
  for (const e of g.enemies) if (e.boss_name && BS_CARDS[e.kind]) e.bs_card_t = (e.bs_card_t || 0) + dt;
  // mid-fight barks: read-only checks on boss state, each line once
  if (typeof storySay !== 'function') return;
  for (const e of g.enemies) {
    const L = e.boss_name && e.alive !== false && e.hp > 0 && BS_LINES[e.kind];
    if (!L) continue;
    const n = e.bs_barked || 0;
    if (n < L.barks.length && L.barks[n][0](e)) { e.bs_barked = n + 1; storySay(g, L.barks[n][1], { who: L.who, dur: 3.6 }); }
  }
});
on('enemyKilled', (g, en) => {
  const L = en && en.boss_name && BS_LINES[en.kind];
  if (L && typeof storySay === 'function') storySay(g, L.death, { who: L.who, dur: 4.4, delay: L.deathDelay, col: [255, 206, 150] });
});
on('enemyKilled', (g, en) => {
  if (en.kind !== 'bellwarden' && en.kind !== 'ember_root') return;
  if (en.kind === 'ember_root') {
    const [hx, hy] = en.heartPos();
    g.projectiles.push(new bs_DeathFx('ember_root', hx, hy, en.floor_y, g));
    for (const e of g.enemies) if (e.bs_summoned && e.alive) { e.hp = 0; g.particles.burst(e.rect.centerx, e.rect.centery, BS.EMBER, 12, 200); }
  } else {
    g.projectiles.push(new bs_DeathFx('bellwarden', en.bell_x, en.bellBottom() - 60, en.floor_y, g));
  }
});
on('drawBack', (g, cam) => {
  const b = g.enemies.find(e => e.kind === 'ember_root' && e.alive);
  if (!b) return;
  if (b.phase >= 3) {                                   // the arena darkens (enemies and player drawn on top)
    rect(PAL.BLACK, 0, 0, 960, 540, 0, 0, 120);
    for (let i = 0; i < 4; i++) rect(PAL.BLACK, 0, 0, 120 - i * 30, 540, 0, 0, 40);
  }
  const fy = b.floor_y, X0 = b.rect.x - cam;
  if (b.state === 'heart' || b.state === 'heart_windup' || b.crashT > 0) {
    const per = 0.8 * b.k, p = b.state === 'heart' ? Math.max(0, 1 - (b.state_t % per) / per * 1.6) : 0.3;
    for (let i = 0; i < 8; i++) {                       // floor glows toward the heart
      const x = X0 - (i + 1) * 110;
      rect(BS.EMBER, x, fy - 3, 110, 6, 0, 0, (30 + 90 * p) * (1 - i / 9));
    }
    const z = tune.bs_heart_zone;
    if (typeof pm_ok === 'function' && pm_ok()) pm_zone(X0 - z, X0, fy, b.crashT > 0 ? b.crashT / 0.4 : 0.35 + 0.5 * p, g.time);
    else rect(BS.DANGER, X0 - z, fy - 120, z, 120, 0, 0, b.crashT > 0 ? 160 * b.crashT / 0.4 : 30 + 50 * p);
    rect(BS.DANGER, X0 - z, fy - 4, z, 5, 0, 0, 220);
    if (b.state === 'heart') for (let i = 0; i < 10; i++) {        // pull streaks
      const x = X0 - ((g.time * 260 + i * 97) % 700);
      rect(BS.EMBER_HOT, Math.round(x / 3) * 3, fy - 21 - (i % 4) * 21, 30, 3, 0, 0, 140);
    }
  }
});
on('drawFront', (g, cam) => {
  const bw = g.enemies.find(e => e.kind === 'bellwarden' && e.alive);
  if (bw && bw.flashT > 0) rect(PAL.WHITE, 0, 0, 960, 540, 0, 0, 90 * bw.flashT / BS_FLASH);   // Dissonance warning flash
  const b = g.enemies.find(e => e.boss_name && BS_CARDS[e.kind] && e.bs_card_t !== undefined && e.bs_card_t < tune.bs_card_time);
  if (b) bs_drawCard(BS_CARDS[b.kind], b.bs_card_t, tune.bs_card_time, BS_LINES[b.kind] && BS_LINES[b.kind].intro, bs_cardBox(b, cam));
});
/** Screen-x span of a boss's drawn art (approximate, art-scaled). */
function bs_artSpan(b, cam) {
  if (b.kind === 'kiln') { const S = bs_artK('kiln'), c = b.rect.centerx - cam; return [c - 132 * S, c + 132 * S]; }
  if (b.kind === 'bellwarden') { const S = bs_artK('priest'); return [Math.min(b.bell_x - 84, b.rect.centerx - 72 * S) - cam, Math.max(b.bell_x + 84, b.rect.centerx + 80 * S) - cam]; }
  return [b.rect.x - 40 - cam, 960];
}
/** Where the title card sits: the wider screen side beside the boss, chosen once on the card's
 *  first frame and then held in screen space (the card never slides with the camera). */
function bs_cardBox(b, cam) {
  const v = bs_v(b);
  if (v.card && b.bs_card_t > 0.02) return v.card;
  const [l, r] = bs_artSpan(b, cam), L = clamp(l, 0, 960) - 20, Rr = 960 - clamp(r, 0, 960) - 20;
  v.card = L >= Rr ? { x0: 20, x1: 20 + Math.max(300, L) } : { x0: 940 - Math.max(300, Rr), x1: 940 };
  return v.card;
}
/** Largest font size (<= max) at which s fits in w px. */
function bs_fitFont(s, style, max, min, w, sp) {
  let px = max;
  while (px > min && artTextW(s, `${style} ${px}px ` + SERIF, sp) > w) px -= 2;
  return px;
}
/** Boss intro title card: big serif name, thin ornaments, epithet, and the boss's first words under
 *  it. Set beside the boss (box from bs_cardBox) on a horizontally feathered panel, so the boss
 *  stays fully visible during its entrance. */
function bs_drawCard(card, t, dur, intro, box) {
  const a = Math.min(1, t / 0.4, (dur - t) / 0.6);
  if (a <= 0) return;
  const x0 = box ? box.x0 : 0, x1 = box ? box.x1 : 960, cx = (x0 + x1) / 2, bw = x1 - x0;
  const cy = 250, spread = easeOut(clamp01(t / 0.9)), rise = (1 - easeOut(clamp01(t / 0.5))) * 10;
  // feathered panel: dark in the middle of the free side, fading out at both ends
  const gr = G.createLinearGradient(x0 - 20, 0, x1 + 20, 0);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.18, `rgba(0,0,0,${0.62 * a})`);
  gr.addColorStop(0.82, `rgba(0,0,0,${0.62 * a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  G.fillStyle = gr; G.fillRect(x0 - 20, cy - 66, bw + 40, intro ? 176 : 128);
  const name = card[0].split('').join(String.fromCharCode(8202));   // hair-space letter spacing
  const px = bs_fitFont(name, 'bold', 50, 26, bw - 30, 0);
  textC(name, `bold ${px}px ` + SERIF, [40, 20, 10], cx + 2, cy - 12 + 2 + rise, 200 * a);
  textC(name, `bold ${px}px ` + SERIF, [236, 212, 160], cx, cy - 14 + rise, 255 * a);
  const w = Math.min(300, bw / 2 - 40) * spread;
  line(BS.GOLD, [cx - w - 20, cy + 22], [cx - 20, cy + 22], 1, 200 * a);
  line(BS.GOLD, [cx + 20, cy + 22], [cx + w + 20, cy + 22], 1, 200 * a);
  poly(BS.GOLD, [[cx, cy + 16], [cx + 6, cy + 22], [cx, cy + 28], [cx - 6, cy + 22]], 0, 230 * a);
  textC(card[1], `italic ${bs_fitFont(card[1], 'italic', 22, 14, bw - 30, 0)}px ` + SERIF, [196, 184, 200], cx, cy + 44, 255 * a * clamp01((t - 0.35) / 0.4));
  if (intro) {
    const ia = a * clamp01((t - 0.6) / 0.35), q = `"${intro}"`;
    textC(q, `italic ${bs_fitFont(q, 'italic', 19, 13, bw - 30, 0)}px ` + SERIF, [255, 196, 140], cx, cy + 87, 255 * ia);
  }
}

// ================================================================ Defeat: shatter remnants (visual only)
// When a boss dies it leaves g.enemies at once. A remnant keeps its last look on screen and breaks it
// apart: a held white frame (the existing 0.25 s boss-kill hitstop freezes it), glowing cracks in
// slow motion, then shards thrown out, cooling to charcoal and settling on the floor, embers and ash.
// Remnants live in bs_rem only: nothing in the simulation reads them, nothing here calls rng() or
// vrand() (shard paths come from hh()), and their clock runs on 'update' dt, so hitstop and pause
// freeze them like everything else. Cleared on room and run changes.
const bs_rem = [];
const bs_remSeen = new WeakSet();
const _bsFrag = new Map();
/** Dark (charred) silhouette of a cached sprite. */
function bs_dark(key, s) {
  let w = _bsSpr.get(key + '|D');
  if (w) return w;
  const L = makeLayer(s.cv.width, s.cv.height);
  L.drawImage(s.cv, 0, 0); L.globalCompositeOperation = 'source-in'; L.fillStyle = '#1b1210'; L.fillRect(0, 0, s.cv.width, s.cv.height);
  w = { cv: L.canvas, x0: s.x0, y0: s.y0, w: s.w, h: s.h };
  _bsSpr.set(key + '|D', w);
  return w;
}
/** Shard set for sprite s (cached per key): a jittered cols x rows grid split into triangles,
 *  empty triangles dropped, plus a crack overlay (grid edges masked by the sprite's own alpha). */
function bs_frag(key, s, cols, rows, ox, oy) {
  let fr = _bsFrag.get(key);
  if (fr) return fr;
  const V = [];
  for (let r = 0; r <= rows; r++) {
    const row = [];
    for (let c = 0; c <= cols; c++) {
      const edgeX = c === 0 || c === cols, edgeY = r === 0 || r === rows, n = r * 97 + c * 13 + key.length * 7;
      row.push([s.x0 + s.w * c / cols + (edgeX ? 0 : (hh(n) - 0.5) * s.w / cols * 0.7),
        s.y0 + s.h * r / rows + (edgeY ? 0 : (hh(n + 5) - 0.5) * s.h / rows * 0.7)]);
    }
    V.push(row);
  }
  const k = s.cv.width / s.w, px = s.cv.getContext('2d').getImageData(0, 0, s.cv.width, s.cv.height).data;
  const alphaAt = (x, y) => { const X = Math.trunc((x - s.x0) * k), Y = Math.trunc((y - s.y0) * k); return X < 0 || Y < 0 || X >= s.cv.width || Y >= s.cv.height ? 0 : px[(Y * s.cv.width + X) * 4 + 3]; };
  const pieces = []; let maxD = 1;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const a = V[r][c], b = V[r][c + 1], d = V[r + 1][c + 1], e = V[r + 1][c];
    const tris = (r + c) % 2 ? [[a, b, d], [a, d, e]] : [[a, b, e], [b, d, e]];
    for (const tri of tris) {
      const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
      let solid = alphaAt(cx, cy) > 40 ? 1 : 0;
      for (const p of tri) if (alphaAt(cx + (p[0] - cx) * 0.6, cy + (p[1] - cy) * 0.6) > 40) solid++;
      if (!solid) continue;
      const xs = tri.map(p => p[0]), ys = tri.map(p => p[1]);
      const bx = Math.min(...xs) - 1, by = Math.min(...ys) - 1, bw = Math.max(...xs) - bx + 2, bh = Math.max(...ys) - by + 2;
      const n = pieces.length * 31 + key.length, dist = Math.hypot(cx - ox, cy - oy);
      maxD = Math.max(maxD, dist);
      pieces.push({ tri: tri.map(p => [p[0] - cx, p[1] - cy]), cx, cy, bx: bx - cx, by: by - cy, bw, bh,
        sx: (bx - s.x0) * k, sy: (by - s.y0) * k, sw: bw * k, sh: bh * k, dist, rad: Math.max(...tri.map(p => Math.hypot(p[0] - cx, p[1] - cy))),
        h1: hh(n), h2: hh(n + 1), h3: hh(n + 2), h4: hh(n + 3) });
    }
  }
  for (const p of pieces) p.dist /= maxD;
  // crack overlay: every grid edge, hot core line on a darker seam, kept only where the sprite is opaque
  const L = makeLayer(s.cv.width, s.cv.height);
  L.setTransform(k, 0, 0, k, -s.x0 * k, -s.y0 * k); L.lineCap = 'round'; L.lineJoin = 'round';
  for (const [col, lw] of [['rgba(150,36,14,0.95)', 3.2], ['rgba(255,170,70,1)', 1.6], ['rgba(255,240,200,1)', 0.6]]) {
    L.strokeStyle = col; L.lineWidth = lw; L.beginPath();
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
      if (c < cols) { L.moveTo(...V[r][c]); L.lineTo(...V[r][c + 1]); }
      if (r < rows) { L.moveTo(...V[r][c]); L.lineTo(...V[r + 1][c]); }
      if (r < rows && c < cols) { if ((r + c) % 2) { L.moveTo(...V[r][c]); L.lineTo(...V[r + 1][c + 1]); } else { L.moveTo(...V[r][c + 1]); L.lineTo(...V[r + 1][c]); } }
    }
    L.stroke();
  }
  L.setTransform(1, 0, 0, 1, 0, 0); L.globalCompositeOperation = 'destination-in'; L.drawImage(s.cv, 0, 0);
  fr = { pieces, crack: { cv: L.canvas, x0: s.x0, y0: s.y0, w: s.w, h: s.h }, ox, oy };
  _bsFrag.set(key, fr);
  return fr;
}
/** Draw sprite s (white/dark twins wk/dk) shattering in the current local transform.
 *  u: s since the break (<= 0: still whole). o: { pow, lift, grav, floor, hot, flash, alpha, shake }. */
function bs_shatter(fr, s, wk, dk, u, o) {
  const al = o.alpha === undefined ? 1 : o.alpha;
  if (al <= 0) return;
  if (u <= 0) {
    const sh = o.shake || 0;
    bs_blit(s, sh, 0, al);
    if (o.hot > 0) bs_blit(fr.crack, sh, 0, al * o.hot);
    if (o.flash > 0) bs_blit(wk, sh, 0, al * o.flash);
    return;
  }
  const g = o.grav, oa = G.globalAlpha, kx = s.cv.width / s.w;
  for (const p of fr.pieces) {
    const uu = u - p.dist * 0.1;
    let x = p.cx, y = p.cy, ang = 0;
    if (uu > 0) {
      let dx = p.cx - fr.ox, dy = p.cy - fr.oy; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
      const sp = o.pow * (0.45 + 0.8 * p.h1) * (0.55 + 0.45 * p.dist);
      const vx = dx * sp + (p.h2 - 0.5) * o.pow * 0.35, vy = dy * sp * 0.55 - o.lift * (0.35 + 0.8 * p.h3), va = (p.h4 - 0.5) * 9;
      const yl = Math.max(p.cy, o.floor - p.rad * 0.35);
      const tl = (-vy + Math.sqrt(Math.max(0, vy * vy - 2 * g * (p.cy - yl)))) / g;
      if (uu < tl) { x = p.cx + vx * uu; y = p.cy + vy * uu + 0.5 * g * uu * uu; ang = va * uu; }
      else { const sl = 1 - Math.exp(-(uu - tl) * 7); x = p.cx + vx * (tl + 0.14 * sl); y = yl; ang = va * (tl + 0.05 * sl); }
    }
    G.save(); G.translate(x, y); if (ang) G.rotate(ang);
    G.beginPath(); G.moveTo(p.tri[0][0], p.tri[0][1]); G.lineTo(p.tri[1][0], p.tri[1][1]); G.lineTo(p.tri[2][0], p.tri[2][1]); G.closePath(); G.clip();
    G.globalAlpha = oa * al;
    G.drawImage(s.cv, p.sx, p.sy, p.sw, p.sh, p.bx, p.by, p.bw, p.bh);
    const cool = clamp01((uu - 0.1) / 1.1) * 0.85;
    if (cool > 0) { G.globalAlpha = oa * al * cool; G.drawImage(dk.cv, p.sx, p.sy, p.sw, p.sh, p.bx, p.by, p.bw, p.bh); }
    const hot = o.hot * (1 - clamp01(uu / 0.8));
    if (hot > 0) { G.globalAlpha = oa * al * hot; G.drawImage(fr.crack.cv, p.sx, p.sy, p.sw, p.sh, p.bx, p.by, p.bw, p.bh); }
    G.restore();
  }
  G.globalAlpha = oa;
  void kx;
}
/** Rising embers and drifting ash in local coords, born over [0, span] s within box (x,y,w,h). */
function bs_embers(t, seed, n, x, y, w, h, span, life, rise, al) {
  for (let i = 0; i < n; i++) {
    const age = t - hh(seed + i * 3) * span;
    if (age < 0 || age > life) continue;
    const u = age / life, ash = i % 4 === 0;
    const px = x + hh(seed + i * 5) * w + Math.sin(age * (2 + hh(i) * 3) + i) * (6 + 10 * u);
    const py = y + hh(seed + i * 7) * h - (ash ? 0.4 : 1) * rise * (0.6 + 0.6 * hh(seed + i)) * age;
    if (ash) rect([58, 50, 54], px, py, 2.5, 2.5, 0, 0, 200 * (1 - u) * al);
    else circle(u < 0.4 ? BS.EMBER_HOT : BS.EMBER, px, py, 1.2 + 1.3 * (1 - u), 0, 240 * (1 - u) * al);
  }
}
/** Slow-motion feel: visual time runs at 30% just after the kill, easing back to full speed. */
function bs_remRate(t) { return 0.3 + 0.7 * easeInOut(clamp01((t - 0.15) / 0.75)); }

// ---- per-boss composites, baked once (the live limbs and faces in their resting pose)
function bs_kilnDeadSpr(p2) {
  if (typeof sp_kiln === 'function' && sp_img.kiln) // the painted Matron breaks as herself
    return bs_spr('kDeadP' + (p2 ? 2 : 1), -190, -290, 380, 300, () => sp_kiln({ fb: [-94, -12], ff: [96, -14], heat: 0.4, slamK: 0, wake: 1, p2, T: 0, st: 'dead', breathe: 0 }));
  const I = BSA, bk = 'kBody' + (p2 ? 2 : 1);
  const body = bs_spr(bk, -112, -236, 214, 244, () => bs_kilnBody(p2));
  const paul = bs_spr('kPaul', 30, -140, 70, 60, () => bs_kPauldron(1));
  return bs_spr('kDead' + (p2 ? 2 : 1), -136, -240, 272, 252, () => {
    bs_kArm([-66, -96], [-94, -12], -1, 21, I.IRON_D, false, 0.4);
    bs_blit(body, 0, 0);
    poly([255, 150, 60], BS_KDOOR(22));
    ellipse(I.MAGMA_HOT, 18, -84, 24, 18);
    G.save(); bs_path(BS_KDOOR(24)); G.clip();
    for (let x = 12; x <= 48; x += 9) { line(I.OUT, [x, -60], [x, -112], 5); line(I.IRON_L, [x, -60], [x, -112], 2.2); }
    line(I.OUT, [0, -78], [60, -78], 5); line(I.IRON_L, [0, -78], [60, -78], 2.2);
    G.restore();
    for (const ex of [12, 34]) ellipse([255, 214, 130], ex - 6, -195, 12, 6);
    bs_kArm([66, -96], [96, -14], 1, 24, I.IRON, false, 0.4);
    bs_blit(paul, 0, 0);
  });
}
function bs_priestDeadSpr(p2) {
  const fake = { state: 'idle', state_t: 0, anim_t: 0, facing: 1, floor_y: 0, rect: { centerx: 0 }, flash: 0, phase2: false };
  return bs_spr('bDead' + (p2 ? 't' : ''), -84, -200, 176, 214, () => { fake.phase2 = p2; bs_drawPriest(fake, 0, true); });
}
function bs_bellSpr(p2) { return bs_spr('bBell' + (p2 ? 2 : 1), -78, -20, 156, 152, () => bs_paintBell(p2)); }
function bs_faceDeadSpr(p2) {
  const I = BSA, fk = 'rFace' + (p2 ? 2 : 1), face = bs_spr(fk, -150, -200, 300, 250, () => bs_paintFace(p2));
  return bs_spr('rDead' + (p2 ? 2 : 1), -150, -200, 300, 262, () => {
    bs_blit(face, 0, 0);
    for (const s of [-1, 1]) { line(I.OUT, [s * 46, -45], [s * 10, -19], 12, undefined, 'round'); line(I.WOOD, [s * 46, -45], [s * 10, -19], 8, undefined, 'round'); }
    for (const ex of [-24, 24]) ellipse(BS.EYE_W, ex - 8, -18, 16, 12);
    ellipse(BS.CHAR, -30, 28, 60, 28);
    const jy = 52;
    bs_fo([[-34, jy - 4], [34, jy - 4], [28, jy + 12], [0, jy + 18], [-28, jy + 12]], I.BONE_S, 1.6);
    for (let i = 0; i < 6; i++) { const tx = -22 + i * 8; poly([214, 196, 160], [[tx, jy - 3], [tx + 6, jy - 3], [tx + 3, jy - 10]]); }
  });
}
function bs_twins(key, s) { return [bs_white(key, s), bs_dark(key, s)]; }

/** Snapshot a dying boss into a remnant (only fields needed to draw it). */
function bs_remSpawn(b) {
  if (bs_remSeen.has(b)) return;
  bs_remSeen.add(b);
  const r = { kind: b.kind, t: 0, tv: 0, fy: b.floor_y, f: b.facing >= 0 ? 1 : -1 };
  if (b.kind === 'kiln') { r.x = b.rect.centerx; r.p2 = !!b.phase2; }
  else if (b.kind === 'bellwarden') {
    r.x = b.rect.centerx; r.p2 = !!b.phase2; r.bx = b.bell_x; r.bb = b.bellBottom();
    r.ba = b.bell_state === 'hang' ? b.bell_angle : b.bell_state === 'down' ? 0.08 : 0;
  } else if (b.kind === 'ember_root') {
    r.x = b.rect.x; r.p2 = b.phase >= 2; r.ph = b.phase; [r.hx, r.hy] = b.heartPos();
    r.fc = b.floor_y - 262 + Math.sin((b.anim_t || 0) * 1.1) * 2;
  } else return;
  bs_rem.push(r);
}
on('enemyKilled', (g, en) => { if (en && en.boss_name && (en.kind === 'kiln' || BS_CARDS[en.kind])) bs_remSpawn(en); });
let bs_remPrev = [];
on('update', (g, dt) => {
  // a boss that left play without enemyKilled (any other death path) still gets its remnant
  for (const e of bs_remPrev) if (e.hp <= 0 && !g.enemies.includes(e)) bs_remSpawn(e);
  bs_remPrev = g.enemies.filter(e => e.boss_name && BS_CARDS[e.kind]);
  for (const r of bs_rem) { r.tv += dt * bs_remRate(r.t); r.t += dt; }
  for (let i = bs_rem.length - 1; i >= 0; i--) if (bs_rem[i].kind !== 'ember_root' && bs_rem[i].t > 8) bs_rem.splice(i, 1);
});
on('roomEnter', () => { bs_rem.length = 0; bs_remPrev = []; });
on('runStart', () => { bs_rem.length = 0; bs_remPrev = []; });
on('drawBack', (g, cam) => { for (const r of bs_rem) bs_drawRem(r, cam); });

function bs_drawRem(r, cam) {
  if (r.kind === 'kiln') bs_drawRemKiln(r, cam);
  else if (r.kind === 'bellwarden') bs_drawRemBell(r, cam);
  else bs_drawRemRoot(r, cam);
}
/** Ash heap on the floor: a low charcoal mound with cooling ember specks. */
function bs_ashHeap(x, fy, w, t, t0, seed) {
  const k = clamp01((t - t0) / 0.6), fade = 1 - clamp01((t - 5.5) / 2.5);
  if (k <= 0 || fade <= 0) return;
  ellipse([16, 11, 11], x - w / 2, fy - 7 * k, w, 14 * k, 0, 220 * fade);
  ellipse([40, 32, 34], x - w * 0.32, fy - 9 * k, w * 0.64, 8 * k, 0, 200 * fade);
  for (let i = 0; i < 9; i++) {
    const glow = 0.5 + 0.5 * Math.sin(t * (2 + hh(seed + i) * 3) + i * 2);
    circle(BS.EMBER, x + (hh(seed + i * 3) - 0.5) * w * 0.8, fy - 3 - hh(seed + i * 5) * 6 * k, 1.4, 0, 230 * glow * fade * (1 - clamp01((t - 2.5) / 3)));
  }
}
function bs_drawRemKiln(r, cam) {
  const S = bs_artK('kiln'), x = r.x - cam, fy = r.fy, tv = r.tv, t = r.t, tb = 0.16;
  const key = (sp_img.kiln ? 'kDeadP' : 'kDead') + (r.p2 ? 2 : 1), s = bs_kilnDeadSpr(r.p2), [wk, dk] = bs_twins(key, s);
  const fr = bs_frag(key, s, 5, 6, 30, -84), u = tv - tb;
  const crackK = clamp01(tv / tb), flash = 1 - clamp01(tv / 0.05);
  // the core flares as she cracks, flashes on the break, then dies down
  const core = u < 0 ? 0.5 + 0.5 * crackK : Math.max(0, 1 - u / 0.9);
  glowAdd(x + r.f * 30 * S, fy - 84 * S, (120 + 160 * core) * S, [170, 70, 18], core);
  if (u > 0 && u < 0.25) glowAdd(x, fy - 110 * S, 300, [200, 120, 50], 1 - u / 0.25);
  if (u > 0) bs_ashHeap(x, fy, 230 * S, tv, tb + 0.5, 11);
  G.save(); G.translate(x, fy); G.scale(r.f * S, S);
  bs_shatter(fr, s, wk, dk, u, { pow: 300, lift: 330, grav: 1250, floor: -2, hot: crackK, flash,
    shake: u < 0 ? Math.sin(t * 70) * 2.5 * crackK : 0, alpha: 1 - clamp01((tv - 3.2) / 1.2) });
  if (u > -0.05) bs_embers(Math.max(0, u + 0.05), 101, 46, -120, -230, 240, 220, 1.4, 1.5, 110, 1);
  G.restore();
  if (u > 0 && u < 0.6) {                                        // dust skirt where the shards land
    const k = u / 0.6;
    ellipse([120, 104, 100], x - (130 + 170 * k) * S, fy - 10, (260 + 340 * k) * S, 18, 3, 170 * (1 - k));
  }
}
function bs_drawRemBell(r, cam) {
  const S = bs_artK('priest'), fy = r.fy, tv = r.tv, t = r.t, px = r.x - cam, bx = r.bx - cam;
  // the priest: a held white frame, then he crumbles into ash and bone
  const pk = 'bDead' + (r.p2 ? 't' : ''), ps = bs_priestDeadSpr(r.p2), [pw, pd] = bs_twins(pk, ps);
  const pfr = bs_frag(pk, ps, 4, 6, 0, -110), pb = 0.14, pu = tv - pb;
  glowAdd(px, fy - 100 * S, 140 * S, [90, 80, 130], Math.max(0, 1 - Math.abs(pu) / 0.5));
  if (pu > 0) bs_ashHeap(px, fy, 130 * S, tv, pb + 0.4, 23);
  G.save(); G.translate(px, fy); G.scale(r.f * S, S);
  bs_shatter(pfr, ps, pw, pd, pu, { pow: 170, lift: 150, grav: 1100, floor: -2, hot: clamp01(tv / pb), flash: 1 - clamp01(tv / 0.05),
    shake: pu < 0 ? Math.sin(t * 60) * 1.5 : 0, alpha: 1 - clamp01((tv - 3.0) / 1.2) });
  if (pu > -0.05) bs_embers(Math.max(0, pu + 0.05), 211, 26, -60, -190, 120, 180, 1.0, 1.4, 90, 1);
  G.restore();
  // the bell: drops on its snapped chains, strikes the floor and splits
  const bs = bs_bellSpr(r.p2), bkey = 'bBell' + (r.p2 ? 2 : 1), [bw, bd] = bs_twins(bkey, bs);
  const drop0 = 0.1, grav = 1500, h0 = Math.max(0, fy - r.bb), tf = Math.sqrt(2 * h0 / grav);
  const fu = clamp(tv - drop0, 0, tf), dy = 0.5 * grav * fu * fu, hitU = tv - drop0 - tf;
  const axleY = r.bb - 126 + dy, ang = r.ba + (0.22 - r.ba) * (tf > 0 ? fu / tf : 1);
  if (hitU < 0.35) {                                               // snapped chain ends, falling with it and fading
    const ch = bs_chainStrip(r.p2), al = 1 - clamp01(hitU / 0.35);
    for (const cx of [bx - 46, bx + 46]) bs_blit({ cv: ch.cv, x0: -7, y0: 0, w: 14, h: 640 }, cx, axleY - 640 - 12 + Math.min(dy, 60), al);
  }
  const bfr = bs_frag(bkey, bs, 3, 3, 0, 124);
  G.save(); G.translate(bx, hitU < 0 ? axleY : fy - 126); G.rotate(hitU < 0 ? ang : 0.22);
  bs_shatter(bfr, bs, bw, bd, hitU, { pow: 210, lift: 170, grav: 1300, floor: 126, hot: hitU < 0 ? clamp01((tv - drop0) / Math.max(0.05, tf)) * 0.8 : 1,
    flash: 1 - clamp01(tv / 0.05), alpha: 1 - clamp01((tv - 3.4) / 1.2) });
  G.restore();
  if (hitU >= 0 && hitU < 0.7) {                                    // the last toll: a ring of dust and sound
    const k = hitU / 0.7;
    ellipse([150, 128, 96], bx - 80 - 220 * k, fy - 12, 160 + 440 * k, 22, 3, 190 * (1 - k));
    arc(BS.SOUND, bx - 60 - 200 * k, fy - 70 - 60 * k, 120 + 400 * k, 140 + 120 * k, Math.PI * 1.1, Math.PI * 1.9, 2, 160 * (1 - k));
    if (hitU < 0.2) glowAdd(bx, fy - 40, 220, [140, 110, 60], 1 - hitU / 0.2);
  }
  if (hitU >= 0) bs_ashHeap(bx, fy, 200, tv, drop0 + tf + 0.3, 37);
}
function bs_drawRemRoot(r, cam) {
  const t = r.t, fy = r.fy, X0 = r.x - cam, hx = r.hx - cam, hy = r.hy, burst = 1.6;   // burst: bs_DeathFx climax
  const pre = clamp01(t / burst), after = t - burst;
  const shake = after < 0 ? Math.sin(t * 50) * 3 * pre : 0;
  // the root mass stays, charring; its ember seams cool for good
  const mk = 'rMass' + fy, mass = bs_spr(mk, -560, -40, 860, fy + 60, () => bs_paintRootMass(fy), 2);
  bs_blit(mass, X0 + shake, 0);
  const charK = 0.8 * clamp01(after / 1.6);
  if (charK > 0) bs_blit(bs_dark(mk, mass), X0, 0, charK);
  const veinA = after < 0 ? 0.6 + 0.4 * Math.sin(t * (8 + 14 * pre)) : Math.max(0, 1 - after / 3) * (0.5 + 0.5 * Math.sin(t * 9));
  if (veinA > 0) bs_blit(bs_spr('rVeins', -70, -310, 260, 470, bs_paintVeins, 2), hx + shake, hy, veinA);
  // the heart overloads, then is gone in the flash
  if (after < 0) {
    const R0 = 44 * (1 + 0.25 * pre + 0.08 * Math.sin(t * 30));
    glowAdd(hx, hy, R0 * (3 + 3 * pre), [170, 70, 20], 1);
    circle(BSA.OUT, hx + shake, hy, R0 + 2); circle(BS.EMBER, hx + shake, hy, R0); circle(BS.EMBER_HOT, hx + shake, hy, R0 * (0.6 + 0.3 * pre)); circle(BS.CORE, hx + shake, hy, R0 * (0.3 + 0.4 * pre));
  } else if (after < 2.5) {
    const k = after / 2.5;
    ellipse(BS.CHAR, hx - 40, hy - 46, 80, 92, 0, 230);                      // the burnt-out hollow
    circle(BS.EMBER, hx, hy, 40 * (1 - k), 2, 200 * (1 - k));
  } else ellipse(BS.CHAR, hx - 40, hy - 46, 80, 92, 0, 230);
  // the face cracks with the build-up and bursts on the climax
  const FS = bs_artK('face'), p2 = r.p2, key = 'rDead' + (p2 ? 2 : 1), s = bs_faceDeadSpr(p2), [wk, dk] = bs_twins(key, s);
  const fr = bs_frag(key, s, 6, 5, 0, -20), fx = X0 + 112;
  G.save(); G.translate(fx + shake, r.fc); G.scale(FS, FS);
  bs_shatter(fr, s, wk, dk, after, { pow: 340, lift: 260, grav: 1200, floor: (fy - r.fc) / FS - 2, hot: pre, flash: Math.max(1 - clamp01(t / 0.08), after < 0 ? 0 : 0), shake: 0,
    alpha: 1 - clamp01((after - 4) / 1.5) });
  G.restore();
  // embers drift up off the cooling husk for a while; ash settles
  if (after > -0.1) bs_embers(Math.max(0, after + 0.1), 307, 60, X0 - 220, fy - 330, 360, 330, 4.5, 2.2, 70, 1 - clamp01((after - 6) / 2));
}

/** Figures-scene wrapper: draws the boss scaled into a 110 px slot. */
function bs_figure(Cls, scale) {
  return () => {
    const b = new Cls(880, FLOOR_Y, 2); b.room_w = 1300; b.bs_layout(); b.state = 'idle'; b.phase2 = false;
    const o = {
      rect: new R(0, 0, 100, 140),
      draw(cam) {
        b.anim_t += 1 / 60; b.beatT += 1 / 60; if (b.beatT !== undefined) b.beat = Math.max(0, Math.sin(b.beatT * Math.PI * 2)) ** 6;
        const cx = o.rect.centerx - cam, by = o.rect.bottom;
        G.save(); G.beginPath(); G.rect(cx - 56, 0, 112, by + 6); G.clip();
        G.translate(cx, by); G.scale(scale, scale); G.translate(-b.figCenter(), -b.floor_y);
        b.draw(0); G.restore();
      },
    };
    return o;
  };
}
EXTRA_FIGURES.push({ name: 'Bellwarden', make: bs_figure(bs_Bellwarden, 0.4) });
EXTRA_FIGURES.push({ name: 'Mother of Cinders', make: bs_figure(bs_EmberRoot, 0.3) });
