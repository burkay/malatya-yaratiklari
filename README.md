# Malatya Yaratıkları

An original, Pokémon-style turn-based creature RPG themed around **Malatya,
Turkey** (apricots, Aslantepe, Tohma canyon, Nemrut, Battal Gazi). Built from
scratch — **single `index.html`**, HTML5 Canvas + vanilla JS, no dependencies,
no build step. UI is in Turkish.

> Original IP inspired by classic monster-RPGs — **not** a fan game and not
> affiliated with Nintendo. No copyrighted assets are used; all creatures,
> art, music and the type chart are original.

## Play

- **Locally:** open `index.html` in any modern browser (double-click). No
  server needed. Progress autosaves to `localStorage`.
- **Hosted:** deployable as a free **Render Static Site** via the included
  `render.yaml` (Render → New + → Blueprint → pick this repo → Apply).

## Controls

| Action | Keys |
| --- | --- |
| Move | Arrow keys / **WASD** |
| Interact (signs, merchant, healer) | **Space** / **Enter** / **Z** |
| Party & collection (Yaratıklarım) | **C** (Esc/C to close) |
| Mute / unmute | **M** (or the 🔊 button) |
| Battle actions | on-screen command buttons |

## Features

- Turn-based battles with **authentic Gen-1 mechanics** (DV stat formula,
  nested-floor damage, base-Speed crits, ±6 stat stages, `n³` EXP), status
  conditions, speed-based run, capture math.
- **Party of up to 6** with mid-battle switching and Gen-1 EXP split; free
  village healer; jars/economy & shop.
- **Overworld of 9 climate/weather villages** (temperate, river-canyon,
  volcanic, steppe, snowy, rainy, sunny, windy) with per-climate palettes,
  vegetation, fauna and **animated weather** (snow/rain/leaves/sun).
- Original **chiptune soundtrack** (per-area themes) + synthesized SFX and
  per-terrain footsteps, all generated in code.
- Programmatic **vector + gradient creature art** (no image assets), with
  idle sway and eye-blink.

## Tech

Single file: `index.html` (HTML5 Canvas 2D, Web Audio, `localStorage`).
Zero dependencies, zero build. See **`CLAUDE.md`** for architecture,
conventions, the Gen-1 parity audit, and the roadmap.

## License / IP

Original work. Reproduces game *mechanics/formulas* (general knowledge),
never copyrighted Pokémon content (sprites, music, maps, names, text).
