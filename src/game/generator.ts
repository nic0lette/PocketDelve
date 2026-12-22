import {
  ALL_SKILL_IDS,
  ALL_TRINKET_IDS,
  createChestBundle,
  createMonster,
} from './content';
import { mulberry32, pick, randInt, shuffle, type Rng } from './rng';
import {
  DIR_OFFSET,
  DIRECTIONS,
  OPPOSITE_DIR,
  toTileKey,
  type Direction,
  type MonsterKind,
  type Ring,
  type Tile,
  type TileKey,
} from './types';

const TARGET_TILE_COUNT = 32;
const GRID_BOUND = 4; // [-4..4, -4..4]
const PORTAL_LABELS = ['α', 'β', 'γ'];

function countLoops(tiles: Record<TileKey, Tile>): number {
  const keys = Object.keys(tiles) as TileKey[];
  let directedEdges = 0;
  for (const key of keys) {
    const t = tiles[key];
    for (const dir of DIRECTIONS) {
      if (t.doors[dir]) directedEdges += 1;
    }
  }
  const undirectedEdges = directedEdges / 2;
  // Number of independent cycles in a connected graph: E - V + 1
  return undirectedEdges - keys.length + 1;
}

function computeDistances(tiles: Record<TileKey, Tile>, startKey: TileKey): Record<TileKey, number> {
  const dist: Record<TileKey, number> = { [startKey]: 0 };
  const queue: TileKey[] = [startKey];
  let idx = 0;
  while (idx < queue.length) {
    const currentKey = queue[idx++];
    const current = tiles[currentKey];
    for (const dir of DIRECTIONS) {
      if (!current.doors[dir]) continue;
      const nx = current.x + DIR_OFFSET[dir].x;
      const ny = current.y + DIR_OFFSET[dir].y;
      const nextKey = toTileKey(nx, ny);
      if (tiles[nextKey] && dist[nextKey] === undefined) {
        dist[nextKey] = dist[currentKey] + 1;
        queue.push(nextKey);
      }
    }
  }
  return dist;
}

function areAdjacent(a: Tile, b: Tile): boolean {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
}

function hasNeighborInSet(tile: Tile, keys: readonly TileKey[], tiles: Record<TileKey, Tile>): boolean {
  return keys.some((k) => tiles[k] && areAdjacent(tile, tiles[k]));
}

function makeEmptyTile(x: number, y: number): Tile {
  return {
    key: toTileKey(x, y),
    x,
    y,
    doors: { N: false, E: false, S: false, W: false },
    kind: 'corridor',
    ring: 'inner',
    distance: 0,
    revealed: false,
    visited: false,
    floorLoot: [],
  };
}

function openDoor(tiles: Record<TileKey, Tile>, a: Tile, dir: Direction): void {
  const bKey = toTileKey(a.x + DIR_OFFSET[dir].x, a.y + DIR_OFFSET[dir].y);
  const b = tiles[bKey];
  if (!b) return;
  a.doors[dir] = true;
  b.doors[OPPOSITE_DIR[dir]] = true;
}

