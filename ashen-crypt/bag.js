// PROTOTYPE - NOT FOR PRODUCTION
// Question: does a small bag, and a stash that outlives the run, make finds worth carrying and worth risking?
// An item is { t: 'skull' | 'weapon' | 'relic' | 'legend' | 'charm', id, temper? }.
//   Worn    2 skulls, 1 weapon, 1 relic, 1 legend, 3 charms: kept where they always were (g.skulls, g.weapon, g.relic, g.legend, g.charms).
//   Bag     g.bag, 6 places. Gives nothing until worn. A find goes on when its place is free, else into the bag, else it changes places on the floor.
//   Stash   META.stash, 12 places, saved. Its chest stands in the first room. What you take out is gone from it.
// Nothing changes places while foes live. A hero the bonfire takes back leaves the bag where they fell (fallenBag); a run that ends loses it.
// The skull a run starts with, and the free one its first fight leaves (first_skull.js), cannot be stashed, or restarting would fill the stash for free.
// Check: design/v102/bag_check.js.
Object.assign(CONFIG, {
  bag_slots: { value: 6, min: 1, max: 9, step: 1 },              // places in the bag
  bag_stash_slots: { value: 12, min: 4, max: 12, step: 1 },      // places in the stash
  bag_stash_x: { value: 905, min: 200, max: 1200, step: 5 },     // where the stash stands in the first room
});
const BAG_WORN = ['skull', 'skull', 'weapon', 'relic', 'legend', 'charm', 'charm', 'charm'];
const BAG_KIND = { skull: 'Skull', weapon: 'Weapon', relic: 'Relic', legend: 'Legend', charm: 'Bone charm' };
const bag_def = it => ({ skull: TABLES.skulls, weapon: WEAPONS, relic: RELICS, legend: RELICS, charm: CHARMS })[it.t][it.id];
const bag_name = it => { const d = bag_def(it); return d ? d.name + (it.temper ? ' +' + it.temper : '') : it.id; };
const bag_color = it => { const d = bag_def(it); return (d && Array.isArray(d.color) && d.color) || PAL.GOLD; };
const bag_calm = g => !g.enemies.some(e => e.alive);
const bag_room = g => g.bag.length < tune.bag_slots;
/** Puts an item into the bag. False when it is full. */
function bag_add(g, it) { if (!g.bag) g.bag = []; if (!bag_room(g)) return false; g.bag.push(it); return true; }
/** Is this item in the bag? Worn ones are the caller's own business. */
const bag_has = (g, t, id) => !!(g && g.bag && g.bag.some(o => o.t === t && o.id === id));

