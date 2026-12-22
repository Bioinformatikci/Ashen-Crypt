// PROTOTYPE - NOT FOR PRODUCTION
// Question: can you tell every room and every floor apart at a glance because the crypt itself does something different there?
// The wall sleeps over a bonfire, weeps at the shrine, holds treasure out on its tongue, opens an eye at the cursed altar, bares its
// teeth for an elite, wears the trial's three masks; boss rooms have a congregation. Stone hands hold the ledges, candles bend as you
// pass, wicklings scurry off, a dark rim of wax and skulls lies in front. Drawing only: nothing here is read by the game's rules and
// nothing uses rng(). Sheets: assets/px/rooms*.png (design/v11/rooms_build.py). Calls into it: px.js (wall), px_props.js (flames, torches, decor).
Object.assign(CONFIG, {
  ra_wall: { value: 0.85, min: 0, max: 1, step: 0.05 },        // strength of the faces and body parts in the wall
  ra_front: { value: 1, min: 0, max: 1, step: 0.05 },          // strength of the dark rim in front of everything
  ra_wicks: { value: 3, min: 0, max: 8, step: 1 },             // wicklings per room, at most
  ra_wick_fear: { value: 110, min: 0, max: 300, step: 10 },    // px at which a wickling runs from you
  ra_dust: { value: 0.35, min: 0, max: 1, step: 0.05 },        // screen shake (trauma) from which the ceiling sheds dust
});
const RA_A = {"crowned":[0,0,112,142],"giver":[114,0,104,124],"sleeper":[220,0,104,116],"weeper":[326,0,104,116],"broken":[0,144,104,116],"hands":[106,144,120,100],"tongue":[228,144,46,92],"eye":[276,144,112,76],"eyeshut":[390,144,112,76],"ear":[0,262,60,76],"mouth":[62,262,96,60],"mask0":[160,262,46,54],"mask1":[208,262,46,54],"mask2":[256,262,46,54],"hold0":[304,262,30,46],"bust0":[336,262,28,40],"bust1":[366,262,28,40],"bust2":[396,262,28,40],"bust3":[426,262,28,40],"heap0":[0,340,96,30],"heap1":[98,340,70,30],"heap2":[170,340,50,30],"corbel":[222,340,24,27],"drip0":[248,340,120,26],"drip1":[370,340,80,26],"death0":[452,340,21,25],"death1":[475,340,21,25],"death2":[0,372,21,25],"death3":[23,372,21,25],"eyelet":[46,372,26,18],"eyeletshut":[74,372,26,18],"wick_sit":[102,372,10,8],"wick_duck":[114,372,10,8],"wick_0":[126,372,10,8],"wick_1":[138,372,10,8],"wick_2":[150,372,10,8],"wick_3":[162,372,10,8],"frieze":[0,399,240,50]};
const RA_EYES = {"sleeper":[[34.3,59.1],[69.7,59.1]],"weeper":[[34.3,58.0],[69.7,58.0]],"giver":[[34.3,56.4],[69.7,56.4]],"crowned":[[35.8,83.1],[76.2,83.1]],"broken":[[69.7,56.9]],"mask0":[[15.2,26.5],[30.8,26.5]],"mask1":[[15.2,26.5],[30.8,26.5]],"mask2":[[15.2,26.5],[30.8,26.5]]};
const RA_MOUTH = {"giver":[52.0,103.7],"mask0":[23.0,45.2],"mask1":[23.0,45.2],"mask2":[23.0,45.2],"death0":[10.5,20.0],"death1":[10.5,20.9],"death2":[10.5,20.9],"death3":[10.5,20.9]};
const RA_TIPS = {"heap0":[[17,15],[46,6],[51,9],[78,12]],"heap1":[[13,15],[34,6],[38,9],[58,12]],"heap2":[[10,15],[25,6],[28,9],[42,12]]};
const RA_FILE = { ossuary: 'rooms.png', kiln: 'rooms-kiln.png', choir: 'rooms-choir.png' }, RA_K = 2, RA_AMBER = [240, 122, 44], RA_RED = [235, 60, 44];
for (const k in RA_FILE) px_load(RA_FILE[k]);
const ra_im = () => pr_ok() && PX_IMG[RA_FILE[_artTheme.key] || RA_FILE.ossuary];
/** Piece `name` with its middle at x and its top at y, screen px, k px per cell. */
function ra_s(name, x, y, k = RA_K, a = 1, flip = false) {
  const [sx, sy, w, h] = RA_A[name], X = Math.round(x - w * k / 2), Y = Math.round(y); if (X > W || X + w * k < 0 || a <= 0) return;
  const ga = G.globalAlpha, sm = G.imageSmoothingEnabled; G.imageSmoothingEnabled = false; G.globalAlpha = ga * a;
  if (flip) { G.save(); G.translate(2 * X + w * k, 0); G.scale(-1, 1); }
  G.drawImage(ra_im(), sx, sy, w, h, X, Y, w * k, h * k); if (flip) G.restore();
  G.globalAlpha = ga; G.imageSmoothingEnabled = sm;
}
const ra_px = (c, x, y, w, h, a = 255) => { G.fillStyle = css(c, a); G.fillRect(Math.round(x), Math.round(y), w, h); };
/** The room being drawn, or null on the title and figure scenes. */
const ra_room = () => typeof scene !== 'undefined' && scene !== 'title' && scene !== 'figures' && typeof run !== 'undefined' && run && run.room || null;
/** Eyes of a wall piece whose top left is (X, Y): two coals that look at you. open 0..1. */
function ra_gaze(g, eyes, X, Y, c, open = 1, k = RA_K, reach = 3, size = 3) {
  const px = g.player.rect.centerx - g.cam, py = g.player.rect.centery;
  for (const [ex, ey] of eyes) {
    const cx = X + ex * k, cy = Y + ey * k, d = Math.hypot(px - cx, py - cy) || 1, gx = Math.round((px - cx) / d * reach) * k, gy = Math.round((py - cy) / d * reach * 0.5) * k, h = Math.max(1, Math.round(size * open));
    ra_px(scaleCol(c, 0.6), cx + gx - size * k / 2, cy + gy - h * k / 2, size * k, h * k); if (h > 1) ra_px(c, cx + gx - k / 2, cy + gy - k / 2, k, k);
    glowAdd(cx + gx, cy + gy, size * 5, scaleCol(c, 0.4), 0.6 * open);
  }
}

