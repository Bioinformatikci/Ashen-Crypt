// PROTOTYPE - NOT FOR PRODUCTION
// Question: Pygame sürümünün dövüş hissi ve Ash Echo döngüsü tarayıcıda, ayarlanabilir değerlerle aynı şekilde çalışıyor mu?
// Date: 2026-12-07
'use strict';
// Owner A6 (v0.6): bodies, heads and skill poses for the four Relic skulls (millstone, rotbeak, ebb, cradle).
// Registers looks/heads/weapons/dressing in anim.js's tables (HUD icons follow via anim.js's drawSkullIcon) and wraps an_pose; old skull keys and unknown skill ids fall through to the originals untouched.
// Registers nothing unless CONFIG.v06_content.value === 1.

if (typeof CONFIG === 'object' && CONFIG.v06_content && CONFIG.v06_content.value === 1) {
  // ---------------------------------------------------------------- bodies, swings, smears, weapons
  Object.assign(AN_BODY, {
    millstone: { hip: 20, spine: 15.5, leg: 0.97, limb: 1.2, shW: 1.3, hipW: 1.2, stance: 1.3, hunch: 0.04, bob: 3.2, armSwing: 0.5, breathR: 1.7, breathA: 1.2, headTilt: 0.04, rest: -2.0, cape: 5, capeW: 1.3, scarf: 0, armour: 1, robe: 0, coat: 0, mantle: 0, sash: 0, idle: 'heavy' },
    rotbeak: { hip: 21, spine: 15, leg: 1.0, limb: 0.9, shW: 0.95, hipW: 0.95, stance: 0.95, hunch: 0.16, bob: 2.2, armSwing: 0.6, breathR: 2.4, breathA: 0.7, headTilt: 0.08, rest: 0.6, cape: 0, capeW: 0, scarf: 0, armour: 0, robe: 0, coat: 1, mantle: 0, sash: 0, idle: 'calm' },
    ebb: { hip: 21.5, spine: 15.5, leg: 1.0, limb: 0.9, shW: 0.9, hipW: 0.95, stance: 0.9, hunch: -0.03, bob: 1.9, armSwing: 0.5, breathR: 2.6, breathA: 0.6, headTilt: -0.05, rest: 0.4, cape: 0, capeW: 0, scarf: 6, armour: 0, robe: 1, coat: 0, mantle: 0, sash: 0, idle: 'calm' },
    cradle: { hip: 22, spine: 15.5, leg: 1.05, limb: 0.85, shW: 0.85, hipW: 0.85, stance: 0.9, hunch: 0.02, bob: 2.0, armSwing: 0.65, breathR: 2.6, breathA: 0.6, headTilt: 0, rest: 0.9, cape: 5, capeW: 0.8, scarf: 0, armour: 0, robe: 0, coat: 0, mantle: 0, sash: 1, idle: 'bounce' },
  });
  Object.assign(AN_SWING, {
    millstone: { back: -138, thru: 84, rest: 66, step: 10, lunge: 5, crouch: 5 },
    rotbeak: { back: -100, thru: 72, rest: 50, step: 8, lunge: 6, crouch: 3 },
    ebb: { back: -120, thru: 70, rest: 42, step: 7, lunge: 5, crouch: 3 },
    cradle: { back: -150, thru: 40, rest: 20, step: 8, lunge: 4, crouch: 2 },
  });
  Object.assign(AN_SMEAR, {
    millstone: [[150, 165, 215], [225, 232, 255]], rotbeak: [[150, 210, 90], [225, 250, 200]],
    ebb: [[220, 180, 230], [255, 240, 210]], cradle: [[240, 130, 160], [255, 225, 235]],
  });
  // ---------------------------------------------------------------- materials (art bible §5: Millstone slate, Rotbeak waxed
  // leather + sickly green, Ebb violet + sand, Cradle cream + rose threads + wooden joints)
  const AV_KEYS = { millstone: 1, rotbeak: 1, ebb: 1, cradle: 1 };
  Object.assign(AN_LOOK, {
    millstone: { cloth: [52, 56, 78], clothS: [32, 34, 50], metal: [112, 120, 134], metalS: [66, 72, 86], trim: [150, 172, 240], cape: [46, 50, 80], capeS: [26, 28, 48], scarf: [112, 120, 134] },
    rotbeak: { cloth: [76, 66, 48], clothS: [46, 40, 30], metal: [150, 128, 76], metalS: [92, 76, 44], trim: [141, 179, 74], cape: [76, 66, 48], capeS: [46, 40, 30], scarf: [141, 179, 74] },
    ebb: { cloth: [106, 76, 156], clothS: [62, 44, 100], metal: [216, 192, 138], metalS: [150, 124, 80], trim: [216, 192, 138], cape: [106, 76, 156], capeS: [62, 44, 100], scarf: [222, 198, 146] },
    cradle: { cloth: [236, 224, 206], clothS: [190, 172, 156], metal: [170, 122, 84], metalS: [112, 78, 52], trim: [212, 122, 146], cape: [212, 122, 146], capeS: [146, 72, 98], scarf: [212, 122, 146] },
  });
  Object.assign(AN_SLEEVE, { rotbeak: 1, ebb: 1 });
  Object.assign(AN_HAND, { rotbeak: [58, 48, 36] });
  AN_COAT.rotbeak = { len: 19, sway: 0.8, flare: 0.8, sheen: true, buttons: [150, 128, 76], pocket: false, fray: false };
  Object.assign(AN_ICON_BOX, { millstone: [-13, -16, 13, 10], rotbeak: [-15, -21, 21, 10], ebb: [-14, -18, 13, 10], cradle: [-15, -27, 14, 12] });

  // ---------------------------------------------------------------- heads (baked by an_head at SPRITE_K; live bits in live())
  Object.assign(AN_HEAD_ART, {
    millstone: { // flat-topped stone slab helm, grooved like a millstone, gravity rune; cracked cheek
      eyes: [[5, -1.4, 1.6, 1], [-2.4, -1.4, 1.3]],
      draw(K) {
        an_skullBase(K, { jawW: 14 }); an_sockets(K);
        lines(K.boneD, false, [[-7, 0], [-5, 2.4], [-6.4, 4.5]], 1);
        an_plate([[-11.4, -4.6], [-12, -11.8], [-9.6, -14.4], [9.6, -14.4], [12, -11.8], [11.4, -4.6], [6.5, -6.4], [-6.5, -6.4]], K.metal, K.metalS);
        line(K.metalS, [-11.2, -10.2], [11.2, -10.2], 1.1);
        for (const x0 of [-8, -2.5, 3, 8.5]) line(K.metalS, [x0, -14], [x0 + 0.8, -10.6], 0.8);
        line(an_rim, [-9.4, -14], [9.4, -14], 0.9, 200);
        circle(AN_OUT, 1, -8.3, 2.1); circle(K.trim, 1, -8.3, 1.4); circle(AN_OUT, 1, -8.3, 0.5);
        an_spec(7, -12.4);
      },
    },
    rotbeak: { // plague doctor: wide-brim leather hat with a green band, hood, brass-rimmed lenses, a long bone beak
      eyes: [[4.6, -2.2, 1.7, 1], [-1.8, -2.2, 1.4, 1]], box: [-15, -21, 21, 10],
      draw(K) {
        an_plate([[-11, 9], [-12.5, -3], [-9, -9], [5, -9], [2, 1], [-3, 9.5]], K.cloth, K.clothS, undefined, true); // hood
        an_skullBase(K, { jawW: 12 });
        for (const [x, r] of [[4.6, 3.1], [-1.8, 2.7]]) { circle(AN_OUT, x, -2.2, r + 0.9); circle(K.metal, x, -2.2, r); circle([30, 44, 22], x, -2.2, r - 0.9); }
        an_plate([[5.5, -0.6], [13, 1.2], [20.5, 5.4], [19.6, 6.6], [12, 4.6], [5.6, 3.6]], K.bone, K.boneS);          // upper beak
        line(K.boneD, [7, 1.6], [18.5, 5.4], 0.8);
        for (const x of [9, 12]) circle(K.boneD, x, 0.9, 0.5);
        an_plate([[-8, -9], [-7, -18.8], [7.4, -19.4], [8.4, -9]], K.cloth, K.clothS);                                   // hat crown
        rect(AN_OUT, -8.2, -12.6, 16.8, 3.2); rect(K.trim, -7.8, -12.2, 16, 2.4);
        an_plate([[-15, -8.6], [-9, -10.6], [10, -11], [16.5, -8.8], [12, -7], [-11, -7]], scaleCol(K.cloth, 0.85), scaleCol(K.clothS, 0.8), undefined, true); // brim
        an_spec(5, -17.5);
      },
      live(K) { // the lower beak clicks open twice every 2.4 s
        const c = an_now % 2.4, open = c < 0.1 || (c > 0.2 && c < 0.3) ? 0.26 : 0.04;
        G.save(); G.translate(6, 3.4); G.rotate(open);
        an_polyO(K.boneS, [[0, -0.6], [7, 0.8], [12.6, 3.2], [7, 3.2], [0, 2.4]], undefined, 1.6);
        G.restore();
      },
    },
    ebb: { // smooth skull under a violet cowl, brass circlet with an hourglass glyph
      eyes: [[5, -1.6, 1.6, 1], [-2.4, -1.6, 1.2]],
      draw(K) {
        an_plate([[-12.5, 9.5], [-13.5, -3], [-9, -13], [1, -16.5], [9, -13.5], [12.4, -6], [9, 1], [7, 9]], K.cloth, K.clothS, undefined, true);
        an_skullBase(K, { rx: 9.4, ry: 10.4, jawW: 12 }); an_sockets(K);
        an_plate([[-9.5, -12], [1, -15.6], [9, -12.8], [11.6, -6.6], [7, -8], [1, -10.4], [-6, -9.4], [-10, -6]], K.cloth, K.clothS);
        line(K.trim, [11.4, -6.8], [7, -8.2], 1, 220); line(K.trim, [7, -8.2], [1, -10.6], 1, 220); line(K.trim, [1, -10.6], [-6, -9.6], 1, 220);
        an_lineO(K.metal, [-8.6, -7.6], [9.8, -7.2], 1.5);
        poly(AN_OUT, [[0.2, -11.4], [3.4, -11.4], [1.8, -8.6]]); poly(AN_OUT, [[0.2, -5.4], [3.4, -5.4], [1.8, -8.2]]);
        poly(K.metal, [[0.8, -10.9], [2.8, -10.9], [1.8, -9.2]]); poly(K.metal, [[0.8, -5.9], [2.8, -5.9], [1.8, -7.6]]);
      },
      live(K) { // a grain of sand slips through the glyph every second
        const q = an_now % 1; if (q < 0.6) circle(K.trim, 1.8, -8.4 + q * 2.2, 0.45, 0, 230 * (1 - q / 0.6));
      },
    },
    cradle: { // lace bonnet frill, rose cross-stitches over the brow, one rose button eye, a threaded halo (live)
      eyes: [[-2.4, -1.6, 1.3]], box: [-15, -27, 14, 12],
      draw(K) {
        for (let i = 0; i <= 11; i++) { const ang = (125 + i * 19) * Math.PI / 180, x = -1 + Math.cos(ang) * 12.6, y = -2.5 + Math.sin(ang) * 12.6; circle(AN_OUT, x, y, 3.2); circle(K.cloth, x, y, 2.4); circle(K.clothS, x + 0.5, y + 0.6, 1.1); }
        an_plate([[-11.5, 6], [-12.4, -4], [-7, -12.5], [3, -13.5], [9.5, -9], [6, -8], [-4, -7], [-8, 0]], K.cloth, K.clothS, undefined, true);
        an_skullBase(K, { jawW: 12 });
        ellipse(AN_VOID, -2.8 - 2.8, -1.6 - 3.2, 5.6, 6.4); poly(AN_VOID, [[2.2, 3.2], [1, 5.6], [3.6, 5.6]]);
        circle(AN_OUT, 5, -1.6, 3.3); circle(K.trim, 5, -1.6, 2.5); circle(scaleCol(K.trim, 0.7), 5.5, -1.1, 1.4);
        for (const [dx, dy] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) circle(AN_OUT, 5 + dx, -1.6 + dy, 0.4);
        for (let i = 0; i < 4; i++) { const x = -5 + i * 3.2, y = -8.4 + (i === 1 || i === 2 ? -0.5 : 0); line(K.trim, [x - 1, y - 1], [x + 1, y + 1], 0.9); line(K.trim, [x + 1, y - 1], [x - 1, y + 1], 0.9); }
        lines(K.trim, false, [[-7, 7.5], [-2, 10], [3, 8.4]], 1.4); an_polyO(K.trim, [[3, 8.4], [6.4, 6.4], [6, 10.6]], undefined, 1.2);
      },
      live(K) { // a thread halo above the bonnet; three threads hang from it to the skull and sway
        const t = an_now, sw = Math.sin(t * 2.2) * 1.4, y = -21.5 + Math.sin(t * 1.7) * 0.8;
        for (const [x0, x1] of [[-6, -4.5], [1, 1], [7, 5]]) { const mx = (x0 + x1) / 2 + sw; G.beginPath(); G.moveTo(x1 + sw * 0.6, y + 1.2); G.quadraticCurveTo(mx, (y - 9) / 2, x0, -11); G.strokeStyle = css(K.trim, 200); G.lineWidth = 0.7; G.stroke(); }
        G.beginPath(); G.ellipse(sw * 0.6, y, 9, 2.4, 0, 0, an_TAU); G.strokeStyle = css(AN_OUT, 220); G.lineWidth = 2.2; G.stroke(); G.strokeStyle = css(K.trim); G.lineWidth = 1.1; G.stroke();
        circle([255, 220, 230], sw * 0.6 + 6, y - 1.2, 0.7, 0, 230);
      },
    },
  });

  // ---------------------------------------------------------------- weapons: stone hammer, hook sickle, chakram, needle spear
  Object.assign(AN_WEAPON, {
    millstone: { kind: 'millhammer', len: 0.95, w: 5.6, col: [130, 138, 165] },
    rotbeak: { kind: 'sickle', len: 0.85, w: 2.4, col: [170, 190, 150] },
    ebb: { kind: 'chakram', ring: 14.5, len: 0.95, w: 3, col: [215, 190, 225] },
    cradle: { kind: 'needle', len: 1.25, w: 1.6, col: [235, 190, 205] },
  });
  /** One chakram ring (brass + violet core, six teeth), centre c, radius r, spin rot. */
  function av_chakram(c, r, rot, A) {
    const ra = A === undefined ? 220 : A * 0.86;
    G.save(); G.translate(c[0], c[1]); G.rotate(rot);
    const pts = []; for (let i = 0; i < 12; i++) { const ang = i * Math.PI / 6, rr = i % 2 ? r : r + 2.6; pts.push([Math.cos(ang) * rr, Math.sin(ang) * rr]); }
    an_polyO([216, 192, 138], pts, A, 2);
    circle([150, 124, 80], 0, 0, r * 0.78, 0, A); circle([60, 40, 92], 0, 0, r * 0.5, 0, A); circle([120, 88, 170], 0, 0, r * 0.5, 1, A);
    arc(an_rim, -r, -r, r * 2, r * 2, Math.PI * 1.1, Math.PI * 1.6, 1, ra);
    G.restore();
  }
  const av_prevWeapon = an_weapon;
  an_weapon = function (key, hand, ang, len, A, swing) {
    const wd = AN_WEAPON[key]; if (!wd || !AV_KEYS[key]) return av_prevWeapon(key, hand, ang, len, A, swing);
    const L = len * wd.len, ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
    const P = (t, o = 0) => [hand[0] + ux * t + nx * o, hand[1] + uy * t + ny * o];
    const ra = A === undefined ? 210 : A * 0.82, K = AN_LOOK[key];
    if (wd.kind === 'millhammer') { // ironwood haft, a grooved slate block head with a gravity rune
      an_lineO([92, 70, 52], P(-7), P(L - 9), 3.4, A);
      line([132, 104, 76], P(-6, -0.8), P(L - 10, -0.8), 0.9, ra);
      for (const u of [-3, 0.5]) an_lineO(K.metalS, P(u, -2.4), P(u, 2.4), 1.6, A, 'butt');
      const hd = [P(L - 14, -9), P(L, -9.6), P(L + 1, 0), P(L, 9.6), P(L - 14, 9)];
      an_polyO(K.metal, hd, A, 2.4);
      poly(K.metalS, [P(L - 14, 1), P(L + 1, 1), P(L, 9.6), P(L - 14, 9)], 0, A);
      for (const o of [-5.4, 5]) line(scaleCol(K.metalS, 0.8), P(L - 13.4, o), P(L - 0.4, o * 1.04), 1, A);
      line(an_rim, P(L - 13, -8.6), P(L - 0.5, -9.2), 1.1, ra);
      circle(AN_OUT, ...P(L - 7, -2), 2.2, 0, A); circle(K.trim, ...P(L - 7, -2), 1.4, 0, A);
      glowAdd(...P(L - 7, -2), 10, [40, 50, 90], 0.7);
      an_spec(...P(L - 4, -8), A);
      return P(L + 1);
    }
    if (wd.kind === 'sickle') { // a short haft and a hooked, tarnished blade with a green poison edge
      an_lineO([70, 58, 44], P(-6), P(L * 0.62), 2.8, A);
      for (const u of [-3, 0, 3]) line([110, 92, 64], P(u, -1.4), P(u + 1, 1.4), 0.8, A);
      const bl = [P(L * 0.56, -1.8), P(L * 0.8, -5.2), P(L - 1, -6.6), P(L + 4, -3.6), P(L + 5.5, 1.8), P(L + 1.8, -1.2), P(L * 0.82, -2), P(L * 0.6, 1.6)];
      an_polyO([150, 158, 140], bl, A, 2);
      poly([96, 104, 90], [P(L * 0.6, 1.6), P(L * 0.82, -2), P(L + 1.8, -1.2), P(L + 5.5, 1.8)], 0, A);
      line([168, 214, 96], P(L * 0.8, -5), P(L + 3.6, -3.4), 1.1, ra);
      line([168, 214, 96], P(L + 3.8, -3), P(L + 5, 1.2), 1, ra);
      an_spec(...P(L * 0.86, -4.6), A);
      return P(L + 4.5, -1);
    }
    if (wd.kind === 'chakram') { // held by its grip bar: the ring sits just past the hand and spins a little with the swing
      an_lineO([150, 124, 80], P(-2.5, -1.6), P(-2.5, 1.6), 2, A);
      av_chakram(P(6), 6.2, ang * 0.5 + an_now * 0.8, A);
      return P(L * 0.55);
    }
    if (wd.kind === 'needle') { // a long silver needle-spear; a rose thread runs from its eye and trails behind the hand
      const wv = Math.sin(an_now * 5) * 1.6;
      G.beginPath(); const e = P(-3), m = P(-11, 4 + wv), q = P(-17, 2 - wv); G.moveTo(e[0], e[1]); G.quadraticCurveTo(m[0], m[1], q[0], q[1]);
      G.strokeStyle = css(AN_OUT, A); G.lineWidth = 2.4; G.stroke(); G.strokeStyle = css(K.trim, A); G.lineWidth = 1.1; G.stroke();
      an_polyO([200, 204, 216], [P(-6, -1.5), P(L - 9, -1.7), P(L + 2, 0), P(L - 9, 1.7), P(-6, 1.5)], A, 2);
      poly([130, 134, 150], [P(-6, 0), P(L + 2, 0), P(L - 9, 1.7), P(-6, 1.5)], 0, A);
      ellipse(AN_VOID, ...P(-4.6, -0.7), 3.4, 1.4, 0, A);
      an_lineO(K.trim, P(3, -2.4), P(3, 2.4), 1.4, A, 'butt');
      line(an_rim, P(4, -1.3), P(L - 2, -0.5), 0.8, ra);
      return P(L + 2);
    }
    return av_prevWeapon(key, hand, ang, len, A, swing);
  };

  // ---------------------------------------------------------------- body dressing (only for the four relic keys)
  const mix = an_mix;
  const AV_BEHIND = {
    millstone(pose, K, B, a) { const { shB } = pose; an_plate([[shB[0] - 9, shB[1] + 3], [shB[0] - 6, shB[1] - 7], [shB[0] + 5, shB[1] - 7.5], [shB[0] + 8, shB[1] + 2], [shB[0], shB[1] + 7]], K.metalS, scaleCol(K.metalS, 0.7), a); },
    rotbeak(pose, K, B, a, A) { // leather hood drape down the back
      const { neck } = pose, trail = A ? -A.lean * 10 - A.speedN * 4 : 0, wv = Math.sin((A ? A.t : an_now) * 4.5) * 1.2;
      an_plate([[neck[0] - 1, neck[1] - 3], [neck[0] - 10, neck[1] + 2], [neck[0] - 11 + trail * 0.4, neck[1] + 13 + wv], [neck[0] - 3, neck[1] + 10]], K.cloth, K.clothS, a, true);
    },
    ebb(pose, K, B, a) { // hourglass strapped to the back (sand drains on a 4 s loop) + the off-hand chakram
      const { neck, hip, handB } = pose, c = [lerp(hip[0], neck[0], 0.55) - 8, lerp(hip[1], neck[1], 0.55)];
      const q = (an_now % 4) / 4, h = 7;
      G.save(); G.translate(c[0], c[1]); G.rotate(-0.18);
      const glass = [[-4.6, -h], [4.6, -h], [0.8, 0], [4.6, h], [-4.6, h], [-0.8, 0]];
      an_path(glass, false); G.strokeStyle = css(AN_OUT, a); G.lineWidth = 2; G.lineJoin = 'round'; G.stroke();
      poly([170, 150, 200], glass, 0, a === undefined ? 120 : a * 0.47);
      const top = (1 - q) * (h - 1), bot = q * (h - 1);
      if (top > 0.4) poly(K.trim, [[-4 * top / h, -top], [4 * top / h, -top], [0, -0.5]], 0, a);
      if (bot > 0.4) poly(K.trim, [[-4.2, h - 0.6], [4.2, h - 0.6], [4.2 - 3.4 * bot / h, h - 0.6 - bot], [-4.2 + 3.4 * bot / h, h - 0.6 - bot]], 0, a);
      line(K.trim, [0, -0.5], [0, h - 0.6 - bot], 0.6, a);
      for (const y of [-h - 1, h + 1]) { rect(AN_OUT, -6.2, y - 1.6, 12.4, 3.2, 0, 1, a); rect(K.metal, -5.6, y - 1, 11.2, 2, 0, 1, a); }
      for (const x of [-5, 5]) line(K.metalS, [x, -h], [x, h], 1, a);
      G.restore();
      av_chakram(handB, 4.8, -an_now * 0.8, a);
    },
    cradle() {},
  };
  const AV_CHEST = {
    millstone(H, B, pose, K, rc, sw, a) { // stone cuirass with millstone grooves and a gravity rune; the rotating stone collar
      const { neck } = pose, x = rc[0], y = rc[1], s = sw * 0.9;
      an_plate([[x - 7 * s, y - 6], [x + 8 * s, y - 6.5], [x + 7 * s, y + 4], [x + 1, y + 8.5], [x - 6 * s, y + 5]], K.metal, K.metalS, a);
      arc(K.metalS, x - 4, y - 4, 10, 10, Math.PI * 0.1, Math.PI * 1.3, 1, a); arc(K.metalS, x - 6.5, y - 6.5, 15, 15, Math.PI * 0.15, Math.PI * 0.9, 1, a);
      poly(K.trim, [[x + 1, y - 2.4], [x + 2.6, y], [x + 1, y + 2.4], [x - 0.6, y]], 0, a);
      glowAdd(x + 1, y, 12, [40, 50, 96], 0.8);
      const cx = neck[0] + 0.5, cy = neck[1] + 2;
      an_shape(() => { G.beginPath(); G.ellipse(cx, cy, 10.5, 4.6, 0, 0, an_TAU); }, K.metal, K.metalS, a, cx, cy);
      ellipse(scaleCol(K.metalS, 0.55), cx - 4.6, cy - 2.2, 9.2, 3.4, 0, a);
      for (let i = 0; i < 8; i++) { const ang = an_now * 0.7 + i * Math.PI / 4, sn = Math.sin(ang); if (sn < 0.05) continue; const ca = Math.cos(ang); line(K.metalS, [cx + ca * 6, cy + sn * 2.4], [cx + ca * 9.6, cy + sn * 4.1], 1, a); }
      line(an_rim, [cx - 7, cy - 3.6], [cx + 6, cy - 3.9], 0.9, a === undefined ? 180 : a * 0.7);
    },
    rotbeak(H, B, pose, K, rc, sw, a) { // leather coat front, a bandolier with three glowing rot vials
      const { neck, hip } = pose, x = rc[0], y = rc[1];
      an_plate([[x + 1, y - 7], [x + 6, y - 6], [x + 3, y + 2]], K.clothS, scaleCol(K.clothS, 0.7), a);
      const s0 = [neck[0] + 6, neck[1] + 2], s1 = [hip[0] - 6, hip[1] + 1];
      an_lineO([56, 46, 34], s0, s1, 2.4, a);
      for (const u of [0.25, 0.48, 0.71]) { const p = mix(s0, s1, u); an_capsule([p[0], p[1] - 2.4], [p[0], p[1] + 1.6], 1.5, 1.4, K.trim, 1, a); circle([230, 250, 200], p[0] - 0.5, p[1] - 1.2, 0.5, 0, a); }
      glowAdd(...mix(s0, s1, 0.48), 12, [40, 64, 16], 0.8);
    },
    ebb(H, B, pose, K, rc, sw, a) { // violet robe top, the hourglass harness strap, a brass clasp with a violet gem
      const { neck, hip } = pose;
      an_plate([[neck[0] - 8, neck[1] + 5], [neck[0] - 4, neck[1] - 1], [neck[0] + 6, neck[1] - 1], [neck[0] + 9, neck[1] + 5], [neck[0], neck[1] + 7]], K.clothS, scaleCol(K.clothS, 0.75), a, true);
      an_lineO(K.metalS, [neck[0] + 5, neck[1] + 3], [hip[0] - 5, hip[1] + 1], 1.4, a);
      circle(AN_OUT, neck[0] + 1, neck[1] + 4, 2.4, 0, a); circle(K.metal, neck[0] + 1, neck[1] + 4, 1.8, 0, a); circle([150, 100, 220], neck[0] + 1, neck[1] + 4, 0.9, 0, a);
    },
    cradle(H, B, pose, K, rc, sw, a) { // cream doublet, harlequin diamond, stitched seam, a lace ruff
      const { neck } = pose, x = rc[0], y = rc[1];
      poly(K.trim, [[x + 1, y - 5], [x + 4, y], [x + 1, y + 5], [x - 2, y]], 0, a);
      for (let i = 0; i < 3; i++) { const yy = y - 4 + i * 3.4; line(scaleCol(K.trim, 0.8), [x - 4, yy - 0.8], [x - 2.6, yy + 0.8], 0.8, a); line(scaleCol(K.trim, 0.8), [x - 2.6, yy - 0.8], [x - 4, yy + 0.8], 0.8, a); }
      for (let i = 0; i < 7; i++) { const ang = Math.PI * (0.05 + i * 0.15), px = neck[0] + 0.5 + Math.cos(ang) * 7.5, py = neck[1] + 2.5 + Math.sin(ang) * 2.8 - 1.2; circle(AN_OUT, px, py, 2.4, 0, a); circle(K.cloth, px, py, 1.8, 0, a); }
      for (let i = 0; i < 7; i++) { const ang = Math.PI * (1.05 + i * 0.15), px = neck[0] + 0.5 + Math.cos(ang) * 7.5, py = neck[1] + 2.5 + Math.sin(ang) * 2.8 - 1.2; circle(AN_OUT, px, py, 2.4, 0, a); circle(K.clothS, px, py, 1.8, 0, a); }
      if (B.sash > 0.5) an_lineO(K.trim, [neck[0] + 5, neck[1] + 4], [pose.hip[0] - 5, pose.hip[1] + 1], 1.6, a);
    },
  };
  const AV_WAIST = {
    millstone(B, pose, K, a) { const { hip } = pose, hw = B.hipW;
      an_plate([[hip[0] + 1, hip[1] + 0.5], [hip[0] + 8 * hw, hip[1] + 0.5], [hip[0] + 7.6 * hw, hip[1] + 7], [hip[0] + 2, hip[1] + 7.5]], K.metal, K.metalS, a);
      an_plate([[hip[0] - 8 * hw, hip[1]], [hip[0], hip[1]], [hip[0] - 1, hip[1] + 8], [hip[0] - 8 * hw, hip[1] + 7]], K.metalS, scaleCol(K.metalS, 0.7), a);
      an_lineO([120, 96, 64], [hip[0] - 7 * hw, hip[1] - 1], [hip[0] + 8 * hw, hip[1] - 1], 2.2, a, 'butt');
      for (const u of [-3, 0, 3]) line([90, 70, 46], [hip[0] + u * hw, hip[1] - 2], [hip[0] + (u + 1.4) * hw, hip[1]], 0.7, a); },
    rotbeak(B, pose, K, a, t) { const { hip } = pose, hw = B.hipW;
      an_lineO([56, 46, 34], [hip[0] - 7 * hw, hip[1] - 1], [hip[0] + 8 * hw, hip[1] - 1], 2.2, a, 'butt');
      rect(AN_OUT, hip[0] + 2, hip[1] - 3, 4, 4, 0, 0, a); rect(K.metal, hip[0] + 2.6, hip[1] - 2.4, 2.8, 2.8, 0, 0, a);
      an_polyO([92, 78, 54], [[hip[0] - 6, hip[1]], [hip[0] - 2, hip[1]], [hip[0] - 2.4, hip[1] + 5], [hip[0] - 5.6, hip[1] + 5]], a, 1.4);
      const sw = Math.sin(t * 3.4) * 0.35, top = [hip[0] + 6, hip[1]], v = an_ptA(top, Math.PI / 2 + sw, 6);
      line(AN_OUT, top, v, 1.6, a); line(K.metal, top, v, 0.7, a);
      an_capsule([v[0], v[1]], [v[0] - Math.sin(sw) * 3, v[1] + 3.2], 1.8, 1.7, K.trim, 1, a); glowAdd(v[0], v[1] + 2, 10, [40, 64, 16], 0.7); },
    ebb(B, pose, K, a, t) { const { hip } = pose;
      an_lineO(K.trim, [hip[0] - 6, hip[1] - 1.6], [hip[0] + 7, hip[1] - 1.6], 2, a, 'butt');
      const w = Math.sin(t * 4) * 1.2;
      an_lineO(K.trim, [hip[0] + 4, hip[1] - 1], [hip[0] + 2 + w, hip[1] + 8], 1.4, a); an_lineO(K.trim, [hip[0] + 5, hip[1] - 1], [hip[0] + 6.5 + w * 0.6, hip[1] + 7], 1.4, a);
      for (let i = 0; i < 4; i++) { const q = ((t * 0.9 + i * 0.27) % 1), x = hip[0] - 8 + i * 5.2 + Math.sin(i * 3.1) * 1.5; circle(K.trim, x, -3 + q * 4, 0.55, 0, (a === undefined ? 255 : a) * (1 - q)); } }, // sand trickles from the hem
    cradle(B, pose, K, a) { const { hip } = pose;
      an_lineO(K.trim, [hip[0] - 6, hip[1] - 1], [hip[0] + 7, hip[1] - 1], 1.8, a, 'butt');
      for (const s of [-1, 1]) an_polyO(K.trim, [[hip[0] + 2, hip[1] - 1], [hip[0] + 2 + s * 4, hip[1] - 3.4], [hip[0] + 2 + s * 4, hip[1] + 1.4]], a, 1.2);
      circle(AN_OUT, hip[0] + 2, hip[1] - 1, 1.5, 0, a); circle(K.trim, hip[0] + 2, hip[1] - 1, 1, 0, a); },
  };
  const AV_SHIN = {
    millstone(B, knee, foot, L, K, a, back) { const k = back ? 0.78 : 1;
      an_limb(mix(knee, foot, 0.3), [foot[0], foot[1] - 1.5], 3.2 * L, 2.6 * L, scaleCol(K.metal, k), scaleCol(K.metalS, k), a);
      an_limb(an_toe(foot, -2, -1.5), an_toe(foot, 5.5, -1.2), 2.7 * L, 2.2 * L, scaleCol(K.metalS, k * 1.2), scaleCol(K.metalS, k * 0.75), a);
      if (!back) { circle(AN_OUT, knee[0] + 1, knee[1], 4.3, 0, a); circle(K.metal, knee[0] + 1, knee[1], 3.2, 0, a); circle(K.metalS, knee[0] + 1, knee[1], 1, 0, a); } },
    rotbeak(B, knee, foot, L, K, a, back) { const k = back ? 0.78 : 1, bc = [52, 42, 32];
      an_limb(mix(knee, foot, 0.25), [foot[0], foot[1] - 2], 3 * L, 2.8 * L, scaleCol(bc, k), [32, 26, 20], a);
      an_limb(an_toe(foot, -2.5, -2), an_toe(foot, 5.5, -1.5), 2.8 * L, 2.1 * L, scaleCol(bc, k), [32, 26, 20], a);
      if (!back) line(K.metal, [knee[0] - 1.5, knee[1] + 2.5], [knee[0] + 3, knee[1] + 2.5], 1, a); },
    ebb(B, knee, foot, L, K, a, back) { const k = back ? 0.78 : 1; an_limb(an_toe(foot, -2, -1.2), an_toe(foot, 5, -1), 2.2 * L, 1.8 * L, scaleCol(K.clothS, k), scaleCol(K.clothS, k * 0.7), a); },
    cradle(B, knee, foot, L, K, a, back) { const k = back ? 0.78 : 1; // wooden ball joints, pointed rose slippers
      circle(AN_OUT, knee[0], knee[1], 3.3 * L, 0, a); circle(scaleCol(K.metal, k), knee[0], knee[1], 2.4 * L, 0, a); circle(lerpCol(K.metal, an_rim, 0.4), knee[0] - 0.6, knee[1] - 0.8, 0.8, 0, a);
      an_polyO(scaleCol(K.trim, k), [an_toe(foot, -2.5, -3), an_toe(foot, 3, -3.2), an_toe(foot, 7.5, -4.6), an_toe(foot, 5, -0.4), an_toe(foot, -2.5, -0.4)], a, 1.6); },
  };
  const AV_PAULDRON = {
    millstone(B, shF, K, a) { // a whole millstone on the shoulder: the silhouette key
      const x = shF[0] + 0.5, y = shF[1] - 1.5, r = 7.6;
      an_shape(() => { G.beginPath(); G.arc(x, y, r, 0, an_TAU); }, K.metal, K.metalS, a, x, y);
      for (let i = 0; i < 4; i++) { const ang = an_now * 0.7 + i * Math.PI / 2; line(K.metalS, [x + Math.cos(ang) * 2.6, y + Math.sin(ang) * 2.6], [x + Math.cos(ang) * (r - 1), y + Math.sin(ang) * (r - 1)], 1, a); }
      circle(AN_OUT, x, y, 2.4, 0, a); circle(scaleCol(K.metalS, 0.5), x, y, 1.6, 0, a);
      arc(an_rim, x - r + 0.6, y - r + 0.6, (r - 0.6) * 2, (r - 0.6) * 2, Math.PI * 1.1, Math.PI * 1.75, 1, a === undefined ? 200 : a * 0.8);
    },
    rotbeak(B, shF, K, a) { const x = shF[0], y = shF[1]; // short waxed capelet
      an_plate([[x - 7.5, y + 5], [x - 6, y - 4.5], [x + 1, y - 6], [x + 7.5, y - 2], [x + 8.5, y + 5.5], [x + 1, y + 7.5]], K.cloth, K.clothS, a, true);
      lines(K.trim, false, [[x - 6.5, y + 4.6], [x + 1, y + 6.8], [x + 7.8, y + 5]], 0.8, a === undefined ? 200 : a * 0.8); },
    ebb(B, shF, K, a) { const x = shF[0], y = shF[1] - 1;
      circle(AN_OUT, x, y, 4.6, 0, a); circle(K.metal, x, y, 3.6, 0, a);
      arc(K.metalS, x - 2.2, y - 2.2, 4.4, 4.4, 0, Math.PI * 1.5, 0.8, a); circle(K.metalS, x, y, 0.7, 0, a); },
    cradle(B, shF, K, a) { const x = shF[0], y = shF[1]; // puffed sleeve with rose slashes
      an_blob([[x - 5.5, y + 3], [x - 4.5, y - 4], [x + 2, y - 5.5], [x + 6.5, y - 1], [x + 5.5, y + 4.5], [x, y + 6]], K.cloth, 1, a);
      for (const o of [-2, 1.5]) line(K.trim, [x + o, y - 4.5], [x + o + 1, y + 5], 1.2, a); },
  };
  { // install: relic keys get their dressing, every other key falls through to anim.js untouched
    const pB = an_behind, pC = an_chest, pW = an_waist, pS = an_shin, pP = an_pauldron;
    an_behind = function (H, pose, K, B, a, A) { if (!AV_KEYS[H]) return pB(H, pose, K, B, a, A); AV_BEHIND[H](pose, K, B, a, A); };
    an_chest = function (H, B, pose, K, rc, sw, a) { if (!AV_KEYS[H]) return pC(H, B, pose, K, rc, sw, a); AV_CHEST[H](H, B, pose, K, rc, sw, a); };
    an_waist = function (H, B, pose, K, a, t) { if (!AV_KEYS[H]) return pW(H, B, pose, K, a, t); AV_WAIST[H](B, pose, K, a, t); };
    an_shin = function (H, B, knee, foot, L, K, a, back) { if (!AV_KEYS[H]) return pS(H, B, knee, foot, L, K, a, back); AV_SHIN[H](B, knee, foot, L, K, a, back); };
    an_pauldron = function (H, B, shF, K, a) { if (!AV_KEYS[H]) return pP(H, B, shF, K, a); AV_PAULDRON[H](B, shF, K, a); };
  }

  // ---------------------------------------------------------------- skill poses
  // Keyed by (skull, slot): 0 = A (special), 1 = B, 2 = Rite, so they follow whatever ids A2/A3 chose.
  const AV_POSE = {
    millstone: ['pull', null, 'crush'],   // B (Heavy Drop) uses the base slam pose
    rotbeak: ['lob', 'stab', 'burst'],
    ebb: ['rewind', 'plant', 'reprise'],
    cradle: ['whip', 'spread', 'curtain'],
  };
  const AV_BASE = { millstone: [null, 'slam', null] };
  function av_slot(key, id) {
    const s = TABLES.skulls[key]; if (!s || !id) return -1;
    if (s.special === id) return 0;
    if (Array.isArray(s.skills)) for (let i = 0; i < s.skills.length; i++) if (s.skills[i] && s.skills[i].id === id) return i + 1;
    return -1;
  }
  function av_rot(pt, o, a) { const c = Math.cos(a), s = Math.sin(a), x = pt[0] - o[0], y = pt[1] - o[1]; return [o[0] + x * c - y * s, o[1] + x * s + y * c]; }
  /** Leans the upper body by ang (rad) about the hip and lowers it by dy; knees re-solved. */
  function av_body(P, ang, dy, dx) {
    for (const k of ['neck', 'head', 'shF', 'shB']) { let q = ang ? av_rot(P[k], P.hip, ang) : P[k]; P[k] = [q[0] + (dx || 0), q[1] + dy]; }
    P.hip = [P.hip[0] + (dx || 0), P.hip[1] + dy]; P.lean += ang; P.crouch += dy;
    const B = P.B, L1 = 11 * B.leg, L2 = 11.5 * B.leg;
    P.knees = P.feet.map((ft, i) => an_ik([P.hip[0] + (i ? -2 : 2) * B.hipW, P.hip[1]], ft, L1, L2, -1));
  }
  /** Sets both arms from angles (deg): front upper/fore, back upper/fore; blade angle (deg) or keep. */
  function av_arms(P, af, afe, ab, abe, blade) {
    P.elbowF = an_ptA(P.shF, af * an_D, 8); P.handF = an_ptA(P.elbowF, afe * an_D, 8);
    P.elbowB = an_ptA(P.shB, ab * an_D, 7.5); P.handB = an_ptA(P.elbowB, abe * an_D, 7.5);
    if (blade !== undefined) P.blade = blade * an_D;
    P.thrust = false; P.handTarget = null;
  }
  const L = lerp, E = easeOut;
  const AV_FN = {
    pull(P, p) { const w = an_seg(p, 0, 0.25), h = an_seg(p, 0.25, 1); av_body(P, -0.18 * E(h), 2 * w, 0); av_arms(P, L(-60, -12, E(h)), L(-80, -8, E(h)), L(100, -20, h), L(120, -10, h), L(-90, -25, E(h))); },
    crush(P, p) {
      const up = an_seg(p, 0, 0.55), dn = an_seg(p, 0.55, 0.75);
      av_body(P, L(-0.12 * E(up), 0.4, dn), L(-3 * E(up), 10, an_easeIn(dn)), 0);
      av_arms(P, L(-95, 40, dn), L(-100, 70, dn), L(-80, 50, dn), L(-95, 80, dn), L(-95, 80, dn));
    },
    lob(P, p) { const w = an_seg(p, 0, 0.35), th = an_seg(p, 0.35, 0.6); av_body(P, L(-0.12 * w, 0.22, E(th)), 1, 0); av_arms(P, 60, 70, th > 0 ? L(-150, -25, E(th)) : L(100, -150, E(w)), th > 0 ? L(-170, -10, E(th)) : L(120, -170, E(w)), 55); },
    stab(P, p) { const w = an_seg(p, 0, 0.3), h = an_seg(p, 0.3, 0.55), r = an_seg(p, 0.55, 1); const e = h > 0 ? E(h) * (1 - 0.6 * r) : -0.5 * w; av_body(P, 0.25 * Math.max(0, e), 2, 6 * e); av_arms(P, L(20, -4, Math.max(0, e)), L(40, -4, Math.max(0, e)), 120, 140, L(-20, -4, Math.max(0, e))); },
    burst(P, p) { const g = an_seg(p, 0, 0.3), f = an_seg(p, 0.3, 0.55); av_body(P, L(0.25 * g, -0.3, E(f)), L(6 * g, -1, f), 0); P.headRot += -0.4 * E(f); av_arms(P, L(60, -40, E(f)), L(150, -60, E(f)), L(40, -140, E(f)), L(-20, -160, E(f)), L(90, -60, E(f))); },
    rewind(P, p) { const k = Math.sin(clamp01(p) * Math.PI); av_body(P, -0.25 * k, 4 * k, -3 * k); av_arms(P, L(60, 150, k), L(70, 165, k), L(100, 165, k), L(120, 175, k), L(40, 170, k)); },
    plant(P, p) { const d = an_seg(p, 0, 0.35); av_body(P, 0.15 * E(d), 9 * E(d), 2); av_arms(P, L(-30, 55, E(d)), L(-40, 85, E(d)), L(100, -60, E(d)), L(120, -100, E(d)), L(-40, 90, E(d))); },
    reprise(P, p, t) { const s = an_seg(p, 0, 0.25), fl = an_seg(p, 0.25, 1); const o = fl > 0 && fl < 1 ? Math.sin(fl * 6 * Math.PI) : 0; av_body(P, 0.05 + 0.1 * o, 1, 2 * o); av_arms(P, L(20, -70, E(s)) + 40 * o, L(10, -95, E(s)) + 50 * o, 110, 130, L(30, -90, E(s)) + 70 * o); },
    whip(P, p) { const w = an_seg(p, 0, 0.3), l = an_seg(p, 0.3, 0.55); av_body(P, L(-0.1 * w, 0.2, E(l)), 1, 3 * E(l)); av_arms(P, l > 0 ? L(-120, 0, E(l)) : L(40, -120, E(w)), l > 0 ? L(-140, 0, E(l)) : L(40, -140, E(w)), 110, 130, l > 0 ? L(-150, 0, E(l)) : L(20, -150, E(w))); },
    spread(P, p) { const o = an_seg(p, 0, 0.3), c = an_seg(p, 0.6, 1); const k = E(o) * (1 - 0.6 * E(c)); av_body(P, -0.1 * k, 2, 0); av_arms(P, L(60, -25, k), L(70, -15, k), L(100, -155, k), L(120, -165, k), L(50, -10, k)); },
    curtain(P, p) { const up = an_seg(p, 0, 0.5), th = an_seg(p, 0.5, 0.7); av_body(P, th > 0 ? L(-0.25, 0.3, E(th)) : -0.25 * E(up), th > 0 ? 2 : -2 * E(up), 4 * E(th)); av_arms(P, th > 0 ? L(-110, 5, E(th)) : L(40, -110, E(up)), th > 0 ? L(-120, 0, E(th)) : L(50, -120, E(up)), th > 0 ? L(-60, 140, th) : L(100, -60, E(up)), th > 0 ? L(-70, 160, th) : L(120, -70, E(up)), th > 0 ? L(-110, 10, E(th)) : L(30, -110, E(up))); },
  };
  const av_prevPose = an_pose;
  an_pose = function (action, actionT, actionDur, sk, A, key) {
    const k = key || (A && A.key);
    const tab = action === 'special' && k && AV_POSE[k];
    if (!tab || !sk || (A && A.deadT > 0)) return av_prevPose(action, actionT, actionDur, sk, A, key);
    const slot = av_slot(k, sk.special);
    if (slot < 0) return av_prevPose(action, actionT, actionDur, sk, A, key); // unknown id: default special pose
    const base = AV_BASE[k] && AV_BASE[k][slot];
    const P = av_prevPose(action, actionT, actionDur, base ? { special: base, active: sk.active } : sk, A, key);
    const fn = AV_FN[tab[slot]];
    if (!fn || !P) return P;
    try {
      const p = actionDur > 0 ? clamp01(actionT / actionDur) : 0;
      fn(P, p, A ? A.t : actionT);
      P.strike = false;
      P.tipEst = an_ptA(P.handF, P.blade !== null ? P.blade : P.wAng, an_len(SK(k).reach) * (AN_WEAPON[k] || AN_WEAPON.wanderer).len);
    } catch (e) { /* a broken pose keeps the base one */ }
    return P;
  };
}
