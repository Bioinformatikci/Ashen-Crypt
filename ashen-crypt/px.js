// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does hand-drawn pixel art (free packs) look less machine-made than the painted pieces?
// Frame-by-frame sprite sheets for the hero, enemies and bosses. PX_DEF (px_data.js) says which
// sheets exist; anything without a sheet keeps its current drawing. Drawing only: no game state is
// written here except a cosmetic clock per figure.

/** Loaded sheets by file. */
/** Contact shadow under anything standing at (x, y): three stepped rows of whole pixels, w wide. */
function px_shadow(x, y, w, a = 90) {
  const u = 1.5, n = Math.max(4, Math.round(w / 2 / u)), X = Math.round(x / u) * u; G.fillStyle = rgba([6, 4, 14], a);
  for (const [i, k] of [[-2, 0.62], [-1, 0.9], [0, 1], [1, 0.72]]) { const h = Math.round(n * k) * u; G.fillRect(X - h, y + i * u, h * 2, u); }
}
const PX_IMG = {};
/** White copies of sheets for the hit flash, by file. */
const PX_WHITE = {};
function px_load(file) {
  if (file in PX_IMG) return;
  PX_IMG[file] = null;
  const im = new Image(); im.src = 'assets/px/' + file;
  im.decode().then(() => { PX_IMG[file] = im; }, () => {});
}
for (const group of ['chars', 'props']) for (const k in (PX_DEF[group] || {})) for (const a of Object.values(PX_DEF[group][k].anims || {})) px_load(a.file);
for (const k in (PX_DEF.bg || {})) for (const l of PX_DEF.bg[k].layers) px_load(l.file);
for (const k in (PX_DEF.tiles || {})) px_load(PX_DEF.tiles[k].file);

function px_white(file) {
  let c = PX_WHITE[file]; if (c) return c;
  const im = PX_IMG[file]; if (!im) return null;
  const L = makeLayer(im.width, im.height); L.drawImage(im, 0, 0);
  L.globalCompositeOperation = 'source-atop'; L.fillStyle = '#fff6e8'; L.fillRect(0, 0, im.width, im.height);
  return (PX_WHITE[file] = L.canvas);
}
/** True when the figure's sheets have all loaded. */
function px_ready(key) {
  const d = PX_DEF.chars[key]; if (!d) return false;
  for (const a of Object.values(d.anims)) if (!PX_IMG[a.file]) return false;
  return true;
}
/** Frame index of anim a at time t (s); hold: freeze on the last frame. */
function px_frame(a, t, hold) {
  const n = a.frames.length, i = Math.floor(t * (a.fps || 10));
  return a.loop === false || hold ? Math.min(n - 1, i) : ((i % n) + n) % n;
}
/** Draws frame i of animation `anim` of figure `key` with its feet at (x, y) (screen px). Returns false if it can't. */
function px_draw(key, anim, i, x, y, facing, o = {}) {
  const d = PX_DEF.chars[key]; if (!d) return false;
  const a = d.anims[anim] || d.anims.idle, im = PX_IMG[a.file]; if (!im) return false;
  const [col, row] = a.frames[Math.min(i, a.frames.length - 1)], fw = a.fw || d.fw, fh = a.fh || d.fh;
  const s = (d.scale || 1) * (o.scale || 1), fx = a.foot ? a.foot[0] : d.foot[0], fy = a.foot ? a.foot[1] : d.foot[1];
  const flip = (facing >= 0 ? 1 : -1) * (d.facesLeft ? -1 : 1);
  G.save();
  G.imageSmoothingEnabled = false;
  G.translate(Math.round(x), Math.round(y)); G.scale(flip * s, s);
  if (o.alpha !== undefined) G.globalAlpha *= o.alpha;
  const sx = (a.x0 || 0) + col * fw, sy = (a.y0 || 0) + row * fh;
  G.drawImage(im, sx, sy, fw, fh, -fx, -fy, fw, fh);
  if (o.flash > 0) { const w = px_white(a.file); if (w) { G.globalAlpha *= Math.min(1, o.flash); G.drawImage(w, sx, sy, fw, fh, -fx, -fy, fw, fh); } }
  G.restore();
  return true;
}

