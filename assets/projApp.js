/* 项目专题站统一渲染逻辑 */
(function () {
  'use strict';
  const D = window.SITE_DATA;
  const P = D.profile;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (u) => /^(https?:|mailto:|assets\/|projects\/|\.\.\/)/i.test(String(u || '')) ? esc(u) : '';
  /* 专题页位于 projects/ 下，站内根相对路径需补 ../ 才能正确解析 */
  const projUrl = (u) => {
    const s = String(u || '');
    return /^(assets\/|projects\/)/i.test(s) ? '../' + esc(s) : safeUrl(s);
  };

  const id = document.body.dataset.project;
  const p = D.projects.find(x => x.id === id) || D.projects[0];
  const idx = D.projects.indexOf(p);
  const next = D.projects[(idx + 1) % D.projects.length];
  document.title = `${p.shortTitle || p.title} · ${P.name} 项目专题`;

  function mediaHtml(m) {
    if (!m || !m.src) return '';
    const src = projUrl(m.src);
    const body = m.type === 'video'
      ? `<video src="${src}" controls playsinline preload="metadata"></video>`
      : `<img src="${src}" alt="${esc(m.caption || '')}" loading="lazy">`;
    return `<figure class="media-item">${body}${m.caption ? `<figcaption class="media-caption">${esc(m.caption)}</figcaption>` : ''}</figure>`;
  }

  /* 顶部项目切换 */
  $('#proj-switch').innerHTML = D.projects.map(x =>
    `<a href="${projUrl(x.page)}" class="${x.id === p.id ? 'active' : ''}">${esc(x.shortTitle || x.code)}</a>`).join('');
  if (['localhost', '127.0.0.1'].includes(location.hostname)) $('#admin-entry').style.display = '';
  $('#admin-entry').href = '../admin.html';

  /* 主题切换（与主站共享 localStorage 偏好） */
  const themeBtn = document.createElement('button');
  themeBtn.className = 'theme-toggle';
  themeBtn.type = 'button';
  themeBtn.setAttribute('aria-label', '切换主题');
  const syncTheme = () => {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    themeBtn.textContent = dark ? '☾' : '☀';
    themeBtn.title = dark ? '切换到浅色主题' : '切换到深色主题';
  };
  syncTheme();
  themeBtn.addEventListener('click', () => {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (dark) document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', 'dark');
    try { localStorage.setItem('siteTheme', dark ? 'light' : 'dark'); } catch (e) {}
    syncTheme();
    window.dispatchEvent(new Event('themechange'));
  });
  $('#admin-entry').parentNode.insertBefore(themeBtn, $('#admin-entry'));

  /* Hero */
  $('#proj-hero').innerHTML = `
    <div class="proj-top-meta"><span class="proj-code">${esc(p.code || 'PRJ')}</span><span class="proj-status">${esc(p.status)}</span><span style="color:var(--dim)">/ ${esc(p.shortTitle || '')}</span></div>
    <h1>${esc(p.title)}</h1>
    <p class="proj-desc">${esc(p.desc)}</p>
    <div class="proj-highlights">${(p.highlights || []).map(h => `<span>${esc(h)}</span>`).join('')}</div>
    <div class="proj-actions">
      ${p.repo ? `<a class="btn btn-primary" href="${safeUrl(p.repo)}" target="_blank" rel="noopener noreferrer">⌘ ${esc(p.repoLabel || '查看源码 ↗')}</a>` : ''}
      <a class="btn btn-outline" href="#overview">阅读专题文档 ↓</a>
      <a class="btn btn-outline" href="../index.html#projects">← 返回全部项目</a>
    </div>
    <div class="proj-stack">${(p.stack || []).map(s => `<span>${esc(s)}</span>`).join('')}</div>
    ${p.heroMedia && p.heroMedia.src ? `<div class="proj-hero-media media-gallery">${mediaHtml(p.heroMedia)}</div>` : ''}`;

  /* 01 基本介绍 */
  const o = p.overview || {};
  $('#sec-overview').innerHTML = `
    <div class="proj-card"><h3>研究背景</h3><p>${esc(o.background || '')}</p></div>
    <div class="proj-card"><h3>项目目标</h3><p>${esc(o.goal || '')}</p></div>
    <div class="proj-card"><h3>技术路线</h3><p>${esc(o.approach || '')}</p>
      <div class="proj-metric-grid">${(o.metrics || []).map(m => `<div class="proj-metric">${esc(m)}</div>`).join('')}</div>
    </div>`;

  /* 02 使用方式 */
  const u = p.usage || {};
  $('#sec-usage').innerHTML = `
    <div class="proj-card"><h3>环境要求</h3><ul class="proj-req">${(u.requirements || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>
    ${(u.steps || []).map(s => `
      <div class="code-block">
        <div class="code-head"><span>${esc(s.title)}</span><button class="copy-btn" type="button">复制</button></div>
        <pre><code>${esc(s.code)}</code></pre>
      </div>`).join('')}
    ${u.tips ? `<div class="proj-tip">⚠ ${esc(u.tips)}</div>` : ''}`;

  /* 03 配套文档 */
  const d = p.docs || {};
  $('#sec-docs').innerHTML = `
    <div class="proj-card"><h3>目录结构</h3><p>${esc(d.structure || '')}</p></div>
    <div class="proj-card"><h3>关键参数 / 模块说明</h3>
      <table class="param-table"><thead><tr><th>名称</th><th>说明</th><th>类型 / 取值</th></tr></thead>
      <tbody>${(d.params || []).map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.desc)}</td><td>${esc(r.type)}</td></tr>`).join('')}</tbody></table>
    </div>
    ${d.reference ? `<div class="proj-card"><h3>引用与成果</h3><p>${esc(d.reference)}</p></div>` : ''}`;

  /* 04 使用案例 */
  $('#sec-cases').innerHTML = (p.cases || []).map(c => `
    <div class="case-card">
      <h3>${esc(c.title)}</h3><p>${esc(c.desc)}</p>
      <div class="case-io"><div><b>INPUT / 输入</b><span>${esc(c.input || '')}</span></div><div><b>OUTPUT / 输出</b><span>${esc(c.output || '')}</span></div></div>
      ${c.media && c.media.src ? `<div class="media-gallery">${mediaHtml(c.media)}</div>` : ''}
    </div>`).join('');

  /* 05 媒体画廊 */
  const media = (p.media || []).filter(m => m && m.src);
  $('#sec-media').innerHTML = media.length
    ? `<div class="media-gallery">${media.map(mediaHtml).join('')}</div>`
    : `<div class="media-empty">// 暂无图片或视频。打开本地编辑工具 <a href="../admin.html">admin.html</a>，在「项目经历 → 媒体画廊」中上传图片或视频即可展示。</div>`;

  /* 底部导航 */
  $('#proj-footer-nav').innerHTML = `
    <a href="../index.html#projects">← 返回首页项目区</a>
    <span style="color:var(--dim)">${esc(p.code)} · ${esc(P.name)}</span>
    <a href="${projUrl(next.page)}">下一个项目：${esc(next.shortTitle || next.title)} →</a>`;

  /* 代码块复制 */
  $$('.copy-btn').forEach(btn => btn.addEventListener('click', () => {
    const code = btn.closest('.code-block').querySelector('code').textContent;
    navigator.clipboard.writeText(code).then(() => {
      btn.textContent = '已复制'; setTimeout(() => { btn.textContent = '复制'; }, 1500);
    }).catch(() => { btn.textContent = '复制失败'; setTimeout(() => { btn.textContent = '复制'; }, 1500); });
  }));

  /* TOC 高亮 */
  const links = $$('.proj-toc a');
  const secs = links.map(a => $(a.getAttribute('href')));
  window.addEventListener('scroll', () => {
    let cur = secs[0];
    secs.forEach(s => { if (s && window.scrollY + 140 >= s.offsetTop) cur = s; });
    links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + (cur && cur.id)));
  }, { passive: true });
})();
