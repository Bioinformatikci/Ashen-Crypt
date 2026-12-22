// PROTOTYPE - NOT FOR PRODUCTION
// Question: does the world still hold together when its last smooth shapes are pixels too?
// Reliquary, falling rock, toll wave, heart zone and the shrine's candles. Sheet: assets/px/more.png (design/v11/more_build.py).
const PM_FILE = 'more.png', PM_K = 1.5;
const PM_A = {"reliquary":[0,0,28,34,1],"toll":[30,0,50,24,4],"zone":[232,0,16,80,2],"candles3":[266,0,25,15,4]}; // x, y, w, h, frames
px_load(PM_FILE);
const pm_ok = () => !!PX_IMG[PM_FILE];
/** Frame f of a piece with its foot (bottom middle) at (x, y), screen px. flip mirrors it. */
function pm_s(name, f, x, y, flip = false, a = 1) {
  const [sx, sy, w, h, n] = PM_A[name], X = Math.round((x - w * PM_K / 2) * 2) / 2, Y = Math.round((y - h * PM_K) * 2) / 2;
  if (X > W || X + w * PM_K < 0 || a <= 0) return;
  G.save(); G.imageSmoothingEnabled = false; G.globalAlpha *= a;
  if (flip) { G.translate(2 * X + w * PM_K, 0); G.scale(-1, 1); }
  G.drawImage(PX_IMG[PM_FILE], sx + _artMod(f, n) * w, sy, w, h, X, Y, w * PM_K, h * PM_K); G.restore();
}

const pm_prevReliquary = cb_drawReliquary;
cb_drawReliquary = function (cx, fy, time, def, rise = 1) {
  if (!pm_ok()) return pm_prevReliquary(cx, fy, time, def, rise);
  const a = clamp01(rise), h = Math.round((1 - easeOut(a)) * 34) * PM_K, col = def ? (CB_RARITY[def.rarity] || CB_RARITY.common).col : PAL.EMBER;
  px_shadow(cx, fy, 50, 110);
  G.save(); G.beginPath(); G.rect(cx - 40, fy - 90, 80, 91); G.clip();        // it climbs out of the floor
  pm_s('reliquary', 0, cx, fy + 1 + h);
  G.restore();
  const y = fy - 27 + Math.round(Math.sin(time * 2.4) * 1.6) * PM_K;
  glowAdd(cx, y, 26, scaleCol(col, 0.8), (0.55 + 0.15 * Math.sin(time * 3)) * a);
  if (def && a > 0.6) cb_drawIcon(def, cx, y, 0.75, time);
  for (let i = 0; i < 3; i++) { const p = _artMod(time * 0.7 + i / 3, 1); pr_dot(col, cx - 9 + i * 9, fy - 14 - p * 30, 1, 255 * (p < 0.5 ? 1 : 0.5) * a); }
};

const pm_prevRock = rm_Rock.prototype.draw;
rm_Rock.prototype.draw = function (cam) {
  if (!pr_ok()) return pm_prevRock.call(this, cam);
  const x = this.x - cam, k = Math.min(1, this.t / tune.rm_rock_tele); if (pr_off(x, 60)) return;
  pb_spot(x, this.gy, 32, k);                                                 // the same danger spot the bosses use
  if (!this.falling) {                                                        // grit trickles from the crack above
    for (let i = 0; i < 5; i++) pr_dot(i & 1 ? [146, 128, 160] : [98, 82, 120], x - 7 + i * 3.5, _artMod(this.t * 300 + i * 47, 220), 1 + (i === 2));
    return;
  }
  const q = PR_A.stone.rock, turn = Math.floor(this.t * 14 + this.seed) % 4;   // tumbles in quarter turns, so its pixels stay whole
  G.save(); G.imageSmoothingEnabled = false; G.translate(Math.round(x), Math.round(this.y)); G.rotate(turn * Math.PI / 2);
  G.drawImage(pr_sheet(PR_FILE[pr_key()]), q[0], q[1], q[2], q[3], -q[2] * PR_K / 2, -q[3] * PR_K / 2, q[2] * PR_K, q[3] * PR_K); G.restore();
  for (let i = 0; i < 6; i++) pr_dot([176, 160, 188], x + (i % 3 - 1) * 10, this.y - 24 - i * 7 - (i % 3) * 5, 1, 230 - i * 34);
};

const pm_prevToll = bs_TollWave.prototype.draw;
bs_TollWave.prototype.draw = function (cam) {
  if (!pm_ok()) return pm_prevToll.call(this, cam);
  const x = this.x - cam, y = this.floor_y;
  glowAdd(x, y - 10, 46, [70, 56, 30], 1);
  pm_s('toll', Math.floor(this.t * 14), x - this.dir * 22, y + 1, this.dir < 0);
  for (let i = 0; i < 3; i++) pr_dot([246, 204, 116], x - this.dir * (4 + _artMod(this.t * 80 + i * 13, 40)), y - 2 - (i & 1) * 4);
};

/** The Mother's heart-grab zone: ember haze over the floor from x0 to x1, denser as k goes 0..1. */
function pm_zone(x0, x1, fy, k, time) {
  const [sx, sy, w, h] = PM_A.zone, f = Math.floor(time * 7) % 2, s = PM_K; x0 = Math.max(-w * s, Math.round(x0));
  G.save(); G.imageSmoothingEnabled = false; G.beginPath(); G.rect(x0, fy - h * s, x1 - x0, h * s); G.clip(); G.globalAlpha *= 0.4 + 0.6 * clamp01(k);
  for (let x = x0; x < Math.min(x1, W); x += w * s) G.drawImage(PX_IMG[PM_FILE], sx + f * w, sy, w, h, x, fy - h * s, w * s, h * s);
  G.restore();
}
