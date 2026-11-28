# AHBI_OS_INSTALL_DATE - TAURI STANDALONE MODULES POWERSHELL PIPELINE
# Description: Builds and optimizes ultra-lightweight Tauri standalone binary.

$Host.UI.RawUI.WindowTitle = "AhBi_OS_Install_Date - Tauri Standalone Builder"
Clear-Host

Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host "   AHBI_OS_INSTALL_DATE - TAURI STANDALONE BUILD PIPELINE" -ForegroundColor Cyan
Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host "[*] Initializing ultra-lightweight build suite..." -ForegroundColor Yellow
Write-Host "[*] Local Time: $(Get-Date)" -ForegroundColor Yellow
Write-Host "=======================================================================" -ForegroundColor Cyan

# 1. CHECK DEPENDENCIES
if (!(Get-Command "node" -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Node.js is required to run the modular build pipeline." -ForegroundColor Red
    Read-Host "Press Enter to exit..."
    exit 1
}

if (!(Get-Command "cargo" -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Rust (Cargo) is required to compile Tauri binaries." -ForegroundColor Red
    Read-Host "Press Enter to exit..."
    exit 1
}

# 2. BUILD PRODUCTION FRONTEND
Write-Host "`n[*] STEP 1: Bundling React-Vite Production Assets..." -ForegroundColor Green
Write-Host "-----------------------------------------------------------------------" -ForegroundColor DarkGray
npm install
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] npm install failed." -ForegroundColor Red
    exit 1
}

npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Vite production build failed." -ForegroundColor Red
    exit 1
}

# 2-1. PRE-COMPILE C++ NATIVE ENGINE (FOR EMBEDDING)
Write-Host "`n[*] STEP 1-B: Building Native C++ Engine (Embedded Payload)..." -ForegroundColor Green
Write-Host "-----------------------------------------------------------------------" -ForegroundColor DarkGray
if (!(Test-Path "src-tauri\bin")) {
    New-Item -ItemType Directory -Path "src-tauri\bin" -Force | Out-Null
}

$cppSources = @(
    "src\services\ahbiyout-core.cpp",
    "src\native\AhBiTimerOpt.cpp",
    "src\native\AhBiShareAcl.cpp",
    "src\native\AhBiHiveMount.cpp",
    "src\native\AhBiDiskRaw.cpp",
    "src\native\AhBiVssLite.cpp",
    "src\native\AhBiNetFast.cpp",
    "src\native\AhBiAccountSam.cpp",
    "src\native\AhBiBcdBoot.cpp",
    "src\native\AhBiMemPurge.cpp",
    "src\native\AhBiFileUnlock.cpp",
    "src\native\AhBiCpuTopology.cpp",
    "src\native\AhBiScmOpt.cpp",
    "src\native\AhBiEvtClean.cpp",
    "src\native\AhBiAudioOpt.cpp",
    "src\native\AhBiSysRestore.cpp",
    "src\native\AhBiGpuOpt.cpp",
    "src\native\AhBiAutoRun.cpp"
)

if (Get-Command "cl.exe" -ErrorAction SilentlyContinue) {
    Write-Host "[INFO] Compiling with MSVC cl.exe..." -ForegroundColor Blue
    & cl.exe /O2 /EHsc @cppSources /link /out:ahbiyout_core.exe Advapi32.lib Netapi32.lib User32.lib Shell32.lib Winmm.lib Avrt.lib Ole32.lib Uuid.lib Ws2_32.lib Iphlpapi.lib Shlwapi.lib Psapi.lib Powrprof.lib Dxgi.lib Version.lib *>$null
} elseif (Get-Command "g++" -ErrorAction SilentlyContinue) {
    Write-Host "[INFO] Compiling with GCC g++..." -ForegroundColor Blue
    & g++ -O2 -static -std=c++17 @cppSources -o ahbiyout_core.exe -ladvapi32 -lnetapi32 -luser32 -lshell32 -luuid -lwinmm -lavrt -lole32 -lws2_32 -liphlpapi -lshlwapi -lpsapi -lpowrprof -ldxgi -lversion *>$null
} elseif (Get-Command "clang++" -ErrorAction SilentlyContinue) {
    Write-Host "[INFO] Compiling with Clang++..." -ForegroundColor Blue
    & clang++ -O2 -std=c++17 @cppSources -o ahbiyout_core.exe -ladvapi32 -lnetapi32 -luser32 -lshell32 -luuid -lwinmm -lavrt -lole32 -lws2_32 -liphlpapi -lshlwapi -lpsapi -lpowrprof -ldxgi -lversion *>$null
}

if (Test-Path "ahbiyout_core.exe") {
    Copy-Item "ahbiyout_core.exe" "src-tauri\bin\ahbiyout_core.exe" -Force
    Write-Host "[OK] Fresh Native C++ Core prepared for Rust binary embedding." -ForegroundColor Green
} else {
    Write-Host "[INFO] Using pre-existing or stub C++ binary payload for embedding." -ForegroundColor Yellow
}

