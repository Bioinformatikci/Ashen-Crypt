// PROTOTYPE - NOT FOR PRODUCTION
// Question: do rooms with side ways and secrets make a floor worth exploring without adding rooms?
// Ordinary combat rooms get high roads, curtain walls that split the upper half, and dead ends. About half of them hide ONE thing:
//   crack  - a cracked arch that breaks under two blows; a candle flame beside it bends in the draught
//   gate   - a barred niche on the floor; the dead candle that opens it stands on a high ledge
//   cellar - a loose slab in the floor (two blows, or two landings) with stairs under it; an eye in the wall keeps staring at it
//   loft   - a chain hanging over the highest ledge
//   face   - a stone face asleep in the wall; kneel before it and it opens its mouth
// The last three lead to a small side chamber. It is not in g.rooms, so the map and the room count do not know it: g.room is swapped
// for it and swapped back (rx_enter / rx_leave). The floor itself is never blocked, so a player who ignores all of it just walks on.
// Test view: ?rx=<secret> and ?rxl=<layout> force one in every combat room. Sweep: design/v101/room_sweep.js.
Object.assign(CONFIG, {
  rx_new: { value: 0.65, min: 0, max: 1, step: 0.05 },          // share of combat rooms with a layout from this file (the rest keep rooms.js ones)
  rx_chance: { value: 0.5, min: 0, max: 1, step: 0.05 },        // share of combat rooms that hide something
  rx_wide: { value: 1900, min: 1400, max: 3000, step: 50 },     // a combat room wider than this always hides something
  rx_souls_niche: { value: 0.2, min: 0, max: 1, step: 0.05 },   // souls in a niche, as a share of a treasure chest (tune.cache_souls x depth)
  rx_souls_deep: { value: 0.3, min: 0, max: 1, step: 0.05 },    // the same behind a gate or in a side chamber
  rx_flask: { value: 0.2, min: 0, max: 1, step: 0.01 },         // chance the find is one flask refill
  rx_charm: { value: 0.05, min: 0, max: 1, step: 0.01 },        // chance it is a bone charm
  rx_lore: { value: 0.12, min: 0, max: 1, step: 0.01 },         // chance a niche holds only a carved line
  rx_kneel: { value: 0.8, min: 0.2, max: 3, step: 0.1 },        // s of kneeling before the face wakes
  rx_wall_gap: { value: 176, min: 130, max: 260, step: 2 },     // px between the floor and the foot of a curtain wall
});

// ---------------------------------------------------------------- layouts
/** make(L, w, c): L.ledge(x, height, width, nest), L.wall(x), L.end(x, height) = a dead end worth hiding something in,
 *  L.arch(x, height) = room for a niche. c = middle. One jump is about 138 px: no step rises more than 104 or spans more than 100.
 *  Every ledge keeps 48 px clear of a wall: a hero who keeps walking, or a Gnawer running off its ledge, drops through and is never held there. */
const RX_LAYOUTS = {
  gallery: { w: [2100, 2500], k: 3, make(L, w, c) {              // a high road over most of the room, and a last ledge that leads nowhere
    const a = c - 520; L.ledge(a, 96, 130); L.ledge(a + 190, 196, 260, 1); L.ledge(a + 530, 196, 260, 1); L.ledge(a + 870, 288, 130);
    L.ledge(c + 620, 104, 150); L.arch(a + 660, 196); L.end(a + 935, 288);
  } },
  divide: { w: [1900, 2300], k: 3, make(L, w, c) {               // one curtain wall: two high dead ends, back to back
    L.wall(c - 64); L.ledge(c - 470, 100, 150); L.ledge(c - 270, 198, 158, 1); L.ledge(c + 150, 112, 210, 1); L.ledge(c + 112, 212, 116);
    L.arch(c - 185, 198); L.end(c + 170, 212);
  } },
  belfry: { w: [1700, 2100], k: 2, make(L, w, c) {               // straight up, back and forth
    L.ledge(c - 260, 96, 150); L.ledge(c - 60, 190, 170, 1); L.ledge(c - 270, 284, 150); L.ledge(c + 200, 104, 150);
    L.arch(c + 60, 190); L.end(c - 195, 284);
  } },
  bays: { w: [2300, 2800], k: 2, make(L, w, c) {                 // two curtain walls: a middle bay with a high shelf on either side
    L.wall(c - 430); L.wall(c + 302); L.ledge(c - 780, 108, 180, 1); L.ledge(c - 610, 200, 132);
    L.ledge(c - 80, 110, 220, 1); L.ledge(c - 254, 206, 112); L.ledge(c + 142, 206, 112); L.ledge(c + 560, 108, 200, 1);
    L.arch(c - 545, 200); L.arch(c - 198, 206); L.end(c + 198, 206);
  } },
  climb: { w: [2000, 2600], k: 2, make(L, w, c) {                // broad steps to a nest under the vault
    L.ledge(c - 480, 84, 260); L.ledge(c - 180, 164, 220, 1); L.ledge(c + 90, 244, 200); L.ledge(c + 350, 290, 120); L.ledge(c + 540, 108, 180, 1);
    L.arch(c - 70, 164); L.end(c + 410, 290);
  } },
  undercroft: { w: [1900, 2300], k: 2, make(L, w, c) {           // a broken floor above the floor
    L.ledge(c - 420, 118, 340, 1); L.ledge(c + 20, 118, 340); L.ledge(c + 150, 216, 140); L.arch(c - 320, 118); L.end(c + 220, 216);
  } },
};
let rx_next = null;                                             // the layout picked while the room's width was asked for
/** A solid this file draws itself: the room's own stone painter gets nothing to do. */
class rx_Block extends R { move() { return new R(-9999, 0, 0, 0); } }
const rx_near = (a, x, half) => x > a.x - half && x < a.right + half;

