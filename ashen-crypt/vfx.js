// PROTOTYPE - NOT FOR PRODUCTION
// vfx.js — combat VFX layer (owner: visual agent V5). Hooks only; draw code never calls rng() or changes gameplay state.
'use strict';
// Loaded last. Listens to enemyHit / skillUsed / update / roomEnter and draws through drawBack (under
// every figure, projectile and telegraph) and drawFront (small, short, alpha-capped bits only).
//  - Rule: anything larger than a hand (rings, shockwaves, fire blooms, afterimage auras, cracks) goes
//    to the BACK layer, so enemies, the player, hazards and windup telegraphs always sit on top of it.
//    The FRONT layer holds only impact stars, sparks, chips, embers and glass bits, capped at 60% alpha.
//  - Particles are a fixed typed-array pool (VX_CAP, oldest overwritten) drawn as cached sprites.
//  - Every gradient lives in a sprite cache built once; nothing builds a gradient or uses shadowBlur per frame.
//  - Cosmetic randomness is a private xorshift (vx_r), so this layer never touches rng() or the vrand() stream.

// ---------------------------------------------------------------- cosmetic randomness (private)
let _vxS = 0x2545F491;
function vx_r() { _vxS ^= _vxS << 13; _vxS ^= _vxS >>> 17; _vxS ^= _vxS << 5; return (_vxS >>> 0) / 4294967296; }
function vx_u(a, b) { return a + (b - a) * vx_r(); }

const VX_FRONT_A = 0.6; // bible §9: any VFX over enemies ≤ 60% alpha
const VX_IVORY = [255, 241, 214], VX_BONE = [232, 220, 196], VX_BLUE = [127, 178, 255], VX_ORANGE = [255, 138, 30];
const VX_GOLD = [217, 164, 65], VX_CYAN = [159, 216, 255], VX_DIRT = [107, 82, 50];
const VX_ROCK = { ossuary: [90, 76, 140], kiln: [122, 58, 36], choir: [92, 110, 142] };