// ---------------------------------------------------------------- what each room's wall does
/** Kinds whose wall piece belongs to something that stands in the room: it moves with the room, the others with the far wall. */
const RA_HERE = { rest: 'sleeper', shrine: 'weeper', treasure: 'giver', altar: 'eye', trial: 'masks', peddler: 'stock' };
const RA_FAR = { elite: 'crowned', hall: 'broken' }, RA_PARTS = ['ear', 'mouth', 'hands', 'eyes'];
const RA_ANCHOR = { ossuary: 4, kiln: 5 };                       // the low panel over which a wall piece fits (index in PX_DEF.bg[..].order)
/** Everything about a room that is decided once, from its shape. */
function ra_plan(room) {
  if (room.ra) return room.ra;
  const seed = Math.round(room.door.x * 7 + (room.torches[0] ? room.torches[0][1] * 13 : 0) + room.index * 101), R = room.ra = { seed, phase: 0, near: 0, wicks: [], kind: room.kind };
  const th = PX_DEF.bg[_artTheme.key], k = th.scale, mid = room.bonfire || room.pedestal || room.cacheRect || (room.props.find(p => p.used !== undefined || p.greeted !== undefined) || {}).rect;
  R.x = mid && RA_HERE[room.kind] ? mid.centerx : room.width / 2; R.here = !!RA_HERE[room.kind];
  if (room.kind !== 'hub') {                                      // no two rooms begin at the same stretch of wall
    R.near = Math.floor(hh(seed + 5) * 9000); const camMid = Math.max(0, room.width - W) / 2;
    R.at = W / 2; const lit = x => room.torches.some(q => Math.abs(q[0] - camMid - x) < 130); if (!R.here) for (const o of [0, -120, 120, -200, 200]) if (!lit(W / 2 + o)) { R.at += o; break; } // clear of the torches
    else if (o === 200) break;
    const wide = room.kind === 'trial' ? 232 : 150; if (R.here) for (const q of room.torches) if (Math.abs(q[0] - R.x) < wide) q[0] = R.x + (q[0] < R.x ? -wide : wide); // torches are drawing only: they hang beside the face, not on it
    if (R.here || RA_FAR[room.kind]) R.phase = ra_anchor(th, k) - camMid * th.speed - (R.here ? R.x - camMid : R.at);
    else R.phase = Math.floor(hh(seed) * 4000);
  }
  // wicklings live on open floor
  const right = room.door.x - 90, bad = x => (room.rm_gaps || []).some(q => x > q.x - 30 && x < q.right + 30);
  for (let i = 0; i < tune.ra_wicks && room.kind !== 'boss'; i++) {
    const x = 160 + hh(seed + i * 31 + 9) * (right - 160); if (bad(x)) continue;
    let a = 110, b = right; for (const q of room.rm_gaps || []) { if (q.right < x) a = Math.max(a, q.right + 26); if (q.x > x) b = Math.min(b, q.x - 26); }
    R.wicks.push({ x, home: x, a, b, v: 0, t: hh(seed + i) * 9, duck: 0, i });
  }
  return R;
}
/** Where on the wall (px from its start) the panel lies that a wall piece may cover. */
function ra_anchor(d, k) {
  if (d.hall) return 97 * k;
  const pan = i => i === 'oven' ? 96 : d.panels[i][1], n = RA_ANCHOR[_artTheme.key] || 4; let x = 0; for (let j = 0; j < n; j++) x += (pan(d.order[j]) + 10) * k; return x + pan(d.order[n]) * k / 2;
}
const ra_prop = (room, f) => room.props.find(p => p[f] !== undefined);
/** True where a pillar must not stand: in front of a wall piece that belongs to the room. */
const ra_noPillar = room => !!RA_HERE[room.kind];

