// PROTOTYPE - NOT FOR PRODUCTION
// Question: can the crypt itself be a character? "What the crypt burns, it keeps."
// Its face is every door (teeth for a gate), a candle remembers each enemy a room has burned and is swallowed when the
// mouth opens, the pillars' stone faces watch you fight, and your cloak smoulders as your life runs out. Drawing only.
// Sheets: assets/px/crypt*.png (design/v11/crypt_build.py).
Object.assign(CONFIG, {
  pc_door_wait: { value: 0.55, min: 0, max: 2, step: 0.05 },      // s the candles' embers fly before the teeth part
  pc_door_time: { value: 0.45, min: 0.1, max: 2, step: 0.05 },    // s the teeth take to part
  pc_memory_max: { value: 24, min: 0, max: 60, step: 1 },         // memory candles kept per room
  pc_smoulder: { value: 0.6, min: 0, max: 1, step: 0.05 },        // share of life under which the cloak smoulders
});
const PC_A = {"face":[0,0,62,108],"up":[64,0,26,27],"lo":[92,0,26,27],"throat":[120,0,26,46],"steps":[148,0,26,46],"memory":[176,0,10,13],"open":[18,62,26,46],"candles":[[11,21],[20,13],[30,9],[40,12],[50,19]],"eyes":[[18,47],[43,47]]};
const PC_FILE = { ossuary: 'crypt.png', kiln: 'crypt-kiln.png', choir: 'crypt-choir.png' }, PC_K = 2;
for (const k in PC_FILE) px_load(PC_FILE[k]);
const pc_im = () => PX_IMG[PC_FILE[_artTheme.key] || PC_FILE.ossuary];
/** Piece `name` with its top left at (x, y), screen px; `cut` = [first row, rows] of it. */
function pc_s(name, x, y, k = PC_K, cut) {
  const [sx, sy, w, h] = PC_A[name], o = cut ? cut[0] : 0, n = cut ? cut[1] : h; if (n <= 0) return;
  G.drawImage(pc_im(), sx, sy + o, w, n, x, y, w * k, n * k);
}
const pc_cell = (c, x, y, w, h, a = 255) => { G.fillStyle = css(c, a); G.fillRect(x, y, w, h); };
/** Middle of the open mouth of the door at screen rect r. */
const pc_mouth = r => [r.centerx, r.bottom - 44];

