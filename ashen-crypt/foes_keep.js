// PROTOTYPE - NOT FOR PRODUCTION
// Question: do ordinary fights get more interesting when the flame a dead enemy leaves behind can be taken?
// Kept flames. The memory candle of a dead enemy (room.pc_mem, px_crypt.js) burns for whoever reaches it first:
//   the hero  - touches it: the flame follows him, and his next blow lands harder;
//   the living - an enemy that walks over it wears the flame, and ITS next blow lands harder;
//   the crypt - whatever still burns when the room falls silent flies into the mouth of the door, and the crypt pays souls.
// One flame each at a time, one blow, and it dies by itself after a while. Boss rooms are left alone.
Object.assign(CONFIG, {
  fk_on: { value: 1, min: 0, max: 1, step: 1 },                 // 1 = flames can be taken
  fk_settle: { value: 0.8, min: 0, max: 3, step: 0.05 },        // s a new candle burns before anyone can take it
  fk_reach: { value: 18, min: 6, max: 60, step: 1 },            // px between feet and candle for the hero to take it
  fk_foe_reach: { value: 32, min: 6, max: 90, step: 1 },       // px for an enemy: the dead call their own a little louder
  fk_hold: { value: 7, min: 1, max: 20, step: 0.5 },            // s the flame lives on its bearer
  fk_hero_dmg: { value: 0.5, min: 0, max: 2, step: 0.05 },      // the hero's burning blow: extra damage
  fk_foe_dmg: { value: 0.5, min: 0, max: 2, step: 0.05 },       // an enemy's burning blow: extra damage
  fk_souls: { value: 4, min: 0, max: 40, step: 1 },             // souls the crypt pays per flame left to it
});
const FK_ACT = new Set(['attack', 'swing', 'bite', 'lunge', 'dive', 'cast', 'throw']); // an enemy's blow, in any of its forms
const FK_C = { hot: [255, 236, 150], mid: [255, 160, 40], low: [206, 50, 40] };
const fk_count = (g, k) => { const n = g.fk_n || (g.fk_n = {}); n[k] = (n[k] || 0) + 1; };
const fk_live = g => tune.fk_on && g.room && g.room.kind !== 'boss' && !g.room.cleared;

/** Gives en the flame (t = seconds) or takes it away (t = 0): its damage grows by a fixed amount and is given back exactly. */
function fk_bear(en, t) {
  if (t > 0 && !en.fk_t) { en.fk_add = Math.round((en._e2_buffed ? en._e2_baseDmg : en.dmg) * tune.fk_foe_dmg); en.dmg += en.fk_add; if (en._e2_buffed) en._e2_baseDmg += en.fk_add; }
  if (!t && en.fk_t) { en.dmg -= en.fk_add; if (en._e2_buffed) en._e2_baseDmg -= en.fk_add; en.fk_add = 0; en.fk_was = null; }
  en.fk_t = t;
}
/** Candle m goes out and its flame flies to `to` (anything with a rect). */
function fk_take(g, m, to, who) {
  m.fk_out = g.time; (g.fk_fx || (g.fk_fx = [])).push({ x: m.x, y: m.y - 18, to, t: 0 }); fk_count(g, who);
  if (g.particles) g.particles.burst(m.x, m.y - 16, FK_C.mid, 7, 110, 0.4, 2, -80);
  g.sfx(who === 'hero' ? 'kindle' : 'curse');
}
const fk_clear = g => { g.fk_t = 0; g.fk_fx = []; g.fk_spent = false; };
on('runStart', fk_clear); on('respawn', fk_clear);
on('roomEnter', (g, r) => { fk_clear(g); if (!r.cleared) { r.pc_clearAt = undefined; r.fk_paid = 0; for (const m of r.pc_mem || []) m.fk_out = m.fk_out || -9; } }); // a room fought again: its old candles stay dark

