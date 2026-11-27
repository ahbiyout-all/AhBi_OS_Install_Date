import React, { useState, useEffect } from 'react';
import RepairTab from './RepairTab';
import UpdatesTab from './UpdatesTab';
import RepairIntegrityTab from './RepairIntegrityTab';
import ExtraTab from './ExtraTab';
import QuickRepairSuite from '@/components/repair/QuickRepairSuite';
import { ShieldCheck, RefreshCw, Layers, Wrench, Zap } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { THEMES } from '@/constants';

interface RepairOsTabProps {
  lang: 'KO' | 'EN';
  runSystemAction: any;
  addLog: any;
  createRestorePoint: any;
  backupOfflineRegistry: any;
  editionId: string;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
  targetDrive?: string;
}

const RepairOsTab: React.FC<RepairOsTabProps> = ({
  lang,
  runSystemAction,
  addLog,
  createRestorePoint,
  backupOfflineRegistry,
  editionId,
  isExecuting,
  isHelpMode,
  onShowHelp,
  hasPowerShell,
  targetDrive
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'repair' | 'updates' | 'integrity' | 'misc'>('repair');
  const { themeId } = useAppStore();
  const theme = THEMES[themeId] || THEMES.black;
  const isLight = theme?.isLight ?? false;

  useEffect(() => {
    const handleSubTabSwitch = (e: CustomEvent) => {
      if (e.detail && ['repair', 'updates', 'integrity', 'misc'].includes(e.detail)) {
        setActiveSubTab(e.detail as any);
      }
    };
    window.addEventListener('switch-repair-subtab' as any, handleSubTabSwitch);
    return () => window.removeEventListener('switch-repair-subtab' as any, handleSubTabSwitch);
  }, []);

  useEffect(() => {
    const mainScroll = document.getElementById('main-scroll-container');
    if (mainScroll) {
      mainScroll.scrollTop = 0;
    }
  }, [activeSubTab]);

  return (
    <div className="space-y-6">
      {/* 1. Automated Top 3 Health Fixes: Quick Repair Toggle Suite */}
      <QuickRepairSuite
        lang={lang}
        runSystemAction={runSystemAction}
        addLog={addLog}
        createRestorePoint={createRestorePoint}
        isExecuting={isExecuting}
        hasPowerShell={hasPowerShell}
        isLight={isLight}
      />

      {/* Sub-navigation Pills */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-900/20 dark:bg-black/20 rounded-2xl border border-white/5 w-fit">
        <button
          onClick={() => setActiveSubTab('repair')}
          data-tooltip-title={lang === 'KO' ? '자가진단 및 복구 도구' : 'OS Care & Repair'}
          data-tooltip-desc={lang === 'KO' ? 'DISM / SFC 시스템 파일 무결성 검사, 네트워크 스택 리셋, BCD 부팅 수리 및 복원 캘린더' : 'DISM / SFC integrity scan, network reset, BCD boot repair, and restore points calendar.'}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'repair'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          {lang === 'KO' ? '자가진단 및 복구 도구' : 'OS Care & Repair'}
        </button>
        <button
          onClick={() => setActiveSubTab('misc')}
          data-tooltip-title={lang === 'KO' ? '기타 오류 해결 (원클릭)' : 'Misc Fixes'}
          data-tooltip-desc={lang === 'KO' ? 'Windows Defender 검사 예외 등록, 탐색기 오류 복구, 아이콘 캐시 리셋 및 120여 개 긴급 수리' : 'Windows Defender exclusions, explorer fixes, icon cache rebuild, and 120+ quick repair actions.'}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'misc'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Wrench className="w-4 h-4" />
          {lang === 'KO' ? '기타 오류 해결 (원클릭)' : 'Misc Fixes'}
        </button>
        <button
          onClick={() => setActiveSubTab('updates')}
          data-tooltip-title={lang === 'KO' ? '윈도우 업데이트 제어' : 'Windows Updates'}
          data-tooltip-desc={lang === 'KO' ? '윈도우 업데이트 일시 중지/재개, 업데이트 캐시 초기화 및 드라이버 자동 업데이트 방지' : 'Pause/resume Windows Updates, reset update cache, and block automatic driver updates.'}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'updates'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <RefreshCw className="w-4 h-4" />
          {lang === 'KO' ? '윈도우 업데이트 제어' : 'Windows Updates'}
        </button>
        <button
          onClick={() => setActiveSubTab('integrity')}
          data-tooltip-title={lang === 'KO' ? '무결성 게이지 & 드라이버 금고' : 'Integrity & Driver Vault'}
          data-tooltip-desc={lang === 'KO' ? 'Windows 핵심 구성요소 실시간 무결성 상태 진단, 설치된 서드파티 드라이버 백업 및 추출' : 'Real-time component store integrity diagnostics, third-party driver backup, and export vault.'}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'integrity'
              ? 'bg-gradient-to-r from-teal-600 to-indigo-600 text-white shadow-lg shadow-teal-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Layers className="w-4 h-4 text-teal-400 animate-pulse" />
          {lang === 'KO' ? '무결성 게이지 & 드라이버 금고' : 'Integrity & Driver Vault'}
        </button>
      </div>

      {/* Render sub-tab content */}
      {activeSubTab === 'repair' && (
        <RepairTab
          lang={lang}
          runSystemAction={runSystemAction}
          addLog={addLog}
          createRestorePoint={createRestorePoint}
          backupOfflineRegistry={backupOfflineRegistry}
          isExecuting={isExecuting}
          isHelpMode={isHelpMode}
          onShowHelp={onShowHelp}
          hasPowerShell={hasPowerShell}
          targetDrive={targetDrive || 'C'}
        />
      )}

      {activeSubTab === 'misc' && (
        <ExtraTab
          lang={lang}
          runSystemAction={runSystemAction}
          isExecuting={isExecuting}
          isHelpMode={isHelpMode}
          onShowHelp={onShowHelp}
        />
      )}

      {activeSubTab === 'updates' && (
        <UpdatesTab
          lang={lang}
          runSystemAction={runSystemAction}
          editionId={editionId}
          isExecuting={isExecuting}
          isHelpMode={isHelpMode}
          onShowHelp={onShowHelp}
          hasPowerShell={hasPowerShell}
        />
      )}

      {activeSubTab === 'integrity' && (
        <RepairIntegrityTab
          lang={lang}
          runSystemAction={runSystemAction}
          addLog={addLog}
          isExecuting={isExecuting}
        />
      )}
    </div>
  );
};

export default RepairOsTab;
