// PROTOTYPE - NOT FOR PRODUCTION
// Question: does one slow, strong blow beside the quick combo give the hero enough to choose from, without touching the quick one?
// Heavy attack: hold the attack button. The press still gives its light hit at once, exactly as before; a button still down after hv_hold
// raises the blade (action 'hvWind'), and letting go strikes. Let go too early and nothing is spent and the combo goes on.
//   While the blade is up he is slow and open, and gets no stamina back: a hit ends it. Dodge, jump, skill, flask or skull swap leave it at once.
//   The blow (action 'attack' with p.hv, counted as a combo's last hit by weapons and charms) breaks a guard and a poised foe's balance.
//   Bosses take its damage only. On the ground only. A weapon with a charged move of its own (HV_OWN) keeps the button for that.
// p.hvHeld s the button has been down   p.hv this swing is the heavy blow   p.hvGo let go in time: strikes when the blade is up
// Check: design/v102/heavy_check.js.
Object.assign(CONFIG, {
  hv_on: { value: 1, min: 0, max: 1, step: 1 },
  hv_hold: { value: 0.32, min: 0.15, max: 0.8, step: 0.01 },    // s the button is down before the blade goes up (and the light swing is over)
  hv_wind: { value: 0.45, min: 0.2, max: 1.2, step: 0.01 },     // s of wind-up before the blow can fall
  hv_commit: { value: 0.5, min: 0, max: 1, step: 0.05 },        // share of the wind-up after which letting go still strikes, once it is over
  hv_time: { value: 0.42, min: 0.2, max: 1, step: 0.01 },       // s, the blow (slow skulls: their own swing, when that is longer)
  hv_dmg: { value: 2.8, min: 1, max: 6, step: 0.05 },             // damage: x the skull's own (light hit 1.25, the combo's last hit 2)
  hv_cost: { value: 25, min: 0, max: 80, step: 1 },             // stamina, paid when it falls
  hv_lock: { value: 0.55, min: 0, max: 2, step: 0.05 },         // s without attacks after it
  hv_reach: { value: 1.6, min: 1, max: 2.5, step: 0.05 },       // length of the blow: x the skull's reach
  hv_up: { value: 16, min: 0, max: 60, step: 1 },               // px the blow reaches higher than a light one
  hv_move: { value: 0.3, min: 0, max: 1, step: 0.05 },          // share of the run speed with the blade up
  hv_shove: { value: 320, min: 0, max: 800, step: 10 },         // px/s a poised foe is pushed back
  hv_slash: { value: 1.35, min: 1, max: 2, step: 0.05 },        // size of the drawn cut
});
const HV_OWN = new Set(['hollowfang', 'stormrib', 'crook']);     // Afterknell has no charged move: it gets the heavy blow
/** Can the hero use the heavy blow with what he holds? */
const hv_ok = g => tune.hv_on > 0 && !(g.weapon && HV_OWN.has(g.weapon.id));
const hv_ready = p => p.action === 'hvWind' && p.actionT >= tune.hv_wind;

