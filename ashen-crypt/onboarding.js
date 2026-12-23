// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-12-01
// Onboarding: contextual in-world hints during the player's first runs, so a new player learns by
// doing instead of reading the controls line. One small keycap card at a time, top-centre, fading
// in and out. A hint is marked learned the moment the player performs the action (shown or not),
// times out gracefully, and is retried a few times before it gives up. Progress is saved in
// localStorage 'ashen-crypt-onboarding'; learned hints never repeat.
// Read-only toward gameplay: no rng(), no writes to player/enemy/run state. Hooks: runStart,
// update, actionStart, playerHurt, input (never consumes), drawHud (above the HUD, below pause).
// Reset: ?onboarding=1 in the address (clears progress, shows even for veterans), ?onboarding=0
// turns it off, or set CONFIG.ob_reset to 1 at runtime. Loads after perf.js; reads tune/W/H only
// inside handlers.
'use strict';

Object.assign(CONFIG, {
  ob_enabled: { value: 1, min: 0, max: 1, step: 1 },          // 0 = never show hints
  ob_force: { value: 0, min: 0, max: 1, step: 1 },            // 1 = show unlearned hints even past ob_max_runs
  ob_reset: { value: 0, min: 0, max: 1, step: 1 },            // set to 1: forget all learned hints (snaps back to 0)
  ob_max_runs: { value: 3, min: 1, max: 10, step: 1 },        // hints only while META.runs < this (finished runs)
  ob_start_delay: { value: 1.2, min: 0, max: 5, step: 0.1 },  // s into a run before the first hint
  ob_gap: { value: 0.9, min: 0.2, max: 4, step: 0.1 },        // s of quiet between two hints
  ob_timeout: { value: 9, min: 3, max: 30, step: 0.5 },       // s a hint stays up when not performed
  ob_retry: { value: 14, min: 2, max: 60, step: 1 },          // s before a timed-out hint may return
  ob_max_shows: { value: 3, min: 1, max: 6, step: 1 },        // timeouts before a hint gives up for good
  ob_linger: { value: 1.5, min: 0.2, max: 5, step: 0.1 },     // s a contextual hint stays after its context ends
  ob_fade: { value: 0.28, min: 0.05, max: 1, step: 0.01 },    // s fade in / out
  ob_done_hold: { value: 0.7, min: 0.2, max: 2, step: 0.05 }, // s the gold "learned" flash lasts
  ob_move_dist: { value: 140, min: 20, max: 600, step: 10 },  // px walked to learn moving
  ob_near_range: { value: 380, min: 100, max: 900, step: 10 },  // px: an enemy this close cues attack / air slash / special
  ob_threat_range: { value: 460, min: 100, max: 900, step: 10 }, // px: an enemy winding up this close cues dodge
  ob_hurt_memory: { value: 3, min: 0.5, max: 10, step: 0.5 }, // s after taking damage the dodge hint is cued
  ob_flask_frac: { value: 0.6, min: 0.1, max: 0.95, step: 0.05 }, // HP fraction below which the flask hint is cued
  ob_card_y: { value: 178, min: 80, max: 460, step: 2 },      // view y of the card centre (960x540)
  ob_card_alpha: { value: 225, min: 80, max: 255, step: 5 },  // card backing opacity
});

const OB_KEY = 'ashen-crypt-onboarding';
/** Hint order = priority order. */
const OB_IDS = ['move', 'jump', 'attack', 'crouch', 'dodge', 'air', 'flask', 'interact', 'special', 'skills', 'empower', 'swap'];
const OB_URL = (() => { try { return new URLSearchParams(location.search).get('onboarding'); } catch (e) { return null; } })();

