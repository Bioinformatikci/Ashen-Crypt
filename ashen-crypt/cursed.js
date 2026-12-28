// PROTOTYPE - NOT FOR PRODUCTION
// Question: is a chained chest beside a sleeping guardian a risk players choose to take?
// Half of the floors (and at least one a run) hide a chest on the hardest ledge to reach. A guardian sleeps under it: one of that
// floor's foes, larger, with three times the health and two affixes. Doors stay open while it sleeps, and also once it wakes: leave, and it
// goes back to sleep, whole again. Its death breaks the chain. The chest then holds one of the three strongest skulls, or the guardian once more.
// Those three (CC_SKULLS) come from nowhere else. All state lives on the chest prop: state 'chained' | 'free' | 'bitten' | 'empty', en, woke.
// Check: design/v102/cursed_check.js.
Object.assign(CONFIG, {
  cc_chance: { value: 0.5, min: 0, max: 1, step: 0.05 },        // a floor has a cursed chest
  cc_skull: { value: 0.5, min: 0, max: 1, step: 0.05 },         // the chest holds a skull, not the guardian again
  cc_hp: { value: 3, min: 1, max: 8, step: 0.25 },              // guardian: health, damage and size against its kind
  cc_dmg: { value: 1.5, min: 1, max: 3, step: 0.1 },
  cc_size: { value: 1.35, min: 1, max: 1.8, step: 0.05 },
  cc_souls: { value: 4, min: 1, max: 12, step: 0.5 },
  cc_wake: { value: 1.3, min: 0.3, max: 4, step: 0.1 },         // s before a woken guardian acts
});
const CC_SKULLS = ['glasscrown', 'warden', 'wick'];              // the strongest three: design/v102/skull_power.js
const CC_KINDS = [['hollow', 'bonehound', 'reassembler'], ['knight', 'mourner', 'priest'], ['knight', 'nightmare', 'mourner']]; // who guards, by floor
let cc_seen = false;                                             // has this run had its chest?
on('skullAvailable', (v, key) => (CC_SKULLS.includes(key) ? false : undefined));

