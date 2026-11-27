
import React, { useState, useEffect, useRef } from 'react';
import { WinpeDialog } from '@/lib/winpeDialog';
import { SYSTEM_ICONS, I18N } from '@/constants';
import { Language, RunSystemAction } from '@/types';
import { systemApi } from '@/services/systemApi';

interface RepairStep {
  id: string;
  label: string;
  status: 'pending' | 'loading' | 'success' | 'error';
}

interface AppRepairModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
  hasPowerShell?: boolean;
  runSystemAction: RunSystemAction;
}

const AppRepairModal: React.FC<AppRepairModalProps> = ({ isOpen, lang, onClose, hasPowerShell, runSystemAction }) => {
  const [currentStepIdx, setCurrentStepIdx] = useState(-1);
  const [steps, setSteps] = useState<RepairStep[]>([]);
  const [isAborting, setIsAborting] = useState(false);
  const [isDeepRepair, setIsDeepRepair] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);
  const isAbortingRef = useRef(false);
  const t = I18N[lang];

  useEffect(() => {
    if (currentStepIdx >= 0) {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, currentStepIdx]);

  const getRepairSteps = (deep: boolean): RepairStep[] => [
    { id: 'kill_proc', label: lang === 'KO' ? '활성 앱 및 스토어 프로세스 종료' : 'Terminate Active App & Store Processes', status: 'pending' },
    { id: 'wsreset', label: lang === 'KO' ? 'Microsoft Store 캐시 초기화' : 'Reset Microsoft Store Cache', status: 'pending' },
    { id: 'take_ownership', label: lang === 'KO' ? 'AppRepository 권한 강제 획득 및 복구' : 'Take Ownership of AppRepository', status: 'pending' },
    { id: 'core_apps', label: lang === 'KO' ? '핵심 기본 앱(계산기, 사진 등) 정밀 초기화' : 'Deep Reset Core Apps', status: 'pending' },
    { id: 'license_sync', label: lang === 'KO' ? '앱 라이선스 및 동기화 무결성 확인' : 'Verify App License & Sync Integrity', status: 'pending' },
    { id: 'reregister', label: lang === 'KO' ? '시스템 모든 앱 패키지 재등록' : 'Universal App Package Re-registration', status: 'pending' },
    { id: 'services', label: lang === 'KO' ? '앱 배포 서비스(AppXSvc) 무결성 복구' : 'Repair App Deployment Services', status: 'pending' },
    ...(deep ? [{ id: 'scrub_cache', label: lang === 'KO' ? '컴포넌트 저장소(WinSxS) 정밀 수리 (오래 걸림)' : 'Deep Repair Component Store (WinSxS)', status: 'pending' as const }] : []),
  ];

  useEffect(() => {
    if (isOpen) {
      setSteps(getRepairSteps(false).map(s => ({ ...s, status: 'pending' as const })));
      setCurrentStepIdx(-1);
      setIsAborting(false);
      setLogs([]);
      isAbortingRef.current = false;
      setIsDeepRepair(false);
    }
  }, [isOpen, lang]);

  const handleDeepRepairToggle = (checked: boolean) => {
    setIsDeepRepair(checked);
    setSteps(getRepairSteps(checked).map(s => ({ ...s, status: 'pending' as const })));
    setCurrentStepIdx(-1);
    setLogs([]);
  };

  const startRepair = async () => {
    const currentSteps = getRepairSteps(isDeepRepair);
    const resetSteps: RepairStep[] = currentSteps.map(s => ({ ...s, status: 'pending' as const }));
    setSteps(resetSteps);
    setCurrentStepIdx(0);
    setIsAborting(false);
    setLogs([`[INFO] Starting App Repair Sequence...`]);
    isAbortingRef.current = false;
    
    setLogs(prev => [...prev, `[RUNNING] INIT...`]);
    const initRes = await runSystemAction('clean-app-repair-step', { stepId: 'init', isAborting: false }, 'APP_REPAIR_INIT', true);
    
    const initLogEntries = [];
    initLogEntries.push(initRes.success ? `[SUCCESS] INIT completed.` : `[ERROR] INIT failed.`);
    if (initRes.output) initLogEntries.push(`[OUTPUT]\n${initRes.output.trim()}`);
    if (initRes.error) initLogEntries.push(`[ERROR_DETAILS]\n${initRes.error.trim()}`);
    setLogs(prev => [...prev, ...initLogEntries]);

    for (let i = 0; i < currentSteps.length; i++) {
      if (isAbortingRef.current) break;

      setSteps(prev => {
        const next = [...prev];
        next[i].status = 'loading';
        return next;
      });
      
      setLogs(prev => [...prev, `[RUNNING] ${currentSteps[i].label}...`]);
      
      let progressInterval: NodeJS.Timeout | null = null;
      if (currentSteps[i].id === 'scrub_cache') {
        const messages = lang === 'KO' ? [
          lang === "KO" ? "시스템 파일 무결성 검사 준비 중..." : "Preparing system file integrity check...",
          lang === "KO" ? "WinSxS 컴포넌트 저장소 분석 중 (이 작업은 시간이 오래 걸립니다)..." : "Analyzing WinSxS component store (This takes a long time)...",
          lang === "KO" ? "손상된 패키지 식별 및 매핑 중..." : "Identifying and mapping corrupted packages...",
          lang === "KO" ? "Windows Update 서버 연결 및 원본 파일 다운로드 대기 중..." : "Connecting to Windows Update and waiting for source files...",
          lang === "KO" ? "손상된 시스템 파일 교체 및 복구 진행 중..." : "Replacing and repairing corrupted system files...",
          lang === "KO" ? "컴포넌트 저장소 정리 및 최적화 중..." : "Cleaning and optimizing component store..."
        ] : [
          "Preparing system file integrity check...",
          "Analyzing WinSxS component store (This takes a long time)...",
          "Identifying and mapping corrupted packages...",
          "Connecting to Windows Update and waiting for source files...",
          "Replacing and repairing corrupted system files...",
          "Cleaning and optimizing component store..."
        ];
        let msgIdx = 0;
        progressInterval = setInterval(() => {
          if (msgIdx < messages.length) {
            setLogs(prev => [...prev, `[INFO] ${messages[msgIdx]}`]);
            msgIdx++;
          } else {
            setLogs(prev => [...prev, `[INFO] ${lang === 'KO' ? '복구 작업이 계속 진행 중입니다. 잠시만 더 기다려주세요...' : 'Repair is still in progress. Please wait a little longer...'}`]);
          }
        }, 10000);
      }

      const res = await runSystemAction('clean-app-repair-step', { stepId: currentSteps[i].id, isAborting: false }, `APP_REPAIR_${currentSteps[i].id.toUpperCase()}`, true);
      
      if (progressInterval) clearInterval(progressInterval);
      
      setSteps(prev => {
        const next = [...prev];
        next[i].status = res.success ? 'success' : 'error';
        return next;
      });
      setCurrentStepIdx(i + 1);
      
      const stepLogEntries = [];
      stepLogEntries.push(res.success ? `[SUCCESS] ${currentSteps[i].label} completed.` : `[ERROR] ${currentSteps[i].label} failed.`);
      if (res.output) stepLogEntries.push(`[OUTPUT]\n${res.output.trim()}`);
      if (res.error) stepLogEntries.push(`[ERROR_DETAILS]\n${res.error.trim()}`);
      setLogs(prev => [...prev, ...stepLogEntries]);
      
      await new Promise(r => setTimeout(r, 600));
    }

    setLogs(prev => [...prev, `[RUNNING] FINISH...`]);
    const finishRes = await runSystemAction('clean-app-repair-step', { stepId: 'finish', isAborting: isAbortingRef.current }, 'APP_REPAIR_FINISH', true);
    
    const finishLogEntries = [];
    finishLogEntries.push(finishRes.success ? `[SUCCESS] FINISH completed.` : `[ERROR] FINISH failed.`);
    if (finishRes.output) finishLogEntries.push(`[OUTPUT]\n${finishRes.output.trim()}`);
    if (finishRes.error) finishLogEntries.push(`[ERROR_DETAILS]\n${finishRes.error.trim()}`);
    setLogs(prev => [...prev, ...finishLogEntries, `[DONE] App Repair sequence finished.`]);
    
    setIsAborting(false);
  };

  const handleStop = async () => {
    const confirmMsg = lang === 'KO' 
        ? "정말 작업을 중단하시겠습니까? 현재 진행 중인 하위 단계까지만 완료 후 중지됩니다."
        : "Are you sure you want to stop? Operation will cease after the current sub-step completes.";
    if (await WinpeDialog.confirm(confirmMsg)) {
        setIsAborting(true);
        isAbortingRef.current = true;
    }
  };

  if (!isOpen) return null;

  const isFinished = currentStepIdx >= steps.length || (isAborting && currentStepIdx > 0);
  const isRunning = currentStepIdx >= 0 && !isFinished;

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
        <div className="p-6 border-b border-white/5 bg-gradient-to-r from-emerald-900/20 to-transparent shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-600 rounded-lg shadow-lg shrink-0">
                <SYSTEM_ICONS.Bolt className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-0.5">
                  <h2 className="text-sm font-black text-white uppercase tracking-tighter">{t.clean.appRepairModalTitle}</h2>
                  <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded text-[8px] font-black text-emerald-400 uppercase tracking-tighter">SAFE MODE</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5 font-mono uppercase tracking-widest">UWP Integrity Recovery System v2.0</p>
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
                <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></div>
                <span className="text-[8px] font-black text-emerald-400 uppercase tracking-tighter">{t.legend.recommended}</span>
            </div>
          </div>
        </div>

        {/* Dynamic Split Grid Layout - Steps Left, Logs Right */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
          {/* Left Column: Progress Steps */}
          <div className="col-span-12 lg:col-span-5 p-6 overflow-y-auto custom-scrollbar border-b lg:border-b-0 lg:border-r border-white/5 flex flex-col justify-between">
            <div className="space-y-4">
              {steps.map((step, idx) => (
                <div key={step.id} className="flex flex-col">
                  <div className="flex items-start justify-between group">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                        step.status === 'success' ? 'bg-emerald-600 border-emerald-600' :
                        step.status === 'loading' ? 'border-emerald-400 border-t-transparent animate-spin' :
                        step.status === 'error' ? 'bg-rose-600 border-rose-600' : 'border-slate-700'
                      }`}>
                        {step.status === 'success' && <SYSTEM_ICONS.Success className="w-3 h-3 text-white" />}
                        {step.status === 'error' && <span className="text-[10px] font-bold text-white">!</span>}
                      </div>
                      <span className={`text-[11px] font-bold leading-relaxed break-keep ${step.status === 'success' ? 'text-slate-200' : 'text-slate-50'}`}>
                        {step.label}
                      </span>
                    </div>
                    {step.status === 'loading' && <span className="text-[8px] font-black text-emerald-400 uppercase animate-pulse shrink-0 ml-4">Running</span>}
                  </div>
                  {step.id === 'scrub_cache' && step.status === 'loading' && (
                    <div className="mt-3 ml-8 p-3 bg-amber-900/20 border border-amber-500/30 rounded-lg animate-in fade-in slide-in-from-top-2">
                      <p className="text-[10px] text-amber-200 font-bold leading-relaxed">
                        {lang === 'KO' ? '⚠️ 이 작업은 PC 환경에 따라 10분~1시간 이상 소요될 수 있습니다. 멈춘 것처럼 보여도 정상 작동 중이니 강제 종료하지 마세요.' : '⚠️ This process may take 10 minutes to over an hour depending on your PC. It may appear frozen, but it is working normally. Do not force close.'}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
            
            {isFinished && (
              <div className={`mt-4 p-4 rounded-xl shrink-0 animate-in fade-in slide-in-from-top-2 ${isAbortingRef.current ? 'bg-amber-900/20 border border-amber-500/30' : 'bg-emerald-900/20 border border-emerald-500/30'}`}>
                <div className="flex gap-3">
                  {isAbortingRef.current ? <SYSTEM_ICONS.Warning className="w-5 h-5 text-amber-400 shrink-0" /> : <SYSTEM_ICONS.Success className="w-5 h-5 text-emerald-400 shrink-0" />}
                  <p className={`text-[10px] leading-relaxed font-bold break-keep ${isAbortingRef.current ? 'text-amber-100' : 'text-emerald-100'}`}>
                    {isAbortingRef.current 
                      ? (lang === 'KO' ? '중단됨: 작업이 사용자에 의해 중단되었습니다. 일부 앱의 상태가 불완전할 수 있습니다.' : 'Aborted: Operation stopped by user. Some apps may be in an inconsistent state.')
                      : (lang === 'KO' ? '복구 완료: 이제 모든 윈도우 앱이 정상적으로 작동합니다. 증상이 지속되면 재부팅을 권장합니다.' : 'Repair Complete: Windows apps should now function correctly. Restart recommended.')}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Console Log Screen */}
          <div className="col-span-12 lg:col-span-7 bg-black/30 p-6 flex flex-col min-h-[250px] lg:min-h-0 overflow-hidden">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/5 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] font-black text-emerald-400 uppercase tracking-wider">
                  {lang === 'KO' ? '실시간 복구 작업 실행 콘솔' : 'Real-time Execution Log'}
                </span>
              </div>
              <span className="text-[8px] font-mono text-slate-500">SYSTEM_ACTIVE</span>
            </div>

            <div className="flex-1 bg-black/60 rounded-xl border border-white/5 p-4 font-mono text-[10px] overflow-y-auto custom-scrollbar flex flex-col">
              {currentStepIdx < 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-500 gap-2">
                  <svg className="w-5 h-5 opacity-40 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span className="text-[9px] uppercase tracking-widest font-bold">
                    {lang === 'KO' ? '복구 작업을 시작하면 실행 로그가 이곳에 출력됩니다.' : 'Launch repair wizard to stream execution logs.'}
                  </span>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto custom-scrollbar space-y-1">
                  {logs.map((log, i) => (
                    <div key={i} className={`whitespace-pre-wrap ${log.startsWith('[SUCCESS]') ? 'text-emerald-400' : log.startsWith('[ERROR]') ? 'text-rose-500' : log.startsWith('[OUTPUT]') ? 'text-slate-300' : log.startsWith('[ERROR_DETAILS]') ? 'text-rose-400' : 'text-slate-400'}`}>
                      {log}
                    </div>
                  ))}
                  <div ref={logEndRef} />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col bg-black/40 border-t border-white/5 shrink-0 z-30 relative">
          {!isRunning && !isFinished && (
            <div className="px-6 py-3 border-b border-white/5 flex items-center justify-between animate-in fade-in duration-300">
              <label className="flex items-center gap-3 cursor-pointer group">
                <div className="relative flex items-center justify-center">
                  <input 
                    type="checkbox" 
                    checked={isDeepRepair} 
                    onChange={(e) => handleDeepRepairToggle(e.target.checked)}
                    className="peer sr-only"
                  />
                  <div className="w-4 h-4 rounded border border-slate-600 bg-slate-800 peer-checked:bg-emerald-500 peer-checked:border-emerald-500 transition-all"></div>
                  <SYSTEM_ICONS.Success className="w-2.5 h-2.5 text-white absolute opacity-0 peer-checked:opacity-100 transition-opacity" />
                </div>
                <div className="flex flex-col">
                  <span className="text-[11px] font-bold text-slate-300 group-hover:text-white transition-colors">
                    {lang === 'KO' ? '컴포넌트 저장소(WinSxS) 정밀 수리 포함' : 'Include Deep Repair (WinSxS)'}
                  </span>
                  <span className="text-[9px] text-slate-500">
                    {lang === 'KO' ? '시간이 오래 걸리지만 근본적인 시스템 파일 손상을 치료합니다.' : 'Takes longer but fixes fundamental system file corruption.'}
                  </span>
                </div>
              </label>
            </div>
          )}
          
          <div className="p-4 flex gap-2">
            {!isRunning ? (
              <button 
                onClick={startRepair} 
                className="flex-1 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg active:scale-95"
              >
                {isFinished ? (lang === 'KO' ? '다시 시작하기' : 'Restart Repair') : (lang === 'KO' ? '복구 마법사 시작' : 'Start Repair Wizard')}
              </button>
            ) : (
              <button 
                onClick={handleStop}
                className="flex-1 py-3.5 bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all animate-pulse"
              >
                {lang === 'KO' ? '작업 중지' : 'STOP'}
              </button>
            )}
            <button onClick={onClose} disabled={isRunning && !isAborting} className="px-5 py-3.5 bg-white/5 hover:bg-white/10 text-slate-400 text-[10px] font-black uppercase rounded-xl transition-all disabled:opacity-20">
              {lang === 'KO' ? '닫기' : 'Close'}
            </button>
          </div>
        </div>
    </div>
  );
};

export default AppRepairModal;
