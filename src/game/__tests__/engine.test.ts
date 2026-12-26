import { describe, expect, it } from 'vitest';
import {
  BOSS_SCORE_BONUS,
  CHEST_SCORE_BONUS,
  COMBAT_SKILL_IDS,
  COMBAT_TRINKET_IDS,
  REMAINING_HP_BONUS,
  SUPPORT_SKILL_IDS,
  UNVISITED_ROOM_BONUS,
  UNUSED_FOUNTAIN_BONUS,
  createMonster,
  describeLootCategory,
  getEffectiveMonsterStrength,
  getShipDiceSpecs,
  makeScroll,
} from '../content';
import {
  advanceGauntletStage,
  calculateScore,
  clearActiveRun,
  closeCombat,
  countSeveredTethers,
  createInitialState,
  drinkFountain,
  equipOrSwapLoot,
  executeBanish,
  getLiveEfficiencyBonus,
  hailUsedOutpost,
  loadActiveRun,
  moveToSafeTile,
  openBookModal,
  chooseBookSkill,
  openCombat,
  pickUpFloorLoot,
  rerollCombat,
  retryGauntletStage,
  rollCombat,
  saveActiveRun,
  startBanishMode,
  toggleCombatScroll,
  warpThroughPortal,
} from '../engine';
import { generateDungeon } from '../generator';
import {
  computeRevealedTiles,
  getBanishableMonsterKeys,
  getMysteryDoorNeighborKeys,
  getReachableMap,
  getWormholeTarget,
} from '../movement';
import { calculateCombatOdds, getThreatTier } from '../odds';
import { mulberry32 } from '../rng';
import {
  DIR_OFFSET,
  DIRECTIONS,
  OPPOSITE_DIR,
  hexDist,
  toTileKey,
  type GameState,
  type MonsterKind,
  type TileKey,
} from '../types';

function fixedRng(...values: number[]) {
  let idx = 0;
  return () => values[idx++ % values.length];
}

const dieVal = (face: number) => (face - 1) / 6 + 0.01;

describe('generateDungeon hex galaxy invariants', () => {
  it('produces valid 46-star 3-band hex galaxies with 2-pair wormholes across 50 seeds', () => {
    for (let s = 1000; s < 1050; s++) {
      const { tiles, bossKey, macroName } = generateDungeon(s);
      expect(macroName).toBeTruthy();
      const keys = Object.keys(tiles) as TileKey[];
      expect(keys.length).toBe(46);

      let outerCount = 0;
      let midCount = 0;
      let coreCount = 0;
      let omDoors = 0;
      let mcDoors = 0;
      let ocDoors = 0;
      let bossCount = 0;
      let outpostCount = 0;
      let portalCount = 0;
      let vaultCount = 0;
      let monoCount = 0;
      let wardenCount = 0;
      const outpostZones = new Set<string>();
      const vaultZones = new Set<string>();
      const vaultTrinkets = new Set<string>();
      const alphaKeys: TileKey[] = [];
      const betaKeys: TileKey[] = [];
      let combatMono = false;
      let supportMono = false;

      for (const k of keys) {
        const t = tiles[k];
        if (t.zone === 'outer') outerCount += 1;
        else if (t.zone === 'mid') midCount += 1;
        else coreCount += 1;

        if (t.monster?.isBoss) bossCount += 1;
        if (t.fountain?.active) {
          outpostCount += 1;
          outpostZones.add(t.zone);
        }
        if (t.portal) {
          portalCount += 1;
          if (t.portal.label === 'α') alphaKeys.push(k);
          if (t.portal.label === 'β') betaKeys.push(k);
          expect(tiles[t.portal.targetKey]?.portal?.targetKey).toBe(k);
        }
        if (t.chest) {
          vaultCount += 1;
          vaultZones.add(t.zone);
          vaultTrinkets.add(t.chest.trinketId);
        }
        if (t.book) {
          monoCount += 1;
          expect(t.book.options.length).toBe(3);
          if (t.zone === 'outer') {
            combatMono = true;
            expect(t.book.category).toBe('combat');
            for (const sk of t.book.options) expect(COMBAT_SKILL_IDS).toContain(sk);
          } else {
            supportMono = true;
            expect(t.book.category).toBe('support');
            for (const sk of t.book.options) expect(SUPPORT_SKILL_IDS).toContain(sk);
          }
        }
        if (t.monster?.kind === 'jailer') wardenCount += 1;

        for (const dir of DIRECTIONS) {
          const nk = toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y);
          const nb = tiles[nk];
          if (t.doors[dir]) {
            expect(nb).toBeDefined();
            expect(nb.doors[OPPOSITE_DIR[dir]]).toBe(true);
            if (t.zone !== nb.zone) {
              if (t.zone === 'outer' && nb.zone === 'mid') omDoors += 1;
              else if (t.zone === 'mid' && nb.zone === 'core') mcDoors += 1;
              else if (
                (t.zone === 'outer' && nb.zone === 'core') ||
                (t.zone === 'core' && nb.zone === 'outer')
              ) {
                ocDoors += 1;
              }
            }
          } else if (nb) {
            expect(nb.doors[OPPOSITE_DIR[dir]]).toBe(false);
          }
        }
      }

      expect(outerCount).toBe(15);
      expect(midCount).toBe(16);
      expect(coreCount).toBe(15);
      expect(omDoors).toBe(2);
      expect(mcDoors).toBe(2);
      expect(ocDoors).toBe(0);
      expect(bossCount).toBe(1);
      expect(tiles[bossKey].zone).toBe('core');
      expect(outpostCount).toBe(2);
      expect(outpostZones.has('outer') && outpostZones.has('mid')).toBe(true);
      expect(vaultCount).toBe(3);
      expect(vaultZones.size).toBe(3);
      expect(vaultTrinkets.size).toBe(3);
      expect(monoCount).toBe(2);
      expect(combatMono && supportMono).toBe(true);
      expect(wardenCount).toBeGreaterThanOrEqual(vaultCount);
      expect(portalCount).toBe(4);
      expect(alphaKeys.length).toBe(2);
      expect(betaKeys.length).toBe(2);

      // Mid α and Mid β must be non-adjacent (no instant Outer->Core 2-tap skip)
      const alphaMid = alphaKeys.find((k) => tiles[k].zone === 'mid')!;
      const betaMid = betaKeys.find((k) => tiles[k].zone === 'mid')!;
      const betaCore = betaKeys.find((k) => tiles[k].zone === 'core')!;
      expect(hexDist(tiles[alphaMid], tiles[betaMid])).toBeGreaterThanOrEqual(2);
      expect(hexDist(tiles[betaCore], tiles[bossKey])).toBeGreaterThanOrEqual(2);

      // Separated boss node must maintain >= 85px Euclidean clearance from every other star
      const bossTile = tiles[bossKey];
      for (const k of keys) {
        if (k === bossKey) continue;
        const d = Math.hypot(tiles[k].px - bossTile.px, tiles[k].py - bossTile.py);
        expect(d).toBeGreaterThanOrEqual(85);
      }
    }
  });
});

