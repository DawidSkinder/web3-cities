import { districtMotif } from '../../scene/towerFacade';
import { buildTowerSegments } from '../../scene/towerSegments';
import { districtPlan, type CardTower, type Lot } from './data';

const grid = Array.from({ length: 11 }, (_, i) => {
  const y = (i - 5) * 8;
  return `M-80,${y - 40}l160,80M-80,${y + 40}l160,-80`;
}).join('');

/** A small architectural sketch. Compress very tall shafts so the setbacks stay legible. */
export function TowerDrawing({ tower }: { tower: CardTower }) {
  const segments = buildTowerSegments(tower);
  const motif = districtMotif(tower.districtId);
  const span = tower.footprintX + tower.footprintZ;
  const width = Math.max(28, Math.min(60, 76 / Math.sqrt(tower.height / span)));
  const scale = width / span;
  const rise = (84 - width / 4) / Math.max(...segments.map(s => s.y + s.height / 2));

  return (
    <svg className="tower-card__drawing" viewBox="-76 -96 152 120" aria-hidden="true">
      <path className="tower-card__grid" d={grid} stroke="currentColor" opacity="0.32" />
      <path d="M-44 0L0 -22L44 0L0 22Z" stroke="currentColor" fill="currentColor" fillOpacity="0.1" />
      <path d="M-56 0H-36 M36 0H56 M0 16V24 M0 -22V-84" stroke="currentColor" opacity="0.64" />
      <g stroke="var(--card-ink)" strokeLinejoin="round">
        {segments.map(s => {
          const x = (s.ox ?? 0) * scale, z = (s.oz ?? 0) * scale;
          const w = s.sx * scale, d = s.sz * scale, h = s.height * rise;
          const cx = x - z + (w - d) / 2;
          const cy = (x + z) / 2 + (w + d) / 4 - (s.y - s.height / 2) * rise;
          const floors = Math.floor(h / 6);
          return (
            <g key={s.id} transform={`translate(${cx} ${cy})`}>
              <path d={`M0 0l${-w},${-w / 2}v${-h}l${w},${w / 2}Z`} fill="var(--card-face)" />
              <path d={`M0 0l${d},${-d / 2}v${-h}l${-d},${d / 2}Z`} fill="var(--card-shade)" />
              <path d={`M0 ${-h}l${-w},${-w / 2}l${d},${-d / 2}l${w},${w / 2}Z`} fill="var(--card-light)" />
              {floors > 0 && (
                <>
                  <path fill="none" strokeOpacity="0.6" d={`M${-w} ${-w / 2}L0 ${-h}L${d} ${-d / 2}`} />
                  <path fill="none" strokeDasharray="2 2" strokeOpacity="0.8"
                    d={Array.from({ length: floors }, (_, i) => {
                      const y = -h * (i + 1) / (floors + 1);
                      return `M${-w} ${y - w / 2}L0 ${y}l${d} ${-d / 2}`;
                    }).join('')} />
                </>
              )}
              {s.isTop && <path transform={`matrix(1 .5 -1 .5 0 ${-h})`}
                d={`M${-w * .8} ${-d * .8}h${w * .6}v${d * .6}h${-w * .6}Z`} fill="var(--card-shade)" />}
              {s.y - s.height / 2 < 0.0001 && (
                <g transform={`matrix(1 -.5 0 1 0 0) scale(${d} ${Math.min(h, 8)})`} stroke="none" fill="var(--card-ink)">
                  <rect x=".32" y="-.72" width=".36" height=".72" fill="var(--card-shade)" />
                  <path d="M.23 -.84h.54v.12H.23z M.46 -.64h.08V0H.46z" />
                  {motif === 0 && <path d="M.20 -.84h.06V0H.2zM.74 -.84H.8V0H.74z" />}
                  {motif === 1 && <path d="M.23 -1h.54v.08H.23z" />}
                </g>
              )}
              {motif === 2 && h > 6 && <path d={`M0 ${-h + 3}l${d} ${-d / 2}`} strokeWidth="2" />}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

export function BasePlan({ baseW, baseD }: Pick<Lot, 'baseW' | 'baseD'>) {
  const scale = 36 / (baseW + baseD);
  const w = baseW * scale, d = baseD * scale;
  return (
    <svg viewBox="-24 -24 48 48" aria-hidden="true" fill="none" stroke="currentColor">
      <g transform={`matrix(1 .5 -1 .5 0 -4) translate(${-w / 2} ${-d / 2})`}>
        <rect width={w} height={d} fill="currentColor" fillOpacity="0.24" />
        <path opacity="0.6" d={`M${w / 3} 0v${d} M${2 * w / 3} 0v${d} M0 ${d / 3}h${w} M0 ${2 * d / 3}h${w}`} />
        <path transform={`translate(0 ${d + 4})`} d={`M0 -2v4 M0 0h${w} M${w} -2v4`} />
        <path transform={`translate(${w + 4} 0)`} d={`M-2 0h4 M0 0v${d} M-2 ${d}h4`} />
      </g>
    </svg>
  );
}

export function DistrictMap({ members, sequence }: { members: readonly Lot[]; sequence: number }) {
  const lots = districtPlan(members);
  const selected = lots.find(lot => lot.sequence === sequence);
  return (
    <svg viewBox="-24 -24 48 48" aria-hidden="true" fill="currentColor">
      <path d="M-23 -16v-7h7M16 -23h7v7M23 16v7h-7M-16 23h-7v-7" fill="none" stroke="currentColor" opacity="0.6" />
      <path d="M-20 0h40M0 -20v40" stroke="currentColor" opacity="0.24" strokeDasharray="2 2" />
      {lots.map(lot => <rect key={lot.sequence} x={lot.x - lot.width / 2} y={lot.y - lot.depth / 2}
        width={lot.width} height={lot.depth} opacity="0.8" />)}
      {selected && <>
        <circle cx={selected.x} cy={selected.y} r="5" stroke="currentColor" fill="var(--card-shade)" />
        <circle cx={selected.x} cy={selected.y} r="2" fill="var(--card-ink)" />
      </>}
    </svg>
  );
}

export function RankMap({ x, z, districtId }: Pick<Lot, 'x' | 'z' | 'districtId'>) {
  const angle = Math.atan2(z, x);
  const radius = (districtId + 1) * 5;
  return (
    <svg viewBox="-24 -24 48 48" aria-hidden="true" fill="none" stroke="currentColor">
      {[5, 10, 15, 20].map(r => <circle key={r} r={r} opacity={r === radius ? 1 : 0.36} />)}
      <circle cx={radius * Math.cos(angle)} cy={radius * Math.sin(angle)} r="3" fill="var(--card-ink)" />
    </svg>
  );
}
