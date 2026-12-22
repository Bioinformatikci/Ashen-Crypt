// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does a separate Ember power per skull, next to a free special, make the fights richer?
// Date: 2026-12-12
'use strict';
// v0.8 empowerment (R): spends Ember for a timed, passive power of the worn skull.
//   EMPOWER[key] = { name, desc }   em_active(g, key?) -> is it running (for skull `key`)   em_ready(g, p)
//   g.em = { key, t, max, healed } or null. It belongs to the skull that lit it and sleeps while another one is worn
//   (its time keeps running). Pipes: empowerCost (cb_cost in combat.js), canEmpower, attackSpeed, wickShots, playerPoise.
// Extra damage goes through damageEnemy(..., 'echo' or 'status'): it never stuns, gives no Ember and never re-triggers this file.

const EMPOWER = {
  wanderer: { name: 'Kindled Blade', desc: 'faster swings that burn' },
  shade: { name: 'Twin Shadow', desc: 'faster; a shadow repeats your hits' },
  warden: { name: 'Iron Vigil', desc: 'half damage, never staggered' },
  wick: { name: 'Threefold Flame', desc: 'every throw splits in three' },
  hush: { name: 'Quickened Hour', desc: 'faster swings, double-damage hits' },
  gravedigger: { name: 'Restless Earth', desc: 'the thrust raises a line of spikes' },
  glasscrown: { name: 'Reign of Shards', desc: 'more damage; kills extend it' },
  millstone: { name: 'Grinding Pull', desc: 'your hits drag enemies in' },
  rotbeak: { name: 'Black Feast', desc: 'hits spread Rot and feed on it' },
  ebb: { name: 'Slack Tide', desc: 'enemies and shots near you slow' },
  cradle: { name: 'Shared Thread', desc: 'struck enemies share their wounds' },
};
const em_worn = g => g.skulls[g.skullIdx];
/** True while the empowerment runs and its skull is worn (and is `key`, when given). */
function em_active(g, key) { return !!(g && g.em && g.em.key === em_worn(g) && (!key || key === g.em.key)); }
/** True when pressing R would light the worn skull's empowerment. Silent. */
function em_ready(g, p) { return !!(g && p && !p.dead && !g.em && EMPOWER[em_worn(g)] && (g.ember || 0) >= cb_cost(p) && pipe('canEmpower', true, p)); }
/** Lights the empowerment; returns false (with a deny cue) when it cannot. */
function em_start(g) {
  const p = g.player, key = em_worn(g), cost = cb_cost(p);
  if (p.dead || !EMPOWER[key]) return false;
  if (!em_ready(g, p)) {
    g.sfx('deny');
    if (!g.em && (g.ember || 0) < cost) {
      cb_state(g).denyT = 0.45;
      g.floaters.add(`EMBER ${Math.floor(g.ember || 0)}/${cost}`, p.rect.centerx, p.rect.top - 22, [235, 120, 70], 0.75, { size: 15 });
    }
    return false;
  }
  addEmber(g, -cost);
  g.em = { key, t: tune.em_dur, max: tune.em_dur, healed: 0 };
  emit('empowerUsed', p);
  const c = SK(key).color, x = p.rect.centerx, y = p.rect.centery;
  g.sfx('resonance'); g.addTrauma(0.2);
  cb_ring(g, x, y, c, 8, 90, 0.4, 4); cb_ring(g, x, y, PAL.EMBER, 4, 56, 0.3, 2);
  g.particles.burst(x, y, c, 22, 260, 0.6, 3, -120);
  g.floaters.add(EMPOWER[key].name.toUpperCase(), x, p.rect.top - 40, c, 1.2, { size: 17, pop: true });
  return true;
}
const em_clear = g => { g.em = null; g.em_q = []; g.em_spikes = []; g.em_thr = new Map(); };
on('runStart', em_clear); on('playerDied', em_clear); on('respawn', em_clear);
on('roomEnter', g => { g.em_q = []; g.em_spikes = []; g.em_thr = new Map(); });
on('input', (g, code) => { if (code !== 'KeyR') return undefined; em_start(g); return true; });