ROOM_KINDS.combat.width = () => {
  const keys = Object.keys(RX_LAYOUTS), want = rm_param('rxl');
  rx_next = RX_LAYOUTS[want] ? want : want !== 'old' && rng() < tune.rx_new ? rngWeighted(keys, keys.map(k => RX_LAYOUTS[k].k)) : null;
  return rx_next ? rngInt(...RX_LAYOUTS[rx_next].w) : rngInt(1600, 2200); // narrower than this the old `stairs` ledges close up on each other
};
ROOM_KINDS.combat.setup = room => {
  const name = rx_next; rx_next = null; if (!room.spawns.length) return;
  const L = room.rx = { walls: [], nests: [], arches: [], ends: [] };
  if (name) rx_layout(room, name, L);
  else { rm_combatLayout(room); const top = room.platforms.slice().sort((a, b) => a.y - b.y)[0]; if (top) (top.w >= 170 && FLOOR_Y - top.y < 170 ? L.arches : L.ends).push([top.centerx, FLOOR_Y - top.y]); }
  const want = rm_param('rx'); if (want !== 'none' && (want || room.width > tune.rx_wide || rng() < tune.rx_chance)) rx_hide(room, L, want);
  rx_torches(room, L);
};
function rx_layout(room, name, L) {
  const w = room.width; room.solids = room.solids.filter(s => !room.platforms.includes(s)); room.platforms = [];
  Object.assign(L, {
    ledge(x, h, pw, nest) { const p = new R(Math.round(x), FLOOR_Y - h, pw, 18); room.platforms.push(p); if (nest) L.nests.push(p); },
    wall(x) { L.walls.push(new rx_Block(Math.round(x), -40, 128, FLOOR_Y - tune.rx_wall_gap + 40)); },
    end(x, h) { L.ends.push([Math.round(x), h]); }, arch(x, h) { L.arches.push([Math.round(x), h]); },
  });
  RX_LAYOUTS[name].make(L, w, Math.round(w / 2)); room.rm_layout = name;
  room.solids.push(...room.platforms, ...L.walls); rx_place(room, L);
}
/** Puts the chosen enemies where they belong, by the placement column alone, and never into stone. */
function rx_place(room, L) {
  const w = room.width, placeOf = Object.fromEntries(TABLES.spawn_table.map(r => [r[0], r[3]])), out = [], ground = [];
  const perches = [...L.nests, ...room.platforms.filter(p => !L.nests.includes(p) && p.y > FLOOR_Y - 215)].filter(p => p.centerx > RM_ENTRY_CLEAR + 60 && p.w >= 120).sort((a, b) => L.nests.includes(b) - L.nests.includes(a) || a.y - b.y);
  const clear = x => { for (const s of L.walls) if (rx_near(s, x, 50)) x = x < s.centerx ? s.x - 52 : s.right + 52; return Math.round(x); };
  let n = 0, guard = null;
  for (const [k] of room.spawns) {
    const pl = placeOf[k];
    if (pl === 'platform' && n < perches.length) { const p = perches[n++]; out.push([k, p.centerx - 14, p.top]); if (guard === null) guard = p.centerx; }
    else if (pl === 'air') {
      let x = 0; for (let i = 0; i < 12; i++) { x = clear(rngInt(RM_ENTRY_CLEAR + 120, w - 240)); if (!room.platforms.some(p => rx_near(p, x + 13, 40) && p.y > FLOOR_Y - 215 && p.y < FLOOR_Y - 130)) break; }
      const under = room.platforms.find(p => rx_near(p, x + 13, 40) && p.y > FLOOR_Y - 215 && p.y < FLOOR_Y - 130); out.push([k, x, under ? under.y - 30 : FLOOR_Y - 160]);
    } else ground.push(k);
  }
  const g0 = RM_ENTRY_CLEAR + 100, g1 = w - 240;
  ground.forEach((k, i) => {
    let x = ground.length === 1 ? (g0 + g1) / 2 : g0 + (g1 - g0) * i / (ground.length - 1);
    x = i === 0 && guard !== null ? guard + rngInt(-50, 50) : x + rngInt(-60, 60); out.push([k, clear(clamp(x, g0, g1)), FLOOR_Y]);
  });
  room.spawns = out;
}
/** Torches are drawing only: they step aside for walls, ledges and faces, or stay away. */
function rx_torches(room, L) {
  const s = L.secret, bad = (x, y) => L.walls.some(q => rx_near(q, x, 34)) || room.platforms.some(p => rx_near(p, x, 26) && p.y > y - 46 && p.y < y + 64)
    || !!(s && Math.abs(s.x - x) < (s.kind === 'face' ? 170 : 70) && s.y - 190 < y + 60);
  room.torches = room.torches.filter(q => { for (const o of [0, 60, -60, 120, -120, 180, -180]) if (q[0] + o > 60 && q[0] + o < room.width - 210 && !bad(q[0] + o, q[1])) { q[0] += o; return true; } return false; });
}

