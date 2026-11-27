
import React, { useState, useEffect, useMemo } from 'react';
import { WinpeDialog } from '@/lib/winpeDialog';
import { EDITION_PROFILES, I18N, getServiceRecoveryCmds, SYSTEM_ICONS } from '@/constants';
import { systemApi } from '@/services/systemApi';
import { resolveServiceDisplayName } from '@/utils/serviceNameResolver';

interface WindowsService {
  Name: string;
  DisplayName: string;
  Status: number | string;
  StartType: number | string;
}

interface ServicesTabProps {
  lang: 'KO' | 'EN';
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
  editionId: string | null;
  winVersion: string | null;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
}

const FALLBACK_SERVICES: WindowsService[] = [
  // Windows 11 AI, Copilot & Modern Core
  { Name: "AIHost", DisplayName: "Windows AI Host Service (AIHost)", Status: "Running", StartType: "Manual" },
  { Name: "CopilotSvc", DisplayName: "Windows Copilot Service", Status: "Running", StartType: "Automatic" },
  { Name: "RecallSvc", DisplayName: "Windows Recall Service (Semantic AI)", Status: "Running", StartType: "Automatic" },
  { Name: "ResourcePolicyServer", DisplayName: "AI Resource Policy & NPU Governor", Status: "Running", StartType: "Automatic" },
  { Name: "PhiSilo", DisplayName: "Windows Small Language Model Silo (PhiSilo)", Status: "Stopped", StartType: "Manual" },
  { Name: "Sense", DisplayName: "Windows Defender Advanced Threat Protection (Sense)", Status: "Running", StartType: "Automatic" },
  { Name: "SmartScreen", DisplayName: "Windows Defender SmartScreen Service", Status: "Running", StartType: "Automatic" },
  
  // Windows 11 Gaming, DirectStorage & Xbox
  { Name: "GameInput", DisplayName: "GameInput Service (DirectStorage / Low-Latency)", Status: "Running", StartType: "Automatic" },
  { Name: "BcastDVRUserService", DisplayName: "GameDVR and Broadcast User Service", Status: "Running", StartType: "Manual" },
  { Name: "XblAuthManager", DisplayName: "Xbox Live Auth Manager", Status: "Running", StartType: "Manual" },
  { Name: "XblGameSave", DisplayName: "Xbox Live Game Save", Status: "Running", StartType: "Manual" },
  { Name: "XboxNetApiSvc", DisplayName: "Xbox Live Networking Service", Status: "Running", StartType: "Manual" },
  { Name: "XboxGipSvc", DisplayName: "Xbox Accessory Management Service", Status: "Stopped", StartType: "Manual" },

  // Windows 11 Developer, Virtualization & Subsystem
  { Name: "DevDriveSvc", DisplayName: "Windows 11 Dev Drive & ReFS Filter Service", Status: "Running", StartType: "Automatic" },
  { Name: "SudoSvc", DisplayName: "Windows Sudo Elevation Service", Status: "Stopped", StartType: "Manual" },
  { Name: "LxssManager", DisplayName: "Windows Subsystem for Linux (WSL2)", Status: "Running", StartType: "Manual" },
  { Name: "vmcompute", DisplayName: "Hyper-V Host Compute Service (Sandbox/WSA)", Status: "Running", StartType: "Manual" },
  { Name: "vmicguestinterface", DisplayName: "Hyper-V Guest Interface Service", Status: "Running", StartType: "Manual" },

  // Windows 11 Cloud, Phone Link & Connectivity
  { Name: "PhoneSvc", DisplayName: "Phone Service (Windows 11 Phone Link)", Status: "Running", StartType: "Manual" },
  { Name: "CDPUserSvc", DisplayName: "Connected Devices Platform User Service (Nearby Sharing)", Status: "Running", StartType: "Automatic" },
  { Name: "cbdhsvc", DisplayName: "Clipboard User Service (Cloud Clipboard Win+V)", Status: "Running", StartType: "Automatic" },
  { Name: "OneSyncSvc", DisplayName: "Sync Host (Modern Mail/Calendar/People Cloud Sync)", Status: "Running", StartType: "Automatic" },
  { Name: "CloudBackupRestoreSvc", DisplayName: "Windows Cloud Backup & Restore Service", Status: "Running", StartType: "Manual" },
  { Name: "WpnUserService", DisplayName: "Windows Push Notifications User Service", Status: "Running", StartType: "Automatic" },
  { Name: "DevicePickerUserSvc", DisplayName: "DevicePicker (Wireless Display & Cast)", Status: "Stopped", StartType: "Manual" },
  { Name: "DevicesFlowUserSvc", DisplayName: "DevicesFlow (Modern Peripheral Connection Flow)", Status: "Stopped", StartType: "Manual" },
  { Name: "CaptureService", DisplayName: "Capture Service (Snipping Tool & Screen Recorder)", Status: "Running", StartType: "Manual" },

  // Windows 11 Display, Audio & Performance
  { Name: "DispBrokerDesktopSvc", DisplayName: "Display Broker Desktop Service (Dynamic Refresh & Auto-HDR)", Status: "Running", StartType: "Automatic" },
  { Name: "VacSvc", DisplayName: "Volumetric Audio Compositor (Spatial Audio)", Status: "Running", StartType: "Manual" },
  { Name: "StorSvc", DisplayName: "Storage Service (Storage Sense & DirectStorage)", Status: "Running", StartType: "Automatic" },
  { Name: "UsoSvc", DisplayName: "Update Orchestrator Service (Windows 11 Modern Update)", Status: "Running", StartType: "Automatic" },
  { Name: "DoSvc", DisplayName: "Delivery Optimization (P2P Cloud Update Cache)", Status: "Running", StartType: "Automatic" },

  // Authentication, Security & Store
  { Name: "NgcSvc", DisplayName: "Microsoft Passport (Windows Hello PIN & Biometric)", Status: "Running", StartType: "Manual" },
  { Name: "NgcCtnrSvc", DisplayName: "Microsoft Passport Container Service", Status: "Running", StartType: "Manual" },
  { Name: "VaultSvc", DisplayName: "Credential Manager (Windows 11 Passkey Vault)", Status: "Running", StartType: "Automatic" },
  { Name: "InstallService", DisplayName: "Microsoft Store Install Service", Status: "Running", StartType: "Manual" },
  { Name: "LicenseManager", DisplayName: "Windows License Manager Service", Status: "Running", StartType: "Manual" },
  { Name: "AppXSvc", DisplayName: "AppX Deployment Service (Modern Store App Package)", Status: "Running", StartType: "Manual" },
  { Name: "ClipSVC", DisplayName: "Client License Service (ClipSVC)", Status: "Running", StartType: "Manual" },
  { Name: "AppReadiness", DisplayName: "App Readiness (Modern OOBE & App Provisioning)", Status: "Running", StartType: "Manual" },

  // Core System & Network Services
  { Name: "wuauserv", DisplayName: "Windows Update", Status: "Running", StartType: "Manual" },
  { Name: "SysMain", DisplayName: "SysMain (SuperFetch)", Status: "Running", StartType: "Automatic" },
  { Name: "WSearch", DisplayName: "Windows Search", Status: "Running", StartType: "Automatic" },
  { Name: "LanmanServer", DisplayName: "Server (LanmanServer)", Status: "Running", StartType: "Automatic" },
  { Name: "LanmanWorkstation", DisplayName: "Workstation (LanmanWorkstation)", Status: "Running", StartType: "Automatic" },
  { Name: "Spooler", DisplayName: "Print Spooler", Status: "Running", StartType: "Automatic" },
  { Name: "AudioSvc", DisplayName: "Windows Audio", Status: "Running", StartType: "Automatic" },
  { Name: "AudioEndpointBuilder", DisplayName: "Windows Audio Endpoint Builder", Status: "Running", StartType: "Automatic" },
  { Name: "bthserv", DisplayName: "Bluetooth Support Service", Status: "Running", StartType: "Manual" },
  { Name: "BITS", DisplayName: "Background Intelligent Transfer Service", Status: "Running", StartType: "Manual" },
  { Name: "WinDefend", DisplayName: "Microsoft Defender Antivirus Service", Status: "Running", StartType: "Automatic" },
  { Name: "SecurityHealthService", DisplayName: "Windows Security Service", Status: "Running", StartType: "Automatic" },
  { Name: "mpssvc", DisplayName: "Windows Defender Firewall", Status: "Running", StartType: "Automatic" },
  { Name: "DnsCache", DisplayName: "DNS Client", Status: "Running", StartType: "Automatic" },
  { Name: "Dhcp", DisplayName: "DHCP Client", Status: "Running", StartType: "Automatic" },
  { Name: "fdPHost", DisplayName: "Function Discovery Provider Host", Status: "Running", StartType: "Automatic" },
  { Name: "FDResPub", DisplayName: "Function Discovery Resource Publication", Status: "Running", StartType: "Automatic" },
  { Name: "SSDPSrv", DisplayName: "SSDP Discovery", Status: "Stopped", StartType: "Manual" },
  { Name: "upnphost", DisplayName: "UPnP Device Host", Status: "Stopped", StartType: "Manual" },
  { Name: "lmhosts", DisplayName: "TCP/IP NetBIOS Helper", Status: "Running", StartType: "Automatic" },
  { Name: "EventLog", DisplayName: "Windows Event Log", Status: "Running", StartType: "Automatic" },
  { Name: "Schedule", DisplayName: "Task Scheduler", Status: "Running", StartType: "Automatic" },
  { Name: "Themes", DisplayName: "Themes", Status: "Running", StartType: "Automatic" },
  { Name: "DiagTrack", DisplayName: "Connected User Experiences and Telemetry", Status: "Running", StartType: "Automatic" },
  { Name: "WerSvc", DisplayName: "Windows Error Reporting Service", Status: "Stopped", StartType: "Manual" },
  { Name: "PcaSvc", DisplayName: "Program Compatibility Assistant Service", Status: "Running", StartType: "Automatic" },
  { Name: "CryptSvc", DisplayName: "Cryptographic Services", Status: "Running", StartType: "Automatic" },
  { Name: "KeyIso", DisplayName: "CNG Key Isolation", Status: "Running", StartType: "Manual" },
  { Name: "SamSs", DisplayName: "Security Accounts Manager", Status: "Running", StartType: "Automatic" },
  { Name: "RpcSs", DisplayName: "Remote Procedure Call (RPC)", Status: "Running", StartType: "Automatic" },
  { Name: "RpcEptMapper", DisplayName: "RPC Endpoint Mapper", Status: "Running", StartType: "Automatic" },
  { Name: "Winmgmt", DisplayName: "Windows Management Instrumentation (WMI)", Status: "Running", StartType: "Automatic" },
  { Name: "W32Time", DisplayName: "Windows Time", Status: "Running", StartType: "Manual" },
  { Name: "PlugPlay", DisplayName: "Plug and Play", Status: "Running", StartType: "Automatic" },
  { Name: "ProfSvc", DisplayName: "User Profile Service", Status: "Running", StartType: "Automatic" },
  { Name: "ShellHWDetection", DisplayName: "Shell Hardware Detection", Status: "Running", StartType: "Automatic" },
  { Name: "FontCache", DisplayName: "Windows Presentation Foundation Font Cache 3.0.0.0", Status: "Stopped", StartType: "Manual" },
  { Name: "WlanSvc", DisplayName: "WLAN AutoConfig", Status: "Running", StartType: "Automatic" },
  { Name: "Dot3Svc", DisplayName: "Wired AutoConfig", Status: "Stopped", StartType: "Manual" },
  { Name: "TrustedInstaller", DisplayName: "Windows Modules Installer", Status: "Stopped", StartType: "Manual" },
  { Name: "vds", DisplayName: "Virtual Disk", Status: "Stopped", StartType: "Manual" },
  { Name: "VSS", DisplayName: "Volume Shadow Copy", Status: "Stopped", StartType: "Manual" },
  { Name: "TermService", DisplayName: "Remote Desktop Services", Status: "Stopped", StartType: "Manual" }
];

