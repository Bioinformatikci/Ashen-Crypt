// PROTOTYPE - NOT FOR PRODUCTION
// Question: does a floor feel like a dungeon when its rooms form a small web with doors on every side, and you may always go back?
// generateFloor (game.js) still picks which rooms a floor has. This file decides how they hang together:
//   - a main road to the boss, one loop (two ways round to the same room) and one or two dead ends;
//   - every room has a place on a grid, so directions hold: leave by a door up on a ledge and you climb out of a hatch in the next room.
// room.doors = [{ side: 'L'|'R'|'U'|'D', to: room index (null: down to the next floor), rect, ledge, path, armed, open }]
//   L / R stand at the ends of the room, U stands on a high ledge, D is a hatch in the floor.
// room.door is the door toward the boss (or the only one), for code that wants a single door.
// Rules: the door you came by is always open (F, even in a fight or before you have stepped away from it). The others open when the room is clear. A boss locks everything.
// Check over many floors: design/v102/floor_sweep.js.
Object.assign(CONFIG, {
  dg_rows: { value: 3, min: 1, max: 5, step: 1 },               // rows a floor may spread over (the map on the HUD has to fit)
  dg_cols: { value: 7, min: 4, max: 10, step: 1 },              // columns a floor may spread over
  dg_two_dead: { value: 0.6, min: 0, max: 1, step: 0.05 },      // chance of a second dead end when the floor has rooms to spare
  dg_entry_clear: { value: 340, min: 100, max: 600, step: 10 }, // px around the arriving hero kept free of waiting foes
  dg_grace: { value: 0.7, min: 0, max: 2, step: 0.1 },          // s untouchable after stepping into a room
});
const DG_STEP = { R: [1, 0], L: [-1, 0], U: [0, -1], D: [0, 1] }, DG_BACK = { R: 'L', L: 'R', U: 'D', D: 'U' };
/** Sides a kind of room can have a door on. A kind not listed here takes L, R and a hatch. */
const DG_SIDES = { hub: 'R', boss: 'L', hall: 'LR', combat: 'LRUD', landing: 'LRUD', treasure: 'LRUD', rest: 'LRUD', elite: 'LRUD', trial: 'LRUD' };
/** How gladly a kind of room lies at a dead end: something should wait there. */
const DG_DEAD = { treasure: 6, altar: 3, hall: 3, shrine: 2, peddler: 2, elite: 2, trial: 2, combat: 1 };
const DG_MAX_LEDGE = 215, DG_MIN_LEDGE = 150, DG_JUMP = 118, DG_SPAN = 104; // px: a door's ledge, and what every skull can jump

