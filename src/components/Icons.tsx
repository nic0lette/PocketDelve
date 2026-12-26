import React, { useId } from 'react';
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

export const AdventurerIcon: React.FC<{ size?: number }> = ({ size = 28 }) => {
  const uid = useId().replace(/:/g, '');
  const hullId = `vh-hull-${uid}`;
  const rimId = `vh-rim-${uid}`;
  const coreId = `vh-core-${uid}`;
  const tailId = `vh-tail-${uid}`;
  const clipId = `vh-clip-${uid}`;
  // Strictly convex organic teardrop — zero concave indents, smooth convex stern
  const hullPath =
    'M 24 4.5 C 30.8 7.5, 37.2 15.8, 37.4 24.5 C 37.6 32.8, 31.6 38.6, 24 38.6 C 16.4 38.6, 10.4 32.8, 10.6 24.5 C 10.8 15.8, 17.2 7.5, 24 4.5 Z';

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <radialGradient id={hullId} cx="38%" cy="30%" r="68%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="28%" stopColor="#2563eb" />
          <stop offset="62%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#13163b" />
        </radialGradient>
        <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#bae6fd" />
          <stop offset="52%" stopColor="#c4b5fd" />
          <stop offset="100%" stopColor="#818cf8" />
        </linearGradient>
        <radialGradient id={coreId} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor="#a5f3fc" />
          <stop offset="100%" stopColor="#e879f9" />
        </radialGradient>
        <linearGradient id={tailId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#c084fc" stopOpacity="0.85" />
          <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
        </linearGradient>
        <clipPath id={clipId}>
          <path d={hullPath} />
        </clipPath>
      </defs>

      {/* Delicate trailing bio-filaments from convex stern */}
      <g fill="none" stroke={`url(#${tailId})`} strokeWidth="1.2" strokeLinecap="round">
        <path d="M 20.6 38.2 C 19.9 40.8, 20.8 43, 19.2 45.4" />
        <path d="M 27.4 38.2 C 28.1 40.8, 27.2 43, 28.8 45.4" />
        <path d="M 24 38.6 C 24 41.2, 24 43.4, 24 45.6" strokeWidth="1" opacity="0.85" />
      </g>

      {/* Outer all-convex organic carapace */}
      <path d={hullPath} fill={`url(#${hullId})`} stroke={`url(#${rimId})`} strokeWidth="1.35" strokeLinejoin="round" />

      {/* Marbled purple neural webbing & dorsal sheen */}
      <g clipPath={`url(#${clipId})`} fill="none" strokeLinecap="round">
        {/* Soft violet primary veins flowing down to rounded stern */}
        <path
          d="M 24 5.5 C 20.8 11.8, 16 17.5, 14.8 25.4 C 14 30.2, 16.4 35, 20.6 37.5"
          stroke="#a855f7"
          strokeWidth="2.1"
          opacity="0.45"
        />
        <path
          d="M 24 5.5 C 27.2 11.8, 32 17.5, 33.2 25.4 C 34 30.2, 31.6 35, 27.4 37.5"
          stroke="#a855f7"
          strokeWidth="2.1"
          opacity="0.45"
        />
        <path
          d="M 21.4 22.2 C 18.6 25.8, 18.4 31.2, 21.6 36.8"
          stroke="#a855f7"
          strokeWidth="1.85"
          opacity="0.42"
        />
        <path
          d="M 26.6 22.2 C 29.4 25.8, 29.6 31.2, 26.4 36.8"
          stroke="#a855f7"
          strokeWidth="1.85"
          opacity="0.42"
        />

        {/* Fine luminous lavender-magenta neural filaments */}
        <path
          d="M 24 6.5 C 21.2 11.8, 16.6 17.2, 14.8 24.4 C 13.8 28.5, 15.6 33.4, 19.6 36.8"
          stroke="#e879f9"
          strokeWidth="0.85"
          opacity="0.82"
        />
        <path
          d="M 24 6.5 C 26.8 11.8, 31.4 17.2, 33.2 24.4 C 34.2 28.5, 32.4 33.4, 28.4 36.8"
          stroke="#e879f9"
          strokeWidth="0.85"
          opacity="0.82"
        />
        <path
          d="M 18 15.4 C 19.6 18.2, 20.5 21.4, 17.6 26.6 C 16.2 29.2, 17 33.2, 20.6 36.4"
          stroke="#e879f9"
          strokeWidth="0.78"
          opacity="0.72"
        />
        <path
          d="M 30 15.4 C 28.4 18.2, 27.5 21.4, 30.4 26.6 C 31.8 29.2, 31 33.2, 27.4 36.4"
          stroke="#e879f9"
          strokeWidth="0.78"
          opacity="0.72"
        />
        <path
          d="M 15.4 25.4 C 18.4 28.1, 21.2 29.2, 24 29.2 C 26.8 29.2, 29.6 28.1, 32.6 25.4"
          stroke="#e879f9"
          strokeWidth="0.75"
          opacity="0.65"
        />
        <path
          d="M 18.4 31.8 C 20.4 33.4, 22.2 34.2, 24 34.2 C 25.8 34.2, 27.6 33.4, 29.6 31.8"
          stroke="#e879f9"
          strokeWidth="0.72"
          opacity="0.62"
        />

        {/* Pearlescent dorsal specular sheen */}
        <path
          d="M 21.2 7.8 C 17 11.2, 14.2 15.8, 13.1 21.2"
          stroke="#7dd3fc"
          strokeWidth="1.1"
          opacity="0.38"
        />
      </g>

      {/* Bioluminescent affinity / neural core */}
      <ellipse
        cx="24"
        cy="19.5"
        rx="4.8"
        ry="6.2"
        fill="#c084fc"
        opacity="0.28"
        className="voidhawk-core-pulse"
      />
      <path
        d="M 24 14 C 26.4 16.8, 26.8 19.8, 24 24.6 C 21.2 19.8, 21.6 16.8, 24 14 Z"
        fill={`url(#${coreId})`}
        className="voidhawk-core-pulse"
      />
    </svg>
  );
};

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

