// PROTOTYPE - NOT FOR PRODUCTION
// Question: Can every skull cut the air in its own way, with an arc that moves and sits on the real hit box?
// The moving cut of each swing, what flies off it, what each skull leaves behind in a roll and on a struck enemy, and the
// old skull thrown away at a swap. Drawing only: reads the player, never touches hit boxes, timing, rng() or vrand().
// Sheets: design/v11/hero_slash_build.py. Rows: down, up, thrust, low, air; frames 0-3 while the hit is live, 4-7 after.
'use strict';
const PXS_GEO = {"wanderer":[88,82,26,52],"shade":[83,82,26,52],"warden":[106,82,26,52],"wick":[73,82,26,52],"hush":[81,82,26,52],"gravedigger":[100,82,26,52],"glasscrown":[86,82,26,52],"ebb":[86,82,26,52],"millstone":[94,82,26,52],"rotbeak":[84,82,26,52],"cradle":[112,82,26,52],"cracked":[84,82,26,52]};
const PXS_ROW = { attack1: 0, attack2: 1, attack3: 2, crouchAtk: 3, airAttack: 4 };
for (const k in PXS_GEO) px_load('slash-' + k + '.png');
Object.assign(CONFIG, {
  pxs_fade: { value: 0.026, min: 0.01, max: 0.08, step: 0.002 },  // s per picture while a cut falls apart (4 pictures)
  pxs_bits: { value: 1, min: 0, max: 2, step: 0.1 },               // amount of chips, sparks and grains (0 = none)
});

// ---------------------------------------------------------------- the cut
/** Draws frame i of a cut with the hero's feet at (x, y), screen px. */
function pxs_cut(key, row, i, x, y, facing, size = 1) {
  const g = PXS_GEO[key], im = PX_IMG['slash-' + key + '.png']; if (!g || !im || i < 0 || i > 7) return;
  const [w, h, ax, ay] = g, k = PXH_SCALE * size; G.save(); G.imageSmoothingEnabled = false; G.translate(Math.round(x), Math.round(y)); G.scale(facing >= 0 ? k : -k, k);
  G.drawImage(im, i * w, row * h, w, h, -ax, -ay, w, h); G.restore();
}
/** The cut of a one-colour shadow, in the shadow's own space (called by pxh_draw). */
function pxs_ghost(key, anim, i, c, k) {
  const g = PXS_GEO[key], row = PXS_ROW[anim]; if (!g || row === undefined) return; const im = pxh_washed('slash-' + key + '.png', c, k); if (!im) return;
  G.drawImage(im, (i ? 2 : 0) * g[0], row * g[1], g[0], g[1], -g[2], -g[3], g[0], g[1]);
}

// ---------------------------------------------------------------- bits: a fixed pool of small whole-pixel pieces
const PXS_N = 90, PXS_P = Array.from({ length: PXS_N }, () => ({ t: 0, d: 1, x: 0, y: 0, vx: 0, vy: 0, g: 0, el: 'ivory', bit: null, n: 1, fl: 0 }));
let _pxsI = 0, _pxsH = 1;
const pxs_h = () => hh(_pxsH = (_pxsH + 1) % 100003); // drawing-only dice
/** el: tones; bits: drawings used for every other piece; g: gravity; up: starting lift; n: pieces per hit; roll: how often a roll sheds one, s. */
const PXS_SKIN = {
  wanderer: { el: 'fire', bits: ['ember0', 'ember1'], g: -40, up: 60, n: 5, roll: 0.05 },
  shade: { el: 'blue', bits: ['soul0', 'soul1'], g: -60, up: 20, n: 4, roll: 0.03 },
  warden: { el: 'ivory', bits: ['rock0', 'rock1'], g: 900, up: 200, n: 4, roll: 0.05 },
  wick: { el: 'fire', bits: ['flameA', 'flameB', 'flameC'], g: -120, up: 50, n: 6, roll: 0.03 },
  hush: { el: 'gold', bits: [], g: 0, up: 0, n: 4, roll: 0.05 },
  gravedigger: { el: 'earth', bits: ['clod0', 'clod1'], g: 900, up: 230, n: 5, roll: 0.04 },
  glasscrown: { el: 'glass', bits: ['shardR', 'shardDR', 'shardD'], g: 700, up: 170, n: 6, roll: 0.05 },
  ebb: { el: 'sand', bits: [], g: 420, up: 90, n: 9, roll: 0.02 },
  millstone: { el: 'gold', bits: ['slab0', 'slab1'], g: 800, up: 180, n: 6, roll: 0.03 },
  rotbeak: { el: 'rot', bits: ['drop', 'bubble'], g: 500, up: 140, n: 6, roll: 0.04 },
  cradle: { el: 'rose', bits: ['needle'], g: 60, up: 40, n: 4, roll: 0.05 } };
