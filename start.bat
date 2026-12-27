@echo off
cd /d "%~dp0"
title Menim Klassik Kitabxanam
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js tapilmadi.
  echo https://nodejs.org saytindan LTS versiyasini qurasdirin, sonra bu faylı yeniden acin.
  pause
  exit /b 1
)
node -e "process.exit(+process.versions.node.split('.')[0]>=22?0:1)"
if errorlevel 1 (
  echo Node.js versiyasi kohnedir. 22 ve ya daha yeni versiya lazimdir: https://nodejs.org
  pause
  exit /b 1
)
if not exist node_modules (
  echo Ilk defe: paketler qurulur. Internet lazimdir...
  call npm ci --omit=dev
  if errorlevel 1 (
    echo Paketlerin qurulmasi alinmadi.
    pause
    exit /b 1
  )
)
if "%PORT%"=="" set PORT=3000
start "" cmd /c "timeout /t 3 >nul & start http://localhost:%PORT%"
node server.js
pause
