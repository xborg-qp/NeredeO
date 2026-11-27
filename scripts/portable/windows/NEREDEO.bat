REM Sade: Masaustu kisayolunun tek giris noktasi; NeredeO calisiyorsa kapatir, calismiyorsa acar.
REM Teknik: Koku app/ varligina gore cozer, data\run\neredeo.pid dosyasini ve tasklist ile canli sureci kontrol eder; varsa DURDUR.bat, yoksa BASLAT.bat cagirir. Bilgisayari kapatmaz.
@echo off
setlocal EnableExtensions EnableDelayedExpansion

set "ROOT=%~dp0"
if not exist "%ROOT%app" set "ROOT=%~dp0.."
cd /d "%ROOT%"
if errorlevel 1 goto :hata_kok

set "PID_FILE=data\run\neredeo.pid"

set "PID="
if exist "%PID_FILE%" for /f "usebackq delims=" %%P in ("%PID_FILE%") do set "PID=%%P"

if defined PID (
  tasklist /FI "PID eq !PID!" /FO CSV /NH 2>nul | findstr /C:"\"!PID!\"" >nul
  if not errorlevel 1 (
    echo [BILGI] NeredeO calisiyor ^(PID: !PID!^); kapatiliyor.
    call "%CD%\DURDUR.bat"
    exit /b !ERRORLEVEL!
  )
)

echo [BILGI] NeredeO calismiyor; baslatiliyor.
call "%CD%\BASLAT.bat"
exit /b %ERRORLEVEL%

:hata_kok
echo [HATA] Paket kok dizinine gecilemedi: %ROOT% 1>&2
exit /b 1