// ---------------------------------------------------------------- the hero
/** Which animation the hero shows, and how far into it. */
function px_heroAnim(p, d) {
  const A = d.anims, has = n => !!A[n];
  if (p.dead) return ['death', p.pxDeadT || 0, true];
  if (p.action === 'attack') {
    const n = p.airAtk && has('airAttack') ? 'airAttack' : has('attack' + (p.comboStep + 1)) ? 'attack' + (p.comboStep + 1) : 'attack';
    return [n, p.actionT / Math.max(0.05, p.actionDur) * A[n].frames.length / (A[n].fps || 10), true];
  }
  if (p.action === 'dodge') return [has('roll') ? 'roll' : 'run', p.actionT / Math.max(0.05, p.actionDur) * (A.roll || A.run).frames.length / ((A.roll || A.run).fps || 10), true];
  if (p.action === 'special') return [has('cast') ? 'cast' : 'attack', p.actionT, true];
  if (p.action === 'heal') return [has('heal') ? 'heal' : 'idle', p.actionT, has('heal')];
  if (p.hurtT > 0 && has('hurt')) return ['hurt', 0.3 - p.hurtT, true];
  if (!p.onGround) return [p.vel.y < 0 && has('jump') ? 'jump' : has('fall') ? 'fall' : 'jump', p.pxAirT || 0, true];
  if (p.crouching && has('crouch')) return ['crouch', p.pxT, false];
  if (Math.abs(p.vel.x) > 30 && has('run')) return ['run', p.pxT, false];
  return ['idle', p.pxT, false];
}
const px_prevHeroDraw = Player.prototype.draw;
Player.prototype.draw = function (cam) {
  const sk = this.action ? SK(this.actionSkull) : this.skull, key = PX_DEF.hero[sk.key] || PX_DEF.hero.default;
  if (!key || !px_ready(key)) return px_prevHeroDraw.call(this, cam);
  const d = PX_DEF.chars[key], [anim, t, hold] = px_heroAnim(this, d), a = d.anims[anim] || d.anims.idle;
  const blink = this.iframes > 0 && this.action !== 'dodge' && Math.trunc(this.iframes * 20) % 2 === 0;
  const x = this.rect.centerx - cam, y = this.rect.bottom;
  px_shadow(x, y, 28, this.onGround ? 90 : 40);
  px_draw(key, anim, px_frame(a, t, hold), x, y, this.facing, { alpha: blink ? 0.45 : 1, flash: this.hurtT > 0.18 ? 0.8 : 0 });
  if (d.tint && sk.key !== 'wanderer') { /* skull colour shown by the HUD; the sheet is the same body */ }
};
on('update', (g, dt) => {
  const p = g.player; if (!p) return;
  p.pxT = (p.pxT || 0) + dt;
  p.pxAirT = p.onGround ? 0 : (p.pxAirT || 0) + dt;
  p.pxDeadT = p.dead ? (p.pxDeadT || 0) + dt : 0;
  for (const e of g.enemies) if (e) { e.pxT = (e.pxT || 0) + dt; e.pxDeadT = e.alive ? 0 : (e.pxDeadT || 0) + dt; }
});

// ---------------------------------------------------------------- enemies and bosses
/** Enemy state -> animation name, in order of preference. */
const PX_STATE = {
  idle: ['idle'], chase: ['run', 'walk', 'idle'], move: ['walk', 'run', 'idle'], stalk: ['walk', 'idle'], retreat: ['walk', 'run'],
  hover: ['idle', 'fly'], windup: ['windup', 'attack'], attack: ['attack'], swing: ['attack'], bite: ['attack'], lunge: ['attack'],
  slam: ['attack2', 'attack'], throw: ['cast', 'attack'], cast: ['cast', 'attack'], breath: ['attack2', 'cast', 'attack'], dive: ['attack', 'fly'],
  recover: ['recover', 'idle'], stagger: ['hurt', 'idle'], stunned: ['hurt', 'idle'], broken: ['death'], pile: ['death'],
  hang: ['hang', 'idle'], tremble: ['hang', 'idle'], drop: ['fall', 'jump', 'idle'], landed: ['idle'], intro: ['intro', 'idle'], open: ['cast', 'idle'], blink: ['cast', 'idle'],
};
function px_enemyAnim(en, d) {
  const want = !en.alive ? ['death'] : PX_STATE[en.state] || ['idle'];
  const name = want.find(n => d.anims[n]) || 'idle', a = d.anims[name];
  const t = !en.alive ? en.pxDeadT || 0 : en.state_t || 0;
  // a windup without its own frames holds the attack's first frames for its length
  if (name === 'attack' && en.state === 'windup') return [name, Math.min(a.frames.length * 0.4, (t / Math.max(0.1, en.windup_len || (en.t && en.t.windup) || 0.5)) * a.frames.length * 0.4) / (a.fps || 10), true];
  const once = ['attack', 'attack2', 'cast', 'death', 'hurt', 'fall', 'intro', 'windup'].includes(name);
  return [name, once ? t : en.pxT || 0, once];
}
/** Puts the sheet on an enemy class when PX_DEF.enemies names one for its kind. */
function px_enemyDraw(cls) {
  if (!cls || !cls.prototype || Object.prototype.hasOwnProperty.call(cls.prototype, '__px')) return;
  const prev = cls.prototype.draw;
  const draw = function (cam) {
    const key = PX_DEF.enemies[this.kind];
    if (!key || !px_ready(key)) return prev.call(this, cam);
    const d = PX_DEF.chars[key], [anim, t, hold] = px_enemyAnim(this, d), a = d.anims[anim] || d.anims.idle;
    const r = this.rect, boss = !!(this.boss_name || this.bs_boss), s = 1; // the sheet's own scale is final, so pixels stay whole
    const fly = typeof ea2_FLY !== 'undefined' && ea2_FLY.has(this.kind), x = r.centerx - cam, y = fly ? r.centery : r.bottom;
    if (!fly) px_shadow(x, y, r.w * 1.2 * s);
    const bob = fly ? Math.sin((this.pxT || 0) * 3.1) * 3 : 0;
    px_draw(key, anim, px_frame(a, t, hold), x, y + bob, this.facing || 1, { scale: s, flash: this.flash > 0 ? 0.85 : 0 });
    if (this.alive && !boss) _artHpBar(hurtBox(this).move(-cam, 0), this.hp / (this.max_hp || this.hp));
  };
  draw.__ea2 = true; // its own feet and scale: no squash-and-tilt layer on top
  cls.prototype.draw = draw; cls.prototype.__px = true;
}
[() => Enemy, () => Wisp, () => Reassembler, () => PyrePriest, () => Mourner, () => KilnMatron,
  () => e2_Gnawer, () => e2_Censer, () => e2_Lantern, () => e2_Bonehound,
  () => typeof bs_Bellwarden !== 'undefined' ? bs_Bellwarden : null, () => typeof bs_EmberRoot !== 'undefined' ? bs_EmberRoot : null,
].forEach(get => { try { px_enemyDraw(get()); } catch (e) { /* class not loaded */ } });

