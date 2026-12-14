import { useEffect, useMemo, useState } from 'react';
import { MARKET_DELAY_MS, type TopCoinsSnapshot } from '../data/topCoins/types';
import { deriveMarketCityMetrics } from '../ui/cityMetrics';

// The age label must change even if the next network poll is still pending.
export function useMarketMetrics(snapshot: TopCoinsSnapshot | null) {
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!snapshot?.asOf) return;
    const remaining = snapshot.asOf + MARKET_DELAY_MS - Date.now();
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setRevision(v => v + 1), remaining);
    return () => window.clearTimeout(timer);
  }, [snapshot]);
  return useMemo(() => deriveMarketCityMetrics(snapshot), [snapshot, revision]);
}
