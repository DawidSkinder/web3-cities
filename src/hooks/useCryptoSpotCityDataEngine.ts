import { useEffect, useState } from 'react';
import type { CryptoCityPreset } from '../data/cryptoCity/presets';
import { clearBlockEventStore, publishBlockEvent, publishFeedStatus } from '../data/trades/blockEventStore';
import type { CryptoSpotCityDataEngine } from '../data/trades/CryptoSpotCityDataEngine';

export function useCryptoSpotCityDataEngine(options: { enabled: boolean; preset: CryptoCityPreset }) {
  const { enabled, preset } = options;

  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
    if (!enabled) {
      clearBlockEventStore();
      return;
    }

    clearBlockEventStore();

    let disposed = false;
    let engine: CryptoSpotCityDataEngine | undefined;
    let unsubscribe: (() => void) | undefined;
    void import('../data/trades/CryptoSpotCityDataEngine').then((module) => {
      if (disposed) return;
      const { CryptoSpotCityDataEngine } = module;
      engine = new CryptoSpotCityDataEngine({
        preset,
        windowMs: preset.engine.windowMs,
        graceMs: preset.engine.graceMs,
        onFeedStatus: publishFeedStatus,
        logWindows: import.meta.env.DEV
      });

      unsubscribe = engine.subscribe((event) => {
        publishBlockEvent(event);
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
      clearBlockEventStore();
    };
  }, [enabled, preset]);
  return failed;
}