// ---------------------------------------------------------------- rooms
/** Background: the theme's colour, a row of pixel panels at a slow parallax and a few columns nearer. */
const px_prevBackground = se_background;
se_background = function (th, cam, time) {
  const d = PX_DEF.bg[th.key], im = d && PX_IMG[d.layers[0].file];
  if (!im) { if (!window.PX_ONLY) return px_prevBackground(th, cam, time); rect(d ? d.fill : [14, 12, 22], 0, 0, W, H); return true; }
  const k = d.scale, room = typeof ra_room === 'function' ? ra_room() : null, plan = room && ra_plan(room); let fill = d.fill; // rooms_alive.js: each room starts at its own stretch of wall
  if (d.hall) fill = d.fillPx || (d.fillPx = px_pixel(im));
  rect(fill, 0, 0, W, H);
  G.save(); G.imageSmoothingEnabled = false;
  if (d.hall) {
    const [hw, hh_, floor] = d.hall, top = FLOOR_Y - floor * k;
    for (let x = -_artMod(cam * d.speed + (plan ? plan.phase : 0), hw * k); x < W; x += hw * k) G.drawImage(im, Math.round(x), top, hw * k, hh_ * k);
  } else {
    const top = FLOOR_Y + 22 - 192 * k, pan = i => i === 'oven' ? [0, 96] : d.panels[i];
    const widths = d.widths || (d.widths = d.order.map(i => (pan(i)[1] + 10) * k)), cycle = widths.reduce((a, b) => a + b, 0);
    let x = -_artMod(cam * d.speed + (plan ? plan.phase : 0), cycle);
    for (let j = 0; x < W; j = (j + 1) % d.order.length) {
      const [px, pw] = pan(d.order[j]), X = Math.round(x);
      if (x + pw * k > 0) {
        if (d.order[j] === 'oven') px_oven(d, X, FLOOR_Y - 6, k, time, j);
        else G.drawImage(im, px, 0, pw, 192, X, top, pw * k, 192 * k);
        if (d.order[j] === 1 && typeof px_watch === 'function') px_watch(X + 4 * k, top, k, j, time); // the same pillar, painted into the panel
      }
      x += widths[j];
    }
  }
  if (room) ra_drawWall(room, cam, time);
  // nearer columns, darker, faster
  const col = PX_IMG[d.layers[1].file];
  if (col && !(room && ra_noPillar(room))) {
    const sp = 900, f = cam * 0.7 + (plan ? plan.near : 0), o = _artMod(f, sp), b0 = Math.floor(f / sp), ck = 2;
    for (let i = -1; i < Math.ceil(W / sp) + 1; i++) if (hh(b0 + i) < 0.55) {
      const X = Math.round(i * sp - o + 300 * hh((b0 + i) * 7)), Y = Math.round(FLOOR_Y + 30 - 190 * ck); G.drawImage(col, X, Y, 114 * ck, 190 * ck); for (let y = Y - 38 * ck; y > -44 * ck; y -= 44 * ck) G.drawImage(col, 58, 12, 13, 44, X + 58 * ck, y, 13 * ck, 44 * ck); // its shaft goes on up into the dark
      if (typeof px_watch === 'function') px_watch(X, Y, ck, b0 + i, time);
    }
  }
  G.restore();
  // the panels' candles and torches light the room
  return true;
};
/** An oven mouth in the far wall with the artist's flames burning in it. */
function px_oven(d, x, base, k, time, seed) {
  const im = PX_IMG[d.layers[2].file], fl = PX_IMG[d.layers[3].file]; if (!im || !fl) return;
  G.drawImage(im, x, base - 48 * k, 96 * k, 48 * k);
  G.save(); G.beginPath(); G.rect(x + 18 * k, base - 36 * k, 60 * k, 36 * k); G.clip();
  for (let i = 0; i < 3; i++) { const f = Math.floor(time * 8 + i * 1.7 + seed) % 4; G.drawImage(fl, f * 44, 0, 44, 52, x + (8 + i * 18) * k, base - (i === 1 ? 50 : 44) * k, 44 * k, 52 * k); }
  G.restore();
  glowAdd(x + 48 * k, base - 16 * k, 110, [46, 16, 6], 0.7 + 0.08 * Math.sin(time * 7 + seed));
}
/** The picture's own top left colour, so the wall above it goes on seamlessly. */
function px_pixel(im) { const L = makeLayer(1, 1); L.setTransform(1, 0, 0, 1, 0, 0); L.drawImage(im, 0, 0, 1, 1, 0, 0, 1, 1); return [...L.getImageData(0, 0, 1, 1).data.slice(0, 3)]; }
/** Floors and ledges: stone slabs from the tileset, repeated along the solid; a ledge is the slab's top. */
const px_prevSolid = drawSolid;
drawSolid = function (r, isFloor) {
  const th = typeof _artTheme !== 'undefined' && _artTheme ? _artTheme.key : 'ossuary', d = PX_DEF.tiles[th], im = d && PX_IMG[d.file];
  if (!im) return px_prevSolid(r, isFloor);
  const k = d.scale, tall = r.h > 40;
  G.save(); G.imageSmoothingEnabled = false;
  G.beginPath(); G.rect(r.x, r.y - d.lip * k, r.w, r.h + d.lip * k); G.clip();
  let i = Math.round(r.w * 7 + r.h), x = r.x; // not from r.x: that moves with the camera and the stones would flicker
  while (x < r.right && x < W) {
    const [sx, sy, sw, sh] = d.slabs[Math.floor(hh(i++) * d.slabs.length)];
    if (x + sw * k > 0) {
      if (tall) for (let y = r.y - d.lip * k, row = 0; y < r.bottom; y += (sh - 2) * k, row++) G.drawImage(im, sx, row ? sy + 8 : sy, sw, row ? sh - 8 : sh, Math.round(x), Math.round(y), sw * k, (row ? sh - 8 : sh) * k);
      else G.drawImage(im, sx, sy, sw, 12, Math.round(x), Math.round(r.y - d.lip * k), sw * k, 12 * k);
    }
    x += sw * k;
  }
  G.restore();
};

// ---------------------------------------------------------------- the Bellwarden's priest
/** The priest under the bell is a sheet figure; the bell, chains and telegraphs stay as they are. */
const px_prevBellPriest = bs_drawPriest;
bs_drawPriest = function (b, cam, bake) {
  const key = PX_DEF.bosses && PX_DEF.bosses.bellwarden;
  if (bake || !key || !px_ready(key)) return px_prevBellPriest(b, cam, bake);
  const d = PX_DEF.chars[key], st = b.state;
  const anim = /toll|dissonance|hands|staff/.test(st) && d.anims.cast ? 'cast' : 'idle', a = d.anims[anim];
  const t = anim === 'cast' ? b.state_t : b.anim_t, x = b.rect.centerx - cam, y = b.floor_y - (st === 'stunned' ? -14 : 0);
  px_shadow(x, b.floor_y, 80, 120);
  if (st === 'intro') { G.save(); G.globalAlpha = clamp01(b.state_t / 1.2); }
  px_draw(key, anim, px_frame(a, t, anim === 'cast' && !/toll|dissonance/.test(st)), x, y, b.facing, { flash: b.flash > 0 ? 0.8 : 0 });
  if (st === 'intro') G.restore();
};
