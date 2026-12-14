import { useEffect, useRef, useState } from 'react';
import { CityPicker } from './city-picker/city-picker';
import type { CityMode } from '../lib/cityMode';
import { CRYPTO_CITY_PRESETS } from '../data/cryptoCity/presets';
import type { UiMetricPanel } from './cityMetrics';
import { CityDataPanel } from './city-data-panel';
import web3CitiesLogoUrl from '../assets/web3cities_logo_2027.svg';

type HelpKey = 'mouse' | 'keyboard' | null;
const MOBILE_BREAKPOINT_PX = 640;
const MOBILE_ZOOM_OUT_LABEL = 'Zoom out camera';
const MOBILE_ZOOM_IN_LABEL = 'Zoom in camera';
const MOBILE_NOTICE_STORAGE_KEY = 'web3-cities:mobile-notice-dismissed:v1';

const marketDescription = 'Taller towers highlight stronger gains. The most traded assets cluster near the centre.';
const cryptoDescription = 'Each tower represents three seconds of trading. The beam marks the tallest tower.';

const MOUSE_CONTROLS = [
  ['Left mouse drag', 'Orbit manually and enter user-control mode'],
  ['Mouse wheel', 'Zoom camera'],
  ['Mouse hover over a tower', 'Highlight tower and show floating HUD'],
  ['Mouse click on a tower', 'Focus camera on the selected tower and orbit around it automatically']
] as const;

const KEYBOARD_CONTROLS = [
  ['W / S', 'Raise and lower camera and look target'],
  ['A / D', 'Orbit camera horizontally'],
  ['Q / E', 'Zoom in and out'],
  ['Esc', 'Exit cinematic flyover'],
  ['R', 'Reset camera to automatic orbit mode and clear active tower focus']
] as const;

function MouseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="web3-ui__glyph">
      <rect x="6.5" y="2.5" width="11" height="19" rx="5.5" />
      <line x1="12" y1="3.5" x2="12" y2="9" />
    </svg>
  );
}

function KeyboardIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="web3-ui__glyph">
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <rect x="6" y="8" width="2.4" height="2.4" rx="0.6" />
      <rect x="10.8" y="8" width="2.4" height="2.4" rx="0.6" />
      <rect x="15.6" y="8" width="2.4" height="2.4" rx="0.6" />
      <rect x="6" y="12.2" width="12" height="2.4" rx="0.8" />
    </svg>
  );
}

function FlyoverIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="web3-ui__glyph">
      <path d="M6 16.5c2.1-5.1 8.4-8.5 13-6.1" />
      <path d="M8.2 19.1c4.1 0.9 7.8-0.7 10.4-4.2" />
      <path d="M18.8 5.8 20 9.6 16.2 8.4" />
      <circle cx="6.4" cy="9.2" r="1.1" />
    </svg>
  );
}

function InformationIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="web3-ui__glyph">
      <circle cx="12" cy="6.5" r="1" fill="currentColor" stroke="none" />
      <path d="M10.5 10.5H12V18M10 18H14" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="web3-ui__glyph">
      <path d="M20 12a8 8 0 1 1-2.34-5.66" />
      <polyline points="20 4 20 10 14 10" />
    </svg>
  );
}

function ZoomOutIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="web3-ui__glyph">
      <circle cx="10.5" cy="10.5" r="5.5" />
      <line x1="7.75" y1="10.5" x2="13.25" y2="10.5" />
      <line x1="15.2" y1="15.2" x2="20" y2="20" />
    </svg>
  );
}

function ZoomInIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="web3-ui__glyph">
      <circle cx="10.5" cy="10.5" r="5.5" />
      <line x1="7.75" y1="10.5" x2="13.25" y2="10.5" />
      <line x1="10.5" y1="7.75" x2="10.5" y2="13.25" />
      <line x1="15.2" y1="15.2" x2="20" y2="20" />
    </svg>
  );
}