function ob_load() {
  try {
    const s = window.localStorage && localStorage.getItem(OB_KEY);
    const o = s && JSON.parse(s);
    if (o && Array.isArray(o.done)) return o.done.filter(id => OB_IDS.includes(id));
  } catch (e) { /* no storage: hints every run */ }
  return [];
}
function ob_save() {
  try { if (window.localStorage) localStorage.setItem(OB_KEY, JSON.stringify({ v: 1, done: [...OB.done], complete: OB.done.size >= OB_IDS.length })); } catch (e) { /* ignore */ }
}
function ob_clear() {
  OB.done.clear();
  try { if (window.localStorage) localStorage.removeItem(OB_KEY); } catch (e) { /* ignore */ }
}

/** Module state. done persists; everything else is per run (ob_resetRun). */
const OB = { done: new Set(ob_load()), force: false, off: false, on: false };
if (OB_URL === '1') { ob_clear(); OB.force = true; }
else if (OB_URL === '0') OB.off = true;

function ob_resetRun() {
  Object.assign(OB, {
    t: 0, cur: null, curT: 0, a: 0, lostT: 0, gap: 0, out: null, shows: {}, retry: {},
    hurtT: 0, moved: 0, wasGround: true, swung: false, skIdx: -1, skLen: 0,
  });
}
ob_resetRun();

function ob_active() {
  if (OB.off || !tune.ob_enabled || OB.done.size >= OB_IDS.length) return false;
  if (OB.force || tune.ob_force) return true;
  const runs = typeof META === 'object' && META ? META.runs || 0 : 0;
  return runs < tune.ob_max_runs;
}

// ---------------------------------------------------------------- context helpers (read-only)
function ob_near(g, p, range) {
  for (const e of g.enemies) {
    if (e.alive && e.rect && Math.abs(e.rect.centerx - p.rect.centerx) < range && Math.abs(e.rect.centery - p.rect.centery) < 220) return true;
  }
  return false;
}
function ob_threat(g, p) {
  for (const e of g.enemies) {
    if (e.alive && e.rect && typeof e.state === 'string' && e.state.indexOf('windup') >= 0 &&
      Math.abs(e.rect.centerx - p.rect.centerx) < tune.ob_threat_range && Math.abs(e.rect.centery - p.rect.centery) < 260) return true;
  }
  return false;
}
/** The special can fire: its cooldown is over. Never pipes canSpecial (it plays a deny sound). */
function ob_specialReady(g, p) {
  return p.specialCd <= 0;
}

