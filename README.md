# Malatya Yaratıkları

An original turn-based creature RPG themed around **Malatya, Turkey**
(apricots, Aslantepe, Tohma canyon, Nemrut, Battal Gazi). Built from scratch
with HTML5 Canvas + vanilla JS: no dependencies, no build step. UI is in
Turkish.

> Original IP inspired by classic monster-RPGs — **not** a fan game and not
> affiliated with Nintendo. No copyrighted assets are used; all creatures,
> art, music and the type chart are original.

## Play

- **Online:** <https://burkay.github.io/malatya-yaratiklari/>
- **Phone / tablet:** open the link above and hold the device sideways. An
  on-screen pad appears on touch devices.
- **Locally:** open `index.html` in any modern browser (double-click). No
  server needed. Keep the `css/` and `js/` folders next to it.
- **Self-hosting:** it is a plain static site; any static host works. A
  Render Blueprint (`render.yaml`) is included.

Progress autosaves to one of **3 save slots** in the browser. Saves are tied
to the address the game is opened from, so use *Kayıtlar → Dışa aktar / İçe
aktar* to carry a save between the local file, the hosted page or another
device.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow keys / **WASD** | D-pad |
| Talk, read signs, advance dialogue | **Space** / **Enter** / **Z** | **A** |
| Party & collection (Yaratıklarım) | **C** | **B** or the team button |
| Bag (items) | **I** | bag button |
| Creature journal (Yaratık Defteri) | **K** | book button |
| Map | **H** | map button |
| Settings (volume, text and battle speed) | **Esc** | gear button |
| Close a menu / cancel | **Esc** / **X** | **B** or the button |
| Fullscreen | **F** | Settings → Tam ekran |
| Mute | **M** | Settings |
| Battle | on-screen buttons, **1–4** for moves | on-screen buttons |

## Features

- **A complete story, "Kırık Mühür"**: pick a name and a look, get your
  first companion from Zeliha Nine, face your rival, earn the five seals
  from the village guardians (two routes, in either order), chase the
  Defineciler into the palace under the Aslantepe mound and calm — or
  catch — the legendary Battalruh. NPCs, trainers who challenge on sight,
  houses you can enter, side quests.
- **Weather and night matter**: rain strengthens Su moves, sun strengthens
  Ateş, snow dampens it; some creatures only come out after dark. A village
  dolmuş takes you back to places you have already walked to.
- **An apricot garden and a fishing rod**: plant saplings, water them, pick
  the fruit, dry it on the trays, then feed it to your team or sell it; fish
  any pond or river for Su creatures, two of which only ever take a line.
- **Eight roomy villages** (48×32 tiles each) with an event to see through
  before each guardian, an errand in every village, and save stones.
- **After the ending**: a festival arena against the five guardians, your
  rival and your mentor; a stone eagle that wakes at sunrise on Nemrut;
  rewards for filling the journal; a quest list.
- **Installable, and playable offline** (PWA) once it has been opened online.
- **Eight villages, eight ways of building**: adobe and flat earth roofs,
  basalt, snow-laden timber roofs, red tiles, whitewash and blue shutters.
- **Villagers with faces**: everyone you meet has a portrait that blinks,
  talks and changes expression with what is being said.
- **31 creatures** in 16 lines: creatures learn moves as they level up (you
  choose what to forget) and **evolve**; some evolved forms have two types.
  A journal tracks what you have seen and owned.
- Turn-based battles with **authentic Gen-1 mechanics** (DV stat formula,
  nested-floor damage, base-Speed crits, ±6 stat stages, `n³` EXP), status
  conditions, speed-based run, capture math.
- **Party of up to 6** with mid-battle switching and Gen-1 EXP split; free
  village healers; jars, healing items, shops and a bag.
- A world drawn in code: regional flat-roofed houses, apricot drying trays,
  a landmark per village (caravanserai gate, Tohma waterfall, Nemrut heads,
  Aslantepe lions, Beydağı summit), depth so you walk behind trees and
  roofs, per-type move effects and layered battle backdrops.
- **Overworld of 8 climate/weather villages** (temperate, river-canyon,
  volcanic, steppe, snowy, rainy, sunny, windy) with per-climate palettes,
  vegetation, fauna, **animated weather** and a day/night cycle.
- **16:9 stage that fills any window**, fullscreen, touch controls.
- Dialogue box, settings (music/effects volume, text speed, battle speed),
  3 save slots with JSON export/import.
- An original **soundtrack synthesised in code** (no audio files), oriental
  but modern: plucked saz and cura, ney and darbuka over a kick, claps and a
  synth bass; a theme per village in aksak metres and makam colours, each
  with its own riff, a theme of its own for each kind of fight, arrangements
  where the instruments answer one another and no two passes sound alike,
  music that softens at night and tightens when a fight goes badly. Plus
  ambience per climate, creature cries, per-type move sounds and per-terrain
  footsteps.
- Programmatic **vector + gradient creature art** (no image assets).

## Tech

`index.html` (markup) + `css/style.css` + plain scripts in `js/` (HTML5
Canvas 2D, Web Audio, `localStorage`). Zero dependencies, zero build, no ES
modules, so it still runs straight from the file system.

See **`CLAUDE.md`** for architecture, conventions, the Gen-1 parity audit and
the roadmap, and **`PLAN.md`** (Turkish) for the v2 improvement plan.

## License / IP

Original work. Reproduces game *mechanics/formulas* (general knowledge),
never copyrighted Pokémon content (sprites, music, maps, names, text).

## Release check

`node tools/release-check.mjs` plays the game in headless Edge or Chrome with sound on
(a new game, every sound, a fight, every menu, area, creature and person) and fails on
any uncaught error. It is run before every release.
