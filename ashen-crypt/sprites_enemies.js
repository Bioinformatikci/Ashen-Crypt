// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do painted cut-out characters fit the game better than code-drawn ones?
// Painted Hollow (and its elite) and Ash Wisp: the old poses, timings and telegraphs, drawn with pieces from sprites.js.

/** Proportions in game units, from the floor up. reach: hand to weapon tip; wS: weapon scale; eye: from the neck joint. */
const SE_HOLLOW = {
  hollow: { hip: 23.5, neck: [5, 37], thigh: 11.8, shin: 11, ankle: 3.4, toe: 5, armU: 9, armL: 9.8, reach: 26.5, wS: 1, eye: [4.6, -5.6], skirt: true },
  hollow_elite: { hip: 24.5, neck: [8, 41], thigh: 11.8, shin: 12.4, ankle: 2.9, toe: 8, armU: 10.3, armL: 10.5, reach: 25, wS: 1.2, eye: [5.5, -3.6], skirt: false },
};
const se_oldHollow = ev_hollow;
/** Hollow, local space: feet on (0, 0), facing +x. Same states, angles and blend channels as the code-drawn one. */
ev_hollow = function (o) {
  const char = o.elite && sp_img.hollow_elite ? 'hollow_elite' : 'hollow';
  if (!sp_img[char]) return se_oldHollow(o);
  const { r, f, state, t, q } = o, S = SE_HOLLOW[char], T = f * o.tilt, bob = o.bob * 0.6, gait = ea2_gait(t, state);
  const part = (n, p, a, s) => sp_part(char, n, p[0], p[1], a, s), R = Math.PI / 180;
  const pose = () => {
    const hip = [0, -S.hip + Math.abs(bob) * 0.5], neck = [S.neck[0] + T, -S.neck[1] + bob], sh = [neck[0] - 3, neck[1] + 4];
    const leg = near => {
      let foot = ea2_footPos(0, -S.ankle, near ? 1 : -1, 1, 4, 8, 4, gait);
      if (state === 'stagger') foot = [near ? 4 : -8, -S.ankle];
      else if (state === 'windup' || state === 'attack') foot = [near ? 9 : -6, -S.ankle];
      foot[0] = ea2_blend(near ? 'footN' : 'footF', foot[0]);
      const h = [hip[0] + (near ? 1 : -1.5), hip[1]];
      let knee = ea2_ik(h, foot, S.thigh, S.shin, 1);
      foot[1] -= Math.max(0, (knee[0] - foot[0]) / S.shin - 0.17) * S.toe; // heel lifts so the toes stay on the floor
      knee = ea2_ik(h, foot, S.thigh, S.shin, 1);
      sp_bone(char, 'thigh', h, knee); sp_bone(char, 'shin', knee, foot);
    };
    const dark = draw => ev_fl ? draw() : sp_with({ c: [18, 12, 26], k: 0.42 }, draw); // far limbs sit in shadow
    const sw = Math.sin(gait.ph) * gait.amt * 30 + (state === 'windup' ? -30 * q : 0);
    dark(() => {
      const s = [sh[0] + 5, sh[1]], el = pt(s, 95 + sw, S.armU, 1);
      sp_bone(char, 'armU', s, el); sp_bone(char, 'armL', el, pt(el, 70 + sw * 1.3, S.armL, 1));
      leg(false);
    });
    leg(true);
    const waist = [hip[0], hip[1] - (S.skirt ? 2.5 : 0)];
    if (S.skirt) part('skirt', waist, Math.PI / 2 + Math.sin(o.time * 2.3) * 0.03 + Math.sin(gait.ph) * gait.amt * 0.07);
    sp_bone(char, 'torso', neck, waist);
    if (o.elite) { // molten cracks over the ribs
      G.save(); G.translate(neck[0] - 5, neck[1]); G.scale(0.4, 0.4);
      ev_fissure([[-14, 10], [-8, 18], [-13, 26], [-6, 35]], o.time); ev_fissure([[-3, 8], [2, 15], [-1, 23]], o.time);
      G.restore();
    }
    const heavy = o.heavy ? -2 : 0, nod = state === 'stagger' ? 0.3 : state === 'windup' ? -0.16 * q : state === 'attack' ? 0.14 : Math.sin(o.time * 1.7) * 0.04;
    const hr = ea2_blend('nod', nod), head = [neck[0] + heavy, neck[1]];
    part('head', head, hr);
    if (!(o.heavy || state === 'stagger')) ev_eye(head[0] + S.eye[0] * Math.cos(hr) - S.eye[1] * Math.sin(hr), head[1] + S.eye[0] * Math.sin(hr) + S.eye[1] * Math.cos(hr), q, 0.9);
    // weapon arm
    let ang;
    if (state === 'windup') ang = -40 - 90 * easeOut(q);
    else if (state === 'attack') {
      const p = clamp01(t / 0.18);
      ang = -130 + 200 * easeOut(p);
      _swingTrail(sh, -130, ang, 8 + S.reach, 1, [220, 210, 200], Math.trunc(140 * (1 - p * 0.5)), 0.45);
    } else if (state === 'recover') ang = 70;
    else if (state === 'stagger') ang = 62;
    else ang = 40 + Math.sin(t * 3) * 5;
    ang = ea2_blend('ang', ang);
    const hand = pt(sh, ang + 14 * Math.cos(ang * R), 14, 1);
    const low = Math.asin(clamp01((-1 - hand[1]) / S.reach)) / R; // the blade stops at the floor
    if (ang > low && ang < 180 - low) ang = ang < 90 ? low : 180 - low;
    part('weapon', hand, ang * R, S.wS);
    const elbow = ea2_ik(sh, hand, S.armU, S.armL, -1);
    sp_bone(char, 'armL', elbow, hand); sp_bone(char, 'armU', sh, elbow);
    if (state === 'windup') { const tip = pt(hand, ang, S.reach, 1); ev_glint(tip[0], tip[1], 2 + 4 * q, 255 * Math.min(1, q * 2.2)); }
  };
  G.save(); G.translate(r.centerx, r.bottom); G.scale(f, 1);
  try { if (ev_fl) sp_with({ c: EV.WHITE, k: EV_FLASH }, pose); else pose(); } finally { G.restore(); }
};

