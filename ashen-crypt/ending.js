// PROTOTYPE - NOT FOR PRODUCTION
// Ending, credits, run summary, studio splash and save erase.
// - After the victory screen (game.js drawVictory), ENTER starts MODES.ending: ENDING_LINES fade in,
//   the credits scroll, then a run summary card; ENTER skips a part, ESC skips to the card.
// - Persistent extras kept in META (meta.js save): bestTime (s) and totalDeaths. meta_load() keeps
//   only the fields it knows, so they are read back from the raw save here.
// - Wraps the scenes at runtime (ashen-crypt-run.html defines them after this file): a 2 s studio splash on
//   a plain page load (any URL parameter skips it; ?splash=1 forces it), and on the title DELETE
//   opens "Erase all progress? Y / N" (Y clears the save and onboarding, keeps settings, reloads).
// Nothing here reads W/H/tune at load time.

/** The ending text, shown one line after another. Replace freely (2-4 lines read best). */
const ENDING_LINES = []; // filled from STORY.ending (story.js)
/** Credits: [text, style]. style: title | head | line | gap. */
const ENDING_CREDITS = [
  ['ASHEN CRYPT', 'title'], ['', 'gap'],
  ['Design, code, music', 'head'], ['made with Claude Code', 'line'], ['', 'gap'],
  ['Pixel art', 'head'], ['Luis Zuno (ansimuz)', 'line'], ['ArlanTR, tbbk, 7Soul1', 'line'], ['new pieces and changes made with Claude Code', 'line'], ['', 'gap'],
  ['Lettering', 'head'], ['Pixelify Sans, Jacquard 12', 'line'], ['', 'gap'],
  ['Audio', 'head'], ['Procedural audio, synthesised live', 'line'], ['', 'gap'],
  ['Recorded sounds (CC0)', 'head'], ['StarNinjas, artisticdude, congusbongus', 'line'], ['Fantozzi, Kenney, rubberduck, trazzz123', 'line'], ['PagDev, JaggedStone', 'line'], ['', 'gap'],
  ['Boss music (CC0)', 'head'], ['Juhani Junkala (SubspaceAudio)', 'line'], ['', 'gap'],
  ['A Claude Code Game Studios prototype', 'line'], ['', 'gap'], ['', 'gap'],
  ['Thanks for playing', 'title2'],
];
const STUDIO_VERSION = 'v' + String(window.GAME_VERSION || '').replace(/\.0$/, '');

Object.assign(CONFIG, {
  end_line_s: { value: 3.2, min: 1.5, max: 6, step: 0.1 },      // s between ending lines
  end_hold_s: { value: 2.5, min: 0.5, max: 6, step: 0.1 },      // s the full text holds before the credits
  end_credits_s: { value: 16, min: 6, max: 40, step: 1 },       // s for the credits to scroll through
  splash_s: { value: 2.0, min: 0.8, max: 5, step: 0.1 },        // s of the studio splash on page load
});

