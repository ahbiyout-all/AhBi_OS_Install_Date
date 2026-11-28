@echo off
chcp 65001 >nul
:: AHBI_OS_INSTALL_DATE - ULTRA-ROBUST WINDOWS BUILD SCRIPT
:: Language: English / Korean
:: Description: Linear-execution, crash-proof build launcher preventing premature window closures.

setlocal enabledelayedexpansion

cd /d "%~dp0"

title AhBi_OS_Install_Date - Automated Build Suite
color 0B

echo =======================================================================
echo            AHBI_OS_INSTALL_DATE - AUTOMATED BUILD SUITE
echo =======================================================================
echo [*] Initializing build pipeline...
echo [*] Local Time: %date% %time%
echo.

:: 0. AUTO-DETECT PATCH NOTE VERSION
set "PATCH_VERSION="
where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 goto FALLBACK_VERSION

for /f "tokens=*" %%V in ('node -e "try { const fs=require('fs'); const txt=fs.readFileSync('docs/PATCH_NOTES.md','utf8'); const m=txt.match(/v\d+\.\d+\.\d+/i); if(m && m.length>0) { console.log(m[0]); } else { console.log('v1.0.5'); } } catch(e) { console.log('v1.0.5'); }"') do set "PATCH_VERSION=%%V"
goto VERSION_DETECTED

:FALLBACK_VERSION
set "PATCH_VERSION=v1.0.5"

:VERSION_DETECTED
if not defined PATCH_VERSION set "PATCH_VERSION=v1.0.5"

set "CLEAN_VERSION=!PATCH_VERSION!"
if "!CLEAN_VERSION:~0,1!"=="v" set "CLEAN_VERSION=!CLEAN_VERSION:~1!"

echo [*] Detected Patch Version: !PATCH_VERSION! (Numeric: !CLEAN_VERSION!)
echo =======================================================================

where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 goto SKIP_PKG_SYNC
node scripts/sync_version.js !CLEAN_VERSION!
:SKIP_PKG_SYNC

:: 1. COMPILER DETECTION
echo.
echo [1] Scanning for C++ compilers...
echo -----------------------------------------------------------------------

set COMPILER_FOUND=0
set BUILD_CMD=

where cl >nul 2>&1
if %ERRORLEVEL% EQU 0 goto USE_MSVC

if defined VCINSTALLDIR goto USE_MSVC

where g++ >nul 2>&1
if %ERRORLEVEL% EQU 0 goto USE_GCC

where clang++ >nul 2>&1
if %ERRORLEVEL% EQU 0 goto USE_CLANG

echo [WARNING] No native C++ compiler (MSVC cl.exe, MinGW g++, or Clang) was found.
echo           The build suite will bypass compilation and use fallback mode.
echo -----------------------------------------------------------------------
set COMPILER_FOUND=0
goto NODE_STEPS

:USE_MSVC
echo [STATUS] MSVC compiler (cl.exe) detected. High-efficiency optimization enabled.
set COMPILER_FOUND=1
if exist "src\services\ahbiyout_core.rc" (
  rc.exe /nologo /fo ahbiyout_core.res src\services\ahbiyout_core.rc >nul 2>&1
)
set "RES_PARAM="
if exist "ahbiyout_core.res" set "RES_PARAM=ahbiyout_core.res"
set "BUILD_CMD=cl.exe /O2 /EHsc src/services/ahbiyout-core.cpp src/native/AhBiTimerOpt.cpp src/native/AhBiShareAcl.cpp src/native/AhBiHiveMount.cpp src/native/AhBiDiskRaw.cpp src/native/AhBiVssLite.cpp src/native/AhBiNetFast.cpp src/native/AhBiAccountSam.cpp src/native/AhBiBcdBoot.cpp src/native/AhBiMemPurge.cpp src/native/AhBiFileUnlock.cpp src/native/AhBiCpuTopology.cpp src/native/AhBiScmOpt.cpp src/native/AhBiEvtClean.cpp src/native/AhBiAudioOpt.cpp src/native/AhBiSysRestore.cpp src/native/AhBiGpuOpt.cpp src/native/AhBiAutoRun.cpp !RES_PARAM! /link /out:ahbiyout_core.exe Advapi32.lib Netapi32.lib User32.lib Shell32.lib Winmm.lib Avrt.lib Ole32.lib Uuid.lib Ws2_32.lib Iphlpapi.lib Shlwapi.lib Psapi.lib Powrprof.lib Dxgi.lib Version.lib"
goto COMPILER_DECISION

