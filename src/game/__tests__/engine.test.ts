import { describe, expect, it } from 'vitest';
import {
  BOSS_SCORE_BONUS,
  CHEST_SCORE_BONUS,
  COMBAT_SKILL_IDS,
  REMAINING_HP_BONUS,
  SUPPORT_SKILL_IDS,
  UNVISITED_ROOM_BONUS,
  UNUSED_FOUNTAIN_BONUS,
  createMonster,
  describeLootCategory,
  makeScroll,
} from '../content';
import {
  calculateScore,
  clearActiveRun,
  closeCombat,
  createInitialState,
  drinkFountain,
  executeBanish,
  hailUsedOutpost,
  loadActiveRun,
  moveToSafeTile,
  openBookModal,
  chooseBookSkill,
  openCombat,
  rollCombat,
  saveActiveRun,
  startBanishMode,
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

    // Selecting Graviton Surge (+4) applies +4 bonus and is consumed on roll
    let sim2 = createInitialState(10002);
    const targetKey = (Object.keys(sim2.tiles) as TileKey[]).find(
      (k) => sim2.tiles[k].monster && !sim2.tiles[k].monster!.isBoss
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
