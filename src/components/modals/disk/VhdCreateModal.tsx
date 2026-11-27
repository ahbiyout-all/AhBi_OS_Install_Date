import React, { useState } from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';

interface VhdCreateModalProps {
  lang: Language;
  onClose: () => void;
  onCreate: (options: { sizeGB: number; type: 'fixed' | 'expandable'; format: boolean; label: string; fileType: 'vhd' | 'vhdx' }) => void;
  isExecuting: boolean;
}

const VhdCreateModal: React.FC<VhdCreateModalProps> = ({
  lang,
  onClose,
  onCreate,
  isExecuting,
}) => {
  const [options, setOptions] = useState<{
    sizeGB: number;
    type: 'fixed' | 'expandable';
    format: boolean;
    label: string;
    fileType: 'vhd' | 'vhdx';
  }>({
    sizeGB: 50,
    type: 'expandable',
    format: true,
    label: 'VHD',
    fileType: 'vhdx'
  });

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
      <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600 rounded-xl">
            <SYSTEM_ICONS.HardDrive className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-white tracking-tight text-lg">
              {lang === 'KO' ? '가상 디스크 (VHD/VHDX) 생성' : 'Create Virtual Disk (VHD/VHDX)'}
            </h3>
            <p className="text-[11px] text-slate-400">
              {lang === 'KO' ? '새 가상 디스크의 속성을 구성합니다.' : 'Configure properties for the new virtual disk.'}
            </p>
          </div>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
          <SYSTEM_ICONS.Close className="w-5 h-5" />
        </button>
      </div>
      
      <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar flex-1 min-h-0">
        <div className="space-y-4">
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-300 uppercase tracking-widest">
              {lang === 'KO' ? '크기 (GB)' : 'Size (GB)'}
            </label>
            <div className="flex items-center gap-2">
              <input 
                type="number" 
                value={options.sizeGB}
                min={1}
                max={2048}
                onChange={(e) => setOptions({ ...options, sizeGB: parseInt(e.target.value) || 50 })}
                className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-white focus:outline-none focus:border-indigo-500 transition-colors w-full"
              />
              <span className="text-slate-400 font-bold px-2">GB</span>
            </div>
          </div>

          <div className="flex flex-col gap-1 mt-4">
            <label className="text-[11px] font-bold text-slate-300 uppercase tracking-widest">
              {lang === 'KO' ? '포맷 방식' : 'Disk Format'}
            </label>
            <div className="flex gap-2">
              {(['vhdx', 'vhd'] as const).map((ft) => (
                <button
                  key={ft}
                  onClick={() => setOptions({ ...options, fileType: ft })}
                  className={`flex-1 py-2 rounded-lg text-[12px] font-bold transition-all border ${
                    options.fileType === ft
                      ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.15)]'
                      : 'bg-slate-950 border-white/5 text-slate-400 hover:bg-slate-800 hover:border-white/20'
                  }`}
                >
                  {ft.toUpperCase()}
                </button>
              ))}
            </div>
            {options.fileType === 'vhdx' && (
              <span className="text-[10px] text-slate-500 mt-1">
                {lang === 'KO' ? '최신 방식, 손상 복구가 뛰어나고 더 큰 용량 지원' : 'Modern format, better resilience to power failure and supports larger sizes.'}
              </span>
            )}
            {options.fileType === 'vhd' && (
              <span className="text-[10px] text-slate-500 mt-1">
                {lang === 'KO' ? '레거시 환경을 위한 이전 버전 호환 포맷' : 'Legacy format for backwards compatibility with older operating systems.'}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1 mt-4">
            <label className="text-[11px] font-bold text-slate-300 uppercase tracking-widest">
              {lang === 'KO' ? '디스크 유형' : 'Disk Type'}
            </label>
            <div className="flex gap-2">
              {(['expandable', 'fixed'] as const).map((type) => (
                <button
                  key={type}
                  onClick={() => setOptions({ ...options, type: type })}
                  className={`flex-1 py-2 rounded-lg text-[12px] font-bold transition-all border ${
                    options.type === type
                      ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.15)]'
                      : 'bg-slate-950 border-white/5 text-slate-400 hover:bg-slate-800 hover:border-white/20'
                  }`}
                >
                  {type === 'expandable' ? (lang === 'KO' ? '동적 확장' : 'Dynamically Expanding') : (lang === 'KO' ? '고정 크기' : 'Fixed Size')}
                </button>
              ))}
            </div>
            {options.type === 'expandable' ? (
              <span className="text-[10px] text-slate-500 mt-1">
                {lang === 'KO' ? '데이터가 채워질 때 디스크 파일 크기가 커짐 (공간 절약형)' : 'The disk file grows as data is written (saves space).'}
              </span>
            ) : (
               <span className="text-[10px] text-slate-500 mt-1">
                  {lang === 'KO' ? '디스크 공간을 즉시 할당 (성능 향상, 생성 시간 김)' : 'Allocates all disk space immediately (better performance, slower creation).'}
               </span>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-white/5 space-y-4">
            <label className="flex items-center gap-3 cursor-pointer group">
              <div className="relative flex items-center">
                <input 
                  type="checkbox" 
                  className="peer sr-only"
                  checked={options.format}
                  onChange={(e) => setOptions({ ...options, format: e.target.checked })}
                />
                <div className="w-6 h-6 rounded-md border-2 border-slate-600 peer-checked:bg-indigo-500 peer-checked:border-indigo-500 transition-all flex items-center justify-center">
                  <SYSTEM_ICONS.Check className="w-4 h-4 text-white opacity-0 peer-checked:opacity-100 transition-opacity" />
                </div>
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-bold text-white group-hover:text-indigo-400 transition-colors">
                  {lang === 'KO' ? '자동 포맷 및 마운트' : 'Auto Format and Mount'}
                </span>
                <span className="text-[10px] text-slate-500">
                  {lang === 'KO' ? '생성 후 즉시 파티션을 만들고 NTFS로 포맷합니다.' : 'Immediately create a partition and format as NTFS.'}
                </span>
              </div>
            </label>

            {options.format && (
               <div className="flex flex-col gap-1 pl-9 animate-in slide-in-from-top-2 duration-300">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                     {lang === 'KO' ? '볼륨 레이블 명' : 'Volume Label Name'}
                  </label>
                  <input 
                     type="text" 
                     value={options.label}
                     onChange={(e) => setOptions({ ...options, label: e.target.value })}
                     className="bg-slate-950/50 border border-slate-800 rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-indigo-500 transition-colors w-full text-[12px]"
                  />
               </div>
            )}
          </div>
        </div>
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
          onClick={() => onCreate(options)}
          disabled={isExecuting || options.sizeGB < 1}
          className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-indigo-500/20 transition-all active:scale-95 disabled:opacity-50"
        >
          {isExecuting ? (lang === 'KO' ? '생성 중...' : 'Creating...') : (lang === 'KO' ? '생성 시작' : 'Start Creation')}
        </button>
      </div>
    </div>
  );
};

export default VhdCreateModal;
