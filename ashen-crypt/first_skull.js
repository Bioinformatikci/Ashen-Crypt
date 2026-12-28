// PROTOTYPE - NOT FOR PRODUCTION
// Question: does a poor first skull make the first real one feel like a gift, without making floor 1 harder to live through?
// A new game starts with one skull, 'cracked': weaker and shorter than the Wanderer, one plain skill, a small empowering, but quick on its feet.
//   It never drops, is never sold, offered, stored or put into the bag. The first skull found is carried beside it; the second one takes
//   its place and it is gone for good (cr_replace). So the hero always has a skull. An offering can leave him with it alone again.
//   The first fight won on floor 1 of the first run leaves a real skull, free. That one is bound to the run like a starting skull,
//   or restarting would fill the stash for nothing.
// It is hidden from Object.keys(TABLES.skulls), so every list of skulls to find (drops, pedestals, shops, Ossuary) leaves it out by itself.
// Drawings: hero-cracked.png, slash-cracked.png (design/v11/hero_moves.py, hero_slash_build.py). Check: design/v102/start_check.js.
Object.assign(CONFIG, {
  cr_lunge_dmg: { value: 2, min: 0.5, max: 4, step: 0.1 },    // Lunge: x the skull's damage (Ember Slash: 2.2)
  cr_lunge_speed: { value: 520, min: 0, max: 1000, step: 10 },  // px/s while the point is out
  cr_lunge_w: { value: 58, min: 20, max: 120, step: 2 },        // px in front of him it reaches
  cr_em_speed: { value: 1.2, min: 1, max: 2, step: 0.05 },     // Last Warmth: attack speed (Kindled Blade: 1.3, and it burns)
  cr_em_heal: { value: 20, min: 0, max: 60, step: 1 },         // and the life it gives back when lit
  cr_mercy: { value: 0.8, min: 0.4, max: 1, step: 0.05 },      // damage taken on the first floor of a game while he wears or carries it
  cr_gift: { value: 1, min: 0, max: 1, step: 1 },               // the first fight won leaves a skull
});
const CR_KEY = 'cracked', CR_T = [0.06, 0.24];                   // s: when the lunge moves and can hit
Object.defineProperty(TABLES.skulls, CR_KEY, { enumerable: false, value: { name: 'Cracked', desc: 'Weak, but quick on its feet.', color: [198, 168, 138],
  dmg: 19, atk_time: 0.31, active: [0.07, 0.19], reach: [44, 32], speed: 315, jumps: 1, special: 'lunge', sp_name: 'Lunge', sp_cost: 25, sp_cd: 2.5, sp_dur: 0.36 } });
EMPOWER[CR_KEY] = { name: 'Last Warmth', desc: 'a little life back, faster swings' };
on('empowerUsed', p => { if (em_active(p.game, CR_KEY)) p.hp = Math.min(p.maxHp, p.hp + tune.cr_em_heal); });
on('attackSpeed', (v, p) => (em_active(p.game, CR_KEY) ? v * tune.cr_em_speed : undefined));

const cr_at = g => g.skulls.indexOf(CR_KEY);
/** Puts a found skull in the poor one's place. False when the hero does not carry it, or has a place free. */
function cr_replace(g, key) { const i = cr_at(g); if (i < 0 || g.skulls.length < 2) return false; g.skulls[i] = key; g.skullIdx = i; return true; }

// ---------------------------------------------------------------- its one skill: a short lunge behind the point; nothing hits him while he moves
SPECIALS.lunge = {
  update(p, dt, g) {
    if (p.dead || p.hurtT > 0 || p.actionT < CR_T[0] || p.actionT > CR_T[1]) return;
    p.iframes = Math.max(p.iframes, 0.05); const edge = p.facing > 0 ? p.rect.right + 12 : p.rect.left - 12;
    p.vel.x = p.onGround && groundBelow(edge, p.rect.bottom - 4, g.room.solids, 1e9) - p.rect.bottom > 60 ? 0 : p.facing * tune.cr_lunge_speed; // never off an edge
  },
  hitbox(p, t, s) {
    if (t < CR_T[0] || t > CR_T[1] || p.hurtT > 0) return null;
    const w = tune.cr_lunge_w; return [new R(p.facing > 0 ? p.rect.right : p.rect.left - w, p.rect.bottom - p.H + 6, w, 36), s.dmg * tune.cr_lunge_dmg * p.dmgMult];
  },
};
PXH_SPECIAL.lunge = 'attack3';
PXS_SKIN[CR_KEY] = { el: 'ivory', bits: [], g: 500, up: 90, n: 3, roll: 0.07 }; PXS_STAR[CR_KEY] = 'ivory';
AN_HEAD_ART[CR_KEY] = AN_HEAD_ART.wanderer;                      // only until the drawings are loaded
on('drawFront', (g, cam) => {
  const p = g.player; if (!p || p.dead || p.action !== 'special' || p.actionSkull !== CR_KEY || p.actionT < CR_T[0]) return;
  const i = p.actionT <= CR_T[1] ? Math.min(3, Math.floor((p.actionT - CR_T[0]) / (CR_T[1] - CR_T[0]) * 4)) : 4 + Math.floor((p.actionT - CR_T[1]) / tune.pxs_fade);
  pxs_cut(CR_KEY, 2, i, p.rect.centerx - cam, p.rect.bottom, p.facing);
});

on('playerTakeDamage', (dmg, p) => { const g = p && p.game; return g && g.lap === 1 && g.depth === 1 && cr_at(g) >= 0 ? dmg * tune.cr_mercy : undefined; });

// ---------------------------------------------------------------- the first real skull, and a second place still empty
on('runStart', g => { g.crGift = false; g.crFight = null; });
on('update', g => {
  if (g.crGift || !tune.cr_gift || g.lap !== 1 || g.depth !== 1 || cr_at(g) < 0) return; const room = g.room;
  if (g.enemies.some(e => e.alive && !e.guardian)) { g.crFight = room; return; }
  if (g.crFight !== room || !room.cleared || g.player.dead) return;
  const held = [...lp_skulls(g), ...g.rooms.flatMap(r => [r.skullKey, ...r.props.map(o => (o.skullDrop ? o.key : null))])];
  const key = randomSkull([...held, ...META.stash.filter(o => o.t === 'skull').map(o => o.id)]) || randomSkull(held); g.crGift = true; if (!key) return;
  g.bagBound = [...(g.bagBound || []), key];
  const r = g.player.rect, y = groundBelow(r.centerx, r.bottom - 4, room.solids, room.floor_y), x = y < room.floor_y - 4 ? r.centerx : bag_spot(room, r.centerx + g.player.facing * 50); // on the ledge he stands on, or beside him: its line shows at once
  room.props.push(skullDrop(x, y, key)); g.sfx('pickup'); g.toast(`A skull lies here: ${SK(key).name}`);
});
on('input', (g, c) => { if (c === 'KeyL' && g.skulls.length < 2 && !g.player.dead) { g.toast('You have no second skull yet'); g.sfx('deny'); } return undefined; });
