import {
  ALL_TRINKET_IDS,
  COMBAT_SKILL_IDS,
  COMBAT_TRINKET_IDS,
  SUPPORT_SKILL_IDS,
  createChestBundle,
  createMonster,
} from './content';
import { mulberry32, pick, shuffle, type Rng } from './rng';
import {
  DIR_OFFSET,
  DIRECTIONS,
  OPPOSITE_DIR,
  hexDist,
  toTileKey,
  type Coord,
  type Direction,
  type MonsterKind,
  type Tile,
  type TileKey,
  type ZoneId,
} from './types';

export const HEX_R = 34;
export const BOSS_GAP_PX = 78;
export const BLACK_HOLE_SIZE = 220;
const GAP_PX = 62;
const JITTER_AMP = 0.13 * HEX_R * 1.65;

const OUTER_COUNT = 15;
const MID_COUNT = 16;
const CORE_COUNT = 15;
const TOTAL_TILE_COUNT = OUTER_COUNT + MID_COUNT + CORE_COUNT; // 46

interface MacroTemplate {
  name: string;
  midAnchor: Coord;
  coreAnchor: Coord;
}

const MACRO_TEMPLATES: MacroTemplate[] = [
  { name: 'Spiral Arm', midAnchor: { x: 4, y: -1 }, coreAnchor: { x: 7, y: 1 } },
  { name: 'Coreward Arc', midAnchor: { x: 4, y: -2 }, coreAnchor: { x: 8, y: -2 } },
  { name: 'Twin Nebula', midAnchor: { x: 4, y: 0 }, coreAnchor: { x: 7, y: -3 } },
  { name: 'Horseshoe Rift', midAnchor: { x: 4, y: -1 }, coreAnchor: { x: 4, y: 3 } },
];

function rotateHex(c: Coord, steps: number): Coord {
  let q = c.x;
  let r = c.y;
  for (let i = 0; i < steps; i++) {
    const s = -q - r;
    q = -r;
    r = -s;
  }
  return { x: q, y: r };
}

function mirrorHex(c: Coord, flip: boolean): Coord {
  return flip ? { x: c.x, y: -c.x - c.y } : { x: c.x, y: c.y };
}

export function axialToPx(q: number, r: number): { x: number; y: number } {
  return {
    x: q * (HEX_R * 1.5),
    y: (r + q / 2) * (HEX_R * Math.sqrt(3)),
  };
}

function areAdjacent(a: Tile, b: Tile): boolean {
  return hexDist(a, b) === 1;
}

function hasNeighborInSet(tile: Tile, keys: readonly TileKey[], tiles: Record<TileKey, Tile>): boolean {
  return keys.some((k) => tiles[k] && areAdjacent(tile, tiles[k]));
}

function makeEmptyDoors(): Record<Direction, boolean> {
  return { E: false, NE: false, NW: false, W: false, SW: false, SE: false };
}

