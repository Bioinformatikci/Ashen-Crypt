# Ashen Crypt

You are a skeleton in a burning crypt. Fight your way down, and swap skulls to change how you fight.

A free 2D action roguelite for **Windows**, **Linux** and the **browser**.

![Title screen](ashen-crypt/screenshots/01-title.png)

## Play

| | |
|---|---|
| **Windows** | Download the `.exe` from [Releases](../../releases) and double-click it. If Windows shows a warning, choose **More info → Run anyway** (the file isn't signed). |
| **Linux** | Download the `.AppImage` from [Releases](../../releases), make it executable and double-click it. |
| **Browser** | Download this repo (**Code → Download ZIP**), unzip it and open `ashen-crypt/ashen-crypt-run.html` in Chrome or Edge. |

## The game

- 3 floors, 3 bosses and 18 kinds of enemy
- 11 skulls to find, each with its own skills
- Hidden passages, cursed chests and a stash you keep after death
- 4 difficulties
- Beat the last boss and a harder run begins

| | |
|---|---|
| ![The Kiln Matron](ashen-crypt/screenshots/08-kiln-matron-lava.png) | ![The Bellwarden](ashen-crypt/screenshots/10-bellwarden-hands.png) |
| ![Mother of Cinders](ashen-crypt/screenshots/12-mother-of-cinders-roots.png) | ![The Vigil shields a knight](ashen-crypt/screenshots/06-vigil.png) |
| ![A bonfire](ashen-crypt/screenshots/13-bonfire.png) | ![The first room](ashen-crypt/screenshots/02-hub.png) |

[More screenshots](ashen-crypt/screenshots)

## Controls

| Key | Action | Key | Action |
|---|---|---|---|
| ← → | Move | Q W E R | Skills |
| Space or ↑ | Jump | A | Swap skull |
| ↓ | Crouch | S | Empower skull |
| Z | Attack (hold for a heavy blow) | D | Drink a potion |
| Shift | Dodge | F | Use, talk, pick up |
| Esc | Pause | G | Bag |

Gamepads work too. You can change the keys in the settings.

## Build it yourself

The game is plain JavaScript and needs no build. To make the desktop app, install Node.js 22, then:

```
cd ashen-crypt-desktop
npm ci
npm run dist:win      # Windows
npm run dist:linux    # Linux
```

The result is in `ashen-crypt-desktop/dist`.

## Contributing

Bug reports and pull requests are welcome. Most numbers, such as damage and speed, are in
`ashen-crypt/config.js`. Please play the part you changed before you open a pull request.

## Credits

- **Pixel art:** [Luis Zuno (ansimuz)](https://opengameart.org/content/gothicvania-patreons-collection), [ArlanTR](https://opengameart.org/content/campfire-pixel-art-animated), [tbbk](https://opengameart.org/content/pixel-art-sword-slash-effect), [Henrique Lazarini (7Soul1)](https://opengameart.org/node/39455)
- **Sounds:** StarNinjas, artisticdude, congusbongus, Fantozzi, Kenney, rubberduck, trazzz123, PagDev, JaggedStone
- **Boss music:** Juhani Junkala (SubspaceAudio)
- **Fonts:** Jacquard 12, Pixelify Sans

The art, sounds and boss music above are CC0, and the fonts use the SIL Open Font License.
Much of the code, some of the art and the other sounds were made with Claude, an AI model.
Details for every file are in [`provenance.yaml`](ashen-crypt/assets/provenance.yaml).

## License

[GPL-3.0](LICENSE). Play it, change it, share it. If you share a changed version, keep its source open too.
