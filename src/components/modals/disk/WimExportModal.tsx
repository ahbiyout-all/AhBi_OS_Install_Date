import React from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';
import { systemApi } from '@/services/systemApi';

interface WimExportModalProps {
  lang: Language;
  onClose: () => void;
  onExport: (options: { 
    sourceImage: string; 
    destImage: string; 
    index: string; 
    compress: 'recovery' | 'max' | 'fast' | 'none';
    checkIntegrity: boolean;
  }) => void;
  isExecuting: boolean;
  initialOptions: { compress: 'recovery' | 'max' | 'fast' | 'none'; checkIntegrity: boolean };
  sourceImage: string;
  destImage: string;
  fetchWimIndices?: (imageFile: string) => Promise<any[]>;
}

const DEFAULT_EXPORT_OPTIONS = {
  compress: 'recovery' as const,
  checkIntegrity: true
};

const WimExportModal: React.FC<WimExportModalProps> = ({
  lang,
  onClose,
  onExport,
  isExecuting,
  initialOptions,
  sourceImage: initialSourceImage,
  destImage: initialDestImage,
  fetchWimIndices
}) => {
  const [options, setOptions] = React.useState(initialOptions || DEFAULT_EXPORT_OPTIONS);
  const [sourceImage, setSourceImage] = React.useState(initialSourceImage || 'D:\\install.wim');
  const [destImage, setDestImage] = React.useState(initialDestImage || 'D:\\install.esd');

  const [indices, setIndices] = React.useState<any[]>([]);
  const [isLoadingIndices, setIsLoadingIndices] = React.useState(false);
  const [selectedIndex, setSelectedIndex] = React.useState("0"); // default "0" (ALL)

  // Load WIM/ESD indices automatically when sourceImage is loaded/changed
  React.useEffect(() => {
    if (sourceImage && fetchWimIndices && sourceImage.length > 3) {
      let active = true;
      const load = async () => {
        setIsLoadingIndices(true);
        try {
          const list = await fetchWimIndices(sourceImage);
          if (active && list && list.length > 0) {
            setIndices(list);
            setSelectedIndex("0"); // Offer ALL by default if possible, or 1
          } else if (active) {
            setIndices([]);
          }
        } catch (e) {
          console.error("Failed to load WIM/ESD indices for export", e);
          if (active) setIndices([]);
        } finally {
          if (active) setIsLoadingIndices(false);
        }
      };

      const delayDebounce = setTimeout(() => {
        load();
      }, 500);

      return () => {
        active = false;
        clearTimeout(delayDebounce);
      };
    }
  }, [sourceImage, fetchWimIndices]);

  // Sync compression type automatically when destImage extension changes
  React.useEffect(() => {
    if (destImage.toLowerCase().endsWith('.esd')) {
      setOptions(prev => ({ ...prev, compress: 'recovery' }));
    } else if (destImage.toLowerCase().endsWith('.wim') && options.compress === 'recovery') {
      setOptions(prev => ({ ...prev, compress: 'fast' }));
    }
  }, [destImage]);

  const handleBrowseSourceImage = async () => {
    if (systemApi?.showOpenDialog) {
      const res = await systemApi.showOpenDialog({
        title: lang === 'KO' ? '변환 완료할 원본 WIM/ESD 파일 선택' : 'Select Source WIM/ESD File',
        defaultPath: sourceImage || 'D:\\backup.wim',
        filters: [{ name: 'Windows Image Files (*.wim, *.esd)', extensions: ['wim', 'esd'] }],
        properties: ['openFile']
      });
      if (!res.canceled && res.filePaths?.[0]) {
        setSourceImage(res.filePaths[0]);
      }
    } else {
      const file = prompt(lang === 'KO' ? "원본 WIM/ESD 이미지 파일 경로를 입력하세요:" : "Enter Source WIM/ESD File Path:", sourceImage);
      if (file) setSourceImage(file);
    }
  };

  const handleBrowseDestImage = async () => {
    if (systemApi?.showSaveDialog) {
      const res = await systemApi.showSaveDialog({
        title: lang === 'KO' ? '변환 및 저장할 대상 WIM/ESD 파일 위치 선택' : 'Save Exported File As',
        defaultPath: destImage || 'ExportedImage.esd',
        filters: [
          { name: 'ESD Files (*.esd)', extensions: ['esd'] },
          { name: 'WIM Files (*.wim)', extensions: ['wim'] }
        ]
      });
      if (!res.canceled && res.filePath) {
        setDestImage(res.filePath);
      }
    } else if (systemApi?.showOpenDialog) {
      const res = await systemApi.showOpenDialog({
        title: lang === 'KO' ? '변환 및 저장할 대상 WIM/ESD 파일 위치 선택' : 'Save Exported File As',
        defaultPath: destImage || 'ExportedImage.esd',
        filters: [
          { name: 'ESD Files (*.esd)', extensions: ['esd'] },
          { name: 'WIM Files (*.wim)', extensions: ['wim'] }
        ],
        properties: ['openFile']
      });
      if (!res.canceled && res.filePaths?.[0]) {
        setDestImage(res.filePaths[0]);
      }
    } else {
      const file = prompt(lang === 'KO' ? "대상 이미지 파일 경로를 입력하세요:" : "Enter Destination File Path:", destImage);
      if (file) setDestImage(file);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
      <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600 rounded-xl">
            <SYSTEM_ICONS.Save className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <h3 className="font-bold text-white tracking-tight text-lg">
              {lang === 'KO' ? '이미지 포맷 변환 및 내보내기' : 'Export & Convert Image'}
            </h3>
            <p className="text-[11px] text-slate-400">
              {lang === 'KO' ? 'WIM ⇔ ESD 복수 버전을 내보내거나 압축 변환을 일괄 수행합니다.' : 'Export and partition WIM and ESD dynamic images flawlessly.'}
            </p>
          </div>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
          <SYSTEM_ICONS.Close className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar flex-1 min-h-0">
        <div className="space-y-4">
          
          {/* Path Selections */}
          <div className="flex flex-col gap-1.5 p-4 rounded-xl bg-slate-950/50 border border-white/5">
            <div className="text-[10px] font-black tracking-widest text-indigo-400 uppercase flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></span>
              {lang === 'KO' ? '포맷 변환 탐색 경로' : 'Convert Path Navigator'}
            </div>

            {/* Source Image */}
            <div className="flex flex-col gap-1 mt-1">
              <label className="text-[11px] font-bold text-slate-400">
                {lang === 'KO' ? '변환 대상 원본 (Source WIM/ESD)' : 'Source WIM/ESD Image'}
              </label>
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-slate-500">
                    <SYSTEM_ICONS.Folder className="w-4 h-4" />
                  </div>
                  <input 
                    type="text" 
                    value={sourceImage}
                    onChange={(e) => setSourceImage(e.target.value)}
                    placeholder="D:\backup.wim"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-[12px] text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <button
                  onClick={handleBrowseSourceImage}
                  className="px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 border border-white/5"
                  title={lang === 'KO' ? '파일 찾아보기' : 'Browse Source'}
                >
                  <SYSTEM_ICONS.FolderOpen className="w-4 h-4 text-indigo-400" />
                  {lang === 'KO' ? '찾기' : 'Browse'}
                </button>
              </div>
            </div>

            {/* Destination Image */}
            <div className="flex flex-col gap-1 mt-2">
              <label className="text-[11px] font-bold text-slate-400">
                {lang === 'KO' ? '변환 목적지 파일 (Destination WIM/ESD)' : 'Export Destination File'}
              </label>
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-slate-500">
                    <SYSTEM_ICONS.HardDrive className="w-4 h-4" />
                  </div>
                  <input 
                    type="text" 
                    value={destImage}
                    onChange={(e) => setDestImage(e.target.value)}
                    placeholder="D:\ExportedImage.esd"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-[12px] text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <button
                  onClick={handleBrowseDestImage}
                  className="px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 border border-white/5"
                  title={lang === 'KO' ? '파일 경로 찾아보기' : 'Browse Destination Location'}
                >
                  <SYSTEM_ICONS.Save className="w-4 h-4 text-indigo-400" />
                  {lang === 'KO' ? '저장' : 'Browse'}
                </button>
              </div>
            </div>
          </div>

          {/* Indices Scan loading */}
          {isLoadingIndices && (
            <div className="py-2.5 px-4 rounded-xl bg-slate-950/25 border border-white/5 flex items-center gap-3 animate-pulse">
              <div className="w-4 h-4 rounded-full border-2 border-slate-600 border-t-indigo-500 animate-spin"></div>
              <span className="text-xs text-slate-400 font-bold">
                {lang === 'KO' ? '소스 이미지 내부의 인덱스 정보를 스캔하는 중...' : 'Scanning source file editions and indices...'}
              </span>
            </div>
          )}

          {/* Indices Select dropdown */}
          {!isLoadingIndices && indices.length > 0 && (
            <div className="flex flex-col gap-1 mt-2 p-4 rounded-xl bg-slate-950/25 border border-white/5 animate-in fade-in ease-out duration-200">
              <label className="text-[11px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-1.5 mb-1.5">
                <SYSTEM_ICONS.Bolt className="w-3.5 h-3.5" />
                {lang === 'KO' ? '내보낼 인덱스/에디션' : 'Target Index to Export'}
              </label>
              <select
                value={selectedIndex}
                onChange={(e) => setSelectedIndex(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-[12px] font-mono text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="0" className="bg-slate-900 text-white font-mono">
                  {lang === 'KO' ? '0: 모든 에디션 한꺼번에 내보내기 (ALL INDICES)' : '0: Export All Editions (ALL INDICES)'}
                </option>
                {indices.map((idx, index) => (
                  <option key={`${idx?.Index || ''}-${index}`} value={idx.Index} className="bg-slate-900 text-white font-mono">
                    INDEX {idx.Index}: {idx.Name || `Edition ${idx.Index}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Fallback Index Input */}
          {!isLoadingIndices && indices.length === 0 && sourceImage && (
            <div className="flex flex-col gap-1 mt-2 p-4 rounded-xl bg-slate-950/25 border border-white/5">
              <label className="text-[11px] font-bold text-slate-300 uppercase tracking-widest">
                {lang === 'KO' ? '내보낼 에디션 인덱스 (0: 전체)' : 'Source Index of Edition (0: All)'}
              </label>
              <input
                type="text"
                value={selectedIndex}
                onChange={(e) => setSelectedIndex(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="1"
                className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-white font-mono focus:outline-none focus:border-indigo-500"
              />
            </div>
          )}

          {/* Compression selection list */}
          <div className="flex flex-col gap-1 mt-4">
            <label className="text-[11px] font-bold text-slate-300 uppercase tracking-widest">
              {lang === 'KO' ? '압축 형태 (Compression Format)' : 'Compression Option'}
            </label>
            <div className="flex gap-2">
              {([
                { key: 'recovery', label: 'RECOVERY (ESD)' },
                { key: 'max', label: 'MAX (WIM)' },
                { key: 'fast', label: 'FAST' },
                { key: 'none', label: 'NONE' }
              ] as const).map((level) => (
                <button
                  type="button"
                  key={level.key}
                  onClick={() => setOptions({ ...options, compress: level.key })}
                  className={`flex-1 py-2 rounded-lg text-[10px] font-black transition-all border ${
                    options.compress === level.key
                      ? 'bg-indigo-600/20 border-indigo-500/50 text-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.15)]'
                      : 'bg-slate-950 border-white/5 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  {level.label}
                </button>
              ))}
            </div>

            {options.compress === 'recovery' && (
              <span className="text-[10px] text-pink-500 font-bold mt-1">
                {lang === 'KO' ? 'ESD 초고압축: 용량이 가장 미려하지만 변환 시간이 길고 편집이 불가합니다.' : 'Ultra High Compression: Optimal for final storage, read-only mode.'}
              </span>
            )}
            {options.compress === 'max' && (
              <span className="text-[10px] text-slate-500 mt-1">
                {lang === 'KO' ? 'WIM 세부 정밀 압축' : 'Standard High level WIM compression.'}
              </span>
            )}
            {options.compress === 'fast' && (
              <span className="text-[10px] text-slate-500 mt-1">
                {lang === 'KO' ? '일치 포맷 빠른 속도 변환' : 'Fast conversion option.'}
              </span>
            )}
            {options.compress === 'none' && (
              <span className="text-[10px] text-rose-500 mt-1">
                {lang === 'KO' ? '압축 안 함 (Raw 복제)' : 'No compression applied.'}
              </span>
            )}
          </div>

          {/* Extra options */}
          <div className="mt-4 pt-4 border-t border-white/5">
            <label className="flex items-center gap-3 cursor-pointer group">
              <div className="relative flex items-center">
                <input 
                  type="checkbox" 
                  className="peer sr-only"
                  checked={options.checkIntegrity}
                  onChange={(e) => setOptions({ ...options, checkIntegrity: e.target.checked })}
                />
                <div className="w-6 h-6 rounded-md border-2 border-slate-600 peer-checked:bg-indigo-655 peer-checked:border-indigo-600/80 transition-all flex items-center justify-center">
                  <SYSTEM_ICONS.Check className="w-4 h-4 text-white opacity-0 peer-checked:opacity-100 transition-opacity" />
                </div>
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-bold text-white group-hover:text-indigo-400 transition-colors">
                  {lang === 'KO' ? '변환 무결성 확인 (CheckIntegrity)' : 'Check Image Integrity'}
                </span>
                <span className="text-[10px] text-slate-500">
                  {lang === 'KO' ? '작업 중 파일 손상을 탐지하고 진행 상태 정교성을 검증합니다.' : 'Detect file or block level corruption during writing.'}
                </span>
              </div>
            </label>
          </div>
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
          onClick={() => (onExport ? onExport({ ...options, sourceImage, destImage, index: selectedIndex }) : onClose())}
          disabled={isExecuting || !sourceImage || !destImage || !selectedIndex}
          className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-indigo-500/20 transition-all active:scale-95 disabled:opacity-50"
        >
          {isExecuting ? (lang === 'KO' ? '처리 중...' : 'Exporting...') : (lang === 'KO' ? '내보내기 시작' : 'Start Export')}
        </button>
      </div>
    </div>
  );
};

export default WimExportModal;