describe('2-pair wormholes and lone-terminus fog', () => {
  it('reveals only the lone terminus beacon when discovering one side of α', () => {
    let state = createInitialState(10421);
    const alphaOuterKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].portal?.label === 'α' && state.tiles[k].zone === 'outer'
    )!;
    const alphaMidKey = state.tiles[alphaOuterKey].portal!.targetKey;

    // Simulate revealing alphaOuter from an adjacent outer star
    const adjKey = computeRevealedTiles(state.tiles, alphaOuterKey, 1).find(
      (k) => k !== alphaOuterKey && state.tiles[k].zone === 'outer'
    )!;
    state.tiles[adjKey].revealed = true;
    state.tiles[adjKey].visited = true;
    state.tiles[adjKey].monster = undefined;
    state.tiles[alphaOuterKey].revealed = true;
    state.tiles[alphaMidKey].revealed = false;
    state.tiles[alphaMidKey].loneTerminus = false;
    state.heroKey = adjKey;

    // Step onto alphaOuter (triggers revealAround + loneTerminus on alphaMid)
    state = moveToSafeTile(state, alphaOuterKey);
    expect(state.tiles[alphaMidKey].revealed).toBe(true);
    expect(state.tiles[alphaMidKey].loneTerminus).toBe(true);

    // Lone terminus must NOT produce mystery '?' neighbors before jumping through
    const mystery = getMysteryDoorNeighborKeys(state.tiles);
    for (const dir of DIRECTIONS) {
      if (!state.tiles[alphaMidKey].doors[dir]) continue;
      const nk = toTileKey(
        state.tiles[alphaMidKey].x + DIR_OFFSET[dir].x,
        state.tiles[alphaMidKey].y + DIR_OFFSET[dir].y
      );
      if (!state.tiles[nk]?.visited) {
        expect(mystery).not.toContain(nk);
      }
    }

    // Warping through clears loneTerminus and reveals its neighbors
    const target = getWormholeTarget(state.tiles, alphaOuterKey);
    expect(target?.key).toBe(alphaMidKey);
    state = warpThroughPortal(state, alphaMidKey);
    expect(state.heroKey).toBe(alphaMidKey);
    expect(state.tiles[alphaMidKey].loneTerminus).toBe(false);
    expect(state.tiles[alphaMidKey].portal?.activated).toBe(true);

    // Now both ends are activated so 1-tap pathfinding works between α endpoints
    const reachable = getReachableMap(state);
    expect(reachable.safePaths[alphaOuterKey]).toBeDefined();
  });
});

describe('Cosmic Hazards brute-force & Hazard Shielding', () => {
  it('pushes through a Cosmic Hazard on Loss (−1 Hull) and still recovers the drop', () => {
    let state = createInitialState(10001);
    const hazardKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].monster?.isHazard && state.tiles[k].zone === 'outer'
    )!;
    const approachKey = computeRevealedTiles(state.tiles, hazardKey, 1).find(
      (k) => k !== hazardKey
    )!;
    state.tiles[approachKey].revealed = true;
    state.tiles[approachKey].visited = true;
    state.tiles[approachKey].monster = undefined;
    state.tiles[hazardKey].revealed = true;
    state.heroKey = approachKey;
    state.weapons = [];

    const startHp = state.hp;
    state = openCombat(state, hazardKey);
    // Roll 1 + 1 = 2 < Ion Storm (6)
    state = rollCombat(state, fixedRng(dieVal(1), dieVal(1)));
    expect(state.combat?.phase).toBe('resolved');
    expect(state.combat?.outcome).toBe('lose');
    expect(state.combat?.pushedThrough).toBe(true);
    expect(state.hp).toBe(startHp - 1);
    expect(state.heroKey).toBe(hazardKey);
    expect(state.tiles[hazardKey].monster?.alive).toBe(false);

    // Closing MUST grant the consumable drop from a pushed-through hazard
    const prevScrolls = state.scrolls.length;
    state = closeCombat(state);
    expect(state.scrolls.length + state.tiles[hazardKey].floorLoot.length).toBe(prevScrolls + 1);
  });

  it('blocks hazard damage completely with Hazard Shielding without consuming Deflector Shield and recovers the drop', () => {
    let state = createInitialState(10001);
    const hazardKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].monster?.isHazard && state.tiles[k].zone === 'outer'
    )!;
    const approachKey = computeRevealedTiles(state.tiles, hazardKey, 1).find(
      (k) => k !== hazardKey
    )!;
    state.tiles[approachKey].revealed = true;
    state.tiles[approachKey].visited = true;
    state.tiles[approachKey].monster = undefined;
    state.tiles[hazardKey].revealed = true;
    state.heroKey = approachKey;
    state.skills = ['hazard_shielding'];
    state.trinkets = ['iron_buckler'];
    state.bucklerReady = true;

    const startHp = state.hp;
    const prevScrolls = state.scrolls.length;
    state = openCombat(state, hazardKey);
    state = rollCombat(state, fixedRng(dieVal(1), dieVal(1)));
    expect(state.combat?.outcome).toBe('blocked');
    expect(state.combat?.pushedThrough).toBe(true);
    expect(state.hp).toBe(startHp);
    expect(state.bucklerReady).toBe(true);
    expect(state.heroKey).toBe(hazardKey);

    state = closeCombat(state);
    expect(state.scrolls.length + state.tiles[hazardKey].floorLoot.length).toBe(prevScrolls + 1);
  });

  it('spawns Gravity Shear in Galactic Core only (Str 12, 2 Hull, graviton/charm drop) and consumes Graviton Surge (+4)', () => {
    const state = createInitialState(10001);
    const allTiles = Object.values(state.tiles);
    const coreHazards = allTiles.filter((t) => t.monster?.kind === 'gravity_shear');
    expect(coreHazards.length).toBeGreaterThan(0);
    for (const h of coreHazards) {
      expect(h.zone).toBe('core');
      expect(h.monster!.strength).toBe(12);
      expect(h.monster!.damage).toBe(2);
      expect(h.monster!.isHazard).toBe(true);
      expect(h.monster!.loot.type).toBe('scroll');
      if (h.monster!.loot.type === 'scroll') {
        expect(['graviton', 'charm']).toContain(h.monster!.loot.scroll.kind);
      }
    }

    // Losing to Gravity Shear deals 2 Hull, pushes through if surviving, and grants drop
    const gsTile = coreHazards[0];
    const adjKey = computeRevealedTiles(state.tiles, gsTile.key, 1).find(
      (k) => k !== gsTile.key
    )!;
    let sim: GameState = { ...state, heroKey: adjKey, hp: 5, weapons: [], scrolls: [] };
    sim.tiles[adjKey].revealed = true;
    sim.tiles[adjKey].visited = true;
    sim.tiles[adjKey].monster = undefined;
    sim.tiles[gsTile.key].revealed = true;

    sim = openCombat(sim, gsTile.key);
    sim = rollCombat(sim, fixedRng(dieVal(1), dieVal(1)));
    expect(sim.combat?.outcome).toBe('lose');
    expect(sim.combat?.pushedThrough).toBe(true);
    expect(sim.hp).toBe(3);
    sim = closeCombat(sim);
    expect(sim.scrolls.length).toBe(1);

    // Selecting Graviton Surge (+4) applies +4 bonus and is consumed on roll (use non-Destroyer so ECM doesn't block)
    let sim2 = createInitialState(10002);
    const targetKey = (Object.keys(sim2.tiles) as TileKey[]).find(
      (k) =>
        sim2.tiles[k].monster &&
        !sim2.tiles[k].monster!.isBoss &&
        sim2.tiles[k].monster!.kind !== 'shadow_knight'
    )!;
    const adj2 = computeRevealedTiles(sim2.tiles, targetKey, 1).find((k) => k !== targetKey)!;
    sim2.tiles[adj2].revealed = true;
    sim2.tiles[adj2].visited = true;
    sim2.tiles[adj2].monster = undefined;
    sim2.tiles[targetKey].revealed = true;
    sim2 = {
      ...sim2,
      heroKey: adj2,
      weapons: [],
      scrolls: [makeScroll('graviton', 'grav_1')],
    };
    sim2 = openCombat(sim2, targetKey);
    sim2 = {
      ...sim2,
      combat: { ...sim2.combat!, selectedScrollIds: ['grav_1'] },
    };
    sim2 = rollCombat(sim2, fixedRng(dieVal(2), dieVal(3)));
    expect(sim2.combat?.appliedBonus).toBe(4);
    expect(sim2.scrolls.find((s) => s.id === 'grav_1')).toBeUndefined();
  });
});

