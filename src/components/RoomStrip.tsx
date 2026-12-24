import React from 'react';
import { describeLoot } from '../game/content';
import { canAutoUpgradeWeapon, getSalvageValue } from '../game/engine';
import { getProgressivePortalTargets } from '../game/movement';
import { ZONE_RANK, type GameState, type TileKey, type ZoneId } from '../game/types';
import { BookIcon, ChestIcon, FountainIcon, PortalIcon, ScrollIcon, SwordIcon } from './Icons';

const ZONE_LABELS: Record<ZoneId, string> = {
  valley: 'Valley',
  mountains: 'Mountains',
  lava: 'Lava',
};

interface RoomStripProps {
  state: GameState;
  onDrinkFountain: () => void;
  onOpenChest: () => void;
  onOpenBook: () => void;
  onWarpPortal: (destinationKey: TileKey) => void;
  onTakeFloorLoot: (tileKey: TileKey, idx: number) => void;
  onSalvageFloorLoot: (tileKey: TileKey, idx: number) => void;
}

export const RoomStrip: React.FC<RoomStripProps> = ({
  state,
  onDrinkFountain,
  onOpenChest,
  onOpenBook,
  onWarpPortal,
  onTakeFloorLoot,
  onSalvageFloorLoot,
}) => {
  if (state.phase !== 'playing' || state.combat) return null;

  const tile = state.tiles[state.heroKey];
  if (!tile) return null;

  const hasActiveFountain = Boolean(tile.fountain?.active);
  const hasClosedChest = Boolean(tile.chest && !tile.chest.opened);
  const hasUnreadBook = Boolean(tile.book && !tile.book.read);
  const portalTargets = tile.portal ? getProgressivePortalTargets(state.tiles, tile.key) : [];
  const floorLoot = tile.floorLoot;

  if (
    !hasActiveFountain &&
    !hasClosedChest &&
    !hasUnreadBook &&
    portalTargets.length === 0 &&
    floorLoot.length === 0
  ) {
    return null;
  }

  const needsHeal = state.hp < state.maxHp;
  const needsBuckler = state.trinkets.includes('iron_buckler') && !state.bucklerReady;
  const canDrink = needsHeal || needsBuckler;
  const salvageVal = getSalvageValue(state);

  return (
    <div className="room-strip" role="region" aria-label="Room actions">
      {tile.portal && portalTargets.length > 0 && (
        <div className="room-strip-row">
          <div className="room-strip-info">
            <PortalIcon activated={true} size={22} />
            <span className="room-strip-label">Portal {tile.portal.label}</span>
          </div>
          <div className="room-strip-actions">
            {portalTargets.map((dest) => {
              const arrow = ZONE_RANK[dest.zone] > ZONE_RANK[tile.zone] ? '→' : '←';
              return (
                <button
                  key={dest.key}
                  className={`room-strip-btn ${!dest.revealed ? 'primary' : ''}`}
                  onClick={() => onWarpPortal(dest.key)}
                >
                  {arrow} {dest.label} {ZONE_LABELS[dest.zone]}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {hasUnreadBook && (
        <div className="room-strip-row">
          <div className="room-strip-info">
            <BookIcon unread={true} size={22} />
            <span className="room-strip-label">Book of Knowledge</span>
          </div>
          <button className="room-strip-btn primary" onClick={onOpenBook}>
            Read
          </button>
        </div>
      )}

      {hasActiveFountain && (
        <div className="room-strip-row">
          <div className="room-strip-info">
            <FountainIcon active={true} size={22} />
            <span className="room-strip-label">
              Fountain <span className="room-strip-muted">· {canDrink ? '1 use' : 'Full HP'}</span>
            </span>
          </div>
          <button
            className="room-strip-btn primary"
            disabled={!canDrink}
            onClick={onDrinkFountain}
          >
            Drink
          </button>
        </div>
      )}

      {hasClosedChest && (
        <div className="room-strip-row">
          <div className="room-strip-info">
            <ChestIcon opened={false} size={22} />
            <span className="room-strip-label">Locked Chest</span>
          </div>
          {state.keys > 0 ? (
            <button className="room-strip-btn primary" onClick={onOpenChest}>
              Unlock (1 Key)
            </button>
          ) : (
            <span className="room-strip-muted" style={{ fontSize: 12, fontWeight: 700 }}>
              Need Key
            </span>
          )}
        </div>
      )}

      {floorLoot.map((loot, idx) => {
        const isWeapon = loot.type === 'weapon';
        const isScroll = loot.type === 'scroll';
        const slotFull =
          (isWeapon && state.weapons.length >= 2) ||
          (isScroll && state.scrolls.length >= state.scrollSlots);
        const canUpgrade = isWeapon && canAutoUpgradeWeapon(state, loot.weapon);

        return (
          <div key={`${tile.key}_fl_${idx}`} className="room-strip-row">
            <div className="room-strip-info">
              {isWeapon ? (
                <SwordIcon size={16} />
              ) : isScroll ? (
                <ScrollIcon kind={loot.scroll.kind} size={16} />
              ) : (
                <span style={{ color: 'var(--gold-soft)', fontSize: 14 }}>◆</span>
              )}
              <span className="room-strip-label">{describeLoot(loot)}</span>
            </div>
            <div className="room-strip-actions">
              {(isWeapon || isScroll) && (
                <button
                  className="room-strip-btn"
                  onClick={() => onSalvageFloorLoot(tile.key, idx)}
                >
                  +{salvageVal}◆
                </button>
              )}
              <button
                className="room-strip-btn primary"
                onClick={() => onTakeFloorLoot(tile.key, idx)}
              >
                {canUpgrade ? 'Upgrade' : slotFull ? 'Swap' : 'Take'}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
