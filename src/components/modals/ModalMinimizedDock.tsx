import React from 'react';
import { useModalStore, ModalType } from '@/store/useModalStore';
import { 
  Maximize2, 
  X, 
  Layers, 
  HardDrive, 
  ShieldCheck, 
  Zap, 
  Wrench, 
  Sparkles, 
  Smartphone, 
  RotateCcw,
  CheckCircle2,
  Activity
} from 'lucide-react';

interface ModalMinimizedDockProps {
  lang: 'KO' | 'EN';
}

const MODAL_INFO: Record<string, { titleKo: string; titleEn: string; icon: React.ReactNode; color: string }> = {
  CHKDSK: { titleKo: 'CHKDSK 디스크 복구', titleEn: 'CHKDSK Recovery', icon: <HardDrive className="w-3.5 h-3.5" />, color: 'text-amber-400 border-amber-500/40 bg-amber-500/10' },
  DISM: { titleKo: 'DISM / SFC 무결성 수리', titleEn: 'DISM/SFC Repair', icon: <ShieldCheck className="w-3.5 h-3.5" />, color: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10' },
  GPEDIT: { titleKo: '로컬 그룹 정책기(gpedit)', titleEn: 'Gpedit Installer', icon: <Wrench className="w-3.5 h-3.5" />, color: 'text-indigo-400 border-indigo-500/40 bg-indigo-500/10' },
  APP_REPAIR: { titleKo: '윈도우 앱 통합 수리', titleEn: 'App Repair Suite', icon: <Activity className="w-3.5 h-3.5" />, color: 'text-teal-400 border-teal-500/40 bg-teal-500/10' },
  SYSTEM_APP: { titleKo: '시스템 앱 관리자', titleEn: 'System App Mgr', icon: <Layers className="w-3.5 h-3.5" />, color: 'text-blue-400 border-blue-500/40 bg-blue-500/10' },
  STARTUP_MANAGER: { titleKo: '시작프로그램 최적화', titleEn: 'Startup Mgr', icon: <Zap className="w-3.5 h-3.5" />, color: 'text-amber-400 border-amber-500/40 bg-amber-500/10' },
  EDGE_MANAGER: { titleKo: 'Edge & 정책 제어', titleEn: 'Edge Policy Mgr', icon: <Wrench className="w-3.5 h-3.5" />, color: 'text-cyan-400 border-cyan-500/40 bg-cyan-500/10' },
  WIN_PURIFY: { titleKo: 'WinPurify 시스템 파지', titleEn: 'WinPurify Suite', icon: <ShieldCheck className="w-3.5 h-3.5" />, color: 'text-rose-400 border-rose-500/40 bg-rose-500/10' },
  APP_HEALTH: { titleKo: '앱 무결성 진단', titleEn: 'App Health Suite', icon: <Activity className="w-3.5 h-3.5" />, color: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10' },
  GAMING_MODE: { titleKo: '게이밍 저지연 튜닝', titleEn: 'Gaming Mode Tuning', icon: <Zap className="w-3.5 h-3.5" />, color: 'text-amber-400 border-amber-500/40 bg-amber-500/10' },
  OFFLINE_ACCOUNT_REPAIR: { titleKo: '오프라인 SAM 암호 리셋', titleEn: 'Offline SAM Reset', icon: <ShieldCheck className="w-3.5 h-3.5" />, color: 'text-purple-400 border-purple-500/40 bg-purple-500/10' },
  BOOT_REPAIR: { titleKo: '부팅 BCD 수리 위저드', titleEn: 'Boot BCD Repair', icon: <Wrench className="w-3.5 h-3.5" />, color: 'text-orange-400 border-orange-500/40 bg-orange-500/10' },
  SETUP_WIZARD: { titleKo: '네트워크 공유 설정 위저드', titleEn: 'Network Sharing Wizard', icon: <ShieldCheck className="w-3.5 h-3.5" />, color: 'text-blue-400 border-blue-500/40 bg-blue-500/10' },
  IMAGING_PROGRESS: { titleKo: '디스크 이미징 백업', titleEn: 'Disk Imaging Progress', icon: <HardDrive className="w-3.5 h-3.5" />, color: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10' },
  DISK_BATCH_CREATE: { titleKo: '디스크 일괄 생성기', titleEn: 'Batch Disk Creator', icon: <HardDrive className="w-3.5 h-3.5" />, color: 'text-indigo-400 border-indigo-500/40 bg-indigo-500/10' },
  ISO_MANAGER: { titleKo: 'ISO 마운트 & 추출', titleEn: 'ISO Manager', icon: <Layers className="w-3.5 h-3.5" />, color: 'text-teal-400 border-teal-500/40 bg-teal-500/10' },
  VSS_MANAGER: { titleKo: 'VSS 섀도 볼륨 관리', titleEn: 'VSS Shadow Manager', icon: <RotateCcw className="w-3.5 h-3.5" />, color: 'text-cyan-400 border-cyan-500/40 bg-cyan-500/10' },
  AI_ASSISTANT: { titleKo: 'AI 시스템 보조 비서', titleEn: 'AI Assistant', icon: <Sparkles className="w-3.5 h-3.5" />, color: 'text-blue-400 border-blue-500/40 bg-blue-500/10' },
  MOBILE_CONNECT: { titleKo: '모바일 원격 연결', titleEn: 'Mobile Connect', icon: <Smartphone className="w-3.5 h-3.5" />, color: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10' }
};

export const ModalMinimizedDock: React.FC<ModalMinimizedDockProps> = ({ lang }) => {
  const { minimizedModals, restoreModal, closeSpecificModal } = useModalStore();
  const isKo = lang === 'KO';

  if (!minimizedModals || minimizedModals.length === 0) {
    return null;
  }

  const handleRestoreAll = () => {
    if (minimizedModals.length > 0) {
      restoreModal(minimizedModals[0]);
    }
  };

  const handleCloseAll = () => {
    [...minimizedModals].forEach(type => closeSpecificModal(type));
  };

  return (
    <div className="fixed bottom-14 right-6 z-[9990] flex flex-col items-end gap-2 animate-in slide-in-from-bottom-4 duration-200">
      <div className="bg-slate-900/95 dark:bg-black/95 backdrop-blur-xl border border-slate-700/80 shadow-2xl rounded-2xl p-2.5 max-w-sm sm:max-w-md w-full flex flex-col gap-2">
        {/* Dock Header */}
        <div className="flex items-center justify-between px-2 pb-1.5 border-b border-white/5 text-[11px] font-mono">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="font-bold text-slate-300">
              {isKo ? `백그라운드 활성 도구 (${minimizedModals.length})` : `Background Tasks (${minimizedModals.length})`}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[10px]">
            <button
              onClick={handleRestoreAll}
              className="text-indigo-400 hover:text-indigo-300 font-bold transition-colors cursor-pointer"
            >
              {isKo ? '복원' : 'Restore'}
            </button>
            <span className="text-slate-600">·</span>
            <button
              onClick={handleCloseAll}
              className="text-slate-400 hover:text-rose-400 font-bold transition-colors cursor-pointer"
            >
              {isKo ? '모두 닫기' : 'Close All'}
            </button>
          </div>
        </div>

        {/* Minimized Modals List */}
        <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto custom-scrollbar pr-1">
          {minimizedModals.map((modalType) => {
            const info = MODAL_INFO[modalType] || {
              titleKo: modalType,
              titleEn: modalType,
              icon: <Wrench className="w-3.5 h-3.5" />,
              color: 'text-slate-300 border-slate-700 bg-slate-800/60'
            };

            return (
              <div
                key={modalType}
                className="flex items-center justify-between gap-2 p-1.5 rounded-xl bg-slate-950/70 border border-white/5 hover:border-slate-600/80 transition-all group"
              >
                <button
                  type="button"
                  onClick={() => restoreModal(modalType)}
                  className="flex-1 flex items-center gap-2 text-left cursor-pointer min-w-0"
                  title={isKo ? '클릭하여 화면 복원' : 'Click to restore window'}
                >
                  <div className={`p-1.5 rounded-lg border shrink-0 ${info.color}`}>
                    {info.icon}
                  </div>
                  <div className="truncate min-w-0">
                    <div className="text-xs font-bold text-slate-200 group-hover:text-indigo-300 transition-colors truncate">
                      {isKo ? info.titleKo : info.titleEn}
                    </div>
                    <div className="text-[9.5px] font-mono text-slate-500 uppercase">
                      {modalType}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => restoreModal(modalType)}
                    className="p-1 hover:bg-indigo-600/20 text-slate-400 hover:text-indigo-300 rounded-lg transition-colors cursor-pointer"
                    title={isKo ? '복원' : 'Restore'}
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => closeSpecificModal(modalType)}
                    className="p-1 hover:bg-rose-600/20 text-slate-400 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                    title={isKo ? '닫기' : 'Close'}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
