import {
  BOSS_SCORE_BONUS,
  CHEST_SCORE_BONUS,
  MERCHANT_SALVAGE_VALUE,
  REMAINING_HP_BONUS,
  SALVAGE_VALUE,
  SCROLL_DEFS,
  SKILL_DEFS,
  TRINKET_DEFS,
  UNVISITED_ROOM_BONUS,
  UNUSED_FOUNTAIN_BONUS,
  describeLoot,
  makeScroll,
} from './content';
import { generateDungeon } from './generator';
import {
  computeRevealedTiles,
  getBanishableMonsterKeys,
  getReachableMap,
  getSightDepth,
  getWormholeTarget,
} from './movement';
import { calculateBaseBonus } from './odds';
import { randomSeed, type Rng } from './rng';
import {
  DIR_OFFSET,
  DIRECTIONS,
  toTileKey,
  type ActiveCombat,
  type GameSettings,
  type GameState,
  type LootDrop,
  type PendingLoot,
  type PersistedStats,
  type ScoreBreakdown,
  type SkillId,
  type Tile,
  type TileKey,
  type TrinketId,
  type Weapon,
  type ZoneId,
} from './types';

const STATS_STORAGE_KEY = 'horizon_run_stats_v1';
const SETTINGS_STORAGE_KEY = 'horizon_run_settings_v1';
const ACTIVE_RUN_STORAGE_KEY = 'horizon_run_active_v1';

const ZONE_NAMES: Record<ZoneId, string> = {
  outer: 'Outer Rim',
  mid: 'Mid Rim',
  core: 'Galactic Core',
};

export function defaultSettings(): GameSettings {
  return { autoUpgradeWeapons: true, showExactOdds: false, soundEnabled: true };
}

export function loadSettings(): GameSettings {
  try {
    if (typeof window === 'undefined') return defaultSettings();
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return defaultSettings();
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      autoUpgradeWeapons:
        typeof parsed.autoUpgradeWeapons === 'boolean' ? parsed.autoUpgradeWeapons : true,
      showExactOdds: typeof parsed.showExactOdds === 'boolean' ? parsed.showExactOdds : false,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
    };
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

export function setAutoUpgradeWeapons(state: GameState, enabled: boolean): GameState {
  const cur = loadSettings();
  saveSettings({ ...cur, autoUpgradeWeapons: enabled });
  return { ...state, autoUpgradeWeapons: enabled };
}

export function setShowExactOdds(state: GameState, enabled: boolean): GameState {
  const cur = loadSettings();
  saveSettings({ ...cur, showExactOdds: enabled });
  return { ...state, showExactOdds: enabled };
}

export function setSoundSetting(enabled: boolean): GameSettings {
  const next = { ...loadSettings(), soundEnabled: enabled };
  saveSettings(next);
  return next;
}

export function findWeakestWeaponIndex(weapons: readonly Weapon[]): number {
  if (weapons.length === 0) return -1;
  let weakIdx = 0;
  for (let i = 1; i < weapons.length; i++) {
    if (weapons[i].atk < weapons[weakIdx].atk) {
      weakIdx = i;
    }
  }
  return weakIdx;
}

export function canAutoUpgradeWeapon(
  state: Pick<GameState, 'weapons' | 'autoUpgradeWeapons'>,
  weapon: Weapon
): boolean {
  if (!state.autoUpgradeWeapons || state.weapons.length < 2) return false;
  const weakIdx = findWeakestWeaponIndex(state.weapons);
  return weakIdx >= 0 && weapon.atk > state.weapons[weakIdx].atk;
}

export function willAutoTakeLoot(
  state: Pick<GameState, 'weapons' | 'scrolls' | 'scrollSlots' | 'autoUpgradeWeapons'>,
  loot: LootDrop
): 'take' | 'upgrade' | 'drop' {
  if (loot.type === 'key' || loot.type === 'treasure') return 'take';
  if (loot.type === 'weapon') {
    if (state.weapons.length < 2) return 'take';
    if (canAutoUpgradeWeapon(state, loot.weapon)) return 'upgrade';
    return 'drop';
  }
  if (state.scrolls.length < state.scrollSlots) return 'take';
  return 'drop';
}

export function getSalvageValue(state: Pick<GameState, 'trinkets'>): number {
  return state.trinkets.includes('merchant_charm') ? MERCHANT_SALVAGE_VALUE : SALVAGE_VALUE;
}

export function defaultPersistedStats(): PersistedStats {
  return { bestScore: 0, wins: 0, runs: 0, fewestRoomsWin: null };
}

export function loadPersistedStats(): PersistedStats {
  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return defaultPersistedStats();
    const parsed = JSON.parse(raw) as Partial<PersistedStats>;
    return {
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      wins: typeof parsed.wins === 'number' ? parsed.wins : 0,
      runs: typeof parsed.runs === 'number' ? parsed.runs : 0,
      fewestRoomsWin: typeof parsed.fewestRoomsWin === 'number' ? parsed.fewestRoomsWin : null,
    };
  } catch {
    return defaultPersistedStats();
  }
}

export function savePersistedStats(stats: PersistedStats): void {
  try {
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

export function recordRunResult(
  victory: boolean,
  scoreTotal: number,
  roomsVisited: number
): PersistedStats {
  const prev = loadPersistedStats();
  const next: PersistedStats = {
    runs: prev.runs + 1,
    wins: prev.wins + (victory ? 1 : 0),
    bestScore: victory ? Math.max(prev.bestScore, scoreTotal) : prev.bestScore,
    fewestRoomsWin: victory
      ? prev.fewestRoomsWin === null
        ? roomsVisited
        : Math.min(prev.fewestRoomsWin, roomsVisited)
      : prev.fewestRoomsWin,
  };
  savePersistedStats(next);
  return next;
}

export function clearActiveRun(): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(ACTIVE_RUN_STORAGE_KEY);
  } catch {
    // Ignore storage quota/privacy errors
  }
}

