// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does hand-drawn pixel art (free packs) look less machine-made than the painted pieces? (props)
// Everything that stands in the rooms and the hub, cut and rebuilt from the Gothicvania sheets by design/v11/prop_bake.py.
// Drawing only: footprints, prompts, state and rng() are untouched. Until the sheets have loaded the old drawing stays.
const PR_FILE = { ossuary: 'prop-stone.png', kiln: 'prop-stone-kiln.png', choir: 'prop-stone-choir.png' }, PR_OWN = 'prop-own.png', PR_K = 1.5; // game px per art px
for (const f of [...Object.values(PR_FILE), PR_OWN]) px_load(f);
const PR_A = {"stone":{"tree":[0,0,166,117],"ossuary":[168,0,104,106],"gargoyle":[274,0,39,86],"skullpillar":[315,0,51,82],"statue":[368,0,63,75],"walled":[433,0,32,64],"cracked":[467,0,32,64],"broken":[0,119,32,64],"shrine":[34,119,32,64],"gate":[68,119,32,64],"door":[102,119,32,64],"open":[136,119,32,64],"descend":[170,119,32,64],"votive":[204,119,76,64],"post":[282,119,16,41],"rail":[300,119,80,41],"grave2":[382,119,27,40],"grave1":[411,119,27,39],"grave4":[440,119,19,38],"slab":[0,185,130,34],"grave3":[132,185,27,33],"stones":[161,185,34,32],"plinth":[197,185,16,29],"slabwide":[0,221,314,29],"bigskull":[316,221,20,25],"rock":[338,221,22,22],"rubble":[362,221,44,17],"spike":[408,221,9,14],"hook":[419,221,9,11],"chain":[430,221,5,10]},"own":{"rack":[0,0,64,78],"banner":[66,0,28,78],"wagon":[96,0,93,75],"bonealtar":[191,0,46,74],"cratestack":[239,0,73,68],"passage":[314,0,24,56],"candelabra":[340,0,20,53],"mardle":[0,80,156,52,4],"smith":[158,80,200,47,5],"sign":[360,80,37,45],"crate":[399,80,39,35],"barrel":[440,80,24,30],"sword":[466,80,9,27],"w_stormrib":[477,80,7,22],"chest":[0,134,28,21],"w_crook":[30,134,9,20],"lantern":[41,134,11,19],"w_hollowfang":[54,134,8,19],"fire":[64,134,112,18,4],"sconce":[178,134,8,16],"shrinecandles":[188,134,25,14],"i_charm":[215,134,11,14],"bones":[228,134,24,13],"torchfire":[254,134,36,12,4],"w_afterknell":[292,134,10,12],"i_flask":[304,134,9,12],"i_flaskempty":[315,134,9,12],"seal":[326,134,11,11],"i_glue":[339,134,11,10],"candle":[352,134,5,8],"i_whet":[359,134,11,8],"i_bone":[372,134,11,8],"anvil":[385,134,16,7],"candlefire":[403,134,20,6,4],"candleout":[425,134,5,6],"candlelow":[432,134,5,5]}};
const PR_SHADE = { ossuary: [20, 16, 42], kiln: [34, 14, 16], choir: [12, 18, 34] }; // colour things sink into when they belong to the back wall
const pr_key = () => PR_FILE[_artTheme.key] ? _artTheme.key : 'ossuary';
const pr_ok = () => !!(PX_IMG[PR_OWN] && PX_IMG[PR_FILE[pr_key()]]);
const pr_dimmed = new Map();
/** A sheet sunk into the dark by k (0..1), built once. */
function pr_sheet(file, k) {
  const im = PX_IMG[file]; if (!k || !im) return im;
  const id = file + pr_key() + k; let c = pr_dimmed.get(id);
  if (!c) {
    const L = makeLayer(im.width, im.height); L.drawImage(im, 0, 0); L.globalCompositeOperation = 'source-atop'; L.globalAlpha = k; L.fillStyle = rgb(PR_SHADE[pr_key()]); L.fillRect(0, 0, im.width, im.height);
    pr_dimmed.set(id, c = L.canvas);
  }
  return c;
}
/** One piece with its foot at (x, y). o: f frame, flip, k scale, dim 0..1, a alpha, mid (y is its middle), top (y is its top), rows [from, to) of it. */
function pr_s(name, x, y, o = {}) {
  const own = PR_A.own[name], q = own || PR_A.stone[name], n = q[4] || 1, w = q[2] / n, h = q[3], k = o.k || PR_K;
  const im = pr_sheet(own ? PR_OWN : PR_FILE[pr_key()], o.dim), X = Math.round((x - w * k / 2) * 2) / 2, Y = Math.round((o.top ? y : o.mid ? y - h * k / 2 : y - h * k) * 2) / 2;
  if (X > W || X + w * k < 0) return;
  G.save(); G.imageSmoothingEnabled = false; if (o.a !== undefined) G.globalAlpha *= o.a;
  if (o.flip) { G.translate(2 * X + w * k, 0); G.scale(-1, 1); }
  const [r0, r1] = o.rows || [0, h]; G.drawImage(im, q[0] + (o.f || 0) % n * w, q[1] + r0, w, r1 - r0, X, Y + r0 * k, w * k, (r1 - r0) * k); G.restore();
}
/** A pixel flame standing on (x, y): 'fire' (wide), 'torchfire', 'candlefire'. */
function pr_fire(kind, x, y, time, seed = 0, o = {}) {
  const i = Math.floor(time * 9 + seed * 1.7), q = typeof ra_lean === 'function' ? ra_lean(x, y) : 0; if (!q) { pr_s(kind, x, y, { ...o, f: _artMod(i, 4), flip: _artMod(i, 8) > 3 }); return; }
  const h = PR_A.own[kind][3], k = o.k || PR_K; // bent by the air of someone running past: the higher, the further
  for (let j = 0; j < 3; j++) pr_s(kind, x + Math.round(q * [1, 0.45, 0][j]) * k, y, { ...o, f: _artMod(i, 4), flip: _artMod(i, 8) > 3, rows: [Math.round(h * j / 3), Math.round(h * (j + 1) / 3)] });
}
const pr_dot = (c, x, y, n = 1, a = 255) => rect(c, Math.round((x - n * PR_K / 2) * 2) / 2, Math.round((y - n * PR_K / 2) * 2) / 2, n * PR_K, n * PR_K, 0, 0, a);
/** Small diamond mark, one art px per step. */
function pr_gem(x, y, c, hi) { for (const [dy, n] of [[-2, 1], [-1, 3], [0, 5], [1, 3], [2, 1]]) rect(c, x - n * 0.75, y + dy * PR_K - 0.75, n * PR_K, PR_K); if (hi) rect(hi, x - 0.75, y - 0.75 - PR_K, PR_K, PR_K); }
/** Flat contact shadow in two steps. */
function pr_foot(x, y, w) { rect([8, 6, 18], x - w / 2, y - 1.5, w, 3, 0, 0, 110); rect([8, 6, 18], x - w / 2 + 4.5, y - 3, w - 9, 6, 0, 0, 70); }
const pr_skull = (key, x, y, col, r, a = 1) => { G.save(); G.globalAlpha *= a; if (typeof px_skullIcon !== 'function' || px_skullIcon(key, x, y, 1.5) === false) drawSkullIcon(x, y, key, col, 1, r); G.restore(); };
/** Puts a pixel drawing in place of an old one; the old one runs until the sheets are there. */
const pr_over = (old, draw) => (...a) => pr_ok() ? draw(...a) : old(...a);
const pr_off = (x, m = 160) => x < -m || x > W + m;