// ---------------------------------------------------------------- sprite cache
const _vxSpr = new Map();
/** Cached sprite of w×h logical px drawn at SPRITE_K by fn(ctx, w, h). Built once per key. */
function vx_spr(key, w, h, fn) {
  let c = _vxSpr.get(key);
  if (!c) {
    const L = makeLayer(w * SPRITE_K, h * SPRITE_K);
    L.setTransform(SPRITE_K, 0, 0, SPRITE_K, 0, 0);
    fn(L, w, h);
    c = { cv: L.canvas, w, h }; _vxSpr.set(key, c);
  }
  return c;
}
const _vxRGBA = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
/** Soft radial glow (3 stops), colour col. */
function vx_glow(col) {
  return vx_spr('glow' + col, 64, 64, (L) => {
    const g = L.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, _vxRGBA(col, 1)); g.addColorStop(0.35, _vxRGBA(col, 0.45)); g.addColorStop(1, _vxRGBA(col, 0));
    L.fillStyle = g; L.fillRect(0, 0, 64, 64);
  });
}
/** A soft ball of dust that thins out: col at (x, y), radius r, strength a 0..1. */
function dustPuff(col, x, y, r, a) { const o = G.globalAlpha; G.globalAlpha = o * clamp01(a); G.drawImage(vx_glow(col).cv, x - r, y - r, r * 2, r * 2); G.globalAlpha = o; }
/** Four-ray impact star with an ivory core (light hits), or a 10-spike burst (heavy / slam). */
function vx_star(spiky, col) {
  return vx_spr('star' + (spiky ? 'S' : '4') + col, 96, 96, (L) => {
    const c = 48, g = L.createRadialGradient(c, c, 0, c, c, 30);
    g.addColorStop(0, 'rgba(255,250,236,1)'); g.addColorStop(0.3, _vxRGBA(col, 0.7)); g.addColorStop(1, _vxRGBA(col, 0));
    L.fillStyle = g; L.fillRect(0, 0, 96, 96);
    const n = spiky ? 10 : 4;
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n + (spiky ? (hh(i * 7 + 3) - 0.5) * 0.35 : 0);
      const len = spiky ? 26 + 20 * hh(i * 13 + 1) : (i % 2 ? 30 : 46), wd = spiky ? 4.5 : 3;
      const ca = Math.cos(a), sa = Math.sin(a);
      L.beginPath(); L.moveTo(c - sa * wd, c + ca * wd); L.lineTo(c + ca * len, c + sa * len); L.lineTo(c + sa * wd, c - ca * wd); L.closePath();
      const lg = L.createLinearGradient(c, c, c + ca * len, c + sa * len);
      lg.addColorStop(0, 'rgba(255,250,236,1)'); lg.addColorStop(0.5, _vxRGBA(col, 0.85)); lg.addColorStop(1, _vxRGBA(col, 0));
      L.fillStyle = lg; L.fill();
    }
  });
}
/** Ring with a soft band (shockwaves, silence rings, glass rings). Radius 60 inside a 128 box. */
function vx_ring(col) {
  return vx_spr('ring' + col, 128, 128, (L) => {
    const g = L.createRadialGradient(64, 64, 40, 64, 64, 62);
    g.addColorStop(0, _vxRGBA(col, 0)); g.addColorStop(0.72, _vxRGBA(col, 0.9)); g.addColorStop(0.85, 'rgba(255,248,230,0.9)'); g.addColorStop(1, _vxRGBA(col, 0));
    L.fillStyle = g; L.beginPath(); L.arc(64, 64, 63, 0, Math.PI * 2); L.fill();
  });
}
/** Soft dust puff in col. */
function vx_puff(col) {
  return vx_spr('puff' + col, 32, 32, (L) => {
    const g = L.createRadialGradient(14, 14, 0, 16, 16, 16);
    g.addColorStop(0, _vxRGBA(col, 0.9)); g.addColorStop(0.6, _vxRGBA(col, 0.5)); g.addColorStop(1, _vxRGBA(col, 0));
    L.fillStyle = g; L.fillRect(0, 0, 32, 32);
  });
}
/** Outlined bone chip (2-tone, warm outline). */
function vx_chip() {
  return vx_spr('chip', 12, 6, (L) => {
    L.lineJoin = 'round';
    const P = () => { L.beginPath(); L.moveTo(1.5, 3); L.lineTo(3.5, 1); L.lineTo(9, 1.6); L.lineTo(10.5, 3.4); L.lineTo(8, 5); L.lineTo(3, 4.6); L.closePath(); };
    P(); L.strokeStyle = 'rgb(26,15,18)'; L.lineWidth = 1.5; L.stroke();
    P(); L.fillStyle = 'rgb(232,220,196)'; L.fill();
    L.fillStyle = 'rgb(184,168,140)'; L.fillRect(3.5, 3.4, 5, 1.2);
  });
}
/** Chunk of rubble / earth clod in col (outlined, lit top). */
function vx_rock(col) {
  return vx_spr('rock' + col, 12, 12, (L) => {
    const P = () => { L.beginPath(); L.moveTo(2, 7); L.lineTo(4, 2.5); L.lineTo(8.5, 2); L.lineTo(10.5, 6); L.lineTo(8, 10); L.lineTo(3.5, 9.5); L.closePath(); };
    P(); L.strokeStyle = 'rgb(26,15,18)'; L.lineWidth = 1.5; L.lineJoin = 'round'; L.stroke();
    P(); L.fillStyle = _vxRGBA(scaleCol(col, 0.75), 1); L.fill();
    L.beginPath(); L.moveTo(4, 2.8); L.lineTo(8.5, 2.3); L.lineTo(9.6, 4.6); L.lineTo(4.5, 5); L.closePath(); L.fillStyle = _vxRGBA(lerpCol(col, [255, 241, 214], 0.25), 1); L.fill();
  });
}
/** Ember dot: hot core + soft halo (additive). */
function vx_ember(col) {
  return vx_spr('emb' + col, 12, 12, (L) => {
    const g = L.createRadialGradient(6, 6, 0, 6, 6, 6);
    g.addColorStop(0, 'rgba(255,246,210,1)'); g.addColorStop(0.3, _vxRGBA(col, 0.9)); g.addColorStop(1, _vxRGBA(col, 0));
    L.fillStyle = g; L.fillRect(0, 0, 12, 12);
  });
}
/** Grey ash flake. */
function vx_ash() {
  return vx_spr('ash', 6, 4, (L) => { L.fillStyle = 'rgb(122,112,118)'; L.beginPath(); L.moveTo(0.5, 2); L.lineTo(3, 0.5); L.lineTo(5.5, 1.8); L.lineTo(3, 3.5); L.closePath(); L.fill(); });
}
/** Spark streak: thin hot line fading to the tail (drawn along its velocity, additive). */
function vx_streak(col) {
  return vx_spr('stk' + col, 48, 6, (L) => {
    const g = L.createLinearGradient(0, 0, 48, 0);
    g.addColorStop(0, _vxRGBA(col, 0)); g.addColorStop(0.7, _vxRGBA(col, 0.8)); g.addColorStop(1, 'rgba(255,250,236,1)');
    L.fillStyle = g; L.beginPath(); L.moveTo(0, 3); L.lineTo(44, 1.2); L.lineTo(48, 3); L.lineTo(44, 4.8); L.closePath(); L.fill();
  });
}
/** Crystal shard (Glass Crown): translucent cyan with a white facet. */
function vx_glass() {
  return vx_spr('glass', 10, 6, (L) => {
    L.beginPath(); L.moveTo(0.5, 3); L.lineTo(4, 0.5); L.lineTo(9.5, 3); L.lineTo(4, 5.5); L.closePath();
    L.fillStyle = 'rgba(159,216,255,0.75)'; L.fill(); L.strokeStyle = 'rgba(235,250,255,0.95)'; L.lineWidth = 0.8; L.stroke();
    L.beginPath(); L.moveTo(4, 0.8); L.lineTo(8, 2.9); L.lineTo(4, 3); L.closePath(); L.fillStyle = 'rgba(255,255,255,0.8)'; L.fill();
  });
}
/** Flame tongue for the Pyre Bloom wave: hot white base, gold body, orange tip fading out. */
function vx_flame() {
  return vx_spr('flame', 32, 72, (L) => {
    L.beginPath(); L.moveTo(16, 2);
    L.bezierCurveTo(22, 20, 31, 36, 29, 54); L.bezierCurveTo(28, 66, 21, 71, 16, 71);
    L.bezierCurveTo(11, 71, 4, 66, 3, 54); L.bezierCurveTo(1, 38, 12, 26, 16, 2); L.closePath();
    const g = L.createLinearGradient(0, 72, 0, 0);
    g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(0.3, 'rgba(255,190,80,0.95)'); g.addColorStop(0.65, 'rgba(255,110,26,0.8)'); g.addColorStop(1, 'rgba(200,40,10,0)');
    L.fillStyle = g; L.fill();
  });
}
/** Ember Slash crescent (facing right, centred). */
function vx_crescent() {
  return vx_spr('cres', 96, 96, (L) => {
    L.beginPath(); L.arc(30, 48, 44, -1.25, 1.25); L.arc(18, 48, 40, 1.05, -1.05, true); L.closePath();
    const g = L.createLinearGradient(0, 0, 96, 0);
    g.addColorStop(0, 'rgba(255,90,20,0)'); g.addColorStop(0.55, 'rgba(255,138,30,0.9)'); g.addColorStop(0.85, 'rgba(255,214,120,1)'); g.addColorStop(1, 'rgba(255,246,220,1)');
    L.fillStyle = g; L.fill();
  });
}
/** Hush clock face: gold ring, 12 ticks, two thin hands (rotated as a whole). */
function vx_clock() {
  return vx_spr('clock', 128, 128, (L) => {
    L.strokeStyle = 'rgba(240,206,110,0.95)'; L.lineWidth = 2;
    L.beginPath(); L.arc(64, 64, 58, 0, Math.PI * 2); L.stroke();
    L.lineWidth = 1; L.beginPath(); L.arc(64, 64, 50, 0, Math.PI * 2); L.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, r0 = i % 3 ? 51 : 44;
      L.lineWidth = i % 3 ? 1.5 : 3; L.beginPath(); L.moveTo(64 + Math.cos(a) * r0, 64 + Math.sin(a) * r0); L.lineTo(64 + Math.cos(a) * 57, 64 + Math.sin(a) * 57); L.stroke();
    }
  });
}
/** Ground crack decal for the Grave Slam (dark fissures with an ember seam). */
function vx_crack() {
  return vx_spr('crack', 220, 20, (L) => {
    L.lineCap = 'round'; L.lineJoin = 'round';
    const path = (side, seed) => {
      const pts = [[110, 10]]; let x = 110, y = 10;
      for (let i = 0; i < 7; i++) { x += side * (10 + 6 * hh(seed + i)); y = 10 + (hh(seed + i * 5) - 0.5) * 10; pts.push([x, y]); }
      return pts;
    };
    for (const [side, seed] of [[1, 3], [-1, 11], [1, 29], [-1, 41]]) {
      const pts = path(side, seed);
      L.beginPath(); L.moveTo(pts[0][0], pts[0][1]); for (const q of pts) L.lineTo(q[0], q[1]);
      L.strokeStyle = 'rgba(26,15,18,0.95)'; L.lineWidth = 3; L.stroke();
      L.strokeStyle = 'rgba(255,138,30,0.8)'; L.lineWidth = 1; L.stroke();
    }
  });
}

