REM Sade: Uygulamayi Windows'ta gelistirme modunda baslatir; kod degisince sayfa yenilenir.
REM Teknik: Koken scripts/dev dizininden uygulama kokune doner; RUN_DIR altinda PID/log tutar; npm ci -> migrate deploy -> npm run dev siralasini izler, derleme yapmaz.
@echo off
setlocal
cd /d "%~dp0..\.."

set "RUN_DIR=%CD%\scripts\dev\.run"
set "PID_FILE=%CD%\scripts\dev\.run\neredeo.pid"
set "LOG_FILE=%CD%\scripts\dev\.run\neredeo.log"
set "ERR_FILE=%CD%\scripts\dev\.run\neredeo.err.log"
if not exist "%RUN_DIR%" mkdir "%RUN_DIR%"

if not exist "node_modules" (
  echo Bagimliliklar kuruluyor...
  if exist "package-lock.json" (
    call npm ci
  ) else (
    call npm install
  )
  if errorlevel 1 (
    echo Bagimlilik kurulumu basarisiz.
    exit /b 1
  )
)

echo Migration uygulaniyor...
call npx prisma migrate deploy
if errorlevel 1 (
  echo Migration basarisiz. Log: %ERR_FILE%
  exit /b 1
)

echo neredeO gelistirme modunda baslatiliyor...
powershell -NoProfile -Command "$p = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c \"title neredeO && npm run dev\"' -RedirectStandardOutput '%LOG_FILE%' -RedirectStandardError '%ERR_FILE%' -PassThru; $p.Id | Out-File -FilePath '%PID_FILE%' -Encoding ascii"

REM Sunucunun hazir olmasini bekle
powershell -NoProfile -Command "for($i=0;$i -lt 30;$i++){try{Invoke-WebRequest -UseBasicParsing http://localhost:3000 -TimeoutSec 1 | Out-Null; exit 0}catch{Start-Sleep -Seconds 1}}; exit 1" >nul 2>&1

start "" "http://localhost:3000"
echo Uygulama baslatildi: http://localhost:3000
echo Log: %LOG_FILE%
echo Kapatmak icin stop-windows.bat dosyasini calistirin.
endlocal
