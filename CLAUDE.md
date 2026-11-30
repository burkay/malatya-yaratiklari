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
- [x] v0.1 — turn-based **battle system**: types/effectiveness, stat stages,
      buff/debuff/heal moves, speed turn order, AI, animations, select, win/lose/run.
- [x] v0.2 — **authentic Gen-1 mechanics** (formulas only; original creatures):
      DV-based stat formula (`gStat`/`gHp`), exact Gen-1 nested-floor damage,
      base-Speed critical hits, the 1/256 accuracy quirk, ±6 stat stages,
      medium-fast EXP curve (`n^3`) + level-up, progress persisted in `G.roster`.
- [x] v0.3 — **overworld**: original 24×16 Malatya tile map (Battalgazi köyü,
      kayısı orchards, Tohma deresi + köprü, Nemrut/Aslantepe rocks), grid
      movement (arrows/WASD), camera, signs, tall-grass wild encounters wired
      into the battle engine; lose → respawn at the village, progress persists.
- [x] v0.4 — **polish**: synthesized WebAudio SFX + **original chiptune music**
      (overworld / battle / victory / defeat themes, swap by screen+outcome)
      + per-terrain footsteps
      (grass / tall grass / path / bridge / flowers) + mute (M / button),
      localStorage autosave + title "Devam Et", overworld party HUD (Lv + EXP bar),
      encounter flash transition with fair ramping pacing, animated title mascots.
      Audio note: all music/SFX are composed/synthesized in-code — never sample
      or transcribe copyrighted tunes (keep it original IP).
- [x] v0.5 — **catching**: Malatya-themed jars (`ITEMS`: Kayısı/Bakır/Altın Küp),
      **authentic Gen-1 capture math** — break-free gate roll (`ITEMS[].gate`)
      then `f = floor(maxHp*255/bf)/max(1,floor(hp/4))` comparison
      (`ITEMS[].bf`); jars map to Poké/Great/Ultra tiers; no status bonus
      (game has no statuses); Gen-1-style 3-shake wobble. "Yakala" command.
      Collection screen "Yaratıklarım" (C / 🎒 button) to view & switch the
      active creature; `G.bag` persisted; ~35% jar drop on a win.
- [x] v0.6 — **multi-area world**: `AREAS` registry (Kayısı Bahçeleri / Tohma
      Kanyonu / Nemrut Tepeleri / Aslantepe Höyüğü), per-area builders,
      `T_GATE` transitions (`EXITS`), `loadArea` + `AREA_CACHE`, weighted
      per-area encounter tables with level bands (`rollEncounter`), area saved
      in localStorage, flash on area change. Loss still respawns at the village.
- [x] v0.7 — **per-area music** (`TRACKS.kanyon/nemrut/aslantepe`; Bahçeler keeps
      the default theme; swaps on area change) + **economy & shop**: `G.money`
      (🪙 in HUD, earned from wins ~8×lvl), `T_NPC` merchant in the village,
      `#screen-shop` to buy jars (`ITEMS[].price`), money persisted.
- [x] v0.8 — **Gen-1 status conditions** + **speed-based run**: non-volatile
      `slp/frz/par/brn/psn` + volatile confusion & flinch (`combatant.status`/
      `slpTurns`/`volat`); `preMoveBlocked` gate (freeze→sleep→flinch→confuse→
      par), `endRound` burn/poison 1/16 tick, burn ½ Atk, par ¼ Spd, Ateş
      burn-immunity + Ateş thaws freeze, catch status bonus S (25/12), HUD
      badge. Moves carry `{status,chance}` / `{flinch}` secondaries + a
      `kind:"status"` move (kayisah "Uyku Poleni"). `tryRun` uses the Gen-1
      escape formula (`G.runs` attempt counter, paralysis-aware speeds).
- [x] v0.9 — **persistent HP/status + village healer**: `G.roster[id]` now also
      stores `hp`/`st`; `makeCombatant` restores them (enemies pass neither →
      full/clean), `endBattle` persists them every battle. Whiteout (loss) =
      Gen-1: respawn at village fully healed (`hp:undefined`/`st:null`). New
      `T_HEAL` tile + `useHealer()` in Battalgazi köyü (18,8): free full heal +
      status cure. Damage/status now carry across wins & flees → sustain loop.