// ---------------------------------------------------------------- what is hidden
const RX_LINES = [
  'We walled him in because he would not stop talking.', 'The wax is ours. The wick was a man.', 'Count the faces. Then count them again.',
  'It sleeps when it is fed. We are few now.', 'He dug down to get away from the fire.', 'The stone learned our faces, one by one.',
  'The masons hid here. The wall kept growing.', 'Nine came to pray. The floor closed.', 'Its mouth is warm. That is the worst of it.',
  'I carved this eye shut. It opened somewhere else.', 'If you found this, it let you.', 'We gave it names, so it would know whom to spare.',
];
let rx_lastLine = -1;
function rx_line() { let i = rngInt(0, RX_LINES.length - 1); if (i === rx_lastLine) i = (i + 1) % RX_LINES.length; rx_lastLine = i; return RX_LINES[i]; }
/** What lies there: { kind: souls | flask | charm | lore, souls, line, taken }. */
function rx_find(depth, share, lore) {
  const q = rng(), a = tune.rx_charm, b = a + tune.rx_flask, c = b + (lore ? tune.rx_lore : 0);
  return { kind: q < a ? 'charm' : q < b ? 'flask' : q < c ? 'lore' : 'souls', souls: Math.max(1, Math.round(tune.cache_souls * depth * share)), line: rx_line(), taken: false };
}
const RX_ASK = { souls: 'F  Open soul cache', flask: 'F  Fill one flask', charm: 'F  Take the bone charm' };
function rx_take(g, f, x, y) {
  if (f.taken || f.kind === 'lore') return;
  const p = g.player;
  if (f.kind === 'flask') {
    if (p.flasks >= p.maxFlasks) { g.toast('Your flasks are full'); g.sfx('deny'); return; }
    p.flasks++; g.sfx('heal'); g.particles.burst(x, y - 20, PAL.EMBER, 16, 160); g.toast('One flask filled'); f.taken = true; return;
  }
  const nm = f.kind === 'charm' ? rm_giveCharm(g) : null; f.taken = true;
  if (nm) { g.toast(`Hidden in the crypt: ${nm}`); g.sfx('pickup'); g.particles.burst(x, y - 20, PAL.BONE, 22, 200); } else rm_burstSouls(g, x, y - 20, f.souls);
}
/** Has a blow of the hero just landed on rect? True once per swing. */
function rx_struck(g, o, rect) {
  const p = g.player, h = p.hitbox(); if (!h || o.act === p.rm_actId || !h[0].colliderect(rect)) return false;
  o.act = p.rm_actId; return true;
}
function rx_hide(room, L, want) {
  const w = room.width, ends = L.ends, hi = ends.filter(e => e[1] >= 180), top = ends.filter(e => e[1] >= 240);
  const free = (half, low) => { // stretches of open floor, away from the entrance and the door
    const l = []; for (let x = 470; x < w - 330; x += 30) if (!L.walls.some(s => rx_near(s, x, half)) && !room.platforms.some(p => rx_near(p, x, half) && p.y > FLOOR_Y - low)) l.push(x); return l;
  };
  const can = { crack: L.arches.length || free(56, 150).length, gate: hi.length && free(56, 150).length, cellar: free(64, 140).length, loft: top.length, face: free(116, 400).length };
  const wt = { crack: 4, gate: 3, cellar: 1.6, loft: 2.2, face: 1.4 }, keys = Object.keys(wt).filter(k => can[k]); if (!keys.length) return;
  const kind = can[want] ? want : rngWeighted(keys, keys.map(k => wt[k]));
  if (kind === 'crack') { const at = L.arches.length && rng() < 0.8 ? rngChoice(L.arches) : null, xs = at ? null : free(56, 150); rx_crack(room, L, at ? at[0] : xs.length ? rngChoice(xs) : L.arches[0][0], at || !xs.length ? (at || L.arches[0])[1] : 0); }
  else if (kind === 'gate') {
    const e = rngChoice(hi), xs = free(56, 150), far = xs.filter(x => Math.abs(x - e[0]) > 260); rx_gate(room, L, rngChoice(far.length ? far : xs), e);
  } else if (kind === 'loft') rx_portal(room, L, 'loft', ...rngChoice(top));
  else rx_portal(room, L, kind, rngChoice(kind === 'face' ? free(116, 400) : free(64, 140)), 0);
}
const rx_quiet = g => !g.enemies.some(e => e.alive);