export type XnyxShipKind = 'rat' | 'skeleton' | 'jailer' | 'orc' | 'golem' | 'shadow_knight';

export interface XnyxShipSpec {
  kind: XnyxShipKind;
  name: string;
  strength: number;
  damage: number;
  mapSize: number;
  ringRadius: number;
  dropLabel: string;
  dropKind: 'module' | 'key';
  notes: string;
}

export const XNYX_SHIP_SPECS: XnyxShipSpec[] = [
  {
    kind: 'rat',
    name: 'Xnyx Drone',
    strength: 5,
    damage: 1,
    mapSize: 16,
    ringRadius: 11,
    dropKind: 'module',
    dropLabel: 'Ship Power Module',
    notes: 'Compact scout hull — short top needle, clean 90° flank blades, single sensor eye.',
  },
  {
    kind: 'skeleton',
    name: 'Xnyx Corvette',
    strength: 8,
    damage: 1,
    mapSize: 19,
    ringRadius: 12,
    dropKind: 'module',
    dropLabel: 'Ship Power Module',
    notes: 'Broader wedge with sharper 90° side spikes, inner chevron plate, and slit vents.',
  },
  {
    kind: 'jailer',
    name: 'Xnyx Pathkeeper',
    strength: 9,
    damage: 1,
    mapSize: 21,
    ringRadius: 13,
    dropKind: 'key',
    dropLabel: 'Encrypted Chart',
    notes: 'Gold-trimmed imperial chart-carrier with angular spire crest and chart-nexus core.',
  },
  {
    kind: 'orc',
    name: 'Xnyx Frigate',
    strength: 10,
    damage: 1,
    mapSize: 23,
    ringRadius: 14,
    dropKind: 'module',
    dropLabel: 'Ship Power Module',
    notes: 'Armored shoulder bulkheads, notched wide 90° blades, and vertical reactor slit.',
  },
  {
    kind: 'golem',
    name: 'Xnyx Cruiser',
    strength: 12,
    damage: 2,
    mapSize: 26,
    ringRadius: 15.5,
    dropKind: 'module',
    dropLabel: 'Ship Power Module',
    notes: 'Twin stacked 90° flank spurs, armored prow mandibles, and dual 2-DMG reactor cores.',
  },
  {
    kind: 'shadow_knight',
    name: 'Xnyx Destroyer',
    strength: 12,
    damage: 2,
    mapSize: 28,
    ringRadius: 16,
    dropKind: 'module',
    dropLabel: 'Ship Power Module + 50◆',
    notes: 'Dreadnought silhouette: serrated 90° wings, dorsal crown spikes, split-fang prow, layered obsidian armor.',
  },
];

interface XnyxHullParams {
  w: number;
  yTop: number;
  yBot: number;
  topHalfBase: number;
  topLen: number;
  sideT1: number;
  sideT2: number;
  sideLen: number;
  secBarb?: { t1: number; t2: number; len: number };
}

function fmt(n: number): string {
  return n.toFixed(1);
}

/**
 * Generates exact polygon points for an inverted isosceles triangle hull with:
 * - a small sharp point perpendicular (90°) to the flat top edge
 * - two wider sharp points jutting strictly perpendicular (90°) to the angled side edges
 * - optional secondary lower 90° flank barbs (Cruiser / Destroyer)
 */
export function buildInvertedXnyxHull(p: XnyxHullParams): {
  points: string;
  nL: [number, number];
  nR: [number, number];
  edgeR: (t: number) => [number, number];
  edgeL: (t: number) => [number, number];
  sideTipR: [number, number];
  sideTipL: [number, number];
} {
  const dy = p.yBot - p.yTop;
  const len = Math.hypot(p.w, dy);
  // Outward unit normals perpendicular (90°) to the angled sides
  const nR: [number, number] = [dy / len, p.w / len];
  const nL: [number, number] = [-dy / len, p.w / len];

  const edgeR = (t: number): [number, number] => [p.w * (1 - t), p.yTop + dy * t];
  const edgeL = (t: number): [number, number] => [-p.w * (1 - t), p.yTop + dy * t];

  const tMid = (p.sideT1 + p.sideT2) / 2;
  const rMid = edgeR(tMid);
  const lMid = edgeL(tMid);
  const sideTipR: [number, number] = [rMid[0] + nR[0] * p.sideLen, rMid[1] + nR[1] * p.sideLen];
  const sideTipL: [number, number] = [lMid[0] + nL[0] * p.sideLen, lMid[1] + nL[1] * p.sideLen];

  const verts: Array<[number, number]> = [
    [-p.topHalfBase, p.yTop],
    [0, p.yTop - p.topLen],
    [p.topHalfBase, p.yTop],
    [p.w, p.yTop],
    edgeR(p.sideT1),
    sideTipR,
    edgeR(p.sideT2),
  ];

  if (p.secBarb) {
    const bMid = (p.secBarb.t1 + p.secBarb.t2) / 2;
    const rbMid = edgeR(bMid);
    verts.push(
      edgeR(p.secBarb.t1),
      [rbMid[0] + nR[0] * p.secBarb.len, rbMid[1] + nR[1] * p.secBarb.len],
      edgeR(p.secBarb.t2)
    );
  }

  verts.push([0, p.yBot]);

  if (p.secBarb) {
    const bMid = (p.secBarb.t1 + p.secBarb.t2) / 2;
    const lbMid = edgeL(bMid);
    verts.push(
      edgeL(p.secBarb.t2),
      [lbMid[0] + nL[0] * p.secBarb.len, lbMid[1] + nL[1] * p.secBarb.len],
      edgeL(p.secBarb.t1)
    );
  }

  verts.push(edgeL(p.sideT2), sideTipL, edgeL(p.sideT1), [-p.w, p.yTop]);

  return {
    points: verts.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' '),
    nL,
    nR,
    edgeR,
    edgeL,
    sideTipR,
    sideTipL,
  };
}