const se_oldWisp = drawWisp;
/** Ash Wisp: painted shell, four flapping wings, a burning abdomen. */
drawWisp = function (r, state, stateT, flash, hpRatio, time, trail = [0, -1], target = null) {
  if (!sp_img.wisp) return se_oldWisp(r, state, stateT, flash, hpRatio, time, trail, target);
  let cx = r.centerx, cy = r.centery, f = 1, q = 0;
  if (target) f = target[0] >= cx ? 1 : -1;
  else if (Math.abs(trail[0]) > 0.08) f = trail[0] > 0 ? 1 : -1;
  else if (ea2_cur && ea2_cur.ea2) f = ea2_cur.ea2.vx >= 0 ? 1 : -1;
  const down = state === 'stunned', dive = state === 'dive', part = (n, x, y, a, sx, sy) => sp_part('wisp', n, x, y, a, sx, sy);
  if (down) { ellipse(PAL.BLACK, cx - 16, r.bottom - 4, 32, 6, 0, 100); cy = r.bottom - 9; }
  else if (state === 'windup') {
    q = clamp01(stateT / (TABLES.wisp.windup || 0.55));
    cx += vrandint(-2, 2) * q; cy += vrandint(-2, 2) * q;
    if (target) { // dive aim line and progress
      const [tx, ty] = target, dx = tx - cx, dy = ty - cy, d = Math.hypot(dx, dy) || 1, pe = Math.min(d, (d + 10) * easeOut(q));
      line(EV.AIM, [cx + dx / d * 10, cy + dy / d * 10], [tx, ty], 1, 102);
      line(EV.GOLD, [cx + dx / d * 10, cy + dy / d * 10], [cx + dx / d * pe, cy + dy / d * pe], 1, 150);
      circle(EV.AIM, Math.trunc(tx), Math.trunc(ty), Math.trunc(8 + 6 * (1 - q)), 1, 160);
    }
  }
  if (!flash && !down) for (let i = 1; i < 5; i++) { // ember trail behind the motion
    const wob = Math.sin(time * 9 + i) * 2;
    circle(EV.MOLT, cx - trail[0] * i * 6 + trail[1] * wob, cy - trail[1] * i * 6 + 3 + trail[0] * wob, 2.6 - i * 0.45, 0, 200 - i * 40);
  }
  const pul = 0.8 + 0.2 * Math.sin(time * 11), flap = down ? Math.sin(time * 14) * 0.08 : Math.sin(time * 38) * (dive ? 0.14 : 0.5);
  const pose = () => {
    const wing = (n, x, y, a, s) => part(n, x, y, (dive ? (n === 'wingF' ? -2.75 : -3.1) : down ? (n === 'wingF' ? -3.3 : -3.5) : a) + flap, s, -s); // the sheet's wings point right: mirrored to sweep back
    const far = draw => flash ? draw() : sp_with({ c: [18, 12, 26], k: 0.35 }, draw), back = down ? 0.5 : dive ? 0.5 : 0.1;
    far(() => { wing('wingF', 1, -5, -1.75, 0.8); wing('wingB', 0, -4, -2.1, 0.8); part('leg', 1, 5, 2.0 + back, 0.8); });
    const aa = (dive ? 0.5 : 0) + Math.sin(time * 5) * 0.06; // the abdomen sways under the shell
    part('abdomen', -4, 1, aa);
    G.save(); G.translate(-4, 1); G.rotate(aa); glowAdd(-2.6, 5.2, 13 + 5 * pul + 8 * q, [170, 80, 16], Math.min(1, 0.6 * pul + 0.4 * q)); G.restore();
    for (let i = 0; i < 2; i++) part('leg', -1 + i * 4, 5, 1.95 + back + Math.sin(time * (down ? 14 : 6) + i * 1.7) * (down ? 0.35 : 0.12), 0.85);
    part('body', 0, 0, 0);
    const hr = dive ? 0.15 : Math.sin(time * 3) * 0.05 - 0.15 * q;
    part('head', 4.5, 1, hr);
    if (!down) ev_eye(4.5 + 4.7, 1.2 + 4.7 * hr, q, 0.9, state === 'stagger');
    wing('wingB', -3, -3, -2.8, 0.95); wing('wingF', -2, -5, -2.3, 0.95);
    if (state === 'windup') ev_glint(12, 4, 2 + 3 * q, 255 * Math.min(1, q * 2));
  };
  G.save(); G.translate(cx, cy); G.scale(f, 1);
  if (down) G.rotate(Math.PI); else if (dive) G.rotate(Math.atan2(trail[1], Math.abs(trail[0])) * 0.6);
  try { if (flash) sp_with({ c: EV.WHITE, k: EV_FLASH }, pose); else pose(); } finally { G.restore(); }
  if (down) for (let i = 0; i < 3; i++) { // smoke while stunned
    const k = _artMod(stateT * 1.4 + i / 3, 1);
    circle([70, 64, 72], cx + Math.sin(k * 6 + i) * 5, r.bottom - 18 - k * 22, Math.max(1, 4 * (1 - k)), 0, 200);
  }
  ea_hpBar(r, hpRatio);
};

