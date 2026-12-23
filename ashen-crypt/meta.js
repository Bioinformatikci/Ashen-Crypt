// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-11-18
'use strict';
// Run structure and persistent meta-progression: Candles (run lives), the run-end screen,
// Embers + save (localStorage 'ashen-crypt-save'), the Antechamber hub with Ember Shrines and the
// Skull Ossuary, and the Bonfire Offering altar. Shared: META, addEmbers(g, n), metaUnlocked(key).

// ---------------------------------------------------------------- save
const META_KEY = 'ashen-crypt-save';
const META_BASE_SKULLS = ['wanderer', 'shade', 'warden'];
/** Ember Shrines in the Antechamber: key -> META.shrines[key]; max tiers; world x. */
const META_SHRINES = [
  { key: 'flask', name: 'Shrine of the Flask', short: '+1 Flask charge', max: 2, x: 400 },
  { key: 'candle', name: 'Shrine of the Wick', short: '+1 Starting Candle', max: 2, x: 580 },
  { key: 'vigor', name: 'Shrine of Marrow', short: () => `+${Math.round(tune.meta_vigor_pct * 100)}% Max HP`, max: 3, x: 760 },
];
function meta_default() {
  return { version: 1, embers: 0, unlockedSkulls: [], shrines: { flask: 0, candle: 0, vigor: 0 }, bestDepth: 0, runs: 0, wins: 0, v06: { unlocked: [], armory: {}, pity: 0 } };
}
function meta_num(v, d) { v = Number(v); return Number.isFinite(v) && v >= 0 ? Math.floor(v) : d; }
function meta_load() {
  const d = meta_default();
  try {
    const s = window.localStorage && localStorage.getItem(META_KEY);
    if (s) {
      const o = JSON.parse(s);
      if (o && typeof o === 'object') {
        d.embers = meta_num(o.embers, 0); d.bestDepth = meta_num(o.bestDepth, 0);
        d.runs = meta_num(o.runs, 0); d.wins = meta_num(o.wins, 0);
        if (Array.isArray(o.unlockedSkulls)) d.unlockedSkulls = o.unlockedSkulls.filter(k => typeof k === 'string');
        if (o.v06 && typeof o.v06 === 'object') { // v0.6 block: unknown shapes fall back to defaults
          if (Array.isArray(o.v06.unlocked)) d.v06.unlocked = o.v06.unlocked.filter(k => typeof k === 'string');
          if (o.v06.armory && typeof o.v06.armory === 'object' && !Array.isArray(o.v06.armory)) {
            for (const k of Object.keys(o.v06.armory)) { const n = meta_num(o.v06.armory[k], -1); if (n >= 0) d.v06.armory[k] = n; }
          }
          d.v06.pity = meta_num(o.v06.pity, 0);
        }
        if (o.shrines && typeof o.shrines === 'object') {
          for (const sh of META_SHRINES) d.shrines[sh.key] = Math.min(sh.max, meta_num(o.shrines[sh.key], 0));
        }
      }
    }
  } catch (e) { /* no storage: play without a save */ }
  return d;
}
/** The persistent save (shared). */
const META = meta_load();
// Dev views for checks (players never type these): ?embers=N, ?shrines=flask,candle,vigor, ?candles=N. Not saved.
const META_DEV = (() => { try { return new URLSearchParams(location.search); } catch (e) { return null; } })();
if (META_DEV && META_DEV.get('embers') !== null) META.embers = meta_num(META_DEV.get('embers'), META.embers);
if (META_DEV && META_DEV.get('shrines')) META_DEV.get('shrines').split(',').forEach((v, i) => { const sh = META_SHRINES[i]; if (sh) META.shrines[sh.key] = Math.min(sh.max, meta_num(v, 0)); });
let meta_snap = null; // the real save, kept aside while a developer run plays with a copy
/** Called as a run starts: a developer run changes META freely; the next run (or a normal one) gets the real save back. */
function meta_devSwap(dev) {
  if (meta_snap) { Object.assign(META, JSON.parse(meta_snap)); meta_snap = null; }
  if (dev) meta_snap = JSON.stringify(META);
}
function meta_save() {
  if (meta_snap) return;
  try { if (window.localStorage) localStorage.setItem(META_KEY, JSON.stringify(META)); } catch (e) { /* ignore */ }
}
/** Add n Embers to the save (and to this run's tally when g is given), then save. Shared. */
function addEmbers(g, n) {
  n = Math.max(0, Math.floor(n || 0));
  META.embers += n;
  if (g) g.meta_earned = (g.meta_earned || 0) + n;
  meta_save();
  return META.embers;
}
/** True when the skull is part of the permanent pool. Shared. */
function metaUnlocked(key) { return META_BASE_SKULLS.includes(key) || META.unlockedSkulls.includes(key); }
function meta_unlock(key) { if (!metaUnlocked(key)) { META.unlockedSkulls.push(key); meta_save(); return true; } return false; }
function meta_cost(tier) { return [tune.meta_cost_1, tune.meta_cost_2, tune.meta_cost_3][Math.min(2, tier)]; }
function meta_shortName(sh) { return typeof sh.short === 'function' ? sh.short() : sh.short; }

// ---------------------------------------------------------------- effects of the shrines
on('flaskCharges', v => v + (META.shrines.flask || 0));
on('maxHp', v => v * (1 + (META.shrines.vigor || 0) * tune.meta_vigor_pct));
on('skullAvailable', (v, key) => {
  if (!v || META_BASE_SKULLS.includes(key) || metaUnlocked(key)) return undefined;
  return rng() < tune.meta_locked_skull_chance; // still seen sometimes, so new content shows up
});

