export type Direction = 'N' | 'E' | 'S' | 'W';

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
  | 'stalemate_strike'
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

export type ScrollKind = 'firebolt' | 'frost' | 'charm' | 'mend' | 'banish';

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
  loot: LootDrop;
  alive: boolean;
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
  options: SkillId[];
}

export interface FountainData {
  active: boolean;
}

export interface PortalData {
  activated: boolean;
  label: string;
}

export type TileKind = 'entrance' | 'corridor' | 'monster' | 'fountain' | 'portal' | 'chest' | 'book' | 'boss';

export type ZoneId = 'valley' | 'mountains' | 'lava';

export const ZONE_RANK: Record<ZoneId, number> = {
  valley: 0,
  mountains: 1,
  lava: 2,
};

export interface Tile {
  key: TileKey;
  x: number;
  y: number;
  doors: Record<Direction, boolean>;
  kind: TileKind;
  zone: ZoneId;
  distance: number;
  revealed: boolean;
  visited: boolean;
  monster?: Monster;
  fountain?: FountainData;
  portal?: PortalData;
  chest?: ChestData;
  book?: BookData;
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
  relentlessUsed: boolean;
  charmUsed: boolean;
  bloodPactPaid: boolean;
  outcome: CombatOutcome | null;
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
  tiles: Record<TileKey, Tile>;
  combat: ActiveCombat | null;
  modal: ActiveModal;
  pendingLootQueue: PendingLoot[];
  banishMode: boolean;
  autoUpgradeWeapons: boolean;
  stats: RunStats;
  score: ScoreBreakdown | null;
  lastMessage: string | null;
  nextItemId: number;
  toasts: ToastMessage[];
  nextToastId: number;
}

export const DIRECTIONS: Direction[] = ['N', 'E', 'S', 'W'];

export const DIR_OFFSET: Record<Direction, Coord> = {
  N: { x: 0, y: -1 },
  E: { x: 1, y: 0 },
  S: { x: 0, y: 1 },
  W: { x: -1, y: 0 },
};

export const OPPOSITE_DIR: Record<Direction, Direction> = {
  N: 'S',
  E: 'W',
  S: 'N',
  W: 'E',
};

export function toTileKey(x: number, y: number): TileKey {
  return `${x},${y}`;
}

export function parseTileKey(key: TileKey): Coord {
  const [x, y] = key.split(',').map(Number);
  return { x, y };
}
