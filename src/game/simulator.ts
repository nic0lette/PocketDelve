import {
  acceptCombatResult,
  chooseBookSkill,
  closeCombat,
  createInitialState,
  drinkFountain,
  equipOrSwapLoot,
  leaveLootOnFloor,
  moveToSafeTile,
  openBookModal,
  openChestChoice,
  openChestModal,
  openCombat,
  pickUpFloorLoot,
  rerollCombat,
  rollCombat,
  salvageFloorLoot,
  salvageLoot,
  toggleBloodPact,
  toggleCombatScroll,
  useMendScroll,
} from './engine';
import { getReachableMap } from './movement';
import { calculateCombatOdds, getWeaponsAtk } from './odds';
import { mulberry32, type Rng } from './rng';
import {
  DIR_OFFSET,
  DIRECTIONS,
  toTileKey,
  type GameState,
  type MonsterKind,
  type SkillId,
  type TileKey,
  type TrinketId,
} from './types';

export type BotProfile = 'cautious' | 'balanced' | 'rush';
export type DeathCause = 'none' | 'early' | 'mid' | 'elite' | 'boss';

interface ProfileConfig {
  bossThreshold: number;
  fightThreshold: number;
  fountainHpThreshold: number;
  preferBooks: boolean;
  preferChests: boolean;
}

const PROFILE_CONFIG: Record<BotProfile, ProfileConfig> = {
  cautious: {
    bossThreshold: 65,
    fightThreshold: 65,
    fountainHpThreshold: 3,
    preferBooks: true,
    preferChests: true,
  },
  balanced: {
    bossThreshold: 48,
    fightThreshold: 55,
    fountainHpThreshold: 2,
    preferBooks: true,
    preferChests: true,
  },
  rush: {
    bossThreshold: 38,
    fightThreshold: 50,
    fountainHpThreshold: 2,
    preferBooks: true,
    preferChests: false,
  },
};

const SKILL_PRIORITY: Record<SkillId, number> = {
  second_wind: 10,
  loaded_die: 9,
  reroll_ones: 9,
  blood_pact: 8,
  spellweave: 8,
  tough_hide: 7,
  high_roller: 7,
  twin_strike: 6,
  stalemate_strike: 6,
  shadowstep: 5,
};

const TRINKET_PRIORITY: Record<TrinketId, number> = {
  dragonbane: 10,
  iron_buckler: 9,
  vampire_fang: 8,
  golden_compass: 7,
  scouts_lantern: 6,
  merchant_charm: 5,
};

function classifyMonsterDeath(kind: MonsterKind): DeathCause {
  if (kind === 'boss') return 'boss';
  if (kind === 'golem' || kind === 'shadow_knight') return 'elite';
  if (kind === 'rat' || kind === 'spider') return 'early';
  return 'mid';
}

export interface SimRunResult {
  seed: number;
  profile: BotProfile;
  victory: boolean;
  timedOut: boolean;
  turns: number;
  roomsVisited: number;
  totalRooms: number;
  score: number;
  unvisitedBonus: number;
  booksRead: number;
  book1Found: boolean;
  bossSpotted: boolean;
  bossFought: boolean;
  deathCause: DeathCause;
  chestsOpened: number;
  fountainsUsed: number;
  monstersSlain: number;
  fightsLost: number;
  finalAtk: number;
  skills: SkillId[];
}

export interface SimBatchSummary {
  profile: BotProfile;
  runs: number;
  wins: number;
  winRate: number;
  timeouts: number;
  avgRoomsWin: number;
  avgRoomsAll: number;
  avgScoreWin: number;
  avgUnvisitedBonusWin: number;
  maxScoreWin: number;
  book1FoundPct: number;
  avgBooksRead: number;
  bossSpottedPct: number;
  bossFoughtPct: number;
  bossKillRateWhenFought: number;
  avgChestsOpened: number;
  avgFountainsUsed: number;
  avgMonstersSlain: number;
  deathBreakdown: { early: number; mid: number; elite: number; boss: number };
  skillStats: Array<{ skill: SkillId; picks: number; wins: number; winRate: number }>;
}

function chooseBestSkill(options: SkillId[], state: GameState): SkillId {
  let best = options[0];
  let bestScore = -1;
  for (const id of options) {
    let s = SKILL_PRIORITY[id] ?? 5;
    if (id === 'tough_hide' && state.hp <= 3) s += 3;
    if (id === 'shadowstep' && state.skills.length === 0) s -= 1;
    if (s > bestScore) {
      bestScore = s;
      best = id;
    }
  }
  return best;
}