export const XNYX_HULL_PARAMS: Record<XnyxShipKind, XnyxHullParams> = {
  rat: { w: 14.5, yTop: -13, yBot: 17, topHalfBase: 2.6, topLen: 6.5, sideT1: 0.14, sideT2: 0.56, sideLen: 8.5 },
  skeleton: { w: 16, yTop: -14, yBot: 19, topHalfBase: 3, topLen: 7.2, sideT1: 0.12, sideT2: 0.58, sideLen: 10.5 },
  jailer: { w: 16.5, yTop: -14.5, yBot: 19.5, topHalfBase: 3.3, topLen: 8.2, sideT1: 0.11, sideT2: 0.59, sideLen: 11.2 },
  orc: { w: 17.5, yTop: -15, yBot: 20.5, topHalfBase: 3.6, topLen: 8, sideT1: 0.1, sideT2: 0.62, sideLen: 12.2 },
  golem: {
    w: 18,
    yTop: -15.5,
    yBot: 21.5,
    topHalfBase: 3.8,
    topLen: 8.4,
    sideT1: 0.08,
    sideT2: 0.44,
    sideLen: 12.5,
    secBarb: { t1: 0.52, t2: 0.78, len: 6.8 },
  },
  shadow_knight: {
    w: 18.8,
    yTop: -16,
    yBot: 22.5,
    topHalfBase: 4,
    topLen: 9.2,
    sideT1: 0.06,
    sideT2: 0.44,
    sideLen: 13.8,
    secBarb: { t1: 0.52, t2: 0.8, len: 7.6 },
  },
};