// ---------------------------------------------------------------- particle pool
const VX_CAP = 220;
const vxP = {
  x: new Float32Array(VX_CAP), y: new Float32Array(VX_CAP), vx: new Float32Array(VX_CAP), vy: new Float32Array(VX_CAP),
  life: new Float32Array(VX_CAP), tot: new Float32Array(VX_CAP), size: new Float32Array(VX_CAP), rot: new Float32Array(VX_CAP),
  vr: new Float32Array(VX_CAP), grav: new Float32Array(VX_CAP), floor: new Float32Array(VX_CAP), drag: new Float32Array(VX_CAP),
  kind: new Uint8Array(VX_CAP), layer: new Uint8Array(VX_CAP), col: new Array(VX_CAP).fill(null), next: 0, live: 0,
};
// kinds: 0 chip, 1 puff, 2 ember, 3 ash, 4 spark streak, 5 rock, 6 glass, 7 wisp (blue glow)
const VX_ADD = [false, false, true, false, true, false, true, true];
/** Spawn one pooled particle. layer 0 = back (under figures), 1 = front. col only for coloured kinds. */
function vx_p(kind, layer, x, y, vx, vy, life, size, grav, floorY, col, drag) {
  const P = vxP, i = P.next; P.next = (i + 1) % VX_CAP;
  P.x[i] = x; P.y[i] = y; P.vx[i] = vx; P.vy[i] = vy; P.life[i] = P.tot[i] = life; P.size[i] = size;
  P.rot[i] = vx_u(0, Math.PI); P.vr[i] = vx_u(-14, 14); P.grav[i] = grav; P.floor[i] = floorY || 1e9; P.drag[i] = drag || 0;
  P.kind[i] = kind; P.layer[i] = layer; P.col[i] = col || null;
}
/** n particles thrown around angle ang ± spread. */
function vx_spray(kind, layer, x, y, ang, spread, n, speed, life, size, grav, floorY, col, drag) {
  for (let i = 0; i < n; i++) {
    const a = ang + vx_u(-spread, spread), s = speed * vx_u(0.5, 1);
    vx_p(kind, layer, x, y, Math.cos(a) * s, Math.sin(a) * s, life * vx_u(0.7, 1), size * vx_u(0.8, 1.2), grav, floorY, col, drag);
  }
}
function vx_clear() { vxP.life.fill(0); for (let i = 0; i < VX_FX.length; i++) VX_FX[i].on = false; vxDash = null; }
function vx_stepParticles(dt) {
  const P = vxP;
  for (let i = 0; i < VX_CAP; i++) {
    if (P.life[i] <= 0) continue;
    P.life[i] -= dt;
    const k = P.kind[i];
    if (P.drag[i] > 0) { const d = Math.max(0, 1 - P.drag[i] * dt); P.vx[i] *= d; P.vy[i] *= d; }
    P.vy[i] += P.grav[i] * dt; P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.rot[i] += P.vr[i] * dt;
    if (k === 3) P.x[i] += Math.sin(P.life[i] * 7 + i) * 18 * dt; // ash flutters
    if ((k === 0 || k === 5) && P.y[i] > P.floor[i] && P.vy[i] > 0) { P.y[i] = P.floor[i]; P.vy[i] *= -0.3; P.vx[i] *= 0.5; P.vr[i] *= 0.4; }
  }
}
/** Draws one layer: normal kinds first, then additive kinds in one 'lighter' pass. */
function vx_drawParticles(layer, cam) {
  const P = vxP, m = G.getTransform(), ga = G.globalAlpha, cap = layer ? VX_FRONT_A : 1;
  const th = (typeof _artTheme !== 'undefined' && _artTheme) || null;
  const dustCol = th ? lerpCol(th.ambient, [36, 30, 40], 0.45) : [80, 72, 96];
  const rockCol = (th && VX_ROCK[th.key]) || VX_ROCK.ossuary;
  for (let pass = 0; pass < 2; pass++) {
    const add = pass === 1;
    if (add) G.globalCompositeOperation = 'lighter';
    let dirty = false;
    for (let i = 0; i < VX_CAP; i++) {
      if (P.life[i] <= 0 || P.layer[i] !== layer) continue;
      const kd = P.kind[i]; if (VX_ADD[kd] !== add) continue;
      const x = P.x[i] - cam, y = P.y[i]; if (x < -40 || x > 1000) continue;
      const q = P.life[i] / P.tot[i], s = P.size[i];
      let spr, w, h, a, rot = P.rot[i];
      if (kd === 0) { spr = vx_chip(); w = s * 3; h = s * 1.5; a = Math.min(1, q * 3); }
      else if (kd === 1) { spr = vx_puff(P.col[i] || dustCol); w = h = s * (2.2 - q); a = 0.42 * q; rot = 0; }
      else if (kd === 2) { spr = vx_ember(P.col[i] || VX_ORANGE); w = h = s * (0.6 + 0.4 * q) * 2; a = Math.min(1, q * 2); rot = 0; }
      else if (kd === 3) { spr = vx_ash(); w = s * 2; h = s * 1.3; a = Math.min(0.85, q * 1.6); }
      else if (kd === 4) { spr = vx_streak(P.col[i] || VX_IVORY); w = s * 9 * (0.5 + 0.5 * q); h = s * 1.2; a = q; rot = Math.atan2(P.vy[i], P.vx[i]); }
      else if (kd === 5) { spr = vx_rock(P.col[i] || rockCol); w = h = s * 2; a = Math.min(1, q * 3); }
      else if (kd === 6) { spr = vx_glass(); w = s * 2.4; h = s * 1.4; a = Math.min(1, q * 2.5); }
      else { spr = vx_glow(P.col[i] || VX_BLUE); w = s * 2 * (1.5 - 0.5 * q); h = w * 1.6; a = 0.5 * q; rot = 0; }
      G.globalAlpha = ga * Math.min(cap, a);
      if (rot) {
        const c = Math.cos(rot), sn = Math.sin(rot);
        G.setTransform(m.a * c + m.c * sn, m.b * c + m.d * sn, m.c * c - m.a * sn, m.d * c - m.b * sn, m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f);
        G.drawImage(spr.cv, kd === 4 ? -w : -w / 2, -h / 2, w, h); dirty = true;
      } else {
        if (dirty) { G.setTransform(m); dirty = false; }
        G.drawImage(spr.cv, x - w / 2, y - h / 2, w, h);
      }
    }
    G.setTransform(m);
  }
  G.globalCompositeOperation = 'source-over'; G.globalAlpha = ga;
}