type ServiceCategory = 'all' | 'win11' | 'gaming' | 'network' | 'performance' | 'security' | 'system' | 'storage' | 'media';

const getCategoryForService = (name: string | undefined | null, displayName: string | undefined | null): ServiceCategory => {
  const safeName = typeof name === 'string' ? name : (name ? String(name) : '');
  const safeDisp = typeof displayName === 'string' ? displayName : (displayName ? String(displayName) : '');
  const n = (safeName + ' ' + safeDisp).toLowerCase();
  if (n.includes('copilot') || n.includes('recall') || n.includes('aihost') || n.includes('phisilo') || n.includes('windowsai') || n.includes('resourcepolicy') || n.includes('devdrive') || n.includes('sudo') || n.includes('lxss') || n.includes('vmcompute') || n.includes('onesync') || n.includes('cdpuser') || n.includes('cbdh') || n.includes('phone') || n.includes('devicepicker') || n.includes('devicesflow') || n.includes('cloudbackup') || n.includes('capture') || n.includes('smartscreen')) {
    return 'win11';
  }
  if (n.includes('game') || n.includes('xbox') || n.includes('xbl') || n.includes('bcastdvr') || n.includes('directstorage')) {
    return 'gaming';
  }
  if (n.includes('lanman') || n.includes('fdp') || n.includes('fdres') || n.includes('ssdp') || n.includes('upnp') || n.includes('dhcp') || n.includes('dns') || n.includes('wlan') || n.includes('netbios') || n.includes('network') || n.includes('lmhosts') || n.includes('remote') || n.includes('dot3') || n.includes('term')) {
    return 'network';
  }
  if (n.includes('sysmain') || n.includes('search') || n.includes('diagtrack') || n.includes('superfetch') || n.includes('fontcache') || n.includes('dosvc') || n.includes('usosvc') || n.includes('wuauserv') || n.includes('bits')) {
    return 'performance';
  }
  if (n.includes('defend') || n.includes('security') || n.includes('firewall') || n.includes('mpssvc') || n.includes('crypt') || n.includes('keyiso') || n.includes('sam') || n.includes('vault') || n.includes('ngc') || n.includes('license') || n.includes('clip')) {
    return 'security';
  }
  if (n.includes('audio') || n.includes('sound') || n.includes('media') || n.includes('theme') || n.includes('bth') || n.includes('bluetooth') || n.includes('vac') || n.includes('disp')) {
    return 'media';
  }
  if (n.includes('spooler') || n.includes('disk') || n.includes('vss') || n.includes('vds') || n.includes('shadow') || n.includes('print') || n.includes('storsvc')) {
    return 'storage';
  }
  return 'system';
};

