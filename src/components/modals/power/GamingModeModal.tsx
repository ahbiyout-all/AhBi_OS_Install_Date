
import { systemApi } from '@/services/systemApi';
import React, { useState, useEffect, useRef } from 'react';
import { SYSTEM_ICONS, I18N } from '@/constants';
import { Language } from '@/types';

interface SetupStep {
  id: string;
  label: string;
  status: 'pending' | 'loading' | 'success' | 'error';
}

interface GamingModeModalProps {
  isOpen: boolean;
  lang: Language;
  mode: 'apply' | 'restore';
  onClose: () => void;
  onFinish: () => void;
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
}

const GamingModeModal: React.FC<GamingModeModalProps> = ({ isOpen, lang, mode, onClose, onFinish, runSystemAction }) => {
  const [currentStepIdx, setCurrentStepIdx] = useState(-1);
  const [showServiceList, setShowServiceList] = useState(false);
  const t = I18N[lang];

  const gamingServices = [
    { id: "Spooler", label: lang === "KO" ? "Spooler (인쇄 스풀러)" : "Spooler (Print Spooler)" },
    { id: "SysMain", label: lang === "KO" ? "SysMain (슈퍼패치/성능 최적화)" : "SysMain (Superfetch)" },
    { id: "DiagTrack", label: lang === "KO" ? "DiagTrack (사용자 환경 및 진단)" : "DiagTrack (Telemetry)" },
    { id: "WerSvc", label: lang === "KO" ? "WerSvc (Windows 오류 보고)" : "WerSvc (Windows Error Reporting)" },
    { id: "TabletInputService", label: lang === "KO" ? "TabletInputService (터치 키보드/필기)" : "TabletInputService (Touch Keyboard)" },
    { id: "wercplsupport", label: lang === "KO" ? "wercplsupport (문제 보고 지원)" : "wercplsupport (Problem Reports)" },
    { id: "PcaSvc", label: lang === "KO" ? "PcaSvc (프로그램 호환성 관리)" : "PcaSvc (Program Compatibility)" },
    { id: "RemoteRegistry", label: lang === "KO" ? "RemoteRegistry (원격 레지스트리)" : "RemoteRegistry" },
    { id: "Fax", label: lang === "KO" ? "Fax (팩스 서비스)" : "Fax" },
    { id: "MapsBroker", label: lang === "KO" ? "MapsBroker (지도 매니저)" : "MapsBroker" },
    { id: "iphlpsvc", label: lang === "KO" ? "iphlpsvc (IP 헬퍼)" : "iphlpsvc (IP Helper)" },
    { id: "lfsvc", label: lang === "KO" ? "lfsvc (지오로케이션/위치)" : "lfsvc (Geolocation)" },
    { id: "TrkWks", label: lang === "KO" ? "TrkWks (분산 링크 클라이언트)" : "TrkWks (Distributed Link Tracking)" },
    { id: "seclogon", label: lang === "KO" ? "seclogon (보조 로그온)" : "seclogon (Secondary Logon)" },
    { id: "wuauserv", label: lang === "KO" ? "wuauserv (Windows 업데이트)" : "wuauserv (Windows Update)" },
    { id: "DoSvc", label: lang === "KO" ? "DoSvc (배달 최적화)" : "DoSvc (Delivery Optimization)" },
    { id: "bthserv", label: lang === "KO" ? "bthserv (블루투스 지원)" : "bthserv (Bluetooth Support)" },
    { id: "icssvc", label: lang === "KO" ? "icssvc (모바일 핫스팟)" : "icssvc (Mobile Hotspot)" },
    { id: "WalletService", label: lang === "KO" ? "WalletService (전자 지갑)" : "WalletService" },
    { id: "TermService", label: lang === "KO" ? "TermService (원격 데스크톱)" : "TermService (Remote Desktop)" }
  ];

  const [selectedServices, setSelectedServices] = useState<string[]>(gamingServices.map(s => s.id));

  const applySteps: SetupStep[] = [
    { id: 'g_power', label: lang === 'KO' ? '최고의 성능 전원 플랜 및 CPU 100% 고정' : 'Ultimate Power Plan & CPU 100% Lock', status: 'pending' },
    { id: 'g_hw', label: lang === 'KO' ? 'USB/PCIe 하드웨어 절전 기능 해제' : 'Disable USB/PCIe Hardware Power Saving', status: 'pending' },
    { id: 'g_services', label: lang === 'KO' ? '게이밍 방해 서비스 20종 일괄 중단' : 'Stop 20 Non-Essential Gaming Services', status: 'pending' },
    { id: 'g_network', label: lang === 'KO' ? '네트워크 핑(Ping) 최적화 및 Nagle 알고리즘 해제' : 'Network Ping Opt & Disable Nagle Algorithm', status: 'pending' },
    { id: 'g_input', label: lang === 'KO' ? '입력 지연(Input Lag) 개선 및 게임바 비활성화' : 'Reduce Input Lag & Disable GameBar', status: 'pending' },
    { id: 'g_memory', label: lang === 'KO' ? '대기 메모리 최적화 및 불필요한 캐시 정리' : 'Optimize Standby Memory & Clear Cache', status: 'pending' },
    { id: 'g_ui', label: lang === 'KO' ? 'UI 애니메이션 및 시각 효과 제거 (지연율 개선)' : 'Disable UI Animations & Effects', status: 'pending' },
  ];

  const restoreSteps: SetupStep[] = [
    { id: 'r_power', label: lang === 'KO' ? '균형 잡힌 전원 플랜으로 복구' : 'Restore Balanced Power Plan', status: 'pending' },
    { id: 'r_services', label: lang === 'KO' ? '중단된 시스템 서비스 복구 (Auto/Manual)' : 'Restore Suspended System Services', status: 'pending' },
    { id: 'r_network', label: lang === 'KO' ? '네트워크 설정을 Windows 기본값으로 복구' : 'Restore Default Network Settings', status: 'pending' },
    { id: 'r_input', label: lang === 'KO' ? '마우스 가속 및 게임바 설정 복구' : 'Restore Mouse Accel & GameBar', status: 'pending' },
    { id: 'r_ui', label: lang === 'KO' ? '표준 UI 시각 효과 및 애니메이션 복구' : 'Restore Standard UI Effects', status: 'pending' },
  ];

  const applyActions = [
    'gaming-mode-apply-power',
    'gaming-mode-apply-hw',
    'gaming-mode-apply-services',
    'gaming-mode-apply-network',
    'gaming-mode-apply-input',
    'gaming-mode-apply-memory',
    'gaming-mode-apply-ui'
  ];

  const restoreActions = [
    'gaming-mode-restore-power',
    'gaming-mode-restore-services',
    'gaming-mode-restore-network',
    'gaming-mode-restore-input',
    'gaming-mode-restore-ui'
  ];

  const [steps, setSteps] = useState<SetupStep[]>([]);
  const [logs, setLogs] = useState<{ step: string; output: string; error?: string }[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);
  const actions = mode === 'apply' ? applyActions : restoreActions;

  useEffect(() => {
    if (isOpen) {
      setSteps((mode === 'apply' ? applySteps : restoreSteps).map(s => ({ ...s, status: 'pending' as const })));
      setCurrentStepIdx(-1);
      setLogs([]);
    }
  }, [isOpen, mode, lang]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const getPowerShellCommand = (actionName: string, payload: any) => {
    switch (actionName) {
      case 'gaming-mode-apply-power':
        return 'powercfg -setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c; powercfg -setacvalueindex scheme_current sub_processor 00000000-0000-0000-0000-000000000000 100';
      case 'gaming-mode-apply-hw':
        return 'powercfg -setacvalueindex scheme_current 2a737441-1930-4402-8d77-b2bebba308a3 48e6b7a6-50f5-4782-a5d4-53bb8f07e226 0';
      case 'gaming-mode-apply-services':
        return payload.services.map((s: string) => `Stop-Service -Name "${s}" -Force -ErrorAction SilentlyContinue`).join('; ');
      case 'gaming-mode-apply-network':
        return 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization" /v DODownloadMode /t REG_DWORD /d 0 /f; netsh int tcp set global autotuninglevel=disabled; Get-ChildItem "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces" | ForEach-Object { New-ItemProperty -Path $_.PSPath -Name "TcpAckFrequency" -Value 1 -PropertyType DWORD -Force; New-ItemProperty -Path $_.PSPath -Name "TCPNoDelay" -Value 1 -PropertyType DWORD -Force }';
      case 'gaming-mode-apply-input':
        return 'reg add "HKCU\\Control Panel\\Mouse" /v MouseSpeed /t REG_SZ /d 0 /f; reg add "HKCU\\Control Panel\\Mouse" /v MouseThreshold1 /t REG_SZ /d 0 /f; reg add "HKCU\\Control Panel\\Mouse" /v MouseThreshold2 /t REG_SZ /d 0 /f; reg add "HKCU\\System\\GameConfigStore" /v GameDVR_Enabled /t REG_DWORD /d 0 /f; reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR" /v AllowGameDVR /t REG_DWORD /d 0 /f';
      case 'gaming-mode-apply-memory':
        return 'Clear-DnsClientCache; Remove-Item -Path "$env:TEMP\\*" -Recurse -Force -ErrorAction SilentlyContinue; RunDll32.exe advapi32.dll,ProcessIdleTasks';
      case 'gaming-mode-apply-ui':
        return 'reg add "HKCU\\Control Panel\\Desktop" /v MenuShowDelay /t REG_SZ /d 0 /f; reg add "HKCU\\Control Panel\\Desktop" /v UserPreferencesMask /t REG_BINARY /d 9012038010000000 /f';
      case 'gaming-mode-restore-power':
        return 'powercfg -setactive 381b4222-f694-41f0-9685-ff5bb260df2e';
      case 'gaming-mode-restore-services':
        return payload.services.map((s: string) => `Start-Service -Name "${s}" -ErrorAction SilentlyContinue`).join('; ');
      case 'gaming-mode-restore-network':
        return 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DeliveryOptimization" /v DODownloadMode /f 2>$null; netsh int tcp set global autotuninglevel=normal; Get-ChildItem "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces" | ForEach-Object { Remove-ItemProperty -Path $_.PSPath -Name "TcpAckFrequency" -ErrorAction SilentlyContinue; Remove-ItemProperty -Path $_.PSPath -Name "TCPNoDelay" -ErrorAction SilentlyContinue }';
      case 'gaming-mode-restore-input':
        return 'reg add "HKCU\\Control Panel\\Mouse" /v MouseSpeed /t REG_SZ /d 1 /f; reg add "HKCU\\Control Panel\\Mouse" /v MouseThreshold1 /t REG_SZ /d 6 /f; reg add "HKCU\\Control Panel\\Mouse" /v MouseThreshold2 /t REG_SZ /d 10 /f; reg add "HKCU\\System\\GameConfigStore" /v GameDVR_Enabled /t REG_DWORD /d 1 /f; reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR" /v AllowGameDVR /f 2>$null';
      case 'gaming-mode-restore-ui':
        return 'reg add "HKCU\\Control Panel\\Desktop" /v MenuShowDelay /t REG_SZ /d 400 /f; reg add "HKCU\\Control Panel\\Desktop" /v UserPreferencesMask /t REG_BINARY /d 9e1e078012000000 /f';
      default:
        return '';
    }
  };

  const startSequence = async () => {
    setCurrentStepIdx(0);
    setLogs([]);
    const newSteps = [...steps];
    
    for (let i = 0; i < actions.length; i++) {
      newSteps[i].status = 'loading';
      setSteps([...newSteps]);
      
      const actionName = actions[i];
      const payload: any = {};
      
      if (actionName === 'gaming-mode-apply-services' || actionName === 'gaming-mode-restore-services') {
        payload.services = selectedServices;
      }
      
      const cmd = getPowerShellCommand(actionName, payload);
      const res = await runSystemAction('gaming-mode-step', { cmd: { ps: cmd, cmd } }, `GAMING_${mode.toUpperCase()}_${actionName.toUpperCase()}`, true);
      newSteps[i].status = res.success ? 'success' : 'error';
      setSteps([...newSteps]);
      setCurrentStepIdx(i + 1);
      
      if (res.output || res.error) {
        setLogs(prev => [...prev, { step: newSteps[i].label, output: res.output || '', error: res.error }]);
      }
      
      await new Promise(r => setTimeout(r, 500));
    }
  };

  if (!isOpen) return null;

  const isFinished = currentStepIdx >= steps.length;

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
        <div className={`p-6 border-b border-white/5 bg-gradient-to-r ${mode === 'apply' ? 'from-rose-900/30' : 'from-emerald-900/30'} to-transparent shrink-0`}>
          <div className="flex items-center gap-3">
            <div className={`p-2 ${mode === 'apply' ? 'bg-rose-600' : 'bg-emerald-600'} rounded-lg shadow-lg shrink-0`}>
              <SYSTEM_ICONS.Bolt className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-black text-white uppercase tracking-tighter">
                {mode === 'apply' ? t.gaming.on : t.gaming.off}
              </h2>
              <p className="text-[10px] text-slate-400 mt-0.5 font-mono uppercase tracking-widest">Master Optimizer Engine v1.0</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1 min-h-0">
          {steps.map((step, idx) => (
            <div key={step.id} className="flex flex-col gap-2 group">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                    step.status === 'success' ? (mode === 'apply' ? 'bg-rose-600 border-rose-600' : 'bg-emerald-600 border-emerald-600') :
                    step.status === 'loading' ? (mode === 'apply' ? 'border-rose-400' : 'border-emerald-400') + ' border-t-transparent animate-spin' :
                    step.status === 'error' ? 'bg-rose-600 border-rose-600' : 'border-slate-700'
                  }`}>
                    {step.status === 'success' && <SYSTEM_ICONS.Success className="w-3 h-3 text-white" />}
                    {step.status === 'error' && <span className="text-[10px] font-bold text-white">!</span>}
                  </div>
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span className={`text-[11px] font-bold leading-relaxed break-keep ${step.status === 'success' ? 'text-slate-200' : 'text-slate-50'}`}>
                      {step.label}
                    </span>
                    {step.id === 'g_services' && (
                      <button 
                        onClick={() => setShowServiceList(!showServiceList)}
                        className="p-1 hover:bg-white/10 rounded transition-colors text-slate-400 hover:text-white shrink-0"
                        title={lang === "KO" ? "서비스 목록 보기" : "View Service List"}
                      >
                        <SYSTEM_ICONS.Question className="w-3 h-3 shrink-0" />
                      </button>
                    )}
                  </div>
                </div>
                {step.status === 'loading' && <span className={`text-[8px] font-black shrink-0 ml-4 ${mode === 'apply' ? 'text-rose-400' : 'text-emerald-400'} uppercase animate-pulse`}>Running</span>}
              </div>
              
              {step.id === 'g_services' && showServiceList && (
                <div className="ml-8 p-3 bg-black/40 border border-white/5 rounded-lg animate-in slide-in-from-top-1 duration-200">
                  <div className="flex items-center justify-between mb-2 pb-2 border-b border-white/5">
                    <span className="text-[9px] text-slate-500 font-bold uppercase">{lang === 'KO' ? '서비스 선택' : 'Select Services'} ({selectedServices.length}/20)</span>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => setSelectedServices(gamingServices.map(s => s.id))}
                        className="text-[8px] text-blue-400 hover:text-blue-300 font-black uppercase"
                      >
                        {lang === 'KO' ? '전체 선택' : 'All'}
                      </button>
                      <button 
                        onClick={() => setSelectedServices([])}
                        className="text-[8px] text-rose-400 hover:text-rose-300 font-black uppercase"
                      >
                        {lang === 'KO' ? '전체 해제' : 'None'}
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-1 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                    {gamingServices.map((svc, i) => (
                      <label key={svc.id} className="flex items-center gap-2 group/item cursor-pointer py-0.5">
                        <input 
                          type="checkbox" 
                          checked={selectedServices.includes(svc.id)}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedServices([...selectedServices, svc.id]);
                            else setSelectedServices(selectedServices.filter(id => id !== svc.id));
                          }}
                          disabled={currentStepIdx !== -1}
                          className="w-3 h-3 rounded border-white/10 bg-black/40 text-rose-600 focus:ring-0 focus:ring-offset-0 transition-all disabled:opacity-30"
                        />
                        <span className={`text-[9px] font-mono transition-colors ${selectedServices.includes(svc.id) ? 'text-slate-200' : 'text-slate-500'} group-hover/item:text-white`}>
                          <span className="inline-block w-3 text-rose-500/50 font-black mr-1">{(i + 1).toString().padStart(2, '0')}</span>
                          {svc.label}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
          
          {isFinished && (
            <div className="mt-4 p-4 bg-blue-900/20 border border-blue-500/30 rounded-xl animate-in fade-in slide-in-from-top-2">
              <div className="flex gap-3">
                <SYSTEM_ICONS.Warning className="w-5 h-5 text-blue-400 shrink-0" />
                <p className="text-[10px] text-blue-100 leading-relaxed font-bold break-keep">
                  {lang === 'KO' ? '시스템 변경이 성공적으로 완료되었습니다. 최상의 성능을 위해 지금 재부팅하는 것을 권장합니다.' : 'Optimization complete. Rebooting is highly recommended for full hardware sync.'}
                </p>
              </div>
            </div>
          )}

          {logs.length > 0 && (
            <div className="mt-6 border-t border-white/10 pt-4 animate-in fade-in">
              <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-2">
                {lang === 'KO' ? '실행 로그' : 'Execution Logs'}
              </h3>
              <div className="bg-black/50 rounded-xl p-3 max-h-48 overflow-y-auto custom-scrollbar font-mono text-[9px] space-y-3">
                {logs.map((log, i) => (
                  <div key={i} className="border-b border-white/5 pb-3 last:border-0 last:pb-0">
                    <div className="text-blue-400 font-bold mb-1">[{log.step}]</div>
                    {log.output && <div className="text-slate-300 whitespace-pre-wrap break-all">{log.output}</div>}
                    {log.error && <div className="text-rose-400 whitespace-pre-wrap break-all mt-1">{log.error}</div>}
                  </div>
                ))}
                <div ref={logEndRef} />
              </div>
            </div>
          )}
        </div>

        <div className="p-4 bg-black/40 border-t border-white/5 flex gap-2 shrink-0">
          {currentStepIdx === -1 ? (
            <button 
              onClick={startSequence} 
              className={`flex-1 py-3.5 ${mode === 'apply' ? 'bg-rose-600 hover:bg-rose-500 shadow-rose-500/20' : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/20'} text-white text-[11px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg active:scale-95`}
            >
              {lang === 'KO' ? '시퀀스 시작' : 'Start Sequence'}
            </button>
          ) : isFinished ? (
            <button onClick={() => { onFinish(); onClose(); }} className="flex-1 py-3.5 bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-black uppercase tracking-widest rounded-xl transition-all">{lang === 'KO' ? '닫기' : 'Close'}</button>
          ) : (
            <div className="flex-1 py-3.5 bg-slate-800 text-slate-500 text-[11px] font-black uppercase tracking-widest rounded-xl text-center cursor-not-allowed">{lang === 'KO' ? '최적화 중...' : 'Optimizing...'}</div>
          )}
          <button onClick={onClose} disabled={currentStepIdx >= 0 && !isFinished} className="px-5 py-3.5 bg-white/5 hover:bg-white/10 text-slate-400 text-[11px] font-black uppercase rounded-xl transition-all disabled:opacity-30">{lang === 'KO' ? '취소' : 'Cancel'}</button>
        </div>
    </div>
  );
};

export default GamingModeModal;
