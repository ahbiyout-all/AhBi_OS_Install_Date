import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { Wrench } from 'lucide-react';
import { systemApi } from '@/services/systemApi';
import { WinpeDialog } from '@/lib/winpeDialog';
import { RestorePointItem } from '@/types';

interface RestorePointCalendarProps {
  lang: 'KO' | 'EN';
  addLog: (msg: string, type?: 'info' | 'success' | 'error') => void;
  isExecuting?: boolean;
}

// Helpers for classifying restore point types
const classifyRestorePoint = (item: {
  SequenceNumber?: number;
  sequenceNumber?: number;
  Description?: string;
  description?: string;
  CreationTime?: string;
  creationTime?: string;
  RestorePointType?: number | string;
  restorePointType?: number | string;
  EventType?: number;
  eventType?: number;
}): RestorePointItem => {
  const seq = item.sequenceNumber ?? item.SequenceNumber ?? 0;
  const desc = item.description ?? item.Description ?? 'System Checkpoint';
  const cTime = item.creationTime ?? item.CreationTime ?? new Date().toISOString();
  const rType = item.restorePointType ?? item.RestorePointType ?? 12;
  const eType = item.eventType ?? item.EventType ?? 100;

  const descLower = desc.toLowerCase();
  const isAuto =
    descLower.includes('update') ||
    descLower.includes('scheduled') ||
    descLower.includes('driver') ||
    descLower.includes('install') ||
    descLower.includes('automatic') ||
    rType === 0 ||
    rType === 1 ||
    rType === 7 ||
    rType === 10;

  return {
    sequenceNumber: Number(seq),
    description: desc,
    creationTime: String(cTime),
    restorePointType: rType,
    eventType: eType,
    isAuto
  };
};

// Formats date string to YYYY-MM-DD
const extractDateKey = (dateStr: string): string => {
  try {
    if (!dateStr) return '';
    // Formats like "2026-08-22 14:30:00" or "2026-08-22T14:30:00Z"
    if (dateStr.includes('-')) {
      const parts = dateStr.split(' ')[0].split('T')[0];
      return parts;
    }
    if (dateStr.includes('/')) {
      const parts = dateStr.split(' ')[0].split('T')[0];
      return parts.replace(/\//g, '-');
    }

    // WMI format: e.g. "20260920044134.171860-000"
    const wmiMatch = dateStr.match(/^(\d{4})(\d{2})(\d{2})/);
    if (wmiMatch) {
      const y = wmiMatch[1];
      const m = wmiMatch[2];
      const d = wmiMatch[3];
      return `${y}-${m}-${d}`;
    }

    // fallback
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
  } catch (e) {
    // fallback
  }
  return '';
};

// Extract time string HH:mm:ss
const extractTime = (dateStr: string): string => {
  try {
    if (!dateStr) return '00:00:00';
    if (dateStr.includes(' ')) {
      return dateStr.split(' ')[1] || '00:00:00';
    }
    if (dateStr.includes('T')) {
      return dateStr.split('T')[1]?.substring(0, 8) || '00:00:00';
    }

    // WMI Format: e.g., "20260920044134.171860-000"
    const wmiMatch = dateStr.match(/^\d{8}(\d{2})(\d{2})(\d{2})/);
    if (wmiMatch) {
      const h = wmiMatch[1];
      const m = wmiMatch[2];
      const s = wmiMatch[3];
      return `${h}:${m}:${s}`;
    }

    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      return d.toTimeString().split(' ')[0];
    }
  } catch (e) {
    // fallback
  }
  return '00:00:00';
};

