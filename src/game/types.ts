export type Direction = 'E' | 'NE' | 'NW' | 'W' | 'SW' | 'SE';

export type DiceMode = 'classic' | 'dice_bays';

export interface Coord {
  x: number;
  y: number;
}

export type TileKey = `${number},${number}`;

export type SkillId =
  | 'second_wind'
  | 'shadowstep'
  | 'blood_pact'
  | 'spellweave'
  | 'loaded_die'
  | 'twin_strike'
  | 'reroll_ones'
  | 'high_roller'
  | 'hazard_shielding'
  | 'tough_hide';

export interface SkillDef {
  id: SkillId;
  name: string;
  shortDesc: string;
  desc: string;
  color: string;
}

export interface Weapon {
  id: string;
  name: string;
  atk: number;
  tier: 1 | 2 | 3;
}

export type ScrollKind = 'firebolt' | 'frost' | 'graviton' | 'charm' | 'mend' | 'banish';

export interface ScrollDef {
  kind: ScrollKind;
  name: string;
  shortLabel: string;
  bonus?: number;
  desc: string;
  usableInCombat: boolean;
  usableOutOfCombat: boolean;
  color: string;
}

export interface ScrollItem {
  id: string;
  kind: ScrollKind;
}

export type TrinketId =
  | 'vampire_fang'
  | 'iron_buckler'
  | 'scouts_lantern'
  | 'dragonbane'
  | 'golden_compass'
  | 'merchant_charm';

export interface TrinketDef {
  id: TrinketId;
  name: string;
  shortDesc: string;
  desc: string;
  color: string;
}

export type MonsterKind =
  | 'rat'
  | 'spider'
  | 'skeleton'
  | 'jailer'
  | 'orc'
  | 'mummy'
  | 'golem'
  | 'shadow_knight'
  | 'gravity_shear'
  | 'boss';

export type LootDrop =
  | { type: 'weapon'; weapon: Weapon; treasure?: number }
  | { type: 'scroll'; scroll: ScrollItem; treasure?: number }
  | { type: 'key'; treasure?: number }
  | { type: 'treasure'; amount: number };

export interface Monster {
  kind: MonsterKind;
  name: string;
  strength: number;
  damage: number;
  isBoss: boolean;
  isHazard: boolean;
  loot: LootDrop;
  alive: boolean;
  /** Permanent strength reduction from Stalemate Target Lock (0..2) */
  targetLock?: number;
}

export interface TetherData {
  severed: boolean;
}

export interface ChestRewardBundle {
  label: string;
  weapon?: Weapon;
  scrolls?: ScrollItem[];
  treasure: number;
}

export interface ChestData {
  opened: boolean;
  trinketId: TrinketId;
  bundle: ChestRewardBundle;
}

export interface BookData {
  read: boolean;
  category: 'combat' | 'support';
  options: SkillId[];
}

export interface FountainData {
  active: boolean;
}

export interface PortalData {
  activated: boolean;
  label: 'α' | 'β';
  pairId: 0 | 1;
  targetKey: TileKey;
}

export type TileKind =
  | 'entrance'
  | 'corridor'
  | 'monster'
  | 'fountain'
  | 'portal'
  | 'chest'
  | 'book'
  | 'boss';

export type ZoneId = 'outer' | 'mid' | 'core';

export const ZONE_RANK: Record<ZoneId, number> = {
  outer: 0,
  mid: 1,
  core: 2,
};

export interface Tile {
  key: TileKey;
  x: number;
  y: number;
  bx: number;
  by: number;
  px: number;
  py: number;
  doors: Record<Direction, boolean>;
  kind: TileKind;
  zone: ZoneId;
  distance: number;
  revealed: boolean;
  visited: boolean;
  loneTerminus?: boolean;
  monster?: Monster;
  fountain?: FountainData;
  portal?: PortalData;
  chest?: ChestData;
  book?: BookData;
  tether?: TetherData;
  /** Tracks whether 1-die Precision Reroute has already been used on this star */
  precisionRerollUsed?: boolean;
  floorLoot: LootDrop[];
}

export interface CombatOdds {
  winProb: number;
  tieProb: number;
  loseProb: number;
  winPct: number;
  tiePct: number;
  losePct: number;
  totalBonus: number;
  minRollNeeded: number | null;
  guaranteedWin: boolean;
  guaranteedLoss: boolean;
}

export type CombatOutcome = 'win' | 'tie' | 'lose' | 'blocked';

