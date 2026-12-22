# Pocket Delve — Design Document

A chill, 10–15 minute, mobile-first touch single-floor tile roguelike inspired by **Karak** and **Bag of Dungeon**.

## Core Pillars
- **No timers, no doom clock:** Relaxed tabletop pacing. Tension comes purely from push-your-luck choices (when to drink a one-use fountain, whether to risk a fight for a weapon jump, and when to challenge the Boss).
- **GM-laid single floor (32 tiles):** Generated at run start with intentional loops and side paths so tough rooms can usually be routed around. Unexplored tiles adjacent to revealed doorways appear as face-down tile backs.
- **Doorway scouting:** Stepping onto a tile reveals directly connected neighbors through open doorways (2 tiles deep with *Scout's Lantern*), letting you see monsters, loot, fountains, chests, and portals before stepping in.
- **Minimalist threat colors & hidden drops:** No exact win percentages or progress bars—monsters display their Strength and a **5-color threat indicator** (Blue `85%+`, Green `65–84%`, Yellow `45–64%`, Orange `20–44%`, Red `<20%`) that updates live in combat when toggling scrolls or powers. Exact monster drops stay hidden until defeated.
- **Non-blocking room flow:** Entering a room with a fountain, locked chest, or dropped loot never pops a modal—actions appear in a slim bottom **Room Strip** above your loadout so you can keep moving freely.
- **Classic permadeath:** Defeated monsters drop loot. Monsters aren't weakened between fights—you either defeat them outright or take damage. Reaching 0 HP ends the run immediately—start fresh on a new map.

## Rules Summary
- **Hero Sheet:** 5 Max HP, 2 stacked Weapon slots, 3 Scroll slots (4 for Arcanist), Key counter, passive Trinkets.
- **Combat:** Roll `2d6 + stacked Weapons + Combat Scrolls/Powers` vs. Monster Strength.
  - **Win (`>`):** Monster dies and flips into its telegraphed loot. If slots are full, choose Swap, Salvage (`+25 ◆`), or Leave on Floor.
  - **Tie (`==`):** Standoff—0 damage, stay on your approach tile.
  - **Lose (`<`):** Take `1 HP` damage (`2 HP` from the Boss), stay on your approach tile. Monster stays at full strength.
- **One-Use Healing Fountains (3/floor):** Restore to full HP once, then run dry forever. Also recharges *Iron Buckler*.
- **Portals (3/floor):** Visiting lights a portal and links it to all other lit portals for 1-tap warping.
- **Locked Chests (3/floor):** Open with 1 Key (dropped by Jailers, 4/floor) to choose between a unique **Passive Trinket** or a **High-Tier Gear + Treasure** bundle.
- **Victory & Score:** Slay the **Vault Wyrm (Str 14)** to win. Score = `Boss (+500)` + `Treasure` + `Chests (+50 each)` + `Unused Fountains (+75 each)` + `Remaining HP (+25 each)`.

## Heroes
1. **Sir Rowan (Knight)** — *Second Wind:* Once per fight, reroll both dice after a tie or loss.
2. **Vex (Rogue)** — *Shadowstep:* Walk straight through living monster tiles to reach safe tiles beyond.
3. **Maren (Blood Mage)** — *Blood Pact:* In combat (when HP > 1), spend 1 HP for +3 Attack.
4. **Lyra (Arcanist)** — *Spellweave:* 4 Scroll slots; starts with *Firebolt* (+2) and *Blink*.

## Content
- **Monsters:** Giant Rat (5), Cave Spider (6), Skeleton (7), Jailer (8, Key), Orc Raider (9), Mummy (9), Stone Golem (11), Shadow Knight (11), Vault Wyrm (14, Boss, 2 dmg).
- **Scrolls:** Firebolt (+2), Frost Lance (+3), Lucky Charm (reroll on tie/loss; only consumed if used), Mend (+2 HP), Blink (teleport to any revealed safe tile).
- **Trinkets:** Loaded Die, Twin Strike, Vampire Fang, Iron Buckler, Scout's Lantern, Dragonbane Seal, Scroll Satchel, Golden Compass.
