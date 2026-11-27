
import React, { useState, useEffect } from 'react';
import { SYSTEM_ICONS } from '@/constants';
import SyncOverlay from './SyncOverlay';
import { useAppStore } from '@/store/useAppStore';

interface ActionCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick: () => void;
  colorClass?: string;
  badge?: string;
  isLoading?: boolean;
  progress?: number; // 0 to 100
  helpKey?: string;
  isHelpMode?: boolean;
  onShowHelp?: (key: string, overrideTitle?: string, overrideDesc?: string) => void;
  winpeReady?: boolean;
  winpeOnly?: boolean;
  safeModeReady?: boolean;
}

const ActionCard: React.FC<ActionCardProps> = ({ 
  icon, 
  title, 
  description, 
  onClick, 
  colorClass = "blue", 
  badge, 
  isLoading,
  progress,
  helpKey,
  isHelpMode,
  onShowHelp,
  winpeReady,
  winpeOnly,
  safeModeReady
}) => {
  const { envFilter } = useAppStore();
  const [renderSync, setRenderSync] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const isBlockedByWinpe = false;

  // Determine environment classification:
  // winpeOnly: true => WinPE Rescue only ('winPe')
  // winpeReady: true => Universal / Dual support ('universal')
  // otherwise => Active Windows only ('activeOs')
  const itemEnv: 'activeOs' | 'universal' | 'winPe' = winpeOnly 
    ? 'winPe' 
    : winpeReady 
      ? 'universal' 
      : 'activeOs';

  const isVisibleByEnv = itemEnv === 'universal' 
    ? envFilter.universal 
    : itemEnv === 'winPe' 
      ? envFilter.winPe 
      : envFilter.activeOs;

  useEffect(() => {
    let timeout1: NodeJS.Timeout;
    let timeout2: NodeJS.Timeout;
    let frame: number;
    if (isLoading) {
      setRenderSync(true);
      frame = requestAnimationFrame(() => {
        setIsSyncing(true);
      });
    } else {
      timeout1 = setTimeout(() => {
        setIsSyncing(false);
        timeout2 = setTimeout(() => {
          setRenderSync(false);
        }, 500);
      }, 500);
    }
    return () => {
      clearTimeout(timeout1);
      clearTimeout(timeout2);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [isLoading]);

  if (!isVisibleByEnv) {
    return null;
  }

  const colorMap: Record<string, string> = {
    blue: "hover:border-blue-500 hover:bg-blue-500/10",
    green: "hover:border-emerald-500 hover:bg-emerald-500/10",
    red: "hover:border-rose-500 hover:bg-rose-500/10",
    yellow: "hover:border-amber-500 hover:bg-amber-500/10",
    purple: "hover:border-purple-500 hover:bg-purple-500/10",
    indigo: "hover:border-indigo-500 hover:bg-indigo-500/10",
    emerald: "hover:border-emerald-500 hover:bg-emerald-500/10"
  };

  const loadingBorderMap: Record<string, string> = {
    blue: "border-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.2)]",
    green: "border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.2)]",
    red: "border-rose-500/50 shadow-[0_0_15px_rgba(244,63,94,0.2)]",
    yellow: "border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.2)]",
    purple: "border-purple-500/50 shadow-[0_0_15px_rgba(168,85,247,0.2)]",
    indigo: "border-indigo-500/50 shadow-[0_0_15px_rgba(99,102,241,0.2)]",
    emerald: "border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.2)]"
  };

  return (
    <div className="relative group w-full">
      {badge && (
        <span className={`absolute -top-2 right-4 px-1.5 py-0.5 text-[7px] font-black tracking-wider text-white uppercase rounded-md shadow-sm z-20 border pointer-events-none ${isLoading ? 'animate-pulse opacity-70' : ''} ${
          badge === 'REBOOT' ? 'bg-rose-500 border-rose-400' :
          colorClass === 'green' || colorClass === 'emerald' ? 'bg-emerald-600 border-emerald-400' : 
          colorClass === 'red' ? 'bg-rose-600 border-rose-400' : 
          colorClass === 'yellow' ? 'bg-amber-600 border-amber-400' : 
          colorClass === 'purple' ? 'bg-purple-600 border-purple-400' : 
          colorClass === 'indigo' ? 'bg-indigo-600 border-indigo-400' : 'bg-blue-600 border-blue-400'
        }`}>
          {badge}
        </span>
      )}
      <div className="absolute top-1 right-1 flex flex-col gap-1 z-10 pointer-events-none items-end">
        {safeModeReady && (
          <div className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded text-[7px] font-black text-emerald-400 uppercase tracking-tighter" title="Safe Mode Compatible">SAFE MODE</div>
        )}
      </div>
      <button
        onClick={isLoading || isBlockedByWinpe ? undefined : onClick}
        disabled={isLoading || isBlockedByWinpe}
        data-tooltip-title={title}
        data-tooltip-desc={isBlockedByWinpe ? "This feature is not supported in WinPE Environment." : description}
        className={`relative flex flex-row items-center px-4 py-2.5 text-left transition-all theme-card border rounded-xl w-full overflow-hidden gap-3.5
          ${isBlockedByWinpe ? 'opacity-30 cursor-not-allowed grayscale border-slate-700 bg-slate-900/50' : isLoading 
            ? `${loadingBorderMap[colorClass] || loadingBorderMap.blue} cursor-wait` 
            : `${colorMap[colorClass] || colorMap.blue}`
          }
        `}
      >
        {isLoading && (
          <div className="absolute inset-x-0 top-0 h-0.5 bg-indigo-500 animate-loading-bar opacity-50 z-20" />
        )}
        
        <div className={`p-2 rounded-lg theme-icon-bg transition-all duration-500 shrink-0 flex items-center justify-center ${isLoading ? 'text-blue-400 scale-110 ring-2 ring-offset-2 ring-offset-slate-900 ring-blue-500/50' : 'text-slate-400 group-hover:scale-105 group-hover:text-inherit'}`}>
          {React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<any>, { className: 'w-4 h-4' }) : icon}
        </div>
        
        <div className="flex flex-col flex-1 min-w-0 py-0.5 justify-center">
          <h3 className={`text-[13.5px] sm:text-[14px] font-black uppercase tracking-tight transition-colors theme-card-title flex items-center justify-between w-full ${isLoading ? 'text-blue-400' : ''}`}>
            <span className="truncate pr-2">{title}</span>
            {isLoading && progress !== undefined && progress > 0 && (
              <span className="text-[11px] font-mono animate-pulse shrink-0">{progress}%</span>
            )}
          </h3>
        </div>

        {renderSync && <SyncOverlay isVisible={isSyncing} message="Processing" progress={progress} />}
      </button>

      {isHelpMode && helpKey && onShowHelp && (
        <button 
          onClick={(e) => {
            e.stopPropagation();
            onShowHelp(helpKey, title, description);
          }}
          className="absolute top-1/2 -translate-y-1/2 right-3 p-1.5 bg-blue-600/20 border border-blue-500/40 rounded-lg text-blue-400 hover:bg-blue-600 hover:text-white transition-all z-10 animate-in fade-in zoom-in duration-300"
          title="Technical Guide"
        >
          <SYSTEM_ICONS.Question className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};

export default ActionCard;
