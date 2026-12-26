import { SCROLL_DEFS } from './content';
import {
  acceptCombatResult,
  advanceGauntletStage,
  chooseBookSkill,
  closeCombat,
  countSeveredTethers,
  createInitialState,
  drinkFountain,
  equipOrSwapLoot,
  executeBanish,
  leaveLootOnFloor,
  moveToSafeTile,
  openBookModal,
  openChestChoice,
  openChestModal,
  openCombat,
  pickUpFloorLoot,
  rerollCombat,
  retryGauntletStage,
  rollCombat,
  salvageFloorLoot,
  salvageLoot,
  startBanishMode,
  toggleBloodPact,
  toggleCombatScroll,
  useMendScroll,
  warpThroughPortal,
} from './engine';
import { getBanishableMonsterKeys, getReachableMap, getWormholeTarget } from './movement';
import { calculateCombatOdds, getWeaponsAtk, isEcmBlockedMonster } from './odds';
import { mulberry32, type Rng } from './rng';
import {
  DIR_OFFSET,
  DIRECTIONS,
  ZONE_RANK,
  toTileKey,
  type GameState,
  type MonsterKind,
  type ScrollKind,
  type SkillId,
  type TileKey,
  type ZoneId,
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
  hazard_shielding: 7,
  twin_strike: 6,
  shadowstep: 5,
};

function classifyMonsterDeath(kind: MonsterKind): DeathCause {
  if (kind === 'boss') return 'boss';
  if (kind === 'golem' || kind === 'shadow_knight' || kind === 'gravity_shear') return 'elite';
  if (kind === 'rat' || kind === 'spider') return 'early';
  return 'mid';
}

function scrollKeepScore(kind: ScrollKind): number {
  switch (kind) {
    case 'graviton':
      return 4;
    case 'frost':
    case 'charm':
      return 3;
    case 'banish':
      return 2.5;
    case 'firebolt':
    case 'mend':
      return 2;
  }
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
  roomsToMountains: number | null;
  roomsToLava: number | null;
  roomsToBossSpot: number | null;
  bossSpotted: boolean;
  bossFought: boolean;
  tethersSevered: number;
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
  reachedMountainsPct: number;
  avgRoomsToMountains: number;
  reachedLavaPct: number;
  avgRoomsToLava: number;
  bossSpottedPct: number;
  avgRoomsToBossSpot: number;
  bossFoughtPct: number;
  bossKillRateWhenFought: number;
  avgTethersSevered: number;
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

function countVisited(state: GameState): number {
  let c = 0;
  for (const t of Object.values(state.tiles)) {
    if (t.visited) c += 1;
  }
  return c;
}

function canTakeForwardPortal(profile: BotProfile, currentAtk: number, destZone: ZoneId): boolean {
  if (destZone === 'mid') {
    if (profile === 'rush') return true;
    if (profile === 'balanced') return currentAtk >= 2;
    return currentAtk >= 3;
  }
  if (destZone === 'core') {
    if (profile === 'rush') return currentAtk >= 2;
    if (profile === 'balanced') return currentAtk >= 4;
    return currentAtk >= 5;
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
    return openChestChoice(state, 'trinket');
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
      const incomingScore = scrollKeepScore(pending.loot.scroll.kind);
      let worstIdx = 0;
      for (let i = 1; i < state.scrolls.length; i++) {
        if (scrollKeepScore(state.scrolls[i].kind) < scrollKeepScore(state.scrolls[worstIdx].kind)) {
          worstIdx = i;
        }
      }
      if (state.scrolls.length > 0 && scrollKeepScore(state.scrolls[worstIdx].kind) < incomingScore) {
        return equipOrSwapLoot(state, worstIdx);
      }
      return salvageLoot(state);
    }
    return leaveLootOnFloor(state);
  }
  return state;
}

