# Event Horizon — Alternate Dice & Variance Ideas

> **Status:** Parked for future exploration after the core `2d6` tension, economy, and Schwarzschild Harvester rework.  
> **Core Rule:** Never allow free per-roll dice switching (mathematically solved — `2d6` is never optimal; favored fights always pick lowest variance, underdog fights always pick highest variance). Alternate dice only create genuine strategy when **committed** as a run-long variant, permanent mid-run upgrade, or scarce one-shot consumable.

---

## Why We're Parking This Until After Core `2d6` Improvements

A 500-seed headless simulation against the current galaxy balance revealed two key insights:
1. In the current balance, `~85%` of deaths happen at the single `Str 16` Harvester cliff while non-boss enemies rarely kill anyone (`1–2` Mid Rim deaths in 500 Balanced runs). That makes high-variance dice (`d12`) almost pure upside right now (`94.8%` Balanced win rate vs. `93.0%` baseline) because Outposts and Nanite Patches absorb patrol chip damage while `d12` nearly doubles raw Harvester odds (`24% → 42%`).
2. Tightening Mid/Core threats and reworking the Harvester (e.g., 3-Stage Gauntlet + `Target Lock` stalemates) first will make Steady vs. Volatile tradeoffs genuinely dramatic — and avoid changing two major balance axes simultaneously.

---

## Option A: Run-Long Voidhawk Hull Variants (Pre-Run Commitment)

Locking your dice profile **before launch** on the title screen (keeping classic `2d6` blank-slate Voidhawk as default) turns variance into a run-wide macro strategy while keeping the star chart's 5-color threat rings 100% unambiguous.

| Morph | Dice | Range | Mean | SD | `Need 4` | `Need 6` | `Need 10` *(Boss @ +6)* | Identity & Balancing Offset |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Standard** | `2d6` | `2–12` | `7.00` | `2.42` | 83.3% | 58.3% | 8.3% | Classic default bell curve. |
| **Precision** | `3d4` | `3–12` | `7.50` | `1.94` | **93.8%** | **68.8%** | 6.2% | Cruises safely through patrols, struggles to luck-roll upsets on Core/Harvester. Offset `+0.5` mean with e.g. `4 Max Hull` or `2` consumable slots. |
| **Wildcard** | `1d12` | `1–12` | `6.50` | `3.45` | 66.7% | 50.0% | **16.7%** | No Drone is ever 100% safe, *but* `2×–3×` upset odds on Cruisers & Harvester. Offset `-0.5` mean with e.g. `6 Max Hull` or *"Rolling `12` repairs `+1 Hull`"*. |

**Subsystem compatibility notes:**
- Generalize `Targeting Matrix` from *"each `6` adds `+1`"* → **"each die rolling its max face adds `+1`"**.
- For 1-die `1d12`, either exclude `Twin-Linked Fire` from its Combat Monolith pool or give it a clean 1-die equivalent (e.g., rolling `10+` triggers a bonus).

---

## Option B: Permanent Mid-Run "Core Mutations" (Monolith or First Ones' Ruins)

Keep `+1/+2/+3` Modules and `2d6` as the clean starting foundation, and offer **permanent dice-reshaping upgrades** inside First Ones' Monoliths or First Ones' Ruins (100% opt-in, zero per-roll click tax, zero swap-cheese exploits):

