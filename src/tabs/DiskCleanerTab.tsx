import React, { useState, useEffect } from 'react';
import DiskTab from './DiskTab';
import CleanTab from './CleanTab';
import BrowserTab from './BrowserTab';
import { HardDrive, Trash2, Globe } from 'lucide-react';

interface DiskCleanerTabProps {
  lang: 'KO' | 'EN';
  runSystemAction: any;
  addLog: any;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
  targetDrive?: string;
}

const DiskCleanerTab: React.FC<DiskCleanerTabProps> = ({
  lang,
  runSystemAction,
  addLog,
  isExecuting,
  isHelpMode,
  onShowHelp,
  hasPowerShell,
  targetDrive
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'disk' | 'clean' | 'browser'>('disk');

  useEffect(() => {
    const handleSubTabSwitch = (e: CustomEvent) => {
      if (e.detail && ['disk', 'clean', 'browser'].includes(e.detail)) {
        setActiveSubTab(e.detail as any);
      }
    };
    window.addEventListener('switch-disk-subtab' as any, handleSubTabSwitch);
    return () => window.removeEventListener('switch-disk-subtab' as any, handleSubTabSwitch);
  }, []);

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
          onClick={() => setActiveSubTab('disk')}
          data-tooltip-title={lang === 'KO' ? '디스크 및 파티션 관리' : 'Disk & Partitioning'}
          data-tooltip-desc={lang === 'KO' ? '물리 디스크 파티션 관리, 볼륨 포맷, VHDX 마운트 및 VSS 섀도우 복사본 백업' : 'Physical disk partitions, volume formatting, VHDX mounting, and VSS shadow backups.'}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'disk'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <HardDrive className="w-4 h-4" />
          {lang === 'KO' ? '디스크 및 파티션 관리' : 'Disk & Partitioning'}
        </button>
        <button
          onClick={() => setActiveSubTab('clean')}
          data-tooltip-title={lang === 'KO' ? '시스템 및 앱 정리' : 'System Junk Cleaner'}
          data-tooltip-desc={lang === 'KO' ? 'Windows 정크 파일, 임시 폴더, WinPurify 파지, WinSxS 정리 및 업데이트 캐시 제거' : 'Windows junk files, temporary folders, WinPurify purge, WinSxS cleanup, and update cache removal.'}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'clean'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Trash2 className="w-4 h-4" />
          {lang === 'KO' ? '시스템 및 앱 정리' : 'System Junk Cleaner'}
        </button>
        <button
          onClick={() => setActiveSubTab('browser')}
          data-tooltip-title={lang === 'KO' ? '브라우저 최적화' : 'Browser Optimization'}
          data-tooltip-desc={lang === 'KO' ? 'Chrome, Edge, Whale 등 주요 웹 브라우저 캐시 정리 및 데이터베이스 압축' : 'Cache cleanup and SQLite database compaction for Chrome, Edge, Whale, and other browsers.'}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'browser'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Globe className="w-4 h-4" />
          {lang === 'KO' ? '브라우저 최적화' : 'Browser Optimization'}
        </button>
      </div>

      {/* Render sub-tab content */}
      {activeSubTab === 'disk' && (
        <DiskTab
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

      {activeSubTab === 'clean' && (
        <CleanTab
          lang={lang}
          runSystemAction={runSystemAction}
          isExecuting={isExecuting}
          isHelpMode={isHelpMode}
          onShowHelp={onShowHelp}
          hasPowerShell={hasPowerShell}
          targetDrive={targetDrive}
        />
      )}

      {activeSubTab === 'browser' && (
        <BrowserTab
          lang={lang}
          runSystemAction={runSystemAction}
          addLog={addLog}
          isExecuting={isExecuting}
          isHelpMode={isHelpMode}
          onShowHelp={onShowHelp}
          hasPowerShell={hasPowerShell}
        />
      )}
    </div>
  );
};

export default DiskCleanerTab;
