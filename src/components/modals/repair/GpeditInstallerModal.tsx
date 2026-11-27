
import React, { useState } from 'react';
import { SYSTEM_ICONS, I18N } from '@/constants';
import { Language } from '@/types';

interface GpeditInstallerModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
  runCommand: (cmd: string, description: string) => Promise<boolean>;
}

const GpeditInstallerModal: React.FC<GpeditInstallerModalProps> = ({ isOpen, lang, onClose, runSystemAction, runCommand }) => {
  const [isLoading, setIsLoading] = useState<string | null>(null);
  const t = I18N[lang];

  const getEncodedCommand = (script: string) => {
    const bytes = new Uint8Array(script.length * 2);
    for (let i = 0; i < script.length; i++) {
      const code = script.charCodeAt(i);
      bytes[i * 2] = code & 0xff;
      bytes[i * 2 + 1] = (code >> 8) & 0xff;
    }
    let binary = '';
    for (let j = 0; j < bytes.length; j++) binary += String.fromCharCode(bytes[j]);
    return btoa(binary);
  };

  const handleInstall = async (id: string, cmd: string, title: string) => {
    setIsLoading(id);
    const header = lang === 'KO' ? `--- GPEDIT 강제 설치 세션: ${title} ---` : `--- GPEDIT FORCE INSTALL: ${title} ---`;
    
    const fullScript = `
      $OutputEncoding = [System.Text.UTF8Encoding]::new($false);
      [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false);
      Write-Host "${header}" -ForegroundColor Cyan;
      Write-Host "";
      ${cmd};
      Write-Host "";
      Write-Host "Done. Please restart your computer to see changes." -ForegroundColor Green;
    `.trim();

    const encoded = getEncodedCommand(fullScript);
    const externalCmd = `Start-Process powershell.exe -ArgumentList "-NoProfile", "-ExecutionPolicy", "Bypass", "-NoExit", "-EncodedCommand", "${encoded}"`.trim();
    
    await runCommand(externalCmd, `GPEDIT_INSTALL_${id.toUpperCase()}`);
    setIsLoading(null);
  };

  if (!isOpen) return null;

  const methods = [
    {
      id: 'standard',
      title: lang === 'KO' ? '방법 1: 표준 패키지 주입' : 'Method 1: Standard Package Injection',
      desc: lang === 'KO' ? '윈도우 기본 패키지 폴더에서 그룹 정책 구성 요소를 찾아 DISM 엔진으로 시스템에 등록합니다. (가장 안전함)' : 'Finds Group Policy components in system folders and registers them via DISM.',
      cmd: 'Get-ChildItem "$env:SystemRoot\\servicing\\Packages\\Microsoft-Windows-GroupPolicy-ClientExtensions-Package~3*.mum", "$env:SystemRoot\\servicing\\Packages\\Microsoft-Windows-GroupPolicy-ClientTools-Package~3*.mum" -ErrorAction SilentlyContinue | ForEach-Object { Write-Host "Adding package: $($_.Name)" -ForegroundColor Yellow; dism /online /norestart /add-package:"$($_.FullName)" }',
      color: 'blue'
    },
    {
      id: 'advanced',
      title: lang === 'KO' ? '방법 2: 커널 레벨 정책 강제 활성화' : 'Method 2: Kernel Policy Force Enable',
      desc: lang === 'KO' ? '방법 1이 작동하지 않을 때 사용합니다. 레지스트리 정책 엔진과 스키마 정의를 수동으로 복구하고 권한을 재부팅 후 강제 할당합니다.' : 'Used if Method 1 fails. Manually restores policy engine and schema definitions.',
      cmd: 'Set-ItemProperty -Path "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" -Name "EnableLUA" -Value 1 -Type DWord -ErrorAction SilentlyContinue; Dism /Online /Enable-Feature /FeatureName:GroupPolicy /All /NoRestart; Write-Host "Checking component integrity..." -ForegroundColor Gray; Dism /Online /Cleanup-Image /RestoreHealth',
      color: 'purple'
    }
  ];

  return (
    <div className="flex flex-col h-full bg-slate-900">
        <div className="p-8 border-b border-white/5 flex items-center justify-between shrink-0 bg-gradient-to-r from-amber-900/20 to-transparent">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-amber-600 rounded-xl shadow-lg shadow-amber-600/20"><SYSTEM_ICONS.Bolt className="w-6 h-6 text-white" /></div>
            <div>
                <div className="flex items-center gap-2 mb-0.5">
                  <h2 className="text-sm font-black text-white uppercase tracking-tighter">GPEDIT Master Installer</h2>
                  <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded text-[8px] font-black text-emerald-400 uppercase tracking-tighter">SAFE MODE</span>
                </div>
                <p className="text-[10px] text-slate-500 uppercase font-mono tracking-widest italic">WINDOWS HOME EDITION PATCH ENGINE v4.0</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full text-slate-500 transition-colors"><SYSTEM_ICONS.Close className="w-6 h-6" /></button>
        </div>

        <div className="p-8 space-y-4 overflow-y-auto custom-scrollbar flex-1 min-h-0 bg-black/20">
          <div className="bg-amber-900/10 border border-amber-500/20 p-4 rounded-2xl flex gap-4 items-start mb-4">
             <SYSTEM_ICONS.Warning className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
             <p className="text-[10px] text-amber-200/70 leading-relaxed font-bold break-keep">
               {lang === 'KO' ? 'Home 에디션의 제한을 해제하는 작업입니다. 설치가 완료되면 시스템을 반드시 재부팅해야 gpedit.msc를 실행할 수 있습니다.' : 'Unlocks restrictions for Home edition. System reboot is required after installation to run gpedit.msc.'}
             </p>
          </div>

          {methods.map((m) => (
            <div key={m.id} className="p-6 bg-white/5 border border-white/5 rounded-[24px] flex items-center gap-6 hover:bg-white/10 transition-all group">
              <div className={`p-4 bg-${m.color}-500/10 text-${m.color}-400 rounded-2xl group-hover:scale-110 transition-transform shrink-0 shadow-inner`}>
                <SYSTEM_ICONS.Shield className="w-7 h-7" />
              </div>
              <div className="flex-1 min-w-0 pr-4">
                <h3 className="text-xs font-black text-white uppercase tracking-tight mb-1.5">{m.title}</h3>
                <p className="text-[10px] text-slate-500 leading-relaxed break-keep line-clamp-2">{m.desc}</p>
              </div>
              <button
                onClick={() => handleInstall(m.id, m.cmd, m.title)}
                disabled={isLoading !== null}
                className={`px-8 py-3.5 bg-slate-800 hover:bg-amber-600 text-white text-[10px] font-black uppercase rounded-2xl transition-all shadow-xl min-w-[120px] shrink-0 flex items-center justify-center ${isLoading === m.id ? 'opacity-50' : ''}`}
              >
                {isLoading === m.id ? (
                  <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (lang === 'KO' ? '패치 시작' : 'START PATCH')}
              </button>
            </div>
          ))}
        </div>

        <div className="p-6 bg-black/60 border-t border-white/5 flex justify-between items-center shrink-0">
            <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">© AHBIYOUT System Repair Labs</span>
            <button onClick={onClose} className="px-8 py-3 bg-white/5 hover:bg-white/10 text-slate-400 text-[10px] font-black uppercase rounded-xl transition-all">Close</button>
        </div>
    </div>
  );
};

export default GpeditInstallerModal;