/** Called by se_background when the far wall is up and before the near pillars. */
function ra_drawWall(room, cam, time) {
  if (!ra_im() || tune.ra_wall <= 0) return;
  const g = run, P = ra_plan(room), th = PX_DEF.bg[_artTheme.key], sp = th.speed, a = tune.ra_wall; ra_frieze(P, cam, th);
  if (room.kind === 'boss') { ra_congregation(g, room, P, cam, time); return; }
  const what = RA_HERE[room.kind] || RA_FAR[room.kind];
  if (!what) { if (room.kind === 'combat') ra_parts(g, room, P, cam, time, th); return; }
  const camMid = Math.max(0, room.width - W) / 2, x = Math.round(P.here ? P.x - Math.trunc(cam) : P.at - (cam - camMid) * sp); if (x < -260 || x > W + 260) return;
  const light = (dy, r, c, k) => _artBgLights.push([x, dy, r, c, k]), fight = g.enemies.some(e => e.alive);
  if (what === 'sleeper') {
    const w = RA_A.sleeper[2] * RA_K, br = Math.sin(time * 1.5), Y = 112 + Math.round(br) * 2, X = x - w / 2; ra_s('sleeper', x, Y, RA_K, a);
    const wake = _artMod(time + P.seed, 11); if (wake > 8.4 && wake < 10.4) { ra_px([24, 21, 40], X + 27 * RA_K, Y + 55 * RA_K, 14 * RA_K, 5 * RA_K); ra_gaze(g, [RA_EYES.sleeper[0]], X, Y - 4, RA_AMBER, wake < 8.6 || wake > 10.2 ? 0.4 : 0.8); } // it opens one eye, sees it is you, sleeps on
    if (br < 0.2) for (let i = 0; i < 6; i++) { const q = _artMod(time * 0.24 + i / 6, 1), s = i & 1 ? 1 : -1; pr_dot([150, 132, 170], x + s * (9 + q * 34), Y + 160 + q * 22 - q * q * 46, q < 0.4 ? 1 : 2, 110 * (1 - q)); } // ash on its breath
  } else if (what === 'weeper') {
    const pr = ra_prop(room, 'used'), paid = pr && pr.used, X = x - RA_A.weeper[2], Y = 84; ra_s('weeper', x, Y, RA_K, a); light(200, 170, [190, 150, 190], 0.35);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { // it weeps blood until it has been given some
      const q = _artMod(time * (paid ? 0.05 : 0.16) + i / 3 + (s > 0 ? 0.17 : 0), 1); if (paid && i) continue;
      const cy = Y + 124 + q * 96, len = paid ? 6 : 10 + 16 * hh(i + 3), cx = x + s * (37 + 2 * Math.sin(cy / 18)); ra_px([126, 26, 44], cx - 2, cy - len, 4, len); ra_px([186, 46, 58], cx - 2, cy - 2, 4, 4);
    }
    if (paid) ra_gaze(g, RA_EYES.weeper, X, Y, RA_AMBER, 0.7);
  } else if (what === 'giver') {
    const X = x - RA_A.giver[2], Y = 100, my = Y + 96 * RA_K, full = !!(room.cache || room.skullKey); ra_s('giver', x, Y, RA_K, a); light(220, 170, [190, 160, 200], 0.4);
    if (P.tongue === undefined) P.tongue = full ? 1 : 0; if (P.at === undefined) P.at = time;
    P.tongue = clamp(P.tongue + (full ? 1 : -1) * clamp(time - P.at, 0, 0.1) * 1.4, 0, 1); P.at = time;  // it takes its tongue back when you have robbed it
    const [sx, sy, tw, tl] = RA_A.tongue, len = Math.round(tl * easeInOut(P.tongue)); G.imageSmoothingEnabled = false;
    if (len > 2) G.drawImage(ra_im(), sx, sy + tl - len, tw, len, x - tw * RA_K / 2, my, tw * RA_K, len * RA_K);
    if (len > 2) { const lick = _artMod(time * 0.5, 1); for (const s of [-1, 1]) ra_px([214, 150, 146], x + s * 18, my + lick * (len * RA_K - 12), 4, 6, 110 * Math.sin(lick * Math.PI)); }
    ra_gaze(g, RA_EYES.giver, X, Y, full ? RA_AMBER : RA_RED, 1);
  } else if (what === 'eye') {
    const pr = ra_prop(room, 'used'), shut = pr && pr.used, bl = _artMod(time + P.seed, 6.1) < 0.14, Y = 122, cy = Y + 38 * RA_K; ra_s(shut || bl ? 'eyeshut' : 'eye', x, Y, RA_K, a);
    if (!shut && !bl) {
      const px = g.player.rect.centerx - g.cam - x, py = g.player.rect.centery - cy, d = Math.hypot(px, py) || 1, ix = Math.round(px / d * 13), iy = Math.round(py / d * 5), near = clamp01(1.4 - d / 260), slit = 4 - Math.round(near * 2);
      for (let j = -13; j <= 13; j++) { // the iris, cut to the lids row by row
        const hw = Math.floor(Math.sqrt(182 - j * j)), y = iy + j; if (Math.abs(y) > 17) continue;
        const lid = Math.floor(38 * Math.sqrt(1 - Math.abs(y) / 19)) - 1, l = Math.max(ix - hw, -lid), r = Math.min(ix + hw, lid); if (r <= l) continue;
        ra_px(Math.abs(j) > 10 ? [84, 18, 36] : [146, 30, 44], x + l * RA_K, cy + y * RA_K, (r - l) * RA_K, RA_K);
        const pw = Math.abs(j) > 10 ? 0 : slit * (1 - Math.abs(j) / 12); const a1 = Math.max(ix - Math.ceil(pw), -lid), b1 = Math.min(ix + Math.ceil(pw), lid);
        if (pw > 0 && b1 > a1) { if (Math.abs(j) < 9) { const a2 = Math.max(a1 - 3, -lid), b2 = Math.min(b1 + 3, lid); ra_px([206, 66, 48], x + a2 * RA_K, cy + y * RA_K, (b2 - a2) * RA_K, RA_K); } ra_px([14, 6, 16], x + a1 * RA_K, cy + y * RA_K, (b1 - a1) * RA_K, RA_K); }
      }
      glowAdd(x + ix * 2, cy + iy * 2, 70, [70, 12, 24], 0.7); light(cy, 200, [230, 90, 90], 0.4);
    }
  } else if (what === 'masks') {
    const tr = room.rm_trial, wave = room.rm_trialDone ? 3 : tr ? tr.wave : 0;
    [[-150, 176], [0, 112], [150, 176]].forEach(([dx, Y], i) => {
      const on = room.rm_trialDone || wave > i, now = !room.rm_trialDone && wave === i + 1, n = 'mask' + i, [, , w, h] = RA_A[n], mx = x + dx, my = Y + (now ? Math.round(Math.sin(time * 2.6)) * 2 : 0), X = mx - w;
      for (const s of [-1, 1]) for (let q = my + 8; q > 60; q -= 15) pr_s('chain', mx + s * 30, q, { dim: 0.45 });
      if (on) { const [ox, oy] = RA_MOUTH[n]; pr_fire('fire', X + ox * RA_K, my + 14, time, i * 3, { k: 2 }); }
      ra_s(n, mx, my, RA_K, a); if (!on) return;                 // each wave you light puts fire behind another mask
      ra_gaze(g, RA_EYES[n], X, my, room.rm_trialDone ? RA_AMBER : RA_RED, 1); const oy = my + RA_MOUTH[n][1] * RA_K; pr_fire('torchfire', mx, oy + 8, time, i * 5); glowAdd(mx, oy, 40, [92, 36, 12], 0.7); _artBgLights.push([mx, my + 60, 110, _artTheme.warm, 0.4]);
    });
  } else if (what === 'stock') {
    const pr = ra_prop(room, 'greeted'), talk = pr && pr.talkT > 0;
    for (let i = 0; i < 9; i++) {                                 // Mardle's stock: death masks on strings. They listen when he talks
      const n = 'death' + (i * 3 + (P.seed & 3)) % 4, sw = Math.round(Math.sin(time * 0.9 + i * 1.7) * 1.4) * 2, mx = x - 232 + i * 58 + sw, len = 96 + Math.round(hh(P.seed + i * 7) * 108); if (mx < -40 || mx > W + 40) continue;
      ra_px([70, 52, 74], mx - sw, 0, 2, len / 2, 170); ra_px([70, 52, 74], mx - sw / 2, len / 2, 2, len / 2, 170); ra_s(n, mx, len - 2, RA_K, a * 0.9);
      if (talk) for (const s of [-1, 1]) ra_px(RA_AMBER, mx + s * 7 - 1, len + 22, 2, 2);
    }
    light(200, 300, [220, 180, 160], 0.4);
  } else if (what === 'crowned') {
    const X = x - RA_A.crowned[2], beaten = room.cleared, Y = 76 + (fight ? Math.round(Math.sin(time * 2.2)) * 2 : 0); ra_s('crowned', x, Y, RA_K, a); light(230, 200, [200, 130, 130], 0.35);
    if (!beaten) ra_gaze(g, RA_EYES.crowned, X, Y, RA_RED, 1, RA_K, 3, 4);
    else for (const [ex, ey] of RA_EYES.crowned) for (let i = 0; i < 3; i++) { const q = _artMod(time * 0.4 + i / 3, 1); pr_dot([112, 100, 122], X + ex * 2 + Math.sin(time + i * 2) * 4, Y + ey * 2 - q * 46, 1, 150 * (1 - q)); } // its eyes went out with its champion
  } else if (what === 'broken') {
    const X = x - RA_A.broken[2], Y = 106; ra_s('broken', x, Y, RA_K, a); light(210, 170, [170, 160, 190], 0.35); ra_gaze(g, RA_EYES.broken, X, Y, RA_AMBER, 0.5 + 0.3 * Math.sin(time * 1.1));
    for (let i = 0; i < 9; i++) { const q = _artMod(time * (0.3 + 0.2 * hh(i)) + hh(i * 7), 1); ra_px([126, 112, 138], x - 60 + hh(i * 13 + Math.floor(time * 0.3 + hh(i * 7))) * 130, Y + 100 + q * q * 230, 2, 2 + (i & 1) * 2, 150 * (1 - q)); } // it is still coming down
  }
}
/** The dark above the panels: niches of skulls, hanging urns or organ pipes. */
function ra_frieze(P, cam, d) {
  const [sx, sy, w, h] = RA_A.frieze, k = RA_K, im = ra_im(), s = cam * d.speed + P.phase; G.imageSmoothingEnabled = false; const ga = G.globalAlpha; G.globalAlpha = ga * tune.ra_wall * 0.75;
  if (d.hall) for (let x = Math.floor(s / 960) * 960 - s; x < W; x += 960) { if (x > -300) G.drawImage(im, sx, sy, 90, h, Math.round(x + 194 - 90), 0, 90 * k, h * k); }
  else for (let x = -_artMod(s, w * k); x < W; x += w * k) G.drawImage(im, sx, sy, w, h, Math.round(x), 0, w * k, h * k);
  G.globalAlpha = ga;
}
/** Ordinary rooms: an ear, a mouth, hands or eyes grow out of the wall over the low panels, a different set in each room. */
function ra_parts(g, room, P, cam, time, d) {
  const k = d.scale, a = tune.ra_wall, s = cam * d.speed + P.phase, at = [];
  if (d.hall) for (let x = Math.floor(s / 960) * 960 - s; x < W + 200; x += 960) at.push([x + 194, Math.round((x + s) / 960)]);
  else {
    const w = d.widths, cyc = w ? w.reduce((q, v) => q + v, 0) : 0; if (!cyc) return;
    for (let c = Math.floor(s / cyc); c * cyc - s < W; c++) { let x = c * cyc - s; for (let j = 0; j < d.order.length; x += w[j++]) if (d.order[j] === 4 && x > -300 && x < W + 100) at.push([x + 64 * k, c * 12 + j]); }
  }
  const last = room.pc_mem && room.pc_mem.length ? time - room.pc_mem[room.pc_mem.length - 1].at : 9, hurt = g.player.hurtT > 0;
  for (const [fx, n] of at) {
    const kind = RA_PARTS[Math.floor(hh(P.seed + n * 17) * 4)], x = Math.round(fx);
    if (kind === 'ear') { const tw = g.trauma > 0.25 ? (Math.floor(time * 24) & 1) * 2 : 0; ra_s('ear', x + tw, 196, k, a, n & 1); }            // it hears heavy blows
    else if (kind === 'mouth') { ra_s('mouth', x, 206, k, a); if (last < 1) { const y = 206 + 32 * k; glowAdd(x, y, 70 * (1 - last), [130, 60, 20], 0.9); for (let i = 0; i < 5; i++) pr_dot([240, 140, 60], x + (i - 2) * 16, y + 8 - last * (14 + 9 * (i % 3)), 1, 255 * (1 - last)); } } // it tastes every kill
    else if (kind === 'hands') { const near = clamp01(1 - Math.abs(g.player.rect.centerx - g.cam - x) / 170); ra_s('hands', x, 214 - Math.round(near * 5) * 2, k, a); }       // they stretch as you pass below
    else for (let i = 0; i < 6; i++) {                                                                                                         // they wince when you are hurt
      const ex = x + [-70, 6, 66, -34, 40, -78][i], ey = [180, 158, 196, 232, 262, 268][i], shut = hurt || _artMod(time + i * 1.3 + n, 4.2 + i * 0.4) < 0.14; if (ex < -40 || ex > W + 40) continue;
      ra_s(shut ? 'eyeletshut' : 'eyelet', ex, ey, k, a); if (!shut) { const dx = g.player.rect.centerx - g.cam - ex, dy = g.player.rect.centery - ey, q = Math.hypot(dx, dy) || 1, X = ex + Math.round(dx / q * 4) * k, Y = ey + 9 * k + Math.round(dy / q * 1.6) * k; ra_px([176, 70, 44], X - 6, Y - 4, 12, 8); ra_px([176, 70, 44], X - 4, Y - 6, 8, 12); ra_px([18, 8, 20], X - 2, Y - 4, 4, 8); }
    }
  }
}
/** Boss rooms: the dead sit in rows and watch. They rise when you are hurt and bow when the boss falls. */
function ra_congregation(g, room, P, cam, time) {
  const k = RA_K, over = room.cleared, up = g.player.hurtT > 0 ? 8 : 0; P.rise = lerp(P.rise || 0, over ? -14 : up, 0.12);
  for (const [sp, st, f, al] of [[0.42, 58, 26, 0.5], [0.55, 70, 0, 0.72]]) {
    const s = cam * sp + P.phase, i0 = Math.floor(s / st);
    for (let i = i0; i * st - s < W + 60; i++) {
      const q = hh(i * 7 + f + P.seed); if (q < 0.14) continue;
      const x = Math.round(i * st - s + q * 14), Y = FLOOR_Y - 76 - f - Math.round((P.rise * (0.5 + q) + Math.sin(time * 1.1 + i * 2.3)) / 2) * 2; ra_s('bust' + (Math.floor(q * 97) & 3), x, Y, k, al * tune.ra_wall);
      if (!over && _artMod(time + q * 9, 4.4) > 0.14) { const l = g.player.rect.centerx - g.cam > x ? 1 : -1; for (const e of [-1, 1]) ra_px([196, 92, 40], x + e * 7 + l - 1, Y + 28, 2, 2, 230 * al + 25); }
    }
  }
}

