import {
  DIR_OFFSET,
  DIRECTIONS,
  toTileKey,
  type GameState,
  type Tile,
  type TileKey,
} from './types';

export function hasLivingMonster(tile: Tile): boolean {
  return Boolean(tile.monster && tile.monster.alive);
}

export function getSightDepth(state: Pick<GameState, 'trinkets'>): number {
  return state.trinkets.includes('scouts_lantern') ? 2 : 1;
}

/**
 * Computes all tile keys revealed from originKey within sightDepth steps along open doorways.
 */
export function computeRevealedTiles(
  tiles: Record<TileKey, Tile>,
  originKey: TileKey,
  sightDepth: number
): TileKey[] {
  const seen = new Map<TileKey, number>([[originKey, 0]]);
  const queue: Array<{ key: TileKey; depth: number }> = [{ key: originKey, depth: 0 }];
  let idx = 0;
  while (idx < queue.length) {
    const { key, depth } = queue[idx++];
    if (depth >= sightDepth) continue;
    const tile = tiles[key];
    if (!tile) continue;
    for (const dir of DIRECTIONS) {
      if (!tile.doors[dir]) continue;
      const nextKey = toTileKey(tile.x + DIR_OFFSET[dir].x, tile.y + DIR_OFFSET[dir].y);
      if (!tiles[nextKey]) continue;
      const prevDepth = seen.get(nextKey);
      if (prevDepth === undefined || depth + 1 < prevDepth) {
        seen.set(nextKey, depth + 1);
        queue.push({ key: nextKey, depth: depth + 1 });
      }
    }
  }
  return Array.from(seen.keys());
}

export interface ReachableMap {
  safePaths: Record<TileKey, TileKey[]>;
  attackableMonsters: Record<TileKey, { approachKey: TileKey; path: TileKey[] }>;
}

export function getLinkedPortalKeys(tiles: Record<TileKey, Tile>): TileKey[] {
  const activated: TileKey[] = [];
  for (const key of Object.keys(tiles) as TileKey[]) {
    if (tiles[key].portal?.activated) {
      activated.push(key);
    }
  }
  return activated.length >= 2 ? activated : [];
}

/**
 * Computes shortest safe movement paths (using linked activated portals when shorter,
 * and allowing Vex the Rogue to transit through living monsters via Shadowstep)
 * and all reachable living monsters along with their nearest approach safe tile.
 */
export function getReachableMap(state: Pick<GameState, 'tiles' | 'heroKey' | 'heroId'>): ReachableMap {
  const { tiles, heroKey, heroId } = state;
  const canShadowstep = heroId === 'rogue';
  const linkedPortals = getLinkedPortalKeys(tiles);

  const safePaths: Record<TileKey, TileKey[]> = { [heroKey]: [heroKey] };
  const dist: Record<TileKey, number> = { [heroKey]: 0 };

  // BFS queue over *revealed* tiles we can step into/through
  const queue: TileKey[] = [heroKey];
  let idx = 0;

  while (idx < queue.length) {
    const curKey = queue[idx++];
    const curTile = tiles[curKey];
    if (!curTile) continue;
    const curPath = safePaths[curKey];
    const curDist = dist[curKey];

    const neighbors: TileKey[] = [];

    for (const dir of DIRECTIONS) {
      if (!curTile.doors[dir]) continue;
      const nextKey = toTileKey(curTile.x + DIR_OFFSET[dir].x, curTile.y + DIR_OFFSET[dir].y);
      const nextTile = tiles[nextKey];
      if (!nextTile || !nextTile.revealed) continue;
      neighbors.push(nextKey);
    }

    // Linked portal jump (only allowed from an activated portal)
    if (curTile.portal?.activated && linkedPortals.length >= 2) {
      for (const pKey of linkedPortals) {
        if (pKey !== curKey && tiles[pKey]?.revealed) {
          neighbors.push(pKey);
        }
      }
    }

    for (const nextKey of neighbors) {
      const nextTile = tiles[nextKey];
      if (!nextTile) continue;
      const occupied = hasLivingMonster(nextTile);
      if (occupied && !canShadowstep) continue;

      const nextDist = curDist + 1;
      if (dist[nextKey] === undefined || nextDist < dist[nextKey]) {
        dist[nextKey] = nextDist;
        safePaths[nextKey] = [...curPath, nextKey];
        queue.push(nextKey);
      }
    }
  }

  // Filter out monster tiles from safePaths destination (even Rogue can't STOP on a monster)
  const finalSafePaths: Record<TileKey, TileKey[]> = {};
  for (const key of Object.keys(safePaths) as TileKey[]) {
    if (!hasLivingMonster(tiles[key])) {
      finalSafePaths[key] = safePaths[key];
    }
  }

  // Find every revealed living monster reachable from a safe tile via an open doorway
  const attackableMonsters: Record<TileKey, { approachKey: TileKey; path: TileKey[] }> = {};
  for (const safeKey of Object.keys(finalSafePaths) as TileKey[]) {
    const safeTile = tiles[safeKey];
    const safePath = finalSafePaths[safeKey];
    for (const dir of DIRECTIONS) {
      if (!safeTile.doors[dir]) continue;
      const mKey = toTileKey(safeTile.x + DIR_OFFSET[dir].x, safeTile.y + DIR_OFFSET[dir].y);
      const mTile = tiles[mKey];
      if (!mTile || !mTile.revealed || !hasLivingMonster(mTile)) continue;
      const existing = attackableMonsters[mKey];
      if (!existing || safePath.length < existing.path.length) {
        attackableMonsters[mKey] = { approachKey: safeKey, path: safePath };
      }
    }
  }

  return { safePaths: finalSafePaths, attackableMonsters };
}

/**
 * Returns tile keys that are NOT revealed yet but touch a revealed tile via an open doorway.
 * Shown on the board as face-down mystery tile backs.
 */
export function getMysteryDoorNeighborKeys(tiles: Record<TileKey, Tile>): TileKey[] {
  const result = new Set<TileKey>();
  for (const key of Object.keys(tiles) as TileKey[]) {
    const t = tiles[key];
    if (!t.revealed) continue;
    for (const dir of DIRECTIONS) {
      if (!t.doors[dir]) continue;
      const nk = toTileKey(t.x + DIR_OFFSET[dir].x, t.y + DIR_OFFSET[dir].y);
      if (tiles[nk] && !tiles[nk].revealed) {
        result.add(nk);
      }
    }
  }
  return Array.from(result);
}

export function getAllRevealedSafeKeys(tiles: Record<TileKey, Tile>): TileKey[] {
  return (Object.keys(tiles) as TileKey[]).filter(
    (k) => tiles[k].revealed && !hasLivingMonster(tiles[k])
  );
}