// ---------------------------------------------------------------- shape effects (pooled objects)
const VX_FX = [];
for (let i = 0; i < 48; i++) VX_FX.push({ on: false, kind: '', layer: 0, x: 0, y: 0, x1: 0, t: 0, dur: 1, s: 1, s1: 1, sy: 1, dir: 1, col: null, a: 1, seed: 0, w: 0 });
let _vxFxNext = 0;
/** Start a shape effect. delay > 0 holds it invisible for that long. Returns the fx. */
function vx_fx(kind, layer, x, y, dur, s, s1, col, a, delay) {
  let f = null;
  for (let i = 0; i < VX_FX.length; i++) { const c = VX_FX[(_vxFxNext + i) % VX_FX.length]; if (!c.on) { f = c; break; } }
  if (!f) f = VX_FX[_vxFxNext];
  _vxFxNext = (_vxFxNext + 1) % VX_FX.length;
  f.on = true; f.kind = kind; f.layer = layer; f.x = x; f.y = y; f.x1 = x; f.t = -(delay || 0); f.dur = dur;
  f.s = s; f.s1 = s1 === undefined ? s : s1; f.sy = 1; f.dir = 1; f.col = col; f.a = a === undefined ? 1 : a; f.seed = (vx_r() * 997) | 0; f.w = 0; f.el = null;
  return f;
}
function vx_img(spr, x, y, w, h, a) { if (a <= 0.004) return; G.globalAlpha = a; G.drawImage(spr.cv, x - w / 2, y - h / 2, w, h); }
function vx_drawFx(layer, cam) {
  const ga = G.globalAlpha, cap = layer ? VX_FRONT_A : 1, t = typeof run !== 'undefined' && run ? run.time : 0;
  for (let pass = 0; pass < 2; pass++) {
    G.globalCompositeOperation = pass ? 'lighter' : 'source-over';
    for (const f of VX_FX) {
      if (!f.on || f.layer !== layer || f.t < 0) continue;
      const q = clamp01(f.t / f.dur), x = f.x - cam, y = f.y, fade = 1 - q, k = f.kind;
      if (x < -300 || x > 1260) continue;
      const additive = k !== 'crack' && k !== 'dustring';
      if (additive !== (pass === 1)) continue;
      if (k === 'flash' || k === 'burst') { // impact star / heavy burst
        const r = f.s + (f.s1 - f.s) * easeOut(q);
        G.globalAlpha = ga * Math.min(cap, f.a * fade);
        const spr = vx_star(k === 'burst', f.col || VX_IVORY);
        if (f.dir < 0) { const m = G.getTransform(); G.setTransform(-m.a, m.b, -m.c, m.d, m.a * x * 2 + m.e, m.f); G.drawImage(spr.cv, x - r, y - r, r * 2, r * 2); G.setTransform(m); }
        else G.drawImage(spr.cv, x - r, y - r, r * 2, r * 2);
      } else if (k === 'ring') { // expanding ring; sy < 1 flattens it onto the ground
        const r = f.s + (f.s1 - f.s) * easeOut(q);
        vx_img(vx_ring(f.col || VX_IVORY), x, y, r * 2, r * 2 * f.sy, ga * Math.min(cap, f.a * fade * fade));
      } else if (k === 'glow') {
        const r = f.s + (f.s1 - f.s) * q;
        vx_img(vx_glow(f.col || VX_IVORY), x, y - (f.w || 0) * q, r * 2, r * 2 * f.sy, ga * Math.min(cap, f.a * fade));
      } else if (k === 'crack') {
        vx_img(vx_crack(), x, y, 220 * f.s, 20, ga * Math.min(1, f.a * Math.min(1, fade * 2.5)));
      } else if (k === 'dustring') { // a low dust wall rolling outward on both sides
        const r = f.s + (f.s1 - f.s) * easeOut(q), spr = vx_puff(f.col);
        for (let i = 0; i < 5; i++) { const d = r * (0.55 + i * 0.12), hgt = 26 * fade * (1 - i * 0.1); vx_img(spr, x - d, y - hgt * 0.35, hgt * 1.6, hgt, ga * 0.4 * fade); vx_img(spr, x + d, y - hgt * 0.35, hgt * 1.6, hgt, ga * 0.4 * fade); }
      } else if (k === 'crescent') { // Ember Slash arc, sweeps forward and opens up
        const sz = f.s + (f.s1 - f.s) * easeOut(q), m = G.getTransform();
        G.globalAlpha = ga * Math.min(cap, f.a * (q < 0.2 ? q / 0.2 : fade));
        const ox = x + f.dir * 40 * easeOut(q);
        G.setTransform(m.a * f.dir, m.b * f.dir, m.c, m.d, m.a * ox + m.c * y + m.e, m.b * ox + m.d * y + m.f);
        G.drawImage(vx_crescent().cv, -sz * 0.35, -sz / 2, sz, sz);
        G.setTransform(m);
      } else if (k === 'bloom') { // Pyre Bloom: a wave of flame tongues rolls across the patch, flares, settles
        const spr = vx_flame(), n = 9, W = f.s;
        for (let i = 0; i < n; i++) {
          const u = i / (n - 1), lag = (f.dir > 0 ? u : 1 - u) * 0.35, qq = clamp01((f.t - lag * f.dur * 0.5) / (f.dur * 0.6));
          if (qq <= 0) continue;
          const hgt = (70 + 60 * hh(f.seed + i)) * Math.sin(Math.PI * Math.min(1, qq)) * (0.9 + 0.1 * Math.sin(t * 17 + i));
          const fx = x - W / 2 + u * W + (hh(f.seed + i * 3) - 0.5) * 14 + f.dir * 10 * qq;
          vx_img(spr, fx, y - hgt / 2, 22 + hgt * 0.32, hgt, ga * Math.min(1, f.a * (1 - qq * 0.4)));
        }
      } else if (k === 'clock') { // Hush: a gold clock face that freezes and fades
        const r = f.s + (f.s1 - f.s) * easeOut(q), m = G.getTransform(), rot = 0.6 * easeOut(Math.min(1, q * 3));
        G.globalAlpha = ga * Math.min(cap, f.a * fade);
        const c = Math.cos(rot), s = Math.sin(rot);
        G.setTransform(m.a * c + m.c * s, m.b * c + m.d * s, m.c * c - m.a * s, m.d * c - m.b * s, m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f);
        G.drawImage(vx_clock().cv, -r, -r, r * 2, r * 2);
        G.setTransform(m);
      } else if (k === 'streak') { // Phantom Dash: a spectral smear along the dash path
        const x1 = f.x1 - cam, L = Math.abs(x1 - x); if (L < 4) continue;
        const spr = vx_streak(VX_BLUE), m = G.getTransform(), d = x1 >= x ? 1 : -1;
        G.globalAlpha = ga * Math.min(cap, f.a * fade);
        G.setTransform(m.a * d, m.b * d, m.c, m.d, m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f);
        G.drawImage(spr.cv, 0, -14, L, 28); G.drawImage(spr.cv, 0, -4, L, 8);
        G.setTransform(m);
      }
    }
  }
  G.globalCompositeOperation = 'source-over'; G.globalAlpha = ga;
}

