import React, { useState, useEffect } from 'react';
import ServicesTab from './ServicesTab';
import TasksTab from './TasksTab';
import PowerTab from './PowerTab';
import GamingTuningTab from './GamingTuningTab';
import { Settings, Cpu, Zap, Gamepad2 } from 'lucide-react';

interface PerformanceTabProps {
  lang: 'KO' | 'EN';
  runSystemAction: any;
  addLog: any;
  editionId: string;
  winVersion: string;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
  targetDrive?: string;
}

const PerformanceTab: React.FC<PerformanceTabProps> = ({
  lang,
  runSystemAction,
  addLog,
  editionId,
  winVersion,
  isExecuting,
  isHelpMode,
  onShowHelp,
  hasPowerShell,
  targetDrive
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'services' | 'tasks' | 'power' | 'gaming'>('services');

  useEffect(() => {
    const handleSubTabSwitch = (e: CustomEvent) => {
      if (e.detail && ['services', 'tasks', 'power', 'gaming'].includes(e.detail)) {
        setActiveSubTab(e.detail as any);
      }
    };
    window.addEventListener('switch-performance-subtab' as any, handleSubTabSwitch);
    return () => window.removeEventListener('switch-performance-subtab' as any, handleSubTabSwitch);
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
          onClick={() => setActiveSubTab('services')}
          data-tooltip-title={lang === 'KO' ? '시스템 서비스 관리' : 'Windows Services'}
          data-tooltip-desc={lang === 'KO' ? 'Windows 백그라운드 텔레메트리, SysMain, Windows Search 등 불필요한 서비스 비활성화' : 'Disable unnecessary Windows telemetry, SysMain, Windows Search, and background services.'}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'services'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Settings className="w-4 h-4" />
          {lang === 'KO' ? '시스템 서비스 관리' : 'Windows Services'}
        </button>
        <button
          onClick={() => setActiveSubTab('tasks')}
          data-tooltip-title={lang === 'KO' ? '시작프로그램 & 스케줄러' : 'Startup & Scheduled Tasks'}
          data-tooltip-desc={lang === 'KO' ? '윈도우 부팅 시 자동 실행되는 앱 및 예약 작업 스케줄러 최적화' : 'Optimize startup programs and Windows Task Scheduler background tasks.'}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'tasks'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Cpu className="w-4 h-4" />
          {lang === 'KO' ? '시작프로그램 & 스케줄러' : 'Startup & Scheduled Tasks'}
        </button>
        <button
          onClick={() => setActiveSubTab('power')}
          data-tooltip-title={lang === 'KO' ? '전원 및 게이밍 제어' : 'Power & Performance'}
          data-tooltip-desc={lang === 'KO' ? '최고의 성능(Ultimate Performance) 전원 관리 옵션 활성화 및 CPU 스로틀링 해제' : 'Enable Ultimate Performance power plan and unlock full CPU clock frequency.'}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'power'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Zap className="w-4 h-4" />
          {lang === 'KO' ? '전원 및 게이밍 제어' : 'Power & Performance'}
        </button>
        <button
          onClick={() => setActiveSubTab('gaming')}
          data-tooltip-title={lang === 'KO' ? '게이밍 저지연 튜닝' : 'Kernel Latency Tuning'}
          data-tooltip-desc={lang === 'KO' ? 'MMCSS 게임 우선순위 지정, MSI-Mode GPU 인터럽트 및 DPC 레이턴시 최소화' : 'MMCSS gaming scheduler priorities, MSI-mode GPU interrupts, and kernel latency reduction.'}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'gaming'
              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Gamepad2 className="w-4 h-4 text-purple-400 animate-pulse" />
          {lang === 'KO' ? '게이밍 저지연 튜닝' : 'Kernel Latency Tuning'}
        </button>
      </div>

      {/* Render sub-tab content */}
      {activeSubTab === 'services' && (
        <ServicesTab
          lang={lang}
          runSystemAction={runSystemAction}
          editionId={editionId}
          winVersion={winVersion}
          isExecuting={isExecuting}
          isHelpMode={isHelpMode}
          onShowHelp={onShowHelp}
          hasPowerShell={hasPowerShell}
        />
      )}

      {activeSubTab === 'tasks' && (
        <TasksTab
          lang={lang}
          runSystemAction={runSystemAction}
          addLog={addLog}
          isExecuting={isExecuting}
          isHelpMode={isHelpMode}
          onShowHelp={onShowHelp}
          hasPowerShell={hasPowerShell}
        />
      )}

      {activeSubTab === 'power' && (
        <PowerTab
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

      {activeSubTab === 'gaming' && (
        <GamingTuningTab
          lang={lang}
          runSystemAction={runSystemAction}
          addLog={addLog}
          isExecuting={isExecuting}
          hasPowerShell={hasPowerShell}
        />
      )}
    </div>
  );
};

export default PerformanceTab;