const pc_prevDoor = drawDoor;
drawDoor = function (r, isOpen, descend, time) {
  if (!pc_im() || !pr_ok()) return pc_prevDoor(r, isOpen, descend, time);
  const room = run && run.room, x = r.centerx, y = r.bottom + 2; if (!room) return;
  const st = dg_door || room, main = !dg_door || dg_door.rect === room.door; // each door's teeth keep their own time; the room's candles go with its main door
  if (main && typeof ra_drawWicks === 'function') ra_drawWicks(room, run.cam, time);
  if (pr_off(x, 90)) { if (main) pc_memory(room, run.cam, time); return; }
  if (st.pc_open === undefined || (st.pc_open === 1 && !isOpen)) { st.pc_open = isOpen ? 1 : 0; st.pc_wait = 0; st.pc_time = time; }
  const dt = clamp(time - st.pc_time, 0, 0.1), wait = room.pc_mem && room.pc_mem.length ? tune.pc_door_wait : 0.1; st.pc_time = time;
  if (isOpen) { st.pc_wait = (st.pc_wait || 0) + dt; if (st.pc_wait > wait) st.pc_open = Math.min(1, st.pc_open + dt / tune.pc_door_time); }
  const k = easeInOut(st.pc_open), [fw, fh] = PC_A.face.slice(2), X = Math.round(x - fw), Y = Math.round(y - fh * PC_K), [ox, oy, ow, oh] = PC_A.open, mx = X + ox * PC_K, my = Y + oy * PC_K;
  G.save(); G.imageSmoothingEnabled = false;
  pc_s(descend ? 'steps' : 'throat', mx, my);
  G.save(); G.beginPath(); G.rect(mx, my, ow * PC_K, oh * PC_K); G.clip();
  const shake = st.pc_open > 0 && st.pc_open < 1 ? (Math.floor(time * 30) % 2) * 2 : 0, th = PC_A.up[3], slide = Math.round(k * (th - 4)); // the tips stay in sight, open or shut
  pc_s('up', mx + shake, my, PC_K, [slide, th - slide]);
  pc_s('lo', mx - shake, my + (oh - th + slide) * PC_K, PC_K, [0, th - slide]);
  G.restore();
  pc_s('face', X, Y);
  // its eyes: red and on you while anything lives, half shut and amber once it has fed
  const p = run.player, px = p.rect.centerx - run.cam, py = p.rect.centery, c = isOpen ? [214, 128, 52] : [255, 74, 42], beat = 0.5 + 0.5 * Math.sin(time * (isOpen ? 1.5 : 4));
  if (_artMod(time, 4.7) > 0.12) for (const [ex, ey] of PC_A.eyes) {
    const cx = X + ex * PC_K, cy = Y + ey * PC_K, d = Math.hypot(px - cx, py - cy) || 1, gx = Math.round((px - cx) / d * 3.4) * PC_K, gy = Math.round((py - cy) / d * 2) * PC_K, h = isOpen ? 1 : 2;
    pc_cell(scaleCol(c, 0.55), cx + gx - 6, cy + gy - h * 2, 12, h * 4); pc_cell(c, cx + gx - 4, cy + gy - h * 2 - (isOpen ? 0 : 2), 8, h * 4 + (isOpen ? 0 : 4)); pc_cell([255, 236, 170], cx + gx - 2, cy + gy - h, 4, h * 2);
    glowAdd(cx + gx, cy + gy, isOpen ? 16 : 26, scaleCol(c, 0.5), 0.5 + 0.4 * beat);
  }
  G.restore();
  // the crown of candles takes light when it opens
  PC_A.candles.forEach(([cx, cy], i) => { if (st.pc_open * 5 > i + 0.5 || (!isOpen && i === 2)) { const X1 = X + (cx + 0.5) * PC_K, Y1 = Y + (cy + 1) * PC_K; pr_fire('candlefire', X1, Y1, time, i * 3, { k: 2 }); glowAdd(X1, Y1 - 6, 20, [120, 60, 20], 0.7); } });
  if (k > 0) glowAdd(x, y - 44, 70 * k + 3 * Math.sin(time * 3), descend ? [52, 38, 96] : [104, 54, 24], 0.8 * k);
  for (const s of room.platforms || []) { const q = s.move(-Math.trunc(run.cam), 0); if (q.right > X && q.x < X + fw * PC_K && q.bottom > Y) drawSolid(q, false); } // a ledge in front of the face stays in front
  if (main) pc_memory(room, run.cam, time);
};

