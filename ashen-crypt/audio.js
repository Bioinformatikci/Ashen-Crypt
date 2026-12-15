// PROTOTYPE - NOT FOR PRODUCTION
// Question: Pygame sürümünün dövüş hissi ve Ash Echo döngüsü tarayıcıda, ayarlanabilir değerlerle aynı şekilde çalışıyor mu?
// Date: 2026-11-18
'use strict';
// Procedural soundscape (Web Audio only, no files): layered sound effects through playSfx(name)
// and an adaptive score (drone, bells, combat, boss, bonfire and title layers) scheduled with a
// look-ahead on the audio clock. Everything guards on the context, so nothing throws before
// the first key press creates it.

/** Module state: context, buses, shared noise buffer, music layers. */
const AU = { ok: false, ac: null, voices: 0, last: {}, layers: {}, state: '', root: 38, duck: 1, vol: {}, nextT: 0, step: 0, motif: 0, pumping: false };
const AU_MINOR = [0, 2, 3, 5, 7, 8, 10];
const AU_KEYS = [38, 41, 34]; // floor roots: D2 (D minor), F2 (F minor), Bb1 (Bb minor)
const AU_STEP = 0.25;        // s per music step (eighth notes at 120 bpm); 16 steps = a bar
const AU_LOOK = 0.3;         // s scheduled ahead of the audio clock
const AU_MAX_VOICES = 110;
/** Layer mix per music state (missing layer = silent). */
const AU_MIX = {
  title: { title: 1, drone: 0.4 },
  explore: { drone: 1, bells: 0.85 },
  combat: { drone: 0.7, bells: 0.2, combat: 1 },
  boss: { drone: 0.55, boss: 1, combat: 0.35 },
  rest: { drone: 0.3, rest: 1, bells: 0.15 },
  dead: {},
  victory: { title: 0.8, rest: 0.5, drone: 0.25 },
};
const AU_LAYER_WET = { drone: 0.25, bells: 1.4, combat: 0.35, boss: 0.8, rest: 1.0, title: 1.2 };
const AU_OST = [0, 0, 2, 0, 4, 0, 2, 1, 0, 0, 2, 0, 5, 4, 2, 1];
/** The Ashen Theme: the game's leitmotif, [step, scale degree, length in steps] over 4 bars (64 steps).
 *  Every music state quotes it so the game has one recognisable melody: title (full, bells),
 *  exploration (one bar per cycle, in the floor's own timbre), boss (augmented, low brass),
 *  rest (in the relative major, slow). */
const AU_THEME = [[0, 4, 8], [8, 3, 4], [12, 2, 4], [16, 0, 6], [22, 1, 2], [24, 2, 4], [28, -1, 4],
  [32, 4, 6], [38, 5, 2], [40, 7, 8], [48, 6, 4], [52, 4, 4], [56, 3, 2], [58, 2, 2], [60, 0, 4]];
/** Counter-line a third below for bars 2 and 4 of the title statement. */
const AU_THEME_LOW = [[16, -2, 8], [24, 0, 8], [48, 4, 8], [56, 0, 8]];
/** Floor voice for the theme: 0 = ossuary bells, 1 = kiln horn, 2 = ash choir. */
function au_floorVoice() { return AU.root === 41 ? 1 : AU.root === 34 ? 2 : 0; }
/** Play one theme note in the current floor's timbre. */
function au_themeNote(f, t, dur, vol, L, voice) {
  if (voice === 1) { // kiln horn: warm filtered saw pair with a slow swell
    au_o('sawtooth', f, t, dur + 0.4, vol * 0.55, L, { a: 0.12, hold: dur * 0.6, lp: 1100, det: -5 });
    au_o('sawtooth', f, t, dur + 0.4, vol * 0.45, L, { a: 0.15, hold: dur * 0.6, lp: 900, det: 6 });
  } else if (voice === 2) { // ash choir: soft detuned triangles through the choir bus
    const dst = L; // (AU.choir feeds the boss layer only, so the floor choir uses this layer)
    au_o('triangle', f, t, dur + 0.8, vol * 0.7, dst, { a: 0.35, hold: dur * 0.7, det: -8 });
    au_o('triangle', f * 2, t, dur + 0.8, vol * 0.25, dst, { a: 0.4, hold: dur * 0.6, det: 9 });
  } else au_bell(f, t, Math.max(2.5, dur * 1.4), vol, L, { r: 3.5, i: 1.5 });
}

