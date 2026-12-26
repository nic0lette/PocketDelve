import React from 'react';
import { describeLoot } from '../game/content';
import { canAutoUpgradeWeapon, getSalvageValue } from '../game/engine';
import { getWormholeTarget } from '../game/movement';
import type { GameState, TileKey, ZoneId } from '../game/types';
import { BookIcon, ChestIcon, FountainIcon, PortalIcon, ScrollIcon, SwordIcon } from './Icons';

const ZONE_LABELS: Record<ZoneId, string> = {
  outer: 'Outer Rim',
  mid: 'Mid Rim',
  core: 'Core',
};

interface RoomStripProps {
  state: GameState;
  onDrinkFountain: () => void;
  onHailOutpost: () => void;
  onOpenChest: () => void;
  onOpenBook: () => void;
  onWarpPortal: (destinationKey: TileKey) => void;
  onTakeFloorLoot: (tileKey: TileKey, idx: number) => void;
  onSalvageFloorLoot: (tileKey: TileKey, idx: number) => void;
}

export const RoomStrip: React.FC<RoomStripProps> = ({
  state,
  onDrinkFountain,
  onHailOutpost,
  onOpenChest,
  onOpenBook,
  onWarpPortal,
  onTakeFloorLoot,
  onSalvageFloorLoot,
}) => {
  if (state.phase !== 'playing' || state.combat || state.modal.type !== 'none') return null;
  const tile = state.tiles[state.heroKey];
  if (!tile) return null;

  const hasActiveOutpost = Boolean(tile.fountain?.active);
  const hasUsedOutpost = Boolean(tile.fountain && !tile.fountain.active);
  const hasClosedVault = Boolean(tile.chest && !tile.chest.opened);
  const hasUnreadMonolith = Boolean(tile.book && !tile.book.read);
  const wormholeTarget = tile.portal ? getWormholeTarget(state.tiles, tile.key) : null;
  const floorLoot = tile.floorLoot;

  if (
    !hasActiveOutpost &&
    !hasUsedOutpost &&
    !hasClosedVault &&
    !hasUnreadMonolith &&
    !wormholeTarget &&
    floorLoot.length === 0
  ) {
    return null;
  }

  const needsHeal = state.hp < state.maxHp;
  const needsShield = state.trinkets.includes('iron_buckler') && !state.bucklerReady;
  const canDock = needsHeal || needsShield;
  const salvageVal = getSalvageValue(state);

  return (
    <div className="room-strip" role="region" aria-label="System actions">
      {tile.portal && wormholeTarget && (
        <div className="room-strip-row">
          <div className="room-strip-info">
            <PortalIcon
              activated={true}
              label={tile.portal.label}
              pairId={tile.portal.pairId}
              size={22}
            />
            <span className="room-strip-label">Wormhole {tile.portal.label}</span>
          </div>
          <button
            className={`room-strip-btn ${!wormholeTarget.activated ? 'primary' : ''}`}
            onClick={() => onWarpPortal(wormholeTarget.key)}
          >
            Warp → {ZONE_LABELS[wormholeTarget.zone]} {wormholeTarget.label}
          </button>
        </div>
      )}

      {hasUnreadMonolith && tile.book && (
        <div className="room-strip-row">
          <div className="room-strip-info">
            <BookIcon unread={true} category={tile.book.category} size={22} />
            <span className="room-strip-label">
              First Ones&apos; Monolith{' '}
              <span className="room-strip-muted">
                · {tile.book.category === 'combat' ? 'Combat' : 'Support'}
              </span>
            </span>
          </div>
          <button className="room-strip-btn primary" onClick={onOpenBook}>
            Revive
          </button>
        </div>
      )}

      {hasActiveOutpost && (
        <div className="room-strip-row">
          <div className="room-strip-info">
            <FountainIcon active={true} size={22} />
            <span className="room-strip-label">
              Sympathizer Outpost{' '}
              <span className="room-strip-muted">· {canDock ? '1 use' : 'Full Hull'}</span>
            </span>
          </div>
          <button className="room-strip-btn primary" disabled={!canDock} onClick={onDrinkFountain}>
            Dock
          </button>
        </div>
      )}

      {hasUsedOutpost && (
        <div className="room-strip-row">
          <div className="room-strip-info">
            <FountainIcon active={false} size={22} />
            <span className="room-strip-label room-strip-muted">Sympathizer Outpost</span>
          </div>
          <button className="room-strip-btn" onClick={onHailOutpost}>
            Hail
          </button>
        </div>
      )}

      {hasClosedVault && (
        <div className="room-strip-row">
          <div className="room-strip-info">
            <ChestIcon opened={false} size={22} />
            <span className="room-strip-label">First Ones&apos; Ruins</span>
          </div>
          {state.keys > 0 ? (
            <button className="room-strip-btn primary" onClick={onOpenChest}>
              Discover (1 Chart)
            </button>
          ) : (
            <span className="room-strip-muted" style={{ fontSize: 12, fontWeight: 700 }}>
              Need Chart (Pathkeeper)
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
        const weakestEquipped =
          isWeapon && state.weapons.length >= 2
            ? Math.min(...state.weapons.map((w) => w.atk))
            : 0;
        const isRedundantModule =
          state.diceMode !== 'dice_bays' && isWeapon && slotFull && loot.weapon.atk <= weakestEquipped;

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
              <span className="room-strip-label">{describeLoot(loot, state.diceMode)}</span>
            </div>
            <div className="room-strip-actions">
              {(isWeapon || isScroll) && (
                <button
                  className={`room-strip-btn ${isRedundantModule ? 'primary' : ''}`}
                  onClick={() => onSalvageFloorLoot(tile.key, idx)}
                >
                  Salvage +{salvageVal}◆
                </button>
              )}
              <button
                className={`room-strip-btn ${isRedundantModule ? '' : 'primary'}`}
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