export const RestorePointCalendar: React.FC<RestorePointCalendarProps> = ({
  lang,
  addLog,
  isExecuting = false
}) => {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => {
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [today]);

  const [viewYear, setViewYear] = useState<number>(today.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(today.getMonth()); // 0-indexed
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [restorePoints, setRestorePoints] = useState<RestorePointItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [filterType, setFilterType] = useState<'all' | 'manual' | 'auto'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Create point modal / prompt states
  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
  const [newDescription, setNewDescription] = useState<string>('');
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [isRestoring, setIsRestoring] = useState<boolean>(false);
  const [selectedPointForDetail, setSelectedPointForDetail] = useState<RestorePointItem | null>(null);

  // Fetch restore points from system/mock
  const fetchRestorePoints = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await systemApi.executeSystemAction('repair-fetch-restore-points');
      if (res.success && res.output) {
        let rawData: any[] = [];
        try {
          rawData = JSON.parse(res.output);
        } catch (e) {
          // If wrapped in an object or array string
          console.warn('Failed to parse restore points JSON, trying array fallback', e);
        }

        if (Array.isArray(rawData)) {
          const list = rawData.map(classifyRestorePoint);
          // Sort descending by creationTime or sequenceNumber
          list.sort((a, b) => b.sequenceNumber - a.sequenceNumber);
          setRestorePoints(list);
        } else if (rawData && typeof rawData === 'object') {
          // Single object returned
          setRestorePoints([classifyRestorePoint(rawData)]);
        }
      }
    } catch (err) {
      console.error('Failed to fetch restore points:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // System Restore status & enable states
  const [srStatus, setSrStatus] = useState<{
    enabled: boolean;
    isChecking: boolean;
    disableSR?: number;
    vssServiceState?: string;
    srServiceState?: string;
  }>({
    enabled: true,
    isChecking: false
  });
  const [isEnablingSr, setIsEnablingSr] = useState<boolean>(false);
  const [isResettingSr, setIsResettingSr] = useState<boolean>(false);

  // Check System Restore Status
  const checkSrStatus = useCallback(async () => {
    setSrStatus(prev => ({ ...prev, isChecking: true }));
    try {
      const status = await systemApi.nativeSysRestore.getStatus('C:\\');
      if (status) {
        setSrStatus({
          enabled: !!status.isProtectionEnabled,
          isChecking: false,
          disableSR: status.disableSR,
          vssServiceState: status.vssServiceState,
          srServiceState: status.srServiceState
        });
        return;
      }
      const res = await systemApi.executeSystemAction('repair-check-system-restore-status');
      if (res.success && res.output) {
        let data: any = {};
        try {
          data = JSON.parse(res.output);
        } catch {}
        setSrStatus({
          enabled: data.enabled ?? (data.isProtectionEnabled ?? true),
          isChecking: false,
          disableSR: data.disableSR,
          vssServiceState: data.vssServiceState || data.vssState,
          srServiceState: data.srServiceState || data.srState
        });
      } else {
        setSrStatus(prev => ({ ...prev, isChecking: false }));
      }
    } catch {
      setSrStatus(prev => ({ ...prev, isChecking: false }));
    }
  }, []);

  // Enable System Restore
  const handleEnableSystemRestore = async () => {
    setIsEnablingSr(true);
    addLog(lang === 'KO' ? '[시스템 보호] C: 드라이브 시스템 복원 기능 활성화 및 VSS 스토리지 할당 시작...' : '[SYSTEM RESTORE] Enabling System Protection on C: drive & allocating VSS storage...', 'info');
    try {
      const res = await systemApi.nativeSysRestore.enableProtection('C:\\');
      if (res && res.success) {
        addLog(lang === 'KO' ? '시스템 복원 및 VSS 스토리지(10%)가 성공적으로 활성화되었습니다.' : 'System Restore enabled successfully.', 'success');
        await WinpeDialog.alert(
          lang === 'KO'
            ? '✅ C: 드라이브의 시스템 복원(시스템 보호) 기능이 활성화되었습니다!\n\n• 레지스트리 잠금 해제 (DisableSR=0)\n• 24시간 빈도 제한 우회 (CreationFrequency=0)\n• VSS / srservice / swprv 서비스 가동\n• 볼륨 섀도 복사본 스토리지(10%) 할당 완료'
            : '✅ System Protection on C: drive has been enabled successfully!\n\n• Registry unlocked (DisableSR=0)\n• Frequency bypass applied\n• VSS / srservice started\n• Shadow storage (10%) allocated'
        );
        await checkSrStatus();
        await fetchRestorePoints();
      } else {
        const fbRes = await systemApi.executeSystemAction('repair-enable-system-restore');
        if (fbRes.success) {
          addLog(lang === 'KO' ? '시스템 복원 기능이 활성화되었습니다.' : 'System Restore enabled successfully.', 'success');
          await checkSrStatus();
          await fetchRestorePoints();
        } else {
          addLog(lang === 'KO' ? `시스템 복원 활성화 실패: ${fbRes.error || res.error}` : `Failed to enable System Restore: ${fbRes.error || res.error}`, 'error');
          await WinpeDialog.alert(lang === 'KO' ? `시스템 복원 활성화 실패:\n${fbRes.error || res.error || '권한을 확인해 주세요.'}` : `Failed to enable System Restore:\n${fbRes.error || res.error}`);
        }
      }
    } catch (e: any) {
      addLog(`Error enabling System Restore: ${e?.message || e}`, 'error');
    } finally {
      setIsEnablingSr(false);
    }
  };

  // Full Deep Reset & Re-activation of System Protection
  const handleResetSystemRestore = async () => {
    const confirmed = await WinpeDialog.confirm(
      lang === 'KO'
        ? '🛠️ 시스템 복원 전면 재설정 (Deep Reset)을 진행하시겠습니까?\n\n• VSS 프로세스 강제 정리 및 COM DLL 재등록\n• 64비트/32비트 레지스트리 및 그룹 정책 완전 초기화\n• VSS 섀도 스토리지 10% 재할당 및 C: 드라이브 강제 바인딩\n\n이 작업은 시스템 보호가 비활성화로 고착되거나 복원 지점 생성이 거부되는 오류를 완전히 해결합니다.'
        : '🛠️ Perform Full System Protection Deep Reset?\n\n• Reset VSS and re-register COM DLLs\n• Clear 64/32-bit registry & group policy restrictions\n• Reallocate 10% VSS shadow storage on C:\n\nThis completely resolves disabled status and checkpoint creation failures.'
    );
    if (!confirmed) return;

    setIsResettingSr(true);
    addLog(lang === 'KO' ? '[시스템 보호] 시스템 복원 엔진 전면 재설정 및 복구 작업 시작...' : '[SYSTEM RESTORE] Starting deep reset & repair of System Protection engine...', 'info');
    try {
      const res = await systemApi.nativeSysRestore.resetAndEnableProtection('C:\\');
      if (res && res.success) {
        addLog(lang === 'KO' ? '시스템 보호 전면 재설정 및 활성화 성공!' : 'System Protection full reset & activation succeeded!', 'success');
        await WinpeDialog.alert(
          lang === 'KO'
            ? '✅ 시스템 보호 전면 재설정이 성공적으로 완료되었습니다!\n\n관련 서비스와 VSS 스토리지 및 레지스트리가 완전히 재구성되었습니다. 이제 정상적으로 복원 지점을 생성할 수 있습니다.'
            : '✅ Full System Protection reset completed successfully!\nServices, shadow storage, and registry have been reconfigured. You can now create checkpoints.'
        );
        await checkSrStatus();
        await fetchRestorePoints();
      } else {
        const fbRes = await systemApi.executeSystemAction('repair-reset-system-restore');
        if (fbRes.success) {
          addLog(lang === 'KO' ? '시스템 보호 전면 재설정 완료 (보조 파이프라인)' : 'System Protection reset completed via secondary engine', 'success');
          await checkSrStatus();
          await fetchRestorePoints();
        } else {
          addLog(lang === 'KO' ? `재설정 실패: ${fbRes.error || res.error}` : `Reset failed: ${fbRes.error || res.error}`, 'error');
          await WinpeDialog.alert(lang === 'KO' ? `시스템 복원 재설정 실패:\n${fbRes.error || res.error}` : `System Restore reset failed:\n${fbRes.error || res.error}`);
        }
      }
    } catch (e: any) {
      addLog(`Reset failed: ${e?.message || e}`, 'error');
    } finally {
      setIsResettingSr(false);
    }
  };

  useEffect(() => {
    fetchRestorePoints();
    checkSrStatus();
  }, [fetchRestorePoints, checkSrStatus]);

  // Group restore points by date string (YYYY-MM-DD)
  const pointsByDate = useMemo(() => {
    const map: Record<string, RestorePointItem[]> = {};
    restorePoints.forEach((point) => {
      const key = extractDateKey(point.creationTime);
      if (key) {
        if (!map[key]) map[key] = [];
        map[key].push(point);
      }
    });
    return map;
  }, [restorePoints]);

  // Filtered restore points for history list
  const filteredPoints = useMemo(() => {
    return restorePoints.filter((pt) => {
      if (filterType === 'manual' && pt.isAuto) return false;
      if (filterType === 'auto' && !pt.isAuto) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const descMatch = pt.description.toLowerCase().includes(q);
        const seqMatch = String(pt.sequenceNumber).includes(q);
        const dateMatch = pt.creationTime.toLowerCase().includes(q);
        if (!descMatch && !seqMatch && !dateMatch) return false;
      }
      return true;
    });
  }, [restorePoints, filterType, searchQuery]);

  // Points on the currently selected date
  const selectedDatePoints = useMemo(() => {
    if (!selectedDate) return [];
    return pointsByDate[selectedDate] || [];
  }, [selectedDate, pointsByDate]);

  // Calendar matrix calculation
  const calendarDays = useMemo(() => {
    const firstDayIndex = new Date(viewYear, viewMonth, 1).getDay(); // 0 = Sun
    const totalDaysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const days = [];

    // Trailing days from previous month
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = prevMonthDays - i;
      const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
      const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
      const dateKey = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      days.push({
        dayNum,
        dateKey,
        isCurrentMonth: false,
        points: pointsByDate[dateKey] || []
      });
    }

    // Days in current month
    for (let dayNum = 1; dayNum <= totalDaysInMonth; dayNum++) {
      const dateKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      days.push({
        dayNum,
        dateKey,
        isCurrentMonth: true,
        points: pointsByDate[dateKey] || []
      });
    }

    // Leading days for next month to complete 35 or 42 grid cells
    const remainingCells = (7 - (days.length % 7)) % 7;
    for (let dayNum = 1; dayNum <= remainingCells; dayNum++) {
      const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;
      const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
      const dateKey = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      days.push({
        dayNum,
        dateKey,
        isCurrentMonth: false,
        points: pointsByDate[dateKey] || []
      });
    }

    return days;
  }, [viewYear, viewMonth, pointsByDate]);

  // Month navigation handlers
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDate(todayKey);
  };

  // Open Create Restore Point Modal
  const openCreateModal = () => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const now = new Date();
    const defaultName = `AhBiYout_Manual_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
    setNewDescription(defaultName);
    setIsCreateOpen(true);
  };

  // Execute Create Restore Point
  const handleCreateRestorePoint = async () => {
    if (isCreating) return;
    setIsCreating(true);
    const desc = newDescription.trim() || `AhBiYout_Manual_${Date.now()}`;
    addLog(lang === 'KO' ? `[시스템] 복원 지점 생성 시작: "${desc}"` : `[SYSTEM] Creating restore point: "${desc}"`, 'info');

    try {
      // 1. Direct native Win32 C++ srclient.dll execution (<0.05s)
      let res = await systemApi.nativeSysRestore.createRestorePoint(desc);
      
      // 2. If rejected or failed (e.g. VSS service was paused or shadow storage locked), auto-repair and retry
      if (!res || !res.success) {
        addLog(lang === 'KO' ? '[시스템 보호] VSS 섀도 스토리지 자동 재구성 및 2차 생성 시도...' : '[SYSTEM RESTORE] Reconfiguring VSS storage and retrying...', 'info');
        await systemApi.nativeSysRestore.resetAndEnableProtection('C:\\');
        res = await systemApi.executeSystemAction('repair-create-custom-restore-point', { description: desc });
      }

      if (res && res.success) {
        const now = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        const createdDateKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
        const createdTimeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

        let parsedCreated: any = null;
        if (res.output) {
          try {
            parsedCreated = typeof res.output === 'string' ? JSON.parse(res.output) : res.output;
          } catch {}
        }

        const seq = parsedCreated?.sequenceNumber ?? parsedCreated?.SequenceNumber ?? (Date.now() % 100000);
        const creationTime = parsedCreated?.creationTime ?? parsedCreated?.CreationTime ?? `${createdDateKey} ${createdTimeStr}`;
        const newPointItem: RestorePointItem = {
          sequenceNumber: Number(seq),
          description: desc,
          creationTime: String(creationTime),
          restorePointType: 12,
          eventType: 100,
          isAuto: false
        };

        // Instant optimistic update
        setRestorePoints(prev => [newPointItem, ...prev.filter(p => p.sequenceNumber !== newPointItem.sequenceNumber)]);
        // Auto-navigate and focus calendar view on created point
        setViewYear(now.getFullYear());
        setViewMonth(now.getMonth());
        setSelectedDate(createdDateKey);
        setSelectedPointForDetail(newPointItem);

        addLog(lang === 'KO' ? `시스템 복원 지점이 성공적으로 생성되었습니다: "${desc}"` : `Restore point created successfully: "${desc}"`, 'success');
        await WinpeDialog.alert(lang === 'KO' ? `시스템 복원 지점이 생성되었습니다.\n\n명칭: ${desc}\n생성 일시: ${creationTime}` : `System Restore Point created successfully.\n\nDescription: ${desc}\nTimestamp: ${creationTime}`);
        setIsCreateOpen(false);
        await checkSrStatus();
        await fetchRestorePoints();
      } else {
        const err = res.error || (lang === 'KO' ? '권한 부족 또는 VSS 스토리지 오류' : 'Insufficient permissions or VSS error');
        addLog(lang === 'KO' ? `복원 지점 생성 실패: ${err}` : `Failed to create restore point: ${err}`, 'error');
        await WinpeDialog.alert(lang === 'KO' ? `복원 지점 생성 실패:\n${err}` : `Failed to create restore point:\n${err}`);
      }
    } catch (e: any) {
      addLog(`Error creating restore point: ${e?.message || e}`, 'error');
    } finally {
      setIsCreating(false);
    }
  };

  // Trigger System Restore to specific sequence
  const handleRestoreToPoint = async (point: RestorePointItem) => {
    const confirmed = await WinpeDialog.confirm(
      lang === 'KO'
        ? `⚠️ 시스템 복원을 진행하시겠습니까?\n\n복원 대상: #${point.sequenceNumber} - ${point.description}\n생성 일시: ${point.creationTime}\n\n주의: 시스템 복원이 진행되면 컴퓨터가 재부팅될 수 있으며 복원 시점 이후의 설정 변경 사항이 이전 상태로 롤백됩니다.`
        : `⚠️ Do you wish to restore your system to this checkpoint?\n\nTarget: #${point.sequenceNumber} - ${point.description}\nCreated: ${point.creationTime}\n\nNote: System may reboot and any system configuration after this date will be rolled back.`
    );

    if (!confirmed) return;

    setIsRestoring(true);
    addLog(lang === 'KO' ? `[시스템 복원] #${point.sequenceNumber} 복원 지점으로 복원 시작...` : `[SYSTEM RESTORE] Initiating restore to point #${point.sequenceNumber}...`, 'info');

    try {
      const res = await systemApi.executeSystemAction('repair-restore-to-point', { sequenceNumber: point.sequenceNumber });
      if (res.success) {
        addLog(lang === 'KO' ? `시스템 복원 작업이 트리거되었습니다.` : `System restore operation triggered.`, 'success');
        await WinpeDialog.alert(lang === 'KO' ? `복원 작업이 정상적으로 전송되었습니다.\nWindows 복원 프로세스가 진행됩니다.` : `Restore command sent successfully. Windows restore process is running.`);
      } else {
        addLog(lang === 'KO' ? `시스템 복원 요청 실패: ${res.error}` : `System restore request failed: ${res.error}`, 'error');
        await WinpeDialog.alert(lang === 'KO' ? `시스템 복원 요청 실패:\n${res.error || '시스템 복원 마법사(rstrui.exe)를 실행합니다.'}` : `Failed to restore:\n${res.error || 'Opening native System Restore wizard.'}`);
        await systemApi.executeSystemAction('repair-launch-rstrui');
      }
    } catch (e: any) {
      addLog(`Restore failed: ${e?.message || e}`, 'error');
    } finally {
      setIsRestoring(false);
    }
  };

  // Launch Windows Native System Restore Wizard (rstrui.exe)
  const handleLaunchRstrui = async () => {
    addLog(lang === 'KO' ? `[도구] Windows 시스템 복원 마법사(rstrui.exe) 실행` : `[TOOL] Launching Windows System Restore Wizard (rstrui.exe)`, 'info');
    await systemApi.executeSystemAction('repair-launch-rstrui');
  };

  // Summary Metrics
  const totalCount = restorePoints.length;
  const autoCount = restorePoints.filter((p) => p.isAuto).length;
  const manualCount = totalCount - autoCount;
  const latestPoint = restorePoints[0] || null;

  const monthNamesKO = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];
  const monthNamesEN = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const weekDays = lang === 'KO' ? ['일', '월', '화', '수', '목', '금', '토'] : ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  return (
    <div id="restore-point-calendar-container" className="bg-slate-900/60 border border-indigo-500/20 rounded-3xl p-6 md:p-8 shadow-2xl space-y-6 relative overflow-hidden">
      {/* Subtle Background Glow */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10 border-b border-white/5 pb-6">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-gradient-to-br from-indigo-600 to-blue-700 rounded-2xl shadow-lg shadow-indigo-500/20">
            <SYSTEM_ICONS.Calendar className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-black text-white uppercase tracking-tight">
                {lang === 'KO' ? '시스템 복원 지점 캘린더 & 백업 타임라인' : 'System Restore Points Calendar & Timeline'}
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                PRO
              </span>
              <div className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black border transition-all ${
                srStatus.enabled 
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' 
                  : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
              }`}>
                <div className={`w-2 h-2 rounded-full ${srStatus.enabled ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
                <span>
                  {srStatus.enabled 
                    ? (lang === 'KO' ? '시스템 보호: 활성화됨' : 'System Protection: ENABLED')
                    : (lang === 'KO' ? '시스템 보호: 비활성화됨' : 'System Protection: DISABLED')}
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              {lang === 'KO'
                ? '자동 및 수동으로 생성된 시스템 복원 지점의 생성 이력을 시각적 달력으로 확인하고 원클릭으로 복원합니다.'
                : 'Visually track automated and manual system restore checkpoints on the calendar with one-click rollback.'}
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            id="btn-reset-system-restore"
            onClick={handleResetSystemRestore}
            disabled={isExecuting || isResettingSr}
            className="flex items-center gap-2 px-3.5 py-2.5 bg-rose-600/20 hover:bg-rose-600/30 active:scale-95 text-rose-300 text-xs font-bold rounded-2xl transition-all border border-rose-500/30 shadow-lg shadow-rose-950/20"
            title={lang === 'KO' ? '시스템 보호 전면 재설정, VSS 스토리지 10% 재할당 및 그룹정책 초기화' : 'Deep Reset System Protection, Reallocate VSS Storage & Reset Policies'}
          >
            <Wrench className={`w-4 h-4 ${isResettingSr ? 'animate-spin text-rose-400' : 'text-rose-400'}`} />
            <span>{isResettingSr ? (lang === 'KO' ? '전면 재설정 중...' : 'Resetting...') : (lang === 'KO' ? '전면 재설정 & 강력 복구' : 'Deep Reset')}</span>
          </button>

          <button
            id="btn-enable-system-restore"
            onClick={handleEnableSystemRestore}
            disabled={isExecuting || isEnablingSr}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black rounded-2xl shadow-lg transition-all border ${
              !srStatus.enabled
                ? 'bg-amber-600 hover:bg-amber-500 text-white border-amber-400/30 shadow-amber-950/40 animate-pulse'
                : 'bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-200 border-indigo-500/30'
            }`}
            title={lang === 'KO' ? 'C: 드라이브 시스템 복원 보호 기능 활성화' : 'Enable System Protection on C: drive'}
          >
            <SYSTEM_ICONS.Bolt className={`w-4 h-4 ${isEnablingSr ? 'animate-spin' : ''}`} />
            <span>
              {isEnablingSr 
                ? (lang === 'KO' ? '활성화 중...' : 'Enabling...') 
                : (lang === 'KO' ? '시스템 복원 활성화' : 'Enable System Restore')}
            </span>
          </button>

          <button
            id="btn-create-restore-point-modal"
            onClick={openCreateModal}
            disabled={isExecuting || isCreating}
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-black rounded-2xl shadow-lg shadow-emerald-950/40 transition-all border border-emerald-400/20"
          >
            <SYSTEM_ICONS.Plus className="w-4 h-4" />
            <span>{lang === 'KO' ? '새 복원 지점 생성' : 'Create Checkpoint'}</span>
          </button>

          <button
            id="btn-refresh-restore-points"
            onClick={fetchRestorePoints}
            disabled={isLoading || isExecuting}
            className="flex items-center gap-2 px-3.5 py-2.5 bg-white/5 hover:bg-white/10 active:scale-95 text-slate-200 text-xs font-bold rounded-2xl transition-all border border-white/10"
            title={lang === 'KO' ? '복원 지점 새로고침' : 'Refresh Restore Points'}
          >
            <SYSTEM_ICONS.Refresh className={`w-4 h-4 ${isLoading ? 'animate-spin text-indigo-400' : 'text-slate-400'}`} />
            <span className="hidden sm:inline">{lang === 'KO' ? '새로고침' : 'Refresh'}</span>
          </button>

          <button
            id="btn-launch-rstrui"
            onClick={handleLaunchRstrui}
            className="flex items-center gap-2 px-3.5 py-2.5 bg-indigo-500/10 hover:bg-indigo-500/20 active:scale-95 text-indigo-300 text-xs font-bold rounded-2xl transition-all border border-indigo-500/30"
            title={lang === 'KO' ? 'Windows 기본 복원 도구(rstrui.exe) 열기' : 'Launch Windows System Restore UI'}
          >
            <SYSTEM_ICONS.Activity className="w-4 h-4 text-indigo-400" />
            <span className="hidden md:inline">{lang === 'KO' ? 'Windows 복원 마법사' : 'System Restore Wizard'}</span>
          </button>
        </div>
      </div>

      {/* System Protection Disabled Alert Banner */}
      {!srStatus.enabled && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 relative z-10 shadow-lg shadow-amber-950/20">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/20 rounded-xl text-amber-400 border border-amber-500/30 shrink-0">
              <SYSTEM_ICONS.Warning className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-amber-200 uppercase tracking-tight">
                {lang === 'KO' ? '시스템 보호(시스템 복원) 기능이 비활성화되어 있거나 VSS 스토리지가 미할당 상태입니다.' : 'System Protection is currently disabled or VSS storage unallocated.'}
              </h4>
              <p className="text-[11px] text-amber-300/80 mt-0.5">
                {lang === 'KO' ? '64비트 레지스트리 잠금 해제와 10% 섀도 스토리지 할당이 필요합니다. "전면 재설정"을 누르면 즉시 자동 복구됩니다.' : 'Requires 64-bit registry unlock and 10% shadow storage. Click "Deep Reset" to fix immediately.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleResetSystemRestore}
              disabled={isResettingSr}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-500 active:scale-95 text-white text-xs font-black rounded-xl transition-all shadow-md flex items-center gap-1.5"
            >
              <Wrench className={`w-3.5 h-3.5 ${isResettingSr ? 'animate-spin' : ''}`} />
              <span>{isResettingSr ? (lang === 'KO' ? '재설정 중...' : 'Resetting...') : (lang === 'KO' ? '전면 재설정 (권장)' : 'Deep Reset (Rec)')}</span>
            </button>
            <button
              onClick={handleEnableSystemRestore}
              disabled={isEnablingSr}
              className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 active:scale-95 text-black text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-1.5"
            >
              <SYSTEM_ICONS.Bolt className={`w-3.5 h-3.5 ${isEnablingSr ? 'animate-spin' : ''}`} />
              <span>{isEnablingSr ? (lang === 'KO' ? '활성화 중...' : 'Enabling...') : (lang === 'KO' ? '활성화' : 'Enable')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Metric Quick Stats Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 relative z-10">
        <div className="bg-slate-950/60 border border-white/5 rounded-2xl p-3.5 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <SYSTEM_ICONS.Database className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider block">
              {lang === 'KO' ? '총 복원 지점' : 'Total Checkpoints'}
            </span>
            <span className="text-base font-black text-white font-mono">{totalCount}</span>
          </div>
        </div>

        <div className="bg-slate-950/60 border border-white/5 rounded-2xl p-3.5 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <SYSTEM_ICONS.Shield className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider block">
              {lang === 'KO' ? '수동 생성 (AhBiYout)' : 'Manual Checkpoints'}
            </span>
            <span className="text-base font-black text-emerald-400 font-mono">{manualCount}</span>
          </div>
        </div>

        <div className="bg-slate-950/60 border border-white/5 rounded-2xl p-3.5 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            <SYSTEM_ICONS.Sparkles className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider block">
              {lang === 'KO' ? '자동 / Windows 업데이트' : 'Auto / System'}
            </span>
            <span className="text-base font-black text-cyan-400 font-mono">{autoCount}</span>
          </div>
        </div>

        <div className="bg-slate-950/60 border border-white/5 rounded-2xl p-3.5 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
            <SYSTEM_ICONS.Clock className="w-4 h-4" />
          </div>
          <div className="overflow-hidden">
            <span className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider block">
              {lang === 'KO' ? '최근 생성 일시' : 'Latest Backup'}
            </span>
            <span className="text-xs font-black text-purple-300 font-mono truncate block" title={latestPoint?.creationTime || '-'}>
              {latestPoint ? extractDateKey(latestPoint.creationTime) : (lang === 'KO' ? '기록 없음' : 'None')}
            </span>
          </div>
        </div>
      </div>

      {/* Main Dual Layout: Visual Calendar (Left) + Selected Date Details (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 relative z-10">
        {/* Left Column: Visual Calendar Grid (7 cols) */}
        <div className="lg:col-span-7 bg-slate-950/80 border border-white/5 rounded-3xl p-5 md:p-6 space-y-4">
          {/* Calendar Navigation & Month Picker */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h4 className="text-base md:text-lg font-black text-white font-mono tracking-tight">
                {viewYear}년 {monthNamesKO[viewMonth]}
                <span className="text-xs text-slate-400 font-sans ml-2 font-normal">
                  ({monthNamesEN[viewMonth]} {viewYear})
                </span>
              </h4>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                id="btn-calendar-prev-month"
                onClick={handlePrevMonth}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 text-slate-300 border border-white/5 transition-all"
                title={lang === 'KO' ? '이전 달' : 'Previous Month'}
              >
                <SYSTEM_ICONS.ChevronLeft className="w-4 h-4" />
              </button>

              <button
                id="btn-calendar-today"
                onClick={handleJumpToToday}
                className="px-3 py-1.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 font-black text-[11px] uppercase tracking-wider border border-indigo-500/20 transition-all"
              >
                {lang === 'KO' ? '오늘' : 'Today'}
              </button>

              <button
                id="btn-calendar-next-month"
                onClick={handleNextMonth}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 text-slate-300 border border-white/5 transition-all"
                title={lang === 'KO' ? '다음 달' : 'Next Month'}
              >
                <SYSTEM_ICONS.ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Legend Badges */}
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400 font-medium py-1 px-2 border-y border-white/5">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50" />
              <span>{lang === 'KO' ? '수동 복원 지점 (AhBiYout)' : 'Manual Checkpoint'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-sm shadow-cyan-400/50" />
              <span>{lang === 'KO' ? '자동 / Windows 업데이트' : 'Auto / Updates'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-400 shadow-sm shadow-purple-400/50" />
              <span>{lang === 'KO' ? '복수 백업 (2개 이상)' : 'Multiple Backups'}</span>
            </div>
          </div>

          {/* Calendar Table Grid */}
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {/* Weekday Headers */}
            {weekDays.map((w, idx) => (
              <div
                key={w}
                className={`text-[11px] font-black py-2 font-mono uppercase tracking-wider ${
                  idx === 0 ? 'text-rose-400' : idx === 6 ? 'text-blue-400' : 'text-slate-400'
                }`}
              >
                {w}
              </div>
            ))}

            {/* Day Cells */}
            {calendarDays.map((cell, idx) => {
              const isSelected = cell.dateKey === selectedDate;
              const isToday = cell.dateKey === todayKey;
              const hasPoints = cell.points.length > 0;
              const hasManual = cell.points.some((p) => !p.isAuto);
              const hasAuto = cell.points.some((p) => p.isAuto);
              const isMultiple = cell.points.length > 1;

              return (
                <button
                  key={`${cell.dateKey}-${idx}`}
                  onClick={() => setSelectedDate(cell.dateKey)}
                  className={`relative min-h-[64px] sm:min-h-[72px] p-1.5 rounded-2xl flex flex-col justify-between transition-all text-left border ${
                    isSelected
                      ? 'bg-indigo-600/20 border-indigo-500 shadow-lg shadow-indigo-500/20 scale-[1.02] z-10 ring-1 ring-indigo-400'
                      : cell.isCurrentMonth
                      ? hasPoints
                        ? 'bg-slate-900/90 border-indigo-500/30 hover:border-indigo-400/60 hover:bg-slate-800'
                        : 'bg-slate-900/30 border-white/5 hover:border-white/20 hover:bg-slate-900/70'
                      : 'bg-slate-950/20 border-transparent opacity-30 hover:opacity-70'
                  }`}
                >
                  {/* Top: Day Number & Today indicator */}
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`text-xs font-mono font-bold ${
                        isSelected
                          ? 'text-indigo-300 font-black'
                          : isToday
                          ? 'text-amber-400 font-black'
                          : cell.isCurrentMonth
                          ? 'text-slate-300'
                          : 'text-slate-600'
                      }`}
                    >
                      {cell.dayNum}
                    </span>

                    {isToday && (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 ring-4 ring-amber-400/20" title="Today" />
                    )}
                  </div>

                  {/* Bottom: Restore Point Markers */}
                  {hasPoints && (
                    <div className="mt-1 flex flex-col gap-0.5 w-full">
                      {isMultiple ? (
                        <div className="flex items-center gap-1 bg-purple-500/20 border border-purple-500/40 rounded-lg px-1.5 py-0.5 text-[9px] font-black text-purple-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse" />
                          <span className="truncate">{cell.points.length} pts</span>
                        </div>
                      ) : hasManual ? (
                        <div className="flex items-center gap-1 bg-emerald-500/20 border border-emerald-500/40 rounded-lg px-1.5 py-0.5 text-[9px] font-black text-emerald-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          <span className="truncate">{lang === 'KO' ? '수동' : 'Manual'}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 bg-cyan-500/20 border border-cyan-500/40 rounded-lg px-1.5 py-0.5 text-[9px] font-black text-cyan-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                          <span className="truncate">{lang === 'KO' ? '자동' : 'Auto'}</span>
                        </div>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column: Selected Date Inspector & Point Details (5 cols) */}
        <div className="lg:col-span-5 flex flex-col space-y-4">
          <div className="bg-slate-950/80 border border-white/5 rounded-3xl p-5 md:p-6 flex-1 flex flex-col space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-3.5">
              <div className="flex items-center gap-2">
                <SYSTEM_ICONS.History className="w-5 h-5 text-indigo-400" />
                <h4 className="text-sm font-black text-white uppercase tracking-tight">
                  {lang === 'KO' ? '선택된 날짜 백업 내역' : 'Date Backup History'}
                </h4>
              </div>
              <span className="text-xs font-mono font-bold text-indigo-300 bg-indigo-500/10 px-2.5 py-1 rounded-xl border border-indigo-500/20">
                {selectedDate}
              </span>
            </div>

            {/* List of points on selected date */}
            <div className="flex-1 overflow-y-auto max-h-[380px] space-y-3 pr-1">
              {selectedDatePoints.length > 0 ? (
                selectedDatePoints.map((point) => (
                  <div
                    key={point.sequenceNumber}
                    className="bg-slate-900/90 border border-white/10 hover:border-indigo-500/40 rounded-2xl p-4 space-y-3 transition-all group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-black font-mono bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                            #{point.sequenceNumber}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase ${
                              point.isAuto
                                ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                                : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            }`}
                          >
                            {point.isAuto ? (lang === 'KO' ? '시스템 자동' : 'AUTO') : (lang === 'KO' ? 'AhBiYout 수동' : 'MANUAL')}
                          </span>
                        </div>
                        <h5 className="text-sm font-bold text-white leading-snug group-hover:text-indigo-200 transition-colors">
                          {point.description}
                        </h5>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-white/5 pt-2 font-mono">
                      <div className="flex items-center gap-1.5">
                        <SYSTEM_ICONS.Clock className="w-3.5 h-3.5 text-slate-500" />
                        <span>{extractTime(point.creationTime)}</span>
                      </div>
                      <span className="text-[10px] text-slate-500">
                        {lang === 'KO' ? `유형: ${point.restorePointType}` : `Type: ${point.restorePointType}`}
                      </span>
                    </div>

                    <div className="pt-1 flex items-center gap-2">
                      <button
                        onClick={() => handleRestoreToPoint(point)}
                        disabled={isRestoring || isExecuting}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-indigo-600/30 hover:bg-indigo-600 active:scale-95 text-indigo-200 hover:text-white text-xs font-black rounded-xl border border-indigo-500/40 transition-all shadow-md"
                      >
                        <SYSTEM_ICONS.RotateCcw className={`w-3.5 h-3.5 ${isRestoring ? 'animate-spin' : ''}`} />
                        <span>{lang === 'KO' ? '이 시점으로 복원하기' : 'Restore Checkpoint'}</span>
                      </button>

                      <button
                        onClick={() => {
                          navigator.clipboard?.writeText(point.description);
                          addLog(lang === 'KO' ? `복원 지점 설명이 복사되었습니다: ${point.description}` : `Copied: ${point.description}`, 'info');
                        }}
                        className="p-2 bg-white/5 hover:bg-white/10 rounded-xl text-slate-400 hover:text-white border border-white/5 transition-all"
                        title={lang === 'KO' ? '명칭 복사' : 'Copy Description'}
                      >
                        <SYSTEM_ICONS.Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center p-6 bg-slate-900/30 rounded-2xl border border-dashed border-white/10 space-y-3">
                  <div className="p-3 bg-white/5 rounded-2xl text-slate-500">
                    <SYSTEM_ICONS.Calendar className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-300">
                      {lang === 'KO' ? '이 날짜에 생성된 복원 지점이 없습니다.' : 'No restore points on this date.'}
                    </p>
                    <p className="text-[11px] text-slate-500 max-w-[200px]">
                      {lang === 'KO' ? '새로운 체크포인트를 수동으로 생성하여 안전하게 백업하세요.' : 'Create a new checkpoint to safeguard your system.'}
                    </p>
                  </div>
                  <button
                    onClick={openCreateModal}
                    className="px-3.5 py-1.5 bg-indigo-600/30 hover:bg-indigo-600 text-indigo-200 hover:text-white text-xs font-black rounded-xl border border-indigo-500/30 transition-all flex items-center gap-1.5"
                  >
                    <SYSTEM_ICONS.Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'KO' ? '지금 복원 지점 생성' : 'Create Now'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Full Chronological History Explorer (Search & Filter) */}
      <div className="bg-slate-950/80 border border-white/5 rounded-3xl p-5 md:p-6 space-y-4 relative z-10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/5 pb-4">
          <div className="flex items-center gap-2.5">
            <SYSTEM_ICONS.List className="w-5 h-5 text-indigo-400" />
            <h4 className="text-sm font-black text-white uppercase tracking-tight">
              {lang === 'KO' ? '전체 복원 지점 목록 & 검색' : 'All Restore Points & Search'}
            </h4>
            <span className="text-xs font-mono text-slate-400">({filteredPoints.length})</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Filter Tabs */}
            <div className="flex items-center p-1 bg-slate-900 rounded-xl border border-white/5 text-[11px] font-bold">
              <button
                onClick={() => setFilterType('all')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  filterType === 'all' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                {lang === 'KO' ? '전체' : 'All'}
              </button>
              <button
                onClick={() => setFilterType('manual')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  filterType === 'manual' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                {lang === 'KO' ? '수동 (AhBiYout)' : 'Manual'}
              </button>
              <button
                onClick={() => setFilterType('auto')}
                className={`px-3 py-1 rounded-lg transition-all ${
                  filterType === 'auto' ? 'bg-cyan-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                {lang === 'KO' ? '자동 (Windows)' : 'Auto'}
              </button>
            </div>

            {/* Search Input */}
            <div className="relative">
              <SYSTEM_ICONS.Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={lang === 'KO' ? '명칭, 번호, 날짜 검색...' : 'Search checkpoint...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-slate-900 border border-white/10 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 w-48 sm:w-64"
              />
            </div>
          </div>
        </div>

        {/* History Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-white/5 text-[10px] font-black uppercase tracking-wider text-slate-400 font-mono">
              <tr>
                <th className="py-2.5 px-4 rounded-l-xl">#Seq</th>
                <th className="py-2.5 px-4">{lang === 'KO' ? '구분' : 'Type'}</th>
                <th className="py-2.5 px-4">{lang === 'KO' ? '복원 지점 설명' : 'Description'}</th>
                <th className="py-2.5 px-4 font-mono">{lang === 'KO' ? '생성 일시' : 'Creation Date'}</th>
                <th className="py-2.5 px-4 text-right rounded-r-xl">{lang === 'KO' ? '동작' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-medium">
              {filteredPoints.length > 0 ? (
                filteredPoints.map((pt) => {
                  const dateKey = extractDateKey(pt.creationTime);
                  const isDateActive = dateKey === selectedDate;

                  return (
                    <tr
                      key={pt.sequenceNumber}
                      onClick={() => setSelectedDate(dateKey)}
                      className={`hover:bg-indigo-500/10 cursor-pointer transition-colors ${
                        isDateActive ? 'bg-indigo-500/15' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-indigo-300">#{pt.sequenceNumber}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            pt.isAuto
                              ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {pt.isAuto ? 'AUTO' : 'MANUAL'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-white max-w-xs sm:max-w-md truncate">
                        {pt.description}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-400">{pt.creationTime}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRestoreToPoint(pt);
                          }}
                          className="px-3 py-1 bg-indigo-600/30 hover:bg-indigo-600 text-indigo-200 hover:text-white rounded-lg text-xs font-bold transition-all border border-indigo-500/30"
                        >
                          {lang === 'KO' ? '복원' : 'Restore'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 text-xs">
                    {lang === 'KO' ? '검색된 복원 지점이 없습니다.' : 'No matching restore points found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Restore Point Modal */}
      {isCreateOpen && (
        <div
          onClick={() => setIsCreateOpen(false)}
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-md p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-indigo-500/30 rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-5 animate-zoom-in"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-600 rounded-xl shadow-lg shadow-emerald-500/20">
                  <SYSTEM_ICONS.Shield className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h4 className="text-base font-black text-white">
                    {lang === 'KO' ? '새 시스템 복원 지점 생성' : 'Create System Restore Checkpoint'}
                  </h4>
                  <p className="text-xs text-slate-400">
                    {lang === 'KO' ? '현재 시스템 상태의 스냅샷을 생성하여 안전하게 보관합니다.' : 'Take a snapshot of current system state for backup.'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCreateOpen(false)}
                className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
              >
                <SYSTEM_ICONS.Close className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-300 block">
                {lang === 'KO' ? '복원 지점 명칭 (Description)' : 'Checkpoint Description'}
              </label>
              <input
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder={lang === 'KO' ? '예: 대규모 업데이트 전 백업, 최적화 전 시점' : 'e.g. Pre-Update Backup'}
                className="w-full bg-slate-950 border border-white/15 rounded-2xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 font-mono shadow-inner"
              />
              <p className="text-[11px] text-slate-500">
                {lang === 'KO'
                  ? '※ Windows 복원 서비스(VSS & srservice)를 활성화하고 C: 드라이브 보호 지점을 즉시 등록합니다.'
                  : '※ Enables VSS & srservice and commits checkpoint to drive C:.'}
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setIsCreateOpen(false)}
                className="px-4 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold transition-all"
              >
                {lang === 'KO' ? '취소' : 'Cancel'}
              </button>
              <button
                onClick={handleCreateRestorePoint}
                disabled={isCreating}
                className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-2 shadow-lg shadow-emerald-950/50 transition-all disabled:opacity-50"
              >
                {isCreating ? (
                  <>
                    <SYSTEM_ICONS.Refresh className="w-4 h-4 animate-spin" />
                    <span>{lang === 'KO' ? '생성 중...' : 'Creating...'}</span>
                  </>
                ) : (
                  <>
                    <SYSTEM_ICONS.Check className="w-4 h-4" />
                    <span>{lang === 'KO' ? '체크포인트 생성' : 'Commit Checkpoint'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RestorePointCalendar;
