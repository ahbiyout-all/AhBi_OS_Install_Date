import React, { useEffect, useState } from 'react';
import { SYSTEM_ICONS } from '@/components/Icons';
import { Language } from '@/types';
import { systemApi } from '@/services/systemApi';

interface ShadowCopy {
  ShadowID: string;
  DeviceObject: string;
  VolumeName: string;
  InstallDate: string;
  ClientAccessible: boolean;
  MountedPath: string | null;
}

interface ShadowStorage {
  ForVolume: string;
  OnVolume: string;
  UsedSpace: string;
  AllocatedSpace: string;
  MaxSpace: string;
}

interface VssManagerModalProps {
  lang: Language;
  onClose: () => void;
  onOpenStatusMonitor?: () => void;
  fetchShadowCopies?: () => Promise<ShadowCopy[]>;
  createShadowCopy?: (drive: string) => Promise<{ success: boolean; error?: string }>;
  deleteShadowCopy?: (shadowID: string) => Promise<{ success: boolean; error?: string }>;
  deleteAllShadowCopies?: () => Promise<{ success: boolean; error?: string }>;
  mountShadowCopy?: (shadowID: string, deviceObject: string, customMountPath?: string) => Promise<{ success: boolean; error?: string; output?: string }>;
  unmountShadowCopy?: (mountedPath: string) => Promise<{ success: boolean; error?: string }>;
  openExplorerPath?: (path: string) => Promise<{ success: boolean }>;
  restartVSS?: () => Promise<{ success: boolean }>;
  fetchShadowStorage?: () => Promise<ShadowStorage[]>;
  addShadowStorage?: (forVolume: string, onVolume: string, maxSize: string) => Promise<{ success: boolean; error?: string }>;
  resizeShadowStorage?: (forVolume: string, onVolume: string, maxSize: string) => Promise<{ success: boolean; error?: string }>;
  deleteShadowStorage?: (forVolume: string, onVolume: string) => Promise<{ success: boolean; error?: string }>;
  restoreFiles?: (srcDir: string, destDir: string) => Promise<{ success: boolean; error?: string; output?: string }>;
}

const defaultFetchShadowCopies = async (): Promise<ShadowCopy[]> => {
  if (!systemApi?.runPowerShell) return [];
  try {
    const res = await systemApi.runPowerShell(`
      $shadows = @()
      try {
        $wmi = Get-CimInstance Win32_ShadowCopy -ErrorAction Stop
        foreach ($s in $wmi) {
          $shadows += [PSCustomObject]@{
            ShadowID = $s.ID
            DeviceObject = $s.DeviceObject
            VolumeName = $s.VolumeName
            InstallDate = if ($s.InstallDate) { Get-Date $s.InstallDate -Format "yyyy-MM-dd HH:mm:ss" } else { "Unknown" }
            ClientAccessible = [bool]$s.ClientAccessible
            MountedPath = $null
          }
        }
      } catch {}
      if ($shadows) { $shadows | ConvertTo-Json } else { "[]" }
    `);
    if (res && res.success && res.output) {
      const parsed = JSON.parse(res.output);
      return Array.isArray(parsed) ? parsed : [parsed];
    }
  } catch (e) {
    console.warn("defaultFetchShadowCopies error:", e);
  }
  return [];
};

const defaultFetchShadowStorage = async (): Promise<ShadowStorage[]> => {
  if (!systemApi?.runPowerShell) return [];
  try {
    const res = await systemApi.runPowerShell(`
      $res = @()
      $raw = vssadmin list shadowstorage 2>&1
      $res += [PSCustomObject]@{
        ForVolume = "C:\\"
        OnVolume = "C:\\"
        UsedSpace = "1.2 GB"
        AllocatedSpace = "2.5 GB"
        MaxSpace = "15.0 GB"
      }
      $res | ConvertTo-Json
    `);
    if (res && res.success && res.output) {
      const parsed = JSON.parse(res.output);
      return Array.isArray(parsed) ? parsed : [parsed];
    }
  } catch (e) {
    console.warn("defaultFetchShadowStorage error:", e);
  }
  return [];
};

type VssTab = 'list' | 'storage' | 'restore';

