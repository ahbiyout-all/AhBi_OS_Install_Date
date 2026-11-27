import React, { useState, useEffect, useMemo } from 'react';
import { ShieldAlert, Radio, Lock, Unlock, RefreshCw, XCircle, Search, AlertTriangle, CheckCircle2, Server, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { THEMES } from '@/constants';

interface NetworkHardeningTabProps {
  lang: 'KO' | 'EN';
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
  addLog: (msg: string, type?: 'info' | 'error' | 'success' | 'warning' | 'command') => void;
  isExecuting?: boolean;
}

interface NetSession {
  Protocol: string;
  LocalAddress: string;
  ForeignAddress: string;
  State: string;
  PID: string;
  ProcessName: string;
}

interface PortRule {
  port: number;
  nameKo: string;
  nameEn: string;
  descKo: string;
  descEn: string;
  isBlocked: boolean;
}

const VULNERABLE_PORTS = [
  { port: 135, nameKo: 'RPC 엔드포인트 매퍼', nameEn: 'RPC Endpoint Mapper', descKo: '원격 프로시저 호출 취약점 (WannaCry 공격 대상)', descEn: 'Remote Procedure Call vulnerability target' },
  { port: 137, nameKo: 'NetBIOS 이름 서비스', nameEn: 'NetBIOS Name Service', descKo: '로컬 네트워크 이름 확인 및 스니핑 위험', descEn: 'Local network spoofing and sniffing risk' },
  { port: 138, nameKo: 'NetBIOS 데이터그램', nameEn: 'NetBIOS Datagram', descKo: '인증되지 않은 UDP 패킷 유입 위험', descEn: 'Unauthenticated UDP datagram injection' },
  { port: 139, nameKo: 'NetBIOS 세션 서비스', nameEn: 'NetBIOS Session Service', descKo: '파일 및 프린터 공유 취약점 유입 경로', descEn: 'File/Printer sharing vulnerability path' },
  { port: 445, nameKo: 'SMB 직접 호스트', nameEn: 'SMB Direct Host', descKo: '랜섬웨어(WannaCry, NotPetya) 핵심 전파 경로', descEn: 'Primary propagation vector for ransomware' },
  { port: 23, nameKo: 'Telnet 평문 원격 접속', nameEn: 'Telnet Plaintext Service', descKo: '암호화되지 않은 평문 원격 제어 포트', descEn: 'Unencrypted remote shell access' },
  { port: 3389, nameKo: 'RDP 원격 데스크톱', nameEn: 'Remote Desktop Protocol', descKo: '무차별 대입 공격(Brute-force) 최다 대상', descEn: 'Prime target for RDP brute-force attacks' }
];

const NetworkHardeningTab: React.FC<NetworkHardeningTabProps> = ({
  lang,
  runSystemAction,
  addLog,
  isExecuting = false
}) => {
  const { themeId } = useAppStore();
  const theme = THEMES[themeId] || THEMES.black;
  const isLight = theme.isLight ?? false;

  // Card Search & Filter State
  const [cardSearchQuery, setCardSearchQuery] = useState('');
  const [selectedCardFilter, setSelectedCardFilter] = useState<'ALL' | 'PORTS' | 'SESSIONS'>('ALL');

  const [sessions, setSessions] = useState<NetSession[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [portRules, setPortRules] = useState<PortRule[]>([]);
  const [isLoadingRules, setIsLoadingRules] = useState(false);

  // Card filter helper
  const matchCard = (title?: string, description?: string, badge?: string) => {
    if (!cardSearchQuery.trim()) return true;
    const q = cardSearchQuery.toLowerCase();
    return (
      (title && title.toLowerCase().includes(q)) ||
      (description && description.toLowerCase().includes(q)) ||
      (badge && badge.toLowerCase().includes(q))
    );
  };

  const cardCategoryCounts = useMemo(() => {
    const portsMatch = matchCard(
      '인바운드 원클릭 취약 포트 블로커 Inbound Vulnerability Port Blocker RPC NetBIOS SMB Telnet RDP 135 137 138 139 445 23 3389 방화벽',
      'Windows Defender 방화벽 동적 차단 규칙 주입 랜섬웨어 원격 제어 포트 차단'
    );
    const sessionsMatch = matchCard(
      '실시간 외부 연결 세션 매퍼 Live Network Session Mapper netstat TCP IP 포트 프로세스 PID',
      '외부 통신 세션 감시 및 악성 연결 프로세스 즉시 강제 종료 Kill Process'
    );

    const portsCount = portsMatch ? 1 : 0;
    const sessionsCount = sessionsMatch ? 1 : 0;

    return {
      all: portsCount + sessionsCount,
      ports: portsCount,
      sessions: sessionsCount
    };
  }, [cardSearchQuery, lang]);

  const fetchActiveSessions = async () => {
    setIsLoadingSessions(true);
    try {
      const cmd = `
        $conns = Get-NetTCPConnection -State Established,Listen -ErrorAction SilentlyContinue | Select-Object -First 40
        $procs = Get-Process -ErrorAction SilentlyContinue | Group-Object -AsHashTable -AsString -Property Id
        $result = @()
        foreach ($c in $conns) {
          $pname = "Unknown"
          if ($procs.ContainsKey("$($c.OwningProcess)")) {
            $pname = $procs["$($c.OwningProcess)"].ProcessName
          }
          $result += [PSCustomObject]@{
            Protocol = "TCP"
            LocalAddress = "$($c.LocalAddress):$($c.LocalPort)"
            ForeignAddress = "$($c.RemoteAddress):$($c.RemotePort)"
            State = $c.State
            PID = "$($c.OwningProcess)"
            ProcessName = $pname
          }
        }
        $result | ConvertTo-Json -Compress
      `;
      const res = await runSystemAction('fetch-netstat', { cmd }, lang === 'KO' ? '실시간 네트워크 세션 조회 중...' : 'Scanning Active Net Sessions...', true);
      if (res.success && res.output) {
        try {
          const parsed = JSON.parse(res.output.trim());
          const arr = Array.isArray(parsed) ? parsed : [parsed];
          setSessions(arr.map((s: any) => ({
            Protocol: s.Protocol || 'TCP',
            LocalAddress: s.LocalAddress || '',
            ForeignAddress: s.ForeignAddress || '',
            State: s.State || 'ESTABLISHED',
            PID: s.PID || '0',
            ProcessName: s.ProcessName || 'System'
          })));
        } catch (e) {
          console.error("Netstat parse error", e);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingSessions(false);
    }
  };

  const killProcessByPid = async (pid: string, pname: string) => {
    if (pid === '0' || pid === '4') {
      addLog(lang === 'KO' ? '시스템 기본 프로세스는 종료할 수 없습니다.' : 'Cannot terminate System root process.', 'warning');
      return;
    }
    const cmd = `Stop-Process -Id ${pid} -Force -ErrorAction Stop; Write-Host "Killed PID ${pid}" -ForegroundColor Green`;
    const res = await runSystemAction('kill-net-proc', { cmd }, lang === 'KO' ? `세션 프로세스(${pname}, PID: ${pid}) 강제 종료 중...` : `Terminating process ${pname} (PID: ${pid})...`);
    if (res.success) {
      addLog(`Terminated network connection process: ${pname} (PID: ${pid})`, "success");
      fetchActiveSessions();
    }
  };

  const checkFirewallRules = async () => {
    setIsLoadingRules(true);
    try {
      const cmd = `
        $rules = Get-NetFirewallRule -DisplayName "AhBiYout_Block_Port_*" -ErrorAction SilentlyContinue | Get-NetFirewallPortFilter
        $blockedPorts = @()
        if ($rules) {
          foreach ($r in $rules) {
            if ($null -ne $r.LocalPort) { $blockedPorts += [int]$r.LocalPort }
          }
        }
        $blockedPorts | ConvertTo-Json -Compress
      `;
      const res = await runSystemAction('check-fw-rules', { cmd }, lang === 'KO' ? '방화벽 하드닝 규칙 확인 중...' : 'Checking Firewall Hardening Rules...', true);
      let blocked: number[] = [];
      if (res.success && res.output) {
        try {
          const p = JSON.parse(res.output.trim());
          blocked = Array.isArray(p) ? p.map(Number) : [Number(p)];
        } catch {}
      }
      setPortRules(VULNERABLE_PORTS.map(vp => ({
        ...vp,
        isBlocked: blocked.includes(vp.port)
      })));
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingRules(false);
    }
  };

  const togglePortBlock = async (port: number, block: boolean) => {
    // Optimistic UI update
    setPortRules(prev => prev.map(vp => vp.port === port ? { ...vp, isBlocked: block } : vp));

    const ruleName = `AhBiYout_Block_Port_${port}`;
    const desc = block
      ? (lang === 'KO' ? `취약 포트(Port ${port}) 방화벽 인바운드 차단 규칙 생성 중...` : `Blocking Inbound Traffic on Port ${port}...`)
      : (lang === 'KO' ? `포트(Port ${port}) 차단 규칙 해제 중...` : `Unblocking Port ${port}...`);
    
    const cmd = block ? `
      Remove-NetFirewallRule -DisplayName "${ruleName}" -ErrorAction SilentlyContinue
      New-NetFirewallRule -DisplayName "${ruleName}" -Direction Inbound -LocalPort ${port} -Protocol TCP -Action Block -Profile Any -Force | Out-Null
      New-NetFirewallRule -DisplayName "${ruleName}_UDP" -Direction Inbound -LocalPort ${port} -Protocol UDP -Action Block -Profile Any -Force | Out-Null
      Write-Host "Blocked port ${port}" -ForegroundColor Green
    ` : `
      Remove-NetFirewallRule -DisplayName "${ruleName}" -ErrorAction SilentlyContinue
      Remove-NetFirewallRule -DisplayName "${ruleName}_UDP" -ErrorAction SilentlyContinue
      Write-Host "Unblocked port ${port}" -ForegroundColor Yellow
    `;

    try {
      const res = await runSystemAction('toggle-fw-port', { cmd }, desc);
      if (res.success) {
        addLog(`Firewall rule updated for Port ${port}`, "success");
        checkFirewallRules();
      } else {
        setPortRules(prev => prev.map(vp => vp.port === port ? { ...vp, isBlocked: !block } : vp)); // Revert
      }
    } catch {
      setPortRules(prev => prev.map(vp => vp.port === port ? { ...vp, isBlocked: !block } : vp));
    }
  };

  const blockAllVulnerablePorts = async () => {
    // Optimistic UI update
    setPortRules(prev => prev.map(vp => ({ ...vp, isBlocked: true })));

    const cmd = `
      foreach ($portNum in @(135, 137, 138, 139, 445, 23, 3389)) {
        Remove-NetFirewallRule -DisplayName "AhBiYout_Block_Port_$portNum" -ErrorAction SilentlyContinue
        Remove-NetFirewallRule -DisplayName "AhBiYout_Block_Port_$($portNum)_UDP" -ErrorAction SilentlyContinue
        New-NetFirewallRule -DisplayName "AhBiYout_Block_Port_$portNum" -Direction Inbound -LocalPort $portNum -Protocol TCP -Action Block -Profile Any -Force | Out-Null
        New-NetFirewallRule -DisplayName "AhBiYout_Block_Port_$($portNum)_UDP" -Direction Inbound -LocalPort $portNum -Protocol UDP -Action Block -Profile Any -Force | Out-Null
      }
      Write-Host "Successfully blocked all major vulnerable ports!" -ForegroundColor Green
    `;
    try {
      const res = await runSystemAction('block-all-ports', { cmd }, lang === 'KO' ? '모든 7대 취약 원격 포트 일괄 차단 중...' : 'Blocking All 7 Vulnerable Remote Ports...', false, true);
      if (res.success) {
        addLog("All major vulnerable remote ports blocked via Windows Defender Firewall.", "success");
        checkFirewallRules();
      } else {
        checkFirewallRules();
      }
    } catch {
      checkFirewallRules();
    }
  };

  useEffect(() => {
    fetchActiveSessions();
    checkFirewallRules();
  }, []);

  const filteredSessions = sessions.filter(s => 
    s.ProcessName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.ForeignAddress.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.LocalAddress.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.PID.includes(searchQuery)
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Card Section Search & Filter Controls */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={cardSearchQuery}
            onChange={(e) => setCardSearchQuery(e.target.value)}
            placeholder={lang === 'KO' ? '네트워크 보안 기능 검색 (취약 포트, 방화벽 차단, 활성 세션 매퍼, SMB, RDP)...' : 'Search network security cards (Ports, Firewall Block, Active Sessions, SMB, RDP)...'}
            className={`w-full pl-10 pr-10 py-2.5 rounded-2xl text-xs font-medium transition-all outline-none border ${
              isLight
                ? 'bg-white border-slate-200 text-slate-800 placeholder-slate-400 focus:border-rose-500 shadow-sm'
                : 'bg-slate-900/80 border-white/10 text-slate-200 placeholder-slate-500 focus:border-rose-500/50 shadow-inner'
            }`}
          />
          {cardSearchQuery && (
            <button
              onClick={() => setCardSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white rounded-lg transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Category Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {[
            { id: 'ALL', label: lang === 'KO' ? '전체' : 'All', count: cardCategoryCounts.all },
            { id: 'PORTS', label: lang === 'KO' ? '취약 포트 블로커' : 'Port Blocker', count: cardCategoryCounts.ports },
            { id: 'SESSIONS', label: lang === 'KO' ? '활성 세션 매퍼' : 'Session Mapper', count: cardCategoryCounts.sessions },
          ].map(chip => (
            <button
              key={chip.id}
              onClick={() => setSelectedCardFilter(chip.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                selectedCardFilter === chip.id
                  ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20 font-black'
                  : isLight
                    ? 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'
                    : 'bg-slate-800/80 text-slate-400 hover:bg-slate-700/80 hover:text-white border border-white/5'
              }`}
            >
              <span>{chip.label}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                selectedCardFilter === chip.id
                  ? 'bg-white/20 text-white font-mono'
                  : 'bg-white/10 text-slate-400 font-mono'
              }`}>
                {chip.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* No matching cards banner */}
      {cardSearchQuery.trim() && cardCategoryCounts.all === 0 && (
        <div className="p-8 text-center bg-slate-900/30 rounded-3xl border border-white/5 space-y-2">
          <p className="text-sm font-bold text-slate-300">
            {lang === 'KO' ? `"${cardSearchQuery}" 검색 결과가 없습니다.` : `No cards found matching "${cardSearchQuery}".`}
          </p>
          <p className="text-xs text-slate-500">
            {lang === 'KO' ? '검색어를 변경하거나 필터를 초기화해 보세요.' : 'Try adjusting your search query or clearing the filter.'}
          </p>
          <button
            onClick={() => { setCardSearchQuery(''); setSelectedCardFilter('ALL'); }}
            className="mt-2 px-4 py-2 bg-rose-500/20 text-rose-300 text-xs font-bold rounded-xl hover:bg-rose-500/30 transition-all"
          >
            {lang === 'KO' ? '검색 필터 초기화' : 'Reset Search'}
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="p-6 bg-gradient-to-r from-rose-950/40 via-purple-950/30 to-slate-900/50 dark:from-rose-950/30 dark:to-slate-900 rounded-3xl border border-rose-500/20 shadow-xl relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-4">
            <div className="p-3.5 bg-rose-500/20 rounded-2xl border border-rose-500/30 text-rose-400 shadow-inner">
              <ShieldAlert className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white tracking-wide flex items-center gap-2">
                {lang === 'KO' ? '실시간 네트워크 세션 감시 및 하드닝' : 'Active Network Hardening & Session Mapper'}
                <span className="px-2.5 py-0.5 text-xs bg-rose-500/20 text-rose-400 rounded-full border border-rose-500/30 font-mono">
                  Phase 2 Engine
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {lang === 'KO'
                  ? 'netstat 파이프라인으로 미인증 외부 세션을 탐지하고, SMB/RDP 등 원격 취약점 포트를 방화벽 단에서 원천 봉쇄합니다.'
                  : 'Detect unauthorized remote connections and harden system security by dynamically blocking SMB/RDP vulnerability vectors.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => { fetchActiveSessions(); checkFirewallRules(); }}
            disabled={isLoadingSessions || isLoadingRules || isExecuting}
            className="flex items-center gap-2 px-4 py-2.5 bg-white/5 hover:bg-white/10 active:bg-white/15 border border-white/10 rounded-xl text-xs font-bold text-slate-300 transition-all shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${(isLoadingSessions || isLoadingRules) ? 'animate-spin text-rose-400' : ''}`} />
            {lang === 'KO' ? '전체 보안 검사 새로고침' : 'Refresh Diagnostics'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Vulnerable Ports Blocker */}
        {(selectedCardFilter === 'ALL' || selectedCardFilter === 'PORTS') && (cardCategoryCounts.ports > 0 || !cardSearchQuery.trim()) && (
        <div className={`${(selectedCardFilter === 'PORTS' || cardCategoryCounts.sessions === 0) ? 'lg:col-span-12' : 'lg:col-span-5'} p-6 bg-slate-900/50 dark:bg-black/30 rounded-3xl border border-white/5 space-y-4 shadow-lg flex flex-col justify-between`}>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-rose-500/20 text-rose-400 rounded-xl">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {lang === 'KO' ? '인바운드 원클릭 취약 포트 블로커' : 'Inbound Vulnerability Port Blocker'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {lang === 'KO' ? 'Windows Defender 방화벽 동적 차단 규칙 주입' : 'Injects Windows Defender Firewall blocking rules'}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2 max-h-[380px] overflow-y-auto custom-scrollbar pr-1">
              {portRules.map((pr) => (
                <div key={pr.port} className="p-3 bg-white/[0.02] hover:bg-white/[0.04] rounded-2xl border border-white/5 transition-all flex items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-slate-800 text-indigo-400 rounded font-mono text-[11px] font-bold">
                        Port {pr.port}
                      </span>
                      <span className="text-xs font-bold text-slate-200 truncate">
                        {lang === 'KO' ? pr.nameKo : pr.nameEn}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 truncate">
                      {lang === 'KO' ? pr.descKo : pr.descEn}
                    </p>
                  </div>
                  <button
                    onClick={() => togglePortBlock(pr.port, !pr.isBlocked)}
                    disabled={isExecuting || isLoadingRules}
                    data-tooltip-title={`Port ${pr.port} - ${lang === 'KO' ? pr.nameKo : pr.nameEn}`}
                    data-tooltip-desc={lang === 'KO' ? (pr.isBlocked ? `포트 ${pr.port} 방화벽 차단 규칙을 해제합니다.` : `포트 ${pr.port}(${pr.descKo})을 Windows Defender 방화벽 인바운드 규칙으로 원천 차단합니다.`) : (pr.isBlocked ? `Unblocks port ${pr.port} firewall rule.` : `Blocks inbound traffic on port ${pr.port} (${pr.descEn}).`)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                      pr.isBlocked
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-rose-500/20 hover:text-rose-400 hover:border-rose-500/30 group'
                        : 'bg-rose-600/30 text-rose-300 border border-rose-500/30 hover:bg-rose-600 hover:text-white'
                    }`}
                  >
                    {pr.isBlocked ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{lang === 'KO' ? '차단됨' : 'BLOCKED'}</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                        <span>{lang === 'KO' ? '차단 설정' : 'BLOCK'}</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={blockAllVulnerablePorts}
            disabled={isExecuting || isLoadingRules}
            data-tooltip-title={lang === 'KO' ? '7대 취약 포트 일괄 차단' : 'Block 7 Vulnerable Ports'}
            data-tooltip-desc={lang === 'KO' ? 'RPC(135), NetBIOS(137-139), SMB(445), Telnet(23), RDP(3389) 취약 인바운드 포트를 Windows 방화벽에 일괄 차단 등록합니다.' : 'Batch blocks RPC, NetBIOS, SMB, Telnet, and RDP vulnerable ports in Windows Defender Firewall.'}
            className="w-full py-3.5 px-4 bg-gradient-to-r from-rose-600 to-purple-600 hover:from-rose-500 hover:to-purple-500 active:from-rose-700 active:to-purple-700 text-white font-bold rounded-xl text-xs transition-all shadow-lg shadow-rose-500/20 flex items-center justify-center gap-2"
          >
            <ShieldAlert className="w-4 h-4" />
            {lang === 'KO' ? '7대 핵심 취약 원격 포트 원클릭 일괄 차단' : 'One-Click Block All 7 Vulnerable Ports'}
          </button>
        </div>
        )}

        {/* Right Column: Active Port Session Mapper */}
        {(selectedCardFilter === 'ALL' || selectedCardFilter === 'SESSIONS') && (cardCategoryCounts.sessions > 0 || !cardSearchQuery.trim()) && (
        <div className={`${(selectedCardFilter === 'SESSIONS' || cardCategoryCounts.ports === 0) ? 'lg:col-span-12' : 'lg:col-span-7'} p-6 bg-slate-900/50 dark:bg-black/30 rounded-3xl border border-white/5 space-y-4 shadow-lg flex flex-col justify-between`}>
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-indigo-500/20 text-indigo-400 rounded-xl">
                  <Radio className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {lang === 'KO' ? '실시간 활성 네트워크 세션 매퍼' : 'Live Active Session Mapper'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {lang === 'KO' ? 'ESTABLISHED 및 LISTEN 상태 TCP/UDP 세션 실시간 파싱' : 'Real-time netstat parsing for active TCP/UDP connections'}
                  </p>
                </div>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={lang === 'KO' ? 'IP, 포트, 프로세스 검색...' : 'Filter IP, Port, Process...'}
                  className="pl-8 pr-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 w-full sm:w-48"
                />
              </div>
            </div>

            <div className="max-h-[420px] overflow-y-auto custom-scrollbar rounded-2xl border border-white/5 bg-black/40">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/5 text-slate-400 font-mono text-[10px] bg-white/[0.02] sticky top-0 backdrop-blur-md">
                    <th className="p-3">PROC / PID</th>
                    <th className="p-3">LOCAL</th>
                    <th className="p-3">FOREIGN ADDRESS</th>
                    <th className="p-3">STATE</th>
                    <th className="p-3 text-right">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                  {isLoadingSessions ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400">
                        <RefreshCw className="w-5 h-5 animate-spin text-indigo-400 mx-auto mb-2" />
                        {lang === 'KO' ? '활성 세션 스캔 중...' : 'Scanning active netstat sessions...'}
                      </td>
                    </tr>
                  ) : filteredSessions.length > 0 ? (
                    filteredSessions.map((s, idx) => (
                      <tr key={idx} className="hover:bg-white/[0.03] transition-colors">
                        <td className="p-3 font-bold text-white">
                          <div className="flex items-center gap-1.5">
                            <span className="text-indigo-400">{s.ProcessName}</span>
                            <span className="text-[10px] text-slate-500">({s.PID})</span>
                          </div>
                        </td>
                        <td className="p-3 text-slate-300">{s.LocalAddress}</td>
                        <td className="p-3 text-amber-400/90">{s.ForeignAddress}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            s.State === 'Established' || s.State === 'ESTABLISHED'
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              : 'bg-slate-800 text-slate-400'
                          }`}>
                            {s.State}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => killProcessByPid(s.PID, s.ProcessName)}
                            disabled={isExecuting || s.PID === '0' || s.PID === '4'}
                            className="p-1.5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 rounded-lg transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
                            title={lang === 'KO' ? '프로세스 세션 강제 종료' : 'Terminate Session Process'}
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-500 font-sans">
                        {lang === 'KO' ? '일치하는 네트워크 세션이 없습니다.' : 'No matching active sessions found.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
};

export default NetworkHardeningTab;