function rx_crack(room, L, x, h) {
  const y = FLOOR_Y - h, f = rx_find(room.depth, tune.rx_souls_niche, true);
  const o = L.secret = { kind: 'crack', rx: true, x, y, find: f, rect: new R(x - 30, y - 112, 60, 112), hits: 0, open: false, shakeT: 0, act: -1, lean: x % 2 ? 1 : -1,
    get active() { return this.open && !f.taken && f.kind !== 'lore'; },
    interact: { prompt: () => RX_ASK[f.kind], use: g => rx_take(g, f, x, y) },
    update(g, dt) {
      this.shakeT = Math.max(0, this.shakeT - dt); if (this.open || !rx_struck(g, this, this.rect)) return;
      this.hits++; this.shakeT = 0.2; g.particles.burst(x, y - 50, PAL.STONE_LIGHT, 12, 200, 0.6, 3); g.addShake(4); g.sfx('block');
      if (this.hits > 1) { this.open = true; g.particles.burst(x, y - 50, PAL.STONE, 34, 300, 0.9, 5); g.addShake(9); g.sfx('slam'); g.toast(f.kind === 'lore' ? 'Someone wrote here' : 'A hollow behind the wall'); }
    },
    draw(cam, time) {
      const sx = x - cam, jx = this.shakeT > 0 ? Math.round(Math.sin(time * 90)) * 2 : 0; if (pr_off(sx, 200) || !pr_ok()) return;
      if (!this.open) {
        pr_s('cracked', sx + jx, y + 2, { k: 2 }); if (this.hits) pr_s('rubble', sx + 8, y + 2);
        const n = this.hits ? 4 : 2; for (let i = 0; i < n; i++) { const q = _artMod(time * 0.35 + i / n, 1); if (q < 0.5) pr_dot([150, 126, 164], sx + jx + (i - 1) * 7, y - 70 + q * 130, 1, 220 * (1 - q * 2)); }
      } else { pr_s('broken', sx, y + 2, { k: 2 }); pr_s('rubble', sx - 27, y + 2); pr_s('rubble', sx + 30, y + 2, { flip: true }); rx_drawFind(f, sx, y, time, y - 142); }
      rx_draught(sx + this.lean * 45, y, this.open ? 0 : -this.lean, time, x);
    } };
  room.props.push(o);
}
function rx_gate(room, L, x, [cx, ch]) {
  const y = FLOOR_Y, cy = FLOOR_Y - ch, f = rx_find(room.depth, tune.rx_souls_deep, false), T = 0.9;
  const gate = L.secret = { kind: 'gate', rx: true, x, y, find: f, rect: new R(x - 30, y - 112, 60, 112), open: false, up: 0,
    get active() { return !f.taken; },
    interact: { prompt: () => gate.up >= 1 ? RX_ASK[f.kind] : gate.open ? 'The bars are rising' : 'Barred. A candle that should burn is out.', use: g => { if (gate.up >= 1) rx_take(g, f, x, y); else g.sfx('deny'); } },
    update(g, dt) { if (this.open && this.up < 1) { this.up = Math.min(1, this.up + dt / T); if (this.up >= 1) { g.addShake(4); g.sfx('block'); } } },
    draw(cam, time) {
      const sx = x - cam; if (pr_off(sx, 200) || !pr_ok()) return; const shut = this.up <= 0;
      pr_s('broken', sx, y + 2, { k: 2 }); rx_drawFind(f, sx, y, time, y - 142);
      if (this.up < 1) { // the bars go up into the arch
        const [qx, qy] = PR_A.stone.gate, k = 2, up = Math.round((1 - Math.cos(this.up * Math.PI)) / 2 * 46), jx = shut ? 0 : (Math.floor(time * 30) & 1) * 2;
        if (shut) pr_s('gate', sx, y + 2, { k }); else { G.save(); G.imageSmoothingEnabled = false; G.drawImage(pr_sheet(PR_FILE[pr_key()], 0), qx + 5, qy + 14 + up, 22, 46 - up, Math.round(sx - 22) + jx, y + 2 - 50 * k, 22 * k, (46 - up) * k); G.restore(); }
      }
    } };
  const candle = { rx: true, rxCandle: true, rect: new R(cx - 12, cy - 80, 24, 80), act: -1,
    get active() { return !gate.open; },
    light(g) { if (gate.open) return; gate.open = true; g.sfx('kindle'); g.sfx('door'); g.addShake(3); g.particles.burst(cx, cy - 80, PAL.EMBER, 16, 170, 0.6, 3, -60); g.toast('Somewhere below, iron moves'); },
    interact: { prompt: () => 'F  Light the candles', use: g => candle.light(g) },
    update(g) { if (!gate.open && rx_struck(g, this, this.rect)) this.light(g); },
    draw(cam, time) {
      const sx = cx - cam; if (pr_off(sx) || !pr_ok()) return; pr_s('candelabra', sx, cy + 1, { dim: gate.open ? 0 : 0.45 });
      if (gate.open) { for (const [dx, dy] of [[-12, -74], [0, -80], [12, -74]]) pr_fire('candlefire', sx + dx, cy + dy, time, dx); glowAdd(sx, cy - 80, 46, [96, 48, 18], 0.8); artLight(sx, cy - 76, 150, _artTheme.warm, 0.6); }
      else for (let i = 0; i < 3; i++) { const q = _artMod(time * 0.4 + i / 3, 1); pr_dot([134, 122, 146], sx + Math.sin(time * 2 + i * 2) * 3, cy - 84 - q * 26, 1, 170 * (1 - q)); } // it has only just gone out
    } };
  room.props.push(gate, candle);
}