function prepareCombatBuffs(state: GameState, useAllBuffs: boolean): GameState {
  let next = state;
  if (!next.combat || next.combat.phase !== 'preview') return next;
  const mTile = next.tiles[next.combat.monsterKey];
  const monster = mTile?.monster;
  if (!monster) return next;

  // Never waste combat buffs on a Cosmic Hazard when Hazard Shielding makes it 0-Hull-risk
  const zeroRiskHazard = monster.isHazard && next.skills.includes('hazard_shielding');
  if (zeroRiskHazard) return next;

  const isBoss = monster.isBoss;
  const ecmBlocked = isEcmBlockedMonster(monster);
  const baseOdds = calculateCombatOdds({
    monster,
    weapons: next.weapons,
    selectedScrolls: [],
    skills: next.skills,
    trinkets: next.trinkets,
    bloodPact: false,
    secondWindUsed: Boolean(mTile.precisionRerollUsed),
  });

  // Max 1 +PWR consumable per roll; save biggest surge for Stage 3 Aperture when possible
  if (!ecmBlocked && (useAllBuffs || monster.strength >= 10)) {
    const damageScrolls = next.scrolls
      .filter((s) => Boolean(SCROLL_DEFS[s.kind].bonus))
      .sort((a, b) => (SCROLL_DEFS[b.kind].bonus ?? 0) - (SCROLL_DEFS[a.kind].bonus ?? 0));

    if (damageScrolls.length > 0) {
      if (isBoss && next.bossStage === 0) {
        // Stage 1 (Str 11): only use a weaker boost if odds < 70%, saving strongest for Stage 3
        if (baseOdds.winPct < 70) {
          const chosen = damageScrolls[damageScrolls.length - 1];
          next = toggleCombatScroll(next, chosen.id);
        }
      } else if (isBoss && next.bossStage === 1) {
        // Stage 2 (Str 13 Hazard): use boost if hp <= 3 or we have 2+ boosts, else save best for Stage 3
        if (baseOdds.winPct < 75 && (next.hp <= 3 || damageScrolls.length >= 2)) {
          const chosen =
            damageScrolls.length >= 2 ? damageScrolls[1] : damageScrolls[0];
          next = toggleCombatScroll(next, chosen.id);
        }
      } else if (isBoss && next.bossStage === 2) {
        // Stage 3 (Singularity Aperture): always fire strongest boost!
        next = toggleCombatScroll(next, damageScrolls[0].id);
      } else if (baseOdds.winPct < 82) {
        next = toggleCombatScroll(next, damageScrolls[0].id);
      }
    }
  }

  // Toggle Probability Core on tough fights / Harvester Stages 2-3
  const charms = next.scrolls.filter((s) => s.kind === 'charm');
  if (
    charms.length > 0 &&
    ((isBoss && (next.bossStage === 2 || (next.bossStage === 1 && next.hp <= 3) || charms.length >= 2)) ||
      (!isBoss && monster.strength >= 12 && baseOdds.winPct < 75))
  ) {
    next = toggleCombatScroll(next, charms[0].id);
  }

  // Toggle Reactor Bleed when helpful and safe
  if (next.skills.includes('blood_pact') && next.hp >= (isBoss ? 3 : 2)) {
    const selected = next.scrolls.filter((s) => next.combat!.selectedScrollIds.includes(s.id));
    const curOdds = calculateCombatOdds({
      monster,
      weapons: next.weapons,
      selectedScrolls: selected,
      skills: next.skills,
      trinkets: next.trinkets,
      bloodPact: false,
      secondWindUsed: Boolean(mTile.precisionRerollUsed),
    });
    if (curOdds.winPct < 78) {
      next = toggleBloodPact(next);
    }
  }

  return next;
}