// ---------------------------------------------------------------- feedback recipes
function vx_floor(g, x, y) { return g.room ? groundBelow(x, y, g.room.solids, g.room.floor_y) : y; }
/** Melee / skill impact. weight: 0 light, 1 heavy (finisher, special, big damage), 2 boss heavy. */
function vx_impact(g, x, y, dir, weight, col, floorY, el) { // el: the striking skull's element, colours the star
  const ang = dir > 0 ? -0.3 : Math.PI + 0.3, heavy = weight > 0, bossK = weight === 2 ? 1.4 : 1;
  // front: the star itself (short, capped) and hot directional sparks
  const fl = vx_fx('flash', 1, x, y, heavy ? 0.11 : 0.07, heavy ? 22 : 14, (heavy ? 40 : 22) * bossK, heavy ? [255, 214, 140] : VX_IVORY, heavy ? 0.8 : 0.85); // heavy toned down a notch (v0.7)
  fl.dir = dir; fl.el = el;
  vx_spray(4, 1, x, y, ang, 0.6, heavy ? 6 : 3, heavy ? 760 : 560, heavy ? 0.2 : 0.14, heavy ? 2.4 : 1.8, 300, 0, VX_IVORY, 5);
  // back: a short bloom behind the body so the hit reads even when the star is small
  vx_fx('glow', 0, x, y, heavy ? 0.2 : 0.12, heavy ? 30 : 20, (heavy ? 46 : 28) * bossK, col || VX_IVORY, heavy ? 0.65 : 0.5);
  // bone chips and floor dust (bible: 4–6 chips + 3 puffs; game.js already throws 3/5 chips)
  vx_spray(0, 1, x, y, dir > 0 ? -1.0 : Math.PI + 1.0, 0.55, heavy ? 3 : 2, heavy ? 360 : 280, 0.8, heavy ? 2.6 : 2.1, 1300, floorY);
  if (floorY - y < 70) for (let i = 0; i < (heavy ? 5 : 3); i++) vx_p(1, 0, x + vx_u(-10, 14) * dir, floorY - 4, dir * vx_u(30, 110), vx_u(-30, -8), vx_u(0.35, 0.55), vx_u(7, 11), 0, 0, null, 3);
  if (heavy) {
    vx_fx('ring', 1, x, y, 0.2 * bossK, 10, 52 * bossK, col || VX_IVORY, 0.38); // thin, front, ≤60%
    vx_spray(2, 1, x, y, ang, 0.9, weight === 2 ? 6 : 3, 380, 0.45, 2.6, 500, 0, col && col !== VX_IVORY ? col : VX_ORANGE, 2);
  }
  if (weight === 2) vx_fx('burst', 0, x, y, 0.16, 26, 64, VX_ORANGE, 0.85).dir = dir;
}
/** Death: bone burst sized to the body, rising ash, a dust skirt; bosses get a long ember column. */
function vx_death(g, en, dir) {
  const r = en.rect, h = r.h, cx = r.centerx, cy = r.centery, fy = vx_floor(g, cx, r.bottom - 2);
  const size = en.boss_name ? 3 : h < 30 ? 0 : h < 56 ? 1 : 2;
  const nAsh = [6, 10, 16, 30][size], nChip = [1, 3, 6, 12][size], nPuff = [2, 4, 7, 12][size];
  vx_fx('glow', 0, cx, cy, 0.35 + size * 0.1, h * 0.5, h * 0.9 + 20, PAL.VOID, 0.6).w = 20;
  for (let i = 0; i < nAsh; i++) vx_p(3, 0, cx + vx_u(-r.w / 2, r.w / 2), cy + vx_u(-h / 2, h / 2), vx_u(-30, 30), vx_u(-90, -30), vx_u(0.9, 1.6), vx_u(1.6, 2.6), -20, 0, null, 1);
  vx_spray(0, 1, cx, cy, dir > 0 ? -1.1 : Math.PI + 1.1, 0.9, nChip, 380 + size * 60, 1.0, 2.6, 1300, fy);
  if (fy - r.bottom < 40) for (let i = 0; i < nPuff; i++) { const s = i % 2 ? 1 : -1; vx_p(1, 0, cx + s * vx_u(0, r.w * 0.5), fy - 4, s * vx_u(40, 140), vx_u(-30, -6), vx_u(0.45, 0.8), vx_u(8, 13) + size * 2, 0, 0, null, 3); }
  if (size === 3) {
    vx_fx('ring', 0, cx, fy - 6, 0.6, 30, 300, VX_ORANGE, 0.6).sy = 0.25;
    for (let i = 0; i < 24; i++) vx_p(2, 0, cx + vx_u(-r.w / 2, r.w / 2), cy + vx_u(-h / 2, h / 2), vx_u(-50, 50), vx_u(-160, -40), vx_u(1, 2.2), vx_u(2, 3.5), -30, 0, VX_ORANGE, 1);
  }
}

