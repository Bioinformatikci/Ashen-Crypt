// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do painted cut-out characters fit the game better than code-drawn ones?
// Painted Wanderer, Shade and Glass Crown on the poses of anim.js.
/** Sizes per hero: head / torso / skirt scale, limb thickness (arm, fore, leg), ankle height above the sole, head offset, eye [x, y] from the head joint. */
const SP_HERO = {
  wanderer: { head: 1, torso: 1.15, limb: 1.25, foot: 3.6, at: [0, 0], eye: [3.7, 0.9], cape: 1.25, scarf: 0.8 },
  shade: { head: 1, torso: 1, limb: 1, foot: 3.8, at: [0, 0], eye: [5, 2], cape: 0.9, scarf: 0.75 },
  glasscrown: { head: 1, torso: 1.05, limb: 1, foot: 3.6, at: [0, 1], eye: [5.6, 1], cape: 1 },
};
const sp_hero = key => SP_HERO[key] && sp_img[key] ? SP_HERO[key] : null;
/** Colour over the pieces for this skull colour: none for the hero's own, a wash for echoes. */
function sp_wash(key, color) {
  const c = SK(key) && SK(key).color;
  return !color || !c || (c[0] === color[0] && c[1] === color[1] && c[2] === color[2]) ? sp_tint : { c: color, k: 0.6 };
}
const sp_fade = (a, draw) => { G.save(); if (a !== undefined && a < 255) G.globalAlpha *= Math.max(0, a) / 255; try { draw(); } finally { G.restore(); } };

const sp_prevWeapon = an_weapon;
an_weapon = function (key, hand, ang, len, A, swing) {
  if (!sp_hero(key)) return sp_prevWeapon(key, hand, ang, len, A, swing);
  const L = len * AN_WEAPON[key].len, q = SP_DATA[key].p.sword;
  sp_fade(A, () => sp_part(key, 'sword', hand[0], hand[1], ang, L * SP_DATA[key].k / Math.hypot(q[6] - q[4], q[7] - q[5])));
  return an_ptA(hand, ang, L);
};

const sp_prevHead = an_head;
an_head = function (x, y, rot, key, color, a, tint) {
  const H = sp_hero(key); if (!H) return sp_prevHead(x, y, rot, key, color, a, tint);
  const same = (p, q) => p[0] === q[0] && p[1] === q[1] && p[2] === q[2], canon = SK(key).color, c = color || canon;
  // no glow on see-through layers (hit blink, baked icons): it would leave a dark disc there
  // locked icons are a dark shape; a dying skull keeps its paint and loses its glow
  const wash = same(c, AN_ICON_LOCKED) ? { c, k: 0.85 } : sp_wash(key, tint);
  sp_fade(a, () => sp_with(wash, () => {
    G.translate(x, y); G.rotate(rot || 0);
    sp_part(key, 'head', H.at[0], H.at[1], 0, H.head);
    if (!wash && G !== an_blinkLayer && an_now !== 0.37) glowAdd(H.at[0] + H.eye[0], H.at[1] + H.eye[1], 9, scaleCol(c, 0.4), 0.7 + 0.2 * Math.sin(an_now * 3));
  }));
};