// ---------------------------------------------------------------- fire and light
_flame = pr_over(_flame, (base, w, h, time, seed = 0, scale = 1) => { const H1 = h * scale; pr_fire(H1 < 16 ? 'candlefire' : H1 < 34 && w < 24 ? 'torchfire' : 'fire', base[0], base[1] + 1, time, seed); });
drawTorch = pr_over(drawTorch, (x, y, time) => {
  const seed = _artMod(x * 7 + y * 3, 97) | 0;
  if (_artTheme && _artTheme.key === 'choir') { // the hall is open, no wall to hold a torch: a lantern on a chain
    for (let q = y - 24; q > -15; q -= 15) pr_s('chain', x, q, { top: true, dim: 0.35 });
    pr_s('lantern', x, y - 9, { top: true }); glowAdd(x, y + 10, 80, [74, 42, 16], 0.8); return;
  }
  glowAdd(x, y - 8, 95, [74, 36, 12], 0.8); if (typeof ra_corbel === 'function') ra_corbel(x, y); pr_s('sconce', x, y + 2, { top: true }); pr_fire('torchfire', x, y + 5, time, seed);
});
const pr_prevFog = artFog;
artFog = function (cam, time, y, factor, alpha, drift) { pr_prevFog(cam, time, y, factor, pr_ok() ? alpha * 0.5 : alpha, drift); }; // smooth mist sits badly on whole pixels: half as much
meta_drawCandle = pr_over(meta_drawCandle, (x, by, lit, t, seed, k = 1, smokeT = -1) => {
  const low = k < 0.7 || !lit, name = lit ? (low ? 'candlelow' : 'candle') : 'candleout';
  pr_s(name, x, by); if (!lit) { if (smokeT >= 0 && smokeT < 2.5) for (let i = 0; i < 3; i++) { const p = _artMod(t * 0.5 + i / 3, 1); pr_dot([150, 140, 160], x + Math.sin(t * 2 + i) * 3, by - 12 - p * 18, 1, 160 * (1 - p)); } return; }
  const top = by - (low ? 6 : 11); glowAdd(x, top - 4, k < 0.7 ? 12 : 24, [110, 52, 16], 0.8); pr_fire('candlefire', x, top, t, seed);
});

