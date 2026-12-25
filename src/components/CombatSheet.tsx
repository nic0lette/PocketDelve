import React, { useEffect, useMemo, useState } from 'react';
import { SCROLL_DEFS, describeLoot, describeLootCategory } from '../game/content';
import { willAutoTakeLoot } from '../game/engine';
import { calculateCombatOdds, getThreatTier } from '../game/odds';
import type { GameState } from '../game/types';
import { ConsumableIcon, DieFace, KeyIcon, MonsterIcon, SwordIcon } from './Icons';

interface CombatSheetProps {
  state: GameState;
  onToggleScroll: (scrollId: string) => void;
  onToggleBloodPact: () => void;
  onRoll: () => void;
  onReroll: (source: 'second_wind' | 'charm') => void;
  onAcceptResult: () => void;
  onClose: () => void;
}

export const CombatSheet: React.FC<CombatSheetProps> = ({
  state,
  onToggleScroll,
  onToggleBloodPact,
  onRoll,
  onReroll,
  onAcceptResult,
  onClose,
}) => {
  const combat = state.combat;
  const [rollingAnim, setRollingAnim] = useState(false);
  const [animDice, setAnimDice] = useState<[number, number]>([3, 4]);

  useEffect(() => {
    if (!rollingAnim) return;
    const iv = window.setInterval(() => {
      setAnimDice([Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1]);
    }, 65);
    return () => window.clearInterval(iv);
  }, [rollingAnim]);

  const monster = combat ? state.tiles[combat.monsterKey]?.monster : undefined;

  const combatScrolls = useMemo(
    () => state.scrolls.filter((s) => SCROLL_DEFS[s.kind].usableInCombat),
    [state.scrolls]
  );

  const selectedScrolls = useMemo(
    () => (combat ? state.scrolls.filter((s) => combat.selectedScrollIds.includes(s.id)) : []),
    [combat, state.scrolls]
  );

  const odds = useMemo(() => {
    if (!monster || !combat) return null;
    return calculateCombatOdds({
      monster,
      weapons: state.weapons,
      selectedScrolls,
      skills: state.skills,
      trinkets: state.trinkets,
      bloodPact: combat.bloodPact,
      secondWindUsed: combat.secondWindUsed,
    });
  }, [monster, combat, state.weapons, selectedScrolls, state.skills, state.trinkets]);

  if (!combat || !monster || !odds) return null;

  const threat = getThreatTier(odds.winPct);
  const hasBloodPact = state.skills.includes('blood_pact');
  const hasHazardShield = state.skills.includes('hazard_shielding');
  const hasActiveReroll =
    (state.skills.includes('second_wind') && !combat.secondWindUsed) ||
    selectedScrolls.some((s) => s.kind === 'charm');

  const triggerRoll = () => {
    setRollingAnim(true);
    window.setTimeout(() => {
      setRollingAnim(false);
      onRoll();
    }, 340);
  };

  const triggerReroll = (source: 'second_wind' | 'charm') => {
    setRollingAnim(true);
    window.setTimeout(() => {
      setRollingAnim(false);
      onReroll(source);
    }, 320);
  };

  const canSecondWind =
    state.skills.includes('second_wind') && !combat.secondWindUsed && combat.outcome !== 'win';
  const availableCharm =
    combat.outcome !== 'win' &&
    combat.selectedScrollIds.some((id) => state.scrolls.find((s) => s.id === id)?.kind === 'charm');

  const displayDice: [number, number] = rollingAnim ? animDice : combat.dice ?? [1, 1];
  const typeBadge = monster.isBoss
    ? 'Core Megastructure'
    : monster.isHazard
      ? 'Cosmic Hazard'
      : 'Xnyx Patrol';
  const dropInfo = describeLootCategory(monster.loot, monster.isBoss);

  return (
    <div
      className="sheet-backdrop"
      onClick={() => {
        if (combat.phase === 'preview' || combat.phase === 'resolved') onClose();
      }}
    >
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <div className="sheet-title-group">
            <MonsterIcon kind={monster.kind} size={46} />
            <div>
              <h2 className="sheet-title">{monster.name}</h2>
              <div className="sheet-subtitle">
                {typeBadge} · Strength {monster.strength}
                {monster.damage > 1 ? ` · ${monster.damage} Hull DMG` : ''}
              </div>
              {combat.phase !== 'resolved' && (
                <div className={`drop-type-pill ${dropInfo.kind}`}>
                  {dropInfo.kind === 'module' && <SwordIcon size={13} color="#7dd3fc" />}
                  {dropInfo.kind === 'key' && <KeyIcon size={13} />}
                  {dropInfo.kind === 'consumable' && <ConsumableIcon size={13} />}
                  {dropInfo.kind === 'boss' && <span aria-hidden="true">✦</span>}
                  {dropInfo.kind === 'salvage' && <span aria-hidden="true">◆</span>}
                  <span>{dropInfo.label}</span>
                </div>
              )}
            </div>
          </div>
          {(combat.phase === 'preview' || combat.phase === 'resolved') && (
            <button className="icon-btn" onClick={onClose} aria-label="Close">
              ×
            </button>
          )}
        </div>

        {/* Hazard brute-force hint */}
        {combat.phase === 'preview' && monster.isHazard && (
          <div
            style={{
              fontSize: 12,
              color: hasHazardShield ? '#7dd3fc' : 'var(--text-muted)',
              background: 'rgba(56,189,248,0.08)',
              border: '1px solid rgba(56,189,248,0.22)',
              borderRadius: 10,
              padding: '7px 10px',
              marginBottom: 10,
            }}
          >
            {hasHazardShield
              ? 'Hazard Shielding online: on Loss, push through with 0 Hull damage and recover the drop.'
              : `On Loss: take ${monster.damage} Hull, but still push through and recover the drop.`}
          </div>
        )}

        {/* Compact Color-Coded Threat Row */}
        {combat.phase === 'preview' && (
          <div className="threat-row">
            <span
              className="threat-pill"
              style={{
                color: threat.color,
                borderColor: threat.color,
                background: `${threat.color}1a`,
              }}
            >
              <span
                className="threat-pill-dot"
                style={{ background: threat.color, boxShadow: `0 0 8px ${threat.color}` }}
              />
              {threat.label}
            </span>
            <div className="threat-meta">
              <span className="atk-chip">PWR +{odds.totalBonus}</span>
              {hasActiveReroll && <span className="reroll-chip">+Reroll</span>}
            </div>
          </div>
        )}

        {/* Consumable & Subsystem Toggles */}
        {combat.phase === 'preview' && (combatScrolls.length > 0 || hasBloodPact) && (
          <div className="toggles-list">
            {hasBloodPact && (
              <button
                className={`toggle-chip blood ${combat.bloodPact ? 'active' : ''}`}
                disabled={!combat.bloodPact && state.hp <= 1}
                onClick={onToggleBloodPact}
              >
                <span>Reactor Bleed: −1 Hull → +3 PWR</span>
              </button>
            )}
            {combatScrolls.map((s) => {
              const def = SCROLL_DEFS[s.kind];
              const active = combat.selectedScrollIds.includes(s.id);
              return (
                <button
                  key={s.id}
                  className={`toggle-chip ${active ? 'active' : ''}`}
                  onClick={() => onToggleScroll(s.id)}
                >
                  <span style={{ color: def.color }}>{def.shortLabel}</span>
                  <span>{def.name}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Animated Dice Tray */}
        {(rollingAnim || combat.dice) && (
          <div className="dice-tray">
            <DieFace value={displayDice[0]} rolling={rollingAnim} />
            <DieFace value={displayDice[1]} rolling={rollingAnim} />
            {!rollingAnim && combat.dice && (
              <div className="dice-math">
                <span>
                  {combat.dice[0] + combat.dice[1]} + {combat.appliedBonus}
                  {combat.doublesBonus > 0 ? ` + ${combat.doublesBonus}` : ''}
                  {combat.sixesBonus > 0 ? ` + ${combat.sixesBonus}` : ''} ={' '}
                  <strong style={{ color: 'var(--gold-soft)', fontSize: 18 }}>
                    {combat.rollTotal}
                  </strong>
                </span>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  vs Strength {monster.strength}
                  {combat.doublesBonus > 0 ? ' · Twin-Linked!' : ''}
                  {combat.sixesBonus > 0 ? ' · Targeting Matrix!' : ''}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Outcome / Reroll Prompt */}
        {!rollingAnim && combat.phase === 'await_reroll' && (
          <>
            <div className={`outcome-banner ${combat.outcome === 'tie' ? 'tie' : 'lose'}`}>
              {combat.outcome === 'tie' ? 'Stalemate! ' : 'Defeat! '}
              Reroll both dice?
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {canSecondWind && (
                <button
                  className="btn btn-primary btn-full"
                  onClick={() => triggerReroll('second_wind')}
                >
                  Emergency Reroute — Reroll Both Dice
                </button>
              )}
              {availableCharm && (
                <button className="btn btn-primary btn-full" onClick={() => triggerReroll('charm')}>
                  Use Probability Core — Reroll Both Dice
                </button>
              )}
              <button className="btn btn-secondary btn-full" onClick={onAcceptResult}>
                Keep Result (
                {combat.outcome === 'tie'
                  ? 'No Damage'
                  : monster.isHazard && hasHazardShield
                    ? '0 Hull, Push Through'
                    : monster.isHazard
                      ? `−${monster.damage} Hull, Push Through`
                      : `Take ${monster.damage} Hull`}
                )
              </button>
            </div>
          </>
        )}

        {!rollingAnim &&
          combat.phase === 'resolved' &&
          (() => {
            const grantsLoot =
              (combat.outcome === 'win' || Boolean(combat.pushedThrough)) && !monster.isBoss;
            const lootAction = grantsLoot ? willAutoTakeLoot(state, monster.loot) : null;
            const healTag = combat.healedAmount ? ` (+${combat.healedAmount} Hull)` : '';
            const bannerText =
              combat.outcome === 'win'
                ? monster.isBoss
                  ? 'Horizon Breached!'
                  : lootAction === 'drop'
                    ? `Cleared!${healTag} · Dropped ${describeLoot(monster.loot)}`
                    : `Cleared!${healTag}`
                : combat.pushedThrough
                  ? lootAction === 'drop'
                    ? `${combat.note ?? 'Pushed through!'} · Dropped ${describeLoot(monster.loot)}`
                    : combat.note ?? 'Pushed through!'
                  : combat.outcome === 'blocked'
                    ? 'Blocked! (Deflector Shield)'
                    : combat.outcome === 'tie'
                      ? 'Stalemate'
                      : 'Hull Breach!';
            const buttonText =
              combat.outcome === 'win'
                ? monster.isBoss
                  ? 'See Score'
                  : lootAction === 'upgrade' && monster.loot.type === 'weapon'
                    ? `Equip ${monster.loot.weapon.name} (+${monster.loot.weapon.atk})`
                    : lootAction === 'take'
                      ? `Take ${describeLoot(monster.loot)}`
                      : 'Continue'
                : combat.pushedThrough && lootAction === 'take'
                  ? `Take ${describeLoot(monster.loot)}`
                  : 'Continue';

            return (
              <>
                <div className={`outcome-banner ${combat.outcome ?? 'tie'}`}>{bannerText}</div>
                <button className="btn btn-primary btn-full" onClick={onClose}>
                  {buttonText}
                </button>
              </>
            );
          })()}

        {combat.phase === 'preview' && !rollingAnim && (
          <div className="btn-row">
            <button className="btn btn-secondary" onClick={onClose}>
              Hold Course
            </button>
            <button
              className={`btn ${monster.isBoss ? 'btn-danger' : 'btn-primary'}`}
              onClick={triggerRoll}
            >
              {monster.isBoss ? 'Run the Gauntlet' : 'Roll 2d6'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
