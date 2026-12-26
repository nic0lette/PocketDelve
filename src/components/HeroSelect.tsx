import React, { useState } from 'react';
import type { PersistedStats } from '../game/types';
import { AdventurerIcon, BookIcon, EntranceIcon, FountainIcon } from './Icons';

export interface SavedRunSummary {
  seed: number;
  macroName: string;
  visitedCount: number;
  totalCount: number;
  hp: number;
  maxHp: number;
}

interface HeroSelectProps {
  stats: PersistedStats;
  savedRun?: SavedRunSummary | null;
  initialSeed?: number | null;
  onResume?: () => void;
  onStart: (seed?: number) => void;
  onOpenShipShowcase?: () => void;
}

export const HeroSelect: React.FC<HeroSelectProps> = ({
  stats,
  savedRun,
  initialSeed,
  onResume,
  onStart,
  onOpenShipShowcase,
}) => {
  const [showSeed, setShowSeed] = useState(Boolean(initialSeed));
  const [seedText, setSeedText] = useState(initialSeed ? String(initialSeed) : '');

  const parsedSeed = parseInt(seedText.trim(), 10);
  const hasCustomSeed = Number.isFinite(parsedSeed) && parsedSeed > 0;

  const handleStart = () => {
    onStart(hasCustomSeed ? parsedSeed : undefined);
  };

  return (
    <div className="title-screen" style={{ justifyContent: 'center' }}>
      <div className="title-header">
        <span className="title-badge">Single-Sector Jumpgate Roguelike</span>
        <div
          style={{
            width: 68,
            height: 68,
            borderRadius: '50%',
            background: 'radial-gradient(circle at 38% 32%, #1e1b4b, #090d24 72%, #050810)',
            border: '2px solid rgba(196, 181, 253, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '6px auto 12px',
            boxShadow: '0 8px 28px rgba(139, 92, 246, 0.32), 0 0 18px rgba(56, 189, 248, 0.22)',
          }}
        >
          <AdventurerIcon size={48} />
        </div>
        <h1 className="title-h1">Event Horizon</h1>
        <p className="title-sub">
          Warp failed. Hyperdrive dead. Reach the Core Black Hole.
        </p>
        {(stats.bestScore > 0 || stats.wins > 0) && (
          <div className="best-strip">
            <span>Best: ◆ {stats.bestScore}</span>
            <span>•</span>
            <span>
              Escapes: {stats.wins}/{stats.runs}
            </span>
            {stats.fewestRoomsWin !== null && (
              <>
                <span>•</span>
                <span>Leanest: {stats.fewestRoomsWin} stars</span>
              </>
            )}
          </div>
        )}
      </div>

      <div className="rules-list" style={{ marginBottom: 18 }}>
        <div className="rules-item" style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
          <EntranceIcon size={26} />
          <span>
            <strong>3 bands, 46 jumpgate stars</strong> — push from Outer Rim through Mid Rim to the Galactic Core.
          </span>
        </div>
        <div className="rules-item" style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
          <BookIcon unread={true} category="combat" size={26} />
          <span>
            <strong>2 First Ones&apos; Monoliths</strong> — revive 1 Combat subsystem (Outer) and 1 Support subsystem (Mid).
          </span>
        </div>
        <div className="rules-item" style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
          <FountainIcon active={true} size={26} />
          <span>
            <strong>Sympathizer Outposts</strong> — one-use repair bays; slip past the Xnyx Schwarzschild Harvester to jump home.
          </span>
        </div>
      </div>

      {savedRun && onResume ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {hasCustomSeed && (
            <button className="btn btn-primary btn-full" onClick={handleStart}>
              Launch Seed #{parsedSeed}
            </button>
          )}
          <button
            className={`btn ${hasCustomSeed ? 'btn-secondary' : 'btn-primary'} btn-full`}
            onClick={onResume}
          >
            Resume Run ({savedRun.visitedCount}/{savedRun.totalCount} · {savedRun.hp}/{savedRun.maxHp} Hull)
          </button>
          <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
            {savedRun.macroName} · Seed {savedRun.seed}
          </div>
          {!hasCustomSeed && (
            <button className="btn btn-secondary btn-full" onClick={handleStart}>
              New Run
            </button>
          )}
        </div>
      ) : (
        <button className="btn btn-primary btn-full" onClick={handleStart}>
          {hasCustomSeed ? `Launch Seed #${parsedSeed}` : 'Launch'}
        </button>
      )}

      <div className="seed-toggle">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <button
            className="title-link"
            onClick={() => setShowSeed((v) => !v)}
          >
            {showSeed ? 'Hide custom seed' : 'Use custom seed'}
          </button>
          {onOpenShipShowcase && (
            <>
              <span style={{ fontSize: 12, color: 'rgba(148,163,184,0.45)' }}>•</span>
              <button
                className="title-link accent"
                onClick={onOpenShipShowcase}
              >
                Ship prototypes
              </button>
            </>
          )}
        </div>
        {showSeed && (
          <input
            className="seed-input"
            type="number"
            inputMode="numeric"
            placeholder="Optional seed (e.g. 11140)"
            value={seedText}
            onChange={(e) => setSeedText(e.target.value)}
          />
        )}
      </div>
    </div>
  );
};