function au_ready() { return AU.ok && AU.ac && AU.ac.state !== 'closed'; }
function au_muted() { try { return typeof muted !== 'undefined' && !!muted; } catch (e) { return false; } }
function au_midi(m) { return 440 * Math.pow(2, (m - 69) / 12); }
/** Frequency of scale degree deg (may be negative or > 6) above midi root plus oct octaves. */
function au_deg(root, deg, oct) {
  const n = AU_MINOR.length, o = Math.floor(deg / n), i = ((deg % n) + n) % n;
  return au_midi(root + 12 * (oct + o) + AU_MINOR[i]);
}
function au_gain(v, to) { const g = AU.ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
function au_track(src) { AU.voices++; src.onended = () => { AU.voices = Math.max(0, AU.voices - 1); }; }

// ---------------------------------------------------------------- setup
function au_init(a) {
  try {
    if (!a || !a.ac || !a.out || (AU.ok && AU.ac === a.ac)) return;
    const ac = a.ac; AU.ac = ac;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.25;
    comp.connect(a.out); AU.bus = comp;
    // Shared reverb: a convolver whose impulse is decaying, darkening noise (a stone crypt).
    const len = Math.floor(ac.sampleRate * 3.2), ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let lp = 0;
      for (let i = 0; i < len; i++) {
        const x = i / len, k = 0.55 - 0.4 * x; // the tail loses its highs
        lp += k * ((vrand() * 2 - 1) - lp);
        d[i] = lp * Math.pow(1 - x, 2.6) * (i < 90 ? i / 90 : 1);
      }
    }
    AU.rev = ac.createConvolver(); AU.rev.buffer = ir; AU.rev.connect(au_gain(1.6, comp));
    AU.sfx = au_gain(tuneOr('au_sfx_volume', 0.8), comp);
    AU.sfxWet = au_gain(tuneOr('au_sfx_volume', 0.8) * tuneOr('au_reverb_mix', 0.3), AU.rev);
    AU.mus = au_gain(tuneOr('au_music_volume', 0.35), comp);
    AU.musWet = au_gain(tuneOr('au_music_volume', 0.35) * tuneOr('au_reverb_mix', 0.3), AU.rev);
    // SFX destinations: dry, room (some reverb), hall (lots).
    AU.dry = AU.sfx;
    AU.room = au_gain(1, AU.sfx); AU.room.connect(au_gain(1, AU.sfxWet));
    AU.hall = au_gain(1, AU.sfx); AU.hall.connect(au_gain(2.4, AU.sfxWet));
    // Shared white noise, 2 s.
    const nl = ac.sampleRate * 2; AU.nbuf = ac.createBuffer(1, nl, ac.sampleRate);
    const nd = AU.nbuf.getChannelData(0); for (let i = 0; i < nl; i++) nd[i] = vrand() * 2 - 1;
    // Music layers: each a gain with a dry path and a reverb send.
    for (const k of Object.keys(AU_LAYER_WET)) {
      const g = au_gain(0, AU.mus); g.connect(au_gain(AU_LAYER_WET[k], AU.musWet));
      AU.layers[k] = { g, target: 0, until: 0 };
    }
    // Boss choir: formant peaks on the way into the boss layer.
    const f1 = ac.createBiquadFilter(); f1.type = 'peaking'; f1.frequency.value = 700; f1.Q.value = 3; f1.gain.value = 9;
    const f2 = ac.createBiquadFilter(); f2.type = 'peaking'; f2.frequency.value = 1150; f2.Q.value = 4; f2.gain.value = 6;
    const f3 = ac.createBiquadFilter(); f3.type = 'lowpass'; f3.frequency.value = 2400;
    f1.connect(f2).connect(f3).connect(AU.layers.boss.g); AU.choir = f1;
    au_buildDrone();
    AU.ok = true; AU.nextT = ac.currentTime + 0.1;
    au_tick(); au_pump();
  } catch (e) { AU.ok = false; }
}

/** The drone: persistent detuned saws + sine through a slowly breathing low-pass; retuned per floor. */
function au_buildDrone() {
  const ac = AU.ac, t = ac.currentTime, L = AU.layers.drone.g;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320; lp.Q.value = 4;
  const amp = au_gain(0.09); lp.connect(amp).connect(L);
  const lfo = ac.createOscillator(); lfo.frequency.value = 0.06; lfo.connect(au_gain(160, lp.frequency)); lfo.start(t);
  const lfo2 = ac.createOscillator(); lfo2.frequency.value = 0.11; lfo2.connect(au_gain(0.03, amp.gain)); lfo2.start(t);
  const f = au_midi(AU.root);
  const spec = [['sawtooth', 1, -8], ['sawtooth', 1, 7], ['sawtooth', 1.5, -5], ['sine', 1, 0], ['triangle', 0.5, 3]];
  AU.drone = spec.map(([type, mul, det]) => {
    const o = ac.createOscillator(); o.type = type; o.frequency.value = f * mul; o.detune.value = det;
    o.connect(type === 'sine' || type === 'triangle' ? au_gain(type === 'sine' ? 0.9 : 0.6, amp) : lp); o.start(t);
    return { o, mul };
  });
}
function au_setKey(root, t) {
  if (root === AU.root) return; AU.root = root;
  const f = au_midi(root);
  for (const d of AU.drone || []) d.o.frequency.setTargetAtTime(f * d.mul, t, 0.6);
}

