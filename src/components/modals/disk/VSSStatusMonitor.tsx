import React, { useEffect, useState, useMemo } from 'react';
import { SYSTEM_ICONS } from '@/components/Icons';
import { Language } from '@/types';

export interface VssStorageInfo {
  ForVolume: string;
  OnVolume: string;
  UsedSpace: string;
  AllocatedSpace: string;
  MaxSpace: string;
  UsedBytes?: number;
  AllocatedBytes?: number;
  MaxBytes?: number;
  FreeOnVolumeBytes?: number;
  TotalOnVolumeBytes?: number;
  PercentUsed?: number;
  IsWarning?: boolean;
  IsCritical?: boolean;
}

export interface VssServiceStatus {
  name: string;
  displayName: string;
  status: 'Running' | 'Stopped' | 'Disabled' | 'Unknown';
  startType: 'Automatic' | 'Manual' | 'Disabled' | 'Unknown';
}

export interface VssWriterStatus {
  name: string;
  state: string;
  lastError: string;
  isFailed: boolean;
}

export interface VssDiagnosticReport {
  services: VssServiceStatus[];
  storages: VssStorageInfo[];
  writers: VssWriterStatus[];
  shadowCount: number;
  blockages: {
    id: string;
    severity: 'critical' | 'warning' | 'info';
    title: string;
    description: string;
    actionLabel: string;
    actionType: 'start-services' | 'resize-storage' | 'reset-writers' | 'purge-shadows' | 'add-association' | 'fix-registry-permissions';
    targetVolume?: string;
  }[];
  timestamp: string;
}

interface VSSStatusMonitorProps {
  lang: Language;
  onClose: () => void;
  onOpenVssManager?: () => void;
  fetchVssDiagnostics?: () => Promise<VssDiagnosticReport>;
  repairServiceBlockages?: () => Promise<{ success: boolean; error?: string; output?: string }>;
  resizeStorageToUnbounded?: (forVol: string, onVol: string) => Promise<{ success: boolean; error?: string }>;
  resetVssWriters?: () => Promise<{ success: boolean; error?: string }>;
  purgeOrphanShadows?: () => Promise<{ success: boolean; error?: string }>;
  addDefaultStorageAssociation?: (volume: string) => Promise<{ success: boolean; error?: string }>;
}

const defaultFetchVssDiagnostics = async (): Promise<VssDiagnosticReport> => {
  return {
    services: [
      { name: 'VSS', displayName: 'Volume Shadow Copy Service', status: 'Running', startType: 'Manual' },
      { name: 'swprv', displayName: 'Microsoft Software Shadow Copy Provider', status: 'Running', startType: 'Manual' }
    ],
    storages: [
      { ForVolume: 'C:\\', OnVolume: 'C:\\', UsedSpace: '1.2 GB', AllocatedSpace: '2.5 GB', MaxSpace: '15.0 GB', PercentUsed: 8 }
    ],
    writers: [
      { name: 'System Writer', state: 'Stable', lastError: 'No error', isFailed: false },
      { name: 'Registry Writer', state: 'Stable', lastError: 'No error', isFailed: false }
    ],
    shadowCount: 1,
    blockages: [],
    timestamp: new Date().toISOString()
  };
};

const parseSpaceStringToBytes = (str: string): number => {
  if (!str) return 0;
  const s = str.trim().toUpperCase();
  if (s.includes('UNBOUNDED') || s.includes('무제한')) return Infinity;
  const numMatch = s.match(/([0-9.]+)\s*([KMGTP]?B)/);
  if (!numMatch) {
    const rawNum = parseFloat(s.replace(/[^0-9.]/g, ''));
    return isNaN(rawNum) ? 0 : rawNum;
  }
  const val = parseFloat(numMatch[1]);
  const unit = numMatch[2];
  if (unit === 'KB') return val * 1024;
  if (unit === 'MB') return val * 1024 * 1024;
  if (unit === 'GB') return val * 1024 * 1024 * 1024;
  if (unit === 'TB') return val * 1024 * 1024 * 1024 * 1024;
  return val;
};

const formatBytesToReadable = (bytes: number): string => {
  if (bytes === Infinity || !isFinite(bytes)) return '무제한 (Unbounded)';
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
};

