import React, { useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../game/audio';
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

type AnimStage = 'idle' | 'rolling_both' | 'lock_first';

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
  const [animStage, setAnimStage] = useState<AnimStage>('idle');
  const [animDice, setAnimDice] = useState<[number, number]>([3, 4]);
  const [landedFlags, setLandedFlags] = useState<[boolean, boolean]>([false, false]);
  const timersRef = useRef<number[]>([]);
  const tickCountRef = useRef(0);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  // Reset animation cleanly when combat opens/closes
  useEffect(() => {
    if (!combat) {
      clearTimers();
      setAnimStage('idle');
      setLandedFlags([false, false]);
    }
  }, [combat === null]);

  // Flicker rolling dice + subtle tick audio while rolling
  useEffect(() => {
    if (animStage === 'idle') return;
    tickCountRef.current = 0;
    const iv = window.setInterval(() => {
      setAnimDice([Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1]);
      tickCountRef.current += 1;
      if (tickCountRef.current % 2 === 1) {
        sfx.diceTick();
      }
    }, 62);
    return () => window.clearInterval(iv);
  }, [animStage]);

  const monster = combat ? state.tiles[combat.monsterKey]?.monster : undefined;

  // When first die locks onto the real roll result, schedule second die lock + outcome SFX
  const isBoss = Boolean(monster?.isBoss);
  const dice0 = combat?.dice?.[0] ?? null;
  const dice1 = combat?.dice?.[1] ?? null;
  const combatPhase = combat?.phase ?? null;
  const combatOutcome = combat?.outcome ?? null;
  const combatPushed = Boolean(combat?.pushedThrough);
  const combatDamage = combat?.damageTaken ?? 0;

  useEffect(() => {
    if (animStage !== 'lock_first' || dice0 === null || dice1 === null) return;
    sfx.diceLock(0, dice0 === 6);
    setLandedFlags([true, false]);

    const secondDelay = isBoss ? 330 : 230;
    const t2 = window.setTimeout(() => {
      setAnimStage('idle');
      setLandedFlags([false, true]);
      sfx.diceLock(1, dice1 === 6 || dice0 === dice1);

      if (combatPhase === 'resolved') {
        if (combatOutcome === 'win') {
          sfx.win(isBoss);
        } else if (combatPushed) {
          if (state.phase === 'defeat') sfx.defeat();
          else sfx.pushThrough(combatDamage);
        } else if (combatOutcome === 'blocked') {
          sfx.shieldBlock();
        } else if (combatOutcome === 'tie') {
          sfx.tie();
        } else if (combatOutcome === 'lose') {
          if (state.phase === 'defeat') sfx.defeat();
          else sfx.breach(combatDamage);
        }
      } else if (combatPhase === 'await_reroll') {
        sfx.tie();
      }

      const tClear = window.setTimeout(() => setLandedFlags([false, false]), 280);
      timersRef.current.push(tClear);
    }, secondDelay);
    timersRef.current.push(t2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animStage, dice0, dice1]);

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

  const isAnimating = animStage !== 'idle';
  const die0Rolling = animStage === 'rolling_both';
  const die1Rolling = animStage === 'rolling_both' || animStage === 'lock_first';

  const threat = getThreatTier(odds.winPct);
  const hasBloodPact = state.skills.includes('blood_pact');
  const hasHazardShield = state.skills.includes('hazard_shielding');
  const hasActiveReroll =
    (state.skills.includes('second_wind') && !combat.secondWindUsed) ||
    selectedScrolls.some((s) => s.kind === 'charm');

  const triggerRoll = () => {
    clearTimers();
    if (combat.bloodPact) sfx.bleed();
    setLandedFlags([false, false]);
    setAnimStage('rolling_both');
    const firstDelay = monster.isBoss ? 290 : 210;
    const t1 = window.setTimeout(() => {
      onRoll();
      setAnimStage('lock_first');
    }, firstDelay);
    timersRef.current.push(t1);
  };

  const triggerReroll = (source: 'second_wind' | 'charm') => {
    clearTimers();
    setLandedFlags([false, false]);
    setAnimStage('rolling_both');
    const firstDelay = monster.isBoss ? 260 : 195;
    const t1 = window.setTimeout(() => {
      onReroll(source);
      setAnimStage('lock_first');
    }, firstDelay);
    timersRef.current.push(t1);
  };

  const canSecondWind =
    state.skills.includes('second_wind') && !combat.secondWindUsed && combat.outcome !== 'win';
  const availableCharm =
    combat.outcome !== 'win' &&
    combat.selectedScrollIds.some((id) => state.scrolls.find((s) => s.id === id)?.kind === 'charm');

  const displayDie0 = die0Rolling ? animDice[0] : combat.dice?.[0] ?? 1;
  const displayDie1 = die1Rolling ? animDice[1] : combat.dice?.[1] ?? 1;

  const thrusterSet = new Set((combat.thrusterRerolls ?? []).map((r) => r.index));
  const getDieHighlight = (idx: 0 | 1): 'six' | 'double' | 'thruster' | null => {
    if (idx === 0 ? die0Rolling : die1Rolling) return null;
    if (!combat.dice) return null;
    if (combat.sixesBonus > 0 && combat.dice[idx] === 6) return 'six';
    if (combat.doublesBonus > 0) return 'double';
    if (thrusterSet.has(idx)) return 'thruster';
    return null;
  };

  const typeBadge = monster.isBoss
    ? 'Core Megastructure'
    : monster.isHazard
      ? 'Cosmic Hazard'
      : 'Xnyx Patrol';
  const dropInfo = describeLootCategory(monster.loot, monster.isBoss);

  const targetText = odds.guaranteedWin
    ? 'Guaranteed!'
    : odds.guaranteedLoss
      ? 'Impossible'
      : odds.minRollNeeded !== null
        ? `Need ${odds.minRollNeeded}+ on 2d6`
        : null;

  const keepResultDetail = (() => {
    if (combat.outcome === 'tie') {
      return monster.isHazard ? '0 Hull, Slipstream Through' : 'No Damage';
    }
    if (monster.isHazard && hasHazardShield) return '0 Hull, Push Through';
    if (monster.isHazard && state.bucklerReady) return '0 Hull · Deflector Shield, Push Through';
    if (monster.isHazard) return `−${monster.damage} Hull, Push Through`;
    if (state.bucklerReady) return '0 Hull · Deflector Shield';
    return `Take ${monster.damage} Hull`;
  })();

  return (
    <div
      className="sheet-backdrop"
      onClick={() => {
        if (!isAnimating && (combat.phase === 'preview' || combat.phase === 'resolved')) onClose();
      }}
    >
      <div
        className={`sheet ${monster.isBoss ? 'boss-sheet' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={monster.name}
        onClick={(e) => e.stopPropagation()}
      >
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
          {!isAnimating && (combat.phase === 'preview' || combat.phase === 'resolved') && (
            <button className="icon-btn" onClick={onClose} aria-label="Close">
              ×
            </button>
          )}
        </div>

        {/* Harvester thematic lore callout */}
        {combat.phase === 'preview' && monster.isBoss && (
          <div className="boss-lore-banner">
            &ldquo;We cannot destroy it — survive the run past it into the Core Black Hole.&rdquo;
          </div>
        )}

        {/* Hazard brute-force & tie slipstream hint */}
        {combat.phase === 'preview' && monster.isHazard && (
          <div className={`hazard-hint ${hasHazardShield ? 'shielded' : ''}`}>
            {hasHazardShield
              ? 'Hazard Shielding online: Tie or Loss pushes through with 0 Hull damage and recovers the drop.'
              : `On Tie: 0 Hull, slipstream through. On Loss: take ${monster.damage} Hull, still push through and recover the drop.`}
          </div>
        )}

        {/* Compact Color-Coded Threat Row + Target Dice Threshold */}
        {combat.phase === 'preview' && (
          <>
            <div className="threat-row">
              <div className="threat-left">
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
                {targetText && <span className="target-chip">{targetText}</span>}
              </div>
              <div className="threat-meta">
                <span className="atk-chip">PWR +{odds.totalBonus}</span>
                {hasActiveReroll && <span className="reroll-chip">+Reroll</span>}
              </div>
            </div>

            {state.showExactOdds && (
              <div className="odds-card compact">
                <div className="odds-bar">
                  <div className="odds-seg-win" style={{ width: `${odds.winPct}%` }} />
                  <div className="odds-seg-tie" style={{ width: `${odds.tiePct}%` }} />
                  <div className="odds-seg-lose" style={{ width: `${odds.losePct}%` }} />
                </div>
                <div className="odds-labels">
                  <span style={{ color: '#34d399' }}>Win {odds.winPct}%</span>
                  <span style={{ color: '#fbbf24' }}>Tie {odds.tiePct}%</span>
                  <span style={{ color: '#f87171' }}>Loss {odds.losePct}%</span>
                </div>
              </div>
            )}
          </>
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

        {/* Animated Dice Tray (Staggered Die 1 -> Die 2 lock-in) */}
        {(isAnimating || combat.dice) && (
          <div className="dice-tray">
            <DieFace
              value={displayDie0}
              rolling={die0Rolling}
              landed={landedFlags[0]}
              highlight={getDieHighlight(0)}
            />
            <DieFace
              value={displayDie1}
              rolling={die1Rolling}
              landed={landedFlags[1]}
              highlight={getDieHighlight(1)}
            />
            {!isAnimating && combat.dice && (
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
                </span>
              </div>
            )}
          </div>
        )}

        {/* Visible Subsystem Proc Callouts */}
        {!isAnimating &&
          combat.dice &&
          ((combat.thrusterRerolls && combat.thrusterRerolls.length > 0) ||
            combat.doublesBonus > 0 ||
            combat.sixesBonus > 0 ||
            combat.edgeCalibrationTriggered) && (
            <div className="proc-badges-row">
              {combat.thrusterRerolls?.map((r, i) => (
                <span key={`thr_${i}`} className="proc-badge thruster">
                  Thrusters: {r.from} → {r.to}!
                </span>
              ))}
              {combat.doublesBonus > 0 && (
                <span className="proc-badge double">Twin-Linked +2!</span>
              )}
              {combat.sixesBonus > 0 && (
                <span className="proc-badge six">Targeting Matrix +{combat.sixesBonus}!</span>
              )}
              {combat.edgeCalibrationTriggered && (
                <span className="proc-badge edge">Edge Calibration · Tie → Win!</span>
              )}
            </div>
          )}

        {/* Outcome / Reroll Prompt */}
        {!isAnimating && combat.phase === 'await_reroll' && (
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
                  Emergency Reroute — Reroll (Free · 1×/fight)
                </button>
              )}
              {availableCharm && (
                <button
                  className={`btn ${canSecondWind ? 'btn-secondary btn-charm' : 'btn-primary'} btn-full`}
                  onClick={() => triggerReroll('charm')}
                >
                  Use Probability Core — Reroll (Consumed)
                </button>
              )}
              <button className="btn btn-secondary btn-full" onClick={onAcceptResult}>
                Keep Result ({keepResultDetail})
              </button>
            </div>
          </>
        )}

        {!isAnimating &&
          combat.phase === 'resolved' &&
          (() => {
            const isFatal = state.phase === 'defeat';
            const grantsLoot =
              (combat.outcome === 'win' || Boolean(combat.pushedThrough)) && !monster.isBoss;
            const lootAction = grantsLoot ? willAutoTakeLoot(state, monster.loot) : null;
            const healTag = combat.healedAmount ? ` (+${combat.healedAmount} Hull)` : '';
            const bannerTone =
              combat.outcome === 'win'
                ? 'win'
                : combat.hazardTiePush
                  ? 'win'
                  : combat.outcome ?? 'tie';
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
                    ? 'Blocked! (Deflector Shield · 0 Hull)'
                    : combat.outcome === 'tie'
                      ? 'Stalemate (0 Hull)'
                      : `Hull Breach! (−${combat.damageTaken} Hull)`;
            const buttonText = isFatal
              ? 'Signal Lost — View Debrief'
              : combat.outcome === 'win'
                ? monster.isBoss
                  ? 'Plunge Into Event Horizon'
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
                <div className={`outcome-banner ${bannerTone}`}>{bannerText}</div>
                <button
                  className={`btn ${isFatal ? 'btn-danger' : 'btn-primary'} btn-full`}
                  onClick={onClose}
                >
                  {buttonText}
                </button>
              </>
            );
          })()}

        {combat.phase === 'preview' && !isAnimating && (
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
