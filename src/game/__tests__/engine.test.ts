import { describe, expect, it } from 'vitest';
import {
  BOSS_SCORE_BONUS,
  CHEST_SCORE_BONUS,
  REMAINING_HP_BONUS,
  SALVAGE_VALUE,
  UNVISITED_ROOM_BONUS,
  UNUSED_FOUNTAIN_BONUS,
  makeScroll,
} from '../content';
import {
  acceptCombatResult,
  calculateScore,
  cancelBanishMode,
  chooseBookSkill,
  closeCombat,
  createInitialState,
  drinkFountain,
  executeBanish,
  moveToSafeTile,
  openBookModal,
  openChestChoice,
  openChestModal,
  openCombat,
  pickUpFloorLoot,
  rerollCombat,
  rollCombat,
  salvageFloorLoot,
  startBanishMode,
  toggleCombatScroll,
  warpThroughPortal,
  willAutoTakeLoot,
} from '../engine';
import { generateDungeon } from '../generator';
import {
  computeRevealedTiles,
  getBanishableMonsterKeys,
  getProgressivePortalTargets,
  getReachableMap,
} from '../movement';
import { calculateCombatOdds, getThreatTier } from '../odds';
import { runSimulationBatch } from '../simulator';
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

const dieVal = (face: number) => (face - 1) / 6 + 0.01;