// ---------------------------------------------------------------- powers: stats
on('attackSpeed', (v, p) => {
  const g = p.game;
  return em_active(g, 'wanderer') ? v * tune.em_wand_speed : em_active(g, 'shade') ? v * tune.em_shade_speed
    : em_active(g, 'hush') ? v * tune.em_hush_speed : undefined;
});
on('moveSpeed', (v, p) => (em_active(p.game, 'shade') ? v * tune.em_shade_move : undefined));
on('playerTakeDamage', (v, p) => (em_active(p.game, 'warden') ? v * tune.em_ward_taken : undefined));
on('playerPoise', p => (em_active(p.game, 'warden') ? true : undefined));
on('wickShots', (v, p) => (em_active(p.game, 'wick') ? [[1, -160], [tune.em_wick_side, -290], [tune.em_wick_side, -40]] : undefined));
on('playerDamage', (v, g, en) => {
  if (em_active(g, 'glasscrown')) return v * tune.em_glass_dmg;
  if (em_active(g, 'ebb')) return v * tune.em_ebb_dmg;
  if (em_active(g, 'hush') && g.player.action === 'attack' && rng() < tune.em_hush_crit) {
    if (en && en.rect) { g.particles.star(en.rect.centerx, en.rect.centery, 34, 0.14, SK('hush').color); g.sfx('resonance'); }
    return v * tune.em_hush_mult;
  }
  return undefined;
});

// ---------------------------------------------------------------- powers: on hit, on kill
on('enemyHit', (g, en, out, died, src) => {
  if (!em_active(g) || !['melee', 'projectile', 'special', 'parry'].includes(src) || en.blocked) return;
  const p = g.player, key = g.em.key;
  if (key === 'wanderer') { if (!died) st_apply(g, en, 'burn', tune.em_wand_burn, 'empower'); }
  else if (key === 'shade') { if (!died) g.em_q.push({ t: tune.em_shade_delay, en, dmg: out * tune.em_shade_copy, f: p.facing }); }
  else if (key === 'millstone') em_pull(g, en);
  else if (key === 'rotbeak') {
    if (st_get(en, 'rot') > 0 && g.em.healed < tune.em_rot_cap && p.hp < p.maxHp && !p.dead) {
      const n = Math.min(tune.em_rot_heal, tune.em_rot_cap - g.em.healed, p.maxHp - p.hp);
      g.em.healed += n; p.hp += n;
      g.particles.burst(p.rect.centerx, p.rect.centery, SK('rotbeak').color, 5, 90, 0.4, 2, -120);
    }
    if (!died) st_apply(g, en, 'rot', 1, 'empower');
  } else if (key === 'cradle') {
    for (const o of [...g.em_thr.keys()]) if (o !== en && o.alive) g.damageEnemy(o, out * tune.em_thread_share, en.rect.centerx, 'echo', { color: SK('cradle').color });
    if (!died) g.em_thr.set(en, tune.em_thread_t);
  }
});
on('enemyKilled', g => {
  if (!em_active(g, 'glasscrown')) return;
  g.em.t = Math.min(tune.em_glass_max, g.em.t + tune.em_glass_kill); g.em.max = Math.max(g.em.max, g.em.t);
});
/** Millstone: drags every light enemy near the player toward them, stopping short of touching; walls still stop them. */
function em_pull(g, hit) {
  const p = g.player; if (g.em.swing === g.time) return; // once per swing that lands
  g.em.swing = g.time;
  for (const en of g.enemies) {
    if (!en.alive || en.boss_name || !en.pos) continue;
    const dx = p.rect.centerx + p.facing * 34 - en.rect.centerx;
    if (Math.abs(dx) > tune.em_mill_r || Math.abs(en.rect.centery - p.rect.centery) > 120) continue;
    moveAndCollide(en.rect, en.pos, { x: Math.sign(dx) * Math.min(Math.abs(dx), tune.em_mill_pull), y: 0 }, 1, g.room.solids);
  }
  cb_ring(g, hit.rect.centerx, hit.rect.centery, SK('millstone').color, 60, 8, 0.25, 3);
}

