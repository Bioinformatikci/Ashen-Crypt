// PROTOTYPE - NOT FOR PRODUCTION
// Question: does the crypt feel more real when its most heard sounds are recordings, with the synthesised ones behind them?
// Date: 2026-12-25
'use strict';
// Recorded sounds (all CC0, see assets/provenance.yaml), in two kinds:
//   Short ones   SR_DATA (sfx_data.js, made by tools/sfx/make_sfx.py) holds them as text, because a page opened as a file may
//                not read other files. They are decoded once, one after the other, when the page loads; never later.
//                They play through the game's own mixer (audio.js), so its volumes, reverb and mute hold for them too.
//   Long ones    The crypt's air, the bonfire's crackle and the boss music are plain audio elements, like the bonfire songs.
// Whatever is missing, broken or not ready yet is synthesised as before. sr_on 0: everything is.
Object.assign(CONFIG, {
  sr_on: { value: 1, min: 0, max: 1, step: 1 },                 // 1: recorded sounds, 0: all synthesised as before
  sr_bed_volume: { value: 1, min: 0, max: 2, step: 0.05 },      // the crypt's air and the fire, on top of the master and effects volumes
  sr_boss_volume: { value: 1, min: 0, max: 2, step: 0.05 },     // the boss music, on top of the master and music volumes
  sr_step_volume: { value: 1, min: 0, max: 2, step: 0.05 },     // the hero's steps
  sr_fade: { value: 1.5, min: 0.1, max: 8, step: 0.1 },         // s a long one takes to rise or fade
});

/** Each recorded name: v loudness (set by measuring it against the synthesised one), to the way into the mixer, more: a part still synthesised. */
const SR = {
  attack: { v: 0.08, to: 'dry' }, attack3: { v: 0.1, to: 'dry' }, dodge: { v: 0.33, to: 'dry' },
  hit: { v: 0.35, to: 'dry', more: (t, p) => au_o('sine', 190 * p, t, 0.13, 0.45, AU.dry, { f1: 60 }) },
  hurt: { v: 0.25, to: 'dry', more: t => au_o('sine', 95, t, 0.28, 0.5, AU.dry, { f1: 40 }) },
  block: { v: 0.65, to: 'room' }, enemy_die: { v: 0.3, to: 'room' }, bs_chain: { v: 0.2, to: 'room' }, bs_roar: { v: 0.5, to: 'room' },
  door: { v: 0.09, to: 'room', more: t => au_o('sine', 72, t + 0.6, 0.4, 0.4, AU.room, { f1: 40 }) },
  bonfire: { v: 0.3, to: 'room', more: t => au_n(t, 0.8, 0.32, AU.room, { type: 'lowpass', f: 180, f1: 1500, q: 1.5, rev: true }) },
  chest: { v: 0.25, to: 'room', only: true }, step: { v: 0.05, to: 'dry', only: true }, // new names: silent without the recording
};
SR.attack2 = { ...SR.attack, use: 'attack', p: 1.1 };
const SR_BUF = {}, SR_LAST = {};
const sr_on = () => tune.sr_on > 0;

/** Decodes the short recordings, one at a time; resolves when all are done. A bad one is left out. */
let sr_loading = null;
function sr_load() {
  if (sr_loading) return sr_loading;
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (typeof SR_DATA !== 'object' || !OAC) return (sr_loading = Promise.resolve());
  return (sr_loading = (async () => {
    const ac = new OAC(1, 1, 44100); // it only decodes, so it may do so before the first key
    for (const name of Object.keys(SR_DATA)) {
      for (const s of SR_DATA[name]) {
        try { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i);
          const buf = await ac.decodeAudioData(u.buffer); (SR_BUF[name] = SR_BUF[name] || []).push(buf); } catch (e) { console.warn(`Recording not read: ${name}`); }
      }
      SR_DATA[name] = []; // the text is not needed again
    }
  })());
}
/** Plays one of the recordings of name, never the same twice running; false if there is none (or they are off). */
function sr_play(name, t, p, vol) {
  const d = SR[name], key = d.use || name, L = SR_BUF[key]; if (!sr_on() || !L || !L.length) return false;
  let i = Math.floor(vrand() * L.length); if (L.length > 1 && i === SR_LAST[key]) i = (i + 1) % L.length; SR_LAST[key] = i;
  const s = AU.ac.createBufferSource(); s.buffer = L[i]; s.playbackRate.value = p * (d.p || 1);
  s.connect(au_gain(d.v * vol, AU[d.to])); s.start(t); au_track(s); if (d.more) d.more(t, p); return true;
}
for (const name of Object.keys(SR)) {
  const old = Object.prototype.hasOwnProperty.call(AU_SFX, name) ? AU_SFX[name] : null, own = SR[name].only;
  AU_SFX[name] = (t, p) => { if (!sr_play(name, t, p, name === 'step' ? tune.sr_step_volume * sr_stepV : 1) && !own && old) old(t, p); };
}

