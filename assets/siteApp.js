/* 主站逻辑：数据驱动渲染 + 点云动画 + 博客弹窗 */
(function () {
  'use strict';
  const D = window.SITE_DATA;
  const P = D.profile;
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const safeUrl = (u) => /^(https?:|mailto:|assets\/|projects\/|\.#)/i.test(String(u || '')) ? esc(u) : '#';

  /* 通用媒体渲染 */
  function mediaHtml(m) {
    if (!m || !m.src) return '';
    const src = safeUrl(m.src);
    const body = m.type === 'video'
      ? `<video src="${src}" controls playsinline preload="metadata"></video>`
      : `<img src="${src}" alt="${esc(m.caption || '')}" loading="lazy">`;
    return `<figure class="media-item">${body}${m.caption ? `<figcaption class="media-caption">${esc(m.caption)}</figcaption>` : ''}</figure>`;
  }
  function thumbHtml(p) {
    const m = p.heroMedia && p.heroMedia.src ? p.heroMedia : (p.media || []).find(x => x && x.src);
    const inner = m
      ? (m.type === 'video'
          ? `<video src="${safeUrl(m.src)}" muted playsinline preload="metadata"></video>`
          : `<img src="${safeUrl(m.src)}" alt="${esc(p.shortTitle || p.title)}" loading="lazy">`)
      : `<span class="thumb-empty">// ${esc(p.code)} · VIEW PROJECT</span>`;
    return `<div class="project-thumb">${inner}<span class="thumb-tag">${m && m.type === 'video' ? 'VIDEO' : 'CASE →'}</span></div>`;
  }

  /* ---------- Hero / 指标 / 关于 ---------- */
  function renderHero() {
    $('#hero-status').textContent = P.statusText;
    $('#hero-name').textContent = P.name;
    $('#hero-en').textContent = P.enName;
    $('#hero-desc').innerHTML = P.heroDesc;
    $('#terminal-title').textContent = `ruiqi@portfolio: ~`;
    $('#terminal-body').innerHTML = `
      <div><span class="t-prompt">$</span> <span class="t-cmd">whoami</span></div>
      <div class="t-out">${esc(P.name)} · ${esc(P.cvEducation.split('·')[0].trim())} · ${esc(P.intent)}</div>
      <div><span class="t-prompt">$</span> <span class="t-cmd">cat focus.txt</span></div>
      <div class="t-out">3D Point Cloud Segmentation · Diffusion Model · FEA Simulation</div>
      <div><span class="t-prompt">$</span> <span class="t-cmd">echo $STATUS</span></div>
      <div class="t-out">SCI Q1 Top ×1 published · 1 under review (Nature portfolio) · GPA ${esc(P.gpa)}</div>
      <div><span class="t-prompt">$</span> <span class="t-cmd">./deploy.sh --target github.io</span> <span class="t-out t-blink">█</span></div>`;
    ['#nav-github', '#hero-github'].forEach(s => { const el = $(s); if (el) el.href = safeUrl(P.github); });
    document.title = `${P.name} · 3D Point Cloud & AI Engineer`;
    if (['localhost', '127.0.0.1'].includes(location.hostname)) $('#admin-entry').style.display = '';
  }
  function renderStats() {
    $('#stats-grid').innerHTML = D.stats.map(s => `
      <div class="stat-card reveal">
        <div class="stat-value">${esc(s.value)}<span class="accent">${esc(s.accent)}</span></div>
        <div class="stat-label">${esc(s.label)}</div>
        <div class="stat-meta">${esc(s.meta)}</div>
      </div>`).join('');
  }
  function renderAbout() {
    $('#about-text').innerHTML = P.about.map(t => `<p>${t}</p>`).join('') + `
      <div class="about-links">
        <a href="mailto:${esc(P.email)}">✉ ${esc(P.email)}</a>
        <a href="${safeUrl(P.github)}" target="_blank" rel="noopener noreferrer">⌘ ${esc(P.github.replace(/^https?:\/\//, ''))}</a>
        <a href="${safeUrl(P.csdn)}" target="_blank" rel="noopener noreferrer">✎ CSDN · stay_hard_</a>
      </div>`;
    $('#directions-list').innerHTML = D.directions.map(d => `
      <div class="direction-card"><span class="dir-num">${esc(d.num)}</span><div><h3>${esc(d.title)}</h3><p>${esc(d.desc)}</p></div></div>`).join('');
    $('#skills-grid').innerHTML = D.skills.map(g => `
      <div class="skill-group reveal"><h4>${esc(g.title)}</h4><div class="skill-tags">${g.items.map(([n, core]) =>
        `<span class="skill-tag${core ? ' core' : ''}">${esc(n)}</span>`).join('')}</div></div>`).join('');
  }

  /* ---------- 论文 ---------- */
  function renderPublications() {
    $('#pub-list').innerHTML = D.publications.map(p => `
      <article class="pub-card reveal">
        <div class="pub-badge ${esc(p.badgeClass || '')}">${p.badge}</div>
        <div>
          <div class="pub-meta">${(p.meta || []).map(m => `<span>${esc(m)}</span>`).join('')}</div>
          <h3>${esc(p.title)}</h3><p>${esc(p.desc)}</p>
          <div class="pub-metrics">${(p.metrics || []).map(m => `<span class="metric-chip">${esc(m)}</span>`).join('')}</div>
          <div class="pub-links">${(p.links || []).map(l =>
            `<a href="${safeUrl(l.url)}"${/^https?:/.test(l.url) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${esc(l.text)}</a>`).join('')}</div>
        </div>
      </article>`).join('');
  }

  /* ---------- 项目：由 spiralApp.js 渲染螺旋阶梯 ---------- */
  function renderProjects() { /* 螺旋阶梯由 assets/spiralApp.js 独立驱动 */ }

  /* ---------- 博客 ---------- */
  let activeCategory = '全部';
  function renderBlogFilters() {
    const cats = ['全部', ...new Set(D.posts.map(p => p.category))];
    $('#blog-filters').innerHTML = cats.map(c =>
      `<button class="filter-btn${c === activeCategory ? ' active' : ''}" type="button" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
    $$('#blog-filters .filter-btn').forEach(btn => btn.addEventListener('click', () => {
      activeCategory = btn.dataset.cat; renderBlogFilters(); renderBlogPosts();
    }));
  }
  function renderBlogPosts() {
    const list = activeCategory === '全部' ? D.posts : D.posts.filter(p => p.category === activeCategory);
    $('#blog-grid').innerHTML = list.map(p => `
      <article class="blog-card reveal" data-post="${esc(p.id)}" tabindex="0" role="button" aria-label="阅读：${esc(p.title)}">
        <div class="blog-meta"><span class="blog-cat"># ${esc(p.category)}</span><span>${esc(p.date)}</span><span>${esc(p.read)}</span></div>
        <h3>${esc(p.title)}</h3><p>${esc(p.excerpt)}</p><span class="blog-read">READ_MORE →</span>
      </article>`).join('');
    $$('#blog-grid .blog-card').forEach(card => {
      const open = () => openPost(card.dataset.post);
      card.addEventListener('click', open);
      card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    });
    observeReveals();
  }
  const modal = $('#post-modal');
  function openPost(id) {
    const p = D.posts.find(x => x.id === id);
    if (!p) return;
    $('#modal-path').textContent = `blog/${p.id}.md`;
    $('#modal-content').innerHTML = `
      <span class="post-cat"># ${esc(p.category)}</span>
      <h2 id="modal-title">${esc(p.title)}</h2>
      <div class="post-date">${esc(p.date)} · ${esc(p.read)} · ${esc(P.name)}</div>
      <div class="post-body">${p.html}</div>`;
    modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden'; $('#modal-close').focus();
  }
  function closePost() {
    modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); document.body.style.overflow = '';
  }
  $('#modal-close').addEventListener('click', closePost);
  modal.addEventListener('click', e => { if (e.target === modal) closePost(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && modal.classList.contains('open')) closePost(); });

  /* ---------- 经历 / 奖项 ---------- */
  function renderTimeline() {
    $('#timeline').innerHTML = D.timeline.map(t => `
      <div class="tl-item reveal"><div class="tl-date">${esc(t.date)}</div><h3>${esc(t.title)}</h3>
      <div class="tl-org">${esc(t.org)}</div><p>${esc(t.desc)}</p></div>`).join('');
    $('#awards-list').innerHTML = P.awards.map(a => `<span class="award-chip">${esc(a)}</span>`).join('');
  }

  /* ---------- 电子简历（数据驱动，随编辑同步） ---------- */
  function renderCV() {
    const pubs = D.publications.map(p => `
      <div class="cv-item">
        <div class="cv-item-head"><strong>${esc(p.title)}</strong><span>${esc((p.meta || []).slice(0, 2).join(' · '))}</span></div>
        <p class="cv-tags">${esc((p.metrics || []).join(' · '))}</p>
        <p>${esc(p.desc)}</p>
      </div>`).join('');
    const traffic = D.projects.find(p => p.id === 'trafficLight') || D.projects[2];
    const intern = (P.cvIntern || []).map(i => `
      <div class="cv-item"><div class="cv-item-head"><strong>${esc(i.title)}</strong><span>${esc(i.date)}</span></div>
      <ul>${(i.bullets || []).map(b => `<li>${esc(b)}</li>`).join('')}</ul></div>`).join('');
    $('#cv-sheet').innerHTML = `
      <div class="cv-header">
        <div><h1>${esc(P.name)}</h1><p class="cv-intent">求职意向：${esc(P.intent)}</p></div>
        <div class="cv-contact">
          <div>电话：${esc(P.phone)}</div><div>邮箱：<a href="mailto:${esc(P.email)}">${esc(P.email)}</a></div>
          <div>GitHub：<a href="${safeUrl(P.github)}" target="_blank" rel="noopener noreferrer">${esc(P.github.replace(/^https?:\/\//, ''))}</a></div>
          <div>CSDN：<a href="${safeUrl(P.csdn)}" target="_blank" rel="noopener noreferrer">${esc(P.csdn.replace(/^https?:\/\//, ''))}</a></div>
        </div>
      </div>
      <div class="cv-block"><h3>核心优势</h3><p>${esc(P.cvSummary)}</p></div>
      <div class="cv-block"><h3>科研经历</h3>${pubs}</div>
      ${traffic ? `<div class="cv-block"><h3>项目经历</h3>
        <div class="cv-item"><div class="cv-item-head"><strong>${esc(traffic.title)}</strong><span>后端 / 算法 · 2024.10–2024.12</span></div>
        <p class="cv-tags">${esc((traffic.stack || []).join(' · '))}</p><p>${esc(traffic.desc)}</p>
        <ul>${(traffic.highlights || []).map(h => `<li>${esc(h)}</li>`).join('')}</ul></div></div>` : ''}
      <div class="cv-block"><h3>实习经历</h3>${intern}</div>
      <div class="cv-columns">
        <div class="cv-block"><h3>专业技能</h3><ul class="cv-compact">${(P.cvSkills || []).map(s =>
          `<li><strong>${esc(s.label)}：</strong>${esc(s.text)}</li>`).join('')}</ul></div>
        <div class="cv-block"><h3>教育经历</h3><p>${esc(P.cvEducation)}<br>${esc(P.cvCourses)}</p>
          <h3 style="margin-top:14px">获奖情况</h3><p>${esc(P.awards.join('、'))}</p></div>
      </div>`;
  }

  /* ---------- 联系与页脚 ---------- */
  function renderContact() {
    $('#contact-body').innerHTML = `
      <div><span class="t-prompt">$</span> <span class="t-cmd">./send_message --to ${esc(P.name)}</span></div>
      <div class="t-out">email     : <a href="mailto:${esc(P.email)}">${esc(P.email)}</a></div>
      <div class="t-out">github    : <a href="${safeUrl(P.github)}" target="_blank" rel="noopener noreferrer">${esc(P.github.replace(/^https?:\/\//, ''))}</a></div>
      <div class="t-out">blog      : <a href="${safeUrl(P.csdn)}" target="_blank" rel="noopener noreferrer">${esc(P.csdn.replace(/^https?:\/\//, ''))}</a></div>
      <div class="t-out">paper     : <a href="${safeUrl(P.doi)}" target="_blank" rel="noopener noreferrer">doi.org/10.1016/j.aei.2025.104101</a></div>
      <div class="t-out">location  : ${esc(P.location)}</div>
      <div><span class="t-prompt">$</span> <span class="t-cmd">echo "期待与你交流"</span> <span class="t-out t-blink">█</span></div>`;
    $('#contact-card').innerHTML = `
      <div class="contact-avatar">${esc(P.initials)}</div><h3>${esc(P.name)}</h3>
      <p>3D Point Cloud · Diffusion Model · Engineering Simulation</p>
      <div class="contact-badges">${['SCI 一区 Top 已发表', 'Nature 旗下期刊在审', '省级大创', '优秀毕业论文'].map(b => `<span class="badge">${b}</span>`).join('')}</div>
      <div class="contact-actions">
        ${isMobile
          ? `<a class="btn btn-primary" href="mailto:${esc(P.email)}">✉ 发送邮件</a>`
          : `<a class="btn btn-primary" href="https://mail.163.com/" target="_blank" rel="noopener noreferrer" data-copy-email="1">✉ 打开邮箱网页版写信</a>`}
        <button class="btn btn-outline" type="button" data-copy-email="1">⧉ 复制邮箱</button>
      </div>`;
    $('#footer-copy').innerHTML = `© ${new Date().getFullYear()} ${esc(P.name)} · Built with vanilla HTML/CSS/JS &amp; hosted on GitHub Pages`;
  }

  /* ---------- 打字机 ---------- */
  function typewriter() {
    const el = $('#typewriter'), text = P.typewriter;
    let i = 0;
    function step() {
      if (i <= text.length) { el.textContent = text.slice(0, i++); setTimeout(step, i < 24 ? 65 : 38); }
      else setTimeout(() => { i = 0; el.textContent = ''; step(); }, 5200);
    }
    step();
  }

  /* ---------- 3D 点云 Canvas ---------- */
  function initPointCloud() {
    const canvas = $('#pointcloud-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d'), stats = $('#pc-stats');
    let W = 0, H = 0, dpr = 1;
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const s = 1.0;
    const V = [[-s,-s,-s],[s,-s,-s],[s,s,-s],[-s,s,-s],[-s,-s,s],[s,-s,s],[s,s,s],[-s,s,s]];
    const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7],[0,6],[1,7],[2,4],[3,5]];
    const points = [], rand = (a, b) => a + Math.random() * (b - a);
    edges.forEach(([a, b]) => {
      const A = V[a], B = V[b];
      for (let k = 0; k < 44; k++) {
        const t = Math.random();
        points.push({ x: A[0]+(B[0]-A[0])*t+rand(-.035,.035), y: A[1]+(B[1]-A[1])*t+rand(-.035,.035), z: A[2]+(B[2]-A[2])*t+rand(-.035,.035), r: rand(1.1,2.2), kind: 'beam' });
      }
    });
    for (let k = 0; k < 240; k++) {
      const u = Math.random()*Math.PI*2, v = Math.acos(rand(-1,1)), rad = rand(1.45,1.85);
      points.push({ x: rad*Math.sin(v)*Math.cos(u), y: rad*Math.sin(v)*Math.sin(u), z: rad*Math.cos(v), r: rand(.6,1.4), kind: 'halo' });
    }
    stats.textContent = `N = ${points.length.toLocaleString()} · FPS --`;
    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2); W = rect.width; H = rect.height;
      canvas.width = W*dpr; canvas.height = H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    resize(); window.addEventListener('resize', resize);
    canvas.parentElement.addEventListener('mousemove', e => {
      const rect = canvas.parentElement.getBoundingClientRect();
      mouse.tx = ((e.clientX - rect.left)/rect.width - .5)*.9; mouse.ty = ((e.clientY - rect.top)/rect.height - .5)*.9;
    });
    canvas.parentElement.addEventListener('mouseleave', () => { mouse.tx = 0; mouse.ty = 0; });
    let angle = .4, frames = 0, lastFps = performance.now();
    const darkColors = { beam: '45,212,191', halo: '96,165,250', grid: '45,212,191' };
    const lightColors = { beam: '15,118,110', halo: '37,99,235', grid: '15,118,110' };
    const colors = () => document.documentElement.getAttribute('data-theme') === 'dark' ? darkColors : lightColors;
    function project(p, a, b, scale) {
      const x1 = p[0]*Math.cos(a)+p[2]*Math.sin(a), z1 = -p[0]*Math.sin(a)+p[2]*Math.cos(a);
      const y2 = p[1]*Math.cos(b)-z1*Math.sin(b), z2 = p[1]*Math.sin(b)+z1*Math.cos(b);
      const f = 4.2, k = f/(f+z2+2.2);
      return [W/2+x1*scale*k, H/2+y2*scale*k, z2, k];
    }
    function draw(now) {
      angle += .0055; mouse.x += (mouse.tx-mouse.x)*.06; mouse.y += (mouse.ty-mouse.y)*.06;
      const ay = angle+mouse.x, ax = .35+mouse.y, scale = Math.min(W,H)*.30;
      const C = colors();
      ctx.clearRect(0,0,W,H);
      ctx.strokeStyle = `rgba(${C.grid},0.07)`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(W/2,24); ctx.lineTo(W/2,H-24); ctx.moveTo(24,H/2); ctx.lineTo(W-24,H/2); ctx.stroke();
      // 扫描平面：模拟激光雷达逐层扫描
      const scanY = H/2 + Math.sin(now*.0012)*H*.34;
      const grad = ctx.createLinearGradient(0, scanY-26, 0, scanY+26);
      grad.addColorStop(0, `rgba(${C.halo},0)`);
      grad.addColorStop(.5, `rgba(${C.halo},.11)`);
      grad.addColorStop(1, `rgba(${C.halo},0)`);
      ctx.fillStyle = grad; ctx.fillRect(24, scanY-26, W-48, 52);
      ctx.strokeStyle = `rgba(${C.halo},.24)`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(30, scanY); ctx.lineTo(W-30, scanY); ctx.stroke();
      ctx.strokeStyle = `rgba(${C.halo},.30)`;
      edges.forEach(([a,b]) => { const A = project(V[a],ay,ax,scale), B = project(V[b],ay,ax,scale); ctx.beginPath(); ctx.moveTo(A[0],A[1]); ctx.lineTo(B[0],B[1]); ctx.stroke(); });
      points.map(p => { const q = project([p.x,p.y,p.z],ay,ax,scale); return { x:q[0], y:q[1], z:q[2], k:q[3], r:p.r, kind:p.kind }; })
        .sort((a,b) => a.z-b.z).forEach(p => {
          const depth = Math.max(0, Math.min(1, (p.z+2.2)/4.4));
          const nearScan = Math.max(0, 1 - Math.abs(p.y - scanY)/42);
          const alpha = Math.min(1, (1-depth*.72)*(p.kind==='halo'?.42:.95) + nearScan*.35);
          ctx.fillStyle = p.kind==='halo' ? `rgba(${C.halo},${alpha.toFixed(3)})` : `rgba(${C.beam},${alpha.toFixed(3)})`;
          ctx.beginPath(); ctx.arc(p.x,p.y,p.r*p.k*(p.kind==='halo'?.85:1.25 + nearScan*.35),0,Math.PI*2); ctx.fill();
        });
      frames++;
      if (now-lastFps >= 800) { stats.textContent = `N = ${points.length.toLocaleString()} · FPS ${Math.round(frames*1000/(now-lastFps))}`; frames = 0; lastFps = now; }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  /* ---------- 导航与渐显 ---------- */
  function initNavigation() {
    const header = $('#site-header'), toggle = $('#menu-toggle'), nav = $('#nav-links');
    const themeBtn = $('#theme-toggle'), progress = $('#scroll-progress');
    function syncThemeBtn() {
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      if (themeBtn) themeBtn.textContent = dark ? '☾' : '☀';
      if (themeBtn) themeBtn.title = dark ? '切换到浅色主题' : '切换到深色主题';
    }
    syncThemeBtn();
    if (themeBtn) themeBtn.addEventListener('click', () => {
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      if (dark) document.documentElement.removeAttribute('data-theme');
      else document.documentElement.setAttribute('data-theme', 'dark');
      try { localStorage.setItem('siteTheme', dark ? 'light' : 'dark'); } catch (e) {}
      syncThemeBtn();
      window.dispatchEvent(new Event('themechange'));
    });
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open'); toggle.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
    });
    $$('#nav-links a').forEach(a => a.addEventListener('click', () => {
      nav.classList.remove('open'); toggle.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false');
    }));
    const sections = $$('main section[id]');
    function onScroll() {
      header.classList.toggle('scrolled', window.scrollY > 20);
      if (progress) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        progress.style.width = (max > 0 ? Math.min(100, window.scrollY / max * 100) : 0) + '%';
      }
      let current = '';
      sections.forEach(sec => { if (window.scrollY + 140 >= sec.offsetTop) current = sec.id; });
      $$('#nav-links a').forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + current));
    }
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }
  let revealObserver;
  function observeReveals() {
    if (!revealObserver) revealObserver = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); revealObserver.unobserve(e.target); } });
    }, { threshold: .08, rootMargin: '0px 0px -30px 0px' });
    $$('.reveal:not(.visible)').forEach(el => revealObserver.observe(el));
  }

  /* ---------- 邮箱复制兜底（无默认邮件客户端时也有反馈） ---------- */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    } else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }
  let toastTimer;
  function showToast(msg) {
    let el = $('#site-toast');
    if (!el) { el = document.createElement('div'); el.id = 'site-toast'; el.className = 'site-toast'; document.body.appendChild(el); }
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }
  document.addEventListener('click', (e) => {
    const copyBtn = e.target.closest('[data-copy-email]');
    if (copyBtn) { copyText(P.email); showToast('已复制邮箱：' + P.email); return; }
    const mailLink = e.target.closest('a[href^="mailto:"]');
    if (mailLink) {
      const addr = decodeURIComponent(mailLink.getAttribute('href').replace(/^mailto:/i, '').split('?')[0]);
      copyText(addr);
      if (!isMobile) e.preventDefault();
      showToast(isMobile
        ? '已复制邮箱：' + addr + '（若未自动打开邮件软件，可直接粘贴）'
        : '已复制邮箱：' + addr + '；本机未配置邮件软件，可在联系区打开 163 邮箱网页版写信');
    }
  });

  /* ---------- 初始化 ---------- */
  renderHero(); renderStats(); renderAbout(); renderPublications(); renderProjects();
  renderBlogFilters(); renderBlogPosts(); renderTimeline(); renderCV(); renderContact();
  $('#print-btn').addEventListener('click', () => window.print());
  initNavigation(); typewriter(); initPointCloud(); observeReveals();
})();