// ---------------------------------------------------------------- voice helpers
/** Oscillator voice. o: a attack, hold, f1 end pitch, glide, det, lp/lp1/q filter. */
function au_o(type, f, t, dur, vol, dest, o = {}) {
  const ac = AU.ac, os = ac.createOscillator(), g = ac.createGain();
  os.type = type; os.frequency.setValueAtTime(f, t);
  if (o.f1) os.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t + (o.glide || dur));
  if (o.det) os.detune.setValueAtTime(o.det, t);
  const a = o.a || 0.004;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a);
  if (o.hold) g.gain.setValueAtTime(vol, t + a + o.hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (o.lp) {
    const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = o.q || 0.8;
    fl.frequency.setValueAtTime(o.lp, t); if (o.lp1) fl.frequency.exponentialRampToValueAtTime(o.lp1, t + dur);
    os.connect(fl).connect(g);
  } else os.connect(g);
  g.connect(dest); os.start(t); os.stop(t + dur + 0.05); au_track(os);
}
/** Filtered noise voice. o: type, f, fm (mid freq), f1, q, a, rev (swell up then cut). */
function au_n(t, dur, vol, dest, o = {}) {
  const ac = AU.ac, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = AU.nbuf; s.loop = dur > 1.8;
  fl.type = o.type || 'bandpass'; fl.Q.value = o.q || 1;
  const f = o.f || 1200; fl.frequency.setValueAtTime(f, t);
  if (o.fm) { fl.frequency.exponentialRampToValueAtTime(o.fm, t + dur * 0.45); if (o.f1) fl.frequency.exponentialRampToValueAtTime(o.f1, t + dur); }
  else if (o.f1) fl.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  if (o.rev) { g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.92); g.gain.linearRampToValueAtTime(0.0001, t + dur); }
  else { g.gain.linearRampToValueAtTime(vol, t + (o.a || 0.002)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  s.connect(fl).connect(g).connect(dest);
  s.start(t, vrand() * 1.5); s.stop(t + dur + 0.05); au_track(s);
}
/** FM bell: sine carrier modulated by a sine at ratio r with a decaying index i. */
function au_bell(f, t, dur, vol, dest, o = {}) {
  const ac = AU.ac, c = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
  c.frequency.setValueAtTime(f, t); m.frequency.setValueAtTime(f * (o.r || 3.5), t);
  mg.gain.setValueAtTime(f * (o.i || 2), t); mg.gain.exponentialRampToValueAtTime(f * 0.02 + 0.01, t + dur * 0.7);
  m.connect(mg).connect(c.frequency);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (o.a || 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  c.connect(g).connect(dest);
  c.start(t); m.start(t); c.stop(t + dur + 0.05); m.stop(t + dur + 0.05); au_track(c);
}
/** A few short bone clicks spread over span seconds. */
function au_clatter(t, n, span, vol, dest) {
  for (let i = 0; i < n; i++) {
    const tt = t + vrand() * span, f = 700 + vrand() * 1100;
    au_o('triangle', f, tt, 0.045, vol * (0.6 + vrand() * 0.4), dest, { f1: f * 0.35 });
    if (i % 2 === 0) au_n(tt, 0.03, vol * 0.8, dest, { type: 'bandpass', f: 2600 + vrand() * 1500, q: 2 });
  }
}
function au_crackle(t, n, span, vol, dest) {
  for (let i = 0; i < n; i++) {
    const tt = t + vrand() * span;
    au_n(tt, 0.012 + vrand() * 0.03, vol * (0.3 + vrand() * 0.7), dest, { type: 'bandpass', f: 1400 + vrand() * 3600, q: 1.2 });
  }
}

// ---------------------------------------------------------------- sound effects (t start, p pitch factor)
const AU_SFX = {
  attack(t, p) {
    au_n(t, 0.15, 0.32, AU.dry, { type: 'bandpass', f: 700 * p, f1: 3600 * p, q: 1.8, a: 0.035 });
    au_n(t + 0.02, 0.08, 0.08, AU.dry, { type: 'highpass', f: 5000 });
  },
  attack2(t, p) { AU_SFX.attack(t, p * 1.18); },
  attack3(t, p) { // the thrust: lower, longer, with a bright edge
    au_n(t, 0.2, 0.42, AU.dry, { type: 'bandpass', f: 500 * p, f1: 4600 * p, q: 1.6, a: 0.02 });
    au_n(t + 0.03, 0.1, 0.12, AU.dry, { type: 'highpass', f: 5600 });
  },
  hit(t, p) { // bone hit: filtered noise + pitched click + thud
    au_n(t, 0.09, 0.5, AU.dry, { type: 'bandpass', f: 2400 * p, f1: 900, q: 1.3 });
    au_o('triangle', 1400 * p, t, 0.05, 0.32, AU.dry, { f1: 320 });
    au_o('sine', 190 * p, t, 0.13, 0.45, AU.dry, { f1: 60 });
    au_o('square', 620 * p, t + 0.006, 0.035, 0.06, AU.room, { f1: 380, lp: 3000 });
  },
  block(t, p) {
    au_bell(1150 * p, t, 0.4, 0.2, AU.room, { r: 2.76, i: 3 });
    au_n(t, 0.05, 0.35, AU.dry, { type: 'highpass', f: 2500 });
    au_o('square', 300 * p, t, 0.05, 0.08, AU.dry, { f1: 200, lp: 2000 });
  },
  dodge(t, p) { // band-passed noise sweep
    au_n(t, 0.3, 0.42, AU.room, { type: 'bandpass', f: 320 * p, fm: 1900 * p, f1: 500 * p, q: 2.4, a: 0.09 });
    au_n(t, 0.22, 0.08, AU.dry, { type: 'highpass', f: 3500, a: 0.06 });
  },
  jump(t, p) {
    au_o('sine', 200 * p, t, 0.11, 0.16, AU.dry, { f1: 380 });
    au_n(t, 0.09, 0.09, AU.dry, { type: 'bandpass', f: 900, f1: 2400, q: 1 });
  },
  special(t, p) {
    au_n(t, 0.4, 0.45, AU.room, { type: 'bandpass', f: 280 * p, fm: 2600 * p, f1: 700, q: 1.5, a: 0.05 });
    au_o('sawtooth', 110 * p, t, 0.4, 0.13, AU.room, { f1: 330, lp: 700, lp1: 2600 });
    au_crackle(t + 0.05, 5, 0.3, 0.25, AU.room);
  },
  heal(t, p) {
    [392, 494, 587].forEach((f, i) => au_o('sine', f * p, t + i * 0.04, 1.0, 0.1, AU.hall, { a: 0.15 }));
    au_bell(1175 * p, t + 0.2, 1.2, 0.07, AU.hall, { r: 2, i: 1 });
  },
  swap(t, p) {
    au_clatter(t, 3, 0.09, 0.16, AU.dry);
    au_o('triangle', 480 * p, t, 0.08, 0.08, AU.room, { f1: 720 });
  },
  resonance(t, p) {
    au_bell(880 * p, t, 1.4, 0.15, AU.hall, { r: 3.01, i: 1.4 });
    au_bell(1320 * p, t + 0.06, 1.6, 0.1, AU.hall, { r: 2.01, i: 1 });
    au_n(t, 0.35, 0.12, AU.hall, { type: 'highpass', f: 3000, rev: true });
  },
  hurt(t, p) {
    au_o('sawtooth', 160 * p, t, 0.3, 0.28, AU.dry, { f1: 55, lp: 1400, lp1: 200 });
    au_n(t, 0.18, 0.5, AU.dry, { type: 'lowpass', f: 1600, f1: 300 });
    au_o('sine', 95, t, 0.28, 0.5, AU.dry, { f1: 40 });
    au_clatter(t + 0.02, 2, 0.06, 0.12, AU.dry);
  },
  enemy_die(t, p) { // bone clatter + ghostly exhale
    au_clatter(t + 0.02, 7, 0.32, 0.16, AU.room);
    au_o('sine', 150 * p, t, 0.5, 0.3, AU.room, { f1: 45 });
    au_n(t, 0.7, 0.13, AU.hall, { type: 'bandpass', f: 1300 * p, f1: 280, q: 3, a: 0.12 });
  },
  death(t) { // low choir-ish chord fading away
    [73.42, 110, 146.83, 174.61, 220].forEach((f, i) => {
      au_o('sawtooth', f, t + i * 0.05, 4.8, 0.05, AU.hall, { a: 0.5, hold: 1.4, det: -9, lp: 750, lp1: 220 });
      au_o('sawtooth', f, t + i * 0.05, 4.8, 0.05, AU.hall, { a: 0.5, hold: 1.4, det: 9, lp: 750, lp1: 220 });
    });
    au_o('sine', 62, t, 1.6, 0.5, AU.dry, { f1: 30 });
    au_n(t, 2.2, 0.15, AU.hall, { type: 'lowpass', f: 900, f1: 120, a: 0.3 });
  },
  souls(t, p) { // bell-like FM chime
    au_bell(880 * p, t, 1.1, 0.15, AU.hall, { r: 2, i: 1.3 });
    au_bell(1318.5 * p, t + 0.08, 1.3, 0.11, AU.hall, { r: 2, i: 1 });
    au_bell(1760 * p, t + 0.16, 1.0, 0.06, AU.hall, { r: 3.5, i: 0.7 });
  },
  pickup(t, p) {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => au_bell(f * p, t + i * 0.07, 1.4, 0.11, AU.hall, { r: 2, i: 1.4 }));
  },
  bonfire(t) { // ignition whoosh + crackle + warmth
    au_n(t, 0.8, 0.32, AU.room, { type: 'lowpass', f: 180, f1: 1500, q: 1.5, rev: true });
    au_crackle(t + 0.3, 16, 1.4, 0.3, AU.room);
    au_o('sine', 110, t + 0.6, 1.8, 0.14, AU.hall, { a: 0.4 });
    au_o('sine', 164.8, t + 0.7, 1.8, 0.09, AU.hall, { a: 0.4 });
  },
  levelup(t, p) { // rising arpeggio
    [0, 3, 7, 12, 15, 19].forEach((s, i) => {
      const f = 330 * p * Math.pow(2, s / 12);
      au_o('triangle', f, t + i * 0.07, 0.5, 0.09, AU.hall);
      if (i === 5) au_bell(f * 2, t + i * 0.07, 1.6, 0.09, AU.hall, { r: 2, i: 1.2 });
    });
  },
  deny(t) {
    au_o('square', 140, t, 0.1, 0.08, AU.dry, { lp: 800 });
    au_o('square', 110, t + 0.11, 0.15, 0.08, AU.dry, { lp: 700 });
  },
  clear(t) {
    au_bell(587.3, t, 2.2, 0.1, AU.hall, { r: 2, i: 1.5 });
    au_bell(880, t + 0.15, 2.4, 0.08, AU.hall, { r: 2, i: 1.2 });
    au_o('sine', 146.8, t, 2.2, 0.08, AU.hall, { a: 0.3 });
  },
  door(t) { // stone grind + thud
    au_n(t, 0.7, 0.32, AU.room, { type: 'lowpass', f: 260, f1: 900, q: 5, a: 0.1 });
    au_o('sine', 72, t + 0.6, 0.4, 0.4, AU.room, { f1: 40 });
    au_n(t + 0.6, 0.22, 0.3, AU.room, { type: 'lowpass', f: 520, f1: 150 });
  },
  slam(t, p) { // sub-sine drop + noise + debris
    au_o('sine', 140 * p, t, 0.7, 0.75, AU.dry, { f1: 32, glide: 0.35 });
    au_n(t, 0.5, 0.6, AU.room, { type: 'lowpass', f: 2400, f1: 140 });
    au_o('triangle', 900, t, 0.03, 0.28, AU.dry, { f1: 200 });
    au_clatter(t + 0.12, 5, 0.35, 0.1, AU.room);
  },
  boss_die(t) { // long rumble + distant bells
    au_n(t, 5, 0.7, AU.hall, { type: 'lowpass', f: 520, f1: 55, q: 1.5, a: 0.05 });
    au_o('sine', 90, t, 4.5, 0.6, AU.dry, { f1: 25, glide: 4 });
    au_o('sawtooth', 55, t, 3.2, 0.14, AU.room, { f1: 30, lp: 420, lp1: 70 });
    au_clatter(t + 0.1, 10, 1.6, 0.12, AU.room);
    au_bell(220, t + 1.2, 5, 0.17, AU.hall, { r: 1.4, i: 3 });
    au_bell(329.6, t + 2.1, 5, 0.12, AU.hall, { r: 1.4, i: 2.5 });
  },
  victory(t) {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => au_bell(f, t + i * 0.18, 2.6, 0.1, AU.hall, { r: 2, i: 1.2 }));
    [130.8, 196, 261.6].forEach(f => au_o('triangle', f, t, 3.5, 0.07, AU.hall, { a: 0.8, hold: 1 }));
  },
  interact(t, p) {
    au_o('triangle', 700 * p, t, 0.07, 0.12, AU.dry, { f1: 480 });
    au_n(t, 0.03, 0.1, AU.dry, { type: 'highpass', f: 3000 });
  },
  perfect(t, p) { // reverse sweep into a bright shimmer
    au_n(t, 0.22, 0.32, AU.room, { type: 'bandpass', f: 500, f1: 5200, q: 1.6, rev: true });
    [1568, 2093, 2637].forEach((f, i) => au_bell(f * p, t + 0.2 + i * 0.03, 1.4, 0.07, AU.hall, { r: 3.01, i: 0.8 }));
    au_o('sine', 3136 * p, t + 0.2, 0.9, 0.04, AU.hall, { a: 0.01 });
  },
  _blip(t, p) { // generic soft blip for unknown names
    const f = 640 * p;
    au_o('sine', f, t, 0.14, 0.1, AU.room, { f1: f * 1.25 });
    au_bell(f * 2, t + 0.02, 0.4, 0.04, AU.room, { r: 2, i: 0.8 });
  },
};
AU_SFX.parry = AU_SFX.perfect; AU_SFX.perfect_dodge = AU_SFX.perfect; AU_SFX.riposte = AU_SFX.perfect;

