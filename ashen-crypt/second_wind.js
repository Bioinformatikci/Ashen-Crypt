// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does one get-back-up per bonfire, and a one-hit developer mode, make the whole run easier to see?
// Date: 2026-12-12
'use strict';
// v0.8.2 Second Wind: the first lethal blow after a bonfire does not end the life. The bones fall, then stand up again
//   with part of the HP. One charge per run start; resting at a bonfire refills it.
// v1.0.2: every bonfire lets you rest once. After the Second Wind it takes a fallen hero back once, if they ever reached it; then it is out.
//   room.bf_used rested here, room.bf_n times it has called, room.bf_back it is out. No bonfire left to call: the run ends (meta.js).
//   g.secondWind = charges (0/1)   g.swT = s left of the fall-and-rise (0: not running)
// Developer mode (title screen, devMode in game.js): every hit kills (damageEnemy); here only the on-screen tag.
on('runStart', g => { g.secondWind = 1; g.swT = 0; });
on('rest', g => { if (df_restRaises()) g.secondWind = 1; lp_used(g, true); });
on('respawn', g => { g.swT = 0; });
/** Asked on the step the player's HP is 0: true keeps the run going. */
on('deathIntercept', g => {
  if (g.swT > 0) return true;
  if (!(g.secondWind > 0) || !tune.sw_enabled) return undefined;
  const p = g.player;
  g.secondWind--; lp_used(g); g.swT = tune.sw_time; p.riseT = g.swT; p.riseN = (p.riseN || 0) + 1;
  p.action = null; p.buffered = null; p.resetCombo();
  if (p.rect.top > 540) p.place(70, g.room.floor_y - p.H); // fell out of the room: rise at its entrance
  g.sfx('death'); g.addTrauma(0.6);
  return true;
});
on('update', (g, dt) => {
  if (!(g.swT > 0)) return;
  const p = g.player; g.swT = Math.max(0, g.swT - dt); p.riseT = g.swT;
  const x = p.rect.centerx, y = p.rect.bottom;
  if (g.swT < tune.sw_time * 0.5 && Math.floor(g.swT * 30) !== Math.floor((g.swT + dt) * 30)) // embers gather while the bones climb
    g.particles.burst(x + vuniform(-26, 26), y - 4, PAL.EMBER, 2, 70, 0.6, 2.4, -260);
  if (g.swT > 0) return;
  p.hp = Math.max(1, Math.ceil(p.maxHp * Math.min(1, tune.sw_hp + tune.meta_wick_hp * ((typeof META === 'object' && META.shrines.candle) || 0)))); p.stamina = p.maxStamina; p.iframes = tune.sw_iframes; p.hurtT = 0;
  for (const e of g.enemies) if (e.alive && !e.boss_name && e.vel && typeof e.vel.x === 'number' && Math.abs(e.rect.centerx - x) < 130) e.vel.x = 380 * (e.rect.centerx < x ? -1 : 1);
  g.sfx('resonance'); g.addTrauma(0.35); g.toast('The bones rise again');
  g.particles.burst(x, y - 26, PAL.EMBER, 34, 320, 0.8, 3.4, -80); g.particles.burst(x, y - 26, PAL.GOLD, 14, 220, 0.6, 2.4, -80);
});
on('drawBack', (g, cam) => { // the glow the bones climb out of
  if (!(g.swT > 0)) return;
  const p = g.player, k = 1 - g.swT / tune.sw_time;
  glowAdd(p.rect.centerx - cam, p.rect.bottom - 14, 30 + 50 * k, [150, 74, 24], 0.3 + 0.7 * k);
});
on('drawHud', g => {
  if (g.secondWind !== undefined && tune.sw_enabled) { // under the flasks: a skull that is lit while the charge is there, and the fire that would still take you back
    const x = 34, y = 108, on_ = g.secondWind > 0;
    if (on_) glowAdd(x, y, 18, [110, 56, 18], 0.6 + 0.2 * Math.sin(g.time * 3));
    G.save(); if (!on_) G.globalAlpha *= 0.28;
    drawSkullIcon(x, y, 'wanderer', on_ ? PAL.EMBER : [90, 84, 100], 1, 8); G.restore();
    const fire = bonfireOf(g), calls = !!(fire && fire.visited && bonfireCalls(fire) > 0);
    if (calls) { glowAdd(x + 24, y, 16, [120, 56, 16], 0.6); _flame([x + 24, y + 9], 12, 20, g.time, 3); }
    else { G.save(); G.globalAlpha *= 0.28; line([90, 84, 100], [x + 18, y + 8], [x + 30, y + 4], 2.5); line([90, 84, 100], [x + 18, y + 4], [x + 30, y + 8], 2.5); G.restore(); }
  }
  if (g.dev) artText('DEVELOPER MODE', 'bold 11px ' + SANS, PAL.EMBER, 480, 68, 220, 'center', 2);
});

// ---------------------------------------------------------------- the bonfire: one rest, one call
/** This floor's bonfire room, or undefined. */
function bonfireOf(g) { return g.rooms && g.rooms.find(r => r.kind === 'rest'); }
/** Times it can still take the hero back (difficulty.js: once; twice on Easy, never on Real Experience). */
function bonfireCalls(room) { return room.bf_back ? 0 : df_calls() - (room.bf_n || 0); }
/** 1 burning, 0.5 low (someone has rested here), 0 out (it has taken someone back). */
function bonfireLit(room) { return room.bf_back ? 0 : room.bf_used ? 0.5 : 1; }
/** What F would do here, or null at a fire that gives nothing more. It asks twice: the rest is spent for good. */
function bonfirePrompt(g, room) {
  if (bonfireLit(room) < 1) return null;
  return g.time < (room.bf_sure || 0) ? 'F  Again to rest: it burns for you once' : 'F  Rest at bonfire';
}
function bonfireUse(g, room) {
  if (bonfireLit(room) < 1) return;
  if (g.time >= (room.bf_sure || 0)) { room.bf_sure = g.time + 4; return; }
  room.bf_used = true; g.rest();
}
/** After a death: true when this floor's bonfire takes the hero back (respawn then starts there). */
function bonfireCall(g) {
  const fire = bonfireOf(g); if (!fire || !fire.visited || bonfireCalls(fire) < 1) return false;
  fire.bf_n = (fire.bf_n || 0) + 1; fire.bf_back = bonfireCalls(fire) < 1; g.checkpoint = g.rooms.indexOf(fire); lp_used(g); return true;
}
/** A fire that has given its rest (k 0.5: a small flame, embers) or everything (0: cold bones and a thread of smoke). */
function drawLowBonfire(r, time, k) {
  const x = r.centerx, y = r.bottom;
  if (typeof pr_ok === 'function' && pr_ok()) {
    if (k) glowAdd(x, y - 16, 70, [80, 34, 10], 0.9);
    pr_s('sword', x, y - 9); pr_s('bones', x - 13, y + 1); pr_s('bones', x + 15, y + 1, { flip: true });
    if (k) { pr_fire('torchfire', x - 4, y - 7, time, 2, { k: 2 }); pr_fire('candlefire', x + 14, y - 7, time, 5); pr_fire('candlefire', x - 17, y - 6, time, 8); }
  } else if (k) _flame([x, y - 6], 14, 22, time, 2);
  for (let i = 0; i < 3; i++) { const p = _artMod(time * 0.25 + i / 3, 1); circle([120, 112, 128], x + Math.sin(time + i * 2) * 5 * p, y - 24 - p * 46, 2 + p * 3, 0, 70 * (1 - p)); }
}
