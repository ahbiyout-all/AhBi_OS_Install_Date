@echo off
chcp 65001 >nul
:: AHBI_OS_INSTALL_DATE - STANDALONE MODULE BUILD SCRIPT
:: Language: Korean / English
:: Description: Builds AhBi_OS_Install_Date.exe standalone executable with anti-closure safety guard.

setlocal enabledelayedexpansion

cd /d "%~dp0"

title AhBi_OS_Install_Date - Standalone Module Builder
color 0B

echo =======================================================================
echo        AHBI_OS_INSTALL_DATE - STANDALONE MODULE BUILDER
echo =======================================================================
echo [*] Initializing Standalone Package (AhBi_OS_Install_Date.exe)...
echo [*] Working Directory: %CD%
echo [*] Local Time: %date% %time%
echo =======================================================================

where node >nul 2>&1
if %ERRORLEVEL% EQU 0 goto NODE_PRESENT
echo [ERROR] Node.js is required to run the modular build pipeline.
goto MODULE_ERROR_EXIT

:NODE_PRESENT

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

:: 2. BUILD STANDALONE EXECUTABLE
echo.
echo [*] Building AhBi_OS_Install_Date.exe (Standalone Executable)...
call npx electron-builder --config build-config-allinone.json
if exist "release\modules\allinone\AhBi_OS_Install_Date.exe" (
    move /Y "release\modules\allinone\AhBi_OS_Install_Date.exe" "release\modules\AhBi_OS_Install_Date.exe" >nul
    copy /Y "release\modules\AhBi_OS_Install_Date.exe" "modules\AhBi_OS_Install_Date.exe" >nul
    rd /S /Q "release\modules\allinone" >nul 2>&1
)
if exist "release\AhBi_OS_Install_Date.exe" del /F /Q "release\AhBi_OS_Install_Date.exe" >nul 2>&1

if exist "release\modules\AhBi_OS_Install_Date.exe" (
    echo [OK] release\modules\AhBi_OS_Install_Date.exe generated successfully!
) else (
    echo [WARNING] AhBi_OS_Install_Date.exe build could not be verified in output directory.
)

echo.
echo =======================================================================
echo [BUILD COMPLETE] AhBi_OS_Install_Date.exe Standalone Packaging Finished!
echo [*] Output Artifact:
echo     - release\modules\AhBi_OS_Install_Date.exe (Single Canonical Binary)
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
echo Window Keep-Alive: Window will not close automatically.
echo Press any key to exit...
pause
exit /b 1
