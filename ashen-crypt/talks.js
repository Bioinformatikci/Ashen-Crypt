// PROTOTYPE - NOT FOR PRODUCTION
// Question: does a story told in short pieces, a little further each run, make players want the next boss and the next fire?
// The places for the story; the words are in story_text.js, and with none there nothing here does anything.
//   Boss talk    MODES.talk. Once a boss has made its entrance, line by line. Hero, boss and room stand still until it ends, so nobody is hurt.
//   Bonfire tale g.tk_tale { p, i, t }. While resting, told under the bonfire's own menu, which works as always. Its lines pass by themselves.
//   Song         One file per bonfire, looping while the hero rests, fading out after. While it plays the game's own music steps back.
//   Stone        In the first room, once a piece has been heard: MODES.tales reads it again.
// Which piece: the one for this run, or the closest earlier run's. Heard pieces (META.heard, 'boss:kiln:1') are not told again, unless
// marked every: true. A piece counts as heard when it begins, so one skipped or left early can be read at the stone.
// A developer game tells every piece and saves none. Reading costs no time: the game clock stands still while a piece is told or read.
// Keys: Enter / A next line. Esc / B skips a talk; Backspace / B a tale, since Esc leaves the fire.
// Check: design/v102/talk_check.js.
Object.assign(CONFIG, {
  tk_guard: { value: 0.3, min: 0, max: 1, step: 0.05 },          // s before a talk listens to keys (the hero may arrive hitting them)
  tk_tale_base: { value: 2.2, min: 0.5, max: 6, step: 0.1 },     // s a tale's box stays: this
  tk_tale_char: { value: 0.055, min: 0.01, max: 0.2, step: 0.005 }, // plus this for each letter
  tk_song_volume: { value: 1, min: 0, max: 2, step: 0.05 },      // a song's loudness, on top of the master and music volumes
  tk_song_in: { value: 2, min: 0.1, max: 8, step: 0.1 },         // s a song takes to rise
  tk_song_out: { value: 3, min: 0.1, max: 8, step: 0.1 },        // s it takes to fade once the hero stands up
});
const TK = { F: '21px ' + SERIF, ROW: 24, TALK: { x: 140, y: 26, w: 680, rows: 4 }, TALE: { x: 110, y: 412, w: 740, rows: 3 }, READ: { w: 520, rows: 12 } };
const TK_SONGS = 'assets/px/songs/';

// ---------------------------------------------------------------- the words
const tk_name = who => { const n = typeof STORY_NAMES === 'object' && STORY_NAMES ? STORY_NAMES[who] : ''; return typeof n === 'string' ? n : ''; };
/** The pieces of one place as the writer left them: kind 'boss' (key: the boss) or 'fire' (key: floor1..). */
function tk_list(kind, key) {
  const all = kind === 'boss' ? (typeof STORY_BOSS === 'object' ? STORY_BOSS : null) : typeof STORY_FIRE === 'object' ? STORY_FIRE : null;
  const at = all && all[key], l = kind === 'boss' ? at : at && at.tale; return Array.isArray(l) ? l : [];
}
/** { id, kind, key, run, every, lines: [{ who, text }] } from an entry, or null when there is nothing to say in it. */
function tk_make(kind, key, e) {
  if (!e || !(e.run >= 1) || !Array.isArray(e.lines)) return null;
  const lines = e.lines.filter(s => typeof s === 'string' && s.trim()).map(s => {
    const m = kind === 'boss' && /^\s*(boss|hero)\s*:\s*/i.exec(s); return { who: kind !== 'boss' ? '' : m && m[1].toLowerCase() === 'hero' ? 'hero' : key, text: (m ? s.slice(m[0].length) : s).trim() }; }).filter(l => l.text);
  const run_ = Math.floor(e.run); return lines.length ? { id: `${kind}:${key}:${run_}`, kind, key, run: run_, every: !!e.every, lines } : null;
}
/** The piece for this run: its own, or the closest earlier one. */
function tk_find(kind, key, lap) {
  let best = null; for (const e of tk_list(kind, key)) { const p = tk_make(kind, key, e); if (p && p.run <= lap && (!best || p.run > best.run)) best = p; } return best;
}
/** The piece to tell now, or null: nothing written, or heard before. */
function tk_due(g, kind, key) { const p = tk_find(kind, key, g.lap || 1); return p && (g.dev || p.every || !META.heard.includes(p.id)) ? p : null; }
function tk_hear(p) { if (!META.heard.includes(p.id)) { META.heard.push(p.id); meta_save(); } }
/** Every heard piece that still has words, in the order the hero meets them. */
function tk_heard() {
  const out = [], floor = p => p.kind === 'fire' ? +p.key.slice(5) * 2 : 1 + 2 * (1 + ['kiln', 'bellwarden', 'ember_root'].indexOf(p.key));
  for (const id of META.heard) { const [kind, key, n] = id.split(':'), p = tk_find(kind, key, +n); if (p && p.id === id) out.push(p); }
  return out.sort((a, b) => a.run - b.run || floor(a) - floor(b));
}

