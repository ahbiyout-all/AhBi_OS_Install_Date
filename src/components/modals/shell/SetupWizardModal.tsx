
import React, { useState, useEffect, useRef } from 'react';
import { SYSTEM_ICONS, I18N } from '@/constants';
import { Language } from '@/types';

export type WizardMode = 'host' | 'client' | 'stop_host' | 'restore_client' | 'deep_repair' | 'hardening';

interface SetupStep {
  id: string;
  label: string;
  status: 'pending' | 'loading' | 'success' | 'error';
}

interface SetupWizardModalProps {
  isOpen: boolean;
  mode: WizardMode;
  lang: Language;
  onClose: () => void;
  onFinish: () => void;
  runCommand: (mode: string, stepIndex: number, description: string) => Promise<{ success: boolean; output?: string; error?: string }>;
  hasPowerShell?: boolean;
}

const SetupWizardModal: React.FC<SetupWizardModalProps> = ({ isOpen, mode, lang, onClose, onFinish, runCommand, hasPowerShell }) => {
  const [currentStepIdx, setCurrentStepIdx] = useState(-1);
  const [logs, setLogs] = useState<string[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);
  const t = I18N[lang];

  useEffect(() => {
    if (currentStepIdx >= 0) {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, currentStepIdx]);

  const hostSteps: SetupStep[] = [
    { id: 'h_firewall', label: lang === 'KO' ? '파일 및 프린터 공유 방화벽 허용' : 'Allow File/Printer Sharing Firewall', status: 'pending' },
    { id: 'h_services', label: lang === 'KO' ? '서버(LanmanServer) 서비스 활성화' : 'Activate LanmanServer Service', status: 'pending' },
    { id: 'h_lsa', label: lang === 'KO' ? '익명 접근 및 로그온 권한 일괄 할당' : 'Unblock Anonymous & Assign Logon Rights', status: 'pending' },
    { id: 'h_password', label: lang === 'KO' ? '암호 보호 공유 정책 비활성화' : 'Disable Password Protected Sharing', status: 'pending' },
    { id: 'h_advanced', label: lang === 'KO' ? '고급 공유 모드 및 경로 보호 활성화' : 'Activate Advanced Sharing & Path Protection', status: 'pending' },
    { id: 'h_smbdirect', label: lang === 'KO' ? 'SMB 다이렉트(RDMA) 최적화 활성화' : 'Enable SMB Direct (RDMA) Optimization', status: 'pending' },
    { id: 'h_ntfs', label: lang === 'KO' ? '공유 폴더 NTFS 권한(Everyone) 자동 주입' : 'Auto-inject NTFS Permissions (Everyone)', status: 'pending' },
  ];

  const clientSteps: SetupStep[] = [
    { id: 'c_services', label: lang === 'KO' ? '워크스테이션 및 핵심 네트워크 서비스 활성화' : 'Activate Workstation & Core Network Services', status: 'pending' },
    { id: 'c_discovery', label: lang === 'KO' ? '네트워크 탐색 및 SSDP 활성화' : 'Activate Network Discovery & SSDP', status: 'pending' },
    { id: 'c_smb1', label: lang === 'KO' ? 'SMB 1.0 프로토콜 호환성 활성화' : 'Activate SMB 1.0 Compatibility', status: 'pending' },
    { id: 'c_signing', label: lang === 'KO' ? '0x80070035 해결 및 게스트 인증 허용' : 'Fix 0x80070035 & Allow Guest Auth', status: 'pending' },
    { id: 'c_netbios', label: lang === 'KO' ? 'NetBIOS over TCP/IP 강제 활성화' : 'Force NetBIOS over TCP/IP', status: 'pending' },
    { id: 'c_llmnr', label: lang === 'KO' ? 'LLMNR 및 mDNS 이름 해석 최적화' : 'Optimize LLMNR & mDNS Name Resolution', status: 'pending' },
    { id: 'c_priority', label: lang === 'KO' ? '물리 어댑터 우선순위 최적화' : 'Optimize Physical Adapter Priority', status: 'pending' },
  ];

  const deepRepairSteps: SetupStep[] = [
    { id: 'dr_stack', label: lang === 'KO' ? '네트워크 스택(Winsock/TCP-IP) 초기화' : 'Reset Network Stack (Winsock/TCP-IP)', status: 'pending' },
    { id: 'dr_dns', label: lang === 'KO' ? 'DNS 캐시 플러시 및 ARP 테이블 초기화' : 'Flush DNS Cache & Reset ARP Table', status: 'pending' },
    { id: 'dr_creds', label: lang === 'KO' ? '저장된 모든 네트워크 자격 증명 삭제' : 'Clear All Saved Network Credentials', status: 'pending' },
    { id: 'dr_discovery', label: lang === 'KO' ? '네트워크 탐색 서비스 강제 재등록' : 'Force Re-register Discovery Services', status: 'pending' },
    { id: 'dr_ports', label: lang === 'KO' ? '표준 공유 포트(445, 139) 강제 개방' : 'Force Open Standard Sharing Ports', status: 'pending' },
  ];

  const hardeningSteps: SetupStep[] = [
    { id: 'hd_shares', label: lang === 'KO' ? '모든 사용자 공유 폴더 일괄 해제' : 'Unshare All User Folders', status: 'pending' },
    { id: 'hd_guest', label: lang === 'KO' ? '게스트 계정 및 익명 접근 완전 차단' : 'Block Guest Account & Anonymous Access', status: 'pending' },
    { id: 'hd_smb1', label: lang === 'KO' ? '보안 취약점 SMB 1.0 프로토콜 제거' : 'Remove Insecure SMB 1.0 Protocol', status: 'pending' },
    { id: 'hd_firewall', label: lang === 'KO' ? '공유 관련 방화벽 규칙 전면 폐쇄' : 'Close All Sharing Firewall Rules', status: 'pending' },
    { id: 'hd_services', label: lang === 'KO' ? '불필요한 공유 서비스 중단 및 비활성화' : 'Stop & Disable Unnecessary Sharing Services', status: 'pending' },
  ];

  const stopHostSteps: SetupStep[] = [
    { id: 's_shares', label: lang === 'KO' ? '모든 공유 폴더 해제' : 'Unshare All Folders', status: 'pending' },
    { id: 's_firewall', label: lang === 'KO' ? '공유 방화벽 및 포트 폐쇄' : 'Close Sharing Firewall & Ports', status: 'pending' },
    { id: 's_services', label: lang === 'KO' ? '공유 서비스 중단 및 비활성화' : 'Stop & Disable Sharing Services', status: 'pending' },
    { id: 's_lsa', label: lang === 'KO' ? '익명 접근 차단 및 보안 강화' : 'Block Anonymous & Tighten Security', status: 'pending' },
    { id: 's_advanced', label: lang === 'KO' ? '고급 공유 설정 초기화' : 'Reset Advanced Sharing Policies', status: 'pending' },
  ];

  const restoreClientSteps: SetupStep[] = [
    { id: 'r_signing', label: lang === 'KO' ? 'SMB 보안 서명 정책 복구 (활성화)' : 'Restore SMB Security Signature (Enable)', status: 'pending' },
    { id: 'r_guest', label: lang === 'KO' ? '비인증 게스트 인증 차단 (보안 강화)' : 'Block Insecure Guest Auth', status: 'pending' },
    { id: 'r_smb1', label: lang === 'KO' ? 'SMB 1.0 프로토콜 비활성화 (권장)' : 'Disable SMB 1.0 Protocol', status: 'pending' },
    { id: 'r_firewall', label: lang === 'KO' ? '네트워크 탐색 방화벽 규칙 해제' : 'Disable Network Discovery Firewall', status: 'pending' },
    { id: 'r_netbios', label: lang === 'KO' ? 'NetBIOS 설정을 기본값으로 복구' : 'Reset NetBIOS to Default', status: 'pending' },
  ];

  const [steps, setSteps] = useState<SetupStep[]>([]);

  useEffect(() => {
    if (isOpen) {
      setSteps(mode === 'host' ? hostSteps : 
               (mode === 'client' ? clientSteps : 
               (mode === 'deep_repair' ? deepRepairSteps :
               (mode === 'hardening' ? hardeningSteps :
               (mode === 'restore_client' ? restoreClientSteps : stopHostSteps)))));
      setCurrentStepIdx(-1);
    }
  }, [isOpen, mode, lang]);

  const startSetup = async () => {
    setCurrentStepIdx(0);
    setLogs([`[INFO] Starting Wizard Sequence: ${mode.toUpperCase()}`]);
    const newSteps = [...steps];
    
    const sessionLabel = mode.toUpperCase() + '_WIZARD';
    setLogs(prev => [...prev, `[RUNNING] INIT...`]);
    const initRes = await runCommand(mode, -1, sessionLabel + "_INIT"); // -1 for INIT
    
    const initLogEntries = [];
    initLogEntries.push(initRes.success ? `[SUCCESS] INIT completed.` : `[ERROR] INIT failed.`);
    if (initRes.output) initLogEntries.push(`[OUTPUT]\n${initRes.output.trim()}`);
    if (initRes.error) initLogEntries.push(`[ERROR_DETAILS]\n${initRes.error.trim()}`);
    setLogs(prev => [...prev, ...initLogEntries]);

    for (let i = 0; i < newSteps.length; i++) {
      newSteps[i].status = 'loading';
      setSteps([...newSteps]);
      
      setLogs(prev => [...prev, `[RUNNING] ${steps[i].label}...`]);
      const res = await runCommand(mode, i, steps[i].label);
      newSteps[i].status = res.success ? 'success' : 'error';
      setSteps([...newSteps]);
      setCurrentStepIdx(i + 1);
      
      const stepLogEntries = [];
      stepLogEntries.push(res.success ? `[SUCCESS] ${steps[i].label} completed.` : `[ERROR] ${steps[i].label} failed.`);
      if (res.output) stepLogEntries.push(`[OUTPUT]\n${res.output.trim()}`);
      if (res.error) stepLogEntries.push(`[ERROR_DETAILS]\n${res.error.trim()}`);
      setLogs(prev => [...prev, ...stepLogEntries]);
      
      await new Promise(r => setTimeout(r, 400));
    }

    setLogs(prev => [...prev, `[RUNNING] FINISH...`]);
    const finishRes = await runCommand(mode, -2, sessionLabel + "_FINISH"); // -2 for FINISH
    
    const finishLogEntries = [];
    finishLogEntries.push(finishRes.success ? `[SUCCESS] FINISH completed.` : `[ERROR] FINISH failed.`);
    if (finishRes.output) finishLogEntries.push(`[OUTPUT]\n${finishRes.output.trim()}`);
    if (finishRes.error) finishLogEntries.push(`[ERROR_DETAILS]\n${finishRes.error.trim()}`);
    setLogs(prev => [...prev, ...finishLogEntries, `[DONE] Wizard sequence finished.`]);

    // Instantly sync sharing policies in the parent tab on completion, plus progressive delayed polling for slow service startups
    try {
      onFinish();
      const delays = [1500, 4000, 8000, 15000];
      delays.forEach(delay => {
        setTimeout(onFinish, delay);
      });
    } catch (err) {
      console.error("Failed to automatically sync wizard policies on completion", err);
    }
  };

  if (!isOpen) return null;

  const isHost = mode === 'host';
  const isStop = mode === 'stop_host' || mode === 'restore_client';
  const isFinished = currentStepIdx >= steps.length;

  // Track if the wizard completed successfully
  const wasFinishedRef = useRef(false);
  useEffect(() => {
    if (isFinished) {
      wasFinishedRef.current = true;
    }
  }, [isFinished]);

  // Sync on unmount if completed to handle backdrop click or random close events
  useEffect(() => {
    return () => {
      if (wasFinishedRef.current) {
        try {
          onFinish();
        } catch (err) {
          console.error("Failed to sync sharing policies on wizard modal close", err);
        }
      }
    };
  }, [onFinish]);

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
        <div className={`p-6 border-b border-white/5 bg-gradient-to-r ${isHost ? 'from-amber-900/20' : (isStop ? 'from-rose-900/20' : 'from-blue-900/20')} to-transparent shrink-0`}>
          <div className="flex items-center gap-3">
            <div className={`p-2 ${isHost ? 'bg-amber-600' : (isStop ? 'bg-rose-600' : 'bg-blue-600')} rounded-lg shadow-lg shrink-0`}>
              <SYSTEM_ICONS.Bolt className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-black text-white uppercase tracking-tighter">
                {isHost ? (lang === 'KO' ? '내 폴더 공유 (Host) 마법사' : 'Share Folders (Host) Wizard') : 
                 mode === 'stop_host' ? (lang === 'KO' ? '공유 중단 (Stop) 마법사' : 'Stop Sharing Wizard') :
                 mode === 'restore_client' ? (lang === 'KO' ? '접근 설정 초기화 (Restore) 마법사' : 'Restore Client Access Wizard') :
                 mode === 'hardening' ? (lang === 'KO' ? '보안 강화 (Hardening) 마법사' : 'Security Hardening Wizard') :
                 mode === 'deep_repair' ? (lang === 'KO' ? '심층 수리 (Deep Repair) 마법사' : 'Deep Repair Wizard') :
                 (lang === 'KO' ? '타 PC 접근 (Client) 마법사' : 'Access folders (Client) Wizard')}
              </h2>
              <p className="text-[10px] text-slate-400 mt-0.5 font-mono uppercase">Optimized Native Mode</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1 min-h-0">
          {steps.map((step, idx) => (
            <div key={step.id} className="flex items-start justify-between group">
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                  step.status === 'success' ? (isHost ? 'bg-amber-600 border-amber-600' : (isStop ? 'bg-rose-600 border-rose-600' : 'bg-blue-600 border-blue-600')) :
                  step.status === 'loading' ? (isHost ? 'border-amber-400' : (isStop ? 'border-rose-400' : 'border-blue-400')) + ' border-t-transparent animate-spin' :
                  step.status === 'error' ? 'bg-rose-600 border-rose-600' : 'border-slate-700'
                }`}>
                  {step.status === 'success' && <SYSTEM_ICONS.Success className="w-3 h-3 text-white" />}
                  {step.status === 'error' && <span className="text-[10px] font-bold text-white">!</span>}
                </div>
                <span className={`text-[11px] font-bold leading-relaxed break-keep ${step.status === 'success' ? 'text-slate-200' : 'text-slate-50'}`}>
                  {step.label}
                </span>
              </div>
              {step.status === 'loading' && <span className={`text-[8px] font-black shrink-0 ml-4 ${isHost ? 'text-amber-400' : (isStop ? 'text-rose-400' : 'text-blue-400')} uppercase animate-pulse`}>Running</span>}
            </div>
          ))}
          
          {isFinished && (mode === 'client' || mode === 'restore_client') && (
            <div className="mt-4 p-4 bg-amber-900/20 border border-amber-500/30 rounded-xl animate-in fade-in slide-in-from-top-2">
              <div className="flex gap-3">
                <SYSTEM_ICONS.Warning className="w-5 h-5 text-amber-500 shrink-0" />
                <p className="text-[10px] text-amber-200 leading-relaxed font-bold break-keep">
                  {I18N[lang].sharing.rebootNote}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Execution Log */}
        {currentStepIdx >= 0 && (
          <div className="h-48 bg-black/90 border-t border-white/10 p-4 font-mono text-[10px] overflow-y-auto custom-scrollbar z-20 flex flex-col shrink-0">
            <div className="flex items-center justify-between mb-2 pb-2 border-b border-white/5 shrink-0">
              <div className="flex items-center gap-3">
                <span className="text-blue-400 font-black uppercase tracking-widest">Real-time Execution Log</span>
                <span className="text-slate-500 animate-pulse">SYSTEM_ACTIVE</span>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto custom-scrollbar">
              {logs.map((log, i) => (
                <div key={i} className={`mb-1 whitespace-pre-wrap ${log.startsWith('[SUCCESS]') ? 'text-emerald-400' : log.startsWith('[ERROR]') ? 'text-rose-500' : log.startsWith('[OUTPUT]') ? 'text-slate-300' : log.startsWith('[ERROR_DETAILS]') ? 'text-rose-400' : 'text-slate-400'}`}>
                  {log}
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
          </div>
        )}

        <div className="p-4 bg-black/40 border-t border-white/5 flex gap-2 shrink-0 z-30 relative">
          {currentStepIdx === -1 ? (
            <button 
              onClick={startSetup} 
              className={`flex-1 py-3 ${isHost ? 'bg-amber-600 hover:bg-amber-500 shadow-amber-500/10' : (isStop ? 'bg-rose-600 hover:bg-rose-500 shadow-rose-500/10' : 'bg-blue-600 hover:bg-blue-500 shadow-blue-500/10')} text-white text-[10px] font-black uppercase tracking-widest rounded-lg transition-all shadow-lg`}
            >
              {lang === 'KO' ? '마법사 시작' : 'Start Wizard'}
            </button>
          ) : isFinished ? (
            <button 
              onClick={() => { 
                onFinish(); 
                // Progressive delayed polling for safety and slow service startups
                const delays = [1500, 4000, 8000, 15000];
                delays.forEach(delay => setTimeout(onFinish, delay));
                onClose(); 
              }} 
              className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase tracking-widest rounded-lg transition-all"
            >
              {lang === 'KO' ? '완료 및 닫기' : 'Finish & Close'}
            </button>
          ) : (
            <div className="flex-1 py-3 bg-slate-800 text-slate-500 text-[10px] font-black uppercase tracking-widest rounded-lg text-center cursor-not-allowed">{lang === 'KO' ? '진행 중...' : 'In Progress...'}</div>
          )}
          <button 
            onClick={() => {
              if (isFinished) {
                onFinish();
                const delays = [1500, 4000, 8000, 15000];
                delays.forEach(delay => setTimeout(onFinish, delay));
              }
              onClose();
            }} 
            disabled={currentStepIdx >= 0 && !isFinished} 
            className="px-5 py-3 bg-white/5 hover:bg-white/10 text-slate-400 text-[10px] font-black uppercase rounded-lg transition-all disabled:opacity-30"
          >
            {lang === 'KO' ? '취소' : 'Cancel'}
          </button>
        </div>
    </div>
  );
};

export default SetupWizardModal;