// ---------------------------------------------------------------- the web
/** Places the rooms on a grid and joins them. Returns { pos: [[x, y]], edges: [[from, to, side, onMainRoad]] }. */
function dg_layout(kinds, depth) {
  for (let i = 0; i < 200; i++) { const l = dg_try(kinds, depth); if (l) return l; }
  return { straight: true, pos: kinds.map((_, i) => [i, 0]), edges: kinds.slice(1).map((_, i) => [i, i + 1, 'R', true]) };
}
function dg_try(kinds, depth) {
  const n = kinds.length, rest = n - 2, boss = n - 1, pos = [], edges = [], used = kinds.map(() => '');
  const mid = []; for (let i = 1; i < rest; i++) mid.push(i);
  const first = depth === 1 ? 2 : 1, pool = mid.filter(i => i > first && i < rest - 1); // a floor opens plainly, and the last fight stays on the road
  const take = weight => { if (!pool.length) return null; const i = rngWeighted(pool, pool.map(weight)); pool.splice(pool.indexOf(i), 1); mid.splice(mid.indexOf(i), 1); return i; };
  const dead = [take(i => DG_DEAD[kinds[i]] || 1)]; if (mid.length >= 5 && rng() < tune.dg_two_dead) dead.push(take(i => DG_DEAD[kinds[i]] || 1));
  const round = mid.length >= 3 ? take(i => 1) : null, road = [0, ...mid, rest, boss];
  const fits = (i, x, y) => {
    if (pos.some(p => p && p[0] === x && p[1] === y)) return false;
    const all = [...pos.filter(Boolean), [x, y]], xs = all.map(p => p[0]), ys = all.map(p => p[1]);
    return Math.max(...xs) - Math.min(...xs) < tune.dg_cols && Math.max(...ys) - Math.min(...ys) < tune.dg_rows;
  };
  const may = (i, side) => (DG_SIDES[kinds[i]] || 'LRD').includes(side) && !used[i].includes(side) && !(i === rest && side === 'R'); // the bonfire's right side is the boss's
  const join = (a, b, side, main) => {
    if (!may(a, side) || !may(b, DG_BACK[side])) return false;
    used[a] += side; used[b] += DG_BACK[side]; edges.push([a, b, side, main]); return true;
  };
  /** Puts room b beside room a, on that side, and joins them. */
  const grow = (a, b, side, main) => { const [x, y] = pos[a], [dx, dy] = DG_STEP[side]; if (!fits(b, x + dx, y + dy) || !join(a, b, side, main)) return false; pos[b] = [x + dx, y + dy]; return true; };
  const sides = () => { const l = ['R', 'L', 'U', 'D'], w = [4, 2, 2.5, 2.5], out = []; while (l.length) { const s = rngWeighted(l, w), k = l.indexOf(s); out.push(s); l.splice(k, 1); w.splice(k, 1); } return out; };
  /** The first way that works; whatever a failed way built is taken back. */
  const firstWay = (ways, go) => ways.some(way => {
    const p = pos.slice(), e = edges.length, u = used.slice(); if (go(way)) return true;
    pos.length = 0; pos.push(...p); edges.length = e; u.forEach((v, i) => { used[i] = v; }); return false;
  });
  const loopAt = round === null ? -1 : rngInt(kinds[0] === 'hub' ? 2 : 1, road.length - 3); // the road room that the loop goes around
  pos[0] = [0, 0];
  for (let k = 1; k < road.length - 1; k++) {
    const a = road[k - 1], b = road[k];
    if (k === loopAt) {                                         // a small square: two ways from the room before to the room after
      const c = road[++k], s0 = sides(), ways = s0.flatMap(s => (s === 'L' || s === 'R' ? ['U', 'D'] : ['R', 'L']).map(t => [s, t]));
      if (!firstWay(ways, ([s, t]) => grow(a, b, s, true) && grow(b, c, t, true) && grow(a, round, t, false) && join(round, c, s, false))) return null;
    } else if (!firstWay(k === 1 && kinds[0] === 'hub' ? ['R'] : sides(), s => grow(a, b, s, true))) return null;
  }
  const [rx, ry] = pos[rest]; if (!fits(boss, rx + 1, ry)) return null;
  pos[boss] = [rx + 1, ry]; edges.push([rest, boss, 'R', true]);
  for (const d of dead) if (d !== null) {
    const from = [...mid, ...(round === null ? [] : [round])], ways = []; while (from.length) { const f = from.splice(rngInt(0, from.length - 1), 1)[0]; for (const s of sides()) ways.push([f, s]); }
    if (!firstWay(ways, ([f, s]) => grow(f, d, s, false))) return null;
  }
  return { pos, edges, dead, round };
}