/** What a struck body shows: the star's colour. */
const PXS_STAR = { wanderer: 'ivory', shade: 'blue', warden: 'ivory', wick: 'fire', hush: 'gold', gravedigger: 'earth', glasscrown: 'glass', ebb: 'sand', millstone: 'slate', rotbeak: 'rot', cradle: 'rose' };
function pxs_bit(S, x, y, vx, vy, d) {
  const q = PXS_P[_pxsI = (_pxsI + 1) % PXS_N]; q.t = q.d = d; q.x = x; q.y = y; q.vx = vx; q.vy = vy; q.g = S.g; q.el = S.el;
  q.bit = S.bits.length && pxs_h() < 0.55 ? S.bits[Math.floor(pxs_h() * S.bits.length)] : null; q.n = pxs_h() < 0.35 ? 2 : 1; q.fl = pxs_h() < 0.5 ? -1 : 1;
}
/** Pieces thrown from (x, y) along dir; k: how many, 1 = a light hit. */
function pxs_spray(key, x, y, dir, k) {
  const S = PXS_SKIN[key]; if (!S) return; const n = Math.round(S.n * k * tune.pxs_bits);
  for (let i = 0; i < n; i++) pxs_bit(S, x + (pxs_h() - 0.5) * 22, y + (pxs_h() - 0.5) * 34, dir * (50 + 210 * pxs_h()), -S.up * (0.3 + pxs_h()) + (pxs_h() - 0.5) * 80, 0.22 + 0.24 * pxs_h());
}
on('enemyHit', (g, en, out, died, src) => {
  const p = g.player; if (!p || !en || !en.rect || en.blocked || src !== 'melee') return;
  const r = en.rect, d = r.centerx >= p.rect.centerx ? 1 : -1, key = p.actionSkull, x = d > 0 ? r.left + Math.min(10, r.w * 0.3) : r.right - Math.min(10, r.w * 0.3);
  const fin = p.action === 'attack' && p.comboStep === 2 && !p.airAtk; pxs_spray(key, x, r.centery - r.h * 0.1, d, fin ? 1.6 : 1);
  if (PXS_HITS.length < 6) PXS_HITS.push({ key, x, y: r.centery - r.h * 0.12, d, t: 0, fin, up: p.comboStep === 1 && !p.airAtk ? -1 : 1 });
});
const PXS_HITS = [], PXS_HIT_T = 0.13;

// ---------------------------------------------------------------- the skull he takes off
const PXS_TOSS = { t: 0, key: null, x: 0, y: 0, vx: 0, vy: 0, fy: 0, r: 0, f: 1 };
/** The old skull goes over the shoulder. */
function pxs_toss(p, key) { const T = PXS_TOSS; T.t = 0.62; T.key = key; T.f = p.facing; T.x = p.rect.centerx - p.facing * 4; T.y = p.rect.top + 2; T.vx = -p.facing * 95; T.vy = -235; T.fy = p.rect.bottom - 11; T.r = 0; }