function makeEmptyTile(q: number, r: number, zone: ZoneId): Tile {
  const p = axialToPx(q, r);
  return {
    key: toTileKey(q, r),
    x: q,
    y: r,
    bx: p.x,
    by: p.y,
    px: p.x,
    py: p.y,
    doors: makeEmptyDoors(),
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

function getZoneHexComponents(tiles: Record<TileKey, Tile>, zoneKeys: TileKey[]): TileKey[][] {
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

function openSparseInternalLoops(
  rng: Rng,
  tiles: Record<TileKey, Tile>,
  zoneKeys: TileKey[],
  loopRatio: number,
  excludeLoopKeys?: ReadonlySet<TileKey>
): void {
  const zoneSet = new Set(zoneKeys);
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
      if (excludeLoopKeys?.has(k)) continue;
      const t = tiles[k];
      for (const dir of shuffle(rng, DIRECTIONS)) {
        const nk = toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y);
        if (zoneSet.has(nk) && !visited.has(nk) && !excludeLoopKeys?.has(nk)) {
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

  // Only examine half the directions so each undirected pair is considered once
  const candidatePairs: Array<{ a: Tile; dir: Direction }> = [];
  for (const key of zoneKeys) {
    if (excludeLoopKeys?.has(key)) continue;
    const a = tiles[key];
    for (const dir of ['E', 'NE', 'NW'] as const) {
      if (a.doors[dir]) continue;
      const bKey = toTileKey(a.x + DIR_OFFSET[dir].x, a.y + DIR_OFFSET[dir].y);
      if (zoneSet.has(bKey) && !excludeLoopKeys?.has(bKey)) {
        candidatePairs.push({ a, dir });
      }
    }
  }
  const shuffled = shuffle(rng, candidatePairs);
  const extraCount = Math.max(2, Math.round(shuffled.length * loopRatio));
  for (let i = 0; i < Math.min(extraCount, shuffled.length); i++) {
    openDoor(tiles, shuffled[i].a, shuffled[i].dir);
  }
}

/**
 * Returns true if removing any single Mid Rim tile disconnects ALL Outer->Mid passes
 * from ALL Mid->Core bridgeheads inside Mid Rim (a single-tile articulation choke).
 */
function hasMidRimArticulationChoke(
  tiles: Record<TileKey, Tile>,
  midKeys: readonly TileKey[],
  midPassKeys: readonly TileKey[],
  midToCoreBridgeKeys: readonly TileKey[]
): boolean {
  const uniqueEntries = Array.from(new Set(midPassKeys));
  const uniqueExits = Array.from(new Set(midToCoreBridgeKeys));
  if (uniqueEntries.length < 2 || uniqueExits.length < 2) return true;

  const midSet = new Set(midKeys);
  for (const blocked of midKeys) {
    const starts = uniqueEntries.filter((k) => k !== blocked);
    const targets = new Set(uniqueExits.filter((k) => k !== blocked));
    if (starts.length === 0 || targets.size === 0) return true;

    const seen = new Set<TileKey>(starts);
    const queue = [...starts];
    let idx = 0;
    let reached = false;
    while (idx < queue.length) {
      const cur = queue[idx++];
      if (targets.has(cur)) {
        reached = true;
        break;
      }
      const t = tiles[cur];
      for (const dir of DIRECTIONS) {
        if (!t.doors[dir]) continue;
        const nk = toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y);
        if (nk === blocked || !midSet.has(nk) || seen.has(nk)) continue;
        seen.add(nk);
        queue.push(nk);
      }
    }
    if (!reached) return true;
  }
  return false;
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

  candidates.sort((a, b) => hexDist(a.cell, targetAnchor) - hexDist(b.cell, targetAnchor));
  return candidates;
}

function pickTwoSpacedPasses(rng: Rng, candidates: PassChoice[]): [PassChoice, PassChoice] | null {
  if (candidates.length < 2) return null;
  const topPool = candidates.slice(0, Math.min(6, candidates.length));
  const p1 = pick(rng, topPool);

  const spacedDiffSource = candidates.filter(
    (c) =>
      c.fromKey !== p1.fromKey &&
      hexDist(c.cell, p1.cell) >= 2 &&
      hexDist(c.cell, p1.cell) <= 4
  );
  const spacedAny = candidates.filter((c) => hexDist(c.cell, p1.cell) >= 2);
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
    const comps = getZoneHexComponents(tiles, zoneKeys);

    const frontierMap = new Map<
      TileKey,
      { coord: Coord; parentKey: TileKey; dir: Direction }[]
    >();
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

    const scored: Array<{
      key: TileKey;
      entries: { coord: Coord; parentKey: TileKey; dir: Direction }[];
      score: number;
    }> = [];
    for (const [nk, entries] of frontierMap.entries()) {
      const c = entries[0].coord;
      let score = hexDist(c, anchor) * 1.45 + rng() * 1.7;

      if (avoidAnchor) {
        score -= hexDist(c, avoidAnchor) * 0.4;
      }

      if (comps.length > 1) {
        const d0 = Math.min(...comps[0].map((ck) => hexDist(c, tiles[ck])));
        const d1 = Math.min(...comps[1].map((ck) => hexDist(c, tiles[ck])));
        score = (d0 + d1) * 1.9 + rng() * 0.7;
      } else if (entries.length >= 2) {
        score -= 0.7;
      }

      scored.push({ key: nk, entries, score });
    }

    scored.sort((a, b) => a.score - b.score);
    const chosen = pick(rng, scored.slice(0, Math.min(3, scored.length)));
    const entry = pick(rng, chosen.entries);

    tiles[chosen.key] = makeEmptyTile(entry.coord.x, entry.coord.y, zone);
    openDoor(tiles, tiles[entry.parentKey], entry.dir);
    zoneKeys.push(chosen.key);
  }

  return zoneKeys.length === targetCount ? zoneKeys : null;
}

export interface GeneratedGalaxy {
  tiles: Record<TileKey, Tile>;
  bossKey: TileKey;
  seed: number;
  macroName: string;
}

function tryGenerateOnce(attemptSeed: number, originalSeed: number): GeneratedGalaxy | null {
  const rng: Rng = mulberry32(attemptSeed);
  let itemCounter = 1;
  const nextId = () => `g_${originalSeed}_${itemCounter++}`;

  const tpl = pick(rng, MACRO_TEMPLATES);
  const rot = Math.floor(rng() * 6);
  const flip = rng() < 0.5;
  const outerAnchor: Coord = { x: 0, y: 0 };
  const midAnchor = rotateHex(mirrorHex(tpl.midAnchor, flip), rot);
  const coreAnchor = rotateHex(mirrorHex(tpl.coreAnchor, flip), rot);

  const tiles: Record<TileKey, Tile> = {};
  const startKey = toTileKey(0, 0);
  tiles[startKey] = makeEmptyTile(0, 0, 'outer');
  tiles[startKey].kind = 'entrance';
  tiles[startKey].visited = true;
  tiles[startKey].revealed = true;

  // Give Crash-Warp Start 3 evenly spaced hex jumpgates
  const outerSeeds: TileKey[] = [startKey];
  const baseIdx = [0, 2, 4];
  for (const bi of baseIdx) {
    const dir = DIRECTIONS[(bi + rot) % 6];
    const nx = DIR_OFFSET[dir].x;
    const ny = DIR_OFFSET[dir].y;
    const key = toTileKey(nx, ny);
    tiles[key] = makeEmptyTile(nx, ny, 'outer');
    openDoor(tiles, tiles[startKey], dir);
    outerSeeds.push(key);
  }

  // 1. Grow Outer Rim (15) — keep Start strictly at 3 clean 120° spokes
  const outerKeys = growZoneCluster(
    rng,
    tiles,
    'outer',
    outerSeeds,
    OUTER_COUNT,
    outerAnchor,
    coreAnchor
  );
  if (!outerKeys) return null;
  const startExclude = new Set<TileKey>([startKey]);
  openSparseInternalLoops(rng, tiles, outerKeys, 0.24, startExclude);
  if (!isZoneDoorConnected(tiles, outerKeys)) return null;

  // 2. Outer -> Mid 2 spaced bridges & grow Mid Rim (16)
  const mCandidates = findBorderPassCandidates(tiles, 'outer', null, startKey, midAnchor);
  const mPasses = pickTwoSpacedPasses(rng, mCandidates);
  if (!mPasses) return null;

  const midPassKeys: TileKey[] = [];
  for (const p of mPasses) {
    const mk = toTileKey(p.cell.x, p.cell.y);
    tiles[mk] = makeEmptyTile(p.cell.x, p.cell.y, 'mid');
    openDoor(tiles, tiles[p.fromKey], p.fromDir);
    midPassKeys.push(mk);
  }
  const midKeys = growZoneCluster(
    rng,
    tiles,
    'mid',
    midPassKeys,
    MID_COUNT,
    midAnchor,
    outerAnchor
  );
  if (!midKeys) return null;
  openSparseInternalLoops(rng, tiles, midKeys, 0.26);
  if (!isZoneDoorConnected(tiles, midKeys)) return null;

  // 3. Mid -> Core 2 spaced bridges & grow Galactic Core (15)
  const cCandidates = findBorderPassCandidates(tiles, 'mid', 'outer', null, coreAnchor);
  const cPasses = pickTwoSpacedPasses(rng, cCandidates);
  if (!cPasses) return null;

  const midToCoreBridgeKeys = cPasses.map((p) => p.fromKey);
  if (hasMidRimArticulationChoke(tiles, midKeys, midPassKeys, midToCoreBridgeKeys)) {
    return null;
  }

  const corePassKeys: TileKey[] = [];
  for (const p of cPasses) {
    const ck = toTileKey(p.cell.x, p.cell.y);
    tiles[ck] = makeEmptyTile(p.cell.x, p.cell.y, 'core');
    openDoor(tiles, tiles[p.fromKey], p.fromDir);
    corePassKeys.push(ck);
  }
  const coreKeys = growZoneCluster(
    rng,
    tiles,
    'core',
    corePassKeys,
    CORE_COUNT,
    coreAnchor,
    midAnchor
  );
  if (!coreKeys) return null;
  openSparseInternalLoops(rng, tiles, coreKeys, 0.22);
  if (!isZoneDoorConnected(tiles, coreKeys)) return null;

  // 4. Compute BFS distances from Start
  const allKeys = Object.keys(tiles) as TileKey[];
  if (allKeys.length !== TOTAL_TILE_COUNT) return null;
  const distances = computeDistances(tiles, startKey);
  if (Object.keys(distances).length !== TOTAL_TILE_COUNT) return null;
  for (const k of allKeys) tiles[k].distance = distances[k];

  // 5. Compute Void Gap push-apart pixel coordinates + deterministic organic jitter
  const centroidOf = (keys: TileKey[]) => {
    let sx = 0;
    let sy = 0;
    for (const k of keys) {
      const p = axialToPx(tiles[k].x, tiles[k].y);
      sx += p.x;
      sy += p.y;
    }
    return { x: sx / keys.length, y: sy / keys.length };
  };
  const cOuter = centroidOf(outerKeys);
  const cMid = centroidOf(midKeys);
  const cCore = centroidOf(coreKeys);
  const normVec = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const l = Math.hypot(dx, dy) || 1;
    return { x: dx / l, y: dy / l };
  };
  const uOM = normVec(cOuter, cMid);
  const uMC = normVec(cMid, cCore);

  const shiftMid = { x: uOM.x * GAP_PX, y: uOM.y * GAP_PX };
  const shiftCore = { x: (uOM.x + uMC.x) * GAP_PX, y: (uOM.y + uMC.y) * GAP_PX };

  for (const k of allKeys) {
    const t = tiles[k];
    const base = axialToPx(t.x, t.y);
    const sh = t.zone === 'outer' ? { x: 0, y: 0 } : t.zone === 'mid' ? shiftMid : shiftCore;
    t.bx = base.x + sh.x;
    t.by = base.y + sh.y;
    t.px = t.bx + (rng() * 2 - 1) * JITTER_AMP;
    t.py = t.by + (rng() * 2 - 1) * JITTER_AMP;
  }

  // Ensure comfortable minimum spacing between all star pairs
  for (let i = 0; i < allKeys.length; i++) {
    for (let j = i + 1; j < allKeys.length; j++) {
      const a = tiles[allKeys[i]];
      const b = tiles[allKeys[j]];
      if (Math.hypot(a.px - b.px, a.py - b.py) < 36) return null;
    }
  }

  const used = new Set<TileKey>([startKey]);
  const midPassSet = new Set(midPassKeys);
  const corePassSet = new Set(corePassKeys);

  // 6. Schwarzschild Harvester (outer-perimeter Core star, pushed outward by BOSS_GAP_PX)
  const bossCandidates = coreKeys.filter((k) => !corePassSet.has(k));
  if (bossCandidates.length === 0) return null;

  const avgShifted = (keys: TileKey[]) => {
    let sx = 0;
    let sy = 0;
    for (const k of keys) {
      sx += tiles[k].px;
      sy += tiles[k].py;
    }
    return { x: sx / keys.length, y: sy / keys.length };
  };
  const cMidS = avgShifted(midKeys);
  const cCoreS = avgShifted(coreKeys);
  const uMidToCore = normVec(cMidS, cCoreS);
  const maxBossDist = Math.max(1, ...bossCandidates.map((k) => tiles[k].distance));

  const scoredBoss = bossCandidates
    .map((k) => {
      const t = tiles[k];
      const relX = t.px - cCoreS.x;
      const relY = t.py - cCoreS.y;
      const radLen = Math.hypot(relX, relY);
      const projOut = relX * uMidToCore.x + relY * uMidToCore.y;
      const deg = DIRECTIONS.filter((d) => t.doors[d]).length;
      const score =
        projOut * 1.15 +
        radLen * 0.55 +
        (t.distance / maxBossDist) * 48 -
        (deg >= 3 ? 28 : deg === 1 ? -14 : 0);
      return { k, score };
    })
    .sort((a, b) => b.score - a.score);

  const bossKey = scoredBoss[0].k;
  const bossTile = tiles[bossKey];

  const bossNeighbors: Tile[] = [];
  for (const dir of DIRECTIONS) {
    if (!bossTile.doors[dir]) continue;
    const nk = toTileKey(bossTile.x + DIR_OFFSET[dir].x, bossTile.y + DIR_OFFSET[dir].y);
    if (tiles[nk]) bossNeighbors.push(tiles[nk]);
  }
  const nbAvg = bossNeighbors.length
    ? {
        x: bossNeighbors.reduce((s, n) => s + n.px, 0) / bossNeighbors.length,
        y: bossNeighbors.reduce((s, n) => s + n.py, 0) / bossNeighbors.length,
      }
    : cCoreS;
  const vNb = normVec(nbAvg, { x: bossTile.px, y: bossTile.py });
  const vCtr = normVec(cCoreS, { x: bossTile.px, y: bossTile.py });
  const baseAngle = Math.atan2(vNb.y * 0.65 + vCtr.y * 0.35, vNb.x * 0.65 + vCtr.x * 0.35);

  const angleOffsetsDeg = [0, 15, -15, 30, -30, 45, -45];
  let bestU = { x: Math.cos(baseAngle), y: Math.sin(baseAngle) };
  let bestMinClr = -1;
  let bestEff = -Infinity;
  for (const off of angleOffsetsDeg) {
    const ang = baseAngle + (off * Math.PI) / 180;
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    const testX = bossTile.bx + ux * BOSS_GAP_PX;
    const testY = bossTile.by + uy * BOSS_GAP_PX;
    let minClr = Infinity;
    for (const k of allKeys) {
      if (k === bossKey) continue;
      const d = Math.hypot(tiles[k].px - testX, tiles[k].py - testY);
      if (d < minClr) minClr = d;
    }
    const eff = minClr - Math.abs(off) * 0.12;
    if (eff > bestEff) {
      bestEff = eff;
      bestMinClr = minClr;
      bestU = { x: ux, y: uy };
    }
  }
  if (bestMinClr < 85) return null;

  bossTile.bx += bestU.x * BOSS_GAP_PX;
  bossTile.by += bestU.y * BOSS_GAP_PX;
  bossTile.px = bossTile.bx;
  bossTile.py = bossTile.by;
  bossTile.kind = 'boss';
  bossTile.monster = createMonster(rng, 'boss', nextId);
  used.add(bossKey);

  // 7. 2 Separate Wormhole Pairs (4 endpoints, no γ), both enforcing bfsDist >= 5:
  //    α (pair 0): Outer α ↔ Mid α (Mid α never on Outer->Mid pass)
  //    β (pair 1): Mid β ↔ Core β (Mid β never on Outer->Mid pass, hexDist >= 2 from Mid α;
  //                Core β never on Mid->Core pass or adj to Harvester)
  const alphaOuterCandidates = shuffle(
    rng,
    outerKeys.filter((k) => !used.has(k) && tiles[k].distance >= 2)
  );
  let alphaOuter: TileKey | null = null;
  let alphaMid: TileKey | null = null;
  for (const ao of alphaOuterCandidates) {
    const distFromAo = computeDistances(tiles, ao);
    const amPool = midKeys.filter(
      (k) => !used.has(k) && !midPassSet.has(k) && (distFromAo[k] ?? 0) >= 5
    );
    if (amPool.length > 0) {
      alphaOuter = ao;
      alphaMid = pick(rng, amPool);
      break;
    }
  }
  if (!alphaOuter || !alphaMid) return null;
  used.add(alphaOuter);
  used.add(alphaMid);

  const betaMidCandidates = shuffle(
    rng,
    midKeys.filter(
      (k) =>
        !used.has(k) &&
        !midPassSet.has(k) &&
        !areAdjacent(tiles[k], tiles[alphaMid!]) &&
        hexDist(tiles[k], tiles[alphaMid!]) >= 2
    )
  );
  let betaMid: TileKey | null = null;
  let betaCore: TileKey | null = null;
  for (const bm of betaMidCandidates) {
    const distFromBm = computeDistances(tiles, bm);
    const bcPool = coreKeys.filter(
      (k) =>
        !used.has(k) &&
        !corePassSet.has(k) &&
        !areAdjacent(tiles[k], tiles[bossKey]) &&
        (distFromBm[k] ?? 0) >= 5
    );
    if (bcPool.length > 0) {
      betaMid = bm;
      betaCore = pick(rng, bcPool);
      break;
    }
  }
  if (!betaMid || !betaCore) return null;
  used.add(betaMid);
  used.add(betaCore);

  tiles[alphaOuter].kind = 'portal';
  tiles[alphaOuter].portal = { activated: false, label: 'α', pairId: 0, targetKey: alphaMid };
  tiles[alphaMid].kind = 'portal';
  tiles[alphaMid].portal = { activated: false, label: 'α', pairId: 0, targetKey: alphaOuter };

  tiles[betaMid].kind = 'portal';
  tiles[betaMid].portal = { activated: false, label: 'β', pairId: 1, targetKey: betaCore };
  tiles[betaCore].kind = 'portal';
  tiles[betaCore].portal = { activated: false, label: 'β', pairId: 1, targetKey: betaMid };

  // 8. Sympathizer Outposts (2 total: 1 Outer, 1 Mid; 0 Core; never on border passes)
  const outpostKeys: TileKey[] = [];
  const oOutpost = pick(
    rng,
    outerKeys.filter(
      (k) => !used.has(k) && tiles[k].distance >= 2 && !areAdjacent(tiles[k], tiles[startKey])
    )
  );
  if (!oOutpost) return null;
  tiles[oOutpost].kind = 'fountain';
  tiles[oOutpost].fountain = { active: true };
  outpostKeys.push(oOutpost);
  used.add(oOutpost);

  const mOutpost = pick(
    rng,
    midKeys.filter(
      (k) => !used.has(k) && !midPassSet.has(k) && !hasNeighborInSet(tiles[k], outpostKeys, tiles)
    )
  );
  if (!mOutpost) return null;
  tiles[mOutpost].kind = 'fountain';
  tiles[mOutpost].fountain = { active: true };
  outpostKeys.push(mOutpost);
  used.add(mOutpost);

  // 9. First Ones' Monoliths (zone_fixed: Outer = 3 Combat, Mid = 3 Support; never on border passes)
  const combatOptions = shuffle(rng, COMBAT_SKILL_IDS).slice(0, 3);
  const supportOptions = shuffle(rng, SUPPORT_SKILL_IDS).slice(0, 3);

  const mono1 =
    pick(rng, outerKeys.filter((k) => !used.has(k) && tiles[k].distance === 2)) ??
    pick(rng, outerKeys.filter((k) => !used.has(k) && tiles[k].distance <= 3));
  if (!mono1) return null;
  tiles[mono1].kind = 'book';
  tiles[mono1].book = { read: false, category: 'combat', options: combatOptions };
  used.add(mono1);

  const mono2 = pick(
    rng,
    midKeys.filter((k) => !used.has(k) && !midPassSet.has(k) && !areAdjacent(tiles[k], tiles[mono1]))
  );
  if (!mono2) return null;
  tiles[mono2].kind = 'book';
  tiles[mono2].book = { read: false, category: 'support', options: supportOptions };
  used.add(mono2);

  // 10. First Ones' Ruins (3 total: 1 per band, 3 unique Prototypes; Core always draws a Combat Prototype)
  const coreTrinket = pick(rng, COMBAT_TRINKET_IDS);
  const otherTrinkets = shuffle(
    rng,
    ALL_TRINKET_IDS.filter((id) => id !== coreTrinket)
  ).slice(0, 2);
  const vaultTrinkets = [otherTrinkets[0], otherTrinkets[1], coreTrinket];
  const oVault = pick(rng, outerKeys.filter((k) => !used.has(k) && tiles[k].distance >= 2));
  const mVault = pick(rng, midKeys.filter((k) => !used.has(k) && !midPassSet.has(k)));
  const cVault = pick(
    rng,
    coreKeys.filter(
      (k) => !used.has(k) && !corePassSet.has(k) && !areAdjacent(tiles[k], tiles[bossKey])
    )
  );
  const vKeys = [oVault, mVault, cVault];
  if (vKeys.some((k) => !k)) return null;
  for (let i = 0; i < 3; i++) {
    tiles[vKeys[i]].kind = 'chest';
    tiles[vKeys[i]].chest = {
      opened: false,
      trinketId: vaultTrinkets[i],
      bundle: createChestBundle(rng, nextId),
    };
    used.add(vKeys[i]);
  }

  // Helper to assign patrol / cosmic hazard
  const assignThreat = (key: TileKey, kind: MonsterKind) => {
    tiles[key].kind = 'monster';
    tiles[key].monster = createMonster(rng, kind, nextId);
    used.add(key);
  };

  // 10b. Border Crossing Guarantee: Every Void Gap has exactly 1 Xnyx Patrol + 1 Cosmic Hazard!
  //      Outer -> Mid: Xnyx Corvette (Str 8) + Radiation Belt (Str 10 Hazard)
  //      Mid -> Core:  Xnyx Frigate (Str 10, Heavy Hull) + Gravity Shear (Str 12 Core Hazard)
  const midPassShuffled = shuffle(rng, midPassKeys);
  assignThreat(midPassShuffled[0], 'skeleton');
  assignThreat(midPassShuffled[1], 'mummy');

  const corePassShuffled = shuffle(rng, corePassKeys);
  assignThreat(corePassShuffled[0], 'orc');
  assignThreat(corePassShuffled[1], 'gravity_shear');

  // 11. Outer Rim Threats & Relay Waypoints
  const startNeighbors = DIRECTIONS.filter((d) => tiles[startKey].doors[d])
    .map((d) => toTileKey(DIR_OFFSET[d].x, DIR_OFFSET[d].y))
    .filter((k) => !used.has(k));
  const starterOrder = shuffle(rng, startNeighbors);
  const starterKinds: MonsterKind[] = ['rat', 'spider'];
  for (let i = 0; i < Math.min(2, starterOrder.length); i++) {
    assignThreat(starterOrder[i], starterKinds[i]);
  }

  const outerRem = shuffle(rng, outerKeys.filter((k) => !used.has(k)));
  const oWardenPool = outerRem.filter((k) => !areAdjacent(tiles[k], tiles[startKey]));
  if (oWardenPool.length === 0) return null;
  assignThreat(oWardenPool[0], 'jailer');

  const oFill = outerRem.filter((k) => !used.has(k));
  const oKinds: MonsterKind[] = shuffle(rng, ['rat', 'spider', 'skeleton', 'skeleton', 'rat']);
  let oEmpty = 0;
  for (const k of oFill) {
    if (oEmpty < 2 && rng() < 0.4) {
      oEmpty += 1;
      used.add(k);
      continue;
    }
    const kind = oKinds.shift() ?? pick(rng, ['rat', 'spider', 'skeleton'] as const);
    if (areAdjacent(tiles[k], tiles[startKey]) && kind === 'skeleton') {
      assignThreat(k, 'spider');
    } else {
      assignThreat(k, kind);
    }
  }

  // 12. Mid Rim Threats & Relay Waypoints (never touches midPassKeys — Pathkeepers stay intact)
  const mRem = shuffle(rng, midKeys.filter((k) => !used.has(k)));
  if (mRem.length < 2) return null;
  assignThreat(mRem[0], 'jailer');
  assignThreat(mRem[1], 'jailer');

  const mFill = mRem.slice(2);
  const mKinds: MonsterKind[] = shuffle(rng, [
    'skeleton',
    'orc',
    'orc',
    'mummy',
    'orc',
    'mummy',
  ]);
  let mEmpty = 0;
  for (const k of mFill) {
    if (mEmpty < 2 && rng() < 0.3) {
      mEmpty += 1;
      used.add(k);
      continue;
    }
    const kind = mKinds.shift() ?? pick(rng, ['skeleton', 'orc', 'mummy'] as const);
    assignThreat(k, kind);
  }

  // 13. Galactic Core Threats, 2 Core Accretion Tethers & Relay Waypoints
  const cRem = shuffle(rng, coreKeys.filter((k) => !used.has(k)));
  if (cRem.length < 5) return null;
  assignThreat(cRem[0], 'jailer');
  assignThreat(cRem[1], 'golem');
  assignThreat(cRem[2], 'golem');
  assignThreat(cRem[3], 'shadow_knight');
  assignThreat(cRem[4], 'shadow_knight');

  // Designate 2 optional Core Accretion Tethers (1 Cruiser + 1 ECM Destroyer, spaced apart when possible)
  const cruiserKeys = [cRem[1], cRem[2]];
  const destroyerKeys = [cRem[3], cRem[4]];
  let tetherPair: [TileKey, TileKey] = [cruiserKeys[0], destroyerKeys[0]];
  let bestTetherDist = -1;
  for (const ck of cruiserKeys) {
    for (const dk of destroyerKeys) {
      const d = hexDist(tiles[ck], tiles[dk]);
      if (d > bestTetherDist) {
        bestTetherDist = d;
        tetherPair = [ck, dk];
      }
    }
  }
  tiles[tetherPair[0]].tether = { severed: false };
  tiles[tetherPair[1]].tether = { severed: false };

  const cFill = cRem.slice(5);
  const cKinds: MonsterKind[] = shuffle(rng, [
    'gravity_shear',
    'orc',
    'gravity_shear',
    'golem',
    'shadow_knight',
  ]);
  let cEmpty = 0;
  for (const k of cFill) {
    if (cEmpty < 2 && rng() < 0.35) {
      cEmpty += 1;
      used.add(k);
      continue;
    }
    const kind = cKinds.shift() ?? pick(rng, ['orc', 'gravity_shear'] as const);
    assignThreat(k, kind);
  }

  // 14. Safety Guards (Start neighbors never Str >= 8; protect jailers)
  for (const dir of DIRECTIONS) {
    if (!tiles[startKey].doors[dir]) continue;
    const nt = tiles[toTileKey(DIR_OFFSET[dir].x, DIR_OFFSET[dir].y)];
    if (nt?.monster && nt.monster.kind !== 'jailer' && nt.monster.strength >= 8) {
      nt.monster = createMonster(rng, 'spider', nextId);
    }
  }

  // 15. Validate invariants
  let omDoors = 0;
  let mcDoors = 0;
  let ocDoors = 0;
  let wardenCount = 0;
  let vaultCount = 0;
  let outpostCount = 0;
  let portalCount = 0;
  let monoCount = 0;
  let bossCount = 0;
  let gravityShearCount = 0;
  let tetherCount = 0;

  for (const k of allKeys) {
    const t = tiles[k];
    if (t.monster?.kind === 'jailer') wardenCount += 1;
    if (t.monster?.kind === 'gravity_shear') gravityShearCount += 1;
    if (t.tether) tetherCount += 1;
    if (t.chest) vaultCount += 1;
    if (t.fountain) outpostCount += 1;
    if (t.portal) portalCount += 1;
    if (t.book) monoCount += 1;
    if (t.monster?.isBoss) bossCount += 1;

    for (const dir of DIRECTIONS) {
      const nk = toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y);
      const nb = tiles[nk];
      if (t.doors[dir]) {
        if (!nb || !nb.doors[OPPOSITE_DIR[dir]]) return null;
        if (t.zone !== nb.zone) {
          if (t.zone === 'outer' && nb.zone === 'mid') omDoors += 1;
          else if (t.zone === 'mid' && nb.zone === 'core') mcDoors += 1;
          else if (
            (t.zone === 'outer' && nb.zone === 'core') ||
            (t.zone === 'core' && nb.zone === 'outer')
          ) {
            ocDoors += 1;
          }
        }
      } else if (nb && nb.doors[OPPOSITE_DIR[dir]]) {
        return null;
      }
    }
  }

  const startDeg = DIRECTIONS.filter((d) => tiles[startKey].doors[d]).length;
  const midHasOneXnyxOneHazard =
    midPassKeys.filter((k) => tiles[k].monster && !tiles[k].monster!.isHazard).length === 1 &&
    midPassKeys.filter((k) => tiles[k].monster?.isHazard).length === 1;
  const coreHasOneXnyxOneHazard =
    corePassKeys.filter((k) => tiles[k].monster && !tiles[k].monster!.isHazard).length === 1 &&
    corePassKeys.filter((k) => tiles[k].monster?.isHazard).length === 1;

  if (
    startDeg !== 3 ||
    omDoors !== 2 ||
    mcDoors !== 2 ||
    ocDoors !== 0 ||
    !midHasOneXnyxOneHazard ||
    !coreHasOneXnyxOneHazard ||
    countLoops(tiles) < 8 ||
    wardenCount !== 4 ||
    gravityShearCount < 1 ||
    tetherCount !== 2 ||
    vaultCount !== 3 ||
    outpostCount !== 2 ||
    portalCount !== 4 ||
    monoCount !== 2 ||
    bossCount !== 1 ||
    tiles[bossKey].zone !== 'core'
  ) {
    return null;
  }

  // Verify >= 2 weak starter threats (Str <= 6) reachable from Start without crossing Str >= 8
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

  return { tiles, bossKey, seed: originalSeed, macroName: tpl.name };
}

function mixRetrySeed(seed: number, attempt: number): number {
  if (attempt === 0) return seed;
  let x = (seed ^ Math.imul(attempt + 1, 0x9e3779b1)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) || 1;
}

export function generateDungeon(seed: number): GeneratedGalaxy {
  for (let attempt = 0; attempt < 120; attempt++) {
    const result = tryGenerateOnce(mixRetrySeed(seed, attempt), seed);
    if (result) return result;
  }
  throw new Error(`Failed to generate valid 46-star hex galaxy from seed ${seed} after 120 attempts.`);
}
