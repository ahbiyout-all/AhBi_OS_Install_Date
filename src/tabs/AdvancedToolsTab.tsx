import React from 'react';
import ExtraTab from './ExtraTab';
import { ShieldAlert } from 'lucide-react';
import { NativeDllSuitePanel } from '@/components/NativeDllSuitePanel';

interface AdvancedToolsTabProps {
  lang: 'KO' | 'EN';
  runSystemAction: any;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  addLog?: (msg: string, type?: 'info' | 'error' | 'success' | 'warning' | 'command') => void;
}

const AdvancedToolsTab: React.FC<AdvancedToolsTabProps> = ({
  lang,
  runSystemAction,
  isExecuting,
  isHelpMode,
  onShowHelp,
  addLog
}) => {
  return (
    <div className="space-y-6">
      {/* 5 Pure Win32 Native Creative DLL Suite Panel */}
      <NativeDllSuitePanel lang={lang} addLog={addLog} />

      {/* Tab Banner */}
      <div className="p-4 bg-amber-500/5 rounded-2xl border border-amber-500/10 flex items-center gap-3 animate-in slide-in-from-top-4 duration-300">
        <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0" />
        <div className="flex flex-col">
          <span className="text-[11px] font-black uppercase tracking-wider text-amber-500">
            {lang === 'KO' ? '고급 시스템 커널 도구' : 'ADVANCED SYSTEM KERNEL TOOLS'}
          </span>
          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter mt-0.5">
            {lang === 'KO' ? '이 구역의 도구는 컴퓨터의 중요 부팅 및 보안 영역을 수정합니다. 주의해서 조작하세요.' : 'Tools in this section modify critical boot and security areas. Operate with caution.'}
          </span>
        </div>
      </div>

      <ExtraTab
        lang={lang}
        runSystemAction={runSystemAction}
        isExecuting={isExecuting}
        isHelpMode={isHelpMode}
        onShowHelp={onShowHelp}
      />
    </div>
  );
};

export default AdvancedToolsTab;
