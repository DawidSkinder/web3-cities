import { browser } from './browser';
import { brand, component, picture, fullPage } from './graphics';
import { unit, smooth, lerp } from './camera';
import { Vector3 } from 'three';

const ivory = '#fff7e9',
  honey = '#ffba63';
const ease = (t) => 1 - (1 - unit(t)) ** 4;
const pad = (n) => String(n).padStart(4, '0');
const type = (size) => '600 ' + size + 'px Display';

const bloom = document.createElement('canvas');
bloom.width = 480;
bloom.height = 270;
const blur = bloom.getContext('2d');

export async function design(set, shot, portrait) {
  const { mark } = await brand(),
    ui = {};
  const { hero, props } = set;
  const { preset } = props;
  const page = ['new', 'market', 'press'].includes(shot)
    ? await fullPage(set, portrait, shot === 'new')
    : null;
  for (const name of { hover: ['hover'], choose: ['button', 'menu'] }[shot] || []) {
    ui[name] = await component(set, name);
    const { w, h, hit } = ui[name];
    log([name, w, h, hit]);
  }
  return async (ctx, t, local, n, camera, job) => {
    const vertical = job.vertical,
      w = vertical ? 1080 : 1920,
      h = vertical ? 1920 : 1080;
    const alpha = (a, fn) => {
      if (a <= 0) return;
      ctx.save();
      ctx.globalAlpha *= unit(a);
      fn();
      ctx.restore();
    };
    function scrim(side, strength = 0.92, reach = 1300) {
      const x = side === 'left' ? 0 : 1920;
      const g = ctx.createLinearGradient(x, 0, x + (x ? -reach : reach), 0);
      g.addColorStop(0, 'rgba(6,4,5,' + strength + ')');
      g.addColorStop(0.47, 'rgba(6,4,5,' + strength * 0.8 + ')');
      g.addColorStop(1, 'rgba(6,4,5,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    function shade(top, depth) {
      const y = top ? 0 : h,
        g = ctx.createLinearGradient(0, y, 0, top ? depth : h - depth);
      g.addColorStop(0, '#050305fb');
      g.addColorStop(0.52, '#050305cf');
      g.addColorStop(1, '#05030500');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    function text(s, x, y, size, color = ivory, p = 1) {
      alpha(ease(p * 1.6), () => {
        ctx.beginPath();
        ctx.rect(x - 12, y - size * 1.12, 1920, size * 1.43);
        ctx.clip();
        ctx.font = type(size);
        ctx.fillStyle = color;
        ctx.fillText(s, x, y + (1 - ease(p)) * (size + 12));
      });
    }
    function line(x, y, x2, y2, c, w = 2) {
      ctx.beginPath();
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    function card(name, x, y, k, p = 1) {
      const { pic, w, h } = ui[name];
      alpha(p * 1.8, () => {
        ctx.translate(x, y + (1 - ease(p)) * 56);
        ctx.scale(k, k);
        // Keep the translucent panel legible over city lights, as in the UI.
        ctx.fillStyle = 'rgba(8,6,6,.83)';
        ctx.beginPath();
        ctx.roundRect(1, 1, w - 2, h - 2, 16);
        ctx.fill();
        ctx.drawImage(pic, -32, -32, w + 64, h + 64);
      });
    }
    function cursor(x, y, click, a) {
      alpha(a, () => {
        ctx.translate(x, y);
        const scale = 1 - 0.19 * Math.exp(-click * click * 340);
        ctx.scale(scale, scale);
        if (click > 0 && click < 0.46)
          alpha(1 - click / 0.46, () => {
            ctx.strokeStyle = honey;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(0, 0, 12 + ease(click / 0.46) * 42, 0, Math.PI * 2);
            ctx.stroke();
          });
        ctx.shadowColor = '#080509';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 3;
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#190e08';
        ctx.fillStyle = ivory;
        ctx.lineJoin = 'round';
        const pointer = new Path2D('M0 0 L6 49 L17 36 L28 55 L38 49 L27 31 L45 28 Z');
        ctx.fill(pointer);
        ctx.stroke(pointer);
      });
    }
    function lock(x, y, size, version = 'v2') {
      const w = (size * 319) / 88;
      ctx.drawImage(mark, x, y, w, size);
      if (version) {
        const vx = x + w + size * 0.24;
        ctx.beginPath();
        ctx.fillStyle = version === 'v2' ? honey : '#d4c6b6';
        ctx.roundRect(vx, y, size * 1.18, size, size * 0.3);
        ctx.fill();
        ctx.font = type(size * 0.58);
        ctx.fillStyle = '#160c05';
        ctx.textAlign = 'center';
        ctx.fillText(version, vx + size * 0.59, y + size * 0.695);
        ctx.textAlign = 'left';
      }
    }
    if (shot === 'old') return;
    if (shot === 'new' && t < 2.74) {
      const before = await picture('/film/' + job.folder + '/old_' + pad(n) + '.jpg');
      const x = -64 + (w + 128) * smooth((t - 0.97) / 1.72);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, 0, w + 128, h);
      ctx.clip();
      ctx.drawImage(before, 0, 0, w, h);
      ctx.restore();
      if (x > -16 && x < w + 16) {
        const g = ctx.createLinearGradient(x - 68, 0, x + 40, 0);
        g.addColorStop(0, '#ffb65200');
        g.addColorStop(0.63, '#ffb65242');
        g.addColorStop(1, '#ffb65200');
        ctx.fillStyle = g;
        ctx.fillRect(x - 68, 0, 108, h);
        line(x, 0, x, h, '#ffdda0', 3);
      }
    }
    // A small diffusion pass on highlights. Keep dark faces and line work sharp.
    if (bloom.width !== w / 4) {
      bloom.width = w / 4;
      bloom.height = h / 4;
    }
    blur.drawImage(ctx.canvas, 0, 0, w / 4, h / 4);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.19;
    ctx.filter = 'blur(8px) contrast(140%)';
    ctx.drawImage(bloom, 0, 0, w, h);
    ctx.restore();
    const vignette = ctx.createRadialGradient(w / 2, h / 2, 330, w / 2, h / 2, 1150);
    vignette.addColorStop(0, '#12080400');
    vignette.addColorStop(1, '#05030591');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
    if (shot === 'birth') {
      const exit = 1 - smooth((t - 3.26) / 0.54);
      alpha(exit, () => {
        if (vertical) {
          shade(true, 936);
          ctx.translate(-12, 8);
          ctx.scale(0.85, 0.85);
          lock(112, 198, 72);
        } else {
          scrim('left', 0.86);
          lock(112, 92, 60);
        }
        const swap = smooth((t - 1.72) / 0.31);
        alpha(1 - swap, () => {
          text('3 seconds of', 112, 484 - swap * 32, 112, ivory, 0.82 + t * 2);
          text('Bitcoin trades.', 112, 604 - swap * 32, 112, honey, 0.48 + t * 2.7);
        });
        text('One tower.', 112, 552, 136, ivory, (t - 1.84) / 0.48);
        const pass = unit((t + 0.1) / 2.12);
        for (let i = 0; i < hero.tradeCount; i++) {
          const x = 116 + i * 10,
            h = 6 + Math.pow(Math.abs(Math.cos(i * 23.64) * Math.sin(i * 0.27)), 2) * 58;
          const filled = unit((pass - i / hero.tradeCount) * 24);
          line(x, 720, x, 720 - h * (0.42 + 0.58 * filled), filled > 0 ? honey : '#70563d', 4);
        }
      });
    }
    if (shot === 'new') {
      const fade = 1 - smooth((t - 2.85) / 0.36);
      alpha(fade, () => {
        const g = ctx.createLinearGradient(0, 0, 0, 320);
        g.addColorStop(0, '#050305dc');
        g.addColorStop(1, '#05030500');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, 320);
        alpha(1 - smooth((t - 1.78) / 0.6), () => lock(vertical ? 624 : 1504, vertical ? 184 : 88, 60, 'v1'));
        alpha(smooth((t - 1.04) / 0.5), () => lock(vertical ? 80 : 112, vertical ? 184 : 88, 60));
      });
    }
    if (page) return browser(ctx, page, shot, local, camera, hero, cursor);
    if (vertical && shot === 'hover') {
      shade(true, 346);
      shade(false, 892);
      const project = new Vector3(hero.x, hero.height * 0.72, hero.z).project(camera);
      const x = (w / 2) * (1 + project.x),
        y = (h / 2) * (1 - project.y);
      text('Taller towers. Bigger gains.', 84, 244, 48, honey, (local - 0.08) / 0.48);
      card('hover', 112, 956, 2.22, (local - 0.24) / 0.49);
      text('22 Oct 2026   /   08:58 UTC', 120, 1600, 32, '#f3d9b5', (local - 0.54) / 0.48);
      cursor(x, y, 1, 1 - smooth((local - 0.22) / 0.38));
      return;
    }
    if (shot === 'hover') {
      scrim('right', 0.86, 1184);
      const project = new Vector3(hero.x, hero.height * 0.72, hero.z).project(camera);
      const x = 960 * (1 + project.x),
        y = 540 * (1 - project.y);
      const p = ease((t - 0.08) / 0.48);
      alpha(p, () => {
        line(x, y, x + (1056 - x) * p, y, honey, 2);
        ctx.fillStyle = honey;
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, 7);
        ctx.fill();
      });
      card('hover', 1056, 276, 2.1, (t - 0.24) / 0.49);
      text('Taller towers. Bigger gains.', 1048, 206, 44, honey, (t - 0.12) / 0.48);
      text('22 Oct 2026   /   08:58 UTC', 1064, 888, 28, '#f3d9b5', (t - 0.54) / 0.48);
      cursor(x, y, 1, 1 - smooth((local - 0.22) / 0.38));
    }
    if (shot === 'choose') {
      ctx.save();
      ctx.filter = 'blur(8px)';
      ctx.drawImage(bloom, -12, -12, w + 24, h + 24);
      ctx.restore();
      if (vertical) {
        shade(true, 1216);
        text('Six coins.', 84, 384, 112, ivory, t / 0.54);
        text('Six skylines.', 84, 504, 112, honey, (t - 0.19) / 0.58);
        ctx.translate(100, 648);
        ctx.scale(1.23, 1.23);
        ctx.translate(-1148, -164);
      } else {
        scrim('left', 0.98, 1432);
        scrim('right', 0.8, 928);
        text('Six coins.', 112, 508, 120, ivory, t / 0.54);
        text('Six skylines.', 112, 636, 120, honey, (t - 0.19) / 0.58);
      }
      const k = 2.24,
        x = 1148,
        y = 164,
        press = 28 / 30,
        pick = 98 / 30;
      const pop = ease((local - press) / 0.36);
      card('button', x + k * 24, y, k);
      card('menu', x, y + 82 * k, k, pop);
      const [dx, dy] = ui.menu.hit;
      if (local > 2.42)
        alpha(ease((local - 2.42) / 0.24), () => {
          ctx.fillStyle = '#ffbb6c21';
          ctx.beginPath();
          ctx.roundRect(x + 146 * k, y + 180 * k, 133 * k, 44 * k, 24);
          ctx.fill();
        });
      const m = smooth((local - 0.96) / 1.61),
        a = ease(local / 0.89);
      const cx = lerp(lerp(980, 1572, a), x + k * dx, m),
        cy = lerp(650, 242, a) + m * (y + (82 + dy) * k - 242);
      cursor(cx, cy, local < 2 ? local - press : local - pick, smooth(local / 0.22));
    }
    if (shot === 'coin') {
      if (vertical) {
        shade(false, 920);
        ctx.translate(-28, 816);
      } else scrim('left', 0.9, 1136);
      const accent = preset.theme.primary;
      text(preset.title, 112, 556, 128, ivory);
      const count = job.index;
      for (let i = 0; i < 6; i++) {
        const x = 116 + i * 104;
        line(x, 660, x + 88, 660, i < count ? accent : '#ffffff50', 6);
        if (count === i) line(x, 660, x + 88 * unit((local * 30) / 28 + 0.05), 660, accent, 6);
      }
    }
    if (shot === 'end') {
      const p = ease(t / 0.85);
      ctx.save();
      if (vertical) {
        shade(true, 968);
        ctx.translate(-20, 0);
        ctx.scale(0.9, 0.9);
      } else scrim('left', 0.97, 1328);
      alpha(p, () => lock(116, 268 + (1 - p) * 24, 88));
      text('Explore', 112, 544, 112, ivory, (local - 0.08) / 0.54);
      text('Web3 Cities', 112, 664, 112, honey, (local - 0.18) / 0.56);
      text('web3cities.dawidskinder.pl', 116, 804, 44, ivory, (local - 0.45) / 0.55);
      ctx.restore();
      alpha(smooth((t - 3.65) / 0.36), () => {
        ctx.fillStyle = '#080506';
        ctx.fillRect(0, 0, w, h);
      });
    }
  };
}
