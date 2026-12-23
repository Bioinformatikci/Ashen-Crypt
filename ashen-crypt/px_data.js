// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does hand-drawn pixel art (free packs) look less machine-made than the painted pieces?
// Which sheet draws what (px.js). Every file is listed in assets/provenance.yaml.
// chars[key]: { fw, fh, foot: [x, y] in the frame, scale: game px per art px, facesLeft, anims: { name: { file, frames: [[col, row]...], fps, loop } } }
const PX_DEF = { chars: {}, hero: {}, enemies: {}, bosses: { bellwarden: 'cv_angel' }, bg: {}, tiles: {}, props: {} };

// ---- rooms: Gothicvania Church (ansimuz, public domain); floors 2 and 3 are the same pictures with the hue turned (design/v11/recolor.py)
// panels: [x, w] in backgrounds.png (192 high); slab/ledge: [x, y, w, h] in tileset.png
for (const [key, suf, fill] of [['ossuary', '', [39, 38, 56]], ['kiln', '-kiln', [53, 34, 36]], ['choir', '-choir', [42, 51, 56]]]) {
  PX_DEF.bg[key] = { fill, scale: 2, speed: 0.35, layers: [{ file: 'church-backgrounds' + suf + '.png' }, { file: 'room-column' + suf + '.png' }],
    panels: [[0, 160], [176, 128], [320, 128], [464, 80], [560, 64]], order: [0, 4, 1, 2, 4, 3, 1, 0, 4, 2, 3, 1] };
  PX_DEF.tiles[key] = { file: 'church-tileset' + suf + '.png', scale: 2, slabs: [[0, 168, 48, 41], [64, 168, 48, 41], [128, 168, 48, 41]], lip: 6 };
}

// floor 2: oven mouths burn between the panels (px.js draws 'oven'); floor 3: the Old Dark Castle hall instead of the church (design/v11/rooms_bake.py)
PX_DEF.bg.kiln.order = [4, 'oven', 1, 3, 'oven', 4, 0, 'oven', 1, 4, 'oven', 2];
PX_DEF.bg.kiln.layers.push({ file: 'room-oven.png' }, { file: 'room-flame.png' });
PX_DEF.bg.choir = { fill: [20, 27, 41], scale: 2, speed: 0.35, hall: [960, 304, 262], fillPx: [23, 31, 43], layers: [{ file: 'room-choir.png' }, { file: 'room-column-choir.png' }] };

// ---- who wears which sheet (figures in px_chars.js, Gothicvania Cemetery and the Gothicvania Patreon collection, ansimuz, public domain)
Object.assign(PX_DEF.enemies, {
  hollow: 'cv_skeleton', reassembler: 'cv_skeleton_robe', mourner: 'cv_ghost_halo', lantern: 'cv_ghost_lamp',
  gnawer: 'cv_cat', bonehound: 'cv_hound', wisp: 'cv_fireskull', censer: 'cv_ghost_hood', kiln: 'cv_demon', priest: 'cv_wizard',
});
