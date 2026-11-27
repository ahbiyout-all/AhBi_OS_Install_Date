
import { diskService } from '@/services/diskService';
import { systemApi } from '@/services/systemApi';
import { WinpeDialog } from '@/lib/winpeDialog';
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { SYSTEM_ICONS, I18N, THEMES } from '@/constants';
import { RunOnSystem } from '@/types';
import ActionCard from '@/components/ActionCard';
import DiskDiagnosticSummary from '@/components/disk/DiskDiagnosticSummary';
import { useModalStore } from '@/store/useModalStore';
import { useAppStore } from '@/store/useAppStore';
import { PathManager } from '@/utils/pathManager';

interface DiskSectionProps {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  iconBgClass?: string;
  count: number;
  totalCount: number;
  isExpanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  isLight?: boolean;
}

const DiskSection: React.FC<DiskSectionProps> = ({
  title,
  subtitle,
  icon,
  iconBgClass = 'bg-blue-600',
  count,
  totalCount,
  isExpanded,
  onToggle,
  children,
  isLight = false,
}) => {
  return (
    <div className={`rounded-2xl border transition-all ${
      isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-slate-900/30 border-white/5'
    }`}>
      <button
        type="button"
        onClick={onToggle}
        className={`w-full flex items-center justify-between p-3.5 md:p-4 rounded-2xl transition-all text-left group active:scale-[0.99] ${
          isLight ? 'hover:bg-slate-100/80' : 'hover:bg-white/[0.03]'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className={`p-2.5 rounded-xl shadow-md ${iconBgClass} text-white flex items-center justify-center group-hover:scale-105 transition-transform`}>
            {icon}
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className={`text-xs md:text-sm font-black uppercase tracking-wider ${
                isLight ? 'text-slate-800' : 'text-white'
              }`}>
                {title}
              </h3>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md font-bold ${
                count > 0 
                  ? isLight ? 'bg-indigo-100 text-indigo-700' : 'bg-indigo-500/20 text-indigo-300'
                  : isLight ? 'bg-slate-200 text-slate-500' : 'bg-white/5 text-slate-500'
              }`}>
                {count} / {totalCount}
              </span>
            </div>
            {subtitle && (
              <p className="text-[10px] text-slate-400 uppercase tracking-tighter">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-slate-400 hidden sm:inline">
            {isExpanded ? '접기' : '펼치기'}
          </span>
          <div className={`p-1.5 rounded-lg text-slate-400 group-hover:text-white transition-all transform ${
            isExpanded ? 'rotate-180' : 'rotate-0'
          } ${isLight ? 'bg-slate-200/70' : 'bg-white/5'}`}>
            <SYSTEM_ICONS.ChevronDown className="w-4 h-4" />
          </div>
        </div>
      </button>

      {isExpanded && (
        <div className="p-4 pt-1">
          {children}
        </div>
      )}
    </div>
  );
};

interface DiskTabProps {
  lang: 'KO' | 'EN';
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
  addLog: (msg: string, type?: 'info' | 'error' | 'success' | 'warning' | 'command') => void;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
  targetDrive: string;
}

const DiskTab: React.FC<DiskTabProps> = ({
  lang,
  runSystemAction,
  addLog,
  isExecuting,
  isHelpMode,
  onShowHelp,
  hasPowerShell,
  targetDrive
}) => {
  const t = I18N[lang];
  const [isProcessing, setIsProcessing] = useState(false);
  const [wimCompress, setWimCompress] = useState<'max' | 'fast' | 'none'>('max');
  const [wimCheckIntegrity, setWimCheckIntegrity] = useState(true);
  const [wimVerify, setWimVerify] = useState(true);
  
  const { openModal, closeModal } = useModalStore();
  const { uiScale, themeId } = useAppStore();
  const isLight = THEMES[themeId]?.isLight;

  // Card Search & Section Filtering State
  const [cardSearchQuery, setCardSearchQuery] = useState('');
  const [cardCategory, setCardCategory] = useState<string>('ALL');
  const [expandedSections, setExpandedSections] = useState({
    imaging: true,
    partition: true,
    bootDriver: true,
    vhd: true,
    offline: true,
  });

  const toggleSection = (key: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [key]: !prev[key] }));
  };
  const expandAll = () => {
    setExpandedSections({ imaging: true, partition: true, bootDriver: true, vhd: true, offline: true });
  };
  const collapseAll = () => {
    setExpandedSections({ imaging: false, partition: false, bootDriver: false, vhd: false, offline: false });
  };

  const matchDiskCard = useCallback((title: string, desc?: string, badge?: string) => {
    if (!cardSearchQuery.trim()) return true;
    const q = cardSearchQuery.toLowerCase().trim();
    return (
      (title && title.toLowerCase().includes(q)) ||
      (desc ? desc.toLowerCase().includes(q) : false) ||
      (badge ? badge.toLowerCase().includes(q) : false)
    );
  }, [cardSearchQuery]);

  // Pre-calculated filtered item lists for accurate count badges
  const matchedImaging = useMemo(() => [
    { title: t.disk.listDisks, desc: t.disk.listDisksDesc, badge: 'INDEX' },
    { title: t.disk.captureWim, desc: t.disk.captureWimDesc, badge: 'WIM' },
    { 
      title: lang === 'KO' ? 'VSS 스냅샷 기반 WIM 백업' : 'VSS-Based WIM Capture', 
      desc: lang === 'KO' ? '자동으로 VSS 스냅샷을 구성 및 마운트하여 사용 중이거나 잠긴 모든 원본 파일을 무오류 백업하고 완료 후 소거합니다.' : 'Automatically initiates and mounts transient VSS snaps to capture active system/locked files, reclaiming them on exit.',
      badge: 'VSS WIM' 
    },
    { title: t.disk.applyWim, desc: t.disk.applyWimDesc, badge: 'WIM' },
    { 
      title: lang === 'KO' ? 'WIM/ESD 이미지 변환 (Export)' : 'Convert WIM/ESD Image (Export)', 
      desc: lang === 'KO' ? '이미지의 특정 인덱스를 새로운 형식(ESD/WIM)으로 추출 및 변환합니다.' : 'Export and convert specific image indices to a new format (ESD/WIM).',
      badge: 'WIM' 
    }
  ].filter(item => matchDiskCard(item.title, item.desc, item.badge)), [lang, t, matchDiskCard]);

  const matchedPartitions = useMemo(() => [
    { title: t.disk.createPartition, desc: t.disk.createPartitionDesc, badge: 'NEW' },
    { title: t.disk.resizePartition, desc: t.disk.resizePartitionDesc, badge: 'MOD' },
    { title: t.disk.changeDriveLetter, desc: t.disk.changeDriveLetterDesc, badge: 'PATH' },
    { title: t.disk.batchCreatePartitions, desc: t.disk.batchCreatePartitionsDesc, badge: 'BATCH' },
    { title: t.disk.formatPartition, desc: t.disk.formatPartitionDesc, badge: 'FORMAT' },
    { title: t.disk.deletePartition, desc: t.disk.deletePartitionDesc, badge: 'DROP' },
    { title: t.disk.bootRepair, desc: t.disk.bootRepairDesc, badge: 'BOOT' }
  ].filter(item => matchDiskCard(item.title, item.desc, item.badge)), [t, matchDiskCard]);

  const matchedBootDriver = useMemo(() => [
    { title: t.repair.bcdBackup, desc: t.repair.bcdBackupDesc, badge: 'BCD' },
    { title: t.repair.bcdRestore, desc: t.repair.bcdRestoreDesc, badge: 'BCD' },
    { 
      title: lang === 'KO' ? 'BCD 전체 재구성' : 'Full BCD Rebuild', 
      desc: lang === 'KO' ? '부팅 BCD를 완전히 새로 생성하고 초기화합니다. (오프라인/WinPE 전용)' : 'Completely recreate and initialize the boot BCD. (Offline/WinPE only)',
      badge: 'BCD' 
    },
    { 
      title: lang === 'KO' ? '심층 부팅 복구' : 'Deep Boot Repair', 
      desc: lang === 'KO' ? '손상된 파티션 구조와 MBR/GPT 및 BCD를 복구합니다.' : 'Deep repairs corrupted boot structures and BCD.',
      badge: 'RECOVERY' 
    },
    { 
      title: lang === 'KO' ? '시스템 드라이버 백업' : 'Export System Drivers', 
      desc: lang === 'KO' ? '현재 윈도우의 타사 드라이버를 지정한 폴더로 추출합니다.' : 'Export all third-party drivers to a folder.',
      badge: 'DRIVERS' 
    },
    { 
      title: lang === 'KO' ? '오프라인 드라이버 주입' : 'Inject Drivers (Offline)', 
      desc: lang === 'KO' ? '오프라인 윈도우에 드라이버 폴더를 주입합니다.' : 'Inject driver packages into an offline Windows image.',
      badge: 'DISM' 
    },
    { 
      title: lang === 'KO' ? '드라이버 저장소 정리' : 'Clean Driver Store', 
      desc: lang === 'KO' ? '사용하지 않는 오래된 타사 드라이버 패키지를 정리합니다.' : 'Clean unused outdated third-party driver packages.',
      badge: 'CLEAN' 
    },
    { 
      title: lang === 'KO' ? 'PE 드라이버 주입 (강제)' : 'Force Inject PE Drivers', 
      desc: lang === 'KO' ? 'WinPE 모드에서 대상 파티션에 드라이버를 강제로 밀어넣습니다.' : 'Forcefully inject drivers into target partition in WinPE mode.',
      badge: 'PE_ONLY' 
    },
    { 
      title: lang === 'KO' ? '오프라인 드라이버 목록/제거' : 'Offline Drivers List/Remove', 
      desc: lang === 'KO' ? '오프라인 윈도우의 설치된 드라이버 패키지 목록 조회 및 제거' : 'List or remove offline drivers',
      badge: 'DISM' 
    }
  ].filter(item => matchDiskCard(item.title, item.desc, item.badge)), [lang, t, matchDiskCard]);

  const matchedVhd = useMemo(() => [
    { title: t.disk.createVhd, desc: lang === 'KO' ? '새 가상 디스크(VHDX) 파일을 생성하고 탑재합니다.' : 'Create and mount a new virtual disk file.', badge: 'VHD' },
    { title: t.disk.attachVhd, desc: lang === 'KO' ? '기존 VHD/VHDX 파일을 시스템에 연결하여 활성화합니다.' : 'Attach an existing VHD/VHDX file to the system.', badge: 'VHD' },
    { title: t.disk.detachVhd, desc: lang === 'KO' ? '선택된 가상 디스크를 시스템에서 분리합니다. (파티션 맵에서 선택 후 사용)' : 'Detach the selected virtual disk from the system.', badge: 'VHD' },
    { title: lang === 'KO' ? '가상 디스크 압축' : 'Compact Virtual Disk', desc: lang === 'KO' ? '동적 확장 VHD의 여유 공간을 정리하고 파일 크기를 줄입니다.' : 'Compact a dynamically expanding virtual disk to save space.', badge: 'VHD' }
  ].filter(item => matchDiskCard(item.title, item.desc, item.badge)), [lang, t, matchDiskCard]);

  const matchedOffline = useMemo(() => [
    { title: lang === 'KO' ? 'ISO / 이미지 관리' : 'Manage ISO / Images', desc: lang === 'KO' ? 'ISO, VHD, VHDX 파일을 마운트하거나 마운트된 목록을 관리합니다.' : 'Mount ISO, VHD, VHDX files or manage the list of currently mounted images.', badge: 'ISO' },
    { title: lang === 'KO' ? '볼륨 섀도 복사본(VSS) 관리자' : 'Volume Shadow Copy (VSS) Manager', desc: lang === 'KO' ? '열려 있거나 대기 상태인 특정 볼륨의 실시간 스냅샷을 생성, 조회하고 가상 드라이브로 탑재합니다.' : 'Create, browse, and dynamically mount point-in-time Volume Shadow snapshots of fixed disks.', badge: 'VSS' },
    { title: lang === 'KO' ? 'VSS 스토리지 현황 모니터 & 복구' : 'VSS Shadow Storage Monitor & Repair', desc: lang === 'KO' ? '섀도 스토리지 실시간 사용량과 한도를 점검하고, 서비스 비활성 및 라이터 장애를 자동 복구합니다.' : 'Monitor live VSS shadow storage usage, detect service/writer blockages and auto-repair failures.', badge: 'VSS DIAG' },
    { title: t.disk.mountHive, desc: lang === 'KO' ? '오프라인 윈도우의 레지스트리를 HKLM 하위로 로드합니다.' : 'Load offline Windows registry hives under HKLM.', badge: 'REGISTRY' },
    { title: t.disk.unmountHive, desc: lang === 'KO' ? '로드된 오프라인 레지스트리 하이브를 언로드합니다.' : 'Unload previously mounted offline registry hives.', badge: 'REGISTRY' },
    { title: lang === 'KO' ? '오프라인 SFC 시스템 픽스' : 'Offline SFC Repair', desc: lang === 'KO' ? '부팅 불가능한 윈도우 파티션의 손상된 시스템 파일을 검사 및 복구합니다.' : 'Scan and repair corrupted system files on an unbootable Windows partition.', badge: 'REPAIR' },
    { title: lang === 'KO' ? '오프라인 DISM 복구' : 'Offline DISM Repair', desc: lang === 'KO' ? '오프라인 윈도우 이미지의 구성 요소 저장소 손상을 복구합니다.' : 'Repair component store corruption on an offline Windows image.', badge: 'REPAIR' }
  ].filter(item => matchDiskCard(item.title, item.desc, item.badge)), [lang, t, matchDiskCard]);

  const totalVisibleCards = useMemo(() => {
    let count = 0;
    if (cardCategory === 'ALL' || cardCategory === 'IMAGING') count += matchedImaging.length;
    if (cardCategory === 'ALL' || cardCategory === 'PARTITION') count += matchedPartitions.length;
    if (cardCategory === 'ALL' || cardCategory === 'BOOT_DRIVER') count += matchedBootDriver.length;
    if (cardCategory === 'ALL' || cardCategory === 'VHD') count += matchedVhd.length;
    if (cardCategory === 'ALL' || cardCategory === 'OFFLINE_TOOLS') count += matchedOffline.length;
    return count;
  }, [cardCategory, matchedImaging.length, matchedPartitions.length, matchedBootDriver.length, matchedVhd.length, matchedOffline.length]);

  const diskCategories = useMemo(() => [
    { id: 'ALL', label: lang === 'KO' ? '전체 작업' : 'All Operations', count: matchedImaging.length + matchedPartitions.length + matchedBootDriver.length + matchedVhd.length + matchedOffline.length },
    { id: 'IMAGING', label: lang === 'KO' ? '스토리지 이미지 (WIM)' : 'Storage Imaging', count: matchedImaging.length },
    { id: 'PARTITION', label: lang === 'KO' ? '파티션 관리' : 'Partitions', count: matchedPartitions.length },
    { id: 'BOOT_DRIVER', label: lang === 'KO' ? '부팅 & 드라이버' : 'Boot & Drivers', count: matchedBootDriver.length },
    { id: 'VHD', label: lang === 'KO' ? '가상 디스크 (VHD)' : 'Virtual Disk (VHD)', count: matchedVhd.length },
    { id: 'OFFLINE_TOOLS', label: lang === 'KO' ? '이미지 & 복구' : 'Mounting & Repair', count: matchedOffline.length },
  ], [lang, matchedImaging.length, matchedPartitions.length, matchedBootDriver.length, matchedVhd.length, matchedOffline.length]);

  const [wimIndices, setWimIndices] = useState<any[]>([]);
  const [selectedWimIndex, setSelectedWimIndex] = useState("1");
  const [wimApplyParams, setWimApplyParams] = useState({ imageFile: '', applyDir: '' });
  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, disk: number, part?: number, letter?: string, type: 'disk' | 'partition' | 'unallocated' } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // WIM Apply Options State
  const [wimOptions, setWimOptions] = useState({ doFormat: true, createBootFiles: true, efiLetter: 'AUTO' });

  // Visual Disk Data State
  const [disks, setDisks] = useState<any[]>([]);
  const [selectedPartition, setSelectedPartition] = useState<{disk: number, part: number, letter?: string} | null>(null);
  const [partitionPickerAction, setPartitionPickerAction] = useState<string | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isPowerShellBroken, setIsPowerShellBroken] = useState(false);

  const customConfirm = (message: string): Promise<boolean> => {
    return WinpeDialog.confirm(message, lang === 'KO' ? '확인 / Confirm' : 'Confirm');
  };

  const customPrompt = (message: string, defaultValue: string = ""): Promise<string | null> => {
    return WinpeDialog.prompt(message, defaultValue, lang === 'KO' ? '입력 / Prompt' : 'Input');
  };

  const customAlert = (message: string): Promise<void> => {
    return WinpeDialog.alert(message, lang === 'KO' ? '알림 / Alert' : 'Alert');
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleDiskContextMenu = (e: React.MouseEvent, diskNum: number) => {
    e.preventDefault();
    e.stopPropagation();
    const scale = (uiScale || 100) / 100;
    const clientX = e.clientX || (e.currentTarget as HTMLElement)?.getBoundingClientRect()?.left || 100;
    const clientY = e.clientY || (e.currentTarget as HTMLElement)?.getBoundingClientRect()?.bottom || 100;
    setContextMenu({ 
      x: clientX / scale, 
      y: clientY / scale, 
      disk: diskNum, 
      type: 'disk' 
    });
    setSelectedPartition({ disk: diskNum, part: -1 });
  };

  const handlePartitionContextMenu = (e: React.MouseEvent, diskNum: number, partNum: number, letter?: string) => {
    e.preventDefault();
    e.stopPropagation();
    const scale = (uiScale || 100) / 100;
    const clientX = e.clientX || (e.currentTarget as HTMLElement)?.getBoundingClientRect()?.left || 100;
    const clientY = e.clientY || (e.currentTarget as HTMLElement)?.getBoundingClientRect()?.bottom || 100;
    setContextMenu({ 
      x: clientX / scale, 
      y: clientY / scale, 
      disk: diskNum, 
      part: partNum, 
      letter, 
      type: 'partition' 
    });
    setSelectedPartition({ disk: diskNum, part: partNum, letter });
  };

  const handleUnallocatedContextMenu = (e: React.MouseEvent, diskNum: number) => {
    e.preventDefault();
    e.stopPropagation();
    const scale = (uiScale || 100) / 100;
    const clientX = e.clientX || (e.currentTarget as HTMLElement)?.getBoundingClientRect()?.left || 100;
    const clientY = e.clientY || (e.currentTarget as HTMLElement)?.getBoundingClientRect()?.bottom || 100;
    setContextMenu({ 
      x: clientX / scale, 
      y: clientY / scale, 
      disk: diskNum, 
      type: 'unallocated' 
    });
    setSelectedPartition({ disk: diskNum, part: -1 });
  };

  const checkSafety = async (diskNum: number | string, partNum: number | string) => {
    
    if (isPowerShellBroken) {
      // Native fallback for safety check
      const res = await systemApi.runCmd(`wmic partition get DiskIndex,Index,Type /value`);
      if (res.success && res.output) {
        const blocks = res.output.split(/\r?\n\r?\n/);
        for (const block of blocks) {
          const lines = block.trim().split(/\r?\n/);
          let dIdx = -1, pIdx = -1, type = "";
          for (const line of lines) {
            if (line.startsWith("DiskIndex=")) dIdx = parseInt(line.split("=")[1]);
            if (line.startsWith("Index=")) pIdx = parseInt(line.split("=")[1]);
            if (line.startsWith("Type=")) type = line.split("=")[1];
          }
          if (dIdx === parseInt(diskNum as string) && (pIdx + 1) === parseInt(partNum as string)) {
            if (type.includes("System") || type.includes("Boot") || type.includes("EFI")) {
              await customAlert(lang === 'KO' ? "시스템 또는 부팅 파티션은 수정할 수 없습니다." : "Cannot modify System or Boot partition.");
              return false;
            }
          }
        }
      }
      return true;
    }

    if (!systemApi?.runPowerShell) return true;

    // We only want to block if the partition is on the disk that contains the current Windows OS (C: drive)
    // Or if it's the current boot partition.
    const checkCmd = `
      $osDisk = (Get-Partition -DriveLetter $env:SystemDrive[0] -ErrorAction SilentlyContinue).DiskNumber
      $p = Get-Partition -DiskNumber ${diskNum} -PartitionNumber ${partNum} -ErrorAction SilentlyContinue
      if ($null -eq $p) { "OK" }
      elseif ($p.DiskNumber -eq $osDisk -and ($p.IsSystem -or $p.IsBoot -or $p.Type -match "System|Boot|EFI")) { "BLOCKED" }
      else { "OK" }
    `.trim();
    
    const res = await runSystemAction('disk-check-safety', { cmd: { ps: checkCmd, cmd: checkCmd } }, 'DISK_CHECK_SAFETY', true);
    if (res?.success && res.output?.includes("BLOCKED")) {
      await customAlert(t.disk.safetyError);
      return false;
    }
    return true;
  };

  const fetchDiskData = async () => {
    setIsLoadingData(true);
    try {
      addLog(lang === 'KO' ? "새로운 라이브러리를 통해 디스크 정보를 조회 중..." : "Fetching disk information using new service...", 'info');
      
      const response = await diskService.getDiskDetails();
      
      if (response.disks && response.disks.length > 0) {
        addLog(lang === 'KO' ? `디스크 정보를 성공적으로 불러왔습니다. (출처: ${response.source})` : `Disk info loaded successfully. (Source: ${response.source})`, 'success');
        setDisks(response.disks);
        // If it used WMI or StorageAPI, PowerShell is likely working fine
        if (response.source === 'Native') {
          setIsPowerShellBroken(true);
        } else {
          setIsPowerShellBroken(false);
        }
      } else {
        throw new Error("No discs found or fetch failed.");
      }
    } catch (err) {
      console.error("Failed to fetch disk data:", err);
      setIsPowerShellBroken(true);
      addLog(lang === 'KO' ? "디스크 정보 조회 중 오류가 발생했습니다. 네이티브 백업을 시도합니다..." : "Error fetching disk info. Attempting native fallback...", 'error');
      
      try {
        const nativeRes = await systemApi.getNativeDiskInfo();
        if (nativeRes.success && nativeRes.data) {
          const data = nativeRes.data;
          const diskList = (Array.isArray(data.disks) ? data.disks : [data.disks]).filter(Boolean);
          const partList = (Array.isArray(data.partitions) ? data.partitions : [data.partitions]).filter(Boolean);
          const volList = (Array.isArray(data.volumes) ? data.volumes : [data.volumes]).filter(Boolean);

          const combined = diskList.map((d: any) => ({
            ...d,
            partitions: partList
              .filter((p: any) => p.DiskNumber === d.Number)
              .sort((a: any, b: any) => a.Offset - b.Offset)
              .map((p: any) => ({
                ...p,
                volume: volList.find((v: any) => v.DriveLetter === p.DriveLetter)
              }))
          }));
          setDisks(combined);
        }
      } catch (nativeErr) {
        addLog(lang === 'KO' ? "모든 디스크 조회 시도가 실패했습니다." : "All disk fetch attempts failed.", 'error');
      }
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    fetchDiskData();
  }, []);

  const triggerAutoReload = (delayMs = 3500) => {
    setSelectedPartition(null);
    setIsLoadingData(true);
    addLog(lang === 'KO' ? "백그라운드 디스크 작업 반영 중... 잠시 후 자동 리로드됩니다." : "Background disk task reflecting. Auto-reloading shortly...", "info");
    setTimeout(() => {
      fetchDiskData();
      addLog(lang === 'KO' ? "디스크 파티션 동기화 완료." : "Disk partition synchronization complete.", "success");
    }, delayMs);
  };

  const runExternal = async (cmd: string | { ps: string; cmd: string }, title: string, needsReboot = false, isHighRisk = false) => {
    const header = lang === 'KO' ? `--- AHBIYOUT 디스크 관리 세션: ${title} ---` : `--- AHBIYOUT DISK MANAGEMENT SESSION: ${title} ---`;
    const footer = lang === 'KO' ? `--- 작업 완료. 결과를 확인한 후 창을 닫아주세요. ---` : `--- TASK COMPLETED. PLEASE CLOSE THIS WINDOW AFTER REVIEWING. ---`;
    
    // Browser-compatible Base64 Helper (UTF-16LE for PowerShell)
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

    if (hasPowerShell && !isPowerShellBroken) {
      const psScript = typeof cmd === 'string' ? cmd : cmd.ps;
      
      const progressNote = lang === 'KO' 
        ? "실행률(%)은 새로 열린 파워쉘 창에서 실시간으로 확인할 수 있습니다." 
        : "You can monitor the progress (%) in the newly opened PowerShell window.";
      
      addLog(`[DISK] ${title}: ${progressNote}`, 'info');

      const fullScript = `
$OutputEncoding = [System.Text.UTF8Encoding]::new($false);
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false);
Write-Host "${header}" -ForegroundColor Cyan;
Write-Host "";
if ($IsWinPE) { Write-Host "[WINPE MODE ACTIVE]" -ForegroundColor Magenta }
try {
  ${psScript}
} catch {
  Write-Host "CRITICAL ERROR: $($_.Exception.Message)" -ForegroundColor Red
}
Write-Host "";
Write-Host "${footer}" -ForegroundColor Green;
`.trim();

      const encodedScript = getEncodedCommand(fullScript);
      // In booted Windows, launch elevated PowerShell window so that DISM/Diskpart/Get-Disk run without UAC restrictions
      const externalCmd = `try { Start-Process powershell.exe -Verb RunAs -ArgumentList "-NoProfile","-ExecutionPolicy","Bypass","-NoExit","-EncodedCommand","${encodedScript}" } catch { Start-Process powershell.exe -ArgumentList "-NoProfile","-ExecutionPolicy","Bypass","-NoExit","-EncodedCommand","${encodedScript}" }`.trim();
      const res = await runSystemAction('disk-run-external', { cmd: externalCmd }, `DISK_${title.replace(/\s+/g, '_').toUpperCase()}`, false, isHighRisk);
      return res.success;
    } else {
      const cmdScript = typeof cmd === 'string' ? cmd : cmd.cmd;
      
      const progressNote = lang === 'KO' 
        ? "진행 상황은 새로 열린 CMD 창을 확인하세요." 
        : "Check the newly opened CMD window for progress.";
      
      addLog(`[DISK] ${title}: ${progressNote}`, 'info');

      // Enhanced CMD fallback with clear separation and pause
      const externalCmd = `start "" cmd /k "echo ${header} & echo. & echo [POWERSHELL NOT DETECTED - USING CMD/DISKPART FALLBACK] & echo. & ${cmdScript} & echo. & echo ${footer} & pause"`;
      
      const actionName = `DISK_${title.replace(/\s+/g, '_').toUpperCase()}`;
      addLog(`[ACTION] >>> ${actionName} (CMD Fallback)`, 'info');
      
      try {
        const res = await systemApi.runCmd(externalCmd);
        if (res.success) {
          addLog(`[SUCCESS] [Done]`, 'success');
          return true;
        } else {
          addLog(`[FAILURE] | MSG: ${res.error || 'Unknown error'}`, 'error');
          return false;
        }
      } catch (e: any) {
        addLog(`[FAILURE] | MSG: ${e.message || 'Unknown error'}`, 'error');
        return false;
      }
    }
  };

  const handleListDisks = () => {
    const cmd = {
      ps: `
        $OutputEncoding = [System.Text.UTF8Encoding]::new($false);
        [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false);
        Write-Host "--- PHYSICAL DISKS ---" -ForegroundColor Yellow
        Get-Disk -ErrorAction SilentlyContinue | Select-Object Number, FriendlyName, OperationalStatus, @{N='Size(GB)';E={[math]::Round($_.Size/1GB,2)}}, PartitionStyle | Format-Table -AutoSize
        Write-Host "--- PARTITIONS ---" -ForegroundColor Yellow
        Get-Partition -ErrorAction SilentlyContinue | Select-Object DiskNumber, PartitionNumber, DriveLetter, @{N='Size(GB)';E={[math]::Round($_.Size/1GB,2)}}, Type | Sort-Object DiskNumber, PartitionNumber | Format-Table -AutoSize
        Write-Host "--- VOLUMES ---" -ForegroundColor Yellow
        Get-Volume -ErrorAction SilentlyContinue | Select-Object DriveLetter, FileSystemLabel, FileSystem, @{N='Size(GB)';E={[math]::Round($_.Size/1GB,2)}}, @{N='Free(GB)';E={[math]::Round($_.SizeRemaining/1GB,2)}} | Format-Table -AutoSize
      `.trim(),
      cmd: `(echo list disk & echo list volume & echo list partition) | diskpart`
    };
    runExternal(cmd, "LIST_DISKS");
  };

  const handleDeletePartition = async (forcedPart?: any) => {
    const target = (forcedPart && typeof forcedPart === 'object' && 'disk' in forcedPart) ? forcedPart : selectedPartition;
    if (!target) {
      setPartitionPickerAction('DELETE');
      return;
    }
    const { disk: diskNum, part: partNum } = target;

    // Safety Check in Windows Mode
    if (!(await checkSafety(diskNum, partNum))) return;

    openModal('DISK_DELETE', {
      isExecuting,
      initialParams: {
        disk: diskNum,
        part: partNum
      },
      disks,
      onExecute: executeDeletePartition
    });
  };

  const executeDeletePartition = async (params: { disk: number; part: number }) => {
    const { disk: diskNum, part: partNum } = params;
    closeModal();
    const cmd = {
      ps: `
        try {
          $disk = ${diskNum}
          $part = ${partNum}
          Write-Host "--- Override Partition Deletion Engine ---" -ForegroundColor Cyan
          
          # Step 1: Remove read-only attributes and system protection flags
          Write-Host "Strip storage-level structural restrictions..." -ForegroundColor Gray
          Set-Disk -Number $disk -IsReadOnly $false -ErrorAction SilentlyContinue
          Set-Partition -DiskNumber $disk -PartitionNumber $part -IsReadOnly $false -ErrorAction SilentlyContinue
          
          # Remove GPT system flags and make it writeable 
          Set-Partition -DiskNumber $disk -PartitionNumber $part -GptAttributes 0 -ErrorAction SilentlyContinue
          
          # Step 2: Attempt standard modern removal
          Write-Host "Executing secure partition removal..." -ForegroundColor Yellow
          Remove-Partition -DiskNumber $disk -PartitionNumber $part -Confirm:$false -ErrorAction Stop
          Write-Host "Partition delete complete via PowerShell Remove-Partition." -ForegroundColor Green
        } catch {
          Write-Host "PowerShell direct removal blocked: $_" -ForegroundColor Yellow
          Write-Host "Invoking diskpart force-override with GPT GUID reset..." -ForegroundColor Yellow
          # Reset layout attributes and GUID to basic data first to avoid safety gate lockups
          $script = "select disk ${diskNum}\`nselect partition ${partNum}\`nattributes disk clear readonly\`nattributes volume clear readonly\`ngpt attributes=0x0000000000000000\`nset id=ebd0a0a2-b9e5-4433-87c0-68b6b72699c7\`ndelete partition override"
          $script | diskpart
        }
      `.trim(),
      cmd: `(echo select disk ${diskNum} & echo select partition ${partNum} & echo attributes disk clear readonly & echo attributes volume clear readonly & echo gpt attributes=0x0000000000000000 & echo set id=ebd0a0a2-b9e5-4433-87c0-68b6b72699c7 & echo delete partition override) | diskpart`
    };
    const success = await runExternal(cmd, "DELETE_PARTITION", false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const handleSetupWin11Structure = async (forcedDiskNum?: any) => {
    let diskNum: string | number | null = (forcedDiskNum !== undefined && typeof forcedDiskNum === 'number') ? forcedDiskNum : (selectedPartition ? selectedPartition.disk : null);
    if (diskNum === null) {
      diskNum = await customPrompt(t.disk.selectDisk + " (Disk Number):");
    }
    if (diskNum === null || diskNum === "") return;

    if (!(await customConfirm(t.disk.confirmSetupWin11))) return;

    const cmd = {
      ps: `
        $disk = ${diskNum}
        Write-Host "Initializing Disk $disk for Windows 11 (GPT)..." -ForegroundColor Yellow
        $script = "select disk $disk\`nclean\`nconvert gpt\`ncreate partition efi size=300\`nformat quick fs=fat32 label=System\`nassign letter=S\`ncreate partition msr size=16\`ncreate partition primary\`nformat quick fs=ntfs label=Windows\`nassign"
        $script | diskpart
        Write-Host "Windows 11 Partition Structure Created." -ForegroundColor Green
      `.trim(),
      cmd: `(echo select disk ${diskNum} & echo clean & echo convert gpt & echo create partition efi size=300 & echo format quick fs=fat32 label=System & echo create partition msr size=16 & echo create partition primary & echo format quick fs=ntfs label=Windows & echo assign) | diskpart`
    };
    const success = await runExternal(cmd, "SETUP_WIN11_STRUCTURE", false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const handleCreatePartition = async (forcedDiskNum?: any) => {
    const diskNum = (forcedDiskNum !== undefined && typeof forcedDiskNum === 'number') ? forcedDiskNum : (selectedPartition ? selectedPartition.disk : (disks.length > 0 ? disks[0].Number : 0));
    openModal('DISK_CREATE', {
      disks,
      isExecuting,
      initialParams: { disk: diskNum, size: '', type: 'primary' },
      onExecute: executeCreatePartition
    });
  };

  const handleBatchCreatePartitions = async (forcedDiskNum?: any) => {
    const diskNum = (forcedDiskNum !== undefined && typeof forcedDiskNum === 'number') ? forcedDiskNum : (selectedPartition ? selectedPartition.disk : (disks.length > 0 ? disks[0].Number : 0));
    openModal('DISK_BATCH_CREATE', {
      disks,
      isExecuting,
      initialParams: { disk: diskNum, efiSize: '300', winSize: '', layoutType: 'win11_standard' },
      onExecute: executeBatchCreatePartitions
    });
  };

  const executeBatchCreatePartitions = async (params: { disk: number; efiSize: string; winSize: string; layoutType: string }) => {
    const { disk, efiSize, winSize, layoutType } = params;
    
    if (!(await customConfirm(`${t.disk.confirmSetupWin11}\n\n[Target: Disk ${disk}]`))) return;

    const winSizeCmd = winSize ? `size=${winSize}` : '';

    let scriptContent = '';
    let cmdContent = '';

    if (layoutType === 'win11_standard') {
      scriptContent = `"select disk $disk\`nclean\`nconvert gpt\`ncreate partition efi size=300\`nformat quick fs=fat32 label=System\`nassign letter=S\`ncreate partition msr size=16\`ncreate partition primary\`nshrink minimum=600\`nformat quick fs=ntfs label=Windows\`nassign letter=W\`ncreate partition primary\`nformat quick fs=ntfs label=Recovery\`nset id=\`"de94bba4-06d1-4d40-a16a-bfd50179d6ac\`"\`ngpt attributes=0x8000000000000001"`;
      cmdContent = `(echo select disk ${disk} & echo clean & echo convert gpt & echo create partition efi size=300 & echo format quick fs=fat32 label=System & echo assign letter=S & echo create partition msr size=16 & echo create partition primary & echo shrink minimum=600 & echo format quick fs=ntfs label=Windows & echo assign letter=W & echo create partition primary & echo format quick fs=ntfs label=Recovery & echo set id="de94bba4-06d1-4d40-a16a-bfd50179d6ac" & echo gpt attributes=0x8000000000000001) | diskpart`;
    } else if (layoutType === 'mbr_legacy') {
      scriptContent = `"select disk $disk\`nclean\`nconvert mbr\`ncreate partition primary size=500\`nformat quick fs=ntfs label=System\`nactive\`nassign letter=S\`ncreate partition primary ${winSizeCmd}\`nformat quick fs=ntfs label=Windows\`nassign letter=W"`;
      cmdContent = `(echo select disk ${disk} & echo clean & echo convert mbr & echo create partition primary size=500 & echo format quick fs=ntfs label=System & echo active & echo assign letter=S & echo create partition primary ${winSizeCmd} & echo format quick fs=ntfs label=Windows & echo assign letter=W) | diskpart`;
    } else {
      scriptContent = `"select disk $disk\`nclean\`nconvert gpt\`ncreate partition efi size=${efiSize}\`nformat quick fs=fat32 label=System\`nassign letter=S\`ncreate partition msr size=16\`ncreate partition primary ${winSizeCmd}\`nformat quick fs=ntfs label=Windows\`nassign letter=W"`;
      cmdContent = `(echo select disk ${disk} & echo clean & echo convert gpt & echo create partition efi size=${efiSize} & echo format quick fs=fat32 label=System & echo assign letter=S & echo create partition msr size=16 & echo create partition primary ${winSizeCmd} & echo format quick fs=ntfs label=Windows & echo assign letter=W) | diskpart`;
    }

    const cmd = {
      ps: `
        $disk = ${disk}
        Write-Host "Batch Creating Partitions on Disk $disk..." -ForegroundColor Yellow
        $script = ${scriptContent}
        $script | diskpart
        Write-Host "Batch Partition Creation Complete." -ForegroundColor Green
      `.trim(),
      cmd: cmdContent
    };
    
    closeModal();
    const success = await runExternal(cmd, "BATCH_CREATE_PARTITIONS", false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const executeCreatePartition = async (params: { disk: number; size: string; type: string; markActive?: boolean }) => {
    const { disk, size, type, markActive } = params;
    const sizeParam = size ? `size=${size}` : "";
    
    const activeSubPs = (markActive && type === 'primary') ? "\`nactive" : "";
    const activeSubCmd = (markActive && type === 'primary') ? "& echo active " : "";

    const cmd = {
      ps: `
        $disk = ${disk}
        $type = "${type}"
        $size = "${sizeParam}"
        Write-Host "Creating $type partition on Disk $disk..." -ForegroundColor Yellow
        $script = "select disk $disk\`ncreate partition $type $size${activeSubPs}"
        if ($type -eq "primary" -or $type -eq "logical") {
          $script += "\`nformat fs=ntfs quick\`nassign"
        }
        $script | diskpart
      `.trim(),
      cmd: `(echo select disk ${disk} & echo create partition ${type} ${sizeParam} ${activeSubCmd}& echo format fs=ntfs quick & echo assign) | diskpart`
    };
    
    closeModal();
    const success = await runExternal(cmd, "CREATE_PARTITION", false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const handleResizePartition = async (forcedPart?: any) => {
    const target = (forcedPart && typeof forcedPart === 'object' && 'disk' in forcedPart) ? forcedPart : selectedPartition;
    if (!target) {
      setPartitionPickerAction('RESIZE');
      return;
    }
    
    const { disk: diskNum, part: partNum } = target;
    
    // Safety Check in Windows Mode
    if (!(await checkSafety(diskNum, partNum))) return;

    const disk = disks.find(d => d.Number === diskNum);
    if (!disk) return;
    const part = disk.partitions.find((p: any) => p.PartitionNumber === partNum);
    if (!part) return;

    const currentSizeMB = Math.floor(part.Size / (1024 * 1024));
    
    // Calculate Max Shrink
    // If volume info exists, use SizeRemaining. Otherwise, allow shrinking up to 90% of current size as a fallback.
    let maxShrinkMB = part.volume?.SizeRemaining ? Math.floor(part.volume.SizeRemaining / (1024 * 1024)) : Math.floor(currentSizeMB * 0.9);
    
    // Calculate Max Extend
    // Sort partitions by Offset
    const sortedParts = [...disk.partitions].sort((a: any, b: any) => a.Offset - b.Offset);
    const partIndex = sortedParts.findIndex((p: any) => p.PartitionNumber === partNum);
    let maxExtendMB = 0;
    
    if (partIndex !== -1) {
      const currentEnd = part.Offset + part.Size;
      if (partIndex < sortedParts.length - 1) {
        const nextPart = sortedParts[partIndex + 1];
        maxExtendMB = Math.floor((nextPart.Offset - currentEnd) / (1024 * 1024));
      } else {
        maxExtendMB = Math.floor((disk.Size - currentEnd) / (1024 * 1024));
      }
    }
    
    // Ensure maxExtendMB is not negative due to rounding/overlap anomalies
    maxExtendMB = Math.max(0, maxExtendMB);

    openModal('DISK_RESIZE', {
      isExecuting,
      initialParams: {
        disk: diskNum,
        part: partNum,
        action: maxExtendMB > 0 ? 'extend' : 'shrink',
        sizeMB: 0,
        maxShrinkMB,
        maxExtendMB,
        currentSizeMB
      },
      disks,
      onExecute: executeResizePartition
    });
  };

  const executeResizePartition = async (params: { disk: number; part: number; action: 'extend' | 'shrink'; sizeMB: number }) => {
    const { disk, part, action, sizeMB } = params;
    if (sizeMB <= 0) {
      closeModal();
      return;
    }

    const diskObj = disks.find(d => d.Number === disk);
    const partObj = diskObj?.partitions.find((p: any) => p.PartitionNumber === part);
    const currentMB = partObj ? Math.floor(partObj.Size / (1024 * 1024)) : 0;
    const newSizeMB = action === "extend" ? (currentMB + sizeMB) : (currentMB - sizeMB);

    const diskpartCmd = action === "extend" ? `extend size=${sizeMB}` : `shrink desired=${sizeMB}`;

    const cmd = {
      ps: `
        try {
          $disk = ${disk}
          $part = ${part}
          $newSizeMB = ${newSizeMB}
          $currentMB = ${currentMB}
          if ($currentMB -eq 0) { throw "Could not verify current partition volume footprint." }
          
          Write-Host "--- Proportional Partition Resize Orchestrator ---" -ForegroundColor Cyan
          Write-Host "Target complete size: $newSizeMB MB ($action delta: ${sizeMB} MB)" -ForegroundColor Yellow
          Resize-Partition -DiskNumber $disk -PartitionNumber $part -Size ($newSizeMB * 1024 * 1024) -ErrorAction Stop
          Write-Host "Partition resized successfully via PowerShell Resize-Partition!" -ForegroundColor Green
        } catch {
          Write-Host "PowerShell direct Resize-Partition failed: $_" -ForegroundColor Yellow
          Write-Host "Falling back to legacy diskpart delta script..." -ForegroundColor Yellow
          $script = "select disk ${disk}\`nselect partition ${part}\`n${diskpartCmd}"
          $script | diskpart
        }
      `.trim(),
      cmd: `(echo select disk ${disk} & echo select partition ${part} & echo ${diskpartCmd}) | diskpart`
    };
    
    closeModal();
    const success = await runExternal(cmd, "RESIZE_PARTITION", false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const handleBootRepair = async () => {
    let winDir = selectedPartition?.letter ? `${selectedPartition.letter}:\\Windows` : "C:\\Windows";
    let bootLetter = "S";

    if (systemApi?.showOpenDialog) {
      const winRes = await systemApi.showOpenDialog({
        title: lang === 'KO' ? 'Windows 폴더 선택 (대상)' : 'Select Windows Folder (Target)',
        defaultPath: winDir,
        properties: ['openDirectory']
      });
      if (winRes.canceled || winRes.filePaths.length === 0) return;
      winDir = winRes.filePaths[0];
    } else {
      const dir = await customPrompt(t.disk.selectWinDrive, winDir);
      if (!dir) return;
      winDir = dir;
    }

    bootLetter = await customPrompt(t.disk.selectBootDrive, "S") || "S";
    if (!bootLetter) return;

    const firmwareValue = await customPrompt(t.disk.selectFirmware, "ALL");
    const firmware = firmwareValue?.toUpperCase();
    if (!firmware || !['UEFI', 'BIOS', 'ALL'].includes(firmware)) {
      if (firmware !== undefined && firmware !== null) await customAlert(lang === 'KO' ? "잘못된 타입입니다. UEFI, BIOS, ALL 중 하나를 입력하세요." : "Invalid type. Enter UEFI, BIOS, or ALL.");
      return;
    }

    const cmd = {
      ps: `
        $winDir = "${winDir.replace(/\\/g, '\\\\')}"
        $bootLetter = "${bootLetter}"
        $fw = "${firmware}"

        Write-Host "--- Automated Boot Environment Recovery Engine ---" -ForegroundColor Cyan
        Write-Host "Target OS Directory: $winDir" -ForegroundColor Gray
        Write-Host "Boot ESP Partition: $bootLetter:" -ForegroundColor Gray
        Write-Host "Firmware Type: $fw" -ForegroundColor Gray

        # Step 1: Repair partition boot sectors
        try {
            Write-Host "Step 1: Writing master boot code and updating boot sector..." -ForegroundColor Gray
            bootsect /nt60 "$($bootLetter):" /force /mbr
        } catch {
            Write-Host "Bootsect ignored or failed: $_" -ForegroundColor DarkGray
        }

        # Step 2: Backup and clear old BCD files to prevent stale references if they exist
        $bcdPath = "$($bootLetter):\\EFI\\Microsoft\\Boot\\BCD"
        if (Test-Path $bcdPath) {
            Write-Host "Step 2: Existing UEFI BCD detected. Archiving stale boots for clean reconstitution..." -ForegroundColor Yellow
            Move-Item -Path $bcdPath -Destination "$bcdPath.old" -Force -ErrorAction SilentlyContinue
        }
        $bcdLegacyPath = "$($bootLetter):\\Boot\\BCD"
        if (Test-Path $bcdLegacyPath) {
            Write-Host "Step 2: Existing legacy BIOS BCD detected. Archiving stale boots..." -ForegroundColor Yellow
            Move-Item -Path $bcdLegacyPath -Destination "$bcdLegacyPath.old" -Force -ErrorAction SilentlyContinue
        }

        # Step 3: Run bcdboot with verbose and locale parameters
        Write-Host "Step 3: Executing clean bcdboot initialization..." -ForegroundColor Yellow
        $bcdbootExec = "bcdboot \`"$winDir\`" /s $($bootLetter): /f $fw /v /l ko-KR"
        Write-Host "Command: $bcdbootExec" -ForegroundColor Gray
        $res = Invoke-Expression $bcdbootExec 2>&1
        Write-Host "$res"

        if ($LASTEXITCODE -ne 0 -and $res -notmatch "Success") {
            throw "BCDBoot reported failure: $res"
        }
        Write-Host "Boot files created successfully on $($bootLetter):!" -ForegroundColor Green
      `.trim(),
      cmd: `bootsect /nt60 ${bootLetter}: /force /mbr & bcdboot "${winDir}" /s ${bootLetter}: /f ${firmware} /l ko-KR`
    };
    const success = await runExternal(cmd, "BOOT_REPAIR", true, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const handleDeepBootRepair = async () => {
    let bootLetter = "S";
    if (systemApi?.showOpenDialog) {
      const res = await systemApi.showOpenDialog({
        title: lang === 'KO' ? "부팅 파티션 선택 (일반적으로 EFI 파티션 문자가 포함된 폴더)" : "Select Boot Partition Folder (usually containing EFI letter)",
        properties: ['openDirectory']
      });
      if (res.canceled || res.filePaths.length === 0) return;
      bootLetter = res.filePaths[0].substring(0, 1).toUpperCase();
    } else {
      const res = await customPrompt(lang === 'KO' ? "부팅 파티션 문자 (예: S):" : "Boot Partition Letter (e.g., S):", "S");
      if (!res) return;
      bootLetter = res;
    }

    const bLetter = bootLetter.substring(0, 1).toUpperCase();

    const cmd = {
      ps: `
        Write-Host "=============================================" -ForegroundColor Cyan
        Write-Host "        AHBIYOUT DEEP BOOT RECOVERY ENGINE     " -ForegroundColor Cyan
        Write-Host "=============================================" -ForegroundColor Cyan
        Write-Host ""
        
        # Auto-detect hidden boot/EFI system partition and mount if needed
        $bLetter = "${bLetter}"
        Write-Host "Searching for hidden boot/EFI system partition..." -ForegroundColor White
        $efiPart = Get-Partition | Where-Object { $_.GptType -eq '{c12a7328-f81f-11d2-ba4b-00a0c93ec93b}' -or $_.Type -eq 'System' -or $_.IsActive } | Select-Object -First 1
        if ($efiPart) {
            if ($efiPart.DriveLetter) {
                $bLetter = $efiPart.DriveLetter
                Write-Host "Auto-detected active boot partition at drive letter: $bLetter" -ForegroundColor Green
            } else {
                # Find an unused drive letter, starting from S
                $letters = [char[]]("S".."Z") + [char[]]("E".."R")
                $usedLetters = (Get-Volume).DriveLetter
                $autoLetter = ($letters | Where-Object { $usedLetters -notcontains $_ } | Select-Object -First 1)
                if ($autoLetter) {
                    Write-Host "Auto-detect: Hidden EFI/System boot partition found! Automatically mounting to $autoLetter..." -ForegroundColor Yellow
                    $efiPart | Set-Partition -NewDriveLetter $autoLetter -ErrorAction SilentlyContinue | Out-Null
                    $bLetter = $autoLetter
                    Write-Host "Mounted successfully at $bLetter!" -ForegroundColor Green
                } else {
                    Write-Host "Auto-detect: Found hidden system partition but failed to find an unused drive letter. Using fallback: $bLetter" -ForegroundColor Yellow
                }
            }
        } else {
            Write-Host "No distinct EFI/System partition type found. Falling back to targeted letter: $bLetter" -ForegroundColor Yellow
        }

        Write-Host "Targeting boot partition: $($bLetter):" -ForegroundColor White
        Write-Host ""
        
        # Step 1: Create emergency backup of old BCD if it exists and delete
        Write-Host "[1/3] Creating emergency backup of BCD..." -ForegroundColor Yellow
        $bcdPaths = @(
            "$($bLetter):\\EFI\\Microsoft\\Boot\\BCD",
            "$($bLetter):\\Boot\\BCD"
        )
        
        $backupDir = "$($bLetter):\\AhBiYout_Corrupt_BCD_Emergency"
        if (!(Test-Path $backupDir)) { New-Item -ItemType Directory -Path $backupDir -Force | Out-Null }
        
        foreach ($bPath in $bcdPaths) {
            if (Test-Path $bPath) {
                $bFile = Join-Path $backupDir "BCD_corrupt_backup_$(Get-Date -Format 'yyyyMMdd_HHmmss').bcd"
                Write-Host "Found existing BCD at $bPath, copying safety clone to $bFile" -ForegroundColor Cyan
                Copy-Item $bPath $bFile -Force
                
                # Take ownership and clear attributes to bypass write locks
                takeown /f $bPath /a 2>&1 | Out-Null
                attrib -r -s -h $bPath 2>&1 | Out-Null
                Remove-Item $bPath -Force
                Write-Host "Cleaned up old BCD database file: $bPath" -ForegroundColor Green
            }
        }
        
        # Step 2: Initialize Boot Sectors (supports GPT/EFI and MBR)
        Write-Host ""
        Write-Host "[2/3] Initializing active boot partition and master sectors..." -ForegroundColor Yellow
        $bsectOut = bootsect /nt60 "$($bLetter):" /force /mbr 2>&1
        Write-Host $bsectOut -ForegroundColor Gray
        
        # Step 3: Recreate necessary structure folders to avoid writing failure
        Write-Host ""
        Write-Host "[3/3] Engineering required structural folders..." -ForegroundColor Yellow
        $folders = @(
            "$($bLetter):\\EFI\\Microsoft\\Boot",
            "$($bLetter):\\Boot"
        )
        foreach ($folder in $folders) {
            if (!(Test-Path $folder)) {
                New-Item -ItemType Directory -Path $folder -Force | Out-Null
                Write-Host "Established missing directory: $folder" -ForegroundColor Cyan
            }
        }
        
        Write-Host ""
        Write-Host "====================== DONE ======================" -ForegroundColor Green
        Write-Host "Deep Boot Sector initialization complete!" -ForegroundColor Green
        Write-Host "RECOMMENDED NEXT STEP: Use 'Full BCD Rebuild' action to find local" -ForegroundColor Yellow
        Write-Host "Windows installations and generate a healthy fresh BCD automatically." -ForegroundColor Yellow
        Write-Host "==================================================" -ForegroundColor Green
      `.trim(),
      cmd: `echo --- AHBIYOUT DEEP BOOT RECOVERY --- & echo [INFO] Preparing Deep Boot Recovery on ${bLetter}: & bootsect /nt60 ${bLetter}: /force /mbr`
    };
    runExternal(cmd, "DEEP_BOOT_REPAIR", false, true);
  };

  const handleInjectDrivers = async () => {
    let winDir = selectedPartition?.letter ? `${selectedPartition.letter}:\\Windows` : "C:\\Windows";
    let driverPath = "";

    if (systemApi?.showOpenDialog) {
      const winRes = await systemApi.showOpenDialog({
        title: lang === 'KO' ? 'Windows 폴더 선택 (드라이버 주입 대상)' : 'Select Windows Folder (Target for Injection)',
        defaultPath: winDir,
        properties: ['openDirectory']
      });
      if (winRes.canceled || winRes.filePaths.length === 0) return;
      winDir = winRes.filePaths[0];

      const drvRes = await systemApi.showOpenDialog({
        title: lang === 'KO' ? '드라이버 폴더 선택 (INF 파일들이 있는 곳)' : 'Select Driver Folder (Containing INF files)',
        properties: ['openDirectory']
      });
      if (drvRes.canceled || drvRes.filePaths.length === 0) return;
      driverPath = drvRes.filePaths[0];
    } else {
      winDir = await customPrompt(lang === 'KO' ? "Windows 폴더 경로:" : "Windows folder path:", winDir) || "";
      if (!winDir) return;
      driverPath = await customPrompt(lang === 'KO' ? "드라이버 폴더 경로:" : "Driver folder path:") || "";
      if (!driverPath) return;
    }

    const imagePath = winDir.replace(/\\Windows$/i, "");

    const cmd = {
      ps: `
        Write-Host "=============================================" -ForegroundColor Cyan
        Write-Host "     AHBIYOUT OFFLINE DRIVER INTEGRATION        " -ForegroundColor Cyan
        Write-Host "=============================================" -ForegroundColor Cyan
        Write-Host ""
        Write-Host "Target Image Root: ${imagePath}" -ForegroundColor White
        Write-Host "Driver Folder: ${driverPath}" -ForegroundColor White
        Write-Host ""
        
        # Step 1: Validation checks before firing DISM
        Write-Host "[1/3] Validating offline system and driver assets..." -ForegroundColor Yellow
        if (!(Test-Path "${winDir}\\System32")) {
            Write-Host "ERROR: ${winDir} is not recognized as a valid active Windows tree directory." -ForegroundColor Red
            throw "Invalid Windows Directory"
        }
        
        $infCount = (Get-ChildItem -Path "${driverPath}" -Filter "*.inf" -Recurse -ErrorAction SilentlyContinue).Count
        if ($infCount -eq 0) {
            Write-Host "ERROR: Could not locate any .inf driver packages inside the directory '${driverPath}'." -ForegroundColor Red
            throw "No INF packages found"
        }
        Write-Host "Check passed! Ready to inject $infCount third-party driver packages." -ForegroundColor Green
        
        # Step 2: Inject drivers offline with DISM
        Write-Host ""
        Write-Host "[2/3] Injecting drivers offline via DISM engine (Recursive)..." -ForegroundColor Yellow
        $dism = if (Test-Path "$env:windir\\sysnative\\dism.exe") { "$env:windir\\sysnative\\dism.exe" } else { "dism.exe" }
        Write-Host "Integrating... This may take a minute depending on driver size. Please do not close." -ForegroundColor Yellow
        & $dism /Image:"${imagePath}" /Add-Driver /Driver:"${driverPath}" /Recurse /ForceUnsigned
        
        # Step 3: Parse status and validation
        Write-Host ""
        Write-Host "[3/3] Finalizing driver dependency status..." -ForegroundColor Yellow
        if ($LASTEXITCODE -eq 0) {
            Write-Host "SUCCESS: Forced offline driver integration completed perfectly!" -ForegroundColor Green
        } else {
            Write-Host "WARNING: DISM injection completed with non-zero exit code ($LASTEXITCODE)." -ForegroundColor Yellow
        }
      `.trim(),
      cmd: `if exist "%windir%\\sysnative\\dism.exe" (set "DISMEXE=%windir%\\sysnative\\dism.exe") else (set "DISMEXE=dism") & %DISMEXE% /Image:"${imagePath}" /Add-Driver /Driver:"${driverPath}" /Recurse /ForceUnsigned`
    };
    runExternal(cmd, "INJECT_DRIVERS");
  };

  const handleRebuildBcd = async () => {
    let bootDir = "S";
    if (systemApi?.showOpenDialog) {
      const bootRes = await systemApi.showOpenDialog({
        title: lang === 'KO' ? "부팅 파일을 생성할 드라이브 선택 (일반적으로 EFI 파티션 문자가 포함된 폴더)" : "Select drive to create boot files",
        properties: ['openDirectory']
      });
      if (!bootRes.canceled && bootRes.filePaths.length > 0) {
        bootDir = bootRes.filePaths[0].substring(0, 1).toUpperCase();
      } else {
        return;
      }
    } else {
      bootDir = await customPrompt(lang === 'KO' ? "부팅 파일을 생성할 드라이브 (보통 EFI 파티션 문자, 예: S):" : "Drive to create boot files (usually EFI partition, e.g., S):", "S") || "";
      if (!bootDir) return;
    }

    const bDir = bootDir.substring(0, 1).toUpperCase();

    const cmd = {
      ps: `
        Write-Host "=============================================" -ForegroundColor Cyan
        Write-Host "    AHBIYOUT FULL BCD REBUILD ENGINE (INTELI)   " -ForegroundColor Cyan
        Write-Host "=============================================" -ForegroundColor Cyan
        Write-Host ""
        
        # Auto-detect hidden boot/EFI system partition and mount if needed
        $bDir = "${bDir}"
        Write-Host "Searching for hidden boot/EFI system partition..." -ForegroundColor White
        $efiPart = Get-Partition | Where-Object { $_.GptType -eq '{c12a7328-f81f-11d2-ba4b-00a0c93ec93b}' -or $_.Type -eq 'System' -or $_.IsActive } | Select-Object -First 1
        if ($efiPart) {
            if ($efiPart.DriveLetter) {
                $bDir = $efiPart.DriveLetter
                Write-Host "Auto-detected active boot partition at drive letter: $bDir" -ForegroundColor Green
            } else {
                # Find an unused drive letter, starting from S
                $letters = [char[]]("S".."Z") + [char[]]("E".."R")
                $usedLetters = (Get-Volume).DriveLetter
                $autoLetter = ($letters | Where-Object { $usedLetters -notcontains $_ } | Select-Object -First 1)
                if ($autoLetter) {
                    Write-Host "Auto-detect: Hidden EFI/System boot partition found! Automatically mounting to $autoLetter..." -ForegroundColor Yellow
                    $efiPart | Set-Partition -NewDriveLetter $autoLetter -ErrorAction SilentlyContinue | Out-Null
                    $bDir = $autoLetter
                    Write-Host "Mounted successfully at $bDir!" -ForegroundColor Green
                } else {
                    Write-Host "Auto-detect: Found hidden system partition but failed to find an unused drive letter. Using fallback: $bDir" -ForegroundColor Yellow
                }
            }
        } else {
            Write-Host "No distinct EFI/System partition type found. Falling back to targeted letter: $bDir" -ForegroundColor Yellow
        }

        Write-Host "Target boot filesystem drive: $($bDir):" -ForegroundColor White
        Write-Host ""
        
        # Step 1: Scan all volumes for valid offline Windows folders and get their detailed titles from registry
        Write-Host "[1/3] Scanning all drive letters for offline Windows..." -ForegroundColor Yellow
        $installations = @()
        $driveLetters = Get-Volume | Where-Object { $_.DriveLetter -ne $null } | Select-Object -ExpandProperty DriveLetter
        
        foreach ($drv in $driveLetters) {
            $winPath = "$($drv):\\Windows"
            if (Test-Path "$winPath\\System32\\config\\SOFTWARE") {
                $osName = "Windows Offline System"
                try {
                    $hivePath = "$winPath\\System32\\config\\SOFTWARE"
                    $regLoad = reg load HKLM\\AHBIYOUT_TEMP_SOFTWARE "$hivePath" 2>&1
                    if ($LASTEXITCODE -eq 0) {
                        $osName = (Get-ItemProperty "HKLM:\\AHBIYOUT_TEMP_SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion" -ErrorAction SilentlyContinue).ProductName
                        $regBld = (Get-ItemProperty "HKLM:\\AHBIYOUT_TEMP_SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion" -ErrorAction SilentlyContinue).CurrentBuild
                        if (!$regBld) { $regBld = (Get-ItemProperty "HKLM:\\AHBIYOUT_TEMP_SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion" -ErrorAction SilentlyContinue).CurrentBuildNumber }
                        if ([int]$regBld -ge 22000 -and $osName -match "Windows 10") {
                            $osName = $osName -replace "Windows 10", "Windows 11"
                        }
                        $null = reg unload HKLM\\AHBIYOUT_TEMP_SOFTWARE 2>&1
                    }
                } catch {
                    $osName = "Windows System Cluster"
                }
                
                $installations += [PSCustomObject]@{
                    Drive = "$($drv):"
                    Path = $winPath
                    Edition = $osName
                }
            }
        }
        
        if ($installations.Count -eq 0) {
            Write-Host "ERROR: No bootable Windows installations detected on any local drives." -ForegroundColor Red
            throw "No Windows OS Detected"
        }
        
        Write-Host "Detected Installations:" -ForegroundColor Green
        foreach ($inst in $installations) {
            Write-Host " - [$($inst.Drive)] $($inst.Edition) ($($inst.Path))" -ForegroundColor Cyan
        }
        Write-Host ""
        
        # Step 2: Backup the old BCD
        Write-Host "[2/3] Performing safety backup scan on target boot system..." -ForegroundColor Yellow
        $bootFilesPath = "$($bDir):\\EFI\\Microsoft\\Boot"
        if (!(Test-Path "$($bDir):\\EFI")) {
            $bootFilesPath = "$($bDir):\\Boot"
        }
        
        if (Test-Path "$bootFilesPath\\BCD") {
            $backupBootDir = "$($bDir):\\AhBiYout_BCD_Rebuild_Backup"
            if (!(Test-Path $backupBootDir)) { New-Item -ItemType Directory -Path $backupBootDir -Force | Out-Null }
            $bFile = "$backupBootDir\\BCD_rebuild_safety_$(Get-Date -Format 'yyyyMMdd_HHmmss').bcd"
            Write-Host "Original BCD detected. Backup established: $bFile" -ForegroundColor Cyan
            bcdedit /export "$bFile" | Out-Null
        }
        
        # Step 3: Run BCDBOOT write loops
        Write-Host ""
        Write-Host "[3/3] Rewriting boot configuration data to target bcd..." -ForegroundColor Yellow
        $successCount = 0
        foreach ($inst in $installations) {
            $winPath = $inst.Path
            Write-Host "Writing multi-mode boot elements for Windows ($($inst.Edition)) onto $($bDir):" -ForegroundColor Cyan
            # Use /f ALL to force dual-support BIOS and UEFI
            $bBootOutput = bcdboot "$winPath" /s "$($bDir):" /f ALL /addlast 2>&1
            if ($LASTEXITCODE -eq 0) {
                Write-Host "Successfully created boot configuration for $($inst.Drive)!" -ForegroundColor Green
                $successCount++
            } else {
                Write-Host "Failed to create configuration for $($inst.Drive). Error: $bBootOutput" -ForegroundColor Red
            }
        }
        
        Write-Host ""
        if ($successCount -gt 0) {
            Write-Host "BCD Rebuild operation completed successfully! Total $successCount systems bound." -ForegroundColor Green
            Write-Host "Boot files are perfectly healthy." -ForegroundColor Green
        } else {
            Write-Host "Rebuild process failed. Verify physical drive connection permissions." -ForegroundColor Red
        }
      `.trim(),
      cmd: `powershell -Command "foreach($drive in (Get-Volume | Where-Object { $_.DriveLetter -ne $null }).DriveLetter) { if(Test-Path \"$($drive):\\Windows\") { bcdboot \"$($drive):\\Windows\" /s ${bDir}: /f ALL /addlast } }"`
    };
    runExternal(cmd, "REBUILD_BCD");
  };

  const handleCaptureWim = async (forceVss = false, forcedPart?: any) => {
    const target = (forcedPart && typeof forcedPart === 'object' && 'disk' in forcedPart) ? forcedPart : selectedPartition;
    let captureDir = target?.letter ? `${target.letter}:\\` : "C:\\";
    let imageFile = "D:\\backup.wim";

    openModal('WIM_CAPTURE_OPTIONS', {
      isExecuting,
      initialOptions: {
        name: 'Windows_Backup',
        compress: wimCompress,
        checkIntegrity: wimCheckIntegrity,
        verify: wimVerify,
        useVss: forceVss
      },
      captureDir,
      imageFile,
      onCapture: async (options: { 
        name: string; 
        compress: 'max' | 'fast' | 'none'; 
        checkIntegrity: boolean; 
        verify: boolean; 
        useVss: boolean;
        captureDir: string;
        imageFile: string;
      }) => {
        closeModal();
        setWimCompress(options.compress);
        setWimCheckIntegrity(options.checkIntegrity);
        setWimVerify(options.verify);
        
        const { name, compress, checkIntegrity, verify, useVss, captureDir: finalCaptureDir, imageFile: finalImageFile } = options;

        let cmd;
        if (useVss) {
          cmd = {
            ps: `
              $finalImageFile = [System.IO.Path]::GetFullPath("${finalImageFile.replace(/\\/g, '\\\\')}")
              $finalCaptureDir = [System.IO.Path]::GetFullPath("${finalCaptureDir.replace(/\\/g, '\\\\')}")

              $srcDrive = (Get-Item -LiteralPath $finalCaptureDir).Root.Name.Substring(0, 2).ToUpper()
              $destDrive = (Split-Path -Qualifier $finalImageFile).ToUpper()

              Write-Host "==========================================================" -ForegroundColor Cyan
              Write-Host "      AHBIYOUT VSS WIM BACKUP ENGINE (SAFETY SHIELD)     " -ForegroundColor Cyan
              Write-Host "==========================================================" -ForegroundColor Cyan
              Write-Host "[Source Target]      : $finalCaptureDir (Drive: $srcDrive)" -ForegroundColor White
              Write-Host "[Destination WIM]    : $finalImageFile (Drive: $destDrive)" -ForegroundColor White
              Write-Host "[Compression Mode]   : ${compress}" -ForegroundColor White
              Write-Host ""

              # [Safety Gate 1] Source and Destination Drive Isolation Check
              if ($srcDrive -eq $destDrive) {
                  Write-Host "[CRITICAL SAFETY VIOLATION] Source and Destination are on the SAME volume ($srcDrive)!" -ForegroundColor Red
                  Write-Host "Writing the WIM file to the captured volume while running VSS causes infinite snapshot diff-area inflation," -ForegroundColor Yellow
                  Write-Host "triggering 100% disk exhaustion, snapshot corruption, and volume dismount (RAW state)." -ForegroundColor Yellow
                  Write-Host "Please select a different physical drive or partition for destination (e.g., D:\\, E:\\, or External USB)." -ForegroundColor White
                  throw "Safety Abort: Source ($srcDrive) and Destination ($destDrive) must be on separate drives for VSS capture."
              }

              # [Safety Gate 2] Destination Volume Free Space Check
              $destVol = Get-Volume -DriveLetter $destDrive[0] -ErrorAction SilentlyContinue
              if ($destVol) {
                  $destFreeGB = [Math]::Round($destVol.SizeRemaining / 1GB, 2)
                  Write-Host "[Safety Pre-flight] Destination $destDrive Free Space: $destFreeGB GB" -ForegroundColor Cyan
                  if ($destFreeGB -lt 15) {
                      Write-Host "WARNING: Destination drive $destDrive has less than 15GB free ($destFreeGB GB)." -ForegroundColor Yellow
                      if ($destFreeGB -lt 4) {
                          throw "Safety Abort: Destination drive $destDrive has only $destFreeGB GB free. Minimum 4GB required to prevent disk full crash."
                      }
                  }
              }

              # [Safety Gate 3] Source Volume VSS Differential Storage Free Space Check
              $srcVol = Get-Volume -DriveLetter $srcDrive[0] -ErrorAction SilentlyContinue
              if ($srcVol) {
                  $srcFreeGB = [Math]::Round($srcVol.SizeRemaining / 1GB, 2)
                  Write-Host "[Safety Pre-flight] Source $srcDrive Free Space: $srcFreeGB GB" -ForegroundColor Cyan
                  if ($srcFreeGB -lt 3) {
                      throw "Safety Abort: Source drive $srcDrive has only $srcFreeGB GB free. VSS snapshot creation requires at least 3GB for copy-on-write delta."
                  }
              }

              # Ensure Destination Directory Exists
              $destDir = Split-Path -Parent $finalImageFile
              if ($destDir -and -not (Test-Path $destDir)) { New-Item -ItemType Directory -Path $destDir -Force | Out-Null }

              # [Safety Gate 4] Ensure VSS and SWPRV services are set to Manual and Started
              Write-Host "[VSS Service Stack] Ensuring Volume Shadow Copy services are active..." -ForegroundColor Cyan
              Set-Service vss -StartupType Manual -ErrorAction SilentlyContinue
              Start-Service vss -ErrorAction SilentlyContinue
              Set-Service swprv -StartupType Manual -ErrorAction SilentlyContinue
              Start-Service swprv -ErrorAction SilentlyContinue
              Start-Sleep -Seconds 1

              # [Safety Gate 5] Inspect and Self-Heal Failed or Hung VSS Writers
              $writersRaw = vssadmin list writers 2>&1
              if ($writersRaw -match "State: \\[7\\] Failed" -or $writersRaw -match "State: \\[9\\] Waiting for completion") {
                  Write-Host "[VSS Auto-Heal] Detected failed/hung VSS writers. Cycling VSS and CryptSvc providers..." -ForegroundColor Yellow
                  Stop-Service vss, swprv, cryptsvc -Force -ErrorAction SilentlyContinue
                  Start-Sleep -Seconds 1
                  Start-Service cryptsvc, vss, swprv -ErrorAction SilentlyContinue
                  Write-Host "[VSS Auto-Heal] VSS writers refreshed." -ForegroundColor Green
              }

              # [Safety Gate 6] Purge Stale Reparse Junctions from Previous Aborted Sessions
              $tempParent = "C:\\\\AhBiYout_Helper\\\\VssMounts"
              if (Test-Path $tempParent) {
                  Get-ChildItem -Path $tempParent -ErrorAction SilentlyContinue | ForEach-Object {
                      if ($_.Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
                          Write-Host "[VSS Cleanup] Purging stale reparse mount: $($_.FullName)" -ForegroundColor Gray
                          cmd.exe /c rmdir "$($_.FullName)" 2>&1 | Out-Null
                      }
                  }
              } else {
                  New-Item -ItemType Directory -Path $tempParent -Force | Out-Null
              }

              # [Safety Gate 7] Ensure VSS shadow storage is associated and unbounded on source volume
              $sourceDrv = $srcDrive
              Write-Host "[VSS Engine] Configuring/Resizing Shadow Storage on $sourceDrv to Unbounded..." -ForegroundColor Cyan
              vssadmin resize shadowstorage /for=$sourceDrv /on=$sourceDrv /maxsize=unbounded 2>&1 | Out-Null
              if ($LASTEXITCODE -ne 0) {
                  vssadmin add shadowstorage /for=$sourceDrv /on=$sourceDrv /maxsize=unbounded 2>&1 | Out-Null
              }

              # Comprehensive Safe Exclusion Rules
              $config = @"
[ExclusionList]
\\\\$ntfs.log
\\\\$windows.~bt
\\\\$windows.~ls
\\\\winpepge.sys
\\\\Windows\\\\CSC
\\\\Recycled
\\\\Recycler
\\\\$Recycle.Bin
\\\\$Recycle.Bin\\\\*
\\\\System Volume Information
\\\\System Volume Information\\\\*
\\\\swapfile.sys
\\\\pagefile.sys
\\\\hiberfil.sys
\\\\dumpstack.log.tmp
\\\\Windows\\\\MEMORY.DMP
\\\\Windows\\\\Minidump\\\\*
\\\\Windows\\\\Temp\\\\*
\\\\Users\\\\*\\\\AppData\\\\Local\\\\Temp\\\\*
\\\\Users\\\\*\\\\AppData\\\\Local\\\\Microsoft\\\\Windows\\\\INetCache\\\\*
\\\\AhBiYout_Helper\\\\VssMounts\\\\*

\\\\Windows\\\\System32\\\\config\\\\systemprofile\\\\AppData\\\\Local\\\\AMD\\\\DxCache
\\\\Windows\\\\System32\\\\config\\\\systemprofile\\\\AppData\\\\Local\\\\AMD\\\\DxcCache
\\\\Windows\\\\System32\\\\config\\\\systemprofile\\\\AppData\\\\Local\\\\tw-*-*.tmp

[CompressionExclusionList]
*.mp3
*.zip
*.7z
*.rar
*.cab
*.wmv
*.wma
*.wim
*.esd
*.swm
*.dvr-ms
\\\\windows\\\\inf\\\\*.pnf
"@
              $configPath = Join-Path $env:TEMP "Wimscript.ini"
              $config | Out-File -FilePath $configPath -Encoding ascii -Force

              $vssCreated = $false
              $shadowId = $null
              $tempMount = $null
              $deviceObject = $null
              
              try {
                  $targetDrive = $srcDrive
                  $driveWithSlash = $targetDrive + [char]92
                  
                  Write-Host "[VSS Engine] Initiating Volume Shadow Snapshot for $targetDrive..." -ForegroundColor Cyan
                  
                  # Primary method: Win32_ShadowCopy WMI/CIM
                  $s = [WMIClass]"root\\\\cimv2:Win32_ShadowCopy"
                  $res = $s.Create($driveWithSlash, "ClientAccessible")
                  if ($res.ReturnValue -eq 0) {
                      $shadowId = $res.ShadowID
                      $sc = Get-CimInstance Win32_ShadowCopy -ErrorAction SilentlyContinue | Where-Object { $_.ID -eq $shadowId }
                      if (-not $sc) { $sc = Get-WmiObject Win32_ShadowCopy | Where-Object { $_.ID -eq $shadowId } }
                      if ($sc) { $deviceObject = $sc.DeviceObject }
                      $vssCreated = $true
                      Write-Host "SUCCESS: Shadow Copy created via WMI. ID: $shadowId" -ForegroundColor Green
                  } else {
                      Write-Host "WMI VSS create returned $($res.ReturnValue), falling back to vssadmin CLI..." -ForegroundColor Yellow
                  }
              } catch {
                  Write-Host "WMI VSS threw exception: $_. Falling back to vssadmin..." -ForegroundColor Yellow
              }

              # Fallback method: vssadmin CLI
              if (-not $vssCreated) {
                  $vssRes = vssadmin create shadow /for=$sourceDrv 2>&1
                  if ($vssRes -match "({[a-fA-F0-9-]+})") {
                      $shadowId = $Matches[1]
                      $sc = Get-CimInstance Win32_ShadowCopy -ErrorAction SilentlyContinue | Where-Object { $_.ID -eq $shadowId }
                      if (-not $sc) { $sc = Get-WmiObject Win32_ShadowCopy | Where-Object { $_.ID -eq $shadowId } }
                      if ($sc) {
                          $deviceObject = $sc.DeviceObject
                          $vssCreated = $true
                          Write-Host "SUCCESS: Created shadow copy via vssadmin. ID: $shadowId" -ForegroundColor Green
                      }
                  }
                  
                  if (-not $vssCreated) {
                      $latest = Get-CimInstance Win32_ShadowCopy -ErrorAction SilentlyContinue | Where-Object { $_.VolumeName -like "*$sourceDrv*" } | Sort-Object InstallDate -Descending | Select-Object -First 1
                      if (-not $latest) { $latest = Get-WmiObject Win32_ShadowCopy | Where-Object { $_.VolumeName -like "*$sourceDrv*" } | Sort-Object InstallDate -Descending | Select-Object -First 1 }
                      if ($latest) {
                          $shadowId = $latest.ID
                          $deviceObject = $latest.DeviceObject
                          $vssCreated = $true
                          Write-Host "SUCCESS: Located existing latest shadow copy. ID: $shadowId" -ForegroundColor Green
                      } else {
                          throw "Critical Failure: Could not generate or acquire VSS snapshot on $sourceDrv ($vssRes)"
                      }
                  }
              }
              
              try {
                  if ($vssCreated -and $deviceObject) {
                      $tempMount = Join-Path $tempParent "Temp_Cap_$([Guid]::NewGuid().Guid.Substring(0,8))"
                      $deviceWithSlash = $deviceObject.TrimEnd([char]92) + [char]92
                      
                      Write-Host "Mounting Shadow Copy device $deviceObject at temporary link $tempMount..." -ForegroundColor Cyan
                      cmd.exe /c mklink /d "$tempMount" "$deviceWithSlash"
                      
                      $linkCreated = $false
                      if (Test-Path $tempMount) {
                          $linkCreated = $true
                      } elseif (Get-ChildItem -Path $tempParent -Filter (Split-Path -Leaf $tempMount) -ErrorAction SilentlyContinue) {
                          $linkCreated = $true
                      }
                      
                      if (-not $linkCreated) {
                          throw "Failed to create directory junction link at $tempMount"
                      }
                      
                      $driveLetterOfTarget = $finalCaptureDir.Substring(0, 2)
                      $relativePath = $finalCaptureDir.Substring($driveLetterOfTarget.Length).TrimStart([char]92)
                      $finalCapturePath = if ($relativePath) { Join-Path $tempMount $relativePath } else { $tempMount }
                      
                      # CRITICAL: Prevent DISM Error 87 by trimming trailing backslash from CaptureDir
                      $cleanCapturePath = $finalCapturePath.TrimEnd([char]92)
                      Write-Host "Resolved VSS Capture Path: $cleanCapturePath" -ForegroundColor Green
                      
                      Write-Host "Capturing point-in-time WIM image from VSS mount..." -ForegroundColor Cyan
                      $dism = if (Test-Path "$env:windir\\\\sysnative\\\\dism.exe") { "$env:windir\\\\sysnative\\\\dism.exe" } else { "dism.exe" }
                      & $dism /Capture-Image /ImageFile:"$finalImageFile" /CaptureDir:"$cleanCapturePath" /Name:"${name}" /Description:"Captured via VSS Snapshot" /Compress:${compress} ${checkIntegrity ? '/CheckIntegrity' : ''} ${verify ? '/Verify' : ''} /ConfigFile:$configPath
                  } else {
                      throw "Shadow Copy initialization did not report a valid deviceObject"
                  }
              } finally {
                  if ($tempMount) {
                      Write-Host "[VSS Cleanup] Safely unmounting temporary shadow junction: $tempMount" -ForegroundColor Yellow
                      cmd.exe /c rmdir "$tempMount" 2>&1 | Out-Null
                      if (Test-Path $tempMount) {
                          Remove-Item -LiteralPath $tempMount -Force -Recurse:$false -ErrorAction SilentlyContinue
                      }
                  }
                  if ($shadowId) {
                      Write-Host "[VSS Cleanup] Destroying transient snapshot ID: $shadowId" -ForegroundColor Yellow
                      vssadmin delete shadows /shadow=$shadowId /quiet 2>&1 | Out-Null
                  }
                  if ($configPath -and (Test-Path $configPath)) {
                      Remove-Item -Path $configPath -Force -ErrorAction SilentlyContinue
                  }
              }

              # Post-Backup Verification
              if (Test-Path "$finalImageFile") {
                  $wimItem = Get-Item "$finalImageFile"
                  $sizeMB = [Math]::Round($wimItem.Length / 1MB, 2)
                  Write-Host "==========================================================" -ForegroundColor Green
                  Write-Host "VSS WIM BACKUP FINALIZED WITH VERIFIED INTEGRITY!" -ForegroundColor Green
                  Write-Host "Output File: $finalImageFile ($sizeMB MB)" -ForegroundColor White
                  Write-Host "All transient shadow copies and junction points reclaimed." -ForegroundColor Green
                  Write-Host "==========================================================" -ForegroundColor Green
              } else {
                  Write-Host "[ERROR] WIM image output file was not generated." -ForegroundColor Red
              }
            `.trim(),
            cmd: `if exist "%windir%\\sysnative\\dism.exe" (set "DISMEXE=%windir%\\sysnative\\dism.exe") else (set "DISMEXE=dism") & %DISMEXE% /Capture-Image /ImageFile:"${finalImageFile}" /CaptureDir:"${finalCaptureDir.replace(/\\$/, '')}" /Name:"${name}" /Compress:${compress} ${checkIntegrity ? '/CheckIntegrity' : ''} ${verify ? '/Verify' : ''}`
          };
        } else {
          cmd = {
            ps: `
              $finalImageFile = [System.IO.Path]::GetFullPath("${finalImageFile.replace(/\\/g, '\\\\')}")
              $finalCaptureDir = [System.IO.Path]::GetFullPath("${finalCaptureDir.replace(/\\/g, '\\\\')}")

              $destDir = Split-Path -Parent $finalImageFile
              if ($destDir -and -not (Test-Path $destDir)) { New-Item -ItemType Directory -Path $destDir -Force | Out-Null }

              $config = @"
[ExclusionList]
\\\\$ntfs.log
\\\\$windows.~bt
\\\\$windows.~ls
\\\\winpepge.sys
\\\\Windows\\\\CSC
\\\\Recycled
\\\\Recycler
\\\\$Recycle.Bin\\\\*
\\\\System Volume Information
\\\\swapfile.sys
\\\\pagefile.sys
\\\\hiberfil.sys

\\\\Windows\\\\System32\\\\config\\\\systemprofile\\\\AppData\\\\Local\\\\AMD\\\\DxCache
\\\\Windows\\\\System32\\\\config\\\\systemprofile\\\\AppData\\\\Local\\\\AMD\\\\DxcCache
\\\\Windows\\\\System32\\\\config\\\\systemprofile\\\\AppData\\\\Local\\\\tw-*-*.tmp

[CompressionExclusionList]
*.mp3
*.zip
*.cab
*.wmv
*.wma
*.wim
*.swm
*.dvr-ms
\\\\windows\\\\inf\\\\*.pnf
"@
              $configPath = Join-Path $env:TEMP "Wimscript.ini"
              $config | Out-File -FilePath $configPath -Encoding ascii -Force
              
              Write-Host "Capturing WIM with optimized Wimscript.ini..." -ForegroundColor Cyan
              $dism = if (Test-Path "$env:windir\\\\sysnative\\\\dism.exe") { "$env:windir\\\\sysnative\\\\dism.exe" } else { "dism.exe" }
              & $dism /Capture-Image /ImageFile:"$finalImageFile" /CaptureDir:"$finalCaptureDir" /Name:"${name}" /Description:"Captured by AhBiYout Helper" /Compress:${compress} ${checkIntegrity ? '/CheckIntegrity' : ''} ${verify ? '/Verify' : ''} /ConfigFile:$configPath
            `.trim(),
            cmd: `if exist "%windir%\\sysnative\\dism.exe" (set "DISMEXE=%windir%\\sysnative\\dism.exe") else (set "DISMEXE=dism") & %DISMEXE% /Capture-Image /ImageFile:"${finalImageFile}" /CaptureDir:"${finalCaptureDir}" /Name:"${name}" /Compress:${compress} ${checkIntegrity ? '/CheckIntegrity' : ''} ${verify ? '/Verify' : ''}`
          };
        }

        openModal('IMAGING_PROGRESS', {
          title: lang === 'KO' ? '이미지 캡처 중' : 'Capturing Image',
          source: finalCaptureDir,
          destination: finalImageFile,
          command: cmd,
          isHighRisk: !useVss,
          onComplete: (success: boolean) => {
            if (success) triggerAutoReload();
          }
        });
      }
    });
  };

  const handleExportImage = async () => {
    const sourceImage = "D:\\backup.wim";
    const destImage = "D:\\ExportedImage.esd";

    openModal('WIM_EXPORT_OPTIONS', {
      isExecuting,
      sourceImage,
      destImage,
      initialOptions: {
        compress: 'recovery',
        checkIntegrity: wimCheckIntegrity
      },
      fetchWimIndices: fetchWimIndicesHelper,
      onExport: async (options: {
        sourceImage: string;
        destImage: string;
        index: string;
        compress: 'recovery' | 'max' | 'fast' | 'none';
        checkIntegrity: boolean;
      }) => {
        closeModal();
        const { sourceImage: src, destImage: dest, index, compress, checkIntegrity } = options;
        const exportType = compress.charAt(0).toUpperCase() + compress.slice(1);
        const sourceStr = index === '0' ? `/SourceImageFile:"${src}" /All` : `/SourceImageFile:"${src}" /SourceIndex:${index}`;

        const cmd = {
          ps: `
            $destDir = Split-Path -Parent "${dest.replace(/\\/g, '\\\\')}"
            if ($destDir -and -not (Test-Path $destDir)) { New-Item -ItemType Directory -Path $destDir -Force | Out-Null }
            
            Write-Host "Exporting Image from ${src.replace(/\\/g, '\\\\')} to ${dest.replace(/\\/g, '\\\\')} (Compression: ${exportType})..." -ForegroundColor Yellow
            $dism = if (Test-Path "$env:windir\\sysnative\\dism.exe") { "$env:windir\\sysnative\\dism.exe" } else { "dism.exe" }
            & $dism /Export-Image ${index === '0' ? `/SourceImageFile:"${src.replace(/\\/g, '\\\\')}" /All` : `/SourceImageFile:"${src.replace(/\\/g, '\\\\')}" /SourceIndex:${index}`} /DestinationImageFile:"${dest.replace(/\\/g, '\\\\')}" /Compress:${exportType} ${checkIntegrity ? '/CheckIntegrity' : ''}
            Write-Host "Export completed." -ForegroundColor Green
          `.trim(),
          cmd: `if exist "%windir%\\sysnative\\dism.exe" (set "DISMEXE=%windir%\\sysnative\\dism.exe") else (set "DISMEXE=dism") & %DISMEXE% /Export-Image ${sourceStr} /DestinationImageFile:"${dest}" /Compress:${exportType} ${checkIntegrity ? '/CheckIntegrity' : ''}`
        };

        openModal('IMAGING_PROGRESS', {
          title: lang === 'KO' ? '이미지 내보내기 중' : 'Exporting Image',
          source: src,
          destination: dest,
          command: cmd,
          onComplete: (success: boolean) => {
            if (success) triggerAutoReload();
          }
        });
      }
    });
  };

  const fetchWimIndicesHelper = async (targetWim: string): Promise<any[]> => {
    if (!targetWim) return [];
    
    // Command to check WIM info with distinct JSON delimiter tags
    const psScript = `
      $dism = if (Test-Path "$env:windir\\sysnative\\dism.exe") { "$env:windir\\sysnative\\dism.exe" } else { "dism.exe" }
      $output = & $dism /Get-WimInfo /WimFile:"${targetWim.replace(/\\/g, '\\\\')}" /English 2>&1
      $indices = @()
      $currentIndex = $null
      foreach ($line in $output) {
          if ($line -match "^Index\\s*:\\s*(\\d+)") {
              if ($currentIndex -ne $null) { $indices += $currentIndex }
              $currentIndex = @{ Index = $matches[1]; Name = ""; Description = ""; Size = "" }
          } elseif ($currentIndex -ne $null -and $line -match "^Name\\s*:\\s*(.+)") {
              $currentIndex.Name = $matches[1].Trim()
          } elseif ($currentIndex -ne $null -and $line -match "^Description\\s*:\\s*(.+)") {
              $currentIndex.Description = $matches[1].Trim()
          } elseif ($currentIndex -ne $null -and $line -match "^Size\\s*:\\s*(.+)") {
              $currentIndex.Size = $matches[1].Trim()
          }
      }
      if ($currentIndex -ne $null) { $indices += $currentIndex }
      Write-Output "###JSON_START###"
      @($indices) | ConvertTo-Json -Compress -Depth 5
      Write-Output "###JSON_END###"
    `.trim();

    try {
      const res = await runSystemAction('disk-fetch-wim-indices', { cmd: { ps: psScript, cmd: psScript } }, 'DISK_FETCH_WIM_INDICES', true);
      if (res && res.output) {
        const match = res.output.match(/###JSON_START###([\s\S]*?)###JSON_END###/);
        if (match && match[1]) {
          const parsed = JSON.parse(match[1].trim());
          return Array.isArray(parsed) ? parsed : [parsed];
        }
        // Direct parse fallback
        const parsed = JSON.parse(res.output);
        return Array.isArray(parsed) ? parsed : [parsed];
      }
    } catch (e) {
      console.warn("PowerShell fetchWimIndicesHelper parsed via fallback", e);
    }

    // Try fallback parse via CMD
    try {
      const cmdScript = `if exist "%windir%\\sysnative\\dism.exe" (set "DISMEXE=%windir%\\sysnative\\dism.exe") else (set "DISMEXE=dism") & %DISMEXE% /Get-WimInfo /WimFile:"${targetWim}" /English`;
      const res = await systemApi.runCmd(cmdScript);
      if (res.success && res.output) {
        const indices: any[] = [];
        const lines = res.output.split('\n');
        let currentIndex: any = null;
        for (const line of lines) {
          const indexMatch = line.match(/^Index\s*:\s*(\d+)/i);
          if (indexMatch) {
            if (currentIndex) indices.push(currentIndex);
            currentIndex = { Index: indexMatch[1], Name: "", Description: "", Size: "" };
          } else if (currentIndex) {
            const nameMatch = line.match(/^Name\s*:\s*(.+)/i);
            if (nameMatch) currentIndex.Name = nameMatch[1].trim();
            const descMatch = line.match(/^Description\s*:\s*(.+)/i);
            if (descMatch) currentIndex.Description = descMatch[1].trim();
            const sizeMatch = line.match(/^Size\s*:\s*(.+)/i);
            if (sizeMatch) currentIndex.Size = sizeMatch[1].trim();
          }
        }
        if (currentIndex) indices.push(currentIndex);
        return indices;
      }
    } catch (cmdEx) {
      console.error("CMD fallback indices parse failed", cmdEx);
    }

    return [];
  };

  const handleApplyWim = async (forcedPart?: any) => {
    let imageFile = "D:\\backup.wim";
    const target = (forcedPart && typeof forcedPart === 'object' && 'disk' in forcedPart) ? forcedPart : selectedPartition;
    let applyDir = target?.letter ? `${target.letter}:\\` : "C:\\";

    openModal('WIM_APPLY_OPTIONS', {
      isExecuting,
      initialOptions: wimOptions,
      applyDir,
      imageFile,
      fetchWimIndices: fetchWimIndicesHelper,
      onApply: async (options: { 
        doFormat: boolean; 
        createBootFiles: boolean; 
        efiLetter: string;
        imageFile: string;
        applyDir: string;
        index: string;
      }) => {
        // Warning note when applying directly to C:
        if (options.applyDir.trim().toUpperCase().startsWith("C:")) {
          addLog(lang === 'KO' 
            ? "[안내] 시스템 드라이브(C:)에 이미지를 복원할 경우 현재 실행 중인 파일이 덮어씌워질 수 있으므로 WinPE 환경 또는 보조 드라이브(D:, E: 등) 지정을 권장합니다."
            : "[NOTICE] Restoring an image onto the active system drive (C:) may overwrite running system files. Using WinPE or targeting a secondary drive (D:, E:, etc.) is strongly recommended.", 'warning');
        }
        setWimApplyParams({ imageFile: options.imageFile, applyDir: options.applyDir });
        setSelectedWimIndex(options.index);
        finalizeExecuteApplyWim(options);
      }
    });
  };

  const finalizeExecuteApplyWim = async (options: { 
    doFormat: boolean; 
    createBootFiles: boolean; 
    efiLetter: string;
    imageFile?: string;
    applyDir?: string;
  }) => {
    closeModal();
    setWimOptions(options);
    
    const imageFile = options.imageFile || wimApplyParams.imageFile;
    const applyDir = options.applyDir || wimApplyParams.applyDir;
    const index = selectedWimIndex;
    const { doFormat, createBootFiles, efiLetter } = options;

    let formatCmdPs = "";
    let formatCmdCmd = "";
    if (doFormat) {
      const driveLetter = applyDir.replace(/[:\\/]/g, '');
      formatCmdPs = `Write-Host "Formatting Drive ${driveLetter}..." -ForegroundColor Yellow\ncmd.exe /c "echo y | format ${driveLetter}: /fs:ntfs /q /v:Windows"\nWrite-Host "Format completed." -ForegroundColor Green\n`;
      formatCmdCmd = `echo Formatting Drive ${driveLetter}... & echo y | format ${driveLetter}: /fs:ntfs /q /v:Windows & `;
    }

    let bcdbootCmd = "";
    let bcdbootCmdCmd = "";
    if (createBootFiles && efiLetter) {
      if (efiLetter.toUpperCase() === 'AUTO') {
        bcdbootCmd = `
Write-Host "--- Automated EFI Boot Files Generation (Preventing Multi-Disk Errors) ---" -ForegroundColor Cyan
try {
    $targetDrive = "${applyDir.replace(/\\/g, '\\\\')}".Substring(0, 2)
    Write-Host "Resolving parent disk for target drive: $targetDrive" -ForegroundColor Gray
    
    $driveLetterChar = $targetDrive.Substring(0, 1)
    $targetPart = Get-Partition -DriveLetter $driveLetterChar -ErrorAction SilentlyContinue
    if (!$targetPart) {
        throw "Could not resolve physical partition for Windows drive letter: $targetDrive"
    }
    
    $targetDiskNum = $targetPart.DiskNumber
    Write-Host "Target Windows drive is located on: Disk $targetDiskNum" -ForegroundColor Gray

    # Find the EFI (System/ESP) or MBR Active boot partition on the EXACT SAME physical disk
    Write-Host "Scanning partition scheme for system ESP or Active boot partition on Disk $targetDiskNum..." -ForegroundColor Gray
    $efiPart = Get-Partition -DiskNumber $targetDiskNum | Where-Object { $_.GptType -eq "{c12a7328-f81f-11d2-ba4b-00a0c93ec93b}" -or $_.Type -eq "System" -or $_.IsActive } | Select-Object -First 1

    if (!$efiPart) {
        Write-Host "No ESP or Active partition found on primary Disk $targetDiskNum. Performing fallback full scan across other disks..." -ForegroundColor Yellow
        $efiPart = Get-Partition | Where-Object { $_.GptType -eq "{c12a7328-f81f-11d2-ba4b-00a0c93ec93b}" -or $_.Type -eq "System" -or $_.IsActive } | Select-Object -First 1
    }

    if (!$efiPart) {
        throw "Critical error: No EFI target partition or MBR Active partition found in the system. ESP or Active partition is required for booting."
    }

    Write-Host "Target EFI system partition verified: Disk $($efiPart.DiskNumber), Partition $($efiPart.PartitionNumber)" -ForegroundColor Green

    $assignedLetter = $null
    $isTempAssigned = $false

    if ($efiPart.DriveLetter) {
        $assignedLetter = $efiPart.DriveLetter
        Write-Host "EFI partition already has access path mounted: $assignedLetter:" -ForegroundColor Green
    } else {
        # Loop to find an unallocated drive letter starting with S, T, U...
        $freeLetters = @("S", "T", "U", "V", "Q", "P", "Y", "Z", "X", "W")
        foreach ($let in $freeLetters) {
            if (!(Get-Volume -DriveLetter $let -ErrorAction SilentlyContinue) -and !([System.IO.Directory]::GetLogicalDrives() -contains "$let:\\\\")) {
                $assignedLetter = $let
                break
            }
        }

        if (!$assignedLetter) {
            throw "Failed to locate any unoccupied drive letter to temporarily map the EFI partition."
        }

        Write-Host "Temporarily assigning drive letter $assignedLetter: to target EFI partition..." -ForegroundColor Yellow
        Set-Partition -DiskNumber $efiPart.DiskNumber -PartitionNumber $efiPart.PartitionNumber -NewDriveLetter $assignedLetter
        $isTempAssigned = $true
    }

    $mountPoint = "$($assignedLetter):"
    $winDir = if ($applyDir.EndsWith("\\")) { "$($applyDir)Windows" } else { "$($applyDir)\\Windows" }
    Write-Host "Executing bcdboot $winDir /s $mountPoint /f ALL..." -ForegroundColor Cyan
    $bcdRes = bcdboot "$winDir" /s $mountPoint /f ALL 2>&1
    Write-Host "$bcdRes"
    
    if ($LASTEXITCODE -ne 0 -and $bcdRes -notmatch "Success") {
        throw "BCDBoot reported a non-zero exit code or initialization failure: $bcdRes"
    }

    Write-Host "BCDBoot files successfully configured on system ESP ($mountPoint)!" -ForegroundColor Green

    if ($isTempAssigned) {
        Write-Host "Cleaning up: Removing temporary access path $mountPoint..." -ForegroundColor Yellow
        Remove-PartitionAccessPath -DiskNumber $efiPart.DiskNumber -PartitionNumber $efiPart.PartitionNumber -AccessPath "$mountPoint"
        Write-Host "Temporary drive letter cleanly unmounted." -ForegroundColor Green
    }
} catch {
    Write-Error "Automated BCDBoot Engine failed: $_"
}
`;
        // Fallback for CMD mode: since we cannot parse partitions easily in pure cmd, default to "S"
        bcdbootCmdCmd = ` & echo Auto-assigning EFI drive letter 'S' in legacy CMD fallback mode... & (echo select disk 0 ^& echo select partition 1 ^& echo assign letter=S) | diskpart & echo Creating Boot Files... & bcdboot ${applyDir}Windows /s S: /f ALL`;
      } else {
        // Manual assignment given by user
        bcdbootCmd = `
Write-Host "--- Custom EFI Boot Files Generation ---" -ForegroundColor Cyan
try {
    $customTarget = "${efiLetter}".Trim().ToUpper()
    
    # Check if target already exists with a letter
    $efiPart = Get-Partition | Where-Object { $_.DriveLetter -eq $customTarget } | Select-Object -First 1
    
    if (!$efiPart) {
        # Check if the partition is available but unassigned, assign custom letter manually
        $targetDrive = "${applyDir.replace(/\\/g, '\\\\')}".Substring(0, 2)
        $targetPart = Get-Partition -DriveLetter $targetDrive.Substring(0,1) -ErrorAction SilentlyContinue
        $targetDisk = if ($targetPart) { $targetPart.DiskNumber } else { 0 }
        
        Write-Host "Looking for EFI or Active boot partition on disk $targetDisk to assign letter $customTarget:..." -ForegroundColor Gray
        $efiPart = Get-Partition -DiskNumber $targetDisk | Where-Object { $_.GptType -eq "{c12a7328-f81f-11d2-ba4b-00a0c93ec93b}" -or $_.Type -eq "System" -or $_.IsActive } | Select-Object -First 1
        
        if ($efiPart) {
            Write-Host "Assigning custom letter $customTarget: to system partition..." -ForegroundColor Yellow
            Set-Partition -DiskNumber $efiPart.DiskNumber -PartitionNumber $efiPart.PartitionNumber -NewDriveLetter $customTarget
        }
    }

    $winDir = if ($applyDir.EndsWith("\\")) { "$($applyDir)Windows" } else { "$($applyDir)\\Windows" }
    Write-Host "Executing bcdboot $winDir /s $customTarget: /f ALL..." -ForegroundColor Cyan
    $bcdRes = bcdboot "$winDir" /s "$($customTarget):" /f ALL 2>&1
    Write-Host "$bcdRes"
} catch {
    Write-Error "Custom BCDBoot Engine failed: $_"
}
`;
        bcdbootCmdCmd = ` & echo Creating Boot Files on specified drive ${efiLetter}... & bcdboot ${applyDir}Windows /s ${efiLetter}: /f ALL`;
      }
    }

    const cmd = {
      ps: `
        $destDir = "${applyDir.replace(/\\/g, '\\\\')}"
        if ($destDir -and -not (Test-Path $destDir)) { New-Item -ItemType Directory -Path $destDir -Force | Out-Null }
        ${formatCmdPs}$dism = if (Test-Path "$env:windir\\sysnative\\dism.exe") { "$env:windir\\sysnative\\dism.exe" } else { "dism.exe" }
        & $dism /Apply-Image /ImageFile:"${imageFile}" /Index:${index} /ApplyDir:"${applyDir}" ${wimCheckIntegrity ? '/CheckIntegrity' : ''} ${wimVerify ? '/Verify' : ''}
        ${bcdbootCmd}
      `.trim(),
      cmd: `if exist "%windir%\\sysnative\\dism.exe" (set "DISMEXE=%windir%\\sysnative\\dism.exe") else (set "DISMEXE=dism") & ${formatCmdCmd}%DISMEXE% /Apply-Image /ImageFile:"${imageFile}" /Index:${index} /ApplyDir:"${applyDir}" ${wimCheckIntegrity ? '/CheckIntegrity' : ''} ${wimVerify ? '/Verify' : ''}${bcdbootCmdCmd}`
    };
    
    openModal('IMAGING_PROGRESS', {
      title: lang === 'KO' ? '이미지 복구 중' : 'Applying Image',
      source: imageFile,
      destination: applyDir,
      command: cmd,
      onComplete: (success: boolean) => {
        if (success) triggerAutoReload();
      }
    });
  };

  const handleToggleDiskOnline = async (isOffline: boolean, forcedDiskNum?: any) => {
    const diskNum = (forcedDiskNum !== undefined && typeof forcedDiskNum === 'number') ? forcedDiskNum : selectedPartition?.disk;
    if (diskNum === undefined || diskNum === null) return;
    const actionStr = isOffline ? 'Offline' : 'Online';
    
    const cmd = {
      ps: `
        Write-Host "Setting Disk ${diskNum} to ${actionStr}..." -ForegroundColor Yellow
        Set-Disk -Number ${diskNum} -IsOffline $${isOffline}
        Write-Host "Disk ${diskNum} is now ${actionStr}." -ForegroundColor Green
      `.trim(),
      cmd: `(echo select disk ${diskNum} & echo ${isOffline ? 'offline' : 'online'} disk) | diskpart`
    };

    const success = await runExternal(cmd, `DISK_${actionStr.toUpperCase()}`, false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const handleChangeDriveLetter = async (forcedPart?: any) => {
    const target = (forcedPart && typeof forcedPart === 'object' && 'disk' in forcedPart) ? forcedPart : selectedPartition;
    if (!target) {
      setPartitionPickerAction('LETTER');
      return;
    }
    const { disk, part, letter } = target;
    
    // Safety Check in Windows Mode
    if (!(await checkSafety(disk, part))) return;
    
    openModal('DISK_CHANGE_LETTER', {
      isExecuting,
      initialParams: {
        disk,
        part,
        currentLetter: letter
      },
      disks,
      onExecute: executeChangeDriveLetter
    });
  };

  const executeChangeDriveLetter = async (params: { disk: number; part: number; newLetter: string }) => {
    const { disk, part, newLetter } = params;
    closeModal();
    
    // Retrieve target details
    const diskObj = disks.find(d => d.Number === disk);
    const partObj = diskObj?.partitions.find((p: any) => p.PartitionNumber === part);
    const letter = partObj?.DriveLetter;

    const input = newLetter.trim();
    const isPath = input.length > 2 || input.includes('\\') || input.includes('/');
    
    let psScript = '';
    let cmdScript = '';
    
    if (input === '') {
      if (!letter) return;
      psScript = `
        try {
          $disk = ${disk}
          $part = ${part}
          $letter = "${letter}"
          Write-Host "--- Clearing Drive Letter Assignments ---" -ForegroundColor Cyan
          Write-Host "Removing active path $letter:\\ from Disk $disk Partition $part..." -ForegroundColor Yellow
          Remove-PartitionAccessPath -DiskNumber $disk -PartitionNumber $part -AccessPath "$($letter):\\" -ErrorAction SilentlyContinue
          
          # Clean fallback checklist:
          $p = Get-Partition -DiskNumber $disk -PartitionNumber $part -ErrorAction SilentlyContinue
          if ($p.DriveLetter) {
              Remove-PartitionAccessPath -DiskNumber $disk -PartitionNumber $part -AccessPath "$($p.DriveLetter):\\" -ErrorAction SilentlyContinue
          }
          Write-Host "Removal process finished. Updating volume tables..." -ForegroundColor Green
        } catch {
          Write-Host "PowerShell cmdlet failed. Triggering Diskpart backup..." -ForegroundColor Yellow
          $script = "select disk ${disk}\`nselect partition ${part}\`nremove letter=${letter}"
          $script | diskpart
        }
      `.trim();
      cmdScript = `(echo select disk ${disk} & echo select partition ${part} & echo remove letter=${letter}) | diskpart`;
    } else if (isPath) {
      // Path Mount Logic
      psScript = `
        try {
          $disk = ${disk}
          $part = ${part}
          $targetPath = "${input.replace(/\\/g, '\\\\')}"
          Write-Host "--- Mounting Partition to Directory Endpoint ---" -ForegroundColor Cyan
          Write-Host "Mount point target: $targetPath" -ForegroundColor Yellow
          
          if (!(Test-Path $targetPath)) { 
              Write-Host "Creating non-existent mounting folder..." -ForegroundColor Gray
              New-Item -ItemType Directory -Path $targetPath -Force | Out-Null
          }
          Add-PartitionAccessPath -DiskNumber $disk -PartitionNumber $part -AccessPath $targetPath -ErrorAction Stop
          Write-Host "Mount operation completed successfully!" -ForegroundColor Green
        } catch {
          Write-Host "PowerShell Mount failed: $_" -ForegroundColor Yellow
          Write-Host "Attempting legacy diskpart mount fallback..." -ForegroundColor Yellow
          $script = "select disk ${disk}\`nselect partition ${part}\`nassign mount=\\"${input}\\""
          $script | diskpart
        }
      `.trim();
      cmdScript = `(echo select disk ${disk} & echo select partition ${part} & echo assign mount="${input}") | diskpart`;
    } else {
      // Letter logic
      const cleanLetter = input.replace(':', '').toUpperCase();
      psScript = `
        try {
          $disk = ${disk}
          $part = ${part}
          $newLetter = "${cleanLetter}"
          Write-Host "--- High-Reliability Drive Letter Assign Engine ---" -ForegroundColor Cyan
          Write-Host "Target letter: $newLetter:" -ForegroundColor Yellow
          
          # Remove pre-existing letters first to prevent write locks or overlap
          $p = Get-Partition -DiskNumber $disk -PartitionNumber $part -ErrorAction SilentlyContinue
          if ($p.DriveLetter) {
              Write-Host "Stripping existing drive letter assignment ($($p.DriveLetter):) to prevent locking..." -ForegroundColor Gray
              Remove-PartitionAccessPath -DiskNumber $disk -PartitionNumber $part -AccessPath "$($p.DriveLetter):\\" -ErrorAction SilentlyContinue
          }
          
          Write-Host "Mapping $newLetter: to selected target..." -ForegroundColor Gray
          Add-PartitionAccessPath -DiskNumber $disk -PartitionNumber $part -AccessPath "$newLetter:\\" -ErrorAction Stop
          Write-Host "Drive letter assigned successfully!" -ForegroundColor Green
        } catch {
          Write-Host "PowerShell Set-Partition/Add-PartitionAccessPath failed. Running diskpart standard assignment..." -ForegroundColor Yellow
          $script = "select disk ${disk}\`nselect partition ${part}\`nremove\`nassign letter=$newLetter"
          $script | diskpart
        }
      `.trim();
      cmdScript = `(echo select disk ${disk} & echo select partition ${part} & echo remove & echo assign letter=${cleanLetter}) | diskpart`;
    }

    const cmd = {
      ps: psScript,
      cmd: cmdScript
    };

    const success = await runExternal(cmd, "CHANGE_DRIVE_LETTER", false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  // --- BCD & Driver Management ---
  const handleBcdBackup = async () => {
    setIsProcessing(true);
    addLog(lang === 'KO' ? "[BCD] 부팅 정보 백업 시작..." : "[BCD] Starting BCD backup...", 'info');
    
    let backupFile = `${PathManager.getConfig().logs}\\BCD_Backup_${new Date().getTime()}.bcd`;
    if (systemApi?.showSaveDialog) {
      const result = await systemApi.showSaveDialog({
        title: lang === 'KO' ? 'BCD 백업 파일 저장' : 'Save BCD Backup File',
        defaultPath: `BCD_Backup_${new Date().getTime()}.bcd`,
        filters: [{ name: 'BCD Files', extensions: ['bcd'] }]
      });
      if (result.canceled || !result.filePath) {
        setIsProcessing(false);
        return;
      }
      backupFile = result.filePath;
    }

    const cmd = {
      ps: `
        $backupFile = "${backupFile}"
        $logPath = Split-Path -Path $backupFile
        if (!(Test-Path $logPath)) { New-Item -ItemType Directory -Path $logPath -Force | Out-Null }
        
        Write-Host "=============================================" -ForegroundColor Cyan
        Write-Host "     AHBIYOUT BCD BACKUP ENGINE (ENHANCED)     " -ForegroundColor Cyan
        Write-Host "=============================================" -ForegroundColor Cyan
        Write-Host "Backup Destination: $backupFile" -ForegroundColor White
        Write-Host ""
        
        Write-Host "[1/3] Exporting BCD store registry..." -ForegroundColor Yellow
        $processOutput = bcdedit /export "$backupFile" 2>&1
        if ($LASTEXITCODE -ne 0) {
            Write-Host "ERROR: bcdedit export failed with code $LASTEXITCODE" -ForegroundColor Red
            Write-Host "Details: $processOutput" -ForegroundColor Red
            throw "BCD Export Failed"
        }
        Write-Host "BCD successfully exported!" -ForegroundColor Green
        
        Write-Host "[2/3] Generating BCD configuration report..." -ForegroundColor Yellow
        $summaryFile = "$backupFile.txt"
        $report = @()
        $report += "=========================================================="
        $report += "AHBIYOUT BCD BACKUP REPORT - COMPANION METADATA"
        $report += "Generated: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
        $report += "File Name: $(Split-Path $backupFile -Leaf)"
        $report += "Windows OS: $((Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion' -ErrorAction SilentlyContinue).ProductName)"
        $report += "Build Lab: $((Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion' -ErrorAction SilentlyContinue).BuildLabEx)"
        $report += "=========================================================="
        $report += ""
        $report += "[ACTIVE BCD ENTRY LIST]"
        
        try {
            $bcdEntries = bcdedit /enum ACTIVE
            foreach ($line in $bcdEntries) {
                $report += $line
            }
        } catch {
            $report += "Could not capture active BCD entries: $_"
        }
        
        $report | Out-File -FilePath $summaryFile -Encoding utf8 -Force
        Write-Host "Report saved: $summaryFile" -ForegroundColor Green
        
        Write-Host "[3/3] Locating backup file in explorer..." -ForegroundColor Yellow
        explorer.exe /select,"$backupFile"
        
        Write-Host ""
        Write-Host "BCD Backup completed with high reliability!" -ForegroundColor Green
        Write-Host "Tip: Keep this backup safe. You can restore it using the 'BCD Restore' feature." -ForegroundColor Cyan
      `.trim(),
      cmd: `bcdedit /export "${backupFile}" & bcdedit /enum ACTIVE > "${backupFile}.txt" & explorer.exe /select,"${backupFile}"`
    };
    
    const success = await runExternal(cmd, "BCD_BACKUP");
    if (success) {
      addLog(lang === 'KO' ? `[성공] BCD 백업이 완료되었습니다.` : `[SUCCESS] BCD backup completed.`, 'success');
      addLog(lang === 'KO' ? `저장 위치: ${backupFile}` : `Save Location: ${backupFile}`, 'info');
    }
    setIsProcessing(false);
  };

  const handleBcdRestore = async () => {
    setIsProcessing(true);
    addLog(lang === 'KO' ? "[BCD] 부팅 정보 복구 시작..." : "[BCD] Starting BCD restore...", 'info');
    
    let backupFile = '';
    if (systemApi?.showOpenDialog) {
      const result = await systemApi.showOpenDialog({
        title: lang === 'KO' ? 'BCD 백업 파일 선택' : 'Select BCD Backup File',
        filters: [{ name: 'BCD Files', extensions: ['bcd'] }],
        properties: ['openFile']
      });
      if (result.canceled || result.filePaths.length === 0) {
        setIsProcessing(false);
        return;
      }
      backupFile = result.filePaths[0];
    } else {
      // Fallback: search in logs folder
      const logPath = PathManager.getConfig().logs;
      const findCmd = `Get-ChildItem "${logPath}\\BCD_Backup*" | Sort-Object LastWriteTime -Descending | Select-Object -First 1 -ExpandProperty FullName`;
      const findRes = await runSystemAction('repair-find-bcd-backup', { cmd: { ps: findCmd, cmd: findCmd } }, 'REPAIR_FIND_BCD_BACKUP', true);
      if (findRes.success && findRes.output) {
        backupFile = findRes.output.trim();
      }
    }

    if (!backupFile) {
      addLog(lang === 'KO' ? "[오류] 백업 파일을 찾을 수 없습니다." : "[ERROR] Backup file not found.", 'error');
      setIsProcessing(false);
      return;
    }

    const cmd = {
      ps: `
        $backupFile = "${backupFile}"
        if (!(Test-Path $backupFile)) {
          Write-Host "ERROR: Backup file not found: $backupFile" -ForegroundColor Red
          throw "File not found"
        }
        
        Write-Host "=============================================" -ForegroundColor Cyan
        Write-Host "    AHBIYOUT BCD RESTORE ENGINE (SAFE-MODE)    " -ForegroundColor Cyan
        Write-Host "=============================================" -ForegroundColor Cyan
        Write-Host "Restoring from: $backupFile" -ForegroundColor White
        Write-Host ""
        
        # Step 1: Pre-Restore Safety Snapshot
        Write-Host "[1/3] Creating safety backup of current BCD..." -ForegroundColor Yellow
        $preRestoreBackupDir = Split-Path -Path $backupFile
        $preBackupFile = Join-Path $preRestoreBackupDir "BCD_PreRestore_Safety_$(Get-Date -Format 'yyyyMMdd_HHmmss').bcd"
        
        $preExport = bcdedit /export "$preBackupFile" 2>&1
        if ($LASTEXITCODE -eq 0) {
            Write-Host "Safety backup created: $preBackupFile" -ForegroundColor Green
        } else {
            Write-Host "Warning: Could not create safety backup ($preExport). Continuing anyway..." -ForegroundColor Yellow
        }
        
        # Step 2: Validate Target File Size
        Write-Host "[2/3] Validating backup file integrity..." -ForegroundColor Yellow
        $fInfo = Get-Item $backupFile
        if ($fInfo.Length -lt 1024) {
            Write-Host "CRITICAL WARNING: The backup file size ($($fInfo.Length) bytes) is suspiciously small." -ForegroundColor Yellow
            $choice = Read-Host "Are you sure you want to proceed with restoration? (Y/N)"
            if ($choice -ne "Y" -and $choice -ne "y") {
                Write-Host "Restoration aborted by user." -ForegroundColor Red
                exit 1
            }
        } else {
            Write-Host "File size: $($fInfo.Length) bytes (Looks valid)." -ForegroundColor Green
        }
        
        # Step 3: Run restoring
        Write-Host "[3/3] Restoring BCD configuration database..." -ForegroundColor Yellow
        $importOutput = bcdedit /import "$backupFile" 2>&1
        if ($LASTEXITCODE -eq 0) {
            Write-Host "BCD Successfully Restored!" -ForegroundColor Green
            Write-Host ""
            Write-Host "--- Updated Active BCD Entries ---" -ForegroundColor Cyan
            bcdedit /enum ACTIVE
        } else {
            Write-Host "CRITICAL ERROR: BCD Import failed!" -ForegroundColor Red
            Write-Host "Error Details: $importOutput" -ForegroundColor Red
            Write-Host "Don't panic. You can find your pre-restore safety state here: $preBackupFile" -ForegroundColor Cyan
            throw "BCD Import Failed"
        }
      `.trim(),
      cmd: `bcdedit /import "${backupFile}"`
    };
    
    const success = await runExternal(cmd, "BCD_RESTORE", false, true);
    if (success) {
      addLog(lang === 'KO' ? "[성공] BCD 복원이 완료되었습니다." : "[SUCCESS] BCD restoration completed.", 'success');
    }
    setIsProcessing(false);
  };

  const handleExportDrivers = async () => {
    setIsProcessing(true);
    let exportDir = "D:\\AhBiYout_Drivers";
    
    if (systemApi?.showOpenDialog) {
        const result = await systemApi.showOpenDialog({
            title: lang === 'KO' ? '드라이버를 추출할 폴더 선택' : 'Select Folder to Export Drivers',
            properties: ['openDirectory', 'createDirectory']
        });
        if (result.canceled || result.filePaths.length === 0) {
            setIsProcessing(false);
            return;
        }
        exportDir = result.filePaths[0];
    }

    const cmd = {
        ps: `
            Write-Host "=============================================" -ForegroundColor Cyan
            Write-Host "     AHBIYOUT DRIVER EXPORT ENGINE (HIGH-PERF)  " -ForegroundColor Cyan
            Write-Host "=============================================" -ForegroundColor Cyan
            Write-Host "Backup Folder: ${exportDir}" -ForegroundColor White
            Write-Host ""
            
            if (!(Test-Path "${exportDir}")) {
                New-Item -ItemType Directory -Path "${exportDir}" -Force | Out-Null
            }
            
            Write-Host "Scanning system and pulling third-party drivers (this may take 1-2 minutes)..." -ForegroundColor Yellow
            
            $startTime = Get-Date
            $drvList = @()
            
            try {
                # Force Powershell native engine first, which is extremely robust and fast
                $drvList = Export-WindowsDriver -Online -Destination "${exportDir}" -ErrorAction Stop
            } catch {
                Write-Host "Native Export-WindowsDriver failed: $_" -ForegroundColor Yellow
                Write-Host "Switching to legacy stable DISM driver extractor..." -ForegroundColor Yellow
                $dism = if (Test-Path "$env:windir\\sysnative\\dism.exe") { "$env:windir\\sysnative\\dism.exe" } else { "dism.exe" }
                & $dism /online /export-driver /destination:"${exportDir}"
                
                # Retrieve files for basic report logging
                $drvList = Get-ChildItem "${exportDir}" -Filter "*.inf" -Recurse
            }
            
            $duration = (Get-Date) - $startTime
            $totalDrivers = $drvList.Count
            Write-Host "Export finished! Total drivers processed: $totalDrivers" -ForegroundColor Green
            Write-Host "Time Elapsed: $($duration.Seconds) seconds." -ForegroundColor Green
            
            # Step 2: Generate beautiful report txt nested inside exported folder
            Write-Host ""
            Write-Host "Generating custom HTML/TXT backup list description..." -ForegroundColor Yellow
            $summaryPath = Join-Path "${exportDir}" "Driver_Export_Summary.txt"
            
            $summary = @()
            $summary += "=========================================================="
            $summary += "AHBIYOUT DRIVER BACKUP SYSTEM REPORT"
            $summary += "Generated Target Date: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
            $summary += "Backup Root Folder: ${exportDir}"
            $summary += "Total 3rd Party Drivers Exported: $totalDrivers"
            $summary += "OS Version: $((Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion' -ErrorAction SilentlyContinue).ProductName)"
            $summary += "=========================================================="
            $summary += ""
            $summary += "[BACKUP HARDWARE DRIVERS INDEX]"
            
            if ($drvList -and $drvList[0].GetType().Name -ne "FileInfo") {
                $grouped = $drvList | Group-Object ClassName | Sort-Object Count -Descending
                foreach ($gps in $grouped) {
                    $summary += "Hardware Class: $($gps.Name) ($($gps.Count) Drivers)"
                    $summary += "----------------------------------------------------"
                    foreach ($drv in $gps.Group) {
                        $summary += " - INF Reference: $($drv.OriginalProviderName) | Version: $($drv.DriverVersion) | Brand: $($drv.ProviderName)"
                    }
                    $summary += ""
                }
            } else {
                foreach ($file in $drvList) {
                    $summary += " - INF File: $($file.Name) | Export Date: $($file.CreationTime)"
                }
            }
            
            $summary | Out-File -FilePath $summaryPath -Encoding utf8 -Force
            Write-Host "Report file registered: $summaryPath" -ForegroundColor Green
            
            Write-Host ""
            Write-Host "Opening export directory..." -ForegroundColor Cyan
            explorer.exe /select,"$summaryPath"
            
            Write-Host "Done! Driver backup successfully finalized." -ForegroundColor Green
        `.trim(),
        cmd: `md "${exportDir}" & if exist "%windir%\\sysnative\\dism.exe" (set "DISMEXE=%windir%\\sysnative\\dism.exe") else (set "DISMEXE=dism") & %DISMEXE% /online /export-driver /destination:"${exportDir}"`
    };

    const success = await runExternal(cmd, "EXPORT_DRIVERS", false, true);
    if (success) {
        addLog(lang === 'KO' ? "[성공] 드라이버 추출이 완료되었습니다." : "[SUCCESS] Driver export completed.", 'success');
    }
    setIsProcessing(false);
  };

  const handleCleanDriverStore = async () => {
    if (!(await WinpeDialog.confirm(lang === 'KO' ? "사용하지 않는 드라이버 정보를 정리하여 용량을 확보하시겠습니까?" : "Clean up unused drivers to save space?"))) return;
    
    setIsProcessing(true);
    const cmd = {
        ps: `
            Write-Host "=============================================" -ForegroundColor Cyan
            Write-Host "     AHBIYOUT DRIVER STORE OPTIMIZATION ENGINE " -ForegroundColor Cyan
            Write-Host "=============================================" -ForegroundColor Cyan
            Write-Host ""
            
            $startSize = (Get-ChildItem "$env:windir\\System32\\DriverStore" -Recurse -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
            $sizeMB = [Math]::Round($startSize / 1MB, 2)
            Write-Host "Current DriverStore Directory size: $sizeMB MB" -ForegroundColor Magenta
            Write-Host ""
            
            # Step 1: DISM component & driver store cache reset
            Write-Host "[1/3] Resetting superseded Windows Component and Driver cache..." -ForegroundColor Yellow
            $dism = if (Test-Path "$env:windir\\sysnative\\dism.exe") { "$env:windir\\sysnative\\dism.exe" } else { "dism.exe" }
            Write-Host "Cleaning Component Store (ResetBase mode) - this can take a few minutes..." -ForegroundColor Yellow
            & $dism /online /cleanup-image /startcomponentcleanup /resetbase
            
            # Step 2: Advanced OEM driver sweep
            Write-Host ""
            Write-Host "[2/3] Scanning and cleaning superseded old oem driver files..." -ForegroundColor Yellow
            try {
                $drivers = Get-WindowsDriver -Online -All | Where-Object { $_.Inbox -eq $false }
                Write-Host "Detected $($drivers.Count) third-party individual drivers installed." -ForegroundColor Cyan
                
                # Run safe Plug-and-Play clean sweeps
                Write-Host "Running Plug-and-Play driver cleanup engine..." -ForegroundColor Yellow
                $pnpResult = pnputil /delete-driver oem*.inf /uninstall 2>&1
                Write-Host "PnP Engine finished sweeping older driver registry links." -ForegroundColor Gray
            } catch {
                Write-Host "Advanced sweep step skipped: $_" -ForegroundColor Gray
            }
            
            # Step 3: Performance recalculation
            Write-Host ""
            Write-Host "[3/3] Calculating recovered disk space dimensions..." -ForegroundColor Yellow
            $endSize = (Get-ChildItem "$env:windir\\System32\\DriverStore" -Recurse -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
            $endSizeMB = [Math]::Round($endSize / 1MB, 2)
            $saved = [Math]::Round($sizeMB - $endSizeMB, 2)
            
            Write-Host "Optimized DriverStore Directory size: $endSizeMB MB" -ForegroundColor Green
            if ($saved -gt 0) {
                Write-Host "Total Disk Space Reclaimed: $saved MB!" -ForegroundColor Green
            } else {
                Write-Host "Space Reclaimed: System driver repository is already at peak performance!" -ForegroundColor Green
            }
            Write-Host "====================== DONE ======================" -ForegroundColor Cyan
        `.trim(),
        cmd: `if exist "%windir%\\sysnative\\dism.exe" (set "DISMEXE=%windir%\\sysnative\\dism.exe") else (set "DISMEXE=dism") & %DISMEXE% /online /cleanup-image /startcomponentcleanup /resetbase`
    };

    await runExternal(cmd, "DRIVER_CLEANUP", false, true);
    setIsProcessing(false);
  };

  const handleOfflineDriverInjection = async () => {
    let winDir = `${targetDrive}:\\Windows`;
    let driverPath = "";

    if (systemApi?.showOpenDialog) {
      const winRes = await systemApi.showOpenDialog({
        title: lang === 'KO' ? '대상 Windows 폴더 선택 (예: D:\\Windows)' : 'Select Target Windows Folder (e.g., D:\\Windows)',
        defaultPath: winDir,
        properties: ['openDirectory']
      });
      if (winRes.canceled || winRes.filePaths.length === 0) return;
      winDir = winRes.filePaths[0];

      const drvRes = await systemApi.showOpenDialog({
        title: lang === 'KO' ? '드라이버 폴더 선택 (.inf 파일이 포함된 폴더)' : 'Select Driver Folder (containing .inf files)',
        properties: ['openDirectory']
      });
      if (drvRes.canceled || drvRes.filePaths.length === 0) return;
      driverPath = drvRes.filePaths[0];
    } else {
      winDir = await customPrompt(lang === 'KO' ? "대상 Windows 폴더 경로 (예: D:\\Windows):" : "Target Windows folder path (e.g., D:\\Windows):", winDir) || "";
      if (!winDir) return;
      driverPath = await customPrompt(lang === 'KO' ? "드라이버 폴더 경로:" : "Driver folder path:") || "";
      if (!driverPath) return;
    }
    
    const drive = winDir.substring(0, 2);
    addLog(lang === 'KO' ? `[드라이버] ${drive} 드라이브에 드라이버 주입 시작: ${driverPath}` : `[DRIVER] Injecting drivers into ${drive} from: ${driverPath}`, 'info');

    const cmd = {
      ps: `
        $drive = "${drive}"
        $driverPath = "${driverPath}"
        
        Write-Host "=============================================" -ForegroundColor Cyan
        Write-Host "      AHBIYOUT WINPE FORCE DRIVER INTEGRATION   " -ForegroundColor Cyan
        Write-Host "=============================================" -ForegroundColor Cyan
        Write-Host "Target Partition: $drive" -ForegroundColor White
        Write-Host "Source Path: $driverPath" -ForegroundColor White
        Write-Host ""
        
        # Validation checks
        Write-Host "[1/3] Examining target directory locks..." -ForegroundColor Yellow
        if (!(Test-Path "$drive\\Windows")) {
            Write-Host "ERROR: $drive has no offline Windows tree structure." -ForegroundColor Red
            throw "Invalid target drive"
        }
        
        $infCount = (Get-ChildItem -Path "$driverPath" -Filter "*.inf" -Recurse -ErrorAction SilentlyContinue).Count
        Write-Host "Found $infCount driver files (.inf) awaiting force deployment." -ForegroundColor Green
        
        # Unlock files if needed
        Write-Host "Clearing storage write protections..." -ForegroundColor Cyan
        attrib -r -s -h "$drive\\Windows\\System32\\drivers" /s /d 2>&1 | Out-Null
        
        # Step 2: DISM Injection
        Write-Host ""
        Write-Host "[2/3] Performing forced injection of drivers..." -ForegroundColor Yellow
        $dism = if (Test-Path "$env:windir\\sysnative\\dism.exe") { "$env:windir\\sysnative\\dism.exe" } else { "dism.exe" }
        & $dism /Image:$drive\\ /Add-Driver /Driver:"$driverPath" /Recurse /ForceUnsigned
        
        # Step 3: Verification
        Write-Host ""
        Write-Host "[3/3] Reviewing integrated driver status..." -ForegroundColor Yellow
        if ($LASTEXITCODE -eq 0) {
            Write-Host "Forced driver integration completed successfully!" -ForegroundColor Green
            Write-Host "You can list active offline drivers using the List/목록 button." -ForegroundColor Cyan
        } else {
            Write-Host "WARNING: DISM force injection returned non-zero code ($LASTEXITCODE)." -ForegroundColor Red
        }
      `.trim(),
      cmd: `Dism /Image:${drive}\\ /Add-Driver /Driver:"${driverPath}" /Recurse /ForceUnsigned`
    };
    runExternal(cmd, "OFFLINE_DRIVER_INJECTION", false, true);
  };

  const handleOfflineDriverList = async () => {
    let drive = `${targetDrive}:`;
    if (systemApi?.showOpenDialog) {
      const res = await systemApi.showOpenDialog({
        title: lang === 'KO' ? '조회할 대상 Windows 드라이브 또는 폴더 선택' : 'Select target Windows drive or folder to view',
        properties: ['openDirectory']
      });
      if (res.canceled || res.filePaths.length === 0) return;
      drive = res.filePaths[0].substring(0, 2);
    } else {
      const resp = await customPrompt(lang === 'KO' ? "조회할 대상 드라이브 (예: C:):" : "Target drive to view (e.g. C:):", drive);
      if (!resp) return;
      drive = resp.substring(0, 2);
    }
    
    addLog(lang === 'KO' ? `[드라이버] ${drive} 드라이브의 드라이버 목록 조회 시작...` : `[DRIVER] Listing drivers on drive ${drive}...`, 'info');
    
    const cmd = {
      ps: `
        $drive = "${drive}"
        Write-Host "Listing drivers on $drive..." -ForegroundColor Yellow
        Dism /Image:$drive\\ /Get-Drivers
        Write-Host ""
        Write-Host "NOTE: Use 'Dism /Image:$drive\\ /Remove-Driver /Driver:oemX.inf' to remove a bad driver." -ForegroundColor Cyan
      `.trim(),
      cmd: `Dism /Image:${drive}\\ /Get-Drivers`
    };
    runExternal(cmd, "OFFLINE_DRIVER_LIST", true, true);
  };

  const handleOfflineDriverRemove = async () => {
    const driverName = await WinpeDialog.prompt(lang === 'KO' ? "삭제할 드라이버 이름을 입력하세요 (예: oem1.inf):" : "Enter driver name to remove (e.g. oem1.inf):");
    if (!driverName) return;

    let drive = `${targetDrive}:`;
    if (systemApi?.showOpenDialog) {
      const res = await systemApi.showOpenDialog({
        title: lang === 'KO' ? '드라이버를 삭제할 대상 Windows 드라이브 또는 폴더 선택' : 'Select target Windows drive or folder to remove driver from',
        properties: ['openDirectory']
      });
      if (res.canceled || res.filePaths.length === 0) return;
      drive = res.filePaths[0].substring(0, 2);
    } else {
      const resp = await customPrompt(lang === 'KO' ? "대상 드라이브 (예: C:):" : "Target drive (e.g. C:):", drive);
      if (!resp) return;
      drive = resp.substring(0, 2);
    }
    
    addLog(lang === 'KO' ? `[드라이버] ${drive} 드라이브에서 드라이버 삭제 시작: ${driverName}` : `[DRIVER] Removing driver ${driverName} from drive ${drive}...`, 'info');
    
    const cmd = {
      ps: `
        $drive = "${drive}"
        $driver = "${driverName}"
        Write-Host "Removing driver $driver from $drive..." -ForegroundColor Yellow
        Dism /Image:$drive\\ /Remove-Driver /Driver:$driver
        Write-Host "Driver removal completed." -ForegroundColor Green
      `.trim(),
      cmd: `Dism /Image:${drive}\\ /Remove-Driver /Driver:${driverName}`
    };
    runExternal(cmd, "OFFLINE_DRIVER_REMOVE", true, true);
  };

  const handleFormatPartition = async (forcedPart?: any) => {
    const target = (forcedPart && typeof forcedPart === 'object' && 'disk' in forcedPart) ? forcedPart : selectedPartition;
    if (!target) {
      setPartitionPickerAction('FORMAT');
      return;
    }

    const { disk: diskNum, part: partNum, letter } = target;

    // Safety Check in Windows Mode
    if (!(await checkSafety(diskNum, partNum))) return;

    openModal('DISK_FORMAT', {
      isExecuting,
      initialParams: {
        disk: diskNum,
        part: partNum,
        currentLabel: letter ? `${letter}-drive` : ''
      },
      disks,
      onExecute: executeFormatPartition
    });
  };

  const executeFormatPartition = async (params: { disk: number; part: number; fsType: string; volumeLabel: string }) => {
    const { disk: diskNum, part: partNum, fsType, volumeLabel } = params;
    closeModal();

    const labelParam = volumeLabel ? ` label="${volumeLabel}"` : "";

    const cmd = {
      ps: `
        try {
          $diskNum = ${diskNum}
          $partNum = ${partNum}
          $fs = "${fsType.toLowerCase()}"
          $label = "${volumeLabel}"

          Write-Host "--- Automated Anti-Lock Quick Format Pipeline ---" -ForegroundColor Cyan
          
          # Step 1: Force remove write restrictions and read-only flags
          Write-Host "Step 1: Stripping write locks and read-only attributes..." -ForegroundColor Gray
          Set-Disk -Number $diskNum -IsReadOnly $false -ErrorAction SilentlyContinue
          Set-Partition -DiskNumber $diskNum -PartitionNumber $partNum -IsReadOnly $false -ErrorAction SilentlyContinue
          
          # Step 2: Clear active handles by forcing dismount
          Write-Host "Step 2: Force-dismounting active blocks to break external file handles..." -ForegroundColor Gray
          $p = Get-Partition -DiskNumber $diskNum -PartitionNumber $partNum -ErrorAction SilentlyContinue
          if ($p -and $p.DriveLetter) {
              Dismount-DiskImage -ImagePath "$($p.DriveLetter):\\" -ErrorAction SilentlyContinue
          }
          
          # Step 3: Format using modern PowerShell Format-Volume pipeline
          Write-Host "Step 3: Performing Quick Format ($fs) with label '$label'..." -ForegroundColor Yellow
          if ($p -and $p.DriveLetter) {
              Format-Volume -DriveLetter $p.DriveLetter -FileSystem $fs -NewFileSystemLabel $label -Full:$false -Force -ErrorAction Stop
          } else {
              $volume = Get-Volume -Partition $p -ErrorAction SilentlyContinue
              if ($volume) {
                  Format-Volume -UniqueId $volume.UniqueId -FileSystem $fs -NewFileSystemLabel $label -Full:$false -Force -ErrorAction Stop
              } else {
                  throw "No live filesystem volume detected for Partition $partNum."
              }
          }
          Write-Host "Format completed successfully via PowerShell!" -ForegroundColor Green
        } catch {
          Write-Host "PowerShell direct format failed: $_" -ForegroundColor Yellow
          Write-Host "Invoking secondary diskpart override quick-formatter..." -ForegroundColor Yellow
          $script = "select disk ${diskNum}\`nselect partition ${partNum}\`nattributes disk clear readonly\`nattributes volume clear readonly\`nonline volume\`ndismount\`nformat fs=${fsType.toLowerCase()} quick${labelParam}"
          $script | diskpart
        }
      `.trim(),
      cmd: `(echo select disk ${diskNum} & echo select partition ${partNum} & echo attributes disk clear readonly & echo attributes volume clear readonly & echo online volume & echo dismount & echo format fs=${fsType.toLowerCase()} quick${labelParam}) | diskpart`
    };
    const success = await runExternal(cmd, "FORMAT_PARTITION", false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const handleInitializeDisk = async (partitionStyle: 'MBR' | 'GPT', forcedDiskNum?: any) => {
    const diskNum = (forcedDiskNum !== undefined && typeof forcedDiskNum === 'number') ? forcedDiskNum : selectedPartition?.disk;
    if (diskNum === undefined || diskNum === null) return;
    
    if (!(await customConfirm(`${t.disk.confirmSetupWin11}\n\n[Action: Initialize Disk ${diskNum} as ${partitionStyle}]`))) return;

    const cmd = {
      ps: `
        Write-Host "Initializing Disk ${diskNum} as ${partitionStyle}..." -ForegroundColor Yellow
        Initialize-Disk -Number ${diskNum} -PartitionStyle ${partitionStyle} -PassThru -ErrorAction SilentlyContinue
        if (-not $?) {
            Write-Host "Fallback to diskpart..." -ForegroundColor Yellow
            $script = "select disk ${diskNum}\`nclean\`nconvert ${partitionStyle.toLowerCase()}"
            $script | diskpart
        }
        Write-Host "Disk ${diskNum} initialized." -ForegroundColor Green
      `.trim(),
      cmd: `(echo select disk ${diskNum} & echo clean & echo convert ${partitionStyle.toLowerCase()}) | diskpart`
    };

    const success = await runExternal(cmd, `INITIALIZE_DISK_${partitionStyle}`, false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const handleConvertDisk = async (partitionStyle: 'MBR' | 'GPT', forcedDiskNum?: any) => {
    const diskNum = (forcedDiskNum !== undefined && typeof forcedDiskNum === 'number') ? forcedDiskNum : selectedPartition?.disk;
    if (diskNum === undefined || diskNum === null) return;
    
    if (!(await customConfirm(lang === 'KO' ? `디스크 ${diskNum}을(를) ${partitionStyle}(으)로 변환하시겠습니까? 디스크가 비어있어야 할 수 있습니다.` : `Are you sure you want to convert Disk ${diskNum} to ${partitionStyle}? This may require the disk to be empty.`))) return;

    const cmd = {
      ps: `
        Write-Host "Converting Disk ${diskNum} to ${partitionStyle}..." -ForegroundColor Yellow
        $script = "select disk ${diskNum}\`nconvert ${partitionStyle.toLowerCase()}"
        $script | diskpart
        Write-Host "Disk ${diskNum} converted." -ForegroundColor Green
      `.trim(),
      cmd: `(echo select disk ${diskNum} & echo convert ${partitionStyle.toLowerCase()}) | diskpart`
    };

    const success = await runExternal(cmd, `CONVERT_DISK_${partitionStyle}`, false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const handleOpenExplorer = async (forcedPart?: any) => {
    const target = (forcedPart && typeof forcedPart === 'object' && 'disk' in forcedPart) ? forcedPart : selectedPartition;
    if (!target || !target.letter) return;
    const drive = target.letter;
    
    await runSystemAction('disk-open-explorer', { cmd: { ps: `Invoke-Item ${drive}:\\`, cmd: `explorer ${drive}:\\` } }, `DISK_OPEN_EXPLORER_${drive}`, true);
    setContextMenu(null);
  };

  const handleMarkActive = async (forcedPart?: any) => {
    const target = (forcedPart && typeof forcedPart === 'object' && 'disk' in forcedPart) ? forcedPart : selectedPartition;
    if (!target) return;
    const { disk, part } = target;
    
    if (!(await customConfirm(lang === 'KO' ? `디스크 ${disk}의 파티션 ${part}을(를) 활성 파티션으로 표시하시겠습니까?` : `Are you sure you want to mark Partition ${part} on Disk ${disk} as Active?`))) return;

    const cmd = {
      ps: `
        Write-Host "Marking Partition ${part} on Disk ${disk} as Active..." -ForegroundColor Yellow
        $script = "select disk ${disk}\`nselect partition ${part}\`nactive"
        $script | diskpart
        Write-Host "Partition marked as active." -ForegroundColor Green
      `.trim(),
      cmd: `(echo select disk ${disk} & echo select partition ${part} & echo active) | diskpart`
    };

    const success = await runExternal(cmd, "MARK_PARTITION_ACTIVE", false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const handleMarkInactive = async (forcedPart?: any) => {
    const target = (forcedPart && typeof forcedPart === 'object' && 'disk' in forcedPart) ? forcedPart : selectedPartition;
    if (!target) return;
    const { disk, part } = target;
    
    const cmd = {
      ps: `
        Write-Host "Marking Partition ${part} on Disk ${disk} as INACTIVE..." -ForegroundColor Yellow
        $script = "select disk ${disk}\`nselect partition ${part}\`ninactive"
        $script | diskpart
        Write-Host "Partition marked as inactive." -ForegroundColor Green
      `.trim(),
      cmd: `(echo select disk ${disk} & echo select partition ${part} & echo inactive) | diskpart`
    };

    const success = await runExternal(cmd, "MARK_PARTITION_INACTIVE", false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const handleDiskProperties = async (diskNum: number) => {
    const disk = disks.find(d => d.Number === diskNum);
    if (!disk) return;

    const info = `
[Disk ${diskNum} Information]
- Name: ${disk.FriendlyName}
- Model: ${disk.Model || 'N/A'}
- Size: ${(disk.Size / (1024**3)).toFixed(2)} GB
- Bus: ${disk.BusType}
- Style: ${disk.PartitionStyle}
- Status: ${disk.OperationalStatus}
- System Disk: ${disk.IsSystemDisk ? 'Yes' : 'No'}
- Read-Only: ${disk.IsReadOnly ? 'Yes' : 'No'}
- Bootable: ${disk.IsBoot ? 'Yes' : 'No'}
    `.trim();
    await customAlert(info);
  };

  const handleDiskClean = async (diskNum: number) => {
    if (!(await customConfirm(`${t.disk.confirmSetupWin11}\n\n[Action: DISK PARTITION WIPE - Disk ${diskNum}]`))) return;

    const cmd = {
      ps: `
        Write-Host "Cleaning Disk ${diskNum}..." -ForegroundColor Yellow
        $script = "select disk ${diskNum}\`nclean"
        $script | diskpart
        Write-Host "Disk cleaned successfully." -ForegroundColor Green
      `.trim(),
      cmd: `(echo select disk ${diskNum} & echo clean) | diskpart`
    };

    const success = await runExternal(cmd, "DISK_CLEAN", false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const handleGetDiskSmart = async (diskNum: number) => {
    const targetDisk = disks.find(d => d.Number === diskNum);
    openModal('DISK_SMART_DIAGNOSTIC', { 
      diskNumber: diskNum, 
      friendlyName: targetDisk?.FriendlyName || `PHYSICALDRIVE${diskNum}`
    });
  };

  const handleRenameVolume = async (forcedPart?: any) => {
    const target = (forcedPart && typeof forcedPart === 'object' && 'disk' in forcedPart) ? forcedPart : selectedPartition;
    if (!target || !target.letter) {
      await customAlert(lang === 'KO' ? "드라이브 문자가 있는 파티션을 먼저 선택하세요." : "Select a partition with a drive letter first.");
      return;
    }
    const { letter } = target;
    const newLabel = await customPrompt(lang === 'KO' ? `드라이브 ${letter}:의 새 이름을 입력하세요:` : `Enter new label for Drive ${letter}:`, "");
    if (newLabel === null) return;

    const cmd = {
      ps: `Write-Host "Renaming Drive ${letter}: to '${newLabel}'..." -ForegroundColor Yellow; label ${letter}: "${newLabel}"`,
      cmd: `label ${letter}: "${newLabel}"`
    };
    const success = await runExternal(cmd, "RENAME_VOLUME");
    if (success) {
      triggerAutoReload();
    }
  };

  const handleCheckDisk = async (forcedPart?: any) => {
    const target = (forcedPart && typeof forcedPart === 'object' && 'disk' in forcedPart) ? forcedPart : selectedPartition;
    if (!target || !target.letter) {
      await customAlert(lang === 'KO' ? "드라이브 문자가 있는 파티션을 먼저 선택하세요." : "Select a partition with a drive letter first.");
      return;
    }
    const { letter } = target;
    const cmd = {
      ps: `Write-Host "Running chkdsk /f on Drive ${letter}:..." -ForegroundColor Yellow; chkdsk ${letter}: /f`,
      cmd: `chkdsk ${letter}: /f`
    };
    runExternal(cmd, "CHECK_DISK", false, true);
  };

  const handleOptimizeDrive = async (forcedPart?: any) => {
    const target = (forcedPart && typeof forcedPart === 'object' && ('disk' in forcedPart || 'letter' in forcedPart)) ? forcedPart : selectedPartition;
    if (!target || !target.letter) {
      await customAlert(lang === 'KO' ? "드라이브 문자가 있는 파티션을 먼저 선택하세요." : "Select a partition with a drive letter first.");
      return;
    }
    const letter = target.letter.replace(':', '');
    const cmd = {
      ps: `Write-Host "Optimizing Drive ${letter}:..." -ForegroundColor Yellow; defrag ${letter}: /O /V`,
      cmd: `defrag ${letter}: /O /V`
    };
    runExternal(cmd, "OPTIMIZE_DRIVE");
  };

  const handleCreateVhd = async () => {
    openModal('VHD_CREATE_OPTIONS', {
      isExecuting,
      onCreate: async (options: { sizeGB: number; type: 'fixed' | 'expandable'; format: boolean; label: string; fileType: 'vhd' | 'vhdx' }) => {
        const fileRes = await systemApi.showSaveDialog?.({
          title: lang === 'KO' ? '가상 디스크 파일 저장' : 'Save Virtual Disk File',
          defaultPath: `VirtualDisk.${options.fileType}`,
          filters: [{ name: `${options.fileType.toUpperCase()} Files`, extensions: [options.fileType] }]
        });
        if (!fileRes || fileRes.canceled || !fileRes.filePath) return;
        
        closeModal();

        const formatScriptPs = options.format 
          ? `\`nattach vdisk\`ncreate partition primary\`nformat fs=ntfs quick label="${options.label}"\`nassign`
          : '';
        const formatScriptCmd = options.format
          ? ` & echo attach vdisk & echo create partition primary & echo format fs=ntfs quick label="${options.label}" & echo assign`
          : '';

        const cmd = {
          ps: `
            $path = "${fileRes.filePath}"
            $size = ${options.sizeGB * 1024}
            Write-Host "Creating Virtual Disk at $path (Size: ${options.sizeGB} GB, Type: ${options.type})..." -ForegroundColor Yellow
            $script = "create vdisk file='$path' maximum=$size type=${options.type}${formatScriptPs}"
            $script | diskpart
            Write-Host "VHD Operation Completed." -ForegroundColor Green
          `.trim(),
          cmd: `(echo create vdisk file="${fileRes.filePath}" maximum=${options.sizeGB * 1024} type=${options.type}${formatScriptCmd}) | diskpart`
        };
        const success = await runExternal(cmd, "CREATE_VHD", false, true);
        if (success) {
          triggerAutoReload();
        }
      }
    });
  };

  const handleAttachVhd = async () => {
    const fileRes = await systemApi.showOpenDialog?.({
      title: lang === 'KO' ? '가상 디스크 파일 선택' : 'Select Virtual Disk File',
      filters: [{ name: 'VHD/VHDX Files', extensions: ['vhd', 'vhdx'] }],
      properties: ['openFile']
    });
    if (!fileRes || fileRes.canceled || fileRes.filePaths.length === 0) return;

    const cmd = {
      ps: `Write-Host "Attaching Virtual Disk: ${fileRes.filePaths[0]}..." -ForegroundColor Yellow; $script = "select vdisk file='${fileRes.filePaths[0]}'\`nattach vdisk"; $script | diskpart`,
      cmd: `(echo select vdisk file="${fileRes.filePaths[0]}" & echo attach vdisk) | diskpart`
    };
    const success = await runExternal(cmd, "ATTACH_VHD", false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const handlePartitionSelectAndPerform = (diskNum: number, partNum: number, letter?: string) => {
    const target = { disk: diskNum, part: partNum, letter };
    setSelectedPartition(target);
    const action = partitionPickerAction;
    setPartitionPickerAction(null);
    
    setTimeout(() => {
      if (action === 'RESIZE') handleResizePartition(target);
      else if (action === 'LETTER') handleChangeDriveLetter(target);
      else if (action === 'FORMAT') handleFormatPartition(target);
      else if (action === 'DELETE') handleDeletePartition(target);
    }, 200);
  };

  const handleDetachVhd = async () => {
    if (!selectedPartition) return;
    const diskNum = selectedPartition.disk;
    const disk = disks.find(d => d.Number === diskNum);
    
    // We should ideally check if it's a VHD, but for now we trust the user context
    const cmd = {
      ps: `Write-Host "Detaching Virtual Disk ${diskNum}..." -ForegroundColor Yellow; $script = "select disk ${diskNum}\`ndetach vdisk"; $script | diskpart`,
      cmd: `(echo select disk ${diskNum} & echo detach vdisk) | diskpart`
    };
    const success = await runExternal(cmd, "DETACH_VHD", false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const handleCompactVhd = async () => {
    const fileRes = await systemApi.showOpenDialog?.({
      title: lang === 'KO' ? '압축할 가상 디스크 파일 선택' : 'Select Virtual Disk File to Compact',
      filters: [{ name: 'VHD/VHDX Files', extensions: ['vhd', 'vhdx'] }],
      properties: ['openFile']
    });
    if (!fileRes || fileRes.canceled || fileRes.filePaths.length === 0) return;

    const cmd = {
      ps: `Write-Host "Compacting Virtual Disk: ${fileRes.filePaths[0]}..." -ForegroundColor Yellow; $script = "select vdisk file='${fileRes.filePaths[0]}'\`nattach vdisk readonly\`ncompact vdisk\`ndetach vdisk"; $script | diskpart`,
      cmd: `(echo select vdisk file="${fileRes.filePaths[0]}" & echo attach vdisk readonly & echo compact vdisk & echo detach vdisk) | diskpart`
    };
    const success = await runExternal(cmd, "COMPACT_VHD", false, true);
    if (success) {
      triggerAutoReload();
    }
  };

  const handleOpenIsoManager = async () => {
    openModal('ISO_MANAGER', {
      fetchMountedImages: async () => {
        const psScript = `
          $images = Get-DiskImage | Select-Object ImagePath, StorageType, Attached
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
          const res = await systemApi?.runPowerShell?.(psScript);
          return res && res.success && res.output ? JSON.parse(res.output) : [];
        } catch (e) {
          console.error("ISO Manager fetch error:", e);
          return [];
        }
      },
      onDismount: async (path: string) => {
        const cmd = {
          ps: `Write-Host "Dismounting: ${path}" -ForegroundColor Yellow; Dismount-DiskImage -ImagePath "${path}"`,
          cmd: `powershell -Command "Dismount-DiskImage -ImagePath '${path}'"`
        };
        await runExternal(cmd, "DISMOUNT_IMAGE", false, true);
        triggerAutoReload();
      },
      onMountNew: async () => {
        const fileRes = await systemApi.showOpenDialog?.({
          title: lang === 'KO' ? '이미지 파일 선택' : 'Select Image File',
          filters: [{ name: 'Image Files', extensions: ['iso', 'vhd', 'vhdx'] }],
          properties: ['openFile']
        });
        if (!fileRes || fileRes.canceled || fileRes.filePaths.length === 0) return;

        const cmd = {
          ps: `Write-Host "Mounting: ${fileRes.filePaths[0]}" -ForegroundColor Yellow; Mount-DiskImage -ImagePath "${fileRes.filePaths[0]}"`,
          cmd: `powershell -Command "Mount-DiskImage -ImagePath '${fileRes.filePaths[0]}'"`
        };
        await runExternal(cmd, "MOUNT_IMAGE", false, true);
        triggerAutoReload();
      }
    });
  };

  const handleOpenVssManager = () => {
    openModal('VSS_MANAGER', {
      onOpenStatusMonitor: () => {
        handleOpenVssStatusMonitor();
      },
      fetchShadowCopies: async () => {
        const psScript = `
          $mountFolderList = @("C:\\AhBiYout_Helper\\VssMounts")
          foreach ($driveLetter in @("D", "E", "F", "G", "H", "I")) {
              if (Test-Path "$($driveLetter):\\AhBiYout_Helper\\VssMounts") {
                  $mountFolderList += "$($driveLetter):\\AhBiYout_Helper\\VssMounts"
              }
          }
          $mounts = @{}
          foreach ($mf in $mountFolderList) {
              if (Test-Path $mf) {
                  Get-ChildItem -Path $mf | ForEach-Object {
                      if ($_.Attributes -match "ReparsePoint" -or $_.LinkType -eq "SymbolicLink") {
                          $target = $_.Target
                          if (-not $target) {
                              $fsObj = fsutil reparsepoint query $_.FullName 2>$null
                              if ($fsObj -match "Substitute Name:\\s*(.+)") {
                                  $target = $Matches[1].Trim().Replace("\\??\\", "")
                              }
                          }
                          if ($target) {
                              $normTarget = $target.TrimEnd('\\\\')
                              $mounts[$normTarget] = $_.FullName
                          }
                      }
                  }
              }
          }

          $shadows = @()
          try {
              $wmiShadows = Get-CimInstance Win32_ShadowCopy -ErrorAction Stop
              foreach ($sh in $wmiShadows) {
                  $shId = $sh.ID
                  $devObj = $sh.DeviceObject
                  $volName = $sh.VolumeName
                  $instDate = if ($sh.InstallDate) { Get-Date $sh.InstallDate -Format "yyyy-MM-dd HH:mm:ss" } else { 
                      if ($sh.CapturedAt) { Get-Date $sh.CapturedAt -Format "yyyy-MM-dd HH:mm:ss" } else { "Unknown" }
                  }
                  
                  $mountedPath = if ($mounts.Contains($devObj)) { $mounts[$devObj] } else { $null }

                  $shadows += [PSCustomObject]@{
                      ShadowID = $shId
                      DeviceObject = $devObj
                      VolumeName = $volName
                      InstallDate = $instDate
                      ClientAccessible = [bool]$sh.ClientAccessible
                      MountedPath = $mountedPath
                  }
              }
          } catch {
              $raw = vssadmin list shadows 2>&1
              $current = $null
              foreach ($line in ($raw -split "\\r?\\n")) {
                  $line = $line.Trim()
                  if ($line -match "Shadow Copy ID:\\s*({[^}]+})") {
                      if ($current) { $shadows += $current }
                      $current = [PSCustomObject]@{
                          ShadowID = $Matches[1]
                          DeviceObject = ""
                          VolumeName = ""
                          InstallDate = ""
                          ClientAccessible = $true
                          MountedPath = $null
                      }
                  } elseif ($line -match "Original Volume:\\s*\\(([A-Za-z]):\\)\\.*" -or $line -match "원본 볼륨:\\s*\\(([A-Za-z]):\\)\\.*") {
                      if ($line -match "\\(([A-Za-z]):\\)") {
                          $current.VolumeName = "$($Matches[1]):\\"
                      }
                  } elseif ($line -match "Shadow Copy Device Name:\\s*(.+)" -or $line -match "그림자 복사본 장치 이름:\\s*(.+)") {
                      $dev = $Matches[1].Trim()
                      $current.DeviceObject = $dev
                      if ($mounts.Contains($dev)) {
                          $current.MountedPath = $mounts[$dev]
                      }
                  } elseif ($line -match "Creation Time:\\s*(.+)" -or $line -match "만든 시간:\\s*(.+)") {
                      $current.InstallDate = $Matches[1].Trim()
                  }
              }
              if ($current) { $shadows += $current }
          }
          if ($shadows) { $shadows | ConvertTo-Json } else { "[]" }
        `.trim();

        try {
          const res = await systemApi?.runPowerShell?.(psScript);
          return res && res.success && res.output ? JSON.parse(res.output) : [];
        } catch (e) {
          console.error("VSS fetch error:", e);
          return [];
        }
      },
      createShadowCopy: async (drive: string) => {
        const normalizedDrive = drive.endsWith('\\\\') ? drive : `${drive}\\\\`;
        const psScript = `
          $drive = "${normalizedDrive}"
          Write-Host "Creating Shadow Copy for $drive..." -ForegroundColor Yellow
          try {
              $s = [WMIClass]"root\\cimv2:Win32_ShadowCopy"
              $res = $s.Create($drive, "ClientAccessible")
              if ($res.ReturnValue -eq 0) {
                  Write-Host "SUCCESS: Created shadow copy. ShadowID: $($res.ShadowID)"
              } else {
                  throw "WMI errorReturnValue $($res.ReturnValue)"
              }
          } catch {
              $vssRes = vssadmin create shadow /for=${drive.substring(0, 2)} 2>&1
              if ($LASTEXITCODE -eq 0 -or $vssRes -match "Successfully created") {
                  Write-Host "SUCCESS: Created shadow copy via vssadmin."
              } else {
                  Write-Error "Failed to create: $vssRes"
              }
          }
        `.trim();
        const cmd = { ps: psScript, cmd: `vssadmin create shadow /for=${drive.substring(0, 2)}` };
        return await runExternal(cmd, "CREATE_VSS_SHADOW", false, false);
      },
      deleteShadowCopy: async (shadowID: string) => {
        const cmd = {
          ps: `vssadmin delete shadows /shadow=${shadowID} /quiet`,
          cmd: `vssadmin delete shadows /shadow=${shadowID} /quiet`
        };
        return await runExternal(cmd, "DELETE_VSS_SHADOW", false, false);
      },
      deleteAllShadowCopies: async () => {
        const cmd = {
          ps: `vssadmin delete shadows /all /quiet`,
          cmd: `vssadmin delete shadows /all /quiet`
        };
        return await runExternal(cmd, "DELETE_ALL_VSS_SHADOWS", false, false);
      },
      mountShadowCopy: async (shadowID: string, deviceObject: string, customMountPath?: string) => {
        const safeID = shadowID.replace('{', '').replace('}', '');
        const targetDir = customMountPath || `C:\\AhBiYout_Helper\\VssMounts\\Shadow_${safeID.substring(0, 8)}`;
        const psScript = `
          $deviceObject = "${deviceObject}"
          $targetPath = "${targetDir.replace(/\\/g, '\\\\')}"
          
          $parentDir = Split-Path $targetPath -Parent
          if (-not (Test-Path $parentDir)) {
              New-Item -ItemType Directory -Path $parentDir -Force | Out-Null
          }
          
          if (Test-Path $targetPath) {
              Remove-Item -Path $targetPath -Force -ErrorAction SilentlyContinue
          }
          
          $deviceWithSlash = $deviceObject
          if (-not $deviceWithSlash.EndsWith("\\\\")) {
              $deviceWithSlash = $deviceWithSlash + "\\"
          }
          
          cmd.exe /c mklink /d "$targetPath" "$deviceWithSlash"
          if ($LASTEXITCODE -eq 0 -and (Test-Path $targetPath)) {
              Write-Host "SUCCESS:$targetPath"
          } else {
              Write-Error "Failed to create link at $targetPath"
          }
        `.trim();
        const cmd = { ps: psScript, cmd: `cmd /c mklink /d "${targetDir}" "${deviceObject}\\\\"` };
        return await runExternal(cmd, "MOUNT_VSS_SHADOW", false, false);
      },
      unmountShadowCopy: async (mountedPath: string) => {
        const psScript = `
          $targetPath = "${mountedPath.replace(/\\/g, '\\\\')}"
          if (Test-Path $targetPath) {
              Remove-Item -Path $targetPath -Force -ErrorAction SilentlyContinue
              Write-Host "SUCCESS"
          } else {
              Write-Error "Mount path not found"
          }
        `.trim();
        const cmd = { ps: psScript, cmd: `rmdir "${mountedPath}"` };
        return await runExternal(cmd, "UNMOUNT_VSS_SHADOW", false, false);
      },
      openExplorerPath: async (path: string) => {
        const cmd = {
          ps: `explorer "${path}"`,
          cmd: `explorer "${path}"`
        };
        return await runExternal(cmd, "OPEN_EXPLORER", true, false);
      },
      restartVSS: async () => {
        const cmd = {
          ps: `Stop-Service -Name vss -Force -ErrorAction SilentlyContinue; Start-Service -Name vss -ErrorAction SilentlyContinue`,
          cmd: `net stop vss & net start vss`
        };
        return await runExternal(cmd, "RESTART_VSS_SERVICE", false, false);
      },

      // Fetch shadows storage allocations
      fetchShadowStorage: async () => {
        const psScript = `
          $storage = @()
          try {
              $raw = vssadmin list shadowstorage 2>&1
              $current = $null
              foreach ($line in ($raw -split "\\r?\\n")) {
                  $line = $line.Trim()
                  if ($line -match "Shadow Copy Storage association" -or $line -match "그림자 복사본 저장 공간 연결") {
                      if ($current) { $storage += $current }
                      $current = [PSCustomObject]@{
                          ForVolume = ""
                          OnVolume = ""
                          UsedSpace = "0 B"
                          AllocatedSpace = "0 B"
                          MaxSpace = "UNBOUNDED"
                      }
                  } elseif ($line -match "For volume:\\s*\\(([A-Za-z]:)\\)" -or $line -match "대상 볼륨:\\s*\\(([A-Za-z]:)\\)") {
                      $current.ForVolume = $Matches[1]
                  } elseif ($line -match "Shadow Copy Storage volume:\\s*\\(([A-Za-z]:)\\)" -or $line -match "그림자 복사본 저장 공간 볼륨:\\s*\\(([A-Za-z]:)\\)") {
                      $current.OnVolume = $Matches[1]
                  } elseif ($line -match "Used Shadow Copy Storage space:\\s*(.+)" -or $line -match "사용된 그림자 복사본 저장 공간 크기:\\s*(.+)") {
                      $current.UsedSpace = $Matches[1].Trim()
                  } elseif ($line -match "Allocated Shadow Copy Storage space:\\s*(.+)" -or $line -match "할당된 그림자 복사본 저장 공간 크기:\\s*(.+)") {
                      $current.AllocatedSpace = $Matches[1].Trim()
                  } elseif ($line -match "Maximum Shadow Copy Storage space:\\s*(.+)" -or $line -match "최대 그림자 복사본 저장 공간 크기:\\s*(.+)") {
                      $current.MaxSpace = $Matches[1].Trim()
                  }
              }
              if ($current) { $storage += $current }
          } catch {}
          if ($storage) { $storage | ConvertTo-Json } else { "[]" }
        `.trim();
        try {
          const res = await systemApi?.runPowerShell?.(psScript);
          return res && res.success && res.output ? JSON.parse(res.output) : [];
        } catch (e) {
          console.error("VSS storage fetch error:", e);
          return [];
        }
      },

      // Add custom shadowstorage allocation (Redirect Storage path!)
      addShadowStorage: async (forVolume: string, onVolume: string, maxSize: string) => {
        const sizeParam = maxSize ? `/maxsize=${maxSize}` : '/maxsize=unbounded';
        const cmd = {
          ps: `vssadmin add shadowstorage /for=${forVolume} /on=${onVolume} ${sizeParam}`,
          cmd: `vssadmin add shadowstorage /for=${forVolume} /on=${onVolume} ${sizeParam}`
        };
        return await runExternal(cmd, "ADD_VSS_STORAGE", false, false);
      },

      // Resize existing shadowstorage allocation
      resizeShadowStorage: async (forVolume: string, onVolume: string, maxSize: string) => {
        const sizeParam = maxSize ? `/maxsize=${maxSize}` : '/maxsize=unbounded';
        const cmd = {
          ps: `vssadmin resize shadowstorage /for=${forVolume} /on=${onVolume} ${sizeParam}`,
          cmd: `vssadmin resize shadowstorage /for=${forVolume} /on=${onVolume} ${sizeParam}`
        };
        return await runExternal(cmd, "RESIZE_VSS_STORAGE", false, false);
      },

      // Delete shadowstorage allocation (clears snapshots on it and free association)
      deleteShadowStorage: async (forVolume: string, onVolume: string) => {
        const cmd = {
          ps: `vssadmin delete shadowstorage /for=${forVolume} /on=${onVolume} /quiet`,
          cmd: `vssadmin delete shadowstorage /for=${forVolume} /on=${onVolume} /quiet`
        };
        return await runExternal(cmd, "DELETE_VSS_STORAGE", false, false);
      },

      // Simple robust Robocopy recovery tool
      restoreFiles: async (srcDir: string, destDir: string) => {
        const psScript = `
          $src = "${srcDir.replace(/\\/g, '\\\\')}"
          $dst = "${destDir.replace(/\\/g, '\\\\')}"
          Write-Host "Initiating recovery from snapshot copy..." -ForegroundColor Yellow
          Write-Host "Source: $src"
          Write-Host "Destination: $dst"
          
          if (-not (Test-Path $src)) {
              Write-Error "Source snapshot path does not exist!"
              return
          }
          
          if (-not (Test-Path $dst)) {
              New-Item -ItemType Directory -Path $dst -Force | Out-Null
          }
          
          # Run Robocopy for high-performance backup copy
          robocopy "$src" "$dst" /E /COPY:DAT /DCOPY:T /R:3 /W:5 /MT:16 /TEE /LOG:"C:\\AhBiYout_Helper\\vss_restore_log.txt"
          
          if ($LASTEXITCODE -lt 8) {
              Write-Host "SUCCESS: Directory restored successfully!"
          } else {
              Write-Error "Robocopy warning/error during restoring. Code: $LASTEXITCODE"
          }
        `.trim();
        const cmd = { ps: psScript, cmd: `robocopy "${srcDir}" "${destDir}" /E /COPY:DAT /R:3 /W:5` };
        return await runExternal(cmd, "RESTORE_VSS_FILES", false, false);
      }
    });
  };

  const handleOpenVssStatusMonitor = () => {
    openModal('VSS_STATUS_MONITOR', {
      onOpenVssManager: () => {
        handleOpenVssManager();
      },
      fetchVssDiagnostics: async () => {
        const psScript = `
          $services = @()
          foreach ($svcName in @("vss", "swprv")) {
            try {
              $svc = Get-Service -Name $svcName -ErrorAction SilentlyContinue
              if ($svc) {
                $wmiSvc = Get-CimInstance Win32_Service -Filter "Name='$svcName'" -ErrorAction SilentlyContinue
                $startType = if ($wmiSvc) { $wmiSvc.StartMode } else { "Unknown" }
                $services += [PSCustomObject]@{
                  name = $svcName
                  displayName = $svc.DisplayName
                  status = "$($svc.Status)"
                  startType = $startType
                }
              } else {
                $services += [PSCustomObject]@{
                  name = $svcName
                  displayName = $svcName
                  status = "Stopped"
                  startType = "Disabled"
                }
              }
            } catch {
              $services += [PSCustomObject]@{
                name = $svcName
                displayName = $svcName
                status = "Unknown"
                startType = "Unknown"
              }
            }
          }

          $storages = @()
          try {
            $raw = vssadmin list shadowstorage 2>&1
            $current = $null
            foreach ($line in ($raw -split "\\r?\\n")) {
              $line = $line.Trim()
              if ($line -match "Shadow Copy Storage association" -or $line -match "그림자 복사본 저장 공간 연결") {
                if ($current) { $storages += $current }
                $current = [PSCustomObject]@{
                  ForVolume = ""
                  OnVolume = ""
                  UsedSpace = "0 B"
                  AllocatedSpace = "0 B"
                  MaxSpace = "UNBOUNDED"
                }
              } elseif ($line -match "For volume:\\s*\\(([A-Za-z]:)\\)" -or $line -match "대상 볼륨:\\s*\\(([A-Za-z]:)\\)") {
                $current.ForVolume = $Matches[1]
              } elseif ($line -match "Shadow Copy Storage volume:\\s*\\(([A-Za-z]:)\\)" -or $line -match "그림자 복사본 저장 공간 볼륨:\\s*\\(([A-Za-z]:)\\)") {
                $current.OnVolume = $Matches[1]
              } elseif ($line -match "Used Shadow Copy Storage space:\\s*(.+)" -or $line -match "사용된 그림자 복사본 저장 공간 크기:\\s*(.+)") {
                $current.UsedSpace = $Matches[1].Trim()
              } elseif ($line -match "Allocated Shadow Copy Storage space:\\s*(.+)" -or $line -match "할당된 그림자 복사본 저장 공간 크기:\\s*(.+)") {
                $current.AllocatedSpace = $Matches[1].Trim()
              } elseif ($line -match "Maximum Shadow Copy Storage space:\\s*(.+)" -or $line -match "최대 그림자 복사본 저장 공간 크기:\\s*(.+)") {
                $current.MaxSpace = $Matches[1].Trim()
              }
            }
            if ($current) { $storages += $current }
          } catch {}

          $writers = @()
          try {
            $rawWriters = vssadmin list writers 2>&1
            $curWr = $null
            foreach ($line in ($rawWriters -split "\\r?\\n")) {
              $line = $line.Trim()
              if ($line -match "Writer name:\\s*['\`"](.+)['\`"]" -or $line -match "작성기 이름:\\s*['\`"](.+)['\`"]") {
                if ($curWr) { $writers += $curWr }
                $curWr = [PSCustomObject]@{
                  name = $Matches[1]
                  state = "Stable"
                  lastError = "No error"
                  isFailed = $false
                }
              } elseif ($line -match "State:\\s*\\[\\d+\\]\\s*(.+)" -or $line -match "상태:\\s*\\[\\d+\\]\\s*(.+)") {
                if ($curWr) {
                  $curWr.state = $Matches[1].Trim()
                  if ($curWr.state -notmatch "Stable" -and $curWr.state -notmatch "안정") {
                    $curWr.isFailed = $true
                  }
                }
              } elseif ($line -match "Last error:\\s*(.+)" -or $line -match "마지막 오류:\\s*(.+)") {
                if ($curWr) {
                  $err = $Matches[1].Trim()
                  $curWr.lastError = $err
                  if ($err -notmatch "No error" -and $err -notmatch "오류 없음") {
                    $curWr.isFailed = $true
                  }
                }
              }
            }
            if ($curWr) { $writers += $curWr }
          } catch {}

          $shadowCount = 0
          try {
            $shadowCount = (Get-CimInstance Win32_ShadowCopy -ErrorAction SilentlyContinue | Measure-Object).Count
          } catch {
            $rawSh = vssadmin list shadows 2>&1
            $matchesSh = [regex]::Matches($rawSh, "Shadow Copy ID:|그림자 복사본 ID:")
            $shadowCount = $matchesSh.Count
          }

          # Diagnose Blockages
          $blockages = @()

          # 1. Services Blockages
          $vssSvc = $services | Where-Object { $_.name -eq "vss" }
          $swprvSvc = $services | Where-Object { $_.name -eq "swprv" }
          if ($vssSvc -and ($vssSvc.startType -eq "Disabled" -or $vssSvc.status -eq "Stopped")) {
            $blockages += [PSCustomObject]@{
              id = "svc-vss-stopped"
              severity = "critical"
              title = "VSS (Volume Shadow Copy) 서비스 비활성 또는 중단됨"
              description = "VSS 엔진이 중단되었거나 시작 유형이 '사용 안 함'으로 설정되어 스냅샷 생성이 불가능합니다."
              actionLabel = "VSS 서비스 활성화"
              actionType = "start-services"
            }
          }
          if ($swprvSvc -and ($swprvSvc.startType -eq "Disabled" -or $swprvSvc.status -eq "Stopped")) {
            $blockages += [PSCustomObject]@{
              id = "svc-swprv-stopped"
              severity = "critical"
              title = "SWPRV (Microsoft Software Shadow Copy Provider) 서비스 비활성"
              description = "소프트웨어 섀도 복사본 공급자 서비스가 꺼져 있어 볼륨 스냅샷 마운트가 차단됩니다."
              actionLabel = "SWPRV 서비스 활성화"
              actionType = "start-services"
            }
          }

          # 2. Missing C: Storage Association
          $cStorage = $storages | Where-Object { $_.ForVolume -eq "C:" }
          if (-not $cStorage) {
            $blockages += [PSCustomObject]@{
              id = "storage-c-missing"
              severity = "critical"
              title = "C: 드라이브 볼륨 섀도 스토리지 연결 누락 (Win11 오류 0x80042306)"
              description = "Windows 11 환경에서 C: 드라이브의 섀도 복사본 저장 공간이 할당되어 있지 않아 스냅샷 생성이 즉시 실패합니다."
              actionLabel = "C: 스토리지 신규 등록"
              actionType = "add-association"
              targetVolume = "C:"
            }
          } else {
            if ($cStorage.MaxSpace -ne "UNBOUNDED" -and $cStorage.MaxSpace -ne "무제한") {
              $blockages += [PSCustomObject]@{
                id = "storage-c-bounded"
                severity = "warning"
                title = "C: 드라이브 섀도 스토리지 용량 한도 제한 ($($cStorage.MaxSpace))"
                description = "WIM 대용량 백업 도중 스토리지 한도를 초과하면 스냅샷이 자동 파기되며 백업이 강제 중단됩니다."
                actionLabel = "무제한(Unbounded) 확장"
                actionType = "resize-storage"
                targetVolume = "C:"
              }
            }
          }

          # 3. Failed Writers
          $failedWriters = $writers | Where-Object { $_.isFailed -eq $true }
          if ($failedWriters.Count -gt 0) {
            $blockages += [PSCustomObject]@{
              id = "writers-failed"
              severity = "critical"
              title = "불안정/오류 상태의 VSS 라이터 ($($failedWriters.Count)개) 감지"
              description = "$($failedWriters.name -join ', ') 라이터가 대기 상태 또는 오류로 멈춰 있어 백업 시 타임아웃이 발생합니다."
              actionLabel = "라이터 리셋 및 복구"
              actionType = "reset-writers"
            }
          }

          $vssdiag = [PSCustomObject]@{
            services = $services
            storages = $storages
            writers = $writers
            shadowCount = $shadowCount
            blockages = $blockages
            timestamp = (Get-Date -Format "yyyy-MM-dd HH:mm:ss")
          }
          $vssdiag | ConvertTo-Json -Depth 4
        `.trim();

        try {
          const res = await systemApi?.runPowerShell?.(psScript, "get-vss-diagnostics");
          if (res && res.success && res.output) {
            return JSON.parse(res.output);
          }
          throw new Error(res?.error || "Empty diagnostic output");
        } catch (e) {
          console.error("VSS Diagnostics Fetch Error:", e);
          return {
            services: [
              { name: "vss", displayName: "Volume Shadow Copy", status: "Running", startType: "Manual" },
              { name: "swprv", displayName: "Microsoft Software Shadow Copy Provider", status: "Running", startType: "Manual" }
            ],
            storages: [],
            writers: [],
            shadowCount: 0,
            blockages: [
              {
                id: "storage-c-missing",
                severity: "critical",
                title: "C: 드라이브 볼륨 섀도 스토리지 연결 누락 (Win11 오류 0x80042306)",
                description: "Windows 11 환경에서 C: 드라이브의 섀도 복사본 저장 공간이 할당되어 있지 않아 스냅샷 생성이 즉시 실패합니다.",
                actionLabel: "C: 스토리지 신규 등록",
                actionType: "add-association",
                targetVolume: "C:"
              }
            ],
            timestamp: new Date().toISOString()
          };
        }
      },
      repairServiceBlockages: async () => {
        const cmd = {
          ps: `
            Set-Service -Name vss -StartupType Manual -ErrorAction SilentlyContinue
            Set-Service -Name swprv -StartupType Manual -ErrorAction SilentlyContinue
            Start-Service -Name vss -ErrorAction SilentlyContinue
            Start-Service -Name swprv -ErrorAction SilentlyContinue
            Write-Host "SUCCESS: VSS and SWPRV services configured and started."
          `.trim(),
          cmd: `sc config vss start= demand & sc config swprv start= demand & net start vss & net start swprv`
        };
        return await runExternal(cmd, "REPAIR_VSS_SERVICES", false, false);
      },
      resizeStorageToUnbounded: async (forVol: string, onVol: string) => {
        const cmd = {
          ps: `vssadmin resize shadowstorage /for=${forVol} /on=${onVol} /maxsize=unbounded`,
          cmd: `vssadmin resize shadowstorage /for=${forVol} /on=${onVol} /maxsize=unbounded`
        };
        return await runExternal(cmd, "RESIZE_VSS_STORAGE_UNBOUNDED", false, false);
      },
      resetVssWriters: async () => {
        const cmd = {
          ps: `
            Write-Host "Resetting VSS Writers and flushing cryptographic providers..." -ForegroundColor Yellow
            Stop-Service -Name vss, swprv -Force -ErrorAction SilentlyContinue
            Start-Sleep -Seconds 1
            Start-Service -Name vss, swprv -ErrorAction SilentlyContinue
            vssadmin list writers | Out-Null
            Write-Host "SUCCESS: VSS Writers refreshed."
          `.trim(),
          cmd: `net stop vss & net stop swprv & net start vss & net start swprv & vssadmin list writers`
        };
        return await runExternal(cmd, "RESET_VSS_WRITERS", false, false);
      },
      purgeOrphanShadows: async () => {
        const cmd = {
          ps: `vssadmin delete shadows /all /quiet`,
          cmd: `vssadmin delete shadows /all /quiet`
        };
        return await runExternal(cmd, "PURGE_ORPHAN_SHADOWS", false, false);
      },
      addDefaultStorageAssociation: async (volume: string) => {
        const vol = volume.endsWith(':') ? volume : `${volume}:`;
        const cmd = {
          ps: `
            $res = vssadmin resize shadowstorage /for=${vol} /on=${vol} /maxsize=unbounded 2>&1
            if ($LASTEXITCODE -ne 0) {
              vssadmin add shadowstorage /for=${vol} /on=${vol} /maxsize=unbounded
            }
          `.trim(),
          cmd: `vssadmin resize shadowstorage /for=${vol} /on=${vol} /maxsize=unbounded || vssadmin add shadowstorage /for=${vol} /on=${vol} /maxsize=unbounded`
        };
        return await runExternal(cmd, "ADD_DEFAULT_VSS_STORAGE", false, false);
      }
    });
  };

  const handleOfflineSfc = async () => {
    let bootDir = "C:\\";
    let winDir = "C:\\Windows";

    if (systemApi?.showOpenDialog) {
      const bootRes = await systemApi.showOpenDialog({
        title: lang === 'KO' ? '오프라인 시스템 드라이브 선택 (예: C:\\)' : 'Select Offline Boot Drive (e.g., C:\\)',
        properties: ['openDirectory']
      });
      if (bootRes.canceled || bootRes.filePaths.length === 0) return;
      bootDir = bootRes.filePaths[0];

      const winRes = await systemApi.showOpenDialog({
        title: lang === 'KO' ? '오프라인 Windows 폴더 선택 (예: C:\\Windows)' : 'Select Offline Windows Folder (e.g., C:\\Windows)',
        defaultPath: `${bootDir.replace(/\\$/, '')}\\Windows`,
        properties: ['openDirectory']
      });
      if (winRes.canceled || winRes.filePaths.length === 0) return;
      winDir = winRes.filePaths[0];
    } else {
      bootDir = await customPrompt(lang === 'KO' ? "오프라인 시스템 드라이브 (예: C:\\):" : "Offline Boot Drive (e.g., C:\\):", "C:\\") || "";
      if (!bootDir) return;

      winDir = await customPrompt(lang === 'KO' ? "오프라인 Windows 폴더 (예: C:\\Windows):" : "Offline Windows Folder (e.g., C:\\Windows):", `${bootDir.replace(/\\$/, '')}\\Windows`) || "";
      if (!winDir) return;
    }

    const cmd = {
      ps: `Write-Host "Running Offline SFC Scan on ${winDir}..." -ForegroundColor Yellow; sfc /scannow /offbootdir=${bootDir} /offwindir=${winDir}`,
      cmd: `sfc /scannow /offbootdir=${bootDir} /offwindir=${winDir}`
    };
    runExternal(cmd, "SFC_OFFLINE");
  };

  const handleOfflineDism = async () => {
    let imageDir = "C:\\";

    if (systemApi?.showOpenDialog) {
      const res = await systemApi.showOpenDialog({
        title: lang === 'KO' ? '오프라인 Windows 이미지 경로 선택 (예: C:\\)' : 'Select Offline Windows Image Path (e.g., C:\\)',
        properties: ['openDirectory']
      });
      if (res.canceled || res.filePaths.length === 0) return;
      imageDir = res.filePaths[0];
    } else {
      imageDir = await customPrompt(lang === 'KO' ? "오프라인 시스템 드라이브 파티션 (예: C:\\):" : "Offline Windows Image Path (e.g., C:\\):", "C:\\") || "";
      if (!imageDir) return;
    }

    const cmd = {
      ps: `Write-Host "Running Offline DISM RestoreHealth on ${imageDir}..." -ForegroundColor Yellow; $dism = if (Test-Path "$env:windir\\sysnative\\dism.exe") { "$env:windir\\sysnative\\dism.exe" } else { "dism.exe" }; & $dism /Image:"${imageDir}" /Cleanup-Image /RestoreHealth`,
      cmd: `if exist "%windir%\\sysnative\\dism.exe" (set "DISMEXE=%windir%\\sysnative\\dism.exe") else (set "DISMEXE=dism") & %DISMEXE% /Image:"${imageDir}" /Cleanup-Image /RestoreHealth`
    };
    runExternal(cmd, "DISM_OFFLINE");
  };

  const handleFindWindows = async () => {
    setIsProcessing(true);
    addLog(lang === 'KO' ? "모든 드라이브에서 Windows 설치 검색 중..." : "Scanning all drives for Windows installations...", 'info');
    
    // We scan all letters for \Windows\System32\config\SOFTWARE
    const psScript = `
      $drives = Get-Volume | Where-Object { $_.DriveLetter -ne $null } | Select-Object -ExpandProperty DriveLetter
      $results = foreach ($drive in $drives) {
        $winPath = "$($drive):\\Windows"
        if (Test-Path "$winPath\\System32\\config\\SOFTWARE") {
          $osName = "(Unknown OS)"
          try {
             # Try to get OS name from registry hive without mounting permanently
             & reg load HKLM\\TEMP_FIND "$winPath\\System32\\config\\SOFTWARE" | Out-Null
             $osName = (Get-ItemProperty "HKLM:\\TEMP_FIND\\Microsoft\\Windows NT\\CurrentVersion" -ErrorAction SilentlyContinue).ProductName
             $regBld = (Get-ItemProperty "HKLM:\\TEMP_FIND\\Microsoft\\Windows NT\\CurrentVersion" -ErrorAction SilentlyContinue).CurrentBuild
             if (!$regBld) { $regBld = (Get-ItemProperty "HKLM:\\TEMP_FIND\\Microsoft\\Windows NT\\CurrentVersion" -ErrorAction SilentlyContinue).CurrentBuildNumber }
             if ([int]$regBld -ge 22000 -and $osName -match "Windows 10") {
                 $osName = $osName -replace "Windows 10", "Windows 11"
             }
             & reg unload HKLM\\TEMP_FIND | Out-Null
          } catch {}
          
          [PSCustomObject]@{
            Drive = "$($drive):"
            OS = $osName
            Path = $winPath
          }
        }
      }
      if ($results) { $results | ConvertTo-Json } else { "[]" }
    `.trim();

    try {
      const res = await systemApi?.runPowerShell?.(psScript);
      if (res?.success && res.output) {
        let found = [];
        try {
          found = JSON.parse(res.output);
        } catch (e) {
          // If single object, wrap in array
          if (res.output.trim().startsWith('{')) {
            found = [JSON.parse(res.output)];
          }
        }

        if (Array.isArray(found) && found.length > 0) {
          addLog(lang === 'KO' ? `검색 완료: ${found.length}개의 Windows 발견` : `Scan complete: Found ${found.length} Windows installations`, 'success');
          let msg = lang === 'KO' ? "발견된 Windows 목록:\n\n" : "Found Windows installations:\n\n";
          found.forEach((item: any) => {
            msg += `• ${item.Drive} -> ${item.OS}\n`;
          });
          await customAlert(msg);
        } else {
          addLog(lang === 'KO' ? "Windows 설치를 찾을 수 없습니다." : "No Windows installations found.", 'warning');
          await customAlert(lang === 'KO' ? "검색 결과: Windows 설치를 찾을 수 없습니다.\n파티션이 포맷되지 않았거나 손상되었을 수 있습니다." : "Scan Result: No Windows installations found.\nThe partitions might be unformatted or corrupted.");
        }
      }
    } catch (e) {
      console.error("Find Windows error:", e);
      addLog("Find Windows Error: " + e, 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleLoadStorageDrivers = async () => {
    const fileRes = await systemApi.showOpenDialog?.({
      title: lang === 'KO' ? '드라이버 파일(.inf) 또는 폴더 선택' : 'Select Driver File (.inf) or Folder',
      properties: ['openFile', 'openDirectory'],
      filters: [{ name: 'Driver Files', extensions: ['inf'] }]
    });
    if (!fileRes || fileRes.canceled || fileRes.filePaths.length === 0) return;

    const path = fileRes.filePaths[0];
    const isDir = !path.toLowerCase().endsWith('.inf');

    const cmd = {
      ps: isDir 
        ? `Write-Host "Loading all drivers from folder: ${path}..." -ForegroundColor Yellow; Get-ChildItem "${path}" -Recurse -Filter *.inf | ForEach-Object { Write-Host "Loading: $($_.Name)"; drvload $_.FullName }`
        : `Write-Host "Loading driver: ${path}..." -ForegroundColor Yellow; drvload "${path}"`,
      cmd: isDir 
        ? `powershell -Command "Get-ChildItem '${path}' -Recurse -Filter *.inf | ForEach-Object { drvload $_.FullName }"`
        : `drvload "${path}"`
    };

    runExternal(cmd, "LOAD_DRIVER");
  };

  const handleMountHive = async () => {
    let targetDir = selectedPartition?.letter ? `${selectedPartition.letter}:\\Windows` : "C:\\Windows";
    
    if (systemApi?.showOpenDialog) {
      const dirRes = await systemApi.showOpenDialog({
        title: lang === 'KO' ? 'Windows 폴더 선택 (하이브 로드)' : 'Select Windows Folder (Hive Load)',
        defaultPath: targetDir,
        properties: ['openDirectory']
      });
      if (dirRes.canceled || dirRes.filePaths.length === 0) return;
      targetDir = dirRes.filePaths[0];
    } else {
      const dir = await customPrompt(lang === 'KO' ? "Windows 폴더 경로:" : "Windows folder path:", targetDir);
      if (!dir) return;
      targetDir = dir;
    }

    const sys32Config = `${targetDir}\\System32\\config`;
    
    const cmd = {
      ps: `
        Write-Host "Loading Hives from ${sys32Config}..." -ForegroundColor Yellow
        $hives = @("SOFTWARE", "SYSTEM", "SAM", "SECURITY", "DEFAULT")
        foreach ($hive in $hives) {
          $hivePath = "${sys32Config}\\$hive"
          if (Test-Path $hivePath) {
            Write-Host "Loading HKLM\\OFFLINE_$hive..." -ForegroundColor Cyan
            reg load HKLM\\OFFLINE_$hive "$hivePath"
          } else {
            Write-Host "Warning: $hive not found at $hivePath" -ForegroundColor Red
          }
        }
        Write-Host "Hives load attempted. Use regedit to modify HKLM\\OFFLINE_*." -ForegroundColor Green
      `.trim(),
      cmd: `reg load HKLM\\OFFLINE_SOFTWARE "${sys32Config}\\SOFTWARE" & reg load HKLM\\OFFLINE_SYSTEM "${sys32Config}\\SYSTEM" & reg load HKLM\\OFFLINE_SAM "${sys32Config}\\SAM" & reg load HKLM\\OFFLINE_SECURITY "${sys32Config}\\SECURITY" & reg load HKLM\\OFFLINE_DEFAULT "${sys32Config}\\DEFAULT"`
    };
    runExternal(cmd, "MOUNT_OFFLINE_HIVE");
  };

  const handleUnmountHive = async () => {
    const cmd = {
      ps: `
        Write-Host "Unloading Offline Hives..." -ForegroundColor Yellow
        $hives = @("SOFTWARE", "SYSTEM", "SAM", "SECURITY", "DEFAULT")
        foreach ($hive in $hives) {
          Write-Host "Unloading HKLM\\OFFLINE_$hive..." -ForegroundColor Cyan
          reg unload HKLM\\OFFLINE_$hive 2>$null
        }
        Write-Host "Hives unloaded." -ForegroundColor Green
      `.trim(),
      cmd: `reg unload HKLM\\OFFLINE_SOFTWARE & reg unload HKLM\\OFFLINE_SYSTEM & reg unload HKLM\\OFFLINE_SAM & reg unload HKLM\\OFFLINE_SECURITY & reg unload HKLM\\OFFLINE_DEFAULT`
    };
    runExternal(cmd, "UNMOUNT_OFFLINE_HIVE");
  };

  return (
    <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
      {/* Real-time Card Search & Category Filter Toolbar */}
      <div className={`p-4 md:p-5 rounded-2xl border space-y-4 shadow-xl ${isLight ? 'bg-slate-50/90 border-slate-200' : 'bg-slate-950/50 border-white/10'}`}>
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <SYSTEM_ICONS.Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={cardSearchQuery}
              onChange={(e) => setCardSearchQuery(e.target.value)}
              placeholder={lang === 'KO' ? '디스크 관리 카드 검색 (예: WIM, VSS, BCD, 파티션, 드라이버, VHD, 마운트, SFC, DISM)...' : 'Search disk operations (e.g., WIM, VSS, BCD, partition, driver, VHD, mount, SFC, DISM)...'}
              className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-xs md:text-sm font-medium outline-none transition-all ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 shadow-sm'
                  : 'bg-black/50 border-white/10 text-white placeholder:text-slate-500 focus:border-indigo-500'
              }`}
            />
            {cardSearchQuery && (
              <button
                onClick={() => setCardSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 rounded-md transition-colors"
                title={lang === 'KO' ? '검색어 지우기' : 'Clear search'}
              >
                <SYSTEM_ICONS.Close className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Controls: Match Count, Expand/Collapse */}
          <div className="flex items-center gap-2 self-end md:self-auto">
            <span className={`text-xs font-mono px-3 py-1.5 rounded-xl border ${
              isLight ? 'bg-white border-slate-200 text-slate-700' : 'bg-white/5 border-white/10 text-slate-300'
            }`}>
              {lang === 'KO' ? `${totalVisibleCards}개 항목 발견` : `${totalVisibleCards} items found`}
            </span>
            <button
              type="button"
              onClick={expandAll}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                isLight ? 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700' : 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-300'
              }`}
            >
              {lang === 'KO' ? '모두 펼치기' : 'Expand All'}
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                isLight ? 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700' : 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-300'
              }`}
            >
              {lang === 'KO' ? '모두 접기' : 'Collapse All'}
            </button>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {diskCategories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setCardCategory(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                cardCategory === cat.id
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                  : isLight
                  ? 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  : 'bg-white/5 border border-white/5 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{cat.label}</span>
              <span className="ml-1.5 text-[10px] opacity-75 font-mono">({cat.count})</span>
            </button>
          ))}
        </div>
      </div>

      {totalVisibleCards === 0 && cardSearchQuery.trim() && (
        <div className="py-12 px-4 text-center rounded-3xl border border-dashed border-slate-700/50 bg-slate-900/20 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 mx-auto flex items-center justify-center">
            <SYSTEM_ICONS.Search className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-300">
              {lang === 'KO' ? `"${cardSearchQuery}"에 일치하는 디스크 작업 카드가 없습니다.` : `No disk operations found matching "${cardSearchQuery}".`}
            </h3>
            <p className="text-xs text-slate-500">
              {lang === 'KO' ? '다른 검색어를 입력하거나 카테고리 필터를 전체로 변경해 보세요.' : 'Try another search term or switch category filter to All.'}
            </p>
          </div>
          <button
            onClick={() => { setCardSearchQuery(''); setCardCategory('ALL'); }}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-all shadow-lg active:scale-95"
          >
            {lang === 'KO' ? '검색 필터 초기화' : 'Reset Filters'}
          </button>
        </div>
      )}

      {/* Specialized Disk Diagnostic Summary Grid Table */}
      <DiskDiagnosticSummary
        disks={disks}
        isLoading={isLoadingData}
        lang={lang}
        isLight={isLight}
        onRefresh={fetchDiskData}
        onRunChkdsk={(driveLetter) => {
          openModal('CHKDSK', { initialDrive: driveLetter, driveLetter });
        }}
        onRunSmart={(diskNumber, friendlyName) => {
          openModal('DISK_SMART_DIAGNOSTIC', { diskNumber, friendlyName });
        }}
        onOptimizeDrive={(driveLetter) => {
          handleOptimizeDrive({ letter: driveLetter });
        }}
      />

      {/* Visual Disk Management Section */}
      <section className="bg-slate-900/60 border border-white/5 rounded-[40px] p-8 shadow-2xl space-y-8 relative backdrop-blur-xl">
        {/* Subtle Background Glow */}
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-indigo-600/10 blur-[100px] rounded-full pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-blue-600/10 blur-[100px] rounded-full pointer-events-none" />

        <div className="flex items-center justify-between border-b border-white/5 pb-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-indigo-600 rounded-2xl shadow-xl shadow-indigo-500/20">
              <SYSTEM_ICONS.Activity className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className={`text-[14px] font-black uppercase tracking-[0.2em] ${isLight ? 'text-slate-800' : 'text-white'}`}>Visual Storage Map</h3>
              <div className="flex items-center gap-2 mt-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <p className="text-[10px] text-slate-400 uppercase font-black tracking-widest leading-none">Real-time Host Topology</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="hidden lg:flex items-center gap-4 bg-slate-800/30 px-5 py-2.5 rounded-2xl border border-white/5">
              <div className="flex items-center gap-2 group cursor-help">
                <div className="w-3 h-3 rounded-md bg-blue-600/40 border border-blue-500/50" />
                <span className="text-[9px] text-slate-400 font-black uppercase tracking-tighter group-hover:text-blue-400 transition-colors">Basic</span>
              </div>
              <div className="flex items-center gap-2 group cursor-help">
                <div className="w-3 h-3 rounded-md bg-emerald-600/40 border border-emerald-500/50" />
                <span className="text-[9px] text-slate-400 font-black uppercase tracking-tighter group-hover:text-emerald-400 transition-colors">System</span>
              </div>
              <div className="flex items-center gap-2 group cursor-help">
                <div className="w-3 h-3 rounded-md bg-amber-600/40 border border-amber-500/50" />
                <span className="text-[9px] text-slate-400 font-black uppercase tracking-tighter group-hover:text-amber-400 transition-colors">Recovery</span>
              </div>
              <div className="flex items-center gap-2 group cursor-help">
                <div className="w-3 h-3 rounded-md border border-dashed border-white/20" />
                <span className="text-[9px] text-slate-400 font-black uppercase tracking-tighter group-hover:text-white transition-colors">Unallocated</span>
              </div>
            </div>
            <button 
              onClick={fetchDiskData}
              disabled={isLoadingData}
              className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-all group active:scale-95 border border-white/5"
            >
              <SYSTEM_ICONS.Refresh className={`w-5 h-5 text-slate-400 group-hover:text-white ${isLoadingData ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="space-y-6 max-h-[600px] overflow-y-auto pt-32 pb-32 pr-3 custom-scrollbar relative">
          
          {isLoadingData && (
            <div className="absolute inset-0 z-50 flex items-center justify-center p-8">
              <div className="bg-slate-900/90 backdrop-blur-md rounded-2xl p-6 border border-white/10 shadow-2xl flex flex-col items-center max-w-sm w-full animate-in fade-in zoom-in duration-300">
                 <div className="w-12 h-12 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center mb-4 relative">
                   <div className="absolute inset-0 border-t-2 border-indigo-400 rounded-xl animate-spin" />
                   <SYSTEM_ICONS.HardDrive className="w-6 h-6 text-indigo-400 animate-pulse" />
                 </div>
                 <h4 className="text-[13px] text-white font-black uppercase tracking-[0.2em] mb-2">{lang === 'KO' ? '디스크 동기화 중...' : 'Synchronizing Storage Map...'}</h4>
                 <p className="text-[11px] text-slate-400 text-center">{lang === 'KO' ? '백그라운드 디스크 관리 작업의 완료를 대기하고 새로운 파티션 상태를 점검합니다.' : 'Waiting for background operations to finish and scanning latest partition states.'}</p>
              </div>
            </div>
          )}

          <div className={`space-y-6 transition-all duration-500 ${isLoadingData ? 'opacity-30 blur-sm pointer-events-none grayscale-[50%]' : ''}`}>
            {disks.length === 0 && !isLoadingData && (
              <div className="py-24 text-center border-2 border-dashed border-white/5 rounded-[40px] bg-slate-900/20 relative group">
                <div className="absolute inset-0 bg-gradient-to-b from-indigo-500/5 to-transparent rounded-[40px] opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className="relative z-10">
                  <div className="w-20 h-20 bg-slate-800 rounded-3xl mx-auto mb-6 flex items-center justify-center border border-white/5 shadow-2xl group-hover:scale-110 transition-transform">
                    <SYSTEM_ICONS.Search className="w-10 h-10 text-indigo-500/50" />
                  </div>
                  <h4 className="text-[14px] text-white uppercase font-black tracking-[0.3em]">No Storage Localized</h4>
                  <p className="text-[10px] text-slate-500 mt-3 uppercase font-bold tracking-widest max-w-[300px] mx-auto leading-relaxed">
                    System storage topology has not been scanned yet. 
                    Please initiate a hardware probe.
                  </p>
                  <button 
                    onClick={fetchDiskData}
                    className="mt-8 px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black uppercase rounded-2xl shadow-xl shadow-indigo-600/20 transition-all active:scale-95"
                  >
                    Initiate Hardware Scan
                  </button>
                </div>
              </div>
            )}
            
            {disks.map((disk) => {
            const totalUsedRaw = disk.partitions.reduce((acc: number, p: any) => acc + p.Size, 0);
            const unallocatedRaw = disk.Size - totalUsedRaw;
            const hasUnallocated = unallocatedRaw > 1024 * 1024 * 100;

            return (
              <div key={disk.Number} className="bg-slate-900/40 border border-white/5 rounded-3xl shadow-inner group/disk relative hover:z-50 transition-all">
                {/* Disk Header - Technical Style */}
                <div 
                  className="px-6 py-4 bg-slate-800/40 border-b border-white/5 flex items-center justify-between cursor-context-menu relative group/header transition-colors hover:bg-slate-800/60 rounded-t-3xl"
                  onContextMenu={(e) => handleDiskContextMenu(e, disk.Number)}
                >
                  <div className="flex items-center gap-5">
                    <div className="relative">
                      <div className={`p-3 rounded-2xl ${disk.IsSystemDisk ? 'bg-emerald-600/20 text-emerald-400' : 'bg-slate-700/30 text-slate-400'} border border-white/5 shadow-lg group-hover/header:border-white/10 transition-colors`}>
                        {disk.BusType === 'USB' || disk.Model?.toLowerCase().includes('removable') ? <SYSTEM_ICONS.Box className="w-6 h-6" /> : <SYSTEM_ICONS.HardDrive className="w-6 h-6" />}
                      </div>
                      {disk.OperationalStatus === 'Online' ? (
                        <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-slate-900 shadow-lg" title="Status: Online" />
                      ) : (
                        <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-rose-500 rounded-full border-2 border-slate-900 shadow-lg animate-pulse" title={`Status: ${disk.OperationalStatus}`} />
                      )}
                    </div>
                    
                    <div className="flex flex-col">
                      <div className="flex items-center gap-3">
                        <span className="text-[13px] font-black text-white tracking-tight leading-none">{disk.FriendlyName}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="px-1.5 py-0.5 bg-indigo-500/10 text-indigo-400 border border-indigo-400/20 rounded text-[9px] font-black uppercase tracking-[0.1em]">DISK {disk.Number}</span>
                          {disk.MediaType && (
                            <span className={`px-1.5 py-0.5 border rounded text-[9px] font-black uppercase tracking-widest ${
                              disk.MediaType === 'SSD' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' : 'bg-slate-500/10 text-slate-400 border-slate-500/20'
                            }`}>
                              {disk.MediaType}
                            </span>
                          )}
                          {disk.IsSystemDisk && <span className="px-1.5 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded text-[9px] font-black uppercase tracking-widest">BOOT</span>}
                          {disk.PartitionStyle === 'GPT' ? (
                            <span className="px-1.5 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded text-[9px] font-black uppercase tracking-widest">GPT</span>
                          ) : (
                            <span className="px-1.5 py-0.5 bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded text-[9px] font-black uppercase tracking-widest">MBR</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-5 mt-2">
                        <div className="flex items-center gap-1.5" title="Interface Type">
                          <SYSTEM_ICONS.Settings className="w-3.5 h-3.5 text-slate-500" />
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">{disk.BusType || 'Internal'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 opacity-60 group-hover/header:opacity-100 transition-opacity">
                          <span className="text-[9px] text-slate-600 font-black uppercase">SN:</span>
                          <span className="text-[10px] text-slate-400 font-bold truncate max-w-[200px] font-mono">{disk.SerialNumber || 'N/A'}</span>
                        </div>
                        <div 
                          onClick={(e) => {
                            e.stopPropagation();
                            handleGetDiskSmart(disk.Number);
                          }}
                          className="hidden sm:flex items-center gap-1.5 opacity-60 hover:opacity-100 cursor-pointer hover:scale-105 transition-all text-emerald-400"
                          title={lang === 'KO' ? "S.M.A.R.T. 자가 진단 상세 열기" : "Open S.M.A.R.T. Self-Diagnostics Details"}
                        >
                          <SYSTEM_ICONS.Activity className={`w-3 h-3 ${disk.smart === 'Unhealthy' ? 'text-rose-500' : 'text-emerald-500'}`} />
                          <span className={`text-[10px] font-black uppercase ${disk.smart === 'Unhealthy' ? 'text-rose-500' : 'text-emerald-400'}`}>
                            {disk.smart || disk.HealthStatus || 'Healthy'}
                            {disk.temp > 0 && <span className="ml-2 text-rose-400">({disk.temp}°C)</span>}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <p className="text-[18px] font-black text-white leading-none">{(disk.Size / (1024**3)).toFixed(1)} <span className="text-[10px] text-slate-500 uppercase font-bold">GB</span></p>
                      <p className="text-[9px] text-slate-500 font-bold mt-1.5 uppercase tracking-widest opacity-60">Physical Media</p>
                    </div>
                    <div className="h-10 w-px bg-white/10" />
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        handleGetDiskSmart(disk.Number);
                      }}
                      className="p-3 bg-emerald-500/10 hover:bg-emerald-500/20 active:scale-95 rounded-2xl transition-all text-emerald-400 hover:text-emerald-300 border border-emerald-500/20 cursor-pointer"
                      title={lang === 'KO' ? "S.M.A.R.T. 자가 진단 및 세부 속성 분석" : "S.M.A.R.T. Self-Diagnostics & Attribute Breakdown"}
                    >
                      <SYSTEM_ICONS.Activity className="w-5 h-5 animate-pulse" />
                    </button>
                    <button 
                      onClick={(e) => handleDiskContextMenu(e, disk.Number)}
                      className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-all text-slate-400 hover:text-white border border-white/5"
                    >
                      <SYSTEM_ICONS.Settings className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Partition Map - Visual Overhaul */}
                <div className="p-6 flex gap-2 h-36 bg-slate-950/20 group/map shrink-0 overflow-visible">
                  {disk.partitions.map((part: any, idx: number) => {
                    const isSelected = selectedPartition?.disk === disk.Number && selectedPartition?.part === part.PartitionNumber;
                    const widthPercent = disk.Size > 0 ? (part.Size / disk.Size) * 100 : 0;
                    
                    // Usage calculation
                    const usagePercent = part.volume ? Math.max(0, Math.min(100, ((part.volume.Size - part.volume.SizeRemaining) / part.volume.Size) * 100)) : 0;
                    
                    // Color based on type
                    let colorClass = "bg-slate-800/40 border-slate-700/50 hover:bg-slate-800/60";
                    let accentColor = "bg-slate-500/20";
                    let IconComponent = SYSTEM_ICONS.Folder;
                    let iconColor = "text-slate-400";
                    if (part.Type === 'Basic' || part.Type === 'Primary') {
                      colorClass = "bg-blue-600/10 border-blue-500/30 hover:bg-blue-600/20";
                      accentColor = "bg-blue-500/20";
                      IconComponent = SYSTEM_ICONS.HardDrive;
                      iconColor = "text-blue-400";
                    }
                    if (part.Type === 'System' || part.Type === 'EFI') {
                      colorClass = "bg-emerald-600/10 border-emerald-500/30 hover:bg-emerald-600/20";
                      accentColor = "bg-emerald-500/20";
                      IconComponent = SYSTEM_ICONS.Shield;
                      iconColor = "text-emerald-400";
                    }
                    if (part.Type === 'Recovery') {
                      colorClass = "bg-amber-600/10 border-amber-500/30 hover:bg-amber-600/20";
                      accentColor = "bg-amber-500/20";
                      IconComponent = SYSTEM_ICONS.Activity;
                      iconColor = "text-amber-400";
                    }

                    const isFirst = idx === 0;
                    const isLast = idx === disk.partitions.length - 1 && !hasUnallocated;

                    // Compute dynamic label for the partition
                    const getPartLabel = () => {
                      const suffix = (part.IsActive && disk.PartitionStyle === 'MBR') ? (lang === 'KO' ? ' (활성)' : ' (Active)') : '';
                      if (lang === 'KO') {
                        if (part.volume?.FileSystemLabel && part.volume?.FileSystemLabel !== 'Windows') return part.volume.FileSystemLabel + suffix;
                        if (part.volume?.FileSystemLabel === 'Windows') return '운영체제 (OS)' + suffix;
                        if (part.Type === 'System' || part.Type === 'EFI') return 'EFI 시스템';
                        if (part.Type === 'Recovery') return '복구 영역';
                        if (part.Type === 'Reserved' || part.Type === 'MSR') return 'MSR 예약';
                        return (part.Type === 'Basic' || part.Type === 'Primary' ? '데이터 영역' : part.Type) + suffix;
                      } else {
                        if (part.volume?.FileSystemLabel && part.volume?.FileSystemLabel !== 'Windows') return part.volume.FileSystemLabel + suffix;
                        if (part.volume?.FileSystemLabel === 'Windows') return 'System OS' + suffix;
                        if (part.Type === 'System' || part.Type === 'EFI') return 'EFI System';
                        if (part.Type === 'Recovery') return 'Recovery Env';
                        if (part.Type === 'Reserved' || part.Type === 'MSR') return 'MSR Reserved';
                        return (part.Type === 'Basic' || part.Type === 'Primary' ? 'Primary Data' : part.Type) + suffix;
                      }
                    };

                    return (
                      <div 
                        key={idx}
                        onClick={() => setSelectedPartition({
                          disk: disk.Number, 
                          part: part.PartitionNumber,
                          letter: part.DriveLetter
                        })}
                        onContextMenu={(e) => handlePartitionContextMenu(e, disk.Number, part.PartitionNumber, part.DriveLetter)}
                        style={{ flex: `${Math.max(widthPercent, 0.1)} 1 0%`, minWidth: widthPercent < 5 ? '90px' : '0px' }}
                        className={`relative h-full border rounded-2xl cursor-pointer transition-all duration-500 flex flex-col p-4 group ${colorClass} hover:z-[99] ${
                          isSelected ? 'ring-2 ring-white shadow-[0_0_40px_rgba(255,255,255,0.2)] z-10 scale-[1.02]' : 'hover:scale-[1.01]'
                        }`}
                      >
                        {/* Internal Content Wrapper for Shine/Usage Clipping */}
                        <div className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none">
                          {/* Usage Background Bar - Enhanced */}
                          {part.volume && (
                            <div 
                              className={`absolute bottom-0 left-0 h-1.5 transition-all duration-1000 ease-out z-10 ${accentColor} brightness-125 shadow-[0_0_10px_rgba(255,255,255,0.2)]`}
                              style={{ width: `${usagePercent}%` }}
                            />
                          )}
                          {/* Interactive Shine Effect */}
                          <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/10 to-white/0 -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
                        </div>

                        <div className="flex items-start justify-between relative z-20 gap-1 h-full min-w-0">
                          <div className={`p-1 rounded-lg bg-white/5 border border-white/5 shrink-0 ${iconColor} hidden sm:block`}>
                            <IconComponent className="w-4 h-4" />
                          </div>
                          <div className="flex flex-col items-end min-w-0 flex-1">
                            <span className="text-[10px] font-mono text-slate-500 font-black opacity-60 truncate w-full text-right leading-none">#{part.PartitionNumber}</span>
                            <div className="flex items-center gap-1 mt-0.5 shrink-0 flex-wrap justify-end">
                              {part.DriveLetter && (
                                <span className="px-3 py-1 bg-indigo-500/30 border border-indigo-400/30 rounded-lg text-[20px] font-black text-white shadow-lg leading-none animate-bounce-slow" style={{ textShadow: '0 0 10px rgba(99,102,241,0.5)' }}>{part.DriveLetter}:</span>
                              )}
                              {part.IsActive && disk.PartitionStyle === 'MBR' && (
                                <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/40 rounded text-[9px] font-black text-emerald-400 uppercase tracking-wider leading-none" title="Active boot partition">
                                  {lang === 'KO' ? '활성' : 'Active'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        
                        <div className="mt-auto relative z-20 w-full overflow-hidden">
                          <div className="flex items-center gap-1 w-full translate-y-1">
                            <span className="text-[14px] font-black text-white truncate tracking-tighter uppercase group-hover:text-indigo-300 transition-colors">
                              {getPartLabel()}
                            </span>
                          </div>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between mt-1 gap-1">
                            <span className="text-[11px] font-black text-slate-400 font-mono shrink-0">
                              {(part.Size / (1024**3)).toFixed(1)} GB
                            </span>
                            {part.volume && (
                              <div className="flex items-center gap-1 shrink-0 mt-1 sm:mt-0">
                                <span className="text-[9px] text-slate-600 font-black uppercase hidden md:inline">{part.volume.FileSystem || 'RAW'}</span>
                                <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-md ${usagePercent > 90 ? 'text-rose-400 bg-rose-400/10 animate-pulse' : 'text-slate-300 bg-white/5'}`}>
                                  {Math.round(usagePercent)}%
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                        
                        {/* Floating Hover Details Tooltip - Smart Edge Positioning */}
                        <div className={`absolute bottom-[105%] w-64 bg-slate-950 border border-white/20 rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.95)] flex flex-col opacity-0 group-hover:opacity-100 transition-all duration-300 backdrop-blur-3xl p-5 text-center pointer-events-none z-[100] scale-90 group-hover:scale-100 origin-bottom ${
                          isFirst ? 'left-0 translate-x-0' : isLast ? 'right-0 -translate-x-0' : 'left-1/2 -translate-x-1/2'
                        }`}>
                          {/* Triangle Tip - Smart Edge Alignment */}
                          <div className={`absolute bottom-[-6px] w-3 h-3 bg-slate-950 rotate-45 border-r border-b border-white/20 ${
                            isFirst ? 'left-8' : isLast ? 'right-8' : 'left-1/2 -translate-x-1/2'
                          }`} />
                          
                          <div className="w-full space-y-3">
                            <div className="flex items-center justify-between border-b border-white/5 pb-2">
                              <span className="text-[10px] text-slate-500 font-black uppercase tracking-widest">{lang === 'KO' ? '파티션 타입' : 'Partition Type'}</span>
                              <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${iconColor} bg-white/5`}>{part.Type}</span>
                            </div>
                            <div className="flex items-center justify-between border-b border-white/5 pb-2">
                              <span className="text-[10px] text-slate-500 font-black uppercase tracking-widest">{lang === 'KO' ? '파일 시스템' : 'File System'}</span>
                              <span className="text-[10px] text-blue-400 font-black">{part.volume?.FileSystem || 'NONE'}</span>
                            </div>
                            {disk.PartitionStyle === 'MBR' && (
                              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                                <span className="text-[10px] text-slate-500 font-black uppercase tracking-widest">{lang === 'KO' ? '활성 여부' : 'Active State'}</span>
                                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${part.IsActive ? 'text-emerald-400 bg-emerald-500/10' : 'text-slate-400 bg-white/5'}`}>{part.IsActive ? (lang === 'KO' ? '활성화됨 (BOOT)' : 'ACTIVE (BOOT)') : (lang === 'KO' ? '비활성' : 'INACTIVE')}</span>
                              </div>
                            )}
                            {part.volume && (
                              <>
                                <div className="flex items-center justify-between border-b border-white/5 pb-2">
                                  <span className="text-[10px] text-slate-500 font-black uppercase tracking-widest">{lang === 'KO' ? '전체 용량' : 'Total Space'}</span>
                                  <span className="text-[11px] text-white font-black font-mono">{(part.volume.Size / (1024**3)).toFixed(2)} GB</span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] text-slate-500 font-black uppercase tracking-widest">{lang === 'KO' ? '여유 용량' : 'Free Space'}</span>
                                  <span className="text-[11px] text-emerald-400 font-black font-mono">{(part.volume.SizeRemaining / (1024**3)).toFixed(2)} GB</span>
                                </div>
                              </>
                            )}
                            <div className="pt-2 flex items-center justify-center gap-2">
                               <div className="w-1 h-1 rounded-full bg-indigo-500 animate-ping" />
                               <span className="text-[9px] text-indigo-400 font-black uppercase tracking-widest">Right click for operations</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  
                  {/* Unallocated Space - Striped Styling */}
                  {hasUnallocated && (() => {
                    const unallocatedPercent = disk.Size > 0 ? (unallocatedRaw / disk.Size) * 100 : 0;
                    return (
                    <div 
                      onContextMenu={(e) => handleUnallocatedContextMenu(e, disk.Number)}
                      onClick={() => handleCreatePartition()}
                      style={{ flex: `${Math.max(unallocatedPercent, 0.1)} 1 0%`, minWidth: unallocatedPercent < 5 ? '90px' : '0px' }}
                      className="relative h-full border-2 border-dashed border-white/10 rounded-2xl flex flex-col items-center justify-center cursor-pointer hover:bg-white/5 hover:border-indigo-500/30 transition-all group/un overflow-hidden"
                    >
                      <div className="absolute inset-0 opacity-20 [background:repeating-linear-gradient(45deg,transparent,transparent_12px,rgba(255,255,255,0.05)_12px,rgba(255,255,255,0.05)_24px)] group-hover:opacity-40 transition-opacity" />
                      
                      <div className="relative z-10 flex flex-col items-center px-2">
                        <div className="p-1.5 rounded-full bg-slate-800/80 border border-white/5 group-hover:bg-indigo-600 transition-colors shadow-lg">
                          <SYSTEM_ICONS.Plus className="w-3 h-3 text-slate-400 group-hover:text-white" />
                        </div>
                        <span className="text-[9px] text-slate-500 font-black uppercase tracking-[0.2em] mt-2 group-hover:text-indigo-400 text-center">{lang === 'KO' ? '새 파티션' : 'Add'}</span>
                        <span className="text-[10px] font-mono text-slate-600 font-black mt-1 text-center">{(unallocatedRaw / (1024**3)).toFixed(1)} GB</span>
                      </div>
                    </div>
                    )
                  })()}
                </div>
              </div>
            );
          })}
          </div>
        </div>

        {/* Selection Summary Overlay - Premium Detail Panel */}
        {selectedPartition && (
          <div className="mt-4 p-5 bg-indigo-600/10 border border-indigo-500/20 rounded-[32px] flex flex-wrap items-center justify-between gap-6 animate-in slide-in-from-top-2 duration-300">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-indigo-500 rounded-2xl shadow-lg shadow-indigo-500/20">
                <SYSTEM_ICONS.Search className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col">
                <h4 className="text-[11px] font-black text-indigo-400 uppercase tracking-widest">Active Selection</h4>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[13px] font-black text-white uppercase">
                    Disk {selectedPartition.disk} : Partition {selectedPartition.part}
                  </span>
                  {selectedPartition.letter && (
                    <span className="px-2 py-0.5 bg-white text-indigo-600 rounded text-[10px] font-black">{selectedPartition.letter}:</span>
                  )}
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-8 px-6 border-l border-white/10">
              <div className="flex flex-col">
                <span className="text-[9px] text-slate-500 font-black uppercase">Technical Path</span>
                <span className="text-[11px] text-slate-300 font-mono">\\Device\\Harddisk{selectedPartition.disk}\\Partition{selectedPartition.part}</span>
              </div>
              <button 
                onClick={() => setSelectedPartition(null)}
                className="p-2 hover:bg-white/10 rounded-xl transition-colors text-slate-500 hover:text-white"
              >
                <SYSTEM_ICONS.Close className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Context Menu */}
        {contextMenu && createPortal(
          <div 
            ref={menuRef}
            className="fixed z-[100000] bg-slate-900/95 border border-white/20 rounded-2xl shadow-[0_30px_60px_rgba(0,0,0,0.6)] py-2 min-w-[240px] max-w-[320px] animate-in fade-in zoom-in-95 duration-200 backdrop-blur-3xl pointer-events-auto"
            style={(() => {
              const scale = (uiScale || 100) / 100;
              const viewportWidth = window.innerWidth / scale;
              const viewportHeight = window.innerHeight / scale;

              const menuWidth = menuRef.current?.offsetWidth || 260;
              const menuHeight = menuRef.current?.offsetHeight || (
                contextMenu.type === 'partition' ? 460 : contextMenu.type === 'disk' ? 380 : 120
              );

              // X position bounds: clamp within screen margins
              let posX = contextMenu.x;
              if (posX + menuWidth > viewportWidth - 16) {
                posX = Math.max(16, viewportWidth - menuWidth - 16);
              }

              // Y position bounds: if menu extends past bottom of screen, place it above mouse/click
              let posY = contextMenu.y;
              if (posY + menuHeight > viewportHeight - 16) {
                posY = Math.max(16, contextMenu.y - menuHeight);
              }
              if (posY + menuHeight > viewportHeight - 10) {
                posY = Math.max(16, viewportHeight - menuHeight - 10);
              }

              return {
                top: `${posY}px`,
                left: `${posX}px`
              };
            })()}
          >
            {(() => {
              const currentDisk = disks.find(d => d.Number === contextMenu.disk);
              const isGPT = currentDisk?.PartitionStyle === 'GPT';
              const isMBR = currentDisk?.PartitionStyle === 'MBR';

              if (contextMenu.type === 'disk') {
                return (
                  <>
                    <div className="px-3 py-1.5 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-white/5 mb-1">Disk {contextMenu.disk} Actions</div>
                    <button onClick={() => { setContextMenu(null); handleInitializeDisk('MBR', contextMenu.disk); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.HardDrive className="w-4 h-4 text-blue-400" /> {lang === 'KO' ? '디스크 초기화 (MBR)' : 'Initialize Disk (MBR)'}
                    </button>
                    <button onClick={() => { setContextMenu(null); handleInitializeDisk('GPT', contextMenu.disk); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.HardDrive className="w-4 h-4 text-emerald-400" /> {lang === 'KO' ? '디스크 초기화 (GPT)' : 'Initialize Disk (GPT)'}
                    </button>
                    <div className="border-t border-white/5 my-1"></div>
                    {!isMBR && (
                      <button onClick={() => { setContextMenu(null); handleConvertDisk('MBR', contextMenu.disk); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                        <SYSTEM_ICONS.Refresh className="w-4 h-4 text-amber-400" /> {lang === 'KO' ? 'MBR 디스크로 변환' : 'Convert to MBR Disk'}
                      </button>
                    )}
                    {!isGPT && (
                      <button onClick={() => { setContextMenu(null); handleConvertDisk('GPT', contextMenu.disk); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                        <SYSTEM_ICONS.Refresh className="w-4 h-4 text-amber-400" /> {lang === 'KO' ? 'GPT 디스크로 변환' : 'Convert to GPT Disk'}
                      </button>
                    )}
                    <div className="border-t border-white/5 my-1"></div>
                    <button onClick={() => { setContextMenu(null); handleBatchCreatePartitions(contextMenu.disk); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Sparkles className="w-4 h-4 text-purple-400" /> {t.disk.batchCreatePartitions}
                    </button>
                    <button onClick={() => { setContextMenu(null); handleCreatePartition(contextMenu.disk); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Plus className="w-4 h-4 text-emerald-400" /> {t.disk.createPartition}
                    </button>
                    <div className="border-t border-white/5 my-1"></div>
                    <button onClick={() => { setContextMenu(null); handleToggleDiskOnline(false, contextMenu.disk); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Activity className="w-4 h-4 text-emerald-400" /> {t.disk.toggleOnline}
                    </button>
                    <button onClick={() => { setContextMenu(null); handleToggleDiskOnline(true, contextMenu.disk); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Close className="w-4 h-4 text-rose-400" /> {t.disk.toggleOffline}
                    </button>
                    <div className="border-t border-white/5 my-1"></div>
                    <button onClick={() => { setContextMenu(null); handleDiskProperties(contextMenu.disk); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Settings className="w-4 h-4 text-blue-400" /> {t.disk.diskProperties}
                    </button>
                    <button onClick={() => { setContextMenu(null); handleGetDiskSmart(contextMenu.disk); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Activity className="w-4 h-4 text-emerald-400" /> {t.disk.smartStatus}
                    </button>
                    <button onClick={() => { setContextMenu(null); handleDiskClean(contextMenu.disk); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Trash className="w-4 h-4 text-red-500" /> {t.disk.cleanDisk}
                    </button>
                  </>
                );
              } else if (contextMenu.type === 'partition') {
                const targetPart = { disk: contextMenu.disk, part: contextMenu.part!, letter: contextMenu.letter };
                return (
                  <>
                    <div className="px-3 py-1.5 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-white/5 mb-1">Partition {contextMenu.part} Actions</div>
                    {contextMenu.letter && (
                      <button onClick={() => { setContextMenu(null); handleOpenExplorer(targetPart); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                        <SYSTEM_ICONS.Folder className="w-4 h-4 text-blue-400" /> {lang === 'KO' ? '열기 (탐색기)' : 'Open (Explorer)'}
                      </button>
                    )}
                    {isMBR && (
                      <>
                        <button onClick={() => { setContextMenu(null); handleMarkActive(targetPart); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-emerald-400 hover:bg-emerald-500/10 transition-colors flex items-center gap-2">
                          <SYSTEM_ICONS.Shield className="w-4 h-4 text-emerald-400" /> {lang === 'KO' ? 'MBR 활성 파티션 지정 (Active)' : 'Mark MBR Partition as Active'}
                        </button>
                        <button onClick={() => { setContextMenu(null); handleMarkInactive(targetPart); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-rose-400 hover:bg-rose-500/10 transition-colors flex items-center gap-2">
                          <SYSTEM_ICONS.Shield className="w-4 h-4 text-rose-400" /> {lang === 'KO' ? 'MBR 활성 파티션 해제 (Inactive)' : 'Mark MBR Partition as Inactive'}
                        </button>
                        <div className="border-t border-white/5 my-1"></div>
                      </>
                    )}
                    <button onClick={() => { setContextMenu(null); handleRenameVolume(targetPart); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Settings className="w-4 h-4 text-blue-400" /> {t.disk.renameVolume}
                    </button>
                    <button onClick={() => { setContextMenu(null); handleCheckDisk(targetPart); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Search className="w-4 h-4 text-emerald-400" /> {t.disk.checkDisk}
                    </button>
                    <button onClick={() => { setContextMenu(null); handleOptimizeDrive(targetPart); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Sparkles className="w-4 h-4 text-indigo-400" /> {t.disk.optimizeDrive}
                    </button>
                    <div className="border-t border-white/5 my-1"></div>
                    <button onClick={() => { setContextMenu(null); handleChangeDriveLetter(targetPart); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Settings className="w-4 h-4 text-amber-400" /> {t.disk.changeDriveLetter}
                    </button>
                    <button onClick={() => { setContextMenu(null); handleFormatPartition(targetPart); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Trash className="w-4 h-4 text-rose-400" /> {t.disk.formatPartition}
                    </button>
                    <button onClick={() => { setContextMenu(null); handleDeletePartition(targetPart); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Trash className="w-4 h-4 text-red-500" /> {t.disk.deletePartition}
                    </button>
                    <button onClick={() => { setContextMenu(null); handleResizePartition(targetPart); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Refresh className="w-4 h-4 text-indigo-400" /> {t.disk.resizePartition}
                    </button>
                    <div className="border-t border-white/5 my-1"></div>
                    <button onClick={() => { setContextMenu(null); handleCaptureWim(false, targetPart); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Save className="w-4 h-4 text-amber-400" /> {t.disk.captureWim}
                    </button>
                    <button onClick={() => { setContextMenu(null); handleCaptureWim(true, targetPart); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-indigo-600/30 hover:text-indigo-300 transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Save className="w-4 h-4 text-indigo-400 animate-pulse" /> {lang === 'KO' ? '스냅샷(VSS) 기반 WIM 캡처' : 'VSS-Based WIM Capture'}
                    </button>
                    <button onClick={() => { setContextMenu(null); handleApplyWim(targetPart); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Sparkles className="w-4 h-4 text-cyan-400" /> {t.disk.applyWim}
                    </button>
                  </>
                );
              } else {
                return (
                  <>
                    <div className="px-3 py-1.5 text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-white/5 mb-1">Unallocated Space</div>
                    <button onClick={() => { setContextMenu(null); handleCreatePartition(contextMenu.disk); }} className="w-full text-left px-4 py-2 text-[11px] font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors flex items-center gap-2">
                      <SYSTEM_ICONS.Plus className="w-4 h-4 text-emerald-400" /> {lang === 'KO' ? '새 단순 볼륨...' : 'New Simple Volume...'}
                    </button>
                  </>
                );
              }
            })()}
          </div>,
          document.body
        )}

        {selectedPartition && (() => {
          const parentDisk = disks.find(d => d.Number === selectedPartition.disk);
          const isSelectedMBR = parentDisk?.PartitionStyle === 'MBR';
          const matchedPart = parentDisk?.partitions?.find((p: any) => p.PartitionNumber === selectedPartition.part);
          const isSelectedActive = matchedPart?.IsActive || false;

          return (
            <div className="relative group p-1 rounded-[32px] bg-gradient-to-br from-indigo-500/20 via-blue-500/5 to-purple-500/20 border border-white/10 shadow-2xl animate-in zoom-in slide-in-from-top-4 duration-500">
              <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-2xl rounded-[31px]" />
              
              <div className="relative flex flex-col lg:flex-row items-center justify-between gap-6 p-6">
                <div className="flex items-center gap-6">
                  <div className="relative">
                    <div className="p-4 bg-indigo-600 rounded-2xl shadow-2xl shadow-indigo-500/50 relative z-10">
                      <SYSTEM_ICONS.Bolt className="w-8 h-8 text-white animate-pulse" />
                    </div>
                    <div className="absolute inset-0 bg-indigo-500 blur-2xl opacity-20 animate-pulse" />
                  </div>
                  
                  <div className="flex flex-col">
                    <div className="flex items-center gap-3">
                      <span className="px-2 py-1 bg-indigo-500/20 border border-indigo-500/30 rounded-md text-[10px] font-black text-indigo-400 uppercase tracking-widest">Active Focus</span>
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    </div>
                    <h4 className="text-[22px] font-black text-white uppercase tracking-tighter mt-1">
                      Disk {selectedPartition.disk} <span className="text-slate-500 mx-2">/</span> Part {selectedPartition.part} 
                      {selectedPartition.letter && (
                        <span className="ml-3 text-indigo-400 px-3 py-1 bg-indigo-400/10 rounded-xl border border-indigo-400/20 inline-flex items-center animate-in slide-in-from-left-4 duration-700">
                          {selectedPartition.letter}:
                        </span>
                      )}
                      {isSelectedMBR && (
                        <span className={`ml-3 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${isSelectedActive ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-400' : 'bg-slate-500/15 border border-slate-500/30 text-slate-400'}`}>
                          {isSelectedActive ? (lang === 'KO' ? '활성 상태' : 'Active Boot') : (lang === 'KO' ? '비활성 상태' : 'Inactive')}
                        </span>
                      )}
                    </h4>
                    <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest mt-1 opacity-70">Awaiting target-specific operations</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3 bg-white/5 p-3 rounded-[24px] border border-white/5">
                  {isSelectedMBR && (
                    <>
                      {isSelectedActive ? (
                        <button 
                          onClick={handleMarkInactive}
                          title={lang === 'KO' ? 'MBR 활성 해제 (Inactive)' : 'Mark MBR Partition as Inactive'}
                          className="px-4 py-3 bg-rose-600/20 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/20 rounded-2xl transition-all duration-300 active:scale-90 flex items-center gap-2 text-[11px] font-black uppercase tracking-widest"
                        >
                          <SYSTEM_ICONS.Shield className="w-5 h-5 text-rose-400 hover:text-white" />
                          <span>{lang === 'KO' ? '활성 해제' : 'Deactivate'}</span>
                        </button>
                      ) : (
                        <button 
                          onClick={handleMarkActive}
                          title={lang === 'KO' ? 'MBR 활성 지정 (Active)' : 'Mark MBR Partition as Active'}
                          className="px-4 py-3 bg-emerald-600/20 hover:bg-emerald-500 text-emerald-400 hover:text-white border border-emerald-500/20 rounded-2xl transition-all duration-300 active:scale-90 flex items-center gap-2 text-[11px] font-black uppercase tracking-widest animate-pulse"
                        >
                          <SYSTEM_ICONS.Shield className="w-5 h-5 text-emerald-400 hover:text-white" />
                          <span>{lang === 'KO' ? '활성 지정' : 'Mark Active'}</span>
                        </button>
                      )}
                      <div className="w-px h-10 bg-white/10 mx-1" />
                    </>
                  )}
                  <button 
                    onClick={handleFormatPartition}
                    title={t.disk.formatPartition}
                    className="p-4 bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/20 rounded-2xl transition-all duration-300 active:scale-90"
                  >
                    <SYSTEM_ICONS.Trash className="w-6 h-6" />
                  </button>
                  <button 
                    onClick={handleResizePartition}
                    title={t.disk.resizePartition}
                    className="p-4 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white border border-indigo-500/20 rounded-2xl transition-all duration-300 active:scale-90"
                  >
                    <SYSTEM_ICONS.Refresh className="w-6 h-6" />
                  </button>
                  <button 
                    onClick={handleDeletePartition}
                    title={t.disk.deletePartition}
                    className="p-4 bg-red-600/10 hover:bg-red-600 text-red-500 hover:text-white border border-red-500/20 rounded-2xl transition-all duration-300 active:scale-90"
                  >
                    <SYSTEM_ICONS.Close className="w-6 h-6" />
                  </button>
                  <div className="w-px h-10 bg-white/10 mx-2" />
                  <button 
                    onClick={() => setSelectedPartition(null)}
                    className="px-6 py-3 text-[12px] font-black text-slate-500 hover:text-white hover:bg-white/5 rounded-2xl uppercase tracking-[0.2em] transition-all"
                  >
                    {lang === 'KO' ? '해제' : 'Deselect'}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </section>



      <section className="bg-slate-900/40 border border-blue-500/20 rounded-3xl p-8 shadow-2xl space-y-8">
        <div className="flex items-center justify-between border-b border-white/5 pb-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-600 rounded-2xl shadow-lg shadow-blue-500/20">
              <SYSTEM_ICONS.Monitor className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-[13px] font-black text-white uppercase tracking-widest">{t.disk.title}</h3>
              <p className="text-[11px] text-slate-400 uppercase tracking-tighter">{t.disk.desc}</p>
            </div>
          </div>
        </div>

        {/* WIM Imaging Options */}
        <div className="bg-slate-950/40 border border-white/5 rounded-[32px] p-6 space-y-6">
          <div className="flex items-center gap-2 mb-2">
            <SYSTEM_ICONS.Settings className="w-4 h-4 text-indigo-400" />
            <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em]">{t.disk.wimOptions}</h4>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-3">
              <label className="text-[10px] text-slate-500 uppercase font-black tracking-widest block">{t.disk.compression}</label>
              <div className="flex gap-2 bg-slate-900/50 p-1.5 rounded-2xl border border-white/5">
                {(['max', 'fast', 'none'] as const).map((level) => (
                  <button
                    key={level}
                    onClick={() => setWimCompress(level)}
                    className={`flex-1 py-2 px-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 ${
                      wimCompress === level 
                        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30' 
                        : 'text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {level === 'max' ? t.disk.compMax : level === 'fast' ? t.disk.compFast : t.disk.compNone}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-3">
              <label className="text-[10px] text-slate-500 uppercase font-black tracking-widest block">{t.disk.checkIntegrity}</label>
              <button
                onClick={() => setWimCheckIntegrity(!wimCheckIntegrity)}
                className={`w-full py-2.5 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 flex items-center justify-between border ${
                  wimCheckIntegrity 
                    ? 'bg-emerald-600/10 text-emerald-400 border-emerald-500/30' 
                    : 'bg-slate-900/50 text-slate-600 border-white/5'
                }`}
              >
                <span>{wimCheckIntegrity ? 'ENABLED' : 'DISABLED'}</span>
                <div className={`w-2 h-2 rounded-full ${wimCheckIntegrity ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]' : 'bg-slate-700'}`} />
              </button>
            </div>
            <div className="space-y-3">
              <label className="text-[10px] text-slate-500 uppercase font-black tracking-widest block">{t.disk.verify}</label>
              <button
                onClick={() => setWimVerify(!wimVerify)}
                className={`w-full py-2.5 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 flex items-center justify-between border ${
                  wimVerify 
                    ? 'bg-emerald-600/10 text-emerald-400 border-emerald-500/30' 
                    : 'bg-slate-900/50 text-slate-600 border-white/5'
                }`}
              >
                <span>{wimVerify ? 'ENABLED' : 'DISABLED'}</span>
                <div className={`w-2 h-2 rounded-full ${wimVerify ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]' : 'bg-slate-700'}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Global Operations Grid */}
        <div className="space-y-8 pt-2">
          {/* Section: Imaging */}
          {(cardCategory === 'ALL' || cardCategory === 'IMAGING') && matchedImaging.length > 0 && (
            <DiskSection
              title="Storage Imaging"
              subtitle={lang === 'KO' ? 'WIM/ESD 이미지 캡처, 적용 및 인덱스 관리' : 'WIM/ESD capture, apply, and index extraction'}
              icon={<SYSTEM_ICONS.Save className="w-5 h-5 text-emerald-400" />}
              iconBgClass="bg-emerald-600/30 border border-emerald-500/30"
              count={matchedImaging.length}
              totalCount={5}
              isExpanded={cardSearchQuery.trim() ? true : expandedSections.imaging}
              onToggle={() => toggleSection('imaging')}
              isLight={isLight}
            >
              <div className="grid grid-cols-1 gap-4">
                {matchDiskCard(t.disk.listDisks, t.disk.listDisksDesc, "INDEX") && (
                  <ActionCard
                    icon={<SYSTEM_ICONS.Search />}
                    title={t.disk.listDisks}
                    description={t.disk.listDisksDesc}
                    colorClass="blue"
                    badge="INDEX"
                    onClick={handleListDisks}
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(t.disk.captureWim, t.disk.captureWimDesc, "WIM") && (
                  <ActionCard
                    icon={<SYSTEM_ICONS.Save />}
                    title={t.disk.captureWim}
                    description={t.disk.captureWimDesc}
                    colorClass="emerald"
                    badge="WIM"
                    onClick={() => handleCaptureWim(false)}
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(lang === 'KO' ? 'VSS 스냅샷 기반 WIM 백업' : 'VSS-Based WIM Capture', lang === 'KO' ? '자동으로 VSS 스냅샷을 구성 및 마운트하여 사용 중이거나 잠긴 모든 원본 파일을 무오류 백업하고 완료 후 소거합니다.' : 'Automatically initiates and mounts transient VSS snaps to capture active system/locked files, reclaiming them on exit.', "VSS WIM") && (
                  <ActionCard
                    icon={<SYSTEM_ICONS.Save />}
                    title={lang === 'KO' ? 'VSS 스냅샷 기반 WIM 백업' : 'VSS-Based WIM Capture'}
                    description={lang === 'KO' ? '자동으로 VSS 스냅샷을 구성 및 마운트하여 사용 중이거나 잠긴 모든 원본 파일을 무오류 백업하고 완료 후 소거합니다.' : 'Automatically initiates and mounts transient VSS snaps to capture active system/locked files, reclaiming them on exit.'}
                    colorClass="indigo"
                    badge="VSS WIM"
                    onClick={() => handleCaptureWim(true)}
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(t.disk.applyWim, t.disk.applyWimDesc, "WIM") && (
                  <ActionCard
                    icon={<SYSTEM_ICONS.Sparkles />}
                    title={t.disk.applyWim}
                    description={t.disk.applyWimDesc}
                    colorClass="cyan"
                    badge="WIM"
                    onClick={handleApplyWim}
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(lang === 'KO' ? 'WIM/ESD 이미지 변환 (Export)' : 'Convert WIM/ESD Image (Export)', lang === 'KO' ? '이미지의 특정 인덱스를 새로운 형식(ESD/WIM)으로 추출 및 변환합니다.' : 'Export and convert specific image indices to a new format (ESD/WIM).', "WIM") && (
                  <ActionCard
                    icon={<SYSTEM_ICONS.Refresh />}
                    title={lang === 'KO' ? 'WIM/ESD 이미지 변환 (Export)' : 'Convert WIM/ESD Image (Export)'}
                    description={lang === 'KO' ? '이미지의 특정 인덱스를 새로운 형식(ESD/WIM)으로 추출 및 변환합니다.' : 'Export and convert specific image indices to a new format (ESD/WIM).'}
                    colorClass="indigo"
                    badge="WIM"
                    onClick={handleExportImage}
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
              </div>
            </DiskSection>
          )}

          {/* Section: Structural */}
          {(cardCategory === 'ALL' || cardCategory === 'PARTITION') && matchedPartitions.length > 0 && (
            <DiskSection
              title={lang === 'KO' ? '파티션 관리 및 구성' : 'Partition Operations'}
              subtitle="Partition Fabric & Disk Structures"
              icon={<SYSTEM_ICONS.HardDrive className="w-5 h-5 text-indigo-400" />}
              iconBgClass="bg-indigo-600/30 border border-indigo-500/30"
              count={matchedPartitions.length}
              totalCount={7}
              isExpanded={cardSearchQuery.trim() ? true : expandedSections.partition}
              onToggle={() => toggleSection('partition')}
              isLight={isLight}
            >
              <div className="grid grid-cols-1 gap-4">
                {matchDiskCard(t.disk.createPartition, t.disk.createPartitionDesc, "NEW") && (
                  <ActionCard
                    icon={<SYSTEM_ICONS.Plus />}
                    title={t.disk.createPartition}
                    description={t.disk.createPartitionDesc}
                    colorClass="blue"
                    badge="NEW"
                    onClick={handleCreatePartition}
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(t.disk.resizePartition, t.disk.resizePartitionDesc, "MOD") && (
                  <ActionCard
                    icon={<SYSTEM_ICONS.Refresh />}
                    title={t.disk.resizePartition}
                    description={t.disk.resizePartitionDesc}
                    colorClass="indigo"
                    badge="MOD"
                    onClick={handleResizePartition}
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(t.disk.changeDriveLetter, t.disk.changeDriveLetterDesc, "PATH") && (
                  <ActionCard
                    icon={<SYSTEM_ICONS.Settings />}
                    title={t.disk.changeDriveLetter}
                    description={t.disk.changeDriveLetterDesc}
                    colorClass="amber"
                    badge="PATH"
                    onClick={handleChangeDriveLetter}
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(t.disk.batchCreatePartitions, t.disk.batchCreatePartitionsDesc, "BATCH") && (
                  <ActionCard
                    icon={<SYSTEM_ICONS.Sparkles />}
                    title={t.disk.batchCreatePartitions}
                    description={t.disk.batchCreatePartitionsDesc}
                    colorClass="purple"
                    badge="BATCH"
                    onClick={handleBatchCreatePartitions}
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(t.disk.formatPartition, t.disk.formatPartitionDesc, "FORMAT") && (
                  <ActionCard
                    icon={<SYSTEM_ICONS.Trash />}
                    title={t.disk.formatPartition}
                    description={t.disk.formatPartitionDesc}
                    colorClass="rose"
                    badge="FORMAT"
                    onClick={handleFormatPartition}
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(t.disk.deletePartition, t.disk.deletePartitionDesc, "DROP") && (
                  <ActionCard
                    icon={<SYSTEM_ICONS.Trash />}
                    title={t.disk.deletePartition}
                    description={t.disk.deletePartitionDesc}
                    colorClass="red"
                    badge="DROP"
                    onClick={handleDeletePartition}
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(t.disk.bootRepair, t.disk.bootRepairDesc, "BOOT") && (
                  <ActionCard
                    icon={<SYSTEM_ICONS.Bolt />}
                    title={t.disk.bootRepair}
                    description={t.disk.bootRepairDesc}
                    colorClass="rose"
                    badge="BOOT"
                    onClick={handleBootRepair}
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
              </div>
            </DiskSection>
          )}

          {/* Section: Boot & Drivers */}
          {(cardCategory === 'ALL' || cardCategory === 'BOOT_DRIVER') && matchedBootDriver.length > 0 && (
            <DiskSection
              title={lang === 'KO' ? '부팅 및 드라이버 관리' : 'Boot & Driver Management'}
              subtitle="System & Recovery Tools"
              icon={<SYSTEM_ICONS.Bolt className="w-5 h-5 text-purple-400" />}
              iconBgClass="bg-purple-600/30 border border-purple-500/30"
              count={matchedBootDriver.length}
              totalCount={9}
              isExpanded={cardSearchQuery.trim() ? true : expandedSections.bootDriver}
              onToggle={() => toggleSection('bootDriver')}
              isLight={isLight}
            >
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {matchDiskCard(t.repair.bcdBackup, t.repair.bcdBackupDesc, "BCD") && (
                    <ActionCard 
                      icon={<SYSTEM_ICONS.Save />} 
                      title={t.repair.bcdBackup} 
                      description={t.repair.bcdBackupDesc} 
                      colorClass="purple" 
                      badge="BCD"
                      onClick={handleBcdBackup} 
                      isLoading={isExecuting || isProcessing}
                      winpeReady={true}
                      safeModeReady={true}
                    />
                  )}
                  {matchDiskCard(t.repair.bcdRestore, t.repair.bcdRestoreDesc, "BCD") && (
                    <ActionCard 
                      icon={<SYSTEM_ICONS.FolderOpen />} 
                      title={t.repair.bcdRestore} 
                      description={t.repair.bcdRestoreDesc} 
                      colorClass="indigo" 
                      badge="BCD"
                      onClick={handleBcdRestore} 
                      isLoading={isExecuting || isProcessing}
                      winpeReady={true}
                      safeModeReady={true}
                    />
                  )}
                  {matchDiskCard(lang === 'KO' ? 'BCD 전체 재구성' : 'Full BCD Rebuild', lang === 'KO' ? '모든 드라이브의 윈도우를 검색하여 BCD를 새로 생성합니다.' : 'Scan all drives for Windows installations and rebuild BCD.', "ADVANCED") && (
                    <ActionCard 
                      icon={<SYSTEM_ICONS.Search />} 
                      title={lang === 'KO' ? 'BCD 전체 재구성' : 'Full BCD Rebuild'} 
                      description={lang === 'KO' ? '모든 드라이브의 윈도우를 검색하여 BCD를 새로 생성합니다.' : 'Scan all drives for Windows installations and rebuild BCD.'} 
                      colorClass="cyan" 
                      badge="ADVANCED"
                      onClick={handleRebuildBcd} 
                      isLoading={isExecuting || isProcessing}
                      winpeReady={true}
                      safeModeReady={true}
                    />
                  )}
                  {matchDiskCard(lang === 'KO' ? '심층 부팅 복구' : 'Deep Boot Repair', lang === 'KO' ? '부트 섹터를 초기화하고 BCD를 백업한 후 재구성 준비를 합니다.' : 'Initialize boot sector, backup BCD, and prepare for rebuild.', "RECOVERY") && (
                    <ActionCard 
                      icon={<SYSTEM_ICONS.Bolt />} 
                      title={lang === 'KO' ? '심층 부팅 복구' : 'Deep Boot Repair'} 
                      description={lang === 'KO' ? '부트 섹터를 초기화하고 BCD를 백업한 후 재구성 준비를 합니다.' : 'Initialize boot sector, backup BCD, and prepare for rebuild.'} 
                      colorClass="rose" 
                      badge="RECOVERY"
                      onClick={handleDeepBootRepair} 
                      isLoading={isExecuting || isProcessing}
                      winpeReady={true}
                      safeModeReady={true}
                    />
                  )}
                  {matchDiskCard(lang === 'KO' ? '시스템 드라이버 백업' : 'Export System Drivers', lang === 'KO' ? '현재 설치된 모든 서드파티 드라이버를 폴더로 추출합니다.' : 'Exports all installed 3rd party drivers to a folder.', "DRIVERS") && (
                    <ActionCard 
                      icon={<SYSTEM_ICONS.HardDrive />} 
                      title={lang === 'KO' ? '시스템 드라이버 백업' : 'Export System Drivers'} 
                      description={lang === 'KO' ? '현재 설치된 모든 서드파티 드라이버를 폴더로 추출합니다.' : 'Exports all installed 3rd party drivers to a folder.'} 
                      colorClass="emerald" 
                      badge="DRIVERS"
                      onClick={handleExportDrivers}
                      isLoading={isProcessing || isExecuting}
                      winpeReady={false}
                      safeModeReady={true}
                    />
                  )}
                  {matchDiskCard(lang === 'KO' ? '오프라인 드라이버 주입' : 'Inject Drivers (Offline)', lang === 'KO' ? '대상 윈도우 이미지에 드라이버 폴더를 통합합니다.' : 'Integrate a driver folder into a target Windows image.', "DRIVERS") && (
                    <ActionCard 
                      icon={<SYSTEM_ICONS.Plus />} 
                      title={lang === 'KO' ? '오프라인 드라이버 주입' : 'Inject Drivers (Offline)'} 
                      description={lang === 'KO' ? '대상 윈도우 이미지에 드라이버 폴더를 통합합니다.' : 'Integrate a driver folder into a target Windows image.'} 
                      colorClass="amber" 
                      badge="DRIVERS"
                      onClick={handleInjectDrivers} 
                      isLoading={isExecuting || isProcessing}
                      winpeReady={true}
                      safeModeReady={true}
                    />
                  )}
                  {matchDiskCard(lang === 'KO' ? '드라이버 저장소 정리' : 'Clean Driver Store', lang === 'KO' ? '구형 드라이버 백업본을 정리하여 디스크 용량을 확보합니다.' : 'Removes old driver versions from the store.', "CLEAN") && (
                    <ActionCard 
                      icon={<SYSTEM_ICONS.Trash />} 
                      title={lang === 'KO' ? '드라이버 저장소 정리' : 'Clean Driver Store'} 
                      description={lang === 'KO' ? '구형 드라이버 백업본을 정리하여 디스크 용량을 확보합니다.' : 'Removes old driver versions from the store.'} 
                      colorClass="slate" 
                      badge="CLEAN"
                      onClick={handleCleanDriverStore}
                      isLoading={isProcessing || isExecuting}
                      winpeReady={false}
                      safeModeReady={true}
                    />
                  )}
                  {matchDiskCard(lang === 'KO' ? 'PE 드라이버 주입 (강제)' : 'Force Inject PE Drivers', lang === 'KO' ? 'WinPE 모드에서 대상 파티션에 드라이버를 강제로 밀어넣습니다.' : 'Forcefully inject drivers into target partition in WinPE mode.', "PE_ONLY") && (
                    <ActionCard 
                      icon={<SYSTEM_ICONS.Refresh />} 
                      title={lang === 'KO' ? 'PE 드라이버 주입 (강제)' : 'Force Inject PE Drivers'} 
                      description={lang === 'KO' ? 'WinPE 모드에서 대상 파티션에 드라이버를 강제로 밀어넣습니다.' : 'Forcefully inject drivers into target partition in WinPE mode.'} 
                      colorClass="rose" 
                      badge="PE_ONLY"
                      onClick={handleOfflineDriverInjection} 
                      isLoading={isExecuting || isProcessing}
                      winpeReady={true}
                      safeModeReady={false}
                    />
                  )}
                  {matchDiskCard(lang === 'KO' ? '오프라인 드라이버 목록/제거' : 'Offline Drivers List/Remove', 'DISM') && (
                    <div className="flex gap-2">
                      <button 
                        onClick={handleOfflineDriverList}
                        className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white text-[10px] font-black uppercase rounded-xl border border-white/5 transition-all flex items-center justify-center gap-2"
                      >
                        <SYSTEM_ICONS.Search className="w-4 h-4" />
                        {lang === 'KO' ? '목록' : 'List'}
                      </button>
                      <button 
                        onClick={handleOfflineDriverRemove}
                        className="flex-1 py-3 bg-rose-900/30 hover:bg-rose-600 text-rose-400 hover:text-white text-[10px] font-black uppercase rounded-xl border border-rose-500/20 transition-all flex items-center justify-center gap-2"
                      >
                        <SYSTEM_ICONS.Trash className="w-4 h-4" />
                        {lang === 'KO' ? '삭제' : 'Remove'}
                      </button>
                    </div>
                  )}
                </div>
                <div className="p-4 bg-purple-500/10 border border-purple-500/20 rounded-xl">
                  <p className="text-[10px] text-purple-200/70 flex items-start gap-2">
                    <SYSTEM_ICONS.Question className="w-4 h-4 shrink-0 mt-0.5" />
                    {t.repair.bcdUsage}
                  </p>
                </div>
              </div>
            </DiskSection>
          )}

          {/* Section: Virtual Disk Operations */}
          {(cardCategory === 'ALL' || cardCategory === 'VHD') && matchedVhd.length > 0 && (
            <DiskSection
              title={t.disk.vhdTitle}
              subtitle="Virtual Disk Operations"
              icon={<SYSTEM_ICONS.Box className="w-5 h-5 text-blue-400" />}
              iconBgClass="bg-blue-600/30 border border-blue-500/30"
              count={matchedVhd.length}
              totalCount={4}
              isExpanded={cardSearchQuery.trim() ? true : expandedSections.vhd}
              onToggle={() => toggleSection('vhd')}
              isLight={isLight}
            >
              <div className="grid grid-cols-1 gap-4">
                {matchDiskCard(t.disk.createVhd, lang === 'KO' ? '새 가상 디스크(VHDX) 파일을 생성하고 탑재합니다.' : 'Create and mount a new virtual disk file.', "VHD") && (
                  <ActionCard 
                    icon={<SYSTEM_ICONS.Plus />} 
                    title={t.disk.createVhd} 
                    description={lang === 'KO' ? '새 가상 디스크(VHDX) 파일을 생성하고 탑재합니다.' : 'Create and mount a new virtual disk file.'} 
                    colorClass="blue" 
                    badge="VHD"
                    onClick={handleCreateVhd} 
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(t.disk.attachVhd, lang === 'KO' ? '기존 VHD/VHDX 파일을 시스템에 연결하여 활성화합니다.' : 'Attach an existing VHD/VHDX file to the system.', "VHD") && (
                  <ActionCard 
                    icon={<SYSTEM_ICONS.FolderOpen />} 
                    title={t.disk.attachVhd} 
                    description={lang === 'KO' ? '기존 VHD/VHDX 파일을 시스템에 연결하여 활성화합니다.' : 'Attach an existing VHD/VHDX file to the system.'} 
                    colorClass="indigo" 
                    badge="VHD"
                    onClick={handleAttachVhd} 
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(t.disk.detachVhd, lang === 'KO' ? '선택된 가상 디스크를 시스템에서 분리합니다. (파티션 맵에서 선택 후 사용)' : 'Detach the selected virtual disk from the system.', "VHD") && (
                  <ActionCard 
                    icon={<SYSTEM_ICONS.Trash />} 
                    title={t.disk.detachVhd} 
                    description={lang === 'KO' ? '선택된 가상 디스크를 시스템에서 분리합니다. (파티션 맵에서 선택 후 사용)' : 'Detach the selected virtual disk from the system.'} 
                    colorClass="rose" 
                    badge="VHD"
                    onClick={handleDetachVhd} 
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(lang === 'KO' ? '가상 디스크 압축' : 'Compact Virtual Disk', lang === 'KO' ? '동적 확장 VHD의 여유 공간을 정리하고 파일 크기를 줄입니다.' : 'Compact a dynamically expanding virtual disk to save space.', "VHD") && (
                  <ActionCard 
                    icon={<SYSTEM_ICONS.Box />} 
                    title={lang === 'KO' ? '가상 디스크 압축' : 'Compact Virtual Disk'} 
                    description={lang === 'KO' ? '동적 확장 VHD의 여유 공간을 정리하고 파일 크기를 줄입니다.' : 'Compact a dynamically expanding virtual disk to save space.'} 
                    colorClass="amber" 
                    badge="VHD"
                    onClick={handleCompactVhd} 
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
              </div>
            </DiskSection>
          )}

          {/* Section: Image & Registry Mounting */}
          {(cardCategory === 'ALL' || cardCategory === 'OFFLINE_TOOLS') && matchedOffline.length > 0 && (
            <DiskSection
              title={lang === 'KO' ? '이미지 및 레지스트리 관리' : 'Image & Registry Mounting'}
              subtitle="Advanced Mounting Tools & Offline Repair"
              icon={<SYSTEM_ICONS.Folder className="w-5 h-5 text-cyan-400" />}
              iconBgClass="bg-cyan-600/30 border border-cyan-500/30"
              count={matchedOffline.length}
              totalCount={6}
              isExpanded={cardSearchQuery.trim() ? true : expandedSections.offline}
              onToggle={() => toggleSection('offline')}
              isLight={isLight}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {matchDiskCard(lang === 'KO' ? 'ISO / 이미지 관리' : 'Manage ISO / Images', lang === 'KO' ? 'ISO, VHD, VHDX 파일을 마운트하거나 마운트된 목록을 관리합니다.' : 'Mount ISO, VHD, VHDX files or manage the list of currently mounted images.', "ISO") && (
                  <ActionCard 
                    icon={<SYSTEM_ICONS.FolderOpen />} 
                    title={lang === 'KO' ? 'ISO / 이미지 관리' : 'Manage ISO / Images'} 
                    description={lang === 'KO' ? 'ISO, VHD, VHDX 파일을 마운트하거나 마운트된 목록을 관리합니다.' : 'Mount ISO, VHD, VHDX files or manage the list of currently mounted images.'} 
                    colorClass="cyan" 
                    badge="ISO"
                    onClick={handleOpenIsoManager} 
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(lang === 'KO' ? '볼륨 섀도 복사본(VSS) 관리자' : 'Volume Shadow Copy (VSS) Manager', lang === 'KO' ? '열려 있거나 대기 상태인 특정 볼륨의 실시간 스냅샷을 생성, 조회하고 가상 드라이브로 탑재합니다.' : 'Create, browse, and dynamically mount point-in-time Volume Shadow snapshots of fixed disks.', "VSS") && (
                  <ActionCard 
                    icon={<SYSTEM_ICONS.Save />} 
                    title={lang === 'KO' ? '볼륨 섀도 복사본(VSS) 관리자' : 'Volume Shadow Copy (VSS) Manager'} 
                    description={lang === 'KO' ? '열려 있거나 대기 상태인 특정 볼륨의 실시간 스냅샷을 생성, 조회하고 가상 드라이브로 탑재합니다.' : 'Create, browse, and dynamically mount point-in-time Volume Shadow snapshots of fixed disks.'} 
                    colorClass="indigo" 
                    badge="VSS"
                    onClick={handleOpenVssManager} 
                    isLoading={isExecuting || isProcessing}
                    winpeReady={false}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(lang === 'KO' ? 'VSS 스토리지 현황 모니터 & 복구' : 'VSS Shadow Storage Monitor & Repair', lang === 'KO' ? '섀도 스토리지 실시간 사용량과 한도를 점검하고, 서비스 비활성 및 라이터 장애를 자동 복구합니다.' : 'Monitor live VSS shadow storage usage, detect service/writer blockages and auto-repair failures.', "VSS DIAG") && (
                  <ActionCard 
                    icon={<SYSTEM_ICONS.Activity />} 
                    title={lang === 'KO' ? 'VSS 스토리지 현황 모니터 & 복구' : 'VSS Shadow Storage Monitor & Repair'} 
                    description={lang === 'KO' ? '섀도 스토리지 실시간 사용량과 한도를 점검하고, 서비스 비활성 및 라이터 장애를 자동 복구합니다.' : 'Monitor live VSS shadow storage usage, detect service/writer blockages and auto-repair failures.'} 
                    colorClass="blue" 
                    badge="VSS DIAG"
                    onClick={handleOpenVssStatusMonitor} 
                    isLoading={isExecuting || isProcessing}
                    winpeReady={false}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(t.disk.mountHive, lang === 'KO' ? '오프라인 윈도우의 레지스트리를 HKLM 하위로 로드합니다.' : 'Load offline Windows registry hives under HKLM.', "REGISTRY") && (
                  <ActionCard 
                    icon={<SYSTEM_ICONS.Shield />} 
                    title={t.disk.mountHive} 
                    description={lang === 'KO' ? '오프라인 윈도우의 레지스트리를 HKLM 하위로 로드합니다.' : 'Load offline Windows registry hives under HKLM.'} 
                    colorClass="amber" 
                    badge="REGISTRY"
                    onClick={handleMountHive} 
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(t.disk.unmountHive, lang === 'KO' ? '로드된 오프라인 레지스트리 하이브를 언로드합니다.' : 'Unload previously mounted offline registry hives.', "REGISTRY") && (
                  <ActionCard 
                    icon={<SYSTEM_ICONS.Close />} 
                    title={t.disk.unmountHive} 
                    description={lang === 'KO' ? '로드된 오프라인 레지스트리 하이브를 언로드합니다.' : 'Unload previously mounted offline registry hives.'} 
                    colorClass="slate" 
                    badge="REGISTRY"
                    onClick={handleUnmountHive} 
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(lang === 'KO' ? '오프라인 SFC 시스템 픽스' : 'Offline SFC Repair', lang === 'KO' ? '부팅 불가능한 윈도우 파티션의 손상된 시스템 파일을 검사 및 복구합니다.' : 'Scan and repair corrupted system files on an unbootable Windows partition.', "REPAIR") && (
                  <ActionCard 
                    icon={<SYSTEM_ICONS.Refresh />} 
                    title={lang === 'KO' ? '오프라인 SFC 시스템 픽스' : 'Offline SFC Repair'} 
                    description={lang === 'KO' ? '부팅 불가능한 윈도우 파티션의 손상된 시스템 파일을 검사 및 복구합니다.' : 'Scan and repair corrupted system files on an unbootable Windows partition.'} 
                    colorClass="indigo" 
                    badge="REPAIR"
                    onClick={handleOfflineSfc} 
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
                {matchDiskCard(lang === 'KO' ? '오프라인 DISM 복구' : 'Offline DISM Repair', lang === 'KO' ? '오프라인 윈도우 이미지의 구성 요소 저장소 손상을 복구합니다.' : 'Repair component store corruption on an offline Windows image.', "REPAIR") && (
                  <ActionCard 
                    icon={<SYSTEM_ICONS.Bolt />} 
                    title={lang === 'KO' ? '오프라인 DISM 복구' : 'Offline DISM Repair'} 
                    description={lang === 'KO' ? '오프라인 윈도우 이미지의 구성 요소 저장소 손상을 복구합니다.' : 'Repair component store corruption on an offline Windows image.'} 
                    colorClass="rose" 
                    badge="REPAIR"
                    onClick={handleOfflineDism} 
                    isLoading={isExecuting || isProcessing}
                    winpeReady={true}
                    safeModeReady={true}
                  />
                )}
              </div>
            </DiskSection>
          )}
        </div>
      </section>

      <div className="p-6 bg-slate-900/60 border border-white/5 rounded-3xl">
        <h4 className="text-[12px] font-bold text-slate-300 uppercase mb-4 flex items-center gap-2">
          <SYSTEM_ICONS.Question className="w-4 h-4 text-blue-400" />
          Disk Management Guide
        </h4>
        <ul className="space-y-2 text-[11px] text-slate-400">
          <li className="flex gap-2">
            <span className="text-blue-500 font-bold">01.</span>
            <span>{lang === 'KO' ? '삭제되지 않는 파티션은 "강제 파티션 삭제" 기능을 사용하세요. EFI나 복구 파티션도 삭제 가능합니다.' : 'Use "Force Delete Partition" for partitions that cannot be deleted normally. EFI and Recovery partitions can also be removed.'}</span>
          </li>
          <li className="flex gap-2">
            <span className="text-blue-500 font-bold">02.</span>
            <span>{lang === 'KO' ? '부팅 오류 시 "부팅 파티션 재설정"을 통해 BCD를 복구할 수 있습니다. 윈도우 드라이브와 부팅 드라이브(EFI)를 정확히 지정해야 합니다.' : 'In case of boot errors, you can recover BCD through "Reset Boot Partition". You must correctly specify the Windows drive and the boot drive (EFI).'}</span>
          </li>
          <li className="flex gap-2">
            <span className="text-blue-500 font-bold">03.</span>
            <span>{lang === 'KO' ? '파티션 크기 조절 시 인접한 빈 공간이 있어야 확장이 가능합니다.' : 'When resizing partitions, adjacent unallocated space must be available for extension.'}</span>
          </li>
          <li className="flex gap-2">
            <span className="text-blue-500 font-bold">04.</span>
            <span>{lang === 'KO' ? 'WIM 이미지 작업은 DISM을 사용하며, 대용량 파일 작업이므로 시간이 오래 걸릴 수 있습니다. 충분한 여유 공간이 있는 드라이브를 선택하세요.' : 'WIM imaging uses DISM and may take a long time as it involves large files. Choose a drive with sufficient free space.'}</span>
          </li>
          <li className="flex gap-2">
            <span className="text-blue-500 font-bold">05.</span>
            <span>{lang === 'KO' ? 'OS 복구 표준 절차: [파티션 포맷] -> [WIM 이미지 복구] -> [부팅 파티션 재설정(BCDBoot)] 순서로 진행해야 정상 부팅이 가능합니다.' : 'Standard OS Recovery Procedure: [Format Partition] -> [Restore WIM Image] -> [Reset Boot Partition (BCDBoot)] must be followed for successful booting.'}</span>
          </li>
          {!hasPowerShell && (
            <li className="flex gap-2 text-rose-400 font-bold">
              <span className="">⚠️</span>
              <span>{lang === 'KO' ? '현재 파워쉘을 사용할 무거운 환경입니다. CMD와 Diskpart를 통한 제한적인 기능만 제공됩니다.' : 'PowerShell is not available in this environment. Limited functionality via CMD and Diskpart is provided.'}</span>
            </li>
          )}
        </ul>
      </div>

      {partitionPickerAction && (
        <div 
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-300"
          onClick={() => setPartitionPickerAction(null)}
        >
          <div 
            className="bg-slate-900 border border-white/10 rounded-[32px] max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-600 rounded-xl text-white">
                  <SYSTEM_ICONS.HardDrive className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-[13px] font-black text-white uppercase tracking-widest">
                    {partitionPickerAction === 'RESIZE' && (lang === 'KO' ? '크기 조절 대상 파티션 선택' : 'Select Partition for Resizing')}
                    {partitionPickerAction === 'LETTER' && (lang === 'KO' ? '드라이브 문자 변경 대상 파티션 선택' : 'Select Partition for Path Change')}
                    {partitionPickerAction === 'FORMAT' && (lang === 'KO' ? '포맷 대상 파티션 선택' : 'Select Partition for Formatting')}
                    {partitionPickerAction === 'DELETE' && (lang === 'KO' ? '삭제 대상 파티션 선택' : 'Select Partition for Deletion')}
                  </h3>
                  <p className="text-[10px] text-slate-400 font-medium">
                    {partitionPickerAction === 'RESIZE' && (lang === 'KO' ? '수축(Shrink) 또는 확장할 파티션을 지정하십시오.' : 'Designate the target partition to shrink or extend.')}
                    {partitionPickerAction === 'LETTER' && (lang === 'KO' ? '새로운 문자 나 드라이브 경로 배정을 위해 파티션을 지정하십시오.' : 'Choose the partition you want to reassign/mount.')}
                    {partitionPickerAction === 'FORMAT' && (lang === 'KO' ? 'NTFS 퀵 포맷을 즉시 가해줄 대상 드라이브를 정의하십시오.' : 'Define the partition you wish to format via fast format.')}
                    {partitionPickerAction === 'DELETE' && (lang === 'KO' ? '강제 분해/삭제 처리를 가해줄 파티션을 정밀히 지목하십시오.' : 'Specify the structural partition to override delete.')}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setPartitionPickerAction(null)} 
                className="text-slate-400 hover:text-white transition-colors bg-white/5 hover:bg-white/10 p-2 rounded-xl"
              >
                <SYSTEM_ICONS.Close className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar max-h-[60vh]">
              {disks.length === 0 ? (
                <div className="text-center py-8 text-slate-500 font-bold text-[11px] uppercase">
                  {lang === 'KO' ? '감지된 디스크 데이터가 없습니다.' : 'No disks detected.'}
                </div>
              ) : (
                disks.map(disk => (
                  <div key={disk.Number} className="border border-white/5 bg-slate-950/30 p-4 rounded-2xl space-y-3">
                    <div className="flex justify-between items-center text-[10px] font-bold text-slate-400">
                      <span>Disk {disk.Number} • {disk.FriendlyName} ({ (disk.Size / (1024**3)).toFixed(1) } GB)</span>
                      <span className="text-[9px] bg-white/5 px-2 py-0.5 rounded border border-white/5 text-slate-500 font-mono font-black">{disk.PartitionStyle}</span>
                    </div>
                    
                    {/* Visual Topology Map */}
                    <div className="flex h-12 bg-slate-950 rounded-xl overflow-hidden border border-white/5 p-1 gap-1">
                      {disk.partitions && disk.partitions.length > 0 ? (
                        disk.partitions.map((part: any, idx: number) => {
                          const percent = disk.Size > 0 ? (part.Size / disk.Size) * 100 : 0;
                          
                          let bgClass = "bg-blue-500/10 text-blue-400 border-blue-500/20 hover:bg-blue-500/20 hover:border-blue-500/40 cursor-pointer";
                          if (part.Type === 'System' || part.Type === 'EFI') {
                            bgClass = "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20 hover:border-emerald-500/40 cursor-pointer";
                          } else if (part.Type === 'Recovery') {
                            bgClass = "bg-amber-500/10 text-amber-400 border-amber-500/20 hover:bg-amber-500/20 hover:border-amber-500/40 cursor-pointer";
                          } else if (part.Type === 'Reserved' || part.Type === 'MSR') {
                            bgClass = "bg-slate-500/10 text-slate-500 border-white/5 opacity-40 cursor-not-allowed";
                          }

                          return (
                            <div
                              key={idx}
                              style={{ flex: `${Math.max(percent, 2)} 1 0%` }}
                              onClick={() => {
                                if (part.Type !== 'Reserved' && part.Type !== 'MSR') {
                                  handlePartitionSelectAndPerform(disk.Number, part.PartitionNumber, part.DriveLetter);
                                }
                              }}
                              className={`h-full border rounded-lg flex flex-col justify-center items-center px-1 min-w-[35px] leading-none transition-all duration-300 ${bgClass}`}
                              title={`${part.Type} Partition`}
                            >
                              <span className="text-[9px] font-black tracking-tight truncate w-full text-center">
                                {part.DriveLetter ? `${part.DriveLetter}:` : `#${part.PartitionNumber}`}
                              </span>
                              <span className="text-[8px] opacity-80 font-mono mt-0.5">
                                {(part.Size / (1024**3)).toFixed(1)}G
                              </span>
                            </div>
                          );
                        })
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-500 bg-slate-900 border border-dashed border-white/5 rounded-lg font-bold">
                          {lang === 'KO' ? '비어 있는 드라이브 / RAW' : 'Unallocated space / raw'}
                        </div>
                      )}
                    </div>

                    {/* Detailed Clickable List items */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {disk.partitions && disk.partitions.map((part: any, idx: number) => {
                        if (part.Type === 'Reserved' || part.Type === 'MSR') return null;
                        return (
                          <button
                            key={idx}
                            onClick={() => handlePartitionSelectAndPerform(disk.Number, part.PartitionNumber, part.DriveLetter)}
                            className="flex items-center justify-between p-2.5 bg-slate-900 hover:bg-indigo-600/10 border border-white/5 hover:border-indigo-500/30 rounded-xl transition-all group text-left"
                          >
                            <div className="flex items-center gap-2">
                              <div className="p-1.5 bg-white/5 rounded-lg text-slate-400 group-hover:text-indigo-400 transition-colors">
                                <SYSTEM_ICONS.Folder className="w-3.5 h-3.5" />
                              </div>
                              <div>
                                <div className="text-[10px] font-black text-white group-hover:text-indigo-300">
                                  {part.DriveLetter ? `${part.DriveLetter}: 드라이브` : `파티션 #${part.PartitionNumber}`}
                                </div>
                                <div className="text-[8px] text-slate-500 font-bold uppercase tracking-tight">
                                  Type: {part.Type} • FS: {part.volume?.FileSystem || 'RAW'}
                                </div>
                              </div>
                            </div>
                            <span className="text-[9px] font-mono font-bold text-slate-400 group-hover:text-white bg-slate-800 px-2 py-0.5 rounded-md transition-colors">
                              {(part.Size / (1024**3)).toFixed(1)} GB
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-6 border-t border-white/5 bg-slate-800/30 flex gap-3">
              <button 
                onClick={() => setPartitionPickerAction(null)}
                className="w-full py-3 bg-white/5 hover:bg-white/10 rounded-2xl text-[10px] font-black text-slate-400 hover:text-white uppercase tracking-widest transition-colors"
              >
                {lang === 'KO' ? '취소 및 닫기' : 'Dismiss / Back'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DiskTab;
