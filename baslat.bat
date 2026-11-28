@echo off
title Menzil
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. https://nodejs.org adresinden kurup tekrar deneyin.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Ilk kurulum yapiliyor, birkac dakika surebilir...
  call npm install
  if errorlevel 1 goto hata
)

echo Uygulama hazirlaniyor...
call npm run build
if errorlevel 1 goto hata

echo.
echo Menzil tarayicida aciliyor: http://localhost:4180
echo Kapatmak icin bu pencereyi kapatin.
call npm run preview -- --open --strictPort
if errorlevel 1 goto hata
exit /b 0

:hata
echo.
echo Bir hata olustu. Menzil zaten acik olabilir: http://localhost:4180
pause
exit /b 1
