import React, { useState } from 'react';
import {
  SCROLL_DEFS,
  SKILL_DEFS,
  TRINKET_DEFS,
  describeChestBundle,
  describeLoot,
  formatWeaponShort,
  formatWeaponStat,
} from '../game/content';
import { getSalvageValue } from '../game/engine';
import type { GameState, PersistedStats, SkillId } from '../game/types';
import { BookIcon, ChestIcon, MapDropBadge, ScrollIcon, SwordIcon } from './Icons';

interface ActionModalsProps {
  state: GameState;
  prevPersisted: PersistedStats;
  inspectMode: boolean;
  onChestChoice: (choice: 'trinket' | 'bundle') => void;
  onChooseBookSkill: (skillId: SkillId) => void;
  onSwapLoot: (slotIndex: number) => void;
  onSalvageLoot: () => void;
  onLeaveLoot: () => void;
  onToggleAutoUpgrade: () => void;
  onToggleExactOdds: () => void;
  onDismiss: () => void;
  onInspectGalaxy: () => void;
  onRetrySeed: () => void;
  onPlayAgain: () => void;
  onMenu: () => void;
}

const THREAT_LEGEND = [
  { label: '85%+', name: 'Safe', color: '#38bdf8' },
  { label: '65%+', name: 'Favored', color: '#34d399' },
  { label: '45%+', name: 'Even', color: '#facc15' },
  { label: '20%+', name: 'Risky', color: '#fb923c' },
  { label: '<20%', name: 'Deadly', color: '#f87171' },
];

