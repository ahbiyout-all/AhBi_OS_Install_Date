
import { systemApi } from '@/services/systemApi';
import { WinpeDialog } from '@/lib/winpeDialog';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { SYSTEM_ICONS, I18N, THEMES } from '@/constants';
import { RunOnSystem } from '@/types';
import ActionCard from '@/components/ActionCard';
import ToggleCard from '@/components/ToggleCard';
import { useModalStore } from '@/store/useModalStore';
import { useAppStore } from '@/store/useAppStore';

const GAMING_SERVICES_LIST = [
  { id: "Spooler", nameKo: "인쇄 스풀러", nameEn: "Print Spooler" },
  { id: "SysMain", nameKo: "슈퍼패치/성능 최적화", nameEn: "Superfetch" },
  { id: "DiagTrack", nameKo: "사용자 환경 및 진단 (텔레메트리)", nameEn: "Telemetry" },
  { id: "WerSvc", nameKo: "Windows 오류 보고", nameEn: "Windows Error Reporting" },
  { id: "TabletInputService", nameKo: "터치 키보드 및 필기", nameEn: "Touch Keyboard" },
  { id: "wercplsupport", nameKo: "문제 보고 지원", nameEn: "Problem Reports" },
  { id: "PcaSvc", nameKo: "프로그램 호환성 관리자", nameEn: "Program Compatibility" },
  { id: "RemoteRegistry", nameKo: "원격 레지스트리 허용", nameEn: "Remote Registry" },
  { id: "Fax", nameKo: "팩스 전송 및 수신", nameEn: "Fax Service" },
  { id: "MapsBroker", nameKo: "지도 다운로드 및 매니저", nameEn: "Maps Broker" },
  { id: "iphlpsvc", nameKo: "IP 헬퍼 (IPv6 터널링)", nameEn: "IP Helper" },
  { id: "lfsvc", nameKo: "지오로케이션 및 위치 정보", nameEn: "Geolocation" },
  { id: "TrkWks", nameKo: "분산 링크 클라이언트", nameEn: "Distributed Link Tracking" },
  { id: "seclogon", nameKo: "보조 로그온 관리", nameEn: "Secondary Logon" },
  { id: "wuauserv", nameKo: "Windows 업데이트 자동 검색", nameEn: "Windows Update" },
  { id: "DoSvc", nameKo: "배달 최적화 (업데이트 공유)", nameEn: "Delivery Optimization" },
  { id: "bthserv", nameKo: "블루투스 장치 연동 지원", nameEn: "Bluetooth Support" },
  { id: "icssvc", nameKo: "인터넷 연결 공유 및 핫스팟", nameEn: "Mobile Hotspot" },
  { id: "WalletService", nameKo: "전자 지갑 결제 및 인증", nameEn: "Wallet Service" },
  { id: "TermService", nameKo: "원격 데스크톱 연결 제어", nameEn: "Remote Desktop" }
];

interface NetInfo {
  Name: string;
  Mac: string;
  IP: string;
  RealIP?: string;
}

interface PowerPlan {
  Guid: string;
  Name: string;
  IsActive: boolean;
}

interface BatteryStatus {
  Health: number;
  DesignCapacity: number;
  FullChargeCapacity: number;
  CycleCount: number;
}

interface PowerTabProps {
  lang: 'KO' | 'EN';
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
  addLog: (msg: string, type?: 'info' | 'error' | 'success' | 'warning' | 'command') => void;
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
  targetDrive?: string;
}

