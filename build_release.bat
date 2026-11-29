@echo off
chcp 65001 >nul
:: AHBI_OS_INSTALL_DATE - AUTOMATED ONE-CLICK RELEASE BUILD SCRIPT
:: Language: English / Korean
:: Description: Crash-proof, linear execution one-click release builder preventing window closure.

setlocal enabledelayedexpansion

cd /d "%~dp0"

title AhBi_OS_Install_Date - Automated Release Builder
color 0A

echo =======================================================================
echo       AHBI_OS_INSTALL_DATE - AUTOMATED ONE-CLICK RELEASE BUILDER
echo =======================================================================
echo [*] Initializing automated build release pipeline...
echo [*] Local Time: %date% %time%
echo =======================================================================

:: 1. AUTO-EXTRACT VERSION FROM PATCH NOTES
set "PATCH_VERSION="
where node >nul 2>&1
if %ERRORLEVEL% EQU 0 goto NODE_RELEASE_OK
echo [ERROR] Node.js is required to run the automated build pipeline.
goto RELEASE_ERROR_PAUSE

:NODE_RELEASE_OK

for /f "tokens=*" %%V in ('node -e "try { const fs=require('fs'); const txt=fs.readFileSync('docs/PATCH_NOTES.md','utf8'); const m=txt.match(/v\d+\.\d+\.\d+/i); if(m && m.length>0) { console.log(m[0]); } else { console.log('v1.3.0'); } } catch(e) { console.log('v1.3.0'); }"') do set "PATCH_VERSION=%%V"

if not defined PATCH_VERSION set "PATCH_VERSION=v1.3.0"

set "CLEAN_VERSION=!PATCH_VERSION!"
if "!CLEAN_VERSION:~0,1!"=="v" set "CLEAN_VERSION=!CLEAN_VERSION:~1!"

echo [*] Extracted Version from docs/PATCH_NOTES.md: !PATCH_VERSION!
echo [*] Synchronizing project version to !CLEAN_VERSION!...
node scripts/sync_version.js !CLEAN_VERSION!

:: 2. SCAN & COMPILE C++ NATIVE SIDECAR
echo.
echo [*] Scanning C++ compiler environment...
set BUILD_CMD=
where cl >nul 2>&1
if %ERRORLEVEL% EQU 0 goto FOUND_CL
where g++ >nul 2>&1
if %ERRORLEVEL% EQU 0 goto FOUND_GPP
goto NO_CPP_RELEASE

:FOUND_CL
if exist "src\services\ahbiyout_core.rc" (
  rc.exe /nologo /c 65001 /i . /fo ahbiyout_core.res src\services\ahbiyout_core.rc >nul 2>&1
)
set "RES_PARAM="
if exist "ahbiyout_core.res" set "RES_PARAM=ahbiyout_core.res"
set "BUILD_CMD=cl.exe /nologo /std:c++17 /utf-8 /O2 /EHsc src/services/ahbiyout-core.cpp src/native/AhBiTimerOpt.cpp src/native/AhBiShareAcl.cpp src/native/AhBiHiveMount.cpp src/native/AhBiDiskRaw.cpp src/native/AhBiVssLite.cpp src/native/AhBiNetFast.cpp src/native/AhBiAccountSam.cpp src/native/AhBiBcdBoot.cpp src/native/AhBiMemPurge.cpp src/native/AhBiFileUnlock.cpp src/native/AhBiCpuTopology.cpp src/native/AhBiScmOpt.cpp src/native/AhBiEvtClean.cpp src/native/AhBiAudioOpt.cpp src/native/AhBiSysRestore.cpp src/native/AhBiGpuOpt.cpp src/native/AhBiAutoRun.cpp !RES_PARAM! /link /out:ahbiyout_core.exe Advapi32.lib Netapi32.lib User32.lib Shell32.lib Winmm.lib Avrt.lib Ole32.lib Uuid.lib Ws2_32.lib Iphlpapi.lib Shlwapi.lib Psapi.lib Powrprof.lib Dxgi.lib Version.lib"
goto DO_CPP_RELEASE