// ---------------------------------------------------------------- the way into a side chamber
function rx_portal(room, L, kind, x, h) {
  const y = FLOOR_Y - h, wide = kind === 'face' ? 60 : 34;
  const o = L.secret = { kind, rx: true, x, y, rect: kind === 'cellar' ? new R(x - 36, y - 30, 72, 30) : new R(x - wide, y - 60, wide * 2, 60), hits: 0, open: kind === 'loft', openT: kind === 'loft' ? 9 : 0, kneel: 0, act: -1, shakeT: 0, air: 0, side: null,
    get active() { return this.open; },
    interact: { prompt: () => !rx_quiet(run) ? 'Not while the dead are watching' : kind === 'cellar' ? 'F  Climb down' : kind === 'loft' ? 'F  Climb the chain' : 'F  Walk into its mouth', use: g => rx_quiet(g) ? rx_enter(g, o) : g.sfx('deny') },
    update(g, dt) {
      const p = g.player; this.shakeT = Math.max(0, this.shakeT - dt); if (this.open) { this.openT += dt; return; }
      if (kind === 'cellar') {
        const over = Math.abs(p.rect.centerx - x) < 44, landed = p.onGround && this.air > 600 && over && p.rect.bottom > y - 3; this.air = p.onGround ? 0 : p.vel.y;
        if (!landed && !rx_struck(g, this, this.rect)) return;
        this.hits++; this.shakeT = 0.2; g.particles.burst(x, y - 4, PAL.STONE_LIGHT, 12, 180, 0.6, 3); g.addShake(4); g.sfx('block');
        if (this.hits > 1) { this.open = true; g.particles.burst(x, y - 4, PAL.STONE, 30, 280, 0.9, 5); g.addShake(8); g.sfx('slam'); g.toast('Stairs, under the floor'); }
      } else {
        this.kneel = p.crouching && p.onGround && Math.abs(p.rect.centerx - x) < 80 ? this.kneel + dt : 0;
        if (this.kneel > tune.rx_kneel) { this.open = true; g.addShake(9); g.sfx('door'); g.particles.burst(x, y - 60, PAL.STONE_LIGHT, 26, 240, 0.9, 3); g.toast('It wakes, and makes room'); }
      }
    },
    draw(cam, time) { const sx = x - cam; if (!pr_off(sx, 220) && pr_ok() && ra_im()) RX_DRAW[kind](this, sx, y, time, cam); } };
  o.side = rx_chamber(room, kind); room.props.push(o);
}
const RX_DRAW = {
  cellar(o, x, y, time, cam) {
    const jx = o.shakeT > 0 ? Math.round(Math.sin(time * 90)) * 2 : 0;
    if (o.open) {                                               // a hole cut into the front of the floor, with the crypt's own steps in it
      G.save(); G.imageSmoothingEnabled = false; ra_px([14, 9, 24], x - 32, y - 10, 64, 46); G.beginPath(); G.rect(x - 26, y - 6, 52, 40); G.clip(); if (pc_im()) pc_s('steps', x - 26, y - 34); G.restore();
      ra_px([14, 9, 24], x - 34, y - 12, 4, 46); ra_px([14, 9, 24], x + 30, y - 12, 4, 46); pr_s('rubble', x - 44, y + 1); pr_s('rubble', x + 46, y + 1, { flip: true }); glowAdd(x, y + 8, 44, [44, 34, 86], 0.7);
    } else {
      const im = PX_IMG[PX_DEF.tiles[_artTheme.key].file], n = o.hits; G.save(); G.imageSmoothingEnabled = false; // a slab of another stone, a finger's breadth proud of the floor
      G.drawImage(im, 64, 112, 32, 12, x - 32 + jx, y - 14 + n * 2, 64, 24); G.restore(); ra_px([14, 9, 24], x - 34 + jx, y - 12 + n * 2, 2, 22); ra_px([14, 9, 24], x + 32 + jx, y - 12 + n * 2, 2, 22); ra_px([14, 9, 24], x - 32 + jx, y + 10 + n * 2, 64, 2);
      for (let i = 0; i < 5; i++) { const q = _artMod(time * 0.4 + i / 5, 1); pr_dot([150, 132, 170], x + (i % 2 ? 33 : -33) + Math.sin(time * 2 + i) * 2, y - 12 - q * 30, 1, 200 * (1 - q)); } // breath comes up around it
    }
    const ex = x + (o.x & 1 ? 74 : -74), ey = y - 176, seen = Math.abs(run.player.rect.centerx - o.x) < 34 && !o.open, shut = _artMod(time + o.x, 4.6) < 0.14;
    ra_s(shut ? 'eyeletshut' : 'eyelet', ex, ey, 2); if (shut) return;                                     // the eye that cannot leave it alone, until you stand there
    const d = seen ? [run.player.rect.centerx - cam - ex, 60] : [x - ex, 176], q = Math.hypot(d[0], d[1]) || 1, X = ex + Math.round(d[0] / q * 5) * 2, Y = ey + 18 + Math.round(d[1] / q * 3) * 2;
    ra_px([176, 70, 44], X - 6, Y - 4, 12, 8); ra_px([176, 70, 44], X - 4, Y - 6, 8, 12); ra_px([18, 8, 20], X - 2, Y - 4, 4, 8);
  },
  loft(o, x, y, time) {
    const near = Math.abs(run.player.rect.centerx - o.x) < 60; let sw = 0;
    for (let q = 0, i = 0; q < y - 62; q += 15, i++) { sw = Math.round(Math.sin(time * 1.3 - i * 0.12) * i * (near ? 0.5 : 0.35)); pr_s('chain', x + sw, q, { top: true }); }
    pr_s('hook', x + sw, y - 64, { top: true, k: 2 }); glowAdd(x, 6, 80, [60, 48, 96], 0.6);
    for (let i = 0; i < 5; i++) { const q = _artMod(time * 0.22 + i / 5, 1); pr_dot([170, 156, 186], x + (hh(i * 7 + o.x) - 0.5) * 40, q * (y - 8), 1, 210 * (1 - q)); }
  },
  face(o, x, y, time) {
    const near = clamp01(1.5 - Math.abs(run.player.rect.centerx - o.x) / 130), t = clamp01(o.openT * 1.6), jx = o.open && o.openT < 0.7 ? (Math.floor(time * 30) & 1) * 2 : 0;
    if (!o.open) {
      const Y = y - 236 + (o.kneel > 0 ? 2 : 0), X = x - RA_A.sleeper[2]; ra_s('sleeper', x, Y, 2, 1);
      if (near > 0.2 && _artMod(time, 1.7) < 0.3 || o.kneel > 0.25) { ra_px([24, 21, 40], X + 54, Y + 112, 28, 6); ra_px([24, 21, 40], X + 126, Y + 112, 28, 6); if (o.kneel > 0.25) ra_gaze(run, RA_EYES.sleeper, X, Y - 4, RA_AMBER, 0.5); } // the lids flutter
      for (const s of [-1, 1]) pr_s('bones', x + s * 60, y + 1, { flip: s > 0, dim: 0.2 });
      if (near > 0.3) artText('Many walked past it. None ever knelt.', 'italic 15px ' + SERIF, PAL.BONE_DARK, clamp(x, 160, 800), y - 252, 255 * near);
    } else {
      const Y = y - 244, X = x - RA_A.giver[2]; ra_s('giver', x + jx, Y, 2, 1); ra_gaze(run, RA_EYES.giver, X, Y, RA_AMBER, 1);
      glowAdd(x, y - 34, 62, [104, 54, 24], 0.7 * t); for (let i = 0; i < 4; i++) { const q = _artMod(time * 0.3 + i / 4, 1); pr_dot([150, 132, 170], x + (i - 1.5) * 14, y - 30 - q * 50, 1, 170 * (1 - q)); } // warm breath
    }
  },
};
/** The candle beside a crack: its flame lies over toward the gap (dir -1 / 1) when there is a draught. */
function rx_draught(x, y, dir, time, seed) {
  pr_s('candle', x, y + 1); pr_s('candlelow', x + 7, y + 1); const h = PR_A.own.candlefire[3], q = dir * (2 + (Math.sin(time * 5 + seed) > 0.3 ? 1 : 0)), i = Math.floor(time * 9);
  for (let j = 0; j < 3; j++) pr_s('candlefire', x + Math.round(q * [1, 0.5, 0][j]) * PR_K, y - 11, { f: _artMod(i, 4), rows: [Math.round(h * j / 3), Math.round(h * (j + 1) / 3)] });
  glowAdd(x, y - 15, 26, [110, 52, 16], 0.8); artLight(x, y - 14, 90, _artTheme.warm, 0.45);
  if (dir) for (let k = 0; k < 3; k++) { const u = _artMod(time * 0.9 + k / 3, 1); pr_dot([240, 150, 70], x + dir * u * 38, y - 16 - u * 26, 1, 230 * (1 - u)); } // sparks go in through the crack
}
function rx_drawFind(f, x, y, time, ty) {
  if (f.kind === 'lore') { pr_s('bigskull', x, y); rx_carving(f.line, x, y, ty); return; }
  if (f.taken) return;
  if (f.kind === 'souls') drawSoulCache(new R(Math.round(x) - 15, y - 30, 30, 30), time);
  else { const by = y - 54 + Math.round(Math.sin(time * 2) * 2) * 1.5; pr_s('plinth', x, y + 1); if (f.kind === 'flask') { glowAdd(x, by, 26, [90, 46, 16], 0.8); rm_flaskIcon(x, by + 2); } else rm_charmIcon(x, by, PAL.BONE, time, 1); }
}
/** Words cut into the wall: readable from close by. (x, y) = foot of the stone, ty = height of the words. */
function rx_carving(line, x, y, ty) {
  const p = run.player.rect, k = clamp01((170 - Math.abs(p.centerx - run.cam - x)) / 70) * clamp01((170 - Math.abs(p.bottom - y)) / 60); if (k <= 0) return;
  const half = artTextW(line, 'italic 17px ' + SERIF) / 2 + 16; artText(line, 'italic 17px ' + SERIF, PAL.BONE, clamp(x, half, W - half), ty, 255 * k);
}

