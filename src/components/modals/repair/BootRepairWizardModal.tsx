
import { systemApi } from '@/services/systemApi';
import React, { useState, useEffect } from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';

interface BootRepairWizardModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
  targetDrive: string;
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
}

const BootRepairWizardModal: React.FC<BootRepairWizardModalProps> = ({
  isOpen,
  lang,
  onClose,
  targetDrive,
  runSystemAction
}) => {
  const [bootType, setBootType] = useState<'UEFI' | 'BIOS' | 'ALL'>('ALL');
  const [isProcessing, setIsProcessing] = useState(false);
  const [forceBcdRebuild, setForceBcdRebuild] = useState(true);
  const [detectedEfi, setDetectedEfi] = useState<string>('');

  const fetchPartitions = async () => {
    // Attempt to find EFI partition (FAT32, typically small)
    const psScript = `
      Get-Partition | Where-Object { $_.GptType -eq "{c12a7328-f81f-11d2-ba4b-00a0c93ec93b}" -or ($_.Type -eq "IFS" -and $_.Size -lt 600MB) } | Select-Object -First 1 -ExpandProperty DriveLetter
    `.trim();
    
    try {
      const res = await runSystemAction('boot-fetch-efi', { cmd: { ps: psScript, cmd: psScript } }, 'FETCH_BOOT_PARTITION', true);
      if (res.success && res.output) {
        setDetectedEfi(res.output.trim());
      }
    } catch (e) {}
  };

  useEffect(() => {
    if (isOpen) fetchPartitions();
  }, [isOpen]);

  const handleRepair = async () => {
    setIsProcessing(true);
    
    // bcdboot <source> /s <target> /f <type>
    // e.g., bcdboot C:\Windows /s S: /f UEFI
    const source = `${targetDrive}:\\Windows`;
    const target = detectedEfi ? detectedEfi : targetDrive; // Fallback to same drive if no separate EFI
    const type = bootType;
    
    const cmd = `bcdboot ${source} /s ${target}: /f ${type}`.trim();
    const desc = lang === 'KO' ? '부팅 파일 복구 (bcdboot)' : 'Boot Repair (bcdboot)';
    
    await runSystemAction('boot-repair-bcd', { cmd: { ps: cmd, cmd: cmd } }, desc, false, true);
    
    if (forceBcdRebuild) {
        // Advanced: bootrec /rebuildbcd (only works for legacy MBR or specific setups)
        // For UEFI, we usually just need bcdboot.
    }
    
    setIsProcessing(false);
  };

  if (!isOpen) return null;

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
      <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600 rounded-xl">
            <SYSTEM_ICONS.Bolt className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-white tracking-tight text-lg">
              {lang === 'KO' ? '부팅 로더 복구 위저드' : 'Bootloader Repair Wizard'}
            </h3>
            <p className="text-[11px] text-slate-400 font-mono">BCDBOOT & BCD REBUILD ENGINE</p>
          </div>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-white">
          <SYSTEM_ICONS.Close className="w-5 h-5" />
        </button>
      </div>

      <div className="p-8 space-y-8 overflow-y-auto custom-scrollbar flex-1 min-h-0 bg-black/20">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{lang === 'KO' ? '대상 OS 드라이브' : 'Target OS Drive'}</label>
            <div className="p-4 bg-slate-800 border border-white/10 rounded-2xl flex items-center gap-3">
               <SYSTEM_ICONS.Monitor className="w-4 h-4 text-indigo-400" />
               <span className="text-sm font-bold text-white">{targetDrive}:\\Windows</span>
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{lang === 'KO' ? '대상 부팅 드라이브' : 'Target Boot Drive'}</label>
            <div className="flex gap-2">
               <input 
                 readOnly
                 value={detectedEfi}
                 onClick={async () => {
                   if (systemApi?.showOpenDialog) {
                     const res = await systemApi.showOpenDialog({
                       title: lang === 'KO' ? '부팅 파티션(EFI/System) 선택' : 'Select Boot Partition (EFI/System)',
                       properties: ['openDirectory']
                     });
                     if (!res.canceled && res.filePaths.length > 0) {
                        // Extract drive letter from path
                        const letter = res.filePaths[0].substring(0, 1).toUpperCase();
                        setDetectedEfi(letter);
                     }
                   }
                 }}
                 placeholder="S"
                 className="w-full bg-slate-800 border border-white/10 rounded-2xl px-4 py-3 text-sm text-white font-bold outline-none cursor-pointer hover:border-indigo-500 transition-all"
               />
               <button
                 onClick={async () => {
                   if (systemApi?.showOpenDialog) {
                     const res = await systemApi.showOpenDialog({
                       title: lang === 'KO' ? '부팅 파티션(EFI/System) 선택' : 'Select Boot Partition (EFI/System)',
                       properties: ['openDirectory']
                     });
                     if (!res.canceled && res.filePaths.length > 0) {
                        const letter = res.filePaths[0].substring(0, 1).toUpperCase();
                        setDetectedEfi(letter);
                     }
                   }
                 }}
                 className="px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl flex items-center justify-center transition-all shadow-lg shadow-indigo-600/20"
                 title={lang === 'KO' ? '드라이브 찾기' : 'Browse Drive'}
               >
                 <SYSTEM_ICONS.Search className="w-4 h-4" />
               </button>
            </div>
            <p className="text-[9px] text-slate-500 px-1 italic">
              {lang === 'KO' ? '주로 EFI(FAT32) 파티션의 문자를 입력합니다.' : 'Typically the drive letter of the EFI partition.'}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{lang === 'KO' ? '부팅 펌웨어 타입' : 'Boot Firmware Type'}</label>
          <div className="grid grid-cols-3 gap-3">
            {(['UEFI', 'BIOS', 'ALL'] as const).map(t => (
              <button
                key={t}
                onClick={() => setBootType(t)}
                className={`py-4 rounded-2xl border text-xs font-black transition-all ${
                  bootType === t 
                    ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg' 
                    : 'bg-white/5 border-white/5 text-slate-500 hover:bg-white/10'
                }`}
              >
                {t} {t === 'ALL' && '(Hybrid)'}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 bg-indigo-500/5 border border-indigo-500/20 rounded-2xl flex gap-3 text-indigo-200">
          <SYSTEM_ICONS.Warning className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-[11px] font-bold">
              {lang === 'KO' ? '부팅 파일 재성성 안내' : 'Boot File Regeneration Info'}
            </p>
            <p className="text-[10px] leading-relaxed text-slate-400 italic">
              {lang === 'KO' 
                ? 'BCDBOOT 명령어를 사용하여 부팅 구성 데이터(BCD)를 다시 만듭니다. 시스템이 부팅되지 않거나 "No bootable device" 오류가 발생할 때 유용합니다.' 
                : 'Regenerates Boot Configuration Data (BCD) using BCDBOOT. Useful for "No bootable device" errors.'}
            </p>
          </div>
        </div>
      </div>

      <div className="p-6 border-t border-white/5 bg-slate-800/30 shrink-0">
        <button 
          onClick={handleRepair}
          disabled={isProcessing || !targetDrive}
          className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase rounded-2xl transition-all shadow-xl shadow-indigo-600/20 flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50"
        >
          {isProcessing ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : <SYSTEM_ICONS.Success className="w-4 h-4" />}
          {lang === 'KO' ? '부팅 복구 시작' : 'START BOOT REPAIR'}
        </button>
      </div>
    </div>
  );
};

export default BootRepairWizardModal;
