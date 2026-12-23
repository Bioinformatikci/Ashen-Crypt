// PROTOTYPE - NOT FOR PRODUCTION
// Copies the browser game (../ashen-crypt) into ./game so the desktop app always ships the
// current version. Only the files the page loads are copied: ashen-crypt-run.html, the .js scripts and assets/sprites.
const fs = require('fs'), path = require('path');
// GAME_SRC=../ashen-crypt-cc0 GAME_VERSION=0.11.0 packages another copy of the game instead.
const src = path.resolve(__dirname, process.env.GAME_SRC || '../ashen-crypt'), dst = path.join(__dirname, 'game');
fs.rmSync(dst, { recursive: true, force: true });
fs.mkdirSync(dst, { recursive: true });
const files = fs.readdirSync(src).filter(f => f === 'ashen-crypt-run.html' || f.endsWith('.js'));
for (const f of files) fs.copyFileSync(path.join(src, f), path.join(dst, f));
// the old painted sheets (assets/sprites) are no longer loaded, so they do not ship
for (const d of fs.existsSync(path.join(src, 'assets', 'px')) ? ['px'] : ['sprites']) fs.cpSync(path.join(src, 'assets', d), path.join(dst, 'assets', d), { recursive: true });
console.log('game synced:', files.length, 'files');

// The version shown in the game (config.js GAME_VERSION) must be the one being packaged.
const shown = (fs.readFileSync(path.join(src, 'config.js'), 'utf8').match(/GAME_VERSION = '([^']+)'/) || [])[1];
const pkg = process.env.GAME_VERSION || require('./package.json').version;
if (shown !== pkg) { console.error(`version mismatch: game shows ${shown}, package.json says ${pkg}`); process.exit(1); }
