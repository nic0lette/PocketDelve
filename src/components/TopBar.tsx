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
      const indices: number[] = [];
      for (let i = state.hp; i < prevHp; i++) indices.push(i);
      setLostIndices(indices);
      const t = window.setTimeout(() => setLostIndices([]), 520);
      return () => window.clearTimeout(t);
    }
    const indices: number[] = [];
    for (let i = prevHp; i < state.hp; i++) indices.push(i);
    setHealedIndices(indices);
    const t = window.setTimeout(() => setHealedIndices([]), 450);
    return () => window.clearTimeout(t);
  }, [state.hp, state.seed]);

  return (
    <header className="top-bar">
      <div className="top-bar-left">
        <div className="hearts-row" aria-label={`Hull ${state.hp} of ${state.maxHp}`}>
          {Array.from({ length: state.maxHp }).map((_, i) => {
            const cls = lostIndices.includes(i)
              ? 'heart-pop heart-lost'
              : healedIndices.includes(i)
                ? 'heart-pop heart-healed'
                : 'heart-pop';
            return (
              <span key={i} className={cls}>
                <HeartIcon filled={i < state.hp} size={17} />
              </span>
            );
          })}
        </div>
        <div className="stat-pill" aria-label={`Salvage ${state.treasure}`}>
          ◆ {state.treasure}
        </div>
        <div className="stat-pill muted" aria-label={`${visitedCount} of ${tiles.length} stars`}>
          {visitedCount}/{tiles.length}
        </div>
        {bossSpotted && (
          <div className="stat-pill" style={{ color: '#fda4af' }}>
            Harvester
          </div>
        )}
      </div>

      <div className="top-bar-right">
        <button className="icon-btn" onClick={onOpenRules} aria-label="Settings and Rules">
          ?
        </button>
        <button className="icon-btn" onClick={onRestart} aria-label="New Run">
          ↺
        </button>
      </div>
    </header>
  );
};