// ---- Persistent extras on META -----------------------------------------------------------
(function end_restoreMeta() {
  try {
    const o = JSON.parse((window.localStorage && localStorage.getItem('ashen-crypt-save')) || 'null');
    const num = v => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : 0);
    META.bestTime = o ? num(o.bestTime) : 0;   // 0: no win yet
    META.endOwed = !!(o && o.endOwed);         // the first win's ending was not seen to its end
    META.totalDeaths = o ? Math.floor(num(o.totalDeaths)) : 0;
    META.record = { run: o && o.record ? Math.floor(num(o.record.run)) : 0, t: o && o.record ? num(o.record.t) : 0 }; // laps.js
  } catch (e) { META.bestTime = META.bestTime || 0; META.totalDeaths = META.totalDeaths || 0; }
})();
function end_save() { if (typeof meta_save === 'function') meta_save(); }
function end_fmtTime(s) {
  s = Math.max(0, Math.floor(s || 0));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

on('playerDied', () => { META.totalDeaths = (META.totalDeaths || 0) + 1; end_save(); });
// game.js emits 'victory' once, on the first victory step: record time and best time.
on('victory', g => {
  if (g.end_time !== undefined) return;
  lp_done(g); // laps.js: this run's time, against the quickest
  if (typeof meta_award === 'function') meta_award(g, true); else end_save(); // counts the win once
  if (META.wins === 1 && g.lap === 1) META.endOwed = true;
  end_save();
  if (!g.dev && g.lp_keep) { const o = lp_pack(g); Object.assign(o, { lap: g.lap + 1, depth: 1, lapAt: g.clock, hp: 1e6, flasks: 99, wind: 1, count: [0, o.count[1], 0, o.count[3]], boon: 0, gift: null, fire: [0, 0, 0], offered: !!g.legend, chest: false }); lp_write(o); } // leaving now goes on with the next run
});

// The title's meta line gains the record after a first win.
if (typeof artDrawTitle === 'function') {
  const end_prevTitle = artDrawTitle;
  artDrawTitle = function (t, controlsLine, metaLine) {
    const r = META.record; if (metaLine && r && r.run > 1) metaLine += `   ·   ${df_name()} record: run ${r.run} in ${end_fmtTime(r.t)}` + (META.bestTime ? `   ·   Quickest run ${end_fmtTime(META.bestTime)}` : '');
    return end_prevTitle(t, controlsLine, metaLine);
  };
}

// ---- The ending sequence (run mode) --------------------------------------------------------
/** Start the ending (called from the victory screen). */
function ending_begin(g) {
  if (g.end_time === undefined) emit('victory', g);
  g.end = { phase: ENDING_LINES.length ? 'lines' : 'credits', t: 0, total: 0 };
  g.mode = 'ending'; g.sfx('swap');
}
/** A continued game that still owes the credits: they run now, then the run begins. */
function ending_late(g) { if (META.endOwed) { g.end = { phase: 'credits', t: 0, total: 0, late: true }; g.mode = 'ending'; } }
function end_next(g, toCard) {
  const e = g.end;
  e.phase = toCard || e.phase === 'credits' ? 'card' : 'credits'; e.t = 0;
  if (e.phase !== 'card') return; if (META.endOwed) { META.endOwed = false; end_save(); }
  if (e.late) { g.end = null; g.mode = 'play'; }
}
function end_linesLen() { return ENDING_LINES.length * tune.end_line_s + tune.end_hold_s; }
const END_CREDIT_H = { title: 70, title2: 60, head: 30, line: 34, gap: 26 };
function end_creditsHeight() { return ENDING_CREDITS.reduce((s, [, k]) => s + END_CREDIT_H[k], 0); }

MODES.ending = {
  input(g, pressed) {
    const e = g.end;
    for (const c of pressed) {
      if (c !== 'Enter' && c !== 'Escape') continue;
      if (e.phase === 'card') { if (e.t > 0.6) { lp_next(g); return null; } continue; }
      end_next(g, c === 'Escape'); g.sfx('swap'); if (!g.end) return null;
    }
    return null;
  },
  update(g, dt) {
    const e = g.end; e.t += dt; e.total += dt;
    if (e.phase === 'lines' && e.t >= end_linesLen()) end_next(g, false);
    else if (e.phase === 'credits' && e.t >= tune.end_credits_s) end_next(g, true);
  },
  draw(g) {
    const e = g.end;
    g.overlay(Math.min(255, 140 + e.total * 160));
    if (e.phase === 'lines') end_drawLines(g, e.t);
    else if (e.phase === 'credits') end_drawCredits(g, e.t);
    else end_drawCard(g, e.t);
  },
};

function end_skipHint(label, a) {
  const f = '13px ' + SANS, l = padLast ? 'A' : 'ENTER', kw = Math.max(18, artTextW(l, 'bold 12px ' + SANS) + 10);
  const w = kw + 6 + artTextW(label, f), x = W - 28 - w;
  artKeycap(x, H - 26, l, a); textC(label, f, PAL.MUTED, x + kw + 6, H - 26, a, 'left');
}
function end_drawLines(g, t) {
  const n = ENDING_LINES.length, gap = 46, y0 = H / 2 - (n - 1) * gap / 2;
  const out = clamp01((end_linesLen() - t) / 0.8); // fade out before the credits
  glowAdd(W / 2, H / 2, 320, [50, 26, 10], 0.5 * out * clamp01(t / 1.5));
  ENDING_LINES.forEach((s, i) => {
    const k = clamp01((t - 0.4 - i * tune.end_line_s) / 1.2) * out;
    if (k <= 0) return;
    artText(s, 'italic 22px ' + SERIF, [222, 212, 196], W / 2, y0 + i * gap + (1 - k) * 6, 255 * k);
  });
  end_skipHint('skip', 120);
}
function end_drawCredits(g, t) {
  const total = end_creditsHeight(), dist = H + total + 40;
  let y = H + 30 - (t / tune.end_credits_s) * dist;
  for (const [s, k] of ENDING_CREDITS) {
    const h = END_CREDIT_H[k], cy = y + h / 2; y += h;
    if (!s || cy < -40 || cy > H + 40) continue;
    const edge = clamp01(Math.min(cy - 30, H - 30 - cy) / 90), a = 255 * edge; // fade at top and bottom
    if (k === 'title') { glowAdd(W / 2, cy, 220, [80, 40, 12], 0.7 * edge); artText(s, 'bold 48px ' + SERIF, PAL.GOLD, W / 2, cy, a, 'center', 10); }
    else if (k === 'title2') artText(s, 'italic 30px ' + SERIF, PAL.TEXT, W / 2, cy, a, 'center', 2);
    else if (k === 'head') artText(s.toUpperCase(), 'bold 13px ' + SANS, [170, 150, 130], W / 2, cy, a, 'center', 4);
    else artText(s, '21px ' + SERIF, PAL.TEXT, W / 2, cy, a);
  }
  end_skipHint('skip', 120);
}
function end_drawCard(g, t) {
  const k = clamp01(t / 0.6), pw = 520, ph = 380, px = W / 2 - pw / 2, py = H / 2 - ph / 2 - 10;
  glowAdd(W / 2, py + 30, 260, [70, 40, 12], 0.6 * k);
  artPanel(px, py, pw, ph, PAL.GOLD, 255 * k);
  artText('THE DESCENT', 'bold 26px ' + SERIF, PAL.GOLD, W / 2, py + 42, 255 * k, 'center', 8);
  artDivider(W / 2, py + 66, 300, [200, 160, 90], 200 * k);
  const rows = [
    [`Time on ${df_name()}`, end_fmtTime(g.end_time !== undefined ? g.end_time : g.time) + (g.end_newBest ? '   new best' : '')],
    ['Floors descended', String(g.depth)],
    ['Rooms cleared', String(g.meta_roomsCleared || 0)],
    ['Enemies slain', String(g.kills || 0)],
    ['Souls carried', String(g.souls || 0)],
    ['Deaths this game', String(g.deaths || 0)],
    ['Deaths, all games', String(META.totalDeaths || 0)],
    ['Victories', String(META.wins || 0) + (META.bestTime ? `   ·   best ${end_fmtTime(META.bestTime)}` : '')],
  ];
  rows.forEach(([l, v], i) => {
    const y = py + 98 + i * 30;
    artText(l, '17px ' + SERIF, PAL.MUTED, px + 44, y, 255 * k, 'left');
    artText(v, 'bold 17px ' + SERIF, i === 0 && g.end_newBest ? PAL.GOLD : PAL.TEXT, px + pw - 44, y, 255 * k, 'right');
  });
  if (t > 0.6) {
    const a = 150 + 105 * (0.5 + 0.5 * Math.sin(g.time * 2.6)), l = padLast ? 'A' : 'ENTER', lab = `go on to run ${g.lap + 1}`;
    const kw = Math.max(18, artTextW(l, 'bold 12px ' + SANS) + 10), w = kw + 8 + artTextW(lab, '14px ' + SANS), x = W / 2 - w / 2;
    artKeycap(x, py + ph - 26, l, a); textC(lab, '14px ' + SANS, PAL.MUTED, x + kw + 8, py + ph - 26, a, 'left');
  }
}

// ---- Scene wrappers: studio splash, erase-save prompt --------------------------------------
let end_confirm = false, end_splashT = 0;
function end_erase() {
  try { localStorage.removeItem('ashen-crypt-save'); localStorage.removeItem(LP_KEY); localStorage.removeItem('ashen-crypt-onboarding'); } catch (e) { /* no storage */ }
  location.reload();
}
function end_installScenes() {
  if (typeof scenes === 'undefined' || !scenes.title || scenes.title.end_wrapped) return false;
  const T = scenes.title, upd = T.update, drw = T.draw;
  T.end_wrapped = true;
  T.update = function (dt) {
    if (end_confirm) {
      titleT += dt;
      if (pressed('KeyY')) { end_confirm = false; end_erase(); }
      else if (pressed('KeyN') || pressed('Escape') || pressed('PadBack')) { end_confirm = false; sfx('swap'); }
      return;
    }
    if (pressed('Delete')) { end_confirm = true; sfx('swap'); return; }
    return upd.call(this, dt);
  };
  T.draw = function (hints = true) {
    drw.call(this, hints);
    if (!end_confirm) return;
    rect(PAL.BLACK, 0, 0, W, H, 0, 0, 170);
    const pw = 440, ph = 170, px = W / 2 - pw / 2, py = H / 2 - ph / 2;
    artPanel(px, py, pw, ph, PAL.BLOOD);
    artText('Erase all progress?', 'bold 26px ' + SERIF, PAL.TEXT, W / 2, py + 46, 255, 'center', 2);
    artText('Embers, shrines, skulls, victories and tutorial hints. Settings are kept.', '13px ' + SANS, PAL.MUTED, W / 2, py + 80);
    const f = '15px ' + SANS, items = [['Y', 'erase', PAL.BLOOD], ['N', 'keep', PAL.TEXT]];
    const tw = items.reduce((s, [k, l]) => s + 24 + artTextW(l, f), 0) + 40;
    let x = W / 2 - tw / 2;
    for (const [k, l, c] of items) { x += artKeycap(x, py + 124, k) + 6; textC(l, f, c, x, py + 124, 255, 'left'); x += artTextW(l, f) + 40; }
  };
  scenes.splash = {
    update(dt) {
      end_splashT += dt;
      if (end_splashT >= tune.splash_s || (end_splashT > 0.1 && hit.size)) { scene = 'title'; hit.clear(); }
    },
    draw() {
      beginFrame();
      const t = end_splashT, d = tune.splash_s, a = 255 * Math.min(clamp01(t / 0.5), clamp01((d - t) / 0.5));
      glowAdd(W / 2, H / 2, 240, [40, 24, 12], 0.5 * a / 255);
      artText('a', 'italic 18px ' + SERIF, PAL.MUTED, W / 2, H / 2 - 40, a);
      artText('CLAUDE CODE GAME STUDIOS', 'bold 30px ' + SERIF, PAL.BONE, W / 2, H / 2, a, 'center', 8);
      artText('prototype', 'italic 18px ' + SERIF, PAL.MUTED, W / 2, H / 2 + 38, a);
      artText(STUDIO_VERSION, '12px ' + SANS, [110, 100, 118], W / 2, H - 34, a, 'center', 3);
    },
  };
  const force = /[?&]splash=1\b/.test(location.search);
  if (scene === 'title' && (force || !location.search)) { end_splashT = 0; scene = 'splash'; }
  return true;
}
// ashen-crypt-run.html's inline script defines `scenes` after this file runs: install once it exists.
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { if (!end_installScenes()) setTimeout(end_installScenes, 0); });
else setTimeout(end_installScenes, 0);
