@echo off
chcp 65001 >nul
:: AHBI_OS_INSTALL_DATE - MASTER MULTI-PART ORCHESTRATOR PIPELINE
:: Language: English / Korean
:: Description: Orchestrates Part 1 (C++), Part 2 (Web), Part 3 (Tauri), Part 4 (Installer)

setlocal enabledelayedexpansion
cd /d "%~dp0"

title AhBi_OS_Install_Date - Master Orchestrator Pipeline
color 0A

echo =======================================================================
echo      AHBI_OS_INSTALL_DATE - MASTER MULTI-PART BUILD PIPELINE
echo =======================================================================
echo [*] Initializing complete coordinated multi-part build suite...
echo [*] Working Directory: %CD%
echo [*] Local Time: %date% %time%
echo =======================================================================

set "BUILD_CALLER=MASTER"

:: STEP 1: C++ Native Engine Sidecar (ahbiyout_core.exe)
echo.
echo =======================================================================
echo [*] [STEP 1/4] Invoking C++ Native Engine Pipeline (build_cpp.bat)...
echo =======================================================================
call build_cpp.bat
if %ERRORLEVEL% EQU 0 goto STEP1_OK
echo [ERROR] Step 1 (C++ Native Engine) failed. Aborting pipeline.
goto PIPELINE_ERROR_EXIT

:STEP1_OK
echo [OK] Step 1 succeeded.

:: STEP 2: React / Vite Web Frontend (dist/)
echo.
echo =======================================================================
echo [*] [STEP 2/4] Invoking Frontend Web Bundle Pipeline (build_web.bat)...
echo =======================================================================
call build_web.bat
if %ERRORLEVEL% EQU 0 goto STEP2_OK
echo [ERROR] Step 2 (Frontend Web Bundle) failed. Aborting pipeline.
goto PIPELINE_ERROR_EXIT

:STEP2_OK
echo [OK] Step 2 succeeded.

:: STEP 3: Standalone Executable (AhBi_OS_Install_Date.exe)
echo.
echo =======================================================================
echo [*] [STEP 3/4] Invoking Standalone Binary Pipeline (npm run build:allinone)...
echo =======================================================================
call npm run build:allinone
if exist "release\modules\allinone\AhBi_OS_Install_Date.exe" (
    move /Y "release\modules\allinone\AhBi_OS_Install_Date.exe" "release\modules\AhBi_OS_Install_Date.exe" >nul
    copy /Y "release\modules\AhBi_OS_Install_Date.exe" "modules\AhBi_OS_Install_Date.exe" >nul
    rd /S /Q "release\modules\allinone" >nul 2>&1
)
if %ERRORLEVEL% EQU 0 goto STEP3_OK

echo [ERROR] Step 3 (Standalone Binary) failed. Aborting pipeline.
goto PIPELINE_ERROR_EXIT

:STEP3_OK
echo [OK] Step 3 succeeded.

:: STEP 4: Windows Installer Setup Packaging
echo.
echo =======================================================================
echo [*] [STEP 4/4] Invoking Installer Packaging Pipeline (build_installer.bat)...
echo =======================================================================
call build_installer.bat
if %ERRORLEVEL% EQU 0 goto STEP4_OK
echo [ERROR] Step 4 (Installer Setup Packaging) failed. Aborting pipeline.
goto PIPELINE_ERROR_EXIT

:STEP4_OK
echo [OK] Step 4 succeeded.

:: STEP 5 (OPTIONAL): Lightweight Tauri WebView2 Single-EXE (~4-6 MB)
where cargo >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo.
    echo =======================================================================
    echo [*] [STEP 5/5] Invoking Lightweight Lite Pipeline (build_lite.bat)...
    echo =======================================================================
    call build_lite.bat
) else (
    echo [INFO] Rust/Cargo not detected. Skipping optional Lightweight Lite binary.
)

:: SUMMARY & AUTO-EXPLORER
echo.
echo =======================================================================
echo    [SUCCESS] ALL MULTI-PART PIPELINES EXECUTED SUCCESSFULLY!
echo =======================================================================

if not exist "release\installer" mkdir "release\installer"
if not exist "release\modules" mkdir "release\modules"
if not exist "release\bin" mkdir "release\bin"
if not exist "release\web" mkdir "release\web"
if not exist "release\lite" mkdir "release\lite"

if exist "dist" xcopy /E /I /Y "dist" "release\web" >nul 2>&1

for %%F in (release\*.exe) do (
    del /F /Q "%%F" >nul 2>&1
)

echo [*] Strict Single-File Architecture (Zero Duplicates in release\):
echo.
echo     release\
echo     ├── installer\ (Windows Setup and Portable Installers)
if exist "release\installer" for %%I in (release\installer\*.exe) do echo     │   ├── %%~nxI
echo     ├── lite\      (Lightweight Tauri WebView2 Single EXE ~4-6 MB)
if exist "release\lite" for %%L in (release\lite\*.exe) do echo     │   ├── %%~nxL
echo     ├── modules\ (Standalone Executable - Single Canonical Binary)
if exist "release\modules\AhBi_OS_Install_Date.exe" echo     │   └── AhBi_OS_Install_Date.exe
echo     ├── bin\ (Native C++ Sidecar Engine - Single Canonical Binary)
if exist "release\bin\ahbiyout_core.exe" echo     │   └── ahbiyout_core.exe
echo     └── web\ (Production Frontend Bundle Assets)
if exist "release\web\index.html" echo         └── index.html + assets\
echo =======================================================================
echo.
echo [*] Opening release folder in Windows File Explorer...
start "" explorer.exe "release"
echo.
echo Press any key to exit this window...
pause
exit /b 0

:PIPELINE_ERROR_EXIT
echo.
echo =======================================================================
echo [CRITICAL ERROR] The multi-part build pipeline encountered an error.
echo =======================================================================
echo Review the error log above. Press any key to return...
pause
exit /b 1