// ---------------------------------------------------------------- run state
on('runStart', g => {
  g.meta_maxCandles = tune.meta_candles + (META.shrines.candle || 0);
  g.meta_candles = g.meta_maxCandles;
  if (META_DEV && META_DEV.get('candles') !== null) g.meta_candles = Math.min(g.meta_maxCandles, meta_num(META_DEV.get('candles'), g.meta_candles));
  g.meta_snuffT = -1; g.meta_snuffIdx = -1; g.meta_relightT = -1; g.meta_relightIdx = -1;
  g.meta_deathPending = false; g.meta_ended = false; g.meta_endT = 0; g.meta_award = null;
  g.meta_earned = 0; g.meta_offered = 0; g.meta_bosses = 0; g.meta_roomsCleared = 0;
  g.meta_prevEcho = null; g.meta_prevRoom = null; g.meta_prevSouls = 0;
  // Draw what must sit above the core's dead/victory overlays (instance-level, no core edit).
  const prevDraw = g.draw.bind(g);
  g.draw = function () { prevDraw(); meta_drawAfter(this); };
});
on('playerTakeDamage', (dmg, p) => (p && p.game && p.game.room && p.game.room.kind === 'boss' ? dmg * tune.boss_dmg : undefined));
on('playerDied', g => { g.meta_deathPending = true; }); // resolved next step, after every other handler
on('enemyKilled', (g, en) => { if (en && en.boss_name) g.meta_bosses = (g.meta_bosses || 0) + 1; });
on('update', (g, dt) => {
  if (g.meta_maxCandles === undefined) return;
  const p = g.player;
  if (g.meta_deathPending) {
    g.meta_deathPending = false;
    if (g.mode === 'dead') {
      // A boss sends the hero back to the bonfire once, and costs no candle; a second fall to the same boss ends the run.
      const boss = g.room && g.room.kind === 'boss' && !g.room.cleared;
      g.meta_bossFall = boss;
      if (boss) {
        const fell = g.meta_bossFell || (g.meta_bossFell = {});
        g.meta_snuffIdx = -1;
        if (fell[g.depth]) meta_endRun(g, false); else {
          fell[g.depth] = true; // back to this floor's bonfire, rested there or not
          for (let i = g.roomIdx; i >= g.checkpoint; i--) if (g.rooms[i] && g.rooms[i].kind === 'rest') { g.checkpoint = i; break; }
        }
      } else if (g.meta_candles > 0) { g.meta_candles--; g.meta_snuffIdx = g.meta_candles; g.meta_snuffT = 0; }
      else meta_endRun(g, false);
    }
  }
  if (g.meta_snuffT >= 0) g.meta_snuffT += dt;
  if (g.meta_relightT >= 0) { g.meta_relightT += dt; if (g.meta_relightT > 2) g.meta_relightT = -1; }
  // Ash Echo reclaimed: the core nulls g.echo and adds its souls in the same step.
  if (g.meta_prevEcho && !g.echo && g.room === g.meta_prevRoom && g.souls > g.meta_prevSouls && !p.dead) {
    if (g.meta_candles < g.meta_maxCandles) {
      g.meta_relightIdx = g.meta_candles; g.meta_candles++; g.meta_relightT = 0;
      if (g.meta_snuffIdx === g.meta_relightIdx) g.meta_snuffT = -1;
      g.floaters.add('A CANDLE REKINDLES', p.rect.centerx, p.rect.top - 56, PAL.EMBER, 1.8);
      g.particles.burst(p.rect.centerx, p.rect.top, PAL.EMBER, 18, 160, 0.8, 3, 100);
      g.sfx('candle_relight');
    }
  }
  g.meta_prevEcho = g.echo; g.meta_prevRoom = g.room; g.meta_prevSouls = g.souls;
  const r = g.room;
  if (r && r.cleared && r.spawns && r.spawns.length && !r.meta_counted) { r.meta_counted = true; g.meta_roomsCleared++; }
});

/** Embers for this run: floors reached, bosses killed, souls held. Awarded once. */
function meta_award(g, won) {
  if (g.meta_award) return g.meta_award;
  const floors = tune.meta_embers_floor * g.depth, bosses = tune.meta_embers_boss * (g.meta_bosses || 0);
  const souls = Math.floor(g.souls / Math.max(1, tune.meta_souls_per_ember));
  const offered = g.meta_earned || 0;
  addEmbers(g, floors + bosses + souls);
  META.runs++; if (won) META.wins++;
  META.bestDepth = Math.max(META.bestDepth, g.depth);
  meta_save();
  g.meta_award = { floors, bosses, souls, offered, total: floors + bosses + souls + offered };
  return g.meta_award;
}
function meta_endRun(g, won) {
  g.meta_ended = true; g.meta_endT = 0; meta_award(g, won);
  g.mode = 'runEnd'; g.sfx('run_end');
}

MODES.runEnd = {
  input(g, pressed) {
    for (const c of pressed) if (c === 'Enter' && g.meta_endT > 1.5) return 'title';
    return null;
  },
  update(g, dt) { g.meta_endT += dt; },
  draw(g) {
    const t = g.meta_endT, a = g.meta_award || { floors: 0, bosses: 0, souls: 0, offered: 0, total: 0 };
    g.overlay(Math.min(225, t * 220));
    if (t < 0.4) return;
    const k = clamp01((t - 0.4) / 0.6);
    glowAdd(W / 2, 108, 220, [60, 20, 10], 0.8 * k);
    textC('THE LAST CANDLE GUTTERS OUT', 'bold 44px ' + SERIF, PAL.BLOOD, W / 2, 104, 255 * k);
    textC('The crypt keeps what it burns.', 'italic 18px ' + SERIF, PAL.MUTED, W / 2, 142, 255 * k);
    meta_drawSummary(g, a, k, 0);
  },
};
/** Stats + embers panel used by the run-end screen. */
function meta_drawSummary(g, a, k, oy) {
  const panel = new R(W / 2 - 260, 170 + oy, 520, 290);
  rectR(PAL.UI_PANEL, panel, 0, 10, 235 * k); rectR(scaleCol(PAL.EMBER, 0.6), panel, 2, 10, 255 * k);
  const rows = [['Floor reached', `${g.depth}  ·  ${floorName(g.depth)}`], ['Rooms cleared', String(g.meta_roomsCleared || 0)],
    ['Enemies slain', String(g.kills || 0)], ['Souls held', String(g.souls || 0)], ['Deaths', String(g.deaths || 0)]];
  rows.forEach(([l, v], i) => {
    const y = panel.y + 30 + i * 27;
    textC(l, '17px ' + SERIF, PAL.MUTED, panel.x + 34, y, 255 * k, 'left');
    textC(v, 'bold 17px ' + SERIF, PAL.TEXT, panel.right - 34, y, 255 * k, 'right');
  });
  const dy = panel.y + 30 + 5 * 27 - 6;
  line(scaleCol(PAL.EMBER, 0.45), [panel.x + 30, dy], [panel.right - 30, dy], 1, 255 * k);
  const parts = [`Floors +${a.floors}`, `Bosses +${a.bosses}`, `Souls +${a.souls}`];
  if (a.offered) parts.push(`Offerings ${a.offered}`);
  textC(parts.join('   ·   '), '15px ' + SANS, PAL.MUTED, W / 2, dy + 22, 255 * k);
  const pulse = 0.85 + 0.15 * Math.sin(g.time * 3);
  glowAdd(W / 2, dy + 62, 90 * pulse, [90, 40, 12], 0.9 * k);
  textC(`+${a.total} EMBERS`, 'bold 32px ' + SERIF, PAL.GOLD, W / 2, dy + 60, 255 * k);
  textC(`Embers banked: ${META.embers}   ·   Best depth ${META.bestDepth}   ·   Runs ${META.runs}`, '15px ' + SANS, PAL.MUTED, W / 2, dy + 96, 255 * k);
  if (g.meta_endT > 1.5 && Math.trunc(g.time * 2) % 2 === 0) textC('Press ENTER to continue', '17px ' + SERIF, PAL.TEXT, W / 2, 500, 255 * k);
}