// ---------------------------------------------------------------- powers: over time
on('update', (g, dt) => {
  if (!g.em_q) em_clear(g);
  g.comboWaitT = Math.max(0, (g.comboWaitT || 0) - dt);
  const p = g.player;
  if (p) { // the combo lock just ran out: a small glint says "strike again"
    if (p.comboLock > 0) g.em_locked = true;
    else if (g.em_locked) { g.em_locked = false; if (!p.dead) g.particles.star(p.rect.centerx + p.facing * 14, p.rect.centery - 4, 12, 0.12, [255, 244, 214]); }
  }
  for (const q of g.em_q) if ((q.t -= dt) <= 0 && q.en.alive) {
    const r = q.en.rect;
    g.damageEnemy(q.en, q.dmg, r.centerx - q.f * 30, 'echo', { color: SK('shade').color });
    g.particles.spray(r.centerx, r.centery, q.f > 0 ? Math.PI : 0, 0.4, 'spark', SK('shade').color, 6, 420, 0.2, 2.4, 0);
  }
  g.em_q = g.em_q.filter(q => q.t > 0);
  for (const [en, t] of g.em_thr) if (!en.alive || t <= dt) g.em_thr.delete(en); else g.em_thr.set(en, t - dt);
  for (const s of g.em_spikes) {
    s.t += dt;
    if (s.t > 0 && !s.hit) {
      s.hit = true; g.particles.burst(s.x, s.y - 6, PAL.BONE_DARK, 6, 200, 0.4, 3);
      for (const en of g.enemies) if (en.alive && !s.set.has(en) && Math.abs(en.rect.centerx - s.x) < en.rect.w / 2 + 20 && en.rect.bottom > s.y - 60 && en.rect.top < s.y) {
        s.set.add(en); g.damageEnemy(en, s.dmg, s.x, 'echo', { color: SK('gravedigger').color });
      }
    }
  }
  g.em_spikes = g.em_spikes.filter(s => s.t < 0.45);
  if (!g.em) return;
  if ((g.em.t -= dt) <= 0) { g.em = null; g.sfx('swap'); return; }
  if (!p || !em_active(g)) return;
  // Gravedigger: one line of spikes per thrust
  if (g.em.key === 'gravedigger') {
    const fin = p.action === 'attack' && !p.airAtk && p.comboStep === 2 && p.actionT >= SK(p.actionSkull).active[0] * p.atkK;
    if (fin && !g.em.spiked) {
      const set = new Set(), dmg = SK('gravedigger').dmg * p.dmgMult * tune.em_grave_dmg;
      for (let i = 1, d = 60; d <= tune.em_grave_reach; i++, d += 38) {
        const x = p.rect.centerx + p.facing * d;
        if (x < 10 || x > g.room.width - 10) break;
        g.em_spikes.push({ x, y: groundBelow(x, p.rect.bottom - 8, g.room.solids, g.room.floor_y), t: -0.045 * i, dmg, set, hit: false });
      }
      g.sfx('slam'); g.addTrauma(0.25);
    }
    g.em.spiked = fin;
  }
  // Ebb: enemies and hostile shots inside the field run at em_ebb_k
  if (g.em.key === 'ebb') {
    const R2 = tune.em_ebb_r * tune.em_ebb_r, near = (x, y) => (x - p.rect.centerx) ** 2 + (y - p.rect.centery) ** 2 < R2;
    if ((g.em.tick = (g.em.tick || 0) - dt) <= 0) {
      g.em.tick = 0.3;
      for (const en of g.enemies) if (en.alive && near(en.rect.centerx, en.rect.centery)) st_slow(g, en, 0.5, tune.em_ebb_k, 'empower');
    }
    for (const pr of g.projectiles) if (!pr.friendly && pr.pos && pr.vel && typeof pr.vel.x === 'number' && near(pr.pos.x, pr.pos.y)) {
      pr.pos.x -= pr.vel.x * dt * (1 - tune.em_ebb_k); pr.pos.y -= (pr.vel.y || 0) * dt * (1 - tune.em_ebb_k);
    }
  }
});