// ---------------------------------------------------------------- side chambers
ROOM_KINDS.side = { mapColor: PAL.MUTED, width: () => 960, setup(room) { room.cleared = true; } };
function rx_chamber(main, kind) {
  const r = new Room('side', main.index, main.depth), F = FLOOR_Y, blocks = [new rx_Block(-40, -40, 168, F + 40), new rx_Block(832, -40, 168, F + 40), new rx_Block(128, -40, 704, 210)];
  const ledges = kind === 'cellar' ? [new R(400, F - 96, 150, 18), new R(632, F - 184, 200, 18)] : kind === 'loft' ? [new R(330, F - 104, 130, 18), new R(540, F - 104, 170, 18)] : [];
  r.rx_side = kind; r.rx = { walls: blocks, nests: [], arches: [], ends: [] }; r.torches = []; r.platforms = ledges; r.solids.push(...ledges, ...blocks); r.door = new R(142, F - 110, 44, 110);
  r.ra = { seed: main.index * 37 + 11, phase: main.index * 900 + 300, near: 0, wicks: [], kind: 'side', x: 480, at: 480, here: false }; r.pr_items = [];
  const f = rx_find(main.depth, tune.rx_souls_deep, false), at = kind === 'cellar' ? [735, F - 184]  : kind === 'loft' ? [628, F - 104] : [735, F]; f.line = rx_line();
  r.props.push({ rx: true, find: f, rect: new R(at[0] - 26, at[1] - 50, 52, 50), get active() { return !f.taken; },
    interact: { prompt: () => RX_ASK[f.kind], use: g => rx_take(g, f, at[0], at[1]) }, draw(cam, time) { rx_drawFind(f, at[0] - cam, at[1], time, 0); } });
  const cx = kind === 'cellar' ? 475 : kind === 'loft' ? 300 : 480; r.rx_line = [f.line, cx];
  return r;
}
/** Into the chamber: the room outside stands still. */
function rx_enter(g, o) {
  g.sfx('door'); g.transition(() => {
    const p = g.player; g.rx_in = { room: g.room, enemies: g.enemies, echo: g.echo, frames: g.recorder.frames.slice(), x: p.rect.x, y: p.rect.bottom - p.H };
    rx_swap(g, o.side, [], null, o.side.door.right + 24, FLOOR_Y - p.H);
  });
}
function rx_leave(g) {
  const s = g.rx_in; if (!s || g.trans) return; g.sfx('door');
  g.transition(() => { if (g.rx_in !== s) return; g.rx_in = null; rx_swap(g, s.room, s.enemies, s.echo, s.x, s.y); g.recorder.frames = s.frames; });
}
function rx_swap(g, room, enemies, echo, x, y) {
  g.room = room; g.enemies = enemies; g.echo = echo; g.projectiles = []; g.particles.p = []; g.floaters.items = [];
  g.player.place(x, y); g.cam = clamp(g.player.rect.centerx - W / 2, 0, room.width - W); emit('roomEnter', g, room);
}
on('doorBlocked', g => { if (!g.room.rx_side) return; rx_leave(g); return true; });    // the way back is the chamber's only door
on('roomEnter', (g, room) => { if (!room.rx_side && g.rx_in) g.rx_in = null; });        // risen at a bonfire, or on another floor
on('playerDied', g => { if (g.rx_in && g.room.rx_side) g.recorder.frames = g.rx_in.frames.slice(); }); // the echo waits outside, where it can be found
on('runStart', g => { g.rx_in = null; });

