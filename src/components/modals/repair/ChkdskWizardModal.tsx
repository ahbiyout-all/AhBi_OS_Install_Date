
import { systemApi } from '@/services/systemApi';
import React, { useState, useEffect } from 'react';
import { SYSTEM_ICONS, I18N } from '@/constants';
import { Language, SystemCommand } from '@/types';

interface ChkdskWizardModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
  runCommand: (cmd: SystemCommand, description: string) => Promise<boolean>;
  initialDrive?: string;
}

const ChkdskWizardModal: React.FC<ChkdskWizardModalProps> = ({ isOpen, lang, onClose, runSystemAction, runCommand, initialDrive }) => {
  const [drives, setDrives] = useState<string[]>([]);
  const [selectedDrive, setSelectedDrive] = useState<string>(initialDrive ? (initialDrive.endsWith(':') ? initialDrive : `${initialDrive}:`) : 'C:');
  const [options, setOptions] = useState({
    f: true,
    r: false,
    x: false
  });
  const [isLoading, setIsLoading] = useState(false);
  const t = I18N[lang];

  useEffect(() => {
    if (initialDrive) {
      const formatted = initialDrive.endsWith(':') ? initialDrive : `${initialDrive}:`;
      setSelectedDrive(formatted);
    }
  }, [initialDrive]);

  useEffect(() => {
    if (isOpen) {
      const fetchDrives = async () => {
        const cmd = 'Get-PSDrive -PSProvider FileSystem | Select-Object -ExpandProperty Name';
        const res = await runSystemAction('chkdsk-fetch-drives', { cmd: { ps: cmd, cmd: cmd } }, 'CHKDSK_FETCH_DRIVES', true);
        if (res.success && res.output) {
          const driveList = res.output.trim().split(/\r?\n/).map(d => `${d.trim().replace(':', '')}:`).filter(d => d.length >= 2);
          if (driveList.length > 0) {
            setDrives(driveList);
            if (initialDrive) {
              const formatted = initialDrive.endsWith(':') ? initialDrive : `${initialDrive}:`;
              if (driveList.includes(formatted)) {
                setSelectedDrive(formatted);
                return;
              }
            }
            if (!driveList.includes(selectedDrive)) {
              setSelectedDrive(driveList[0]);
            }
            return;
          }
        }
        setDrives(['C:', 'D:', 'E:', 'F:']);
      };
      fetchDrives();
    }
  }, [isOpen, initialDrive]);

  const handleToggleOption = (key: keyof typeof options) => {
    setOptions(prev => ({ ...prev, [key]: !prev[key] }));
  };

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

  const handleRunChkdsk = async () => {
    setIsLoading(true);
    let optStr = "";
    if (options.f) optStr += " /f";
    if (options.r) optStr += " /r";
    if (options.x) optStr += " /x";

    const header = lang === 'KO' ? `--- CHKDSK 마스터 진단 세션: ${selectedDrive} ---` : `--- CHKDSK MASTER SESSION: ${selectedDrive} ---`;
    
    // C 드라이브인 경우 재부팅 예약 안내 포함
    const rebootNotice = selectedDrive === 'C:' ? (lang === 'KO' ? "Write-Host '시스템 드라이브(C:)는 사용 중이므로 다음 부팅 시 검사가 예약됩니다.' -ForegroundColor Yellow;" : "Write-Host 'System drive (C:) is in use. Scan will be scheduled for the next reboot.' -ForegroundColor Yellow;") : "";

    const psScript = `
      $OutputEncoding = [System.Text.UTF8Encoding]::new($false);
      [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false);
      Write-Host "${header}" -ForegroundColor Cyan;
      Write-Host "Options:${optStr}" -ForegroundColor Gray;
      Write-Host "";
      ${rebootNotice}
      chkdsk ${selectedDrive}${optStr};
      Write-Host "";
      Write-Host "Done. Check the results above." -ForegroundColor Green;
    `.trim();

    const encoded = getEncodedCommand(psScript);
    const externalCmd = {
      ps: `Start-Process powershell.exe -ArgumentList "-NoProfile", "-ExecutionPolicy", "Bypass", "-NoExit", "-EncodedCommand", "${encoded}"`.trim(),
      cmd: `start cmd /k "echo ${header} & echo Options:${optStr} & echo. & chkdsk ${selectedDrive}${optStr} & echo. & echo Done. Check the results above."`
    };
    
    await runCommand(externalCmd, `CHKDSK_${selectedDrive.replace(':', '')}`);
    setIsLoading(false);
  };

  if (!isOpen) return null;

  return (
    <div className="flex flex-col h-full bg-slate-900">
        <div className="p-8 border-b border-white/5 flex items-center justify-between shrink-0 bg-gradient-to-r from-amber-900/20 to-transparent">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-amber-600 rounded-xl shadow-lg shadow-amber-600/20"><SYSTEM_ICONS.Success className="w-6 h-6 text-white" /></div>
            <div>
                <div className="flex items-center gap-2 mb-0.5">
                  <h2 className="text-sm font-black text-white uppercase tracking-tighter">CHKDSK Integrity Master</h2>
                  <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded text-[8px] font-black text-emerald-400 uppercase tracking-tighter">SAFE MODE</span>
                </div>
                <p className="text-[10px] text-slate-500 uppercase font-mono tracking-widest italic">HARD DRIVE & SSD REPAIR ENGINE v2.0</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full text-slate-500 transition-colors"><SYSTEM_ICONS.Close className="w-6 h-6" /></button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-8 space-y-8 bg-black/20">
          <div className="space-y-3">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-1">Target Drive</label>
              <div className="flex flex-wrap gap-2">
                {drives.map(drive => (
                  <button 
                    key={drive} 
                    onClick={() => setSelectedDrive(drive)}
                    className={`px-6 py-3 rounded-xl border text-xs font-black transition-all ${selectedDrive === drive ? 'bg-amber-600 border-amber-500 text-white shadow-lg scale-105' : 'bg-white/5 border-white/5 text-slate-500 hover:bg-white/10'}`}
                  >
                    {drive}
                  </button>
                ))}
              </div>
          </div>

          <div className="space-y-4">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-1">Repair Options</label>
              <div className="grid grid-cols-1 gap-3">
                <button 
                  onClick={() => handleToggleOption('f')}
                  className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${options.f ? 'bg-amber-600/10 border-amber-500/50' : 'bg-white/5 border-white/5 opacity-50'}`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-4 h-4 rounded border flex items-center justify-center ${options.f ? 'bg-amber-600 border-amber-600' : 'border-slate-700'}`}>
                      {options.f && <SYSTEM_ICONS.Success className="w-2.5 h-2.5 text-white" />}
                    </div>
                    <div className="flex flex-col items-start">
                      <span className="text-[11px] font-black text-white uppercase">/F : Fix Errors</span>
                      <span className="text-[9px] text-slate-500">{lang === "KO" ? "디스크의 오류를 즉시 수정합니다. (권장)" : "Fixes disk errors immediately. (Recommended)"}</span>
                    </div>
                  </div>
                </button>

                <button 
                  onClick={() => handleToggleOption('r')}
                  className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${options.r ? 'bg-amber-600/10 border-amber-500/50' : 'bg-white/5 border-white/5 opacity-50'}`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-4 h-4 rounded border flex items-center justify-center ${options.r ? 'bg-amber-600 border-amber-600' : 'border-slate-700'}`}>
                      {options.r && <SYSTEM_ICONS.Success className="w-2.5 h-2.5 text-white" />}
                    </div>
                    <div className="flex flex-col items-start">
                      <span className="text-[11px] font-black text-white uppercase">/R : Locate Bad Sectors</span>
                      <span className="text-[9px] text-slate-500">{lang === "KO" ? "불량 섹터를 찾고 읽기 가능한 정보를 복구합니다. (시간 소요)" : "Locates bad sectors and recovers readable information. (Takes time)"}</span>
                    </div>
                  </div>
                </button>

                <button 
                  onClick={() => handleToggleOption('x')}
                  className={`flex items-center justify-between p-4 rounded-2xl border transition-all ${options.x ? 'bg-amber-600/10 border-amber-500/50' : 'bg-white/5 border-white/5 opacity-50'}`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-4 h-4 rounded border flex items-center justify-center ${options.x ? 'bg-amber-600 border-amber-600' : 'border-slate-700'}`}>
                      {options.x && <SYSTEM_ICONS.Success className="w-2.5 h-2.5 text-white" />}
                    </div>
                    <div className="flex flex-col items-start">
                      <span className="text-[11px] font-black text-white uppercase">/X : Force Dismount</span>
                      <span className="text-[9px] text-slate-500">{lang === "KO" ? "필요한 경우 드라이브를 강제로 분리한 후 검사합니다." : "Forces the drive to dismount first if necessary."}</span>
                    </div>
                  </div>
                </button>
              </div>
          </div>

          <div className="bg-amber-900/10 border border-amber-500/20 p-4 rounded-2xl flex gap-4 items-start">
             <SYSTEM_ICONS.Warning className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
             <p className="text-[10px] text-amber-200/70 leading-relaxed font-bold break-keep">
               {selectedDrive === 'C:' 
                 ? lang === "KO" ? '시스템 드라이브(C:) 검사는 현재 사용 중인 파일 때문에 "재부팅 시 실행" 예약이 필요합니다. 외부 창의 지시에 따라 Y를 입력하세요.' : 'Checking the system drive (C:) requires a "run on reboot" reservation because of files currently in use. Enter Y according to the external window instructions.' 
                 : lang === "KO" ? '선택한 드라이브의 파일 구조를 분석하고 물리적 결함을 진단합니다. 작업 중 드라이브 액세스가 제한될 수 있습니다.' : 'Analyzes the file structure of the selected drive and diagnoses physical defects. Drive access may be restricted during the operation.'}
             </p>
          </div>
        </div>

        <div className="p-6 bg-black/60 border-t border-white/5 flex justify-between items-center shrink-0">
            <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">© AHBIYOUT System Repair Labs</span>
            <div className="flex gap-2">
              <button onClick={onClose} className="px-8 py-3 bg-white/5 hover:bg-white/10 text-slate-400 text-[10px] font-black uppercase rounded-xl transition-all">Cancel</button>
              <button 
                onClick={handleRunChkdsk}
                disabled={isLoading}
                className="px-12 py-3 bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-black uppercase rounded-xl transition-all shadow-2xl shadow-amber-600/30 flex items-center gap-2 active:scale-95"
              >
                {isLoading ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <SYSTEM_ICONS.Success className="w-3.5 h-3.5" />}
                {lang === 'KO' ? '검사 시작' : 'START SCAN'}
              </button>
            </div>
        </div>
    </div>
  );
};

export default ChkdskWizardModal;