| Mutation | Replaces `2d6` With | Range | Mean | `Need 4` | `Need 6` | `Need 10` | `Need 12` | Feel & Build Identity |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Harmonic Lattice** | `3d4` | `3–12` | `7.50` | **93.8%** | **68.8%** | 6.2% | 0.0% | Ultra-consistent map sweeper; saves Hull & Outposts, requires surges for the Harvester. |
| **Singularity Core** | `1d12 + 1` *(or `1d14`)* | `2–13` / `1–14` | `7.50` | 75.0% / 71.4% | 58.3% / 57.1% | **25.0% / 28.6%** | **8.3% / 14.3%** | Same `7.50` mean as `3d4`, opposite personality: risky patrols, **3×–4×** boss upset odds for lean rush runs. |
| **Apex Gland** | `1d6 + 1d8` | `2–14` | `8.00` | 87.5% | 68.8% | 20.8% | 6.2% | Mutates 1 of your 2 dice into a glowing `d8`; preserves all 2-die synergies and raises ceiling to `14`. |
| **Cascading Core** | `2d6` *(exploding `6`s)* | `2–24` | `8.17` | 83.3% | 58.3% | **25.0%** | **16.7%** | Pure `2d6` feel on normal rolls, while any `6` pops an extra bonus die for electric clutch upsets. |

---

## Option C: "2 Module Bays = Your 2 Dice" (*Slice & Dice* in Space)

Replace vertical `+1/+2/+3` Ship Power modules with **living Voidhawk die-modules** slotted directly into your 2 bays (bare ship starts at `d6 + d6`, mean `7.0`). Every tier offers a **Steady** bay vs. a **Volatile** bay with the **exact same average**:

- **Tier 1 (`mean 4.5`):** Steady `Ion Thruster` (`d4 + 2`, range `3–6`) vs. Volatile `Pulse Turret` (`d8`, range `1–8`)
- **Tier 2 (`mean 5.5`):** Steady `Plasma Coil` (`d4 + 3` or `d6 + 2`) vs. Volatile `Phase Cannon` (`d10`, range `1–10`)
- **Tier 3 (`mean 6.5`):** Steady `Aegis Array` (`d4 + 4` or `d6 + 3`) vs. Volatile `Nova Lance` (`d12`, range `1–12`)

*(Bonus thematic fit: in `content.ts`, Xnyx Cruisers already drop `Nova Lance` and Destroyers already drop `Aegis Array`, so players in Galactic Core can intentionally hunt Cruisers for a `d12` or Destroyers for a Steady bay.)*

### Tier-3 Equal-Mean Comparison (`Mean = 13.0` for all 4 loadouts)

| Tier-3 Loadout | Range | SD | vs Frigate (`10`) | vs Cruiser (`12`) | vs Harvester (`16`) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Baseline `2d6 + 6` | `8–18` | `2.42` | 83.3% | 58.3% | 8.3% |
| **2× Steady (`2d4 + 8`)** | `10–16` | `1.58` | **93.8%** | **62.5%** | **0.0%** *(needs buffs!)* |
| **Hybrid (`d4+4` + `d12`)** | `6–20` | `3.63` | 70.8% | 54.2% | **20.8%** |
| **2× Volatile (`2d12`)** | `2–24` | `4.88` | 68.8% | 54.2% | **25.0%** |

### 500-Seed Head-to-Head Simulation Findings (Stride-7 Unique Seeds, Salvage-on-Swap)

| Variant × Loadout | Cautious Win% *(E/M/El/B)* | Balanced Win% *(E/M/El/B)* | Rush Win% *(E/M/El/B)* | Rush Stars (W) | Bal Boss Pre→Post | `0%` Boss Traps (Bal) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Baseline (`2d6 + PWR`)** | `89.4%` *(0/1/6/46)* | `93.0%` *(0/1/3/31)* | `84.4%` *(0/5/27/46)* | `32.5` | `24% → 66%` | `0` |
| **`d4+2/3/4` — Steady** | `70.4%` *(1/4/9/134)* | `81.2%` *(1/2/4/87)* | `80.6%` *(0/9/16/72)* | `30.1` | `26% → 65%` | **58 (11.6%)** |
| **`d4+2/3/4` — Hybrid** | `90.0%` *(1/4/15/30)* | `94.8%` *(1/2/9/14)* | `84.8%` *(0/14/30/32)* | `29.5` | `40% → 66%` | `0` |
| **`d4+2/3/4` — Volatile** | `91.0%` *(1/5/12/27)* | `94.8%` *(1/2/8/15)* | `83.4%` *(0/17/36/30)* | **`29.1`** | `41% → 65%` | `0` |
| **`d6+2/3` Alt — Steady** | `85.4%` *(1/4/10/58)* | `92.2%` *(1/2/5/31)* | `83.4%` *(0/10/26/47)* | `30.7` | `34% → 65%` | **`0`** |
| **`d6+2/3` Alt — Hybrid** | `91.2%` *(1/4/15/24)* | `94.6%` *(1/3/7/16)* | `81.0%` *(0/15/37/43)* | `29.3` | `41% → 66%` | `0` |
| **`d6+2/3` Alt — Volatile** | `91.4%` *(1/4/13/25)* | `94.8%` *(1/2/8/15)* | `83.0%` *(0/18/36/31)* | `29.2` | `42% → 65%` | `0` |

