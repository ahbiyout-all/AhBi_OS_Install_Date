
import React, { useState } from 'react';
import { SYSTEM_ICONS, I18N, PS_MANIFEST_FINDER } from '@/constants';
import { Language } from '@/types';
import { systemApi } from '@/services/systemApi';

interface EdgeManagerModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
  hasPowerShell?: boolean;
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
}

const EdgeManagerModal: React.FC<EdgeManagerModalProps> = ({ isOpen, lang, onClose, hasPowerShell, runSystemAction }) => {
  const [isLoading, setIsLoading] = useState<string | null>(null);
  const t = I18N[lang];

  const getPowerShellCommand = (id: string) => {
    switch (id) {
      case 'kill':
        return 'taskkill /f /im msedge.exe /t 2>$null; taskkill /f /im msedgewebview2.exe /t 2>$null; taskkill /f /im edgeupdate.exe /t 2>$null';
      case 'boost':
        return 'reg add "HKCU\\SOFTWARE\\Microsoft\\Edge\\Main" /v PerformanceMode /t REG_DWORD /d 1 /f; reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge" /v StartupBoostEnabled /t REG_DWORD /d 0 /f; reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Edge" /v BackgroundModeEnabled /t REG_DWORD /d 0 /f';
      case 'clean':
        return '$paths = @("$env:LOCALAPPDATA\\Microsoft\\Edge\\User Data\\Default\\Cache", "$env:LOCALAPPDATA\\Microsoft\\Edge\\User Data\\Default\\Code Cache", "$env:LOCALAPPDATA\\Microsoft\\Edge\\User Data\\Default\\GPUCache"); foreach ($p in $paths) { if (Test-Path $p) { Remove-Item -Path "$p\\*" -Recurse -Force -ErrorAction SilentlyContinue } }';
      case 'reset':
        return 'Remove-Item -Path "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Edge" -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item -Path "HKCU:\\SOFTWARE\\Policies\\Microsoft\\Edge" -Recurse -Force -ErrorAction SilentlyContinue; Remove-Item -Path "HKLM:\\SOFTWARE\\Policies\\Microsoft\\EdgeUpdate" -Recurse -Force -ErrorAction SilentlyContinue';
      case 'repair':
        return 'Get-AppxPackage -Name "*MicrosoftEdge*" -AllUsers | Foreach {Add-AppxPackage -DisableDevelopmentMode -Register "$($_.InstallLocation)\\AppXManifest.xml" -ErrorAction SilentlyContinue}';
      case 'webview2':
        return 'taskkill /f /im msedgewebview2.exe /t 2>$null; $wv2 = Get-ChildItem -Path "${env:ProgramFiles(x86)}\\Microsoft\\EdgeWebView\\Application\\*\\Installer\\setup.exe" -ErrorAction SilentlyContinue | Select-Object -Last 1; if ($wv2) { Start-Process -FilePath $wv2.FullName -ArgumentList "--repair --system-level" -Wait -WindowStyle Hidden }';
      case 'updateFix':
        return 'Stop-Service -Name "edgeupdate", "edgeupdatem" -Force -ErrorAction SilentlyContinue; Get-ScheduledTask -TaskPath "\\" -ErrorAction SilentlyContinue | Where-Object {$_.TaskName -match "MicrosoftEdgeUpdate"} | Enable-ScheduledTask -ErrorAction SilentlyContinue; Start-Service -Name "edgeupdate" -ErrorAction SilentlyContinue';
      default:
        return '';
    }
  };

  const handleAction = async (id: string, description: string) => {
    setIsLoading(id);
    const cmd = getPowerShellCommand(id);
    await runSystemAction('edge-manager-action', { cmd: { ps: cmd, cmd } }, `EDGE_${description}`);
    setIsLoading(null);
  };

  if (!isOpen) return null;

  // Tailwind safelist: bg-rose-500/10 text-rose-500 bg-amber-500/10 text-amber-500 bg-blue-500/10 text-blue-500 bg-purple-500/10 text-purple-500 bg-emerald-500/10 text-emerald-500 bg-indigo-500/10 text-indigo-500 bg-cyan-500/10 text-cyan-500
  const tools = [
    {
      id: 'kill',
      icon: <SYSTEM_ICONS.Close />,
      title: t.clean.edgeTools.kill,
      desc: t.clean.edgeTools.killDesc,
      color: 'rose'
    },
    {
      id: 'boost',
      icon: <SYSTEM_ICONS.Bolt />,
      title: t.clean.edgeTools.boost,
      desc: t.clean.edgeTools.boostDesc,
      color: 'amber'
    },
    {
      id: 'clean',
      icon: <SYSTEM_ICONS.Clean />,
      title: t.clean.edgeTools.clean,
      desc: t.clean.edgeTools.cleanDesc,
      color: 'blue'
    },
    {
      id: 'reset',
      icon: <SYSTEM_ICONS.Refresh />,
      title: t.clean.edgeTools.reset,
      desc: t.clean.edgeTools.resetDesc,
      color: 'purple'
    },
    {
      id: 'repair',
      icon: <SYSTEM_ICONS.Shield />,
      title: t.clean.edgeTools.repair,
      desc: t.clean.edgeTools.repairDesc,
      color: 'emerald'
    },
    {
      id: 'webview2',
      icon: <SYSTEM_ICONS.Refresh />,
      title: t.clean.edgeTools.webview2,
      desc: t.clean.edgeTools.webview2Desc,
      color: 'indigo'
    },
    {
      id: 'updateFix',
      icon: <SYSTEM_ICONS.Bolt />,
      title: t.clean.edgeTools.updateFix,
      desc: t.clean.edgeTools.updateFixDesc,
      color: 'cyan'
    }
  ];

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
        <div className="p-6 border-b border-white/5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 rounded-lg"><SYSTEM_ICONS.Monitor className="w-5 h-5 text-white" /></div>
            <div>
                <div className="flex items-center gap-2 mb-0.5">
                  <h2 className="text-sm font-black text-white uppercase tracking-tighter">{t.clean.edgeModalTitle}</h2>
                  <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded text-[8px] font-black text-emerald-400 uppercase tracking-tighter">SAFE MODE</span>
                </div>
                <p className="text-[10px] text-slate-500 uppercase font-mono">Precision Optimization & Recovery</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full transition-colors"><SYSTEM_ICONS.Close className="w-5 h-5" /></button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1 min-h-0">
          {tools.map((tool) => (
            <div key={tool.id} className="p-5 bg-white/5 border border-white/5 rounded-2xl flex items-start gap-5 hover:bg-white/10 transition-all group">
              <div className={`p-3 bg-${tool.color}-500/10 text-${tool.color}-500 rounded-xl group-hover:scale-110 transition-transform shrink-0`}>
                {React.cloneElement(tool.icon as React.ReactElement<any>, { className: 'w-6 h-6' })}
              </div>
              <div className="flex-1 min-w-0 pr-2">
                <h3 className="text-xs font-black text-white uppercase tracking-tight mb-1">{tool.title}</h3>
                <p className="text-[10px] text-slate-500 leading-relaxed break-keep">{tool.desc}</p>
              </div>
              <button
                onClick={() => handleAction(tool.id, tool.id.toUpperCase())}
                disabled={isLoading !== null}
                className={`px-5 py-2.5 bg-slate-800 hover:bg-blue-600 text-white text-[10px] font-black uppercase rounded-xl transition-all shadow-lg min-w-[90px] shrink-0 flex items-center justify-center mt-1 ${isLoading === tool.id ? 'opacity-50' : ''}`}
              >
                {isLoading === tool.id ? (
                  <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : t.apply}
              </button>
            </div>
          ))}
        </div>

        <div className="p-5 bg-black/40 border-t border-white/5 flex justify-between items-center shrink-0">
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest italic">Microsoft Edge Management System v3.0</span>
            <button onClick={onClose} className="px-6 py-2.5 bg-white/5 hover:bg-white/10 text-slate-400 text-[10px] font-black uppercase rounded-lg transition-all">Close</button>
        </div>
    </div>
  );
};

export default EdgeManagerModal;
