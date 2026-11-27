import React, { useState, useEffect } from 'react';
import { Share2, Users, ShieldAlert, Activity } from 'lucide-react';
import LazyFallback from '@/components/LazyFallback';
import { NetworkLatencyDiagnostic } from '@/components/network/NetworkLatencyDiagnostic';

const SharingTab = React.lazy(() => import('./SharingTab'));
const AccountsTab = React.lazy(() => import('./AccountsTab'));
const NetworkHardeningTab = React.lazy(() => import('./NetworkHardeningTab'));

interface NetworkAccountsTabProps {
  lang: 'KO' | 'EN';
  runSystemAction: any;
  addLog: any;
  currentUser: string;
  setRemountKey: any;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
  runOnSystem: any;
  targetDrive?: string;
}

const NetworkAccountsTab: React.FC<NetworkAccountsTabProps> = ({
  lang,
  runSystemAction,
  addLog,
  currentUser,
  setRemountKey,
  isExecuting,
  isHelpMode,
  onShowHelp,
  hasPowerShell,
  runOnSystem,
  targetDrive
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'sharing' | 'accounts' | 'hardening' | 'latency'>('sharing');

  useEffect(() => {
    const handleSubTabSwitch = (e: CustomEvent) => {
      if (e.detail && ['sharing', 'accounts', 'hardening', 'latency'].includes(e.detail)) {
        setActiveSubTab(e.detail as any);
      }
    };
    window.addEventListener('switch-network-subtab' as any, handleSubTabSwitch);
    return () => window.removeEventListener('switch-network-subtab' as any, handleSubTabSwitch);
  }, []);

  useEffect(() => {
    const mainScroll = document.getElementById('main-scroll-container');
    if (mainScroll) {
      mainScroll.scrollTop = 0;
    }
  }, [activeSubTab]);

  return (
    <div className="space-y-6">
      {/* Sub-navigation Pills */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 bg-slate-900/20 dark:bg-black/20 rounded-2xl border border-white/5 w-fit">
        <button
          onClick={() => setActiveSubTab('sharing')}
          data-tooltip-title={lang === 'KO' ? '네트워크 공유 설정' : 'Network Sharing'}
          data-tooltip-desc={lang === 'KO' ? 'LAN 폴더/프린터 공유 활성화, SMB1/SMB2 프로토콜 제어 및 네트워크 검색 켜기' : 'LAN folder/printer sharing, SMB1/SMB2 protocols, and network discovery configuration.'}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'sharing'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Share2 className="w-4 h-4" />
          {lang === 'KO' ? '네트워크 공유 설정' : 'Network Sharing'}
        </button>
        <button
          onClick={() => setActiveSubTab('accounts')}
          data-tooltip-title={lang === 'KO' ? '사용자 및 계정 권한' : 'Local User Accounts'}
          data-tooltip-desc={lang === 'KO' ? '로컬 관리자 계정 생성, 비밀번호 만료 해제, Guest 계정 활성화 및 ACL 권한 부여' : 'Local admin accounts creation, password expiry policies, and ACL permissions management.'}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'accounts'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Users className="w-4 h-4" />
          {lang === 'KO' ? '사용자 및 계정 권한' : 'Local User Accounts'}
        </button>
        <button
          onClick={() => setActiveSubTab('hardening')}
          data-tooltip-title={lang === 'KO' ? '포트 차단 및 세션 감시' : 'Network Hardening'}
          data-tooltip-desc={lang === 'KO' ? 'SMB/RDP 포트 보안 강화, 익명 접근 차단 및 네트워크 취약점 방화벽 규칙 적용' : 'SMB/RDP port security, anonymous access blocking, and firewall vulnerability rules.'}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'hardening'
              ? 'bg-gradient-to-r from-rose-600 to-purple-600 text-white shadow-lg shadow-rose-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <ShieldAlert className="w-4 h-4 text-rose-400 animate-pulse" />
          {lang === 'KO' ? '포트 차단 및 세션 감시' : 'Network Hardening'}
        </button>
        <button
          onClick={() => setActiveSubTab('latency')}
          data-tooltip-title={lang === 'KO' ? '네트워크 지연시간 진단' : 'Latency Diagnostic'}
          data-tooltip-desc={lang === 'KO' ? '게이트웨이 및 외부 주소에 대한 실시간 ICMP 핑 테스트 및 시각화' : 'Real-time ICMP ping test and visualization for gateways and external addresses.'}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold uppercase tracking-wider transition-all duration-300 ${
            activeSubTab === 'latency'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
              : 'text-slate-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Activity className="w-4 h-4" />
          {lang === 'KO' ? '지연시간 진단' : 'Latency Diagnostic'}
        </button>
      </div>

      {/* Render sub-tab content */}
      <React.Suspense fallback={<LazyFallback message={lang === 'KO' ? '네트워크/공유 모듈 로딩 중...' : 'Loading Sharing Module...'} />}>
        {activeSubTab === 'sharing' && (
          <SharingTab
            lang={lang}
            runSystemAction={runSystemAction}
            addLog={addLog}
            isExecuting={isExecuting}
            isHelpMode={isHelpMode}
            onShowHelp={onShowHelp}
            hasPowerShell={hasPowerShell}
            runOnSystem={runOnSystem}
          />
        )}

        {activeSubTab === 'accounts' && (
          <AccountsTab
            lang={lang}
            currentUser={currentUser}
            setRemountKey={setRemountKey}
            addLog={addLog}
            runSystemAction={runSystemAction}
            isExecuting={isExecuting}
            isHelpMode={isHelpMode}
            onShowHelp={onShowHelp}
            hasPowerShell={hasPowerShell}
            targetDrive={targetDrive}
          />
        )}

        {activeSubTab === 'hardening' && (
          <NetworkHardeningTab
            lang={lang}
            runSystemAction={runSystemAction}
            addLog={addLog}
            isExecuting={isExecuting}
          />
        )}

        {activeSubTab === 'latency' && (
          <NetworkLatencyDiagnostic
            lang={lang}
            addLog={addLog}
          />
        )}
      </React.Suspense>
    </div>
  );
};

export default NetworkAccountsTab;