on('update', (g, dt) => {
  const p = g.player, r = g.room; if (!p || !r) return;
  if (g.fk_fx) { for (const f of g.fk_fx) f.t += dt; keepIf(g.fk_fx, f => f.t < 0.22); }
  if (g.fk_spent) { g.fk_spent = false; g.fk_t = 0; }                                     // the whole swing burned, then it is gone
  else if (g.fk_t > 0) g.fk_t = p.dead ? 0 : Math.max(0, g.fk_t - dt);
  for (const en of g.enemies) if (en.fk_t > 0) {
    if (FK_ACT.has(en.state)) en.fk_was = en.state;
    else if (en.fk_was) { fk_bear(en, 0); continue; }                                     // its blow has been struck, hit or miss
    if (en.fk_t - dt <= 0 && !en.fk_was) fk_bear(en, 0); else en.fk_t = Math.max(0.01, en.fk_t - dt);
  }
  for (const q of g.projectiles) if (q.fk_by === undefined) { q.fk_by = false; if (typeof q.dmg === 'number') for (const en of g.enemies) if (en.fk_t > 0 && en.dmg === q.dmg && FK_ACT.has(en.state)) q.fk_by = true; } // a bearer's shot shows its flame
  const L = r.pc_mem; if (!L || !L.length || r.kind === 'boss' || !tune.fk_on) return;
  if (r.cleared) {                                                                        // the crypt feeds, and pays for what it was left
    if (r.fk_paid === undefined) r.fk_paid = 0;
    if (r.fk_paid !== true && (r.fk_paid += dt) > tune.pc_door_wait + 0.3) {
      let n = 0; for (const m of L) if (!m.fk_out) n++;
      r.fk_paid = true; const pay = n * tune.fk_souls; if (!pay) return;
      g.souls += pay; g.sfx('souls'); fk_count(g, 'paid'); g.fk_n.crypt = (g.fk_n.crypt || 0) + n;
      g.floaters.add(`+${pay}`, r.door.centerx, r.door.y - 6, PAL.GOLD, 1.4, { size: 18 });
    }
    return;
  }
  for (const m of L) {
    if (m.fk_out || g.time - m.at < tune.fk_settle) continue;
    if (!p.dead && !(g.fk_t > 0) && Math.abs(p.rect.centerx - m.x) < tune.fk_reach && Math.abs(p.rect.bottom - m.y) < 26) {
      g.fk_t = tune.fk_hold; fk_take(g, m, p, 'hero');
      if (g.fk_n.hero <= 2) g.floaters.add('KEPT FLAME', p.rect.centerx, p.rect.top - 20, FK_C.mid, 1.1, { size: 15 });
      continue;
    }
    for (const en of g.enemies) {
      if (!en.alive || en.boss_name || en.rm_sentinel || en.fk_t > 0 || typeof en.dmg !== 'number' || FK_ACT.has(en.state) || en.state === 'pile' || en.state === 'blink' || en.state === 'hang' || en.nf_deep) continue;
      if (Math.abs(en.rect.centerx - m.x) > tune.fk_foe_reach || Math.abs(en.rect.bottom - m.y) > 26) continue;
      fk_bear(en, tune.fk_hold); fk_take(g, m, en, 'foe');
      break;
    }
  }
});

// the hero's burning blow: every body the swing meets in that step
on('enemyDamageIn', (dmg, g, en, src) => {
  if (!(g.fk_t > 0) || (src !== 'melee' && src !== 'special')) return undefined;
  if (!g.fk_spent) { g.fk_spent = true; fk_count(g, 'heroBlow'); }
  const r = en.rect; g.particles.burst(r.centerx, r.centery, FK_C.mid, 16, 260, 0.5, 3, 200); g.particles.burst(r.centerx, r.centery, FK_C.hot, 8, 180, 0.35, 2, 100);
  return dmg * (1 + tune.fk_hero_dmg);
});
on('playerHurt', (p, dmg, x) => { const g = p.game; if (g && g.enemies && g.enemies.some(e => e.fk_t > 0 && FK_ACT.has(e.state) && Math.abs(e.rect.centerx - p.rect.centerx) < 140)) fk_count(g, 'foeBlow'); });

