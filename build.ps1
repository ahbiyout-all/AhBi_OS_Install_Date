# AHBI_OS_INSTALL_DATE - AUTOMATIC POWERSHELL BUILD SCRIPT FOR WINDOWS
# Language: English
# Description: Automated PowerShell module to compile C++ native sidecar, resolve Node dependencies, and pack application assets.

$ErrorActionPreference = "Stop"

Clear-Host
Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host "         AHBI_OS_INSTALL_DATE - POWERSHELL DISPATCH BUILD SUITE        " -ForegroundColor Cyan
Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host "[*] Initializing build environment..." -ForegroundColor White
Write-Host "[*] Local Time: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" -ForegroundColor White
Write-Host "=======================================================================" -ForegroundColor Cyan

try {
    # 1. SCAN COMPILERS
    Write-Host ""
    Write-Host "[1] Scanning for C++ compilers..." -ForegroundColor Yellow
    Write-Host "-----------------------------------------------------------------------" -ForegroundColor Gray

    $compilerFound = $false
    $buildCommand = ""
    $cppSources = "src/services/ahbiyout-core.cpp src/native/AhBiTimerOpt.cpp src/native/AhBiShareAcl.cpp src/native/AhBiHiveMount.cpp src/native/AhBiDiskRaw.cpp src/native/AhBiVssLite.cpp src/native/AhBiNetFast.cpp src/native/AhBiAccountSam.cpp src/native/AhBiBcdBoot.cpp src/native/AhBiMemPurge.cpp src/native/AhBiFileUnlock.cpp src/native/AhBiCpuTopology.cpp src/native/AhBiScmOpt.cpp src/native/AhBiEvtClean.cpp src/native/AhBiAudioOpt.cpp src/native/AhBiSysRestore.cpp src/native/AhBiGpuOpt.cpp src/native/AhBiAutoRun.cpp"

    $clPath = Get-Command cl -ErrorAction SilentlyContinue
    if ($clPath) {
        Write-Host "[FOUND] MSVC Compiler (cl.exe) detected: $clPath" -ForegroundColor Green
        $compilerFound = $true
        $buildCommand = "cl.exe /O2 /EHsc $cppSources /link /out:ahbiyout_core.exe Advapi32.lib Netapi32.lib User32.lib Shell32.lib Winmm.lib Avrt.lib Ole32.lib Uuid.lib Ws2_32.lib Iphlpapi.lib Shlwapi.lib Psapi.lib Powrprof.lib Dxgi.lib Version.lib"
    }
    elseif (Get-Command g++ -ErrorAction SilentlyContinue) {
        Write-Host "[FOUND] MinGW / GNU C++ (g++) detected." -ForegroundColor Green
        $compilerFound = $true
        $buildCommand = "g++ -O2 -static -std=c++17 $cppSources -o ahbiyout_core.exe -ladvapi32 -lnetapi32 -luser32 -lshell32 -luuid -lwinmm -lavrt -lole32 -lws2_32 -liphlpapi -lshlwapi -lpsapi -lpowrprof -ldxgi -lversion"
    }
    elseif (Get-Command clang++ -ErrorAction SilentlyContinue) {
        Write-Host "[FOUND] Clang compiler (clang++) detected." -ForegroundColor Green
        $compilerFound = $true
        $buildCommand = "clang++ -O2 -std=c++17 $cppSources -o ahbiyout_core.exe -ladvapi32 -lnetapi32 -luser32 -lshell32 -luuid -lwinmm -lavrt -lole32 -lws2_32 -liphlpapi -lshlwapi -lpsapi -lpowrprof -ldxgi -lversion"
    }

    if (-not $compilerFound) {
        Write-Host "[WARNING] No native C++ compiler (cl.exe, g++, clang++) found." -ForegroundColor Yellow
        Write-Host "          Run under VS Developer Command Prompt or MinGW to compile native binary." -ForegroundColor DarkGray
    } else {
        Write-Host ""
        Write-Host "[2] Compiling C++ Native Sidecar..." -ForegroundColor Yellow
        Write-Host "-----------------------------------------------------------------------" -ForegroundColor Gray
        Write-Host "[RUNNING] $buildCommand" -ForegroundColor Blue
        
        Invoke-Expression $buildCommand
        Write-Host "[SUCCESS] Native Sidecar 'ahbiyout_core.exe' build completed!" -ForegroundColor Green
        
        if (-not (Test-Path "bin")) { New-Item -ItemType Directory -Path "bin" | Out-Null }
        Copy-Item -Path "ahbiyout_core.exe" -Destination "bin\ahbiyout_core.exe" -Force
        
        if (Test-Path "src-tauri") {
            if (-not (Test-Path "src-tauri\bin")) { New-Item -ItemType Directory -Path "src-tauri\bin" | Out-Null }
            Copy-Item -Path "ahbiyout_core.exe" -Destination "src-tauri\bin\ahbiyout_core.exe" -Force
            Copy-Item -Path "ahbiyout_core.exe" -Destination "src-tauri\bin\ahbiyout_core_x86_64-pc-windows-msvc.exe" -Force
            Write-Host "[INFO] Tauri Sidecar target distributed." -ForegroundColor Gray
        }
    }

    # 2. RUN NODE PIPELINES
    Write-Host ""
    Write-Host "[3] Resolving Node.js Frontend Pipeline..." -ForegroundColor Yellow
    Write-Host "-----------------------------------------------------------------------" -ForegroundColor Gray

    if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
        Write-Host "[ERROR] npm utility not detected in PATH. Aborting frontend pipeline." -ForegroundColor Red
        throw "npm command could not be resolved."
    }

    Write-Host ""
    Write-Host "[*] STEP 0: Configure local server / communication port..." -ForegroundColor Cyan
    $portInput = Read-Host "Enter Port Number (Default: 3000)"
    if ([string]::IsNullOrWhiteSpace($portInput)) { $portInput = "3000" }
    Write-Host "[OK] Custom port selected: $portInput" -ForegroundColor Green
    Write-Host ""

    Write-Host "[*] Restoring environment-specific packages..." -ForegroundColor White
    npm install

    Write-Host "Rebuilding React frontend with Port: $portInput..." -ForegroundColor White
    $env:VITE_PORT = $portInput
    npm run build

    # 3. INTERACTIVE CHOOSE TARGET MODULE
    while ($true) {
        Write-Host ""
        Write-Host "=======================================================================" -ForegroundColor Cyan
        Write-Host "                     CHOOSE TESTING / PACKAGING TARGET MODE            " -ForegroundColor Cyan
        Write-Host "=======================================================================" -ForegroundColor Cyan
        Write-Host "  [1] Launch Local Vite Web Server" -ForegroundColor Gray
        Write-Host "  [2] Build and Launch Dedicated Electron App" -ForegroundColor Gray
        Write-Host "  [3] Build and Execute Tauri Desktop Core" -ForegroundColor Gray
        Write-Host "  [4] Compile Windows Installer Setup (AhBi_OS_Install_Date-Setup.exe)" -ForegroundColor Gray
        Write-Host "  [5] Done / Exit Build Suite" -ForegroundColor Gray
        Write-Host "  [6] Build and Run All Targets" -ForegroundColor Gray
        Write-Host "  [7] Build Ultra-Lightweight Standalone Tauri Binary (z-Size Opt)" -ForegroundColor Gray
        Write-Host "=======================================================================" -ForegroundColor Cyan

        $selection = Read-Host "Enter selection [1-7]"

        switch ($selection) {
            "1" {
                $defaultPort = if ($portInput) { $portInput } else { "3000" }
                $portVal = Read-Host "Enter web server port number [Default: $defaultPort]"
                if ([string]::IsNullOrWhiteSpace($portVal)) { $portVal = $defaultPort }
                Write-Host "[*] Starting dev server on Port $portVal..." -ForegroundColor Cyan
                $env:VITE_PORT = $portVal
                npm run dev -- --port $portVal
                break
            }
            "2" {
                Write-Host "[*] Packaging and launching Electron..." -ForegroundColor Cyan
                if ($portInput) { $env:VITE_PORT = $portInput }
                npm run start
                break
            }
            "3" {
                Write-Host "[*] Powering up Tauri app..." -ForegroundColor Cyan
                if ($portInput) { $env:VITE_PORT = $portInput }
                npm run tauri dev
                break
            }
            "4" {
                Write-Host "[*] Triggering Electron Setup Compiler (NSIS Installer EXE)..." -ForegroundColor Cyan
                if ($portInput) { $env:VITE_PORT = $portInput }
                npm run electron:build
                Write-Host ""
                Write-Host "=======================================================================" -ForegroundColor Green
                Write-Host "[SUCCESS] Windows Installer Setup package compiled successfully!" -ForegroundColor Green
                Write-Host "[INFO] Destination output catalog: release\" -ForegroundColor White
                Write-Host "[INFO] Setup Executable: release\AhBi_OS_Install_Date-Setup.exe" -ForegroundColor White
                Write-Host "=======================================================================" -ForegroundColor Green
                Read-Host "Press Enter to return to menu..."
            }
            "5" {
                Write-Host "[*] Exiting launcher smoothly." -ForegroundColor Green
                return
            }
            "6" {
                $defaultPort = if ($portInput) { $portInput } else { "3000" }
                $portVal = Read-Host "Enter web server port for background Vite [Default: $defaultPort]"
                if ([string]::IsNullOrWhiteSpace($portVal)) { $portVal = $defaultPort }
                
                Write-Host "[*] [1/5] Launching Local Vite Web Server on Port $portVal..." -ForegroundColor White
                Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:VITE_PORT='$portVal'; npm run dev -- --port $portVal" -WindowStyle Normal
                
                Write-Host "[*] [2/5] Launching Standalone Electron..." -ForegroundColor White
                Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:VITE_PORT='$portVal'; npm run start" -WindowStyle Normal
                
                Write-Host "[*] [3/5] Launching Tauri App..." -ForegroundColor White
                Start-Process powershell -ArgumentList "-NoExit", "-Command", "`$env:VITE_PORT='$portVal'; npm run tauri dev" -WindowStyle Normal
                
                Write-Host "[*] [4/5] Triggering Windows Installer Compilation..." -ForegroundColor White
                try {
                    $env:VITE_PORT = $portVal
                    npm run electron:build
                    Write-Host "[SUCCESS] Setup Executable: release\AhBi_OS_Install_Date-Setup.exe" -ForegroundColor Green
                } catch {
                    Write-Host "[ERROR] Installer Build Subtask failed: $_" -ForegroundColor Red
                }

                Write-Host "[*] [5/5] Building Ultra-Lightweight Standalone Tauri Binary..." -ForegroundColor White
                try {
                    & .\build_tauri_modules.ps1
                } catch {
                    Write-Host "[WARNING] Standalone Tauri build encountered an error: $_" -ForegroundColor Yellow
                }

                Read-Host "Press Enter to return to menu..."
            }
            "7" {
                Write-Host "[*] Launching Tauri Ultra-Lightweight Standalone Builder Pipeline..." -ForegroundColor Cyan
                try {
                    & .\build_tauri_modules.ps1
                } catch {
                    Write-Host "[ERROR] Tauri Standalone build failed: $_" -ForegroundColor Red
                }
                Read-Host "Press Enter to return to menu..."
            }
            Default {
                Write-Host "[INVALID] Invalid response. Please choose 1-7." -ForegroundColor Yellow
            }
        }
    }

} catch {
    Write-Host ""
    Write-Host "=======================================================================" -ForegroundColor Red
    Write-Host " [CRITICAL ERROR] The build pipeline failed to execute!" -ForegroundColor Red
    Write-Host " Details: $_" -ForegroundColor DarkYellow
    Write-Host "=======================================================================" -ForegroundColor Red
}

Write-Host ""
Read-Host "Build Suite completed. Press Enter to exit"