function executeCombat(
  state: GameState,
  monsterKey: TileKey,
  useAllBuffs: boolean,
  combatRng: Rng
): { state: GameState; deathCause: DeathCause } {
  let next = openCombat(state, monsterKey);
  if (!next.combat) return { state, deathCause: 'none' };
  const mKind = next.tiles[monsterKey].monster!.kind;

  let stageGuard = 0;
  while (next.combat && next.phase === 'playing' && stageGuard < 14) {
    stageGuard += 1;
    next = prepareCombatBuffs(next, useAllBuffs);
    next = rollCombat(next, combatRng);

    let rerollGuard = 0;
    while (next.combat?.phase === 'await_reroll' && rerollGuard < 6) {
      rerollGuard += 1;
      const c = next.combat;
      const mTile = next.tiles[c.monsterKey];
      const monster = mTile?.monster;
      const zeroRiskHazard = Boolean(monster?.isHazard && next.skills.includes('hazard_shielding'));
      if (zeroRiskHazard) {
        next = acceptCombatResult(next);
        break;
      }
      if (next.skills.includes('second_wind') && !c.secondWindUsed && !mTile?.precisionRerollUsed) {
        next = rerollCombat(next, 'second_wind', combatRng);
      } else if (
        c.selectedScrollIds.some((id) => next.scrolls.find((s) => s.id === id)?.kind === 'charm')
      ) {
        next = rerollCombat(next, 'charm', combatRng);
      } else {
        next = acceptCombatResult(next);
      }
    }

    // Committed 3-Stage Harvester Gauntlet: press through in one go unless retreating to heal & restart
    if (next.phase === 'playing' && next.combat?.phase === 'resolved') {
      const m = next.tiles[next.combat.monsterKey]?.monster;
      if (m?.isBoss && m.alive) {
        const canHealNow =
          next.scrolls.some((s) => s.kind === 'mend') ||
          Object.values(next.tiles).some((t) => t.revealed && t.fountain?.active);
        const stageCleared =
          next.combat.gauntletStageCleared === 0 || next.combat.gauntletStageCleared === 1;

        // Only retreat (which resets to Stage 1!) if critically low on Hull AND a heal is available,
        // and not already standing at Stage 3 with a reasonable shot
        if (next.hp <= 2 && canHealNow && next.bossStage < 2) {
          break;
        }
        if (stageCleared) {
          next = advanceGauntletStage(next);
          continue;
        }
        // Non-fatal tie/block/breach inside committed Gauntlet: stay on the stage and press on!
        if (next.hp > 2 || !canHealNow || next.bossStage === 2) {
          next = retryGauntletStage(next);
          continue;
        }
      }
    }

    break;
  }

  const deathCause: DeathCause =
    next.phase === 'defeat' ? classifyMonsterDeath(mKind) : 'none';

  next = closeCombat(next);
  while (next.modal.type !== 'none') {
    next = resolveOpenModal(next);
  }
  return { state: next, deathCause };
}

/**
 * Pure zone-aware simulator: bots NEVER inspect hidden tile.distance or unrevealed bossKey.
 * They navigate strictly using revealed tile zones (Green Valley -> Gray Mountains -> Black Lava)
 * and visible open doorways.
 */
