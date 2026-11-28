# AHBI_OS_INSTALL_DATE - STANDALONE MODULE POWERSHELL BUILDER
# Description: Builds AhBi_OS_Install_Date.exe standalone executable.

Set-Location $PSScriptRoot

$Host.UI.RawUI.WindowTitle = "AhBi_OS_Install_Date - Standalone Builder"
Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host "       AHBI_OS_INSTALL_DATE - STANDALONE POWERSHELL BUILDER" -ForegroundColor Cyan
Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host "[*] Initializing Standalone Package (AhBi_OS_Install_Date.exe)..." -ForegroundColor Yellow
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

Write-Host "`n[*] Packaging AhBi_OS_Install_Date.exe..." -ForegroundColor Green
if (Test-Path "build-config-allinone.json") {
    npx electron-builder --config build-config-allinone.json
    $subPath = Join-Path $releaseModulesDir "allinone\AhBi_OS_Install_Date.exe"
    $dest2 = Join-Path $releaseModulesDir "AhBi_OS_Install_Date.exe"
    $dest3 = Join-Path $modulesDir "AhBi_OS_Install_Date.exe"

    if (Test-Path $subPath) {
        Move-Item $subPath $dest2 -Force
        Copy-Item $dest2 $dest3 -Force
        Remove-Item (Join-Path $releaseModulesDir "allinone") -Recurse -Force -ErrorAction SilentlyContinue
        Write-Host "[OK] AhBi_OS_Install_Date.exe generated successfully!" -ForegroundColor Cyan
    } elseif (Test-Path $dest2) {
        Copy-Item $dest2 $dest3 -Force
        Write-Host "[OK] AhBi_OS_Install_Date.exe generated successfully!" -ForegroundColor Cyan
    }
} else {
    Write-Host "[ERROR] build-config-allinone.json not found." -ForegroundColor Red
}

Write-Host "`n=======================================================================" -ForegroundColor Cyan
Write-Host "[BUILD COMPLETE] AhBi_OS_Install_Date.exe packaging finished!" -ForegroundColor Green
Write-Host "[*] Output: release\modules\AhBi_OS_Install_Date.exe" -ForegroundColor Yellow
Write-Host "=======================================================================" -ForegroundColor Cyan
Read-Host "Press Enter to exit..."