- [x] v1.0 — **party + mid-battle switching** (Tier 2): `G.party` = ordered ids
      ≤6 (`PARTY_MAX`); box = `roster − party`; `G.activeId` is a synced alias
      of the lead (`syncLead`). Battle builds `G.partyMon` for the whole party
      (`G.pIndex` on-field, `G.participated` set). "🔄 Değiştir" command —
      voluntary switch costs the turn (`enemyResponds`), forced switch on faint
      is free; whiteout only when the **whole** party faints. Switching clears
      stages + volatile (`resetVolatile`, Gen-1). Gen-1 **EXP split**:
      `awardExp(p,e,parts)` divides among non-fainted participants. `endBattle`
      persists every member; healer heals the whole party. Collection screen →
      Takım/Kutu manager (lead/box/add). Save bumped to **v2** (`party` array;
      v1 saves migrate from `activeId`). HUD party pips + `👥 alive/total`.
- [x] v1.1 — **iklimli köyler**: the 4 areas are now distinct climate villages
      (`AREAS[].climate` → `CLIMATES`): Battalgazi (ılıman), Tohma (serin
      kanyon), Köz (volkanik), Höyük (bozkır). `CLIM` palette (set in
      `loadArea`, read by `drawTile`) recolors grass/tall/tree/rock/water and
      switches vegetation by `CLIM.flora` (apricot/reed/ember/steppe) — visual
      + content only, no battle effect. Builders gained köy house clusters
      (`T_BLD`) + rewritten signs. New per-village signature fauna in `SPECIES`
      (Dutkuş/Sazkeler/Korbaykuş/Bozkurt) added to each area's `enc` table.
- [x] v1.2 — **karlı köy (Beydağı)**: 5th area `kar` (`buildKar`, climate
      `karli`, two-way east gate ↔ Köz Köyü/nemrut). New walkable `T_SNOW`
      tile (snow patches; own `drawTile` branch + footstep crunch; **not** in
      `BLOCKED`). `CLIM.snow` flag drives `drawSnow()` — a `CLOCK`-driven
      light falling-snow screen overlay in `drawWorld`. `flora:"snow"` frosts
      `T_TALL`/`T_FLOW`. New signature creature `kartilki` (Su) in `kar.enc`.
- [x] v1.3 — **havalı köyler + genelleştirilmiş hava katmanı**: `drawSnow`
      → `drawWeather(camX,camY)` switching on `CLIM.weather`
      (`snow|rain|wind|sun`); `karli` migrated `snow:true`→`weather:"snow"`;
      `drawWorld` check `CLIM.snow`→`CLIM.weather` (still pre-avatar, camera-
      anchored — no player drift). 3 new villages: **Sürgü** (`yagmur`, rain
      streaks), **Günova** (`gunes`, warm `drawSun()` ambient glow),
      **Rüzgârtepe** (`ruzgar`, ~8 drifting leaves). New climates
      `yagmurli/sicak/ruzgarli`; signature creatures `yagkurba` (Su) /
      `gunbas` (Ateş) / `yelyaprak` (Meyve). Gates added: `kar`→`yagmur`
      (east), `aslantepe`→`gunes` (south), `gunes`→`ruzgar` (east); all
      existing exits preserved. No new tiles (overlays only). Per-weather
      `TRACKS` themes added (`kar/yagmur/gunes/ruzgar`, keyed by AREA id).
- [x] v1.4 — **müzik tarzı: upbeat platformer**: all overworld/village/
      weather themes recomposed fast, major-key, bouncy & syncopated in the
      spirit of classic platformer chiptune (original notes — never
      transcribed, per the IP rule). Bright square lead (`tk.wave||"square"`,
      no track sets `wave`) + oom-pah triangle bass; steady hi-hat on every
      theme except the `defeat` loss cue (`wantHat = MUS.track==="defeat" ?
      false : (i%2===0)`). `battle`/`victory`/`defeat` melodies unchanged.
      (An earlier slow drama-score pass was tried and reverted per feedback.)
      New theme = add a `TRACKS[areaId]` (lead/bass equal length).
