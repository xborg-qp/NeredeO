REM Sade: Windows portable paketi icin masaustune tek tikla ac/kapat yapan NeredeO kisayolunu kurar.
REM Teknik: Koku app/ varligina gore cozer, PowerShell WScript.Shell COM ile kullanicinin masaustunde NeredeO.lnk olusturur; hedef cmd.exe /c ""<paket>\NEREDEO.bat"", calisma dizini paket kokudur. Kullanici dizinine yazdigi icin yonetici yetkisi gerekmez.
@echo off
setlocal EnableExtensions DisableDelayedExpansion

set "ROOT=%~dp0"
if not exist "%ROOT%app" set "ROOT=%~dp0.."
cd /d "%ROOT%"
if errorlevel 1 goto :hata_kok

set "LAUNCHER=%CD%\NEREDEO.bat"
if not exist "%LAUNCHER%" goto :hata_launcher

powershell -NoProfile -Command "$ws = New-Object -ComObject WScript.Shell; $desktop = [Environment]::GetFolderPath('Desktop'); $sc = $ws.CreateShortcut([System.IO.Path]::Combine($desktop, 'NeredeO.lnk')); $sc.TargetPath = 'cmd.exe'; $sc.Arguments = '/c ""%CD%\NEREDEO.bat""'; $sc.WorkingDirectory = '%CD%'; $sc.Description = 'NeredeO ac/kapat'; $sc.Save()"
if errorlevel 1 goto :hata_ps

echo [BILGI] Masaustu kisayolu olusturuldu: NeredeO.lnk
echo [BILGI] Ilk tik acar, ikinci tik kapatir. Ilk yonetici sifresi data\admin-password.txt icinde uretilir.
exit /b 0

:hata_kok
echo [HATA] Paket kok dizinine gecilemedi: %ROOT% 1>&2
exit /b 1
:hata_launcher
echo [HATA] NEREDEO.bat bulunamadi: %LAUNCHER% 1>&2
exit /b 1
:hata_ps
echo [HATA] Masaustu kisayolu olusturulamadi. 1>&2
exit /b 1
