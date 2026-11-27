import React from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';

interface ChangeLetterModalProps {
  lang: Language;
  onClose: () => void;
  onExecute: (params: { disk: number; part: number; newLetter: string }) => void;
  disks: any[];
  isExecuting: boolean;
  initialParams: {
    disk: number;
    part: number;
    currentLetter?: string;
  };
}

const DEFAULT_CHANGE_LETTER_PARAMS = {
  disk: 0,
  part: 1,
  currentLetter: 'C'
};

const ChangeLetterModal: React.FC<ChangeLetterModalProps> = ({
  lang,
  onClose,
  onExecute,
  disks = [],
  isExecuting,
  initialParams
}) => {
  const safeParams = initialParams || DEFAULT_CHANGE_LETTER_PARAMS;
  const [targetLetter, setTargetLetter] = React.useState(safeParams.currentLetter || 'E');
  const [mountPath, setMountPath] = React.useState('');
  const [mode, setMode] = React.useState<'letter' | 'path' | 'remove'>(
    safeParams.currentLetter ? 'letter' : 'letter'
  );

  const selectedDisk = (disks || []).find(d => d.Number === safeParams.disk);
  const partitions = selectedDisk?.partitions || [];
  const diskSizeRaw = selectedDisk?.Size || 0;

  // Generate available letters (excluding system/active ones already in use on other drives as a general helper, but let them pick all from A-Z)
  const letters = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i)); // A-Z

  const handleApply = () => {
    let finalValue = '';
    if (mode === 'letter') {
      finalValue = targetLetter;
    } else if (mode === 'path') {
      finalValue = mountPath;
    } else {
      finalValue = ''; // Clear/remove
    }
    onExecute({
      disk: initialParams.disk,
      part: initialParams.part,
      newLetter: finalValue
    });
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden animate-in fade-in zoom-in-95 duration-300">
      <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-sky-600 rounded-xl text-white">
            <SYSTEM_ICONS.HardDrive className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-[12px] font-black text-white uppercase tracking-widest">
              {lang === 'KO' ? '드라이브 문자 및 경로 할당' : 'Change Drive Letter & Path'}
            </h3>
            <p className="text-[9px] text-sky-400 font-bold uppercase tracking-tight">MOUNT OR REASSIGN VOLUME</p>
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
                    bgClass = "bg-sky-500/20 text-sky-300 border-sky-500/50 ring-2 ring-sky-500/30 scale-[1.02] shadow-[0_0_15px_rgba(14,165,233,0.15)]";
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
                <span className="text-sky-400 font-bold max-w-[200px] truncate">
                  {lang === 'KO' ? `선택된 파티션: #${initialParams.part}` : `Target: Partition #${initialParams.part}`}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Mode Buttons */}
        <div className="flex bg-slate-950 p-1 rounded-xl border border-white/5">
          <button 
            onClick={() => setMode('letter')}
            className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${mode === 'letter' ? 'bg-sky-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
          >
            {lang === 'KO' ? '문자 할당' : 'Assign Letter'}
          </button>
          <button 
            onClick={() => setMode('path')}
            className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${mode === 'path' ? 'bg-sky-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
          >
            {lang === 'KO' ? '폴더 마운트' : 'Mount to Folder'}
          </button>
          <button 
            onClick={() => setMode('remove')}
            className={`flex-1 py-2 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${mode === 'remove' ? 'bg-rose-600/30 text-rose-300 shadow-lg border border-rose-500/20' : 'text-slate-400 hover:text-white'}`}
          >
            {lang === 'KO' ? '경로 제거' : 'Remove path'}
          </button>
        </div>

        {/* Inputs depending on Mode */}
        <div className="space-y-4">
          {mode === 'letter' && (
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">
                {lang === 'KO' ? '새 드라이브 문자 선택 (A-Z)' : 'Select New Drive Letter'}
              </label>
              <select 
                value={targetLetter}
                onChange={(e) => setTargetLetter(e.target.value)}
                className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-2.5 text-[11px] text-white focus:outline-none focus:ring-2 focus:ring-sky-500/50 transition-all font-bold cursor-pointer"
              >
                {letters.map(l => (
                  <option key={l} value={l}>{l}:</option>
                ))}
              </select>
              <p className="text-[9.5px] text-slate-500 leading-relaxed font-bold">
                {lang === 'KO' 
                  ? '시스템 부팅이나 다른 디바이스와 겹치지 않는 빈 문자를 골라주십시오.' 
                  : 'Specify an unused unique drive letter map point.'}
              </p>
            </div>
          )}

          {mode === 'path' && (
            <div className="space-y-3">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">
                {lang === 'KO' ? '마운트 타겟 비어있는 NTFS 폴더 경로' : 'Mount Target Empty NTFS Directory Path'}
              </label>
              <div className="relative">
                <input 
                  type="text"
                  placeholder="e.g. C:\MNT\DataDrive"
                  value={mountPath}
                  onChange={(e) => setMountPath(e.target.value)}
                  className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-2.5 text-[11px] text-white focus:outline-none focus:ring-2 focus:ring-sky-500/50 transition-all font-mono font-bold"
                />
                <SYSTEM_ICONS.Folder className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              </div>
              <p className="text-[9.5px] text-slate-500 leading-relaxed font-bold">
                {lang === 'KO' 
                  ? '가리키는 타겟 디렉토리가 비어있는 형태의 기존 NTFS 정렬 경로여야 합니다 (부팅 상태 연결 시 폴더 생성 후 파티션을 결합합니다).' 
                  : 'Ensures the folder path link matches a valid blank directory target on an active NTFS base drive.'}
              </p>
            </div>
          )}

          {mode === 'remove' && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 space-y-2">
              <span className="text-[10px] font-black text-rose-400 uppercase tracking-tighter">
                {lang === 'KO' ? '경로 제거 확인사항' : 'Path Removal Confirmation'}
              </span>
              <p className="text-[10px] text-slate-300 leading-relaxed font-bold">
                {lang === 'KO'
                  ? '이 조치는 파티션 데이터를 삭제하지 않습니다. 단지 탐색기나 작업 표시줄 등에서 물리적인 마운팅 링크를 차단 및 은폐합니다.'
                  : 'This does not touch the data contents within the partition block. It only drops local mount paths from listing.'}
              </p>
            </div>
          )}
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
          onClick={handleApply}
          disabled={isExecuting || (mode === 'path' && !mountPath.trim())}
          className="flex-1 py-3 bg-sky-600 hover:bg-sky-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-sky-500/20 transition-all active:scale-95 disabled:opacity-50"
        >
          {isExecuting ? (lang === 'KO' ? '처리 중...' : 'Applying...') : (lang === 'KO' ? '경로 할당 반영' : 'Apply Mount changes')}
        </button>
      </div>
    </div>
  );
};

export default ChangeLetterModal;