// ---------------------------------------------------------------- the doors
/** Ledges (and the floor, null) a hero can climb to: Map(ledge -> the ledges on the way up, itself last). */
function dg_climb(room) {
  const walls = (room.rx && room.rx.walls) || [], ways = new Map([[null, []]]), queue = [null];
  while (queue.length) {
    const a = queue.shift(), top = a ? a.y : FLOOR_Y;
    for (const b of room.platforms) {
      if (ways.has(b) || top - b.y > DG_JUMP || top - b.y < -40) continue;
      if (a) { const gap = Math.max(b.x - a.right, a.x - b.right), l = Math.min(a.centerx, b.centerx), r = Math.max(a.centerx, b.centerx); if (gap > DG_SPAN || walls.some(w => w.right > l && w.x < r)) continue; }
      ways.set(b, [...ways.get(a), b]); queue.push(b);
    }
  }
  return ways;
}
/** Things a door must not cover, as rects. */
const dg_busy = room => [...room.props.map(p => p.rect), room.bonfire, room.pedestal, room.cacheRect, ...(room.doors || []).map(d => d.rect)].filter(Boolean);
const dg_over = (list, x0, x1, y0, y1) => list.some(b => b.right > x0 && b.x < x1 && b.bottom > y0 && b.y < y1);
function dg_addLedge(room, x, h, w) { const p = new R(Math.round(x), FLOOR_Y - h, w, 18); room.platforms.push(p); room.solids.push(p);
  for (const s of room.spawns) if (s[2] < FLOOR_Y - 1 && s[1] + 50 > p.x && s[1] - 24 < p.right && s[2] > p.y - 20 && s[2] < p.y + 80) s[2] = p.y - 30; // a flyer waits above the new ledge, not in it
  return p;
}
/** A ledge for a door: hard doors lie the furthest climb from the floor, others the nearest. Built when the room has none. */
function dg_ledge(room, hard) {
  const fits = p => { const h = FLOOR_Y - p.y; return h >= DG_MIN_LEDGE && h <= DG_MAX_LEDGE && p.centerx > 190 && p.centerx < room.width - 190 && !dg_over(dg_busy(room), p.centerx - 62, p.centerx + 62, p.y - 120, p.y + 4); };
  const find = () => [...dg_climb(room)].filter(([p]) => p && fits(p)).sort((a, b) => (a[1].length - b[1].length || b[0].y - a[0].y) * (hard ? -1 : 1))[0];
  let got = find(); if (got) return got;
  const walls = (room.rx && room.rx.walls) || [], open = (x, h, w) => x > 130 && x + w < room.width - 130 && !dg_over(room.platforms, x - 24, x + w + 24, FLOOR_Y - h - 60, FLOOR_Y - h + 60) && !dg_over(walls, x - 50, x + w + 50, 0, FLOOR_Y) && !dg_over(dg_busy(room), x, x + w, FLOOR_Y - h - 120, FLOOR_Y - h);
  for (const p of room.platforms.slice()) {                     // one step above a ledge that is there
    const h = FLOOR_Y - p.y + 92; if (h < DG_MIN_LEDGE || h > DG_MAX_LEDGE) continue;
    const x = [p.right + 34, p.x - 34 - 144].find(q => open(q, h, 144)); if (x === undefined) continue;
    dg_addLedge(room, x, h, 144); got = find(); if (got) return got;
  }
  const spots = []; for (let x = 150; x + 290 < room.width - 130; x += 30) for (const flip of [0, 1]) spots.push([x, flip]);
  for (const [x, flip] of spots) {                              // two steps of their own
    const lo = flip ? x : x + 170, hi = flip ? x + 144 : x; if (!open(lo, 100, 114) || !open(hi, 194, 144)) continue;
    dg_addLedge(room, lo, 100, 114); dg_addLedge(room, hi, 194, 144); got = find(); if (got) return got;
  }
  return null;
}
/** A free stretch of floor for a hatch, away from pits, doors and whatever stands in the room. */
function dg_hatchX(room, hard) {
  const busy = dg_busy(room), ok = x => !dg_over(busy, x - 74, x + 74, FLOOR_Y - 90, FLOOR_Y + 30) && !(room.rm_gaps || []).some(q => x + 90 > q.x && x - 90 < q.right);
  const all = []; for (let x = 190; x < room.width - 190; x += 20) if (ok(x)) all.push(x);
  if (!all.length) return null;
  const roofed = all.filter(x => room.platforms.some(p => x > p.x && x < p.right)); // a side road's hatch hides under a ledge
  return rngChoice(hard && roofed.length ? roofed : all);
}
function dg_addDoor(room, side, to, hard) {
  const F = FLOOR_Y, d = { side, to, hard, ledge: null, path: [], armed: false, open: false }; let ledge = null, x = 0;
  if (side === 'U') { ledge = dg_ledge(room, hard); if (!ledge) return null; [d.ledge, d.path] = ledge; x = d.ledge.centerx; }
  if (side === 'D') { x = dg_hatchX(room, hard); if (x === null) return null; }
  d.rect = side === 'L' ? new R(30, F - 110, 60, 110) : side === 'R' ? new R(room.width - 90, F - 110, 60, 110) : side === 'U' ? new R(x - 30, d.ledge.y - 110, 60, 110) : new R(x - 36, F - 40, 72, 40);
  room.doors.push(d); return d;
}
/** Joins a floor's rooms. Called by generateFloor once the rooms exist. */
function dg_connect(rooms, depth) {
  for (let i = 0; i < 60; i++) { const l = dg_layout(rooms.map(r => r.kind), depth); if (!l.straight && dg_hang(rooms, l)) return l; }
  const straight = { straight: true, pos: rooms.map((_, i) => [i, 0]), edges: rooms.slice(1).map((_, i) => [i, i + 1, 'R', true]) }; dg_hang(rooms, straight); return straight;
}
function dg_hang(rooms, l) {
  const undo = rooms.map(r => [r.platforms.slice(), r.solids.slice()]);
  rooms.forEach((r, i) => { r.doors = []; [r.gx, r.gy] = l.pos[i]; });
  const flat = e => (e === 'L' || e === 'R' ? 0 : 1);           // the ends of the rooms first: hatches and ledges keep clear of them
  const ok = l.edges.slice().sort((a, b) => flat(a[2]) - flat(b[2])).every(([a, b, side, main]) => dg_addDoor(rooms[a], side, b, !main) && dg_addDoor(rooms[b], DG_BACK[side], a, !main));
  if (!ok) { rooms.forEach((r, i) => { [r.platforms, r.solids] = undo[i]; }); return false; }
  for (const r of rooms) if (r.kind === 'hall' && !r.doors.some(d => d.side === 'L')) r.cacheRect.x = 200; // the reward lies past the pits, whichever end you come in by
  const boss = rooms[rooms.length - 1]; dg_addDoor(boss, 'R', null, false);
  rooms.forEach((r, i) => { r.door = i === rooms.length - 1 ? r.doors[r.doors.length - 1].rect : dg_way(rooms, i, rooms.length - 1).rect; });
  return true;
}
/** The door of room i that leads to room j by the fewest rooms, or null. */
function dg_way(rooms, i, j) {
  const from = new Map([[i, null]]), queue = [i];
  while (queue.length) { const a = queue.shift(); if (a === j) break; for (const d of rooms[a].doors) if (d.to !== null && !from.has(d.to)) { from.set(d.to, [a, d]); queue.push(d.to); } }
  let k = j, step = from.get(k); if (!step) return null;
  while (step[0] !== i) { k = step[0]; step = from.get(k); }
  return step[1];
}