/** Play a synthesised sound; true when handled (the context exists). Never throws. */
function playSfx(name) {
  if (!au_ready()) return false;
  try {
    if (au_muted()) return true;
    const t = AU.ac.currentTime, key = String(name);
    if (AU.voices > AU_MAX_VOICES) return true;
    if (AU.last[key] !== undefined && t - AU.last[key] < 0.035 && t >= AU.last[key]) return true; // same sound, same instant
    AU.last[key] = t;
    const f = Object.prototype.hasOwnProperty.call(AU_SFX, key) && key[0] !== '_' ? AU_SFX[key] : AU_SFX._blip;
    f(t + 0.005, 1 + (vrand() - 0.5) * 0.08);
  } catch (e) { /* a sound must never break the game */ }
  return true;
}

// ---------------------------------------------------------------- adaptive music
/** Which music state the game is in now. */
function au_readState() {
  let sc = null, g = null;
  try { sc = scene; } catch (e) { sc = null; }
  try { g = run; } catch (e) { g = null; }
  const r = { s: 'title', root: 38, duck: 1 };
  if (sc === 'title' || sc === 'figures' || !g || !g.player) return r;
  r.root = AU_KEYS[(Math.max(1, g.depth || 1) - 1) % AU_KEYS.length];
  if (sc === 'pause') r.duck = 0.4;
  if (g.mode === 'dead' || g.player.dead) { r.s = 'dead'; return r; }
  if (g.mode === 'victory') { r.s = 'victory'; return r; }
  if (g.mode === 'bonfire' || (g.room && g.room.kind === 'rest')) { r.s = 'rest'; return r; }
  const en = g.enemies || [];
  let alive = 0, boss = false;
  for (const e of en) { if (e && e.alive !== false) { alive++; if (e.boss_name) boss = true; } }
  r.s = boss ? 'boss' : alive ? 'combat' : 'explore';
  return r;
}
function au_applyState(now) {
  const st = au_readState(), fade = Math.max(0.05, tuneOr('au_crossfade', 1.5)) / 3;
  au_setKey(st.root, now);
  if (st.s !== AU.state) {
    AU.state = st.s;
    const mix = AU_MIX[st.s] || {};
    for (const k in AU.layers) {
      const L = AU.layers[k], tg = mix[k] || 0;
      if (tg === L.target) continue;
      L.target = tg; L.g.gain.setTargetAtTime(tg, now, st.s === 'dead' ? fade * 1.3 : fade);
      if (tg === 0) L.until = now + fade * 6;
    }
  }
  const mv = tuneOr('au_music_volume', 0.35), sv = tuneOr('au_sfx_volume', 0.8), rm = tuneOr('au_reverb_mix', 0.3);
  if (st.duck !== AU.duck || mv !== AU.vol.m || sv !== AU.vol.s || rm !== AU.vol.r) {
    AU.duck = st.duck; AU.vol = { m: mv, s: sv, r: rm };
    AU.mus.gain.setTargetAtTime(mv * st.duck, now, 0.15); AU.musWet.gain.setTargetAtTime(mv * st.duck * rm, now, 0.15);
    AU.sfx.gain.setTargetAtTime(sv, now, 0.05); AU.sfxWet.gain.setTargetAtTime(sv * rm, now, 0.05);
  }
}
function au_on(k, now) { const L = AU.layers[k]; return L && (L.target > 0 || now < L.until); }

