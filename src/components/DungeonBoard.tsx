import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SCROLL_DEFS,
  describeLootCategory,
  formatWeaponShort,
  getEffectiveMonsterStrength,
} from '../game/content';
import { BLACK_HOLE_SIZE, HEX_R } from '../game/generator';
import {
  getBanishableMonsterKeys,
  getMysteryDoorNeighborKeys,
  getReachableMap,
} from '../game/movement';
import { calculateCombatOdds, getThreatTier } from '../game/odds';
import { mulberry32 } from '../game/rng';
import {
  DIR_OFFSET,
  DIRECTIONS,
  toTileKey,
  type DiceMode,
  type GameState,
  type LootDrop,
  type Tile,
  type TileKey,
  type ZoneId,
} from '../game/types';
import {
  HARVESTER_SPEC,
  HAZARD_MAP_SPECS,
  HarvesterArtwork,
  HazardArtwork,
  MapDropBadge,
  XnyxShipArtwork,
  getXnyxShipSpec,
  type HazardKind,
} from './Icons';

interface DungeonBoardProps {
  state: GameState;
  focusTarget?: { key: TileKey; nonce: number } | null;
  inspectMode?: boolean;
  onTapSafeTile: (tileKey: TileKey) => void;
  onTapMonsterTile: (tileKey: TileKey) => void;
  onBanishMonsterTile: (tileKey: TileKey) => void;
  onCancelBanish: () => void;
}

function evalCubicPoint(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  t: number
): { x: number; y: number } {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

function lootBadgeText(loot: LootDrop, diceMode: DiceMode = 'classic'): string {
  switch (loot.type) {
    case 'weapon':
      return formatWeaponShort(loot.weapon, diceMode);
    case 'scroll':
      return SCROLL_DEFS[loot.scroll.kind].shortLabel;
    case 'key':
      return 'CHART';
    case 'treasure':
      return `${loot.amount}◆`;
  }
}

function hexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (Math.PI / 180) * (60 * i);
    pts.push(`${(cx + r * Math.cos(ang)).toFixed(1)},${(cy + r * Math.sin(ang)).toFixed(1)}`);
  }
  return pts.join(' ');
}

function splitCubicPrefix(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  t: number
) {
  const lerp = (u: { x: number; y: number }, v: { x: number; y: number }) => ({
    x: u.x + (v.x - u.x) * t,
    y: u.y + (v.y - u.y) * t,
  });
  const q0 = lerp(p0, p1);
  const q1 = lerp(p1, p2);
  const q2 = lerp(p2, p3);
  const r0 = lerp(q0, q1);
  const r1 = lerp(q1, q2);
  const s0 = lerp(r0, r1);
  return {
    d: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${q0.x.toFixed(1)} ${q0.y.toFixed(1)}, ${r0.x.toFixed(1)} ${r0.y.toFixed(1)}, ${s0.x.toFixed(1)} ${s0.y.toFixed(1)}`,
    endX: s0.x,
    endY: s0.y,
  };
}

function computeWormholeCurve(
  allTiles: Tile[],
  centroidAll: { x: number; y: number },
  a: Tile,
  b: Tile
) {
  const dx = b.px - a.px;
  const dy = b.py - a.py;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const mx = (a.px + b.px) / 2;
  const my = (a.py + b.py) / 2;

  const evalSide = (sign: number) => {
    const sx = nx * sign;
    const sy = ny * sign;
    let maxOut = 0;
    for (const p of allTiles) {
      if (p.key === a.key || p.key === b.key) continue;
      const rx = p.px - a.px;
      const ry = p.py - a.py;
      const projAlong = rx * ux + ry * uy;
      if (projAlong < -25 || projAlong > len + 25) continue;
      const projPerp = rx * sx + ry * sy;
      if (projPerp > maxOut) maxOut = projPerp;
    }
    const cDot = (mx + sx * 100 - centroidAll.x) ** 2 + (my + sy * 100 - centroidAll.y) ** 2;
    return { maxOut, cDot, sign };
  };

  const sPos = evalSide(1);
  const sNeg = evalSide(-1);
  const chosen =
    Math.abs(sPos.maxOut - sNeg.maxOut) > 35
      ? sPos.maxOut < sNeg.maxOut
        ? sPos
        : sNeg
      : sPos.cDot >= sNeg.cDot
        ? sPos
        : sNeg;

  const ox = nx * chosen.sign;
  const oy = ny * chosen.sign;
  const offset = Math.max(90, Math.min(240, chosen.maxOut + 54));

  const c1x = a.px + dx * 0.25 + ox * offset;
  const c1y = a.py + dy * 0.25 + oy * offset;
  const c2x = a.px + dx * 0.75 + ox * offset;
  const c2y = a.py + dy * 0.75 + oy * offset;

  const p0 = { x: a.px, y: a.py };
  const p1 = { x: c1x, y: c1y };
  const p2 = { x: c2x, y: c2y };
  const p3 = { x: b.px, y: b.py };
  const tTail = Math.max(0.15, Math.min(0.28, 76 / len));

  return {
    p0,
    p1,
    p2,
    p3,
    fullD: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`,
    tailA: splitCubicPrefix(p0, p1, p2, p3, tTail),
    tailB: splitCubicPrefix(p3, p2, p1, p0, tTail),
  };
}

function computeAdaptiveBlackHoleTilt(
  allTiles: Tile[],
  bossTile: Tile,
  tiles: Record<TileKey, Tile>,
  bhSize: number
): number {
  const candidates: number[] = [];
  for (let d = -26; d <= -12; d += 2) candidates.push(d);
  for (let d = 12; d <= 26; d += 2) candidates.push(d);

  const a = 0.48 * bhSize;
  const b = 0.24 * bhSize;
  const neighbors: Tile[] = [];
  for (const dir of DIRECTIONS) {
    if (!bossTile.doors[dir]) continue;
    const nb = tiles[toTileKey(bossTile.x + DIR_OFFSET[dir].x, bossTile.y + DIR_OFFSET[dir].y)];
    if (nb) neighbors.push(nb);
  }
  const bridgeDirs = neighbors.map((n) => {
    const vx = n.px - bossTile.px;
    const vy = n.py - bossTile.py;
    const len = Math.hypot(vx, vy) || 1;
    return { x: vx / len, y: vy / len };
  });

  // Derive outward vector uBoss from connected neighbors (or Core centroid) so saved runs work too
  let refX = 0;
  let refY = 0;
  let refN = 0;
  if (neighbors.length > 0) {
    for (const n of neighbors) {
      refX += n.px;
      refY += n.py;
      refN += 1;
    }
  } else {
    for (const t of allTiles) {
      if (t.zone === 'core' && t.key !== bossTile.key) {
        refX += t.px;
        refY += t.py;
        refN += 1;
      }
    }
  }
  const uBossX = refN > 0 ? bossTile.px - refX / refN : 1;
  const uBossY = refN > 0 ? bossTile.py - refY / refN : 0;
  const preferPos = uBossX * uBossY < 0;

  let bestDeg = -18;
  let bestScore = -Infinity;

  for (const deg of candidates) {
    const rad = (deg * Math.PI) / 180;
    const dx = Math.cos(rad);
    const dy = Math.sin(rad);
    const nx = -dy;
    const ny = dx;

    let minEll = Infinity;
    let crowdPenalty = 0;
    for (const t of allTiles) {
      if (t.key === bossTile.key) continue;
      const vx = t.px - bossTile.px;
      const vy = t.py - bossTile.py;
      const u = vx * dx + vy * dy;
      const w = vx * nx + vy * ny;
      const ell = Math.hypot(u / a, w / b);
      if (ell < minEll) minEll = ell;
      if (ell < 1.75) {
        const p = 1.75 - ell;
        crowdPenalty += p * p;
      }
    }

    let alignSq = 0;
    if (bridgeDirs.length > 0) {
      for (const bd of bridgeDirs) {
        const dot = bd.x * dx + bd.y * dy;
        alignSq += dot * dot;
      }
      alignSq /= bridgeDirs.length;
    }

    const dev18 = Math.abs(Math.abs(deg) - 18);
    const quadBias = (deg > 0) === preferPos ? 0.015 : -0.015;
    const score =
      Math.min(minEll, 2.2) * 1.15 -
      crowdPenalty * 0.9 -
      alignSq * 0.55 -
      dev18 * 0.012 +
      quadBias;

    if (score > bestScore) {
      bestScore = score;
      bestDeg = deg;
    }
  }

  return bestDeg;
}

const BH_HORIZON_TICKS = [0, 1, 2, 3, 4, 5, 6, 7];

function bandColor(zone: ZoneId): string {
  return zone === 'outer' ? '#38bdf8' : zone === 'mid' ? '#fbbf24' : '#fb7185';
}

interface BoardVfx {
  id: number;
  x: number;
  y: number;
  kind: 'ping' | 'shatter' | 'jam' | 'outpost_dark';
}