export interface ActiveCombat {
  monsterKey: TileKey;
  approachKey: TileKey;
  selectedScrollIds: string[];
  bloodPact: boolean;
  phase: 'preview' | 'rolling' | 'await_reroll' | 'resolved';
  dice: [number, number] | null;
  rollTotal: number | null;
  appliedBonus: number;
  doublesBonus: number;
  sixesBonus: number;
  secondWindUsed: boolean;
  charmUsed: boolean;
  bloodPactPaid: boolean;
  outcome: CombatOutcome | null;
  pushedThrough?: boolean;
  hazardTiePush?: boolean;
  edgeCalibrationTriggered?: boolean;
  naturalCritTriggered?: boolean;
  targetLockApplied?: boolean;
  heavyHullHit?: boolean;
  tetherSevered?: boolean;
  /** Set when a Gauntlet stage (0 or 1) is cleared and player can advance or disengage */
  gauntletStageCleared?: 0 | 1 | null;
  /** Which die (0 or 1) was precision-rerolled on the most recent reroll */
  lastRerolledDie?: 0 | 1 | null;
  thrusterRerolls?: Array<{ index: 0 | 1; from: number; to: number }>;
  damageTaken: number;
  healedAmount: number;
  rerollCount: number;
  note: string | null;
}

export interface PendingLoot {
  tileKey: TileKey;
  loot: LootDrop;
  source: 'combat' | 'chest' | 'floor';
  prompt: string;
}

export type ActiveModal =
  | { type: 'none' }
  | { type: 'chest'; tileKey: TileKey }
  | { type: 'book'; tileKey: TileKey }
  | { type: 'loot_swap'; pending: PendingLoot; overflowQueue: PendingLoot[] }
  | { type: 'rules' };

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'good' | 'warn' | 'bad';
}

export interface ScoreBreakdown {
  bossBonus: number;
  treasure: number;
  chestBonus: number;
  unusedFountainBonus: number;
  remainingHpBonus: number;
  unvisitedRoomBonus: number;
  roomsVisited: number;
  totalRooms: number;
  total: number;
}

export interface RunStats {
  monstersSlain: number;
  fountainsUsed: number;
  chestsOpened: number;
  booksRead: number;
  fightsLost: number;
  damageTaken: number;
}

export interface GameSettings {
  autoUpgradeWeapons: boolean;
  showExactOdds: boolean;
  soundEnabled: boolean;
}

export interface PersistedStats {
  bestScore: number;
  wins: number;
  runs: number;
  fewestRoomsWin: number | null;
}

export type GamePhase = 'title' | 'playing' | 'victory' | 'defeat';

export interface GameState {
  phase: GamePhase;
  seed: number;
  macroName: string;
  diceMode?: DiceMode;
  hp: number;
  maxHp: number;
  weapons: Weapon[];
  scrolls: ScrollItem[];
  scrollSlots: number;
  keys: number;
  treasure: number;
  skills: SkillId[];
  trinkets: TrinketId[];
  bucklerReady: boolean;
  heroKey: TileKey;
  bossKey: TileKey;
  /** Current stage of the 3-stage Schwarzschild Harvester Gauntlet (0 = Sensor Array, 1 = Accretion Shear, 2 = Singularity Aperture) */
  bossStage: 0 | 1 | 2;
  tiles: Record<TileKey, Tile>;
  combat: ActiveCombat | null;
  modal: ActiveModal;
  pendingLootQueue: PendingLoot[];
  banishMode: boolean;
  autoUpgradeWeapons: boolean;
  showExactOdds?: boolean;
  visitedOrder?: TileKey[];
  lastMovePath?: TileKey[];
  lastMoveWasWarp?: boolean;
  lastMoveId?: number;
  stats: RunStats;
  score: ScoreBreakdown | null;
  lastMessage: string | null;
  nextItemId: number;
  toasts: ToastMessage[];
  nextToastId: number;
}

export const DIRECTIONS: Direction[] = ['E', 'NE', 'NW', 'W', 'SW', 'SE'];

export const DIR_OFFSET: Record<Direction, Coord> = {
  E: { x: 1, y: 0 },
  NE: { x: 1, y: -1 },
  NW: { x: 0, y: -1 },
  W: { x: -1, y: 0 },
  SW: { x: -1, y: 1 },
  SE: { x: 0, y: 1 },
};

export const OPPOSITE_DIR: Record<Direction, Direction> = {
  E: 'W',
  NE: 'SW',
  NW: 'SE',
  W: 'E',
  SW: 'NE',
  SE: 'NW',
};

export function toTileKey(x: number, y: number): TileKey {
  return `${x},${y}`;
}

export function parseTileKey(key: TileKey): Coord {
  const [x, y] = key.split(',').map(Number);
  return { x, y };
}

export function hexDist(a: Coord, b: Coord): number {
  const dq = a.x - b.x;
  const dr = a.y - b.y;
  const ds = (-a.x - a.y) - (-b.x - b.y);
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds));
}
