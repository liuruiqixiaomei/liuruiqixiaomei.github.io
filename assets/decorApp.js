/* 装饰层逻辑：像素风点云 / 扩散去噪 / 应力场动画 + 真实科研图氛围纹理 */
(function () {
  'use strict';
  const root = getComputedStyle(document.documentElement);
  const cssVar = (n, fallback) => (root.getPropertyValue(n) || '').trim() || fallback;
  let C = {
    bg: cssVar('--bg', '#f5f7fb'),
    accent: cssVar('--accent', '#0f766e'),
    cyan: cssVar('--cyan', '#2563eb'),
    amber: cssVar('--amber', '#d97706')
  };
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 真实科研图仅作低透明度氛围纹理，不承载正式信息 */
  document.querySelectorAll('[data-decor-photo]').forEach(el => {
    const src = el.getAttribute('data-decor-photo');
    if (src) el.style.backgroundImage = `url("${src}")`;
  });

  const hexRgb = (hex) => {
    const v = hex.replace('#', '');
    return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
  };
  let A = hexRgb(C.accent), Y = hexRgb(C.cyan), O = hexRgb(C.amber);
  window.addEventListener('themechange', () => {
    C = { bg: cssVar('--bg', '#f5f7fb'), accent: cssVar('--accent', '#0f766e'),
      cyan: cssVar('--cyan', '#2563eb'), amber: cssVar('--amber', '#d97706') };
    A = hexRgb(C.accent); Y = hexRgb(C.cyan); O = hexRgb(C.amber);
  });
  const jet = (v) => {
    v = Math.max(0, Math.min(1, v));
    const stops = [[0, [12, 32, 96]], [.28, [18, 132, 210]], [.52, [0, 220, 150]], [.76, [245, 185, 66]], [1, [235, 72, 66]]];
    for (let i = 1; i < stops.length; i++) {
      if (v <= stops[i][0]) {
        const a = stops[i - 1], b = stops[i], k = (v - a[0]) / (b[0] - a[0]);
        return a[1].map((c, j) => Math.round(c + (b[1][j] - c) * k));
      }
    }
    return stops[stops.length - 1][1];
  };
  const px = (ctx, x, y, rgb, alpha = 1) => {
    ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
    ctx.fillRect(x, y, 1, 1);
  };
  const hash = (x, y, s) => {
    const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };

  /* 像素点云：钢架骨架投影 + 沿边游走的像素点 */
  const V = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
  const E = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
  function drawCloud(ctx, w, h, t) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    const a = t * .35 + .4, b = .32;
    const proj = (p) => {
      const x1 = p[0] * Math.cos(a) + p[2] * Math.sin(a);
      const z1 = -p[0] * Math.sin(a) + p[2] * Math.cos(a);
      const y2 = p[1] * Math.cos(b) - z1 * Math.sin(b);
      const z2 = p[1] * Math.sin(b) + z1 * Math.cos(b);
      const k = 3.6 / (3.6 + z2 + 1.2);
      return [w / 2 + x1 * w * .27 * k, h / 2 + y2 * h * .27 * k];
    };
    E.forEach(([i, j]) => {
      const p = proj(V[i]), q = proj(V[j]);
      const steps = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]));
      for (let s = 0; s <= steps; s += 2) {
        const k = s / Math.max(1, steps);
        px(ctx, Math.round(p[0] + (q[0] - p[0]) * k), Math.round(p[1] + (q[1] - p[1]) * k), Y, .35);
      }
    });
    E.forEach(([i, j], ei) => {
      const p = proj(V[i]), q = proj(V[j]);
      for (let s = 0; s < 9; s++) {
        const k = (hash(ei, s, Math.floor(t * 8) * .05) + t * .08 + s / 9) % 1;
        const x = Math.round(p[0] + (q[0] - p[0]) * k + (hash(ei, s, 3) - .5) * 2);
        const y = Math.round(p[1] + (q[1] - p[1]) * k + (hash(ei, s, 7) - .5) * 2);
        px(ctx, x, y, s % 4 === 0 ? Y : A, .55 + .45 * hash(ei, s, 11));
      }
    });
    const sy = Math.floor((t * 7) % h);
    ctx.fillStyle = `rgba(${A[0]},${A[1]},${A[2]},0.22)`; ctx.fillRect(0, sy, w, 1);
  }

  /* 像素扩散去噪：每列从纯噪声逐步收敛到孔边应力环 */
  function drawDiffusion(ctx, w, h, t) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    const c1 = [w * .3, h * .5], c2 = [w * .72, h * .5];
    for (let x = 0; x < w; x++) {
      const prog = Math.max(0, Math.min(1, (t * .45 - x / w * .95 + 1.3) % 1.6 - .3));
      for (let y = 0; y < h; y++) {
        const d = Math.min(Math.hypot(x - c1[0], (y - c1[1]) * 1.2), Math.hypot(x - c2[0], (y - c2[1]) * 1.2));
        const target = Math.exp(-Math.pow((d - 2.6) / 1.5, 2));
        const noise = hash(x, y, Math.floor(t * 14) * .13);
        const v = noise * (1 - prog) + target * prog;
        const rgb = prog < .35 ? jet(noise * .35) : jet(v);
        px(ctx, x, y, rgb, .35 + .65 * prog);
      }
    }
  }

  /* 像素应力场：钻孔法兰孔边应力集中环的 8-bit 热力脉动 */
  function drawStress(ctx, w, h, t) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    const holes = [[w * .22, h * .5], [w * .5, h * .5], [w * .78, h * .5]];
    const pulse = .82 + .18 * Math.sin(t * 1.6);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let v = .06 * Math.sin(x * .22 + t) + .04 * Math.cos(y * .35 - t * .8);
        let hole = false;
        for (const [hx, hy] of holes) {
          const d = Math.hypot((x - hx) * .9, (y - hy) * 1.4);
          if (d < 1.5) hole = true;
          v += Math.exp(-Math.pow((d - 2.7) / 1.9, 2)) * .85 * pulse;
        }
        if (hole) px(ctx, x, y, [8, 14, 20]);
        else px(ctx, x, y, jet(v), .85);
      }
    }
  }

  const DRAW = { cloud: drawCloud, diffusion: drawDiffusion, stress: drawStress };
  document.querySelectorAll('canvas[data-decor]').forEach(canvas => {
    const type = canvas.getAttribute('data-decor');
    const draw = DRAW[type] || drawCloud;
    const w = type === 'diffusion' ? 60 : (type === 'stress' ? 40 : 32);
    const h = type === 'diffusion' ? 10 : (type === 'stress' ? 12 : 20);
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    let active = false, raf = 0;
    const start = performance.now();
    const frame = (now) => {
      if (!active) return;
      draw(ctx, w, h, reduced ? .35 : (now - start) / 1000);
      if (!reduced) raf = requestAnimationFrame(frame);
    };
    const box = canvas.closest('.pixel-band, .pixel-footer, .pixel-corner') || canvas;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        entries.forEach(e => {
          if (e.isIntersecting && !active) { active = true; raf = requestAnimationFrame(frame); }
          else if (!e.isIntersecting && active) { active = false; cancelAnimationFrame(raf); }
        });
      }, { threshold: .01 }).observe(box);
    } else { active = true; raf = requestAnimationFrame(frame); }
    draw(ctx, w, h, .35);
  });

  /* 装饰性进度文字（仅装饰，不属于正文） */
  const stepEl = document.querySelector('[data-decor-step]');
  if (stepEl) {
    let k = 0;
    setInterval(() => {
      if (reduced || document.hidden) return;
      k = (k + 7) % 1000;
      stepEl.textContent = `STEP ${String(k).padStart(3, '0')}/1000 · SSIM → 0.920`;
    }, 900);
  }
})();
