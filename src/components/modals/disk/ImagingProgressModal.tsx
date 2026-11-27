import React, { useState, useEffect, useRef } from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';
import { systemApi } from '@/services/systemApi';

interface ImagingProgressModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
  title: string;
  source: string;
  destination: string;
  command: { ps: string; cmd: string };
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
  onComplete: (success: boolean) => void;
  isHighRisk?: boolean;
}

const ImagingProgressModal: React.FC<ImagingProgressModalProps> = ({
  isOpen,
  lang,
  onClose,
  title,
  source,
  destination,
  command,
  runSystemAction,
  onComplete,
  isHighRisk
}) => {
  const [elapsed, setElapsed] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isDone, setIsDone] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAborting, setIsAborting] = useState(false);
  const startTimeRef = useRef<number>(Date.now());
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const hasStartedRef = useRef(false);
  const isAbortedRef = useRef(false);

  const isMock = !window.electron && !((window as any).__TAURI__ || (window as any).__TAURI_INTERNALS__);

  const handleAbort = async () => {
    if (isAborting || isDone) return;
    setIsAborting(true);
    isAbortedRef.current = true;
    setError(lang === 'KO' ? '작업 취소 중...' : 'Cancelling operation...');
    
    if (isMock) {
      setTimeout(() => {
        setIsAborting(false);
        setIsDone(true);
        setSuccess(false);
        setError(lang === 'KO' ? '사용자에 의해 작업이 취소(중단)되었습니다.' : 'Operation cancelled by user.');
        onComplete(false);
        if (timerRef.current) clearInterval(timerRef.current);
        if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
      }, 1000);
    } else {
      try {
        // Gracefully terminate running processes
        await systemApi.runCmd('taskkill /F /IM dism.exe');
        await systemApi.runCmd('taskkill /F /IM vssadmin.exe');
      } catch (e) {
        console.error("Failed to terminate process:", e);
      }
    }
  };

  useEffect(() => {
    if (isOpen && !hasStartedRef.current) {
      hasStartedRef.current = true;
      startTimeRef.current = Date.now();
      setElapsed(0);
      setProgress(0);
      setIsDone(false);
      setSuccess(false);
      setError(null);
      setIsAborting(false);
      isAbortedRef.current = false;
      
      timerRef.current = setInterval(() => {
        setElapsed(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }, 1000);

      if (isMock) {
        // Simulate progress slowly over 12 seconds in the Web mock/simulated environment
        const totalDurationMs = 12000;
        const intervalMs = 100;
        const totalSteps = totalDurationMs / intervalMs;
        let currentStep = 0;

        progressIntervalRef.current = setInterval(() => {
          if (isAbortedRef.current) {
            if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
            return;
          }
          currentStep++;
          const progressPercent = Math.min((currentStep / totalSteps) * 100, 100);
          
          // Add a tiny random jitter for realism
          const jitter = (Math.random() - 0.5) * 2;
          const dynamicProgress = Math.max(0, Math.min(100, progressPercent + jitter));

          setProgress(dynamicProgress);

          if (currentStep >= totalSteps) {
            if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
            if (timerRef.current) clearInterval(timerRef.current);
            setProgress(100);
            setIsDone(true);
            setSuccess(true);
            onComplete(true);
          }
        }, intervalMs);

      } else {
        // Real mode: Run the actual system action and slowly creep progress to 95%
        progressIntervalRef.current = setInterval(() => {
          if (isAbortedRef.current) {
            if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
            return;
          }
          setProgress((prev) => {
            if (prev >= 95) return 95;
            const remaining = 95 - prev;
            const increment = Math.max(0.1, remaining * 0.02 * (0.8 + Math.random() * 0.4));
            return prev + increment;
          });
        }, 1000);

        const execute = async () => {
          try {
            const res = await runSystemAction('disk-imaging-op', { cmd: command }, title.replace(/\s+/g, '_').toUpperCase(), false, isHighRisk !== undefined ? isHighRisk : true);
            if (isAbortedRef.current) {
              setSuccess(false);
              setError(lang === 'KO' ? '사용자에 의해 작업이 취소(중단)되었습니다.' : 'Operation cancelled by user.');
            } else if (res.success) {
              setProgress(100);
              setSuccess(true);
            } else {
              setSuccess(false);
              setError(res.error || 'Unknown error occurred');
            }
          } catch (err: any) {
            if (isAbortedRef.current) {
              setSuccess(false);
              setError(lang === 'KO' ? '사용자에 의해 작업이 취소(중단)되었습니다.' : 'Operation cancelled by user.');
            } else {
              setSuccess(false);
              setError(err.message || 'Execution failed');
            }
          } finally {
            setIsDone(true);
            if (timerRef.current) clearInterval(timerRef.current);
            if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
          }
        };

        execute();
      }
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
    };
  }, [isOpen, command, title, runSystemAction, isHighRisk, lang, isMock]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  if (!isOpen) return null;

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
      <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-xl ${isDone ? (success ? 'bg-emerald-600' : 'bg-rose-600') : 'bg-amber-600 animate-pulse'}`}>
            <SYSTEM_ICONS.HardDrive className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-white tracking-tight text-lg">
              {title}
            </h3>
            <p className="text-[11px] text-slate-400 font-mono uppercase tracking-tighter">
              {isDone ? (success ? 'Task Completed' : 'Task Failed') : 'Imaging in progress...'}
            </p>
          </div>
        </div>
      </div>

      <div className="p-8 flex-1 min-h-0 overflow-y-auto flex flex-col justify-center gap-8 bg-black/20">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
             <div className="p-4 bg-slate-800/50 border border-white/5 rounded-2xl">
               <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">{lang === 'KO' ? '소스' : 'SOURCE'}</p>
               <p className="text-xs font-bold text-white truncate">{source}</p>
             </div>
             <div className="p-4 bg-slate-800/50 border border-white/5 rounded-2xl">
               <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">{lang === 'KO' ? '대상' : 'DESTINATION'}</p>
               <p className="text-xs font-bold text-white truncate">{destination}</p>
             </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-end">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                {lang === 'KO' ? '진행률' : 'PROGRESS'}
              </span>
              <span className="text-xl font-black text-white font-mono">
                {isDone ? (success ? '100%' : 'ERROR') : `${Math.floor(progress)}%`}
              </span>
            </div>
            <div className="h-4 w-full bg-slate-800 rounded-full overflow-hidden border border-white/5">
              <div 
                className={`h-full transition-all duration-300 rounded-full relative ${
                  isDone 
                    ? (success ? 'bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.3)]' : 'bg-rose-500 shadow-[0_0_15px_rgba(239,68,68,0.3)]') 
                    : 'bg-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.3)]'
                }`}
                style={{ width: isDone ? (success ? '100%' : '0%') : `${progress}%` }}
              >
                {!isDone && (
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" style={{ backgroundSize: '200% 100%' }}></div>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-center gap-12 pt-4">
            <div className="text-center">
              <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">{lang === 'KO' ? '소요 시간' : 'ELAPSED TIME'}</p>
              <p className="text-2xl font-black text-white font-mono">{formatTime(elapsed)}</p>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl flex items-start gap-3 animate-in fade-in slide-in-from-bottom-4 duration-300">
            <SYSTEM_ICONS.Warning className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-black text-rose-300 uppercase tracking-widest mb-1">{lang === 'KO' ? '오류 발생' : 'ERROR DETECTED'}</p>
              <p className="text-xs text-rose-400/80 font-medium leading-relaxed">{error}</p>
            </div>
          </div>
        )}
      </div>

      <div className="p-6 border-t border-white/5 bg-slate-800/30 flex gap-3 shrink-0">
        {!isDone ? (
          <button 
            onClick={handleAbort}
            disabled={isAborting}
            className={`w-full py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all border ${
              isAborting
                ? 'bg-rose-950/20 border-rose-900/30 text-rose-400 cursor-not-allowed'
                : 'bg-rose-600/10 border-rose-500/30 hover:bg-rose-600 hover:text-white text-rose-400 shadow-lg shadow-rose-500/5 active:scale-95'
            }`}
          >
            {isAborting 
              ? (lang === 'KO' ? '취소 중...' : 'ABORTING...') 
              : (lang === 'KO' ? '작업 취소 (중단)' : 'CANCEL OPERATION')}
          </button>
        ) : (
          <button 
            onClick={() => {
              onComplete(success);
              onClose();
            }}
            className="w-full py-4 bg-slate-700 hover:bg-slate-600 text-white rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-xl active:scale-95 transition-all"
          >
            {lang === 'KO' ? '확인 및 닫기' : 'CONFIRM & CLOSE'}
          </button>
        )}
      </div>
    </div>
  );
};

export default ImagingProgressModal;