function hasUnrevealedDoor(state: GameState, tileKey: TileKey): boolean {
  const t = state.tiles[tileKey];
  if (!t) return false;
  for (const dir of DIRECTIONS) {
    if (!t.doors[dir]) continue;
    const nk = toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y);
    if (state.tiles[nk] && !state.tiles[nk].revealed) return true;
  }
  return false;
}

function resolveOpenModal(state: GameState): GameState {
  if (state.modal.type === 'book') {
    const book = state.tiles[state.modal.tileKey]?.book;
    if (!book || book.read) return state;
    return chooseBookSkill(state, chooseBestSkill(book.options, state));
  }
  if (state.modal.type === 'chest') {
    const chest = state.tiles[state.modal.tileKey]?.chest;
    if (!chest || chest.opened) return state;
    const currentAtk = getWeaponsAtk(state.weapons);
    const bundleWeapon = chest.bundle.weapon;
    if (
      bundleWeapon &&
      currentAtk < 5 &&
      (state.weapons.length < 2 || state.weapons.some((w) => w.atk < bundleWeapon.atk))
    ) {
      return openChestChoice(state, 'bundle');
    }
    const trinketRank = TRINKET_PRIORITY[chest.trinketId] ?? 5;
    if (trinketRank >= 7) {
      return openChestChoice(state, 'trinket');
    }
    return openChestChoice(state, currentAtk < 5 ? 'bundle' : 'trinket');
  }
  if (state.modal.type === 'loot_swap') {
    const { pending } = state.modal;
    if (pending.loot.type === 'weapon') {
      let worstIdx = 0;
      for (let i = 1; i < state.weapons.length; i++) {
        if (state.weapons[i].atk < state.weapons[worstIdx].atk) worstIdx = i;
      }
      if (state.weapons[worstIdx].atk < pending.loot.weapon.atk) {
        return equipOrSwapLoot(state, worstIdx);
      }
      return salvageLoot(state);
    }
    if (pending.loot.type === 'scroll') {
      return salvageLoot(state);
    }
    return leaveLootOnFloor(state);
  }
  return state;
}

function executeCombat(
  state: GameState,
  monsterKey: TileKey,
  useAllBuffs: boolean,
  combatRng: Rng
): { state: GameState; deathCause: DeathCause } {
  let next = openCombat(state, monsterKey);
  if (!next.combat) return { state, deathCause: 'none' };
  const monster = next.tiles[monsterKey].monster!;
  const mKind = monster.kind;

  if (useAllBuffs || monster.strength >= 9) {
    const damageScrolls = next.scrolls
      .filter((s) => s.kind === 'frost' || s.kind === 'firebolt')
      .sort((a, b) => (a.kind === 'frost' ? -1 : b.kind === 'frost' ? 1 : 0));
    for (const sc of damageScrolls) {
      const selected = next.scrolls.filter((s) => next.combat!.selectedScrollIds.includes(s.id));
      const curOdds = calculateCombatOdds({
        monster,
        weapons: next.weapons,
        selectedScrolls: selected,
        skills: next.skills,
        trinkets: next.trinkets,
        bloodPact: next.combat!.bloodPact,
      });
      if (curOdds.winPct >= 88 && !monster.isBoss) break;
      next = toggleCombatScroll(next, sc.id);
    }

    const charms = next.scrolls.filter((s) => s.kind === 'charm');
    if ((monster.isBoss || monster.strength >= 11) && charms.length > 0) {
      next = toggleCombatScroll(next, charms[0].id);
    }
  }

  if (next.skills.includes('blood_pact') && next.hp >= (monster.isBoss ? 3 : 2)) {
    const selected = next.scrolls.filter((s) => next.combat!.selectedScrollIds.includes(s.id));
    const curOdds = calculateCombatOdds({
      monster,
      weapons: next.weapons,
      selectedScrolls: selected,
      skills: next.skills,
      trinkets: next.trinkets,
      bloodPact: false,
    });
    if (curOdds.winPct < 80) {
      next = toggleBloodPact(next);
    }
  }

  next = rollCombat(next, combatRng);

  let rerollGuard = 0;
  while (next.combat?.phase === 'await_reroll' && rerollGuard < 6) {
    rerollGuard += 1;
    const c = next.combat;
    if (c.outcome === 'tie' && next.skills.includes('stalemate_strike') && !c.relentlessUsed) {
      next = rerollCombat(next, 'relentless', combatRng);
    } else if (next.skills.includes('second_wind') && !c.secondWindUsed) {
      next = rerollCombat(next, 'second_wind', combatRng);
    } else if (
      c.selectedScrollIds.some((id) => next.scrolls.find((s) => s.id === id)?.kind === 'charm')
    ) {
      next = rerollCombat(next, 'charm', combatRng);
    } else {
      next = acceptCombatResult(next);
    }
  }

  const deathCause: DeathCause =
    next.phase === 'defeat' ? classifyMonsterDeath(mKind) : 'none';

  next = closeCombat(next);
  while (next.modal.type !== 'none') {
    next = resolveOpenModal(next);
  }
  return { state: next, deathCause };
}

