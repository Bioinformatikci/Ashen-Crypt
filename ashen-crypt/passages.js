// PROTOTYPE - NOT FOR PRODUCTION
// Question: will players learn to read a small sign before they walk into the dark?
// Up to two cracked walls a floor open (two blows) onto a passage instead of a niche. It leads to one of three things:
//   hoard     a side chamber with something in it. The candle beside the wall leans toward the crack.
//   shortcut  the floor's boss, past every room between and past the bonfire. The candle leans away: air comes out.
//   grave     death, an ordinary one: souls and bag stay at its mouth. The candle is out, and bones lie under it.
// A passage shows on the map once its wall is open, and in its own colour once somebody has been through.
// Check: design/v102/passage_check.js.
Object.assign(CONFIG, {
  sp_none: { value: 25, min: 0, max: 100, step: 5 },            // weights: a floor with none, one or two passages
  sp_one: { value: 45, min: 0, max: 100, step: 5 },
  sp_two: { value: 30, min: 0, max: 100, step: 5 },
  sp_hoard: { value: 45, min: 0, max: 100, step: 5 },           // weights: where one leads
  sp_shortcut: { value: 30, min: 0, max: 100, step: 5 },
  sp_grave: { value: 25, min: 0, max: 100, step: 5 },
});
const SP_KINDS = ['hoard', 'shortcut', 'grave'];
const SP_COL = { hoard: PAL.GOLD, shortcut: [110, 170, 240], grave: [214, 60, 66] };

/** Hides this floor's passages. Called by generateFloor after the doors and the cursed chest. */
function sp_place(rooms) {
  const n = rngWeighted([0, 1, 2], [tune.sp_none, tune.sp_one, tune.sp_two]), list = rooms.filter((r, i) => r.kind === 'combat' && i > 1 && !r.props.some(o => o.cursed)), out = [];
  while (out.length < n && list.length) {
    const room = list.splice(rngInt(0, list.length - 1), 1)[0], x = sp_floorX(room); if (x === null) continue;
    out.push(sp_make(room, x, rngWeighted(SP_KINDS, SP_KINDS.map(k => tune['sp_' + k]))));
  }
  return out;
}
/** A stretch of floor with bare wall behind it, or null. */
function sp_floorX(room) {
  const walls = (room.rx && room.rx.walls) || [], busy = dg_busy(room), all = [];
  for (let x = 240; x < room.width - 240; x += 20) if (!dg_over(walls, x - 90, x + 90, 0, FLOOR_Y) && !dg_over(busy, x - 90, x + 90, FLOOR_Y - 130, FLOOR_Y + 30) && !dg_over(room.platforms, x - 60, x + 60, FLOOR_Y - 150, FLOOR_Y) && !(room.rm_gaps || []).some(z => x + 80 > z.x && x - 80 < z.right)) all.push(x);
  return all.length ? rngChoice(all) : null;
}
function sp_make(room, x, kind) {
  const y = FLOOR_Y, o = { passage: kind, room, x, y, rect: new R(x - 30, y - 112, 60, 112), hits: 0, open: false, used: false, shakeT: 0, act: -1, lean: x % 40 ? 1 : -1, side: kind === 'hoard' ? rx_chamber(room, rngChoice(['cellar', 'loft'])) : null };
  Object.defineProperty(o, 'active', { get: () => o.open });
  o.interact = { prompt: () => (!rx_quiet(run) ? 'Not while the dead are watching' : o.used ? { hoard: 'F  Go in again', shortcut: 'F  To the boss of this floor', grave: 'F  Walk into the grave again' }[kind] : 'F  Step into the dark'),
    use: g => (rx_quiet(g) && !g.trans && !g.player.dead ? sp_enter(g, o) : g.sfx('deny')) };
  o.update = (g, dt) => {
    o.shakeT = Math.max(0, o.shakeT - dt); if (o.open || !rx_struck(g, o, o.rect)) return;
    o.hits++; o.shakeT = 0.2; g.particles.burst(x, y - 50, PAL.STONE_LIGHT, 12, 200, 0.6, 3); g.addShake(4); g.sfx('block');
    if (o.hits > 1) { o.open = true; g.particles.burst(x, y - 50, PAL.STONE, 34, 300, 0.9, 5); g.addShake(9); g.sfx('slam'); g.toast('A passage behind the wall'); }
  };
  o.draw = (cam, t) => sp_draw(o, x - cam, y, t);
  room.torches = room.torches.filter(q => Math.abs(q[0] - x) > 66); room.props.push(o); return o;
}
function sp_enter(g, o) {
  o.used = true;
  if (o.passage === 'hoard') rx_enter(g, o);
  else if (o.passage === 'shortcut') { g.sfx('door'); g.transition(() => { const i = g.rooms.length - 1; g.enterRoom(i, g.rooms[i].doors.find(d => d.side === 'L')); }); }
  else { const p = g.player; g.sfx('curse'); g.addShake(10); g.particles.burst(p.rect.centerx, p.rect.centery, [120, 20, 30], 44, 320, 1.1, 4); p.iframes = 0; p.hp = 0; }
}
/** The passage of this room that has been found, if any: the map marks it. */
const sp_found = room => room.props.find(o => o.passage && o.open);
const sp_mapColor = o => (o.used ? SP_COL[o.passage] : [190, 184, 204]);

function sp_draw(o, x, y, t) {
  if (pr_off(x, 200) || !pr_ok()) return; const jx = o.shakeT > 0 ? Math.round(Math.sin(t * 90)) * 2 : 0;
  if (!o.open) { pr_s('cracked', x + jx, y + 2, { k: 2 }); if (o.hits) pr_s('rubble', x + 8, y + 2); } else {
    pr_s('broken', x, y + 2, { k: 2 }); rect([6, 4, 10], x - 20, y - 74, 40, 74, 0, 0, 235); rect([6, 4, 10], x - 14, y - 86, 28, 12, 0, 0, 235);
    pr_s('rubble', x - 27, y + 2); pr_s('rubble', x + 30, y + 2, { flip: true }); if (o.used) glowAdd(x, y - 34, 44, scaleCol(SP_COL[o.passage], 0.3), 0.8);
  }
  const cx = x + o.lean * 45; // the sign
  if (o.passage === 'grave') {
    pr_s('candle', cx, y + 1); pr_s('candlelow', cx + 7, y + 1); pr_s('bones', cx - o.lean * 2, y + 2, { flip: o.lean > 0 });
    for (let i = 0; i < 2; i++) { const q = _artMod(t * 0.35 + i / 2, 1); pr_dot([128, 118, 140], cx + Math.sin(t * 2 + i * 2) * 2, y - 14 - q * 22, 1, 150 * (1 - q)); } // it has only just gone out
  } else rx_draught(cx, y, o.passage === 'hoard' ? -o.lean : o.lean, t, o.x);
}