/** Two-bone leg on planted feet. L: { hip, thigh, shin, ankle, toe, hx }; foot = [x, y] of the ankle. */
function se_leg(char, L, hip, foot) {
  let knee = ea2_ik(hip, foot, L.thigh, L.shin, 1);
  foot = [foot[0], foot[1] - Math.max(0, (knee[0] - foot[0]) / L.shin - 0.17) * L.toe]; // the heel lifts, the toes stay down
  knee = ea2_ik(hip, foot, L.thigh, L.shin, 1);
  sp_bone(char, 'thigh', hip, knee); sp_bone(char, 'shin', knee, foot);
}
/** Draws the far side in shadow (a hit flash stays white). */
function se_far(draw) { if (ev_fl) draw(); else sp_with({ c: [18, 12, 26], k: 0.42 }, draw); }
/** Point p given in a piece's own axes, for a piece at `at` turned by r. */
function se_at(at, p, r) { const c = Math.cos(r), s = Math.sin(r); return [at[0] + p[0] * c - p[1] * s, at[1] + p[0] * s + p[1] * c]; }

const SE_ARCHER = { hip: 22, thigh: 9.2, shin: 11.4, ankle: 3.9, toe: 6, armU: 9, armL: 12.2, arrow: 27 };
const se_oldArcher = ev_archer;
/** Crypt Archer, local space. The bow stays where the arrows start and where the string overlays are drawn. */
ev_archer = function (o) {
  if (!sp_img.archer) return se_oldArcher(o);
  const { r, f, state, t, q } = o, S = SE_ARCHER, T = f * o.tilt, bob = o.bob * 0.6, gait = ea2_gait(t, state), by = r.top - r.bottom + 26;
  const part = (n, p, a = 0, s = 1) => sp_part('archer', n, p[0], p[1], a, s);
  let aim = [1, 0]; // toward the player while drawing; the bow tips a little that way
  const P = typeof run !== 'undefined' && run && run.player && run.player.rect ? run.player : null, bowX = 16 + T;
  if (state === 'windup' && P && o.en) {
    const cam = o.en.rect.x - o.rr.x, dx = (P.rect.centerx - cam - r.centerx) * f - bowX - 12, dy = P.rect.centery - r.bottom - by;
    if (dx > 24) { const d = Math.hypot(dx, dy); aim = [dx / d, dy / d]; }
  }
  const pose = () => {
    const an = o.en && o.en.ea2, thrum = an && an.atkT < 0.4 && (state === 'attack' || state === 'recover'); // enemy_anim.js draws the ringing string
    const pull = state === 'attack' ? 0 : ea2_blend('pull', state === 'windup' ? 12 * easeOut(q) : 0), drawn = pull / 12;
    const hip = [0, -S.hip + Math.abs(bob) * 0.5], neck = [6.5 + T, -36.5 + bob - drawn * 0.8], sh = [neck[0] - 3.5, neck[1] + 4.5];
    const leg = near => {
      let foot = ea2_footPos(0, -S.ankle, near ? 1 : -1, 1, 5, 8, 4, gait);
      if (state === 'stagger') foot = [near ? 4 : -8, -S.ankle];
      else if (state === 'windup' || state === 'attack') foot = [near ? -7 : 7, -S.ankle]; // archer's stance: the bow side steps forward
      foot[0] = ea2_blend(near ? 'footN' : 'footF', foot[0]);
      se_leg('archer', S, [hip[0] + (near ? 0.5 : -1), hip[1]], foot);
    };
    const string = [bowX - 3 - pull, by], grip = [bowX + 1.6, by];
    const sway = Math.sin(o.time * 2.1) * 0.03 + Math.sin(gait.ph) * gait.amt * 0.06;
    se_far(() => { // the far arm holds the bow
      const s = [sh[0] + 4.5, sh[1] + 0.5], el = ea2_ik(s, [grip[0] + 1, grip[1]], S.armU, S.armL, -1);
      leg(false); sp_bone('archer', 'armU', s, el); sp_bone('archer', 'armL', el, [grip[0] + 1, grip[1]], 0.95);
    });
    part('quiver', [neck[0] - 12, neck[1] + 2], -0.42 + sway);
    leg(true);
    const waist = [hip[0], hip[1] - 2.5];
    part('skirt', waist, Math.PI / 2 + sway);
    sp_bone('archer', 'torso', neck, waist);
    if (o.elite) { G.save(); G.translate(neck[0] - 6, neck[1] + 2); G.scale(0.4, 0.4); ev_fissure([[-14, 10], [-8, 18], [-13, 26], [-6, 35]], o.time); ev_fissure([[-3, 8], [2, 15], [-1, 23]], o.time); G.restore(); }
    const dim = o.heavy || state === 'stagger';
    const hr = ea2_blend('nod', state === 'stagger' ? 0.3 : state === 'windup' ? aim[1] * 0.35 * q : Math.sin(o.time * 1.7) * 0.04), head = [neck[0] - (o.heavy ? 2 : 0), neck[1]];
    part('head', head, hr);
    if (!dim) for (const e of [[2.9, -4.9, 0.9], [4.9, -4.9, 0.6]]) { const p = se_at(head, e, hr); ev_eye(p[0], p[1], q, e[2]); }
    // bow, string and arrow
    part('bow', grip, 0);
    const nock = [[bowX - 4.1, by - 14.3], [bowX - 4.1, by + 15.4]];
    G.strokeStyle = rgb(ev_c([206, 196, 172])); G.lineWidth = 0.8; G.lineJoin = 'round';
    if (!thrum) { G.beginPath(); G.moveTo(...nock[0]); G.lineTo(...string); G.lineTo(...nock[1]); G.stroke(); }
    const tip = [string[0] + S.arrow, by];
    if (state === 'windup') {
      part('arrow', string);
      if (!ev_fl) {
        const L = 50 + 270 * easeOut(q);
        line(EV.AIM, [tip[0] + aim[0] * 3, tip[1] + aim[1] * 3], [tip[0] + aim[0] * L, tip[1] + aim[1] * L], 1, 102 * Math.min(1, q * 2.5));
        ev_glint(tip[0], tip[1], 2 + 3 * q, 255 * Math.min(1, q * 2.2));
      }
    }
    // the near arm: on the string while drawing, snaps back on release, hangs relaxed otherwise
    const rest = pt(sh, 88 + Math.sin(gait.ph) * gait.amt * 26 + Math.sin(o.time * 2.1) * 3, 18.5, 1), rel = state === 'attack' || (state === 'recover' && t < 0.22);
    let hand = state === 'windup' ? [lerp(rest[0], string[0], easeOut(clamp01(q * 5))), lerp(rest[1], string[1], easeOut(clamp01(q * 5)))] : rel ? [sh[0] - 11, by - 4] : rest;
    hand = [ea2_blend('handX', hand[0]), ea2_blend('handY', hand[1])];
    const el = ea2_ik(sh, hand, S.armU, S.armL, -1);
    sp_bone('archer', 'armL', el, hand); sp_bone('archer', 'armU', sh, el);
  };
  G.save(); G.translate(r.centerx, r.bottom); G.scale(f, 1);
  try { if (ev_fl) sp_with({ c: EV.WHITE, k: EV_FLASH }, pose); else pose(); } finally { G.restore(); }
};
const se_oldArrow = drawArrow;
/** A flying arrow: the painted one with its streak. */
drawArrow = function (x, y, vx, vy) {
  if (!sp_img.archer) return se_oldArrow(x, y, vx, vy);
  const a = Math.atan2(vy, vx), dx = Math.cos(a), dy = Math.sin(a);
  for (const [n, al] of [[30, 120], [46, 70]]) line([150, 80, 60], [x - dx * 18, y - dy * 18], [x - dx * n, y - dy * n], 1, al);
  sp_part('archer', 'arrow', x - dx * 20, y - dy * 20, a);
  glowAdd(x, y, 10, [60, 40, 30], 0.7);
};
const se_oldFan = ea2_arrow;
ea2_arrow = function (x, y, ang, L, f, alpha) { // the two extra arrows of a volley
  if (!sp_img.archer) return se_oldFan(x, y, ang, L, f, alpha);
  G.save(); G.globalAlpha *= clamp01(alpha / 255); G.translate(x, y); G.scale(f, 1); sp_part('archer', 'arrow', 0, 0, ang * Math.PI / 180); G.restore();
};

