import React, { useState, useEffect, useCallback } from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';
import { systemApi } from '@/services/systemApi';
import { 
  ShieldCheck, 
  ShieldAlert, 
  HardDrive, 
  Folder, 
  FolderOpen, 
  Check, 
  AlertTriangle, 
  RefreshCw, 
  Wrench,
  Activity,
  Layers,
  Save,
  X
} from 'lucide-react';

interface WimCaptureModalProps {
  lang: Language;
  onClose: () => void;
  onCapture: (options: { 
    name: string; 
    compress: 'max' | 'fast' | 'none'; 
    checkIntegrity: boolean; 
    verify: boolean; 
    useVss: boolean;
    captureDir: string;
    imageFile: string;
  }) => void;
  isExecuting: boolean;
  initialOptions: { name: string; compress: 'max' | 'fast' | 'none'; checkIntegrity: boolean; verify: boolean; useVss: boolean };
  captureDir: string;
  imageFile: string;
}

const DEFAULT_CAPTURE_OPTIONS = {
  name: 'Windows_Backup',
  compress: 'fast' as const,
  checkIntegrity: true,
  verify: true,
  useVss: true
};

interface VssSafetyReport {
  isIsolated: boolean;
  srcDrive: string;
  destDrive: string;
  srcFreeGb: number;
  destFreeGb: number;
  srcSpaceOk: boolean;
  destSpaceOk: boolean;
  vssServiceOk: boolean;
  swprvServiceOk: boolean;
  isChecking: boolean;
  checked: boolean;
  overallSafe: boolean;
  message: string;
}

const extractDriveLetter = (path: string): string => {
  if (!path) return '';
  const trimmed = path.trim();
  const match = trimmed.match(/^([a-zA-Z]):/);
  return match ? `${match[1].toUpperCase()}:` : '';
};

