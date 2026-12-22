// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does a painted title screen set the mood better than the code-drawn one?
// The painted title picture with living fire, light, mist and embers. Drawing only; until it has loaded
// artDrawTitle (art.js) shows the old scene.
const ST_IW = 1672, ST_PAD = 8, ST_K = (960 + ST_PAD * 2) / ST_IW; // picture px -> view units; a little larger than the view, so it can drift
let st_img = null, st_lit = null, st_sword = null, st_shade = null;
/** The sword in the bonfire, cut out of the picture: the flames burn behind it. */
const ST_SWORD = [[1406, 552], [1432, 552], [1434, 578], [1421, 586], [1405, 628], [1438, 649], [1434, 669], [1402, 656], [1370, 752], [1343, 757], [1382, 646], [1348, 639], [1350, 621], [1392, 626], [1409, 582]];
const ST_BOX = [1340, 545, 105, 220];
if (!window.PX_ONLY) { const im = new Image(); im.src = 'assets/sprites/bg-title.webp'; im.decode().then(() => { st_bake(im); st_img = im; }, () => {}); }
/** Baked once: the picture as the fire lights it (added with a flicker), and the sword. */
function st_bake(im) {
  const L = makeLayer(im.width, im.height); L.drawImage(im, 0, 0);
  L.globalCompositeOperation = 'multiply'; L.fillStyle = 'rgb(255,150,70)'; L.fillRect(0, 0, im.width, im.height);
  L.globalCompositeOperation = 'destination-in';
  const g = L.createRadialGradient(1362, 740, 60, 1362, 740, 1150);
  for (const [p, a] of [[0, 1], [0.25, 0.6], [0.6, 0.42], [0.85, 0.2], [1, 0]]) g.addColorStop(p, `rgba(0,0,0,${a})`);
  L.fillStyle = g; L.fillRect(0, 0, im.width, im.height); st_lit = L.canvas;
  const D = makeLayer(300, 90), d = D.createRadialGradient(45, 45, 0, 45, 45, 45); // soft shadow behind the menu lines
  d.addColorStop(0, 'rgba(8,5,16,0.72)'); d.addColorStop(0.5, 'rgba(8,5,16,0.5)'); d.addColorStop(1, 'rgba(8,5,16,0)');
  D.scale(300 / 90, 1); D.fillStyle = d; D.fillRect(0, 0, 90, 90); st_shade = D.canvas;
  const [x, y, w, h] = ST_BOX, S = makeLayer(w, h); S.translate(-x, -y); S.beginPath(); ST_SWORD.forEach(p => S.lineTo(p[0], p[1])); S.clip(); S.drawImage(im, 0, 0); st_sword = S.canvas;
}
/** Draws the painted title. False = not loaded yet. */
function st_title(t, controlsLine, metaLine) {
  if (!st_img || !SE_IMG.fire) return false;
  _artTheme = artTheme(1);
  const flick = 0.75 + 0.15 * Math.sin(t * 9) + 0.1 * Math.sin(t * 21 + 1);
  const ox = -ST_PAD + Math.sin(t * 0.13) * (ST_PAD - 1), oy = -5 + Math.sin(t * 0.17 + 1) * 4, X = x => x * ST_K + ox, Y = y => y * ST_K + oy;
  const pic = im => G.drawImage(im, ox, oy, st_img.width * ST_K, st_img.height * ST_K);
  G.save(); G.imageSmoothingQuality = 'high'; pic(st_img);
  G.globalCompositeOperation = 'lighter'; G.globalAlpha = 0.75 * flick; pic(st_lit); G.restore();
  // the gate breathes, the eye glimmers
  const br = 0.5 + 0.5 * Math.sin(t * 0.9);
  glowAdd(X(848), Y(672), 88, [120, 44, 16], 0.2 + 0.3 * br);
  glowAdd(X(419), Y(397), 16, [190, 100, 26], 0.4 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.3)));
  artFog(0, t, Y(800) - 96, 0, 0.34, 6);
  // fire: tall flames behind the sword, small ones before it
  const fx = X(1352), fy = Y(775);
  glowAdd(fx, fy - 26, 150, [96, 42, 14], 0.9 * flick);
  se_fire('wide', fx, fy, 84, t * 0.9, 2);
  G.drawImage(st_sword, X(ST_BOX[0]), Y(ST_BOX[1]), ST_BOX[2] * ST_K, ST_BOX[3] * ST_K);
  se_fire('wide', fx - 3, fy + 4, 30, t, 5, 1.5);
  glowAdd(fx, fy - 10, 52, [120, 60, 20], 0.7 * flick);
  for (let i = 0; i < 30; i++) { // embers
    const p = _artMod(t * (0.1 + 0.09 * hh(i)) + hh(i * 3), 1);
    const x = fx + Math.sin(t * (0.7 + hh(i * 5)) + i) * (6 + p * 46) + (hh(i * 7) - 0.5) * 50 - p * 60, y = fy - 24 - p * 330;
    rect(lerpCol([255, 210, 120], [150, 44, 16], p), x, y, 1.6, 1.6, 0, 0, 255 * (1 - p));
    if (i % 5 === 0) glowAdd(x, y, 8, [100, 40, 12], 0.7 * (1 - p));
  }
  G.drawImage(st_shade, W / 2 - 190, 335, 380, 105);
  artTitleOverlay(t, controlsLine, metaLine, 26);
  return true;
}
