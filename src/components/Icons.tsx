import React from 'react';
import type { MonsterKind, ScrollKind } from '../game/types';

export const HeartIcon: React.FC<{ filled: boolean; size?: number }> = ({
  filled,
  size = 18,
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M12 2.5L20 6.2v6.1c0 4.6-3.3 8.1-8 9.2-4.7-1.1-8-4.6-8-9.2V6.2L12 2.5z"
      fill={filled ? '#38bdf8' : 'rgba(148,163,184,0.12)'}
      stroke={filled ? '#bae6fd' : 'rgba(148,163,184,0.34)'}
      strokeWidth="1.8"
    />
    {filled && <path d="M12 6.5l4 1.9v3.6c0 2.5-1.7 4.4-4 5.1" fill="none" stroke="#e0f2fe" strokeWidth="1.3" opacity="0.6" />}
  </svg>
);

export const SwordIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 16,
  color = '#7dd3fc',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M12 2l2.6 5.4 6 .8-4.4 4.2 1 6-5.2-2.8-5.2 2.8 1-6L3.4 8.2l6-.8L12 2z"
      fill={color}
      opacity="0.92"
    />
    <circle cx="12" cy="11.5" r="2.2" fill="#050810" />
  </svg>
);

export const KeyIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <polygon
      points="7,5 12,8 12,14 7,17 2,14 2,8"
      fill="none"
      stroke="#fbbf24"
      strokeWidth="2.2"
    />
    <circle cx="7" cy="11" r="1.8" fill="#fef08a" />
    <path d="M12 11h9M17 11v4M20 11v3" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const ScrollIcon: React.FC<{ kind: ScrollKind; size?: number }> = ({
  kind,
  size = 16,
}) => {
  const color =
    kind === 'firebolt'
      ? '#fb923c'
      : kind === 'frost'
        ? '#38bdf8'
        : kind === 'graviton'
          ? '#f472b6'
          : kind === 'charm'
            ? '#facc15'
            : kind === 'banish'
              ? '#c084fc'
              : '#4ade80';
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="4" y="5" width="16" height="14" rx="4" fill={`${color}22`} stroke={color} strokeWidth="2" />
      {kind === 'firebolt' && <path d="M13 6.5l-4 6h3.2L11 17.5l5-6.5h-3.2L13 6.5z" fill={color} />}
      {kind === 'frost' && <path d="M12 6.5v11M6.5 12h11M8.2 8.2l7.6 7.6M15.8 8.2l-7.6 7.6" stroke={color} strokeWidth="1.8" strokeLinecap="round" />}
      {kind === 'graviton' && (
        <>
          <circle cx="12" cy="12" r="4.2" fill="none" stroke={color} strokeWidth="1.6" strokeDasharray="3 2" />
          <path d="M12 7.2l1.1 3.7 3.7 1.1-3.7 1.1-1.1 3.7-1.1-3.7-3.7-1.1 3.7-1.1z" fill={color} />
        </>
      )}
      {kind === 'charm' && <path d="M8.5 12a3.5 3.5 0 116.2 2.2M14.7 14.2V11m0 3.2h-3" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />}
      {kind === 'mend' && <path d="M12 8v8M8 12h8" stroke={color} strokeWidth="2.5" strokeLinecap="round" />}
      {kind === 'banish' && (
        <path d="M7.5 12h9M10 8.5l-2.5 3.5 2.5 3.5M14 8.5l2.5 3.5-2.5 3.5" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
};

export const ConsumableIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 13,
  color = '#d8b4fe',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <rect x="4" y="5" width="16" height="14" rx="4" fill={`${color}22`} stroke={color} strokeWidth="2" />
    <polygon points="12,8.5 15.5,12 12,15.5 8.5,12" fill={color} opacity="0.9" />
  </svg>
);

export const AdventurerIcon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <polygon points="16,4 25,25 16,20.5 7,25" fill="#67e8f9" stroke="#e0f2fe" strokeWidth="1.4" />
    <circle cx="16" cy="14" r="2.2" fill="#050810" />
  </svg>
);

