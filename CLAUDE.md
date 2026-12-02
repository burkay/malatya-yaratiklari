# Malatya Yaratıkları (Malatya Creatures)

## Purpose
A Pokémon-style game built from scratch, with **original creatures themed around Malatya**
(apricots/kayısı, Aslantepe, Tohma canyon, Nemrut, Battal Gazi). UI text is Turkish.
Old Pokémon games are the design inspiration — this is original IP, not a fan game.

## Tech stack
- **Static web game** (since v2.0): `index.html` + `css/style.css` + plain
  `<script>` files in `js/` — HTML5 Canvas + vanilla JS. No deps, no build,
  no ES modules (must keep running from `file://` by double-click).
- Creature art is drawn programmatically with canvas paths (no image assets).

## Run
- Double-click `index.html`, or open it in any modern browser. No server needed.
- For a browser-pane preview: `python -m http.server 8765 --bind 127.0.0.1`
  in the repo, then open `http://localhost:8765/index.html`. Saves there are
  separate from the `file://` and Render saves (`localStorage` is per-origin).
- Top-level functions are global, so a battle can be forced from the console
  with `startWildBattle()` when checking visuals.

## Repo & git
- GitHub: `burkay/malatya-yaratiklari` — **public** since 2026-11-30, default
  branch `main` (https://github.com/burkay/malatya-yaratiklari). Everything
  committed here is world-readable, docs included.
- The repo was re-created on 2026-11-30 with its history re-authored to the
  owner's GitHub noreply address. The earlier private repo lives on as
  `burkay/malatya-yaratiklari-eski` (backup, different commit hashes; local
  remote `eski`). Never push `eski/*` or `refs/original/*` to `origin`.
- Commit with the repo's configured identity (the noreply address); GitHub
  rejects pushes that would expose a private email.
- `.gitignore` excludes personal saves (`*.srm`/`*.sav`), `.claude/`, temp
  files. **Never commit save data** (see Legal/IP).
- `gh` CLI is installed but **not on the Git Bash PATH**; full path is
  `/c/Program Files/GitHub CLI/gh.exe`. For commits/pushes just use git:
  `git -C "<repo>" add -A && git -C "<repo>" commit -m "…" && git -C "<repo>" push`.

## Deploy
- **GitHub Pages** (primary): https://burkay.github.io/malatya-yaratiklari/ —
  branch source, root, no build (`.nojekyll`). It currently serves branch
  **`v2`** so the owner can play-test on a phone; switch the Pages source to
  `main` once v2 is merged
  (`gh api -X PUT repos/burkay/malatya-yaratiklari/pages -f 'source[branch]=main' -f 'source[path]=/'`).
  Every push to the served branch redeploys in about a minute.
- **Render Static Site** (older, optional) via `render.yaml` Blueprint:
  no build step, `staticPublishPath: .` serves `index.html`, branch `main`.
  If a Render service exists it was linked to the old repo (`…-eski`) and
  must be re-linked to follow this one.
- Render dashboard → New + → Blueprint → pick the repo → Apply. Every push
  to `main` auto-redeploys. HTTPS is automatic → `localStorage` saves and
  Web Audio work normally (audio starts on first user gesture).

## Status / roadmap
- [x] v0.1–v1.9 — the single-file game: battle system with Gen-1 formulas,
      overworld, catching, areas, status conditions, healer, party and
      switching, the eight climate villages and their weather, upbeat music,
      vector creature art, HUD, day/night. Per-version notes:
      `docs/HISTORY.md` — read it before changing one of those systems.
- [x] v2.0 — **temel** (v2 plan, step 1; on branch `v2`, awaiting the user's
      review before merging to `main`): ① split into files (see Layout).
      ② **16:9 stage** — fixed 800×450 `#stage` scaled to the window by
      `fitStage()` (CSS transform; canvas backing store = DPR × scale); every
      screen is a DOM overlay inside the stage; battle layout lives in `BT`
      (the bottom 136 px is the command panel) and `drawBattle()`; fullscreen
      via F / settings. ③ **touch** — `#touch` D-pad + A/B outside the stage,
      shown when `TOUCH` and on the world screen (`actionA`/`actionB`).
      ④ **audio buses** — `BUS` (`xf`→`music`, `sfx`, `amb` → `master` →
      limiter), `applyVolume()`, crossfade in `setMusic`, suspended while the
      tab is hidden. ⑤ **settings** — `SET` in its own localStorage key
      (music/sfx/muted/text speed/battle speed/last slot); `sleep()` is
      battle-speed aware. ⑥ **dialogue engine** — `say()`/`ask()` in
      `story.js` + `G.flags`; signs, healer and merchant talk through it.
      ⑦ **saves** — format v3, 3 slots (`malatya-yaratiklari-slot-N`),
      `normalizeSave` cleans every load and import, the old single save is
      migrated to slot 1 (backup kept under `…-save-yedek`), JSON export /
      import, play time + time of day persisted. ⑧ **balance** — `LEVEL=5`,
      area level bands rebuilt (see `AREAS`), start bag 5/1/0, and interim
      slot unlocks `MOVE_LV=[1,10,4,7]` (`movesAt`) so low-level creatures
      don't open with their 70-power move — replace with real per-species
      movepools in v2.2.
- [x] v2.1 — **Perde 1** (v2 plan, step 2; branch `v2`): the story opens.
      ① new game → name + look screen (`G.name`, `G.look`, `LOOKS`) →
      `startStory()`; the starter is handed out in a scene (`pickStarter()`),
      not on a menu. ② **NPC engine** (`npcs.js`): `NPCS[area]`, `talkTo`,
      `runScript` + `G.cut` (cutscene lock), `AREA_ENTER` hooks, trainers'
      line of sight (`spotCheck`), `drawActors` (y-sorted with the player).
      ③ **trainer battles**: `trainerBattle(tr)` → Promise<{won}>;
      `beginBattle(foes, trainer)`; multi-creature foes (`G.foes`/`G.fIndex`),
      no run / no catch, EXP ×1.5 paid per fainted foe (`grantExp`), prize
      money, `soft` trainers don't whiteout. ④ **interiors**: per-area map
      size (`MAPW`/`MAPH` are `let`), `buildRoom()`, `T_DOOR`/`T_MAT` exits,
      indoor tiles (`drawIndoor`), `AREAS[id].interior/parent`; music and
      battle backdrop follow the parent village. ⑤ story-locked exits
      (`exits[k].lock = {flag, who, text}`). ⑥ **items**: `ITEMS` now in
      `data.js` with `kind` jar/heal/cure; battle "Çanta" menu (`useItem`),
      world bag screen (I), per-shop stock (`openShop(stock, who)`).
      ⑦ healers set `G.flags.respawn`; a whiteout wakes you there.
      ⑧ balance: typeless `TACKLE` ("Toslama") is everyone's first move,
      `MOVE_LV=[6,10,4,8]` (still interim until v2.2), Kayışah's sleep move
      moved to its last slot. ⑨ Act 1 content in `act1.js`: Zeliha Nine,
      rival Poyraz, 3 route trainers, a Defineci, Su Bekçisi Irmak → flag
      `seal_su`, 2 "show me a creature" side quests, objective line in the
      HUD. Save format v4 (name, look); older saves get `starter`+`rival1`
      set so they skip the opening.
- [x] v2.2 — **büyüme** (v2 plan, step 3; branch `v2`): ① **moves are data**:
      one `MOVES` table and a per-line `learn` learnset in `SPECIES`; a
      creature stores its own ≤4 `moves` in the roster; `defaultMoves(id,lvl)`
      (last four learned) covers wild creatures, trainers and old saves.
      ② **learning**: `grantExp` walks every level gained and calls
      `teachMove` (grow.js); with four moves known the player picks one to
      forget through `ask()` — also mid-battle. ③ **evolution**:
      `SPECIES[id].evo = {to,lvl}`; `runEvolutions()` runs after every
      battle's result screen (`evolveScene`, screen `evo`, `drawEvo`),
      renaming the roster key via `applyEvolution`. ④ **dual types** on six
      evolved forms (multipliers chain): Hasatşah Meyve/Ruh, Selkağan Su,
      Aslankale Taş/Ruh form a triangle. ⑤ **art**: base forms in
      `paint(id)`, evolved forms `ART2[id](h)`; `size` scales a species.
      ⑥ **Yaratık Defteri** (K): `G.dex` (1 seen, 2 owned), `DEX_ORDER`.
- [x] v2.3 — **görsel dünya** (v2 plan, step 4; branch `v2`): ① `scenery.js`
      owns the outdoors (ground: `grassBase`, `drawPathTile`, `drawWater`).
      ② **depth**: `drawWorld` paints the ground, then sorts trees, rocks,
      props, buildings, landmarks and actors by baseline. ③ **buildings** are found per
      area (`structuresOf`: connected `T_BLD`/`T_DOOR`) and drawn whole;
      `kind` = where the door leads (healer / shop / hall / usta / house).
      ④ **landmarks** (`LANDMARKS`, `drawLandmark`); props
      `T_SERGI`/`T_CESME`/`T_CIT`. ⑤ **battle backdrop** (`bg`): sky, two
      ridges, the village's landmark (`horizonMark`). ⑥ `fx.js`: per-type move
      effects (`castFx` → ms to wait; `FX`/`drawFx`), creatures slide in
      (`enterT`), and drawn SVG `icon(name)`s replace emoji in the HUD,
      world buttons, battle commands and item lists. ⑦ scene changes use an
      iris (`#flash.closed`, `flashTo`). ⑧ `WHO_LOOK`: speaker name → look
      (for the portrait). ⑨ map screen (H): `MAP_POS`,
      `MAP_LINKS`, visited flags `v_<area>`. ⑩ NPCs can `roam`; a travelling
      healer stands in each village beyond Tohma. ⑪ a few creature parts
      move (leaf, wings, tails, frill). Deferred to v2.5 with their story:
      buildings/interiors for the six later villages.
- [x] v2.4 — **ses** (v2 plan, step 5; branch `v2`). Its chiptune voices,
      `schedStep` and `variant()` tracks are gone (replaced in v2.5.1–v2.6).
      What remains from it: ① adaptive `musicEnv` (`night` softens a village
      theme, `tense` tightens a fight under 25% HP); ② the Anatolian-tint
      village melodies written in scale degrees with `mel(scale, "5 5 | …")`;
      `SET.anadolu` ("Köy müzikleri") picks them via `playingTrack()`
      (approved by the user 2026-11-30); ③ ambience: three looping noise
      beds (water/rain/wind) follow the climate (`ambTargets`), plus
      crickets, birds and embers (`updateAmbience`); ④ `cry(id)` (voice
      derived from stats/type/name), `moveSound(move)` per type,
      `jingle("heal"|"evo")`; ⑤ gain nodes start at 0 (`quietGain`: no
      click). Levels were balanced with offline renders; nothing was judged
      by ear.
- [x] v2.5 — **Perde 2–3** (v2 plan, step 6; branch `v2`): the story can be
      finished. ① everything new is in `act2.js`. `FACILITIES[area]` lays
      buildings (`bld`), props (`tiles`), extra exits, story `locks` and sign
      text over the hand-built maps; `loadArea` calls `applyFacilities` once
      per area and each building's room is registered in `AREAS` from the
      same table. The six later villages now have a healer and a shop; Köz,
      Höyük, Rüzgârtepe and Sürgü have a guardian's hall. ② four guardians
      (`GUARD` + `guardianTalk`) → flags `seal_tas/ates/meyve/ruh`; the fifth
      seal sets `seals5`. Two branches (south: Höyük → Günova → Rüzgârtepe;
      east: Köz → Beydağı → Sürgü) in either order; a Defineci blocks the
      middle of each (exit lock on `t_kazma` / `t_balyoz`); the rival turns
      up in Günova and in the palace. ③ **palace**: the `T_SEAL` door in the
      Höyük mound (landmark `hoyuk`, exit locked on `seals5`) → room `saray`
      (climate `saray`: stone, torches, its own battle backdrop and theme) →
      the Defineci leader (id `reis`; shown as "Sedat Abi", never "Reis"; the gang talks modern) → the altar (`T_ALTAR`) →
      **Battalruh** (`legendBattle`: `beginBattle(…, null, {legend:true})` =
      wild rules, but no running, its own music, and a loss costs nothing) →
      ending (flag `ending`): festival in Battalgazi, blossom on the apricot
      trees, petals, bunting. Battalruh can be caught; if it was only calmed,
      the altar offers a rematch until it is owned. It has legendary stats
      (Sv 28 in the fight) and is in no wild table. ④ **weather in battle**
      (`weatherMul`, on top of the Gen-1 formula): rain Su ×1.3 / Ateş ×0.7,
      sun Ateş ×1.3 / Su ×0.7, snow Ateş ×0.8; said in the opening log line
      and on the move buttons ("Hava ▲/▼"). ⑤ **night**: `enc` entries with
      `night:true` only turn up when `NIGHT>0.5` (Korbaykuş, Korpuhu, Bozkurt
      in Beydağı). ⑥ **dolmuş**: a `T_DOLMUS` prop + a driver NPC in every
      village (`DRIVER`/`STOPS`, `dolmusTalk`): free travel to any village
      already walked to, from `seal_su` on. ⑦ music: `final`, `legend`,
      `saray` (variants); `AREAS[id].music` gives a place its own theme.
      `endBattle` resolves `{won, caught}`. Checked by playing the whole
      chain in the browser with an over-levelled team; the real difficulty
      curve (teams at Sv 11–27) has not been play-tested.
- [x] v2.5.1 — **müzik, ikinci geçiş** (user: "harsh / artificial, melodies
      monotonous; closer to real instruments"). `music.js`: Karplus–Strong
      strings (`stringBuf`, `pluckStr`), `ney`, darbuka, a convolution reverb,
      one channel per instrument (`mixFor`); `SONGS[id]` = sections + passes
      (`arr`); new themes for every kind of fight, the title and the palace
      (`compose`). The 8-bit voices stayed selectable until v2.6.
- [x] v2.5.2 — **müzik, üçüncü geçiş** (user after v2.5.1: "better than
      8-bit, a retouch is enough — but oriental *and* modern; villages still
      monotonous, too crowded, the joy is gone"). ① two rules against
      crowding: one instrument carries the tune (`lead`), a second only
      answers phrase by phrase (`ans`), and a pass adds at most one extra
      (`bass:2` bounce or `stab`); the drone left villages and fights, the
      room got shorter and drier. ② the modern half: `mKick`, `clap`, `mHat`,
      `sbass`, a shallow kick duck (`pump` on `MX.duck`), a tempo-synced echo
      opened only in thin passes; the darbuka keeps its own pattern
      (`s.darb`, maksum under a backbeat in 4/4). ③ every pass of a loop is a
      different texture (`ARR.village`; the fields are listed in music.js).
      ④ a rhythmic riff per village replaced the calm C sections (rests are
      `.` in `mel()` = −1). ⑤ measured figures are in `PLAN.md`; **nothing
      was judged by ear.**
- [x] v2.6 — **yan sistemler** (`js/yan.js`; neither gates the story).
      ① the garden: four beds (`T_OCAK`, `PLOTS`); `G.garden` =
      `{plots:[null|{t,w,n}×4], rack:{n,t}}`, times in `G.play` seconds.
      Sapling (`fidan`) → optional watering (−90 s) → fruit after 300 s →
      3 `kayisi` per tree, again and again → up to 12 on the trays
      (`T_SERGI`) become `kuru` after 150 s → heal with it or sell it
      (`sellTalk`; `ITEMS[id].sell`). ② fishing: the rod (`olta`) from
      Sami (`TRAINERS.balikci.onWin`); face water + confirm → `FISH` state
      machine (wait → bite → press within 0.9 s) → a wild fight from
      `FISH_TBL[area]` (`{fished:true}`). `alapul` → `golaga` only on a line.
      ③ the 8-bit voices are gone: `TRACKS` is melody data, `setMusic`
      checks `SONGS`. Times and prices: arithmetic, not balanced by play.
- [x] v3.0 — **oyun sonu, PWA, son cila.** ① `js/son.js`, all behind
      `ending`: the arena (`AREAS.arena`; `ARENA` = seven `a_*` trainers
      Sv 29–36, `soft`, re-fightable), the dawn at Nemrut (`SPOT_TALK` →
      `legendFight("tankartal",32)`), journal rewards, `postLv` (+8 wild
      levels), `questList()` (G), `postObjective()`. ② PWA:
      `manifest.webmanifest`, `icons/`, `sw.js` — version-agnostic: reads
      index.html for the asset list; page network-first, assets cache-first.
      Not on a phone. ③ effects: soft modern voices, NOT 8-bit (`ping`, `nz`, `pingSeq`; `BUS.ui`).
- [x] v3.1 — **büyük köyler** (user after playing v3.0: maps too cramped,
      more story, save points; a sign in Tohma was unreachable). ① the eight
      villages run on 48×32 maps: `bigMap()` in world.js doubles the 24×16
      designs (read its header before touching a map). ② `js/olay.js`: save
      stones (`T_KAYIT`, `flags.rsp`), `PICKUPS`, an event before each of the
      four later guardians (`GUARD[id].pre`), six errands (`ERRANDS`),
      `decorate()`. ③ Shift runs; saves carry `mv:2` and older positions are
      doubled on load. Layouts were scaled by rule, not redrawn by hand.
      **v3.1.1**: result screen (`buildResult`: a row per creature, loot chips).
- [x] v3.2 — **creature art**: `drawCreature(…, mood)`, a shared rig in
      art.js (`face`, `arm`, `foot`, `leg`, …); `moodOf(c,foe)` picks the mood.
- [x] v3.3 — **people art**: `js/people.js` — `drawAvatar` (map figure),
      `drawPortrait` (dialogue box), `lineMood(text,look)` or pass `{mood}`.
- [x] v3.4 — **buildings**: `BUILD_STYLE` per climate. `shadeHex` gives
      `rgb()`: re-shade via `hexShade`. **v3.5**: nature (`treeKind`,
      `PATH_COL`; `tint()` memoises shades). **v3.6**: landmarks. **v3.7**:
      interiors (`roomKind()`, `drawIndoor`). **v3.8**: battle backdrop
      (`bg`, `platform`; `drawSun()` adds a second sun disc).
- [x] v3.8.1 — **the freeze**: scenery.js's `tone()` replaced audio.js's
      `tone()`; sounds threw and stopped the loop. Now `tint()`.
- [x] v3.9 — **gates and orientation**: two-tile gates (`queueGate`: a
      gatehouse naming the destination); `js/ipucu.js` balloons (`poi_<kind>`).
      **v3.9.2**: smooth walking — the next step starts in the frame the last
      ends (`updateWorld`); ground cached (`drawGroundCached`); touch scale ≤2.
- [x] v3.9.3 — no fight without a creature (`trainerTalk`); `flashTo` always
      reopens. **A name must fit its look** (user: "Elif erkek gibi"): `kiz`,
      `kiz2` (style `tails`, `dress`, `kid`); the release check lists the names.
      **v3.9.4**: fleeing skips the result screen (`endBattle`, `ran`); fight
      menu "Tekrarla: <move>" (`lastMove`, roster `last`, key T). **v3.9.5**:
      touch B opens nothing — held, it runs (`RUN`); `team` icon = a creature.
- [x] v3.9.6 — **wear**: `drawCreature(…, mood, wear)` (`wearLevel(hp/max)`:
      scuff → bruise → plasters, placed from the eyes); a hit sheds by kind
      (`COAT`, `shed`, `shedShape`, `c.litter`). **Never blood or wounds.**
- [x] v3.9.7 — body wear per species (`ruffle`/`cracks`/`bare`/`leafCol`,
      `h.wear`); the loser **falls** (`{fall}`: `FLOP`, `TOPPLE_R`), the
      winner **cheers** (`cheer`); `doorSound(to,from)`; gifts and quest
      pickups pop up on a card (`gotCard`): never "…aldın!" in the dialogue box.
- [ ] **v2 plan (2026-11-30): all of v2.0–v3.8 done.** Left, the user's call:
      merge `v2` into `main`. `PLAN.md` (Turkish) has every decision. Rules:
      - Work on branch **`v2`**; `main` auto-deploys to Render, so merge a
        version only after the user approves it. Stop after each version.
      - Single-file rule is lifted for v2: no build, no deps, but plain
        `<script>` files next to `index.html` (must still run by double-click).
        All asset paths stay **relative** (the site lives under a sub-path on
        GitHub Pages).
      - Music stays upbeat chiptune; an Anatolian tint (aksak rhythm,
        bağlama-like timbre) is trialled on **one** track first.
      - Gen-1 formulas stay as they are; new features are added on top.
      Tick versions off here as they ship.

## Legal / IP boundary (important)
- **Never copy copyrighted Pokémon content** into the game: sprites, music,
  maps, species/names/Pokédex text, dialogue. That = infringement and breaks
  the "original IP" goal.
- **OK:** replicate game *mechanics/formulas* (systems, not expression) from
  general/community knowledge; parse the user's own `.srm` save data.
- All creatures, names, art, type chart stay original (Malatya-themed).

## Layout
- `index.html` — markup only: the `#stage` (canvas + every screen as a DOM
  overlay), the touch pad, and the `<script>` tags in load order.
- `css/style.css` — all styles, in **stage pixels** (800×450).
- `js/` — classic scripts sharing one global scope, loaded in this order:
  - `data.js` — `VERSION`, `LEVEL`, start kit, `TYPES`/`CHART`, `MOVES`,
    `SPECIES` (+ learnsets, evolutions), `DEX_ORDER`, `ITEMS`.
  - `core.js` — `SET` (settings), `G` (state), party helpers, `sleep`,
    stage scaling/canvas (`W`,`H`,`ctx`,`DPR`,`TOUCH`,`fitStage`), draw
    helpers, day/night, particles.
  - `audio.js` — buses, SFX, cries, move sounds, jingles, `TRACKS` (the
    melodies as data), the music scheduler, ambience, footsteps.
  - `music.js` — the instruments (plucked strings, ney, darbuka, the modern
    kit and synth bass, reverb, echo), `SONGS` (arrangements; the themes
    written since v2.5.1) and `songStep`. Loaded right after `audio.js`.
  - `tools/audio-harness.js` is a dev tool for measuring renders; the game
    does not load it.
  - `docs/HISTORY.md` — the per-version notes of v0.1–v1.9.
  - `art.js` — `drawCreature`, the face/limb rig, base forms (`paint`).
  - `art2.js` — `ART2`: drawings of the evolved forms.
  - `story.js` — dialogue box (`say`/`ask`), story flags.
  - `battle.js` — Gen-1 math, arena (`BT`,`bg`,`drawBattle`), HUD sync,
    menus, AI, turn flow, capture, EXP, `endBattle`.
  - `fx.js` — battle move effects (`castFx`), SVG `ICONS` / `icon()`.
  - `grow.js` — learnsets (`defaultMoves`, `teachMove`), evolution
    (`runEvolutions`, `evolveScene`, `drawEvo`), journal state (`dexMark`).
  - `world.js` — tiles, `CLIMATES`, area + room builders, `AREAS`, movement,
    exits/locks, encounters, healer; `drawTile`, `drawIndoor`, weather.
  - `scenery.js` — outdoor look: ground edges, trees, rocks, props, whole
    buildings, landmarks, `drawWorld` (depth-sorted), battle backdrop `bg`.
  - `npcs.js` — `LOOKS`, NPC/trainer engine (see v2.1), registries
    `NPCS` / `AREA_ENTER` / `TRAINERS`.
  - `people.js` — how people are drawn: map figure, portrait, `lineMood`.
  - `ipucu.js` — orientation balloons (after `olay.js`; reads `ERRANDS`).
  - `act1.js` — Act 1 cast, trainer teams, scripts, `objective()`,
    `startStory()`.
  - `act2.js` — Acts 2–3: `FACILITIES` (buildings, dolmuş stops, locks of
    the six later villages), their people and trainers, the guardians, the
    palace, the Battalruh fight and the ending. Loaded after `act1.js`.
  - `yan.js` — side systems: the apricot garden and fishing (see v2.6).
    Loaded after `act2.js`; it wraps two NPCs' `talk` from the act files.
  - `son.js` — post-game: arena, dawn encounter, journal rewards, quest
    list (see v3.0). Loaded after `yan.js`.
  - `olay.js` — v3.1: save stones, pickups, village events, errands, map
    decoration. Loaded after `son.js`; all its positions are world tiles.
  - `sw.js`, `manifest.webmanifest`, `icons/` — the PWA shell (repo root).
  - `save.js` — slots, `normalizeSave`, migration, export/import.
  - `ui.js` — `show()`, `render()` + main loop, all menu screens, keyboard
    and touch input, boot (must stay last).
- Top-level `const`/`let` are shared across files — never redeclare a name.
  Code that runs at load time may only use things from earlier files;
  function bodies can reference anything.

## Conventions
- Code comments in English; all player-facing UI text in Turkish.
- New creatures: add to `SPECIES` in `data.js` (base stats hp/atk/def/spd,
  `types` — one or two of the 5 in `TYPES`, `color`, `catch`, `blurb`,
  `learn`, optional `evo`/`size`) **and** to `DEX_ORDER`. A base form needs a
  branch inside `paint` in `art.js`; an evolved form needs an `ART2` entry in
  `art2.js` (prefer `h.paint(base)` + new parts; keep within about ±60 px).
  Give it a `face({…})`, limbs from the rig and, if its soles are above
  y=46, a `GROUND` entry; look at it in every mood before shipping.
  Check dual types against the chart: Meyve/Taş has no weakness at all.
- New moves: add to `MOVES` (id → `mkMove(...)`), then reference the id in a
  learnset. A line shares one learnset (evolved forms use `learn:"<base>"`);
  keep it at 6–9 entries, level 1 first, and make sure the last four at any
  level include an attack (`defaultMoves` patches it otherwise). Renaming a
  move id breaks saved move lists — add a new id instead.
- Areas/villages: each `AREAS[id]` has `climate` → `CLIMATES[...]`. To add a
  climate, add a palette entry (`grassA/B`, `tall`, `tree*`, `rock`, `water`,
  `accent`, `flora`, plus battle-backdrop `sky:[top,mid,horizon]`/`mtn`/`gnd`
  read by `bg()`); `drawTile` reads the active `CLIM`. Per-village fauna =
  that area's `enc` table (weighted, level bands); `rollEncounter` is generic.
  Keep `exits`/`safe`/`T_GATE` coords stable so transitions/respawn don't break.
  Walkable terrain tiles must stay out of `BLOCKED` (e.g. `T_SNOW`). A climate
  may set `weather:"snow"|"rain"|"wind"|"sun"` → `drawWorld` calls
  `drawWeather(camX,camY)` **before** the avatar; particle types are camera-
  anchored (offset by `camX/camY`, wrapped) so they don't drift with the
  player; `sun` is a static screen-space glow. Add new weather as a branch
  in `drawWeather` (reuse the wrap pattern) — don't make it screen-locked.
- Types live in `TYPES`; effectiveness in `CHART[attacker][defender]` (0.5 / 1 / 2).
- Moves are built with `mkMove(name,type,power,acc,kind,opt)`. `kind`: damage / buff /
  debuff / heal / `status`. Status opts: damage moves take a secondary
  `{status,chance}` (`status` ∈ slp/frz/par/brn/psn/`confuse`) or `{flinch:p}`;
  `kind:"status"` is a pure-status move (`{status}`, no power). Status logic
  lives in `inflictStatus`/`inflictConfuse`/`preMoveBlocked`/`endRound`.
- Keep it dependency-free and build-free (plain scripts, see Layout).
- **Releasing a version**: bump `VERSION` in `js/data.js` **and** every
  `?v=` in `index.html` (stylesheet + all scripts) to the same number.
  GitHub Pages caches files for 10 minutes; without the new `?v=` a browser
  can pair the new `index.html` with stale scripts and break at load.
- Layout is in stage px: draw with `W`/`H`, never `window` sizes; put new UI
  inside `#stage` so it scales. Battle positions come from `BT`.
- Player-facing text that should block goes through `say()`/`ask()`;
  `toast()` is only for short non-blocking notes (area names). `{ad}` in a
  line becomes the player's name.
- **Adding story content** (all in the act file): an NPC = an entry in
  `NPCS[areaId]` (`x,y,dir,look,talk`); a trainer = `TRAINERS[id]` + an NPC
  with `trainer:id, sight:n, talk:trainerTalk(id)` (beaten → flag `t_<id>`);
  a scene = an async function run through `runScript`, started from `talk`
  or `AREA_ENTER[areaId]`; a gate = `lock:{flag,…}` on the exit. Scripts must
  be re-enterable: decide what to do from flags, because a save can resume
  mid-scene. Give rewards in the same statement group as the flag that
  records them.
- **Outdoor art** lives in `scenery.js`. A new tall thing = a tile constant
  in `world.js` (add to `BLOCKED`) + a branch in `drawWorld`'s object loop;
  give it a baseline `k` so it sorts against the player. A landmark = an
  entry in `LANDMARKS[area]` (`x,y,w,h,kind`) + a `drawLandmark` branch; the
  tiles under it must already be blocked (use `T_LAND` on open ground).
  Don't draw anything tall in the ground pass or it will never overlap
  actors correctly. UI glyphs: add to `ICONS` and use `icon(name)` — no emoji
  in new UI.
- **Adding to a village the easy way** (`act2.js`): a building is one `bld`
  row in `FACILITIES[area]` — `[x0,y0,x1,y1, doorX,doorY, roomId]`; the room
  id's prefix (`sifa_` / `dukkan_` / `bekci_`) picks the interior and the
  facade — plus its `NPCS[roomId]`. Check the tiles against the area's
  builder in `world.js` first, keep the tile below the door walkable, and
  leave a free tile on both sides of a `T_DOLMUS` (it is drawn 54 px wide).
- A road block is an exit `lock` on the trainer's `t_<id>` flag with the trainer standing nearby: an NPC alone can be walked around.
- A tile you can talk to: put a script in `TILE_TALK[tile]` (it runs through `runScript` when the player faces the tile and presses A).
- **Dialogue voice** (user, v3.9.12–13: "çok basit diyaloglar, daha modern olsun"): today's Turkish; no three-word punchlines — a trainer
  gets a second beat; children talk like children now, elders stay elders. Directions, type hints, quest asks, rewards: word for word.
- Weather that should matter in a fight goes in `weatherMul` / `WEATHER_NOTE`
  (battle.js). Keep it to small type nudges so the Gen-1 core stays intact.
- **Adding a building**: `rect(…,T_BLD)` + one `T_DOOR` on its bottom row,
  an exit on the door to an `AREAS` entry built with `buildRoom(w,h,out)`
  (`interior:true, parent, climate:"ic"`). NPCs behind a `T_COUNTER` can be
  talked to across it. Never put an NPC on a 1-tile-wide path.
- The roster is keyed by species id: one creature per species; a second catch replaces a LOWER level only. `endBattle` writes every
  `partyMon` back to the roster — skip what the fight replaced there (`dup`, v3.9.12). Stat stages show as HUD chips (`stageChips`).
- New persistent state: add it to `snapshot()` **and** `normalizeSave()` in
  `save.js` (and `resetGame()` in `core.js`); global prefs go in `SET`.
- All sound must connect to a `BUS` node, never `AC.destination`, and every
  envelope must start from `quietGain()` (a fresh GainNode is 1.0 until its
  first event → clicks).
- **New music**: write a theme with `compose(id, {sc, A:[lead,bass], B:…,
  set:{bpm, bar, kit, arr, drive, heavy…}})` in `music.js` — `mel()` scale
  degrees, `-` lets the previous note ring, `.` is a rest, sections in whole
  bars, lead and bass the same length, end each section on the tonic. `kit`
  gives the kick and clap positions in the bar (the beat groups come from
  it); `arr` is the list of passes (default `ARR.village` / `ARR.breeze` /
  `ARR.battle`; the fields are listed above `SONGS`). Keep to the two rules
  in the file header: one instrument on the tune, one extra per pass. A track name
  that `setMusic` can ask for needs a `SONGS` entry (a tune kept as data in
  `TRACKS` is turned into one in `music.js`). A village needs a classic
  theme and an `<id>_a` Anatolian one. Compose it yourself — never transcribe
  an existing tune, folk songs included. Keep it upbeat: a slow, moody pass
  was tried in v1.4 and rejected.
- **Sound can't be heard in a tool session.** Load `tools/audio-harness.js`
  and measure (`renderSong`); targets are in its header. Change one thing at
  a time and re-measure — buffers are peak-normalised, so a mellower string
  comes out *louder*. Anything baked into a buffer is computed at `SYN_SR`
  (44.1 kHz), never at `AC.sampleRate`: devices run at 44.1, 48 or 96 kHz
  and a Karplus–Strong string changes tone with the rate. Say plainly that
  the result was measured, not listened to. Compare a new mix with the last
  version the user accepted (v2.5.2; its figures are in `PLAN.md`). The harness hands
  the audio globals back before it awaits a render — keep it that way, or the
  game's own scheduler plays into the measurement.
- **Side systems run on play time**: anything that grows, dries or respawns
  stores a `G.play` second, never a wall-clock time. A new item goes in
  `ITEMS`, `ITEM_ORDER` **and** `START_BAG` (the save keeps only what
  `ITEM_ORDER` lists) and needs an icon in `ICONS` (fx.js); only kinds
  `jar` / `heal` / `cure` show up in the battle bag. A `TILE_TALK` handler
  gets the faced tile's `(x,y)`. A new fishing spot is a `FISH_TBL` entry
  for an area that has water you can stand next to.
- **Releases and the service worker**: bump `VERSION` and every `?v=` as
  before — `sw.js` needs no edit (it keys files by their full URL). It is
  not registered on `file://`, nor on localhost unless the address has
  `?sw`, so a local test always runs the files on disk. The built-in
  browser pane cannot register service workers; test them in headless Edge
  over CDP (Node 22 has `WebSocket`).
- **Before every release run `node tools/release-check.mjs`** (asked by the
  user 2026-12-01); publish only if it passes, then run it again with the
  live URL. It plays the game with sound on but `--mute-audio` (the user wants
  quiet test runs: mute any browser a test starts) and fails on any uncaught error.
- Scripts share one global scope: a `function` declared again in a later file
  silently replaces the earlier one (the check lists duplicates).
- One tile with its own script: `SPOT_TALK["area:x,y"]` (checked before
  `TILE_TALK`). A WebAudio lowpass/highpass takes its `Q` in **dB**.
- **Two kinds of map position.** Village builders, `FACILITIES`,
  `LANDMARKS` and the NPC lists of `act1.js`/`act2.js` are in DESIGN tiles
  (24×16); `olay.js`, `SPOT_TALK`, `PICKUPS` and an NPC with `w:true` are in
  WORLD tiles (48×32, `D2W`). After any map or NPC change run the
  reachability check (flood from `a.safe`; every sign, door, person, stop
  and pickup must be touchable) — a blocked corner shipped once already.
- Starters begin at `LEVEL` (5); stats come from `calcStats()`.
- After a battle/world change, check it in a real browser at desktop size
  and at a phone landscape size (touch pad overlaps the lower corners).
- Testing in the Claude browser pane: while the pane is hidden
  `requestAnimationFrame` never fires, so the game loop stands still — in the
  test tab replace it with a `setTimeout` shim and call
  `requestAnimationFrame(loop)` once. Pane screenshots are cropped when the
  device pixel ratio is above 1: scale `#stage` down by hand
  (`transform: scale(0.667)`, origin `0 0`, stub `fitStage`) to see all of it.
  A story chain can be driven from the console: `talkTo(npc)`,
  `dialogAdvance()`, `doTurn(i)`, `goArea(EXITS["x,y"])`.

## Gen-1 parity status (reviewed 2026-05-16)
- Audited against `../mechanics/Pokemon-Yellow-Mechanics.md`. Faithful: stat
  formula (EV=0 by design), ±6 stage multipliers (exact fractions), base-Speed
  crit (doubles level, ignores stages), 1/256 accuracy quirk, `n^3` EXP curve
  + level-up, STAB ×3/2 floor, per-type chaining, speed turn order.
- Fixed: damage level sub-term now `floor(2*L/5)+2`; catch math replaced with
  the real Gen-1 gate + `f` algorithm.
- v0.8 added: full Gen-1 status system (incl. catch status bonus, burn/par
  stat hooks, freeze permanence + Ateş thaw) and the Gen-1 speed-based run
  formula.
- v0.9: status & HP are now **persistent across battles** (Gen-1-faithful) —
  cured by the village healer or a whiteout. Volatile confusion/flinch are
  still battle-scoped (correct — Gen-1 clears them on switch/battle end).
- v1.0: **EXP split** across non-fainted participants now matches the doc
  formula (`/numParticipants`). Switching clears stat stages + volatile
  (Gen-1). Voluntary switch costs the turn; faint-replacement is free.
- **Remaining intentional gaps (not bugs):** no Stat Experience (EV=0), no
  accuracy/evasion stages, no move priority/high-crit moves, original 5-type
  chart with one immunity (Ateş↔burn only). Revisit only if a feature
  explicitly calls for them.

## Notes
- The user has a real Pokémon `.srm` battery save; possible future feature is
  importing data from it. Not wired up yet.
