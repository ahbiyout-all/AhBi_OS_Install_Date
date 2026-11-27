
import { systemApi } from '@/services/systemApi';
import React, { useState, useEffect } from 'react';
import { SYSTEM_ICONS, I18N } from '@/constants';
import { Language, SystemCommand } from '@/types';

interface DismRepairModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
  runCommand: (cmd: SystemCommand, description: string) => Promise<boolean>;
  targetDrive?: string;
  hasPowerShell?: boolean;
}

const DismRepairModal: React.FC<DismRepairModalProps> = ({ 
  isOpen, 
  lang, 
  onClose, 
  runSystemAction,
  runCommand, 
  targetDrive = 'C',
  hasPowerShell 
}) => {
  const [sourcePath, setSourcePath] = useState('');
  const [wimIndex, setWimIndex] = useState('1');
  const [useLimitAccess, setUseLimitAccess] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const t = I18N[lang];

  if (!isOpen) return null;

  const handleBrowseSource = async () => {
    if (systemApi?.showOpenDialog) {
      const result = await systemApi.showOpenDialog({
        title: lang === 'KO' ? 'install.wim 또는 install.esd 선택' : 'Select install.wim or install.esd',
        filters: [{ name: 'Windows Image', extensions: ['wim', 'esd'] }],
        properties: ['openFile']
      });
      if (!result.canceled && result.filePaths.length > 0) {
        setSourcePath(result.filePaths[0]);
      }
    }
  };

  const handleRepair = async () => {
    setIsProcessing(true);
    
    let baseCmd = "";
    let getOsInfoCmd = "";

    // Robust DISM path resolution for PowerShell and CMD environments
    const dismPs = `$dism = if (Test-Path "$env:windir\\sysnative\\dism.exe") { "$env:windir\\sysnative\\dism.exe" } else { "dism.exe" }\n& $dism`;
    const dismCmd = `if exist "%windir%\\sysnative\\dism.exe" (set "DISMEXE=%windir%\\sysnative\\dism.exe") else (set "DISMEXE=dism")\n%DISMEXE%`;

    baseCmd = `${dismPs} /Online /Cleanup-Image /RestoreHealth`;
    getOsInfoCmd = `${dismPs} /Online /Get-OSInfo`;

    let sourceCheckPs = "";
    let sourceCheckCmd = "";

    if (sourcePath) {
      const isWimOrEsd = sourcePath.toLowerCase().endsWith('.wim') || sourcePath.toLowerCase().endsWith('.esd');
      const formattedSource = isWimOrEsd ? `WIM:${sourcePath}:${wimIndex}` : sourcePath;
      
      baseCmd += ` /Source:"${formattedSource}"`;
      if (useLimitAccess) {
        baseCmd += " /LimitAccess";
      }

      if (isWimOrEsd) {
        sourceCheckPs = `
Write-Host "--- 1. TARGET OS INFO ---" -ForegroundColor Yellow
${getOsInfoCmd}
Write-Host ""
Write-Host "--- 2. SOURCE IMAGE INFO (Index ${wimIndex}) ---" -ForegroundColor Yellow
${dismPs} /Get-WimInfo /WimFile:"${sourcePath}" /Index:${wimIndex}
Write-Host ""
Write-Host "=====================================================================" -ForegroundColor Red
Write-Host " [WARNING] Please verify that the Target OS and Source Image match!" -ForegroundColor Red
Write-Host " If the versions or editions differ, it may cause system corruption." -ForegroundColor Red
Write-Host " If they do NOT match, close this window immediately to cancel." -ForegroundColor Red
Write-Host "=====================================================================" -ForegroundColor Red
Write-Host ""
Pause
        `.trim();

        const getOsInfoCmdCmd = `${dismCmd} /Online /Get-OSInfo`;
        sourceCheckCmd = `echo --- 1. TARGET OS INFO --- & ${getOsInfoCmdCmd} & echo. & echo --- 2. SOURCE IMAGE INFO (Index ${wimIndex}) --- & ${dismCmd} /Get-WimInfo /WimFile:"${sourcePath}" /Index:${wimIndex} & echo. & echo [WARNING] Verify versions match! Close window to cancel or & pause & echo.`;
      }
    }

    const header = lang === 'KO' ? `--- DISM 시스템 이미지 복구 세션 ---` : `--- DISM SYSTEM IMAGE REPAIR SESSION ---`;
    const footer = lang === 'KO' ? `--- 작업 완료 ---` : `--- TASK COMPLETED ---`;

    const cmd: SystemCommand = {
      ps: `
Write-Host "${header}" -ForegroundColor Cyan
${sourceCheckPs}
Write-Host "Command: ${baseCmd}" -ForegroundColor Gray
${baseCmd}
Write-Host ""
Write-Host "${footer}" -ForegroundColor Green
      `.trim(),
      cmd: `echo ${header} & ${sourceCheckCmd} & echo Command: ${baseCmd} & ${baseCmd} & echo. & echo ${footer}`
    };

    const getEncodedCommand = (cmdStr: string): string => {
      const bytes = new Uint8Array(cmdStr.length * 2);
      for (let i = 0; i < cmdStr.length; i++) {
        const code = cmdStr.charCodeAt(i);
        bytes[i * 2] = code & 0xff;
        bytes[i * 2 + 1] = (code >> 8) & 0xff;
      }
      let binary = '';
      for (let j = 0; j < bytes.length; j++) {
        binary += String.fromCharCode(bytes[j]);
      }
      return btoa(binary);
    };

    // Use start cmd /k to show progress in external window
    const externalCmd = hasPowerShell 
      ? `Start-Process powershell.exe -ArgumentList "-NoProfile","-ExecutionPolicy","Bypass","-NoExit","-EncodedCommand","${getEncodedCommand(cmd.ps)}"`
      : `start cmd /k "${cmd.cmd}"`;

    await runCommand({ ps: externalCmd, cmd: externalCmd }, "DISM_ADVANCED_REPAIR");
    setIsProcessing(false);
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
        <div className="p-6 border-b border-white/5 flex items-center justify-between bg-gradient-to-r from-blue-600/20 to-transparent shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 rounded-xl">
              <SYSTEM_ICONS.Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <h3 className="text-sm font-black text-white uppercase tracking-widest">DISM Advanced Repair</h3>
                <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded text-[8px] font-black text-emerald-400 uppercase tracking-tighter">SAFE MODE</span>
              </div>
              <p className="text-[10px] text-slate-400 uppercase tracking-tighter">Image Servicing & Management</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full text-slate-500 transition-colors">
            <SYSTEM_ICONS.Close className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Target Environment</label>
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-black px-2 py-0.5 rounded bg-blue-500/20 text-blue-400">
                  ONLINE (CURRENT OS)
                </span>
              </div>
            </div>
            <div className="p-4 bg-slate-800/50 border border-white/5 rounded-2xl space-y-2">
              <p className="text-[11px] text-slate-300 leading-relaxed font-medium">
                {lang === 'KO' ? "현재 실행 중인 윈도우 시스템 이미지를 온라인으로 수리합니다." : "Repairs the currently running Windows system image online."}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Repair Source (Optional)</label>
            <div className="flex gap-2">
              <input 
                readOnly
                type="text" 
                value={sourcePath}
                onClick={handleBrowseSource}
                placeholder={lang === 'KO' ? "install.wim 경로 선택 (클릭하여 찾기)" : "Select install.wim path (Click to browse)"}
                className="flex-1 bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white outline-none cursor-pointer hover:border-blue-500/50 transition-all font-mono"
              />
              <button 
                onClick={handleBrowseSource}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[10px] font-bold transition-all border border-blue-500/20 flex items-center gap-2"
              >
                <SYSTEM_ICONS.Search className="w-3.5 h-3.5" />
                {lang === 'KO' ? '파일 찾기' : 'Browse'}
              </button>
            </div>
            {sourcePath && (sourcePath.toLowerCase().endsWith('.wim') || sourcePath.toLowerCase().endsWith('.esd')) && (
              <div className="flex items-center gap-3 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-xl mt-2">
                <label className="text-[11px] font-bold text-yellow-500">
                  {lang === 'KO' ? '이미지 인덱스 (에디션 번호):' : 'Image Index (Edition No):'}
                </label>
                <input 
                  type="number" 
                  min="1"
                  value={wimIndex}
                  onChange={(e) => setWimIndex(e.target.value)}
                  className="w-16 bg-black/60 border border-yellow-500/30 rounded-lg px-2 py-1 text-xs text-white outline-none focus:border-yellow-500 text-center"
                />
                <span className="text-[10px] text-yellow-500/70 flex-1">
                  {lang === 'KO' 
                    ? lang === "KO" ? '실행 시 대상 OS와 선택한 인덱스의 버전 일치 여부를 확인하는 창이 먼저 표시됩니다.' : 'A version check prompt will appear before execution to prevent mismatch.' 
                    : 'A version check prompt will appear before execution to prevent mismatch.'}
                </span>
              </div>
            )}
            <p className="text-[9px] text-slate-500 italic">
              {lang === 'KO' 
                ? lang === "KO" ? "* 오프라인 수리 시 원본 윈도우 ISO의 install.wim 파일을 지정하는 것이 권장됩니다." : "* Specifying install.wim from a Windows ISO is recommended for offline repair." 
                : "* Specifying install.wim from a Windows ISO is recommended for offline repair."}
            </p>
          </div>

          <div className="flex items-center gap-3 p-4 bg-blue-500/5 border border-blue-500/10 rounded-2xl">
            <input 
              type="checkbox" 
              id="limitAccess" 
              checked={useLimitAccess} 
              onChange={(e) => setUseLimitAccess(e.target.checked)}
              className="w-4 h-4 rounded border-white/10 bg-black/40 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="limitAccess" className="text-[10px] text-slate-300 cursor-pointer">
              {lang === 'KO' ? "Windows Update 사용 안 함 (/LimitAccess)" : "Do not use Windows Update (/LimitAccess)"}
            </label>
          </div>
        </div>

        <div className="p-6 bg-slate-950/50 border-t border-white/5 flex gap-3 shrink-0">
          <button 
            onClick={onClose}
            className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-black uppercase rounded-2xl transition-all"
          >
            {lang === 'KO' ? '취소' : 'Cancel'}
          </button>
          <button 
            onClick={handleRepair}
            disabled={isProcessing}
            className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-black uppercase rounded-2xl shadow-xl shadow-blue-600/20 transition-all active:scale-95 disabled:opacity-50"
          >
            {isProcessing ? (lang === 'KO' ? '처리 중...' : 'Processing...') : (lang === 'KO' ? '수리 시작' : 'Start Repair')}
          </button>
        </div>
    </div>
  );
};

export default DismRepairModal;
