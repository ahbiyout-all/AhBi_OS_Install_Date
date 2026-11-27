import React from 'react';
import { SYSTEM_ICONS } from '../../constants';

interface SidebarProps {
  theme: any;
  t: any;
  executionLogs: any[];
  setExecutionLogs: (logs: any[]) => void;
  handleSaveLogs: () => void;
  handleOpenLogFolder: () => void;
  logEndRef: React.RefObject<HTMLDivElement>;
}

const Sidebar: React.FC<SidebarProps> = ({
  theme,
  t,
  executionLogs,
  setExecutionLogs,
  handleSaveLogs,
  handleOpenLogFolder,
  logEndRef,
}) => {
  return (
    <aside className={`${theme.terminal} border-l ${theme.border} w-80 flex flex-col shadow-2xl shrink-0 backdrop-blur-xl relative`}>
      <div className={`p-4 border-b ${theme.border} flex justify-between items-center bg-black/40`}>
        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
          <div className={`w-1.5 h-1.5 bg-${theme.primary} rounded-full animate-pulse`}></div>
          {t.terminal}
        </span>
        <div className="flex gap-2">
          <button onClick={handleSaveLogs} className="p-1.5 hover:bg-white/10 rounded-md text-slate-500" title={t.saveLog}><SYSTEM_ICONS.Save className="w-4 h-4" /></button>
          <button onClick={handleOpenLogFolder} className="p-1.5 hover:bg-white/10 rounded-md text-slate-500" title={t.openFolder}><SYSTEM_ICONS.FolderOpen className="w-4 h-4" /></button>
          <button onClick={() => setExecutionLogs([])} className="p-1.5 hover:bg-rose-500/20 rounded-md text-slate-500" title={t.clear}><SYSTEM_ICONS.Close className="w-4 h-4" /></button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-4 font-mono text-[10px] space-y-3 custom-scrollbar flex flex-col-reverse relative">
        <div ref={logEndRef} />
        {executionLogs.map((log, i) => (
          <div key={i} className={`flex flex-col gap-1 leading-tight border-b ${theme.border} pb-2 last:border-0 ${log.type === 'error' ? 'text-rose-400' : log.type === 'success' ? 'text-emerald-400' : 'text-blue-300'}`}>
            <div className="flex justify-between items-center opacity-40">
                <span className="text-[8px] font-bold">{log.time}</span>
                <span className="text-[8px] uppercase">{log.type}</span>
            </div>
            <span className="break-all font-medium leading-relaxed whitespace-pre-wrap">{log.msg}</span>
          </div>
        ))}
        {executionLogs.length === 0 && <div className="h-full flex flex-col items-center justify-center opacity-10 uppercase font-black text-[12px] tracking-[0.2em]">{t.ready}</div>}
      </div>
      
      <div className={`p-4 border-t ${theme.border} bg-black/40`}>
         <div className="flex flex-col items-center gap-2 py-4 border-2 border-dashed border-white/5 rounded-2xl">
           <SYSTEM_ICONS.Shield className="w-6 h-6 text-slate-700" />
           <span className="text-[9px] font-black text-slate-700 uppercase tracking-widest">Diagnostic Ready</span>
         </div>
      </div>
    </aside>
  );
};

export default Sidebar;
