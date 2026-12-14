import { useEffect, useState } from 'react';
import { publishTopCoinsSnapshot } from '../data/topCoins/topCoinsStore';
import type { TopCoinsDataEngine } from '../data/topCoins/TopCoinsDataEngine';

export function useTopCoinsSkylineEngine(options: { enabled: boolean }) {
  const { enabled } = options;

  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
    if (!enabled) {
      return;
    }

    let disposed = false;
    let engine: TopCoinsDataEngine | undefined;
    let unsubscribe: (() => void) | undefined;
    void import('../data/topCoins/TopCoinsDataEngine').then((module) => {
      if (disposed) return;
      const { TopCoinsDataEngine } = module;
      engine = new TopCoinsDataEngine({
        pollMs: Number(import.meta.env.VITE_TOP_COINS_POLL_MS ?? 60_000),
        limit: Number(import.meta.env.VITE_TOP_COINS_LIMIT ?? 150)
      });

      unsubscribe = engine.subscribe((snapshot) => {
        publishTopCoinsSnapshot(snapshot);
      });

      engine.start();
    }).catch(error => {
      if (disposed) return;
      console.error('City data failed to start', error);
      setFailed(true);
    });

    return () => {
      disposed = true;
      unsubscribe?.();
      engine?.stop();
    };
  }, [enabled]);
  return failed;
}