/** Chooses the room and the ledge. Called by generateFloor when the doors hang. */
function cc_place(rooms, depth) {
  if (depth === 1) cc_seen = false;
  const last = depth >= tune.final_depth, want = rng() < tune.cc_chance; if (!want && (cc_seen || !last)) return null;
  const list = rooms.filter((r, i) => r.kind === 'combat' && i > 1), far = r => (r.doors.length === 1 ? 0 : 1); // a dead end first
  while (list.length) {
    const ends = list.filter(r => !far(r)), room = rngChoice(ends.length ? ends : list); list.splice(list.indexOf(room), 1);
    const got = dg_ledge(room, true); if (!got) continue;
    const x = cc_floorX(room, got[0].centerx); if (x === null) continue;
    const kinds = CC_KINDS[Math.min(depth, CC_KINDS.length) - 1], o = cc_chest(room, got[0], x, rngChoice(kinds), depth); room.props.push(o); cc_seen = true; return o;
  }
  return null;
}
/** Bare floor nearest to x where something broad can lie. */
function cc_floorX(room, x) {
  const walls = (room.rx && room.rx.walls) || [], busy = dg_busy(room), ok = q => !dg_over(walls, q - 60, q + 60, 0, FLOOR_Y) && !dg_over(busy, q - 70, q + 70, FLOOR_Y - 120, FLOOR_Y + 30) && !(room.rm_gaps || []).some(z => q + 60 > z.x && q - 60 < z.right) && !dg_over(room.platforms, q - 50, q + 50, FLOOR_Y - 96, FLOOR_Y);
  for (let d = 0; d < 900; d += 20) for (const s of [1, -1]) { const q = x + d * s; if (q > 220 && q < room.width - 220 && ok(q)) return q; }
  return null;
}
/** A guardian: a foe of this kind, only more so. */
function cc_guardian(g, o) {
  const en = ask('spawnEnemy', o.kind, o.gx - 16, FLOOR_Y, o.depth, null) || makeEnemy(o.kind, o.gx - 16, FLOOR_Y, o.depth);
  en.guardian = `The Chained ${RM_ENEMY_NAMES[o.kind] || o.kind[0].toUpperCase() + o.kind.slice(1)}`; en.big = tune.cc_size; if (en.room_w !== undefined) en.room_w = o.room.width;
  en.max_hp = en.hp = Math.round(en.max_hp * tune.cc_hp); en.dmg = Math.round(en.dmg * tune.cc_dmg); en.souls = Math.round(en.souls * tune.cc_souls);
  if (en.t && en.t.reach) en.t = { ...en.t, reach: en.t.reach.map(v => Math.round(v * en.big)), range: Math.round(en.t.range * en.big) };
  for (const a of o.affixes = o.affixes || cc_affixes(en)) rm_applyAffix(en, a);
  const update = en.update, draw = en.draw; en.ccWait = tune.cc_wake;
  en.update = function (dt, ...a) { if (this.ccWait > 0) { this.ccWait -= dt; this.flash = Math.max(0, (this.flash || 0) - dt); return undefined; } return update.call(this, dt, ...a); }; // it rises, then it fights
  en.draw = function (cam) { if (this.ccAsleep) return draw.call(this, cam); rm_eliteBack(this, cam); draw.call(this, cam); };
  return en;
}
function cc_affixes(en) { const l = Object.keys(RM_AFFIXES).filter(k => RM_AFFIXES[k].ok(en)); while (l.length > 2) l.splice(rngInt(0, l.length - 1), 1); return l; }
function cc_wake(g, o) {
  o.awake = true; o.en.ccAsleep = false; o.en.ccWait = tune.cc_wake; o.en.facing = g.player.rect.centerx > o.en.rect.centerx ? 1 : -1;
  g.enemies.push(o.en); g.toast(`${o.en.guardian} wakes`); g.sfx('bs_roar'); g.addShake(8); g.particles.burst(o.en.rect.centerx, o.en.rect.bottom - 6, PAL.STONE_LIGHT, 26, 260);
}
function cc_open(g, o) {
  const x = o.rect.centerx, y = o.rect.bottom, have = [...g.skulls, ...g.bag.filter(q => q.t === 'skull').map(q => q.id)], left = CC_SKULLS.filter(k => !have.includes(k)); g.addShake(6); g.sfx('chest');
  if (rng() < tune.cc_skull) {
    o.state = 'empty'; g.sfx('levelup'); g.particles.burst(x, y - 24, PAL.GOLD, 46, 320, 1.1, 4);
    if (left.length) { const key = rngChoice(left); g.room.props.push(skullDrop(x + (g.player.rect.centerx < x ? 46 : -46), y, key)); // on the far side of the chest
      g.toast(`The ${SK(key).name} skull`); }
    else { const n = 400 * g.depth; g.souls += n; g.floaters.add(`+${n}`, x, y - 50, PAL.GOLD, 1.4); } // every one of the three is already carried
  } else { o.state = 'bitten'; g.sfx('curse'); g.particles.burst(x, y - 24, [150, 60, 190], 46, 320, 1.1, 4); o.en = cc_guardian(g, o); cc_wake(g, o); }
}
function cc_chest(room, ledge, gx, kind, depth) {
  const y = ledge.y, x = ledge.centerx, o = { cursed: true, room, kind, depth, gx, state: 'chained', awake: false, en: null, affixes: null, rect: new R(Math.round(x) - 26, y - 40, 52, 40) };
  const near = g => g.player.rect.bottom <= y + 6, calm = g => !g.enemies.some(e => e.alive);
  Object.defineProperty(o, 'active', { get: () => (o.state === 'free' || o.state === 'chained') && near(run) }); // nothing to press from below, or once it is empty
  o.interact = { prompt: () => (o.state === 'free' ? 'F  Open the cursed chest' : 'Chained. Its guardian must die first'),
    use: g => { if (o.state === 'free' && calm(g)) cc_open(g, o); else if (o.state === 'chained') { g.sfx('bs_chain'); g.toast('The chain does not give'); } } };
  o.update = (g, dt) => {
    if (o.state !== 'chained' && o.state !== 'bitten') return;
    if (!o.en) { o.en = cc_guardian(g, o); o.en.ccAsleep = true; }
    if (o.awake) {
      if (!o.en.alive) { // killed: this one never comes back
        o.awake = false; o.en = null; const first = o.state === 'chained'; o.state = first ? 'free' : 'empty';
        g.toast(first ? 'The chain breaks' : 'It will not rise again'); g.sfx('bs_chain'); if (first) g.particles.burst(x, y - 20, PAL.IRON_LIGHT, 30, 280, 0.9, 3);
      } else if (!g.enemies.includes(o.en)) { o.awake = false; o.en = null; } // the hero left or fell: it lies down again, whole
      return;
    }
    if (!calm(g) || g.trans || g.player.dead) return; const hit = g.player.hitbox(); if (hit && hit[0].colliderect(hurtBox(o.en))) cc_wake(g, o);
  };
  o.draw = (cam, t) => cc_draw(o, x - cam, y, cam, t); return o;
}
/** F beside the sleeper wakes it. */
on('interactable', g => {
  const o = g.room.props.find(q => q.cursed); if (!o || !o.en || o.awake || g.enemies.some(e => e.alive) || g.trans || !g.player.rect.colliderect(hurtBox(o.en).inflate(30, 10))) return undefined;
  return ['guardian', `F  Wake ${o.en.guardian.replace('The', 'the')}`, { use: gg => cc_wake(gg, o) }];
});

