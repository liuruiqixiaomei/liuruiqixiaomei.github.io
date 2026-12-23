@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 未检测到 Node.js，请先安装：https://nodejs.org
  pause
  exit /b 1
)
echo 正在启动本地编辑服务（127.0.0.1:4173）...
start "devServer" cmd /c "node devServer.cjs"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:4173/admin.html"
echo 已在浏览器打开本地编辑工具；关闭 devServer 窗口即可停止服务。