export const BookIcon: React.FC<{ unread: boolean; category?: 'combat' | 'support'; size?: number }> = ({
  unread,
  category = 'combat',
  size = 32,
}) => {
  const accent = !unread ? '#64748b' : category === 'support' ? '#2dd4bf' : '#38bdf8';
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r="15" fill={unread ? `${accent}1f` : 'rgba(100,116,139,0.12)'} stroke={accent} strokeWidth="1.6" />
      <polygon points="18,6 23,11 24,28 12,28 13,11" fill="#0f172a" stroke={accent} strokeWidth="1.4" />
      <line x1="18" y1="10" x2="18" y2="25" stroke={accent} strokeWidth="2.1" opacity={unread ? 1 : 0.4} />
    </svg>
  );
};

export const FountainIcon: React.FC<{ active: boolean; size?: number }> = ({
  active,
  size = 34,
}) => (
  <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
    <circle
      cx="18"
      cy="18"
      r="14"
      fill={active ? 'rgba(251,191,36,0.16)' : 'rgba(71,85,105,0.12)'}
      stroke={active ? '#fbbf24' : '#475569'}
      strokeWidth="1.8"
    />
    <circle
      cx="18"
      cy="18"
      r="6"
      fill={active ? '#fde68a' : '#334155'}
      opacity={active ? 0.95 : 0.55}
    />
    {active && (
      <circle cx="18" cy="18" r="10.5" fill="none" stroke="#fde68a" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
    )}
  </svg>
);

export const PortalIcon: React.FC<{ activated: boolean; label?: string; pairId?: number; size?: number }> = ({
  activated,
  label = 'α',
  pairId = 0,
  size = 34,
}) => {
  const color = pairId === 1 ? '#f472b6' : '#c084fc';
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
      <ellipse cx="18" cy="18" rx="15" ry="6.2" fill="none" stroke={color} strokeWidth="1.4" opacity={activated ? 0.9 : 0.55} transform="rotate(-22 18 18)" />
      <circle cx="18" cy="18" r="10.5" fill={activated ? `${color}2b` : '#0d0b1a'} stroke={color} strokeWidth="2" />
      <text x="18" y="22.5" textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="800">
        {label}
      </text>
    </svg>
  );
};

export const ChestIcon: React.FC<{ opened: boolean; size?: number }> = ({
  opened,
  size = 32,
}) => (
  <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
    <rect
      x="6"
      y="9"
      width="24"
      height="18"
      rx="4"
      fill={opened ? 'rgba(71,85,105,0.22)' : '#1e1609'}
      stroke={opened ? '#475569' : '#eab308'}
      strokeWidth="2"
    />
    <path d="M6 16h24" stroke={opened ? '#475569' : '#fde047'} strokeWidth="1.8" />
    <circle cx="18" cy="16" r="3" fill={opened ? '#334155' : '#fef08a'} />
  </svg>
);

export const EntranceIcon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="12" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" strokeWidth="1.8" />
    <polygon points="16,7 22,22 16,18.5 10,22" fill="#67e8f9" />
  </svg>
);

