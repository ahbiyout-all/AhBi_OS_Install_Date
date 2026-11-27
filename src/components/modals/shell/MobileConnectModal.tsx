import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';

interface MobileConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
}

const MobileConnectModal: React.FC<MobileConnectModalProps> = ({ isOpen, onClose, lang }) => {
  if (!isOpen) return null;

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/10 bg-white/5 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-500/20 rounded-lg">
              <SYSTEM_ICONS.Monitor className="w-5 h-5 text-blue-400" />
            </div>
            <h2 className="text-sm font-black text-white uppercase tracking-widest">
              {lang === 'KO' ? '모바일 원격 연결' : 'Mobile Remote Connect'}
            </h2>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-full text-slate-400 hover:text-white transition-colors"
          >
            <SYSTEM_ICONS.Close className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 flex flex-col items-center text-center flex-1 min-h-0 overflow-y-auto custom-scrollbar">
          <div className="bg-white p-4 rounded-xl shadow-inner mb-6">
            <QRCodeSVG 
              value={currentUrl} 
              size={200}
              bgColor={"#ffffff"}
              fgColor={"#0f172a"}
              level={"Q"}
              includeMargin={false}
            />
          </div>

          <h3 className="text-lg font-bold text-white mb-2">
            {lang === 'KO' ? '스마트폰으로 스캔하세요' : 'Scan with your smartphone'}
          </h3>
          
          <p className="text-xs text-slate-400 mb-6 leading-relaxed max-w-[280px]">
            {lang === 'KO' 
              ? '스마트폰 카메라로 위 QR 코드를 스캔하면, 모바일 기기를 PC 제어 리모컨이나 모니터링 화면으로 사용할 수 있습니다.' 
              : 'Scan the QR code above with your smartphone camera to use your mobile device as a PC remote control or monitoring screen.'}
          </p>

          <div className="w-full bg-white/5 rounded-xl p-4 border border-white/5 text-left mb-4">
            <h4 className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-3 flex items-center gap-2">
              <SYSTEM_ICONS.Sparkles className="w-3.5 h-3.5" />
              {lang === 'KO' ? '모바일 활용 팁' : 'Mobile Usage Tips'}
            </h4>
            <ul className="space-y-2">
              <li className="flex items-start gap-2 text-[11px] text-slate-300">
                <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0"></div>
                <span>{lang === 'KO' ? '침대에 누워 PC 전원 예약 종료 및 재부팅 제어' : 'Control PC power (shutdown/reboot) from your bed'}</span>
              </li>
              <li className="flex items-start gap-2 text-[11px] text-slate-300">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0"></div>
                <span>{lang === 'KO' ? '네트워크 문제 해결 시 모바일로 가이드 확인' : 'View troubleshooting guides on mobile while fixing network issues'}</span>
              </li>
              <li className="flex items-start gap-2 text-[11px] text-slate-300">
                <div className="w-1.5 h-1.5 rounded-full bg-purple-500 mt-1.5 shrink-0"></div>
                <span>{lang === 'KO' ? '장시간 걸리는 작업(디스크 검사 등) 실시간 모니터링' : 'Real-time monitoring of long-running tasks (e.g., Disk Check)'}</span>
              </li>
            </ul>
          </div>

          <div className="w-full bg-rose-500/10 rounded-xl p-3 border border-rose-500/20 text-left flex items-start gap-3">
            <SYSTEM_ICONS.Warning className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <p className="text-[10px] text-rose-200/80 leading-relaxed">
              {lang === 'KO' 
                ? '외부 네트워크(다른 장소)에서 접속하려면 Tailscale 같은 Mesh VPN이나 ngrok 등의 터널링 서비스를 이용해 안전하게 연결하는 것을 권장합니다. (보안 주의)' 
                : 'To connect from an external network (different location), it is recommended to use a Mesh VPN like Tailscale or a tunneling service like ngrok for secure connection. (Security Warning)'}
            </p>
          </div>
        </div>

    </div>
  );
};

export default MobileConnectModal;
