
import React from 'react';
import { SYSTEM_ICONS, I18N } from '@/constants';
import { Language } from '@/types';

interface ResizePartitionModalProps {
  lang: Language;
  onClose: () => void;
  onExecute: (params: { disk: number; part: number; action: 'extend' | 'shrink'; sizeMB: number }) => void;
  isExecuting: boolean;
  initialParams: {
    disk: number;
    part: number;
    action: 'extend' | 'shrink';
    sizeMB: number;
    maxShrinkMB: number;
    maxExtendMB: number;
    currentSizeMB: number;
  };
  disks?: any[];
}

const DEFAULT_RESIZE_PARAMS = {
  disk: 0,
  part: 1,
  action: 'extend' as const,
  sizeMB: 1024,
  maxShrinkMB: 1024,
  maxExtendMB: 1024,
  currentSizeMB: 10240
};

const ResizePartitionModal: React.FC<ResizePartitionModalProps> = ({
  lang,
  onClose,
  onExecute,
  isExecuting,
  initialParams,
  disks = []
}) => {
  const [params, setParams] = React.useState(initialParams || DEFAULT_RESIZE_PARAMS);
  const t = I18N[lang];

  const selectedDisk = (disks || []).find(d => d.Number === (params?.disk ?? 0));
  const partitions = selectedDisk?.partitions || [];
  const diskSizeRaw = selectedDisk?.Size || 0;

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden animate-in fade-in zoom-in-95 duration-300">
      <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600 rounded-xl">
            <SYSTEM_ICONS.Refresh className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <h3 className="text-[14px] font-black text-white uppercase tracking-widest">{t.disk.resizePartition}</h3>
              <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded text-[8px] font-black text-emerald-400 uppercase tracking-tighter">SAFE MODE</span>
            </div>
            <p className="text-[10px] text-slate-400 uppercase tracking-tighter">Disk {params.disk} • Partition {params.part}</p>
          </div>
        </div>
        <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-lg transition-colors">
          <SYSTEM_ICONS.Close className="w-5 h-5 text-slate-400" />
        </button>
      </div>
      
      <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar flex-1 min-h-0">
        <div className="flex bg-slate-800/5 p-1 rounded-xl border border-white/5">
          <button 
            onClick={() => setParams({...params, action: 'shrink', sizeMB: 0})}
            className={`flex-1 py-2 text-[11px] font-bold uppercase tracking-widest rounded-lg transition-all ${params.action === 'shrink' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
          >
            Shrink
          </button>
          <button 
            onClick={() => setParams({...params, action: 'extend', sizeMB: 0})}
            disabled={params.maxExtendMB <= 0}
            className={`flex-1 py-2 text-[11px] font-bold uppercase tracking-widest rounded-lg transition-all ${params.action === 'extend' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'} disabled:opacity-30 disabled:cursor-not-allowed`}
          >
            Extend
          </button>
        </div>

        {selectedDisk && (
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
              {lang === 'KO' ? '디스크 파티션 구조 및 변경 미리보기 (탐색기 형식)' : 'Disk Topology & Live Change Preview (Explorer Style)'}
            </label>
            <div className="bg-slate-950/40 border border-white/5 p-3 rounded-2xl space-y-3">
              <div className="flex h-12 bg-slate-950 rounded-xl overflow-hidden border border-white/5 p-1 gap-1">
                {partitions.map((part: any, idx: number) => {
                  const isCurrentTarget = part.PartitionNumber === params.part;
                  const percent = diskSizeRaw > 0 ? ((part.Size || 0) / diskSizeRaw) * 100 : 0;
                  
                  const proposedMB = params.action === 'shrink' 
                    ? params.currentSizeMB - params.sizeMB 
                    : params.currentSizeMB + params.sizeMB;
                  const displaySizeText = isCurrentTarget 
                    ? `${(proposedMB / 1024).toFixed(1)}G`
                    : `${(part.Size / (1024**3)).toFixed(1)}G`;
                  
                  let bgClass = "bg-blue-500/10 text-blue-400 border-blue-500/20";
                  if (part.Type === 'System' || part.Type === 'EFI') {
                    bgClass = "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
                  } else if (part.Type === 'Recovery') {
                    bgClass = "bg-amber-500/10 text-amber-400 border-amber-500/20";
                  } else if (part.Type === 'Reserved' || part.Type === 'MSR') {
                    bgClass = "bg-slate-500/10 text-slate-500 border-white/5";
                  }

                  if (isCurrentTarget) {
                    bgClass = params.action === 'shrink'
                      ? "bg-rose-500/20 text-rose-400 border-rose-500/50 ring-2 ring-rose-500/30 scale-[1.02] shadow-[0_0_15px_rgba(244,63,94,0.15)]"
                      : "bg-emerald-500/20 text-emerald-400 border-emerald-500/50 ring-2 ring-emerald-500/30 scale-[1.02] shadow-[0_0_15px_rgba(16,185,129,0.15)]";
                  }

                  return (
                    <div
                      key={idx}
                      style={{ flex: `${Math.max(percent, 2)} 1 0%` }}
                      className={`h-full border rounded-lg flex flex-col justify-center items-center px-1 min-w-[35px] leading-none transition-all duration-300 ${bgClass}`}
                      title={`${part.Type} Partition ${isCurrentTarget ? '(Target)' : ''}`}
                    >
                      <span className="text-[9px] font-black tracking-tight truncate w-full text-center">
                        {part.DriveLetter ? `${part.DriveLetter}:` : `#${part.PartitionNumber}`}
                        {isCurrentTarget && " *"}
                      </span>
                      <span className="text-[8px] opacity-85 font-mono mt-0.5">
                        {displaySizeText}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-[9px] text-slate-500 font-bold">
                <span>Disk {selectedDisk.Number} • {selectedDisk.FriendlyName}</span>
                {params.sizeMB > 0 && (
                  <span className={params.action === 'shrink' ? 'text-rose-400' : 'text-emerald-400'}>
                    {params.action === 'shrink' 
                      ? `${lang === 'KO' ? '크기 축소 중' : 'Shrinking'}: -${params.sizeMB} MB`
                      : `${lang === 'KO' ? '크기 확장 중' : 'Extending'}: +${params.sizeMB} MB`
                    }
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-4">
          <div className="flex justify-between items-end">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              {params.action === 'shrink' ? 'Amount to Shrink (MB)' : 'Amount to Extend (MB)'}
            </label>
            <span className="text-[10px] text-slate-500 font-bold">
              Max: {params.action === 'shrink' ? params.maxShrinkMB : params.maxExtendMB} MB
            </span>
          </div>
          
          <input 
            type="range" 
            min="0" 
            max={params.action === 'shrink' ? params.maxShrinkMB : params.maxExtendMB} 
            value={params.sizeMB}
            onChange={(e) => setParams({...params, sizeMB: parseInt(e.target.value)})}
            className="w-full accent-indigo-500 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer"
          />
          
          <input 
            type="number" 
            value={params.sizeMB}
            onChange={(e) => {
              const val = parseInt(e.target.value) || 0;
              const max = params.action === 'shrink' ? params.maxShrinkMB : params.maxExtendMB;
              setParams({...params, sizeMB: Math.min(Math.max(0, val), max)});
            }}
            className="w-full bg-slate-950 border border-white/10 rounded-xl px-4 py-3 text-white text-[14px] font-mono focus:outline-none focus:border-indigo-500 transition-colors"
          />
        </div>

        <div className="bg-slate-950/50 rounded-xl p-4 border border-white/5">
          <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
            <span>Current Size</span>
            <span>New Size</span>
          </div>
          <div className="flex justify-between text-[14px] font-black text-white">
            <span>{params.currentSizeMB} MB</span>
            <span className={params.action === 'shrink' ? 'text-rose-400' : 'text-emerald-400'}>
              {params.action === 'shrink' 
                ? params.currentSizeMB - params.sizeMB 
                : params.currentSizeMB + params.sizeMB} MB
            </span>
          </div>
        </div>
      </div>

      <div className="p-6 border-t border-white/5 bg-slate-800/30 flex justify-end gap-3 mt-auto shrink-0">
        <button 
          onClick={onClose}
          disabled={isExecuting}
          className="px-6 py-2.5 text-[11px] font-bold text-slate-400 hover:text-white uppercase tracking-widest transition-colors disabled:opacity-30"
        >
          {t.cancel}
        </button>
        <button 
          onClick={() => onExecute(params)}
          disabled={params.sizeMB <= 0 || isExecuting}
          className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black uppercase tracking-widest rounded-xl shadow-xl shadow-indigo-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isExecuting ? (lang === 'KO' ? '처리 중...' : 'Resizing...') : 'Apply'}
        </button>
      </div>
    </div>
  );
};

export default ResizePartitionModal;