// ---------------------------------------------------------------- things that notice you
/** The air you drag behind you; flames near it bend (pr_fire asks). */
const RA_WAKE = { x: -999, y: 0, v: 0 };
on('update', (g, dt) => {
  const p = g.player, room = g.room; if (!p || !room) return;
  RA_WAKE.x = lerp(RA_WAKE.x, p.rect.centerx, Math.min(1, dt * 14)); RA_WAKE.y = p.rect.centery; RA_WAKE.v = lerp(RA_WAKE.v, p.vel.x, Math.min(1, dt * 9)); if (Math.abs(RA_WAKE.x - p.rect.centerx) > 400) RA_WAKE.x = p.rect.centerx;
  const R = room.ra; if (!R) return;
  const fight = g.enemies.some(e => e.alive);
  for (const w of R.wicks) {
    const d = w.x - p.rect.centerx, scared = Math.abs(d) < tune.ra_wick_fear && p.onGround !== undefined; w.t += dt; w.duck = Math.max(0, w.duck - dt);
    let v = 0; if (g.enemies.some(e => e.alive && e.rect && Math.abs(e.rect.centerx - w.x) < 90)) w.duck = 0.6;       // near a fight it plays dead
    else if (scared) { v = (d >= 0 ? 1 : -1) * 150; if (w.x + v * dt < w.a || w.x + v * dt > w.b) { v = 0; w.duck = 0.5; } }
    else if (!fight && Math.abs(w.x - w.home) > 6 && _artMod(w.t, 5) > 3) v = Math.sign(w.home - w.x) * 45;                 // it creeps home again
    if (w.duck > 0) v = 0; w.v = v; w.x += v * dt;
  }
});
/** Cells a flame at screen (x, y) leans because you ran past. */
function ra_lean(x, y) {
  if (typeof run === 'undefined' || !run || !run.room) return 0; const d = Math.abs(RA_WAKE.x - run.cam - x); if (d > 90 || Math.abs(RA_WAKE.v) < 60 || Math.abs(RA_WAKE.y - y) > 110) return 0;
  return Math.round(clamp(RA_WAKE.v / 60, -4, 4) * (1 - d / 95));
}
/** The hands behind the ledges; called at the end of se_decor. */
function ra_drawLow(room, cam, time) {
  if (!ra_im() || room.kind === 'hub') return; const P = ra_plan(room), p = run.player;
  for (const s of room.platforms || []) {                          // no ledge hangs in the air: the crypt holds it up, and feels you land
    const on = p.onGround && Math.abs(p.rect.bottom - s.y) < 3 && p.rect.right > s.x && p.rect.x < s.right, x0 = s.x - cam; if (x0 > W || x0 + s.w < 0) { P['l' + s.x] = on; continue; }
    if (on && !P['l' + s.x]) P['t' + s.x] = time; P['l' + s.x] = on; const u = time - (P['t' + s.x] === undefined ? -9 : P['t' + s.x]), sag = u < 0.09 ? 4 : on || u < 0.2 ? 2 : 0;
    for (const e of [0, 1]) { const x = e ? x0 + s.w - 34 : x0 + 34; ra_s('hold0', x, s.y + 2 + sag, RA_K, 0.85, !!e); if (u < 0.5) for (let i = 0; i < 4; i++) pr_dot([150, 134, 160], x + (i - 1.5) * 10, s.y + 14 + u * (40 + 30 * (i & 1)), 1, 200 * (1 - u * 2)); }
  }
}
/** Wicklings stand on the front edge of the stones: called by the door (px_crypt.js), after the floor and before the figures. */
function ra_drawWicks(room, cam, time) {
  if (!ra_im() || room.kind === 'hub') return; const P = ra_plan(room), fy = room.floor_y || FLOOR_Y;
  for (const w of P.wicks) {
    const x = w.x - cam; if (pr_off(x, 20)) continue; const duck = w.duck > 0, run_ = !duck && w.v !== 0, n = duck ? 'wick_duck' : run_ ? 'wick_' + (Math.floor(w.t * 14) & 3) : 'wick_sit', hop = run_ && Math.floor(w.t * 14) & 1 ? 1.5 : 0;
    ra_s(n, x, fy + 1 - 12 - hop, 1.5, 0.9, w.v < 0); if (duck) { const q = _artMod(time * 0.7 + w.i, 1); pr_dot([120, 108, 128], x + Math.sin(time * 2) * 2, fy - 6 - q * 16, 1, 120 * (1 - q)); }
    else { pr_s('candlefire', x - (run_ ? Math.sign(w.v) * 1.5 : 0), fy - 10 - hop, { k: 1, f: Math.floor(time * 9 + w.i) & 3 }); glowAdd(x, fy - 12, 13, [92, 44, 14], 0.6); }
  }
}

