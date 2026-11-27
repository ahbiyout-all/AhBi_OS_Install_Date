import React, { useState, useEffect } from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { ThemeConfig, LogEntry } from '@/types';

interface SidebarProps {
  theme: ThemeConfig;
  t: any;
  executionLogs: LogEntry[];
  setExecutionLogs: (logs: LogEntry[]) => void;
  handleSaveLogs: () => void;
  handleOpenLogFolder: () => void;
  logEndRef: React.RefObject<HTMLDivElement>;
  isCollapsed?: boolean;
  setIsCollapsed?: (collapsed: boolean) => void;
  className?: string;
  isExecuting?: boolean;
  lang?: 'KO' | 'EN';
}

const findActiveTask = (logs: LogEntry[]) => {
  for (let i = 0; i < logs.length; i++) {
    const msg = logs[i].msg;
    // Check if it looks like a starting log
    if (
      msg.includes('START:') || 
      msg.includes('TASK:') || 
      msg.includes('Initiating') || 
      msg.includes('Executing') || 
      msg.includes('시작') || 
      msg.includes('시도') || 
      msg.includes('생성 중') ||
      msg.includes('Starting') ||
      msg.includes('Attempting')
    ) {
      // Found the starting log entry of the most recent task!
      let totalOps = 1;
      
      // Look for a number of operations, e.g. "Initiating 3 operation(s)"
      const opMatch = msg.match(/Initiating\s+(\d+)\s+operation/i);
      if (opMatch) {
        totalOps = parseInt(opMatch[1], 10);
      } else {
        const koOpMatch = msg.match(/(\d+)\s*개의 작업을 시작/);
        if (koOpMatch) {
          totalOps = parseInt(koOpMatch[1], 10);
        }
      }

      // Now, count how many commands have completed successfully/failed since this starting log
      let completedOps = 0;
      for (let j = 0; j < i; j++) {
        const subMsg = logs[j].msg;
        if (
          subMsg.includes('FINISHED SUCCESSFULLY') || 
          subMsg.includes('TERMINATED WITH ERROR') || 
          subMsg.includes('ACTION COMPLETED') || 
          subMsg.includes('ACTION FAILED') || 
          subMsg.includes('성공') || 
          subMsg.includes('실패') || 
          subMsg.includes('완료')
        ) {
          completedOps++;
        }
      }

      return {
        startIndex: i,
        msg: msg,
        totalOps,
        completedOps: Math.min(completedOps, totalOps)
      };
    }
  }
  return null;
};