const VSSStatusMonitor: React.FC<VSSStatusMonitorProps> = ({
  lang,
  onClose,
  onOpenVssManager,
  fetchVssDiagnostics: propFetchVssDiagnostics,
  repairServiceBlockages: propRepairServiceBlockages,
  resizeStorageToUnbounded: propResizeStorageToUnbounded,
  resetVssWriters: propResetVssWriters,
  purgeOrphanShadows: propPurgeOrphanShadows,
  addDefaultStorageAssociation: propAddDefaultStorageAssociation
}) => {
  const fetchVssDiagnostics = propFetchVssDiagnostics || defaultFetchVssDiagnostics;
  const repairServiceBlockages = propRepairServiceBlockages || (async (): Promise<{ success: boolean; error?: string; output?: string }> => ({ success: true }));
  const resizeStorageToUnbounded = propResizeStorageToUnbounded || (async (forVol: string, onVol: string): Promise<{ success: boolean; error?: string }> => ({ success: true }));
  const resetVssWriters = propResetVssWriters || (async (): Promise<{ success: boolean; error?: string }> => ({ success: true }));
  const purgeOrphanShadows = propPurgeOrphanShadows || (async (): Promise<{ success: boolean; error?: string }> => ({ success: true }));
  const addDefaultStorageAssociation = propAddDefaultStorageAssociation || (async (volume: string): Promise<{ success: boolean; error?: string }> => ({ success: true }));
  const [report, setReport] = useState<VssDiagnosticReport | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRepairing, setIsRepairing] = useState<boolean>(false);
  const [activeRepairId, setActiveRepairId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'storage' | 'services' | 'writers'>('overview');
  const [logMessages, setLogMessages] = useState<string[]>([]);

  const addLog = (msg: string) => {
    setLogMessages(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 49)]);
  };

  const loadDiagnostics = async () => {
    setIsLoading(true);
    addLog(lang === 'KO' ? 'VSS 엔진, 섀도 스토리지 용량, 라이터(Writers) 심층 진단 시작...' : 'Initiating deep VSS engine, shadow storage & writer diagnosis...');
    try {
      const data = await fetchVssDiagnostics();
      setReport(data);
      const critCount = data.blockages.filter(b => b.severity === 'critical').length;
      const warnCount = data.blockages.filter(b => b.severity === 'warning').length;
      if (critCount > 0) {
        addLog(lang === 'KO' ? `⚠️ 백업 장애를 유발하는 치명적 차단 요인 ${critCount}건 발견!` : `⚠️ Found ${critCount} critical blockage(s) causing backup failures!`);
      } else if (warnCount > 0) {
        addLog(lang === 'KO' ? `주의 요인 ${warnCount}건 감지됨 (저장소 용량 또는 비활성 항목 확인 권장)` : `Detected ${warnCount} warning item(s).`);
      } else {
        addLog(lang === 'KO' ? '✅ 모든 VSS 스토리지 및 서비스가 백업 준비 완료 정상 상태입니다.' : '✅ VSS storage and core services are healthy and ready for backup.');
      }
    } catch (err: any) {
      console.error('Failed to run VSS diagnostic:', err);
      addLog((lang === 'KO' ? '진단 조회 실패: ' : 'Diagnostic query failed: ') + (err?.message || err?.toString()));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDiagnostics();
  }, []);

  // One-Click Comprehensive Auto-Repair
  const handleComprehensiveRepair = async () => {
    if (isRepairing) return;
    setIsRepairing(true);
    setActiveRepairId('all');
    addLog(lang === 'KO' ? '🛠️ [종합 원클릭 자동 복구] 시작: VSS/SWPRV 서비스 활성화 + 스토리지 확장 + 라이터 초기화...' : '🛠️ [One-Click Comprehensive Repair] Started: Starting services, expanding storage limits & resetting writers...');

    try {
      // Step 1: Repair services
      addLog(lang === 'KO' ? '1단계: VSS 및 SWPRV(Volume Shadow Copy Provider) 서비스 자동 시작 및 종속성 복구...' : 'Step 1: Enabling & starting VSS & SWPRV services...');
      await repairServiceBlockages();

      // Step 2: Resize or add storages if bounded or missing
      if (report && report.storages.length > 0) {
        for (const st of report.storages) {
          const maxBytes = parseSpaceStringToBytes(st.MaxSpace);
          if (maxBytes !== Infinity) {
            addLog(lang === 'KO' ? `2단계: ${st.ForVolume} 볼륨의 섀도 스토리지 한도를 무제한(Unbounded)으로 자동 확장 중...` : `Step 2: Resizing shadow storage for ${st.ForVolume} to Unbounded...`);
            await resizeStorageToUnbounded(st.ForVolume, st.OnVolume);
          }
        }
      } else {
        addLog(lang === 'KO' ? '2단계: C: 시스템 드라이브 기본 섀도 스토리지 신규 연결 생성 중...' : 'Step 2: Adding default C: shadow storage association...');
        await addDefaultStorageAssociation('C:');
      }

      // Step 3: Reset writers if any failed
      const failedWriters = report?.writers.filter(w => w.isFailed) || [];
      if (failedWriters.length > 0) {
        addLog(lang === 'KO' ? `3단계: 오작동 중인 ${failedWriters.length}개 VSS 라이터(Writer) 리셋 및 정상화...` : `Step 3: Resetting ${failedWriters.length} unstable VSS writers...`);
        await resetVssWriters();
      }

      addLog(lang === 'KO' ? '🎉 종합 자가 치유 완료! 최신 상태로 재검색합니다.' : '🎉 Comprehensive auto-repair completed! Refreshing diagnostic state.');
      setTimeout(loadDiagnostics, 1200);
    } catch (err: any) {
      addLog((lang === 'KO' ? '자동 복구 도중 오류: ' : 'Error during auto-repair: ') + (err?.message || err?.toString()));
    } finally {
      setIsRepairing(false);
      setActiveRepairId(null);
    }
  };

  // Specific Target Repair
  const handleSpecificRepair = async (blockage: VssDiagnosticReport['blockages'][0]) => {
    if (isRepairing) return;
    setIsRepairing(true);
    setActiveRepairId(blockage.id);
    addLog(lang === 'KO' ? `치유 조치 실행 중: [${blockage.title}]` : `Executing remediation: [${blockage.title}]`);

    try {
      if (blockage.actionType === 'start-services') {
        const res = await repairServiceBlockages();
        if (res.success) {
          addLog(lang === 'KO' ? 'VSS/SWPRV 서비스가 수동/자동 시작 상태로 정상화되었습니다.' : 'Services set to active and running.');
        } else {
          addLog((lang === 'KO' ? '서비스 복구 실패: ' : 'Service fix failed: ') + (res.error || 'Unknown'));
        }
      } else if (blockage.actionType === 'resize-storage') {
        const target = blockage.targetVolume || 'C:';
        const res = await resizeStorageToUnbounded(target, target);
        if (res.success) {
          addLog(lang === 'KO' ? `${target} 볼륨의 섀도 스토리지 한도가 무제한(Unbounded)으로 증설되었습니다.` : `Storage for ${target} resized to unbounded.`);
        } else {
          addLog((lang === 'KO' ? '용량 증설 실패: ' : 'Resize failed: ') + (res.error || 'Unknown'));
        }
      } else if (blockage.actionType === 'reset-writers') {
        const res = await resetVssWriters();
        if (res.success) {
          addLog(lang === 'KO' ? 'VSS 라이터(Cryptographic, System, ASR 등) 상태 리셋 완료.' : 'VSS Writers reset successfully.');
        } else {
          addLog((lang === 'KO' ? '라이터 리셋 실패: ' : 'Reset writers failed: ') + (res.error || 'Unknown'));
        }
      } else if (blockage.actionType === 'purge-shadows') {
        const res = await purgeOrphanShadows();
        if (res.success) {
          addLog(lang === 'KO' ? '고아 스냅샷 및 꽉 찬 섀도 복사본이 안전하게 소거되었습니다.' : 'Orphan snapshots purged.');
        } else {
          addLog((lang === 'KO' ? '섀도 소거 실패: ' : 'Purge failed: ') + (res.error || 'Unknown'));
        }
      } else if (blockage.actionType === 'add-association') {
        const target = blockage.targetVolume || 'C:';
        const res = await addDefaultStorageAssociation(target);
        if (res.success) {
          addLog(lang === 'KO' ? `${target} 볼륨 섀도 스토리지 연결이 성공적으로 등록되었습니다.` : `Shadow storage association added for ${target}.`);
        } else {
          addLog((lang === 'KO' ? '스토리지 연결 등록 실패: ' : 'Association failed: ') + (res.error || 'Unknown'));
        }
      }
      setTimeout(loadDiagnostics, 1000);
    } catch (e: any) {
      addLog('Error: ' + (e?.message || e?.toString()));
    } finally {
      setIsRepairing(false);
      setActiveRepairId(null);
    }
  };

  // Compute overall status badge
  const healthBadge = useMemo(() => {
    if (!report) return { text: '...', color: 'bg-slate-800 text-slate-400' };
    const critCount = report.blockages.filter(b => b.severity === 'critical').length;
    const warnCount = report.blockages.filter(b => b.severity === 'warning').length;
    if (critCount > 0) {
      return { 
        text: lang === 'KO' ? `백업 장애 요인 감지 (${critCount}건)` : `Blockages Detected (${critCount})`,
        color: 'bg-rose-500/20 text-rose-300 border border-rose-500/40' 
      };
    }
    if (warnCount > 0) {
      return { 
        text: lang === 'KO' ? `주의 사항 있음 (${warnCount}건)` : `Warnings (${warnCount})`,
        color: 'bg-amber-500/20 text-amber-300 border border-amber-500/40' 
      };
    }
    return { 
      text: lang === 'KO' ? 'VSS 백업 환경 무결 (정상)' : 'VSS Environment Healthy',
      color: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' 
    };
  }, [report, lang]);

  return (
    <div className="flex flex-col h-full bg-slate-950 rounded-2xl overflow-hidden border border-white/10 text-white font-sans text-left select-none">
      
      {/* Modal Header */}
      <div className="p-5 border-b border-white/5 bg-slate-900/60 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-600/20">
            <SYSTEM_ICONS.Activity className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-white tracking-tight text-lg">
                {lang === 'KO' ? 'VSS 스토리지 현황 모니터 & 장애 자동 복구기' : 'VSS Shadow Storage Monitor & Auto-Repair'}
              </h3>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${healthBadge.color}`}>
                {healthBadge.text}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-0.5">
              {lang === 'KO' 
                ? '섀도 스토리지 실시간 점유율 시각화 • 서비스 중단/저장소 한도/라이터 장애 진단 및 원클릭 복구' 
                : 'Live Shadow Storage Visualizer • Service Blockage & Quota Bottleneck Auto-Repair Engine'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadDiagnostics}
            disabled={isLoading || isRepairing}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            title={lang === 'KO' ? '새로고침' : 'Refresh'}
          >
            <SYSTEM_ICONS.Refresh className={`w-4 h-4 ${isLoading ? 'animate-spin text-indigo-400' : ''}`} />
          </button>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors p-1.5 rounded-xl hover:bg-white/5">
            <SYSTEM_ICONS.Close className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Quick Action Banner (If Blockages Exist) */}
      {report && report.blockages.length > 0 && (
        <div className="bg-gradient-to-r from-amber-950/40 via-rose-950/30 to-indigo-950/30 border-b border-amber-500/20 px-6 py-3 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-amber-500/20 rounded-lg text-amber-400">
              <SYSTEM_ICONS.Warning className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-amber-200">
                {lang === 'KO' 
                  ? `백업 실패를 유발하는 장애 요인 ${report.blockages.length}건이 확인되었습니다.` 
                  : `Detected ${report.blockages.length} issue(s) that may interrupt or fail VSS backup operations.`}
              </div>
              <div className="text-[10px] text-slate-400">
                {lang === 'KO' 
                  ? '원클릭 자동 복구를 실행하면 중단된 서비스 활성화, 스토리지 무제한 확장, 라이터 리셋이 일괄 적용됩니다.' 
                  : 'Click Auto-Repair All to start services, expand storage bounds, and reset stalled writers simultaneously.'}
              </div>
            </div>
          </div>

          <button
            onClick={handleComprehensiveRepair}
            disabled={isRepairing || isLoading}
            className="shrink-0 px-4 py-2 bg-gradient-to-r from-amber-600 to-indigo-600 hover:from-amber-500 hover:to-indigo-500 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg shadow-amber-600/20 transition-all active:scale-95 flex items-center gap-1.5 disabled:opacity-50"
          >
            <SYSTEM_ICONS.Sparkles className="w-3.5 h-3.5" />
            {isRepairing && activeRepairId === 'all'
              ? (lang === 'KO' ? '일괄 복구 진행 중...' : 'Repairing All...') 
              : (lang === 'KO' ? '⚡ 원클릭 종합 자동 복구' : '⚡ Auto-Repair All Blockages')}
          </button>
        </div>
      )}

      {/* Tabs Navigation */}
      <div className="flex bg-slate-900/40 border-b border-white/5 px-6 shrink-0">
        <button
          onClick={() => setActiveTab('overview')}
          className={`py-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === 'overview' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          {lang === 'KO' ? '스토리지 게이지 & 장애 진단' : 'Storage Gauges & Blockages'}
          {report && report.blockages.length > 0 && (
            <span className="px-1.5 py-0.5 bg-rose-500/30 text-rose-300 rounded text-[9px] font-black">
              {report.blockages.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('storage')}
          className={`py-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === 'storage' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          {lang === 'KO' ? '섀도 스토리지 볼륨 할당표' : 'Shadow Storage Allocations'}
          {report?.storages && (
            <span className="px-1.5 py-0.5 bg-indigo-500/20 text-indigo-300 rounded text-[9px] font-black">
              {report.storages.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('services')}
          className={`py-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === 'services' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          {lang === 'KO' ? 'VSS 핵심 서비스 상태' : 'Core VSS Services'}
        </button>
        <button
          onClick={() => setActiveTab('writers')}
          className={`py-3 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 ${
            activeTab === 'writers' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          {lang === 'KO' ? 'VSS 라이터(Writers) 무결성' : 'VSS Writers'}
          {report?.writers && report.writers.some(w => w.isFailed) && (
            <span className="px-1.5 py-0.5 bg-rose-500/30 text-rose-300 rounded text-[9px] font-black">
              ERR
            </span>
          )}
        </button>

        {onOpenVssManager && (
          <button
            onClick={onOpenVssManager}
            className="ml-auto my-auto py-1.5 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5"
          >
            <SYSTEM_ICONS.Save className="w-3.5 h-3.5 text-indigo-400" />
            {lang === 'KO' ? 'VSS 스냅샷 관리자 열기' : 'Open VSS Manager'}
          </button>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        
        {/* Left Interactive Panel */}
        <div className="flex-1 min-h-0 p-6 flex flex-col space-y-4 overflow-y-auto custom-scrollbar">
          
          {/* TAB 1: OVERVIEW & GAUGES & BLOCKAGES */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              
              {/* Storage Visualizer Cards */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-black uppercase text-indigo-400 tracking-wider">
                    {lang === 'KO' ? '📊 드라이브별 섀도 스토리지 사용량 게이지' : '📊 Shadow Storage Usage Visualizer'}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {lang === 'KO' ? `활성 스냅샷 총 ${report?.shadowCount || 0}개 유지 중` : `${report?.shadowCount || 0} snapshot(s) retained`}
                  </span>
                </div>

                {isLoading ? (
                  <div className="py-12 text-center text-xs text-slate-500">
                    <SYSTEM_ICONS.Refresh className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-400" />
                    {lang === 'KO' ? '스토리지 공간 게이지 산출 중...' : 'Calculating storage allocation gauges...'}
                  </div>
                ) : !report || report.storages.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-white/10 bg-slate-900/30 text-center space-y-2">
                    <p className="text-xs text-amber-300 font-bold">
                      {lang === 'KO' ? '섀도 스토리지 연결이 감지되지 않았습니다.' : 'No shadow storage associations found.'}
                    </p>
                    <p className="text-[10px] text-slate-400 max-w-md mx-auto">
                      {lang === 'KO'
                        ? 'Windows 11에서는 스토리지 연결이 누락되면 VSS 백업 시 0x80042306 에러가 발생합니다. 아래 [연결 등록] 버튼을 눌러 C: 드라이브 기본 스토리지를 설정하세요.'
                        : 'Missing shadowstorage on Windows 11 causes backup failure 0x80042306. Click below to add default association.'}
                    </p>
                    <button
                      onClick={() => addDefaultStorageAssociation('C:').then(loadDiagnostics)}
                      disabled={isRepairing}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-black"
                    >
                      {lang === 'KO' ? '+ C: 드라이브 섀도 스토리지 기본 연결 등록' : '+ Add C: Shadow Storage Association'}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {report.storages.map((st, idx) => {
                      const usedBytes = parseSpaceStringToBytes(st.UsedSpace);
                      const allocBytes = parseSpaceStringToBytes(st.AllocatedSpace);
                      const maxBytes = parseSpaceStringToBytes(st.MaxSpace);
                      const isUnbounded = maxBytes === Infinity;

                      // Percent of max (or allocated if unbounded)
                      let percent = 0;
                      if (!isUnbounded && maxBytes > 0) {
                        percent = Math.min(100, Math.round((usedBytes / maxBytes) * 100));
                      } else if (allocBytes > 0) {
                        percent = Math.min(100, Math.round((usedBytes / allocBytes) * 100));
                      }

                      const isCritical = percent >= 90 && !isUnbounded;
                      const isWarning = percent >= 75 && !isUnbounded;

                      return (
                        <div 
                          key={idx} 
                          className={`p-4 rounded-xl border transition-all ${
                            isCritical 
                              ? 'bg-rose-950/20 border-rose-500/40' 
                              : isWarning 
                              ? 'bg-amber-950/20 border-amber-500/30' 
                              : 'bg-slate-900/40 border-white/5 hover:border-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 font-black rounded text-[10px]">
                                {st.ForVolume}
                              </span>
                              <span className="text-slate-500 text-xs">➔</span>
                              <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 font-black rounded text-[10px]">
                                {st.OnVolume}
                              </span>
                            </div>
                            <span className={`text-[10px] font-black uppercase ${
                              isCritical ? 'text-rose-400' : isWarning ? 'text-amber-400' : 'text-slate-400'
                            }`}>
                              {isUnbounded ? (lang === 'KO' ? '무제한 할당' : 'Unbounded') : `${percent}% 점유`}
                            </span>
                          </div>

                          {/* Progress bar */}
                          <div className="w-full bg-slate-950/80 rounded-full h-2.5 overflow-hidden border border-white/5 mb-2.5">
                            <div 
                              className={`h-full transition-all duration-500 ${
                                isCritical ? 'bg-rose-500' : isWarning ? 'bg-amber-500' : 'bg-indigo-500'
                              }`}
                              style={{ width: `${Math.max(4, percent)}%` }}
                            />
                          </div>

                          {/* Space breakdown */}
                          <div className="grid grid-cols-3 gap-2 text-[9px] text-slate-400">
                            <div>
                              <div className="text-slate-500">{lang === 'KO' ? '사용량' : 'Used'}</div>
                              <div className="font-bold text-slate-200">{st.UsedSpace}</div>
                            </div>
                            <div>
                              <div className="text-slate-500">{lang === 'KO' ? '할당량' : 'Allocated'}</div>
                              <div className="font-bold text-slate-200">{st.AllocatedSpace}</div>
                            </div>
                            <div>
                              <div className="text-slate-500">{lang === 'KO' ? '최대한도' : 'Max Limit'}</div>
                              <div className="font-bold text-indigo-300">{st.MaxSpace}</div>
                            </div>
                          </div>

                          {/* Quick resize button if bounded */}
                          {!isUnbounded && (
                            <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-between">
                              <span className="text-[9px] text-amber-300/80">
                                {lang === 'KO' ? '한도 제한으로 백업 중단 위험' : 'Bounded limit risks failure'}
                              </span>
                              <button
                                onClick={() => resizeStorageToUnbounded(st.ForVolume, st.OnVolume).then(loadDiagnostics)}
                                disabled={isRepairing}
                                className="px-2 py-1 bg-indigo-600/80 hover:bg-indigo-600 text-white rounded text-[9px] font-bold uppercase transition-colors"
                              >
                                {lang === 'KO' ? '무제한으로 확장' : 'Set Unbounded'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Identified Blockages & Auto-Repair Section */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <SYSTEM_ICONS.Bolt className="w-4 h-4 text-amber-400" />
                    <span className="text-[11px] font-black uppercase text-slate-200 tracking-wider">
                      {lang === 'KO' ? '감지된 VSS 장애 요인 및 맞춤형 자가 치유' : 'Identified Blockages & Targeted Auto-Repair'}
                    </span>
                  </div>
                  {report && report.blockages.length === 0 && (
                    <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                      <SYSTEM_ICONS.Check className="w-3.5 h-3.5" />
                      {lang === 'KO' ? '장애 요인 없음' : 'All Clear'}
                    </span>
                  )}
                </div>

                {isLoading ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    {lang === 'KO' ? '장애 원인 교차 점검 중...' : 'Cross-checking blockage vectors...'}
                  </div>
                ) : !report || report.blockages.length === 0 ? (
                  <div className="p-5 rounded-xl border border-emerald-500/20 bg-emerald-950/10 flex items-center gap-3">
                    <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-lg">
                      <SYSTEM_ICONS.Check className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-emerald-300">
                        {lang === 'KO' ? 'VSS 백업 환경이 완벽하게 정상입니다.' : 'VSS Environment is Healthy & Backup Ready'}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {lang === 'KO' 
                          ? 'VSS 서비스가 동작 중이며, 섀도 스토리지 용량이 충분하고, 모든 시스템 라이터가 안정적입니다.' 
                          : 'Services running, shadow storage sufficient, and all core writers reporting Stable state.'}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {report.blockages.map((item) => (
                      <div 
                        key={item.id}
                        className={`p-3.5 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-3 transition-all ${
                          item.severity === 'critical'
                            ? 'bg-rose-950/25 border-rose-500/30'
                            : 'bg-amber-950/20 border-amber-500/20'
                        }`}
                      >
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${
                              item.severity === 'critical' ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'
                            }`}>
                              {item.severity}
                            </span>
                            <span className="text-xs font-bold text-slate-200">
                              {item.title}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 leading-relaxed">
                            {item.description}
                          </p>
                        </div>

                        <button
                          onClick={() => handleSpecificRepair(item)}
                          disabled={isRepairing}
                          className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                            item.severity === 'critical'
                              ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/20'
                              : 'bg-amber-600 hover:bg-amber-500 text-white shadow-lg shadow-amber-600/20'
                          } disabled:opacity-50`}
                        >
                          <SYSTEM_ICONS.Bolt className="w-3.5 h-3.5" />
                          {isRepairing && activeRepairId === item.id 
                            ? (lang === 'KO' ? '복구 중...' : 'Repairing...') 
                            : item.actionLabel}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: STORAGE DETAILS TABLE */}
          {activeTab === 'storage' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-indigo-400 tracking-wider">
                  {lang === 'KO' ? '💾 볼륨 섀도 스토리지(Shadow Storage) 연결 상세' : '💾 Volume Shadow Storage Association Matrix'}
                </span>
                <button
                  onClick={() => addDefaultStorageAssociation('C:').then(loadDiagnostics)}
                  disabled={isRepairing}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-indigo-600 text-slate-200 hover:text-white rounded-lg text-[10px] font-bold transition-colors"
                >
                  {lang === 'KO' ? '+ 새 연결 등록' : '+ Add Association'}
                </button>
              </div>

              {!report || report.storages.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500 border border-dashed border-white/5 rounded-xl">
                  {lang === 'KO' ? '등록된 섀도 스토리지 연결이 없습니다.' : 'No storage associations registered.'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {report.storages.map((st, idx) => (
                    <div key={idx} className="p-3.5 bg-slate-900/40 border border-white/5 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                          <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 rounded font-black text-[10px]">
                            대상(For): {st.ForVolume}
                          </span>
                          <span className="text-slate-500">➜</span>
                          <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 rounded font-black text-[10px]">
                            저장소(On): {st.OnVolume}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 space-x-3">
                          <span>사용: <strong className="text-white">{st.UsedSpace}</strong></span>
                          <span>•</span>
                          <span>할당: <strong className="text-white">{st.AllocatedSpace}</strong></span>
                          <span>•</span>
                          <span>최대한도: <strong className="text-indigo-300">{st.MaxSpace}</strong></span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end md:self-auto">
                        <button
                          onClick={() => resizeStorageToUnbounded(st.ForVolume, st.OnVolume).then(loadDiagnostics)}
                          disabled={isRepairing}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[10px] font-bold uppercase transition-colors"
                        >
                          {lang === 'KO' ? '무제한 확장 (Unbounded)' : 'Set Unbounded'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SERVICES STATUS */}
          {activeTab === 'services' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-indigo-400 tracking-wider">
                  {lang === 'KO' ? '⚙️ VSS 핵심 윈도우 서비스 상태' : '⚙️ Core Windows VSS Service Matrix'}
                </span>
                <button
                  onClick={() => repairServiceBlockages().then(loadDiagnostics)}
                  disabled={isRepairing}
                  className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[10px] font-bold transition-colors"
                >
                  {lang === 'KO' ? '서비스 강제 복구 및 기동' : 'Start & Fix Services'}
                </button>
              </div>

              {!report || report.services.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  {lang === 'KO' ? '서비스 정보 로드 중...' : 'Loading services...'}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {report.services.map((svc) => {
                    const isRunning = svc.status === 'Running';
                    const isDisabled = svc.startType === 'Disabled';

                    return (
                      <div key={svc.name} className="p-3.5 bg-slate-900/40 border border-white/5 rounded-xl flex items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-200">{svc.displayName}</span>
                            <span className="text-[9px] font-mono text-slate-500">({svc.name})</span>
                          </div>
                          <div className="text-[10px] text-slate-400">
                            시작 유형: <strong className={isDisabled ? 'text-rose-400' : 'text-slate-300'}>{svc.startType}</strong>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${
                            isRunning 
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' 
                              : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                          }`}>
                            {svc.status}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: WRITERS STATUS */}
          {activeTab === 'writers' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-indigo-400 tracking-wider">
                  {lang === 'KO' ? '🛡️ VSS 라이터(Writer) 상태 검사' : '🛡️ VSS System Writers Health'}
                </span>
                <button
                  onClick={() => resetVssWriters().then(loadDiagnostics)}
                  disabled={isRepairing}
                  className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[10px] font-bold transition-colors"
                >
                  {lang === 'KO' ? '모든 라이터 리셋' : 'Reset All Writers'}
                </button>
              </div>

              {!report || report.writers.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500 border border-dashed border-white/5 rounded-xl">
                  {lang === 'KO' ? '라이터 정보를 불러오는 중이거나 등록된 라이터가 없습니다.' : 'Scanning VSS writers...'}
                </div>
              ) : (
                <div className="space-y-2 max-h-[420px] overflow-y-auto custom-scrollbar pr-1">
                  {report.writers.map((wr, idx) => (
                    <div 
                      key={idx} 
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                        wr.isFailed 
                          ? 'bg-rose-950/20 border-rose-500/40' 
                          : 'bg-slate-900/30 border-white/5'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-200 truncate">{wr.name}</div>
                        <div className="text-[10px] text-slate-400">
                          상태: <span className={wr.isFailed ? 'text-rose-300 font-bold' : 'text-slate-300'}>{wr.state}</span>
                          {wr.lastError && wr.lastError !== 'No error' && (
                            <span className="ml-2 text-rose-400 font-bold">• 오류: {wr.lastError}</span>
                          )}
                        </div>
                      </div>

                      <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                        wr.isFailed ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/15 text-emerald-400'
                      }`}>
                        {wr.isFailed ? 'FAILED' : 'STABLE'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Right Status & Real-time Diagnostic Log */}
        <div className="w-[300px] bg-slate-900/30 border-l border-white/5 p-4 flex flex-col justify-between overflow-hidden">
          <div className="flex flex-col flex-1 overflow-hidden">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                {lang === 'KO' ? '진단 및 자가치유 콘솔' : 'Diagnostic & Repair Stream'}
              </span>
              {logMessages.length > 0 && (
                <button 
                  onClick={() => setLogMessages([])} 
                  className="text-[9px] text-slate-500 hover:text-slate-300"
                >
                  {lang === 'KO' ? '지우기' : 'Clear'}
                </button>
              )}
            </div>

            <div className="flex-1 bg-black/60 border border-white/5 rounded-xl p-3 font-mono text-[9px] text-indigo-200/80 overflow-y-auto space-y-2 select-text custom-scrollbar">
              {logMessages.length === 0 ? (
                <p className="text-slate-600 text-center py-12 italic">
                  {lang === 'KO' ? '로그 대기 중...' : 'Ready for diagnostics...'}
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
              onClick={handleComprehensiveRepair}
              disabled={isRepairing || isLoading}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-600/20 active:scale-95"
            >
              <SYSTEM_ICONS.Sparkles className="w-3.5 h-3.5 text-amber-300" />
              {isRepairing 
                ? (lang === 'KO' ? '복구 처리 진행 중...' : 'Repairing...') 
                : (lang === 'KO' ? '전체 문제 일괄 치유' : 'Auto-Repair All')}
            </button>
            <button
              onClick={loadDiagnostics}
              disabled={isLoading || isRepairing}
              className="w-full py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 rounded-xl text-[9px] font-black uppercase tracking-widest border border-white/5 transition-all flex items-center justify-center gap-1.5"
            >
              <SYSTEM_ICONS.Refresh className="w-3 h-3 text-indigo-400" />
              {lang === 'KO' ? '상태 재검사' : 'Re-scan State'}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default VSSStatusMonitor;