// ---------------------------------------------------------------- drawing
on('drawBack', (g, cam) => {
  const p = g.player; if (!p || p.dead || !em_active(g)) return;
  const c = SK(g.em.key).color, x = p.rect.centerx - cam, y = p.rect.centery, t = g.time, out = Math.min(1, g.em.t / 1.5);
  const k = out < 1 ? 0.45 + 0.55 * Math.abs(Math.sin(t * 9)) : 1; // blinks in its last second and a half
  glowAdd(x, y, 52 + 4 * Math.sin(t * 5), scaleCol(c, 0.42), 0.8 * k);
  ellipse(c, x - 24, p.rect.bottom - 4, 48, 8, 1.5, 150 * k);
  for (let i = 0; i < 7; i++) { // embers climbing off the bones
    const u = (t * (0.7 + 0.25 * hh(i)) + hh(i * 7)) % 1;
    circle(i % 2 ? c : PAL.EMBER, x + (hh(i * 3) - 0.5) * 38 + Math.sin(t * 3 + i) * 3, p.rect.bottom - u * 66, 2.1 * (1 - u), 0, 220 * (1 - u) * k);
  }
  if (g.em.key === 'ebb') { circle(c, x, y, tune.em_ebb_r, 1.5, 70 * k); circle(c, x, y, tune.em_ebb_r * (1 - (t * 0.4) % 1), 1, 40 * k); }
});
on('drawFront', (g, cam) => {
  const p = g.player; if (!p) return;
  for (const s of g.em_spikes || []) if (s.t > 0) {
    const h = 46 * Math.min(1, s.t / 0.06) * (1 - clamp01((s.t - 0.25) / 0.2)), x = s.x - cam;
    poly([40, 32, 34], [[x - 13, s.y + 2], [x - 3, s.y - h - 3], [x + 5, s.y - h * 0.6], [x + 13, s.y + 2]]);
    poly(SK('gravedigger').color, [[x - 10, s.y], [x - 3, s.y - h], [x + 2, s.y]]);
    poly([112, 88, 62], [[x - 1, s.y], [x + 5, s.y - h * 0.55], [x + 10, s.y]]);
  }
  const thr = g.em_thr ? [...g.em_thr.keys()] : [];
  for (let i = 1; i < thr.length; i++) {
    const a = thr[i - 1].rect, b = thr[i].rect, mx = (a.centerx + b.centerx) / 2 - cam, my = (a.centery + b.centery) / 2 + 12 + 3 * Math.sin(g.time * 6 + i);
    G.beginPath(); G.moveTo(a.centerx - cam, a.centery); G.quadraticCurveTo(mx, my, b.centerx - cam, b.centery);
    G.strokeStyle = rgba(SK('cradle').color, 200); G.lineWidth = 1.6; G.stroke();
  }
  if (em_active(g, 'shade') && p.action === 'attack' && !p.dead) { // the shadow, a beat behind
    const s = SK('shade'), at = Math.max(0, p.actionT - 0.05);
    G.save(); G.globalAlpha = 0.4;
    try { drawPlayer(new R(p.rect.x - cam - p.facing * 22, p.rect.y, 28, 52), p.facing, 'shade', s.color, 'attack', at, p.actionDur, s.special, s.reach, false); } finally { G.restore(); }
  }
  // the wait after a full combo: a thin bar under the feet that fills, red-tinged when pressed too early
  if (p.comboLock > 0 && p.comboLock <= tune.pc_combo_lock && !p.dead) {
    const x = p.rect.centerx - cam - 17, y = p.rect.bottom + 7, k = 1 - p.comboLock / Math.max(0.01, tune.pc_combo_lock);
    rect([12, 10, 16], x - 1, y - 1, 36, 5, 0, 2, 190);
    rect(g.comboWaitT > 0 ? [230, 80, 60] : [226, 212, 178], x, y, 34 * k, 3, 0, 1, 230);
  }
});
on('drawHud', g => { // beside the Ember gauge: key and power name; while it runs, the time left
  const p = g.player, e = EMPOWER[em_worn(g)]; if (!p || !e) return;
  const pad = typeof padLast !== 'undefined' && padLast, x = 216, y = 60, f = 'bold 13px ' + SANS;
  const act = em_active(g), ready = em_ready(g, p), lab = (pad ? padLabelFor('KeyR') : keyLabelFor('KeyR')) || 'R';
  const kw = artKeycap(x, y, lab, ready || act ? 240 : 120) + 6, c = act ? SK(g.em.key).color : ready ? PAL.GOLD : PAL.MUTED;
  artText(e.name + (act ? '  ' + g.em.t.toFixed(1) : ''), f, c, x + kw, y, 255, 'left');
  if (act) { rect([18, 14, 22], x + kw, y + 10, 96, 3, 0, 1, 220); rect(c, x + kw, y + 10, 96 * clamp01(g.em.t / g.em.max), 3, 0, 1); }
});
