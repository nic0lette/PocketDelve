import React, { useEffect, useMemo, useState } from 'react';
import { SCROLL_DEFS, describeLoot } from '../game/content';
import { willAutoTakeLoot } from '../game/engine';
import { calculateCombatOdds, getThreatTier } from '../game/odds';
import type { GameState } from '../game/types';
import { DieFace, MonsterIcon } from './Icons';

interface CombatSheetProps {
  state: GameState;
  onToggleScroll: (scrollId: string) => void;
  onToggleBloodPact: () => void;
  onRoll: () => void;
  onReroll: (source: 'second_wind' | 'charm' | 'relentless') => void;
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
    () =>
      combat ? state.scrolls.filter((s) => combat.selectedScrollIds.includes(s.id)) : [],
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
      relentlessUsed: combat.relentlessUsed,
    });
  }, [monster, combat, state.weapons, selectedScrolls, state.skills, state.trinkets]);

  if (!combat || !monster || !odds) return null;

  const threat = getThreatTier(odds.winPct);
  const hasBloodPact = state.skills.includes('blood_pact');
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

  const triggerReroll = (source: 'second_wind' | 'charm' | 'relentless') => {
    setRollingAnim(true);
    window.setTimeout(() => {
      setRollingAnim(false);
      onReroll(source);
    }, 320);
  };

  const canSecondWind =
    state.skills.includes('second_wind') && !combat.secondWindUsed && combat.outcome !== 'win';
  const canRelentless =
    state.skills.includes('stalemate_strike') && !combat.relentlessUsed && combat.outcome === 'tie';
  const availableCharm =
    combat.outcome !== 'win' &&
    combat.selectedScrollIds.some((id) => state.scrolls.find((s) => s.id === id)?.kind === 'charm');

  const displayDice: [number, number] = rollingAnim
    ? animDice
    : combat.dice ?? [1, 1];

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
              <h2 className="sheet-title">
                {monster.name} {monster.isBoss ? '👑' : ''}
              </h2>
              <div className="sheet-subtitle">
                Strength {monster.strength}
                {monster.damage > 1 ? ` · ${monster.damage} DMG` : ''}
              </div>
            </div>
          </div>
          {(combat.phase === 'preview' || combat.phase === 'resolved') && (
            <button className="icon-btn" onClick={onClose} aria-label="Close">
              ×
            </button>
          )}
        </div>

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
              <span className="atk-chip">ATK +{odds.totalBonus}</span>
              {hasActiveReroll && <span className="reroll-chip">+Reroll</span>}
            </div>
          </div>
        )}

        {/* Scroll & Skill Toggles */}
        {combat.phase === 'preview' && (combatScrolls.length > 0 || hasBloodPact) && (
          <div className="toggles-list">
            {hasBloodPact && (
              <button
                className={`toggle-chip blood ${combat.bloodPact ? 'active' : ''}`}
                disabled={!combat.bloodPact && state.hp <= 1}
                onClick={onToggleBloodPact}
              >
                <span>Blood Pact: −1 HP → +3 ATK</span>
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
                  {combat.doublesBonus > 0 ? ' · Doubles!' : ''}
                  {combat.sixesBonus > 0 ? ' · Keen Eye!' : ''}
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
              {canRelentless && (
                <button className="btn btn-primary btn-full" onClick={() => triggerReroll('relentless')}>
                  Relentless — Reroll Stalemate
                </button>
              )}
              {canSecondWind && (
                <button className="btn btn-primary btn-full" onClick={() => triggerReroll('second_wind')}>
                  Second Wind — Reroll Both Dice
                </button>
              )}
              {availableCharm && (
                <button className="btn btn-primary btn-full" onClick={() => triggerReroll('charm')}>
                  Use Lucky Charm — Reroll Both Dice
                </button>
              )}
              <button className="btn btn-secondary btn-full" onClick={onAcceptResult}>
                Keep Result ({combat.outcome === 'tie' ? 'No Damage' : `Take ${monster.damage} HP`})
              </button>
            </div>
          </>
        )}

        {!rollingAnim && combat.phase === 'resolved' && (() => {
          const lootAction =
            combat.outcome === 'win' && !monster.isBoss
              ? willAutoTakeLoot(state, monster.loot)
              : null;
          const healTag = combat.healedAmount ? ` (+${combat.healedAmount} HP)` : '';
          const bannerText =
            combat.outcome === 'win'
              ? monster.isBoss
                ? 'Victory!'
                : lootAction === 'drop'
                  ? `Victory!${healTag} · Dropped ${describeLoot(monster.loot)}`
                  : `Victory!${healTag}`
              : combat.outcome === 'blocked'
                ? 'Blocked! (Iron Buckler)'
                : combat.outcome === 'tie'
                  ? 'Stalemate'
                  : 'Defeat';
          const buttonText =
            combat.outcome === 'win'
              ? monster.isBoss
                ? 'See Score'
                : lootAction === 'upgrade' && monster.loot.type === 'weapon'
                  ? `Equip ${monster.loot.weapon.name} (+${monster.loot.weapon.atk})`
                  : lootAction === 'take'
                    ? `Take ${describeLoot(monster.loot)}`
                    : 'Continue'
              : 'Continue';

          return (
            <>
              <div className={`outcome-banner ${combat.outcome ?? 'tie'}`}>
                {bannerText}
              </div>
              <button className="btn btn-primary btn-full" onClick={onClose}>
                {buttonText}
              </button>
            </>
          );
        })()}

        {combat.phase === 'preview' && !rollingAnim && (
          <div className="btn-row">
            <button className="btn btn-secondary" onClick={onClose}>
              Step Back
            </button>
            <button
              className={`btn ${monster.isBoss ? 'btn-danger' : 'btn-primary'}`}
              onClick={triggerRoll}
            >
              Roll 2d6
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
