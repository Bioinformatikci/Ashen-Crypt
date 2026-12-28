// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do painted rooms and fire fit the game better than code-drawn ones?
// Painted backgrounds, stone, doors, props and fire. Drawing only; without the images the old drawing stays.
const SE_IMG = {}, SE_BG_W = 1148, SE_BG_H = 646; // the painted floor line then sits on the game's floor line
if (!window.PX_ONLY) for (const n of ['bg-ossuary', 'bg-kiln', 'bg-choir', 'fire']) { const im = new Image(); im.src = 'assets/sprites/' + n + '.webp'; im.decode().then(() => { SE_IMG[n] = im; }, () => {}); }
/** Per floor: colour washed over the stone and over things near the camera, and the lights painted in the picture [u, v, radius, colour, strength]. */
const SE_THEME = {
  ossuary: { stone: { c: [92, 74, 150], k: 0.3 }, near: { c: [20, 14, 44], k: 0.66 }, prop: { c: [34, 26, 66], k: 0.34 }, lights: [[0.28, 0.42, 260, [150, 120, 255], 0.5], [0.71, 0.2, 170, [200, 170, 220], 0.35]] },
  kiln: { stone: { c: [128, 52, 32], k: 0.36 }, near: { c: [38, 14, 10], k: 0.66 }, prop: { c: [62, 22, 14], k: 0.34 }, lights: [[0.51, 0.6, 190, [255, 130, 50], 0.7], [0.645, 0.62, 160, [255, 130, 50], 0.6], [0.83, 0.32, 200, [255, 120, 50], 0.6], [0.83, 0.6, 200, [255, 120, 50], 0.5]] },
  choir: { stone: { c: [70, 96, 140], k: 0.22 }, near: { c: [14, 20, 36], k: 0.66 }, prop: { c: [26, 36, 60], k: 0.34 }, lights: [[0.795, 0.2, 240, [150, 190, 255], 0.6], [0.2, 0.35, 230, [150, 190, 255], 0.5]] },
};
const se_env = () => sp_img.env;
const se_ready = th => !!(window.PX_ONLY || se_env() && SE_IMG['bg-' + th.key]);

/** A fraction of a piece stretched into a rectangle (u/v 0..1 of the piece). flip mirrors it. */
function se_crop(name, u0, v0, u1, v1, x, y, w, h, flip) {
  const [px, py, pw, ph] = SP_DATA.env.p[name];
  G.save(); if (flip) { G.translate(2 * x + w, 0); G.scale(-1, 1); }
  G.imageSmoothingQuality = 'high'; G.drawImage(sp_atlas('env'), px + u0 * pw, py + v0 * ph, (u1 - u0) * pw, (v1 - v0) * ph, x, y, w, h); G.restore();
}

// ---------------------------------------------------------------- fire: [base y, height of the tallest flame] per row of the sheet, 8 frames each
const SE_FIRE = { torch: [171, 158], wide: [353, 166], candle: [497, 82], lava: [722, 169], embers: [903, 165] };
/** One frame of painted fire: base centre (x, y), h = height of the tallest frame. */
function se_fire(kind, x, y, h, time, seed = 0, sx = 1) {
  const [by, fh] = SE_FIRE[kind], k = h / fh, i = _artMod(Math.floor(time * 11 + seed * 3.7), 8), cw = 209;
  G.drawImage(SE_IMG.fire, i * cw + 1, by - fh, cw - 2, fh + 3, x - cw / 2 * k * sx, y - h, (cw - 2) * k * sx, (fh + 3) * k);
}
const se_prevFlame = _flame;
_flame = function (base, w, h, time, seed = 0, scale = 1) {
  if (!SE_IMG.fire) return se_prevFlame(base, w, h, time, seed, scale);
  const H1 = h * scale * 1.3;
  se_fire(h * scale < 16 ? 'candle' : w > h * 0.8 ? 'wide' : 'torch', base[0], base[1] + 1, H1, time, seed);
};
const se_prevTorch = drawTorch;
drawTorch = function (x, y, time) {
  if (!se_env() || !SE_IMG.fire) return se_prevTorch(x, y, time);
  const seed = _artMod(x * 7 + y * 3, 97), fl = 0.9 + 0.1 * Math.sin(time * 11 + seed);
  glowAdd(x, y - 12, 95 * fl, [74, 36, 12], 0.9);
  sp_with(SE_THEME[_artTheme.key].prop, () => sp_part('env', 'torch', x, y, 0));
  se_fire('torch', x, y + 4, 36, time, seed); glowAdd(x, y - 10, 34 * fl, [110, 54, 18], 0.8);
};

