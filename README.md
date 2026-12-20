# Ashen Crypt

A small 2D action roguelite about a skeleton who fights his way down through a burning crypt,
swapping skulls to change how he fights. Plain JavaScript and a canvas, no engine and no build
step. The painted characters and rooms are AI-generated images, cut into pieces and animated in code.
Everything else (the characters not painted yet, effects, sound) is made in code.

It's a prototype (v0.10.9): three floors, three bosses, 11 skulls, 4 weapons, and plenty of rough edges.

![Title screen](ashen-crypt/screenshots/02-title-screen.png)

| | |
|---|---|
| ![Boss fight](ashen-crypt/screenshots/19b-boss-1-fight.png) | ![The hub](ashen-crypt/screenshots/04-hub.png) |

Every run starts with the Wanderer plus one random skull, and enemies sometimes drop another.

## Play it

**Linux:** grab the AppImage from [Releases](../../releases), then

```
chmod +x AshenCrypt-*.AppImage
./AshenCrypt-*.AppImage
```

The release can be older than the source here; v0.9 still has the old art and keys.

**Browser (any OS):** serve the `ashen-crypt` folder and open it.

```
cd ashen-crypt
python3 -m http.server 8000
```

Then go to http://localhost:8000.

## Controls

| Key | |
|---|---|
| ← / → | move |
| Space | jump (Shade can double jump) |
| ↓ (hold) | crouch |
| Z | attack, three-hit combo; hold and release for a charged hit |
| Shift | dodge roll |
| Q / W / E | skills |
| A | swap skull |
| S | empower your skull (costs Ember) |
| D | drink a potion |
| F | use / talk / take a skull |
| Esc | pause |
| M | sound on / off |

Gamepads work too. Keys can be remapped under Settings → Controls.

## What's where

| Folder | |
|---|---|
| `ashen-crypt/` | The game. `index.html` loads the scripts in order. |
| `ashen-crypt/config.js` | Every tunable number: damage, speeds, timings, animation. Start here for balance changes. |
| `ashen-crypt/assets/` | Painted art, and a note on where each file came from. |
| `ashen-crypt/screenshots/` | More screenshots. |
| `ashen-crypt-desktop/` | Electron wrapper that turns the game into the AppImage. |

## Build the AppImage yourself

```
cd ashen-crypt-desktop
npm install
npm run dist:linux    # -> dist/AshenCrypt-<version>.AppImage
```

The build stops if `GAME_VERSION` in `ashen-crypt/config.js` doesn't match the version in `package.json`.

## Contributing

Fork it, make a branch, change things, open a pull request. Before you do, play the part you
touched in a browser and check the dev console stays free of errors. Say in the PR what you
changed and how you tried it.

A few house rules:
- Gameplay numbers go in `config.js`, not inline.
- Gameplay randomness uses the seeded `rng()`, never `Math.random`, so runs can be replayed.

## License

GPL-3.0, see `LICENSE`. You can use, change and share the code; if you share a changed version,
its source has to stay open under the same license.
