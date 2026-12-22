import React, { useState } from 'react';
import { HERO_LIST } from '../game/content';
import type { HeroId, PersistedStats } from '../game/types';
import { HeroIcon } from './Icons';

interface HeroSelectProps {
  stats: PersistedStats;
  onStart: (heroId: HeroId, seed?: number) => void;
}

export const HeroSelect: React.FC<HeroSelectProps> = ({ stats, onStart }) => {
  const [selected, setSelected] = useState<HeroId>('knight');
  const [showSeed, setShowSeed] = useState(false);
  const [seedText, setSeedText] = useState('');

  const handleStart = () => {
    const parsed = parseInt(seedText.trim(), 10);
    onStart(selected, Number.isFinite(parsed) && parsed > 0 ? parsed : undefined);
  };

  return (
    <div className="title-screen">
      <div className="title-header">
        <span className="title-badge">Single-Floor Tabletop Roguelike</span>
        <h1 className="title-h1">Pocket Delve</h1>
        <p className="title-sub">
          Scout rooms, push your luck on one-use fountains, slay the Vault Wyrm.
        </p>
        {(stats.bestScore > 0 || stats.wins > 0) && (
          <div className="best-strip">
            <span>Best: ◆ {stats.bestScore}</span>
            <span>•</span>
            <span>
              Wins: {stats.wins}/{stats.runs}
            </span>
          </div>
        )}
      </div>

      <div className="hero-grid" role="radiogroup" aria-label="Choose hero">
        {HERO_LIST.map((hero) => {
          const isSelected = selected === hero.id;
          const wins = stats.heroWins[hero.id] ?? 0;
          return (
            <button
              key={hero.id}
              className={`hero-card ${isSelected ? 'selected' : ''}`}
              onClick={() => setSelected(hero.id)}
              role="radio"
              aria-checked={isSelected}
            >
              <div className="hero-card-icon" style={{ background: hero.color }}>
                <HeroIcon heroId={hero.id} size={26} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="hero-card-name">
                  <span>{hero.name}</span>
                  {wins > 0 && (
                    <span style={{ fontSize: 12, color: '#facc15' }} title={`${wins} win(s)`}>
                      ★ {wins}
                    </span>
                  )}
                </div>
                <div className="hero-card-role">
                  {hero.title} · {hero.powerName}
                </div>
                <div className="hero-card-power">{hero.powerDesc}</div>
              </div>
            </button>
          );
        })}
      </div>

      <button className="btn btn-primary btn-full" onClick={handleStart}>
        Start Delve
      </button>

      <div className="seed-toggle">
        <button
          style={{ fontSize: 12, color: 'var(--text-muted)', textDecoration: 'underline' }}
          onClick={() => setShowSeed((v) => !v)}
        >
          {showSeed ? 'Hide custom seed' : 'Use custom seed'}
        </button>
        {showSeed && (
          <input
            className="seed-input"
            type="number"
            inputMode="numeric"
            placeholder="Optional seed (e.g. 420123)"
            value={seedText}
            onChange={(e) => setSeedText(e.target.value)}
          />
        )}
      </div>
    </div>
  );
};
