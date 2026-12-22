import {
  ALL_SKILL_IDS,
  ALL_TRINKET_IDS,
  createChestBundle,
  createMonster,
} from './content';
import { mulberry32, pick, shuffle, type Rng } from './rng';
import {
  DIR_OFFSET,
  DIRECTIONS,
  OPPOSITE_DIR,
  toTileKey,
  type Coord,
  type Direction,
  type MonsterKind,
  type Tile,
  type TileKey,
  type ZoneId,
} from './types';

const VALLEY_COUNT = 15;
const MOUNTAINS_COUNT = 16;
const LAVA_COUNT = 15;
const TOTAL_TILE_COUNT = VALLEY_COUNT + MOUNTAINS_COUNT + LAVA_COUNT; // 46
const PORTAL_LABELS = ['α', 'β', 'γ'];

interface MacroTemplate {
  name: string;
  mountainsAnchor: Coord;
  lavaAnchor: Coord;
}

const MACRO_TEMPLATES: MacroTemplate[] = [
  { name: 'L-Bend', mountainsAnchor: { x: 4, y: 0 }, lavaAnchor: { x: 4, y: 4 } },
  { name: 'S-Curve', mountainsAnchor: { x: 4, y: -1 }, lavaAnchor: { x: 8, y: 1 } },
  { name: 'Ridge', mountainsAnchor: { x: 4, y: -2 }, lavaAnchor: { x: 7, y: 1 } },
  { name: 'Horseshoe', mountainsAnchor: { x: 4, y: 0 }, lavaAnchor: { x: 3, y: 4 } },
];

function transformCoord(c: Coord, rotation: number, flipX: boolean): Coord {
  let x = flipX ? -c.x : c.x;
  let y = c.y;
  for (let i = 0; i < rotation; i++) {
    const nx = -y;
    const ny = x;
    x = nx;
    y = ny;
  }
  return { x, y };
}

function manhattan(a: Coord, b: Coord): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function areAdjacent(a: Tile, b: Tile): boolean {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
}

function hasNeighborInSet(tile: Tile, keys: readonly TileKey[], tiles: Record<TileKey, Tile>): boolean {
  return keys.some((k) => tiles[k] && areAdjacent(tile, tiles[k]));
}

function makeEmptyTile(x: number, y: number, zone: ZoneId): Tile {
  return {
    key: toTileKey(x, y),
    x,
    y,
    doors: { N: false, E: false, S: false, W: false },
    kind: 'corridor',
    zone,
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

function countLoops(tiles: Record<TileKey, Tile>): number {
  const keys = Object.keys(tiles) as TileKey[];
  let directedEdges = 0;
  for (const key of keys) {
    const t = tiles[key];
    for (const dir of DIRECTIONS) {
      if (t.doors[dir]) directedEdges += 1;
    }
  }
  return directedEdges / 2 - keys.length + 1;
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
      const nextKey = toTileKey(current.x + DIR_OFFSET[dir].x, current.y + DIR_OFFSET[dir].y);
      if (tiles[nextKey] && dist[nextKey] === undefined) {
        dist[nextKey] = dist[currentKey] + 1;
        queue.push(nextKey);
      }
    }
  }
  return dist;
}

function getZoneComponents(tiles: Record<TileKey, Tile>, zoneKeys: TileKey[]): TileKey[][] {
  const zoneSet = new Set(zoneKeys);
  const visited = new Set<TileKey>();
  const comps: TileKey[][] = [];

  for (const start of zoneKeys) {
    if (visited.has(start)) continue;
    const comp: TileKey[] = [];
    const queue: TileKey[] = [start];
    visited.add(start);
    let idx = 0;
    while (idx < queue.length) {
      const k = queue[idx++];
      comp.push(k);
      const t = tiles[k];
      for (const dir of DIRECTIONS) {
        const nk = toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y);
        if (zoneSet.has(nk) && !visited.has(nk)) {
          visited.add(nk);
          queue.push(nk);
        }
      }
    }
    comps.push(comp);
  }
  return comps;
}