/** Schedule music step s at audio time t. */
function au_schedStep(s, t, now) {
  const R = AU.root, b = s % 16, bar = Math.floor(s / 16);
  // Bells: a sparse FM motif over the drone.
  if (au_on('bells', now)) {
    // one bar of the theme every other bar, rotating through its four bars, in the floor's voice
    const L = AU.layers.bells.g, cyc = Math.floor(s / 32), phrase = cyc % 4, inBar = s % 32;
    if (inBar < 16) for (const [st, d, ln] of AU_THEME) if (st === phrase * 16 + inBar)
      au_themeNote(au_deg(R, d, 2), t, ln * AU_STEP, 0.07, L, au_floorVoice());
    if (inBar === 24 && vrand() < 0.35) au_bell(au_deg(R, 4, 3), t, 3.5, 0.03, L, { r: 3.5, i: 1.2 });
  }
  // Combat: pulsing low toms + a minor ostinato.
  if (au_on('combat', now)) {
    const L = AU.layers.combat.g;
    if (b === 0 || b === 3 || b === 6 || b === 8 || b === 11 || b === 14) {
      const acc = b === 0 || b === 8 ? 1 : 0.65;
      au_o('sine', 130, t, 0.38, 0.4 * acc, L, { f1: 52, glide: 0.2 });
      au_n(t, 0.08, 0.16 * acc, L, { type: 'lowpass', f: 700, f1: 200 });
    }
    const od = AU_OST[b];
    au_o('sawtooth', au_deg(R, od, 1), t, 0.22, 0.05, L, { lp: 1600, lp1: 180, q: 4 });
    if (b === 15 && bar % 2 === 1) au_n(t, 0.25, 0.1, L, { type: 'highpass', f: 4000, rev: true });
  }
  // Boss: choir pad progression + heavy drums.
  if (au_on('boss', now)) {
    const L = AU.layers.boss.g;
    if (b === 0) {
      const cr = [0, 5, 3, 4][bar % 4];
      [0, 2, 4].forEach((iv, i) => {
        const f = au_deg(R, cr + iv, i === 0 ? 1 : 2);
        au_o('sawtooth', f, t, 4.6, 0.03, AU.choir, { a: 1.0, hold: 2.4, det: -10 });
        au_o('sawtooth', f, t, 4.6, 0.03, AU.choir, { a: 1.2, hold: 2.2, det: 11 });
      });
    }
    if (b === 0 || b === 6 || b === 8 || b === 10 || b === 13) {
      au_o('sine', 95, t, 0.65, b === 0 ? 0.6 : 0.42, L, { f1: 38, glide: 0.3 });
      au_n(t, 0.15, 0.22, L, { type: 'lowpass', f: 900, f1: 180 });
    }
    if (b === 12) au_bell(au_deg(R, 0, 1), t, 1.8, 0.06, L, { r: 2.76, i: 4 });
    // the theme, augmented (half speed), as a low brass line over the choir
    const ms = s % 128;
    for (const [st, d, ln] of AU_THEME) if (st * 2 === ms)
      au_o('sawtooth', au_deg(R, d, 1), t, ln * 2 * AU_STEP + 0.3, 0.06, L, { a: 0.08, hold: ln * AU_STEP * 1.6, lp: 1300, det: 4 });
  }
  // Rest: calm bonfire motif in the relative major + soft crackle.
  if (au_on('rest', now)) {
    const L = AU.layers.rest.g;
    if (b === 0) { au_o('sine', au_deg(R, 2, 1), t, 4.4, 0.04, L, { a: 1.5 }); au_o('sine', au_deg(R, 6, 1), t, 4.4, 0.03, L, { a: 1.6 }); }
    // the theme shifted two degrees up (relative major colour), at half speed: the same tune, at peace
    const ms = s % 128;
    for (const [st, d, ln] of AU_THEME) if (st * 2 === ms) au_o('triangle', au_deg(R, d + 2, 2), t, ln * 2 * AU_STEP + 0.6, 0.045, L, { a: 0.08 });
    if (vrand() < 0.5) au_crackle(t, 1, 0.2, 0.05, L);
  }
  // Title: gentle pad + slow bell melody.
  if (au_on('title', now)) {
    const L = AU.layers.title.g;
    if (b === 0) {
      const cr = [0, 5, 2, 6][bar % 4];
      [0, 2, 4].forEach((iv, i) => {
        const f = au_deg(R, cr + iv, i === 0 ? 1 : 2);
        au_o('triangle', f, t, 4.8, 0.035, L, { a: 1.5, hold: 1.6, det: -6, lp: 900 });
        au_o('sine', f, t, 4.8, 0.03, L, { a: 1.6, hold: 1.5, det: 6 });
      });
    }
    const ms = s % 64;
    for (const [st, d, ln] of AU_THEME) if (st === ms) au_bell(au_deg(R, d, 3), t, Math.max(2.6, ln * AU_STEP * 1.6), 0.065, L, { r: 2, i: 1.1, a: 0.01 });
    if (Math.floor(s / 64) % 2 === 1) for (const [st, d, ln] of AU_THEME_LOW) if (st === ms)
      au_o('triangle', au_deg(R, d, 2), t, ln * AU_STEP + 0.8, 0.03, L, { a: 0.2, hold: ln * AU_STEP * 0.7 });
  }
}

