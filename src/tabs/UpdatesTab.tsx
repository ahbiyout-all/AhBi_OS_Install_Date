
import { systemApi } from '@/services/systemApi';
import { WinpeDialog } from '@/lib/winpeDialog';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { SYSTEM_ICONS, I18N, THEMES } from '@/constants';
import { RunOnSystem } from '@/types';
import ActionCard from '@/components/ActionCard';
import ToggleCard from '@/components/ToggleCard';
import { useAppStore } from '@/store/useAppStore';
import { useModalStore } from '@/store/useModalStore';
import { gitHubUpdaterService, GITHUB_REPO_CONFIG, CURRENT_APP_VERSION, GitHubReleaseInfo } from '@/services/gitHubUpdaterService';
import { HelpCircle, ArrowRight } from 'lucide-react';

interface UpdatesTabProps {
  lang: 'KO' | 'EN';
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
  editionId: string | null;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
}

const UpdatesTab: React.FC<UpdatesTabProps> = ({ lang, runSystemAction, editionId, isExecuting, isHelpMode, onShowHelp, hasPowerShell }) => {
  const t = I18N[lang];
  const { themeId } = useAppStore();
  const { openModal } = useModalStore();
  const isLight = THEMES[themeId]?.isLight;

  const [blockDrivers, setBlockDrivers] = useState(false);
  const [disableDO, setDisableDO] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // GitHub Live Auto-Updater State
  const [isCheckingGitHub, setIsCheckingGitHub] = useState(false);
  const [autoCheckEnabled, setAutoCheckEnabled] = useState(gitHubUpdaterService.isAutoCheckEnabled());
  const [lastCheckMessage, setLastCheckMessage] = useState<string | null>(null);

  // Search and Filter State
  const [cardSearchQuery, setCardSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<'ALL' | 'policy' | 'repair'>('ALL');

  const handleCheckGitHubUpdate = async () => {
    setIsCheckingGitHub(true);
    setLastCheckMessage(null);
    try {
      const res = await gitHubUpdaterService.checkForUpdates(true);
      if (res.hasUpdate && res.releaseInfo) {
        openModal('GITHUB_UPDATE', {
          releaseInfo: res.releaseInfo,
          currentVersion: res.currentVersion,
          latestVersion: res.latestVersion
        });
      } else if (res.error) {
        setLastCheckMessage(lang === 'KO' ? `확인 오류: ${res.error}` : `Error: ${res.error}`);
        await WinpeDialog.alert(
          lang === 'KO' 
            ? `GitHub 릴리즈 확인 중 문제가 발생했습니다.\n(${res.error})\nGitHub 사이트에서 직접 확인하실 수 있습니다.`
            : `Failed to check GitHub releases: ${res.error}`
        );
      } else {
        const msg = lang === 'KO' 
          ? `현재 최신 버전(v${res.currentVersion})을 사용하고 계십니다.` 
          : `You are already on the latest version (v${res.currentVersion}).`;
        setLastCheckMessage(msg);
        await WinpeDialog.alert(msg);
      }
    } catch (e: any) {
      setLastCheckMessage(e?.message || 'Error');
    } finally {
      setIsCheckingGitHub(false);
    }
  };

  const handleToggleAutoCheck = (enabled: boolean) => {
    setAutoCheckEnabled(enabled);
    gitHubUpdaterService.setAutoCheckEnabled(enabled);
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

  const cardsCount = useMemo(() => {
    let policyCount = 0;
    let repairCount = 0;
    let githubCount = 0;

    if (matchCard(t.updates.drivers, t.updates.driversDesc, "POLICY")) policyCount++;
    if (matchCard(t.updates.pause, lang === 'KO' ? "Pro / Enterprise / Education: 2099년 12월 31일까지, Home / 기타: 2042년 1월 1일까지 (윈도우 시스템 제한치)" : "Pause updates Pro / Enterprise / Education: Until December 31, 2099, Home / Others: Until January 1, 2042 (Windows system limit)", "PAUSE")) policyCount++;
    if (matchCard(t.updates.delivery, t.updates.deliveryDesc, "P2P")) policyCount++;
    if (matchCard(t.updates.reset, t.updates.resetDesc, "REPAIR")) repairCount++;
    if (matchCard(lang === 'KO' ? 'GitHub 실시간 릴리즈 자동 업데이트' : 'GitHub Live Auto-Updater', 'GitHub Releases ahbiyout-all/AhBiYout-Helper', 'GITHUB')) githubCount++;

    return {
      policy: policyCount,
      repair: repairCount,
      github: githubCount,
      total: policyCount + repairCount + githubCount
    };
  }, [matchCard, t, lang]);

  const syncPolicies = async () => {
    if (!systemApi) return;
    if (hasPowerShell === null || hasPowerShell === undefined) return;
    setIsLoading(true);
    
    try {
      const psCmd = `
        $drv = (Get-ItemProperty "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate" -Name ExcludeWUDriversInQualityUpdate -ErrorAction SilentlyContinue).ExcludeWUDriversInQualityUpdate;
        $doMode = (Get-ItemProperty "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization" -Name DODownloadMode -ErrorAction SilentlyContinue).DODownloadMode;
        $pauseTime = (Get-ItemProperty "HKLM:\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings" -Name PauseUpdatesExpiryTime -ErrorAction SilentlyContinue).PauseUpdatesExpiryTime;
        $noAuto = (Get-ItemProperty "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate\\AU" -Name NoAutoUpdate -ErrorAction SilentlyContinue).NoAutoUpdate;
        Write-Output "$($drv)|$($doMode)|$($pauseTime)|$($noAuto)"
      `.trim();
      
      const result = await runSystemAction('updates-sync-policies', { cmd: { ps: psCmd, cmd: psCmd } }, 'UPDATES_SYNC_POLICIES', true);
      if (result.success && result.output) {
        const parts = result.output.trim().split('|');
        if (parts.length >= 4) {
          const [drv, doMode, pauseTime, noAutoUpdate] = parts;
          setBlockDrivers(drv === "1");
          setDisableDO(doMode === "0");
          setIsPaused(!!pauseTime || noAutoUpdate === "1");
        }
      }
    } catch (e) {
      console.error("Sync policies failed", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    syncPolicies();
  }, [editionId, hasPowerShell]);

  const handleTogglePause = async (shouldPause: boolean) => {
    const original = isPaused;
    setIsPaused(shouldPause); // Optimistic UI update
    
    let psCmd = "";
    let cmd = "";
    const proTiers = ['professional', 'enterprise', 'education', 'professionalworkstation', 'enterprises'];
    const isProTier = editionId && proTiers.includes(editionId.toLowerCase());
    const targetDate = isProTier ? "2099-12-31T00:00:00Z" : "2042-01-01T00:00:00Z";
    
    if (shouldPause) {
      psCmd = `
        $targetDate = "${targetDate}"
        $startDate = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
        $path = "HKLM:\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings"
        if (!(Test-Path $path)) { New-Item -Path $path -Force | Out-Null }
        Set-ItemProperty -Path $path -Name "PauseUpdatesExpiryTime" -Value $targetDate -Type String -Force
        Set-ItemProperty -Path $path -Name "PauseFeatureUpdatesEndTime" -Value $targetDate -Type String -Force
        Set-ItemProperty -Path $path -Name "PauseQualityUpdatesEndTime" -Value $targetDate -Type String -Force
        Set-ItemProperty -Path $path -Name "PauseUpdatesStartTime" -Value $startDate -Type String -Force
        Set-ItemProperty -Path $path -Name "PauseFeatureUpdatesStartTime" -Value $startDate -Type String -Force
        Set-ItemProperty -Path $path -Name "PauseQualityUpdatesStartTime" -Value $startDate -Type String -Force
        $polPath = "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate\\AU"
        if (!(Test-Path $polPath)) { New-Item -Path $polPath -Force | Out-Null }
        Set-ItemProperty -Path $polPath -Name "NoAutoUpdate" -Value 1 -Type DWord -Force
        Restart-Service -Name wuauserv -ErrorAction SilentlyContinue
      `.trim();
      cmd = `reg add "HKLM\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings" /v PauseUpdatesExpiryTime /t REG_SZ /d "${targetDate}" /f & reg add "HKLM\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings" /v PauseFeatureUpdatesEndTime /t REG_SZ /d "${targetDate}" /f & reg add "HKLM\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings" /v PauseQualityUpdatesEndTime /t REG_SZ /d "${targetDate}" /f & reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate\\AU" /v NoAutoUpdate /t REG_DWORD /d 1 /f & net stop wuauserv /y & net start wuauserv`;
    } else {
      psCmd = `
        $path = "HKLM:\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings"
        Remove-ItemProperty -Path $path -Name "PauseUpdatesExpiryTime" -ErrorAction SilentlyContinue
        Remove-ItemProperty -Path $path -Name "PauseFeatureUpdatesEndTime" -ErrorAction SilentlyContinue
        Remove-ItemProperty -Path $path -Name "PauseQualityUpdatesEndTime" -ErrorAction SilentlyContinue
        Remove-ItemProperty -Path $path -Name "PauseUpdatesStartTime" -ErrorAction SilentlyContinue
        Remove-ItemProperty -Path $path -Name "PauseFeatureUpdatesStartTime" -ErrorAction SilentlyContinue
        Remove-ItemProperty -Path $path -Name "PauseQualityUpdatesStartTime" -ErrorAction SilentlyContinue
        $polPath = "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate\\AU"
        Remove-ItemProperty -Path $polPath -Name "NoAutoUpdate" -ErrorAction SilentlyContinue
        Restart-Service -Name wuauserv -ErrorAction SilentlyContinue
      `.trim();
      cmd = `reg delete "HKLM\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings" /v PauseUpdatesExpiryTime /f & reg delete "HKLM\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings" /v PauseFeatureUpdatesEndTime /f & reg delete "HKLM\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings" /v PauseQualityUpdatesEndTime /f & reg delete "HKLM\\SOFTWARE\\Microsoft\\WindowsUpdate\\UX\\Settings" /v PauseUpdatesStartTime /f & reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate\\AU" /v NoAutoUpdate /f & net stop wuauserv /y & net start wuauserv`;
    }
    
    try {
      const result = await runSystemAction('update-pause-toggle', { 
        shouldPause, 
        targetDate,
        cmd: { ps: psCmd, cmd } 
      }, `UPDATE_PAUSE_${shouldPause ? 'ON' : 'OFF'}`);
      if (result.success) {
        await syncPolicies();
      } else {
        setIsPaused(original);
      }
    } catch {
      setIsPaused(original);
    }
  };

  const handleToggleDeliveryOpt = async (val: boolean) => {
    const original = disableDO;
    setDisableDO(val); // Optimistic UI update
    const psCmd = `
      $path = "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization"
      if (!(Test-Path $path)) { New-Item -Path $path -Force | Out-Null }
      Set-ItemProperty -Path $path -Name "DODownloadMode" -Value ${val ? 0 : 1} -Type DWord -Force
      & reg.exe add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization" /v DODownloadMode /t REG_DWORD /d ${val ? 0 : 1} /f
    `.trim();
    const cmd = `reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization" /v DODownloadMode /t REG_DWORD /d ${val ? 0 : 1} /f`;
    try {
      const result = await runSystemAction('update-do-toggle', { 
        disableDO: val,
        disable: val,
        allowP2P: !val,
        cmd: { ps: psCmd, cmd } 
      }, `UPDATE_DO_${val ? 'DISABLE' : 'ENABLE'}`);
      if (result.success) {
        await syncPolicies();
      } else {
        setDisableDO(original);
      }
    } catch {
      setDisableDO(original);
    }
  };

  const handleDeepUpdateReset = async () => {
    const confirmMsg = lang === 'KO' 
        ? "업데이트 마스터 초기화를 시작합니다. 모든 단계가 로그에 기록되며 완료 후 재부팅이 필수입니다. 진행하시겠습니까?"
        : "Starting Master Update Reset. All steps will be logged. Reboot required. Proceed?";
    
    if (!(await WinpeDialog.confirm(confirmMsg))) return;

    const dt = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
    const usePowerShell = hasPowerShell === true;

    const phases = usePowerShell ? [
      { desc: "PHASE 1: STOP SERVICES", cmd: '"wuauserv", "bits", "cryptsvc", "appidsvc", "msiserver" | ForEach-Object { Stop-Service -Name $_ -Force -ErrorAction SilentlyContinue }' },
      { desc: "PHASE 2: KILL PROCESSES", cmd: "taskkill /f /fi 'SERVICES eq cryptsvc' /t 2>$null; taskkill /f /fi 'SERVICES eq wuauserv' /t 2>$null; Start-Sleep -Seconds 1" },
      { desc: "PHASE 3: RENAME CACHE", cmd: `
        $dt = "${dt}";
        if (Test-Path "$env:systemroot\\SoftwareDistribution") { Rename-Item -Path "$env:systemroot\\SoftwareDistribution" -NewName "SD.old.$dt" -Force -ErrorAction SilentlyContinue };
        $cr2 = "$env:systemroot\\System32\\catroot2";
        if (Test-Path $cr2) {
          for ($i=0; $i -lt 3; $i++) {
            try { Rename-Item -Path $cr2 -NewName "CR2.old.$dt" -Force -ErrorAction Stop; break }
            catch { Stop-Service cryptsvc -Force -ErrorAction SilentlyContinue; Start-Sleep -Seconds 2 }
          }
        }
      `.trim() },
      { desc: "PHASE 4: RESET NETWORK", cmd: "bitsadmin /reset /allusers; netsh winsock reset" }, // 고정 IP 유지를 위해 'netsh int ip reset' 제거
      { desc: "PHASE 5: RE-REGISTER DLL", cmd: '$dlls = "wuapi.dll","wuaueng.dll","wups.dll","wups2.dll"; foreach($d in $dlls) { regsvr32.exe /s $d }' },
      { desc: "PHASE 6: RESTORE SERVICES", cmd: '"wuauserv", "bits", "cryptsvc" | ForEach-Object { Set-Service -Name $_ -StartupType Automatic; Start-Service -Name $_ -ErrorAction SilentlyContinue }; Start-Service -Name "appidsvc" -ErrorAction SilentlyContinue' }
    ] : [
      { desc: "PHASE 1: STOP SERVICES", cmd: "net stop wuauserv /y & net stop bits /y & net stop cryptsvc /y & net stop appidsvc /y & net stop msiserver /y" },
      { desc: "PHASE 2: KILL PROCESSES", cmd: "taskkill /f /fi \"SERVICES eq cryptsvc\" /t & taskkill /f /fi \"SERVICES eq wuauserv\" /t" },
      { desc: "PHASE 3: RENAME CACHE", cmd: `ren "%systemroot%\\SoftwareDistribution" "SD.old.${dt}" & ren "%systemroot%\\System32\\catroot2" "CR2.old.${dt}"` },
      { desc: "PHASE 4: RESET NETWORK", cmd: "bitsadmin /reset /allusers & netsh winsock reset" },
      { desc: "PHASE 5: RE-REGISTER DLL", cmd: "regsvr32.exe /s wuapi.dll & regsvr32.exe /s wuaueng.dll & regsvr32.exe /s wups.dll & regsvr32.exe /s wups2.dll" },
      { desc: "PHASE 6: RESTORE SERVICES", cmd: "sc config wuauserv start= auto & sc config bits start= auto & sc config cryptsvc start= auto & sc config appidsvc start= demand & net start wuauserv & net start bits & net start cryptsvc & net start appidsvc" }
    ];

    for (const phase of phases) {
      await runSystemAction('update-reset-step', { cmd: phase.cmd }, phase.desc, false, false);
    }

    const finalCmd = usePowerShell ? "Write-Output 'MASTER RESET COMPLETE'" : "echo MASTER RESET COMPLETE";
    await runSystemAction('update-reset-step', { cmd: finalCmd }, "UPDATE_RESET_FINAL_CHECK", false, true);
  };

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-4 bg-blue-500 rounded-full"></div>
          <h2 className="text-[11px] font-black text-blue-500 uppercase tracking-widest">{t.updates.drivers} & {t.tabs.updates}</h2>
        </div>
        <button 
          onClick={syncPolicies} 
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all border ${
            isLight ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-white/5'
          }`}
          title="Sync Update Status"
        >
          <SYSTEM_ICONS.Refresh className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>{lang === 'KO' ? '상태 동기화' : 'Sync Status'}</span>
        </button>
      </div>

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
              placeholder={lang === 'KO' ? '업데이트 설정 및 수리 카드 검색... (예: 드라이버, 일시중지, 초기화)' : 'Search update settings & repair cards... (e.g. Drivers, Pause, Reset)'}
              className={`w-full pl-10 pr-10 py-2.5 rounded-xl text-xs font-medium transition-all duration-200 focus:outline-none border ${
                isLight 
                  ? 'bg-white text-slate-800 border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 placeholder-slate-400' 
                  : 'bg-slate-950/80 text-white border-white/10 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 placeholder-slate-500'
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

          {/* Category Filter Chips */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto text-xs">
            {[
              { id: 'ALL', label: lang === 'KO' ? '전체 설정' : 'All Options', count: cardsCount.total },
              { id: 'github', label: lang === 'KO' ? 'GitHub 실시간 릴리즈' : 'GitHub Live Releases', count: cardsCount.github },
              { id: 'policy', label: lang === 'KO' ? '업데이트 정책/제어' : 'Policies & Control', count: cardsCount.policy },
              { id: 'repair', label: lang === 'KO' ? '마스터 수리/초기화' : 'Master Reset', count: cardsCount.repair },
            ].map((chip) => {
              const isSelected = selectedFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  onClick={() => setSelectedFilter(chip.id as any)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all duration-200 text-[11px] cursor-pointer border ${
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-600/30'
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
      </div>

      {/* Empty Search Result State */}
      {cardsCount.total === 0 && cardSearchQuery && (
        <div className={`p-10 text-center rounded-3xl border ${
          isLight ? 'bg-white border-slate-200 text-slate-600' : 'bg-slate-900/40 border-white/10 text-slate-400'
        }`}>
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <SYSTEM_ICONS.Search className="w-6 h-6" />
          </div>
          <h4 className={`text-sm font-black uppercase tracking-wider mb-1 ${isLight ? 'text-slate-800' : 'text-white'}`}>
            {lang === 'KO' ? '일치하는 업데이트 설정 카드가 없습니다' : 'No matching update cards found'}
          </h4>
          <p className="text-xs text-slate-400 mb-4 max-w-sm mx-auto">
            {lang === 'KO' 
              ? `"${cardSearchQuery}" 검색어와 일치하는 항목이 없습니다. 다른 키워드로 검색해보세요.`
              : `No options match "${cardSearchQuery}". Please try another keyword.`}
          </p>
          <button
            onClick={() => {
              setCardSearchQuery('');
              setSelectedFilter('ALL');
            }}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/20"
          >
            {lang === 'KO' ? '검색 필터 초기화' : 'Reset Search Filters'}
          </button>
        </div>
      )}

      {/* Updates Policy Direction Guide Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 rounded-2xl bg-gradient-to-r from-blue-950/60 to-slate-900/80 border border-blue-500/30 shadow-inner">
        <div className="flex items-center gap-2">
          <span className="text-sm">💡</span>
          <div>
            <span className="text-xs font-bold text-blue-200">
              {lang === 'KO' ? '토글 방향 일관성 안내' : 'Unified Toggle Direction Standard'}
            </span>
            <span className="text-[11px] text-slate-400 ml-2 hidden md:inline">
              {lang === 'KO' ? '모든 탭에서 오른쪽(ON)은 [ 허용 / 활성화 / 적용 ], 왼쪽(OFF)은 [ 차단 / 비활성화 / 해제 ]로 통일됩니다.' : 'Right (ON) = [ Allow / Enable ], Left (OFF) = [ Block / Disable ].'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px] font-extrabold shrink-0 flex-wrap">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-sans font-bold">{lang === 'KO' ? '오른쪽 ➔' : 'RIGHT ➔'}</span>
            <span className="bg-emerald-500/30 px-1.5 py-0.5 rounded text-emerald-200 font-black">
              {lang === 'KO' ? '[ 허용 / 활성화 ] (ON)' : '[ ALLOW / ENABLE ] (ON)'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-rose-400" />
            <span className="font-sans font-bold">{lang === 'KO' ? '왼쪽 ➔' : 'LEFT ➔'}</span>
            <span className="bg-rose-500/30 px-1.5 py-0.5 rounded text-rose-200 font-black">
              {lang === 'KO' ? '[ 차단 / 비활성화 ] (OFF)' : '[ BLOCK / DISABLE ] (OFF)'}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* GitHub Releases Live Auto-Updater Section Card */}
        {(selectedFilter === 'ALL' || (selectedFilter as string) === 'github') && matchCard(lang === 'KO' ? 'GitHub 실시간 릴리즈 자동 업데이트' : 'GitHub Live Auto-Updater', 'GitHub Releases ahbiyout-all/AhBiYout-Helper', 'GITHUB') && (
          <div className="md:col-span-2 p-5 rounded-2xl bg-gradient-to-br from-indigo-950/60 via-purple-950/40 to-slate-900/70 border border-indigo-500/30 shadow-xl backdrop-blur-md space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 shrink-0 shadow-md shadow-indigo-500/10">
                  <SYSTEM_ICONS.Refresh className={`w-5 h-5 text-indigo-300 ${isCheckingGitHub ? 'animate-spin' : ''}`} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.2 rounded-md bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 text-[9px] font-black uppercase tracking-wider">
                      GITHUB LIVE
                    </span>
                    <span className="text-xs text-slate-400 font-mono">
                      {GITHUB_REPO_CONFIG.owner}/{GITHUB_REPO_CONFIG.repo}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white mt-0.5">
                    {lang === 'KO' ? 'GitHub Releases 실시간 자동 업데이트 및 버전 연동' : 'GitHub Releases Live Auto-Updater & Version Sync'}
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const simInfo = gitHubUpdaterService.getSimulatedReleaseInfo();
                    openModal('GITHUB_UPDATE', {
                      releaseInfo: simInfo,
                      currentVersion: CURRENT_APP_VERSION,
                      latestVersion: simInfo.tag_name.replace(/^v/i, '')
                    });
                  }}
                  className="px-3 py-2 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white rounded-xl text-xs font-bold transition-all border border-white/10 active:scale-95 cursor-pointer flex items-center gap-1.5"
                  title={lang === 'KO' ? '업데이트 알림 팝업창 미리보기 테스트' : 'Preview Update Notification Popup'}
                >
                  <HelpCircle className="w-3.5 h-3.5 text-indigo-400" />
                  <span>{lang === 'KO' ? '팝업창 테스트' : 'Preview Popup'}</span>
                </button>

                <button
                  onClick={handleCheckGitHubUpdate}
                  disabled={isCheckingGitHub}
                  className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-600/30 active:scale-95 disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                >
                  <SYSTEM_ICONS.Refresh className={`w-3.5 h-3.5 ${isCheckingGitHub ? 'animate-spin' : ''}`} />
                  <span>{isCheckingGitHub ? (lang === 'KO' ? '확인 중...' : 'Checking...') : (lang === 'KO' ? '지금 릴리즈 확인' : 'Check for Updates')}</span>
                </button>
                <a
                  href={GITHUB_REPO_CONFIG.releasesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-colors"
                  title="GitHub Releases"
                >
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-1.5 font-mono text-[11px]">
                  <span className="text-slate-400">{lang === 'KO' ? '현재 버전:' : 'Current Version:'}</span>
                  <span className="px-2 py-0.5 rounded bg-black/40 text-emerald-300 font-bold border border-emerald-500/30">
                    v{CURRENT_APP_VERSION}
                  </span>
                </div>
                {lastCheckMessage && (
                  <span className="text-[11px] text-indigo-300 font-medium">
                    {lastCheckMessage}
                  </span>
                )}
              </div>

              <label className="flex items-center gap-2 text-slate-400 cursor-pointer select-none text-[11px]">
                <input
                  type="checkbox"
                  checked={autoCheckEnabled}
                  onChange={(e) => handleToggleAutoCheck(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500"
                />
                <span>{lang === 'KO' ? '앱 시작 시 자동 업데이트 확인' : 'Check on app startup'}</span>
              </label>
            </div>
          </div>
        )}

        {(selectedFilter === 'ALL' || selectedFilter === 'policy') && matchCard(lang === 'KO' ? '드라이버 자동 업데이트' : 'Automatic Driver Updates', t.updates.driversDesc, "POLICY") && (
          <ToggleCard 
            icon={<SYSTEM_ICONS.Shield />} 
            title={lang === 'KO' ? '드라이버 자동 업데이트 (Windows Update)' : 'Automatic Driver Updates (Windows Update)'} 
            description={lang === 'KO' ? '윈도우 업데이트 시 하드웨어 제조사 드라이버 자동 다운로드 및 설치를 허용합니다.' : 'Allow automatic driver installation via Windows Update.'} 
            isOn={!blockDrivers} 
            onLabel={lang === 'KO' ? '드라이버 허용 (ON)' : 'ALLOWED (ON)'}
            offLabel={lang === 'KO' ? '드라이버 차단 (OFF)' : 'BLOCKED (OFF)'}
            onToggle={async (allowDrivers) => {
              setIsLoading(true);
              const original = blockDrivers;
              setBlockDrivers(!allowDrivers); // Optimistic UI update
              const psCmd = `
                $path = "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate"
                if (!(Test-Path $path)) { New-Item -Path $path -Force | Out-Null }
                Set-ItemProperty -Path $path -Name "ExcludeWUDriversInQualityUpdate" -Value ${allowDrivers ? 0 : 1} -Type DWord -Force
                & reg.exe add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate" /v ExcludeWUDriversInQualityUpdate /t REG_DWORD /d ${allowDrivers ? 0 : 1} /f
              `.trim();
              const cmd = `reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate" /v ExcludeWUDriversInQualityUpdate /t REG_DWORD /d ${allowDrivers ? 0 : 1} /f`;
              const result = await runSystemAction('update-policy-toggle', { 
                allowDrivers, 
                block: !allowDrivers,
                cmd: { ps: psCmd, cmd } 
              }, `UPDATE_DRIVERS_${allowDrivers ? 'ALLOW' : 'BLOCK'}`);
              if (result.success) {
                await syncPolicies();
              } else {
                setBlockDrivers(original);
              }
              setIsLoading(false);
            }} 
            isLoading={isLoading || isExecuting}
            isHelpMode={isHelpMode}
            onShowHelp={onShowHelp}
            helpKey="driverUpdate"
            safeModeReady={true}
          />
        )}

        {(selectedFilter === 'ALL' || selectedFilter === 'policy') && matchCard(t.updates.pause, lang === 'KO' ? "Pro / Enterprise / Education: 2099년 12월 31일까지, Home / 기타: 2042년 1월 1일까지 (윈도우 시스템 제한치)" : "Pause updates Pro / Enterprise / Education: Until December 31, 2099, Home / Others: Until January 1, 2042 (Windows system limit)", "PAUSE") && (
          <ToggleCard 
            icon={<SYSTEM_ICONS.Clock />} 
            title={lang === 'KO' ? '윈도우 업데이트 일시 중지' : 'Pause Windows Updates'} 
            description={lang === 'KO' ? "Pro / Enterprise / Education: 2099년 12월 31일까지, Home / 기타: 2042년 1월 1일까지 (윈도우 시스템 제한치)" : "Pause updates Pro / Enterprise / Education: Until December 31, 2099, Home / Others: Until January 1, 2042 (Windows system limit)"} 
            isOn={isPaused} 
            onLabel={lang === 'KO' ? '일시중지 적용 (ON)' : 'PAUSED (ON)'}
            offLabel={lang === 'KO' ? '업데이트 진행 (OFF)' : 'ACTIVE (OFF)'}
            onToggle={handleTogglePause} 
            isLoading={isLoading || isExecuting}
            isHelpMode={isHelpMode}
            onShowHelp={onShowHelp}
            helpKey="pauseUpdate"
            safeModeReady={true}
          />
        )}

        {(selectedFilter === 'ALL' || selectedFilter === 'policy') && matchCard(lang === 'KO' ? '배달 최적화 P2P 공유' : 'Delivery Optimization', t.updates.deliveryDesc, "P2P") && (
          <ToggleCard 
            icon={<SYSTEM_ICONS.Bolt />} 
            title={lang === 'KO' ? '배달 최적화 P2P 네트워크 공유' : 'Delivery Optimization (P2P Network Sharing)'} 
            description={lang === 'KO' ? '로컬 네트워크 및 인터넷의 다른 PC와 업데이트 파일을 P2P로 공유하여 다운로드 속도를 높입니다.' : 'Allow P2P sharing of updates across local network and internet.'} 
            isOn={!disableDO} 
            onLabel={lang === 'KO' ? 'P2P 허용 (ON)' : 'P2P ALLOWED (ON)'}
            offLabel={lang === 'KO' ? 'P2P 차단 (OFF)' : 'P2P BLOCKED (OFF)'}
            onToggle={async (allowP2P) => {
              await handleToggleDeliveryOpt(!allowP2P);
            }} 
            isLoading={isLoading || isExecuting}
            isHelpMode={isHelpMode}
            onShowHelp={onShowHelp}
            helpKey="deliveryOptimization"
            safeModeReady={true}
          />
        )}

        {(selectedFilter === 'ALL' || selectedFilter === 'repair') && matchCard(t.updates.reset, t.updates.resetDesc, "REPAIR") && (
          <div className="md:col-span-2">
            <ActionCard 
              icon={<SYSTEM_ICONS.Refresh />} 
              title={t.updates.reset} 
              description={t.updates.resetDesc} 
              colorClass="red" 
              badge="REPAIR"
              onClick={handleDeepUpdateReset} 
              isHelpMode={isHelpMode}
              onShowHelp={onShowHelp}
              helpKey="updateReset"
              safeModeReady={true}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default UpdatesTab;