export const XnyxShipArtwork: React.FC<{ kind: XnyxShipKind; rimColor?: string }> = ({
  kind,
  rimColor,
}) => {
  const params = XNYX_HULL_PARAMS[kind];
  const h = buildInvertedXnyxHull(params);

  const defaultRim =
    kind === 'rat'
      ? '#38bdf8'
      : kind === 'skeleton'
        ? '#34d399'
        : kind === 'jailer'
          ? '#facc15'
          : kind === 'orc'
            ? '#fb923c'
            : kind === 'golem'
              ? '#fb7185'
              : '#f43f5e';
  const strokeCol = rimColor ?? defaultRim;

  const hullFill =
    kind === 'golem'
      ? '#161114'
      : kind === 'shadow_knight'
        ? '#090d16'
        : kind === 'jailer'
          ? '#1a1b24'
          : '#161e2e';

  const r1 = h.edgeR(params.sideT1 + 0.07);
  const r2 = h.edgeR(params.sideT2 - 0.07);
  const l1 = h.edgeL(params.sideT1 + 0.07);
  const l2 = h.edgeL(params.sideT2 - 0.07);

  return (
    <g strokeLinejoin="miter" strokeMiterlimit="4">
      {/* Dark crisp outer backing so harsh silhouettes pop cleanly on maps */}
      <polygon points={h.points} fill="#050810" stroke="#050810" strokeWidth="3.2" />

      {/* Extra angular dorsal / ventral armor attachments for higher classes */}
      {kind === 'orc' && (
        <>
          <polygon points="-14.5,-15 -9,-21 -5,-15" fill="#1e293b" stroke={strokeCol} strokeWidth="1.5" />
          <polygon points="14.5,-15 9,-21 5,-15" fill="#1e293b" stroke={strokeCol} strokeWidth="1.5" />
        </>
      )}

      {kind === 'golem' && (
        <>
          {/* Fortified shoulder blocks flanking top spire */}
          <polygon points="-18,-15.5 -14.5,-21.5 -6,-21.5 -4.5,-15.5" fill="#1c1417" stroke={strokeCol} strokeWidth="1.6" />
          <polygon points="18,-15.5 14.5,-21.5 6,-21.5 4.5,-15.5" fill="#1c1417" stroke={strokeCol} strokeWidth="1.6" />
          {/* Twin ventral prow mandibles flanking bottom apex */}
          <polygon points="-6.5,14 -3.2,26 0,21.5" fill="#1c1417" stroke={strokeCol} strokeWidth="1.5" />
          <polygon points="6.5,14 3.2,26 0,21.5" fill="#1c1417" stroke={strokeCol} strokeWidth="1.5" />
        </>
      )}

      {kind === 'shadow_knight' && (
        <>
          {/* Twin sharp angular dorsal crown spikes flanking central top spire */}
          <polygon points="-16.5,-16 -12,-26.5 -6.2,-16" fill="#0f172a" stroke="#fda4af" strokeWidth="1.6" />
          <polygon points="16.5,-16 12,-26.5 6.2,-16" fill="#0f172a" stroke="#fda4af" strokeWidth="1.6" />
          {/* Split-fang dreadnought ventral prow */}
          <polygon points="-8,13 -4.6,28 0,20.5" fill="#0f172a" stroke={strokeCol} strokeWidth="1.6" />
          <polygon points="8,13 4.6,28 0,20.5" fill="#0f172a" stroke={strokeCol} strokeWidth="1.6" />
        </>
      )}

      {/* Primary inverted triangle + top point + exact 90° flank points */}
      <polygon points={h.points} fill={hullFill} stroke={strokeCol} strokeWidth="2" />

      {/* Inner beveled armor plates & class-specific elaboration */}
      {kind === 'rat' && (
        <>
          <polygon points="-8.5,-9.5 8.5,-9.5 0,9" fill="#0f172a" stroke={strokeCol} strokeWidth="0.9" opacity="0.7" />
          <polygon points="0,-6.5 3.6,-1 0,4.5 -3.6,-1" fill="#f87171" />
          <polygon points="0,-3.2 1.4,-1 0,1.2 -1.4,-1" fill="#050810" />
        </>
      )}

      {kind === 'skeleton' && (
        <>
          <polygon points="-10.5,-10 10.5,-10 0,11.5" fill="#0f172a" stroke={strokeCol} strokeWidth="1.1" opacity="0.8" />
          <line x1="-8.5" y1="-5" x2="-3.5" y2="-5" stroke="#f87171" strokeWidth="1.8" />
          <line x1="3.5" y1="-5" x2="8.5" y2="-5" stroke="#f87171" strokeWidth="1.8" />
          <polygon points="0,-8 4.2,-1.5 0,6.5 -4.2,-1.5" fill="#f87171" />
          <polygon points="0,-4 1.6,-1.5 0,2 -1.6,-1.5" fill="#fecaca" opacity="0.75" />
        </>
      )}

      {kind === 'jailer' && (
        <>
          {/* Gold beveled wing trim along the 90° flank blades */}
          <polygon points={`${fmt(r1[0])},${fmt(r1[1])} ${fmt(h.sideTipR[0] - h.nR[0] * 1.4)},${fmt(h.sideTipR[1] - h.nR[1] * 1.4)} ${fmt(r2[0])},${fmt(r2[1])}`} fill="#ca8a04" opacity="0.55" stroke="#fde047" strokeWidth="0.9" />
          <polygon points={`${fmt(l1[0])},${fmt(l1[1])} ${fmt(h.sideTipL[0] - h.nL[0] * 1.4)},${fmt(h.sideTipL[1] - h.nL[1] * 1.4)} ${fmt(l2[0])},${fmt(l2[1])}`} fill="#ca8a04" opacity="0.55" stroke="#fde047" strokeWidth="0.9" />
          {/* Angular gold diamond crest framing top spire */}
          <polygon points="0,-21 4.2,-14.5 0,-9.5 -4.2,-14.5" fill="#1e1b0f" stroke="#fde047" strokeWidth="1.3" />
          {/* Inner armor plate & gold-rimmed crimson chart-nexus core */}
          <polygon points="-10,-10 10,-10 0,12" fill="#14131c" stroke="#facc15" strokeWidth="1" opacity="0.85" />
          <polygon points="0,-6.5 4.8,-0.5 0,7.5 -4.8,-0.5" fill="#f87171" stroke="#fde047" strokeWidth="1.1" />
          <polygon points="0,-2.8 2,-0.5 0,2.2 -2,-0.5" fill="#fef08a" />
        </>
      )}

      {kind === 'orc' && (
        <>
          {/* Notched inner wing struts */}
          <line x1={fmt(r1[0])} y1={fmt(r1[1])} x2={fmt(h.sideTipR[0] - h.nR[0] * 1.5)} y2={fmt(h.sideTipR[1] - h.nR[1] * 1.5)} stroke="#f87171" strokeWidth="1.4" />
          <line x1={fmt(l1[0])} y1={fmt(l1[1])} x2={fmt(h.sideTipL[0] - h.nL[0] * 1.5)} y2={fmt(h.sideTipL[1] - h.nL[1] * 1.5)} stroke="#f87171" strokeWidth="1.4" />
          <polygon points="-11.5,-10.5 11.5,-10.5 0,13.5" fill="#0f172a" stroke={strokeCol} strokeWidth="1.2" />
          {/* Energy conduits + vertical reactor slit */}
          <line x1="-10" y1="-6" x2="10" y2="-6" stroke="#fb923c" strokeWidth="1.6" />
          <polygon points="0,-10.5 3.6,-3.5 2.4,9.5 0,13 -2.4,9.5 -3.6,-3.5" fill="#f87171" />
          <line x1="0" y1="-8" x2="0" y2="9.5" stroke="#fef08a" strokeWidth="1.4" />
        </>
      )}

      {kind === 'golem' && (
        <>
          {/* Heavy armored deck plating */}
          <polygon points="-12.5,-11.5 12.5,-11.5 0,15" fill="#0c0a0d" stroke={strokeCol} strokeWidth="1.3" />
          <line x1="-12" y1="-7.5" x2="12" y2="-7.5" stroke="#fda4af" strokeWidth="1.2" opacity="0.8" />
          {/* Wing weapon conduits */}
          <line x1="-4" y1="-3" x2={fmt(h.sideTipL[0] - h.nL[0] * 2.2)} y2={fmt(h.sideTipL[1] - h.nL[1] * 2.2)} stroke="#fb923c" strokeWidth="1.4" />
          <line x1="4" y1="-3" x2={fmt(h.sideTipR[0] - h.nR[0] * 2.2)} y2={fmt(h.sideTipR[1] - h.nR[1] * 2.2)} stroke="#fb923c" strokeWidth="1.4" />
          {/* Dual glowing reactor cores signaling 2 Hull DMG */}
          <polygon points="-4.6,-6 -1.6,-2 -4.6,2.8 -7.6,-2" fill="#f97316" stroke="#fef08a" strokeWidth="0.9" />
          <polygon points="4.6,-6 7.6,-2 4.6,2.8 1.6,-2" fill="#f97316" stroke="#fef08a" strokeWidth="0.9" />
          <polygon points="0,4 2.4,8.5 0,13.5 -2.4,8.5" fill="#fb7185" />
        </>
      )}

      {kind === 'shadow_knight' && (
        <>
          {/* Obsidian layered inner carapace */}
          <polygon points="-13.5,-11.5 13.5,-11.5 0,16" fill="#04060b" stroke="#fda4af" strokeWidth="1.2" />
          <polygon points="-9.5,-8.5 9.5,-8.5 0,11.5" fill="#1e1018" stroke={strokeCol} strokeWidth="1" />
          {/* Weapon conduits extending deep into wide 90° flank blades */}
          <line x1="-5" y1="-4.5" x2={fmt(h.sideTipL[0] - h.nL[0] * 2)} y2={fmt(h.sideTipL[1] - h.nL[1] * 2)} stroke="#f43f5e" strokeWidth="1.7" />
          <line x1="5" y1="-4.5" x2={fmt(h.sideTipR[0] - h.nR[0] * 2)} y2={fmt(h.sideTipR[1] - h.nR[1] * 2)} stroke="#f43f5e" strokeWidth="1.7" />
          <line x1="-11" y1="-11.5" x2="-4" y2="-11.5" stroke="#fda4af" strokeWidth="1.5" />
          <line x1="4" y1="-11.5" x2="11" y2="-11.5" stroke="#fda4af" strokeWidth="1.5" />
          {/* Blazing multi-faceted core */}
          <polygon points="0,-10.5 5.6,-2.5 0,9.5 -5.6,-2.5" fill="#f43f5e" stroke="#fecdd3" strokeWidth="1.1" />
          <polygon points="0,-6 2.8,-2.2 0,4.5 -2.8,-2.2" fill="#ffe4e6" />
        </>
      )}
    </g>
  );
};

