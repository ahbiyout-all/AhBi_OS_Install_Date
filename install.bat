@echo off
chcp 65001 >nul
:: AHBI_OS_INSTALL_DATE - AUTOMATED SYSTEM INSTALLER SCRIPT
:: Description: Unpacked multi-file installation with silent process kill, cleanup, Add/Remove registration & firewall rules.

cd /d "%~dp0"
setlocal enabledelayedexpansion

title AhBi_OS_Install_Date - System Installer
color 0B

set "DEFAULT_INSTALL_PATH=C:\Program Files\AhBi_OS_Install_Date"
set "TARGET_PATH=%DEFAULT_INSTALL_PATH%"
set "APP_VERSION=1.4.0"

echo =======================================================================
echo        AHBI_OS_INSTALL_DATE - SYSTEM INSTALLATION WIZARD
echo =======================================================================
echo [*] Target Directory: "%TARGET_PATH%"
echo [*] Deploying unpacked multi-file runtime + firewall rules...
echo.

powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& {
    $installPath = '%TARGET_PATH%';
    $sourceDir = '%~dp0';
    $appName = 'AhBi_OS_Install_Date';
    $appVersion = '%APP_VERSION%';
    $registryPath = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\AhBiOSInstallDate';

    Write-Host '[1/6] Force-closing running instances...' -ForegroundColor Cyan;
    foreach ($procName in @('AhBi_OS_Install_Date', 'AhBi_OS_Install_Date-Lite', 'ahbiyout_core')) {
        Get-Process -Name $procName -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    }
    Start-Sleep -Milliseconds 300

    Write-Host '[2/6] Preparing directory layout...' -ForegroundColor Cyan;
    foreach ($d in @($installPath, (Join-Path $installPath 'bin'), (Join-Path $installPath 'Logs'), (Join-Path $installPath 'Backups'))) {
        if (!(Test-Path -Path $d)) {
            New-Item -ItemType Directory -Path $d -Force | Out-Null
        }
    }

    Write-Host '[3/6] Deploying unpacked runtime files (excluding docs/portable)...' -ForegroundColor Cyan;
    $unpackedDir = Join-Path $sourceDir 'release\win-unpacked';
    if (Test-Path $unpackedDir) {
        Get-ChildItem -Path $unpackedDir | Where-Object {
            $_.Name -notmatch '^(LICENSE|LICENSES\.chromium\.html|modules|docs)$' -and $_.Extension -notmatch '\.(md|txt|log|pdb)$'
        } | ForEach-Object {
            Copy-Item -Path $_.FullName -Destination (Join-Path $installPath $_.Name) -Recurse -Force
        }
    }

    $coreSrc = Join-Path $sourceDir 'bin\ahbiyout_core.exe';
    $coreDst = Join-Path $installPath 'bin\ahbiyout_core.exe';
    if (Test-Path $coreSrc) {
        Copy-Item -Path $coreSrc -Destination $coreDst -Force
    }

    Write-Host '[4/6] Creating Desktop shortcut...' -ForegroundColor Cyan;
    $mainExe = Join-Path $installPath 'AhBi_OS_Install_Date.exe';
    try {
        $WshShell = New-Object -ComObject WScript.Shell;
        $DesktopPath = [System.Environment]::GetFolderPath('Desktop');
        $Shortcut = $WshShell.CreateShortcut((Join-Path $DesktopPath "$appName.lnk"));
        $Shortcut.TargetPath = $mainExe;
        $Shortcut.WorkingDirectory = $installPath;
        $Shortcut.Description = $appName;
        $Shortcut.Save();
    } catch {}

    Write-Host '[5/6] Registering Windows Add/Remove Programs entry...' -ForegroundColor Cyan;
    if (!(Test-Path -Path $registryPath)) { New-Item -Path $registryPath -Force | Out-Null }
    Set-ItemProperty -Path $registryPath -Name 'DisplayName' -Value $appName -Force
    Set-ItemProperty -Path $registryPath -Name 'DisplayVersion' -Value $appVersion -Force
    Set-ItemProperty -Path $registryPath -Name 'Publisher' -Value 'AhBiYout ((주)청운정보시스템 / cisnet.co.kr)' -Force
    Set-ItemProperty -Path $registryPath -Name 'InstallLocation' -Value $installPath -Force
    Set-ItemProperty -Path $registryPath -Name 'DisplayIcon' -Value $mainExe -Force

    Write-Host '[6/6] Silently registering Windows Firewall rules (base + versioned)...' -ForegroundColor Cyan;
    Get-NetFirewallRule -DisplayName 'AhBi_OS_Install_Date*' -ErrorAction SilentlyContinue | Remove-NetFirewallRule -ErrorAction SilentlyContinue
    if (Test-Path $mainExe) {
        foreach ($rName in @($appName, "$appName v$appVersion")) {
            & netsh.exe advfirewall firewall add rule name="$rName" dir=in action=allow program="$mainExe" enable=yes profile=any | Out-Null
            & netsh.exe advfirewall firewall add rule name="$rName" dir=out action=allow program="$mainExe" enable=yes profile=any | Out-Null
        }
    }
    if (Test-Path $coreDst) {
        foreach ($rName in @('AhBi_OS_Install_Date Core (ahbiyout_core)', "AhBi_OS_Install_Date Core (ahbiyout_core) v$appVersion")) {
            & netsh.exe advfirewall firewall add rule name="$rName" dir=in action=allow program="$coreDst" enable=yes profile=any | Out-Null
            & netsh.exe advfirewall firewall add rule name="$rName" dir=out action=allow program="$coreDst" enable=yes profile=any | Out-Null
        }
    }
    Write-Host '[SUCCESS] Installation completed.' -ForegroundColor Green;
}"

echo.
pause