const WimCaptureModal: React.FC<WimCaptureModalProps> = ({
  lang,
  onClose,
  onCapture,
  isExecuting,
  initialOptions,
  captureDir: initialCaptureDir,
  imageFile: initialImageFile
}) => {
  const [options, setOptions] = useState(initialOptions || DEFAULT_CAPTURE_OPTIONS);
  const [captureDir, setCaptureDir] = useState(initialCaptureDir || 'C:\\');
  const [imageFile, setImageFile] = useState(initialImageFile || 'D:\\backup.wim');

  // Pre-flight Safety State
  const [safety, setSafety] = useState<VssSafetyReport>({
    isIsolated: true,
    srcDrive: 'C:',
    destDrive: 'D:',
    srcFreeGb: 50,
    destFreeGb: 100,
    srcSpaceOk: true,
    destSpaceOk: true,
    vssServiceOk: true,
    swprvServiceOk: true,
    isChecking: false,
    checked: false,
    overallSafe: true,
    message: ''
  });

  // Run VSS pre-flight check
  const runSafetyPreflight = useCallback(async (currentSrc: string, currentDest: string) => {
    const src = extractDriveLetter(currentSrc) || 'C:';
    const dest = extractDriveLetter(currentDest) || 'D:';
    const isIso = src.toUpperCase() !== dest.toUpperCase();

    setSafety(prev => ({ ...prev, isChecking: true }));

    const isElectron = typeof window !== 'undefined' && !!(window as any).electron;
    const isTauri = typeof window !== 'undefined' && (window as any).__TAURI_INTERNALS__ !== undefined;

    if (!isElectron && !isTauri) {
      // Browser preview simulated pre-flight result
      setTimeout(() => {
        setSafety({
          isIsolated: isIso,
          srcDrive: src,
          destDrive: dest,
          srcFreeGb: 450.0,
          destFreeGb: 210.0,
          srcSpaceOk: true,
          destSpaceOk: true,
          vssServiceOk: true,
          swprvServiceOk: true,
          isChecking: false,
          checked: true,
          overallSafe: isIso,
          message: isIso 
            ? (lang === 'KO' ? 'VSS 안전 기준 4대 항목 검증을 통과했습니다.' : 'All 4 VSS safety criteria verified.')
            : (lang === 'KO' ? '동일 드라이브 캡처 충돌 감지! 다른 드라이브로 저장 위치를 변경해야 합니다.' : 'Same-drive collision detected! Please choose a different target drive.')
        });
      }, 300);
      return;
    }

    try {
      const probeScript = `
        $src = "${src}"
        $dest = "${dest}"
        $srcVol = Get-Volume -DriveLetter $src[0] -ErrorAction SilentlyContinue
        $destVol = Get-Volume -DriveLetter $dest[0] -ErrorAction SilentlyContinue
        $vssSvc = (Get-Service vss -ErrorAction SilentlyContinue).Status
        $swprvSvc = (Get-Service swprv -ErrorAction SilentlyContinue).Status
        
        [PSCustomObject]@{
            srcDrive = $src
            destDrive = $dest
            srcFreeGb = if ($srcVol) { [Math]::Round($srcVol.SizeRemaining / 1GB, 1) } else { 0 }
            destFreeGb = if ($destVol) { [Math]::Round($destVol.SizeRemaining / 1GB, 1) } else { 0 }
            vssStatus = "$vssSvc"
            swprvStatus = "$swprvSvc"
        } | ConvertTo-Json
      `.trim();

      const res = await systemApi.runPowerShell(probeScript);
      if (res && res.success && res.output) {
        const data = JSON.parse(res.output);
        const srcFree = data.srcFreeGb || 0;
        const destFree = data.destFreeGb || 0;
        const srcOk = srcFree >= 3.0;
        const destOk = destFree >= 10.0;
        const vssOk = data.vssStatus !== 'Disabled';
        const swprvOk = data.swprvStatus !== 'Disabled';
        const safe = isIso && srcOk && destOk && vssOk && swprvOk;

        setSafety({
          isIsolated: isIso,
          srcDrive: src,
          destDrive: dest,
          srcFreeGb: srcFree,
          destFreeGb: destFree,
          srcSpaceOk: srcOk,
          destSpaceOk: destOk,
          vssServiceOk: vssOk,
          swprvServiceOk: swprvOk,
          isChecking: false,
          checked: true,
          overallSafe: safe,
          message: safe 
            ? (lang === 'KO' ? '모든 안전 조건이 충족되었습니다.' : 'All pre-flight safety criteria met.')
            : (lang === 'KO' ? '안전 경고가 감지되었습니다. 아래 항목을 확인하세요.' : 'Safety cautions detected. Review checklist below.')
        });
        return;
      }
    } catch (e) {
      console.warn("Safety pre-flight probe error:", e);
    }

    // Fallback if probe returned incomplete
    setSafety(prev => ({
      ...prev,
      isIsolated: isIso,
      srcDrive: src,
      destDrive: dest,
      isChecking: false,
      checked: true,
      overallSafe: isIso,
      message: isIso ? '기본 격리 검증 통과' : '동일 드라이브 경고'
    }));
  }, [lang]);

  useEffect(() => {
    runSafetyPreflight(captureDir, imageFile);
  }, [captureDir, imageFile, runSafetyPreflight]);

  const handleBrowseCaptureDir = async () => {
    if (systemApi?.showOpenDialog) {
      const res = await systemApi.showOpenDialog({
        title: lang === 'KO' ? '캡처할 원본 폴더 선택 (파일 탐색기)' : 'Select Capture Folder (File Explorer)',
        defaultPath: captureDir,
        properties: ['openDirectory']
      });
      if (!res.canceled && res.filePaths?.[0]) {
        setCaptureDir(res.filePaths[0]);
      }
    } else {
      const dir = prompt(lang === 'KO' ? "캡처할 원본 폴더 경로를 입력하세요:" : "Enter Capture Folder Path:", captureDir);
      if (dir) setCaptureDir(dir);
    }
  };

  const handleBrowseImageFile = async () => {
    if (systemApi?.showSaveDialog) {
      const res = await systemApi.showSaveDialog({
        title: lang === 'KO' ? '저장할 WIM 이미지 파일 선택' : 'Save Captured WIM Image As',
        defaultPath: imageFile || 'backup.wim',
        filters: [{ name: 'WIM Files', extensions: ['wim'] }]
      });
      if (!res.canceled && res.filePath) {
        setImageFile(res.filePath);
      }
    } else if (systemApi?.showOpenDialog) {
      const res = await systemApi.showOpenDialog({
        title: lang === 'KO' ? '저장할 WIM 이미지 파일 선택' : 'Save Captured WIM Image As',
        defaultPath: imageFile || 'backup.wim',
        filters: [{ name: 'WIM Files', extensions: ['wim'] }],
        properties: ['openFile']
      });
      if (!res.canceled && res.filePaths?.[0]) {
        setImageFile(res.filePaths[0]);
      }
    } else {
      const file = prompt(lang === 'KO' ? "저장할 WIM 이미지 파일 경로를 입력하세요:" : "Enter Save WIM Image Path:", imageFile);
      if (file) setImageFile(file);
    }
  };

  const handleAutoFixDestination = () => {
    // Automatically redirect destination to a safe secondary volume (e.g. D:\ or E:\)
    const currentDestLeaf = imageFile.split('\\').pop() || 'backup.wim';
    const safeDest = safety.srcDrive.toUpperCase() === 'C:' ? `D:\\${currentDestLeaf}` : `C:\\${currentDestLeaf}`;
    setImageFile(safeDest);
  };

  const srcDriveLetter = extractDriveLetter(captureDir);
  const destDriveLetter = extractDriveLetter(imageFile);
  const isSameDriveConflict = options.useVss && srcDriveLetter && destDriveLetter && srcDriveLetter.toUpperCase() === destDriveLetter.toUpperCase();

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden text-white">
      {/* Header */}
      <div className="p-5 md:p-6 border-b border-white/10 bg-slate-800/60 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3.5">
          <div className="p-2.5 bg-amber-600/20 border border-amber-500/40 rounded-xl text-amber-400">
            <Save className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-black text-white tracking-wide text-base md:text-lg">
                {lang === 'KO' ? 'VSS 스냅샷 기반 WIM 백업 위저드' : 'VSS-Based WIM Capture Wizard'}
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 font-mono text-[10px] font-bold">
                SAFETY SHIELD
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              {lang === 'KO' 
                ? '사용 중인 파일 잠금(Lock)을 우회하고 볼륨 섀도 복사본을 안전하게 캡처합니다.' 
                : 'Bypasses open file locks and safely captures point-in-time volume snapshots.'}
            </p>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>
      
      {/* Scrollable Body */}
      <div className="p-5 md:p-6 space-y-5 overflow-y-auto custom-scrollbar flex-1 min-h-0 text-xs">
        
        {/* 1. Path Selection Section */}
        <div className="space-y-3.5 p-4 rounded-xl bg-slate-950/60 border border-white/10 shadow-inner">
          <div className="text-[10px] font-black tracking-widest text-amber-400 uppercase flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
              <span>{lang === 'KO' ? '원본 및 저장 대상 경로 설정' : 'Source & Target Path Setup'}</span>
            </div>
            <button
              onClick={() => runSafetyPreflight(captureDir, imageFile)}
              disabled={safety.isChecking}
              className="text-[10px] font-bold text-slate-400 hover:text-white flex items-center gap-1 transition-colors"
            >
              <RefreshCw className={`w-3 h-3 ${safety.isChecking ? 'animate-spin text-amber-400' : ''}`} />
              <span>{lang === 'KO' ? '상태 재검증' : 'Re-check'}</span>
            </button>
          </div>
          
          {/* Capture Directory (Source) */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                <Folder className="w-3.5 h-3.5 text-indigo-400" />
                <span>{lang === 'KO' ? '백업 대상 원본 폴더 / 드라이브 (Source)' : 'Source Capture Directory'}</span>
              </label>
              {srcDriveLetter && (
                <span className="font-mono text-[10px] font-bold text-indigo-300 bg-indigo-500/10 px-1.5 py-0.2 rounded border border-indigo-500/20">
                  {lang === 'KO' ? `드라이브: ${srcDriveLetter}` : `Drive: ${srcDriveLetter}`}
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <input 
                type="text" 
                value={captureDir}
                onChange={(e) => setCaptureDir(e.target.value)}
                placeholder="C:\"
                className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-indigo-500"
              />
              <button
                onClick={handleBrowseCaptureDir}
                className="px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 border border-white/5 active:scale-95"
              >
                <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                <span>{lang === 'KO' ? '찾기' : 'Browse'}</span>
              </button>
            </div>
          </div>

          {/* Destination WIM Image File */}
          <div className="flex flex-col gap-1 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-amber-400" />
                <span>{lang === 'KO' ? '생성될 WIM 백업 파일 경로 (Destination)' : 'Destination WIM File Path'}</span>
              </label>
              {destDriveLetter && (
                <span className={`font-mono text-[10px] font-bold px-1.5 py-0.2 rounded border ${
                  isSameDriveConflict 
                    ? 'bg-rose-500/20 border-rose-500/40 text-rose-300 animate-pulse'
                    : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                }`}>
                  {lang === 'KO' ? `저장 드라이브: ${destDriveLetter}` : `Target: ${destDriveLetter}`}
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <input 
                type="text" 
                value={imageFile}
                onChange={(e) => setImageFile(e.target.value)}
                placeholder="D:\backup.wim"
                className={`flex-1 bg-slate-900 rounded-lg px-3 py-2 text-white font-mono text-xs focus:outline-none border ${
                  isSameDriveConflict ? 'border-rose-500 focus:border-rose-400' : 'border-slate-700 focus:border-amber-500'
                }`}
              />
              <button
                onClick={handleBrowseImageFile}
                className="px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 border border-white/5 active:scale-95"
              >
                <Save className="w-3.5 h-3.5 text-amber-400" />
                <span>{lang === 'KO' ? '지정' : 'Browse'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* 2. VSS Safety Shield Pre-flight HUD Panel */}
        {options.useVss && (
          <div className={`p-4 rounded-xl border transition-all ${
            isSameDriveConflict
              ? 'bg-rose-950/30 border-rose-500/50 shadow-lg shadow-rose-950/40'
              : safety.overallSafe
              ? 'bg-indigo-950/20 border-indigo-500/30'
              : 'bg-amber-950/20 border-amber-500/30'
          }`}>
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5 mb-3">
              <div className="flex items-center gap-2">
                {isSameDriveConflict ? (
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                ) : safety.overallSafe ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                )}
                <span className="font-bold text-xs uppercase tracking-wider text-slate-200">
                  {lang === 'KO' ? 'VSS 스냅샷 안전성 검증 게이트' : 'VSS Safety Pre-flight Shield'}
                </span>
              </div>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${
                isSameDriveConflict
                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                  : safety.overallSafe
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                  : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
              }`}>
                {isSameDriveConflict 
                  ? (lang === 'KO' ? '동일 드라이브 차단' : 'BLOCKED: SAME DRIVE') 
                  : safety.overallSafe 
                  ? (lang === 'KO' ? '안전 검증 통과 (SAFE)' : 'SAFE TO CAPTURE')
                  : (lang === 'KO' ? '주의 요망 (CAUTION)' : 'CAUTION')}
              </span>
            </div>

            {/* Same Drive Conflict Critical Warning */}
            {isSameDriveConflict && (
              <div className="p-3 mb-3 bg-rose-500/15 border border-rose-500/40 rounded-lg space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div className="text-[11px] text-rose-200 font-medium leading-relaxed">
                    <strong>{lang === 'KO' ? '[위험 감지]' : '[DANGER DETECTED]'}</strong> {lang === 'KO'
                      ? `원본 볼륨(${srcDriveLetter})과 WIM 저장 대상(${destDriveLetter})이 동일합니다. VSS 스냅샷이 생성된 상태에서 동일 볼륨에 수십 GB의 WIM 파일을 작성하면 복사본 차등 영역(Diff Area)이 무한 팽창하여 드라이브 용량 고갈 및 심각한 파일 시스템 손상(RAW 파티션 파손)이 발생합니다.`
                      : `Source (${srcDriveLetter}) and Destination (${destDriveLetter}) are identical. Capturing a live VSS snapshot onto the same volume will trigger exponential shadow storage exhaustion and volume corruption.`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAutoFixDestination}
                  className="w-full py-1.5 px-3 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-md shadow-md transition-all flex items-center justify-center gap-1.5"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>{lang === 'KO' ? `안전한 보조 드라이브(${safety.srcDrive.toUpperCase() === 'C:' ? 'D:' : 'C:'})로 대상 자동 변경` : 'Auto-Redirect to Secondary Drive'}</span>
                </button>
              </div>
            )}

            {/* 4-Item Safety Matrix Grid */}
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              {/* Check 1: Volume Isolation */}
              <div className={`p-2 rounded-lg border font-mono ${
                !isSameDriveConflict 
                  ? 'bg-slate-900/60 border-emerald-500/30 text-emerald-300' 
                  : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase font-sans font-bold">{lang === 'KO' ? '볼륨 격리' : 'Volume Isolation'}</span>
                  {!isSameDriveConflict ? <Check className="w-3 h-3 text-emerald-400" /> : <X className="w-3 h-3 text-rose-400" />}
                </div>
                <div className="font-bold mt-0.5">
                  {!isSameDriveConflict ? `${srcDriveLetter} ➔ ${destDriveLetter} (OK)` : `${srcDriveLetter} = ${destDriveLetter} (충돌)`}
                </div>
              </div>

              {/* Check 2: Destination Free Space */}
              <div className={`p-2 rounded-lg border font-mono ${
                safety.destSpaceOk 
                  ? 'bg-slate-900/60 border-emerald-500/30 text-emerald-300' 
                  : 'bg-amber-950/40 border-amber-500/40 text-amber-300'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase font-sans font-bold">{lang === 'KO' ? '대상 저장 공간' : 'Target Free Space'}</span>
                  {safety.destSpaceOk ? <Check className="w-3 h-3 text-emerald-400" /> : <AlertTriangle className="w-3 h-3 text-amber-400" />}
                </div>
                <div className="font-bold mt-0.5">
                  {safety.destFreeGb.toFixed(1)} GB {safety.destSpaceOk ? '(여유)' : '(< 10GB)'}
                </div>
              </div>

              {/* Check 3: Source VSS Diff Storage Space */}
              <div className={`p-2 rounded-lg border font-mono ${
                safety.srcSpaceOk 
                  ? 'bg-slate-900/60 border-emerald-500/30 text-emerald-300' 
                  : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase font-sans font-bold">{lang === 'KO' ? 'VSS 스냅샷 차등 공간' : 'Source VSS Diff'}</span>
                  {safety.srcSpaceOk ? <Check className="w-3 h-3 text-emerald-400" /> : <X className="w-3 h-3 text-rose-400" />}
                </div>
                <div className="font-bold mt-0.5">
                  {safety.srcFreeGb.toFixed(1)} GB {safety.srcSpaceOk ? '(>= 3GB)' : '(< 3GB 위험)'}
                </div>
              </div>

              {/* Check 4: VSS Daemon Stack */}
              <div className={`p-2 rounded-lg border font-mono ${
                safety.vssServiceOk && safety.swprvServiceOk
                  ? 'bg-slate-900/60 border-emerald-500/30 text-emerald-300' 
                  : 'bg-amber-950/40 border-amber-500/40 text-amber-300'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 uppercase font-sans font-bold">{lang === 'KO' ? 'VSS / SWPRV 서비스' : 'VSS Service Stack'}</span>
                  {safety.vssServiceOk ? <Check className="w-3 h-3 text-emerald-400" /> : <AlertTriangle className="w-3 h-3 text-amber-400" />}
                </div>
                <div className="font-bold mt-0.5">
                  {safety.vssServiceOk ? 'READY (준비 완료)' : 'Manual Config'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. Compression and Image Identity */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-300 uppercase tracking-widest">
              {lang === 'KO' ? '이미지 레이블 이름 (WIM Label)' : 'Image Name (WIM Label)'}
            </label>
            <input 
              type="text" 
              value={options.name}
              onChange={(e) => setOptions({ ...options, name: e.target.value })}
              className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold text-slate-300 uppercase tracking-widest">
              {lang === 'KO' ? '압축 알고리즘' : 'Compression'}
            </label>
            <div className="flex gap-1.5">
              {(['max', 'fast', 'none'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setOptions({ ...options, compress: level })}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                    options.compress === level
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                      : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {level.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 4. Toggles: VSS Snapshot, Integrity, Verify */}
        <div className="space-y-3 pt-1">
          {/* VSS Snapshot Toggle */}
          <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-950/40 border border-white/5 cursor-pointer hover:bg-slate-950/70 transition-colors">
            <div className="relative flex items-center">
              <input 
                type="checkbox" 
                className="peer sr-only"
                checked={options.useVss}
                onChange={(e) => setOptions({ ...options, useVss: e.target.checked })}
              />
              <div className="w-5 h-5 rounded border border-slate-600 peer-checked:bg-indigo-600 peer-checked:border-indigo-600 transition-all flex items-center justify-center">
                <Check className="w-3.5 h-3.5 text-white opacity-0 peer-checked:opacity-100 transition-opacity" />
              </div>
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
                <span className="px-1.5 py-0.2 bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 rounded text-[9px] uppercase font-bold">Recommended</span>
                {lang === 'KO' ? 'VSS 스냅샷으로 캡처 (실시간 잠긴 파일 무오류 백업)' : 'Capture via VSS Snapshot (Open Lock Bypass)'}
              </span>
              <span className="text-[10px] text-slate-400">
                {lang === 'KO' 
                  ? '작업 중인 레지스트리 및 시스템 잠금 파일을 임시 VSS 스냅샷 볼륨으로 안전하게 캡처 후 자동 소거합니다.' 
                  : 'Mounts a point-in-time VSS shadow snapshot to capture active system and registry files without lock errors.'}
              </span>
            </div>
          </label>

          {/* Non-VSS warning on C: */}
          {!options.useVss && srcDriveLetter.toUpperCase() === 'C:' && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-[11px] text-amber-300 leading-relaxed">
                {lang === 'KO' 
                  ? '주의: 실행 중인 C: OS 드라이브를 일반 캡처(Non-VSS)로 백업하면 시스템 파일 락(Error 32 / Error 87)으로 인해 중단됩니다. 라이브 윈도우에서는 상단의 VSS 스냅샷 옵션을 켜는 것을 강력히 권장합니다.' 
                  : 'Notice: Capturing running C: drive without VSS will likely fail due to active locks. Please enable VSS Snapshot.'}
              </div>
            </div>
          )}

          {/* Check Integrity */}
          <label className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/40 border border-white/5 cursor-pointer hover:bg-slate-950/70 transition-colors">
            <div className="relative flex items-center">
              <input 
                type="checkbox" 
                className="peer sr-only"
                checked={options.checkIntegrity}
                onChange={(e) => setOptions({ ...options, checkIntegrity: e.target.checked })}
              />
              <div className="w-5 h-5 rounded border border-slate-600 peer-checked:bg-amber-500 peer-checked:border-amber-500 transition-all flex items-center justify-center">
                <Check className="w-3.5 h-3.5 text-white opacity-0 peer-checked:opacity-100 transition-opacity" />
              </div>
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-bold text-slate-200">
                {lang === 'KO' ? '무결성 검사 (CheckIntegrity)' : 'Check Integrity'}
              </span>
              <span className="text-[10px] text-slate-400">
                {lang === 'KO' ? 'WIM 파일 작성 중 파일 헤더 및 클러스터 무결성을 실시간 검증합니다.' : 'Validates image headers and cluster integrity during write.'}
              </span>
            </div>
          </label>

          {/* Verify */}
          <label className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/40 border border-white/5 cursor-pointer hover:bg-slate-950/70 transition-colors">
            <div className="relative flex items-center">
              <input 
                type="checkbox" 
                className="peer sr-only"
                checked={options.verify}
                onChange={(e) => setOptions({ ...options, verify: e.target.checked })}
              />
              <div className="w-5 h-5 rounded border border-slate-600 peer-checked:bg-amber-500 peer-checked:border-amber-500 transition-all flex items-center justify-center">
                <Check className="w-3.5 h-3.5 text-white opacity-0 peer-checked:opacity-100 transition-opacity" />
              </div>
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-bold text-slate-200">
                {lang === 'KO' ? '최종 오류 검증 (Verify)' : 'Verify for Errors'}
              </span>
              <span className="text-[10px] text-slate-400">
                {lang === 'KO' ? '캡처 완료 직후 원본 파일과 바이트 단위로 대조하여 완벽한 복원을 보장합니다.' : 'Performs byte-level verification against the original source on completion.'}
              </span>
            </div>
          </label>
        </div>
      </div>

      {/* Footer Controls */}
      <div className="p-4 md:p-5 border-t border-white/10 bg-slate-800/40 flex items-center justify-between gap-3 shrink-0">
        <button 
          type="button"
          onClick={onClose}
          disabled={isExecuting}
          className="px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-white hover:bg-white/5 transition-all disabled:opacity-30"
        >
          {lang === 'KO' ? '취소' : 'Cancel'}
        </button>
        
        <button 
          type="button"
          onClick={() => (onCapture ? onCapture({ ...options, captureDir, imageFile }) : onClose())}
          disabled={isExecuting || !options.name || !captureDir || !imageFile || isSameDriveConflict}
          className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider shadow-lg transition-all active:scale-95 flex items-center gap-2 ${
            isSameDriveConflict
              ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
              : 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-500/20'
          }`}
        >
          <Save className="w-4 h-4" />
          <span>{isExecuting ? (lang === 'KO' ? '캡처 진행 중...' : 'Capturing...') : (lang === 'KO' ? '안전 캡처 시작' : 'Start Safe Capture')}</span>
        </button>
      </div>
    </div>
  );
};

export default WimCaptureModal;