export const HARVESTER_SPEC = {
  kind: 'boss' as const,
  name: 'Schwarzschild Harvester',
  strength: 16,
  damage: 2,
  mapSize: 38,
  ringRadius: 21,
  dropLabel: 'Horizon Breach + 500◆',
  notes: 'Faceted d20 imperial megastructure with vertex graviton pylons, filigree lattice seams, and a trapped singularity core.',
};

/**
 * Terrifying d20-inspired Schwarzschild Harvester megastructure in -32..+32 space.
 * Outer hexagon + inner inverted triangle form 10 shaded icosahedral facets,
 * ringed by 6 vertex containment pylons, crimson/gold filigree lines, and a singularity eye.
 */
export const HarvesterArtwork: React.FC<{ rimColor?: string }> = ({ rimColor }) => {
  const strokeCol = rimColor ?? '#f43f5e';
  const hiCol = '#fda4af';
  const goldCol = '#fb923c';
  const paleGold = '#fde68a';

  return (
    <g strokeLinejoin="miter" strokeMiterlimit="4">
      {/* Dark outer contrast backing */}
      <polygon
        points="0,-31.2 4.2,-23.5 20.4,-11.8 27.6,-16 20.4,11.8 27.6,16 4.2,23.5 0,31.2 -4.2,23.5 -20.4,11.8 -27.6,16 -20.4,-11.8 -27.6,-16 -4.2,-23.5"
        fill="#050810"
        stroke="#050810"
        strokeWidth="3.2"
      />

      {/* 6 Menacing vertex containment pylons / harvester spires */}
      <g fill="#14070d" stroke={strokeCol} strokeWidth="1.25">
        {/* Top axial megaspire + flank fins */}
        <polygon points="-7.6,-19.2 -5.6,-26.6 -2.2,-22.2" fill="#1c0912" stroke={hiCol} strokeWidth="0.95" />
        <polygon points="7.6,-19.2 5.6,-26.6 2.2,-22.2" fill="#1c0912" stroke={hiCol} strokeWidth="0.95" />
        <polygon points="-4.2,-21.4 0,-31.2 4.2,-21.4" />
        {/* Bottom axial megaspire + flank fins */}
        <polygon points="-7.6,19.2 -5.6,26.6 -2.2,22.2" fill="#1c0912" stroke={hiCol} strokeWidth="0.95" />
        <polygon points="7.6,19.2 5.6,26.6 2.2,22.2" fill="#1c0912" stroke={hiCol} strokeWidth="0.95" />
        <polygon points="-4.2,21.4 0,31.2 4.2,21.4" />
        {/* 4 split-prong corner graviton spikes */}
        <polygon points="16.4,-14 27.6,-16 20.4,-7.4 20.4,-11.8" />
        <polygon points="16.4,14 27.6,16 20.4,7.4 20.4,11.8" />
        <polygon points="-16.4,14 -27.6,16 -20.4,7.4 -20.4,11.8" />
        <polygon points="-16.4,-14 -27.6,-16 -20.4,-7.4 -20.4,-11.8" />
      </g>

      {/* Outer containment bracket ticks hugging the 6 hex edges */}
      <g fill="none" stroke={goldCol} strokeWidth="0.95" opacity="0.78" strokeLinecap="square">
        <polyline points="7,-21.9 11.4,-19.4 15.8,-16.8" />
        <polyline points="22.3,-4.8 22.3,0 22.3,4.8" />
        <polyline points="15.8,16.8 11.4,19.4 7,21.9" />
        <polyline points="-7,21.9 -11.4,19.4 -15.8,16.8" />
        <polyline points="-22.3,4.8 -22.3,0 -22.3,-4.8" />
        <polyline points="-15.8,-16.8 -11.4,-19.4 -7,-21.9" />
      </g>

      {/* 10 Shaded Icosahedron (d20) Triangular Facets */}
      <polygon points="0,-23.5 20.4,-11.8 11.4,-6.6" fill="#2a0f1c" />
      <polygon points="0,-23.5 11.4,-6.6 -11.4,-6.6" fill="#220c17" />
      <polygon points="0,-23.5 -11.4,-6.6 -20.4,-11.8" fill="#170912" />
      <polygon points="20.4,-11.8 20.4,11.8 11.4,-6.6" fill="#1f0b15" />
      <polygon points="-20.4,-11.8 -11.4,-6.6 -20.4,11.8" fill="#0e060b" />
      <polygon points="20.4,11.8 0,13.2 11.4,-6.6" fill="#170912" />
      <polygon points="-20.4,11.8 -11.4,-6.6 0,13.2" fill="#090408" />
      <polygon points="20.4,11.8 0,23.5 0,13.2" fill="#12070d" />
      <polygon points="0,23.5 -20.4,11.8 0,13.2" fill="#090408" />
      {/* Central inverted d20 core facet */}
      <polygon points="-11.4,-6.6 11.4,-6.6 0,13.2" fill="#030206" />

      {/* Fancy filigree lines: bisecting conduits & inset mid-ring triangles */}
      <g fill="none" strokeLinecap="butt">
        <g stroke={goldCol} strokeWidth="0.72" opacity="0.82">
          <line x1="11.4" y1="-6.6" x2="10.2" y2="-17.6" />
          <line x1="11.4" y1="-6.6" x2="20.4" y2="0" />
          <line x1="0" y1="13.2" x2="10.2" y2="17.6" />
          <line x1="0" y1="13.2" x2="-10.2" y2="17.6" />
          <line x1="-11.4" y1="-6.6" x2="-20.4" y2="0" />
          <line x1="-11.4" y1="-6.6" x2="-10.2" y2="-17.6" />
          {/* Axial spire power conduits */}
          <line x1="0" y1="-23.5" x2="0" y2="-29.5" stroke={paleGold} strokeWidth="0.85" />
          <line x1="0" y1="23.5" x2="0" y2="29.5" stroke={paleGold} strokeWidth="0.85" />
        </g>

        {/* Double-bevel inset frames inside the 3 mid-ring d20 facets */}
        <polygon points="0,-18.6 7,-8.6 -7,-8.6" stroke={hiCol} strokeWidth="0.65" opacity="0.7" />
        <polygon points="15.8,8.5 3.6,9.4 10.6,-2.5" stroke={hiCol} strokeWidth="0.65" opacity="0.62" />
        <polygon points="-15.8,8.5 -10.6,-2.5 -3.6,9.4" stroke={hiCol} strokeWidth="0.65" opacity="0.62" />

        {/* Subtle outer-facet chevrons */}
        <polyline points="8.6,-15 11.4,-11 16,-11.4" stroke={paleGold} strokeWidth="0.55" opacity="0.52" />
        <polyline points="-8.6,-15 -11.4,-11 -16,-11.4" stroke={paleGold} strokeWidth="0.55" opacity="0.52" />
      </g>

      {/* Primary glowing icosahedron (d20) lattice edges */}
      <g fill="none" stroke={strokeCol} strokeWidth="1.45">
        {/* Outer hexagon */}
        <polygon points="0,-23.5 20.4,-11.8 20.4,11.8 0,23.5 -20.4,11.8 -20.4,-11.8" strokeWidth="1.7" />
        {/* Inner inverted triangle */}
        <polygon points="-11.4,-6.6 11.4,-6.6 0,13.2" stroke={hiCol} strokeWidth="1.3" />
        {/* 9 connecting d20 ribs */}
        <line x1="0" y1="-23.5" x2="-11.4" y2="-6.6" />
        <line x1="0" y1="-23.5" x2="11.4" y2="-6.6" />
        <line x1="20.4" y1="-11.8" x2="11.4" y2="-6.6" />
        <line x1="20.4" y1="11.8" x2="11.4" y2="-6.6" />
        <line x1="20.4" y1="11.8" x2="0" y2="13.2" />
        <line x1="0" y1="23.5" x2="0" y2="13.2" />
        <line x1="-20.4" y1="11.8" x2="0" y2="13.2" />
        <line x1="-20.4" y1="11.8" x2="-11.4" y2="-6.6" />
        <line x1="-20.4" y1="-11.8" x2="-11.4" y2="-6.6" />
      </g>

      {/* Abyssal Singularity Core inside central inverted triangle */}
      <polygon points="-7.6,-4.4 7.6,-4.4 0,8.8" fill="#07020a" stroke={goldCol} strokeWidth="0.9" opacity="0.92" />
      <g stroke={paleGold} strokeWidth="0.85" opacity="0.9">
        <line x1="-11.4" y1="-6.6" x2="-4" y2="-2.3" />
        <line x1="11.4" y1="-6.6" x2="4" y2="-2.3" />
        <line x1="0" y1="13.2" x2="0" y2="4.6" />
      </g>
      <polygon
        points="0,-5.4 4.7,-2.7 4.7,2.7 0,5.4 -4.7,2.7 -4.7,-2.7"
        fill="#1a050b"
        stroke={goldCol}
        strokeWidth="1.2"
        className="voidhawk-core-pulse"
      />
      <circle
        cx="0"
        cy="0"
        r="3.4"
        fill="#000000"
        stroke={paleGold}
        strokeWidth="0.95"
        className="voidhawk-core-pulse"
      />
      <circle cx="0" cy="0" r="1.7" fill="#000000" stroke={strokeCol} strokeWidth="0.55" opacity="0.9" />

      {/* Vertex node pips */}
      <g fill="#ffe4e6">
        <circle cx="0" cy="-23.5" r="1.3" />
        <circle cx="20.4" cy="-11.8" r="1.2" />
        <circle cx="20.4" cy="11.8" r="1.2" />
        <circle cx="0" cy="23.5" r="1.3" />
        <circle cx="-20.4" cy="11.8" r="1.2" />
        <circle cx="-20.4" cy="-11.8" r="1.2" />
        <circle cx="-11.4" cy="-6.6" r="1.15" />
        <circle cx="11.4" cy="-6.6" r="1.15" />
        <circle cx="0" cy="13.2" r="1.15" />
      </g>
    </g>
  );
};

