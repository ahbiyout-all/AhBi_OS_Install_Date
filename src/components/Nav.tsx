import React from 'react';
import { TabId, ThemeConfig } from '@/types';
import { LayoutGrid, Zap, HardDrive, ShieldCheck, Users, Paintbrush } from 'lucide-react';

interface NavProps {
  theme: ThemeConfig;
  activeTab: TabId;
  setActiveTab: (id: TabId) => void;
  t: any;
}

const TAB_ICONS: Record<TabId, React.ReactNode> = {
  dashboard: <LayoutGrid className="w-4 h-4 shrink-0" />,
  performance: <Zap className="w-4 h-4 text-amber-400 shrink-0" />,
  disk: <HardDrive className="w-4 h-4 text-emerald-400 shrink-0" />,
  repair: <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />,
  network_accounts: <Users className="w-4 h-4 text-sky-400 shrink-0" />,
  themes: <Paintbrush className="w-4 h-4 text-pink-400 shrink-0" />,
};

// Dynamic chunk prefetch map for ultra-fast tab switching
const tabPrefetchers: Record<TabId, () => void> = {
  dashboard: () => import('@/tabs/DashboardTab'),
  performance: () => import('@/tabs/PerformanceTab'),
  disk: () => import('@/tabs/DiskCleanerTab'),
  repair: () => import('@/tabs/RepairOsTab'),
  network_accounts: () => import('@/tabs/NetworkAccountsTab'),
  themes: () => import('@/tabs/ThemesTab'),
};

const TAB_DESCRIPTIONS: Record<TabId, { KO: string; EN: string }> = {
  dashboard: {
    KO: '시스템 핵심 리소스(CPU/RAM) 실시간 모니터링, 하드웨어 센서 및 글로벌 핫키 제어 모듈입니다.',
    EN: 'Real-time CPU/RAM resource monitoring, hardware sensors, and global hotkeys controller.'
  },
  performance: {
    KO: '백그라운드 서비스 최적화, MMCSS/MSI 인터럽트 및 게이밍 저지연 튜닝 모듈입니다.',
    EN: 'Background service control, MMCSS/MSI-mode and gaming low-latency tuning suite.'
  },
  disk: {
    KO: '디스크 파티션 관리, 시스템 정크 파일 청소, WinPurify 파지 및 VSS 백업 모듈입니다.',
    EN: 'Disk partitions, junk file cleanup, WinPurify purge, and VSS backup system.'
  },
  repair: {
    KO: 'DISM / SFC 무결성 검사, 부팅 BCD 수리, 윈도우 디펜더 예외 및 복원 캘린더 모듈입니다.',
    EN: 'DISM / SFC integrity scans, boot repair, Defender exclusions, and restore points calendar.'
  },
  network_accounts: {
    KO: '네트워크 폴더 및 프린터 공유 제어, 방화벽 포트 하드닝 및 사용자 계정 관리 모듈입니다.',
    EN: 'Network folder/printer sharing, firewall hardening, and local account permissions.'
  },
  themes: {
    KO: '13종 다크/라이트 비주얼 테마 엔진, 윈도우 알림 통합 허브 및 UI 줌 스케일러 모듈입니다.',
    EN: '13 dark/light visual themes, unified notifications hub, and UI zoom scaler.'
  }
};

const Nav: React.FC<NavProps> = ({ theme, activeTab, setActiveTab, t }) => {
  const prefetchTab = (id: TabId) => {
    try {
      tabPrefetchers[id]?.();
    } catch {
      // Ignore prefetch error silently
    }
  };

  const isKo = t?.systemHealth ? true : false;

  return (
    <nav className={`flex items-center gap-1.5 p-2 ${theme.isLight ? 'bg-white/60' : 'bg-slate-900/60'} border-b ${theme.border} overflow-x-auto custom-scrollbar shrink-0 relative backdrop-blur-md`}>
      {(Object.keys(t.tabs) as TabId[]).map((id) => {
        const isActive = activeTab === id;
        const tooltipDesc = TAB_DESCRIPTIONS[id] ? (isKo ? TAB_DESCRIPTIONS[id].KO : TAB_DESCRIPTIONS[id].EN) : '';
        return (
          <button 
            key={id} 
            onClick={() => setActiveTab(id)} 
            onMouseEnter={() => prefetchTab(id)}
            onTouchStart={() => prefetchTab(id)}
            data-tooltip-title={t.tabs[id]}
            data-tooltip-desc={tooltipDesc}
            className={`
              flex items-center gap-2 px-3.5 py-2.5 rounded-xl transition-all duration-300 relative group shrink-0
              ${isActive 
                ? `bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/25 ring-1 ring-white/20 font-extrabold` 
                : `${theme.isLight ? 'text-slate-600 hover:bg-black/5 hover:text-slate-900' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'}`
              }
            `}
          >
            {TAB_ICONS[id]}
            <span className={`text-xs font-bold uppercase tracking-wider transition-all ${isActive ? 'translate-x-0' : 'group-hover:translate-x-0.5'}`}>
              {t.tabs[id]}
            </span>
            
            {isActive && (
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-indigo-400 shadow-sm shadow-indigo-400 animate-pulse" />
            )}
            
            {/* Gloss Highlight */}
            {isActive && (
              <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/15 to-white/0 opacity-60 rounded-xl pointer-events-none" />
            )}
          </button>
        );
      })}
    </nav>
  );
};

export default Nav;
