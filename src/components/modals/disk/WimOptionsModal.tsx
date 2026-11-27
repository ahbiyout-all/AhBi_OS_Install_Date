import React from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';
import { systemApi } from '@/services/systemApi';

interface WimOptionsModalProps {
  lang: Language;
  onClose: () => void;
  onApply: (options: { 
    doFormat: boolean; 
    createBootFiles: boolean; 
    efiLetter: string;
    imageFile: string;
    applyDir: string;
    index: string;
  }) => void;
  isExecuting: boolean;
  initialOptions: { doFormat: boolean; createBootFiles: boolean; efiLetter: string };
  applyDir: string;
  imageFile: string;
  fetchWimIndices?: (imageFile: string) => Promise<any[]>;
}

const DEFAULT_APPLY_OPTIONS = {
  doFormat: false,
  createBootFiles: true,
  efiLetter: 'AUTO'
};

const WimOptionsModal: React.FC<WimOptionsModalProps> = ({
  lang,
  onClose,
  onApply,
  isExecuting,
  initialOptions,
  applyDir: initialApplyDir,
  imageFile: initialImageFile,
  fetchWimIndices
}) => {
  const [options, setOptions] = React.useState(initialOptions || DEFAULT_APPLY_OPTIONS);
  const [applyDir, setApplyDir] = React.useState(initialApplyDir || 'C:\\');
  const [imageFile, setImageFile] = React.useState(initialImageFile || 'D:\\install.wim');

  const [indices, setIndices] = React.useState<any[]>([]);
  const [isLoadingIndices, setIsLoadingIndices] = React.useState(false);
  const [selectedIndex, setSelectedIndex] = React.useState("1");

  // Load WIM editions/indices automatically when the imageFile state is resolved or modified
  React.useEffect(() => {
    if (imageFile && fetchWimIndices) {
      let active = true;
      const load = async () => {
        setIsLoadingIndices(true);
        try {
          const list = await fetchWimIndices(imageFile);
          if (active && list && list.length > 0) {
            setIndices(list);
            setSelectedIndex(list[0].Index || "1");
          } else if (active) {
            setIndices([]);
          }
        } catch (e) {
          console.error("Failed to load image indices dynamically", e);
          if (active) setIndices([]);
        } finally {
          if (active) setIsLoadingIndices(false);
        }
      };

      const delayDebounce = setTimeout(() => {
        load();
      }, 400);

      return () => {
        active = false;
        clearTimeout(delayDebounce);
      };
    }
  }, [imageFile, fetchWimIndices]);

  const handleBrowseApplyDir = async () => {
    if (systemApi?.showOpenDialog) {
      const res = await systemApi.showOpenDialog({
        title: lang === 'KO' ? '복원할 대상 드라이브/폴더 선택 (파일 탐색기)' : 'Select Target Apply Directory (File Explorer)',
        defaultPath: applyDir,
        properties: ['openDirectory']
      });
      if (!res.canceled && res.filePaths?.[0]) {
        setApplyDir(res.filePaths[0]);
      }
    } else {
      const dir = prompt(lang === 'KO' ? "복원할 대상 드라이브/폴더 경로를 입력하세요:" : "Enter Target Apply Folder Path:", applyDir);
      if (dir) setApplyDir(dir);
    }
  };

  const handleBrowseImageFile = async () => {
    if (systemApi?.showOpenDialog) {
      const res = await systemApi.showOpenDialog({
        title: lang === 'KO' ? '복원할 원본 WIM/ESD 이미지 파일 선택' : 'Select Source WIM/ESD Image File',
        defaultPath: imageFile || 'D:\\backup.wim',
        filters: [{ name: 'WIM/ESD Files (*.wim, *.esd)', extensions: ['wim', 'esd'] }],
        properties: ['openFile']
      });
      if (!res.canceled && res.filePaths?.[0]) {
        setImageFile(res.filePaths[0]);
      }
    } else {
      const file = prompt(lang === 'KO' ? "복원할 원본 WIM/ESD 파일 경로를 입력하세요:" : "Enter Source WIM/ESD Image Path:", imageFile);
      if (file) setImageFile(file);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
      <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-600 rounded-xl">
            <SYSTEM_ICONS.Save className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-white tracking-tight text-lg">
              {lang === 'KO' ? '설치 및 복원 옵션' : 'WIM Image Apply Options'}
            </h3>
            <p className="text-[11px] text-slate-400">
              {lang === 'KO' ? '원본 WIM 이미지와 대상 드라이브/폴더 탐색 지정을 지휘합니다.' : 'Select source backup WIM/ESD and configure installation variables.'}
            </p>
          </div>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
          <SYSTEM_ICONS.Close className="w-5 h-5" />
        </button>
      </div>
      
      <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar flex-1 min-h-0">
        <div className="space-y-4">

          {/* Interactive Path Navigator (WIM Explorer look) */}
          <div className="flex flex-col gap-1.5 p-4 rounded-xl bg-slate-950/50 border border-white/5">
            <div className="text-[10px] font-black tracking-widest text-emerald-500 uppercase flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              {lang === 'KO' ? '실시간 탐색 경로 지정' : 'Path Navigator'}
            </div>

            {/* Source WIM File Input */}
            <div className="flex flex-col gap-1 mt-1">
              <label className="text-[11px] font-bold text-slate-400">
                {lang === 'KO' ? '원본 백업 이미지 (Source WIM/ESD)' : 'Source WIM/ESD Image File'}
              </label>
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-slate-500">
                    <SYSTEM_ICONS.HardDrive className="w-4 h-4" />
                  </div>
                  <input 
                    type="text" 
                    value={imageFile}
                    onChange={(e) => setImageFile(e.target.value)}
                    placeholder="D:\backup.wim"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-[12px] text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <button
                  onClick={handleBrowseImageFile}
                  className="px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 border border-white/5"
                  title={lang === 'KO' ? '파일 찾기' : 'Browse File'}
                >
                  <SYSTEM_ICONS.FolderOpen className="w-4 h-4 text-emerald-400" />
                  {lang === 'KO' ? '찾기' : 'Browse'}
                </button>
              </div>
            </div>

            {/* Target Apply Directory Input */}
            <div className="flex flex-col gap-1 mt-2">
              <label className="text-[11px] font-bold text-slate-400">
                {lang === 'KO' ? '복원 대상 폴더/드라이브 (Destination)' : 'Target Apply Folder/Drive'}
              </label>
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-slate-500">
                    <SYSTEM_ICONS.Folder className="w-4 h-4" />
                  </div>
                  <input 
                    type="text" 
                    value={applyDir}
                    onChange={(e) => setApplyDir(e.target.value)}
                    placeholder="C:\"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-[12px] text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <button
                  onClick={handleBrowseApplyDir}
                  className="px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 border border-white/5"
                  title={lang === 'KO' ? '폴더 찾아보기' : 'Browse Folder'}
                >
                  <SYSTEM_ICONS.FolderOpen className="w-4 h-4 text-emerald-400" />
                  {lang === 'KO' ? '찾기' : 'Browse'}
                </button>
              </div>
            </div>
          </div>

          {/* Real-time scan result of WIM editions/indices */}
          {isLoadingIndices && (
            <div className="py-2.5 px-4 rounded-xl bg-slate-950/25 border border-white/5 flex items-center gap-3 animate-pulse">
              <div className="w-4 h-4 rounded-full border-2 border-slate-600 border-t-emerald-500 animate-spin"></div>
              <span className="text-xs text-slate-400 font-bold">
                {lang === 'KO' ? '이미지 세부 에디션 정보를 스캔하는 중...' : 'Scanning image details & editions...'}
              </span>
            </div>
          )}

          {/* Edition Select Dropdown */}
          {!isLoadingIndices && indices.length > 0 && (
            <div className="flex flex-col gap-1 mt-2 p-4 rounded-xl bg-slate-950/25 border border-white/5 animate-in fade-in ease-out duration-200">
              <label className="text-[11px] font-black text-emerald-400 uppercase tracking-widest flex items-center gap-1.5 mb-1.5">
                <SYSTEM_ICONS.Bolt className="w-3.5 h-3.5" />
                {lang === 'KO' ? '복구할 에디션 선택' : 'Edition (Index) selection'}
              </label>
              <select
                value={selectedIndex}
                onChange={(e) => setSelectedIndex(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-[12px] font-mono text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                {indices.map((idx, index) => (
                  <option key={`${idx?.Index || ''}-${index}`} value={idx.Index} className="bg-slate-900 text-white font-mono">
                    INDEX {idx.Index}: {idx.Name || `Edition ${idx.Index}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Manual Index Fallback if not loaded */}
          {!isLoadingIndices && indices.length === 0 && imageFile && (
            <div className="flex flex-col gap-1 mt-2 p-4 rounded-xl bg-slate-950/25 border border-white/5 animate-in fade-in ease-out duration-200">
              <label className="text-[11px] font-bold text-slate-300 uppercase tracking-widest">
                {lang === 'KO' ? '이미지 인덱스 번호 (기본: 1)' : 'Image Index Number (Default: 1)'}
              </label>
              <input
                type="text"
                value={selectedIndex}
                onChange={(e) => setSelectedIndex(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="1"
                className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-white font-mono focus:outline-none focus:border-emerald-500"
              />
              <span className="text-[10px] text-slate-500">
                {lang === 'KO' ? 'WIM 파일의 설치/복원 대상 인덱스 번호를 지정합니다.' : 'Specify target image index from the partition.'}
              </span>
            </div>
          )}

          <label className="flex items-center gap-3 cursor-pointer group pt-2">
            <div className="relative flex items-center">
              <input 
                type="checkbox" 
                className="peer sr-only"
                checked={options.doFormat}
                onChange={(e) => setOptions({ ...options, doFormat: e.target.checked })}
              />
              <div className="w-6 h-6 rounded-md border-2 border-slate-600 peer-checked:bg-emerald-500 peer-checked:border-emerald-500 transition-all flex items-center justify-center">
                <SYSTEM_ICONS.Check className="w-4 h-4 text-white opacity-0 peer-checked:opacity-100 transition-opacity" />
              </div>
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-white group-hover:text-emerald-400 transition-colors">
                {lang === 'KO' ? `대상 파티션 (${applyDir || 'C:\\'}) 포맷` : `Format Target (${applyDir || 'C:\\'})`}
              </span>
              <span className="text-[10px] text-rose-450 font-black">
                {lang === 'KO' ? '주의: 기존 데이터가 모두 영구 삭제됩니다 (클린 설치용)' : 'Warning: All data will be permanently deleted (Clean installation only)'}
              </span>
            </div>
          </label>

          <label className="flex items-center gap-3 cursor-pointer group">
            <div className="relative flex items-center">
              <input 
                type="checkbox" 
                className="peer sr-only"
                checked={options.createBootFiles}
                onChange={(e) => setOptions({ ...options, createBootFiles: e.target.checked })}
              />
              <div className="w-6 h-6 rounded-md border-2 border-slate-600 peer-checked:bg-emerald-500 peer-checked:border-emerald-500 transition-all flex items-center justify-center">
                <SYSTEM_ICONS.Check className="w-4 h-4 text-white opacity-0 peer-checked:opacity-100 transition-opacity" />
              </div>
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-white group-hover:text-emerald-400 transition-colors">
                {lang === 'KO' ? '부팅 파일(BCDBoot) 자동 구성' : 'Auto Create Boot Files (BCDBoot)'}
              </span>
              <span className="text-[10px] text-slate-400">
                {lang === 'KO' ? 'Windows OS 백업을 원본 드라이브에 주입 후 부팅 가능하도록 구성합니다.' : 'Generate boot records on target EFI partition immediately.'}
              </span>
            </div>
          </label>

          {options.createBootFiles && (
            <div className="pl-9 space-y-3 animate-in fade-in slide-in-from-top-2">
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-bold text-slate-300 uppercase tracking-widest mb-1 shadow-sm">
                  {lang === 'KO' ? 'EFI 드라이브 문자 할당 방식' : 'EFI Drive Letter Assignment'}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setOptions({ ...options, efiLetter: 'AUTO' })}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all border ${
                      options.efiLetter === 'AUTO'
                        ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-450 shadow-[0_0_10px_rgba(16,185,129,0.1)]'
                        : 'bg-slate-950 border-white/5 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    {lang === 'KO' ? '자동 감지 (권장)' : 'Dynamic Auto-Detect (Rec.)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOptions({ ...options, efiLetter: 'S' })}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all border ${
                      options.efiLetter !== 'AUTO'
                        ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-450'
                        : 'bg-slate-950 border-white/5 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    {lang === 'KO' ? '수동 지정' : 'Manual Assign'}
                  </button>
                </div>
              </div>

              {options.efiLetter !== 'AUTO' && (
                <div className="flex items-center gap-3 animate-in fade-in slide-in-from-top-1">
                  <span className="text-[11px] font-bold text-slate-400">
                    {lang === 'KO' ? '할당할 드라이브 문자:' : 'EFI Drive Letter:'}
                  </span>
                  <input 
                    type="text" 
                    value={options.efiLetter === 'AUTO' ? 'S' : options.efiLetter}
                    onChange={(e) => setOptions({ ...options, efiLetter: e.target.value.toUpperCase().replace(/[^A-Z]/g, '').substring(0, 1) || 'S' })}
                    placeholder="S"
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 w-16 text-center text-white font-mono focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                </div>
              )}

              <p className="text-[10px] text-slate-400 leading-relaxed bg-slate-950/40 p-3 rounded-lg border border-white/5">
                {lang === 'KO' 
                  ? '💡 [다중 EFI 오류 방지] 자동 감지(AUTO) 적용 시, 대상 OS 드라이브와 동일한 디스크 내의 올바른 EFI(ESP) 시스템 파티션을 우선 타겟팅합니다. 이미 문자가 있는 경우 그대로 이용하며, 문자가 없는 경우 비어 있는 드라이브 문자(S, T, U...)를 안전하게 자동 임시 마운트하여 bcdboot 작업을 수행한 후, 다시 마운트를 자동 제거하여 탐색기 불필요 표시를 영구 예방합니다.'
                  : '💡 [Prevent Multi-EFI Errors] Active Dynamic mode detects the physical disk hosting your selected Windows layout, locates only the correct ESP target on that SAME disk, avoids other active systems, allocates any unoccupied letter (S, T, U...) temporarily, maps BCDBoot, and cleans it up upon success.'}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="p-6 border-t border-white/5 bg-slate-800/30 flex gap-3 mt-auto shrink-0">
        <button 
          onClick={onClose}
          disabled={isExecuting}
          className="flex-1 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest text-slate-400 hover:bg-white/5 transition-colors disabled:opacity-30"
        >
          {lang === 'KO' ? '취소' : 'Cancel'}
        </button>
        <button 
          onClick={() => (onApply ? onApply({ ...options, imageFile, applyDir, index: selectedIndex }) : onClose())}
          disabled={isExecuting || !imageFile || !applyDir || !selectedIndex}
          className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-emerald-500/20 transition-all active:scale-95 disabled:opacity-50"
        >
          {isExecuting ? (lang === 'KO' ? '처리 중...' : 'Applying...') : (lang === 'KO' ? '적용 시작' : 'Start Apply')}
        </button>
      </div>
    </div>
  );
};

export default WimOptionsModal;
