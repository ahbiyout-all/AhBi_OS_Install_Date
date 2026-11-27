import React from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';

interface BatchCreateModalProps {
  lang: Language;
  onClose: () => void;
  onExecute: (params: { disk: number; efiSize: string; winSize: string; layoutType: string }) => void;
  disks: any[];
  isExecuting: boolean;
  initialParams: { disk: number; efiSize: string; winSize: string; layoutType: string };
}

const DEFAULT_BATCH_PARAMS = {
  disk: 0,
  efiSize: '300',
  winSize: '100000',
  layoutType: 'standard_uefi'
};

const BatchCreateModal: React.FC<BatchCreateModalProps> = ({
  lang,
  onClose,
  onExecute,
  disks = [],
  isExecuting,
  initialParams
}) => {
  const [params, setParams] = React.useState(initialParams || DEFAULT_BATCH_PARAMS);

  const selectedDisk = (disks || []).find(d => d.Number === (params?.disk ?? 0));
  const partitions = selectedDisk?.partitions || [];
  const diskSizeRaw = selectedDisk?.Size || 0;
  const diskSizeGB = (diskSizeRaw / (1024 ** 3)).toFixed(1);
  const totalDiskMB = Math.floor(diskSizeRaw / (1024 * 1024));

  // Auto-fill or adjust suggestions depending on disk size
  const maxWinMB = Math.max(10240, totalDiskMB - (params?.efiSize ? parseInt(params.efiSize) : 300) - 100);

  // Layout change helper to automatically populate typical optimal values
  const handleLayoutTypeChange = (newLayout: string) => {
    let efi = '300';
    let win = '';
    if (newLayout === 'mbr_legacy') {
      efi = '500'; // System reserved
    }
    setParams({
      ...params,
      layoutType: newLayout,
      efiSize: efi,
      winSize: win
    });
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden animate-in fade-in zoom-in-95 duration-300">
      <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-600 rounded-xl">
            <SYSTEM_ICONS.Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <h3 className="text-[12px] font-black text-white uppercase tracking-widest">
                {lang === 'KO' ? '파티션 일괄 생성' : 'Batch Create Partitions'}
              </h3>
              <span className="px-1.5 py-0.5 bg-purple-500/20 border border-purple-500/30 rounded text-[8px] font-black text-purple-400 uppercase tracking-tighter">BATCH MODE</span>
            </div>
          </div>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
          <SYSTEM_ICONS.Close className="w-5 h-5" />
        </button>
      </div>
      
      <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar flex-1 min-h-0">
        <div className="space-y-2">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
            {lang === 'KO' ? '대상 디스크 선택' : 'Select Disk'}
          </label>
          <select 
            value={params.disk}
            onChange={(e) => setParams({...params, disk: parseInt(e.target.value)})}
            className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-2.5 text-[11px] text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all font-bold cursor-pointer"
          >
            {disks.map(d => (
              <option key={d.Number} value={d.Number}>Disk {d.Number} - {d.FriendlyName} ({(d.Size / (1024**3)).toFixed(1)} GB)</option>
            ))}
          </select>
        </div>

        {/* Current Disk Topology Preview (Explorer Style) */}
        {selectedDisk && (
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
              {lang === 'KO' ? '디스크 현재 파티션 상태 (탐색기 형식)' : 'Current Disk Partition Topology (Explorer Style)'}
            </label>
            <div className="bg-slate-950/40 border border-white/5 p-3 rounded-2xl space-y-3">
              <div className="flex h-12 bg-slate-950 rounded-xl overflow-hidden border border-white/5 p-1 gap-1">
                {partitions.length > 0 ? (
                  partitions.map((part: any, idx: number) => {
                    const percent = diskSizeRaw > 0 ? ((part.Size || 0) / diskSizeRaw) * 100 : 0;
                    
                    let bgClass = "bg-blue-500/10 text-blue-400 border-blue-500/20";
                    if (part.Type === 'System' || part.Type === 'EFI') {
                      bgClass = "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
                    } else if (part.Type === 'Recovery') {
                      bgClass = "bg-amber-500/10 text-amber-400 border-amber-500/20";
                    } else if (part.Type === 'Reserved' || part.Type === 'MSR') {
                      bgClass = "bg-slate-500/10 text-slate-500 border-white/5";
                    }

                    if (part.IsActive && selectedDisk?.PartitionStyle === 'MBR') {
                      bgClass += " ring-1 ring-emerald-500/50 shadow-[inset_0_0_10px_rgba(16,185,129,0.1)]";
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
                  })
                ) : (
                  <div className="w-full h-full flex items-center justify-center border border-dashed border-red-500/20 bg-red-500/5 rounded-lg">
                    <span className="text-[10px] font-black text-red-400 uppercase tracking-tighter">
                      {lang === 'KO' ? '초기화되지 않은 디스크 / 빈 공간' : 'Uninitialized Disk / Entirely Empty'}
                    </span>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between text-[9px] text-slate-500 font-bold">
                <span>Disk {selectedDisk.Number} • {selectedDisk.PartitionStyle || 'RAW'} ({diskSizeGB} GB)</span>
                <span className="text-yellow-400 font-black uppercase tracking-widest text-[8px]">
                  {lang === 'KO' ? '※ 실행 시 파티션 정보가 일괄 초기화됩니다 ※' : '※ Warning: Overwrites all existing partitions ※'}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{lang === 'KO' ? '파티션 레이아웃' : 'Partition Layout'}</label>
          <select 
            value={params.layoutType}
            onChange={(e) => handleLayoutTypeChange(e.target.value)}
            className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-2.5 text-[11px] text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all font-bold cursor-pointer"
          >
            <option value="win11_standard">{lang === 'KO' ? 'Windows 11 표준 UEFI 구조 (GPT)' : 'Windows 11 Standard UEFI Layout (GPT)'}</option>
            <option value="mbr_legacy">{lang === 'KO' ? 'Windows 레거시 MBR 부팅 구조 (Active / BIOS)' : 'Windows Legacy MBR Boot Layout (Active / BIOS)'}</option>
            <option value="custom">{lang === 'KO' ? '사용자 지정' : 'Custom'}</option>
          </select>
          {params.layoutType === 'win11_standard' && (
            <p className="text-[10px] text-purple-400/90 mt-1 leading-relaxed bg-purple-500/5 border border-purple-500/10 p-2.5 rounded-xl font-bold">
              {lang === 'KO' 
                ? 'EFI(300MB) + MSR(16MB) + Windows(나머지) + Recovery(600MB) 구조로 자동 생성되는 최신 표준 GPT 레이아웃입니다.' 
                : 'Modern recommended GPT layout: EFI(300MB) + MSR(16MB) + Windows(Rest) + Recovery(600MB).'}
            </p>
          )}
          {params.layoutType === 'mbr_legacy' && (
            <div className="space-y-1.5 p-3 bg-emerald-500/5 border border-emerald-500/10 rounded-xl">
              <p className="text-[10px] text-emerald-400 font-black tracking-tight leading-relaxed">
                {lang === 'KO'
                  ? 'Windows 레거시 MBR 부팅 구조'
                  : 'Windows Legacy MBR Boot Layout'}
              </p>
              <p className="text-[9.5px] text-slate-400 font-medium leading-relaxed">
                {lang === 'KO'
                  ? '대상 디스크를 MBR로 자동 변환하고 시스템 예약 부트 볼륨(500MB)을 생성하여 「활성(Active)」 플래그를 정렬한 뒤, Windows OS 설치용 주 파티션(나머지 용량 전체)을 구성하는 레거시 부팅 전용 레이아웃입니다.'
                  : 'Auto-converts to MBR, provisions a 500MB System Reserved boot partition with standard Active flag configured, and builds a Primary OS partition for legacy boot configurations.'}
              </p>
            </div>
          )}
        </div>

        {params.layoutType === 'custom' && (
          <div className="space-y-4 border border-white/5 bg-slate-950/20 p-4 rounded-2xl">
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">
                  {lang === 'KO' ? 'EFI 시스템 파티션 크기' : 'EFI Boot Partition Size'}
                </label>
                <span className="text-[10px] font-mono font-bold text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded-md border border-purple-500/20">
                  {params.efiSize || '300'} MB
                </span>
              </div>
              <div className="relative">
                <input 
                  type="number"
                  placeholder="e.g. 300"
                  value={params.efiSize}
                  onChange={(e) => setParams({...params, efiSize: e.target.value})}
                  className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-2.5 text-[11px] text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all pl-10 pr-12 font-mono font-bold"
                />
                <SYSTEM_ICONS.Activity className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] text-slate-500 font-bold font-mono">MB</span>
              </div>
              <input 
                type="range"
                min="100"
                max="2000"
                step="50"
                value={params.efiSize ? parseInt(params.efiSize) : 300}
                onChange={(e) => setParams({...params, efiSize: e.target.value})}
                className="w-full accent-purple-500 cursor-pointer h-1 bg-slate-800 rounded-lg appearance-none"
              />
              <div className="flex justify-between text-[8px] font-mono text-slate-500">
                <span>100 MB</span>
                <span>1000 MB</span>
                <span>2000 MB</span>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-white/5">
              <div className="flex justify-between items-center">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">
                  {lang === 'KO' ? 'Windows OS 볼륨 크기 (비워둠 = 최대)' : 'Windows OS Volume Size (Empty = Max)'}
                </label>
                <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                  {params.winSize ? `${(parseInt(params.winSize) / 1024).toFixed(1)} GB` : `${lang === 'KO' ? '남은 공간 최대' : 'Max Available'}`}
                </span>
              </div>
              <div className="relative">
                <input 
                  type="number"
                  placeholder={lang === 'KO' ? `기본값: 남은 용량 최대 (${maxWinMB} MB)` : `Default: Max remaining (${maxWinMB} MB)`}
                  value={params.winSize}
                  onChange={(e) => setParams({...params, winSize: e.target.value})}
                  className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-2.5 text-[11px] text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all pl-10 pr-20 font-mono font-bold"
                />
                <SYSTEM_ICONS.Activity className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <span className="text-[10px] text-slate-400 font-mono font-bold mr-1">MB</span>
                  <button
                    type="button"
                    onClick={() => setParams({ ...params, winSize: String(maxWinMB) })}
                    className="px-2 py-1 bg-white/5 hover:bg-white/10 border border-white/5 rounded text-[8px] font-bold text-white transition-colors"
                  >
                    MAX
                  </button>
                </div>
              </div>
              {maxWinMB > 10240 && (
                <>
                  <input 
                    type="range"
                    min="10240"
                    max={maxWinMB}
                    step="1024"
                    value={params.winSize ? parseInt(params.winSize) : maxWinMB}
                    onChange={(e) => setParams({...params, winSize: e.target.value})}
                    className="w-full accent-emerald-500 cursor-pointer h-1 bg-slate-800 rounded-lg appearance-none"
                  />
                  <div className="flex justify-between text-[8px] font-mono text-slate-500">
                    <span>10 GB</span>
                    <span>{((maxWinMB / 2) / 1024).toFixed(0)} GB</span>
                    <span>{(maxWinMB / 1024).toFixed(0)} GB (MAX)</span>
                  </div>
                </>
              )}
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
          className="flex-1 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-purple-500/20 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isExecuting ? (lang === 'KO' ? '처리 중...' : 'Processing...') : (lang === 'KO' ? '일괄 생성' : 'Batch Create')}
        </button>
      </div>
    </div>
  );
};

export default BatchCreateModal;
