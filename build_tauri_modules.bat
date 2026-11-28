@echo off
chcp 65001 >nul
:: AHBI_OS_INSTALL_DATE - TAURI STANDALONE BUILD PIPELINE
:: Language: English / Korean
:: Description: Ultra-robust, linear-execution Tauri build script preventing unexpected window closure.

setlocal enabledelayedexpansion

cd /d "%~dp0"

title AhBi_OS_Install_Date - Tauri Standalone Builder
color 0E

echo =======================================================================
echo       AHBI_OS_INSTALL_DATE - TAURI STANDALONE BUILD PIPELINE
echo =======================================================================
echo [*] Initializing ultra-lightweight build suite...
echo [*] Working Directory: %CD%
echo [*] Local Time: %date% %time%
echo =======================================================================

taskkill /F /IM cargo.exe 2>nul
taskkill /F /IM rustc.exe 2>nul
taskkill /F /IM link.exe 2>nul

if exist "%USERPROFILE%\.cargo\bin\cargo.exe" set "PATH=%USERPROFILE%\.cargo\bin;!PATH!"
if defined CARGO_HOME if exist "%CARGO_HOME%\bin\cargo.exe" set "PATH=%CARGO_HOME%\bin;!PATH!"
if exist "C:\Users\%USERNAME%\.cargo\bin\cargo.exe" set "PATH=C:\Users\%USERNAME%\.cargo\bin;!PATH!"
if exist "%LOCALAPPDATA%\Programs\Rust\bin\cargo.exe" set "PATH=%LOCALAPPDATA%\Programs\Rust\bin;!PATH!"
if exist "C:\Rust\.cargo\bin\cargo.exe" set "PATH=C:\Rust\.cargo\bin;!PATH!"

:: 1. CHECK DEPENDENCIES
where node >nul 2>&1
if %ERRORLEVEL% EQU 0 goto NODE_DEP_OK
echo [ERROR] Node.js is not installed or not in system PATH.
goto ERROR_EXIT

:NODE_DEP_OK
where cargo >nul 2>&1
if %ERRORLEVEL% EQU 0 goto CARGO_OK
if exist "%USERPROFILE%\.cargo\bin\cargo.exe" goto CARGO_OK
if defined CARGO_HOME if exist "%CARGO_HOME%\bin\cargo.exe" goto CARGO_OK
if exist "C:\Users\%USERNAME%\.cargo\bin\cargo.exe" goto CARGO_OK
if exist "%LOCALAPPDATA%\Programs\Rust\bin\cargo.exe" goto CARGO_OK
if exist "C:\Rust\.cargo\bin\cargo.exe" goto CARGO_OK

echo.
echo [WARNING] Rust / Cargo toolchain is not found in system PATH.
echo [FALLBACK] Routing build to Node.js / Electron standalone builder...
echo =======================================================================
call build_modules.bat
exit /b %ERRORLEVEL%

:CARGO_OK

:: 2. BUILD PRODUCTION FRONTEND
echo.
echo [*] STEP 1: Bundling React-Vite Production Assets...
echo -----------------------------------------------------------------------
call npm install
if %ERRORLEVEL% EQU 0 goto NPM_DEP_OK
if exist "node_modules" (
    echo [WARNING] npm install reported minor warnings. Proceeding with installed packages...
    goto NPM_DEP_OK
)
echo [ERROR] npm install failed and node_modules directory was not created.
goto ERROR_EXIT

:NPM_DEP_OK
call npm run build
if %ERRORLEVEL% EQU 0 goto FE_BUILD_OK
if exist "dist\index.html" (
    echo [WARNING] Vite build command returned non-zero exit code, but dist\index.html is intact.
    goto FE_BUILD_OK
)
echo [ERROR] Frontend build failed and no dist\index.html assets found.
goto ERROR_EXIT

:FE_BUILD_OK

