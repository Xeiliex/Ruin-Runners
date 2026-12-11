@echo off
cd /d "%~dp0"
set "PATH=%PATH%;C:\Tools\node-lts\node-v26.14.0-win-x64"
if not exist "node_modules\.bin\vite.cmd" (
  echo Installing dependencies...
  call npm install
)
echo Starting Tactics Bell / Aethelgard Chronicle on http://localhost:3000 ...
call npm run dev
pause