/** Drawn after the core frame: candle state on the death screen, embers on victory. */
function meta_drawAfter(g) {
  if (g.trans) return;
  if (g.mode === 'dead' && g.deadT > 1.0) {
    const n = g.meta_maxCandles, k = clamp01((g.deadT - 1.0) / 0.5), gap = 40, x0 = W / 2 - (n - 1) * gap / 2, by = H / 2 + 138;
    G.save(); G.globalAlpha = k;
    for (let i = 0; i < n; i++) {
      const lit = i < g.meta_candles, smoke = i === g.meta_snuffIdx ? g.meta_snuffT : -1;
      meta_drawCandle(x0 + i * gap, by, lit, g.time, i * 3 + 1, 1.9, smoke);
    }
    G.restore();
    const c = g.meta_candles;
    const msg = g.meta_bossFall ? 'The bonfire takes you back once. Fall to this foe again and the run ends.' : c > 0 ? c === 1 ? 'One candle still burns' : `${c} candles still burn` : 'No candles remain. The next death ends the run.';
    textC(msg, '17px ' + SERIF, c > 0 && !g.meta_bossFall ? PAL.TEXT : PAL.EMBER, W / 2, by + 26, 255 * k);
  } else if (g.mode === 'victory') {
    const a = meta_award(g, true);
    if (g.victoryT > 2.2) {
      const k = clamp01((g.victoryT - 2.2) / 0.6);
      textC(`+${a.total} Embers earned   (Floors +${a.floors} · Bosses +${a.bosses} · Souls +${a.souls}${a.offered ? ' · Offerings +' + a.offered : ''})`, '20px ' + SERIF, PAL.GOLD, W / 2, H / 2 + 104, 255 * k);
      textC(`Embers banked: ${META.embers}   ·   Victories ${META.wins}`, '15px ' + SANS, PAL.MUTED, W / 2, H / 2 + 134, 255 * k);
    }
  }
}

// ---------------------------------------------------------------- candles (art)
/** Wax pillar candle standing on (x, by). lit: flame; smokeT >= 0: seconds since snuffed. */
function meta_drawCandle(x, by, lit, t, seed, k = 1, smokeT = -1) {
  const w = 6 * k, h = (lit ? 15 : 9) * k + (hh(seed) * 3 - 1.5) * k;
  const top = by - h;
  ellipse([24, 20, 30], x - w * 1.1, by - 2 * k, w * 2.2, 4 * k);
  const wax = lit ? [214, 198, 164] : [150, 140, 124];
  rect(wax, x - w / 2, top, w, h);
  rect(scaleCol(wax, 0.72), x + w / 2 - 2 * k, top, 2 * k, h);
  rect(scaleCol(wax, 1.12), x - w / 2, top + 1, Math.max(1, k), h * 0.7);
  ellipse(scaleCol(wax, 1.08), x - w / 2, top - 1.5 * k, w, 3 * k);
  rect(scaleCol(wax, 1.05), x - w / 2 + 0.5 * k, top, 1.6 * k, (3 + hh(seed + 9) * 5) * k, 0, k); // drip
  rect(scaleCol(wax, 1.05), x + w / 2 - 2.4 * k, top, 1.4 * k, (2 + hh(seed + 4) * 3) * k, 0, k);
  line([36, 28, 26], [x, top], [x + 0.5 * k, top - 3 * k], Math.max(1, k * 0.8));
  if (lit) {
    const flick = 0.85 + 0.1 * Math.sin(t * 12 + seed) + 0.05 * Math.sin(t * 27 + seed * 2);
    glowAdd(x, top - 6 * k, 26 * k * flick, [110, 52, 16], 0.9);
    glowAdd(x, top - 5 * k, 9 * k * flick, [160, 90, 30], 1);
    _flame([x, top - 1.5 * k], 5 * k, 12 * k * flick, t, seed);
  } else {
    circle([255, 120, 50], x + 0.5 * k, top - 3 * k, Math.max(1, 0.8 * k), 0, smokeT >= 0 && smokeT < 1.2 ? 220 * (1 - smokeT / 1.2) : 40);
    const life = smokeT >= 0 ? Math.max(0, 1 - smokeT / 2.5) : 0.25;
    for (let i = 0; i < 5; i++) {
      const p = ((t * 0.5 + i / 5 + hh(seed) * 0.3) % 1);
      const sx = x + Math.sin(t * 2.2 + i * 1.7 + seed) * (1 + p * 4) * k;
      const sy = top - 4 * k - p * 18 * k;
      circle([150, 140, 160], sx, sy, Math.max(1, (0.8 + p * 1.8) * k), 0, 120 * life * (1 - p));
    }
  }
}
on('drawHud', g => {
  if (g.meta_maxCandles === undefined) return;
  const n = g.meta_maxCandles;
  for (let i = 0; i < n; i++) {
    const x = 30 + i * 18, by = 120;
    if (i === g.meta_relightIdx && g.meta_relightT >= 0) glowAdd(x, by - 14, 30 * (1 - g.meta_relightT / 2), [150, 80, 20], 1);
    meta_drawCandle(x, by, i < g.meta_candles, g.time, i * 3 + 1, 1, i === g.meta_snuffIdx ? g.meta_snuffT : -1);
  }
});

// ---------------------------------------------------------------- the Antechamber (hub)
on('floorPlan', (kinds, depth) => {
  if (depth !== 1 || kinds.includes('hub')) return undefined;
  const k = kinds.slice();
  if (k[0] === 'rest') k[0] = 'hub'; else k.unshift('hub');
  return k;
});
// The run starts beside the way out; the shrines wait behind for those who bring Embers.
on('roomEnter', (g, room) => {
  if (room.kind !== 'hub') return;
  const p = g.player; p.place(Math.min(tune.hub_start_x, room.width - 200), p.rect.y); g.cam = Math.max(0, Math.min(room.width - W, p.rect.centerx - W / 2));
});
ROOM_KINDS.hub = {
  mapColor: PAL.VOID,
  width: () => 1400,
  setup(room) {
    room.cleared = true; room.spawns = [];
    room.torches = [[120, 210], [300, 200], [860, 200], [1180, 210]];
    room.platforms = [];
    room.props.push(meta_hubDecor(room), meta_loreStone(205));
    for (const sh of META_SHRINES) room.props.push(meta_shrineProp(sh));
    room.props.push(meta_ossuaryProp(1035));
  },
};

