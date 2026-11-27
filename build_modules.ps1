# AHBIYOUT HELPER - STANDALONE ALL-IN-ONE MODULE POWERSHELL BUILDER
# Description: Builds AhBiYout_AllInOne.exe standalone master suite.

Set-Location $PSScriptRoot

$Host.UI.RawUI.WindowTitle = "AhBiYout Helper - All-In-One Builder"
Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host "    AHBIYOUT HELPER - ALL-IN-ONE STANDALONE POWERSHELL BUILDER" -ForegroundColor Cyan
Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host "[*] Initializing Standalone Master Suite (AhBiYout_AllInOne.exe)..." -ForegroundColor Yellow
Write-Host "[*] Working Directory: $PSScriptRoot" -ForegroundColor Yellow
Write-Host "[*] Local Time: $(Get-Date)" -ForegroundColor Yellow
Write-Host "=======================================================================" -ForegroundColor Cyan

if (!(Get-Command "node" -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Node.js is required to run the modular build pipeline." -ForegroundColor Red
    Read-Host "Press Enter to exit..."
    exit 1
}

$releaseDir = Join-Path $PSScriptRoot "release"
$releaseModulesDir = Join-Path $PSScriptRoot "release\modules"
$modulesDir = Join-Path $PSScriptRoot "modules"

if (!(Test-Path $releaseDir)) { New-Item -ItemType Directory -Path $releaseDir -Force | Out-Null }
if (!(Test-Path $releaseModulesDir)) { New-Item -ItemType Directory -Path $releaseModulesDir -Force | Out-Null }
if (!(Test-Path $modulesDir)) { New-Item -ItemType Directory -Path $modulesDir -Force | Out-Null }

Write-Host "`n[*] Resolving dependencies and building production assets..." -ForegroundColor Green
npm run build
if ($LASTEXITCODE -ne 0) { Write-Host "[ERROR] Production build failed." -ForegroundColor Red; exit 1 }

Write-Host "`n[*] Packaging AhBiYout_AllInOne.exe (All-in-One Full Master Suite)..." -ForegroundColor Green
if (Test-Path "build-config-allinone.json") {
    npx electron-builder --config build-config-allinone.json
    $subPath = Join-Path $releaseModulesDir "allinone\AhBiYout_AllInOne.exe"
    $dest1 = Join-Path $releaseDir "AhBiYout_AllInOne.exe"
    $dest2 = Join-Path $releaseModulesDir "AhBiYout_AllInOne.exe"
    $dest3 = Join-Path $modulesDir "AhBiYout_AllInOne.exe"

    if (Test-Path $subPath) {
        Copy-Item $subPath $dest1 -Force
        Copy-Item $subPath $dest2 -Force
        Copy-Item $subPath $dest3 -Force
        Write-Host "[OK] AhBiYout_AllInOne.exe generated successfully!" -ForegroundColor Cyan
    } elseif (Test-Path $dest2) {
        Copy-Item $dest2 $dest1 -Force
        Copy-Item $dest2 $dest3 -Force
        Write-Host "[OK] AhBiYout_AllInOne.exe generated successfully!" -ForegroundColor Cyan
    }
} else {
    Write-Host "[ERROR] build-config-allinone.json not found." -ForegroundColor Red
}

Write-Host "`n=======================================================================" -ForegroundColor Cyan
Write-Host "[BUILD COMPLETE] AhBiYout_AllInOne.exe packaging finished!" -ForegroundColor Green
Write-Host "[*] Output: release\AhBiYout_AllInOne.exe" -ForegroundColor Yellow
Write-Host "=======================================================================" -ForegroundColor Cyan
Read-Host "Press Enter to exit..."