function isZoneDoorConnected(tiles: Record<TileKey, Tile>, zoneKeys: TileKey[]): boolean {
  if (zoneKeys.length === 0) return true;
  const zoneSet = new Set(zoneKeys);
  const visited = new Set<TileKey>([zoneKeys[0]]);
  const queue: TileKey[] = [zoneKeys[0]];
  let idx = 0;
  while (idx < queue.length) {
    const t = tiles[queue[idx++]];
    for (const dir of DIRECTIONS) {
      if (!t.doors[dir]) continue;
      const nk = toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y);
      if (zoneSet.has(nk) && !visited.has(nk)) {
        visited.add(nk);
        queue.push(nk);
      }
    }
  }
  return visited.size === zoneKeys.length;
}

function openInternalLoops(
  rng: Rng,
  tiles: Record<TileKey, Tile>,
  zoneKeys: TileKey[],
  loopRatio: number
): void {
  const zoneSet = new Set(zoneKeys);

  // First ensure the zone itself is connected via internal doors (spanning forest)
  const visited = new Set<TileKey>();
  const queue: TileKey[] = [];
  if (zoneKeys.length > 0) {
    visited.add(zoneKeys[0]);
    queue.push(zoneKeys[0]);
  }
  const runBfs = () => {
    let idx = 0;
    while (idx < queue.length) {
      const t = tiles[queue[idx++]];
      for (const dir of DIRECTIONS) {
        if (!t.doors[dir]) continue;
        const nk = toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y);
        if (zoneSet.has(nk) && !visited.has(nk)) {
          visited.add(nk);
          queue.push(nk);
        }
      }
    }
  };
  runBfs();

  let safety = 0;
  while (visited.size < zoneKeys.length && safety < 200) {
    safety += 1;
    let bridged = false;
    for (const k of shuffle(rng, Array.from(visited))) {
      const t = tiles[k];
      for (const dir of shuffle(rng, DIRECTIONS)) {
        const nk = toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y);
        if (zoneSet.has(nk) && !visited.has(nk)) {
          openDoor(tiles, t, dir);
          visited.add(nk);
          queue.push(nk);
          runBfs();
          bridged = true;
          break;
        }
      }
      if (bridged) break;
    }
    if (!bridged) break;
  }

  // Now open ~loopRatio of remaining adjacent internal same-zone pairs
  const candidatePairs: Array<{ a: Tile; dir: Direction }> = [];
  for (const key of zoneKeys) {
    const a = tiles[key];
    for (const dir of ['E', 'S'] as const) {
      if (a.doors[dir]) continue;
      const bKey = toTileKey(a.x + DIR_OFFSET[dir].x, a.y + DIR_OFFSET[dir].y);
      if (zoneSet.has(bKey)) {
        candidatePairs.push({ a, dir });
      }
    }
  }
  const shuffled = shuffle(rng, candidatePairs);
  const extraCount = Math.max(3, Math.round(shuffled.length * loopRatio));
  for (let i = 0; i < Math.min(extraCount, shuffled.length); i++) {
    openDoor(tiles, shuffled[i].a, shuffled[i].dir);
  }
}

interface PassChoice {
  cell: Coord;
  fromKey: TileKey;
  fromDir: Direction;
}

function findBorderPassCandidates(
  tiles: Record<TileKey, Tile>,
  sourceZone: ZoneId,
  avoidZone: ZoneId | null,
  excludeSourceKey: TileKey | null,
  targetAnchor: Coord
): PassChoice[] {
  const candidates: PassChoice[] = [];
  const seen = new Set<TileKey>();

  for (const t of Object.values(tiles)) {
    if (t.zone !== sourceZone) continue;
    if (excludeSourceKey && t.key === excludeSourceKey) continue;
    for (const dir of DIRECTIONS) {
      const nx = t.x + DIR_OFFSET[dir].x;
      const ny = t.y + DIR_OFFSET[dir].y;
      const nk = toTileKey(nx, ny);
      if (tiles[nk] || seen.has(nk)) continue;

      if (avoidZone) {
        const touchesAvoid = DIRECTIONS.some((d2) => {
          const adj = tiles[toTileKey(nx + DIR_OFFSET[d2].x, ny + DIR_OFFSET[d2].y)];
          return adj && adj.zone === avoidZone;
        });
        if (touchesAvoid) continue;
      }

      seen.add(nk);
      candidates.push({ cell: { x: nx, y: ny }, fromKey: t.key, fromDir: dir });
    }
  }

  candidates.sort((a, b) => manhattan(a.cell, targetAnchor) - manhattan(b.cell, targetAnchor));
  return candidates;
}