### Key Lessons to Remember When Revisiting Option C
1. **Prevent the "Orbit Locker" cheese:** Swapping out a dice-module must immediately salvage/absorb the replaced module (so players can't sweep the map with Steady dice and teleport back to swap into stashed `d12`s right before the Harvester).
2. **Watch the `2× (d4+4)` ceiling (`16`):** Without `Target Lock` stalemates, a multi-stage Harvester, or `d6+3` (`4–9`) as Tier-3 Steady, `11.6%–17.6%` of Steady runs hard-lock at `0%` odds on Roll #2+ at the Harvester.
3. **Under real pressure (`Rush`), the archetypes truly diverge:** Steady (`83.4%`) breezes through Mid/Core (`10` Mid / `26` Elite deaths) and sweats the Boss (`47`), while Volatile (`83.0%`) takes almost double the Mid/Core losses (`18` Mid / `36` Elite), saves `3.3–3.4` stars per win (`29.1` vs `32.5`), and halves Boss deaths (`31`).
4. **Awesome emergent skill synergies:** `2× Steady (d4+4)` makes `Twin-Linked Fire` proc `25%` of the time (`vs Str 10` hits `100%`!) and makes `Stabilized Thrusters` add **`+19.5pp`** vs `Str 12` (`62.5% → 82.0%`).
5. **Tighter non-boss balance unlocks it:** Once Mid/Core enemies can actually kill greedy Volatile builds (or Steady T3 gains a defensive perk like reducing `2-dmg` hits to `1`), Steady, Hybrid, and Volatile should all sit on a genuinely balanced triangle.

---

## Option D: Single "Quantum Die" Consumable (`1d14`)

The lightest-touch way to add swingy dice excitement while keeping `2d6` pure everywhere else:
- Rare consumable (from Core Gravity Shears or First Ones' Ruins): **Quantum Die — replace `2d6` with a single `1d14` for this roll** (`range 1–14`, `mean 7.5`, `SD 4.03`).
- Pointless when favored, **electric** as a desperate Hail Mary against a `Str 12` Cruiser or the Harvester (`28.6%` at `Need 10`, `14.3%` at `Need 12`!). Zero UI complexity, zero threat-ring ambiguity.

---

## Option E: Die-Face Sculpting (Voidhawk Symbiosis)

Instead of changing polyhedral shapes, allow a First Ones' Ruin or Monolith to **permanently mutate one face on your Voidhawk's `2d6`**:
- **Consistent Sculpt:** Replace both `1`s with `4`s (`[2,3,4,4,5,6]`, floor jumps `2 → 4`, ultra-reliable).
- **Chaotic Sculpt:** Replace both `2`s with `8`s (`[1,3,4,5,6,8]`, wild `16` ceiling while still looking and feeling like `2d6`!).
- Preserves `2d6` mental math and all existing subsystems with zero friction, though slightly less visually iconic than rolling a glowing `d12` or `3d4`.
