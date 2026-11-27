
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { WinpeDialog } from '@/lib/winpeDialog';
import { SYSTEM_ICONS, I18N, THEMES } from '@/constants';
import ActionCard from '@/components/ActionCard';
import { useModalStore } from '@/store/useModalStore';
import { useAppStore } from '@/store/useAppStore';
import { RunSystemAction } from '@/types';
import { systemApi } from '@/services/systemApi';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface CleanTabProps {
  lang: 'KO' | 'EN';
  runSystemAction: RunSystemAction;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
  targetDrive: string;
}

const CleanTab: React.FC<CleanTabProps> = ({ 
  lang, 
  runSystemAction,
  isExecuting, 
  isHelpMode, 
  onShowHelp, 
  hasPowerShell,
  targetDrive
}) => {
  const t = I18N[lang];
  const { openModal } = useModalStore();
  const { themeId } = useAppStore();
  const isLight = THEMES[themeId]?.isLight;
  const [purifyProgress, setPurifyProgress] = useState(0);
  const [junkSize, setJunkSize] = useState<number | null>(null);
  const [isScanning, setIsScanning] = useState(false);

  // Card Search & Category Filtering
  const [cardSearchQuery, setCardSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | 'storage' | 'app'>('ALL');
  const [expandedSections, setExpandedSections] = useState({
    storage: true,
    app: true,
  });

  const toggleSection = (section: 'storage' | 'app') => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const matchCard = useCallback((title: string, desc?: string, badge?: string) => {
    if (!cardSearchQuery.trim()) return true;
    const q = cardSearchQuery.toLowerCase().trim();
    return (
      title.toLowerCase().includes(q) ||
      (desc && desc.toLowerCase().includes(q)) ||
      (badge && badge.toLowerCase().includes(q))
    );
  }, [cardSearchQuery]);

  const storageCardsMatch = useMemo(() => {
    let count = 0;
    if (matchCard(
      lang === "KO" ? "WinPurify Pro 30 (용량 마스터)" : "WinPurify Pro 30 (Space Master)",
      lang === "KO" ? "윈도우 11의 물리적 공간을 수십 GB 확보하는 30개 핵심 정화 모듈을 가동합니다." : "Runs 30 core purification modules to free up tens of GBs of physical space in Windows 11.",
      "SPACE MAX"
    )) count++;
    if (matchCard(
      lang === "KO" ? "UWP 앱 데이터 초기화" : "Reset UWP App Data",
      lang === "KO" ? "사용하지 않는 앱들의 내부 캐시 및 사용자 데이터를 소거하여 저장 공간을 확보합니다." : "Clears internal cache and user data of unused apps to free up storage space.",
      "DATA WIPE"
    )) count++;
    if (matchCard(
      lang === "KO" ? "Edge 브라우저 공간 최적화" : "Edge Browser Space Optimization",
      lang === "KO" ? "비대해진 웹 캐시와 셰이더 데이터를 삭제하여 브라우저 공간을 최적화합니다." : "Optimizes browser space by deleting bloated web cache and shader data."
    )) count++;
    return count;
  }, [matchCard, lang]);

  const appCardsMatch = useMemo(() => {
    let count = 0;
    if (matchCard(
      t.clean.appRepair,
      lang === "KO" ? "실행되지 않는 기본 앱의 구조를 수리하고 패키지를 재등록합니다." : "Repairs the structure of default apps that fail to run and re-registers packages.",
      "WIZARD"
    )) count++;
    if (matchCard(
      t.clean.appHealth,
      lang === "KO" ? "시스템 시간 및 인증 서버 동기화를 통해 앱 실행 환경을 정화합니다." : "Purifies the app execution environment by synchronizing system time and authentication servers.",
      "HEALTH"
    )) count++;
    if (matchCard(
      lang === 'KO' ? '시스템 앱 개별 관리자' : 'System App Manager',
      lang === 'KO' ? '문제가 발생한 특정 윈도우 기본 앱을 강제로 삭제, 재설치 또는 복원합니다.' : 'Force remove, reinstall, or restore specific corrupted default Windows apps.',
      "ADVANCED"
    )) count++;
    if (matchCard(
      lang === 'KO' ? '시작 프로그램 관리자' : 'Startup Manager',
      lang === 'KO' ? '부팅 시 자동으로 실행되는 프로그램 및 서비스를 관리하여 부팅 속도를 개선합니다.' : 'Manage programs and services that start automatically to improve boot speed.',
      "BOOT OPT"
    )) count++;
    return count;
  }, [matchCard, lang, t]);

  const totalVisibleCards = storageCardsMatch + appCardsMatch;

  const fetchJunkSize = async () => {
    const isWebPreview = typeof window !== 'undefined' && !(window as any).electron && !(window as any).__TAURI_INTERNALS__;
    if ((!hasPowerShell && !isWebPreview) || isScanning) return;
    setIsScanning(true);
    try {
      const res = await systemApi.executeSystemAction('get-junk-size');
      if (res.success && res.output) {
        setJunkSize(parseFloat(res.output));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsScanning(false);
    }
  };

  useEffect(() => {
    fetchJunkSize();
  }, [hasPowerShell]);

  useEffect(() => {
    if (purifyProgress === 100) {
      setPurifyProgress(0);
      fetchJunkSize();
    }
  }, [purifyProgress]);

  const handleQuickPurge = async () => {
    const confirmMsg = lang === 'KO' 
      ? "임시 파일, 휴지통, 시스템 로그를 즉시 정리하시겠습니까?" 
      : "Purge temporary files, recycle bin, and system logs immediately?";
    
    if (!(await WinpeDialog.confirm(confirmMsg))) return;

    const cmd = `
      $paths = @(
        "$env:TEMP\\*",
        "$env:WINDIR\\Temp\\*",
        "$env:WINDIR\\SoftwareDistribution\\Download\\*",
        "$env:LOCALAPPDATA\\Temp\\*"
      )
      foreach ($p in $paths) { Remove-Item -Path $p -Recurse -Force -ErrorAction SilentlyContinue }
      Clear-RecycleBin -Force -ErrorAction SilentlyContinue
    `.trim();

    const res = await runSystemAction('clean-run-raw', { cmd: { ps: cmd, cmd } }, lang === 'KO' ? '빠른 정화 융단폭격' : 'Quick Purge Blitz');
    if (res.success) {
      fetchJunkSize();
    }
  };

  const handleUwpDataPurge = async () => {
    const confirmMsg = lang === 'KO' 
      ? "모든 UWP 앱의 로컬 데이터(설정, 임시파일)를 정화하시겠습니까? 앱이 초기 상태로 돌아가며 수백 MB의 공간이 확보됩니다."
      : "Purge all UWP app local data? Apps will reset to factory state and reclaim space.";
    
    if (!(await WinpeDialog.confirm(confirmMsg))) return;

    const res = await runSystemAction('clean-uwp-purge', { hasPowerShell, lang }, lang === 'KO' ? 'UWP 앱 데이터 초기화' : 'UWP App Data Purge');
    if (res.success) fetchJunkSize();
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Real-time Card Search & Category Filter Toolbar */}
      <div className={`p-4 sm:p-5 rounded-2xl border transition-all duration-300 ${
        isLight 
          ? 'bg-slate-50/90 border-slate-200 shadow-sm' 
          : 'bg-slate-900/60 border-white/10 shadow-xl backdrop-blur-md'
      }`}>
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
          {/* Search Input Box */}
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <SYSTEM_ICONS.Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={cardSearchQuery}
              onChange={(e) => setCardSearchQuery(e.target.value)}
              placeholder={lang === 'KO' ? '정리 카드 및 앱 수리 도구 검색... (예: WinPurify, UWP, Edge, 시작프로그램)' : 'Search cleaning cards & app tools... (e.g. WinPurify, UWP, Edge, Startup)'}
              className={`w-full pl-10 pr-10 py-2.5 rounded-xl text-xs font-medium transition-all duration-200 focus:outline-none border ${
                isLight 
                  ? 'bg-white text-slate-800 border-slate-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 placeholder-slate-400' 
                  : 'bg-slate-950/80 text-white border-white/10 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 placeholder-slate-500'
              }`}
            />
            {cardSearchQuery && (
              <button
                onClick={() => setCardSearchQuery('')}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-white"
                title={lang === 'KO' ? '검색어 지우기' : 'Clear search'}
              >
                <SYSTEM_ICONS.Close className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Category Filter Chips */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto text-xs">
            {[
              { id: 'ALL', label: lang === 'KO' ? '전체 도구' : 'All Tools', count: totalVisibleCards },
              { id: 'storage', label: lang === 'KO' ? '용량 및 캐시 정화' : 'Storage Purge', count: storageCardsMatch },
              { id: 'app', label: lang === 'KO' ? '앱 수리 및 관리' : 'App Care & Opt', count: appCardsMatch },
            ].map((chip) => {
              const isSelected = selectedCategory === chip.id;
              return (
                <button
                  key={chip.id}
                  onClick={() => setSelectedCategory(chip.id as any)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all duration-200 text-[11px] cursor-pointer border ${
                    isSelected
                      ? 'bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-600/30'
                      : isLight
                        ? 'bg-white/80 hover:bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                        : 'bg-white/5 hover:bg-white/10 text-slate-400 border-white/5 hover:text-white'
                  }`}
                >
                  <span>{chip.label}</span>
                  <span className={`px-1.5 py-0.2 rounded-md text-[9px] font-black ${
                    isSelected 
                      ? 'bg-white/20 text-white' 
                      : isLight ? 'bg-slate-200 text-slate-600' : 'bg-white/10 text-slate-400'
                  }`}>
                    {chip.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Empty Search Result State */}
      {totalVisibleCards === 0 && cardSearchQuery && (
        <div className={`p-10 text-center rounded-3xl border ${
          isLight ? 'bg-white border-slate-200 text-slate-600' : 'bg-slate-900/40 border-white/10 text-slate-400'
        }`}>
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
            <SYSTEM_ICONS.Search className="w-6 h-6" />
          </div>
          <h4 className={`text-sm font-black uppercase tracking-wider mb-1 ${isLight ? 'text-slate-800' : 'text-white'}`}>
            {lang === 'KO' ? '일치하는 정리 카드가 없습니다' : 'No matching cleanup cards found'}
          </h4>
          <p className="text-xs text-slate-400 mb-4 max-w-sm mx-auto">
            {lang === 'KO' 
              ? `"${cardSearchQuery}" 검색어와 일치하는 정화 도구가 없습니다. 다른 키워드로 검색해보세요.`
              : `No cleaning tools match "${cardSearchQuery}". Please try another keyword.`}
          </p>
          <button
            onClick={() => {
              setCardSearchQuery('');
              setSelectedCategory('ALL');
            }}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-rose-600/20"
          >
            {lang === 'KO' ? '검색 필터 초기화' : 'Reset Search Filters'}
          </button>
        </div>
      )}

      {/* Visual Cleaning Center */}
      <div className={`border rounded-3xl p-8 shadow-2xl relative overflow-hidden group ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900/40 border-white/5'}`}>
        <div className="absolute inset-0 bg-gradient-to-br from-rose-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
        
        <div className="flex flex-col md:flex-row items-center justify-between gap-8 relative z-10">
          <div className="flex flex-col items-center md:items-start text-center md:text-left gap-2">
            <h3 className="text-[11px] font-black text-rose-400 uppercase italic tracking-widest">{lang === 'KO' ? '시스템 하이퍼 정화' : 'System Hyper Purification'}</h3>
            <div className="flex items-baseline gap-2">
              <span className={`text-6xl font-black tracking-tighter tabular-nums ${junkSize && junkSize > 1000 ? 'text-rose-500' : isLight ? 'text-slate-800' : 'text-white'}`}>
                {isScanning ? '---' : (junkSize !== null ? junkSize.toLocaleString() : '0')}
              </span>
              <span className="text-xl font-black text-slate-600 uppercase">MB</span>
            </div>
            <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">
              {isScanning ? (lang === 'KO' ? '정화 가능한 공간 탐색 중...' : 'Scanning for purgable space...') : (lang === 'KO' ? '즉시 확보 가능한 저장 공간' : 'Potential Storage Space Recovery')}
            </p>
          </div>

          <div className="flex items-center gap-4">
             <button 
              onClick={fetchJunkSize}
              disabled={isScanning || isExecuting}
              className="p-5 bg-white/5 hover:bg-white/10 rounded-2xl transition-all active:scale-95 border border-white/5 group/refresh"
            >
              <SYSTEM_ICONS.Refresh className={`w-6 h-6 text-slate-400 ${isScanning ? 'animate-spin' : 'group-hover/refresh:rotate-180 transition-transform duration-500'}`} />
            </button>
            <button 
              onClick={handleQuickPurge}
              disabled={isExecuting || isScanning || (junkSize !== null && junkSize < 1)}
              className="px-10 py-5 bg-rose-600 hover:bg-rose-500 text-white rounded-2xl shadow-xl shadow-rose-900/20 flex flex-col items-center gap-1 transition-all active:scale-95 disabled:opacity-50 disabled:grayscale"
            >
              <span className="text-[14px] font-black uppercase tracking-widest">{lang === 'KO' ? '즉시 정화' : 'PURGE NOW'}</span>
              <span className="text-[10px] font-bold opacity-70 italic">{lang === 'KO' ? '수동 선택 필요 없음' : 'ONE-CLICK OPTIMIZATION'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Storage Purge Section */}
      {(selectedCategory === 'ALL' || selectedCategory === 'storage') && storageCardsMatch > 0 && (
        <section className={`border rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 transition-all ${
          isLight ? 'bg-white border-rose-500/30 shadow-rose-500/5' : 'bg-slate-900/40 border-rose-500/20'
        }`}>
          <div 
            onClick={() => toggleSection('storage')}
            className="flex items-center justify-between cursor-pointer select-none group/sec"
          >
            <div className="flex items-center gap-3">
              <div className="p-3 bg-rose-600 rounded-2xl shadow-lg shadow-rose-500/20">
                <SYSTEM_ICONS.Clean className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className={`text-[11px] font-black uppercase tracking-widest ${isLight ? 'text-slate-800' : 'text-white'}`}>
                    {lang === 'KO' ? '용량 및 캐시 하이퍼 정화' : 'STORAGE & CACHE PURIFICATION'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/10 border border-rose-500/20 text-rose-400">
                    {storageCardsMatch}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {lang === 'KO' ? 'WinPurify 30개 모듈, UWP 로컬 데이터 및 브라우저 캐시 소거' : 'WinPurify modules, UWP app cache, and Edge browser optimizations.'}
                </p>
              </div>
            </div>
            <button className="p-2 rounded-xl text-slate-400 group-hover/sec:text-white transition-colors">
              {expandedSections.storage ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
          </div>

          {(expandedSections.storage || Boolean(cardSearchQuery)) && (
            <div className="grid grid-cols-1 gap-4 pt-2">
              {matchCard(
                lang === "KO" ? "WinPurify Pro 30 (용량 마스터)" : "WinPurify Pro 30 (Space Master)",
                lang === "KO" ? "윈도우 11의 물리적 공간을 수십 GB 확보하는 30개 핵심 정화 모듈을 가동합니다." : "Runs 30 core purification modules to free up tens of GBs of physical space in Windows 11.",
                "SPACE MAX"
              ) && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Clean />} 
                  title={lang === "KO" ? "WinPurify Pro 30 (용량 마스터)" : "WinPurify Pro 30 (Space Master)"} 
                  description={lang === "KO" ? "윈도우 11의 물리적 공간을 수십 GB 확보하는 30개 핵심 정화 모듈을 가동합니다." : "Runs 30 core purification modules to free up tens of GBs of physical space in Windows 11."} 
                  colorClass="rose" 
                  badge="SPACE MAX"
                  onClick={() => openModal('WIN_PURIFY', { onProgress: (p: number) => setPurifyProgress(p) })} 
                  isLoading={isExecuting || (purifyProgress > 0 && purifyProgress < 100)}
                  progress={purifyProgress}
                  isHelpMode={isHelpMode}
                  onShowHelp={onShowHelp}
                  helpKey="winPurify"
                />
              )}

              {matchCard(
                lang === "KO" ? "UWP 앱 데이터 초기화" : "Reset UWP App Data",
                lang === "KO" ? "사용하지 않는 앱들의 내부 캐시 및 사용자 데이터를 소거하여 저장 공간을 확보합니다." : "Clears internal cache and user data of unused apps to free up storage space.",
                "DATA WIPE"
              ) && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Bolt />} 
                  title={lang === "KO" ? "UWP 앱 데이터 초기화" : "Reset UWP App Data"} 
                  description={lang === "KO" ? "사용하지 않는 앱들의 내부 캐시 및 사용자 데이터를 소거하여 저장 공간을 확보합니다." : "Clears internal cache and user data of unused apps to free up storage space."} 
                  colorClass="indigo" 
                  badge="DATA WIPE"
                  onClick={handleUwpDataPurge} 
                  isLoading={isExecuting}
                  isHelpMode={isHelpMode}
                  onShowHelp={onShowHelp}
                  helpKey="uwpPurge"
                />
              )}

              {matchCard(
                lang === "KO" ? "Edge 브라우저 공간 최적화" : "Edge Browser Space Optimization",
                lang === "KO" ? "비대해진 웹 캐시와 셰이더 데이터를 삭제하여 브라우저 공간을 최적화합니다." : "Optimizes browser space by deleting bloated web cache and shader data."
              ) && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Monitor />} 
                  title={lang === "KO" ? "Edge 브라우저 공간 최적화" : "Edge Browser Space Optimization"} 
                  description={lang === "KO" ? "비대해진 웹 캐시와 셰이더 데이터를 삭제하여 브라우저 공간을 최적화합니다." : "Optimizes browser space by deleting bloated web cache and shader data."} 
                  colorClass="blue" 
                  onClick={() => openModal('EDGE_MANAGER')} 
                  isLoading={isExecuting}
                  isHelpMode={isHelpMode}
                  onShowHelp={onShowHelp}
                />
              )}
            </div>
          )}
        </section>
      )}

      {/* App Care & Optimization Section */}
      {(selectedCategory === 'ALL' || selectedCategory === 'app') && appCardsMatch > 0 && (
        <section className={`border rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 transition-all ${
          isLight ? 'bg-white border-indigo-500/30 shadow-indigo-500/5' : 'bg-slate-900/40 border-indigo-500/20'
        }`}>
          <div 
            onClick={() => toggleSection('app')}
            className="flex items-center justify-between cursor-pointer select-none group/sec"
          >
            <div className="flex items-center gap-3">
              <div className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-500/20">
                <SYSTEM_ICONS.Apps className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className={`text-[11px] font-black uppercase tracking-widest ${isLight ? 'text-slate-800' : 'text-white'}`}>
                    {lang === 'KO' ? '앱 수리 및 시스템 최적화' : 'APP REPAIR & SYSTEM OPTIMIZATION'}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-500/10 border border-indigo-500/20 text-indigo-400">
                    {appCardsMatch}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {lang === 'KO' ? '기본 앱 구조 수리, 시스템 시간 동기화, 시스템 앱 관리 및 시작프로그램 제어' : 'Default app repairs, app health sync, system app management, and startup control.'}
                </p>
              </div>
            </div>
            <button className="p-2 rounded-xl text-slate-400 group-hover/sec:text-white transition-colors">
              {expandedSections.app ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
          </div>

          {(expandedSections.app || Boolean(cardSearchQuery)) && (
            <div className="grid grid-cols-1 gap-4 pt-2">
              {matchCard(
                t.clean.appRepair,
                lang === "KO" ? "실행되지 않는 기본 앱의 구조를 수리하고 패키지를 재등록합니다." : "Repairs the structure of default apps that fail to run and re-registers packages.",
                "WIZARD"
              ) && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Bolt />} 
                  title={t.clean.appRepair} 
                  description={lang === "KO" ? "실행되지 않는 기본 앱의 구조를 수리하고 패키지를 재등록합니다." : "Repairs the structure of default apps that fail to run and re-registers packages."} 
                  colorClass="emerald" 
                  badge="WIZARD"
                  onClick={() => openModal('APP_REPAIR')} 
                  isLoading={isExecuting}
                  isHelpMode={isHelpMode}
                  onShowHelp={onShowHelp}
                  helpKey="appRepair"
                />
              )}

              {matchCard(
                t.clean.appHealth,
                lang === "KO" ? "시스템 시간 및 인증 서버 동기화를 통해 앱 실행 환경을 정화합니다." : "Purifies the app execution environment by synchronizing system time and authentication servers.",
                "HEALTH"
              ) && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Refresh />} 
                  title={t.clean.appHealth} 
                  description={lang === "KO" ? "시스템 시간 및 인증 서버 동기화를 통해 앱 실행 환경을 정화합니다." : "Purifies the app execution environment by synchronizing system time and authentication servers."} 
                  colorClass="indigo" 
                  badge="HEALTH"
                  onClick={() => openModal('APP_HEALTH')} 
                  isLoading={isExecuting}
                  isHelpMode={isHelpMode}
                  onShowHelp={onShowHelp}
                />
              )}

              {matchCard(
                lang === 'KO' ? '시스템 앱 개별 관리자' : 'System App Manager',
                lang === 'KO' ? '문제가 발생한 특정 윈도우 기본 앱을 강제로 삭제, 재설치 또는 복원합니다.' : 'Force remove, reinstall, or restore specific corrupted default Windows apps.',
                "ADVANCED"
              ) && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Apps />} 
                  title={lang === 'KO' ? '시스템 앱 개별 관리자' : 'System App Manager'} 
                  description={lang === 'KO' ? '문제가 발생한 특정 윈도우 기본 앱을 강제로 삭제, 재설치 또는 복원합니다.' : 'Force remove, reinstall, or restore specific corrupted default Windows apps.'} 
                  colorClass="amber" 
                  badge="ADVANCED"
                  onClick={() => openModal('SYSTEM_APP')} 
                  isLoading={isExecuting}
                  isHelpMode={isHelpMode}
                  onShowHelp={onShowHelp}
                />
              )}

              {matchCard(
                lang === 'KO' ? '시작 프로그램 관리자' : 'Startup Manager',
                lang === 'KO' ? '부팅 시 자동으로 실행되는 프로그램 및 서비스를 관리하여 부팅 속도를 개선합니다.' : 'Manage programs and services that start automatically to improve boot speed.',
                "BOOT OPT"
              ) && (
                <ActionCard 
                  icon={<SYSTEM_ICONS.Bolt />} 
                  title={lang === 'KO' ? '시작 프로그램 관리자' : 'Startup Manager'} 
                  description={lang === 'KO' ? '부팅 시 자동으로 실행되는 프로그램 및 서비스를 관리하여 부팅 속도를 개선합니다.' : 'Manage programs and services that start automatically to improve boot speed.'} 
                  colorClass="purple" 
                  badge="BOOT OPT"
                  onClick={() => openModal('STARTUP_MANAGER')} 
                  isLoading={isExecuting}
                  isHelpMode={isHelpMode}
                  onShowHelp={onShowHelp}
                />
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default CleanTab;