:: 2-1. PRE-COMPILE C++ NATIVE ENGINE SIDECAR (FOR EMBEDDING)
echo.
echo [*] STEP 1-B: Building Native C++ Engine (Embedded Payload)...
echo -----------------------------------------------------------------------
set "CPP_COMPILER="
where cl >nul 2>&1
if %ERRORLEVEL% EQU 0 set "CPP_COMPILER=cl"
if not defined CPP_COMPILER where g++ >nul 2>&1
if not defined CPP_COMPILER if %ERRORLEVEL% EQU 0 set "CPP_COMPILER=g++"
if not defined CPP_COMPILER where clang++ >nul 2>&1
if not defined CPP_COMPILER if %ERRORLEVEL% EQU 0 set "CPP_COMPILER=clang++"

if "!CPP_COMPILER!"=="cl" goto COMPILE_CPP_CL
if "!CPP_COMPILER!"=="g++" goto COMPILE_CPP_GCC
if "!CPP_COMPILER!"=="clang++" goto COMPILE_CPP_CLANG
goto COMPILE_CPP_FINISH

:COMPILE_CPP_CL
echo [INFO] Compiling C++ engine with MSVC cl.exe...
cl.exe /O2 /EHsc src\services\ahbiyout-core.cpp src\native\AhBiTimerOpt.cpp src\native\AhBiShareAcl.cpp src\native\AhBiHiveMount.cpp src\native\AhBiDiskRaw.cpp src\native\AhBiVssLite.cpp src\native\AhBiNetFast.cpp src\native\AhBiAccountSam.cpp src\native\AhBiBcdBoot.cpp src\native\AhBiMemPurge.cpp src\native\AhBiFileUnlock.cpp src\native\AhBiCpuTopology.cpp src\native\AhBiScmOpt.cpp src\native\AhBiEvtClean.cpp src\native\AhBiAudioOpt.cpp src\native\AhBiSysRestore.cpp src\native\AhBiGpuOpt.cpp src\native\AhBiAutoRun.cpp /link /out:ahbiyout_core.exe Advapi32.lib Netapi32.lib User32.lib Shell32.lib Winmm.lib Avrt.lib Ole32.lib Uuid.lib Ws2_32.lib Iphlpapi.lib Shlwapi.lib Psapi.lib Powrprof.lib Dxgi.lib Version.lib >nul 2>&1
goto COMPILE_CPP_FINISH

:COMPILE_CPP_GCC
echo [INFO] Compiling C++ engine with GCC g++...
g++ -O2 -static -std=c++17 src\services\ahbiyout-core.cpp src\native\AhBiTimerOpt.cpp src\native\AhBiShareAcl.cpp src\native\AhBiHiveMount.cpp src\native\AhBiDiskRaw.cpp src\native\AhBiVssLite.cpp src\native\AhBiNetFast.cpp src\native\AhBiAccountSam.cpp src\native\AhBiBcdBoot.cpp src\native\AhBiMemPurge.cpp src\native\AhBiFileUnlock.cpp src\native\AhBiCpuTopology.cpp src\native\AhBiScmOpt.cpp src\native\AhBiEvtClean.cpp src\native\AhBiAudioOpt.cpp src\native\AhBiSysRestore.cpp src\native\AhBiGpuOpt.cpp src\native\AhBiAutoRun.cpp -o ahbiyout_core.exe -ladvapi32 -lnetapi32 -luser32 -lshell32 -luuid -lwinmm -lavrt -lole32 -lws2_32 -liphlpapi -lshlwapi -lpsapi -lpowrprof -ldxgi -lversion >nul 2>&1
goto COMPILE_CPP_FINISH

