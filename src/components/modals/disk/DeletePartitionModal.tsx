import React from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';

interface DeletePartitionModalProps {
  lang: Language;
  onClose: () => void;
  onExecute: (params: { disk: number; part: number }) => void;
  disks: any[];
  isExecuting: boolean;
  initialParams: {
    disk: number;
    part: number;
  };
}

const DEFAULT_DELETE_PARAMS = {
  disk: 0,
  part: 1
};

const DeletePartitionModal: React.FC<DeletePartitionModalProps> = ({
  lang,
  onClose,
  onExecute,
  disks = [],
  isExecuting,
  initialParams
}) => {
  const safeParams = initialParams || DEFAULT_DELETE_PARAMS;
  const [confirmValue, setConfirmValue] = React.useState('');
  const [agreeDelete, setAgreeDelete] = React.useState(false);

  const selectedDisk = (disks || []).find(d => d.Number === safeParams.disk);
  const partitions = selectedDisk?.partitions || [];
  const diskSizeRaw = selectedDisk?.Size || 0;

  const targetPart = partitions.find((p: any) => p.PartitionNumber === safeParams.part);

  const handleDelete = () => {
    if (!agreeDelete || confirmValue.toUpperCase() !== 'DELETE') return;
    onExecute({
      disk: initialParams.disk,
      part: initialParams.part
    });
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden animate-in fade-in zoom-in-95 duration-300">
      <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-600 rounded-xl text-white">
            <SYSTEM_ICONS.Close className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-[12px] font-black text-white uppercase tracking-widest">
              {lang === 'KO' ? '강제 파티션 삭제 (Override)' : 'Force Delete Partition (Override)'}
            </h3>
            <p className="text-[9px] text-red-400 font-bold uppercase tracking-tight">HIGH RISK • STRUCTURE DECONSTRUCTION</p>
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
              {lang === 'KO' ? '대상 디스크 및 제거 지점 미리보기 (탐색기 형식)' : 'Target Disk & Partition Destruction Zone (Explorer Style)'}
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
                    bgClass = "bg-red-500/20 text-red-400 border-red-500/60 ring-2 ring-red-500/40 scale-[1.02] shadow-[0_0_15px_rgba(239,68,68,0.25)] animate-pulse";
                  }

                  return (
                    <div
                      key={idx}
                      style={{ flex: `${Math.max(percent, 2)} 1 0%` }}
                      className={`h-full border rounded-lg flex flex-col justify-center items-center px-1 min-w-[35px] leading-none transition-all duration-300 ${bgClass}`}
                    >
                      <span className="text-[9px] font-black tracking-tight truncate w-full text-center">
                        {part.DriveLetter ? `${part.DriveLetter}:` : `#${part.PartitionNumber}`}
                        {isCurrentTarget && " ❌"}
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
                <span className="text-red-400 font-black animate-pulse">
                  {lang === 'KO' ? `소멸 예정: 파티션 #${initialParams.part}` : `DESTRUCTED: Partition #${initialParams.part}`}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 space-y-3">
          <div className="flex items-center gap-2 text-red-400 font-black tracking-widest text-[9px]">
            <SYSTEM_ICONS.Close className="w-4 h-4 animate-bounce" />
            <span>CRITICAL WARNING DATA LOSS</span>
          </div>
          <p className="text-[10px] text-slate-300 font-bold leading-relaxed">
            {lang === 'KO'
              ? '지정된 파티션을 물리적으로 완전히 제거하고 빈 공간(Unallocated Space)으로 치환합니다. 시스템 드라이브의 일부 구성요소나 파티션이 소멸하면 윈도우 부팅 불가 상태가 초래될 수 있으므로 극도로 유의해 주십시오.'
              : 'Physically deconstructs and annihilates the highlighted partition slice. Action is completely irreversible.'}
          </p>
        </div>

        {/* TextInput Confirm override */}
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">
              {lang === 'KO' ? '승인 문구 입력 (\'DELETE\' 를 대문자로 기입하십시오)' : 'Confirmation text (Type \'DELETE\' to proceed)'}
            </label>
            <input 
              type="text"
              placeholder="DELETE"
              value={confirmValue}
              onChange={(e) => setConfirmValue(e.target.value)}
              className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-2.5 text-[11px] text-white focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-all font-mono font-bold uppercase tracking-widest text-center"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input 
              type="checkbox"
              checked={agreeDelete}
              onChange={(e) => setAgreeDelete(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-white/10 accent-red-500 text-slate-900 cursor-pointer"
            />
            <span className="text-[10px] text-slate-300 font-black cursor-pointer uppercase">
              {lang === 'KO' ? '고급 강제 삭제 규칙 및 리스크를 감수하겠습니다.' : 'I fully understand and accept all partition destruction risks.'}
            </span>
          </label>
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
          onClick={handleDelete}
          disabled={isExecuting || !agreeDelete || confirmValue !== 'DELETE'}
          className="flex-1 py-3 bg-red-600 hover:bg-red-500 disabled:opacity-30 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-red-500/20 transition-all active:scale-95"
        >
          {isExecuting ? (lang === 'KO' ? '파티션 삭제 중...' : 'Deleting...') : (lang === 'KO' ? '강제 분해 제거' : 'Force Deconstruct')}
        </button>
      </div>
    </div>
  );
};

export default DeletePartitionModal;