:USE_GCC
echo [STATUS] MinGW GNU C++ compiler (g++) detected. Static optimization enabled.
set COMPILER_FOUND=1
if exist "src/services/ahbiyout_core.rc" (
  windres src/services/ahbiyout_core.rc -O coff -o ahbiyout_core.res >nul 2>&1
)
set "RES_PARAM="
if exist "ahbiyout_core.res" set "RES_PARAM=ahbiyout_core.res"
set "BUILD_CMD=g++ -O2 -static -std=c++17 src/services/ahbiyout-core.cpp src/native/AhBiTimerOpt.cpp src/native/AhBiShareAcl.cpp src/native/AhBiHiveMount.cpp src/native/AhBiDiskRaw.cpp src/native/AhBiVssLite.cpp src/native/AhBiNetFast.cpp src/native/AhBiAccountSam.cpp src/native/AhBiBcdBoot.cpp src/native/AhBiMemPurge.cpp src/native/AhBiFileUnlock.cpp src/native/AhBiCpuTopology.cpp src/native/AhBiScmOpt.cpp src/native/AhBiEvtClean.cpp src/native/AhBiAudioOpt.cpp src/native/AhBiSysRestore.cpp src/native/AhBiGpuOpt.cpp src/native/AhBiAutoRun.cpp !RES_PARAM! -o ahbiyout_core.exe -ladvapi32 -lnetapi32 -luser32 -lshell32 -luuid -lwinmm -lavrt -lole32 -lws2_32 -liphlpapi -lshlwapi -lpsapi -lpowrprof -ldxgi -lversion"
goto COMPILER_DECISION

:USE_CLANG
echo [STATUS] Clang C++ compiler (clang++) detected.
set COMPILER_FOUND=1
if exist "src/services/ahbiyout_core.rc" (
  llvm-rc src/services/ahbiyout_core.rc /fo ahbiyout_core.res >nul 2>&1 || windres src/services/ahbiyout_core.rc -O coff -o ahbiyout_core.res >nul 2>&1
)
set "RES_PARAM="
if exist "ahbiyout_core.res" set "RES_PARAM=ahbiyout_core.res"
set "BUILD_CMD=clang++ -O2 -std=c++17 src/services/ahbiyout-core.cpp src/native/AhBiTimerOpt.cpp src/native/AhBiShareAcl.cpp src/native/AhBiHiveMount.cpp src/native/AhBiDiskRaw.cpp src/native/AhBiVssLite.cpp src/native/AhBiNetFast.cpp src/native/AhBiAccountSam.cpp src/native/AhBiBcdBoot.cpp src/native/AhBiMemPurge.cpp src/native/AhBiFileUnlock.cpp src/native/AhBiCpuTopology.cpp src/native/AhBiScmOpt.cpp src/native/AhBiEvtClean.cpp src/native/AhBiAudioOpt.cpp src/native/AhBiSysRestore.cpp src/native/AhBiGpuOpt.cpp src/native/AhBiAutoRun.cpp !RES_PARAM! -o ahbiyout_core.exe -ladvapi32 -lnetapi32 -luser32 -lshell32 -luuid -lwinmm -lavrt -lole32 -lws2_32 -liphlpapi -lshlwapi -lpsapi -lpowrprof -ldxgi -lversion"
goto COMPILER_DECISION

:COMPILER_DECISION
echo.
echo [2] Compiling C++ Native Sidecar...
echo -----------------------------------------------------------------------
echo [RUNNING] !BUILD_CMD!
cmd /c !BUILD_CMD!

if %ERRORLEVEL% EQU 0 echo [SUCCESS] C++ native sidecar 'ahbiyout_core.exe' built successfully.
if %ERRORLEVEL% NEQ 0 echo [WARNING] C++ Native compilation returned non-zero code. Continuing with existing binary if available.

if not exist "bin" mkdir bin
if exist "ahbiyout_core.exe" copy /Y ahbiyout_core.exe bin\ahbiyout_core.exe >nul

