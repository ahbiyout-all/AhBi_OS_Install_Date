@echo off
chcp 65001 >nul
:: AHBI_OS_INSTALL_DATE - AUTOMATED SYSTEM INSTALLER SCRIPT
:: Description: Deploys AhBi_OS_Install_Date and its native C++ engine to Program Files.

cd /d "%~dp0"
setlocal enabledelayedexpansion

title AhBi_OS_Install_Date - System Installer
color 0B

echo =======================================================================
echo        AHBI_OS_INSTALL_DATE - SYSTEM INSTALLATION WIZARD
echo =======================================================================
echo [*] Local Time: %date% %time%
echo.

set "DEFAULT_INSTALL_PATH=C:\Program Files\AhBi_OS_Install_Date"
set "TARGET_PATH=%DEFAULT_INSTALL_PATH%"

echo [!] Target Installation Directory:
echo     "%TARGET_PATH%"
echo.
echo =======================================================================
echo          [INSTALLATION MANIFEST - FILES AND MODULES]
echo =======================================================================
echo     Target: %TARGET_PATH%\
echo     ├── AhBi_OS_Install_Date.exe (Main Executable)
echo     ├── \modules\
echo     │   └── AhBi_OS_Install_Date.exe (Standalone Binary)
echo     ├── \bin\
echo     │   └── ahbiyout_core.exe (Native C++ Core)
echo     ├── \Logs\
echo     ├── \Backups\
echo     ├── Desktop Shortcut: %%USERPROFILE%%\Desktop\AhBi_OS_Install_Date.lnk
echo     └── Registry: HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\AhBiOSInstallDate
echo =======================================================================

echo [*] Starting automated deployment via PowerShell...
echo.

powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& {
    $installPath = '%TARGET_PATH%';
    $sourceDir = '%~dp0';
    $appName = 'AhBi_OS_Install_Date';
    $registryPath = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\AhBiOSInstallDate';

    Write-Host '[1/6] Creating Target Directories at:' -ForegroundColor Cyan;
    Write-Host '      ' $installPath -ForegroundColor Yellow;

    $modulesDir = Join-Path -Path $installPath -ChildPath 'modules';
    $binDir = Join-Path -Path $installPath -ChildPath 'bin';
    $logsDir = Join-Path -Path $installPath -ChildPath 'Logs';
    $backupsDir = Join-Path -Path $installPath -ChildPath 'Backups';

    $dirs = @($installPath, $modulesDir, $binDir, $logsDir, $backupsDir);
    foreach ($d in $dirs) {
        if (!(Test-Path -Path $d)) {
            New-Item -ItemType Directory -Path $d -Force | Out-Null
            Write-Host '  [+] Created:' $d -ForegroundColor Green
        }
    }

    Write-Host '`n[2/6] Deploying Main Executable...' -ForegroundColor Cyan;
    $mainExe = Join-Path -Path $installPath -ChildPath 'AhBi_OS_Install_Date.exe';
    $sourceExe = '';
    $possibleSources = @(
        (Join-Path $sourceDir 'AhBi_OS_Install_Date.exe'),
        (Join-Path $sourceDir 'release\modules\AhBi_OS_Install_Date.exe'),
        (Join-Path $sourceDir 'modules\AhBi_OS_Install_Date.exe'),
        (Join-Path $sourceDir 'release\AhBi_OS_Install_Date.exe'),
        (Join-Path $sourceDir 'release\win-unpacked\AhBi_OS_Install_Date.exe')
    );
    foreach ($s in $possibleSources) {
        if (Test-Path $s) { $sourceExe = $s; break; }
    }

    if ($sourceExe -ne '') {
        Copy-Item -Path $sourceExe -Destination $mainExe -Force
        Copy-Item -Path $sourceExe -Destination (Join-Path $modulesDir 'AhBi_OS_Install_Date.exe') -Force
        Write-Host '  [+] Deployed Main Executable:' $mainExe -ForegroundColor Green
    } else {
        Write-Host '  [!] Main source exe not found in release folder.' -ForegroundColor Yellow
    }

    Write-Host '`n[3/6] Linking Native C++ Core Sidecar...' -ForegroundColor Cyan;
    $coreExe = Join-Path -Path $binDir -ChildPath 'ahbiyout_core.exe';
    $possibleCoreSources = @(
        (Join-Path $sourceDir 'ahbiyout_core.exe'),
        (Join-Path $sourceDir 'bin\ahbiyout_core.exe'),
        (Join-Path $sourceDir 'release\bin\ahbiyout_core.exe')
    );
    foreach ($cs in $possibleCoreSources) {
        if (Test-Path $cs) {
            Copy-Item -Path $cs -Destination $coreExe -Force
            Write-Host '  [+] Deployed Native Sidecar:' $coreExe -ForegroundColor Green
            break;
        }
    }

    Write-Host '`n[4/6] Creating Desktop Shortcut...' -ForegroundColor Cyan;
    try {
        $WshShell = New-Object -ComObject WScript.Shell;
        $DesktopPath = [System.Environment]::GetFolderPath('Desktop');
        $Shortcut = $WshShell.CreateShortcut("""$DesktopPath\$appName.lnk""");
        $Shortcut.TargetPath = """$mainExe""";
        $Shortcut.WorkingDirectory = """$installPath""";
        $Shortcut.Description = 'AhBi_OS_Install_Date';
        $Shortcut.Save();
        Write-Host '  [+] Desktop Link:' """$DesktopPath\$appName.lnk""" -ForegroundColor Green
    } catch {
        Write-Host '  [!] Shortcut Info:' $_.Exception.Message -ForegroundColor Yellow
    }

    Write-Host '`n[5/6] Registering in Windows Add/Remove Programs (Registry)...' -ForegroundColor Cyan;
    try {
        if (!(Test-Path -Path $registryPath)) {
            New-Item -Path $registryPath -Force | Out-Null
        }
        Set-ItemProperty -Path $registryPath -Name 'DisplayName' -Value $appName -Force
        Set-ItemProperty -Path $registryPath -Name 'DisplayVersion' -Value '1.2.2' -Force
        Set-ItemProperty -Path $registryPath -Name 'Publisher' -Value 'AhBiYout ((주)청운정보시스템 / cisnet.co.kr)' -Force
        Set-ItemProperty -Path $registryPath -Name 'InstallLocation' -Value $installPath -Force
        Write-Host '  [+] Registry Key configured successfully.' -ForegroundColor Green
    } catch {
        Write-Host '  [!] Registry Note:' $_.Exception.Message -ForegroundColor Yellow
    }

    Write-Host '`n=======================================================================' -ForegroundColor Green;
    Write-Host '             [SUCCESS] INSTALLATION COMPLETED SUCCESSFULLY' -ForegroundColor Green;
    Write-Host '=======================================================================' -ForegroundColor Green;
    Write-Host 'Target Location: ' $installPath -ForegroundColor White;
}"

echo.
pause