// ---------------------------------------------------------------- bonfire, doors, chest, pedestal, stain
drawBonfire = pr_over(drawBonfire, (r, time) => {
  const x = r.centerx, y = r.bottom, fl = 0.95 + 0.05 * Math.sin(time * 9);
  glowAdd(x, y - 22, 130 * fl, [70, 30, 10], 0.9); pr_foot(x, y, 66);
  pr_fire('fire', x - 13, y - 5, time, 2); pr_fire('fire', x + 13, y - 5, time, 5); pr_fire('fire', x, y - 7, time, 4, { k: 2 }); pr_s('sword', x, y - 9); pr_fire('fire', x, y - 5, time, 0);
  pr_s('bones', x - 13, y + 1); pr_s('bones', x + 15, y + 1, { flip: true }); glowAdd(x, y - 18, 50 * fl, [120, 56, 16], 0.8);
  for (let i = 0; i < 4; i++) { const p = _artMod(time * 0.6 + i / 4, 1); pr_dot(p < 0.5 ? [246, 160, 56] : [166, 40, 24], x + Math.sin(time * 2 + i * 2) * 9 + (i - 1.5) * 6, y - 26 - p * 34, 1, 255 * (1 - p)); }
});
drawDoor = pr_over(drawDoor, (r, isOpen, descend, time) => {
  const x = r.centerx, y = r.bottom; if (pr_off(x)) return;
  pr_s(isOpen ? (descend ? 'descend' : 'open') : 'door', x, y + 2, { k: 2 });
  if (isOpen) { glowAdd(x, y - 46, 60 + 3 * Math.sin(time * 3), descend ? [52, 38, 96] : [90, 50, 24], 0.7); return; }
  const p = 0.5 + 0.5 * Math.sin(time * 4); pr_s('seal', x, y - 62, { mid: true }); glowAdd(x, y - 62, 26, [110, 24, 24], 0.4 + 0.5 * p); // shut while anything lives
});
drawPedestal = pr_over(drawPedestal, (r, key, color, time) => {
  const x = r.centerx; pr_foot(x, r.bottom, 36); pr_s('plinth', x, r.bottom + 1);
  if (!key) return;
  const y = r.y - 20 + Math.round(Math.sin(time * 2.2) * 2) * 1.5;
  glowAdd(x, y, 42, scaleCol(color, 0.4), 1); pr_skull(key, x, y, color, 12);
  for (let i = 0; i < 4; i++) { const p = _artMod(time * 0.5 + i / 4, 1); pr_dot(color, x + (i - 1.5) * 9, r.y + 2 - p * 40, 1, 230 * (1 - p)); }
});
drawSoulCache = pr_over(drawSoulCache, (r, time) => {
  const x = r.centerx, y = r.bottom, p = 0.5 + 0.5 * Math.sin(time * 3);
  glowAdd(x, y - 16, 44 + 5 * p, [70, 54, 110], 0.9); pr_foot(x, y, 46); pr_s('chest', x, y + 1);
  for (let i = 0; i < 4; i++) { const q = _artMod(time * 0.6 + i / 4, 1); pr_dot(q < 0.4 ? [214, 200, 246] : [140, 104, 214], x + (i - 1.5) * 9 + Math.sin(time * 3 + i) * 3, y - 30 - q * 26, q < 0.5 ? 2 : 1, 255 * (1 - q)); }
});
drawBloodstain = pr_over(drawBloodstain, (x, y, time) => {
  x = Math.trunc(x); const p = 0.5 + 0.5 * Math.sin(time * 3.2); glowAdd(x, y - 6, 34 + 10 * p, [110, 16, 24], 0.9);
  for (const [dx, dy, w, c] of [[-24, 0, 48, [112, 20, 34]], [-18, -1.5, 39, [150, 30, 42]], [-9, 1.5, 24, [112, 20, 34]], [-12, -1.5, 15, [190, 50, 56]]]) rect(c, x + dx, y + dy, w, 1.5);
  pr_s('bones', x, y + 1);
  for (let i = 0; i < 6; i++) { const q = _artMod(time * 0.6 + i / 6, 1); pr_dot(q < 0.5 ? [255, 90, 100] : [130, 30, 44], x + Math.sin(time * 2 + i * 1.7) * 10 + (i - 2.5) * 4, y - 6 - q * 34, 1, 255 * (1 - q)); }
});

