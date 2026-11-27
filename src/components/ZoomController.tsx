import React from 'react';
import { I18N, SYSTEM_ICONS } from '@/constants';
import { ThemeConfig } from '@/types';
import { useAppStore } from '@/store/useAppStore';

interface ZoomControllerProps {
  theme: ThemeConfig;
}

const ZoomController: React.FC<ZoomControllerProps> = ({ theme }) => {
  const { uiScale, setUiScale, lang } = useAppStore();
  const t = I18N[lang];

  const sliderRef = React.useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = React.useState(false);

  const handleSliderMove = React.useCallback((clientX: number) => {
    if (!sliderRef.current) return;
    const rect = sliderRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
    const percentage = x / rect.width;
    const nextScale = Math.round(80 + (percentage * 40)); // 80 to 120
    const snappedScale = Math.round(nextScale / 5) * 5;
    setUiScale(snappedScale);
  }, [setUiScale]);

  React.useEffect(() => {
    if (!isDragging) return;

    const onMouseMove = (e: MouseEvent) => handleSliderMove(e.clientX);
    const onMouseUp = () => setIsDragging(false);

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isDragging, handleSliderMove]);

  return (
    <div className="flex items-center gap-3 bg-slate-900/40 backdrop-blur-xl px-4 py-1.5 rounded-2xl border border-white/10 shadow-2xl no-drag group/zoom relative">
      {/* Decorative pulse effect when scale changes */}
      <div key={uiScale} className="absolute inset-0 rounded-2xl bg-indigo-500/20 animate-ping pointer-events-none opacity-0 group-active/zoom:opacity-50 transition-opacity" style={{ animationDuration: '0.5s' }} />

      <button 
        onClick={() => setUiScale(Math.max(80, uiScale - 5))}
        className="p-1 text-slate-500 hover:text-indigo-400 transition-colors active:scale-90"
        title={lang === 'KO' ? '축소' : 'Zoom Out'}
      >
        <SYSTEM_ICONS.Close className="w-3 h-3" />
      </button>
      
      <div className="flex flex-col items-center min-w-[140px] px-2">
        <div className="flex items-center justify-between w-full mb-1">
          <div className="flex items-center gap-1">
            <SYSTEM_ICONS.Search className="w-2.5 h-2.5 text-slate-500" />
            <span className="text-[7.5px] text-slate-400 font-extrabold uppercase tracking-tighter">{lang === 'KO' ? '화면 배율' : 'UI OFFSET'}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-[10px] font-black tabular-nums transition-all ${uiScale === 100 ? (theme.isLight ? 'text-indigo-600' : 'text-indigo-400') : 'text-white'}`}>
              {uiScale}%
            </span>
          </div>
        </div>

        <div className="relative w-full py-2 flex items-center">
          {/* Ticks */}
          <div className="absolute inset-x-0 h-4 flex justify-between pointer-events-none opacity-20">
            {[80, 90, 100, 110, 120].map(v => (
              <div key={v} className={`h-1.5 w-[1px] ${v === 100 ? 'bg-indigo-400 h-2' : 'bg-slate-500'}`} />
            ))}
          </div>

          <div 
            ref={sliderRef}
            onMouseDown={(e) => {
              setIsDragging(true);
              handleSliderMove(e.clientX);
            }}
            className="w-full h-1 bg-slate-800 rounded-full relative cursor-pointer"
          >
            {/* Range highlight */}
            <div 
              className={`absolute inset-y-0 left-0 bg-gradient-to-r from-indigo-600 to-indigo-400 rounded-full ${isDragging ? '' : 'transition-all duration-300'}`}
              style={{ width: `${((uiScale - 80) / (120 - 80)) * 100}%` }}
            />
            {/* Handle */}
            <div 
              className={`absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full shadow-[0_0_15px_rgba(79,70,229,0.5)] border-2 border-indigo-500 z-20 flex items-center justify-center ${isDragging ? '' : 'transition-all duration-300'}`}
              style={{ left: `calc(${((uiScale - 80) / (120 - 80)) * 100}% - 8px)` }}
            >
              <div className="w-1 h-1 bg-indigo-500 rounded-full" />
            </div>
            
            {/* Shortcut hint that appears above slider */}
            <div className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-slate-950 border border-indigo-500/30 rounded-lg text-[8px] text-indigo-400 whitespace-nowrap opacity-0 group-hover/zoom:opacity-100 transition-all duration-500 translate-y-2 group-hover/zoom:translate-y-0 shadow-2xl pointer-events-none z-[200] font-bold">
               <div className="flex items-center gap-2">
                  <span className="bg-slate-800 px-1 rounded border border-white/10 text-white">Ctrl</span>
                  <span>+</span>
                  <span className="bg-slate-800 px-1 rounded border border-white/10 text-white">Wheel</span>
                  <span className="mx-1">/</span>
                  <span className="bg-slate-800 px-1 rounded border border-white/10 text-white">Ctrl</span>
                  <span>+</span>
                  <span className="bg-slate-800 px-1 rounded border border-white/10 text-white">0</span>
               </div>
            </div>
          </div>
        </div>

        {/* Quick Presets */}
        <div className="flex items-center gap-1 mt-1 w-full justify-between">
           {[80, 100, 120].map(val => (
             <button
               key={val}
               onClick={() => setUiScale(val)}
               className={`text-[7px] font-black px-1.5 py-0.5 rounded transition-all hover:bg-white/10 ${uiScale === val ? 'text-indigo-400' : 'text-slate-600'}`}
             >
               {val === 100 ? `• ${val}%` : `${val}%`}
             </button>
           ))}
        </div>
      </div>

      <button 
        onClick={() => setUiScale(Math.min(120, uiScale + 5))}
        className="p-1 text-slate-500 hover:text-indigo-400 transition-colors active:scale-90"
        title={lang === 'KO' ? '확대' : 'Zoom In'}
      >
        <SYSTEM_ICONS.Bolt className="w-3 h-3" />
      </button>
    </div>
  );
};

export default ZoomController;
