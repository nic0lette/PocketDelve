# Event Horizon

A single-sector, no-timer sci-fi jumpgate roguelike built around a custom SVG star chart and transparent `2d6` combat odds.

Your living Voidhawk's warp failed on the **Outer Rim** of an uncharted galaxy, leaving your jump organ damaged beyond repair. Cross **Outer Rim → Mid Rim → Galactic Core** through the **First Ones' Jumpgate Network**, interface with dormant Monoliths and Ruins, and slip past the Xnyx **Schwarzschild Harvester** into the Core Black Hole to get home.

## Features

- **46-Star, 3-Band Hex Galaxy:** Deterministically seeded star charts with two separate wormhole pairs (`α↔α` Outer↔Mid, `β↔β` Mid↔Core) and lone-terminus fog-of-war.
- **Unified `2d6 + Ship Power` Encounters:** Transparent win/tie/loss odds and 5-tier live threat rings (Blue `85%+`, Green `65–84%`, Yellow `45–64%`, Orange `20–44%`, Red `<20%`).
- **Xnyx Fleet vs. Cosmic Hazards:**
  - **Xnyx Ships** (*Drone, Corvette, Pathkeeper, Frigate, Cruiser, Destroyer*) use sharp inverted-triangle silhouettes with 90° flank blades that scale up by power and block passage until beaten. Patrols drop **Ship Power Modules**, while **Xnyx Pathkeepers** drop **Encrypted Charts** used to discover **First One Ruins**.
  - **Cosmic Hazards** (*Ion Storms, Radiation Belts, Core Gravity Shear*) sit inside dashed rings and can be brute-forced on defeat (taking Hull damage unless shielded) while still recovering **Consumables**.
  - **Bottom Drop Badges** on every threat node show the drop category directly on the star chart without spoiling specific items.
- **Landmarks:**
  - **First Ones' Monoliths** (2/run) — revive 1 of 3 dormant ship subsystems (Combat in Outer Rim, Support in Mid Rim).
  - **First One Ruins** (3/run) — discovered using an **Encrypted Chart** for unique Prototype Modules or gear/salvage bundles.
  - **Sympathizer Outposts** (2/run) — one-use full Hull repair and Deflector Shield recharge before going dark (`...zzzkshhh...`).
  - **Schwarzschild Harvester** — faceted d20 imperial megastructure guarding the Core Black Hole.
- **Offline-First PWA:** Automatic local run persistence (`localStorage`) and generated service worker caching for offline play.

## Development

```bash
npm install
npm run dev      # Start Vite dev server
npm test         # Run Vitest unit & generator invariant tests
npm run build    # Type-check (tsc -b) and build production bundle to ./dist
npm run sim      # Run headless balance simulator
```

To inspect ship silhouettes, the d20 Harvester, and 1:1 map scaling side by side, open the dev server at `/?ships` (or `#ships`), or click **Ship prototypes** on the title screen.

## Tech Stack

- React 18 & TypeScript
- Vite 6 (with custom offline-first service worker plugin)
- Vitest
- Custom SVG star chart and vector ship art

## License

This project is licensed under the **GNU General Public License v3.0**. See [LICENSE](./LICENSE) for the full license text.
