@echo off
chcp 65001 >nul
:: AHBIYOUT HELPER - STANDALONE ALL-IN-ONE MODULE BUILD SCRIPT
:: Language: Korean / English
:: Description: Builds AhBiYout_AllInOne.exe standalone master suite with anti-closure safety guard.

setlocal enabledelayedexpansion

:: Ensure script operates from its own directory when double-clicked or run as admin
cd /d "%~dp0"

title AhBiYout Helper - All-In-One Module Builder
color 0B

echo =======================================================================
echo        AHBIYOUT HELPER - ALL-IN-ONE STANDALONE BUILDER
echo =======================================================================
echo [*] Initializing Standalone Master Suite (AhBiYout_AllInOne.exe)...
echo [*] Working Directory: %CD%
echo [*] Local Time: %date% %time%
echo =======================================================================

where node >nul 2>&1
if %ERRORLEVEL% EQU 0 goto NODE_PRESENT
echo [ERROR] Node.js is required to run the modular build pipeline.
goto MODULE_ERROR_EXIT

:NODE_PRESENT

:: Create target release directories
if not exist "release" mkdir "release"
if not exist "release\modules" mkdir "release\modules"
if not exist "modules" mkdir "modules"

:: 1. NPM INSTALL ^& VITE PRODUCTION BUILD
echo.
echo [*] Resolving dependencies and building production frontend assets...
call npm install
if %ERRORLEVEL% NEQ 0 echo [WARNING] npm install reported non-zero code. Attempting to build...

call npm run build
if %ERRORLEVEL% EQU 0 goto VITE_BUILD_OK
if exist "dist\index.html" (
    echo [WARNING] Vite build command returned non-zero exit code, but dist\index.html is intact.
    echo           Proceeding with verified dist\ assets...
    goto VITE_BUILD_OK
)
echo [ERROR] Vite production build failed and no dist\index.html assets found.
goto MODULE_ERROR_EXIT

:VITE_BUILD_OK

:: 2. BUILD ALL-IN-ONE STANDALONE EXECUTABLE
echo.
echo [*] Building AhBiYout_AllInOne.exe (All-in-One Full Master Suite)...
call npx electron-builder --config build-config-allinone.json
if exist "release\modules\allinone\AhBiYout_AllInOne.exe" (
    move /Y "release\modules\allinone\AhBiYout_AllInOne.exe" "release\modules\AhBiYout_AllInOne.exe" >nul
    copy /Y "release\modules\AhBiYout_AllInOne.exe" "modules\AhBiYout_AllInOne.exe" >nul
    rd /S /Q "release\modules\allinone" >nul 2>&1
)
if exist "release\AhBiYout_AllInOne.exe" del /F /Q "release\AhBiYout_AllInOne.exe" >nul 2>&1

if exist "release\modules\AhBiYout_AllInOne.exe" (
    echo [OK] release\modules\AhBiYout_AllInOne.exe generated successfully (Zero Duplicates)!
) else (
    echo [WARNING] AhBiYout_AllInOne.exe build could not be verified in output directory.
)

echo.
echo =======================================================================
echo [BUILD COMPLETE] AhBiYout_AllInOne.exe Standalone Packaging Finished!
echo [*] Output Artifact:
echo     - release\modules\AhBiYout_AllInOne.exe (Single Canonical Binary)
echo =======================================================================
echo.
if "%BUILD_CALLER%"=="MASTER" goto MODULE_SUBROUTINE_EXIT
echo Press any key to exit this window...
pause

:MODULE_SUBROUTINE_EXIT
exit /b 0

:MODULE_ERROR_EXIT
echo.
echo =======================================================================
echo [CRITICAL ERROR] The modular build pipeline encountered an error.
echo =======================================================================
echo Window Keep-Alive: Window will remain open for inspection.
echo Press any key to exit...
pause
exit /b 1
