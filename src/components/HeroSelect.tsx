import React, { useState } from 'react';
import type { PersistedStats } from '../game/types';
import { AdventurerIcon, BookIcon, EntranceIcon, FountainIcon } from './Icons';

interface HeroSelectProps {
  stats: PersistedStats;
  onStart: (seed?: number) => void;
}

export const HeroSelect: React.FC<HeroSelectProps> = ({ stats, onStart }) => {
  const [showSeed, setShowSeed] = useState(false);
  const [seedText, setSeedText] = useState('');

  const handleStart = () => {
    const parsed = parseInt(seedText.trim(), 10);
    onStart(Number.isFinite(parsed) && parsed > 0 ? parsed : undefined);
  };

  return (
    <div className="title-screen" style={{ justifyContent: 'center' }}>
      <div className="title-header">
        <span className="title-badge">Single-Floor Tabletop Roguelike</span>
        <div
          style={{
            width: 58,
            height: 58,
            borderRadius: '50%',
            background: 'linear-gradient(145deg, #e5b869, #b47d2a)',
            border: '2.5px solid #fff7e6',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '6px auto 12px',
            boxShadow: '0 8px 26px rgba(229, 184, 105, 0.35)',
          }}
        >
          <AdventurerIcon size={30} />
        </div>
        <h1 className="title-h1">Pocket Delve</h1>
        <p className="title-sub">
          Start blank. Shape your run with what you find.
        </p>
        {(stats.bestScore > 0 || stats.wins > 0) && (
          <div className="best-strip">
            <span>Best: ◆ {stats.bestScore}</span>
            <span>•</span>
            <span>
              Wins: {stats.wins}/{stats.runs}
            </span>
            {stats.fewestRoomsWin !== null && (
              <>
                <span>•</span>
                <span>Leanest: {stats.fewestRoomsWin} rooms</span>
              </>
            )}
          </div>
        )}
      </div>

      <div className="rules-list" style={{ marginBottom: 18 }}>
        <div className="rules-item" style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
          <EntranceIcon size={26} />
          <span>
            <strong>3 regions, 46 rooms</strong> — push from the green valley through gray mountains into the lava cave.
          </span>
        </div>
        <div className="rules-item" style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
          <BookIcon unread={true} size={26} />
          <span>
            <strong>2 Books of Knowledge</strong> — each offers 1 of 3 skills that define your build mid-run.
          </span>
        </div>
        <div className="rules-item" style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
          <FountainIcon active={true} size={26} />
          <span>
            <strong>One-use fountains</strong> — push your luck before spending them, then slay the Vault Wyrm.
          </span>
        </div>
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
