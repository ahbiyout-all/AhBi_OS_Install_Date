
import { systemApi } from '@/services/systemApi';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { WinpeDialog } from '@/lib/winpeDialog';
import { SYSTEM_ICONS, I18N, THEMES } from '@/constants';
import { RunOnSystem } from '@/types';
import ActionCard from '@/components/ActionCard';
import RestorePointCalendar from '@/components/RestorePointCalendar';
import { useModalStore } from '@/store/useModalStore';
import { useAppStore } from '@/store/useAppStore';
import { PathManager } from '@/utils/pathManager';
import { ChevronDown, ChevronUp, Layers, Wrench } from 'lucide-react';

interface RepairTabProps {
  lang: 'KO' | 'EN';
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
  addLog: (msg: string, type?: 'info' | 'success' | 'error') => void;
  createRestorePoint: (silent?: boolean) => Promise<boolean>;
  backupOfflineRegistry: (targetDrive: string, customBackupDir?: string) => Promise<boolean>;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
  targetDrive: string;
}

// AHBIYOUT Repair Tab - v1.1.4
const RepairTab: React.FC<RepairTabProps> = ({ 
  lang, 
  runSystemAction, 
  addLog, 
  createRestorePoint, 
  backupOfflineRegistry, 
  isExecuting, 
  isHelpMode, 
  onShowHelp, 
  hasPowerShell,
  targetDrive
}) => {
  const t = I18N[lang];
  const [isProcessing, setIsProcessing] = useState(false);
  const { openModal } = useModalStore();
  const { themeId } = useAppStore();
  const isLight = THEMES[themeId]?.isLight;
  const [healthReport, setHealthReport] = useState<any>(null);
  const [isScanningHealth, setIsScanningHealth] = useState(false);

  // Card Search & Section Filtering State
  const [cardSearchQuery, setCardSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | 'safety' | 'wireless' | 'bootPower' | 'osConfig' | 'diagnostics'>('ALL');
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    safety: true,
    wireless: true,
    bootPower: true,
    osConfig: true,
    diagnostics: true,
  });

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const expandAllSections = () => {
    setExpandedSections({
      safety: true,
      wireless: true,
      bootPower: true,
      osConfig: true,
      diagnostics: true,
    });
  };

  const collapseAllSections = () => {
    setExpandedSections({
      safety: false,
      wireless: false,
      bootPower: false,
      osConfig: false,
      diagnostics: false,
    });
  };

  const matchCard = useCallback((title: string, desc?: string, badge?: string) => {
    if (!cardSearchQuery.trim()) return true;
    const q = cardSearchQuery.toLowerCase().trim();
    return (
      title.toLowerCase().includes(q) ||
      (desc && desc.toLowerCase().includes(q)) ||
      (badge && badge.toLowerCase().includes(q))
    );
  }, [cardSearchQuery]);

  // Count cards matching the query per category
  const safetyCardsMatch = useMemo(() => {
    let count = 0;
    if (matchCard(t.repair.createRestorePoint, t.repair.createRestorePointDesc, 'SAFETY')) count++;
    if (matchCard(t.repair.master, t.repair.masterDesc, 'EXTERNAL')) count++;
    return count;
  }, [matchCard, t]);

  const wirelessCardsMatch = useMemo(() => {
    let count = 0;
    if (matchCard(t.repair.wifiExport, t.repair.wifiExportDesc, 'BACKUP')) count++;
    if (matchCard(t.repair.wifiImport, t.repair.wifiImportDesc, 'RESTORE')) count++;
    if (matchCard(t.repair.wifiDiagnostic, t.repair.wifiDiagnosticDesc, 'SCAN')) count++;
    return count;
  }, [matchCard, t]);

  const bootPowerCardsMatch = useMemo(() => {
    let count = 0;
    if (matchCard(t.repair.shutdownFix, t.repair.shutdownFixDesc, 'POWER')) count++;
    if (matchCard(t.repair.sleepWakeFix, t.repair.sleepWakeFixDesc, 'WAKE FIX')) count++;
    if (matchCard(t.repair.powerOptionsFix, t.repair.powerOptionsFixDesc, 'POWER')) count++;
    if (matchCard(t.repair.powerOptionsDeepFix, t.repair.powerOptionsDeepFixDesc, 'POWER')) count++;
    return count;
  }, [matchCard, t]);

  const osConfigCardsMatch = useMemo(() => {
    let count = 0;
    if (matchCard(
      lang === 'KO' ? 'OS 설치 날짜 변경 및 즉시 검증' : 'Change OS Install Date & Real-time Verification',
      lang === 'KO' ? '윈도우가 설치된 레지스트리(InstallDate, InstallTime) 정보를 변경하고 실시간 무결성을 즉시 검증합니다.' : 'Modifies the registered Windows installation date in registry and immediately verifies integrity.',
      'REGISTRY'
    )) count++;
    return count;
  }, [matchCard, lang]);

  const diagnosticsCardsMatch = useMemo(() => {
    let count = 0;
    if (matchCard(t.repair.netReset, t.repair.netResetDesc, 'EXTERNAL')) count++;
    if (matchCard(t.repair.chkdsk, t.repair.chkdskDesc, 'DRIVE_TOOL')) count++;
    if (matchCard(t.repair.sfc, t.repair.sfcDesc, 'EXTERNAL')) count++;
    if (matchCard(t.repair.dism, t.repair.dismDesc, 'ADVANCED')) count++;
    if (matchCard(t.repair.gpedit, t.repair.gpeditDesc, 'MULTI_MODE')) count++;
    if (matchCard(t.repair.timeSync, t.repair.timeSyncDesc, 'EXTERNAL')) count++;
    if (matchCard(t.repair.longPath, t.repair.longPathDesc)) count++;
    if (matchCard(t.repair.explorer, t.repair.explorerDesc)) count++;
    return count;
  }, [matchCard, t]);

  const totalVisibleCards = safetyCardsMatch + wirelessCardsMatch + bootPowerCardsMatch + osConfigCardsMatch + diagnosticsCardsMatch;

  const fetchHealthReport = async () => {
    if (!hasPowerShell || isScanningHealth) return;
    setIsScanningHealth(true);
    try {
      const res = await systemApi.executeSystemAction('get-health-report');
      if (res.success && res.output) {
        try {
          setHealthReport(JSON.parse(res.output));
        } catch (e) {
          console.warn("Failed to parse health report", e);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsScanningHealth(false);
    }
  };

  useEffect(() => {
    fetchHealthReport();
  }, [hasPowerShell]);

  const drives = ['C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];

  // Browser-compatible Base64 Helper (UTF-16LE for PowerShell)
  const getEncodedCommand = (script: string) => {
    const bytes = new Uint8Array(script.length * 2);
    for (let i = 0; i < script.length; i++) {
      const code = script.charCodeAt(i);
      bytes[i * 2] = code & 0xff;
      bytes[i * 2 + 1] = (code >> 8) & 0xff;
    }
    let binary = '';
    for (let j = 0; j < bytes.length; j++) binary += String.fromCharCode(bytes[j]);
    return btoa(binary);
  };

  const runExternal = async (cmd: string | { ps: string; cmd: string }, title: string, needsReboot = false, isHighRisk = false) => {
    const header = lang === 'KO' ? `--- AHBIYOUT 시스템 복구 세션: ${title} ---` : `--- AHBIYOUT REPAIR SESSION: ${title} ---`;
    const footer = lang === 'KO' ? `--- 작업 완료. 결과를 확인한 후 창을 닫아주세요. ---` : `--- TASK COMPLETED. PLEASE CLOSE THIS WINDOW AFTER REVIEWING. ---`;
    
    if (hasPowerShell) {
      const psScript = typeof cmd === 'string' ? cmd : cmd.ps;
      const fullScript = `
$OutputEncoding = [System.Text.UTF8Encoding]::new($false);
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false);
Write-Host "${header}" -ForegroundColor Cyan;
Write-Host "";
try {
  ${psScript}
} catch {
  Write-Host "CRITICAL ERROR: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host "";
Write-Host "${footer}" -ForegroundColor Green;
`.trim();

      const encodedScript = getEncodedCommand(fullScript);
      const externalCmd = `Start-Process powershell.exe -ArgumentList "-NoProfile","-ExecutionPolicy","Bypass","-NoExit","-EncodedCommand","${encodedScript}"`.trim();
      const res = await runSystemAction('repair-run-external', { cmd: externalCmd }, `EXTERNAL_${title.replace(/\s+/g, '_').toUpperCase()}`, false, isHighRisk);
      return res.success;
    } else {
      // CMD Fallback
      const cmdScript = typeof cmd === 'string' ? cmd : cmd.cmd;
      const externalCmd = `start cmd /k "echo ${header} & echo. & ${cmdScript} & echo. & echo ${footer}"`;
      const res = await runSystemAction('repair-run-external', { cmd: externalCmd }, `EXTERNAL_${title.replace(/\s+/g, '_').toUpperCase()}`, false, isHighRisk);
      return res.success;
    }
  };

  const handleNetworkReset = () => {
    addLog(lang === 'KO' ? "[네트워크] Winsock 및 IP 스택 초기화 시작..." : "[NETWORK] Starting Winsock and IP stack reset...", 'info');
    const cmd = `
      Write-Host 'Reseting Winsock/IP Stack...' -ForegroundColor Yellow
      netsh winsock reset
      netsh int ip reset
      Write-Host 'Flushing DNS Cache...' -ForegroundColor Yellow
      ipconfig /flushdns
      ipconfig /registerdns
      ipconfig /release
      ipconfig /renew
      arp -d *
      nbtstat -R
      nbtstat -RR
    `.trim();
    runExternal(cmd, "NETWORK_RESET", true, true);
  };

  const handleWifiExport = async () => {
    setIsProcessing(true);
    addLog(lang === 'KO' ? "[Wi-Fi] 프로필 백업 시작..." : "[Wi-Fi] Starting profile backup...", 'info');
    
    // Check if Wi-Fi profiles exist first
    const checkWifi = await runSystemAction('repair-check-wifi', null, 'Checking Wi-Fi Profiles', true);
    
    if (!checkWifi.success) {
      addLog(lang === 'KO' ? "[오류] 시스템에 저장된 Wi-Fi 프로필이 없습니다. 백업을 생성할 수 없습니다." : "[ERROR] No Wi-Fi profiles found on the system. Cannot create backup.", 'error');
      setIsProcessing(false);
      return;
    }

    let backupDir = PathManager.getConfig().wifi;
    if (systemApi?.showOpenDialog) {
      const result = await systemApi.showOpenDialog({
        title: lang === 'KO' ? 'Wi-Fi 프로필 백업 폴더 선택' : 'Select Wi-Fi Profile Backup Folder',
        properties: ['openDirectory', 'createDirectory']
      });
      if (result.canceled || result.filePaths.length === 0) {
        setIsProcessing(false);
        return;
      }
      backupDir = result.filePaths[0];
    }

    const cmd = {
      ps: `
        $backupDir = "${backupDir}"
        if (!(Test-Path $backupDir)) { New-Item -ItemType Directory -Path $backupDir -Force | Out-Null }
        Write-Host "Exporting Wi-Fi profiles to $backupDir..." -ForegroundColor Yellow
        netsh wlan export profile folder="$backupDir" key=clear
        Write-Host "Done! Profiles saved with clear-text passwords." -ForegroundColor Green
        Write-Host "Opening backup folder..." -ForegroundColor Cyan
        explorer.exe "$backupDir"
      `.trim(),
      cmd: `if not exist "${backupDir}" mkdir "${backupDir}" & netsh wlan export profile folder="${backupDir}" key=clear & explorer.exe "${backupDir}"`
    };
    
    const success = await runExternal(cmd, "WIFI_EXPORT");
    if (success) {
      addLog(lang === 'KO' ? `[성공] Wi-Fi 프로필 백업 프로세스가 시작되었습니다.` : `[SUCCESS] Wi-Fi profile backup process initiated.`, 'success');
      addLog(lang === 'KO' ? `저장 위치: ${backupDir}` : `Save Location: ${backupDir}`, 'info');
    }
    setIsProcessing(false);
  };

  const handleWifiImport = async () => {
    setIsProcessing(true);
    addLog(lang === 'KO' ? "[Wi-Fi] 프로필 복원 시작..." : "[Wi-Fi] Starting profile restore...", 'info');
    
    let backupDir = PathManager.getConfig().wifi;
    if (systemApi?.showOpenDialog) {
      const result = await systemApi.showOpenDialog({
        title: lang === 'KO' ? 'Wi-Fi 프로필 XML 폴더 선택' : 'Select Wi-Fi Profile XML Folder',
        properties: ['openDirectory']
      });
      if (result.canceled || result.filePaths.length === 0) {
        setIsProcessing(false);
        return;
      }
      backupDir = result.filePaths[0];
    }

    const cmd = {
      ps: `
        $backupDir = "${backupDir}"
        if (!(Test-Path $backupDir)) { 
          Write-Host "ERROR: Backup folder not found." -ForegroundColor Red
          throw "Folder not found"
        }
        $files = Get-ChildItem "$backupDir\\*.xml" -ErrorAction SilentlyContinue
        if (!$files) {
          Write-Host "ERROR: No .xml profile files found in $backupDir." -ForegroundColor Red
          throw "No files found"
        }
        Write-Host "Found $($files.Count) profiles. Importing..." -ForegroundColor Yellow
        foreach ($f in $files) {
          netsh wlan add profile filename="$($f.FullName)"
        }
        Write-Host "All profiles imported." -ForegroundColor Green
      `.trim(),
      cmd: `if not exist "${backupDir}" (echo ERROR: Backup folder not found & exit /b 1) else (for %f in ("${backupDir}\\*.xml") do netsh wlan add profile filename="%f")`
    };
    
    const success = await runExternal(cmd, "WIFI_IMPORT");
    if (success) {
      addLog(lang === 'KO' ? "[성공] Wi-Fi 프로필 복원 프로세스가 시작되었습니다." : "[SUCCESS] Wi-Fi profile restoration process initiated.", 'success');
    } else {
      addLog(lang === 'KO' ? "[실패] 복원 중 오류가 발생했거나 백업 폴더를 찾을 수 없습니다." : "[FAILURE] Error during restore or backup folder not found.", 'error');
    }
    setIsProcessing(false);
  };

  const handleWifiDiagnostic = () => {
    addLog(lang === 'KO' ? "[Wi-Fi] 무선 네트워크 프로필 진단 시작..." : "[Wi-Fi] Starting wireless profile diagnostic...", 'info');
    const cmd = `
      Write-Host "Listing registered Wireless Profiles..." -ForegroundColor Cyan
      netsh wlan show profiles
      Write-Host "Security Detail:" -ForegroundColor Gray
      (netsh wlan show profiles) | Select-String "\\:(.+)$" | ForEach-Object { 
        $name = $_.Matches[0].Groups[1].Value.Trim()
        Write-Host "SSID: $name" -ForegroundColor White
        netsh wlan show profile name=$name | Select-String "Authentication|Cipher"
      }
    `.trim();
    runExternal(cmd, "WIFI_DIAGNOSTIC");
  };

  const handleTimeSync = () => {
    const cmd = `
      Write-Host 'Stopping Time Service...' -ForegroundColor Yellow
      net stop w32time
      w32tm /unregister
      w32tm /register
      net start w32time
      Write-Host 'Configuring NTP Server...' -ForegroundColor Yellow
      w32tm /config /manualpeerlist:'time.windows.com,0x1' /syncfromflags:manual /reliable:yes /update
      w32tm /resync /force
    `.trim();
    runExternal(cmd, "TIME_SYNC");
  };

  const handleShutdownFix = () => {
    addLog(lang === 'KO' ? "[전원] 종료 안 됨 버그 해결 시작..." : "[POWER] Starting shutdown issue fix...", 'info');
    const cmd = `
      Write-Host "Disabling Fast Startup (Hiberboot)..." -ForegroundColor Yellow
      Set-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Power" -Name "HiberbootEnabled" -Value 0 -Type DWord
      Write-Host "Disabling Hibernation..." -ForegroundColor Yellow
      powercfg /h off
      Write-Host "Done! Fast Startup has been disabled." -ForegroundColor Green
    `.trim();
    runExternal(cmd, "SHUTDOWN_FIX", true);
  };

  const handleSleepWakeFix = () => {
    addLog(lang === 'KO' ? "[전원] 절전 모드 깨어남 불능 버그 해결 시작..." : "[POWER] Starting sleep mode wake failure fix...", 'info');
    const cmd = `
      Write-Host "1. 빠른 시작(Fast Startup / Hiberboot) 비활성화..." -ForegroundColor Yellow
      Set-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Power" -Name "HiberbootEnabled" -Value 0 -Type DWord -ErrorAction SilentlyContinue

      Write-Host "2. USB 선택적 절전 해제 (USB Selective Suspend Off)..." -ForegroundColor Yellow
      powercfg /SETACVALUEINDEX SCHEME_CURRENT 2a737441-1930-4402-8d77-b2bea1222653 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0
      powercfg /SETDCVALUEINDEX SCHEME_CURRENT 2a737441-1930-4402-8d77-b2bea1222653 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0

      Write-Host "3. PCIe 링크 상태 전원 관리(ASPM) 해제 (블랙스크린 방지)..." -ForegroundColor Yellow
      powercfg /SETACVALUEINDEX SCHEME_CURRENT 501a4d13-42af-4429-9fd1-a8218c268e20 ee12f906-d277-404b-b6da-e5fa1a576df5 0
      powercfg /SETDCVALUEINDEX SCHEME_CURRENT 501a4d13-42af-4429-9fd1-a8218c268e20 ee12f906-d277-404b-b6da-e5fa1a576df5 0

      Write-Host "4. 하이브리드 절전 해제 및 절전 모드 해제 타이머 허용..." -ForegroundColor Yellow
      powercfg /SETACVALUEINDEX SCHEME_CURRENT 238c9fa8-0aad-41ed-83f4-97be242c8f20 94acb274-0d22-4730-b4a8-47e9e3949029 0
      powercfg /SETDCVALUEINDEX SCHEME_CURRENT 238c9fa8-0aad-41ed-83f4-97be242c8f20 94acb274-0d22-4730-b4a8-47e9e3949029 0
      powercfg /SETACVALUEINDEX SCHEME_CURRENT 238c9fa8-0aad-41ed-83f4-97be242c8f20 bd3b718a-0680-4d9d-8ab2-e1d2b4ac806d 1
      powercfg /SETDCVALUEINDEX SCHEME_CURRENT 238c9fa8-0aad-41ed-83f4-97be242c8f20 bd3b718a-0680-4d9d-8ab2-e1d2b4ac806d 1
      powercfg /SETACTIVE SCHEME_CURRENT

      Write-Host "5. 그래픽 드라이버 TDR 화면 복구 지연시간 8초 확장..." -ForegroundColor Yellow
      New-Item -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" -Force -ErrorAction SilentlyContinue | Out-Null
      Set-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" -Name "TdrDelay" -Value 8 -Type DWord -ErrorAction SilentlyContinue
      Set-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" -Name "TdrDdiDelay" -Value 8 -Type DWord -ErrorAction SilentlyContinue

      Write-Host "6. 키보드/마우스 입력 장치 절전 해제(Wake) 권한 일괄 부여..." -ForegroundColor Yellow
      $wakeable = powercfg -devicequery wake_from_any
      foreach ($dev in $wakeable) {
          if ($dev -match "Keyboard|Mouse|HID-compliant|키보드|마우스|포인팅") {
              powercfg -deviceenablewake "$dev" 2>$null
          }
      }
      Write-Host "Done! 절전 모드 깨어남 불능 버그 해결 작업이 완료되었습니다." -ForegroundColor Green
    `.trim();
    runExternal(cmd, "SLEEP_WAKE_FIX", true);
  };

  const handlePowerOptionsFix = () => {
    addLog(lang === 'KO' ? "[전원] 전원 옵션 사라짐 복구 시작..." : "[POWER] Restoring missing power options...", 'info');
    const cmd = `
      Write-Host "Resetting Power Options Registry Policies..." -ForegroundColor Yellow
      Remove-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer" -Name "NoClose" -ErrorAction SilentlyContinue
      Remove-ItemProperty -Path "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\Explorer" -Name "NoClose" -ErrorAction SilentlyContinue
      Set-ItemProperty -Path "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" -Name "shutdownwithoutlogon" -Value 1 -Type DWord -ErrorAction SilentlyContinue
      Write-Host "Restarting Explorer to apply changes..." -ForegroundColor Yellow
      Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
      Write-Host "Done! Power options should be restored." -ForegroundColor Green
    `.trim();
    runExternal(cmd, "POWER_OPTIONS_FIX", true);
  };

  const handlePowerOptionsDeepFix = () => {
    addLog(lang === 'KO' ? "[전원] 전원 옵션 심층 복구 시작..." : "[POWER] Starting deep power options repair...", 'info');
    const cmd = `
      Write-Host "1. Restoring default power schemes..." -ForegroundColor Yellow
      powercfg -restoredefaultschemes
      Write-Host "2. Restarting Start Menu Experience Host..." -ForegroundColor Yellow
      Stop-Process -Name "StartMenuExperienceHost" -Force -ErrorAction SilentlyContinue
      Write-Host "3. Restarting Explorer..." -ForegroundColor Yellow
      Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
      Write-Host "Done! Deep power options repair completed." -ForegroundColor Green
    `.trim();
    runExternal(cmd, "POWER_OPTIONS_DEEP_FIX", true);
  };

  const handleOfflineSfc = () => {
    const drive = `${targetDrive}:`;
    addLog(lang === 'KO' ? `[SFC] ${drive} 드라이브 오프라인 시스템 파일 검사 시작...` : `[SFC] Starting offline system file check on drive ${drive}...`, 'info');
    
    const cmd = {
      ps: `
        $drive = "${drive}"
        Write-Host "Starting Offline SFC Scan on $drive..." -ForegroundColor Yellow
        sfc /scannow /offbootdir=$drive\\ /offwindir=$drive\\Windows
        Write-Host "SFC Scan finished." -ForegroundColor Green
      `.trim(),
      cmd: `sfc /scannow /offbootdir=${drive}\\ /offwindir=${drive}\\Windows`
    };
    runExternal(cmd, "OFFLINE_SFC_SCAN", true, true);
  };

  const handleOfflineChkdsk = () => {
    const drive = `${targetDrive}:`;
    addLog(lang === 'KO' ? `[디스크] ${drive} 드라이브 파일 시스템 검사 시작...` : `[DISK] Starting file system check on drive ${drive}...`, 'info');
    
    const cmd = {
      ps: `
        $drive = "${drive}"
        Write-Host "Running chkdsk /f on $drive..." -ForegroundColor Yellow
        chkdsk $drive /f
        Write-Host "Disk check completed." -ForegroundColor Green
      `.trim(),
      cmd: `chkdsk ${drive} /f`
    };
    runExternal(cmd, "OFFLINE_CHKDSK", true, true);
  };

  const handleOfflineUpdateCleanup = () => {
    const drive = `${targetDrive}:`;
    addLog(lang === 'KO' ? `[업데이트] ${drive} 드라이브의 보류 중인 업데이트 정리 시작...` : `[UPDATE] Starting cleanup of pending updates on drive ${drive}...`, 'info');
    
    const cmd = {
      ps: `
        $drive = "${drive}"
        Write-Host "Cleaning up pending updates on $drive..." -ForegroundColor Yellow
        Dism /Image:$drive\\ /Cleanup-Image /RevertPendingActions
        Write-Host "Pending actions reverted. Attempting to clear update cache..." -ForegroundColor Cyan
        Remove-Item "$drive\\Windows\\SoftwareDistribution\\Download\\*" -Recurse -Force -ErrorAction SilentlyContinue
        Write-Host "Update cleanup completed." -ForegroundColor Green
      `.trim(),
      cmd: `Dism /Image:${drive}\\ /Cleanup-Image /RevertPendingActions & del /s /q /f "${drive}\\Windows\\SoftwareDistribution\\Download\\*"`
    };
    runExternal(cmd, "OFFLINE_UPDATE_CLEANUP", true, true);
  };

  const handleOfflineHiveMount = async () => {
    const drive = `${targetDrive}:`;
    const softwarePath = `${drive}\\Windows\\System32\\Config\\SOFTWARE`;
    const systemPath = `${drive}\\Windows\\System32\\Config\\SYSTEM`;
    
    addLog(lang === 'KO' ? `[레지스트리] ${drive} 드라이브의 하이브 로드 시도...` : `[REGISTRY] Attempting to load hives from drive ${drive}...`, 'info');

    const cmd = {
      ps: `
        Write-Host "Loading SOFTWARE hive to HKLM\\OFFLINE_SOFTWARE..." -ForegroundColor Yellow
        reg load HKLM\\OFFLINE_SOFTWARE "${softwarePath}"
        Write-Host "Loading SYSTEM hive to HKLM\\OFFLINE_SYSTEM..." -ForegroundColor Yellow
        reg load HKLM\\OFFLINE_SYSTEM "${systemPath}"
        Write-Host ""
        Write-Host "SUCCESS: Hives loaded. You can now use 'regedit' to modify HKLM\\OFFLINE_..." -ForegroundColor Green
        Write-Host "IMPORTANT: Remember to UNLOAD them before rebooting!" -ForegroundColor Amber
      `.trim(),
      cmd: `reg load HKLM\\OFFLINE_SOFTWARE "${softwarePath}" & reg load HKLM\\OFFLINE_SYSTEM "${systemPath}"`
    };
    runExternal(cmd, "OFFLINE_HIVE_MOUNT");
  };

  const handleOfflineHiveUnmount = async () => {
    addLog(lang === 'KO' ? `[레지스트리] 오프라인 하이브 언로드 시도...` : `[REGISTRY] Attempting to unload offline hives...`, 'info');

    const cmd = {
      ps: `
        Write-Host "Unloading HKLM\\OFFLINE_SOFTWARE..." -ForegroundColor Yellow
        reg unload HKLM\\OFFLINE_SOFTWARE
        Write-Host "Unloading HKLM\\OFFLINE_SYSTEM..." -ForegroundColor Yellow
        reg unload HKLM\\OFFLINE_SYSTEM
        Write-Host "SUCCESS: Hives unloaded safely." -ForegroundColor Green
      `.trim(),
      cmd: `reg unload HKLM\\OFFLINE_SOFTWARE & reg unload HKLM\\OFFLINE_SYSTEM`
    };
    runExternal(cmd, "OFFLINE_HIVE_UNMOUNT");
  };

  const handleCreateRestorePoint = async () => {
    setIsProcessing(true);
    await createRestorePoint(false);
    setIsProcessing(false);
  };

  return (
    <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
      {/* Real-time Card Search & Category Filter Toolbar */}
      <div className={`p-4 sm:p-5 rounded-2xl border transition-all duration-300 ${
        isLight 
          ? 'bg-slate-50/90 border-slate-200 shadow-sm' 
          : 'bg-slate-900/60 border-white/10 shadow-xl backdrop-blur-md'
      }`}>
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
          {/* Search Input Box */}
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <SYSTEM_ICONS.Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={cardSearchQuery}
              onChange={(e) => setCardSearchQuery(e.target.value)}
              placeholder={lang === 'KO' ? '복구 카드 및 수리 도구 검색... (예: SFC, DISM, Wi-Fi, 전원, 네트워크, CHKDSK)' : 'Search repair cards & tools... (e.g. SFC, DISM, Wi-Fi, Power, Net, CHKDSK)'}
              className={`w-full pl-10 pr-10 py-2.5 rounded-xl text-xs font-medium transition-all duration-200 focus:outline-none border ${
                isLight 
                  ? 'bg-white text-slate-800 border-slate-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 placeholder-slate-400' 
                  : 'bg-slate-950/80 text-white border-white/10 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 placeholder-slate-500'
              }`}
            />
            {cardSearchQuery && (
              <button
                onClick={() => setCardSearchQuery('')}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-white"
                title={lang === 'KO' ? '검색어 지우기' : 'Clear search'}
              >
                <SYSTEM_ICONS.Close className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Section Expand / Collapse Controls */}
          <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
            <button
              onClick={expandAllSections}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold tracking-tight transition-all border ${
                isLight
                  ? 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
                  : 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10'
              }`}
            >
              {lang === 'KO' ? '모두 펼치기' : 'Expand All'}
            </button>
            <button
              onClick={collapseAllSections}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold tracking-tight transition-all border ${
                isLight
                  ? 'bg-white hover:bg-slate-100 text-slate-600 border-slate-200'
                  : 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10'
              }`}
            >
              {lang === 'KO' ? '모두 접기' : 'Collapse All'}
            </button>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="flex items-center gap-1.5 sm:gap-2 mt-3.5 overflow-x-auto pb-1 no-scrollbar text-xs">
          {[
            { id: 'ALL', label: lang === 'KO' ? '전체 도구' : 'All Tools', count: totalVisibleCards },
            { id: 'safety', label: lang === 'KO' ? '시스템 안전' : 'Safety', count: safetyCardsMatch },
            { id: 'wireless', label: lang === 'KO' ? '무선 네트워크' : 'Wireless', count: wirelessCardsMatch },
            { id: 'bootPower', label: lang === 'KO' ? '부팅 & 전원' : 'Boot & Power', count: bootPowerCardsMatch },
            { id: 'osConfig', label: lang === 'KO' ? 'OS 구성' : 'OS Config', count: osConfigCardsMatch },
            { id: 'diagnostics', label: lang === 'KO' ? '정밀 수리 도구' : 'Diagnostics', count: diagnosticsCardsMatch },
          ].map((chip) => {
            const isSelected = selectedCategory === chip.id;
            return (
              <button
                key={chip.id}
                onClick={() => setSelectedCategory(chip.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all duration-200 text-[11px] cursor-pointer border ${
                  isSelected
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-600/30'
                    : isLight
                      ? 'bg-white/80 hover:bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                      : 'bg-white/5 hover:bg-white/10 text-slate-400 border-white/5 hover:text-white'
                }`}
              >
                <span>{chip.label}</span>
                <span className={`px-1.5 py-0.2 rounded-md text-[9px] font-black ${
                  isSelected 
                    ? 'bg-white/20 text-white' 
                    : isLight ? 'bg-slate-200 text-slate-600' : 'bg-white/10 text-slate-400'
                }`}>
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty Search Result State */}
      {totalVisibleCards === 0 && cardSearchQuery && (
        <div className={`p-10 text-center rounded-3xl border ${
          isLight ? 'bg-white border-slate-200 text-slate-600' : 'bg-slate-900/40 border-white/10 text-slate-400'
        }`}>
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
            <SYSTEM_ICONS.Search className="w-6 h-6" />
          </div>
          <h4 className="text-sm font-black uppercase tracking-wider mb-1 text-white">
            {lang === 'KO' ? '일치하는 복구 카드가 없습니다' : 'No matching repair cards found'}
          </h4>
          <p className="text-xs text-slate-400 mb-4 max-w-sm mx-auto">
            {lang === 'KO' 
              ? `"${cardSearchQuery}" 검색어와 일치하는 복구 도구가 없습니다. 다른 키워드로 검색해보세요.`
              : `No repair tools match "${cardSearchQuery}". Please try another keyword.`}
          </p>
          <button
            onClick={() => {
              setCardSearchQuery('');
              setSelectedCategory('ALL');
            }}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-indigo-600/20"
          >
            {lang === 'KO' ? '검색 필터 초기화' : 'Reset Search Filters'}
          </button>
        </div>
      )}

      {/* AHBIYOUT Health Shield */}
      <div className="bg-slate-900/60 border border-white/5 rounded-3xl p-8 shadow-2xl relative overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          
          <div className="flex flex-col md:flex-row items-center justify-between gap-8 relative z-10">
            <div className="flex items-center gap-6">
              <div className={`p-5 rounded-3xl shadow-2xl ${healthReport?.pendingReboot || (healthReport?.diskSpace < 10) ? 'bg-amber-600 shadow-amber-900/20' : 'bg-indigo-600 shadow-indigo-900/20'} transition-colors duration-700`}>
                {isScanningHealth ? (
                  <SYSTEM_ICONS.Refresh className="w-10 h-10 text-white animate-spin" />
                ) : (
                  <SYSTEM_ICONS.Shield className="w-10 h-10 text-white" />
                )}
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-black text-white tracking-tighter uppercase">{lang === 'KO' ? '시스템 헬스 쉴드' : 'System Health Shield'}</h3>
                <div className="flex items-center gap-3">
                  <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest ${healthReport ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-500/20 text-slate-400'}`}>
                    {healthReport ? (lang === 'KO' ? '분석 완료' : 'Analyzed') : (lang === 'KO' ? '대기 중' : 'Waiting')}
                  </div>
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                    {lang === 'KO' ? '실시간 포인트 진단' : 'Real-time Point Diagnostics'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-center md:justify-end gap-3 flex-1">
              {healthReport && (
                <>
                  <div className={`px-4 py-3 rounded-2xl border transition-all ${healthReport.wu === 'Running' ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-rose-500/5 border-rose-500/20 shadow-lg shadow-rose-900/10 animate-pulse'}`}>
                    <span className="text-[8px] font-black uppercase text-slate-500 block mb-1">Win Update</span>
                    <span className={`text-[11px] font-black ${healthReport.wu === 'Running' ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {healthReport.wu === 'Running' ? 'OK' : 'ERROR'}
                    </span>
                  </div>
                  <div className={`px-4 py-3 rounded-2xl border transition-all ${!healthReport.pendingReboot ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-amber-500/5 border-amber-500/20 shadow-lg shadow-amber-900/10'}`}>
                    <span className="text-[8px] font-black uppercase text-slate-500 block mb-1">Reboot</span>
                    <span className={`text-[11px] font-black ${!healthReport.pendingReboot ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {!healthReport.pendingReboot ? 'CLEAN' : 'PENDING'}
                    </span>
                  </div>
                  <div className={`px-4 py-3 rounded-2xl border transition-all ${healthReport.diskSpace > 10 ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-rose-500/5 border-rose-500/20 animate-pulse'}`}>
                    <span className="text-[8px] font-black uppercase text-slate-500 block mb-1">Disk Free</span>
                    <span className={`text-[11px] font-black ${healthReport.diskSpace > 10 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {Math.floor(healthReport.diskSpace)}GB
                    </span>
                  </div>
                </>
              )}
              <button 
                onClick={fetchHealthReport}
                disabled={isScanningHealth || isExecuting}
                className="px-6 py-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-all border border-white/5 flex items-center justify-center group/btn"
              >
                <SYSTEM_ICONS.Refresh className={`w-5 h-5 text-slate-400 group-hover/btn:rotate-180 transition-transform duration-500 ${isScanningHealth ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>

      {/* Visual Calendar & Restore Point Backup History View */}
      <RestorePointCalendar 
        lang={lang} 
        addLog={addLog} 
        isExecuting={isExecuting || isProcessing} 
      />

      {/* Safety & Integrity Section */}
      {(selectedCategory === 'ALL' || selectedCategory === 'safety') && safetyCardsMatch > 0 && (
        <section className={`border rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 transition-all ${
          isLight ? 'bg-white border-emerald-500/30 shadow-emerald-500/5' : 'bg-slate-900/40 border-emerald-500/20'
        }`}>
          <div 
            onClick={() => toggleSection('safety')}
            className="flex items-center justify-between cursor-pointer select-none group/sec"
          >
            <div className="flex items-center gap-3">
              <div className="p-3 bg-emerald-600 rounded-2xl shadow-lg shadow-emerald-500/20">
                <SYSTEM_ICONS.Shield className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className={`text-[11px] font-black uppercase tracking-widest ${isLight ? 'text-slate-800' : 'text-white'}`}>
                    {lang === 'KO' ? '시스템 안전 및 무결성' : 'SYSTEM SAFETY & INTEGRITY'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                    {safetyCardsMatch}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {lang === 'KO' ? '복원 지점 생성 및 시스템 SFC/DISM 무결성 복구' : 'Create restore points and scan SFC/DISM system integrity.'}
                </p>
              </div>
            </div>
            <button className="p-2 rounded-xl text-slate-400 group-hover/sec:text-white transition-colors">
              {expandedSections.safety ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
          </div>

          {(expandedSections.safety || Boolean(cardSearchQuery)) && (
            <div className="grid grid-cols-1 gap-4 pt-2">
              {matchCard(t.repair.createRestorePoint, t.repair.createRestorePointDesc, 'SAFETY') && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Shield />} 
                  title={t.repair.createRestorePoint} 
                  description={t.repair.createRestorePointDesc} 
                  colorClass="emerald" 
                  badge="SAFETY"
                  onClick={handleCreateRestorePoint} 
                  isLoading={isExecuting || isProcessing}
                  helpKey="createRestorePoint"
                  isHelpMode={isHelpMode}
                  onShowHelp={onShowHelp}
                  winpeReady={true}
                  safeModeReady={true}
                />
              )}
              {matchCard(t.repair.master, t.repair.masterDesc, 'EXTERNAL') && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Shield />} 
                  title={t.repair.master} 
                  description={t.repair.masterDesc} 
                  colorClass="purple" 
                  badge="EXTERNAL"
                  onClick={() => {
                    const masterCmd = {
                      ps: `
                        Write-Host "Running Online DISM RestoreHealth..." -ForegroundColor Yellow
                        Dism /Online /Cleanup-Image /RestoreHealth
                        Write-Host "Running Online SFC Scan..." -ForegroundColor Yellow
                        sfc /scannow
                      `.trim(),
                      cmd: `Dism /Online /Cleanup-Image /RestoreHealth & sfc /scannow`
                    };
                    runExternal(masterCmd, "MASTER_SYSTEM_REPAIR", true, true);
                  }}
                  isLoading={isExecuting}
                  helpKey="masterRepair"
                  isHelpMode={isHelpMode}
                  onShowHelp={onShowHelp}
                  winpeReady={true}
                  safeModeReady={true}
                />
              )}
            </div>
          )}
        </section>
      )}

      {/* Wireless Section */}
      {(selectedCategory === 'ALL' || selectedCategory === 'wireless') && wirelessCardsMatch > 0 && (
        <section className={`border rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 transition-all ${
          isLight ? 'bg-white border-blue-500/30 shadow-blue-500/5' : 'bg-slate-900/40 border-blue-500/20'
        }`}>
          <div 
            onClick={() => toggleSection('wireless')}
            className="flex items-center justify-between cursor-pointer select-none group/sec"
          >
            <div className="flex items-center gap-3">
              <div className="p-3 bg-blue-600 rounded-2xl shadow-lg shadow-blue-500/20">
                <SYSTEM_ICONS.Signal className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className={`text-[11px] font-black uppercase tracking-widest ${isLight ? 'text-slate-800' : 'text-white'}`}>
                    {t.repair.wifiTitle}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-500/10 border border-blue-500/20 text-blue-400">
                    {wirelessCardsMatch}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {lang === 'KO' ? 'Wi-Fi 프로필 백업, 가져오기 및 신호 상태 정밀 진단' : 'Wi-Fi profile backup, import, and signal diagnostics.'}
                </p>
              </div>
            </div>
            <button className="p-2 rounded-xl text-slate-400 group-hover/sec:text-white transition-colors">
              {expandedSections.wireless ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
          </div>

          {(expandedSections.wireless || Boolean(cardSearchQuery)) && (
            <div className="grid grid-cols-1 gap-4 pt-2">
              {matchCard(t.repair.wifiExport, t.repair.wifiExportDesc, 'BACKUP') && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Save />} 
                  title={t.repair.wifiExport} 
                  description={t.repair.wifiExportDesc} 
                  colorClass="blue" 
                  badge="BACKUP"
                  onClick={handleWifiExport} 
                  isLoading={isExecuting || isProcessing}
                  helpKey="wifiExport"
                  isHelpMode={isHelpMode}
                  onShowHelp={onShowHelp}
                  safeModeReady={true}
                />
              )}
              {matchCard(t.repair.wifiImport, t.repair.wifiImportDesc, 'RESTORE') && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.FolderOpen />} 
                  title={t.repair.wifiImport} 
                  description={t.repair.wifiImportDesc} 
                  colorClass="indigo" 
                  badge="RESTORE"
                  onClick={handleWifiImport} 
                  isLoading={isExecuting || isProcessing}
                  safeModeReady={true}
                />
              )}
              {matchCard(t.repair.wifiDiagnostic, t.repair.wifiDiagnosticDesc, 'SCAN') && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Refresh />} 
                  title={t.repair.wifiDiagnostic} 
                  description={t.repair.wifiDiagnosticDesc} 
                  colorClass="green" 
                  badge="SCAN"
                  onClick={handleWifiDiagnostic} 
                  isLoading={isExecuting || isProcessing}
                  safeModeReady={true}
                />
              )}
            </div>
          )}
        </section>
      )}

      {/* Boot & Power Repair Section */}
      {(selectedCategory === 'ALL' || selectedCategory === 'bootPower') && bootPowerCardsMatch > 0 && (
        <section className={`border rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 transition-all ${
          isLight ? 'bg-white border-purple-500/30 shadow-purple-500/5' : 'bg-slate-900/40 border-purple-500/20'
        }`}>
          <div 
            onClick={() => toggleSection('bootPower')}
            className="flex items-center justify-between cursor-pointer select-none group/sec"
          >
            <div className="flex items-center gap-3">
              <div className="p-3 bg-purple-600 rounded-2xl shadow-lg shadow-purple-500/20">
                <SYSTEM_ICONS.Bolt className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className={`text-[11px] font-black uppercase tracking-widest ${isLight ? 'text-slate-800' : 'text-white'}`}>
                    {lang === 'KO' ? '부팅 및 전원 복구' : 'BOOT & POWER REPAIR'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-500/10 border border-purple-500/20 text-purple-400">
                    {bootPowerCardsMatch}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {lang === 'KO' ? '종료 지연, 절전 모드 깨어남 실패 및 전원 옵션 버그 해결' : 'Fix shutdown lag, sleep wake failures, and power plan bugs.'}
                </p>
              </div>
            </div>
            <button className="p-2 rounded-xl text-slate-400 group-hover/sec:text-white transition-colors">
              {expandedSections.bootPower ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
          </div>

          {(expandedSections.bootPower || Boolean(cardSearchQuery)) && (
            <div className="grid grid-cols-1 gap-4 pt-2">
              {matchCard(t.repair.shutdownFix, t.repair.shutdownFixDesc, 'POWER') && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Bolt />} 
                  title={t.repair.shutdownFix} 
                  description={t.repair.shutdownFixDesc} 
                  colorClass="yellow" 
                  badge="POWER"
                  onClick={handleShutdownFix} 
                  isLoading={isExecuting}
                  safeModeReady={true}
                />
              )}
              {matchCard(t.repair.sleepWakeFix, t.repair.sleepWakeFixDesc, 'WAKE FIX') && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Refresh />} 
                  title={t.repair.sleepWakeFix} 
                  description={t.repair.sleepWakeFixDesc} 
                  colorClass="blue" 
                  badge="WAKE FIX"
                  onClick={handleSleepWakeFix} 
                  isLoading={isExecuting}
                  safeModeReady={true}
                />
              )}
              {matchCard(t.repair.powerOptionsFix, t.repair.powerOptionsFixDesc, 'POWER') && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Bolt />} 
                  title={t.repair.powerOptionsFix} 
                  description={t.repair.powerOptionsFixDesc} 
                  colorClass="yellow" 
                  badge="POWER"
                  onClick={handlePowerOptionsFix} 
                  isLoading={isExecuting}
                  safeModeReady={true}
                />
              )}
              {matchCard(t.repair.powerOptionsDeepFix, t.repair.powerOptionsDeepFixDesc, 'POWER') && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Bolt />} 
                  title={t.repair.powerOptionsDeepFix} 
                  description={t.repair.powerOptionsDeepFixDesc} 
                  colorClass="orange" 
                  badge="POWER"
                  onClick={handlePowerOptionsDeepFix} 
                  isLoading={isExecuting}
                  safeModeReady={true}
                />
              )}
            </div>
          )}
        </section>
      )}

      {/* OS Configuration Section */}
      {(selectedCategory === 'ALL' || selectedCategory === 'osConfig') && osConfigCardsMatch > 0 && (
        <section className={`border rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 transition-all ${
          isLight ? 'bg-white border-amber-500/30 shadow-amber-500/5' : 'bg-slate-900/40 border-amber-500/20'
        }`}>
          <div 
            onClick={() => toggleSection('osConfig')}
            className="flex items-center justify-between cursor-pointer select-none group/sec"
          >
            <div className="flex items-center gap-3">
              <div className="p-3 bg-amber-600 rounded-2xl shadow-lg shadow-amber-500/20">
                <SYSTEM_ICONS.Settings className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className={`text-[11px] font-black uppercase tracking-widest ${isLight ? 'text-slate-800' : 'text-white'}`}>
                    {lang === 'KO' ? '운영체제 구성 및 설정' : 'OS CONFIGURATION & SETTINGS'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/10 border border-amber-500/20 text-amber-400">
                    {osConfigCardsMatch}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {lang === 'KO' ? '윈도우 설치 일자 및 등록 정보 변경' : 'Modify Windows installation timestamp and registry parameters.'}
                </p>
              </div>
            </div>
            <button className="p-2 rounded-xl text-slate-400 group-hover/sec:text-white transition-colors">
              {expandedSections.osConfig ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
          </div>

          {(expandedSections.osConfig || Boolean(cardSearchQuery)) && (
            <div className="grid grid-cols-1 gap-4 pt-2">
              <ActionCard 
                icon={<SYSTEM_ICONS.Clock />} 
                title={lang === 'KO' ? 'OS 설치 날짜 변경 및 즉시 검증' : 'Change OS Install Date & Real-time Verification'} 
                description={lang === 'KO' ? '윈도우가 설치된 레지스트리(InstallDate, InstallTime) 정보를 변경하고 실시간 무결성을 즉시 검증합니다.' : 'Modifies the registered Windows installation date in registry and immediately verifies integrity.'} 
                colorClass="amber" 
                badge="REGISTRY"
                onClick={() => openModal('OS_INSTALL_DATE', 'Checking...')} 
                isLoading={isExecuting}
                safeModeReady={true}
              />
            </div>
          )}
        </section>
      )}

      {/* Diagnostics & Integrity Tools Section */}
      {(selectedCategory === 'ALL' || selectedCategory === 'diagnostics') && diagnosticsCardsMatch > 0 && (
        <section className={`border rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 transition-all ${
          isLight ? 'bg-white border-blue-500/30 shadow-blue-500/5' : 'bg-slate-900/40 border-blue-500/20'
        }`}>
          <div 
            onClick={() => toggleSection('diagnostics')}
            className="flex items-center justify-between cursor-pointer select-none group/sec"
          >
            <div className="flex items-center gap-3">
              <div className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-500/20">
                <Wrench className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className={`text-[11px] font-black uppercase tracking-widest ${isLight ? 'text-slate-800' : 'text-white'}`}>
                    {lang === 'KO' ? '정밀 시스템 수리 도구' : 'SYSTEM INTEGRITY & DIAGNOSTICS TOOLS'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                    {diagnosticsCardsMatch}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {lang === 'KO' ? '네트워크 스택, CHKDSK, SFC, DISM, GPEDIT, 시간 동기화 및 긴 경로 해제' : 'Network reset, CHKDSK, SFC, DISM, GPEDIT, time sync, and long path enablement.'}
                </p>
              </div>
            </div>
            <button className="p-2 rounded-xl text-slate-400 group-hover/sec:text-white transition-colors">
              {expandedSections.diagnostics ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
          </div>

          {(expandedSections.diagnostics || Boolean(cardSearchQuery)) && (
            <div className="grid grid-cols-1 gap-4 pt-2">
              {matchCard(t.repair.netReset, t.repair.netResetDesc, 'EXTERNAL') && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Refresh />} 
                  title={t.repair.netReset} 
                  description={t.repair.netResetDesc} 
                  colorClass="red" 
                  badge="EXTERNAL"
                  onClick={handleNetworkReset} 
                  isLoading={isExecuting}
                  helpKey="netReset"
                  isHelpMode={isHelpMode}
                  onShowHelp={onShowHelp}
                  safeModeReady={true}
                />
              )}
              
              {matchCard(t.repair.chkdsk, t.repair.chkdskDesc, 'DRIVE_TOOL') && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Success />} 
                  title={t.repair.chkdsk} 
                  description={t.repair.chkdskDesc} 
                  colorClass="yellow" 
                  badge="DRIVE_TOOL"
                  onClick={() => openModal('CHKDSK')} 
                  isLoading={isExecuting}
                  safeModeReady={true}
                />
              )}

              {matchCard(t.repair.sfc, t.repair.sfcDesc, 'EXTERNAL') && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Shield />} 
                  title={t.repair.sfc} 
                  description={t.repair.sfcDesc} 
                  colorClass="blue" 
                  badge="EXTERNAL"
                  onClick={() => runExternal('sfc /scannow', "SFC_INTEGRITY_SCAN", true, true)} 
                  isLoading={isExecuting}
                  safeModeReady={true}
                />
              )}
              
              {matchCard(t.repair.dism, t.repair.dismDesc, 'ADVANCED') && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Shield />} 
                  title={t.repair.dism} 
                  description={t.repair.dismDesc} 
                  colorClass="blue" 
                  badge="ADVANCED"
                  onClick={() => openModal('DISM')} 
                  isLoading={isExecuting}
                  safeModeReady={true}
                />
              )}
              
              {matchCard(t.repair.gpedit, t.repair.gpeditDesc, 'MULTI_MODE') && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Bolt />} 
                  title={t.repair.gpedit} 
                  description={t.repair.gpeditDesc} 
                  colorClass="yellow" 
                  badge="MULTI_MODE"
                  onClick={() => openModal('GPEDIT')} 
                  isLoading={isExecuting}
                  safeModeReady={true}
                />
              )}
              
              {matchCard(t.repair.timeSync, t.repair.timeSyncDesc, 'EXTERNAL') && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Clock />} 
                  title={t.repair.timeSync} 
                  description={t.repair.timeSyncDesc} 
                  colorClass="green" 
                  badge="EXTERNAL"
                  onClick={handleTimeSync} 
                  isLoading={isExecuting}
                  safeModeReady={true}
                />
              )}

              {matchCard(t.repair.longPath, t.repair.longPathDesc) && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.FolderOpen />} 
                  title={t.repair.longPath} 
                  description={t.repair.longPathDesc} 
                  colorClass="indigo" 
                  onClick={() => runSystemAction('repair-enable-long-paths', null, "ENABLE_LONG_PATHS", false, true)} 
                  isLoading={isExecuting}
                  safeModeReady={true}
                />
              )}

              {matchCard(t.repair.explorer, t.repair.explorerDesc) && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Success />} 
                  title={t.repair.explorer} 
                  description={t.repair.explorerDesc} 
                  colorClass="yellow" 
                  onClick={() => runSystemAction('repair-restart-explorer', null, "RESTART_EXPLORER", true, false)} 
                  isLoading={isExecuting}
                  safeModeReady={true}
                />
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default RepairTab;
