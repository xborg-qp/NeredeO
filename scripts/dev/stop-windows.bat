REM Sade: Windows'ta baslatilan uygulamayi PID dosyasiyla durdurur; PID yoksa eski pencere basligi yontemini dener.
REM Teknik: Koken scripts/dev dizininden uygulama kokune doner; .run/neredeo.pid dosyasini okur, taskkill /PID /T /F uygular, basarisizsa "neredeO" baslikli pencereye duser ve PID dosyasini temizler.
@echo off
setlocal
cd /d "%~dp0..\.."

set "PID_FILE=%CD%\scripts\dev\.run\neredeo.pid"

if not exist "%PID_FILE%" goto fallback
set /p APP_PID=<"%PID_FILE%"
if "%APP_PID%"=="" goto fallback

echo Uygulama durduruluyor (PID: %APP_PID%)...
taskkill /PID %APP_PID% /T /F >nul 2>&1
if not errorlevel 1 (
  echo Uygulama durduruldu.
  del "%PID_FILE%" >nul 2>&1
  endlocal
  exit /b 0
)
echo PID ile durdurulamadi; pencere basligi deneniyor...

:fallback
taskkill /FI "WINDOWTITLE eq neredeO*" /T /F >nul 2>&1
if not errorlevel 1 (
  echo Uygulama durduruldu.
) else (
  echo "neredeO" baslikli pencere bulunamadi. Aciksa manuel kapatabilirsiniz.
)
if exist "%PID_FILE%" del "%PID_FILE%" >nul 2>&1
endlocal