const sp_prevFigure = an_figure;
an_figure = function (pose, key, skColor, special, reach, A, mono, alpha, opts) {
  const H = sp_hero(key); if (!H) return sp_prevFigure(pose, key, skColor, special, reach, A, mono, alpha, opts);
  opts = opts || {};
  const { hip, neck, head, feet, knees, shF, shB, elbowF, handF, elbowB, handB } = pose, B = pose.B || an_body(key), m = H.limb;
  const bone = (n, a, b, s = m) => sp_bone(key, n, a, b, s), has = n => SP_DATA[key].p[n], lean = Math.atan2(neck[0] - hip[0], hip[1] - neck[1]);
  const far = mono ? { c: mono, k: 1 } : { c: [16, 14, 26], k: 0.38 }; // limbs on the far side stand in shadow
  const leg = i => {
    const ank = an_toe(feet[i], 0, -H.foot), hp = [hip[0] + (i ? -2.4 : 2.4) * B.hipW, hip[1]];
    bone('thigh', hp, knees[i]); bone('shin', knees[i], ank); sp_part(key, 'boot', ank[0], ank[1], feet[i].a || 0, m);
  };
  const base = mono ? { c: mono, k: 1 } : sp_wash(key, skColor);
  sp_fade(alpha, () => sp_with(base, () => {
    if (pose.heal && !mono && !opts.noWeapon) an_weapon(key, [shB[0] + 2, shB[1] + 14], -2.0, an_len(reach) * 0.85);
    sp_with(far, () => {
      leg(1);
      bone('arm', shB, elbowB);
      if (key === 'shade') sp_part(key, 'sword', handB[0], handB[1], Math.atan2(handB[1] - elbowB[1], handB[0] - elbowB[0]) + 1.1, 0.75);
      bone(has('foreB') ? 'foreB' : 'fore', elbowB, handB);
    });
    leg(0);
    if (has('pelvis')) sp_part(key, 'pelvis', hip[0], hip[1], lean * 0.5, 1.05);
    bone('torso', neck, hip, H.torso);
    if (has('skirt')) sp_part(key, 'skirt', hip[0], hip[1] - 2.5, lean * 0.4 + (A ? (A.lean + A.speedN * 0.25) * 0.6 : 0), 1);
    if (has('collar')) sp_part(key, 'collar', neck[0] + 0.5, neck[1] + 1.5, lean * 0.6, 0.95);
    if (!opts.noHead) an_head(head[0], head[1], pose.headRot, key, mono ? null : opts.eyeCol || skColor, undefined, mono ? null : skColor);
    if (!opts.noWeapon && !mono) {
      if (pose.heal) { if (pose.flask) an_flask(handF, lerp(-0.5, -1.9, pose.flask.up) + pose.flask.drink * -0.4, pose.flask.fill); }
      else {
        const L = an_len(reach), maxS = (2 - handF[1]) / (L * AN_WEAPON[key].len); let ang = pose.blade !== null ? pose.blade : pose.wAng;
        if (Math.sin(ang) > maxS) { const c = Math.asin(Math.max(-1, Math.min(1, maxS))); ang = Math.cos(ang) >= 0 ? c : Math.PI - c; } // never through the floor
        pose.tip = an_weapon(key, handF, ang, L);
      }
    }
    bone('fore', elbowF, handF); bone('arm', shF, elbowF);
  }));
};

/** Cape and scarf along their world-space chains, behind the body; false = not a painted hero, the old cloth is drawn. */
function sp_drapes(key, A, ox, oy, floor, f, color) {
  const H = sp_hero(key); if (!H) return false;
  if (!A) return true;
  G.save(); if (A.prevGround) { G.beginPath(); G.rect(floor[0] - 300, floor[1] - 300, 600, 300); G.clip(); }
  sp_with(sp_wash(key, color), () => { for (const n of ['cape', 'scarf']) if (A[n]) sp_cloth(key, n, A[n].map(q => [q.x + ox, q.y + oy]), H[n], f, 0.8); });
  G.restore();
  return true;
}

const sp_prevPile = an_drawPile;
an_drawPile = function (A, pose, key, skColor, reach, q) {
  if (!sp_hero(key)) return sp_prevPile(A, pose, key, skColor, reach, q);
  const { hip, neck, knees, feet, shF, shB, elbowF, elbowB, handF } = pose, m = SP_HERO[key].limb;
  const segs = { thighB: [hip, knees[1]], shinB: [knees[1], feet[1]], armB: [shB, elbowB], thighF: [hip, knees[0]], shinF: [knees[0], feet[0]], armF: [shF, elbowF], foreF: [elbowF, handF] };
  const wq = an_bounce(an_seg(q, 0, 0.55)), rq = an_bounce(an_seg(q, 0.05, 0.6));
  an_weapon(key, an_mix(handF, [9, -3], wq), lerp(0.35, -0.04, wq), an_len(reach));
  const top = an_mix(neck, [-13, -6], rq), low = an_mix(hip, [2, -5], rq); // the chest lies down, the bones fall over it
  sp_bone(key, 'torso', top, low, 1);
  AN_PILE.forEach(([name, r1, r2], i) => {
    const s = segs[name], u = an_seg(q, 0.08 + i * 0.035, 0.55 + i * 0.035), e = an_bounce(u), lift = Math.sin(u * Math.PI) * 7;
    const p1 = an_mix(s[0], r1, e), p2 = an_mix(s[1], r2, e); p1[1] -= lift; p2[1] -= lift;
    sp_bone(key, name.slice(0, -1), p1, p2, m);
  });
  const sq = an_seg(q, 0.25, 0.85), se = an_bounce(sq), hx = lerp(pose.head[0], 6, se), hy = lerp(pose.head[1], -13, se) - Math.sin(sq * Math.PI) * 5;
  an_head(hx, hy, pose.headRot + (hx - pose.head[0]) / 11 * 1.2 + lerp(0, -0.35, se), key, lerpCol(skColor, [40, 30, 40], an_seg(q, 0.7, 1)), undefined, skColor);
};
for (const c in SP_HERO) AN_ICON_BOX[c] = c === 'wanderer' ? [-13, -19, 13, 11] : c === 'shade' ? [-16, -13, 15, 13] : [-12, -18, 10, 8];