// ---------------------------------------------------------------- walking through
const dg_bossLives = g => g.room.kind === 'boss' && !g.room.cleared;
const dg_isOpen = (g, d) => !dg_bossLives(g) && (g.room.cleared || d === g.room.cameBy);
function dg_go(g, d) {
  if (g.trans) return; g.sfx('door');
  g.transition(() => {
    if (d.to === null) { if (g.depth >= tune.final_depth) g.win(); else g.descend(); return; }
    const r = g.room; r.kept = r.cleared || r.kind === 'trial' ? null : g.enemies.filter(e => e.alive); // the room stays as you leave it
    const back = g.rooms.indexOf(r); g.enterRoom(d.to, g.rooms[d.to].doors.find(q => q.to === back && q.side === DG_BACK[d.side]));
  });
}
/** Doors you walk into. Called by Game.update every step. A door works only after the hero has stood clear of it. */
function dg_update(g) {
  const p = g.player, r = g.room;
  for (const d of r.doors) {
    const on = p.rect.colliderect(d.rect); if (!on) { d.armed = true; continue; }
    if (d.armed && d.side !== 'D' && r.cleared && !p.dead && (d.side !== 'U' || p.onGround) && !g.trans && !ask('doorBlocked', g)) { dg_go(g, d); return; }
  }
}
on('interactable', g => {
  const r = g.room, p = g.player; if (!r.doors || g.trans) return undefined;
  const d = r.doors.find(q => p.rect.colliderect(q.rect) && dg_isOpen(g, q) && (q.side === 'D' || !r.cleared || !q.armed)); if (!d || !p.onGround) return undefined;
  return ['door', d.side === 'D' ? 'F  Climb down' : 'F  Go back', { use: gg => dg_go(gg, d) }];
});
/** Where the hero stands after coming in by door d (undefined: a floor's start, or risen at the bonfire). Returns the middle x. */
function dg_arrive(g, d) {
  const r = g.room, p = g.player, F = r.floor_y - p.H; r.cameBy = d || null;
  let x = 70, y = F; if (!d) { if (r.bonfire) x = r.bonfire.x - 90; } else if (d.side === 'R') x = r.width - 70 - p.rect.w; else if (d.side !== 'L') { x = d.rect.centerx - p.rect.w / 2; if (d.ledge) y = d.ledge.y - p.H; }
  p.place(Math.round(x), y); if (r.rm_hall) r.rm_hall.safe = { x: p.rect.x, y, f: d && d.side === 'R' ? -1 : 1 };
  if (d) { p.facing = d.side === 'R' || (d.side !== 'L' && x > r.width / 2) ? -1 : 1; p.iframes = Math.max(p.iframes, tune.dg_grace); }
  for (const q of r.doors || []) q.armed = false;
  g.cam = clamp(p.rect.centerx - W / 2, 0, Math.max(0, r.width - W));
  return p.rect.centerx;
}
/** A room's foes for a hero who arrives at x: whoever would stand right there waits further in. */
function dg_spawns(g, x) {
  df_thin(g.room); const r = g.room, c = tune.dg_entry_clear, y = g.player.rect.bottom;
  return r.spawns.map(([k, sx, sy]) => {
    if (r.kind === 'boss' || Math.abs(sx + 14 - x) >= c || Math.abs(sy - y) > 170) return [k, sx, sy];
    const dir = x < r.width / 2 ? 1 : -1; let to = clamp(x + dir * (c + Math.abs(sx - x) * 0.6), 100, r.width - 160);
    for (const q of r.rm_gaps || []) if (to > q.x - 40 && to < q.right + 20) to = dir > 0 ? q.right + 40 : q.x - 70;
    for (const w of (r.rx && r.rx.walls) || []) if (to > w.x - 50 && to < w.right + 50) to = dir > 0 ? w.right + 60 : w.x - 60;
    return [k, Math.round(to), sy < FLOOR_Y - 1 && r.platforms.some(p => p.y === sy) ? FLOOR_Y : sy];
  });
}

