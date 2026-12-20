// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do painted cut-out characters fit the game better than code-drawn ones?
// Painted Gnawer and Bonehound: the old states, timings and telegraphs, on four jointed legs with planted paws.
// Local space: feet line at y = 0, facing +x, game units. Draw-only: reads state, keeps its own gait clock on en.ea2.

/** One paw's place in the cycle (share of a cycle): [walk, gallop]. Order: near hind, near fore, far hind, far fore. */
const SQ_STEP = { hN: [0, 0], fN: [0.25, 0.5], hF: [0.5, 0.13], fF: [0.75, 0.64] };
/**
 * Gait of a four-legged enemy: { g: cycle 0..1, run: 0 walk .. 1 gallop, amt, R: reach, duty, foot(leg) }.
 * The cycle advances by the ground covered, so a paw on the floor stays where it is; it runs backwards when backing off.
 */
function sq_gait(en, R0, R1) {
  const a = en.ea2; if (!a) return { g: 0, run: 0, amt: 0, foot: () => [0, 0, 0] };
  const back = a.vx * en.facing < 0 && en.state !== 'bite' && en.state !== 'lunge', want = clamp01((Math.abs(a.vx) - 70) / 130) * (back ? 0.45 : 1);
  const d = a.sqPh === undefined ? 0 : a.phase - a.sqPh; a.sqPh = a.phase;
  a.sqRun = lerp(a.sqRun === undefined ? want : a.sqRun, want, Math.min(1, Math.abs(d) * 0.35));
  const run = a.sqRun, R = lerp(R0, R1, run), duty = lerp(0.62, 0.38, run);
  a.sqG = (((a.sqG || 0) + (back ? -1 : 1) * d / tuneOr('ea2_stride_rate', 0.16) * duty / (2 * R)) % 1 + 1) % 1;
  return { g: a.sqG, run, amt: a.walk, R, duty, foot: leg => { const o = SQ_STEP[leg]; return an_step((a.sqG - lerp(o[0], o[1], run)) * Math.PI * 2 + Math.PI / 2, duty); } };
}
/** The animator lifts the whole body on each step; here only the body bobs, so the paws are put back on the floor. */
function sq_unbob(en) { const a = en.ea2; return a ? Math.abs(Math.sin(a.phase)) * a.walk * tuneOr('ea2_walk_bob', 2) : 0; }
/** Tail: four bone pieces hung in a row. angs = heading of each piece (rad, leftwards = PI), s = thickness. */
function sq_tail(char, p, angs, s, len = 1) {
  const D = SP_DATA[char], J = [p];
  for (let i = 0; i < 4; i++) { const q = D.p['tail' + (i + 1)]; J.push(an_ptA(J[i], angs[i], Math.hypot(q[6] - q[4], q[7] - q[5]) / D.k * len)); }
  for (let i = 3; i >= 0; i--) sp_bone(char, 'tail' + (i + 1), J[i], J[i + 1], -s);
}
const sq_rot = (o, a, x, y) => [o[0] + x * Math.cos(a) - y * Math.sin(a), o[1] + x * Math.sin(a) + y * Math.cos(a)];
/** Runs draw() as far-side pieces: in shadow, unless the whole body flashes. */
function sq_far(draw) { if (ev_fl) draw(); else sp_with({ c: [18, 12, 26], k: 0.45 }, draw); }
/** Draws pose() at (x, y) facing f, white when hit. */
function sq_show(x, y, f, flip, pose) {
  G.save(); G.translate(x, y); G.scale(f, flip);
  try { if (ev_fl) sp_with({ c: EV.WHITE, k: EV_FLASH }, pose); else pose(); } finally { G.restore(); }
}

