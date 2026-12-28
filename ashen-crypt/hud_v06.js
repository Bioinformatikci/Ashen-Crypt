// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does the Pygame version's combat feel and Ash Echo loop work the same in the browser, with tunable values?
// Date: 2026-12-07
'use strict';
// Owner A6 (v0.6): HUD for the new systems, cached icons, pause-screen panels and the v0.6 sound effects.
// Everything registers only when CONFIG.v06_content.value === 1; with it 0 this file does nothing.
// Reads (never writes) the shared state of the v0.6 contract defensively: missing data = nothing drawn.
//   run.weapon / WEAPONS (A4), run.relic / run.legend / RELICS (A5), TABLES.skulls[k].skills/passive (A2/A3),
//   CODEX_REACT / codexSeen / localStorage 'ashen-crypt-codex' (A1).
// Layout (960×540 HUD space), chosen so nothing v0.5 moves:
//   - skull resource pips: gems set into the top edge of the worn skull's slot (x 24.., y 482)
//   - weapon slot: charm-sized slot right after the 3 charm slots (x 250, y 498); name flashes above it on change
//   - skills 2, 3 and 4: right-aligned rows with their keys at the bottom right (lowest y 516), clear of the boss bar
//   - Reliquary slot (relic, legend badge): bottom-right corner (x 906, y 498)
//   - pause: side panels "ARMS" (left) and "REACTION CODEX" (right) beside the v0.5 panel, plus a v0.6 controls line

const HV_ON = typeof CONFIG === 'object' && !!CONFIG.v06_content && CONFIG.v06_content.value === 1;