export const HarvesterIcon: React.FC<{ size?: number; rimColor?: string }> = ({
  size = 44,
  rimColor,
}) => (
  <svg width={size} height={size} viewBox="-32 -32 64 64" aria-hidden="true">
    <HarvesterArtwork rimColor={rimColor} />
  </svg>
);

export const XnyxShipIcon: React.FC<{ kind: XnyxShipKind; size?: number; rimColor?: string }> = ({
  kind,
  size = 44,
  rimColor,
}) => (
  <svg width={size} height={size} viewBox="-32 -32 64 64" aria-hidden="true">
    <XnyxShipArtwork kind={kind} rimColor={rimColor} />
  </svg>
);

export const MonsterIcon: React.FC<{ kind: MonsterKind; size?: number }> = ({
  kind,
  size = 44,
}) => {
  switch (kind) {
    case 'rat':
    case 'skeleton':
    case 'jailer':
    case 'orc':
    case 'golem':
    case 'shadow_knight':
      return <XnyxShipIcon kind={kind} size={size} />;
    case 'spider': // Ion Storm (Hazard)
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="16" fill="#0c192b" stroke="#38bdf8" strokeWidth="2.2" strokeDasharray="6 3" />
          <path d="M27 11L16 25h8l-3 12 11-15h-8l3-11z" fill="#7dd3fc" stroke="#e0f2fe" strokeWidth="1" />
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
    case 'gravity_shear': // Gravity Shear (Core Hazard)
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="16.5" fill="#1d0b1a" stroke="#f472b6" strokeWidth="2.2" strokeDasharray="6 3" />
          <path d="M24 10c7 1 11 6 10 12M38 24c-1 7-6 11-12 10M24 38c-7-1-11-6-10-12M10 24c1-7 6-11 12-10" fill="none" stroke="#f472b6" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />
          <circle cx="24" cy="24" r="6" fill="#050810" stroke="#fbcfe8" strokeWidth="1.4" />
        </svg>
      );
    case 'boss': // Schwarzschild Harvester
      return <HarvesterIcon size={size} />;
  }
};

