import { create } from 'zustand';
import { Language, TabId, ThemeId, EnvironmentFilter } from '@/types';

import { safeStorage } from '@/utils/safeStorage';

export interface WinpeDriveInfo {
  drive: string;
  name: string;
  version: string;
}

interface AppState {
  lang: Language;
  setLang: (lang: Language) => void;
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  themeId: ThemeId;
  setThemeId: (theme: ThemeId) => void;
  isTooltipEnabled: boolean;
  setIsTooltipEnabled: (enabled: boolean) => void;
  isHelpMode: boolean;
  setIsHelpMode: (mode: boolean | ((prev: boolean) => boolean)) => void;
  targetDrive: string;
  setTargetDrive: (drive: string) => void;
  detectedDrives: WinpeDriveInfo[];
  setDetectedDrives: (drives: WinpeDriveInfo[]) => void;
  uiScale: number;
  setUiScale: (scale: number) => void;
  tooltipScale: number;
  setTooltipScale: (scale: number) => void;
  // Environment Filter State: Active OS, WinPE, Universal
  envFilter: EnvironmentFilter;
  setEnvFilter: (filter: Partial<EnvironmentFilter> | ((prev: EnvironmentFilter) => EnvironmentFilter)) => void;
  // Execution engine mode (powershell vs C++ sidecar)
  executionEngine: 'powershell' | 'cpp';
  setExecutionEngine: (engine: 'powershell' | 'cpp') => void;
  // Standalone mode support
  isStandalone: boolean;
  standaloneTab: TabId | null;
  isAdmin: boolean | null;
  setIsAdmin: (isAdmin: boolean | null) => void;
  isRamAccelerated: boolean;
  setIsRamAccelerated: (isRamAccelerated: boolean) => void;
  // Navigation Style: 'engineer' (Win32 Classic Menu & Tree) vs 'standard' (Card View)
  navigationStyle: 'engineer' | 'standard';
  setNavigationStyle: (style: 'engineer' | 'standard') => void;
}

const getInitialTabData = () => {
  if (typeof window === 'undefined') {
    return {
      isStandalone: false,
      activeTab: 'dashboard' as TabId,
      standaloneTab: null
    };
  }
  const params = new URLSearchParams(window.location.search);
  const paramTab = params.get('tab') as TabId;
  const paramApp = params.get('app');
  const mode = params.get('mode');
  const validTabs: TabId[] = ['dashboard', 'performance', 'disk', 'repair', 'network_accounts', 'themes'];

  // All-in-One Master Suite mode (enables all tabs with full navigation)
  if (paramApp === 'allinone' || paramApp === 'all' || mode === 'suite') {
    const tab = validTabs.includes(paramTab) ? paramTab : 'dashboard';
    return {
      isStandalone: false,
      activeTab: tab,
      standaloneTab: null
    };
  }

  const tab = validTabs.includes(paramTab) ? paramTab : 'dashboard';
  
  // Tauri global injection support
  const tauriMode = (window as any).__TAURI_STANDALONE_MODE__;
  const tauriTab = (window as any).__TAURI_STANDALONE_TAB__ as TabId;
  
  const isStandalone = (mode === 'standalone' && !!paramTab) || (tauriMode === 'standalone' && !!tauriTab);
  const finalTab = tauriMode === 'standalone' && tauriTab && validTabs.includes(tauriTab) ? tauriTab : tab;
  
  return {
    isStandalone,
    activeTab: finalTab,
    standaloneTab: isStandalone ? finalTab : null
  };
};

const initialData = getInitialTabData();

const getInitialUiScale = (): number => {
  const saved = safeStorage.getItem('ahbiyout_ui_scale');
  if (saved) {
    const val = parseInt(saved, 10);
    if (!isNaN(val) && val >= 70 && val <= 130) {
      return val;
    }
  }
  return 100;
};

const getInitialTooltipScale = (): number => {
  const saved = safeStorage.getItem('ahbiyout_tooltip_scale');
  if (saved) {
    const val = parseInt(saved, 10);
    if (!isNaN(val) && val >= 70 && val <= 160) {
      return val;
    }
  }
  return 100;
};

export const useAppStore = create<AppState>((set) => ({
  lang: 'KO',
  setLang: (lang) => set({ lang }),
  activeTab: initialData.activeTab,
  setActiveTab: (activeTab) => set({ activeTab }),
  themeId: 'black',
  setThemeId: (themeId) => set({ themeId }),
  isTooltipEnabled: true,
  setIsTooltipEnabled: (isTooltipEnabled) => set({ isTooltipEnabled }),
  isHelpMode: false,
  setIsHelpMode: (mode) => set((state) => ({ 
    isHelpMode: typeof mode === 'function' ? mode(state.isHelpMode) : mode 
  })),
  targetDrive: 'C',
  setTargetDrive: (targetDrive) => set({ targetDrive }),
  detectedDrives: [],
  setDetectedDrives: (detectedDrives) => set({ detectedDrives }),
  uiScale: getInitialUiScale(),
  setUiScale: (uiScale) => {
    safeStorage.setItem('ahbiyout_ui_scale', String(uiScale));
    set({ uiScale });
  },
  tooltipScale: getInitialTooltipScale(),
  setTooltipScale: (tooltipScale) => {
    safeStorage.setItem('ahbiyout_tooltip_scale', String(tooltipScale));
    set({ tooltipScale });
  },
  envFilter: {
    activeOs: true,   // 기본 ON (Active OS)
    winPe: false,     // 기본 OFF
    universal: true,  // 기본 ON (양쪽 공통)
  },
  setEnvFilter: (filterOrFn) => set((state) => ({
    envFilter: typeof filterOrFn === 'function' ? filterOrFn(state.envFilter) : { ...state.envFilter, ...filterOrFn }
  })),
  executionEngine: 'cpp',
  setExecutionEngine: (executionEngine) => {
    safeStorage.setItem('ahbiyout_execution_engine', executionEngine);
    set({ executionEngine });
  },
  isStandalone: initialData.isStandalone,
  standaloneTab: initialData.standaloneTab,
  isAdmin: null,
  setIsAdmin: (isAdmin) => set({ isAdmin }),
  isRamAccelerated: false,
  setIsRamAccelerated: (isRamAccelerated) => set({ isRamAccelerated }),
  navigationStyle: (safeStorage.getItem('ahbiyout_nav_style') as any) || 'engineer',
  setNavigationStyle: (navigationStyle) => {
    safeStorage.setItem('ahbiyout_nav_style', navigationStyle);
    set({ navigationStyle });
  }
}));
