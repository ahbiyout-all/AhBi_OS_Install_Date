
import React from 'react';
import { SYSTEM_ICONS, I18N } from '@/constants';
import { Language } from '@/types';

interface CreatePartitionModalProps {
  lang: Language;
  onClose: () => void;
  onExecute: (params: { disk: number; size: string; type: string; markActive?: boolean }) => void;
  disks: any[];
  isExecuting: boolean;
  initialParams: { disk: number; size: string; type: string };
}

const DEFAULT_CREATE_PARAMS = {
  disk: 0,
  size: 'MAX',
  type: 'Primary'
};

const CreatePartitionModal: React.FC<CreatePartitionModalProps> = ({
  lang,
  onClose,
  onExecute,
  disks = [],
  isExecuting,
  initialParams
}) => {
  const [params, setParams] = React.useState({ ...(initialParams || DEFAULT_CREATE_PARAMS), markActive: false });
  const t = I18N[lang];

  const selectedDisk = (disks || []).find(d => d.Number === (params?.disk ?? 0));
  const isMBR = selectedDisk?.PartitionStyle === 'MBR';

  // Compute unallocated space
  const partitions = selectedDisk?.partitions || [];
  const totalUsedRaw = partitions.reduce((acc: number, p: any) => acc + (p.Size || 0), 0) || 0;
  const diskSizeRaw = selectedDisk?.Size || 0;
  const unallocatedRaw = Math.max(0, diskSizeRaw - totalUsedRaw);
  const unallocatedMB = Math.floor(unallocatedRaw / (1024 * 1024));
  const unallocatedGB = (unallocatedRaw / (1024 ** 3)).toFixed(1);

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden animate-in fade-in zoom-in-95 duration-300">
      <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-600 rounded-xl">
            <SYSTEM_ICONS.Plus className="w-5 h-5 text-white" />
          </div>
          <h3 className="text-[12px] font-black text-white uppercase tracking-widest">{t.disk.createPartition}</h3>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
          <SYSTEM_ICONS.Close className="w-5 h-5" />
        </button>
      </div>
      
      <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar flex-1 min-h-0">
        <div className="space-y-2">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{t.disk.selectDisk}</label>
          <select 
            value={params.disk}
            onChange={(e) => setParams({...params, disk: parseInt(e.target.value)})}
            className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-2.5 text-[11px] text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all cursor-pointer font-bold"
          >
            {disks.map(d => (
              <option key={d.Number} value={d.Number}>Disk {d.Number} - {d.FriendlyName} ({(d.Size / (1024**3)).toFixed(1)} GB)</option>
            ))}
          </select>
        </div>

        {selectedDisk && (
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
              {lang === 'KO' ? '선택된 디스크 파티션 배치도 (탐색기 형식)' : 'Selected Disk Partition Map (Explorer Style)'}
            </label>
            <div className="bg-slate-950/40 border border-white/5 p-3 rounded-2xl space-y-3">
              <div className="flex h-12 bg-slate-950 rounded-xl overflow-hidden border border-white/5 p-1 gap-1">
                {partitions.map((part: any, idx: number) => {
                  const percent = diskSizeRaw > 0 ? ((part.Size || 0) / diskSizeRaw) * 100 : 0;
                  
                  let bgClass = "bg-blue-500/10 text-blue-400 border-blue-500/20";
                  if (part.Type === 'System' || part.Type === 'EFI') {
                    bgClass = "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
                  } else if (part.Type === 'Recovery') {
                    bgClass = "bg-amber-500/10 text-amber-400 border-amber-500/20";
                  } else if (part.Type === 'Reserved' || part.Type === 'MSR') {
                    bgClass = "bg-slate-500/10 text-slate-500 border-white/5";
                  }

                  return (
                    <div
                      key={idx}
                      style={{ flex: `${Math.max(percent, 2)} 1 0%` }}
                      className={`h-full border rounded-lg flex flex-col justify-center items-center px-1 min-w-[30px] leading-none ${bgClass}`}
                      title={`${part.Type} Partition: ${(part.Size / (1024**3)).toFixed(1)} GB`}
                    >
                      <span className="text-[9px] font-black tracking-tight truncate w-full text-center">
                        {part.DriveLetter ? `${part.DriveLetter}:` : `#${part.PartitionNumber}`}
                      </span>
                      <span className="text-[8px] opacity-60 font-mono mt-0.5">
                        {(part.Size / (1024**3)).toFixed(1)}G
                      </span>
                    </div>
                  );
                })}

                {unallocatedRaw > 1024 * 1024 * 10 && (
                  <div
                    style={{ flex: `${(unallocatedRaw / diskSizeRaw) * 100} 1 0%` }}
                    className="h-full border border-dashed border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10 transition-colors rounded-lg flex flex-col justify-center items-center px-1 cursor-pointer"
                    onClick={() => setParams({ ...params, size: String(unallocatedMB) })}
                    title={`Unallocated Space: ${unallocatedGB} GB (Click to select Max)`}
                  >
                    <span className="text-[9px] font-black text-emerald-400 animate-pulse tracking-tight truncate">
                      {lang === 'KO' ? '미할당 영역' : 'Unallocated'}
                    </span>
                    <span className="text-[8px] font-mono text-emerald-500/80 mt-0.5">
                      {unallocatedGB} GB
                    </span>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between text-[9px] text-slate-500 font-bold">
                <span>{lang === 'KO' ? '디스크 전체 크기' : 'Total Capacity'}: {(diskSizeRaw / (1024**3)).toFixed(1)} GB</span>
                <span className="text-emerald-400 font-black">{lang === 'KO' ? '여유 미할당 공간' : 'Free Space'}: {unallocatedGB} GB</span>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{t.disk.partitionType}</label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'primary', label: t.disk.primary },
              { id: 'logical', label: t.disk.logical },
              { id: 'extended', label: t.disk.extended },
              { id: 'efi', label: t.disk.efi },
              { id: 'msr', label: t.disk.msr },
              { id: 'recovery', label: t.disk.recovery }
            ].map(type => (
              <button
                key={type.id}
                onClick={() => setParams({...params, type: type.id})}
                className={`py-2 px-3 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all border ${
                  params.type === type.id 
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-lg shadow-emerald-500/20' 
                    : 'bg-slate-800 border-white/5 text-slate-400 hover:border-white/20'
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-end">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
              {t.disk.enterSize} ({lang === 'KO' ? '비워둠 = 최대 크기' : 'Empty = Maximum Size'})
            </label>
            <span className="text-[9px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
              {lang === 'KO' ? '지정 크기' : 'Allocated'}: {params.size ? `${(parseInt(params.size) / 1024).toFixed(1)} GB` : `${unallocatedGB} GB (MAX)`}
            </span>
          </div>
          
          <div className="relative">
            <input 
              type="number"
              placeholder={lang === 'KO' ? `기본값: 최대 (${unallocatedMB} MB)` : `Default: Max (${unallocatedMB} MB)`}
              value={params.size}
              onChange={(e) => setParams({...params, size: e.target.value})}
              className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-2.5 text-[11px] text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all pl-10 pr-20 font-mono"
            />
            <SYSTEM_ICONS.Activity className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <span className="text-[10px] text-slate-400 font-mono font-bold mr-1">MB</span>
              <button
                type="button"
                onClick={() => setParams({ ...params, size: String(unallocatedMB) })}
                className="px-2 py-1 bg-white/5 hover:bg-white/10 border border-white/5 rounded text-[8px] font-bold text-white transition-colors"
              >
                MAX
              </button>
            </div>
          </div>

          {unallocatedMB > 0 && (
            <div className="space-y-1 bg-slate-950/20 p-3 rounded-2xl border border-white/5">
              <input 
                type="range" 
                min="100" 
                max={unallocatedMB} 
                step="50"
                value={params.size ? parseInt(params.size) : unallocatedMB}
                onChange={(e) => setParams({...params, size: e.target.value})}
                className="w-full accent-emerald-500 cursor-pointer h-1 bg-slate-800 rounded-lg appearance-none"
              />
              <div className="flex justify-between text-[8px] font-mono text-slate-500">
                <span>100 MB</span>
                <span>{Math.floor(unallocatedMB / 2)} MB</span>
                <span>{unallocatedMB} MB (MAX)</span>
              </div>
            </div>
          )}
        </div>

        {isMBR && (params.type === 'primary') && (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-start gap-3 mt-2 animate-in slide-in-from-bottom-2 duration-300">
            <input
              type="checkbox"
              id="chkMarkActive"
              checked={params.markActive}
              onChange={(e) => setParams({ ...params, markActive: e.target.checked })}
              className="mt-1 h-4 w-4 rounded border-white/10 text-emerald-600 focus:ring-emerald-500/50 focus:ring-2 bg-slate-800 cursor-pointer"
            />
            <div className="flex flex-col">
              <label htmlFor="chkMarkActive" className="text-[11px] font-black text-emerald-400 tracking-wide cursor-pointer select-none">
                {lang === 'KO' ? '부팅 가능하도록 활성 파티션으로 지정 (Active)' : 'Mark Partition as Active (Bootable)'}
              </label>
              <span className="text-[10px] text-slate-400 font-medium tracking-tight mt-1">
                {lang === 'KO' 
                  ? 'MBR 디스크에서 주 파티션(Primary)을 포맷과 동시에 BIOS에서 부팅 가능한 활성 파티션으로 로드합니다.' 
                  : 'Allows BIOS booting by marking this primary partition as active during creation.'}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="p-6 border-t border-white/5 bg-slate-800/30 flex gap-3 mt-auto shrink-0">
        <button 
          onClick={onClose}
          disabled={isExecuting}
          className="flex-1 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest text-slate-400 hover:bg-white/5 transition-colors disabled:opacity-30"
        >
          {lang === 'KO' ? '취소' : 'Cancel'}
        </button>
        <button 
          onClick={() => onExecute(params)}
          disabled={isExecuting}
          className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-emerald-500/20 transition-all active:scale-95 disabled:opacity-50"
        >
          {isExecuting ? (lang === 'KO' ? '처리 중...' : 'Creating...') : (lang === 'KO' ? '파티션 생성' : 'Create Partition')}
        </button>
      </div>
    </div>
  );
};

export default CreatePartitionModal;