describe('generateDungeon invariants', () => {
  it('produces valid 46-tile 3-biome floors with 2 spaced passes across 50 seeds', () => {
    for (let s = 1000; s < 1050; s++) {
      const { tiles, bossKey } = generateDungeon(s);
      const keys = Object.keys(tiles) as TileKey[];
      expect(keys.length).toBe(46);

      let valleyCount = 0;
      let mountainsCount = 0;
      let lavaCount = 0;
      let vmDoors = 0;
      let mlDoors = 0;
      let vlDoors = 0;

      let bossCount = 0;
      let fountainCount = 0;
      let portalCount = 0;
      let chestCount = 0;
      let bookCount = 0;
      let valleyBook = false;
      let mtnsBook = false;
      let jailerCount = 0;
      const chestTrinkets = new Set<string>();
      const chestZones = new Set<string>();
      const portalZones = new Set<string>();
      const fountainZones = new Set<string>();
      const bookSkills = new Set<string>();
      let directedEdges = 0;

      for (const k of keys) {
        const t = tiles[k];
        if (t.zone === 'valley') valleyCount += 1;
        else if (t.zone === 'mountains') mountainsCount += 1;
        else lavaCount += 1;

        if (t.monster?.isBoss) bossCount += 1;
        if (t.fountain?.active) {
          fountainCount += 1;
          fountainZones.add(t.zone);
        }
        if (t.portal) {
          portalCount += 1;
          portalZones.add(t.zone);
        }
        if (t.chest) {
          chestCount += 1;
          chestTrinkets.add(t.chest.trinketId);
          chestZones.add(t.zone);
        }
        if (t.book) {
          bookCount += 1;
          expect(t.book.options.length).toBe(3);
          for (const sk of t.book.options) bookSkills.add(sk);
          if (t.zone === 'valley') valleyBook = true;
          if (t.zone === 'mountains') mtnsBook = true;
        }
        if (t.monster?.kind === 'jailer') jailerCount += 1;

        for (const dir of DIRECTIONS) {
          const nk = toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y);
          const neighbor = tiles[nk];
          if (t.doors[dir]) {
            directedEdges += 1;
            expect(neighbor).toBeDefined();
            expect(neighbor.doors[OPPOSITE_DIR[dir]]).toBe(true);
            if (t.zone !== neighbor.zone) {
              if (t.zone === 'valley' && neighbor.zone === 'mountains') vmDoors += 1;
              else if (t.zone === 'mountains' && neighbor.zone === 'lava') mlDoors += 1;
              else if (
                (t.zone === 'valley' && neighbor.zone === 'lava') ||
                (t.zone === 'lava' && neighbor.zone === 'valley')
              ) {
                vlDoors += 1;
              }
            }
          } else if (neighbor) {
            expect(neighbor.doors[OPPOSITE_DIR[dir]]).toBe(false);
          }
        }
      }

      expect(valleyCount).toBe(15);
      expect(mountainsCount).toBe(16);
      expect(lavaCount).toBe(15);
      expect(vmDoors).toBe(2);
      expect(mlDoors).toBe(2);
      expect(vlDoors).toBe(0);

      expect(bossCount).toBe(1);
      expect(tiles[bossKey].monster?.isBoss).toBe(true);
      expect(tiles[bossKey].zone).toBe('lava');
      expect(fountainCount).toBe(2);
      expect(fountainZones.has('valley') && fountainZones.has('mountains')).toBe(true);
      expect(portalCount).toBe(3);
      expect(portalZones.size).toBe(3);
      expect(chestCount).toBe(3);
      expect(chestZones.size).toBe(3);
      expect(chestTrinkets.size).toBe(3);
      expect(bookCount).toBe(2);
      expect(valleyBook && mtnsBook).toBe(true);
      expect(bookSkills.size).toBe(6);
      expect(jailerCount).toBeGreaterThanOrEqual(chestCount);

      const loops = directedEdges / 2 - keys.length + 1;
      expect(loops).toBeGreaterThanOrEqual(10);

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
      expect(visited.size).toBe(46);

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
      skills: [],
      trinkets: [],
      bloodPact: false,
    });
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
      skills: ['loaded_die'],
      trinkets: [],
      bloodPact: false,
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
      skills: [],
      trinkets: [],
      bloodPact: false,
    });
    const twin = calculateCombatOdds({
      monster: { strength: 6 },
      weapons: [],
      selectedScrolls: [],
      skills: ['twin_strike'],
      trinkets: [],
      bloodPact: false,
    });
    expect(twin.winProb - base.winProb).toBeCloseTo(1 / 36, 6);
  });

  it('reroll_ones (Surefoot) lowers probability of rolling 1s and boosts win odds', () => {
    const base = calculateCombatOdds({
      monster: { strength: 7 },
      weapons: [],
      selectedScrolls: [],
      skills: [],
      trinkets: [],
      bloodPact: false,
    });
    const sure = calculateCombatOdds({
      monster: { strength: 7 },
      weapons: [],
      selectedScrolls: [],
      skills: ['reroll_ones'],
      trinkets: [],
      bloodPact: false,
    });
    expect(sure.winProb).toBeGreaterThan(base.winProb);
    expect(sure.winPct + sure.tiePct + sure.losePct).toBe(100);
  });

  it('high_roller (Keen Eye) boosts win odds when 6s help cross strength', () => {
    const base = calculateCombatOdds({
      monster: { strength: 9 },
      weapons: [],
      selectedScrolls: [],
      skills: [],
      trinkets: [],
      bloodPact: false,
    });
    const keen = calculateCombatOdds({
      monster: { strength: 9 },
      weapons: [],
      selectedScrolls: [],
      skills: ['high_roller'],
      trinkets: [],
      bloodPact: false,
    });
    // Base wins on 10,11,12 (6/36). Keen Eye turns (6,3)=9+1=10 and (3,6)=10 into wins too!
    expect(keen.winProb - base.winProb).toBeCloseTo(2 / 36, 6);
  });

  it('stalemate_strike (Relentless) rerolls ties only', () => {
    const base = calculateCombatOdds({
      monster: { strength: 7 },
      weapons: [],
      selectedScrolls: [],
      skills: [],
      trinkets: [],
      bloodPact: false,
    });
    const rel = calculateCombatOdds({
      monster: { strength: 7 },
      weapons: [],
      selectedScrolls: [],
      skills: ['stalemate_strike'],
      trinkets: [],
      bloodPact: false,
    });
    expect(rel.winProb).toBeCloseTo(base.winProb + base.tieProb * base.winProb, 6);
    expect(rel.tieProb).toBeCloseTo(base.tieProb * base.tieProb, 6);
  });

  it('dragonbane applies only against Str >= 10', () => {
    const low = calculateCombatOdds({
      monster: { strength: 9 },
      weapons: [],
      selectedScrolls: [],
      skills: [],
      trinkets: ['dragonbane'],
      bloodPact: false,
    });
    expect(low.totalBonus).toBe(0);

    const high = calculateCombatOdds({
      monster: { strength: 10 },
      weapons: [],
      selectedScrolls: [],
      skills: [],
      trinkets: ['dragonbane'],
      bloodPact: false,
    });
    expect(high.totalBonus).toBe(2);
  });

  it('1 reroll matches 1 - (1 - pWin)^2 and sums to 100', () => {
    const one = calculateCombatOdds({
      monster: { strength: 8 },
      weapons: [{ id: 'w1', name: 'Dagger', atk: 1, tier: 1 }],
      selectedScrolls: [],
      skills: [],
      trinkets: [],
      bloodPact: false,
    });
    const two = calculateCombatOdds({
      monster: { strength: 8 },
      weapons: [{ id: 'w1', name: 'Dagger', atk: 1, tier: 1 }],
      selectedScrolls: [],
      skills: ['second_wind'],
      trinkets: [],
      bloodPact: false,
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
    const state = createInitialState(12345);
    const depth1 = computeRevealedTiles(state.tiles, toTileKey(0, 0), 1);
    const depth2 = computeRevealedTiles(state.tiles, toTileKey(0, 0), 2);
    expect(depth1.length).toBeGreaterThanOrEqual(4);
    expect(depth2.length).toBeGreaterThan(depth1.length);
  });

  it('links portals progressively (α ↔ β ↔ γ) and allows one-sided warping', () => {
    const state = createInitialState(12345);
    const portalKeys = (Object.keys(state.tiles) as TileKey[]).filter((k) => state.tiles[k].portal);
    expect(portalKeys.length).toBe(3);

    const alpha = portalKeys.find((k) => state.tiles[k].zone === 'valley')!;
    const beta = portalKeys.find((k) => state.tiles[k].zone === 'mountains')!;
    const gamma = portalKeys.find((k) => state.tiles[k].zone === 'lava')!;
    expect(alpha && beta && gamma).toBeTruthy();

    // Progressive adjacency: α -> [β], β -> [α, γ], γ -> [β]
    expect(getProgressivePortalTargets(state.tiles, alpha).map((t) => t.key)).toEqual([beta]);
    expect(getProgressivePortalTargets(state.tiles, beta).map((t) => t.key)).toEqual([alpha, gamma]);
    expect(getProgressivePortalTargets(state.tiles, gamma).map((t) => t.key)).toEqual([beta]);

    // Standing on α while β and γ are still unrevealed
    state.tiles[alpha].revealed = true;
    state.tiles[alpha].portal!.activated = true;
    state.tiles[beta].revealed = false;
    state.tiles[gamma].revealed = false;
    state.heroKey = alpha;

    // Cannot jump directly α -> γ
    const skipped = warpThroughPortal(state, gamma);
    expect(skipped.heroKey).toBe(alpha);
    expect(skipped.tiles[gamma].revealed).toBe(false);

    // Can warp one-sidedly α -> β even before β is discovered
    const afterBeta = warpThroughPortal(state, beta);
    expect(afterBeta.heroKey).toBe(beta);
    expect(afterBeta.tiles[beta].revealed).toBe(true);
    expect(afterBeta.tiles[beta].visited).toBe(true);
    expect(afterBeta.tiles[beta].portal!.activated).toBe(true);
    // Doorway neighbors around β are revealed too
    const betaNeighbors = computeRevealedTiles(afterBeta.tiles, beta, 1);
    for (const nk of betaNeighbors) {
      expect(afterBeta.tiles[nk].revealed).toBe(true);
    }

    // Now β <-> α is connected via 1-tap movement
    const reachFromBeta = getReachableMap(afterBeta);
    expect(reachFromBeta.safePaths[alpha]).toBeDefined();
    expect(reachFromBeta.safePaths[gamma]).toBeUndefined();

    // Warping β -> γ connects α <-> β <-> γ across all 3 biomes
    const afterGamma = warpThroughPortal(afterBeta, gamma);
    expect(afterGamma.heroKey).toBe(gamma);
    expect(afterGamma.tiles[gamma].revealed).toBe(true);
    expect(afterGamma.tiles[gamma].portal!.activated).toBe(true);

    const reachFromGamma = getReachableMap(afterGamma);
    expect(reachFromGamma.safePaths[beta]).toBeDefined();
    expect(reachFromGamma.safePaths[alpha]).toBeDefined();
  });

  it('banishes a revealed non-boss monster with no loot and refuses the boss', () => {
    let state = createInitialState(12345);
    // Clear revealed monsters to verify empty-target guard
    for (const t of Object.values(state.tiles)) {
      if (t.revealed && t.monster) t.monster.alive = false;
    }
    state = { ...state, scrolls: [makeScroll('banish', 'b1')] };
    const noTarget = startBanishMode(state);
    expect(noTarget.banishMode).toBe(false);
    expect(noTarget.toasts.some((t) => t.tone === 'warn')).toBe(true);

    // Fresh state with a revealed non-boss monster
    let active = createInitialState(12345);
    const mKey = (Object.keys(active.tiles) as TileKey[]).find(
      (k) => active.tiles[k].revealed && active.tiles[k].monster?.alive && !active.tiles[k].monster!.isBoss
    )!;
    expect(mKey).toBeDefined();
    active.tiles[active.bossKey].revealed = true;
    active = { ...active, scrolls: [makeScroll('banish', 'b2')] };

    // Targetable list excludes the Boss
    const targets = getBanishableMonsterKeys(active.tiles);
    expect(targets).toContain(mKey);
    expect(targets).not.toContain(active.bossKey);

    // Enter and cancel banish mode
    active = startBanishMode(active);
    expect(active.banishMode).toBe(true);
    active = cancelBanishMode(active);
    expect(active.banishMode).toBe(false);

    // Re-enter and try banishing Boss: refused, scroll kept
    active = startBanishMode(active);
    const afterBoss = executeBanish(active, active.bossKey);
    expect(afterBoss.tiles[active.bossKey].monster!.alive).toBe(true);
    expect(afterBoss.scrolls.some((s) => s.kind === 'banish')).toBe(true);
    expect(afterBoss.toasts.some((t) => t.text.includes('resists Banish'))).toBe(true);

    // Banish normal monster: consumes scroll, no loot, hero stays, unvisited, slain unchanged
    const heroBefore = active.heroKey;
    const afterBanish = executeBanish(active, mKey);
    expect(afterBanish.banishMode).toBe(false);
    expect(afterBanish.scrolls.length).toBe(0);
    expect(afterBanish.tiles[mKey].monster!.alive).toBe(false);
    expect(afterBanish.tiles[mKey].floorLoot.length).toBe(0);
    expect(afterBanish.tiles[mKey].visited).toBe(false);
    expect(afterBanish.heroKey).toBe(heroBefore);
    expect(afterBanish.stats.monstersSlain).toBe(0);
    expect(getReachableMap(afterBanish).safePaths[mKey]).toBeDefined();
  });

  it('allows Shadowstep skill through living monsters, but blocks blank-slate adventurer', () => {
    const baseState = createInitialState(12345);
    const startKey = toTileKey(0, 0);
    const mKey = (Object.keys(baseState.tiles) as TileKey[]).find(
      (k) => baseState.tiles[k].distance === 1 && baseState.tiles[k].monster?.alive
    )!;
    expect(mKey).toBeDefined();
    const mTile = baseState.tiles[mKey];
    let beyondKey: TileKey | null = null;
    for (const dir of DIRECTIONS) {
      if (!mTile.doors[dir]) continue;
      const nk = toTileKey(mTile.x + DIR_OFFSET[dir].x, mTile.y + DIR_OFFSET[dir].y);
      if (nk !== startKey && baseState.tiles[nk]) {
        baseState.tiles[nk].revealed = true;
        baseState.tiles[nk].monster = undefined;
        beyondKey = nk;
        break;
      }
    }
    if (!beyondKey) return;

    const kBeyond = baseState.tiles[beyondKey];
    for (const dir of DIRECTIONS) {
      const nk = toTileKey(kBeyond.x + DIR_OFFSET[dir].x, kBeyond.y + DIR_OFFSET[dir].y);
      if (nk !== mKey && baseState.tiles[nk]) {
        kBeyond.doors[dir] = false;
        baseState.tiles[nk].doors[OPPOSITE_DIR[dir]] = false;
      }
    }

    const normalReach = getReachableMap(baseState);
    expect(normalReach.safePaths[beyondKey]).toBeUndefined();

    const stepState: GameState = { ...baseState, skills: ['shadowstep'] };
    const stepReach = getReachableMap(stepState);
    expect(stepReach.safePaths[beyondKey]).toBeDefined();
    expect(stepReach.safePaths[mKey]).toBeUndefined();
  });
});