export function saveActiveRun(state: GameState): void {
  if (state.phase !== 'playing') {
    clearActiveRun();
    return;
  }
  try {
    if (typeof window === 'undefined') return;
    const sanitized: GameState = {
      ...state,
      toasts: [],
      banishMode: false,
      combat: state.combat
        ? {
            ...state.combat,
            phase: state.combat.phase === 'rolling' ? 'preview' : state.combat.phase,
          }
        : null,
    };
    window.localStorage.setItem(ACTIVE_RUN_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

export function loadActiveRun(): GameState | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(ACTIVE_RUN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState> | null;
    if (
      !parsed ||
      parsed.phase !== 'playing' ||
      typeof parsed.seed !== 'number' ||
      !parsed.tiles ||
      typeof parsed.tiles !== 'object' ||
      typeof parsed.heroKey !== 'string' ||
      typeof parsed.bossKey !== 'string' ||
      !(parsed.heroKey in parsed.tiles) ||
      !(parsed.bossKey in parsed.tiles) ||
      !Array.isArray(parsed.weapons) ||
      !Array.isArray(parsed.scrolls) ||
      !Array.isArray(parsed.skills)
    ) {
      return null;
    }
    const full = parsed as GameState;
    const savedSettings = loadSettings();
    return {
      ...full,
      showExactOdds:
        typeof full.showExactOdds === 'boolean' ? full.showExactOdds : savedSettings.showExactOdds,
      visitedOrder: Array.isArray(full.visitedOrder) ? full.visitedOrder : [full.heroKey],
      toasts: [],
      banishMode: false,
      combat: full.combat
        ? {
            ...full.combat,
            phase: full.combat.phase === 'rolling' ? 'preview' : full.combat.phase,
          }
        : null,
    };
  } catch {
    return null;
  }
}

function addToast(state: GameState, text: string, tone: 'info' | 'good' | 'warn' | 'bad' = 'info'): GameState {
  const toast = { id: state.nextToastId, text, tone };
  return {
    ...state,
    nextToastId: state.nextToastId + 1,
    toasts: [...state.toasts.slice(-2), toast],
  };
}

export function dismissToast(state: GameState, id: number): GameState {
  return { ...state, toasts: state.toasts.filter((t) => t.id !== id) };
}

function nextId(state: GameState): [GameState, string] {
  const id = `r_${state.nextItemId}`;
  return [{ ...state, nextItemId: state.nextItemId + 1 }, id];
}

function cloneTiles(tiles: Record<TileKey, Tile>): Record<TileKey, Tile> {
  const copy: Record<TileKey, Tile> = {};
  for (const k of Object.keys(tiles) as TileKey[]) {
    const t = tiles[k];
    copy[k] = {
      ...t,
      doors: { ...t.doors },
      monster: t.monster ? { ...t.monster } : undefined,
      fountain: t.fountain ? { ...t.fountain } : undefined,
      portal: t.portal ? { ...t.portal } : undefined,
      chest: t.chest ? { ...t.chest } : undefined,
      book: t.book ? { ...t.book, options: [...t.book.options] } : undefined,
      floorLoot: [...t.floorLoot],
    };
  }
  return copy;
}

function appendVisitedOrder(prev: readonly TileKey[] | undefined, key: TileKey): TileKey[] {
  const base = prev ? [...prev] : [];
  if (base[base.length - 1] !== key) {
    base.push(key);
  }
  return base;
}

function revealAround(
  tiles: Record<TileKey, Tile>,
  originKey: TileKey,
  sightDepth: number,
  phaseScanThroughThreats = false
): Record<TileKey, Tile> {
  const updated = cloneTiles(tiles);
  const revealedKeys = computeRevealedTiles(updated, originKey, sightDepth, phaseScanThroughThreats);
  for (const k of revealedKeys) {
    const t = updated[k];
    if (!t) continue;
    t.revealed = true;
    t.loneTerminus = false;
    // Lone-terminus rule: discovering a wormhole gate reveals ONLY the isolated terminus star
    // on the other side (no outgoing jumpgates or neighbors until the player actually jumps through).
    if (t.portal) {
      const twin = updated[t.portal.targetKey];
      if (twin && !twin.revealed) {
        twin.revealed = true;
        if (!twin.visited) {
          twin.loneTerminus = true;
        }
      }
    }
  }
  return updated;
}

export function createInitialState(seed?: number, settings?: Partial<GameSettings>): GameState {
  const actualSeed = seed ?? randomSeed();
  const persisted = loadSettings();
  const resolvedSettings = {
    autoUpgradeWeapons: settings?.autoUpgradeWeapons ?? persisted.autoUpgradeWeapons,
    showExactOdds: settings?.showExactOdds ?? persisted.showExactOdds,
  };
  const { tiles: generatedTiles, bossKey, macroName } = generateDungeon(actualSeed);
  const heroKey = toTileKey(0, 0);
  const revealedTiles = revealAround(generatedTiles, heroKey, 1, false);

  return {
    phase: 'playing',
    seed: actualSeed,
    macroName,
    hp: 5,
    maxHp: 5,
    weapons: [],
    scrolls: [],
    scrollSlots: 3,
    keys: 0,
    treasure: 0,
    skills: [],
    trinkets: [],
    bucklerReady: false,
    heroKey,
    bossKey,
    tiles: revealedTiles,
    combat: null,
    modal: { type: 'none' },
    pendingLootQueue: [],
    banishMode: false,
    autoUpgradeWeapons: resolvedSettings.autoUpgradeWeapons,
    showExactOdds: resolvedSettings.showExactOdds,
    visitedOrder: [heroKey],
    lastMovePath: [heroKey],
    lastMoveWasWarp: false,
    lastMoveId: 0,
    stats: {
      monstersSlain: 0,
      fountainsUsed: 0,
      chestsOpened: 0,
      booksRead: 0,
      fightsLost: 0,
      damageTaken: 0,
    },
    score: null,
    lastMessage: null,
    nextItemId: 1,
    toasts: [],
    nextToastId: 1,
  };
}

export function calculateScore(state: GameState): ScoreBreakdown {
  let unusedFountains = 0;
  let roomsVisited = 0;
  const keys = Object.keys(state.tiles) as TileKey[];
  const totalRooms = keys.length;

  for (const k of keys) {
    const t = state.tiles[k];
    if (t.visited) roomsVisited += 1;
    if (t.fountain?.active) unusedFountains += 1;
  }

  const bossBonus = state.phase === 'victory' ? BOSS_SCORE_BONUS : 0;
  const chestBonus = state.stats.chestsOpened * CHEST_SCORE_BONUS;
  const unusedFountainBonus = unusedFountains * UNUSED_FOUNTAIN_BONUS;
  const remainingHpBonus = state.hp * REMAINING_HP_BONUS;
  const unvisitedRoomBonus =
    state.phase === 'victory' ? Math.max(0, totalRooms - roomsVisited) * UNVISITED_ROOM_BONUS : 0;

  const total =
    bossBonus +
    state.treasure +
    chestBonus +
    unusedFountainBonus +
    remainingHpBonus +
    unvisitedRoomBonus;

  return {
    bossBonus,
    treasure: state.treasure,
    chestBonus,
    unusedFountainBonus,
    remainingHpBonus,
    unvisitedRoomBonus,
    roomsVisited,
    totalRooms,
    total,
  };
}

function landOnTile(
  state: GameState,
  targetKey: TileKey,
  options?: { suppressPortalToast?: boolean; movePath?: TileKey[]; wasWarp?: boolean }
): GameState {
  const hasShadowstep = state.skills.includes('shadowstep');
  const tiles = revealAround(state.tiles, targetKey, getSightDepth(state), hasShadowstep);
  const tile = tiles[targetKey];
  tile.visited = true;
  tile.revealed = true;
  tile.loneTerminus = false;

  const movePath = options?.movePath ?? [state.heroKey, targetKey];
  let visitedOrder = state.visitedOrder ? [...state.visitedOrder] : [state.heroKey];
  for (const stepKey of movePath) {
    visitedOrder = appendVisitedOrder(visitedOrder, stepKey);
  }
  visitedOrder = appendVisitedOrder(visitedOrder, targetKey);

  let next: GameState = {
    ...state,
    heroKey: targetKey,
    tiles,
    banishMode: false,
    visitedOrder,
    lastMovePath: movePath,
    lastMoveWasWarp: Boolean(options?.wasWarp),
    lastMoveId: (state.lastMoveId ?? 0) + 1,
  };

  if (tile.portal && !tile.portal.activated) {
    const updatedTiles = cloneTiles(next.tiles);
    updatedTiles[targetKey].portal!.activated = true;
    next = { ...next, tiles: updatedTiles };
    if (!options?.suppressPortalToast) {
      const target = getWormholeTarget(updatedTiles, targetKey);
      if (target && !target.activated) {
        next = addToast(
          next,
          `Wormhole ${tile.portal.label} active — terminus beacon locked in ${ZONE_NAMES[target.zone]}.`,
          'info'
        );
      } else {
        next = addToast(next, `Wormhole ${tile.portal.label} linked!`, 'info');
      }
    }
  }

  return next;
}

export function warpThroughPortal(state: GameState, destinationKey: TileKey): GameState {
  if (state.phase !== 'playing' || state.combat || state.modal.type !== 'none') return state;
  const curTile = state.tiles[state.heroKey];
  if (!curTile?.portal) return state;

  const dest = getWormholeTarget(state.tiles, state.heroKey);
  if (!dest || dest.key !== destinationKey) return state;

  const wasUnvisited = !dest.activated;
  const label = curTile.portal.label;

  let baseState: GameState = { ...state, banishMode: false };
  if (!curTile.portal.activated) {
    const tiles = cloneTiles(baseState.tiles);
    tiles[state.heroKey].portal!.activated = true;
    baseState = { ...baseState, tiles };
  }

  let next = landOnTile(baseState, destinationKey, {
    suppressPortalToast: true,
    movePath: [state.heroKey, destinationKey],
    wasWarp: true,
  });
  if (wasUnvisited) {
    next = addToast(next, `Warped through Wormhole ${label} → ${ZONE_NAMES[dest.zone]}!`, 'good');
  } else {
    next = addToast(next, `Warped to ${ZONE_NAMES[dest.zone]} (Wormhole ${label}).`, 'info');
  }
  return next;
}

export function moveToSafeTile(state: GameState, targetKey: TileKey): GameState {
  if (state.phase !== 'playing' || state.combat || state.modal.type !== 'none') return state;

  const { safePaths } = getReachableMap(state);
  const path = safePaths[targetKey];
  if (!path) return state;
  if (targetKey === state.heroKey) return state;

  return landOnTile(state, targetKey, { movePath: path, wasWarp: false });
}

export function startBanishMode(state: GameState): GameState {
  if (state.phase !== 'playing' || state.combat || state.modal.type !== 'none') return state;
  if (state.banishMode) return { ...state, banishMode: false };
  const hasBanish = state.scrolls.some((s) => s.kind === 'banish');
  if (!hasBanish) return state;
  if (getBanishableMonsterKeys(state.tiles).length === 0) {
    return addToast(state, 'No non-boss threats scanned to jam.', 'warn');
  }
  return { ...state, banishMode: true };
}

export function cancelBanishMode(state: GameState): GameState {
  if (!state.banishMode) return state;
  return { ...state, banishMode: false };
}

export function executeBanish(state: GameState, targetKey: TileKey): GameState {
  if (!state.banishMode) return state;
  const target = state.tiles[targetKey];
  if (!target || !target.revealed || target.loneTerminus || !target.monster?.alive) return state;
  if (target.monster.isBoss) {
    return addToast(state, 'The Schwarzschild Harvester ignores Subspace Jammer!', 'warn');
  }
  const idx = state.scrolls.findIndex((s) => s.kind === 'banish');
  if (idx === -1) return { ...state, banishMode: false };
  const scrolls = [...state.scrolls];
  scrolls.splice(idx, 1);
  const tiles = cloneTiles(state.tiles);
  tiles[targetKey].monster!.alive = false;
  return addToast(
    { ...state, scrolls, tiles, banishMode: false },
    `Dispersed ${target.monster.name}! (No loot)`,
    'info'
  );
}

export function useMendScroll(state: GameState): GameState {
  if (state.phase !== 'playing' || state.combat || state.modal.type !== 'none') return state;
  const idx = state.scrolls.findIndex((s) => s.kind === 'mend');
  if (idx === -1) return state;
  if (state.hp >= state.maxHp) {
    return addToast({ ...state, banishMode: false }, 'Hull already at full integrity.', 'warn');
  }
  const scrolls = [...state.scrolls];
  scrolls.splice(idx, 1);
  const healed = Math.min(2, state.maxHp - state.hp);
  return addToast(
    { ...state, scrolls, hp: state.hp + healed, banishMode: false },
    `Nanite Patch repaired +${healed} Hull.`,
    'good'
  );
}

export function hailUsedOutpost(state: GameState): GameState {
  if (state.phase !== 'playing' || state.combat || state.modal.type !== 'none') return state;
  const tile = state.tiles[state.heroKey];
  if (!tile?.fountain || tile.fountain.active) return state;
  return addToast({ ...state, banishMode: false }, '...zzzkshhh...', 'info');
}

export function dismissModal(state: GameState): GameState {
  if (state.modal.type === 'loot_swap') {
    return leaveLootOnFloor(state);
  }
  return { ...state, modal: { type: 'none' } };
}

export function openRulesModal(state: GameState): GameState {
  if (state.combat) return state;
  return { ...state, banishMode: false, modal: { type: 'rules' } };
}

export function drinkFountain(state: GameState): GameState {
  if (state.phase !== 'playing' || state.combat || state.modal.type !== 'none') return state;
  const tileKey = state.heroKey;
  const tile = state.tiles[tileKey];
  if (!tile?.fountain?.active) return state;

  const needsHeal = state.hp < state.maxHp;
  const needsBuckler = state.trinkets.includes('iron_buckler') && !state.bucklerReady;
  if (!needsHeal && !needsBuckler) return state;

  const tiles = cloneTiles(state.tiles);
  tiles[tileKey].fountain!.active = false;
  const healed = state.maxHp - state.hp;

  let next: GameState = {
    ...state,
    tiles,
    hp: state.maxHp,
    banishMode: false,
    bucklerReady: state.trinkets.includes('iron_buckler') ? true : state.bucklerReady,
    stats: { ...state.stats, fountainsUsed: state.stats.fountainsUsed + 1 },
  };
  const parts: string[] = [];
  if (healed > 0) parts.push(`Hull repaired +${healed}`);
  if (needsBuckler) parts.push('Deflector Shield recharged');
  parts.push('Break orbit — Xnyx sweep inbound.');
  next = addToast(next, parts.join(' • '), 'good');
  return next;
}

export function openChestModal(state: GameState): GameState {
  if (state.phase !== 'playing' || state.combat || state.modal.type !== 'none') return state;
  const tile = state.tiles[state.heroKey];
  if (!tile?.chest || tile.chest.opened || state.keys <= 0) return state;
  return { ...state, banishMode: false, modal: { type: 'chest', tileKey: state.heroKey } };
}

// ---------- Books of Knowledge ----------

export function openBookModal(state: GameState): GameState {
  if (state.phase !== 'playing' || state.combat || state.modal.type !== 'none') return state;
  const tile = state.tiles[state.heroKey];
  if (!tile?.book || tile.book.read) return state;
  return { ...state, banishMode: false, modal: { type: 'book', tileKey: state.heroKey } };
}

export function chooseBookSkill(state: GameState, skillId: SkillId): GameState {
  if (state.modal.type !== 'book') return state;
  const { tileKey } = state.modal;
  const tile = state.tiles[tileKey];
  if (!tile?.book || tile.book.read) return { ...state, modal: { type: 'none' } };
  if (!tile.book.options.includes(skillId)) return state;
  if (state.skills.includes(skillId)) return state;

  const tiles = cloneTiles(state.tiles);
  tiles[tileKey].book!.read = true;

  let next: GameState = {
    ...state,
    tiles,
    skills: [...state.skills, skillId],
    stats: { ...state.stats, booksRead: state.stats.booksRead + 1 },
    modal: { type: 'none' },
  };

  let overflowToOrbit = false;
  if (skillId === 'tough_hide') {
    const newMax = next.maxHp + 1;
    const newHp = Math.min(newMax, next.hp + 2);
    next = { ...next, maxHp: newMax, hp: newHp };
  } else if (skillId === 'spellweave') {
    let fId: string;
    let bId: string;
    [next, fId] = nextId(next);
    [next, bId] = nextId(next);
    const updatedScrollSlots = next.scrollSlots + 1;
    const scrolls = [...next.scrolls];
    const updatedTiles = cloneTiles(next.tiles);
    for (const s of [makeScroll('firebolt', fId), makeScroll('banish', bId)]) {
      if (scrolls.length < updatedScrollSlots) {
        scrolls.push(s);
      } else {
        updatedTiles[tileKey].floorLoot.push({ type: 'scroll', scroll: s });
        overflowToOrbit = true;
      }
    }
    next = { ...next, scrollSlots: updatedScrollSlots, scrolls, tiles: updatedTiles };
  } else if (skillId === 'shadowstep') {
    // Immediately phase-scan past living threats adjacent to any already-visited star
    const sightDepth = getSightDepth(next);
    let phaseTiles = next.tiles;
    for (const k of Object.keys(phaseTiles) as TileKey[]) {
      if (phaseTiles[k].visited) {
        phaseTiles = revealAround(phaseTiles, k, sightDepth, true);
      }
    }
    next = { ...next, tiles: phaseTiles };
  }

  return addToast(
    next,
    overflowToOrbit
      ? `Online: ${SKILL_DEFS[skillId].name} (extra consumable left in orbit)`
      : `Online: ${SKILL_DEFS[skillId].name}`,
    'good'
  );
}

// ---------- Loot Collection ----------

function grantLootQueue(state: GameState, items: PendingLoot[]): GameState {
  let next = state;
  const overflow: PendingLoot[] = [];

  for (const item of items) {
    const { loot } = item;
    if (loot.type === 'treasure') {
      next = { ...next, treasure: next.treasure + loot.amount };
      if (loot.amount > 0 && loot.amount < 500) {
        next = addToast(next, `+${loot.amount}◆ Salvage`, 'good');
      }
      continue;
    }

    if (loot.type === 'key') {
      const bonus = loot.treasure ?? 0;
      next = { ...next, keys: next.keys + 1, treasure: next.treasure + bonus };
      next = addToast(next, bonus ? `Encrypted Chart + ${bonus}◆!` : 'Got an Encrypted Chart!', 'good');
      continue;
    }

    if (loot.type === 'weapon') {
      if (loot.treasure) {
        next = { ...next, treasure: next.treasure + loot.treasure };
      }
      if (next.weapons.length < 2) {
        next = { ...next, weapons: [...next.weapons, loot.weapon] };
        next = addToast(
          next,
          loot.treasure
            ? `Equipped ${loot.weapon.name} (+${loot.weapon.atk}) + ${loot.treasure}◆`
            : `Equipped ${loot.weapon.name} (+${loot.weapon.atk})`,
          'good'
        );
      } else if (canAutoUpgradeWeapon(next, loot.weapon)) {
        const weakIdx = findWeakestWeaponIndex(next.weapons);
        const weapons = [...next.weapons];
        const dropped = weapons[weakIdx];
        weapons[weakIdx] = loot.weapon;
        const updatedTiles = cloneTiles(next.tiles);
        updatedTiles[item.tileKey].floorLoot.push({ type: 'weapon', weapon: dropped });
        next = addToast(
          { ...next, weapons, tiles: updatedTiles },
          `Equipped ${loot.weapon.name} (+${loot.weapon.atk}) · replaced ${dropped.name} (+${dropped.atk})`,
          'good'
        );
      } else {
        overflow.push({ ...item, loot: { type: 'weapon', weapon: loot.weapon } });
      }
      continue;
    }

    if (loot.type === 'scroll') {
      if (loot.treasure) {
        next = { ...next, treasure: next.treasure + loot.treasure };
      }
      if (next.scrolls.length < next.scrollSlots) {
        next = { ...next, scrolls: [...next.scrolls, loot.scroll] };
        const def = SCROLL_DEFS[loot.scroll.kind];
        next = addToast(next, `Picked up ${def.name} (${def.shortLabel})`, 'good');
      } else {
        overflow.push({ ...item, loot: { type: 'scroll', scroll: loot.scroll } });
      }
    }
  }

  if (overflow.length > 0) {
    const [first, ...rest] = overflow;
    return {
      ...next,
      modal: { type: 'loot_swap', pending: first, overflowQueue: rest },
    };
  }
  return { ...next, modal: { type: 'none' } };
}

function advanceOverflowQueue(state: GameState, rest: PendingLoot[]): GameState {
  if (rest.length === 0) return { ...state, modal: { type: 'none' } };
  const [nextItem, ...remaining] = rest;
  if (nextItem.loot.type === 'weapon' && state.weapons.length < 2) {
    return grantLootQueue({ ...state, modal: { type: 'none' } }, [nextItem, ...remaining]);
  }
  if (nextItem.loot.type === 'scroll' && state.scrolls.length < state.scrollSlots) {
    return grantLootQueue({ ...state, modal: { type: 'none' } }, [nextItem, ...remaining]);
  }
  return {
    ...state,
    modal: { type: 'loot_swap', pending: nextItem, overflowQueue: remaining },
  };
}

export function equipOrSwapLoot(state: GameState, slotIndex: number): GameState {
  if (state.modal.type !== 'loot_swap') return state;
  const { pending, overflowQueue } = state.modal;
  const tiles = cloneTiles(state.tiles);
  let next = state;

  if (pending.loot.type === 'weapon') {
    const weapons = [...state.weapons];
    const dropped = weapons[slotIndex];
    if (!dropped) return state;
    weapons[slotIndex] = pending.loot.weapon;
    tiles[pending.tileKey].floorLoot.push({ type: 'weapon', weapon: dropped });
    next = { ...next, weapons, tiles };
    next = addToast(next, `Swapped in ${pending.loot.weapon.name} (+${pending.loot.weapon.atk})`, 'good');
  } else if (pending.loot.type === 'scroll') {
    const scrolls = [...state.scrolls];
    const dropped = scrolls[slotIndex];
    if (!dropped) return state;
    scrolls[slotIndex] = pending.loot.scroll;
    tiles[pending.tileKey].floorLoot.push({ type: 'scroll', scroll: dropped });
    next = { ...next, scrolls, tiles };
    next = addToast(next, `Swapped in ${SCROLL_DEFS[pending.loot.scroll.kind].name}`, 'good');
  }

  return advanceOverflowQueue(next, overflowQueue);
}

export function salvageLoot(state: GameState): GameState {
  if (state.modal.type !== 'loot_swap') return state;
  const { pending, overflowQueue } = state.modal;
  const val = getSalvageValue(state);
  let next: GameState = {
    ...state,
    treasure: state.treasure + val,
  };
  next = addToast(next, `Salvaged ${describeLoot(pending.loot)} for +${val}◆`, 'good');
  return advanceOverflowQueue(next, overflowQueue);
}

export function leaveLootOnFloor(state: GameState): GameState {
  if (state.modal.type !== 'loot_swap') return state;
  const { pending, overflowQueue } = state.modal;
  const tiles = cloneTiles(state.tiles);
  tiles[pending.tileKey].floorLoot.push(pending.loot);
  const next = addToast({ ...state, tiles }, `Left ${describeLoot(pending.loot)} in orbit.`, 'info');
  return advanceOverflowQueue(next, overflowQueue);
}

export function pickUpFloorLoot(state: GameState, tileKey: TileKey, lootIndex: number): GameState {
  const tile = state.tiles[tileKey];
  if (!tile || !tile.floorLoot[lootIndex]) return state;
  const tiles = cloneTiles(state.tiles);
  const [loot] = tiles[tileKey].floorLoot.splice(lootIndex, 1);
  return grantLootQueue(
    { ...state, tiles, modal: { type: 'none' } },
    [{ tileKey, loot, source: 'floor', prompt: 'Found in orbit' }]
  );
}

export function salvageFloorLoot(state: GameState, tileKey: TileKey, lootIndex: number): GameState {
  const tile = state.tiles[tileKey];
  if (!tile || !tile.floorLoot[lootIndex]) return state;
  const tiles = cloneTiles(state.tiles);
  const [loot] = tiles[tileKey].floorLoot.splice(lootIndex, 1);
  const val = getSalvageValue(state);
  const next: GameState = {
    ...state,
    tiles,
    treasure: state.treasure + val,
  };
  return addToast(next, `Salvaged ${describeLoot(loot)} for +${val}◆`, 'good');
}

export function openChestChoice(state: GameState, choice: 'trinket' | 'bundle'): GameState {
  if (state.modal.type !== 'chest') return state;
  const { tileKey } = state.modal;
  const tile = state.tiles[tileKey];
  if (!tile?.chest || tile.chest.opened) return { ...state, modal: { type: 'none' } };
  if (state.keys <= 0) {
    return addToast(state, 'Need an Encrypted Chart! Clear a Xnyx Pathkeeper first.', 'warn');
  }

  const chest = tile.chest;
  const tiles = cloneTiles(state.tiles);
  tiles[tileKey].chest!.opened = true;

  let next: GameState = {
    ...state,
    keys: state.keys - 1,
    tiles,
    stats: { ...state.stats, chestsOpened: state.stats.chestsOpened + 1 },
    modal: { type: 'none' },
  };

  if (choice === 'trinket') {
    const trinketId: TrinketId = chest.trinketId;
    next = { ...next, trinkets: [...next.trinkets, trinketId] };
    const def = TRINKET_DEFS[trinketId];

    if (trinketId === 'iron_buckler') {
      next = { ...next, bucklerReady: true };
    } else if (trinketId === 'scouts_lantern') {
      next = {
        ...next,
        tiles: revealAround(next.tiles, next.heroKey, 2, next.skills.includes('shadowstep')),
      };
    } else if (trinketId === 'golden_compass') {
      const revealed = cloneTiles(next.tiles);
      for (const k of Object.keys(revealed) as TileKey[]) {
        const t = revealed[k];
        if ((t.chest || t.monster?.isBoss) && !t.revealed) {
          t.revealed = true;
          const hasRevealedNeighbor = DIRECTIONS.some((dir) => {
            if (!t.doors[dir]) return false;
            const nb = revealed[toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y)];
            return Boolean(nb && nb.revealed && !nb.loneTerminus);
          });
          if (!t.visited && !hasRevealedNeighbor) {
            t.loneTerminus = true;
          }
        }
      }
      next = { ...next, tiles: revealed, treasure: next.treasure + 100 };
    } else if (trinketId === 'merchant_charm') {
      next = { ...next, treasure: next.treasure + 150 };
    }

    return addToast(next, `Gained ${def.name}!`, 'good');
  }

  const items: PendingLoot[] = [];
  if (chest.bundle.treasure > 0) {
    items.push({
      tileKey,
      loot: { type: 'treasure', amount: chest.bundle.treasure },
      source: 'chest',
      prompt: 'Ruins Salvage',
    });
  }
  if (chest.bundle.weapon) {
    items.push({
      tileKey,
      loot: { type: 'weapon', weapon: chest.bundle.weapon },
      source: 'chest',
      prompt: "From First Ones' Ruins",
    });
  }
  if (chest.bundle.scrolls) {
    for (const s of chest.bundle.scrolls) {
      items.push({
        tileKey,
        loot: { type: 'scroll', scroll: s },
        source: 'chest',
        prompt: "From First Ones' Ruins",
      });
    }
  }
  return grantLootQueue(next, items);
}

// ---------- Combat ----------

export function openCombat(state: GameState, monsterKey: TileKey): GameState {
  if (state.phase !== 'playing' || state.combat || state.modal.type !== 'none') return state;
  const { attackableMonsters } = getReachableMap(state);
  const entry = attackableMonsters[monsterKey];
  if (!entry) return state;

  let next: GameState = state;
  if (entry.approachKey !== state.heroKey) {
    next = landOnTile(state, entry.approachKey, { movePath: entry.path, wasWarp: false });
  }

  const combat: ActiveCombat = {
    monsterKey,
    approachKey: entry.approachKey,
    selectedScrollIds: [],
    bloodPact: false,
    phase: 'preview',
    dice: null,
    rollTotal: null,
    appliedBonus: 0,
    doublesBonus: 0,
    sixesBonus: 0,
    secondWindUsed: false,
    charmUsed: false,
    bloodPactPaid: false,
    outcome: null,
    pushedThrough: false,
    hazardTiePush: false,
    edgeCalibrationTriggered: false,
    thrusterRerolls: [],
    damageTaken: 0,
    healedAmount: 0,
    rerollCount: 0,
    note: null,
  };

  return { ...next, combat, banishMode: false };
}

export function closeCombat(state: GameState): GameState {
  if (!state.combat) return state;
  if (state.combat.phase === 'rolling' || state.combat.phase === 'await_reroll') return state;

  const combat = state.combat;
  const tiles = state.tiles;

  let next: GameState = { ...state, combat: null };

  if (combat.phase === 'resolved' && (combat.outcome === 'win' || combat.pushedThrough)) {
    const monster = tiles[combat.monsterKey]?.monster;
    if (state.phase === 'victory') {
      return next;
    }
    if (monster) {
      const loot = monster.loot;
      if (loot.type === 'weapon' && next.weapons.length >= 2) {
        const updatedTiles = cloneTiles(next.tiles);
        if (loot.treasure) {
          next = { ...next, treasure: next.treasure + loot.treasure };
        }
        if (canAutoUpgradeWeapon(next, loot.weapon)) {
          const weakIdx = findWeakestWeaponIndex(next.weapons);
          const weapons = [...next.weapons];
          const dropped = weapons[weakIdx];
          weapons[weakIdx] = loot.weapon;
          updatedTiles[combat.monsterKey].floorLoot.push({ type: 'weapon', weapon: dropped });
          return addToast(
            { ...next, weapons, tiles: updatedTiles },
            `Equipped ${loot.weapon.name} (+${loot.weapon.atk}) · dropped ${dropped.name} (+${dropped.atk})`,
            'good'
          );
        }
        updatedTiles[combat.monsterKey].floorLoot.push({ type: 'weapon', weapon: loot.weapon });
        return addToast(
          { ...next, tiles: updatedTiles },
          `Dropped ${loot.weapon.name} (+${loot.weapon.atk})`,
          'info'
        );
      }
      if (loot.type === 'scroll' && next.scrolls.length >= next.scrollSlots) {
        const updatedTiles = cloneTiles(next.tiles);
        if (loot.treasure) {
          next = { ...next, treasure: next.treasure + loot.treasure };
        }
        updatedTiles[combat.monsterKey].floorLoot.push({ type: 'scroll', scroll: loot.scroll });
        const def = SCROLL_DEFS[loot.scroll.kind];
        return addToast(
          { ...next, tiles: updatedTiles },
          `Dropped ${def.name} (${def.shortLabel})`,
          'info'
        );
      }
      next = grantLootQueue(next, [
        {
          tileKey: combat.monsterKey,
          loot,
          source: 'combat',
          prompt: `Dropped by ${monster.name}`,
        },
      ]);
      return next;
    }
  }

  return next;
}

export function toggleCombatScroll(state: GameState, scrollId: string): GameState {
  if (!state.combat || state.combat.phase !== 'preview') return state;
  const scroll = state.scrolls.find((s) => s.id === scrollId);
  if (!scroll || !SCROLL_DEFS[scroll.kind].usableInCombat) return state;
  const selected = state.combat.selectedScrollIds.includes(scrollId)
    ? state.combat.selectedScrollIds.filter((id) => id !== scrollId)
    : [...state.combat.selectedScrollIds, scrollId];
  return { ...state, combat: { ...state.combat, selectedScrollIds: selected } };
}

export function toggleBloodPact(state: GameState): GameState {
  if (!state.combat || state.combat.phase !== 'preview') return state;
  if (!state.skills.includes('blood_pact')) return state;
  if (!state.combat.bloodPact && state.hp <= 1) return state;
  return { ...state, combat: { ...state.combat, bloodPact: !state.combat.bloodPact } };
}

function rollDie(rng?: Rng): number {
  const r = rng ? rng() : Math.random();
  return Math.floor(r * 6) + 1;
}

function rollDieDetailed(
  hasSurefoot: boolean,
  rng?: Rng
): { value: number; rerolledFromOne: boolean } {
  const d = rollDie(rng);
  if (hasSurefoot && d === 1) {
    return { value: rollDie(rng), rerolledFromOne: true };
  }
  return { value: d, rerolledFromOne: false };
}

function rollPairWithSurefoot(
  hasSurefoot: boolean,
  rng?: Rng
): { dice: [number, number]; thrusterRerolls: Array<{ index: 0 | 1; from: number; to: number }> } {
  const r0 = rollDieDetailed(hasSurefoot, rng);
  const r1 = rollDieDetailed(hasSurefoot, rng);
  const thrusterRerolls: Array<{ index: 0 | 1; from: number; to: number }> = [];
  if (r0.rerolledFromOne) thrusterRerolls.push({ index: 0, from: 1, to: r0.value });
  if (r1.rerolledFromOne) thrusterRerolls.push({ index: 1, from: 1, to: r1.value });
  return { dice: [r0.value, r1.value], thrusterRerolls };
}

function evaluateRoll(
  state: GameState,
  combat: ActiveCombat,
  dice: [number, number]
): {
  total: number;
  doublesBonus: number;
  sixesBonus: number;
  outcome: 'win' | 'tie' | 'lose';
  edgeCalibrationTriggered: boolean;
  canSecondWind: boolean;
  availableCharmId: string | null;
} {
  const monster = state.tiles[combat.monsterKey].monster!;
  const hasLoadedDie = state.skills.includes('loaded_die');
  const hasTwinStrike = state.skills.includes('twin_strike');
  const hasKeenEye = state.skills.includes('high_roller');
  const doublesBonus = hasTwinStrike && dice[0] === dice[1] ? 2 : 0;
  const sixesBonus = hasKeenEye ? (dice[0] === 6 ? 1 : 0) + (dice[1] === 6 ? 1 : 0) : 0;
  const total = dice[0] + dice[1] + combat.appliedBonus + doublesBonus + sixesBonus;

  const isWin = hasLoadedDie ? total >= monster.strength : total > monster.strength;
  const isTie = !hasLoadedDie && total === monster.strength;
  const outcome = isWin ? 'win' : isTie ? 'tie' : 'lose';
  const edgeCalibrationTriggered = hasLoadedDie && total === monster.strength;

  // On a Cosmic Hazard tie, you already slipstream through cleanly with 0 Hull damage and keep the drop.
  // Only prompt a reroll if Hull Siphon could heal on a clean victory.
  const cleanHazardTie =
    monster.isHazard &&
    outcome === 'tie' &&
    !(state.trinkets.includes('vampire_fang') && monster.strength >= 9 && state.hp < state.maxHp);

  const shouldOfferReroll = outcome !== 'win' && !cleanHazardTie;
  const canSecondWind =
    shouldOfferReroll && state.skills.includes('second_wind') && !combat.secondWindUsed;
  const availableCharmId = shouldOfferReroll
    ? combat.selectedScrollIds.find((id) => {
        const s = state.scrolls.find((item) => item.id === id);
        return s && s.kind === 'charm';
      }) ?? null
    : null;

  return {
    total,
    doublesBonus,
    sixesBonus,
    outcome,
    edgeCalibrationTriggered,
    canSecondWind,
    availableCharmId,
  };
}

export function rollCombat(state: GameState, rng?: Rng): GameState {
  if (!state.combat || state.combat.phase !== 'preview') return state;
  const combat = state.combat;
  const monster = state.tiles[combat.monsterKey]?.monster;
  if (!monster || !monster.alive) return state;

  const selectedScrolls = state.scrolls.filter((s) => combat.selectedScrollIds.includes(s.id));
  const appliedBonus = calculateBaseBonus({
    monster,
    weapons: state.weapons,
    selectedScrolls,
    trinkets: state.trinkets,
    bloodPact: combat.bloodPact,
  });

  // Consume ONLY bonus scrolls (+2/+3/+4) right now. Probability Core is only consumed if player rerolls!
  const spentDamageIds = new Set(
    selectedScrolls.filter((s) => Boolean(SCROLL_DEFS[s.kind].bonus)).map((s) => s.id)
  );
  const remainingScrolls = state.scrolls.filter((s) => !spentDamageIds.has(s.id));
  const remainingSelectedIds = combat.selectedScrollIds.filter((id) => !spentDamageIds.has(id));

  let hp = state.hp;
  let bloodPactPaid = false;
  if (combat.bloodPact && state.skills.includes('blood_pact') && hp > 1) {
    hp -= 1;
    bloodPactPaid = true;
  }

  const hasSurefoot = state.skills.includes('reroll_ones');
  const { dice, thrusterRerolls } = rollPairWithSurefoot(hasSurefoot, rng);

  const updatedCombat: ActiveCombat = {
    ...combat,
    selectedScrollIds: remainingSelectedIds,
    appliedBonus,
    bloodPactPaid,
    dice,
    thrusterRerolls,
    rerollCount: 0,
    note: null,
  };

  const next: GameState = {
    ...state,
    hp,
    scrolls: remainingScrolls,
    combat: updatedCombat,
    stats: {
      ...state.stats,
      damageTaken: state.stats.damageTaken + (bloodPactPaid ? 1 : 0),
    },
  };

  const evalRes = evaluateRoll(next, updatedCombat, dice);
  updatedCombat.rollTotal = evalRes.total;
  updatedCombat.doublesBonus = evalRes.doublesBonus;
  updatedCombat.sixesBonus = evalRes.sixesBonus;
  updatedCombat.outcome = evalRes.outcome;
  updatedCombat.edgeCalibrationTriggered = evalRes.edgeCalibrationTriggered;

  if (evalRes.canSecondWind || evalRes.availableCharmId) {
    return {
      ...next,
      combat: { ...updatedCombat, phase: 'await_reroll' },
    };
  }

  return resolveCombatOutcome({ ...next, combat: updatedCombat });
}

export function rerollCombat(
  state: GameState,
  source: 'second_wind' | 'charm',
  rng?: Rng
): GameState {
  if (!state.combat || state.combat.phase !== 'await_reroll') return state;
  const combat = state.combat;
  let scrolls = state.scrolls;
  let selectedScrollIds = combat.selectedScrollIds;
  let secondWindUsed = combat.secondWindUsed;
  let charmUsed = combat.charmUsed;

  if (source === 'second_wind') {
    if (!state.skills.includes('second_wind') || secondWindUsed) return state;
    secondWindUsed = true;
  } else {
    const charmId = selectedScrollIds.find((id) => {
      const s = scrolls.find((item) => item.id === id);
      return s && s.kind === 'charm';
    });
    if (!charmId) return state;
    scrolls = scrolls.filter((s) => s.id !== charmId);
    selectedScrollIds = selectedScrollIds.filter((id) => id !== charmId);
    charmUsed = true;
  }

  const hasSurefoot = state.skills.includes('reroll_ones');
  const { dice, thrusterRerolls } = rollPairWithSurefoot(hasSurefoot, rng);

  const updatedCombat: ActiveCombat = {
    ...combat,
    selectedScrollIds,
    secondWindUsed,
    charmUsed,
    dice,
    thrusterRerolls,
    rerollCount: combat.rerollCount + 1,
    note: source === 'second_wind' ? 'Emergency Reroute reroll!' : 'Probability Core reroll!',
  };

  const next: GameState = { ...state, scrolls, combat: updatedCombat };
  const evalRes = evaluateRoll(next, updatedCombat, dice);
  updatedCombat.rollTotal = evalRes.total;
  updatedCombat.doublesBonus = evalRes.doublesBonus;
  updatedCombat.sixesBonus = evalRes.sixesBonus;
  updatedCombat.outcome = evalRes.outcome;
  updatedCombat.edgeCalibrationTriggered = evalRes.edgeCalibrationTriggered;

  if (evalRes.canSecondWind || evalRes.availableCharmId) {
    return {
      ...next,
      combat: { ...updatedCombat, phase: 'await_reroll' },
    };
  }

  return resolveCombatOutcome({ ...next, combat: updatedCombat });
}

export function acceptCombatResult(state: GameState): GameState {
  if (!state.combat || state.combat.phase !== 'await_reroll') return state;
  return resolveCombatOutcome(state);
}

export function resolveCombatOutcome(state: GameState): GameState {
  if (!state.combat || !state.combat.dice) return state;
  const combat = state.combat;
  const dice = state.combat.dice;
  const tiles = cloneTiles(state.tiles);
  const mTile = tiles[combat.monsterKey];
  const monster = mTile.monster!;
  const hasLoadedDie = state.skills.includes('loaded_die');
  const hasTwinStrike = state.skills.includes('twin_strike');
  const hasKeenEye = state.skills.includes('high_roller');
  const hasShadowstep = state.skills.includes('shadowstep');
  const doublesBonus = hasTwinStrike && dice[0] === dice[1] ? 2 : 0;
  const sixesBonus = hasKeenEye ? (dice[0] === 6 ? 1 : 0) + (dice[1] === 6 ? 1 : 0) : 0;
  const total = dice[0] + dice[1] + combat.appliedBonus + doublesBonus + sixesBonus;

  const isWin = hasLoadedDie ? total >= monster.strength : total > monster.strength;
  const isTie = !hasLoadedDie && total === monster.strength;
  const edgeCalibrationTriggered = hasLoadedDie && total === monster.strength;

  const advanceFields = () => ({
    heroKey: combat.monsterKey,
    visitedOrder: appendVisitedOrder(state.visitedOrder, combat.monsterKey),
    lastMovePath: [combat.approachKey, combat.monsterKey] as TileKey[],
    lastMoveWasWarp: false,
    lastMoveId: (state.lastMoveId ?? 0) + 1,
  });

  if (isWin) {
    monster.alive = false;
    mTile.visited = true;
    mTile.revealed = true;
    mTile.loneTerminus = false;
    const revealedTiles = revealAround(tiles, combat.monsterKey, getSightDepth(state), hasShadowstep);

    let hp = state.hp;
    let healedAmount = 0;
    if (state.trinkets.includes('vampire_fang') && monster.strength >= 9 && hp < state.maxHp) {
      healedAmount = 1;
      hp += 1;
    }

    let next: GameState = {
      ...state,
      hp,
      ...advanceFields(),
      tiles: revealedTiles,
      stats: { ...state.stats, monstersSlain: state.stats.monstersSlain + 1 },
      combat: {
        ...combat,
        phase: 'resolved',
        rollTotal: total,
        doublesBonus,
        sixesBonus,
        edgeCalibrationTriggered,
        outcome: 'win',
        damageTaken: 0,
        healedAmount,
      },
    };

    if (monster.isBoss) {
      next = { ...next, phase: 'victory', treasure: next.treasure + 500 };
      const score = calculateScore(next);
      next = { ...next, score };
    }

    return next;
  }

  if (isTie) {
    // Cosmic Hazard Tie: slipstream through cleanly with 0 Hull damage and recover the drop!
    if (monster.isHazard) {
      monster.alive = false;
      mTile.visited = true;
      mTile.revealed = true;
      mTile.loneTerminus = false;
      const revealedTiles = revealAround(tiles, combat.monsterKey, getSightDepth(state), hasShadowstep);
      return {
        ...state,
        ...advanceFields(),
        tiles: revealedTiles,
        combat: {
          ...combat,
          phase: 'resolved',
          rollTotal: total,
          doublesBonus,
          sixesBonus,
          outcome: 'tie',
          pushedThrough: true,
          hazardTiePush: true,
          damageTaken: 0,
          healedAmount: 0,
          note: 'Slipstreamed through! (0 Hull)',
        },
      };
    }

    return {
      ...state,
      combat: {
        ...combat,
        phase: 'resolved',
        rollTotal: total,
        doublesBonus,
        sixesBonus,
        outcome: 'tie',
        damageTaken: 0,
        healedAmount: 0,
        note: 'Stalemate',
      },
    };
  }

  // Cosmic Hazards are BRUTE-FORCEABLE on Loss: take Hull damage (or 0 if shielded), push through, and keep the drop.
  if (monster.isHazard) {
    const hasHazardShield = state.skills.includes('hazard_shielding');
    if (hasHazardShield || state.bucklerReady) {
      monster.alive = false;
      mTile.visited = true;
      mTile.revealed = true;
      mTile.loneTerminus = false;
      const revealedTiles = revealAround(tiles, combat.monsterKey, getSightDepth(state), hasShadowstep);
      return {
        ...state,
        ...advanceFields(),
        tiles: revealedTiles,
        bucklerReady: hasHazardShield ? state.bucklerReady : false,
        stats: { ...state.stats, fightsLost: state.stats.fightsLost + 1 },
        combat: {
          ...combat,
          phase: 'resolved',
          rollTotal: total,
          doublesBonus,
          sixesBonus,
          outcome: 'blocked',
          pushedThrough: true,
          damageTaken: 0,
          healedAmount: 0,
          note: hasHazardShield
            ? 'Hazard Shielding — pushed through! (0 Hull)'
            : 'Deflector Shield — pushed through! (0 Hull)',
        },
      };
    }

    const dmg = monster.damage;
    const newHp = Math.max(0, state.hp - dmg);
    if (newHp === 0) {
      let defeatState: GameState = {
        ...state,
        hp: 0,
        stats: {
          ...state.stats,
          fightsLost: state.stats.fightsLost + 1,
          damageTaken: state.stats.damageTaken + dmg,
        },
        combat: {
          ...combat,
          phase: 'resolved',
          rollTotal: total,
          doublesBonus,
          sixesBonus,
          outcome: 'lose',
          pushedThrough: false,
          damageTaken: dmg,
          healedAmount: 0,
          note: null,
        },
      };
      defeatState = { ...defeatState, phase: 'defeat', score: calculateScore(defeatState) };
      return defeatState;
    }

    monster.alive = false;
    mTile.visited = true;
    mTile.revealed = true;
    mTile.loneTerminus = false;
    const revealedTiles = revealAround(tiles, combat.monsterKey, getSightDepth(state), hasShadowstep);
    return {
      ...state,
      hp: newHp,
      ...advanceFields(),
      tiles: revealedTiles,
      stats: {
        ...state.stats,
        fightsLost: state.stats.fightsLost + 1,
        damageTaken: state.stats.damageTaken + dmg,
      },
      combat: {
        ...combat,
        phase: 'resolved',
        rollTotal: total,
        doublesBonus,
        sixesBonus,
        outcome: 'lose',
        pushedThrough: true,
        damageTaken: dmg,
        healedAmount: 0,
        note: `Pushed through! (−${dmg} Hull)`,
      },
    };
  }

  if (state.bucklerReady) {
    return {
      ...state,
      bucklerReady: false,
      stats: { ...state.stats, fightsLost: state.stats.fightsLost + 1 },
      combat: {
        ...combat,
        phase: 'resolved',
        rollTotal: total,
        doublesBonus,
        sixesBonus,
        outcome: 'blocked',
        damageTaken: 0,
        healedAmount: 0,
        note: 'Blocked (Deflector Shield)',
      },
    };
  }

  const dmg = monster.damage;
  const newHp = Math.max(0, state.hp - dmg);
  let next: GameState = {
    ...state,
    hp: newHp,
    stats: {
      ...state.stats,
      fightsLost: state.stats.fightsLost + 1,
      damageTaken: state.stats.damageTaken + dmg,
    },
    combat: {
      ...combat,
      phase: 'resolved',
      rollTotal: total,
      doublesBonus,
      sixesBonus,
      outcome: 'lose',
      damageTaken: dmg,
      healedAmount: 0,
      note: null,
    },
  };

  if (newHp === 0) {
    next = { ...next, phase: 'defeat', score: calculateScore(next) };
  }

  return next;
}
