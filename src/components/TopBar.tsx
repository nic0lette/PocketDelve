import React, { useEffect, useRef, useState } from 'react';
import { getLiveEfficiencyBonus } from '../game/engine';
import type { GameState } from '../game/types';
import { HeartIcon, SoundIcon } from './Icons';

interface TopBarProps {
  state: GameState;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onFocusBoss: () => void;
  onOpenRules: () => void;
  onRestart: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  state,
  soundEnabled,
  onToggleSound,
  onFocusBoss,
  onOpenRules,
  onRestart,
}) => {
  const eff = getLiveEfficiencyBonus(state);
  const bossSpotted = Boolean(state.tiles[state.bossKey]?.revealed);

  const prevHpRef = useRef<number>(state.hp);
  const prevSeedRef = useRef<number>(state.seed);
  const [lostIndices, setLostIndices] = useState<number[]>([]);
  const [healedIndices, setHealedIndices] = useState<number[]>([]);

  useEffect(() => {
    if (state.seed !== prevSeedRef.current) {
      prevSeedRef.current = state.seed;
      prevHpRef.current = state.hp;
      setLostIndices([]);
      setHealedIndices([]);
      return;
    }

    const prevHp = prevHpRef.current;
    if (state.hp === prevHp) return;
    prevHpRef.current = state.hp;

    if (state.hp < prevHp) {
      const indices: number[] = [];
      for (let i = state.hp; i < prevHp; i++) indices.push(i);
      setLostIndices(indices);
      const t = window.setTimeout(() => setLostIndices([]), 540);
      return () => window.clearTimeout(t);
    }
    const indices: number[] = [];
    for (let i = prevHp; i < state.hp; i++) indices.push(i);
    setHealedIndices(indices);
    const t = window.setTimeout(() => setHealedIndices([]), 540);
    return () => window.clearTimeout(t);
  }, [state.hp, state.seed]);

  return (
    <header className="top-bar">
      <div className="top-bar-left">
        <div className="hearts-row" aria-label={`Hull ${state.hp} of ${state.maxHp}`}>
          {Array.from({ length: state.maxHp }).map((_, i) => {
            const isLost = lostIndices.includes(i);
            const isHealed = healedIndices.includes(i);
            return (
              <span
                key={i}
                className={`heart-slot ${isHealed ? 'heart-healed' : ''}`}
              >
                <HeartIcon filled={i < state.hp} size={17} />
                {isLost && (
                  <span className="heart-ghost-lost" aria-hidden="true">
                    <HeartIcon filled={true} size={17} />
                  </span>
                )}
              </span>
            );
          })}
        </div>
        <div className="stat-pill salvage-pill" aria-label={`Salvage ${state.treasure}`}>
          ◆ {state.treasure}
        </div>
        <div
          className="stat-pill efficiency-pill"
          title={`${eff.visited}/${eff.total} stars visited · +55 efficiency bonus per unvisited star on escape`}
          aria-label={`Efficiency bonus +${eff.bonus} (${eff.visited} of ${eff.total} stars visited)`}
        >
          ✦ +{eff.bonus}
        </div>
        {bossSpotted && (
          <button
            className="stat-pill boss-pill"
            onClick={onFocusBoss}
            title="Center map on Schwarzschild Harvester"
            aria-label="Center map on Schwarzschild Harvester"
          >
            ✦ Harvester{state.bossStage > 0 ? ` ${state.bossStage + 1}/3` : ''}
          </button>
        )}
      </div>

      <div className="top-bar-right">
        <button
          className="icon-btn"
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
          title={soundEnabled ? 'Mute sound' : 'Unmute sound'}
        >
          <SoundIcon muted={!soundEnabled} size={16} />
        </button>
        <button className="icon-btn" onClick={onOpenRules} aria-label="Settings and Rules">
          ?
        </button>
        <button className="icon-btn" onClick={onRestart} aria-label="Menu">
          ↺
        </button>
      </div>
    </header>
  );
};
