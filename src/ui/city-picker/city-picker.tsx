import { memo, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CRYPTO_CITY_PRESETS } from '../../data/cryptoCity/presets';
import { CRYPTO_CITY_MODES, type CityMode } from '../../lib/cityMode';
import { nextCityIndex } from './navigation';
import './city-picker.css';

function CityMark({ mode }: { mode: CityMode }) {
  const asset = mode === 'top200' ? null : CRYPTO_CITY_PRESETS[mode];
  return (
    <svg className="city-picker__mark" viewBox="0 0 56 48" fill="none" stroke="currentColor"
      strokeLinejoin="round" color={asset?.theme.primary ?? 'var(--ui-accent-primary)'} aria-hidden="true">
      <path d="M2 32l26 13 26-13M2 36l26 12 26-12" opacity=".44" />
      <path d="M2 28l26-13 26 13-26 13Z" fill="currentColor" fillOpacity=".14" />
      <path d="M11 23.5l26 13m-18-17l26 13m-34 0l26-13m-18 17l26-13" opacity=".5" />
      {asset ? (
        <image href={asset.logoPath} x="14" y="2" width="28" height="28" stroke="none" />
      ) : (
        [[28, 27, 21], [16, 29, 11], [40, 29, 15], [28, 35, 9]].map(([x, y, h]) => (
          <g key={x + '-' + y} transform={`translate(${x} ${y})`} fill="#261b15">
            <path d={`M0 0l-5-2.5v-${h}l5-2.5 5 2.5v${h}Z`} />
            <path d={`M0 0l-5-2.5v-${h}l5 2.5Z`} fill="currentColor" fillOpacity=".42" />
            <path d={`M0 -${h}l-5-2.5 5-2.5 5 2.5Z`} fill="var(--ui-text-primary)" />
            <path d="M-4-6l4 2 4-2" opacity=".8" />
          </g>
        ))
      )}
    </svg>
  );
}

export const CityPicker = memo(function CityPicker({ mode, onModeChange, flying }: {
  mode: CityMode;
  onModeChange?: (mode: CityMode) => void;
  flying: boolean;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const asset = mode === 'top200' ? null : CRYPTO_CITY_PRESETS[mode];
  const title = asset ? 'Crypto City' : 'Market City';
  const detail = asset && asset.assetName !== asset.assetTicker
    ? `${asset.assetName} · ${asset.assetTicker}`
    : asset?.assetName ?? 'Top traded assets';

  useEffect(() => { setOpen(false); }, [mode, flying]);

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: Event) {
      const target = event.target as Node;
      if (!trigger.current?.contains(target) && !menu.current?.contains(target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
    };
  }, [open]);

  function closeMenu() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  function handleNavigation(event: KeyboardEvent<HTMLDivElement>) {
    // Keep scene keyboard shortcuts idle while choosing a city.
    event.stopPropagation();
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') event.preventDefault();
      closeMenu();
      return;
    }
    const items = Array.from(event.currentTarget.querySelectorAll('button'));
    const next = nextCityIndex(event.key, items.indexOf(event.target as HTMLButtonElement), items.length);
    if (next === null) return;
    event.preventDefault();
    items[next].focus();
  }

  function option(city: CityMode) {
    const preset = city === 'top200' ? null : CRYPTO_CITY_PRESETS[city];
    const selected = mode === city;
    return (
      <button key={city} type="button" className="city-picker__option" role="menuitemradio"
        aria-checked={selected} autoFocus={selected} tabIndex={-1}
        onClick={() => {
          closeMenu();
          if (!selected) onModeChange?.(city);
        }}>
        {preset ? <img src={preset.logoPath} alt="" width="20" height="20" /> : <CityMark mode="top200" />}
        {preset?.selectorLabel ?? 'Market City'}
        {selected && (
          <svg className="city-picker__check" width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="m3 8 3 3 7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
    );
  }

  return (
    <>
      <button className="web3-ui__panel city-picker__trigger" type="button" ref={trigger}
        aria-label={`Switch city mode, ${title}, ${detail}`} aria-expanded={open} aria-haspopup="menu"
        aria-controls={open ? 'city-options' : undefined}
        onClick={() => setOpen(!open)}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
          }
          if (event.key === 'Escape') closeMenu();
        }}>
        <CityMark mode={mode} />
        <span className="city-picker__copy">{title}<span>{detail}</span></span>
        <svg className="city-picker__chevron" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="m3 6 5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
      </button>
      {open && !flying && (
        <div ref={menu} className="city-picker__menu" id="city-options" role="menu" aria-label="City modes"
          onKeyDown={handleNavigation}>
          {option('top200')}
          <div className="city-picker__group" role="group" aria-labelledby="crypto-cities">
            <span id="crypto-cities">Crypto City</span>
            {CRYPTO_CITY_MODES.map(option)}
          </div>
        </div>
      )}
    </>
  );
});