function ControlsPopover({
  id,
  title,
  rows
}: {
  id: string;
  title: string;
  rows: ReadonlyArray<readonly [string, string]>;
}) {
  return (
    <div id={id} className="web3-ui__popover" role="tooltip">
      <div className="web3-ui__popover-title">{title}</div>
      <div className="web3-ui__popover-list">
        {rows.map(([label, detail]) => (
          <div key={label} className="web3-ui__popover-row">
            <span className="web3-ui__popover-key">{label}</span>
            <span className="web3-ui__popover-detail">{detail}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function detectDesktopSafari() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const vendor = navigator.vendor || '';
  const isSafariEngine = /Safari/i.test(ua) && /Apple/i.test(vendor);
  const isOtherBrowser = /(Chrome|Chromium|CriOS|EdgiOS|Edg|OPR|Opera|Firefox|FxiOS|DuckDuckGo)/i.test(ua);
  const isMobileViewport = window.matchMedia?.(`(max-width: ${MOBILE_BREAKPOINT_PX}px)`).matches ?? false;
  return isSafariEngine && !isOtherBrowser && !isMobileViewport;
}

export function Web3CitiesUi({
  mode,
  onModeChange,
  metricPanel,
  hoveredId,
  onCinematicFlyover,
  onExitCinematicFlyover,
  sceneUnavailable = false,
  cinematicFlyoverEnabled = true,
  cinematicFlyoverActive = false,
  onResetCamera,
  onZoomOut,
  onZoomIn
}: {
  mode: CityMode;
  onModeChange?: (nextMode: CityMode) => void;
  metricPanel: UiMetricPanel;
  hoveredId?: number | string;
  onCinematicFlyover?: () => void;
  onExitCinematicFlyover?: () => void;
  sceneUnavailable?: boolean;
  cinematicFlyoverEnabled?: boolean;
  cinematicFlyoverActive?: boolean;
  onResetCamera?: () => void;
  onZoomOut?: () => void;
  onZoomIn?: () => void;
}) {
  const [hoverPopover, setHoverPopover] = useState<HelpKey>(null);
  const [pinnedPopover, setPinnedPopover] = useState<HelpKey>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT_PX}px)`).matches : false
  );
  const [isDesktopSafari, setIsDesktopSafari] = useState(() => detectDesktopSafari());
  const [brandInfoOpen, setBrandInfoOpen] = useState(false);
  const [mobileNoticeVisible, setMobileNoticeVisible] = useState(false);
  const controlsRef = useRef<HTMLDivElement | null>(null);
  const hasShownMobileNoticeRef = useRef(false);
  const market = mode === 'top200';
  const world = market ? 'Market City' : CRYPTO_CITY_PRESETS[mode].title;
  const flightLabel = cinematicFlyoverEnabled ? 'Cinematic Flyover' : market ? 'Loading city…' : 'City forming…';

  useEffect(() => {
    setHoverPopover(null);
    setPinnedPopover(null);
  }, [mode, cinematicFlyoverActive]);

  useEffect(() => {
    if (!pinnedPopover) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (controlsRef.current?.contains(event.target as Node)) return;
      setPinnedPopover(null);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [pinnedPopover]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT_PX}px)`);
    const syncMobileState = () => {
      setIsMobile(mediaQuery.matches);
      setIsDesktopSafari(detectDesktopSafari());
    };

    syncMobileState();
    mediaQuery.addEventListener('change', syncMobileState);
    return () => {
      mediaQuery.removeEventListener('change', syncMobileState);
    };
  }, []);

  useEffect(() => {
    if (isMobile && !hasShownMobileNoticeRef.current) {
      hasShownMobileNoticeRef.current = true;

      let dismissed = false;
      if (typeof window !== 'undefined') {
        try {
          dismissed = window.localStorage.getItem(MOBILE_NOTICE_STORAGE_KEY) === '1';
        } catch {
          dismissed = false;
        }
      }

      setMobileNoticeVisible(!dismissed);
    }

    if (!isMobile) {
      setMobileNoticeVisible(false);
    }
  }, [isMobile]);

  const openPopover = pinnedPopover ?? hoverPopover;

  const handlePopoverToggle = (key: Exclude<HelpKey, null>) => {
    setPinnedPopover((current) => (current === key ? null : key));
  };

  const handleHelpMouseEnter = (key: Exclude<HelpKey, null>) => {
    if (isMobile) return;
    setHoverPopover(key);
  };

  const handleHelpMouseLeave = (key: Exclude<HelpKey, null>) => {
    if (isMobile) return;
    setHoverPopover((current) => (current === key ? null : current));
  };

  const handleDismissMobileNotice = () => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MOBILE_NOTICE_STORAGE_KEY, '1');
      } catch {
        // Ignore storage failures and just dismiss for this render.
      }
    }
    setMobileNoticeVisible(false);
  };

  return (
    <div
      className={`web3-ui ${isMobile ? 'is-mobile' : 'is-desktop'}${isDesktopSafari ? ' is-desktop-safari' : ''}${cinematicFlyoverActive ? ' is-flying' : ''}`}
    >
      {cinematicFlyoverActive && (
        <div className="web3-ui__flight" role="group" aria-label="Cinematic flyover">
          <button type="button" className="web3-ui__help-trigger" autoFocus onClick={onExitCinematicFlyover}
            aria-label="Exit cinematic flyover" aria-keyshortcuts="Escape">
            Exit flyover <kbd>Esc</kbd>
          </button>
          <button type="button" className="web3-ui__help-trigger web3-ui__help-trigger--icon"
            title="Restart cinematic flyover" aria-label="Restart cinematic flyover" onClick={onCinematicFlyover}>
            <RefreshIcon />
          </button>
        </div>
      )}
      <section className={`web3-ui__corner web3-ui__corner--top-left${brandInfoOpen ? ' is-open' : ''}`}>
        <div className="web3-ui__panel web3-ui__panel--brand">
          <div className="web3-ui__brand-header">
            <img className="web3-ui__logo" src={web3CitiesLogoUrl} alt="Web3 Cities" />
            <button
              type="button"
              className={`web3-ui__help-trigger web3-ui__brand-info-button${brandInfoOpen ? ' is-active' : ''}`}
              aria-label={brandInfoOpen ? 'Hide information about Web3 Cities' : 'Show information about Web3 Cities'}
              aria-expanded={brandInfoOpen}
              aria-controls="web3-cities-information"
              onClick={() => setBrandInfoOpen((current) => !current)}
            >
              <InformationIcon />
            </button>
          </div>
          <div
            id="web3-cities-information"
            className={`web3-ui__brand-info${brandInfoOpen ? ' is-open' : ''}`}
            aria-hidden={!brandInfoOpen}
          >
            <div className="web3-ui__brand-info-clip">
              <div className="web3-ui__brand-info-content">
                <h1 className="web3-ui__headline">Designing clarity for complex Web3 systems.</h1>
                <p className="web3-ui__body">
                  Web3 Cities transforms crypto data into interactive worlds - showing how brand, product thinking, and
                  UX can make complex systems feel legible, alive, and worth exploring.
                </p>
                {metricPanel.kind === 'crypto' && (
                  <p className="web3-ui__body">
                    City value adds up buys and sells in tower blocks, excluding parks.
                    Buy flow counts buyer-initiated trades in the last minute, including park intervals.
                  </p>
                )}
                <p className="web3-ui__body web3-ui__credit">
                  Web3 Cities was built by{' '}
                  <a
                    href="https://www.dawidskinder.pl"
                    target="_blank"
                    rel="noopener noreferrer"
                    tabIndex={brandInfoOpen ? undefined : -1}
                  >
                    www.dawidskinder.pl
                  </a>.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="web3-ui__corner web3-ui__corner--top-right">
        <CityPicker mode={mode} onModeChange={onModeChange} flying={cinematicFlyoverActive} />
      </section>

      <section className="web3-ui__corner web3-ui__corner--bottom-left">
        {isMobile && mobileNoticeVisible ? (
          <div className="web3-ui__mobile-notice-wrap" role="dialog" aria-modal="false" aria-label="Mobile viewing notice">
            <div className="web3-ui__panel web3-ui__panel--mobile-notice">
              <p className="web3-ui__body web3-ui__body--mobile-notice">
                For the full experience, including flyovers, visit on desktop.
              </p>
              <button
                type="button"
                className="web3-ui__help-trigger web3-ui__mobile-notice-button"
                onClick={handleDismissMobileNotice}
              >
                Continue
              </button>
            </div>
          </div>
        ) : null}
        <div className="web3-ui__panel web3-ui__panel--mode">
          <h2 className="web3-ui__section-title" aria-live="polite">{world}</h2>
          {!sceneUnavailable && <p className="web3-ui__body web3-ui__body--compact">{market ? marketDescription : cryptoDescription}</p>}

          {isMobile && <p className="web3-ui__source">{metricPanel.microcopy}</p>}
          {!sceneUnavailable && <div ref={controlsRef} className="web3-ui__controls" aria-label="Controls help">
            {isMobile ? (
              <>
                <button
                  type="button"
                  className="web3-ui__help-trigger web3-ui__help-trigger--icon"
                  aria-label="Reset camera"
                  onClick={onResetCamera}
                >
                  <RefreshIcon />
                </button>
                <button
                  type="button"
                  className="web3-ui__help-trigger web3-ui__help-trigger--icon"
                  aria-label={MOBILE_ZOOM_OUT_LABEL}
                  onClick={onZoomOut}
                >
                  <ZoomOutIcon />
                </button>
                <button
                  type="button"
                  className="web3-ui__help-trigger web3-ui__help-trigger--icon"
                  aria-label={MOBILE_ZOOM_IN_LABEL}
                  onClick={onZoomIn}
                >
                  <ZoomInIcon />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  title={cinematicFlyoverEnabled ? 'Cinematic flyover' : 'Cinematic flyover unavailable'}
                  className="web3-ui__help-trigger"
                  aria-label={cinematicFlyoverEnabled ? 'Start cinematic flyover' : 'Cinematic flyover · ' + flightLabel}
                  disabled={!cinematicFlyoverEnabled}
                  onClick={onCinematicFlyover}
                >
                  <FlyoverIcon />
                  <span>{flightLabel}</span>
                </button>

                <div
                  className="web3-ui__help"
                  onMouseEnter={() => handleHelpMouseEnter('mouse')}
                  onMouseLeave={() => handleHelpMouseLeave('mouse')}
                >
                  <button
                    type="button"
                    className="web3-ui__help-trigger web3-ui__help-trigger--icon"
                    aria-label="Show mouse controls"
                    aria-expanded={openPopover === 'mouse'}
                    aria-controls="mouse-controls-popover"
                    onClick={() => handlePopoverToggle('mouse')}
                  >
                    <MouseIcon />
                  </button>
                  {openPopover === 'mouse' ? (
                    <ControlsPopover id="mouse-controls-popover" title="Mouse controls" rows={MOUSE_CONTROLS} />
                  ) : null}
                </div>

                <div
                  className="web3-ui__help"
                  onMouseEnter={() => handleHelpMouseEnter('keyboard')}
                  onMouseLeave={() => handleHelpMouseLeave('keyboard')}
                >
                  <button
                    type="button"
                    className="web3-ui__help-trigger web3-ui__help-trigger--icon"
                    aria-label="Show keyboard controls"
                    aria-expanded={openPopover === 'keyboard'}
                    aria-controls="keyboard-controls-popover"
                    onClick={() => handlePopoverToggle('keyboard')}
                  >
                    <KeyboardIcon />
                  </button>
                  {openPopover === 'keyboard' ? (
                    <ControlsPopover id="keyboard-controls-popover" title="Keyboard controls" rows={KEYBOARD_CONTROLS} />
                  ) : null}
                </div>
              </>
            )}
          </div>}
        </div>
      </section>

      <section className="web3-ui__corner web3-ui__corner--bottom-right">
        {!isMobile && <CityDataPanel panel={metricPanel} hoveredId={hoveredId} />}
      </section>
    </div>
  );
}
