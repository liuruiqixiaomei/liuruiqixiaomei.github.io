/* 本地编辑工具：编辑个人信息 / 项目经历 / 博客 / 其他数据，支持媒体上传与一键推送 */
(function () {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const lines = (arr) => (arr || []).join('\n');
  const splitLines = (s) => String(s || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const splitComma = (s) => String(s || '').split(/[,，]/).map(x => x.trim()).filter(Boolean);

  let state = clone(window.SITE_DATA);
  let activePanel = 'profile';
  let activeProject = state.projects[0] && state.projects[0].id;
  let activePost = state.posts[0] && state.posts[0].id;
  let online = false;

  function toast(msg, type = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = msg;
    $('#toast-wrap').appendChild(el);
    setTimeout(() => el.remove(), 3800);
  }
  function showLog(title, text) {
    $('#log-title').textContent = title;
    $('#log-content').textContent = text;
    $('#log-modal').classList.add('open');
  }
  $('#log-close').addEventListener('click', () => $('#log-modal').classList.remove('open'));
  $('#log-modal').addEventListener('click', e => { if (e.target.id === 'log-modal') $('#log-modal').classList.remove('open'); });

  async function api(path, body) {
    const res = await fetch(path, body ? {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    } : { method: 'GET' });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    if (!res.ok) throw new Error(data.error || data.message || `HTTP ${res.status}`);
    return data;
  }

  /* ---------- 表单片段 ---------- */
  function field(label, name, value, opts = {}) {
    const { type = 'text', full = false, hint = '', cls = '', rows = 4, placeholder = '' } = opts;
    const id = 'f-' + name;
    const common = `id="${id}" name="${name}" placeholder="${esc(placeholder)}" class="${esc(cls)}"`;
    let input;
    if (type === 'textarea') input = `<textarea ${common} rows="${rows}">${esc(value)}</textarea>`;
    else input = `<input type="${type}" ${common} value="${esc(value)}">`;
    return `<div class="field${full ? ' full' : ''}"><label for="${id}">${esc(label)}</label>${input}${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>`;
  }
  const val = (name) => {
    const el = $(`[name="${name}"]`);
    return el ? el.value : '';
  };
  const card = (title, body) => `<div class="form-card"><h3>${esc(title)}</h3>${body}</div>`;

  /* ---------- 个人信息 ---------- */
  function renderProfile() {
    const p = state.profile;
    $('#profile-form').innerHTML =
      card('基础身份', `<div class="form-grid">
        ${field('姓名', 'p.name', p.name)}
        ${field('英文名', 'p.enName', p.enName)}
        ${field('头像缩写', 'p.initials', p.initials)}
        ${field('求职意向', 'p.intent', p.intent)}
        ${field('状态标语', 'p.statusText', p.statusText, { full: true })}
        ${field('打字机副标题', 'p.typewriter', p.typewriter, { full: true })}
        ${field('Hero 简介（支持 HTML）', 'p.heroDesc', p.heroDesc, { type: 'textarea', full: true, rows: 3 })}
      </div>`) +
      card('关于我（每段之间空一行）', field('关于正文（支持 HTML）', 'p.about', lines(p.about), { type: 'textarea', full: true, rows: 8 })) +
      card('联系信息', `<div class="form-grid">
        ${field('邮箱', 'p.email', p.email)}
        ${field('电话', 'p.phone', p.phone)}
        ${field('GitHub 链接', 'p.github', p.github)}
        ${field('CSDN 链接', 'p.csdn', p.csdn)}
        ${field('论文 DOI', 'p.doi', p.doi)}
        ${field('所在地', 'p.location', p.location)}
        ${field('GPA', 'p.gpa', p.gpa)}
      </div>`) +
      card('电子简历', `<div class="form-grid">
        ${field('核心优势', 'p.cvSummary', p.cvSummary, { type: 'textarea', full: true, rows: 3 })}
        ${field('教育经历', 'p.cvEducation', p.cvEducation, { full: true })}
        ${field('主修课程', 'p.cvCourses', p.cvCourses, { full: true })}
        ${field('专业技能（每行「标签：内容」）', 'p.cvSkills', (p.cvSkills || []).map(s => `${s.label}：${s.text}`).join('\n'), { type: 'textarea', full: true, rows: 5 })}
        ${field('实习经历（JSON 数组）', 'p.cvIntern', JSON.stringify(p.cvIntern || [], null, 2), { type: 'textarea', cls: 'code-input', full: true, rows: 6 })}
        ${field('荣誉奖项（每行一条）', 'p.awards', lines(p.awards), { type: 'textarea', full: true, rows: 4 })}
      </div>`);
  }
  function collectProfile() {
    const p = state.profile;
    const map = {
      name: 'p.name', enName: 'p.enName', initials: 'p.initials', intent: 'p.intent',
      statusText: 'p.statusText', typewriter: 'p.typewriter', heroDesc: 'p.heroDesc',
      email: 'p.email', phone: 'p.phone', github: 'p.github', csdn: 'p.csdn',
      doi: 'p.doi', location: 'p.location', gpa: 'p.gpa', cvSummary: 'p.cvSummary',
      cvEducation: 'p.cvEducation', cvCourses: 'p.cvCourses'
    };
    Object.keys(map).forEach(k => { p[k] = val(map[k]); });
    p.about = splitLines(val('p.about'));
    p.awards = splitLines(val('p.awards'));
    p.cvSkills = splitLines(val('p.cvSkills')).map(line => {
      const i = line.indexOf('：') >= 0 ? line.indexOf('：') : line.indexOf(':');
      return i > 0 ? { label: line.slice(0, i).trim(), text: line.slice(i + 1).trim() } : { label: '技能', text: line };
    });
    try { p.cvIntern = JSON.parse(val('p.cvIntern')); } catch { toast('实习经历 JSON 格式有误，未更新', 'err'); }
  }

  /* ---------- 媒体上传 ---------- */
  async function uploadFile(file) {
    if (!file) return null;
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) { toast('仅支持图片或视频文件', 'err'); return null; }
    const limit = isVideo ? 120 * 1024 * 1024 : 20 * 1024 * 1024;
    if (file.size > limit) { toast('文件过大（图片 ≤20MB，视频 ≤120MB）', 'err'); return null; }
    if (!online) { toast('请先运行 startDev.bat 启动本地服务', 'err'); return null; }
    const dataUrl = await new Promise((resolve, reject) => {
      const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(file);
    });
    try {
      const res = await api('../api/upload', {
        name: file.name, mime: file.type, data: dataUrl.split(',')[1]
      });
      toast('已上传 ' + res.url, 'ok');
      return res;
    } catch (e) { toast('上传失败：' + e.message, 'err'); return null; }
  }
  function mediaPreview(list, onDelete, onReplaceCover) {
    if (!list || !list.length) return '<div class="media-empty" style="padding:14px;font-size:11px">// 暂无媒体</div>';
    return `<div class="media-preview-grid">${list.map((m, i) => `
      <div class="media-preview">
        ${m.type === 'video' ? `<video src="${esc(m.src)}" controls preload="metadata"></video>` : `<img src="${esc(m.src)}" alt="">`}
        <div class="pv-foot"><span title="${esc(m.src)}">${esc(m.src.split('/').pop())}</span>
          <span>${onReplaceCover ? `<button type="button" class="del-media" data-cover="${i}" title="设为封面">★</button> ` : ''}<button type="button" class="del-media" data-del="${i}" title="移除">✕</button></span>
        </div>
      </div>`).join('')}</div>`;
  }
  function uploadBlock(id, label, multiple = true) {
    return `<div class="media-upload"><label class="upload-label" for="${id}">＋ ${esc(label)}</label>
      <input type="file" id="${id}" accept="image/*,video/*"${multiple ? ' multiple' : ''}></div>`;
  }

  /* ---------- 项目经历 ---------- */
  function renderProjects() {
    const pills = state.projects.map(x =>
      `<button type="button" class="item-pill${x.id === activeProject ? ' active' : ''}" data-proj="${esc(x.id)}">${esc(x.shortTitle || x.code)}</button>`).join('');
    const p = state.projects.find(x => x.id === activeProject) || state.projects[0];
    if (!p) { $('#projects-form').innerHTML = '<div class="form-card">暂无项目，请点击「新增项目」</div>'; return; }
    activeProject = p.id;
    const o = p.overview || {}, u = p.usage || {}, d = p.docs || {};
    $('#projects-form').innerHTML = `
      <div class="item-bar">
        <div class="item-list">${pills}</div>
        <button type="button" class="btn btn-outline btn-sm" id="add-proj">＋ 新增项目</button>
        <button type="button" class="btn btn-danger btn-sm" id="del-proj">删除当前项目</button>
      </div>
      ${card('基础信息', `<div class="form-grid">
        ${field('项目 ID（驼峰，用于专题页文件名）', 'j.id', p.id, { hint: '例如 steelSeg，对应 projects/steelSeg.html' })}
        ${field('专题页路径', 'j.page', p.page)}
        ${field('编号', 'j.code', p.code)}
        ${field('状态标签', 'j.status', p.status)}
        ${field('项目标题', 'j.title', p.title, { full: true })}
        ${field('短标题（导航用）', 'j.shortTitle', p.shortTitle)}
        ${field('仓库链接', 'j.repo', p.repo)}
        ${field('仓库按钮文案', 'j.repoLabel', p.repoLabel)}
        ${field('简介', 'j.desc', p.desc, { type: 'textarea', full: true, rows: 3 })}
        ${field('亮点指标（每行一条）', 'j.highlights', lines(p.highlights), { type: 'textarea', full: true, rows: 3 })}
        ${field('技术栈（逗号分隔）', 'j.stack', (p.stack || []).join(', '), { full: true })}
      </div>`)}
      <div class="form-card"><h3>封面媒体（图片或视频）</h3>
        ${mediaPreview(p.heroMedia && p.heroMedia.src ? [p.heroMedia] : [], () => { p.heroMedia = { type: 'image', src: '', caption: '' }; renderProjects(); })}
        ${uploadBlock('upload-cover', '上传封面（自动设为封面）', false)}
      </div>
      ${card('01 基本介绍（专题页）', `<div class="form-grid">
        ${field('研究背景', 'j.overview.background', o.background, { type: 'textarea', full: true, rows: 3 })}
        ${field('项目目标', 'j.overview.goal', o.goal, { type: 'textarea', full: true, rows: 3 })}
        ${field('技术路线', 'j.overview.approach', o.approach, { type: 'textarea', full: true, rows: 3 })}
        ${field('成果指标（每行一条）', 'j.overview.metrics', lines(o.metrics), { type: 'textarea', full: true, rows: 3 })}
      </div>`)}
      <div class="form-card"><h3>02 使用方式（专题页）</h3>
        ${field('环境要求（每行一条）', 'j.usage.requirements', lines(u.requirements), { type: 'textarea', full: true, rows: 3 })}
        <div style="margin:16px 0 10px;font-family:var(--mono);font-size:11px;color:var(--cyan)">步骤与命令</div>
        <div id="steps-list">${(u.steps || []).map((s, i) => `
          <div class="sub-card" data-step="${i}">
            <div class="sub-card-head"><strong>STEP ${i + 1}</strong><button type="button" class="btn btn-danger btn-sm" data-del-step="${i}">删除</button></div>
            ${field('步骤标题', `j.usage.steps.${i}.title`, s.title)}
            ${field('命令 / 代码', `j.usage.steps.${i}.code`, s.code, { type: 'textarea', cls: 'code-input', full: true, rows: 4 })}
          </div>`).join('')}</div>
        <button type="button" class="btn btn-outline btn-sm" id="add-step">＋ 添加步骤</button>
        ${field('注意事项', 'j.usage.tips', u.tips, { type: 'textarea', full: true, rows: 2 })}
      </div>
      ${card('03 配套文档（专题页）', `<div class="form-grid">
        ${field('目录结构说明', 'j.docs.structure', d.structure, { type: 'textarea', full: true, rows: 3 })}
        ${field('关键参数（每行「名称 | 说明 | 类型」）', 'j.docs.params', (d.params || []).map(r => `${r.name} | ${r.desc} | ${r.type}`).join('\n'), { type: 'textarea', cls: 'code-input', full: true, rows: 5 })}
        ${field('引用与成果', 'j.docs.reference', d.reference, { type: 'textarea', full: true, rows: 2 })}
      </div>`)}
      <div class="form-card"><h3>04 使用案例（专题页）</h3>
        <div id="cases-list">${(p.cases || []).map((c, i) => `
          <div class="sub-card" data-case="${i}">
            <div class="sub-card-head"><strong>CASE ${i + 1}</strong><button type="button" class="btn btn-danger btn-sm" data-del-case="${i}">删除</button></div>
            <div class="form-grid">
              ${field('案例标题', `j.cases.${i}.title`, c.title, { full: true })}
              ${field('案例说明', `j.cases.${i}.desc`, c.desc, { type: 'textarea', full: true, rows: 2 })}
              ${field('输入', `j.cases.${i}.input`, c.input)}
              ${field('输出', `j.cases.${i}.output`, c.output)}
            </div>
            <div style="margin-top:10px">${mediaPreview(c.media && c.media.src ? [c.media] : [], () => { p.cases[i].media = { type: 'image', src: '', caption: '' }; renderProjects(); })}</div>
            ${uploadBlock('upload-case-' + i, '上传案例图片/视频', false)}
          </div>`).join('')}</div>
        <button type="button" class="btn btn-outline btn-sm" id="add-case">＋ 添加案例</button>
      </div>
      <div class="form-card"><h3>05 媒体画廊（图片 / 视频）</h3>
        <div id="proj-media-preview">${mediaPreview(p.media, (i) => { p.media.splice(i, 1); renderProjects(); }, (i) => { p.heroMedia = clone(p.media[i]); toast('已设为封面', 'ok'); })}</div>
        ${uploadBlock('upload-gallery', '上传图片或视频（可多选）', true)}
      </div>`;

    /* 绑定项目页事件 */
    $$('[data-proj]').forEach(b => b.addEventListener('click', () => { collectProjects(); activeProject = b.dataset.proj; renderProjects(); }));
    $('#add-proj').addEventListener('click', () => {
      collectProjects();
      const id = 'proj' + (state.projects.length + 1);
      state.projects.push({
        id, page: `projects/${id}.html`, code: `PRJ_0${state.projects.length + 1}`, status: 'NEW',
        title: '新项目标题', shortTitle: '新项目', desc: '', highlights: [], stack: [], repo: '', repoLabel: '',
        heroMedia: { type: 'image', src: '', caption: '' },
        overview: { background: '', goal: '', approach: '', metrics: [] },
        usage: { requirements: [], steps: [], tips: '' },
        docs: { structure: '', params: [], reference: '' }, cases: [], media: []
      });
      activeProject = id; renderProjects();
      showLog('提示', `已新增项目 ${id}。\n\n专题页文件需同步创建：\nprojects/${id}.html\n\n可复制已有专题页 HTML，修改 body 的 data-project="${id}" 即可；或让助手生成。`);
    });
    $('#del-proj').addEventListener('click', () => {
      if (state.projects.length <= 1) return toast('至少保留一个项目', 'err');
      collectProjects();
      state.projects = state.projects.filter(x => x.id !== activeProject);
      activeProject = state.projects[0].id; renderProjects();
    });
    $('#add-step').addEventListener('click', () => {
      collectProjects(); const p2 = getProj(); p2.usage.steps.push({ title: '新步骤', code: '' }); renderProjects();
    });
    $$('[data-del-step]').forEach(b => b.addEventListener('click', () => {
      collectProjects(); getProj().usage.steps.splice(+b.dataset.delStep, 1); renderProjects();
    }));
    $('#add-case').addEventListener('click', () => {
      collectProjects(); getProj().cases.push({ title: '新案例', desc: '', input: '', output: '', media: { type: 'image', src: '', caption: '' } }); renderProjects();
    });
    $$('[data-del-case]').forEach(b => b.addEventListener('click', () => {
      collectProjects(); getProj().cases.splice(+b.dataset.delCase, 1); renderProjects();
    }));
    $$('#proj-media-preview [data-del]').forEach(b => b.addEventListener('click', () => {
      collectProjects(); getProj().media.splice(+b.dataset.del, 1); renderProjects();
    }));
    $$('#proj-media-preview [data-cover]').forEach(b => b.addEventListener('click', () => {
      collectProjects(); getProj().heroMedia = clone(getProj().media[+b.dataset.cover]); renderProjects(); toast('已设为封面', 'ok');
    }));

    $('#upload-cover').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      collectProjects(); const res = await uploadFile(f);
      if (res) { getProj().heroMedia = { type: res.type, src: res.url, caption: f.name }; renderProjects(); }
    });
    $('#upload-gallery').addEventListener('change', async e => {
      const files = Array.from(e.target.files || []); if (!files.length) return;
      collectProjects();
      for (const f of files) { const res = await uploadFile(f); if (res) getProj().media.push({ type: res.type, src: res.url, caption: f.name }); }
      renderProjects();
    });
    $$('[id^="upload-case-"]').forEach(inp => inp.addEventListener('change', async e => {
      const idx = +inp.id.replace('upload-case-', ''); const f = e.target.files[0]; if (!f) return;
      collectProjects(); const res = await uploadFile(f);
      if (res) { getProj().cases[idx].media = { type: res.type, src: res.url, caption: f.name }; renderProjects(); }
    }));
  }
  function getProj() { return state.projects.find(x => x.id === activeProject) || state.projects[0]; }
  function setDeep(obj, path, value) {
    const keys = path.split('.'); let cur = obj;
    for (let i = 0; i < keys.length - 1; i++) { cur[keys[i]] = cur[keys[i]] || {}; cur = cur[keys[i]]; }
    cur[keys[keys.length - 1]] = value;
  }
  function collectProjects() {
    const p = getProj(); if (!p) return;
    $$('#projects-form [name^="j."]').forEach(el => {
      const path = el.name.slice(2);
      if (path.endsWith('.highlights') || path.endsWith('.requirements') || path.endsWith('.metrics')) setDeep(p, path, splitLines(el.value));
      else if (path === 'stack') p.stack = splitComma(el.value);
      else if (path === 'docs.params') p.docs.params = splitLines(el.value).map(line => {
        const parts = line.split('|').map(x => x.trim());
        return { name: parts[0] || '', desc: parts[1] || '', type: parts[2] || '' };
      });
      else setDeep(p, path, el.value);
    });
  }

  /* ---------- 博客文章 ---------- */
  function renderPosts() {
    const pills = state.posts.map(x =>
      `<button type="button" class="item-pill${x.id === activePost ? ' active' : ''}" data-post="${esc(x.id)}">${esc(x.title.slice(0, 14))}${x.title.length > 14 ? '…' : ''}</button>`).join('');
    const post = state.posts.find(x => x.id === activePost) || state.posts[0];
    if (!post) { $('#posts-form').innerHTML = '<div class="form-card">暂无文章，请点击「新增文章」</div>'; return; }
    activePost = post.id;
    $('#posts-form').innerHTML = `
      <div class="item-bar"><div class="item-list">${pills}</div>
        <button type="button" class="btn btn-outline btn-sm" id="add-post">＋ 新增文章</button>
        <button type="button" class="btn btn-danger btn-sm" id="del-post">删除当前文章</button>
      </div>
      ${card('文章信息', `<div class="form-grid">
        ${field('文章 ID（驼峰）', 'b.id', post.id)}
        ${field('分类', 'b.category', post.category)}
        ${field('标题', 'b.title', post.title, { full: true })}
        ${field('日期', 'b.date', post.date)}
        ${field('阅读时长', 'b.read', post.read)}
        ${field('摘要', 'b.excerpt', post.excerpt, { type: 'textarea', full: true, rows: 2 })}
        ${field('正文（支持 HTML / pre / code / img / video）', 'b.html', post.html, { type: 'textarea', cls: 'code-input', full: true, rows: 16 })}
      </div>
      <div class="media-actions"><label class="btn btn-outline btn-sm upload-label" for="upload-post-media">＋ 上传图片/视频并插入正文</label>
      <input type="file" id="upload-post-media" accept="image/*,video/*" style="display:none"></div>`)}`;

    $$('[data-post]').forEach(b => b.addEventListener('click', () => { collectPosts(); activePost = b.dataset.post; renderPosts(); }));
    $('#add-post').addEventListener('click', () => {
      collectPosts();
      const id = 'post' + (state.posts.length + 1);
      state.posts.unshift({ id, category: '技术笔记', date: new Date().toISOString().slice(0, 10), read: '约 5 分钟', title: '新文章标题', excerpt: '', html: '<h3>小节标题</h3><p>正文内容…</p>' });
      activePost = id; renderPosts();
    });
    $('#del-post').addEventListener('click', () => {
      if (state.posts.length <= 1) return toast('至少保留一篇文章', 'err');
      collectPosts(); state.posts = state.posts.filter(x => x.id !== activePost);
      activePost = state.posts[0].id; renderPosts();
    });
    $('#upload-post-media').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      collectPosts(); const res = await uploadFile(f); if (!res) return;
      const tag = res.type === 'video' ? `<video src="${res.url}" controls></video>` : `<img src="${res.url}" alt="${esc(f.name)}">`;
      const ta = $('[name="b.html"]'); const pos = ta.selectionStart;
      ta.value = ta.value.slice(0, pos) + '\n' + tag + '\n' + ta.value.slice(ta.selectionEnd);
      ta.focus(); toast('已插入正文', 'ok');
    });
  }
  function collectPosts() {
    const post = state.posts.find(x => x.id === activePost); if (!post) return;
    ['id', 'category', 'title', 'date', 'read', 'excerpt', 'html'].forEach(k => { post[k] = val('b.' + k); });
  }

  /* ---------- 其他数据 ---------- */
  function renderMisc() {
    const obj = { stats: state.stats, directions: state.directions, skills: state.skills, publications: state.publications, timeline: state.timeline };
    $('#misc-form').innerHTML = card('JSON 数据结构（stats / directions / skills / publications / timeline）',
      field('JSON', 'm.json', JSON.stringify(obj, null, 2), { type: 'textarea', cls: 'code-input', full: true, rows: 24 }) +
      `<div class="media-actions"><button type="button" class="btn btn-outline btn-sm" id="format-json">格式化 JSON</button></div>`);
    $('#format-json').addEventListener('click', () => {
      try { $('[name="m.json"]').value = JSON.stringify(JSON.parse($('[name="m.json"]').value), null, 2); toast('已格式化', 'ok'); }
      catch (e) { toast('JSON 语法错误：' + e.message, 'err'); }
    });
  }
  function collectMisc() {
    try {
      const obj = JSON.parse($('[name="m.json"]').value);
      ['stats', 'directions', 'skills', 'publications', 'timeline'].forEach(k => { if (Array.isArray(obj[k])) state[k] = obj[k]; });
    } catch (e) { toast('其他数据 JSON 有误，未更新：' + e.message, 'err'); }
  }

  /* ---------- 页签与保存/推送 ---------- */
  function collectCurrent() {
    if (activePanel === 'profile') collectProfile();
    else if (activePanel === 'projects') collectProjects();
    else if (activePanel === 'posts') collectPosts();
    else if (activePanel === 'misc') collectMisc();
  }
  function switchPanel(name) {
    collectCurrent(); activePanel = name;
    $$('.admin-tab').forEach(b => b.classList.toggle('active', b.dataset.panel === name));
    $$('.admin-panel').forEach(s => s.classList.toggle('active', s.id === 'panel-' + name));
    if (name === 'profile') renderProfile();
    if (name === 'projects') renderProjects();
    if (name === 'posts') renderPosts();
    if (name === 'misc') renderMisc();
  }
  $$('.admin-tab').forEach(b => b.addEventListener('click', () => switchPanel(b.dataset.panel)));

  async function saveLocal() {
    collectCurrent();
    if (!online) { toast('本地服务未启动，无法保存；请运行 startDev.bat', 'err'); return false; }
    try {
      const res = await api('../api/save', { data: state });
      window.SITE_DATA = clone(state);
      toast('已保存：' + res.file, 'ok');
      return true;
    } catch (e) { toast('保存失败：' + e.message, 'err'); return false; }
  }
  $('#save-btn').addEventListener('click', saveLocal);

  $('#push-btn').addEventListener('click', async () => {
    if (!await saveLocal()) return;
    const msg = 'update: site content (' + new Date().toLocaleString('zh-CN', { hour12: false }) + ')';
    try {
      const res = await api('../api/push', { message: msg });
      showLog('一键推送结果 · ' + (res.ok ? 'SUCCESS' : 'FAILED'), res.log || JSON.stringify(res, null, 2));
      if (res.ok) toast('推送完成', 'ok'); else toast('推送失败，详见日志', 'err');
    } catch (e) { showLog('一键推送失败', e.message); toast('推送请求失败：' + e.message, 'err'); }
  });

  async function checkStatus() {
    try {
      const s = await api('../api/status');
      online = true;
      $('#srv-dot').className = 'srv-dot online';
      $('#srv-text').textContent = `本地服务在线 · ${s.branch} · ${s.remote ? 'origin 已关联' : '未关联 remote'}`;
    } catch {
      online = false;
      $('#srv-dot').className = 'srv-dot offline';
      $('#srv-text').textContent = '本地服务未启动（运行 startDev.bat）';
    }
  }

  renderProfile(); checkStatus();
})();