if not exist "src-tauri" goto NODE_STEPS
if not exist "src-tauri\bin" mkdir src-tauri\bin
if exist "ahbiyout_core.exe" copy /Y ahbiyout_core.exe src-tauri\bin\ahbiyout_core.exe >nul
if exist "ahbiyout_core.exe" copy /Y ahbiyout_core.exe src-tauri\bin\ahbiyout_core_x86_64-pc-windows-msvc.exe >nul
if exist "ahbiyout_core.exe" echo [INFO] Distributed Tauri Target Sidecar.
goto NODE_STEPS

:NODE_STEPS
echo.
echo [3] Resolving Frontend Package Dependencies...
echo -----------------------------------------------------------------------

where npm >nul 2>&1
if %ERRORLEVEL% EQU 0 goto NPM_INSTALLED_OK
echo [ERROR] Node.js or npm is not installed or not present in system PATH.
goto MENU_RETURN_PAUSE

:NPM_INSTALLED_OK

echo.
echo [*] STEP 0: Configure local server port...
set "PORT_INPUT="
set /p PORT_INPUT="Enter Port Number (Default: 3000): "
if not defined PORT_INPUT set "PORT_INPUT=3000"
echo [OK] Port selected: !PORT_INPUT!
echo.

echo [*] Restoring environment-specific packages...
call npm install
if %ERRORLEVEL% NEQ 0 echo [WARNING] npm install reported warnings or minor issues. Continuing...

echo.
echo Rebuilding React frontend with Port: !PORT_INPUT!...
set "VITE_PORT=!PORT_INPUT!"
call npm run build
if %ERRORLEVEL% EQU 0 goto VITE_STAGE_OK
echo [ERROR] Vite build stage failed to build assets.
goto MENU_RETURN_PAUSE

:VITE_STAGE_OK
goto MENU

:MENU
echo.
echo =======================================================================
echo           AHBI_OS_INSTALL_DATE - EXECUTABLE BUILD GENERATOR
echo =======================================================================
echo  [1] Compile Windows Installer Setup (build_installer.bat)
echo      - Packages AhBi_OS_Install_Date-Setup-!PATCH_VERSION!.exe
echo.
echo  [2] Build Standalone Executable (build_tauri_modules.bat)
echo      - Single Standalone Executable: AhBi_OS_Install_Date.exe
echo.
echo  [3] Build C++ Native Engine Sidecar (build_cpp.bat)
echo      - High-privilege administrative backend binary (ahbiyout_core.exe)
echo.
echo  [4] Build React / Vite Frontend Assets (build_web.bat)
echo      - Production asset bundling to dist\ directory
echo.
echo  [5] Build All Artifacts (Master Multi-Part: build_all.bat)
echo      - Coordinated 4-stage build: C++ -> Web -> Standalone -> Installer
echo.
echo  [6] Exit Build Suite
echo =======================================================================
set "TARGET_CHOICE="
set /p TARGET_CHOICE="Enter selection [1-6]: "

if "%TARGET_CHOICE%"=="1" goto COMPILE_SETUP
if "!TARGET_CHOICE!"=="1" goto COMPILE_SETUP
if "%TARGET_CHOICE%"=="2" goto RUN_TAURI_STANDALONE
if "!TARGET_CHOICE!"=="2" goto RUN_TAURI_STANDALONE
if "%TARGET_CHOICE%"=="3" goto BUILD_CPP_ONLY
if "!TARGET_CHOICE!"=="3" goto BUILD_CPP_ONLY
if "%TARGET_CHOICE%"=="4" goto BUILD_WEB_ONLY
if "!TARGET_CHOICE!"=="4" goto BUILD_WEB_ONLY
if "%TARGET_CHOICE%"=="5" goto RUN_ALL_TARGETS
if "!TARGET_CHOICE!"=="5" goto RUN_ALL_TARGETS
if "%TARGET_CHOICE%"=="6" goto END
if "!TARGET_CHOICE!"=="6" goto END
echo [INVALID] Invalid response. Please select 1, 2, 3, 4, 5, or 6.
goto MENU

:BUILD_CPP_ONLY
echo.
echo =======================================================================
echo     [PART 1] ROUTING TO C++ NATIVE ENGINE BUILDER (build_cpp.bat)
echo =======================================================================
set "BUILD_CALLER=MASTER"
call build_cpp.bat
set "BUILD_CALLER="
echo.
echo Press any key to return to the Main Menu...
pause
goto MENU