// ---------------------------------------------------------------- lines and boxes
/** s in rows no wider than w; a word wider than that is cut. */
function tk_wrap(s, w) {
  return ui_in(() => { // measured in the font it is drawn in
    const out = [''], wide = q => artTextW(q, TK.F) > w;
    for (let q of s.split(/\s+/)) {
      const last = out.length - 1, one = out[last] ? out[last] + ' ' + q : q; if (!wide(one)) { out[last] = one; continue; }
      if (out[last]) out.push('');
      while (wide(q)) { let n = q.length - 1; while (n > 1 && wide(q.slice(0, n))) n--; out[out.length - 1] = q.slice(0, n); q = q.slice(n); out.push(''); }
      out[out.length - 1] = q;
    }
    return out;
  });
}
/** A piece as boxes: [{ who, rows }]. A line that needs more rows than a box holds goes on in the next. Made once, and again if the font arrives late. */
function tk_boxes(p, B) {
  if (!p.boxes || p.font !== UI.ready) {
    p.font = UI.ready; p.boxes = [];
    for (const l of p.lines) { const r = tk_wrap(l.text, B.w - 56); for (let i = 0; i < r.length; i += B.rows) p.boxes.push({ who: l.who, rows: r.slice(i, i + B.rows) }); }
  }
  return p.boxes;
}
const tk_pad = () => typeof padLast !== 'undefined' && padLast;
/** Keys with what they do, ending at right edge x. */
function tk_keys(list, x, y, a = 255) {
  const f = 'bold 13px ' + SANS;
  for (const [k, l] of list.slice().reverse()) { x -= artTextW(l, f); artText(l, f, [206, 190, 200], x, y, a, 'left'); x -= 6; x -= artKeycap(x, y, k, a, 'right') + 18; }
}
function tk_draw(p, i, B, skip, a) {
  const all = tk_boxes(p, B), b = all[Math.min(i, all.length - 1)], hero = b.who === 'hero', col = hero ? PAL.BONE : PAL.EMBER, name = b.who && tk_name(b.who), top = name ? 50 : 20, h = top + B.rows * TK.ROW + 28;
  artPanel(B.x, B.y, B.w, h, col, a);
  if (name) artText(name, 'bold 20px ' + SERIF, lerpCol(col, PAL.WHITE, 0.25), hero ? B.x + 28 : B.x + B.w - 28, B.y + 26, a, hero ? 'left' : 'right'); // on the side the speaker stands
  b.rows.forEach((s, k) => artText(s, TK.F, PAL.TEXT, B.x + 28, B.y + top + 8 + k * TK.ROW, a, 'left'));
  artText(`${i + 1} / ${all.length}`, 'bold 13px ' + SANS, [150, 136, 150], B.x + 28, B.y + h - 20, a, 'left');
  tk_keys([[tk_pad() ? 'A' : 'ENTER', i + 1 < all.length ? 'next' : 'close'], [tk_pad() ? 'B' : skip, 'skip all']], B.x + B.w - 28, B.y + h - 20, a);
}

