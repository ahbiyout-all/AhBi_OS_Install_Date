import React from 'react';
import { SYSTEM_ICONS, I18N, THEMES } from '@/constants';
import { HELP_DATA, HELP_DATA_EN } from '@/constants/helpData';
import ActionCard from '@/components/ActionCard';
import { RunSystemAction } from '@/types';
import { useAppStore } from '@/store/useAppStore';
import { systemApi } from '@/services/systemApi';
import { WinpeDialog } from '@/lib/winpeDialog';
import { safeStorage } from '@/utils/safeStorage';
import { Columns2, Columns3 } from 'lucide-react';

interface MiscTabProps {
  lang: 'KO' | 'EN';
  runSystemAction: RunSystemAction;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
}

const AccordionSection: React.FC<{
  title: string;
  count?: number;
  icon?: React.ReactNode;
  indicatorClass?: string;
  textClass: string;
  children: React.ReactNode;
  isExpanded: boolean;
  onToggle: () => void;
  columnLayout?: 2 | 3;
}> = ({ title, count, icon, indicatorClass, textClass, children, isExpanded, onToggle, columnLayout = 2 }) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1 mb-2">
        <button 
          onClick={onToggle}
          className="flex items-center gap-2 hover:opacity-80 transition-opacity group text-left"
        >
          {indicatorClass && <div className={`w-1.5 h-4 rounded-full ${indicatorClass}`}></div>}
          {icon && icon}
          <h3 className={`font-black uppercase tracking-wider ${textClass}`}>{title}</h3>
          {count !== undefined && (
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-800/80 text-slate-300 border border-slate-700/60 shadow-inner">
              {count}
            </span>
          )}
          <div className="p-1 rounded-lg bg-white/5 group-hover:bg-white/10 transition-colors ml-2">
            <SYSTEM_ICONS.ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} />
          </div>
        </button>
      </div>
      {isExpanded && (
        <div className={`grid grid-cols-1 ${columnLayout === 3 ? 'md:grid-cols-2 xl:grid-cols-3' : 'md:grid-cols-2'} gap-3.5 animate-in slide-in-from-top-2 duration-300`}>
          {children}
        </div>
      )}
    </div>
  );
};