// ---------------------------------------------------------------- the hints
// keys: keycaps; text: the line; sub: muted aside. when(g,p): context cue. keep(g,p): the context
// still holds (false for ob_linger s hides it). urgent: may replace a non-urgent card at once.
const OB_HINTS = {
  move: { keys: ['A', 'D'], text: 'Move', when: () => true },
  jump: { after: ['move'], when: () => true, label: (g, p) => ({ keys: ['SPACE'], text: 'Jump', sub: p.skull.jumps > 1 ? 'again in mid-air to double jump' : 'hold to jump higher' }) },
  crouch: { keys: ['S'], text: 'Hold to crouch', sub: 'arrows pass over you', after: ['attack'], when: (g, p) => g.enemies.some(e => e.alive && e.kind === 'archer' && Math.abs(e.rect.centerx - p.rect.centerx) < 500) },
  attack: {
    after: ['jump'],
    label: () => OB.swung ? { keys: ['J', 'J', 'J'], text: 'Strike three times', sub: 'down, up, thrust; then catch your breath' } : { keys: ['J'], text: 'Attack' },
    when: (g, p) => ob_near(g, p, tune.ob_near_range) || g.kills > 0,
  },
  dodge: {
    keys: ['K'], text: 'Dodge roll', sub: 'roll through a blow as it lands', after: ['move'], urgent: true,
    when: (g, p) => ob_threat(g, p) || OB.hurtT > 0,
    keep: (g, p) => ob_near(g, p, tune.ob_threat_range),
  },
  air: {
    keys: ['J'], text: 'in mid-air: slash downward', sub: 'a hit bounces you up', after: ['attack'],
    when: (g, p) => ob_near(g, p, tune.ob_near_range),
    keep: (g, p) => ob_near(g, p, tune.ob_near_range),
  },
  flask: {
    keys: ['E'], text: 'Drink an Ember Flask', sub: 'heals; stand still on the ground', after: ['move'], urgent: true,
    when: (g, p) => p.hp > 0 && p.hp < p.maxHp * tune.ob_flask_frac && p.flasks > 0,
    keep: (g, p) => p.hp < p.maxHp * tune.ob_flask_frac && p.flasks > 0,
  },
  interact: {
    keys: ['F'], text: 'Interact', sub: 'shrines, bonfires, skulls, caches', after: ['move'],
    when: g => !!g.interactable(),
    keep: g => !!g.interactable(),
  },
  special: {
    after: ['attack'],
    label: (g, p) => ({ keys: ['U'], text: p.skull.sp_name || 'Special', sub: 'free to use, ready again every few seconds' }),
    when: (g, p) => ob_specialReady(g, p) && ob_near(g, p, tune.ob_near_range * 1.5),
    keep: (g, p) => ob_specialReady(g, p),
  },
  skills: { // the worn skull's other skills, on their own keys
    after: ['special'],
    label: (g, p) => { const l = [1, 2, 3].filter(i => p.skillAt(i)); return { keys: l.map(i => ['', 'I', 'O', 'SKILL4'][i]), text: l.length === 1 ? p.skillAt(l[0]).name : 'More skills', sub: 'each one waits on its own' }; },
    when: (g, p) => !!p.skillAt(1) && ob_near(g, p, tune.ob_near_range * 1.5),
    keep: (g, p) => !!p.skillAt(1),
  },
  empower: {
    after: ['special'],
    label: (g, p) => ({ keys: ['R'], text: EMPOWER[p.skull.key] ? EMPOWER[p.skull.key].name : 'Empower', sub: 'your Ember is kindled: empower the skull for a while' }),
    when: (g, p) => em_ready(g, p) && ob_near(g, p, tune.ob_near_range * 1.5),
    keep: (g, p) => em_ready(g, p),
  },
  swap: {
    keys: ['L'], text: 'Swap skull', sub: 'right after a hit, it charges Resonance', after: ['move'],
    when: g => g.skulls.length > 1 && g.kills > 0,
  },
};
function ob_label(id, g) {
  const h = OB_HINTS[id];
  return h.label ? h.label(g, g.player) : { keys: h.keys, text: h.text, sub: h.sub };
}

// ---------------------------------------------------------------- learning and scheduling
/** The player performed id: learned for good. */
function ob_done(id, g) {
  if (OB.done.has(id)) return;
  OB.done.add(id); ob_save();
  if (OB.cur === id) ob_hide(g, true);
}
function ob_hide(g, ok) {
  if (!OB.cur) return;
  OB.out = { label: ob_label(OB.cur, g), t: 0, a: OB.a, ok: !!ok };
  OB.cur = null; OB.curT = 0; OB.a = 0; OB.lostT = 0;
  OB.gap = Math.max(OB.gap, tune.ob_gap + (ok ? tune.ob_done_hold : 0));
}
function ob_show(id) { OB.cur = id; OB.curT = 0; OB.a = 0; OB.lostT = 0; }
function ob_ready(id, g, p) {
  if (OB.done.has(id) || (OB.retry[id] || 0) > 0) return false;
  const h = OB_HINTS[id];
  if (h.after && !h.after.every(a => OB.done.has(a))) return false;
  return !!h.when(g, p);
}

/** Watches what the player does (read-only) and learns hints from it. */
function ob_observe(g, p, dt) {
  // move: distance walked under the player's own control
  if (p.action === null && p.hurtT <= 0) OB.moved += Math.abs(p.vel.x) * dt;
  if (OB.moved >= tune.ob_move_dist) ob_done('move', g);
  // jump: left the ground going up by choice (not knockback, not a pogo)
  if (OB.wasGround && !p.onGround && p.vel.y < 0 && p.action === null && p.hurtT <= 0) ob_done('jump', g);
  OB.wasGround = p.onGround;
  if (p.crouching) ob_done('crouch', g);
  // attack chain and air slash
  if (p.action === 'attack') {
    if (p.airAtk) ob_done('air', g);
    else { OB.swung = true; if (p.comboStep === 2) ob_done('attack', g); }
  }
  // skull swap: the held index changed while the count stayed (a pickup changes both)
  if (g.skulls.length > 1 && g.skulls.length === OB.skLen && g.skullIdx !== OB.skIdx) ob_done('swap', g);
  OB.skIdx = g.skullIdx; OB.skLen = g.skulls.length;
}

