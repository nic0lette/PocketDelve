export type Direction = 'N' | 'E' | 'S' | 'W';

export interface Coord {
  x: number;
  y: number;
}

export type TileKey = `${number},${number}`;

export type HeroId = 'knight' | 'rogue' | 'bloodmage' | 'arcanist';

export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  powerName: string;
  powerDesc: string;
  color: string;
  accent: string;
  maxHp: number;
  scrollSlots: number;
  startingScrolls: ScrollKind[];
}

export interface Weapon {
  id: string;
  name: string;
  atk: number;
  tier: 1 | 2 | 3;
}

export type ScrollKind = 'firebolt' | 'frost' | 'charm' | 'mend' | 'blink';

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
  | 'loaded_die'
  | 'twin_strike'
  | 'vampire_fang'
  | 'iron_buckler'
  | 'scouts_lantern'
  | 'dragonbane'
  | 'scroll_satchel'
  | 'golden_compass';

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

export interface FountainData {
  active: boolean;
}

export interface PortalData {
  activated: boolean;
  label: string;
}

export type TileKind = 'entrance' | 'corridor' | 'monster' | 'fountain' | 'portal' | 'chest' | 'boss';

export type Ring = 'inner' | 'mid' | 'outer';

export interface Tile {
  key: TileKey;
  x: number;
  y: number;
  doors: Record<Direction, boolean>;
  kind: TileKind;
  ring: Ring;
  distance: number;
  revealed: boolean;
  visited: boolean;
  monster?: Monster;
  fountain?: FountainData;
  portal?: PortalData;
  chest?: ChestData;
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
  secondWindUsed: boolean;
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
  total: number;
}

export interface RunStats {
  monstersSlain: number;
  fountainsUsed: number;
  chestsOpened: number;
  fightsLost: number;
  damageTaken: number;
}

export interface PersistedStats {
  bestScore: number;
  wins: number;
  runs: number;
  heroWins: Partial<Record<HeroId, number>>;
}

export type GamePhase = 'title' | 'playing' | 'victory' | 'defeat';

export interface GameState {
  phase: GamePhase;
  seed: number;
  heroId: HeroId;
  hp: number;
  maxHp: number;
  weapons: Weapon[];
  scrolls: ScrollItem[];
  scrollSlots: number;
  keys: number;
  treasure: number;
  trinkets: TrinketId[];
  bucklerReady: boolean;
  heroKey: TileKey;
  bossKey: TileKey;
  tiles: Record<TileKey, Tile>;
  combat: ActiveCombat | null;
  modal: ActiveModal;
  pendingLootQueue: PendingLoot[];
  blinkMode: boolean;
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
