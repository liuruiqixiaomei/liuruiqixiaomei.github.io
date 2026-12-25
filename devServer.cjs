/* 本地开发与编辑服务：静态托管 + 数据保存 + 媒体上传 + git 一键推送（零依赖） */
'use strict';
const http = require('http');
const net = require('net');
const fs = require('fs');
const path = require('path');
const { execSync, execFileSync } = require('child_process');

const ROOT = __dirname;
const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 4173);
const DATA_FILE = path.join(ROOT, 'assets', 'siteData.js');
const MEDIA_DIR = path.join(ROOT, 'assets', 'media');
const MAX_BODY = 200 * 1024 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.cjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime'
};

function send(res, code, body, type = 'application/json; charset=utf-8', extra = {}) {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-cache', ...extra });
  res.end(body);
}
function json(res, code, obj) { send(res, code, JSON.stringify(obj)); }
/* 每次推送刷新所有页面静态资源版本号，绕过 GitHub Pages CDN 的 max-age=600 缓存 */
function bumpAssetVersion() {
  const stamp = String(Date.now());
  const projDir = path.join(ROOT, 'projects');
  const files = ['index.html', 'admin.html'];
  if (fs.existsSync(projDir)) {
    for (const f of fs.readdirSync(projDir)) if (f.endsWith('.html')) files.push('projects/' + f);
  }
  for (const rel of files) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) continue;
    const s = fs.readFileSync(full, 'utf8');
    const next = s.replace(/(\?v=)\d+/g, '$1' + stamp);
    if (next !== s) fs.writeFileSync(full, next, 'utf8');
  }
  return stamp;
}
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error('请求体过大（上限 200MB）')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new Error('请求体不是有效 JSON')); }
    });
    req.on('error', reject);
  });
}
function git(args) {
  try { return execSync('git ' + args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }
  catch (e) { return ''; }
}

/* 探测 127.0.0.1:port 能否真正访问 GitHub git 端点（CONNECT 成功但转发失败的情况会被过滤） */
function probeProxyPort(port, timeoutMs = 4000) {
  return new Promise(resolve => {
    try {
      const code = execFileSync('curl', [
        '-s', '-o', 'NUL', '-w', '%{http_code}', '--ssl-no-revoke',
        '-m', String(Math.ceil(timeoutMs / 1000)), '-x', 'http://127.0.0.1:' + port,
        'https://github.com/liuruiqixiaomei/liuruiqixiaomei.github.io.git/info/refs?service=git-upload-pack'
      ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: timeoutMs });
      resolve(/^(200|401)$/.test(String(code).trim()));
    } catch { resolve(false); }
  });
}

/* 候选端口：git 配置 / 环境变量 / FlClash 配置 / 常见代理端口 */
function candidateProxyPorts() {
  const ports = [];
  const add = p => { const n = Number(p); if (Number.isInteger(n) && n > 0 && n < 65536 && !ports.includes(n)) ports.push(n); };
  const portFromUrl = u => { const m = String(u || '').match(/:(\d+)\/?$/); return m && m[1]; };
  add(portFromUrl(git('config --get http.https://github.com.proxy')));
  add(portFromUrl(git('config --get http.proxy')));
  for (const k of ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy']) add(portFromUrl(process.env[k]));
  const clashCfg = path.join(process.env.USERPROFILE || 'C:/Users/lenovo', 'AppData/Roaming/com.follow/clash/config.yaml');
  if (fs.existsSync(clashCfg)) {
    const m = fs.readFileSync(clashCfg, 'utf8').match(/^mixed-port:\s*(\d+)/m);
    add(m && m[1]);
  }
  for (const n of [7890, 7891, 7897, 10809, 10808, 1080, 11025, 2080, 9090]) add(n);
  return ports;
}

/* 先快速筛掉未监听端口，避免对 9 个死端口逐个跑 curl 拖慢推送 */
function portAlive(port, timeoutMs = 250) {
  return new Promise(resolve => {
    let settled = false;
    const done = ok => { if (settled) return; settled = true; sock.destroy(); resolve(ok); };
    const sock = net.connect({ host: '127.0.0.1', port }, () => done(true));
    sock.setTimeout(timeoutMs, () => done(false));
    sock.on('error', () => done(false));
  });
}

async function pickPushProxy() {
  const tried = candidateProxyPorts();
  const alive = await Promise.all(tried.map(async p => [p, await portAlive(p)]));
  const livePorts = alive.filter(r => r[1]).map(r => r[0]);
  const checks = await Promise.all(livePorts.map(async p => [p, await probeProxyPort(p, 3000)]));
  const hit = checks.find(r => r[1]);
  return { port: hit ? hit[0] : null, tried, livePorts };
}

/* 将原始文件名转为驼峰短名 */
function camelName(original, ext) {
  const base = path.parse(String(original || '')).name;
  const words = base.replace(/[^a-zA-Z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  let camel = words.map((w, i) => i === 0
    ? w.toLowerCase()
    : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join('');
  if (!camel) camel = 'media';
  if (camel.length > 18) camel = camel.slice(0, 18);
  let name = camel + Math.random().toString(36).slice(2, 6) + ext;
  let n = 1;
  while (fs.existsSync(path.join(MEDIA_DIR, name))) name = camel + Math.random().toString(36).slice(2, 6) + (n++) + ext;
  return name;
}

/* 静态文件流式输出（支持视频 Range 请求） */
function streamFile(req, res, pathname) {
  let rel = decodeURIComponent(pathname).replace(/^\/+/, '');
  if (!rel || rel.endsWith('/')) rel += 'index.html';
  const full = path.resolve(ROOT, rel);
  if (!full.startsWith(ROOT + path.sep) && full !== ROOT) return json(res, 403, { error: '禁止访问' });
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return json(res, 404, { error: '文件不存在: ' + rel });
  const ext = path.extname(full).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const stat = fs.statSync(full);
  const range = req.headers.range;
  if (range && /^bytes=\d*-\d*$/.test(range)) {
    const m = range.match(/bytes=(\d*)-(\d*)/);
    const start = m[1] ? parseInt(m[1], 10) : 0;
    const end = m[2] ? Math.min(parseInt(m[2], 10), stat.size - 1) : stat.size - 1;
    if (start >= stat.size || start > end) { res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }); return res.end(); }
    res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': end - start + 1, 'Cache-Control': 'no-cache' });
    return fs.createReadStream(full, { start, end }).pipe(res);
  }
  res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': stat.size, 'Cache-Control': 'no-cache' });
  fs.createReadStream(full).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  const p = url.pathname;
  try {
    if (p === '/api/status' && req.method === 'GET') {
      const branch = git('rev-parse --abbrev-ref HEAD') || 'main';
      const remote = git('remote get-url origin');
      const changed = git('status --porcelain').split('\n').filter(Boolean).length;
      const mediaCount = fs.existsSync(MEDIA_DIR) ? fs.readdirSync(MEDIA_DIR).filter(f => !f.startsWith('.')).length : 0;
      return json(res, 200, { ok: true, branch, remote, pendingFiles: changed, mediaCount, root: ROOT });
    }
    if (p === '/api/save' && req.method === 'POST') {
      const body = await readJsonBody(req);
      if (!body || typeof body.data !== 'object' || !body.data || !body.data.profile) return json(res, 400, { error: '缺少有效站点数据' });
      const content = '/* 全站单一数据源：由本地编辑工具 admin.html 维护，保存后自动写回本文件 */\nwindow.SITE_DATA = ' + JSON.stringify(body.data, null, 2) + ';\n';
      fs.writeFileSync(DATA_FILE, content, 'utf8');
      return json(res, 200, { ok: true, file: 'assets/siteData.js', bytes: Buffer.byteLength(content) });
    }
    if (p === '/api/upload' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const mime = String(body.mime || '');
      const isVideo = mime.startsWith('video/');
      const isImage = mime.startsWith('image/');
      if (!isVideo && !isImage) return json(res, 400, { error: '仅支持图片或视频' });
      const extMap = {
        'image/png': '.png', 'image/jpeg': '.jpg', 'image/gif': '.gif', 'image/webp': '.webp', 'image/svg+xml': '.svg',
        'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov'
      };
      const ext = extMap[mime] || (path.extname(body.name || '').toLowerCase() || (isVideo ? '.mp4' : '.png'));
      const buf = Buffer.from(body.data || '', 'base64');
      const limit = isVideo ? 120 * 1024 * 1024 : 20 * 1024 * 1024;
      if (!buf.length || buf.length > limit) return json(res, 400, { error: '文件为空或超过大小限制' });
      if (!fs.existsSync(MEDIA_DIR)) fs.mkdirSync(MEDIA_DIR, { recursive: true });
      const name = camelName(body.name, ext);
      fs.writeFileSync(path.join(MEDIA_DIR, name), buf);
      return json(res, 200, { ok: true, url: 'assets/media/' + name, type: isVideo ? 'video' : 'image', bytes: buf.length });
    }
    if (p === '/api/proxy' && req.method === 'GET') {
      const proxy = await pickPushProxy();
      return json(res, 200, { ok: true, port: proxy.port, tried: proxy.tried });
    }
    if (p === '/api/push' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const msg = String(body.message || 'update: site content').replace(/["`$\r\n]/g, ' ').slice(0, 120);
      if (!git('rev-parse --is-inside-work-tree')) return json(res, 400, { ok: false, log: '当前目录不是 git 仓库' });
      if (!git('remote get-url origin')) return json(res, 400, { ok: false, log: '未配置 origin 远程链接' });
      const stamp = bumpAssetVersion();
      const proxy = await pickPushProxy();
      const pushCmd = proxy.port
        ? `git -c "http.https://github.com.proxy=http://127.0.0.1:${proxy.port}" -c "http.proxy=http://127.0.0.1:${proxy.port}" push origin HEAD`
        : 'git -c "http.https://github.com.proxy=" -c "http.proxy=" push origin HEAD';
      const pushEnv = proxy.port ? process.env : Object.assign({}, process.env,
        { HTTPS_PROXY: '', HTTP_PROXY: '', https_proxy: '', http_proxy: '' });
      // 只暂存站点自身文件；用 git add -u 处理已跟踪文件的修改/删除，
      // 不扫描工作区里的用户草稿，也不对草稿做任何读写或忽略操作。
      const sitePaths = ['index.html', 'admin.html', '.nojekyll', 'assets', 'projects',
        'devServer.cjs', 'startDev.bat', 'guide.md'].filter(x => fs.existsSync(path.join(ROOT, x)));
      const addCmd = 'git add -u && git add ' + sitePaths.join(' ');
      const steps = [
        [addCmd, addCmd, process.env],
        ['git commit -m "' + msg + '"', 'git commit -m "' + msg + '"', process.env],
        [pushCmd, pushCmd, pushEnv]
      ];
      let log = '静态资源版本号已刷新为 ?v=' + stamp + '（绕过 Pages CDN 缓存）\n';
      log += proxy.port
        ? '自动选用可用代理：127.0.0.1:' + proxy.port + '\n\n'
        : '未检测到可用代理（已试端口：' + proxy.tried.join(', ') + '），将尝试直连\n\n';
      for (const [label, cmd, env] of steps) {
        log += '$ ' + label + '\n';
        try {
          const out = execSync(cmd, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env });
          log += (out || '(无输出)').trim() + '\n\n';
        } catch (e) {
          const err = ((e.stderr || '') + (e.stdout || '')).trim();
          // commit 无改动不是错误
          if (label.startsWith('git commit') && /nothing to commit/i.test(err)) { log += '(无改动需要提交)\n\n'; continue; }
          log += err + '\n';
          if (!proxy.port) log += '\n提示：没有可用代理端口且直连 GitHub 失败，请启动 FlClash 的系统代理后重试；本地提交已保留，不会丢失。\n';
          return json(res, 200, { ok: false, log, proxyPort: proxy.port, tried: proxy.tried });
        }
      }
      return json(res, 200, { ok: true, log, proxyPort: proxy.port });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: '不支持的方法' });
    return streamFile(req, res, p);
  } catch (e) {
    return json(res, 500, { error: e.message || '服务器错误' });
  }
});

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('  刘睿启 · 本地编辑工具已启动');
  console.log('  主站：http://' + HOST + ':' + PORT + '/index.html');
  console.log('  编辑：http://' + HOST + ':' + PORT + '/admin.html');
  console.log('  项目专题：http://' + HOST + ':' + PORT + '/projects/steelSeg.html');
  console.log('  按 Ctrl+C 停止');
  console.log('');
});