const PowerTab: React.FC<PowerTabProps> = ({ lang, isExecuting, isHelpMode, onShowHelp, hasPowerShell, addLog, runSystemAction, targetDrive }) => {
  const t = I18N[lang];
  const { themeId } = useAppStore();
  const theme = THEMES[themeId] || THEMES.black;
  const isLight = theme.isLight ?? false;

  const [cardSearchQuery, setCardSearchQuery] = useState('');
  const [selectedCardFilter, setSelectedCardFilter] = useState<'ALL' | 'GAMING' | 'TIMER' | 'PLANS' | 'WOL' | 'SLEEP_FIX' | 'BATTERY_CPU'>('ALL');

  const matchCard = useCallback((title?: string, description?: string, badge?: string) => {
    if (!cardSearchQuery.trim()) return true;
    const q = cardSearchQuery.toLowerCase().trim();
    return (
      (title && title.toLowerCase().includes(q)) ||
      (description && description.toLowerCase().includes(q)) ||
      (badge && badge.toLowerCase().includes(q))
    );
  }, [cardSearchQuery]);

  const [min, setMin] = useState(30);
  const [hibernateOn, setHibernateOn] = useState(true);
  const [fastStartup, setFastStartup] = useState(false);
  const [monitorTimeout, setMonitorTimeout] = useState(0);
  const [sleepTimeout, setSleepTimeout] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [netInfos, setNetInfos] = useState<NetInfo[]>([]);
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

  const [isUltimateOn, setIsUltimateOn] = useState(false);
  const [isHwOptOn, setIsHwOptOn] = useState(false);
  const [isNicOptOn, setIsNicOptOn] = useState(false);
  const [isWolOptOn, setIsWolOptOn] = useState(false);
  const [cardLoading, setCardLoading] = useState<Record<string, boolean>>({});

  const [scheduleHour, setScheduleHour] = useState(23);
  const [scheduleMinute, setScheduleMinute] = useState(0);
  const [isScheduleActive, setIsScheduleActive] = useState(false);

  const [powerPlans, setPowerPlans] = useState<PowerPlan[]>([]);
  const [batteryStatus, setBatteryStatus] = useState<BatteryStatus | null>(null);
  const [cpuMin, setCpuMin] = useState(5);
  const [cpuMax, setCpuMax] = useState(100);

  // Gaming Mode State
  const { openModal } = useModalStore();
  const [isGamingActive, setIsGamingActive] = useState(false);
  const [serviceStatuses, setServiceStatuses] = useState<Record<string, 'Running' | 'Stopped' | 'NotInstalled' | 'loading'>>({});

  // Sleep Wake Bug Repair & Diagnostics State
  const [isFixingSleep, setIsFixingSleep] = useState(false);
  const [isDiagnosingSleep, setIsDiagnosingSleep] = useState(false);
  const [sleepDiagData, setSleepDiagData] = useState<{
    RequestsRaw: string;
    LastWakeRaw: string;
    WakeArmed: string[];
    Timestamp: string;
  } | null>(null);
  const [sleepDiagTab, setSleepDiagTab] = useState<'armed' | 'requests' | 'lastwake'>('armed');
  const [sleepFixSuccess, setSleepFixSuccess] = useState<string | null>(null);

  const cardCategoryCounts = useMemo(() => {
    const counts = {
      GAMING: 0,
      TIMER: 0,
      PLANS: 0,
      WOL: 0,
      SLEEP_FIX: 0,
      BATTERY_CPU: 0,
    };

    // GAMING
    if (matchCard(t.gaming?.title, t.gaming?.desc, 'GAMING MASTER MODE')) counts.GAMING++;
    if (matchCard(lang === 'KO' ? '게이밍 방해 시스템 서비스 20종 목록' : '20 Gaming-Interfering System Services', 'SERVICES')) counts.GAMING++;

    // TIMER
    if (matchCard(t.power?.timerTitle, t.power?.timerMinutes, 'TIMER')) counts.TIMER++;
    if (matchCard(lang === 'KO' ? '매일 시스템 종료 예약 (작업 스케줄러)' : 'Daily Scheduled Shutdown', 'SCHEDULE')) counts.TIMER++;

    // PLANS
    if (matchCard(t.power?.ultimate, t.power?.ultimateDesc)) counts.PLANS++;
    if (matchCard(t.power?.hwOptimize, t.power?.hwOptimizeDesc)) counts.PLANS++;
    if (matchCard(lang === "KO" ? "NIC 전원 최적화" : "NIC Power Optimization")) counts.PLANS++;
    if (matchCard(lang === 'KO' ? '빠른 시작 켜기' : 'Fast Startup')) counts.PLANS++;
    if (matchCard(lang === 'KO' ? '최대 절전 모드' : 'Hibernate')) counts.PLANS++;
    if (matchCard(t.power?.sleepTitle, t.power?.monitor)) counts.PLANS++;
    if (matchCard(lang === 'KO' ? '전원 관리 옵션 (플랜)' : 'Power Schemes / Plans')) counts.PLANS++;

    // WOL
    if (matchCard(t.power?.wolTitle, t.power?.wolOptimizeDesc)) counts.WOL++;
    if (matchCard(t.power?.wolDiagnostic, t.power?.wolDiagnosticDesc, 'DIAGNOSTIC')) counts.WOL++;

    // SLEEP_FIX
    if (matchCard(t.power?.sleepWakeTitle, t.power?.sleepWakeDesc, 'WIN 10 / 11 WAKE FIX')) counts.SLEEP_FIX++;
    if (matchCard(t.power?.sleepWakeOneClick, t.power?.sleepWakeOneClickDesc, 'RECOMMENDED')) counts.SLEEP_FIX++;
    if (matchCard(t.power?.sleepWakeUsb, t.power?.sleepWakeUsbDesc, 'USB WAKE')) counts.SLEEP_FIX++;
    if (matchCard(t.power?.sleepWakePcie, t.power?.sleepWakePcieDesc, 'PCIE ASPM')) counts.SLEEP_FIX++;
    if (matchCard(t.power?.sleepWakeHybrid, t.power?.sleepWakeHybridDesc, 'HYBRID SLEEP')) counts.SLEEP_FIX++;
    if (matchCard(t.power?.sleepWakeTdr, t.power?.sleepWakeTdrDesc, 'TDR DELAY')) counts.SLEEP_FIX++;

    // BATTERY_CPU
    if (matchCard(t.power?.batteryTitle, 'Battery Health Status Report', 'BATTERY')) counts.BATTERY_CPU++;
    if (matchCard(t.power?.cpuTitle, t.power?.cpuDesc, 'CPU')) counts.BATTERY_CPU++;

    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    return { ...counts, ALL: total };
  }, [cardSearchQuery, matchCard, t, lang]);

  const syncPowerSettings = useCallback(async () => {
    if (!systemApi) return;
    if (hasPowerShell === null || hasPowerShell === undefined) return;
    setIsLoading(true);
    
    try {
      const res = await runSystemAction('get-power-settings', undefined, 'Getting Power Settings', true);
      if (res.success && res.output) {
        try {
          const p = JSON.parse(res.output);
          setFastStartup(p.fastStartup ?? false);
          setHibernateOn(p.hibernate ?? false);
          setIsUltimateOn(p.ultimate ?? p.ultimatePerformance ?? false);
          setIsHwOptOn(p.hwOpt ?? p.hardwarePowerOptimize ?? false);
          setIsNicOptOn(p.nicOpt ?? p.nicPowerOptimize ?? false);
          setIsWolOptOn(p.wolOpt ?? p.wolOptimize ?? false);
          setIsGamingActive(p.gamingActive ?? p.gamingOptimization ?? false);
          setIsScheduleActive(p.scheduleActive ?? p.autoShutdown ?? false);
          if (p.scheduleTime || p.scheduledTime) {
            const timeStr = p.scheduleTime || p.scheduledTime;
            const [h, m] = timeStr.split(":");
            setScheduleHour(parseInt(h) || 23);
            setScheduleMinute(parseInt(m) || 0);
          }
          setMonitorTimeout(p.monitor ?? p.monitorTimeout ?? 0);
          setSleepTimeout(p.sleep ?? p.sleepTimeout ?? 0);
        } catch (e) {
          if (!res.output.includes("Mock response") && !res.output.includes("Action executed via fallback")) {
            console.error("Failed to parse power settings JSON:", e, res.output);
            addLog(lang === 'KO' ? "전원 설정을 파싱하는 데 실패했습니다." : "Failed to parse power settings.", 'error');
          }
        }
      }

      const plansRes = await runSystemAction('get-power-plans', undefined, 'Getting Power Plans', true);
      if (plansRes.success && plansRes.output) {
        try {
          const outStr = plansRes.output.trim();
          const jsonStart = outStr.indexOf('[');
          const jsonStartObj = outStr.indexOf('{');
          let validJson = outStr;
          if (jsonStart !== -1 && (jsonStartObj === -1 || jsonStart < jsonStartObj)) {
            validJson = outStr.substring(jsonStart);
          } else if (jsonStartObj !== -1) {
            validJson = outStr.substring(jsonStartObj);
          }
          const parsed = JSON.parse(validJson);
          setPowerPlans(Array.isArray(parsed) ? parsed : (parsed ? [parsed] : []));
        } catch(e) { 
          if (!plansRes.output.includes("Mock response") && !plansRes.output.includes("Action executed via fallback")) {
            console.error("Failed to parse power plans JSON:", e, plansRes.output);
          }
          setPowerPlans([]); 
        }
      }

      // Fetch individual gaming service statuses
      const servicesRes = await runSystemAction('get-gaming-services', undefined, 'Getting Gaming Services Status', true);
      const newStatuses: Record<string, 'Running' | 'Stopped' | 'NotInstalled' | 'loading'> = {};
      
      // Set default fallback statuses for preview / mock environments
      GAMING_SERVICES_LIST.forEach(svc => {
        newStatuses[svc.id] = 'Running';
      });

      if (servicesRes.success && servicesRes.output) {
        try {
          const servicesList = JSON.parse(servicesRes.output);
          if (Array.isArray(servicesList)) {
            servicesList.forEach((s: any) => {
              if (s && s.Name && s.Status) {
                newStatuses[s.Name] = s.Status;
              }
            });
          }
        } catch (e) {
          if (!servicesRes.output.includes("Mock") && !servicesRes.output.includes("Data")) {
            console.error("Failed to parse gaming services JSON:", e, servicesRes.output);
          }
        }
      }
      setServiceStatuses(newStatuses);
    } catch (globalErr) {
      console.error("Error during syncPowerSettings:", globalErr);
    } finally {
      setIsLoading(false);
    }
  }, [hasPowerShell, runSystemAction, addLog, lang]);

  useEffect(() => { syncPowerSettings(); }, [syncPowerSettings]);

  const handleToggleUltimate = async (isOn: boolean) => {
    const original = isUltimateOn;
    setIsUltimateOn(isOn); // Optimistic UI update
    setCardLoading(prev => ({ ...prev, ultimate: true }));
    try {
      const res = await runSystemAction('set-ultimate-plan', { isOn }, 'Toggling Ultimate Plan', true);
      if (res.success) {
        await syncPowerSettings();
      } else {
        setIsUltimateOn(original); // Revert on failure
      }
    } catch {
      setIsUltimateOn(original);
    } finally {
      setCardLoading(prev => ({ ...prev, ultimate: false }));
    }
  };

  const handleToggleHwOpt = async (isOn: boolean) => {
    const original = isHwOptOn;
    setIsHwOptOn(isOn); // Optimistic UI update
    setCardLoading(prev => ({ ...prev, hwOpt: true }));
    try {
      const res = await runSystemAction('set-hw-power-optimize', { isOn }, 'Toggling Hardware Power Optimization', true);
      if (res.success) {
        await syncPowerSettings();
      } else {
        setIsHwOptOn(original); // Revert on failure
      }
    } catch {
      setIsHwOptOn(original);
    } finally {
      setCardLoading(prev => ({ ...prev, hwOpt: false }));
    }
  };

  const handleToggleNicOpt = async (isOn: boolean) => {
    const original = isNicOptOn;
    setIsNicOptOn(isOn); // Optimistic UI update
    setCardLoading(prev => ({ ...prev, nicOpt: true }));
    try {
      const res = await runSystemAction('set-nic-power-optimize', { isOn }, 'Toggling NIC Power Optimization', true);
      if (res.success) {
        await syncPowerSettings();
      } else {
        setIsNicOptOn(original); // Revert on failure
      }
    } catch {
      setIsNicOptOn(original);
    } finally {
      setCardLoading(prev => ({ ...prev, nicOpt: false }));
    }
  };

  const handleToggleWolOpt = async (isOn: boolean) => {
    const original = isWolOptOn;
    setIsWolOptOn(isOn); // Optimistic UI update
    setCardLoading(prev => ({ ...prev, wolOpt: true }));
    try {
      const res = await runSystemAction('set-wol-optimize', { isOn }, 'Toggling WOL Optimization', true);
      if (res.success) {
        await syncPowerSettings();
      } else {
        setIsWolOptOn(original); // Revert on failure
      }
    } catch {
      setIsWolOptOn(original);
    } finally {
      setCardLoading(prev => ({ ...prev, wolOpt: false }));
    }
  };

  const handleToggleFastStartup = async (isOn: boolean) => {
    const original = fastStartup;
    setFastStartup(isOn); // Optimistic UI update
    setCardLoading(prev => ({ ...prev, fastStartup: true }));
    try {
      const res = await runSystemAction('set-fast-startup', { isOn }, 'Toggling Fast Startup', true);
      if (res.success) {
        await syncPowerSettings();
      } else {
        setFastStartup(original); // Revert on failure
      }
    } catch {
      setFastStartup(original);
    } finally {
      setCardLoading(prev => ({ ...prev, fastStartup: false }));
    }
  };

  const handleToggleHibernate = async (isOn: boolean) => {
    const original = hibernateOn;
    setHibernateOn(isOn); // Optimistic UI update
    setCardLoading(prev => ({ ...prev, hibernate: true }));
    try {
      const res = await runSystemAction('set-hibernate', { isOn }, 'Toggling Hibernate', true);
      if (res.success) {
        await syncPowerSettings();
      } else {
        setHibernateOn(original); // Revert on failure
      }
    } catch {
      setHibernateOn(original);
    } finally {
      setCardLoading(prev => ({ ...prev, hibernate: false }));
    }
  };

  const handleApplyTimeouts = async () => {
    await runSystemAction('set-power-timeouts', { monitorTimeout, sleepTimeout }, 'Setting Power Timeouts');
    await syncPowerSettings();
  };

  const handleBatteryDiagnostic = async () => {
    if (!systemApi) return;
    setIsDiagnosing(true);
    const res = await runSystemAction('get-battery-diagnostic', undefined, 'Running Battery Diagnostic');
    if (res.success && res.output && res.output.trim() !== "null") {
      try {
        setBatteryStatus(JSON.parse(res.output));
      } catch (e) {
        if (!res.output.includes("Mock response") && !res.output.includes("Action executed via fallback")) {
          console.error("Failed to parse battery diagnostic JSON:", e, res.output);
          addLog(lang === 'KO' ? "배터리 정보를 파싱하는 데 실패했습니다." : "Failed to parse battery info.", 'error');
        }
      }
    } else await WinpeDialog.alert(lang === 'KO' ? "배터리를 찾을 수 없거나 데스크탑 PC입니다." : "No battery found or this is a desktop PC.");
    setIsDiagnosing(false);
  };

  const handleSwitchPlan = async (guid: string) => {
    const res = await runSystemAction('set-active-power-plan', { guid }, 'Setting Active Power Plan');
    if (!res.success || res.error) {
      // 실패 시 윈도우 기본 전원 옵션 창 열기
      await runSystemAction('open-power-options', undefined, 'Opening Power Options');
    }
    await syncPowerSettings();
  };

  const handleApplyCpu = async () => {
    await runSystemAction('set-cpu-power-policy', { cpuMin, cpuMax }, 'Setting CPU Power Policy');
    await syncPowerSettings();
  };

  const handleComprehensiveSleepFix = async () => {
    setIsFixingSleep(true);
    setSleepFixSuccess(null);
    addLog(lang === 'KO' ? "[전원] 절전 모드 깨어남 불능 버그 종합 해결 시작..." : "[POWER] Starting Sleep Mode Wake Bug One-Click Fix...", 'info');
    
    try {
      const res = await runSystemAction('fix-sleep-wake-bug', undefined, 'Fixing Windows Sleep Wake Bug');
      if (res.success) {
        addLog(lang === 'KO' ? "[전원] 절전 모드 깨어남 버그 수정 완료 (빠른시작/USB/PCIe/하이브리드/TDR/Wake장치)" : "[POWER] Sleep Wake Bug Fix applied successfully.", 'success');
        setSleepFixSuccess(lang === 'KO' 
          ? "✅ 절전 모드 깨어남 불능 버그 종합 해결 완료!\n• 빠른 시작(Hiberboot) 비활성화 (복원 프리징 방지)\n• USB 선택적 절전 해제 & 입력 장치 Wake 권한 일괄 승인\n• PCIe 링크 상태 전원 관리(ASPM) 해제 (GPU/NVMe 블랙스크린 방지)\n• 하이브리드 절전 해제 & 절전 타이머 허용 설정\n• 그래픽 드라이버 TDR 화면 복구 타임아웃 8초 확장"
          : "✅ Comprehensive Sleep Wake Bug Fix Applied Successfully!\n• Fast Startup (Hiberboot) disabled\n• USB Selective Suspend off & input devices wake-armed\n• PCIe ASPM Link State Power Management disabled (prevents black screen)\n• Hybrid Sleep off & wake timers enabled\n• Graphics TDR recovery delay extended to 8 seconds");
        await syncPowerSettings();
        await handleFetchSleepDiagnostics();
      } else {
        addLog(lang === 'KO' ? "[전원] 절전 모드 깨어남 버그 수정 중 오류 발생" : "[POWER] Error during sleep wake fix", 'error');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsFixingSleep(false);
    }
  };

  const handleFetchSleepDiagnostics = async () => {
    setIsDiagnosingSleep(true);
    addLog(lang === 'KO' ? "[진단] 절전 방해 프로세스 및 Wake 장치 분석 중..." : "[DIAG] Querying sleep requests and wake-armed devices...", 'info');
    try {
      const res = await runSystemAction('get-sleep-diagnostics', undefined, 'Analyzing Sleep Wake Diagnostics', true);
      if (res.success && res.output) {
        try {
          const parsed = JSON.parse(res.output);
          setSleepDiagData(parsed);
          addLog(lang === 'KO' ? "[진단] 절전 모드 진단 데이터 로드 완료" : "[DIAG] Sleep diagnostics updated.", 'success');
        } catch {
          setSleepDiagData({
            RequestsRaw: res.output,
            LastWakeRaw: "No wake history available.",
            WakeArmed: ["HID Keyboard", "HID Mouse"],
            Timestamp: new Date().toLocaleTimeString()
          });
        }
      }
    } catch (err) {
      console.error("Failed to get sleep diagnostics:", err);
    } finally {
      setIsDiagnosingSleep(false);
    }
  };

  const handleOpenSleepReport = async () => {
    addLog(lang === 'KO' ? "[보고서] Windows SleepStudy 진단 보고서 생성 중..." : "[REPORT] Generating Windows SleepStudy report...", 'info');
    const res = await runSystemAction('generate-sleep-report', undefined, 'Generating SleepStudy Report');
    if (res.success) {
      addLog(lang === 'KO' ? "[보고서] SleepStudy 보고서가 생성되어 브라우저에서 열렸습니다." : "[REPORT] SleepStudy report opened in browser.", 'success');
    }
  };

  const handleIndividualFix = async (actionKey: string, descKo: string, descEn: string) => {
    setIsFixingSleep(true);
    addLog(lang === 'KO' ? `[수정] ${descKo} 적용 중...` : `[FIX] Applying ${descEn}...`, 'info');
    const res = await runSystemAction(actionKey, undefined, descEn);
    if (res.success) {
      addLog(lang === 'KO' ? `[수정] ${descKo} 완료` : `[FIX] ${descEn} completed.`, 'success');
      await syncPowerSettings();
      await handleFetchSleepDiagnostics();
    }
    setIsFixingSleep(false);
  };

  const handleWolDiagnostic = async () => {
    if (!systemApi) return;
    setIsDiagnosing(true);
    setNetInfos([]); // 기존 정보 초기화
    
    try {
        const res = await runSystemAction('get-wol-diagnostic', { targetDrive }, 'Running WOL Diagnostic');
        if (res.success && res.output && res.output.trim()) { 
            try {
              const parsed = JSON.parse(res.output); 
              const finalData = Array.isArray(parsed) ? parsed : [parsed];
              
              // 리얼 IP(Public IP) 조회 추가
              let realIp = '';
              try {
                const ipRes = await fetch('https://api.ipify.org?format=json');
                if (ipRes.ok) {
                  const ipData = await ipRes.json();
                  realIp = ipData.ip;
                }
              } catch (ipErr) {
                console.error("Failed to fetch Real IP:", ipErr);
              }

              if (realIp) {
                finalData.forEach(d => d.RealIP = realIp);
              }

              setNetInfos(finalData);
              if (finalData.length === 0) {
                  await WinpeDialog.alert(lang === 'KO' ? "감지된 유효한 네트워크 어댑터가 없습니다." : "No valid network adapters detected.");
              }
            } catch (parseErr) {
              if (!res.output.includes("Mock response") && !res.output.includes("Action executed via fallback")) {
                console.error("Failed to parse WOL diagnostic JSON:", parseErr, res.output);
                addLog(lang === 'KO' ? "네트워크 정보를 파싱하는 데 실패했습니다." : "Failed to parse network info.", 'error');
              }
            }
        } else {
            setNetInfos([]);
            await WinpeDialog.alert(lang === 'KO' ? "네트워크 정보를 가져오는 데 실패했습니다." : "Failed to retrieve network information.");
        }
    } catch (e) {
        console.error("WOL Diagnostic Error:", e);
        setNetInfos([]);
    } finally {
        setIsDiagnosing(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopyStatus(id);
    setTimeout(() => setCopyStatus(null), 2000);
  };

  const openGamingWizard = (mode: 'apply' | 'restore') => {
    openModal('GAMING_MODE', { mode, onFinish: syncPowerSettings });
  };

  const handleRegisterSchedule = async () => {
    const timeStr = `${scheduleHour.toString().padStart(2, '0')}:${scheduleMinute.toString().padStart(2, '0')}`;
    const res = await runSystemAction('register-daily-shutdown', { timeStr }, 'Registering Daily Shutdown');
    if (res.success) setIsScheduleActive(true);
  };

  const handleDeleteSchedule = async () => {
    const res = await runSystemAction('delete-daily-shutdown', undefined, 'Deleting Daily Shutdown');
    if (res.success) setIsScheduleActive(false);
  };

  const handleToggleService = async (serviceName: string, currentStatus: string) => {
    if (currentStatus === 'NotInstalled') return;
    
    setServiceStatuses(prev => ({ ...prev, [serviceName]: 'loading' }));
    
    const targetState = currentStatus === 'Running' ? 'Stopped' : 'Running';
    const actionDesc = targetState === 'Running' ? `Starting Service ${serviceName}` : `Stopping Service ${serviceName}`;
    
    const res = await runSystemAction('toggle-gaming-service', { serviceName, targetState }, actionDesc);
    if (res.success && res.output) {
      try {
        const out = JSON.parse(res.output);
        const updated = Array.isArray(out) ? out[0] : out;
        if (updated && updated.Name) {
          setServiceStatuses(prev => ({ ...prev, [updated.Name]: updated.Status }));
          addLog(lang === 'KO' ? `${serviceName} 서비스 상태가 ${updated.Status === 'Running' ? '실행 중' : '중지됨'}으로 변경되었습니다.` : `${serviceName} status changed to ${updated.Status}.`, 'success');
        } else {
          setServiceStatuses(prev => ({ ...prev, [serviceName]: targetState }));
        }
      } catch (e) {
        setServiceStatuses(prev => ({ ...prev, [serviceName]: targetState }));
      }
    } else {
      setServiceStatuses(prev => ({ ...prev, [serviceName]: currentStatus as any }));
      addLog(lang === 'KO' ? `${serviceName} 서비스 상태 전환에 실패했습니다.` : `Failed to toggle service ${serviceName}.`, 'error');
    }
  };

  const gamingServices = GAMING_SERVICES_LIST.map((svc) => ({
    id: svc.id,
    name: lang === "KO" ? svc.nameKo : svc.nameEn
  }));

  return (
    <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
      {/* Search & Filter Bar */}
      <div className={`p-4 rounded-3xl border transition-all ${
        isLight ? 'bg-white/80 border-slate-200 shadow-sm' : 'bg-slate-900/40 border-white/10 shadow-xl'
      } space-y-3`}>
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <SYSTEM_ICONS.Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={cardSearchQuery}
              onChange={(e) => setCardSearchQuery(e.target.value)}
              placeholder={lang === 'KO' ? '전원 옵션, 게이밍 모드, 타이머, 절전 모드 복구, WOL 카드 검색...' : 'Search power plans, gaming mode, timer, sleep wake fix, WOL cards...'}
              className={`w-full pl-10 pr-9 py-2.5 rounded-2xl text-xs font-medium outline-none transition-all ${
                isLight 
                  ? 'bg-slate-100 text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-amber-500/30 border border-slate-200' 
                  : 'bg-black/40 text-slate-100 placeholder:text-slate-500 focus:ring-2 focus:ring-amber-500/40 border border-white/10'
              }`}
            />
            {cardSearchQuery && (
              <button
                onClick={() => setCardSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white rounded-full transition-colors"
                title={lang === 'KO' ? '검색어 지우기' : 'Clear search'}
              >
                <SYSTEM_ICONS.Close className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 custom-scrollbar text-[11px] font-bold shrink-0">
            {(['ALL', 'GAMING', 'TIMER', 'PLANS', 'WOL', 'SLEEP_FIX', 'BATTERY_CPU'] as const).map((filterKey) => {
              const labelMap: Record<typeof filterKey, { KO: string; EN: string }> = {
                ALL: { KO: '전체', EN: 'All' },
                GAMING: { KO: '게이밍', EN: 'Gaming' },
                TIMER: { KO: '종료 타이머', EN: 'Timer' },
                PLANS: { KO: '전원 플랜', EN: 'Plans' },
                WOL: { KO: 'WOL 원격부팅', EN: 'WOL' },
                SLEEP_FIX: { KO: '절전 깨어남 복구', EN: 'Sleep Fix' },
                BATTERY_CPU: { KO: '배터리 & CPU', EN: 'Battery/CPU' },
              };
              const count = cardCategoryCounts[filterKey] || 0;
              const isSelected = selectedCardFilter === filterKey;

              return (
                <button
                  key={filterKey}
                  onClick={() => setSelectedCardFilter(filterKey)}
                  className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 whitespace-nowrap ${
                    isSelected
                      ? 'bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/20'
                      : isLight
                        ? 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'
                        : 'bg-white/5 text-slate-400 hover:bg-white/10 border border-white/5 hover:text-white'
                  }`}
                >
                  <span>{labelMap[filterKey][lang]}</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-mono ${
                    isSelected ? 'bg-black/20 text-slate-950' : 'bg-white/10 text-slate-400'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Empty Search Result Notice */}
      {cardCategoryCounts.ALL === 0 && cardSearchQuery.trim() && (
        <div className={`p-8 text-center rounded-3xl border ${
          isLight ? 'bg-white/80 border-slate-200' : 'bg-slate-900/40 border-white/10'
        } space-y-3`}>
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
            <SYSTEM_ICONS.Search className="w-6 h-6" />
          </div>
          <div className="text-sm font-bold text-slate-200">
            {lang === 'KO' ? `"${cardSearchQuery}"에 일치하는 전원 카드가 없습니다.` : `No power cards match "${cardSearchQuery}".`}
          </div>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {lang === 'KO' ? '다른 검색어를 입력하시거나 카테고리 필터를 변경해 보세요.' : 'Try another search term or change category filters.'}
          </p>
          <button
            onClick={() => { setCardSearchQuery(''); setSelectedCardFilter('ALL'); }}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black rounded-xl transition-all"
          >
            {lang === 'KO' ? '검색 초기화' : 'Reset Search'}
          </button>
        </div>
      )}

      {/* Gaming Master Mode Card - 정밀 정렬 교정 */}
      {(selectedCardFilter === 'ALL' || selectedCardFilter === 'GAMING') && matchCard(t.gaming.title, t.gaming.desc, 'GAMING MASTER MODE') && (
      <section className="bg-gradient-to-br from-rose-950/20 to-slate-900/40 border border-rose-500/30 rounded-3xl p-8 shadow-2xl relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/5 blur-[100px] -mr-32 -mt-32 rounded-full group-hover:bg-rose-500/10 transition-all duration-1000"></div>
        <div className="flex flex-col md:flex-row items-center justify-between gap-8 relative z-10">
          <div className="flex items-center gap-6">
            {/* 아이콘 박스 수직 정렬 고정 */}
            <div className={`w-20 h-20 flex items-center justify-center rounded-2xl shrink-0 ${isGamingActive ? 'bg-rose-600 animate-pulse' : 'bg-slate-800'} shadow-2xl shadow-rose-600/20 transition-all duration-500`}>
              <SYSTEM_ICONS.Bolt className="w-10 h-10 text-white" />
            </div>
            
            <div className="flex flex-col justify-center">
              <div className="flex items-center gap-3 mb-1.5 h-6">
                <h3 className="text-sm font-black text-white uppercase tracking-widest leading-none">{t.gaming.title}</h3>
                {isGamingActive && (
                  <span className="bg-rose-600 text-white text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-tighter animate-bounce flex items-center h-4">
                    {t.gaming.statusActive}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 leading-snug max-w-md break-keep opacity-80">{t.gaming.desc}</p>
            </div>
          </div>
          
          <div className="flex flex-wrap md:flex-nowrap items-center gap-3 w-full md:w-auto">
            {/* 버튼 높이 및 베이스라인 일치 작업 */}
            <button 
              onClick={() => openGamingWizard('apply')}
              className="flex-1 md:flex-none min-w-[200px] h-[52px] bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black uppercase rounded-2xl shadow-xl shadow-rose-600/30 transition-all active:scale-95 flex items-center justify-center gap-2.5 px-8"
            >
               <SYSTEM_ICONS.Bolt className="w-4 h-4 shrink-0" /> 
               <span className="leading-none">{t.gaming.on}</span>
            </button>
            <button 
              onClick={() => openGamingWizard('restore')}
              className="flex-1 md:flex-none min-w-[160px] h-[52px] bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-black uppercase rounded-2xl border border-white/5 transition-all active:scale-95 flex items-center justify-center px-6"
            >
               <span className="leading-none">{t.gaming.off}</span>
            </button>
          </div>
        </div>
      </section>
      )}

      {/* Gaming Interrupted Services list card */}
      {(selectedCardFilter === 'ALL' || selectedCardFilter === 'GAMING') && matchCard(lang === 'KO' ? '게이밍 방해 시스템 서비스 20종 목록' : '20 Gaming-Interfering System Services', 'SERVICES') && (
      <section className="bg-slate-900/40 border border-white/10 rounded-3xl p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-rose-600/20 text-rose-400 rounded-2xl border border-rose-500/20 shadow-lg">
              <SYSTEM_ICONS.Shield className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-[11px] font-black text-white uppercase tracking-widest">
                {lang === 'KO' ? '게이밍 방해 시스템 서비스 20종 목록' : '20 Gaming-Interfering System Services'}
              </h3>
              <p className="text-[10px] text-slate-400 mt-1">
                {lang === 'KO' 
                  ? '게이밍 마스터 모드 활성화 시 일시 중지하여 지연율(Latency)과 프레임을 극대화하는 20가지 핵심 서비스입니다.' 
                  : 'Core background services that are disabled to maximize FPS and minimize system latency.'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {gamingServices.map((svc) => {
            const status = serviceStatuses[svc.id] || 'Stopped';
            const isRunning = status === 'Running';
            const isNotInstalled = status === 'NotInstalled';
            const isLoadingSvc = status === 'loading';

            return (
              <div 
                key={svc.id} 
                className={`flex items-center justify-between p-3.5 bg-black/40 border rounded-xl transition-all duration-300 group ${
                  isNotInstalled 
                    ? 'border-white/5 opacity-50' 
                    : isRunning 
                      ? 'border-emerald-500/20 hover:border-emerald-500/40 bg-emerald-950/5' 
                      : 'border-rose-500/10 hover:border-rose-500/30'
                }`}
              >
                <div className="min-w-0 flex items-center gap-3">
                  {isLoadingSvc ? (
                    <SYSTEM_ICONS.Refresh className="w-3.5 h-3.5 text-slate-400 animate-spin shrink-0" />
                  ) : (
                    <div className={`w-2 h-2 rounded-full shrink-0 transition-all ${
                      isNotInstalled 
                        ? 'bg-slate-600' 
                        : isRunning 
                          ? 'bg-emerald-500 shadow-md shadow-emerald-500/50' 
                          : 'bg-rose-500'
                    }`} />
                  )}
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-200 font-mono truncate">{svc.id}</div>
                    <div className="text-[9.5px] text-slate-400 truncate mt-0.5 leading-tight">{svc.name}</div>
                  </div>
                </div>

                {!isNotInstalled && (
                  <button
                    onClick={() => handleToggleService(svc.id, status)}
                    disabled={isLoadingSvc}
                    className={`ml-2 px-2.5 py-1 text-[8px] font-black tracking-widest uppercase rounded-md transition-all shrink-0 active:scale-95 ${
                      isRunning 
                        ? 'bg-emerald-600/15 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-600/30' 
                        : 'bg-rose-600/15 text-rose-400 border border-rose-500/20 hover:bg-rose-600/30'
                    }`}
                  >
                    {isLoadingSvc 
                      ? (lang === 'KO' ? '대기' : 'Wait') 
                      : isRunning 
                        ? (lang === 'KO' ? '실행중' : 'Running') 
                        : (lang === 'KO' ? '중지됨' : 'Stopped')}
                  </button>
                )}
                {isNotInstalled && (
                  <span className="ml-2 px-2.5 py-1 text-[8px] font-black text-slate-500 bg-slate-800/20 rounded-md shrink-0 border border-white/5">
                    {lang === 'KO' ? '미설치' : 'N/A'}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>
      )}

      {/* Shutdown Timer & Daily Schedule Section */}
      {(selectedCardFilter === 'ALL' || selectedCardFilter === 'TIMER') && (matchCard(t.power?.timerTitle, t.power?.minLabel, 'TIMER') || matchCard(lang === 'KO' ? '매일 시스템 종료 예약 (작업 스케줄러)' : 'Daily Scheduled Shutdown', 'SCHEDULE')) && (
      <section className="bg-slate-900/40 border border-white/10 rounded-3xl p-8 shadow-2xl space-y-8">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-blue-600 rounded-2xl shadow-lg shadow-blue-500/20"><SYSTEM_ICONS.Clock className="w-6 h-6 text-white" /></div>
          <div><h3 className="text-[11px] font-black text-white uppercase tracking-widest">{t.power.timerTitle}</h3></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="md:col-span-2 relative group">
            <input type="number" value={min} onChange={(e)=>setMin(Number(e.target.value))} className="bg-black/80 border border-white/10 rounded-2xl px-8 py-5 text-center text-4xl font-black text-blue-400 w-full focus:border-blue-500 transition-all outline-none" />
            <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[9px] font-black text-slate-600 uppercase tracking-widest">{t.power.minLabel}</span>
          </div>
          <div className="flex flex-col gap-3 h-full">
            <button onClick={()=>runSystemAction('shutdown-timer-start', { seconds: min * 60 }, 'Starting Shutdown Timer')} className="flex-1 bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-black uppercase rounded-2xl shadow-xl transition-all active:scale-95">{t.apply}</button>
            <button onClick={()=>runSystemAction('shutdown-timer-abort', undefined, 'Aborting Shutdown Timer')} className="flex-1 bg-rose-900/40 border border-rose-500/20 hover:bg-rose-600 text-rose-100 text-[11px] font-black uppercase rounded-2xl transition-all active:scale-95">{t.power.btnCancel}</button>
          </div>
        </div>

        <div className="pt-8 border-t border-white/5 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-1.5 h-4 bg-indigo-500 rounded-full"></div>
              <h4 className="text-[10px] font-black text-white uppercase tracking-widest">
                {lang === 'KO' ? '매일 시스템 종료 예약 (작업 스케줄러)' : 'Daily Scheduled Shutdown'}
              </h4>
            </div>
            {isScheduleActive && (
              <span className="bg-indigo-600 text-white text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-tighter animate-pulse">
                {lang === 'KO' ? '예약 활성' : 'Active'}
              </span>
            )}
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
            <div className="md:col-span-2 flex gap-4">
              <div className="flex-1 relative">
                <select 
                  value={scheduleHour} 
                  onChange={(e) => setScheduleHour(parseInt(e.target.value))}
                  className="w-full bg-black/60 border border-white/10 rounded-xl px-4 py-3 text-xl font-black text-indigo-400 appearance-none outline-none focus:border-indigo-500 transition-all text-center"
                >
                  {Array.from({ length: 24 }).map((_, i) => (
                    <option key={i} value={i}>{i.toString().padStart(2, '0')}</option>
                  ))}
                </select>
                <span className="absolute -top-2 left-4 bg-slate-900 px-1 text-[8px] font-black text-slate-500 uppercase">{lang === 'KO' ? '시' : 'Hour'}</span>
              </div>
              <div className="flex-1 relative">
                <select 
                  value={scheduleMinute} 
                  onChange={(e) => setScheduleMinute(parseInt(e.target.value))}
                  className="w-full bg-black/60 border border-white/10 rounded-xl px-4 py-3 text-xl font-black text-indigo-400 appearance-none outline-none focus:border-indigo-500 transition-all text-center"
                >
                  {Array.from({ length: 60 }).map((_, i) => (
                    <option key={i} value={i}>{i.toString().padStart(2, '0')}</option>
                  ))}
                </select>
                <span className="absolute -top-2 left-4 bg-slate-900 px-1 text-[8px] font-black text-slate-500 uppercase">{lang === 'KO' ? '분' : 'Min'}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={handleRegisterSchedule}
                className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase rounded-xl transition-all shadow-lg active:scale-95"
              >
                {lang === 'KO' ? '등록' : 'Register'}
              </button>
              <button 
                onClick={handleDeleteSchedule}
                className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-400 text-[10px] font-black uppercase rounded-xl transition-all active:scale-95"
              >
                {lang === 'KO' ? '삭제' : 'Delete'}
              </button>
            </div>
          </div>
          <p className="text-[9px] text-slate-500 leading-relaxed opacity-70">
            {lang === 'KO' 
              ? '* 작업 스케줄러에 등록되어 매일 정해진 시간에 시스템을 강제 종료합니다.' 
              : '* Registers a task in Task Scheduler to force shutdown the system at the set time every day.'}
          </p>
        </div>
      </section>
      )}

      {/* Power Optimization Policy Direction Guide Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 rounded-2xl bg-gradient-to-r from-emerald-950/60 to-slate-900/80 border border-emerald-500/30 shadow-inner">
        <div className="flex items-center gap-2">
          <span className="text-sm">💡</span>
          <div>
            <span className="text-xs font-bold text-emerald-200">
              {lang === 'KO' ? '토글 방향 일관성 안내' : 'Unified Toggle Direction Standard'}
            </span>
            <span className="text-[11px] text-slate-400 ml-2 hidden md:inline">
              {lang === 'KO' ? '오른쪽(ON)은 [ 전원 최적화 켬 / 활성화 ], 왼쪽(OFF)은 [ 기본값 / 비활성화 ]로 작동합니다.' : 'Right (ON) = [ Enable / Optimize ], Left (OFF) = [ Default / Disable ].'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px] font-extrabold shrink-0 flex-wrap">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-sans font-bold">{lang === 'KO' ? '오른쪽 ➔' : 'RIGHT ➔'}</span>
            <span className="bg-emerald-500/30 px-1.5 py-0.5 rounded text-emerald-200 font-black">
              {lang === 'KO' ? '[ 최적화 켬 / 활성화 ] (ON)' : '[ OPTIMIZED / ON ]'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-700/50 text-slate-300 border border-slate-600/40 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-slate-400" />
            <span className="font-sans font-bold">{lang === 'KO' ? '왼쪽 ➔' : 'LEFT ➔'}</span>
            <span className="bg-slate-700 px-1.5 py-0.5 rounded text-slate-300 font-black">
              {lang === 'KO' ? '[ 기본값 / 비활성화 ] (OFF)' : '[ DEFAULT / OFF ]'}
            </span>
          </div>
        </div>
      </div>

      {/* Power Optimization Toggle Cards */}
      {(selectedCardFilter === 'ALL' || selectedCardFilter === 'PLANS') && (
      <div className="grid grid-cols-1 gap-4">
        {matchCard(t.power?.ultimate, t.power?.ultimateDesc) && (
          <ToggleCard 
            icon={<SYSTEM_ICONS.Bolt />} 
            title={t.power.ultimate} 
            description={t.power.ultimateDesc} 
            isOn={isUltimateOn} 
            onLabel={lang === 'KO' ? '최고성능 (ON)' : 'ACTIVE (ON)'}
            offLabel={lang === 'KO' ? '일반전원 (OFF)' : 'DEFAULT (OFF)'}
            onToggle={handleToggleUltimate} 
            isLoading={!!cardLoading['ultimate']} 
            helpKey="ultimatePower"
            isHelpMode={isHelpMode}
            onShowHelp={onShowHelp}
          />
        )}
        {matchCard(t.power?.hwOptimize, t.power?.hwOptimizeDesc) && (
          <ToggleCard 
            icon={<SYSTEM_ICONS.Shield />} 
            title={t.power.hwOptimize} 
            description={t.power.hwOptimizeDesc} 
            isOn={isHwOptOn} 
            onLabel={lang === 'KO' ? '최적화 켬 (ON)' : 'OPTIMIZED (ON)'}
            offLabel={lang === 'KO' ? '기본값 (OFF)' : 'DEFAULT'}
            onToggle={handleToggleHwOpt} 
            isLoading={!!cardLoading['hwOpt']} 
          />
        )}
        {matchCard(lang === "KO" ? "NIC 전원 최적화" : "NIC Power Optimization") && (
          <ToggleCard 
            icon={<SYSTEM_ICONS.Success />} 
            title={lang === "KO" ? "NIC 전원 최적화" : "NIC Power Optimization"} 
            description={lang === "KO" ? "랜카드 및 PCIe 기기 절전 모드 강제 해제로 공유 세션을 안정화합니다." : "Stabilizes sharing sessions by forcing network adapters and PCIe devices out of sleep mode."} 
            isOn={isNicOptOn} 
            onLabel={lang === 'KO' ? '절전 해제 (ON)' : 'ACTIVE (ON)'}
            offLabel={lang === 'KO' ? '기본값 (OFF)' : 'DEFAULT'}
            onToggle={handleToggleNicOpt} 
            isLoading={!!cardLoading['nicOpt']} 
          />
        )}
        {matchCard(lang === 'KO' ? '빠른 시작 켜기' : 'Fast Startup') && (
          <ToggleCard 
            icon={<SYSTEM_ICONS.Bolt />} 
            title={lang === 'KO' ? '빠른 시작 켜기' : 'Fast Startup'} 
            description={lang === 'KO' ? '시스템 종료 후 부팅 속도를 향상시킵니다.' : 'Improves boot speed after shutdown.'} 
            isOn={fastStartup} 
            onLabel={lang === 'KO' ? '빠른 시작 (ON)' : 'ENABLED (ON)'}
            offLabel={lang === 'KO' ? '일반 부팅 (OFF)' : 'DISABLED (OFF)'}
            onToggle={handleToggleFastStartup} 
            isLoading={!!cardLoading['fastStartup']} 
          />
        )}
        {matchCard(lang === 'KO' ? '최대 절전 모드' : 'Hibernate') && (
          <ToggleCard 
            icon={<SYSTEM_ICONS.Shield />} 
            title={lang === 'KO' ? '최대 절전 모드' : 'Hibernate'} 
            description={lang === 'KO' ? '메모리 상태를 디스크에 저장하여 전원을 완전히 차단합니다.' : 'Saves memory state to disk and powers off completely.'} 
            isOn={hibernateOn} 
            onLabel={lang === 'KO' ? '최대절전 켬 (ON)' : 'ENABLED (ON)'}
            offLabel={lang === 'KO' ? '최대절전 끔 (OFF)' : 'DISABLED (OFF)'}
            onToggle={handleToggleHibernate} 
            isLoading={!!cardLoading['hibernate']} 
          />
        )}
      </div>
      )}

      {/* WOL Remote Boot & Network Section */}
      {(selectedCardFilter === 'ALL' || selectedCardFilter === 'WOL') && (matchCard(t.power?.wolTitle, t.power?.wolOptimizeDesc) || matchCard(t.power?.wolDiagnostic, t.power?.wolDiagnosticDesc, 'DIAGNOSTIC')) && (
      <section className="bg-slate-900/40 border border-white/10 rounded-3xl p-8 shadow-2xl space-y-8">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-emerald-600 rounded-2xl shadow-lg shadow-emerald-500/20"><SYSTEM_ICONS.Signal className="w-6 h-6 text-white" /></div>
          <div><h3 className="text-[11px] font-black text-white uppercase tracking-widest">{t.power.wolTitle}</h3></div>
        </div>
        <div className="grid grid-cols-1 gap-4">
          <ToggleCard 
            icon={<SYSTEM_ICONS.Signal />} 
            title={t.power.wolOptimize} 
            description={t.power.wolOptimizeDesc} 
            isOn={isWolOptOn} 
            onLabel={lang === 'KO' ? 'WOL 켜짐 (ON)' : 'ENABLED (ON)'}
            offLabel={lang === 'KO' ? 'WOL 꺼짐 (OFF)' : 'DISABLED (OFF)'}
            onToggle={handleToggleWolOpt} 
            isLoading={!!cardLoading['wolOpt']} 
          />
          <button 
            onClick={handleWolDiagnostic} 
            disabled={isDiagnosing || isExecuting}
            data-tooltip-title={t.power.wolDiagnostic}
            data-tooltip-desc={t.power.wolDiagnosticDesc}
            className={`relative flex items-center justify-between p-4 text-left transition-all bg-slate-800/50 border border-slate-700 rounded-xl group w-full hover:border-blue-500 hover:bg-blue-500/10 ${isDiagnosing || isExecuting ? 'opacity-50 pointer-events-none' : ''}`}
          >
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg bg-slate-900 group-hover:scale-105 transition-transform text-slate-400 group-hover:text-blue-400`}>
                <SYSTEM_ICONS.Refresh className={`w-4 h-4 ${isDiagnosing || isExecuting ? 'animate-spin' : ''}`} />
              </div>
              <h3 className="text-[13px] font-black text-slate-100 uppercase tracking-tight">{t.power.wolDiagnostic}</h3>
            </div>
            <span className="text-[10px] font-bold text-blue-400 uppercase tracking-wider bg-blue-500/10 px-2.5 py-1 rounded-lg border border-blue-500/20">DIAGNOSTIC</span>
          </button>
        </div>

        {netInfos.length > 0 && (
          <div className="mt-6 grid grid-cols-1 gap-4 animate-in zoom-in-95 duration-300">
            {netInfos.map((n, i) => (
              <div key={i} className="p-5 bg-black/40 border border-white/5 rounded-2xl flex flex-col gap-2 hover:border-blue-500/30 transition-all shadow-inner">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-blue-400 truncate uppercase" title={n.Name}>{n.Name}</span>
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                </div>
                <div className="flex justify-between items-center bg-white/5 p-2 rounded-lg">
                  <span className="text-[9px] text-slate-500 font-mono">MAC: <span className="text-slate-200">{n.Mac}</span></span>
                  <button onClick={() => copyToClipboard(n.Mac, `mac-${i}`)} className={`text-[8px] font-black px-2 py-0.5 rounded uppercase transition-colors ${copyStatus === `mac-${i}` ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>{copyStatus === `mac-${i}` ? 'Copied' : 'Copy'}</button>
                </div>
                <div className="flex justify-between items-center bg-white/5 p-2 rounded-lg">
                  <span className="text-[9px] text-slate-500 font-mono">IP: <span className="text-slate-200">{n.IP}</span></span>
                  <button onClick={() => copyToClipboard(n.IP, `ip-${i}`)} className={`text-[8px] font-black px-2 py-0.5 rounded uppercase transition-colors ${copyStatus === `ip-${i}` ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>{copyStatus === `ip-${i}` ? 'Copied' : 'Copy'}</button>
                </div>
                {n.RealIP && (
                  <div className="flex justify-between items-center bg-indigo-500/10 p-2 rounded-lg border border-indigo-500/20">
                    <span className="text-[9px] text-indigo-400 font-mono font-bold">REAL IP: <span className="text-indigo-200">{n.RealIP}</span></span>
                    <button onClick={() => copyToClipboard(n.RealIP!, `realip-${i}`)} className={`text-[8px] font-black px-2 py-0.5 rounded uppercase transition-colors ${copyStatus === `realip-${i}` ? 'bg-indigo-500 text-white' : 'bg-indigo-900/50 text-indigo-300 hover:bg-indigo-800'}`}>{copyStatus === `realip-${i}` ? 'Copied' : 'Copy'}</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      )}

      {/* Power Schemes & Battery Status Diagnostic */}
      {((selectedCardFilter === 'ALL' || selectedCardFilter === 'PLANS') && matchCard(t.power?.planTitle, 'Power Schemes / Plans') || 
        (selectedCardFilter === 'ALL' || selectedCardFilter === 'BATTERY_CPU') && matchCard(t.power?.batteryTitle, 'Battery Health Status Report', 'BATTERY')) && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {(selectedCardFilter === 'ALL' || selectedCardFilter === 'PLANS') && matchCard(t.power?.planTitle, 'Power Schemes / Plans') && (
          <section className="bg-slate-900/40 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <SYSTEM_ICONS.Bolt className="w-5 h-5 text-amber-500" />
                <h3 className="text-[11px] font-black text-white uppercase tracking-widest">{t.power.planTitle}</h3>
              </div>
              <button 
                onClick={() => runSystemAction('open-advanced-power', undefined, lang === 'KO' ? '전원 세부설정 열기' : 'Opening Advanced Power Settings')} 
                className="p-2 hover:bg-amber-500/10 rounded-full text-slate-400 hover:text-amber-400 transition-colors cursor-pointer" 
                title={t.power.advancedPowerSettings}
              >
                <SYSTEM_ICONS.Settings className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {powerPlans.map(plan => (
                <button key={plan.Guid} onClick={() => handleSwitchPlan(plan.Guid)} className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all ${plan.IsActive ? 'bg-amber-600/10 border-amber-500/50 shadow-lg' : 'bg-white/5 border-white/5 hover:bg-white/10'}`}>
                  <span className={`text-[10px] font-black uppercase ${plan.IsActive ? 'text-amber-400' : 'text-slate-400'}`}>{plan.Name}</span>
                  {plan.IsActive && <SYSTEM_ICONS.Success className="w-4 h-4 text-amber-500" />}
                </button>
              ))}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-4">
                <button 
                  onClick={() => runSystemAction('open-power-options', undefined, lang === 'KO' ? '윈도우 전원 옵션 열기' : 'Opening Power Options')} 
                  className="w-full flex items-center justify-center gap-2 p-3.5 rounded-2xl border bg-slate-800/50 border-slate-700/50 hover:bg-slate-700/50 transition-all cursor-pointer"
                >
                  <SYSTEM_ICONS.Bolt className="w-4 h-4 text-amber-400" />
                  <span className="text-[10px] font-black uppercase text-slate-300">{lang === 'KO' ? '윈도우 전원 옵션' : 'Power Options'}</span>
                </button>
                <button 
                  onClick={() => runSystemAction('open-advanced-power', undefined, lang === 'KO' ? '전원 세부설정 열기' : 'Opening Advanced Power Settings')} 
                  className="w-full flex items-center justify-center gap-2 p-3.5 rounded-2xl border bg-amber-500/10 border-amber-500/30 hover:bg-amber-500/20 text-amber-300 transition-all cursor-pointer shadow-sm"
                >
                  <SYSTEM_ICONS.Settings className="w-4 h-4 text-amber-400" />
                  <span className="text-[10px] font-black uppercase">{t.power?.advancedPowerSettings || (lang === 'KO' ? '전원 세부설정 열기' : 'Advanced Power Settings')}</span>
                </button>
              </div>
            </div>
          </section>
          )}

          {(selectedCardFilter === 'ALL' || selectedCardFilter === 'BATTERY_CPU') && matchCard(t.power?.batteryTitle, 'Battery Health Status Report', 'BATTERY') && (
          <section className="bg-slate-900/40 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <SYSTEM_ICONS.Signal className="w-5 h-5 text-emerald-500" />
                <h3 className="text-[11px] font-black text-white uppercase tracking-widest">{t.power.batteryTitle}</h3>
              </div>
              <button onClick={handleBatteryDiagnostic} className="p-2 hover:bg-white/5 rounded-full text-slate-500 hover:text-emerald-400"><SYSTEM_ICONS.Refresh className="w-4 h-4" /></button>
            </div>
            {batteryStatus ? (
              <div className="space-y-4 animate-in fade-in slide-in-from-top-2">
                <div className="flex items-center justify-center py-6">
                    <div className="relative w-28 h-28">
                        <svg className="w-full h-full transform -rotate-90">
                            <circle cx="56" cy="56" r="50" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-slate-800" />
                            <circle cx="56" cy="56" r="50" stroke="currentColor" strokeWidth="8" fill="transparent" strokeDasharray={314} strokeDashoffset={314 - (314 * batteryStatus.Health / 100)} className="text-emerald-500" />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-2xl font-black text-white">{batteryStatus.Health}%</span>
                            <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Health</span>
                        </div>
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <div className="bg-black/40 p-3 rounded-xl border border-white/5 text-center">
                        <span className="text-[8px] text-slate-500 block mb-1 uppercase font-black">Design Cap</span>
                        <span className="text-xs font-mono font-bold text-white">{batteryStatus.DesignCapacity} mWh</span>
                    </div>
                    <div className="bg-black/40 p-3 rounded-xl border border-white/5 text-center">
                        <span className="text-[8px] text-slate-500 block mb-1 uppercase font-black">Full Charge</span>
                        <span className="text-xs font-mono font-bold text-white">{batteryStatus.FullChargeCapacity} mWh</span>
                    </div>
                </div>
              </div>
            ) : (
              <div className="py-12 border-2 border-dashed border-white/5 rounded-2xl flex flex-col items-center justify-center opacity-30">
                  <SYSTEM_ICONS.Bolt className="w-8 h-8 mb-2" />
                  <span className="text-[9px] font-black uppercase tracking-widest">Diagnostic Required</span>
              </div>
            )}
          </section>
          )}
      </div>
      )}

      {/* Processor Power Management (CPU) */}
      {(selectedCardFilter === 'ALL' || selectedCardFilter === 'BATTERY_CPU') && matchCard(t.power?.cpuTitle, t.power?.cpuDesc, 'CPU') && (
      <section className="bg-slate-900/40 border border-white/10 rounded-3xl p-8 shadow-2xl space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <SYSTEM_ICONS.Bolt className="w-5 h-5 text-rose-500" />
            <h3 className="text-[11px] font-black text-white uppercase tracking-widest">{t.power.cpuTitle}</h3>
          </div>
          <p className="text-[10px] text-slate-400 leading-relaxed break-keep px-1">{t.power.cpuDesc}</p>
        </div>
        <div className="space-y-6">
            <div className="space-y-2">
                <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase"><span>MIN STATE</span><span className="text-rose-400">{cpuMin ?? 5}%</span></div>
                <input type="range" min="0" max="100" step="5" value={cpuMin ?? 5} onChange={(e) => setCpuMin(parseInt(e.target.value) || 5)} className="w-full accent-rose-500 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer" />
            </div>
            <div className="space-y-2">
                <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase"><span>MAX STATE</span><span className="text-rose-400">{cpuMax ?? 100}%</span></div>
                <input type="range" min="0" max="100" step="5" value={cpuMax ?? 100} onChange={(e) => setCpuMax(parseInt(e.target.value) || 100)} className="w-full accent-rose-500 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer" />
            </div>
            <button onClick={handleApplyCpu} className="w-full py-3 bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black uppercase rounded-xl transition-all shadow-lg active:scale-95">{t.apply}</button>
        </div>
      </section>
      )}

      {/* 윈도우 절전 모드 깨어남 불능(블랙스크린/프리징) 완벽 해결 및 진단 센터 */}
      {(selectedCardFilter === 'ALL' || selectedCardFilter === 'SLEEP_FIX') && (matchCard(t.power?.sleepWakeTitle, t.power?.sleepWakeDesc, 'WIN 10 / 11 WAKE FIX') || matchCard(t.power?.sleepWakeOneClick, t.power?.sleepWakeOneClickDesc, 'RECOMMENDED')) && (
      <section id="sleep-wake-fix-suite" className="bg-slate-900/30 border border-cyan-500/20 rounded-3xl p-8 space-y-6 shadow-2xl">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-cyan-500/10 border border-cyan-500/30 rounded-2xl text-cyan-400">
                <SYSTEM_ICONS.Bolt className="w-5 h-5" />
              </div>
              <h2 className="text-sm font-black text-white uppercase tracking-wider">
                {t.power.sleepWakeTitle}
              </h2>
              <span className="px-2.5 py-1 text-[9px] font-black uppercase tracking-wider rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                WIN 10 / 11 WAKE FIX
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-3xl break-keep">
              {t.power.sleepWakeDesc}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="btn-refresh-sleep-diag"
              onClick={handleFetchSleepDiagnostics}
              disabled={isDiagnosingSleep}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold uppercase rounded-xl transition-all border border-white/5 flex items-center gap-2 active:scale-95 disabled:opacity-50"
            >
              <SYSTEM_ICONS.Refresh className={`w-3.5 h-3.5 ${isDiagnosingSleep ? 'animate-spin' : ''}`} />
              {lang === 'KO' ? '실시간 상태 진단' : 'Refresh Diag'}
            </button>
            <button
              id="btn-open-sleep-study"
              onClick={handleOpenSleepReport}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold uppercase rounded-xl transition-all border border-white/5 flex items-center gap-2 active:scale-95"
            >
              <SYSTEM_ICONS.Settings className="w-3.5 h-3.5 text-cyan-400" />
              {t.power.sleepReportBtn}
            </button>
          </div>
        </div>

        {/* Success Banner */}
        {sleepFixSuccess && (
          <div className="p-4 rounded-2xl bg-cyan-950/40 border border-cyan-500/40 text-cyan-200 text-xs leading-relaxed whitespace-pre-line flex items-start justify-between gap-4">
            <div className="space-y-1">
              <span className="font-bold text-cyan-300 block">
                {lang === 'KO' ? '절전 모드 깨어남 불능 버그 패치 적용 완료' : 'Sleep Wake Fix Patch Applied'}
              </span>
              <p className="text-[11px] text-cyan-200/90">{sleepFixSuccess}</p>
            </div>
            <button
              onClick={() => setSleepFixSuccess(null)}
              className="text-cyan-400 hover:text-white text-xs font-bold p-1"
            >
              ✕
            </button>
          </div>
        )}

        {/* Hero One-Click Fix Card */}
        <div className="bg-gradient-to-br from-cyan-950/30 via-slate-900/60 to-slate-900/40 border border-cyan-500/30 rounded-2xl p-6 space-y-4 shadow-lg">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 text-[9px] font-black uppercase tracking-wider rounded-md bg-cyan-500 text-slate-950">
                  ONE-CLICK MASTER FIX
                </span>
                <span className="text-xs font-bold text-cyan-400">
                  {lang === 'KO' ? '고질적 원인 6가지 일괄 자동 교정' : 'Resolves 6 Core Wake Failure Causes'}
                </span>
              </div>
              <h3 className="text-base font-bold text-white">
                {t.power.sleepWakeOneClick}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed max-w-2xl break-keep">
                {t.power.sleepWakeOneClickDesc}
              </p>
            </div>

            <button
              id="btn-one-click-sleep-fix"
              onClick={handleComprehensiveSleepFix}
              disabled={isFixingSleep}
              className="px-6 py-4 bg-cyan-500 hover:bg-cyan-400 active:bg-cyan-600 text-slate-950 text-xs font-black uppercase tracking-wider rounded-2xl transition-all shadow-xl shadow-cyan-500/20 active:scale-95 shrink-0 flex items-center justify-center gap-3 disabled:opacity-50"
            >
              {isFixingSleep ? (
                <>
                  <SYSTEM_ICONS.Refresh className="w-5 h-5 animate-spin" />
                  <span>{lang === 'KO' ? '교정 작업 실행 중...' : 'Fixing In Progress...'}</span>
                </>
              ) : (
                <>
                  <SYSTEM_ICONS.Bolt className="w-5 h-5 fill-current" />
                  <span>{lang === 'KO' ? '원클릭 종합 해결 실행' : 'Run One-Click Master Fix'}</span>
                </>
              )}
            </button>
          </div>

          {/* 6-point checklist summary */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2 border-t border-white/5">
            <div className="p-2.5 rounded-xl bg-slate-950/40 border border-white/5 space-y-1">
              <span className="text-[10px] font-bold text-cyan-400 block">1. 빠른 시작 끄기</span>
              <p className="text-[9px] text-slate-400">커널 덤프 프리징 방지</p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950/40 border border-white/5 space-y-1">
              <span className="text-[10px] font-bold text-cyan-400 block">2. USB 절전 끄기</span>
              <p className="text-[9px] text-slate-400">마우스/키보드 깨우기 허용</p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950/40 border border-white/5 space-y-1">
              <span className="text-[10px] font-bold text-cyan-400 block">3. PCIe ASPM 끄기</span>
              <p className="text-[9px] text-slate-400">GPU/NVMe 블랙스크린 차단</p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950/40 border border-white/5 space-y-1">
              <span className="text-[10px] font-bold text-cyan-400 block">4. 하이브리드 절전 끄기</span>
              <p className="text-[9px] text-slate-400">RAM/SSD 충돌 프리징 방지</p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950/40 border border-white/5 space-y-1">
              <span className="text-[10px] font-bold text-cyan-400 block">5. TDR 8초 연장</span>
              <p className="text-[9px] text-slate-400">화면 드라이버 타임아웃 방지</p>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950/40 border border-white/5 space-y-1">
              <span className="text-[10px] font-bold text-cyan-400 block">6. 입력 장치 Wake</span>
              <p className="text-[9px] text-slate-400">HID 장치 깨우기 권한 승인</p>
            </div>
          </div>
        </div>

        {/* Individual Targeted Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            id="btn-fix-usb-wake"
            onClick={() => handleIndividualFix('fix-usb-wake-allow', 'USB 선택적 절전 해제 및 입력장치 Wake 승인', 'USB Selective Suspend & Wake Arming')}
            disabled={isFixingSleep}
            className="p-4 rounded-2xl bg-slate-950/50 border border-white/5 hover:border-cyan-500/30 text-left transition-all hover:bg-slate-900/70 space-y-2 group active:scale-95 disabled:opacity-50"
          >
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-black uppercase tracking-wider text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded">
                USB & INPUT
              </span>
              <span className="text-slate-500 group-hover:text-cyan-400 text-xs">→</span>
            </div>
            <h4 className="text-xs font-bold text-white group-hover:text-cyan-300 transition-colors">
              {lang === 'KO' ? 'USB 절전 해제 & 입력 장치 Wake' : 'USB Suspend Off & Arm Inputs'}
            </h4>
            <p className="text-[10px] text-slate-400 leading-relaxed">
              {lang === 'KO' ? '마우스나 키보드를 건드려도 반응이 없는 문제를 해결합니다.' : 'Fixes unresponsive mice and keyboards during sleep.'}
            </p>
          </button>

          <button
            id="btn-fix-pcie-aspm"
            onClick={() => handleIndividualFix('fix-pcie-aspm-sleep', 'PCIe ASPM 전원 관리 해제', 'Disable PCIe ASPM Link State Power Management')}
            disabled={isFixingSleep}
            className="p-4 rounded-2xl bg-slate-950/50 border border-white/5 hover:border-cyan-500/30 text-left transition-all hover:bg-slate-900/70 space-y-2 group active:scale-95 disabled:opacity-50"
          >
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-black uppercase tracking-wider text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">
                GPU & NVMe
              </span>
              <span className="text-slate-500 group-hover:text-amber-400 text-xs">→</span>
            </div>
            <h4 className="text-xs font-bold text-white group-hover:text-amber-300 transition-colors">
              {lang === 'KO' ? 'PCIe 전원 관리 해제 (블랙스크린)' : 'PCIe ASPM Off (Black Screen)'}
            </h4>
            <p className="text-[10px] text-slate-400 leading-relaxed">
              {lang === 'KO' ? '절전 모드 복귀 시 외장 GPU/모니터 신호 없음을 방지합니다.' : 'Prevents no-signal monitor issues upon sleep resume.'}
            </p>
          </button>

          <button
            id="btn-fix-hybrid-sleep"
            onClick={() => handleIndividualFix('fix-hybrid-sleep', '하이브리드 절전 해제 및 Wake 타이머 승인', 'Disable Hybrid Sleep & Enable Wake Timers')}
            disabled={isFixingSleep}
            className="p-4 rounded-2xl bg-slate-950/50 border border-white/5 hover:border-cyan-500/30 text-left transition-all hover:bg-slate-900/70 space-y-2 group active:scale-95 disabled:opacity-50"
          >
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-black uppercase tracking-wider text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded">
                MEMORY & TIMER
              </span>
              <span className="text-slate-500 group-hover:text-purple-400 text-xs">→</span>
            </div>
            <h4 className="text-xs font-bold text-white group-hover:text-purple-300 transition-colors">
              {lang === 'KO' ? '하이브리드 절전 해제 & 타이머 허용' : 'Hybrid Sleep Off & Allow Timers'}
            </h4>
            <p className="text-[10px] text-slate-400 leading-relaxed">
              {lang === 'KO' ? 'RAM과 디스크 동시 저장 충돌로 인한 멈춤을 방지합니다.' : 'Eliminates freezing caused by dual RAM/disk sleep dumps.'}
            </p>
          </button>

          <button
            id="btn-fix-graphics-tdr"
            onClick={() => handleIndividualFix('fix-graphics-tdr', '그래픽 드라이버 TDR 8초 연장', 'Extend Graphics TDR Timeout to 8s')}
            disabled={isFixingSleep}
            className="p-4 rounded-2xl bg-slate-950/50 border border-white/5 hover:border-cyan-500/30 text-left transition-all hover:bg-slate-900/70 space-y-2 group active:scale-95 disabled:opacity-50"
          >
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-black uppercase tracking-wider text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded">
                DISPLAY TDR
              </span>
              <span className="text-slate-500 group-hover:text-rose-400 text-xs">→</span>
            </div>
            <h4 className="text-xs font-bold text-white group-hover:text-rose-300 transition-colors">
              {lang === 'KO' ? '화면 TDR 복구 지연 8초 연장' : 'TDR Recovery Delay (8s)'}
            </h4>
            <p className="text-[10px] text-slate-400 leading-relaxed">
              {lang === 'KO' ? '화면 복귀가 2초 이상 지연될 때 발생하는 블루스크린을 방지합니다.' : 'Prevents TDR timeout crashes when screen wake takes >2s.'}
            </p>
          </button>
        </div>

        {/* Live Diagnostics Inspector Panel */}
        <div className="bg-slate-950/60 border border-white/5 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"></div>
              <span className="text-xs font-black text-white uppercase tracking-wider">
                {t.power.sleepDiagTitle}
              </span>
              {sleepDiagData?.Timestamp && (
                <span className="text-[10px] text-slate-500">
                  ({sleepDiagData.Timestamp})
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-white/5">
              <button
                onClick={() => setSleepDiagTab('armed')}
                className={`px-3 py-1 text-[10px] font-bold rounded-lg transition-all ${
                  sleepDiagTab === 'armed'
                    ? 'bg-cyan-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {lang === 'KO' ? '깨우기 허용 장치' : 'Wake-Armed Devices'}
              </button>
              <button
                onClick={() => setSleepDiagTab('requests')}
                className={`px-3 py-1 text-[10px] font-bold rounded-lg transition-all ${
                  sleepDiagTab === 'requests'
                    ? 'bg-cyan-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {lang === 'KO' ? '절전 방해 프로세스' : 'Sleep Requests'}
              </button>
              <button
                onClick={() => setSleepDiagTab('lastwake')}
                className={`px-3 py-1 text-[10px] font-bold rounded-lg transition-all ${
                  sleepDiagTab === 'lastwake'
                    ? 'bg-cyan-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {lang === 'KO' ? '최근 깨어난 원인' : 'Last Wake Source'}
              </button>
            </div>
          </div>

          {!sleepDiagData ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-xs text-slate-400">
                {lang === 'KO' 
                  ? '현재 시스템의 절전 방해 항목 및 Wake 허용 장치 정보가 조회되지 않았습니다.' 
                  : 'Sleep diagnostics not loaded yet.'}
              </p>
              <button
                onClick={handleFetchSleepDiagnostics}
                disabled={isDiagnosingSleep}
                className="px-4 py-2 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-bold rounded-xl transition-all"
              >
                {isDiagnosingSleep ? (lang === 'KO' ? '진단 조회 중...' : 'Querying...') : (lang === 'KO' ? '지금 실시간 진단 실행' : 'Run Diagnostics Now')}
              </button>
            </div>
          ) : (
            <div>
              {sleepDiagTab === 'armed' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>
                      {lang === 'KO' 
                        ? '절전 모드에서 PC를 깨울 수 있도록 승인된 장치 목록 (powercfg -devicequery wake_armed):' 
                        : 'Devices currently authorized to wake the computer:'}
                    </span>
                    <span className="font-mono text-cyan-400">
                      {sleepDiagData.WakeArmed?.length || 0} {lang === 'KO' ? '개 장치 활성' : 'devices active'}
                    </span>
                  </div>

                  {(!sleepDiagData.WakeArmed || sleepDiagData.WakeArmed.length === 0) ? (
                    <div className="p-3 bg-rose-950/30 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center justify-between">
                      <span>⚠️ {lang === 'KO' ? '절전 모드를 깨울 수 있는 장치가 등록되어 있지 않습니다! 키보드나 마우스로 깨어날 수 없습니다.' : 'No wake-armed devices found! PC cannot be woken with keyboard or mouse.'}</span>
                      <button
                        onClick={() => handleIndividualFix('fix-usb-wake-allow', '입력 장치 Wake 권한 부여', 'Arm Input Devices for Wake')}
                        className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold rounded-lg"
                      >
                        {lang === 'KO' ? '즉시 권한 부여' : 'Fix Now'}
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {sleepDiagData.WakeArmed.map((dev, idx) => (
                        <div key={idx} className="p-2.5 rounded-xl bg-slate-900 border border-white/5 flex items-center gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                          <span className="text-xs text-slate-200 truncate font-mono">{dev}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {sleepDiagTab === 'requests' && (
                <div className="space-y-2">
                  <div className="text-[11px] text-slate-400">
                    {lang === 'KO' 
                      ? '절전 모드 진입을 차단하고 있는 드라이버/프로세스 목록 (powercfg /requests):' 
                      : 'Active power requests blocking system sleep:'}
                  </div>
                  <pre className="p-3 rounded-xl bg-slate-900 border border-white/5 text-[11px] font-mono text-cyan-300/90 whitespace-pre-wrap overflow-x-auto max-h-48">
                    {sleepDiagData.RequestsRaw || (lang === 'KO' ? '절전을 방해하는 프로세스가 없습니다 (정상).' : 'No blocking requests (Normal).')}
                  </pre>
                </div>
              )}

              {sleepDiagTab === 'lastwake' && (
                <div className="space-y-2">
                  <div className="text-[11px] text-slate-400">
                    {lang === 'KO' 
                      ? '가장 최근에 절전 모드에서 깨어난 원인 이벤트 (powercfg /lastwake):' 
                      : 'Last event that woke the system from sleep:'}
                  </div>
                  <pre className="p-3 rounded-xl bg-slate-900 border border-white/5 text-[11px] font-mono text-emerald-300/90 whitespace-pre-wrap overflow-x-auto max-h-48">
                    {sleepDiagData.LastWakeRaw || (lang === 'KO' ? '최근 깨어난 기록이 없습니다.' : 'No recent wake event recorded.')}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
      )}

      {/* Screen & Sleep Standby Timeouts */}
      {(selectedCardFilter === 'ALL' || selectedCardFilter === 'PLANS') && matchCard(t.power?.sleepTitle, t.power?.monitor) && (
      <section className="bg-slate-900/20 border border-white/5 rounded-3xl p-8 space-y-8">
        <div className="flex items-center justify-between">
            <div className="flex items-center gap-3"><div className="w-1.5 h-4 bg-emerald-500 rounded-full"></div><h2 className="text-[11px] font-black text-emerald-500 uppercase tracking-widest">{t.power.sleepTitle}</h2></div>
            <button onClick={() => runSystemAction('open-advanced-power', undefined, 'Opening Advanced Power Settings')} className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-300 text-[10px] font-black uppercase rounded-xl transition-all shadow-sm flex items-center gap-2">
              <SYSTEM_ICONS.Settings className="w-4 h-4" />
              {t.power.advancedPowerSettings}
            </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            <div className="space-y-6">
                <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase"><span>{t.power.monitor}</span><span className="text-emerald-400">{(monitorTimeout ?? 0) === 0 ? t.power.never : `${monitorTimeout} Min`}</span></div>
                    <input type="range" min="0" max="180" step="5" value={monitorTimeout ?? 0} onChange={(e) => setMonitorTimeout(parseInt(e.target.value) || 0)} className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer" />
                </div>
                <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase"><span>{t.power.standby}</span><span className="text-emerald-400">{(sleepTimeout ?? 0) === 0 ? t.power.never : `${sleepTimeout} Min`}</span></div>
                    <input type="range" min="0" max="180" step="5" value={sleepTimeout ?? 0} onChange={(e) => setSleepTimeout(parseInt(e.target.value) || 0)} className="w-full accent-emerald-500 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer" />
                </div>
            </div>
            <div className="flex flex-col justify-end"><button onClick={handleApplyTimeouts} className="py-4 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black uppercase rounded-2xl shadow-xl transition-all active:scale-95">{t.apply} Settings</button></div>
        </div>
      </section>
      )}

    </div>
  );
};

export default PowerTab;