:FOUND_GPP
set "BUILD_CMD=g++ -O2 -static -std=c++17 src/services/ahbiyout-core.cpp src/native/AhBiTimerOpt.cpp src/native/AhBiShareAcl.cpp src/native/AhBiHiveMount.cpp src/native/AhBiDiskRaw.cpp src/native/AhBiVssLite.cpp src/native/AhBiNetFast.cpp src/native/AhBiAccountSam.cpp src/native/AhBiBcdBoot.cpp src/native/AhBiMemPurge.cpp src/native/AhBiFileUnlock.cpp src/native/AhBiCpuTopology.cpp src/native/AhBiScmOpt.cpp src/native/AhBiEvtClean.cpp src/native/AhBiAudioOpt.cpp src/native/AhBiSysRestore.cpp src/native/AhBiGpuOpt.cpp src/native/AhBiAutoRun.cpp -o ahbiyout_core.exe -ladvapi32 -lnetapi32 -luser32 -lshell32 -luuid -lwinmm -lavrt -lole32 -lws2_32 -liphlpapi -lshlwapi -lpsapi -lpowrprof -ldxgi -lversion"
goto DO_CPP_RELEASE

:DO_CPP_RELEASE
echo [*] Compiling C++ Sidecar binary...
echo [RUNNING] !BUILD_CMD!
cmd /c !BUILD_CMD!
if not exist "bin" mkdir bin
if exist "ahbiyout_core.exe" copy /Y ahbiyout_core.exe bin\ahbiyout_core.exe >nul
if exist "ahbiyout_core.exe" echo [OK] Native C++ sidecar compiled and placed in bin\ahbiyout_core.exe
goto CPP_RELEASE_DONE

:NO_CPP_RELEASE
echo [INFO] No primary C++ compiler detected. Invoking build_cpp.bat fallback engine...
set "BUILD_CALLER=MASTER"
call build_cpp.bat
set "BUILD_CALLER="
goto CPP_RELEASE_DONE

:CPP_RELEASE_DONE

:: 3. NPM INSTALL ^& VITE PRODUCTION BUILD
echo.
echo [*] Resolving frontend dependencies and compiling React production assets...
call npm install
if %ERRORLEVEL% NEQ 0 echo [WARNING] npm install reported non-zero code. Attempting to build...

if not defined VITE_PORT set "VITE_PORT=3000"
echo [*] Building production bundle with target Port: !VITE_PORT!...
call npm run build
if %ERRORLEVEL% EQU 0 goto VITE_RELEASE_OK
echo [ERROR] Vite production build failed.
goto RELEASE_ERROR_PAUSE

:VITE_RELEASE_OK

:: 4. PREPARE STANDALONE EXECUTABLE & NATIVE SIDECAR
echo.
echo [*] Preparing standalone executable in root modules\ and bin\...
if not exist "modules" mkdir "modules"
if not exist "bin" mkdir "bin"

if exist "ahbiyout_core.exe" copy /Y "ahbiyout_core.exe" "bin\ahbiyout_core.exe" >nul

echo.
echo [*] Compiling standalone AhBi_OS_Install_Date.exe...
set "BUILD_CALLER=MASTER"
call npm run build:allinone
set "BUILD_CALLER="
if exist "release\modules\allinone\AhBi_OS_Install_Date.exe" (
    if not exist "release\modules" mkdir "release\modules"
    move /Y "release\modules\allinone\AhBi_OS_Install_Date.exe" "release\modules\AhBi_OS_Install_Date.exe" >nul
    copy /Y "release\modules\AhBi_OS_Install_Date.exe" "modules\AhBi_OS_Install_Date.exe" >nul
    rd /S /Q "release\modules\allinone" >nul 2>&1
)
if exist "release\modules\AhBi_OS_Install_Date.exe" goto TAURI_RELEASE_OK

echo [WARNING] Standalone build artifact not found in release\modules\. Continuing to installer packaging...

:TAURI_RELEASE_OK

:: 5. ELECTRON INSTALLER / STANDALONE PACKAGING
echo.
echo [*] Packaging installer and standalone artifacts with electron-builder...
call npm run electron:build
if %ERRORLEVEL% NEQ 0 echo [WARNING] electron-builder returned non-zero exit code. Checking available outputs...

:: 6. STRICT SINGLE-FILE PLACEMENT
echo.
echo [*] Placing unique artifacts into dedicated subfolders (release\)...
if not exist "release\installer" mkdir "release\installer"
if not exist "release\modules" mkdir "release\modules"
if not exist "release\bin" mkdir "release\bin"
if not exist "release\web" mkdir "release\web"