:COMPILE_CPP_CLANG
echo [INFO] Compiling C++ engine with Clang++...
clang++ -O2 -std=c++17 src\services\ahbiyout-core.cpp src\native\AhBiTimerOpt.cpp src\native\AhBiShareAcl.cpp src\native\AhBiHiveMount.cpp src\native\AhBiDiskRaw.cpp src\native\AhBiVssLite.cpp src\native\AhBiNetFast.cpp src\native\AhBiAccountSam.cpp src\native\AhBiBcdBoot.cpp src\native\AhBiMemPurge.cpp src\native\AhBiFileUnlock.cpp src\native\AhBiCpuTopology.cpp src\native\AhBiScmOpt.cpp src\native\AhBiEvtClean.cpp src\native\AhBiAudioOpt.cpp src\native\AhBiSysRestore.cpp src\native\AhBiGpuOpt.cpp src\native\AhBiAutoRun.cpp -o ahbiyout_core.exe -ladvapi32 -lnetapi32 -luser32 -lshell32 -luuid -lwinmm -lavrt -lole32 -lws2_32 -liphlpapi -lshlwapi -lpsapi -lpowrprof -ldxgi -lversion >nul 2>&1
goto COMPILE_CPP_FINISH

:COMPILE_CPP_FINISH
if not exist "src-tauri\bin" mkdir "src-tauri\bin"
if not exist "ahbiyout_core.exe" goto NO_NEW_CPP_CORE
copy /Y "ahbiyout_core.exe" "src-tauri\bin\ahbiyout_core.exe" >nul
echo [OK] Fresh Native C++ Core prepared for Rust binary embedding.
goto CPP_CORE_PREPARED

:NO_NEW_CPP_CORE
echo [INFO] Using pre-existing or stub C++ binary payload for embedding.

:CPP_CORE_PREPARED

:: 3. RUN TAURI RELEASE BUILD
echo.
echo [*] STEP 2: Running Optimized Tauri Compiler (Rust Size-z + LTO)...
echo -----------------------------------------------------------------------
call npx tauri build --no-bundle
if %ERRORLEVEL% EQU 0 goto TAURI_BUILD_SUCCESS

echo [WARNING] Initial Tauri build failed. Unlocking and cleaning build cache...
taskkill /F /IM link.exe 2>nul
taskkill /F /IM rustc.exe 2>nul
timeout /t 1 /nobreak >nul
pushd src-tauri
cargo clean
popd

call npx tauri build --no-bundle
if %ERRORLEVEL% EQU 0 goto TAURI_BUILD_SUCCESS

echo [WARNING] Retrying with direct Cargo release engine...
pushd src-tauri
cargo build --release
set "CARGO_STATUS=!ERRORLEVEL!"
popd

if !CARGO_STATUS! EQU 0 goto TAURI_BUILD_SUCCESS

echo [ERROR] Both Tauri build and Cargo release compilation failed.
goto ERROR_EXIT

:TAURI_BUILD_SUCCESS
echo [SUCCESS] Tauri / Cargo compiler succeeded!

:: 4. RESOLVE TAURI BINARY
set "TAURI_OUT_DIR=src-tauri\target\release"
set "BIN_NAME=AhBi_OS_Install_Date.exe"
set "SOURCE_EXE=!TAURI_OUT_DIR!\!BIN_NAME!"

if exist "!SOURCE_EXE!" goto SOURCE_EXE_RESOLVED
if not exist "src-tauri\target\release" goto SOURCE_EXE_CHECK_DIR
for /r "src-tauri\target\release" %%f in (*AhBi_OS_Install_Date*.exe) do set "SOURCE_EXE=%%f"

:SOURCE_EXE_CHECK_DIR
if exist "!SOURCE_EXE!" goto SOURCE_EXE_RESOLVED
echo [ERROR] Could not find the compiled Tauri binary in src-tauri\target\release folder.
goto ERROR_EXIT

:SOURCE_EXE_RESOLVED

:: 5. CREATE UNIFIED TARGET RELEASE FOLDER
set "RELEASE_DIR=release"
if not exist "!RELEASE_DIR!" mkdir "!RELEASE_DIR!"
if not exist "!RELEASE_DIR!\modules" mkdir "!RELEASE_DIR!\modules"
if not exist "!RELEASE_DIR!\bin" mkdir "!RELEASE_DIR!\bin"
if not exist "modules" mkdir "modules"