// ---------------------------------------------------------------- what is seen
/** The room's candles: those already taken stand dark, the rest are px_crypt.js's own. */
const fk_prevMemory = pc_memory;
pc_memory = function (room, cam, time) {
  const L = room.pc_mem; if (!L || !L.some(m => m.fk_out)) return fk_prevMemory(room, cam, time);
  room.pc_mem = L.filter(m => !m.fk_out); try { fk_prevMemory(room, cam, time); } finally { room.pc_mem = L; }
  if (room.cleared && room.pc_clearAt === undefined) room.pc_clearAt = time;
  if (!pc_im()) return;
  const [, , w, h] = PC_A.memory, k = 1.5; G.save(); G.imageSmoothingEnabled = false;
  for (const m of L) {
    const x = Math.round(m.x - cam); if (!m.fk_out || pr_off(x, 40)) continue;
    pc_s('memory', x - w * k / 2, m.y + 1 - h * k, k);
    const u = time - m.fk_out; if (u < 2.5) for (let j = 0; j < 3; j++) { const s = _artMod(time * 0.6 + j / 3, 1); pr_dot([112, 100, 122], x + Math.sin(time * 2 + j * 2) * 3, m.y - h * k - s * 22, 1, 150 * (1 - s) * (1 - u / 2.5)); }
  }
  G.restore();
};
/** Where a bearer's flame stands, in art px from its feet (x forward): just over the head. */
const FK_CROWN = { hollow: [6, -36], reassembler: [6, -36], archer: [3, -38], knight: [8, -40], mourner: [2, -46], lantern: [6, -44], censer: [0, -46], bonehound: [15, -21], gnawer: [0, -17], wisp: [4, -8] };
/** A borne flame at (x, y), life t: full, then guttering in its last two seconds. */
function fk_flame(x, y, t, time, big) {
  if (t < 2 && Math.floor(time * 12) % 3 === 0) return;
  pr_fire(big ? 'torchfire' : 'candlefire', x, y, time, 1); glowAdd(x, y - 8, big ? 34 : 22, [150, 70, 20], 0.9);
  for (let i = 0; i < 4; i++) { const u = _artMod(time * 1.3 + hh(i * 5), 1); pr_dot(u < 0.4 ? FK_C.hot : u < 0.7 ? FK_C.mid : FK_C.low, x + Math.sin(time * 5 + i * 2) * 5, y - 10 - u * 24, 1, 240 * (1 - u)); }
}
on('drawFront', (g, cam) => {
  if (!pr_ok()) return; const t = g.time, p = g.player;
  for (const f of g.fk_fx || []) {                                                        // the flame leaps from the wick to its bearer
    const u = f.t / 0.22, r = f.to.rect;
    for (let i = 0; i < 6; i++) { const q = clamp01(u - i * 0.07), x = lerp(f.x, r.centerx, q) - cam, y = lerp(f.y, r.top + 4, q) - Math.sin(q * Math.PI) * 24; pr_dot(i < 2 ? FK_C.hot : i < 4 ? FK_C.mid : FK_C.low, x, y, 4 - (i >> 1)); }
  }
  if (g.fk_t > 0 && p && !p.dead) {
    const atk = p.action === 'attack' || p.action === 'special', f = p.facing >= 0 ? 1 : -1;
    fk_flame(p.rect.centerx - cam + f * (atk ? 26 : -15), p.rect.top + (atk ? 22 : 8) + Math.round(Math.sin(t * 4) * 2), g.fk_t, t, false);
  }
  for (const en of g.enemies) if (en.fk_t > 0 && en.alive) {
    const x = en.rect.centerx - cam, f = (en.facing || 1) >= 0 ? 1 : -1; if (pr_off(x, 80)) continue;
    if (FK_ACT.has(en.state) && en.state !== 'cast' && en.state !== 'throw' && !(en.t && en.t.ranged)) for (let i = 0; i < 3; i++) fk_flame(x + f * (en.rect.w / 2 + 6 + i * 16), en.rect.centery + 8 + (i & 1) * 8, 9, t + i * 0.13, i === 1); // the blow itself is on fire
    else { const e = FK_CROWN[en.kind] || [0, -42]; fk_flame(x + f * e[0] * PXF_S, (en.kind === 'wisp' ? en.rect.centery : en.rect.bottom) + e[1] * PXF_S - 3, en.fk_t, t, true); }                                // a crown: this one is dangerous
  }
  for (const q of g.projectiles) if (q.fk_by && q.rect) { const r = q.rect; fk_flame((q.pos ? q.pos.x : q.x) - cam, q.pos ? q.pos.y + 6 : q.ground_y || r.bottom, 9, t, false); }
});

// Told once per run, for a player's first runs only: whose flame it is, and that it can be lost.
on('enemyKilled', (g, en) => { if (!g.fk_told && tune.fk_on && !en.boss_name && !g.dev && typeof META !== 'undefined' && (META.runs || 0) < 3) { g.fk_told = true; g.toast('The dead leave a flame. Take it before they do'); } });
