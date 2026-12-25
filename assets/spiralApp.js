/* 项目展示 · 螺旋楼梯 3D 交互（参考 lewhunt/divz 的 Z 轴层叠思路，零依赖原生实现） */
(function () {
  'use strict';
  const D = window.SITE_DATA;
  const projects = (D && D.projects) || [];
  const stage = document.getElementById('spiral-stage');
  const deck = document.getElementById('spiral-deck');
  const dots = document.getElementById('spiral-dots');
  const countEl = document.getElementById('spiral-count');
  const prevBtn = document.getElementById('spiral-prev');
  const nextBtn = document.getElementById('spiral-next');
  if (!stage || !deck || !projects.length) return;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => /^(https?:|assets\/|projects\/|\.\.\/)/i.test(String(u || '')) ? esc(u) : '#';

  let active = 0;
  let wheelLock = 0;
  const n = projects.length;

  function thumb(p) {
    const m = p.heroMedia && p.heroMedia.src ? p.heroMedia : (p.media || []).find(x => x && x.src);
    const inner = m
      ? (m.type === 'video'
          ? `<video src="${safeUrl(m.src)}" muted playsinline preload="metadata"></video>`
          : `<img src="${safeUrl(m.src)}" alt="${esc(p.shortTitle || p.title)}" loading="lazy">`)
      : `<span class="thumb-empty">// ${esc(p.code)} · VIEW PROJECT</span>`;
    return `<div class="project-thumb">${inner}<span class="thumb-tag">${m && m.type === 'video' ? 'VIDEO' : 'CASE →'}</span></div>`;
  }

  deck.innerHTML = projects.map((p, i) => `
    <a class="spiral-step" href="${safeUrl(p.page || ('projects/' + p.id + '.html'))}" data-idx="${i}" aria-label="项目 ${i + 1}：${esc(p.title)}">
      ${thumb(p)}
      <div class="spiral-step-body">
        <div class="project-top"><span class="project-id">${esc(p.code || 'PRJ')} · STEP 0${i + 1}</span><span class="project-status">${esc(p.status)}</span></div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.desc)}</p>
        <div class="project-highlights">${(p.highlights || []).map(h => `<span>${esc(h)}</span>`).join('')}</div>
        <div class="tech-stack">${(p.stack || []).map(s => `<span>${esc(s)}</span>`).join('')}</div>
        <span class="project-enter">进入项目专题站 →</span>
      </div>
    </a>`).join('');

  const steps = Array.from(deck.querySelectorAll('.spiral-step'));
  dots.innerHTML = projects.map((p, i) =>
    `<button class="spiral-dot" type="button" data-idx="${i}" aria-label="切换到项目 ${i + 1}：${esc(p.shortTitle || p.title)}"></button>`).join('');
  const dotBtns = Array.from(dots.querySelectorAll('.spiral-dot'));

  function layout() {
    steps.forEach((el, i) => {
      const d = (i - active + n) % n; // 0 = 当前层；1..n-1 = 螺旋向下
      const x = d * 56, y = d * 32, z = -d * 140;
      const ry = -d * 17, rz = d * 1.4, sc = Math.max(.72, 1 - d * .065);
      el.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${sc})`;
      el.style.opacity = d === 0 ? '1' : String(Math.max(.12, 1 - d * .28));
      el.style.zIndex = String(n - d);
      el.style.filter = d === 0 ? 'none' : `blur(${Math.min(d * .5, 1.6)}px)`;
      el.style.pointerEvents = d > 2 ? 'none' : 'auto';
      el.classList.toggle('is-active', d === 0);
      el.setAttribute('aria-current', d === 0 ? 'true' : 'false');
    });
    dotBtns.forEach((b, i) => b.classList.toggle('active', i === active));
    countEl.innerHTML = `<b>${String(active + 1).padStart(2, '0')}</b> / ${String(n).padStart(2, '0')}`;
  }

  function setActive(i) {
    active = ((i % n) + n) % n;
    layout();
  }

  steps.forEach((el, i) => {
    el.addEventListener('click', e => {
      if (i !== active) { e.preventDefault(); setActive(i); }
    });
  });
  dotBtns.forEach((b, i) => b.addEventListener('click', () => setActive(i)));
  prevBtn.addEventListener('click', () => setActive(active - 1));
  nextBtn.addEventListener('click', () => setActive(active + 1));

  // 仅在舞台处于视口中央时接管滚轮，避免劫持页面正常滚动
  stage.addEventListener('wheel', e => {
    const r = stage.getBoundingClientRect();
    const centerVisible = r.top < window.innerHeight * .45 && r.bottom > window.innerHeight * .55;
    if (!centerVisible) return;
    e.preventDefault();
    const now = Date.now();
    if (now - wheelLock < 420) return;
    if (Math.abs(e.deltaY) < 8 && Math.abs(e.deltaX) < 8) return;
    wheelLock = now;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    setActive(active + (delta > 0 ? 1 : -1));
  }, { passive: false });

  // 触摸滑动
  let touchStart = null;
  stage.addEventListener('touchstart', e => {
    const t = e.touches[0]; touchStart = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (!touchStart) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x, dy = t.clientY - touchStart.y;
    if (Math.abs(dx) > 45 || Math.abs(dy) > 45) {
      const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      setActive(active + (delta < 0 ? 1 : -1));
    }
    touchStart = null;
  }, { passive: true });

  // 鼠标拖动
  let dragStart = null;
  stage.addEventListener('mousedown', e => { dragStart = { x: e.clientX, y: e.clientY }; });
  window.addEventListener('mouseup', e => {
    if (!dragStart) return;
    const dx = e.clientX - dragStart.x, dy = e.clientY - dragStart.y;
    if (Math.abs(dx) > 60 || Math.abs(dy) > 60) {
      const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      setActive(active + (delta < 0 ? 1 : -1));
    }
    dragStart = null;
  });

  // 键盘操作
  stage.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter' && document.activeElement === stage) { window.location.href = steps[active].getAttribute('href'); }
  });

  layout();
})();
