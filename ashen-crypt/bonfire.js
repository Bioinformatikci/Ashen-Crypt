// PROTOTYPE - NOT FOR PRODUCTION
// Question: do three plain lines, what you have now and what the next step makes it, make the choice at a bonfire quick?
// The bonfire's three upgrades: more life, more stamina, more damage. The levels are still kept as vigor, endurance and strength,
// so a saved game loses nothing; prices and steps are as they were (config.js). Drawn by uc_bonfire (px_ui.js), bought in Game.input.
// Check: design/v102/bonfire_check.js.
const BF_READ = { vigor: p => p.maxHp, endurance: p => p.maxStamina, strength: p => Math.round(p.dmgMult * 100) };
/** [name, now, next] for each line, as this hero has it: skull, curses and charms counted in. Changes nothing. */
function bf_rows(g) {
  return STATS.map(([key, name]) => {
    const read = BF_READ[key], unit = key === 'strength' ? '%' : '', now = read(g.player); let next = now;
    g.stats[key]++; try { next = read(g.player); } finally { g.stats[key]--; }
    return [name, now + unit, next + unit];
  });
}
