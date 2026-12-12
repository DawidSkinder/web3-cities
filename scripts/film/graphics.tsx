import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { TowerHoverCard } from './src/ui/tower-hover-card/tower-hover-card';
import { Web3CitiesUi } from './src/ui/Web3CitiesUi';
import { deriveCryptoCityMetrics, deriveMarketCityMetrics } from './src/ui/cityMetrics';
import logo from './src/assets/web3cities_logo_2027.svg';

const cache = new Map();
async function inline(url) {
  if (!cache.has(url)) {
    cache.set(
      url,
      (async () => {
        const f = await (await fetch(url)).blob();
        return new Promise((resolve) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result);
          r.readAsDataURL(f);
        });
      })()
    );
  }
  return cache.get(url);
}
export async function picture(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}
let assets;
export async function brand() {
  if (!assets)
    assets = (async () => {
      const font = await inline('/fonts/8vIH7w4qzmVxm2BL9G78HEY.woff2');
      const face = new FontFace('Display', 'url(' + font + ')', {
        weight: '600',
        featureSettings: '"lnum" 1, "pnum" 1'
      });
      document.fonts.add(await face.load());
      const svg = await (await fetch(logo)).text();
      const mark = await picture(
        'data:image/svg+xml;charset=utf-8,' +
          encodeURIComponent(svg.replace('width="319" height="88"', 'width="1276" height="352"'))
      );
      return { font, mark };
    })();
  return assets;
}

// Reuse the product HTML, CSS and vector diagrams at print resolution.
const host = document.querySelector('#graphics'),
  tree = createRoot(host);