// ---------------------------------------------------------------- before a boss
on('roomEnter', (g, room) => {
  g.tk_wait = null; if (room.kind !== 'boss') return; const en = g.enemies.find(e => e.alive && e.boss_name), p = en && tk_due(g, 'boss', en.kind); if (p) g.tk_wait = { p, en };
});
on('update', g => { // the boss makes the usual entrance, and cannot be hurt in it; the talk stands between that and the first blow
  const u = g.tk_wait; if (!u || g.mode !== 'play' || g.trans || g.player.dead) return; if (!u.en.alive) { g.tk_wait = null; return; } if (u.en.state === 'intro') return;
  g.tk_wait = null; tk_hear(u.p); g.tk = { p: u.p, i: 0, t: 0, en: u.en }; g.mode = 'talk'; if (u.en.bs_card_t !== undefined) u.en.bs_card_t = 99; const h = g.player; h.vel.x = 0; h.action = null; h.buffered = null; h.resetCombo(); // 99: the title card, all but gone, does not stand behind the words
});
MODES.talk = {
  input(g, pressed) {
    const u = g.tk; if (!u || u.t < tune.tk_guard) return null;
    if (pressed.some(c => c === 'Escape' || c === 'PadBack' || c === 'Backspace')) u.i = Infinity; else if (pressed.includes('Enter')) u.i++; else return null;
    g.sfx('swap'); if (u.i >= tk_boxes(u.p, TK.TALK).length) { g.tk = null; g.mode = 'play'; } return null;
  },
  update(g, dt) {
    const u = g.tk; if (!u) { g.mode = 'play'; return; }
    const h = g.player; if (!h.onGround) { h.vel.y = Math.min(h.vel.y + tune.gravity * dt, tune.max_fall); h.onGround = moveAndCollide(h.rect, h.pos, h.vel, dt, g.room.solids); } // caught in a jump: land first
    u.t += dt; for (const o of [g.player, ...g.enemies]) { o.pxT = (o.pxT || 0) + dt; if (o.anim_t !== undefined) o.anim_t += dt; } // they breathe, and do nothing else
    const both = (g.player.rect.centerx + u.en.rect.centerx) / 2; g.cam += (clamp(both - W / 2, 0, Math.max(0, g.room.width - W)) - g.cam) * (1 - Math.exp(-3 * dt));
  },
  draw(g) { if (g.tk) tk_draw(g.tk.p, g.tk.i, TK.TALK, 'ESC', 255 * clamp01(g.tk.t / 0.3)); },
};
{
  const GP = Game.prototype, hud0 = GP.drawHud, fire0 = GP.drawBonfireMenu, input0 = GP.input;
  GP.drawHud = function () { if (this.mode === 'talk') au_tick(); else return hud0.call(this); };
  GP.drawBonfireMenu = function () { fire0.call(this); const u = this.tk_tale; if (u) ui_in(() => tk_draw(u.p, u.i, TK.TALE, 'BACKSPACE', 255 * clamp01(u.t / 0.3))); };
  GP.input = function (pressed, released) { // the bonfire's menu uses neither of these keys
    const u = this.mode === 'bonfire' && this.tk_tale;
    if (u) { if (pressed.includes('Backspace') || pressed.includes('PadBack')) this.tk_tale = null; else if (pressed.includes('Enter')) tk_turn(this); }
    return input0.call(this, pressed, released);
  };
  const tick0 = lp_tick; lp_tick = (g, dt) => { if (g.mode !== 'talk' && g.mode !== 'tales' && !(g.mode === 'bonfire' && g.tk_tale)) tick0(g, dt); };
}

