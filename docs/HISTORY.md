# Malatya Yaratıkları — version notes, v0.1 to v1.9

The single-file game, before the v2 plan. Moved out of `CLAUDE.md` to keep that file
short; the notes are unchanged. Later versions (v2.0 onwards) are in `CLAUDE.md` under
"Status / roadmap" and, in Turkish and in more detail, in `PLAN.md`.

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