// ---------------------------------------------------------------- what is worn
/** The item in worn place i (BAG_WORN), or null. */
function bag_worn(g, i) {
  if (i < 2) return g.skulls[i] ? { t: 'skull', id: g.skulls[i] } : null;
  if (i === 2) return g.weapon ? { t: 'weapon', id: g.weapon.id, temper: g.weapon.temper } : null;
  if (i === 3) return g.relic ? { t: 'relic', id: g.relic } : null;
  if (i === 4) return g.legend ? { t: 'legend', id: g.legend } : null;
  const id = (g.charms || [])[i - 5]; return id ? { t: 'charm', id } : null;
}
/** Empties worn place i and returns what was there. */
function bag_strip(g, i) {
  const it = bag_worn(g, i); if (!it) return null;
  if (i < 2) { g.skulls.splice(i, 1); g.skullIdx = 0; } else if (i === 2) { g.weapon = null; wp_clearFx(); emit('weaponChanged', g, null); } else if (i === 3) g.relic = null; else if (i === 4) g.legend = null;
  else { g.charms.splice(i - 5, 1); const d = CHARMS[it.id]; if (d.onLose) d.onLose(g); }
  if (it.id === 'twin_rite' && g.v6twinSpare) { const w = g.v6twinSpare; g.v6twinSpare = null; bag_keep(g, { t: 'weapon', id: w.id, temper: w.temper }); } // its second weapon comes off with it
  g.player.hp = Math.min(g.player.hp, g.player.maxHp); return it;
}
/** Puts an item on, in place i when it has a choice. The place must be free. */
function bag_putOn(g, it, i) {
  if (it.t === 'skull') { const k = Math.min(i === undefined ? g.skulls.length : i, g.skulls.length); g.skulls.splice(k, 0, it.id); g.skullIdx = k; delete g.player._cds[it.id]; }
  else if (it.t === 'weapon') { g.weapon = { id: it.id, temper: it.temper || 0, res: 0 }; wp_clearFx(); emit('weaponChanged', g, it.id); }
  else if (it.t === 'relic') g.relic = it.id; else if (it.t === 'legend') g.legend = it.id;
  else { g.charms.push(it.id); const d = CHARMS[it.id]; if (d.onGain) d.onGain(g); }
}
/** Into the bag, or onto the floor when it is full: nothing is ever destroyed. */
function bag_keep(g, it) { if (!bag_add(g, it)) bag_drop(g, it); }
/** Wears bag item k. What it replaces takes its place in the bag. Returns a reason when it cannot. */
function bag_wear(g, k) {
  const it = g.bag[k]; if (!it) return 'Nothing there';
  if (!bag_calm(g)) return 'Not while something still moves';
  if (!bag_def(it)) return 'This cannot be worn';
  const at = BAG_WORN.map((t, i) => i).filter(i => BAG_WORN[i] === it.t); if (at.some(i => (bag_worn(g, i) || {}).id === it.id)) return 'You already wear one';
  const free = at.find(i => !bag_worn(g, i)); g.bag.splice(k, 1);
  if (it.t === 'skull' && cr_replace(g, it.id)) delete g.player._cds[it.id]; // the poor first skull is gone, not put away
  else if (free !== undefined) bag_putOn(g, it);
  else { const i = it.t === 'skull' ? g.skullIdx : at[0], old = bag_strip(g, i); bag_putOn(g, it, i); if (bag_room(g)) g.bag.splice(k, 0, old); else bag_drop(g, old); }
  return null;
}
function bag_takeOff(g, i) {
  if (!bag_worn(g, i)) return 'Nothing there';
  if (!bag_calm(g)) return 'Not while something still moves';
  if (i < 2 && g.skulls.length < 2) return 'You need one skull to stand';
  if (g.skulls[i] === CR_KEY) return 'This one stays until another skull takes its place';
  if (!bag_room(g)) return 'The bag is full';
  const it = bag_strip(g, i); bag_keep(g, it); return null;
}
/** A find: worn when its place is free, else into the bag. False when there is no room for it. */
function bag_find(g, it) {
  const i = BAG_WORN.findIndex((t, k) => t === it.t && !bag_worn(g, k)), twice = BAG_WORN.some((t, k) => t === it.t && (bag_worn(g, k) || {}).id === it.id);
  if (i >= 0 && !twice) { bag_putOn(g, it); return true; }
  if (!bag_add(g, it)) return false;
  g.toast(`${bag_name(it)} goes into the bag`); return true;
}

