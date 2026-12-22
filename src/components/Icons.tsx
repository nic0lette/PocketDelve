import React from 'react';
import type { HeroId, MonsterKind, ScrollKind } from '../game/types';

export const HeartIcon: React.FC<{ filled: boolean; size?: number }> = ({ filled, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
      fill={filled ? '#f87171' : 'rgba(255,255,255,0.12)'}
      stroke={filled ? '#fecaca' : 'rgba(255,255,255,0.2)'}
      strokeWidth="1.2"
    />
  </svg>
);

export const KeyIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="8" cy="12" r="4.5" stroke="#fde047" strokeWidth="2.4" fill="rgba(253,224,71,0.2)" />
    <path d="M12.5 12H21M18 12v3.5M20.5 12v2.5" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

export const SwordIcon: React.FC<{ size?: number; color?: string }> = ({ size = 16, color = '#f3d69c' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M19 4l-9.5 9.5M19 4l1 5-6 6-4-4 6-6 3-1z" stroke={color} strokeWidth="2" strokeLinejoin="round" />
    <path d="M6.5 11.5l6 6M5 19l4-4" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const FountainIcon: React.FC<{ active: boolean; size?: number }> = ({ active, size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <ellipse cx="20" cy="28" rx="13" ry="6" fill={active ? '#0e7490' : '#3a3542'} stroke={active ? '#7dd3fc' : '#6c6475'} strokeWidth="2" />
    <path d="M12 27c0-4 16-4 16 0" fill={active ? '#38bdf8' : '#2d2834'} />
    <path d="M20 27V14" stroke={active ? '#e0f2fe' : '#6c6475'} strokeWidth="2.6" strokeLinecap="round" />
    {active && (
      <>
        <path d="M20 14c-4-4-8 1-7 6" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" />
        <path d="M20 14c4-4 8 1 7 6" stroke="#7dd3fc" strokeWidth="2" strokeLinecap="round" />
        <circle cx="20" cy="10" r="2.2" fill="#e0f2fe" />
      </>
    )}
  </svg>
);

export const PortalIcon: React.FC<{ activated: boolean; size?: number }> = ({ activated, size = 36 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <ellipse cx="20" cy="20" rx="13" ry="15" stroke={activated ? '#c084fc' : '#645c72'} strokeWidth="2.5" fill={activated ? 'rgba(168,85,247,0.22)' : 'rgba(255,255,255,0.03)'} />
    <ellipse cx="20" cy="20" rx="8" ry="10" stroke={activated ? '#e9d5ff' : '#534b61'} strokeWidth="1.8" strokeDasharray={activated ? 'none' : '4 3'} />
    {activated && <circle cx="20" cy="20" r="4" fill="#f3e8ff" />}
  </svg>
);

export const ChestIcon: React.FC<{ opened: boolean; size?: number }> = ({ opened, size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <rect x="7" y="16" width="26" height="16" rx="3" fill={opened ? '#4b3d2b' : '#854d0e'} stroke={opened ? '#786851' : '#facc15'} strokeWidth="2" />
    {!opened ? (
      <>
        <path d="M7 18c0-6 4-8 13-8s13 2 13 8H7z" fill="#a16207" stroke="#facc15" strokeWidth="2" />
        <rect x="17" y="17" width="6" height="8" rx="1.5" fill="#fde047" />
        <circle cx="20" cy="21" r="1.4" fill="#422006" />
      </>
    ) : (
      <path d="M7 16L10 9h20l3 7H7z" fill="#3b2f21" stroke="#786851" strokeWidth="1.8" />
    )}
  </svg>
);

export const EntranceIcon: React.FC<{ size?: number }> = ({ size = 30 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <path d="M8 29V15a10 10 0 0120 0v14" stroke="#e5b869" strokeWidth="2.4" fill="rgba(229,184,105,0.12)" />
    <path d="M13 29v-4h10v4M15 25v-4h6v4" stroke="#f3d69c" strokeWidth="1.8" />
  </svg>
);

export const HeroIcon: React.FC<{ heroId: HeroId; size?: number }> = ({ heroId, size = 22 }) => {
  switch (heroId) {
    case 'knight':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3L5 6v6c0 4.8 3 8.1 7 9.5 4-1.4 7-4.7 7-9.5V6l-7-3z" fill="#eff6ff" stroke="#1e3a8a" strokeWidth="1.6" />
          <path d="M12 6v12M8 10h8" stroke="#2563eb" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'rogue':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3c-4 0-7 3.5-7 8 0 3 2 5 3 8h8c1-3 3-5 3-8 0-4.5-3-8-7-8z" fill="#064e3b" stroke="#ecfdf5" strokeWidth="1.6" />
          <circle cx="9.5" cy="11.5" r="1.4" fill="#6ee7b7" />
          <circle cx="14.5" cy="11.5" r="1.4" fill="#6ee7b7" />
        </svg>
      );
    case 'bloodmage':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3c0 0-6.5 7.4-6.5 12a6.5 6.5 0 0013 0C18.5 10.4 12 3 12 3z" fill="#fee2e2" stroke="#991b1b" strokeWidth="1.7" />
          <path d="M9.5 15.5a2.8 2.8 0 003 2.5" stroke="#dc2626" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'arcanist':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3l2.3 6.2L21 11.5l-6.7 2.3L12 20l-2.3-6.2L3 11.5l6.7-2.3L12 3z" fill="#f3e8ff" stroke="#581c87" strokeWidth="1.5" />
        </svg>
      );
  }
};

export const ScrollIcon: React.FC<{ kind: ScrollKind; size?: number }> = ({ kind, size = 18 }) => {
  const color =
    kind === 'firebolt'
      ? '#fb923c'
      : kind === 'frost'
        ? '#38bdf8'
        : kind === 'charm'
          ? '#facc15'
          : kind === 'mend'
            ? '#4ade80'
            : '#c084fc';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="6" y="4" width="12" height="16" rx="2" fill="rgba(255,255,255,0.08)" stroke={color} strokeWidth="2" />
      <path d="M9 9h6M9 13h6M9 16.5h4" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
};

export const MonsterIcon: React.FC<{ kind: MonsterKind; size?: number }> = ({ kind, size = 36 }) => {
  switch (kind) {
    case 'rat':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="5" fill="#78716c" stroke="#d6d3d1" strokeWidth="1.5" />
          <circle cx="26" cy="14" r="5" fill="#78716c" stroke="#d6d3d1" strokeWidth="1.5" />
          <ellipse cx="20" cy="23" rx="10" ry="8" fill="#57534e" stroke="#e7e5e4" strokeWidth="1.6" />
          <circle cx="16.5" cy="21" r="1.8" fill="#f87171" />
          <circle cx="23.5" cy="21" r="1.8" fill="#f87171" />
          <circle cx="20" cy="26" r="2" fill="#fda4af" />
        </svg>
      );
    case 'spider':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <path d="M12 18L6 13M11 22L5 22M12 26L7 31M28 18l6-5M29 22h6M28 26l5 5" stroke="#a8a29e" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="20" cy="22" rx="8" ry="7" fill="#292524" stroke="#c084fc" strokeWidth="1.8" />
          <circle cx="17" cy="21" r="1.8" fill="#e879f9" />
          <circle cx="23" cy="21" r="1.8" fill="#e879f9" />
        </svg>
      );
    case 'skeleton':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <path d="M12 19a8 8 0 1116 0v6h-3v4h-10v-4h-3v-6z" fill="#e7e5e4" stroke="#78716c" strokeWidth="1.6" />
          <circle cx="16.5" cy="19" r="2.6" fill="#1c1917" />
          <circle cx="23.5" cy="19" r="2.6" fill="#1c1917" />
          <path d="M18 27v2M22 27v2" stroke="#1c1917" strokeWidth="1.8" />
        </svg>
      );
    case 'jailer':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <path d="M10 31V17a10 10 0 0120 0v14H10z" fill="#334155" stroke="#fde047" strokeWidth="1.8" />
          <path d="M15 16h10M15 20h10M18 12v12M22 12v12" stroke="#94a3b8" strokeWidth="1.6" />
          <circle cx="17" cy="18" r="1.5" fill="#fde047" />
          <circle cx="23" cy="18" r="1.5" fill="#fde047" />
        </svg>
      );
    case 'orc':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <circle cx="20" cy="20" r="10.5" fill="#15803d" stroke="#86efac" strokeWidth="1.8" />
          <path d="M14 17l4 2M26 17l-4 2" stroke="#14532d" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M15 25l2-3 2 3M21 25l2-3 2 3" fill="#fef3c7" />
          <circle cx="16.5" cy="19.5" r="1.5" fill="#fef08a" />
          <circle cx="23.5" cy="19.5" r="1.5" fill="#fef08a" />
        </svg>
      );
    case 'mummy':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <ellipse cx="20" cy="20" rx="9.5" ry="11" fill="#d6c7a1" stroke="#a89060" strokeWidth="1.6" />
          <path d="M11 16h18M11 22h18M13 27h14" stroke="#78633b" strokeWidth="2" />
          <circle cx="16.5" cy="19" r="2" fill="#38bdf8" />
          <circle cx="23.5" cy="19" r="2" fill="#38bdf8" />
        </svg>
      );
    case 'golem':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <path d="M12 10h16l5 9-4 12H11L7 19l5-9z" fill="#52525b" stroke="#d4d4d8" strokeWidth="1.8" />
          <rect x="13" y="16" width="5" height="3.5" rx="1" fill="#fbbf24" />
          <rect x="22" y="16" width="5" height="3.5" rx="1" fill="#fbbf24" />
          <path d="M15 25h10" stroke="#27272a" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'shadow_knight':
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <path d="M12 10l-3-4 6 2 5-3 5 3 6-2-3 4v14l-8 7-8-7V10z" fill="#1e1b4b" stroke="#a78bfa" strokeWidth="1.8" />
          <path d="M13 18h14" stroke="#09090b" strokeWidth="4" />
          <circle cx="16.5" cy="18" r="1.8" fill="#f43f5e" />
          <circle cx="23.5" cy="18" r="1.8" fill="#f43f5e" />
        </svg>
      );
    case 'boss':
      return (
        <svg width={size} height={size} viewBox="0 0 44 44" fill="none" aria-hidden="true">
          <path d="M10 14L5 6l10 5M34 14l5-8-10 5" stroke="#fca5a5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10 15l12-6 12 6 3 13-15 10L7 28l3-13z" fill="#991b1b" stroke="#fca5a5" strokeWidth="2" />
          <path d="M13 20l6 2M31 20l-6 2" stroke="#fde047" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M16 29l3-3 3 3 3-3 3 3" stroke="#fef3c7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
};

const PIP_COORDS: Record<number, Array<[number, number]>> = {
  1: [[2, 2]],
  2: [[1, 1], [3, 3]],
  3: [[1, 1], [2, 2], [3, 3]],
  4: [[1, 1], [1, 3], [3, 1], [3, 3]],
  5: [[1, 1], [1, 3], [2, 2], [3, 1], [3, 3]],
  6: [[1, 1], [1, 3], [2, 1], [2, 3], [3, 1], [3, 3]],
};

export const DieFace: React.FC<{ value: number; rolling?: boolean }> = ({ value, rolling }) => {
  const pips = PIP_COORDS[Math.max(1, Math.min(6, value))] ?? PIP_COORDS[1];
  return (
    <div className={`die-face ${rolling ? 'rolling' : ''}`} aria-label={`Die showing ${value}`}>
      {pips.map(([row, col], idx) => (
        <span
          key={idx}
          className="die-pip"
          style={{ gridRow: row, gridColumn: col }}
        />
      ))}
    </div>
  );
};