// ---------------------------------------------------------------- the hero's steps: on the two drawings of the run where a foot comes down
let sr_stepV = 1;
function sr_step(g, v) { sr_stepV = v; g.sfx('step'); sr_stepV = 1; }
on('update', g => {
  const p = g.player; if (!p || p.dead) return;
  const half = tune.pxh_stride * 6, run = p.pxRun || 0, n = run < 26 ? -1 : Math.floor((run - 26) / half);
  if (p.onGround && p.srAir) sr_step(g, 1.5); else if (n >= 0 && n !== p.srN && !p.action) sr_step(g, 1);
  p.srN = n; p.srAir = !p.onGround;
});

// ---------------------------------------------------------------- the long ones
/** in: how loud in each state of the game's music (none: silent). bus: which volume setting holds for it. */
const SR_LONG = {
  crypt: { file: 'bed-crypt.ogg', v: 0.55, bus: 'au_sfx_volume', in: { explore: 1, combat: 0.6, boss: 0.25, rest: 0.4 } },
  fire: { file: 'bed-fire.ogg', v: 0.18, bus: 'au_sfx_volume', in: { rest: 1 } },
  boss: { file: 'music-boss.ogg', v: 0.9, bus: 'au_music_volume', in: { boss: 1 }, music: true },
};
const SR_DIR = 'assets/px/sfx/';
let sr_timer = 0;
/** Makes the audio elements, so that a boss does not have to wait for his music. */
function sr_open() {
  if (typeof Audio === 'undefined') return;
  for (const k of Object.keys(SR_LONG)) {
    const L = SR_LONG[k]; if (L.el) continue; L.k = 0; L.live = L.playing = false;
    try { const el = new Audio(SR_DIR + L.file); L.el = el; el.loop = true; el.preload = 'auto'; el.volume = 0;
      el.addEventListener('playing', () => { L.live = true; }); el.addEventListener('error', () => { console.warn(`Not played: ${SR_DIR}${L.file}`); L.bad = true; L.live = false; L.k = 0; }); } catch (e) { L.bad = true; }
  }
  if (!sr_timer) { let last = performance.now(); sr_timer = setInterval(() => { const now = performance.now(); sr_tick(Math.min(1, (now - last) / 1000)); last = now; }, 50); }
}
function sr_tick(dt) {
  const st = au_readBase(), hush = scene === 'pause' ? 0.4 : 1; // quieter in the pause menu, as the music is
  for (const k of Object.keys(SR_LONG)) {
    const L = SR_LONG[k]; if (!L.el || L.bad) continue;
    const to = sr_on() ? (L.in[st.s] || 0) : 0, s = dt / tune.sr_fade;
    if (to > 0 && !L.playing) { L.playing = true; if (L.music) try { L.el.currentTime = 0; } catch (e) { /* from where it is */ }
      try { const q = L.el.play(); if (q && q.catch) q.catch(() => { L.playing = L.live = false; }); } catch (e) { L.playing = false; } } // refused: asked again at the next tick
    if (L.live) L.k = L.k < to ? Math.min(to, L.k + s) : Math.max(to, L.k - s);
    if (to === 0 && L.playing && L.k <= 0) { L.el.pause(); L.playing = L.live = false; }
    const own = L.music ? tune.sr_boss_volume : tune.sr_bed_volume;
    L.el.volume = muted ? 0 : clamp01(L.k * L.v * own * hush * tune.volume * tune[L.bus]);
  }
}
// While the recorded boss music plays, the synthesised music steps back, as it does for a bonfire song.
const au_readBase = au_readState;
au_readState = () => { const r = au_readBase(); if (SR_LONG.boss.k > 0) r.duck *= 1 - SR_LONG.boss.k; return r; };

on('audioReady', () => sr_open());
sr_load();