function tryGenerateOnce(seed: number): { tiles: Record<TileKey, Tile>; bossKey: TileKey; seed: number } | null {
  const rng: Rng = mulberry32(seed);
  let itemCounter = 1;
  const nextId = () => `g_${seed}_${itemCounter++}`;

  const tiles: Record<TileKey, Tile> = {};
  const startKey = toTileKey(0, 0);
  tiles[startKey] = makeEmptyTile(0, 0);
  tiles[startKey].kind = 'entrance';
  tiles[startKey].visited = true;
  tiles[startKey].revealed = true;

  const placedKeys: TileKey[] = [startKey];

  // Guarantee at least 3 immediate exits from the Entrance for rich early routing
  const initialDirs = shuffle(rng, DIRECTIONS).slice(0, 3);
  for (const dir of initialDirs) {
    const nx = DIR_OFFSET[dir].x;
    const ny = DIR_OFFSET[dir].y;
    const key = toTileKey(nx, ny);
    tiles[key] = makeEmptyTile(nx, ny);
    openDoor(tiles, tiles[startKey], dir);
    placedKeys.push(key);
  }

  // Grow connected floor to TARGET_TILE_COUNT
  let safety = 0;
  while (placedKeys.length < TARGET_TILE_COUNT && safety < 2000) {
    safety += 1;
    // Slight preference for expanding from newer/mid tiles so dungeon feels organic
    const frontier = placedKeys.filter((k) => {
      const t = tiles[k];
      return DIRECTIONS.some((d) => {
        const nx = t.x + DIR_OFFSET[d].x;
        const ny = t.y + DIR_OFFSET[d].y;
        return (
          Math.abs(nx) <= GRID_BOUND &&
          Math.abs(ny) <= GRID_BOUND &&
          !tiles[toTileKey(nx, ny)]
        );
      });
    });
    if (frontier.length === 0) break;
    const parentKey = rng() < 0.6 ? frontier[frontier.length - 1 - randInt(rng, 0, Math.min(4, frontier.length - 1))] : pick(rng, frontier);
    const parent = tiles[parentKey];
    const openDirs = shuffle(rng, DIRECTIONS).filter((d) => {
      const nx = parent.x + DIR_OFFSET[d].x;
      const ny = parent.y + DIR_OFFSET[d].y;
      return (
        Math.abs(nx) <= GRID_BOUND &&
        Math.abs(ny) <= GRID_BOUND &&
        !tiles[toTileKey(nx, ny)]
      );
    });
    if (openDirs.length === 0) continue;
    const dir = openDirs[0];
    const nx = parent.x + DIR_OFFSET[dir].x;
    const ny = parent.y + DIR_OFFSET[dir].y;
    const newKey = toTileKey(nx, ny);
    tiles[newKey] = makeEmptyTile(nx, ny);
    openDoor(tiles, parent, dir);
    placedKeys.push(newKey);
  }

  if (placedKeys.length !== TARGET_TILE_COUNT) return null;

  // Open ~38% of adjacent non-connected doorways to create loops & side paths
  const candidatePairs: Array<{ a: Tile; dir: Direction }> = [];
  for (const key of placedKeys) {
    const a = tiles[key];
    for (const dir of ['E', 'S'] as const) {
      if (a.doors[dir]) continue;
      const bKey = toTileKey(a.x + DIR_OFFSET[dir].x, a.y + DIR_OFFSET[dir].y);
      if (tiles[bKey]) {
        candidatePairs.push({ a, dir });
      }
    }
  }
  const shuffledPairs = shuffle(rng, candidatePairs);
  const extraDoorsTarget = Math.max(9, Math.round(shuffledPairs.length * 0.38));
  for (let i = 0; i < Math.min(extraDoorsTarget, shuffledPairs.length); i++) {
    openDoor(tiles, shuffledPairs[i].a, shuffledPairs[i].dir);
  }

  // Compute BFS distances & rings
  const distances = computeDistances(tiles, startKey);
  if (Object.keys(distances).length !== TARGET_TILE_COUNT) return null;

  const nonStartKeys = placedKeys.filter((k) => k !== startKey);
  let maxDist = 0;
  for (const key of placedKeys) {
    const d = distances[key];
    tiles[key].distance = d;
    if (d > maxDist) maxDist = d;
  }

  for (const key of placedKeys) {
    const d = tiles[key].distance;
    const ring: Ring = d <= 2 ? 'inner' : d <= 4 ? 'mid' : 'outer';
    tiles[key].ring = ring;
  }

  // Ensure entrance neighbors are kept available for placement
  const used = new Set<TileKey>([startKey]);

  // 1. Place Boss Lair at max distance (outer ring)
  const farthestKeys = nonStartKeys.filter((k) => tiles[k].distance >= maxDist - 1);
  farthestKeys.sort((a, b) => tiles[b].distance - tiles[a].distance);
  const topBossPool = farthestKeys.filter((k) => tiles[k].distance === tiles[farthestKeys[0]].distance);
  const bossKey = pick(rng, topBossPool);
  tiles[bossKey].kind = 'boss';
  tiles[bossKey].monster = createMonster(rng, 'boss', nextId);
  used.add(bossKey);

  // 2. Place 3 Healing Fountains across rings (non-adjacent to entrance, boss, or each other)
  const fountainKeys: TileKey[] = [];
  const fountainRings: Ring[] = ['inner', 'mid', 'outer'];
  for (const preferredRing of fountainRings) {
    const pool = shuffle(
      rng,
      nonStartKeys.filter((k) => {
        if (used.has(k)) return false;
        const t = tiles[k];
        if (areAdjacent(t, tiles[startKey]) || areAdjacent(t, tiles[bossKey])) return false;
        if (hasNeighborInSet(t, fountainKeys, tiles)) return false;
        if (preferredRing === 'inner') return t.distance === 2;
        if (preferredRing === 'mid') return t.ring === 'mid';
        return t.ring === 'outer' || t.distance >= 4;
      })
    );
    const chosen =
      pool[0] ??
      shuffle(
        rng,
        nonStartKeys.filter(
          (k) =>
            !used.has(k) &&
            !areAdjacent(tiles[k], tiles[startKey]) &&
            !areAdjacent(tiles[k], tiles[bossKey]) &&
            !hasNeighborInSet(tiles[k], fountainKeys, tiles)
        )
      )[0];
    if (!chosen) return null;
    tiles[chosen].kind = 'fountain';
    tiles[chosen].fountain = { active: true };
    fountainKeys.push(chosen);
    used.add(chosen);
  }

  // 3. Place 3 Portals spread out (minimum Manhattan distance between them)
  const portalKeys: TileKey[] = [];
  for (let p = 0; p < 3; p++) {
    const candidates = shuffle(
      rng,
      nonStartKeys.filter((k) => !used.has(k) && tiles[k].distance >= 2)
    );
    let chosen: TileKey | undefined;
    if (portalKeys.length === 0) {
      chosen = candidates.find((k) => tiles[k].distance <= 3) ?? candidates[0];
    } else {
      // Pick the candidate with the best minimum Manhattan distance to existing portals
      let bestScore = -1;
      for (const k of candidates) {
        const t = tiles[k];
        const minDist = Math.min(
          ...portalKeys.map((pk) => Math.abs(t.x - tiles[pk].x) + Math.abs(t.y - tiles[pk].y))
        );
        if (minDist > bestScore) {
          bestScore = minDist;
          chosen = k;
        }
      }
    }
    if (!chosen) return null;
    tiles[chosen].kind = 'portal';
    tiles[chosen].portal = { activated: false, label: PORTAL_LABELS[p] };
    portalKeys.push(chosen);
    used.add(chosen);
  }

  // 4. Place 3 Locked Chests (mid/outer, unique trinkets)
  const chestTrinkets = shuffle(rng, ALL_TRINKET_IDS).slice(0, 3);
  const chestKeys: TileKey[] = [];
  for (let c = 0; c < 3; c++) {
    const ringPool = shuffle(
      rng,
      nonStartKeys.filter(
        (k) =>
          !used.has(k) &&
          tiles[k].distance >= (c === 0 ? 2 : 3) &&
          !hasNeighborInSet(tiles[k], chestKeys, tiles)
      )
    );
    const chosen = ringPool[0] ?? shuffle(rng, nonStartKeys.filter((k) => !used.has(k) && tiles[k].distance >= 2))[0];
    if (!chosen) return null;
    tiles[chosen].kind = 'chest';
    tiles[chosen].chest = {
      opened: false,
      trinketId: chestTrinkets[c],
      bundle: createChestBundle(rng, nextId),
    };
    chestKeys.push(chosen);
    used.add(chosen);
  }

  // 5. Place 2 Books of Knowledge (1 Inner Ring, 1 Mid Ring, 6 unique skills total)
  const bookSkillPool = shuffle(rng, ALL_SKILL_IDS).slice(0, 6);
  const bookKeys: TileKey[] = [];

  const innerBookCandidates = shuffle(
    rng,
    nonStartKeys.filter(
      (k) =>
        !used.has(k) &&
        tiles[k].distance === 2 &&
        !areAdjacent(tiles[k], tiles[bossKey])
    )
  );
  const innerBookFallback = shuffle(
    rng,
    nonStartKeys.filter(
      (k) =>
        !used.has(k) &&
        tiles[k].distance === 1 &&
        !areAdjacent(tiles[k], tiles[bossKey])
    )
  );
  const book1Key = innerBookCandidates[0] ?? innerBookFallback[0];
  if (!book1Key) return null;
  tiles[book1Key].kind = 'book';
  tiles[book1Key].book = { read: false, options: bookSkillPool.slice(0, 3) };
  bookKeys.push(book1Key);
  used.add(book1Key);

  const midBookCandidates = shuffle(
    rng,
    nonStartKeys.filter(
      (k) =>
        !used.has(k) &&
        (tiles[k].distance === 3 || tiles[k].distance === 4) &&
        !hasNeighborInSet(tiles[k], bookKeys, tiles) &&
        !areAdjacent(tiles[k], tiles[bossKey])
    )
  );
  const midBookFallback = shuffle(
    rng,
    nonStartKeys.filter(
      (k) =>
        !used.has(k) &&
        tiles[k].distance >= 3 &&
        !areAdjacent(tiles[k], tiles[bossKey])
    )
  );
  const book2Key = midBookCandidates[0] ?? midBookFallback[0];
  if (!book2Key) return null;
  tiles[book2Key].kind = 'book';
  tiles[book2Key].book = { read: false, options: bookSkillPool.slice(3, 6) };
  bookKeys.push(book2Key);
  used.add(book2Key);

  // Remaining tiles for monsters & empty corridors (32 - 1 - 1 - 3 - 3 - 3 - 2 = 19 tiles)
  const remainingKeys = nonStartKeys.filter((k) => !used.has(k));
  const innerRemaining = shuffle(rng, remainingKeys.filter((k) => tiles[k].ring === 'inner'));
  const midRemaining = shuffle(rng, remainingKeys.filter((k) => tiles[k].ring === 'mid'));
  const outerRemaining = shuffle(rng, remainingKeys.filter((k) => tiles[k].ring === 'outer'));

  const assignMonster = (key: TileKey, kind: MonsterKind) => {
    tiles[key].kind = 'monster';
    tiles[key].monster = createMonster(rng, kind, nextId);
    used.add(key);
  };

  // Guarantee at least 2 weak starter monsters directly connected to entrance (or in inner ring)
  const entranceNeighbors = DIRECTIONS.filter((d) => tiles[startKey].doors[d])
    .map((d) => toTileKey(DIR_OFFSET[d].x, DIR_OFFSET[d].y))
    .filter((k) => !used.has(k));
  const shuffledEntranceNeighbors = shuffle(rng, entranceNeighbors);
  const starterPool: MonsterKind[] = ['rat', 'spider', 'rat'];
  let starterPlaced = 0;
  for (const key of shuffledEntranceNeighbors) {
    if (starterPlaced >= 2) break;
    assignMonster(key, starterPool[starterPlaced]);
    starterPlaced += 1;
  }

  // Place 4 Jailers (guaranteed >= 3 chests, at least 1 in inner/mid)
  const unusedInner = innerRemaining.filter((k) => !used.has(k));
  const unusedMid = midRemaining.filter((k) => !used.has(k));
  const unusedOuter = outerRemaining.filter((k) => !used.has(k));

  const jailerCandidates: TileKey[] = [];
  if (unusedInner.length > 0) jailerCandidates.push(unusedInner.shift()!);
  while (jailerCandidates.length < 3 && unusedMid.length > 0) {
    jailerCandidates.push(unusedMid.shift()!);
  }
  while (jailerCandidates.length < 4) {
    const src = unusedOuter.length > 0 ? unusedOuter : unusedMid.length > 0 ? unusedMid : unusedInner;
    if (src.length === 0) return null;
    jailerCandidates.push(src.shift()!);
  }
  for (const k of jailerCandidates) {
    assignMonster(k, 'jailer');
  }

  // Fill remaining inner ring slots: weak monsters + at most 1 empty corridor
  const innerKinds: MonsterKind[] = shuffle(rng, ['rat', 'spider', 'skeleton', 'skeleton']);
  let innerCorridors = 0;
  for (const k of unusedInner) {
    if (innerCorridors < 1 && !areAdjacent(tiles[k], tiles[startKey]) && rng() < 0.35) {
      innerCorridors += 1;
      used.add(k);
      continue;
    }
    const kind = innerKinds.shift() ?? pick(rng, ['rat', 'spider', 'skeleton'] as const);
    assignMonster(k, kind);
  }

  // Fill remaining mid ring slots: weapons, scrolls, a couple corridors
  const midKinds: MonsterKind[] = shuffle(rng, ['skeleton', 'orc', 'orc', 'mummy', 'mummy', 'spider', 'skeleton']);
  let midCorridors = 0;
  for (const k of unusedMid) {
    if (midCorridors < 2 && rng() < 0.25) {
      midCorridors += 1;
      used.add(k);
      continue;
    }
    const kind = midKinds.shift() ?? pick(rng, ['skeleton', 'orc', 'mummy'] as const);
    assignMonster(k, kind);
  }

  // Fill remaining outer ring slots: elites + 1-2 corridors
  const outerKinds: MonsterKind[] = shuffle(rng, ['golem', 'shadow_knight', 'orc', 'mummy', 'golem', 'shadow_knight']);
  let outerCorridors = 0;
  for (const k of unusedOuter) {
    if (outerCorridors < 2 && rng() < 0.3) {
      outerCorridors += 1;
      used.add(k);
      continue;
    }
    const kind = outerKinds.shift() ?? pick(rng, ['golem', 'shadow_knight', 'orc'] as const);
    assignMonster(k, kind);
  }

  // Ensure entrance's remaining empty neighbor is a corridor or light monster (never Str >= 8)
  for (const dir of DIRECTIONS) {
    if (!tiles[startKey].doors[dir]) continue;
    const nk = toTileKey(DIR_OFFSET[dir].x, DIR_OFFSET[dir].y);
    const nt = tiles[nk];
    if (nt?.monster && nt.monster.strength >= 8) {
      nt.monster = createMonster(rng, 'skeleton', nextId);
    }
  }

  // Validate core invariants
  const loops = countLoops(tiles);
  if (loops < 7) return null;

  let jailerCount = 0;
  let chestCount = 0;
  let fountainCount = 0;
  let portalCount = 0;
  let bookCount = 0;
  let bossCount = 0;
  for (const k of placedKeys) {
    const t = tiles[k];
    if (t.monster?.kind === 'jailer') jailerCount += 1;
    if (t.chest) chestCount += 1;
    if (t.fountain) fountainCount += 1;
    if (t.portal) portalCount += 1;
    if (t.book) bookCount += 1;
    if (t.monster?.isBoss) bossCount += 1;
  }

  if (
    jailerCount < chestCount ||
    chestCount !== 3 ||
    fountainCount !== 3 ||
    portalCount !== 3 ||
    bookCount !== 2 ||
    bossCount !== 1
  ) {
    return null;
  }

  // Verify at least 2 weak starter monsters (Str <= 6) reachable without crossing Str >= 8
  const weakReached = new Set<TileKey>();
  const visitedCheck = new Set<TileKey>([startKey]);
  const q: TileKey[] = [startKey];
  while (q.length > 0) {
    const cur = tiles[q.shift()!];
    for (const dir of DIRECTIONS) {
      if (!cur.doors[dir]) continue;
      const nk = toTileKey(cur.x + DIR_OFFSET[dir].x, cur.y + DIR_OFFSET[dir].y);
      const nt = tiles[nk];
      if (!nt || visitedCheck.has(nk)) continue;
      if (nt.monster && nt.monster.strength >= 8) continue;
      visitedCheck.add(nk);
      if (nt.monster && nt.monster.strength <= 6) {
        weakReached.add(nk);
      }
      if (!nt.monster) {
        q.push(nk);
      }
    }
  }
  if (weakReached.size < 2) return null;

  // Verify doorway symmetry
  for (const k of placedKeys) {
    const t = tiles[k];
    for (const dir of DIRECTIONS) {
      const nk = toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y);
      const neighbor = tiles[nk];
      if (t.doors[dir]) {
        if (!neighbor || !neighbor.doors[OPPOSITE_DIR[dir]]) return null;
      } else if (neighbor && neighbor.doors[OPPOSITE_DIR[dir]]) {
        return null;
      }
    }
  }

  return { tiles, bossKey, seed };
}

export function generateDungeon(seed: number): { tiles: Record<TileKey, Tile>; bossKey: TileKey; seed: number } {
  for (let attempt = 0; attempt < 25; attempt++) {
    const result = tryGenerateOnce(seed + attempt);
    if (result) return result;
  }
  throw new Error(`Failed to generate valid dungeon from seed ${seed} after 25 attempts.`);
}
