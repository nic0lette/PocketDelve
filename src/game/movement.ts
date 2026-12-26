import {
  DIR_OFFSET,
  DIRECTIONS,
  toTileKey,
  type GameState,
  type Tile,
  type TileKey,
  type ZoneId,
} from './types';

export function hasLivingMonster(tile: Tile): boolean {
  return Boolean(tile.monster && tile.monster.alive);
}

export function getSightDepth(state: Pick<GameState, 'trinkets'>): number {
  return state.trinkets.includes('scouts_lantern') ? 2 : 1;
}

/**
 * Computes all tile keys revealed from originKey within sightDepth steps along open hex jumpgates.
 * When phaseScanThroughThreats is true (Cloaking Drive), scanning also peers 1 jump past any
 * revealed living threat so the player can plot cloaked courses to safe stars beyond it.
 */
export function computeRevealedTiles(
  tiles: Record<TileKey, Tile>,
  originKey: TileKey,
  sightDepth: number,
  phaseScanThroughThreats = false
): TileKey[] {
  const seen = new Map<TileKey, number>([[originKey, 0]]);
  const queue: Array<{ key: TileKey; depth: number; phased?: boolean }> = [
    { key: originKey, depth: 0, phased: false },
  ];
  let idx = 0;
  while (idx < queue.length) {
    const { key, depth, phased } = queue[idx++];
    const tile = tiles[key];
    if (!tile) continue;

    const canExpandNormal = depth < sightDepth;
    const canExpandPhase =
      phaseScanThroughThreats && !phased && depth === sightDepth && hasLivingMonster(tile);
    if (!canExpandNormal && !canExpandPhase) continue;

    for (const dir of DIRECTIONS) {
      if (!tile.doors[dir]) continue;
      const nextKey = toTileKey(tile.x + DIR_OFFSET[dir].x, tile.y + DIR_OFFSET[dir].y);
      if (!tiles[nextKey]) continue;
      const nextDepth = depth + 1;
      const prevDepth = seen.get(nextKey);
      if (prevDepth === undefined || nextDepth < prevDepth) {
        seen.set(nextKey, nextDepth);
        queue.push({ key: nextKey, depth: nextDepth, phased: canExpandPhase && !canExpandNormal });
      }
    }
  }
  return Array.from(seen.keys());
}

export interface ReachableMap {
  safePaths: Record<TileKey, TileKey[]>;
  attackableMonsters: Record<TileKey, { approachKey: TileKey; path: TileKey[] }>;
}

export interface PortalTarget {
  key: TileKey;
  label: 'α' | 'β';
  pairId: 0 | 1;
  zone: ZoneId;
  revealed: boolean;
  activated: boolean;
  loneTerminus: boolean;
}

/**
 * Returns the single twin endpoint for a wormhole gate (2 separate pairs: α↔α and β↔β).
 */
export function getWormholeTarget(
  tiles: Record<TileKey, Tile>,
  fromKey: TileKey
): PortalTarget | null {
  const fromTile = tiles[fromKey];
  if (!fromTile?.portal) return null;
  const dest = tiles[fromTile.portal.targetKey];
  if (!dest?.portal) return null;
  return {
    key: dest.key,
    label: dest.portal.label,
    pairId: dest.portal.pairId,
    zone: dest.zone,
    revealed: dest.revealed,
    activated: dest.portal.activated,
    loneTerminus: Boolean(dest.loneTerminus),
  };
}

/**
 * Computes shortest safe movement paths (using linked activated wormhole pairs when shorter,
 * and allowing Cloaking Drive / shadowstep to transit through living threats)
 * and all reachable living threats along with their nearest approach safe star.
 */