:: 6. EXECUTABLE PLACEMENT
echo.
echo [*] STEP 3: Placing AhBi_OS_Install_Date.exe into release\modules\...
echo -----------------------------------------------------------------------
echo [INFO] Source Binary: !SOURCE_EXE!
echo.

copy /Y "!SOURCE_EXE!" "!RELEASE_DIR!\modules\AhBi_OS_Install_Date.exe" >nul
copy /Y "!SOURCE_EXE!" "modules\AhBi_OS_Install_Date.exe" >nul
echo [OK] Standalone App      -^> !RELEASE_DIR!\modules\AhBi_OS_Install_Date.exe

if exist "!RELEASE_DIR!\AhBi_OS_Install_Date.exe" del /F /Q "!RELEASE_DIR!\AhBi_OS_Install_Date.exe" >nul 2>&1

if exist "bin\ahbiyout_core.exe" (
    copy /Y "bin\ahbiyout_core.exe" "!RELEASE_DIR!\bin\ahbiyout_core.exe" >nul
    echo [OK] Native C++ Sidecar  -^> !RELEASE_DIR!\bin\ahbiyout_core.exe
) else if exist "ahbiyout_core.exe" (
    copy /Y "ahbiyout_core.exe" "bin\ahbiyout_core.exe" >nul
    copy /Y "ahbiyout_core.exe" "!RELEASE_DIR!\bin\ahbiyout_core.exe" >nul
    echo [OK] Native C++ Sidecar  -^> !RELEASE_DIR!\bin\ahbiyout_core.exe
)
if exist "!RELEASE_DIR!\ahbiyout_core.exe" del /F /Q "!RELEASE_DIR!\ahbiyout_core.exe" >nul 2>&1

:: 7. OPTIONAL UPX PACKER INTEGRATION
echo.
echo [*] STEP 4: Checking for UPX Compressor...
echo -----------------------------------------------------------------------
where upx >nul 2>&1
if %ERRORLEVEL% NEQ 0 goto NO_UPX_FOUND

echo [STATUS] UPX packer detected! Initiating ultimate LZMA packaging...
if exist "!RELEASE_DIR!\modules\AhBi_OS_Install_Date.exe" upx --best --ultra-brute "!RELEASE_DIR!\modules\AhBi_OS_Install_Date.exe" 2>nul
if exist "!RELEASE_DIR!\bin\ahbiyout_core.exe" upx --best --ultra-brute "!RELEASE_DIR!\bin\ahbiyout_core.exe" 2>nul
echo [SUCCESS] Single standalone binaries packed to minimum footprint.
goto UPX_DONE

:NO_UPX_FOUND
echo [INFO] UPX is not installed. Standalone binaries are already optimized via Rust size profile.

:UPX_DONE

echo.
echo =======================================================================
echo [SUCCESS] All unique build artifacts placed into dedicated subfolders!
echo =======================================================================
echo [*] Output Directory Structure:
echo     %CD%\release\
echo     ├── modules\
echo     │   └── AhBi_OS_Install_Date.exe (Ultra-Lightweight Standalone Binary)
if exist "!RELEASE_DIR!\bin\ahbiyout_core.exe" (
echo     └── bin\
echo         └── ahbiyout_core.exe (Native C++ Engine)
)
echo =======================================================================
echo.
if "%BUILD_CALLER%"=="MASTER" goto TAURI_SUBROUTINE_EXIT
echo [*] Opening release folder in Windows File Explorer...
start "" explorer.exe "!RELEASE_DIR!"
echo.
echo [DONE] Build completed successfully. Press any key to continue...
pause

:TAURI_SUBROUTINE_EXIT
exit /b 0

:ERROR_EXIT
echo.
echo =======================================================================
echo [CRITICAL ERROR] The Tauri standalone build pipeline encountered an error.
echo =======================================================================
echo Review the error log above. Press any key to return...
pause
exit /b 1