describe('Subspace Jammer, silent Outpost, Monoliths & Score', () => {
  it('jams non-boss threats (no salvage) and resists Schwarzschild Harvester', () => {
    let state = createInitialState(10002);
    const enemyKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].monster && !state.tiles[k].monster!.isBoss
    )!;
    state.tiles[enemyKey].revealed = true;
    state.tiles[state.bossKey].revealed = true;
    state.scrolls = [makeScroll('banish', 'jam_1')];

    expect(getBanishableMonsterKeys(state.tiles)).toContain(enemyKey);
    expect(getBanishableMonsterKeys(state.tiles)).not.toContain(state.bossKey);

    state = startBanishMode(state);
    state = executeBanish(state, state.bossKey);
    expect(state.tiles[state.bossKey].monster?.alive).toBe(true);
    expect(state.scrolls.length).toBe(1);

    state = executeBanish(state, enemyKey);
    expect(state.tiles[enemyKey].monster?.alive).toBe(false);
    expect(state.scrolls.length).toBe(0);
    expect(state.tiles[enemyKey].floorLoot.length).toBe(0);
  });

  it('returns radio static when hailing a used Sympathizer Outpost', () => {
    let state = createInitialState(10003);
    const outpostKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].fountain?.active
    )!;
    state.tiles[outpostKey].revealed = true;
    state.heroKey = outpostKey;
    state.hp = 3;

    state = drinkFountain(state);
    expect(state.hp).toBe(state.maxHp);
    expect(state.tiles[outpostKey].fountain?.active).toBe(false);

    state = hailUsedOutpost(state);
    expect(state.toasts[state.toasts.length - 1]?.text).toBe('...zzzkshhh...');
  });

  it('revives a Combat subsystem from the Outer Rim Monolith', () => {
    let state = createInitialState(10004);
    const monoKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].book?.category === 'combat'
    )!;
    state.tiles[monoKey].revealed = true;
    state.heroKey = monoKey;
    state = openBookModal(state);
    expect(state.modal.type).toBe('book');
    const chosen = state.tiles[monoKey].book!.options[0];
    state = chooseBookSkill(state, chosen);
    expect(state.skills).toContain(chosen);
    expect(state.tiles[monoKey].book?.read).toBe(true);
  });

  it('computes threat tiers and score breakdown accurately', () => {
    expect(getThreatTier(90).tier).toBe('safe');
    expect(getThreatTier(70).tier).toBe('favored');
    expect(getThreatTier(50).tier).toBe('even');
    expect(getThreatTier(30).tier).toBe('risky');
    expect(getThreatTier(10).tier).toBe('deadly');

    const odds = calculateCombatOdds({
      monster: { strength: 5 },
      weapons: [],
      selectedScrolls: [],
      skills: [],
      trinkets: [],
      bloodPact: false,
    });
    expect(odds.winPct + odds.tiePct + odds.losePct).toBe(100);

    const state = createInitialState(10005);
    state.phase = 'victory';
    state.hp = 4;
    state.treasure = 100;
    state.stats.chestsOpened = 1;
    const score = calculateScore(state);
    expect(score.bossBonus).toBe(BOSS_SCORE_BONUS);
    expect(score.chestBonus).toBe(CHEST_SCORE_BONUS);
    expect(score.remainingHpBonus).toBe(4 * REMAINING_HP_BONUS);
    expect(score.unusedFountainBonus).toBe(2 * UNUSED_FOUNTAIN_BONUS);
    expect(score.unvisitedRoomBonus).toBe((score.totalRooms - score.roomsVisited) * UNVISITED_ROOM_BONUS);
  });
});

