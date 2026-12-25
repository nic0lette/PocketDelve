import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SCROLL_DEFS } from '../game/content';
import { HEX_R } from '../game/generator';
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
  type GameState,
  type LootDrop,
  type Tile,
  type TileKey,
  type ZoneId,
} from '../game/types';

interface DungeonBoardProps {
  state: GameState;
  onTapSafeTile: (tileKey: TileKey) => void;
  onTapMonsterTile: (tileKey: TileKey) => void;
  onBanishMonsterTile: (tileKey: TileKey) => void;
  onCancelBanish: () => void;
}

function lootBadgeText(loot: LootDrop): string {
  switch (loot.type) {
    case 'weapon':
      return `+${loot.weapon.atk}`;
    case 'scroll':
      return SCROLL_DEFS[loot.scroll.kind].shortLabel;
    case 'key':
      return 'KEY';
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
    fullD: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`,
    tailA: splitCubicPrefix(p0, p1, p2, p3, tTail),
    tailB: splitCubicPrefix(p3, p2, p1, p0, tTail),
  };
}

function bandColor(zone: ZoneId): string {
  return zone === 'outer' ? '#38bdf8' : zone === 'mid' ? '#fbbf24' : '#fb7185';
}

export const DungeonBoard: React.FC<DungeonBoardProps> = ({
  state,
  onTapSafeTile,
  onTapMonsterTile,
  onBanishMonsterTile,
  onCancelBanish,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [cam, setCam] = useState({ x: 0, y: 0, scale: 1 });
  const [dragging, setDragging] = useState(false);
  const [hoveredPairId, setHoveredPairId] = useState<number | null>(null);

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    moved: number;
    lastPinchDist: number | null;
    targetTileKey: TileKey | null;
  }>({ moved: 0, lastPinchDist: null, targetTileKey: null });

  const allTiles = useMemo(() => Object.values(state.tiles), [state.tiles]);
  const reachable = useMemo(() => getReachableMap(state), [state]);
  const mysteryKeys = useMemo(() => new Set(getMysteryDoorNeighborKeys(state.tiles)), [state.tiles]);
  const banishTargets = useMemo(
    () => (state.banishMode ? new Set(getBanishableMonsterKeys(state.tiles)) : null),
    [state.banishMode, state.tiles]
  );

  const heroTile = state.tiles[state.heroKey];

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

  const centerOnTile = useCallback(
    (key: TileKey, scaleOverride?: number) => {
      const vp = viewportRef.current;
      const t = state.tiles[key];
      if (!vp || !t) return;
      const rect = vp.getBoundingClientRect();
      const s = scaleOverride ?? cam.scale;
      setCam({
        scale: s,
        x: rect.width / 2 - t.px * s,
        y: rect.height / 2 - t.py * s,
      });
    },
    [state.tiles, cam.scale]
  );

  // Initial camera centered on Start (0,0) on mount and new seed
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const initialScale = rect.width < 430 ? 1.15 : 1.25;
    const startTile = state.tiles[toTileKey(0, 0)];
    const tx = startTile?.px ?? 0;
    const ty = startTile?.py ?? 0;
    setCam({
      scale: initialScale,
      x: rect.width / 2 - tx * initialScale,
      y: rect.height / 2 - ty * initialScale,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.seed]);

  // Keep ship inside viewport when warping or moving far
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || !heroTile) return;
    const rect = vp.getBoundingClientRect();
    const hx = heroTile.px * cam.scale + cam.x;
    const hy = heroTile.py * cam.scale + cam.y;
    const padX = rect.width * 0.22;
    const padY = rect.height * 0.22;
    if (hx < padX || hx > rect.width - padX || hy < padY || hy > rect.height - padY) {
      centerOnTile(state.heroKey);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.heroKey]);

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
    const tileEl = el.closest('[data-tile-key]') as Element | null;
    const tileKey = (tileEl?.getAttribute('data-tile-key') as TileKey | null) ?? null;

    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      gestureRef.current = { moved: 0, lastPinchDist: null, targetTileKey: tileKey };
      setDragging(true);
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      gestureRef.current.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      gestureRef.current.moved = 999;
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      gestureRef.current.moved += Math.hypot(dx, dy);
      setCam((c) => ({ ...c, x: c.x + dx, y: c.y + dy }));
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
        setCam((c) => {
          const newScale = Math.max(0.4, Math.min(2.6, c.scale * factor));
          const ratio = newScale / c.scale;
          return {
            scale: newScale,
            x: midX - (midX - c.x) * ratio,
            y: midY - (midY - c.y) * ratio,
          };
        });
      }
      gestureRef.current.lastPinchDist = dist;
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) gestureRef.current.lastPinchDist = null;
    if (pointersRef.current.size === 0) {
      setDragging(false);
      if (gestureRef.current.moved < 10 && gestureRef.current.targetTileKey) {
        handleTileTap(gestureRef.current.targetTileKey);
      }
      gestureRef.current.targetTileKey = null;
    }
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setCam((c) => {
      const newScale = Math.max(0.4, Math.min(2.6, c.scale * factor));
      const ratio = newScale / c.scale;
      return {
        scale: newScale,
        x: mx - (mx - c.x) * ratio,
        y: my - (my - c.y) * ratio,
      };
    });
  };

  const fitGalaxy = () => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const visible = allTiles.filter((t) => t.revealed || mysteryKeys.has(t.key));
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
    const pad = 76;
    const bw = maxX - minX + pad * 2;
    const bh = maxY - minY + pad * 2;
    const scale = Math.max(0.4, Math.min(1.5, Math.min(rect.width / bw, rect.height / bh)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setCam({
      scale,
      x: rect.width / 2 - cx * scale,
      y: rect.height / 2 - cy * scale,
    });
  };

  // Deduplicated visible jumpgate edges
  const visibleEdges = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ key: string; a: Tile; b: Tile; bridge: boolean; uncharted: boolean }> = [];
    for (const a of allTiles) {
      if (!a.revealed || a.loneTerminus) continue;
      for (const dir of DIRECTIONS) {
        if (!a.doors[dir]) continue;
        const bKey = toTileKey(a.x + DIR_OFFSET[dir].x, a.y + DIR_OFFSET[dir].y);
        const b = state.tiles[bKey];
        if (!b) continue;
        const bVisible = b.revealed || mysteryKeys.has(bKey);
        if (!bVisible || b.loneTerminus) continue;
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
  }, [allTiles, state.tiles, mysteryKeys]);

  // Precompute active threat odds for revealed living threats
  const threatMap = useMemo(() => {
    const map: Record<TileKey, { label: string; color: string }> = {};
    for (const t of allTiles) {
      if (!t.revealed || !t.monster?.alive) continue;
      const odds = calculateCombatOdds({
        monster: t.monster,
        weapons: state.weapons,
        selectedScrolls: [],
        skills: state.skills,
        trinkets: state.trinkets,
        bloodPact: false,
      });
      const tier = getThreatTier(odds.winPct);
      map[t.key] = { label: tier.label, color: tier.color };
    }
    return map;
  }, [allTiles, state.weapons, state.skills, state.trinkets]);

  const standingPairId = heroTile?.portal ? heroTile.portal.pairId : null;
  const activePairId = hoveredPairId ?? standingPairId;

  return (
    <div
      ref={viewportRef}
      className={`board-viewport ${dragging ? 'dragging' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
    >
      {state.banishMode && (
        <div className="blink-banner">
          <span>Tap any glowing non-boss threat to jam</span>
          <button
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

          {/* Hex Guide around revealed & mystery stars */}
          <g pointerEvents="none">
            {allTiles.map((t) => {
              if (!t.revealed && !mysteryKeys.has(t.key)) return null;
              return (
                <polygon
                  key={`hex_${t.key}`}
                  points={hexPoints(t.bx, t.by, HEX_R - 1.5)}
                  fill="none"
                  stroke={bandColor(t.zone)}
                  strokeWidth={t.revealed ? 0.9 : 0.65}
                  opacity={t.revealed ? 0.2 : 0.1}
                />
              );
            })}
          </g>

          {/* Straight Jumpgate Lanes & Void-Gap Bridges */}
          <g pointerEvents="none">
            {visibleEdges.map((e) => {
              const col = bandColor(e.a.zone);
              const dx = e.b.px - e.a.px;
              const dy = e.b.py - e.a.py;
              const len = Math.hypot(dx, dy) || 1;
              const ux = dx / len;
              const uy = dy / len;
              const nx = -uy * 2.8;
              const ny = ux * 2.8;
              return (
                <g key={e.key}>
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

          {/* Wormhole Rim Ends (zero blur filter; full Rim Arc fades in when standing on gate or hovering) */}
          <g pointerEvents="none">
            {wormholePairs.map((pair) => {
              const aKnown = pair.a.revealed;
              const bKnown = pair.b.revealed;
              if (!aKnown && !bKnown) return null;
              const isFocused = activePairId === pair.pairId;
              const otherFocused = activePairId !== null && !isFocused;
              const tailAlpha = isFocused ? 1 : otherFocused ? 0.35 : 0.95;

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
                  {/* Full sweeping Rim Arc (GPU-composited opacity fade only when standing/hovering) */}
                  {aKnown && bKnown && (
                    <>
                      <path
                        d={pair.curve.fullD}
                        fill="none"
                        stroke={pair.color}
                        strokeWidth="7"
                        opacity={isFocused ? 0.14 : 0}
                        className="wh-fade"
                      />
                      <path
                        d={pair.curve.fullD}
                        fill="none"
                        stroke={pair.color}
                        strokeWidth="1.7"
                        strokeDasharray="4 7"
                        opacity={isFocused ? 0.85 : 0}
                        className="wh-fade"
                      />
                    </>
                  )}
                </g>
              );
            })}
          </g>

          {/* Mystery '?' neighbor nodes */}
          <g pointerEvents="none">
            {Array.from(mysteryKeys).map((mk) => {
              const t = state.tiles[mk];
              if (!t) return null;
              return (
                <g key={`mys_${mk}`} transform={`translate(${t.px.toFixed(1)}, ${t.py.toFixed(1)})`}>
                  <circle
                    r="10.5"
                    fill="#0b101c"
                    stroke="#64748b"
                    strokeWidth="1.4"
                    strokeDasharray="3 2.5"
                  />
                  <text
                    x="0"
                    y="4.5"
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="12"
                    fontWeight="700"
                  >
                    ?
                  </text>
                </g>
              );
            })}
          </g>

          {/* Revealed Star System Nodes */}
          {allTiles.map((t) => {
            if (!t.revealed) return null;
            const isHero = state.heroKey === t.key;
            const isBanishable = Boolean(banishTargets?.has(t.key));
            const isAttackable = Boolean(reachable.attackableMonsters[t.key]);
            const isReachableSafe = Boolean(reachable.safePaths[t.key]) && !isHero;
            const hasThreat = Boolean(t.monster?.alive);
            const threat = hasThreat ? threatMap[t.key] : null;
            const hasLoot = t.floorLoot.length > 0;
            const zCol = bandColor(t.zone);

            return (
              <g
                key={t.key}
                data-tile-key={t.key}
                transform={`translate(${t.px.toFixed(1)}, ${t.py.toFixed(1)})`}
                style={{ cursor: isBanishable || isAttackable || isReachableSafe ? 'pointer' : 'default' }}
                onMouseEnter={() => {
                  if (t.portal) setHoveredPairId(t.portal.pairId);
                }}
                onMouseLeave={() => {
                  if (t.portal) setHoveredPairId(null);
                }}
              >
                {/* Generous invisible touch hit area */}
                <circle r="22" fill="transparent" />

                {/* Subspace Jammer highlight */}
                {isBanishable && (
                  <circle
                    r="18"
                    fill="rgba(192,132,252,0.16)"
                    stroke="#c084fc"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                    className="star-pulse"
                  />
                )}

                {/* Player Ship ring highlight */}
                {isHero && (
                  <circle
                    r="18.5"
                    fill="rgba(34,211,238,0.14)"
                    stroke="#22d3ee"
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
                    <circle r="19" fill={threat?.color ?? '#f43f5e'} opacity="0.18" />
                    <ellipse
                      cx="0"
                      cy="0"
                      rx="20"
                      ry="7.5"
                      fill="none"
                      stroke="#fb923c"
                      strokeWidth="1.9"
                      opacity="0.88"
                      transform="rotate(-18)"
                    />
                    <circle
                      r="13.5"
                      fill="#000000"
                      stroke={threat?.color ?? '#f43f5e'}
                      strokeWidth="2.4"
                    />
                    <text
                      x="0"
                      y="4.5"
                      textAnchor="middle"
                      fill="#fecdd3"
                      fontSize="12"
                      fontWeight="800"
                    >
                      16
                    </text>
                  </>
                ) : hasThreat && t.monster?.isHazard ? (
                  <>
                    <circle r="14" fill={threat?.color ?? '#38bdf8'} opacity="0.14" />
                    <circle
                      r="12"
                      fill="#11121c"
                      stroke={threat?.color ?? '#38bdf8'}
                      strokeWidth="2.2"
                      strokeDasharray="5.5 2.5"
                    />
                    <path
                      d="M -8 -10 Q 0 -16 8 -10"
                      fill="none"
                      stroke={threat?.color ?? '#38bdf8'}
                      strokeWidth="1.4"
                      opacity="0.85"
                    />
                    <text
                      x="0"
                      y="4.5"
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize="12"
                      fontWeight="800"
                    >
                      {t.monster.strength}
                    </text>
                  </>
                ) : hasThreat && t.monster ? (
                  <>
                    <circle r="13.5" fill={threat?.color ?? '#f87171'} opacity="0.16" />
                    <circle
                      r="12"
                      fill="#0d1320"
                      stroke={threat?.color ?? '#f87171'}
                      strokeWidth="2.1"
                    />
                    <polygon
                      points="0,-15.5 3.6,-12 0,-8.5 -3.6,-12"
                      fill="#f87171"
                      stroke="#050810"
                      strokeWidth="0.8"
                    />
                    <text
                      x="0"
                      y="4.5"
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize="12"
                      fontWeight="800"
                    >
                      {t.monster.strength}
                    </text>
                    {t.monster.kind === 'jailer' && (
                      <>
                        <circle
                          cx="9.5"
                          cy="9"
                          r="4"
                          fill="#facc15"
                          stroke="#050810"
                          strokeWidth="0.9"
                        />
                        <circle cx="9.5" cy="9" r="1.4" fill="#050810" />
                      </>
                    )}
                  </>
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
                ) : (
                  <>
                    <circle
                      r="8"
                      fill={t.visited ? '#0a1220' : '#080e19'}
                      stroke={zCol}
                      strokeWidth={t.visited ? 1.4 : 1.1}
                      opacity={t.visited ? 0.9 : 0.6}
                    />
                    <circle r="2.2" fill={zCol} opacity={t.visited ? 1 : 0.65} />
                  </>
                )}

                {/* Player Ship marker (drawn cleanly on top of current safe star) */}
                {isHero && (
                  <polygon
                    points="0,-16 4.6,-7 0,-9.5 -4.6,-7"
                    fill="#67e8f9"
                    stroke="#050810"
                    strokeWidth="0.9"
                  />
                )}

                {/* Dropped salvage badge */}
                {hasLoot && !hasThreat && (
                  <g transform="translate(0, 17)">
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
                      {lootBadgeText(t.floorLoot[0])}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {/* Corner camera controls */}
      <div className="map-controls">
        <button
          className="map-ctrl-btn"
          onClick={(e) => {
            e.stopPropagation();
            centerOnTile(state.heroKey, Math.max(1.0, cam.scale));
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
            fitGalaxy();
          }}
          title="Fit Scanned Galaxy"
          aria-label="Fit scanned galaxy"
        >
          ⊡
        </button>
      </div>
    </div>
  );
};
