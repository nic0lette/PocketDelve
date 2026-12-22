import React from 'react';
import {
  SALVAGE_VALUE,
  SCROLL_DEFS,
  TRINKET_DEFS,
  describeLoot,
} from '../game/content';
import type { GameState } from '../game/types';
import { ChestIcon, ScrollIcon, SwordIcon } from './Icons';

interface ActionModalsProps {
  state: GameState;
  onChestChoice: (choice: 'trinket' | 'bundle') => void;
  onSwapLoot: (slotIndex: number) => void;
  onSalvageLoot: () => void;
  onLeaveLoot: () => void;
  onDismiss: () => void;
  onPlayAgain: () => void;
  onChangeHero: () => void;
}

export const ActionModals: React.FC<ActionModalsProps> = ({
  state,
  onChestChoice,
  onSwapLoot,
  onSalvageLoot,
  onLeaveLoot,
  onDismiss,
  onPlayAgain,
  onChangeHero,
}) => {
  // End-of-run cards
  if ((state.phase === 'victory' || state.phase === 'defeat') && !state.combat) {
    const isWin = state.phase === 'victory';
    const score = state.score;
    return (
      <div className="sheet-backdrop center">
        <div className="sheet modal-card">
          <div style={{ textAlign: 'center', marginBottom: 14 }}>
            <div style={{ fontSize: 40, marginBottom: 4 }}>{isWin ? '🏆' : '💀'}</div>
            <h2 className="sheet-title">{isWin ? 'Vault Wyrm Slain!' : 'Run Ended'}</h2>
            <div className="sheet-subtitle">
              {isWin ? 'You conquered the dungeon!' : 'Classic roguelike permadeath — try a new map.'} · Seed {state.seed}
            </div>
          </div>

          {score && (
            <div className="odds-card" style={{ marginBottom: 14 }}>
              {isWin && (
                <div className="score-row">
                  <span>Boss Slain</span>
                  <strong>+{score.bossBonus}</strong>
                </div>
              )}
              <div className="score-row">
                <span>Treasure Collected</span>
                <strong>+{score.treasure}</strong>
              </div>
              <div className="score-row">
                <span>Locked Chests ({state.stats.chestsOpened})</span>
                <strong>+{score.chestBonus}</strong>
              </div>
              <div className="score-row">
                <span>Unused Fountains</span>
                <strong>+{score.unusedFountainBonus}</strong>
              </div>
              <div className="score-row">
                <span>Remaining HP ({state.hp})</span>
                <strong>+{score.remainingHpBonus}</strong>
              </div>
              <div className="score-row total">
                <span>Final Score</span>
                <span>{score.total}</span>
              </div>
            </div>
          )}

          <div className="btn-row">
            <button className="btn btn-secondary" onClick={onChangeHero}>
              Change Hero
            </button>
            <button className="btn btn-primary" onClick={onPlayAgain}>
              Play Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { modal } = state;
  if (modal.type === 'none') return null;

  if (modal.type === 'chest') {
    const tile = state.tiles[modal.tileKey];
    const chest = tile?.chest;
    if (!chest) return null;
    const trinket = TRINKET_DEFS[chest.trinketId];
    const canOpen = state.keys > 0;

    return (
      <div className="sheet-backdrop" onClick={onDismiss}>
        <div className="sheet" onClick={(e) => e.stopPropagation()}>
          <div className="sheet-header">
            <div className="sheet-title-group">
              <ChestIcon opened={false} size={42} />
              <div>
                <h2 className="sheet-title">Locked Chest</h2>
                <div className="sheet-subtitle">
                  {canOpen ? 'Choose 1 reward (spends 1 Key)' : 'Requires 1 Key — defeat a Jailer'}
                </div>
              </div>
            </div>
            <button className="icon-btn" onClick={onDismiss} aria-label="Close">
              ×
            </button>
          </div>

          <button className="choice-card" disabled={!canOpen} onClick={() => onChestChoice('trinket')}>
            <span
              style={{
                width: 14,
                height: 14,
                borderRadius: '50%',
                background: trinket.color,
                marginTop: 4,
                flexShrink: 0,
              }}
            />
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--gold-soft)' }}>
                Trinket: {trinket.name}
              </div>
              <div style={{ fontSize: 13, color: '#e4ddd0', marginTop: 2 }}>{trinket.desc}</div>
            </div>
          </button>

          <button className="choice-card" disabled={!canOpen} onClick={() => onChestChoice('bundle')}>
            <SwordIcon size={18} />
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--text)' }}>
                Gear & Treasure
              </div>
              <div style={{ fontSize: 13, color: '#e4ddd0', marginTop: 2 }}>
                {chest.bundle.label}
              </div>
            </div>
          </button>

          <button className="btn btn-secondary btn-full" onClick={onDismiss}>
            Leave Closed
          </button>
        </div>
      </div>
    );
  }

  if (modal.type === 'loot_swap') {
    const { pending } = modal;
    const isWeapon = pending.loot.type === 'weapon';

    return (
      <div className="sheet-backdrop">
        <div className="sheet" onClick={(e) => e.stopPropagation()}>
          <div className="sheet-header">
            <div>
              <h2 className="sheet-title">Slots Full!</h2>
              <div className="sheet-subtitle">
                {pending.prompt}:{' '}
                <strong style={{ color: 'var(--gold-soft)' }}>{describeLoot(pending.loot)}</strong>
              </div>
            </div>
          </div>

          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
            Tap an equipped slot to swap it (the old item drops on the tile):
          </div>

          {isWeapon
            ? state.weapons.map((w, idx) => (
                <button key={w.id} className="choice-card" onClick={() => onSwapLoot(idx)}>
                  <SwordIcon size={18} />
                  <div>
                    <div style={{ fontWeight: 800 }}>
                      Replace {w.name} (+{w.atk})
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      with {describeLoot(pending.loot)}
                    </div>
                  </div>
                </button>
              ))
            : state.scrolls.map((s, idx) => {
                const def = SCROLL_DEFS[s.kind];
                return (
                  <button key={s.id} className="choice-card" onClick={() => onSwapLoot(idx)}>
                    <ScrollIcon kind={s.kind} size={18} />
                    <div>
                      <div style={{ fontWeight: 800 }}>
                        Replace {def.name} ({def.shortLabel})
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{def.desc}</div>
                    </div>
                  </button>
                );
              })}

          <div className="btn-row">
            <button className="btn btn-secondary" onClick={onLeaveLoot}>
              Leave on Floor
            </button>
            <button className="btn btn-primary" onClick={onSalvageLoot}>
              Salvage +{SALVAGE_VALUE}◆
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (modal.type === 'rules') {
    return (
      <div className="sheet-backdrop center" onClick={onDismiss}>
        <div className="sheet modal-card" onClick={(e) => e.stopPropagation()}>
          <div className="sheet-header">
            <h2 className="sheet-title">How to Play</h2>
            <button className="icon-btn" onClick={onDismiss} aria-label="Close">
              ×
            </button>
          </div>
          <div className="rules-list">
            <div className="rules-item">
              <strong>Scout & Route:</strong> Entering a tile reveals connected neighbors. Room actions (fountains, chests, dropped loot) appear in a bar above your loadout so you can keep moving freely.
            </div>
            <div className="rules-item">
              <strong>Combat (2d6 + ATK):</strong> Threat colors show how tough a monster is (blue → green → yellow → orange → red). Beat a monster’s Strength to defeat it outright and drop loot. Stalemate = 0 dmg. Defeat = lose 1 HP (2 from Boss); monsters aren’t weakened between fights. 0 HP ends the run.
            </div>
            <div className="rules-item">
              <strong>Fountains & Portals:</strong> Fountains restore full HP <em>once</em> then dry up. Visiting 2+ Portals links them for 1-tap warping.
            </div>
            <div className="rules-item">
              <strong>Keys & Chests:</strong> Jailers (Str 8) drop Keys. Locked Chests offer a Passive Trinket or high-tier gear + treasure.
            </div>
            <div className="rules-item">
              <strong>Goal:</strong> Defeat the Vault Wyrm (Str 14) to win. Extra chests, treasure, HP, and unused fountains boost your score!
            </div>
          </div>
          <button className="btn btn-primary btn-full" onClick={onDismiss}>
            Got it
          </button>
        </div>
      </div>
    );
  }

  return null;
};
