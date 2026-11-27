import React, { useState, useMemo } from 'react';
import { 
  HardDrive, 
  AlertTriangle, 
  CheckCircle2, 
  AlertOctagon, 
  Activity, 
  RefreshCw, 
  Wrench, 
  Gauge, 
  Search,
  Filter,
  Check,
  Zap,
  Info,
  ShieldCheck,
  ShieldAlert,
  SlidersHorizontal,
  Thermometer,
  Disc
} from 'lucide-react';
import { DiskInfo, PartitionInfo, VolumeInfo } from '@/services/diskService';

export interface DiagnosticDriveItem {
  id: string;
  driveLetter: string | null;
  volumeLabel: string;
  diskNumber: number;
  diskName: string;
  busType: string;
  mediaType: string;
  partitionNumber: number;
  partitionStyle: string;
  fileSystem: string;
  totalBytes: number;
  freeBytes: number;
  usedBytes: number;
  usagePercent: number;
  isSystem: boolean;
  isBoot: boolean;
  isReadOnly: boolean;
  diskHealth: 'Healthy' | 'Warning' | 'Unhealthy' | 'Unknown';
  diskTemp?: number;
  fileSystemHealth: 'HEALTHY' | 'DIRTY' | 'LOW_SPACE' | 'RAW' | 'DEGRADED';
  repairNeeded: boolean;
  repairReasons: string[];
}

interface DiskDiagnosticSummaryProps {
  disks: DiskInfo[];
  isLoading: boolean;
  lang: 'KO' | 'EN';
  isLight?: boolean;
  onRefresh: () => void;
  onRunChkdsk: (driveLetter: string) => void;
  onRunSmart: (diskNumber: number, friendlyName: string) => void;
  onOptimizeDrive?: (driveLetter: string) => void;
}

const formatBytesToGb = (bytes: number): string => {
  if (!bytes || isNaN(bytes) || bytes <= 0) return '0.0 GB';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1000) {
    return `${(gb / 1024).toFixed(2)} TB`;
  }
  return `${gb.toFixed(1)} GB`;
};