export function simulateRun(seed: number, profile: BotProfile): SimRunResult {
  const cfg = PROFILE_CONFIG[profile];
  const combatRng = mulberry32(seed * 31 + 7);
  let state = createInitialState(seed);

  const innerBookKey = (Object.keys(state.tiles) as TileKey[]).find(
    (k) => state.tiles[k].book && state.tiles[k].distance <= 2
  );

  let turns = 0;
  const maxTurns = 200;
  let relaxBonus = 0;
  let bossFought = false;
  let deathCause: DeathCause = 'none';

  while (state.phase === 'playing' && turns < maxTurns) {
    turns += 1;

    if (state.modal.type !== 'none') {
      state = resolveOpenModal(state);
      continue;
    }

    const curTile = state.tiles[state.heroKey];

    // 1. Read unread Book on current tile immediately
    if (curTile.book && !curTile.book.read) {
      state = openBookModal(state);
      state = resolveOpenModal(state);
      continue;
    }

    // 2. Open unopened Chest on current tile if holding a Key
    if (curTile.chest && !curTile.chest.opened && state.keys > 0) {
      state = openChestModal(state);
      state = resolveOpenModal(state);
      continue;
    }

    // 3. Pick up weapon upgrades or salvage worse weapons on current floor
    if (curTile.floorLoot.length > 0) {
      const loot = curTile.floorLoot[0];
      if (loot.type === 'weapon') {
        const worstAtk =
          state.weapons.length < 2 ? -1 : Math.min(...state.weapons.map((w) => w.atk));
        if (loot.weapon.atk > worstAtk) {
          state = pickUpFloorLoot(state, curTile.key, 0);
        } else {
          state = salvageFloorLoot(state, curTile.key, 0);
        }
        continue;
      }
      if (loot.type === 'scroll' && state.scrolls.length < state.scrollSlots) {
        state = pickUpFloorLoot(state, curTile.key, 0);
        continue;
      }
      if (loot.type === 'scroll') {
        state = salvageFloorLoot(state, curTile.key, 0);
        continue;
      }
      state = pickUpFloorLoot(state, curTile.key, 0);
      continue;
    }

    // 4. Heal with Mend or current Fountain when low HP
    if (state.hp <= 3 && state.scrolls.some((s) => s.kind === 'mend')) {
      state = useMendScroll(state);
      continue;
    }

    if (
      curTile.fountain?.active &&
      (state.hp <= cfg.fountainHpThreshold ||
        (state.trinkets.includes('iron_buckler') && !state.bucklerReady && state.hp < state.maxHp))
    ) {
      state = drinkFountain(state);
      continue;
    }

    const reachable = getReachableMap(state);
    const safeKeys = Object.keys(reachable.safePaths) as TileKey[];
    const monsterKeys = Object.keys(reachable.attackableMonsters) as TileKey[];
    const currentAtk = getWeaponsAtk(state.weapons);

    // 5. Walk to a revealed Fountain if hurt
    if (state.hp <= cfg.fountainHpThreshold) {
      const fKey = safeKeys.find((k) => k !== state.heroKey && state.tiles[k].fountain?.active);
      if (fKey) {
        state = moveToSafeTile(state, fKey);
        continue;
      }
    }

    // 6. Challenge the Boss once ready (including buffs)
    if (monsterKeys.includes(state.bossKey)) {
      const boss = state.tiles[state.bossKey].monster!;
      const buffs = state.scrolls.filter(
        (s) => s.kind === 'frost' || s.kind === 'firebolt' || s.kind === 'charm'
      );
      const bossOdds = calculateCombatOdds({
        monster: boss,
        weapons: state.weapons,
        selectedScrolls: buffs,
        skills: state.skills,
        trinkets: state.trinkets,
        bloodPact: state.skills.includes('blood_pact') && state.hp >= 3,
      });
      const rushEarlyGo =
        profile === 'rush' && state.hp >= 3 && currentAtk >= 4 && bossOdds.winPct >= 30;
      if (bossOdds.winPct >= cfg.bossThreshold - relaxBonus || rushEarlyGo) {
        bossFought = true;
        const res = executeCombat(state, state.bossKey, true, combatRng);
        state = res.state;
        deathCause = res.deathCause;
        relaxBonus = 0;
        continue;
      }
    }

    // 7. Go read a reachable unread Book
    if (cfg.preferBooks) {
      const bKey = safeKeys.find(
        (k) => k !== state.heroKey && state.tiles[k].book && !state.tiles[k].book!.read
      );
      if (bKey) {
        state = moveToSafeTile(state, bKey);
        continue;
      }
    }

    // 8. Go open a reachable Chest if holding a Key
    if (cfg.preferChests && state.keys > 0) {
      const cKey = safeKeys.find(
        (k) => k !== state.heroKey && state.tiles[k].chest && !state.tiles[k].chest!.opened
      );
      if (cKey) {
        state = moveToSafeTile(state, cKey);
        continue;
      }
    }

    const exploreKeys = safeKeys.filter((k) => k !== state.heroKey && !state.tiles[k].visited);

    // 9. Rush profile: push outward (highest distance from Start) toward Boss Lair, skipping side rooms
    if (profile === 'rush') {
      const outwardExplore = exploreKeys
        .filter((k) => hasUnrevealedDoor(state, k) || state.tiles[k].book || state.tiles[k].portal)
        .sort((a, b) => state.tiles[b].distance - state.tiles[a].distance);

      if (outwardExplore.length > 0 && !monsterKeys.includes(state.bossKey)) {
        state = moveToSafeTile(state, outwardExplore[0]);
        relaxBonus = 0;
        continue;
      }

      const needsUpgrade = currentAtk < 4 || state.scrolls.length < 2;
      const rushFights = monsterKeys
        .filter((k) => k !== state.bossKey)
        .map((k) => {
          const m = state.tiles[k].monster!;
          const odds = calculateCombatOdds({
            monster: m,
            weapons: state.weapons,
            selectedScrolls: [],
            skills: state.skills,
            trinkets: state.trinkets,
            bloodPact: false,
          });
          // Strongly prefer outward monsters that open path toward Boss
          return {
            key: k,
            dist: state.tiles[k].distance,
            winPct: odds.winPct,
            isUpgrade:
              m.loot.type === 'weapon' &&
              m.loot.weapon.atk >
                (state.weapons.length < 2 ? 0 : Math.min(...state.weapons.map((w) => w.atk))),
          };
        })
        .sort((a, b) => b.dist - a.dist || b.winPct - a.winPct);

      if (outwardExplore.length === 0 || needsUpgrade) {
        const target = rushFights.find(
          (c) =>
            c.winPct >= cfg.fightThreshold - relaxBonus &&
            (outwardExplore.length === 0 || c.isUpgrade || c.dist >= state.tiles[state.heroKey].distance)
        );
        if (target) {
          const res = executeCombat(state, target.key, false, combatRng);
          state = res.state;
          deathCause = res.deathCause;
          relaxBonus = 0;
          continue;
        }
      }

      if (outwardExplore.length > 0) {
        state = moveToSafeTile(state, outwardExplore[0]);
        relaxBonus = 0;
        continue;
      }
    } else {
      // Cautious & Balanced: explore nearest unvisited safe tile first
      if (exploreKeys.length > 0) {
        exploreKeys.sort((a, b) => reachable.safePaths[a].length - reachable.safePaths[b].length);
        state = moveToSafeTile(state, exploreKeys[0]);
        relaxBonus = 0;
        continue;
      }
    }

    // 10. Fight best reachable non-boss monster above threshold
    const fightCandidates = monsterKeys
      .filter((k) => k !== state.bossKey)
      .map((k) => {
        const m = state.tiles[k].monster!;
        const odds = calculateCombatOdds({
          monster: m,
          weapons: state.weapons,
          selectedScrolls: [],
          skills: state.skills,
          trinkets: state.trinkets,
          bloodPact: false,
        });
        let value = odds.winPct;
        if (m.kind === 'jailer' && state.keys === 0 && cfg.preferChests) value += 12;
        if (
          m.loot.type === 'weapon' &&
          m.loot.weapon.atk >
            (state.weapons.length < 2 ? 0 : Math.min(...state.weapons.map((w) => w.atk)))
        ) {
          value += 10;
        }
        return { key: k, winPct: odds.winPct, value };
      })
      .sort((a, b) => b.value - a.value);

    const bestFight = fightCandidates.find((c) => c.winPct >= cfg.fightThreshold - relaxBonus);
    if (bestFight) {
      const res = executeCombat(state, bestFight.key, false, combatRng);
      state = res.state;
      deathCause = res.deathCause;
      relaxBonus = 0;
      continue;
    }

    // 11. Explore any remaining unvisited safe room
    if (exploreKeys.length > 0) {
      exploreKeys.sort((a, b) => reachable.safePaths[a].length - reachable.safePaths[b].length);
      state = moveToSafeTile(state, exploreKeys[0]);
      relaxBonus = 0;
      continue;
    }

    // 12. Gradually relax thresholds if blocked
    if (fightCandidates.length > 0 || monsterKeys.includes(state.bossKey)) {
      relaxBonus += 15;
      if (relaxBonus > 60) {
        const target = fightCandidates[0]?.key ?? state.bossKey;
        if (target === state.bossKey) bossFought = true;
        const res = executeCombat(state, target, true, combatRng);
        state = res.state;
        deathCause = res.deathCause;
        relaxBonus = 0;
      }
      continue;
    }

    break;
  }

  const roomsVisited = Object.values(state.tiles).filter((t) => t.visited).length;
  const totalRooms = Object.keys(state.tiles).length;
  const book1Found = Boolean(innerBookKey && state.tiles[innerBookKey]?.visited);
  const bossSpotted = Boolean(state.tiles[state.bossKey]?.revealed);

  return {
    seed,
    profile,
    victory: state.phase === 'victory',
    timedOut: state.phase === 'playing',
    turns,
    roomsVisited,
    totalRooms,
    score: state.score?.total ?? 0,
    unvisitedBonus: state.score?.unvisitedRoomBonus ?? 0,
    booksRead: state.stats.booksRead,
    book1Found,
    bossSpotted,
    bossFought,
    deathCause,
    chestsOpened: state.stats.chestsOpened,
    fountainsUsed: state.stats.fountainsUsed,
    monstersSlain: state.stats.monstersSlain,
    fightsLost: state.stats.fightsLost,
    finalAtk: getWeaponsAtk(state.weapons),
    skills: state.skills,
  };
}