// ---------------------------------------------------------------- drawing
function cc_draw(o, sx, y, cam, t) {
  if (sx > -90 && sx < W + 90) {
    const open = o.state === 'empty' || o.state === 'bitten', p = 0.5 + 0.5 * Math.sin(t * 2.2);
    if (!open) { glowAdd(sx, y - 22, 64 + 8 * p, o.state === 'free' ? [120, 84, 24] : [84, 30, 110], 0.9); artLight(sx, y - 24, 150, o.state === 'free' ? [255, 205, 110] : [180, 110, 230], 0.6); }
    if (pr_ok()) { pr_foot(sx, y, 62); pr_s('chest', sx, y + 1, { k: 2, dim: open ? 0.55 : 0 }); } else drawSoulCache(new R(sx - 15, y - 30, 30, 30), t);
    if (o.state === 'chained') cc_chain(sx, y);
    if (!open) for (let i = 0; i < 5; i++) { const q = _artMod(t * 0.45 + i / 5, 1); rect(o.state === 'free' ? PAL.GOLD : [170, 90, 220], Math.round(sx + (i - 2) * 11 + Math.sin(t * 2 + i) * 3), Math.round(y - 34 - q * 34), 2, 2, 0, 0, 220 * (1 - q)); }
  }
  if (!o.en || o.awake) return;
  const r = o.en.rect, ex = r.centerx - cam; if (ex < -160 || ex > W + 160) return; o.en.draw(cam);
  for (let i = 0; i < 3; i++) { const q = _artMod(t * 0.3 + i / 3, 1), z = 2 + Math.round(q * 2), zx = Math.round(ex + 16 + q * 26 + Math.sin(t * 1.5 + i * 2) * 3), zy = Math.round(hurtBox(o.en).top - 6 - q * 36), c = [200, 190, 226], a = 235 * Math.sin(q * Math.PI); // z z z
    rect(c, zx, zy, z * 4, z, 0, 0, a); rect(c, zx + z * 2, zy + z, z, z, 0, 0, a); rect(c, zx + z, zy + z * 2, z, z, 0, 0, a); rect(c, zx, zy + z * 3, z * 4, z, 0, 0, a); }
}
/** Two crossed iron chains and a lock over a chest whose foot is at (sx, y). */
function cc_chain(sx, y) {
  const link = (x, yy, flat) => { rect([24, 20, 32], x - 4, yy - 4, 8, 8); rect([150, 150, 170], x - 3, yy - 3, 6, 6); rect([58, 54, 74], x - (flat ? 2 : 1), yy - (flat ? 1 : 2), flat ? 4 : 2, flat ? 2 : 4); };
  for (let i = 0; i <= 8; i++) { const k = i / 8; link(Math.round(sx - 30 + 60 * k), Math.round(y - 36 + 32 * k), i & 1); link(Math.round(sx + 30 - 60 * k), Math.round(y - 36 + 32 * k), i & 1); }
  rect([24, 20, 32], sx - 9, y - 29, 18, 18); rect([196, 150, 72], sx - 7, y - 27, 14, 14); rect([240, 206, 130], sx - 7, y - 27, 14, 2); rect([40, 26, 20], sx - 2, y - 23, 4, 6);
}