# 3. RUN TAURI RELEASE BUILD
Write-Host "`n[*] STEP 2: Running Optimized Tauri Compiler (Rust Size-z + LTO)..." -ForegroundColor Green
Write-Host "-----------------------------------------------------------------------" -ForegroundColor DarkGray
npx tauri build --no-bundle
if ($LASTEXITCODE -ne 0) {
    Write-Host "[WARNING] Initial Tauri build failed. Cleaning stale Cargo cache and retrying..." -ForegroundColor Yellow
    Push-Location "src-tauri"
    cargo clean
    Pop-Location
    npx tauri build --no-bundle
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[WARNING] Retrying with direct Cargo release engine..." -ForegroundColor Yellow
        Push-Location "src-tauri"
        cargo build --release
        $cargoCode = $LASTEXITCODE
        Pop-Location
        if ($cargoCode -ne 0) {
            Write-Host "[ERROR] Both Tauri build and clean Cargo build failed." -ForegroundColor Red
            exit 1
        }
    }
}

# 4. RESOLVE TAURI BINARY
$tauriOutDir = "src-tauri\target\release"
$binName = "AhBi_OS_Install_Date.exe"
$sourceExe = Join-Path $tauriOutDir $binName

if (!(Test-Path $sourceExe)) {
    $found = Get-ChildItem -Path "src-tauri\target\release" -Filter "*AhBi_OS_Install_Date*.exe" -Recurse | Select-Object -First 1
    if ($found) {
        $sourceExe = $found.FullName
    }
}

if (!(Test-Path $sourceExe)) {
    Write-Host "[ERROR] Could not find the compiled Tauri binary in target release folder." -ForegroundColor Red
    exit 1
}

# 5. CREATE UNIFIED TARGET RELEASE FOLDER
$releaseDir = "release"
if (!(Test-Path $releaseDir)) {
    New-Item -ItemType Directory -Path $releaseDir -Force | Out-Null
}

# 6. EXECUTABLE PLACEMENT
Write-Host "`n[*] STEP 3: Placing Unique Binaries into Dedicated Subfolders..." -ForegroundColor Green
Write-Host "-----------------------------------------------------------------------" -ForegroundColor DarkGray
Write-Host "[INFO] Source Binary: $sourceExe" -ForegroundColor Blue

$modulesDir = Join-Path $releaseDir "modules"
$binDir = Join-Path $releaseDir "bin"
if (!(Test-Path $modulesDir)) { New-Item -ItemType Directory -Path $modulesDir -Force | Out-Null }
if (!(Test-Path $binDir)) { New-Item -ItemType Directory -Path $binDir -Force | Out-Null }
if (!(Test-Path "modules")) { New-Item -ItemType Directory -Path "modules" -Force | Out-Null }

$standaloneModExe = Join-Path $modulesDir "AhBi_OS_Install_Date.exe"
$sidecarBinExe = Join-Path $binDir "ahbiyout_core.exe"

Copy-Item $sourceExe $standaloneModExe -Force
Copy-Item $sourceExe "modules\AhBi_OS_Install_Date.exe" -Force
Write-Host "[OK] Standalone App      -> $standaloneModExe" -ForegroundColor Cyan

$rootStandalone = Join-Path $releaseDir "AhBi_OS_Install_Date.exe"
$rootCore = Join-Path $releaseDir "ahbiyout_core.exe"
if (Test-Path $rootStandalone) { Remove-Item $rootStandalone -Force }
if (Test-Path $rootCore) { Remove-Item $rootCore -Force }

if (Test-Path "bin\ahbiyout_core.exe") {
    Copy-Item "bin\ahbiyout_core.exe" $sidecarBinExe -Force
    Write-Host "[OK] Native C++ Sidecar  -> $sidecarBinExe" -ForegroundColor Yellow
} elseif (Test-Path "ahbiyout_core.exe") {
    Copy-Item "ahbiyout_core.exe" $sidecarBinExe -Force
    Write-Host "[OK] Native C++ Sidecar  -> $sidecarBinExe" -ForegroundColor Yellow
}

# 7. OPTIONAL UPX PACKER INTEGRATION
Write-Host "`n[*] STEP 4: Checking for UPX Compressor..." -ForegroundColor Green
Write-Host "-----------------------------------------------------------------------" -ForegroundColor DarkGray
if (Get-Command "upx" -ErrorAction SilentlyContinue) {
    Write-Host "[STATUS] UPX packer detected! Initiating ultimate LZMA packaging..." -ForegroundColor Yellow
    if (Test-Path $standaloneModExe) { upx --best --ultra-brute $standaloneModExe }
    if (Test-Path $sidecarBinExe) { upx --best --ultra-brute $sidecarBinExe }
    Write-Host "[SUCCESS] Single binaries packed to minimum footprint." -ForegroundColor Green
} else {
    Write-Host "[INFO] UPX is not installed. Standalone binaries are already optimized via Rust size profile." -ForegroundColor Blue
}

Write-Host "`n=======================================================================" -ForegroundColor Cyan
Write-Host "[SUCCESS] Unique build artifacts placed in dedicated subfolders!" -ForegroundColor Green
Write-Host "=======================================================================" -ForegroundColor Cyan
$fullPath = (Get-Item $releaseDir).FullName
Write-Host "[*] Output Directory: $fullPath" -ForegroundColor Yellow
Write-Host "    ├── modules\AhBi_OS_Install_Date.exe" -ForegroundColor Cyan
if (Test-Path $sidecarBinExe) {
    Write-Host "    └── bin\ahbiyout_core.exe" -ForegroundColor Yellow
}
Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "[*] Opening release folder in Windows File Explorer..." -ForegroundColor Green
Start-Process "explorer.exe" -ArgumentList $releaseDir

Read-Host "Press Enter to exit..."
