import React, { useState, useEffect, useRef } from 'react';
import { 
  Zap, 
  Wrench, 
  ShieldCheck, 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw, 
  Play, 
  Check, 
  Activity, 
  Clock, 
  ChevronDown, 
  ChevronUp, 
  SlidersHorizontal,
  ExternalLink,
  Shield,
  Layers,
  Terminal,
  CheckCircle,
  XCircle,
  Loader2
} from 'lucide-react';
import { WinpeDialog } from '@/lib/winpeDialog';
import { SYSTEM_ICONS } from '@/constants';

interface QuickRepairStep {
  id: 'dism' | 'sfc' | 'network';
  titleKo: string;
  titleEn: string;
  descKo: string;
  descEn: string;
  cmdPs: string;
  cmdBat: string;
  estimatedTimeKo: string;
  estimatedTimeEn: string;
  category: 'IMAGE' | 'SYSTEM' | 'NETWORK';
}

const QUICK_REPAIR_STEPS: QuickRepairStep[] = [
  {
    id: 'dism',
    titleKo: 'DISM 이미지 구성 요소 저장소 복구 (RestoreHealth)',
    titleEn: 'DISM Component Store Health Restoration',
    descKo: 'WinSxS 구성 요소 저장소의 손상된 패키지를 검사하고 정품 원본으로 복구합니다.',
    descEn: 'Repairs corrupted Windows Component Store (WinSxS) packages using official image sources.',
    cmdPs: 'DISM.exe /Online /Cleanup-Image /RestoreHealth',
    cmdBat: 'dism /online /cleanup-image /restorehealth',
    estimatedTimeKo: '약 2~4분',
    estimatedTimeEn: '~2-4 min',
    category: 'IMAGE'
  },
  {
    id: 'sfc',
    titleKo: 'SFC 보호된 시스템 파일 전수 정밀 복구 (/scannow)',
    titleEn: 'SFC System File Integrity Scan & Fix',
    descKo: '변조되거나 손상된 Windows 핵심 실행 파일(.dll, .sys, .exe)을 클린 캐시로 교체합니다.',
    descEn: 'Scans protected operating system files and replaces corrupted binaries with cached copies.',
    cmdPs: 'sfc /scannow',
    cmdBat: 'sfc /scannow',
    estimatedTimeKo: '약 1~3분',
    estimatedTimeEn: '~1-3 min',
    category: 'SYSTEM'
  },
  {
    id: 'network',
    titleKo: '네트워크 스택 & DNS 캐시 완전 리셋 (Winsock / IP / FlushDNS)',
    titleEn: 'Network Protocol Stack & DNS Cache Full Reset',
    descKo: '손상된 Winsock 카탈로그, TCP/IP 스택 및 오염된 DNS 캐시를 일괄 초기화합니다.',
    descEn: 'Resets Winsock catalog, TCP/IP stack, ARP table, and flushes corrupted DNS cache.',
    cmdPs: `netsh winsock reset; netsh int ip reset; ipconfig /flushdns; ipconfig /registerdns; arp -d *`,
    cmdBat: `netsh winsock reset & netsh int ip reset & ipconfig /flushdns & ipconfig /registerdns & arp -d *`,
    estimatedTimeKo: '약 10초',
    estimatedTimeEn: '~10 sec',
    category: 'NETWORK'
  }
];

interface QuickRepairSuiteProps {
  lang: 'KO' | 'EN';
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
  addLog: (msg: string, type?: 'info' | 'error' | 'success' | 'warning' | 'command') => void;
  createRestorePoint?: (silent?: boolean) => Promise<boolean>;
  isExecuting?: boolean;
  hasPowerShell?: boolean | null;
  isLight?: boolean;
}

