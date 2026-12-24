import React, { useState } from 'react';
import { SCROLL_DEFS, SKILL_DEFS, TRINKET_DEFS } from '../game/content';
import { getWeaponsAtk } from '../game/odds';
import type { GameState } from '../game/types';
import { AdventurerIcon, KeyIcon, ScrollIcon, SwordIcon } from './Icons';

interface LoadoutBarProps {
  state: GameState;
  onUseMend: () => void;
  onToggleBanish: () => void;
}

export const LoadoutBar: React.FC<LoadoutBarProps> = ({ state, onUseMend, onToggleBanish }) => {
  const [tip, setTip] = useState<string | null>(null);
  const atk = getWeaponsAtk(state.weapons);

  const showTip = (text: string) => {
    setTip((prev) => (prev === text ? null : text));
  };

  return (
    <footer className="loadout-bar">
      {tip && (
        <div className="tooltip-banner" onClick={() => setTip(null)}>
          <span>{tip}</span>
          <span style={{ opacity: 0.7, fontWeight: 800 }}>×</span>
        </div>
      )}

      <div className="loadout-main">
        <button
          className="hero-chip"
          onClick={() =>
            showTip(
              state.skills.length > 0
                ? `Adventurer · ${state.skills.length} skill(s) learned`
                : 'Adventurer · Find Books of Knowledge to learn skills'
            )
          }
        >
          <div
            className="hero-chip-avatar"
            style={{ background: 'linear-gradient(145deg, #e5b869, #b47d2a)' }}
          >
            <AdventurerIcon size={17} />
          </div>
          <div style={{ textAlign: 'left' }}>
            <div className="hero-chip-atk">+{atk}</div>
            <div className="hero-chip-sub">ATK</div>
          </div>
        </button>

        <div className="slots-group">
          {[0, 1].map((idx) => {
            const w = state.weapons[idx];
            return (
              <button
                key={`w_${idx}`}
                className={`slot-box ${w ? 'filled' : ''}`}
                onClick={() => showTip(w ? `${w.name}: +${w.atk} Attack` : 'Empty weapon slot')}
                aria-label={w ? `${w.name} plus ${w.atk}` : 'Empty weapon slot'}
              >
                {w ? (
                  <>
                    <SwordIcon size={15} />
                    <span>+{w.atk}</span>
                  </>
                ) : (
                  <SwordIcon size={15} color="rgba(255,255,255,0.22)" />
                )}
              </button>
            );
          })}

          <div className="slot-divider" />

          {Array.from({ length: state.scrollSlots }).map((_, idx) => {
            const s = state.scrolls[idx];
            if (!s) {
              return (
                <div key={`s_${idx}`} className="slot-box" aria-label="Empty scroll slot">
                  <span style={{ opacity: 0.25, fontSize: 13 }}>•</span>
                </div>
              );
            }
            const def = SCROLL_DEFS[s.kind];
            const isUtility = def.usableOutOfCombat;
            const isActiveBanish = s.kind === 'banish' && state.banishMode;

            return (
              <button
                key={s.id}
                className={`slot-box ${isUtility ? 'scroll-ready' : 'filled'} ${isActiveBanish ? 'scroll-active' : ''}`}
                onClick={() => {
                  if (s.kind === 'mend') {
                    onUseMend();
                  } else if (s.kind === 'banish') {
                    onToggleBanish();
                  } else {
                    showTip(`${def.name}: ${def.desc}`);
                  }
                }}
                aria-label={`${def.name} scroll`}
              >
                <ScrollIcon kind={s.kind} size={15} />
                <span>{def.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="key-badge" aria-label={`${state.keys} keys`}>
          <KeyIcon size={14} />
          <span>{state.keys}</span>
        </div>
      </div>

      {(state.skills.length > 0 || state.trinkets.length > 0) && (
        <div className="trinkets-strip">
          {state.skills.map((sId) => {
            const def = SKILL_DEFS[sId];
            return (
              <button
                key={sId}
                className="trinket-pill skill-pill"
                onClick={() => showTip(`${def.name} (Skill): ${def.desc}`)}
              >
                <span style={{ color: def.color, fontSize: 10, lineHeight: 1 }}>◆</span>
                <span>{def.name}</span>
              </button>
            );
          })}
          {state.trinkets.map((tId) => {
            const def = TRINKET_DEFS[tId];
            const spentBuckler = tId === 'iron_buckler' && !state.bucklerReady;
            return (
              <button
                key={tId}
                className={`trinket-pill ${spentBuckler ? 'dim' : ''}`}
                onClick={() =>
                  showTip(
                    spentBuckler
                      ? `${def.name} (Spent — drink a Fountain to recharge)`
                      : `${def.name}: ${def.desc}`
                  )
                }
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: def.color,
                    display: 'inline-block',
                  }}
                />
                <span>{def.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </footer>
  );
};