/** Background set dressing: banners, inscription, the embers plaque, hanging cage, chains, floor candles. */
function meta_hubDecor(room) {
  return {
    draw(cam, time) {
      const fy = room.floor_y;
      // v0.6.1 hub dressing (durum §3): the sealed way in, the votive rack of the dead, the hearth sigil
      meta_drawSealedGate(44 - cam, fy, time);
      meta_drawVotive(1035 - cam, 148, time);
      meta_drawHearthSigil(580 - cam, fy, time);
      // wall niches with bones behind everything
      for (const nx of [1190]) meta_drawNiche(nx - cam, fy - 150, time);
      for (const bx of [490, 670]) meta_drawBanner(bx - cam, 40, 160, time, bx);
      // carved inscription
      const ix = 580 - cam;
      if (ix > -300 && ix < W + 300) {
        const slab = typeof sh_slab === 'function' && sh_slab(ix - 236, 220, 472, 44); // painted stone (sprites_hub.js)
        if (!slab) { rect([30, 24, 38], ix - 230, 222, 460, 40, 0, 4, 170); rect(PAL.STONE, ix - 230, 222, 460, 40, 2, 4, 200); }
        textC('WHAT THE CRYPT BURNS, IT KEEPS', 'bold 22px ' + SERIF, [18, 14, 24], ix + 1, 243);
        textC('WHAT THE CRYPT BURNS, IT KEEPS', 'bold 22px ' + SERIF, slab ? [186, 168, 214] : PAL.STONE_LIGHT, ix, 242, 230);
        // embers plaque (hidden while the lore stone's words are up: they share the space)
        if (!(run && run.player && Math.abs(run.player.rect.centerx - 205) < 200)) {
        const pulse = 0.85 + 0.15 * Math.sin(time * 2.4);
        glowAdd(ix, 300, 110 * pulse, [70, 30, 10], 0.8);
        if (!slab || !sh_slab(ix - 98, 275, 196, 52)) { rect([26, 20, 30], ix - 92, 278, 184, 46, 0, 6); rect(scaleCol(PAL.EMBER, 0.55), ix - 92, 278, 184, 46, 2, 6); }
        for (const sx of [-80, 80]) { circle(PAL.EMBER, ix + sx, 301, 3); glowAdd(ix + sx, 301, 14, [140, 60, 20], 1); }
        textC('EMBERS', 'bold 13px ' + SANS, slab ? [206, 190, 226] : PAL.MUTED, ix - 30, 301);
        textC(String(META.embers), 'bold 26px ' + SERIF, PAL.GOLD, ix + 28, 302);
        }
      }
      meta_drawCage(300 - cam, 0, 150, time);
      for (const [cx, len] of [[935, 120], [1110, 80]]) meta_drawChain(cx - cam, 0, len, time, cx);
      meta_drawFloorCandles(cam, fy, time);
    },
  };
}
/** Candle clusters on the hub floor. */
function meta_drawFloorCandles(cam, fy, time) {
  for (const [x0, n] of [[150, 4], [880, 3], [1120, 4], [1250, 3]]) {
    for (let i = 0; i < n; i++) {
      const x = x0 + i * 11 + hh(x0 + i) * 6 - cam;
      if (x > -20 && x < W + 20) meta_drawCandle(x, fy + 1, true, time, x0 + i * 5, 0.8 + hh(x0 * 3 + i) * 0.5);
    }
  }
}
/** The sealed way in at the hub's left wall: a pointed stone arch, portcullis, crossed chains, crimson seal. */
function meta_drawSealedGate(x, fy, time) {
  if (x < -120 || x > W + 120) return;
  const top = fy - 214, w = 84, frame = [34, 28, 48], frameL = [58, 50, 84], voidC = [12, 9, 20];
  const arch = (g, x0, ww, ys) => { const rise = ww * 0.85; g.moveTo(x0, ys); g.quadraticCurveTo(x0, ys - rise * 0.55, x0 + ww / 2, ys - rise); g.quadraticCurveTo(x0 + ww, ys - rise * 0.55, x0 + ww, ys); };
  G.beginPath(); arch(G, x - w / 2 - 12, w + 24, top + 70); G.lineTo(x + w / 2 + 12, fy); G.lineTo(x - w / 2 - 12, fy); G.closePath(); G.fillStyle = rgb(frame); G.fill();
  G.beginPath(); arch(G, x - w / 2, w, top + 72); G.lineTo(x + w / 2, fy); G.lineTo(x - w / 2, fy); G.closePath(); G.fillStyle = rgb(voidC); G.fill();
  G.beginPath(); arch(G, x - w / 2 - 12, w + 24, top + 70); G.strokeStyle = rgb(frameL); G.lineWidth = 1.5; G.stroke();
  for (let yy = top + 86; yy < fy - 8; yy += 26) { line(frameL, [x - w / 2 - 12, yy], [x - w / 2 - 2, yy], 1); line(frameL, [x + w / 2 + 2, yy], [x + w / 2 + 12, yy], 1); }
  // portcullis: bars and cross rails, sunk in the dark
  for (let bx = x - w / 2 + 8; bx < x + w / 2 - 2; bx += 13) line(PAL.IRON, [bx, top + 30], [bx, fy - 2], 3);
  for (const yy of [top + 92, top + 150, fy - 24]) line(PAL.IRON, [x - w / 2 + 2, yy], [x + w / 2 - 2, yy], 3);
  for (let bx = x - w / 2 + 8; bx < x + w / 2 - 2; bx += 13) poly(PAL.IRON, [[bx - 3, fy - 2], [bx + 3, fy - 2], [bx, fy + 4]]);
  // crossed iron bands and the crimson seal holding them
  const cy = top + 120;
  for (const s of [-1, 1]) { line(PAL.IRON, [x - s * (w / 2 - 2), cy - 38], [x + s * (w / 2 - 2), cy + 38], 4); line(PAL.IRON_LIGHT, [x - s * (w / 2 - 2), cy - 40], [x + s * (w / 2 - 2), cy + 36], 1, 120); }
  const pulse = 0.75 + 0.25 * Math.sin(time * 1.7);
  circle(ART_CRIMSON_D, x, cy, 15); circle(ART_CRIMSON, x, cy, 12); circle(ART_GOLD_D, x, cy, 12, 1.5);
  poly(scaleCol(PAL.EMBER, 0.55 + 0.25 * pulse), [[x - 4, cy + 5], [x, cy - 7], [x + 4, cy + 5]]);
  glowAdd(x, cy, 24 * pulse, [70, 24, 8], 0.7);
  // fallen stones at the foot
  for (const [dx, r] of [[-34, 7], [-24, 5], [30, 6]]) poly(frame, [[x + dx - r, fy], [x + dx - r * 0.5, fy - r], [x + dx + r * 0.6, fy - r * 0.8], [x + dx + r, fy]]);
}
/** The votive rack of the dead: three stone shelves of small candles, some snuffed (each death snuffs one). */
function meta_drawVotive(x, y, time) {
  if (x < -90 || x > W + 90) return;
  const w = 118, back = [30, 24, 42], edge = [62, 54, 90], shelf = [44, 37, 62];
  poly(back, [[x - w / 2, y + 86], [x - w / 2, y + 14], [x, y - 14], [x + w / 2, y + 14], [x + w / 2, y + 86]]);
  lines(edge, true, [[x - w / 2, y + 86], [x - w / 2, y + 14], [x, y - 14], [x + w / 2, y + 14], [x + w / 2, y + 86]], 1);
  circle(ART_GOLD_D, x, y + 6, 5, 1.5); circle(scaleCol(PAL.EMBER, 0.5), x, y + 6, 1.5);
  [[7, 34], [6, 58], [5, 82]].forEach(([n, sy], row) => {
    rect(shelf, x - w / 2 + 4, y + sy, w - 8, 4); line(edge, [x - w / 2 + 4, y + sy], [x + w / 2 - 4, y + sy], 1);
    for (let i = 0; i < n; i++) {
      const cx = x + (i - (n - 1) / 2) * 14 + (row % 2) * 2, seed = 401 + row * 17 + i * 5;
      meta_drawCandle(cx, y + sy, hh(seed) > 0.42, time, seed, 0.5);
    }
  });
  rect(back, x - w / 2 - 4, y + 86, w + 8, 6); line(edge, [x - w / 2 - 4, y + 86], [x + w / 2 + 4, y + 86], 1);
}
/** A worn ember sigil set into the floor under the Embers plaque; it breathes slowly. */
function meta_drawHearthSigil(x, fy, time) {
  if (x < -90 || x > W + 90) return;
  const p = 0.5 + 0.5 * Math.sin(time * 1.1), a = 60 + 50 * p, col = lerpCol([120, 50, 18], PAL.EMBER, 0.35 * p);
  G.save(); G.globalCompositeOperation = 'lighter';
  ellipse(col, x - 70, fy + 1, 140, 8, 1.5, a);
  ellipse(col, x - 44, fy + 2, 88, 5, 1, a * 0.8);
  for (let i = 0; i < 8; i++) { const ang = i * Math.PI / 4, ex = x + Math.cos(ang) * 58, ey = fy + 5 + Math.sin(ang) * 3; rect(col, Math.trunc(ex) - 1, Math.trunc(ey) - 1, 3, 2, 0, 0, a); }
  G.restore();
}
function meta_drawNiche(x, y, time) {
  if (x < -80 || x > W + 80) return;
  rect([24, 20, 30], x - 34, y, 68, 90, 0, 0);
  ellipse([24, 20, 30], x - 34, y - 30, 68, 60);
  arc(PAL.STONE_LIGHT, x - 36, y - 32, 72, 64, 0, Math.PI, 2);
  line(PAL.STONE_LIGHT, [x - 35, y], [x - 35, y + 90], 2); line(PAL.STONE, [x + 34, y], [x + 34, y + 90], 2);
  // stacked skulls and long bones
  for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) drawSkullIcon(x - 18 + i * 18, y + 60 - r * 22, 'wanderer', scaleCol(PAL.BONE_DARK, 0.75 - r * 0.15), 1, 6);
  for (let i = 0; i < 4; i++) line(scaleCol(PAL.BONE_DARK, 0.6), [x - 28, y + 78 + i * 3], [x + 28, y + 76 + i * 3], 3, undefined, 'round');
}
function meta_drawBanner(x, y, h, time, seed) {
  if (x < -60 || x > W + 60) return;
  const w = 46, sway = Math.sin(time * 0.8 + seed) * 3;
  line(PAL.IRON_LIGHT, [x - w / 2 - 6, y], [x + w / 2 + 6, y], 4);
  const pts = [[x - w / 2, y], [x + w / 2, y]];
  const n = 6;
  for (let i = 0; i <= n; i++) {
    const fx = x + w / 2 - (w * i) / n, cut = (i % 2 === 0 ? 0 : 14) + hh(seed + i) * 18;
    pts.push([fx + sway * (1 - i / n), y + h - cut]);
  }
  poly(ART_CRIMSON, pts); poly(ART_GOLD_D, pts, 2); // bible crimson banner with brass edge
  // ember rune: a ring with a flame
  const cy = y + 56;
  circle(scaleCol(PAL.EMBER, 0.55), x + sway * 0.4, cy, 13, 2);
  poly(scaleCol(PAL.EMBER, 0.7), [[x - 5 + sway * 0.4, cy + 6], [x + sway * 0.4, cy - 9], [x + 5 + sway * 0.4, cy + 6]]);
}
function meta_drawChain(x, y0, len, time, seed) {
  if (x < -40 || x > W + 40) return;
  const ang = Math.sin(time * 0.7 + seed) * 0.03;
  for (let d = 0; d < len; d += 9) {
    const px = x + Math.sin(ang) * d, py = y0 + Math.cos(ang) * d;
    ellipse(PAL.IRON, px - 3, py, 6, 10, 2);
  }
  const ex = x + Math.sin(ang) * len, ey = y0 + Math.cos(ang) * len;
  arc(PAL.IRON_LIGHT, ex - 7, ey, 14, 16, Math.PI, Math.PI * 2, 3); // hook
}
/** Hanging gibbet cage with remains, swaying slowly. */
function meta_drawCage(x, y0, len, time) {
  if (x < -80 || x > W + 80) return;
  const ang = Math.sin(time * 0.9) * 0.05;
  for (let d = 0; d < len; d += 9) ellipse(PAL.IRON, x + Math.sin(ang) * d - 3, y0 + d, 6, 10, 2);
  const cx = x + Math.sin(ang) * len, top = y0 + len;
  G.save(); G.translate(cx, top); G.rotate(-ang);
  const w = 46, h = 70;
  rect([20, 16, 26], -w / 2, 10, w, h, 0, 0, 160);
  // remains: a slumped skeleton
  drawSkullIcon(-6, 52, 'wanderer', PAL.BONE_DARK, 1, 8);
  for (let i = 0; i < 3; i++) line(PAL.BONE_DARK, [-12, 64 + i * 5], [6, 66 + i * 5], 2);
  line(PAL.BONE_DARK, [-2, 60], [-2, 78], 2);
  line(PAL.BONE_DARK, [6, 66], [30, 90], 2); line(PAL.BONE_DARK, [30, 90], [28, 104], 2); // arm through the bars
  circle(PAL.BONE_DARK, 28, 106, 2);
  // bars
  arc(PAL.IRON_LIGHT, -w / 2, -4, w, 30, 0, Math.PI, 3);
  for (let i = 0; i <= 5; i++) { const bx = -w / 2 + (w * i) / 5; line(i === 0 || i === 5 ? PAL.IRON_LIGHT : PAL.IRON, [bx, 11], [bx, 10 + h], 2); }
  rect(PAL.IRON_LIGHT, -w / 2 - 3, 8, w + 6, 4); rect(PAL.IRON_LIGHT, -w / 2 - 3, 10 + h - 2, w + 6, 5);
  rect(PAL.IRON, -w / 2 - 3, 10 + h * 0.5, w + 6, 3);
  circle(PAL.IRON_LIGHT, 0, -5, 4, 2);
  G.restore();
}