:BUILD_WEB_ONLY
echo.
echo =======================================================================
echo     [PART 2] ROUTING TO FRONTEND WEB BUNDLER (build_web.bat)
echo =======================================================================
set "BUILD_CALLER=MASTER"
call build_web.bat
set "BUILD_CALLER="
echo.
echo Press any key to return to the Main Menu...
pause
goto MENU

:COMPILE_SETUP
echo.
echo =======================================================================
echo     [PART 4] ROUTING TO INSTALLER PACKAGER (build_installer.bat)
echo =======================================================================
set "BUILD_CALLER=MASTER"
call build_installer.bat
set "BUILD_CALLER="
echo.
echo Press any key to return to the Main Menu...
pause
goto MENU

:RUN_ALL_TARGETS
echo.
echo =======================================================================
echo     [MASTER] ROUTING TO COMPLETE MULTI-PART PIPELINE (build_all.bat)
echo =======================================================================
set "BUILD_CALLER=MASTER"
call build_all.bat
set "BUILD_CALLER="
echo.
echo Press any key to return to the Main Menu...
pause
goto MENU

:MENU_RETURN_PAUSE
echo.
echo =======================================================================
echo [NOTICE] An error occurred in this step. Window will remain open.
echo =======================================================================
echo Press any key to return to the Main Menu...
pause
goto MENU

:RUN_TAURI_STANDALONE
echo.
echo =======================================================================
echo     LAUNCHING STANDALONE BUILDER (AhBi_OS_Install_Date.exe)
echo =======================================================================
set "USE_CARGO=0"
if exist "%USERPROFILE%\.cargo\bin\cargo.exe" set "PATH=%USERPROFILE%\.cargo\bin;!PATH!"
if defined CARGO_HOME if exist "%CARGO_HOME%\bin\cargo.exe" set "PATH=%CARGO_HOME%\bin;!PATH!"
if exist "C:\Users\%USERNAME%\.cargo\bin\cargo.exe" set "PATH=C:\Users\%USERNAME%\.cargo\bin;!PATH!"
if exist "%LOCALAPPDATA%\Programs\Rust\bin\cargo.exe" set "PATH=%LOCALAPPDATA%\Programs\Rust\bin;!PATH!"
if exist "C:\Rust\.cargo\bin\cargo.exe" set "PATH=C:\Rust\.cargo\bin;!PATH!"

where cargo >nul 2>&1
if %ERRORLEVEL% EQU 0 set "USE_CARGO=1"
if exist "%USERPROFILE%\.cargo\bin\cargo.exe" set "USE_CARGO=1"
if defined CARGO_HOME if exist "%CARGO_HOME%\bin\cargo.exe" set "USE_CARGO=1"
if exist "C:\Users\%USERNAME%\.cargo\bin\cargo.exe" set "USE_CARGO=1"

if "!USE_CARGO!"=="1" goto RUN_STANDALONE_TAURI

:RUN_STANDALONE_ELECTRON
echo [INFO] Rust/Cargo not detected in PATH.
echo [INFO] Running standard Node.js / Electron standalone builder...
set "BUILD_CALLER=MASTER"
call build_modules.bat
set "BUILD_CALLER="
goto STANDALONE_FINISHED

:RUN_STANDALONE_TAURI
echo [INFO] Rust/Cargo detected. Running ultra-lightweight Tauri builder...
set "BUILD_CALLER=MASTER"
call build_tauri_modules.bat
set "BUILD_CALLER="
if %ERRORLEVEL% EQU 0 goto STANDALONE_FINISHED
echo [WARNING] Tauri build reported issues. Falling back to Electron builder...
goto RUN_STANDALONE_ELECTRON

:STANDALONE_FINISHED
echo.
echo =======================================================================
echo [SUCCESS] Standalone AhBi_OS_Install_Date.exe build routine finished.
echo =======================================================================
echo.
echo Press any key to return to the Main Menu...
pause
goto MENU

:END
echo.
echo =======================================================================
echo [FINISH] Automated Build Completed.
echo =======================================================================
echo Press any key to close this window...
pause
exit /b 0
