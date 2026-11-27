import React, { useEffect, useState } from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';

import { systemApi } from '@/services/systemApi';

interface MountedImage {
  ImagePath: string;
  StorageType: number; // 1: ISO, 2: VHD, 3: VHDX
  Attached: boolean;
  DriveLetter: string | null;
}

interface IsoManagerModalProps {
  lang: Language;
  onClose: () => void;
  onDismount?: (imagePath: string) => Promise<void>;
  onMountNew?: () => Promise<void>;
  fetchMountedImages?: () => Promise<MountedImage[]>;
}

const defaultFetchMountedImages = async (): Promise<MountedImage[]> => {
  if (!systemApi?.runPowerShell) return [];
  const psScript = `
    $images = Get-DiskImage -ErrorAction SilentlyContinue | Select-Object ImagePath, StorageType, Attached
    $results = foreach ($img in $images) {
      if ($img.Attached) {
        $vol = (Get-DiskImage -ImagePath $img.ImagePath | Get-Volume -ErrorAction SilentlyContinue)
        $driveLetter = if ($vol) { $vol.DriveLetter } else { $null }
        [PSCustomObject]@{
          ImagePath = $img.ImagePath
          StorageType = [int]$img.StorageType
          Attached = [bool]$img.Attached
          DriveLetter = if ($driveLetter) { "$driveLetter" } else { $null }
        }
      }
    }
    if ($results) { $results | ConvertTo-Json } else { "[]" }
  `.trim();
  try {
    const res = await systemApi.runPowerShell(psScript);
    if (res && res.success && res.output) {
      const parsed = JSON.parse(res.output);
      return Array.isArray(parsed) ? parsed : [parsed];
    }
  } catch (e) {
    console.warn("IsoManager default fetch error:", e);
  }
  return [];
};

const defaultDismount = async (imagePath: string): Promise<void> => {
  if (systemApi?.runPowerShell) {
    await systemApi.runPowerShell(`Dismount-DiskImage -ImagePath "${imagePath}" -ErrorAction SilentlyContinue`);
  }
};

const defaultMountNew = async (): Promise<void> => {
  if (systemApi?.showOpenDialog) {
    const res = await systemApi.showOpenDialog({
      title: 'Select ISO or VHD to Mount',
      properties: ['openFile'],
      filters: [{ name: 'Disk Images', extensions: ['iso', 'vhd', 'vhdx'] }]
    });
    if (!res.canceled && res.filePaths?.[0]) {
      const selectedPath = res.filePaths[0];
      if (systemApi.runPowerShell) {
        await systemApi.runPowerShell(`Mount-DiskImage -ImagePath "${selectedPath}"`);
      }
    }
  }
};