// ---------------------------------------------------------------- background
/** Painted wall (slow parallax) and pillars, banners, lanterns and chains nearer the camera. False = not loaded. */
function se_background(th, cam, time) {
  const T = SE_THEME[th.key], im = SE_IMG['bg-' + th.key]; if (!im || !se_env()) return false;
  const off = _artMod(cam * 0.3, SE_BG_W);
  for (let x = -off; x < W; x += SE_BG_W) {
    G.drawImage(im, x, 0, SE_BG_W + 0.5, SE_BG_H);
    for (const [u, v, r, c, a] of T.lights) { const lx = x + u * SE_BG_W; if (lx > -r && lx < W + r) _artBgLights.push([lx, v * SE_BG_H, r, c, a * (0.92 + 0.08 * Math.sin(time * 2.3 + u * 40))]); }
    if (th.key === 'kiln' && SE_IMG.fire) { // the painted lava falls move
      G.save(); G.globalAlpha = 0.4; G.globalCompositeOperation = 'lighter';
      se_fire('lava', x + 0.829 * SE_BG_W, 0.455 * SE_BG_H, 0.235 * SE_BG_H, time * 0.8, 0, 0.42); se_fire('lava', x + 0.826 * SE_BG_W, 0.75 * SE_BG_H, 0.29 * SE_BG_H, time * 0.8, 1, 0.42);
      G.restore();
    }
  }
  if (_artDeep) rect([0, 0, 0], 0, 0, W, H, 0, 0, 34 * _artDeep);
  const sp = 620, f = cam * 0.7, o = _artMod(f, sp), b0 = Math.floor(f / sp);
  for (let k = -1; k < Math.floor(W / sp) + 2; k++) {
    const i = b0 + k, x = k * sp - o + 180 + hh(i * 7) * 120;
    if (hh(i * 13 + 5) < 0.38) sp_with(T.near, () => sp_part('env', 'pillar', x, FLOOR_Y + 6, 0));
    const q = hh(i * 31 + 9), hx = x + 250 + 60 * hh(i * 3);
    sp_with(T.prop, () => {
      if (q < 0.3) sp_part('env', 'banner', hx, 46, Math.sin(time * 0.8 + i) * 0.015);
      else if (q < 0.6) {
        const a = Math.sin(time * 0.9 + i * 2) * 0.04; sp_part('env', 'chain', hx, -90, a); sp_part('env', 'lantern', hx - Math.sin(a) * 155, 60, a);
        glowAdd(hx - Math.sin(a) * 235, 138, 70, [86, 46, 18], 0.8 + 0.1 * Math.sin(time * 9 + i)); _artBgLights.push([hx, 138, 130, _artTheme.warm, 0.5]);
      } else if (q < 0.75) for (const d of [0, 34]) sp_part('env', 'chain', hx + d, -60 - d, Math.sin(time * 0.7 + i + d) * 0.02);
    });
  }
  return true;
}

// ---------------------------------------------------------------- stone
/** Painted brick floor or ledge; called by drawSolid (art.js), cached by perf.js. */
function se_solid(r, isFloor, clip, th, c) {
  if (!se_env()) return false;
  const edge = lerpCol(c.top, [255, 255, 255], 0.18);
  sp_with(SE_THEME[th.key].stone, () => {
    if (isFloor) {
      const S = 88; G.save(); G.beginPath(); G.rect(clip.x, clip.y, clip.w, clip.h); G.clip();
      for (let y = r.y + 8; y < clip.bottom; y += S) for (let x = r.x + S * Math.floor((clip.x - r.x) / S); x < clip.right; x += S) se_crop('brick', 0, 0, 1, 1, x, y, S + 0.5, S + 0.5);
      // the ledge's top slabs run along the edge
      const cw = 128; for (let i = Math.floor((clip.x - r.x) / cw); r.x + i * cw < clip.right; i++) se_crop('ledge', 0.12, 0.03, 0.88, 0.3, r.x + i * cw, r.y, cw + 0.5, 14, i & 1);
      G.restore();
      const gr = G.createLinearGradient(0, r.y + 12, 0, r.y + 72); gr.addColorStop(0, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.55)');
      G.fillStyle = gr; G.fillRect(clip.x, r.y + 13, clip.w, Math.max(0, clip.bottom - r.y - 13));
    } else {
      const end = Math.min(22, r.w / 2), mid = r.w - 2 * end + 4, n = Math.max(1, Math.round(mid / 56)), y = r.y - 1, h = 32;
      se_crop('ledge', 0, 0, 0.22, 1, r.x - 4, y, end + 2.5, h); se_crop('ledge', 0.78, 0, 1, 1, r.right + 2 - end, y, end + 2, h);
      for (let i = 0; i < n; i++) se_crop('ledge', 0.22, 0, 0.78, 1, r.x - 2 + end + i * mid / n, y, mid / n + 0.5, h, i & 1);
    }
  });
  rect(edge, isFloor ? clip.x : r.x, r.y, isFloor ? clip.w : r.w, 1.5, 0, 0, 170);
  return true;
}

