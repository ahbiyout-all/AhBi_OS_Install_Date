import React from 'react';
import { TabId } from '../../types';

interface NavigationProps {
  theme: any;
  t: any;
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
}

const Navigation: React.FC<NavigationProps> = ({ theme, t, activeTab, setActiveTab }) => {
  return (
    <nav className={`flex p-1 bg-white/5 border-b ${theme.border} overflow-x-auto no-scrollbar shrink-0 relative`}>
      {(Object.keys(t.tabs) as TabId[]).map((id) => (
        <button key={id} onClick={() => setActiveTab(id)} className={`px-5 py-3 text-[10px] font-black uppercase tracking-widest transition-all relative ${activeTab === id ? `bg-${theme.primary} text-white shadow-xl` : 'text-slate-500 hover:bg-white/5'}`}>
          {t.tabs[id]}
          {activeTab === id && <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20"></div>}
        </button>
      ))}
    </nav>
  );
};

export default Navigation;
