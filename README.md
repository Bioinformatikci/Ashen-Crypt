# Ashen Crypt

A small 2D action roguelite about a skeleton who fights his way down through a burning crypt,
swapping skulls to change how he fights. Plain JavaScript and a canvas, no engine and no build
step. The look is hand-made pixel art from free packs (see [Credits](#credits)), with extra pieces and
all sound made in code.

This is v1.0.1: three floors, three bosses, 15 kinds of ordinary enemy, 11 skulls and 4 weapons.

![Title screen](ashen-crypt/screenshots/01-title.png)

| | |
|---|---|
| ![The Kiln Matron](ashen-crypt/screenshots/09-kiln-matron-fire.png) | ![The Bellwarden](ashen-crypt/screenshots/12-bellwarden-echo.png) |
| ![Mother of Cinders](ashen-crypt/screenshots/14-mother-of-cinders-memories.png) | ![A fight on floor 3](ashen-crypt/screenshots/06-floor-3-fight.png) |
| ![Nightmare, new in 1.0.1](ashen-crypt/screenshots/19-nightmare.png) | ![A barred niche](ashen-crypt/screenshots/21-barred-niche.png) |
| ![The door opens](ashen-crypt/screenshots/04-the-door-opens.png) | ![The hub](ashen-crypt/screenshots/02-hub.png) |

Every run starts with the Wanderer plus one random skull, and enemies sometimes drop another.
A dead enemy leaves a flame behind: take it before the other dead do.

## Play it

**Linux:** grab the AppImage from [Releases](../../releases), then

```
chmod +x AshenCrypt-*.AppImage
./AshenCrypt-*.AppImage
```

**Browser (any OS):** download this repo (Code → Download ZIP), unpack it and double-click
`ashen-crypt/ashen-crypt-run.html`. Chrome or Edge is best. Firefox shows plainer menus and text when
the page is opened straight from disk; to avoid that, serve the folder:

```
cd ashen-crypt
python3 -m http.server 8000
```

Then go to http://localhost:8000/ashen-crypt-run.html.

## Controls

| Key | |
|---|---|
| ← / → | move |
| Space or ↑ | jump (Shade can double jump) |
| ↓ (hold) | crouch |
| Z | attack, three-hit combo; hold and release for a charged hit |
| Shift | dodge roll |
| Q / W / E / R | skills (E and R only for Millstone, Rotbeak, Ebb and Cat's Cradle) |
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
| `ashen-crypt/` | The game. `ashen-crypt-run.html` starts it and loads the scripts in order. |
| `ashen-crypt/config.js` | Every tunable number: damage, speeds, timings, animation. Start here for balance changes. |
| `ashen-crypt/assets/` | Pixel art and fonts. `provenance.yaml` says where each file came from. |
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

## Credits

- Most of the pixel art: Luis Zuno (ansimuz), the [Gothicvania](https://opengameart.org/content/gothicvania-patreons-collection) packs, CC0
- [Campfire](https://opengameart.org/content/campfire-pixel-art-animated): ArlanTR, CC0
- [Sword slashes](https://opengameart.org/content/pixel-art-sword-slash-effect): tbbk, CC0
- [Icons](https://opengameart.org/node/39455): Henrique Lazarini (7Soul1), CC0
- Fonts: Jacquard 12 and Pixelify Sans, SIL Open Font License

The recolours, the stone faces and some other pieces were made in code with Claude, an AI model, and so was
much of the game's code.

## License

GPL-3.0, see `LICENSE`. You can use, change and share the code; if you share a changed version,
its source has to stay open under the same license.
