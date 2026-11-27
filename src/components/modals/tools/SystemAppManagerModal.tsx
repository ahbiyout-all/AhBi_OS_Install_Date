
import { systemApi } from '@/services/systemApi';
import React, { useState, useEffect, useMemo } from 'react';
import { SYSTEM_ICONS, I18N, REPRESENTATIVE_APPS, AppCategory, AppMetadata } from '@/constants';
import { Language } from '@/types';

interface SystemAppManagerModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
  targetDrive: string;
  runCommand: (cmd: string, description: string) => Promise<boolean>;
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
}

const SystemAppManagerModal: React.FC<SystemAppManagerModalProps> = ({ isOpen, lang, onClose, targetDrive, runCommand, runSystemAction }) => {
  const [appStatusMap, setAppStatusMap] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [localLoading, setLocalLoading] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<AppCategory | 'ALL'>('ALL');
  
  const t = I18N[lang];

  const categories: Array<{ id: AppCategory | 'ALL', label: string }> = [
    { id: 'ALL', label: lang === 'KO' ? '전체 앱' : 'All Apps' },
    { id: 'CORE', label: lang === 'KO' ? '핵심 시스템' : 'Core' },
    { id: 'CONSUMER', label: lang === 'KO' ? '소비자용' : 'Consumer' },
    { id: 'AI_NEW', label: lang === 'KO' ? 'AI / 신규 앱' : 'AI & New' },
    { id: 'UTILITY', label: lang === 'KO' ? '유틸리티' : 'Utility' },
  ];

  const fetchAppStatus = async () => {
    if (!systemApi) return;
    setIsLoading(true);
    
    const psCmd = `
      $ErrorActionPreference = "SilentlyContinue";
      $apps = Get-AppxPackage -AllUsers | Select-Object Name, PackageFullName
      $prov = Get-AppxProvisionedPackage -Online | Select-Object DisplayName, PackageName
      @{
        Installed = $apps;
        Provisioned = $prov;
      } | ConvertTo-Json -Compress
    `.trim();
    
    const res = await runSystemAction('app-manager-fetch-status', { cmd: { ps: psCmd, cmd: psCmd } }, 'APP_MANAGER_FETCH_STATUS', true);
    
    if (res.success && res.output) {
      try {
        const raw = res.output.trim();
        const data = JSON.parse(raw);
        const installedList = Array.isArray(data.Installed) ? data.Installed : (data.Installed ? [data.Installed] : []);
        const provisionedList = Array.isArray(data.Provisioned) ? data.Provisioned : (data.Provisioned ? [data.Provisioned] : []);
        
        const newMap: Record<string, boolean> = {};
        REPRESENTATIVE_APPS.forEach(app => {
          const isInstalled = installedList.some((a: any) => 
            (a.Name && a.Name.toLowerCase().includes(app.name.toLowerCase())) || 
            (a.PackageFullName && a.PackageFullName.toLowerCase().includes(app.name.toLowerCase()))
          );
          const isProvisioned = provisionedList.some((p: any) =>
            (p.DisplayName && p.DisplayName.toLowerCase().includes(app.name.toLowerCase())) ||
            (p.PackageName && p.PackageName.toLowerCase().includes(app.name.toLowerCase()))
          );
          newMap[app.name] = isInstalled || isProvisioned;
        });
        setAppStatusMap(newMap);
      } catch (e) {
        setAppStatusMap({});
      }
    }
    setIsLoading(false);
  };

  useEffect(() => {
    if (isOpen) fetchAppStatus();
  }, [isOpen]);

  const filteredApps = useMemo(() => {
    if (activeCategory === 'ALL') return REPRESENTATIVE_APPS;
    return REPRESENTATIVE_APPS.filter(a => a.category === activeCategory);
  }, [activeCategory]);

  const handleAction = async (app: AppMetadata, type: 'RESTORE' | 'INSTALL' | 'REMOVE') => {
    setLocalLoading(app.name);
    
    const friendlyName = lang === 'KO' ? app.friendlyNames.ko : app.friendlyNames.en;
    let targetCmd = "";
    
    switch(type) {
      case 'RESTORE': targetCmd = app.restoreCmd; break;
      case 'INSTALL': targetCmd = app.installCmd; break;
      case 'REMOVE': targetCmd = app.removeCmd; break;
    }
    
    const fullScript = `
      $OutputEncoding = [System.Text.UTF8Encoding]::new($false);
      [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false);
      Write-Host "--- AHBIYOUT APP TASK: ${type} ---" -ForegroundColor Cyan;
      Write-Host "Target: ${friendlyName}" -ForegroundColor White;
      Write-Host "";
      ${targetCmd};
      Write-Host "";
      Write-Host "Operation finished. You may close this window." -ForegroundColor Green;
    `.trim();

    const bytes = new Uint8Array(fullScript.length * 2);
    for (let i = 0; i < fullScript.length; i++) {
      const code = fullScript.charCodeAt(i);
      bytes[i * 2] = code & 0xff;
      bytes[i * 2 + 1] = (code >> 8) & 0xff;
    }
    let binary = '';
    for (let j = 0; j < bytes.length; j++) binary += String.fromCharCode(bytes[j]);
    const encodedScript = btoa(binary);
    
    const externalCmd = `Start-Process powershell.exe -ArgumentList "-NoProfile", "-ExecutionPolicy", "Bypass", "-NoExit", "-EncodedCommand", "${encodedScript}"`.trim();

    const success = await runCommand(externalCmd, `APP_${type}_${app.name}`);
    if (success) setTimeout(fetchAppStatus, 5000);
    setLocalLoading(null);
  };

  const restoreAllApps = async () => {
    setLocalLoading('ALL_RESTORE');
    const fullScript = `
      $OutputEncoding = [System.Text.UTF8Encoding]::new($false);
      [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false);
      Write-Host "--- AHBIYOUT APP TASK: RESTORE ALL APPS ---" -ForegroundColor Cyan;
      Write-Host "This will re-register all built-in Windows apps. It may take a few minutes." -ForegroundColor Yellow;
      Write-Host "";
      Get-AppXPackage -AllUsers | Foreach {Add-AppxPackage -DisableDevelopmentMode -Register "$($_.InstallLocation)\\AppXManifest.xml" -ErrorAction SilentlyContinue};
      Write-Host "";
      Write-Host "Operation finished. You may close this window." -ForegroundColor Green;
    `.trim();

    const bytes = new Uint8Array(fullScript.length * 2);
    for (let i = 0; i < fullScript.length; i++) {
      const code = fullScript.charCodeAt(i);
      bytes[i * 2] = code & 0xff;
      bytes[i * 2 + 1] = (code >> 8) & 0xff;
    }
    let binary = '';
    for (let j = 0; j < bytes.length; j++) binary += String.fromCharCode(bytes[j]);
    const encodedScript = btoa(binary);
    
    const externalCmd = `Start-Process powershell.exe -ArgumentList "-NoProfile", "-ExecutionPolicy", "Bypass", "-NoExit", "-EncodedCommand", "${encodedScript}"`.trim();

    const success = await runCommand(externalCmd, 'APP_RESTORE_ALL');
    if (success) setTimeout(fetchAppStatus, 5000);
    setLocalLoading(null);
  };

  if (!isOpen) return null;

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
        <div className="p-6 border-b border-white/5 flex items-center justify-between bg-gradient-to-r from-emerald-900/20 to-transparent shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-600 rounded-lg shadow-lg"><SYSTEM_ICONS.Refresh className="w-6 h-6 text-white" /></div>
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <h2 className="text-sm font-black text-white uppercase tracking-tighter">{t.clean.appModalTitle}</h2>
                <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded text-[8px] font-black text-emerald-400 uppercase tracking-tighter">SAFE MODE</span>
              </div>
              <p className="text-[10px] text-slate-500 uppercase font-mono tracking-widest">Provisioned Store Backtracking v9.0</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full text-slate-500 transition-colors"><SYSTEM_ICONS.Close className="w-6 h-6" /></button>
        </div>

        <div className="px-6 py-3 bg-black/40 border-b border-white/5 flex justify-between items-center overflow-x-auto no-scrollbar shrink-0">
          <div className="flex gap-2">
            {categories.map(cat => (
              <button key={cat.id} onClick={() => setActiveCategory(cat.id)} className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all whitespace-nowrap border ${activeCategory === cat.id ? 'bg-emerald-600 text-white border-emerald-500 shadow-lg' : 'bg-white/5 text-slate-500 border-white/5 hover:bg-white/10'}`}>
                {cat.label}
              </button>
            ))}
          </div>
          <button onClick={restoreAllApps} disabled={localLoading !== null} className="px-4 py-2 bg-blue-600/20 border border-blue-500/30 text-blue-400 hover:bg-blue-600 hover:text-white text-[9px] font-black uppercase rounded-xl transition-all shadow-sm whitespace-nowrap flex items-center gap-2">
            <SYSTEM_ICONS.Refresh className={`w-3 h-3 ${localLoading === 'ALL_RESTORE' ? 'animate-spin' : ''}`} />
            {lang === 'KO' ? '전체 기본 앱 복구' : 'Restore All Default Apps'}
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-3 custom-scrollbar bg-black/20">
          {isLoading ? (
            <div className="h-full flex flex-col items-center justify-center space-y-4 opacity-50">
              <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-[10px] font-black uppercase tracking-widest">{t.clean.loadingData}</span>
            </div>
          ) : (
            filteredApps.map((app) => {
              const isInstalled = appStatusMap[app.name];
              return (
                <div key={app.name} className="p-4 bg-black/40 border border-white/5 rounded-2xl flex items-center justify-between group hover:bg-black/60 transition-all border-l-4 border-l-transparent hover:border-l-emerald-500">
                  <div className="flex-1 min-w-0 pr-6">
                    <div className="flex items-center gap-3">
                      <span className={`text-xs font-black ${isInstalled ? 'text-white' : 'text-slate-500'}`}>{lang === 'KO' ? app.friendlyNames.ko : app.friendlyNames.en}</span>
                      <span className={`text-[7px] px-1.5 py-0.5 rounded font-bold uppercase ${isInstalled ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/20' : 'bg-slate-700/20 text-slate-500 border border-white/5'}`}>
                        {isInstalled ? 'Active / Provisioned' : 'Not Found'}
                      </span>
                      {app.category === 'CORE' && (
                        <span className="text-[7px] px-1.5 py-0.5 rounded font-bold uppercase bg-rose-900/20 text-rose-400 border border-rose-500/20">
                          {lang === 'KO' ? '핵심 앱 (삭제 불가)' : 'Core App (Undeletable)'}
                        </span>
                      )}
                    </div>
                    <span className="text-[8px] text-slate-700 font-mono truncate block mt-1 uppercase tracking-widest">{app.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {localLoading === app.name ? (
                      <div className="px-16 flex items-center"><div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div></div>
                    ) : (
                      <>
                        <button onClick={() => handleAction(app, 'RESTORE')} className="px-4 py-2 bg-blue-600/10 border border-blue-500/20 text-blue-400 hover:bg-blue-600 hover:text-white text-[9px] font-black uppercase rounded-xl transition-all shadow-sm">{t.clean.reinstall}</button>
                        <button onClick={() => handleAction(app, 'INSTALL')} className="px-4 py-2 bg-emerald-600/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-600 hover:text-white text-[9px] font-black uppercase rounded-xl transition-all shadow-sm">{t.clean.install}</button>
                        <button onClick={() => handleAction(app, 'REMOVE')} disabled={!isInstalled || app.category === 'CORE'} className="px-4 py-2 bg-rose-900/10 border border-rose-500/20 text-rose-400 hover:bg-rose-600 hover:text-white text-[9px] font-black uppercase rounded-xl transition-all disabled:opacity-20 shadow-sm">{t.clean.uninstall}</button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="p-5 bg-black/60 border-t border-white/5 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2 text-[9px] font-black text-slate-500 uppercase tracking-widest italic">
            <SYSTEM_ICONS.Warning className="w-3.5 h-3.5" />
            {lang === 'KO' ? '작업은 사용자가 진행 상황을 확인할 수 있도록 외부 터미널 창에서 실행됩니다.' : 'Tasks are executed in an external window to allow users to see progress.'}
          </div>
          <button onClick={fetchAppStatus} disabled={isLoading} className="px-8 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black uppercase rounded-xl shadow-xl flex items-center gap-3 active:scale-95 transition-all">
            <SYSTEM_ICONS.Refresh className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            {lang === 'KO' ? '상태 갱신' : 'REFRESH STATUS'}
          </button>
        </div>
    </div>
  );
};

export default SystemAppManagerModal;