// ---------------------------------------------------------------- ability signatures
let vxDash = null, vxSlamDone = false;
const vxSeen = new WeakSet(); // projectiles / sp_fx entries already given their burst (never written onto them)
function vx_skill(g, p, id) {
  const cx = p.rect.centerx, cy = p.rect.centery, f = p.facing, fy = vx_floor(g, cx, p.rect.bottom - 2);
  if (id === 'ember') { // Wanderer: an orange ember crescent leaves the blade, sheds embers
    const c = vx_fx('crescent', 0, cx + f * 14, cy - 4, 0.34, 70, 124, VX_ORANGE, 1, 0.05); c.dir = f;
    for (let i = 0; i < 12; i++) vx_p(2, i % 3 ? 0 : 1, cx + f * vx_u(20, 70), cy + vx_u(-22, 22), f * vx_u(120, 360), vx_u(-120, 30), vx_u(0.5, 1.0), vx_u(1.8, 3), -60, 0, i % 2 ? VX_ORANGE : VX_GOLD, 2.5);
    vx_fx('glow', 0, cx + f * 46, cy, 0.4, 30, 70, VX_ORANGE, 0.7, 0.09);
  } else if (id === 'dash') { // Shade: start a spectral streak; update() feeds it
    vxDash = { fx: vx_fx('streak', 0, cx, cy - 4, 0.45, 1, 1, VX_BLUE, 0.75), t: 0, last: cx };
    vx_fx('flash', 0, cx, cy, 0.14, 16, 34, VX_BLUE, 0.9);
  } else if (id === 'slam') { vxSlamDone = false; }
  else if (id === 'pyre') { // Wick: the bloom wave rolls over the new patch
    let patch = null;
    for (const pr of g.projectiles) if (typeof sp_PyrePatch !== 'undefined' && pr instanceof sp_PyrePatch) patch = pr;
    if (patch) {
      const b = vx_fx('bloom', 0, patch.x0 + patch.w / 2, patch.y, 0.75, patch.w, patch.w, null, 1); b.dir = f;
      vx_fx('glow', 0, patch.x0 + patch.w / 2, patch.y - 30, 0.7, 60, 110, VX_ORANGE, 0.8).sy = 0.6;
      for (let i = 0; i < 18; i++) vx_p(2, i % 4 ? 0 : 1, patch.x0 + vx_u(0, patch.w), patch.y - vx_u(4, 40), vx_u(-60, 60) + f * 40, vx_u(-320, -120), vx_u(0.7, 1.4), vx_u(2, 3.4), -40, 0, i % 3 ? VX_ORANGE : [255, 210, 120], 1.5);
    }
  } else if (id === 'shatter') { // Glass Crown: refracted ring + crystal burst + glass fragments
    vx_fx('ring', 0, cx, cy - 4, 0.4, 14, 130, VX_CYAN, 0.8);
    vx_fx('ring', 0, cx, cy - 4, 0.3, 8, 80, [235, 250, 255], 0.6);
    vx_fx('burst', 0, cx, cy - 4, 0.2, 20, 58, VX_CYAN, 0.9);
    for (let i = 0; i < 16; i++) { const a = i * Math.PI * 2 / 16 + vx_u(-0.15, 0.15), s = vx_u(180, 380); vx_p(6, 1, cx, cy - 4, Math.cos(a) * s, Math.sin(a) * s, vx_u(0.35, 0.6), vx_u(2.4, 3.6), 700, fy, null, 2); }
  } else if (id === 'stillhour') { // Hush stance: a faint clock behind the body
    vx_fx('clock', 0, cx, cy, 0.5, 40, 46, VX_GOLD, 0.45);
  }
}
/** Grave Slam lands: spike burst at the maul head, ground shockwave both ways, crack, rubble, dust wall. */
function vx_slam(g, p) {
  const f = p.facing, x = p.rect.centerx + f * 34, fy = vx_floor(g, x, p.rect.bottom - 2);
  vx_fx('burst', 0, x, fy - 12, 0.26, 30, 92, VX_ORANGE, 1).dir = f;
  vx_fx('flash', 1, x, fy - 10, 0.08, 18, 34, VX_IVORY, 1);
  const r1 = vx_fx('ring', 0, p.rect.centerx, fy - 4, 0.45, 20, 190, [255, 200, 120], 1); r1.sy = 0.3;
  const r2 = vx_fx('ring', 0, p.rect.centerx, fy - 4, 0.55, 10, 160, VX_ORANGE, 0.85, 0.06); r2.sy = 0.42;
  vx_fx('crack', 0, x, fy - 2, 1.1, 1, 1, null, 0.9);
  vx_fx('dustring', 0, p.rect.centerx, fy, 0.6, 30, 170, (typeof _artTheme !== 'undefined' && _artTheme) ? lerpCol(_artTheme.ambient, [36, 30, 40], 0.45) : [80, 72, 96], 1);
  vx_fx('glow', 0, x, fy - 8, 0.4, 50, 110, VX_ORANGE, 0.7).sy = 0.45;
  for (let i = 0; i < 12; i++) vx_p(5, i % 3 ? 0 : 1, x + vx_u(-24, 24), fy - 6, vx_u(-260, 260), vx_u(-460, -200), vx_u(0.8, 1.2), vx_u(2.6, 4.4), 1400, fy);
  vx_spray(4, 1, x, fy - 8, -Math.PI / 2, 1.2, 8, 700, 0.22, 2.4, 600, 0, [255, 214, 140], 4);
}
/** Gravedigger pillar breaks the ground: dirt clods, dust, a bone or two. */
function vx_upheaval(g, pl) {
  const x = pl.x, fy = pl.y;
  vx_fx('ring', 0, x, fy - 3, 0.35, 10, 70, [176, 140, 96], 0.7).sy = 0.25;
  vx_fx('crack', 0, x, fy - 2, 0.9, 0.4, 0.4, null, 0.8);
  for (let i = 0; i < 9; i++) vx_p(5, i % 3 ? 0 : 1, x + vx_u(-18, 18), fy - 8, vx_u(-200, 200), vx_u(-520, -240), vx_u(0.7, 1.1), vx_u(2.2, 3.6), 1500, fy, VX_DIRT);
  for (let i = 0; i < 2; i++) vx_p(0, 1, x, fy - 10, vx_u(-160, 160), vx_u(-460, -260), 1.0, 2.6, 1500, fy);
  for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; vx_p(1, 0, x + s * vx_u(8, 26), fy - 6, s * vx_u(60, 160), vx_u(-50, -10), vx_u(0.5, 0.8), vx_u(10, 15), 0, 0, [92, 74, 58], 3); }
}
/** Hush parry: gold silence rings out to the stagger radius, a frozen clock, gold motes. */
function vx_parry(g, f) {
  const R = tuneOr('sp_hush_radius', 260);
  vx_fx('clock', 0, f.x, f.y, 0.9, 30, 70, VX_GOLD, 0.9);
  for (let i = 0; i < 3; i++) vx_fx('ring', 0, f.x, f.y, 0.7 + i * 0.12, 16, R * (1 - i * 0.18), VX_GOLD, 0.7 - i * 0.15, i * 0.07);
  vx_fx('burst', 0, f.x, f.y, 0.18, 18, 50, VX_GOLD, 0.8);
  for (let i = 0; i < 16; i++) { const a = vx_u(0, Math.PI * 2), s = vx_u(60, 200); vx_p(2, 0, f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 20, Math.cos(a) * s, Math.sin(a) * s, vx_u(0.5, 1.0), vx_u(1.6, 2.6), 0, 0, VX_GOLD, 3); }
}

