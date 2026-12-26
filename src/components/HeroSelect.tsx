import React, { useState } from 'react';
import type { DiceMode, PersistedStats } from '../game/types';
import { AdventurerIcon, BookIcon, EntranceIcon, FountainIcon } from './Icons';

export interface SavedRunSummary {
  seed: number;
  macroName: string;
  diceMode: DiceMode;
  visitedCount: number;
  totalCount: number;
  hp: number;
  maxHp: number;
}

interface HeroSelectProps {
  stats: PersistedStats;
  savedRun?: SavedRunSummary | null;
  initialSeed?: number | null;
  selectedMode: DiceMode;
  onSelectMode: (mode: DiceMode) => void;
  onResume?: () => void;
  onStart: (seed?: number, diceMode?: DiceMode) => void;
  onOpenShipShowcase?: () => void;
}

export const HeroSelect: React.FC<HeroSelectProps> = ({
  stats,
  savedRun,
  initialSeed,
  selectedMode,
  onSelectMode,
  onResume,
  onStart,
  onOpenShipShowcase,
}) => {
  const [showSeed, setShowSeed] = useState(Boolean(initialSeed));
  const [seedText, setSeedText] = useState(initialSeed ? String(initialSeed) : '');

  const parsedSeed = parseInt(seedText.trim(), 10);
  const hasCustomSeed = Number.isFinite(parsedSeed) && parsedSeed > 0;

  const handleStart = () => {
    onStart(hasCustomSeed ? parsedSeed : undefined, selectedMode);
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

      {/* Experimental Dice Mode Picker */}
      <div className="mode-picker" role="radiogroup" aria-label="Dice system mode">
        <button
          type="button"
          role="radio"
          aria-checked={selectedMode === 'classic'}
          className={`mode-option ${selectedMode === 'classic' ? 'active' : ''}`}
          onClick={() => onSelectMode('classic')}
        >
          <div className="mode-option-head">
            <span className="mode-option-title">Classic 2d6</span>
          </div>
          <div className="mode-option-desc">+1 / +2 / +3 Power modules</div>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={selectedMode === 'dice_bays'}
          className={`mode-option ${selectedMode === 'dice_bays' ? 'active beta' : ''}`}
          onClick={() => onSelectMode('dice_bays')}
        >
          <div className="mode-option-head">
            <span className="mode-option-title">Dice Bays</span>
            <span className="mode-beta-tag">BETA</span>
          </div>
          <div className="mode-option-desc">Steady d4+2/d6+2/d6+3 vs Volatile d8/d10/d12</div>
        </button>
      </div>

      {savedRun && onResume ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {hasCustomSeed && (
            <button className="btn btn-primary btn-full" onClick={handleStart}>
              Launch Seed #{parsedSeed} ({selectedMode === 'dice_bays' ? 'Dice Bays' : 'Classic'})
            </button>
          )}
          <button
            className={`btn ${hasCustomSeed ? 'btn-secondary' : 'btn-primary'} btn-full`}
            onClick={onResume}
          >
            Resume Run ({savedRun.visitedCount}/{savedRun.totalCount} · {savedRun.hp}/{savedRun.maxHp} Hull)
          </button>
          <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
            {savedRun.diceMode === 'dice_bays' ? 'Dice Bays (Beta)' : 'Classic 2d6'} · {savedRun.macroName} · Seed {savedRun.seed}
          </div>
          {!hasCustomSeed && (
            <button className="btn btn-secondary btn-full" onClick={handleStart}>
              New Run ({selectedMode === 'dice_bays' ? 'Dice Bays' : 'Classic 2d6'})
            </button>
          )}
        </div>
      ) : (
        <button className="btn btn-primary btn-full" onClick={handleStart}>
          {hasCustomSeed
            ? `Launch Seed #${parsedSeed} (${selectedMode === 'dice_bays' ? 'Dice Bays' : 'Classic'})`
            : selectedMode === 'dice_bays'
              ? 'Launch · Dice Bays (Beta)'
              : 'Launch'}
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