// ---------------------------------------------------------------- the room remembers
on('enemyKilled', (g, en) => {
  const r = g.room; if (!r || !en.rect || en.boss_name) return;
  const L = r.pc_mem || (r.pc_mem = []); if (L.length >= tune.pc_memory_max) return;
  let x = en.rect.centerx; const last = r.width - 130; if ((r.rm_gaps || []).some(q => x > q.x - 10 && x < q.right + 10)) return;
  for (let i = 0; i < 6 && L.some(m => Math.abs(m.x - x) < 18); i++) x += i & 1 ? -(i + 1) * 18 : (i + 1) * 18; // side by side, not on each other
  x = clamp(x, 40, last); L.push({ x, y: groundBelow(x, en.rect.bottom - 8, r.solids, r.floor_y), at: g.time });
});
/** The candles stand on the front edge of the stones, so they are drawn with the door: after the floor, before the figures. */
function pc_memory(room, cam, time) {
  const L = room.pc_mem; if (!L || !L.length || !pc_im()) return;
  if (room.cleared && room.pc_clearAt === undefined) room.pc_clearAt = time;
  const [mx, my] = pc_mouth(room.door.move(-cam, 0)), k = 1.5, [, , w, h] = PC_A.memory;
  G.save(); G.imageSmoothingEnabled = false;
  L.forEach((m, i) => {
    const x = Math.round(m.x - cam), up = clamp01((time - m.at) / 0.4), n = Math.max(1, Math.round(h * up)); if (up <= 0) return;
    if (!pr_off(x, 40)) pc_s('memory', x - w * k / 2, m.y + 1 - n * k, k, [0, n]);
    const top = m.y + 1 - h * k; let fx = x, fy = top + 3, lit = up >= 1;
    if (room.pc_clearAt !== undefined) {                     // the crypt breathes in: every flame leaves its candle for the mouth
      const u = (time - room.pc_clearAt - i * 0.02) / (tune.pc_door_wait + 0.15), q = clamp01(u); lit = u < 1;
      fx = lerp(x, mx, q * q); fy = lerp(fy, my, q * q) - Math.sin(q * Math.PI) * 46;
      if (u >= 1 && u < 4 && !pr_off(x, 40)) for (let j = 0; j < 3; j++) { const s = _artMod(time * 0.6 + j / 3, 1); pr_dot([112, 100, 122], x + Math.sin(time * 2 + j * 2) * 3, top - s * 22, 1, 150 * (1 - s)); }
    }
    if (lit && !pr_off(fx, 40)) { pr_fire('candlefire', fx, fy, time, i * 2.3); glowAdd(fx, fy - 4, 16, [120, 56, 18], 0.7); artLight(fx, fy - 4, 60, _artTheme.warm, 0.35); }
  });
  G.restore();
};

// ---------------------------------------------------------------- the pillars watch
const PC_SOCK = [[60, 83], [67, 82], [47, 79], [81, 80]]; // eye sockets in room-column.png
/** Lights the eyes of the stone faces of a pillar drawn at (x, y) in k px cells. Called by se_background (px.js). */
function px_watch(x, y, k, seed, time) {
  const g = typeof run !== 'undefined' && run; if (!g || !g.player || !g.enemies || !(g.enemies.some(e => e.alive) || g.player.hp < g.player.maxHp * 0.3)) return;
  const px = g.player.rect.centerx - g.cam, py = g.player.rect.centery, boss = g.enemies.some(e => e.boss_name);
  PC_SOCK.forEach(([sx, sy], i) => {
    if (i > 1 && !boss || _artMod(time + seed * 1.7 + (i >> 1) * 0.9, 5.3) < 0.13) return;   // side faces wake only for a boss
    const cx = x + sx * k, cy = y + sy * k, d = Math.hypot(px - cx, py - cy) || 1;
    pc_cell([236, 96, 36], cx + Math.round((px - cx) / d) * k, cy + Math.round((py - cy) / d * 0.7) * k, k, k); glowAdd(cx, cy, 9, [150, 50, 16], 0.8);
  });
}

// ---------------------------------------------------------------- the cloak smoulders
on('drawFront', (g, cam) => {
  const p = g.player; if (!p || p.dead || p.action === 'dodge' || !pr_ok()) return;
  const q = 1 - p.hp / (p.maxHp * tune.pc_smoulder); if (q <= 0) return;
  const n = 3 + Math.round(q * 7), t = g.time, x = p.rect.centerx - cam, y = p.rect.bottom, f = p.facing >= 0 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    const on = hh(i * 7 + Math.floor(t * 9)), bx = x - f * (7 + hh(i * 3) * 13), by = y - 3 - hh(i * 5) * (6 + 16 * q);
    if (on > 0.35) pr_dot(on > 0.75 ? [255, 214, 120] : [240, 96, 36], bx, by);                   // the hem glows
    const u = _artMod(t * (0.8 + 0.4 * hh(i)) + hh(i * 11), 1); pr_dot(u < 0.5 ? [246, 140, 56] : [140, 40, 34], bx - f * u * 12, by - u * 30, 1, 230 * (1 - u)); // and sheds sparks
  }
});