export const MonsterIcon: React.FC<{ kind: MonsterKind; size?: number }> = ({
  kind,
  size = 44,
}) => {
  switch (kind) {
    case 'rat': // Xnyx Drone
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <polygon points="24,8 40,24 24,40 8,24" fill="#1e293b" stroke="#38bdf8" strokeWidth="2.2" />
          <polygon points="24,15 31,24 24,33 17,24" fill="#f87171" opacity="0.85" />
          <circle cx="24" cy="24" r="3" fill="#050810" />
        </svg>
      );
    case 'spider': // Ion Storm (Hazard)
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="16" fill="#0c192b" stroke="#38bdf8" strokeWidth="2.2" strokeDasharray="6 3" />
          <path d="M27 11L16 25h8l-3 12 11-15h-8l3-11z" fill="#7dd3fc" stroke="#e0f2fe" strokeWidth="1" />
        </svg>
      );
    case 'skeleton': // Xnyx Corvette
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <polygon points="24,7 39,36 24,29 9,36" fill="#1e293b" stroke="#34d399" strokeWidth="2.2" />
          <polygon points="24,14 28,22 24,25 20,22" fill="#f87171" />
        </svg>
      );
    case 'jailer': // Xnyx Pathkeeper (Encrypted Chart)
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <polygon points="24,7 39,16 39,32 24,41 9,32 9,16" fill="#1f2937" stroke="#facc15" strokeWidth="2.2" />
          <polygon points="24,14 31,24 24,34 17,24" fill="#f87171" />
          <circle cx="24" cy="24" r="3.4" fill="#fde047" />
        </svg>
      );
    case 'orc': // Xnyx Frigate
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <polygon points="24,6 41,20 35,39 13,39 7,20" fill="#1e293b" stroke="#facc15" strokeWidth="2.2" />
          <path d="M15 24h18M24 12v22" stroke="#f87171" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'mummy': // Radiation Belt (Hazard)
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="16" fill="#1f140c" stroke="#fb923c" strokeWidth="2.2" strokeDasharray="6 3" />
          <circle cx="24" cy="24" r="4" fill="#fde68a" />
          <path d="M24 14a10 10 0 018.6 5M34 24a10 10 0 01-5 8.6M14 24a10 10 0 015-8.6" fill="none" stroke="#fb923c" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    case 'golem': // Xnyx Cruiser
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <polygon points="24,6 40,14 42,30 24,42 6,30 8,14" fill="#1c1917" stroke="#fb923c" strokeWidth="2.4" />
          <rect x="16" y="18" width="16" height="12" rx="2" fill="#f87171" opacity="0.82" />
          <circle cx="24" cy="24" r="3" fill="#050810" />
        </svg>
      );
    case 'shadow_knight': // Xnyx Destroyer
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <polygon points="24,5 43,26 32,40 24,33 16,40 5,26" fill="#111827" stroke="#f87171" strokeWidth="2.4" />
          <polygon points="24,14 31,26 24,23 17,26" fill="#fb7185" />
        </svg>
      );
    case 'gravity_shear': // Gravity Shear (Core Hazard)
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="16.5" fill="#1d0b1a" stroke="#f472b6" strokeWidth="2.2" strokeDasharray="6 3" />
          <path d="M24 10c7 1 11 6 10 12M38 24c-1 7-6 11-12 10M24 38c-7-1-11-6-10-12M10 24c1-7 6-11 12-10" fill="none" stroke="#f472b6" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />
          <circle cx="24" cy="24" r="6" fill="#050810" stroke="#fbcfe8" strokeWidth="1.4" />
        </svg>
      );
    case 'boss': // Schwarzschild Harvester
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <ellipse cx="24" cy="24" rx="21" ry="8.5" fill="none" stroke="#fb923c" strokeWidth="2.6" transform="rotate(-18 24 24)" />
          <circle cx="24" cy="24" r="13" fill="#000000" stroke="#f43f5e" strokeWidth="2.6" />
          <circle cx="24" cy="24" r="15.5" fill="none" stroke="#fde68a" strokeWidth="1.2" strokeDasharray="5 4" opacity="0.8" />
        </svg>
      );
  }
};

export const DieFace: React.FC<{ value: number; rolling?: boolean; size?: number }> = ({
  value,
  rolling,
  size = 56,
}) => {
  const pips: Record<number, Array<[number, number]>> = {
    1: [[24, 24]],
    2: [[14, 14], [34, 34]],
    3: [[14, 14], [24, 24], [34, 34]],
    4: [[14, 14], [34, 14], [14, 34], [34, 34]],
    5: [[14, 14], [34, 14], [24, 24], [14, 34], [34, 34]],
    6: [[14, 13], [34, 13], [14, 24], [34, 24], [14, 35], [34, 35]],
  };
  const coords = pips[Math.min(6, Math.max(1, value))] ?? pips[1];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={rolling ? 'die-rolling' : ''}
      aria-label={`Die showing ${value}`}
    >
      <rect x="2" y="2" width="44" height="44" rx="10" fill="#e2e8f0" stroke="#38bdf8" strokeWidth="2" />
      {coords.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="4.2" fill="#0f172a" />
      ))}
    </svg>
  );
};
