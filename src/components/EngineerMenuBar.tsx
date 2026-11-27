import React, { useState, useEffect, useRef } from 'react';
import { useModalStore } from '@/store/useModalStore';
import { useAppStore } from '@/store/useAppStore';
import { systemApi } from '@/services/systemApi';
import { CURRENT_APP_VERSION } from '@/services/gitHubUpdaterService';
import { WinpeDialog } from '@/lib/winpeDialog';
import { TabId } from '@/types';
import { 
  FileText, 
  Cpu, 
  HardDrive, 
  ShieldCheck, 
  Share2, 
  Wrench, 
  HelpCircle, 
  ChevronDown, 
  Check, 
  Zap, 
  RotateCcw, 
  Terminal, 
  Folder, 
  KeyRound, 
  Sliders,
  Layers,
  Sparkles
} from 'lucide-react';

interface EngineerMenuBarProps {
  lang: 'KO' | 'EN';
  runSystemAction: any;
  addLog?: (msg: string, type?: 'info' | 'error' | 'success' | 'warning' | 'command') => void;
  createRestorePoint: () => Promise<boolean>;
  onQuit?: () => void;
}

export const EngineerMenuBar: React.FC<EngineerMenuBarProps> = ({
  lang,
  runSystemAction,
  addLog,
  createRestorePoint,
  onQuit
}) => {
  const { openModal, minimizedModals, restoreModal } = useModalStore();
  const { activeTab, setActiveTab, themeId, navigationStyle, setNavigationStyle, isAdmin } = useAppStore();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Keyboard shortcut access (Alt+F, Alt+S, Alt+D, Alt+R, Alt+N, Alt+T, Alt+H)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey) {
        const key = e.key.toLowerCase();
        if (key === 'f') { e.preventDefault(); setOpenMenu(prev => prev === 'file' ? null : 'file'); }
        if (key === 's') { e.preventDefault(); setOpenMenu(prev => prev === 'system' ? null : 'system'); }
        if (key === 'd') { e.preventDefault(); setOpenMenu(prev => prev === 'disk' ? null : 'disk'); }
        if (key === 'r') { e.preventDefault(); setOpenMenu(prev => prev === 'repair' ? null : 'repair'); }
        if (key === 'n') { e.preventDefault(); setOpenMenu(prev => prev === 'network' ? null : 'network'); }
        if (key === 't') { e.preventDefault(); setOpenMenu(prev => prev === 'tools' ? null : 'tools'); }
        if (key === 'h') { e.preventDefault(); setOpenMenu(prev => prev === 'help' ? null : 'help'); }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const navigateToTab = (tabId: TabId, action?: () => void) => {
    const isChanging = activeTab !== tabId;
    setActiveTab(tabId);
    if (action) {
      if (isChanging) setTimeout(action, 150);
      else action();
    }
  };

  const handleAction = async (actionId: string, payload?: any) => {
    setOpenMenu(null);
    
    switch (actionId) {
      // FILE MENU
      case 'verify_os_date':
        navigateToTab('repair', () => openModal('OS_INSTALL_DATE'));
        break;
      case 'sync_admin':

        if (!isAdmin) {
          const elevate = await WinpeDialog.confirm(
            lang === 'KO' ? '현재 일반 권한으로 실행 중입니다. 관리자 권한으로 재실행하시겠습니까?' : 'Running with standard user privileges. Would you like to restart as Administrator?',
            lang === 'KO' ? '관리자 권한 요청' : 'Admin Privileges Required'
          );
          if (elevate) {
            await systemApi.restartAsAdmin();
          }
        } else {
          if (addLog) addLog(lang === 'KO' ? '[권한 동기화] Administrator 최고 관리자 권한 확인됨' : '[Admin Sync] Verified Administrator privileges', 'success');
        }
        break;
      case 'open_logs':
        navigateToTab('dashboard');
        try {
          const { PathManager } = await import('@/utils/pathManager');
          const logPath = PathManager.getConfig().logs;
          await runSystemAction('open-log-folder', { safeLogPath: logPath }, lang === 'KO' ? '로그 탐색기 열기' : 'Open Logs Explorer');
        } catch (e) { console.error(e); }
        break;
      case 'reboot_sys':
        const confirmed = await WinpeDialog.confirm(
          lang === 'KO' ? '정말 시스템을 지금 재부팅하시겠습니까? 저장되지 않은 작업이 손실될 수 있습니다.' : 'Are you sure you want to reboot the system now? Any unsaved work may be lost.',
          lang === 'KO' ? '시스템 재부팅' : 'Reboot System'
        );
        if (confirmed) {
          runSystemAction('system-reboot', null, "SYSTEM_REBOOT");
        }
        break;

      // SYSTEM & PERFORMANCE MENU
      case 'timer_05ms':
        try {
          const res = await systemApi.nativeTimerOpt.setResolution(5000);
          if (res.success && addLog) addLog('[AhBiTimerOpt.dll] NtSetTimerResolution(5000) locked to 0.500ms', 'success');
        } catch (e) { console.error(e); }
        navigateToTab('performance');
        break;
      case 'timer_restore':
        try {
          const res = await systemApi.nativeTimerOpt.restoreResolution();
          if (res.success && addLog) addLog('[AhBiTimerOpt.dll] Timer resolution restored to system default', 'info');
        } catch (e) { console.error(e); }
        navigateToTab('performance');
        break;
      case 'gaming_mode':
        navigateToTab('performance', () => openModal('GAMING_MODE'));
        break;
      case 'mem_purge':
        try {
          const res = await systemApi.nativeMemPurge.purgeStandbyList();
          if (res.success && addLog) addLog('[AhBiMemPurge.dll] Standby memory list purged successfully', 'success');
        } catch (e) { console.error(e); }
        navigateToTab('performance');
        break;
      case 'bcd_query':
        navigateToTab('performance', () => window.dispatchEvent(new CustomEvent('switch-performance-subtab', { detail: 'power' })));
        break;

      // DISK & CLEANER MENU
      case 'clean_update':
        navigateToTab('disk', () => {
          window.dispatchEvent(new CustomEvent('switch-disk-subtab', { detail: 'clean' }));
          openModal('WIN_PURIFY');
        });
        break;
      case 'smart_scan':
        navigateToTab('disk', () => {
          window.dispatchEvent(new CustomEvent('switch-disk-subtab', { detail: 'disk' }));
          openModal('DISK_SMART_DIAGNOSTIC', { diskNumber: 0, driveIndex: 0, friendlyName: 'PhysicalDrive 0' });
        });
        break;
      case 'wim_manager':
        navigateToTab('disk', () => {
          window.dispatchEvent(new CustomEvent('switch-disk-subtab', { detail: 'disk' }));
          openModal('WIM_CAPTURE_OPTIONS');
        });
        break;
      case 'wim_apply':
        navigateToTab('disk', () => {
          window.dispatchEvent(new CustomEvent('switch-disk-subtab', { detail: 'disk' }));
          openModal('WIM_APPLY_OPTIONS');
        });
        break;
      case 'wim_export':
        navigateToTab('disk', () => {
          window.dispatchEvent(new CustomEvent('switch-disk-subtab', { detail: 'disk' }));
          openModal('WIM_EXPORT_OPTIONS');
        });
        break;
      case 'chkdsk_wizard':
        navigateToTab('disk', () => {
          window.dispatchEvent(new CustomEvent('switch-disk-subtab', { detail: 'disk' }));
          openModal('CHKDSK');
        });
        break;
      case 'iso_manager':
        navigateToTab('disk', () => {
          window.dispatchEvent(new CustomEvent('switch-disk-subtab', { detail: 'disk' }));
          openModal('ISO_MANAGER');
        });
        break;
      case 'vhd_create':
        navigateToTab('disk', () => {
          window.dispatchEvent(new CustomEvent('switch-disk-subtab', { detail: 'disk' }));
          openModal('VHD_CREATE_OPTIONS');
        });
        break;
      case 'batch_disk':
        navigateToTab('disk', () => {
          window.dispatchEvent(new CustomEvent('switch-disk-subtab', { detail: 'disk' }));
          openModal('DISK_BATCH_CREATE');
        });
        break;

      // REPAIR & INTEGRITY MENU
      case 'sfc_dism':
        navigateToTab('repair', () => {
          window.dispatchEvent(new CustomEvent('switch-repair-subtab', { detail: 'integrity' }));
          openModal('DISM');
        });
        break;
      case 'create_restore':
        navigateToTab('repair', async () => {
          window.dispatchEvent(new CustomEvent('switch-repair-subtab', { detail: 'repair' }));
          await createRestorePoint();
        });
        break;
      case 'gpedit_install':
        navigateToTab('repair', () => {
          window.dispatchEvent(new CustomEvent('switch-repair-subtab', { detail: 'misc' }));
          openModal('GPEDIT');
        });
        break;
      case 'vss_manager':
        navigateToTab('repair', () => {
          window.dispatchEvent(new CustomEvent('switch-repair-subtab', { detail: 'integrity' }));
          openModal('VSS_MANAGER');
        });
        break;
      case 'vss_status_monitor':
        navigateToTab('repair', () => {
          window.dispatchEvent(new CustomEvent('switch-repair-subtab', { detail: 'integrity' }));
          openModal('VSS_STATUS_MONITOR');
        });
        break;
      case 'boot_repair':
        navigateToTab('repair', () => {
          window.dispatchEvent(new CustomEvent('switch-repair-subtab', { detail: 'repair' }));
          openModal('BOOT_REPAIR');
        });
        break;
      case 'app_repair':
        navigateToTab('repair', () => {
          window.dispatchEvent(new CustomEvent('switch-repair-subtab', { detail: 'misc' }));
          openModal('APP_REPAIR');
        });
        break;

      // NETWORK & ACCOUNTS MENU
      case 'net_shares':
        navigateToTab('network_accounts', () => window.dispatchEvent(new CustomEvent('switch-network-subtab', { detail: 'sharing' })));
        break;
      case 'user_accounts':
        navigateToTab('network_accounts', () => window.dispatchEvent(new CustomEvent('switch-network-subtab', { detail: 'accounts' })));
        break;
      case 'port_blocker':
        navigateToTab('network_accounts', () => window.dispatchEvent(new CustomEvent('switch-network-subtab', { detail: 'hardening' })));
        break;
      case 'latency_diag':
        navigateToTab('network_accounts', () => window.dispatchEvent(new CustomEvent('switch-network-subtab', { detail: 'latency' })));
        break;
      case 'offline_pwd':
        navigateToTab('network_accounts', () => {
          window.dispatchEvent(new CustomEvent('switch-network-subtab', { detail: 'accounts' }));
          openModal('OFFLINE_ACCOUNT_REPAIR');
        });
        break;
      case 'sharing_guide':
        navigateToTab('network_accounts', () => {
          window.dispatchEvent(new CustomEvent('switch-network-subtab', { detail: 'sharing' }));
          openModal('SHARING_GUIDE');
        });
        break;

      // TOOLS MENU
      case 'startup_manager':
        navigateToTab('performance', () => {
          window.dispatchEvent(new CustomEvent('switch-performance-subtab', { detail: 'tasks' }));
          openModal('STARTUP_MANAGER');
        });
        break;
      case 'terminal':
        navigateToTab('dashboard', () => window.dispatchEvent(new CustomEvent('switch-dashboard-category', { detail: 'LOGS' })));
        break;
      case 'winpurify':
        navigateToTab('repair', () => openModal('WIN_PURIFY'));
        break;
      case 'app_manager':
        navigateToTab('disk', () => openModal('SYSTEM_APP'));
        break;
      case 'edge_mgr':
        navigateToTab('themes', () => openModal('EDGE_MANAGER'));
        break;
      case 'setup_wizard':
        navigateToTab('network_accounts', () => openModal('SETUP_WIZARD', { mode: 'host' }));
        break;
      case 'mobile_connect':
        navigateToTab('dashboard', () => openModal('MOBILE_CONNECT'));
        break;
      case 'app_health_suite':
        navigateToTab('repair', () => openModal('APP_HEALTH'));
        break;

      // HELP MENU
      case 'repair_guide':
        navigateToTab('repair', () => openModal('HELP_DETAIL', { helpKey: 'masterRepair', topicKey: 'repair' }));
        break;
      case 'dll_integrity':
        navigateToTab('dashboard', () => openModal('DLL_INTEGRITY'));
        break;
      case 'github_update':
        openModal('GITHUB_UPDATE');
        break;
      case 'license_info':
        openModal('LICENSE_AGREEMENT');
        break;

      default:
        break;
    }
  };

  const isKo = lang === 'KO';

  return (
    <div 
      ref={menuRef} 
      className="w-full bg-slate-950/90 dark:bg-black/90 border-b border-slate-800/80 px-2 py-1 flex items-center justify-between text-xs text-slate-300 font-mono shrink-0 select-none z-50 backdrop-blur-md"
    >
      {/* Menu Bar Left Section */}
      <div className="flex items-center gap-1">
        {/* FILE MENU (Alt+F) */}
        <div className="relative">
          <button
            onClick={() => setOpenMenu(openMenu === 'file' ? null : 'file')}
            className={`px-2.5 py-1 rounded hover:bg-slate-800 transition-colors flex items-center gap-1 font-bold ${
              openMenu === 'file' ? 'bg-slate-800 text-emerald-400' : 'text-slate-200'
            }`}
          >
            <span>{isKo ? '파일(F)' : 'File(F)'}</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>
          {openMenu === 'file' && (
            <div className="absolute left-0 top-full mt-1 w-64 bg-slate-900 border border-slate-700 shadow-2xl rounded-lg py-1 z-50 animate-in fade-in-50 duration-150">
              <div className="px-3 py-1 text-[10px] text-slate-500 font-bold uppercase tracking-wider border-b border-slate-800">
                {isKo ? '시스템 제어 & 세션' : 'System Control'}
              </div>
              <button onClick={() => handleAction('verify_os_date')} className="w-full px-3 py-1.5 text-left hover:bg-emerald-950/50 hover:text-emerald-300 flex items-center justify-between">
                <span>{isKo ? 'OS 레지스트리 설치일시 검증' : 'Verify OS Install Date'}</span>
                <span className="text-[10px] opacity-40 font-sans">REG</span>
              </button>
              <button onClick={() => handleAction('sync_admin')} className="w-full px-3 py-1.5 text-left hover:bg-emerald-950/50 hover:text-emerald-300 flex items-center justify-between">
                <span>{isKo ? '관리자(Administrator) 권한 검증' : 'Verify Administrator Role'}</span>
                <span className="text-[10px] opacity-40 font-sans">TOKEN</span>
              </button>
              <button onClick={() => handleAction('open_logs')} className="w-full px-3 py-1.5 text-left hover:bg-emerald-950/50 hover:text-emerald-300 flex items-center justify-between">
                <span>{isKo ? '일간 수리/작업 로그 탐색기' : 'Daily Operation Logs'}</span>
                <span className="text-[10px] opacity-40 font-sans">LOG</span>
              </button>
              <div className="my-1 border-t border-slate-800" />
              <button onClick={() => handleAction('reboot_sys')} className="w-full px-3 py-1.5 text-left hover:bg-rose-950/50 hover:text-rose-300 flex items-center justify-between text-rose-400">
                <span>{isKo ? '시스템 즉시 재부팅 / 종료' : 'Reboot / Shutdown PC'}</span>
                <span className="text-[10px] opacity-40 font-sans">POWER</span>
              </button>
              {onQuit && (
                <button onClick={onQuit} className="w-full px-3 py-1.5 text-left hover:bg-slate-800 text-slate-400 flex items-center justify-between">
                  <span>{isKo ? '프로그램 종료' : 'Exit Application'}</span>
                  <span className="text-[10px] opacity-40 font-sans">Alt+F4</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* SYSTEM & PERFORMANCE MENU (Alt+S) */}
        <div className="relative">
          <button
            onClick={() => setOpenMenu(openMenu === 'system' ? null : 'system')}
            className={`px-2.5 py-1 rounded hover:bg-slate-800 transition-colors flex items-center gap-1 font-bold ${
              openMenu === 'system' ? 'bg-slate-800 text-amber-400' : 'text-slate-200'
            }`}
          >
            <span>{isKo ? '성능/튜닝(S)' : 'System/Tuning(S)'}</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>
          {openMenu === 'system' && (
            <div className="absolute left-0 top-full mt-1 w-72 bg-slate-900 border border-slate-700 shadow-2xl rounded-lg py-1 z-50 animate-in fade-in-50 duration-150">
              <div className="px-3 py-1 text-[10px] text-amber-400 font-bold uppercase tracking-wider border-b border-slate-800">
                {isKo ? '하드웨어 & 타이머 최적화' : 'Hardware & Timer Tuning'}
              </div>
              <button onClick={() => handleAction('timer_05ms')} className="w-full px-3 py-1.5 text-left hover:bg-amber-950/50 hover:text-amber-300 flex items-center justify-between">
                <span>{isKo ? '⏱️ 초정밀 0.500ms 타이머 해상도 잠금' : 'Lock 0.500ms Precision Timer'}</span>
                <span className="text-[10px] text-amber-400 font-mono">0.5ms</span>
              </button>
              <button onClick={() => handleAction('timer_restore')} className="w-full px-3 py-1.5 text-left hover:bg-slate-800 text-slate-300 flex items-center justify-between">
                <span>{isKo ? '⏱️ 타이머 해상도 기본값 복원' : 'Restore Default Timer'}</span>
                <span className="text-[10px] opacity-40 font-mono">15.6ms</span>
              </button>
              <button onClick={() => handleAction('gaming_mode')} className="w-full px-3 py-1.5 text-left hover:bg-amber-950/50 hover:text-amber-300 flex items-center justify-between">
                <span>{isKo ? '🎮 20종 방해 서비스 원클릭 정리' : 'Gaming Mode Service Killer'}</span>
                <span className="text-[10px] text-amber-400 font-sans">BOOST</span>
              </button>
              <button onClick={() => handleAction('mem_purge')} className="w-full px-3 py-1.5 text-left hover:bg-amber-950/50 hover:text-amber-300 flex items-center justify-between">
                <span>{isKo ? '🧠 RAM 스탠바이 메모리 강제 정제' : 'Purge Standby RAM Memory'}</span>
                <span className="text-[10px] opacity-40 font-sans">DLL</span>
              </button>
              <div className="my-1 border-t border-slate-800" />
              <button onClick={() => { setActiveTab('performance'); setOpenMenu(null); }} className="w-full px-3 py-1.5 text-left hover:bg-slate-800 text-slate-300 flex items-center justify-between">
                <span>{isKo ? '🚀 BCD / HAGS GPU 튜닝 탭 이동' : 'Go to Performance Tab'}</span>
                <span className="text-[10px] opacity-40 font-sans">TAB 2</span>
              </button>
            </div>
          )}
        </div>

        {/* DISK & CLEANER MENU (Alt+D) */}
        <div className="relative">
          <button
            onClick={() => setOpenMenu(openMenu === 'disk' ? null : 'disk')}
            className={`px-2.5 py-1 rounded hover:bg-slate-800 transition-colors flex items-center gap-1 font-bold ${
              openMenu === 'disk' ? 'bg-slate-800 text-emerald-400' : 'text-slate-200'
            }`}
          >
            <span>{isKo ? '디스크/정제(D)' : 'Disk/Clean(D)'}</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>
          {openMenu === 'disk' && (
            <div className="absolute left-0 top-full mt-1 w-72 bg-slate-900 border border-slate-700 shadow-2xl rounded-lg py-1 z-50 animate-in fade-in-50 duration-150">
              <div className="px-3 py-1 text-[10px] text-emerald-400 font-bold uppercase tracking-wider border-b border-slate-800">
                {isKo ? '디스크 검사 & 파지 엔지니어링' : 'Storage & Disk Diagnostics'}
              </div>
              <button onClick={() => handleAction('clean_update')} className="w-full px-3 py-1.5 text-left hover:bg-emerald-950/50 hover:text-emerald-300 flex items-center justify-between">
                <span>{isKo ? '🧹 WinUpdate 카탈로그 & 정크 파지' : 'Clean Windows Update & Junk'}</span>
                <span className="text-[10px] text-emerald-400 font-sans">CLEAN</span>
              </button>
              <button onClick={() => handleAction('smart_scan')} className="w-full px-3 py-1.5 text-left hover:bg-emerald-950/50 hover:text-emerald-300 flex items-center justify-between">
                <span>{isKo ? '💾 NVMe / SATA SMART Direct IOCTL' : 'NVMe/SATA SMART Health IOCTL'}</span>
                <span className="text-[10px] opacity-40 font-sans">IOCTL</span>
              </button>
              <button onClick={() => handleAction('wim_manager')} className="w-full px-3 py-1.5 text-left hover:bg-emerald-950/50 hover:text-emerald-300 flex items-center justify-between">
                <span>{isKo ? '📦 WIM 이미지 캡처 & 옵션 설정' : 'WIM Image Capture & Options'}</span>
                <span className="text-[10px] opacity-40 font-sans">CAPTURE</span>
              </button>
              <button onClick={() => handleAction('wim_apply')} className="w-full px-3 py-1.5 text-left hover:bg-emerald-950/50 hover:text-emerald-300 flex items-center justify-between">
                <span>{isKo ? '📦 WIM 이미지 적용 / OS 전개' : 'Apply WIM Image / OS Deploy'}</span>
                <span className="text-[10px] opacity-40 font-sans">APPLY</span>
              </button>
              <button onClick={() => handleAction('wim_export')} className="w-full px-3 py-1.5 text-left hover:bg-emerald-950/50 hover:text-emerald-300 flex items-center justify-between">
                <span>{isKo ? '📦 WIM / ESD 이미지 내보내기 & 압축' : 'Export WIM/ESD Image'}</span>
                <span className="text-[10px] opacity-40 font-sans">EXPORT</span>
              </button>
              <button onClick={() => handleAction('chkdsk_wizard')} className="w-full px-3 py-1.5 text-left hover:bg-emerald-950/50 hover:text-emerald-300 flex items-center justify-between">
                <span>{isKo ? '🔧 Chkdsk 오프라인 디스크 수리' : 'Chkdsk Offline Repair Wizard'}</span>
                <span className="text-[10px] opacity-40 font-sans">REPAIR</span>
              </button>
              <button onClick={() => handleAction('iso_manager')} className="w-full px-3 py-1.5 text-left hover:bg-emerald-950/50 hover:text-emerald-300 flex items-center justify-between">
                <span>{isKo ? '💿 ISO 가상 디스크 탑재' : 'ISO Virtual Disk Mount'}</span>
                <span className="text-[10px] opacity-40 font-sans">ISO</span>
              </button>
              <button onClick={() => handleAction('vhd_create')} className="w-full px-3 py-1.5 text-left hover:bg-emerald-950/50 hover:text-emerald-300 flex items-center justify-between">
                <span>{isKo ? '💽 VHD / VHDX 가상 드라이브 생성' : 'Create VHD/VHDX Virtual Disk'}</span>
                <span className="text-[10px] opacity-40 font-sans">VHD</span>
              </button>
              <button onClick={() => handleAction('batch_disk')} className="w-full px-3 py-1.5 text-left hover:bg-emerald-950/50 hover:text-emerald-300 flex items-center justify-between">
                <span>{isKo ? '📐 UEFI / BIOS 파티션 일괄 분할' : 'UEFI/BIOS Batch Partitioning'}</span>
                <span className="text-[10px] opacity-40 font-sans">LAYOUT</span>
              </button>
            </div>
          )}
        </div>

        {/* OS REPAIR MENU (Alt+R) */}
        <div className="relative">
          <button
            onClick={() => setOpenMenu(openMenu === 'repair' ? null : 'repair')}
            className={`px-2.5 py-1 rounded hover:bg-slate-800 transition-colors flex items-center gap-1 font-bold ${
              openMenu === 'repair' ? 'bg-slate-800 text-teal-400' : 'text-slate-200'
            }`}
          >
            <span>{isKo ? 'OS복구(R)' : 'OS Repair(R)'}</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>
          {openMenu === 'repair' && (
            <div className="absolute left-0 top-full mt-1 w-72 bg-slate-900 border border-slate-700 shadow-2xl rounded-lg py-1 z-50 animate-in fade-in-50 duration-150">
              <div className="px-3 py-1 text-[10px] text-teal-400 font-bold uppercase tracking-wider border-b border-slate-800">
                {isKo ? '시스템 무결성 & 복원' : 'System Integrity & Restore'}
              </div>
              <button onClick={() => handleAction('sfc_dism')} className="w-full px-3 py-1.5 text-left hover:bg-teal-950/50 hover:text-teal-300 flex items-center justify-between">
                <span>{isKo ? '🛡️ SFC / DISM 무결성 원클릭 수리' : 'SFC / DISM System Repair'}</span>
                <span className="text-[10px] text-teal-400 font-sans">DISM</span>
              </button>
              <button onClick={() => handleAction('create_restore')} className="w-full px-3 py-1.5 text-left hover:bg-teal-950/50 hover:text-teal-300 flex items-center justify-between">
                <span>{isKo ? '📅 시스템 복원 지점 즉시 생성' : 'Create System Restore Point'}</span>
                <span className="text-[10px] opacity-40 font-sans">POINT</span>
              </button>
              <button onClick={() => handleAction('vss_manager')} className="w-full px-3 py-1.5 text-left hover:bg-teal-950/50 hover:text-teal-300 flex items-center justify-between">
                <span>{isKo ? '📦 VSS Lite 섀도 복사본 관리자' : 'VSS Lite Shadow Volume Manager'}</span>
                <span className="text-[10px] opacity-40 font-sans">VSS</span>
              </button>
              <button onClick={() => handleAction('vss_status_monitor')} className="w-full px-3 py-1.5 text-left hover:bg-teal-950/50 hover:text-teal-300 flex items-center justify-between">
                <span>{isKo ? '📊 VSS 섀도 상태 실시간 모니터' : 'VSS Status Monitor'}</span>
                <span className="text-[10px] opacity-40 font-sans">MONITOR</span>
              </button>
              <button onClick={() => handleAction('gpedit_install')} className="w-full px-3 py-1.5 text-left hover:bg-teal-950/50 hover:text-teal-300 flex items-center justify-between">
                <span>{isKo ? '🔧 그룹 정책(GPEDIT) 원클릭 자동 설치' : 'Install GPEDIT.msc Policy'}</span>
                <span className="text-[10px] opacity-40 font-sans">GPEDIT</span>
              </button>
              <button onClick={() => handleAction('winpurify')} className="w-full px-3 py-1.5 text-left hover:bg-teal-950/50 hover:text-teal-300 flex items-center justify-between">
                <span>{isKo ? '🛡️ WinPurify 블로트웨어 정제' : 'WinPurify Bloatware Purge'}</span>
                <span className="text-[10px] opacity-40 font-sans">PURIFY</span>
              </button>
              <button onClick={() => handleAction('app_repair')} className="w-full px-3 py-1.5 text-left hover:bg-teal-950/50 hover:text-teal-300 flex items-center justify-between">
                <span>{isKo ? '🛠️ Windows 기본 앱 자동 복구 마법사' : 'Windows App Repair Wizard'}</span>
                <span className="text-[10px] opacity-40 font-sans">REPAIR</span>
              </button>
              <button onClick={() => handleAction('app_health_suite')} className="w-full px-3 py-1.5 text-left hover:bg-teal-950/50 hover:text-teal-300 flex items-center justify-between">
                <span>{isKo ? '🏥 앱 무결성 및 자동 복구 스위트' : 'App Health & Auto Repair'}</span>
                <span className="text-[10px] opacity-40 font-sans">HEALTH</span>
              </button>
              <button onClick={() => handleAction('boot_repair')} className="w-full px-3 py-1.5 text-left hover:bg-teal-950/50 hover:text-teal-300 flex items-center justify-between">
                <span>{isKo ? '⚡ BCD 부팅 복구 마법사' : 'BCD Boot Repair Wizard'}</span>
                <span className="text-[10px] opacity-40 font-sans">BOOT</span>
              </button>
              <button onClick={() => handleAction('verify_os_date')} className="w-full px-3 py-1.5 text-left hover:bg-teal-950/50 hover:text-teal-300 flex items-center justify-between">
                <span>{isKo ? '📅 Windows 설치일자 조회 및 수정' : 'Windows Install Date'}</span>
                <span className="text-[10px] opacity-40 font-sans">DATE</span>
              </button>
            </div>
          )}
        </div>

        {/* NETWORK & ACCOUNTS MENU (Alt+N) */}
        <div className="relative">
          <button
            onClick={() => setOpenMenu(openMenu === 'network' ? null : 'network')}
            className={`px-2.5 py-1 rounded hover:bg-slate-800 transition-colors flex items-center gap-1 font-bold ${
              openMenu === 'network' ? 'bg-slate-800 text-sky-400' : 'text-slate-200'
            }`}
          >
            <span>{isKo ? '네트워크/계정(N)' : 'Network(N)'}</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>
          {openMenu === 'network' && (
            <div className="absolute left-0 top-full mt-1 w-72 bg-slate-900 border border-slate-700 shadow-2xl rounded-lg py-1 z-50 animate-in fade-in-50 duration-150">
              <div className="px-3 py-1 text-[10px] text-sky-400 font-bold uppercase tracking-wider border-b border-slate-800">
                {isKo ? 'LAN 공유 & 취약점 포트 차단' : 'LAN Sharing & Port Security'}
              </div>
              <button onClick={() => handleAction('net_shares')} className="w-full px-3 py-1.5 text-left hover:bg-sky-950/50 hover:text-sky-300 flex items-center justify-between">
                <span>{isKo ? '📁 LAN 파일/프린터 네트워크 공유 활성화' : 'Enable LAN Sharing & SMB'}</span>
                <span className="text-[10px] text-sky-400 font-sans">SMB</span>
              </button>
              <button onClick={() => handleAction('setup_wizard')} className="w-full px-3 py-1.5 text-left hover:bg-sky-950/50 hover:text-sky-300 flex items-center justify-between">
                <span>{isKo ? '🛠️ WinPE LAN 공유 환경 설정 마법사' : 'WinPE Network Setup Wizard'}</span>
                <span className="text-[10px] opacity-40 font-sans">WIZARD</span>
              </button>
              <button onClick={() => handleAction('user_accounts')} className="w-full px-3 py-1.5 text-left hover:bg-sky-950/50 hover:text-sky-300 flex items-center justify-between">
                <span>{isKo ? '👤 로컬 계정 생성 & 비밀번호 정책' : 'Local User Accounts & ACL'}</span>
                <span className="text-[10px] opacity-40 font-sans">USER</span>
              </button>
              <button onClick={() => handleAction('offline_pwd')} className="w-full px-3 py-1.5 text-left hover:bg-sky-950/50 hover:text-sky-300 flex items-center justify-between">
                <span>{isKo ? '🔑 오프라인 SAM 계정 비밀번호 초기화' : 'Offline SAM Password Reset'}</span>
                <span className="text-[10px] opacity-40 font-sans">SAM</span>
              </button>
              <button onClick={() => handleAction('sharing_guide')} className="w-full px-3 py-1.5 text-left hover:bg-sky-950/50 hover:text-sky-300 flex items-center justify-between">
                <span>{isKo ? '💡 네트워크 공유 안전 가이드라인' : 'Network Sharing Guidelines'}</span>
                <span className="text-[10px] opacity-40 font-sans">GUIDE</span>
              </button>
              <button onClick={() => handleAction('latency_diag')} className="w-full px-3 py-1.5 text-left hover:bg-sky-950/50 hover:text-sky-300 flex items-center justify-between">
                <span>{isKo ? '🌐 실시간 ICMP 핑 지연시간 진단' : 'Real-time Network Latency'}</span>
                <span className="text-[10px] text-sky-400 font-sans">PING</span>
              </button>
              <button onClick={() => handleAction('port_blocker')} className="w-full px-3 py-1.5 text-left hover:bg-rose-950/50 hover:text-rose-300 flex items-center justify-between text-rose-300">
                <span>{isKo ? '🔒 취약 포트 차단 (135/137/139/445/3389)' : 'Block Vulnerable Ports (445/3389)'}</span>
                <span className="text-[10px] text-rose-400 font-sans">FIREWALL</span>
              </button>
            </div>
          )}
        </div>

        {/* TOOLS & DLL SUITE MENU (Alt+T) */}
        <div className="relative">
          <button
            onClick={() => setOpenMenu(openMenu === 'tools' ? null : 'tools')}
            className={`px-2.5 py-1 rounded hover:bg-slate-800 transition-colors flex items-center gap-1 font-bold ${
              openMenu === 'tools' ? 'bg-slate-800 text-purple-400' : 'text-slate-200'
            }`}
          >
            <span>{isKo ? '도구/스위트(T)' : 'Tools(T)'}</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>
          {openMenu === 'tools' && (
            <div className="absolute left-0 top-full mt-1 w-72 bg-slate-900 border border-slate-700 shadow-2xl rounded-lg py-1 z-50 animate-in fade-in-50 duration-150">
              <div className="px-3 py-1 text-[10px] text-purple-400 font-bold uppercase tracking-wider border-b border-slate-800">
                {isKo ? '16대 순수 창작 Win32 DLL & 도구' : '16 Native Win32 DLLs & Tools'}
              </div>
              <button onClick={() => { setActiveTab('dashboard'); setOpenMenu(null); }} className="w-full px-3 py-1.5 text-left hover:bg-purple-950/50 hover:text-purple-300 flex items-center justify-between">
                <span>{isKo ? '🧩 16대 순수 창작 Win32 DLL 패널' : '16 Native DLL Suite Panel'}</span>
                <span className="text-[10px] text-purple-400 font-sans">DLL</span>
              </button>
              <button onClick={() => handleAction('startup_manager')} className="w-full px-3 py-1.5 text-left hover:bg-purple-950/50 hover:text-purple-300 flex items-center justify-between">
                <span>{isKo ? '🚀 시작프로그램 (Startup Apps) 관리' : 'Startup Apps Manager'}</span>
                <span className="text-[10px] opacity-40 font-sans">STARTUP</span>
              </button>
              <button onClick={() => handleAction('app_manager')} className="w-full px-3 py-1.5 text-left hover:bg-purple-950/50 hover:text-purple-300 flex items-center justify-between">
                <span>{isKo ? '📦 Windows 기본 앱 / UWP 제거' : 'Windows System Apps Manager'}</span>
                <span className="text-[10px] opacity-40 font-sans">APPS</span>
              </button>
              <button onClick={() => handleAction('edge_mgr')} className="w-full px-3 py-1.5 text-left hover:bg-purple-950/50 hover:text-purple-300 flex items-center justify-between">
                <span>{isKo ? '🌐 Edge 브라우저 정책 관리자' : 'Edge Browser Policy Manager'}</span>
                <span className="text-[10px] opacity-40 font-sans">EDGE</span>
              </button>
              <button onClick={() => handleAction('app_health_suite')} className="w-full px-3 py-1.5 text-left hover:bg-purple-950/50 hover:text-purple-300 flex items-center justify-between">
                <span>{isKo ? '🏥 앱 무결성 및 자동 복구 스위트' : 'App Health & Auto Repair'}</span>
                <span className="text-[10px] opacity-40 font-sans">HEALTH</span>
              </button>
              <button onClick={() => handleAction('setup_wizard')} className="w-full px-3 py-1.5 text-left hover:bg-purple-950/50 hover:text-purple-300 flex items-center justify-between">
                <span>{isKo ? '🛠️ WinPE 환경 설정 마법사' : 'WinPE Setup Wizard'}</span>
                <span className="text-[10px] opacity-40 font-sans">SETUP</span>
              </button>
              <button onClick={() => handleAction('mobile_connect')} className="w-full px-3 py-1.5 text-left hover:bg-purple-950/50 hover:text-purple-300 flex items-center justify-between">
                <span>{isKo ? '📱 모바일 동기화 및 원격 제어' : 'Mobile Connect & Remote'}</span>
                <span className="text-[10px] opacity-40 font-sans">QR</span>
              </button>
              <button onClick={() => handleAction('terminal')} className="w-full px-3 py-1.5 text-left hover:bg-purple-950/50 hover:text-purple-300 flex items-center justify-between">
                <span>{isKo ? '💻 엔지니어 명령 콘솔 & 로그' : 'Engineer Command Terminal'}</span>
                <span className="text-[10px] opacity-40 font-sans">CMD</span>
              </button>
              <button onClick={() => handleAction('winpurify')} className="w-full px-3 py-1.5 text-left hover:bg-purple-950/50 hover:text-purple-300 flex items-center justify-between">
                <span>{isKo ? '🛡️ WinPurify 블로트웨어 정제' : 'WinPurify Bloatware Purge'}</span>
                <span className="text-[10px] opacity-40 font-sans">PURIFY</span>
              </button>
            </div>
          )}
        </div>

        {/* HELP MENU (Alt+H) */}
        <div className="relative">
          <button
            onClick={() => setOpenMenu(openMenu === 'help' ? null : 'help')}
            className={`px-2.5 py-1 rounded hover:bg-slate-800 transition-colors flex items-center gap-1 font-bold ${
              openMenu === 'help' ? 'bg-slate-800 text-sky-300' : 'text-slate-200'
            }`}
          >
            <span>{isKo ? '도움말(H)' : 'Help(H)'}</span>
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>
          {openMenu === 'help' && (
            <div className="absolute left-0 top-full mt-1 w-96 bg-slate-900 border border-slate-700 shadow-2xl rounded-lg py-1 z-50 animate-in fade-in-50 duration-150 overflow-hidden max-h-[80vh] flex flex-col">
              <div className="px-3 py-1.5 text-[10px] text-sky-400 font-bold uppercase tracking-wider border-b border-slate-800 bg-slate-950/40 shrink-0">
                {isKo ? '📋 엔지니어 기술 정비 포털 (Technician Index)' : 'Technician Master Index'}
              </div>

              <div className="overflow-y-auto custom-scrollbar flex-1">
                {/* [시스템 기술 매뉴얼] */}
                <div className="px-3 py-1 text-[9px] text-slate-500 font-bold uppercase tracking-tighter mt-1">
                  {isKo ? '[시스템 기술 매뉴얼]' : '[System Tech Manuals]'}
                </div>
                <button onClick={() => openModal('HELP_DETAIL', { helpKey: 'masterRepair' })} className="w-full px-3 py-1.5 text-left hover:bg-sky-950/50 hover:text-sky-300 flex items-center justify-between">
                  <span>{isKo ? '📘 01. 마스터 OS 복구 & 무결성' : '01. Master OS Repair'}</span>
                  <span className="text-[10px] opacity-40 font-mono text-emerald-400">GUIDE</span>
                </button>
                <button onClick={() => openModal('HELP_DETAIL', { helpKey: 'ultimatePower' })} className="w-full px-3 py-1.5 text-left hover:bg-sky-950/50 hover:text-sky-300 flex items-center justify-between">
                  <span>{isKo ? '⏱️ 02. 초정밀 0.500ms 타이머 튜닝' : '02. 0.500ms Timer Guide'}</span>
                  <span className="text-[10px] opacity-40 font-mono text-emerald-400">GUIDE</span>
                </button>
                <button onClick={() => openModal('HELP_DETAIL', { helpKey: 'winPurify' })} className="w-full px-3 py-1.5 text-left hover:bg-sky-950/50 hover:text-sky-300 flex items-center justify-between">
                  <span>{isKo ? '💾 03. NVMe SMART & 디스크 정제' : '03. Storage Purge Guide'}</span>
                  <span className="text-[10px] opacity-40 font-mono text-emerald-400">GUIDE</span>
                </button>
                <button onClick={() => openModal('HELP_DETAIL', { helpKey: 'netReset' })} className="w-full px-3 py-1.5 text-left hover:bg-sky-950/50 hover:text-sky-300 flex items-center justify-between">
                  <span>{isKo ? '🔒 04. LAN 공유 & 포트 보안' : '04. Network Security'}</span>
                  <span className="text-[10px] opacity-40 font-mono text-emerald-400">GUIDE</span>
                </button>

                <div className="my-1 border-t border-slate-800" />

                {/* [16대 순수 창작 Win32 DLL 제어] */}
                <div className="px-3 py-1 text-[9px] text-purple-500 font-bold uppercase tracking-tighter">
                  {isKo ? '[16대 순수 창작 Win32 DLL 제어]' : '[16 Native Win32 DLLs]'}
                </div>
                <div className="grid grid-cols-2 gap-x-1 px-1">
                  {[
                    { id: 'dll_1', name: 'AhBiTimerOpt.dll', descKo: '0.500ms 타이머', descEn: '0.5ms Timer', action: () => { handleAction('timer_05ms'); navigateToTab('performance', () => window.dispatchEvent(new CustomEvent('switch-performance-subtab', { detail: 'services' }))); } },
                    { id: 'dll_2', name: 'AhBiShareAcl.dll', descKo: '네트워크 공유', descEn: 'Share ACL', action: () => { navigateToTab('network_accounts', () => window.dispatchEvent(new CustomEvent('switch-network-subtab', { detail: 'sharing' }))); } },
                    { id: 'dll_3', name: 'AhBiHiveMount.dll', descKo: '오프라인 레지스트리', descEn: 'Hive Mount', action: () => { navigateToTab('network_accounts', () => { window.dispatchEvent(new CustomEvent('switch-network-subtab', { detail: 'accounts' })); openModal('OFFLINE_ACCOUNT_REPAIR'); }); } },
                    { id: 'dll_4', name: 'AhBiDiskRaw.dll', descKo: 'SMART IOCTL', descEn: 'SMART IOCTL', action: () => { navigateToTab('disk', () => { window.dispatchEvent(new CustomEvent('switch-disk-subtab', { detail: 'disk' })); openModal('DISK_SMART_DIAGNOSTIC', { diskNumber: 0, driveIndex: 0 }); }); } },
                    { id: 'dll_5', name: 'AhBiVssLite.dll', descKo: '섀도 복사본', descEn: 'VSS Shadow', action: () => { navigateToTab('repair', () => { window.dispatchEvent(new CustomEvent('switch-repair-subtab', { detail: 'integrity' })); openModal('VSS_MANAGER'); }); } },
                    { id: 'dll_6', name: 'AhBiNetFast.dll', descKo: 'SMB 네트워크', descEn: 'Net Fast', action: () => { navigateToTab('network_accounts', () => window.dispatchEvent(new CustomEvent('switch-network-subtab', { detail: 'sharing' }))); } },
                    { id: 'dll_7', name: 'AhBiAccountSam.dll', descKo: 'SAM 계정 복구', descEn: 'Account SAM', action: () => { navigateToTab('network_accounts', () => { window.dispatchEvent(new CustomEvent('switch-network-subtab', { detail: 'accounts' })); openModal('OFFLINE_ACCOUNT_REPAIR'); }); } },
                    { id: 'dll_8', name: 'AhBiBcdBoot.dll', descKo: 'BCD 부팅 마법사', descEn: 'BCD Boot', action: () => { navigateToTab('repair', () => { window.dispatchEvent(new CustomEvent('switch-repair-subtab', { detail: 'repair' })); openModal('BOOT_REPAIR'); }); } },
                    { id: 'dll_9', name: 'AhBiMemPurge.dll', descKo: '스탠바이 RAM 정제', descEn: 'Mem Purge', action: () => { handleAction('mem_purge'); navigateToTab('performance', () => window.dispatchEvent(new CustomEvent('switch-performance-subtab', { detail: 'services' }))); } },
                    { id: 'dll_10', name: 'AhBiFileUnlock.dll', descKo: '디스크 파지', descEn: 'File Unlock', action: () => { navigateToTab('disk', () => { window.dispatchEvent(new CustomEvent('switch-disk-subtab', { detail: 'clean' })); openModal('WIN_PURIFY'); }); } },
                    { id: 'dll_11', name: 'AhBiCpuTopology.dll', descKo: 'CPU 토폴로지', descEn: 'CPU Topology', action: () => { navigateToTab('performance', () => window.dispatchEvent(new CustomEvent('switch-performance-subtab', { detail: 'power' }))); } },
                    { id: 'dll_12', name: 'AhBiScmOpt.dll', descKo: '게이밍 서비스', descEn: 'Gaming Svc', action: () => { navigateToTab('performance', () => { window.dispatchEvent(new CustomEvent('switch-performance-subtab', { detail: 'gaming' })); openModal('GAMING_MODE'); }); } },
                    { id: 'dll_13', name: 'AhBiEvtClean.dll', descKo: '이벤트 로그 정제', descEn: 'Log Purge', action: () => { navigateToTab('disk', () => { window.dispatchEvent(new CustomEvent('switch-disk-subtab', { detail: 'clean' })); openModal('WIN_PURIFY'); }); } },
                    { id: 'dll_14', name: 'AhBiAudioOpt.dll', descKo: '오디오 레이턴시', descEn: 'Audio Opt', action: () => { navigateToTab('performance', () => window.dispatchEvent(new CustomEvent('switch-performance-subtab', { detail: 'services' }))); } },
                    { id: 'dll_15', name: 'AhBiSysRestore.dll', descKo: '복원 지점 생성', descEn: 'Sys Restore', action: () => { navigateToTab('repair', () => { window.dispatchEvent(new CustomEvent('switch-repair-subtab', { detail: 'repair' })); handleAction('create_restore'); }); } },
                    { id: 'dll_16', name: 'AhBiGpuOpt.dll', descKo: 'GPU 가속 & HAGS', descEn: 'GPU HAGS', action: () => { navigateToTab('performance', () => window.dispatchEvent(new CustomEvent('switch-performance-subtab', { detail: 'gaming' }))); } },
                  ].map((dll, idx) => (
                    <button 
                      key={dll.id} 
                      onClick={() => { dll.action(); setOpenMenu(null); }}
                      className="px-2 py-1 text-left hover:bg-purple-950/30 text-[10px] text-slate-400 hover:text-purple-300 transition-colors truncate flex items-center justify-between group"
                      title={isKo ? `${dll.name} (${dll.descKo}) 실행` : `Execute ${dll.name} (${dll.descEn})`}
                    >
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="text-[9px] opacity-30 font-mono w-3 shrink-0">{(idx + 1).toString().padStart(2, '0')}</span>
                        <span className="truncate">{dll.name}</span>
                      </div>
                      <span className="text-[8.5px] text-purple-400/50 group-hover:text-purple-300 shrink-0 font-sans ml-1">
                        {isKo ? dll.descKo : dll.descEn}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="my-1 border-t border-slate-800" />

                <button onClick={() => handleAction('dll_integrity')} className="w-full px-3 py-1.5 text-left hover:bg-purple-950/50 hover:text-purple-300 flex items-center justify-between">
                  <span>{isKo ? '🔍 05. 16대 DLL 무결성 서명 확인' : '05. 16 DLL Integrity'}</span>
                  <span className="text-[10px] text-purple-400 font-sans">SCAN</span>
                </button>
                <button onClick={() => handleAction('github_update')} className="w-full px-3 py-1.5 text-left hover:bg-emerald-950/50 hover:text-emerald-300 flex items-center justify-between">
                  <span>{isKo ? '🔄 06. GitHub 실시간 업데이트' : '06. GitHub Live Update'}</span>
                  <span className="text-[10px] text-emerald-400 font-sans">v{CURRENT_APP_VERSION}</span>
                </button>
                <button onClick={() => handleAction('license_info')} className="w-full px-3 py-1.5 text-left hover:bg-sky-950/50 hover:text-sky-300 flex items-center justify-between">
                  <span>{isKo ? '📜 07. 소프트웨어 라이선스 & 오픈소스 고지' : '07. Software License & Notice'}</span>
                  <span className="text-[10px] opacity-40 font-mono text-sky-400">LEGAL</span>
                </button>
                <button onClick={() => openModal('HELP_DETAIL', { helpKey: 'sysRequirements', overrideTitle: isKo ? '08. 시스템 진단 요약 및 하드웨어 사양' : '08. System Specs & Diagnostics', overrideDesc: isKo ? '현재 시스템의 CPU/RAM 토폴로지, 드라이브 SMART 상태, WinPE/Host 구동 모드 사양 요약 가이드입니다.' : 'System summary of CPU/RAM topology, drive SMART status, and WinPE/Host execution mode specifications.' })} className="w-full px-3 py-1.5 text-left hover:bg-sky-950/50 hover:text-sky-300 flex items-center justify-between">
                  <span>{isKo ? 'ℹ️ 08. 시스템 진단 요약 및 하드웨어 사양' : '08. System Specs & Diagnostics'}</span>
                  <span className="text-[10px] opacity-40 font-mono text-sky-400">SPECS</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Menu Bar Right Section: Engineer Status & Quick Action HUD */}
      <div className="flex items-center gap-2">
        {/* Quick Modal Launcher Spotlight Button */}
        <button
          onClick={() => window.dispatchEvent(new CustomEvent('open-quick-modal-launcher'))}
          className="px-2 py-0.5 rounded text-[11px] font-bold flex items-center gap-1.5 transition-all border bg-indigo-950/70 border-indigo-500/40 text-indigo-300 hover:bg-indigo-900/80 cursor-pointer shadow-sm active:scale-95"
          title={isKo ? '모든 시스템 수리 & 진단 모달 빠른 검색 및 실행 (단축키: Ctrl+Shift+P)' : 'Quick Modal Launcher (Shortcut: Ctrl+Shift+P)'}
        >
          <Sparkles className="w-3 h-3 text-indigo-400 animate-pulse" />
          <span className="hidden sm:inline">{isKo ? '⚡ 모달 빠른 실행' : '⚡ Quick Run'}</span>
          <span className="text-[9px] font-mono text-indigo-400/80 border border-indigo-500/30 px-1 rounded bg-black/40">Ctrl+Shift+P</span>
        </button>

        {/* Minimized Background Tasks Button */}
        {minimizedModals && minimizedModals.length > 0 && (
          <button
            onClick={() => {
              if (minimizedModals.length > 0) {
                restoreModal(minimizedModals[0]);
              }
            }}
            className="px-2 py-0.5 rounded text-[11px] font-bold flex items-center gap-1.5 transition-all border bg-emerald-950/80 border-emerald-500/50 text-emerald-300 hover:bg-emerald-900/80 cursor-pointer animate-pulse"
            title={isKo ? '클릭하여 백그라운드 위저드 복원' : 'Click to restore background task'}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            <span>{isKo ? `백그라운드 (${minimizedModals.length})` : `Tasks (${minimizedModals.length})`}</span>
          </button>
        )}


        {/* Admin Privilege Tag */}
        <div className={`hidden lg:flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-mono font-bold border ${
          isAdmin 
            ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-400' 
            : 'bg-rose-950/60 border-rose-500/30 text-rose-400'
        }`}>
          <ShieldCheck className="w-3 h-3" />
          <span>{isAdmin ? 'ADMIN' : 'USER'}</span>
        </div>

        {/* Navigation Style Toggle (Engineer Console vs Standard View) */}
        <button
          onClick={() => setNavigationStyle(navigationStyle === 'engineer' ? 'standard' : 'engineer')}
          className={`px-2 py-0.5 rounded text-[11px] font-bold flex items-center gap-1 transition-colors border ${
            navigationStyle === 'engineer' 
              ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300' 
              : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
          }`}
          title={isKo ? '엔지니어 콘솔 트리 모드 / 표준 카드 모드 전환' : 'Toggle Engineer Console / Standard View'}
        >
          <Layers className="w-3 h-3 text-emerald-400" />
          <span>{navigationStyle === 'engineer' ? (isKo ? '엔지니어 트리 콘솔' : 'Engineer Console') : (isKo ? '표준 카드 모드' : 'Standard Cards')}</span>
        </button>
      </div>
    </div>
  );
};

export default EngineerMenuBar;