export const DungeonBoard: React.FC<DungeonBoardProps> = ({
  state,
  focusTarget,
  inspectMode = false,
  onTapSafeTile,
  onTapMonsterTile,
  onBanishMonsterTile,
  onCancelBanish,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [cam, setCam] = useState({ x: 0, y: 0, scale: 1 });
  const camRef = useRef({ x: 0, y: 0, scale: 1 });
  const camAnimRef = useRef<number | null>(null);
  const lastSizeRef = useRef<{ w: number; h: number } | null>(null);

  const [dragging, setDragging] = useState(false);
  const [hoveredPairId, setHoveredPairId] = useState<number | null>(null);
  const [bhImgError, setBhImgError] = useState(false);

  // Smoothly animated Voidhawk position & heading
  const initHero = state.tiles[state.heroKey];
  const [shipPose, setShipPose] = useState<{
    x: number;
    y: number;
    angleDeg: number;
    moving: boolean;
  }>({
    x: initHero?.px ?? 0,
    y: initHero?.py ?? 0,
    angleDeg: 0,
    moving: false,
  });
  const shipPoseRef = useRef(shipPose);
  shipPoseRef.current = shipPose;
  const shipAnimRef = useRef<number | null>(null);
  const lastAnimMoveIdRef = useRef<number>(state.lastMoveId ?? 0);

  // Luminous wormhole travel spark along Rim Arc
  const [warpSpark, setWarpSpark] = useState<{ x: number; y: number; color: string; opacity: number } | null>(
    null
  );

  // One-shot board micro-VFX (radar pings, shatter bursts, outpost fade)
  const [vfxList, setVfxList] = useState<BoardVfx[]>([]);
  const vfxIdRef = useRef(1);
  const prevSnapshotRef = useRef<{
    seed: number;
    revealed: Set<TileKey>;
    aliveMonsters: Set<TileKey>;
    activeOutposts: Set<TileKey>;
    banishMode: boolean;
  } | null>(null);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    moved: number;
    lastPinchDist: number | null;
    wasPinching: boolean;
    targetTileKey: TileKey | null;
  }>({ moved: 0, lastPinchDist: null, wasPinching: false, targetTileKey: null });

  const allTiles = useMemo(() => Object.values(state.tiles), [state.tiles]);
  const reachable = useMemo(() => getReachableMap(state), [state]);
  const mysteryKeys = useMemo(() => new Set(getMysteryDoorNeighborKeys(state.tiles)), [state.tiles]);
  const banishTargets = useMemo(
    () => (state.banishMode ? new Set(getBanishableMonsterKeys(state.tiles)) : null),
    [state.banishMode, state.tiles]
  );

  const heroTile = state.tiles[state.heroKey];
  const bossTile = state.tiles[state.bossKey];

  const bhTilt = useMemo(
    () =>
      bossTile
        ? computeAdaptiveBlackHoleTilt(allTiles, bossTile, state.tiles, BLACK_HOLE_SIZE)
        : -18,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.seed, state.bossKey]
  );

  const bossRevealed = Boolean(inspectMode || bossTile?.revealed);
  const bossIsMystery = !bossRevealed && Boolean(bossTile && mysteryKeys.has(bossTile.key));
  const bossDistant = Boolean(bossTile && !bossRevealed && !bossIsMystery);
  const spillReach = BLACK_HOLE_SIZE * 1.85;
  const getSpillFactor = (x: number, y: number): number => {
    if (!bossTile) return 0;
    const dist = Math.hypot(x - bossTile.px, y - bossTile.py);
    if (dist >= spillReach) return 0;
    return Math.pow(1 - dist / spillReach, 1.65);
  };

  const renderNeighborSpill = (t: Tile) => {
    if (!bossTile || t.key === bossTile.key) return null;
    const st = getSpillFactor(t.px, t.py);
    if (st <= 0.02) return null;
    const dx = bossTile.px - t.px;
    const dy = bossTile.py - t.py;
    const d = Math.hypot(dx, dy) || 1;
    return (
      <g pointerEvents="none">
        <circle
          r={(18 + 18 * st).toFixed(1)}
          fill="url(#bhRimHighlightGold)"
          opacity={(0.55 * st).toFixed(3)}
        />
        <circle
          cx={((dx / d) * 3.5).toFixed(1)}
          cy={((dy / d) * 3.5).toFixed(1)}
          r="12.5"
          fill="none"
          stroke="#ffedd5"
          strokeWidth="1.25"
          opacity={(0.38 * st).toFixed(3)}
        />
      </g>
    );
  };

  // Deterministic nebulae, bounds & unreachable off-network starfield (memoized per seed)
  const backdrop = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const sums: Record<ZoneId, { x: number; y: number; n: number }> = {
      outer: { x: 0, y: 0, n: 0 },
      mid: { x: 0, y: 0, n: 0 },
      core: { x: 0, y: 0, n: 0 },
    };
    for (const t of allTiles) {
      if (t.px < minX) minX = t.px;
      if (t.px > maxX) maxX = t.px;
      if (t.py < minY) minY = t.py;
      if (t.py > maxY) maxY = t.py;
      sums[t.zone].x += t.px;
      sums[t.zone].y += t.py;
      sums[t.zone].n += 1;
    }
    const avg = (z: ZoneId) => ({
      x: sums[z].x / Math.max(1, sums[z].n),
      y: sums[z].y / Math.max(1, sums[z].n),
    });
    const centroidAll = {
      x: allTiles.reduce((s, t) => s + t.px, 0) / Math.max(1, allTiles.length),
      y: allTiles.reduce((s, t) => s + t.py, 0) / Math.max(1, allTiles.length),
    };

    const rng = mulberry32(state.seed * 17 + 99);
    const cols = ['#e2e8f0', '#bae6fd', '#fde68a', '#fed7aa', '#cbd5e1', '#f5d0fe'];
    const pad = 280;
    const stars: Array<{ x: number; y: number; r: number; col: string; op: number; halo: boolean }> = [];
    for (let i = 0; i < 220; i++) {
      const sx = minX - pad + rng() * (maxX - minX + pad * 2);
      const sy = minY - pad + rng() * (maxY - minY + pad * 2);
      if (allTiles.some((t) => Math.hypot(t.px - sx, t.py - sy) < 16)) continue;
      const r = rng() < 0.12 ? 1.5 + rng() * 0.75 : 0.65 + rng() * 0.8;
      stars.push({
        x: sx,
        y: sy,
        r,
        col: cols[Math.floor(rng() * cols.length)],
        op: 0.15 + rng() * 0.4,
        halo: r > 1.7,
      });
    }

    return {
      outer: avg('outer'),
      mid: avg('mid'),
      core: avg('core'),
      centroidAll,
      stars,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.seed]);

  // Precompute the 2 wormhole pairs' outer-perimeter Rim Arcs & curved tails
  const wormholePairs = useMemo(() => {
    const pairs: Array<{
      pairId: 0 | 1;
      label: 'α' | 'β';
      color: string;
      a: Tile;
      b: Tile;
      curve: ReturnType<typeof computeWormholeCurve>;
    }> = [];
    const seen = new Set<number>();
    for (const t of allTiles) {
      if (!t.portal || seen.has(t.portal.pairId)) continue;
      const twin = state.tiles[t.portal.targetKey];
      if (!twin?.portal) continue;
      seen.add(t.portal.pairId);
      const a = t.zone === 'outer' || (t.zone === 'mid' && twin.zone === 'core') ? t : twin;
      const b = a.key === t.key ? twin : t;
      pairs.push({
        pairId: a.portal!.pairId,
        label: a.portal!.label,
        color: a.portal!.pairId === 0 ? '#c084fc' : '#f472b6',
        a,
        b,
        curve: computeWormholeCurve(allTiles, backdrop.centroidAll, a, b),
      });
    }
    return pairs;
  }, [allTiles, state.tiles, backdrop.centroidAll]);

  const stopCamAnim = useCallback(() => {
    if (camAnimRef.current !== null) {
      window.cancelAnimationFrame(camAnimRef.current);
      camAnimRef.current = null;
    }
  }, []);

  const setCamImmediate = useCallback(
    (next: { x: number; y: number; scale: number }) => {
      stopCamAnim();
      camRef.current = next;
      setCam(next);
    },
    [stopCamAnim]
  );

  const animateCamTo = useCallback(
    (target: { x: number; y: number; scale: number }, durationMs = 280) => {
      stopCamAnim();
      const start = { ...camRef.current };
      const t0 = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / durationMs);
        const ease = 1 - Math.pow(1 - p, 3);
        const cur = {
          x: start.x + (target.x - start.x) * ease,
          y: start.y + (target.y - start.y) * ease,
          scale: start.scale + (target.scale - start.scale) * ease,
        };
        camRef.current = cur;
        setCam(cur);
        if (p < 1) {
          camAnimRef.current = window.requestAnimationFrame(step);
        } else {
          camAnimRef.current = null;
        }
      };
      camAnimRef.current = window.requestAnimationFrame(step);
    },
    [stopCamAnim]
  );

  useEffect(() => {
    return () => {
      stopCamAnim();
      if (shipAnimRef.current !== null) window.cancelAnimationFrame(shipAnimRef.current);
    };
  }, [stopCamAnim]);

  const centerOnTile = useCallback(
    (key: TileKey, scaleOverride?: number, animate = true) => {
      const vp = viewportRef.current;
      const t = state.tiles[key];
      if (!vp || !t) return;
      const rect = vp.getBoundingClientRect();
      const s = scaleOverride ?? camRef.current.scale;
      const target = {
        scale: s,
        x: rect.width / 2 - t.px * s,
        y: rect.height / 2 - t.py * s,
      };
      if (animate) animateCamTo(target, 300);
      else setCamImmediate(target);
    },
    [state.tiles, animateCamTo, setCamImmediate]
  );

  const fitGalaxy = useCallback(
    (includeAll = false, animate = true) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const visible = includeAll
        ? allTiles
        : allTiles.filter((t) => t.revealed || mysteryKeys.has(t.key));
      if (visible.length === 0) return;
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const t of visible) {
        if (t.px < minX) minX = t.px;
        if (t.px > maxX) maxX = t.px;
        if (t.py < minY) minY = t.py;
        if (t.py > maxY) maxY = t.py;
      }
      if (bossTile && (includeAll || bossRevealed || bossIsMystery)) {
        const bhHalf = BLACK_HOLE_SIZE * 0.48;
        if (bossTile.px - bhHalf < minX) minX = bossTile.px - bhHalf;
        if (bossTile.px + bhHalf > maxX) maxX = bossTile.px + bhHalf;
        if (bossTile.py - bhHalf < minY) minY = bossTile.py - bhHalf;
        if (bossTile.py + bhHalf > maxY) maxY = bossTile.py + bhHalf;
      }
      const padX = 68;
      const padTop = 74;
      const padBottom = 86;
      const bw = maxX - minX + padX * 2;
      const bh = maxY - minY + padTop + padBottom;
      const scale = Math.max(0.36, Math.min(1.45, Math.min(rect.width / bw, rect.height / bh)));
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      const verticalBias = (padTop - padBottom) / 2;
      const target = {
        scale,
        x: rect.width / 2 - cx * scale,
        y: rect.height / 2 - cy * scale + verticalBias,
      };
      if (animate) animateCamTo(target, 360);
      else setCamImmediate(target);
    },
    [allTiles, mysteryKeys, bossTile, bossRevealed, bossIsMystery, animateCamTo, setCamImmediate]
  );

  // Initial camera centered on current hero star on mount and new seed
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    lastSizeRef.current = { w: rect.width, h: rect.height };
    const initialScale = rect.width < 430 ? 1.12 : 1.25;
    const targetTile = state.tiles[state.heroKey] ?? state.tiles[toTileKey(0, 0)];
    const tx = targetTile?.px ?? 0;
    const ty = targetTile?.py ?? 0;
    setCamImmediate({
      scale: initialScale,
      x: rect.width / 2 - tx * initialScale,
      y: rect.height / 2 - ty * initialScale,
    });
    setShipPose({ x: tx, y: ty, angleDeg: 0, moving: false });
    lastAnimMoveIdRef.current = state.lastMoveId ?? 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.seed]);

  // Preserve viewport center cleanly on window resize / mobile orientation change
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = entry.contentRect.width;
      const h = entry.contentRect.height;
      if (w <= 0 || h <= 0) return;
      const prev = lastSizeRef.current;
      lastSizeRef.current = { w, h };
      if (!prev || prev.w <= 0 || prev.h <= 0) return;
      if (Math.abs(prev.w - w) < 2 && Math.abs(prev.h - h) < 2) return;
      const cur = camRef.current;
      const worldCx = (prev.w / 2 - cur.x) / cur.scale;
      const worldCy = (prev.h / 2 - cur.y) / cur.scale;
      setCamImmediate({
        scale: cur.scale,
        x: w / 2 - worldCx * cur.scale,
        y: h / 2 - worldCy * cur.scale,
      });
    });
    ro.observe(vp);
    return () => ro.disconnect();
  }, [setCamImmediate]);

  const lastFocusNonceRef = useRef<number | null>(null);

  // Focus camera smoothly on external target once per click (e.g. clicking Harvester pill in TopBar)
  useEffect(() => {
    if (!focusTarget || focusTarget.nonce === lastFocusNonceRef.current) return;
    lastFocusNonceRef.current = focusTarget.nonce;
    centerOnTile(focusTarget.key, Math.max(0.85, Math.min(1.15, camRef.current.scale)), true);
  }, [focusTarget, centerOnTile]);

  // Auto-fit entire 46-star galaxy when entering Inspect Galaxy debrief mode
  useEffect(() => {
    if (inspectMode) {
      fitGalaxy(true, true);
    }
  }, [inspectMode, fitGalaxy]);

  // Smooth Voidhawk waypoint gliding & wormhole travel spark on move
  useEffect(() => {
    const targetTile = state.tiles[state.heroKey];
    if (!targetTile) return;
    const moveId = state.lastMoveId ?? 0;
    if (moveId === lastAnimMoveIdRef.current) {
      // Snap silently if no new move occurred (e.g. initial load / restore)
      setShipPose((prev) => ({ ...prev, x: targetTile.px, y: targetTile.py, moving: false }));
      return;
    }
    lastAnimMoveIdRef.current = moveId;

    if (shipAnimRef.current !== null) {
      window.cancelAnimationFrame(shipAnimRef.current);
      shipAnimRef.current = null;
    }

    // Wormhole warp: animate travel spark along Rim Arc + glide Voidhawk across
    if (state.lastMoveWasWarp && state.lastMovePath && state.lastMovePath.length >= 2) {
      const fromKey = state.lastMovePath[0];
      const toKey = state.lastMovePath[state.lastMovePath.length - 1];
      const pair = wormholePairs.find(
        (p) =>
          (p.a.key === fromKey && p.b.key === toKey) ||
          (p.b.key === fromKey && p.a.key === toKey)
      );
      if (pair) {
        const forward = pair.a.key === fromKey;
        const t0 = performance.now();
        const dur = 460;
        const stepWarp = (now: number) => {
          const raw = Math.min(1, (now - t0) / dur);
          const ease = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
          const u = forward ? ease : 1 - ease;
          const pt = evalCubicPoint(
            pair.curve.p0,
            pair.curve.p1,
            pair.curve.p2,
            pair.curve.p3,
            u
          );
          const ptNext = evalCubicPoint(
            pair.curve.p0,
            pair.curve.p1,
            pair.curve.p2,
            pair.curve.p3,
            Math.max(0, Math.min(1, forward ? u + 0.02 : u - 0.02))
          );
          const angleDeg =
            (Math.atan2(ptNext.y - pt.y, ptNext.x - pt.x) * 180) / Math.PI + 90;
          setWarpSpark({ x: pt.x, y: pt.y, color: pair.color, opacity: Math.sin(raw * Math.PI) });
          setShipPose({ x: pt.x, y: pt.y, angleDeg, moving: raw < 1 });
          if (raw < 1) {
            shipAnimRef.current = window.requestAnimationFrame(stepWarp);
          } else {
            shipAnimRef.current = null;
            setWarpSpark(null);
            setShipPose({ x: targetTile.px, y: targetTile.py, angleDeg: 0, moving: false });
          }
        };
        shipAnimRef.current = window.requestAnimationFrame(stepWarp);
        return;
      }
    }

    // Normal jumpgate path gliding across waypoints
    const rawPath = state.lastMovePath && state.lastMovePath.length >= 2 ? state.lastMovePath : null;
    const waypoints: Array<{ x: number; y: number }> = rawPath
      ? rawPath
          .map((k) => state.tiles[k])
          .filter(Boolean)
          .map((t) => ({ x: t.px, y: t.py }))
      : [
          { x: shipPoseRef.current.x, y: shipPoseRef.current.y },
          { x: targetTile.px, y: targetTile.py },
        ];

    if (waypoints.length < 2) {
      setShipPose({ x: targetTile.px, y: targetTile.py, angleDeg: 0, moving: false });
      return;
    }

    const segCount = waypoints.length - 1;
    const totalDur = Math.min(480, Math.max(170, segCount * 125));
    const t0 = performance.now();

    const stepPath = (now: number) => {
      const p = Math.min(1, (now - t0) / totalDur);
      const scaled = p * segCount;
      const segIdx = Math.min(segCount - 1, Math.floor(scaled));
      const localT = scaled - segIdx;
      const easeLocal = 1 - Math.pow(1 - localT, 2);
      const a = waypoints[segIdx];
      const b = waypoints[segIdx + 1];
      const x = a.x + (b.x - a.x) * easeLocal;
      const y = a.y + (b.y - a.y) * easeLocal;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const angleDeg =
        Math.hypot(dx, dy) > 1 ? (Math.atan2(dy, dx) * 180) / Math.PI + 90 : shipPoseRef.current.angleDeg;
      setShipPose({ x, y, angleDeg, moving: p < 1 });
      if (p < 1) {
        shipAnimRef.current = window.requestAnimationFrame(stepPath);
      } else {
        shipAnimRef.current = null;
        setShipPose({ x: targetTile.px, y: targetTile.py, angleDeg, moving: false });
      }
    };
    shipAnimRef.current = window.requestAnimationFrame(stepPath);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.heroKey, state.lastMoveId]);

  // Keep ship comfortably inside viewport when moving far or warping
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || !heroTile || inspectMode) return;
    const rect = vp.getBoundingClientRect();
    const cur = camRef.current;
    const hx = heroTile.px * cur.scale + cur.x;
    const hy = heroTile.py * cur.scale + cur.y;
    const padX = rect.width * 0.24;
    const padY = rect.height * 0.24;
    if (hx < padX || hx > rect.width - padX || hy < padY || hy > rect.height - padY) {
      centerOnTile(state.heroKey, undefined, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.heroKey]);

  // Detect board events for subtle micro-VFX (newly revealed stars, cleared threats, darkened outposts)
  useEffect(() => {
    const curRevealed = new Set<TileKey>();
    const curAlive = new Set<TileKey>();
    const curOutposts = new Set<TileKey>();
    for (const t of allTiles) {
      if (t.revealed) curRevealed.add(t.key);
      if (t.monster?.alive) curAlive.add(t.key);
      if (t.fountain?.active) curOutposts.add(t.key);
    }

    const prev = prevSnapshotRef.current;
    prevSnapshotRef.current = {
      seed: state.seed,
      revealed: curRevealed,
      aliveMonsters: curAlive,
      activeOutposts: curOutposts,
      banishMode: state.banishMode,
    };

    if (!prev || prev.seed !== state.seed) {
      setVfxList([]);
      return;
    }

    const spawned: BoardVfx[] = [];
    for (const k of curRevealed) {
      if (!prev.revealed.has(k)) {
        const t = state.tiles[k];
        if (t) spawned.push({ id: vfxIdRef.current++, x: t.px, y: t.py, kind: 'ping' });
      }
    }
    for (const k of prev.aliveMonsters) {
      if (!curAlive.has(k)) {
        const t = state.tiles[k];
        if (t) {
          spawned.push({
            id: vfxIdRef.current++,
            x: t.px,
            y: t.py,
            kind: prev.banishMode ? 'jam' : 'shatter',
          });
        }
      }
    }
    for (const k of prev.activeOutposts) {
      if (!curOutposts.has(k)) {
        const t = state.tiles[k];
        if (t) spawned.push({ id: vfxIdRef.current++, x: t.px, y: t.py, kind: 'outpost_dark' });
      }
    }

    if (spawned.length > 0) {
      const ids = new Set(spawned.map((s) => s.id));
      setVfxList((list) => [...list, ...spawned]);
      window.setTimeout(() => {
        setVfxList((list) => list.filter((item) => !ids.has(item.id)));
      }, 720);
    }
  }, [allTiles, state.seed, state.banishMode, state.tiles]);

  const handleTileTap = useCallback(
    (key: TileKey) => {
      if (state.phase !== 'playing' || state.combat || state.modal.type !== 'none') return;
      if (state.banishMode) {
        if (banishTargets?.has(key)) onBanishMonsterTile(key);
        return;
      }
      if (reachable.attackableMonsters[key]) {
        onTapMonsterTile(key);
        return;
      }
      if (reachable.safePaths[key]) {
        onTapSafeTile(key);
      }
    },
    [
      state.phase,
      state.combat,
      state.modal.type,
      state.banishMode,
      banishTargets,
      reachable,
      onBanishMonsterTile,
      onTapMonsterTile,
      onTapSafeTile,
    ]
  );

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.target as HTMLElement;
    // Let corner camera buttons and Jammer banner buttons receive normal clicks without pointer capture
    if (el.closest('button, .map-controls, .banish-banner')) return;

    stopCamAnim();
    const tileEl = el.closest('[data-tile-key]') as Element | null;
    const tileKey = (tileEl?.getAttribute('data-tile-key') as TileKey | null) ?? null;

    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      gestureRef.current = {
        moved: 0,
        lastPinchDist: null,
        wasPinching: false,
        targetTileKey: tileKey,
      };
      setDragging(true);
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      gestureRef.current.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      gestureRef.current.wasPinching = true;
      gestureRef.current.moved = 999;
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      // Prevent stray pan jump when lifting 1 finger after a 2-finger pinch
      if (gestureRef.current.wasPinching) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      gestureRef.current.moved += Math.hypot(dx, dy);
      const next = { ...camRef.current, x: camRef.current.x + dx, y: camRef.current.y + dy };
      camRef.current = next;
      setCam(next);
    } else if (pointersRef.current.size === 2) {
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
      const lastDist = gestureRef.current.lastPinchDist;
      if (lastDist && lastDist > 0) {
        const factor = dist / lastDist;
        const c = camRef.current;
        const newScale = Math.max(0.36, Math.min(2.6, c.scale * factor));
        const ratio = newScale / c.scale;
        const next = {
          scale: newScale,
          x: midX - (midX - c.x) * ratio,
          y: midY - (midY - c.y) * ratio,
        };
        camRef.current = next;
        setCam(next);
      }
      gestureRef.current.lastPinchDist = dist;
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) gestureRef.current.lastPinchDist = null;
    if (pointersRef.current.size === 0) {
      setDragging(false);
      if (
        !gestureRef.current.wasPinching &&
        gestureRef.current.moved < 10 &&
        gestureRef.current.targetTileKey
      ) {
        handleTileTap(gestureRef.current.targetTileKey);
      }
      gestureRef.current.wasPinching = false;
      gestureRef.current.targetTileKey = null;
    }
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    stopCamAnim();
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const c = camRef.current;
    const newScale = Math.max(0.36, Math.min(2.6, c.scale * factor));
    const ratio = newScale / c.scale;
    const next = {
      scale: newScale,
      x: mx - (mx - c.x) * ratio,
      y: my - (my - c.y) * ratio,
    };
    camRef.current = next;
    setCam(next);
  };

  // Deduplicated visible jumpgate edges
  const visibleEdges = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ key: string; a: Tile; b: Tile; bridge: boolean; uncharted: boolean }> = [];
    for (const a of allTiles) {
      if (!inspectMode && (!a.revealed || a.loneTerminus)) continue;
      for (const dir of DIRECTIONS) {
        if (!a.doors[dir]) continue;
        const bKey = toTileKey(a.x + DIR_OFFSET[dir].x, a.y + DIR_OFFSET[dir].y);
        const b = state.tiles[bKey];
        if (!b) continue;
        if (!inspectMode) {
          const bVisible = b.revealed || mysteryKeys.has(bKey);
          if (!bVisible || b.loneTerminus) continue;
        }
        const ek = a.key < b.key ? `${a.key}|${b.key}` : `${b.key}|${a.key}`;
        if (seen.has(ek)) continue;
        seen.add(ek);
        out.push({
          key: ek,
          a,
          b,
          bridge: a.zone !== b.zone,
          uncharted: !a.revealed || !b.revealed,
        });
      }
    }
    return out;
  }, [allTiles, state.tiles, mysteryKeys, inspectMode]);

  // Precompute active threat odds for revealed living threats
  const threatMap = useMemo(() => {
    const map: Record<TileKey, { label: string; color: string }> = {};
    for (const t of allTiles) {
      if ((!inspectMode && !t.revealed) || !t.monster?.alive) continue;
      const odds = calculateCombatOdds({
        monster: t.monster,
        weapons: state.weapons,
        selectedScrolls: [],
        skills: state.skills,
        trinkets: state.trinkets,
        bloodPact: false,
        secondWindUsed: Boolean(t.precisionRerollUsed),
        diceMode: state.diceMode,
      });
      const tier = getThreatTier(odds.winPct);
      map[t.key] = { label: tier.label, color: tier.color };
    }
    return map;
  }, [allTiles, state.weapons, state.skills, state.trinkets, state.diceMode, inspectMode]);

  const standingPairId = heroTile?.portal ? heroTile.portal.pairId : null;
  const activePairId = hoveredPairId ?? standingPairId;
  const hitRadius = Math.max(22, Math.min(34, 22 / Math.max(0.45, cam.scale)));

  // Post-run flight trail segments for Inspect Galaxy mode
  const flightTrailSegments = useMemo(() => {
    if (!inspectMode || !state.visitedOrder || state.visitedOrder.length < 2) return [];
    const segs: Array<{ x1: number; y1: number; x2: number; y2: number; isWarp: boolean }> = [];
    for (let i = 1; i < state.visitedOrder.length; i++) {
      const a = state.tiles[state.visitedOrder[i - 1]];
      const b = state.tiles[state.visitedOrder[i]];
      if (!a || !b) continue;
      const isWarp = Boolean(a.portal && a.portal.targetKey === b.key);
      segs.push({ x1: a.px, y1: a.py, x2: b.px, y2: b.py, isWarp });
    }
    return segs;
  }, [inspectMode, state.visitedOrder, state.tiles]);

  // Living Voidhawk hull state (healthy -> wounded amber -> critical crimson)
  const hullMood: 'healthy' | 'warn' | 'crit' =
    state.hp <= 1 ? 'crit' : state.hp === 2 ? 'warn' : 'healthy';

  return (
    <div
      ref={viewportRef}
      className={`board-viewport ${dragging ? 'grabbing' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
    >
      {state.banishMode && (
        <div className="banish-banner">
          <span>Tap any glowing non-boss threat to jam (no loot)</span>
          <button
            className="banish-cancel"
            onClick={(e) => {
              e.stopPropagation();
              onCancelBanish();
            }}
          >
            Cancel
          </button>
        </div>
      )}

      <svg className="star-board-svg" role="img" aria-label="Hex galaxy star chart">
        <defs>
          <radialGradient id="nebOuter" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0e7490" stopOpacity="0.32" />
            <stop offset="60%" stopColor="#082036" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#050810" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="nebMid" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#b45309" stopOpacity="0.28" />
            <stop offset="60%" stopColor="#351b09" stopOpacity="0.1" />
            <stop offset="100%" stopColor="#050810" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="nebCore" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#be123c" stopOpacity="0.32" />
            <stop offset="60%" stopColor="#3b0764" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#050810" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="bhAuraGold" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.95" />
            <stop offset="22%" stopColor="#fb923c" stopOpacity="0.36" />
            <stop offset="46%" stopColor="#b45309" stopOpacity="0.18" />
            <stop offset="75%" stopColor="#451a03" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#050810" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="bhSpillGold" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fed7aa" stopOpacity="0.24" />
            <stop offset="20%" stopColor="#fb923c" stopOpacity="0.26" />
            <stop offset="46%" stopColor="#ea580c" stopOpacity="0.15" />
            <stop offset="74%" stopColor="#9a3412" stopOpacity="0.055" />
            <stop offset="100%" stopColor="#050810" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="bhDistantGlowGold" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fb923c" stopOpacity="0.26" />
            <stop offset="28%" stopColor="#fb923c" stopOpacity="0.22" />
            <stop offset="55%" stopColor="#ea580c" stopOpacity="0.13" />
            <stop offset="80%" stopColor="#9a3412" stopOpacity="0.045" />
            <stop offset="100%" stopColor="#050810" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="bhRimHighlightGold" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffedd5" stopOpacity="0.55" />
            <stop offset="45%" stopColor="#fb923c" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="voidhawkBoardHull" cx="38%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="28%" stopColor="#2563eb" />
            <stop offset="62%" stopColor="#1e3a8a" />
            <stop offset="100%" stopColor="#13163b" />
          </radialGradient>
          <radialGradient id="voidhawkHullWarn" cx="38%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="30%" stopColor="#d97706" />
            <stop offset="65%" stopColor="#78350f" />
            <stop offset="100%" stopColor="#1e1b38" />
          </radialGradient>
          <radialGradient id="voidhawkHullCrit" cx="38%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#fb7185" />
            <stop offset="30%" stopColor="#e11d48" />
            <stop offset="65%" stopColor="#881337" />
            <stop offset="100%" stopColor="#1a0b1d" />
          </radialGradient>
          <linearGradient id="voidhawkBoardRim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#bae6fd" />
            <stop offset="100%" stopColor="#d8b4fe" />
          </linearGradient>
          <radialGradient id="voidhawkBoardCore" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="45%" stopColor="#a5f3fc" />
            <stop offset="100%" stopColor="#e879f9" />
          </radialGradient>
          <radialGradient id="voidhawkCoreWarn" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#fffbeb" />
            <stop offset="48%" stopColor="#fde68a" />
            <stop offset="100%" stopColor="#f59e0b" />
          </radialGradient>
          <radialGradient id="voidhawkCoreCrit" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#fff1f2" />
            <stop offset="48%" stopColor="#fda4af" />
            <stop offset="100%" stopColor="#f43f5e" />
          </radialGradient>
          <linearGradient id="voidhawkBoardTail" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#c084fc" stopOpacity="0.85" />
            <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </linearGradient>
          {wormholePairs.map((pair) => (
            <React.Fragment key={`grads_${pair.pairId}`}>
              <linearGradient
                id={`tailGrad_${pair.pairId}_a`}
                gradientUnits="userSpaceOnUse"
                x1={pair.a.px}
                y1={pair.a.py}
                x2={pair.curve.tailA.endX}
                y2={pair.curve.tailA.endY}
              >
                <stop offset="0%" stopColor={pair.color} stopOpacity="0.95" />
                <stop offset="55%" stopColor={pair.color} stopOpacity="0.48" />
                <stop offset="100%" stopColor={pair.color} stopOpacity="0" />
              </linearGradient>
              <linearGradient
                id={`tailGrad_${pair.pairId}_b`}
                gradientUnits="userSpaceOnUse"
                x1={pair.b.px}
                y1={pair.b.py}
                x2={pair.curve.tailB.endX}
                y2={pair.curve.tailB.endY}
              >
                <stop offset="0%" stopColor={pair.color} stopOpacity="0.95" />
                <stop offset="55%" stopColor={pair.color} stopOpacity="0.48" />
                <stop offset="100%" stopColor={pair.color} stopOpacity="0" />
              </linearGradient>
            </React.Fragment>
          ))}
        </defs>

        <g transform={`translate(${cam.x.toFixed(1)}, ${cam.y.toFixed(1)}) scale(${cam.scale.toFixed(3)})`}>
          {/* Band nebulae */}
          <circle cx={backdrop.outer.x} cy={backdrop.outer.y} r="230" fill="url(#nebOuter)" />
          <circle cx={backdrop.mid.x} cy={backdrop.mid.y} r="240" fill="url(#nebMid)" />
          <circle cx={backdrop.core.x} cy={backdrop.core.y} r="230" fill="url(#nebCore)" />

          {/* Off-network unreachable background stars */}
          <g pointerEvents="none">
            {backdrop.stars.map((st, idx) => (
              <React.Fragment key={idx}>
                {st.halo && (
                  <circle cx={st.x} cy={st.y} r={st.r * 2.4} fill={st.col} opacity={st.op * 0.22} />
                )}
                <circle cx={st.x} cy={st.y} r={st.r} fill={st.col} opacity={st.op} />
              </React.Fragment>
            ))}
          </g>

          {/* Black Hole & Progressive Accretion Spill Layer */}
          {bossTile && (
            <g
              pointerEvents="none"
              transform={`translate(${bossTile.px.toFixed(1)}, ${bossTile.py.toFixed(1)})`}
            >
              {bossDistant && !inspectMode ? (
                <>
                  {/* Before boss is even a '?' neighbor: diffuse flat-topped glow only */}
                  <circle
                    r={(BLACK_HOLE_SIZE * 2.5).toFixed(1)}
                    fill="url(#bhDistantGlowGold)"
                    opacity="0.95"
                  />
                  <ellipse
                    cx="0"
                    cy="0"
                    rx={(BLACK_HOLE_SIZE * 2.5 * 0.95).toFixed(1)}
                    ry={(BLACK_HOLE_SIZE * 2.5 * 0.44).toFixed(1)}
                    fill="url(#bhDistantGlowGold)"
                    opacity="0.5"
                    transform={`rotate(${bhTilt.toFixed(1)})`}
                    className="bh-glow-pulse"
                  />
                </>
              ) : (
                (() => {
                  const opacityScale = !inspectMode && bossIsMystery ? 0.84 : 1;
                  const spillR = BLACK_HOLE_SIZE * 2;
                  const rotTransform =
                    bhTilt > 0
                      ? `rotate(${(bhTilt - 15).toFixed(1)}) scale(-1, 1)`
                      : `rotate(${(bhTilt + 15).toFixed(1)})`;
                  const tickR = BLACK_HOLE_SIZE * 0.265;
                  return (
                    <>
                      {/* Wide ambient spill glow across neighboring systems */}
                      <circle r={spillR.toFixed(1)} fill="url(#bhSpillGold)" opacity="0.85" />
                      <ellipse
                        cx="0"
                        cy="0"
                        rx={(spillR * 0.92).toFixed(1)}
                        ry={(spillR * 0.34).toFixed(1)}
                        fill="url(#bhSpillGold)"
                        opacity="0.55"
                        transform={`rotate(${bhTilt.toFixed(1)})`}
                        className="bh-glow-pulse"
                      />
                      {/* Inner radial lensing aura */}
                      <circle
                        r={(BLACK_HOLE_SIZE * 0.56).toFixed(1)}
                        fill="url(#bhAuraGold)"
                        className="bh-glow-pulse"
                        opacity={opacityScale}
                      />
                      {/* Vector SVG fallback beneath painted accretion disk (prevents broken-image icon on slow/offline load) */}
                      <g transform={rotTransform} opacity={opacityScale}>
                        <ellipse
                          cx="0"
                          cy="0"
                          rx={(BLACK_HOLE_SIZE * 0.44).toFixed(1)}
                          ry={(BLACK_HOLE_SIZE * 0.14).toFixed(1)}
                          fill="none"
                          stroke="#fb923c"
                          strokeWidth="4.5"
                          opacity="0.45"
                        />
                        <ellipse
                          cx="0"
                          cy="0"
                          rx={(BLACK_HOLE_SIZE * 0.36).toFixed(1)}
                          ry={(BLACK_HOLE_SIZE * 0.1).toFixed(1)}
                          fill="none"
                          stroke="#ffedd5"
                          strokeWidth="1.8"
                          opacity="0.65"
                        />
                        <circle
                          r={(BLACK_HOLE_SIZE * 0.18).toFixed(1)}
                          fill="#020308"
                          stroke="#fdba74"
                          strokeWidth="1.6"
                          opacity="0.92"
                        />
                        {!bhImgError && (
                          <image
                            href="./black-hole.webp"
                            x={(-BLACK_HOLE_SIZE / 2).toFixed(1)}
                            y={(-BLACK_HOLE_SIZE / 2).toFixed(1)}
                            width={BLACK_HOLE_SIZE}
                            height={BLACK_HOLE_SIZE}
                            preserveAspectRatio="xMidYMid meet"
                            opacity={opacityScale}
                            className="bh-breath"
                            onError={() => setBhImgError(true)}
                          />
                        )}
                      </g>
                      {/* Subtle spinning Schwarzschild horizon coordinate ticks */}
                      <g className="horizon-ring-spin" opacity={(0.28 * opacityScale).toFixed(2)}>
                        {BH_HORIZON_TICKS.map((i) => {
                          const ang = (i * Math.PI) / 4;
                          return (
                            <line
                              key={i}
                              x1={(Math.cos(ang) * (tickR - 2)).toFixed(1)}
                              y1={(Math.sin(ang) * (tickR - 2)).toFixed(1)}
                              x2={(Math.cos(ang) * (tickR + 4.5)).toFixed(1)}
                              y2={(Math.sin(ang) * (tickR + 4.5)).toFixed(1)}
                              stroke="#fed7aa"
                              strokeWidth="1"
                            />
                          );
                        })}
                      </g>
                    </>
                  );
                })()
              )}
            </g>
          )}

          {/* Hex Guide around revealed & mystery stars (or full galaxy in Inspect mode) */}
          <g pointerEvents="none">
            {allTiles.map((t) => {
              if (t.key === state.bossKey) return null;
              if (!inspectMode && !t.revealed && !mysteryKeys.has(t.key)) return null;
              const st = getSpillFactor(t.bx, t.by);
              const hexOpacity = inspectMode ? (t.visited ? 0.22 : 0.08) : t.revealed ? 0.2 : 0.1;
              return (
                <React.Fragment key={`hex_${t.key}`}>
                  <polygon
                    points={hexPoints(t.bx, t.by, HEX_R - 1.5)}
                    fill="none"
                    stroke={bandColor(t.zone)}
                    strokeWidth={t.revealed ? 0.9 : 0.65}
                    opacity={hexOpacity}
                  />
                  {st > 0.02 && (
                    <polygon
                      points={hexPoints(t.bx, t.by, HEX_R - 1.5)}
                      fill="none"
                      stroke="#fb923c"
                      strokeWidth={t.revealed ? 1.15 : 0.9}
                      opacity={(0.26 * st).toFixed(3)}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </g>

          {/* Straight Jumpgate Lanes & Void-Gap Bridges */}
          <g pointerEvents="none">
            {visibleEdges.map((e) => {
              const col = bandColor(e.a.zone);
              const isBossBridge = e.a.key === state.bossKey || e.b.key === state.bossKey;
              const dx = e.b.px - e.a.px;
              const dy = e.b.py - e.a.py;
              const len = Math.hypot(dx, dy) || 1;
              const ux = dx / len;
              const uy = dy / len;
              const nx = -uy * (isBossBridge ? 3.0 : 2.8);
              const ny = ux * (isBossBridge ? 3.0 : 2.8);

              if (isBossBridge) {
                const bossIsA = e.a.key === state.bossKey;
                const dA = bossIsA ? 22 : 15.5;
                const dB = bossIsA ? 15.5 : 22;
                return (
                  <g key={e.key}>
                    <line
                      x1={e.a.px}
                      y1={e.a.py}
                      x2={e.b.px}
                      y2={e.b.py}
                      stroke="#fb923c"
                      strokeWidth="7"
                      strokeLinecap="round"
                      opacity={e.uncharted ? 0.14 : 0.22}
                    />
                    <line
                      x1={e.a.px}
                      y1={e.a.py}
                      x2={e.b.px}
                      y2={e.b.py}
                      stroke={e.uncharted ? '#fda4af' : '#ffedd5'}
                      strokeWidth={e.uncharted ? 1.5 : 2.1}
                      strokeDasharray={e.uncharted ? '4 4' : undefined}
                      opacity={e.uncharted ? 0.72 : 0.94}
                    />
                    <line
                      x1={e.a.px + ux * dA - nx}
                      y1={e.a.py + uy * dA - ny}
                      x2={e.a.px + ux * dA + nx}
                      y2={e.a.py + uy * dA + ny}
                      stroke="#fef3c7"
                      strokeWidth="1.6"
                      opacity="0.9"
                    />
                    <line
                      x1={e.b.px - ux * dB - nx}
                      y1={e.b.py - uy * dB - ny}
                      x2={e.b.px - ux * dB + nx}
                      y2={e.b.py - uy * dB + ny}
                      stroke="#fef3c7"
                      strokeWidth="1.6"
                      opacity="0.9"
                    />
                  </g>
                );
              }

              return (
                <g key={e.key} opacity={inspectMode && e.uncharted ? 0.45 : 1}>
                  {e.bridge && (
                    <line
                      x1={e.a.px}
                      y1={e.a.py}
                      x2={e.b.px}
                      y2={e.b.py}
                      stroke={col}
                      strokeWidth="5.5"
                      opacity="0.18"
                    />
                  )}
                  <line
                    x1={e.a.px}
                    y1={e.a.py}
                    x2={e.b.px}
                    y2={e.b.py}
                    stroke={e.uncharted ? '#64748b' : e.bridge ? '#e0f2fe' : col}
                    strokeWidth={e.uncharted ? 1.25 : e.bridge ? 1.9 : 1.5}
                    strokeDasharray={e.uncharted ? '3.5 4' : undefined}
                    opacity={e.uncharted ? 0.56 : e.bridge ? 0.9 : 0.62}
                  />
                  {!e.uncharted && (
                    <>
                      <line
                        x1={e.a.px + ux * 15.5 - nx}
                        y1={e.a.py + uy * 15.5 - ny}
                        x2={e.a.px + ux * 15.5 + nx}
                        y2={e.a.py + uy * 15.5 + ny}
                        stroke={e.bridge ? '#f8fafc' : '#bae6fd'}
                        strokeWidth={e.bridge ? 1.6 : 1}
                        opacity={e.bridge ? 0.85 : 0.48}
                      />
                      <line
                        x1={e.b.px - ux * 15.5 - nx}
                        y1={e.b.py - uy * 15.5 - ny}
                        x2={e.b.px - ux * 15.5 + nx}
                        y2={e.b.py - uy * 15.5 + ny}
                        stroke={e.bridge ? '#f8fafc' : '#bae6fd'}
                        strokeWidth={e.bridge ? 1.6 : 1}
                        opacity={e.bridge ? 0.85 : 0.48}
                      />
                    </>
                  )}
                </g>
              );
            })}
          </g>

          {/* Wormhole Rim Ends (zero blur filter; full Rim Arc fades in when standing on gate, hovering, or inspecting) */}
          <g pointerEvents="none">
            {wormholePairs.map((pair) => {
              const aKnown = inspectMode || pair.a.revealed;
              const bKnown = inspectMode || pair.b.revealed;
              if (!aKnown && !bKnown) return null;
              const isFocused = activePairId === pair.pairId;
              const otherFocused = activePairId !== null && !isFocused;
              const tailAlpha = isFocused ? 1 : otherFocused ? 0.35 : 0.95;
              const fullGlowAlpha = isFocused ? 0.14 : inspectMode ? 0.08 : 0;
              const fullStrokeAlpha = isFocused ? 0.85 : inspectMode ? 0.45 : 0;

              return (
                <g key={`wh_${pair.pairId}`}>
                  {aKnown && (
                    <>
                      <path
                        d={pair.curve.tailA.d}
                        fill="none"
                        stroke={`url(#tailGrad_${pair.pairId}_a)`}
                        strokeWidth="6"
                        strokeLinecap="round"
                        opacity={tailAlpha * 0.24}
                        className="wh-fade"
                      />
                      <path
                        d={pair.curve.tailA.d}
                        fill="none"
                        stroke={`url(#tailGrad_${pair.pairId}_a)`}
                        strokeWidth="2.1"
                        strokeDasharray="5 4"
                        strokeLinecap="round"
                        opacity={tailAlpha}
                        className="wh-fade"
                      />
                    </>
                  )}
                  {bKnown && (
                    <>
                      <path
                        d={pair.curve.tailB.d}
                        fill="none"
                        stroke={`url(#tailGrad_${pair.pairId}_b)`}
                        strokeWidth="6"
                        strokeLinecap="round"
                        opacity={tailAlpha * 0.24}
                        className="wh-fade"
                      />
                      <path
                        d={pair.curve.tailB.d}
                        fill="none"
                        stroke={`url(#tailGrad_${pair.pairId}_b)`}
                        strokeWidth="2.1"
                        strokeDasharray="5 4"
                        strokeLinecap="round"
                        opacity={tailAlpha}
                        className="wh-fade"
                      />
                    </>
                  )}
                  {/* Full sweeping Rim Arc (GPU-composited opacity fade only when standing/hovering/inspecting) */}
                  {aKnown && bKnown && (
                    <>
                      <path
                        d={pair.curve.fullD}
                        fill="none"
                        stroke={pair.color}
                        strokeWidth="7"
                        opacity={fullGlowAlpha}
                        className="wh-fade"
                      />
                      <path
                        d={pair.curve.fullD}
                        fill="none"
                        stroke={pair.color}
                        strokeWidth="1.7"
                        strokeDasharray="4 7"
                        opacity={fullStrokeAlpha}
                        className="wh-fade"
                      />
                    </>
                  )}
                </g>
              );
            })}
          </g>

          {/* Core Accretion Tether Energy Conduits (drawn only when BOTH Tether star and Harvester are revealed) */}
          {bossTile && bossRevealed && (
            <g pointerEvents="none">
              {allTiles
                .filter(
                  (t) =>
                    t.tether &&
                    !t.tether.severed &&
                    (inspectMode || (t.revealed && !t.loneTerminus))
                )
                .map((t) => {
                  const mx = (t.px + bossTile.px) / 2;
                  const my = (t.py + bossTile.py) / 2;
                  const dx = bossTile.px - t.px;
                  const dy = bossTile.py - t.py;
                  const len = Math.hypot(dx, dy) || 1;
                  const nx = -dy / len;
                  const ny = dx / len;
                  const cx = mx + nx * 24;
                  const cy = my + ny * 24;
                  const d = `M ${t.px.toFixed(1)} ${t.py.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${bossTile.px.toFixed(1)} ${bossTile.py.toFixed(1)}`;
                  return (
                    <g key={`tether_beam_${t.key}`} className="tether-beam-pulse">
                      <path
                        d={d}
                        fill="none"
                        stroke="#fb923c"
                        strokeWidth="5.5"
                        opacity="0.18"
                        strokeLinecap="round"
                      />
                      <path
                        d={d}
                        fill="none"
                        stroke="#fda4af"
                        strokeWidth="1.5"
                        strokeDasharray="6 5"
                        opacity="0.72"
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}
            </g>
          )}

          {/* Mystery '?' neighbor nodes (hidden in Inspect Galaxy mode) */}
          {!inspectMode && (
            <g pointerEvents="none">
              {Array.from(mysteryKeys).map((mk) => {
                const t = state.tiles[mk];
                if (!t) return null;
                const isBossMys = mk === state.bossKey;
                return (
                  <g key={`mys_${mk}`} transform={`translate(${t.px.toFixed(1)}, ${t.py.toFixed(1)})`}>
                    {isBossMys ? (
                      <circle r="17" fill="#06080f" opacity="0.8" />
                    ) : (
                      renderNeighborSpill(t)
                    )}
                    <circle
                      r={isBossMys ? '13.5' : '10.5'}
                      fill="#0b101c"
                      stroke={isBossMys ? '#fda4af' : '#64748b'}
                      strokeWidth={isBossMys ? '1.8' : '1.4'}
                      strokeDasharray="3.5 2.5"
                    />
                    <text
                      x="0"
                      y="4.5"
                      textAnchor="middle"
                      fill={isBossMys ? '#ffe4e6' : '#94a3b8'}
                      fontSize={isBossMys ? '13' : '12'}
                      fontWeight="800"
                    >
                      ?
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Revealed Star System Nodes (all 46 stars in Inspect Galaxy mode) */}
          {allTiles.map((t) => {
            if (!inspectMode && !t.revealed) return null;
            const isHero = state.heroKey === t.key;
            const isBanishable = !inspectMode && Boolean(banishTargets?.has(t.key));
            const isAttackable = !inspectMode && Boolean(reachable.attackableMonsters[t.key]);
            const isReachableSafe = !inspectMode && Boolean(reachable.safePaths[t.key]) && !isHero;
            const interactive = isBanishable || isAttackable || isReachableSafe;
            const hasThreat = Boolean(t.monster?.alive);
            const threat = hasThreat ? threatMap[t.key] : null;
            const hasLoot = t.floorLoot.length > 0;
            const zCol = bandColor(t.zone);
            const nodeOpacity =
              inspectMode && !t.visited && t.key !== state.bossKey ? 0.42 : 1;
            const tileAriaLabel = (() => {
              if (!interactive) return undefined;
              if (hasThreat && t.monster) {
                const effStr = getEffectiveMonsterStrength(t.monster);
                const tetherTag = t.tether && !t.tether.severed ? ', Accretion Tether' : '';
                const stageTag =
                  t.monster.isBoss ? `, Stage ${state.bossStage + 1} of 3` : '';
                return `${t.monster.name}${stageTag}, Strength ${effStr}${threat ? `, ${threat.label}` : ''}${tetherTag}`;
              }
              if (t.tether && !t.tether.severed) return 'Core Accretion Tether (Sever)';
              if (t.kind === 'portal' && t.portal) return `Wormhole Gate ${t.portal.label}`;
              if (t.kind === 'fountain' && t.fountain) {
                return t.fountain.active ? 'Sympathizer Outpost (Active)' : 'Sympathizer Outpost';
              }
              if (t.kind === 'book' && t.book) return "First Ones' Monolith";
              if (t.kind === 'chest' && t.chest) return "First Ones' Ruins";
              return 'Jump to star system';
            })();

            return (
              <g
                key={t.key}
                data-tile-key={t.key}
                role={interactive ? 'button' : undefined}
                aria-label={tileAriaLabel}
                transform={`translate(${t.px.toFixed(1)}, ${t.py.toFixed(1)})`}
                opacity={nodeOpacity}
                style={{ cursor: interactive ? 'pointer' : 'default' }}
                onMouseEnter={() => {
                  if (t.portal) setHoveredPairId(t.portal.pairId);
                }}
                onMouseLeave={() => {
                  if (t.portal) setHoveredPairId(null);
                }}
              >
                {/* Generous scale-compensated invisible touch hit area */}
                <circle r={hitRadius.toFixed(1)} fill="transparent" />

                {/* Spill halo & facing-side rim-light from black hole */}
                {renderNeighborSpill(t)}

                {/* Subspace Jammer highlight */}
                {isBanishable && (
                  <circle
                    r={Math.max(
                      18,
                      (hasThreat && t.monster
                        ? t.monster.isBoss
                          ? HARVESTER_SPEC.ringRadius
                          : t.monster.isHazard
                            ? (HAZARD_MAP_SPECS[t.monster.kind as HazardKind]?.ringRadius ?? 12.5)
                            : (getXnyxShipSpec(t.monster.kind)?.ringRadius ?? 12.5)
                        : 14) + 3.5
                    )}
                    fill="rgba(192,132,252,0.16)"
                    stroke="#c084fc"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                    className="star-pulse"
                  />
                )}

                {/* Player Ship landing ring highlight */}
                {isHero && !shipPose.moving && !inspectMode && (
                  <circle
                    r="18.5"
                    fill="rgba(129,140,248,0.14)"
                    stroke="#67e8f9"
                    strokeWidth="1.6"
                    className="star-pulse"
                  />
                )}

                {/* Subtle reachable indicator ring for safe stars */}
                {!state.banishMode && isReachableSafe && !hasThreat && (
                  <circle r="14.5" fill="none" stroke="rgba(186,230,253,0.28)" strokeWidth="1.1" />
                )}

                {/* Node art by role */}
                {hasThreat && t.monster?.isBoss ? (
                  <>
                    <circle
                      r={HARVESTER_SPEC.ringRadius + 3}
                      fill={threat?.color ?? '#f43f5e'}
                      opacity="0.16"
                    />
                    <circle
                      r={HARVESTER_SPEC.ringRadius}
                      fill="#08030a"
                      stroke={threat?.color ?? '#f43f5e'}
                      strokeWidth="2.1"
                      strokeDasharray={state.bossStage === 1 ? '6 3' : undefined}
                    />
                    <g transform={`translate(0, -1.8) scale(${(HARVESTER_SPEC.mapSize / 58).toFixed(3)})`}>
                      <HarvesterArtwork />
                    </g>
                    {state.bossStage > 0 && (
                      <g transform={`translate(0, ${(-HARVESTER_SPEC.ringRadius - 1).toFixed(1)})`}>
                        <rect
                          x="-11.5"
                          y="-5.5"
                          width="23"
                          height="11"
                          rx="5.5"
                          fill="#1b0d12"
                          stroke="#fb923c"
                          strokeWidth="1"
                        />
                        <text
                          x="0"
                          y="3"
                          textAnchor="middle"
                          fill="#fed7aa"
                          fontSize="7.8"
                          fontWeight="800"
                        >
                          {state.bossStage + 1}/3
                        </text>
                      </g>
                    )}
                    <MapDropBadge kind="boss" x={0} y={HARVESTER_SPEC.ringRadius - 0.5} />
                  </>
                ) : hasThreat && t.monster?.isHazard ? (
                  (() => {
                    const hKind = t.monster.kind as HazardKind;
                    const r = HAZARD_MAP_SPECS[hKind]?.ringRadius ?? 12.5;
                    const dropKind = describeLootCategory(t.monster.loot, false).kind;
                    return (
                      <>
                        <circle r={r + 2} fill={threat?.color ?? '#38bdf8'} opacity="0.14" />
                        <circle
                          r={r}
                          fill="#11121c"
                          stroke={threat?.color ?? '#38bdf8'}
                          strokeWidth="2.1"
                          strokeDasharray="5 2.5"
                        />
                        <g transform="translate(0, -2)">
                          <HazardArtwork kind={hKind} />
                        </g>
                        <MapDropBadge kind={dropKind} x={0} y={r - 0.5} />
                      </>
                    );
                  })()
                ) : hasThreat && t.monster ? (
                  (() => {
                    const spec = getXnyxShipSpec(t.monster.kind);
                    const r = spec?.ringRadius ?? 12;
                    const dropKind = describeLootCategory(t.monster.loot, false).kind;
                    const hasActiveTether = Boolean(t.tether && !t.tether.severed);
                    return (
                      <>
                        {hasActiveTether && (
                          <circle
                            r={r + 4.5}
                            fill="none"
                            stroke="#fb923c"
                            strokeWidth="1.4"
                            strokeDasharray="3.5 2.5"
                            className="star-pulse"
                          />
                        )}
                        <circle r={r + 2} fill={threat?.color ?? '#f87171'} opacity="0.16" />
                        <circle
                          r={r}
                          fill="#0d1320"
                          stroke={threat?.color ?? '#f87171'}
                          strokeWidth="1.9"
                        />
                        <g transform={`translate(0, -2.2) scale(${((spec?.mapSize ?? 19) / 46).toFixed(3)})`}>
                          {spec && <XnyxShipArtwork kind={spec.kind} />}
                        </g>
                        <MapDropBadge kind={dropKind} x={0} y={r - 0.5} />
                        {hasActiveTether && (
                          <g transform={`translate(${(r * 0.78).toFixed(1)}, ${(-r * 0.78).toFixed(1)})`}>
                            <circle r="5" fill="#1c0d07" stroke="#fb923c" strokeWidth="1.15" />
                            <polygon points="0,-2.8 2.4,0 0,2.8 -2.4,0" fill="#fed7aa" />
                          </g>
                        )}
                      </>
                    );
                  })()
                ) : t.kind === 'portal' && t.portal ? (
                  <>
                    <ellipse
                      cx="0"
                      cy="0"
                      rx="16"
                      ry="6"
                      fill="none"
                      stroke={t.portal.pairId === 0 ? '#d8b4fe' : '#f9a8d4'}
                      strokeWidth="1.2"
                      opacity={t.loneTerminus ? 0.9 : 0.72}
                      transform="rotate(-24)"
                    />
                    <circle
                      r="12"
                      fill={t.portal.pairId === 0 ? '#150b28' : '#240b1d'}
                      stroke={t.portal.pairId === 0 ? '#c084fc' : '#f472b6'}
                      strokeWidth="2"
                      strokeDasharray={t.loneTerminus ? '4 2.5' : undefined}
                    />
                    <text
                      x="0"
                      y="4.5"
                      textAnchor="middle"
                      fill={t.portal.pairId === 0 ? '#f3e8ff' : '#fce7f3'}
                      fontSize="12.5"
                      fontWeight="800"
                    >
                      {t.portal.label}
                    </text>
                  </>
                ) : t.kind === 'fountain' && t.fountain ? (
                  t.fountain.active ? (
                    <>
                      <circle r="14.5" fill="#fbbf24" opacity="0.2" className="star-pulse" />
                      <circle r="11" fill="#1d1607" stroke="#fbbf24" strokeWidth="1.9" />
                      <circle r="3.6" fill="#fde68a" />
                    </>
                  ) : (
                    /* Used outpost simply goes dark — no "Dry" or "Evacuated" label */
                    <>
                      <circle r="9.5" fill="#0c111b" stroke="#475569" strokeWidth="1.2" />
                      <circle r="2.2" fill="#475569" />
                    </>
                  )
                ) : t.kind === 'book' && t.book ? (
                  (() => {
                    const c = !t.book.read
                      ? t.book.category === 'support'
                        ? '#2dd4bf'
                        : '#38bdf8'
                      : '#475569';
                    return (
                      <>
                        {!t.book.read && <circle r="13.5" fill={c} opacity="0.16" />}
                        <circle r="11.5" fill="#081421" stroke={c} strokeWidth="1.7" />
                        <polygon
                          points="0,-7 3.4,-4 4,6 -4,6 -3.4,-4"
                          fill="#1e293b"
                          stroke={c}
                          strokeWidth="0.9"
                        />
                        <line
                          x1="0"
                          y1="-4"
                          x2="0"
                          y2="4"
                          stroke={c}
                          strokeWidth="1.5"
                          opacity={t.book.read ? 0.35 : 1}
                        />
                      </>
                    );
                  })()
                ) : t.kind === 'chest' && t.chest ? (
                  <>
                    <circle
                      r="11"
                      fill={t.chest.opened ? '#0c111b' : '#1c150c'}
                      stroke={t.chest.opened ? '#475569' : '#eab308'}
                      strokeWidth="1.7"
                    />
                    <rect
                      x="-4.5"
                      y="-3.5"
                      width="9"
                      height="7"
                      rx="1.5"
                      fill={t.chest.opened ? '#334155' : '#ca8a04'}
                      stroke={t.chest.opened ? '#64748b' : '#fef08a'}
                      strokeWidth="0.9"
                    />
                  </>
                ) : t.kind === 'entrance' ? (
                  <>
                    <circle r="12" fill="#081b29" stroke="#22d3ee" strokeWidth="1.9" />
                    <circle r="3" fill="#67e8f9" />
                  </>
                ) : t.tether && !t.tether.severed ? (
                  /* Unguarded Core Accretion Tether ready to sever on arrival (e.g. after Jammer) */
                  <>
                    <circle r="13.5" fill="#fb923c" opacity="0.2" className="star-pulse" />
                    <circle r="10.5" fill="#1c0d07" stroke="#fb923c" strokeWidth="1.8" />
                    <polygon points="0,-4.5 3.8,0 0,4.5 -3.8,0" fill="#fed7aa" />
                  </>
                ) : (
                  <>
                    <circle
                      r={isHero ? 10.5 : 8}
                      fill={t.visited ? '#0a1220' : '#080e19'}
                      stroke={zCol}
                      strokeWidth={t.visited ? 1.4 : 1.1}
                      opacity={t.visited ? 0.9 : 0.6}
                    />
                    {!isHero && <circle r="2.2" fill={zCol} opacity={t.visited ? 1 : 0.65} />}
                  </>
                )}

                {/* Target Lock weakened badge (−1 / −2 Str) */}
                {hasThreat && t.monster && (t.monster.targetLock ?? 0) > 0 && (
                  <g transform="translate(-12.5, -11.5)">
                    <circle r="6" fill="#082032" stroke="#38bdf8" strokeWidth="1.15" />
                    <text
                      x="0"
                      y="2.8"
                      textAnchor="middle"
                      fill="#bae6fd"
                      fontSize="7.4"
                      fontWeight="800"
                    >
                      −{t.monster.targetLock}
                    </text>
                  </g>
                )}

                {/* Dropped salvage badge */}
                {hasLoot && !hasThreat && (
                  <g transform={isHero ? 'translate(0, 18.5)' : 'translate(0, 17)'}>
                    <rect
                      x="-18"
                      y="-6"
                      width="36"
                      height="12"
                      rx="6"
                      fill="#1e293b"
                      stroke="#fbbf24"
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="3.5"
                      textAnchor="middle"
                      fill="#fef08a"
                      fontSize="9.5"
                      fontWeight="800"
                    >
                      {lootBadgeText(t.floorLoot[0], state.diceMode)}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Layer 1: Inspect Galaxy Flight Trail */}
          {inspectMode && flightTrailSegments.length > 0 && (
            <g pointerEvents="none">
              {flightTrailSegments.map((seg, i) => (
                <React.Fragment key={`trail_${i}`}>
                  <line
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke={seg.isWarp ? '#c084fc' : '#38bdf8'}
                    strokeWidth={seg.isWarp ? 4.5 : 5}
                    strokeLinecap="round"
                    opacity="0.22"
                  />
                  <line
                    x1={seg.x1}
                    y1={seg.y1}
                    x2={seg.x2}
                    y2={seg.y2}
                    stroke={seg.isWarp ? '#e879f9' : '#7dd3fc'}
                    strokeWidth={seg.isWarp ? 1.8 : 2.1}
                    strokeLinecap="round"
                    strokeDasharray={seg.isWarp ? '5 4' : undefined}
                    opacity="0.88"
                  />
                </React.Fragment>
              ))}
              {(() => {
                const start = flightTrailSegments[0];
                const end = flightTrailSegments[flightTrailSegments.length - 1];
                return (
                  <>
                    <circle
                      cx={start.x1}
                      cy={start.y1}
                      r="5"
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="2"
                      opacity="0.9"
                    />
                    <circle
                      cx={end.x2}
                      cy={end.y2}
                      r="4.5"
                      fill={state.phase === 'victory' ? '#fde68a' : '#f87171'}
                      stroke="#050810"
                      strokeWidth="1.5"
                    />
                  </>
                );
              })()}
            </g>
          )}

          {/* Layer 2: Board Micro-VFX (radar pings, threat shatters, jammer pulses, darkened outposts) */}
          {vfxList.length > 0 && (
            <g pointerEvents="none">
              {vfxList.map((v) => (
                <g key={`vfx_${v.id}`} transform={`translate(${v.x.toFixed(1)}, ${v.y.toFixed(1)})`}>
                  {v.kind === 'ping' && (
                    <circle
                      r="11"
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="1.8"
                      className="vfx-ping"
                    />
                  )}
                  {v.kind === 'shatter' && (
                    <>
                      <circle
                        r="14"
                        fill="rgba(251, 146, 60, 0.2)"
                        stroke="#fbbf24"
                        strokeWidth="2.2"
                        className="vfx-shatter"
                      />
                      <circle
                        r="9"
                        fill="none"
                        stroke="#fb7185"
                        strokeWidth="1.6"
                        strokeDasharray="3 4"
                        className="vfx-shatter"
                      />
                    </>
                  )}
                  {v.kind === 'jam' && (
                    <>
                      <circle
                        r="14"
                        fill="rgba(192, 132, 252, 0.22)"
                        stroke="#c084fc"
                        strokeWidth="2.2"
                        strokeDasharray="4 3"
                        className="vfx-jam"
                      />
                      <circle
                        r="10"
                        fill="none"
                        stroke="#e879f9"
                        strokeWidth="1.4"
                        className="vfx-jam"
                      />
                    </>
                  )}
                  {v.kind === 'outpost_dark' && (
                    <circle
                      r="12"
                      fill="rgba(251, 191, 36, 0.16)"
                      stroke="#fbbf24"
                      strokeWidth="1.8"
                      className="vfx-outpost-dark"
                    />
                  )}
                </g>
              ))}
            </g>
          )}

          {/* Layer 3: Wormhole Rim Arc Travel Spark */}
          {warpSpark && (
            <g
              pointerEvents="none"
              transform={`translate(${warpSpark.x.toFixed(1)}, ${warpSpark.y.toFixed(1)})`}
              opacity={warpSpark.opacity.toFixed(2)}
            >
              <circle r="13" fill={warpSpark.color} opacity="0.28" />
              <circle r="6.5" fill={warpSpark.color} opacity="0.72" />
              <circle r="2.8" fill="#ffffff" />
            </g>
          )}

          {/* Layer 4: Animated Living Voidhawk (smoothly glides across waypoints with Hull-reactive bioluminescence) */}
          {heroTile && (
            <g
              pointerEvents="none"
              transform={`translate(${shipPose.x.toFixed(1)}, ${shipPose.y.toFixed(1)})`}
            >
              {/* Cloaking Drive emerald phase halo */}
              {state.skills.includes('shadowstep') && (
                <circle
                  r="13.5"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="1.15"
                  strokeDasharray="3 3.5"
                  className="voidhawk-cloak-halo"
                />
              )}

              {/* Deflector Shield subtle rotating rim */}
              {state.bucklerReady && (
                <circle
                  r="11.6"
                  fill="none"
                  stroke="#7dd3fc"
                  strokeWidth="1.2"
                  strokeDasharray="7 4"
                  opacity="0.72"
                  className="voidhawk-shield-spin"
                />
              )}

              <g transform={`rotate(${shipPose.angleDeg.toFixed(1)})`}>
                {/* Delicate trailing bio-filaments (elongate while gliding) */}
                <g
                  fill="none"
                  stroke="url(#voidhawkBoardTail)"
                  strokeWidth={shipPose.moving ? '1.1' : '0.9'}
                  strokeLinecap="round"
                >
                  <path
                    d={
                      shipPose.moving
                        ? 'M -1.5 6.8 C -2.1 9.0, -1.2 10.6, -2.2 12.2'
                        : 'M -1.5 6.8 C -1.8 8.2, -1.3 9.2, -2.1 10.2'
                    }
                  />
                  <path
                    d={
                      shipPose.moving
                        ? 'M 1.5 6.8 C 2.1 9.0, 1.2 10.6, 2.2 12.2'
                        : 'M 1.5 6.8 C 1.8 8.2, 1.3 9.2, 2.1 10.2'
                    }
                  />
                  <path
                    d={
                      shipPose.moving
                        ? 'M 0 7 C 0 9.2, 0 11.0, 0 12.8'
                        : 'M 0 7 C 0 8.4, 0 9.4, 0 10.4'
                    }
                    strokeWidth="0.8"
                    opacity="0.9"
                  />
                </g>

                {/* Dark contrast backing so the ship pops cleanly over any landmark/node */}
                <path
                  d="M 0 -8.2 C 3.2 -6.8, 5.5 -2.8, 5.6 1 C 5.7 4.7, 3.3 7, 0 7 C -3.3 7, -5.7 4.7, -5.6 1 C -5.5 -2.8, -3.2 -6.8, 0 -8.2 Z"
                  fill="#050810"
                  stroke="#050810"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />

                {/* Main all-convex living carapace (reacts to Hull integrity) */}
                <path
                  d="M 0 -8.2 C 3.2 -6.8, 5.5 -2.8, 5.6 1 C 5.7 4.7, 3.3 7, 0 7 C -3.3 7, -5.7 4.7, -5.6 1 C -5.5 -2.8, -3.2 -6.8, 0 -8.2 Z"
                  fill={
                    hullMood === 'crit'
                      ? 'url(#voidhawkHullCrit)'
                      : hullMood === 'warn'
                        ? 'url(#voidhawkHullWarn)'
                        : 'url(#voidhawkBoardHull)'
                  }
                  stroke={
                    hullMood === 'crit'
                      ? '#fda4af'
                      : hullMood === 'warn'
                        ? '#fde68a'
                        : 'url(#voidhawkBoardRim)'
                  }
                  strokeWidth="1.05"
                  strokeLinejoin="round"
                />

                {/* Marbled neural webbing & dorsal sheen */}
                <g fill="none" strokeLinecap="round">
                  <path
                    d="M 0 -7 C -1.5 -4.4, -3.4 -2, -3.8 1.5 C -4 3.6, -2.9 5.5, -1.4 6.4 M 0 -7 C 1.5 -4.4, 3.4 -2, 3.8 1.5 C 4 3.6, 2.9 5.5, 1.4 6.4"
                    stroke={
                      hullMood === 'crit'
                        ? '#f43f5e'
                        : hullMood === 'warn'
                          ? '#f59e0b'
                          : '#a855f7'
                    }
                    strokeWidth="1.15"
                    opacity="0.48"
                  />
                  <path
                    d="M 0 -6.6 C -1.3 -4.2, -3.1 -1.9, -3.6 1.4 C -3.8 3.2, -2.8 5, -1.4 6.1 M 0 -6.6 C 1.3 -4.2, 3.1 -1.9, 3.6 1.4 C 3.8 3.2, 2.8 5, 1.4 6.1"
                    stroke={
                      hullMood === 'crit'
                        ? '#fecdd3'
                        : hullMood === 'warn'
                          ? '#fef3c7'
                          : '#e879f9'
                    }
                    strokeWidth="0.62"
                    opacity="0.82"
                  />
                  <path
                    d="M -3.2 1.6 C -1.8 2.8, -0.8 3.2, 0 3.2 C 0.8 3.2, 1.8 2.8, 3.2 1.6"
                    stroke={
                      hullMood === 'crit'
                        ? '#fda4af'
                        : hullMood === 'warn'
                          ? '#fde68a'
                          : '#e879f9'
                    }
                    strokeWidth="0.55"
                    opacity="0.65"
                  />
                  <path
                    d="M -1.3 -6.6 C -3 -5.1, -4.1 -3, -4.5 -0.6"
                    stroke="#7dd3fc"
                    strokeWidth="0.7"
                    opacity="0.4"
                  />
                </g>

                {/* Bioluminescent affinity core (pulses faster at low Hull) */}
                <ellipse
                  cx="0"
                  cy="-1.4"
                  rx="2"
                  ry="2.6"
                  fill={
                    hullMood === 'crit'
                      ? '#fb7185'
                      : hullMood === 'warn'
                        ? '#fbbf24'
                        : '#c084fc'
                  }
                  opacity="0.34"
                  className={
                    hullMood === 'crit'
                      ? 'voidhawk-core-crit'
                      : hullMood === 'warn'
                        ? 'voidhawk-core-warn'
                        : 'voidhawk-core-pulse'
                  }
                />
                <path
                  d="M 0 -3.9 C 1.05 -2.6, 1.25 -1.3, 0 1 C -1.25 -1.3, -1.05 -2.6, 0 -3.9 Z"
                  fill={
                    hullMood === 'crit'
                      ? 'url(#voidhawkCoreCrit)'
                      : hullMood === 'warn'
                        ? 'url(#voidhawkCoreWarn)'
                        : 'url(#voidhawkBoardCore)'
                  }
                  className={
                    hullMood === 'crit'
                      ? 'voidhawk-core-crit'
                      : hullMood === 'warn'
                        ? 'voidhawk-core-warn'
                        : 'voidhawk-core-pulse'
                  }
                />
              </g>
            </g>
          )}
        </g>
      </svg>

      {/* Corner camera controls */}
      <div className="map-controls">
        <button
          className="map-ctrl-btn"
          onClick={(e) => {
            e.stopPropagation();
            centerOnTile(state.heroKey, Math.max(1.0, cam.scale), true);
          }}
          title="Center on Ship"
          aria-label="Center on ship"
        >
          ◎
        </button>
        <button
          className="map-ctrl-btn"
          onClick={(e) => {
            e.stopPropagation();
            fitGalaxy(inspectMode, true);
          }}
          title={inspectMode ? 'Fit Entire Galaxy' : 'Fit Scanned Galaxy'}
          aria-label={inspectMode ? 'Fit entire galaxy' : 'Fit scanned galaxy'}
        >
          ⊡
        </button>
      </div>
    </div>
  );
};
