import { memo, type CSSProperties } from 'react';
import type { UiMetricPanel } from './cityMetrics';
import './city-data-panel.css';

const grid = Array.from({ length: 11 }, (_, i) =>
  `M0 ${i * 8 - 12}l128 64M0 ${i * 8 + 52}l128 -64`).join('');

// Paint back to front. The record occupies the central lot, with the smaller
// towers staggered to keep their rooflines visible.
const lots = [[64, 52, 5], [44, 60, 2], [84, 60, 3], [24, 68, 6], [64, 68, 0],
  [104, 68, 7], [44, 76, 4], [84, 76, 1], [64, 84, 8]];

function Skyline({ values, highlight }: { values: number[]; highlight: number }) {
  const peak = Math.max(1, ...values);
  return (
    <svg className="city-data__skyline" viewBox="0 0 128 92" fill="none" aria-hidden="true">
      <path d={grid} stroke="currentColor" opacity=".32" className="city-data__grid" />
      <path d="M4 60l60-24 60 24-60 24Z" stroke="currentColor" fill="currentColor" fillOpacity=".06" opacity=".56" />
      {lots.map(([x, y, i]) => {
        if (!(values[i] > 0)) return null;
        const h = Math.min(y - 20, Math.round(8 + 40 * Math.sqrt(values[i] / peak)));
        const w = i === 0 ? 12 : 8;
        const d = w / 2;
        return (
          <g key={i} transform={`translate(${x} ${y})`} opacity={highlight < 0 || i === highlight ? 1 : 0.46} stroke={i === highlight || i === 0 ? 'var(--ui-text-primary)' : 'var(--data-light)'} strokeLinejoin="round">
            <path d={`M0 0l${-w} ${-d}v${-h}l${w} ${d}Z`} fill="var(--data-face)" />
            <path d={`M0 0l${w} ${-d}v${-h}l${-w} ${d}Z`} fill="var(--data-shade)" />
            <path d={`M0 ${-h}l${-w} ${-d}l${w} ${-d}l${w} ${d}Z`} fill={i === highlight || i === 0 ? 'var(--ui-text-primary)' : 'var(--data-light)'} />
            <path strokeDasharray="2 2" opacity=".8" d={Array.from({ length: Math.floor((h - 1) / 5) },
              (_, row) => `M${-w} ${-d - (row + 1) * 5}l${w} ${d}l${w} ${-d}`).join('')} />
          </g>
        );
      })}
    </svg>
  );
}

function BlockStack() {
  return (
    <svg className="city-data__stack" viewBox="0 0 40 40" stroke="currentColor" strokeLinejoin="round" fill="none" aria-hidden="true">
      {[16, 8, 0].map(y => (
        <path key={y} transform={`translate(0 ${y})`} d="M2 12l18-9 18 9-18 9Z" fill="var(--data-shade)" />
      ))}
      <path d="M2 12l18-9 18 9-18 9Z" fill="currentColor" fillOpacity=".32" />
      <path d="M11 8l18 9M11 17l18-9M20 21v16" opacity=".72" />
    </svg>
  );
}

function FlowBars({ values }: { values: number[] }) {
  const peak = Math.max(1, ...values);
  return (
    <svg className="city-data__flow" viewBox="0 0 100 40" preserveAspectRatio="none" role="img"
      aria-label="Buy volume over the last minute, in three-second intervals">
      <title>Each bar shows three seconds of buys, with the newest on the right.</title>
      <path d="M0 4h100M0 20h100M0 36h100" stroke="currentColor" strokeDasharray="2 3" opacity=".36" />
      {values.map((value, i) => {
        const height = 32 * value / peak;
        return <rect key={i} x={i * 5} y={36 - height} width="3" height={height} fill="currentColor" />;
      })}
    </svg>
  );
}

function Direction({ trend }: { trend: 'Up' | 'Down' | 'Flat' }) {
  const angle = trend === 'Up' ? -45 : trend === 'Down' ? 45 : 0;
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M1 8h13M8 2l6 6-6 6" transform={`rotate(${angle} 8 8)`} />
    </svg>
  );
}

export const CityDataPanel = memo(function CityDataPanel({ panel, hoveredId }: { panel: UiMetricPanel; hoveredId?: string | number }) {
  const crypto = panel.kind === 'crypto' ? panel : null;
  const market = panel.kind === 'market' ? panel.market : null;
  const accent = crypto ? { '--data-accent': crypto.accent } as CSSProperties : undefined;
  return (
    <section className="web3-ui__panel web3-ui__panel--data city-data" aria-label={panel.title} style={accent}>
      <header>
        {crypto ? (
          <div>
            <h2>{crypto.ticker} City value</h2>
            <strong className="city-data__total">{crypto.total}</strong>
          </div>
        ) : (
          <div>
            <h2>Market breadth</h2>
            {market ? <>
              <div className="city-data__breadth">
                <strong>{market.positive}</strong> up <strong>{market.negative}</strong> down
              </div>
              <div className="city-data__split" aria-hidden="true">
                <span style={{ flexGrow: market.positive }} />
                <span style={{ flexGrow: market.negative }} />
              </div>
            </> : <strong>{panel.kind === 'market' && panel.unavailable ? 'Unavailable' : 'Loading…'}</strong>}
          </div>
        )}
        <Skyline values={panel.skyline} highlight={hoveredId == null ? -1 : panel.skylineIds.indexOf(hoveredId)} />
      </header>
      {(crypto || market) && (
        <dl className="city-data__record">
          <dt><BlockStack />{crypto ? 'Largest block' : 'Top volume'}</dt>
          <dd>
            <strong>{crypto ? crypto.largest : market?.volume.value}</strong>
            <span>{crypto ? crypto.amount : market?.volume.symbol}</span>
          </dd>
        </dl>
      )}
      {crypto && (
        <div className="city-data__pair">
          <dl><dt>Buy flow (1m)</dt><dd>{crypto.flow}</dd></dl>
          <FlowBars values={crypto.buckets} />
          <dl>
            <dt>Flow trend</dt>
            <dd className="city-data__trend">
              {(crypto.trend === 'Up' || crypto.trend === 'Down' || crypto.trend === 'Flat') && <Direction trend={crypto.trend} />}
              {crypto.trend} {crypto.change}
            </dd>
          </dl>
        </div>
      )}
      {market && (
        <div className="city-data__pair city-data__leaders">
          {[market.gainer, market.loser].map((leader, i) => (
            <dl key={i}>
              <dt>{i ? 'Top loser' : 'Top gainer'}</dt>
              <dd>
                <Direction trend={leader.change > 0 ? 'Up' : leader.change < 0 ? 'Down' : 'Flat'} />
                {leader.value}
                <span>{leader.symbol}</span>
              </dd>
            </dl>
          ))}
        </div>
      )}
      <p>{panel.microcopy}</p>
    </section>
  );
});