const ServicesTab: React.FC<ServicesTabProps> = ({ lang, runSystemAction, editionId, winVersion, isExecuting, isHelpMode, onShowHelp, hasPowerShell }) => {
  const t = I18N[lang];
  const smartCmds = getServiceRecoveryCmds(editionId, winVersion);
  
  const [services, setServices] = useState<WindowsService[]>([]);
  const [isLoadingServices, setIsLoadingServices] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'running' | 'stopped' | 'auto' | 'manual' | 'disabled'>('all');
  const [category, setCategory] = useState<ServiceCategory>('all');
  const [busyService, setBusyService] = useState<string | null>(null);

  const fetchServices = async () => {
    setIsLoadingServices(true);
    try {
      const res = await systemApi.executeSystemAction('get-services-list');
      if (res.success && res.output) {
        let cleanedOutput = res.output.trim();
        const startIdx = cleanedOutput.indexOf('[');
        const startObjIdx = cleanedOutput.indexOf('{');
        let parsed = null;
        
        try {
          if (startIdx !== -1) {
            const endIdx = cleanedOutput.lastIndexOf(']');
            if (endIdx > startIdx) {
              parsed = JSON.parse(cleanedOutput.substring(startIdx, endIdx + 1));
            }
          } else if (startObjIdx !== -1) {
            const endIdx = cleanedOutput.lastIndexOf('}');
            if (endIdx > startObjIdx) {
              parsed = JSON.parse(cleanedOutput.substring(startObjIdx, endIdx + 1));
            }
          } else {
            parsed = JSON.parse(cleanedOutput);
          }
        } catch (jsonErr) {
          console.warn("JSON extract parse failed, trying direct parse:", jsonErr);
          parsed = JSON.parse(cleanedOutput);
        }

        if (parsed) {
          const data = Array.isArray(parsed) ? parsed : [parsed];
          if (data.length > 0) {
            setServices(data);
            return;
          }
        }
      }
      
      // Fallback to pre-defined services if result is not success or output is empty/invalid
      setServices(FALLBACK_SERVICES);
    } catch (e) {
      console.error("Failed to fetch services list, falling back to static list:", e);
      setServices(FALLBACK_SERVICES);
    } finally {
      setIsLoadingServices(false);
    }
  };

  useEffect(() => {
    fetchServices();
  }, [hasPowerShell]);

  const handleServiceAction = async (name: string, action: string, displayName: string, extraPayload: any = {}) => {
    setBusyService(name);
    const prevServices = [...services];
    // Optimistic UI updates
    if (action === 'start') {
      setServices(prev => prev.map(s => s.Name.toLowerCase() === name.toLowerCase() ? { ...s, Status: 'Running' } : s));
    } else if (action === 'stop') {
      setServices(prev => prev.map(s => s.Name.toLowerCase() === name.toLowerCase() ? { ...s, Status: 'Stopped' } : s));
    } else if (action === 'set-starttype' && extraPayload.startType) {
      setServices(prev => prev.map(s => s.Name.toLowerCase() === name.toLowerCase() ? { ...s, StartType: extraPayload.startType } : s));
    }

    try {
      const desc = `${action} service: ${displayName}`;
      const res = await runSystemAction('service-control', { name, action, ...extraPayload }, desc);
      if (res.success) {
        await fetchServices();
      } else {
        setServices(prevServices); // Revert
      }
    } catch {
      setServices(prevServices);
    } finally {
      setBusyService(null);
    }
  };

  const stats = useMemo(() => {
    let running = 0;
    let stopped = 0;
    let automatic = 0;
    let manual = 0;
    let disabled = 0;

    services.forEach(s => {
      const isRun = s.Status === 4 || String(s.Status).toLowerCase() === 'running';
      if (isRun) running++;
      else stopped++;

      const st = String(s.StartType || '').toLowerCase();
      if (st.includes('auto')) automatic++;
      else if (st.includes('manual') || st.includes('demand')) manual++;
      else if (st.includes('disable')) disabled++;
    });

    return { total: services.length, running, stopped, automatic, manual, disabled };
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return (services || []).filter(s => {
      if (!s) return false;
      const svcName = s.Name || 'UnknownService';
      const resolved = resolveServiceDisplayName(svcName, s.DisplayName, lang);
      const matchesSearch = !q || 
                            resolved.displayName.toLowerCase().includes(q) ||
                            (s.DisplayName && String(s.DisplayName).toLowerCase().includes(q)) || 
                            svcName.toLowerCase().includes(q);
      
      const isRun = s.Status === 4 || String(s.Status || '').toLowerCase() === 'running';
      const st = String(s.StartType || '').toLowerCase();

      let matchesFilter = true;
      if (filter === 'running') matchesFilter = isRun;
      else if (filter === 'stopped') matchesFilter = !isRun;
      else if (filter === 'auto') matchesFilter = st.includes('auto');
      else if (filter === 'manual') matchesFilter = st.includes('manual') || st.includes('demand');
      else if (filter === 'disabled') matchesFilter = st.includes('disable');

      let matchesCategory = true;
      if (category !== 'all') {
        matchesCategory = getCategoryForService(svcName, resolved.displayName) === category ||
                          getCategoryForService(svcName, s.DisplayName || '') === category;
      }

      return matchesSearch && matchesFilter && matchesCategory;
    }).sort((a, b) => {
      const nameA = resolveServiceDisplayName(a?.Name || '', a?.DisplayName, lang).displayName;
      const nameB = resolveServiceDisplayName(b?.Name || '', b?.DisplayName, lang).displayName;
      return nameA.localeCompare(nameB);
    });
  }, [services, searchQuery, filter, category, lang]);

  const categoryLabels: Record<ServiceCategory, { ko: string; en: string }> = {
    all: { ko: '전체 카테고리', en: 'All Categories' },
    win11: { ko: '⚡ Win 11 AI & 모던', en: 'Win 11 AI & Modern' },
    gaming: { ko: '🎮 게이밍 & Xbox', en: 'Gaming & Xbox' },
    network: { ko: '네트워크 & 공유', en: 'Network & Sharing' },
    performance: { ko: '성능 & 부스트', en: 'Performance & Boost' },
    security: { ko: '보안 & 방화벽', en: 'Security & Defender' },
    system: { ko: '시스템 & 코어', en: 'System & Core' },
    storage: { ko: '스토리지 & 프린터', en: 'Storage & Printer' },
    media: { ko: '오디오 & 블루투스', en: 'Audio & Bluetooth' }
  };

  const [inspectingPreset, setInspectingPreset] = useState<any | null>(null);

  const win11Presets = [
    {
      id: 'win26h1_silicon',
      title: lang === 'KO' ? '⚡ Win 11 26H1 차세대 실리콘 & NPU 가속' : 'Win 11 26H1 Next-Gen Silicon & NPU Boost',
      desc: lang === 'KO' ? 'Snapdragon X2, Nvidia N1, PhiSilo, ResourcePolicyServer, DirectStorage Ultra 최적화' : 'Optimizes Snapdragon X2, Nvidia N1, PhiSilo, NPU Governor & DirectStorage Ultra',
      icon: SYSTEM_ICONS.Cpu,
      color: 'from-fuchsia-500/20 to-purple-500/10 border-fuchsia-500/30 text-fuchsia-400',
      badgeColor: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/30',
      btnColor: 'bg-fuchsia-600 hover:bg-fuchsia-500',
      actions: [
        { service: 'ResourcePolicyServer', startup: 'Automatic', isStart: true, desc: lang === 'KO' ? 'NPU 및 온디바이스 AI 연산 리소스 거버너' : 'NPU & On-device AI Computing Resource Governor' },
        { service: 'GameInput', startup: 'Automatic', isStart: true, desc: lang === 'KO' ? 'DirectStorage Ultra 및 초저지연 I/O 입력 엔진' : 'DirectStorage Ultra & Low-Latency I/O Input Engine' },
        { service: 'StorSvc', startup: 'Automatic', isStart: false, desc: lang === 'KO' ? 'NVMe 스토리지 센스 및 초고속 I/O 최적화' : 'NVMe Storage Sense & Ultra-fast I/O Optimizer' },
        { service: 'DispBrokerDesktopSvc', startup: 'Automatic', isStart: false, desc: lang === 'KO' ? '가변 주사율(VRR) 및 Auto-HDR 디스플레이 브로커' : 'Variable Refresh Rate (VRR) & Auto-HDR Broker' },
        { service: 'AIHost', startup: 'Manual', isStart: false, desc: lang === 'KO' ? 'Windows AI 호스트 런타임 (온디맨드 대기)' : 'Windows AI Host Runtime (On-demand Standby)' },
        { service: 'PhiSilo', startup: 'Manual', isStart: false, desc: lang === 'KO' ? '온디바이스 SLM(소형 언어 모델) 격리 Silo' : 'On-Device SLM (Small Language Model) Silo' },
        { service: 'DevDriveSvc', startup: 'Automatic', isStart: false, desc: lang === 'KO' ? 'ReFS Dev Drive 개발자 고속 파일시스템 필터' : 'ReFS Dev Drive High-Speed Filesystem Filter' }
      ],
      cmds: [
        'Set-Service -Name "ResourcePolicyServer" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "GameInput" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "StorSvc" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "DispBrokerDesktopSvc" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "AIHost" -StartupType Manual -ErrorAction SilentlyContinue',
        'Set-Service -Name "PhiSilo" -StartupType Manual -ErrorAction SilentlyContinue',
        'Set-Service -Name "DevDriveSvc" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Start-Service -Name "ResourcePolicyServer" -ErrorAction SilentlyContinue',
        'Start-Service -Name "GameInput" -ErrorAction SilentlyContinue'
      ]
    },
    {
      id: 'gaming_boost',
      title: lang === 'KO' ? 'Win 11 게이밍 & DirectStorage 가속' : 'Win 11 Gaming & DirectStorage Boost',
      desc: lang === 'KO' ? 'GameInput, DirectStorage 가속 활성화 및 지연 유발 백그라운드 프로세스 최적화' : 'Optimizes GameInput, DirectStorage and tunes background latency',
      icon: SYSTEM_ICONS.Zap,
      color: 'from-amber-500/20 to-orange-500/10 border-amber-500/30 text-amber-400',
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      btnColor: 'bg-amber-600 hover:bg-amber-500',
      actions: [
        { service: 'GameInput', startup: 'Automatic', isStart: true, desc: lang === 'KO' ? '게임패드/컨트롤러 초저지연 입력 및 DirectStorage' : 'Low-Latency Gamepad Input & DirectStorage Engine' },
        { service: 'StorSvc', startup: 'Automatic', isStart: true, desc: lang === 'KO' ? 'NVMe 게임 로딩 가속 및 스토리지 I/O 큐 최적화' : 'NVMe Game Loading Boost & Storage I/O Queue' },
        { service: 'DispBrokerDesktopSvc', startup: 'Automatic', isStart: false, desc: lang === 'KO' ? '가변 주사율(VRR) & Auto-HDR 디스플레이 브로커' : 'Variable Refresh Rate (VRR) & Auto-HDR Compositor' }
      ],
      cmds: [
        'Set-Service -Name "GameInput" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "StorSvc" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "DispBrokerDesktopSvc" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Start-Service -Name "GameInput" -ErrorAction SilentlyContinue',
        'Start-Service -Name "StorSvc" -ErrorAction SilentlyContinue'
      ]
    },
    {
      id: 'ai_copilot',
      title: lang === 'KO' ? 'Win 11 AI & 코파일럿 엔진 최적화' : 'Win 11 AI & Copilot Engine Optimizer',
      desc: lang === 'KO' ? 'Copilot, Recall, ResourcePolicyServer NPU 거버너 서비스 정상화 및 부하 관리' : 'Normalizes Copilot, Recall, ResourcePolicyServer NPU Governor services',
      icon: SYSTEM_ICONS.Cpu,
      color: 'from-indigo-500/20 to-cyan-500/10 border-indigo-500/30 text-indigo-400',
      badgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
      btnColor: 'bg-indigo-600 hover:bg-indigo-500',
      actions: [
        { service: 'CopilotSvc', startup: 'Automatic', isStart: false, desc: lang === 'KO' ? 'Windows Copilot AI 보조 엔진' : 'Windows Copilot AI Assistant Engine' },
        { service: 'RecallSvc', startup: 'Automatic', isStart: false, desc: lang === 'KO' ? 'Recall 시맨틱 AI 활동 검색 & 스냅샷 서비스' : 'Recall Semantic AI Activity Search & Snapshot' },
        { service: 'ResourcePolicyServer', startup: 'Automatic', isStart: false, desc: lang === 'KO' ? 'NPU 자원 스케줄링 및 AI 전력 거버너' : 'NPU Resource Scheduling & AI Power Governor' },
        { service: 'AIHost', startup: 'Manual', isStart: false, desc: lang === 'KO' ? 'Windows AI 호스트 백그라운드 프로세스' : 'Windows AI Host Background Runtime' }
      ],
      cmds: [
        'Set-Service -Name "CopilotSvc" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "RecallSvc" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "ResourcePolicyServer" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "AIHost" -StartupType Manual -ErrorAction SilentlyContinue'
      ]
    },
    {
      id: 'phone_link',
      title: lang === 'KO' ? 'Win 11 모바일 연동 & 클립보드 복구' : 'Phone Link & Cloud Clipboard Restore',
      desc: lang === 'KO' ? 'Phone Link, 클라우드 클립보드(Win+V), 주변 공유(CDPUserSvc) 정상 복구' : 'Restores Phone Link, Cloud Clipboard (Win+V), and Nearby Sharing services',
      icon: SYSTEM_ICONS.Globe,
      color: 'from-blue-500/20 to-sky-500/10 border-blue-500/30 text-blue-400',
      badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
      btnColor: 'bg-blue-600 hover:bg-blue-500',
      actions: [
        { service: 'PhoneSvc', startup: 'Manual', isStart: false, desc: lang === 'KO' ? 'Phone Link 휴대폰과 연결 백그라운드 통신' : 'Phone Link Background Communication Host' },
        { service: 'CDPUserSvc', startup: 'Automatic', isStart: false, desc: lang === 'KO' ? '연결된 장치 플랫폼 & 주변 공유(Nearby Sharing)' : 'Connected Devices Platform & Nearby Sharing' },
        { service: 'cbdhsvc', startup: 'Automatic', isStart: false, desc: lang === 'KO' ? '클라우드 클립보드 기록(Win+V 키 호스트)' : 'Cloud Clipboard History (Win+V Key Host)' },
        { service: 'OneSyncSvc', startup: 'Automatic', isStart: false, desc: lang === 'KO' ? 'Microsoft 계정 & 클라우드 데이터 동기화' : 'Microsoft Account & Cloud Sync Host' },
        { service: 'WpnUserService', startup: 'Automatic', isStart: false, desc: lang === 'KO' ? 'Windows 푸시 알림 사용자 서비스' : 'Windows Push Notifications User Service' }
      ],
      cmds: [
        'Set-Service -Name "PhoneSvc" -StartupType Manual -ErrorAction SilentlyContinue',
        'Set-Service -Name "CDPUserSvc" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "cbdhsvc" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "OneSyncSvc" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "WpnUserService" -StartupType Automatic -ErrorAction SilentlyContinue'
      ]
    },
    {
      id: 'security_shield',
      title: lang === 'KO' ? 'Win 11 보안 코어 & Defender 보호' : 'Win 11 Security Shield & Store Core',
      desc: lang === 'KO' ? 'Defender, SmartScreen, Passkey Vault, Store 라이선스 핵심 서비스 일괄 활성화' : 'Enables Defender, SmartScreen, Passkey Vault, and Store License core services',
      icon: SYSTEM_ICONS.Shield,
      color: 'from-emerald-500/20 to-teal-500/10 border-emerald-500/30 text-emerald-400',
      badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
      btnColor: 'bg-emerald-600 hover:bg-emerald-500',
      actions: [
        { service: 'WinDefend', startup: 'Automatic', isStart: true, desc: lang === 'KO' ? 'Microsoft Defender 실시간 안티바이러스 엔진' : 'Microsoft Defender Real-Time Antivirus Engine' },
        { service: 'SecurityHealthService', startup: 'Automatic', isStart: true, desc: lang === 'KO' ? 'Windows 보안 센터 알림 및 상태 모니터링' : 'Windows Security Center Notifications & Monitor' },
        { service: 'mpssvc', startup: 'Automatic', isStart: true, desc: lang === 'KO' ? 'Windows Defender 방화벽 코어 서비스' : 'Windows Defender Firewall Core Service' },
        { service: 'Sense', startup: 'Automatic', isStart: false, desc: lang === 'KO' ? 'Microsoft Defender ATP 고급 엔드포인트 방어' : 'Microsoft Defender ATP Endpoint Protection' },
        { service: 'SmartScreen', startup: 'Automatic', isStart: false, desc: lang === 'KO' ? 'Windows Defender SmartScreen 악성 필터' : 'Windows Defender SmartScreen URL/App Filter' },
        { service: 'VaultSvc', startup: 'Automatic', isStart: false, desc: lang === 'KO' ? '패스키(Passkey) 및 자격 증명 보안 보관함' : 'Passkey & Credential Security Vault' }
      ],
      cmds: [
        'Set-Service -Name "WinDefend" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "SecurityHealthService" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "mpssvc" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "Sense" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "SmartScreen" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Set-Service -Name "VaultSvc" -StartupType Automatic -ErrorAction SilentlyContinue',
        'Start-Service -Name "WinDefend" -ErrorAction SilentlyContinue',
        'Start-Service -Name "SecurityHealthService" -ErrorAction SilentlyContinue',
        'Start-Service -Name "mpssvc" -ErrorAction SilentlyContinue'
      ]
    }
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="bg-slate-900/40 border border-white/5 rounded-3xl p-8 shadow-2xl relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-br from-rose-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between mb-8 gap-4 relative z-10">
          <div className="flex flex-col gap-1">
            <h3 className="text-[11px] font-black text-rose-400 uppercase italic tracking-widest">{t.services.masterTitle}</h3>
            <div className="flex items-center gap-3">
              <p className="text-[10px] text-slate-500 uppercase">{t.detected}: <span className="text-rose-300 font-bold">{editionId || 'Scanning...'}</span></p>
              <div className="w-1 h-1 bg-slate-700 rounded-full"></div>
              <p className="text-[10px] text-slate-500 uppercase">Version: <span className="text-emerald-400 font-bold">{winVersion || 'Scanning...'}</span></p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={fetchServices}
              disabled={isLoadingServices || isExecuting}
              title={lang === 'KO' ? '서비스 목록 전체 새로고침' : 'Refresh services list'}
              className="p-3 bg-white/5 hover:bg-white/10 rounded-xl transition-all active:scale-95 border border-white/5"
            >
              <SYSTEM_ICONS.Refresh className={`w-4 h-4 text-slate-400 ${isLoadingServices ? 'animate-spin' : ''}`} />
            </button>
            <button 
              onClick={() => runSystemAction('open-admin-tools', undefined, 'Open Admin Tools')} 
              disabled={isExecuting}
              className={`px-5 py-3 bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black uppercase rounded-xl shadow-lg transition-all active:scale-95 flex items-center gap-2 ${isExecuting ? 'opacity-50 cursor-wait' : ''}`}
            >
              <SYSTEM_ICONS.Settings className="w-4 h-4" />
              {t.services.openAdminTools}
            </button>
          </div>
        </div>

        {/* Smart Recovery Card */}
        <div 
          className="mb-8 p-5 bg-emerald-950/20 border border-emerald-500/30 rounded-2xl flex items-center justify-between gap-6 shadow-xl group/smart hover:bg-emerald-950/30 transition-colors"
          data-tooltip-title={t.services.smartRecovery}
          data-tooltip-desc={t.services.smartRecoveryDesc}
        >
          <div className="flex items-center gap-4">
            <div className="p-3.5 bg-emerald-600 rounded-2xl shadow-lg shadow-emerald-600/30 group-hover/smart:scale-110 transition-transform">
              <SYSTEM_ICONS.Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-[12px] font-black text-white uppercase tracking-widest">{t.services.smartRecovery}</h4>
                <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[8px] font-mono font-bold rounded-md uppercase">
                  WIN 11 26H1 / 25H2 / 24H2
                </span>
              </div>
              <span className="text-[10px] text-emerald-400 font-mono font-bold">AUTOMATED INTELLIGENT RESTORE</span>
            </div>
          </div>
          <button 
            onClick={async () => (await WinpeDialog.confirm(t.confirmFull)) && runSystemAction('smart-service-recovery', { cmds: smartCmds }, "Smart Service Recovery", false, true)}
            disabled={isExecuting}
            data-tooltip-title={t.services.smartRecovery}
            data-tooltip-desc={t.services.smartRecoveryDesc}
            className={`px-8 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black uppercase rounded-xl transition-all shadow-xl active:scale-95 group-hover/smart:shadow-emerald-500/20 ${isExecuting ? 'opacity-50 cursor-wait' : ''}`}
          >
            {isExecuting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> : t.apply}
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
          {Object.entries(EDITION_PROFILES).map(([id, p]) => {
            const isMatch = editionId === id || (id === 'Professional' && editionId?.includes('Pro'));
            const profileDesc = lang === 'KO' ? `${p.label} 전용 최적 서비스 프로파일 및 보안 구성 적용` : `Applies optimized service and security profile for ${p.label}`;
            return (
              <div 
                key={id} 
                className={`group flex flex-col border border-white/5 rounded-3xl overflow-hidden transition-all duration-300 ${!isMatch ? 'opacity-30 grayscale-[50%] scale-[0.98]' : 'ring-2 ring-rose-500/50 shadow-2xl scale-100 hover:scale-[1.02]'}`}
                data-tooltip-title={`${p.label} Profile`}
                data-tooltip-desc={profileDesc}
              >
                <div className={`p-4 bg-gradient-to-br ${p.color} text-center font-black text-white uppercase text-[12px] tracking-widest shadow-inner`}>
                  {p.label}
                </div>
                <div className="p-4 bg-slate-800/40 flex-1 flex flex-col justify-center">
                   <button 
                    disabled={!isMatch || isExecuting} 
                    onClick={async () => (await WinpeDialog.confirm(t.confirmFull)) && runSystemAction('apply-edition-profile', { cmds: p.cmds }, `Apply ${p.label} Profile`, false, true)} 
                    data-tooltip-title={`${p.label} Profile`}
                    data-tooltip-desc={profileDesc}
                    className={`w-full py-3 text-[10px] font-black uppercase rounded-xl transition-all ${isMatch ? 'bg-white/5 hover:bg-rose-600 text-white shadow-lg active:scale-95' : 'bg-slate-900/50 text-slate-700 cursor-not-allowed'} ${isExecuting ? 'opacity-50 cursor-wait' : ''}`}
                  >
                    {isExecuting && isMatch ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto"></div> : (isMatch ? t.apply : t.mismatch)}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Windows 11 23H2 / 24H2 / 25H2 / 26H1 Smart Presets */}
      <div className="bg-slate-900/40 border border-white/5 rounded-3xl p-8 shadow-2xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
          <div>
            <h3 className="text-[11px] font-black text-emerald-400 uppercase italic tracking-widest leading-none mb-1">
              {lang === 'KO' ? 'Windows 11 23H2 / 24H2 / 25H2 / 26H1 스마트 서비스 프리셋' : 'Windows 11 23H2 / 24H2 / 25H2 / 26H1 Smart Service Presets'}
            </h3>
            <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">
              {lang === 'KO' ? '차세대 실리콘 26H1, AI, 게이밍 DirectStorage, 모바일 연동 및 핵심 보안 원클릭 최적화' : 'One-click Optimization for 26H1 Next-Gen Silicon, AI, DirectStorage, Phone Link & Security'}
            </p>
          </div>
          <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[9px] font-mono font-bold rounded-lg uppercase tracking-wider">
            WIN 11 26H1 READY
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {win11Presets.map((preset, pIdx) => {
            const Icon = preset.icon;
            
            // Format tooltip text for native browser tooltip
            const tooltipContent = [
              `[${preset.title}]`,
              preset.desc,
              '',
              lang === 'KO' ? '■ 실제 적용되는 서비스 및 동작 목록:' : '■ Target Services & Actions:',
              ...preset.actions.map((act, idx) => 
                ` ${idx + 1}. ${act.service} ➔ [${act.startup}${act.isStart ? ' + 즉시 시작' : ''}] : ${act.desc}`
              )
            ].join('\n');

            // Responsive tooltip alignment to prevent edge clipping
            const tooltipAlignClass = pIdx === 0 
              ? 'xl:left-0 xl:translate-x-0 xl:origin-bottom-left' 
              : pIdx === win11Presets.length - 1 
                ? 'xl:right-0 xl:left-auto xl:translate-x-0 xl:origin-bottom-right' 
                : 'xl:left-1/2 xl:-translate-x-1/2 xl:origin-bottom';

            return (
              <div 
                key={preset.id}
                title={tooltipContent}
                className={`group relative p-4 bg-gradient-to-br ${preset.color} border rounded-2xl flex flex-col justify-between transition-all duration-300 hover:scale-[1.02] shadow-xl min-h-[110px]`}
              >
                {/* Title Only Header (Content accessible via hover tooltip) */}
                <div className="flex items-start gap-2.5 mb-3">
                  <div className="p-2 bg-white/10 rounded-xl shrink-0 mt-0.5">
                    <Icon className="w-4 h-4 text-white" />
                  </div>
                  <h4 className="text-[11px] font-black text-white leading-snug">{preset.title}</h4>
                </div>

                {/* Floating Rich Tooltip on Hover */}
                <div className={`absolute bottom-[105%] left-1/2 -translate-x-1/2 ${tooltipAlignClass} w-80 bg-slate-950/95 border border-white/20 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.95)] backdrop-blur-2xl p-4 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-200 z-50 scale-95 group-hover:scale-100 origin-bottom`}>
                  {/* Tooltip Header */}
                  <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-white/10">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 bg-white/10 rounded-lg">
                        <Icon className="w-3.5 h-3.5 text-white" />
                      </div>
                      <span className="text-[11px] font-black text-white leading-tight">
                        {preset.title}
                      </span>
                    </div>
                    <span className="text-[9px] font-mono text-emerald-400 font-bold shrink-0">{preset.actions.length}개</span>
                  </div>

                  {/* Preset Description */}
                  <div className="p-2.5 bg-white/5 border border-white/10 rounded-xl mb-2.5">
                    <div className="text-[8px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                      {lang === 'KO' ? '프리셋 상세 설명' : 'Preset Description'}
                    </div>
                    <p className="text-[9px] text-slate-200 font-medium leading-relaxed">
                      {preset.desc}
                    </p>
                  </div>

                  {/* Executed Services List */}
                  <div className="flex items-center justify-between mb-1.5 px-0.5">
                    <span className="text-[8px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                      {lang === 'KO' ? '실제 동작 서비스 목록' : 'Executed Services List'}
                    </span>
                    <span className="text-[8px] font-mono text-indigo-300">
                      {lang === 'KO' ? '시작 모드 & 동작' : 'Startup & Action'}
                    </span>
                  </div>

                  <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                    {preset.actions.map((act) => (
                      <div key={act.service} className="p-1.5 bg-slate-900/90 border border-white/5 rounded-lg text-left">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className="text-[9px] font-mono font-black text-indigo-300">{act.service}</span>
                          <div className="flex items-center gap-1">
                            <span className={`text-[7px] font-mono px-1 py-0.2 rounded font-bold uppercase ${
                              act.startup.includes('Auto') ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                            }`}>
                              {act.startup}
                            </span>
                            {act.isStart && (
                              <span className="text-[7px] font-mono px-1 py-0.2 rounded font-bold bg-cyan-500/20 text-cyan-300 uppercase">
                                START
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-[8px] text-slate-400 leading-tight">{act.desc}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[8px] text-slate-500 font-mono">
                    <span>💡 {lang === 'KO' ? '원클릭 최적화 적용' : 'One-click apply'}</span>
                    <span 
                      className="text-indigo-400 hover:text-indigo-300 underline cursor-pointer" 
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectingPreset(preset);
                      }}
                    >
                      {lang === 'KO' ? '전체 명령 보기' : 'View Commands'}
                    </span>
                  </div>
                </div>

                {/* Card Action Controls */}
                <div className="flex gap-2 items-center mt-auto pt-2">
                  <button
                    type="button"
                    onClick={() => setInspectingPreset(preset)}
                    title={lang === 'KO' ? '동작 서비스 목록 및 파워쉘 명령 상세 보기' : 'View service list and PowerShell script'}
                    className="p-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl transition-all active:scale-95 border border-white/10 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <SYSTEM_ICONS.List className="w-3.5 h-3.5" />
                  </button>
                  <button
                    disabled={isExecuting}
                    onClick={async () => (await WinpeDialog.confirm(t.confirmFull)) && runSystemAction('smart-service-recovery', { cmds: preset.cmds }, preset.title, false, true)}
                    className={`flex-1 py-2.5 ${preset.btnColor} text-white text-[10px] font-black uppercase rounded-xl transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer`}
                  >
                    {isExecuting ? <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto"></div> : t.apply}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Preset Details Modal */}
      {inspectingPreset && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-white/15 rounded-3xl p-6 md:p-8 max-w-2xl w-full shadow-2xl relative flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 rounded-2xl">
                  {React.createElement(inspectingPreset.icon, { className: "w-6 h-6" })}
                </div>
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wider">{inspectingPreset.title}</h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">{inspectingPreset.desc}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectingPreset(null)}
                className="p-2 text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
              >
                <SYSTEM_ICONS.Close className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar my-4 space-y-4 pr-1">
              <div>
                <h4 className="text-[11px] font-black text-emerald-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                  <SYSTEM_ICONS.Check className="w-3.5 h-3.5 text-emerald-400" />
                  {lang === 'KO' ? '실제 동작 대상 서비스 상세 목록' : 'Detailed Target Services List'} ({inspectingPreset.actions.length})
                </h4>
                <div className="grid grid-cols-1 gap-2">
                  {inspectingPreset.actions.map((act: any, idx: number) => (
                    <div key={act.service} className="p-3 bg-slate-800/60 border border-white/5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <span className="text-[9px] font-mono text-slate-500 mt-0.5">{idx + 1}.</span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-mono font-black text-indigo-300">{act.service}</span>
                            <span className={`text-[8px] font-mono px-1.5 py-0.5 rounded font-bold uppercase ${
                              act.startup.includes('Auto') ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            }`}>
                              {act.startup}
                            </span>
                            {act.isStart && (
                              <span className="text-[8px] font-mono px-1.5 py-0.5 rounded font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 uppercase">
                                START
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5">{act.desc}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="text-[11px] font-black text-indigo-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                  <SYSTEM_ICONS.Terminal className="w-3.5 h-3.5 text-indigo-400" />
                  {lang === 'KO' ? '실행될 PowerShell 스크립트' : 'PowerShell Script to Execute'}
                </h4>
                <div className="p-3 bg-black/60 border border-white/10 rounded-xl font-mono text-[9px] text-slate-300 overflow-x-auto custom-scrollbar space-y-1">
                  {inspectingPreset.cmds.map((cmd: string, cIdx: number) => (
                    <div key={cIdx} className="text-emerald-400/90 whitespace-pre">{cmd}</div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setInspectingPreset(null)}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-black uppercase rounded-xl transition-all cursor-pointer"
              >
                {lang === 'KO' ? '닫기' : 'Close'}
              </button>
              <button
                type="button"
                disabled={isExecuting}
                onClick={async () => {
                  const target = inspectingPreset;
                  setInspectingPreset(null);
                  if (await WinpeDialog.confirm(t.confirmFull)) {
                    runSystemAction('smart-service-recovery', { cmds: target.cmds }, target.title, false, true);
                  }
                }}
                className={`px-5 py-2.5 ${inspectingPreset.btnColor} text-white text-[10px] font-black uppercase rounded-xl transition-all shadow-lg active:scale-95 disabled:opacity-50 cursor-pointer`}
              >
                {isExecuting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto"></div> : (lang === 'KO' ? '지금 즉시 적용' : 'Apply Now')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Advanced Service Explorer */}
      <div className="bg-slate-900/40 border border-white/5 rounded-3xl p-8 shadow-2xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
          <div>
            <h3 className="text-[11px] font-black text-indigo-400 uppercase italic tracking-widest leading-none mb-1">Service Intelligence Console</h3>
            <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">{lang === 'KO' ? '시스템 서비스 실시간 제어 & 시작 유형 관리' : 'Real-time System Service & Startup Type Management'}</p>
          </div>
          
          {/* Status Metric Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-1.5 bg-indigo-950/30 border border-indigo-500/20 rounded-xl flex items-center gap-2">
              <span className="text-[10px] text-slate-400 uppercase font-bold">{lang === 'KO' ? '전체' : 'Total'}:</span>
              <span className="text-[11px] text-indigo-400 font-mono font-black">{stats.total}</span>
            </div>
            <div className="px-3 py-1.5 bg-emerald-950/30 border border-emerald-500/20 rounded-xl flex items-center gap-2">
              <span className="text-[10px] text-slate-400 uppercase font-bold">{lang === 'KO' ? '실행 중' : 'Running'}:</span>
              <span className="text-[11px] text-emerald-400 font-mono font-black">{stats.running}</span>
            </div>
            <div className="px-3 py-1.5 bg-rose-950/30 border border-rose-500/20 rounded-xl flex items-center gap-2">
              <span className="text-[10px] text-slate-400 uppercase font-bold">{lang === 'KO' ? '중지됨' : 'Stopped'}:</span>
              <span className="text-[11px] text-rose-400 font-mono font-black">{stats.stopped}</span>
            </div>
          </div>
        </div>

        {/* Filters & Search Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(categoryLabels) as ServiceCategory[]).map((catKey) => {
              const isActive = category === catKey;
              return (
                <button
                  key={catKey}
                  onClick={() => setCategory(catKey)}
                  className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 border border-white/5'
                  }`}
                >
                  {categoryLabels[catKey][lang.toLowerCase() as 'ko' | 'en']}
                </button>
              );
            })}
          </div>

          {/* Search and State Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <SYSTEM_ICONS.Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
              <input 
                type="text" 
                placeholder={lang === 'KO' ? '서비스 명칭 또는 키워드 검색...' : 'Search service name or keyword...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-white/5 border border-white/5 rounded-xl pl-9 pr-4 py-2 text-[11px] text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50 w-full sm:w-56 transition-all"
              />
            </div>
            <div className="flex items-center bg-white/5 rounded-xl border border-white/5 p-1">
              <button 
                onClick={() => setFilter('all')}
                className={`px-2.5 py-1 text-[9px] font-black uppercase rounded-lg transition-all ${filter === 'all' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-300'}`}
              >
                ALL
              </button>
              <button 
                onClick={() => setFilter('running')}
                className={`px-2.5 py-1 text-[9px] font-black uppercase rounded-lg transition-all ${filter === 'running' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-300'}`}
              >
                RUN
              </button>
              <button 
                onClick={() => setFilter('stopped')}
                className={`px-2.5 py-1 text-[9px] font-black uppercase rounded-lg transition-all ${filter === 'stopped' ? 'bg-rose-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-300'}`}
              >
                STP
              </button>
              <button 
                onClick={() => setFilter('auto')}
                className={`px-2.5 py-1 text-[9px] font-black uppercase rounded-lg transition-all ${filter === 'auto' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-300'}`}
              >
                AUTO
              </button>
              <button 
                onClick={() => setFilter('disabled')}
                className={`px-2.5 py-1 text-[9px] font-black uppercase rounded-lg transition-all ${filter === 'disabled' ? 'bg-amber-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-300'}`}
              >
                DIS
              </button>
            </div>
          </div>
        </div>

        <div className="bg-slate-950/40 rounded-2xl border border-white/5 overflow-hidden">
          <div className="max-h-[540px] overflow-y-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-900 z-10">
                <tr className="border-b border-white/5">
                  <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">{lang === 'KO' ? '서비스 명칭' : 'Service Display Name'}</th>
                  <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest w-24 text-center">Status</th>
                  <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest w-36 text-center">Start Type</th>
                  <th className="px-6 py-4 text-[10px] font-black text-slate-500 uppercase tracking-widest w-52 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {isLoadingServices ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className="border-b border-white/5 animate-pulse">
                      <td className="px-6 py-4"><div className="h-3 w-48 bg-white/5 rounded" /></td>
                      <td className="px-6 py-4"><div className="h-4 w-16 bg-white/5 rounded-full mx-auto" /></td>
                      <td className="px-6 py-4"><div className="h-3 w-20 bg-white/5 rounded mx-auto" /></td>
                      <td className="px-6 py-4"><div className="h-8 w-36 bg-white/5 rounded-lg ml-auto" /></td>
                    </tr>
                  ))
                ) : filteredServices.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-20 text-center text-[10px] text-slate-500 uppercase font-black tracking-widest">
                      {lang === 'KO' ? '일치하는 서비스가 없습니다' : 'No matching services found'}
                    </td>
                  </tr>
                ) : (
                  filteredServices.map((svc) => {
                    const isRunning = svc.Status === 4 || String(svc.Status).toLowerCase() === 'running';
                    const isBusy = busyService === svc.Name || isExecuting;
                    const startTypeStr = String(svc.StartType || 'Automatic');
                    const resolved = resolveServiceDisplayName(svc.Name, svc.DisplayName, lang);
                    
                    return (
                      <tr key={svc.Name} className="border-b border-white/5 hover:bg-white/5 transition-colors group/row">
                        <td className="px-6 py-3.5">
                          <p className="text-[11px] font-bold text-white leading-none mb-1 group-hover/row:text-indigo-400 transition-colors">
                            {resolved.displayName}
                          </p>
                          <div className="flex items-center gap-1.5">
                            <p className="text-[9px] text-slate-500 uppercase font-mono">{svc.Name}</p>
                            {resolved.isCorruptedFixed && (
                              <span className="text-[7px] font-mono px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-bold uppercase" title="Corrupted or unresolved DLL resource path normalized">
                                {lang === 'KO' ? '복원됨' : 'AUTO-HEALED'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-3.5 text-center">
                          <span className={`px-2.5 py-1 rounded-full text-[8px] font-black uppercase tracking-tighter shadow-sm border inline-block ${
                            isRunning ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border-rose-500/20 opacity-60'
                          }`}>
                            {isRunning ? 'Running' : 'Stopped'}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-center">
                          <select
                            value={startTypeStr.includes('Auto') ? 'Automatic' : startTypeStr.includes('Manual') ? 'Manual' : 'Disabled'}
                            onChange={(e) => handleServiceAction(svc.Name, 'set-starttype', resolved.displayName, { startType: e.target.value })}
                            disabled={isBusy}
                            className="bg-slate-900 border border-white/10 text-slate-300 text-[10px] font-mono font-bold rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500/50 cursor-pointer disabled:opacity-50"
                          >
                            <option value="Automatic">Automatic</option>
                            <option value="Manual">Manual</option>
                            <option value="Disabled">Disabled</option>
                          </select>
                        </td>
                        <td className="px-6 py-3.5">
                          <div className="flex items-center justify-end gap-2">
                            {isRunning ? (
                              <button 
                                onClick={() => handleServiceAction(svc.Name, 'stop', resolved.displayName)}
                                disabled={isBusy}
                                className="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white text-[9px] font-black uppercase rounded-lg border border-rose-500/20 transition-all active:scale-95 disabled:opacity-50"
                              >
                                STOP
                              </button>
                            ) : (
                              <button 
                                onClick={() => handleServiceAction(svc.Name, 'start', resolved.displayName)}
                                disabled={isBusy}
                                className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-500 hover:text-white text-[9px] font-black uppercase rounded-lg border border-emerald-500/20 transition-all active:scale-95 disabled:opacity-50"
                              >
                                START
                              </button>
                            )}
                            <button 
                              onClick={() => handleServiceAction(svc.Name, 'restart', resolved.displayName)}
                              disabled={isBusy}
                              className="p-1.5 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white rounded-lg border border-white/5 transition-all disabled:opacity-50"
                              title={lang === 'KO' ? '서비스 재시작' : 'Restart Service'}
                            >
                              <SYSTEM_ICONS.Refresh className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <div className="px-6 py-3 bg-slate-900 border-t border-white/5 flex items-center justify-between">
            <p className="text-[9px] text-slate-400 font-black uppercase tracking-widest">
              {lang === 'KO' 
                ? `${filteredServices.length}개 서비스 표시 중 (전체 ${services.length}개)` 
                : `Showing ${filteredServices.length} of ${services.length} Services`}
            </p>
            <p className="text-[9px] text-slate-500 font-mono font-bold">{new Date().toLocaleTimeString()}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ServicesTab;