const ExtraTab: React.FC<MiscTabProps> = ({ 
  lang, 
  runSystemAction, 
  isExecuting, 
  isHelpMode, 
  onShowHelp 
}) => {
  const t = I18N[lang];
  const { 
    themeId, setThemeId,
    lang: appLang, setLang,
    isTooltipEnabled, setIsTooltipEnabled,
    targetDrive, setTargetDrive,
    uiScale, setUiScale,
    executionEngine, setExecutionEngine
  } = useAppStore();
  const isLight = THEMES[themeId]?.isLight;

  const [activeActionKey, setActiveActionKey] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedCategory, setSelectedCategory] = React.useState<string>('ALL');
  const [cardColumns, setCardColumns] = React.useState<2 | 3>(() => {
    const saved = safeStorage.getItem('ahbiyout_misc_card_columns');
    return saved === '3' ? 3 : 2; // Default strictly to 2-row/2-column cards layout as requested
  });
  const [expandedCategories, setExpandedCategories] = React.useState<Record<string, boolean>>({
    REPAIR: true,
    NETWORK: true,
    POWER: true,
    CLEAN: false,
    SYSTEM: false,
    THEMES: false,
    UPDATES: false,
    SHARING: false,
    ACCOUNTS: false,
    DISK: false
  });

  const [exclusions, setExclusions] = React.useState<{ paths: string[]; extensions: string[]; processes: string[] }>({
    paths: [],
    extensions: [],
    processes: []
  });
  const [loadingExclusions, setLoadingExclusions] = React.useState(false);
  const [exclusionInput, setExclusionInput] = React.useState('');
  const [exclusionType, setExclusionType] = React.useState<'path' | 'extension' | 'process' | 'auto'>('auto');
  const [inputError, setInputError] = React.useState('');

  const handleBrowsePath = async (browseType: 'file' | 'folder') => {
    try {
      const isDir = browseType === 'folder';
      const res = await systemApi.showOpenDialog({
        title: isDir 
          ? (lang === 'KO' ? '제외할 폴더 선택' : 'Select Folder to Exclude') 
          : (lang === 'KO' ? '제외할 파일 선택' : 'Select File to Exclude'),
        properties: isDir ? ['openDirectory'] : ['openFile'],
      });
      if (!res.canceled && res.filePaths && res.filePaths.length > 0) {
        const selected = res.filePaths[0];
        if (exclusionType === 'auto' && exclusionInput.trim()) {
          setExclusionInput(prev => prev.trim() + '\n' + selected);
        } else {
          setExclusionInput(selected);
        }
        setInputError('');
      }
    } catch (e) {
      console.warn("Failed to open dialog", e);
    }
  };

  const handleBrowseProcess = async () => {
    try {
      const res = await systemApi.showOpenDialog({
        title: lang === 'KO' ? '제외할 프로세스 파일(.exe) 선택' : 'Select Process Executable (.exe)',
        properties: ['openFile'],
        filters: [{ name: 'Executables', extensions: ['exe'] }]
      });
      if (!res.canceled && res.filePaths && res.filePaths.length > 0) {
        const fullPath = res.filePaths[0];
        const filename = fullPath.substring(fullPath.lastIndexOf('\\') + 1).substring(fullPath.lastIndexOf('/') + 1);
        if (exclusionType === 'auto' && exclusionInput.trim()) {
          setExclusionInput(prev => prev.trim() + '\n' + filename);
        } else {
          setExclusionInput(filename);
        }
        setInputError('');
      }
    } catch (e) {
      console.warn("Failed to open process dialog", e);
    }
  };

  const fetchExclusions = React.useCallback(async () => {
    setLoadingExclusions(true);
    try {
      const res = await systemApi.executeSystemAction('defender-get-exclusions');
      if (res.success && res.output) {
        const parsed = JSON.parse(res.output) || {};
        
        const ensureArray = (val: any): string[] => {
          if (!val) return [];
          if (Array.isArray(val)) return val.filter(i => typeof i === 'string' && i.trim() !== '');
          if (typeof val === 'string') return val.trim() ? [val.trim()] : [];
          return [];
        };

        const getVal = (obj: any, ...keys: string[]) => {
          for (const k of keys) {
            if (obj[k] !== undefined) return obj[k];
          }
          return undefined;
        };

        setExclusions({
          paths: ensureArray(getVal(parsed, 'paths', 'Paths')),
          extensions: ensureArray(getVal(parsed, 'extensions', 'Extensions', 'exts', 'Exts')),
          processes: ensureArray(getVal(parsed, 'processes', 'Processes', 'procs', 'Procs'))
        });
      }
    } catch (e) {
      console.warn("Failed to load defender exclusions", e);
    } finally {
      setLoadingExclusions(false);
    }
  }, []);

  React.useEffect(() => {
    fetchExclusions();
  }, [fetchExclusions]);

  const handleAddExclusion = async () => {
    const val = exclusionInput.trim();
    if (!val) {
      setInputError(lang === 'KO' ? '경로, 확장자 또는 프로세스 명을 입력하세요.' : 'Please enter a path, extension, or process.');
      return;
    }
    setInputError('');

    // Split by newlines, semicolons, or commas
    const items = val
      .split(/[\n,;]+/)
      .map(item => item.trim())
      .filter(item => item.length > 0);

    if (items.length === 0) {
      setInputError(lang === 'KO' ? '올바른 예외 항목을 입력하세요.' : 'Please enter a valid exclusion.');
      return;
    }

    try {
      let paths: string[] = [];
      let extensions: string[] = [];
      let processes: string[] = [];

      if (exclusionType === 'auto') {
        for (const item of items) {
          if (item.includes('\\') || item.includes('/') || /^[a-zA-Z]:/i.test(item)) {
            paths.push(item);
          } else if (item.startsWith('.')) {
            extensions.push(item);
          } else if (/\.(exe|dll|sys|bat|cmd)$/i.test(item)) {
            processes.push(item);
          } else if (item.includes('.')) {
            const parts = item.split('.');
            const lastPart = parts[parts.length - 1].toLowerCase();
            if (['exe', 'dll', 'sys', 'bat', 'cmd'].includes(lastPart)) {
              processes.push(item);
            } else {
              extensions.push(item.startsWith('.') ? item : '.' + item);
            }
          } else {
            const lowerItem = item.toLowerCase();
            const commonExts = ['tmp', 'temp', 'log', 'bin', 'cfg', 'ini', 'db', 'zip', 'rar', '7z', 'tar', 'gz', 'iso'];
            if (commonExts.includes(lowerItem)) {
              extensions.push('.' + item);
            } else {
              processes.push(item);
            }
          }
        }
      } else {
        paths = exclusionType === 'path' ? items : [];
        extensions = exclusionType === 'extension' ? items.map(ext => ext.startsWith('.') ? ext : '.' + ext) : [];
        processes = exclusionType === 'process' ? items : [];
      }

      const description = lang === 'KO'
        ? `디펜더 예외 일괄 추가 (항목: ${items.length}개)`
        : `Add Defender exclusions (${items.length} items)`;

      const res = await runSystemAction(
        'defender-bulk-add', 
        { paths, extensions, processes }, 
        description, 
        false
      );
      if (res.success) {
        setExclusionInput('');
        await fetchExclusions();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleRemoveExclusion = async (type: 'path' | 'extension' | 'process', value: string) => {
    try {
      const res = await runSystemAction(
        'defender-remove-exclusion', 
        { type, value }, 
        lang === 'KO' ? `디펜더 예외 삭제: ${value}` : `Remove Defender exclusion: ${value}`, 
        false
      );
      if (res.success) {
        await fetchExclusions();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleExportExclusions = () => {
    let content = `# AHBIYOUT Windows Defender Exclusion Export\r\n`;
    content += `# Generated on: ${new Date().toLocaleString()}\r\n\r\n`;
    
    content += `[Paths]\r\n`;
    exclusions.paths.forEach(p => {
      content += `${p}\r\n`;
    });
    
    content += `\r\n[Extensions]\r\n`;
    exclusions.extensions.forEach(e => {
      content += `${e}\r\n`;
    });
    
    content += `\r\n[Processes]\r\n`;
    exclusions.processes.forEach(pr => {
      content += `${pr}\r\n`;
    });

    try {
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `defender_exclusions_${new Date().toISOString().slice(0, 10)}.txt`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export Error:", err);
    }
  };

  const handleImportExclusions = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = e.target?.result as string;
      if (!text) return;

      const lines = text.split(/\r?\n/);
      let currentSection: 'paths' | 'extensions' | 'processes' | null = null;
      const importedPaths: string[] = [];
      const importedExtensions: string[] = [];
      const importedProcesses: string[] = [];

      for (let line of lines) {
        line = line.trim();
        // Skip comments and empty lines
        if (!line || line.startsWith('#') || line.startsWith(';')) {
          continue;
        }

        // Section markers (case-insensitive)
        const lowLine = line.toLowerCase();
        if (lowLine === '[paths]') {
          currentSection = 'paths';
          continue;
        } else if (lowLine === '[extensions]') {
          currentSection = 'extensions';
          continue;
        } else if (lowLine === '[processes]') {
          currentSection = 'processes';
          continue;
        }

        // Also support key-value pairs (e.g., path=C:\somepath)
        if (line.includes('=')) {
          const parts = line.split('=');
          const key = parts[0].trim().toLowerCase();
          const val = parts.slice(1).join('=').trim();
          if (val) {
            if (key === 'path') {
              importedPaths.push(val);
            } else if (key === 'extension' || key === 'ext') {
              importedExtensions.push(val.startsWith('.') ? val : '.' + val);
            } else if (key === 'process' || key === 'proc') {
              importedProcesses.push(val);
            }
          }
          continue;
        }

        // Standard single item based on current header section
        if (currentSection === 'paths') {
          importedPaths.push(line);
        } else if (currentSection === 'extensions') {
          importedExtensions.push(line.startsWith('.') ? line : '.' + line);
        } else if (currentSection === 'processes') {
          importedProcesses.push(line);
        }
      }

      if (importedPaths.length === 0 && importedExtensions.length === 0 && importedProcesses.length === 0) {
        setInputError(lang === 'KO' ? '가져올 수 있는 예외 항목을 찾지 못했습니다.' : 'No exclusions could be parsed from the file.');
        return;
      }

      // Execute bulk action
      try {
        const res = await runSystemAction(
          'defender-bulk-add',
          { paths: importedPaths, extensions: importedExtensions, processes: importedProcesses },
          lang === 'KO' 
            ? `디펜더 예외 일괄 가져오기 (경로: ${importedPaths.length}개, 확장자: ${importedExtensions.length}개, 프로세스: ${importedProcesses.length}개)` 
            : `Bulk import Defender exclusions (Paths: ${importedPaths.length}, Extensions: ${importedExtensions.length}, Processes: ${importedProcesses.length})`,
          false
        );
        if (res.success) {
          await fetchExclusions();
        }
      } catch (err) {
        console.error("Bulk Import Error:", err);
      }
    };

    reader.readAsText(file);
    // Reset file input value so that the same file can be uploaded again if modified
    event.target.value = '';
  };

  const handleFixPrintSpooler = () => {
    const cmd = `
      Stop-Service -Name Spooler -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:windir\\System32\\spool\\PRINTERS\\*.*" -Force -Recurse -ErrorAction SilentlyContinue
      Start-Service -Name Spooler -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-print-spooler', { cmd }, lang === 'KO' ? '프린터 스풀러 초기화 중...' : 'Resetting Print Spooler...');
  };

  const handleFixWindowsUpdate = () => {
    const cmd = `
      Stop-Service -Name wuauserv -Force -ErrorAction SilentlyContinue
      Stop-Service -Name cryptSvc -Force -ErrorAction SilentlyContinue
      Stop-Service -Name bits -Force -ErrorAction SilentlyContinue
      Stop-Service -Name msiserver -Force -ErrorAction SilentlyContinue
      Rename-Item -Path "$env:windir\\SoftwareDistribution" -NewName "SoftwareDistribution.old" -ErrorAction SilentlyContinue
      Rename-Item -Path "$env:windir\\System32\\catroot2" -NewName "catroot2.old" -ErrorAction SilentlyContinue
      Start-Service -Name wuauserv -ErrorAction SilentlyContinue
      Start-Service -Name cryptSvc -ErrorAction SilentlyContinue
      Start-Service -Name bits -ErrorAction SilentlyContinue
      Start-Service -Name msiserver -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-windows-update', { cmd }, lang === 'KO' ? '업데이트 폴더 초기화 중...' : 'Resetting Windows Update...');
  };

  const handleFixIconCache = () => {
    const cmd = `
      ie4uinit.exe -show
      taskkill /IM explorer.exe /F
      Remove-Item -Path "$env:localappdata\\IconCache.db" -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:localappdata\\Microsoft\\Windows\\Explorer\\iconcache*" -Force -ErrorAction SilentlyContinue
      Start-Process explorer.exe
    `.trim();
    runSystemAction('fix-icon-cache', { cmd }, lang === 'KO' ? '아이콘 캐시 초기화 중...' : 'Resetting Icon Cache...');
  };

  const handleFixNetworkIcon = () => {
    const cmd = `
      Restart-Service -Name NlaSvc -Force -ErrorAction SilentlyContinue
      Restart-Service -Name netprofm -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-network-icon', { cmd }, lang === 'KO' ? '네트워크 아이콘 복구 중...' : 'Fixing Network Icon...');
  };

  const handleResetStore = () => {
    const cmd = `wsreset.exe`.trim();
    runSystemAction('reset-store', { cmd }, lang === 'KO' ? '스토어 초기화 중...' : 'Resetting Windows Store...');
  };

  const handleFlushDNS = () => {
    const cmd = `
      ipconfig /flushdns
      ipconfig /registerdns
      ipconfig /release
      ipconfig /renew
    `.trim();
    runSystemAction('flush-dns', { cmd }, lang === 'KO' ? 'DNS 캐시 초기화 중...' : 'Flushing DNS Cache...');
  };

  const handleRestartAudio = () => {
    const cmd = `
      Restart-Service -Name Audiosrv -Force -ErrorAction SilentlyContinue
      Restart-Service -Name AudioEndpointBuilder -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('restart-audio', { cmd }, lang === 'KO' ? '오디오 서비스 재시작 중...' : 'Restarting Audio Services...');
  };

  const handleFixStartMenu = () => {
    const cmd = `
      Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
      Stop-Process -Name StartMenuExperienceHost -Force -ErrorAction SilentlyContinue
      Stop-Process -Name SearchHost -Force -ErrorAction SilentlyContinue
      Start-Process explorer.exe
    `.trim();
    runSystemAction('fix-start-menu', { cmd }, lang === 'KO' ? '시작 메뉴/작업표시줄 복구 중...' : 'Fixing Start Menu/Taskbar...');
  };

  const handleClearTemp = () => {
    const cmd = `
      Remove-Item -Path "$env:TEMP\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:WINDIR\\Temp\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:WINDIR\\Prefetch\\*" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-temp', { cmd }, lang === 'KO' ? '임시 파일 정리 중...' : 'Clearing Temp Files...');
  };

  const handleRestartBluetooth = () => {
    const cmd = `
      Restart-Service -Name bthserv -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('restart-bluetooth', { cmd }, lang === 'KO' ? '블루투스 서비스 재시작 중...' : 'Restarting Bluetooth Service...');
  };

  const handleResetNetwork = () => {
    const cmd = `
      netsh winsock reset
      netsh int ip reset
    `.trim();
    runSystemAction('reset-network', { cmd }, lang === 'KO' ? 'TCP/IP 및 Winsock 초기화 중...' : 'Resetting TCP/IP & Winsock...');
  };

  const handleClearThumbnails = () => {
    const cmd = `
      Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:localappdata\\Microsoft\\Windows\\Explorer\\thumbcache_*.db" -Force -ErrorAction SilentlyContinue
      Start-Process explorer.exe
    `.trim();
    runSystemAction('clear-thumbnails', { cmd }, lang === 'KO' ? '미리보기 썸네일 캐시 초기화 중...' : 'Clearing Thumbnail Cache...');
  };

  const handleFixTimeSync = () => {
    const cmd = `
      Stop-Service w32time -ErrorAction SilentlyContinue
      w32tm /unregister
      w32tm /register
      Start-Service w32time -ErrorAction SilentlyContinue
      w32tm /resync
    `.trim();
    runSystemAction('fix-time-sync', { cmd }, lang === 'KO' ? '시간 동기화 복구 중...' : 'Fixing Time Sync...');
  };

  const handleResetClipboard = () => {
    const cmd = `
      Restart-Service -Name cbdhsvc* -Force -ErrorAction SilentlyContinue
      echo off | clip
    `.trim();
    runSystemAction('reset-clipboard', { cmd }, lang === 'KO' ? '클립보드 초기화 중...' : 'Resetting Clipboard...');
  };

  const handleFixIME = () => {
    const cmd = `
      Stop-Process -Name ctfmon -Force -ErrorAction SilentlyContinue
      Start-Process "$env:windir\\System32\\ctfmon.exe"
    `.trim();
    runSystemAction('fix-ime', { cmd }, lang === 'KO' ? '한영 전환 복구 중...' : 'Fixing IME...');
  };

  const handleFixSearch = () => {
    const cmd = `
      Stop-Process -Name SearchHost -Force -ErrorAction SilentlyContinue
      Stop-Process -Name SearchUI -Force -ErrorAction SilentlyContinue
      Restart-Service -Name WSearch -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-search', { cmd }, lang === 'KO' ? '윈도우 검색 복구 중...' : 'Fixing Windows Search...');
  };

  const handleFixDefender = () => {
    const cmd = `
      Get-AppxPackage Microsoft.SecHealthUI -AllUsers | Reset-AppxPackage -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-defender', { cmd }, lang === 'KO' ? '윈도우 보안 앱 초기화 중...' : 'Resetting Windows Security...');
  };

  const handleFixDisplayCache = () => {
    const cmd = `
      Remove-Item -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers\\Configuration" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers\\Connectivity" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers\\ScaleFactors" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-display-cache', { cmd }, lang === 'KO' ? '디스플레이 캐시 초기화 중...' : 'Clearing Display Cache...');
  };

  const handleFixInstaller = () => {
    const cmd = `
      Stop-Service -Name msiserver -Force -ErrorAction SilentlyContinue
      msiexec /unregister
      msiexec /regserver
      Start-Service -Name msiserver -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-installer', { cmd }, lang === 'KO' ? 'Windows Installer 복구 중...' : 'Fixing Windows Installer...');
  };

  const handleFixNightLight = () => {
    const cmd = `
      Remove-Item -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\CloudStore\\Store\\DefaultAccount\\Current\\default$windows.data.bluelightreduction.bluelightreductionstate" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\CloudStore\\Store\\DefaultAccount\\Current\\default$windows.data.bluelightreduction.settings" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-night-light', { cmd }, lang === 'KO' ? '야간 모드 복구 중...' : 'Fixing Night Light...');
  };

  const handleFixNotifications = () => {
    const cmd = `
      Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:localappdata\\Microsoft\\Windows\\Notifications\\wpndatabase.db" -Force -ErrorAction SilentlyContinue
      Start-Process explorer.exe
    `.trim();
    runSystemAction('fix-notifications', { cmd }, lang === 'KO' ? '알림 센터 초기화 중...' : 'Resetting Notifications...');
  };

  const handleFixCamera = () => {
    const cmd = `
      Restart-Service -Name FrameServer -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-camera', { cmd }, lang === 'KO' ? '카메라 서비스 재시작 중...' : 'Restarting Camera Service...');
  };

  const handleFixSysMain = () => {
    const cmd = `
      Restart-Service -Name SysMain -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-sysmain', { cmd }, lang === 'KO' ? 'SysMain 서비스 재시작 중...' : 'Restarting SysMain...');
  };

  const handleFixFontCache = () => {
    const cmd = `
      Stop-Service -Name FontCache -Force -ErrorAction SilentlyContinue
      Stop-Service -Name FontCache3.0.0.0 -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:windir\\ServiceProfiles\\LocalService\\AppData\\Local\\FontCache\\*.*" -Force -Recurse -ErrorAction SilentlyContinue
      Start-Service -Name FontCache -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-font-cache', { cmd }, lang === 'KO' ? '폰트 캐시 초기화 중...' : 'Clearing Font Cache...');
  };

  const handleFixBiometrics = () => {
    const cmd = `
      Stop-Service -Name WbioSrvc -Force -ErrorAction SilentlyContinue
      Start-Service -Name WbioSrvc -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-biometrics', { cmd }, lang === 'KO' ? '생체 인식 서비스 재시작 중...' : 'Restarting Biometric Service...');
  };

  const handleFixTaskManager = () => {
    const cmd = `
      Remove-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" -Name "DisableTaskMgr" -ErrorAction SilentlyContinue
      Remove-ItemProperty -Path "HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" -Name "DisableTaskMgr" -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-task-manager', { cmd }, lang === 'KO' ? '작업 관리자 잠금 해제 중...' : 'Unlocking Task Manager...');
  };

  const handleFixDeliveryOpt = () => {
    const cmd = `
      Stop-Service -Name DoSvc -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:windir\\SoftwareDistribution\\DeliveryOptimization\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Start-Service -Name DoSvc -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-delivery-opt', { cmd }, lang === 'KO' ? '전송 최적화 캐시 초기화 중...' : 'Clearing Delivery Optimization Cache...');
  };

  const handleFixQuickAccess = () => {
    const cmd = `
      Remove-Item -Path "$env:APPDATA\\Microsoft\\Windows\\Recent\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:APPDATA\\Microsoft\\Windows\\Recent\\AutomaticDestinations\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:APPDATA\\Microsoft\\Windows\\Recent\\CustomDestinations\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
      Start-Process explorer.exe
    `.trim();
    runSystemAction('fix-quick-access', { cmd }, lang === 'KO' ? '바로 가기/최근 항목 초기화 중...' : 'Clearing Quick Access Cache...');
  };

  const handleFixActivation = () => {
    const cmd = `
      Stop-Service -Name sppsvc -Force -ErrorAction SilentlyContinue
      Start-Service -Name sppsvc -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-activation', { cmd }, lang === 'KO' ? '정품 인증 서비스 재시작 중...' : 'Restarting Software Protection Service...');
  };

  const handleFixGameBar = () => {
    const cmd = `
      Get-AppxPackage Microsoft.XboxGamingOverlay -AllUsers | Reset-AppxPackage -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-game-bar', { cmd }, lang === 'KO' ? 'Xbox Game Bar 초기화 중...' : 'Resetting Xbox Game Bar...');
  };

  const handleFixHyperV = () => {
    const cmd = `
      Restart-Service -Name vmcompute -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-hyper-v', { cmd }, lang === 'KO' ? '가상화 서비스 재시작 중...' : 'Restarting Hyper-V Service...');
  };

  const handleFixLocation = () => {
    const cmd = `
      Restart-Service -Name lfsvc -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-location', { cmd }, lang === 'KO' ? '위치 서비스 재시작 중...' : 'Restarting Location Service...');
  };

  const handleFixTouchpad = () => {
    const cmd = `
      Restart-Service -Name TabletInputService -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-touchpad', { cmd }, lang === 'KO' ? '터치/펜 서비스 재시작 중...' : 'Restarting Touch/Pen Service...');
  };

  const handleFixFirewall = () => {
    const cmd = `
      netsh advfirewall reset
    `.trim();
    runSystemAction('fix-firewall', { cmd }, lang === 'KO' ? '방화벽 설정 초기화 중...' : 'Resetting Windows Firewall...');
  };

  const handleClearEventLogs = () => {
    const cmd = `
      wevtutil el | ForEach-Object { wevtutil cl $_ } -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-event-logs', { cmd }, lang === 'KO' ? '이벤트 로그 초기화 중...' : 'Clearing Event Logs...');
  };

  const handleResetPowerPlans = () => {
    const cmd = `
      powercfg -restoredefaultschemes
    `.trim();
    runSystemAction('reset-power-plans', { cmd }, lang === 'KO' ? '전원 관리 옵션 초기화 중...' : 'Resetting Power Plans...');
  };

  const handleFixSpotlight = () => {
    const cmd = `
      Remove-Item -Path "$env:localappdata\\Packages\\Microsoft.Windows.ContentDeliveryManager_cw5n1h2txyewy\\LocalState\\Assets\\*" -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:localappdata\\Packages\\Microsoft.Windows.ContentDeliveryManager_cw5n1h2txyewy\\Settings\\*" -Force -ErrorAction SilentlyContinue
      Add-AppxPackage -Register "$env:windir\\SystemApps\\Microsoft.Windows.ContentDeliveryManager_cw5n1h2txyewy\\AppxManifest.xml" -DisableDevelopmentMode -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-spotlight', { cmd }, lang === 'KO' ? '잠금화면 배경 복구 중...' : 'Fixing Windows Spotlight...');
  };

  const handleResetWMI = () => {
    const cmd = `
      Stop-Service -Name winmgmt -Force -ErrorAction SilentlyContinue
      winmgmt /resetrepository
      Start-Service -Name winmgmt -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('reset-wmi', { cmd }, lang === 'KO' ? 'WMI 저장소 초기화 중...' : 'Resetting WMI Repository...');
  };

  const handleClearARP = () => {
    const cmd = `
      arp -d *
    `.trim();
    runSystemAction('clear-arp', { cmd }, lang === 'KO' ? 'ARP 캐시 초기화 중...' : 'Clearing ARP Cache...');
  };

  const handleResetGPO = () => {
    const cmd = `
      Remove-Item -Path "$env:windir\\System32\\GroupPolicyUsers" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:windir\\System32\\GroupPolicy" -Recurse -Force -ErrorAction SilentlyContinue
      gpupdate /force
    `.trim();
    runSystemAction('reset-gpo', { cmd }, lang === 'KO' ? '그룹 정책 초기화 중...' : 'Resetting Group Policy...');
  };

  const handleClearWER = () => {
    const cmd = `
      Remove-Item -Path "$env:ProgramData\\Microsoft\\Windows\\WER\\ReportArchive\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:ProgramData\\Microsoft\\Windows\\WER\\ReportQueue\\*" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-wer', { cmd }, lang === 'KO' ? '오류 보고 파일 정리 중...' : 'Clearing WER Archive...');
  };

  const handleRestartDWM = () => {
    const cmd = `
      Stop-Process -Name dwm -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('restart-dwm', { cmd }, lang === 'KO' ? '데스크톱 창 관리자 재시작 중...' : 'Restarting DWM...');
  };

  const handleResetHosts = () => {
    const cmd = `
      $hostsPath = "$env:windir\\System32\\drivers\\etc\\hosts"
      $defaultHosts = "# Copyright (c) 1993-2009 Microsoft Corp.\`r\`n#\`r\`n# This is a sample HOSTS file used by Microsoft TCP/IP for Windows.\`r\`n#\`r\`n127.0.0.1 localhost\`r\`n::1 localhost"
      Set-Content -Path $hostsPath -Value $defaultHosts -Force
    `.trim();
    runSystemAction('reset-hosts', { cmd }, lang === 'KO' ? 'Hosts 파일 초기화 중...' : 'Resetting Hosts File...');
  };

  const handleFixShellExp = () => {
    const cmd = `
      Stop-Process -Name ShellExperienceHost -Force -ErrorAction SilentlyContinue
      Stop-Process -Name StartMenuExperienceHost -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-shell-exp', { cmd }, lang === 'KO' ? '팝업 UI 프로세스 재시작 중...' : 'Restarting Shell Experience Host...');
  };

  const handleReRegisterApps = () => {
    const cmd = `
      Get-AppXPackage -AllUsers | Foreach {Add-AppxPackage -DisableDevelopmentMode -Register "$($_.InstallLocation)\\AppXManifest.xml"} -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('re-register-apps', { cmd }, lang === 'KO' ? '기본 앱 재등록 중...' : 'Re-registering Apps...');
  };

  const handleClearDefenderHistory = () => {
    const cmd = `
      Remove-Item -Path "$env:ProgramData\\Microsoft\\Windows Defender\\Scans\\History\\Service\\*" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-defender-history', { cmd }, lang === 'KO' ? '디펜더 기록 삭제 중...' : 'Clearing Defender History...');
  };

  const handleResetFolderViews = () => {
    const cmd = `
      Remove-Item -Path "HKCU:\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\Shell\\BagMRU" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "HKCU:\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\Shell\\Bags" -Recurse -Force -ErrorAction SilentlyContinue
      Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
      Start-Process explorer.exe
    `.trim();
    runSystemAction('reset-folder-views', { cmd }, lang === 'KO' ? '폴더 보기 설정 초기화 중...' : 'Resetting Folder Views...');
  };

  const handleFixRecycleBin = () => {
    const cmd = `
      Remove-Item -Path "$env:SystemDrive\\$Recycle.bin" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-recycle-bin', { cmd }, lang === 'KO' ? '휴지통 복구 중...' : 'Fixing Recycle Bin...');
  };

  const handleFixAutoTuning = () => {
    const cmd = `
      netsh int tcp set global autotuninglevel=normal
    `.trim();
    runSystemAction('fix-auto-tuning', { cmd }, lang === 'KO' ? 'TCP 자동 튜닝 복구 중...' : 'Fixing TCP Auto-Tuning...');
  };

  const handleClearBitsQueue = () => {
    const cmd = `
      bitsadmin /reset /allusers
    `.trim();
    runSystemAction('clear-bits-queue', { cmd }, lang === 'KO' ? 'BITS 대기열 초기화 중...' : 'Clearing BITS Queue...');
  };

  const handleResetNgc = () => {
    const cmd = `
      Takeown /f "$env:windir\\ServiceProfiles\\LocalService\\AppData\\Local\\Microsoft\\Ngc" /r /d y
      icacls "$env:windir\\ServiceProfiles\\LocalService\\AppData\\Local\\Microsoft\\Ngc" /grant administrators:F /t
      Remove-Item -Path "$env:windir\\ServiceProfiles\\LocalService\\AppData\\Local\\Microsoft\\Ngc\\*" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('reset-ngc', { cmd }, lang === 'KO' ? 'PIN 데이터 초기화 중...' : 'Resetting PIN Data...');
  };

  const handleRestartVSS = () => {
    const cmd = `
      Stop-Service -Name vss -Force -ErrorAction SilentlyContinue
      Start-Service -Name vss -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('restart-vss', { cmd }, lang === 'KO' ? 'VSS 서비스 재시작 중...' : 'Restarting VSS...');
  };

  const handleClearRDPHistory = () => {
    const cmd = `
      Remove-Item -Path "HKCU:\\Software\\Microsoft\\Terminal Server Client\\Default" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "HKCU:\\Software\\Microsoft\\Terminal Server Client\\Servers" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:USERPROFILE\\Documents\\Default.rdp" -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-rdp-history', { cmd }, lang === 'KO' ? 'RDP 기록 삭제 중...' : 'Clearing RDP History...');
  };

  const handleSetNetworkPrivate = () => {
    const cmd = `
      Get-NetConnectionProfile | Set-NetConnectionProfile -NetworkCategory Private
    `.trim();
    runSystemAction('set-network-private', { cmd }, lang === 'KO' ? '네트워크 프로필 변경 중...' : 'Setting Network to Private...');
  };

  const handleFixWUPolicies = () => {
    const cmd = `
      Remove-Item -Path "HKLM:\\Software\\Policies\\Microsoft\\Windows\\WindowsUpdate" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "HKCU:\\Software\\Policies\\Microsoft\\Windows\\WindowsUpdate" -Recurse -Force -ErrorAction SilentlyContinue
      Restart-Service -Name wuauserv -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-wu-policies', { cmd }, lang === 'KO' ? '업데이트 정책 초기화 중...' : 'Resetting Update Policies...');
  };

  const handleFixAudioMixer = () => {
    const cmd = `
      Remove-Item -Path "HKCU:\\Software\\Microsoft\\Internet Explorer\\LowRegistry\\Audio\\PolicyConfig\\PropertyStore" -Recurse -Force -ErrorAction SilentlyContinue
      Restart-Service -Name Audiosrv -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-audio-mixer', { cmd }, lang === 'KO' ? '볼륨 믹서 초기화 중...' : 'Resetting Audio Mixer...');
  };

  const handleFixTrayIcons = () => {
    const cmd = `
      Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
      Remove-ItemProperty -Path "HKCU:\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\TrayNotify" -Name "IconStreams" -ErrorAction SilentlyContinue
      Remove-ItemProperty -Path "HKCU:\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\TrayNotify" -Name "PastIconsStream" -ErrorAction SilentlyContinue
      Start-Process explorer.exe
    `.trim();
    runSystemAction('fix-tray-icons', { cmd }, lang === 'KO' ? '트레이 아이콘 초기화 중...' : 'Resetting Tray Icons...');
  };

  const handleClearActivityHistory = () => {
    const cmd = `
      Remove-Item -Path "$env:localappdata\\ConnectedDevicesPlatform\\*" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-activity-history', { cmd }, lang === 'KO' ? '활동 기록 삭제 중...' : 'Clearing Activity History...');
  };

  const handleClearRDPCache = () => {
    const cmd = `
      Remove-Item -Path "$env:localappdata\\Microsoft\\Terminal Server Client\\Cache\\*" -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-rdp-cache', { cmd }, lang === 'KO' ? 'RDP 캐시 삭제 중...' : 'Clearing RDP Cache...');
  };

  const handleRestartNetAdapters = () => {
    const cmd = `
      Get-NetAdapter | Restart-NetAdapter -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('restart-net-adapters', { cmd }, lang === 'KO' ? '네트워크 어댑터 재시작 중...' : 'Restarting Network Adapters...');
  };

  const handleClearRunHistory = () => {
    const cmd = `
      Remove-Item -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\RunMRU" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-run-history', { cmd }, lang === 'KO' ? '실행 기록 삭제 중...' : 'Clearing Run History...');
  };

  const handleClearExplorerSearch = () => {
    const cmd = `
      Remove-Item -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\WordWheelQuery" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-explorer-search', { cmd }, lang === 'KO' ? '탐색기 검색 기록 삭제 중...' : 'Clearing Explorer Search...');
  };

  const handleResetPerfCounters = () => {
    const cmd = `
      lodctr /r
    `.trim();
    runSystemAction('reset-perf-counters', { cmd }, lang === 'KO' ? '성능 카운터 초기화 중...' : 'Resetting Performance Counters...');
  };

  const handleResetWinHTTPProxy = () => {
    const cmd = `
      netsh winhttp reset proxy
    `.trim();
    runSystemAction('reset-winhttp-proxy', { cmd }, lang === 'KO' ? 'WinHTTP 프록시 초기화 중...' : 'Resetting WinHTTP Proxy...');
  };

  const handleClearWUCache = () => {
    const cmd = `
      Stop-Service -Name wuauserv -Force -ErrorAction SilentlyContinue
      Stop-Service -Name bits -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:windir\\SoftwareDistribution\\Download\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Start-Service -Name wuauserv -ErrorAction SilentlyContinue
      Start-Service -Name bits -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-wu-cache', { cmd }, lang === 'KO' ? '윈도우 업데이트 캐시 삭제 중...' : 'Clearing Windows Update Cache...');
  };

  const handleResetNetworkProfiles = () => {
    const cmd = `
      Remove-Item -Path "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\NetworkList\\Profiles\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Restart-Service -Name nlasvc -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('reset-network-profiles', { cmd }, lang === 'KO' ? '네트워크 프로필 초기화 중...' : 'Resetting Network Profiles...');
  };

  const handleKillMsiExec = () => {
    const cmd = `
      Stop-Process -Name msiexec -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('kill-msiexec', { cmd }, lang === 'KO' ? '설치 프로세스 강제 종료 중...' : 'Killing Installer Processes...');
  };

  const handleResetDefenderSigs = () => {
    const cmd = `
      & "$env:ProgramFiles\\Windows Defender\\MpCmdRun.exe" -RemoveDefinitions -All
      & "$env:ProgramFiles\\Windows Defender\\MpCmdRun.exe" -SignatureUpdate
    `.trim();
    runSystemAction('reset-defender-sigs', { cmd }, lang === 'KO' ? '디펜더 엔진/시그니처 초기화 중...' : 'Resetting Defender Signatures...');
  };

  const handleRestartVaultSvc = () => {
    const cmd = `
      Restart-Service -Name VaultSvc -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('restart-vaultsvc', { cmd }, lang === 'KO' ? '자격 증명 관리자 재시작 중...' : 'Restarting Credential Manager...');
  };

  const handleRestartAudioEndpoint = () => {
    const cmd = `
      Restart-Service -Name AudioEndpointBuilder -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('restart-audio-endpoint', { cmd }, lang === 'KO' ? '오디오 엔드포인트 재시작 중...' : 'Restarting Audio Endpoint Builder...');
  };

  const handleClearPrefetch = () => {
    const cmd = `
      Remove-Item -Path "$env:windir\\Prefetch\\*" -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-prefetch', { cmd }, lang === 'KO' ? 'Prefetch 캐시 삭제 중...' : 'Clearing Prefetch Cache...');
  };

  const handleDeletePendingXml = () => {
    const cmd = `
      Takeown /f "$env:windir\\WinSxS\\pending.xml" /a
      icacls "$env:windir\\WinSxS\\pending.xml" /grant administrators:F
      Remove-Item -Path "$env:windir\\WinSxS\\pending.xml" -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('delete-pending-xml', { cmd }, lang === 'KO' ? '보류 중인 업데이트 파일 삭제 중...' : 'Deleting Pending Update XML...');
  };

  const handleClearStoreCache = () => {
    const cmd = `
      Remove-Item -Path "$env:localappdata\\Packages\\Microsoft.WindowsStore_8wekyb3d8bbwe\\LocalCache\\*" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-store-cache', { cmd }, lang === 'KO' ? '스토어 로컬 캐시 삭제 중...' : 'Clearing Store Local Cache...');
  };

  const handleRebuildSearchIndex = () => {
    const cmd = `
      Stop-Service -Name WSearch -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:ProgramData\\Microsoft\\Search\\Data\\Applications\\Windows\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Start-Service -Name WSearch -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('rebuild-search-index', { cmd }, lang === 'KO' ? '검색 인덱스 재구축 중...' : 'Rebuilding Search Index...');
  };

  const handleFixOneDrive = () => {
    const cmd = `
      $onedrive = "$env:localappdata\\Microsoft\\OneDrive\\onedrive.exe"
      if (Test-Path $onedrive) {
        Start-Process $onedrive -ArgumentList "/reset" -Wait -NoNewWindow
        Start-Process $onedrive
      } else {
        $onedrive = "$env:ProgramFiles\\Microsoft OneDrive\\onedrive.exe"
        if (Test-Path $onedrive) {
          Start-Process $onedrive -ArgumentList "/reset" -Wait -NoNewWindow
          Start-Process $onedrive
        }
      }
    `.trim();
    runSystemAction('fix-onedrive', { cmd }, lang === 'KO' ? 'OneDrive 초기화 중...' : 'Resetting OneDrive...');
  };

  const handleClearCrashDumps = () => {
    const cmd = `
      Remove-Item -Path "$env:windir\\Minidump\\*" -Force -Recurse -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:windir\\MEMORY.DMP" -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:localappdata\\CrashDumps\\*" -Force -Recurse -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-crash-dumps', { cmd }, lang === 'KO' ? '크래시 덤프 삭제 중...' : 'Clearing Crash Dumps...');
  };

  const handleClearDirectXCache = () => {
    const cmd = `
      Remove-Item -Path "$env:localappdata\\D3DSCache\\*" -Force -Recurse -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:localappdata\\NVIDIA\\GLCache\\*" -Force -Recurse -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:localappdata\\AMD\\DxCache\\*" -Force -Recurse -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-directx-cache', { cmd }, lang === 'KO' ? 'DirectX 캐시 삭제 중...' : 'Clearing DirectX Cache...');
  };

  const handleFixAppReadiness = () => {
    const cmd = `
      Restart-Service -Name AppReadiness -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-app-readiness', { cmd }, lang === 'KO' ? 'App Readiness 재시작 중...' : 'Restarting App Readiness...');
  };

  const handleClearRecentDocs = () => {
    const cmd = `
      Remove-Item -Path "$env:appdata\\Microsoft\\Windows\\Recent\\*" -Force -Recurse -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:appdata\\Microsoft\\Windows\\Recent\\AutomaticDestinations\\*" -Force -Recurse -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:appdata\\Microsoft\\Windows\\Recent\\CustomDestinations\\*" -Force -Recurse -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-recent-docs', { cmd }, lang === 'KO' ? '최근 문서 기록 삭제 중...' : 'Clearing Recent Docs...');
  };

  const handleFixWLANAutoConfig = () => {
    const cmd = `
      Restart-Service -Name WlanSvc -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-wlan-autoconfig', { cmd }, lang === 'KO' ? 'WLAN AutoConfig 재시작 중...' : 'Restarting WLAN AutoConfig...');
  };

  const handleClearCatroot2 = () => {
    const cmd = `
      Stop-Service -Name cryptsvc -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:windir\\System32\\catroot2\\*" -Force -Recurse -ErrorAction SilentlyContinue
      Start-Service -Name cryptsvc -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-catroot2', { cmd }, lang === 'KO' ? 'Catroot2 초기화 중...' : 'Clearing Catroot2...');
  };

  const handleFixXboxLive = () => {
    const cmd = `
      Restart-Service -Name XblAuthManager -Force -ErrorAction SilentlyContinue
      Restart-Service -Name XblGameSave -Force -ErrorAction SilentlyContinue
      Restart-Service -Name XboxNetApiSvc -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-xbox-live', { cmd }, lang === 'KO' ? 'Xbox 서비스 재시작 중...' : 'Restarting Xbox Services...');
  };

  const handleClearSystemRestore = () => {
    const cmd = `
      vssadmin delete shadows /all /quiet
    `.trim();
    runSystemAction('clear-system-restore', { cmd }, lang === 'KO' ? '시스템 복원 지점 삭제 중...' : 'Deleting System Restore Points...');
  };

  const handleFixPrintQueue = () => {
    const cmd = `
      Stop-Service -Name Spooler -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:windir\\System32\\spool\\PRINTERS\\*" -Force -Recurse -ErrorAction SilentlyContinue
      Start-Service -Name Spooler -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-print-queue', { cmd }, lang === 'KO' ? '인쇄 대기열 삭제 중...' : 'Clearing Print Queue...');
  };

  const handleResetTCPGlobal = () => {
    const cmd = `
      netsh int tcp reset
    `.trim();
    runSystemAction('reset-tcp-global', { cmd }, lang === 'KO' ? 'TCP 글로벌 파라미터 초기화 중...' : 'Resetting TCP Global Parameters...');
  };

  const handleFixWWANAutoConfig = () => {
    const cmd = `
      Restart-Service -Name WwanSvc -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-wwan-autoconfig', { cmd }, lang === 'KO' ? 'WWAN AutoConfig 재시작 중...' : 'Restarting WWAN AutoConfig...');
  };

  const handleClearWindowsOld = () => {
    const cmd = `
      if (Test-Path "$env:SystemDrive\\Windows.old") {
        takeown /F "$env:SystemDrive\\Windows.old" /A /R /D Y 2>$null
        icacls "$env:SystemDrive\\Windows.old" /grant Administrators:F /T /C /Q 2>$null
        Remove-Item -Path "$env:SystemDrive\\Windows.old" -Recurse -Force -ErrorAction SilentlyContinue
        Write-Host "Windows.old folder cleaned successfully."
      } else {
        Write-Host "Windows.old folder does not exist."
      }
    `.trim();
    return runSystemAction('clear-windows-old', { cmd }, lang === 'KO' ? 'Windows.old 폴더 권한 획득 및 삭제 중...' : 'Acquiring Ownership and Deleting Windows.old...');
  };

  const handleResetWinsat = () => {
    const cmd = `
      Remove-Item -Path "$env:windir\\Performance\\WinSAT\\DataStore\\*" -Force -Recurse -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('reset-winsat', { cmd }, lang === 'KO' ? 'WinSAT 데이터 삭제 중...' : 'Clearing WinSAT Data...');
  };

  const handleFixPnP = () => {
    const cmd = `
      Restart-Service -Name PlugPlay -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('fix-pnp', { cmd }, lang === 'KO' ? '플러그 앤 플레이 재시작 중...' : 'Restarting Plug and Play...');
  };

  const handleClearBranchCache = () => {
    const cmd = `
      Clear-BCCache -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-branchcache', { cmd }, lang === 'KO' ? 'BranchCache 초기화 중...' : 'Clearing BranchCache...');
  };

  const handleResetWinRM = () => {
    const cmd = `
      winrm quickconfig -q
      Restart-Service -Name WinRM -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('reset-winrm', { cmd }, lang === 'KO' ? 'WinRM 초기화 중...' : 'Resetting WinRM...');
  };

  const handleClearSteamCache = () => {
    const cmd = `
      $steamPath = (Get-ItemProperty -Path "HKCU:\\Software\\Valve\\Steam" -Name "SteamPath" -ErrorAction SilentlyContinue).SteamPath
      if ($steamPath) {
        $steamPath = $steamPath -replace '/', '\\'
        Remove-Item -Path "$steamPath\\appcache\\*" -Force -Recurse -ErrorAction SilentlyContinue
        Remove-Item -Path "$steamPath\\depotcache\\*" -Force -Recurse -ErrorAction SilentlyContinue
      }
    `.trim();
    runSystemAction('clear-steam-cache', { cmd }, lang === 'KO' ? 'Steam 캐시 삭제 중...' : 'Clearing Steam Cache...');
  };

  const handleRepairEdge = () => {
    const cmd = `
      Get-AppXPackage -AllUsers -Name Microsoft.MicrosoftEdge | Foreach {Add-AppxPackage -DisableDevelopmentMode -Register "$($_.InstallLocation)\\AppXManifest.xml" -Verbose}
    `.trim();
    runSystemAction('repair-edge', { cmd }, lang === 'KO' ? 'Edge 브라우저 복구 중...' : 'Repairing Microsoft Edge...');
  };

  const handleDisableHibernation = () => {
    const cmd = `
      powercfg /h off
    `.trim();
    runSystemAction('disable-hibernation', { cmd }, lang === 'KO' ? '최대 절전 모드 끄기 중...' : 'Disabling Hibernation...');
  };

  const handleFixMsiExecReg = () => {
    const cmd = `
      msiexec /unreg
      msiexec /regserver
    `.trim();
    runSystemAction('fix-msiexec-reg', { cmd }, lang === 'KO' ? 'Windows Installer 재등록 중...' : 'Re-registering Windows Installer...');
  };

  const handleClearWUDataStore = () => {
    const cmd = `
      Stop-Service -Name wuauserv -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:windir\\SoftwareDistribution\\DataStore\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Start-Service -Name wuauserv -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-wu-datastore', { cmd }, lang === 'KO' ? '업데이트 기록(DataStore) 삭제 중...' : 'Clearing Update DataStore...');
  };

  const handleClearDefenderQuarantine = () => {
    const cmd = `
      Remove-Item -Path "$env:ProgramData\\Microsoft\\Windows Defender\\Quarantine\\*" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-defender-quarantine', { cmd }, lang === 'KO' ? '디펜더 격리소 비우기 중...' : 'Clearing Defender Quarantine...');
  };

  const handleClearTelemetryLogs = () => {
    const cmd = `
      Stop-Service -Name DiagTrack -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:ProgramData\\Microsoft\\Diagnosis\\ETLLogs\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Start-Service -Name DiagTrack -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-telemetry-logs', { cmd }, lang === 'KO' ? '원격 분석(Telemetry) 로그 삭제 중...' : 'Clearing Telemetry Logs...');
  };

  const handleRestartTaskScheduler = () => {
    const cmd = `
      Restart-Service -Name Schedule -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('restart-task-scheduler', { cmd }, lang === 'KO' ? '작업 스케줄러 재시작 중...' : 'Restarting Task Scheduler...');
  };

  const handleClearSetupLogs = () => {
    const cmd = `
      Remove-Item -Path "$env:windir\\Panther\\*" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-setup-logs', { cmd }, lang === 'KO' ? 'Windows 설치 로그 삭제 중...' : 'Clearing Setup Logs...');
  };

  const handleClearWULogs = () => {
    const cmd = `
      Remove-Item -Path "$env:windir\\Logs\\WindowsUpdate\\*" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-wu-logs', { cmd }, lang === 'KO' ? '업데이트 로그 삭제 중...' : 'Clearing Update Logs...');
  };

  const handleClearDWriteCache = () => {
    const cmd = `
      Remove-Item -Path "$env:localappdata\\Microsoft\\Windows\\DWrite\\*" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-dwrite-cache', { cmd }, lang === 'KO' ? 'DirectWrite 폰트 캐시 삭제 중...' : 'Clearing DirectWrite Cache...');
  };

  const handleRestartWscsvc = () => {
    const cmd = `
      Restart-Service -Name wscsvc -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('restart-wscsvc', { cmd }, lang === 'KO' ? '보안 센터 서비스 재시작 중...' : 'Restarting Security Center...');
  };

  const handleClearDiagCache = () => {
    const cmd = `
      Remove-Item -Path "$env:localappdata\\Diagnostics\\*" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-diag-cache', { cmd }, lang === 'KO' ? '문제 해결사 캐시 삭제 중...' : 'Clearing Diagnostics Cache...');
  };

  const handleResetTaskbarToolbars = () => {
    const cmd = `
      Remove-Item -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Streams\\Desktop" -Force -ErrorAction SilentlyContinue
      Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('reset-taskbar-toolbars', { cmd }, lang === 'KO' ? '작업표시줄 도구 모음 초기화 중...' : 'Resetting Taskbar Toolbars...');
  };

  const handleClearWMPCache = () => {
    const cmd = `
      Remove-Item -Path "$env:localappdata\\Microsoft\\Media Player\\*" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-wmp-cache', { cmd }, lang === 'KO' ? '미디어 플레이어 캐시 삭제 중...' : 'Clearing Media Player Cache...');
  };

  const handleResetSearchApp = () => {
    const cmd = `
      Get-AppxPackage Microsoft.Windows.Search | Reset-AppxPackage -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('reset-search-app', { cmd }, lang === 'KO' ? 'Windows Search 앱 초기화 중...' : 'Resetting Windows Search App...');
  };

  const handleClearDeliveryOptCache = () => {
    const cmd = `
      Remove-Item -Path "$env:windir\\SoftwareDistribution\\DeliveryOptimization\\*" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('clear-delivery-opt-cache', { cmd }, lang === 'KO' ? '전송 최적화 캐시 삭제 중...' : 'Clearing Delivery Optimization Cache...');
  };

  const handleEnableGameMode = () => {
    const cmd = `
      Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\GameBar" -Name "AutoGameModeEnabled" -Value 1 -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('enable-game-mode', { cmd }, lang === 'KO' ? '게임 모드 강제 활성화 중...' : 'Enabling Game Mode...');
  };

  const handleResetPhotosApp = () => {
    const cmd = `
      Get-AppxPackage Microsoft.Windows.Photos | Reset-AppxPackage -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('reset-photos-app', { cmd }, lang === 'KO' ? '사진 앱 초기화 중...' : 'Resetting Photos App...');
  };

  const handleResetSnippingTool = () => {
    const cmd = `
      Get-AppxPackage Microsoft.ScreenSketch | Reset-AppxPackage -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('reset-snipping-tool', { cmd }, lang === 'KO' ? '캡처 도구 초기화 중...' : 'Resetting Snipping Tool...');
  };

  const handleResetCalculator = () => {
    const cmd = `
      Get-AppxPackage Microsoft.WindowsCalculator | Reset-AppxPackage -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('reset-calculator', { cmd }, lang === 'KO' ? '계산기 앱 초기화 중...' : 'Resetting Calculator App...');
  };

  const handleResetStickyNotes = () => {
    const cmd = `
      Get-AppxPackage Microsoft.MicrosoftStickyNotes | Reset-AppxPackage -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('reset-sticky-notes', { cmd }, lang === 'KO' ? '스티커 메모 초기화 중...' : 'Resetting Sticky Notes...');
  };

  const handleResetTerminal = () => {
    const cmd = `
      Remove-Item -Path "$env:localappdata\\Packages\\Microsoft.WindowsTerminal_8wekyb3d8bbwe\\LocalState\\settings.json" -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('reset-terminal', { cmd }, lang === 'KO' ? 'Windows Terminal 설정 초기화 중...' : 'Resetting Windows Terminal...');
  };

  const handleEnableUltimatePerformance = () => {
    const cmd = `
      powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61
    `.trim();
    runSystemAction('enable-ultimate-performance', { cmd }, lang === 'KO' ? '최고의 성능 전원 옵션 활성화 중...' : 'Enabling Ultimate Performance Plan...');
  };

  const handleDisableUsbSelectiveSuspend = () => {
    const cmd = `
      powercfg /setacvalueindex SCHEME_CURRENT 2a737441-1930-4402-8d77-b2bea1222653 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0
      powercfg /setdcvalueindex SCHEME_CURRENT 2a737441-1930-4402-8d77-b2bea1222653 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0
      powercfg /setactive SCHEME_CURRENT
    `.trim();
    runSystemAction('disable-usb-selective-suspend', { cmd }, lang === 'KO' ? 'USB 선택적 절전 모드 끄는 중...' : 'Disabling USB Selective Suspend...');
  };

  const handleDisablePcieLspm = () => {
    const cmd = `
      powercfg /setacvalueindex SCHEME_CURRENT 501a4d13-42af-4429-9fd1-a8218c268e20 ee12f906-d277-404b-b6da-e5fa1a576df5 0
      powercfg /setdcvalueindex SCHEME_CURRENT 501a4d13-42af-4429-9fd1-a8218c268e20 ee12f906-d277-404b-b6da-e5fa1a576df5 0
      powercfg /setactive SCHEME_CURRENT
    `.trim();
    runSystemAction('disable-pcie-lspm', { cmd }, lang === 'KO' ? 'PCIe 링크 상태 전원 관리 끄는 중...' : 'Disabling PCIe Link State Power Management...');
  };

  const handleGenerateBatteryReport = () => {
    const cmd = `
      powercfg /batteryreport /output "C:\\battery-report.html"
      Invoke-Item "C:\\battery-report.html"
    `.trim();
    runSystemAction('generate-battery-report', { cmd }, lang === 'KO' ? '배터리 보고서 생성 중...' : 'Generating Battery Report...');
  };

  const handleClearPagefileOnShutdown = () => {
    const cmd = `
      Set-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management" -Name "ClearPageFileAtShutdown" -Value 1 -Type DWord -Force
    `.trim();
    runSystemAction('clear-pagefile-on-shutdown', { cmd }, lang === 'KO' ? '종료 시 Pagefile 초기화 설정 중...' : 'Setting Clear Pagefile on Shutdown...');
  };

  const handleRebuildPerfCounters = () => {
    const cmd = `
      lodctr /R
    `.trim();
    runSystemAction('rebuild-perf-counters', { cmd }, lang === 'KO' ? '성능 카운터 재구축 중...' : 'Rebuilding Performance Counters...');
  };

  const handleDisableVbs = () => {
    const cmd = `
      Set-ItemProperty -Path "HKLM:\\System\\CurrentControlSet\\Control\\DeviceGuard" -Name "EnableVirtualizationBasedSecurity" -Value 0 -Type DWord -Force
    `.trim();
    runSystemAction('disable-vbs', { cmd }, lang === 'KO' ? 'VBS 비활성화 중...' : 'Disabling VBS...');
  };

  const handleDisableWebSearch = () => {
    const cmd = `
      New-Item -Path "HKCU:\\Software\\Policies\\Microsoft\\Windows\\Explorer" -Force -ErrorAction SilentlyContinue
      Set-ItemProperty -Path "HKCU:\\Software\\Policies\\Microsoft\\Windows\\Explorer" -Name "DisableSearchBoxSuggestions" -Value 1 -Type DWord -Force
    `.trim();
    runSystemAction('disable-web-search', { cmd }, lang === 'KO' ? '웹 검색 차단 중...' : 'Disabling Web Search...');
  };

  const handleResetSecPol = () => {
    const cmd = `
      secedit /configure /cfg $env:windir\\inf\\defltbase.inf /db defltbase.sdb /verbose
    `.trim();
    runSystemAction('reset-secpol', { cmd }, lang === 'KO' ? '보안 정책 초기화 중...' : 'Resetting Security Policy...');
  };

  const handleDisableBackgroundApps = () => {
    const cmd = `
      New-Item -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications" -Force -ErrorAction SilentlyContinue
      Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\BackgroundAccessApplications" -Name "GlobalUserDisabled" -Value 1 -Type DWord -Force
      New-Item -Path "HKLM:\\Software\\Policies\\Microsoft\\Windows\\AppPrivacy" -Force -ErrorAction SilentlyContinue
      Set-ItemProperty -Path "HKLM:\\Software\\Policies\\Microsoft\\Windows\\AppPrivacy" -Name "LetAppsRunInBackground" -Value 2 -Type DWord -Force
    `.trim();
    runSystemAction('disable-background-apps', { cmd }, lang === 'KO' ? '백그라운드 앱 차단 중...' : 'Disabling Background Apps...');
  };

    const handleDisableTelemetry = () => {
    const cmd = `
      Set-ItemProperty -Path "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection" -Name "AllowTelemetry" -Value 0 -Type DWord -Force -ErrorAction SilentlyContinue
      Stop-Service -Name DiagTrack -Force -ErrorAction SilentlyContinue
      Set-Service -Name DiagTrack -StartupType Disabled -ErrorAction SilentlyContinue
      Stop-Service -Name dmwappushservice -Force -ErrorAction SilentlyContinue
      Set-Service -Name dmwappushservice -StartupType Disabled -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('disable-telemetry', { cmd }, lang === 'KO' ? '윈도우 원격 분석 차단 중...' : 'Blocking Windows Telemetry...');
  };

  const handleEnableVerboseStatus = () => {
    const cmd = `
      Set-ItemProperty -Path "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" -Name "verbosestatus" -Value 1 -Type DWord -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('enable-verbose-status', { cmd }, lang === 'KO' ? '상세 상태 표시 설정 중...' : 'Enabling Verbose Status...');
  };

  const handleDisableUac = () => {
    const cmd = `
      Set-ItemProperty -Path "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" -Name "EnableLUA" -Value 0 -Type DWord -Force -ErrorAction SilentlyContinue
      Set-ItemProperty -Path "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" -Name "ConsentPromptBehaviorAdmin" -Value 0 -Type DWord -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('disable-uac', { cmd }, lang === 'KO' ? 'UAC 비활성화 중...' : 'Disabling UAC...');
  };

  const handleTakeOwnership = () => {
    const cmd = `
      $path = "HKCR:\\*\\shell\\runas"
      New-Item -Path $path -Force | Out-Null
      Set-ItemProperty -Path $path -Name "(default)" -Value "Take Ownership"
      Set-ItemProperty -Path $path -Name "NoWorkingDirectory" -Value ""
      Set-ItemProperty -Path $path -Name "Position" -Value "middle"
      $cmdPath = "$path\\command"
      New-Item -Path $cmdPath -Force | Out-Null
      Set-ItemProperty -Path $cmdPath -Name "(default)" -Value 'cmd.exe /c takeown /f "%1" && icacls "%1" /grant administrators:F /c /l & pause'
      Set-ItemProperty -Path "$path" -Name "IsolatedCommand" -Value 'cmd.exe /c takeown /f "%1" && icacls "%1" /grant administrators:F /c /l & pause'

      $pathDir = "HKCR:\\Directory\\shell\\runas"
      New-Item -Path $pathDir -Force | Out-Null
      Set-ItemProperty -Path $pathDir -Name "(default)" -Value "Take Ownership"
      Set-ItemProperty -Path $pathDir -Name "NoWorkingDirectory" -Value ""
      Set-ItemProperty -Path $pathDir -Name "Position" -Value "middle"
      $cmdDir = "$pathDir\\command"
      New-Item -Path $cmdDir -Force | Out-Null
      Set-ItemProperty -Path $cmdDir -Name "(default)" -Value 'cmd.exe /c takeown /f "%1" /r /d y && icacls "%1" /grant administrators:F /t /c /l /q & pause'
      Set-ItemProperty -Path "$pathDir" -Name "IsolatedCommand" -Value 'cmd.exe /c takeown /f "%1" /r /d y && icacls "%1" /grant administrators:F /t /c /l /q & pause'
    `.trim();
    runSystemAction('take-ownership', { cmd }, lang === 'KO' ? '소유권 가져오기 메뉴 추가 중...' : 'Adding Take Ownership Menu...');
  };

  const handleRemoveTakeOwnership = () => {
    const cmd = `
      Remove-Item -Path "HKCR:\\*\\shell\\runas" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "HKCR:\\Directory\\shell\\runas" -Recurse -Force -ErrorAction SilentlyContinue
    `.trim();
    runSystemAction('remove-take-ownership', { cmd }, lang === 'KO' ? '소유권 가져오기 메뉴 제거 중...' : 'Removing Take Ownership Menu...');
  };

  const handleCreateRestorePoint = () => {
    const cmd = `
      Checkpoint-Computer -Description "AhBiYoutHelper_Manual_$(Get-Date -Format 'yyyyMMdd_HHmm')" -RestorePointType "MODIFY_SETTINGS" -ErrorAction Stop
    `.trim();
    runSystemAction('create-restore-point', { cmd }, lang === 'KO' ? '복원 지점 생성 중...' : 'Creating Restore Point...');
  };

  const handleNetReset = () => {
    const cmd = `
      netsh winsock reset
      netsh int ip reset
      ipconfig /release
      ipconfig /renew
      ipconfig /flushdns
    `.trim();
    runSystemAction('net-reset', { cmd }, lang === 'KO' ? '네트워크 스택 초기화 중...' : 'Resetting Network Stack...');
  };

  const handleMasterRepair = () => {
    const cmd = `
      dism /online /cleanup-image /restorehealth
      sfc /scannow
    `.trim();
    runSystemAction('master-repair', { cmd }, lang === 'KO' ? '마스터 시스템 복구 중...' : 'Running Master System Repair...');
  };

  const handleUltimatePower = () => {
    const cmd = `
      powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61
    `.trim();
    runSystemAction('ultimate-power', { cmd }, lang === 'KO' ? '최고의 성능 전원 옵션 추가 중...' : 'Enabling Ultimate Performance...');
  };

  const handleWifiExport = () => {
    const cmd = `
      netsh wlan export profile folder="$env:userprofile\\Desktop" key=clear
    `.trim();
    runSystemAction('wifi-export', { cmd }, lang === 'KO' ? 'WiFi 프로필 바탕화면에 내보내는 중...' : 'Exporting WiFi Profiles to Desktop...');
  };

  const handleDriverUpdate = () => {
    const cmd = `
      pnputil /scan-devices
      $session = New-Object -ComObject Microsoft.Update.Session
      $searcher = $session.CreateUpdateSearcher()
      $searcher.Search("IsInstalled=0 and Type='Driver'") | Out-Null
      Write-Host "Driver scan completed."
    `.trim();
    return runSystemAction('driver-update', { cmd }, lang === 'KO' ? '드라이버 업데이트 수동 검색 및 동기화 중...' : 'Scanning and Triggering Driver Updates...');
  };

  const handlePauseUpdate = () => {
    const cmd = `
      $targetDate = (Get-Date).AddDays(35).ToString("yyyy-MM-ddTHH:mm:ssZ")
      $currentDate = (Get-Date).ToString("yyyy-MM-ddTHH:mm:ssZ")
      if (!(Test-Path "HKLM:\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings")) {
        New-Item -Path "HKLM:\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings" -Force | Out-Null
      }
      Set-ItemProperty -Path "HKLM:\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings" -Name "PauseFeatureUpdatesStartTime" -Value $currentDate -Force -ErrorAction SilentlyContinue
      Set-ItemProperty -Path "HKLM:\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings" -Name "PauseQualityUpdatesStartTime" -Value $currentDate -Force -ErrorAction SilentlyContinue
      Set-ItemProperty -Path "HKLM:\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings" -Name "PauseUpdatesExpiryTime" -Value $targetDate -Force -ErrorAction SilentlyContinue
      Write-Host "Windows Update paused for 35 days until $targetDate"
    `.trim();
    return runSystemAction('pause-update', { cmd }, lang === 'KO' ? '업데이트 35일간 일시 중지 설정 중...' : 'Pausing Windows Updates for 35 Days...');
  };

  const handleDeliveryOptimization = () => {
    const cmd = `
      Set-Service -Name DoSvc -StartupType Disabled -ErrorAction SilentlyContinue
      Stop-Service -Name DoSvc -Force -ErrorAction SilentlyContinue
    `.trim();
    return runSystemAction('delivery-optimization', { cmd }, lang === 'KO' ? '배달 최적화 비활성화 중...' : 'Disabling Delivery Optimization...');
  };

  const handleUpdateReset = () => {
    const cmd = `
      Stop-Service -Name wuauserv, bits, cryptsvc, msiserver -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:windir\\SoftwareDistribution\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:windir\\System32\\catroot2\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Start-Service -Name wuauserv, bits, cryptsvc -ErrorAction SilentlyContinue
      Write-Host "Windows Update and cache reset completed."
    `.trim();
    return runSystemAction('update-reset', { cmd }, lang === 'KO' ? '윈도우 업데이트 및 캐시 완전 초기화 중...' : 'Completely Resetting Windows Update & Cache...');
  };

  const handleDarkMode = () => {
    const cmd = `
      Set-ItemProperty -Path "HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize" -Name "AppsUseLightTheme" -Value 0 -Force
      Set-ItemProperty -Path "HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize" -Name "SystemUsesLightTheme" -Value 0 -Force
    `.trim();
    return runSystemAction('dark-mode', { cmd }, lang === 'KO' ? '시스템 다크 모드 적용 중...' : 'Applying Dark Mode...');
  };

  const handleClassicMenu = () => {
    const cmd = `
      New-Item -Path "HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32" -Force | Out-Null
      Set-ItemProperty -Path "HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32" -Name "(default)" -Value "" -Force
      Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
      Start-Sleep -Milliseconds 500
      Start-Process explorer.exe
    `.trim();
    return runSystemAction('classic-menu', { cmd }, lang === 'KO' ? '윈도우 11 클래식 우클릭 메뉴 적용 중...' : 'Applying Windows 11 Classic Context Menu...');
  };

  const handleTcpPing = () => {
    const cmd = `
      Test-Connection -ComputerName 8.8.8.8 -Count 4
    `.trim();
    return runSystemAction('tcp-ping', { cmd }, lang === 'KO' ? '네트워크 Ping 4회 진단 중...' : 'Running 4-count Network Ping Diagnostics...');
  };

  const handleWinPurify = () => {
    const cmd = `
      Cleanmgr.exe /sagerun:1
    `.trim();
    return runSystemAction('win-purify', { cmd }, lang === 'KO' ? '시스템 용량 확보 실행 중...' : 'Running System Space Purification...');
  };

  const handleUwpPurge = () => {
    const cmd = `
      Get-AppxPackage -AllUsers | Where-Object {$_.IsFramework -eq $false} | Select-Object Name, PackageFullName
    `.trim();
    return runSystemAction('uwp-purge', { cmd }, lang === 'KO' ? '유휴 UWP 앱 목록 분석 중...' : 'Analyzing Unused UWP Apps...');
  };

  const handleAppRepair = () => {
    const cmd = `
      wsreset.exe
    `.trim();
    return runSystemAction('app-repair', { cmd }, lang === 'KO' ? '마이크로소프트 스토어 초기화 중...' : 'Resetting MS Store...');
  };

  const handleSfc = () => {
    const cmd = `
      sfc /scannow
    `.trim();
    return runSystemAction('sfc', { cmd }, lang === 'KO' ? 'SFC 시스템 파일 무결성 검사 중...' : 'Running SFC System File Scan...');
  };

  const handleDism = () => {
    const cmd = `
      dism /online /cleanup-image /restorehealth
    `.trim();
    return runSystemAction('dism', { cmd }, lang === 'KO' ? 'DISM 이미지 복구 중...' : 'Running DISM Component Restore...');
  };

  const handleGpedit = () => {
    const cmd = `
      $packages = Get-ChildItem "$env:SystemRoot\\servicing\\Packages\\Microsoft-Windows-GroupPolicy-ClientExtensions-Package~3*.mum", "$env:SystemRoot\\servicing\\Packages\\Microsoft-Windows-GroupPolicy-ClientTools-Package~3*.mum" -ErrorAction SilentlyContinue
      foreach ($pkg in $packages) {
        dism /online /norestart /add-package:"$($pkg.FullName)"
      }
      Write-Host "Group Policy Editor installation completed."
    `.trim();
    return runSystemAction('gpedit', { cmd }, lang === 'KO' ? '로컬 그룹 정책 편집기(gpedit.msc) 설치 중...' : 'Installing Group Policy Editor...');
  };

  const handleAdvancedSharing = () => {
    const cmd = `
      netsh advfirewall firewall set rule group="File and Printer Sharing" new enable=Yes
    `.trim();
    return runSystemAction('advanced-sharing', { cmd }, lang === 'KO' ? '고급 공유 방화벽 허용 중...' : 'Enabling Advanced Sharing Firewall Rules...');
  };

  const handlePathProtection = () => {
    const cmd = `
      Set-MpPreference -DisableRealtimeMonitoring $false
    `.trim();
    return runSystemAction('path-protection', { cmd }, lang === 'KO' ? '실시간 감시 활성화 중...' : 'Enabling Real-time Protection...');
  };

  const handlePasswordSharing = () => {
    const cmd = `
      Set-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Lsa" -Name "everyoneincludesanonymous" -Value 0 -Force -ErrorAction SilentlyContinue
      Set-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Lsa" -Name "limitblankpassworduse" -Value 1 -Force -ErrorAction SilentlyContinue
      Write-Host "Password protected sharing configured."
    `.trim();
    return runSystemAction('password-sharing', { cmd }, lang === 'KO' ? '암호 보호 공유 제어 중...' : 'Configuring Password Protected Sharing...');
  };

  const handleRepairServices = () => {
    const cmd = `
      net start wuauserv
      net start LanmanServer
      net start LanmanWorkstation
    `.trim();
    return runSystemAction('repair-services', { cmd }, lang === 'KO' ? '필수 서비스 재정비 중...' : 'Repairing Core System Services...');
  };

  const handleAccountPreset = () => {
    const cmd = `
      net user
    `.trim();
    return runSystemAction('account-preset', { cmd }, lang === 'KO' ? '계정 정보 분석 중...' : 'Analyzing User Accounts...');
  };

  const handleLogonFix = () => {
    const cmd = `
      reg add "HKLM\\SYSTEM\\CurrentControlSet\\Services\\LanmanWorkstation\\Parameters" /v "AllowInsecureGuestAuth" /t REG_DWORD /d 1 /f
    `.trim();
    return runSystemAction('logon-fix', { cmd }, lang === 'KO' ? '안전하지 않은 게스트 로그온 수정 중...' : 'Enabling Insecure Guest Logon...');
  };

  const handleMsaClean = () => {
    const cmd = `
      Remove-Item -Path "$env:LOCALAPPDATA\\Microsoft\\TokenBroker\\Cache\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -Path "$env:LOCALAPPDATA\\Microsoft\\IdentityCache\\*" -Recurse -Force -ErrorAction SilentlyContinue
      Write-Host "MSA TokenBroker & Identity cache cleaned."
    `.trim();
    return runSystemAction('msa-clean', { cmd }, lang === 'KO' ? 'MSA 계정 인증 토큰 캐시 정리 중...' : 'Cleaning MSA Authentication Cache...');
  };

  const handleAdminAccount = () => {
    const cmd = `
      net user administrator /active:yes
    `.trim();
    return runSystemAction('admin-account', { cmd }, lang === 'KO' ? '기본 관리자 계정 활성화 중...' : 'Activating Administrator Account...');
  };

  const handleEnergyRec = () => {
    const cmd = `
      powercfg /energy /output "$env:userprofile\\Desktop\\energy-report.html"
    `.trim();
    return runSystemAction('energy-rec', { cmd }, lang === 'KO' ? '에너지 효율 분석 보고서 생성 중...' : 'Generating Power Efficiency Report...');
  };

  const handleGodMode = () => {
    const cmd = `
      $path = Join-Path ([Environment]::GetFolderPath("Desktop")) "GodMode.{ED7BA470-8E54-465E-825C-99712043E01C}"
      if (!(Test-Path $path)) { New-Item -ItemType Directory -Path $path -Force }
    `.trim();
    return runSystemAction('god-mode', { cmd }, lang === 'KO' ? '바탕화면에 갓모드 생성 중...' : 'Creating GodMode on Desktop...');
  };

  const handleSmartAppControl = () => {
    const cmd = `
      Get-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\CI\\Policy" -Name "VerifiedAndReputablePolicyState" -ErrorAction SilentlyContinue
    `.trim();
    return runSystemAction('smart-app-control', { cmd }, lang === 'KO' ? '스마트 앱 컨트롤 상태 확인 중...' : 'Checking Smart App Control Status...');
  };

  const handleNotificationsGlobal = () => {
    const cmd = `
      if (!(Test-Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\PushNotifications")) {
        New-Item -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\PushNotifications" -Force | Out-Null
      }
      Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\PushNotifications" -Name "ToastEnabled" -Value 1 -Force -ErrorAction SilentlyContinue
      Set-ItemProperty -Path "HKCU:\\Software\\Policies\\Microsoft\\Windows\\CurrentVersion\\PushNotifications" -Name "NoToastApplicationNotification" -Value 0 -Force -ErrorAction SilentlyContinue
      Write-Host "Global toast notifications enabled."
    `.trim();
    return runSystemAction('notifications-global', { cmd }, lang === 'KO' ? '전역 알림 활성화 설정 중...' : 'Enabling Global Toast Notifications...');
  };

  const handleHiddenNotificationTray = () => {
    const cmd = `
      Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer" -Name "EnableAutoTray" -Value 0 -Force -ErrorAction SilentlyContinue
      Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
      Start-Sleep -Milliseconds 500
      Start-Process explorer.exe
      Write-Host "All notification tray icons set to always visible."
    `.trim();
    return runSystemAction('hidden-notification-tray', { cmd }, lang === 'KO' ? '숨겨진 트레이 아이콘 항상 표시 설정 중...' : 'Setting All Tray Icons Always Visible...');
  };

  const handleLockScreenNotifications = () => {
    const cmd = `
      if (!(Test-Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings")) {
        New-Item -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings" -Force | Out-Null
      }
      Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings" -Name "NOC_GLOBAL_SETTING_ALLOW_TOASTS_ABOVE_LOCK" -Value 1 -Force -ErrorAction SilentlyContinue
      Write-Host "Lock screen notifications configured."
    `.trim();
    return runSystemAction('lock-screen-notifications', { cmd }, lang === 'KO' ? '잠금 화면 알림 표시 허용 중...' : 'Configuring Lock Screen Notifications...');
  };

  const handleNotificationSound = () => {
    const cmd = `
      if (!(Test-Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings")) {
        New-Item -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings" -Force | Out-Null
      }
      Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings" -Name "NOC_GLOBAL_SETTING_ALLOW_CRITICAL_TOASTS_WITH_SOUND" -Value 1 -Force -ErrorAction SilentlyContinue
      Write-Host "Notification sound enabled."
    `.trim();
    return runSystemAction('notification-sound', { cmd }, lang === 'KO' ? '알림 사운드 재생 활성화 중...' : 'Enabling Notification Sound...');
  };

  const handleWindowsTipNotifications = () => {
    const cmd = `
      if (!(Test-Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager")) {
        New-Item -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" -Force | Out-Null
      }
      Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" -Name "SubscribedContent-338389Enabled" -Value 0 -Force -ErrorAction SilentlyContinue
      Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" -Name "SoftLandingEnabled" -Value 0 -Force -ErrorAction SilentlyContinue
      Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\ContentDeliveryManager" -Name "SubscribedContent-310093Enabled" -Value 0 -Force -ErrorAction SilentlyContinue
      Write-Host "Windows tips and promotional notifications blocked."
    `.trim();
    return runSystemAction('windows-tip-notifications', { cmd }, lang === 'KO' ? '윈도우 팁 및 맞춤 프로모션 알림 차단 중...' : 'Blocking Windows Tips & Promotional Notifications...');
  };

  const handleActionCenter = () => {
    const cmd = `
      if (!(Test-Path "HKCU:\\Software\\Policies\\Microsoft\\Windows\\Explorer")) {
        New-Item -Path "HKCU:\\Software\\Policies\\Microsoft\\Windows\\Explorer" -Force | Out-Null
      }
      Set-ItemProperty -Path "HKCU:\\Software\\Policies\\Microsoft\\Windows\\Explorer" -Name "DisableNotificationCenter" -Value 0 -Force -ErrorAction SilentlyContinue
      Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
      Start-Sleep -Milliseconds 500
      Start-Process explorer.exe
      Write-Host "Action Center enabled."
    `.trim();
    return runSystemAction('action-center', { cmd }, lang === 'KO' ? '알림 센터 UI 활성화 중...' : 'Enabling Action Center UI...');
  };

  const handleFocusAssist = () => {
    const cmd = `
      $path = "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings"
      if (!(Test-Path $path)) { New-Item -Path $path -Force | Out-Null }
      Set-ItemProperty -Path $path -Name "NOC_GLOBAL_SETTING_ALLOW_NOTIFICATION_IN_FOCUS_ASSIST" -Value 1 -Force -ErrorAction SilentlyContinue
      Write-Host "Focus Assist policy configured."
    `.trim();
    return runSystemAction('focus-assist', { cmd }, lang === 'KO' ? '방해 금지 모드(집중 지원) 제어 중...' : 'Configuring Focus Assist...');
  };

  const handleGuestAccount = () => {
    const cmd = `
      net user guest /active:yes
    `.trim();
    return runSystemAction('guest-account', { cmd }, lang === 'KO' ? '게스트 계정 활성화 중...' : 'Enabling Guest Account...');
  };

  const handlePingIpScan = () => {
    const cmd = `
      arp -a
    `.trim();
    return runSystemAction('ping-ip-scan', { cmd }, lang === 'KO' ? '로컬 IP 대역 스캔 중...' : 'Scanning Local IP Network...');
  };

  const handleDisableFirstLogonAnimation = () => {
    const cmd = `
      reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" /v "EnableFirstLogonAnimation" /t REG_DWORD /d 0 /f
    `.trim();
    return runSystemAction('disable-first-logon-animation', { cmd }, lang === 'KO' ? '최초 로그인 애니메이션 비활성화 중...' : 'Disabling First Logon Animation...');
  };

  const handleCaptureWim = () => {
    const cmd = `
      Get-Volume | Select-Object DriveLetter, FileSystemLabel, SizeRemaining, Size
      Write-Host "Ready for storage imaging capture in Disk Tab."
    `.trim();
    return runSystemAction('capture-wim', { cmd }, lang === 'KO' ? '드라이브 볼륨 현황 점검 중...' : 'Checking Drive Volume States for Capture...');
  };

  const handleApplyWim = () => {
    const cmd = `
      Get-Disk | Select-Object Number, FriendlyName, OperationalStatus, TotalSize
      Write-Host "Ready for storage imaging apply in Disk Tab."
    `.trim();
    return runSystemAction('apply-wim', { cmd }, lang === 'KO' ? '적용 대상 디스크 점검 중...' : 'Checking Target Disks for Apply...');
  };

  const handleFormatPartition = () => {
    const cmd = `
      Get-Partition | Select-Object DiskNumber, PartitionNumber, DriveLetter, Size, Type
    `.trim();
    return runSystemAction('format-partition', { cmd }, lang === 'KO' ? '파티션 레이아웃 분석 중...' : 'Analyzing Partition Layout...');
  };

  const handleDefenderScan = () => {
    const cmd = `
      Start-MpScan -ScanType QuickScan
    `.trim();
    return runSystemAction('defender-scan', { cmd }, lang === 'KO' ? '디펜더 빠른 검사 트리거 중...' : 'Triggering Defender Quick Scan...');
  };

  const handleFastStartup = () => {
    const cmd = `
      powercfg /h on
      reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Power" /v "HiberbootEnabled" /t REG_DWORD /d 1 /f
    `.trim();
    return runSystemAction('fast-startup', { cmd }, lang === 'KO' ? '빠른 시작 켜기 설정 중...' : 'Enabling Fast Startup...');
  };

  const handleStoreUpdateBlock = () => {
    const cmd = `
      reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\WindowsStore" /v "AutoDownload" /t REG_DWORD /d 2 /f
    `.trim();
    return runSystemAction('store-update-block', { cmd }, lang === 'KO' ? '스토어 앱 자동 업데이트 비활성화 중...' : 'Blocking Store Auto-Updates...');
  };

  const handleVisualEffects = () => {
    const cmd = `
      reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\VisualEffects" /v "VisualFXSetting" /t REG_DWORD /d 2 /f
    `.trim();
    return runSystemAction('visual-effects', { cmd }, lang === 'KO' ? '시각 효과 성능 최적화 중...' : 'Optimizing Visual Effects for Performance...');
  };

  const handleDisableSmb1 = () => {
    const cmd = `
      Disable-WindowsOptionalFeature -Online -FeatureName "SMB1Protocol" -NoRestart
    `.trim();
    return runSystemAction('disable-smb1', { cmd }, lang === 'KO' ? 'SMBv1 구버전 프로토콜 비활성화 중...' : 'Disabling SMBv1 Protocol...');
  };

  const handleSkipLockScreen = () => {
    const cmd = `
      reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Personalization" /v "NoLockScreen" /t REG_DWORD /d 1 /f
    `.trim();
    return runSystemAction('skip-lock-screen', { cmd }, lang === 'KO' ? '잠금 화면 건너뛰기 등록 중...' : 'Configuring Lock Screen Bypass...');
  };

  const handleDisableIndexer = () => {
    const cmd = `
      Stop-Service -Name WSearch -Force -ErrorAction SilentlyContinue
      Set-Service -Name WSearch -StartupType Disabled
    `.trim();
    return runSystemAction('disable-indexer', { cmd }, lang === 'KO' ? '인덱서(검색 서비스) 비활성화 중...' : 'Disabling Windows Search Indexer...');
  };

  const handleFixSleepWakeBug = () => {
    const cmd = `
      powercfg /h off
      powercfg /setacvalueindex SCHEME_CURRENT 2a737441-1930-4402-8d77-b2bea1222653 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0
      powercfg /setdcvalueindex SCHEME_CURRENT 2a737441-1930-4402-8d77-b2bea1222653 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0
      powercfg /setacvalueindex SCHEME_CURRENT 501a4d13-42af-4429-9fd1-a8218c268e20 ee12f906-d277-404b-b6da-e5fa1a576df5 0
      powercfg /setdcvalueindex SCHEME_CURRENT 501a4d13-42af-4429-9fd1-a8218c268e20 ee12f906-d277-404b-b6da-e5fa1a576df5 0
      reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" /v "TdrDelay" /t REG_DWORD /d 8 /f
      powercfg /setactive SCHEME_CURRENT
    `.trim();
    return runSystemAction('fix-sleep-wake-bug', { cmd }, lang === 'KO' ? '절전 모드 깨어남/블랙스크린 오류 해결 중...' : 'Fixing Sleep Wake & Black Screen Issues...');
  };

  const handlers: Record<string, () => any> = {
    fixPrintSpooler: handleFixPrintSpooler,
    fixWindowsUpdate: handleFixWindowsUpdate,
    fixIconCache: handleFixIconCache,
    fixNetworkIcon: handleFixNetworkIcon,
    resetStore: handleResetStore,
    flushDNS: handleFlushDNS,
    restartAudio: handleRestartAudio,
    fixStartMenu: handleFixStartMenu,
    clearTemp: handleClearTemp,
    restartBluetooth: handleRestartBluetooth,
    resetNetwork: handleResetNetwork,
    clearThumbnails: handleClearThumbnails,
    fixTimeSync: handleFixTimeSync,
    resetClipboard: handleResetClipboard,
    fixIME: handleFixIME,
    fixSearch: handleFixSearch,
    fixDefender: handleFixDefender,
    fixDisplayCache: handleFixDisplayCache,
    fixInstaller: handleFixInstaller,
    fixNightLight: handleFixNightLight,
    fixNotifications: handleFixNotifications,
    fixCamera: handleFixCamera,
    fixSysMain: handleFixSysMain,
    fixFontCache: handleFixFontCache,
    fixBiometrics: handleFixBiometrics,
    fixTaskManager: handleFixTaskManager,
    fixDeliveryOpt: handleFixDeliveryOpt,
    fixQuickAccess: handleFixQuickAccess,
    fixActivation: handleFixActivation,
    fixGameBar: handleFixGameBar,
    fixHyperV: handleFixHyperV,
    fixLocation: handleFixLocation,
    fixTouchpad: handleFixTouchpad,
    fixFirewall: handleFixFirewall,
    clearEventLogs: handleClearEventLogs,
    resetPowerPlans: handleResetPowerPlans,
    fixSpotlight: handleFixSpotlight,
    resetWMI: handleResetWMI,
    clearARP: handleClearARP,
    resetGPO: handleResetGPO,
    clearWER: handleClearWER,
    restartDWM: handleRestartDWM,
    resetHosts: handleResetHosts,
    fixShellExp: handleFixShellExp,
    reRegisterApps: handleReRegisterApps,
    clearDefenderHistory: handleClearDefenderHistory,
    resetFolderViews: handleResetFolderViews,
    fixRecycleBin: handleFixRecycleBin,
    fixAutoTuning: handleFixAutoTuning,
    clearBitsQueue: handleClearBitsQueue,
    resetNgc: handleResetNgc,
    restartVSS: handleRestartVSS,
    clearRDPHistory: handleClearRDPHistory,
    setNetworkPrivate: handleSetNetworkPrivate,
    fixWUPolicies: handleFixWUPolicies,
    fixAudioMixer: handleFixAudioMixer,
    fixTrayIcons: handleFixTrayIcons,
    clearActivityHistory: handleClearActivityHistory,
    clearRDPCache: handleClearRDPCache,
    restartNetAdapters: handleRestartNetAdapters,
    clearRunHistory: handleClearRunHistory,
    clearExplorerSearch: handleClearExplorerSearch,
    resetPerfCounters: handleResetPerfCounters,
    resetWinHTTPProxy: handleResetWinHTTPProxy,
    clearWUCache: handleClearWUCache,
    resetNetworkProfiles: handleResetNetworkProfiles,
    killMsiExec: handleKillMsiExec,
    resetDefenderSigs: handleResetDefenderSigs,
    restartVaultSvc: handleRestartVaultSvc,
    restartAudioEndpoint: handleRestartAudioEndpoint,
    clearPrefetch: handleClearPrefetch,
    deletePendingXml: handleDeletePendingXml,
    clearStoreCache: handleClearStoreCache,
    rebuildSearchIndex: handleRebuildSearchIndex,
    fixOneDrive: handleFixOneDrive,
    clearCrashDumps: handleClearCrashDumps,
    clearDirectXCache: handleClearDirectXCache,
    fixAppReadiness: handleFixAppReadiness,
    clearRecentDocs: handleClearRecentDocs,
    fixWLANAutoConfig: handleFixWLANAutoConfig,
    clearCatroot2: handleClearCatroot2,
    fixXboxLive: handleFixXboxLive,
    clearSystemRestore: handleClearSystemRestore,
    fixPrintQueue: handleFixPrintQueue,
    resetTCPGlobal: handleResetTCPGlobal,
    fixWWANAutoConfig: handleFixWWANAutoConfig,
    clearWindowsOld: handleClearWindowsOld,
    resetWinsat: handleResetWinsat,
    fixPnP: handleFixPnP,
    clearBranchCache: handleClearBranchCache,
    resetWinRM: handleResetWinRM,
    clearSteamCache: handleClearSteamCache,
    repairEdge: handleRepairEdge,
    disableHibernation: handleDisableHibernation,
    fixMsiExecReg: handleFixMsiExecReg,
    clearWUDataStore: handleClearWUDataStore,
    clearDefenderQuarantine: handleClearDefenderQuarantine,
    clearTelemetryLogs: handleClearTelemetryLogs,
    restartTaskScheduler: handleRestartTaskScheduler,
    clearSetupLogs: handleClearSetupLogs,
    clearWULogs: handleClearWULogs,
    clearDWriteCache: handleClearDWriteCache,
    restartWscsvc: handleRestartWscsvc,
    clearDiagCache: handleClearDiagCache,
    resetTaskbarToolbars: handleResetTaskbarToolbars,
    clearWMPCache: handleClearWMPCache,
    resetSearchApp: handleResetSearchApp,
    clearDeliveryOptCache: handleClearDeliveryOptCache,
    enableGameMode: handleEnableGameMode,
    resetPhotosApp: handleResetPhotosApp,
    resetSnippingTool: handleResetSnippingTool,
    resetCalculator: handleResetCalculator,
    resetStickyNotes: handleResetStickyNotes,
    resetTerminal: handleResetTerminal,
    enableUltimatePerformance: handleEnableUltimatePerformance,
    disableUsbSelectiveSuspend: handleDisableUsbSelectiveSuspend,
    disablePcieLspm: handleDisablePcieLspm,
    generateBatteryReport: handleGenerateBatteryReport,
    clearPagefileOnShutdown: handleClearPagefileOnShutdown,
    rebuildPerfCounters: handleRebuildPerfCounters,
    disableVbs: handleDisableVbs,
    disableWebSearch: handleDisableWebSearch,
    resetSecPol: handleResetSecPol,
    disableBackgroundApps: handleDisableBackgroundApps,
    disableTelemetry: handleDisableTelemetry,
    enableVerboseStatus: handleEnableVerboseStatus,
    disableUac: handleDisableUac,
    takeOwnership: handleTakeOwnership,
    removeTakeOwnership: handleRemoveTakeOwnership,
    createRestorePoint: handleCreateRestorePoint,
    netReset: handleNetReset,
    masterRepair: handleMasterRepair,
    ultimatePower: handleUltimatePower,
    wifiExport: handleWifiExport,
    driverUpdate: handleDriverUpdate,
    pauseUpdate: handlePauseUpdate,
    deliveryOptimization: handleDeliveryOptimization,
    updateReset: handleUpdateReset,
    darkMode: handleDarkMode,
    classicMenu: handleClassicMenu,
    tcpPing: handleTcpPing,
    winPurify: handleWinPurify,
    uwpPurge: handleUwpPurge,
    appRepair: handleAppRepair,
    sfc: handleSfc,
    dism: handleDism,
    gpedit: handleGpedit,
    advancedSharing: handleAdvancedSharing,
    pathProtection: handlePathProtection,
    passwordSharing: handlePasswordSharing,
    repairServices: handleRepairServices,
    accountPreset: handleAccountPreset,
    logonFix: handleLogonFix,
    msaClean: handleMsaClean,
    adminAccount: handleAdminAccount,
    energyRec: handleEnergyRec,
    godMode: handleGodMode,
    smartAppControl: handleSmartAppControl,
    notificationsGlobal: handleNotificationsGlobal,
    hiddenNotificationTray: handleHiddenNotificationTray,
    lockScreenNotifications: handleLockScreenNotifications,
    notificationSound: handleNotificationSound,
    windowsTipNotifications: handleWindowsTipNotifications,
    actionCenter: handleActionCenter,
    focusAssist: handleFocusAssist,
    guestAccount: handleGuestAccount,
    pingIpScan: handlePingIpScan,
    disableFirstLogonAnimation: handleDisableFirstLogonAnimation,
    captureWim: handleCaptureWim,
    applyWim: handleApplyWim,
    formatPartition: handleFormatPartition,
    defenderScan: handleDefenderScan,
    fastStartup: handleFastStartup,
    storeUpdateBlock: handleStoreUpdateBlock,
    visualEffects: handleVisualEffects,
    disableSmb1: handleDisableSmb1,
    skipLockScreen: handleSkipLockScreen,
    disableIndexer: handleDisableIndexer,
    fixSleepWakeBug: handleFixSleepWakeBug
  };

  const executeHandler = async (key: string) => {
    if (isExecuting || activeActionKey) return;
    const handler = handlers[key];
    if (!handler) return;
    setActiveActionKey(key);
    try {
      await handler();
    } finally {
      setActiveActionKey(null);
    }
  };

  const categoryMap: Record<string, string> = {
    'REPAIR': 'Shield',
    'POWER': 'Power',
    'UPDATES': 'Refresh',
    'THEMES': 'Monitor',
    'CLEAN': 'Trash',
    'SHARING': 'Globe',
    'ACCOUNTS': 'User',
    'DISK': 'HardDrive',
    'NETWORK': 'Signal',
    'SYSTEM': 'Settings'
  };

  const categoryLabels: Record<string, { KO: string; EN: string }> = {
    'REPAIR': { KO: '시스템 복구 & 진단', EN: 'System Care & Repair' },
    'NETWORK': { KO: '네트워크 & 인터넷 통신', EN: 'Network & Connectivity' },
    'POWER': { KO: '전원 & 배터리 / 절전 모드', EN: 'Power & Sleep Management' },
    'CLEAN': { KO: '캐시 & 정크 파일 청소', EN: 'Cache & Junk Cleanup' },
    'SYSTEM': { KO: '윈도우 시스템 & 셸 환경', EN: 'Windows System & Shell' },
    'THEMES': { KO: '디스플레이 & 시각 효과', EN: 'Display & Visual Effects' },
    'UPDATES': { KO: '윈도우 업데이트 제어', EN: 'Windows Updates' },
    'SHARING': { KO: '공유 & 원격 제어 권한', EN: 'Sharing & Remote Access' },
    'ACCOUNTS': { KO: '사용자 계정 & 보안 정책', EN: 'Accounts & Security' },
    'DISK': { KO: '디스크 & 드라이브 관리', EN: 'Disk & Drive Storage' }
  };

  const colorMap: Record<string, string> = {
    'REPAIR': 'emerald',
    'POWER': 'amber',
    'UPDATES': 'blue',
    'THEMES': 'purple',
    'CLEAN': 'rose',
    'SHARING': 'indigo',
    'ACCOUNTS': 'slate',
    'DISK': 'cyan',
    'NETWORK': 'blue',
    'SYSTEM': 'slate'
  };

  const categories = ["REPAIR", "NETWORK", "POWER", "CLEAN", "SYSTEM", "THEMES", "UPDATES", "SHARING", "ACCOUNTS", "DISK"];

  const toggleCategory = (cat: string) => {
    setExpandedCategories(prev => ({
      ...prev,
      [cat]: !prev[cat]
    }));
  };

  const expandAll = () => {
    const allExpanded: Record<string, boolean> = {};
    categories.forEach(cat => { allExpanded[cat] = true; });
    setExpandedCategories(allExpanded);
  };

  const collapseAll = () => {
    const allCollapsed: Record<string, boolean> = {};
    categories.forEach(cat => { allCollapsed[cat] = false; });
    setExpandedCategories(allCollapsed);
  };

  const currentHelpData = lang === 'KO' ? HELP_DATA : HELP_DATA_EN;
  const allHelpEntries = (Object.entries(currentHelpData) as [string, any][])
    .filter(([key]) => handlers[key]);

  const filteredEntries = allHelpEntries.filter(([key, item]) => {
    if (selectedCategory !== 'ALL' && item.category !== selectedCategory) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const titleMatch = (item.title || '').toLowerCase().includes(q);
    const descMatch = (item.description || '').toLowerCase().includes(q);
    const techMatch = (item.technicalDetail || '').toLowerCase().includes(q);
    const catMatch = (item.category || '').toLowerCase().includes(q);
    const keyMatch = key.toLowerCase().includes(q);
    return titleMatch || descMatch || techMatch || catMatch || keyMatch;
  });

  return (
    <div className="space-y-8 animate-in slide-in-from-bottom-4">
      {/* Search & Filter Toolbar */}
      <div className={`p-5 rounded-2xl border space-y-4 shadow-xl ${isLight ? 'bg-slate-50/90 border-slate-200' : 'bg-slate-950/60 border-white/10'}`}>
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <SYSTEM_ICONS.Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'KO' ? '170여 개 오류 해결 도구 검색 (예: 오디오, 스풀러, 블루투스, 절전, defender, wake)...' : 'Search 170+ fix tools (e.g., audio, spooler, bluetooth, sleep, wake, defender)...'}
              className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-xs md:text-sm font-medium outline-none transition-all ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 shadow-sm'
                  : 'bg-black/50 border-white/10 text-white placeholder:text-slate-500 focus:border-indigo-500'
              }`}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 rounded-md transition-colors"
                title={lang === 'KO' ? '검색어 지우기' : 'Clear search'}
              >
                <SYSTEM_ICONS.Close className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Controls: Layout Switcher (2행/2열 vs 3행/3열), Expand / Collapse All & Match Count */}
          <div className="flex flex-wrap items-center gap-2 self-end md:self-auto">
            {/* 2-Col / 3-Col Layout Switcher */}
            <div className={`flex items-center p-0.5 rounded-xl border ${
              isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-white/5 border-white/10'
            }`}>
              <button
                type="button"
                onClick={() => {
                  setCardColumns(2);
                  safeStorage.setItem('ahbiyout_misc_card_columns', '2');
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  cardColumns === 2
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
                title={lang === 'KO' ? '2행(2열) 와이드 카드 배치 (기본)' : '2-row/col wide layout (Default)'}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>{lang === 'KO' ? '2행 카드' : '2-Col'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCardColumns(3);
                  safeStorage.setItem('ahbiyout_misc_card_columns', '3');
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  cardColumns === 3
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
                title={lang === 'KO' ? '3행(3열) 컴팩트 카드 배치' : '3-row/col compact layout'}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span>{lang === 'KO' ? '3행 카드' : '3-Col'}</span>
              </button>
            </div>

            <span className={`text-xs font-mono px-2.5 py-1.5 rounded-xl border ${
              isLight ? 'bg-white border-slate-200 text-slate-600' : 'bg-white/5 border-white/5 text-slate-400'
            }`}>
              {lang === 'KO' ? `${filteredEntries.length}개 항목` : `${filteredEntries.length} items`}
            </span>
            <button
              type="button"
              onClick={expandAll}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                isLight ? 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700' : 'bg-white/5 border-white/5 hover:bg-white/10 text-slate-300'
              }`}
            >
              {lang === 'KO' ? '모두 펼치기' : 'Expand All'}
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                isLight ? 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700' : 'bg-white/5 border-white/5 hover:bg-white/10 text-slate-300'
              }`}
            >
              {lang === 'KO' ? '모두 접기' : 'Collapse All'}
            </button>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              selectedCategory === 'ALL'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                : isLight
                ? 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                : 'bg-white/5 border border-white/5 text-slate-400 hover:text-slate-200'
            }`}
          >
            {lang === 'KO' ? `전체 (${allHelpEntries.length})` : `All (${allHelpEntries.length})`}
          </button>
          {categories.map(cat => {
            const catCount = allHelpEntries.filter(([_, item]) => item.category === cat).length;
            if (catCount === 0) return null;
            const isSelected = selectedCategory === cat;
            const labelObj = categoryLabels[cat];
            const shortTitle = labelObj ? (lang === 'KO' ? labelObj.KO.split('&')[0].trim() : cat) : cat;

            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                    : isLight
                    ? 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    : 'bg-white/5 border border-white/5 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{shortTitle}</span>
                <span className="ml-1.5 text-[10px] opacity-75 font-mono">({catCount})</span>
              </button>
            );
          })}
        </div>
      </div>

      <section className={`${isLight ? 'bg-white border-slate-200' : 'bg-slate-900/40 border-blue-500/20'} border rounded-3xl p-8 shadow-2xl space-y-10 transition-colors`}>
        <div className="flex items-center gap-3">
          <div className="p-3 bg-blue-600 rounded-2xl shadow-lg shadow-blue-500/20">
            <SYSTEM_ICONS.Settings className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className={`text-xs md:text-sm font-black uppercase tracking-widest ${isLight ? 'text-slate-800' : 'text-white'}`}>
              {lang === 'KO' ? '기타 오류 해결 (Misc Fixes)' : 'Misc Fixes'}
            </h3>
            <p className={`text-xs mt-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              {lang === 'KO' ? '자주 발생하는 자잘한 윈도우 오류들을 원클릭으로 해결합니다.' : 'One-click solutions for common Windows annoyances.'}
            </p>
          </div>
        </div>

        {/* Windows Defender Exclusion Manager Panel */}
        <div className={`p-6 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/45 border-white/5'} space-y-6 transition-all`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <SYSTEM_ICONS.Shield className="w-5 h-5 text-emerald-400" />
              <div>
                <h4 className={`text-sm md:text-base font-black uppercase tracking-wider ${isLight ? 'text-slate-800' : 'text-white'}`}>
                  {lang === 'KO' ? '윈도우 디펜더 예외(Exclusion) 관리자' : 'Windows Defender Exclusion Manager'}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === 'KO' ? '디펜더 검사 대상에서 제외할 파일, 폴더, 확장자, 프로세스를 관리합니다.' : 'Exclude files, folders, extensions, and processes from Defender scanning.'}
                </p>
              </div>
            </div>
            
            <button 
              onClick={fetchExclusions}
              className={`p-2 rounded-xl border transition-all ${
                isLight 
                  ? 'bg-white border-slate-200 hover:bg-slate-50 text-slate-600' 
                  : 'bg-white/5 border-white/5 hover:bg-white/10 text-slate-400'
              }`}
              title={lang === 'KO' ? '새로고침' : 'Refresh'}
              disabled={loadingExclusions}
            >
              <SYSTEM_ICONS.Refresh className={`w-3.5 h-3.5 ${loadingExclusions ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Left side: Add Exclusion Form */}
            <div className="md:col-span-5 space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-500 uppercase tracking-wider">
                  {lang === 'KO' ? '예외 유형 선택' : 'Exclusion Type'}
                </label>
                <div className={`flex rounded-xl p-1 gap-1 border ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-black/40 border-white/5'}`}>
                  {(['auto', 'path', 'extension', 'process'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => {
                        setExclusionType(t);
                        setInputError('');
                      }}
                      className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all capitalize ${
                        exclusionType === t
                          ? (isLight ? 'bg-white text-slate-900 shadow-sm' : 'bg-slate-800 text-white shadow-md')
                          : 'text-slate-500 hover:text-slate-350'
                      }`}
                    >
                      {t === 'auto' ? (lang === 'KO' ? '자동 감지 (혼합)' : 'Auto (Mixed)') : t === 'path' ? (lang === 'KO' ? '경로' : 'Path') : t === 'extension' ? (lang === 'KO' ? '확장자' : 'Extension') : (lang === 'KO' ? '프로세스' : 'Process')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-xs font-black text-slate-500 uppercase tracking-wider">
                  {lang === 'KO' ? '제외 항목 입력' : 'Exclusion Value'}
                </label>
                <div className="space-y-2">
                  <div className="relative">
                    <textarea
                      rows={3}
                      value={exclusionInput}
                      onChange={(e) => {
                        setExclusionInput(e.target.value);
                        if (inputError) setInputError('');
                      }}
                      placeholder={
                        exclusionType === 'auto'
                          ? (lang === 'KO'
                              ? "제외할 경로, 프로세스 명칭, 파일 확장자를 자유롭게 혼합하여 입력하세요.\n엔터(줄바꿈), 쉼표(,), 세미콜론(;)으로 항목을 여러 개 동시에 구분하여 입력할 수 있습니다.\n\n예시:\nC:\\MyFolder (폴더 경로)\n.tmp (확장자)\nnotepad.exe (프로세스)"
                              : "Enter a mix of paths, process names, or file extensions separated by enter (new line), commas (,), or semicolons (;).\n\nExample:\nC:\\MyFolder\n.tmp\nnotepad.exe")
                          : exclusionType === 'path'
                          ? (lang === 'KO' 
                              ? "제외할 경로를 입력하세요. 여러 개 등록 시 엔터(줄바꿈), 쉼표(,), 세미콜론(;)으로 구분하여 입력할 수 있습니다.\n예시:\nC:\\MyFolder\nD:\\Binary\\app.exe" 
                              : "Enter paths to exclude. For multiple entries, separate with enter (new line), commas (,), or semicolons (;).\nExample:\nC:\\MyFolder\nD:\\Binary\\app.exe")
                          : exclusionType === 'extension'
                          ? (lang === 'KO' 
                              ? "제외할 확장자를 입력하세요. 여러 개 등록 시 엔터, 쉼표, 세미콜론으로 구분 가능합니다.\n예시:\n.exe\n.bin\n.tmp" 
                              : "Enter extensions. For multiple entries, separate with enter, commas, or semicolons.\nExample:\n.exe\n.bin\n.tmp")
                          : (lang === 'KO' 
                              ? "제외할 프로세스명을 입력하세요. 여러 개 등록 시 엔터, 쉼표, 세미콜론으로 구분 가능합니다.\n예시:\napp.exe\nservice.exe" 
                              : "Enter processes. For multiple entries, separate with enter, commas, or semicolons.\nExample:\napp.exe\nservice.exe")
                      }
                      className={`w-full py-2.5 pl-4 pr-12 text-xs md:text-sm font-mono rounded-xl border outline-none transition-all resize-none min-h-[110px] ${
                        isLight
                          ? 'bg-white border-slate-200 text-slate-900 focus:border-indigo-500'
                          : 'bg-black/50 border-white/5 text-white focus:border-indigo-500'
                      }`}
                    />
                    <button
                      onClick={handleAddExclusion}
                      className="absolute right-2 bottom-2 p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-lg active:scale-95"
                      title={lang === 'KO' ? '예외 추가' : 'Add Exclusion'}
                    >
                      <SYSTEM_ICONS.Plus className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Accessible Explorer & File Picker Integration */}
                  {(exclusionType === 'path' || exclusionType === 'auto') && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleBrowsePath('file')}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                          isLight
                            ? 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700 active:bg-slate-100 shadow-sm'
                            : 'bg-white/5 border-white/5 hover:bg-white/10 text-slate-300 active:bg-white/20'
                        }`}
                      >
                        <SYSTEM_ICONS.HardDrive className="w-3.5 h-3.5 text-blue-400" />
                        {lang === 'KO' ? '파일 찾기' : 'Browse File'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBrowsePath('folder')}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                          isLight
                            ? 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700 active:bg-slate-100 shadow-sm'
                            : 'bg-white/5 border-white/5 hover:bg-white/10 text-slate-300 active:bg-white/20'
                        }`}
                      >
                        <SYSTEM_ICONS.Folder className="w-3.5 h-3.5 text-amber-400" />
                        {lang === 'KO' ? '폴더 찾기' : 'Browse Folder'}
                      </button>
                    </div>
                  )}

                  {(exclusionType === 'process' || exclusionType === 'auto') && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleBrowseProcess}
                        className={`w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                          isLight
                            ? 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700 active:bg-slate-100 shadow-sm'
                            : 'bg-white/5 border-white/5 hover:bg-white/10 text-slate-300 active:bg-white/20'
                        }`}
                      >
                        <SYSTEM_ICONS.Bolt className="w-3.5 h-3.5 text-emerald-400" />
                        {lang === 'KO' ? '실행 파일(.exe) 선택으로 찾기' : 'Select Executable (.exe)'}
                      </button>
                    </div>
                  )}
                </div>

                {inputError && (
                  <p className="text-xs text-rose-400 font-bold pl-1">{inputError}</p>
                )}
                <p className="text-xs text-slate-500 leading-relaxed pl-1">
                  {exclusionType === 'auto'
                    ? (lang === 'KO' ? '※ 경로, 확장자, 프로세스를 섞어서 입력하면 지능형 시스템이 자동으로 판별하여 알맞은 유형의 예외로 분류하고 등록합니다.' : '※ If you enter a mix of paths, extensions, and processes, our intelligent system will automatically classify and register them under their respective types.')
                    : exclusionType === 'path' 
                    ? (lang === 'KO' ? '※ 윈도우 디펜더에서 제외할 폴더나 파일의 실제 경로를 지정해 주세요. (위의 탐색기 버튼을 이용하면 간편합니다.)' : '※ Specify absolute folder or file path to exclude from scanning. (Use the browse buttons above.)') 
                    : exclusionType === 'extension' 
                    ? (lang === 'KO' ? '※ 점(.)을 포함한 제외할 확장자를 입력해 주세요. (예: .bin)' : '※ Enter the file extension with dot prefix (e.g. .bin).')
                    : (lang === 'KO' ? '※ 제외 처리할 백그라운드 프로세스 파일명을 입력하거나 탐색기로 바이패스할 실행 파일을 직접 선택해 주세요.' : '※ Enter the background process file name, or choose an executable to bypass scans.')
                  }
                </p>
              </div>
            </div>

            {/* Right side: Exclusions List */}
            <div className="md:col-span-7 flex flex-col min-h-[220px] max-h-[300px] space-y-2">
              <div className="flex justify-between items-center px-1">
                <label className="text-xs font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <span>{lang === 'KO' ? '등록된 예외 항목 목록' : 'Active Exclusions'}</span>
                  {loadingExclusions && <span className="text-xs text-indigo-400 font-bold animate-pulse">{lang === 'KO' ? '(갱신 중)' : '(Syncing)'}</span>}
                </label>
                
                <div className="flex items-center gap-1.5">
                  {/* Export Button */}
                  <button
                    onClick={handleExportExclusions}
                    disabled={exclusions.paths.length === 0 && exclusions.extensions.length === 0 && exclusions.processes.length === 0}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold transition-all active:scale-95 ${
                      isLight
                        ? 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700 disabled:opacity-40 disabled:pointer-events-none'
                        : 'bg-white/5 border-white/5 hover:bg-white/10 text-slate-300 disabled:opacity-30 disabled:pointer-events-none'
                    }`}
                    title={lang === 'KO' ? '전체 예외 목록 TXT 파일로 내보내기' : 'Export current exclusions to TXT'}
                  >
                    <SYSTEM_ICONS.Download className="w-3 h-3 text-indigo-400" />
                    <span>{lang === 'KO' ? '내보내기' : 'Export'}</span>
                  </button>

                  {/* Import Button */}
                  <button
                    onClick={() => document.getElementById('import-exclusions-file-picker')?.click()}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold transition-all active:scale-95 ${
                      isLight
                        ? 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                        : 'bg-white/5 border-white/5 hover:bg-white/10 text-slate-300'
                    }`}
                    title={lang === 'KO' ? 'TXT 파일 가져와 일괄 등록' : 'Import bulk exclusions from TXT'}
                  >
                    <SYSTEM_ICONS.Upload className="w-3 h-3 text-emerald-400" />
                    <span>{lang === 'KO' ? '가져오기' : 'Import'}</span>
                  </button>

                  <input
                    type="file"
                    id="import-exclusions-file-picker"
                    accept=".txt"
                    onChange={handleImportExclusions}
                    className="hidden"
                  />
                </div>
              </div>

              <div className={`flex-1 overflow-y-auto rounded-xl border p-4 space-y-4 custom-scrollbar ${
                isLight ? 'bg-white border-slate-200' : 'bg-black/35 border-white/5'
              }`}>
                {exclusions.paths.length === 0 && exclusions.extensions.length === 0 && exclusions.processes.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2">
                    <SYSTEM_ICONS.Shield className="w-8 h-8 text-slate-500 opacity-60" />
                    <p className="text-xs text-slate-500 font-black">
                      {lang === 'KO' ? '등록된 수동 예외 항목이 없습니다' : 'No active exclusions found'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Paths List */}
                    {exclusions.paths.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-black tracking-widest text-emerald-400 uppercase pl-1">
                          {lang === 'KO' ? '📁 파일 / 폴더 경로 예외' : '📁 Path Exclusions'}
                        </div>
                        <div className="space-y-1">
                          {exclusions.paths.map((p) => (
                            <div key={p} className={`flex items-center justify-between p-2 rounded-lg border text-xs font-mono ${
                              isLight ? 'bg-slate-50 border-slate-100 text-slate-700' : 'bg-white/5 border-white/5 text-slate-300'
                            }`}>
                              <span className="truncate pr-4" title={p}>{p}</span>
                              <button
                                onClick={() => handleRemoveExclusion('path', p)}
                                className="p-1 rounded-md text-red-400 hover:bg-red-500/10 transition-colors"
                                title={lang === 'KO' ? '예외 제거' : 'Remove exclusion'}
                              >
                                <SYSTEM_ICONS.Trash className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Extensions List */}
                    {exclusions.extensions.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-black tracking-widest text-indigo-400 uppercase pl-1">
                          {lang === 'KO' ? '⚡ 확장자 예외' : '⚡ Extension Exclusions'}
                        </div>
                        <div className="space-y-1">
                          {exclusions.extensions.map((ext) => (
                            <div key={ext} className={`flex items-center justify-between p-2 rounded-lg border text-xs font-mono ${
                              isLight ? 'bg-slate-50 border-slate-100 text-slate-700' : 'bg-white/5 border-white/5 text-slate-300'
                            }`}>
                              <span>{ext}</span>
                              <button
                                onClick={() => handleRemoveExclusion('extension', ext)}
                                className="p-1 rounded-md text-red-400 hover:bg-red-500/10 transition-colors"
                                title={lang === 'KO' ? '예외 제거' : 'Remove exclusion'}
                              >
                                <SYSTEM_ICONS.Trash className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Processes List */}
                    {exclusions.processes.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-black tracking-widest text-amber-500 uppercase pl-1">
                          {lang === 'KO' ? '⚙️ 프로세스 예외' : '⚙️ Process Exclusions'}
                        </div>
                        <div className="space-y-1">
                          {exclusions.processes.map((proc) => (
                            <div key={proc} className={`flex items-center justify-between p-2 rounded-lg border text-xs font-mono ${
                              isLight ? 'bg-slate-50 border-slate-100 text-slate-700' : 'bg-white/5 border-white/5 text-slate-300'
                            }`}>
                              <span>{proc}</span>
                              <button
                                onClick={() => handleRemoveExclusion('process', proc)}
                                className="p-1 rounded-md text-red-400 hover:bg-red-500/10 transition-colors"
                                title={lang === 'KO' ? '예외 제거' : 'Remove exclusion'}
                              >
                                <SYSTEM_ICONS.Trash className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <div className={`p-12 text-center rounded-2xl border space-y-3 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/30 border-white/5'}`}>
            <SYSTEM_ICONS.Search className="w-10 h-10 text-slate-500 mx-auto opacity-50" />
            <p className="text-sm font-bold text-slate-400">
              {lang === 'KO' ? `"${searchQuery}"에 일치하는 오류 해결 항목이 없습니다.` : `No items found matching "${searchQuery}".`}
            </p>
            <button
              onClick={() => { setSearchQuery(''); setSelectedCategory('ALL'); }}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all"
            >
              {lang === 'KO' ? '검색 필터 초기화' : 'Reset Search Filters'}
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            {categories.map(cat => {
              const catItems = filteredEntries.filter(([_, item]) => item.category === cat);
              if (catItems.length === 0) return null;

              const iconName = categoryMap[cat] || 'Activity';
              const Icon = SYSTEM_ICONS[iconName as keyof typeof SYSTEM_ICONS] || SYSTEM_ICONS.Activity;
              const color = colorMap[cat] || 'blue';
              const indicatorColor = `bg-${color}-500`;
              const textColor = `text-${color}-400`;
              const isCatExpanded = searchQuery.trim() ? true : (expandedCategories[cat] ?? true);
              const labelObj = categoryLabels[cat];
              const sectionTitle = labelObj ? `${labelObj[lang]} (${cat})` : cat;

              return (
                <AccordionSection
                  key={cat}
                  title={sectionTitle}
                  count={catItems.length}
                  icon={<Icon className={`w-4 h-4 ${textColor}`} />}
                  indicatorClass={indicatorColor}
                  textClass={textColor}
                  isExpanded={isCatExpanded}
                  columnLayout={cardColumns}
                  onToggle={() => toggleCategory(cat)}
                >
                  {catItems.map(([key, item]) => (
                    <ActionCard
                      key={key}
                      icon={<Icon />}
                      title={item.title}
                      description={item.description}
                      colorClass={color}
                      onClick={() => executeHandler(key)}
                      isLoading={activeActionKey === key}
                      isHelpMode={isHelpMode}
                      onShowHelp={onShowHelp}
                      helpKey={key}
                      winpeReady={item.winpeReady}
                      safeModeReady={item.safeModeReady}
                    />
                  ))}
                </AccordionSection>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default ExtraTab;