const selectors = {
  hover: '.tower-card',
  button: '.city-picker__trigger',
  menu: '.city-picker__menu'
};
export async function component(set, name) {
  const { font } = await brand();
  const { hero, props } = set;
  const mode = props.mode,
    panel = metrics(props);
  flushSync(() =>
    tree.render(
      name === 'hover' ? (
        <TowerHoverCard variant="market" tower={hero} />
      ) : (
        <Web3CitiesUi mode={mode} metricPanel={panel} />
      )
    )
  );
  if (name === 'menu' && !host.querySelector(selectors.menu))
    flushSync(() => host.querySelector(selectors.button).click());
  await document.fonts.ready;
  const el = host.querySelector(selectors[name]),
    box = el.getBoundingClientRect();
  const copy = el.cloneNode(true),
    w = Math.ceil(box.width),
    h = Math.ceil(box.height);
  const target = el.querySelector(name === 'menu' ? '[role="menuitemradio"]:nth-of-type(2)' : 'button');
  const hit = target?.getBoundingClientRect();
  for (const node of copy.querySelectorAll('img,image')) {
    const att = node.hasAttribute('href') ? 'href' : 'src';
    node.setAttribute(att, await inline(node.getAttribute(att)));
  }
  const styles = Array.from(document.styleSheets)
    .flatMap((s) => Array.from(s.cssRules))
    .filter((r) => r.type === 1 || (r.type === 4 && matchMedia(r.conditionText).matches))
    .map((r) =>
      r.type === 4
        ? Array.from(r.cssRules)
            .map((x) => x.cssText)
            .join(' ')
        : r.cssText
    )
    .join('\n')
    .replaceAll(':root', '.paper')
    .replaceAll(':hover', '.filmed-hover');
  const css =
    '@font-face{font-family:Syne;src:url(' +
    font +
    ') format("woff2");font-weight:400 800;} ' +
    styles +
    ' .paper{font-family:Syne;font-variant-numeric:lining-nums proportional-nums; background:transparent!important;position:relative!important; inset:auto!important;}' +
    ' .paper *{animation:none!important;transition:none!important;} .paper>.web3-ui__panel{width:100%;}';
  const markup = new XMLSerializer().serializeToString(copy);
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    (w + 64) * 3 +
    '" height="' +
    (h + 64) * 3 +
    '" viewBox="0 0 ' +
    (w + 64) +
    ' ' +
    (h + 64) +
    '"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" class="paper web3-ui is-desktop" style="width:' +
    w +
    'px;margin:32px"><style><![CDATA[' +
    css +
    ']]></style>' +
    markup +
    '</div></foreignObject></svg>';
  const pic = await picture('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  if (name !== 'button') flushSync(() => tree.render(null));
  return { w, h, pic, hit: hit && [hit.x - box.x + hit.width * 0.65, hit.y - box.y + hit.height * 0.62] };
}

function metrics({ mode, towers, preset }) {
  if (mode === 'top200')
    return deriveMarketCityMetrics({
      asOfIso: '2026-10-22T08:58:07Z',
      items: towers.map((t) => ({ ...t, rankByQuoteVolume: t.rank, quoteVolume: t.quoteVolume24h }))
    });
  // Replay quiet intervals too, so both comparison windows are complete.
  const source = 'mock',
    rows = new Map(towers.map((t) => [t.sequence, t]));
  const events = Array.from({ length: towers.at(-1).sequence }, (_, i) => {
    const row = rows.get(i + 1);
    const buyNotionalQuote = row ? (row.usdNotional * (1 + row.imbalance)) / 2 : 0;
    return { source, windowStart: (i + 1) * 3000, windowEnd: (i + 2) * 3000, metrics: { buyNotionalQuote } };
  });
  return deriveCryptoCityMetrics({
    towers: towers.map((t) => ({ ...t, baseVolume: t.btcVolume })),
    events,
    preset,
    feed: { source, state: 'mock-running', timestamp: 0 },
    nowMs: events.at(-1).windowEnd
  });
}

// Lay out the entire app UI at its target viewport. Rasterise the actual React
// tree in one pass so nested controls, media queries and safe insets stay intact.
export async function fullPage(set, vertical, withMenu) {
  const width = vertical ? 792 : 1440,
    bar = 52;
  const height = width * (vertical ? 16 / 9 : 9 / 16) - bar;
  const { font } = await brand();
  const viewport = document.createElement('iframe');
  viewport.style.cssText =
    'position:fixed;left:-4000px;border:0;width:' + width + 'px;height:' + height + 'px;';
  document.body.appendChild(viewport);
  const doc = viewport.contentDocument;
  const styles = Array.from(document.styleSheets)
    .flatMap((s) => Array.from(s.cssRules))
    .filter(
      (r) => r.type === 1 || (r.type === 4 && viewport.contentWindow.matchMedia(r.conditionText).matches)
    )
    .flatMap((r) => (r.type === 4 ? Array.from(r.cssRules).map((x) => x.cssText) : [r.cssText]))
    .join('\n')
    .replaceAll(':hover', '.filmed-hover')
    .replace(/([.\d]+)(vw|dvh|vh)\b/g, (_, n, u) => (Number(n) * (u === 'vw' ? width : height)) / 100 + 'px');
  const css =
    '@font-face{font-family:Syne;src:url(' +
    font +
    ') format("woff2");font-weight:400 800;} ' +
    styles +
    ' *{animation:none!important;transition:none!important;} .web3-ui, .web3-ui__corner{position:absolute!important}';
  const style = doc.createElement('style');
  style.textContent = css;
  doc.head.appendChild(style);
  const page = doc.createElement('div');
  doc.body.appendChild(page);
  const mount = createRoot(page);
  flushSync(() => mount.render(<Web3CitiesUi mode={set.props.mode} metricPanel={metrics(set.props)} />));
  const rect = (selector) => {
    const b = page.querySelector(selector).getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  };
  page.getBoundingClientRect();
  await doc.fonts.ready;
  async function capture() {
    const copy = page.firstElementChild.cloneNode(true);
    for (const node of copy.querySelectorAll('img,image')) {
      const att = node.hasAttribute('href') ? 'href' : 'src';
      node.setAttribute(att, await inline(node.getAttribute(att)));
    }
    const markup = new XMLSerializer().serializeToString(copy);
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      width * 2 +
      '" height="' +
      height * 2 +
      '" viewBox="0 0 ' +
      width +
      ' ' +
      height +
      '"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" class="page" style="width:' +
      width +
      'px;height:' +
      height +
      'px;position:relative;color:var(--ui-text-primary);font:500 16px Syne;font-variant-numeric:lining-nums proportional-nums"><style><![CDATA[' +
      css.replaceAll(':root', '.page') +
      ' .page{background:transparent!important}]]></style>' +
      markup +
      '</div></foreignObject></svg>';
    return picture('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  }
  const button = rect(selectors.button),
    fly = rect('[aria-label="Start cinematic flyover"]');
  const result = { width, height, bar, button, fly, idle: await capture() };
  if (withMenu) {
    flushSync(() => page.querySelector(selectors.button).click());
    result.market = rect('.city-picker__menu > button');
    result.open = await capture();
  }
  flushSync(() => mount.unmount());
  viewport.remove();
  return result;
}