// ---------------------------------------------------------------- Bonehound
const se_oldHound = ev_bonehound;
ev_bonehound = function (en, r, fl) {
  if (!sp_img.bonehound) return se_oldHound(en, r, fl);
  const B = 'bonehound', st = en.state, t = en.state_t, c = ev_ctxOf(en, en.time), time = c.time, f = en.facing >= 0 ? 1 : -1;
  const q = st === 'windup' ? clamp01(t / tuneOr('e2_hound_windup', 0.4)) : 0, e = ea2_blend('coil', easeOut(q));
  const lunge = st === 'lunge', air = lunge && !en.onGround, ext = ea2_blend('ext', lunge ? (air ? 1 : clamp01(t / 0.08)) : 0);
  const hurt = ea2_blend('hurt', st === 'stagger' ? 1 : 0), W = sq_gait(en, 7, 12.5), amt = lunge ? 0 : W.amt, still = 1 - amt, w2 = Math.PI * 2 * W.g;
  const gal = W.run * amt, flex = Math.cos(w2) * gal, pitch = Math.sin(w2 - 0.5) * gal, step = Math.cos(w2 * 2) * (1 - W.run) * amt, pant = Math.sin(time * 8.5) * 0.35 * still * (1 - e);
  // the back gathers (flex > 0: hips and shoulders close, hips tuck) and stretches once per gallop stride
  const hp = [-11 + 1.8 * flex - 1.5 * e - 1.5 * ext, -22.5 + 6.5 * e + 1.6 * pitch - 0.8 * flex + 0.5 * step + ext + 1.5 * hurt];
  const sh = [9.5 - 1.6 * flex - 1 * e + 2 * ext - 1.5 * hurt, -23.5 + 5.5 * e - 2 * pitch - 0.5 * step - 2 * ext - pant + hurt];
  const back = Math.atan2(sh[1] - hp[1] + 1, sh[0] - hp[0]), arch = 0.1 * flex + 0.1 * e - 0.06 * ext;
  ev_fl = !!fl;
  const pose = () => {
    const paw = (n, p, a) => sp_part(B, n, p[0], p[1], a);
    const ground = (leg, home, rest, coil) => { // ankle target: [x, y, paw pitch]
      const F = W.foot(leg), k = amt, lift = lerp(3.5, 7, W.run);
      let x = home + lerp(rest, F[0] * W.R, k), y = -3.2 - F[1] * lift * k, a = F[2] * k;
      x = lerp(x, home + coil, e); y = lerp(y, -3.2, e); a *= 1 - e;
      return [x, y - Math.max(0, Math.sin(a)) * 4, a, F[0] * k];
    };
    const fore = near => {
      const j = [sh[0] + (near ? 0.5 : 2), sh[1] + 3.5];
      let p = ground(near ? 'fN' : 'fF', 8.5, near ? -3 : 5, near ? 3 : 6.5);
      p = [lerp(p[0], j[0] + (near ? 12 : 14), ext), lerp(p[1], j[1] + (near ? 8 : 4.5), ext), lerp(p[2], 0.25, ext)];
      if (hurt) { p[0] += (near ? 4 : 2) * hurt; }
      const el = ea2_ik(j, p, 9.7, 8.9, -1);
      sp_bone(B, 'armU', j, el); sp_bone(B, 'armL', el, p); paw('pawF', p, p[2]);
    };
    const hind = near => {
      const j = [hp[0] + (near ? 0 : 2.5), hp[1] + 0.5];
      let p = ground(near ? 'hN' : 'hF', -13, near ? -4 : 4, near ? 2 : 5);
      p = [lerp(p[0], j[0] - (near ? 14 : 12), ext), lerp(p[1], j[1] + (near ? 12 : 9), ext), lerp(p[2], 1.1, ext), p[3]];
      // the shank over the paw: hock behind it when the paw reaches forward, ahead of it at push-off
      const m = -0.12 - 0.34 * p[3] + 0.4 * p[2] * (1 - ext) - 0.75 * e + 0.75 * ext, hock = [p[0] + Math.sin(m) * 8.7, p[1] - Math.cos(m) * 8.7];
      const knee = ea2_ik(j, hock, 9.7, 7.7, 1);
      sp_bone(B, 'thigh', j, knee); sp_bone(B, 'shank', knee, hock); sp_bone(B, 'meta', hock, p); paw('pawB', p, p[2]);
    };
    sq_far(() => { hind(false); fore(false); });
    // tail: streams out in the run, stiff and high while coiled
    const wag = i => Math.sin(time * 5 - i * 0.9) * 0.1 * (i + 1) * 0.6 * (1 - e) + Math.sin(w2 - i * 0.8) * 0.16 * gal, lift = 0.75 * e + 0.2 * gal + 0.25 * ext;
    sq_tail(B, sq_rot(hp, back + arch, -2, -4.6), [2.62, 2.75, 3.05, 3.7].map((a, i) => a + wag(i) + lift * [0.8, 0.9, 0.7, 0.1][i]), 1.2);
    const ra = back - arch + 0.1 - 0.05 * e;
    // neck and skull: the head stays level while the body works, low and forward on the windup
    const nb = sq_rot(sh, ra, 0.5, -2), na = -0.85 + 1.0 * e + 0.45 * ext + 0.18 * gal - 0.12 * pitch + 0.3 * hurt + Math.sin(time * 1.9) * 0.04 * still, hd = an_ptA(nb, na, 8.6);
    sp_part(B, 'neck', nb[0], nb[1], na);
    sp_part(B, 'ribs', sh[0], sh[1], ra + Math.PI + Math.atan2(12, 170));
    const pul = 0.85 + 0.15 * Math.sin(time * 7), ht = sq_rot(sh, ra, -5.5, 4.5);
    if (!ev_fl) glowAdd(ht[0], ht[1], 12 + 8 * e, e > 0.05 ? [170, 112, 30] : [150, 60, 14], (0.5 + 0.5 * e) * pul);
    sp_part(B, 'pelvis', hp[0], hp[1], back + arch);
    if (c.elite) {
      const S = (x, y) => sq_rot(sh, ra, x, y);
      ev_poly(ev_c(EV.IRON_S), [S(-3, -5), S(-6, -11), S(0, -6)]);
      ev_poly(ev_c(EV.IRON), [S(-6, -1.5), S(-4, -6), S(2, -5.5), S(4, 0), S(-1, 1)]); ev_rim([S(-4, -6), S(2, -5.5), S(4, 0)], EV.IRON_HI, 200);
      ev_fissure([[hp[0] + 1, hp[1] - 4], [hp[0] + 5, hp[1] - 1], S(-11, 2), S(-7, 0), S(-3, 3)], time); ev_fissure([[hp[0] + 2, hp[1] + 1], [hp[0] + 5, hp[1] + 3], [hp[0] + 6, hp[1] + 6]], time + 1);
    }
    hind(true); fore(true);
    const ha = 0.08 + 0.12 * e - 0.28 * ext + 0.1 * gal + 0.3 * hurt + Math.sin(time * 1.9 + 1) * 0.03, H = (x, y) => sq_rot(hd, ha, x, y);
    const gape = (st === 'windup' ? 14 * e : lunge ? (en.hit_player ? 6 : 38) : st === 'retreat' ? 8 + 4 * Math.sin(time * 9) : 5 + 2 * Math.sin(time * 8.5)) * Math.PI / 180, jaw = H(3.3, 2.1);
    sp_part(B, 'jaw', jaw[0], jaw[1], ha - 0.14 + ea2_blend('gape', gape));
    sp_part(B, 'head', hd[0], hd[1], ha);
    const eye = H(7.6, -0.3); ev_eye(eye[0], eye[1], q, st === 'windup' ? 1.4 : 1, c.heavy || st === 'stagger');
    if (st === 'windup') { const g = H(12.5, 4.5); ev_glint(g[0], g[1], 2 + 3 * e, 255 * Math.min(1, q * 2.2)); }
  };
  try {
    e2_shadow(r, r.w + 8);
    sq_show(r.centerx, r.bottom + sq_unbob(en), f, 1, pose);
    if (st === 'windup') _artWarnMark([r.centerx, r.top - 16], EV.GOLD, q);
  } finally { ev_fl = false; }
  _artHpBar(r, en.hp / en.max_hp);
};
{ // the animator holds the old function: give the class the new one and let it wrap that
  const d = function (cam) { ev_bonehound(this, this.rect.move(-cam, 0), this.flash > 0); };
  d.__ev = true; e2_Bonehound.prototype.draw = d; ea2_wrapProto(e2_Bonehound);
}

