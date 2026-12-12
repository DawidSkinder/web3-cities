import { memo, type CSSProperties } from 'react';
import type { CryptoCityPreset } from '../../data/cryptoCity/presets';
import { cardDetails, type CardTower, type Lot } from './data';
import { BasePlan, DistrictMap, RankMap, TowerDrawing } from './diagrams';
import './tower-hover-card.css';

type TowerHoverCardProps = { tower: CardTower } & (
  | { variant: 'market' }
  | { variant: 'crypto'; preset: CryptoCityPreset; members: readonly Lot[] }
);

export const TowerHoverCard = memo(function TowerHoverCard(props: TowerHoverCardProps) {
  const { tower } = props;
  const crypto = props.variant === 'crypto' ? props : null;
  const theme = crypto?.preset.theme;
  const { title, subtitle, metrics, location } = cardDetails(tower, crypto?.preset.assetTicker);
  const style = theme ? {
    '--card-accent': theme.primary,
    '--card-ink': theme.labelTextPrimary,
    '--card-light': theme.labelTextSecondary
  } as CSSProperties : undefined;
  return (
    <div role="tooltip" className="tower-card" style={style}>
      <div className="tower-card__header">
        <div>
          <strong className={`tower-card__title${title.length > 7 ? ' tower-card__title--long' : ''}`}>{title}</strong>
          <div className="tower-card__amount">{subtitle}</div>
        </div>
        <TowerDrawing tower={tower} />
      </div>
      <dl className="tower-card__metrics">
        {metrics.map(metric => (
          <div key={metric.label}>
            <dt>{metric.label}</dt>
            <dd>{metric.value}</dd>
          </div>
        ))}
      </dl>
      <dl className="tower-card__plans">
        <div>
          <dt>
            {crypto ? <DistrictMap members={crypto.members} sequence={tower.sequence} /> : <RankMap x={tower.x} z={tower.z} districtId={tower.districtId} />}
            {location.label}
          </dt>
          <dd>{location.value}</dd>
        </div>
        <div>
          <dt><BasePlan baseW={tower.baseW} baseD={tower.baseD} />Base</dt>
          <dd>{tower.baseW.toFixed(2)} × {tower.baseD.toFixed(2)}</dd>
        </div>
      </dl>
    </div>
  );
});