if exist "release\AhBi_OS_Install_Date-Setup.exe" (
    move /Y "release\AhBi_OS_Install_Date-Setup.exe" "release\installer\AhBi_OS_Install_Date-Setup-!PATCH_VERSION!.exe" >nul
) else if exist "release\AhBi_OS_Install_Date-Setup-!CLEAN_VERSION!.exe" (
    move /Y "release\AhBi_OS_Install_Date-Setup-!CLEAN_VERSION!.exe" "release\installer\AhBi_OS_Install_Date-Setup-!PATCH_VERSION!.exe" >nul
)
if exist "release\installer\AhBi_OS_Install_Date-Setup.exe" del /F /Q "release\installer\AhBi_OS_Install_Date-Setup.exe" >nul 2>&1

if exist "release\AhBi_OS_Install_Date-Portable.exe" (
    move /Y "release\AhBi_OS_Install_Date-Portable.exe" "release\installer\AhBi_OS_Install_Date-Portable-!PATCH_VERSION!.exe" >nul
) else if exist "release\AhBi_OS_Install_Date-Portable-!CLEAN_VERSION!.exe" (
    move /Y "release\AhBi_OS_Install_Date-Portable-!CLEAN_VERSION!.exe" "release\installer\AhBi_OS_Install_Date-Portable-!PATCH_VERSION!.exe" >nul
)
if exist "release\installer\AhBi_OS_Install_Date-Portable.exe" del /F /Q "release\installer\AhBi_OS_Install_Date-Portable.exe" >nul 2>&1
if exist "release\installer\AhBi_OS_Install_Date.exe" del /F /Q "release\installer\AhBi_OS_Install_Date.exe" >nul 2>&1
if exist "release\installer\AhBi_OS_Install_Date-!PATCH_VERSION!.exe" del /F /Q "release\installer\AhBi_OS_Install_Date-!PATCH_VERSION!.exe" >nul 2>&1

if not exist "release\modules\AhBi_OS_Install_Date.exe" (
    if exist "modules\AhBi_OS_Install_Date.exe" copy /Y "modules\AhBi_OS_Install_Date.exe" "release\modules\AhBi_OS_Install_Date.exe" >nul
    if exist "release\AhBi_OS_Install_Date.exe" move /Y "release\AhBi_OS_Install_Date.exe" "release\modules\AhBi_OS_Install_Date.exe" >nul
)

if not exist "release\bin\ahbiyout_core.exe" (
    if exist "bin\ahbiyout_core.exe" copy /Y "bin\ahbiyout_core.exe" "release\bin\ahbiyout_core.exe" >nul
    if exist "release\ahbiyout_core.exe" move /Y "release\ahbiyout_core.exe" "release\bin\ahbiyout_core.exe" >nul
)

if exist "dist" xcopy /E /I /Y "dist" "release\web" >nul 2>&1

where cargo >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo.
    echo [*] Building Lightweight Lite Edition (Tauri WebView2)...
    set "BUILD_CALLER=MASTER"
    call build_lite.bat
    set "BUILD_CALLER="
)

for %%F in (release\*.exe) do (
    del /F /Q "%%F" >nul 2>&1
)
if exist "release\win-unpacked" rd /S /Q "release\win-unpacked" >nul 2>&1
if exist "release\modules\allinone" rd /S /Q "release\modules\allinone" >nul 2>&1

echo.
echo =======================================================================
echo         [ARTIFACTS IN DEDICATED SUBFOLDERS: %CD%\release\]
echo =======================================================================
echo [*] Organized Directory Architecture:
echo     release\
echo     ├── installer\ (AhBi_OS_Install_Date Setup and Portable Installers)
echo     ├── lite\      (AhBi_OS_Install_Date-Lite Single EXE ~4-6 MB)
echo     ├── modules\   (AhBi_OS_Install_Date.exe Standalone Binary)
echo     ├── bin\       (Native C++ Core and Dependencies)
echo     └── web\       (Production Frontend Bundle Assets)
echo =======================================================================
echo [BUILD COMPLETE] Release packaging finished!
echo [*] Target Version Tag: !PATCH_VERSION!
echo [*] Single Unified Output Directory: release\
echo =======================================================================
echo.
echo [*] Opening release folder in Windows File Explorer...
start "" explorer.exe release
echo.
echo Press any key to exit this window...
pause
exit /b 0

:RELEASE_ERROR_PAUSE
echo.
echo =======================================================================
echo [CRITICAL ERROR] The release build pipeline encountered an issue.
echo =======================================================================
echo Please review the error messages above.
echo Press any key to exit...
pause
exit /b 1
