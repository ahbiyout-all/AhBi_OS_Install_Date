import React, { useState, useEffect } from 'react';
import { SYSTEM_ICONS } from '@/constants';
import SyncOverlay from './SyncOverlay';
import { useAppStore } from '@/store/useAppStore';

interface ToggleCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  isOn: boolean;
  onToggle: (newState: boolean) => void;
  isLoading?: boolean;
  isSelected?: boolean;
  onClick?: () => void;
  badge?: string;
  helpKey?: string;
  isHelpMode?: boolean;
  onShowHelp?: (key: string, overrideTitle?: string, overrideDesc?: string) => void;
  winpeReady?: boolean;
  winpeOnly?: boolean;
  safeModeReady?: boolean;
  onLabel?: string;
  offLabel?: string;
  statusBadge?: boolean;
}

const ToggleCard: React.FC<ToggleCardProps> = ({ 
  icon, 
  title, 
  description, 
  isOn, 
  onToggle, 
  isLoading,
  isSelected,
  onClick,
  badge,
  helpKey,
  isHelpMode,
  onShowHelp,
  winpeReady,
  winpeOnly,
  safeModeReady,
  onLabel,
  offLabel,
  statusBadge = true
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
      // Small delay to ensure the element is in the DOM before transitioning opacity
      frame = requestAnimationFrame(() => {
        setIsSyncing(true);
      });
    } else {
      // Wait for toggle transition (500ms) to finish before hiding sync
      timeout1 = setTimeout(() => {
        setIsSyncing(false);
        timeout2 = setTimeout(() => {
          setRenderSync(false);
        }, 500); // fade out duration
      }, 500); // toggle transition duration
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

  const handleCardClick = () => {
    if (isBlockedByWinpe || isLoading) return;
    if (onClick) {
      onClick();
    } else {
      onToggle(!isOn);
    }
  };

  return (
    <div 
      onClick={handleCardClick}
      data-tooltip-title={title}
      data-tooltip-desc={isBlockedByWinpe ? "This feature is not supported in WinPE Environment." : description}
      className={`relative flex items-center px-4 py-2.5 rounded-xl transition-all group border-2 theme-card select-none
        ${isBlockedByWinpe ? 'opacity-30 cursor-not-allowed grayscale border-slate-700 bg-slate-900/50' : isSelected 
          ? 'border-indigo-500 bg-indigo-500/20 shadow-[0_0_20px_rgba(99,102,241,0.3)] z-10 scale-[1.01]' 
          : isOn 
            ? 'border-emerald-500/30 bg-emerald-500/5 hover:border-emerald-500/50 shadow-sm' 
            : 'border-slate-800/80 bg-slate-900/40 hover:border-slate-700'
        } 
        ${!isBlockedByWinpe ? 'cursor-pointer active:scale-[0.99]' : 'cursor-default'}
      `}
    >
      {badge && (
        <div className={`absolute -top-2 right-4 px-1.5 py-0.5 rounded text-[7px] font-black uppercase tracking-tighter z-20 shadow-sm border
          ${badge === 'REBOOT' ? 'bg-rose-500 text-white border-rose-400' : 'bg-amber-500 text-black border-amber-400'}
        `}>
          {badge}
        </div>
      )}
      <div className="absolute top-1 right-1 flex flex-col gap-1 z-10 pointer-events-none items-end">
        {safeModeReady && (
          <div className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded text-[7px] font-black text-emerald-400 uppercase tracking-tighter" title="Safe Mode Compatible">SAFE MODE</div>
        )}
      </div>
      <div className={`p-2 mr-3.5 rounded-lg theme-icon-bg transition-colors shrink-0 flex items-center justify-center border shadow-sm ${
        isSelected 
          ? 'text-indigo-400 border-indigo-500/30' 
          : isOn 
            ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' 
            : 'text-slate-500 border-white/5 group-hover:text-slate-300'
      }`}>
        {React.isValidElement(icon) ? React.cloneElement(icon as React.ReactElement<any>, { className: 'w-4 h-4' }) : icon}
      </div>

      <div className="flex-1 min-w-0 pr-2 pointer-events-none select-none flex flex-col justify-center py-0.5">
        <div className="flex items-center gap-2 flex-wrap mb-0.5">
          <h3 className={`text-[13px] sm:text-[13.5px] font-black uppercase tracking-tight leading-normal transition-colors theme-card-title ${isSelected ? 'text-indigo-300' : ''}`}>
            {title}
          </h3>

          {/* Real-time State Badge for Unambiguous Clarity */}
          {statusBadge && (
            <span className={`px-2 py-0.5 rounded-md font-mono text-[9px] font-extrabold flex items-center gap-1 border transition-all ${
              isOn
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm shadow-emerald-500/10'
                : 'bg-slate-700/40 text-slate-400 border-slate-600/40'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${isOn ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
              <span>{isOn ? (onLabel || '적용 (ON)') : (offLabel || '해제 (OFF)')}</span>
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center shrink-0 ml-2" onClick={(e) => e.stopPropagation()}>
        {isHelpMode && helpKey && onShowHelp && (
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onShowHelp(helpKey, title, description);
            }}
            className="p-1.5 mr-2 bg-blue-600/20 border border-blue-500/40 rounded-lg text-blue-400 hover:bg-blue-600 hover:text-white transition-all animate-in fade-in zoom-in duration-300 cursor-pointer"
            title="Technical Guide"
          >
            <SYSTEM_ICONS.Question className="w-3.5 h-3.5" />
          </button>
        )}

        {/* High-Clarity 2-State Switch Button */}
        <button
          type="button"
          onClick={() => !isLoading && !isBlockedByWinpe && onToggle(!isOn)}
          disabled={isLoading || isBlockedByWinpe}
          aria-label={`${title} toggle`}
          className={`relative inline-flex h-6 w-12 shrink-0 cursor-pointer rounded-full border-2 transition-all duration-300 ease-in-out focus:outline-none shadow-inner ${
            isOn ? 'bg-emerald-600 border-emerald-400' : 'bg-slate-700 border-slate-600'
          } ${(isLoading || isBlockedByWinpe) ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105 active:scale-95'}`}
        >
          {/* Subtle Direction Text in Track */}
          <span
            className={`absolute top-0.5 text-[8px] font-black uppercase tracking-tighter select-none transition-opacity duration-200 ${
              isOn ? 'left-1.5 text-emerald-100 opacity-90' : 'right-1.5 text-slate-300 opacity-80'
            }`}
          >
            {isOn ? 'ON' : 'OFF'}
          </span>

          <span
            aria-hidden="true"
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition-transform duration-300 ease-in-out mt-[2px] ${
              isOn ? 'translate-x-6' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>
      
      {isSelected && (
        <div className="absolute -top-2 -right-2 bg-indigo-500 text-white p-1 rounded-full shadow-lg border-2 border-slate-900 animate-in zoom-in duration-200 z-20">
           <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} d="M5 13l4 4L19 7" />
           </svg>
        </div>
      )}

      {renderSync && <SyncOverlay isVisible={isSyncing} message="Syncing" />}
    </div>
  );
};

export default ToggleCard;
