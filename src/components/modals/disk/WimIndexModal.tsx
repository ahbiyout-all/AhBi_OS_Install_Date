
import React from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';

interface WimIndexModalProps {
  lang: Language;
  onClose: () => void;
  onSelect: (index: string) => void;
  indices: any[];
  isExecuting: boolean;
  selectedIndex: string;
}

const WimIndexModal: React.FC<WimIndexModalProps> = ({
  lang,
  onClose,
  onSelect,
  indices,
  isExecuting,
  selectedIndex: initialSelectedIndex
}) => {
  const [selectedIndex, setSelectedIndex] = React.useState(initialSelectedIndex);

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
      <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-600 rounded-xl">
            <SYSTEM_ICONS.Activity className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <h3 className="text-[12px] font-black text-white uppercase tracking-widest">
                {lang === 'KO' ? 'WIM 에디션 선택' : 'Select WIM Edition'}
              </h3>
              <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded text-[8px] font-black text-emerald-400 uppercase tracking-tighter">SAFE MODE</span>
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
            {lang === 'KO' ? '설치할 에디션을 선택하세요' : 'Select the edition to install'}
          </label>
          <div className="space-y-2 pr-1">
            {indices.map((idx) => (
              <button
                key={idx.Index}
                onClick={() => setSelectedIndex(idx.Index)}
                className={`w-full text-left p-4 rounded-xl border transition-all ${
                  selectedIndex === idx.Index
                    ? 'bg-emerald-600/20 border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.15)]'
                    : 'bg-slate-800/50 border-white/5 hover:border-white/20 hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-[13px] font-bold ${selectedIndex === idx.Index ? 'text-emerald-400' : 'text-white'}`}>
                    {idx.Name || `Index ${idx.Index}`}
                  </span>
                  <span className="text-[10px] font-black text-slate-500 bg-slate-950 px-2 py-1 rounded-md">
                    INDEX {idx.Index}
                  </span>
                </div>
                {idx.Description && (
                  <p className="text-[11px] text-slate-400 line-clamp-2">{idx.Description}</p>
                )}
              </button>
            ))}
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
          onClick={() => onSelect(selectedIndex)}
          disabled={isExecuting}
          className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-emerald-500/20 transition-all active:scale-95 disabled:opacity-50"
        >
          {lang === 'KO' ? '선택 완료' : 'Select'}
        </button>
      </div>
    </div>
  );
};

export default WimIndexModal;
