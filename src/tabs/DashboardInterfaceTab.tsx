import React, { useState, useEffect } from 'react';
import { ThemeConfig, ThemeId } from '@/types';
import { LayoutGrid, Paintbrush, Zap, HardDrive, ShieldCheck } from 'lucide-react';
import LazyFallback from '@/components/LazyFallback';

const DashboardTab = React.lazy(() => import('./DashboardTab'));
const ThemesTab = React.lazy(() => import('./ThemesTab'));
const PerformanceTab = React.lazy(() => import('./PerformanceTab'));
const DiskCleanerTab = React.lazy(() => import('./DiskCleanerTab'));
const RepairOsTab = React.lazy(() => import('./RepairOsTab'));

interface DashboardInterfaceTabProps {
  lang: 'KO' | 'EN';
  theme: ThemeConfig;
  runSystemAction: any;
  runOnSystem: any;
  addLog: any;
  getLogFilesList: () => Promise<string[]>;
  readLogFileContent: (filename: string) => Promise<any[]>;
  themeId: ThemeId;
  setThemeId: (id: ThemeId) => void;
  editionId: string;
  winVersion: string;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
  createRestorePoint?: any;
  backupOfflineRegistry?: any;
  targetDrive?: string;
}

const DashboardInterfaceTab: React.FC<DashboardInterfaceTabProps> = ({
  lang,
  theme,
  runSystemAction,
  runOnSystem,
  addLog,
  getLogFilesList,
  readLogFileContent,
  themeId,
  setThemeId,
  editionId,
  winVersion,
  isExecuting,
  isHelpMode,
  onShowHelp,
  hasPowerShell,
  createRestorePoint,
  backupOfflineRegistry,
  targetDrive
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'dashboard' | 'performance' | 'disk' | 'repair' | 'themes'>('dashboard');

  useEffect(() => {
    const mainScroll = document.getElementById('main-scroll-container');
    if (mainScroll) {
      mainScroll.scrollTop = 0;
    }
  }, [activeSubTab]);

  return (
    <div className="space-y-6">
      {/* Sub-navigation Pills */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-900/20 dark:bg-black/20 rounded-2xl border border-white/5 w-fit">
        <button
          onClick={() => setActiveSubTab('dashboard')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'dashboard'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
          {lang === 'KO' ? '시스템 대시보드' : 'System Dashboard'}
        </button>
        <button
          onClick={() => setActiveSubTab('performance')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'performance'
              ? 'bg-gradient-to-r from-amber-600 to-indigo-600 text-white shadow-lg shadow-amber-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Zap className="w-4 h-4 text-amber-400 animate-pulse" />
          {lang === 'KO' ? '성능 & 게이밍 저지연' : 'Performance & Gaming'}
        </button>
        <button
          onClick={() => setActiveSubTab('disk')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'disk'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <HardDrive className="w-4 h-4 text-emerald-400" />
          {lang === 'KO' ? '디스크 관리 & 클리너' : 'Disk & Cleaner'}
        </button>
        <button
          onClick={() => setActiveSubTab('repair')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'repair'
              ? 'bg-gradient-to-r from-teal-600 to-indigo-600 text-white shadow-lg shadow-teal-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-teal-400" />
          {lang === 'KO' ? '시스템 복구 & 무결성' : 'OS Repair & Integrity'}
        </button>
        <button
          onClick={() => setActiveSubTab('themes')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'themes'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Paintbrush className="w-4 h-4" />
          {lang === 'KO' ? '개인설정 & 테마' : 'Themes & Interface'}
        </button>
      </div>

      {/* Render sub-tab content with mounting to keep memory footprint clean */}
      <React.Suspense fallback={<LazyFallback message={lang === 'KO' ? '대시보드 모듈 로딩 중...' : 'Loading Dashboard Module...'} />}>
        {activeSubTab === 'dashboard' && (
          <DashboardTab
            lang={lang}
            theme={theme}
            runSystemAction={runSystemAction}
            runOnSystem={runOnSystem}
            addLog={addLog}
            getLogFilesList={getLogFilesList}
            readLogFileContent={readLogFileContent}
          />
        )}

        {activeSubTab === 'performance' && (
          <PerformanceTab
            lang={lang}
            runSystemAction={runSystemAction}
            addLog={addLog}
            editionId={editionId}
            winVersion={winVersion}
            isExecuting={isExecuting}
            isHelpMode={isHelpMode}
            onShowHelp={onShowHelp}
            hasPowerShell={hasPowerShell}
            targetDrive={targetDrive}
          />
        )}

        {activeSubTab === 'disk' && (
          <DiskCleanerTab
            lang={lang}
            runSystemAction={runSystemAction}
            addLog={addLog}
            isExecuting={isExecuting}
            isHelpMode={isHelpMode}
            onShowHelp={onShowHelp}
            hasPowerShell={hasPowerShell}
            targetDrive={targetDrive}
          />
        )}

        {activeSubTab === 'repair' && (
          <RepairOsTab
            lang={lang}
            runSystemAction={runSystemAction}
            addLog={addLog}
            createRestorePoint={createRestorePoint}
            backupOfflineRegistry={backupOfflineRegistry}
            editionId={editionId}
            isExecuting={isExecuting}
            isHelpMode={isHelpMode}
            onShowHelp={onShowHelp}
            hasPowerShell={hasPowerShell}
            targetDrive={targetDrive}
          />
        )}

        {activeSubTab === 'themes' && (
          <ThemesTab
            lang={lang}
            addLog={addLog}
            runSystemAction={runSystemAction}
            themeId={themeId}
            setThemeId={setThemeId}
            editionId={editionId}
            winVersion={winVersion}
            isExecuting={isExecuting}
            isHelpMode={isHelpMode}
            onShowHelp={onShowHelp}
            hasPowerShell={hasPowerShell}
          />
        )}
      </React.Suspense>
    </div>
  );
};

export default DashboardInterfaceTab;