function ob_tick(g, dt) {
  if (tune.ob_reset) { CONFIG.ob_reset.value = 0; ob_clear(); OB.force = true; ob_resetRun(); OB.on = ob_active(); }
  if (OB.out && (OB.out.t += dt) > (OB.out.ok ? tune.ob_done_hold : tune.ob_fade)) OB.out = null;
  if (!OB.on) return;
  const p = g.player; if (!p) return;
  OB.t += dt; OB.hurtT = Math.max(0, OB.hurtT - dt); OB.gap = Math.max(0, OB.gap - dt);
  for (const id in OB.retry) OB.retry[id] = Math.max(0, OB.retry[id] - dt);
  if (g.mode !== 'play' || p.dead) { if (OB.cur) ob_hide(g, false); return; }
  ob_observe(g, p, dt);
  if (OB.done.size >= OB_IDS.length) { OB.on = false; return; }
  if (OB.cur) {
    const id = OB.cur, h = OB_HINTS[id];
    OB.curT += dt; OB.a = Math.min(1, OB.a + dt / tune.ob_fade);
    OB.lostT = h.keep && !h.keep(g, p) ? OB.lostT + dt : 0;
    if (OB.curT >= tune.ob_timeout || OB.lostT >= tune.ob_linger) {
      OB.shows[id] = (OB.shows[id] || 0) + 1; OB.retry[id] = tune.ob_retry;
      ob_hide(g, false);
      if (OB.shows[id] >= tune.ob_max_shows) ob_done(id, g); // gave up: never nag
      return;
    }
    if (!h.urgent) { // an urgent cue (an incoming blow, low health) replaces a calm hint at once
      for (const u of OB_IDS) if (OB_HINTS[u].urgent && ob_ready(u, g, p)) { ob_hide(g, false); OB.gap = 0; ob_show(u); return; }
    }
    return;
  }
  if (OB.t < tune.ob_start_delay || OB.gap > 0 || g.trans) return;
  for (const id of OB_IDS) if (ob_ready(id, g, p)) { ob_show(id); return; }
}

// ---------------------------------------------------------------- hooks
on('runStart', g => { ob_resetRun(); OB.on = ob_active(); OB.skIdx = g.skullIdx; OB.skLen = g.skulls.length; });
on('update', (g, dt) => ob_tick(g, dt));
on('actionStart', (p, name) => {
  if (!OB.on || !p || !p.game || p.game.player !== p) return;
  if (name === 'dodge') ob_done('dodge', p.game);
  else if (name === 'heal') ob_done('flask', p.game);
  else if (name === 'special') ob_done(p.skillId ? 'skills' : 'special', p.game);
});
on('playerHurt', p => { if (OB.on) OB.hurtT = tune.ob_hurt_memory; });
on('input', (g, code) => { // observe only: never consumes the key
  if (OB.on && code === 'KeyF' && g.mode === 'play' && g.interactable()) ob_done('interact', g);
  return undefined;
});

// ---------------------------------------------------------------- drawing (view coords 960x540)
const OB_KEYFONT = 'bold 12px ' + SANS, OB_FONT = 'bold 15px ' + SANS, OB_SUBFONT = 'bold 13px ' + SANS;
/** Keycap labels as the player sees them: the hint's default key letters become the key bound
 *  now (keyLabelFor, ashen-crypt-run.html) or, after gamepad input, the pad button (padLabelFor); the two
 *  move keys both read LS on a pad, so a repeat of a different source key collapses to one cap. */