// ---------------------------------------------------------------- small things: wares, charms, a dropped weapon
rm_charmIcon = pr_over(rm_charmIcon, (x, y, col, time) => { glowAdd(x, y, 24, scaleCol(col, 0.35), 0.8); pr_s('i_charm', x, y, { mid: true }); });
rm_flaskIcon = pr_over(rm_flaskIcon, (x, y, fill = true) => pr_s(fill ? 'i_flask' : 'i_flaskempty', x, y - 2, { mid: true }));
rm_glueIcon = pr_over(rm_glueIcon, (x, y) => pr_s('i_glue', x, y, { mid: true }));
rm_whetIcon = pr_over(rm_whetIcon, (x, y) => pr_s('i_whet', x, y, { mid: true }));
{ // weapons.js draws its drops inside one hook with the player's effects: that hook runs with the list empty, then the pixel drops
  const l = HOOKS.drawFront || [], i = l.findIndex(f => f.toString().includes('of WP.drops')), prev = l[i];
  if (prev) l[i] = (g, cam) => {
    if (!pr_ok()) return prev(g, cam);
    const d = WP.drops; WP.drops = []; try { prev(g, cam); } finally { WP.drops = d; }
    for (const q of d) if (q.room === g.room) { const x = q.x - cam, y = q.y - 24 + Math.round(Math.sin(q.t * 3) * 2) * 1.5; glowAdd(x, y, 30, WEAPONS[q.id].color, 0.4); pr_s('w_' + q.id, x, y, { mid: true }); }
  };
}

// ---------------------------------------------------------------- dressing at the back of every room
/** Placed once per room from its shape, as before: never over a pit, the door or something usable. */
const pr_prevDecor = se_decor;
se_decor = function (room, cam, time) {
  if (!pr_ok()) return pr_prevDecor(room, cam, time);
  if (room.kind === 'hub') return;
  if (typeof ra_drawLow === 'function') ra_drawLow(room, cam, time);
  if (!room.pr_items) {
    const L = room.pr_items = [], seed = room.door.x + (room.torches[0] ? room.torches[0][0] : 0) * 3, right = room.width || room.door.right, busy = [room.door, room.bonfire, room.pedestal, room.cacheRect, ...(room.props || []).map(p => p.rect)].filter(Boolean);
    for (let x = 130, i = 0; x < right - 80; x += 170, i++) {
      const X = Math.round(x + hh(seed + i * 11) * 80), q = hh(seed + i * 29 + 3);
      if (q > 0.8 || (room.rm_gaps || []).some(g => X > g.x - 70 && X < g.right + 70) || busy.some(b => X > b.x - 85 && X < b.right + 85)) continue;
      const roofed = (room.platforms || []).some(p => X > p.x - 60 && X < p.right + 60);
      L.push([q < 0.16 ? 'brazier' : q < 0.28 ? 'candelabra' : q < 0.4 ? 'stones' : q < 0.5 ? 'rail' : q < 0.62 ? 'graves' : q < 0.68 ? 'bones' : roofed ? 'graves' : 'statue', X, i]);
    }
  }
  const y = (room.floor_y || FLOOR_Y) + 1;
  for (const [n, X, i] of room.pr_items) {
    const x = X - cam, flip = i & 1; if (pr_off(x, 130)) continue;
    if (n === 'brazier') { pr_s('post', x, y, { dim: 0.3 }); pr_fire('fire', x, y - 57, time, i); glowAdd(x, y - 68, 74, [84, 40, 14], 0.8); artLight(x, y - 66, 210, _artTheme.warm, 0.75); }
    else if (n === 'candelabra') { pr_s(n, x, y, { dim: 0.2 }); glowAdd(x, y - 76, 40, [80, 42, 16], 0.7); artLight(x, y - 70, 120, _artTheme.warm, 0.5); }
    else if (n === 'stones') { pr_s(n, x, y, { flip, dim: 0.25 }); glowAdd(x - 6, y - 32, 40, [80, 42, 16], 0.7); artLight(x, y - 28, 120, _artTheme.warm, 0.5); }
    else if (n === 'graves') { pr_s('grave' + (1 + i % 4), x - 22, y, { dim: 0.42 }); pr_s('grave' + (1 + (i + 2) % 4), x + 24, y, { flip, dim: 0.42 }); if (hh(i * 5) < 0.5) pr_s('bones', x + 2, y, { dim: 0.35 }); }
    else pr_s(n, x, y, { flip, dim: n === 'bones' ? 0.3 : 0.45 });
  }
};
rm_bannerProp = (old => x => { const o = old(x), d = o.draw; o.draw = (cam, time) => { if (!pr_ok()) return d.call(o, cam, time); const sx = x - cam; if (pr_off(sx)) return; for (const s of [-19.5, 19.5]) for (let k = 0; k < 8; k++) pr_s('chain', sx + s, 120 - k * 15, { dim: 0.2 }); pr_s('banner', sx, 116, { top: true, dim: 0.1 }); }; return o; })(rm_bannerProp);