const SE_REA = { hip: 20.5, thigh: 8.7, shin: 10.6, ankle: 3.5, toe: 6, armU: 7.5, armL: 10.3, bigU: 12.3, bigL: 19 };
const se_oldRea = ev_reassembler, se_oldPile = ev_reaPile;
/** Reassembler: the oversized arm is its weapon, with the old club's sweep and reach. */
ev_reassembler = function (r, f, state, t, q, c) {
  if (!sp_img.reassembler) return se_oldRea(r, f, state, t, q, c);
  const S = SE_REA, a = c.a, gait = ea2_gait(t, state), bob = ev_bob(state, t, 0.8), time = c.time;
  let T = state === 'stagger' ? -5 : state === 'windup' ? -4 * easeOut(q) : state === 'attack' ? 4 : state === 'recover' ? 2 : 0;
  T = ea2_blend('tilt', T);
  const loose = a && a.prevSt === 'pile' && state === 'recover' ? Math.pow(1 - clamp01(a.stT / 0.24), 2) : 0; // freshly risen: the pieces snap together
  const rattle = a && a.hitK > 0 ? Math.sin(time * 70) * 1.4 * a.hitK : 0;
  const fly = (dx, dy, draw) => { if (!loose) return draw(); G.save(); G.translate(dx * loose, dy * loose); draw(); G.restore(); };
  const part = (n, p, an = 0, s = 1) => sp_part('reassembler', n, p[0], p[1], an, s);
  const pose = () => {
    const hip = [-1, -S.hip + Math.abs(bob) * 0.4], neck = [6 + T, -35 + bob + rattle * 0.4], waist = [hip[0], hip[1] - 2];
    const leg = near => {
      let foot = ea2_footPos(0, -S.ankle, near ? 1 : -1, 1, 5, 8, 4, gait);
      if (state === 'stagger') foot = [near ? 3 : -9, -S.ankle];
      else if (state === 'windup' || state === 'attack') foot = [near ? 9 : -6, -S.ankle];
      foot[0] = ea2_blend(near ? 'footN' : 'footF', foot[0]);
      se_leg('reassembler', S, [hip[0] + (near ? -1.5 : 2.5), hip[1] + 1.5], foot);
    };
    const sw = Math.sin(gait.ph) * gait.amt * 30 + (state === 'windup' ? 40 * easeOut(q) : 0);
    se_far(() => {
      fly(10, 8, () => { const s = [neck[0] + 2, neck[1] + 5], el = pt(s, 88 - sw, S.armU, 1); sp_bone('reassembler', 'armU', s, el); sp_bone('reassembler', 'armL', el, pt(el, 66 - sw * 1.2, S.armL, 1)); });
      fly(4, 5, () => leg(false));
    });
    fly(-5, 5, () => leg(true));
    fly(0, 6, () => part('hips', waist, Math.PI / 2 + Math.sin(time * 2.2) * 0.03 + Math.sin(gait.ph) * gait.amt * 0.06));
    const hr = ea2_blend('nod', (state === 'stagger' ? 0.3 : state === 'windup' ? -0.18 * q : state === 'attack' ? 0.16 : Math.sin(time * 1.6) * 0.04) + rattle * 0.05), head = [neck[0] + 1.5 - (c.heavy ? 2 : 0), neck[1] - 0.5];
    const skull = () => { // jaw first, the skull over its hinge
      const open = ea2_blend('jaw', state === 'windup' ? 0.3 * q : state === 'attack' ? 0.42 : state === 'stagger' ? 0.3 : 0.05 + 0.03 * Math.sin(time * 2.4));
      part('jaw', se_at(head, [-1.2, 0.2], hr), hr + open); part('head', head, hr);
      if (!(c.heavy || state === 'stagger')) { const e = se_at(head, [1.9, -2.6], hr); ev_eye(e[0], e[1], q, 1); }
    };
    fly(-3, -3, () => sp_bone('reassembler', 'torso', neck, waist));
    const ch = [lerp(neck[0], waist[0], 0.62), lerp(neck[1], waist[1], 0.62)], pul = 0.85 + 0.15 * Math.sin(time * 6);
    if (!ev_fl) glowAdd(ch[0], ch[1], 11 + 12 * q, q > 0.05 ? [170, 112, 30] : [150, 62, 14], (0.5 + 0.5 * q) * pul); // the heart turns gold through the windup
    if (c.elite) { G.save(); G.translate(neck[0] - 4, neck[1] + 1); G.scale(0.4, 0.4); ev_fissure([[-14, 10], [-8, 18], [-13, 26], [-6, 35]], time); ev_fissure([[-3, 8], [2, 15], [-1, 23]], time); G.restore(); }
    fly(8, -14, skull);
    // the big arm: folded at rest, thrown out straight by the blow
    const sh = [neck[0] - 6.5, neck[1] + 5];
    let ang, D;
    if (state === 'windup') { ang = -40 - 93 * easeOut(q); D = 25; }
    else if (state === 'attack') { const k = easeOut(clamp01(t / 0.12)); ang = -133 + 147 * k; D = 25 + 6 * k; }
    else if (state === 'recover') { const k = easeOut(clamp01(t / 0.4)); ang = 14 + 78 * k; D = 31 - 5 * k; }
    else if (state === 'stagger') { ang = 100; D = 26; }
    else { ang = 106 + Math.sin(t * 2.6) * 3 + Math.sin(gait.ph) * gait.amt * 12; D = 25.5; }
    ang = ea2_blend('ang', ang); D = ea2_blend('armD', D);
    const fist = pt(sh, ang, D, 1); fist[1] = Math.min(fist[1], -5.5); // knuckles stop at the floor
    const el = ea2_ik(sh, fist, S.bigU, S.bigL, -1);
    fly(-14, 4, () => { sp_bone('reassembler', 'bigL', el, fist); sp_bone('reassembler', 'bigU', sh, el); });
    if (state === 'windup' && !ev_fl) { const tip = pt(fist, ang, 5, 1); glowAdd(tip[0], tip[1], 14 * q, [150, 100, 30], 0.6 * q); ev_glint(tip[0], tip[1], 2 + 4 * q, 255 * Math.min(1, q * 2.2)); }
  };
  G.save(); G.translate(r.centerx, r.bottom); G.scale(f * 1.1, 1.1);
  try { if (ev_fl) sp_with({ c: EV.WHITE, k: EV_FLASH }, pose); else pose(); } finally { G.restore(); }
};
/** The heap: painted bones that tremble and lift before it rises; the skull's eyes light up. */
ev_reaPile = function (r, f, t, pileLeft, c) {
  if (!sp_img.reassembler) return se_oldPile(r, f, t, pileLeft, c);
  const k = pileLeft !== null && pileLeft !== undefined && pileLeft < 1 ? 1 - pileLeft : 0, shake = k ? k * 1.6 + 0.4 : 0, time = c.time;
  ellipse(PAL.BLACK, r.centerx - 24, r.bottom - 5, 48, 8, 0, 110);
  const pose = () => {
    const put = (n, x, y, an, s, i) => sp_part('reassembler', n, x + Math.sin(t * 55 + i) * shake, y - k * k * (3 + i % 3 * 2) + Math.sin(t * 47 + i * 2) * shake * 0.5, an + Math.sin(t * 40 + i) * shake * 0.03, s);
    se_far(() => { put('femur', 12, -1.5, -0.5, 0.95, 1); put('cap', -13, -0.5, -0.2, 0.9, 2); put('bone', -4, -5, 0.5, 1, 3); });
    put('ribs', -6, 0, 0.1, 1.05, 4); put('hips', 3, -11, Math.PI / 2 + 0.15, 0.6, 5);
    put('bigL', 18, -5.5, Math.PI * 0.97, 0.72, 6); put('vert', -18, 0.5, 0.3, 1, 7); put('bone', 8, 0.5, 0.15, 1, 8); put('femur', -12, 0.8, 0.1, 0.9, 9);
    if (!ev_fl) glowAdd(-2, -5, 10 + 18 * k, k > 0.3 ? [160, 110, 30] : [110, 40, 12], 0.35 + 0.65 * k);
    const hy = -6.5 - k * k * 7, hr = 0.22 * (1 - k) + Math.sin(t * 50) * shake * 0.03, hx = 5 + Math.sin(t * 55) * shake;
    const j = se_at([hx, hy], [-1.2, 0.2], hr); sp_part('reassembler', 'jaw', j[0], j[1], hr + 0.12);
    if (k <= 0 && !ev_fl) sp_with({ c: [18, 12, 26], k: 0.3 }, () => sp_part('reassembler', 'head', hx, hy, hr)); else sp_part('reassembler', 'head', hx, hy, hr);
    if (k > 0) { const e = se_at([hx, hy], [1.9, -2.6], hr); ev_eye(e[0], e[1], k, 1); if (k > 0.35) ev_glint(e[0], e[1], 2 + 3 * k, 255 * Math.min(1, (k - 0.35) * 3)); }
  };
  G.save(); G.translate(r.centerx, r.bottom); G.scale(f, 1);
  try { if (ev_fl) sp_with({ c: EV.WHITE, k: EV_FLASH }, pose); else pose(); } finally { G.restore(); }
};