/** Look-ahead scheduler; idempotent, cheap, safe to call many times per frame. */
function au_tick() {
  if (!au_ready()) return;
  try {
    const now = AU.ac.currentTime;
    au_applyState(now);
    if (AU.nextT < now - 0.5 || AU.nextT > now + 2) AU.nextT = now + 0.05; // fell behind (hidden tab) or clock jumped
    const quiet = au_muted() || AU.voices > AU_MAX_VOICES;
    let n = 0;
    while (AU.nextT < now + AU_LOOK && n++ < 8) {
      if (!quiet) au_schedStep(AU.step, Math.max(AU.nextT, now), now);
      AU.nextT += AU_STEP; AU.step++;
    }
  } catch (e) { /* never break the frame */ }
}
/** Self-driven tick on the audio clock (title screen has no game hook): a silent source whose end runs the scheduler. */
function au_pump() {
  if (!au_ready() || typeof AU.ac.startRendering === 'function') return; // offline check contexts are ticked by the game
  try {
    const ac = AU.ac, s = ac.createConstantSource ? ac.createConstantSource() : ac.createOscillator();
    const z = au_gain(0, AU.bus); s.connect(z);
    s.onended = () => { try { s.disconnect(); z.disconnect(); } catch (e) { /* ignore */ } au_tick(); au_pump(); };
    const t = ac.currentTime; s.start(t); s.stop(t + 0.1);
  } catch (e) { /* ignore */ }
}

