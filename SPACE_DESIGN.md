# Space Roguelike Design Document — Xnyx / First Ones

Working design notes for re-theming and evolving **Pocket Delve** into a sci-fi galaxy roguelike inspired by *No Man's Sky* and *Babylon 5* jumpgates, keeping the chill, no-timer, single-canvas `2d6` roguelike core.

---

## 1. Premise & Worldbuilding

- **The Crash-Warp:** A botched warp dumps your starter ship on the Outer Rim of an uncharted galaxy. Your own **hyperdrive is broken beyond repair** in this galaxy.
- **The Goal (Core Black Hole):** The only way home is through the **Core Black Hole**. To reach it, you must cross **Outer Rim → Mid Rim → Galactic Core** and get past the Xnyx **Schwarzschild Harvester**—an imperial megastructure farming energy right on the Schwarzschild boundary.
  > *"We cannot hope to destroy one of these in our ship, but we can try to survive the trip past it into the black hole."*
- **The Xnyx:** A xenophobic empire that patrols the galaxy with drones, corvettes, pathkeepers, frigates, cruisers, and destroyers. Larger imperial ships can jump independently; your smaller damaged ship must rely on the **First Ones' Jumpgate Network**.
- **Sympathizer Outposts (Show, Don't Tell):** Anyone who helps you faces swift Xnyx retaliation, yet a few hidden outposts still risk patching your hull and recharging your shield once—then immediately go dark.
  - **UI principle:** Do *not* print `"Evacuated"` or `"Dry"` or explain what happened. Before use, the outpost shows a subtle pulsing beacon and a dock/hail action; after use, the beacon dies on the map, and returning or trying to hail it yields only dead-air static: **`...zzzkshhh...`**
- **The First Ones & Dormant Monoliths:** An ancient vanished species (or coalition of species) wiped out by the Xnyx. They left behind the Jumpgate Network and dormant **Monoliths** that only the Xnyx and your ship can interface with.
  - Because the botched warp fried all of your ship's advanced subsystems, **each Monolith only has enough power/parts to revive 1 of 3 broken subsystems**—you "should" have all of them, turning every Monolith into a bittersweet triage choice.
- **Babylon 5-Style Jumpgate Network:** Your ship can only transit systems linked by the First Ones' jumpgates. The map displays **abundant off-network background stars** that you cannot reach—selling galactic scale and reinforcing the broken-hyperdrive constraint without adding movement clutter.

---

## 2. Core Mechanics & Threat Roster

### Unified 2d6 Engine (No Stat Split)
- Keep **one unified combat/hazard stat**—**Ship Power (`PWR`)**—so there is no split between "weapon ATK" and "hazard shield rating."
- **Starting Sheet:** `5 Hull`, `2` stacked Module slots (`+1 / +2 / +3 PWR`), `3` Consumable slots (`4` with *Auxiliary Tech Bay*), Encrypted Chart counter, Subsystems (Monolith skills) & Prototype Modules (Ruins artifacts).
- **Threat Colors:** Keep the minimalist 5-color indicator (Blue `85%+`, Green `65–84%`, Yellow `45–64%`, Orange `20–44%`, Red `<20%`), updating live as consumables or *Reactor Bleed* are toggled. Drops remain hidden until cleared.
- **Roll Resolution:** `2d6 + stacked Modules + Consumables/Subsystems` vs. Threat strength.

### Xnyx Fleet vs. Cosmic Hazards

| Category | Role (Pocket Delve) | Examples & Strength | Drop Role | Loss Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **Xnyx Fleet** | Monster blockers | Drone (`5`), Corvette (`8`), Pathkeeper/Inquisitor (`9`, **Encrypted Chart**), Frigate (`10`), Cruiser (`12`, 2 dmg), Destroyer (`12`, 2 dmg) | Ship Modules (`+1/+2/+3 PWR`), Encrypted Charts, Salvage | **Blocks passage** until beaten (unless *Cloaking Drive* or *Subspace Jammer* is used). |
| **Cosmic Hazards** | Wild-space utility slots (`Spider`, `Mummy`, etc.) | Ion Storm (`6`), Radiation Belt (`10`), Gravity Shear (optional Core hazard) | Consumables (*Overclock, Singularity Surge, Probability Rerouter, Nanite Patch, Subspace Jammer*) | **Proposed distinction:** *Brute-forceable on Loss* — take `1 Hull`, **but still push into the system** (gives rush builds a risk-reward lever to dodge Xnyx blockades). |
| **Boss Encounter** | `Vault Wyrm` | **Schwarzschild Harvester** (`16`, 2 dmg) | Horizon breach + `500◆` + **Victory** | Resists *Subspace Jammer*. Winning survives the run past it into the Core Black Hole. |

- **Border Crossing Guarantee (Proposed):** Each Void Gap between galactic bands has **2 spaced jumpgate bridges** — ideally guaranteeing **1 Xnyx Blockade** and **1 Cosmic Hazard**, presenting a crisp choice at every band border (*fight the patrol or brave the storm?*).

### Landmarks (Mapped from `main` PR #2)

| Fantasy Landmark | Space Equivalent | Count & Placement | Behavior |
| :--- | :--- | :--- | :--- |
| `Entrance` | **Crash-Warp Point** | 1 (Outer Rim, `0,0`) | Starting star with 3 jumpgates into the Outer Rim. |
| `Fountain` | **Sympathizer Outpost** | 2/run (Outer + Mid; 0 in Core) | One-use full Hull repair + shield recharge. Beacon dies after use; hailing returns `...zzzkshhh...`. |
| `Book of Knowledge` | **First Ones' Monolith** | 2/run (Outer + Mid) | Revives 1 of 3 fried ship subsystems (split 5 Combat / 5 Support; see §3). |
| `Locked Chest` | **First One Ruins** | 3/run (1 per band) | Discovered with 1 **Encrypted Chart** (from Xnyx Pathkeepers, 4/run). Offers unique Prototype Module (Artifact) or Tier 3 Gear + Salvage bundle. |
| `Portal α / β / γ` | **Wormhole Gates (`α↔α`, `β↔β`)** | 4 endpoints / 2 pairs (no `γ`) | **Separate pairs prevent instant Outer→Core skipping:** Outer Rim `α` ↔ Mid Rim `α` lands you in Mid Rim; a separate, non-adjacent Mid Rim `β` ↔ Core `β` connects to the Galactic Core. Discovering one end reveals *only* the lone floating terminus star (no outgoing jumpgates or neighbors until you jump through). |

### Consumables (5 Slots, Aligned with `main` PR #2)
`Blink` was retired in `main` PR #2 (since free 1-tap movement across revealed safe paths made it redundant) and replaced with `Banish`.

| Fantasy Scroll | Space Consumable | Short Label | Effect |
| :--- | :--- | :---: | :--- |
| `Firebolt` | **Overclock** | `+2` | `+2 PWR` to this roll (consumed on roll). |
| `Frost Lance` | **Singularity Surge** | `+3` | `+3 PWR` to this roll (consumed on roll). |
| `Lucky Charm` | **Probability Rerouter** | `RR` | Reroll both dice on tie/loss (only consumed if triggered). |
| `Mend` | **Nanite Patch** | `+2H` | Restore `2 Hull` outside combat. |
| `Banish` | **Subspace Jammer** | `JAM` | Disperse any revealed non-boss Xnyx patrol **or** Cosmic Hazard (no salvage dropped). |

### Efficiency Bonus & Score (Thematic Fit)
- **Horizon Breached:** `+500` (+ `500◆` salvage)
- **Unvisited Stars (staying off Xnyx sensors):** `+35` each (`victory` only)
- **Salvage Collected:** `1:1` (`+1` per `◆`; default salvage `+25◆`, doubled with merchant prototype)
- **First One Ruins Discovered:** `+50` each (up to 3)
- **Unused Sympathizer Outposts (cover preserved):** `+75` each (up to 2)
- **Remaining Hull:** `+25` each

---

## 3. First Ones' Monoliths — 5 Combat + 5 Support Split & Sim Results

To make Monolith 1 (**Combat / Ship Power**) and Monolith 2 (**Support / Tactical**) both offer 3 distinct options from a balanced pool, `Relentless` (`stalemate_strike`) was replaced with **`Hazard Shielding`**, and `Second Wind` moved into Support:

- **Combat / Ship Power Pool (5):**
  1. **Reactor Bleed** (`blood_pact`): In combat (at 2+ Hull), toggle `−1 Hull → +3 PWR`.
  2. **Twin-Linked Fire** (`twin_strike`): Doubles add `+2 PWR`.
  3. **Targeting Matrix** (`high_roller`): Each `6` adds `+1 PWR`.
  4. **Edge Calibration** (`loaded_die`): Ties count as Victory.
  5. **Stabilized Thrusters** (`reroll_ones`): Automatically reroll any `1` once.
- **Support / Tactical Pool (5):**
  1. **Cloaking Drive** (`shadowstep`): Slip past living Xnyx patrols/hazards to safe stars beyond.
  2. **Auxiliary Tech Bay** (`spellweave`): `+1` Consumable slot (4 total) + Overclock (`+2`) & Jammer (`JAM`).
  3. **Reinforced Bulkheads** (`tough_hide`): `+1 Max Hull` & immediately repair `+2 Hull`.
  4. **Emergency Reroute** (`second_wind`): Once per encounter, reroll both dice after a Tie or Loss.
  5. **Hazard Shielding** (`hazard_shielding`, *new*): Defeats against Cosmic Hazards (`Ion Storm`, `Radiation Belt`) deal **`0 Hull` damage** (without consuming the shield/buckler).

### Simulation: `zone_fixed` (Outer = Combat, Mid = Support) vs. `order_based` (1st = Combat, 2nd = Support)
Ran on a scratch copy of `main` (with `Banish` + progressive `α ↔ β ↔ γ` portals): **500 seeds (10000..10499) × 3 profiles × 2 modes = 3,000 runs**. Both modes drew the exact same 3 Combat and 3 Support trios on every seed via a dedicated RNG stream.

#### Overall Results (500 seeds / profile)

| Profile | Mode | Win % | Avg Score (W) | Avg Rooms (W) | Avg Monoliths | Avg Outposts | Deaths (E/M/El/B) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `cautious` | `zone_fixed` | 89.2% | 2169 | 41.9 | 1.99 | 0.70 | 0/1/6/47 |
| `cautious` | `order_based` | 88.4% | 2170 | 42.0 | 1.99 | 0.71 | 0/1/6/51 |
| `balanced` | `zone_fixed` | 91.4% | 2206 | 37.1 | 1.98 | 0.47 | 0/1/4/38 |
| `balanced` | `order_based` | 91.2% | 2207 | 37.1 | 1.98 | 0.47 | 0/1/4/39 |
| `rush` | `zone_fixed` | 79.8% | 2111 | 32.6 | 1.86 | 0.98 | 0/21/25/55 |
| `rush` | `order_based` | 78.4% | 2113 | 32.5 | 1.86 | 1.00 | 0/23/24/61 |

#### Monolith Visit Order

| Profile | Outer-1st | Mid-1st (all) | Mid-only | Neither |
| :--- | :---: | :---: | :---: | :---: |
| `cautious` | 94.4% (472) | 5.6% (28) | 0.0% (0) | 0.0% (0) |
| `balanced` | 90.8% (454) | 9.2% (46) | 0.2% (1) | 0.0% (0) |
| `rush` | 87.8% (439) | 12.0% (60) | 1.6% (8) | 0.2% (1) |

#### Divergent Seeds (Mid Monolith visited *before* Outer in either mode)

| Profile | Seeds | Mode | Win % | Avg Score (W) | Avg Rooms (W) | Avg Outposts |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: |
| `cautious` | 28 | `zone_fixed` | **96.4%** | 2138 | 42.9 | 0.54 |
| `cautious` | 28 | `order_based` | **82.1%** | 2158 | 43.8 | 0.71 |
| `balanced` | 46 | `zone_fixed` | **100.0%** | 2184 | 36.0 | 0.28 |
| `balanced` | 46 | `order_based` | **97.8%** | 2187 | 35.9 | 0.26 |
| `rush` | 60 | `zone_fixed` | **90.0%** | 2080 | 33.5 | 0.88 |
| `rush` | 60 | `order_based` | **78.3%** | 2092 | 33.2 | 1.05 |

#### Skill Win Rates (`zone_fixed`)
- **Balanced:** Second Wind `98.3%` (284/289), Surefoot `94.1%` (207/220), Edge of Fortune `91.8%` (213/232), Spellweave `82.1%` (110/134), Iron Resolve `79.1%` (34/43), **Hazard Shielding `78.3%` (18/23)**, Blood Pact `76.6%` (36/47).
- **Rush:** Second Wind `90.8%` (226/249), Surefoot `87.4%` (187/214), Edge of Fortune `77.8%` (179/230), Spellweave `68.5%` (74/108), Iron Resolve `66.2%` (43/65), **Hazard Shielding `63.2%` (12/19)**, Blood Pact `57.4%` (27/47).
- *(Caveat: `Twin Strike`, `Keen Eye`, and `Shadowstep` received 0 picks because the bot's static priority list ranked them strictly below other options in every 3-from-5 draw.)*

#### Key Insights from the Simulation
1. **`zone_fixed` outperformed `order_based` on Mid-first runs** (by `+2.2%` to `+14.3%`) because arriving in Mid Rim and immediately getting a **Support** subsystem (`Second Wind`, `Spellweave`, `Iron Resolve`, `Hazard Shielding`) saved more runs and Outposts than getting a Combat subsystem first.
2. **Overall difference is small (`0.2%–1.4%`)** because ~88–94% of runs visit Outer Rim's Monolith first anyway—so `zone_fixed` wins on readability and player routing agency (visually distinguish Outer = Combat Monolith vs. Mid = Support Monolith).
3. **Balance watch-item:** Moving `Second Wind` into Support lets most runs pair a top Combat skill (`Surefoot` / `Edge of Fortune`) *and* `Second Wind`, pushing overall win rates up (`~80–91%`). Easy to dial back later if desired (e.g., bump Harvester/Core threat or move `Second Wind` back to Combat).

---

## 4. Galaxy Map Architecture

- **Axial Hex Grid underneath, Borderless Jittered Star Chart on top:**
  - Generate the **46 Jumpgate-network stars** across **Outer Rim (15) → Mid Rim (16) → Galactic Core (15)** using axial hex coordinates `(q, r)` with 6 neighbor angles—giving organic non-90° star directions while keeping maps strictly planar (zero crossing normal lanes).
  - **Keep lanes sparse (~2.5–2.9 jumpgates/star):** The hex grid provides 60° angular variety, *not* dense 6-way connectivity, preserving bottlenecks and the value of *Cloaking Drive* and *Subspace Jammer*.
  - Apply small deterministic per-star jitter (`~±13%`) and hide hex tile borders against a deep-space nebula backdrop.
- **Unreachable Background Starfield:** Scatter abundant dim off-network stars (plus a few brighter unlinked systems) to reinforce the broken-hyperdrive Jumpgate lore and make the galaxy feel vast.
- **Void Gaps & Jumpgate Bridges:** Push Mid Rim and Core Rim away along their inter-band centroid vectors to open visible dark-space **Void Gaps** between bands, spanned by **2 spaced long-range Jumpgate Bridges** per border (zero direct Outer ↔ Core links).
- **Straight Normal Lanes + Subtle Wormhole Links:**
  - Initial 12-system comparison favored **straight jumpgate lines** between normal stars for crisp tactical readability on mobile screens.
  - **Wormhole entry-to-terminus links (`α↔α` violet, `β↔β` magenta — 2 separate pairs, 4 endpoints):**
    - **No Outer→Core 2-tap skip:** Mid Rim (16 stars) houses both the `α` exit and a separate, spaced-apart `β` entry (guaranteed non-adjacent; `hexDist >= 2`). Core `β` is never adjacent to the Schwarzschild Harvester.
    - **Lone-terminus fog-of-war:** Discovering one end of a wormhole reveals *only* its lone floating terminus star in uncharted space—zero outgoing jumpgates or neighboring `?` stars are revealed until you actually jump through.
    - **Touch-first reveal UX:** Keep directional stubs quiet at rest (zero crossing curves during normal play). Landing your ship on a gate auto-illuminates its full sweeping Rim Arc alongside the Room Strip's single `Warp →` button; warping pulses a travel spark along the arc (plus optional press-and-hold peek from afar).
    - **4 visual styles being prototyped on the full 46-star galaxy:**
      1. *Outer-Perimeter Sweep (`Rim Arc`)* — low-opacity dashed arc routed outside the galaxy centroid; brightens on hover/tap.
      2. *Compass Stubs + Focus Arc (`Stubs + Hover`)* — zero map-crossing lines at rest; short directional stubs near each gate, revealing the full arc only on hover/tap/standing.
      3. *Subspace Underlay* — wide soft ultra-low-opacity arc drawn *behind* normal stars and straight lanes.
      4. *Gentle Direct Arc* — bow directly between gates (baseline contrast).

---

## 5. Open Design Decisions

- [ ] **Cosmic Hazards brute-force rule:** Should losing to a Hazard always cost `1 Hull` and let you push through into the system, or only for certain hazard types?
- [ ] **Border crossing guarantee:** Guarantee `1 Xnyx Blockade + 1 Cosmic Hazard` across each Void Gap?
- [ ] **Monolith split:** Lock in `zone_fixed` (Outer = Combat, Mid = Support) with distinct visual silhouettes, and decide whether to retune `Second Wind` after moving it to Support.
- [x] **Wormhole topology & fog:** Use **2 separate pairs** (`α↔α` Outer↔Mid, `β↔β` Mid↔Core; 4 endpoints, no `γ`) with **lone-terminus fog** (no outgoing jumpgates shown until jumping through).
- [ ] **Wormhole link style:** Choose between *Rim Arc*, *Stubs + Hover/Standing*, *Subspace Underlay*, or *Direct Arc* after testing the updated 46-star preview.
- [ ] **Repository structure:** Separate fork/branch vs. theme mode vs. new project for the Xnyx build.
- [ ] **Naming pass:** Finalize exact names for Prototype Modules (Artifacts), Tier 1–3 Ship Modules (Weapons), and any extra Core Cosmic Hazard.
