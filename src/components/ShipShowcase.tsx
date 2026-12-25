import React, { useMemo, useState } from 'react';
import { HEX_R } from '../game/generator';
import {
  AdventurerIcon,
  HARVESTER_SPEC,
  HarvesterArtwork,
  HarvesterIcon,
  XNYX_HULL_PARAMS,
  XNYX_SHIP_SPECS,
  XnyxShipArtwork,
  XnyxShipIcon,
  buildInvertedXnyxHull,
  type XnyxShipKind,
} from './Icons';

interface ShipShowcaseProps {
  onBack: () => void;
}

type LayoutMode = 'top_bottom' | 'centered' | 'with_str';

type PaletteId = 'default' | 'blue' | 'green' | 'yellow' | 'orange' | 'red';

const PALETTES: Array<{ id: PaletteId; label: string; color?: string }> = [
  { id: 'default', label: 'Class Default' },
  { id: 'blue', label: 'Blue 85%+', color: '#38bdf8' },
  { id: 'green', label: 'Green 65%+', color: '#4ade80' },
  { id: 'yellow', label: 'Yellow 45%+', color: '#facc15' },
  { id: 'orange', label: 'Orange 25%+', color: '#fb923c' },
  { id: 'red', label: 'Red <20%', color: '#f87171' },
];

const ZOOM_LEVELS = [0.75, 1, 1.25, 1.5] as const;

function axialPx(q: number, r: number): [number, number] {
  return [q * (HEX_R * 1.5), (r + q / 2) * (HEX_R * Math.sqrt(3))];
}

interface PreviewNode {
  id: string;
  q: number;
  r: number;
  label: string;
  kind: 'hero' | 'hazard' | 'ruins' | 'boss' | XnyxShipKind;
}

const PREVIEW_NODES: PreviewNode[] = [
  { id: 'hero', q: 0, r: 0, label: 'Voidhawk', kind: 'hero' },
  { id: 'drone', q: 0, r: -1, label: 'Drone', kind: 'rat' },
  { id: 'corvette', q: 1, r: -1, label: 'Corvette', kind: 'skeleton' },
  { id: 'pathkeeper', q: 1, r: 0, label: 'Pathkeeper', kind: 'jailer' },
  { id: 'frigate', q: 0, r: 1, label: 'Frigate', kind: 'orc' },
  { id: 'cruiser', q: -1, r: 1, label: 'Cruiser', kind: 'golem' },
  { id: 'destroyer', q: -1, r: 0, label: 'Destroyer', kind: 'shadow_knight' },
  { id: 'harvester', q: -2, r: 1, label: 'Harvester', kind: 'boss' },
  { id: 'hazard', q: 2, r: -1, label: 'Radiation', kind: 'hazard' },
  { id: 'ruins', q: 2, r: 0, label: 'Ruins', kind: 'ruins' },
];

const PREVIEW_EDGES: Array<[string, string]> = [
  ['hero', 'drone'],
  ['hero', 'corvette'],
  ['hero', 'pathkeeper'],
  ['hero', 'frigate'],
  ['hero', 'cruiser'],
  ['hero', 'destroyer'],
  ['drone', 'corvette'],
  ['corvette', 'pathkeeper'],
  ['pathkeeper', 'frigate'],
  ['frigate', 'cruiser'],
  ['cruiser', 'destroyer'],
  ['destroyer', 'drone'],
  ['cruiser', 'harvester'],
  ['destroyer', 'harvester'],
  ['corvette', 'hazard'],
  ['pathkeeper', 'hazard'],
  ['pathkeeper', 'ruins'],
  ['hazard', 'ruins'],
];

