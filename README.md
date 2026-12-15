# Ashen Crypt

A small 2D action roguelite about a skeleton who fights his way down through a burning crypt,
swapping skulls to change how he fights. Plain JavaScript and a canvas, no engine and no build
step. Every sprite, effect and sound is made in code.

It's a prototype (v0.9): three floors, three bosses, 11 skulls, 4 weapons, and plenty of rough edges.

![Title screen](ashen-crypt/screenshots/02-baslik-ekrani.png)

| | |
|---|---|
| ![Boss fight](ashen-crypt/screenshots/19b-boss-1-savas.png) | ![Ebb skull](ashen-crypt/screenshots/33-v06-kafatasi-ebb.png) |

## Play it

**Linux:** grab `AshenCrypt-0.9.0.AppImage` from [Releases](../../releases), then

```
chmod +x AshenCrypt-0.9.0.AppImage
./AshenCrypt-0.9.0.AppImage
```

**Browser (any OS):** serve the `ashen-crypt` folder and open it.

```
cd ashen-crypt
python3 -m http.server 8000
```

Then go to http://localhost:8000.

## Controls

| Key | |
|---|---|
| A / D | move |
| Space | jump (twice for a double jump) |
| S (hold) | crouch |
| J | attack, three-hit combo; hold and release for a charged hit |
| K | dodge roll |
| L | swap skull |
| U / I / O | skills |
| R | empower your skull (costs Ember) |
| E | drink a potion |
| F | use / talk |
| Esc | pause |

Gamepads work too. Keys can be remapped under Settings → Controls.

## What's where

| Folder | |
|---|---|
| `ashen-crypt/` | The game. `index.html` loads the scripts in order. |
| `ashen-crypt/config.js` | Every tunable number: damage, speeds, timings, animation. Start here for balance changes. |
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
