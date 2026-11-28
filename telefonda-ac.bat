@echo off
title Menzil (telefon)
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
echo ------------------------------------------------------------
echo  TELEFONDAN ACMAK ICIN
echo  1. Telefon bu bilgisayarla ayni Wi-Fi aginda olsun.
echo  2. Asagida "Network:" ile baslayan adresi telefonun
echo     tarayicisina yazin (ornek: http://192.168.1.20:4181).
echo  3. Windows izin sorarsa yalnizca "Ozel aglar" icin izin verin.
echo.
echo  Bu pencere acikken ayni agdaki herkes uygulamayi acabilir.
echo  Ortak aglarda (okul, kafe) kullanmayin. Kapatmak icin
echo  pencereyi kapatin.
echo ------------------------------------------------------------
call npm run preview -- --host --port 4181 --strictPort
if errorlevel 1 goto hata
exit /b 0

:hata
echo.
echo Bir hata olustu. Bu pencere zaten acik olabilir.
pause
exit /b 1