/** The carved tombstone that tells the story, standing on fy. */
function meta_drawTombstone(sx, fy) {
  ellipse([24, 20, 30], sx - 46, fy - 6, 92, 12);
  rect(PAL.STONE, sx - 34, fy - 74, 68, 74);
  ellipse(PAL.STONE, sx - 34, fy - 104, 68, 62);
  rect(PAL.STONE_LIGHT, sx - 34, fy - 74, 4, 74); arc(PAL.STONE_LIGHT, sx - 34, fy - 104, 68, 62, Math.PI * 0.5, Math.PI, 3);
  rect(scaleCol(PAL.STONE, 0.75), sx + 28, fy - 74, 6, 74);
  // carved skull relief and text lines
  drawSkullIcon(sx, fy - 82, 'wanderer', scaleCol(PAL.STONE_LIGHT, 1.1), 1, 9);
  for (let i = 0; i < 4; i++) { const lw = 40 - (i % 2) * 10; line([40, 34, 48], [sx - lw / 2, fy - 56 + i * 10], [sx + lw / 2, fy - 56 + i * 10], 2); }
  line([40, 34, 48], [sx + 10, fy - 30], [sx + 18, fy - 14], 1); // crack
  // moss/ash at the foot
  for (let i = 0; i < 9; i++) line(PAL.MUTED, [sx - 30 + i * 7, fy], [sx - 29 + i * 7, fy - 3 - hh(i + 40) * 6], 1);
}
function meta_loreStone(x) {
  return {
    draw(cam, time) {
      const g = run, fy = FLOOR_Y, sx = x - cam;
      if (sx < -120 || sx > W + 120) return;
      meta_drawTombstone(sx, fy);
      // the intro, when close
      if (g && g.player && g.room && g.room.kind === 'hub') {
        const d = Math.abs(g.player.rect.centerx - x);
        const k = clamp01((240 - d) / 90);
        if (k > 0) {
          const half = 16 + artTextW('The crypt keeps what it burns. Each death snuffs a candle;', 'italic 16px ' + SERIF) / 2, tx = Math.max(half, Math.min(W - half, sx + 40)); // wide enough for the pixel font
          G.save(); G.translate(tx, 318); G.scale(1, 0.24); // soft dark behind the words, so they read over the gate
          const gr = G.createRadialGradient(0, 0, 60, 0, 0, 290); gr.addColorStop(0, `rgba(8,5,18,${0.8 * k})`); gr.addColorStop(0.6, `rgba(8,5,18,${0.62 * k})`); gr.addColorStop(1, 'rgba(8,5,18,0)');
          G.fillStyle = gr; G.fillRect(-290, -290, 580, 580); G.restore();
          textC('The crypt keeps what it burns. Each death snuffs a candle;', 'italic 16px ' + SERIF, PAL.TEXT, tx, 318, 235 * k);
          textC('when the last goes dark, only your Embers return here.', 'italic 16px ' + SERIF, PAL.TEXT, tx, 342, 235 * k);
        }
      }
    },
  };
}