describe('active run persistence', () => {
  it('saves, sanitizes, loads, and clears active runs safely', () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
      },
    };
    try {
      const state = createInitialState(10421);
      state.banishMode = true;
      state.toasts = [{ id: 1, text: 'Transient', tone: 'info' }];
      state.combat = {
        monsterKey: state.bossKey,
        approachKey: state.heroKey,
        selectedScrollIds: [],
        bloodPact: false,
        phase: 'rolling',
        dice: null,
        rollTotal: null,
        appliedBonus: 0,
        doublesBonus: 0,
        sixesBonus: 0,
        secondWindUsed: false,
        charmUsed: false,
        bloodPactPaid: false,
        outcome: null,
        damageTaken: 0,
        healedAmount: 0,
        rerollCount: 0,
        note: null,
      };

      saveActiveRun(state);
      const loaded = loadActiveRun();
      expect(loaded).not.toBeNull();
      expect(loaded!.seed).toBe(10421);
      expect(loaded!.banishMode).toBe(false);
      expect(loaded!.toasts).toEqual([]);
      expect(loaded!.combat?.phase).toBe('preview');

      // Victory/defeat clears active run
      saveActiveRun({ ...state, phase: 'victory' });
      expect(loadActiveRun()).toBeNull();

      // Corrupt JSON returns null cleanly
      store.set('horizon_run_active_v1', '{not valid json');
      expect(loadActiveRun()).toBeNull();

      saveActiveRun(state);
      clearActiveRun();
      expect(loadActiveRun()).toBeNull();
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });
});

describe('describeLootCategory non-spoiler labels', () => {
  it('maps every MonsterKind to its drop category without leaking specific item names or tiers', () => {
    const rng = mulberry32(42);
    let nextNum = 1;
    const nextId = () => `t_${nextNum++}`;

    const expected: Record<MonsterKind, { kind: string; label: string }> = {
      rat: { kind: 'module', label: 'Drops: Ship Power Module' },
      skeleton: { kind: 'module', label: 'Drops: Ship Power Module' },
      orc: { kind: 'module', label: 'Drops: Ship Power Module' },
      golem: { kind: 'module', label: 'Drops: Ship Power Module' },
      shadow_knight: { kind: 'module', label: 'Drops: Ship Power Module' },
      jailer: { kind: 'key', label: 'Drops: Encrypted Chart' },
      spider: { kind: 'consumable', label: 'Drops: Consumable' },
      mummy: { kind: 'consumable', label: 'Drops: Consumable' },
      gravity_shear: { kind: 'consumable', label: 'Drops: Consumable' },
      boss: { kind: 'boss', label: 'Goal: Core Black Hole Escape' },
    };

    for (const [kind, exp] of Object.entries(expected) as Array<
      [MonsterKind, { kind: string; label: string }]
    >) {
      const m = createMonster(rng, kind, nextId);
      const info = describeLootCategory(m.loot, m.isBoss);
      expect(info).toEqual(exp);
      expect(info.label).not.toMatch(/\+[1234]|Pulse Turret|Phase Cannon|Plasma Coil|Nova Lance|Aegis Array|Overclock|Singularity|Graviton|Probability|Nanite|Jammer/);
    }
  });
});

describe('Phase 1 engine fixes (Hazard Tie, Cloaking Drive, Subspace Beacon, Proc telemetry)', () => {
  it('slipstreams through Cosmic Hazards on Tie with 0 Hull damage and recovers the drop', () => {
    let state = createInitialState(10001);
    const hazardKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].monster?.kind === 'spider'
    )!;
    const approachKey = computeRevealedTiles(state.tiles, hazardKey, 1).find(
      (k) => k !== hazardKey
    )!;
    state.tiles[approachKey].revealed = true;
    state.tiles[approachKey].visited = true;
    state.tiles[approachKey].monster = undefined;
    state.tiles[hazardKey].revealed = true;
    state.heroKey = approachKey;
    state.weapons = [];
    state.skills = ['second_wind']; // Should NOT pause on await_reroll for clean hazard tie

    const startHp = state.hp;
    const prevScrolls = state.scrolls.length;
    state = openCombat(state, hazardKey);
    // Ion Storm is Str 6; roll 3 + 3 = 6 (exact Tie)
    state = rollCombat(state, fixedRng(dieVal(3), dieVal(3)));
    expect(state.combat?.phase).toBe('resolved');
    expect(state.combat?.outcome).toBe('tie');
    expect(state.combat?.pushedThrough).toBe(true);
    expect(state.combat?.hazardTiePush).toBe(true);
    expect(state.hp).toBe(startHp);
    expect(state.heroKey).toBe(hazardKey);
    expect(state.tiles[hazardKey].monster?.alive).toBe(false);

    state = closeCombat(state);
    expect(state.scrolls.length + state.tiles[hazardKey].floorLoot.length).toBe(prevScrolls + 1);
  });

  it('allows Cloaking Drive to phase-scan past an adjacent living threat into safe stars beyond', () => {
    let state = createInitialState(10001);
    // Find a living threat adjacent to Start (0,0) that leads to an unrevealed safe star
    const startKey = state.heroKey;
    let blockerKey: TileKey | null = null;
    let beyondKey: TileKey | null = null;
    for (const dir of DIRECTIONS) {
      if (!state.tiles[startKey].doors[dir]) continue;
      const nk = toTileKey(DIR_OFFSET[dir].x, DIR_OFFSET[dir].y);
      const nt = state.tiles[nk];
      if (!nt?.monster?.alive) continue;
      for (const dir2 of DIRECTIONS) {
        if (!nt.doors[dir2]) continue;
        const bk = toTileKey(nt.x + DIR_OFFSET[dir2].x, nt.y + DIR_OFFSET[dir2].y);
        if (bk === startKey || !state.tiles[bk]) continue;
        if (!state.tiles[bk].revealed) {
          blockerKey = nk;
          beyondKey = bk;
          state.tiles[bk].monster = undefined;
          break;
        }
      }
      if (blockerKey && beyondKey) break;
    }
    expect(blockerKey).not.toBeNull();
    expect(beyondKey).not.toBeNull();

    // Without Cloaking Drive, beyondKey is not revealed or reachable
    expect(state.tiles[beyondKey!].revealed).toBe(false);
    expect(getReachableMap(state).safePaths[beyondKey!]).toBeUndefined();

    // Grant Cloaking Drive via a Monolith on startKey
    state.tiles[startKey].book = { read: false, category: 'support', options: ['shadowstep', 'tough_hide', 'spellweave'] };
    state = openBookModal(state);
    state = chooseBookSkill(state, 'shadowstep');

    // Now beyondKey is phase-scanned and directly reachable through the living threat!
    expect(state.tiles[beyondKey!].revealed).toBe(true);
    const reachable = getReachableMap(state);
    expect(reachable.safePaths[beyondKey!]).toEqual([startKey, blockerKey, beyondKey]);
  });

  it('tracks Stabilized Thrusters rerolls and Edge Calibration tie conversions', () => {
    let state = createInitialState(10002);
    const targetKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].monster?.kind === 'rat'
    )!;
    const adjKey = computeRevealedTiles(state.tiles, targetKey, 1).find((k) => k !== targetKey)!;
    state.tiles[adjKey].revealed = true;
    state.tiles[adjKey].visited = true;
    state.tiles[adjKey].monster = undefined;
    state.tiles[targetKey].revealed = true;
    state.heroKey = adjKey;
    state.weapons = [];
    state.skills = ['reroll_ones', 'loaded_die'];

    state = openCombat(state, targetKey);
    // Die 1 rolls 1 -> rerolls to 2; Die 2 rolls 3 => 2 + 3 = 5 == Drone Str 5 -> Edge Calibration win!
    state = rollCombat(state, fixedRng(dieVal(1), dieVal(2), dieVal(3)));
    expect(state.combat?.outcome).toBe('win');
    expect(state.combat?.dice).toEqual([2, 3]);
    expect(state.combat?.thrusterRerolls).toEqual([{ index: 0, from: 1, to: 2 }]);
    expect(state.combat?.edgeCalibrationTriggered).toBe(true);
  });

  it('keeps remote Subspace Beacon reveals as loneTerminus beacons without leaking mystery neighbors', () => {
    let state = createInitialState(10003);
    const ruinKey = (Object.keys(state.tiles) as TileKey[]).find((k) => state.tiles[k].chest)!;
    state.tiles[ruinKey].revealed = true;
    state.tiles[ruinKey].visited = true;
    state.tiles[ruinKey].chest!.trinketId = 'golden_compass';
    state.heroKey = ruinKey;
    state.keys = 1;
    state.modal = { type: 'chest', tileKey: ruinKey };

    // Use direct openChestChoice via dynamic check on bossKey
    expect(state.tiles[state.bossKey].revealed).toBe(false);
    // Import helper inline from engine
    return import('../engine').then(({ openChestChoice }) => {
      const next = openChestChoice(state, 'trinket');
      expect(next.tiles[next.bossKey].revealed).toBe(true);
      expect(next.tiles[next.bossKey].loneTerminus).toBe(true);
      const mystery = getMysteryDoorNeighborKeys(next.tiles);
      for (const dir of DIRECTIONS) {
        if (!next.tiles[next.bossKey].doors[dir]) continue;
        const nbKey = toTileKey(
          next.tiles[next.bossKey].x + DIR_OFFSET[dir].x,
          next.tiles[next.bossKey].y + DIR_OFFSET[dir].y
        );
        if (!next.tiles[nbKey]?.revealed) {
          expect(mystery).not.toContain(nbKey);
        }
      }
    });
  });
});