export const ActionModals: React.FC<ActionModalsProps> = ({
  state,
  prevPersisted,
  inspectMode,
  onChestChoice,
  onChooseBookSkill,
  onSwapLoot,
  onSalvageLoot,
  onLeaveLoot,
  onToggleAutoUpgrade,
  onToggleExactOdds,
  onDismiss,
  onInspectGalaxy,
  onRetrySeed,
  onPlayAgain,
  onMenu,
}) => {
  const [copied, setCopied] = useState(false);

  if ((state.phase === 'victory' || state.phase === 'defeat') && !state.combat) {
    if (inspectMode) return null;

    const isWin = state.phase === 'victory';
    const score = state.score;
    const skipped = score ? Math.max(0, score.totalRooms - score.roomsVisited) : 0;
    const isNewBest = Boolean(isWin && score && score.total > prevPersisted.bestScore);
    const isNewLeanest = Boolean(
      isWin &&
        score &&
        (prevPersisted.fewestRoomsWin === null || score.roomsVisited < prevPersisted.fewestRoomsWin)
    );
    const outpostsSpared = Object.values(state.tiles).filter((t) => t.fountain?.active).length;

    const isDiceBays = state.diceMode === 'dice_bays';
    const copyFlightLog = () => {
      const modeParam = isDiceBays ? '&mode=dice' : '';
      const origin =
        typeof window !== 'undefined'
          ? `${window.location.origin}${window.location.pathname}?seed=${state.seed}${modeParam}`
          : `?seed=${state.seed}${modeParam}`;
      const mods =
        state.weapons.length > 0
          ? state.weapons
              .map((w) => `${w.name} (${formatWeaponShort(w, state.diceMode)})`)
              .join(', ')
          : 'None';
      const subs =
        state.skills.length > 0 ? state.skills.map((s) => SKILL_DEFS[s].name).join(', ') : 'None';
      const protos =
        state.trinkets.length > 0
          ? state.trinkets.map((t) => TRINKET_DEFS[t].name).join(', ')
          : 'None';
      const lines = [
        `✦ Event Horizon — ${isWin ? 'HORIZON BREACHED' : 'SIGNAL LOST'}${isDiceBays ? ' [Dice Bays]' : ''}`,
        `Sector: ${state.macroName} · Seed ${state.seed}`,
        `Score: ◆ ${score?.total ?? 0} | Stars: ${score?.roomsVisited ?? 0}/${score?.totalRooms ?? 46} | Hull: ${state.hp}/${state.maxHp} | Outposts Spared: ${outpostsSpared}/2`,
        `Modules: ${mods}`,
        `Subsystems: ${subs} | Prototypes: ${protos}`,
        origin,
      ];
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(lines.join('\n')).catch(() => {});
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    };

    return (
      <div className="sheet-backdrop center">
        <div
          className={`sheet modal-card ${isWin ? 'victory-card' : 'defeat-card'}`}
          role="dialog"
          aria-modal="true"
          aria-label={isWin ? 'Horizon Breached' : 'Signal Lost'}
        >
          <div style={{ textAlign: 'center', marginBottom: 12 }}>
            <div
              style={{
                fontSize: 38,
                marginBottom: 4,
                color: isWin ? '#fde68a' : '#f87171',
                textShadow: isWin
                  ? '0 0 22px rgba(251, 191, 36, 0.55)'
                  : '0 0 18px rgba(248, 113, 113, 0.45)',
              }}
            >
              {isWin ? '✦' : '◌'}
            </div>
            <h2 className="sheet-title">{isWin ? 'Horizon Breached!' : 'Signal Lost'}</h2>
            <div className="sheet-subtitle">
              {isWin
                ? `Jumped home via ${score?.roomsVisited ?? 0}/${score?.totalRooms ?? 46} stars`
                : 'Hull breached — Voidhawk adrift.'}{' '}
              · {isDiceBays ? 'Dice Bays · ' : ''}
              {state.macroName} · Seed {state.seed}
            </div>
            {(isNewBest || isNewLeanest) && (
              <div className="record-badges-row">
                {isNewBest && <span className="record-badge best">★ NEW BEST SCORE</span>}
                {isNewLeanest && <span className="record-badge lean">✦ NEW LEANEST ROUTE</span>}
              </div>
            )}
          </div>

          {/* Final Build Recap */}
          {(state.weapons.length > 0 || state.skills.length > 0 || state.trinkets.length > 0) && (
            <div className="debrief-build">
              {state.weapons.map((w) => (
                <span key={w.id} className="debrief-pill mod">
                  {w.name} {formatWeaponShort(w, state.diceMode)}
                </span>
              ))}
              {state.skills.map((sId) => (
                <span key={sId} className="debrief-pill skill">
                  ◆ {SKILL_DEFS[sId].name}
                </span>
              ))}
              {state.trinkets.map((tId) => (
                <span key={tId} className="debrief-pill proto">
                  ● {TRINKET_DEFS[tId].name}
                </span>
              ))}
            </div>
          )}

          {score && (
            <div className="odds-card" style={{ marginBottom: 12 }}>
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
                <span>First Ones&apos; Ruins ({state.stats.chestsOpened})</span>
                <strong>+{score.chestBonus}</strong>
              </div>
              <div className="score-row">
                <span>Outposts Spared ({outpostsSpared})</span>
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

          <div className="btn-row" style={{ marginBottom: 8 }}>
            <button className="btn btn-secondary btn-sm" onClick={onInspectGalaxy}>
              Inspect Galaxy
            </button>
            <button className="btn btn-secondary btn-sm" onClick={copyFlightLog}>
              {copied ? 'Copied Log ✓' : 'Copy Flight Log'}
            </button>
          </div>

          <div className="btn-row" style={{ marginBottom: 8 }}>
            <button className="btn btn-secondary" onClick={onRetrySeed}>
              Retry Seed
            </button>
            <button className="btn btn-primary" onClick={onPlayAgain}>
              Launch Again
            </button>
          </div>

          <button className="btn btn-ghost btn-full" onClick={onMenu}>
            Back to Menu
          </button>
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
                <h2 className="sheet-title">First Ones&apos; Ruins</h2>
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
                Modules &amp; Salvage
              </div>
              <div style={{ fontSize: 13, color: '#cbd5e1', marginTop: 2 }}>
                {describeChestBundle(chest.bundle, state.diceMode)}
              </div>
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
    const isDiceBays = state.diceMode === 'dice_bays';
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
                <h2 className="sheet-title">
                  {isWeapon
                    ? isDiceBays
                      ? 'Dice Bays Full'
                      : 'Module Bays Full'
                    : 'Consumable Bay Full'}
                </h2>
                <div className="sheet-subtitle">{describeLoot(pending.loot, state.diceMode)}</div>
              </div>
            </div>
            <button className="icon-btn" onClick={onLeaveLoot} aria-label="Close">
              ×
            </button>
          </div>

          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
            {isWeapon && isDiceBays
              ? `Tap an installed die-bay to replace it (replaced bay is salvaged for +${salvageVal}◆):`
              : 'Tap an installed slot to swap it (old gear remains in orbit):'}
          </div>

          {isWeapon
            ? state.weapons.map((w, idx) => (
                <button key={w.id} className="choice-card" onClick={() => onSwapLoot(idx)}>
                  <SwordIcon size={18} />
                  <div>
                    <div style={{ fontWeight: 800 }}>
                      Replace {w.name} ({formatWeaponStat(w, state.diceMode)})
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      with {describeLoot(pending.loot, state.diceMode)}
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
    const isDiceBays = state.diceMode === 'dice_bays';
    return (
      <div className="sheet-backdrop center" onClick={onDismiss}>
        <div
          className="sheet modal-card"
          role="dialog"
          aria-modal="true"
          aria-label="Settings and Field Guide"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sheet-header">
            <h2 className="sheet-title">
              Settings &amp; Field Guide{isDiceBays ? ' · Dice Bays' : ''}
            </h2>
            <button className="icon-btn" onClick={onDismiss} aria-label="Close">
              ×
            </button>
          </div>

          <div className="settings-stack">
            {!isDiceBays && (
              <div className="settings-row">
                <div>
                  <div style={{ fontWeight: 800, fontSize: 13, color: 'var(--text)' }}>
                    Auto-upgrade weakest module
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    Stronger modules automatically swap out your weakest bay (old module stays in orbit).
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
            )}

            <div className="settings-row">
              <div>
                <div style={{ fontWeight: 800, fontSize: 13, color: 'var(--text)' }}>
                  Show exact win / tie / loss %
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  Display exact probability bars alongside the minimalist 5-color threat pill.
                </div>
              </div>
              <button
                className={`switch-pill ${state.showExactOdds ? 'on' : ''}`}
                role="switch"
                aria-checked={Boolean(state.showExactOdds)}
                onClick={onToggleExactOdds}
              >
                {state.showExactOdds ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          {/* Compact Visual Legend */}
          <div className="legend-card">
            <div className="legend-title">
              {isDiceBays
                ? '2 Ship Dice Bays + Boosts vs. Threat Strength'
                : '2d6 + Ship Power vs. Threat Strength'}
            </div>
            <div className="legend-formula">
              <span>
                <strong>&gt; Str</strong> (or <strong>{isDiceBays ? 'Double Max' : '6+6'}</strong>) Clear
              </span>
              <span>•</span>
              <span><strong>= Str</strong> Target Lock −1 Str (Hazards: 0 Hull push-through)</span>
              <span>•</span>
              <span><strong>&lt; Str</strong> Hull Breach</span>
            </div>

            <div className="legend-threat-row">
              {THREAT_LEGEND.map((t) => (
                <span key={t.name} className="legend-threat-chip" style={{ borderColor: `${t.color}66` }}>
                  <span className="legend-dot" style={{ background: t.color }} />
                  <span>{t.name}</span>
                  <span className="legend-pct">{t.label}</span>
                </span>
              ))}
            </div>

            <div className="legend-drops-row">
              {(
                [
                  { kind: 'module', label: 'Module (+PWR)' },
                  { kind: 'key', label: 'Encrypted Chart' },
                  { kind: 'consumable', label: 'Consumable' },
                  { kind: 'boss', label: 'Core Escape' },
                ] as const
              ).map((item) => (
                <span key={item.kind} className="legend-drop-item">
                  <svg width="15" height="15" viewBox="-7 -7 14 14" aria-hidden="true">
                    <MapDropBadge kind={item.kind} x={0} y={0} />
                  </svg>
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="rules-list">
            {isDiceBays && (
              <div className="rules-item">
                <strong>Dice Bays (Beta):</strong> Your 2 module bays ARE your 2 dice (bare ship starts <code>d6 + d6</code>). Every tier pairs an equal-mean <em>Steady</em> bay (<code>d4+2</code> / <code>d6+2</code> / <code>d6+3</code>) against a <em>Volatile</em> bay (<code>d8</code> / <code>d10</code> / <code>d12</code>). Swapping a bay immediately salvages the old one.
              </div>
            )}
            <div className="rules-item">
              <strong>Jumpgate Network (46 stars):</strong> Your hyperdrive is broken beyond repair. Ride First Ones&apos; jumpgates across <em>Outer Rim</em> → <em>Mid Rim</em> → <em>Galactic Core</em> past the Void Gaps.
            </div>
            <div className="rules-item">
              <strong>Xnyx Patrols vs. Cosmic Hazards:</strong> Every Void Gap offers 1 Xnyx Patrol and 1 Cosmic Hazard. Solid threat rings are Xnyx ships (block passage until beaten; drop <em>Ship Power Modules</em>, or <em>Encrypted Charts</em> from Pathkeepers). Stalemates against Xnyx/Harvester apply <strong>Target Lock (−1 Str, max −2)</strong>. <em>Dashed</em> rings are Cosmic Hazards (drop <em>Consumables</em>) — tying slipstreams for 0 Hull, and losing pushes through for Hull damage while still recovering the drop.
            </div>
            <div className="rules-item">
              <strong>Xnyx Hull Traits:</strong> <em>Frigates</em> (Heavy Hull: stalemates deal 1 Hull unless Edge Calibration wins ties), <em>Destroyers</em> (ECM Dampener: blocks +PWR boosts), <em>Pathkeepers</em> (Interdiction: blocks Cloaking Drive). Max 1 <code>+PWR</code> consumable per roll.
            </div>
            <div className="rules-item">
              <strong>First Ones&apos; Monoliths:</strong> Outer Rim revives 1 of 3 <em>Combat</em> subsystems; Mid Rim revives 1 of 3 <em>Support</em> subsystems.
            </div>
            <div className="rules-item">
              <strong>Wormholes (α &amp; β):</strong> Two separate pairs (<code>α↔α</code> Outer↔Mid, <code>β↔β</code> Mid↔Core). Discovering one end reveals only its lone terminus beacon until you jump through.
            </div>
            <div className="rules-item">
              <strong>Sympathizer Outposts:</strong> One-use full Hull repair + Deflector Shield recharge.
            </div>
            <div className="rules-item">
              <strong>3-Stage Harvester Gauntlet &amp; Core Tethers:</strong> Breach <em>Outer Sensor Array (11)</em> → <em>Accretion Shear (13, Hazard)</em> → <em>Singularity Aperture (15)</em> in one unbroken run (retreating resets the perimeter to Stage 1). Natural <strong>6+6</strong> always breaches! Clearing 2 optional Core <strong>Accretion Tethers</strong> drops Aperture Str by <strong>−1 each</strong>. Every <em>unvisited</em> star awards <strong>+55</strong> Efficiency Bonus!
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