// ---------------------------------------------------------------- on the floor
/** A clear place on the floor near x: not in a doorway, a pit, a passage or another drop. */
function bag_spot(room, x) {
  const bad = q => (room.rm_gaps || []).some(z => q > z.x - 24 && q < z.right + 24) || room.props.some(o => (o.skullDrop || o.bagItem || o.fallenBag) && Math.abs(o.rect.centerx - q) < 44) || room.props.some(o => o.passage && Math.abs(o.x - q) < 115) || (room.doors || []).some(d => d.rect && Math.abs(d.rect.centerx - q) < 70); // nor where F should open a door; never where F would walk into a passage instead
  const at = clamp(x, 170, room.width - 190); for (let d = 0; d < 900; d += 20) for (const s of [1, -1]) { const q = at + d * s; if (q >= 170 && q <= room.width - 190 && !bad(q)) return q; }
  return at;
}
function bag_drop(g, it) {
  const room = g.room, x = room.rx_side ? g.player.rect.centerx : bag_spot(room, g.player.rect.centerx + g.player.facing * 40);
  if (it.t === 'skull') { room.props.push(skullDrop(x, room.floor_y, it.id)); return; }
  const o = { bagItem: it, rect: new R(Math.round(x) - 15, room.floor_y - 34, 30, 34) };
  o.interact = { prompt: () => `F  Take ${bag_name(it)}`, use: gg => { if (bag_find(gg, it)) { room.props = room.props.filter(q => q !== o); gg.sfx('pickup'); } else { gg.toast('The bag is full'); gg.sfx('deny'); } } };
  o.draw = (cam, t) => { const sx = o.rect.centerx - cam, y = o.rect.y + 12 + Math.sin(t * 2.4) * 3; if (sx < -60 || sx > W + 60) return; px_shadow(sx, room.floor_y, 26, 110); glowAdd(sx, y, 32, scaleCol(bag_color(it), 0.5), 0.9); bag_icon(it, sx, y, 0.9, t); };
  room.props.push(o);
}
// The bag of a hero the bonfire took back waits where they fell. Side chambers have no place on the map: it lies outside.
on('playerDied', g => { const side = g.rx_in && g.room.rx_side; g.bagFell = { room: side ? g.rx_in.room : g.room, x: side ? g.rx_in.x : g.player.rect.centerx }; });
on('respawn', g => {
  const at = g.bagFell; g.bagFell = null; if (!at || !g.bag || !g.bag.length) return;
  const room = at.room, x = bag_spot(room, at.x), o = { fallenBag: g.bag, rect: new R(Math.round(x) - 18, room.floor_y - 32, 36, 32) }; g.bag = [];
  o.interact = { prompt: () => `F  Take back your bag  (${o.fallenBag.length})`, use: gg => {
    while (o.fallenBag.length && bag_room(gg)) gg.bag.push(o.fallenBag.shift());
    if (o.fallenBag.length) { gg.toast('No room for the rest'); gg.sfx('deny'); } else { room.props = room.props.filter(q => q !== o); gg.toast('Your bag again'); gg.sfx('pickup'); }
  } };
  o.draw = (cam, t) => { const sx = o.rect.centerx - cam; if (sx < -60 || sx > W + 60) return; px_shadow(sx, room.floor_y, 34, 120); glowAdd(sx, o.rect.centery, 44 + 4 * Math.sin(t * 3), [90, 60, 20], 0.9); bag_sack(sx, room.floor_y + 1); };
  room.props.push(o);
});
/** Does the hero's lost bag lie in this room? The map marks it. */
const bag_lies = room => room.props.some(o => o.fallenBag);
/** A tied leather sack standing on (x, y), in the game's pixels. */
function bag_sack(x, y, k = 3) {
  const rows = ['.....11.....', '....1331....', '.....11.....', '....1441....', '...144451...', '..14444521..', '.1444445221.', '.1344445221.', '.1334452221.', '..11222211..'], col = { 1: [26, 18, 24], 2: [84, 52, 40], 3: [190, 146, 84], 4: [142, 92, 60], 5: [112, 70, 48] };
  rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') { G.fillStyle = css(col[c], 255); G.fillRect(Math.round(x) + (i - 6) * k, Math.round(y) + (j - rows.length) * k, k, k); } }));
}
/** Gold corners around the slot of a skull that only the cursed chest holds. */
function bag_gold(id, x, y, s) { if (!CC_SKULLS.includes(id)) return; for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + s, y, -1, 1], [x, y + s, 1, -1], [x + s, y + s, -1, -1]]) { rect(PAL.GOLD, Math.min(cx, cx + 12 * dx), Math.min(cy, cy + 3 * dy), 12, 3); rect(PAL.GOLD, Math.min(cx, cx + 3 * dx), Math.min(cy, cy + 12 * dy), 3, 12); } }
/** An item's picture around (x, y). */
function bag_icon(it, x, y, k = 1, t = 0) {
  const d = bag_def(it); if (it.t === 'skull') { drawSkullIcon(x, y, it.id, bag_color(it), 1, 12 * k); return; }
  if (typeof ui_icon === 'function' && ui_icon(it.id, x, y, k)) return;
  if (it.t === 'charm' && d) cb_drawIcon(d, x, y, 0.9 * k, t); else { circle(ART_UI.ink, x, y, 10 * k); circle(bag_color(it), x, y, 8 * k); circle(PAL.WHITE, x - 2 * k, y - 2 * k, 2 * k, 0, 160); }
}

