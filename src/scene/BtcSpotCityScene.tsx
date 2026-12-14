import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { getCryptoCityPreset } from '../data/cryptoCity/presets';
import { useTopCoinsStore } from '../data/topCoins/topCoinsStore';
import { useBlockEventStore } from '../data/trades/blockEventStore';
import type { CityMode } from '../lib/cityMode';
import { isCryptoCityMode } from '../lib/cityMode';
import { Web3CitiesUi } from '../ui/Web3CitiesUi';
import { useMarketMetrics } from '../hooks/useMarketMetrics';
import { deriveBtcCityMetrics } from '../ui/cityMetrics';

const CryptoCity = lazy(() => import('./BtcSpotBuysSandbox').then(m => ({ default: m.BtcSpotBuysSandbox })));
const MarketCity = lazy(() => import('./TopCoinsSkylineSandbox').then(m => ({ default: m.TopCoinsSkylineSandbox })));

type Props = {
  mode: CityMode;
  onModeChange: (mode: CityMode) => void;
  dataFailed: boolean;
};

function CityPanel({ mode, onModeChange, dataFailed, message }: Props & { message?: string }) {
  const { latest } = useTopCoinsStore();
  const { events, feed } = useBlockEventStore();
  const market = useMarketMetrics(mode === 'top200' ? latest : null);
  const panel = isCryptoCityMode(mode)
    ? deriveBtcCityMetrics({ towers: [], events, preset: getCryptoCityPreset(mode), feed })
    : { ...market };
  if (panel.kind === 'crypto') {
    // Park substitutions belong to the renderer. Don't invent totals without its decisions.
    panel.total = panel.largest = '—';
    panel.amount = '';
  }
  if (dataFailed) {
    if (panel.kind === 'market') panel.unavailable = true;
    if (panel.kind === 'crypto' || !latest?.items.length) panel.microcopy = 'City data unavailable';
  }
  return <>
    <Web3CitiesUi mode={mode} onModeChange={onModeChange} metricPanel={panel}
      cinematicFlyoverEnabled={false} sceneUnavailable={!!message} />
    {message && <div className="web3-ui__panel city-recovery" role="alert">
      <p>{message}</p>
      <button type="button" className="web3-ui__help-trigger" onClick={() => window.location.reload()}>Retry</button>
    </div>}
  </>;
}

class SceneBoundary extends Component<Props & { children: ReactNode }> {
  state = { message: '' };
  static getDerivedStateFromError(error: Error) {
    const message = error?.message ?? '';
    if (/webgl|context/i.test(message)) return { message: 'WebGL is unavailable. Check your browser’s graphics settings.' };
    if (/market layout/i.test(message)) return { message: 'The market layout could not be calculated.' };
    return { message: 'The 3D city could not load.' };
  }
  render() {
    return this.state.message ? <CityPanel {...this.props} message={this.state.message} /> : this.props.children;
  }
}

export function BtcSpotCityScene(props: Props) {
  const { mode, onModeChange, dataFailed } = props;
  const [graphicsFailed, setGraphicsFailed] = useState(false);
  useEffect(() => {
    // Detached canvases lose their contexts during normal mode changes.
    let timer: number | undefined;
    const lost = (event: Event) => {
      const canvas = event.target;
      if (!(canvas instanceof HTMLCanvasElement) || !canvas.isConnected) return;
      event.preventDefault();
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { if (canvas.isConnected) setGraphicsFailed(true); }, 5000);
    };
    const restored = () => window.clearTimeout(timer);
    document.addEventListener('webglcontextlost', lost, true);
    document.addEventListener('webglcontextrestored', restored, true);
    return () => {
      restored();
      document.removeEventListener('webglcontextlost', lost, true);
      document.removeEventListener('webglcontextrestored', restored, true);
    };
  }, []);

  if (dataFailed) return <CityPanel {...props} message="The city data module could not load." />;
  if (graphicsFailed) return <CityPanel {...props} message="The graphics connection was lost." />;
  return (
    <SceneBoundary {...props}>
      <Suspense fallback={<CityPanel {...props} />}>
        {isCryptoCityMode(mode)
          ? <CryptoCity mode={mode} preset={getCryptoCityPreset(mode)} onModeChange={onModeChange} />
          : <MarketCity onModeChange={onModeChange} />}
      </Suspense>
    </SceneBoundary>
  );
}
