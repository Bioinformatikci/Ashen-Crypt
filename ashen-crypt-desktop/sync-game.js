// PROTOTYPE - NOT FOR PRODUCTION
// Copies the browser game (../ashen-crypt) into ./game so the desktop app always ships the
// current version. Only the files the page loads are copied: index.html, the .js scripts and assets/sprites.
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', 'ashen-crypt'), dst = path.join(__dirname, 'game');
fs.rmSync(dst, { recursive: true, force: true });
fs.mkdirSync(dst, { recursive: true });
const files = fs.readdirSync(src).filter(f => f === 'index.html' || f.endsWith('.js'));
for (const f of files) fs.copyFileSync(path.join(src, f), path.join(dst, f));
fs.cpSync(path.join(src, 'assets', 'sprites'), path.join(dst, 'assets', 'sprites'), { recursive: true });
console.log('game synced:', files.length, 'files');

// The version shown in the game (config.js GAME_VERSION) must be the one being packaged.
const shown = (fs.readFileSync(path.join(src, 'config.js'), 'utf8').match(/GAME_VERSION = '([^']+)'/) || [])[1];
const pkg = require('./package.json').version;
if (shown !== pkg) { console.error(`version mismatch: game shows ${shown}, package.json says ${pkg}`); process.exit(1); }