export function runSimulationBatch(seeds: number[], profile: BotProfile): SimBatchSummary {
  const results = seeds.map((s) => simulateRun(s, profile));
  const winsList = results.filter((r) => r.victory);
  const bossFoughtList = results.filter((r) => r.bossFought);
  const timeouts = results.filter((r) => r.timedOut).length;

  const avg = (arr: number[]) => (arr.length === 0 ? 0 : arr.reduce((a, b) => a + b, 0) / arr.length);

  const deathBreakdown = { early: 0, mid: 0, elite: 0, boss: 0 };
  for (const r of results) {
    if (r.deathCause !== 'none') {
      deathBreakdown[r.deathCause] += 1;
    }
  }

  const skillMap = new Map<SkillId, { picks: number; wins: number }>();
  for (const r of results) {
    for (const sk of r.skills) {
      const entry = skillMap.get(sk) ?? { picks: 0, wins: 0 };
      entry.picks += 1;
      if (r.victory) entry.wins += 1;
      skillMap.set(sk, entry);
    }
  }

  const skillStats = Array.from(skillMap.entries())
    .map(([skill, v]) => ({
      skill,
      picks: v.picks,
      wins: v.wins,
      winRate: v.picks > 0 ? v.wins / v.picks : 0,
    }))
    .sort((a, b) => b.winRate - a.winRate);

  return {
    profile,
    runs: results.length,
    wins: winsList.length,
    winRate: results.length > 0 ? winsList.length / results.length : 0,
    timeouts,
    avgRoomsWin: avg(winsList.map((r) => r.roomsVisited)),
    avgRoomsAll: avg(results.map((r) => r.roomsVisited)),
    avgScoreWin: avg(winsList.map((r) => r.score)),
    avgUnvisitedBonusWin: avg(winsList.map((r) => r.unvisitedBonus)),
    maxScoreWin: winsList.length > 0 ? Math.max(...winsList.map((r) => r.score)) : 0,
    book1FoundPct: avg(results.map((r) => (r.book1Found ? 1 : 0))),
    avgBooksRead: avg(results.map((r) => r.booksRead)),
    bossSpottedPct: avg(results.map((r) => (r.bossSpotted ? 1 : 0))),
    bossFoughtPct: avg(results.map((r) => (r.bossFought ? 1 : 0))),
    bossKillRateWhenFought:
      bossFoughtList.length > 0 ? winsList.length / bossFoughtList.length : 0,
    avgChestsOpened: avg(results.map((r) => r.chestsOpened)),
    avgFountainsUsed: avg(results.map((r) => r.fountainsUsed)),
    avgMonstersSlain: avg(results.map((r) => r.monstersSlain)),
    deathBreakdown,
    skillStats,
  };
}