function pickTwoSpacedPasses(rng: Rng, candidates: PassChoice[]): [PassChoice, PassChoice] | null {
  if (candidates.length < 2) return null;
  const topPool = candidates.slice(0, Math.min(6, candidates.length));
  const p1 = pick(rng, topPool);

  const spacedDiffSource = candidates.filter(
    (c) =>
      c.fromKey !== p1.fromKey &&
      manhattan(c.cell, p1.cell) >= 2 &&
      manhattan(c.cell, p1.cell) <= 4
  );
  const spacedAny = candidates.filter((c) => manhattan(c.cell, p1.cell) >= 2);
  const pool2 = spacedDiffSource.length > 0 ? spacedDiffSource : spacedAny;
  if (pool2.length === 0) return null;
  const p2 = pick(rng, pool2.slice(0, Math.min(5, pool2.length)));
  return [p1, p2];
}

function growZoneCluster(
  rng: Rng,
  tiles: Record<TileKey, Tile>,
  zone: ZoneId,
  seedKeys: TileKey[],
  targetCount: number,
  anchor: Coord,
  avoidAnchor: Coord | null
): TileKey[] | null {
  const zoneKeys = [...seedKeys];
  let safety = 0;

  while (zoneKeys.length < targetCount && safety < 500) {
    safety += 1;
    const comps = getZoneComponents(tiles, zoneKeys);

    // Collect unique empty cells orthogonally adjacent to any tile in this zone
    const frontierMap = new Map<TileKey, { coord: Coord; parentKey: TileKey; dir: Direction }[]>();
    for (const k of zoneKeys) {
      const t = tiles[k];
      for (const dir of DIRECTIONS) {
        const nx = t.x + DIR_OFFSET[dir].x;
        const ny = t.y + DIR_OFFSET[dir].y;
        const nk = toTileKey(nx, ny);
        if (tiles[nk]) continue;
        const arr = frontierMap.get(nk) ?? [];
        arr.push({ coord: { x: nx, y: ny }, parentKey: k, dir });
        frontierMap.set(nk, arr);
      }
    }

    if (frontierMap.size === 0) break;

    const scored: Array<{ key: TileKey; entries: { coord: Coord; parentKey: TileKey; dir: Direction }[]; score: number }> = [];
    for (const [nk, entries] of frontierMap.entries()) {
      const c = entries[0].coord;
      let score = manhattan(c, anchor) * 1.4 + rng() * 1.8;

      if (avoidAnchor) {
        score -= manhattan(c, avoidAnchor) * 0.45;
      }

      // Strongly reward bridging disconnected pass components!
      if (comps.length > 1) {
        const d0 = Math.min(...comps[0].map((ck) => manhattan(c, tiles[ck])));
        const d1 = Math.min(...comps[1].map((ck) => manhattan(c, tiles[ck])));
        score = (d0 + d1) * 1.9 + rng() * 0.8;
      } else {
        // Keep clusters pleasantly compact (prefer cells touching 2+ tiles of same zone)
        if (entries.length >= 2) score -= 0.7;
      }

      scored.push({ key: nk, entries, score });
    }

    scored.sort((a, b) => a.score - b.score);
    const chosen = pick(rng, scored.slice(0, Math.min(3, scored.length)));
    const entry = pick(rng, chosen.entries);

    const newTile = makeEmptyTile(entry.coord.x, entry.coord.y, zone);
    tiles[chosen.key] = newTile;
    openDoor(tiles, tiles[entry.parentKey], entry.dir);
    zoneKeys.push(chosen.key);
  }

  if (zoneKeys.length !== targetCount) return null;
  return zoneKeys;
}

