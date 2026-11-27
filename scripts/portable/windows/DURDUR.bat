REM Sade: Windows portable NeredeO sunucusunu kayitli PID ile nazikce durdurur.
REM Teknik: Koku app/ varligina gore cozer, PID dosyasini tasklist ile dogrular, taskkill /PID gonderir, 10 kez timeout /t 1 bekler, gerekirse taskkill /F /PID uygular ve PID dosyasini siler.
@echo off
setlocal EnableExtensions EnableDelayedExpansion

set "ROOT=%~dp0"
if not exist "%ROOT%app" set "ROOT=%~dp0.."
cd /d "%ROOT%"
if errorlevel 1 goto :hata_kok

set "PID_FILE=data\run\neredeo.pid"

if not exist "%PID_FILE%" (
  echo [UYARI] PID dosyasi bulunamadi: %PID_FILE%. Calisan NeredeO sunucusu yok olabilir.
  exit /b 0
)

set "PID="
for /f "usebackq delims=" %%P in ("%PID_FILE%") do set "PID=%%P"
if not defined PID (
  echo [UYARI] PID dosyasi bos. Dosya temizleniyor.
  del "%PID_FILE%" >nul 2>&1
  exit /b 0
)

tasklist /FI "PID eq %PID%" /FO CSV /NH 2>nul | findstr /C:"\"%PID%\"" >nul
if errorlevel 1 (
  echo [UYARI] PID %PID% icin calisan surec yok. Eski PID dosyasi temizleniyor.
  del "%PID_FILE%" >nul 2>&1
  exit /b 0
)

echo [BILGI] NeredeO durduruluyor (PID: %PID%)...
taskkill /PID %PID% >nul 2>&1

for /L %%I in (1,1,10) do (
  tasklist /FI "PID eq %PID%" /FO CSV /NH 2>nul | findstr /C:"\"%PID%\"" >nul
  if errorlevel 1 (
    del "%PID_FILE%" >nul 2>&1
    echo [BILGI] NeredeO durduruldu.
    exit /b 0
  )
  timeout /t 1 /nobreak >nul
)

echo [UYARI] Surec zamaninda kapanmadi; son care olarak zorla durduruluyor (PID: %PID%).
taskkill /F /PID %PID% >nul 2>&1
del "%PID_FILE%" >nul 2>&1
echo [BILGI] NeredeO durduruldu.
exit /b 0

:hata_kok
echo [HATA] Paket kok dizinine gecilemedi: %ROOT% 1>&2
exit /b 1
