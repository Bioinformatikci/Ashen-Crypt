// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does one get-back-up per bonfire, and a one-hit developer mode, make the whole run easier to see?
// Date: 2026-12-12
'use strict';
// v0.8.2 Second Wind: the first lethal blow after a bonfire does not end the life. The bones fall, then stand up again
//   with part of the HP. One charge per run start; resting at a bonfire refills it (a candle respawn does not).
//   g.secondWind = charges (0/1)   g.swT = s left of the fall-and-rise (0: not running)
// Developer mode (title screen, devMode in game.js): every hit kills (damageEnemy); here only the on-screen tag.
on('runStart', g => { g.secondWind = 1; g.swT = 0; });
on('rest', g => { g.secondWind = 1; });
on('respawn', g => { g.swT = 0; });
/** Asked on the step the player's HP is 0: true keeps the run going. */
on('deathIntercept', g => {
  if (g.swT > 0) return true;
  if (!(g.secondWind > 0) || !tune.sw_enabled) return undefined;
  const p = g.player;
  g.secondWind--; g.swT = tune.sw_time; p.riseT = g.swT; p.riseN = (p.riseN || 0) + 1;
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
  p.hp = Math.max(1, Math.ceil(p.maxHp * tune.sw_hp)); p.stamina = p.maxStamina; p.iframes = tune.sw_iframes; p.hurtT = 0;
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
  if (g.secondWind !== undefined && tune.sw_enabled) { // beside the candles: a skull that is lit while the charge is there
    const x = 30 + (g.meta_maxCandles || 0) * 18 + 10, y = 108, on_ = g.secondWind > 0;
    if (on_) glowAdd(x, y, 18, [110, 56, 18], 0.6 + 0.2 * Math.sin(g.time * 3));
    G.save(); if (!on_) G.globalAlpha *= 0.28;
    drawSkullIcon(x, y, 'wanderer', on_ ? PAL.EMBER : [90, 84, 100], 1, 8); G.restore();
  }
  if (g.dev) artText('DEVELOPER MODE', 'bold 11px ' + SANS, PAL.EMBER, 480, 68, 220, 'center', 2);
});