export const DiskDiagnosticSummary: React.FC<DiskDiagnosticSummaryProps> = ({
  disks,
  isLoading,
  lang,
  isLight = false,
  onRefresh,
  onRunChkdsk,
  onRunSmart,
  onOptimizeDrive
}) => {
  const [filterMode, setFilterMode] = useState<'ALL' | 'REPAIR_ONLY' | 'SYSTEM_ONLY'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Flatten disks into individual drive/volume diagnostic records
  const diagnosticRows = useMemo<DiagnosticDriveItem[]>(() => {
    const rows: DiagnosticDriveItem[] = [];

    if (!disks || disks.length === 0) return rows;

    disks.forEach((disk) => {
      const parts = disk.partitions && disk.partitions.length > 0 ? disk.partitions : [];
      
      if (parts.length === 0) {
        // Unpartitioned or RAW disk entry
        const isRepair = disk.HealthStatus !== 'Healthy' || disk.PartitionStyle === 'RAW';
        const reasons: string[] = [];
        if (disk.HealthStatus !== 'Healthy') reasons.push(lang === 'KO' ? 'SMART 하드웨어 이상' : 'SMART Hardware Warning');
        if (disk.PartitionStyle === 'RAW') reasons.push(lang === 'KO' ? '미할당/RAW 디스크' : 'Unallocated/RAW Disk');

        rows.push({
          id: `disk-${disk.Number}-raw`,
          driveLetter: null,
          volumeLabel: lang === 'KO' ? '미할당 볼륨' : 'Unallocated Volume',
          diskNumber: disk.Number,
          diskName: disk.FriendlyName || `PhysicalDrive${disk.Number}`,
          busType: disk.BusType || 'UNKNOWN',
          mediaType: disk.MediaType || 'Unspecified',
          partitionNumber: 0,
          partitionStyle: disk.PartitionStyle || 'RAW',
          fileSystem: 'RAW',
          totalBytes: disk.Size || 0,
          freeBytes: disk.Size || 0,
          usedBytes: 0,
          usagePercent: 0,
          isSystem: disk.IsSystemDisk,
          isBoot: false,
          isReadOnly: disk.IsReadOnly,
          diskHealth: disk.HealthStatus,
          diskTemp: disk.temp,
          fileSystemHealth: 'RAW',
          repairNeeded: isRepair,
          repairReasons: reasons
        });
        return;
      }

      parts.forEach((p) => {
        const letter = p.DriveLetter ? (p.DriveLetter.includes(':') ? p.DriveLetter : `${p.DriveLetter}:`) : (p.volume?.DriveLetter ? `${p.volume.DriveLetter.replace(':', '')}:` : null);
        const label = p.volume?.FileSystemLabel || (p.IsBoot ? 'OS Boot' : p.IsSystem ? 'System EFI' : p.Type?.includes('Recovery') ? 'Recovery' : (letter ? `Local Disk (${letter})` : `Partition ${p.PartitionNumber}`));
        const fs = p.volume?.FileSystem || (p.Type?.includes('IFS') ? 'NTFS' : p.Type?.includes('FAT') ? 'FAT32' : p.Type?.includes('RAW') ? 'RAW' : (p.Type || 'NTFS'));
        
        const totalSize = (p.volume && p.volume.Size > 0) ? p.volume.Size : (p.Size || 0);
        const freeSize = (p.volume && p.volume.SizeRemaining !== undefined) ? p.volume.SizeRemaining : (totalSize > 0 ? totalSize * 0.4 : 0);
        const usedSize = Math.max(0, totalSize - freeSize);
        const usagePct = (p.volume && p.volume.UsagePercent !== undefined) ? p.volume.UsagePercent : (totalSize > 0 ? (usedSize / totalSize) * 100 : 0);

        // Evaluate Repair Needed status
        const isRaw = fs.toUpperCase() === 'RAW' || fs.toUpperCase() === 'UNKNOWN';
        const isDirty = label.toUpperCase().includes('DIRTY') || p.Type?.toUpperCase().includes('CORRUPT');
        const isLowSpace = totalSize > 1024 * 1024 * 1024 && (usagePct >= 90 || freeSize < 5 * 1024 * 1024 * 1024);
        const isHardwareWarn = disk.HealthStatus === 'Warning' || disk.HealthStatus === 'Unhealthy';
        const isLocked = p.IsReadOnly || (p.volume?.IsReadOnly && !p.IsSystem);

        const repairReasons: string[] = [];
        if (isDirty) repairReasons.push(lang === 'KO' ? '파일 시스템 불량 플래그(Dirty Bit)' : 'Dirty Bit Flagged');
        if (isRaw) repairReasons.push(lang === 'KO' ? 'RAW 비정상 파일 시스템' : 'RAW Unformatted');
        if (isHardwareWarn) repairReasons.push(lang === 'KO' ? 'SMART 하드웨어 장애 경고' : 'SMART Hardware Caution');
        if (isLowSpace) repairReasons.push(lang === 'KO' ? `여유 공간 위험 (< ${100 - Math.round(usagePct)}% 남음)` : `Low Free Space (< ${100 - Math.round(usagePct)}% left)`);
        if (isLocked) repairReasons.push(lang === 'KO' ? '읽기 전용 잠김 상태' : 'Read-Only Locked');

        const repairNeeded = repairReasons.length > 0;

        let fsHealth: DiagnosticDriveItem['fileSystemHealth'] = 'HEALTHY';
        if (isDirty) fsHealth = 'DIRTY';
        else if (isRaw) fsHealth = 'RAW';
        else if (isHardwareWarn) fsHealth = 'DEGRADED';
        else if (isLowSpace) fsHealth = 'LOW_SPACE';

        rows.push({
          id: `disk-${disk.Number}-part-${p.PartitionNumber}-${letter || 'no-letter'}`,
          driveLetter: letter,
          volumeLabel: label,
          diskNumber: disk.Number,
          diskName: disk.FriendlyName || `Disk ${disk.Number}`,
          busType: disk.BusType || 'SATA',
          mediaType: disk.MediaType || 'SSD',
          partitionNumber: p.PartitionNumber,
          partitionStyle: disk.PartitionStyle || 'GPT',
          fileSystem: fs.toUpperCase(),
          totalBytes: totalSize,
          freeBytes: freeSize,
          usedBytes: usedSize,
          usagePercent: usagePct,
          isSystem: p.IsSystem || disk.IsSystemDisk,
          isBoot: p.IsBoot,
          isReadOnly: p.IsReadOnly || !!p.volume?.IsReadOnly,
          diskHealth: disk.HealthStatus,
          diskTemp: disk.temp,
          fileSystemHealth: fsHealth,
          repairNeeded,
          repairReasons
        });
      });
    });

    return rows;
  }, [disks, lang]);

  // Overall diagnostic metrics
  const telemetry = useMemo(() => {
    const totalDisks = disks.length;
    const totalVolumes = diagnosticRows.length;
    const repairCount = diagnosticRows.filter(r => r.repairNeeded).length;
    const lowSpaceCount = diagnosticRows.filter(r => r.usagePercent >= 90).length;
    const totalCapacityBytes = diagnosticRows.reduce((acc, cur) => acc + (cur.totalBytes || 0), 0);

    return {
      totalDisks,
      totalVolumes,
      repairCount,
      lowSpaceCount,
      totalCapacityBytes
    };
  }, [disks, diagnosticRows]);

  // Filtered rows based on tabs and search query
  const filteredRows = useMemo(() => {
    let result = diagnosticRows;

    if (filterMode === 'REPAIR_ONLY') {
      result = result.filter(r => r.repairNeeded);
    } else if (filterMode === 'SYSTEM_ONLY') {
      result = result.filter(r => r.isSystem || r.isBoot);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(r => 
        (r.driveLetter && r.driveLetter.toLowerCase().includes(q)) ||
        r.volumeLabel.toLowerCase().includes(q) ||
        r.diskName.toLowerCase().includes(q) ||
        r.fileSystem.toLowerCase().includes(q) ||
        r.busType.toLowerCase().includes(q) ||
        r.repairReasons.some(reason => reason.toLowerCase().includes(q))
      );
    }

    return result;
  }, [diagnosticRows, filterMode, searchQuery]);

  return (
    <div className={`rounded-2xl border transition-all duration-300 shadow-xl overflow-hidden ${
      isLight 
        ? 'bg-slate-50 border-slate-200' 
        : 'bg-slate-950/80 border-slate-800 backdrop-blur-xl'
    }`}>
      {/* 1. Header Toolbar with Telemetry Ribbon */}
      <div className={`p-4 md:p-5 border-b flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
        isLight ? 'border-slate-200 bg-white' : 'border-slate-800 bg-slate-900/40'
      }`}>
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0 shadow-md">
            <Gauge className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className={`text-sm md:text-base font-black tracking-wide uppercase ${
                isLight ? 'text-slate-900' : 'text-white'
              }`}>
                {lang === 'KO' ? '디스크 정밀 진단 요약' : 'Disk Diagnostic Summary'}
              </h3>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border ${
                telemetry.repairCount > 0 
                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-400 animate-pulse'
                  : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
              }`}>
                {telemetry.repairCount > 0 
                  ? (lang === 'KO' ? `수리 필요 ${telemetry.repairCount}건` : `${telemetry.repairCount} Repairs Needed`)
                  : (lang === 'KO' ? '전체 드라이브 정상' : 'All Drives Normal')}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5 font-medium">
              {lang === 'KO' 
                ? '모든 물리 디스크 및 볼륨의 파일 시스템 무결성, 실시간 용량, 수리 요망 플래그를 점검합니다.' 
                : 'Live diagnostic overview of file system health, total capacities, and repair-needed flags.'}
            </p>
          </div>
        </div>

        {/* Real-time Telemetry Badges */}
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {/* Total Disks */}
          <div 
            data-tooltip-title={lang === 'KO' ? '물리 디스크 수량' : 'Physical Disks'}
            data-tooltip-desc={lang === 'KO' ? '시스템에 감지된 물리 저장 장치(SSD/HDD)의 총 개수' : 'Total physical storage drives detected.'}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-mono font-bold ${
              isLight ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5 text-blue-400" />
            <span>{telemetry.totalDisks} Disks</span>
          </div>

          {/* Total Volumes */}
          <div 
            data-tooltip-title={lang === 'KO' ? '연결된 볼륨' : 'Active Volumes'}
            data-tooltip-desc={lang === 'KO' ? '마운트된 논리 드라이브 및 시스템 파티션의 총 개수' : 'Total mounted volumes and partitions.'}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-mono font-bold ${
              isLight ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <Disc className="w-3.5 h-3.5 text-indigo-400" />
            <span>{telemetry.totalVolumes} Vols</span>
          </div>

          {/* Total Capacity */}
          <div 
            data-tooltip-title={lang === 'KO' ? '총 스토리지 용량' : 'Total Storage'}
            data-tooltip-desc={lang === 'KO' ? '인식된 모든 볼륨의 합산 용량' : 'Cumulative capacity of recognized volumes.'}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-mono font-bold ${
              isLight ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span>{formatBytesToGb(telemetry.totalCapacityBytes)}</span>
          </div>

          {/* Refresh Button */}
          <button
            onClick={onRefresh}
            disabled={isLoading}
            data-tooltip-title={lang === 'KO' ? '스토리지 상태 재조회' : 'Refresh Storage Topology'}
            data-tooltip-desc={lang === 'KO' ? '물리 디스크 및 볼륨 파티션 정보를 즉시 다시 스캔합니다.' : 'Force rescans physical storage devices and partition states.'}
            className={`p-2 rounded-lg border transition-all active:scale-95 ${
              isLight 
                ? 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-200' 
                : 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-indigo-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* 2. Filter Tabs & Search Controls */}
      <div className={`p-3 md:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b ${
        isLight ? 'bg-slate-100/70 border-slate-200' : 'bg-slate-900/20 border-slate-800/80'
      }`}>
        {/* Filter Pills */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setFilterMode('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              filterMode === 'ALL'
                ? 'bg-indigo-600 text-white shadow-sm'
                : isLight
                ? 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                : 'bg-slate-800/60 border border-slate-700/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            {lang === 'KO' ? '전체 드라이브' : 'All Drives'} ({diagnosticRows.length})
          </button>

          <button
            onClick={() => setFilterMode('REPAIR_ONLY')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              filterMode === 'REPAIR_ONLY'
                ? 'bg-rose-600 text-white shadow-sm'
                : telemetry.repairCount > 0
                ? isLight
                  ? 'bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100'
                  : 'bg-rose-500/10 border border-rose-500/30 text-rose-400 hover:bg-rose-500/20'
                : isLight
                ? 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                : 'bg-slate-800/60 border border-slate-700/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{lang === 'KO' ? '수리 필요만' : 'Repair Needed'}</span>
            <span className="font-mono text-[10px] opacity-80">({telemetry.repairCount})</span>
          </button>

          <button
            onClick={() => setFilterMode('SYSTEM_ONLY')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              filterMode === 'SYSTEM_ONLY'
                ? 'bg-blue-600 text-white shadow-sm'
                : isLight
                ? 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                : 'bg-slate-800/60 border border-slate-700/50 text-slate-400 hover:text-slate-200'
            }`}
          >
            {lang === 'KO' ? '시스템/부팅 드라이브' : 'System Drives'}
          </button>
        </div>

        {/* Search Input */}
        <div className="relative min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'KO' ? '문자, 디스크, 레이블, FS 필터...' : 'Filter by letter, disk, label...'}
            className={`w-full pl-8 pr-3 py-1.5 rounded-lg text-xs font-medium outline-none transition-all border ${
              isLight
                ? 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500'
                : 'bg-slate-950/80 border-slate-700 text-white placeholder:text-slate-500 focus:border-indigo-500'
            }`}
          />
        </div>
      </div>

      {/* 3. High-Density Diagnostic Grid Table */}
      <div className="overflow-x-auto custom-scrollbar">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className={`border-b font-mono font-bold text-[11px] uppercase tracking-wider ${
              isLight ? 'bg-slate-100/90 text-slate-600 border-slate-200' : 'bg-slate-900/70 text-slate-400 border-slate-800'
            }`}>
              <th className="py-3 px-4 w-[140px]">{lang === 'KO' ? '드라이브 / 볼륨' : 'Drive / Vol'}</th>
              <th className="py-3 px-4 min-w-[180px]">{lang === 'KO' ? '물리 디스크 / 인터페이스' : 'Physical Disk & Bus'}</th>
              <th className="py-3 px-3 w-[100px]">{lang === 'KO' ? '파일 시스템' : 'File System'}</th>
              <th className="py-3 px-4 min-w-[220px]">{lang === 'KO' ? '용량 및 여유 공간' : 'Capacity & Free Space'}</th>
              <th className="py-3 px-3 w-[120px]">{lang === 'KO' ? '파일 시스템 상태' : 'FS Health'}</th>
              <th className="py-3 px-4 w-[160px]">{lang === 'KO' ? '수리 필요 플래그' : 'Repair Needed Flag'}</th>
              <th className="py-3 px-4 text-right min-w-[170px]">{lang === 'KO' ? '엔지니어 즉시 조치' : 'Instant Actions'}</th>
            </tr>
          </thead>
          <tbody className={`divide-y font-mono ${
            isLight ? 'divide-slate-200 text-slate-800' : 'divide-slate-800/70 text-slate-200'
          }`}>
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Info className="w-6 h-6 text-slate-400" />
                    <span>{lang === 'KO' ? '조건에 부합하는 드라이브 항목이 없습니다.' : 'No drives match the current filter criteria.'}</span>
                  </div>
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => {
                const isWarning = row.repairNeeded;
                const isCritical = row.fileSystemHealth === 'DIRTY' || row.fileSystemHealth === 'RAW' || row.diskHealth === 'Unhealthy';

                return (
                  <tr 
                    key={row.id}
                    className={`transition-colors duration-150 ${
                      isCritical
                        ? isLight ? 'bg-rose-50/70 hover:bg-rose-100/70' : 'bg-rose-950/20 hover:bg-rose-950/30'
                        : isWarning
                        ? isLight ? 'bg-amber-50/60 hover:bg-amber-100/60' : 'bg-amber-950/15 hover:bg-amber-950/25'
                        : isLight ? 'hover:bg-slate-100/80' : 'hover:bg-slate-900/40'
                    }`}
                  >
                    {/* 1. Drive & Volume */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm shrink-0 shadow-sm border ${
                          row.driveLetter
                            ? isLight ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-indigo-600/20 border-indigo-500/30 text-indigo-300'
                            : isLight ? 'bg-slate-200 border-slate-300 text-slate-600' : 'bg-slate-800 border-slate-700 text-slate-400'
                        }`}>
                          {row.driveLetter || '—'}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold text-xs truncate max-w-[100px]" title={row.volumeLabel}>
                            {row.volumeLabel}
                          </span>
                          <div className="flex items-center gap-1 mt-0.5">
                            {row.isBoot && (
                              <span className="text-[9px] px-1 py-0.2 rounded bg-blue-500/20 text-blue-400 font-bold">BOOT</span>
                            )}
                            {row.isSystem && (
                              <span className="text-[9px] px-1 py-0.2 rounded bg-purple-500/20 text-purple-400 font-bold">SYS</span>
                            )}
                            {row.isReadOnly && (
                              <span className="text-[9px] px-1 py-0.2 rounded bg-amber-500/20 text-amber-400 font-bold">RO</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* 2. Physical Disk & Bus */}
                    <td className="py-3 px-4">
                      <div className="flex flex-col">
                        <span className="font-bold text-xs truncate max-w-[210px]" title={row.diskName}>
                          Disk {row.diskNumber}: {row.diskName}
                        </span>
                        <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-400">
                          <span className={`px-1.5 py-0.2 rounded border font-bold ${
                            isLight ? 'bg-slate-200 border-slate-300 text-slate-700' : 'bg-slate-800 border-slate-700 text-slate-300'
                          }`}>
                            {row.busType}
                          </span>
                          <span className="opacity-75">{row.partitionStyle}</span>
                          <span className="opacity-75">{row.mediaType}</span>
                          {row.diskTemp !== undefined && row.diskTemp > 0 && (
                            <span className="flex items-center text-amber-400">
                              <Thermometer className="w-2.5 h-2.5 mr-0.5" />
                              {row.diskTemp}°C
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* 3. File System */}
                    <td className="py-3 px-3">
                      <span className={`inline-block px-2 py-0.5 rounded font-bold text-[11px] border ${
                        row.fileSystem === 'NTFS'
                          ? isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                          : row.fileSystem === 'FAT32' || row.fileSystem === 'EXFAT'
                          ? isLight ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-blue-500/10 border-blue-500/20 text-blue-400'
                          : isLight ? 'bg-rose-100 border-rose-300 text-rose-800' : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                      }`}>
                        {row.fileSystem}
                      </span>
                    </td>

                    {/* 4. Capacity & Load */}
                    <td className="py-3 px-4">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold">
                            {formatBytesToGb(row.totalBytes)}
                          </span>
                          <span className="text-slate-400 text-[10px]">
                            {lang === 'KO' ? '여유' : 'Free'}: {formatBytesToGb(row.freeBytes)} ({Math.round(100 - row.usagePercent)}%)
                          </span>
                        </div>
                        {/* Progress Bar */}
                        <div className={`w-full h-2 rounded-full overflow-hidden ${
                          isLight ? 'bg-slate-200' : 'bg-slate-800'
                        }`}>
                          <div 
                            className={`h-full transition-all duration-300 ${
                              row.usagePercent >= 90
                                ? 'bg-rose-500'
                                : row.usagePercent >= 75
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, row.usagePercent))}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* 5. File System Health */}
                    <td className="py-3 px-3">
                      {row.fileSystemHealth === 'HEALTHY' && (
                        <div className="flex items-center gap-1 text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span className="font-bold text-[11px]">{lang === 'KO' ? '정상' : 'Optimal'}</span>
                        </div>
                      )}
                      {row.fileSystemHealth === 'DIRTY' && (
                        <div className="flex items-center gap-1 text-rose-400 font-bold text-[11px]">
                          <AlertOctagon className="w-3.5 h-3.5" />
                          <span>{lang === 'KO' ? '손상 의심' : 'Dirty/Error'}</span>
                        </div>
                      )}
                      {row.fileSystemHealth === 'LOW_SPACE' && (
                        <div className="flex items-center gap-1 text-amber-400 font-bold text-[11px]">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>{lang === 'KO' ? '용량 부족' : 'Low Space'}</span>
                        </div>
                      )}
                      {row.fileSystemHealth === 'RAW' && (
                        <div className="flex items-center gap-1 text-rose-400 font-bold text-[11px]">
                          <AlertOctagon className="w-3.5 h-3.5" />
                          <span>{lang === 'KO' ? 'RAW 미포맷' : 'RAW Corrupt'}</span>
                        </div>
                      )}
                      {row.fileSystemHealth === 'DEGRADED' && (
                        <div className="flex items-center gap-1 text-amber-400 font-bold text-[11px]">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>{lang === 'KO' ? 'SMART 주의' : 'SMART Warn'}</span>
                        </div>
                      )}
                    </td>

                    {/* 6. 'Repair Needed' Flag */}
                    <td className="py-3 px-4">
                      {row.repairNeeded ? (
                        <div 
                          data-tooltip-title={lang === 'KO' ? '수리 조치 필요' : 'Repair Action Required'}
                          data-tooltip-desc={row.repairReasons.join(' • ')}
                          className={`inline-flex flex-col gap-0.5 px-2.5 py-1 rounded-lg border font-bold text-[10px] ${
                            isLight
                              ? 'bg-rose-100 border-rose-300 text-rose-800'
                              : 'bg-rose-500/20 border-rose-500/40 text-rose-300 shadow-sm shadow-rose-900/30 animate-pulse'
                          }`}
                        >
                          <div className="flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 text-rose-400" />
                            <span>{lang === 'KO' ? '수리 필요' : 'REPAIR NEEDED'}</span>
                          </div>
                          <span className="text-[9px] font-normal opacity-85 truncate max-w-[140px]">
                            {row.repairReasons[0]}
                          </span>
                        </div>
                      ) : (
                        <div 
                          data-tooltip-title={lang === 'KO' ? '진단 상태 양호' : 'Diagnostic Status Healthy'}
                          data-tooltip-desc={lang === 'KO' ? '파일 시스템 및 SMART 무결성 기준을 통과했습니다.' : 'Volume passed filesystem and SMART integrity criteria.'}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border font-bold text-[10px] ${
                            isLight
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3 text-emerald-400" />
                          <span>PASS</span>
                        </div>
                      )}
                    </td>

                    {/* 7. Instant Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* CHKDSK Trigger */}
                        {row.driveLetter && (
                          <button
                            onClick={() => onRunChkdsk(row.driveLetter!)}
                            data-tooltip-title={lang === 'KO' ? 'Chkdsk 파일시스템 검사' : 'Run Chkdsk Verification'}
                            data-tooltip-desc={lang === 'KO' ? `${row.driveLetter} 드라이브의 파일 시스템 오류 및 불량 섹터를 정밀 점검합니다.` : `Executes chkdsk inspection for drive ${row.driveLetter}.`}
                            className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-all active:scale-95 ${
                              row.repairNeeded && row.fileSystemHealth === 'DIRTY'
                                ? 'bg-rose-600 text-white border-rose-500 shadow-sm hover:bg-rose-500'
                                : isLight
                                ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white'
                            }`}
                          >
                            Chkdsk
                          </button>
                        )}

                        {/* S.M.A.R.T Scan Trigger */}
                        <button
                          onClick={() => onRunSmart(row.diskNumber, row.diskName)}
                          data-tooltip-title={lang === 'KO' ? 'SMART 하드웨어 진단' : 'SMART Diagnostic'}
                          data-tooltip-desc={lang === 'KO' ? `디스크 ${row.diskNumber}의 수명, 배드섹터 수, 온도 및 수명 지표를 정밀 검사합니다.` : `Inspects hardware reliability metrics, reallocated sectors, and temperatures for Disk ${row.diskNumber}.`}
                          className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-all active:scale-95 ${
                            row.diskHealth !== 'Healthy'
                              ? 'bg-amber-600 text-white border-amber-500 shadow-sm hover:bg-amber-500'
                              : isLight
                              ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                              : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white'
                          }`}
                        >
                          SMART
                        </button>

                        {/* Drive Optimize / TRIM */}
                        {row.driveLetter && onOptimizeDrive && (
                          <button
                            onClick={() => onOptimizeDrive(row.driveLetter!)}
                            data-tooltip-title={lang === 'KO' ? '드라이브 최적화 (TRIM/조각모음)' : 'Optimize Drive (TRIM/Defrag)'}
                            data-tooltip-desc={lang === 'KO' ? `${row.driveLetter} 볼륨에 TRIM 및 파일 시스템 정렬 최적화를 수행합니다.` : `Executes TRIM / defragmentation for volume ${row.driveLetter}.`}
                            className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-all active:scale-95 ${
                              isLight
                                ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white'
                            }`}
                          >
                            {lang === 'KO' ? '최적화' : 'Opt'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DiskDiagnosticSummary;