/** Leaves the wind-up; the combo it interrupted can still go on. */
function hv_drop(p) { p.action = null; p.hvGo = false; p.comboStep = p.hvStep || 0; p.comboT = Math.max(0, (p.hvChain || 0) - p.actionT); }
function hv_strike(p) {
  p.hvGo = false; if (!p.spend(tune.hv_cost)) { hv_drop(p); p.game.sfx('deny'); return; }
  const base = p.skull.atk_time, dur = Math.max(tune.hv_time, base) / pipe('attackSpeed', 1, p);
  p.swingK = dur / base; p.start('attack', dur); p.hv = true; p.comboStep = 2; p.comboT = 0; p.comboLock = dur + tune.hv_lock;
  if (p.actionSkull === 'wick') p.hvShotT = p.game.time + 1.5;
  p.vel.x = p.facing * tune.pc_step_in;
}
function hv_step(p, dt, keyDown) {
  const g = p.game, held = keyDown('KeyJ'); p.hvHeld = held ? (p.hvHeld || 0) + dt : 0;
  if (p.action === 'hvWind') {
    if (p.dead || !p.onGround || !hv_ok(g)) { hv_drop(p); return; }
    p.staminaWait = Math.max(p.staminaWait, dt * 1.5); // no rest with the blade up
    const dir = (keyDown('KeyD') ? 1 : 0) - (keyDown('KeyA') ? 1 : 0); if (dir) p.facing = dir;
    if (!held && !p.hvGo) { if (p.actionT < tune.hv_wind * tune.hv_commit) { hv_drop(p); return; } p.hvGo = true; }
    if (hv_ready(p)) {
      if (!p.hvRung) { p.hvRung = true; g.sfx('hvReady'); g.particles.star(p.rect.centerx - p.facing * 14, p.rect.top - 6, 20, 0.12, SK(p.actionSkull).color); }
      if (p.hvGo) hv_strike(p);
    }
  } else if (held && p.hvHeld >= tune.hv_hold && p.action === null && p.onGround && p.comboLock <= 0 && p.hurtT <= 0 && !p.buffered && !p.dead && p.stamina > 0 && hv_ok(g)) {
    p.hvStep = p.comboStep; p.hvChain = p.comboT; p.hvGo = p.hvRung = false; p.start('hvWind', 99);
  }
}
{
  const P = Player.prototype, update0 = P.update, cancel0 = P.canCancelIntoDodge, box0 = P._rawHitbox, dmg0 = Game.prototype.damageEnemy;
  P.update = function (dt, solids, keyDown) { hv_step(this, dt, keyDown); update0.call(this, dt, solids, keyDown); };
  P.canCancelIntoDodge = function () { return this.action === 'hvWind' || cancel0.call(this); };
  P._rawHitbox = function () {
    const h = box0.call(this); if (!h || !this.hv || this.action !== 'attack') return h;
    const b = h[0], w = b.w * tune.hv_reach / tune.pc_fin_reach;
    return [new R(this.facing > 0 ? b.x : b.right - w, b.y - tune.hv_up, w, b.h + tune.hv_up), h[1] * hv_scale()];
  };
  /** Under the heavy blow a raised shield and a braced foe count as weak, whatever the skull's own damage. */
  Game.prototype.damageEnemy = function (en, dmg, fromX, source = 'melee', opts) {
    if (!hv_blow(this, source)) return dmg0.call(this, en, dmg, fromX, source, opts);
    const M = TABLES.mourner, C = CONFIG.nf_mare_break, was = [M.break_dmg, C.value]; M.break_dmg = C.value = 0;
    try { return dmg0.call(this, en, dmg, fromX, source, opts); } finally { [M.break_dmg, C.value] = was; }
  };
}
/** The blow is built on the combo's last hit: this turns that hit's damage into its own. */
const hv_scale = () => tune.hv_dmg / (tune.pc_dmg * tune.pc_fin_dmg);
const hv_blow = (g, src) => { const p = g.player; return !!p && ((src === 'melee' && p.hv && p.action === 'attack') || (src === 'projectile' && p.hvShotT > g.time && p.actionSkull === 'wick')); };
on('actionStart', p => { p.hv = false; });                       // hv_strike sets it after the start
on('wickShots', (l, p) => (p.hv ? l.map(b => [b[0] * hv_scale(), b[1]]) : undefined));
on('moveSpeed', (v, p) => (p.action === 'hvWind' ? v * tune.hv_move : undefined));
on('playerHurt', p => { if (p.action === 'hvWind' && !ask('playerPoise', p)) hv_drop(p); });
on('input', (g, c) => { const p = g.player; if (p.action === 'hvWind' && ['Space', 'KeyE', 'KeyL', 'KeyU', 'KeyI', 'KeyO', 'Skill4'].includes(c)) { hv_drop(p); p.hvHeld = 0; } return undefined; });
on('enemyHit', (g, en, out, died, src) => {
  if (died || en.boss_name || !en.alive || !en.t || !en.t.poise || en.blocked || typeof en.setState !== 'function' || !hv_blow(g, src)) return;
  en.setState('stagger'); en.vel.x = tune.hv_shove * (en.rect.centerx >= g.player.rect.centerx ? 1 : -1);
});

// ---------------------------------------------------------------- how it looks and sounds: the hero's own drawings (px_hero.js), a larger cut (hero_slash.js)
/** Frame of the raised blade: the first swing's gathering, held at its height. */
const hv_frame = (a, t) => Math.min(a.w - 1, Math.floor(t / (tune.hv_wind * 0.6) * a.w));
on('drawFront', (g, cam) => {
  const p = g.player; if (!p || p.action !== 'hvWind' || p.dead || !pv_ready()) return;
  const el = pv_el(SK(p.actionSkull).color), x = p.rect.centerx - cam, y = p.rect.centery, q = p.actionT / tune.hv_wind;
  if (q < 1) pv('ring', el, 2 - pv_f(q, 0, 2), x, y, 1, 0.35 + 0.4 * q);                                                   // closing in on him
  else { const f = Math.floor((p.actionT - tune.hv_wind) * 9) % 6; if (f < 3) pv('glint', el, f, x - p.facing * 14, p.rect.top - 6); } // the blade is ready
});
if (typeof AU_SFX === 'object') Object.assign(AU_SFX, {
  hvWind(t, p) { au_n(t, 0.4, 0.14, AU.dry, { type: 'bandpass', f: 260 * p, f1: 900 * p, q: 2, a: 0.3 }); },
  hvReady(t, p) { au_o('triangle', 880 * p, t, 0.09, 0.12, AU.dry, { f1: 1320 }); },
});