// ---------------------------------------------------------------- in front of everything
/** A dark rim below the floor's edge and off the ceiling. It never reaches the line where feet, warnings and pits are read. */
const ra_prevFront = artForeground;
artForeground = function (cam, time, room) {
  if (!ra_im() || !room || tune.ra_front <= 0) return ra_prevFront(cam, time, room);
  const P = ra_plan(room), a = tune.ra_front, f = cam * 1.25 + P.near, fy = room.floor_y || FLOOR_Y;
  for (const [st, y0, kinds, off] of [[430, 0, ['heap0', 'heap1', 'heap2'], 0], [520, 1, ['drip0', 'drip1'], 77]]) {
    const i0 = Math.floor(f / st) - 1;
    for (let i = i0; i * st - f < W; i++) {
      if (hh(i * 17 + off + P.seed) > 0.72) continue; const n = kinds[Math.floor(hh(i * 5 + off) * kinds.length)], [, , w, h] = RA_A[n], x = Math.round(i * st - f + hh(i * 11 + off) * 200 + w); if (x - w > W || x + w < 0) continue;
      if (y0) { ra_s(n, x, -4, RA_K, a); const q = _artMod(time * 0.23 + hh(i * 3), 1); if (q < 0.2) ra_px([40, 30, 58], x - w * 0.3 + hh(i * 7) * w, 40 + q * q * 6000, 2, 4, 220 * (1 - q * 5)); continue; } // now and then a drop falls
      if ((room.rm_gaps || []).some(q => x - w < q.right - cam + 24 && x + w > q.x - cam - 24)) continue;                       // pits stay in full view
      const Y = Math.max(fy + 20, H - h * RA_K + 10); ra_s(n, x, Y, RA_K, a);
      if (room.kind !== 'boss') RA_TIPS[n].forEach(([tx, ty], j) => { if (hh(i * 13 + j) < 0.45) { const X = x - w + (tx + 0.5) * RA_K, TY = Y + ty * RA_K; pr_s('candlefire', X, TY + 2, { f: Math.floor(time * 8 + j * 2 + i) & 3, dim: 0.35 }); glowAdd(X, TY - 4, 16, [76, 34, 12], 0.6); } });
    }
  }
  if (run && run.trauma > tune.ra_dust) { P.dust = time; P.dustK = Math.min(1, run.trauma * 1.3); }                             // a heavy blow shakes the ceiling
  const u = time - (P.dust === undefined ? -9 : P.dust); if (u < 1.1) for (let i = 0; i < 20 * P.dustK; i++) { const q = u - hh(i * 3) * 0.3; if (q > 0) ra_px([134, 120, 146], hh(i * 7 + Math.floor(P.dust * 3)) * W, 30 + q * q * (240 + 200 * hh(i)), 2, 2 + (i & 1) * 2, 190 * (1 - u / 1.1)); }
};
/** The bracket of a wall torch: a small stone face with the shaft driven into its crown. */
function ra_corbel(x, y) { if (ra_im()) ra_s('corbel', x, y + 14, 1.5, 0.9); }
