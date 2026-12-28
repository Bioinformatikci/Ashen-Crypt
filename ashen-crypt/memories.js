// PROTOTYPE - NOT FOR PRODUCTION
// Question: does a worn skull that now and then remembers its own life make the player care whose head it was?
// Very rarely, when a fight is over, the worn skull lets slip a memory: one or two short lines under the action, nothing stops.
// At most one a floor, none twice in a game. The words are in story_text.js (STORY_SKULLS). Drawing and text only: no rng(), no rules.
// The skeleton forgets it all when the game ends, and with the heads everything they could do (STORY_FORGET, shown by meta.js).
// Check: design/v102/memory_check.js.
Object.assign(CONFIG, {
  mm_chance: { value: 0.06, min: 0, max: 1, step: 0.01 },       // that a won fight brings a memory back
  mm_wait: { value: 1.2, min: 0, max: 5, step: 0.1 },           // s after the last foe
  mm_time: { value: 4.4, min: 1, max: 10, step: 0.1 },          // s a line stays
});
on('runStart', g => { g.mm_told = new Set(); g.mm_floor = ''; });
/** The memories of a skull not told in this game yet: [index, lines]. */
function mm_left(g, key) {
  const l = typeof STORY_SKULLS === 'object' && STORY_SKULLS ? STORY_SKULLS[key] : null; if (!Array.isArray(l)) return [];
  return l.map((m, i) => [i, (Array.isArray(m) ? m : [m]).filter(s => typeof s === 'string' && s.trim())]).filter(([i, m]) => m.length && !g.mm_told.has(key + i));
}
function mm_tell(g) {
  const key = g.skulls[g.skullIdx], l = mm_left(g, key); if (!l.length) return false;
  const [i, m] = l[Math.floor(vrand() * l.length) % l.length]; g.mm_told.add(key + i); g.mm_floor = g.lap + ':' + g.depth;
  m.forEach((s, k) => storySay(g, s.trim(), { who: SK(key).name.toUpperCase(), dur: tune.mm_time, delay: tune.mm_wait + k * tune.mm_time, col: SK(key).color })); return true;
}
on('update', g => {
  const r = g.room; if (!r || r.mm_done || g.mode !== 'play') return; if (!g.mm_told) g.mm_told = new Set();
  if (!r.cleared) { r.mm_fought = true; return; } r.mm_done = true;
  if (r.mm_fought && r.kind !== 'boss' && g.mm_floor !== g.lap + ':' + g.depth && vrand() < tune.mm_chance) mm_tell(g);
});