/** Painted spikes across a pit, tips up, standing on y. The hazard stripe and glow stay with the caller (rooms.js). */
function se_spikes(x, y, w) {
  if (!se_env()) return false;
  const n = Math.max(1, Math.round(w / 62)); for (let i = 0; i < n; i++) se_crop('spikes', 0.04, 0, 0.96, 0.9, x + i * w / n, y - 25, w / n + 0.5, 27, i & 1);
  return true;
}

// ---------------------------------------------------------------- doors
const SE_OPENING = [[0.227, 0.932], [0.227, 0.412], [0.264, 0.311], [0.346, 0.209], [0.514, 0.131], [0.65, 0.209], [0.74, 0.311], [0.782, 0.412], [0.782, 0.932]]; // the arch's opening, as fractions of the piece
const se_prevDoor = drawDoor;
drawDoor = function (r, isOpen, descend, time) {
  if (!se_env()) return se_prevDoor(r, isOpen, descend, time);
  const w = (r.w - 8) / 0.53, x = r.centerx - w / 2 - 0.5, y = r.y - 16, h = r.bottom - y + 2;
  if (isOpen) { // the light or the stairs, seen only through the painted arch
    G.save(); G.beginPath(); SE_OPENING.forEach(([u, v], i) => G[i ? 'lineTo' : 'moveTo'](x + u * w, y + v * h)); G.clip();
    se_prevDoor(r, isOpen, descend, time); G.restore();
  }
  sp_with(SE_THEME[_artTheme.key].prop, () => se_crop(isOpen ? 'arch' : 'door', 0, 0, 1, 1, x, y, w, h));
  if (isOpen) return;
  const p = 0.5 + 0.5 * Math.sin(time * 4), ly = y + h * 0.665;
  circle(lerpCol([120, 30, 30], PAL.EYE_RED, p), r.centerx + 3, ly, 2.6); glowAdd(r.centerx + 3, ly, 18, [110, 24, 24], p);
};

// ---------------------------------------------------------------- props standing at the back of the room
const SE_WICKS = [[1232, 306], [1512, 427], [1023, 548], [1407, 529], [867, 771], [1668, 669], [1122, 714], [1834, 835], [1533, 819], [977, 980], [1283, 878], [1407, 1018], [1729, 970]].map(([x, y]) => [(x - 1343) / 38, (y - 1270) / 38]);
/** Braziers, candles, tombs, statues and bones, placed once per room from its shape (never over a pit, the door or something usable). */
function se_decor(room, cam, time) {
  if (!se_env() || !SE_IMG.fire || !SE_THEME[_artTheme.key] || room.kind === 'hub') return; // the hub has its own furniture
  if (!room.se_items) {
    const L = room.se_items = [], seed = room.door.x + (room.torches[0] ? room.torches[0][0] : 0) * 3, right = room.width || room.door.right, busy = [room.door, ...(room.doors || []).map(d => d.rect), room.bonfire, room.pedestal, room.cacheRect, ...(room.props || []).map(p => p.rect)].filter(Boolean);
    for (let x = 130, i = 0; x < right - 80; x += 190, i++) {
      const X = x + hh(seed + i * 11) * 90, q = hh(seed + i * 29 + 3);
      if (q > 0.72 || (room.rm_gaps || []).some(g => X > g.x - 70 && X < g.right + 70) || busy.some(b => X > b.x - 85 && X < b.right + 85)) continue;
      L.push([q < 0.2 ? 'brazier' : q < 0.36 ? 'candles' : q < 0.5 ? 'skulls' : q < 0.62 || (room.platforms || []).some(p => X > p.x - 50 && X < p.right + 50) ? 'tomb' : 'statue', X, i]);
    }
  }
  const T = SE_THEME[_artTheme.key], y = room.floor_y || FLOOR_Y;
  for (const [n, X, i] of room.se_items) {
    const x = X - cam; if (x < -120 || x > W + 120) continue;
    sp_with(T.prop, () => sp_part('env', n, x, y + 1, 0));
    if (n === 'brazier') { se_fire('wide', x, y - 49, 40, time, i, 0.95); glowAdd(x, y - 62, 80, [90, 42, 14], 0.85 + 0.1 * Math.sin(time * 10 + i)); artLight(x, y - 60, 230, _artTheme.warm, 0.8); }
    else if (n === 'candles') { SE_WICKS.forEach(([dx, dy], j) => se_fire('candle', x + dx, y + dy + 2, 8, time, j)); glowAdd(x, y - 22, 46, [80, 42, 16], 0.8); artLight(x, y - 22, 130, _artTheme.warm, 0.6); }
  }
}