if (HV_ON) {
  Object.assign(CONFIG, {
    hv_name_flash: { value: 1.8, min: 0, max: 4, step: 0.1 },   // s the weapon name shows above its slot after a change
    hv_pip_pulse: { value: 6, min: 0, max: 14, step: 0.5 },     // rad/s pulse of ready pips
  });

  // ---------------------------------------------------------------- cached icons (drawn once at SPRITE_K)
  const HV_ICONS = new Map();
  /** Returns a cached canvas of `size` view px drawn by draw(cx, cy, size) at SPRITE_K resolution. */
  function hv_icon(key, size, draw, id) {
    let c = HV_ICONS.get(key);
    if (!c) {
      const ctx = makeLayer(size * SPRITE_K, size * SPRITE_K);
      ctx.scale(SPRITE_K, SPRITE_K);
      const old = setTarget(ctx);
      try { draw(size / 2, size / 2, size); } catch (e) { /* a broken icon draws nothing */ } finally { setTarget(old); }
      c = ctx.canvas; c.uiId = id;
      if (HV_ICONS.size > 96) HV_ICONS.clear();
      HV_ICONS.set(key, c);
    }
    return c;
  }
  /** Draws a cached icon canvas centred at (x, y), size view px, alpha 0..255. */
  globalThis.hv_weaponIcon = (id, size) => hv_weaponIcon(id, size); // the hub weapon rack shows the same icons
  function hv_blit(c, x, y, size, a = 255) {
    if (c.uiId && ui_hudIcon(c.uiId, x, y, size, a)) return; // pixel icons (px_ui.js)
    G.save(); if (a < 255) G.globalAlpha *= Math.max(0, a) / 255;
    G.drawImage(c, x - size / 2, y - size / 2, size, size); G.restore();
  }
  function hv_stroke(col, lw, a, path) { G.beginPath(); path(); G.strokeStyle = css(col, a === undefined ? 255 : a); G.lineWidth = lw; G.lineCap = 'round'; G.stroke(); }
  function hv_bolt(col, x, y, s, lw) {
    lines(col, false, [[x + s * 0.2, y - s * 0.5], [x - s * 0.15, y], [x + s * 0.12, y], [x - s * 0.2, y + s * 0.5]], lw);
  }
  const HV_WEAPON_DRAW = {
    hollowfang(cx, cy, S, col) { // a curved fang with a void slit in it
      const k = S / 28;
      poly([214, 204, 180], [[cx - 8 * k, cy + 10 * k], [cx - 4 * k, cy - 2 * k], [cx + 3 * k, cy - 9 * k], [cx + 10 * k, cy - 11 * k], [cx + 4 * k, cy - 3 * k], [cx - 2 * k, cy + 6 * k], [cx - 5 * k, cy + 12 * k]]);
      poly([150, 140, 122], [[cx - 8 * k, cy + 10 * k], [cx - 4 * k, cy - 2 * k], [cx + 3 * k, cy - 9 * k], [cx + 10 * k, cy - 11 * k], [cx + 4 * k, cy - 3 * k], [cx - 2 * k, cy + 6 * k], [cx - 5 * k, cy + 12 * k]], 1);
      ellipse(col, cx - 3.5 * k, cy - 8 * k, 5 * k, 9 * k);
      ellipse([20, 8, 34], cx - 1.1 * k, cy - 5 * k, 2.6 * k, 6 * k);
      rect([90, 70, 60], cx - 9 * k, cy + 9 * k, 6 * k, 4 * k, 0, 1);
    },
    stormrib(cx, cy, S, col) { // a rib-bone spear with a storm-coloured head
      const k = S / 28;
      line([200, 188, 160], [cx - 10 * k, cy + 10 * k], [cx + 6 * k, cy - 6 * k], 2.4 * k, undefined, 'round');
      for (let i = 0; i < 3; i++) { const t = -0.4 + i * 0.3, px = cx - 2 * k + t * 16 * k, py = cy + 2 * k - t * 16 * k; line([170, 158, 132], [px, py], [px + 3 * k, py + 3 * k], 1.2 * k); }
      poly(col, [[cx + 4 * k, cy - 8 * k], [cx + 12 * k, cy - 12 * k], [cx + 8 * k, cy - 4 * k]]);
      poly([235, 245, 255], [[cx + 6 * k, cy - 8 * k], [cx + 10.5 * k, cy - 10.5 * k], [cx + 8 * k, cy - 6 * k]]);
      hv_bolt([255, 250, 200], cx - 6 * k, cy - 6 * k, 9 * k, 1.4 * k);
    },
    crook(cx, cy, S, col) { // a mourning crook: staff + hook, a grave mote hanging from it
      const k = S / 28;
      line([110, 86, 64], [cx - 6 * k, cy + 12 * k], [cx + 1 * k, cy - 6 * k], 2.4 * k, undefined, 'round');
      hv_stroke([150, 120, 90], 2.4 * k, 255, () => G.arc(cx + 5 * k, cy - 6 * k, 4.2 * k, Math.PI, Math.PI * 2.1));
      line([90, 80, 100], [cx + 9.2 * k, cy - 5.5 * k], [cx + 9.2 * k, cy + 0 * k], 0.8 * k);
      circle(col, cx + 9.2 * k, cy + 2.5 * k, 2.8 * k);
      circle([240, 240, 255], cx + 8.6 * k, cy + 1.8 * k, 1 * k);
    },
    afterknell(cx, cy, S, col) { // a gauntlet fist with two echo rings
      const k = S / 28;
      for (const [r, a] of [[11, 110], [8, 190]]) hv_stroke(col, 1.3 * k, a, () => G.arc(cx + 2 * k, cy, r * k, -0.9, 0.9));
      rect([120, 126, 140], cx - 9 * k, cy - 6 * k, 11 * k, 12 * k, 0, 2.5 * k);
      for (let i = 0; i < 3; i++) rect([170, 176, 190], cx - 8 * k, cy - 5 * k + i * 4 * k, 9 * k, 2.6 * k, 0, 1);
      rect([90, 94, 110], cx - 12 * k, cy - 3 * k, 4 * k, 8 * k, 0, 1.5 * k);
      rect([60, 62, 76], cx - 9 * k, cy - 6 * k, 11 * k, 12 * k, 1, 2.5 * k);
    },
  };
  function hv_weaponIcon(id, size) {
    const d = typeof WEAPONS === 'object' && WEAPONS[id];
    if (!d) return null;
    const col = Array.isArray(d.color) ? d.color : PAL.GOLD;
    const fn = HV_WEAPON_DRAW[id] || ((cx, cy, S, c) => { line([200, 190, 170], [cx - S * 0.3, cy + S * 0.3], [cx + S * 0.3, cy - S * 0.3], S * 0.1); circle(c, cx + S * 0.3, cy - S * 0.3, S * 0.12); });
    return hv_icon('w|' + id + '|' + size, size, (cx, cy, S) => fn(cx, cy, S, col), id);
  }
  /** Relic glyph: a bone-set gem; legend: an eight-pointed gold star with a coloured core. */
  function hv_relicIcon(id, size) {
    const d = typeof RELICS === 'object' && RELICS[id];
    if (!d) return null;
    const col = Array.isArray(d.color) ? d.color : PAL.GOLD, legend = d.tier === 'legend';
    return hv_icon('r|' + id + '|' + size, size, (cx, cy, S) => {
      const k = S / 28;
      if (legend) {
        const pts = [];
        for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + i * Math.PI / 8, r = (i % 2 ? 5 : 12) * k; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
        poly(PAL.GOLD, pts); poly([120, 84, 30], pts, 1);
        circle(col, cx, cy, 4.2 * k); circle([255, 255, 255], cx - 1.2 * k, cy - 1.2 * k, 1.3 * k, 0, 200);
      } else {
        const hex = [];
        for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + i * Math.PI / 3; hex.push([cx + Math.cos(a) * 10 * k, cy + Math.sin(a) * 10 * k]); }
        poly([214, 204, 180], hex); poly([120, 110, 96], hex, 1);
        poly(col, [[cx, cy - 6 * k], [cx + 5 * k, cy], [cx, cy + 6 * k], [cx - 5 * k, cy]]);
        poly(scaleCol(col, 1.4), [[cx, cy - 6 * k], [cx + 2 * k, cy - 1 * k], [cx - 2 * k, cy - 1 * k]]);
      }
    }, id);
  }

  // ---------------------------------------------------------------- small helpers
  const hv_col = (c, def) => (Array.isArray(c) && c.length >= 3 ? c : def);
  function hv_skullRow(g) { const k = g.skulls && g.skulls[g.skullIdx]; return (k && TABLES.skulls[k]) || null; }
  /** Key or button of skill slot idx (0..3). */
  function hv_label(idx) {
    let pad = false; try { pad = typeof padLast !== 'undefined' && padLast; } catch (e) { pad = false; }
    const kl = c => (typeof keyLabelFor === 'function' ? keyLabelFor(c) : c.replace('Key', ''));
    const pl = c => (typeof padLabelFor === 'function' ? padLabelFor(c) : null);
    const c = ['KeyU', 'KeyI', 'KeyO', 'Skill4'][idx];
    return pad ? pl(c) || kl(c) : kl(c);
  }
  /** A row of pips centred at cx: n filled of max, colour col; pulse 0..1 brightens the filled ones. */
  function hv_pips(cx, y, n, max, col, pulse, span = 40, r = 3) {
    if (!(max > 0)) return;
    const step = max > 1 ? Math.min(r * 2 + 3, span / (max - 1)) : 0, x0 = cx - step * (max - 1) / 2;
    for (let i = 0; i < max; i++) {
      const x = x0 + i * step, on = i < n;
      circle(ART_UI.ink, x, y + 0.5, r + 1.4);
      circle(on ? (pulse > 0 ? lerpCol(col, [255, 250, 230], 0.45 * pulse) : col) : [40, 36, 50], x, y, r);
      if (on) circle([255, 255, 255], x - r * 0.35, y - r * 0.35, r * 0.35, 0, 170);
      else circle([90, 82, 100], x, y, r, 1, 200);
    }
  }
  /** The skill rows of the bottom right, top to bottom: [label, skill, slot, y]. */
  function hv_rows(p) {
    const rows = []; for (let i = 1; i <= 3; i++) { const d = p.skillAt(i); if (d) rows.push([hv_label(i), d, i, 0]); } // no key is shown that does nothing
    rows.forEach((r, i) => { r[3] = 516 - (rows.length - 1 - i) * 22; }); return rows;
  }
  /** Left edge of the rows a boss's life bar would meet, their countdown included. */
  globalThis.hv_rowsLeft = p => hv_rows(p).reduce((x, r) => r[3] < 490 ? x : Math.min(x, 896 - 30 - 6 - Math.max(18, artTextW(r[0], 'bold 12px ' + SANS) + 10) - artTextW(r[1].name, 'bold 13px ' + SANS)), 896);
  const HV_WRAP = new Map();
  /** Splits s into lines no wider than w in font (cached), at most maxL lines (last one gets an ellipsis). */
  function hv_wrap(s, font, w, maxL) {
    const key = s + '\u0001' + font + '\u0001' + w + '\u0001' + maxL;
    let out = HV_WRAP.get(key);
    if (out) return out;
    out = []; let cur = '';
    for (const word of String(s).split(/\s+/)) {
      const t = cur ? cur + ' ' + word : word;
      if (artTextW(t, font) <= w || !cur) cur = t; else { out.push(cur); cur = word; }
    }
    if (cur) out.push(cur);
    if (out.length > maxL) { out.length = maxL; out[maxL - 1] = out[maxL - 1].replace(/\s*\S*$/, '') + '…'; }
    if (HV_WRAP.size > 200) HV_WRAP.clear();
    HV_WRAP.set(key, out);
    return out;
  }
  const HV = { lastWp: null, nameT: 0, t: 0 };

  // ---------------------------------------------------------------- HUD
  on('drawHud', g => {
    const p = g.player; if (!p || !g.skulls) return;
    const t = g.time || 0, dt = Math.max(0, Math.min(0.1, t - HV.t)); HV.t = t;
    const sk = hv_skullRow(g), pulseW = tune.hv_pip_pulse || 6;
    // 1) skull resource pips on the worn skull's slot (top edge)
    const pas = sk && sk.passive;
    if (pas && pas.max > 0) {
      const x = 24 + g.skullIdx * 52, n = typeof p.resGet === 'function' ? p.resGet(pas.key) : 0;
      const col = hv_col(pas.color, sk.color || PAL.GOLD), full = n >= pas.max;
      hv_pips(x + 23, 482, Math.min(n, pas.max), pas.max, col, full ? 0.5 + 0.5 * Math.sin(t * pulseW) : 0, 38, pas.max > 5 ? 2.4 : 3);
      if (n > pas.max) artText(String(Math.floor(n)), 'bold 11px ' + SANS, col, x + 44, 474, 255, 'right');
    }
    // 2) weapon slot (after the charm slots)
    const w = g.weapon, wd = w && typeof WEAPONS === 'object' ? WEAPONS[w.id] : null;
    const sx = 250, sy = 498, cs = 30;
    const wid = wd ? w.id : null;
    if (wid !== HV.lastWp) { HV.lastWp = wid; HV.nameT = wid ? tune.hv_name_flash : 0; }
    HV.nameT = Math.max(0, HV.nameT - dt);
    const wcol = wd ? hv_col(wd.color, PAL.GOLD) : null;
    const rmax = wd && wd.res ? wd.res.max | 0 : 0, rv = w ? Math.min(rmax, w.res | 0) : 0;
    let wr = false; try { wr = typeof weaponReady === 'function' && !!weaponReady(g); } catch (e) { wr = false; }
    const ready = !!(wd && (p.chargeArmed || wr || (rmax > 0 && rv >= rmax)));
    const pz = ready ? 0.5 + 0.5 * Math.sin(t * pulseW) : 0;
    if (wd && p.chargeArmed) glowAdd(sx + cs / 2, sy + cs / 2, 34, scaleCol(wcol, 0.6), 0.6 + 0.3 * pz);
    rect(ART_UI.ink, sx - 3, sy - 3, cs + 6, cs + 6, 0, 7, 220);
    rect(wd ? [44, 38, 54] : [26, 23, 32], sx, sy, cs, cs, 0, 5);
    rect(wd ? scaleCol(wcol, 0.8) : [70, 64, 80], sx, sy, cs, cs, 1.5, 5);
    if (wd) {
      const ic = hv_weaponIcon(w.id, 26); if (ic) hv_blit(ic, sx + cs / 2, sy + cs / 2 - 1, 26);
      for (let i = 0; i < (w.temper | 0); i++) { const tx = sx + 5 + i * 6, ty = sy + 5; poly(PAL.GOLD, [[tx, ty - 3], [tx + 3, ty], [tx, ty + 3], [tx - 3, ty]]); }
      if (rmax > 0) {
        if (rmax <= 6) hv_pips(sx + cs / 2, sy + cs + 0.5, rv, rmax, wcol, pz, 24, 2);
        else artText(`${rv}/${rmax}`, 'bold 10px ' + SANS, wcol, sx + cs - 2, sy + cs - 5, 255, 'right');
      }
      if (p.chargeArmed) rect(lerpCol(wcol, [255, 255, 255], 0.5), sx - 2, sy - 2, cs + 4, cs + 4, 2, 6, 200 + 55 * pz);
      if (HV.nameT > 0 && !(g.cb && g.cb.newSlotT > 0)) { // a charm's name has the row to itself
        const nm = wd.name + (w.temper ? ' +' + w.temper : ''), k = Math.min(1, HV.nameT * 2);
        artText(nm, 'bold 13px ' + SANS, wcol, sx, sy - 30, 255 * k, 'left');
      }
    } else {
      line([52, 46, 62], [sx + 9, sy + 21], [sx + 21, sy + 9], 2); line([52, 46, 62], [sx + 8, sy + 16], [sx + 14, sy + 22], 2);
    }
    // 3) rows of skills 2, 3 and 4 (bottom right) and 4) the Reliquary slot
    const xR = 896, f = 'bold 13px ' + SANS;
    const rows = hv_rows(p);
    for (const [lab, def, idx, y] of rows) {
      const name = def ? def.name || def.id : 'Rite', grey = !def;
      const cd = def && p.skillCd ? p.skillCd[idx] || 0 : 0, cdMax = idx === 1 ? tune.sp_free_cd : def && def.cd > 0 ? def.cd : 1;
      const have = def && def.res ? p.resGet(def.res) : Infinity, cost = def && def.cost ? def.cost : 0;
      const ok = def && cd <= 0, full = ok && have >= cost; // without its resource a Rite works, but weakly: lit, no glow
      const kw = Math.max(18, artTextW(lab, 'bold 12px ' + SANS) + 10), nw = artTextW(name, f);
      const x = xR - kw - 6 - nw;
      artKeycap(x, y, lab, grey ? 110 : 235);
      if (cd > 0) { const fr = clamp01(cd / cdMax); rect(ART_UI.ink, x, y - 9, kw * fr, 17, 0, 4, 170); artText(cd.toFixed(1), '12px ' + SANS, PAL.MUTED, x - 5, y, 255, 'right'); }
      artText(name, f, grey ? [96, 88, 106] : full ? [212, 200, 184] : ok ? [168, 156, 150] : PAL.MUTED, x + kw + 6, y, grey ? 200 : 255, 'left');
      if (full && cost > 0) glowAdd(x + kw / 2, y, 16, scaleCol(hv_col(pas && pas.color, PAL.GOLD), 0.5), 0.4 + 0.2 * Math.sin(t * pulseW));
    }
    const rx = 906, ry = 498;
    const rel = typeof RELICS === 'object' && g.relic ? RELICS[g.relic] : null, leg = typeof RELICS === 'object' && g.legend ? RELICS[g.legend] : null;
    const rc = rel ? hv_col(rel.color, PAL.GOLD) : null;
    rect(ART_UI.ink, rx - 3, ry - 3, cs + 6, cs + 6, 0, 7, 220);
    rect(rel ? [44, 38, 54] : [26, 23, 32], rx, ry, cs, cs, 0, 5);
    rect(rel ? scaleCol(rc, 0.8) : [70, 64, 80], rx, ry, cs, cs, 1.5, 5);
    if (rel) { const ic = hv_relicIcon(g.relic, 26); if (ic) hv_blit(ic, rx + cs / 2, ry + cs / 2, 26); }
    else { const c = rx + cs / 2, m = ry + cs / 2; poly([52, 46, 62], [[c, m - 7], [c + 6, m - 3.5], [c + 6, m + 3.5], [c, m + 7], [c - 6, m + 3.5], [c - 6, m - 3.5]], 1); }
    if (leg) { // the legend sits as a badge on the reliquary's top-right corner
      glowAdd(rx + cs, ry, 16, [120, 90, 20], 0.5 + 0.2 * Math.sin(t * 3));
      circle(ART_UI.ink, rx + cs, ry, 9); const ic = hv_relicIcon(g.legend, 18); if (ic) hv_blit(ic, rx + cs, ry, 18);
    }
  });

  // ---------------------------------------------------------------- pause: ARMS + REACTION CODEX side panels
  const HV_CODEX_DEF = [ // fallback when status.js exposes no CODEX_REACT
    ['arcflash', 'Arc Flash', 'burn', 'shock'], ['feverspark', 'Fever Spark', 'shock', 'rot'], ['miasma', 'Miasma Flare', 'burn', 'rot'],
    ['grounding', 'Grounding', 'weighted', 'shock'], ['collapse', 'Collapse', 'weighted', 'rent'], ['pyrestake', 'Pyre Stake', 'snare', 'burn'],
    ['statichold', 'Static Hold', 'slow', 'shock'],
  ];
  const HV_ST_COL = { burn: [255, 130, 50], shock: [150, 200, 255], rot: [150, 200, 90], slow: [140, 170, 220], weighted: [120, 130, 170], snare: [230, 120, 150], rent: [150, 90, 210] };
  const hv_cap = s => String(s || '?').charAt(0).toUpperCase() + String(s || '?').slice(1);
  /** [{id, name, a, b, col}] from CODEX_REACT (array or object, several shapes accepted) or the fallback. */
  function hv_codexList() {
    let src = null;
    try { if (typeof CODEX_REACT !== 'undefined' && CODEX_REACT) src = CODEX_REACT; } catch (e) { src = null; }
    const norm = (id, e) => {
      e = e || {};
      const parts = e.parts || e.pair || (e.a ? [e.a, e.b] : null) || (typeof e.recipe === 'string' ? e.recipe.split(/\s*\+\s*/) : null) || [];
      const fb = HV_CODEX_DEF.find(d => d[0] === id);
      const a = parts[0] || (fb && fb[2]), bb = parts[1] || (fb && fb[3]);
      return { id, name: e.name || (fb && fb[1]) || hv_cap(id), a, b: bb, col: hv_col(e.color, lerpCol(HV_ST_COL[a] || PAL.GOLD, HV_ST_COL[bb] || PAL.GOLD, 0.5)) };
    };
    if (Array.isArray(src)) return src.map(e => (typeof e === 'string' ? norm(e) : norm(e.id, e)));
    if (src && typeof src === 'object') return Object.keys(src).map(k => norm(k, src[k]));
    return HV_CODEX_DEF.map(d => norm(d[0]));
  }
  let hv_seenCache = null, hv_seenAt = -1;
  function hv_seen(id, now) {
    try { if (typeof codexSeen === 'function') return !!codexSeen(id); } catch (e) { /* fall through */ }
    if (hv_seenCache === null || Math.abs(now - hv_seenAt) > 1) {
      hv_seenAt = now; hv_seenCache = {};
      try {
        const v = JSON.parse(localStorage.getItem('ashen-crypt-codex') || 'null');
        if (Array.isArray(v)) for (const k of v) hv_seenCache[k] = true;
        else if (v && typeof v === 'object') { const o = v.seen || v; for (const k in o) if (o[k]) hv_seenCache[k] = true; }
      } catch (e) { /* unreadable codex = nothing seen */ }
    }
    return !!hv_seenCache[id];
  }
  /** Weapon, relic and legend. Everything in reading size when it fits, the descriptions in small print when it does not. */
  function hv_drawArms(g, x, y, w, h) {
    artText('IN YOUR HANDS', HV_READ, [190, 160, 130], x + w / 2, y + 26, 255, 'center', 3);
    artDivider(x + w / 2, y + 42, w - 40, [170, 140, 120], 200);
    const list = [], wd = g.weapon && typeof WEAPONS === 'object' ? WEAPONS[g.weapon.id] : null;
    if (wd) list.push([hv_weaponIcon(g.weapon.id, 24), wd.name + (g.weapon.temper ? ' +' + g.weapon.temper : ''), hv_col(wd.color, PAL.TEXT), 'weapon', wd.desc]);
    for (const id of [g.relic, g.legend]) { const d = id && typeof RELICS === 'object' ? RELICS[id] : null; if (d) list.push([hv_relicIcon(id, 24), d.name, hv_col(d.color, PAL.TEXT), d.tier === 'legend' ? 'legend' : 'relic', d.desc]); }
    const size = big => list.reduce((s, e) => s + 44 + hv_wrap(e[4] || '', big ? HV_READ : HV_SMALL, w - 32, 12).length * (big ? 15 : 13), 0), big = size(true) <= h - 70, f = big ? HV_READ : HV_SMALL, lh = big ? 15 : 13;
    let yy = y + 66;
    for (const [icon, name, col, sub, desc] of list) {
      if (icon) hv_blit(icon, x + 30, yy + 3, 24);
      artText(name, artTextW(name, HV_READ) <= w - 58 ? HV_READ : HV_SMALL, lerpCol(col, PAL.BONE, 0.25), x + 48, yy - 4, 255, 'left');
      artText(sub, HV_SMALL, PAL.MUTED, x + 48, yy + 11, 255, 'left');
      const ls = hv_wrap(desc || '', f, w - 32, 12); ls.forEach((l, i) => artText(l, f, [206, 192, 200], x + 16, yy + 30 + i * lh, 255, 'left'));
      yy += 44 + ls.length * lh;
    }
    if (!list.length) ['Nothing yet.', 'Mardle sells arms;', 'bosses leave relics.'].forEach((l, i) => artText(l, HV_READ, i ? PAL.MUTED : PAL.TEXT, x + 16, yy + i * 18, 255, 'left'));
  }
  /** Reactions found so far: which two afflictions, laid on one enemy, make what. */
  function hv_drawCodex(g, x, y, w, h) {
    artText('REACTIONS', HV_READ, [190, 160, 130], x + w / 2, y + 26, 255, 'center', 3);
    artDivider(x + w / 2, y + 42, w - 40, [170, 140, 120], 200);
    const list = hv_codexList(), now = g.time || 0, n = list.filter(e => hv_seen(e.id, now)).length, rowH = Math.min(36, (h - 100) / Math.max(1, list.length));
    list.forEach((e, i) => {
      const yy = y + 66 + i * rowH, seen = hv_seen(e.id, now);
      poly(seen ? e.col : [70, 62, 80], [[x + 20, yy - 4], [x + 24, yy], [x + 20, yy + 4], [x + 16, yy]]);
      artText(seen ? e.name : 'not found yet', HV_READ, seen ? lerpCol(e.col, PAL.BONE, 0.25) : [140, 128, 146], x + 34, yy - (seen ? 5 : 0), 255, 'left');
      if (seen) artText(`${hv_cap(e.a)} + ${hv_cap(e.b)}`, HV_SMALL, [196, 182, 196], x + 34, yy + 9, 255, 'left');
    });
    artText(`${n} of ${list.length} found`, HV_SMALL, PAL.MUTED, x + w / 2, y + h - 20);
  }
  const HV_READ = 'bold 13px ' + SANS, HV_SMALL = '12px ' + SANS;
  /** The two side panels' contents on the pause screen (their frames are drawn by ui_crypt.js). */
  globalThis.hv_sides = (g, y, h) => { hv_drawArms(g, 12, y, 210, h); hv_drawCodex(g, 738, y, 210, h); };
  if (typeof Game === 'function' && Game.prototype && typeof Game.prototype.drawPause === 'function') {
    const hv_prevPause = Game.prototype.drawPause;
    Game.prototype.drawPause = function (controlsLine) {
      hv_prevPause.call(this, controlsLine);
      try {
        artPanel(14, 74, 176, 300, [170, 150, 190]); artPanel(770, 74, 176, 300, [170, 150, 190]);
        hv_drawArms(this, 14, 74, 176, 300); hv_drawCodex(this, 770, 74, 176, 300);
        const kl = c => (typeof keyLabelFor === 'function' ? keyLabelFor(c) : c.replace('Key', ''));
        rect(PAL.BLACK, 0, 428, 960, 28, 0, 0, 170);
        artControls(`${kl('KeyU')} skill 1   ${kl('KeyI')} skill 2   ${kl('KeyO')} skill 3   ${kl('Skill4')} skill 4   ${kl('KeyJ')} hold: weapon charge`, 960 / 2, 442, 210);
      } catch (e) { /* the pause screen must never break */ }
    };
  }

  // ---------------------------------------------------------------- sounds (v6_* names from the contract)
  if (typeof AU_SFX === 'object') Object.assign(AU_SFX, {
    v6_pull(t, p) { // sub-bass hum + air rushing inward
      au_o('sine', 48 * p, t, 0.7, 0.42, AU.dry, { f1: 82, a: 0.08 });
      au_n(t, 0.55, 0.26, AU.room, { type: 'bandpass', f: 2600 * p, f1: 260, q: 2.6, rev: true });
    },
    v6_crash(t, p) { // stone crash: heavy thud, grit, debris
      au_o('sine', 120 * p, t, 0.6, 0.7, AU.dry, { f1: 30, glide: 0.3 });
      au_n(t, 0.45, 0.55, AU.room, { type: 'lowpass', f: 1800, f1: 120 });
      au_clatter(t + 0.08, 6, 0.3, 0.12, AU.room);
    },
    v6_rot(t, p) { // wet bubbles
      for (let i = 0; i < 4; i++) au_o('sine', (170 + i * 55) * p, t + i * 0.045, 0.07, 0.12, AU.room, { f1: (260 + i * 70) * p });
      au_n(t, 0.25, 0.1, AU.room, { type: 'lowpass', f: 600, f1: 200 });
    },
    v6_burst(t, p) { // a green bloom popping
      au_n(t, 0.3, 0.45, AU.room, { type: 'lowpass', f: 2400 * p, f1: 180 });
      au_o('sine', 260 * p, t, 0.25, 0.35, AU.dry, { f1: 70 });
      au_o('triangle', 520 * p, t + 0.01, 0.12, 0.1, AU.room, { f1: 900 * p });
    },
    v6_rewind(t, p) { // reversed whoosh and a falling sand-glass chime
      au_n(t, 0.45, 0.35, AU.room, { type: 'bandpass', f: 4000 * p, f1: 400, q: 2, rev: true });
      [1568, 1318.5, 1046.5].forEach((f, i) => au_bell(f * p, t + 0.1 + i * 0.06, 0.7, 0.06, AU.hall, { r: 2, i: 0.9 }));
    },
    v6_sand(t, p) { // granular hiss
      au_n(t, 0.5, 0.14, AU.room, { type: 'highpass', f: 3200 * p, a: 0.08 });
      au_crackle(t, 8, 0.45, 0.12, AU.room);
    },
    v6_thread(t, p) { // a taut thread plucked
      au_o('triangle', 1180 * p, t, 0.28, 0.13, AU.room, { f1: 1120 * p });
      au_n(t, 0.03, 0.12, AU.dry, { type: 'highpass', f: 4000 });
    },
    v6_snap(t, p) { // thread snapping
      au_o('square', 2200 * p, t, 0.03, 0.08, AU.dry, { f1: 900, lp: 5000 });
      au_n(t, 0.06, 0.2, AU.dry, { type: 'highpass', f: 3000 });
    },
    v6_tear(t, p) { // the air ripping open
      au_n(t, 0.35, 0.4, AU.room, { type: 'bandpass', f: 3200 * p, f1: 180, q: 6 });
      au_o('sawtooth', 70 * p, t, 0.35, 0.16, AU.room, { f1: 40, lp: 500 });
    },
    v6_shock(t, p) { // electric snap and crackle
      au_o('sawtooth', 1800 * p, t, 0.12, 0.12, AU.dry, { f1: 120, lp: 4000 });
      au_crackle(t, 10, 0.2, 0.22, AU.dry);
      au_o('square', 60, t, 0.15, 0.1, AU.dry, { lp: 600 });
    },
    v6_spin(t, p) { // two fast sweeps
      for (let i = 0; i < 2; i++) au_n(t + i * 0.13, 0.18, 0.3, AU.room, { type: 'bandpass', f: 400 * p, fm: 2400 * p, f1: 600, q: 2.2, a: 0.04 });
    },
    v6_knell(t, p) { // a low funeral bell
      au_bell(196 * p, t, 2.2, 0.16, AU.hall, { r: 1.4, i: 2.5 });
      au_bell(392 * p, t + 0.01, 1.4, 0.06, AU.hall, { r: 2.76, i: 1 });
    },
    v6_react(t, p) { // two bright tones and a spark
      au_bell(988 * p, t, 0.8, 0.1, AU.hall, { r: 3.01, i: 1.2 });
      au_bell(1480 * p, t + 0.07, 0.9, 0.08, AU.hall, { r: 2, i: 1 });
      au_crackle(t, 4, 0.15, 0.15, AU.room);
    },
    v6_relic(t, p) { // minor arpeggio, darker than a pickup
      [440, 523.25, 659.25, 880].forEach((f, i) => au_bell(f * p, t + i * 0.08, 1.4, 0.1, AU.hall, { r: 2, i: 1.2 }));
      au_o('sine', 110, t, 1.2, 0.08, AU.hall, { a: 0.2 });
    },
    v6_legend(t) { // bells over a drone
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => au_bell(f, t + i * 0.12, 2.2, 0.09, AU.hall, { r: 2, i: 1.3 }));
      [65.4, 98, 130.8].forEach(f => au_o('sawtooth', f, t, 2.6, 0.05, AU.hall, { a: 0.6, lp: 700, lp1: 200 }));
    },
    v6_buy(t, p) { // coins on stone and a small bell
      au_clatter(t, 4, 0.12, 0.12, AU.dry);
      au_bell(1318.5 * p, t + 0.05, 0.6, 0.07, AU.room, { r: 2, i: 1 });
    },
    v6_temper(t, p) { // anvil ring, then the quench hiss
      au_bell(1500 * p, t, 1.2, 0.16, AU.room, { r: 2.76, i: 3 });
      au_n(t, 0.05, 0.4, AU.dry, { type: 'highpass', f: 2500 });
      au_n(t + 0.18, 0.6, 0.12, AU.room, { type: 'highpass', f: 2800, f1: 6000, a: 0.05 });
    },
  });
}
