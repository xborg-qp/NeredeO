REM Sade: Windows portable paketini tek komutla baslatir; kendi Node'unu, verisini ve sifresini paket icinde tutar.
REM Teknik: Koku app/ varligina gore cozer, sablon DB'den app.db olusturur, Get-Random ile 16 karakterlik sifre yazip icacls ile kisitlar, migrate deploy calistirir ve app\idle-server.js'i gizli Node sureci olarak PID ile baslatir.
@echo off
setlocal EnableExtensions EnableDelayedExpansion

set "ROOT=%~dp0"
if not exist "%ROOT%app" set "ROOT=%~dp0.."
cd /d "%ROOT%"
if errorlevel 1 goto :hata_kok

set "NODE_BIN=runtime\node\node.exe"
set "IDLE_JS=app\idle-server.js"
set "SERVER_JS=app\server.js"
set "SCHEMA=prisma\schema.prisma"
set "MIGRATIONS=prisma\migrations"
set "TEMPLATE_DB=data\db\template.db"
set "APP_DB=data\db\app.db"
set "PASSWORD_FILE=data\admin-password.txt"
set "PID_FILE=data\run\neredeo.pid"
set "LOG_FILE=data\logs\neredeo.log"
set "UPLOADS_DIR=data\uploads"

if not defined PORT set "PORT=3000"
if not defined HOSTNAME set "HOSTNAME=0.0.0.0"
if defined BIND_HOST set "HOSTNAME=%BIND_HOST%"
if not defined NEREDEO_SECURE_COOKIES set "NEREDEO_SECURE_COOKIES=0"
if not defined NODE_ENV set "NODE_ENV=production"
set "HOST=%HOSTNAME%"

for %%D in ("data\db" "%UPLOADS_DIR%" "data\logs" "data\run") do if not exist "%%~D" mkdir "%%~D"

if not exist "%NODE_BIN%" goto :hata_node
if not exist "%IDLE_JS%" goto :hata_idle
if not exist "%SERVER_JS%" goto :hata_server
if not exist "%SCHEMA%" goto :hata_schema
if not exist "%TEMPLATE_DB%" goto :hata_template

if exist "%PID_FILE%" (
  set "OLD_PID="
  for /f "usebackq delims=" %%P in ("%PID_FILE%") do set "OLD_PID=%%P"
  if defined OLD_PID (
    tasklist /FI "PID eq !OLD_PID!" /FO CSV /NH 2>nul | findstr /C:"\"!OLD_PID!\"" >nul
    if not errorlevel 1 (
      echo [BILGI] Uygulama zaten calisiyor ^(PID: !OLD_PID!^). Kapatmak icin DURDUR.bat.
      echo [BILGI] Adres: http://localhost:%PORT%
      exit /b 0
    )
  )
  del "%PID_FILE%" >nul 2>&1
)

if not exist "%APP_DB%" (
  copy /Y "%TEMPLATE_DB%" "%APP_DB%" >nul
  if errorlevel 1 goto :hata_copy
  echo [BILGI] Veritabani sablondan olusturuldu: %APP_DB%
)