export function getXnyxShipSpec(kind: MonsterKind): XnyxShipSpec | null {
  return XNYX_SHIP_SPECS.find((s) => s.kind === kind) ?? null;
}

export type HazardKind = 'spider' | 'mummy' | 'gravity_shear';

export const HAZARD_MAP_SPECS: Record<HazardKind, { ringRadius: number }> = {
  spider: { ringRadius: 11.5 },
  mummy: { ringRadius: 12.5 },
  gravity_shear: { ringRadius: 14 },
};

export const HazardArtwork: React.FC<{ kind: HazardKind }> = ({ kind }) => {
  switch (kind) {
    case 'spider': // Ion Storm lightning bolt
      return (
        <path
          d="M 2.2 -7.2 L -4.2 0.8 H 0.4 L -1.8 7.2 L 4.6 -1.2 H 0 L 2.2 -7.2 Z"
          fill="#7dd3fc"
          stroke="#e0f2fe"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
      );
    case 'mummy': // Radiation Belt trefoil
      return (
        <>
          <circle r="2.6" fill="#fde68a" />
          <path
            d="M 0 -6.2 A 6.2 6.2 0 0 1 5.3 -3.1 M 6.2 0 A 6.2 6.2 0 0 1 3.1 5.3 M -6.2 0 A 6.2 6.2 0 0 1 -3.1 -5.3"
            fill="none"
            stroke="#fb923c"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </>
      );
    case 'gravity_shear': // Swirling Core Gravity Shear
      return (
        <>
          <path
            d="M 0 -7.6 C 4.2 -7, 6.6 -4, 6 -0.4 M 7.6 0 C 7 4.2, 4 6.6, 0.4 6 M 0 7.6 C -4.2 7, -6.6 4, -6 0.4 M -7.6 0 C -7 -4.2, -4 -6.6, -0.4 -6"
            fill="none"
            stroke="#f472b6"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle r="3.2" fill="#050810" stroke="#fbcfe8" strokeWidth="1.05" />
        </>
      );
  }
};

export const MapDropBadge: React.FC<{
  kind: 'module' | 'key' | 'consumable' | 'salvage' | 'boss';
  x: number;
  y: number;
}> = ({ kind, x, y }) => {
  switch (kind) {
    case 'module':
      return (
        <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
          <circle r="4.5" fill="#081421" stroke="#38bdf8" strokeWidth="1" />
          <polygon points="0,-3 0.9,-0.9 3,0 0.9,0.9 0,3 -0.9,0.9 -3,0 -0.9,-0.9" fill="#7dd3fc" />
        </g>
      );
    case 'key':
      return (
        <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
          <circle r="4.7" fill="#1d1607" stroke="#facc15" strokeWidth="1.05" />
          <circle cx="-1.3" cy="0" r="1.4" fill="none" stroke="#fde047" strokeWidth="0.9" />
          <path d="M 0.2 0 H 2.8 M 2 0 V 1.5" stroke="#fde047" strokeWidth="0.9" strokeLinecap="round" />
        </g>
      );
    case 'consumable':
      return (
        <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
          <rect x="-4.6" y="-3.4" width="9.2" height="6.8" rx="2.1" fill="#190e26" stroke="#d8b4fe" strokeWidth="1" />
          <polygon points="0,-2 2,0 0,2 -2,0" fill="#e9d5ff" />
        </g>
      );
    case 'salvage':
      return (
        <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
          <circle r="4.5" fill="#1c150c" stroke="#fbbf24" strokeWidth="1" />
          <text y="2.2" textAnchor="middle" fill="#fde68a" fontSize="6" fontWeight="800">
            ◆
          </text>
        </g>
      );
    case 'boss':
      return (
        <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
          <circle r="5.1" fill="#1b0d12" stroke="#fde68a" strokeWidth="1.05" />
          <text y="2.2" textAnchor="middle" fill="#fef08a" fontSize="6.4" fontWeight="800">
            ✦
          </text>
        </g>
      );
  }
};