function ob_caps(keys) {
  const pad = typeof padLast !== 'undefined' && padLast, out = [];
  let prev = null;
  for (const k of keys) {
    const code = k === 'SPACE' ? 'Space' : k === 'SKILL4' ? 'Skill4' : /^[A-Z]$/.test(k) ? 'Key' + k : null;
    let l = k;
    if (code && pad && typeof padLabelFor === 'function') l = padLabelFor(code) || k;
    else if (code && typeof keyLabelFor === 'function') l = keyLabelFor(code);
    if (prev && prev.l === l && prev.k !== k) continue;
    out.push(l); prev = { k, l };
  }
  return out;
}
function ob_keyW(k) { return Math.max(18, artTextW(k, OB_KEYFONT) + 10); }
/** One hint card: dark pill, iron rim, ember diamond, keycaps, the line and a muted aside.
 *  k: 0..1 visibility. ok: the learned flash (gold rim, filled diamond, a small tick). */
function ob_card(lb, k, ok, okT) {
  if (k <= 0.01) return;
  const e = k * k * (3 - 2 * k), a = 255 * e;
  const cx = 960 / 2, y = Math.round((typeof UC === 'object' && UI.ready ? UC.hint : tune.ob_card_y) + (1 - e) * (ok ? -6 : 8));
  const caps = ob_caps(lb.keys);
  let kw = 0; for (const key of caps) kw += ob_keyW(key) + 4;
  const tw = artTextW(lb.text, OB_FONT), sw = lb.sub ? artTextW(lb.sub, OB_SUBFONT) : 0;
  const w = Math.round(30 + kw + 6 + tw + (lb.sub ? 26 + sw : 0) + 18), h = 34;
  const x0 = Math.round(cx - w / 2);
  const gold = PAL.GOLD;
  if (ok) glowAdd(cx, y, w * 0.45, [90, 64, 16], 0.7 * e);
  rect(PAL.BLACK, x0 + 2, y - h / 2 + 4, w, h, 0, h / 2, a * 0.4);
  rect(ART_UI.ink, x0, y - h / 2, w, h, 0, h / 2, tune.ob_card_alpha * e);
  rect(ok ? gold : ART_UI.iron, x0, y - h / 2, w, h, ok ? 2 : 1.5, h / 2, a);
  rect([255, 255, 255], x0 + 3, y - h / 2 + 3, w - 6, h - 6, 1, h / 2 - 3, a * 0.05);
  // ember diamond (filled gold with a tick once learned)
  const dx = x0 + 17;
  poly(ok ? gold : PAL.EMBER, [[dx, y - 6], [dx + 6, y], [dx, y + 6], [dx - 6, y]], ok ? 0 : 1.5, a);
  if (ok) lines(ART_UI.ink, false, [[dx - 3, y], [dx - 1, y + 2.5], [dx + 3, y - 2.5]], 1.6, a);
  let x = x0 + 30;
  caps.forEach(key => { x += artKeycap(x, y, key, a) + 4; });
  x += 6;
  artText(lb.text, OB_FONT, ok ? [255, 236, 196] : PAL.TEXT, x, y, a, 'left');
  x += tw;
  if (lb.sub) {
    x += 13; circle(PAL.MUTED, x, y + 1, 1.5, 0, a * 0.8); x += 13;
    artText(lb.sub, OB_SUBFONT, PAL.MUTED, x, y, a, 'left');
  }
}
on('drawHud', g => {
  if (g.mode !== 'play' || !g.player) return;
  if (g.enemies && g.enemies.some(e => e.state === 'intro')) return; // a boss title card owns the top of the screen
  if (OB.out) {
    const o = OB.out;
    const k = o.ok ? o.a * (1 - Math.max(0, (o.t - tune.ob_done_hold * 0.45) / (tune.ob_done_hold * 0.55))) : o.a * (1 - o.t / tune.ob_fade);
    ob_card(o.label, Math.max(0, Math.min(1, k)), o.ok, o.t);
  }
  if (OB.on && OB.cur && !OB.out) ob_card(ob_label(OB.cur, g), OB.a, false, 0);
});