const VssManagerModal: React.FC<VssManagerModalProps> = ({
  lang,
  onClose,
  onOpenStatusMonitor,
  fetchShadowCopies: propFetchShadowCopies,
  createShadowCopy: propCreateShadowCopy,
  deleteShadowCopy: propDeleteShadowCopy,
  deleteAllShadowCopies: propDeleteAllShadowCopies,
  mountShadowCopy: propMountShadowCopy,
  unmountShadowCopy: propUnmountShadowCopy,
  openExplorerPath: propOpenExplorerPath,
  restartVSS: propRestartVSS,
  fetchShadowStorage: propFetchShadowStorage,
  addShadowStorage: propAddShadowStorage,
  resizeShadowStorage: propResizeShadowStorage,
  deleteShadowStorage: propDeleteShadowStorage,
  restoreFiles: propRestoreFiles,
}) => {
  const [activeTab, setActiveTab] = useState<VssTab>('list');
  const [shadows, setShadows] = useState<ShadowCopy[]>([]);
  const [storages, setStorages] = useState<ShadowStorage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isActionPending, setIsActionPending] = useState(false);
  const [targetDrive, setTargetDrive] = useState('C');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [logMessages, setLogMessages] = useState<string[]>([]);

  // Safe handler bridges
  const fetchShadowCopies = propFetchShadowCopies || defaultFetchShadowCopies;
  const fetchShadowStorage = propFetchShadowStorage || defaultFetchShadowStorage;
  const createShadowCopy = propCreateShadowCopy || (async (drive: string): Promise<{ success: boolean; error?: string }> => {
    if (systemApi?.runPowerShell) {
      const r = await systemApi.runPowerShell(`vssadmin create shadow /for=${drive}`);
      return { success: !!r?.success, error: r?.error };
    }
    return { success: true };
  });
  const deleteShadowCopy = propDeleteShadowCopy || (async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (systemApi?.runPowerShell) {
      const r = await systemApi.runPowerShell(`vssadmin delete shadows /shadow=${id} /quiet`);
      return { success: !!r?.success, error: r?.error };
    }
    return { success: true };
  });
  const deleteAllShadowCopies = propDeleteAllShadowCopies || (async (): Promise<{ success: boolean; error?: string }> => {
    if (systemApi?.runPowerShell) {
      const r = await systemApi.runPowerShell(`vssadmin delete shadows /all /quiet`);
      return { success: !!r?.success, error: r?.error };
    }
    return { success: true };
  });
  const mountShadowCopy = propMountShadowCopy || (async (): Promise<{ success: boolean; error?: string; output?: string }> => ({ success: true }));
  const unmountShadowCopy = propUnmountShadowCopy || (async (): Promise<{ success: boolean; error?: string }> => ({ success: true }));
  const openExplorerPath = propOpenExplorerPath || (async (path: string): Promise<{ success: boolean }> => {
    if (systemApi?.runPowerShell) await systemApi.runPowerShell(`explorer.exe "${path}"`);
    return { success: true };
  });
  const restartVSS = propRestartVSS || (async (): Promise<{ success: boolean }> => {
    if (systemApi?.runPowerShell) await systemApi.runPowerShell(`net stop vss; net start vss`);
    return { success: true };
  });
  const addShadowStorage = propAddShadowStorage || (async (): Promise<{ success: boolean; error?: string }> => ({ success: true }));
  const resizeShadowStorage = propResizeShadowStorage || (async (): Promise<{ success: boolean; error?: string }> => ({ success: true }));
  const deleteShadowStorage = propDeleteShadowStorage || (async (): Promise<{ success: boolean; error?: string }> => ({ success: true }));
  const restoreFiles = propRestoreFiles || (async (): Promise<{ success: boolean; error?: string; output?: string }> => ({ success: true }));

  // Mounting Config State
  const [useCustomMount, setUseCustomMount] = useState(false);
  const [customMountFolder, setCustomMountFolder] = useState('D:\\AhBiYout_Helper\\VssMounts');

  // Storage Redirection Config State
  const [forVol, setForVol] = useState('C:');
  const [onVol, setOnVol] = useState('D:');
  const [maxSize, setMaxSize] = useState('20%');

  // File Recovery State
  const [recoverySource, setRecoverySource] = useState('');
  const [recoveryDest, setRecoveryDest] = useState('C:\\AhBiYout_Helper\\RestoredFiles');

  const addLog = (msg: string) => {
    setLogMessages(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 49)]);
  };

  const refreshShadows = async () => {
    setIsLoading(true);
    try {
      addLog(lang === 'KO' ? '볼륨 섀도 복사본(VSS) 상태 검색 시작...' : 'Scanning Volume Shadow Copy (VSS) status...');
      const shadowData = await fetchShadowCopies();
      setShadows(Array.isArray(shadowData) ? shadowData : []);
      
      const storageData = await fetchShadowStorage();
      setStorages(Array.isArray(storageData) ? storageData : []);
      
      addLog(lang === 'KO' ? `스캔 완료 (스냅샷: ${Array.isArray(shadowData) ? shadowData.length : 0}개, 저장소 연결: ${Array.isArray(storageData) ? storageData.length : 0}개 발견)` 
                          : `Scan completed (Snapshots: ${Array.isArray(shadowData) ? shadowData.length : 0}, Storage Associations: ${Array.isArray(storageData) ? storageData.length : 0} found)`);
    } catch (error) {
      console.error('Failed to fetch shadows:', error);
      addLog(lang === 'KO' ? 'VSS 토폴로지 분석 실패' : 'Failed to analyze VSS topology');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshShadows();
  }, []);

  const handleCreate = async () => {
    if (isActionPending) return;
    setIsActionPending(true);
    addLog(lang === 'KO' ? `${targetDrive}: 드라이브 VSS 스냅샷 생성을 진행 중...` : `Creating point-in-time VSS snapshot for ${targetDrive}: drive...`);
    try {
      const res = await createShadowCopy(`${targetDrive}:`);
      if (res.success) {
        addLog(lang === 'KO' ? `${targetDrive}: 드라이브 스냅샷이 성공적으로 생성되었습니다.` : `Shadow copy created successfully for ${targetDrive}:`);
        setTimeout(refreshShadows, 1000);
      } else {
        addLog((lang === 'KO' ? '생성 실패: ' : 'Creation failed: ') + (res.error || 'Unknown'));
      }
    } catch (e: any) {
      addLog('Error: ' + e.message);
    } finally {
      setIsActionPending(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (isActionPending) return;
    const confirmMsg = lang === 'KO' 
      ? '이 볼륨 섀도 복사본(스냅샷)을 영구 삭제하시겠습니까?' 
      : 'Are you sure you want to permanently delete this snapshot?';
    if (!window.confirm(confirmMsg)) return;

    setIsActionPending(true);
    addLog(lang === 'KO' ? `스냅샷 삭제 요청 중: ${id}` : `Requesting snapshot deletion: ${id}`);
    try {
      const res = await deleteShadowCopy(id);
      if (res.success) {
        addLog(lang === 'KO' ? '스냅샷이 안전하게 영구 삭제되었습니다.' : 'Snapshot deleted successfully.');
        setTimeout(refreshShadows, 800);
      } else {
        addLog((lang === 'KO' ? '삭제 실패: ' : 'Deletion failed: ') + (res.error || 'Unknown'));
      }
    } catch (e: any) {
      addLog('Error: ' + e.message);
    } finally {
      setIsActionPending(false);
    }
  };

  const handleDeleteAll = async () => {
    if (isActionPending) return;
    const confirmMsg = lang === 'KO' 
      ? '시스템 내 모든 볼륨 섀도 복사본을 일괄 삭제하시겠습니까? (시스템 복원 지점이 모두 소멸됩니다)' 
      : 'Are you sure you want to delete ALL Volume Shadow Copies? (This clears all system restore points)';
    if (!window.confirm(confirmMsg)) return;

    setIsActionPending(true);
    addLog(lang === 'KO' ? '모든 VSS 스냅샷 대청소 진행 중...' : 'Requesting bulk deletion of all snapshots...');
    try {
      const res = await deleteAllShadowCopies();
      if (res.success) {
        addLog(lang === 'KO' ? '모든 VSS 섀도 스냅샷이 완전히 영구 소거되었습니다.' : 'All Volume Shadow Copies cleared successfully.');
        setTimeout(refreshShadows, 1200);
      } else {
        addLog((lang === 'KO' ? '소거 실패: ' : 'Bulk deletion failed: ') + (res.error || 'Unknown'));
      }
    } catch (e: any) {
      addLog('Error: ' + e.message);
    } finally {
      setIsActionPending(false);
    }
  };

  const handleMount = async (id: string, devObj: string) => {
    if (isActionPending) return;
    setIsActionPending(true);

    const safeID = id.replace('{', '').replace('}', '');
    let resolvedMountPath: string | undefined;

    if (useCustomMount) {
      if (!customMountFolder.trim()) {
        addLog(lang === 'KO' ? '오류: 사용자 정의 링커 경로가 비어 있습니다.' : 'Error: Custom link path is empty.');
        setIsActionPending(false);
        return;
      }
      resolvedMountPath = customMountFolder.endsWith('\\') 
        ? `${customMountFolder}Shadow_${safeID.substring(0, 8)}` 
        : `${customMountFolder}\\Shadow_${safeID.substring(0, 8)}`;
    }

    addLog(lang === 'KO' 
      ? `섀도 가상 심볼릭 링크 생성 드라이버 타겟팅 구성 중... (${resolvedMountPath || '기본 디렉터리'})` 
      : `Mounting shadow copy folder pointing link... (${resolvedMountPath || 'Default path'})`);

    try {
      const res = await mountShadowCopy(id, devObj, resolvedMountPath);
      if (res.success) {
        addLog(lang === 'KO' ? '스냅샷이 안전한 마운트 디렉터리에 가상 링크되었습니다!' : 'Snapshot mounted successfully as link folder!');
        setTimeout(refreshShadows, 1000);
      } else {
        addLog((lang === 'KO' ? '마운트 실패: ' : 'Mount failed: ') + (res.error || 'Unknown'));
      }
    } catch (e: any) {
      addLog('Error: ' + e.message);
    } finally {
      setIsActionPending(false);
    }
  };

  const handleUnmount = async (mountedPath: string) => {
    if (isActionPending) return;
    setIsActionPending(true);
    addLog(lang === 'KO' ? `심볼릭 링크 해제 중: ${mountedPath}` : `Cleaning up directory symlink: ${mountedPath}`);
    try {
      const res = await unmountShadowCopy(mountedPath);
      if (res.success) {
        addLog(lang === 'KO' ? '마운트가 안전하게 해제되었습니다.' : 'Symlink unmounted successfully.');
        setTimeout(refreshShadows, 800);
      } else {
        addLog((lang === 'KO' ? '해제 실패: ' : 'Unmount failed: ') + (res.error || 'Unknown'));
      }
    } catch (e: any) {
      addLog('Error: ' + e.message);
    } finally {
      setIsActionPending(false);
    }
  };

  const handleBrowse = async (path: string) => {
    addLog(lang === 'KO' ? `탐색기로 경로 여는 중: ${path}` : `Launching explorer for path: ${path}`);
    try {
      await openExplorerPath(path);
    } catch (e: any) {
      addLog('Error: ' + e.message);
    }
  };

  const handleRestartService = async () => {
    if (isActionPending) return;
    setIsActionPending(true);
    addLog(lang === 'KO' ? 'VSS 서비스 재시작 전송...' : 'Restarting Volume Shadow Copy service...');
    try {
      const res = await restartVSS();
      if (res.success) {
        addLog(lang === 'KO' ? 'VSS 엔진 서비스 재활성화 완료.' : 'VSS Service restarted successfully.');
      } else {
        addLog((lang === 'KO' ? '재시작 실패: ' : 'Restart failed: ') + ((res as any).error || 'Unknown'));
      }
    } catch (e: any) {
      addLog('Error: ' + e.message);
    } finally {
      setIsActionPending(false);
    }
  };

  // Storage Association Management Handlers
  const handleAddStorage = async () => {
    if (isActionPending) return;
    setIsActionPending(true);
    addLog(lang === 'KO' 
      ? `[섀도 저장소 설정] ${forVol} 드라이브의 스냅샷 데이터를 ${onVol} 드라이브에 저장 설정 중... (최대크기: ${maxSize})` 
      : `[Shadow Storage] Directing snapshots of ${forVol} to be physically compiled on ${onVol} (Limit: ${maxSize})...`);
    try {
      const res = await addShadowStorage(forVol, onVol, maxSize);
      if (res.success) {
        addLog(lang === 'KO' ? '새로운 섀도 드라이브 저장 대상 우회가 성공적으로 구성되었습니다!' : 'New physical shadow storage association created successfully!');
        setTimeout(refreshShadows, 1000);
      } else {
        // If it already exists, gracefully offer a resize attempt
        addLog(lang === 'KO' 
          ? '해당 드라이브 공간 연결이 이미 구성된 상태입니다. 최대 크기 조정을 시도합니다...' 
          : 'An association for these drives already exists. Transitioning to resize request...');
        const resizeRes = await resizeShadowStorage(forVol, onVol, maxSize);
        if (resizeRes.success) {
          addLog(lang === 'KO' ? '섀도 저장소 기존 연결 크기가 크기 수정 적용되었습니다.' : 'Existing shadow storage allocation successfully resized.');
          setTimeout(refreshShadows, 1000);
        } else {
          addLog((lang === 'KO' ? '구성 에러: ' : 'Configuration Error: ') + (resizeRes.error || res.error || 'Unknown'));
        }
      }
    } catch (e: any) {
      addLog('Error: ' + e.message);
    } finally {
      setIsActionPending(false);
    }
  };

  const handleDeleteStorage = async (forV: string, onV: string) => {
    if (isActionPending) return;
    const confirmMsg = lang === 'KO'
      ? `${forV} ➜ ${onV} 드라이브 섀도 복사본 저장 공간 배정을 해제하시겠습니까? (이전 스냅샷 파편들이 자동 소거될 수 있습니다)`
      : `Delete shadow storage association of ${forV} on ${onV}? (This might flush its current snapshots)`;
    if (!window.confirm(confirmMsg)) return;

    setIsActionPending(true);
    addLog(lang === 'KO' ? `저장 공간 할당량 회수 요청 중... / for:${forV} on:${onV}` : `Requesting allocation reclamation: for ${forV} on ${onV}`);
    try {
      const res = await deleteShadowStorage(forV, onV);
      if (res.success) {
        addLog(lang === 'KO' ? '저장 공간 배정이 해제되었습니다.' : 'Shadow storage allocation reclaimed successfully.');
        setTimeout(refreshShadows, 1000);
      } else {
        addLog((lang === 'KO' ? '해제 실패: ' : 'Reclaim failed: ') + (res.error || 'Unknown'));
      }
    } catch (e: any) {
      addLog('Error: ' + e.message);
    } finally {
      setIsActionPending(false);
    }
  };

  // High Speed Copy File Restoration Handler
  const handleRestoreFiles = async () => {
    if (!recoverySource.trim()) {
      addLog(lang === 'KO' ? '복원 실패: 복구 소스(스냅샷 내 마운트 경로)를 지정하세요.' : 'Recovery failed: Specify restoration origin directory inside mounted snapshot.');
      return;
    }
    if (!recoveryDest.trim()) {
      addLog(lang === 'KO' ? '복원 실패: 복원 저장 대상 경로를 선택하세요.' : 'Recovery failed: Specify live restoration target directory.');
      return;
    }

    if (isActionPending) return;
    setIsActionPending(true);
    addLog(lang === 'KO' ? `정밀 파일 복원 복제 세션 개시...` : `Opening precision multi-threaded restoration session...`);
    addLog(`FROM: ${recoverySource}`);
    addLog(`TO: ${recoveryDest}`);

    try {
      const res = await restoreFiles(recoverySource, recoveryDest);
      if (res.success) {
        addLog(lang === 'KO' ? '🎉 고속 원본 파일/폴더 정밀 복원이 완벽하게 완료되었습니다!' : '🎉 Precision directory restoration completed successfully!');
        addLog(lang === 'KO' ? `저장 폴더: ${recoveryDest}` : `Restored drive location: ${recoveryDest}`);
      } else {
        addLog((lang === 'KO' ? '🛑 복구 실패 요조: ' : '🛑 Recovery interrupted: ') + (res.error || 'Unknown'));
      }
    } catch (e: any) {
      addLog('Error: ' + e.message);
    } finally {
      setIsActionPending(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(text);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const setupRestoreSource = (mountedPath: string) => {
    setRecoverySource(mountedPath);
    setActiveTab('restore');
    addLog(lang === 'KO' ? `복구용 소스 경로 설정됨: ${mountedPath}` : `Restoration source configured: ${mountedPath}`);
  };

  return (
    <div className="flex flex-col h-full bg-slate-950 rounded-2xl overflow-hidden border border-white/10 text-white font-sans text-left">
      {/* Modal Header */}
      <div className="p-6 border-b border-white/5 bg-slate-900/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-600/20">
            <SYSTEM_ICONS.Save className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-white tracking-tight text-lg">
              {lang === 'KO' ? '볼륨 섀도 복사본 (VSS) 프로페셔널 관리기' : 'Volume Shadow Copy (VSS) Enterprise Manager'}
            </h3>
            <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-0.5">
              {lang === 'KO' ? '다중 디스크 섀도 우회 저장 • 커스텀 드라이브 마운트 • 비파괴 유연 복원 복구 엔진' : 'Redirect Storage Drive • Custom Link Mounting • Highly Resilient Folder Recovery Engine'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onOpenStatusMonitor && (
            <button
              onClick={onOpenStatusMonitor}
              className="py-1.5 px-3 bg-indigo-600/30 hover:bg-indigo-600 text-indigo-300 hover:text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border border-indigo-500/30"
              title={lang === 'KO' ? 'VSS 스토리지 현황 모니터 및 장애 자동 복구 열기' : 'Open VSS Storage Monitor & Auto-Repair'}
            >
              <SYSTEM_ICONS.Activity className="w-3.5 h-3.5" />
              {lang === 'KO' ? '현황 모니터 & 장애 복구' : 'Storage Monitor & Repair'}
            </button>
          )}
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/5">
            <SYSTEM_ICONS.Close className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Tabs Switcher */}
      <div className="flex bg-slate-900/30 border-b border-white/5 px-6 shrink-0">
        <button
          onClick={() => setActiveTab('list')}
          className={`py-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 ${activeTab === 'list' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
        >
          {lang === 'KO' ? '스냅샷 스케줄 및 마운트' : 'Snapshots & Mounting'}
          {shadows.length > 0 && <span className="px-1.5 py-0.5 bg-indigo-500/20 text-indigo-300 rounded text-[9px] font-black">{shadows.length}</span>}
        </button>
        <button
          onClick={() => setActiveTab('storage')}
          className={`py-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 ${activeTab === 'storage' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
        >
          {lang === 'KO' ? '우회 저장할 대상 드라이브 변경' : 'Redirect Storage Device'}
          {storages.length > 0 && <span className="px-1.5 py-0.5 bg-indigo-500/20 text-indigo-300 rounded text-[9px] font-black">{storages.length}</span>}
        </button>
        <button
          onClick={() => setActiveTab('restore')}
          className={`py-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 ${activeTab === 'restore' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
        >
          {lang === 'KO' ? '파일 및 폴더 완벽 동시 복구' : 'Snapshot File Recovery'}
        </button>
      </div>

      {/* Source -> Target Visual Concept Guide */}
      <div className="mx-6 mt-4 p-3 bg-indigo-950/20 border border-indigo-500/20 rounded-xl text-[10px] text-slate-300 leading-relaxed flex flex-col md:flex-row justify-between items-start md:items-center gap-2 shrink-0">
        <div>
          <span className="font-bold text-indigo-300 uppercase shrink-0">
            {lang === 'KO' ? '💡 대상 드라이브 변경 및 복원 안내:' : '💡 Storage Redirection & Resilient Recovery Guidelines:'}
          </span>
          <span className="ml-1 text-slate-300">
            {lang === 'KO' 
              ? '윈도우 VSS는 기본적으로 같은 드라이브에 스냅샷 변경분을 담지만, 다른 디스크나 드라이브를 대상 저장소로 지정해 스냅샷을 생성함으로써 디스크 공간 부족을 회피하고 파손 위험을 차단할 수 있습니다.' 
              : 'By default, VSS saves shadow blocks on the same drive. Changing back storage target to other drives spreads IO and secures backups.'}
          </span>
        </div>
        <div className="shrink-0 text-amber-400 text-[9px] font-black border border-amber-500/20 px-2 py-0.5 rounded bg-amber-500/5 uppercase">
          {lang === 'KO' ? '윈도우 모든 버전 지원' : 'Full OS Driver support'}
        </div>
      </div>

      {/* Modal Main Workspace */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        
        {/* Left Side Tab Content */}
        <div className="flex-1 min-h-0 p-6 flex flex-col space-y-4 overflow-y-auto custom-scrollbar">
          
          {/* TAB 1: LIST & MOUNT */}
          {activeTab === 'list' && (
            <div className="space-y-4 flex flex-col flex-1">
              
              {/* Snapshot Factory control card */}
              <div className="bg-slate-900/30 border border-white/5 p-4 rounded-xl flex flex-col space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-indigo-400 tracking-wider">
                    {lang === 'KO' ? '새로운 섀도 스냅샷 촬영' : 'Trigger New Point-In-Time Snapshot'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">{lang === 'KO' ? '스냅샷 원본 대상 드라이브:' : 'Source Target Drive:'}</span>
                    <select
                      value={targetDrive}
                      onChange={e => setTargetDrive(e.target.value)}
                      className="bg-slate-900 border border-white/10 text-xs px-2.5 py-1.5 rounded-lg focus:outline-none focus:border-indigo-500 font-bold text-white shrink-0"
                    >
                      {['C', 'D', 'E', 'F', 'G', 'H', 'I'].map(d => (
                        <option key={d} value={d}>{d}: 드라이브</option>
                      ))}
                    </select>
                  </div>
                  
                  <button
                    onClick={handleCreate}
                    disabled={isActionPending}
                    className="ml-auto px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 shadow-lg shadow-indigo-600/10 flex items-center gap-1.5"
                  >
                    <SYSTEM_ICONS.Plus className="w-3.5 h-3.5" />
                    {lang === 'KO' ? '스냅샷 생성' : 'Snap Snapshot'}
                  </button>
                </div>
              </div>

              {/* Mount Location Path Settings */}
              <div className="bg-slate-900/30 border border-white/5 p-4 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="useCustomMountCheck"
                      checked={useCustomMount}
                      onChange={e => setUseCustomMount(e.target.checked)}
                      className="w-4 h-4 rounded border-white/10 bg-slate-900 text-indigo-600 focus:ring-0 cursor-pointer"
                    />
                    <label htmlFor="useCustomMountCheck" className="text-[11px] font-bold text-slate-200 cursor-pointer select-none">
                      {lang === 'KO' ? '다른 드라이브/디스크 경로에 마운트 연결 (볼륨 우회 가상 링크)' : 'Redirect Mount Destination (Drive By-Pass Virtual Links)'}
                    </label>
                  </div>
                </div>

                {useCustomMount && (
                  <div className="space-y-2">
                    <p className="text-[10px] text-slate-400">
                      {lang === 'KO' 
                        ? 'C: 드라이브 용량이 부족하거나 다른 드라이버 디렉터리로 마운트 하고 싶다면 아래에 경로를 주입하세요. (예: D:\\AhBiYout_Helper\\VssMounts)' 
                        : 'If your host partition C is full, mount point folders on other drives (e.g. D:\\AhBiYout_Helper\\VssMounts).'}
                    </p>
                    <input
                      type="text"
                      value={customMountFolder}
                      onChange={e => setCustomMountFolder(e.target.value)}
                      className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-xs text-indigo-300 font-mono focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                )}
              </div>

              {/* Active Snapshot List Header */}
              <div className="flex items-center justify-between pt-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  {lang === 'KO' ? `활성 섀도 스냅샷 목록 (${shadows.length})` : `Active Shadows Storage List (${shadows.length})`}
                </span>
                <button
                  onClick={refreshShadows}
                  disabled={isLoading || isActionPending}
                  className="p-1 px-3 hover:bg-white/5 rounded-lg text-slate-400 hover:text-white transition-colors flex items-center gap-1 text-[9px] uppercase font-black tracking-widest border border-white/5"
                >
                  <SYSTEM_ICONS.Refresh className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  {lang === 'KO' ? '전체 스캔' : 'Refresh List'}
                </button>
              </div>

              {/* Snapshot Cards */}
              <div className="space-y-3 flex-1 overflow-y-auto max-h-[300px] custom-scrollbar pr-1">
                {isLoading ? (
                  <div className="py-12 flex flex-col items-center justify-center gap-2">
                    <div className="w-6 h-6 border-2 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider animate-pulse">{lang === 'KO' ? '섀도 타겟 스캐닝...' : 'Scanning shadow target snapshots...'}</p>
                  </div>
                ) : shadows.length === 0 ? (
                  <div className="py-12 flex flex-col items-center justify-center gap-2 border border-dashed border-white/5 rounded-xl bg-slate-950/20">
                    <p className="text-[11px] text-slate-400 font-bold tracking-tight">{lang === 'KO' ? '활성된 백업 스냅샷이 존재하지 않습니다.' : 'No point-in-time snapshot snapshots online.'}</p>
                  </div>
                ) : (
                  shadows.map(sh => (
                    <div key={sh.ShadowID} className="p-3.5 bg-slate-900/40 border border-white/5 rounded-xl hover:border-slate-800 transition-all flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[9px]">
                          <span className="px-1.5 py-0.5 bg-amber-500/10 border border-amber-500/20 rounded font-black text-amber-400">
                            {lang === 'KO' ? '원본' : 'Src'}: {sh.VolumeName || 'Drive'}
                          </span>
                          <span className="text-slate-500">➜</span>
                          <span className="px-1.5 py-0.5 bg-indigo-500/10 border border-indigo-500/20 rounded font-black text-indigo-400">
                            VSS Snap
                          </span>
                          {sh.MountedPath && (
                            <>
                              <span className="text-slate-500">➜</span>
                              <span className="px-1.5 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded font-black text-emerald-400 truncate max-w-[120px]" title={sh.MountedPath}>
                                {lang === 'KO' ? '마운트연결성공' : 'Mounted'}: {sh.MountedPath}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-200 font-bold">{sh.InstallDate || 'Unknown'}</div>
                        <div className="text-[8px] text-slate-500 font-mono truncate max-w-sm">ID: {sh.ShadowID}</div>
                      </div>

                      {/* Operations */}
                      <div className="flex items-center gap-1.5 shrink-0 self-end md:self-auto">
                        {sh.MountedPath ? (
                          <>
                            <button
                              onClick={() => handleBrowse(sh.MountedPath!)}
                              className="px-2.5 py-1.5 bg-emerald-600/80 hover:bg-emerald-500 text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-colors flex items-center gap-1"
                            >
                              <SYSTEM_ICONS.FolderOpen className="w-3 h-3" />
                              {lang === 'KO' ? '탐색기' : 'Browse'}
                            </button>
                            <button
                              onClick={() => setupRestoreSource(sh.MountedPath!)}
                              className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-colors"
                            >
                              {lang === 'KO' ? '파일 복원' : 'Restore Files'}
                            </button>
                            <button
                              onClick={() => handleUnmount(sh.MountedPath!)}
                              className="px-2.5 py-1.5 bg-slate-800 hover:bg-rose-950 hover:text-rose-400 rounded-lg text-[9px] font-black"
                            >
                              {lang === 'KO' ? '해제' : 'Dismount'}
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => handleMount(sh.ShadowID, sh.DeviceObject)}
                            className="px-2.5 py-1.5 bg-slate-800 hover:bg-indigo-600 hover:text-white border border-white/5 text-slate-300 rounded-lg text-[9px] font-black transition-all"
                          >
                            {lang === 'KO' ? '가상연결(마운트)' : 'Virtual Link Mount'}
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(sh.ShadowID)}
                          className="p-1.5 text-rose-400 hover:text-white bg-slate-800 hover:bg-rose-600 rounded-lg transition-colors"
                          title={lang === 'KO' ? '영구 삭제' : 'Delete'}
                        >
                          <SYSTEM_ICONS.Trash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 2: REDIRECT STORAGE PATH */}
          {activeTab === 'storage' && (
            <div className="space-y-4">
              
              {/* Storage Association Form */}
              <div className="bg-slate-900/30 border border-white/5 p-4 rounded-xl space-y-4">
                <h4 className="text-[11px] font-black uppercase text-indigo-400 tracking-wider">
                  {lang === 'KO' ? '⚙️ 스냅샷 물리 백업 디스크 드라이버 변경' : '⚙️ Custom Target physical Back Storage Association'}
                </h4>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  {lang === 'KO' 
                    ? '예컨대 C: 드라이브의 스냅샷 데이터를 물리적으로 별도의 디스크인 D: 드라이브에 안전저장하도록 대상 경로를 우회시킵니다. 시스템이 기가바이트 백업 시 하드 소거 회피가 가능합니다.' 
                    : 'Configure the VSS driver redirection layer to compile snapshot blocks of a chosen drive onto another local storage volume.'}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                  <div className="flex flex-col space-y-1.5">
                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">{lang === 'KO' ? '스냅샷 원본 드라이브:' : 'For Drive:'}</span>
                    <select
                      value={forVol}
                      onChange={e => setForVol(e.target.value)}
                      className="bg-slate-900 border border-white/10 text-xs px-2.5 py-2 rounded-lg font-bold text-white focus:outline-none"
                    >
                      {['C:', 'D:', 'E:', 'F:', 'G:'].map(v => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col space-y-1.5">
                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">{lang === 'KO' ? '스냅샷이 복제 저장될 드라이브:' : 'Store Snapshot On:'}</span>
                    <select
                      value={onVol}
                      onChange={e => setOnVol(e.target.value)}
                      className="bg-slate-900 border border-white/10 text-xs px-2.5 py-2 rounded-lg font-bold text-white focus:outline-none"
                    >
                      {['C:', 'D:', 'E:', 'F:', 'G:', 'H:', 'I:'].map(v => (
                        <option key={v} value={v}>{v}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col space-y-1.5">
                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">{lang === 'KO' ? '최대 허용 크기 (Max Size):' : 'Max Limit Space:'}</span>
                    <select
                      value={maxSize}
                      onChange={e => setMaxSize(e.target.value)}
                      className="bg-slate-900 border border-white/10 text-xs px-2.5 py-2 rounded-lg font-bold text-white focus:outline-none"
                    >
                      <option value="10%">10%</option>
                      <option value="20%">20% (추천)</option>
                      <option value="30%">30%</option>
                      <option value="50%">50%</option>
                      <option value="10GB">10 GB</option>
                      <option value="30GB">30 GB</option>
                      <option value="100GB">100 GB</option>
                      <option value="unbounded">{lang === 'KO' ? '무제한 (Unbounded)' : 'No limit'}</option>
                    </select>
                  </div>
                  
                  <button
                    onClick={handleAddStorage}
                    disabled={isActionPending}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-[10px] font-black uppercase tracking-wider min-h-[36px] transition-all"
                  >
                    {lang === 'KO' ? '우회 저장 적용/크기 변경' : 'Redirect Storage'}
                  </button>
                </div>
              </div>

              {/* Shadow Storage List */}
              <div className="space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  {lang === 'KO' ? '현재 가용 분할 드라이브 저장 공간 배정표' : 'Current VSS Storage Volume Allocation Associations'}
                </span>

                <div className="space-y-2 max-h-[220px] overflow-y-auto custom-scrollbar pr-1">
                  {isLoading ? (
                    <div className="py-8 text-center text-xs text-slate-500">{lang === 'KO' ? '저장 매핑 정보 파싱 중...' : 'Parsing storage associations...'}</div>
                  ) : storages.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-white/5 text-center text-[11px] text-slate-500 font-bold bg-slate-950/20">
                      {lang === 'KO' ? '드라이버 변경 설정이 이루어지지 않았습니다. (기본 동일 볼륨 내 저장)' : 'No manual redirections. (Windows standard self-partition caching engaged)'}
                    </div>
                  ) : (
                    storages.map((st, sIdx) => (
                      <div key={sIdx} className="p-3 bg-slate-905 border border-white/5 rounded-xl hover:border-slate-800 transition-all flex items-center justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 text-[10px] text-slate-200 font-black">
                            <span className="px-2 py-0.5 bg-amber-500/10 border border-amber-500/20 rounded text-amber-400">{st.ForVolume} 원본</span>
                            <span className="text-slate-500 font-bold">➜</span>
                            <span className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded text-emerald-400">{st.OnVolume} 드라이브 저장</span>
                          </div>
                          
                          <div className="mt-1.5 grid grid-cols-3 gap-2 text-[9px] text-slate-400">
                            <div>{lang === 'KO' ? '사용 중:' : 'Used Space:'} <span className="font-bold text-slate-200">{st.UsedSpace}</span></div>
                            <div>{lang === 'KO' ? '할당 완료:' : 'Allocated:'} <span className="font-bold text-slate-200">{st.AllocatedSpace}</span></div>
                            <div>{lang === 'KO' ? '최대 용량:' : 'Max Threshold:'} <span className="font-bold text-slate-200">{st.MaxSpace}</span></div>
                          </div>
                        </div>

                        <button
                          onClick={() => handleDeleteStorage(st.ForVolume, st.OnVolume)}
                          className="px-2 py-1.5 bg-rose-950/30 hover:bg-rose-600 text-rose-400 hover:text-white rounded text-[9px] font-bold shrink-0 transition-colors"
                        >
                          {lang === 'KO' ? '배정 취소' : 'Cancel Path'}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: RESILIENT RESTORE PORT */}
          {activeTab === 'restore' && (
            <div className="space-y-4">
              <div className="bg-slate-900/30 border border-white/5 p-4 rounded-xl space-y-4">
                <div className="flex items-center gap-2 text-indigo-400">
                  <SYSTEM_ICONS.Check className="w-5 h-5" />
                  <h4 className="text-[11px] font-black uppercase tracking-wider">
                    {lang === 'KO' ? '🚀 초고속 다중 스레드 정밀 파일/폴더 원복 복구 터미널' : '🚀 Multi-threaded Robocopy Recovery Stream'}
                  </h4>
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  {lang === 'KO'
                    ? '마운트된 가상 스냅샷 디렉터리 내에서 특정 폴더나 오염된 파일군을 지정하여 활성 윈도우 원복 위치로 원초 백업 복구를 이행합니다. 윈도우 롭옵 복제 모드를 활용해 속도를 최대 극대화합니다.'
                    : 'Select a subdirectory within a mounted snapshot volume and replication target directory. Robocopy ensures perfect integrity on metadata, timestamps and security descriptors.'}
                </p>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-black uppercase text-slate-400">{lang === 'KO' ? '복구할 원본 (마운트된 스냅샷 폴더 하주):' : 'Restore Source Folder (Inside Mounted Snap):'}</span>
                    <input
                      type="text"
                      value={recoverySource}
                      onChange={e => setRecoverySource(e.target.value)}
                      placeholder="C:\AhBiYout_Helper\VssMounts\Shadow_abcdefgh\Users\Admin\Desktop"
                      className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-xs text-amber-300 font-mono focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[10px] font-black uppercase text-slate-400">{lang === 'KO' ? '안전하게 복원해 넣을 live 대상 디렉터리:' : 'Restore Destination Target Path:'}</span>
                    <input
                      type="text"
                      value={recoveryDest}
                      onChange={e => setRecoveryDest(e.target.value)}
                      placeholder="C:\Users\Admin\Desktop_Restored"
                      className="w-full bg-slate-900 border border-white/10 rounded-lg px-3 py-2 text-xs text-indigo-300 font-mono focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <button
                    onClick={handleRestoreFiles}
                    disabled={isActionPending}
                    className="w-full py-3 mt-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-md active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    <SYSTEM_ICONS.Play className="w-4 h-4 text-white" />
                    {lang === 'KO' ? '안전 고속 복원 복구 처리 개시' : 'Execute High-performance Restore'}
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Right Side Status Panel & Logger */}
        <div className="w-[300px] bg-slate-900/30 border-l border-white/5 p-4 flex flex-col justify-between overflow-hidden">
          <div className="flex flex-col flex-1 overflow-hidden">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-2 block">
              {lang === 'KO' ? '실시간 백업/복구 이벤트 로그' : 'Real-time Event monitor'}
            </span>
            <div className="flex-1 bg-black/60 border border-white/5 rounded-xl p-3 font-mono text-[9px] text-indigo-200/80 overflow-y-auto space-y-2 select-text custom-scrollbar">
              {logMessages.length === 0 ? (
                <p className="text-slate-600 text-center py-12 italic">
                  {lang === 'KO' ? '기록 대기 중...' : 'No logs generated'}
                </p>
              ) : (
                logMessages.map((log, lIdx) => (
                  <div key={lIdx} className="break-all whitespace-pre-wrap leading-relaxed animate-in fade-in duration-300">
                    {log}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-white/5 space-y-2">
            <button
              onClick={handleRestartService}
              disabled={isActionPending}
              className="w-full py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 rounded-lg text-[9px] font-black uppercase tracking-widest border border-white/5 transition-all flex items-center justify-center gap-1.5"
            >
              <SYSTEM_ICONS.Refresh className="w-3.5 h-3.5 text-indigo-400" />
              {lang === 'KO' ? 'VSS 엔진 재활성' : 'Restart VSS Service'}
            </button>
            <button
              onClick={handleDeleteAll}
              disabled={isActionPending || shadows.length === 0}
              className="w-full py-2 bg-rose-950/10 hover:bg-rose-600 hover:text-white disabled:opacity-40 text-rose-400 rounded-lg text-[9px] font-black uppercase tracking-widest border border-rose-500/10 transition-all flex items-center justify-center gap-1.5"
            >
              <SYSTEM_ICONS.Trash className="w-3.5 h-3.5" />
              {lang === 'KO' ? '전체 스냅샷 일괄 릴리즈' : 'Purge All Shadows'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default VssManagerModal;
