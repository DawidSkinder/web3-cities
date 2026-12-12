import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { build } from './set';
import { frame } from './camera';
import { design } from './art';
import './src/styles.css';

const stage = document.getElementById('set');
const root = createRoot(stage);
const output = document.createElement('canvas'),
  pen = output.getContext('2d', { alpha: false });
const sleep = (n) => new Promise((r) => setTimeout(r, n));
const padded = (n) => String(n).padStart(4, '0');
const encode = () => new Promise((resolve) => output.toBlob(resolve, 'image/jpeg', 0.98));
let key = 0;

async function shoot(job) {
  const {
    vertical = false,
    shot,
    mode = 'btc',
    width = 960,
    scale = 1,
    frames,
    offset = 0,
    count = 1,
    fps = 30,
    start = 0,
    rate = 1,
    tag = shot,
    folder = 'preview'
  } = job;
  const began = performance.now();
  output.width = width;
  output.height = width * (vertical ? 16 / 9 : 9 / 16);
  stage.style.cssText =
    'position:fixed;left:0;top:0;width:' +
    width * scale +
    'px;height:' +
    output.height * scale +
    'px;pointer-events:none';
  const set = build(mode, shot);
  const { Scene, props, hero } = set;
  await log(
    'stage ' +
      tag +
      ' ' +
      mode +
      ' hero ' +
      [hero.sequence, hero.x, hero.z, hero.height] +
      ' ' +
      props.trafficParticles.length +
      ' cars'
  );
  let renderer;
  window.filmTime = 91000;
  window.onSet = (ctx) => {
    renderer = ctx;
  };
  flushSync(() => root.render(<Scene key={++key} {...props} />));
  const overlays = await design(set, shot, vertical);
  for (let i = 0; i < 120 && !renderer; i++) await sleep(50);
  if (!renderer) throw Error('Missing canvas');
  const { gl, camera, advance, clock } = renderer;
  const draw = (time, clockTime, delta) => {
    // Stretch the first construction beat to let the window lights resolve.
    const arrival = shot === 'birth' && time >= -0.7 && time < 1.6 ? 0.37 + 0.42 * time : time;
    window.filmTime = 100000 + arrival * 1000;
    clock.elapsedTime = clockTime - delta;
    frame(camera, set, shot, time, ((time - start) * fps) / rate / count, vertical);
    advance(clockTime, false);
  };
  await sleep(220);
  for (let i = 0; i < 26; i++) draw(start - 3.2 + i * 0.12, 5 + i * 0.12, 0.12);
  await sleep(180);
  const pics = frames || Array.from({ length: count }, (_, i) => i);
  let prev = start - 0.04;
  pen.imageSmoothingQuality = 'high';
  for (const [index, n] of pics.entries()) {
    const t = start + (rate * n) / fps;
    const dt = t - prev;
    for (let d = Math.min(dt - 0.033, 2.1); d > 0; d -= 0.115) draw(t - d, 9 + t - d, 0.115);
    draw(t, 9 + t, Math.min(dt, 0.1));
    prev = t;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.drawImage(gl.domElement, 0, 0, width, output.height);
    pen.save();
    const ratio = width / (vertical ? 1080 : 1920);
    pen.scale(ratio, ratio);
    await overlays(pen, t, n / fps, n, camera, job);
    pen.restore();
    const jpeg = await encode();
    if (!jpeg) throw Error('No frame');
    const res = await post(folder + '/' + tag + '_' + padded(n + offset) + '.jpg', jpeg);
    if (!res.ok) throw Error('Could not write frame');
    if (index % 60 === 0)
      await log(tag + ' ' + index + '/' + pics.length + ' ' + Math.round(performance.now() - began) + 'ms');
  }
  await log('finished ' + tag + ' ' + pics.length + ' in ' + Math.round(performance.now() - began) + 'ms');
  flushSync(() => root.render(null));
}
async function run() {
  await log('ready');
  while (true) {
    const jobs = await (await post('next', '')).json();
    if (!jobs) {
      await sleep(400);
      continue;
    }
    try {
      for (const job of jobs) await shoot(job);
      await log('complete');
    } catch (e) {
      await log('ERROR ' + e + ' ' + e.stack);
    }
  }
}
run();
