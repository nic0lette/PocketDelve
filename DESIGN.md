# Pocket Delve — Design Document

A chill, 10–15 minute, mobile-first touch single-floor tile roguelike inspired by **Karak**, **Bag of Dungeon**, and classic **Rogue**.

## Core Pillars
- **Blank-slate adventurer:** No fixed hero picker. You start humble and shape your run from what you find inside the dungeon.
- **No timers, no doom clock:** Relaxed tabletop pacing. Tension comes from push-your-luck choices (saving one-use fountains, risking fights for gear, and rushing vs. exploring).
- **GM-laid single floor (46 tiles, 3 regions):** Generated in varied shapes (*L-Bend, S-Curve, Ridge, Horseshoe*) across **Green Valley (15) → Gray Mountains (16) → Black Lava Cave (15)** with **2 spaced passes** between each region. Unexplored tiles adjacent to revealed doorways appear as face-down backs.
- **Minimalist threat colors & hidden drops:** No exact win percentages or progress bars—monsters display their Strength and a **5-color threat indicator** (Blue `85%+`, Green `65–84%`, Yellow `45–64%`, Orange `20–44%`, Red `<20%`) that updates live in combat when toggling scrolls or powers. Exact monster drops stay hidden until defeated.
- **Non-blocking room flow:** Entering a room with a Book of Knowledge, fountain, locked chest, or dropped loot never pops a modal—actions appear in a slim bottom **Room Strip** above your loadout so you can keep moving freely.
- **Classic permadeath:** Defeated monsters drop loot. Monsters aren't weakened between fights—you either defeat them outright or take damage. Reaching 0 HP ends the run immediately on a new map.

## Rules Summary
- **Starting Sheet:** `5 HP`, `2` stacked Weapon slots, `3` Scroll slots, Key counter, Skills & Artifacts.
- **Books of Knowledge (2/floor):**
  - 1 placed close in the **Inner Ring** (distance 1–2), 1 in the **Mid Ring** (distance 3–4).
  - Each offers **1 of 3 unique skills** (6 distinct skills per run from a 10-skill pool) that define your build mid-run.
- **Combat:** Roll `2d6 + stacked Weapons + Combat Scrolls/Skills` vs. Monster Strength.
  - **Victory (`>`):** Defeat monster outright and reveal its loot.
  - **Stalemate (`==`):** 0 damage, stay on your approach tile.
  - **Defeat (`<`):** Lose `1 HP` (`2 HP` from Boss); 0 HP ends the run.
- **One-Use Healing Fountains (2/floor):** 1 in the Valley, 1 in the Mountains (0 in Lava—warp back via Portal!). Restore to full HP once, then run dry forever. Also recharges *Iron Buckler*.
- **Portals (3/floor):** 1 per region (`α` Valley, `β` Mountains, `γ` Lava), linked progressively (`α ↔ β ↔ γ`). Discovering one side lets you warp straight through via the Room Strip; once revealed, 1-tap board movement chains across lit portals.
- **Locked Chests (3/floor):** 1 per region. Open with 1 Key (dropped by Jailers, 4/floor) to choose between a unique **Dungeon Artifact** or a **Gear + Treasure** bundle.
- **Efficiency Bonus & Score:** Slay the **Vault Wyrm (Str 16)** to win. Score = `Boss (+500)` + `Unvisited Rooms (+35 each)` + `Treasure` + `Chests (+50 each)` + `Unused Fountains (+75 each)` + `Remaining HP (+25 each)`.

## Content
- **Skills (10):** Second Wind, Shadowstep, Blood Pact, Spellweave, Edge of Fortune, Twin Strike, Surefoot, Keen Eye, Relentless, Iron Resolve.
- **Dungeon Artifacts (6):** Vampire Fang, Iron Buckler, Scout's Lantern, Dragonbane Seal, Golden Compass, Merchant Charm.
- **Monsters:** Giant Rat (5), Cave Spider (6), Skeleton (8), Jailer (9, Key), Orc Raider (10), Mummy (10), Stone Golem (12, 2 dmg), Shadow Knight (12, 2 dmg), Vault Wyrm (16, Boss, 2 dmg).
- **Scrolls:** Firebolt (+2), Frost Lance (+3), Lucky Charm (reroll on non-win; only consumed if used), Mend (+2 HP), Banish (vanish any revealed non-boss monster, no loot).

## Balance Simulator
Run `npm run sim` to execute 900 deterministic simulated runs (300 seeds × Cautious / Balanced / Rush bots) and inspect win rates, rooms visited, scores, Book 1 discovery rate, and skill performance.