// ---------------------------------------------------------------- hooks
on('roomEnter', () => vx_clear());
on('respawn', () => vx_clear());
on('runStart', () => vx_clear());

on('enemyHit', (g, en, out, died, src) => {
  if (!en || !en.rect || src === 'dot' || src === 'status' || src === 'charm') { if (died && en && en.rect) vx_death(g, en, 1); return; }
  const p = g.player, r = en.rect, dir = p ? (r.centerx >= p.rect.centerx ? 1 : -1) : 1;
  if (en.blocked) return; // the clank is game.js's; no flesh-hit FX on a block
  const fin = p && p.action === 'attack' && p.comboStep === 2 && !p.airAtk;
  const heavy = fin || src === 'special' || src === 'parry' || (p && p.actionResonant) || out >= tuneOr('pf_heavy_dmg', 30);
  const ix = dir > 0 ? r.left + Math.min(10, r.w * 0.3) : r.right - Math.min(10, r.w * 0.3), iy = r.centery - r.h * 0.12;
  const col = src === 'special' && p ? SK(p.actionSkull).color : null;
  vx_impact(g, ix, iy, dir, heavy ? (en.boss_name ? 2 : 1) : 0, col, vx_floor(g, r.centerx, r.bottom - 2), src === 'melee' && p && typeof PXS_STAR !== 'undefined' ? PXS_STAR[p.actionSkull] : null);
  if (died) vx_death(g, en, dir);
});