function tryGenerateOnce(seed: number): { tiles: Record<TileKey, Tile>; bossKey: TileKey; seed: number } | null {
  const rng: Rng = mulberry32(seed);
  let itemCounter = 1;
  const nextId = () => `g_${seed}_${itemCounter++}`;

  const tpl = pick(rng, MACRO_TEMPLATES);
  const rotation = Math.floor(rng() * 4);
  const flipX = rng() < 0.5;
  const valleyAnchor = { x: 0, y: 0 };
  const mountainsAnchor = transformCoord(tpl.mountainsAnchor, rotation, flipX);
  const lavaAnchor = transformCoord(tpl.lavaAnchor, rotation, flipX);

  const tiles: Record<TileKey, Tile> = {};
  const startKey = toTileKey(0, 0);
  tiles[startKey] = makeEmptyTile(0, 0, 'valley');
  tiles[startKey].kind = 'entrance';
  tiles[startKey].visited = true;
  tiles[startKey].revealed = true;

  // Give Entrance 3 immediate Valley exits
  const valleySeeds: TileKey[] = [startKey];
  const initialDirs = shuffle(rng, DIRECTIONS).slice(0, 3);
  for (const dir of initialDirs) {
    const nx = DIR_OFFSET[dir].x;
    const ny = DIR_OFFSET[dir].y;
    const key = toTileKey(nx, ny);
    tiles[key] = makeEmptyTile(nx, ny, 'valley');
    openDoor(tiles, tiles[startKey], dir);
    valleySeeds.push(key);
  }

  // 1. Grow Valley (15 tiles)
  const valleyKeys = growZoneCluster(rng, tiles, 'valley', valleySeeds, VALLEY_COUNT, valleyAnchor, lavaAnchor);
  if (!valleyKeys) return null;
  openInternalLoops(rng, tiles, valleyKeys, 0.44);

  // 2. Create 2 spaced passes Valley -> Mountains and grow Mountains (16 tiles)
  const mCandidates = findBorderPassCandidates(tiles, 'valley', null, startKey, mountainsAnchor);
  const mPasses = pickTwoSpacedPasses(rng, mCandidates);
  if (!mPasses) return null;

  const mountainPassKeys: TileKey[] = [];
  for (const p of mPasses) {
    const mk = toTileKey(p.cell.x, p.cell.y);
    tiles[mk] = makeEmptyTile(p.cell.x, p.cell.y, 'mountains');
    openDoor(tiles, tiles[p.fromKey], p.fromDir);
    mountainPassKeys.push(mk);
  }
  const mountainKeys = growZoneCluster(
    rng,
    tiles,
    'mountains',
    mountainPassKeys,
    MOUNTAINS_COUNT,
    mountainsAnchor,
    valleyAnchor
  );
  if (!mountainKeys) return null;
  openInternalLoops(rng, tiles, mountainKeys, 0.44);
  if (!isZoneDoorConnected(tiles, mountainKeys)) return null;

  // 3. Create 2 spaced passes Mountains -> Lava and grow Lava (15 tiles)
  const lCandidates = findBorderPassCandidates(tiles, 'mountains', 'valley', null, lavaAnchor);
  const lPasses = pickTwoSpacedPasses(rng, lCandidates);
  if (!lPasses) return null;

  const lavaPassKeys: TileKey[] = [];
  for (const p of lPasses) {
    const lk = toTileKey(p.cell.x, p.cell.y);
    tiles[lk] = makeEmptyTile(p.cell.x, p.cell.y, 'lava');
    openDoor(tiles, tiles[p.fromKey], p.fromDir);
    lavaPassKeys.push(lk);
  }
  const lavaKeys = growZoneCluster(
    rng,
    tiles,
    'lava',
    lavaPassKeys,
    LAVA_COUNT,
    lavaAnchor,
    mountainsAnchor
  );
  if (!lavaKeys) return null;
  openInternalLoops(rng, tiles, lavaKeys, 0.44);
  if (!isZoneDoorConnected(tiles, lavaKeys)) return null;

  // 4. Compute BFS distances from Entrance
  const allKeys = Object.keys(tiles) as TileKey[];
  if (allKeys.length !== TOTAL_TILE_COUNT) return null;
  const distances = computeDistances(tiles, startKey);
  if (Object.keys(distances).length !== TOTAL_TILE_COUNT) return null;
  for (const k of allKeys) tiles[k].distance = distances[k];

  const used = new Set<TileKey>([startKey]);
  const lavaPassSet = new Set(lavaPassKeys);

  // 5. Boss Lair (deepest non-border tile in Lava)
  const bossCandidates = lavaKeys
    .filter((k) => !lavaPassSet.has(k))
    .sort((a, b) => tiles[b].distance - tiles[a].distance);
  if (bossCandidates.length === 0) return null;
  const maxBossDist = tiles[bossCandidates[0]].distance;
  const bossKey = pick(rng, bossCandidates.filter((k) => tiles[k].distance >= maxBossDist - 1));
  tiles[bossKey].kind = 'boss';
  tiles[bossKey].monster = createMonster(rng, 'boss', nextId);
  used.add(bossKey);

  // 6. Portals (1 per biome: α Valley, β Mountains, γ Lava)
  const vPortalPool = shuffle(rng, valleyKeys.filter((k) => !used.has(k) && tiles[k].distance >= 2));
  const mPortalPool = shuffle(rng, mountainKeys.filter((k) => !used.has(k)));
  const lPortalPool = shuffle(
    rng,
    lavaKeys.filter((k) => !used.has(k) && !areAdjacent(tiles[k], tiles[bossKey]))
  );
  const pKeys = [vPortalPool[0], mPortalPool[0], lPortalPool[0]];
  if (pKeys.some((k) => !k)) return null;
  for (let i = 0; i < 3; i++) {
    tiles[pKeys[i]].kind = 'portal';
    tiles[pKeys[i]].portal = { activated: false, label: PORTAL_LABELS[i] };
    used.add(pKeys[i]);
  }

  // 7. Fountains (2 total: 1 Valley, 1 Mountains; 0 in Lava)
  const fountainKeys: TileKey[] = [];
  const vFntn = shuffle(
    rng,
    valleyKeys.filter((k) => !used.has(k) && tiles[k].distance >= 2 && !areAdjacent(tiles[k], tiles[startKey]))
  )[0];
  if (!vFntn) return null;
  tiles[vFntn].kind = 'fountain';
  tiles[vFntn].fountain = { active: true };
  fountainKeys.push(vFntn);
  used.add(vFntn);

  const mFntn = shuffle(
    rng,
    mountainKeys.filter((k) => !used.has(k) && !hasNeighborInSet(tiles[k], fountainKeys, tiles))
  )[0];
  if (!mFntn) return null;
  tiles[mFntn].kind = 'fountain';
  tiles[mFntn].fountain = { active: true };
  fountainKeys.push(mFntn);
  used.add(mFntn);

  // 8. Books of Knowledge (2 total: Book 1 in Valley close to Start, Book 2 in Mountains)
  const bookSkillPool = shuffle(rng, ALL_SKILL_IDS).slice(0, 6);
  const book1 =
    shuffle(rng, valleyKeys.filter((k) => !used.has(k) && tiles[k].distance === 2))[0] ??
    shuffle(rng, valleyKeys.filter((k) => !used.has(k) && tiles[k].distance <= 3))[0];
  if (!book1) return null;
  tiles[book1].kind = 'book';
  tiles[book1].book = { read: false, options: bookSkillPool.slice(0, 3) };
  used.add(book1);

  const book2 = shuffle(
    rng,
    mountainKeys.filter((k) => !used.has(k) && !areAdjacent(tiles[k], tiles[book1]))
  )[0];
  if (!book2) return null;
  tiles[book2].kind = 'book';
  tiles[book2].book = { read: false, options: bookSkillPool.slice(3, 6) };
  used.add(book2);

  // 9. Locked Chests (3 total: 1 per biome, 3 unique artifacts)
  const chestTrinkets = shuffle(rng, ALL_TRINKET_IDS).slice(0, 3);
  const vChest = shuffle(rng, valleyKeys.filter((k) => !used.has(k) && tiles[k].distance >= 2))[0];
  const mChest = shuffle(rng, mountainKeys.filter((k) => !used.has(k)))[0];
  const lChest = shuffle(
    rng,
    lavaKeys.filter((k) => !used.has(k) && !areAdjacent(tiles[k], tiles[bossKey]))
  )[0];
  const cKeys = [vChest, mChest, lChest];
  if (cKeys.some((k) => !k)) return null;
  for (let i = 0; i < 3; i++) {
    tiles[cKeys[i]].kind = 'chest';
    tiles[cKeys[i]].chest = {
      opened: false,
      trinketId: chestTrinkets[i],
      bundle: createChestBundle(rng, nextId),
    };
    used.add(cKeys[i]);
  }

  // Helper to assign monsters
  const assignMonster = (key: TileKey, kind: MonsterKind) => {
    tiles[key].kind = 'monster';
    tiles[key].monster = createMonster(rng, kind, nextId);
    used.add(key);
  };

  // 10. Valley Monsters & Clearings
  const entranceNeighbors = DIRECTIONS.filter((d) => tiles[startKey].doors[d])
    .map((d) => toTileKey(DIR_OFFSET[d].x, DIR_OFFSET[d].y))
    .filter((k) => !used.has(k));
  const starterOrder = shuffle(rng, entranceNeighbors);
  const starterKinds: MonsterKind[] = ['rat', 'spider'];
  for (let i = 0; i < Math.min(2, starterOrder.length); i++) {
    assignMonster(starterOrder[i], starterKinds[i]);
  }

  const valleyRem = shuffle(rng, valleyKeys.filter((k) => !used.has(k)));
  const vJailerPool = valleyRem.filter((k) => !areAdjacent(tiles[k], tiles[startKey]));
  if (vJailerPool.length === 0) return null;
  assignMonster(vJailerPool[0], 'jailer');

  const vFill = valleyRem.filter((k) => !used.has(k));
  const vKinds: MonsterKind[] = shuffle(rng, ['rat', 'spider', 'skeleton', 'skeleton', 'rat']);
  let vEmpty = 0;
  for (const k of vFill) {
    if (vEmpty < 2 && rng() < 0.4) {
      vEmpty += 1;
      used.add(k);
      continue;
    }
    const kind = vKinds.shift() ?? pick(rng, ['rat', 'spider', 'skeleton'] as const);
    if (areAdjacent(tiles[k], tiles[startKey]) && kind === 'skeleton') {
      assignMonster(k, 'spider');
    } else {
      assignMonster(k, kind);
    }
  }

  // 11. Mountains Monsters & Clearings
  const mRem = shuffle(rng, mountainKeys.filter((k) => !used.has(k)));
  if (mRem.length < 2) return null;
  assignMonster(mRem[0], 'jailer');
  assignMonster(mRem[1], 'jailer');

  const mFill = mRem.slice(2);
  const mKinds: MonsterKind[] = shuffle(rng, ['skeleton', 'skeleton', 'orc', 'orc', 'mummy', 'mummy', 'orc', 'mummy']);
  let mEmpty = 0;
  for (const k of mFill) {
    if (mEmpty < 3 && rng() < 0.32) {
      mEmpty += 1;
      used.add(k);
      continue;
    }
    const kind = mKinds.shift() ?? pick(rng, ['skeleton', 'orc', 'mummy'] as const);
    assignMonster(k, kind);
  }

  // 12. Lava Monsters & Clearings
  const lRem = shuffle(rng, lavaKeys.filter((k) => !used.has(k)));
  if (lRem.length < 5) return null;
  assignMonster(lRem[0], 'jailer');
  assignMonster(lRem[1], 'golem');
  assignMonster(lRem[2], 'golem');
  assignMonster(lRem[3], 'shadow_knight');
  assignMonster(lRem[4], 'shadow_knight');

  const lFill = lRem.slice(5);
  const lKinds: MonsterKind[] = shuffle(rng, ['orc', 'mummy', 'orc', 'mummy', 'golem', 'shadow_knight']);
  let lEmpty = 0;
  for (const k of lFill) {
    if (lEmpty < 3 && rng() < 0.4) {
      lEmpty += 1;
      used.add(k);
      continue;
    }
    const kind = lKinds.shift() ?? pick(rng, ['orc', 'mummy'] as const);
    assignMonster(k, kind);
  }

  // 13. Safety Guards
  // Entrance neighbors must never be Str >= 8
  for (const dir of DIRECTIONS) {
    if (!tiles[startKey].doors[dir]) continue;
    const nt = tiles[toTileKey(DIR_OFFSET[dir].x, DIR_OFFSET[dir].y)];
    if (nt?.monster && nt.monster.strength >= 8) {
      nt.monster = createMonster(rng, 'spider', nextId);
    }
  }

  // At least 1 of the 2 Valley->Mountains pass tiles must be safe or Str <= 8
  if (mountainPassKeys.every((k) => tiles[k].monster && tiles[k].monster!.strength >= 9)) {
    const pickPass = tiles[pick(rng, mountainPassKeys)];
    pickPass.monster = createMonster(rng, 'skeleton', nextId);
  }

  // At least 1 of the 2 Mountains->Lava pass tiles must be safe or Str <= 10
  if (lavaPassKeys.every((k) => tiles[k].monster && tiles[k].monster!.strength >= 12)) {
    const pickPass = tiles[pick(rng, lavaPassKeys)];
    pickPass.monster = createMonster(rng, 'orc', nextId);
  }

  // 14. Validate invariants
  let vmDoors = 0;
  let mlDoors = 0;
  let vlDoors = 0;
  let jailerCount = 0;
  let chestCount = 0;
  let fountainCount = 0;
  let portalCount = 0;
  let bookCount = 0;
  let bossCount = 0;

  for (const k of allKeys) {
    const t = tiles[k];
    if (t.monster?.kind === 'jailer') jailerCount += 1;
    if (t.chest) chestCount += 1;
    if (t.fountain) fountainCount += 1;
    if (t.portal) portalCount += 1;
    if (t.book) bookCount += 1;
    if (t.monster?.isBoss) bossCount += 1;

    for (const dir of DIRECTIONS) {
      const nk = toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y);
      const nb = tiles[nk];
      if (t.doors[dir]) {
        if (!nb || !nb.doors[OPPOSITE_DIR[dir]]) return null;
        if (t.zone !== nb.zone) {
          if (t.zone === 'valley' && nb.zone === 'mountains') vmDoors += 1;
          else if (t.zone === 'mountains' && nb.zone === 'lava') mlDoors += 1;
          else if (
            (t.zone === 'valley' && nb.zone === 'lava') ||
            (t.zone === 'lava' && nb.zone === 'valley')
          ) {
            vlDoors += 1;
          }
        }
      } else if (nb && nb.doors[OPPOSITE_DIR[dir]]) {
        return null;
      }
    }
  }

  if (
    vmDoors !== 2 ||
    mlDoors !== 2 ||
    vlDoors !== 0 ||
    countLoops(tiles) < 10 ||
    jailerCount < chestCount ||
    chestCount !== 3 ||
    fountainCount !== 2 ||
    portalCount !== 3 ||
    bookCount !== 2 ||
    bossCount !== 1 ||
    tiles[bossKey].zone !== 'lava'
  ) {
    return null;
  }

  // Verify >= 2 weak starter monsters (Str <= 6) reachable from Entrance without crossing Str >= 8
  const weakReached = new Set<TileKey>();
  const seen = new Set<TileKey>([startKey]);
  const q: TileKey[] = [startKey];
  while (q.length > 0) {
    const cur = tiles[q.shift()!];
    for (const dir of DIRECTIONS) {
      if (!cur.doors[dir]) continue;
      const nk = toTileKey(cur.x + DIR_OFFSET[dir].x, cur.y + DIR_OFFSET[dir].y);
      const nt = tiles[nk];
      if (!nt || seen.has(nk)) continue;
      if (nt.monster && nt.monster.strength >= 8) continue;
      seen.add(nk);
      if (nt.monster && nt.monster.strength <= 6) weakReached.add(nk);
      if (!nt.monster) q.push(nk);
    }
  }
  if (weakReached.size < 2) return null;

  return { tiles, bossKey, seed };
}

export function generateDungeon(seed: number): { tiles: Record<TileKey, Tile>; bossKey: TileKey; seed: number } {
  for (let attempt = 0; attempt < 40; attempt++) {
    const result = tryGenerateOnce(seed + attempt);
    if (result) return result;
  }
  throw new Error(`Failed to generate valid 3-biome dungeon from seed ${seed} after 40 attempts.`);
}