// ---------------------------------------------------------------- at a bonfire
function tk_turn(g) { const u = g.tk_tale; u.i++; u.t = 0; if (u.i >= tk_boxes(u.p, TK.TALE).length) g.tk_tale = null; }
on('rest', g => {
  const p = tk_due(g, 'fire', 'floor' + g.depth); g.tk_tale = p ? { p, i: 0, t: 0 } : null; if (p) tk_hear(p);
  tk_songStart(g);
});
on('update', (g, dt) => {
  const u = g.tk_tale; if (!u) return; if (g.mode !== 'bonfire') { g.tk_tale = null; return; }
  u.t += dt; const b = tk_boxes(u.p, TK.TALE)[u.i]; if (!b || u.t > tune.tk_tale_base + tune.tk_tale_char * b.rows.join(' ').length) tk_turn(g);
});

// The song is a plain audio element: a page opened as a file may play one, but may not read it into the game's own mixer.
const TK_SONG = { el: null, k: 0, live: false, timer: 0 };
const tk_songOf = g => { const f = typeof STORY_FIRE === 'object' && STORY_FIRE && STORY_FIRE['floor' + g.depth]; return f && typeof f.song === 'string' ? f.song.trim() : ''; };
function tk_songStop() { const S = TK_SONG; if (S.el) { try { S.el.pause(); } catch (e) { /* already gone */ } } if (S.timer) clearInterval(S.timer); S.el = null; S.k = 0; S.live = false; S.timer = 0; }
function tk_songStart(g) {
  const name = tk_songOf(g); if (!name || typeof Audio === 'undefined') return;
  tk_songStop(); const S = TK_SONG;
  try {
    const el = new Audio(TK_SONGS + name.split('/').map(encodeURIComponent).join('/')); S.el = el; S.g = g; el.loop = true; el.volume = 0;
    const fail = () => { if (S.el !== el) return; console.warn(`Song not played: ${TK_SONGS}${name}`); if (g.dev) g.toast(`Song not found: ${name}`); tk_songStop(); };
    el.addEventListener('playing', () => { if (S.el === el) S.live = true; }); el.addEventListener('error', fail);
    const q = el.play(); if (q && q.catch) q.catch(fail);
    let last = performance.now(); S.timer = setInterval(() => { const now = performance.now(); tk_songTick(Math.min(1, (now - last) / 1000)); last = now; }, 50); // its own time: it must fade in a menu too
  } catch (e) { tk_songStop(); }
}
function tk_songTick(dt) {
  const S = TK_SONG; if (!S.el) return; const rest = run === S.g && run.mode === 'bonfire' && scene === 'play';
  S.k = clamp01(S.k + (rest ? (S.live ? dt / tune.tk_song_in : 0) : -dt / tune.tk_song_out));
  if (!rest && S.k <= 0) { tk_songStop(); return; }
  S.el.volume = muted ? 0 : clamp01(S.k * tune.volume * tune.au_music_volume * tune.tk_song_volume);
}
au_readState = (old => () => { const r = old(); if (TK_SONG.k > 0) r.duck *= 1 - TK_SONG.k; return r; })(au_readState);