// ---------------------------------------------------------------- the stash
const bag_bound = (g, it) => it.t === 'skull' && (g.bagBound || []).includes(it.id);
function bag_store(g, k) {
  const it = g.bag[k]; if (!it) return 'Nothing there';
  if (bag_bound(g, it)) return 'This skull is bound to this run';
  if (META.stash.length >= tune.bag_stash_slots) return 'The stash is full';
  g.bag.splice(k, 1); META.stash.push(it); meta_save(); lp_gone(g, it); return null;
}
function bag_fetch(g, k) {
  const it = META.stash[k]; if (!it) return 'Nothing there';
  if (!bag_def(it)) return 'This cannot be taken';
  if (!bag_room(g)) return 'The bag is full';
  META.stash.splice(k, 1); meta_save(); g.bag.push(it); lp_patch(g, o => o.bag.push(it)); return null;
}
on('runStart', g => { g.bag = []; g.bagFell = null; g.bagUI = null; g.bagBound = g.skulls.slice(); });
on('roomEnter', (g, room) => {
  if (room.kind !== 'hub' || room.bagStash) return; room.bagStash = true;
  const x = tune.bag_stash_x;
  room.props.push({ stash: true, rect: new R(x - 24, room.floor_y - 40, 48, 40),
    interact: { prompt: () => `F  Open the stash  (${META.stash.length} / ${tune.bag_stash_slots})`, use: gg => bag_open(gg, true) },
    draw(cam, t) { const sx = x - cam; if (sx < -80 || sx > W + 80) return; if (typeof pr_ok === 'function' && pr_ok()) { pr_foot(sx, room.floor_y, 58); glowAdd(sx, room.floor_y - 20, 50, META.stash.length ? [92, 60, 20] : [44, 34, 60], 0.8); pr_s('chest', sx, room.floor_y + 1, { k: 2 }); } else drawSoulCache(new R(sx - 15, room.floor_y - 30, 30, 30), t); } });
});

