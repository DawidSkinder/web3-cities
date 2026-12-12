import { Vector3 } from 'three';
import { unit, smooth, lerp } from './camera';

// Neutral, single-row desktop browser frame. The page below is the actual UI.
function toolbar(c, w, h) {
  c.save();
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#302f30');
  g.addColorStop(1, '#222124');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#484648';
  c.fillRect(0, h - 1, w, 1);
  c.lineCap = c.lineJoin = 'round';
  function icon(x, d, opacity = 1) {
    c.save();
    c.translate(x - 12, h / 2 - 12);
    c.lineWidth = 1.6;
    c.strokeStyle = '#e6e5e6';
    c.globalAlpha = opacity;
    c.stroke(new Path2D(d));
    c.restore();
  }
  for (const [i, tint] of ['#ff6059', '#ffbd44', '#29c841'].entries()) {
    c.beginPath();
    c.arc(22 + 20 * i, h / 2, 6, 0, Math.PI * 2);
    c.fillStyle = tint;
    c.fill();
  }
  icon(104, 'M5 4H19Q22 4 22 7V17Q22 20 19 20H5Q2 20 2 17V7Q2 4 5 4M9 4V20');
  icon(150, 'M15 5L8 12L15 19', 0.84);
  icon(184, 'M9 5L16 12L9 19', 0.36);
  icon(w - 106, 'M12 14V2M8 6L12 2L16 6M7 9H5Q4 9 4 11V19Q4 22 6 22H18Q20 22 20 19V11Q20 9 17 9');
  icon(w - 64, 'M4 12H20M12 4V20');
  icon(
    w - 25,
    'M7 16H5Q3 16 3 14V5Q3 3 5 3H14Q16 3 16 5V7M10 8H19Q21 8 21 10V19Q21 21 19 21H10Q8 21 8 19V10Q8 8 10 8Z'
  );
  const field = Math.min(w - 432, w * 0.49),
    x = (w - field) / 2;
  c.fillStyle = '#414043';
  c.strokeStyle = '#ffffff1a';
  c.lineWidth = 1;
  c.beginPath();
  c.roundRect(x, 10, field, h - 20, 10);
  c.fill();
  c.stroke();
  icon(x + 20, 'M6 4H18Q20 4 20 6V12Q20 14 18 14H6Q4 14 4 12V6Q4 4 6 4ZM5 18H19M5 21H15', 0.8);
  icon(x + field - 19, 'M18 7A7.4 7.4 0 1 0 19 14M18 3V8H13', 0.86);
  c.fillStyle = '#f9f8f6';
  c.font = '500 14px system-ui';
  c.textAlign = 'center';
  c.fillText('web3cities.dawidskinder.pl', w / 2, h / 2 + 5);
  c.restore();
}

const beat = 14 / 30;
const point = ({ x, y, w, h }, k = 0.62) => [x + w * k, y + h * 0.54];
const pan = (a, b, t) => a.map((v, i) => lerp(v, b[i], smooth(t)));
const scene = document.createElement('canvas');

// Ease out of the comparison into the whole browser. Click the real selector,
// track the market leader, then return to the page for the flyover launch.
export function browser(ctx, page, shot, local, camera, hero, cursor) {
  const { width: w, height: h, bar, button, fly, market, idle, open } = page;
  const b = local / beat;
  const btc = shot === 'new',
    press = shot === 'press';
  const appear = btc ? smooth((b - 6.75) / 2.45) : 1;
  if (!appear) return;
  const [tx, ty] = point(button, 0.82);
  const [fx, fy] = point(fly);
  const k = ctx.canvas.width / w;
  // Save the WebGL frame before compositing the UI. Reuse it for the continuous
  // pullback and the push toward the actual flyover button.
  if (scene.width !== ctx.canvas.width || scene.height !== ctx.canvas.height) {
    scene.width = ctx.canvas.width;
    scene.height = ctx.canvas.height;
  }
  scene.getContext('2d').drawImage(ctx.canvas, 0, 0);
  ctx.save();
  ctx.setTransform(k, 0, 0, k, 0, 0);
  const launch = press ? smooth((b - 7.02) / 1.08) : 0;
  const focus = press ? smooth((b - 2.85) / 2.98) : 0;
  const zoom = 1 + focus * 0.85;
  ctx.translate(-launch * w * 0.42, (h + bar) * (1 - zoom + launch * 0.43));
  ctx.scale(zoom, zoom);
  const y = bar * appear;
  ctx.drawImage(scene, 0, y / 2, w, h + bar);
  ctx.save();
  ctx.translate(0, y);
  const flyOut = press ? smooth((b - 7.03) / 0.85) : 0;
  ctx.globalAlpha = appear * (1 - flyOut);
  ctx.drawImage(idle, 0, 0, w, h);
  if (btc && b >= 16.03) {
    ctx.globalAlpha = smooth((b - 16.03) / 0.34);
    ctx.drawImage(open, 0, 0, w, h);
  }
  function hover(hit, strength) {
    ctx.save();
    ctx.globalAlpha = unit(strength);
    ctx.fillStyle = '#fff0d91c';
    ctx.beginPath();
    ctx.roundRect(hit.x, hit.y, hit.w, hit.h, hit === fly ? 24 : 12);
    ctx.fill();
    ctx.restore();
  }
  let pos,
    click = 10,
    a = 1;
  if (btc) {
    const from = [w * 0.58, h * 0.5];
    pos = pan(from, [tx, ty], (b - 13.25) / 2.4);
    pos[1] -= 42 * Math.sin(Math.PI * unit((b - 13.25) / 2.4));
    pos = pan(pos, point(market, 0.39), (b - 16.46) / 2.1);
    a = smooth((b - 13.14) / 0.57);
    click = (b - (b < 17.5 ? 16 : 19 + 8 / 14)) * beat;
    hover(market, smooth((b - 17.91) / 0.47));
  } else if (press) {
    pos = pan([w * 0.56, h * 0.49], [fx, fy], (b - 2.15) / 3.48);
    pos[1] += 38 * Math.sin(Math.PI * unit((b - 2.15) / 3.48));
    a = smooth((b - 2) / 0.42) * (1 - smooth((b - 7.12) / 0.5));
    click = (b - 7) * beat;
    hover(fly, smooth((b - 5) / 0.43) * (1 - flyOut));
  } else {
    const p = new Vector3(hero.x, hero.height * 0.72, hero.z).project(camera);
    pos = pan(
      [button.x + 70, button.y + button.h + 43],
      [((1 + p.x) * w) / 2, h / 2 - (p.y * (h + bar)) / 2],
      (b - 5.06) / 2.84
    );
    a = 1 - smooth(b / 0.85) + smooth((b - 4.9) / 0.66);
  }
  ctx.globalAlpha = 1;
  ctx.translate(...pos);
  const size = (w > 1000 ? 0.53 : 0.66) / Math.sqrt(zoom);
  ctx.scale(size, size);
  cursor(0, 0, click, a);
  ctx.restore();
  ctx.translate(0, y - bar);
  toolbar(ctx, w, bar);
  ctx.restore();
}