// ---------------------------------------------------------------- special rooms
rm_drawShrine = pr_over(rm_drawShrine, (pr, cam, time) => {
  const x = pr.rect.centerx - cam, y = pr.rect.bottom, lit = !pr.used, dim = lit ? 0 : 0.5; if (pr_off(x, 200)) return;
  if (lit) glowAdd(x, y - 60, 110, [60, 40, 30], 0.8);
  pr_foot(x, y, 76); for (const s of [-1, 1]) pr_s('candelabra', x + s * 58, y + 1, { dim });
  pr_s('bonealtar', x, y + 1, { dim }); pr_s('bones', x - 34, y + 2, { dim }); pr_s('bones', x + 34, y + 2, { flip: true, dim });
  if (lit) { for (const s of [-1, 1]) glowAdd(x + s * 58, y - 74, 30, [90, 46, 16], 0.8); pr_s('i_charm', x, y - 128 + Math.round(Math.sin(time * 2) * 2) * 1.5, { mid: true }); glowAdd(x, y - 128, 30, [90, 80, 64], 0.8); }
  else textC('The bones are sated', 'italic 13px ' + SERIF, PAL.MUTED, x, y - 134);
});
rm_drawBrazier = pr_over(rm_drawBrazier, (pr, cam, time) => {
  const room = pr.room, tr = room.rm_trial, x = pr.x - cam, y = FLOOR_Y; if (pr_off(x)) return;
  const wave = room.rm_trialDone ? 0 : tr ? tr.wave : 0, top = y - 116;
  glowAdd(x, top - 16, 70 + 26 * wave, [110, 46, 14], 0.9); pr_foot(x, y, 84);
  if (wave > 1) for (const s of [-1, 1]) pr_fire('fire', x + s * 24, top + 6, time, 3 + s);
  if (wave > 2) pr_fire('fire', x, top - 14, time, 6, { k: 2 });
  pr_fire('fire', x, top + 1, time, 1, { k: wave ? 2 : 1.5 }); pr_s('skullpillar', x, y + 1);
  for (let i = 0; i < 3; i++) { const on = room.rm_trialDone || wave > i, gy = y - 66 + i * 16; pr_gem(x + 0.75, gy, on ? PAL.EMBER : [40, 26, 60], on && [255, 232, 160]); if (on) glowAdd(x, gy, 16, [120, 50, 14], 0.9); }
  if (!tr && !room.rm_trialDone) textC('The flame waits for a challenger', 'italic 13px ' + SERIF, PAL.MUTED, x, y - 230);
});
rm_drawPeddler = pr_over(rm_drawPeddler, (pr, cam, time) => {
  const x = pr.rect.centerx - cam, y = pr.rect.bottom; if (pr_off(x, 260)) return;
  pr_foot(x - 96, y, 140); pr_s('wagon', x - 96, y + 1, { dim: 0.12 }); pr_s('lantern', x - 44, y - 58, { flip: true }); glowAdd(x - 44, y - 74, 46, [90, 48, 18], 0.8);
  pr_s('crate', x + 74, y + 1); pr_s('barrel', x + 128, y + 1); pr_foot(x + 74, y, 60);
  rm_flaskIcon(x + 62, y - 60); pr_s('i_glue', x + 86, y - 50); rm_charmIcon(x + 128, y - 58, PAL.BONE_DARK, time);
  pr_foot(x, y, 34); const talk = pr.talkT > 0; pr_s('mardle', x, y + 1, { f: Math.floor(time * (talk ? 8 : 4)) }); // he nods faster when he speaks
  if (pr.near && pr.say) rm_speech(pr.say, x, y - 126);
});
/** Offering stone beside a bonfire: a carved skull on a plinth, its crown burning while there is a skull to give. */
meta_drawAltar = pr_over(meta_drawAltar, (r, time, ready) => {
  const x = r.centerx, y = r.bottom; if (pr_off(x)) return;
  pr_foot(x, y, 36); if (ready) pr_fire('fire', x, y - 74, time, 7); pr_s('bigskull', x, y - 42, { dim: ready ? 0 : 0.3 }); pr_s('plinth', x, y + 1, { dim: ready ? 0 : 0.3 });
  glowAdd(x, y - 74, ready ? 60 : 26, [100, 44, 14], ready ? 0.9 : 0.4); if (ready) for (const s of [-4.5, 4.5]) glowAdd(x + s, y - 58, 7, [170, 70, 20], 0.5);
});
rm_drawAltar = pr_over(rm_drawAltar, (pr, cam, time) => {
  const x = pr.rect.centerx - cam, y = pr.rect.bottom, live = !pr.used; if (pr_off(x, 200)) return;
  const p = 0.5 + 0.5 * Math.sin(time * 3); if (live) glowAdd(x, y - 84, 110 + 8 * p, [74, 14, 40], 0.9);
  pr_foot(x, y, 80); for (const s of [-1, 1]) pr_s(s < 0 ? 'grave4' : 'grave2', x + s * 44, y + 1, { flip: s > 0, dim: 0.3 });
  pr_s('gargoyle', x, y + 1, { dim: live ? 0 : 0.5 });
  if (live) {
    const ey = y - 129 + 16; for (const s of [-1, 1]) { pr_dot([255, 70, 60], x + s * 3, ey, 1); glowAdd(x + s * 3, ey, 14, [170, 20, 30], 0.6 + 0.4 * p); }
    for (let i = 0; i < 6; i++) { const q = _artMod(time * 0.6 + i / 6, 1); pr_dot(q < 0.5 ? [222, 52, 76] : [120, 24, 50], x + Math.sin(i * 2 + time) * 27, y - 60 - q * 70, 1, 230 * (1 - q)); }
    rm_plaque(`${RM_CURSES[pr.curse].name}: ${RM_CURSES[pr.curse].desc()}`, x, y - 170, [235, 90, 120]);
  } else textC('The altar has taken its due', 'italic 13px ' + SERIF, PAL.MUTED, x, y - 144);
});
rm_drawBreach = pr_over(rm_drawBreach, (r, cam, time, used) => {
  const x = r.centerx - cam, y = r.bottom; if (pr_off(x)) return;
  pr_s(used ? 'walled' : 'broken', x, y + 2, { k: 2, dim: used ? 0.35 : 0 }); if (!used) pr_s('passage', x, y - 6, { k: 2 }); if (!used) glowAdd(x, y - 50, 60 + 5 * Math.sin(time * 2), [50, 34, 92], 0.8);
  pr_s('rubble', x - 34, y + 2); pr_s('rubble', x + 36, y + 2, { flip: true }); if (used) pr_s('rubble', x, y + 2, { k: 2 });
});
/** The breakable wall of a sealed crypt: a walled-up arch with a crack in it. */
function pr_drawSealed(w, cam, time) {
  const r = w.rect, x = r.centerx - cam + (w.shakeT > 0 ? Math.round(Math.sin(time * 90)) * 2 : 0), y = r.bottom; if (pr_off(x)) return;
  if (!w.broken) { pr_s('cracked', x, y + 2, { k: 2 }); if (w.hits) { pr_s('rubble', x + 10, y + 2); for (let i = 0; i < 3; i++) pr_dot([143, 104, 158], x - 8 + i * 9, y - 70 + _artMod(time * 90 + i * 30, 66)); } return; }
  pr_s('broken', x, y + 2, { k: 2 }); pr_s('rubble', x - 30, y + 2); pr_s('rubble', x + 34, y + 2, { flip: true });
  if (w.looted) return;
  if (w.charm) rm_charmIcon(x, y - 48 + Math.round(Math.sin(time * 2) * 2) * 1.5, PAL.BONE, time, 1); else drawSoulCache(new R(x - 15, y - 34, 30, 30), time);
}
/** A pit: dark, iron spikes, and the reserved hazard stripe along its bed. */
function pr_drawPit(gp, gi, cam, time) {
  const x = gp.x - cam, by = FLOOR_Y + 60; if (x > W + 20 || x + gp.w < -20) return;
  G.save(); G.beginPath(); G.rect(x, FLOOR_Y, gp.w, 70); G.clip();
  rect([14, 9, 24], x, FLOOR_Y, gp.w, 70); for (const [i, c] of [[0, [40, 26, 60]], [1, [26, 16, 42]]]) { rect(c, x + i * 3, FLOOR_Y, 3, 70); rect(c, x + gp.w - 3 - i * 3, FLOOR_Y, 3, 70); }
  glowAlpha(x + gp.w / 2, by - 10, gp.w * 0.55, [255, 74, 28], 40 + 14 * Math.sin(time * 3 + gi));
  for (let k = 0; k < gp.w + 12; k += 12) pr_s('spike', x + k + 3, by - 6, { flip: (k / 12) & 1, dim: 0.35 });
  for (let k = 0; k < gp.w + 14; k += 14) pr_s('spike', x + k, by + 1);
  for (let k = 0; k * 6 < gp.w; k++) for (let j = 0; j < 3; j++) rect((k + (j > 1 ? 1 : 0)) & 1 ? [255, 210, 74] : [255, 74, 28], x + k * 6 + (j === 1 ? 3 : 0), by + j * 1.5, 6, 1.5);
  G.restore();
  for (let j = 0; j < 4; j++) { const p = _artMod(time * 0.9 + j / 4 + gi * 0.37, 1); pr_dot(p < 0.5 ? [255, 210, 74] : [255, 74, 28], x + gp.w * (0.15 + 0.7 * hh(gi * 13 + j)) + Math.sin(time * 4 + j) * 3, by - 10 - p * 34, 1, 255 * (1 - p)); }
}
const pr_swap = (o, draw) => { const old = o.draw; o.draw = function (cam, time) { return pr_ok() ? draw(o, cam, time) : old.call(this, cam, time); }; };
{
  const prev = rm_hallSetup;
  rm_hallSetup = function (room, depth) {
    const n = room.props.length; prev(room, depth);
    const gaps = room.rm_gaps; gaps.forEach((gp, i) => pr_swap(room.props[n + i], (o, cam, time) => pr_drawPit(gp, i, cam, time)));
    pr_swap(room.props[n + gaps.length], (o, cam) => gaps.forEach((gp, i) => { const next = gaps[i + 1]; if (!next || next.x - gp.right >= 260) { pr_s('rubble', gp.right + 170 - cam, FLOOR_Y + 2, { k: 2, dim: 0.2 }); pr_s('stones', gp.right + 132 - cam, FLOOR_Y + 2, { dim: 0.2 }); } }));
  };
  const seal = rm_setupSealed; // the wall is a literal inside this function: find it by its fields once it is placed
  rm_setupSealed = function (g, st, force) { seal(g, st, force); for (const r of g.rooms) if (r.rm_sealed) for (const o of r.props) if (o.hits !== undefined && o.looted !== undefined && !o.pr_done) { o.pr_done = true; pr_swap(o, pr_drawSealed); } };
}
const pr_prevRock = rm_Rock.prototype.draw;
rm_Rock.prototype.draw = function (cam) {
  if (!pr_ok() || !this.falling) return pr_prevRock.call(this, cam);
  const x = this.x - cam; rect([200, 40, 40], x - 30, this.gy - 4.5, 60, 6, 0, 0, 150); rect([255, 80, 70], x - 22.5, this.gy - 3, 45, 3, 0, 0, 190);
  pr_s('rock', x, this.y, { mid: true, flip: this.seed & 1 }); for (const s of [-10, 10]) rect([150, 140, 150], x + s, this.y - 34, 1.5, 12, 0, 0, 120);
};

