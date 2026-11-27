import React from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';

interface FormatPartitionModalProps {
  lang: Language;
  onClose: () => void;
  onExecute: (params: { disk: number; part: number; fsType: string; volumeLabel: string }) => void;
  disks: any[];
  isExecuting: boolean;
  initialParams: {
    disk: number;
    part: number;
    currentLabel?: string;
  };
}

const DEFAULT_FORMAT_PARAMS = {
  disk: 0,
  part: 1,
  currentLabel: 'LocalDisk'
};

const FormatPartitionModal: React.FC<FormatPartitionModalProps> = ({
  lang,
  onClose,
  onExecute,
  disks = [],
  isExecuting,
  initialParams
}) => {
  const safeParams = initialParams || DEFAULT_FORMAT_PARAMS;
  const [fsType, setFsType] = React.useState('NTFS');
  const [volumeLabel, setVolumeLabel] = React.useState(safeParams.currentLabel || 'LocalDisk');
  const [agreeFormat, setAgreeFormat] = React.useState(false);

  const selectedDisk = (disks || []).find(d => d.Number === safeParams.disk);
  const partitions = selectedDisk?.partitions || [];
  const diskSizeRaw = selectedDisk?.Size || 0;

  const handleFormat = () => {
    if (!agreeFormat) return;
    onExecute({
      disk: initialParams.disk,
      part: initialParams.part,
      fsType,
      volumeLabel
    });
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden animate-in fade-in zoom-in-95 duration-300">
      <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-amber-600 rounded-xl text-white">
            <SYSTEM_ICONS.Activity className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-[12px] font-black text-white uppercase tracking-widest">
              {lang === 'KO' ? '파티션 포맷 (빠른 포맷)' : 'Quick Format Partition'}
            </h3>
            <p className="text-[9px] text-amber-400 font-bold uppercase tracking-tight">INITIALIZE COMPACT FILESYSTEM</p>
          </div>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
          <SYSTEM_ICONS.Close className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar flex-1 min-h-0">
        {/* Topology Preview Map */}
        {selectedDisk && (
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
              {lang === 'KO' ? '대상 디스크 및 파티션 (탐색기 형식)' : 'Target Disk & Partition (Explorer Style)'}
            </label>
            <div className="bg-slate-950/40 border border-white/5 p-3 rounded-2xl space-y-3">
              <div className="flex h-12 bg-slate-950 rounded-xl overflow-hidden border border-white/5 p-1 gap-1">
                {partitions.map((part: any, idx: number) => {
                  const isCurrentTarget = part.PartitionNumber === initialParams.part;
                  const percent = diskSizeRaw > 0 ? ((part.Size || 0) / diskSizeRaw) * 100 : 0;
                  
                  let bgClass = "bg-blue-500/10 text-blue-400 border-blue-500/20";
                  if (part.Type === 'System' || part.Type === 'EFI') {
                    bgClass = "bg-emerald-500/10 text-emerald-400 border-emerald-500/10";
                  } else if (part.Type === 'Recovery') {
                    bgClass = "bg-amber-500/10 text-amber-400 border-amber-500/10";
                  } else if (part.Type === 'Reserved' || part.Type === 'MSR') {
                    bgClass = "bg-slate-500/10 text-slate-500 border-white/5";
                  }

                  if (isCurrentTarget) {
                    bgClass = "bg-amber-500/20 text-amber-300 border-amber-500/50 ring-2 ring-amber-500/30 scale-[1.02] shadow-[0_0_15px_rgba(245,158,11,0.15)]";
                  }

                  return (
                    <div
                      key={idx}
                      style={{ flex: `${Math.max(percent, 2)} 1 0%` }}
                      className={`h-full border rounded-lg flex flex-col justify-center items-center px-1 min-w-[35px] leading-none transition-all duration-300 ${bgClass}`}
                    >
                      <span className="text-[9px] font-black tracking-tight truncate w-full text-center">
                        {part.DriveLetter ? `${part.DriveLetter}:` : `#${part.PartitionNumber}`}
                        {isCurrentTarget && " *"}
                      </span>
                      <span className="text-[8px] opacity-80 font-mono mt-0.5">
                        {(part.Size / (1024**3)).toFixed(1)}G
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-[9px] text-slate-500 font-bold">
                <span>Disk {selectedDisk.Number} • {selectedDisk.FriendlyName}</span>
                <span className="text-amber-400 font-bold">
                  {lang === 'KO' ? `포맷 대상: 파티션 #${initialParams.part}` : `Target: Partition #${initialParams.part}`}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Inputs */}
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">
              {lang === 'KO' ? '파일 시스템 종류' : 'File System Type'}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {['NTFS', 'FAT32', 'exFAT'].map(fs => (
                <button
                  key={fs}
                  type="button"
                  onClick={() => setFsType(fs)}
                  className={`py-2 px-3 text-[10px] rounded-xl font-bold border transition-all ${
                    fsType === fs 
                      ? 'bg-amber-500/10 text-amber-400 border-amber-500/30 ring-1 ring-amber-400/20' 
                      : 'bg-slate-800 text-slate-400 border-white/5 hover:text-white'
                  }`}
                >
                  {fs}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">
              {lang === 'KO' ? '볼륨 레이블 (디스크 이름)' : 'Volume Label (Disk Name)'}
            </label>
            <div className="relative">
              <input 
                type="text"
                placeholder="LocalDisk"
                value={volumeLabel}
                onChange={(e) => setVolumeLabel(e.target.value)}
                className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-2.5 text-[11px] text-white focus:outline-none focus:ring-2 focus:ring-amber-500/50 transition-all font-bold"
              />
              <SYSTEM_ICONS.Sparkles className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-amber-500/5 border border-amber-500/10 space-y-3">
            <p className="text-[10px] text-amber-300 font-bold leading-relaxed">
              {lang === 'KO'
                ? '⚠️ 경고: 빠른 포맷 수행 시 이 파티션의 모든 등록 데이터가 완전히 삭제(초기화)됩니다. 백업 상태를 반드시 미리 확인해 주십시오.'
                : '⚠️ Warning: Performing quick format will erase all files on this partition. Ensure your backups are updated block-side.'}
            </p>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input 
                type="checkbox"
                checked={agreeFormat}
                onChange={(e) => setAgreeFormat(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-white/10 accent-amber-500 text-slate-900 cursor-pointer"
              />
              <span className="text-[10px] text-slate-300 font-black cursor-pointer uppercase">
                {lang === 'KO' ? '위 파티션 내용 비움 및 정리에 동의합니다.' : 'I confirm and agree to erase the target partition.'}
              </span>
            </label>
          </div>
        </div>
      </div>

      <div className="p-6 border-t border-white/5 bg-slate-800/30 flex gap-3 mt-auto shrink-0">
        <button 
          onClick={onClose}
          disabled={isExecuting}
          className="flex-1 py-3 bg-white/5 hover:bg-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest text-slate-400 transition-colors"
        >
          {lang === 'KO' ? '취소' : 'Cancel'}
        </button>
        <button 
          onClick={handleFormat}
          disabled={isExecuting || !agreeFormat}
          className="flex-1 py-3 bg-amber-600 hover:bg-amber-500 disabled:opacity-30 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-amber-500/20 transition-all active:scale-95"
        >
          {isExecuting ? (lang === 'KO' ? '처리 중...' : 'Formatting...') : (lang === 'KO' ? '스마트 포맷 실행' : 'Format Volume Now')}
        </button>
      </div>
    </div>
  );
};

export default FormatPartitionModal;