- [x] v1.5 — **canavar görselleri: vektör + gradyan**: `drawCreature` gained
      shared volume helpers `shade(hex,f)` + `bodyGrad(x,y,r)` (radial light→
      `col`→dark, derived from the species' single `color`), a grounded soft
      contact shadow (drawn pre-idle so it doesn't bob), and dark rim strokes.
      The 6 original branches use `bodyGrad`; the 8 previously-blob species
      (`dutkus/sazkeler/korbaykus/bozkurt/kartilki/yagkurba/gunbas/yelyaprak`)
      now have distinct silhouettes (`komeş` keeps an upgraded blob). Plus
      idle sway + eye-blink from v1.x. Optional next: per-part motion
      (mouth/ear/tail), devicePixelRatio-crisp canvas.
- [x] v1.6 — **görsel cila (world + battle scene)**: ① HiDPI-crisp canvas —
      backing store scaled by `DPR=min(3,devicePixelRatio)` (`cv.width=W*DPR`
      + `setTransform`); all drawing logic stays in CSS-px `W/H`; card
      previews go through DPR-aware `previewCanvas(w,h)`. ② Living world:
      water ripples drift on a per-tile `CLOCK` phase; tall-grass blade tips
      sway per tile (`drawTile`). ③ Avatar walk cycle: foot swing (side-on =
      x-swing, vertical = step lift), counter-swinging arms, directional
      lean (`drawAvatar`). ④ Climate battle backdrops: `CLIMATES[].sky/mtn/
      gnd` → `bg()` tints sky/mountains/ground/platforms (global `shadeHex`
      helper); sun hidden in rain/snow; `battleWeather(wk)` draws stateless
      (CLOCK-seeded, no particle arrays) snow/rain/leaves/sun ambience in
      the arena too, behind the creatures. Title screen tints by the active
      `CLIM` as well.
- [x] v1.7 — **juice & motion (modern-feel pass 1/3)**: ① dynamic version
      badge — `const VERSION` stamped into the `.tag` header at startup
      (single source of truth; bump it per release). ② smooth camera —
      `G.world.camX/camY` lerped (`1-exp(-dt*5)`) toward player + facing
      look-ahead (`camTarget`/`snapCam`); snapped on spawn/`goArea` so area
      changes don't swoosh; `drawWorld` reads the cam state. ③ battle juice —
      attacker lunge (`lungeT`, out-and-back sine arc), `HITSTOP` impact
      freeze (~40–100 ms, freezes CLOCK/anims in `loop`), damage-scaled
      whole-scene `SHAKE` (translate wrap in `render`; HP boxes stay
      anchored). ④ `FLOATERS` — rising/fading damage numbers (red ×2 / gray
      ×0.5 / big on crit), green heal "+", burn/poison tick tints; cleared
      on battle start. Next passes: v1.8 DOM/glassmorphism HUD, v1.9
      lighting + particles + per-part creature animation.
- [x] v1.8 — **modern HUD (modern-feel pass 2/3)**: canvas-drawn `hpBox`
      replaced by a DOM **glassmorphism battle HUD** — `#stage` wraps the
      canvas, `#battle-hud` overlay holds two `.bhud` glass panels
      (`backdrop-filter` blur, %-positioned so they track canvas scaling):
      name/level, type chips + status (`ST`) + confusion "?" chips, HP bar
      (width animates via CSS transition toward target hp; the number counts
      along `dispHp`), party pips. Synced once per frame by `syncBattleHud()`
      (signature-gated — DOM untouched unless values change; `BHUD` refs).
      Chrome pass: glass vars (`--glass/--glass2/--glassBrd`), log/command
      buttons/choice cards/shop rows restyled, hover lift+shadow, header
      version badge as pill. `VERSION` bumped per release.
- [x] v1.9 — **atmosphere (modern-feel pass 3/3)**: ① day/night —
      `DAYLEN=300s` cycle; `ambient()` keyframe-lerped rgba overlay
      (`drawAmbient` at the end of `drawWorld` + battle render), `NIGHT`
      (0..1, set once/frame) drives warm flickering `T_BLD` window glows
      and damps `drawSun`. ② particles — `PARTS` +
      `spawnPart/stepParts/drawParts` (world-space camera-offset vs
      battle screen-space); footstep dust (snow→white) + tall-grass leaf
      bursts in `onStep`; battle VFX in `applyMove`: type-coloured impact
      `burstAt` (bigger on crit/×2), heal/buff `riseAt` sparkles, falling
      debuff, status-coloured burst; cleared on battle start. ③ universal
      creature breathing (subtle y-scale in the `drawCreature` transform —
      no per-species edits). Optional later: per-part motion (wings/tails),
      night-only encounter tables.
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
      one `MOVES` table (66 moves) and a per-line `learn` learnset in
      `SPECIES`; a creature stores its own ≤4 `moves` in the roster.
      `defaultMoves(id,lvl)` (last four learned) covers wild creatures,
      trainers and old saves. The interim `MOVE_LV`/`TACKLE` hack is gone.
      ② **learning**: `grantExp` walks every level gained and calls
      `teachMove` (grow.js); with four moves known the player picks one to
      forget through `ask()` — also mid-battle. ③ **evolution**: 14 new
      species (28 total). Starters have 3 stages (Sv 16 / 30), eight others
      2 stages; `SPECIES[id].evo = {to,lvl}`; `runEvolutions()` runs after
      every battle's result screen (`evolveScene`, screen `evo`,
      `drawEvo`), renaming the roster key via `applyEvolution`. ④ **dual
      types** on six evolved forms (the chart is unchanged; multipliers
      chain). The final starters form a real triangle: Hasatşah Meyve/Ruh,
      Selkağan Su, Aslankale Taş/Ruh. ⑤ **art**: `drawCreature` wraps the
      base drawings in `paint(id)`; evolved forms are `ART2[id](h)` in
      `art2.js`, usually `h.paint(base)` plus new parts; `size` scales a
      species. ⑥ **Yaratık Defteri** (K / 📖): `G.dex` (1 seen, 2 owned),
      `DEX_ORDER`, screen `dex`. Saves keep `moves` per creature and `dex`.
- [x] v2.3 — **görsel dünya** (v2 plan, step 4; branch `v2`): ① `scenery.js`
      owns the outdoors. Ground: `grassBase` (hash-varied, no checkerboard),
      `drawPathTile` (joins neighbours, rounded ends), `drawWater` (banks +
      foam). ② **depth**: `drawWorld` paints the ground, then sorts trees,
      rocks, signs, props, buildings, landmarks and actors by baseline — the
      player walks behind tree tops and roofs. ③ **buildings** are found per
      area (`structuresOf`: connected `T_BLD`/`T_DOOR`) and drawn whole as
      flat-roofed stone houses; `kind` comes from where the door leads
      (healer / shop / hall / usta / house). ④ **landmarks** (`LANDMARKS`,
      `drawLandmark`): kervansaray, Tohma waterfall, Nemrut heads, Aslantepe
      lions, Beydağı summit; props `T_SERGI`/`T_CESME`/`T_CIT`; `T_LAND`
      blocks the ground under a landmark. ⑤ **battle backdrop** (`bg`):
      stars/moon at night, clouds, two ridges, the village's landmark on the
      horizon (`horizonMark`), textured ground. ⑥ `fx.js`: per-type move
      effects (`castFx` → ms to wait; `FX`/`drawFx`), creatures slide in
      (`enterT`), and drawn SVG `icon(name)`s replace emoji in the HUD,
      world buttons, battle commands and item lists. ⑦ scene changes use an
      iris (`#flash.closed`, `flashTo`). ⑧ dialogue portraits (`WHO_LOOK`
      maps a speaker name to a look). ⑨ map screen (H): `MAP_POS`,
      `MAP_LINKS`, visited flags `v_<area>`. ⑩ NPCs can `roam`; a travelling
      healer stands in each village beyond Tohma. ⑪ a few creature parts
      move (leaf, wings, tails, frill). Deferred to v2.5 with their story:
      buildings/interiors for the six later villages.
- [x] v2.4 — **ses** (v2 plan, step 5; branch `v2`): ① music engine:
      `schedStep(tk,i,t,sd,env)` plays one step; every theme's loop is
      A A B A (16 bars). A sections are the v1.4 melodies untouched; B is
      built from a chord list (`B:[[root,"M"|"m"],…]`, `B_TPL`) so it is
      always consonant; the engine adds a third voice (octave/fifth pulses)
      and drums (`kick`/`snare`/`hat`). ② new themes are `variant()`s of
      existing ones: `title`, `trainer`, `rival`, `boss` (a trainer picks one
      with `TRAINERS[id].music`). ③ adaptive: `musicEnv` → `night` softens a
      village theme, `tense` tightens a fight when the player's creature is
      under 25% HP. ④ **Anatolian-tint arrangements** — the Tohma trial (`kanyon_a`)
      was approved by the user on 2026-11-30 and spread in v2.4.1: every
      village has an `<id>_a` track (aksak metre, a makam colour with
      quarter-tones as fractional midi, plucked `pluck` or blown `flute`
      lead over a tonic–fifth drone, düm/tek drums), written in scale
      degrees with `mel(scale, "5 5 | 4 5 | …")`. `SET.anadolu` (settings:
      "Köy müzikleri") switches all of them against the classic themes;
      `playingTrack()` picks. Battle, trainer and title themes stay
      chiptune. ⑤ ambience: three looping noise beds
      (water/rain/wind) follow the climate (`ambTargets`), plus crickets,
      birds and embers (`updateAmbience`). ⑥ `cry(id)` (voice derived from
      stats/type/name), `moveSound(move)` per type, `jingle("heal"|"evo")`,
      menu sounds `confirm`/`error`/`buff`/`debuff`/`status`. ⑦ fixed a
      long-standing click: gain nodes now start at 0 (`quietGain`).
      Levels were balanced with offline renders (music ≈ 0.02 RMS, ambience
      ≈ 0.005); nothing was judged by ear.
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
      the Defineci leader Reis → the altar (`T_ALTAR`, `TILE_TALK`) →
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
- [x] v2.5.1 — **müzik, ikinci geçiş** (asked for by the user after playing
      v2.5: "sounds harsh / artificial, melodies monotonous; closer to real
      instruments; all tracks"). ① `music.js`: an instrument engine. Plucked
      strings are Karplus–Strong buffers (`stringBuf`, `pluckStr`: saz with a
      double course, cura an octave up, a bass string), `ney` (soft harmonics,
      breath, scoop, late vibrato), `dum`/`tek`/`ka`/`zil`/`def`, a `drone`
      bed, and a convolution reverb with one channel per instrument
      (`mixFor`: EQ, pan, send). ② `SONGS[id]` = sections A/B/C + an
      arrangement `arr`: each pass says who plays (saz / cura / ney levels,
      `neyAll`, ornaments `orn`, drums full/light/none, `fill`), so a loop is
      roughly 35–100 s instead of ~22 s and no two passes sound alike. Ornaments are
      generated: grace note from the scale step above, plectrum tremolo on
      held notes, passing notes across a third. ③ every village's Anatolian
      theme got a new C section (`villageC`), the classic ones are arranged
      from their old A/B. ④ fights no longer share one tune: `trainer`,
      `rival`, `boss`, `final`, `legend` are new themes (`compose`, written
      in scale degrees), as are `title` and `saray`. ⑤ `SET.chip` (Ayarlar →
      "Müzik sesi": Çalgılar / 8-bit) keeps the old voices (`schedStep`) for
      comparison — remove it, the old voices and the `variant()` tracks once
      the user has settled on the new sound. ⑥ balanced by offline renders
      (`tools/audio-harness.js`): same RMS as the 8-bit mix. Measured on
      three pairs: Battalgazi −34 % at 2.5–5 kHz and −54 % above 5 kHz; the
      wild-battle theme −17 % and −86 %; Rüzgârtepe (ney-led) is the
      exception, +70 % at 2.5–5 kHz because its old flute was very quiet.
      **Nothing was judged by ear** — whether it sounds better is the
      user's call.
- [ ] **v2 improvement plan — agreed 2026-11-30; v2.0–v2.5.1 done, next is v2.6** —
      see `PLAN.md` (Turkish) for every decision and the version order
      v2.0 → v3.0. Key rules that override older notes in this file:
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
- [ ] Save/load: localStorage done; optionally import legacy `.srm` data (user has one)
- [ ] Next ideas (Tier 3): dual-typing, evolutions, trainer NPCs (1.5× EXP),
      an area-boss/champion goal, more creatures/areas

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
    melodies) + the 8-bit voices and the scheduler, ambience, footsteps.
  - `music.js` — the instruments (plucked strings, ney, percussion, drone,
    reverb), `SONGS` (arrangements; the themes written since v2.5.1) and
    `songStep`. Loaded right after `audio.js`.
  - `tools/audio-harness.js` is a dev tool for measuring renders; the game
    does not load it.
  - `art.js` — `drawCreature` + the base forms' drawings (`paint`).
  - `art2.js` — `ART2`: drawings of the evolved forms.
  - `story.js` — dialogue box (`say`/`ask`), story flags.
  - `battle.js` — Gen-1 math, arena (`BT`,`bg`,`drawBattle`), HUD sync,
    menus, AI, turn flow, capture, EXP, `endBattle`.
  - `fx.js` — battle move effects (`castFx`), SVG `ICONS` / `icon()`.
  - `grow.js` — learnsets (`defaultMoves`, `teachMove`), evolution
    (`runEvolutions`, `evolveScene`, `drawEvo`), journal state (`dexMark`).
  - `world.js` — tiles, `CLIMATES`, area + room builders, `AREAS`, movement,
    exits/locks, encounters, healer; `drawTile` (grass flora), `drawIndoor`,
    `drawAvatar`, weather.
  - `scenery.js` — outdoor look: ground edges, trees, rocks, props, whole
    buildings, landmarks, `drawWorld` (depth-sorted), battle backdrop `bg`.
  - `npcs.js` — `LOOKS`, NPC/trainer engine (see v2.1), registries
    `NPCS` / `AREA_ENTER` / `TRAINERS`.
  - `act1.js` — Act 1 cast, trainer teams, scripts, `objective()`,
    `startStory()`.
  - `act2.js` — Acts 2–3: `FACILITIES` (buildings, dolmuş stops, locks of
    the six later villages), their people and trainers, the guardians, the
    palace, the Battalruh fight and the ending. Loaded after `act1.js`.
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
  `art2.js` (prefer `h.paint(base)` + new parts so the line stays
  recognisable; use `h.bodyGrad`/`h.shade`, keep within about ±60 px).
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
- A road block is an exit `lock` on the trainer's `t_<id>` flag with the
  trainer standing nearby: an NPC alone can be walked around.
- A tile you can talk to: put a script in `TILE_TALK[tile]` (it runs through
  `runScript` when the player faces the tile and presses A).
- Weather that should matter in a fight goes in `weatherMul` / `WEATHER_NOTE`
  (battle.js). Keep it to small type nudges so the Gen-1 core stays intact.
- **Adding a building**: `rect(…,T_BLD)` + one `T_DOOR` on its bottom row,
  an exit on the door to an `AREAS` entry built with `buildRoom(w,h,out)`
  (`interior:true, parent, climate:"ic"`). NPCs behind a `T_COUNTER` can be
  talked to across it. Never put an NPC on a 1-tile-wide path.
- The roster is keyed by species id: one creature per species (a second
  catch only replaces a weaker one).
- New persistent state: add it to `snapshot()` **and** `normalizeSave()` in
  `save.js` (and `resetGame()` in `core.js`); global prefs go in `SET`.
- All sound must connect to a `BUS` node, never `AC.destination`, and every
  envelope must start from `quietGain()` (a fresh GainNode is 1.0 until its
  first event → clicks).
- **New music**: write a theme with `compose(id, {sc, A:[lead,bass], B:…,
  set:{bpm, bar, kit, arr, drive, heavy…}})` in `music.js` — `mel()` scale
  degrees, `-` lets the previous note ring, sections in whole bars, lead and
  bass the same length, end each section on the tonic. `kit` gives the düm
  and tek positions in the bar (the beat groups come from it); `arr` is the
  list of passes (default `ARR.saz` / `ARR.ney` / `ARR.battle`). A track name
  that `setMusic` can ask for needs an entry in **both** `TRACKS` (8-bit
  fallback, and `setMusic` checks it) and `SONGS`. A village needs a classic
  theme and an `<id>_a` Anatolian one. Compose it yourself — never transcribe
  an existing tune, folk songs included. Keep it upbeat: a slow, moody pass
  was tried in v1.4 and rejected.
- **Sound can't be heard in a tool session.** Load `tools/audio-harness.js`
  and measure (`renderSong`); targets are in its header. Change one thing at
  a time and re-measure — buffers are peak-normalised, so a mellower string
  comes out *louder*. Anything baked into a buffer is computed at `SYN_SR`
  (44.1 kHz), never at `AC.sampleRate`: devices run at 44.1, 48 or 96 kHz
  and a Karplus–Strong string changes tone with the rate. Say plainly that
  the result was measured, not listened to.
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
