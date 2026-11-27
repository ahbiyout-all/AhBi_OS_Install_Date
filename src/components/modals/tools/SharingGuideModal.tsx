
import React from 'react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';

interface SharingGuideModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
}

const SharingGuideModal: React.FC<SharingGuideModalProps> = ({ isOpen, lang, onClose }) => {
  if (!isOpen) return null;

  const content = {
    KO: {
      title: lang === 'KO' ? '파일 및 프린터 공유 전문가 해결 가이드' : 'File & Printer Sharing Expert Guide',
      subtitle: lang === 'KO' ? '윈도우 버전 조합별 오류 대응 및 심층 체크리스트' : 'Error handling and deep checklist by Windows version combinations',
      prepTitle: lang === 'KO' ? '🖥️ 필수 준비 단계 (Windows Home 포함)' : '🖥️ Essential Preparation Steps (Including Windows Home)',
      prepHost: lang === 'KO' ? '호스트 PC (공유 제공)' : 'Host PC (Providing Share)',
      prepClient: lang === 'KO' ? '클라이언트 PC (접속)' : 'Client PC (Accessing)',
      hostPoints: [
        lang === 'KO' ? '네트워크 프로필: [개인 네트워크]로 설정 필수' : 'Network Profile: Must be set to [Private Network]',
        lang === 'KO' ? '고급 공유: 네트워크 검색 및 파일/프린터 공유 켜기' : 'Advanced Sharing: Turn on Network Discovery and File/Printer Sharing',
        lang === 'KO' ? '암호 보호 공유: 필요 시 끄기 (편의성)' : 'Password Protected Sharing: Turn off if needed (Convenience)',
        lang === 'KO' ? '보안: 폴더 속성 → 공유 및 보안 탭에서 권한 할당' : 'Security: Assign permissions in Folder Properties → Sharing and Security tabs',
        lang === 'KO' ? '암호: 비밀번호가 없는 계정은 네트워크 접근이 제한됨' : 'Password: Accounts without passwords have restricted network access'
      ],
      clientPoints: [
        lang === 'KO' ? '네트워크: 호스트와 동일한 Wi-Fi 또는 LAN 연결' : 'Network: Same Wi-Fi or LAN connection as the host',
        lang === 'KO' ? '자격 증명: 제어판 → 자격 증명 관리자에서 호스트 정보 수동 추가 권장' : 'Credentials: Manually add host info in Control Panel → Credential Manager (Recommended)',
        lang === 'KO' ? '접근: 탐색기 주소창에 \\\\호스트IP 주소 입력하여 직접 접근' : 'Access: Enter \\\\HostIP in Explorer address bar to access directly',
        lang === 'KO' ? '프린터: 장치 및 프린터에서 [네트워크 프린터 검색]으로 추가' : 'Printer: Add via [Search for network printers] in Devices and Printers'
      ],
      matrixTitle: lang === 'KO' ? '⚠️ 윈도우 버전 조합별 주요 오류와 해결책' : '⚠️ Major Errors and Solutions by Windows Version Combinations',
      matrixHeaders: lang === 'KO' ? ['조합', '발생 가능한 오류', '핵심 해결 방법'] : ['Combination', 'Possible Errors', 'Core Solution'],
      matrixRows: [
        lang === 'KO' ? ['Win10 ↔ Win10', '공용 프로필 차단, SMB1 비활성화', '프로필을 개인으로 변경, 필요 시 SMB1 활성화'] : ['Win10 ↔ Win10', 'Public profile blocked, SMB1 disabled', 'Change profile to Private, enable SMB1 if needed'],
        lang === 'KO' ? ['Win11 ↔ Win10', '자격 증명 충돌, 암호 보호 불일치', '양쪽 암호 보호 공유 끄기, 자격 증명 재등록'] : ['Win11 ↔ Win10', 'Credential conflict, Password protection mismatch', 'Turn off password protection on both, re-register credentials'],
        lang === 'KO' ? ['Win10 ↔ Win11', '네트워크 검색 불가, 서비스 중지', 'Function Discovery 2종 서비스 자동 시작'] : ['Win10 ↔ Win11', 'Network discovery failed, Services stopped', 'Auto-start 2 Function Discovery services'],
        lang === 'KO' ? ['Win11 ↔ Win11', '강화된 보안 정책 차단, SMB 버전 불일치', 'SMB2/3 활성화 확인 및 로컬 정책 보안 수정'] : ['Win11 ↔ Win11', 'Enhanced security policy blocked, SMB version mismatch', 'Check SMB2/3 enabled and modify local security policy']
      ],
      checkTitle: lang === 'KO' ? '📌 최종 트러블슈팅 체크리스트' : '📌 Final Troubleshooting Checklist',
      checkPoints: [
        lang === 'KO' ? { t: '사용자 계정 충돌', d: '비밀번호 틀림 오류 시 자격 증명 관리자에서 정보를 완전히 지우고 다시 입력하세요.' } : { t: 'User Account Conflict', d: 'If password incorrect error occurs, completely delete info in Credential Manager and re-enter.' },
        lang === 'KO' ? { t: '방화벽/백신 차단', d: '타사 백신이 포트 445를 차단하고 있는지 확인하고 예외 규칙을 추가하세요.' } : { t: 'Firewall/Antivirus Block', d: 'Check if third-party antivirus is blocking port 445 and add exception rules.' },
        lang === 'KO' ? { t: '업데이트 영향', d: '대규모 윈도우 업데이트 후 공유 설정이 초기화될 수 있습니다. 설정을 재점검하세요.' } : { t: 'Update Impact', d: 'Sharing settings may reset after major Windows updates. Re-check settings.' },
        lang === 'KO' ? { t: 'IP 직접 접근', d: '이름(PC-NAME)으로 안 될 경우 반드시 IP 주소(\\\\192.168...)로 시도하세요.' } : { t: 'Direct IP Access', d: 'If name (PC-NAME) fails, always try with IP address (\\\\192.168...).' }
      ]
    },
    EN: {
      title: 'Expert File & Printer Sharing Guide',
      subtitle: 'OS Compatibility Matrix & Deep Troubleshooting',
      prepTitle: '🖥️ Essential Preparation (Incl. Home Edition)',
      prepHost: 'Host PC (Provider)',
      prepClient: 'Client PC (Accessor)',
      hostPoints: [
        'Network Profile: Must be set to [Private Network]',
        'Advanced Sharing: Turn ON Network Discovery & File/Print sharing',
        'Password Sharing: Turn OFF if you want guest access',
        'Security: Assign permissions in Folder Properties → Sharing/Security',
        'Account: Blank password accounts have restricted network access'
      ],
      clientPoints: [
        'Network: Connect to same Wi-Fi or LAN as Host',
        'Credentials: Manually add Host info in Credential Manager',
        'Access: Try direct path \\\\Host_IP_Address in Explorer',
        'Printer: Use "Add Printer" → Search for network printers'
      ],
      matrixTitle: '⚠️ OS Combination Errors & Solutions',
      matrixHeaders: ['Combo', 'Possible Errors', 'Key Solution'],
      matrixRows: [
        ['Win10 ↔ Win10', 'Public profile block, SMB1 disabled', 'Set to Private, Enable SMB1 if legacy'],
        ['Win11 ↔ Win10', 'Credential conflict, Password mismatch', 'Sync password sharing policy, Re-add creds'],
        ['Win10 ↔ Win11', 'Discovery fail, Services stopped', 'Set Function Discovery services to Auto'],
        ['Win11 ↔ Win11', 'Strict policy block, SMB version drift', 'Verify SMB2/3 & Fix local security policy']
      ],
      checkTitle: '📌 Final Troubleshooting Checklist',
      checkPoints: [
        { t: 'Account Conflict', d: 'If "Incorrect Password" persists, purge Credential Manager and re-add.' },
        { t: 'Firewall/AV Block', d: 'Check if 3rd-party antivirus is blocking Port 445. Add exclusions.' },
        { t: 'Update Impact', d: 'Settings may reset after major Windows updates. Re-verify policies.' },
        { t: 'Direct IP Access', d: 'Always try \\\\IP_Address if computer name fails to resolve.' }
      ]
    }
  }[lang];

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
        <div className="p-8 border-b border-white/5 flex items-center justify-between shrink-0 bg-gradient-to-r from-blue-900/20 to-transparent">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-blue-600 rounded-xl shadow-lg shadow-blue-600/20"><SYSTEM_ICONS.Question className="w-6 h-6 text-white" /></div>
            <div>
                <h2 className="text-sm font-black text-white uppercase tracking-tighter">{content.title}</h2>
                <p className="text-[10px] text-slate-500 uppercase font-mono tracking-widest italic">{content.subtitle}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full text-slate-500 transition-colors"><SYSTEM_ICONS.Close className="w-6 h-6" /></button>
        </div>

        <div className="p-8 space-y-8 overflow-y-auto custom-scrollbar flex-1 min-h-0 bg-black/20">
          <section className="space-y-4">
            <h3 className="text-xs font-black text-blue-400 uppercase tracking-widest flex items-center gap-2">
              <SYSTEM_ICONS.Monitor className="w-4 h-4" /> {content.prepTitle}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white/5 p-5 rounded-2xl border border-white/5">
                <h4 className="text-[11px] font-black text-white mb-3 uppercase">{content.prepHost}</h4>
                <ul className="space-y-2">
                  {content.hostPoints.map((p, i) => (
                    <li key={i} className="flex gap-2 text-[10px] text-slate-400 leading-relaxed">
                      <span className="text-blue-500 font-bold">•</span> {p}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="bg-white/5 p-5 rounded-2xl border border-white/5">
                <h4 className="text-[11px] font-black text-white mb-3 uppercase">{content.prepClient}</h4>
                <ul className="space-y-2">
                  {content.clientPoints.map((p, i) => (
                    <li key={i} className="flex gap-2 text-[10px] text-slate-400 leading-relaxed">
                      <span className="text-emerald-500 font-bold">•</span> {p}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="text-xs font-black text-amber-400 uppercase tracking-widest flex items-center gap-2">
              <SYSTEM_ICONS.Warning className="w-4 h-4" /> {content.matrixTitle}
            </h3>
            <div className="overflow-hidden rounded-2xl border border-white/5 shadow-xl">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-800/80 text-[9px] font-black text-slate-300 uppercase tracking-tighter">
                  <tr>
                    {content.matrixHeaders.map((h, i) => (
                      <th key={i} className="p-4 border-b border-white/5">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="text-[10px] text-slate-400">
                  {content.matrixRows.map((row, i) => (
                    <tr key={i} className="hover:bg-white/5 transition-colors border-b border-white/5 last:border-0">
                      <td className="p-4 font-black text-white uppercase whitespace-nowrap">{row[0]}</td>
                      <td className="p-4 leading-relaxed">{row[1]}</td>
                      <td className="p-4 font-bold text-blue-300">{row[2]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-4">
            <h3 className="text-xs font-black text-emerald-400 uppercase tracking-widest flex items-center gap-2">
              <SYSTEM_ICONS.Success className="w-4 h-4" /> {content.checkTitle}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {content.checkPoints.map((cp, i) => (
                <div key={i} className="flex flex-col p-4 bg-emerald-500/5 border border-emerald-500/20 rounded-2xl group hover:border-emerald-500/40 transition-all">
                  <span className="text-[10px] font-black text-emerald-400 uppercase tracking-tight mb-1">{cp.t}</span>
                  <p className="text-[10px] text-slate-500 leading-relaxed group-hover:text-slate-300 transition-colors">{cp.d}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="p-6 bg-black/60 border-t border-white/5 flex justify-between items-center shrink-0">
            <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">© AHBIYOUT Collaborative Troubleshooting Guide</span>
            <button onClick={onClose} className="px-10 py-3 bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-black uppercase rounded-xl transition-all shadow-xl active:scale-95">I Understand</button>
        </div>
    </div>
  );
};

export default SharingGuideModal;