// ---------------------------------------------------------------- Gnawer
const se_oldGnawer = ev_gnawerGround, se_oldGnawerHang = e2_Gnawer.prototype.drawHanging;
/** The whole beast. hang = 1: clinging under the ceiling (the picture is turned upside down by the caller). */
function sq_gnawer(en, hang) {
  const N = 'gnawer', st = en.state, t = en.state_t, c = ev_ctxOf(en, en.time), time = c.time;
  const q = st === 'windup' ? clamp01(t / tuneOr('e2_gnawer_windup', 0.4)) : 0, e = ea2_blend('coil', easeOut(q)), tremble = st === 'tremble';
  const ext = ea2_blend('ext', st === 'bite' ? clamp01(t / 0.06) : 0), drop = st === 'drop' ? 1 : 0, dim = st === 'stagger' || st === 'landed';
  const flat = ea2_blend('flat', st === 'landed' ? 1 : st === 'stagger' ? 0.5 : 0), W = sq_gait(en, 5.5, 9.5), amt = hang || drop || st === 'bite' ? 0 : W.amt, still = 1 - amt, w2 = Math.PI * 2 * W.g;
  const gal = W.run * amt, flex = Math.cos(w2) * gal, pitch = Math.sin(w2 - 0.5) * gal, breath = Math.sin(time * (tremble ? 14 : 5)) * 0.35 * still;
  const low = 3.5 * e + 4 * flat + 2.5 * hang;
  const hp = [-10 + 1.8 * flex - 2.5 * e - 1.5 * ext, -16 + low * 0.7 + 1.4 * pitch - 1.2 * flex + ext - breath * 0.5];
  const sh = [4.5 - 1.5 * flex - 3 * e + 3 * ext, -15.5 + low - 1.6 * pitch - 0.4 * flex - 2 * ext - breath];
  const back = Math.atan2(sh[1] - hp[1], sh[0] - hp[0]), arch = 0.16 * flex + 0.12 * e;
  const ground = (leg, home, rest) => {
    const F = W.foot(leg), k = amt, a = F[2] * k;
    let x = home + lerp(rest, F[0] * W.R, k), y = -4.2 - F[1] * lerp(3, 5, W.run) * k - Math.max(0, Math.sin(a)) * 3.5;
    if (drop) { const s = Math.sin(time * 26 + home + rest); x += s * 2.5; y -= 2 + s; } // paddles while it falls
    return [x, y, a + (drop ? 0.5 : 0)];
  };
  const fore = near => {
    const j = [sh[0] + (near ? 0 : 3), sh[1] + 1];
    let p = ground(near ? 'fN' : 'fF', 5, near ? -1.5 + 2 * e : 6);
    p = [lerp(p[0], j[0] + (near ? 12 : 14), ext), lerp(p[1], j[1] + (near ? 6 : 3), ext), lerp(p[2], -0.1, ext)];
    const el = ea2_ik(j, p, 10, 8, -1);
    sp_bone(N, 'armL', el, p); sp_part(N, 'pawF', p[0], p[1], p[2]); sp_bone(N, 'armU', j, el);
  };
  const hind = near => {
    const j = [hp[0] + (near ? 0 : 4), hp[1] + 1];
    let p = ground(near ? 'hN' : 'hF', -11, near ? -5 + 3 * e : 4);
    p = [lerp(p[0], j[0] - (near ? 13 : 11), ext), lerp(p[1], j[1] + (near ? 9 : 7), ext), lerp(p[2], 0.9, ext)];
    const hock = ea2_ik(j, p, 10, 8.6, -1);
    sp_bone(N, 'shank', hock, p); sp_part(N, 'pawB', p[0], p[1], p[2]); sp_bone(N, 'thigh', j, hock);
  };
  sq_far(() => { hind(false); fore(false); });
  // whip tail: rises in an arc behind the rump, lashes faster on the windup
  const lash = i => Math.sin(time * (st === 'windup' || tremble ? 11 : 5) - i * 0.8) * 0.09 * (i + 1) + Math.sin(w2 - i * 0.9) * 0.14 * gal, up = 0.3 * e - 0.35 * gal - 0.5 * ext - 0.2 * flat;
  sq_tail(N, sq_rot(hp, back + arch, -7, 1.2), [2.95, 3.6, 4.3, 5.2].map((a, i) => a + lash(i) + up * (i + 1) * 0.5), 1.15);
  const fa = back - arch + 0.17, fr = [lerp(hp[0], sh[0], 0.12), lerp(hp[1], sh[1], 0.12) - 2.2];
  // low, forward head; the jaw drops on the windup and snaps on the bite
  const nk = sq_rot(fr, fa, 17, -0.5), ha = 0.12 + (hang ? -0.75 - (tremble ? 0.15 : 0) : 0) + 0.16 * e - 0.22 * ext + 0.25 * flat - 0.08 * pitch + Math.sin(time * 2.3) * 0.05 * still, H = (x, y) => sq_rot(nk, ha, x, y);
  const gape = ea2_blend('gape', (st === 'windup' ? 30 * q : st === 'bite' ? 42 * (1 - clamp01((t - 0.06) / 0.1)) : tremble ? 22 : drop ? 30 : 5 + 3 * Math.sin(time * 6)) * Math.PI / 180), jaw = H(3.1, 1.2);
  sp_part(N, 'front', fr[0], fr[1], fa);
  sp_part(N, 'rump', hp[0], hp[1], back + arch + Math.PI - Math.atan2(17, 120));
  if (en.rm_elite) { // slag armour on the near shoulder, molten cracks along the back
    const S = (x, y) => sq_rot(sh, fa, x, y), P = (x, y) => sq_rot(hp, back + arch, x, y);
    ev_poly(ev_c(EV.IRON_S), [S(-3, -6), S(-5, -14), S(0, -7)]); ev_poly(ev_c(EV.IRON_S), [S(2, -6), S(3, -12), S(5, -4)]);
    ev_poly(ev_c(EV.IRON), [S(-6, -1), S(-4, -7), S(1, -8), S(5, -4), S(5, 1), S(-1, 2)]); ev_rim([S(-4, -7), S(1, -8), S(5, -4)], EV.IRON_HI, 200);
    ev_fissure([P(-5, 0), P(-1, -4), P(2, -1), P(6, -5), S(-7, -3)], time); ev_fissure([S(-4, -4), S(-1, -1), S(2, -4), S(4, 0)], time + 1);
    if (!ev_fl) glowAdd(sh[0] - 5, sh[1], 22, [150, 60, 12], 0.6);
  }
  hind(true); fore(true);
  sp_part(N, 'jaw', jaw[0], jaw[1], ha + gape - 0.08);
  sp_part(N, 'head', nk[0], nk[1], ha);
  const eye = H(8.4, -0.2); ev_eye(eye[0], eye[1], tremble ? 0.55 : q, st === 'windup' || tremble ? 1.3 : 1, dim || c.heavy);
  if (st === 'windup') { const g = H(13, 5); ev_glint(g[0], g[1], 2 + 3 * q, 255 * Math.min(1, q * 2)); }
}
ev_gnawerGround = function (en, r, fl) {
  if (!sp_img.gnawer) return se_oldGnawer(en, r, fl);
  ev_fl = !!fl;
  try {
    e2_shadow(r, r.w + 10);
    const roll = en.state === 'drop' ? Math.cos(Math.PI * (1 - easeOut(clamp01(en.state_t / 0.16)))) : 1; // turns over in the air, like a cat
    sq_show(r.centerx, r.bottom - 11 * (1 - roll) + sq_unbob(en), en.facing >= 0 ? 1 : -1, Math.abs(roll) < 0.15 ? 0.15 : roll, () => sq_gnawer(en, 0));
  } finally { ev_fl = false; }
};
/** Under the ceiling: claws in the stone, back down, skull dangling; trembles and lights its eye before the drop. */
e2_Gnawer.prototype.drawHanging = function (r, fl) {
  if (!sp_img.gnawer) return se_oldGnawerHang.call(this, r, fl);
  const tremble = this.state === 'tremble', jx = tremble ? Math.sin(this.state_t * 80) * 1.6 : 0;
  for (const [ox, k] of [[-13, 0.9], [-3, 1], [8, 0.85]]) line(e2_c([62, 52, 60], fl), [r.centerx + ox * 1.2, r.top - 34], [r.centerx + ox, r.top], 1, 200 * k);
  ellipse(e2_COL.ASH_DARK, r.centerx - 20, r.top - 9, 40, 11, 0, 200);
  ev_fl = !!fl;
  try { sq_show(r.centerx + jx, r.top, this.facing >= 0 ? 1 : -1, -1, () => sq_gnawer(this, 1)); } finally { ev_fl = false; }
};