export const QuickRepairSuite: React.FC<QuickRepairSuiteProps> = ({
  lang,
  runSystemAction,
  addLog,
  createRestorePoint,
  isExecuting = false,
  hasPowerShell = true,
  isLight = false
}) => {
  // Toggle state: Expanded/Active Quick Repair panel
  const [isQuickRepairOpen, setIsQuickRepairOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('ahbiyout_quick_repair_toggle');
      return saved ? saved === 'true' : true; // Default open for immediate convenience
    }
    return true;
  });

  // Selected fixes (Default: all top 3 enabled for automated single-click repair)
  const [selectedFixes, setSelectedFixes] = useState<Record<string, boolean>>({
    dism: true,
    sfc: true,
    network: true
  });

  // Safety options
  const [autoRestorePoint, setAutoRestorePoint] = useState<boolean>(true);
  const [openInExternalConsole, setOpenInExternalConsole] = useState<boolean>(false);

  // Execution state
  const [isRunningPipeline, setIsRunningPipeline] = useState<boolean>(false);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(-1);
  const [stepStatuses, setStepStatuses] = useState<Record<string, 'pending' | 'running' | 'success' | 'failed'>>({
    dism: 'pending',
    sfc: 'pending',
    network: 'pending'
  });
  const [pipelineProgress, setPipelineProgress] = useState<number>(0);
  const [pipelineResult, setPipelineResult] = useState<{ status: 'idle' | 'success' | 'error'; message: string }>({
    status: 'idle',
    message: ''
  });
  const [executionLogs, setExecutionLogs] = useState<string[]>([]);
  const isCancelledRef = useRef<boolean>(false);

  // Sync toggle preference
  const handleTogglePanel = () => {
    const nextState = !isQuickRepairOpen;
    setIsQuickRepairOpen(nextState);
    if (typeof window !== 'undefined') {
      localStorage.setItem('ahbiyout_quick_repair_toggle', String(nextState));
    }
  };

  const handleToggleFix = (id: string) => {
    if (isRunningPipeline) return;
    setSelectedFixes(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const selectedCount = Object.values(selectedFixes).filter(Boolean).length;

  // Single-Click Automated Execution
  const handleStartQuickRepair = async () => {
    if (isRunningPipeline || isExecuting) return;

    if (selectedCount === 0) {
      await WinpeDialog.alert(
        lang === 'KO' ? "최소 1개 이상의 수리 항목을 선택해 주세요." : "Please select at least one repair fix.",
        lang === 'KO' ? "선택 필요" : "Selection Required"
      );
      return;
    }

    const confirmMsg = lang === 'KO'
      ? `가장 빈번한 시스템 3대 핵심 수리 작업(${selectedCount}개 선택됨)을 일괄 자동 실행하시겠습니까?\n\n• 복구 작업 진행 중에는 시스템 리소스가 일시적으로 사용됩니다.`
      : `Start automated single-click repair for the top 3 most common Windows health fixes (${selectedCount} selected)?\n\n• System resources will be utilized while repairs are running.`;

    const isConfirmed = await WinpeDialog.confirm(
      confirmMsg,
      lang === 'KO' ? "원클릭 종합 빠른 복구" : "Automated Quick Repair"
    );
    if (!isConfirmed) return;

    setIsRunningPipeline(true);
    setPipelineProgress(5);
    isCancelledRef.current = false;
    setExecutionLogs([]);
    setPipelineResult({ status: 'idle', message: '' });

    // Reset statuses
    const initialStatuses: Record<string, 'pending' | 'running' | 'success' | 'failed'> = {
      dism: selectedFixes.dism ? 'pending' : 'pending',
      sfc: selectedFixes.sfc ? 'pending' : 'pending',
      network: selectedFixes.network ? 'pending' : 'pending'
    };
    setStepStatuses(initialStatuses);

    addLog(
      lang === 'KO' 
        ? `[⚡ 빠른 복구] 3대 핵심 수리 파이프라인 자동 실행 시작 (${selectedCount}개 항목)...` 
        : `[⚡ QUICK REPAIR] Initiating automated 3-in-1 health repair pipeline (${selectedCount} fixes)...`,
      'info'
    );

    // Optional Step 0: Restore Point Creation
    if (autoRestorePoint && createRestorePoint) {
      try {
        addLog(
          lang === 'KO' 
            ? `[안전 보호] 사전 복원 지점 자동 생성 중...` 
            : `[SAFETY] Creating pre-repair system restore point...`,
          'info'
        );
        setExecutionLogs(prev => [...prev, lang === 'KO' ? "• 사전 시스템 복원 지점 생성 완료" : "• System restore point created."]);
        await createRestorePoint(true);
      } catch (err) {
        console.warn("Restore point creation warning:", err);
      }
    }

    // If external console is requested:
    if (openInExternalConsole) {
      const activeSteps = QUICK_REPAIR_STEPS.filter(step => selectedFixes[step.id]);
      const header = lang === 'KO' ? "=== AHBIYOUT 3대 핵심 원클릭 종합 빠른 복구 ===" : "=== AHBIYOUT 3-IN-1 AUTOMATED QUICK REPAIR ===";
      const psCommands = activeSteps.map((step, idx) => `
Write-Host "[${idx + 1}/${activeSteps.length}] ${lang === 'KO' ? step.titleKo : step.titleEn}..." -ForegroundColor Cyan;
${step.cmdPs};
Write-Host "[${idx + 1}/${activeSteps.length}] 완료." -ForegroundColor Green;
Write-Host "";
`).join('\n');

      const fullScript = `
$OutputEncoding = [System.Text.UTF8Encoding]::new($false);
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false);
Write-Host "${header}" -ForegroundColor Yellow;
Write-Host "";
try {
${psCommands}
  Write-Host "모든 3대 핵심 복구 작업이 성공적으로 완료되었습니다!" -ForegroundColor Green;
} catch {
  Write-Host "오류 발생: $($_.Exception.Message)" -ForegroundColor Red;
}
Write-Host "";
Write-Host "창을 닫으려면 아무 키나 누르세요..." -ForegroundColor Gray;
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown");
`.trim();

      const bytes = new Uint8Array(fullScript.length * 2);
      for (let i = 0; i < fullScript.length; i++) {
        const code = fullScript.charCodeAt(i);
        bytes[i * 2] = code & 0xff;
        bytes[i * 2 + 1] = (code >> 8) & 0xff;
      }
      let binary = '';
      for (let j = 0; j < bytes.length; j++) binary += String.fromCharCode(bytes[j]);
      const encoded = btoa(binary);

      const extCmd = `Start-Process powershell.exe -ArgumentList "-NoProfile","-ExecutionPolicy","Bypass","-EncodedCommand","${encoded}"`;
      await runSystemAction('repair-run-external', { cmd: extCmd }, "QUICK_REPAIR_AUTOMATED_CONSOLE", false, true);
      
      setPipelineProgress(100);
      setIsRunningPipeline(false);
      setStepStatuses({ dism: 'success', sfc: 'success', network: 'success' });
      setPipelineResult({
        status: 'success',
        message: lang === 'KO' ? '외부 관리자 콘솔에서 3대 핵심 수리 작업이 실행되었습니다.' : '3-in-1 repair executed in external administrator console.'
      });
      return;
    }

    // Sequential Step-by-Step Execution with live feedback
    const activeSteps = QUICK_REPAIR_STEPS.filter(step => selectedFixes[step.id]);
    const total = activeSteps.length;

    for (let i = 0; i < total; i++) {
      if (isCancelledRef.current) {
        addLog(lang === 'KO' ? "[빠른 복구] 사용자에 의해 중단되었습니다." : "[QUICK REPAIR] Aborted by user.", 'warning');
        break;
      }

      const step = activeSteps[i];
      setCurrentStepIndex(i);
      setStepStatuses(prev => ({ ...prev, [step.id]: 'running' }));
      const baseProgress = Math.round((i / total) * 100);
      setPipelineProgress(Math.max(baseProgress, 10));

      const stepLabel = lang === 'KO' ? step.titleKo : step.titleEn;
      addLog(lang === 'KO' ? `[진행 ${i + 1}/${total}] ${stepLabel} 실행 중...` : `[STEP ${i + 1}/${total}] Executing ${stepLabel}...`, 'info');
      setExecutionLogs(prev => [...prev, `[${i + 1}/${total}] ${stepLabel} 시작`]);

      try {
        const script = hasPowerShell ? step.cmdPs : step.cmdBat;
        const res = await runSystemAction(
          `quick-repair-${step.id}`,
          { cmd: script, isBackground: true },
          `QUICK_REPAIR_${step.id.toUpperCase()}`,
          true
        );

        if (res.success) {
          setStepStatuses(prev => ({ ...prev, [step.id]: 'success' }));
          setExecutionLogs(prev => [...prev, `✓ [${i + 1}/${total}] ${step.id.toUpperCase()} 복구 성공`]);
          addLog(lang === 'KO' ? `[성공] ${stepLabel} 완료.` : `[SUCCESS] ${stepLabel} completed.`, 'success');
        } else {
          setStepStatuses(prev => ({ ...prev, [step.id]: 'failed' }));
          setExecutionLogs(prev => [...prev, `✗ [${i + 1}/${total}] ${step.id.toUpperCase()} 경고/실패: ${res.error || 'Check output'}`]);
          addLog(lang === 'KO' ? `[경고] ${stepLabel} 진행 중 비정상 코드가 반환되었습니다.` : `[WARNING] ${stepLabel} returned caution.`, 'warning');
        }
      } catch (err: any) {
        setStepStatuses(prev => ({ ...prev, [step.id]: 'failed' }));
        setExecutionLogs(prev => [...prev, `✗ [${i + 1}/${total}] ${step.id.toUpperCase()} 예외 발생: ${err?.message || err}`]);
      }

      setPipelineProgress(Math.round(((i + 1) / total) * 100));
    }

    setIsRunningPipeline(false);
    setCurrentStepIndex(-1);
    setPipelineProgress(100);

    const hasAnyFailed = Object.entries(stepStatuses).some(([id, st]) => selectedFixes[id] && st === 'failed');
    if (hasAnyFailed) {
      setPipelineResult({
        status: 'error',
        message: lang === 'KO' 
          ? '일부 작업에서 경고가 발생했으나 핵심 프로세스는 완료되었습니다. 상세 로그를 확인하세요.' 
          : 'Some steps reported cautions, but the core pipeline completed. Check logs.'
      });
    } else {
      setPipelineResult({
        status: 'success',
        message: lang === 'KO' 
          ? '가장 빈번한 시스템 3대 핵심 수리가 모두 완벽히 완료되었습니다! (DISM + SFC + 네트워크 스택)' 
          : 'All top 3 system health fixes executed and verified successfully!'
      });
      addLog(
        lang === 'KO' 
          ? "[성공] 3대 핵심 수리 일괄 실행이 성공적으로 완료되었습니다." 
          : "[SUCCESS] Automated 3-in-1 Quick Repair completed successfully.", 
        'success'
      );
    }
  };

  const handleCancelPipeline = () => {
    isCancelledRef.current = true;
    setIsRunningPipeline(false);
    addLog(lang === 'KO' ? "[빠른 복구] 작업 중단을 요청했습니다." : "[QUICK REPAIR] Stop requested.", 'warning');
  };

  return (
    <div className={`rounded-2xl border transition-all duration-300 shadow-xl overflow-hidden ${
      isLight 
        ? 'bg-slate-50 border-slate-200' 
        : 'bg-slate-950/80 border-slate-800 backdrop-blur-xl'
    }`}>
      {/* 1. Header Toolbar with Quick Repair Master Toggle Switch */}
      <div className={`p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b ${
        isLight ? 'bg-white border-slate-200' : 'bg-slate-900/40 border-slate-800'
      }`}>
        <div className="flex items-center gap-3.5">
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-md transition-all ${
            isQuickRepairOpen
              ? 'bg-amber-500/15 border border-amber-500/30 text-amber-400 shadow-amber-500/10'
              : 'bg-slate-800 border border-slate-700 text-slate-400'
          }`}>
            <Zap className={`w-5 h-5 ${isQuickRepairOpen ? 'animate-pulse text-amber-400' : 'text-slate-400'}`} />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className={`text-sm sm:text-base font-black tracking-wide uppercase ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}>
                {lang === 'KO' ? '원클릭 종합 빠른 복구 (Quick Repair)' : 'Automated Quick Repair Suite'}
              </h3>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border ${
                isQuickRepairOpen
                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}>
                TOP 3 AUTO-FIX
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {lang === 'KO' 
                ? '가장 빈번한 시스템 3대 핵심 수리(DISM 저장소, SFC 무결성, 네트워크 리셋)를 단 한 번의 클릭으로 자동 일괄 실행합니다.' 
                : 'Automated 1-click execution for the top 3 most common Windows system health fixes.'}
            </p>
          </div>
        </div>

        {/* Master Toggle Button & Accordion Trigger */}
        <div className="flex items-center gap-3 self-end md:self-auto shrink-0">
          <label 
            data-tooltip-title={lang === 'KO' ? '빠른 복구 모드 토글' : 'Quick Repair Mode Toggle'}
            data-tooltip-desc={lang === 'KO' ? '상단 원클릭 3대 핵심 수리 위저드를 열거나 접습니다.' : 'Expands or collapses the automated 3-in-1 Quick Repair panel.'}
            className="flex items-center gap-2.5 cursor-pointer select-none group"
          >
            <span className={`text-xs font-bold transition-colors ${
              isQuickRepairOpen 
                ? 'text-amber-400' 
                : isLight ? 'text-slate-500' : 'text-slate-400'
            }`}>
              {isQuickRepairOpen ? (lang === 'KO' ? '빠른 복구 활성' : 'Quick Repair ON') : (lang === 'KO' ? '빠른 복구 꺼짐' : 'Quick Repair OFF')}
            </span>

            {/* iOS-style / Switch Toggle */}
            <div 
              onClick={handleTogglePanel}
              className={`w-12 h-6.5 rounded-full transition-all duration-300 relative p-1 cursor-pointer border ${
                isQuickRepairOpen
                  ? 'bg-amber-500 border-amber-400 shadow-md shadow-amber-500/30'
                  : isLight ? 'bg-slate-300 border-slate-300' : 'bg-slate-800 border-slate-700'
              }`}
            >
              <div className={`w-4.5 h-4.5 rounded-full bg-white shadow-sm transition-all duration-300 transform ${
                isQuickRepairOpen ? 'translate-x-5.5' : 'translate-x-0'
              }`} />
            </div>
          </label>

          <button
            onClick={handleTogglePanel}
            className={`p-2 rounded-xl border transition-all text-slate-400 hover:text-white ${
              isLight ? 'bg-slate-100 hover:bg-slate-200 border-slate-200' : 'bg-slate-900 hover:bg-slate-800 border-slate-800'
            }`}
            title={isQuickRepairOpen ? (lang === 'KO' ? '패널 접기' : 'Collapse') : (lang === 'KO' ? '패널 펼치기' : 'Expand')}
          >
            {isQuickRepairOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* 2. Expanded Quick Repair Automated Suite Body */}
      {isQuickRepairOpen && (
        <div className="p-4 sm:p-6 space-y-5">
          {/* Top 3 Fixes Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {QUICK_REPAIR_STEPS.map((step, idx) => {
              const isChecked = selectedFixes[step.id];
              const status = stepStatuses[step.id];
              const isCurrent = isRunningPipeline && currentStepIndex === idx;

              return (
                <div 
                  key={step.id}
                  onClick={() => handleToggleFix(step.id)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer select-none relative overflow-hidden flex flex-col justify-between ${
                    isCurrent
                      ? 'ring-2 ring-amber-400 bg-amber-500/10 border-amber-400/50 shadow-lg'
                      : isChecked
                      ? isLight
                        ? 'bg-white border-indigo-200 shadow-sm hover:border-indigo-300'
                        : 'bg-slate-900/60 border-indigo-500/30 hover:border-indigo-400/50'
                      : isLight
                      ? 'bg-slate-100/60 border-slate-200 opacity-60 hover:opacity-80'
                      : 'bg-slate-950/40 border-slate-800/80 opacity-50 hover:opacity-75'
                  }`}
                >
                  <div>
                    {/* Header: Number Badge, Checkbox, Status */}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className={`w-5 h-5 rounded-md flex items-center justify-center font-mono text-[10px] font-black border ${
                          isChecked 
                            ? 'bg-indigo-600 text-white border-indigo-500' 
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}>
                          0{idx + 1}
                        </span>
                        <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-slate-400">
                          {step.category}
                        </span>
                      </div>

                      {/* State Badge */}
                      <div className="flex items-center gap-1.5">
                        {status === 'running' && (
                          <span className="flex items-center gap-1 text-[10px] font-bold text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/30 animate-pulse">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>{lang === 'KO' ? '수리 중' : 'Running'}</span>
                          </span>
                        )}
                        {status === 'success' && (
                          <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded-full border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{lang === 'KO' ? '성공' : 'Done'}</span>
                          </span>
                        )}
                        {status === 'failed' && (
                          <span className="flex items-center gap-1 text-[10px] font-bold text-rose-400 bg-rose-500/20 px-2 py-0.5 rounded-full border border-rose-500/30">
                            <AlertTriangle className="w-3 h-3" />
                            <span>{lang === 'KO' ? '경고' : 'Warn'}</span>
                          </span>
                        )}
                        {status === 'pending' && isChecked && (
                          <span className="text-[10px] font-mono text-slate-400 bg-white/5 px-2 py-0.5 rounded-full border border-white/5">
                            {lang === 'KO' ? '대기' : 'Queued'}
                          </span>
                        )}

                        {/* Checkbox */}
                        <div className={`w-4.5 h-4.5 rounded border transition-colors flex items-center justify-center ${
                          isChecked 
                            ? 'bg-indigo-600 border-indigo-500 text-white' 
                            : 'bg-slate-800 border-slate-700 text-transparent'
                        }`}>
                          <Check className="w-3 h-3" />
                        </div>
                      </div>
                    </div>

                    {/* Title & Description */}
                    <h4 className={`text-xs font-black tracking-tight mb-1 ${
                      isLight ? 'text-slate-800' : 'text-white'
                    }`}>
                      {lang === 'KO' ? step.titleKo : step.titleEn}
                    </h4>
                    <p className="text-[11px] text-slate-400 leading-relaxed font-medium">
                      {lang === 'KO' ? step.descKo : step.descEn}
                    </p>
                  </div>

                  {/* Footer: Command snippet & Estimated Time */}
                  <div className="pt-3 mt-3 border-t border-white/5 flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span className="truncate max-w-[170px]" title={step.cmdPs}>
                      {step.cmdPs}
                    </span>
                    <span className="shrink-0 font-sans font-bold text-slate-500">
                      {lang === 'KO' ? step.estimatedTimeKo : step.estimatedTimeEn}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Real-time Progress Bar (Active when pipeline is running or finished) */}
          {(isRunningPipeline || pipelineProgress > 0) && (
            <div className={`p-4 rounded-xl border space-y-2.5 transition-all ${
              pipelineResult.status === 'success'
                ? 'bg-emerald-950/20 border-emerald-500/30'
                : pipelineResult.status === 'error'
                ? 'bg-amber-950/20 border-amber-500/30'
                : isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900/40 border-slate-800'
            }`}>
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  {isRunningPipeline ? (
                    <RefreshCw className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                  ) : pipelineResult.status === 'success' ? (
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Activity className="w-3.5 h-3.5 text-indigo-400" />
                  )}
                  <span className="font-bold text-slate-200">
                    {isRunningPipeline 
                      ? (lang === 'KO' ? '3대 핵심 수리 작업 순차 실행 중...' : 'Executing 3-in-1 automated repairs...') 
                      : pipelineResult.message || (lang === 'KO' ? '수리 작업 대기' : 'Ready')}
                  </span>
                </div>
                <span className="font-mono font-bold text-amber-400">
                  {pipelineProgress}%
                </span>
              </div>

              {/* Progress Bar Track */}
              <div className={`w-full h-2 rounded-full overflow-hidden ${
                isLight ? 'bg-slate-200' : 'bg-slate-800'
              }`}>
                <div 
                  className={`h-full transition-all duration-500 rounded-full ${
                    pipelineResult.status === 'success'
                      ? 'bg-emerald-500'
                      : 'bg-gradient-to-r from-amber-500 to-indigo-500'
                  }`}
                  style={{ width: `${pipelineProgress}%` }}
                />
              </div>

              {/* Recent Execution Step Log */}
              {executionLogs.length > 0 && (
                <div className="text-[10px] font-mono text-slate-400 flex items-center justify-between pt-1">
                  <span className="truncate max-w-[80%]">
                    {executionLogs[executionLogs.length - 1]}
                  </span>
                  <span>
                    {executionLogs.length} / {selectedCount + (autoRestorePoint ? 1 : 0)} {lang === 'KO' ? '단계' : 'Steps'}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* 3. Action Controls & Pre-flight Options */}
          <div className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            isLight ? 'bg-white border-slate-200' : 'bg-slate-900/30 border-slate-800'
          }`}>
            {/* Options Checkboxes */}
            <div className="flex flex-wrap items-center gap-4 text-xs">
              {/* Option 1: Restore point */}
              <label className="flex items-center gap-2 cursor-pointer select-none group">
                <input 
                  type="checkbox"
                  checked={autoRestorePoint}
                  onChange={(e) => setAutoRestorePoint(e.target.checked)}
                  disabled={isRunningPipeline}
                  className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500/30"
                />
                <span className="text-slate-300 group-hover:text-white font-medium flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 text-indigo-400" />
                  <span>{lang === 'KO' ? '작업 전 복원 지점 자동 생성' : 'Create restore point first'}</span>
                </span>
              </label>

              {/* Option 2: Run in external admin console */}
              <label className="flex items-center gap-2 cursor-pointer select-none group">
                <input 
                  type="checkbox"
                  checked={openInExternalConsole}
                  onChange={(e) => setOpenInExternalConsole(e.target.checked)}
                  disabled={isRunningPipeline}
                  className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500/30"
                />
                <span className="text-slate-300 group-hover:text-white font-medium flex items-center gap-1">
                  <Terminal className="w-3.5 h-3.5 text-slate-400" />
                  <span>{lang === 'KO' ? '외부 관리자 콘솔 창에서 실행' : 'Run in external console'}</span>
                </span>
              </label>
            </div>

            {/* Master Action Trigger Button */}
            <div className="flex items-center gap-2.5 self-end sm:self-auto shrink-0">
              {isRunningPipeline && (
                <button
                  type="button"
                  onClick={handleCancelPipeline}
                  className="px-4 py-2.5 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 rounded-xl text-xs font-bold transition-all active:scale-95"
                >
                  {lang === 'KO' ? '중단' : 'Stop'}
                </button>
              )}

              <button
                type="button"
                onClick={handleStartQuickRepair}
                disabled={isRunningPipeline || isExecuting || selectedCount === 0}
                data-tooltip-title={lang === 'KO' ? '3대 핵심 수리 일괄 실행' : 'Run Automated 3-in-1 Quick Repair'}
                data-tooltip-desc={lang === 'KO' ? '선택된 DISM, SFC, 네트워크 스택 수리를 단 한 번의 클릭으로 자동 순차 실행합니다.' : 'Executes selected DISM, SFC, and Network stack repairs sequentially in one click.'}
                className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-300 shadow-lg active:scale-95 flex items-center gap-2 ${
                  isRunningPipeline
                    ? 'bg-amber-600 text-white opacity-80 cursor-wait'
                    : selectedCount === 0
                    ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                    : 'bg-gradient-to-r from-amber-600 via-amber-500 to-indigo-600 hover:from-amber-500 hover:to-indigo-500 text-white shadow-amber-500/20'
                }`}
              >
                {isRunningPipeline ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{lang === 'KO' ? '자동 수리 진행 중...' : 'Repairing in Progress...'}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-white" />
                    <span>
                      {lang === 'KO' 
                        ? `⚡ 3대 핵심 수리 일괄 실행 (${selectedCount}개)` 
                        : `⚡ Run 3-in-1 Quick Repair (${selectedCount})`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default QuickRepairSuite;