export function getReachableMap(
  state: Pick<GameState, 'tiles' | 'heroKey' | 'skills'>
): ReachableMap {
  const { tiles, heroKey, skills } = state;
  const canShadowstep = skills.includes('shadowstep');

  const safePaths: Record<TileKey, TileKey[]> = { [heroKey]: [heroKey] };
  const dist: Record<TileKey, number> = { [heroKey]: 0 };

  const queue: TileKey[] = [heroKey];
  let idx = 0;

  while (idx < queue.length) {
    const curKey = queue[idx++];
    const curTile = tiles[curKey];
    if (!curTile) continue;
    const curPath = safePaths[curKey];
    const curDist = dist[curKey];

    const neighbors: TileKey[] = [];

    // Normal jumpgate lanes (skip outgoing lanes from unvisited loneTerminus beacons)
    if (!curTile.loneTerminus) {
      for (const dir of DIRECTIONS) {
        if (!curTile.doors[dir]) continue;
        const nextKey = toTileKey(curTile.x + DIR_OFFSET[dir].x, curTile.y + DIR_OFFSET[dir].y);
        const nextTile = tiles[nextKey];
        if (!nextTile || !nextTile.revealed || nextTile.loneTerminus) continue;
        neighbors.push(nextKey);
      }
    }

    // 1-tap wormhole transit once BOTH ends of the pair have been activated (visited/warped through)
    if (curTile.portal?.activated) {
      const twin = tiles[curTile.portal.targetKey];
      if (twin?.portal?.activated && twin.revealed) {
        neighbors.push(twin.key);
      }
    }

    for (const nextKey of neighbors) {
      const nextTile = tiles[nextKey];
      if (!nextTile) continue;
      const occupied = hasLivingMonster(nextTile);
      // Xnyx Pathkeeper (jailer) Interdiction blocks Cloaking Drive transit
      const canCloakPast = canShadowstep && nextTile.monster?.kind !== 'jailer';
      if (occupied && !canCloakPast) continue;

      const nextDist = curDist + 1;
      if (dist[nextKey] === undefined || nextDist < dist[nextKey]) {
        dist[nextKey] = nextDist;
        safePaths[nextKey] = [...curPath, nextKey];
        queue.push(nextKey);
      }
    }
  }

  const finalSafePaths: Record<TileKey, TileKey[]> = {};
  for (const key of Object.keys(safePaths) as TileKey[]) {
    if (!hasLivingMonster(tiles[key])) {
      finalSafePaths[key] = safePaths[key];
    }
  }

  const attackableMonsters: Record<TileKey, { approachKey: TileKey; path: TileKey[] }> = {};
  for (const safeKey of Object.keys(finalSafePaths) as TileKey[]) {
    const safeTile = tiles[safeKey];
    if (safeTile.loneTerminus) continue;
    const safePath = finalSafePaths[safeKey];
    for (const dir of DIRECTIONS) {
      if (!safeTile.doors[dir]) continue;
      const mKey = toTileKey(safeTile.x + DIR_OFFSET[dir].x, safeTile.y + DIR_OFFSET[dir].y);
      const mTile = tiles[mKey];
      if (!mTile || !mTile.revealed || mTile.loneTerminus || !hasLivingMonster(mTile)) continue;
      const existing = attackableMonsters[mKey];
      if (!existing || safePath.length < existing.path.length) {
        attackableMonsters[mKey] = { approachKey: safeKey, path: safePath };
      }
    }
  }

  return { safePaths: finalSafePaths, attackableMonsters };
}

/**
 * Returns tile keys that are NOT revealed yet but touch a revealed non-lone-terminus tile
 * via an open jumpgate. Shown on the map as uncharted '?' nodes.
 */
export function getMysteryDoorNeighborKeys(tiles: Record<TileKey, Tile>): TileKey[] {
  const result = new Set<TileKey>();
  for (const key of Object.keys(tiles) as TileKey[]) {
    const t = tiles[key];
    if (!t.revealed || t.loneTerminus) continue;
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

export function getBanishableMonsterKeys(tiles: Record<TileKey, Tile>): TileKey[] {
  return (Object.keys(tiles) as TileKey[]).filter((k) => {
    const m = tiles[k].monster;
    return Boolean(tiles[k].revealed && !tiles[k].loneTerminus && m && m.alive && !m.isBoss);
  });
}