// ---------------------------------------------------------------- the hub
meta_drawSealedGate = pr_over(meta_drawSealedGate, (x, fy, time) => {
  if (pr_off(x)) return; pr_s('gate', x, fy + 2, { k: 2 });
  pr_s('seal', x, fy - 62, { mid: true, k: 2 }); glowAdd(x, fy - 62, 34 + 5 * Math.sin(time * 1.7), [96, 30, 12], 0.7);
});
meta_drawTombstone = pr_over(meta_drawTombstone, (x, fy) => { pr_s('statue', x - 58, fy + 1, { dim: 0.2 }); pr_foot(x, fy, 50); pr_s('grave3', x, fy + 1); pr_s('grave2', x + 44, fy + 1, { dim: 0.35 }); });
const PR_SIGN = { flask: 'i_flask', candle: 'candle', vigor: 'i_bone' };
meta_drawShrine = pr_over(meta_drawShrine, (r, sh, tier, time, near, flash) => {
  const x = r.centerx, y = r.bottom; if (pr_off(x)) return;
  const lit = tier > 0, k = tier / sh.max, heat = Math.min(1, (lit ? 0.5 + 0.4 * k : 0.15) + (near ? 0.35 : 0) + flash);
  glowAdd(x, y - 60, 95, [64, 28, 10], 0.3 + heat * 0.5); pr_foot(x, y, 58); pr_s('shrine', x, y + 1);
  pr_s(PR_SIGN[sh.key] || 'i_charm', x, y - 78, { mid: true, dim: near || lit ? 0 : 0.25 }); glowAdd(x, y - 78, 24, [150, 70, 20], heat * 0.7);
  if (lit) { if (pm_ok()) pm_s('candles3', Math.floor(time * 8 + r.x), x, y - 34); else pr_s('shrinecandles', x, y - 34); glowAdd(x, y - 48, 40, [110, 50, 16], 0.9); artLight(x, y - 52, 150, _artTheme.warm, 0.5 + 0.3 * k); }
  for (let i = 0; i < sh.max; i++) { const on = i < tier; pr_gem(x - (sh.max - 1) * 6 + i * 12, y - 6, on ? PAL.EMBER : [30, 18, 46], on ? [255, 232, 160] : null); }
});
meta_drawBanner = pr_over(meta_drawBanner, (x, y) => { if (!pr_off(x)) pr_s('banner', x, y, { top: true, dim: 0.15 }); });
meta_drawChain = pr_over(meta_drawChain, (x, y0, len) => { if (pr_off(x)) return; const n = Math.round(len / 15); for (let i = 0; i < n; i++) pr_s('chain', x, y0 + i * 15, { top: true, dim: 0.2 }); pr_s('hook', x, y0 + n * 15, { top: true, dim: 0.2 }); });
meta_drawCage = pr_over(meta_drawCage, (x, y0, len, time) => {
  x -= 62; if (pr_off(x)) return; const n = Math.round(len / 15); for (let i = 0; i < n; i++) pr_s('chain', x, y0 + i * 15, { top: true }); // clear of the wall torch
  const y = y0 + n * 15 - 3; pr_s('lantern', x, y, { top: true, k: 2 }); glowAdd(x, y + 28, 74 + 3 * Math.sin(time * 9), [86, 46, 18], 0.8); artLight(x, y + 28, 190, _artTheme.warm, 0.7);
});
meta_drawNiche = pr_over(meta_drawNiche, (x, y, time) => { x -= 32; if (pr_off(x)) return; pr_foot(x, FLOOR_Y, 46); pr_s('smith', x, FLOOR_Y + 1, { f: Math.floor(time * 4) }); }); // the keeper of the Armory stands where the bones lay
meta_drawVotive = pr_over(meta_drawVotive, (x, y, time) => {
  if (pr_off(x)) return; y -= 6; glowAdd(x, y + 58, 90, [70, 34, 12], 0.8); pr_s('votive', x, y, { top: true, dim: 0.1 });
  [7, 6, 5].forEach((n, row) => { for (let i = 0; i < n; i++) { const seed = 401 + row * 17 + i * 5; meta_drawCandle(x + (i - (n - 1) / 2) * 10.5, y + 40.5 + row * 24, hh(seed) > 0.42, time, seed, 0.5); } });
});
meta_drawHearthSigil = pr_over(meta_drawHearthSigil, () => {}); // a smooth glowing ring on whole pixels: left out
meta_drawFloorCandles = pr_over(meta_drawFloorCandles, (cam, fy, time) => {
  for (const wx of [425, 605, 790, 925]) { const x = wx - cam; if (pr_off(x, 60)) continue; pr_s('stones', x, fy + 1, { flip: wx & 1, dim: 0.1 }); glowAdd(x, fy - 34, 46, [84, 42, 16], 0.8 + 0.08 * Math.sin(time * 10 + wx)); artLight(x, fy - 30, 140, _artTheme.warm, 0.6); }
});
sh_slab = (old => (x, y, w, h) => { if (!pr_ok()) return old(x, y, w, h); if (w > 300) for (const cx of [x + 40, x + w - 40]) for (let q = y - 12; q > -15; q -= 15) pr_s('chain', cx, q, { top: true, dim: 0.2 }); pr_s(w > 300 ? 'slabwide' : 'slab', x + w / 2, y + h / 2, { mid: true }); artLight(x + w / 2, y + h / 2, w * 0.55, [226, 208, 255], 0.55); return true; })(sh_slab);
sh_drawOssuary = (old => (r, keys, time) => {
  if (!pr_ok()) return old(r, keys, time);
  const x = r.centerx, y = r.bottom + 1, top = y - PR_A.stone.ossuary[3] * PR_K; pr_foot(x, y, 160); pr_s('ossuary', x, y);
  keys.forEach((k, i) => {
    const sx = x + (i % 3 - 1) * 36, sy = top + (32 + 20 * Math.floor(i / 3)) * PR_K, on = metaUnlocked(k), c = TABLES.skulls[k].color || PAL.BONE;
    if (on) glowAdd(sx, sy, 22, scaleCol(c, 0.42), 0.8 + 0.2 * Math.sin(time * 2 + i)); pr_skull(k, sx, sy, on ? c : [70, 64, 78], 8.5, on ? 1 : 0.28);
  });
  textC('OSSUARY', 'bold 13px ' + SERIF, [206, 192, 230], x, top - 9); return true;
})(sh_drawOssuary);
sh_drawArmory = (old => (r, time) => {
  if (!pr_ok()) return old(r, time);
  const x = r.centerx - 26, /* clear of the door's face */ y = r.bottom + 1, p = 0.5 + 0.5 * Math.sin(time * 2.2); pr_foot(x, y, 104); pr_s('rack', x, y);
  Object.keys(WEAPONS).slice(0, 4).forEach((id, i) => { const wx = x + (i - 1.5) * 21, on = v06Unlocked(id), wy = y - (78 - 21) * PR_K; if (PR_A.own['w_' + id]) pr_s('w_' + id, wx, wy, { top: true, a: on ? 1 : 0, dim: 0 }); if (on) glowAdd(wx, wy + 16, 20, scaleCol(WEAPONS[id].color, 0.5), 0.4 + 0.2 * p); });
  pr_s('barrel', x + 30, y); pr_s('anvil', x - 14, y); glowAdd(x - 14, y - 12, 20 + 5 * p, [120, 52, 16], 0.4 + 0.3 * p);
  textC('ARMORY OF ASH', 'bold 13px ' + SANS, [206, 192, 230], x, y - 128); return true;
})(sh_drawArmory);