// ---------------------------------------------------------------- the stone
on('roomEnter', (g, room) => {
  g.tk_tale = null; if (room.kind !== 'hub' || room.tk_stone || !tk_heard().length) return; room.tk_stone = true;
  room.props.push({ rect: new R(ST_LORE_X - 20, room.floor_y - 60, 40, 60), low: true, draw() {}, interact: { prompt: () => 'F  Read what you have heard', use: gg => { gg.tk_read = { i: 0, page: 0, list: tk_heard() }; gg.mode = 'tales'; } } });
});
on('runStart', g => { g.tk_read = null; if (g.dev && (typeof STORY_BOSS === 'undefined' || typeof STORY_FIRE === 'undefined')) g.toast('story_text.js has a mistake in it: nothing in it is told'); });
const tk_title = p => (p.kind === 'fire' ? `Bonfire, floor ${p.key.slice(5)}` : tk_name(p.key) || p.key);
/** The rows of a piece on the reading screen, in pages: { s, name }. A speaker's name stands above their words, never alone at a page's end. */
function tk_pages(p) {
  if (p.pages && p.pagesFont === UI.ready) return p.pages; const N = TK.READ.rows, out = [[]]; let who = ''; p.pagesFont = UI.ready;
  for (const l of p.lines) {
    const rows = tk_wrap(l.text, TK.READ.w - 56).map(s => ({ s })); if (l.who !== who) { who = l.who; rows.unshift({ s: tk_name(who), name: who }); if (out[out.length - 1].length > N - 2) out.push([]); }
    for (const r of rows) { if (out[out.length - 1].length >= N) out.push([]); out[out.length - 1].push(r); }
  }
  return (p.pages = out);
}
MODES.tales = {
  input(g, pressed) {
    const u = g.tk_read; if (!u) return null; const n = u.list.length;
    for (const c of pressed) {
      if (c === 'Escape' || c === 'PadBack' || c === 'Backspace') { g.tk_read = null; g.mode = 'play'; g.sfx('swap'); return null; }
      const v = MENU_UP.includes(c) ? -1 : MENU_DOWN.includes(c) ? 1 : 0, h = MENU_LEFT.includes(c) ? -1 : MENU_RIGHT.includes(c) ? 1 : 0;
      if (v && n > 1) { u.i = (u.i + v + n) % n; u.page = 0; g.sfx('swap'); }
      if (h) { const to = clamp(u.page + h, 0, tk_pages(u.list[u.i]).length - 1); if (to !== u.page) { u.page = to; g.sfx('swap'); } }
    }
    return null;
  },
  update(g) { if (!g.tk_read) g.mode = 'play'; },
  draw(g) {
    const u = g.tk_read; if (!u) return; const p = u.list[u.i], pages = tk_pages(p), B = [170, 140, 120], M = 'bold 15px ' + SANS, S = 'bold 13px ' + SANS, N = 10, from = clamp(u.i - 5, 0, Math.max(0, u.list.length - N));
    g.overlay(200); artPanel(40, 50, 330, 400, B); artPanel(390, 50, TK.READ.w + 10, 400, B); artText('HEARD', S, [190, 160, 130], 66, 84, 255, 'left', 2); artText(`${u.i + 1} / ${u.list.length}`, S, PAL.MUTED, 344, 84, 255, 'right');
    u.list.slice(from, from + N).forEach((q, k) => { const y = 118 + k * 32, sel = from + k === u.i; if (sel) { rect([70, 44, 34], 58, y - 15, 294, 30, 0, 6, 255); rect([150, 84, 44], 58, y - 15, 294, 30, 1, 6, 255); }
      artText(tk_title(q), M, sel ? PAL.GOLD : PAL.TEXT, 70, y, 255, 'left'); artText(`Run ${q.run}`, S, PAL.MUTED, 342, y, 255, 'right'); });
    pages[Math.min(u.page, pages.length - 1)].forEach((r, k) => { const y = 88 + k * TK.ROW; if (r.name) artText(r.s, M, r.name === 'hero' ? PAL.BONE : PAL.EMBER, 418, y, 255, 'left'); else artText(r.s, TK.F, PAL.TEXT, 418, y, 255, 'left'); });
    if (pages.length > 1) artText(`${u.page + 1} / ${pages.length}`, S, PAL.MUTED, 894, 426, 255, 'right');
    const pad = tk_pad(), keys = [...(u.list.length > 1 ? [[pad ? 'D-PAD' : '↑ ↓', 'choose']] : []), ...(pages.length > 1 ? [[pad ? 'LS' : '← →', 'turn the page']] : []), [pad ? 'B' : 'ESC', 'close']]; tk_keys(keys, 920, 478);
  },
};