// ---------------------------------------------------------------- drawing: curtain walls and chambers
const rx_art = new Map();
/** Stone of w x h px: the tileset's blocks, with its vaulted underside as the last row. Built once per floor colour and size. */
function rx_stone(w, h, foot) {
  const file = PX_DEF.tiles[_artTheme.key].file, im = PX_IMG[file]; if (!im) return null;
  const id = file + w + 'x' + h + foot; let c = rx_art.get(id); if (c) return c;
  const aw = Math.ceil(w / 2), ah = Math.ceil(h / 2), L = makeLayer(aw, ah); L.imageSmoothingEnabled = false; const body = foot ? ah - 32 : ah;
  for (let y = body - 32, row = 0; y > -32; y -= 32, row++) for (let x = row & 1 ? -16 : 0, i = 0; x < aw; x += 32, i++) { const q = hh(row * 13 + i * 7 + aw); L.drawImage(im, q < 0.25 ? 64 : q < 0.5 ? 288 : 16, q >= 0.25 && q < 0.5 ? 96 : 112, 32, 32, x, y, 32, 32); }
  L.fillStyle = 'rgb(26,16,42)'; L.fillRect(0, 0, 1, ah); L.fillRect(aw - 1, 0, 1, ah);
  if (foot) { L.drawImage(im, 16, 32, 16, 32, 0, body, 16, 32); for (let x = 16; x < aw - 16; x += 32) L.drawImage(im, 48, 32, Math.min(32, aw - 16 - x), 32, x, body, Math.min(32, aw - 16 - x), 32); L.drawImage(im, 96, 32, 16, 32, aw - 16, body, 16, 32); }
  rx_art.set(id, c = L.canvas); if (rx_art.size > 24) rx_art.delete(rx_art.keys().next().value); return c;
}
function rx_drawStone(s, cam, foot) {
  const x = Math.round(s.x - cam); if (x > W || x + s.w < 0) return; const c = rx_stone(s.w, s.h, foot); if (!c) { rect(PAL.STONE, x, s.y, s.w, s.h); return; }
  G.save(); G.imageSmoothingEnabled = false; G.drawImage(c, x, s.y, s.w, s.h); G.restore();
}
const rx_prevDecor = se_decor;
se_decor = function (room, cam, time) {
  if (!room.rx) return rx_prevDecor(room, cam, time);
  if (room.rx_side) { rx_drawChamber(room, cam, time); for (const s of room.rx.walls) rx_drawStone(s, cam, s.w > 400); return rx_prevDecor(room, cam, time); }
  rx_prevDecor(room, cam, time);
  for (const s of room.rx.walls) {
    rx_drawStone(s, cam, true); const x = s.centerx - cam; if (pr_off(x, 120) || !ra_im()) continue;
    ra_s('mask' + (s.x & 1), x, s.bottom - 178, 2); ra_gaze(run, RA_EYES['mask' + (s.x & 1)], x - 46, s.bottom - 178, rx_quiet(run) ? RA_AMBER : RA_RED, 0.8, 2, 2, 2);  // the wall has a face, and it follows you
  }
};
function rx_drawChamber(room, cam, time) {
  if (!pr_ok() || !ra_im()) return; const k = room.rx_side, y = FLOOR_Y + 1;
  rect([12, 8, 20], 0, 0, W, FLOOR_Y, 0, 0, 120);
  if (k === 'cellar') {                                         // where the bones that did not burn were put away
    for (const x of [300, 560]) pr_s('ossuary', x, y, { dim: 0.35 }); pr_s('votive', 760, y, { dim: 0.35 }); pr_s('barrel', 430, y, { dim: 0.15 }); pr_s('crate', 650, y, { dim: 0.15 }); pr_s('bones', 480, y, { dim: 0.2 });
    pr_s('candelabra', 230, y, { dim: 0.1 }); glowAdd(230, y - 76, 40, [80, 42, 16], 0.7); artLight(230, y - 70, 190, _artTheme.warm, 0.7); artLight(735, y - 220, 170, _artTheme.warm, 0.6);
  } else if (k === 'loft') {                                    // the crypt's spare faces, hung up to dry
    [[240, 214, 0], [395, 188, 1], [560, 206, 2], [690, 182, 0], [780, 210, 1]].forEach(([x, Y, m], i) => { const sw = Math.round(Math.sin(time * 0.8 + i * 1.7)) * 2; for (let q = Y + 4; q > 160; q -= 15) pr_s('chain', x + sw, q, { dim: 0.3 }); ra_s('mask' + m, x + sw, Y, 2); if (Math.abs(run.player.rect.centerx - x) < 120) ra_gaze(run, RA_EYES['mask' + m], x + sw - 46, Y, RA_AMBER, 0.6, 2, 2, 2); });
    pr_s('statue', 640, y, { dim: 0.4 }); pr_s('candelabra', 500, y, { dim: 0.1 }); glowAdd(500, y - 76, 40, [80, 42, 16], 0.7); artLight(500, y - 70, 230, _artTheme.warm, 0.7); artLight(628, y - 150, 170, _artTheme.warm, 0.6);
  } else {                                                      // inside the mouth: teeth above (none on the floor: those would read as spikes), the tongue at the back
    const b = Math.round(Math.sin(time * 1.2)) * 2; ra_s('tongue', 480, y - 180 + b, 2, 0.95); ra_s('mouth', 300, 236, 2, 0.8); ra_s('mouth', 660, 236, 2, 0.8, true);
    if (pc_im()) { G.save(); G.imageSmoothingEnabled = false; for (let x = 128; x < 832; x += 52) { const w = Math.min(26, (832 - x) / 2), [ux, uy, , uh] = PC_A.up; G.drawImage(pc_im(), ux, uy, w, uh, x, 168 + b, w * 2, uh * 2); } G.restore(); }
    glowAdd(480, y - 60, 170, [84, 26, 20], 0.7); artLight(480, y - 80, 330, [255, 150, 110], 0.7); artLight(735, y - 40, 150, _artTheme.warm, 0.6);
  }
}
const rx_prevDoor = drawDoor;
drawDoor = function (r, isOpen, descend, time) {
  const room = typeof run !== 'undefined' && run && run.room; if (!room || !room.rx_side || !pr_ok()) return rx_prevDoor(r, isOpen, descend, time);
  const x = r.centerx, y = r.bottom; pr_s(room.rx_side === 'cellar' ? 'descend' : 'open', x, y + 2, { k: 2 }); glowAdd(x, y - 46, 60, [80, 54, 40], 0.6);
  const [line, cx] = room.rx_line, sx = cx - run.cam; if (pr_ok()) { pr_s('grave3', sx, y + 1); glowAdd(sx, y - 26, 26, [70, 46, 24], 0.5); rx_carving(line, sx, y, { cellar: 214, loft: 340, face: 376 }[room.rx_side]); }
};