/** One Ember Shrine: carved stone stele with a glowing rune and tier marks. */
function meta_shrineProp(sh) {
  const rr = new R(sh.x - 30, FLOOR_Y - 104, 60, 104);
  return {
    rect: rr,
    meta_flash: 0,
    get active() { return META.embers >= meta_cost(META.shrines[sh.key] || 0) && (META.shrines[sh.key] || 0) < sh.max; }, // asks only when you can pay
    update(g, dt) { this.meta_flash = Math.max(0, this.meta_flash - dt); },
    interact: {
      prompt() {
        const tier = META.shrines[sh.key] || 0;
        if (tier >= sh.max) return `${sh.name}  ·  ${meta_shortName(sh)}  ·  fully kindled`;
        const cost = meta_cost(tier);
        return `F  Kindle ${meta_shortName(sh)}  (${cost} Embers  ·  you have ${META.embers})`;
      },
      use: g => meta_kindle(g, sh, rr),
    },
    draw(cam, time) {
      const near = run && run.player && run.player.rect.colliderect(rr.inflate(60, 20));
      meta_drawShrine(rr.move(-cam, 0), sh, META.shrines[sh.key] || 0, time, near, this.meta_flash);
    },
  };
}
function meta_kindle(g, sh, rr) {
  const tier = META.shrines[sh.key] || 0;
  if (tier >= sh.max) { g.toast('This shrine is fully kindled'); return; }
  const cost = meta_cost(tier);
  if (META.embers < cost) { g.sfx('deny'); g.toast(`The shrine needs ${cost} Embers`); return; }
  const p = g.player, oldMax = p.maxHp;
  META.embers -= cost; META.shrines[sh.key] = tier + 1; meta_save();
  if (sh.key === 'flask') p.flasks = Math.min(p.maxFlasks, p.flasks + 1);
  else if (sh.key === 'candle') { g.meta_maxCandles++; g.meta_candles++; g.meta_relightIdx = g.meta_candles - 1; g.meta_relightT = 0; }
  else if (sh.key === 'vigor') p.hp = Math.min(p.maxHp, p.hp + (p.maxHp - oldMax));
  const prop = g.room.props.find(o => o.rect === rr); if (prop) prop.meta_flash = 0.8;
  g.particles.burst(rr.centerx, rr.y + 40, PAL.EMBER, 34, 240, 0.9, 3, 200);
  g.particles.burst(rr.centerx, rr.y + 40, PAL.GOLD, 14, 160, 0.7, 2, 100);
  g.floaters.add(`-${cost} Embers`, rr.centerx, rr.y - 20, PAL.GOLD, 1.3);
  g.addShake(4); g.sfx('kindle'); g.toast(`${meta_shortName(sh)} kindled`);
}
function meta_drawShrine(r, sh, tier, time, near, flash) {
  if (r.right < -60 || r.left > W + 60) return;
  const cx = r.centerx, by = r.bottom, lit = tier > 0, full = tier >= sh.max;
  const pulse = 0.75 + 0.25 * Math.sin(time * 2.2 + sh.x);
  const glowK = (lit ? 0.6 + 0.4 * tier / sh.max : 0.25) * pulse + (near ? 0.25 : 0) + flash;
  glowAdd(cx, by - 60, 90 * (0.8 + 0.2 * pulse), [60, 26, 10], Math.min(1, 0.4 + glowK * 0.5));
  // steps
  ellipse([22, 18, 28], cx - 44, by - 6, 88, 12);
  rect([58, 52, 66], cx - 38, by - 14, 76, 14); rect(PAL.STONE_LIGHT, cx - 38, by - 14, 76, 3);
  rect([66, 58, 74], cx - 32, by - 24, 64, 11); rect(PAL.STONE_LIGHT, cx - 32, by - 24, 64, 2);
  // stele with pointed cap
  const top = r.y + 14;
  poly(PAL.STONE, [[cx - 24, by - 24], [cx - 24, top + 18], [cx, top], [cx + 24, top + 18], [cx + 24, by - 24]]);
  poly(scaleCol(PAL.STONE, 0.78), [[cx + 16, by - 24], [cx + 16, top + 12], [cx + 24, top + 18], [cx + 24, by - 24]]);
  lines(PAL.STONE_LIGHT, false, [[cx - 24, by - 24], [cx - 24, top + 18], [cx, top]], 2);
  // carved frame
  rect([44, 38, 52], cx - 16, top + 24, 32, 44, 2, 3);
  line([44, 38, 52], [cx - 10, top + 76], [cx - 14, top + 84], 1); // crack
  // rune
  const rc = lit || near ? lerpCol([120, 60, 40], PAL.EMBER, Math.min(1, glowK)) : [126, 92, 84];
  if (lit || near) glowAdd(cx, top + 46, 30, scaleCol([150, 70, 20], Math.min(1, glowK)), 1);
  meta_drawRune(sh.key, cx, top + 46, rc);
  // tier marks: small ember diamonds
  for (let i = 0; i < sh.max; i++) {
    const tx = cx - (sh.max - 1) * 7 + i * 14, ty = by - 18;
    const on = i < tier;
    poly(on ? PAL.EMBER : [46, 40, 52], [[tx, ty - 4], [tx + 4, ty], [tx, ty + 4], [tx - 4, ty]]);
    if (on) glowAdd(tx, ty, 10, [140, 60, 20], 1);
  }
  // brazier cup on top burns once kindled
  rect(PAL.IRON, cx - 9, top - 6, 18, 6, 0, 2); line(PAL.IRON_LIGHT, [cx - 10, top - 6], [cx + 10, top - 6], 2);
  if (lit) {
    const fl = 0.9 + 0.1 * Math.sin(time * 11 + sh.x);
    glowAdd(cx, top - 14, 40, [110, 50, 16], 0.9);
    _flame([cx, top - 6], 10 + tier * 2, (12 + tier * 5) * fl * (full ? 1.2 : 1), time, sh.x);
  } else {
    for (let i = 0; i < 3; i++) circle([90, 50, 40], cx - 4 + i * 4, top - 7, 2);
  }
}
function meta_drawRune(key, x, y, c) {
  if (key === 'flask') {
    circle(c, x, y + 4, 8, 2);
    line(c, [x - 3, y - 4], [x - 3, y - 12], 2); line(c, [x + 3, y - 4], [x + 3, y - 12], 2);
    line(c, [x - 5, y - 12], [x + 5, y - 12], 2); line(c, [x - 5, y + 4], [x + 5, y + 4], 1);
  } else if (key === 'candle') {
    rect(c, x - 4, y - 2, 8, 16, 2);
    poly(c, [[x - 3, y - 5], [x, y - 15], [x + 3, y - 5]]);
    line(c, [x - 9, y + 14], [x + 9, y + 14], 2);
  } else {
    line(c, [x, y - 14], [x, y + 14], 2);
    for (let i = 0; i < 3; i++) {
      const yy = y - 8 + i * 8, ww = 11 - i * 2;
      arc(c, x - ww, yy - 2, ww * 2, 12, Math.PI * 0.15, Math.PI * 0.85, 2);
    }
  }
}