// ---------------------------------------------------------------- clocks
const pxs_reset = () => { for (const q of PXS_P) q.t = 0; PXS_HITS.length = 0; PXS_TOSS.t = 0; };
on('roomEnter', pxs_reset); on('respawn', pxs_reset); on('runStart', pxs_reset);
on('actionStart', p => { p.pxSlNew = true; });
on('update', (g, dt) => {
  const p = g.player; if (!p) return;
  for (const q of PXS_P) if (q.t > 0) { q.t -= dt; q.vy += q.g * dt; q.vx *= 1 - 2.5 * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
  for (const h of PXS_HITS) h.t += dt; keepIf(PXS_HITS, h => h.t < PXS_HIT_T);
  const T = PXS_TOSS; if (T.t > 0) { T.t -= dt; T.vy += 1100 * dt; T.x += T.vx * dt; T.y += T.vy * dt; T.r += dt * 13; if (T.y > T.fy && T.vy > 0) { T.y = T.fy; T.vy *= -0.42; T.vx *= 0.6; } }
  // the cut: follows him while it can hit, then stays where it was made and falls apart
  const s = p.pxSl || (p.pxSl = { t: -1, live: false, x: 0, y: 0, f: 1, key: 'wanderer', row: 0, i: 0 });
  if (p.action === 'attack' && !p.dead) {
    const S = SK(p.actionSkull), k = p.atkK || 1, a0 = S.active[0] * k, a1 = S.active[1] * k;
    if (p.pxSlNew && p.actionT >= a0) { p.pxSlNew = false; s.live = true; s.t = 0; s.key = p.actionSkull; s.size = p.hv ? tune.hv_slash : 1; s.row = p.hv ? 0 : p.airAtk ? (s.key === 'wick' ? 0 : 4) : p.comboStep === 2 ? 2 : p.crouching ? 3 : p.comboStep; }
    if (s.live) { if (p.actionT <= a1) { s.i = Math.min(3, Math.floor((p.actionT - a0) / Math.max(0.01, a1 - a0) * 4)); s.x = p.rect.centerx; s.y = p.rect.bottom + (p.crouching && s.row === 2 ? 12 : 0); s.f = p.facing; } else s.live = false; }
  } else s.live = false;
  if (!s.live && s.t >= 0) { s.t += dt; s.i = 4 + Math.floor(s.t / tune.pxs_fade); if (s.i > 7) s.t = -1; }
  if (p.action === 'dodge' && !p.dead) { // what a roll sheds
    p.pxShed = (p.pxShed || 0) - dt; const S = PXS_SKIN[p.actionSkull];
    if (S && p.pxShed <= 0 && tune.pxs_bits > 0) { p.pxShed = S.roll; pxs_bit(S, p.rect.centerx - p.facing * (8 + 12 * pxs_h()), p.rect.bottom - 4 - 34 * pxs_h(), -p.facing * 60 * pxs_h(), -S.up * 0.5 * pxs_h(), 0.2 + 0.2 * pxs_h()); }
  } else p.pxShed = 0;
});

// ---------------------------------------------------------------- drawing
/** Called by the player's draw (px_hero.js): the thrown skull and the cut. */
function pxs_drawPlayer(p, cam) {
  const T = PXS_TOSS;
  if (T.t > 0 && (T.t > 0.2 || Math.floor(T.t * 30) & 1)) { G.save(); G.translate(Math.round(T.x - cam), Math.round(T.y)); G.rotate(-T.f * Math.floor(T.r / 1.5708) * Math.PI / 2); px_skullIcon(T.key, 0, 0, PXH_SCALE, { facing: T.f }); G.restore(); }
  const s = p.pxSl; if (s && s.t >= 0 && !p.dead) pxs_cut(s.key, s.row, s.i, s.x - cam, s.y, s.f, s.size);
}
/** The mark a blow leaves on the struck body for a few frames: thin, so the enemy's own signs stay visible. */
function pxs_mark(h, cam) {
  const R = PV_RAMP[PXS_STAR[h.key]], q = h.t / PXS_HIT_T, x = h.x - cam, y = h.y, d = h.d, L = (h.fin ? 40 : 26) * (0.55 + 0.45 * easeOut(Math.min(1, q * 2.5))), W = q < 0.5 ? 3 : 1.5, P = PV_PRIM, c = _pvHex(R[q < 0.45 ? 4 : 3]), c2 = _pvHex(R[2]), a = q < 0.75 ? 255 : 120;
  const cut = (dx, dy, l, o = 0) => { const n = Math.hypot(dx, dy), ux = dx / n * l * d, uy = dy / n * l * h.up; P.line(c2, [x - ux + o, y - uy + 1.5], [x + ux + o, y + uy + 1.5], W, a); P.line(c, [x - ux * 0.8 + o, y - uy * 0.8], [x + ux * 0.8 + o, y + uy * 0.8], W, a); };
  switch (h.key) {
    case 'shade': cut(1, 0.9, L * 0.7, -4); cut(1, 0.9, L * 0.7, 6); break;                 // struck twice
    case 'warden': cut(1, 0.55, L * 0.9); cut(0.25, 1, L * 0.45); break;
    case 'hush': cut(1, 0.05, L); break;                                                     // one clean line
    case 'glasscrown': for (const [u, v] of [[1, 0.2], [0.5, 1], [-0.7, 0.8]]) cut(u, v, L * 0.55); break; // a crack in a pane
    case 'millstone': case 'gravedigger': P.ellipse(c, x - L * 0.6, y - L * 0.4, L * 1.2, L * 0.8, W, a); break; // blunt: a ring, not a cut
    case 'rotbeak': for (const o of [-8, 0, 8]) cut(0.45, 1, L * 0.5, o); break;             // three talons
    case 'cradle': for (let i = -1; i < 2; i++) { cut(1, 0.6, L * 0.28, i * 11); cut(1, -0.6, L * 0.28, i * 11); } break; // stitches
    case 'ebb': case 'wick': break;                                                           // grains and flames say it
    default: cut(1, h.fin ? 0.06 : 0.75, L);
  }
}
on('drawFront', (g, cam) => {
  if (!pv_ready()) return; _pvFx = cam % PV_U;
  for (const h of PXS_HITS) pxs_mark(h, cam);
  for (const q of PXS_P) {
    if (q.t <= 0) continue; const x = q.x - cam, y = q.y, k = q.t / q.d; if (x < -20 || x > 980 || (k < 0.25 && Math.floor(q.t * 40) & 1)) continue;
    if (q.bit && k > 0.3) pv_bit(q.bit, x, y, q.fl); else { G.fillStyle = PV_RAMP[q.el][Math.max(1, Math.min(4, 1 + Math.floor(k * 3.6)))]; pv_sq(x, y, k > 0.5 ? q.n : 1); }
  }
});
