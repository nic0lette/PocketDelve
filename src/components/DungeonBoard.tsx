import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SCROLL_DEFS } from '../game/content';
import {
  getBanishableMonsterKeys,
  getMysteryDoorNeighborKeys,
  getReachableMap,
} from '../game/movement';
import { calculateCombatOdds, getThreatTier } from '../game/odds';
import {
  DIR_OFFSET,
  ZONE_RANK,
  toTileKey,
  type GameState,
  type LootDrop,
  type TileKey,
  type ZoneId,
} from '../game/types';
import {
  AdventurerIcon,
  BookIcon,
  ChestIcon,
  EntranceIcon,
  FountainIcon,
  MonsterIcon,
  PortalIcon,
} from './Icons';

const TILE_SIZE = 92;
const GAP = 14;
const STEP = TILE_SIZE + GAP;
const ORIGIN_PX = 1400; // Large virtual canvas center so varied 3-biome maps stay positive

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

  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    startX: number;
    startY: number;
    moved: number;
    lastPinchDist: number | null;
    targetTileKey: TileKey | null;
  }>({ startX: 0, startY: 0, moved: 0, lastPinchDist: null, targetTileKey: null });

  const reachable = useMemo(() => getReachableMap(state), [state]);
  const mysteryKeys = useMemo(() => new Set(getMysteryDoorNeighborKeys(state.tiles)), [state.tiles]);
  const banishTargets = useMemo(
    () => (state.banishMode ? new Set(getBanishableMonsterKeys(state.tiles)) : null),
    [state.banishMode, state.tiles]
  );

  const heroTile = state.tiles[state.heroKey];

  const centerOnTile = useCallback((key: TileKey, scaleOverride?: number) => {
    const vp = viewportRef.current;
    const t = state.tiles[key];
    if (!vp || !t) return;
    const rect = vp.getBoundingClientRect();
    const s = scaleOverride ?? cam.scale;
    const tx = ORIGIN_PX + t.x * STEP + TILE_SIZE / 2;
    const ty = ORIGIN_PX + t.y * STEP + TILE_SIZE / 2;
    setCam({
      scale: s,
      x: rect.width / 2 - tx * s,
      y: rect.height / 2 - ty * s,
    });
  }, [state.tiles, cam.scale]);

  // Initial center on mount & when starting a new seed
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const initialScale = rect.width < 430 ? 0.96 : 1.05;
    const tx = ORIGIN_PX + 0 * STEP + TILE_SIZE / 2;
    const ty = ORIGIN_PX + 0 * STEP + TILE_SIZE / 2;
    setCam({
      scale: initialScale,
      x: rect.width / 2 - tx * initialScale,
      y: rect.height / 2 - ty * initialScale,
    });
  }, [state.seed]);

  // Gently keep hero in frame if they moved/warped outside the inner 60% of the viewport
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || !heroTile) return;
    const rect = vp.getBoundingClientRect();
    const hx = (ORIGIN_PX + heroTile.x * STEP + TILE_SIZE / 2) * cam.scale + cam.x;
    const hy = (ORIGIN_PX + heroTile.y * STEP + TILE_SIZE / 2) * cam.scale + cam.y;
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
        const tapped = state.tiles[key];
        if (
          banishTargets?.has(key) ||
          (tapped?.revealed && tapped.monster?.alive && tapped.monster.isBoss)
        ) {
          onBanishMonsterTile(key);
        }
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
      state.tiles,
      banishTargets,
      reachable,
      onBanishMonsterTile,
      onTapMonsterTile,
      onTapSafeTile,
    ]
  );

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.target as HTMLElement;
    const tileEl = el.closest('[data-tile-key]') as HTMLElement | null;
    const tileKey = (tileEl?.getAttribute('data-tile-key') as TileKey | null) ?? null;

    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      gestureRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        moved: 0,
        lastPinchDist: null,
        targetTileKey: tileKey,
      };
      setDragging(true);
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      gestureRef.current.lastPinchDist = dist;
      gestureRef.current.moved = 999; // Suppress tap during pinch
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
      if (lastDist && lastDist > 10) {
        const factor = dist / lastDist;
        setCam((c) => {
          const nextScale = Math.max(0.55, Math.min(1.65, c.scale * factor));
          const ratio = nextScale / c.scale;
          return {
            scale: nextScale,
            x: midX - (midX - c.x) * ratio,
            y: midY - (midY - c.y) * ratio,
          };
        });
      }
      gestureRef.current.lastPinchDist = dist;
    }
  };

  const onPointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const wasSingle = pointersRef.current.size === 1;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 0) {
      setDragging(false);
      gestureRef.current.lastPinchDist = null;
      if (wasSingle && gestureRef.current.moved < 8 && gestureRef.current.targetTileKey) {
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
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    setCam((c) => {
      const nextScale = Math.max(0.55, Math.min(1.65, c.scale * factor));
      const ratio = nextScale / c.scale;
      return {
        scale: nextScale,
        x: mx - (mx - c.x) * ratio,
        y: my - (my - c.y) * ratio,
      };
    });
  };

  const adjustZoom = (factor: number) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const mx = rect.width / 2;
    const my = rect.height / 2;
    setCam((c) => {
      const nextScale = Math.max(0.55, Math.min(1.65, c.scale * factor));
      const ratio = nextScale / c.scale;
      return {
        scale: nextScale,
        x: mx - (mx - c.x) * ratio,
        y: my - (my - c.y) * ratio,
      };
    });
  };

  // Build doorway connector elements between revealed tiles (and into mystery backs)
  const doorwayElements: React.ReactNode[] = [];
  for (const tile of Object.values(state.tiles)) {
    if (!tile.revealed) continue;
    const tx = ORIGIN_PX + tile.x * STEP;
    const ty = ORIGIN_PX + tile.y * STEP;
    for (const dir of ['E', 'S', 'W', 'N'] as const) {
      if (!tile.doors[dir]) continue;
      const nk = toTileKey(tile.x + DIR_OFFSET[dir].x, tile.y + DIR_OFFSET[dir].y);
      const neighbor = state.tiles[nk];
      if (!neighbor) continue;
      // Only draw each connector once when both revealed, or draw stub to mystery neighbor
      if (neighbor.revealed && (dir === 'W' || dir === 'N')) continue;

      const lit = tile.visited && neighbor.visited;
      const deeperZone: ZoneId = !neighbor.revealed
        ? tile.zone
        : ZONE_RANK[neighbor.zone] >= ZONE_RANK[tile.zone]
          ? neighbor.zone
          : tile.zone;
      const zoneCls = `door-zone-${deeperZone}`;
      if (dir === 'E') {
        doorwayElements.push(
          <div
            key={`d_${tile.key}_E`}
            className={`door-stub h ${zoneCls} ${lit ? 'lit' : ''}`}
            style={{ left: tx + TILE_SIZE - 2, top: ty + TILE_SIZE / 2 - 10, width: GAP + 4 }}
          />
        );
      } else if (dir === 'W') {
        doorwayElements.push(
          <div
            key={`d_${tile.key}_W`}
            className={`door-stub h ${zoneCls} ${lit ? 'lit' : ''}`}
            style={{ left: tx - GAP - 2, top: ty + TILE_SIZE / 2 - 10, width: GAP + 4 }}
          />
        );
      } else if (dir === 'S') {
        doorwayElements.push(
          <div
            key={`d_${tile.key}_S`}
            className={`door-stub v ${zoneCls} ${lit ? 'lit' : ''}`}
            style={{ left: tx + TILE_SIZE / 2 - 10, top: ty + TILE_SIZE - 2, height: GAP + 4 }}
          />
        );
      } else if (dir === 'N') {
        doorwayElements.push(
          <div
            key={`d_${tile.key}_N`}
            className={`door-stub v ${zoneCls} ${lit ? 'lit' : ''}`}
            style={{ left: tx + TILE_SIZE / 2 - 10, top: ty - GAP - 2, height: GAP + 4 }}
          />
        );
      }
    }
  }

  const heroPxX = ORIGIN_PX + heroTile.x * STEP + TILE_SIZE / 2 - 19;
  const heroPxY = ORIGIN_PX + heroTile.y * STEP + TILE_SIZE / 2 - 19;

  return (
    <div
      ref={viewportRef}
      className={`board-viewport ${dragging ? 'grabbing' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUpOrCancel}
      onPointerCancel={onPointerUpOrCancel}
      onWheel={onWheel}
    >
      {state.banishMode && (
        <div className="banish-banner">
          <span>Tap a monster to banish (no loot)</span>
          <button className="banish-cancel" onClick={onCancelBanish}>
            Cancel
          </button>
        </div>
      )}

      <div
        className="board-world"
        style={{
          transform: `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.scale})`,
        }}
      >
        {doorwayElements}

        {Object.values(state.tiles).map((tile) => {
          const isMystery = !tile.revealed && mysteryKeys.has(tile.key);
          if (!tile.revealed && !isMystery) return null;

          const left = ORIGIN_PX + tile.x * STEP;
          const top = ORIGIN_PX + tile.y * STEP;

          if (isMystery) {
            return (
              <div
                key={tile.key}
                className="tile tile-back"
                style={{ left, top, width: TILE_SIZE, height: TILE_SIZE }}
              >
                ?
              </div>
            );
          }

          const hasMonster = Boolean(tile.monster && tile.monster.alive);
          const isHeroHere = tile.key === state.heroKey;
          const isAttackable = Boolean(reachable.attackableMonsters[tile.key]) && !state.banishMode;
          const isSafeReachable = Boolean(reachable.safePaths[tile.key]) && !isHeroHere && !state.banishMode;
          const isBanishTarget = Boolean(banishTargets?.has(tile.key));

          const cls = ['tile', `tile-zone-${tile.zone}`];
          cls.push(tile.visited ? 'tile-visited' : 'tile-revealed');
          if (tile.kind === 'entrance') cls.push('tile-entrance');
          if (hasMonster && tile.monster?.isBoss) cls.push('tile-boss');
          if (tile.fountain?.active) cls.push('tile-fountain-active');
          if (tile.portal?.activated) cls.push('tile-portal-active');
          if (tile.chest && !tile.chest.opened) cls.push('tile-chest-closed');
          if (tile.book && !tile.book.read) cls.push('tile-book-unread');
          if (isHeroHere) cls.push('tile-hero-here');
          if (isBanishTarget) cls.push('tile-banish-target');
          else if (isAttackable) cls.push('tile-attackable');
          else if (isSafeReachable) cls.push('tile-reachable');

          let threatColor: string | null = null;
          let threatLabel: string | null = null;
          if (hasMonster && tile.monster) {
            const odds = calculateCombatOdds({
              monster: tile.monster,
              weapons: state.weapons,
              selectedScrolls: [],
              skills: state.skills,
              trinkets: state.trinkets,
              bloodPact: false,
            });
            const threat = getThreatTier(odds.winPct);
            threatColor = threat.color;
            threatLabel = threat.label;
          }

          const tileStyle: React.CSSProperties = {
            left,
            top,
            width: TILE_SIZE,
            height: TILE_SIZE,
            ...(isAttackable && threatColor
              ? ({ '--threat-color': threatColor } as React.CSSProperties)
              : {}),
          };

          return (
            <div
              key={tile.key}
              data-tile-key={tile.key}
              className={cls.join(' ')}
              style={tileStyle}
            >
              <div className="tile-inner">
                {hasMonster && tile.monster ? (
                  <>
                    <span
                      className={`tile-str-badge ${tile.monster.isBoss ? 'boss' : ''}`}
                      style={
                        threatColor
                          ? { borderColor: threatColor, color: threatColor }
                          : undefined
                      }
                    >
                      {tile.monster.strength}
                    </span>
                    <MonsterIcon
                      kind={tile.monster.kind}
                      size={tile.monster.isBoss ? 44 : 38}
                    />
                    {threatColor && (
                      <span
                        className="tile-threat-dot"
                        style={{ background: threatColor, boxShadow: `0 0 8px ${threatColor}` }}
                        aria-label={threatLabel ?? undefined}
                      />
                    )}
                  </>
                ) : tile.fountain ? (
                  <>
                    <FountainIcon active={tile.fountain.active} size={36} />
                    <span className="tile-label">
                      {tile.fountain.active ? 'Full HP' : 'Dry'}
                    </span>
                  </>
                ) : tile.portal ? (
                  <>
                    <PortalIcon activated={tile.portal.activated} size={36} />
                    <span className="tile-label" style={{ color: tile.portal.activated ? '#e9d5ff' : undefined }}>
                      Portal {tile.portal.label}
                    </span>
                  </>
                ) : tile.book ? (
                  <>
                    <BookIcon unread={!tile.book.read} size={36} />
                    <span className="tile-label" style={{ color: !tile.book.read ? '#e9d5ff' : undefined }}>
                      {tile.book.read ? 'Read' : 'Tome'}
                    </span>
                  </>
                ) : tile.chest ? (
                  <>
                    <ChestIcon opened={tile.chest.opened} size={36} />
                    <span className="tile-label" style={{ color: !tile.chest.opened ? '#fde68a' : undefined }}>
                      {tile.chest.opened ? 'Opened' : 'Key'}
                    </span>
                  </>
                ) : tile.kind === 'entrance' ? (
                  <>
                    <EntranceIcon size={32} />
                    <span className="tile-label">Start</span>
                  </>
                ) : (
                  <span className={`biome-glyph biome-${tile.zone}`} aria-hidden="true">
                    {tile.zone === 'valley' ? '☘' : tile.zone === 'mountains' ? '◆' : '✦'}
                  </span>
                )}

                {!hasMonster && tile.floorLoot.length > 0 && (
                  <span
                    className="tile-loot-dot"
                    style={{ background: 'rgba(217, 119, 6, 0.92)', color: '#fff', borderColor: '#fde68a' }}
                  >
                    {tile.floorLoot.length > 1 ? `${tile.floorLoot.length}×` : lootBadgeText(tile.floorLoot[0])}
                  </span>
                )}
              </div>
            </div>
          );
        })}

        <div
          className="hero-token"
          style={{
            background: 'linear-gradient(145deg, #e5b869, #b47d2a)',
            transform: `translate3d(${heroPxX}px, ${heroPxY}px, 0)`,
          }}
        >
          <AdventurerIcon size={22} />
        </div>
      </div>

      <div className="board-controls">
        <button className="fab-btn" onClick={() => centerOnTile(state.heroKey)} aria-label="Center on hero">
          ◎
        </button>
        <button className="fab-btn" onClick={() => adjustZoom(1.2)} aria-label="Zoom in">
          +
        </button>
        <button className="fab-btn" onClick={() => adjustZoom(0.83)} aria-label="Zoom out">
          −
        </button>
      </div>
    </div>
  );
};