/** Skull Ossuary: a carved wall of niches, one per skull, lit when kindled. */
function meta_ossuaryProp(x) {
  const rr = new R(x - 75, FLOOR_Y - 150, 150, 150);
  return {
    rect: rr, active: false, // shows itself; nothing to press
    interact: {
      prompt() {
        const keys = Object.keys(TABLES.skulls), n = keys.filter(metaUnlocked).length;
        return `F  Ossuary  ·  ${n} of ${keys.length} skulls kindled`;
      },
      use(g) {
        const locked = Object.keys(TABLES.skulls).filter(k => !metaUnlocked(k));
        g.toast(locked.length ? 'Offer a skull at a bonfire to kindle it' : 'Every skull is kindled');
      },
    },
    draw(cam, time) {
      const r = rr.move(-cam, 0);
      if (r.right < -40 || r.left > W + 40) return;
      const keys = Object.keys(TABLES.skulls).slice(0, 12);
      if (typeof sh_drawOssuary === 'function' && sh_drawOssuary(r, keys, time)) return; // painted wall (sprites_hub.js)
      const cols = 3, rows = Math.max(1, Math.ceil(keys.length / cols));
      const cellH = Math.min(36, Math.floor((r.h - 40) / rows));
      ellipse([22, 18, 28], r.x - 10, r.bottom - 6, r.w + 20, 12);
      rect(PAL.STONE, r.x, r.y + 20, r.w, r.h - 20);
      ellipse(PAL.STONE, r.x, r.y - 6, r.w, 54);
      rect(PAL.STONE_LIGHT, r.x, r.y + 20, 4, r.h - 20);
      rect(scaleCol(PAL.STONE, 0.76), r.right - 6, r.y + 20, 6, r.h - 20);
      arc(PAL.STONE_LIGHT, r.x, r.y - 6, r.w, 54, Math.PI * 0.35, Math.PI, 3);
      textC('OSSUARY', 'bold 13px ' + SERIF, [34, 28, 40], r.centerx + 1, r.y + 9);
      textC('OSSUARY', 'bold 13px ' + SERIF, PAL.STONE_LIGHT, r.centerx, r.y + 8);
      const gx = r.x + 12, gy = r.y + 26, cw = (r.w - 24) / cols;
      keys.forEach((k, i) => {
        const c = i % cols, rw = Math.floor(i / cols);
        const nx = gx + c * cw, ny = gy + rw * cellH;
        rect([22, 18, 28], nx + 3, ny + 2, cw - 6, cellH - 4, 0, 6);
        const s = TABLES.skulls[k], on = metaUnlocked(k);
        if (on) glowAdd(nx + cw / 2, ny + cellH / 2, 22, scaleCol(s.color || PAL.BONE, 0.35), 0.8 + 0.2 * Math.sin(time * 2 + i));
        drawSkullIcon(nx + cw / 2, ny + cellH / 2, k, on ? (s.color || PAL.BONE) : [70, 64, 78], 1, Math.min(10, cellH * 0.3));
        if (!on) { // unkindled: veiled in ash
          rect([22, 18, 28], nx + 3, ny + 2, cw - 6, cellH - 4, 0, 6, 200);
          for (let j = 0; j < 3; j++) line([90, 82, 98], [nx + 8 + j * 9, ny + cellH - 7], [nx + 14 + j * 9, ny + 6], 1, 120);
        }
      });
      for (let i = 0; i < 6; i++) line(scaleCol(PAL.BONE_DARK, 0.55), [r.x + 10 + i * 4, r.bottom - 4 - i % 2 * 3], [r.x + 40 + i * 6, r.bottom - 6], 3, undefined, 'round');
    },
  };
}