const Sidebar: React.FC<SidebarProps> = ({
  theme,
  t,
  executionLogs,
  setExecutionLogs,
  handleSaveLogs,
  handleOpenLogFolder,
  logEndRef,
  isCollapsed = false,
  setIsCollapsed,
  className = "w-80",
  isExecuting = false,
  lang = 'KO'
}) => {
  const [isMobileExpanded, setIsMobileExpanded] = useState(false);
  const [simulatedProgress, setSimulatedProgress] = useState(0);
  const [showProgressBar, setShowProgressBar] = useState(false);
  const [activeTaskName, setActiveTaskName] = useState('');

  useEffect(() => {
    let intervalId: any;

    if (isExecuting) {
      setShowProgressBar(true);
      
      // Analyze current task from logs
      const task = findActiveTask(executionLogs);
      if (task) {
        // Clean up task name for display
        let name = task.msg || '';
        // Strip tags like [PS KERNEL] START: or [ACTION] START:
        name = name.replace(/^\[[^\]]+\]\s*(START:|TASK:)?\s*/i, '');
        // Limit length
        if (name.length > 45) name = name.substring(0, 45) + '...';
        setActiveTaskName(name);

        if (task.totalOps > 1) {
          // Multi-step task!
          // Calculate percentage: base progress from completed operations
          const basePercent = Math.round((task.completedOps / task.totalOps) * 100);
          const nextPercent = Math.round(((task.completedOps + 1) / task.totalOps) * 100);
          
          setSimulatedProgress(prev => {
            // If it's a new sub-step, start it from basePercent
            if (prev < basePercent) {
              return basePercent;
            }
            // Otherwise, slowly crawl towards nextPercent (but don't exceed nextPercent - 2)
            const maxAllowed = nextPercent - 2;
            if (prev < maxAllowed) {
              return prev + 1;
            }
            return prev;
          });

          // Run a crawler interval to smoothly climb within the step
          intervalId = setInterval(() => {
            setSimulatedProgress(prev => {
              const base = Math.round((task.completedOps / task.totalOps) * 100);
              const next = Math.round(((task.completedOps + 1) / task.totalOps) * 100);
              const limit = next - 2;
              if (prev < base) return base;
              if (prev < limit) return prev + 0.5;
              return prev;
            });
          }, 300);
        } else {
          // Single long-running task!
          // Smoothly climb from current progress up to 92%
          intervalId = setInterval(() => {
            setSimulatedProgress(prev => {
              if (prev < 30) return prev + 2;
              if (prev < 60) return prev + 1;
              if (prev < 85) return prev + 0.5;
              if (prev < 92) return prev + 0.2;
              return prev;
            });
          }, 200);
        }
      } else {
        // No start log found yet, default simulated progress climb
        setActiveTaskName(lang === 'KO' ? '시스템 명령 실행 중...' : 'Executing system command...');
        intervalId = setInterval(() => {
          setSimulatedProgress(prev => {
            if (prev < 85) return prev + 1;
            if (prev < 92) return prev + 0.2;
            return prev;
          });
        }, 150);
      }
    } else {
      // Not executing! If we were previously showing progress, snap to 100% then fade out.
      if (showProgressBar) {
        setSimulatedProgress(100);
        // Fade out progress bar after 1.5 seconds
        const fadeTimeout = setTimeout(() => {
          setShowProgressBar(false);
          setSimulatedProgress(0);
          setActiveTaskName('');
        }, 1500);
        return () => clearTimeout(fadeTimeout);
      }
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [isExecuting, executionLogs, showProgressBar, lang]);

  return (
    <aside className={`${theme.terminal} border-t lg:border-t-0 lg:border-l ${theme.border} ${className} flex flex-col shadow-2xl shrink-0 backdrop-blur-2xl relative transition-all duration-300 ${isMobileExpanded ? 'h-[30vh] lg:h-auto' : 'h-14 lg:h-auto'}`}>
      {/* Collapse Toggle Button (Desktop) */}
      <button 
        onClick={() => setIsCollapsed?.(!isCollapsed)}
        className={`hidden lg:flex absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-12 items-center justify-center bg-slate-800 border border-white/10 rounded-full text-slate-400 hover:text-white transition-all z-[210] shadow-xl hover:bg-blue-600 group`}
      >
        <div className={`transition-transform duration-500 ${isCollapsed ? 'rotate-180' : ''}`}>
           <SYSTEM_ICONS.ChevronRight className="w-4 h-4" />
        </div>
      </button>

      {/* Header - Technical Style */}
      <div 
        className={`p-5 border-b border-white/5 flex justify-between items-center ${theme.isLight ? 'bg-white/40' : 'bg-slate-900/40'} relative overflow-hidden cursor-pointer lg:cursor-auto ${isCollapsed ? 'lg:p-2 lg:justify-center' : ''}`}
        onClick={() => setIsMobileExpanded(!isMobileExpanded)}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 via-transparent to-transparent pointer-events-none" />
        
        {!isCollapsed ? (
          <>
            <span className={`text-[12px] font-black ${theme.isLight ? 'text-slate-800' : 'text-white'} uppercase tracking-[0.2em] flex items-center gap-3 relative z-10`}>
              <div className={`w-2 h-2 bg-indigo-500 rounded-full shadow-[0_0_8px_rgba(99,102,241,0.5)] animate-pulse`}></div>
              {t.terminal}
              <SYSTEM_ICONS.ChevronDown className={`w-4 h-4 lg:hidden transition-transform duration-300 ${isMobileExpanded ? 'rotate-180' : ''}`} />
            </span>
            
            <div className="flex gap-2 relative z-10" onClick={(e) => e.stopPropagation()}>
              <button onClick={handleSaveLogs} className="p-2 bg-white/5 hover:bg-white/10 rounded-xl text-slate-400 hover:text-white transition-all border border-white/5" title={t.saveLog}>
                <SYSTEM_ICONS.Save className="w-4 h-4" />
              </button>
              <button onClick={handleOpenLogFolder} className="p-2 bg-white/5 hover:bg-white/10 rounded-xl text-slate-400 hover:text-white transition-all border border-white/5" title={t.openFolder}>
                <SYSTEM_ICONS.FolderOpen className="w-4 h-4" />
              </button>
              <button onClick={() => setExecutionLogs([])} className="p-2 bg-rose-500/5 hover:bg-rose-500 text-rose-400 hover:text-white rounded-xl transition-all border border-rose-500/10 hover:border-rose-500" title={t.clear}>
                <SYSTEM_ICONS.Trash className="w-4 h-4" />
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-6 py-4">
             <div className="w-2 h-2 bg-indigo-500 rounded-full shadow-[0_0_8px_rgba(99,102,241,0.5)] animate-pulse" />
             <div className="[writing-mode:vertical-lr] rotate-180 text-[10px] font-black opacity-40 uppercase tracking-[0.3em] overflow-hidden whitespace-nowrap">
                {t.terminal}
             </div>
          </div>
        )}
      </div>

      {/* Active Task Progress HUD */}
      {showProgressBar && !isCollapsed && (
        <div className={`p-4 mx-5 mt-4 rounded-2xl border ${theme.isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950/60 border-white/5'} flex flex-col gap-2.5 animate-in slide-in-from-top-4 duration-300 relative overflow-hidden shrink-0`}>
          {/* Accent Line Glow */}
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-500" />
          
          <div className="flex justify-between items-center text-[10px] font-bold">
            <span className="text-slate-400 font-mono tracking-widest uppercase">
              {lang === 'KO' ? '시스템 작업 처리 중' : 'SYSTEM OPERATION ACTIVE'}
            </span>
            <span className={`font-mono text-[12px] font-black ${simulatedProgress === 100 ? 'text-emerald-400' : 'text-blue-400'}`}>
              {Math.round(simulatedProgress)}%
            </span>
          </div>

          {/* Progress Bar Track */}
          <div className="w-full h-2 bg-slate-950/80 rounded-full overflow-hidden border border-white/5 relative">
            <div 
              className={`h-full rounded-full transition-all duration-300 ease-out relative ${simulatedProgress === 100 ? 'bg-gradient-to-r from-emerald-500 to-teal-400' : 'bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500'}`}
              style={{ width: `${simulatedProgress}%` }}
            >
              {/* Pulse animation for active progress */}
              {simulatedProgress < 100 && (
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-pulse" style={{ backgroundSize: '200% 100%' }} />
              )}
            </div>
          </div>

          <div className="flex justify-between items-center">
            <span className={`text-[11px] font-semibold truncate max-w-[80%] ${theme.isLight ? 'text-slate-700' : 'text-slate-300'}`} title={activeTaskName}>
              {activeTaskName}
            </span>
            <span className="text-[9px] font-mono font-bold text-slate-500 shrink-0 uppercase tracking-tighter">
              {simulatedProgress === 100 ? (lang === 'KO' ? '완료됨' : 'COMPLETE') : (lang === 'KO' ? '처리 중' : 'RUNNING')}
            </span>
          </div>
        </div>
      )}

      {/* Logs View Area */}
      <div className={`flex-1 overflow-y-auto p-5 font-mono text-[13px] space-y-4 custom-scrollbar flex-col-reverse relative ${isMobileExpanded ? 'flex' : (isCollapsed ? 'hidden' : 'hidden lg:flex')}`}>
        <div ref={logEndRef} />
        {executionLogs.map((log, i) => {
          let typeColor = "text-blue-300";
          let typeBg = "bg-blue-500/5";
          let typeBorder = "border-blue-500/10";
          
          if (log.type === 'error') {
            typeColor = "text-rose-400";
            typeBg = "bg-rose-500/5";
            typeBorder = "border-rose-500/10";
          } else if (log.type === 'success') {
            typeColor = "text-emerald-400";
            typeBg = "bg-emerald-500/5";
            typeBorder = "border-emerald-500/10";
          } else if ((log.type as string) === 'warning') {
            typeColor = "text-amber-400";
            typeBg = "bg-amber-500/5";
            typeBorder = "border-amber-500/10";
          }

          return (
            <div key={i} className={`flex flex-col gap-2 p-3 rounded-2xl border ${typeBg} ${typeBorder} animate-in slide-in-from-right-4 duration-300`}>
              <div className="flex justify-between items-center opacity-60">
                <div className="flex items-center gap-2">
                  <div className={`w-1.5 h-1.5 rounded-full ${(typeColor || '').replace('text-', 'bg-')}`} />
                  <span className={`text-[10px] font-black uppercase tracking-widest ${typeColor}`}>{log.type}</span>
                </div>
                <span className="text-[10px] font-mono font-bold text-slate-500">{log.time}</span>
              </div>
              <span className={`break-all font-medium leading-relaxed whitespace-pre-wrap text-[12px] ${typeColor === 'text-blue-300' ? 'text-slate-200' : typeColor}`}>
                {log.msg}
              </span>
            </div>
          );
        })}
        {executionLogs.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center space-y-4 py-20 opacity-20 group">
            <SYSTEM_ICONS.Activity className="w-12 h-12 text-slate-400 group-hover:scale-110 group-hover:rotate-12 transition-transform duration-500" />
            <div className="text-center">
              <span className="block text-[14px] font-black uppercase tracking-[0.3em]">{t.ready}</span>
              <span className="block text-[10px] mt-2 font-bold opacity-50 tracking-tighter uppercase">HOST DIAGNOSTIC ENGINE INITIALIZED</span>
            </div>
          </div>
        )}
      </div>
      
      {/* Footer Status Panel */}
      <div className={`p-6 border-t border-white/5 ${theme.isLight ? 'bg-white' : 'bg-slate-950/40'} relative overflow-hidden ${isMobileExpanded ? 'block' : (isCollapsed ? 'hidden' : 'hidden lg:block')}`}>
         <div className="absolute top-0 right-0 p-1 opacity-20 grayscale">
            <SYSTEM_ICONS.Shield className="w-20 h-20 -mr-8 -mt-8" />
         </div>
         
         <div className="relative z-10 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Interface Status</span>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                <span className="text-[10px] font-black text-emerald-400 uppercase tracking-tighter">SECURE</span>
              </div>
            </div>
            
            <div className="p-3 bg-white/5 border border-white/5 rounded-2xl flex items-center gap-4 group hover:bg-white/10 transition-colors">
              <div className="p-2.5 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-500/20 group-hover:scale-110 transition-transform">
                <SYSTEM_ICONS.Monitor className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className={`text-[11px] font-black ${theme.isLight ? 'text-slate-800' : 'text-white'} uppercase tracking-widest`}>Diagnostic Level</span>
                <span className="text-[9px] text-slate-500 font-bold uppercase tracking-tighter">SYSTEM KERNEL ACCESSIBLE</span>
              </div>
            </div>
         </div>
      </div>
    </aside>
  );
};

export default Sidebar;