const DropMicroBadge: React.FC<{ kind: 'module' | 'key' | 'consumable'; x: number; y: number }> = ({
  kind,
  x,
  y,
}) => {
  if (kind === 'module') {
    return (
      <g transform={`translate(${x}, ${y})`}>
        <circle r="4.6" fill="#081421" stroke="#38bdf8" strokeWidth="1" />
        <polygon points="0,-3 0.9,-0.9 3,0 0.9,0.9 0,3 -0.9,0.9 -3,0 -0.9,-0.9" fill="#7dd3fc" />
      </g>
    );
  }
  if (kind === 'key') {
    return (
      <g transform={`translate(${x}, ${y})`}>
        <circle r="4.8" fill="#1d1607" stroke="#facc15" strokeWidth="1.05" />
        <circle cx="-1.3" cy="0" r="1.4" fill="none" stroke="#fde047" strokeWidth="0.9" />
        <path d="M 0.2 0 H 2.8 M 2 0 V 1.5" stroke="#fde047" strokeWidth="0.9" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect x="-4.8" y="-3.6" width="9.6" height="7.2" rx="2.2" fill="#190e26" stroke="#d8b4fe" strokeWidth="1" />
      <polygon points="0,-2 2,0 0,2 -2,0" fill="#e9d5ff" />
    </g>
  );
};

export const ShipShowcase: React.FC<ShipShowcaseProps> = ({ onBack }) => {
  const [zoom, setZoom] = useState<(typeof ZOOM_LEVELS)[number]>(1);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('top_bottom');
  const [paletteId, setPaletteId] = useState<PaletteId>('default');

  const activePalette = PALETTES.find((p) => p.id === paletteId);
  const overrideColor = activePalette?.color;

  const blueprint = useMemo(() => {
    const p = XNYX_HULL_PARAMS.jailer;
    return { p, h: buildInvertedXnyxHull(p) };
  }, []);

  const nodePositions = useMemo(() => {
    const map: Record<string, { node: PreviewNode; x: number; y: number }> = {};
    for (const n of PREVIEW_NODES) {
      const [x, y] = axialPx(n.q, n.r);
      map[n.id] = { node: n, x, y };
    }
    return map;
  }, []);

  // ViewBox centered over the 10-node cluster (Harvester on left through Ruins on right)
  const vbWidth = 298 / zoom;
  const vbHeight = 198 / zoom;
  const vbCenterX = 0;
  const vbCenterY = 2;

  return (
    <div className="showcase-page">
      <div className="showcase-inner">
        <header className="showcase-header">
          <div>
            <span className="title-badge">Visual Prototype</span>
            <h1 className="showcase-title">Ship Prototypes</h1>
            <p className="showcase-sub">
              All-Convex Voidhawk vs. Harsh 90° Xnyx Fleet — detail art &amp; true 1:1 map scale.
            </p>
          </div>
          <button className="btn btn-secondary" onClick={onBack}>
            ← Back to Game
          </button>
        </header>

        {/* Section 1: Silhouette Contrast & 1:1 Pixel Lineup */}
        <section className="showcase-section">
          <h2 className="showcase-h2">Silhouette Contrast</h2>
          <div className="showcase-contrast-grid">
            <div className="showcase-contrast-card">
              <div className="showcase-art-well">
                <AdventurerIcon size={92} />
              </div>
              <div>
                <div className="showcase-card-title">Player Voidhawk (All-Convex)</div>
                <p className="showcase-card-desc">
                  Smooth convex teardrop curve all the way around — no bottom indent, all surfaces point outward.
                </p>
              </div>
            </div>

            <div className="showcase-contrast-card">
              <div className="showcase-art-well">
                <svg width={96} height={96} viewBox="-34 -30 68 60" aria-label="Xnyx 90 degree geometry diagram">
                  {/* Subtle construction lines showing true 90° flank normals */}
                  <line
                    x1={blueprint.h.edgeR((blueprint.p.sideT1 + blueprint.p.sideT2) / 2)[0]}
                    y1={blueprint.h.edgeR((blueprint.p.sideT1 + blueprint.p.sideT2) / 2)[1]}
                    x2={blueprint.h.sideTipR[0] + blueprint.h.nR[0] * 4}
                    y2={blueprint.h.sideTipR[1] + blueprint.h.nR[1] * 4}
                    stroke="#facc15"
                    strokeWidth="0.7"
                    strokeDasharray="2 2"
                    opacity="0.75"
                  />
                  <line
                    x1={blueprint.h.edgeL((blueprint.p.sideT1 + blueprint.p.sideT2) / 2)[0]}
                    y1={blueprint.h.edgeL((blueprint.p.sideT1 + blueprint.p.sideT2) / 2)[1]}
                    x2={blueprint.h.sideTipL[0] + blueprint.h.nL[0] * 4}
                    y2={blueprint.h.sideTipL[1] + blueprint.h.nL[1] * 4}
                    stroke="#facc15"
                    strokeWidth="0.7"
                    strokeDasharray="2 2"
                    opacity="0.75"
                  />
                  <line
                    x1="0"
                    y1={blueprint.p.yTop}
                    x2="0"
                    y2={blueprint.p.yTop - blueprint.p.topLen - 4}
                    stroke="#38bdf8"
                    strokeWidth="0.7"
                    strokeDasharray="2 2"
                    opacity="0.75"
                  />
                  <XnyxShipArtwork kind="jailer" />
                  <text x="20.5" y="10.5" fill="#fde047" fontSize="5.6" fontWeight="800">
                    90°
                  </text>
                  <text x="-27.5" y="10.5" fill="#fde047" fontSize="5.6" fontWeight="800">
                    90°
                  </text>
                </svg>
              </div>
              <div>
                <div className="showcase-card-title">Xnyx Geometry Rule</div>
                <p className="showcase-card-desc">
                  Inverted triangle base, small sharp point perpendicular out the top, and two wider sharp points at exact 90° to the angled sides.
                </p>
              </div>
            </div>
          </div>

          <div className="showcase-ruler">
            <div className="showcase-ruler-label">1:1 True Map Pixel Scale Lineup</div>
            <div className="showcase-ruler-row">
              <div className="showcase-ruler-item">
                <div className="showcase-ruler-slot">
                  <AdventurerIcon size={15} />
                </div>
                <span className="showcase-ruler-name">Voidhawk</span>
                <span className="showcase-ruler-px">15px</span>
              </div>
              <div className="showcase-ruler-divider" />
              {XNYX_SHIP_SPECS.map((spec) => (
                <div key={spec.kind} className="showcase-ruler-item">
                  <div className="showcase-ruler-slot">
                    <XnyxShipIcon kind={spec.kind} size={spec.mapSize} rimColor={overrideColor} />
                  </div>
                  <span className="showcase-ruler-name">{spec.name.replace('Xnyx ', '')}</span>
                  <span className="showcase-ruler-px">
                    {spec.mapSize}px · {spec.strength}
                  </span>
                </div>
              ))}
              <div className="showcase-ruler-divider" />
              <div className="showcase-ruler-item">
                <div className="showcase-ruler-slot" style={{ height: 42 }}>
                  <HarvesterIcon size={HARVESTER_SPEC.mapSize} rimColor={overrideColor} />
                </div>
                <span className="showcase-ruler-name" style={{ color: '#fda4af' }}>Harvester</span>
                <span className="showcase-ruler-px">
                  {HARVESTER_SPEC.mapSize}px · {HARVESTER_SPEC.strength}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Xnyx Fleet by Class */}
        <section className="showcase-section">
          <h2 className="showcase-h2">Xnyx Fleet by Class</h2>
          <div className="showcase-class-grid">
            {XNYX_SHIP_SPECS.map((spec) => (
              <div key={spec.kind} className="showcase-class-card">
                <div className="showcase-class-art">
                  <XnyxShipIcon kind={spec.kind} size={88} rimColor={overrideColor} />
                </div>
                <div className="showcase-class-meta">
                  <div className="showcase-card-title">{spec.name}</div>
                  <div className="showcase-badge-row">
                    <span className="showcase-pill">Str {spec.strength}</span>
                    <span className={`showcase-pill ${spec.damage > 1 ? 'danger' : ''}`}>
                      {spec.damage} DMG
                    </span>
                    <span className="showcase-pill muted">{spec.mapSize}px map</span>
                  </div>
                  <div className={`drop-type-pill ${spec.dropKind}`} style={{ marginTop: 6 }}>
                    <span>Drops: {spec.dropLabel}</span>
                  </div>
                  <p className="showcase-card-desc" style={{ marginTop: 6 }}>
                    {spec.notes}
                  </p>
                </div>
              </div>
            ))}
            <div className="showcase-class-card showcase-boss-card">
              <div className="showcase-boss-art">
                <HarvesterIcon size={118} rimColor={overrideColor} />
              </div>
              <div className="showcase-class-meta">
                <span className="title-badge" style={{ marginBottom: 4 }}>Core Megastructure Boss</span>
                <div className="showcase-card-title" style={{ fontSize: 18 }}>{HARVESTER_SPEC.name}</div>
                <div className="showcase-badge-row">
                  <span className="showcase-pill danger">Str {HARVESTER_SPEC.strength}</span>
                  <span className="showcase-pill danger">{HARVESTER_SPEC.damage} DMG</span>
                  <span className="showcase-pill muted">{HARVESTER_SPEC.mapSize}px map</span>
                </div>
                <div className="drop-type-pill boss" style={{ marginTop: 8 }}>
                  <span aria-hidden="true">✦</span>
                  <span>Goal: Core Black Hole Escape ({HARVESTER_SPEC.dropLabel})</span>
                </div>
                <p className="showcase-card-desc" style={{ marginTop: 8 }}>
                  {HARVESTER_SPEC.notes}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Interactive 1:1 Map Scale Preview */}
        <section className="showcase-section">
          <h2 className="showcase-h2">Interactive 1:1 Map Preview (HEX_R = {HEX_R})</h2>

          <div className="showcase-controls">
            <div className="showcase-control-group">
              <span className="showcase-control-label">Zoom</span>
              <div className="showcase-pill-group">
                {ZOOM_LEVELS.map((z) => (
                  <button
                    key={z}
                    className={`showcase-toggle ${zoom === z ? 'active' : ''}`}
                    onClick={() => setZoom(z)}
                  >
                    {z}×
                  </button>
                ))}
              </div>
            </div>

            <div className="showcase-control-group">
              <span className="showcase-control-label">Node Layout</span>
              <div className="showcase-pill-group">
                <button
                  className={`showcase-toggle ${layoutMode === 'top_bottom' ? 'active' : ''}`}
                  onClick={() => setLayoutMode('top_bottom')}
                >
                  Top Threat / Bottom Drop
                </button>
                <button
                  className={`showcase-toggle ${layoutMode === 'centered' ? 'active' : ''}`}
                  onClick={() => setLayoutMode('centered')}
                >
                  Centered Ship (No Numbers)
                </button>
                <button
                  className={`showcase-toggle ${layoutMode === 'with_str' ? 'active' : ''}`}
                  onClick={() => setLayoutMode('with_str')}
                >
                  With Strength Numbers
                </button>
              </div>
            </div>

            <div className="showcase-control-group">
              <span className="showcase-control-label">Threat Ring</span>
              <div className="showcase-pill-group">
                {PALETTES.map((p) => (
                  <button
                    key={p.id}
                    className={`showcase-toggle ${paletteId === p.id ? 'active' : ''}`}
                    onClick={() => setPaletteId(p.id)}
                  >
                    {p.color && (
                      <span
                        className="showcase-swatch"
                        style={{ background: p.color }}
                        aria-hidden="true"
                      />
                    )}
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="showcase-map-frame">
            <svg
              className="showcase-map-svg"
              viewBox={`${vbCenterX - vbWidth / 2} ${vbCenterY - vbHeight / 2} ${vbWidth} ${vbHeight}`}
              role="img"
              aria-label="1:1 hex star chart preview of Voidhawk and all 6 Xnyx classes"
            >
              <defs>
                <radialGradient id="sc-neb" cx="46%" cy="50%" r="58%">
                  <stop offset="0%" stopColor="#0e7490" stopOpacity="0.24" />
                  <stop offset="55%" stopColor="#3b0764" stopOpacity="0.12" />
                  <stop offset="100%" stopColor="#050810" stopOpacity="0" />
                </radialGradient>
                <radialGradient id="sc-vh-hull" cx="38%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="28%" stopColor="#2563eb" />
                  <stop offset="62%" stopColor="#1e3a8a" />
                  <stop offset="100%" stopColor="#13163b" />
                </radialGradient>
                <linearGradient id="sc-vh-rim" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#bae6fd" />
                  <stop offset="100%" stopColor="#d8b4fe" />
                </linearGradient>
                <radialGradient id="sc-vh-core" cx="50%" cy="45%" r="55%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="45%" stopColor="#a5f3fc" />
                  <stop offset="100%" stopColor="#e879f9" />
                </radialGradient>
              </defs>

              <rect
                x={vbCenterX - vbWidth / 2 - 20}
                y={vbCenterY - vbHeight / 2 - 20}
                width={vbWidth + 40}
                height={vbHeight + 40}
                fill="url(#sc-neb)"
              />

              {/* Jumpgate edges */}
              {PREVIEW_EDGES.map(([aId, bId]) => {
                const a = nodePositions[aId];
                const b = nodePositions[bId];
                return (
                  <line
                    key={`${aId}-${bId}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="#38bdf8"
                    strokeWidth="1.35"
                    opacity="0.45"
                  />
                );
              })}

              {/* Star nodes */}
              {PREVIEW_NODES.map((n) => {
                const { x, y } = nodePositions[n.id];

                if (n.kind === 'hero') {
                  return (
                    <g key={n.id} transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
                      <circle
                        r="18.5"
                        fill="rgba(129,140,248,0.14)"
                        stroke="#67e8f9"
                        strokeWidth="1.6"
                        className="star-pulse"
                      />
                      <circle r="10.5" fill="#0a1220" stroke="#38bdf8" strokeWidth="1.4" />
                      {/* Exact centered all-convex Voidhawk */}
                      <path
                        d="M 0 -8.2 C 3.2 -6.8, 5.5 -2.8, 5.6 1 C 5.7 4.7, 3.3 7, 0 7 C -3.3 7, -5.7 4.7, -5.6 1 C -5.5 -2.8, -3.2 -6.8, 0 -8.2 Z"
                        fill="#050810"
                        stroke="#050810"
                        strokeWidth="2.4"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M 0 -8.2 C 3.2 -6.8, 5.5 -2.8, 5.6 1 C 5.7 4.7, 3.3 7, 0 7 C -3.3 7, -5.7 4.7, -5.6 1 C -5.5 -2.8, -3.2 -6.8, 0 -8.2 Z"
                        fill="url(#sc-vh-hull)"
                        stroke="url(#sc-vh-rim)"
                        strokeWidth="1.05"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M 0 -6.6 C -1.3 -4.2, -3.1 -1.9, -3.6 1.4 C -3.8 3.2, -2.8 5, -1.4 6.1 M 0 -6.6 C 1.3 -4.2, 3.1 -1.9, 3.6 1.4 C 3.8 3.2, 2.8 5, 1.4 6.1"
                        fill="none"
                        stroke="#e879f9"
                        strokeWidth="0.62"
                        strokeLinecap="round"
                        opacity="0.82"
                      />
                      <path
                        d="M 0 -3.9 C 1.05 -2.6, 1.25 -1.3, 0 1 C -1.25 -1.3, -1.05 -2.6, 0 -3.9 Z"
                        fill="url(#sc-vh-core)"
                        className="voidhawk-core-pulse"
                      />
                      <text y="24.5" textAnchor="middle" fill="#bae6fd" fontSize="6" fontWeight="700">
                        You
                      </text>
                    </g>
                  );
                }

                if (n.kind === 'hazard') {
                  const shipY = layoutMode === 'top_bottom' ? -2 : 0;
                  const dropX = layoutMode === 'centered' ? 10 : 0;
                  const dropY = layoutMode === 'centered' ? 9 : 11.5;
                  const ringCol = overrideColor ?? '#fb923c';
                  return (
                    <g key={n.id} transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
                      <circle r="14" fill={ringCol} opacity="0.14" />
                      <circle
                        r="12"
                        fill="#11121c"
                        stroke={ringCol}
                        strokeWidth="2.1"
                        strokeDasharray="5 2.5"
                      />
                      <g transform={`translate(0, ${shipY})`}>
                        <circle r="3" fill="#fde68a" />
                        <path
                          d="M0 -6.5a6.5 6.5 0 015.6 3.2M6.5 0a6.5 6.5 0 01-3.2 5.6M-6.5 0a6.5 6.5 0 013.2-5.6"
                          fill="none"
                          stroke="#fb923c"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                        />
                      </g>
                      <DropMicroBadge kind="consumable" x={dropX} y={dropY} />
                      {layoutMode === 'with_str' && (
                        <g transform="translate(10.5, -10.5)">
                          <circle r="5.2" fill="#050810" stroke={ringCol} strokeWidth="0.9" />
                          <text y="2" textAnchor="middle" fill="#f8fafc" fontSize="5.8" fontWeight="800">
                            10
                          </text>
                        </g>
                      )}
                      <text y="22.5" textAnchor="middle" fill="#cbd5e1" fontSize="5.8" fontWeight="700">
                        {n.label}
                      </text>
                    </g>
                  );
                }

                if (n.kind === 'boss') {
                  const ringCol = overrideColor ?? '#f43f5e';
                  const shipScale = HARVESTER_SPEC.mapSize / 58;
                  const shipY = layoutMode === 'top_bottom' ? -1.8 : 0;
                  const dropX = layoutMode === 'centered' ? HARVESTER_SPEC.ringRadius * 0.72 : 0;
                  const dropY = layoutMode === 'centered' ? HARVESTER_SPEC.ringRadius * 0.7 : HARVESTER_SPEC.ringRadius - 0.5;
                  return (
                    <g key={n.id} transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
                      <circle r={HARVESTER_SPEC.ringRadius + 3} fill={ringCol} opacity="0.16" />
                      <circle r={HARVESTER_SPEC.ringRadius} fill="#08030a" stroke={ringCol} strokeWidth="2.1" />
                      <g transform={`translate(0, ${shipY}) scale(${shipScale.toFixed(3)})`}>
                        <HarvesterArtwork rimColor={overrideColor} />
                      </g>
                      <g transform={`translate(${dropX.toFixed(1)}, ${dropY.toFixed(1)})`}>
                        <circle r="5.1" fill="#1b0d12" stroke="#fde68a" strokeWidth="1.05" />
                        <text y="2.2" textAnchor="middle" fill="#fef08a" fontSize="6.4" fontWeight="800">
                          ✦
                        </text>
                      </g>
                      {layoutMode === 'with_str' && (
                        <g transform="translate(15.5, -15.5)">
                          <circle r="5.5" fill="#050810" stroke={ringCol} strokeWidth="0.95" />
                          <text y="2" textAnchor="middle" fill="#ffe4e6" fontSize="6" fontWeight="800">
                            {HARVESTER_SPEC.strength}
                          </text>
                        </g>
                      )}
                      <text y={HARVESTER_SPEC.ringRadius + 10.5} textAnchor="middle" fill="#fda4af" fontSize="6" fontWeight="800">
                        {n.label}
                      </text>
                    </g>
                  );
                }

                if (n.kind === 'ruins') {
                  return (
                    <g key={n.id} transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
                      <circle r="11" fill="#1c150c" stroke="#eab308" strokeWidth="1.7" />
                      <rect
                        x="-4.5"
                        y="-3.5"
                        width="9"
                        height="7"
                        rx="1.5"
                        fill="#ca8a04"
                        stroke="#fef08a"
                        strokeWidth="0.9"
                      />
                      <text y="22.5" textAnchor="middle" fill="#fde68a" fontSize="5.8" fontWeight="700">
                        {n.label}
                      </text>
                    </g>
                  );
                }

                const spec = XNYX_SHIP_SPECS.find((s) => s.kind === n.kind)!;
                const defaultRim =
                  spec.kind === 'rat'
                    ? '#38bdf8'
                    : spec.kind === 'skeleton'
                      ? '#34d399'
                      : spec.kind === 'jailer'
                        ? '#facc15'
                        : spec.kind === 'orc'
                          ? '#fb923c'
                          : spec.kind === 'golem'
                            ? '#fb7185'
                            : '#f43f5e';
                const ringCol = overrideColor ?? defaultRim;
                const shipScale = spec.mapSize / 46;
                const shipY = layoutMode === 'top_bottom' ? -2.2 : 0;
                const dropX = layoutMode === 'centered' ? spec.ringRadius * 0.78 : 0;
                const dropY = layoutMode === 'centered' ? spec.ringRadius * 0.72 : spec.ringRadius - 0.5;

                return (
                  <g key={n.id} transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
                    <circle r={spec.ringRadius + 2} fill={ringCol} opacity="0.14" />
                    <circle r={spec.ringRadius} fill="#0d1320" stroke={ringCol} strokeWidth="1.8" />
                    <g transform={`translate(0, ${shipY}) scale(${shipScale.toFixed(3)})`}>
                      <XnyxShipArtwork kind={spec.kind} rimColor={overrideColor} />
                    </g>
                    <DropMicroBadge kind={spec.dropKind} x={dropX} y={dropY} />
                    {layoutMode === 'with_str' && (
                      <g transform={`translate(${(spec.ringRadius * 0.78).toFixed(1)}, ${(-spec.ringRadius * 0.78).toFixed(1)})`}>
                        <circle r="5.2" fill="#050810" stroke={ringCol} strokeWidth="0.9" />
                        <text y="2" textAnchor="middle" fill="#f8fafc" fontSize="5.8" fontWeight="800">
                          {spec.strength}
                        </text>
                      </g>
                    )}
                    <text y={spec.ringRadius + 10.5} textAnchor="middle" fill="#cbd5e1" fontSize="5.8" fontWeight="700">
                      {n.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          <p className="showcase-footnote">
            Showing actual hex spacing (<code>HEX_R = {HEX_R}</code>) so you can judge spacing between neighboring Xnyx silhouettes, drop badges, and your centered Voidhawk.
          </p>
        </section>
      </div>
    </div>
  );
};