on('audioReady', a => au_init(a));
on('update', () => au_tick());
on('drawHud', () => au_tick());

// ---------------------------------------------------------------- sounds the feature modules call by name
// (bosses, skulls, meta, combat): each gets its own voice instead of the generic blip.
Object.assign(AU_SFX, {
  // Bellwarden
  bs_toll(t, p) { // the great bell: deep inharmonic FM strike with a long tail
    au_bell(au_midi(38) * p, t, 6, 0.32, AU.room, { r: 2.76, i: 5 });
    au_bell(au_midi(50) * p, t, 4, 0.12, AU.room, { r: 3.1, i: 2 });
    au_o('sine', 55 * p, t, 1.6, 0.4, AU.dry, { f1: 45 });
  },
  bs_clang(t, p) { au_bell(au_midi(62) * p, t, 1.4, 0.2, AU.room, { r: 2.4, i: 6 }); au_n(t, 0.06, 0.3, AU.dry, { type: 'highpass', f: 3000 }); },
  bs_chain(t, p) { au_clatter(t, 6, 0.35, 0.12, AU.room); au_n(t, 0.3, 0.08, AU.dry, { type: 'bandpass', f: 4200 * p, q: 3 }); },
  bs_hands(t, p) { au_clatter(t, 9, 0.25, 0.2, AU.dry); au_o('sine', 120 * p, t, 0.3, 0.35, AU.dry, { f1: 50 }); au_n(t, 0.2, 0.2, AU.dry, { type: 'lowpass', f: 900 }); },
  bs_crack(t, p) { au_n(t, 0.25, 0.3, AU.dry, { type: 'bandpass', f: 1800 * p, f1: 500, q: 1 }); au_clatter(t, 4, 0.2, 0.12, AU.dry); },
  bs_flash(t, p) { au_n(t, 0.3, 0.15, AU.room, { type: 'highpass', f: 6000, rev: true }); au_o('sine', 1760 * p, t, 0.25, 0.06, AU.room, { f1: 2400 }); },
  // Mother of Cinders
  bs_roar(t, p) {
    au_o('sawtooth', 70 * p, t, 1.4, 0.22, AU.dry, { f1: 48, lp: 600, a: 0.08 });
    au_o('sawtooth', 73 * p, t, 1.4, 0.18, AU.dry, { f1: 50, lp: 500, a: 0.1 });
    au_n(t, 1.2, 0.28, AU.room, { type: 'lowpass', f: 1200, f1: 250, a: 0.1 });
  },
  bs_heart(t, p) { au_o('sine', 62 * p, t, 0.28, 0.6, AU.dry, { f1: 38 }); au_o('sine', 58 * p, t + 0.2, 0.32, 0.45, AU.dry, { f1: 36 }); },
  bs_burst(t, p) { au_o('sine', 90 * p, t, 0.5, 0.5, AU.dry, { f1: 35 }); au_n(t, 0.45, 0.38, AU.room, { type: 'lowpass', f: 2400, f1: 300 }); au_crackle(t + 0.05, 10, 0.4, 0.12, AU.room); },
  bs_cinder(t, p) { au_crackle(t, 8, 0.5, 0.1, AU.room); au_n(t, 0.4, 0.08, AU.room, { type: 'bandpass', f: 2600 * p, q: 1.5 }); },
  bs_summon(t, p) { au_n(t, 0.8, 0.14, AU.room, { type: 'bandpass', f: 500, f1: 2400, q: 4, a: 0.3 }); au_bell(au_midi(74) * p, t + 0.5, 2, 0.06, AU.room, { r: 3.5, i: 1.5 }); },
  // skulls
  fireball(t, p) { au_n(t, 0.25, 0.22, AU.dry, { type: 'bandpass', f: 900 * p, f1: 2600, q: 1.2, a: 0.02 }); au_crackle(t, 3, 0.2, 0.08, AU.dry); },
  pyre_bloom(t, p) { au_n(t, 0.6, 0.25, AU.room, { type: 'lowpass', f: 3000, f1: 700, a: 0.05 }); au_o('sine', 110 * p, t, 0.5, 0.25, AU.dry, { f1: 70 }); au_crackle(t, 8, 0.6, 0.1, AU.room); },
  stance(t, p) { au_o('sine', 880 * p, t, 0.5, 0.08, AU.room, { a: 0.05 }); au_n(t, 0.3, 0.05, AU.room, { type: 'highpass', f: 5000, a: 0.1 }); },
  parry(t, p) { au_bell(au_midi(84) * p, t, 1.2, 0.18, AU.room, { r: 2.0, i: 3 }); au_o('triangle', 2200 * p, t, 0.08, 0.2, AU.dry, { f1: 900 }); au_n(t, 0.06, 0.25, AU.dry, { type: 'highpass', f: 3500 }); },
  upheaval(t, p) { au_o('sine', 70 * p, t, 0.4, 0.5, AU.dry, { f1: 40 }); au_n(t, 0.35, 0.35, AU.dry, { type: 'lowpass', f: 900, f1: 150 }); au_clatter(t + 0.05, 5, 0.25, 0.12, AU.dry); },
  dig(t, p) { au_n(t, 0.12, 0.25, AU.dry, { type: 'lowpass', f: 1400 * p, f1: 300 }); au_o('triangle', 320 * p, t, 0.06, 0.12, AU.dry, { f1: 160 }); },
  shatter(t, p) { for (let i = 0; i < 6; i++) au_bell(au_midi(88 + i * 2) * p, t + i * 0.015, 0.6, 0.05, AU.room, { r: 3.7, i: 2 }); au_n(t, 0.2, 0.3, AU.dry, { type: 'highpass', f: 4500 }); },
  // meta / combat
  charm(t, p) { au_bell(au_midi(76) * p, t, 1.8, 0.09, AU.room, { r: 3.5, i: 1.2 }); au_bell(au_midi(83) * p, t + 0.12, 1.8, 0.07, AU.room, { r: 3.5, i: 1.2 }); au_bell(au_midi(88) * p, t + 0.24, 2.2, 0.06, AU.room, { r: 3.5, i: 1.2 }); },
  ember_ready(t, p) { au_o('sine', 660 * p, t, 0.3, 0.06, AU.room, { a: 0.02 }); au_o('sine', 990 * p, t + 0.08, 0.35, 0.05, AU.room, { a: 0.02 }); au_crackle(t, 2, 0.15, 0.05, AU.room); },
  kindle(t, p) { au_crackle(t, 10, 0.6, 0.12, AU.room); au_o('sine', 220 * p, t, 0.8, 0.12, AU.room, { a: 0.1 }); au_bell(au_midi(69) * p, t + 0.2, 2, 0.06, AU.room, { r: 2, i: 1.1 }); },
  offering(t, p) { au_n(t, 0.9, 0.2, AU.room, { type: 'lowpass', f: 2500, f1: 400, a: 0.1 }); au_bell(au_midi(62) * p, t + 0.3, 3, 0.1, AU.room, { r: 2.76, i: 2 }); au_bell(au_midi(69) * p, t + 0.55, 3, 0.07, AU.room, { r: 2.76, i: 2 }); },
  candle_relight(t, p) { au_crackle(t, 4, 0.2, 0.08, AU.room); au_bell(au_midi(81) * p, t + 0.05, 1.6, 0.07, AU.room, { r: 2, i: 1 }); },
  curse(t, p) { au_o('sawtooth', 110 * p, t, 1.2, 0.08, AU.room, { f1: 98, lp: 700, a: 0.2 }); au_o('sawtooth', 116 * p, t, 1.2, 0.07, AU.room, { f1: 103, lp: 700, a: 0.2 }); au_n(t, 1, 0.08, AU.room, { type: 'bandpass', f: 300, q: 4, a: 0.3 }); },
  run_end(t, p) { [0, -2, -4, -7].forEach((d, i) => au_bell(au_midi(62 + d) * p, t + i * 0.45, 3.5, 0.08, AU.room, { r: 2, i: 1.1 })); au_o('sine', 49, t, 3, 0.25, AU.room, { a: 0.5 }); },
});
