import React, { useState, useEffect, useMemo } from 'react';
import { Gamepad2, Zap, Cpu, ShieldCheck, Activity, RefreshCw, AlertTriangle, CheckCircle2, Play, Clock, Search, X } from 'lucide-react';
import ActionCard from '@/components/ActionCard';
import ToggleCard from '@/components/ToggleCard';
import { systemApi } from '@/services/systemApi';
import { useAppStore } from '@/store/useAppStore';
import { THEMES } from '@/constants';

interface GamingTuningTabProps {
  lang: 'KO' | 'EN';
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
  addLog: (msg: string, type?: 'info' | 'error' | 'success' | 'warning' | 'command') => void;
  isExecuting?: boolean;
  hasPowerShell?: boolean | null;
}

const GamingTuningTab: React.FC<GamingTuningTabProps> = ({
  lang,
  runSystemAction,
  addLog,
  isExecuting = false,
  hasPowerShell
}) => {
  const { themeId } = useAppStore();
  const theme = THEMES[themeId] || THEMES.black;
  const isLight = theme.isLight ?? false;

  // Search & Filter State
  const [cardSearchQuery, setCardSearchQuery] = useState('');
  const [selectedCardFilter, setSelectedCardFilter] = useState<'ALL' | 'TIMER' | 'MMCSS' | 'MSI'>('ALL');

  const [mmcssStatus, setMmcssStatus] = useState<{
    responsiveness: string;
    networkThrottling: string;
    gamePriority: string;
    isOptimized: boolean;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [msiDevices, setMsiDevices] = useState<Array<{ name: string; class: string; msiSupported: boolean }>>([]);
  const [isScanningMsi, setIsScanningMsi] = useState(false);

  // Module 1: AhBiTimerOpt.dll native state
  const [timerResolutionMs, setTimerResolutionMs] = useState<number>(0.5);
  const [isTimerLocked, setIsTimerLocked] = useState<boolean>(true);

  // Card filter helper
  const matchCard = (title?: string, description?: string, badge?: string) => {
    if (!cardSearchQuery.trim()) return true;
    const q = cardSearchQuery.toLowerCase();
    return (
      (title && title.toLowerCase().includes(q)) ||
      (description && description.toLowerCase().includes(q)) ||
      (badge && badge.toLowerCase().includes(q))
    );
  };

  const cardCategoryCounts = useMemo(() => {
    const timerMatch = matchCard(
      'AhBiTimerOpt.dll 초정밀 0.500ms 타이머 엔진 NtSetTimerResolution',
      '커널 타이머 해상도 0.5ms 강제 고정 마우스 인풋 지연 단축 Ultra-Precision Timer'
    );
    const mmcssMatch = matchCard(
      'MMCSS 커스텀 프로파일러 SystemResponsiveness',
      '게임 CPU 100% 점유 NetworkThrottlingIndex GPU 우선순위 Priority Profiler'
    );
    const msiMatch = matchCard(
      'GPU 네트워크 인터럽트 분배기 MSI-Mode PCIe Interrupt Allocator',
      'Message Signaled Interrupts IRQ 충돌 방지 고우선순위 High Priority'
    );

    const timerCount = timerMatch ? 1 : 0;
    const mmcssCount = mmcssMatch ? 1 : 0;
    const msiCount = msiMatch ? 1 : 0;

    return {
      all: timerCount + mmcssCount + msiCount,
      timer: timerCount,
      mmcss: mmcssCount,
      msi: msiCount,
    };
  }, [cardSearchQuery, lang]);

  const fetchTimerOptStatus = async () => {
    try {
      const res = await systemApi.nativeTimerOpt.getStatus();
      if (res) {
        setTimerResolutionMs(res.currentResolutionMs || 0.5);
        setIsTimerLocked(res.isTimerLocked ?? true);
      }
    } catch {}
  };

  const handleSetTimerResolution = async (req100ns: number) => {
    setIsLoading(true);
    const res = await systemApi.nativeTimerOpt.setResolution(req100ns);
    if (res.success) {
      setTimerResolutionMs(req100ns / 10000.0);
      setIsTimerLocked(true);
      addLog(lang === 'KO' ? `[AhBiTimerOpt.dll] 커널 타이머 해상도를 ${(req100ns / 10000.0).toFixed(3)}ms로 즉시 고정했습니다.` : `[AhBiTimerOpt.dll] Locked timer to ${(req100ns / 10000.0).toFixed(3)}ms`, 'success');
    }
    setIsLoading(false);
  };

  const handleRestoreTimerDefault = async () => {
    setIsLoading(true);
    const res = await systemApi.nativeTimerOpt.restoreResolution();
    if (res.success) {
      setTimerResolutionMs(15.625);
      setIsTimerLocked(false);
      addLog(lang === 'KO' ? '[AhBiTimerOpt.dll] 타이머 해상도를 윈도우 기본값으로 복원했습니다.' : '[AhBiTimerOpt.dll] Restored timer to Windows default.', 'info');
    }
    setIsLoading(false);
  };

  const fetchMmcssStatus = async () => {
    setIsLoading(true);
    try {
      const cmd = `
        $path = "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile"
        $gamePath = "$path\\Tasks\\Games"
        $resp = (Get-ItemProperty -Path $path -Name "SystemResponsiveness" -ErrorAction SilentlyContinue).SystemResponsiveness
        $net = (Get-ItemProperty -Path $path -Name "NetworkThrottlingIndex" -ErrorAction SilentlyContinue).NetworkThrottlingIndex
        $prio = (Get-ItemProperty -Path $gamePath -Name "GPU Priority" -ErrorAction SilentlyContinue)."GPU Priority"
        [PSCustomObject]@{
          Responsiveness = if ($null -ne $resp) { $resp } else { "N/A" }
          NetworkThrottling = if ($null -ne $net) { "$net" } else { "N/A" }
          GamePriority = if ($null -ne $prio) { "$prio" } else { "N/A" }
        } | ConvertTo-Json -Compress
      `;
      const res = await runSystemAction('fetch-mmcss', { cmd }, lang === 'KO' ? 'MMCSS 프로파일 상태 조회 중...' : 'Fetching MMCSS Profile...', true);
      if (res.success && res.output) {
        try {
          const data = JSON.parse(res.output.trim());
          const isOpt = data.Responsiveness === 0 || data.Responsiveness === "0" || data.NetworkThrottling === "4294967295" || data.NetworkThrottling === "-1";
          setMmcssStatus({
            responsiveness: String(data.Responsiveness),
            networkThrottling: String(data.NetworkThrottling),
            gamePriority: String(data.GamePriority),
            isOptimized: isOpt
          });
        } catch (e) {
          console.error("MMCSS parse error", e);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const applyMmcssProfile = async (optimize: boolean) => {
    const desc = optimize
      ? (lang === 'KO' ? '게이밍 저지연 MMCSS 프로파일 적용 중...' : 'Applying Ultra-Low Latency MMCSS Profile...')
      : (lang === 'KO' ? 'MMCSS 기본 시스템 설정으로 복원 중...' : 'Restoring Default MMCSS Profile...');
    
    const cmd = optimize ? `
      $path = "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile"
      $gamePath = "$path\\Tasks\\Games"
      if (-not (Test-Path $path)) { New-Item -Path $path -Force | Out-Null }
      if (-not (Test-Path $gamePath)) { New-Item -Path $gamePath -Force | Out-Null }
      Set-ItemProperty -Path $path -Name "SystemResponsiveness" -Value 0 -Type DWord -Force
      Set-ItemProperty -Path $path -Name "NetworkThrottlingIndex" -Value 0xFFFFFFFF -Type DWord -Force
      Set-ItemProperty -Path $gamePath -Name "GPU Priority" -Value 8 -Type DWord -Force
      Set-ItemProperty -Path $gamePath -Name "Priority" -Value 6 -Type DWord -Force
      Set-ItemProperty -Path $gamePath -Name "Scheduling Category" -Value "High" -Type String -Force
      Set-ItemProperty -Path $gamePath -Name "SFIO Priority" -Value "High" -Type String -Force
      Write-Host "MMCSS Gaming Profile Successfully Applied!" -ForegroundColor Green
    ` : `
      $path = "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile"
      $gamePath = "$path\\Tasks\\Games"
      Set-ItemProperty -Path $path -Name "SystemResponsiveness" -Value 20 -Type DWord -ErrorAction SilentlyContinue
      Set-ItemProperty -Path $path -Name "NetworkThrottlingIndex" -Value 10 -Type DWord -ErrorAction SilentlyContinue
      Set-ItemProperty -Path $gamePath -Name "GPU Priority" -Value 8 -Type DWord -ErrorAction SilentlyContinue
      Set-ItemProperty -Path $gamePath -Name "Priority" -Value 2 -Type DWord -ErrorAction SilentlyContinue
      Set-ItemProperty -Path $gamePath -Name "Scheduling Category" -Value "Medium" -Type String -ErrorAction SilentlyContinue
      Write-Host "MMCSS Default Profile Restored." -ForegroundColor Yellow
    `;

    const res = await runSystemAction('apply-mmcss', { cmd }, desc);
    if (res.success) {
      addLog(optimize ? "MMCSS Ultra-Low Latency Profile applied." : "MMCSS profile reset to default.", "success");
      fetchMmcssStatus();
    }
  };

  const scanMsiDevices = async () => {
    setIsScanningMsi(true);
    try {
      const cmd = `
        $devs = Get-PnpDevice -PresentOnly | Where-Object { $_.Class -in @('Display', 'Net') } | Select-Object -First 10
        $result = @()
        foreach ($d in $devs) {
          $msi = $false
          try {
            $regPath = "HKLM:\\SYSTEM\\CurrentControlSet\\Enum\\$($d.InstanceId)\\Device Parameters\\Interrupt Management\\MessageSignaledInterruptProperties"
            if (Test-Path $regPath) {
              $val = Get-ItemProperty -Path $regPath -Name "MSISupported" -ErrorAction SilentlyContinue
              if ($val.MSISupported -eq 1) { $msi = $true }
            }
          } catch {}
          $result += [PSCustomObject]@{
            Name = $d.FriendlyName
            Class = $d.Class
            MsiSupported = $msi
          }
        }
        $result | ConvertTo-Json -Compress
      `;
      const res = await runSystemAction('scan-msi', { cmd }, lang === 'KO' ? 'PCIe 장치 MSI 인터럽트 모드 조회 중...' : 'Scanning PCIe MSI Interrupt Modes...', true);
      if (res.success && res.output) {
        try {
          const parsed = JSON.parse(res.output.trim());
          const arr = Array.isArray(parsed) ? parsed : [parsed];
          setMsiDevices(arr.map((item: any) => ({
            name: item.Name || "Unknown Device",
            class: item.Class || "Generic",
            msiSupported: !!item.MsiSupported
          })));
        } catch (e) {
          console.error("MSI parse error", e);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsScanningMsi(false);
    }
  };

  const enableAllMsiMode = async () => {
    const cmd = `
      $devs = Get-PnpDevice -PresentOnly | Where-Object { $_.Class -in @('Display', 'Net') }
      $count = 0
      foreach ($d in $devs) {
        try {
          $regPath = "HKLM:\\SYSTEM\\CurrentControlSet\\Enum\\$($d.InstanceId)\\Device Parameters\\Interrupt Management\\MessageSignaledInterruptProperties"
          if (-not (Test-Path $regPath)) { New-Item -Path $regPath -Force | Out-Null }
          Set-ItemProperty -Path $regPath -Name "MSISupported" -Value 1 -Type DWord -Force
          $affPath = "HKLM:\\SYSTEM\\CurrentControlSet\\Enum\\$($d.InstanceId)\\Device Parameters\\Interrupt Management\\Affinity Policy"
          if (-not (Test-Path $affPath)) { New-Item -Path $affPath -Force | Out-Null }
          Set-ItemProperty -Path $affPath -Name "DevicePriority" -Value 3 -Type DWord -Force
          $count++
        } catch {}
      }
      Write-Host "Enabled MSI Mode and High Priority for $count devices." -ForegroundColor Green
    `;
    const res = await runSystemAction('enable-msi', { cmd }, lang === 'KO' ? 'GPU 및 네트워크 장치 MSI-Mode 활성화 중...' : 'Enabling MSI Mode for GPU & Net Devices...', false, true);
    if (res.success) {
      addLog("MSI-Mode enabled for critical PCIe devices.", "success");
      scanMsiDevices();
    }
  };

  useEffect(() => {
    fetchTimerOptStatus();
    fetchMmcssStatus();
    scanMsiDevices();
  }, []);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Card Section Search & Filter Controls */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={cardSearchQuery}
            onChange={(e) => setCardSearchQuery(e.target.value)}
            placeholder={lang === 'KO' ? '게이밍 튜닝 기능 검색 (타이머 해상도, MMCSS, MSI-Mode, 인풋 지연)...' : 'Search gaming tuning cards (Timer Resolution, MMCSS, MSI-Mode, Input Lag)...'}
            className={`w-full pl-10 pr-10 py-2.5 rounded-2xl text-xs font-medium transition-all outline-none border ${
              isLight
                ? 'bg-white border-slate-200 text-slate-800 placeholder-slate-400 focus:border-indigo-500 shadow-sm'
                : 'bg-slate-900/80 border-white/10 text-slate-200 placeholder-slate-500 focus:border-indigo-500/50 shadow-inner'
            }`}
          />
          {cardSearchQuery && (
            <button
              onClick={() => setCardSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white rounded-lg transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Category Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {[
            { id: 'ALL', label: lang === 'KO' ? '전체' : 'All', count: cardCategoryCounts.all },
            { id: 'TIMER', label: lang === 'KO' ? '초정밀 타이머' : 'Timer 0.5ms', count: cardCategoryCounts.timer },
            { id: 'MMCSS', label: lang === 'KO' ? 'MMCSS 프로파일' : 'MMCSS Profiler', count: cardCategoryCounts.mmcss },
            { id: 'MSI', label: lang === 'KO' ? 'MSI-Mode' : 'MSI Interrupts', count: cardCategoryCounts.msi },
          ].map(chip => (
            <button
              key={chip.id}
              onClick={() => setSelectedCardFilter(chip.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                selectedCardFilter === chip.id
                  ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/20 font-black'
                  : isLight
                    ? 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'
                    : 'bg-slate-800/80 text-slate-400 hover:bg-slate-700/80 hover:text-white border border-white/5'
              }`}
            >
              <span>{chip.label}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                selectedCardFilter === chip.id
                  ? 'bg-white/20 text-white font-mono'
                  : 'bg-white/10 text-slate-400 font-mono'
              }`}>
                {chip.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* No matching cards banner */}
      {cardSearchQuery.trim() && cardCategoryCounts.all === 0 && (
        <div className="p-8 text-center bg-slate-900/30 rounded-3xl border border-white/5 space-y-2">
          <p className="text-sm font-bold text-slate-300">
            {lang === 'KO' ? `"${cardSearchQuery}" 검색 결과가 없습니다.` : `No cards found matching "${cardSearchQuery}".`}
          </p>
          <p className="text-xs text-slate-500">
            {lang === 'KO' ? '검색어를 변경하거나 필터를 초기화해 보세요.' : 'Try adjusting your search query or clearing the filter.'}
          </p>
          <button
            onClick={() => { setCardSearchQuery(''); setSelectedCardFilter('ALL'); }}
            className="mt-2 px-4 py-2 bg-indigo-500/20 text-indigo-300 text-xs font-bold rounded-xl hover:bg-indigo-500/30 transition-all"
          >
            {lang === 'KO' ? '검색 필터 초기화' : 'Reset Search'}
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="p-6 bg-gradient-to-r from-indigo-900/40 via-purple-900/30 to-slate-900/50 dark:from-indigo-950/40 dark:to-slate-900 rounded-3xl border border-indigo-500/20 shadow-xl relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-4">
            <div className="p-3.5 bg-indigo-500/20 rounded-2xl border border-indigo-500/30 text-indigo-400 shadow-inner">
              <Gamepad2 className="w-8 h-8" />
            </div>
            <div>
              <h2 className={`text-xl font-black tracking-wide flex items-center gap-2 ${isLight ? 'text-slate-800' : 'text-white'}`}>
                {lang === 'KO' ? '고성능 게이밍 저지연 커널 스케줄러 튜닝' : 'High-Performance Gaming Latency & Kernel Tuning'}
                <span className="px-2.5 py-0.5 text-xs bg-emerald-500/20 text-emerald-400 rounded-full border border-emerald-500/30 font-mono">
                  Phase 2 Engine
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {lang === 'KO'
                  ? 'MMCSS(멀티미디어 클래스 스케줄러) CPU 우선할당 및 PCIe 인터럽트(MSI-Mode) 분배기를 통해 입력 지연(Input Lag)과 프레임 드랍을 극적으로 줄입니다.'
                  : 'Optimize Multimedia Class Scheduler (MMCSS) CPU responsiveness and PCIe Interrupt (MSI-Mode) distribution for ultra-low latency gaming.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => { fetchTimerOptStatus(); fetchMmcssStatus(); scanMsiDevices(); }}
            disabled={isLoading || isScanningMsi || isExecuting}
            className="flex items-center gap-2 px-4 py-2.5 bg-white/5 hover:bg-white/10 active:bg-white/15 border border-white/10 rounded-xl text-xs font-bold text-slate-300 transition-all shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${(isLoading || isScanningMsi) ? 'animate-spin text-indigo-400' : ''}`} />
            {lang === 'KO' ? '상태 새로고침' : 'Refresh Diagnostics'}
          </button>
        </div>
      </div>

      {/* Module 1: AhBiTimerOpt.dll Dedicated Ultra-Precision Timer Card */}
      {(selectedCardFilter === 'ALL' || selectedCardFilter === 'TIMER') && matchCard(
        'AhBiTimerOpt.dll 초정밀 0.500ms 타이머 엔진 NtSetTimerResolution',
        '커널 타이머 해상도 0.5ms 강제 고정 마우스 인풋 지연 단축 Ultra-Precision Timer'
      ) && (
      <div className="p-5 bg-gradient-to-r from-amber-500/10 via-slate-900/60 to-orange-500/10 rounded-3xl border border-amber-500/30 shadow-lg relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="p-3 bg-amber-500/20 rounded-2xl border border-amber-500/40 text-amber-400">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className={`text-sm font-black ${isLight ? 'text-slate-800' : 'text-white'}`}>
                  {lang === 'KO' ? '순수 창작 모듈 1: AhBiTimerOpt.dll 초정밀 0.500ms 타이머 엔진' : 'Pure Creative Module 1: AhBiTimerOpt.dll 0.500ms Timer'}
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  NtSetTimerResolution(5000)
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {lang === 'KO'
                  ? '마우스 폴링 레이트 및 키보드 인풋 지연을 극한으로 단축하기 위해 윈도우 커널 타이머 주기를 0.5ms로 강제 고정합니다.'
                  : 'Forces kernel timer resolution to 0.500ms for minimum keyboard/mouse input lag in competitive gaming.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="px-3.5 py-1.5 rounded-xl bg-black/40 border border-white/10 text-center">
              <span className="text-[10px] text-slate-400 block font-bold">현재 주기</span>
              <span className="text-sm font-mono font-black text-amber-400">{timerResolutionMs.toFixed(3)} ms</span>
            </div>
            <button
              onClick={() => handleSetTimerResolution(5000)}
              disabled={isLoading || isExecuting}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-all shadow-md shadow-amber-500/20"
            >
              <Zap className="w-3.5 h-3.5" />
              {lang === 'KO' ? '0.5ms 잠금 활성화' : 'Lock 0.5ms'}
            </button>
            <button
              onClick={handleRestoreTimerDefault}
              disabled={isLoading || isExecuting}
              className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold transition-all border border-white/10"
            >
              {lang === 'KO' ? '기본값 복원' : 'Restore'}
            </button>
          </div>
        </div>
      </div>
      )}

      {((selectedCardFilter === 'ALL' || selectedCardFilter === 'MMCSS') && matchCard('MMCSS 커스텀 프로파일러 SystemResponsiveness', '게임 CPU 100% 점유 NetworkThrottlingIndex GPU 우선순위 Priority Profiler') ||
        (selectedCardFilter === 'ALL' || selectedCardFilter === 'MSI') && matchCard('GPU 네트워크 인터럽트 분배기 MSI-Mode PCIe Interrupt Allocator', 'Message Signaled Interrupts IRQ 충돌 방지 고우선순위 High Priority')) && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* MMCSS Profiler Panel */}
        {(selectedCardFilter === 'ALL' || selectedCardFilter === 'MMCSS') && matchCard(
          'MMCSS 커스텀 프로파일러 SystemResponsiveness',
          '게임 CPU 100% 점유 NetworkThrottlingIndex GPU 우선순위 Priority Profiler'
        ) && (
        <div className={`p-6 bg-slate-900/50 dark:bg-black/30 rounded-3xl border border-white/5 space-y-5 flex flex-col justify-between shadow-lg ${(selectedCardFilter === 'MMCSS' || cardCategoryCounts.msi === 0) ? 'lg:col-span-2' : ''}`}>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-purple-500/20 text-purple-400 rounded-xl">
                  <Cpu className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`text-sm font-bold ${isLight ? 'text-slate-800' : 'text-white'}`}>
                    {lang === 'KO' ? 'MMCSS 커스텀 프로파일러' : 'MMCSS Priority Profiler'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {lang === 'KO' ? 'SystemResponsiveness (0% 설정 시 게임 CPU 100% 점유)' : 'Sets SystemResponsiveness to 0% for 100% Game CPU priority'}
                  </p>
                </div>
              </div>
              {mmcssStatus?.isOptimized ? (
                <span className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500/20 text-emerald-400 rounded-full text-xs font-bold border border-emerald-500/30">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {lang === 'KO' ? '저지연 활성' : 'OPTIMIZED'}
                </span>
              ) : (
                <span className="flex items-center gap-1.5 px-3 py-1 bg-amber-500/20 text-amber-400 rounded-full text-xs font-bold border border-amber-500/30">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {lang === 'KO' ? '기본값 설정됨' : 'DEFAULT'}
                </span>
              )}
            </div>

            <div className="p-4 bg-black/40 rounded-2xl border border-white/5 space-y-3 font-mono text-xs">
              <div className="flex justify-between items-center text-slate-300">
                <span className="text-slate-400">SystemResponsiveness:</span>
                <span className="font-bold text-indigo-400">{mmcssStatus?.responsiveness ?? '---'} %</span>
              </div>
              <div className="flex justify-between items-center text-slate-300">
                <span className="text-slate-400">NetworkThrottlingIndex:</span>
                <span className="font-bold text-purple-400">{mmcssStatus?.networkThrottling === '4294967295' || mmcssStatus?.networkThrottling === '-1' ? '0xFFFFFFFF (Disabled)' : (mmcssStatus?.networkThrottling ?? '---')}</span>
              </div>
              <div className="flex justify-between items-center text-slate-300">
                <span className="text-slate-400">Games GPU Priority:</span>
                <span className="font-bold text-emerald-400">{mmcssStatus?.gamePriority ?? '---'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={() => applyMmcssProfile(true)}
              disabled={isExecuting || mmcssStatus?.isOptimized}
              className={`flex-1 py-3 px-4 rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 ${
                mmcssStatus?.isOptimized
                  ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 cursor-default'
                  : 'bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white shadow-indigo-500/20'
              }`}
            >
              <Zap className="w-4 h-4" />
              {lang === 'KO' ? '게이밍 초저지연 프로파일 적용' : 'Apply Ultra-Low Latency'}
            </button>
            <button
              onClick={() => applyMmcssProfile(false)}
              disabled={isExecuting}
              className="py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold border border-white/5 transition-all"
            >
              {lang === 'KO' ? '기본값 복원' : 'Reset'}
            </button>
          </div>
        </div>
        )}

        {/* MSI-Mode Interrupt Panel */}
        {(selectedCardFilter === 'ALL' || selectedCardFilter === 'MSI') && matchCard(
          'GPU 네트워크 인터럽트 분배기 MSI-Mode PCIe Interrupt Allocator',
          'Message Signaled Interrupts IRQ 충돌 방지 고우선순위 High Priority'
        ) && (
        <div className={`p-6 bg-slate-900/50 dark:bg-black/30 rounded-3xl border border-white/5 space-y-5 flex flex-col justify-between shadow-lg ${(selectedCardFilter === 'MSI' || cardCategoryCounts.mmcss === 0) ? 'lg:col-span-2' : ''}`}>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-500/20 text-emerald-400 rounded-xl">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`text-sm font-bold ${isLight ? 'text-slate-800' : 'text-white'}`}>
                    {lang === 'KO' ? 'GPU & 네트워크 인터럽트 분배기 (MSI-Mode)' : 'PCIe MSI-Mode Interrupt Allocator'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {lang === 'KO' ? 'Message Signaled Interrupts로 IRQ 공유 충돌 방지' : 'Eliminates IRQ line sharing latency for GPU & Network NICs'}
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 bg-indigo-500/20 text-indigo-400 rounded-full text-[11px] font-bold font-mono">
                {msiDevices.length} {lang === 'KO' ? '장치 감지됨' : 'Devices'}
              </span>
            </div>

            <div className="max-h-36 overflow-y-auto custom-scrollbar p-3 bg-black/40 rounded-2xl border border-white/5 space-y-2">
              {isScanningMsi ? (
                <div className="text-center py-6 text-xs text-slate-400 flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-indigo-400" />
                  {lang === 'KO' ? 'PCIe 인터럽트 모드 스캔 중...' : 'Scanning PCIe devices...'}
                </div>
              ) : msiDevices.length > 0 ? (
                msiDevices.map((dev, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-white/[0.02] rounded-xl border border-white/5 text-xs">
                    <div className="truncate pr-2 font-medium text-slate-300">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 mr-2 font-mono uppercase">
                        {dev.class}
                      </span>
                      {dev.name}
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono whitespace-nowrap ${
                      dev.msiSupported ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                    }`}>
                      {dev.msiSupported ? 'MSI ON' : 'LINE IRQ'}
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-center py-6 text-xs text-slate-500">
                  {lang === 'KO' ? '감지된 PCIe Display/Net 장치가 없습니다.' : 'No matching PCIe Display/Net devices found.'}
                </div>
              )}
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={enableAllMsiMode}
              disabled={isExecuting || isScanningMsi}
              className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:from-emerald-700 active:to-teal-700 text-white font-bold rounded-xl text-xs transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              {lang === 'KO' ? '모든 핵심 장치에 MSI-Mode 및 고우선순위(High) 할당' : 'Enable MSI-Mode & High Priority for All Devices'}
            </button>
          </div>
        </div>
        )}
      </div>
      )}
    </div>
  );
};

export default GamingTuningTab;