describe('books, combat, fountains, chests, scoring & simulator', () => {
  it('reads a Book of Knowledge without auto-modal on arrival and applies immediate effects', () => {
    let state = createInitialState(12345);
    const bookKey = (Object.keys(state.tiles) as TileKey[]).find((k) => state.tiles[k].book)!;
    state.tiles[bookKey].revealed = true;
    state.tiles[bookKey].book!.options = ['tough_hide', 'spellweave', 'second_wind'];
    state.hp = 3;

    state = { ...state, heroKey: bookKey };
    expect(state.modal.type).toBe('none');

    state = openBookModal(state);
    expect(state.modal.type).toBe('book');
    state = chooseBookSkill(state, 'tough_hide');
    expect(state.skills).toContain('tough_hide');
    expect(state.maxHp).toBe(6);
    expect(state.hp).toBe(5);
    expect(state.tiles[bookKey].book?.read).toBe(true);
    expect(state.stats.booksRead).toBe(1);

    // Also test spellweave on second book
    const book2Key = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].book && !state.tiles[k].book!.read
    )!;
    state.tiles[book2Key].book!.options = ['spellweave', 'twin_strike', 'high_roller'];
    state = { ...state, heroKey: book2Key };
    state = openBookModal(state);
    state = chooseBookSkill(state, 'spellweave');
    expect(state.scrollSlots).toBe(4);
    expect(state.scrolls.length).toBe(2);
    expect(state.scrolls.map((s) => s.kind)).toEqual(['firebolt', 'banish']);
  });

  it('wins combat, drops loot, and triggers vampire fang healing on Str 9+', () => {
    let state = createInitialState(12345);
    const mKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].distance === 1 && state.tiles[k].monster?.alive
    )!;
    state.tiles[mKey].monster!.strength = 9;
    state.hp = 3;
    state.trinkets = ['vampire_fang'];
    state.weapons = [{ id: 'w1', name: 'Mace', atk: 2, tier: 2 }];

    state = openCombat(state, mKey);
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
    let state = createInitialState(12345);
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
    let state = createInitialState(12345);
    const mKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].distance === 1 && state.tiles[k].monster?.alive
    )!;
    state.tiles[mKey].monster!.strength = 6;
    state.scrolls = [makeScroll('charm', 'c1')];

    let winRun = openCombat(state, mKey);
    winRun = toggleCombatScroll(winRun, 'c1');
    winRun = rollCombat(winRun, fixedRng(dieVal(6), dieVal(6)));
    expect(winRun.combat?.outcome).toBe('win');
    expect(winRun.scrolls.length).toBe(1);

    let rerollRun = openCombat(state, mKey);
    rerollRun = toggleCombatScroll(rerollRun, 'c1');
    rerollRun = rollCombat(rerollRun, fixedRng(dieVal(1), dieVal(1)));
    expect(rerollRun.combat?.phase).toBe('await_reroll');
    rerollRun = rerollCombat(rerollRun, 'charm', fixedRng(dieVal(5), dieVal(5)));
    expect(rerollRun.combat?.outcome).toBe('win');
    expect(rerollRun.scrolls.length).toBe(0);
  });

  it('reaches defeat at 0 HP (0 unvisited bonus) and victory on Boss slay with unvisited bonus', () => {
    let loseState = createInitialState(12345);
    const mKey = (Object.keys(loseState.tiles) as TileKey[]).find(
      (k) => loseState.tiles[k].distance === 1 && loseState.tiles[k].monster?.alive
    )!;
    loseState.hp = 1;
    loseState = openCombat(loseState, mKey);
    loseState = rollCombat(loseState, fixedRng(dieVal(1), dieVal(1)));
    expect(loseState.phase).toBe('defeat');
    expect(loseState.hp).toBe(0);
    expect(loseState.score?.unvisitedRoomBonus).toBe(0);

    let winState = createInitialState(12345);
    winState.skills = ['second_wind'];
    const bossKey = winState.bossKey;
    winState.tiles[bossKey].revealed = true;
    winState.weapons = [
      { id: 'w1', name: 'Runeblade', atk: 3, tier: 3 },
      { id: 'w2', name: 'Greatsword', atk: 3, tier: 3 },
    ];
    winState.stats.chestsOpened = 2;
    winState.treasure = 150;
    winState.hp = 4;
    const bTile = winState.tiles[bossKey];
    const adjDir = DIRECTIONS.find((d) => bTile.doors[d])!;
    const adjKey = toTileKey(bTile.x + DIR_OFFSET[adjDir].x, bTile.y + DIR_OFFSET[adjDir].y);
    winState.tiles[adjKey].revealed = true;
    winState.tiles[adjKey].monster = undefined;
    winState.heroKey = adjKey;

    winState = openCombat(winState, bossKey);
    winState = rollCombat(winState, fixedRng(dieVal(6), dieVal(5)));
    expect(winState.phase).toBe('victory');
    const expected = calculateScore(winState);
    expect(expected.bossBonus).toBe(BOSS_SCORE_BONUS);
    expect(expected.chestBonus).toBe(2 * CHEST_SCORE_BONUS);
    expect(expected.unusedFountainBonus).toBe(2 * UNUSED_FOUNTAIN_BONUS);
    expect(expected.remainingHpBonus).toBe(4 * REMAINING_HP_BONUS);
    expect(expected.unvisitedRoomBonus).toBe(
      (expected.totalRooms - expected.roomsVisited) * UNVISITED_ROOM_BONUS
    );
    expect(winState.score?.total).toBe(expected.total);

    // Second Wind accept flow
    let sw = createInitialState(12345);
    sw.skills = ['second_wind'];
    const rmKey = (Object.keys(sw.tiles) as TileKey[]).find(
      (k) => sw.tiles[k].distance === 1 && sw.tiles[k].monster?.alive
    )!;
    sw = openCombat(sw, rmKey);
    sw = rollCombat(sw, fixedRng(dieVal(1), dieVal(1)));
    expect(sw.combat?.phase).toBe('await_reroll');
    sw = acceptCombatResult(sw);
    expect(sw.combat?.phase).toBe('resolved');
    expect(sw.combat?.outcome).toBe('lose');
  });

  it('auto-upgrades weakest weapon when enabled and drops weaker/disabled weapons honestly', () => {
    // 1. [1, 1] + +2 drop (default autoUpgradeWeapons: true) -> equips +2, drops +1
    let state = createInitialState(12345, { autoUpgradeWeapons: true });
    const mKey = (Object.keys(state.tiles) as TileKey[]).find(
      (k) => state.tiles[k].distance === 1 && state.tiles[k].monster?.alive
    )!;
    state.tiles[mKey].monster!.strength = 6;
    state.tiles[mKey].monster!.loot = {
      type: 'weapon',
      weapon: { id: 'w_up2', name: 'Battleaxe', atk: 2, tier: 2 },
    };
    state.weapons = [
      { id: 'w1', name: 'Dagger', atk: 1, tier: 1 },
      { id: 'w2', name: 'Shortsword', atk: 1, tier: 1 },
    ];
    expect(willAutoTakeLoot(state, state.tiles[mKey].monster!.loot)).toBe('upgrade');
    state = openCombat(state, mKey);
    state = rollCombat(state, fixedRng(dieVal(6), dieVal(6)));
    state = closeCombat(state);
    expect(state.modal.type).toBe('none');
    expect(state.weapons.map((w) => w.atk)).toEqual([2, 1]);
    expect(state.tiles[mKey].floorLoot.length).toBe(1);
    expect(
      state.tiles[mKey].floorLoot[0].type === 'weapon' && state.tiles[mKey].floorLoot[0].weapon.atk
    ).toBe(1);

    // 2. [1, 2] + +3 drop -> replaces the +1 (weakest), yielding [3, 2]
    let up3 = createInitialState(12345, { autoUpgradeWeapons: true });
    const m3Key = (Object.keys(up3.tiles) as TileKey[]).find(
      (k) => up3.tiles[k].distance === 1 && up3.tiles[k].monster?.alive
    )!;
    up3.tiles[m3Key].monster!.strength = 6;
    up3.tiles[m3Key].monster!.loot = {
      type: 'weapon',
      weapon: { id: 'w_up3', name: 'Runeblade', atk: 3, tier: 3 },
      treasure: 50,
    };
    up3.weapons = [
      { id: 'w_a', name: 'Mace', atk: 2, tier: 2 },
      { id: 'w_b', name: 'Dagger', atk: 1, tier: 1 },
    ];
    up3 = openCombat(up3, m3Key);
    up3 = rollCombat(up3, fixedRng(dieVal(6), dieVal(6)));
    up3 = closeCombat(up3);
    expect(up3.weapons.map((w) => w.atk)).toEqual([2, 3]);
    expect(up3.treasure).toBe(50);
    expect(
      up3.tiles[m3Key].floorLoot[0].type === 'weapon' && up3.tiles[m3Key].floorLoot[0].weapon.atk
    ).toBe(1);

    // 3. [2, 2] + +2 drop -> does NOT replace; drops onto floor, willAutoTakeLoot === 'drop'
    let eq = createInitialState(12345, { autoUpgradeWeapons: true });
    const eqKey = (Object.keys(eq.tiles) as TileKey[]).find(
      (k) => eq.tiles[k].distance === 1 && eq.tiles[k].monster?.alive
    )!;
    eq.tiles[eqKey].monster!.strength = 6;
    eq.tiles[eqKey].monster!.loot = {
      type: 'weapon',
      weapon: { id: 'w_eq', name: 'Mace', atk: 2, tier: 2 },
    };
    eq.weapons = [
      { id: 'w1', name: 'Battleaxe', atk: 2, tier: 2 },
      { id: 'w2', name: 'Mace', atk: 2, tier: 2 },
    ];
    expect(willAutoTakeLoot(eq, eq.tiles[eqKey].monster!.loot)).toBe('drop');
    eq = openCombat(eq, eqKey);
    eq = rollCombat(eq, fixedRng(dieVal(6), dieVal(6)));
    eq = closeCombat(eq);
    expect(eq.tiles[eqKey].floorLoot.length).toBe(1);
    const prevTreasure = eq.treasure;
    eq = salvageFloorLoot(eq, eqKey, 0);
    expect(eq.treasure).toBe(prevTreasure + SALVAGE_VALUE);

    // 4. autoUpgradeWeapons: false -> [1, 1] + +2 drop stays on floor; pickUpFloorLoot opens swap
    let off = createInitialState(12345, { autoUpgradeWeapons: false });
    const offKey = (Object.keys(off.tiles) as TileKey[]).find(
      (k) => off.tiles[k].distance === 1 && off.tiles[k].monster?.alive
    )!;
    off.tiles[offKey].monster!.strength = 6;
    off.tiles[offKey].monster!.loot = {
      type: 'weapon',
      weapon: { id: 'w_off', name: 'Battleaxe', atk: 2, tier: 2 },
    };
    off.weapons = [
      { id: 'w1', name: 'Dagger', atk: 1, tier: 1 },
      { id: 'w2', name: 'Shortsword', atk: 1, tier: 1 },
    ];
    expect(willAutoTakeLoot(off, off.tiles[offKey].monster!.loot)).toBe('drop');
    off = openCombat(off, offKey);
    off = rollCombat(off, fixedRng(dieVal(6), dieVal(6)));
    off = closeCombat(off);
    expect(off.weapons.map((w) => w.atk)).toEqual([1, 1]);
    expect(off.tiles[offKey].floorLoot.length).toBe(1);
    off = pickUpFloorLoot(off, offKey, 0);
    expect(off.modal.type).toBe('loot_swap');
  });

  it('opens a locked chest without auto-modal on arrival and spends 1 key', () => {
    let state = createInitialState(12345);
    const chestKey = (Object.keys(state.tiles) as TileKey[]).find((k) => state.tiles[k].chest)!;
    state.tiles[chestKey].revealed = true;
    state.keys = 1;
    state = moveToSafeTile({ ...state, heroKey: chestKey }, chestKey);
    expect(state.modal.type).toBe('none');
    state = openChestModal(state);
    expect(state.modal.type).toBe('chest');
    state = openChestChoice(state, 'trinket');
    expect(state.keys).toBe(0);
    expect(state.trinkets.length).toBe(1);
    expect(state.tiles[chestKey].chest?.opened).toBe(true);
    expect(state.stats.chestsOpened).toBe(1);
  });

  it('headless simulator completes 30 runs cleanly across cautious & rush bots', () => {
    const seeds = Array.from({ length: 30 }, (_, i) => 5000 + i);
    const cautious = runSimulationBatch(seeds, 'cautious');
    const rush = runSimulationBatch(seeds, 'rush');
    expect(cautious.runs).toBe(30);
    expect(rush.runs).toBe(30);
    expect(cautious.timeouts).toBe(0);
    expect(rush.timeouts).toBe(0);
    expect(cautious.bossSpottedPct).toBeGreaterThan(0.8);
    expect(rush.bossSpottedPct).toBeGreaterThan(0.8);
  });
});
