import React, { useEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../game/audio';
import {
  HARVESTER_STAGES,
  SCROLL_DEFS,
  describeLoot,
  describeLootCategory,
  formatWeaponShort,
  getEffectiveMonsterStrength,
  getHarvesterStageStrength,
  getMonsterTrait,
  getShipDiceSpecs,
  isTargetingMatrixHighFace,
} from '../game/content';
import { countSeveredTethers, willAutoTakeLoot } from '../game/engine';
import { calculateCombatOdds, getThreatTier, isEcmBlockedMonster } from '../game/odds';
import type { GameState } from '../game/types';
import { ConsumableIcon, DieFace, KeyIcon, MonsterIcon, SwordIcon } from './Icons';

interface CombatSheetProps {
  state: GameState;
  onToggleScroll: (scrollId: string) => void;
  onToggleBloodPact: () => void;
  onRoll: () => void;
  onReroll: (source: 'second_wind' | 'charm', dieIndex?: 0 | 1) => void;
  onAcceptResult: () => void;
  onAdvanceGauntlet: () => void;
  onRetryGauntlet: () => void;
  onClose: () => void;
}

type AnimStage =
  | 'idle'
  | 'rolling_both'
  | 'lock_first'
  | 'rolling_single_0'
  | 'rolling_single_1'
  | 'lock_single';

export const CombatSheet: React.FC<CombatSheetProps> = ({
  state,
  onToggleScroll,
  onToggleBloodPact,
  onRoll,
  onReroll,
  onAcceptResult,
  onAdvanceGauntlet,
  onRetryGauntlet,
  onClose,
}) => {
  const combat = state.combat;
  const [animStage, setAnimStage] = useState<AnimStage>('idle');
  const [animDice, setAnimDice] = useState<[number, number]>([3, 4]);
  const [landedFlags, setLandedFlags] = useState<[boolean, boolean]>([false, false]);
  const timersRef = useRef<number[]>([]);
  const tickCountRef = useRef(0);
  const singleIdxRef = useRef<0 | 1>(0);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  // Reset animation cleanly when combat opens/closes or transitions stages
  useEffect(() => {
    if (!combat || combat.phase === 'preview') {
      clearTimers();
      setAnimStage('idle');
      setLandedFlags([false, false]);
    }
  }, [combat === null, combat?.phase, state.bossStage]);

  const isDiceBays = state.diceMode === 'dice_bays';
  const [dieSpec0, dieSpec1] = useMemo(
    () => getShipDiceSpecs(state.weapons, state.diceMode),
    [state.weapons, state.diceMode]
  );

  // Flicker rolling dice + subtle tick audio while rolling
  useEffect(() => {
    if (animStage === 'idle' || animStage === 'lock_single') return;
    tickCountRef.current = 0;
    const iv = window.setInterval(() => {
      setAnimDice([
        Math.floor(Math.random() * dieSpec0.sides) + 1,
        Math.floor(Math.random() * dieSpec1.sides) + 1,
      ]);
      tickCountRef.current += 1;
      if (tickCountRef.current % 2 === 1) {
        sfx.diceTick();
      }
    }, 62);
    return () => window.clearInterval(iv);
  }, [animStage, dieSpec0.sides, dieSpec1.sides]);

  const mTile = combat ? state.tiles[combat.monsterKey] : undefined;
  const monster = mTile?.monster;

  const isBoss = Boolean(monster?.isBoss);
  const dice0 = combat?.dice?.[0] ?? null;
  const dice1 = combat?.dice?.[1] ?? null;
  const combatPhase = combat?.phase ?? null;
  const combatOutcome = combat?.outcome ?? null;
  const combatPushed = Boolean(combat?.pushedThrough);
  const combatDamage = combat?.damageTaken ?? 0;
  const rerollCount = combat?.rerollCount ?? 0;
  const heavyHullHit = Boolean(combat?.heavyHullHit);

  const playOutcomeSfx = () => {
    if (combatPhase === 'resolved') {
      if (combatOutcome === 'win') {
        sfx.win(isBoss && state.bossStage === 2);
      } else if (combatPushed) {
        if (state.phase === 'defeat') sfx.defeat();
        else sfx.pushThrough(combatDamage);
      } else if (combatOutcome === 'blocked') {
        sfx.shieldBlock();
      } else if (combatOutcome === 'tie') {
        if (heavyHullHit && combatDamage > 0) {
          if (state.phase === 'defeat') sfx.defeat();
          else sfx.breach(combatDamage);
        } else {
          sfx.tie();
        }
      } else if (combatOutcome === 'lose') {
        if (state.phase === 'defeat') sfx.defeat();
        else sfx.breach(combatDamage);
      }
    } else if (combatPhase === 'await_reroll') {
      sfx.tie();
    }
  };

  // Lock-in sequence for 2-die roll
  useEffect(() => {
    if (animStage !== 'lock_first' || dice0 === null || dice1 === null) return;
    sfx.diceLock(0, isTargetingMatrixHighFace(dice0, dieSpec0.sides));
    setLandedFlags([true, false]);

    const secondDelay = isBoss ? 310 : 220;
    const t2 = window.setTimeout(() => {
      setAnimStage('idle');
      setLandedFlags([false, true]);
      sfx.diceLock(1, isTargetingMatrixHighFace(dice1, dieSpec1.sides) || dice0 === dice1);
      playOutcomeSfx();

      const tClear = window.setTimeout(() => setLandedFlags([false, false]), 280);
      timersRef.current.push(tClear);
    }, secondDelay);
    timersRef.current.push(t2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animStage, dice0, dice1, rerollCount]);

  // Lock-in sequence for 1-die Precision Reroute
  useEffect(() => {
    if (animStage !== 'lock_single' || dice0 === null || dice1 === null) return;
    const idx = singleIdxRef.current;
    const landedVal = idx === 0 ? dice0 : dice1;
    const landedSides = idx === 0 ? dieSpec0.sides : dieSpec1.sides;
    setAnimStage('idle');
    setLandedFlags(idx === 0 ? [true, false] : [false, true]);
    sfx.diceLock(idx, isTargetingMatrixHighFace(landedVal, landedSides) || dice0 === dice1);
    playOutcomeSfx();

    const tClear = window.setTimeout(() => setLandedFlags([false, false]), 280);
    timersRef.current.push(tClear);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animStage, dice0, dice1, rerollCount]);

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
      secondWindUsed: combat.secondWindUsed || Boolean(mTile?.precisionRerollUsed),
      diceMode: state.diceMode,
    });
  }, [
    monster,
    combat,
    mTile?.precisionRerollUsed,
    state.weapons,
    selectedScrolls,
    state.skills,
    state.trinkets,
    state.diceMode,
  ]);

  const tetherCounts = useMemo(() => countSeveredTethers(state.tiles), [state.tiles]);

  if (!combat || !monster || !odds) return null;

  const isAnimating = animStage !== 'idle';
  const die0Rolling = animStage === 'rolling_both' || animStage === 'rolling_single_0';
  const die1Rolling =
    animStage === 'rolling_both' || animStage === 'lock_first' || animStage === 'rolling_single_1';

  const effectiveStrength = getEffectiveMonsterStrength(monster);
  const targetLockCount = monster.targetLock ?? 0;
  const activeBossStage: 0 | 1 | 2 =
    combat.gauntletStageCleared === 0 || combat.gauntletStageCleared === 1
      ? combat.gauntletStageCleared
      : state.bossStage;
  const stageDef = monster.isBoss ? HARVESTER_STAGES[activeBossStage] : null;
  const trait = !monster.isBoss ? getMonsterTrait(monster.kind) : null;
  const ecmBlocked = isEcmBlockedMonster(monster);
  const guardsTether = Boolean(mTile?.tether && !mTile.tether.severed);

  const threat = getThreatTier(odds.winPct);
  const hasBloodPact = state.skills.includes('blood_pact');
  const hasHazardShield = state.skills.includes('hazard_shielding');
  const precisionReady =
    state.skills.includes('second_wind') &&
    !combat.secondWindUsed &&
    !mTile?.precisionRerollUsed;
  const hasActiveReroll =
    precisionReady || selectedScrolls.some((s) => s.kind === 'charm');

  const powerScrollCount = combatScrolls.filter((s) => Boolean(SCROLL_DEFS[s.kind].bonus)).length;

  const triggerRoll = () => {
    clearTimers();
    if (combat.bloodPact) sfx.bleed();
    setLandedFlags([false, false]);
    setAnimStage('rolling_both');
    const firstDelay = monster.isBoss ? 280 : 200;
    const t1 = window.setTimeout(() => {
      onRoll();
      setAnimStage('lock_first');
    }, firstDelay);
    timersRef.current.push(t1);
  };

  const triggerPrecisionReroll = (dieIdx: 0 | 1) => {
    clearTimers();
    singleIdxRef.current = dieIdx;
    setLandedFlags([false, false]);
    setAnimStage(dieIdx === 0 ? 'rolling_single_0' : 'rolling_single_1');
    const t1 = window.setTimeout(() => {
      onReroll('second_wind', dieIdx);
      setAnimStage('lock_single');
    }, 230);
    timersRef.current.push(t1);
  };

  const triggerCharmReroll = () => {
    clearTimers();
    setLandedFlags([false, false]);
    setAnimStage('rolling_both');
    const firstDelay = monster.isBoss ? 260 : 195;
    const t1 = window.setTimeout(() => {
      onReroll('charm');
      setAnimStage('lock_first');
    }, firstDelay);
    timersRef.current.push(t1);
  };

  const canSecondWind = precisionReady && combat.outcome !== 'win';
  const availableCharm =
    combat.outcome !== 'win' &&
    combat.selectedScrollIds.some((id) => state.scrolls.find((s) => s.id === id)?.kind === 'charm');

  const displayDie0 = die0Rolling ? animDice[0] : combat.dice?.[0] ?? 1;
  const displayDie1 = die1Rolling ? animDice[1] : combat.dice?.[1] ?? 1;

  const thrusterSet = new Set((combat.thrusterRerolls ?? []).map((r) => r.index));
  const getDieHighlight = (idx: 0 | 1): 'six' | 'double' | 'thruster' | null => {
    if (idx === 0 ? die0Rolling : die1Rolling) return null;
    if (!combat.dice) return null;
    const sides = idx === 0 ? dieSpec0.sides : dieSpec1.sides;
    if (combat.sixesBonus > 0 && isTargetingMatrixHighFace(combat.dice[idx], sides)) return 'six';
    if (combat.doublesBonus > 0) return 'double';
    if (thrusterSet.has(idx)) return 'thruster';
    return null;
  };

  const typeBadge = stageDef
    ? stageDef.subtitle
    : monster.isHazard
      ? 'Cosmic Hazard'
      : 'Xnyx Patrol';
  const dropInfo = describeLootCategory(monster.loot, monster.isBoss);

  const diceFlatSum = dieSpec0.flat + dieSpec1.flat;
  const diceMinTotal = 2 + diceFlatSum;
  const diceMaxTotal = dieSpec0.sides + dieSpec1.sides + diceFlatSum;
  const externalBonus = isDiceBays ? odds.totalBonus - diceFlatSum : odds.totalBonus;
  const onlyMaxCritWins =
    odds.minRollNeeded === diceMaxTotal &&
    diceMaxTotal + externalBonus <= effectiveStrength &&
    !(state.skills.includes('loaded_die') && diceMaxTotal + externalBonus === effectiveStrength);

  const targetText = odds.guaranteedWin
    ? 'Guaranteed!'
    : onlyMaxCritWins
      ? isDiceBays
        ? `Need ${dieSpec0.sides}+${dieSpec1.sides} (Crit!)`
        : 'Need 6+6 (Crit!)'
      : odds.minRollNeeded !== null
        ? isDiceBays
          ? `Need ${odds.minRollNeeded}+ (${diceMinTotal}–${diceMaxTotal})`
          : `Need ${odds.minRollNeeded}+ on 2d6`
        : null;

  const keepResultDetail = (() => {
    if (combat.outcome === 'tie') {
      if (monster.isHazard) return '0 Hull, Slipstream Through';
      if (monster.kind === 'orc') {
        const lockNote = targetLockCount < 2 ? ' · Target Lock −1' : '';
        return state.bucklerReady
          ? `0 Hull · Deflector Shield${lockNote}`
          : `Take 1 Hull · Heavy Hull${lockNote}`;
      }
      return targetLockCount < 2 ? '0 Hull · Target Lock −1 Str' : '0 Hull';
    }
    if (monster.isHazard && hasHazardShield) return '0 Hull, Push Through';
    if (monster.isHazard && state.bucklerReady) return '0 Hull · Deflector Shield, Push Through';
    if (monster.isHazard) return `−${monster.damage} Hull, Push Through`;
    if (state.bucklerReady) return '0 Hull · Deflector Shield';
    return `Take ${monster.damage} Hull`;
  })();

  const isMidGauntletClear =
    combat.phase === 'resolved' &&
    (combat.gauntletStageCleared === 0 || combat.gauntletStageCleared === 1);
  const isMidGauntletCommitted =
    monster.isBoss &&
    state.phase === 'playing' &&
    (state.bossStage > 0 || isMidGauntletClear);

  return (
    <div
      className="sheet-backdrop"
      onClick={() => {
        if (
          !isAnimating &&
          !isMidGauntletCommitted &&
          (combat.phase === 'preview' || combat.phase === 'resolved')
        ) {
          onClose();
        }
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
              <h2 className="sheet-title">
                {stageDef ? `${monster.name}` : monster.name}
              </h2>
              <div className="sheet-subtitle">
                {typeBadge} · Strength {effectiveStrength}
                {targetLockCount > 0 ? ` (−${targetLockCount} Lock)` : ''}
                {monster.damage > 1 ? ` · ${monster.damage} Hull DMG` : ''}
              </div>
              {combat.phase !== 'resolved' && !monster.isBoss && (
                <div className={`drop-type-pill ${dropInfo.kind}`}>
                  {dropInfo.kind === 'module' && <SwordIcon size={13} color="#7dd3fc" />}
                  {dropInfo.kind === 'key' && <KeyIcon size={13} />}
                  {dropInfo.kind === 'consumable' && <ConsumableIcon size={13} />}
                  {dropInfo.kind === 'salvage' && <span aria-hidden="true">◆</span>}
                  <span>{dropInfo.label}</span>
                </div>
              )}
            </div>
          </div>
          {!isAnimating &&
            !isMidGauntletCommitted &&
            (combat.phase === 'preview' || combat.phase === 'resolved') && (
              <button className="icon-btn" onClick={onClose} aria-label="Close">
                ×
              </button>
            )}
        </div>

        {/* 3-Stage Event Horizon Gauntlet Track */}
        {monster.isBoss && (
          <div className="gauntlet-track" aria-label="Harvester Gauntlet Stages">
            {HARVESTER_STAGES.map((st) => {
              const isDone =
                st.stage < activeBossStage ||
                (combat.gauntletStageCleared !== null &&
                  combat.gauntletStageCleared !== undefined &&
                  st.stage <= combat.gauntletStageCleared) ||
                state.phase === 'victory';
              const isCurrent = !isDone && st.stage === activeBossStage;
              const stageStr =
                st.stage === 2
                  ? getHarvesterStageStrength(2, tetherCounts.severed)
                  : st.baseStrength;
              return (
                <div
                  key={st.stage}
                  className={`gauntlet-step ${isDone ? 'done' : isCurrent ? 'active' : ''}`}
                >
                  <span className="gauntlet-step-num">
                    {isDone ? '✓' : `${st.stage + 1}`}
                  </span>
                  <span className="gauntlet-step-name">{st.shortName}</span>
                  <span className="gauntlet-step-str">
                    {st.isHazard ? '⚡' : ''}
                    {stageStr}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Harvester thematic lore + Core Tether status */}
        {combat.phase === 'preview' && monster.isBoss && (
          <div className="boss-lore-banner">
            {activeBossStage === 0 && (
              <>
                &ldquo;One unbroken run through all 3 stages into the Core Black Hole — retreating
                resets the perimeter.&rdquo;{' '}
                {tetherCounts.severed < tetherCounts.total ? (
                  <span className="tether-inline-note">
                    ({tetherCounts.total - tetherCounts.severed} Core Accretion Tether
                    {tetherCounts.total - tetherCounts.severed > 1 ? 's' : ''} feeding Aperture)
                  </span>
                ) : (
                  <span className="tether-inline-note good">
                    (All Core Tethers severed — Aperture −2 Str!)
                  </span>
                )}
              </>
            )}
            {activeBossStage === 1 &&
              'Accretion Shear is a Cosmic Hazard — tying slipstreams for 0 Hull, or brute-force through (−2 Hull unless shielded).'}
            {activeBossStage === 2 &&
              `Final breach into the Event Horizon!${
                tetherCounts.severed > 0
                  ? ` (${tetherCounts.severed}/${tetherCounts.total} Core Tethers severed: −${tetherCounts.severed} Str)`
                  : ' (Sever Core Tethers to weaken Aperture.)'
              }`}
          </div>
        )}

        {/* Core Accretion Tether callout on guarding Elite */}
        {combat.phase === 'preview' && guardsTether && (
          <div className="tether-banner">
            <strong>Core Accretion Tether:</strong> Clearing this patrol severs a conduit and lowers
            Harvester Aperture Strength by <strong>−1</strong>.
          </div>
        )}

        {/* 1-Line Xnyx Hull Trait callout */}
        {combat.phase === 'preview' && trait && (
          <div
            className="trait-banner"
            style={{ borderColor: `${trait.color}55`, background: `${trait.color}14` }}
          >
            <strong style={{ color: trait.color }}>{trait.name}:</strong> {trait.desc}
          </div>
        )}

        {/* Hazard brute-force & tie slipstream hint */}
        {combat.phase === 'preview' && monster.isHazard && !monster.isBoss && (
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
                <span className="atk-chip">
                  {isDiceBays
                    ? `${dieSpec0.label} + ${dieSpec1.label}${externalBonus > 0 ? ` (+${externalBonus})` : ''}`
                    : `PWR +${odds.totalBonus}`}
                </span>
                {hasActiveReroll && (
                  <span className="reroll-chip">
                    {precisionReady ? '+1-Die RR' : '+Reroll'}
                  </span>
                )}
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
          <>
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
                const isPowerBoost = Boolean(def.bonus);
                const blockedByEcm = ecmBlocked && isPowerBoost;
                const active = !blockedByEcm && combat.selectedScrollIds.includes(s.id);
                return (
                  <button
                    key={s.id}
                    className={`toggle-chip ${active ? 'active' : ''} ${blockedByEcm ? 'ecm-blocked' : ''}`}
                    disabled={blockedByEcm}
                    title={blockedByEcm ? 'Blocked by Destroyer ECM Dampener' : def.desc}
                    onClick={() => onToggleScroll(s.id)}
                  >
                    <span style={{ color: def.color }}>{def.shortLabel}</span>
                    <span>{def.name}</span>
                  </button>
                );
              })}
            </div>
            {!ecmBlocked && powerScrollCount >= 2 && (
              <div className="boost-cap-hint">Max 1 +PWR boost per roll (tap another to swap)</div>
            )}
          </>
        )}

        {/* Animated Dice Tray (Supports Staggered 2-Die Roll, Polyhedral Dice & Interactive 1-Die Precision Tap) */}
        {(isAnimating || combat.dice) && (
          <div className="dice-tray">
            {!isAnimating && combat.phase === 'await_reroll' && canSecondWind ? (
              <>
                <button
                  className="die-pick-btn"
                  onClick={() => triggerPrecisionReroll(0)}
                  aria-label={`Precision Reroute ${dieSpec0.label} (showing ${displayDie0})`}
                  title={`Tap to reroll ${dieSpec0.label}`}
                >
                  <DieFace
                    value={displayDie0}
                    sides={dieSpec0.sides}
                    flat={dieSpec0.flat}
                    accentColor={isDiceBays ? dieSpec0.color : undefined}
                    rolling={false}
                    landed={landedFlags[0]}
                    highlight={getDieHighlight(0)}
                  />
                  <span className="die-pick-badge">
                    ↻ {isDiceBays ? dieSpec0.label : 'Die 1'}
                  </span>
                </button>
                <button
                  className="die-pick-btn"
                  onClick={() => triggerPrecisionReroll(1)}
                  aria-label={`Precision Reroute ${dieSpec1.label} (showing ${displayDie1})`}
                  title={`Tap to reroll ${dieSpec1.label}`}
                >
                  <DieFace
                    value={displayDie1}
                    sides={dieSpec1.sides}
                    flat={dieSpec1.flat}
                    accentColor={isDiceBays ? dieSpec1.color : undefined}
                    rolling={false}
                    landed={landedFlags[1]}
                    highlight={getDieHighlight(1)}
                  />
                  <span className="die-pick-badge">
                    ↻ {isDiceBays ? dieSpec1.label : 'Die 2'}
                  </span>
                </button>
              </>
            ) : (
              <>
                <div className="die-wrap">
                  <DieFace
                    value={displayDie0}
                    sides={dieSpec0.sides}
                    flat={dieSpec0.flat}
                    accentColor={isDiceBays ? dieSpec0.color : undefined}
                    rolling={die0Rolling}
                    landed={landedFlags[0]}
                    highlight={getDieHighlight(0)}
                  />
                  {isDiceBays && (
                    <span className="die-spec-caption" style={{ color: dieSpec0.color }}>
                      {dieSpec0.label}
                    </span>
                  )}
                </div>
                <div className="die-wrap">
                  <DieFace
                    value={displayDie1}
                    sides={dieSpec1.sides}
                    flat={dieSpec1.flat}
                    accentColor={isDiceBays ? dieSpec1.color : undefined}
                    rolling={die1Rolling}
                    landed={landedFlags[1]}
                    highlight={getDieHighlight(1)}
                  />
                  {isDiceBays && (
                    <span className="die-spec-caption" style={{ color: dieSpec1.color }}>
                      {dieSpec1.label}
                    </span>
                  )}
                </div>
              </>
            )}

            {!isAnimating && combat.dice && (
              <div className="dice-math">
                <span>
                  {isDiceBays ? (
                    <>
                      {combat.dice[0] + dieSpec0.flat} + {combat.dice[1] + dieSpec1.flat}
                      {combat.appliedBonus - diceFlatSum > 0
                        ? ` + ${combat.appliedBonus - diceFlatSum}`
                        : ''}
                    </>
                  ) : (
                    <>
                      {combat.dice[0] + combat.dice[1]} + {combat.appliedBonus}
                    </>
                  )}
                  {combat.doublesBonus > 0 ? ` + ${combat.doublesBonus}` : ''}
                  {combat.sixesBonus > 0 ? ` + ${combat.sixesBonus}` : ''} ={' '}
                  <strong style={{ color: 'var(--gold-soft)', fontSize: 18 }}>
                    {combat.rollTotal}
                  </strong>
                </span>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  vs Strength {effectiveStrength}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Visible Subsystem & Trait Proc Callouts */}
        {!isAnimating &&
          combat.dice &&
          ((combat.thrusterRerolls && combat.thrusterRerolls.length > 0) ||
            combat.doublesBonus > 0 ||
            combat.sixesBonus > 0 ||
            combat.edgeCalibrationTriggered ||
            combat.naturalCritTriggered ||
            combat.targetLockApplied ||
            combat.tetherSevered) && (
            <div className="proc-badges-row">
              {combat.naturalCritTriggered && (
                <span className="proc-badge six">
                  {isDiceBays
                    ? `✦ Critical ${dieSpec0.sides}+${dieSpec1.sides} Breach!`
                    : '✦ Critical 6+6 Breach!'}
                </span>
              )}
              {combat.thrusterRerolls?.map((r, i) => (
                <span key={`thr_${i}`} className="proc-badge thruster">
                  Thrusters: {r.from} → {r.to}!
                </span>
              ))}
              {combat.doublesBonus > 0 && (
                <span className="proc-badge double">
                  Twin-Linked +4{combat.outcome === 'win' ? ' & +1 Hull' : ''}!
                </span>
              )}
              {combat.sixesBonus > 0 && (
                <span className="proc-badge six">Targeting Matrix +{combat.sixesBonus}!</span>
              )}
              {combat.edgeCalibrationTriggered && (
                <span className="proc-badge edge">Edge Calibration · Tie → Win!</span>
              )}
              {combat.targetLockApplied && (
                <span className="proc-badge lock">Target Lock · −1 Str!</span>
              )}
              {combat.tetherSevered && (
                <span className="proc-badge double">Accretion Tether Severed!</span>
              )}
            </div>
          )}

        {/* Outcome / Reroll Prompt */}
        {!isAnimating && combat.phase === 'await_reroll' && (
          <>
            <div className={`outcome-banner ${combat.outcome === 'tie' ? 'tie' : 'lose'}`}>
              {combat.outcome === 'tie' ? 'Stalemate! ' : 'Defeat! '}
              {canSecondWind
                ? 'Tap a die above to Precision Reroute (1×/star)'
                : 'Reroll both dice?'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {canSecondWind && combat.dice && (
                <div className="btn-row">
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => triggerPrecisionReroll(0)}
                  >
                    ↻ Reroll {isDiceBays ? dieSpec0.label : 'Die 1'} ({combat.dice[0]})
                  </button>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => triggerPrecisionReroll(1)}
                  >
                    ↻ Reroll {isDiceBays ? dieSpec1.label : 'Die 2'} ({combat.dice[1]})
                  </button>
                </div>
              )}
              {availableCharm && (
                <button
                  className={`btn ${canSecondWind ? 'btn-secondary btn-charm' : 'btn-primary'} btn-full`}
                  onClick={triggerCharmReroll}
                >
                  Use Probability Core — Reroll Both (Consumed)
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
                  : combat.heavyHullHit && combat.damageTaken > 0
                    ? 'lose'
                    : combat.outcome ?? 'tie';

            const bannerText = isMidGauntletClear
              ? `${combat.note ?? `Stage ${activeBossStage + 1}/3 Breached!`}${healTag}`
              : combat.outcome === 'win'
                ? monster.isBoss
                  ? 'Horizon Breached!'
                  : lootAction === 'drop'
                    ? `Cleared!${healTag} · Dropped ${describeLoot(monster.loot, state.diceMode)}`
                    : `Cleared!${healTag}`
                : combat.pushedThrough
                  ? lootAction === 'drop'
                    ? `${combat.note ?? 'Pushed through!'} · Dropped ${describeLoot(monster.loot, state.diceMode)}`
                    : combat.note ?? 'Pushed through!'
                  : combat.outcome === 'blocked'
                    ? combat.note ?? 'Blocked! (Deflector Shield · 0 Hull)'
                    : combat.outcome === 'tie'
                      ? combat.note ?? 'Stalemate (0 Hull)'
                      : `Hull Breach! (−${combat.damageTaken} Hull)`;

            if (isMidGauntletClear && !isFatal) {
              const nextStageIdx = (activeBossStage + 1) as 1 | 2;
              const nextStageDef = HARVESTER_STAGES[nextStageIdx];
              return (
                <>
                  <div className={`outcome-banner ${bannerTone}`}>{bannerText}</div>
                  <div className="btn-row">
                    <button className="btn btn-secondary btn-sm" onClick={onClose}>
                      Retreat (Reset)
                    </button>
                    <button className="btn btn-danger" onClick={onAdvanceGauntlet}>
                      Stage {nextStageIdx + 1}/3: {nextStageDef.shortName} →
                    </button>
                  </div>
                </>
              );
            }

            // Inside Harvester Gauntlet after a non-fatal Stalemate, Block, or Hull Breach:
            // let the player immediately press on (preserving stage & Target Lock) or retreat (reset to Stage 1)
            if (monster.isBoss && !isFatal && state.phase === 'playing') {
              return (
                <>
                  <div className={`outcome-banner ${bannerTone}`}>{bannerText}</div>
                  <div className="btn-row">
                    <button className="btn btn-secondary btn-sm" onClick={onClose}>
                      {state.bossStage > 0 ? 'Retreat (Reset)' : 'Break Off'}
                    </button>
                    <button className="btn btn-danger" onClick={onRetryGauntlet}>
                      Retry Stage {activeBossStage + 1}/3
                    </button>
                  </div>
                </>
              );
            }

            const buttonText = isFatal
              ? 'Signal Lost — View Debrief'
              : combat.outcome === 'win'
                ? monster.isBoss
                  ? 'Plunge Into Event Horizon'
                  : lootAction === 'upgrade' && monster.loot.type === 'weapon'
                    ? `Equip ${monster.loot.weapon.name} (${formatWeaponShort(monster.loot.weapon, state.diceMode)})`
                    : lootAction === 'take'
                      ? `Take ${describeLoot(monster.loot, state.diceMode)}`
                      : 'Continue'
                : combat.pushedThrough && lootAction === 'take'
                  ? `Take ${describeLoot(monster.loot, state.diceMode)}`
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
              {monster.isBoss && state.bossStage > 0 ? 'Retreat (Reset)' : 'Hold Course'}
            </button>
            <button
              className={`btn ${monster.isBoss ? 'btn-danger' : 'btn-primary'}`}
              onClick={triggerRoll}
            >
              {monster.isBoss
                ? `Engage Stage ${activeBossStage + 1}/3`
                : isDiceBays
                  ? `Roll ${dieSpec0.label} + ${dieSpec1.label}`
                  : 'Roll 2d6'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
