# 刘睿启 · 个人技术网站

深色极客风静态站点：个人主页 + 电子简历 + 项目作品集 + 项目专题站 + 技术博客 + 本地编辑工具。全部文件采用驼峰短命名，当前目录未初始化 git，可按需从零开始。

## 一键启动本地编辑工具

双击 `startDev.bat`，会自动启动本地服务并打开 `http://127.0.0.1:4173/admin.html`。也可以手动运行 `node devServer.cjs`。

编辑工具可以：
- 编辑个人信息（同步 Hero、关于、电子简历、联系区）
- 编辑项目经历（含每个项目专题站的「基本介绍 / 使用方式 / 配套文档 / 使用案例 / 媒体画廊」）
- 编辑博客文章（支持 HTML 正文，上传媒体后自动插入）
- 编辑其他数据（指标、研究方向、技能、论文、经历时间线）
- 上传图片 / 视频，自动以驼峰短名保存到 `assets/media/`
- 点击「保存到本地」写回 `assets/siteData.js`；点击「一键推送 GitHub ↑」执行 `git add -A → git commit → git push origin HEAD`

> 服务只监听 `127.0.0.1:4173`，不会对外暴露。推送仅在你点击按钮时发生。

## 文件结构（驼峰短命名）

```
index.html                 主页入口（GitHub Pages 默认页）
admin.html                 本地编辑工具入口
devServer.cjs              本地服务：静态托管 / 保存 / 媒体上传 / git 推送
startDev.bat               Windows 一键启动脚本
guide.md                   本说明
.nojekyll                  关闭 GitHub Pages 的 Jekyll 处理
assets/
  siteData.js              全站单一数据源（编辑工具写回此文件）
  siteStyle.css            主站 / 专题站 / 编辑工具共用深色主题与打印样式
  siteApp.js               主站渲染与点云动画
  projStyle.css            项目专题站样式
  projApp.js               项目专题站统一渲染
  editStyle.css            编辑工具样式
  editApp.js               编辑工具交互
  decorStyle.css           装饰层样式（氛围纹理 + 像素风动画）
  decorApp.js              像素风点云 / 扩散去噪 / 应力场 Canvas 动画
  media/                   图片与视频资源（驼峰命名，含两个仓库 README 的 14 张效果图）
projects/
  steelSeg.html            钢结构点云分割专题站
  stressDiff.html          扩散模型应力场预测专题站
  trafficLight.html        应急车辆优先通行专题站
  prepPipe.html            预处理流水线专题站
```

## 新增项目专题站

1. 在编辑工具「项目经历」中新增项目，记录其驼峰 ID（如 `newWork`）。
2. 复制任一 `projects/*.html`，将 `<body data-project="...">` 改为新 ID，并新建 `projects/<id>.html`。
3. `projApp.js` 会自动从 `siteData.js` 读取对应项目并渲染全部板块，无需改动页面代码。

## 部署到 GitHub Pages 与自动代理

本地 `main` 分支已关联 `origin = https://github.com/liuruiqixiaomei/liuruiqixiaomei.github.io.git`，线上地址为 https://liuruiqixiaomei.github.io/ 。日常在 `admin.html` 点「一键推送 GitHub ↑」即可，它执行：刷新 `?v=` 版本号 → `git add -A` → `git commit` → `git push origin HEAD`。

**自动选择代理端口（不写死 7890）**：推送前会自动探测并选用当前真正能连通 GitHub git 端点的本地代理端口，候选来源依次为 git 配置、环境变量 `HTTPS_PROXY`、FlClash 配置 `mixed-port` 及常见端口（7890 / 7891 / 7897 / 10809 / 10808 / 1080 / 11025 / 2080 / 9090）；用 `git -c` 临时覆盖，不修改全局配置。可访问 `http://127.0.0.1:4173/api/proxy` 查看当前探测结果。若所有代理端口都不通，会尝试直连，并在失败时给出中文提示；本地 commit 已保留，不会丢失。

> 注意：自动端口只解决「端口变化 / 配置没同步」。若 FlClash 等代理软件完全未启动、且网络也无法直连 GitHub，推送仍会失败，需先开启代理软件的系统代理。

GitHub Pages 对 `<username>.github.io` 仓库默认自动启用；若未生效，到 Settings → Pages → Source 选择 `main` / `/ (root)`。

## 仓库 README 图片与装饰层

- `steelSeg`、`stressDiff` 两个专题站的文字、指标与命令已按 `steel-pointnet-seg` 与 `stress-diff` 的 README 校准；14 张 `vis_result/` 效果图已下载至 `assets/media/`，以驼峰短名保存，分布在封面、使用案例与媒体画廊中。`prepPipe` 另引用了 `stressSample.png`（双边滤波去噪样本）。
- 装饰层包含真实点云 / 扩散 / 应力场图的低透明度氛围纹理（`.decor-photo`），以及 8-bit 像素风 Canvas 动画（点云、扩散去噪、应力场热力），仅出现在 Hero 边角、板块分隔带与页脚，**正式介绍区（01 基本介绍 / 02 使用方式 / 03 配套文档 / 04 使用案例 / 正文与画廊）不含任何像素风内容**；打印时装饰层自动隐藏，并兼容 `prefers-reduced-motion`。

## 说明

- 所有数据与外链均来自本人简历与公开仓库（`steel-pointnet-seg`、`stress-diff`），未推送到 GitHub。
- 电子简历支持「打印 / 导出 PDF」，打印样式自动切换为白底 A4 版式。
- `decorStyle.css` / `decorApp.js` 由主站与四个专题页共用；新增专题页时在 `<head>` 与 `</body>` 前同样引入即可获得一致的装饰效果。
