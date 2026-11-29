@echo off
chcp 65001 >nul
:: AHBI_OS_INSTALL_DATE - INNO SETUP & PORTABLE WINDOWS INSTALLER PIPELINE
:: Language: English / Korean
:: Description: Builds unpacked multi-file app (zero docs/portable duplicates) and compiles Inno Setup 6 installer + Portable EXE.

setlocal enabledelayedexpansion
cd /d "%~dp0"

title AhBi_OS_Install_Date - Inno Setup Installer Packager
color 0D

echo =======================================================================
echo      AHBI_OS_INSTALL_DATE - INNO SETUP INSTALLER BUILD PIPELINE
echo =======================================================================
echo [*] Initializing Unpacked Multi-File & Inno Setup 6 Packaging...
echo [*] Working Directory: %CD%
echo =======================================================================

set "PATCH_VERSION="
where node >nul 2>&1
if %ERRORLEVEL% EQU 0 goto NODE_PRESENT_INSTALLER
echo [ERROR] Node.js is required for installer packaging.
goto INSTALLER_ERROR_EXIT

:NODE_PRESENT_INSTALLER
for /f "tokens=*" %%V in ('node -e "try { const fs=require('fs'); const txt=fs.readFileSync('docs/PATCH_NOTES.md','utf8'); const m=txt.match(/v\d+\.\d+\.\d+/i); if(m && m.length>0) { console.log(m[0]); } else { console.log('v1.4.0'); } } catch(e) { console.log('v1.4.0'); }"') do set "PATCH_VERSION=%%V"

if not defined PATCH_VERSION set "PATCH_VERSION=v1.4.0"
set "CLEAN_VERSION=!PATCH_VERSION!"
if "!CLEAN_VERSION:~0,1!"=="v" set "CLEAN_VERSION=!CLEAN_VERSION:~1!"

echo [*] Target Version: !PATCH_VERSION! (!CLEAN_VERSION!)
node scripts/sync_version.js !CLEAN_VERSION!

if not exist "bin" mkdir "bin"
if not exist "release" mkdir "release"
if not exist "release\installer" mkdir "release\installer"
if not exist "release\bin" mkdir "release\bin"

if exist "ahbiyout_core.exe" copy /Y "ahbiyout_core.exe" "bin\ahbiyout_core.exe" >nul
if exist "bin\ahbiyout_core.exe" copy /Y "bin\ahbiyout_core.exe" "release\bin\ahbiyout_core.exe" >nul

if exist "release\win-unpacked" rd /S /Q "release\win-unpacked" >nul 2>&1

echo.
echo [*] Building Unpacked Multi-File App & Portable Binary...
call npm run build
if %ERRORLEVEL% NEQ 0 goto INSTALLER_ERROR_EXIT

call npx electron-builder --win portable dir --publish never
if %ERRORLEVEL% NEQ 0 goto INSTALLER_ERROR_EXIT

:: Audit win-unpacked: remove any unexpected docs, license dumps, or portable files
if exist "release\win-unpacked\LICENSE.electron.txt" del /F /Q "release\win-unpacked\LICENSE.electron.txt" >nul 2>&1
if exist "release\win-unpacked\LICENSES.chromium.html" del /F /Q "release\win-unpacked\LICENSES.chromium.html" >nul 2>&1
if exist "release\win-unpacked\modules" rd /S /Q "release\win-unpacked\modules" >nul 2>&1
if exist "release\win-unpacked\docs" rd /S /Q "release\win-unpacked\docs" >nul 2>&1

:: Locate Inno Setup 6 Compiler (ISCC.exe)
set "ISCC_EXE="
where ISCC.exe >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    for /f "tokens=*" %%I in ('where ISCC.exe') do (
        set "ISCC_EXE=%%I"
        goto FOUND_ISCC
    )
)
if exist "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" set "ISCC_EXE=C:\Program Files (x86)\Inno Setup 6\ISCC.exe"
if not defined ISCC_EXE if exist "C:\Program Files\Inno Setup 6\ISCC.exe" set "ISCC_EXE=C:\Program Files\Inno Setup 6\ISCC.exe"

:FOUND_ISCC
if not defined ISCC_EXE (
    echo [ERROR] Inno Setup 6 (ISCC.exe) not found. Please install Inno Setup 6.
    goto INSTALLER_ERROR_EXIT
)

echo [*] Compiling Inno Setup 6 Installer ("!ISCC_EXE!")...
"!ISCC_EXE!" /DMyAppVersion=!CLEAN_VERSION! "installer\AhBi_OS_Install_Date.iss"
if %ERRORLEVEL% NEQ 0 goto INSTALLER_ERROR_EXIT

if exist "release\AhBi_OS_Install_Date-Setup-!PATCH_VERSION!.exe" (
    move /Y "release\AhBi_OS_Install_Date-Setup-!PATCH_VERSION!.exe" "release\installer\AhBi_OS_Install_Date-Setup-!PATCH_VERSION!.exe" >nul
)
if exist "release\AhBi_OS_Install_Date-Portable.exe" (
    move /Y "release\AhBi_OS_Install_Date-Portable.exe" "release\installer\AhBi_OS_Install_Date-Portable-!PATCH_VERSION!.exe" >nul
)

echo.
echo =======================================================================
echo [SUCCESS] Inno Setup Unpacked Installer & Portable Packaging Completed!
echo =======================================================================
if exist "release\installer\AhBi_OS_Install_Date-Setup-!PATCH_VERSION!.exe" echo     ├── [Inno Setup]   release\installer\AhBi_OS_Install_Date-Setup-!PATCH_VERSION!.exe
if exist "release\installer\AhBi_OS_Install_Date-Portable-!PATCH_VERSION!.exe" echo     └── [Portable App] release\installer\AhBi_OS_Install_Date-Portable-!PATCH_VERSION!.exe
echo =======================================================================
if "%BUILD_CALLER%"=="MASTER" exit /b 0
echo Press any key to exit...
pause
exit /b 0

:INSTALLER_ERROR_EXIT
echo.
echo =======================================================================
echo [ERROR] Installer build encountered an error.
echo =======================================================================
if "%BUILD_CALLER%"=="MASTER" exit /b 1
echo Press any key to return...
pause
exit /b 1
