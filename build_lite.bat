@echo off
chcp 65001 >nul
:: AHBI_OS_INSTALL_DATE - ULTRA-LIGHTWEIGHT (LITE) BUILD SCRIPT
:: Runtime: Tauri v2 + Windows Edge WebView2 (~4-6 MB single executable)
:: Language: English / Korean

setlocal enabledelayedexpansion
cd /d "%~dp0"

title AhBi_OS_Install_Date - Lightweight (Lite) Builder
color 0B

echo =======================================================================
echo       AHBI_OS_INSTALL_DATE - ULTRA-LIGHTWEIGHT (LITE) BUILDER
echo =======================================================================
echo [*] Building compact Windows WebView2 single-file executable (~4-6 MB)...
echo [*] Local Time: %date% %time%
echo =======================================================================

:: 1. Detect version from docs/PATCH_NOTES.md
set "PATCH_VERSION="
where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 goto LITE_NO_NODE

for /f "tokens=*" %%V in ('node -e "try { const fs=require('fs'); const txt=fs.readFileSync('docs/PATCH_NOTES.md','utf8'); const m=txt.match(/v\d+\.\d+\.\d+/i); if(m && m.length>0) { console.log(m[0]); } else { console.log('v1.3.0'); } } catch(e) { console.log('v1.3.0'); }"') do set "PATCH_VERSION=%%V"
if not defined PATCH_VERSION set "PATCH_VERSION=v1.3.0"
set "CLEAN_VERSION=!PATCH_VERSION!"
if "!CLEAN_VERSION:~0,1!"=="v" set "CLEAN_VERSION=!CLEAN_VERSION:~1!"

echo [*] Synchronizing version to !PATCH_VERSION! (!CLEAN_VERSION!)...
node scripts/sync_version.js !CLEAN_VERSION!

:: 2. Verify Rust & Cargo toolchain
where cargo >nul 2>&1
if %ERRORLEVEL% EQU 0 goto LITE_CARGO_OK
echo [ERROR] Rust/Cargo toolchain is required to compile the lightweight Tauri edition.
echo         Install via https://rustup.rs/ and retry.
goto LITE_ERROR_EXIT

:LITE_CARGO_OK
:: 3. Build C++ Native Sidecar (optional, embedded when present)
if exist "bin\ahbiyout_core.exe" goto LITE_SIDECAR_READY
where cl >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [*] Compiling C++ native sidecar for Lite embedding...
    set "BUILD_CALLER=MASTER"
    call build_cpp.bat
    set "BUILD_CALLER="
)

:LITE_SIDECAR_READY
if not exist "src-tauri\bin" mkdir "src-tauri\bin"
if exist "bin\ahbiyout_core.exe" copy /Y "bin\ahbiyout_core.exe" "src-tauri\bin\ahbiyout_core.exe" >nul

:: 4. Build Vite production assets
echo [*] Building production frontend assets (dist/)...
call npm run build
if %ERRORLEVEL% NEQ 0 goto LITE_ERROR_EXIT

:: 5. Compile size-optimized Tauri standalone binary
echo [*] Compiling size-optimized Tauri Lite binary (opt-level=z, LTO, stripped)...
call npx tauri build --no-bundle
if %ERRORLEVEL% NEQ 0 goto LITE_ERROR_EXIT

if not exist "src-tauri\target\release\AhBi_OS_Install_Date.exe" (
    echo [ERROR] Expected Lite binary not found at src-tauri\target\release\AhBi_OS_Install_Date.exe
    goto LITE_ERROR_EXIT
)

if not exist "release" mkdir "release"
if not exist "release\lite" mkdir "release\lite"
copy /Y "src-tauri\target\release\AhBi_OS_Install_Date.exe" "release\lite\AhBi_OS_Install_Date-Lite-!PATCH_VERSION!.exe" >nul

for %%A in ("release\lite\AhBi_OS_Install_Date-Lite-!PATCH_VERSION!.exe") do set "LITE_BYTES=%%~zA"
echo.
echo =======================================================================
echo [SUCCESS] Lightweight Lite Edition Built Successfully!
echo =======================================================================
echo [*] Output File: release\lite\AhBi_OS_Install_Date-Lite-!PATCH_VERSION!.exe
echo [*] File Size:   !LITE_BYTES! bytes
echo =======================================================================
if "%BUILD_CALLER%"=="MASTER" exit /b 0
echo Press any key to exit...
pause
exit /b 0

:LITE_NO_NODE
echo [ERROR] Node.js is required to build the frontend bundle.
:LITE_ERROR_EXIT
echo.
echo =======================================================================
echo [ERROR] Lightweight Lite build encountered an error.
echo =======================================================================
if "%BUILD_CALLER%"=="MASTER" exit /b 1
echo Press any key to exit...
pause
exit /b 1
