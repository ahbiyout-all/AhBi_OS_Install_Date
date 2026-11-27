

import React, { useState, useEffect, useRef } from 'react';
import { WinpeDialog } from '@/lib/winpeDialog';
import { SYSTEM_ICONS, I18N } from '@/constants';
import { Language } from '@/types';
import { systemApi } from '@/services/systemApi';

interface HealthStep {
  id: string;
  label: string;
  status: 'pending' | 'loading' | 'success' | 'error';
}

interface AppHealthModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
  hasPowerShell?: boolean;
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
}

const AppHealthModal: React.FC<AppHealthModalProps> = ({ isOpen, lang, onClose, hasPowerShell, runSystemAction }) => {
  const [currentStepIdx, setCurrentStepIdx] = useState(-1);
  const [steps, setSteps] = useState<HealthStep[]>([]);
  const [isAborting, setIsAborting] = useState(false);
  const [logs, setLogs] = useState<{ step: string; output: string; error?: string }[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);
  const isAbortingRef = useRef(false);
  const t = I18N[lang];

  const healthSteps: HealthStep[] = [
    { id: 'time_sync', label: lang === 'KO' ? '시스템 표준 시간 및 서버 동기화' : 'System Time & Server Synchronization', status: 'pending' },
    { id: 'crypt_svc', label: lang === 'KO' ? '암호화 서비스(CryptSVC) 라이브러리 정화' : 'Purge Cryptographic Services Library', status: 'pending' },
    { id: 'aliases', label: lang === 'KO' ? '앱 실행 별칭(Execution Aliases) 충돌 해결' : 'Resolve Execution Alias Conflicts', status: 'pending' },
    { id: 'installer_cache', label: lang === 'KO' ? 'AppInstaller(winget) 캐시 데이터베이스 복구' : 'Repair AppInstaller (winget) Cache', status: 'pending' },
    { id: 'deployment_health', label: lang === 'KO' ? '배포 스택(AppX) 핵심 서비스 무결성 가드' : 'AppX Deployment Stack Integrity Guard', status: 'pending' },
  ];

  useEffect(() => {
    if (isOpen) {
      // Use 'as const' to ensure status is 'pending' literal type instead of string
      setSteps(healthSteps.map(s => ({ ...s, status: 'pending' as const })));
      setCurrentStepIdx(-1);
      setIsAborting(false);
      isAbortingRef.current = false;
      setLogs([]);
    }
  }, [isOpen, lang]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const getPowerShellCommand = (stepIndex: number, isAborting: boolean) => {
    switch (stepIndex) {
      case -1: // Initial
        return 'Write-Output "Starting Health Check"';
      case 0: // time_sync
        return 'Set-Service -Name w32time -StartupType Automatic -ErrorAction SilentlyContinue; Start-Service -Name w32time -ErrorAction SilentlyContinue; w32tm /config /manualpeerlist:"time.windows.com,0x9 pool.ntp.org,0x9 time.google.com,0x9" /syncfromflags:manual /update -ErrorAction SilentlyContinue; Restart-Service -Name w32time -Force -ErrorAction SilentlyContinue; w32tm /resync /force';
      case 1: // crypt_svc
        return 'Stop-Service -Name CryptSvc -Force -ErrorAction SilentlyContinue; Start-Sleep -Seconds 2; if (Test-Path "$env:systemroot\\System32\\catroot2.old") { Remove-Item -Path "$env:systemroot\\System32\\catroot2.old" -Recurse -Force -ErrorAction SilentlyContinue }; Rename-Item -Path "$env:systemroot\\System32\\catroot2" -NewName "catroot2.old" -Force -ErrorAction SilentlyContinue; Start-Service -Name CryptSvc -ErrorAction SilentlyContinue';
      case 2: // aliases
        return 'Get-ChildItem -Path "$env:LOCALAPPDATA\\Microsoft\\WindowsApps" -Recurse -File -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue';
      case 3: // installer_cache
        return 'Remove-Item -Path "$env:LOCALAPPDATA\\Packages\\Microsoft.DesktopAppInstaller_8wekyb3d8bbwe\\LocalState\\*" -Recurse -Force -ErrorAction SilentlyContinue; Get-AppxPackage *DesktopAppInstaller* | Reset-AppxPackage -ErrorAction SilentlyContinue';
      case 4: // deployment_health
        return 'Get-AppXPackage -AllUsers | Where-Object { $_.InstallLocation } | ForEach-Object { Add-AppxPackage -DisableDevelopmentMode -Register "$($_.InstallLocation)\\AppXManifest.xml" -ErrorAction SilentlyContinue }; Get-AppxProvisionedPackage -Online | ForEach-Object { Add-AppxPackage -DisableDevelopmentMode -Register "$($_.InstallLocation)\\AppXManifest.xml" -ErrorAction SilentlyContinue }';
      case 999: // Final
        return isAborting ? 'Write-Output "Aborted"' : 'Write-Output "Completed"';
      default:
        return '';
    }
  };

  const startHealthCheck = async () => {
    const resetSteps: HealthStep[] = healthSteps.map(s => ({ ...s, status: 'pending' as const }));
    setSteps(resetSteps);
    setCurrentStepIdx(0);
    setIsAborting(false);
    isAbortingRef.current = false;
    setLogs([]);
    
    const initRes = await runSystemAction('app-health-init', { cmd: getPowerShellCommand(-1, false) }, 'APP_HEALTH_INIT', true);
    if (initRes.output || initRes.error) {
      setLogs(prev => [...prev, { step: 'INIT', output: initRes.output || '', error: initRes.error }]);
    }

    for (let i = 0; i < healthSteps.length; i++) {
      if (isAbortingRef.current) break;

      setSteps(prev => {
        const next = [...prev];
        next[i].status = 'loading';
        return next;
      });
      
      const cmd = getPowerShellCommand(i, false);
      const res = await runSystemAction('app-health-step', { cmd }, `APP_HEALTH_${healthSteps[i].id.toUpperCase()}`, true);
      
      setSteps(prev => {
        const next = [...prev];
        next[i].status = res.success ? 'success' : 'error';
        return next;
      });
      setCurrentStepIdx(i + 1);
      
      if (res.output || res.error) {
        setLogs(prev => [...prev, { step: healthSteps[i].label, output: res.output || '', error: res.error }]);
      }
      
      await new Promise(r => setTimeout(r, 600));
    }

    const finishRes = await runSystemAction('app-health-finish', { cmd: getPowerShellCommand(999, isAbortingRef.current) }, 'APP_HEALTH_FINISH', true);
    if (finishRes.output || finishRes.error) {
      setLogs(prev => [...prev, { step: 'FINISH', output: finishRes.output || '', error: finishRes.error }]);
    }
    setIsAborting(false);
  };

  const handleStop = async () => {
    const confirmMsg = lang === 'KO' 
        ? "정말 동기화를 중단하시겠습니까? 데이터베이스 정화 작업 등은 현재 단계 완료 후 안전하게 종료됩니다."
        : "Stop synchronization? Database purge and other operations will stop safely after the current step completes.";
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
        <div className="p-6 border-b border-white/5 bg-gradient-to-r from-indigo-900/20 to-transparent shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-600 rounded-lg shadow-lg shrink-0">
                <SYSTEM_ICONS.Refresh className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-0.5">
                  <h2 className="text-sm font-black text-white uppercase tracking-tighter">{t.clean.appHealthModalTitle}</h2>
                  <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded text-[8px] font-black text-emerald-400 uppercase tracking-tighter">SAFE MODE</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5 font-mono uppercase tracking-widest">Environment Sync Engine v1.0</p>
              </div>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                <div className="w-1.5 h-1.5 bg-blue-500 rounded-full"></div>
                <span className="text-[8px] font-black text-blue-400 uppercase tracking-tighter">{t.legend.deep}</span>
            </div>
          </div>
        </div>

        {/* Dynamic Split Grid Layout - Steps Left, Logs Right */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
          {/* Left Column: Progress Steps */}
          <div className="col-span-12 lg:col-span-5 p-6 overflow-y-auto custom-scrollbar border-b lg:border-b-0 lg:border-r border-white/5 flex flex-col justify-between">
            <div className="space-y-4">
              {steps.map((step, idx) => (
                <div key={step.id} className="flex items-start justify-between group">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                      step.status === 'success' ? 'bg-indigo-600 border-indigo-600' :
                      step.status === 'loading' ? 'border-indigo-400 border-t-transparent animate-spin' :
                      step.status === 'error' ? 'bg-rose-600 border-rose-600' : 'border-slate-700'
                    }`}>
                      {step.status === 'success' && <SYSTEM_ICONS.Success className="w-3 h-3 text-white" />}
                      {step.status === 'error' && <span className="text-[10px] font-bold text-white">!</span>}
                    </div>
                    <span className={`text-[11px] font-bold leading-relaxed break-keep ${step.status === 'success' ? 'text-slate-200' : 'text-slate-50'}`}>
                      {step.label}
                    </span>
                  </div>
                  {step.status === 'loading' && <span className="text-[8px] font-black text-indigo-400 uppercase animate-pulse shrink-0 ml-4">Checking</span>}
                </div>
              ))}
            </div>
            
            {isFinished && (
              <div className={`mt-4 p-4 rounded-xl shrink-0 animate-in fade-in slide-in-from-top-2 ${isAbortingRef.current ? 'bg-amber-900/20 border border-amber-500/30' : 'bg-indigo-900/20 border border-indigo-500/30'}`}>
                <div className="flex gap-3">
                  {isAbortingRef.current ? <SYSTEM_ICONS.Warning className="w-5 h-5 text-amber-400 shrink-0" /> : <SYSTEM_ICONS.Success className="w-5 h-5 text-indigo-400 shrink-0" />}
                  <p className={`text-[10px] leading-relaxed font-bold break-keep ${isAbortingRef.current ? 'text-amber-100' : 'text-indigo-100'}`}>
                    {isAbortingRef.current 
                      ? (lang === 'KO' ? '중단됨: 동기화 작업이 사용자에 의해 취소되었습니다. 시스템 환경이 불완전할 수 있습니다.' : 'Aborted: Sync operation cancelled by user. Environment may be in an inconsistent state.')
                      : (lang === 'KO' ? '동기화 완료: 시스템 환경이 윈도우 앱 표준에 맞게 재구축되었습니다. 스토어 앱을 다시 실행해 보세요.' : 'Sync Complete: System environment restored to Windows App standards.')}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Console Log Screen */}
          <div className="col-span-12 lg:col-span-7 bg-black/30 p-6 flex flex-col min-h-[250px] lg:min-h-0 overflow-hidden">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/5 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                <span className="text-[10px] font-black text-indigo-400 uppercase tracking-wider">
                  {lang === 'KO' ? '실시간 동기화 작업 실행 콘솔' : 'Real-time Execution Log'}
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
                    {lang === 'KO' ? '동기화 작업을 시작하면 실행 로그가 이곳에 출력됩니다.' : 'Launch synchronization to stream execution logs.'}
                  </span>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3">
                  {logs.map((log, i) => (
                    <div key={i} className="border-b border-white/5 pb-3 last:border-0 last:pb-0 font-mono text-[9px]">
                      <div className="text-indigo-400 font-bold mb-1">[{log.step}]</div>
                      {log.output && <div className="text-slate-300 whitespace-pre-wrap break-all">{log.output}</div>}
                      {log.error && <div className="text-rose-400 whitespace-pre-wrap break-all mt-1">{log.error}</div>}
                    </div>
                  ))}
                  <div ref={logEndRef} />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="p-4 bg-black/40 border-t border-white/5 flex gap-2 shrink-0">
          {!isRunning ? (
            <button 
              onClick={startHealthCheck} 
              className="flex-1 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg active:scale-95"
            >
              {isFinished ? (lang === 'KO' ? '다시 시작하기' : 'Restart Sync') : (lang === 'KO' ? '진단 및 동기화 시작' : 'Start Diagnostic & Sync')}
            </button>
          ) : (
            <button 
              onClick={handleStop}
              className="flex-1 py-3.5 bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black uppercase rounded-xl transition-all animate-pulse"
            >
              {lang === 'KO' ? '작업 중지' : 'STOP'}
            </button>
          )}
          <button onClick={onClose} disabled={isRunning && !isAborting} className="px-5 py-3.5 bg-white/5 hover:bg-white/10 text-slate-400 text-[10px] font-black uppercase rounded-xl transition-all disabled:opacity-20">
            {lang === 'KO' ? '닫기' : 'Close'}
          </button>
        </div>
    </div>
  );
};

export default AppHealthModal;
