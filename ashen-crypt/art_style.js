// PROTOTYPE - NOT FOR PRODUCTION
// Question: can one shared palette, light and outline make sprites from different packs look like one hand made them?
// Settings row "Art style": Crypt reads the hero, foe and boss sheets from assets/px/crypt/ (made by tools/art/crypt_style.py),
// Classic reads the originals. Only the files differ: frames, sizes, hitboxes and drawing code are the same, and nothing runs per frame.

/** Sheets that have a Crypt copy. */
const AS_FILES = new Set([
  ...['wanderer', 'gravedigger', 'millstone', 'ebb', 'cradle', 'wick', 'rotbeak', 'hush', 'shade', 'glasscrown', 'warden', 'cracked', 'heads'].map(k => `hero-${k}.png`),
  ...['hollow', 'reassembler', 'archer', 'knight', 'lantern', 'mourner', 'censer', 'bonehound', 'gnawer', 'wisp', 'priest', 'sunken', 'kindled', 'spitter', 'nightmare', 'bloat', 'stoker', 'vigil'].flatMap(k => [`foe-${k}.png`, `foe-${k}-ash.png`]),
  ...['kiln-idle', 'kiln-attack', 'kiln-leap', 'kiln2-idle', 'kiln2-attack', 'kiln2-leap', 'bell-figure', 'bell-figure2', 'bell', 'clapper', 'chain', 'staff', 'staff-low', 'staff-diag',
    'hand', 'root1', 'root2', 'root3', 'root-dead', 'face1', 'face2', 'face3', 'hollow', 'claw', 'reach', 'reach-arm'].map(k => `boss-${k}.png`),
]);
/** 'crypt' or 'classic'. Read here, before the first sheet loads; settingsSave (start page) writes it with the other settings. */
let as_style = 'crypt';
try { const s = JSON.parse(localStorage.getItem('ashen-crypt-settings') || 'null'); if (s && s.art === 'classic') as_style = 'classic'; } catch (e) { /* no storage: the default */ }
/** Path of a sheet in the chosen style. */
const as_path = file => 'assets/px/' + (as_style === 'crypt' && AS_FILES.has(file) ? 'crypt/' : '') + file;
/** Switches the style. The old drawings stay up until every new sheet is decoded, then all change at once. */
function as_set(style) {
  as_style = style;
  return Promise.all([...AS_FILES].map(f => { const im = new Image(); im.src = as_path(f); return im.decode().then(() => [f, im]); })).then(list => {
    if (as_style !== style) return; // switched again meanwhile
    for (const [f, im] of list) { PX_IMG[f] = im; delete PX_WHITE[f]; }
    PXH_WASH.clear(); pb_chainCv.fill(null); // copies made from the old sheets
  }, () => { /* a sheet is missing: keep what is shown */ });
}