export const DieFace: React.FC<{
  value: number;
  sides?: 4 | 6 | 8 | 10 | 12;
  flat?: number;
  accentColor?: string;
  rolling?: boolean;
  landed?: boolean;
  highlight?: 'six' | 'double' | 'thruster' | null;
  size?: number;
}> = ({
  value,
  sides = 6,
  flat = 0,
  accentColor,
  rolling,
  landed,
  highlight = null,
  size = 56,
}) => {
  const clamped = Math.min(sides, Math.max(1, value));
  const pips: Record<number, Array<[number, number]>> = {
    1: [[24, 24]],
    2: [[14, 14], [34, 34]],
    3: [[14, 14], [24, 24], [34, 34]],
    4: [[14, 14], [34, 14], [14, 34], [34, 34]],
    5: [[14, 14], [34, 14], [24, 24], [14, 34], [34, 34]],
    6: [[14, 13], [34, 13], [14, 24], [34, 24], [14, 35], [34, 35]],
  };

  const stroke =
    highlight === 'six'
      ? '#facc15'
      : highlight === 'double'
        ? '#fb923c'
        : highlight === 'thruster'
          ? '#2dd4bf'
          : accentColor ?? '#38bdf8';
  const isClassicD6 = sides === 6;
  const fill = isClassicD6
    ? highlight === 'six'
      ? '#fef9c3'
      : highlight === 'double'
        ? '#ffedd5'
        : highlight === 'thruster'
          ? '#ccfbf1'
          : '#e2e8f0'
    : highlight === 'six'
      ? '#2b240c'
      : highlight === 'double'
        ? '#2c170b'
        : highlight === 'thruster'
          ? '#0b2623'
          : '#0e1729';
  const numColor =
    highlight === 'six'
      ? '#fef08a'
      : highlight === 'double'
        ? '#fed7aa'
        : highlight === 'thruster'
          ? '#99f6e4'
          : '#f8fafc';

  const cls = [
    'die-svg',
    rolling ? 'die-rolling' : '',
    landed ? 'die-landed' : '',
    highlight ? `die-hl-${highlight}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className={cls}
      aria-label={`d${sides}${flat > 0 ? `+${flat}` : ''} showing ${clamped}`}
    >
      {sides === 6 && (
        <>
          <rect
            x="2"
            y="2"
            width="44"
            height="44"
            rx="10"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.4"
          />
          {(pips[clamped] ?? pips[1]).map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="4.2" fill="#0f172a" />
          ))}
        </>
      )}

      {sides === 4 && (
        <>
          <polygon
            points="24,3 45,42 3,42"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon
            points="24,11 38,38 10,38"
            fill="none"
            stroke={stroke}
            strokeWidth="0.9"
            opacity="0.32"
            strokeLinejoin="round"
          />
          <text
            x="24"
            y="34.5"
            textAnchor="middle"
            fill={numColor}
            fontSize="17"
            fontWeight="900"
          >
            {clamped}
          </text>
        </>
      )}

      {sides === 8 && (
        <>
          <polygon
            points="24,2 45,24 24,46 3,24"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon
            points="24,9 37,24 24,39 11,24"
            fill="none"
            stroke={stroke}
            strokeWidth="0.9"
            opacity="0.34"
          />
          <text
            x="24"
            y="30"
            textAnchor="middle"
            fill={numColor}
            fontSize="18"
            fontWeight="900"
          >
            {clamped}
          </text>
        </>
      )}

      {sides === 10 && (
        <>
          <polygon
            points="24,2 43,19 36,44 12,44 5,19"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M 24 2 L 24 10 M 43 19 L 35 22 M 5 19 L 13 22 M 36 44 L 31 36 M 12 44 L 17 36"
            stroke={stroke}
            strokeWidth="0.95"
            opacity="0.34"
          />
          <text
            x="24"
            y="31"
            textAnchor="middle"
            fill={numColor}
            fontSize={clamped >= 10 ? '16' : '18'}
            fontWeight="900"
          >
            {clamped}
          </text>
        </>
      )}

      {sides === 12 && (
        <>
          <polygon
            points="24,2 37,6 45,17 45,31 37,42 24,46 11,42 3,31 3,17 11,6"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon
            points="24,9 36,18 31.5,33 16.5,33 12,18"
            fill="none"
            stroke={stroke}
            strokeWidth="1"
            opacity="0.36"
            strokeLinejoin="round"
          />
          <text
            x="24"
            y="30"
            textAnchor="middle"
            fill={numColor}
            fontSize={clamped >= 10 ? '15.5' : '17.5'}
            fontWeight="900"
          >
            {clamped}
          </text>
        </>
      )}

      {flat > 0 && (
        <g transform="translate(36, 37)">
          <rect
            x="-10"
            y="-7.5"
            width="20"
            height="14.5"
            rx="7"
            fill="#041220"
            stroke={stroke}
            strokeWidth="1.4"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fill="#7dd3fc"
            fontSize="9.5"
            fontWeight="900"
          >
            +{flat}
          </text>
        </g>
      )}
    </svg>
  );
};

export const SoundIcon: React.FC<{ muted: boolean; size?: number }> = ({ muted, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M4 9.5H8L13 5V19L8 14.5H4V9.5Z"
      fill="currentColor"
      opacity={muted ? 0.55 : 0.92}
    />
    {muted ? (
      <path
        d="M16.5 9.5L21 14M21 9.5L16.5 14"
        stroke="#f87171"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    ) : (
      <>
        <path
          d="M16.2 8.8C17.4 10 17.4 14 16.2 15.2"
          stroke="#38bdf8"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M18.9 6.3C21.3 9.1 21.3 14.9 18.9 17.7"
          stroke="#38bdf8"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.7"
        />
      </>
    )}
  </svg>
);
