import React, { useState } from 'react';
import { SYSTEM_ICONS, THEMES, AHBIYOUT_LOGO, ThemeId } from '../../constants';
import { Language } from '../../types';

interface HeaderProps {
  theme: any;
  themeId: ThemeId;
  setThemeId: (id: ThemeId) => void;
  lang: Language;
  setLang: (lang: Language) => void;
  t: any;
  editionId: string | null;
  syncIdentity: () => void;
  isTooltipEnabled: boolean;
  setIsTooltipEnabled: (enabled: boolean) => void;
  handleMinimizeApp: () => void;
  handleMaximizeApp: () => void;
  handleQuitApp: () => void;
}

const Header: React.FC<HeaderProps> = ({
  theme,
  themeId,
  setThemeId,
  lang,
  setLang,
  t,
  editionId,
  syncIdentity,
  isTooltipEnabled,
  setIsTooltipEnabled,
  handleMinimizeApp,
  handleMaximizeApp,
  handleQuitApp,
}) => {
  const [isThemeDropdownOpen, setIsThemeDropdownOpen] = useState(false);
  return (
    <header className={`h-14 border-b ${theme.border} bg-black/40 flex items-center px-6 justify-between shrink-0 backdrop-blur-2xl drag relative`}>
      <div className="flex items-center gap-4 no-drag">
        <div className={`flex items-center gap-3 pr-4 border-r ${theme.border} h-8`}>
          <AHBIYOUT_LOGO className="h-7" />
        </div>
        <div className={`p-1.5 bg-${theme.primary} rounded-lg shadow-2xl transition-colors`}><SYSTEM_ICONS.Shield className="w-5 h-5 text-white" /></div>
        <div className="hidden lg:block">
          <h1 className="text-sm font-black italic uppercase tracking-tighter leading-none">AhBiYout-Helper <span className={(theme?.accent || '').replace('text-', 'text-')}>PRO</span></h1>
          <p className="text-[8px] text-slate-500 font-mono mt-1 uppercase tracking-widest">{t.appSub} | OS: <span className={(theme?.accent || '').replace('text-', 'text-')}>{editionId || 'DETECTING...'}</span></p>
        </div>
      </div>

      {/* Center: Custom Theme Dropdown Selector */}
      <div className="relative no-drag">
        <button
          onClick={() => setIsThemeDropdownOpen(!isThemeDropdownOpen)}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl border transition-all text-[11px] font-black uppercase tracking-wider
            ${theme.isLight 
              ? 'bg-slate-200/40 hover:bg-slate-200 border-black/5 text-slate-800' 
              : 'bg-black/20 hover:bg-black/40 border-white/5 text-slate-300'
            } backdrop-blur-sm shadow-sm`}
        >
          <div className={`w-3 h-3 rounded-full border border-black/10 shrink-0 ${theme.primary}`} />
          <span>{theme.name || 'Themes'}</span>
          <SYSTEM_ICONS.ChevronDown className="w-3.5 h-3.5 opacity-60" />
        </button>

        {isThemeDropdownOpen && (
          <>
            {/* Invisible overlay to close dropdown on click outside */}
            <div 
              className="fixed inset-0 z-40" 
              onClick={() => setIsThemeDropdownOpen(false)} 
            />
            <div 
              className={`absolute left-1/2 -translate-x-1/2 mt-2 w-48 rounded-2xl border p-1.5 shadow-xl z-50 animate-fade-in
                ${theme.isLight 
                  ? 'bg-white border-slate-200 text-slate-800' 
                  : 'bg-slate-900 border-slate-800 text-slate-200'
                }`}
            >
              <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-2 py-1 border-b border-slate-200/50 dark:border-slate-800/50 mb-1 text-center">
                {lang === 'KO' ? '색상 테마 선택' : 'Select Theme'}
              </div>
              <div className="max-h-60 overflow-y-auto custom-scrollbar">
                {(Object.keys(THEMES) as ThemeId[]).map((id) => {
                  const swatch = THEMES[id];
                  const isSelected = themeId === id;
                  return (
                    <button
                      key={id}
                      onClick={() => {
                        setThemeId(id);
                        setIsThemeDropdownOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-left text-xs transition-all font-semibold
                        ${isSelected 
                          ? 'bg-indigo-500/10 text-indigo-400 font-extrabold' 
                          : theme.isLight ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-slate-800/60 text-slate-300'
                        }`}
                    >
                      <div className={`w-3 h-3 rounded-full border border-black/10 shrink-0 ${swatch.primary}`} />
                      <span className="flex-1 truncate text-[11px]">{swatch.name}</span>
                      {isSelected && (
                        <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      <div className="flex items-center gap-2 no-drag">
        <div className="hidden xl:flex flex-col items-end mr-4">
          <span className={`text-[8px] font-bold ${(theme?.accent || '').replace('text-', 'text-')} opacity-60 tracking-widest uppercase`}>Developer</span>
          <span className={`text-[10px] font-black ${theme.isLight ? 'text-slate-800' : 'text-white/80'} tracking-tighter`}>AhBiYout</span>
        </div>
        <button onClick={syncIdentity} className="p-2 hover:bg-white/5 rounded-full text-slate-500 transition-all hover:text-blue-500" title="Refresh Sync"><SYSTEM_ICONS.Refresh className="w-5 h-5" /></button>
        <button 
          onClick={() => setIsTooltipEnabled(!isTooltipEnabled)} 
          className={`p-2 hover:bg-white/10 rounded-full transition-all ${isTooltipEnabled ? 'text-yellow-400 bg-yellow-400/10 ring-2 ring-yellow-400/50' : 'text-slate-500 hover:text-yellow-400'}`}
          title={isTooltipEnabled ? "Disable Magnifier" : "Enable Magnifier"}
        >
          <SYSTEM_ICONS.Eye className="w-5 h-5" />
        </button>
        <button onClick={() => setLang(lang === 'KO' ? 'EN' : 'KO')} className={`px-3 py-1 border ${theme.border} rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-white/5 mr-4`}>{lang === 'KO' ? 'ENGLISH' : '한국어'}</button>
        
        <div className="flex items-center gap-1 ml-2">
          <button onClick={handleMinimizeApp} className="p-2 hover:bg-white/10 rounded-md text-slate-400 hover:text-blue-400 transition-colors">
            <SYSTEM_ICONS.Minimize className="w-4 h-4" />
          </button>
          <button onClick={handleMaximizeApp} className="p-2 hover:bg-white/10 rounded-md text-slate-400 hover:text-blue-400 transition-colors">
            <SYSTEM_ICONS.Maximize className="w-4 h-4" />
          </button>
          <button onClick={handleQuitApp} className="p-2 hover:bg-rose-600 rounded-md text-slate-400 hover:text-white transition-colors">
            <SYSTEM_ICONS.Close className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