export function simulateRun(seed: number, profile: BotProfile): SimRunResult {
  const cfg = PROFILE_CONFIG[profile];
  const combatRng = mulberry32(seed * 31 + 7);
  let state = createInitialState(seed, { autoUpgradeWeapons: true });

  const innerBookKey = (Object.keys(state.tiles) as TileKey[]).find(
    (k) => state.tiles[k].book && state.tiles[k].zone === 'outer'
  );

  let turns = 0;
  const maxTurns = 300;
  let relaxBonus = 0;
  let bossFought = false;
  let deathCause: DeathCause = 'none';
  let roomsToMountains: number | null = null;
  let roomsToLava: number | null = null;
  let roomsToBossSpot: number | null = null;

  const trackMilestones = (st: GameState) => {
    const visited = countVisited(st);
    const heroZone = st.tiles[st.heroKey].zone;
    if (roomsToMountains === null && ZONE_RANK[heroZone] >= 1) {
      roomsToMountains = visited;
    }
    if (roomsToLava === null && ZONE_RANK[heroZone] >= 2) {
      roomsToLava = visited;
    }
    if (roomsToBossSpot === null && st.tiles[st.bossKey]?.revealed) {
      roomsToBossSpot = visited;
    }
  };

  trackMilestones(state);

  while (state.phase === 'playing' && turns < maxTurns) {
    turns += 1;
    trackMilestones(state);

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

    // 3. Pick up upgrades / salvage unwanted floor loot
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

    // 4. Heal with Mend or Fountain on current tile when hurt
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

    // 5. Walk to a revealed Fountain if hurt (even across portals!)
    if (state.hp <= cfg.fountainHpThreshold) {
      const fKey = safeKeys.find((k) => k !== state.heroKey && state.tiles[k].fountain?.active);
      if (fKey) {
        state = moveToSafeTile(state, fKey);
        continue;
      }
    }

    // 5b. Fly onto any unguarded unsevered Core Accretion Tether (e.g., after Subspace Jammer)
    const freeTetherKey = safeKeys.find(
      (k) => k !== state.heroKey && state.tiles[k].tether && !state.tiles[k].tether!.severed
    );
    if (freeTetherKey) {
      state = moveToSafeTile(state, freeTetherKey);
      continue;
    }

    // 6. Challenge revealed Harvester Gauntlet if ready (respecting 1 +PWR boost cap)
    if (monsterKeys.includes(state.bossKey)) {
      const bossTile = state.tiles[state.bossKey];
      const boss = bossTile.monster!;
      const bestBoost = state.scrolls
        .filter((s) => Boolean(SCROLL_DEFS[s.kind].bonus))
        .sort((a, b) => (SCROLL_DEFS[b.kind].bonus ?? 0) - (SCROLL_DEFS[a.kind].bonus ?? 0))[0];
      const charm = state.scrolls.find((s) => s.kind === 'charm');
      const previewBuffs = [bestBoost, charm].filter((x): x is NonNullable<typeof x> => Boolean(x));
      const bossOdds = calculateCombatOdds({
        monster: boss,
        weapons: state.weapons,
        selectedScrolls: previewBuffs,
        skills: state.skills,
        trinkets: state.trinkets,
        bloodPact: state.skills.includes('blood_pact') && state.hp >= 3,
        secondWindUsed: Boolean(bossTile.precisionRerollUsed),
      });
      const stage2Safe =
        state.bossStage === 1 && (state.skills.includes('hazard_shielding') || state.hp >= 4);
      const { severed } = countSeveredTethers(state.tiles);
      const cautiousWantsTether =
        profile === 'cautious' &&
        state.bossStage === 0 &&
        severed < 2 &&
        monsterKeys.some((k) => state.tiles[k].tether && !state.tiles[k].tether!.severed);
      const rushEarlyGo =
        profile === 'rush' && state.hp >= 3 && currentAtk >= 4 && bossOdds.winPct >= 30;
      const enoughForStage =
        state.bossStage === 0
          ? currentAtk >= (profile === 'rush' ? 4 : 5) && bossOdds.winPct >= cfg.bossThreshold - relaxBonus
          : stage2Safe || bossOdds.winPct >= cfg.bossThreshold - relaxBonus;
      if (!cautiousWantsTether && (enoughForStage || rushEarlyGo)) {
        bossFought = true;
        const res = executeCombat(state, state.bossKey, true, combatRng);
        state = res.state;
        deathCause = res.deathCause;
        relaxBonus = 0;
        continue;
      }
    }

    // Highest zone currently visible to the player on any revealed tile
    const maxRevealedZoneRank = Math.max(
      ...Object.values(state.tiles)
        .filter((t) => t.revealed)
        .map((t) => ZONE_RANK[t.zone])
    );

    // 7. Read a reachable unread Book (preferring same/higher zone, rush skips lower-zone backtrack)
    if (cfg.preferBooks) {
      const bookCandidates = safeKeys
        .filter((k) => k !== state.heroKey && state.tiles[k].book && !state.tiles[k].book!.read)
        .filter(
          (k) =>
            profile !== 'rush' ||
            ZONE_RANK[state.tiles[k].zone] >= ZONE_RANK[curTile.zone] ||
            reachable.safePaths[k].length <= 3
        )
        .sort((a, b) => reachable.safePaths[a].length - reachable.safePaths[b].length);
      if (bookCandidates.length > 0) {
        state = moveToSafeTile(state, bookCandidates[0]);
        continue;
      }
    }

    // 8. Open a reachable Chest when holding a Key
    if (cfg.preferChests && state.keys > 0) {
      const chestCandidates = safeKeys
        .filter((k) => k !== state.heroKey && state.tiles[k].chest && !state.tiles[k].chest!.opened)
        .sort((a, b) => reachable.safePaths[a].length - reachable.safePaths[b].length);
      if (chestCandidates.length > 0) {
        state = moveToSafeTile(state, chestCandidates[0]);
        continue;
      }
    }

    // 8b. 2-pair wormhole leap (α -> α into Mid, β -> β into Core)
    if (curTile.portal) {
      const forwardDest = getWormholeTarget(state.tiles, curTile.key);
      if (
        forwardDest &&
        !forwardDest.activated &&
        ZONE_RANK[forwardDest.zone] > ZONE_RANK[curTile.zone] &&
        canTakeForwardPortal(profile, currentAtk, forwardDest.zone)
      ) {
        state = warpThroughPortal(state, forwardDest.key);
        relaxBonus = 0;
        continue;
      }
    } else {
      const readyPortalKey = safeKeys.find((k) => {
        if (k === state.heroKey || !state.tiles[k].portal) return false;
        const dest = getWormholeTarget(state.tiles, k);
        return Boolean(
          dest &&
            !dest.activated &&
            ZONE_RANK[dest.zone] > ZONE_RANK[state.tiles[k].zone] &&
            canTakeForwardPortal(profile, currentAtk, dest.zone)
        );
      });
      if (readyPortalKey) {
        state = moveToSafeTile(state, readyPortalKey);
        relaxBonus = 0;
        continue;
      }
    }

    // 8c. Banish tough non-boss blockers (gives up loot to clear path / save HP)
    if (state.scrolls.some((s) => s.kind === 'banish')) {
      const banishable = getBanishableMonsterKeys(state.tiles)
        .filter((k) => hasUnrevealedDoor(state, k) || monsterKeys.includes(k))
        .map((k) => {
          const t = state.tiles[k];
          const m = t.monster!;
          const odds = calculateCombatOdds({
            monster: m,
            weapons: state.weapons,
            selectedScrolls: [],
            skills: state.skills,
            trinkets: state.trinkets,
            bloodPact: false,
          });
          return {
            key: k,
            strength: m.strength,
            zoneRank: ZONE_RANK[t.zone],
            winPct: odds.winPct,
            hasDoor: hasUnrevealedDoor(state, k),
          };
        })
        .filter(
          (c) =>
            c.strength >= 12 ||
            (c.winPct < 45 && c.zoneRank >= 1 && c.hasDoor)
        )
        .sort((a, b) => {
          if (b.strength !== a.strength) return b.strength - a.strength;
          if (a.hasDoor !== b.hasDoor) return a.hasDoor ? -1 : 1;
          return a.winPct - b.winPct;
        });
      if (banishable.length > 0) {
        state = executeBanish(startBanishMode(state), banishable[0].key);
        relaxBonus = 0;
        continue;
      }
    }

    const exploreKeys = safeKeys.filter((k) => k !== state.heroKey && !state.tiles[k].visited);

    // 9. Pure zone-color wayfinding (Green -> Gray -> Black)
    if (profile === 'rush') {
      // Strongly prefer unvisited safe rooms in the HIGHEST revealed zone with unrevealed doors
      const frontier = exploreKeys
        .filter((k) => hasUnrevealedDoor(state, k) || state.tiles[k].book || state.tiles[k].portal)
        .sort((a, b) => {
          const zDiff = ZONE_RANK[state.tiles[b].zone] - ZONE_RANK[state.tiles[a].zone];
          if (zDiff !== 0) return zDiff;
          return reachable.safePaths[a].length - reachable.safePaths[b].length;
        });

      const bestFrontier = frontier[0];
      const frontierInHighestZone =
        bestFrontier && ZONE_RANK[state.tiles[bestFrontier].zone] >= maxRevealedZoneRank;

      if (frontierInHighestZone && !monsterKeys.includes(state.bossKey)) {
        state = moveToSafeTile(state, bestFrontier);
        relaxBonus = 0;
        continue;
      }

      // If no safe frontier in highest zone yet, try breaking through a monster in highest zone
      const zoneFights = monsterKeys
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
          return {
            key: k,
            zoneRank: ZONE_RANK[state.tiles[k].zone],
            winPct: odds.winPct,
            hasDoor: hasUnrevealedDoor(state, k),
          };
        })
        .sort((a, b) => {
          if (a.zoneRank !== b.zoneRank) return b.zoneRank - a.zoneRank;
          if (a.hasDoor !== b.hasDoor) return a.hasDoor ? -1 : 1;
          return b.winPct - a.winPct;
        });

      const topRushFight = zoneFights.find(
        (c) =>
          c.winPct >= cfg.fightThreshold - relaxBonus &&
          (c.zoneRank >= maxRevealedZoneRank - 1 || currentAtk < 4)
      );

      if (topRushFight && (!bestFrontier || !frontierInHighestZone)) {
        const res = executeCombat(state, topRushFight.key, false, combatRng);
        state = res.state;
        deathCause = res.deathCause;
        relaxBonus = 0;
        continue;
      }

      if (bestFrontier) {
        state = moveToSafeTile(state, bestFrontier);
        relaxBonus = 0;
        continue;
      }
    } else if (profile === 'balanced') {
      // Balanced moves forward through zones naturally (prefers zone >= current zone with doors)
      const forwardExplore = exploreKeys
        .filter((k) => ZONE_RANK[state.tiles[k].zone] >= ZONE_RANK[curTile.zone] || hasUnrevealedDoor(state, k))
        .sort((a, b) => {
          const zDiff = ZONE_RANK[state.tiles[b].zone] - ZONE_RANK[state.tiles[a].zone];
          if (zDiff !== 0) return zDiff;
          return reachable.safePaths[a].length - reachable.safePaths[b].length;
        });
      if (forwardExplore.length > 0 && currentAtk >= 2) {
        state = moveToSafeTile(state, forwardExplore[0]);
        relaxBonus = 0;
        continue;
      }
      if (exploreKeys.length > 0) {
        exploreKeys.sort((a, b) => reachable.safePaths[a].length - reachable.safePaths[b].length);
        state = moveToSafeTile(state, exploreKeys[0]);
        relaxBonus = 0;
        continue;
      }
    } else {
      // Cautious clears nearest unvisited rooms first (thorough gearing before pushing Lava)
      if (exploreKeys.length > 0) {
        exploreKeys.sort((a, b) => {
          const zDiff = ZONE_RANK[state.tiles[a].zone] - ZONE_RANK[state.tiles[b].zone];
          if (zDiff !== 0) return zDiff;
          return reachable.safePaths[a].length - reachable.safePaths[b].length;
        });
        state = moveToSafeTile(state, exploreKeys[0]);
        relaxBonus = 0;
        continue;
      }
    }

    // 10. Fight best reachable non-boss monster above threshold
    const fightCandidates = monsterKeys
      .filter((k) => k !== state.bossKey)
      .map((k) => {
        const t = state.tiles[k];
        const m = t.monster!;
        const odds = calculateCombatOdds({
          monster: m,
          weapons: state.weapons,
          selectedScrolls: [],
          skills: state.skills,
          trinkets: state.trinkets,
          bloodPact: false,
          secondWindUsed: Boolean(t.precisionRerollUsed),
        });
        let value = odds.winPct;
        // Hazard Shielding makes Cosmic Hazards zero-Hull-risk!
        if (m.isHazard && state.skills.includes('hazard_shielding')) value = Math.max(value, 85);
        if (profile !== 'cautious') {
          value += ZONE_RANK[t.zone] * 10;
          if (hasUnrevealedDoor(state, k)) value += 8;
        }
        if (m.kind === 'jailer' && state.keys === 0 && cfg.preferChests) value += 12;
        // Cautious & Balanced prioritize revealed Core Accretion Tethers to weaken Aperture
        if (t.tether && !t.tether.severed && profile !== 'rush') {
          value += profile === 'cautious' ? 22 : 12;
        }
        return { key: k, winPct: m.isHazard && state.skills.includes('hazard_shielding') ? 100 : odds.winPct, value };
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

    // 11. Fallback explore any remaining unvisited safe tile
    if (exploreKeys.length > 0) {
      exploreKeys.sort((a, b) => reachable.safePaths[a].length - reachable.safePaths[b].length);
      state = moveToSafeTile(state, exploreKeys[0]);
      relaxBonus = 0;
      continue;
    }

    // 12. Relax thresholds if blocked
    if (fightCandidates.length > 0 || monsterKeys.includes(state.bossKey)) {
      relaxBonus += 15;
      if (relaxBonus > 60) {
        if (fightCandidates.length > 0 && state.scrolls.some((s) => s.kind === 'banish')) {
          state = executeBanish(startBanishMode(state), fightCandidates[0].key);
          relaxBonus = 0;
          continue;
        }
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

  trackMilestones(state);
  const roomsVisited = countVisited(state);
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
    roomsToMountains,
    roomsToLava,
    roomsToBossSpot,
    bossSpotted,
    bossFought,
    tethersSevered: countSeveredTethers(state.tiles).severed,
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
  const mtnsList = results.filter((r) => r.roomsToMountains !== null);
  const lavaList = results.filter((r) => r.roomsToLava !== null);
  const bossSpotList = results.filter((r) => r.roomsToBossSpot !== null);
  const timeouts = results.filter((r) => r.timedOut).length;

  const avg = (arr: number[]) => (arr.length === 0 ? 0 : arr.reduce((a, b) => a + b, 0) / arr.length);

  const deathBreakdown = { early: 0, mid: 0, elite: 0, boss: 0 };
  for (const r of results) {
    if (r.deathCause !== 'none') deathBreakdown[r.deathCause] += 1;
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
    reachedMountainsPct: results.length > 0 ? mtnsList.length / results.length : 0,
    avgRoomsToMountains: avg(mtnsList.map((r) => r.roomsToMountains!)),
    reachedLavaPct: results.length > 0 ? lavaList.length / results.length : 0,
    avgRoomsToLava: avg(lavaList.map((r) => r.roomsToLava!)),
    bossSpottedPct: results.length > 0 ? bossSpotList.length / results.length : 0,
    avgRoomsToBossSpot: avg(bossSpotList.map((r) => r.roomsToBossSpot!)),
    bossFoughtPct: results.length > 0 ? bossFoughtList.length / results.length : 0,
    bossKillRateWhenFought:
      bossFoughtList.length > 0 ? winsList.length / bossFoughtList.length : 0,
    avgTethersSevered: avg(results.map((r) => r.tethersSevered)),
    avgChestsOpened: avg(results.map((r) => r.chestsOpened)),
    avgFountainsUsed: avg(results.map((r) => r.fountainsUsed)),
    avgMonstersSlain: avg(results.map((r) => r.monstersSlain)),
    deathBreakdown,
    skillStats,
  };
}
