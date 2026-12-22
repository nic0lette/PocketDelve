import React, { useEffect, useRef, useState } from 'react';
import type { GameState } from '../game/types';
import { HeartIcon } from './Icons';

interface TopBarProps {
  state: GameState;
  onOpenRules: () => void;
  onRestart: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ state, onOpenRules, onRestart }) => {
  const tiles = Object.values(state.tiles);
  const visitedCount = tiles.filter((t) => t.visited).length;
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
      const lost: number[] = [];
      for (let i = state.hp; i < prevHp; i++) lost.push(i);
      setHealedIndices([]);
      setLostIndices(lost);
      const timer = window.setTimeout(() => setLostIndices([]), 550);
      return () => window.clearTimeout(timer);
    }

    const healed: number[] = [];
    for (let i = prevHp; i < state.hp; i++) healed.push(i);
    setLostIndices([]);
    setHealedIndices(healed);
    const timer = window.setTimeout(
      () => setHealedIndices([]),
      650 + healed.length * 90
    );
    return () => window.clearTimeout(timer);
  }, [state.hp, state.seed]);

  const firstHealed = healedIndices.length > 0 ? healedIndices[0] : 0;

  return (
    <header className="top-bar">
      <div className="hearts-row" aria-label={`HP ${state.hp} of ${state.maxHp}`}>
        {Array.from({ length: state.maxHp }).map((_, i) => {
          const isLost = lostIndices.includes(i);
          const isHealed = healedIndices.includes(i);
          return (
            <span
              key={i}
              className={`heart-slot ${isHealed ? 'heart-healing' : ''}`}
              style={
                isHealed
                  ? { animationDelay: `${(i - firstHealed) * 90}ms` }
                  : undefined
              }
            >
              <HeartIcon filled={i < state.hp} size={18} />
              {isLost && (
                <span className="heart-ghost-lost" aria-hidden="true">
                  <HeartIcon filled={true} size={18} />
                </span>
              )}
            </span>
          );
        })}
      </div>

      <div className="top-metrics">
        <span className="metric-pill gold" title="Treasure">
          ◆ {state.treasure}
        </span>
        <span className="metric-pill" title="Rooms visited">
          {visitedCount}/{tiles.length}
        </span>
        {bossSpotted && (
          <span className="metric-pill boss" title="Vault Wyrm spotted">
            Wyrm
          </span>
        )}
      </div>

      <div className="top-actions">
        <button className="icon-btn" onClick={onOpenRules} aria-label="Quick rules">
          ?
        </button>
        <button className="icon-btn" onClick={onRestart} aria-label="New run / menu">
          ↻
        </button>
      </div>
    </header>
  );
};
