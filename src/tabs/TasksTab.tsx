
import { systemApi } from '@/services/systemApi';
import { WinpeDialog } from '@/lib/winpeDialog';
import React, { useState, useEffect, useMemo } from 'react';
import { Language, RunSystemAction } from '@/types';
import { I18N, SYSTEM_ICONS } from '@/constants';
import { mockDataStore } from '@/services/mockDataStore';

interface TaskInfo {
  TaskName: string;
  TaskPath: string;
  State: string;
  Author: string;
  Description: string;
}

interface StartupApp {
  Name: string;
  RealName: string;
  Command: string;
  Location: string;
  Enabled: boolean;
  Path: string;
}

interface TasksTabProps {
  lang: Language;
  runSystemAction: RunSystemAction;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
  addLog: (msg: string, type?: 'info' | 'error' | 'success' | 'warning' | 'command') => void;
}

const TasksTab: React.FC<TasksTabProps> = ({ lang, runSystemAction, isExecuting, isHelpMode, onShowHelp, hasPowerShell, addLog }) => {
  const [tasks, setTasks] = useState<TaskInfo[]>([]);
  const [startupApps, setStartupApps] = useState<StartupApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'tasks' | 'startup'>('startup');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  
  const t = I18N[lang];

  const getImportance = (task: TaskInfo) => {
    if (!task) return 'normal';
    const path = task.TaskPath?.toLowerCase() || '';
    const name = task.TaskName?.toLowerCase() || '';
    
    if (path.includes('\\microsoft\\windows') || path.includes('\\microsoft\\office')) {
      return 'critical';
    }
    
    const optimizationTargets = [
      'google', 'adobe', 'edge', 'onedrive', 'ccleaner', 'dropbox', 'steam', 
      'discord', 'spotify', 'telemetry', 'experience', 'update'
    ];
    
    if (optimizationTargets.some(target => name.includes(target) || path.includes(target))) {
      return 'safe';
    }
    
    return 'normal';
  };

  const fetchTasks = async () => {
    if (!systemApi) return;
    setLoading(true);
    try {
      const cmd = `Get-ScheduledTask | Select-Object TaskName, TaskPath, State, @{Name="Author"; Expression={$_.Author}}, @{Name="Description"; Expression={$_.Description}} | ConvertTo-Json`;
      const res = await runSystemAction('tasks-fetch-list', { cmd: { ps: cmd, cmd: cmd } }, 'TASKS_FETCH_LIST', true);
      if (res.success && res.output) {
        try {
          const parsed = JSON.parse(res.output);
          const allTasks = Array.isArray(parsed) ? parsed : [parsed];
          const filteredTasks = allTasks.filter(task => getImportance(task) !== 'critical');
          setTasks(filteredTasks);
        } catch (e) {
          setTasks([]);
        }
      }
    } catch (error) {
      console.error("Error fetching tasks:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStartupApps = async () => {
    if (!systemApi) return;
    setLoading(true);
    try {
      const res = await systemApi.executeSystemAction('get-startup-apps');
      if (res.success && res.output) {
        try {
          const raw = res.output.trim();
          const jsonMatch = raw.match(/\[[\s\S]*\]/) || raw.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            const list = Array.isArray(parsed) ? parsed : (parsed ? [parsed] : []);
            if (list.length > 0) {
              const normalized: StartupApp[] = list.map((item: any) => ({
                Name: item.Name || item.RealName || 'Startup App',
                RealName: item.RealName || item.Name || 'Startup App',
                Command: item.Command || '',
                Location: item.Location || 'HKCU Run',
                Enabled: typeof item.Enabled === 'boolean' 
                  ? item.Enabled 
                  : (item.Status === 'Enabled' || !String(item.RealName || item.Name).startsWith('[DISABLED]')),
                Path: item.Path || item.Location || ''
              }));
              setStartupApps(normalized);
              setLoading(false);
              return;
            }
          }
        } catch (e) {
          console.warn("Failed to parse startup apps output:", e);
        }
      }
      // Safe fallback to mock startup data
      const fallback = mockDataStore.getStartupApps();
      setStartupApps(fallback);
    } catch (e) {
      console.error("fetchStartupApps exception:", e);
      const fallback = mockDataStore.getStartupApps();
      setStartupApps(fallback);
    } finally {
      setLoading(false);
    }
  };

  const refresh = () => {
    if (viewMode === 'tasks') fetchTasks();
    else fetchStartupApps();
  };

  useEffect(() => {
    refresh();
  }, [viewMode]);

  const handleTaskAction = async (task: TaskInfo, action: 'enable' | 'disable' | 'delete') => {
    const importance = getImportance(task);
    if (action === 'delete') {
      if (importance === 'critical') {
        await WinpeDialog.alert(t.tasks.noDelete);
        return;
      }
      if (!(await WinpeDialog.confirm(t.tasks.confirmDelete))) return;
    }

    const prevTasks = [...tasks];
    // Optimistic UI update
    if (action === 'enable' || action === 'disable') {
      const nextState = action === 'enable' ? 'Ready' : 'Disabled';
      setTasks(prev => prev.map(t => (t.TaskName === task.TaskName && t.TaskPath === task.TaskPath) ? { ...t, State: nextState } : t));
    } else if (action === 'delete') {
      setTasks(prev => prev.filter(t => !(t.TaskName === task.TaskName && t.TaskPath === task.TaskPath)));
    }

    const actionIDMap = { enable: 'enable-scheduled-task', disable: 'disable-scheduled-task', delete: 'delete-scheduled-task' };
    try {
      const res = await runSystemAction(actionIDMap[action], { taskName: task.TaskName, taskPath: task.TaskPath }, `${action} Task: ${task.TaskName}`);
      if (res.success) {
        fetchTasks();
      } else {
        setTasks(prevTasks); // Revert
      }
    } catch (error) {
      setTasks(prevTasks);
      console.error(`Failed to ${action} task:`, error);
    }
  };

  const handleStartupDelete = async (app: StartupApp) => {
    if (!(await WinpeDialog.confirm(t.tasks.confirmStartupDelete))) return;
    
    const prevApps = [...startupApps];
    // Optimistic UI update & instant mock store sync
    setStartupApps(prev => prev.filter(a => !(a.Name === app.Name && a.Location === app.Location)));
    mockDataStore.deleteStartupApp(app.Name);
    if (app.RealName) mockDataStore.deleteStartupApp(app.RealName);
    mockDataStore.deleteStartupItem(app.Name);
    if (app.RealName) mockDataStore.deleteStartupItem(app.RealName);
    
    try {
      const res = await runSystemAction('startup-control', { ...app, action: 'delete' }, `Remove Startup: ${app.Name}`);
      if (res.success) {
        fetchStartupApps();
      } else {
        setStartupApps(prevApps); // Revert
      }
    } catch {
      setStartupApps(prevApps);
    }
  };

  const handleStartupToggle = async (app: StartupApp, action: 'enable' | 'disable') => {
    const nextEnabled = action === 'enable';
    // Optimistic UI update
    setStartupApps(prev => prev.map(a => (a.Name === app.Name && a.Location === app.Location) ? { ...a, Enabled: nextEnabled } : a));
    try {
      const res = await runSystemAction('startup-control', { ...app, action }, `${action === 'enable' ? 'Enable' : 'Disable'} Startup: ${app.Name}`);
      if (res.success) {
        fetchStartupApps();
      } else {
        setStartupApps(prev => prev.map(a => (a.Name === app.Name && a.Location === app.Location) ? { ...a, Enabled: !nextEnabled } : a)); // Revert
      }
    } catch {
      setStartupApps(prev => prev.map(a => (a.Name === app.Name && a.Location === app.Location) ? { ...a, Enabled: !nextEnabled } : a));
    }
  };

  const getItemKey = (item: any): string => {
    if (viewMode === 'tasks') {
      const t = item as TaskInfo;
      return `${t.TaskName}__${t.TaskPath}`;
    } else {
      const a = item as StartupApp;
      return `${a.Name}__${a.Location}`;
    }
  };

  const toggleSelect = (key: string) => {
    setSelectedKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const filteredItems = useMemo(() => {
    if (viewMode === 'tasks') {
      return tasks.filter(t => t.TaskName.toLowerCase().includes(searchQuery.toLowerCase()) || t.TaskPath.toLowerCase().includes(searchQuery.toLowerCase()));
    } else {
      return startupApps.filter(a => a.Name.toLowerCase().includes(searchQuery.toLowerCase()) || a.Command.toLowerCase().includes(searchQuery.toLowerCase()));
    }
  }, [tasks, startupApps, viewMode, searchQuery]);

  const isAllSelected = filteredItems.length > 0 && filteredItems.every(i => selectedKeys.has(getItemKey(i)));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedKeys(new Set());
    } else {
      setSelectedKeys(new Set(filteredItems.map(i => getItemKey(i))));
    }
  };

  useEffect(() => {
    setSelectedKeys(new Set());
  }, [viewMode]);

  const handleBatchAction = async (action: 'enable' | 'disable' | 'delete') => {
    const selectedList = filteredItems.filter(i => selectedKeys.has(getItemKey(i)));
    if (selectedList.length === 0) return;

    if (action === 'delete') {
      const confirmMsg = viewMode === 'tasks'
        ? (lang === 'KO' ? `선택한 ${selectedList.length}개의 스케줄러 작업을 일괄 삭제하시겠습니까?` : `Are you sure you want to delete the ${selectedList.length} selected tasks?`)
        : (lang === 'KO' ? `선택한 ${selectedList.length}개의 시작 프로그램을 일괄 삭제하시겠습니까?` : `Are you sure you want to delete the ${selectedList.length} selected startup items?`);
      if (!(await WinpeDialog.confirm(confirmMsg))) return;
    }

    setIsBatchProcessing(true);

    if (viewMode === 'tasks') {
      for (const item of selectedList) {
        const task = item as TaskInfo;
        const importance = getImportance(task);
        if (action === 'delete' && importance === 'critical') continue;
        const actionIDMap = { enable: 'enable-scheduled-task', disable: 'disable-scheduled-task', delete: 'delete-scheduled-task' };
        await runSystemAction(actionIDMap[action], { taskName: task.TaskName, taskPath: task.TaskPath }, `${action} Task: ${task.TaskName}`);
      }
      fetchTasks();
    } else {
      const toProcess = selectedList as StartupApp[];
      if (action === 'delete') {
        setStartupApps(prev => prev.filter(a => !selectedKeys.has(getItemKey(a))));
        toProcess.forEach(app => {
          mockDataStore.deleteStartupApp(app.Name);
          if (app.RealName) mockDataStore.deleteStartupApp(app.RealName);
          mockDataStore.deleteStartupItem(app.Name);
          if (app.RealName) mockDataStore.deleteStartupItem(app.RealName);
        });
      } else {
        const isEn = action === 'enable';
        setStartupApps(prev => prev.map(a => selectedKeys.has(getItemKey(a)) ? { ...a, Enabled: isEn } : a));
        toProcess.forEach(app => {
          mockDataStore.toggleStartupItem(app.Name, isEn);
          if (app.RealName) mockDataStore.toggleStartupItem(app.RealName, isEn);
        });
      }

      for (const app of toProcess) {
        await runSystemAction('startup-control', { ...app, action }, `${action} Startup: ${app.Name}`);
      }
      fetchStartupApps();
    }

    setSelectedKeys(new Set());
    setIsBatchProcessing(false);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header & Controls */}
      <div className="bg-slate-900/40 border border-white/5 rounded-3xl p-8 shadow-2xl relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div>
            <h3 className="text-[11px] font-black text-indigo-400 uppercase italic tracking-widest leading-none mb-1">Execution & Persistence Console</h3>
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-black text-white tracking-tighter uppercase">{viewMode === 'startup' ? t.tasks.startupTitle : t.tasks.title}</h2>
              <span className="text-[10px] bg-indigo-500/10 text-indigo-400 px-2.5 py-1 rounded-lg border border-indigo-500/20 font-black uppercase shadow-lg shadow-indigo-500/5 animate-pulse">
                {viewMode === 'startup' ? t.tasks.startupBadge : t.tasks.taskBadge}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center bg-white/5 rounded-2xl border border-white/5 p-1">
              <button 
                onClick={() => setViewMode('startup')}
                data-tooltip-title={t.tasks.startupTitle}
                data-tooltip-desc={lang === 'KO' ? '윈도우 부팅 시 자동 시작되는 응용 프로그램 목록 및 시작 레지스트리 관리' : 'Manage applications registered to launch automatically on Windows boot'}
                className={`px-5 py-2.5 text-[11px] font-black uppercase rounded-xl transition-all ${viewMode === 'startup' ? 'bg-indigo-600 text-white shadow-xl' : 'text-slate-500 hover:text-slate-300'}`}
              >
                STARTUP
              </button>
              <button 
                onClick={() => setViewMode('tasks')}
                data-tooltip-title={t.tasks.title}
                data-tooltip-desc={lang === 'KO' ? '윈도우 스케줄러에 등록된 작업 목록 조회, 비활성화 및 정리' : 'Inspect, disable, and clean tasks registered in Windows Task Scheduler'}
                className={`px-5 py-2.5 text-[11px] font-black uppercase rounded-xl transition-all ${viewMode === 'tasks' ? 'bg-indigo-600 text-white shadow-xl' : 'text-slate-500 hover:text-slate-300'}`}
              >
                TASKS
              </button>
            </div>

            <div className="relative">
              <SYSTEM_ICONS.Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input 
                type="text" 
                placeholder={lang === 'KO' ? '검색...' : 'Filter items...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-white/5 border border-white/5 rounded-2xl pl-11 pr-4 py-3 text-[12px] text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 w-full md:w-64 transition-all"
              />
            </div>

            <button 
              onClick={refresh}
              disabled={loading || isExecuting}
              data-tooltip-title={lang === 'KO' ? '목록 새로고침' : 'Refresh Task List'}
              data-tooltip-desc={lang === 'KO' ? '시스템의 최신 작업 및 시작 프로그램 목록을 다시 동기화합니다.' : 'Resynchronizes the active task and startup application registry entries.'}
              className="p-3.5 bg-white/5 hover:bg-white/10 rounded-2xl transition-all border border-white/5 disabled:opacity-50 group/refresh"
            >
              <SYSTEM_ICONS.Refresh className={`w-5 h-5 text-slate-400 ${loading ? 'animate-spin' : 'group-hover/refresh:rotate-180 transition-transform duration-500'}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div 
          className="bg-slate-900/40 border border-white/5 rounded-[2rem] p-6 shadow-xl flex items-center gap-5 group hover:bg-slate-900/60 transition-all"
          data-tooltip-title={t.tasks.totalEntryPoints}
          data-tooltip-desc={lang === 'KO' ? '시스템에 등록된 전체 시작 프로그램 또는 작업 스케줄 수' : 'Total registered startup applications or scheduled tasks in the system.'}
        >
          <div className="w-14 h-14 bg-indigo-600/20 rounded-2xl flex items-center justify-center border border-indigo-500/20 group-hover:scale-110 transition-transform">
             <SYSTEM_ICONS.Play className="w-7 h-7 text-indigo-500" />
          </div>
          <div>
            <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest">{t.tasks.totalEntryPoints}</p>
            <p className="text-2xl font-black text-white tracking-tighter">{viewMode === 'startup' ? startupApps.length : tasks.length}</p>
          </div>
        </div>
        <div 
          className="bg-slate-900/40 border border-white/5 rounded-[2rem] p-6 shadow-xl flex items-center gap-5 group hover:bg-slate-900/60 transition-all"
          data-tooltip-title={t.tasks.performanceImpact}
          data-tooltip-desc={lang === 'KO' ? '부팅 속도 및 백그라운드 리소스 점유 영향 평가 등급' : 'Evaluation rating of boot speed and background resource consumption impact.'}
        >
          <div className="w-14 h-14 bg-emerald-600/20 rounded-2xl flex items-center justify-center border border-emerald-500/20 group-hover:scale-110 transition-transform">
             <SYSTEM_ICONS.Success className="w-7 h-7 text-emerald-500" />
          </div>
          <div>
            <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest">{t.tasks.performanceImpact}</p>
            <p className={`text-2xl font-black tracking-tighter tabular-nums ${
              viewMode === 'startup' 
                ? (startupApps.filter(a => a.Enabled).length > 8 ? 'text-rose-400' : startupApps.filter(a => a.Enabled).length > 4 ? 'text-amber-400' : 'text-emerald-400')
                : 'text-emerald-400'
            }`}>
              {loading ? '--' : (
                viewMode === 'startup' 
                  ? (startupApps.filter(a => a.Enabled).length > 8 ? t.tasks.impactHigh : startupApps.filter(a => a.Enabled).length > 4 ? t.tasks.impactModerate : t.tasks.impactLow) 
                  : (tasks.filter(t => t.State === 'Ready').length > 50 ? t.tasks.impactModerate : t.tasks.impactLow)
              )}
            </p>
          </div>
        </div>
        <div 
          className="bg-slate-900/40 border border-white/5 rounded-[2rem] p-6 shadow-xl flex items-center gap-5 group hover:bg-slate-900/60 transition-all"
          data-tooltip-title={t.tasks.autoSecurity}
          data-tooltip-desc={lang === 'KO' ? '윈도우 핵심 시스템 작업 오삭제 방지 및 안전 무결성 검증' : 'System-critical task protection preventing accidental deletion.'}
        >
          <div className="w-14 h-14 bg-rose-600/20 rounded-2xl flex items-center justify-center border border-rose-500/20 group-hover:scale-110 transition-transform">
             <SYSTEM_ICONS.Shield className="w-7 h-7 text-rose-500" />
          </div>
          <div>
            <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest">{t.tasks.autoSecurity}</p>
            <p className="text-2xl font-black text-rose-400 tracking-tighter uppercase">SECURED</p>
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-slate-900/40 border border-white/5 rounded-3xl overflow-hidden shadow-2xl">
        {/* Batch Selection & Action Toolbar */}
        <div className="px-6 py-3 bg-slate-900/90 border-b border-white/5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={toggleSelectAll}
                className="w-4 h-4 rounded border-slate-700 bg-black/50 text-indigo-600 focus:ring-indigo-500/50 cursor-pointer accent-indigo-600"
              />
              <span className="text-[11px] font-bold text-slate-300">
                {lang === 'KO' ? '전체 선택' : 'Select All'}
              </span>
            </label>
            {selectedKeys.size > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 animate-in fade-in">
                {lang === 'KO' ? `${selectedKeys.size}개 선택됨` : `${selectedKeys.size} selected`}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleBatchAction('enable')}
              disabled={selectedKeys.size === 0 || isBatchProcessing}
              className="px-3 py-1.5 bg-emerald-950/40 hover:bg-emerald-600 border border-emerald-500/30 text-emerald-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
            >
              <SYSTEM_ICONS.Check className="w-3.5 h-3.5" />
              {lang === 'KO' ? '선택 활성화' : 'Enable Selected'}
            </button>
            <button
              onClick={() => handleBatchAction('disable')}
              disabled={selectedKeys.size === 0 || isBatchProcessing}
              className="px-3 py-1.5 bg-amber-950/40 hover:bg-amber-600 border border-amber-500/30 text-amber-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
            >
              <SYSTEM_ICONS.Bolt className="w-3.5 h-3.5" />
              {lang === 'KO' ? '선택 비활성화' : 'Disable Selected'}
            </button>
            <button
              onClick={() => handleBatchAction('delete')}
              disabled={selectedKeys.size === 0 || isBatchProcessing}
              className="px-3 py-1.5 bg-rose-950/50 hover:bg-rose-600 border border-rose-500/40 text-rose-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
            >
              <SYSTEM_ICONS.Trash className="w-3.5 h-3.5" />
              {lang === 'KO' ? '선택 삭제' : 'Delete Selected'}
            </button>
          </div>
        </div>

        <div className="max-h-[600px] overflow-y-auto custom-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-slate-900 z-10 border-b border-white/5">
              <tr className="text-[10px] uppercase tracking-widest text-slate-500">
                <th className="px-4 py-5 font-black text-center w-12">#</th>
                <th className="px-3 py-5 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 rounded border-slate-700 bg-black/50 text-indigo-600 focus:ring-indigo-500/50 cursor-pointer accent-indigo-600 align-middle"
                    title={lang === 'KO' ? '전체 선택/해제' : 'Select/Deselect All'}
                  />
                </th>
                <th className="px-6 py-5 font-black">{viewMode === 'tasks' ? t.tasks.taskName : t.tasks.startupApp}</th>
                <th className="px-6 py-5 font-black text-center w-32">Status</th>
                <th className="px-6 py-5 font-black">{viewMode === 'tasks' ? t.tasks.importance : t.tasks.startupLoc}</th>
                <th className="px-6 py-5 font-black text-right w-48">{t.tasks.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-4 py-6 text-center"><div className="h-5 w-6 bg-white/5 rounded mx-auto" /></td>
                    <td className="px-3 py-6 text-center"><div className="h-4 w-4 bg-white/5 rounded mx-auto" /></td>
                    <td className="px-6 py-6"><div className="h-4 w-48 bg-white/5 rounded" /></td>
                    <td className="px-6 py-6"><div className="h-5 w-20 bg-white/5 rounded-full mx-auto" /></td>
                    <td className="px-6 py-6"><div className="h-4 w-32 bg-white/5 rounded" /></td>
                    <td className="px-6 py-6"><div className="h-10 w-24 bg-white/5 rounded ml-auto" /></td>
                  </tr>
                ))
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-8 py-20 text-center text-slate-500 uppercase font-black tracking-widest text-[11px]">
                    {viewMode === 'tasks' ? t.tasks.noTasks : (lang === 'KO' ? '시작 프로그램이 없습니다' : 'No startup applications found')}
                  </td>
                </tr>
              ) : (
                filteredItems.map((item: any, idx) => {
                  const itemKey = getItemKey(item);
                  const isSelected = selectedKeys.has(itemKey);

                  if (viewMode === 'tasks') {
                    const task = item as TaskInfo;
                    const importance = getImportance(task);
                    return (
                      <tr 
                        key={itemKey || idx} 
                        onClick={() => toggleSelect(itemKey)}
                        className={`transition-colors group/row cursor-pointer select-none ${
                          isSelected ? 'bg-indigo-950/30 hover:bg-indigo-900/30' : 'hover:bg-white/5'
                        }`}
                      >
                        {/* 1열: 1번으로 시작하는 순번 */}
                        <td className="px-4 py-6 text-center">
                          <span className={`inline-flex items-center justify-center w-6 h-6 rounded-lg text-[10px] font-mono font-black transition-all ${
                            isSelected
                              ? 'bg-indigo-600 text-white shadow-md'
                              : 'bg-white/5 text-slate-400 group-hover/row:text-indigo-300 group-hover/row:bg-indigo-900/30'
                          }`}>
                            {idx + 1}
                          </span>
                        </td>
                        {/* 2열: 체크 박스 */}
                        <td className="px-3 py-6 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelect(itemKey)}
                            className="w-4 h-4 rounded border-slate-700 bg-black/50 text-indigo-600 focus:ring-indigo-500/50 cursor-pointer accent-indigo-600 align-middle"
                          />
                        </td>
                        <td className="px-6 py-6">
                          <p className="text-[12px] font-black text-white leading-tight mb-1 group-hover/row:text-indigo-400 transition-colors">{task.TaskName}</p>
                          <p className="text-[10px] text-slate-500 font-mono truncate max-w-sm" title={task.TaskPath}>{task.TaskPath}</p>
                        </td>
                        <td className="px-6 py-6 text-center">
                          <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-tighter border shadow-sm ${
                            task.State === 'Ready' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 
                            task.State === 'Disabled' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20 opacity-60' : 
                            'bg-blue-500/10 text-blue-400 border-blue-500/20'
                          }`}>
                            {task.State}
                          </span>
                        </td>
                        <td className="px-6 py-6">
                           {importance === 'critical' ? (
                             <span className="flex items-center gap-1.5 text-rose-400 font-black text-[10px] uppercase tracking-widest">
                               <SYSTEM_ICONS.Shield className="w-3.5 h-3.5" />
                               VERIFIED SYSTEM
                             </span>
                           ) : importance === 'safe' ? (
                             <span className="flex items-center gap-1.5 text-emerald-400 font-black text-[10px] uppercase tracking-widest">
                               <SYSTEM_ICONS.Success className="w-3.5 h-3.5" />
                               OPTIMIZE READY
                             </span>
                           ) : (
                             <span className="flex items-center gap-1.5 text-slate-500 font-black text-[10px] uppercase tracking-widest">
                               <SYSTEM_ICONS.Question className="w-3.5 h-3.5 opacity-50" />
                               UNSPECIFIED USER
                             </span>
                           )}
                        </td>
                        <td className="px-6 py-6" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-2 opacity-0 group-hover/row:opacity-100 transition-all">
                            {task.State === 'Disabled' ? (
                              <button 
                                onClick={() => handleTaskAction(task, 'enable')}
                                data-tooltip-title={lang === 'KO' ? '작업 복원 (활성화)' : 'Restore Task'}
                                data-tooltip-desc={lang === 'KO' ? `스케줄러 작업 '${task.TaskName}'을 다시 활성화하여 자동 실행되도록 복원합니다.` : `Re-enables task '${task.TaskName}' in Windows Task Scheduler.`}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase rounded-xl transition-all shadow-lg active:scale-95"
                              >
                                RESTORE
                              </button>
                            ) : (
                              <button 
                                onClick={() => handleTaskAction(task, 'disable')}
                                data-tooltip-title={lang === 'KO' ? '작업 비활성화' : 'Disable Task'}
                                data-tooltip-desc={lang === 'KO' ? `스케줄러 작업 '${task.TaskName}'의 백그라운드 자동 실행을 비활성화합니다.` : `Disables scheduled background execution of '${task.TaskName}'.`}
                                className="px-4 py-2 bg-slate-800 hover:bg-amber-600 text-slate-300 hover:text-white text-[10px] font-black uppercase rounded-xl transition-all active:scale-95 border border-white/5 group-hover/row:shadow-amber-500/20"
                              >
                                DISABLE
                              </button>
                            )}
                             <button 
                              onClick={() => handleTaskAction(task, 'delete')}
                              disabled={importance === 'critical'}
                              data-tooltip-title={lang === 'KO' ? '작업 완전 삭제' : 'Delete Task'}
                              data-tooltip-desc={lang === 'KO' ? `스케줄러에서 '${task.TaskName}' 작업을 완전히 제거합니다.` : `Permanently deletes '${task.TaskName}' from Task Scheduler.`}
                              className={`p-2 bg-rose-500/10 hover:bg-rose-600 text-rose-500 hover:text-white rounded-xl transition-all border border-rose-500/20 ${importance === 'critical' ? 'opacity-20 cursor-not-allowed' : ''}`}
                            >
                              <SYSTEM_ICONS.Trash className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  } else {
                    const app = item as StartupApp;
                    return (
                      <tr 
                        key={itemKey || idx} 
                        onClick={() => toggleSelect(itemKey)}
                        className={`transition-colors group/row cursor-pointer select-none ${
                          isSelected ? 'bg-indigo-950/30 hover:bg-indigo-900/30' : 'hover:bg-white/5'
                        }`}
                      >
                        {/* 1열: 1번으로 시작하는 순번 */}
                        <td className="px-4 py-6 text-center">
                          <span className={`inline-flex items-center justify-center w-6 h-6 rounded-lg text-[10px] font-mono font-black transition-all ${
                            isSelected
                              ? 'bg-indigo-600 text-white shadow-md'
                              : 'bg-white/5 text-slate-400 group-hover/row:text-indigo-300 group-hover/row:bg-indigo-900/30'
                          }`}>
                            {idx + 1}
                          </span>
                        </td>
                        {/* 2열: 체크 박스 */}
                        <td className="px-3 py-6 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelect(itemKey)}
                            className="w-4 h-4 rounded border-slate-700 bg-black/50 text-indigo-600 focus:ring-indigo-500/50 cursor-pointer accent-indigo-600 align-middle"
                          />
                        </td>
                        <td className="px-6 py-6">
                          <p className="text-[12px] font-black text-white leading-tight mb-1 group-hover/row:text-indigo-400 transition-colors uppercase">{app.Name}</p>
                          <p className="text-[10px] text-slate-500 font-mono truncate max-w-sm" title={app.Command}>{app.Command}</p>
                        </td>
                        <td className="px-6 py-6 text-center">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter shadow-sm border ${
                            app.Enabled ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border-rose-500/20 opacity-60'
                          }`}>
                            {app.Enabled ? t.tasks.startupBadge : 'Disabled'}
                          </span>
                        </td>
                        <td className="px-6 py-6">
                           <span className="text-[10px] font-black text-indigo-400/70 uppercase tracking-widest">{app.Location}</span>
                        </td>
                        <td className="px-6 py-6" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-2 opacity-0 group-hover/row:opacity-100 transition-all">
                             {app.Enabled ? (
                               <button 
                                 onClick={() => handleStartupToggle(app, 'disable')}
                                 data-tooltip-title={lang === 'KO' ? '시작 프로그램 비활성화' : 'Disable Startup Entry'}
                                 data-tooltip-desc={lang === 'KO' ? `'${app.Name}'이(가) 윈도우 시작 시 자동 실행되지 않도록 차단합니다.` : `Prevents '${app.Name}' from automatically running on Windows startup.`}
                                 className="px-4 py-2 bg-slate-800 hover:bg-amber-600 text-slate-300 hover:text-white text-[10px] font-black uppercase rounded-xl transition-all active:scale-95 border border-white/5"
                               >
                                 DISABLE
                               </button>
                             ) : (
                               <button 
                                 onClick={() => handleStartupToggle(app, 'enable')}
                                 data-tooltip-title={lang === 'KO' ? '시작 프로그램 복원' : 'Restore Startup Entry'}
                                 data-tooltip-desc={lang === 'KO' ? `'${app.Name}'의 윈도우 시작 시 자동 실행을 다시 활성화합니다.` : `Re-enables '${app.Name}' to automatically run on startup.`}
                                 className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase rounded-xl transition-all shadow-lg active:scale-95"
                               >
                                 RESTORE
                               </button>
                             )}
                             <button 
                              onClick={() => handleStartupDelete(app)}
                              data-tooltip-title={lang === 'KO' ? '시작 레지스트리 항목 삭제' : 'Delete Startup Entry'}
                              data-tooltip-desc={lang === 'KO' ? `'${app.Name}' 시작 프로그램 등록 정보를 레지스트리/폴더에서 완전히 제거합니다.` : `Permanently removes '${app.Name}' startup registration entry.`}
                              className="p-2 bg-rose-500/10 hover:bg-rose-600 text-rose-500 hover:text-white rounded-xl transition-all border border-rose-500/20"
                            >
                              <SYSTEM_ICONS.Trash className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-8 py-4 bg-slate-900 border-t border-white/5 flex items-center justify-between">
            <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest">
              {filteredItems.length} Managed Persistence Vectors • {viewMode.toUpperCase()} VIEW
            </p>
            <p className="text-[10px] text-slate-600 font-bold uppercase">Pro Control Unit Enabled</p>
        </div>
      </div>
      
      {/* Footer Hint */}
      <div className="p-6 rounded-3xl bg-indigo-950/20 border border-indigo-500/20 flex gap-5 shadow-inner">
        <div className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-600/30">
          <SYSTEM_ICONS.Shield className="w-6 h-6 text-white" />
        </div>
        <div className="space-y-1">
          <h4 className="text-[11px] font-black text-indigo-400 uppercase tracking-widest">{t.tasks.startupHintTitle}</h4>
          <p className="text-[10px] text-slate-400 max-w-3xl leading-relaxed font-medium capitalize">
            {t.tasks.startupHintDesc}
          </p>
        </div>
      </div>
    </div>
  );
};

export default TasksTab;
