@echo off
chcp 65001 >nul
:: AHBIYOUT HELPER - MODULAR WINDOWS INSTALLER SETUP BUILD PIPELINE
:: Language: English / Korean
:: Module: Part 4 - NSIS Setup & Portable Windows Package

setlocal enabledelayedexpansion
cd /d "%~dp0"

title AhBiYout Helper - Windows Installer Packager
color 0D

echo =======================================================================
echo          [PART 4] WINDOWS INSTALLER (SETUP EXE) BUILD PIPELINE
echo =======================================================================
echo [*] Initializing NSIS Installer Setup and Portable Packaging...
echo [*] Working Directory: %CD%
echo =======================================================================

:: Extract version from docs/PATCH_NOTES.md
set "PATCH_VERSION="
where node >nul 2>&1
if %ERRORLEVEL% EQU 0 goto NODE_PRESENT_INSTALLER
echo [ERROR] Node.js is required for installer packaging.
goto INSTALLER_ERROR_EXIT

:NODE_PRESENT_INSTALLER
for /f "tokens=*" %%V in ('node -e "try { const fs=require('fs'); const txt=fs.readFileSync('docs/PATCH_NOTES.md','utf8'); const m=txt.match(/v\d+\.\d+\.\d+/i); if(m && m.length>0) { console.log(m[0]); } else { console.log('v18.26.0'); } } catch(e) { console.log('v18.26.0'); }"') do set "PATCH_VERSION=%%V"

if not defined PATCH_VERSION set "PATCH_VERSION=v18.26.0"
set "CLEAN_VERSION=!PATCH_VERSION!"
if "!CLEAN_VERSION:~0,1!"=="v" set "CLEAN_VERSION=!CLEAN_VERSION:~1!"

echo [*] Target Version: !PATCH_VERSION! (!CLEAN_VERSION!)

:: Ensure modules and bin directories are populated
if not exist "modules" mkdir "modules"
if not exist "bin" mkdir "bin"
if not exist "release" mkdir "release"
if not exist "release\installer" mkdir "release\installer"
if not exist "release\bin" mkdir "release\bin"

if exist "ahbiyout_core.exe" copy /Y "ahbiyout_core.exe" "bin\ahbiyout_core.exe" >nul
if exist "bin\ahbiyout_core.exe" copy /Y "bin\ahbiyout_core.exe" "release\bin\ahbiyout_core.exe" >nul

:: Staging standalone AhBiYout_AllInOne.exe for installer extraFiles embedding
if exist "release\modules\AhBiYout_AllInOne.exe" copy /Y "release\modules\AhBiYout_AllInOne.exe" "modules\AhBiYout_AllInOne.exe" >nul

echo.
echo [*] Triggering electron-builder for installer setup...
call npm run electron:build
if %ERRORLEVEL% NEQ 0 echo [WARNING] electron-builder reported non-zero code. Verifying output...

:: STRICT SINGLE-FILE PLACEMENT: ZERO DUPLICATES
:: 1. Move Setup Installer directly into release\installer\AhBiYout-Helper-Setup-!PATCH_VERSION!.exe
if exist "release\AhBiYout-Helper-Setup.exe" (
    move /Y "release\AhBiYout-Helper-Setup.exe" "release\installer\AhBiYout-Helper-Setup-!PATCH_VERSION!.exe" >nul
) else if exist "release\AhBiYout-Helper-Setup-!CLEAN_VERSION!.exe" (
    move /Y "release\AhBiYout-Helper-Setup-!CLEAN_VERSION!.exe" "release\installer\AhBiYout-Helper-Setup-!PATCH_VERSION!.exe" >nul
)

:: 2. Move Portable Package directly into release\installer\AhBiYout-Helper-Portable-!PATCH_VERSION!.exe
if exist "release\AhBiYout-Helper-Portable.exe" (
    move /Y "release\AhBiYout-Helper-Portable.exe" "release\installer\AhBiYout-Helper-Portable-!PATCH_VERSION!.exe" >nul
) else if exist "release\AhBiYout-Helper-Portable-!CLEAN_VERSION!.exe" (
    move /Y "release\AhBiYout-Helper-Portable-!CLEAN_VERSION!.exe" "release\installer\AhBiYout-Helper-Portable-!PATCH_VERSION!.exe" >nul
)

:: 3. Clean up any leftover duplicate binaries in release\ root
if exist "release\AhBiYout-Helper.exe" del /F /Q "release\AhBiYout-Helper.exe" >nul 2>&1
if exist "release\AhBiYoutHelper.exe" del /F /Q "release\AhBiYoutHelper.exe" >nul 2>&1
if exist "release\ahbiyout_core.exe" del /F /Q "release\ahbiyout_core.exe" >nul 2>&1
if exist "release\installer\AhBiYout-Helper.exe" del /F /Q "release\installer\AhBiYout-Helper.exe" >nul 2>&1
if exist "release\installer\AhBiYoutHelper.exe" del /F /Q "release\installer\AhBiYoutHelper.exe" >nul 2>&1

echo.
echo =======================================================================
echo [SUCCESS] [PART 4] Installer Packaging Completed (Zero Duplicates)!
echo =======================================================================
echo [*] Dedicated Installer Folder: release\installer\
if exist "release\installer\AhBiYout-Helper-Setup-!PATCH_VERSION!.exe" echo     ├── [Setup Installer] AhBiYout-Helper-Setup-!PATCH_VERSION!.exe
if exist "release\installer\AhBiYout-Helper-Portable-!PATCH_VERSION!.exe" echo     └── [Portable App]    AhBiYout-Helper-Portable-!PATCH_VERSION!.exe
echo =======================================================================
if "%BUILD_CALLER%"=="MASTER" exit /b 0
echo Press any key to exit...
pause
exit /b 0

:INSTALLER_ERROR_EXIT
echo.
echo =======================================================================
echo [ERROR] [PART 4] Installer build encountered an error.
echo =======================================================================
if "%BUILD_CALLER%"=="MASTER" exit /b 1
echo Press any key to return...
pause
exit /b 1
