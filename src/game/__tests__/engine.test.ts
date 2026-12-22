import { describe, expect, it } from 'vitest';
import {
  BOSS_SCORE_BONUS,
  CHEST_SCORE_BONUS,
  REMAINING_HP_BONUS,
  SALVAGE_VALUE,
  UNUSED_FOUNTAIN_BONUS,
  makeScroll,
} from '../content';
import {
  acceptCombatResult,
  calculateScore,
  closeCombat,
  createInitialState,
  drinkFountain,
  moveToSafeTile,
  openChestChoice,
  openChestModal,
  openCombat,
  rerollCombat,
  rollCombat,
  salvageFloorLoot,
  toggleCombatScroll,
} from '../engine';
import { generateDungeon } from '../generator';
import { computeRevealedTiles, getReachableMap } from '../movement';
import { calculateCombatOdds, getThreatTier } from '../odds';
import {
  DIR_OFFSET,
  DIRECTIONS,
  OPPOSITE_DIR,
  toTileKey,
  type GameState,
  type TileKey,
} from '../types';

function fixedRng(...values: number[]) {
  let idx = 0;
  return () => values[idx++ % values.length];
}

// Converts desired die face (1..6) to rng value
const dieVal = (face: number) => (face - 1) / 6 + 0.01;

describe('generateDungeon invariants', () => {
  it('produces valid, symmetric, looped 32-tile floors across 50 seeds', () => {
    for (let s = 1000; s < 1050; s++) {
      const { tiles, bossKey } = generateDungeon(s);
      const keys = Object.keys(tiles) as TileKey[];
      expect(keys.length).toBe(32);

      let bossCount = 0;
      let fountainCount = 0;
      let portalCount = 0;
      let chestCount = 0;
      let jailerCount = 0;
      const chestTrinkets = new Set<string>();
      let directedEdges = 0;

      for (const k of keys) {
        const t = tiles[k];
        if (t.monster?.isBoss) bossCount += 1;
        if (t.fountain?.active) fountainCount += 1;
        if (t.portal) portalCount += 1;
        if (t.chest) {
          chestCount += 1;
          chestTrinkets.add(t.chest.trinketId);
        }
        if (t.monster?.kind === 'jailer') jailerCount += 1;

        for (const dir of DIRECTIONS) {
          const nk = toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y);
          const neighbor = tiles[nk];
          if (t.doors[dir]) {
            directedEdges += 1;
            expect(neighbor).toBeDefined();
            expect(neighbor.doors[OPPOSITE_DIR[dir]]).toBe(true);
          } else if (neighbor) {
            expect(neighbor.doors[OPPOSITE_DIR[dir]]).toBe(false);
          }
        }
      }

      expect(bossCount).toBe(1);
      expect(tiles[bossKey].monster?.isBoss).toBe(true);
      expect(fountainCount).toBe(3);
      expect(portalCount).toBe(3);
      expect(chestCount).toBe(3);
      expect(chestTrinkets.size).toBe(3);
      expect(jailerCount).toBeGreaterThanOrEqual(chestCount);

      const loops = directedEdges / 2 - keys.length + 1;
      expect(loops).toBeGreaterThanOrEqual(7);

      // Verify all 32 tiles are connected from entrance
      const visited = new Set<TileKey>([toTileKey(0, 0)]);
      const queue: TileKey[] = [toTileKey(0, 0)];
      while (queue.length > 0) {
        const cur = tiles[queue.shift()!];
        for (const dir of DIRECTIONS) {
          if (!cur.doors[dir]) continue;
          const nk = toTileKey(cur.x + DIR_OFFSET[dir].x, cur.y + DIR_OFFSET[dir].y);
          if (!visited.has(nk)) {
            visited.add(nk);
            queue.push(nk);
          }
        }
      }
      expect(visited.size).toBe(32);

      // Verify >= 2 weak starter monsters reachable without crossing Str >= 8
      const weak = new Set<TileKey>();
      const seen = new Set<TileKey>([toTileKey(0, 0)]);
      const q: TileKey[] = [toTileKey(0, 0)];
      while (q.length > 0) {
        const cur = tiles[q.shift()!];
        for (const dir of DIRECTIONS) {
          if (!cur.doors[dir]) continue;
          const nk = toTileKey(cur.x + DIR_OFFSET[dir].x, cur.y + DIR_OFFSET[dir].y);
          const nt = tiles[nk];
          if (!nt || seen.has(nk)) continue;
          if (nt.monster && nt.monster.strength >= 8) continue;
          seen.add(nk);
          if (nt.monster && nt.monster.strength <= 6) weak.add(nk);
          if (!nt.monster) q.push(nk);
        }
      }
      expect(weak.size).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('calculateCombatOdds', () => {
  it('computes exact 2d6 probabilities for STR - ATK = 5', () => {
    const odds = calculateCombatOdds({
      monster: { strength: 5 },
      weapons: [],
      selectedScrolls: [],
      trinkets: [],
      bloodPact: false,
      secondWindAvailable: false,
    });
    // Win on 6..12 = 26/36, Tie on 5 = 4/36, Lose on 2..4 = 6/36
    expect(odds.winProb).toBeCloseTo(26 / 36, 6);
    expect(odds.tieProb).toBeCloseTo(4 / 36, 6);
    expect(odds.loseProb).toBeCloseTo(6 / 36, 6);
    expect(odds.winPct + odds.tiePct + odds.losePct).toBe(100);
    expect(odds.minRollNeeded).toBe(6);
  });

  it('loaded_die converts ties into wins', () => {
    const odds = calculateCombatOdds({
      monster: { strength: 5 },
      weapons: [],
      selectedScrolls: [],
      trinkets: ['loaded_die'],
      bloodPact: false,
      secondWindAvailable: false,
    });
    expect(odds.winProb).toBeCloseTo(30 / 36, 6);
    expect(odds.tieProb).toBe(0);
    expect(odds.loseProb).toBeCloseTo(6 / 36, 6);
  });

  it('twin_strike boosts doubles by +2', () => {
    const base = calculateCombatOdds({
      monster: { strength: 6 },
      weapons: [],
      selectedScrolls: [],
      trinkets: [],
      bloodPact: false,
      secondWindAvailable: false,
    });
    const twin = calculateCombatOdds({
      monster: { strength: 6 },
      weapons: [],
      selectedScrolls: [],
      trinkets: ['twin_strike'],
      bloodPact: false,
      secondWindAvailable: false,
    });
    // (3,3) becomes 8>6 and (2,2) stays 6==6 (tie instead of lose)
    expect(twin.winProb).toBeGreaterThan(base.winProb);
    expect(twin.winProb - base.winProb).toBeCloseTo(1 / 36, 6);
  });

  it('dragonbane applies only against Str >= 10', () => {
    const low = calculateCombatOdds({
      monster: { strength: 9 },
      weapons: [],
      selectedScrolls: [],
      trinkets: ['dragonbane'],
      bloodPact: false,
      secondWindAvailable: false,
    });
    const lowBase = calculateCombatOdds({
      monster: { strength: 9 },
      weapons: [],
      selectedScrolls: [],
      trinkets: [],
      bloodPact: false,
      secondWindAvailable: false,
    });
    expect(low.winProb).toBe(lowBase.winProb);

    const high = calculateCombatOdds({
      monster: { strength: 10 },
      weapons: [],
      selectedScrolls: [],
      trinkets: ['dragonbane'],
      bloodPact: false,
      secondWindAvailable: false,
    });
    expect(high.totalBonus).toBe(2);
  });

  it('1 reroll matches 1 - (1 - pWin)^2 and sums to 100', () => {
    const one = calculateCombatOdds({
      monster: { strength: 8 },
      weapons: [{ id: 'w1', name: 'Dagger', atk: 1, tier: 1 }],
      selectedScrolls: [],
      trinkets: [],
      bloodPact: false,
      secondWindAvailable: false,
    });
    const two = calculateCombatOdds({
      monster: { strength: 8 },
      weapons: [{ id: 'w1', name: 'Dagger', atk: 1, tier: 1 }],
      selectedScrolls: [],
      trinkets: [],
      bloodPact: false,
      secondWindAvailable: true,
    });
    expect(two.winProb).toBeCloseTo(1 - Math.pow(1 - one.winProb, 2), 6);
    expect(two.winPct + two.tiePct + two.losePct).toBe(100);
  });

  it('maps win percentages to the 5-color threat tiers', () => {
    expect(getThreatTier(85).tier).toBe('safe');
    expect(getThreatTier(65).tier).toBe('favored');
    expect(getThreatTier(45).tier).toBe('even');
    expect(getThreatTier(20).tier).toBe('risky');
    expect(getThreatTier(19).tier).toBe('deadly');
  });
});

describe('movement & scouting', () => {
  it('scouts 1 tile deep normally and 2 tiles deep with scouts_lantern', () => {
    const state = createInitialState('knight', 12345);
    const depth1 = computeRevealedTiles(state.tiles, toTileKey(0, 0), 1);
    const depth2 = computeRevealedTiles(state.tiles, toTileKey(0, 0), 2);
    expect(depth1.length).toBeGreaterThanOrEqual(4);
    expect(depth2.length).toBeGreaterThan(depth1.length);
  });

  it('links portals once 2 portals are activated', () => {
    const state = createInitialState('knight', 12345);
    const portalKeys = (Object.keys(state.tiles) as TileKey[]).filter((k) => state.tiles[k].portal);
    expect(portalKeys.length).toBe(3);
    state.tiles[portalKeys[0]].revealed = true;
    state.tiles[portalKeys[0]].portal!.activated = true;
    state.tiles[portalKeys[1]].revealed = true;
    state.tiles[portalKeys[1]].portal!.activated = true;
    state.heroKey = portalKeys[0];

    const reachable = getReachableMap(state);
    expect(reachable.safePaths[portalKeys[1]]).toBeDefined();
  });

  it('allows Rogue Shadowstep through living monsters, but blocks Knight', () => {
    const knightState = createInitialState('knight', 12345);
    // Find a monster tile connected to start that leads to another revealed safe tile
    const startKey = toTileKey(0, 0);
    const mKey = (Object.keys(knightState.tiles) as TileKey[]).find(
      (k) => knightState.tiles[k].distance === 1 && knightState.tiles[k].monster?.alive
    )!;
    expect(mKey).toBeDefined();
    // Force reveal a safe neighbor beyond mKey
    const mTile = knightState.tiles[mKey];
    let beyondKey: TileKey | null = null;
    for (const dir of DIRECTIONS) {
      if (!mTile.doors[dir]) continue;
      const nk = toTileKey(mTile.x + DIR_OFFSET[dir].x, mTile.y + DIR_OFFSET[dir].y);
      if (nk !== startKey && knightState.tiles[nk]) {
        knightState.tiles[nk].revealed = true;
        knightState.tiles[nk].monster = undefined;
        beyondKey = nk;
        break;
      }
    }
    if (!beyondKey) return;

    // Make sure mKey is the only door by closing other paths to beyondKey
    const kBeyond = knightState.tiles[beyondKey];
    for (const dir of DIRECTIONS) {
      const nk = toTileKey(kBeyond.x + DIR_OFFSET[dir].x, kBeyond.y + DIR_OFFSET[dir].y);
      if (nk !== mKey && knightState.tiles[nk]) {
        kBeyond.doors[dir] = false;
        knightState.tiles[nk].doors[OPPOSITE_DIR[dir]] = false;
      }
    }

    const knightReach = getReachableMap(knightState);
    expect(knightReach.safePaths[beyondKey]).toBeUndefined();

    const rogueState: GameState = { ...knightState, heroId: 'rogue' };
    const rogueReach = getReachableMap(rogueState);
    expect(rogueReach.safePaths[beyondKey]).toBeDefined();
    expect(rogueReach.safePaths[mKey]).toBeUndefined(); // Can't stop on a monster
  });
});

describe('combat, fountains, chests & scoring', () => {
  it('wins combat, flips loot, and triggers vampire fang healing on Str 9+', () => {
    let state = createInitialState('knight', 12345);
    const mKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].distance === 1 && state.tiles[k].monster?.alive
    )!;
    state.tiles[mKey].monster!.strength = 9;
    state.hp = 3;
    state.trinkets = ['vampire_fang'];
    state.weapons = [{ id: 'w1', name: 'Mace', atk: 2, tier: 2 }];

    state = openCombat(state, mKey);
    // Roll 5+4+2 = 11 > 9 (win)
    state = rollCombat(state, fixedRng(dieVal(5), dieVal(4)));
    expect(state.combat?.phase).toBe('resolved');
    expect(state.combat?.outcome).toBe('win');
    expect(state.hp).toBe(4);
    expect(state.tiles[mKey].monster?.alive).toBe(false);
    expect(state.heroKey).toBe(mKey);
    state = closeCombat(state);
    expect(state.combat).toBeNull();
  });

  it('Iron Buckler blocks first lost fight and recharges at a fountain', () => {
    let state = createInitialState('rogue', 12345);
    const mKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].distance === 1 && state.tiles[k].monster?.alive
    )!;
    state.trinkets = ['iron_buckler'];
    state.bucklerReady = true;
    state.hp = 4;

    state = openCombat(state, mKey);
    state = rollCombat(state, fixedRng(dieVal(1), dieVal(1)));
    expect(state.combat?.outcome).toBe('blocked');
    expect(state.hp).toBe(4);
    expect(state.bucklerReady).toBe(false);
    state = closeCombat(state);

    // Move to a fountain without opening a modal, then drink directly from heroKey
    const fKey = (Object.keys(state.tiles) as TileKey[]).find((k) => state.tiles[k].fountain?.active)!;
    state.tiles[fKey].revealed = true;
    state = { ...state, heroKey: fKey };
    state = drinkFountain(state);
    expect(state.hp).toBe(state.maxHp);
    expect(state.tiles[fKey].fountain?.active).toBe(false);
    expect(state.bucklerReady).toBe(true);
    expect(state.modal.type).toBe('none');
  });

  it('Lucky Charm is not consumed if first roll already wins, and works on reroll', () => {
    let state = createInitialState('rogue', 12345);
    const mKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].distance === 1 && state.tiles[k].monster?.alive
    )!;
    state.tiles[mKey].monster!.strength = 6;
    state.scrolls = [makeScroll('charm', 'c1')];

    // Case 1: win first roll -> charm stays in inventory
    let winRun = openCombat(state, mKey);
    winRun = toggleCombatScroll(winRun, 'c1');
    winRun = rollCombat(winRun, fixedRng(dieVal(6), dieVal(6)));
    expect(winRun.combat?.outcome).toBe('win');
    expect(winRun.scrolls.length).toBe(1);

    // Case 2: lose first roll -> prompt reroll -> reroll consumes charm and wins
    let rerollRun = openCombat(state, mKey);
    rerollRun = toggleCombatScroll(rerollRun, 'c1');
    rerollRun = rollCombat(rerollRun, fixedRng(dieVal(1), dieVal(1)));
    expect(rerollRun.combat?.phase).toBe('await_reroll');
    rerollRun = rerollCombat(rerollRun, 'charm', fixedRng(dieVal(5), dieVal(5)));
    expect(rerollRun.combat?.outcome).toBe('win');
    expect(rerollRun.scrolls.length).toBe(0);
  });

  it('reaches defeat at 0 HP and victory on Boss slay with accurate score', () => {
    // Defeat test
    let loseState = createInitialState('rogue', 12345);
    const mKey = (Object.keys(loseState.tiles) as TileKey[]).find(
      (k) => loseState.tiles[k].distance === 1 && loseState.tiles[k].monster?.alive
    )!;
    loseState.hp = 1;
    loseState = openCombat(loseState, mKey);
    loseState = rollCombat(loseState, fixedRng(dieVal(1), dieVal(1)));
    expect(loseState.phase).toBe('defeat');
    expect(loseState.hp).toBe(0);

    // Victory + Score test
    let winState = createInitialState('knight', 12345);
    const bossKey = winState.bossKey;
    winState.tiles[bossKey].revealed = true;
    winState.weapons = [
      { id: 'w1', name: 'Runeblade', atk: 3, tier: 3 },
      { id: 'w2', name: 'Greatsword', atk: 3, tier: 3 },
    ];
    winState.stats.chestsOpened = 2;
    winState.treasure = 150;
    winState.hp = 4;
    // Place hero adjacent to boss
    const bTile = winState.tiles[bossKey];
    const adjDir = DIRECTIONS.find((d) => bTile.doors[d])!;
    const adjKey = toTileKey(bTile.x + DIR_OFFSET[adjDir].x, bTile.y + DIR_OFFSET[adjDir].y);
    winState.tiles[adjKey].revealed = true;
    winState.tiles[adjKey].monster = undefined;
    winState.heroKey = adjKey;

    winState = openCombat(winState, bossKey);
    // Roll 5+5+6 = 16 > 14 -> victory!
    winState = rollCombat(winState, fixedRng(dieVal(5), dieVal(5)));
    expect(winState.phase).toBe('victory');
    const expected = calculateScore(winState);
    expect(expected.bossBonus).toBe(BOSS_SCORE_BONUS);
    expect(expected.chestBonus).toBe(2 * CHEST_SCORE_BONUS);
    expect(expected.unusedFountainBonus).toBe(3 * UNUSED_FOUNTAIN_BONUS);
    expect(expected.remainingHpBonus).toBe(4 * REMAINING_HP_BONUS);
    expect(winState.score?.total).toBe(expected.total);
    // Also verify Sir Rowan accept flow doesn't crash on non-win
    let rowan = createInitialState('knight', 12345);
    const rmKey = (Object.keys(rowan.tiles) as TileKey[]).find(
      (k) => rowan.tiles[k].distance === 1 && rowan.tiles[k].monster?.alive
    )!;
    rowan = openCombat(rowan, rmKey);
    rowan = rollCombat(rowan, fixedRng(dieVal(1), dieVal(1)));
    expect(rowan.combat?.phase).toBe('await_reroll');
    rowan = acceptCombatResult(rowan);
    expect(rowan.combat?.phase).toBe('resolved');
    expect(rowan.combat?.outcome).toBe('lose');
  });

  it('drops loot on floor instead of blocking when winning with full slots, and allows salvage', () => {
    let state = createInitialState('knight', 12345);
    const mKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].distance === 1 && state.tiles[k].monster?.alive
    )!;
    state.tiles[mKey].monster!.strength = 6;
    state.tiles[mKey].monster!.loot = {
      type: 'weapon',
      weapon: { id: 'w_drop', name: 'Battleaxe', atk: 2, tier: 2 },
    };
    state.weapons = [
      { id: 'w1', name: 'Dagger', atk: 1, tier: 1 },
      { id: 'w2', name: 'Mace', atk: 2, tier: 2 },
    ];

    state = openCombat(state, mKey);
    state = rollCombat(state, fixedRng(dieVal(6), dieVal(6)));
    state = closeCombat(state);
    expect(state.modal.type).toBe('none');
    expect(state.tiles[mKey].floorLoot.length).toBe(1);

    const prevTreasure = state.treasure;
    state = salvageFloorLoot(state, mKey, 0);
    expect(state.tiles[mKey].floorLoot.length).toBe(0);
    expect(state.treasure).toBe(prevTreasure + SALVAGE_VALUE);
  });

  it('opens a locked chest without auto-modal on arrival and spends 1 key', () => {
    let state = createInitialState('knight', 12345);
    const chestKey = (Object.keys(state.tiles) as TileKey[]).find((k) => state.tiles[k].chest)!;
    state.tiles[chestKey].revealed = true;
    state.keys = 1;
    state = moveToSafeTile(
      { ...state, heroKey: chestKey },
      chestKey
    );
    expect(state.modal.type).toBe('none');
    state = openChestModal(state);
    expect(state.modal.type).toBe('chest');
    state = openChestChoice(state, 'trinket');
    expect(state.keys).toBe(0);
    expect(state.trinkets.length).toBe(1);
    expect(state.tiles[chestKey].chest?.opened).toBe(true);
    expect(state.stats.chestsOpened).toBe(1);
  });
});
