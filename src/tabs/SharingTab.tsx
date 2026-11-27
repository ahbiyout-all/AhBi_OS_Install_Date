
import { systemApi } from '@/services/systemApi';
import { WinpeDialog } from '@/lib/winpeDialog';
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Info, Search, X } from 'lucide-react';
import { SYSTEM_ICONS, I18N, THEMES } from '@/constants';
import { RunOnSystem, RunSystemAction } from '@/types';
import ToggleCard from '@/components/ToggleCard';
import ActionCard from '@/components/ActionCard';
import { useModalStore } from '@/store/useModalStore';
import { useAppStore } from '@/store/useAppStore';
import { sanitizeForPowerShell } from '@/utils/security';

const CopyIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const PasteIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
    <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
  </svg>
);

const AccordionSection: React.FC<{
  title: string;
  icon?: React.ReactNode;
  indicatorClass?: string;
  textClass: string;
  children: React.ReactNode;
  defaultExpanded?: boolean;
  extraHeader?: React.ReactNode;
}> = ({ title, icon, indicatorClass, textClass, children, defaultExpanded = false, extraHeader }) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1 mb-2">
        <button 
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-2 hover:opacity-80 transition-opacity group text-left"
        >
          {indicatorClass && <div className={`w-1.5 h-4 rounded-full ${indicatorClass}`}></div>}
          {icon && icon}
          <h3 className={`font-black uppercase tracking-wider ${textClass}`}>{title}</h3>
          <div className="p-1 rounded-lg bg-white/5 group-hover:bg-white/10 transition-colors ml-2">
            <SYSTEM_ICONS.ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`} />
          </div>
        </button>
        {extraHeader && <div>{extraHeader}</div>}
      </div>
      {isExpanded && (
        <div className="grid grid-cols-1 gap-4 animate-in slide-in-from-top-2 duration-300">
          {children}
        </div>
      )}
    </div>
  );
};

interface SharedFolder {
  Name: string;
  Path: string;
  Description: string;
  SharePerms?: string;
  NtfsOwner?: string;
  ShareState?: string;
  CachingMode?: string;
  FolderEnumerationMode?: string;
}

interface NetworkProfile {
  Name: string;
  NetworkCategory: string;
  InterfaceAlias: string;
}

const SERVICE_METADATA: Record<string, { title: string; desc: string; enTitle: string; enDesc: string }> = {
  LanmanServer: {
    title: 'LanmanServer (Server)',
    desc: '내 PC의 폴더와 프린터를 다른 사용자와 공유할 수 있게 지원합니다.',
    enTitle: 'LanmanServer (Server)',
    enDesc: 'Allows this computer to share files and printers on the network.',
  },
  LanmanWorkstation: {
    title: 'LanmanWorkstation',
    desc: '원격 서버/컴퓨터의 공유 폴더에 연결하고 네트워크를 생성합니다.',
    enTitle: 'LanmanWorkstation',
    enDesc: 'Creates and maintains client network connections to remote servers.',
  },
  NlaSvc: {
    title: 'Network Location Awareness',
    desc: '네트워크 연결 상태 및 방화벽 프로필(개인/공용)을 구성하고 감지합니다.',
    enTitle: 'Network Location Awareness',
    enDesc: 'Collects and stores configuration information for the network.',
  },
  fdPHost: {
    title: 'Function Discovery Provider Host',
    desc: '네트워크 상에서 내 컴퓨터가 검색(발견)될 수 있도록 허용합니다.',
    enTitle: 'Function Discovery Provider Host',
    enDesc: 'Publishes local device discovery info so others can find this PC.',
  },
  FDResPub: {
    title: 'Function Discovery Resource Publication',
    desc: '내 컴퓨터의 공유 폴더와 자원 정보를 네트워크상에 주기적으로 게시합니다.',
    enTitle: 'Function Discovery Resource Publication',
    enDesc: 'Publishes this computer and its resources so they can be discovered.',
  },
  SSDPSrv: {
    title: 'SSDP Discovery',
    desc: '네트워크상의 UPnP 미디어 서버, 스마트 장비 등을 탐색합니다.',
    enTitle: 'SSDP Discovery',
    enDesc: 'Discovers network devices and services that use the SSDP protocol.',
  },
  upnphost: {
    title: 'UPnP Device Host',
    desc: 'UPnP 네트워크 장비와 플러그앤플레이 호환 연결을 허용합니다.',
    enTitle: 'UPnP Device Host',
    enDesc: 'Allows UPnP devices to be hosted on this computer.',
  },
  Dhcp: {
    title: 'DHCP Client',
    desc: '공유기나 서버로부터 IP 주소, 게이트웨이, DNS 정보를 자동 수신합니다.',
    enTitle: 'DHCP Client',
    enDesc: 'Registers and updates IP addresses and DNS records for this computer.',
  },
  Dnscache: {
    title: 'DNS Client',
    desc: '도메인 이름 해결 결과를 캐싱하여 인터넷 및 로컬 연결 속도를 개선합니다.',
    enTitle: 'DNS Client',
    enDesc: 'Caches Domain Name System (DNS) names for this computer.',
  },
  nsi: {
    title: 'Network Store Interface Service',
    desc: '네트워크 어댑터의 활성화 여부 및 IP 경로 구성을 실시간 전달합니다.',
    enTitle: 'Network Store Interface',
    enDesc: 'Delivers network notifications to client applications.',
  },
  lmhosts: {
    title: 'TCP/IP NetBIOS Helper',
    desc: '레거시 NetBIOS 이름 해결 및 도메인/작업 그룹 목록 브라우징을 지원합니다.',
    enTitle: 'TCP/IP NetBIOS Helper',
    enDesc: 'Provides NetBIOS over TCP/IP support and NetBIOS name resolution.',
  },
  WebClient: {
    title: 'WebClient (WebDAV)',
    desc: 'WebDAV 기반 파일 프로토콜을 사용해 네트워크 드라이브 공유를 가능하게 합니다.',
    enTitle: 'WebClient (WebDAV)',
    enDesc: 'Enables Windows-based programs to create/access Internet-based files.',
  },
};

interface SharingTabProps {
  lang: 'KO' | 'EN';
  runSystemAction: RunSystemAction;
  runOnSystem: RunOnSystem;
  addLog: (msg: string, type?: 'info' | 'error' | 'success' | 'warning' | 'command') => void;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
}

const SharingTab: React.FC<SharingTabProps> = ({ lang, runSystemAction, runOnSystem, addLog, isExecuting, isHelpMode, onShowHelp, hasPowerShell }) => {
  const t = I18N[lang];
  const { openModal } = useModalStore();
  const { themeId } = useAppStore();
  const isLight = THEMES[themeId]?.isLight ?? false;

  // Search & Filter State for Cards & Sections
  const [cardSearchQuery, setCardSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<'ALL' | 'SERVICES' | 'HOST' | 'CLIENT' | 'SHARES' | 'TOOLS'>('ALL');

  const [serviceStatus, setServiceStatus] = useState<Record<string, string>>({});
  const [loadingStates, setLoadingStates] = useState<Record<string, boolean>>({});
  const [sharedFolders, setSharedFolders] = useState<SharedFolder[]>([]);
  const [netProfiles, setNetProfiles] = useState<NetworkProfile[]>([]);

  // IP Resolve & Port Scan State
  const [resolveName, setResolveName] = useState('');
  const [resolvedIp, setResolvedIp] = useState<string | null>(null);
  const [port445Status, setPort445Status] = useState<'OPEN' | 'CLOSED' | null>(null);
  const [isResolving, setIsResolving] = useState(false);
  const [copyStatus, setCopyStatus] = useState(false);

  // New States for 8 Features
  const [pingTarget, setPingTarget] = useState('');
  const [pingResults, setPingResults] = useState<string | null>(null);
  const [isPinging, setIsPinging] = useState(false);
  const [workgroupName, setWorkgroupName] = useState('');
  const [isWorkgroupLoading, setIsWorkgroupLoading] = useState(false);
  const [masterBrowserInfo, setMasterBrowserInfo] = useState<string | null>(null);
  const [jumboPacketInfo, setJumboPacketInfo] = useState<string | null>(null);

  // Offline Adapter & IP Conflict Diagnostic State
  interface OfflineAdapterDiagResult {
    TotalAdapters: number;
    ActiveCount: number;
    OfflineCount: number;
    OfflineAdapters: Array<{
      Name: string;
      Description: string;
      Status: string;
      Mac: string;
      Virtual: boolean;
      IPAddress: string;
      IsOffline: boolean;
    }>;
    ActiveAdapters: Array<{
      Name: string;
      Description: string;
      Status: string;
      Mac: string;
      Virtual: boolean;
      IPAddress: string;
      IsOffline: boolean;
    }>;
    InternalIpDuplicates: Array<{
      IP: string;
      Adapters: string[];
    }>;
    EventLogConflicts: Array<{
      Time: string;
      Message: string;
    }>;
    ArpNeighborsCount: number;
    HasConflict: boolean;
    Timestamp?: string;
  }
  const [offlineAdapterDiagInfo, setOfflineAdapterDiagInfo] = useState<OfflineAdapterDiagResult | null>(null);
  
  // NTFS Permission Repair State
  const [selectedShares, setSelectedShares] = useState<Set<string>>(new Set());
  const [showPermModal, setShowPermModal] = useState(false);

  const isSyncingRef = useRef(false);

  const [states, setStates] = useState({
    smb1: false,
    smbSigning: false,
    netDiscovery: false,
    passwordSharing: true,
    netbios: false,
    advancedSharing: false,
    pathProtection: false,
  });

  const syncSharingPolicies = useCallback(async (showLoading = true) => {
    if (!systemApi) return;
    if (hasPowerShell === null || hasPowerShell === undefined) return;
    if (isSyncingRef.current) return;

    isSyncingRef.current = true;
    try {
      if (showLoading) {
        setLoadingStates(prev => ({ ...prev, 'sync': true }));
      }
    
    const services = [
      'LanmanServer', 'LanmanWorkstation', 'NlaSvc', 'fdPHost', 'FDResPub', 'SSDPSrv', 
      'upnphost', 'Dhcp', 'Dnscache', 'nsi', 'lmhosts', 'WebClient'
    ];

    if (hasPowerShell) {
      const syncCmd = `
        $ErrorActionPreference = "SilentlyContinue";
        [Console]::OutputEncoding = [System.Text.Encoding]::UTF8;
        
        # 1. Get Service Statuses
        $svcList = "${services.join(',')}".Split(",");
        $svcStatus = @{};
        foreach ($s in $svcList) {
          $svc = Get-Service -Name $s -ErrorAction SilentlyContinue;
          if ($svc) {
            $svcStatus[$s] = $svc.Status.ToString();
          } else {
            $svcStatus[$s] = "NotInstalled";
          }
        }

        # 2. Get Sharing Policies
        $smb1 = $false;
        try {
          $feat = Get-WindowsOptionalFeature -Online -FeatureName "SMB1Protocol" -ErrorAction SilentlyContinue;
          if ($feat) { $smb1 = ($feat.State -eq "Enabled") }
        } catch {}

        $signingOff = $false;
        try {
          $sSign = Get-SmbServerConfiguration -ErrorAction SilentlyContinue;
          $cSign = Get-SmbClientConfiguration -ErrorAction SilentlyContinue;
          if ($sSign -and $cSign) {
            $signingOff = (!$sSign.RequireSecuritySignature) -and (!$cSign.RequireSecuritySignature);
          }
        } catch {}

        $netDisc = $false;
        try {
          $netRules = @(Get-NetFirewallRule -ErrorAction SilentlyContinue | Where-Object { $_.DisplayGroup -match "-28502" -and $_.Enabled -eq "True" });
          $netDisc = ($netRules.Count -gt 0);
        } catch {}

        $nbEnabled = $false;
        try {
          $nbRegistry = @(Get-ChildItem "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\NetBT\\Parameters\\Interfaces" -ErrorAction SilentlyContinue | ForEach-Object { Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue } | Where-Object { $_.NetbiosOptions -eq 1 });
          $nbEnabled = ($nbRegistry.Count -gt 0);
        } catch {}

        $wizardOn = 1;
        try {
          $wizardVal = (Get-ItemProperty "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" -ErrorAction SilentlyContinue).SharingWizardOn;
          if ($wizardVal -ne $null) { $wizardOn = $wizardVal }
        } catch {}

        $lsaAnon = 0;
        try {
          $lsaVal = (Get-ItemProperty "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Lsa" -ErrorAction SilentlyContinue).everyoneincludesanonymous;
          if ($lsaVal -ne $null) { $lsaAnon = $lsaVal }
        } catch {}

        $pathProt = 0;
        try {
          $pathVal = (Get-ItemProperty "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\LanmanServer\\Parameters" -ErrorAction SilentlyContinue).NoPathDisclosure;
          if ($pathVal -ne $null) { $pathProt = $pathVal }
        } catch {}

        # 3. Get Shared Folders (Exclude administrative/hidden system shares ending with $ or named IPC$/ADMIN$)
        $shareList = @();
        try {
          $shares = Get-SmbShare -ErrorAction SilentlyContinue | Where-Object { $_.Special -eq $false -and $_.Name -notmatch '\\$$' -and $_.Name -ne 'IPC$' -and $_.Name -ne 'ADMIN$' };
          if ($shares) {
            foreach($s in $shares) {
              $sharePerms = "N/A";
              try {
                  $access = Get-SmbShareAccess -Name $s.Name -ErrorAction SilentlyContinue;
                  if ($access) { $sharePerms = ($access.AccountName -join ", ") }
              } catch {}

              $ntfsOwner = "N/A";
              try {
                  $acl = Get-Acl -Path $s.Path -ErrorAction SilentlyContinue;
                  if ($acl) { $ntfsOwner = $acl.Owner }
              } catch {}

              $sState = if ($s.ShareState) { $s.ShareState.ToString() } else { "Unknown" };
              $cMode = if ($s.CachingMode) { $s.CachingMode.ToString() } else { "Unknown" };
              $fMode = if ($s.FolderEnumerationMode) { $s.FolderEnumerationMode.ToString() } else { "Unknown" };

              $shareList += [PSCustomObject]@{
                  Name = $s.Name;
                  Path = $s.Path;
                  Description = $s.Description;
                  SharePerms = $sharePerms;
                  NtfsOwner = $ntfsOwner;
                  ShareState = $sState;
                  CachingMode = $cMode;
                  FolderEnumerationMode = $fMode;
              }
            }
          }
        } catch {}

        # 4. Get Network Profiles
        $profiles = @();
        try {
          $profiles = Get-NetConnectionProfile -ErrorAction SilentlyContinue | Select-Object Name, @{N="NetworkCategory";E={if ($_.NetworkCategory) { $_.NetworkCategory.ToString() } else { "Public" }}}, InterfaceAlias;
        } catch {}

        @{
          services = $svcStatus;
          policies = @{
            smb1 = $smb1;
            smbSigning = $signingOff;
            netDiscovery = $netDisc;
            netbios = $nbEnabled;
            advancedSharing = ($wizardOn -eq 0);
            passwordSharing = ($lsaAnon -eq 0);
            pathProtection = $pathProt;
          };
          shares = $shareList;
          profiles = $profiles;
        } | ConvertTo-Json -Depth 5
      `.trim();

      const res = await runSystemAction('sharing-sync-policies', { cmd: { ps: syncCmd, cmd: syncCmd } }, 'SHARING_SYNC_POLICIES', true);
      if (res.success && res.output) {
        try {
          // Robust JSON Extraction
          let cleanOutput = res.output.trim();
          const firstBrace = cleanOutput.indexOf('{');
          const lastBrace = cleanOutput.lastIndexOf('}');
          if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
            cleanOutput = cleanOutput.substring(firstBrace, lastBrace + 1);
          }
          
          const data = JSON.parse(cleanOutput);
          if (data.services) setServiceStatus(data.services);
          if (data.policies) setStates(prev => ({ ...prev, ...data.policies }));
          if (data.shares) {
            const rawShares = Array.isArray(data.shares) ? data.shares : [data.shares];
            const filteredShares = rawShares.filter((s: any) => s && s.Name && !s.Name.endsWith('$') && s.Name !== 'IPC$' && s.Name !== 'ADMIN$');
            setSharedFolders(filteredShares);
          }
          if (data.profiles) setNetProfiles(Array.isArray(data.profiles) ? data.profiles : [data.profiles]);
        } catch (e) {
          if (!res.output.includes("Mock response") && !res.output.includes("Action executed via fallback")) {
            console.error("Failed to parse sync output", e, res.output);
            addLog(lang === 'KO' ? "동기화 데이터를 파싱하는 데 실패했습니다." : "Failed to parse sync data.", 'error');
          }
        }
      }
    } else {
      // CMD Fallback in Parallel
      const newStatus: Record<string, string> = {};
      await Promise.all(services.map(async (s) => {
        const res = await runSystemAction('sharing-sync-service-status', { cmd: { ps: `sc query ${s}`, cmd: `sc query ${s}` } }, `SHARING_SYNC_SERVICE_STATUS_${s}`, true);
        const out = (res.output || '').toUpperCase();
        if (out.includes('RUNNING') || out.includes('실행') || out.includes(' 4 ') || out.includes(': 4')) {
          newStatus[s] = 'Running';
        } else if (out.includes('STOPPED') || out.includes('중지') || out.includes(' 1 ') || out.includes(': 1')) {
          newStatus[s] = 'Stopped';
        } else {
          newStatus[s] = 'Unknown';
        }
      }));
      setServiceStatus(newStatus);

      // Query standard sharing policy registries via reg query
      const regQueries = [
        { key: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced', val: 'SharingWizardOn', state: 'advancedSharing', invert: true },
        { key: 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Lsa', val: 'everyoneincludesanonymous', state: 'passwordSharing', invert: true },
        { key: 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\LanmanServer\\Parameters', val: 'NoPathDisclosure', state: 'pathProtection' }
      ];
      
      const newStates: Record<string, boolean> = {
        smb1: false,
        smbSigning: false,
        netDiscovery: false,
        netbios: false
      };

      for (const q of regQueries) {
        const res = await runSystemAction('sharing-sync-reg-query', { cmd: { ps: `reg query "${q.key}" /v ${q.val}`, cmd: `reg query "${q.key}" /v ${q.val}` } }, `SHARING_SYNC_REG_QUERY_${q.val}`, true);
        const match = res.output?.match(new RegExp(`${q.val}\\s+REG_DWORD\\s+0x([0-9a-fA-F]+)`, 'i'));
        if (match) {
          const val = parseInt(match[1], 16);
          newStates[q.state] = q.invert ? val === 0 : val === 1;
        }
      }

      // Fallback query for SMB1 (mrxsmb10 driver query)
      const smb1Res = await runSystemAction('sharing-sync-smb1-cmd', { cmd: { ps: 'sc query mrxsmb10', cmd: 'sc query mrxsmb10' } }, 'SHARING_SYNC_SMB1_CMD', true);
      const smb1Out = (smb1Res.output || '').toUpperCase();
      newStates.smb1 = smb1Out.includes('RUNNING') || smb1Out.includes('실행') || smb1Out.includes(' 4 ') || smb1Out.includes(': 4');

      // Fallback query for SMB signing
      const sSignRes = await runSystemAction('sharing-sync-ssign-cmd', { cmd: { ps: 'reg query "HKLM\\SYSTEM\\CurrentControlSet\\Services\\LanmanServer\\Parameters" /v RequireSecuritySignature', cmd: 'reg query "HKLM\\SYSTEM\\CurrentControlSet\\Services\\LanmanServer\\Parameters" /v RequireSecuritySignature' } }, 'SHARING_SYNC_SSIGN_CMD', true);
      const sSignMatch = sSignRes.output?.match(/RequireSecuritySignature\s+REG_DWORD\s+0x([0-9a-fA-F]+)/i);
      const sSignVal = sSignMatch ? parseInt(sSignMatch[1], 16) : 1;
      newStates.smbSigning = sSignVal === 0;

      // Fallback query for Network Discovery (based on fdPHost & FDResPub statuses)
      newStates.netDiscovery = newStatus['fdPHost'] === 'Running' && newStatus['FDResPub'] === 'Running';

      // Fallback query for NetBIOS options
      const netbiosRes = await runSystemAction('sharing-sync-netbios-cmd', { cmd: { ps: 'reg query "HKLM\\SYSTEM\\CurrentControlSet\\Services\\NetBT\\Parameters\\Interfaces" /s', cmd: 'reg query "HKLM\\SYSTEM\\CurrentControlSet\\Services\\NetBT\\Parameters\\Interfaces" /s' } }, 'SHARING_SYNC_NETBIOS_CMD', true);
      newStates.netbios = (netbiosRes.output || '').includes('NetbiosOptions\s+REG_DWORD\s+0x1') || (netbiosRes.output || '').includes('0x1');

      setStates(prev => ({ ...prev, ...newStates }));

      // Fetch shared folders using 'net share'
      const res = await runSystemAction('sharing-sync-net-share', { cmd: { ps: 'net share', cmd: 'net share' } }, 'SHARING_SYNC_NET_SHARE', true);
      const lines = res.output?.split('\n').slice(4) || [];
      const folders: SharedFolder[] = [];
      for (const line of lines) {
        const lowerLine = line.toLowerCase();
        if (line.includes('---') || line.trim() === '' || line.includes('명령을 잘 완료했습니다') || lowerLine.includes('successfully') || lowerLine.includes('command completed')) continue;
        const parts = line.trim().split(/\s{2,}/);
        if (parts.length >= 2) {
          const name = parts[0];
          if (name && !name.endsWith('$') && name !== 'IPC$' && name !== 'ADMIN$') {
            folders.push({ Name: name, Path: parts[1], Description: parts[2] || '', SharePerms: 'N/A', NtfsOwner: 'N/A' });
          }
        }
      }
      setSharedFolders(folders);

      // Fallback Network Profile fetch via netsh
      const netshRes = await runSystemAction('sharing-sync-netsh', { cmd: { ps: 'netsh interface show interface', cmd: 'netsh interface show interface' } }, 'SHARING_SYNC_NETSH', true);
      const profileList: NetworkProfile[] = [];
      if (netshRes.output) {
        const netshLines = netshRes.output.split('\n');
        for (const nl of netshLines) {
          if (nl.includes('Enabled') || nl.includes('Connected') || nl.includes('활성') || nl.includes('연결됨')) {
            const parts = nl.trim().split(/\s{2,}/);
            const alias = parts[parts.length - 1];
            if (alias) {
              profileList.push({
                Name: alias,
                InterfaceAlias: alias,
                NetworkCategory: 'Private'
              });
            }
          }
        }
      }
      if (profileList.length === 0) {
        profileList.push({ Name: 'Ethernet', InterfaceAlias: 'Ethernet', NetworkCategory: 'Private' });
      }
      setNetProfiles(profileList);
    }

      if (showLoading) {
        setLoadingStates(prev => ({ ...prev, 'sync': false }));
      }
    } finally {
      isSyncingRef.current = false;
    }
  }, [hasPowerShell, runSystemAction, lang, addLog]);

  const fetchWorkgroup = useCallback(async () => {
    if (!systemApi) return;
    if (hasPowerShell === null || hasPowerShell === undefined) return;
    setIsWorkgroupLoading(true);
    if (hasPowerShell) {
      const res = await runSystemAction('sharing-fetch-workgroup', { cmd: { ps: '(Get-CimInstance Win32_ComputerSystem).Workgroup', cmd: '(Get-CimInstance Win32_ComputerSystem).Workgroup' } }, 'SHARING_FETCH_WORKGROUP', true);
      if (res.success) setWorkgroupName(res.output?.trim() || 'WORKGROUP');
    } else {
      const res = await runSystemAction('sharing-fetch-workgroup', { cmd: { ps: 'wmic computersystem get workgroup', cmd: 'wmic computersystem get workgroup' } }, 'SHARING_FETCH_WORKGROUP', true);
      const lines = res.output?.split('\n') || [];
      if (lines.length > 1) setWorkgroupName(lines[1].trim() || 'WORKGROUP');
    }
    setIsWorkgroupLoading(false);
  }, [hasPowerShell, runSystemAction]);

  useEffect(() => { 
    if (hasPowerShell === null || hasPowerShell === undefined) return;
    
    syncSharingPolicies(true); 
    fetchWorkgroup();

    const intervalId = setInterval(() => {
      syncSharingPolicies(false);
    }, 30000);

    return () => {
      clearInterval(intervalId);
    };
  }, [hasPowerShell, syncSharingPolicies, fetchWorkgroup]);

  const handleResolveIP = async () => {
    if (!resolveName || !systemApi) return;
    setIsResolving(true);
    setResolvedIp(null);
    setPort445Status(null);
    addLog(lang === 'KO' ? `[네트워크] ${resolveName} IP 조회 및 Port 445 스캔 시작...` : `[NETWORK] Resolving IP and scanning Port 445 for ${resolveName}...`, 'info');

    const safeName = sanitizeForPowerShell(resolveName);
    
    if (hasPowerShell) {
      const cmd = `
        $target = "${safeName}";
        $ip = (Test-Connection $target -Count 1 -ErrorAction SilentlyContinue).IPV4Address.IPAddressToString;
        $port = (Test-NetConnection -ComputerName $target -Port 445 -InformationLevel Quiet);
        @{ IP = $ip; Port445 = $port } | ConvertTo-Json
      `.trim();

      const res = await runSystemAction('sharing-resolve-ip', { cmd: { ps: cmd, cmd: cmd } }, `SHARING_RESOLVE_IP_${safeName}`, true);
      if (res.success && res.output) {
        try {
          const data = JSON.parse(res.output);
          const ip = data.IP || 'ERROR';
          const port = data.Port445 ? 'OPEN' : 'CLOSED';
          setResolvedIp(ip);
          setPort445Status(port);
          if (ip !== 'ERROR') {
            addLog(lang === 'KO' ? `[성공] IP: ${ip}, Port 445: ${port}` : `[SUCCESS] IP: ${ip}, Port 445: ${port}`, 'success');
          } else {
            addLog(lang === 'KO' ? `[실패] ${resolveName}의 IP를 조회할 수 없습니다.` : `[FAILURE] Could not resolve IP for ${resolveName}.`, 'error');
          }
        } catch(e) { 
          if (!res.output.includes("Mock response") && !res.output.includes("Action executed via fallback")) {
            console.error("Failed to parse resolve output", e, res.output);
            setResolvedIp('ERROR'); 
            addLog(lang === 'KO' ? "[실패] 결과 파싱 중 오류 발생." : "[FAILURE] Error parsing results.", 'error');
          }
        }
      } else {
        setResolvedIp('ERROR');
        addLog(lang === 'KO' ? "[실패] 조회 명령 실행 중 오류 발생." : "[FAILURE] Error executing resolve command.", 'error');
      }
    } else {
      // CMD Fallback for IP Resolve
      const res = await runSystemAction('sharing-resolve-ip-cmd', { cmd: { ps: `ping -n 1 ${safeName}`, cmd: `ping -n 1 ${safeName}` } }, `SHARING_RESOLVE_IP_CMD_${safeName}`, true);
      const match = res.output?.match(/\[(.+?)\]/);
      const ip = match ? match[1] : 'ERROR';
      setResolvedIp(ip);
      setPort445Status(null); // Port scan not easily available in CMD
      if (ip !== 'ERROR') {
        addLog(lang === 'KO' ? `[성공] IP: ${ip} (Port 스캔은 PS 필요)` : `[SUCCESS] IP: ${ip} (Port scan needs PS)`, 'success');
      } else {
        addLog(lang === 'KO' ? `[실패] ${resolveName}의 IP를 조회할 수 없습니다.` : `[FAILURE] Could not resolve IP for ${resolveName}.`, 'error');
      }
    }
    setIsResolving(false);
  };

  const handleSwitchToPrivate = async (alias: string) => {
    const res = await runSystemAction('sharing-switch-private', { alias }, `Switching ${alias} to Private Network`);
    if (res.success) {
      setTimeout(syncSharingPolicies, 1500);
    }
  };

  const handleFixNtfsPermissions = async (mode: 'READ' | 'WRITE') => {
    const targets = selectedShares.size > 0 
      ? sharedFolders.filter(f => selectedShares.has(f.Name))
      : sharedFolders;

    if (targets.length === 0) {
      await WinpeDialog.alert(lang === 'KO' ? "공유 중인 폴더가 없습니다." : "No folders are currently shared.");
      return;
    }

    const permCode = mode === 'WRITE' ? '(M)' : '(R)'; // M = Modify (Read/Write), R = Read
    const desc = mode === 'WRITE' ? 'READ/WRITE' : 'READ-ONLY';

    const confirmMsg = lang === 'KO' 
      ? `선택된 ${targets.length}개 폴더에 [${desc}] 권한을 부여하시겠습니까?\n대상: Everyone, Guest\n\n주의: 하위 모든 파일의 권한이 재설정됩니다.`
      : `Apply [${desc}] permissions to ${targets.length} folders?\nTargets: Everyone, Guest\n\nWarning: Recursively resets permissions.`;
    
    if (!(await WinpeDialog.confirm(confirmMsg))) return;

    setShowPermModal(false);
    
    const safePaths = targets.filter(f => f && f.Path).map(f => f.Path.replace(/\\$/, '\\\\'));
    await runSystemAction('sharing-fix-ntfs', { mode, safePaths }, `Fixing NTFS Permissions (${mode})`);
    setSelectedShares(new Set());
  };

  const toggleShareSelection = (name: string) => {
    const next = new Set(selectedShares);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    setSelectedShares(next);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopyStatus(true);
    setTimeout(() => setCopyStatus(false), 2000);
  };

  const handleAuthDeepFix = async () => {
    const confirmMsg = lang === 'KO' 
      ? "이 PC에 저장된 모든 네트워크 서버 자격 증명(ID/PW) 캐시를 삭제하고 인증 프로토콜을 초기화합니다.\n아이디/비밀번호가 맞는데도 접근이 거부되는 문제를 해결합니다.\n진행하시겠습니까?"
      : "Clear all saved network server credentials and reset auth protocols?\nFixes 'Incorrect Password' errors despite using correct credentials.\nProceed?";
    
    if (!(await WinpeDialog.confirm(confirmMsg))) return;

    setLoadingStates(prev => ({ ...prev, authDeepFix: true }));
    await runSystemAction('sharing-auth-deep-fix', undefined, 'Network Credential Initialization', false, true);
    await syncSharingPolicies();
    setLoadingStates(prev => ({ ...prev, authDeepFix: false }));
  };

  const handleLogonFix = async () => {
    setLoadingStates(prev => ({ ...prev, logonFix: true }));
    await runSystemAction('sharing-logon-fix', undefined, 'Fixing Remote PC Access Errors');
    await syncSharingPolicies();
    setLoadingStates(prev => ({ ...prev, logonFix: false }));
  };

  const handleNetStackReset = async () => {
    const confirmMsg = lang === 'KO' 
      ? "네트워크 스택(IP/Winsock/DNS)을 초기화합니다. 작업 후 시스템 재부팅이 반드시 필요합니다. 진행하시겠습니까?"
      : "Reset network stack (IP/Winsock/DNS)? A system reboot is mandatory after this. Proceed?";
    if (!(await WinpeDialog.confirm(confirmMsg))) return;

    setLoadingStates(prev => ({ ...prev, netStackReset: true }));
    await runSystemAction('sharing-net-stack-reset', undefined, 'Network Stack Reset', false, true);
    setLoadingStates(prev => ({ ...prev, netStackReset: false }));
  };

  const handleFirewallDeepFix = async () => {
    setLoadingStates(prev => ({ ...prev, firewallDeepFix: true }));
    await runSystemAction('sharing-firewall-deep-fix', undefined, 'Firewall Deep Fix', false, true);
    setLoadingStates(prev => ({ ...prev, firewallDeepFix: false }));
  };

  const handleWorkgroupChange = async () => {
    const newName = await WinpeDialog.prompt(lang === 'KO' ? "새 작업 그룹 이름을 입력하세요:" : "Enter new Workgroup name:", workgroupName);
    if (!newName || newName === workgroupName) return;
    
    setLoadingStates(prev => ({ ...prev, workgroupChange: true }));
    const safeName = sanitizeForPowerShell(newName);
    const res = await runSystemAction('sharing-change-workgroup', { safeName }, 'Changing Workgroup', false, true);
    if (res.success) await fetchWorkgroup();
    setLoadingStates(prev => ({ ...prev, workgroupChange: false }));
  };

  const handleStaticIpWizard = async () => {
    setLoadingStates(prev => ({ ...prev, staticIpWizard: true }));
    if (hasPowerShell) {
      const cmd = `
        $candidates = Get-NetAdapter | Where-Object { $_.Status -eq "Up" -and $_.InterfaceDescription -notmatch 'VPN|Virtual|TAP|TUN' };
        $selected = $null;
        foreach ($c in $candidates) {
            $route = Get-NetRoute -DestinationPrefix "0.0.0.0/0" -InterfaceIndex $c.InterfaceIndex -ErrorAction SilentlyContinue;
            if ($route) { $selected = $c; break; }
        }
        if (-not $selected) { $selected = $candidates | Where-Object { $_.Virtual -eq $false } | Select-Object -First 1 };
        if (-not $selected) { $selected = $candidates | Select-Object -First 1 };

        $adapter = $selected;
        $config = Get-NetIPAddress -InterfaceIndex $adapter.InterfaceIndex -AddressFamily IPv4 | Select-Object -First 1;
        $gw = (Get-NetRoute -DestinationPrefix 0.0.0.0/0 -InterfaceIndex $adapter.InterfaceIndex -ErrorAction SilentlyContinue).NextHop;
        $dns = (Get-DnsClientServerAddress -InterfaceIndex $adapter.InterfaceIndex -AddressFamily IPv4).ServerAddresses;
        
        @{
          Adapter = $adapter.Name;
          IP = $config.IPAddress;
          Prefix = $config.PrefixLength;
          Gateway = ($gw -join ", ");
          DNS = ($dns -join ", ");
        } | ConvertTo-Json
      `.trim();

      const res = await runSystemAction('sharing-fetch-static-ip-info', { cmd: { ps: cmd, cmd: cmd } }, 'SHARING_FETCH_STATIC_IP_INFO', true);
      if (res?.success && res.output && res.output.trim() !== "") {
        try {
          const data = JSON.parse(res.output);
          const confirmMsg = lang === 'KO'
            ? `현재 네트워크 정보를 기반으로 고정 IP를 설정하시겠습니까?\n\n어댑터: ${data.Adapter}\nIP: ${data.IP}\n게이트웨이: ${data.Gateway}\nDNS: ${data.DNS}`
            : `Set static IP based on current info?\n\nAdapter: ${data.Adapter}\nIP: ${data.IP}\nGateway: ${data.Gateway}\nDNS: ${data.DNS}`;
          
          if (await WinpeDialog.confirm(confirmMsg)) {
            await runSystemAction('sharing-set-static-ip', { data }, 'Setting Static IP', false, true);
          }
        } catch (e) {
          if (!res.output.includes("Mock response") && !res.output.includes("Action executed via fallback")) {
            console.error("Failed to parse static IP data", e, res.output);
            addLog(lang === 'KO' ? "네트워크 정보를 파싱하는 데 실패했습니다." : "Failed to parse network info.", 'error');
          }
        }
      }
    } else {
      addLog(lang === 'KO' ? "[경고] 고정 IP 마법사는 PowerShell이 필요합니다." : "[WARN] Static IP Wizard requires PowerShell.", 'error');
    }
    setLoadingStates(prev => ({ ...prev, staticIpWizard: false }));
  };

  const handleMasterBrowserCheck = async () => {
    setLoadingStates(prev => ({ ...prev, masterBrowserCheck: true }));
    await WinpeDialog.alert(lang === 'KO' ? "진단을 시작합니다. 결과는 하단에 표시됩니다." : "Starting diagnostic. Results will appear below.");
    const cmd = {
      ps: `
        Write-Host "Checking Browser Service Status..." -ForegroundColor Cyan;
        Get-Service Browser -ErrorAction SilentlyContinue | Select-Object Name, Status, StartType;
        Write-Host "Scanning Network for Master Browser (nbtstat)..." -ForegroundColor Cyan;
        nbtstat -r;
        net view;
      `.trim(),
      cmd: `sc query Browser & nbtstat -r & net view`
    };
    const res = await runSystemAction('sharing-master-browser-check', { cmd: { ps: hasPowerShell ? cmd.ps : cmd.cmd, cmd: hasPowerShell ? cmd.ps : cmd.cmd } }, 'SHARING_MASTER_BROWSER_CHECK', true);
    if (res?.success) setMasterBrowserInfo(res.output || "No info");
    setLoadingStates(prev => ({ ...prev, masterBrowserCheck: false }));
  };

  const handleGuestEnable = async () => {
    setLoadingStates(prev => ({ ...prev, guestEnable: true }));
    await runSystemAction('sharing-guest-enable', undefined, 'Enabling Guest Account');
    setLoadingStates(prev => ({ ...prev, guestEnable: false }));
  };

  const handlePingTest = async () => {
    if (!pingTarget) return;
    setIsPinging(true);
    setPingResults(null);
    
    addLog(`PING TEST: ${pingTarget}`, 'info');
    const safeTarget = sanitizeForPowerShell(pingTarget);
    const result = await runSystemAction('sharing-ping-test', { cmd: { ps: `ping -n 4 ${safeTarget}`, cmd: `ping -n 4 ${safeTarget}` } }, `SHARING_PING_${safeTarget}`, true);
    
    if (result.success) {
      setPingResults(result.output || (lang === 'KO' ? '결과 없음' : 'No result'));
      addLog(lang === 'KO' ? "[성공] 핑 테스트 완료" : "[SUCCESS] Ping test completed", 'success');
    } else {
      setPingResults(lang === 'KO' ? '테스트 실패' : 'Test Failed');
      addLog(lang === 'KO' ? "[실패] 핑 테스트 실패" : "[FAILURE] Ping test failed", 'error');
    }
    setIsPinging(false);
  };

  const handleSmbDirectEnable = async () => {
    setLoadingStates(prev => ({ ...prev, smbDirectEnable: true }));
    const res = await runSystemAction('sharing-smb-direct-enable', undefined, 'Enabling SMB Direct');
    if (res.success) await syncSharingPolicies();
    setLoadingStates(prev => ({ ...prev, smbDirectEnable: false }));
  };

  const handleBrowsingEngineSwitch = async () => {
    setLoadingStates(prev => ({ ...prev, browsingEngineSwitch: true }));
    await runSystemAction('sharing-browsing-engine-switch', undefined, 'Switching Browsing Engine');
    setLoadingStates(prev => ({ ...prev, browsingEngineSwitch: false }));
  };

  const handleIdleTimeoutFix = async () => {
    setLoadingStates(prev => ({ ...prev, idleTimeoutFix: true }));
    await runSystemAction('sharing-idle-timeout-fix', undefined, 'Fixing Idle Timeout');
    setLoadingStates(prev => ({ ...prev, idleTimeoutFix: false }));
  };

  const handleJumboPacketTool = async () => {
    setLoadingStates(prev => ({ ...prev, jumboPacketTool: true }));
    await WinpeDialog.alert(lang === 'KO' ? "네트워크 어댑터를 스캔합니다. 결과는 하단에 표시됩니다." : "Scanning adapters. Results will appear below.");
    if (hasPowerShell) {
      const cmd = `
        Get-NetAdapterAdvancedProperty -Name "*" -DisplayName "Jumbo Packet" -ErrorAction SilentlyContinue | Select-Object Name, DisplayName, DisplayValue, RegistryValue | ConvertTo-Json
      `.trim();
      const res = await runSystemAction('sharing-fetch-jumbo-packet-info', { cmd: { ps: cmd, cmd: cmd } }, 'SHARING_FETCH_JUMBO_PACKET_INFO', true);
      if (res?.success && res.output && res.output.trim() !== "") {
        try {
          const data = JSON.parse(res.output);
          const results = Array.isArray(data) ? data : [data];
          setJumboPacketInfo(results.map((r: any) => `Adapter: ${r.Name}\nCurrent: ${r.DisplayValue}`).join('\n\n'));
          
          const confirmMsg = lang === 'KO' 
            ? "모든 지원 어댑터의 점보 프레임을 9014(9K)로 설정하시겠습니까? (네트워크 장비가 지원해야 합니다)"
            : "Set Jumbo Packet to 9014 (9K) for all supported adapters? (Network hardware must support this)";
          
          if (await WinpeDialog.confirm(confirmMsg)) {
            await runSystemAction('sharing-set-jumbo-packet', undefined, 'Setting Jumbo Packet', false, true);
          }
        } catch (e) { 
          if (!res.output.includes("Mock response") && !res.output.includes("Action executed via fallback")) {
            console.error("Failed to parse jumbo packet data", e, res.output);
            setJumboPacketInfo(lang === 'KO' ? "점보 패킷 데이터를 파싱하는 데 실패했습니다." : "Failed to parse jumbo packet data.");
            addLog(lang === 'KO' ? "점보 패킷 데이터를 파싱하는 데 실패했습니다." : "Failed to parse jumbo packet data.", 'error');
          }
        }
      } else {
        setJumboPacketInfo("No Jumbo Packet support found.");
      }
    } else {
      addLog(lang === 'KO' ? "[경고] 점보 패킷 도구는 PowerShell이 필요합니다." : "[WARN] Jumbo Packet tool requires PowerShell.", 'error');
    }
    setLoadingStates(prev => ({ ...prev, jumboPacketTool: false }));
  };

  const handleVirtualAdapterFix = async () => {
    setLoadingStates(prev => ({ ...prev, virtualAdapterFix: true }));
    await runSystemAction('sharing-virtual-adapter-fix', undefined, 'Fixing Virtual Adapters', false, true);
    setLoadingStates(prev => ({ ...prev, virtualAdapterFix: false }));
  };

  const handleOfflineAdapterDiag = async () => {
    setLoadingStates(prev => ({ ...prev, offlineAdapterDiag: true }));
    addLog(
      lang === 'KO'
        ? '[네트워크 진단] 오프라인 어댑터 설정 확인 및 IP 충돌 자동 검사 시작...'
        : '[NETWORK DIAG] Starting inspection of offline adapters and IP collision check...',
      'info'
    );
    try {
      const res = await runSystemAction('sharing-offline-adapter-diag', undefined, 'Offline Adapter & IP Collision Diagnosis');
      if (res.success && res.output) {
        try {
          let data: OfflineAdapterDiagResult;
          if (typeof res.output === 'string') {
            data = JSON.parse(res.output);
          } else {
            data = res.output as any;
          }
          data.Timestamp = new Date().toLocaleTimeString();
          setOfflineAdapterDiagInfo(data);
          if (data.HasConflict) {
            addLog(
              lang === 'KO'
                ? `[경고] IP 주소 충돌 감지됨! (이벤트 로그: ${data.EventLogConflicts?.length || 0}건, 내부 중복: ${data.InternalIpDuplicates?.length || 0}건)`
                : `[WARN] IP Conflict Detected! (Event log: ${data.EventLogConflicts?.length || 0}, Internal duplicates: ${data.InternalIpDuplicates?.length || 0})`,
              'warning'
            );
          } else {
            addLog(
              lang === 'KO'
                ? `[진단 완료] 정상 - 전체 ${data.TotalAdapters}개 어댑터 중 오프라인 ${data.OfflineCount}개 확인됨. IP 주소 충돌 없음.`
                : `[DIAG COMPLETE] OK - ${data.OfflineCount} offline adapters inspected out of ${data.TotalAdapters}. No IP address collisions.`,
              'success'
            );
          }
        } catch (parseErr) {
          addLog(lang === 'KO' ? `[진단 오류] 진단 결과 파싱 실패: ${parseErr}` : `[DIAG ERROR] Result parse failed: ${parseErr}`, 'error');
        }
      } else {
        addLog(lang === 'KO' ? `[진단 실패] ${res.error || '어댑터 정보를 가져올 수 없습니다.'}` : `[DIAG FAILED] ${res.error || 'Could not query adapters.'}`, 'error');
      }
    } catch (err) {
      addLog(lang === 'KO' ? `[오류] 진단 중 예외 발생: ${err}` : `[ERROR] Exception during diagnosis: ${err}`, 'error');
    } finally {
      setLoadingStates(prev => ({ ...prev, offlineAdapterDiag: false }));
    }
  };

  const handleFlushArpRenewIp = async () => {
    setLoadingStates(prev => ({ ...prev, flushArpRenewIp: true }));
    addLog(
      lang === 'KO'
        ? '[네트워크 초기화] ARP 캐시 플러시 및 IP 주소 갱신(ipconfig /renew) 실행...'
        : '[NETWORK FLUSH] Flushing ARP cache and renewing IP address...',
      'info'
    );
    const res = await runSystemAction('sharing-flush-arp-renew-ip', undefined, 'Flush ARP Cache & Renew IP');
    if (res.success) {
      addLog(lang === 'KO' ? '[성공] ARP 캐시가 초기화되고 IP가 갱신되었습니다.' : '[SUCCESS] ARP cache flushed and IP renewed.', 'success');
      await handleOfflineAdapterDiag();
    } else {
      addLog(lang === 'KO' ? `[실패] ARP 초기화 중 오류: ${res.error || ''}` : `[FAILED] Error flushing ARP: ${res.error || ''}`, 'error');
    }
    setLoadingStates(prev => ({ ...prev, flushArpRenewIp: false }));
  };

  const handleLlmnrControl = async () => {
    const isEnabling = await WinpeDialog.confirm(lang === 'KO' ? "LLMNR 및 mDNS를 활성화하시겠습니까? (취소 시 비활성화)" : "Enable LLMNR & mDNS? (Cancel to disable)");
    setLoadingStates(prev => ({ ...prev, llmnrControl: true }));
    await runSystemAction('sharing-llmnr-control', { isEnabling }, 'Controlling LLMNR');
    setLoadingStates(prev => ({ ...prev, llmnrControl: false }));
  };

  const handleToggle = async (id: keyof typeof states, onCmd: string, offCmd: string, reboot = false) => {
    setLoadingStates(prev => ({ ...prev, [id]: true }));
    const newState = !states[id];
    setStates(prev => ({ ...prev, [id]: newState })); // Optimistic update
    const res = await runSystemAction('sharing-toggle', { id, newState }, `Toggling ${String(id)}`);
    if (res.success) {
      await syncSharingPolicies();
    } else {
      setStates(prev => ({ ...prev, [id]: !newState })); // Revert on failure
    }
    setLoadingStates(prev => ({ ...prev, [id]: false }));
  };

  const handleStopShare = async (name: string) => {
    if (!(await WinpeDialog.confirm(lang === 'KO' ? `'${name}' 공유를 중지하시겠습니까?` : `Stop sharing '${name}'?`))) return;
    const safeName = sanitizeForPowerShell(name);
    const res = await runSystemAction('sharing-stop-share', { safeName }, `Stopping Share: ${safeName}`);
    if (res.success) syncSharingPolicies();
  };

  const toggleSpecificService = async (serviceName: string) => {
    const isRunning = serviceStatus[serviceName] === 'Running';
    const nextStatus = isRunning ? 'Stopped' : 'Running';
    setServiceStatus(prev => ({ ...prev, [serviceName]: nextStatus })); // Optimistic UI update
    setLoadingStates(prev => ({ ...prev, [serviceName]: true }));
    try {
      const res = await runSystemAction('sharing-toggle-service', { serviceName, isRunning }, `Toggling Service: ${serviceName}`);
      if (res.success) {
        await syncSharingPolicies();
      } else {
        setServiceStatus(prev => ({ ...prev, [serviceName]: isRunning ? 'Running' : 'Stopped' })); // Revert
      }
    } catch {
      setServiceStatus(prev => ({ ...prev, [serviceName]: isRunning ? 'Running' : 'Stopped' }));
    } finally {
      setLoadingStates(prev => ({ ...prev, [serviceName]: false }));
    }
  };

  const renderServiceBadge = (name: string) => {
    const status = serviceStatus[name] || 'Checking';
    const isRunning = status === 'Running';
    return (
      <div key={name} className="flex items-center gap-2 px-3 py-1.5 bg-white/5 rounded-lg border border-white/5 hover:bg-white/10 transition-colors">
        <div className={`w-1.5 h-1.5 rounded-full ${isRunning ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`}></div>
        <span className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">{name}</span>
        <span className={`text-[8px] font-black ${isRunning ? 'text-emerald-400' : 'text-rose-400'}`}>{status.toUpperCase()}</span>
      </div>
    );
  };

  const matchCard = useCallback((title?: string, desc?: string, badge?: string, extra?: string) => {
    if (!cardSearchQuery.trim()) return true;
    const q = cardSearchQuery.toLowerCase();
    return (
      (title?.toLowerCase().includes(q) ?? false) ||
      (desc?.toLowerCase().includes(q) ?? false) ||
      (badge?.toLowerCase().includes(q) ?? false) ||
      (extra?.toLowerCase().includes(q) ?? false)
    );
  }, [cardSearchQuery]);

  const categoryCounts = useMemo(() => {
    // SERVICES
    const serviceMatches = Object.entries(SERVICE_METADATA).filter(([svcKey, info]) => {
      return matchCard(info.title, info.desc) || matchCard(info.enTitle, info.enDesc) || matchCard(svcKey);
    }).length;

    // HOST
    let hostCount = 0;
    if (matchCard(t.sharing.hostWizard, t.sharing.hostWizardDesc)) hostCount++;
    if (matchCard(t.sharing.stopSharing, t.sharing.stopSharingDesc)) hostCount++;
    if (matchCard(t.sharing.smb1, t.sharing.smb1Desc, 'REBOOT')) hostCount++;
    if (matchCard(t.sharing.netDiscovery, t.sharing.netDiscoveryDesc)) hostCount++;
    if (matchCard(t.sharing.netbios, t.sharing.netbiosDesc)) hostCount++;
    if (matchCard(t.sharing.ntlmv2, t.sharing.ntlmv2Desc)) hostCount++;
    if (matchCard(t.sharing.passwordSharing, t.sharing.passwordSharingDesc)) hostCount++;
    if (matchCard(t.sharing.publicFolder, t.sharing.publicFolderDesc)) hostCount++;
    if (matchCard(t.sharing.adminShare, t.sharing.adminShareDesc)) hostCount++;

    // CLIENT
    let clientCount = 0;
    if (matchCard(t.sharing.clientWizard, t.sharing.clientWizardDesc)) clientCount++;
    if (matchCard(t.sharing.clientRestore, t.sharing.clientWizardDesc)) clientCount++;
    if (matchCard(t.sharing.smb1, t.sharing.smb1Desc, 'REBOOT')) clientCount++;
    if (matchCard(t.sharing.smbSigning, t.sharing.smbSigningDesc)) clientCount++;
    if (matchCard(t.sharing.netDiscovery, t.sharing.netDiscoveryDesc)) clientCount++;
    if (matchCard(t.sharing.netbios, t.sharing.netbiosDesc)) clientCount++;
    if (matchCard(t.sharing.netDiscoverySettings, t.sharing.netDiscoverySettingsDesc)) clientCount++;
    if (matchCard(t.sharing.openNetwork, t.sharing.openNetworkDesc)) clientCount++;

    // SHARES
    const sharesCount = sharedFolders.length > 0 
      ? sharedFolders.filter(f => matchCard(f.Name, f.Path, f.Description)).length 
      : (matchCard(lang === 'KO' ? '공유 폴더' : 'Shared Folders', lang === 'KO' ? 'NTFS 권한 복구' : 'NTFS Permission Fix') ? 1 : 0);

    // TOOLS
    let toolsCount = 0;
    if (matchCard(t.sharing.pingTest, 'Ping ICMP echo latency packet loss')) toolsCount++;
    if (matchCard(lang === 'KO' ? '컴퓨터 이름으로 IP 및 Port 445 스캔' : 'Resolve IP & Scan Port 445', t.sharing.ipResolveDesc)) toolsCount++;
    if (matchCard(t.sharing.deepRepairWizard, t.sharing.deepRepairWizardDesc)) toolsCount++;
    if (matchCard(t.sharing.hardeningWizard, t.sharing.hardeningWizardDesc)) toolsCount++;
    if (matchCard(t.sharing.authFixTitle, t.sharing.authFixDesc, 'CLIENT FIX')) toolsCount++;
    if (matchCard(t.sharing.logonFix, t.sharing.logonFixDesc, 'HOST FIX')) toolsCount++;
    if (matchCard(t.sharing.offlineAdapterDiag, t.sharing.offlineAdapterDiagDesc, 'DIAGNOSTIC')) toolsCount++;
    if (matchCard(t.sharing.netStackReset, t.sharing.netStackResetDesc, 'REBOOT')) toolsCount++;
    if (matchCard(t.sharing.firewallFix, t.sharing.firewallFixDesc)) toolsCount++;
    if (matchCard(t.sharing.staticIpWizard, t.sharing.staticIpWizardDesc)) toolsCount++;
    if (matchCard(t.sharing.masterBrowser, t.sharing.masterBrowserDesc)) toolsCount++;
    if (matchCard(t.sharing.workgroupTool, t.sharing.workgroupToolDesc, 'REBOOT')) toolsCount++;
    if (matchCard(t.sharing.guestEnable, t.sharing.guestEnableDesc)) toolsCount++;
    if (matchCard(t.sharing.smbDirect, t.sharing.smbDirectDesc, 'REBOOT')) toolsCount++;
    if (matchCard(t.sharing.browsingEngine, t.sharing.browsingEngineDesc, 'REBOOT')) toolsCount++;
    if (matchCard(t.sharing.idleTimeout, t.sharing.idleTimeoutDesc)) toolsCount++;
    if (matchCard(t.sharing.jumboPacket, t.sharing.jumboPacketDesc)) toolsCount++;
    if (matchCard(t.sharing.vAdapterFix, t.sharing.vAdapterFixDesc)) toolsCount++;
    if (matchCard(t.sharing.llmnrControl, t.sharing.llmnrControlDesc)) toolsCount++;

    const total = serviceMatches + hostCount + clientCount + sharesCount + toolsCount;
    return {
      services: serviceMatches,
      host: hostCount,
      client: clientCount,
      shares: sharesCount,
      tools: toolsCount,
      total,
    };
  }, [matchCard, t, sharedFolders, lang]);

  return (
    <div className="space-y-12 animate-in slide-in-from-bottom-4 duration-500">
      {/* COMPACT TOP GUIDE BANNER */}
      <button 
        onClick={() => openModal('SHARING_GUIDE')}
        className="w-full py-2.5 px-5 bg-blue-600/10 border border-blue-500/30 rounded-2xl flex items-center justify-between group hover:bg-blue-600/20 transition-all shadow-xl shadow-blue-900/10 active:scale-[0.99]"
      >
        <div className="flex items-center gap-4">
          <div className="p-2 bg-blue-600 rounded-xl text-white shadow-lg group-hover:scale-110 transition-transform">
            <SYSTEM_ICONS.Question className="w-4 h-4" />
          </div>
          <span className="text-[11px] font-black text-blue-400 uppercase tracking-widest">{t.sharing.expertGuide}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden sm:block text-[8px] font-black text-slate-600 uppercase tracking-[0.2em] opacity-40 group-hover:opacity-100 group-hover:text-blue-500 transition-all">Launch Documentation</span>
          <SYSTEM_ICONS.Bolt className="w-3.5 h-3.5 text-blue-500/50 group-hover:text-blue-500 animate-pulse" />
        </div>
      </button>

      {/* 🔍 CARD SEARCH & FILTER TOOLBAR */}
      <div className={`p-4 rounded-3xl border transition-all ${
        isLight ? 'bg-white/80 border-slate-200 shadow-sm' : 'bg-slate-900/60 border-white/10 shadow-xl'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center gap-3 justify-between">
          <div className="relative flex-1">
            <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${isLight ? 'text-slate-400' : 'text-slate-500'}`} />
            <input
              type="text"
              value={cardSearchQuery}
              onChange={(e) => setCardSearchQuery(e.target.value)}
              placeholder={lang === 'KO' ? '공유 기능, 마법사, 서비스 및 진단 도구 카드 검색... (예: SMB, 호스트, Ping, 방화벽)' : 'Search sharing cards, wizards, services & tools... (e.g. SMB, Host, Ping, Firewall)'}
              className={`w-full pl-10 pr-10 py-2 text-xs rounded-2xl border transition-all focus:outline-none ${
                isLight 
                  ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white' 
                  : 'bg-black/40 border-white/10 text-white placeholder-slate-500 focus:border-blue-500 focus:bg-black/60'
              }`}
            />
            {cardSearchQuery && (
              <button
                onClick={() => setCardSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-white transition-colors"
                title={lang === 'KO' ? '검색어 지우기' : 'Clear search'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Chips */}
          <div className="flex items-center gap-1.5 flex-wrap overflow-x-auto pb-1 md:pb-0 custom-scrollbar">
            {[
              { key: 'ALL', label: lang === 'KO' ? '전체' : 'All', count: categoryCounts.total },
              { key: 'SERVICES', label: lang === 'KO' ? '서비스 점검' : 'Services', count: categoryCounts.services },
              { key: 'HOST', label: lang === 'KO' ? '호스트 공유' : 'Host', count: categoryCounts.host },
              { key: 'CLIENT', label: lang === 'KO' ? '클라이언트' : 'Client', count: categoryCounts.client },
              { key: 'SHARES', label: lang === 'KO' ? '공유 폴더' : 'Shares', count: categoryCounts.shares },
              { key: 'TOOLS', label: lang === 'KO' ? '진단/도구' : 'Tools', count: categoryCounts.tools },
            ].map(({ key, label, count }) => {
              const active = selectedFilter === key;
              return (
                <button
                  key={key}
                  onClick={() => setSelectedFilter(key as any)}
                  className={`px-3 py-1 rounded-xl text-[11px] font-bold tracking-tight transition-all flex items-center gap-1.5 whitespace-nowrap ${
                    active
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                      : isLight
                        ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200 border border-white/5'
                  }`}
                >
                  <span>{label}</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-mono ${
                    active 
                      ? 'bg-blue-800 text-white' 
                      : isLight ? 'bg-slate-200 text-slate-500' : 'bg-black/40 text-slate-400'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {cardSearchQuery && categoryCounts.total === 0 && (
        <div className={`p-12 text-center rounded-3xl border ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/30 border-white/5'
        }`}>
          <Search className="w-8 h-8 text-slate-500 mx-auto mb-3 opacity-40" />
          <h3 className={`text-sm font-bold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
            {lang === 'KO' ? `'${cardSearchQuery}'와(과) 일치하는 카드 또는 도구가 없습니다.` : `No cards or tools matched '${cardSearchQuery}'.`}
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            {lang === 'KO' ? '다른 검색어를 입력하시거나 카테고리 필터를 변경해 보세요.' : 'Try a different search query or change category filter.'}
          </p>
          <button
            onClick={() => { setCardSearchQuery(''); setSelectedFilter('ALL'); }}
            className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition-all shadow-md active:scale-95"
          >
            {lang === 'KO' ? '검색 필터 초기화' : 'Reset Search'}
          </button>
        </div>
      )}

      {/* 🛡️ 네트워크 공유 및 서비스 상태 실시간 점검 센터 */}
      {(selectedFilter === 'ALL' || selectedFilter === 'SERVICES') && (categoryCounts.services > 0 || !cardSearchQuery) && (
      <div className="bg-slate-900/40 border border-white/5 rounded-3xl p-6 space-y-6 shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600/10 border border-indigo-500/20 rounded-2xl text-indigo-400">
              <SYSTEM_ICONS.Shield className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-[12px] font-black text-white uppercase tracking-widest">
                {lang === 'KO' ? '네트워크 공유 및 서비스 상태 실시간 점검 센터' : 'Network Sharing & Service Status Diagnostics'}
              </h2>
              <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">
                {lang === 'KO' ? '파일 및 프린터 공유를 위한 12대 핵심 시스템 서비스의 활성화 상태와 방화벽 연결 상태를 실시간 진단합니다.' : 'Real-time diagnostic center for the 12 core network sharing and device discovery system services.'}
              </p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                syncSharingPolicies();
                addLog(lang === 'KO' ? '[진단] 네트워크 공유 서비스 상태 수동 새로고침 실행' : '[Diagnostics] Manual refresh of network sharing services started', 'info');
              }}
              className="px-4 py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl text-[10px] font-bold uppercase tracking-wider border border-white/5 flex items-center gap-2 transition-all active:scale-[0.98]"
              disabled={loadingStates['sync']}
            >
              <SYSTEM_ICONS.Refresh className={`w-3.5 h-3.5 ${loadingStates['sync'] ? 'animate-spin' : ''}`} />
              {lang === 'KO' ? '상태 동기화' : 'Sync Status'}
            </button>
            <button
              onClick={async () => {
                const confirmMsg = lang === 'KO' 
                  ? "12대 필수 네트워크 공유 서비스를 자동(Automatic) 시작 유형으로 구성하고 즉시 활성화하시겠습니까? (이름 해결, 공유 폴더 접근 오류 일괄 해결)" 
                  : "Would you like to set all 12 core sharing services to Automatic and start them immediately?";
                if (!(await WinpeDialog.confirm(confirmMsg))) return;
                
                setLoadingStates(prev => ({ ...prev, 'bulk-repair': true }));
                addLog(lang === 'KO' ? '[수리] 네트워크 공유 및 탐색 서비스 일괄 무결성 수리 시작...' : '[Repair] Starting batch repair of sharing & discovery services...', 'info');
                
                const repairCmd = `$svcs = "LanmanServer", "LanmanWorkstation", "NlaSvc", "fdPHost", "FDResPub", "SSDPSrv", "upnphost", "Dhcp", "Dnscache", "nsi", "lmhosts", "WebClient"; foreach($s in $svcs) { Set-Service -Name $s -StartupType Automatic -ErrorAction SilentlyContinue; Restart-Service -Name $s -Force -ErrorAction SilentlyContinue; Start-Service -Name $s -ErrorAction SilentlyContinue; Write-Output "Repaired service: $s" }`;
                
                const res = await runSystemAction('sharing-repair-hosting-services', { cmd: { ps: repairCmd, cmd: repairCmd } }, 'SHARING_REPAIR_SERVICES', true);
                if (res.success) {
                  addLog(lang === 'KO' ? '[성공] 모든 네트워크 필수 서비스가 자동 시작 및 실행 중 상태로 원클릭 복구되었습니다!' : '[Success] All network services successfully restored to Automatic and running state!', 'success');
                } else {
                  addLog(lang === 'KO' ? `[실패] 일괄 복구 중 에러 발생: ${res.error}` : `[Failed] Error during bulk repair: ${res.error}`, 'error');
                }
                await syncSharingPolicies();
                setLoadingStates(prev => ({ ...prev, 'bulk-repair': false }));
              }}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[10px] font-bold uppercase tracking-wider flex items-center gap-2 transition-all shadow-lg shadow-indigo-900/20 active:scale-[0.98]"
              disabled={loadingStates['bulk-repair'] || isExecuting}
            >
              {loadingStates['bulk-repair'] ? (
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <SYSTEM_ICONS.Bolt className="w-3.5 h-3.5" />
              )}
              {lang === 'KO' ? '일괄 서비스 자동 활성화 및 복구' : 'Batch Auto-Start & Repair'}
            </button>
          </div>
        </div>

        {/* 📊 공유 서비스 전반 건강 요약 및 어댑터 상태 */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-white/[0.02] border border-white/5 rounded-2xl p-4">
          <div className="md:col-span-4 flex flex-col justify-center border-b md:border-b-0 md:border-r border-white/5 pb-4 md:pb-0 md:pr-4">
            <span className="text-[9px] text-slate-500 font-black uppercase tracking-widest">{lang === 'KO' ? '서비스 구동 요약' : 'SERVICE HEALTH SUMMARY'}</span>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-3xl font-black text-white">
                {Object.values(serviceStatus).filter(s => s === 'Running').length}
              </span>
              <span className="text-sm font-bold text-slate-500">/ 12 Running</span>
            </div>
            <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden mt-3">
              <div 
                className="h-full bg-indigo-500 transition-all duration-500" 
                style={{ width: `${(Object.values(serviceStatus).filter(s => s === 'Running').length / 12) * 100}%` }}
              />
            </div>
          </div>

          <div className="md:col-span-8 flex flex-col justify-center">
            <span className="text-[9px] text-slate-500 font-black uppercase tracking-widest">{lang === 'KO' ? '어댑터 네트워크 프로필 상태' : 'ADAPTER NETWORK PROFILE'}</span>
            <div className="mt-2.5">
              {netProfiles.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {netProfiles.map((p, i) => (
                    <div key={i} className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl border text-[10px] font-bold ${p.NetworkCategory === 'Private' ? 'bg-emerald-950/10 border-emerald-500/20 text-emerald-400' : 'bg-rose-950/10 border-rose-500/20 text-rose-400'}`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${p.NetworkCategory === 'Private' ? 'bg-emerald-500' : 'bg-rose-500 animate-pulse'}`}></div>
                      <span>{p.InterfaceAlias}: <b className="uppercase">{p.NetworkCategory}</b></span>
                      {p.NetworkCategory !== 'Private' && (
                        <button 
                          onClick={() => handleSwitchToPrivate(p.InterfaceAlias)} 
                          className="ml-1 px-2 py-0.5 bg-rose-600 hover:bg-rose-500 text-white text-[8px] font-black uppercase rounded transition-all active:scale-[0.98]"
                        >
                          {lang === 'KO' ? '개인 네트워크로 전환' : 'Switch to Private'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[10px] text-slate-500 italic">
                  {lang === 'KO' ? '조회된 활성 네트워크 어댑터 정보가 없습니다. (상태 새로고침 필요)' : 'No active network profiles found. Click "Sync Status" to scan.'}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 🛠️ 정밀 서비스 상태 목록 (3개 그룹으로 정교하게 분류) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 그룹 1: 공유 및 연결 핵심 (Core Sharing) */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-b border-white/5 pb-2">
              <div className="w-1.5 h-3 bg-indigo-500 rounded-full"></div>
              <span className="text-[10px] font-black text-slate-300 uppercase tracking-wider">
                {lang === 'KO' ? '1. 공유 및 연결 핵심' : '1. Core Sharing & Connection'}
              </span>
            </div>
            <div className="space-y-2">
              {['LanmanServer', 'LanmanWorkstation', 'NlaSvc', 'lmhosts'].map(serviceName => {
                const status = serviceStatus[serviceName] || 'Checking';
                const isRunning = status === 'Running';
                const meta = SERVICE_METADATA[serviceName] || { title: serviceName, desc: '', enTitle: serviceName, enDesc: '' };
                const isSvcLoading = loadingStates[serviceName];

                return (
                  <div 
                    key={serviceName} 
                    data-tooltip-title={`${lang === 'KO' ? meta.title : meta.enTitle} [${serviceName}]`}
                    data-tooltip-desc={lang === 'KO' ? meta.desc : meta.enDesc}
                    className="p-3 bg-white/[0.01] hover:bg-white/[0.03] border border-white/5 hover:border-indigo-500/30 rounded-xl flex flex-col justify-between gap-2.5 transition-all group cursor-default"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-white group-hover:text-indigo-400 transition-colors truncate">
                            {serviceName}
                          </span>
                          <Info className="w-3 h-3 text-slate-500 group-hover:text-indigo-400 transition-colors shrink-0" />
                        </div>
                        <span className="text-[9px] text-slate-400 block truncate mt-0.5">
                          {lang === 'KO' ? meta.title : meta.enTitle}
                        </span>
                      </div>
                      <div className="shrink-0">
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${
                          isRunning ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}>
                          <span className={`w-1 h-1 rounded-full ${isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
                          {status}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between border-t border-white/[0.03] pt-2">
                      <span className="text-[8px] font-mono text-slate-500">Startup: Auto</span>
                      <button
                        onClick={() => toggleSpecificService(serviceName)}
                        className={`px-2.5 py-1 text-[9px] font-black uppercase rounded-lg flex items-center gap-1.5 transition-all ${
                          isRunning 
                            ? 'bg-rose-500/10 hover:bg-rose-600 hover:text-white border border-rose-500/20 text-rose-400' 
                            : 'bg-emerald-500/10 hover:bg-emerald-600 hover:text-white border border-emerald-500/20 text-emerald-400'
                        }`}
                        disabled={isSvcLoading || isExecuting}
                      >
                        {isSvcLoading ? (
                          <div className="w-2.5 h-2.5 border border-current border-t-transparent rounded-full animate-spin" />
                        ) : isRunning ? (
                          <SYSTEM_ICONS.Pause className="w-2.5 h-2.5" />
                        ) : (
                          <SYSTEM_ICONS.Play className="w-2.5 h-2.5" />
                        )}
                        {isRunning 
                          ? (lang === 'KO' ? '서비스 중지' : 'STOP') 
                          : (lang === 'KO' ? '서비스 시작' : 'START')
                        }
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 그룹 2: 네트워크 자원 탐색 (Discovery) */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-b border-white/5 pb-2">
              <div className="w-1.5 h-3 bg-amber-500 rounded-full"></div>
              <span className="text-[10px] font-black text-slate-300 uppercase tracking-wider">
                {lang === 'KO' ? '2. 네트워크 자원 탐색' : '2. Resource Discovery'}
              </span>
            </div>
            <div className="space-y-2">
              {['fdPHost', 'FDResPub', 'SSDPSrv', 'upnphost'].map(serviceName => {
                const status = serviceStatus[serviceName] || 'Checking';
                const isRunning = status === 'Running';
                const meta = SERVICE_METADATA[serviceName] || { title: serviceName, desc: '', enTitle: serviceName, enDesc: '' };
                const isSvcLoading = loadingStates[serviceName];

                return (
                  <div 
                    key={serviceName} 
                    data-tooltip-title={`${lang === 'KO' ? meta.title : meta.enTitle} [${serviceName}]`}
                    data-tooltip-desc={lang === 'KO' ? meta.desc : meta.enDesc}
                    className="p-3 bg-white/[0.01] hover:bg-white/[0.03] border border-white/5 hover:border-amber-500/30 rounded-xl flex flex-col justify-between gap-2.5 transition-all group cursor-default"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-white group-hover:text-amber-400 transition-colors truncate">
                            {serviceName}
                          </span>
                          <Info className="w-3 h-3 text-slate-500 group-hover:text-amber-400 transition-colors shrink-0" />
                        </div>
                        <span className="text-[9px] text-slate-400 block truncate mt-0.5">
                          {lang === 'KO' ? meta.title : meta.enTitle}
                        </span>
                      </div>
                      <div className="shrink-0">
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${
                          isRunning ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}>
                          <span className={`w-1 h-1 rounded-full ${isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
                          {status}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between border-t border-white/[0.03] pt-2">
                      <span className="text-[8px] font-mono text-slate-500">Startup: Auto</span>
                      <button
                        onClick={() => toggleSpecificService(serviceName)}
                        className={`px-2.5 py-1 text-[9px] font-black uppercase rounded-lg flex items-center gap-1.5 transition-all ${
                          isRunning 
                            ? 'bg-rose-500/10 hover:bg-rose-600 hover:text-white border border-rose-500/20 text-rose-400' 
                            : 'bg-emerald-500/10 hover:bg-emerald-600 hover:text-white border border-emerald-500/20 text-emerald-400'
                        }`}
                        disabled={isSvcLoading || isExecuting}
                      >
                        {isSvcLoading ? (
                          <div className="w-2.5 h-2.5 border border-current border-t-transparent rounded-full animate-spin" />
                        ) : isRunning ? (
                          <SYSTEM_ICONS.Pause className="w-2.5 h-2.5" />
                        ) : (
                          <SYSTEM_ICONS.Play className="w-2.5 h-2.5" />
                        )}
                        {isRunning 
                          ? (lang === 'KO' ? '서비스 중지' : 'STOP') 
                          : (lang === 'KO' ? '서비스 시작' : 'START')
                        }
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 그룹 3: 인프라 및 레거시 지원 (Infrastructure) */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-b border-white/5 pb-2">
              <div className="w-1.5 h-3 bg-emerald-500 rounded-full"></div>
              <span className="text-[10px] font-black text-slate-300 uppercase tracking-wider">
                {lang === 'KO' ? '3. 연결 인프라 및 편의' : '3. Infrastructure & WebDAV'}
              </span>
            </div>
            <div className="space-y-2">
              {['Dhcp', 'Dnscache', 'nsi', 'WebClient'].map(serviceName => {
                const status = serviceStatus[serviceName] || 'Checking';
                const isRunning = status === 'Running';
                const meta = SERVICE_METADATA[serviceName] || { title: serviceName, desc: '', enTitle: serviceName, enDesc: '' };
                const isSvcLoading = loadingStates[serviceName];

                return (
                  <div 
                    key={serviceName} 
                    data-tooltip-title={`${lang === 'KO' ? meta.title : meta.enTitle} [${serviceName}]`}
                    data-tooltip-desc={lang === 'KO' ? meta.desc : meta.enDesc}
                    className="p-3 bg-white/[0.01] hover:bg-white/[0.03] border border-white/5 hover:border-emerald-500/30 rounded-xl flex flex-col justify-between gap-2.5 transition-all group cursor-default"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-white group-hover:text-emerald-400 transition-colors truncate">
                            {serviceName}
                          </span>
                          <Info className="w-3 h-3 text-slate-500 group-hover:text-emerald-400 transition-colors shrink-0" />
                        </div>
                        <span className="text-[9px] text-slate-400 block truncate mt-0.5">
                          {lang === 'KO' ? meta.title : meta.enTitle}
                        </span>
                      </div>
                      <div className="shrink-0">
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${
                          isRunning ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}>
                          <span className={`w-1 h-1 rounded-full ${isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
                          {status}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between border-t border-white/[0.03] pt-2">
                      <span className="text-[8px] font-mono text-slate-500">Startup: Auto</span>
                      <button
                        onClick={() => toggleSpecificService(serviceName)}
                        className={`px-2.5 py-1 text-[9px] font-black uppercase rounded-lg flex items-center gap-1.5 transition-all ${
                          isRunning 
                            ? 'bg-rose-500/10 hover:bg-rose-600 hover:text-white border border-rose-500/20 text-rose-400' 
                            : 'bg-emerald-500/10 hover:bg-emerald-600 hover:text-white border border-emerald-500/20 text-emerald-400'
                        }`}
                        disabled={isSvcLoading || isExecuting}
                      >
                        {isSvcLoading ? (
                          <div className="w-2.5 h-2.5 border border-current border-t-transparent rounded-full animate-spin" />
                        ) : isRunning ? (
                          <SYSTEM_ICONS.Pause className="w-2.5 h-2.5" />
                        ) : (
                          <SYSTEM_ICONS.Play className="w-2.5 h-2.5" />
                        )}
                        {isRunning 
                          ? (lang === 'KO' ? '서비스 중지' : 'STOP') 
                          : (lang === 'KO' ? '서비스 시작' : 'START')
                        }
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Sharing Policy Direction Guide Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-950/60 to-indigo-950/40 border border-amber-500/30 shadow-inner">
        <div className="flex items-center gap-2">
          <span className="text-sm">💡</span>
          <div>
            <span className="text-xs font-bold text-amber-200">
              {lang === 'KO' ? '토글 방향 일관성 안내' : 'Unified Toggle Direction Standard'}
            </span>
            <span className="text-[11px] text-slate-400 ml-2 hidden md:inline">
              {lang === 'KO' ? '오른쪽(ON)은 [ 허용 / 활성화 / 보호 ], 왼쪽(OFF)은 [ 차단 / 비활성화 / 해제 ]로 일관되게 작동합니다.' : 'Right (ON) = [ Allow / Enable / Protect ], Left (OFF) = [ Block / Disable / Unprotect ].'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px] font-extrabold shrink-0 flex-wrap">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-sans font-bold">{lang === 'KO' ? '오른쪽 ➔' : 'RIGHT ➔'}</span>
            <span className="bg-emerald-500/30 px-1.5 py-0.5 rounded text-emerald-200 font-black">
              {lang === 'KO' ? '[ 허용 / 활성화 / 보호 ] (ON)' : '[ ALLOW / ENABLE / SECURE ] (ON)'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-rose-400" />
            <span className="font-sans font-bold">{lang === 'KO' ? '왼쪽 ➔' : 'LEFT ➔'}</span>
            <span className="bg-rose-500/30 px-1.5 py-0.5 rounded text-rose-200 font-black">
              {lang === 'KO' ? '[ 차단 / 비활성화 / 해제 ] (OFF)' : '[ BLOCK / DISABLE / BYPASS ] (OFF)'}
            </span>
          </div>
        </div>
      </div>

      {/* 🏠 호스트 모드 (파일/폴더 공유 제공 컴퓨터) */}
      {(selectedFilter === 'ALL' || selectedFilter === 'HOST' || selectedFilter === 'SHARES') && (categoryCounts.host > 0 || categoryCounts.shares > 0 || !cardSearchQuery) && (
      <section className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-3">
            <div className="w-1.5 h-4 bg-amber-500 rounded-full"></div>
            <h2 className="text-[11px] font-black text-amber-500 uppercase tracking-widest">{t.sharing.hostSection}</h2>
          </div>
          <div className="px-2 py-0.5 bg-rose-500/20 border border-rose-500/30 rounded text-[9px] font-black text-rose-400 uppercase tracking-widest">REBOOT REQUIRED</div>
        </div>
        
        <div 
          data-tooltip-title={t.sharing.hostWizard}
          data-tooltip-desc={t.sharing.hostWizardDesc}
          className="p-6 bg-amber-900/10 border border-amber-500/30 rounded-3xl flex flex-col items-center justify-between gap-6 shadow-2xl shadow-amber-900/10"
        >
          <div className="flex items-center gap-5 w-full">
            <div className="p-4 bg-amber-600 rounded-2xl shadow-lg shadow-amber-600/30 shrink-0"><SYSTEM_ICONS.Bolt className="w-8 h-8 text-white" /></div>
            <div>
              <h3 className="text-[11px] font-black text-white uppercase italic tracking-widest">{t.sharing.hostWizard}</h3>
              <p className="text-[10px] text-slate-400 mt-2 leading-relaxed">{t.sharing.hostWizardDesc}</p>
            </div>
          </div>
          <div className="flex gap-4 w-full">
            <button onClick={() => {
            openModal('SETUP_WIZARD', { 
              mode: 'host', 
              onFinish: syncSharingPolicies,
              runCommand: async (mode: any, stepIndex: any, desc: any) => {
                if (stepIndex === -1) {
                  addLog(lang === 'KO' ? `[공유 마법사] 초기화 시작 (${mode})` : `[Sharing Wizard] Initialization started (${mode})`, 'info');
                } else if (stepIndex === -2) {
                  addLog(lang === 'KO' ? `[공유 마법사] 마법사 설정 마무리 중` : `[Sharing Wizard] Finalizing wizard settings`, 'info');
                } else {
                  addLog(lang === 'KO' ? `[공유 마법사 실행] ${desc}` : `[Sharing Wizard Step] ${desc}`, 'command');
                }
                const res = await runSystemAction('sharing-wizard-step', { mode, stepIndex, desc }, `Wizard Step: ${desc}`);
                if (res.success) {
                  if (stepIndex === -1) {
                    addLog(lang === 'KO' ? `[공유 마법사] 초기화 완료` : `[Sharing Wizard] Initialization complete`, 'success');
                  } else if (stepIndex === -2) {
                    addLog(lang === 'KO' ? `[공유 마법사] 마법사 완료` : `[Sharing Wizard] Wizard finished`, 'success');
                  } else {
                    addLog(lang === 'KO' ? `[공유 마법사 완료] ${desc} 성공` : `[Sharing Wizard Success] ${desc} success`, 'success');
                  }
                } else {
                  addLog(lang === 'KO' ? `[공유 마법사 실패] ${desc} 에러: ${res.error || '알 수 없는 오류'}` : `[Sharing Wizard Failed] ${desc} error: ${res.error || 'Unknown error'}`, 'error');
                }
                return { success: res.success, output: res.output, error: res.error };
              }
            });
          }} className="flex-1 py-3.5 bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-black uppercase rounded-2xl transition-all shadow-xl active:scale-95">{t.sharing.startWizard}</button>
            <button onClick={() => {
            openModal('SETUP_WIZARD', { 
              mode: 'stop_host', 
              onFinish: syncSharingPolicies,
              runCommand: async (mode: any, stepIndex: any, desc: any) => {
                if (stepIndex === -1) {
                  addLog(lang === 'KO' ? `[공유 마법사] 초기화 시작 (${mode})` : `[Sharing Wizard] Initialization started (${mode})`, 'info');
                } else if (stepIndex === -2) {
                  addLog(lang === 'KO' ? `[공유 마법사] 마법사 설정 마무리 중` : `[Sharing Wizard] Finalizing wizard settings`, 'info');
                } else {
                  addLog(lang === 'KO' ? `[공유 마법사 실행] ${desc}` : `[Sharing Wizard Step] ${desc}`, 'command');
                }
                const res = await runSystemAction('sharing-wizard-step', { mode, stepIndex, desc }, `Wizard Step: ${desc}`);
                if (res.success) {
                  if (stepIndex === -1) {
                    addLog(lang === 'KO' ? `[공유 마법사] 초기화 완료` : `[Sharing Wizard] Initialization complete`, 'success');
                  } else if (stepIndex === -2) {
                    addLog(lang === 'KO' ? `[공유 마법사] 마법사 완료` : `[Sharing Wizard] Wizard finished`, 'success');
                  } else {
                    addLog(lang === 'KO' ? `[공유 마법사 완료] ${desc} 성공` : `[Sharing Wizard Success] ${desc} success`, 'success');
                  }
                } else {
                  addLog(lang === 'KO' ? `[공유 마법사 실패] ${desc} 에러: ${res.error || '알 수 없는 오류'}` : `[Sharing Wizard Failed] ${desc} error: ${res.error || 'Unknown error'}`, 'error');
                }
                return { success: res.success, output: res.output, error: res.error };
              }
            });
          }} className="flex-1 py-3.5 bg-rose-900/40 hover:bg-rose-600 border border-rose-500/40 text-rose-100 text-[11px] font-black uppercase rounded-2xl transition-all shadow-xl active:scale-95">{t.sharing.stopWizard}</button>
          </div>
        </div>

        <div className="bg-slate-900/50 border border-white/5 rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SYSTEM_ICONS.FolderOpen className="w-5 h-5 text-blue-400" />
              <h3 className="text-[11px] font-black text-slate-300 uppercase tracking-wider">{t.sharing.sharedList}</h3>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setShowPermModal(true)} className="px-3 py-1.5 bg-indigo-900/30 border border-indigo-500/30 text-indigo-400 text-[9px] font-black uppercase rounded-xl hover:bg-indigo-600 hover:text-white transition-all shadow-lg flex items-center gap-2">
                <SYSTEM_ICONS.Shield className="w-3 h-3" />
                {lang === 'KO' ? 'NTFS 권한 수리 (선택)' : 'REPAIR PERMS (SELECT)'}
              </button>
              <button onClick={() => syncSharingPolicies()} className="p-1.5 hover:bg-white/5 rounded-lg text-slate-500 hover:text-white transition-all">
                <SYSTEM_ICONS.Refresh className={`w-4 h-4 ${loadingStates['sync'] ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
          <div className="space-y-2 relative">
            {showPermModal && (
              <div className="absolute inset-0 z-50 bg-slate-900/90 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center p-6 animate-in fade-in zoom-in-95 duration-200">
                <h4 className="text-white font-black uppercase text-lg mb-2">{lang === 'KO' ? '권한 수준 선택' : 'SELECT PERMISSION LEVEL'}</h4>
                <p className="text-slate-400 text-[10px] mb-6 text-center max-w-xs">
                  {selectedShares.size > 0 
                    ? (lang === 'KO' ? `선택된 ${selectedShares.size}개 폴더에 적용할 권한을 선택하세요.` : `Apply to ${selectedShares.size} selected folders.`)
                    : (lang === 'KO' ? '선택된 폴더가 없습니다. 전체 폴더에 적용하시겠습니까?' : 'No selection. Apply to ALL folders?')}
                </p>
                <div className="flex gap-4 w-full max-w-sm">
                  <button onClick={() => handleFixNtfsPermissions('READ')} className="flex-1 py-3 bg-blue-600 hover:bg-blue-500 rounded-xl text-white font-black text-[10px] uppercase shadow-lg transition-transform active:scale-95">
                    {lang === 'KO' ? '읽기 전용 (Read)' : 'READ ONLY'}
                  </button>
                  <button onClick={() => handleFixNtfsPermissions('WRITE')} className="flex-1 py-3 bg-rose-600 hover:bg-rose-500 rounded-xl text-white font-black text-[10px] uppercase shadow-lg transition-transform active:scale-95">
                    {lang === 'KO' ? '읽기/쓰기 (Modify)' : 'READ / WRITE'}
                  </button>
                </div>
                <button onClick={() => setShowPermModal(false)} className="mt-4 text-slate-500 hover:text-white text-[10px] uppercase font-bold underline decoration-slate-700 underline-offset-4">
                  {lang === 'KO' ? '취소' : 'CANCEL'}
                </button>
              </div>
            )}
            {sharedFolders.length > 0 ? (
              sharedFolders.map((folder, idx) => (
                <div 
                  key={idx} 
                  onClick={() => toggleShareSelection(folder.Name)}
                  className={`flex items-center justify-between p-4 border rounded-2xl transition-all cursor-pointer group ${selectedShares.has(folder.Name) ? 'bg-indigo-900/20 border-indigo-500/50' : 'bg-black/40 border-white/5 hover:bg-black/60'}`}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0 pr-4">
                    <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${selectedShares.has(folder.Name) ? 'bg-indigo-500 border-indigo-500' : 'border-slate-600 bg-transparent'}`}>
                      {selectedShares.has(folder.Name) && <SYSTEM_ICONS.Success className="w-3 h-3 text-white" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                         <div className="flex items-center gap-2">
                           <span className={`text-[12px] font-black uppercase ${selectedShares.has(folder.Name) ? 'text-indigo-300' : 'text-emerald-400'}`}>{folder.Name}</span>
                           {folder.Description && <span className="text-[9px] text-slate-500 italic">({folder.Description})</span>}
                           {folder.ShareState && (
                             <span className={`text-[8px] font-black px-1.5 py-0.5 rounded uppercase tracking-widest ${folder.ShareState === 'Online' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                               {folder.ShareState}
                             </span>
                           )}
                           {folder.FolderEnumerationMode === 'AccessBased' && (
                             <span className="text-[8px] font-black px-1.5 py-0.5 rounded uppercase tracking-widest bg-blue-500/20 text-blue-400" title="Access Based Enumeration">ABE ON</span>
                           )}
                         </div>
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 text-[10px] text-slate-500 font-mono" title={folder.Path}>
                        <span className="text-blue-500/50">PATH:</span>
                        <span className="truncate">{folder.Path}</span>
                        <div className="flex items-center ml-2 gap-1">
                          <button onClick={(e) => { e.stopPropagation(); runSystemAction('open-share-path', { cmd: { ps: `Invoke-Item -Path "${folder.Path}" -ErrorAction SilentlyContinue`, cmd: `explorer "${folder.Path}"` } }, 'OPEN_SHARE_PATH', true); }} className="px-2 py-0.5 bg-white/5 hover:bg-white/10 text-slate-300 text-[8px] rounded uppercase flex items-center gap-1 font-bold transition-colors">
                             <SYSTEM_ICONS.FolderOpen className="w-2.5 h-2.5"/> {lang === 'KO' ? '열기' : 'OPEN'}
                          </button>
                          <button onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(folder.Path); addLog(lang === 'KO' ? '경로가 복사되었습니다.' : 'Path copied.', 'success'); }} className="px-2 py-0.5 bg-white/5 hover:bg-white/10 text-slate-300 text-[8px] rounded uppercase flex items-center gap-1 font-bold transition-colors">
                             <SYSTEM_ICONS.Save className="w-2.5 h-2.5"/> {lang === 'KO' ? '복사' : 'COPY'}
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1 mt-2 pt-2 border-t border-white/5">
                        <div className="flex items-center justify-between text-[9px] bg-black/20 px-2 py-1 rounded">
                          <span className="text-emerald-500/70 font-black uppercase tracking-tighter">SHARE PERMS:</span>
                          <span className="text-slate-400 truncate max-w-[150px]" title={folder.SharePerms || 'N/A'}>{folder.SharePerms || 'N/A'}</span>
                        </div>
                        <div className="flex items-center justify-between text-[9px] bg-black/20 px-2 py-1 rounded">
                          <span className="text-amber-500/70 font-black uppercase tracking-tighter">NTFS OWNER:</span>
                          <span className="text-slate-400 truncate max-w-[150px]" title={folder.NtfsOwner || 'N/A'}>{folder.NtfsOwner || 'N/A'}</span>
                        </div>
                        {folder.CachingMode && (
                          <div className="flex items-center justify-between text-[9px] bg-black/20 px-2 py-1 rounded col-span-1 md:col-span-2">
                            <span className="text-blue-500/70 font-black uppercase tracking-tighter">CACHING MODE:</span>
                            <span className="text-slate-400 truncate">{folder.CachingMode}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <button onClick={(e) => { e.stopPropagation(); handleStopShare(folder.Name); }} className="px-3 py-1.5 bg-rose-900/20 border border-rose-500/20 text-rose-400 text-[9px] font-black uppercase rounded-xl hover:bg-rose-600 hover:text-white transition-all opacity-0 group-hover:opacity-100 shadow-lg">{t.sharing.stopShare}</button>
                </div>
              ))
            ) : (
              <div className="py-12 text-center border-2 border-dashed border-white/5 rounded-3xl">
                <SYSTEM_ICONS.FolderOpen className="w-8 h-8 text-slate-700 mx-auto mb-3" />
                <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest">{t.sharing.noShares}</p>
              </div>
            )}
          </div>
        </div>
        
        <div className="bg-slate-900/40 border border-white/5 rounded-3xl p-6 space-y-6">
          <div className="flex items-center gap-2">
            <SYSTEM_ICONS.Shield className="w-5 h-5 text-emerald-500" />
            <h3 className="text-[11px] font-black text-slate-300 uppercase tracking-wider">{t.sharing.securitySection}</h3>
          </div>
          <div className="grid grid-cols-1 gap-4">
            <ToggleCard 
              icon={<SYSTEM_ICONS.Lock />} 
              title={t.sharing.advancedSharing} 
              description={t.sharing.advancedSharingDesc} 
              isOn={states.advancedSharing} 
              onLabel={lang === 'KO' ? '고급 공유 (ON)' : 'ADVANCED (ON)'}
              offLabel={lang === 'KO' ? '단순 마법사 (OFF)' : 'WIZARD (OFF)'}
              onToggle={() => handleToggle('advancedSharing', 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v SharingWizardOn /t REG_DWORD /d 0 /f', 'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced" /v SharingWizardOn /t REG_DWORD /d 1 /f')} 
              isLoading={loadingStates.advancedSharing || isExecuting} 
              isHelpMode={isHelpMode} 
              onShowHelp={onShowHelp} 
              helpKey="advancedSharing" 
            />
            <ToggleCard 
              icon={<SYSTEM_ICONS.Shield />} 
              title={t.sharing.pathDisclosure} 
              description={t.sharing.pathDisclosureDesc} 
              isOn={states.pathProtection} 
              onLabel={lang === 'KO' ? '상위경로 차단 (ON)' : 'PROTECTED (ON)'}
              offLabel={lang === 'KO' ? '경로 노출 (OFF)' : 'EXPOSED (OFF)'}
              onToggle={() => handleToggle('pathProtection', 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Services\\LanmanServer\\Parameters" /v NoPathDisclosure /t REG_DWORD /d 1 /f', 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Services\\LanmanServer\\Parameters" /v NoPathDisclosure /t REG_DWORD /d 0 /f', true)} 
              isLoading={loadingStates.pathProtection || isExecuting} 
              isHelpMode={isHelpMode} 
              onShowHelp={onShowHelp} 
              helpKey="pathProtection" 
            />
          </div>
        </div>

        <AccordionSection 
          title={`${t.sharing.serviceControlTitle} (HOST)`} 
          icon={<SYSTEM_ICONS.Bolt className="w-4 h-4 text-amber-500" />} 
          textClass="text-[10px] text-slate-400"
        >
          {['LanmanServer', 'fdPHost', 'FDResPub', 'SSDPSrv', 'upnphost'].map(s => (
            <ToggleCard 
              key={s} 
              icon={<SYSTEM_ICONS.Shield />} 
              title={s} 
              description={`System Service: ${s}`} 
              isOn={serviceStatus[s] === 'Running'} 
              onLabel={lang === 'KO' ? '실행 중 (ON)' : 'RUNNING (ON)'}
              offLabel={lang === 'KO' ? '중지됨 (OFF)' : 'STOPPED (OFF)'}
              onToggle={() => toggleSpecificService(s)} 
              isLoading={loadingStates[s] || isExecuting} 
              isHelpMode={isHelpMode} 
              onShowHelp={onShowHelp} 
            />
          ))}
        </AccordionSection>

        <div className="grid grid-cols-1 gap-4 pt-2">
          <ToggleCard 
            icon={<SYSTEM_ICONS.Shield />} 
            title={lang === 'KO' ? '암호 보호 공유 (보안 자격 증명)' : 'Password Protected Sharing'} 
            description={lang === 'KO' ? '네트워크 공유 접근 시 Windows 계정 및 암호 확인을 요구합니다. 끄면(왼쪽) 암호 없이 누구나 즉시 접근 가능합니다.' : 'Requires Windows user account and password to access shared folders. Turn off (left) to allow anonymous passwordless access.'} 
            isOn={states.passwordSharing} 
            onLabel={lang === 'KO' ? '암호 보호 켬 (ON)' : 'PROTECTED (ON)'}
            offLabel={lang === 'KO' ? '무암호 허용 (OFF)' : 'ANONYMOUS (OFF)'}
            onToggle={() => handleToggle('passwordSharing', 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Lsa" /v everyoneincludesanonymous /t REG_DWORD /d 0 /f', 'reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Lsa" /v everyoneincludesanonymous /t REG_DWORD /d 1 /f')} 
            isLoading={loadingStates.passwordSharing || isExecuting} 
            isHelpMode={isHelpMode} 
            onShowHelp={onShowHelp} 
            helpKey="passwordSharing" 
          />
          <ActionCard icon={<SYSTEM_ICONS.Refresh />} title={t.sharing.repairServices} description={t.sharing.repairServicesDesc} colorClass="blue" onClick={() => runSystemAction('sharing-repair-hosting-services', {}, 'Repairing Hosting Services').then(() => syncSharingPolicies())} isLoading={isExecuting} isHelpMode={isHelpMode} onShowHelp={onShowHelp} helpKey="repairServices" />
        </div>
      </section>
      )}

      {/* 💻 클라이언트 모드 (다른 PC의 공유 폴더에 접속) & 진단 도구 */}
      {(selectedFilter === 'ALL' || selectedFilter === 'CLIENT' || selectedFilter === 'TOOLS') && (categoryCounts.client > 0 || categoryCounts.tools > 0 || !cardSearchQuery) && (
      <section className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-3">
            <div className="w-1.5 h-4 bg-blue-500 rounded-full"></div>
            <h2 className="text-[11px] font-black text-blue-500 uppercase tracking-widest">{t.sharing.clientSection}</h2>
          </div>
          <div className="px-2 py-0.5 bg-rose-500/20 border border-rose-500/30 rounded text-[9px] font-black text-rose-400 uppercase tracking-widest">REBOOT REQUIRED</div>
        </div>
        <div 
          data-tooltip-title={t.sharing.clientWizard}
          data-tooltip-desc={t.sharing.clientWizardDesc}
          className="p-6 bg-blue-900/10 border border-blue-500/30 rounded-3xl flex flex-col md:flex-row items-center justify-between gap-6 shadow-2xl shadow-blue-900/10"
        >
          <div className="flex items-center gap-5">
            <div className="p-4 bg-blue-600 rounded-2xl shadow-lg shadow-blue-600/30"><SYSTEM_ICONS.Bolt className="w-8 h-8 text-white" /></div>
            <div>
              <h3 className="text-[11px] font-black text-white uppercase italic tracking-widest">{t.sharing.clientWizard}</h3>
              <p className="text-[10px] text-slate-400 mt-2 leading-relaxed">{t.sharing.clientWizardDesc}</p>
            </div>
          </div>
          <div className="flex flex-col gap-3 shrink-0">
            <button onClick={() => {
              openModal('SETUP_WIZARD', { 
                mode: 'client', 
                onFinish: syncSharingPolicies,
                runCommand: async (mode: any, stepIndex: any, desc: any) => {
                  if (stepIndex === -1) {
                    addLog(lang === 'KO' ? `[공유 마법사] 초기화 시작 (${mode})` : `[Sharing Wizard] Initialization started (${mode})`, 'info');
                  } else if (stepIndex === -2) {
                    addLog(lang === 'KO' ? `[공유 마법사] 마법사 설정 마무리 중` : `[Sharing Wizard] Finalizing wizard settings`, 'info');
                  } else {
                    addLog(lang === 'KO' ? `[공유 마법사 실행] ${desc}` : `[Sharing Wizard Step] ${desc}`, 'command');
                  }
                  const res = await runSystemAction('sharing-wizard-step', { mode, stepIndex, desc }, `Wizard Step: ${desc}`);
                  if (res.success) {
                    if (stepIndex === -1) {
                      addLog(lang === 'KO' ? `[공유 마법사] 초기화 완료` : `[Sharing Wizard] Initialization complete`, 'success');
                    } else if (stepIndex === -2) {
                      addLog(lang === 'KO' ? `[공유 마법사] 마법사 완료` : `[Sharing Wizard] Wizard finished`, 'success');
                    } else {
                      addLog(lang === 'KO' ? `[공유 마법사 완료] ${desc} 성공` : `[Sharing Wizard Success] ${desc} success`, 'success');
                    }
                  } else {
                    addLog(lang === 'KO' ? `[공유 마법사 실패] ${desc} 에러: ${res.error || '알 수 없는 오류'}` : `[Sharing Wizard Failed] ${desc} error: ${res.error || 'Unknown error'}`, 'error');
                  }
                  return { success: res.success, output: res.output, error: res.error };
                }
              });
            }} className="whitespace-nowrap px-8 py-3.5 bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-black uppercase rounded-2xl transition-all shadow-xl active:scale-95">{t.sharing.startWizard}</button>
            <button onClick={() => {
              openModal('SETUP_WIZARD', { 
                mode: 'restore_client', 
                onFinish: syncSharingPolicies,
                runCommand: async (mode: any, stepIndex: any, desc: any) => {
                  if (stepIndex === -1) {
                    addLog(lang === 'KO' ? `[공유 마법사] 초기화 시작 (${mode})` : `[Sharing Wizard] Initialization started (${mode})`, 'info');
                  } else if (stepIndex === -2) {
                    addLog(lang === 'KO' ? `[공유 마법사] 마법사 설정 마무리 중` : `[Sharing Wizard] Finalizing wizard settings`, 'info');
                  } else {
                    addLog(lang === 'KO' ? `[공유 마법사 실행] ${desc}` : `[Sharing Wizard Step] ${desc}`, 'command');
                  }
                  const res = await runSystemAction('sharing-wizard-step', { mode, stepIndex, desc }, `Wizard Step: ${desc}`);
                  if (res.success) {
                    if (stepIndex === -1) {
                      addLog(lang === 'KO' ? `[공유 마법사] 초기화 완료` : `[Sharing Wizard] Initialization complete`, 'success');
                    } else if (stepIndex === -2) {
                      addLog(lang === 'KO' ? `[공유 마법사] 마법사 완료` : `[Sharing Wizard] Wizard finished`, 'success');
                    } else {
                      addLog(lang === 'KO' ? `[공유 마법사 완료] ${desc} 성공` : `[Sharing Wizard Success] ${desc} success`, 'success');
                    }
                  } else {
                    addLog(lang === 'KO' ? `[공유 마법사 실패] ${desc} 에러: ${res.error || '알 수 없는 오류'}` : `[Sharing Wizard Failed] ${desc} error: ${res.error || 'Unknown error'}`, 'error');
                  }
                  return { success: res.success, output: res.output, error: res.error };
                }
              });
            }} className="whitespace-nowrap px-8 py-2 bg-rose-900/40 hover:bg-rose-600 border border-rose-500/30 text-rose-100 text-[9px] font-black uppercase rounded-xl transition-all">{t.sharing.clientRestore}</button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 pt-2">
          <ToggleCard 
            icon={<SYSTEM_ICONS.Bolt />} 
            title={t.sharing.smb1} 
            description={t.sharing.smb1Desc} 
            isOn={states.smb1} 
            onLabel={lang === 'KO' ? '호환 활성 (ON)' : 'ENABLED (ON)'}
            offLabel={lang === 'KO' ? '보안 차단 (OFF)' : 'DISABLED (OFF)'}
            onToggle={() => handleToggle('smb1', 'Enable-WindowsOptionalFeature -Online -FeatureName "SMB1Protocol" -NoRestart', 'Disable-WindowsOptionalFeature -Online -FeatureName "SMB1Protocol" -NoRestart', true)} 
            isLoading={loadingStates.smb1 || isExecuting} 
            badge="REBOOT" 
          />
          <ToggleCard 
            icon={<SYSTEM_ICONS.Success />} 
            title={t.sharing.smbSigning} 
            description={t.sharing.smbSigningDesc} 
            isOn={states.smbSigning} 
            onLabel={lang === 'KO' ? '서명 해제 (ON)' : 'BYPASS (ON)'}
            offLabel={lang === 'KO' ? '서명 필수 (OFF)' : 'ENFORCE (OFF)'}
            onToggle={() => handleToggle('smbSigning', 'Set-SmbServerConfiguration -RequireSecuritySignature $false -Force; Set-SmbClientConfiguration -RequireSecuritySignature $false -Force', 'Set-SmbServerConfiguration -RequireSecuritySignature $true -Force; Set-SmbClientConfiguration -RequireSecuritySignature $true -Force')} 
            isLoading={loadingStates.smbSigning || isExecuting} 
          />
          
          <ToggleCard 
            icon={<SYSTEM_ICONS.Warning />} 
            title={t.sharing.netDiscovery} 
            description={t.sharing.netDiscoveryDesc} 
            isOn={states.netDiscovery} 
            onLabel={lang === 'KO' ? '탐색 켜짐 (ON)' : 'ENABLED (ON)'}
            offLabel={lang === 'KO' ? '탐색 꺼짐 (OFF)' : 'DISABLED (OFF)'}
            onToggle={() => handleToggle('netDiscovery', 
              '# NATIVE SYSTEM COMMANDS: Activate Network Discovery\n$svcs = "fdPHost", "FDResPub", "SSDPSrv", "upnphost"; foreach($s in $svcs) { Set-Service -Name $s -StartupType Automatic; Start-Service -Name $s -ErrorAction SilentlyContinue }; netsh advfirewall firewall set rule group="@FirewallAPI.dll,-28502" new enable=Yes; netsh advfirewall firewall set rule group="@FirewallAPI.dll,-28537" new enable=Yes; netsh advfirewall firewall set rule group="@FirewallAPI.dll,-31267" new enable=Yes', 
              '# NATIVE SYSTEM COMMANDS: Deactivate Network Discovery\nnetsh advfirewall firewall set rule group="@FirewallAPI.dll,-28502" new enable=No; netsh advfirewall firewall set rule group="@FirewallAPI.dll,-28537" new enable=No; netsh advfirewall firewall set rule group="@FirewallAPI.dll,-31267" new enable=No; $svcs = "fdPHost", "FDResPub"; foreach($s in $svcs) { Stop-Service -Name $s -Force -ErrorAction SilentlyContinue }'
            )} 
            isLoading={loadingStates.netDiscovery || isExecuting}
          />
          
          <ToggleCard 
            icon={<SYSTEM_ICONS.Bolt />} 
            title={t.sharing.netbios} 
            description={t.sharing.netbiosDesc} 
            isOn={states.netbios} 
            onLabel={lang === 'KO' ? '강제 켬 (ON)' : 'FORCED ON'}
            offLabel={lang === 'KO' ? '기본값 (OFF)' : 'DEFAULT'}
            onToggle={() => handleToggle('netbios', 
              '# BYPASS MODE: Force Enable NetBIOS via Registry\n$path = "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\NetBT\\Parameters\\Interfaces"; Get-ChildItem $path | ForEach-Object { Set-ItemProperty -Path $_.PSPath -Name "NetbiosOptions" -Value 1 -Force -ErrorAction SilentlyContinue }; Write-Output "NetBIOS Forced to ON in Registry"', 
              '# BYPASS MODE: Force Disable NetBIOS via Registry\n$path = "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\NetBT\\Parameters\\Interfaces"; Get-ChildItem $path | ForEach-Object { Set-ItemProperty -Path $_.PSPath -Name "NetbiosOptions" -Value 2 -Force -ErrorAction SilentlyContinue }; Write-Output "NetBIOS Forced to OFF in Registry"'
            )} 
            isLoading={loadingStates.netbios || isExecuting}
          />
        </div>

        <AccordionSection 
          title={`${t.sharing.serviceControlTitle} (CLIENT)`} 
          icon={<SYSTEM_ICONS.Bolt className="w-4 h-4 text-blue-500" />} 
          textClass="text-[10px] text-slate-400"
          extraHeader={
            <button onClick={() => syncSharingPolicies()} className={`text-[9px] font-black uppercase tracking-widest text-blue-400 hover:text-blue-300 flex items-center gap-1.5 ${loadingStates['sync'] ? 'animate-pulse opacity-50' : ''}`}>
              <SYSTEM_ICONS.Refresh className={`w-3.5 h-3.5 ${loadingStates['sync'] ? 'animate-spin' : ''}`} />
              {lang === 'KO' ? '새로고침' : 'REFRESH'}
            </button>
          }
        >
          {['LanmanWorkstation', 'lmhosts', 'Dhcp', 'Dnscache', 'NlaSvc', 'WebClient'].map(s => (
            <ToggleCard 
              key={s} 
              icon={<SYSTEM_ICONS.Bolt />} 
              title={s} 
              description={`Client Service: ${s}`} 
              isOn={serviceStatus[s] === 'Running'} 
              onLabel={lang === 'KO' ? '실행 중 (ON)' : 'RUNNING'}
              offLabel={lang === 'KO' ? '중지됨 (OFF)' : 'STOPPED'}
              onToggle={() => toggleSpecificService(s)} 
              isLoading={loadingStates[s] || isExecuting} 
            />
          ))}
        </AccordionSection>

        <div className="space-y-4">
          <div className="bg-blue-950/20 border border-blue-500/20 rounded-3xl p-6 flex items-center justify-between">
              <div className="flex items-center gap-4">
                  <div className="p-3 bg-blue-600/20 rounded-2xl"><SYSTEM_ICONS.Monitor className="w-6 h-6 text-blue-400" /></div>
                  <div>
                      <h4 className="text-[11px] font-black text-white uppercase tracking-widest">{t.sharing.netDiscoverySettings}</h4>
                      <p className="text-[9px] text-slate-500 mt-1">{t.sharing.netDiscoverySettingsDesc}</p>
                  </div>
              </div>
              <button 
                  onClick={() => runSystemAction('sharing-open-windows-sharing-settings', {}, 'Opening Windows Sharing Settings', true)}
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-black uppercase rounded-xl transition-all shadow-lg active:scale-95"
              >
                  {lang === 'KO' ? '윈도우 설정 페이지 열기' : 'Open Settings Page'}
              </button>
          </div>

          <div className="bg-blue-950/20 border border-blue-500/20 rounded-3xl p-6 flex items-center justify-between">
              <div className="flex items-center gap-4">
                  <div className="p-3 bg-indigo-600/20 rounded-2xl"><SYSTEM_ICONS.FolderOpen className="w-6 h-6 text-indigo-400" /></div>
                  <div>
                      <h4 className="text-[11px] font-black text-white uppercase tracking-widest">{t.sharing.openNetwork}</h4>
                      <p className="text-[9px] text-slate-500 mt-1">{t.sharing.openNetworkDesc}</p>
                  </div>
              </div>
              <button 
                  onClick={async () => {
                    addLog(t.sharing.openNetwork, 'info');
                    await runSystemAction('sharing-open-network-places', { cmd: { ps: 'explorer.exe shell:NetworkPlacesFolder', cmd: 'explorer.exe shell:NetworkPlacesFolder' } }, 'SHARING_OPEN_NETWORK_PLACES', true);
                  }}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase rounded-xl transition-all shadow-lg active:scale-95"
              >
                  {lang === 'KO' ? '네트워크 탐색기 열기' : 'Open Network Explorer'}
              </button>
          </div>

          {/* Ping Test Tool */}
          <div className="p-5 bg-black/40 border border-white/5 rounded-2xl space-y-4">
            <div className="flex items-center gap-2">
              <SYSTEM_ICONS.Activity className="w-4 h-4 text-blue-400" />
              <h4 className="text-[10px] font-black text-white uppercase tracking-widest">{t.sharing.pingTest}</h4>
              {isHelpMode && onShowHelp && (
                <button onClick={() => onShowHelp('pingIpScan')} className="p-1 hover:bg-white/10 rounded-lg text-blue-400 transition-all" title="Help">
                  <SYSTEM_ICONS.Question className="w-3 h-3" />
                </button>
              )}
            </div>
            <div className="flex gap-2 items-center">
              <div className="relative flex-1">
                <input 
                  type="text" 
                  placeholder="e.g. 192.168.0.10 or PC-NAME"
                  value={pingTarget}
                  onChange={(e) => setPingTarget(e.target.value)}
                  className="w-full bg-slate-800 border border-white/10 rounded-xl pl-4 pr-16 py-2.5 text-xs font-mono text-white outline-none focus:border-blue-500"
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <button 
                    onClick={async () => {
                      try {
                        const text = await navigator.clipboard.readText();
                        if (text) {
                          setPingTarget(text.trim());
                          addLog(lang === 'KO' ? "핑 대상 주소를 붙여넣었습니다." : "Pasted ping target.", 'info');
                        }
                      } catch (e) {}
                    }}
                    className="p-1 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-all"
                    title={lang === 'KO' ? '붙여넣기' : 'Paste'}
                  >
                    <PasteIcon className="w-3.5 h-3.5" />
                  </button>
                  <button 
                    onClick={() => {
                      if (pingTarget) {
                        navigator.clipboard.writeText(pingTarget);
                        addLog(lang === 'KO' ? "핑 대상 주소를 복사했습니다." : "Copied ping target.", 'info');
                      }
                    }}
                    className="p-1 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-all"
                    title={lang === 'KO' ? '복사' : 'Copy'}
                    disabled={!pingTarget}
                  >
                    <CopyIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <button onClick={handlePingTest} disabled={isPinging || !pingTarget} className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 rounded-xl text-[10px] font-black uppercase tracking-wider shrink-0 transition-all active:scale-95">
                {isPinging ? '...' : 'PING'}
              </button>
            </div>
            {pingResults && (
              <div className="relative">
                <pre className="text-[9px] font-mono text-emerald-400 bg-black/60 p-3 pr-14 rounded-lg whitespace-pre-wrap max-h-48 overflow-y-auto">{pingResults}</pre>
                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(pingResults);
                    addLog(lang === 'KO' ? "핑 테스트 결과를 복사했습니다." : "Copied ping test results.", 'info');
                  }}
                  className="absolute top-2 right-2 px-2 py-1 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white text-[8px] font-black uppercase rounded border border-white/5 transition-all"
                  title={lang === 'KO' ? '결과 복사' : 'Copy Results'}
                >
                  {lang === 'KO' ? '복사' : 'COPY'}
                </button>
              </div>
            )}
          </div>

          {/* IP Resolve & Scan Tool */}
          <div className="p-5 bg-black/40 border border-white/5 rounded-2xl space-y-4">
              <div className="flex items-center gap-2 mb-1">
                  <SYSTEM_ICONS.Signal className="w-4 h-4 text-blue-400" />
                  <h4 className="text-[10px] font-black text-white uppercase tracking-widest">
                    {lang === 'KO' ? '컴퓨터 이름으로 IP 및 Port 445 스캔' : 'Resolve IP & Scan Port 445'}
                  </h4>
                  {isHelpMode && onShowHelp && (
                    <button onClick={() => onShowHelp('pingIpScan')} className="p-1 hover:bg-white/10 rounded-lg text-blue-400 transition-all" title="Help">
                      <SYSTEM_ICONS.Question className="w-3 h-3" />
                    </button>
                  )}
              </div>
              <p className="text-[9px] text-slate-500">{t.sharing.ipResolveDesc}</p>
              <div className="flex flex-col md:flex-row gap-2 items-center">
                  <div className="relative flex-1 w-full">
                      <input 
                          type="text" 
                          placeholder={t.sharing.ipResolvePlaceholder}
                          value={resolveName}
                          onChange={(e) => setResolveName(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleResolveIP()}
                          className="w-full bg-slate-800 border border-white/10 rounded-xl pl-4 pr-16 py-3 text-xs font-mono text-white outline-none focus:border-blue-500 transition-all"
                      />
                      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                          <button 
                            onClick={async () => {
                              try {
                                const text = await navigator.clipboard.readText();
                                if (text) {
                                  setResolveName(text.trim());
                                  addLog(lang === 'KO' ? "조회할 대상을 붙여넣었습니다." : "Pasted resolve target.", 'info');
                                }
                              } catch (e) {}
                            }}
                            className="p-1 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-all"
                            title={lang === 'KO' ? '붙여넣기' : 'Paste'}
                          >
                            <PasteIcon className="w-3.5 h-3.5" />
                          </button>
                          <button 
                            onClick={() => {
                              if (resolveName) {
                                navigator.clipboard.writeText(resolveName);
                                addLog(lang === 'KO' ? "조회할 대상을 복사했습니다." : "Copied resolve target.", 'info');
                              }
                            }}
                            className="p-1 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-all"
                            title={lang === 'KO' ? '복사' : 'Copy'}
                            disabled={!resolveName}
                          >
                            <CopyIcon className="w-3.5 h-3.5" />
                          </button>
                      </div>
                  </div>
                  <button 
                      onClick={handleResolveIP}
                      disabled={isResolving || !resolveName}
                      className="w-full md:w-auto px-6 py-3 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 text-white text-[10px] font-black uppercase rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 shrink-0"
                  >
                      {isResolving ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <SYSTEM_ICONS.Refresh className="w-3 h-3" />}
                      {lang === 'KO' ? '조회 및 스캔' : 'SCAN TARGET'}
                  </button>
              </div>
              
              {resolvedIp && (
                  <div className={`mt-2 p-4 rounded-xl border animate-in slide-in-from-top-2 duration-300 ${resolvedIp === 'ERROR' ? 'bg-rose-950/20 border-rose-500/30' : 'bg-emerald-950/20 border-emerald-500/30'}`}>
                      {resolvedIp === 'ERROR' ? (
                          <div className="flex items-center gap-2 text-rose-400">
                              <SYSTEM_ICONS.Warning className="w-4 h-4" />
                              <span className="text-[10px] font-black uppercase tracking-tight">{t.sharing.ipResolveError}</span>
                          </div>
                      ) : (
                          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                              <div className="flex items-center gap-3">
                                  <div className="p-1.5 bg-emerald-500/20 rounded-lg text-emerald-400"><SYSTEM_ICONS.Success className="w-3.5 h-3.5" /></div>
                                  <div className="flex flex-col">
                                      <span className="text-[8px] text-slate-500 font-black uppercase tracking-widest">Resolved IPv4 Address</span>
                                      <span className="text-lg font-mono font-black text-emerald-400 tracking-tighter">{resolvedIp}</span>
                                  </div>
                              </div>
                              <div className="flex items-center gap-6">
                                <div className="flex flex-col items-end">
                                  <span className="text-[8px] text-slate-500 font-black uppercase tracking-widest">SMB Port 445</span>
                                  <span className={`text-[11px] font-black uppercase tracking-tighter ${port445Status === 'OPEN' ? 'text-emerald-400' : 'text-rose-400'}`}>
                                    {port445Status === 'OPEN' ? (lang === 'KO' ? '통신 가능 (OPEN)' : 'REACHABLE') : (lang === 'KO' ? '통신 차단됨 (CLOSED)' : 'BLOCKED')}
                                  </span>
                                </div>
                                <button 
                                    onClick={() => copyToClipboard(resolvedIp)}
                                    className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase transition-all flex items-center gap-1.5 ${copyStatus ? 'bg-emerald-500 text-white' : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white border border-white/10'}`}
                                >
                                    {copyStatus ? <><SYSTEM_ICONS.Success className="w-3 h-3" /> COPIED</> : <><SYSTEM_ICONS.Save className="w-3 h-3" /> COPY IP</>}
                                </button>
                              </div>
                          </div>
                      )}
                  </div>
              )}
          </div>
        </div>

        <div className="bg-slate-900/40 border border-white/5 rounded-3xl p-6 space-y-8">
          <div className="flex items-center gap-2">
            <SYSTEM_ICONS.Warning className="w-5 h-5 text-amber-500" />
            <h3 className="text-[12px] font-black text-slate-300 uppercase tracking-widest">{t.sharing.clientTroubleTitle}</h3>
          </div>
          
          <div className="grid grid-cols-1 gap-6">
            <div className="p-6 bg-indigo-950/20 border border-indigo-500/30 rounded-3xl flex flex-col items-center justify-between gap-6 shadow-2xl">
              <div className="flex items-center gap-5 w-full">
                <div className="p-4 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-600/30 shrink-0"><SYSTEM_ICONS.Refresh className="w-8 h-8 text-white" /></div>
                <div>
                  <h3 className="text-[11px] font-black text-white uppercase italic tracking-widest">{t.sharing.deepRepairWizard}</h3>
                  <p className="text-[10px] text-slate-400 mt-2 leading-relaxed">{t.sharing.deepRepairWizardDesc}</p>
                </div>
              </div>
              <button onClick={() => {
                openModal('SETUP_WIZARD', { 
                  mode: 'deep_repair', 
                  onFinish: syncSharingPolicies,
                  runCommand: async (mode: any, stepIndex: any, desc: any) => {
                    if (stepIndex === -1) {
                      addLog(lang === 'KO' ? `[공유 마법사] 초기화 시작 (${mode})` : `[Sharing Wizard] Initialization started (${mode})`, 'info');
                    } else if (stepIndex === -2) {
                      addLog(lang === 'KO' ? `[공유 마법사] 마법사 설정 마무리 중` : `[Sharing Wizard] Finalizing wizard settings`, 'info');
                    } else {
                      addLog(lang === 'KO' ? `[공유 마법사 실행] ${desc}` : `[Sharing Wizard Step] ${desc}`, 'command');
                    }
                    const res = await runSystemAction('sharing-wizard-step', { mode, stepIndex, desc }, `Wizard Step: ${desc}`);
                    if (res.success) {
                      if (stepIndex === -1) {
                        addLog(lang === 'KO' ? `[공유 마법사] 초기화 완료` : `[Sharing Wizard] Initialization complete`, 'success');
                      } else if (stepIndex === -2) {
                        addLog(lang === 'KO' ? `[공유 마법사] 마법사 완료` : `[Sharing Wizard] Wizard finished`, 'success');
                      } else {
                        addLog(lang === 'KO' ? `[공유 마법사 완료] ${desc} 성공` : `[Sharing Wizard Success] ${desc} success`, 'success');
                      }
                    } else {
                      addLog(lang === 'KO' ? `[공유 마법사 실패] ${desc} 에러: ${res.error || '알 수 없는 오류'}` : `[Sharing Wizard Failed] ${desc} error: ${res.error || 'Unknown error'}`, 'error');
                    }
                    return { success: res.success, output: res.output, error: res.error };
                  }
                });
              }} className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black uppercase rounded-2xl transition-all shadow-xl active:scale-95">{t.sharing.startWizard}</button>
            </div>

            <div className="p-6 bg-slate-900/40 border border-slate-500/30 rounded-3xl flex flex-col items-center justify-between gap-6 shadow-2xl">
              <div className="flex items-center gap-5 w-full">
                <div className="p-4 bg-slate-700 rounded-2xl shadow-lg shadow-slate-700/30 shrink-0"><SYSTEM_ICONS.Shield className="w-8 h-8 text-white" /></div>
                <div>
                  <h3 className="text-[11px] font-black text-white uppercase italic tracking-widest">{t.sharing.hardeningWizard}</h3>
                  <p className="text-[10px] text-slate-400 mt-2 leading-relaxed">{t.sharing.hardeningWizardDesc}</p>
                </div>
              </div>
              <button onClick={() => {
                openModal('SETUP_WIZARD', { 
                  mode: 'hardening', 
                  onFinish: syncSharingPolicies,
                  runCommand: async (mode: any, stepIndex: any, desc: any) => {
                    if (stepIndex === -1) {
                      addLog(lang === 'KO' ? `[공유 마법사] 초기화 시작 (${mode})` : `[Sharing Wizard] Initialization started (${mode})`, 'info');
                    } else if (stepIndex === -2) {
                      addLog(lang === 'KO' ? `[공유 마법사] 마법사 설정 마무리 중` : `[Sharing Wizard] Finalizing wizard settings`, 'info');
                    } else {
                      addLog(lang === 'KO' ? `[공유 마법사 실행] ${desc}` : `[Sharing Wizard Step] ${desc}`, 'command');
                    }
                    const res = await runSystemAction('sharing-wizard-step', { mode, stepIndex, desc }, `Wizard Step: ${desc}`);
                    if (res.success) {
                      if (stepIndex === -1) {
                        addLog(lang === 'KO' ? `[공유 마법사] 초기화 완료` : `[Sharing Wizard] Initialization complete`, 'success');
                      } else if (stepIndex === -2) {
                        addLog(lang === 'KO' ? `[공유 마법사] 마법사 완료` : `[Sharing Wizard] Wizard finished`, 'success');
                      } else {
                        addLog(lang === 'KO' ? `[공유 마법사 완료] ${desc} 성공` : `[Sharing Wizard Success] ${desc} success`, 'success');
                      }
                    } else {
                      addLog(lang === 'KO' ? `[공유 마법사 실패] ${desc} 에러: ${res.error || '알 수 없는 오류'}` : `[Sharing Wizard Failed] ${desc} error: ${res.error || 'Unknown error'}`, 'error');
                    }
                    return { success: res.success, output: res.output, error: res.error };
                  }
                });
              }} className="w-full py-3.5 bg-slate-700 hover:bg-slate-600 text-white text-[11px] font-black uppercase rounded-2xl transition-all shadow-xl active:scale-95">{t.sharing.startWizard}</button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
             <ActionCard icon={<SYSTEM_ICONS.Lock />} title={t.sharing.authFixTitle} description={t.sharing.authFixDesc} colorClass="red" badge="CLIENT FIX" onClick={handleAuthDeepFix} isLoading={loadingStates.authDeepFix || isExecuting} isHelpMode={isHelpMode} onShowHelp={onShowHelp} />
             <ActionCard icon={<SYSTEM_ICONS.Bolt />} title={t.sharing.logonFix} description={t.sharing.logonFixDesc} colorClass="indigo" badge="HOST FIX" onClick={handleLogonFix} isLoading={loadingStates.logonFix || isExecuting} isHelpMode={isHelpMode} onShowHelp={onShowHelp} />
             <ActionCard icon={<SYSTEM_ICONS.Activity />} title={t.sharing.offlineAdapterDiag} description={t.sharing.offlineAdapterDiagDesc} colorClass="blue" badge="DIAGNOSTIC" onClick={handleOfflineAdapterDiag} isLoading={loadingStates.offlineAdapterDiag || isExecuting} />
          </div>

          {/* ADVANCED TOOLS SECTION */}
          <div className="pt-8 border-t border-white/5">
            <AccordionSection 
              title={lang === 'KO' ? '고급 진단 및 특수 도구' : 'ADVANCED DIAGNOSTICS & TOOLS'} 
              icon={<SYSTEM_ICONS.Activity className="w-5 h-5 text-blue-400" />} 
              textClass="text-[11px] text-slate-300"
            >
              <ActionCard icon={<SYSTEM_ICONS.Refresh />} title={t.sharing.netStackReset} description={t.sharing.netStackResetDesc} colorClass="rose" onClick={handleNetStackReset} isLoading={loadingStates.netStackReset || isExecuting} badge="REBOOT" />
              <ActionCard icon={<SYSTEM_ICONS.Shield />} title={t.sharing.firewallFix} description={t.sharing.firewallFixDesc} colorClass="amber" onClick={handleFirewallDeepFix} isLoading={loadingStates.firewallDeepFix || isExecuting} />
              <ActionCard icon={<SYSTEM_ICONS.Bolt />} title={t.sharing.staticIpWizard} description={t.sharing.staticIpWizardDesc} colorClass="emerald" onClick={handleStaticIpWizard} isLoading={loadingStates.staticIpWizard || isExecuting} />
              <ActionCard icon={<SYSTEM_ICONS.Monitor />} title={t.sharing.masterBrowser} description={t.sharing.masterBrowserDesc} colorClass="blue" onClick={handleMasterBrowserCheck} isLoading={loadingStates.masterBrowserCheck || isExecuting} />
              {masterBrowserInfo && (
                <div className="p-4 bg-blue-950/20 border border-blue-500/30 rounded-2xl animate-in fade-in duration-500">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Master Browser Diagnostic Results</span>
                    <button onClick={() => setMasterBrowserInfo(null)} className="text-slate-500 hover:text-white"><SYSTEM_ICONS.Close className="w-4 h-4" /></button>
                  </div>
                  <pre className="text-[9px] font-mono text-slate-300 whitespace-pre-wrap bg-black/40 p-3 rounded-xl max-h-60 overflow-y-auto custom-scrollbar">{masterBrowserInfo}</pre>
                </div>
              )}
              <ActionCard icon={<SYSTEM_ICONS.Success />} title={t.sharing.workgroupTool} description={t.sharing.workgroupToolDesc} colorClass="indigo" onClick={handleWorkgroupChange} isLoading={loadingStates.workgroupChange || isExecuting} badge="REBOOT" />
              <ActionCard icon={<SYSTEM_ICONS.Lock />} title={t.sharing.guestEnable} description={t.sharing.guestEnableDesc} colorClass="amber" onClick={handleGuestEnable} isLoading={loadingStates.guestEnable || isExecuting} />
              
              <ActionCard icon={<SYSTEM_ICONS.Bolt />} title={t.sharing.smbDirect} description={t.sharing.smbDirectDesc} colorClass="emerald" onClick={handleSmbDirectEnable} isLoading={loadingStates.smbDirectEnable || isExecuting} badge="REBOOT" />
              <ActionCard icon={<SYSTEM_ICONS.Refresh />} title={t.sharing.browsingEngine} description={t.sharing.browsingEngineDesc} colorClass="indigo" onClick={handleBrowsingEngineSwitch} isLoading={loadingStates.browsingEngineSwitch || isExecuting} badge="REBOOT" />
              <ActionCard icon={<SYSTEM_ICONS.Clock />} title={t.sharing.idleTimeout} description={t.sharing.idleTimeoutDesc} colorClass="slate" onClick={handleIdleTimeoutFix} isLoading={loadingStates.idleTimeoutFix || isExecuting} />
              <ActionCard icon={<SYSTEM_ICONS.Signal />} title={t.sharing.jumboPacket} description={t.sharing.jumboPacketDesc} colorClass="blue" onClick={handleJumboPacketTool} isLoading={loadingStates.jumboPacketTool || isExecuting} />
              <ActionCard icon={<SYSTEM_ICONS.Shield />} title={t.sharing.vAdapterFix} description={t.sharing.vAdapterFixDesc} colorClass="rose" onClick={handleVirtualAdapterFix} isLoading={loadingStates.virtualAdapterFix || isExecuting} />
              <ActionCard icon={<SYSTEM_ICONS.Activity />} title={t.sharing.offlineAdapterDiag} description={t.sharing.offlineAdapterDiagDesc} colorClass="indigo" onClick={handleOfflineAdapterDiag} isLoading={loadingStates.offlineAdapterDiag || isExecuting} badge="DIAGNOSTIC" />
              <ActionCard icon={<SYSTEM_ICONS.Lock />} title={t.sharing.llmnrControl} description={t.sharing.llmnrControlDesc} colorClass="amber" onClick={handleLlmnrControl} isLoading={loadingStates.llmnrControl || isExecuting} />

              {offlineAdapterDiagInfo && (
                <div className="p-5 bg-slate-900/90 border border-indigo-500/30 rounded-3xl animate-in fade-in duration-300 space-y-4 shadow-2xl shadow-indigo-950/40">
                  <div className="flex justify-between items-center border-b border-white/5 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400">
                        <SYSTEM_ICONS.Activity className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-black text-white uppercase tracking-wider">
                          {lang === 'KO' ? '오프라인 어댑터 설정 및 IP 충돌 정밀 진단 결과' : 'Offline Adapters & IP Collision Diagnostic Report'}
                        </h4>
                        <p className="text-[10px] text-slate-400">
                          {lang === 'KO' ? `검사 완료 시각: ${offlineAdapterDiagInfo.Timestamp || '최근'}` : `Checked at: ${offlineAdapterDiagInfo.Timestamp || 'Recent'}`}
                        </p>
                      </div>
                    </div>
                    <button onClick={() => setOfflineAdapterDiagInfo(null)} className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors">
                      <SYSTEM_ICONS.Close className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Summary Metric Badges */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 bg-black/40 border border-white/5 rounded-2xl flex flex-col justify-between">
                      <span className="text-[10px] text-slate-400 uppercase font-bold">
                        {lang === 'KO' ? '네트워크 어댑터 현황' : 'Adapter Status'}
                      </span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-lg font-black text-white">{offlineAdapterDiagInfo.TotalAdapters}</span>
                        <span className="text-[11px] text-slate-400 font-medium">
                          {lang === 'KO' ? `(활성 ${offlineAdapterDiagInfo.ActiveCount} / 오프라인 ${offlineAdapterDiagInfo.OfflineCount})` : `(Active ${offlineAdapterDiagInfo.ActiveCount} / Offline ${offlineAdapterDiagInfo.OfflineCount})`}
                        </span>
                      </div>
                    </div>

                    <div className={`p-3 border rounded-2xl flex flex-col justify-between ${
                      offlineAdapterDiagInfo.HasConflict
                        ? 'bg-rose-950/30 border-rose-500/40 text-rose-300'
                        : 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300'
                    }`}>
                      <span className="text-[10px] uppercase font-bold">
                        {lang === 'KO' ? 'IP 충돌 자동 검사' : 'IP Conflict Check'}
                      </span>
                      <div className="flex items-center gap-1.5 mt-1 font-black text-sm">
                        {offlineAdapterDiagInfo.HasConflict ? (
                          <>
                            <SYSTEM_ICONS.Warning className="w-4 h-4 text-rose-400 shrink-0" />
                            <span>{lang === 'KO' ? 'IP 주소 충돌 감지됨!' : 'IP Conflict Detected!'}</span>
                          </>
                        ) : (
                          <>
                            <SYSTEM_ICONS.Success className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span>{lang === 'KO' ? '충돌 없음 (정상)' : 'No Conflict (Healthy)'}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="p-3 bg-black/40 border border-white/5 rounded-2xl flex flex-col justify-between">
                      <span className="text-[10px] text-slate-400 uppercase font-bold">
                        {lang === 'KO' ? 'ARP 이웃 & 이벤트 로그' : 'ARP & Event Log'}
                      </span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-sm font-bold text-slate-200">
                          {lang === 'KO' ? `ARP: ${offlineAdapterDiagInfo.ArpNeighborsCount}개` : `ARP: ${offlineAdapterDiagInfo.ArpNeighborsCount}`}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {lang === 'KO' ? `충돌기록: ${offlineAdapterDiagInfo.EventLogConflicts?.length || 0}건` : `Events: ${offlineAdapterDiagInfo.EventLogConflicts?.length || 0}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Conflict Alert if any */}
                  {offlineAdapterDiagInfo.HasConflict && (
                    <div className="p-4 bg-rose-950/40 border border-rose-500/40 rounded-2xl text-rose-200 text-xs space-y-2">
                      <div className="font-bold flex items-center gap-2">
                        <SYSTEM_ICONS.Warning className="w-4 h-4 text-rose-400" />
                        {lang === 'KO' ? '경고: 네트워크 IP 주소 충돌이 감지되었습니다!' : 'Warning: IP Address Conflict Detected!'}
                      </div>
                      {offlineAdapterDiagInfo.InternalIpDuplicates?.length > 0 && (
                        <div className="space-y-1">
                          <p className="text-[11px] font-semibold text-rose-300">
                            {lang === 'KO' ? '• 내부 어댑터 간 동일 IP 중복 할당:' : '• Duplicate IP on internal adapters:'}
                          </p>
                          {offlineAdapterDiagInfo.InternalIpDuplicates.map((dup, dIdx) => (
                            <div key={dIdx} className="bg-black/40 px-2.5 py-1 rounded text-[10px] font-mono">
                              IP: <span className="text-rose-400 font-bold">{dup.IP}</span> - 어댑터: {dup.Adapters.join(', ')}
                            </div>
                          ))}
                        </div>
                      )}
                      {offlineAdapterDiagInfo.EventLogConflicts?.length > 0 && (
                        <div className="space-y-1">
                          <p className="text-[11px] font-semibold text-rose-300">
                            {lang === 'KO' ? '• 윈도우 시스템 이벤트 로그(Event ID 4199) 충돌 기록:' : '• Windows Event Log (Event ID 4199) Records:'}
                          </p>
                          {offlineAdapterDiagInfo.EventLogConflicts.map((ev, eIdx) => (
                            <div key={eIdx} className="bg-black/40 px-2.5 py-1 rounded text-[10px] font-mono">
                              [{ev.Time}] {ev.Message}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Offline Adapters List */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wide flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-amber-400"></div>
                        {lang === 'KO' ? `오프라인/비활성 어댑터 상세 목록 (${offlineAdapterDiagInfo.OfflineCount}개)` : `Offline / Inactive Adapters (${offlineAdapterDiagInfo.OfflineCount})`}
                      </span>
                    </div>

                    {offlineAdapterDiagInfo.OfflineAdapters?.length > 0 ? (
                      <div className="space-y-2 max-h-56 overflow-y-auto custom-scrollbar pr-1">
                        {offlineAdapterDiagInfo.OfflineAdapters.map((adapter, aIdx) => (
                          <div key={aIdx} className="p-3 bg-black/40 border border-white/5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-200">{adapter.Name}</span>
                                {adapter.Virtual && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                    VIRTUAL
                                  </span>
                                )}
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  {adapter.Status}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-400 font-mono">{adapter.Description}</p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 md:text-right">
                              <div className="bg-slate-900/80 px-2 py-1 rounded-lg border border-white/5">
                                <span className="text-[9px] text-slate-500 mr-1">MAC:</span>
                                <span className="text-[10px] font-mono text-slate-300">{adapter.Mac || 'N/A'}</span>
                              </div>
                              <div className="bg-slate-900/80 px-2 py-1 rounded-lg border border-white/5">
                                <span className="text-[9px] text-slate-500 mr-1">IP 바인딩:</span>
                                <span className="text-[10px] font-mono font-bold text-sky-400">{adapter.IPAddress}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-3 bg-black/20 border border-white/5 rounded-2xl text-center text-[11px] text-slate-400">
                        {lang === 'KO' ? '현재 오프라인 상태의 어댑터가 없습니다. 모든 어댑터가 활성화되어 정상 동작 중입니다.' : 'No offline adapters detected. All network adapters are active.'}
                      </div>
                    )}
                  </div>

                  {/* Active Adapters Quick View */}
                  {offlineAdapterDiagInfo.ActiveAdapters?.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-white/5">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
                        {lang === 'KO' ? `정상 활성(Up) 어댑터 (${offlineAdapterDiagInfo.ActiveCount}개)` : `Active Adapters (${offlineAdapterDiagInfo.ActiveCount})`}
                      </span>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {offlineAdapterDiagInfo.ActiveAdapters.map((act, actIdx) => (
                          <div key={actIdx} className="p-2.5 bg-emerald-950/10 border border-emerald-500/20 rounded-xl flex items-center justify-between text-[11px]">
                            <div>
                              <span className="font-bold text-emerald-300">{act.Name}</span>
                              <div className="text-[9px] text-slate-400 font-mono truncate max-w-[200px]">{act.Description}</div>
                            </div>
                            <div className="text-right font-mono font-bold text-emerald-400 text-[10px]">
                              {act.IPAddress}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quick Fix / Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/5">
                    <button
                      onClick={handleFlushArpRenewIp}
                      disabled={loadingStates.flushArpRenewIp || isExecuting}
                      className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[10px] font-bold uppercase transition-all shadow-md active:scale-95 flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <SYSTEM_ICONS.Refresh className={`w-3.5 h-3.5 ${loadingStates.flushArpRenewIp ? 'animate-spin' : ''}`} />
                      {lang === 'KO' ? 'ARP 캐시 플러시 & IP 갱신' : 'Flush ARP & Renew IP'}
                    </button>
                    <button
                      onClick={handleVirtualAdapterFix}
                      disabled={loadingStates.virtualAdapterFix || isExecuting}
                      className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10 rounded-xl text-[10px] font-bold uppercase transition-all shadow-md active:scale-95 flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <SYSTEM_ICONS.Shield className="w-3.5 h-3.5 text-rose-400" />
                      {lang === 'KO' ? '가상 어댑터 바인딩 교정' : 'Fix Virtual Adapters'}
                    </button>
                    <button
                      onClick={handleOfflineAdapterDiag}
                      disabled={loadingStates.offlineAdapterDiag || isExecuting}
                      className="px-3.5 py-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl text-[10px] font-bold uppercase transition-all ml-auto flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <SYSTEM_ICONS.Activity className={`w-3.5 h-3.5 ${loadingStates.offlineAdapterDiag ? 'animate-spin' : ''}`} />
                      {lang === 'KO' ? '진단 다시 실행' : 'Re-run Diagnostics'}
                    </button>
                  </div>
                </div>
              )}

              {jumboPacketInfo && (
                <div className="p-4 bg-emerald-950/20 border border-emerald-500/30 rounded-2xl animate-in fade-in duration-500">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Jumbo Packet Diagnostic Results</span>
                    <button onClick={() => setJumboPacketInfo(null)} className="text-slate-500 hover:text-white"><SYSTEM_ICONS.Close className="w-4 h-4" /></button>
                  </div>
                  <pre className="text-[9px] font-mono text-slate-300 whitespace-pre-wrap bg-black/40 p-3 rounded-xl max-h-60 overflow-y-auto custom-scrollbar">{jumboPacketInfo}</pre>
                </div>
              )}
            </AccordionSection>
          </div>
        </div>
      </section>
      )}

    </div>
  );
};

export default SharingTab;