if not exist "%PASSWORD_FILE%" (
  for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "$c='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; $p=''; for($i=0; $i -lt 16; $i++){ $p += $c[(Get-Random -Maximum $c.Length)] }; $p"`) do <nul set /p "=%%P" > "%PASSWORD_FILE%"
  echo [BILGI] Ilk yonetici sifresi olusturuldu: %PASSWORD_FILE%
)
if not exist "%PASSWORD_FILE%" goto :hata_sifre
icacls "%PASSWORD_FILE%" /inheritance:r /grant:r "%USERNAME%:(F)" >nul 2>&1
for /f "usebackq delims=" %%P in ("%PASSWORD_FILE%") do set "ADMIN_PASSWORD=%%P"
if not defined ADMIN_PASSWORD goto :hata_sifre

set "DATABASE_URL=file:%CD:\=/%/data/db/app.db"
set "NEREDEO_DATA_DIR=%CD%\data"
set "NEREDEO_UPLOADS_DIR=%CD%\data\uploads"

set "PRISMA_CLI="
if exist "app\node_modules\prisma\build\index.js" set "PRISMA_CLI=app\node_modules\prisma\build\index.js"
if not defined PRISMA_CLI if exist "node_modules\prisma\build\index.js" set "PRISMA_CLI=node_modules\prisma\build\index.js"
if exist "%MIGRATIONS%" (
  if defined PRISMA_CLI (
    "%NODE_BIN%" "!PRISMA_CLI!" migrate deploy --schema="%CD%\prisma\schema.prisma"
    if errorlevel 1 echo [UYARI] Prisma migrate deploy basarisiz; mevcut DB ile devam ediliyor.
  ) else (
    echo [UYARI] Prisma CLI bulunamadi; mevcut DB ile devam ediliyor.
  )
)

set "NEW_PID="
set "START_PID_FILE=data\run\neredeo-start.tmp"
if exist "%START_PID_FILE%" del "%START_PID_FILE%" >nul 2>&1
powershell -NoProfile -Command "$p = Start-Process -FilePath '%CD%\runtime\node\node.exe' -ArgumentList 'idle-server.js' -WorkingDirectory '%CD%\app' -WindowStyle Hidden -PassThru -RedirectStandardOutput '%CD%\data\logs\neredeo.log' -RedirectStandardError '%CD%\data\logs\neredeo-error.log'; Set-Content -LiteralPath '%CD%\data\run\neredeo-start.tmp' -Value ([string]$p.Id) -NoNewline"
if exist "%START_PID_FILE%" for /f "usebackq delims=" %%I in ("%START_PID_FILE%") do set "NEW_PID=%%I"
if exist "%START_PID_FILE%" del "%START_PID_FILE%" >nul 2>&1

if not defined NEW_PID goto :hata_start
tasklist /FI "PID eq %NEW_PID%" /FO CSV /NH 2>nul | findstr /C:"\"%NEW_PID%\"" >nul
if errorlevel 1 goto :hata_start
> "%PID_FILE%" echo %NEW_PID%

if not "%NEREDEO_OPEN_BROWSER%"=="0" start "" http://localhost:%PORT%

echo [BILGI] Baslatildi (PID: %NEW_PID%). Adres: http://localhost:%PORT%
echo [BILGI] Yonetici sifresi: %PASSWORD_FILE% - giristen sonra Ayarlar'dan degistirin.
echo [BILGI] Gunluk: %LOG_FILE% - kapatmak icin DURDUR.bat.
exit /b 0

:hata_kok
echo [HATA] Paket kok dizinine gecilemedi: %ROOT% 1>&2
exit /b 1
:hata_node
echo [HATA] Paketlenmis Node.js bulunamadi: %NODE_BIN% 1>&2
exit /b 1
:hata_idle
echo [HATA] Idle sunucusu bulunamadi: %IDLE_JS% 1>&2
exit /b 1
:hata_server
echo [HATA] Next standalone girisi bulunamadi: %SERVER_JS% 1>&2
exit /b 1
:hata_schema
echo [HATA] Prisma semasi bulunamadi: %SCHEMA% 1>&2
exit /b 1
:hata_template
echo [HATA] Veritabani sablonu bulunamadi: %TEMPLATE_DB% 1>&2
exit /b 1
:hata_copy
echo [HATA] Veritabani sablondan kopyalanamadi: %APP_DB% 1>&2
exit /b 1
:hata_sifre
echo [HATA] Yonetici sifresi olusturulamadi veya okunamadi: %PASSWORD_FILE% 1>&2
exit /b 1
:hata_start
echo [HATA] Sunucu baslatilamadi. Gunlugu kontrol edin: %LOG_FILE% 1>&2
exit /b 1
