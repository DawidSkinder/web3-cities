import { useCallback, useEffect, useState } from 'react';
import { BtcSpotCityScene } from './scene/BtcSpotCityScene';
import { getCryptoCityPreset } from './data/cryptoCity/presets';
import { useCryptoSpotCityDataEngine } from './hooks/useCryptoSpotCityDataEngine';
import { useTopCoinsSkylineEngine } from './hooks/useTopCoinsSkylineEngine';
import { isCryptoCityMode, resolveCityMode, writeCityModeToUrl } from './lib/cityMode';

export default function App() {
  const [mode, setMode] = useState(resolveCityMode);
  useEffect(() => {
    const onPopState = () => setMode(resolveCityMode());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const changeMode = useCallback((nextMode: typeof mode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    writeCityModeToUrl(nextMode);
  }, [mode]);

  const crypto = isCryptoCityMode(mode);
  const preset = getCryptoCityPreset(crypto ? mode : 'btc');
  const cryptoFailed = useCryptoSpotCityDataEngine({ enabled: crypto, preset });
  const marketFailed = useTopCoinsSkylineEngine({ enabled: !crypto });

  return <BtcSpotCityScene key={mode} mode={mode} onModeChange={changeMode}
    dataFailed={crypto ? cryptoFailed : marketFailed} />;
}