on('skillUsed', (g, p, id) => { if (g && p) vx_skill(g, p, id); });

on('update', (g, dt) => {
  const p = g.player;
  vx_stepParticles(dt);
  for (const f of VX_FX) if (f.on && (f.t += dt) >= f.dur) f.on = false;
  if (!p || !g.room) return;
  // Phantom Dash: stretch the streak, shed spectral wisps every frame, flare where it ends
  if (vxDash) {
    if (p.dashing) {
      const cx = p.rect.centerx, cy = p.rect.centery;
      vxDash.fx.x1 = cx; vxDash.fx.t = 0; vxDash.fx.y = cy - 4;
      for (let i = 0; i < 2; i++) vx_p(7, 0, cx - p.facing * vx_u(4, 20), cy + vx_u(-16, 14), -p.facing * vx_u(20, 80), vx_u(-30, 10), vx_u(0.28, 0.45), vx_u(7, 11), 0, 0, VX_BLUE, 2);
      if (vx_r() < 0.6) vx_p(4, 1, cx, cy + vx_u(-14, 10), -p.facing * vx_u(200, 420), vx_u(-40, 40), 0.16, 1.6, 0, 0, VX_BLUE, 6);
    } else {
      vx_fx('flash', 1, p.rect.centerx + p.facing * 12, p.rect.centery - 2, 0.1, 12, 26, VX_BLUE, 0.9);
      vx_spray(4, 1, p.rect.centerx + p.facing * 12, p.rect.centery, p.facing > 0 ? 0 : Math.PI, 0.7, 5, 520, 0.16, 1.8, 0, 0, VX_BLUE, 5);
      vxDash = null;
    }
  }
  // Grave Slam lands on the frame game.js fires its 'slam' event
  if (p.action === 'special' && p.slamFired && !vxSlamDone && SK(p.actionSkull).special === 'slam') { vxSlamDone = true; vx_slam(g, p); }
  if (!p.slamFired) vxSlamDone = false;
  // Skull projectiles: pillar eruptions, lingering pyre embers, glass shard glints
  for (const pr of g.projectiles) {
    if (typeof sp_Pillar !== 'undefined' && pr instanceof sp_Pillar) { if (pr.erupted && !vxSeen.has(pr)) { vxSeen.add(pr); vx_upheaval(g, pr); } }
    else if (typeof sp_PyrePatch !== 'undefined' && pr instanceof sp_PyrePatch) {
      if (vx_r() < 26 * dt) vx_p(2, vx_r() < 0.3 ? 1 : 0, pr.x0 + vx_u(0, pr.w), pr.y - vx_u(6, 50), vx_u(-25, 25), vx_u(-110, -50), vx_u(0.8, 1.6), vx_u(1.4, 2.6), -30, 0, vx_r() < 0.6 ? VX_ORANGE : [255, 210, 120], 0.5);
    } else if (typeof sp_Shard !== 'undefined' && pr instanceof sp_Shard) {
      if (vx_r() < 0.35) vx_p(2, 0, pr.pos.x, pr.pos.y, 0, 0, 0.18, 1.6, 0, 0, VX_CYAN, 0);
    }
  }
  if (g.sp_fx) for (const f of g.sp_fx) if (f.kind === 'ripple' && !vxSeen.has(f)) { vxSeen.add(f); vx_parry(g, f); }
});

on('drawBack', (g, cam) => { vx_drawFx(0, cam); vx_drawParticles(0, cam); });
on('drawFront', (g, cam) => { vx_drawParticles(1, cam); vx_drawFx(1, cam); });