const IsoManagerModal: React.FC<IsoManagerModalProps> = ({
  lang,
  onClose,
  onDismount,
  onMountNew,
  fetchMountedImages,
}) => {
  const [images, setImages] = useState<MountedImage[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const doFetch = fetchMountedImages || defaultFetchMountedImages;
  const doDismount = onDismount || defaultDismount;
  const doMountNew = onMountNew || defaultMountNew;

  const refreshList = async () => {
    setIsLoading(true);
    try {
      const data = await doFetch();
      setImages(Array.isArray(data) ? data : (data ? [data] : []));
    } catch (error) {
      console.error("Failed to fetch mounted images:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshList();
  }, []);

  const handleDismount = async (path: string) => {
    await doDismount(path);
    refreshList();
  };

  const handleMountNew = async () => {
    await doMountNew();
    refreshList();
    setTimeout(refreshList, 1500);
  };

  const getStorageTypeLabel = (type: number) => {
    switch (type) {
      case 1: return 'ISO';
      case 2: return 'VHD';
      case 3: return 'VHDX';
      default: return 'IMG';
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
      <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-cyan-600 rounded-xl">
            <SYSTEM_ICONS.FolderOpen className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-white tracking-tight text-lg">
              {lang === 'KO' ? 'ISO / 가상 디스크 관리' : 'ISO / Virtual Disk Manager'}
            </h3>
            <p className="text-[11px] text-slate-400 uppercase tracking-widest">
              {lang === 'KO' ? '현재 마운트된 이미지 목록' : 'Currently mounted images'}
            </p>
          </div>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
          <SYSTEM_ICONS.Close className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6 flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-4">
        <div className="flex items-center justify-between">
          <button 
            onClick={handleMountNew}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[11px] font-black uppercase tracking-widest transition-all active:scale-95 shadow-lg shadow-indigo-600/20"
          >
            <SYSTEM_ICONS.Plus className="w-4 h-4" />
            {lang === 'KO' ? '새 이미지 마운트' : 'Mount New Image'}
          </button>
          <button 
            onClick={refreshList}
            className="p-2 hover:bg-white/5 rounded-lg text-slate-400 hover:text-white transition-colors"
            title={lang === 'KO' ? '새로고침' : 'Refresh'}
          >
            <SYSTEM_ICONS.Refresh className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {isLoading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-2 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest animate-pulse">
              {lang === 'KO' ? '이미지 목록을 불러오는 중...' : 'Scanning for mounted images...'}
            </p>
          </div>
        ) : (!images || images.length === 0) ? (
          <div className="py-12 flex flex-col items-center justify-center gap-4 border-2 border-dashed border-white/5 rounded-3xl">
            <div className="p-4 bg-slate-800/50 rounded-2xl">
              <SYSTEM_ICONS.Search className="w-8 h-8 text-slate-600" />
            </div>
            <p className="text-[11px] text-slate-500 font-bold uppercase tracking-widest text-center max-w-[200px]">
              {lang === 'KO' ? '마운트된 이미지가 없습니다.' : 'No mounted images found.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {images.filter(img => img && img.ImagePath).map((img, idx) => (
              <div 
                key={idx}
                className="group relative p-4 bg-slate-950/50 border border-white/5 rounded-2xl hover:border-indigo-500/30 transition-all duration-300"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="relative">
                      <div className="p-3 bg-slate-800 rounded-xl group-hover:bg-indigo-600/20 transition-colors">
                        <SYSTEM_ICONS.Folder className="w-5 h-5 text-indigo-400" />
                      </div>
                      <div className="absolute -top-1 -right-1 px-1.5 py-0.5 bg-indigo-500 rounded text-[8px] font-black text-white">
                        {getStorageTypeLabel(img.StorageType)}
                      </div>
                    </div>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-2">
                        {img.DriveLetter && (
                          <span className="px-2 py-0.5 bg-indigo-500/20 border border-indigo-500/30 rounded text-[10px] font-black text-indigo-400">
                            {img.DriveLetter}:
                          </span>
                        )}
                        <span className="text-[12px] font-bold text-white truncate max-w-[200px]">
                          {img.ImagePath.split('\\').pop() || 'Unknown'}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 font-mono truncate mt-1">
                        {img.ImagePath}
                      </p>
                    </div>
                  </div>
                  
                  <button 
                    onClick={() => handleDismount(img.ImagePath)}
                    className="p-3 bg-rose-600/10 hover:bg-rose-600 text-rose-500 hover:text-white rounded-xl transition-all active:scale-90"
                    title={lang === 'KO' ? '마운트 해제' : 'Dismount'}
                  >
                    <SYSTEM_ICONS.Close className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="p-6 border-t border-white/5 bg-slate-800/30 flex gap-3 mt-auto shrink-0">
        <div className="flex-1 flex items-center gap-2">
           <SYSTEM_ICONS.Sparkles className="w-4 h-4 text-cyan-400" />
           <span className="text-[10px] text-slate-500 font-medium">
             {lang === 'KO' ? 'VHD/VHDX 파일도 관리할 수 있습니다.' : 'You can also manage VHD/VHDX files here.'}
           </span>
        </div>
        <button 
          onClick={onClose}
          className="px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest text-slate-400 hover:bg-white/5 transition-colors"
        >
          {lang === 'KO' ? '닫기' : 'Close'}
        </button>
      </div>
    </div>
  );
};

export default IsoManagerModal;
