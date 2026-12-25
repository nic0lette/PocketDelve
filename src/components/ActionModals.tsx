import React from 'react';
import {
  SCROLL_DEFS,
  SKILL_DEFS,
  TRINKET_DEFS,
  describeLoot,
} from '../game/content';
import { getSalvageValue } from '../game/engine';
import type { GameState, SkillId } from '../game/types';
import { BookIcon, ChestIcon, ScrollIcon, SwordIcon } from './Icons';

interface ActionModalsProps {
  state: GameState;
  onChestChoice: (choice: 'trinket' | 'bundle') => void;
  onChooseBookSkill: (skillId: SkillId) => void;
  onSwapLoot: (slotIndex: number) => void;
  onSalvageLoot: () => void;
  onLeaveLoot: () => void;
  onToggleAutoUpgrade: () => void;
  onDismiss: () => void;
  onPlayAgain: () => void;
  onMenu: () => void;
}

export const ActionModals: React.FC<ActionModalsProps> = ({
  state,
  onChestChoice,
  onChooseBookSkill,
  onSwapLoot,
  onSalvageLoot,
  onLeaveLoot,
  onToggleAutoUpgrade,
  onDismiss,
  onPlayAgain,
  onMenu,
}) => {
  if ((state.phase === 'victory' || state.phase === 'defeat') && !state.combat) {
    const isWin = state.phase === 'victory';
    const score = state.score;
    const skipped = score ? Math.max(0, score.totalRooms - score.roomsVisited) : 0;

    return (
      <div className="sheet-backdrop center">
        <div className="sheet modal-card">
          <div style={{ textAlign: 'center', marginBottom: 14 }}>
            <div style={{ fontSize: 38, marginBottom: 4 }}>{isWin ? '✦' : '◌'}</div>
            <h2 className="sheet-title">
              {isWin ? 'Horizon Breached!' : 'Signal Lost'}
            </h2>
            <div className="sheet-subtitle">
              {isWin
                ? `Jumped home via ${score?.roomsVisited ?? 0}/${score?.totalRooms ?? 46} stars`
                : 'Hull breached — new galaxy awaits.'}{' '}
              · {state.macroName} · Seed {state.seed}
            </div>
          </div>

          {score && (
            <div className="odds-card" style={{ marginBottom: 14 }}>
              {isWin && (
                <div className="score-row">
                  <span>Horizon Breached</span>
                  <strong>+{score.bossBonus}</strong>
                </div>
              )}
              {isWin && (
                <div className="score-row">
                  <span>Unvisited Stars ({skipped})</span>
                  <strong style={{ color: '#38bdf8' }}>+{score.unvisitedRoomBonus}</strong>
                </div>
              )}
              <div className="score-row">
                <span>Salvage Collected</span>
                <strong>+{score.treasure}</strong>
              </div>
              <div className="score-row">
                <span>First One Ruins ({state.stats.chestsOpened})</span>
                <strong>+{score.chestBonus}</strong>
              </div>
              <div className="score-row">
                <span>Unused Outposts</span>
                <strong>+{score.unusedFountainBonus}</strong>
              </div>
              <div className="score-row">
                <span>Remaining Hull ({state.hp})</span>
                <strong>+{score.remainingHpBonus}</strong>
              </div>
              <div className="score-row total">
                <span>Final Score</span>
                <span>{score.total}</span>
              </div>
            </div>
          )}

          <div className="btn-row">
            <button className="btn btn-secondary" onClick={onMenu}>
              Menu
            </button>
            <button className="btn btn-primary" onClick={onPlayAgain}>
              Launch Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { modal } = state;
  if (modal.type === 'none') return null;

  if (modal.type === 'book') {
    const tile = state.tiles[modal.tileKey];
    const book = tile?.book;
    if (!book || book.read) return null;
    const isCombat = book.category === 'combat';

    return (
      <div className="sheet-backdrop" onClick={onDismiss}>
        <div className="sheet" onClick={(e) => e.stopPropagation()}>
          <div className="sheet-header">
            <div className="sheet-title-group">
              <BookIcon unread={true} category={book.category} size={42} />
              <div>
                <h2 className="sheet-title">
                  First Ones&apos; Monolith · {isCombat ? 'Combat' : 'Support'}
                </h2>
                <div className="sheet-subtitle">
                  The bad warp wrecked these systems. Revive 1:
                </div>
              </div>
            </div>
            <button className="icon-btn" onClick={onDismiss} aria-label="Close">
              ×
            </button>
          </div>

          {book.options.map((skillId) => {
            const def = SKILL_DEFS[skillId];
            return (
              <button
                key={skillId}
                className="choice-card"
                onClick={() => onChooseBookSkill(skillId)}
              >
                <span
                  style={{
                    color: def.color,
                    fontSize: 16,
                    marginTop: 2,
                    flexShrink: 0,
                  }}
                >
                  ◆
                </span>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--gold-soft)' }}>
                    {def.name}
                  </div>
                  <div style={{ fontSize: 13, color: '#cbd5e1', marginTop: 2 }}>{def.desc}</div>
                </div>
              </button>
            );
          })}

          <button className="btn btn-secondary btn-full" onClick={onDismiss}>
            Decide Later
          </button>
        </div>
      </div>
    );
  }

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
                <h2 className="sheet-title">First One Ruins</h2>
                <div className="sheet-subtitle">
                  {canOpen
                    ? 'Choose 1 discovery (spends 1 Encrypted Chart)'
                    : 'Requires 1 Encrypted Chart — clear a Xnyx Pathkeeper'}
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
                Prototype: {trinket.name}
              </div>
              <div style={{ fontSize: 13, color: '#cbd5e1', marginTop: 2 }}>{trinket.desc}</div>
            </div>
          </button>

          <button className="choice-card" disabled={!canOpen} onClick={() => onChestChoice('bundle')}>
            <SwordIcon size={18} />
            <div>
              <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--text)' }}>
                Modules & Salvage
              </div>
              <div style={{ fontSize: 13, color: '#cbd5e1', marginTop: 2 }}>{chest.bundle.label}</div>
            </div>
          </button>

          <button className="btn btn-secondary btn-full" onClick={onDismiss}>
            Close
          </button>
        </div>
      </div>
    );
  }

  if (modal.type === 'loot_swap') {
    const { pending } = modal;
    const isWeapon = pending.loot.type === 'weapon';
    const salvageVal = getSalvageValue(state);

    return (
      <div className="sheet-backdrop" onClick={onLeaveLoot}>
        <div className="sheet" onClick={(e) => e.stopPropagation()}>
          <div className="sheet-header">
            <div className="sheet-title-group">
              {isWeapon ? (
                <SwordIcon size={24} />
              ) : (
                pending.loot.type === 'scroll' && (
                  <ScrollIcon kind={pending.loot.scroll.kind} size={24} />
                )
              )}
              <div>
                <h2 className="sheet-title">{isWeapon ? 'Module Bays Full' : 'Consumable Bay Full'}</h2>
                <div className="sheet-subtitle">{describeLoot(pending.loot)}</div>
              </div>
            </div>
            <button className="icon-btn" onClick={onLeaveLoot} aria-label="Close">
              ×
            </button>
          </div>

          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
            Tap an installed slot to swap it (old gear remains in orbit):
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
              Leave Behind
            </button>
            <button className="btn btn-primary" onClick={onSalvageLoot}>
              Salvage +{salvageVal}◆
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
            <h2 className="sheet-title">Settings & Rules</h2>
            <button className="icon-btn" onClick={onDismiss} aria-label="Close">
              ×
            </button>
          </div>
          <div className="settings-row">
            <div>
              <div style={{ fontWeight: 800, fontSize: 13, color: 'var(--text)' }}>
                Auto-upgrade weakest module
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                Stronger modules automatically swap out your weakest bay (old module stays in system).
              </div>
            </div>
            <button
              className={`switch-pill ${state.autoUpgradeWeapons ? 'on' : ''}`}
              role="switch"
              aria-checked={state.autoUpgradeWeapons}
              onClick={onToggleAutoUpgrade}
            >
              {state.autoUpgradeWeapons ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="rules-list">
            <div className="rules-item">
              <strong>Jumpgate Network (46 stars):</strong> Your hyperdrive is broken beyond repair. Ride First Ones&apos; jumpgates across <em>Outer Rim</em> → <em>Mid Rim</em> → <em>Galactic Core</em> past the Void Gaps.
            </div>
            <div className="rules-item">
              <strong>Xnyx Patrols vs. Cosmic Hazards:</strong> Solid threat rings are Xnyx ships (block passage until beaten; drop <em>Ship Power Modules</em>, or <em>Encrypted Charts</em> from Pathkeepers to discover First One Ruins). <em>Dashed</em> rings are Cosmic Hazards (Ion Storms, Radiation Belts, Gravity Shear; drop <em>Consumables</em>) — losing deals Hull damage (1, or 2 in the Core), <em>but you still push through and recover the drop</em>.
            </div>
            <div className="rules-item">
              <strong>First Ones&apos; Monoliths:</strong> Outer Rim revives 1 of 3 <em>Combat</em> subsystems; Mid Rim revives 1 of 3 <em>Support</em> subsystems.
            </div>
            <div className="rules-item">
              <strong>Wormholes (α & β):</strong> Two separate pairs (<code>α↔α</code> Outer↔Mid, <code>β↔β</code> Mid↔Core). Discovering one end reveals only its lone terminus beacon until you jump through.
            </div>
            <div className="rules-item">
              <strong>Sympathizer Outposts:</strong> One-use full Hull repair + Deflector Shield recharge.
            </div>
            <div className="rules-item">
              <strong>Efficiency Bonus:</strong> Run past the <strong>Schwarzschild Harvester (16)</strong> into the Core Black Hole to escape. Every <em>unvisited</em> star awards <strong>+35</strong> bonus points!
            </div>
          </div>
          <button className="btn btn-primary btn-full" onClick={onDismiss}>
            Copy that
          </button>
        </div>
      </div>
    );
  }

  return null;
};
