# Event Horizon — Comprehensive Game Review & "Make It Way More Fun" Roadmap

> **How this review was built:** Full codebase audit across engine, generator, odds, movement, simulator, and UI (`~12k` lines), **500-seed Monte Carlo telemetry** and **300-seed controlled A/B sweeps** against the live engine, **500-galaxy generator invariant checks**, and a **live desktop (`1280×712`) + mobile (`390×844`) playtest** (26-star escape run).

---

## 1. What Already Shines (The Soul to Protect)

Event Horizon already has an unusually strong, cohesive identity for a zero-asset web roguelike. Every idea below is built to *amplify* its core pillars — **no timers/doom clocks, unified `2d6 + PWR`, mobile-first single-canvas touch flow, and show-don't-tell storytelling**:

- **Distinctive silhouette grammar:** The all-convex living **Voidhawk** ([Icons.tsx](./src/components/Icons.tsx#L92-L234)), the mathematically angled 90° **Xnyx Fleet** escalating from Drone to Destroyer ([Icons.tsx](./src/components/Icons.tsx#L427-L676)), and the faceted **d20 Schwarzschild Harvester** ([Icons.tsx](./src/components/Icons.tsx#L678-L831)) read instantaneously at map scale.
- **Diegetic Core Black Hole:** The distant warm glow acts as an organic compass before discovery, neighboring stars catch directional accretion rim-light, and `computeAdaptiveBlackHoleTilt` keeps the disk clear of jumpgates ([DungeonBoard.tsx](./src/components/DungeonBoard.tsx#L152-L334)).
- **Lone-terminus wormholes & Rim Arcs:** Revealing only an isolated floating beacon across the void ([engine.ts](./src/game/engine.ts#L287-L297)) with perimeter-sweeping arcs on hover/stand ([DungeonBoard.tsx](./src/components/DungeonBoard.tsx#L1036-L1119)) creates genuine mystery without map clutter.
- **Masterful environmental restraint:** Sympathizer Outposts pulsing warm gold, then silently going dark with only `Hail` → `...zzzkshhh...` ([engine.ts](./src/game/engine.ts#L518-L523)), plus 220 unreachable off-network background stars reinforcing the broken-hyperdrive premise.
- **Snappy zero-modal architecture:** 1-tap pathfinding across cleared stars, non-blocking [RoomStrip.tsx](./src/components/RoomStrip.tsx), pure-reducer engine, and offline-first PWA persistence.

---

## 2. Executive Diagnosis: The 5 Core Bottlenecks Holding Fun Back

| Bottleneck | What the Code, Data & Live Playtest Show | Why It Hurts Fun |
| :--- | :--- | :--- |
| **1. Inverted Tension Curve & Late Mop-Up** | `Balanced` wins **92.0%** with only **1.6% non-boss deaths** (`8/500`). **94.6%** of non-boss rolls are Blue/Green; **Galactic Core is the *easiest* non-boss band** (`71.8%` Blue, `88.9%` avg win odds). Once hitting `+5 PWR`, players still slog through **~11 mop-up fights at 80.7% Blue**. **72.4%** of wins never use a single Outpost. | After an exciting first 5 minutes in Outer Rim, the mid and late game turn into an auto-click victory lap where healing is redundant. |
| **2. Solved Equipment & Dead Economy** | Modules are pure vertical `+1/+2/+3` numbers (so flat that `autoUpgradeWeapons` exists). **Salvage (`◆`) does literally nothing in-run** (pure score). **72.0%** of wins end with leftover Encrypted Charts. Worse, **full-clearing `46/46` outscores lean routing** (`2,710` vs `2,565`), inverting the efficiency bonus. | Loot stops being exciting halfway through Mid Rim; `Salvage Rig` is a combat dead pick; there is no real push-pull between greed and speed. |
| **3. Lopsided Subsystems & Broken Mechanics** | `Emergency Reroute` hits **99.3% win rate** (`+28.7pp` solo) and `Breach Amplifier` hits **100.0% Turn-0 win rate** (`300/300`). Meanwhile `Cloaking Drive` is **90% broken** without `Deep-Space Scanner` (`+0.7pp`, `0.0` stars saved), `Twin-Linked Fire` caps at **`+2.78%` win rate on every fight**, `Targeting Matrix` gives **`+0.0%` on `≤7` checks**, `Reinforced Bulkheads` (`5→6` HP) grants **0 extra hits** vs `2-dmg` Core threats, and **tying a Cosmic Hazard is strictly worse than losing to it**. | Monoliths and Ruins often collapse into obvious "pick the S-tier" checks rather than distinct build archetypes. |
| **4. "Alpha-Strike or Death-Spiral" Climax** | The Harvester (`Str 16`) is a `+4` cliff above Core (`Str 12`). **63.4%** of engagements end on Roll #1 by dumping hoarded consumables (`66.2%` odds). If Roll #1 misses, **Roll #2+ odds crash to `23.0%`**, triggering a `6.88`-engagement slot-machine death spiral. | Rewards hoarding all burst consumables for 10 minutes to 1-tap the finale — or punishes non-hoarders with frustrating RNG retries. |
| **5. Silent Feel & Broken UI Hookups** | **Zero audio/haptics**, zero Voidhawk movement animation, static dice, and **4 broken CSS class mismatches** from the dungeon→space refactor — one of which makes TopBar tall enough to **clip `...zzzkshhh...` toasts completely off-screen on mobile**. | Some of the coolest authored craft (tumble dice, Hull shatter/heal, `...zzzkshhh...` static) is literally invisible to players right now. |

---

## 3. The Hard Numbers (500-Seed Telemetry & 300-Seed Controlled A/B)

### Tension Curve by Band (`Balanced`, 500 Seeds, `12,482` Engagements)

| Band | Pre-Buff Blue (85%+) | Post-Buff Blue (85%+) | Post-Buff Blue+Green | Post-Buff Avg Win% | Deaths (`500` Runs) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Outer Rim** | 56.6% | 58.8% | 98.1% | 87.3% | **0** |
| **Mid Rim** | 50.6% | 62.4% | 91.4% | 86.3% | **2** |
| **Galactic Core** | 50.3% | **71.8%** | **94.2%** | **88.9%** | **6** |
| **Harvester (Boss)** | **0.0%** | 16.7% | 31.9% | 42.6% | **32** |

> **Why `Cautious` loses MORE than `Balanced` (`86.4%` vs `92.0%`):** Clearing extra Core elites burns damage consumables before the Harvester (`+1.96` vs `+2.16` entry bonus), dropping Cautious's Roll #2+ boss odds to `21.0%` (`55` Boss deaths vs `32`).

### True Power Ranking — All 10 Subsystems & All 6 Prototypes (Controlled A/B, Same 300 Seeds)

*(Every subsystem was forced on the exact same 300 seeds to measure the 3 skills the default bot ignores: `Targeting Matrix`, `Twin-Linked Fire`, and `Cloaking Drive`.)*

| Monolith / Ruin Pool | Item | Natural Slot Win% | Solo / Turn-0 Δ | Core Diagnosis |
| :--- | :--- | :---: | :---: | :--- |
| **Support** *(Mid)* | **Emergency Reroute** (`second_wind`) | **99.3%** | **+28.7pp** | Extreme outlier; resets on every retry (6 rolls across 3 lethal boss hits). |
| **Combat** *(Outer)* | **Stabilized Thrusters** (`reroll_ones`) | **92.7%** | +17.3pp | S-tier variance killer; invisible to the player when it procs (`engine.ts:995`). |
| **Combat** *(Outer)* | **Edge Calibration** (`loaded_die`) | **92.7%** | +17.7pp | Flat `+1.0` EV everywhere + eliminates dead stalemate turns. |
| **Combat** *(Outer)* | **Targeting Matrix** (`high_roller`) | 87.3% | +10.7pp | **+0.0% win rate** on every check needing `≤7` (including `PWR 6 vs Str 12`). |
| **Combat** *(Outer)* | **Reactor Bleed** (`blood_pact`) | 87.3% | +6.3pp | Great tactical lever; best emergent combo with `Hull Siphon`. |
| **Combat** *(Outer)* | **Twin-Linked Fire** (`twin_strike`) | 86.7% | +9.7pp | Mathematically capped at **`≤ +2.78%` (`1/36`)** win rate on *every* fight. |
| **Support** *(Mid)* | **Reinforced Bulkheads** (`tough_hide`) | 86.3% | +1.0pp | `5→6` HP adds **0 extra hits** vs `2-dmg` Core elites & Harvester (`3→3`). |
| **Support** *(Mid)* | **Cloaking Drive** (`shadowstep`) | 83.7% | +0.7pp | **Broken without `Deep-Space Scanner`**: `movement.ts:118` blocks entering unrevealed fog. |
| **Support** *(Mid)* | **Auxiliary Tech Bay** (`spellweave`) | 82.3% | +0.7pp | Mostly feeds boss hoarding; silently drops Jammer in orbit if holding 3 items. |
| **Support** *(Mid)* | **Hazard Shielding** (`hazard_shielding`) | 79.0% *(81.3%†)* | +5.3pp† | Late Mid arrival; zero Boss value. *(†Bot wasted `1.4` scrolls/run on 0-dmg hazards.)* |
| **Prototype** *(Ruin)* | **Breach Amplifier** (`dragonbane`) | **99.3%** *(1st Ruin)* | **100.0%** *(Turn-0)* | Breaks the `+6` PWR cap to `+8` across all Str `10+` threats & Harvester. |
| **Prototype** *(Ruin)* | **Hull Siphon** (`vampire_fang`) | 94.3% | 95.7% | Fun sustained combat engine; huge synergy with `Reactor Bleed`. |
| **Prototype** *(Ruin)* | **Deflector Shield** (`iron_buckler`) | 93.3% | 95.0% | Strong, but gets wasted involuntarily on `1-dmg` Ion Storm losses. |
| **Prototype** *(Ruin)* | **Deep-Space Scanner** (`scouts_lantern`) | 91.3% | 94.3% | Fun tactical info; only thing that makes `Cloaking Drive` work today. |
| **Prototype** *(Ruin)* | **Salvage Rig** (`merchant_charm`) | 88.7% | 93.7% | **−2.7pp** win rate vs taking a Bundle, yet adds **+195 to +315 score**. |
| **Prototype** *(Ruin)* | **Subspace Beacon** (`golden_compass`) | 88.3% | 94.0% | Zero combat power; leaks fog topology (missing `loneTerminus = true`). |

### Generator Edge Cases Observed Across 500 Galaxies (`generator.ts`)
- **87.2%** break Start's intended 3-spoke 120° layout (`openSparseInternalLoops` punches extra doors into `(0,0)`, creating 6-door spiderwebs in `12.8%` of maps).
- **52.0%** have a single-tile Mid Rim articulation chokepoint that undermines the 2-bridge Void Gap design.
- **49.8%** place exploration/economy Prototypes (`Beacon`, `Scanner`, `Salvage Rig`) in the final Core Ruin where they arrive too late.
- **18.6%** spawn Wormhole `β` directly on an Outer→Mid bridgehead (`betaMid` omits `!midPassSet.has(k)`).
- **14.6%** of sequential seeds collide onto identical galaxies (`seed + attempt` retry).
- **7.4%** of galaxies spawn **zero Gravity Shears** (and zero `+4 Graviton Surges`) in Galactic Core.
- **5.0%** silently delete a Mid Pathkeeper (`4 → 3`) when the Outer→Mid border guard overwrites a `jailer`.
- **1.22/run** dead-end stars (`deg 1`) spawn as completely empty corridors (`-35` efficiency penalty for zero reward).

---

## 4. Part 1 — Quick Wins: Bugs & Broken Feel (Phase 1)

### A. Four Silently Broken CSS / Animation Hookups + Live Playtest Bugs
1. **Unfreeze rolling dice:** `DieFace` ([Icons.tsx](./src/components/Icons.tsx#L1014)) emits `die-rolling`, while [index.css](./src/index.css#L1201) defines `.die-face.rolling`.
2. **Restore `TopBar` layout, Hull shatter/heal animations & un-clip `...zzzkshhh...` toasts:** [TopBar.tsx](./src/components/TopBar.tsx#L50-L78) uses `.top-bar-left`, `.top-bar-right`, `.stat-pill`, `.heart-pop`, `.heart-lost`, `.heart-healed`, none of which exist in [index.css](./src/index.css#L76-L181). Fixing them keeps TopBar compact so `.toast-stack` is never clipped off-screen on mobile!
3. **Fix Subspace Jammer banner & pan cursor:** [DungeonBoard.tsx](./src/components/DungeonBoard.tsx#L672-L680) emits `.dragging` and `.blink-banner` instead of `.grabbing` and `.banish-banner`.
4. **Live mobile/desktop ergonomics:** Wrap `.trinkets-strip` pills on `390px` mobile; attach `ResizeObserver` to SVG viewport + subtract HUD insets in `fitGalaxy()`; auto-clear stale `LoadoutBar` tooltips; make `Harvester` pill clickable to pan to `bossKey`; bump touch targets toward `42–44px` + inverse-scale SVG hit circles; extend toast timeout to `3800ms`; dark scrollbar + visual legend in `?` Rules; fix `HeroSelect` `"Ship prototypes"` contrast & `ShipShowcase` typos/overlap; unify sci-fi CSS palette & prune ~350 lines of dead Pocket Delve tile CSS; fix leftover fantasy strings (`"on the floor"` → `"in orbit"`, `"Starship"` → `"Voidhawk"`, `"First Ones' Ruins"`, `"Outposts Spared"`).

### B. Rules, Readability & Feel Polish
1. **Fix Hazard Tie Paradox ([engine.ts](./src/game/engine.ts#L1233-L1251)):** Tying a Cosmic Hazard pushes through cleanly with `0 Hull` damage and recovers the drop.
2. **Fix `Cloaking Drive` fog traversal ([movement.ts](./src/game/movement.ts#L118)):** Grant phase-scan through adjacent living threats so `Cloaking Drive` reveals the stars directly behind a blockade and can immediately cloak onto safe stars beyond.
3. **Fix `Subspace Beacon` fog leak ([engine.ts](./src/game/engine.ts#L822-L829)):** Mark remote unvisited reveals as `loneTerminus = true`.
4. **Combat Sheet & Room Strip clarity:** Surface `Need X+ on 2d6` (`odds.minRollNeeded`) beside the 5-color pill + opt-in `"Show exact win %"` setting; fix `Deflector Shield` `"Keep Result"` text; distinguish free `Emergency Reroute` vs consumed `Probability Core`; show `Hull Breach! (−1/−2 Hull)` and `"Signal Lost"` on fatal defeat; highlight `+Salvage` primary when bays are already equal/stronger.
5. **Audio, Motion & Debrief:** Zero-asset procedural Web Audio synth (`src/game/audio.ts`) + mobile haptics (including authentic radio static on `...zzzkshhh...`); smooth Voidhawk waypoint gliding with nose heading, Hull-reactive bioluminescence, Deflector/Cloak visual tells, Rim Arc warp spark, and board micro-VFX; staggered Die 1 → Die 2 lock-in with visible `Stabilized Thrusters` reroll callouts (`1→5!`); upgraded Victory/Defeat debrief with **Inspect Galaxy** (luminous route trail!), **Retry Seed**, **Copy Flight Log**, `?seed=` URL launch, and **NEW BEST / NEW LEANEST** callouts.

---

## 5. Part 2 — Five "Fun Multiplier" Design Pillars (Phases 2 & 3)

### Pillar A: Make the Climax Iconic — 3-Stage *Event Horizon Gauntlet* & Core Tethers
- **3-Stage Harvester Gauntlet inside `CombatSheet`** (disengageable between stages; `+PWR` consumables capped at 1/roll):
  - *Stage 1:* **Outer Sensor Array** (`Str 11`, `1 DMG`, Xnyx)
  - *Stage 2:* **Accretion Shear** (`Str 13`, `2 DMG`, **Cosmic Hazard** — brute-forceable & `Hazard Shielding` boss counter!)
  - *Stage 3:* **Singularity Aperture** (`Str 15`, `2 DMG`, Boss)
- **Core *Accretion Tethers*:** 2 optional Core relays; clearing each drops Aperture Str by `-1`.
- ***Quiet Approach* (no-timer lean-routing reward):** Reaching the Harvester in `≤28` visited stars catches Xnyx unfortified (`-1 Str` or free Slipstream Ambush reroll).

### Pillar B: Make Every Drop & Choice Matter — Horizontal Modules, Bio-Forge & Assimilation
- **Horizontal Module Passives** (keep 2 slots & `+1/+2/+3` PWR, give each of the 6 module names a crisp 1-line passive — e.g. `Nova Lance +1 vs Str 12+` vs `Aegis Array` reducing first `2-dmg` hit to `1`).
- **Salvage Bio-Forge (`◆` in-run currency):** Spend Salvage for survival vs. leaderboard score (`60◆` Synthesize Consumable, `100◆` Bio-Patch `+1 Hull`, `125◆` Over-Tune `+1 PWR` once/run) + **4th Encrypted Chart Sink** (`-1` Harvester Str or Core consumable + Salvage).
- **Voidhawk *Symbiotic Assimilation*:** Once per band, digest an unwanted module in orbit for `+1 Hull` or next-roll Bio-Charge (`+2 PWR`).

### Pillar C: Real Build Archetypes, Rebalanced Subsystems & Punchy Enemy Traits
- **Rework `Emergency Reroute` → *Precision Reroll (tap 1 chosen die, 1×/star)*:** Brings `99.3%` win rate down to `~84%` while unlocking cross-Monolith combos (fish for doubles with `Twin-Linked Fire` or 6s with `Targeting Matrix`).
- **Buff trap subsystems:** `Twin-Linked Fire` (`+4 PWR` + heal `1 Hull` on win), `Targeting Matrix` (`5`s & `6`s `+1 PWR`), `Reinforced Bulkheads` (`+2 Max Hull` `5→7` to cross the `2-dmg` breakpoint), narrow `Breach Amplifier` to `Str 12+`.
- **Target Lock Stalemates:** Ties vs Xnyx/Boss permanently chip `-1 Str` (stacks to `-2`); Defeat vs Xnyx chips `-1 Str` ("Analyzed", once per enemy).
- **1-Line Xnyx Hull Traits:** Frigate *Heavy Hull* (`1 DMG` on tie unless `Edge Calibration`), Destroyer *ECM Dampener* (blocks `+PWR` consumables), Pathkeeper *Interdiction* (blocks Cloaking Drive), Corvette *Flank Salvo* (`2 DMG` on snake eyes), Subspace Jammer *Sensor Blackout* (`-1 Str` ripple to adjacent threats).
- **Sympathizer Outpost 2-Way Covert Favor:** *Emergency Drydock* (full repair + Shield) **OR** *Covert Relay* (always available even at full Hull: `+1` Consumable + ping nearest Ruin/Pathkeeper) before going dark (`...zzzkshhh...`).
- **Optional Shield Prompt:** Don't auto-burn `Deflector Shield` on `1-dmg` Hazard losses when healthy.

### Pillar D: Distinct Band Personalities, Structural Galaxies & Visible Routing Tension
- **Core Tidal Lock:** Crossing Mid→Core bridges is one-way against the gravity well; only an activated Wormhole `β` lets you escape back to Mid Rim!
- **Signature Band Quirks:** Outer empty Relays scan **2 hops deep** + 1 optional off-path Outer Interceptor (`Str 9`, Tier-2 drop); Void Gaps guarantee **`1 Xnyx Patrol + 1 Cosmic Hazard`**; clean Hazard wins grant micro-perks (Ion `+1` static charge, Radiation scrub `1` Hull, Gravity Shear 2-hop scan).
- **Generator Hardening:** Mandatory `≥1` Core `gravity_shear`, protect `jailer` from border guard, keep Start at 3 clean spokes, keep `β` off Mid passes, enforce `bfsDist ≥ 5` on wormholes, reject single-tile Mid chokes, band-appropriate Prototype pools, non-colliding retry seed hash.
- **5 Truly Structural Galaxy Archetypes:** *Spiral Arm*, *Twin Nebula* (split 2-arm Mid Rim!), *Horseshoe Rift* (Sealed Outer↔Core Gate `γ`!), *Shattered Drift*, *Tight Accretion*.
- **Zero Blank Dead Ends:** Stock `deg 1` leaves with crisp 1-tap Micro-Anomalies (*Listening Post*, *Derelict Pod*, *Xnyx Decryption Node*, *Capacitor Buoy*).
- **Live Efficiency Pill & Score Fix:** Replace `14/46` in `TopBar` with a live Efficiency Bonus pill (`✦ +1,120`) and raise `UNVISITED_ROOM_BONUS` (`35 → 55`) so lean runs truly beat full-clearing.

### Pillar E: Infinite Replayability (Phase 3)
- **Daily Sector** (`YYYYMMDD` seed) + `?seed=` URL + 1-tap Shareable Flight Log + Post-Run Luminous Route Replay.
- Evolve `ShipShowcase` (`#ships`) into an in-game **Sector Codex & Flight Archive**.
- Feat-unlocked optional **Voidhawk Morphs / Challenge Mutators** (*Ghost Hull*, *Glass Symbiont*, *Event Horizon+*, and potentially **Dice Morphs** from [DICE_IDEAS.md](./DICE_IDEAS.md)!).
- Upgrade [simulator.ts](./src/game/simulator.ts) with `--benchmark-skills`, hazard brute-forcing, `stealth_lean` & `full_clear` profiles.

---

## 6. Phased Implementation Plan

1. **Phase 1 — Polish, Fixes & Feel:** Broken CSS/toast/dice/mobile fixes, Hazard Tie / `Cloaking Drive` / `Subspace Beacon` fixes, `"Need X+"` target + `?` visual legend, unified sci-fi palette, procedural Web Audio + haptics, animated Voidhawk gliding + wormhole spark + staggered dice theater, upgraded Victory/Defeat debrief with Inspect Galaxy route trail & `?seed=` sharing.
2. **Phase 2 — Tactical Depth & Tension:** 3-Stage Event Horizon Gauntlet + Core Tethers, Core Tidal Lock + Quiet Approach, 1-die Precision Reroute + buffed traps + Target Lock, Horizontal Module passives, Salvage Bio-Forge + 4th Chart sink + Outpost 2-way favor, Xnyx 1-line traits, Generator hardening + Border Crossing guarantee + live Efficiency pill.
3. **Phase 3 — Infinite Replayability (+ Revisit Dice Ideas):** 5 Structural Galaxy Archetypes, Dead-End Micro-Anomalies, Daily Sector + Sector Codex & Flight Archive + Feat-Unlocked Voidhawk Morphs (and revisit [DICE_IDEAS.md](./DICE_IDEAS.md)!).
