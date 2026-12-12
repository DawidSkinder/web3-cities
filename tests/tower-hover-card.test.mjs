import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypescript } from './load-typescript.mjs';

const { cardDetails, districtPlan } = loadTypescript('src/ui/tower-hover-card/data.ts');
const { placeTowerCard } = loadTypescript('src/ui/tower-hover-card/placement.ts');

test('Crypto card keeps the block amounts, height measures and one-based district', () => {
  const block = { usdNotional: 863.76, btcVolume: 0.01813, logUsd: 2.9364, heightScore: 0.031, height: 2.8, districtId: 0 };
  const btc = cardDetails(block, 'BTC');
  assert.equal(btc.title, '$863.76');
  assert.equal(btc.subtitle, '0.01813 BTC');
  assert.deepEqual(Array.from(btc.metrics, item => item.value), ['2.94', '0.03', '2.8']);
  assert.equal(btc.location.value, '1');
  const lunc = cardDetails({ ...block, btcVolume: 25909912, districtId: 7 }, 'LUNC');
  assert.equal(lunc.subtitle, '25.91M LUNC');
  assert.equal(lunc.location.value, '8');
});

test('Market card pairs the asset with its quote price, signed change, volume and rank', () => {
  const coin = { symbol: 'ETHUSDT', baseAsset: 'ETH', quoteAsset: 'USDT', priceChangePercent: -1.88,
    lastPrice: 2410.05, quoteVolume24h: 857200000, rank: 3 };
  const { title, subtitle, metrics, location } = cardDetails(coin);
  assert.equal(title, 'ETH');
  assert.equal(subtitle, '2410.0500 USDT');
  assert.deepEqual(Array.from(metrics, item => item.value), ['-1.88%', '$857.2M']);
  assert.equal(location.value, '#3');
  assert.equal(cardDetails({ ...coin, priceChangePercent: 13 }).metrics[0].value, '+13.00%');
  assert.equal(cardDetails({ ...coin, priceChangePercent: 0 }).metrics[0].value, '0.00%');
});

test('District map keeps X/Z orientation and fits the active lot even in a new district', () => {
  const first = { sequence: 28, x: -12, z: 8, baseW: 3, baseD: 2 };
  const [single] = districtPlan([first]);
  assert.equal(single.x, 0);
  assert.equal(single.y, 0);
  const lots = districtPlan([first, { ...first, sequence: 29, x: 52, z: -24 }]);
  assert.equal(lots[1].sequence, 29);
  assert.equal((lots[1].x - lots[0].x) / (lots[1].y - lots[0].y), -2);
  assert.ok(lots.every(lot => Math.max(Math.abs(lot.x), Math.abs(lot.y)) + 5 <= 24));
});

test('Cards and leader endpoints fit from narrow mobile to wide desktop at all roof positions', () => {
  for (const [vw, vh, width, height] of [[320, 568, 296, 224], [390, 844, 352, 260], [640, 360, 296, 224],
    [768, 720, 352, 260], [864, 720, 352, 260], [1280, 720, 352, 260], [1920, 1080, 352, 260]]) {
    for (let x = 0; x <= vw; x += 16) {
      for (let y = 0; y <= vh; y += 16) {
        const { left, top, startX, startY } = placeTowerCard(x, y, width, height, vw, vh, []);
        assert.ok(left >= 12 && left + width <= vw - 12 && top >= 12 && top + height <= vh - 12);
        assert.ok(x <= left - 12 || x >= left + width + 12 || y <= top - 12 || y >= top + height + 12,
          `Card covers roof at ${vw} × ${vh}, (${x}, ${y})`);
        assert.ok(startX >= left && startX <= left + width && startY >= top && startY <= top + height);
        assert.ok(startX === left || startX === left + width || startY === top || startY === top + height,
          `Leader inside card at ${vw} × ${vh}, (${x}, ${y})`);
      }
    }
  }
});

test('At 720px height the card clears all four controls on a narrow desktop', () => {
  const corners = [
    { left: 16, right: 376, top: 16, bottom: 92 }, { left: 428, right: 848, top: 16, bottom: 92 },
    { left: 16, right: 396, top: 496, bottom: 704 }, { left: 528, right: 848, top: 386, bottom: 704 }
  ];
  for (const x of [70, 260, 440, 720, 824]) {
    for (const y of [64, 190, 310, 420, 616]) {
      const { left, top } = placeTowerCard(x, y, 352, 260, 864, 720, corners);
      assert.ok(corners.every(p => p.bottom <= top || p.top >= top + 260 || p.left >= left + 352 || p.right <= left));
    }
  }
});

test('On a short desktop, try the clear side or a closer fit above the roof before covering a panel', () => {
  const corners = [
    { left: 20, right: 380, top: 20, bottom: 94 }, { left: 584, right: 1004, top: 20, bottom: 94 },
    { left: 20, right: 400, top: 370, bottom: 580 }, { left: 684, right: 1004, top: 264, bottom: 580 }
  ];
  for (const [x, y] of [[318, 334], [472, 292], [584, 364]]) {
    const { left, top } = placeTowerCard(x, y, 352, 224, 1024, 600, corners);
    assert.ok(corners.every(p => p.bottom < top || p.top > top + 224 || p.left > left + 352 || p.right < left),
      `Panel overlap at ${x},${y}`);
  }
});

test('tiny Market quotes retain significant digits while ordinary prices keep four decimals', () => {
  for (const [lastPrice, label] of [[0, '0.0000'], [0.00000441, '0.00000441'],
    [0.00000304, '0.00000304'], [0.00000499, '0.00000499'], [2410.05, '2410.0500']]) {
    assert.equal(cardDetails({ lastPrice, quoteAsset: 'USDT' }).subtitle, label + ' USDT');
  }
});
