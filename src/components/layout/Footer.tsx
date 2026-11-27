import React from 'react';
import { AHBIYOUT_LOGO } from '../../constants';

interface FooterProps {
  theme: any;
}

const Footer: React.FC<FooterProps> = ({ theme }) => {
  return (
    <footer className={`h-10 bg-black border-t ${theme.border} px-6 flex items-center justify-between text-[9px] text-slate-500 font-mono tracking-widest uppercase font-black relative`}>
      <div className="flex gap-6 items-center">
          <AHBIYOUT_LOGO className="h-5" isGrayscale={true} />
          <span className="text-slate-700">© 1998-2026 AHBIYOUT.CO.KR & <span className="text-white">AhBiYout</span></span>
          <span className="text-blue-900/40 italic font-bold">SINCE 1998</span>
      </div>
      <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-2">
              <span className="text-blue-900">OFFLINE BUNDLE ACTIVE</span>
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></div>
          </div>
          <a href="http://ahbiyout.co.kr" target="_blank" rel="noopener noreferrer" className={`px-3 py-1 bg-${theme.primary}/10 border border-${theme.primary}/20 text-${theme.primary} rounded hover:bg-${theme.primary}/20 transition-all flex items-center gap-1.5 group`}>
            AHBIYOUT.CO.KR
            <svg className="w-2.5 h-2.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
          </a>
      </div>
    </footer>
  );
};

export default Footer;