// ---------------------------------------------------------------- the screen
function bag_open(g, stash = false) { g.bagUI = { stash, z: 'bag', i: 0, note: '', t: 0 }; if (!g.bag) g.bag = []; g.mode = 'bag'; g.sfx('interact'); }
on('input', (g, c) => { if (c !== 'Bag') return undefined; if (!g.player.dead && !g.trans) bag_open(g); return true; });
/** Every place on the screen: { z: 'worn' | 'bag' | 'stash', i, x, y, it, t }. */
function bag_cells(g) {
  const u = g.bagUI, x0 = u.stash ? 60 : 200, out = [], P = 56;
  BAG_WORN.forEach((t, i) => out.push({ z: 'worn', i, t, x: x0 + 24 + i % 4 * P, y: 126 + (i >> 2) * P, it: bag_worn(g, i) }));
  for (let i = 0; i < tune.bag_slots; i++) out.push({ z: 'bag', i, x: x0 + 24 + i % 3 * P, y: 284 + Math.floor(i / 3) * P, it: g.bag[i] || null });
  if (u.stash) for (let i = 0; i < tune.bag_stash_slots; i++) out.push({ z: 'stash', i, x: 368 + i % 4 * P, y: 126 + (i >> 2) * P, it: META.stash[i] || null });
  return out;
}
const bag_at = (g, cells) => cells.find(c => c.z === g.bagUI.z && c.i === g.bagUI.i) || cells[0];
MODES.bag = {
  input(g, pressed) {
    const u = g.bagUI; if (!u || u.t < 0.08) return null; let acted = false;
    for (const c of pressed) {
      const cells = bag_cells(g), cur = bag_at(g, cells), dir = { ArrowLeft: [-1, 0], PadLeft: [-1, 0], ArrowRight: [1, 0], PadRight: [1, 0], ArrowUp: [0, -1], PadUp: [0, -1], ArrowDown: [0, 1], PadDown: [0, 1] }[c];
      if (c === 'Escape' || c === 'Bag' || c === 'PadBack') { g.mode = 'play'; g.bagUI = null; return null; }
      if (dir) {                                                // the nearest place that way
        const far = q => { const a = (q.x - cur.x) * dir[0] + (q.y - cur.y) * dir[1], b = Math.abs((q.x - cur.x) * dir[1]) + Math.abs((q.y - cur.y) * dir[0]); return a > 4 ? a + b * 2.5 : Infinity; };
        const to = cells.slice().sort((p, q) => far(p) - far(q))[0]; if (far(to) < Infinity) { u.z = to.z; u.i = to.i; u.note = ''; g.sfx('interact'); }
      } else if ((c === 'Enter' || c === 'KeyJ' || c === 'KeyF') && !acted) {
        acted = true; const f = c === 'KeyF'; let no = null;
        if (cur.z === 'worn') no = bag_takeOff(g, cur.i); else if (cur.z === 'stash') no = bag_fetch(g, cur.i);
        else if (!f) no = bag_wear(g, cur.i); else if (u.stash) no = bag_store(g, cur.i);
        else if (!cur.it) no = 'Nothing there'; else bag_drop(g, g.bag.splice(cur.i, 1)[0]);
        u.note = no || ''; g.sfx(no ? 'deny' : 'pickup');
      }
    }
    return null;
  },
  update(g, dt) { if (g.bagUI) g.bagUI.t += dt; else g.mode = 'play'; },
  draw(g) {
    const u = g.bagUI; if (!u) return; const cells = bag_cells(g), cur = bag_at(g, cells), B = [170, 140, 120], S = '12px ' + SANS, M = '15px ' + SANS, x0 = u.stash ? 60 : 200, dx = u.stash ? 616 : 492;
    g.overlay(185); artPanel(x0, 60, 268, 366, B); if (u.stash) artPanel(344, 60, 256, 366, B); artPanel(dx, 60, 276, 366, B);
    const head = (s, x, y, n) => { artText(s, 'bold 15px ' + SANS, [190, 160, 130], x, y, 255, 'left', 2); if (n) artText(n, S, PAL.MUTED, x + 208, y, 255, 'right'); };
    head('WORN', x0 + 26, 96); head('BAG', x0 + 26, 256, `${g.bag.length} / ${tune.bag_slots}`); if (u.stash) head('STASH', 370, 96, `${META.stash.length} / ${tune.bag_stash_slots}`);
    for (const c of cells) {
      const on = c === cur; if (typeof ui_slot === 'function') ui_slot(c.x, c.y, 44, on ? PAL.GOLD : c.it ? scaleCol(bag_color(c.it), 0.6) : ART_UI.iron, on || !!c.it); else rect(on ? PAL.GOLD : ART_UI.iron, c.x, c.y, 44, 44, 2, 4);
      if (on) glowAdd(c.x + 22, c.y + 22, 34, [90, 64, 20], 0.5 + 0.2 * Math.sin(g.time * 5));
      if (c.it) { bag_icon(c.it, c.x + 22, c.y + 22, 1.1, g.time); bag_gold(c.it.id, c.x, c.y, 44); } else if (c.z === 'worn') artText({ skull: 'skull', weapon: 'arms', relic: 'relic', legend: 'legend', charm: 'charm' }[c.t], S, [84, 76, 96], c.x + 22, c.y + 23);
    }
    const it = cur.it, x = dx + 24, wrap = (s, w) => { const out = ['']; for (const q of String(s).split(/\s+/)) { const l = out[out.length - 1], n = l ? l + ' ' + q : q; if (artTextW(n, M) > w && l) out.push(q); else out[out.length - 1] = n; } return out; };
    if (it) {
      const d = bag_def(it) || {}; bag_icon(it, x + 16, 112, 1.3, g.time); artText(bag_name(it), 'bold 15px ' + SANS, lerpCol(bag_color(it), PAL.WHITE, 0.35), x + 42, 104, 255, 'left'); artText(BAG_KIND[it.t] + (bag_bound(g, it) ? ' · bound to this run' : ''), S, PAL.MUTED, x + 42, 121, 255, 'left');
      let y = 154; for (const l of wrap(d.desc || '', 230)) { artText(l, M, PAL.TEXT, x, y, 255, 'left'); y += 18; }
      if (it.t === 'skull') { y += 8; for (const n of [d.sp_name, ...(d.skills || []).map(q => q.name)]) { artText('·  ' + n, M, [214, 190, 160], x, y, 255, 'left'); y += 18; } }
    } else artText(cur.z === 'worn' ? 'Nothing worn here' : 'Empty', M, PAL.MUTED, x, 112, 255, 'left');
    if (u.note) { let y = 366; for (const l of wrap(u.note, 230)) { artText(l, M, [235, 130, 110], x, y, 255, 'left'); y += 18; } }
    const key = c => (typeof ui_key === 'function' ? ui_key(c, c === 'Bag' ? 'G' : 'F') : 'F'), pad = typeof padLast !== 'undefined' && padLast, acts = [];
    if (it) { acts.push([pad ? 'A' : 'ENTER', cur.z === 'worn' ? 'take off' : cur.z === 'bag' ? 'wear' : 'into the bag']); if (cur.z === 'bag') acts.push([key('KeyF'), u.stash ? 'into the stash' : 'leave here']); }
    acts.push([pad ? 'B' : 'ESC', 'close']); const w = acts.map(([k, l]) => Math.max(18, artTextW(k, 'bold 12px ' + SANS) + 10) + 6 + artTextW(l, M)); let q = 480 - (w.reduce((a, b) => a + b, 0) + 22 * (acts.length - 1)) / 2;
    acts.forEach(([k, l], i) => { const kw = artKeycap(q, 452, k); artText(l, M, PAL.TEXT, q + kw + 6, 452, 255, 'left'); q += w[i] + 22; });
  },
};