// ---------------------------------------------------------------- drawing
let dg_door = null;                                             // the door being drawn: its teeth keep their own time (px_crypt.js)
function dg_drawDoors(g, cam, t) {
  const r = g.room;
  for (const d of r.doors) {
    const s = d.rect.move(-cam, 0), open = dg_isOpen(g, d), down = d.to === null; if (s.x < -160 || s.x > W + 160) { if (d.rect !== r.door) continue; }
    dg_door = d;
    if (d.side === 'D') dg_drawHatch(s, open, t); else { drawDoor(s, open, down, t); }
    dg_door = null;
    if (!open) artLight(s.centerx, s.y + 62, 60, [255, 70, 70], 0.6); else artLight(s.centerx, s.y + (d.side === 'D' ? 20 : 55), down ? 190 : 160, down ? [170, 140, 255] : [255, 222, 170], d.side === 'D' ? 0.6 : 0.85);
  }
}
/** A square hole in the stones with a ladder standing in it; iron bars lie across while it is shut. */
function dg_drawHatch(s, open, t) {
  const x = Math.round(s.centerx), y = s.bottom, k = 1.5, cell = (c, a, b, w, h) => { G.fillStyle = css(c, 255); G.fillRect(x + a * k, y + b * k, w * k, h * k); };
  const edge = [38, 30, 50], stone = [92, 78, 108], hi = [136, 118, 150], dark = [9, 7, 14];
  cell(edge, -29, -4, 58, 20); cell(stone, -28, -3, 56, 18); cell(hi, -28, -3, 56, 2); for (const a of [-18, -4, 9, 21]) cell(edge, a, -3, 1, 4);
  cell(edge, -23, 0, 46, 13); cell(dark, -22, 1, 44, 12); cell([24, 18, 32], -22, 1, 44, 2);
  if (open) { cell([64, 34, 20], -16, 9, 32, 4); cell([104, 54, 24], -11, 11, 22, 2); glowAdd(x, y + 16, 46 + 3 * Math.sin(t * 3), [96, 48, 18], 0.8); }
  const wood = [116, 82, 58], woodD = [70, 48, 40];
  for (const a of [-9, 6]) { cell(edge, a - 1, -23, 5, 35); cell(wood, a, -22, 3, 34); cell(woodD, a + 2, -22, 1, 34); }
  for (const b of [-18, -11, -4, 3]) { cell(edge, -6, b - 1, 12, 4); cell(wood, -6, b, 12, 2); }
  if (!open) { for (let a = -20; a <= 18; a += 8) { cell([20, 16, 26], a - 1, -1, 4, 15); cell([98, 94, 110], a, -1, 2, 14); } cell([20, 16, 26], -23, 5, 46, 4); cell([122, 116, 132], -22, 6, 44, 2); const p = 0.5 + 0.5 * Math.sin(t * 4); glowAdd(x, y + 10, 26, [110, 24, 24], 0.4 + 0.5 * p); }
}
/** The floor's map: { cells: [{ i, room, x, y, cur, known, visited }], links: [[x1, y1, x2, y2]], bottom }, in screen px. Unseen rooms are left out. */
function dg_map(g) {
  if (df_mapClosed()) return { cells: [], links: [], bottom: 6 }; // Real Experience
  const rs = g.rooms, px = 24, py = 21, top = 16, gx = rs.map(r => r.gx || 0), gy = rs.map(r => r.gy || 0), x0 = Math.min(...gx), y0 = Math.min(...gy);
  const left = 480 - ((Math.max(...gx) - x0) * px + 16) / 2, seen = new Set(), links = [], cells = [], cx = r => left + (r.gx - x0) * px, cy = r => top + (r.gy - y0) * py;
  rs.forEach((r, i) => { if (!r.visited) return; seen.add(i); for (const d of r.doors || []) if (d.to !== null) { seen.add(d.to); links.push([cx(r) + 8, cy(r) + 8, cx(rs[d.to]) + 8, cy(rs[d.to]) + 8]); } });
  for (const i of seen) { const r = rs[i]; cells.push({ i, room: r, x: cx(r), y: cy(r), cur: i === g.roomIdx, visited: r.visited, known: r.visited || r.kind === 'boss' || r.kind === 'rest' }); }
  return { cells, links, bottom: top + (Math.max(...cells.map(c => c.room.gy)) - y0) * py + 16 };
}