// ash drifting through the Antechamber
on('drawFront', (g, cam) => {
  if (!g.room || g.room.kind !== 'hub') return;
  const t = g.time, wd = g.room.width;
  for (let i = 0; i < 70; i++) {
    const sp = 10 + hh(i * 7) * 22;
    const y = (hh(i * 3 + 1) * 600 + t * sp) % 600 - 30;
    let x = (hh(i * 5 + 2) * wd + Math.sin(t * 0.6 + i) * 22 + t * 6) % wd;
    x -= cam;
    if (x < -5 || x > W + 5) continue;
    const ember = i % 9 === 0;
    const sz = ember ? 2 : 1 + hh(i) * 2;
    rect(ember ? [255, 140, 70] : [150, 140, 160], x, y, sz, sz, 0, 0, ember ? 200 : 80 + hh(i + 11) * 80);
  }
});

// ---------------------------------------------------------------- Bonfire Offering
on('roomEnter', (g, room) => {
  if (room.kind !== 'rest' || !room.bonfire || room.meta_altar) return;
  room.meta_altar = true;
  const rr = new R(room.bonfire.right + 110, FLOOR_Y - 40, 34, 40);
  room.props.push({
    rect: rr,
    get active() { return !!(run && run.skulls && run.skulls.length >= 2 && run.mode === 'play'); },
    interact: {
      prompt(gg) {
        const s = SK(gg.skulls[gg.skullIdx]), fresh = !metaUnlocked(s.key);
        if (gg.time < (room.meta_sureT || 0)) return `F  Again to burn the ${s.name} skull`;
        return `F  Offer the ${s.name} skull to the flame  (+${tune.meta_offer_embers} Embers${fresh ? ', kindled forever' : ''})`;
      },
      use(gg) { if (gg.time < (room.meta_sureT || 0)) { room.meta_sureT = 0; meta_offer(gg, rr); } else room.meta_sureT = gg.time + 3; }, // asks twice: the skull is gone for the run
    },
    draw(cam, time) { meta_drawAltar(rr.move(-cam, 0), time, !!(run && run.skulls && run.skulls.length >= 2)); },
  });
});
function meta_offer(g, rr) {
  if (g.skulls.length < 2) return;
  const key = g.skulls[g.skullIdx], s = SK(key);
  g.skulls.splice(g.skullIdx, 1); g.skullIdx = 0;
  const fresh = meta_unlock(key);
  addEmbers(g, tune.meta_offer_embers);
  g.particles.burst(rr.centerx, rr.y, s.color || PAL.BONE, 30, 260, 1.0, 3, 300);
  g.particles.burst(rr.centerx, rr.y, PAL.EMBER, 30, 200, 1.0, 3, -60);
  g.floaters.add(`+${tune.meta_offer_embers} Embers`, rr.centerx, rr.y - 30, PAL.GOLD, 1.5);
  g.toast(fresh ? `${s.name} skull kindled in the Ossuary` : `The flame accepts the ${s.name} skull`);
  g.addShake(5); g.sfx('offering');
}
function meta_drawAltar(r, time, ready) {
  if (r.right < -40 || r.left > W + 40) return;
  const cx = r.centerx, by = r.bottom;
  ellipse([22, 18, 28], cx - 26, by - 5, 52, 10);
  // bone-stacked plinth
  rect(PAL.STONE, cx - 15, by - 30, 30, 30); rect(PAL.STONE_LIGHT, cx - 15, by - 30, 30, 3);
  rect(scaleCol(PAL.STONE, 0.75), cx + 10, by - 27, 5, 27);
  for (let i = 0; i < 3; i++) meta_bone([cx - 12, by - 20 + i * 7], [cx + 12, by - 22 + i * 7]);
  // iron offering bowl
  poly(PAL.IRON, [[cx - 18, by - 38], [cx + 18, by - 38], [cx + 11, by - 30], [cx - 11, by - 30]]);
  line(PAL.IRON_LIGHT, [cx - 19, by - 38], [cx + 19, by - 38], 2);
  const fl = 0.85 + 0.15 * Math.sin(time * 10);
  glowAdd(cx, by - 44, ready ? 60 * fl : 30, [100, 44, 14], ready ? 1 : 0.6);
  for (let i = 0; i < 4; i++) circle(lerpCol(PAL.EMBER, [120, 40, 20], hh(i)), cx - 9 + i * 6, by - 39, 2.5);
  if (ready) _flame([cx, by - 38], 14, 22 * fl, time, 7);
  drawSkullIcon(cx, by - 14, 'wanderer', scaleCol(PAL.BONE_DARK, 0.8), 1, 6);
}
function meta_bone(p1, p2) {
  line(PAL.BONE_DARK, p1, p2, 2);
  circle(PAL.BONE_DARK, p1[0], p1[1], 2); circle(PAL.BONE_DARK, p2[0], p2[1], 2);
}
