@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js not found. Please install: https://nodejs.org
  echo.
  pause
  exit /b 1
)
node -e "fetch('http://127.0.0.1:4173/api/status').then(r=>r.json()).then(d=>process.exit(d.ok?0:1)).catch(()=>process.exit(1))" >nul 2>nul
if not errorlevel 1 (
  echo Local dev server is already running. Opening editor...
  start "" "http://127.0.0.1:4173/admin.html"
  echo.
  echo You may close this window; the server keeps running.
  echo.
  pause
  exit /b 0
)
echo Starting local dev server on 127.0.0.1:4173 ...
start "devServer" cmd /k "node devServer.cjs"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:4173/admin.html"
echo.
echo Server started. Keep the "devServer" window open.
echo Close the "devServer" window to stop the server.
echo.
pause
