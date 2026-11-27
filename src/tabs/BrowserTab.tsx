
import { systemApi } from '@/services/systemApi';
import React, { useState, useEffect, useMemo } from 'react';
import { SYSTEM_ICONS, I18N, THEMES } from '@/constants';
import ActionCard from '@/components/ActionCard';
import { sanitizeForPowerShell } from '@/utils/security';
import { RunSystemAction } from '@/types';
import { WinpeDialog } from '@/lib/winpeDialog';
import { useAppStore } from '@/store/useAppStore';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface BrowserTabProps {
  lang: 'KO' | 'EN';
  runSystemAction: RunSystemAction;
  addLog: (msg: string, type?: 'info' | 'success' | 'error') => void;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
}

const BrowserTab: React.FC<BrowserTabProps> = ({ 
  lang, 
  runSystemAction, 
  addLog, 
  isExecuting, 
  isHelpMode, 
  onShowHelp, 
  hasPowerShell
}) => {
  const t = I18N[lang];
  const { themeId } = useAppStore();
  const isLight = THEMES[themeId]?.isLight;

  const [isProcessing, setIsProcessing] = useState(false);
  const [backups, setBackups] = useState<{ name: string; path: string; browser: string; date: string }[]>([]);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBrowserFilter, setSelectedBrowserFilter] = useState<string>('ALL');
  const [expandedSections, setExpandedSections] = useState({
    browsers: true,
    history: true
  });

  const browsers = [
    { id: 'chrome', name: t.browser.chrome, localPath: 'AppData\\Local\\Google\\Chrome\\User Data\\*\\Bookmarks' },
    { id: 'edge', name: t.browser.edge, localPath: 'AppData\\Local\\Microsoft\\Edge\\User Data\\*\\Bookmarks' },
    { id: 'brave', name: t.browser.brave, localPath: 'AppData\\Local\\BraveSoftware\\Brave-Browser\\User Data\\*\\Bookmarks' },
    { id: 'whale', name: t.browser.whale, localPath: 'AppData\\Local\\Naver\\Naver Whale\\User Data\\*\\Bookmarks' },
    { id: 'firefox', name: t.browser.firefox, localPath: 'AppData\\Roaming\\Mozilla\\Firefox\\Profiles\\*\\places.sqlite' },
  ];

  const filteredBrowsers = useMemo(() => {
    return browsers.filter(b => {
      const matchesFilter = selectedBrowserFilter === 'ALL' || b.id === selectedBrowserFilter;
      if (!matchesFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return b.name.toLowerCase().includes(q) || b.id.toLowerCase().includes(q);
    });
  }, [browsers, selectedBrowserFilter, searchQuery]);

  const filteredBackups = useMemo(() => {
    return backups.filter(b => {
      const matchesFilter = selectedBrowserFilter === 'ALL' || b.browser.toLowerCase() === selectedBrowserFilter.toLowerCase();
      if (!matchesFilter) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return b.browser.toLowerCase().includes(q) || b.name.toLowerCase().includes(q) || b.date.toLowerCase().includes(q);
    });
  }, [backups, selectedBrowserFilter, searchQuery]);

  const fetchBackups = async () => {
    if (!systemApi) return;
    const docPath = await systemApi.getPath('documents');
    const backupDir = `${docPath}\\AhBiYout_Logs\\Browser_Backups`;

    // Check if PowerShell is available
    if (hasPowerShell) {
      const cmd = `
        $backupDir = "${backupDir}"
        if (Test-Path $backupDir) {
          Get-ChildItem $backupDir -Filter "*.bak" | Select-Object Name, FullName, LastWriteTime | ForEach-Object {
            $parts = $_.Name -split "_"
            $browser = $parts[0]
            $date = $_.LastWriteTime.ToString("yyyy-MM-dd HH:mm:ss")
            "$($_.Name)|$($_.FullName)|$browser|$date"
          }
        }
      `.trim();

      const result = await runSystemAction('browser-fetch-backups', { cmd: { ps: cmd, cmd: cmd } }, 'BROWSER_FETCH_BACKUPS', true);
      if (result.success && result.output) {
        const lines = result.output.trim().split('\n').filter(l => l.trim());
        const backupList = lines.map(line => {
          const [name, path, browser, date] = line.split('|');
          return { name, path, browser, date };
        });
        setBackups(backupList);
      } else {
        setBackups([]);
      }
    } else {
      // CMD Fallback
      const cmd = `if exist "${backupDir}" dir /b /a-d "${backupDir}\\*.bak"`;
      const result = await runSystemAction('browser-fetch-backups-cmd', { cmd: { ps: `cmd /c "${cmd}"`, cmd: `cmd /c "${cmd}"` } }, 'BROWSER_FETCH_BACKUPS_CMD', true);
      if (result.success && result.output) {
        const lines = result.output.trim().split('\n').filter(l => l.trim());
        const backupList = lines.map(name => {
          const parts = name.split('_');
          const browser = parts[0];
          return { 
            name, 
            path: `${backupDir}\\${name}`, 
            browser, 
            date: 'Unknown (CMD Mode)' 
          };
        });
        setBackups(backupList);
      } else {
        setBackups([]);
      }
    }
  };

  useEffect(() => {
    fetchBackups();
  }, []);

  const handleBackup = async (browserId: string) => {
    setIsProcessing(true);
    const browser = browsers.find(b => b.id === browserId);
    if (!browser) {
      setIsProcessing(false);
      return;
    }

    addLog(lang === 'KO' ? `[브라우저] ${browser.name} 백업 준비 중...` : `[BROWSER] Preparing backup for ${browser.name}...`, 'info');

    const docPath = await systemApi.getPath('documents');
    const defaultBackupDir = `${docPath}\\AhBiYout_Logs\\Browser_Backups`;

    if (hasPowerShell) {
      await runSystemAction('browser-ensure-dir', { cmd: { ps: `if (!(Test-Path "${defaultBackupDir}")) { New-Item -ItemType Directory -Path "${defaultBackupDir}" -Force | Out-Null }`, cmd: `if not exist "${defaultBackupDir}" mkdir "${defaultBackupDir}"` } }, 'BROWSER_ENSURE_DIR', true);
    }

    const backupDir = defaultBackupDir;
    addLog(lang === 'KO' ? `[브라우저] ${browser.name} 즐겨찾기 백업 시작...` : `[BROWSER] Starting ${browser.name} bookmarks backup...`, 'info');

    const timestamp = new Date().getTime();
    const safeBackupDir = sanitizeForPowerShell(backupDir);
    const backupFile = `${backupDir}\\${browser.id}_${timestamp}.bak`;
    const safeBackupFile = sanitizeForPowerShell(backupFile);

    const standardPathPS = browser.id === 'firefox' ? '$env:APPDATA\\Mozilla\\Firefox\\Profiles\\*\\places.sqlite' : `$env:LOCALAPPDATA\\${browser.localPath.replace('AppData\\Local\\', '')}`;
    
    const cmdStr = `
      $source = "${standardPathPS}"
      $backupDir = "${safeBackupDir}"
      if (!(Test-Path $backupDir)) { New-Item -ItemType Directory -Path $backupDir -Force | Out-Null }
      $sourcePaths = Get-Item $source -Force -ErrorAction SilentlyContinue
      if (!$sourcePaths) { Write-Output "::ERROR::Source not found"; exit 1 }
      $foundCount = 0
      foreach ($res in $sourcePaths) {
        $profileName = Split-Path (Split-Path $res.FullName) -Leaf
        $backupFile = Join-Path $backupDir "${browser.id}_$($env:USERNAME)_$($profileName)_${timestamp}.bak"
        Copy-Item -Path $res.FullName -Destination $backupFile -Force
        $foundCount++
      }
      if ($foundCount -eq 0) { Write-Output "::ERROR::No bookmark files found."; exit 1 }
    `.trim();

    try {
      const result = await runSystemAction('browser-backup-restore', { cmd: cmdStr, browserId: browser.id, type: 'backup' }, `BACKUP_${browserId.toUpperCase()}`, false, false);
      if (result && result.success && (!result.output || !result.output.includes('::ERROR::'))) {
        addLog(t.browser.backupSuccess + browser.name, 'success');
      }
      fetchBackups();
    } catch (error) {
      console.error('Backup failed:', error);
    }
    setIsProcessing(false);
  };

  const handleRestore = async (backupPath: string, browserId: string) => {
    const browser = browsers.find(b => b.id === browserId);
    if (!browser) return;

    let targetBackupPath = backupPath;

    // If no path is provided (e.g., clicked from the main card), find the latest backup for this browser
    if (!targetBackupPath) {
      const browserBackups = backups.filter(b => b.browser === browserId);
      if (browserBackups.length === 0) {
        addLog(lang === 'KO' ? `[오류] ${browser.name}의 백업 파일이 없습니다.` : `[ERROR] No backup file found for ${browser.name}.`, 'error');
        return;
      }
      targetBackupPath = browserBackups[0].path;
    }

    // Warning confirmation about force closing the browser
    const confirmMessage = lang === 'KO' 
      ? `즐겨찾기를 복구하면 현재 실행 중인 해당 브라우저(${browser.name})가 강제로 완전히 종료됩니다.\n작업 중인 내용이 유실될 수 있으니 반드시 모든 창을 저장하신 뒤 계속해 주세요.\n\n정말로 복구를 진행하시겠습니까?`
      : `Restoring bookmarks will force close and completely shut down the running browser (${browser.name}).\nUnsaved work may be lost. Please make sure to save and close all browser windows before proceeding.\n\nDo you really want to proceed with restore?`;

    const confirmResult = await WinpeDialog.confirm(confirmMessage);
    if (!confirmResult) return;

    setIsProcessing(true);
    addLog(lang === 'KO' ? `[브라우저] ${browser.name} 즐겨찾기 복구 시작...` : `[BROWSER] Starting ${browser.name} bookmarks restore...`, 'info');

    const safeBackupPath = sanitizeForPowerShell(targetBackupPath);

    const standardPathPS = browser.id === 'firefox' ? '$env:APPDATA\\Mozilla\\Firefox\\Profiles\\*\\places.sqlite' : `$env:LOCALAPPDATA\\${browser.localPath.replace('AppData\\Local\\', '')}`;
    
    const cmdStr = `
      $backupPath = "${safeBackupPath}"
      $targetPattern = "${standardPathPS}"
      
      if ("${browser.id}" -eq "chrome") { Stop-Process -Name chrome -Force -ErrorAction SilentlyContinue }
      if ("${browser.id}" -eq "edge") { Stop-Process -Name msedge -Force -ErrorAction SilentlyContinue }
      if ("${browser.id}" -eq "whale") { Stop-Process -Name whale -Force -ErrorAction SilentlyContinue }
      if ("${browser.id}" -eq "brave") { Stop-Process -Name brave -Force -ErrorAction SilentlyContinue }
      if ("${browser.id}" -eq "firefox") { Stop-Process -Name firefox -Force -ErrorAction SilentlyContinue }
      Start-Sleep -Seconds 1
      
      $targetDir = Split-Path (Split-Path $targetPattern)
      $targetDirExpanded = $ExecutionContext.InvokeCommand.ExpandString($targetDir)
      $fileName = Split-Path $targetPattern -Leaf
      
      if (!(Test-Path $targetDirExpanded)) {
        New-Item -ItemType Directory -Path $targetDirExpanded -Force | Out-Null
      }
      
      if ("${browser.id}" -eq "firefox") {
        $profiles = Get-ChildItem $targetDirExpanded -Directory -ErrorAction SilentlyContinue
      } else {
        $profiles = Get-ChildItem $targetDirExpanded -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -match "^Profile \\d+$|^Default$" }
      }
      
      if (!$profiles) {
         if ("${browser.id}" -eq "firefox") {
           $defaultProfile = Join-Path $targetDirExpanded "default.default-release"
         } else {
           $defaultProfile = Join-Path $targetDirExpanded "Default"
         }
         New-Item -ItemType Directory -Path $defaultProfile -Force | Out-Null
         $profiles = Get-Item $defaultProfile
      }
      
      $restored = $false
      foreach ($profile in $profiles) {
         $dest = Join-Path $profile.FullName $fileName
         Copy-Item -Path $backupPath -Destination $dest -Force
         $restored = $true
      }
      
      if ($restored) { Write-Output "Restore successful" }
      else { Write-Output "::ERROR::Failed to restore" }
    `.trim();

    try {
      const result = await runSystemAction('browser-backup-restore', { cmd: cmdStr, browserId: browser.id, type: 'restore', backupPath: targetBackupPath }, `RESTORE_${browserId.toUpperCase()}`, false, false);
      if (result && result.success && (!result.output || !result.output.includes('::ERROR::'))) {
        addLog(t.browser.restoreSuccess, 'success');
      }
    } catch (error) {
      console.error('Restore failed:', error);
    }
    setIsProcessing(false);
  };

  const handleOpenFolder = async () => {
    if (!systemApi) return;
    const docPath = await systemApi.getPath('documents');
    const backupDir = `${docPath}\\AhBiYout_Logs\\Browser_Backups`;
    const safeBackupDir = sanitizeForPowerShell(backupDir);
    try {
      await runSystemAction('browser-backup-restore', { cmd: `if (!(Test-Path "${safeBackupDir}")) { New-Item -ItemType Directory -Path "${safeBackupDir}" }; explorer.exe "${safeBackupDir}"` }, 'OPEN_BROWSER_BACKUP_FOLDER', false, false);
    } catch (error) {
      console.error('Failed to open folder:', error);
    }
  };

  const toggleSection = (section: 'browsers' | 'history') => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  return (
    <div className="space-y-8 animate-in slide-in-from-bottom-4">
      {/* Real-time Browser Search & Filter Toolbar */}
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
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'KO' ? '브라우저 이름 및 백업 기록 검색... (예: Chrome, Edge, Whale)' : 'Search browser name or backups... (e.g. Chrome, Edge, Whale)'}
              className={`w-full pl-10 pr-10 py-2.5 rounded-xl text-xs font-medium transition-all duration-200 focus:outline-none border ${
                isLight 
                  ? 'bg-white text-slate-800 border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 placeholder-slate-400' 
                  : 'bg-slate-950/80 text-white border-white/10 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 placeholder-slate-500'
              }`}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-white"
                title={lang === 'KO' ? '검색어 지우기' : 'Clear search'}
              >
                <SYSTEM_ICONS.Close className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Browser Filter Chips */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto text-xs">
            {[
              { id: 'ALL', label: lang === 'KO' ? '전체 브라우저' : 'All Browsers', count: filteredBrowsers.length },
              { id: 'chrome', label: 'Chrome', count: browsers.filter(b => b.id === 'chrome').length },
              { id: 'edge', label: 'Edge', count: browsers.filter(b => b.id === 'edge').length },
              { id: 'whale', label: 'Whale', count: browsers.filter(b => b.id === 'whale').length },
              { id: 'brave', label: 'Brave', count: browsers.filter(b => b.id === 'brave').length },
              { id: 'firefox', label: 'Firefox', count: browsers.filter(b => b.id === 'firefox').length },
            ].map((chip) => {
              const isSelected = selectedBrowserFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  onClick={() => setSelectedBrowserFilter(chip.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all duration-200 text-[11px] cursor-pointer border ${
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-600/30'
                      : isLight
                        ? 'bg-white/80 hover:bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                        : 'bg-white/5 hover:bg-white/10 text-slate-400 border-white/5 hover:text-white'
                  }`}
                >
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Browser Backup & Restore Section */}
      <section className={`border rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 transition-all ${
        isLight ? 'bg-white border-blue-500/30 shadow-blue-500/5' : 'bg-slate-900/40 border-blue-500/20'
      }`}>
        <div 
          onClick={() => toggleSection('browsers')}
          className="flex items-center justify-between cursor-pointer select-none group/sec"
        >
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-600 rounded-2xl shadow-lg shadow-blue-500/20">
              <SYSTEM_ICONS.Globe className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className={`text-[11px] font-black uppercase tracking-widest ${isLight ? 'text-slate-800' : 'text-white'}`}>
                  {t.browser.title}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-500/10 border border-blue-500/20 text-blue-400">
                  {filteredBrowsers.length}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">{t.browser.desc}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={(e) => { e.stopPropagation(); handleOpenFolder(); }}
              className={`px-3.5 py-2 rounded-xl text-[10px] font-bold transition-all flex items-center gap-2 border ${
                isLight 
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' 
                  : 'bg-slate-800 hover:bg-slate-700 text-white border-white/5'
              }`}
            >
              <SYSTEM_ICONS.FolderOpen className="w-4 h-4" />
              {t.browser.openFolder}
            </button>
            <button className="p-2 rounded-xl text-slate-400 group-hover/sec:text-white transition-colors">
              {expandedSections.browsers ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {(expandedSections.browsers || Boolean(searchQuery)) && (
          <>
            <div className={`p-4 rounded-2xl flex items-start gap-3 border ${
              isLight ? 'bg-blue-50 border-blue-200 text-blue-900' : 'bg-blue-500/10 border-blue-500/20 text-slate-300'
            }`}>
              <SYSTEM_ICONS.Question className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
              <p className="text-[10px] leading-relaxed">
                {lang === 'KO' 
                  ? '💡 주요 작동 방식 안내: 본 도구는 선택한 브라우저 내부의 모든 사용자 프로필(Default, Profile 1, Profile 2 등)의 즐겨찾기를 자동으로 감지하여 동시에 안전하게 백업 및 복구를 수행합니다. 따라서 한 번의 백업으로도 여러 개의 백업 기록이 자동으로 생성될 수 있으며 이는 정상적인 동시 다중 프로필 보호 기능입니다.'
                  : '💡 Dynamic Multi-Profile Protection: This tool automatically scans and captures bookmarks from all active browser profiles (Default, Profile 1, Profile 2, etc.) down to separate backup files simultaneously in a single click. Multiple backup history records are intentionally created to protect each user account/profile.'}
              </p>
            </div>

            {filteredBrowsers.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs italic">
                {lang === 'KO' ? '검색된 브라우저가 없습니다.' : 'No matching browsers found.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredBrowsers.map(browser => (
                  <div key={browser.id} className={`border rounded-2xl p-5 space-y-4 hover:border-blue-500/40 transition-all group ${
                    isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/50 border-white/5'
                  }`}>
                    <div className="flex items-center justify-between">
                      <span className={`text-[12px] font-black ${isLight ? 'text-slate-800' : 'text-white'}`}>{browser.name}</span>
                      <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleBackup(browser.id)}
                        disabled={isExecuting || isProcessing}
                        className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 shadow-blue-600/20 disabled:opacity-50 text-white rounded-xl text-[10px] font-black transition-all shadow-lg"
                      >
                        {t.browser.backup}
                      </button>
                      <button
                        onClick={() => handleRestore('', browser.id)}
                        disabled={isExecuting || isProcessing}
                        className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[10px] font-black transition-all shadow-lg shadow-emerald-600/20"
                      >
                        {t.browser.restore}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* Backup History & Restore Section */}
      <section className={`border rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 transition-all ${
        isLight ? 'bg-white border-emerald-500/30 shadow-emerald-500/5' : 'bg-slate-900/40 border-emerald-500/20'
      }`}>
        <div 
          onClick={() => toggleSection('history')}
          className="flex items-center justify-between cursor-pointer select-none group/sec"
        >
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-600 rounded-2xl shadow-lg shadow-emerald-500/20">
              <SYSTEM_ICONS.Save className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className={`text-[11px] font-black uppercase tracking-widest ${isLight ? 'text-slate-800' : 'text-white'}`}>
                  {lang === 'KO' ? '백업 기록 및 복구' : 'BACKUP HISTORY & RESTORE'}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                  {filteredBackups.length}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={(e) => { e.stopPropagation(); fetchBackups(); }}
              className={`p-2 rounded-lg transition-all border ${
                isLight 
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200' 
                  : 'bg-slate-800 hover:bg-slate-700 text-white border-white/5'
              }`}
              title={t.browser.refresh}
            >
              <SYSTEM_ICONS.Refresh className="w-4 h-4" />
            </button>
            <button className="p-2 rounded-xl text-slate-400 group-hover/sec:text-white transition-colors">
              {expandedSections.history ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {(expandedSections.history || Boolean(searchQuery)) && (
          <div className={`overflow-hidden border rounded-2xl ${
            isLight ? 'border-slate-200 bg-slate-50/50' : 'border-white/5 bg-slate-950/50'
          }`}>
            <table className="w-full text-left text-[10px]">
              <thead className={`uppercase tracking-tighter font-black border-b ${
                isLight ? 'bg-slate-100 text-slate-600 border-slate-200' : 'bg-slate-900/80 text-slate-400 border-white/5'
              }`}>
                <tr>
                  <th className="px-6 py-3">{lang === 'KO' ? '브라우저' : 'Browser'}</th>
                  <th className="px-6 py-3">{lang === 'KO' ? '백업 파일명' : 'File Name'}</th>
                  <th className="px-6 py-3">{lang === 'KO' ? '백업 일시' : 'Backup Date'}</th>
                  <th className="px-6 py-3 text-right">{lang === 'KO' ? '작업' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isLight ? 'divide-slate-200' : 'divide-white/5'}`}>
                {filteredBackups.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-slate-400 italic">
                      {t.browser.noBackup}
                    </td>
                  </tr>
                ) : (
                  filteredBackups.map((backup, idx) => (
                    <tr key={idx} className={`transition-colors group ${isLight ? 'hover:bg-slate-100/70' : 'hover:bg-white/5'}`}>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
                          <span className={`font-bold uppercase ${isLight ? 'text-slate-800' : 'text-white'}`}>{backup.browser}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-400 font-mono truncate max-w-[200px]" title={backup.name}>
                        {backup.name}
                      </td>
                      <td className="px-6 py-4 text-slate-400 font-mono">{backup.date}</td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => handleRestore(backup.path, backup.browser)}
                          disabled={isExecuting || isProcessing}
                          className="px-4 py-1.5 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white rounded-lg transition-all font-bold border border-emerald-600/30"
                        >
                          {t.browser.restore}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default BrowserTab;