describe('Phase 2A mechanics (Generator hardening, Gauntlet, Tethers, Precision Reroute, Target Lock, Xnyx traits)', () => {
  it('enforces all Phase 2A hardened generator invariants across 50 sequential seeds with zero collisions', () => {
    const fingerprints = new Set<string>();
    const bfsBetween = (
      tiles: GameState['tiles'],
      from: TileKey,
      to: TileKey
    ): number => {
      const dist: Record<TileKey, number> = { [from]: 0 };
      const q: TileKey[] = [from];
      let idx = 0;
      while (idx < q.length) {
        const cur = q[idx++];
        if (cur === to) return dist[cur];
        const t = tiles[cur];
        for (const dir of DIRECTIONS) {
          if (!t.doors[dir]) continue;
          const nk = toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y);
          if (tiles[nk] && dist[nk] === undefined) {
            dist[nk] = dist[cur] + 1;
            q.push(nk);
          }
        }
      }
      return -1;
    };

    for (let s = 2000; s < 2050; s++) {
      const { tiles, bossKey } = generateDungeon(s);
      const startKey = toTileKey(0, 0);
      const startDeg = DIRECTIONS.filter((d) => tiles[startKey].doors[d]).length;
      expect(startDeg).toBe(3);

      const allTiles = Object.values(tiles);
      const wardens = allTiles.filter((t) => t.monster?.kind === 'jailer');
      expect(wardens.length).toBe(4);

      const gravityShears = allTiles.filter((t) => t.monster?.kind === 'gravity_shear');
      expect(gravityShears.length).toBeGreaterThanOrEqual(1);

      const tethers = allTiles.filter((t) => t.tether);
      expect(tethers.length).toBe(2);
      expect(tethers.every((t) => t.zone === 'core' && !t.tether!.severed)).toBe(true);

      // Core Ruin always carries a Combat Prototype
      const coreRuin = allTiles.find((t) => t.zone === 'core' && t.chest)!;
      expect(COMBAT_TRINKET_IDS).toContain(coreRuin.chest!.trinketId);

      // Border Crossing Guarantee: 1 Xnyx + 1 Hazard on BOTH Void Gaps
      const midPassTiles = allTiles.filter(
        (t) =>
          t.zone === 'mid' &&
          DIRECTIONS.some((d) => {
            if (!t.doors[d]) return false;
            const nb = tiles[toTileKey(t.x + DIR_OFFSET[d].x, t.y + DIR_OFFSET[d].y)];
            return nb?.zone === 'outer';
          })
      );
      const corePassTiles = allTiles.filter(
        (t) =>
          t.zone === 'core' &&
          DIRECTIONS.some((d) => {
            if (!t.doors[d]) return false;
            const nb = tiles[toTileKey(t.x + DIR_OFFSET[d].x, t.y + DIR_OFFSET[d].y)];
            return nb?.zone === 'mid';
          })
      );
      expect(midPassTiles.length).toBe(2);
      expect(midPassTiles.filter((t) => t.monster && !t.monster.isHazard).length).toBe(1);
      expect(midPassTiles.filter((t) => t.monster?.isHazard).length).toBe(1);
      expect(corePassTiles.length).toBe(2);
      expect(corePassTiles.filter((t) => t.monster && !t.monster.isHazard).length).toBe(1);
      expect(corePassTiles.filter((t) => t.monster?.isHazard).length).toBe(1);

      // Wormhole bfsDist >= 5 & β never on Mid pass
      const alphaOuter = allTiles.find((t) => t.portal?.label === 'α' && t.zone === 'outer')!;
      const betaMid = allTiles.find((t) => t.portal?.label === 'β' && t.zone === 'mid')!;
      expect(midPassTiles.map((t) => t.key)).not.toContain(betaMid.key);
      expect(bfsBetween(tiles, alphaOuter.key, alphaOuter.portal!.targetKey)).toBeGreaterThanOrEqual(5);
      expect(bfsBetween(tiles, betaMid.key, betaMid.portal!.targetKey)).toBeGreaterThanOrEqual(5);

      // Unique layout fingerprint per sequential seed
      const fp = `${bossKey}|${alphaOuter.key}|${betaMid.key}|${tethers.map((t) => t.key).sort().join(',')}`;
      fingerprints.add(fp);
    }
    expect(fingerprints.size).toBe(50);
  });

  it('enforces Committed 3-stage Harvester Gauntlet (retreat resets to Stage 1, retry stays on Stage 3) and Natural 6+6 Critical Breakthrough', () => {
    let state = createInitialState(10001);
    const bossKey = state.bossKey;
    const adjKey = computeRevealedTiles(state.tiles, bossKey, 1).find((k) => k !== bossKey)!;
    state.tiles[adjKey].revealed = true;
    state.tiles[adjKey].visited = true;
    state.tiles[adjKey].monster = undefined;
    state.tiles[bossKey].revealed = true;
    state.heroKey = adjKey;
    state.weapons = [
      { id: 'w1', name: 'Nova Lance', atk: 3, tier: 3 },
      { id: 'w2', name: 'Aegis Array', atk: 3, tier: 3 },
    ];
    state.skills = ['hazard_shielding'];

    // Stage 0: Outer Sensor Array (Str 11, 1 DMG, non-hazard)
    expect(state.bossStage).toBe(0);
    expect(state.tiles[bossKey].monster!.strength).toBe(11);
    expect(state.tiles[bossKey].monster!.isHazard).toBe(false);

    state = openCombat(state, bossKey);
    // Roll 3 + 3 + 6 = 12 > 11 -> Stage 1 cleared!
    state = rollCombat(state, fixedRng(dieVal(3), dieVal(3)));
    expect(state.combat?.outcome).toBe('win');
    expect(state.combat?.gauntletStageCleared).toBe(0);
    expect(state.phase).toBe('playing');

    // Retreating mid-Gauntlet resets Harvester perimeter back to Stage 0!
    state = closeCombat(state);
    expect(state.bossStage).toBe(0);
    expect(state.tiles[bossKey].monster!.strength).toBe(11);
    expect(state.tiles[bossKey].monster!.isHazard).toBe(false);

    // Committed run straight through all 3 stages:
    state = openCombat(state, bossKey);
    state = rollCombat(state, fixedRng(dieVal(3), dieVal(3))); // Clear Stage 1
    state = advanceGauntletStage(state);
    expect(state.bossStage).toBe(1);
    expect(state.tiles[bossKey].monster!.strength).toBe(13);
    expect(state.tiles[bossKey].monster!.isHazard).toBe(true);

    // Stage 2 Accretion Shear: lose roll (1 + 1 + 6 = 8 < 13) -> Hazard Shielding pushes through for 0 Hull!
    const hpBefore = state.hp;
    state = rollCombat(state, fixedRng(dieVal(1), dieVal(1)));
    expect(state.combat?.outcome).toBe('blocked');
    expect(state.combat?.pushedThrough).toBe(true);
    expect(state.combat?.gauntletStageCleared).toBe(1);
    expect(state.hp).toBe(hpBefore);

    // Advance straight into Stage 3 (Singularity Aperture, Str 15, 2 DMG, non-hazard)
    state = advanceGauntletStage(state);
    expect(state.bossStage).toBe(2);
    expect(state.tiles[bossKey].monster!.strength).toBe(15);
    expect(state.tiles[bossKey].monster!.isHazard).toBe(false);

    // Tie on Stage 3 (5 + 4 + 6 = 15): Target Lock drops Aperture 15 -> 14, retryGauntletStage keeps Stage 3!
    state = rollCombat(state, fixedRng(dieVal(5), dieVal(4)));
    expect(state.combat?.outcome).toBe('tie');
    expect(state.combat?.targetLockApplied).toBe(true);
    expect(getEffectiveMonsterStrength(state.tiles[bossKey].monster!)).toBe(14);
    state = retryGauntletStage(state);
    expect(state.bossStage).toBe(2);
    expect(state.combat?.phase).toBe('preview');

    // Strip all weapons (+0 PWR!) and roll Natural 6+6 (12 < 14) -> Critical Breakthrough STILL wins!
    state.weapons = [];
    const bareOdds = calculateCombatOdds({
      monster: state.tiles[bossKey].monster!,
      weapons: [],
      selectedScrolls: [],
      skills: [],
      trinkets: [],
      bloodPact: false,
    });
    expect(bareOdds.guaranteedLoss).toBe(false);
    expect(bareOdds.winProb).toBeCloseTo(1 / 36, 5);

    state = rollCombat(state, fixedRng(dieVal(6), dieVal(6)));
    expect(state.combat?.naturalCritTriggered).toBe(true);
    expect(state.phase).toBe('victory');
    expect(state.tiles[bossKey].monster!.alive).toBe(false);
  });

  it('severs Core Accretion Tethers to reduce Harvester Aperture Strength by −1 each', () => {
    let state = createInitialState(10002);
    const tetherTiles = Object.values(state.tiles).filter((t) => t.tether);
    expect(tetherTiles.length).toBe(2);

    // Put Harvester at Stage 2 (Aperture) so we can observe strength dropping live 15 -> 14 -> 13
    state.bossStage = 2;
    state.tiles[state.bossKey].monster!.strength = 15;

    // Sever Tether #1 via combat win
    const t1 = tetherTiles[0];
    const adj1 = computeRevealedTiles(state.tiles, t1.key, 1).find((k) => k !== t1.key)!;
    state.tiles[adj1].revealed = true;
    state.tiles[adj1].visited = true;
    state.tiles[adj1].monster = undefined;
    state.tiles[t1.key].revealed = true;
    state.heroKey = adj1;
    state.weapons = [
      { id: 'w1', name: 'Nova Lance', atk: 3, tier: 3 },
      { id: 'w2', name: 'Aegis Array', atk: 3, tier: 3 },
    ];
    state = openCombat(state, t1.key);
    state = rollCombat(state, fixedRng(dieVal(6), dieVal(6)));
    expect(state.combat?.tetherSevered).toBe(true);
    expect(countSeveredTethers(state.tiles).severed).toBe(1);
    expect(state.tiles[state.bossKey].monster!.strength).toBe(14);
    state = closeCombat(state);

    // Sever Tether #2 via Subspace Jammer + moving onto the star
    const t2 = tetherTiles[1];
    const adj2 = computeRevealedTiles(state.tiles, t2.key, 1).find((k) => k !== t2.key)!;
    state.tiles[adj2].revealed = true;
    state.tiles[adj2].visited = true;
    state.tiles[adj2].monster = undefined;
    state.tiles[t2.key].revealed = true;
    state.heroKey = adj2;
    state.scrolls = [makeScroll('banish', 'jam_tether')];
    state = executeBanish(startBanishMode(state), t2.key);
    expect(countSeveredTethers(state.tiles).severed).toBe(1);
    state = moveToSafeTile(state, t2.key);
    expect(countSeveredTethers(state.tiles).severed).toBe(2);
    expect(state.tiles[state.bossKey].monster!.strength).toBe(13);
  });

  it('rerolls only 1 chosen die with Precision Reroute and locks usage to 1× per star', () => {
    let state = createInitialState(10003);
    const targetKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].monster?.kind === 'skeleton'
    )!; // Str 8
    const adjKey = computeRevealedTiles(state.tiles, targetKey, 1).find((k) => k !== targetKey)!;
    state.tiles[adjKey].revealed = true;
    state.tiles[adjKey].visited = true;
    state.tiles[adjKey].monster = undefined;
    state.tiles[targetKey].revealed = true;
    state.heroKey = adjKey;
    state.weapons = [];
    state.skills = ['second_wind'];

    state = openCombat(state, targetKey);
    // Roll [5, 2] = 7 < 8 -> await_reroll
    state = rollCombat(state, fixedRng(dieVal(5), dieVal(2)));
    expect(state.combat?.phase).toBe('await_reroll');
    expect(state.combat?.dice).toEqual([5, 2]);

    // Precision Reroute Die 1 (index 1: the 2) -> rolls 4 => [5, 4] = 9 > 8 Win!
    state = rerollCombat(state, 'second_wind', fixedRng(dieVal(4)), 1);
    expect(state.combat?.dice).toEqual([5, 4]);
    expect(state.combat?.lastRerolledDie).toBe(1);
    expect(state.combat?.outcome).toBe('win');
    expect(state.tiles[targetKey].precisionRerollUsed).toBe(true);
  });

  it('applies Target Lock (−1 Str, max −2), Frigate Heavy Hull, Destroyer ECM, Pathkeeper Interdiction, and 1 +PWR boost cap', () => {
    let state = createInitialState(10004);
    // 1. Frigate Heavy Hull + Target Lock
    const frigKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].monster?.kind === 'orc'
    )!;
    const adjF = computeRevealedTiles(state.tiles, frigKey, 1).find((k) => k !== frigKey)!;
    state.tiles[adjF].revealed = true;
    state.tiles[adjF].visited = true;
    state.tiles[adjF].monster = undefined;
    state.tiles[frigKey].revealed = true;
    state.heroKey = adjF;
    state.weapons = [{ id: 'w1', name: 'Ion Thruster', atk: 2, tier: 2 }];
    state.hp = 5;

    state = openCombat(state, frigKey);
    // Roll 4 + 4 + 2 = 10 == Frigate Str 10 -> Heavy Hull deals 1 Hull AND Target Lock drops Str 10 -> 9!
    state = rollCombat(state, fixedRng(dieVal(4), dieVal(4)));
    expect(state.combat?.heavyHullHit).toBe(true);
    expect(state.combat?.targetLockApplied).toBe(true);
    expect(state.hp).toBe(4);
    expect(getEffectiveMonsterStrength(state.tiles[frigKey].monster!)).toBe(9);
    state = closeCombat(state);

    // 2. Destroyer ECM Dampener blocks +PWR boosts while allowing Probability Core
    const destKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].monster?.kind === 'shadow_knight'
    )!;
    const adjD = computeRevealedTiles(state.tiles, destKey, 1).find((k) => k !== destKey)!;
    state.tiles[adjD].revealed = true;
    state.tiles[adjD].visited = true;
    state.tiles[adjD].monster = undefined;
    state.tiles[destKey].revealed = true;
    state.heroKey = adjD;
    state.scrolls = [
      makeScroll('frost', 's_frost'),
      makeScroll('charm', 's_charm'),
    ];
    state = openCombat(state, destKey);
    state = toggleCombatScroll(state, 's_frost');
    expect(state.combat?.selectedScrollIds).not.toContain('s_frost');
    state = toggleCombatScroll(state, 's_charm');
    expect(state.combat?.selectedScrollIds).toContain('s_charm');
    state = closeCombat(state);

    // 3. Max 1 +PWR consumable per roll (swaps instead of stacking)
    state.heroKey = adjF;
    state.scrolls = [
      makeScroll('firebolt', 's_oc'),
      makeScroll('graviton', 's_grav'),
      makeScroll('charm', 's_rr'),
    ];
    state = openCombat(state, frigKey);
    state = toggleCombatScroll(state, 's_oc');
    state = toggleCombatScroll(state, 's_rr');
    expect(state.combat?.selectedScrollIds).toEqual(['s_oc', 's_rr']);
    state = toggleCombatScroll(state, 's_grav');
    expect(state.combat?.selectedScrollIds).toEqual(['s_rr', 's_grav']);
    state = closeCombat(state);

    // 4. Pathkeeper Interdiction blocks Cloaking Drive transit
    const pkKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].monster?.kind === 'jailer'
    )!;
    const pkNeighbors = computeRevealedTiles(state.tiles, pkKey, 1).filter((k) => k !== pkKey);
    if (pkNeighbors.length >= 2) {
      const sideA = pkNeighbors[0];
      const sideB = pkNeighbors[1];
      // Make a clean isolated test graph around pkKey
      const isolated = createInitialState(10004);
      isolated.skills = ['shadowstep'];
      isolated.heroKey = sideA;
      isolated.tiles[sideA].revealed = true;
      isolated.tiles[sideA].monster = undefined;
      isolated.tiles[pkKey].revealed = true;
      isolated.tiles[sideB].revealed = true;
      isolated.tiles[sideB].monster = undefined;
      // Ensure no other revealed neighbor connects sideA to sideB directly
      for (const t of Object.values(isolated.tiles)) {
        if (t.key !== sideA && t.key !== pkKey && t.key !== sideB) t.revealed = false;
      }
      expect(getReachableMap(isolated).safePaths[sideB]).toBeUndefined();
    }
  });

  it('applies buffed Twin-Linked Fire (+4 & +1 Hull), Targeting Matrix (5s & 6s), Reinforced Bulkheads (5->7), Breach Amplifier (Str 12+), and +55 Efficiency Bonus', () => {
    let state = createInitialState(10005);
    expect(UNVISITED_ROOM_BONUS).toBe(55);
    const eff = getLiveEfficiencyBonus(state);
    expect(eff.bonus).toBe(45 * 55);

    // Reinforced Bulkheads: 5 -> 7 Max Hull
    const monoKey = (Object.keys(state.tiles) as TileKey[]).find((k) => state.tiles[k].book)!;
    state.tiles[monoKey].book = {
      read: false,
      category: 'support',
      options: ['tough_hide', 'shadowstep', 'spellweave'],
    };
    state.heroKey = monoKey;
    state.hp = 4;
    state = openBookModal(state);
    state = chooseBookSkill(state, 'tough_hide');
    expect(state.maxHp).toBe(7);
    expect(state.hp).toBe(6);

    // Breach Amplifier: +0 vs Str 10, +2 vs Str 12 (even after Target Lock!)
    const odds10 = calculateCombatOdds({
      monster: { strength: 10 },
      weapons: [],
      selectedScrolls: [],
      skills: [],
      trinkets: ['dragonbane'],
      bloodPact: false,
    });
    expect(odds10.totalBonus).toBe(0);
    const odds12Locked = calculateCombatOdds({
      monster: { strength: 12, targetLock: 2 },
      weapons: [],
      selectedScrolls: [],
      skills: [],
      trinkets: ['dragonbane'],
      bloodPact: false,
    });
    expect(odds12Locked.totalBonus).toBe(2);

    // Twin-Linked Fire (+4 & +1 Hull on win) + Targeting Matrix (5s & 6s each +1)
    const targetKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].monster?.kind === 'golem'
    )!; // Str 12
    const adj = computeRevealedTiles(state.tiles, targetKey, 1).find((k) => k !== targetKey)!;
    state.tiles[adj].revealed = true;
    state.tiles[adj].visited = true;
    state.tiles[adj].monster = undefined;
    state.tiles[targetKey].revealed = true;
    state.heroKey = adj;
    state.weapons = [];
    state.skills = ['twin_strike', 'high_roller'];
    state.hp = 5; // below maxHp 7 so Twin-Linked heal shows!

    state = openCombat(state, targetKey);
    // Roll [5, 5]: 10 + 4 (Twin-Linked) + 2 (Targeting Matrix on both 5s!) = 16 > 12 -> Win & +1 Hull!
    state = rollCombat(state, fixedRng(dieVal(5), dieVal(5)));
    expect(state.combat?.outcome).toBe('win');
    expect(state.combat?.doublesBonus).toBe(4);
    expect(state.combat?.sixesBonus).toBe(2);
    expect(state.combat?.rollTotal).toBe(16);
    expect(state.combat?.healedAmount).toBe(1);
    expect(state.hp).toBe(6);
  });

  it('supports Experimental Dice Bays (Variant B): polyhedral rolls, exact odds, salvage-on-swap, and double-max crit', () => {
    let state = createInitialState(10006, undefined, 'dice_bays');
    expect(state.diceMode).toBe('dice_bays');

    // Bare ship starts as d6 + d6
    expect(getShipDiceSpecs(state.weapons, 'dice_bays').map((d) => d.label)).toEqual(['d6', 'd6']);

    // Equip Aegis Array (Steady d6+3) + Nova Lance (Volatile d12)
    state.weapons = [
      { id: 'w_aegis', name: 'Aegis Array', atk: 3, tier: 3 },
      { id: 'w_nova', name: 'Nova Lance', atk: 3, tier: 3 },
    ];
    const [d0, d1] = getShipDiceSpecs(state.weapons, 'dice_bays');
    expect(d0.label).toBe('d6+3');
    expect(d0.sides).toBe(6);
    expect(d0.flat).toBe(3);
    expect(d1.label).toBe('d12');
    expect(d1.sides).toBe(12);
    expect(d1.flat).toBe(0);

    // Exact odds sum to 100% and reflect d6+3 + d12 (range 5..21)
    const odds = calculateCombatOdds({
      monster: { strength: 15 },
      weapons: state.weapons,
      selectedScrolls: [],
      skills: ['second_wind', 'high_roller'],
      trinkets: [],
      bloodPact: false,
      diceMode: 'dice_bays',
    });
    expect(odds.winPct + odds.tiePct + odds.losePct).toBe(100);
    expect(odds.winProb).toBeGreaterThan(0.35);

    // Roll d6+3 (raw 6 -> 9) + d12 (raw 11 -> 11) = 20 vs Harvester Stage 3 (15) -> Win!
    const bossKey = state.bossKey;
    const adjKey = computeRevealedTiles(state.tiles, bossKey, 1).find((k) => k !== bossKey)!;
    state.tiles[adjKey].revealed = true;
    state.tiles[adjKey].visited = true;
    state.tiles[adjKey].monster = undefined;
    state.tiles[bossKey].revealed = true;
    state.heroKey = adjKey;
    state.bossStage = 2;
    state.tiles[bossKey].monster!.strength = 15;
    state.tiles[bossKey].monster!.isHazard = false;

    state = openCombat(state, bossKey);
    // d6 rolls 6 (0.95 -> floor(5.7)+1=6), d12 rolls 11 (0.85 -> floor(10.2)+1=11); flat +3 => 6+11+3=20
    state = rollCombat(state, fixedRng(0.95, 0.85));
    expect(state.combat?.dice).toEqual([6, 11]);
    expect(state.combat?.appliedBonus).toBe(3);
    expect(state.combat?.rollTotal).toBe(20);
    expect(state.phase).toBe('victory');

    // Salvage-on-swap: replacing a die-module pays Salvage immediately and leaves nothing in orbit
    let swapState = createInitialState(10007, undefined, 'dice_bays');
    swapState.weapons = [
      { id: 'w1', name: 'Ion Thruster', atk: 1, tier: 1 },
      { id: 'w2', name: 'Pulse Turret', atk: 1, tier: 1 },
    ];
    const startKey = swapState.heroKey;
    swapState.tiles[startKey].floorLoot.push({
      type: 'weapon',
      weapon: { id: 'w3', name: 'Nova Lance', atk: 3, tier: 3 },
    });
    const prevTreasure = swapState.treasure;
    swapState = pickUpFloorLoot(swapState, startKey, 0);
    expect(swapState.modal.type).toBe('loot_swap'); // Never auto-upgrades in Dice Bays mode
    swapState = equipOrSwapLoot(swapState, 0);
    expect(swapState.weapons[0].name).toBe('Nova Lance');
    expect(swapState.treasure).toBe(prevTreasure + 25);
    expect(swapState.tiles[startKey].floorLoot.length).toBe(0);
  });
});
