/* PC-01 · 原创点阵向导：随板块切换提示、眼球跟随鼠标、点击互动 */
(function () {
  'use strict';
  const host = document.getElementById('buddy');
  if (!host) return;
  const bubble = host.querySelector('.buddy-bubble');
  const bTitle = host.querySelector('.buddy-title');
  const bText = host.querySelector('.buddy-text');
  const btn = host.querySelector('.buddy-btn');
  const close = host.querySelector('.buddy-close');
  const eyes = Array.from(host.querySelectorAll('.buddy-eye'));

  const tips = {
    top: ['HELLO // PC-01', '我是点阵向导 PC-01，由 3D 点云与扩散核构成。往下滑动，看看我的科研与项目吧。'],
    about: ['ABOUT // 研究方向', '从点云逐点分割到应力场生成，我习惯把算法放到真实工程问题里验证。'],
    research: ['PUBLICATIONS // 论文', '这里有两段科研经历对应的期刊与等级；已按复试简历统一校准。'],
    projects: ['SPIRAL // 项目阶梯', '滚轮、拖动或点箭头旋转楼梯，选中后再点卡片就能进入独立专题站。'],
    blog: ['WRITING // 技术博客', '点卡片读全文；分类标签可以按方向筛选。'],
    experience: ['TIMELINE // 经历', '科研、实习与竞赛串起来的一条完整工程训练链路。'],
    resume: ['CV // 电子简历', '需要留档的话，点右上角「打印 / 导出 PDF」即可存成白底 A4。'],
    contact: ['CONTACT // 联系', '欢迎来信聊算法岗位、科研合作或技术交流。']
  };
  let current = 'top', cycle = 0, hideTimer = null;

  function say(key, force) {
    const t = tips[key] || tips.top;
    if (!force && key === current && !hideTimer) return;
    current = key;
    bTitle.textContent = t[0];
    bText.textContent = t[1];
    bubble.classList.add('show');
    host.classList.remove('speaking');
    void host.offsetWidth;
    host.classList.add('speaking');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { bubble.classList.remove('show'); hideTimer = null; }, 6500);
  }

  btn.addEventListener('click', () => {
    cycle++;
    if (cycle % 3 === 0) { bubble.classList.remove('show'); clearTimeout(hideTimer); hideTimer = null; return; }
    say(current, true);
  });
  close.addEventListener('click', e => {
    e.stopPropagation();
    host.style.display = 'none';
    try { localStorage.setItem('buddyHidden', '1'); } catch (e) {}
  });
  if (localStorage.getItem('buddyHidden') === '1') host.style.display = 'none';

  // 眼球跟随鼠标
  document.addEventListener('mousemove', e => {
    const r = btn.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / 240;
    const dy = (e.clientY - (r.top + r.height / 2)) / 240;
    const tx = Math.max(-2.2, Math.min(2.2, dx * 2.4));
    const ty = Math.max(-1.6, Math.min(1.6, dy * 2.0));
    eyes.forEach(el => { el.style.transform = `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px)`; });
  }, { passive: true });

  // 根据可见板块切换提示
  const sections = Array.from(document.querySelectorAll('main section[id]'));
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      let key = 'top';
      for (const sec of sections) {
        const r = sec.getBoundingClientRect();
        if (r.top < window.innerHeight * .48) key = sec.id;
      }
      if (key !== current) say(key);
      ticking = false;
    });
  }, { passive: true });

  setTimeout(() => say('top', true), 1400);
})();
