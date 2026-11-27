import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { SYSTEM_ICONS, THEMES, ThemeId } from '@/constants';
import { Language, ThemeConfig, TabId } from '@/types';
import { systemApi } from '@/services/systemApi';
import { WinpeDialog } from '@/lib/winpeDialog';
import { PathManager } from '@/utils/pathManager';
import { useModalStore } from '@/store/useModalStore';
import { useAppStore } from '@/store/useAppStore';
import { 
  Search, 
  X, 
  Sliders, 
  Settings as SettingsIcon, 
  LayoutGrid, 
  Zap, 
  HardDrive, 
  ShieldCheck, 
  Users, 
  Paintbrush, 
  ArrowRight, 
  CornerDownLeft, 
  Wrench, 
  FileText, 
  Layers,
  Monitor,
  Cpu,
  Laptop,
  Disc
} from 'lucide-react';

interface HeaderProps {
  theme: ThemeConfig;
  themeId: ThemeId;
  setThemeId: (id: ThemeId) => void;
  lang: Language;
  setLang: (lang: Language) => void;
  editionId: string;
  t: any;
  syncIdentity: () => void;
  isTooltipEnabled: boolean;
  setIsTooltipEnabled: (enabled: boolean) => void;
  isHelpMode: boolean;
  setIsHelpMode: (mode: boolean) => void;
  targetDrive: string;
  setTargetDrive: (drive: string) => void;
  autoRestore: boolean;
  setAutoRestore: (auto: boolean) => void;
  createRestorePoint: () => Promise<boolean>;
  onAppReset?: () => void;
  onQuit?: () => void;
}

const Header: React.FC<HeaderProps> = ({
  theme,
  themeId,
  setThemeId,
  lang,
  setLang,
  editionId,
  t,
  syncIdentity,
  isTooltipEnabled,
  setIsTooltipEnabled,
  isHelpMode,
  setIsHelpMode,
  targetDrive,
  setTargetDrive,
  autoRestore,
  setAutoRestore,
  createRestorePoint,
  onAppReset,
  onQuit
}) => {
  const isNative = typeof window !== 'undefined' && (!!(window as any).electron || !!(window as any).__TAURI_INTERNALS__);
  const [isThemeDropdownOpen, setIsThemeDropdownOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'all' | 'theme' | 'modules' | 'system'>('all');
  const { openModal, activeModal, closeModal } = useModalStore();
  const { 
    detectedDrives, 
    isRamAccelerated, 
    activeTab, 
    setActiveTab, 
    isStandalone, 
    isAdmin,
    uiScale,
    setUiScale,
    tooltipScale,
    setTooltipScale,
    envFilter,
    setEnvFilter
  } = useAppStore();
  const isAiModalOpen = activeModal === 'AI_ASSISTANT';

  // Global Header Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [selectedSearchIndex, setSelectedSearchIndex] = useState(0);
  const [settingsSearchQuery, setSettingsSearchQuery] = useState('');
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const openSettingsWithTab = (tab: 'all' | 'theme' | 'modules' | 'system', filterText: string = '') => {
    setSettingsTab(tab);
    setSettingsSearchQuery(filterText);
    setIsSettingsOpen(true);
    setIsSearchOpen(false);
    setSearchQuery('');
  };

  const navigateToTab = (tabId: TabId, action?: () => void) => {
    const isChanging = activeTab !== tabId;
    setActiveTab(tabId);
    if (action) {
      if (isChanging) setTimeout(action, 150);
      else action();
    }
  };

  // Comprehensive Searchable Catalogue (Tool Categories, Settings, 1-Click Fix Tools)
  const searchableItems = useMemo(() => {
    return [
      // 1. Tool Categories / Tabs
      {
        id: 'cat_dashboard',
        type: 'category' as const,
        env: 'universal' as const,
        title: lang === 'KO' ? '대시보드 (Dashboard)' : 'Dashboard',
        subtitle: lang === 'KO' ? '시스템 리소스(CPU/RAM) 실시간 모니터링, 하드웨어 센서, 글로벌 단축키' : 'Real-time CPU/RAM monitoring, hardware sensors, global hotkeys',
        badge: lang === 'KO' ? '카테고리' : 'CATEGORY',
        badgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
        keywords: 'dashboard cpu ram memory hardware monitor hotkey 대시보드 리소스 모니터링 센서 단축키 시스템',
        icon: <LayoutGrid className="w-4 h-4 text-indigo-400 shrink-0" />,
        action: () => { navigateToTab('dashboard'); setIsSearchOpen(false); setSearchQuery(''); }
      },
      {
        id: 'cat_performance',
        type: 'category' as const,
        env: 'activeOs' as const,
        title: lang === 'KO' ? '성능 & 게이밍 튜닝 (Performance)' : 'Performance & Gaming Tuning',
        subtitle: lang === 'KO' ? '백그라운드 서비스 최적화, MMCSS/MSI 저지연, 게이밍 모드 제어' : 'Service tuning, MMCSS/MSI latency optimization, gaming mode',
        badge: lang === 'KO' ? '카테고리' : 'CATEGORY',
        badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
        keywords: 'performance gaming latency fps mmcss msi service boost 성능 게이밍 지연시간 서비스 프레임 튜닝 저지연',
        icon: <Zap className="w-4 h-4 text-amber-400 shrink-0" />,
        action: () => { navigateToTab('performance'); setIsSearchOpen(false); setSearchQuery(''); }
      },
      {
        id: 'cat_disk',
        type: 'category' as const,
        env: 'universal' as const,
        title: lang === 'KO' ? '디스크 & 클리너 (Disk Cleaner)' : 'Disk Cleaner & Purify',
        subtitle: lang === 'KO' ? '디스크 파티션 관리, 정크 파일 청소, WinPurify 파지, VSS 백업' : 'Partitions, junk cleanup, WinPurify purge, VSS backup',
        badge: lang === 'KO' ? '카테고리' : 'CATEGORY',
        badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
        keywords: 'disk cleaner junk temp purge storage partition vss 디스크 정리 임시파일 캐시 용량확보 파티션 청소',
        icon: <HardDrive className="w-4 h-4 text-emerald-400 shrink-0" />,
        action: () => { navigateToTab('disk'); setIsSearchOpen(false); setSearchQuery(''); }
      },
      {
        id: 'cat_repair',
        type: 'category' as const,
        env: 'universal' as const,
        title: lang === 'KO' ? '운영체제 & 무결성 복구 (OS Repair)' : 'OS & Integrity Repair',
        subtitle: lang === 'KO' ? 'DISM / SFC 시스템 무결성 검사, 부팅 BCD 수리, 디펜더 보안 예외' : 'DISM/SFC scans, boot BCD repair, Defender exclusions',
        badge: lang === 'KO' ? '카테고리' : 'CATEGORY',
        badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/30',
        keywords: 'repair sfc dism bcd boot integrity defender scan 복구 무결성 시스템복구 부팅검사 디펜더 예외',
        icon: <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />,
        action: () => { navigateToTab('repair'); setIsSearchOpen(false); setSearchQuery(''); }
      },
      {
        id: 'cat_extra',
        type: 'category' as const,
        env: 'activeOs' as const,
        title: lang === 'KO' ? '기타 오류 해결 (원클릭 170+)' : 'Misc 1-Click Fixes (170+)',
        subtitle: lang === 'KO' ? '오디오, 인쇄 스풀러, 블루투스, 절전 모드, Defender 등 170여 종 1클릭 수리' : 'Audio, print spooler, bluetooth, sleep mode, Defender 1-click fixes',
        badge: lang === 'KO' ? '카테고리' : 'CATEGORY',
        badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
        keywords: 'extra misc fix 170 oneclick audio sound spooler print bluetooth sleep wake defender 원클릭 오류 해결 수리 오디오 사운드 프린터 블루투스 절전',
        icon: <Wrench className="w-4 h-4 text-cyan-400 shrink-0" />,
        action: () => { navigateToTab('repair'); setIsSearchOpen(false); setSearchQuery(''); }
      },
      {
        id: 'cat_network',
        type: 'category' as const,
        env: 'activeOs' as const,
        title: lang === 'KO' ? '네트워크 & 계정 관리 (Network Sharing)' : 'Network Sharing & Accounts',
        subtitle: lang === 'KO' ? '폴더/프린터 공유 제어, 방화벽 포트 하드닝, 로컬 사용자 계정 권한' : 'Folder/printer sharing, firewall hardening, local accounts',
        badge: lang === 'KO' ? '카테고리' : 'CATEGORY',
        badgeColor: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
        keywords: 'network sharing folder printer smb firewall port account user 네트워크 공유 폴더공유 프린터공유 방화벽 계정 사용자',
        icon: <Users className="w-4 h-4 text-sky-400 shrink-0" />,
        action: () => { navigateToTab('network_accounts'); setIsSearchOpen(false); setSearchQuery(''); }
      },
      {
        id: 'cat_themes',
        type: 'category' as const,
        env: 'universal' as const,
        title: lang === 'KO' ? '테마 & 인터페이스 (Themes & Display)' : 'Themes & Display',
        subtitle: lang === 'KO' ? '13종 비주얼 테마 엔진, 윈도우 알림 허브, UI 줌 스케일러' : '13 visual themes, notifications hub, UI zoom scaler',
        badge: lang === 'KO' ? '카테고리' : 'CATEGORY',
        badgeColor: 'bg-pink-500/20 text-pink-300 border-pink-500/30',
        keywords: 'theme themes visual dark light zoom scale display appearance 테마 다크모드 라이트모드 줌 배율 화면',
        icon: <Paintbrush className="w-4 h-4 text-pink-400 shrink-0" />,
        action: () => { navigateToTab('themes'); setIsSearchOpen(false); setSearchQuery(''); }
      },

      // 2. Settings & Preferences
      {
        id: 'set_theme',
        type: 'setting' as const,
        env: 'universal' as const,
        title: lang === 'KO' ? '환경설정: 13종 테마 선택 & 스타일' : 'Settings: 13 Visual Themes',
        subtitle: lang === 'KO' ? 'Black, Cyberpunk, Velvet, Beige, Emerald 등 다크/라이트 테마 즉시 전환' : 'Switch between 13 dark/light themes instantly',
        badge: lang === 'KO' ? '환경설정' : 'SETTINGS',
        badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
        keywords: 'settings theme dark light black cyberpunk beige velvet emerald 테마 다크모드 라이트모드 색상 환경설정',
        icon: <Paintbrush className="w-4 h-4 text-purple-400 shrink-0" />,
        action: () => openSettingsWithTab('theme', '테마')
      },
      {
        id: 'set_zoom',
        type: 'setting' as const,
        env: 'universal' as const,
        title: lang === 'KO' ? '환경설정: UI 화면 배율 (Zoom Scale)' : 'Settings: UI Scale / Zoom',
        subtitle: lang === 'KO' ? '애플리케이션 전체 화면 확대/축소 배율 조절 (80% ~ 140%)' : 'Adjust global UI zoom level (80% to 140%)',
        badge: lang === 'KO' ? '환경설정' : 'SETTINGS',
        badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
        keywords: 'settings zoom scale size ui 배율 줌 화면크기 확대 축소 환경설정',
        icon: <Sliders className="w-4 h-4 text-purple-400 shrink-0" />,
        action: () => openSettingsWithTab('theme', '배율')
      },
      {
        id: 'set_tooltip_scale',
        type: 'setting' as const,
        env: 'universal' as const,
        title: lang === 'KO' ? '환경설정: 툴팁 크기 배율 (Tooltip Scale)' : 'Settings: Tooltip Scale',
        subtitle: lang === 'KO' ? '도움말 말풍선(Tooltip) 폰트 크기 배율 조절 (80% ~ 150%)' : 'Adjust tooltip balloon text scale (80% to 150%)',
        badge: lang === 'KO' ? '환경설정' : 'SETTINGS',
        badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
        keywords: 'settings tooltip scale balloon size 툴팁 크기 말풍선 배율 환경설정',
        icon: <Sliders className="w-4 h-4 text-purple-400 shrink-0" />,
        action: () => openSettingsWithTab('theme', '툴팁')
      },
      {
        id: 'set_tooltip_toggle',
        type: 'setting' as const,
        env: 'universal' as const,
        title: lang === 'KO' ? '환경설정: 마우스 오버 툴팁 표시 On/Off' : 'Settings: Hover Tooltips On/Off',
        subtitle: lang === 'KO' ? '도구 버튼 마우스 오버 시 상세 기술 설명 풍선 표시 여부 토글' : 'Toggle hover tooltip balloon hints',
        badge: lang === 'KO' ? '환경설정' : 'SETTINGS',
        badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
        keywords: 'settings tooltip toggle hint hover 툴팁 말풍선 도움말 켜기 끄기 토글 환경설정',
        icon: <FileText className="w-4 h-4 text-purple-400 shrink-0" />,
        action: () => openSettingsWithTab('theme', '툴팁')
      },
      {
        id: 'set_help_mode',
        type: 'setting' as const,
        env: 'universal' as const,
        title: lang === 'KO' ? '환경설정: 기술 가이드 모드 On/Off' : 'Settings: Technical Guide Mode',
        subtitle: lang === 'KO' ? '각 도구별 레지스트리 키 및 상세 기술 메커니즘 가이드 버튼 활성화' : 'Toggle technical guide buttons and registry hints',
        badge: lang === 'KO' ? '환경설정' : 'SETTINGS',
        badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
        keywords: 'settings help tech guide manual 기술 가이드 도움말 설명서 환경설정',
        icon: <FileText className="w-4 h-4 text-purple-400 shrink-0" />,
        action: () => openSettingsWithTab('theme', '가이드')
      },
      {
        id: 'set_lang',
        type: 'setting' as const,
        env: 'universal' as const,
        title: lang === 'KO' ? '환경설정: 언어 변경 (Language: KO / EN)' : 'Settings: Language (KO / EN)',
        subtitle: lang === 'KO' ? 'UI 인터페이스 표시 언어를 한국어 또는 영어로 즉시 전환' : 'Switch between Korean and English interface',
        badge: lang === 'KO' ? '환경설정' : 'SETTINGS',
        badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
        keywords: 'settings language lang korean english 언어 변경 한국어 영어 환경설정',
        icon: <SettingsIcon className="w-4 h-4 text-purple-400 shrink-0" />,
        action: () => openSettingsWithTab('modules', '언어')
      },
      {
        id: 'set_modules',
        type: 'setting' as const,
        env: 'universal' as const,
        title: lang === 'KO' ? '환경설정: 7종 독립 실행 모듈 (Standalone Suite)' : 'Settings: Standalone Modules (7 Exes)',
        subtitle: lang === 'KO' ? 'AhBiYout_AllInOne 및 6종 전용 마이크로 앱 모듈 상태 확인 및 전환' : 'View and switch between 7 standalone micro-apps',
        badge: lang === 'KO' ? '환경설정' : 'SETTINGS',
        badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
        keywords: 'settings modules standalone allinone exe 모듈 독립 실행 올인원 환경설정',
        icon: <Layers className="w-4 h-4 text-purple-400 shrink-0" />,
        action: () => openSettingsWithTab('modules', '모듈')
      },
      {
        id: 'set_auto_restore',
        type: 'setting' as const,
        env: 'activeOs' as const,
        title: lang === 'KO' ? '환경설정: 시스템 복원 지점 자동 생성' : 'Settings: Auto Restore Point',
        subtitle: lang === 'KO' ? '주요 최적화 및 복구 작업 수행 전 복원 지점 자동 생성 옵션' : 'Auto create restore point before critical operations',
        badge: lang === 'KO' ? '환경설정' : 'SETTINGS',
        badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
        keywords: 'settings restore point auto backup 복원 복원지점 자동 백업 시스템보호 환경설정',
        icon: <ShieldCheck className="w-4 h-4 text-purple-400 shrink-0" />,
        action: () => openSettingsWithTab('system', '복원')
      },
      {
        id: 'set_create_restore',
        type: 'setting' as const,
        env: 'activeOs' as const,
        title: lang === 'KO' ? '환경설정: 시스템 복원 지점 즉시 수동 생성' : 'Settings: Create Restore Point Now',
        subtitle: lang === 'KO' ? '현재 윈도우 시스템 상태를 즉시 복원 지점으로 저장' : 'Take an immediate snapshot restore point',
        badge: lang === 'KO' ? '원클릭 실행' : 'ACTION',
        badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
        keywords: 'restore point create snapshot now 복원 복원지점생성 스냅샷 수동생성',
        icon: <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />,
        action: async () => { setIsSearchOpen(false); setSearchQuery(''); await createRestorePoint(); }
      },
      {
        id: 'set_file_info',
        type: 'setting' as const,
        env: 'universal' as const,
        title: lang === 'KO' ? '환경설정: 파일 속성 자세히 (버전 & 개발자 정보)' : 'Settings: File Properties & Version Details',
        subtitle: lang === 'KO' ? 'AhBiYout-Helper.exe v18.43.6, 회사(CISNET), 저작권, 상표, 원본 파일명' : 'PE version info, company, copyright, trademarks',
        badge: lang === 'KO' ? '환경설정' : 'SETTINGS',
        badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
        keywords: 'settings file info details version copyright trademark company 속성 버전 저작권 상표 회사 자세히 환경설정',
        icon: <FileText className="w-4 h-4 text-purple-400 shrink-0" />,
        action: () => openSettingsWithTab('system', '속성')
      },

      // 3. Popular Quick Fix & Repair Tools
      {
        id: 'tool_spooler',
        type: 'action' as const,
        env: 'activeOs' as const,
        title: lang === 'KO' ? '인쇄 스풀러(Print Spooler) 서비스 오류 복구' : 'Print Spooler Service & Queue Repair',
        subtitle: lang === 'KO' ? '인쇄 대기열 강제 청소 및 스풀러 서비스 클린 재시작' : 'Clear print queue & restart spooler service',
        badge: lang === 'KO' ? '원클릭 도구' : 'QUICK FIX',
        badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
        keywords: 'spooler print printer error queue 인쇄 프린터 스풀러 대기열 오류 복구',
        icon: <Wrench className="w-4 h-4 text-blue-400 shrink-0" />,
        action: () => { navigateToTab('repair'); setIsSearchOpen(false); setSearchQuery(''); }
      },
      {
        id: 'tool_audio',
        type: 'action' as const,
        env: 'activeOs' as const,
        title: lang === 'KO' ? '윈도우 오디오/사운드 장치 먹통 복구' : 'Windows Audio & Sound Service Restart',
        subtitle: lang === 'KO' ? '소리 안 남, Windows Audio 서비스 오류 자동 재설정' : 'Fix no sound, restart audio endpoints',
        badge: lang === 'KO' ? '원클릭 도구' : 'QUICK FIX',
        badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
        keywords: 'audio sound mute service restart 오디오 사운드 소리 안나옴 먹통 스피커',
        icon: <Wrench className="w-4 h-4 text-blue-400 shrink-0" />,
        action: () => { navigateToTab('repair'); setIsSearchOpen(false); setSearchQuery(''); }
      },
      {
        id: 'tool_dns',
        type: 'action' as const,
        env: 'activeOs' as const,
        title: lang === 'KO' ? 'DNS 캐시 플러시 & Winsock 소켓 리셋' : 'Flush DNS Cache & Winsock Reset',
        subtitle: lang === 'KO' ? '인터넷 연결 끊김, DNS 오염 및 네트워크 프로토콜 복구' : 'Flush DNS cache & reset TCP/IP stack',
        badge: lang === 'KO' ? '원클릭 도구' : 'QUICK FIX',
        badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
        keywords: 'dns flush winsock ip reset network 인터넷 연결안됨 dns초기화 플러시',
        icon: <Wrench className="w-4 h-4 text-blue-400 shrink-0" />,
        action: () => { navigateToTab('repair'); setIsSearchOpen(false); setSearchQuery(''); }
      },
      {
        id: 'tool_update',
        type: 'action' as const,
        env: 'activeOs' as const,
        title: lang === 'KO' ? '윈도우 업데이트(Windows Update) 캐시 초기화' : 'Reset Windows Update Cache',
        subtitle: lang === 'KO' ? '업데이트 다운로드 멈춤 오류 및 SoftwareDistribution 정리' : 'Fix update download stuck, clear distribution cache',
        badge: lang === 'KO' ? '원클릭 도구' : 'QUICK FIX',
        badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
        keywords: 'update windows update softwaredistribution cache 윈도우 업데이트 캐시 초기화 오류',
        icon: <Wrench className="w-4 h-4 text-blue-400 shrink-0" />,
        action: () => { navigateToTab('repair'); setIsSearchOpen(false); setSearchQuery(''); }
      },
      {
        id: 'tool_wake',
        type: 'action' as const,
        env: 'activeOs' as const,
        title: lang === 'KO' ? '절전 모드 자동 깨어남 방지 (Wake Timers 해제)' : 'Disable Sleep Wake Timers',
        subtitle: lang === 'KO' ? '컴퓨터 혼자 켜지는 절전 모드 해제 타이머 일괄 비활성화' : 'Prevent PC waking up automatically',
        badge: lang === 'KO' ? '원클릭 도구' : 'QUICK FIX',
        badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
        keywords: 'sleep wake timer power 절전 모드 깨어남 혼자켜짐 타이머 전원',
        icon: <Wrench className="w-4 h-4 text-blue-400 shrink-0" />,
        action: () => { navigateToTab('repair'); setIsSearchOpen(false); setSearchQuery(''); }
      },
      {
        id: 'tool_sharing',
        type: 'action' as const,
        env: 'activeOs' as const,
        title: lang === 'KO' ? '네트워크 공유 오류 (0x0000011b / 0x00000709) 복구' : 'Fix Network Sharing & Printer 0x0000011b',
        subtitle: lang === 'KO' ? 'RPC 인증 레지스트리 패치 및 SMB 공유 호환성 해결' : 'Fix RPC auth registry & SMB printer sharing',
        badge: lang === 'KO' ? '원클릭 도구' : 'QUICK FIX',
        badgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
        keywords: '0x0000011b 0x00000709 printer sharing smb rpc 네트워크 공유 오류 프린터 공유오류',
        icon: <Wrench className="w-4 h-4 text-blue-400 shrink-0" />,
        action: () => { navigateToTab('network_accounts', () => window.dispatchEvent(new CustomEvent('switch-network-subtab', { detail: 'sharing' }))); setIsSearchOpen(false); setSearchQuery(''); }
      },

      // 4. WinPE Rescue Specific Tools
      {
        id: 'tool_offline_sam',
        type: 'action' as const,
        env: 'winPe' as const,
        title: lang === 'KO' ? '오프라인 계정 암호 리셋 & 관리자 활성화 (WinPE)' : 'Offline SAM Password Reset & Admin Enable',
        subtitle: lang === 'KO' ? '부팅 불능 또는 잠긴 Windows 드라이브 SAM 하이브 비밀번호 초기화' : 'Reset offline Windows SAM password and enable Administrator',
        badge: lang === 'KO' ? 'PE 전용' : 'WINPE RESCUE',
        badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
        keywords: 'sam password reset offline admin winpe 계정 비밀번호 암호 초기화 관리자 활성화 오프라인',
        icon: <Users className="w-4 h-4 text-amber-400 shrink-0" />,
        action: () => { navigateToTab('network_accounts', () => window.dispatchEvent(new CustomEvent('switch-network-subtab', { detail: 'accounts' }))); setIsSearchOpen(false); setSearchQuery(''); }
      },
      {
        id: 'tool_offline_sfc',
        type: 'action' as const,
        env: 'winPe' as const,
        title: lang === 'KO' ? '오프라인 SFC 무결성 검사 (WinPE Rescue)' : 'Offline SFC Integrity Scan & Repair',
        subtitle: lang === 'KO' ? '오프라인 윈도우 드라이브 지정 (/offbootdir /offwindir) 무결성 복구' : 'Scan and repair offline OS system files via SFC',
        badge: lang === 'KO' ? 'PE 전용' : 'WINPE RESCUE',
        badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
        keywords: 'sfc offline offbootdir offwindir winpe 오프라인 시스템파일 무결성 복구 검사',
        icon: <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />,
        action: () => { navigateToTab('repair', () => window.dispatchEvent(new CustomEvent('switch-repair-subtab', { detail: 'integrity' }))); setIsSearchOpen(false); setSearchQuery(''); }
      },
      {
        id: 'tool_offline_bcd',
        type: 'action' as const,
        env: 'universal' as const,
        title: lang === 'KO' ? 'BCD 부팅 파일 재생성 & EFI 부트로더 복구' : 'BCD Boot Repair & EFI Rebuild',
        subtitle: lang === 'KO' ? '손상된 부트 레코드(bcdboot, bootrec) 자동 재작성 및 부팅 수리' : 'Rebuild damaged bootloader files and EFI partition records',
        badge: lang === 'KO' ? '공통 복구' : 'UNIVERSAL',
        badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
        keywords: 'bcd bcdboot bootrec efi bootloader repair 부팅 부팅복구 efi 복구 부트로더',
        icon: <Wrench className="w-4 h-4 text-emerald-400 shrink-0" />,
        action: () => { navigateToTab('repair', () => window.dispatchEvent(new CustomEvent('switch-repair-subtab', { detail: 'repair' }))); setIsSearchOpen(false); setSearchQuery(''); }
      }
    ];
  }, [lang, setActiveTab, createRestorePoint]);

  // Real-time filtered search items respecting envFilter
  const filteredSearchResults = useMemo(() => {
    // 1. Environment switch filtering
    const envFiltered = searchableItems.filter((item) => {
      const itemEnv = item.env || 'universal';
      if (itemEnv === 'universal') return envFilter.universal;
      if (itemEnv === 'winPe') return envFilter.winPe;
      if (itemEnv === 'activeOs') return envFilter.activeOs;
      return true;
    });

    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      // Default: show top recommendations (categories + key settings)
      return envFiltered.slice(0, 10);
    }
    const queryWords = q.split(/\s+/).filter(Boolean);
    return envFiltered.filter((item) => {
      const fullContent = `${item.title} ${item.subtitle} ${item.keywords} ${item.badge}`.toLowerCase();
      return queryWords.every((word) => fullContent.includes(word));
    });
  }, [searchQuery, searchableItems, envFilter]);

  useEffect(() => {
    setSelectedSearchIndex(0);
  }, [searchQuery]);

  // Global Keyboard Shortcuts (Ctrl+K, '/', Escape)
  useEffect(() => {
    const handleGlobalShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsSearchOpen(true);
        return;
      }
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsSearchOpen(true);
        return;
      }
      if (e.key === 'Escape' && isSearchOpen) {
        setIsSearchOpen(false);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleGlobalShortcut);
    return () => window.removeEventListener('keydown', handleGlobalShortcut);
  }, [isSearchOpen]);

  // Click outside to close search dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isSearchOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsSearchOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedSearchIndex((prev) => (prev + 1) % Math.max(1, filteredSearchResults.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedSearchIndex((prev) => (prev - 1 + filteredSearchResults.length) % Math.max(1, filteredSearchResults.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredSearchResults[selectedSearchIndex]) {
        filteredSearchResults[selectedSearchIndex].action();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsSearchOpen(false);
      searchInputRef.current?.blur();
    }
  };

  useEffect(() => {
    if (!isSettingsOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSettingsOpen]);

  const matchesSettingsFilter = (keywords: string[]) => {
    if (!settingsSearchQuery.trim()) return true;
    const q = settingsSearchQuery.toLowerCase().trim();
    return keywords.some(k => k.toLowerCase().includes(q));
  };

  return (
    <header className={`h-16 border-b border-white/5 ${theme.isLight ? 'bg-white/80' : 'bg-slate-950/80'} flex items-center px-6 justify-between shrink-0 backdrop-blur-3xl drag relative z-50`}>
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:20px_20px] ml-[200px]" />
      
      <div className="flex items-center gap-4 no-drag shrink-0 relative z-10">
        <div 
          data-tooltip-title={lang === 'KO' ? 'AhBiYout Helper 공식 로고' : 'AhBiYout Helper Official Logo'}
          data-tooltip-desc={lang === 'KO' ? 'Windows 네트워크 & 시스템 통합 관리 헬퍼 모듈' : 'Windows Network & System Management Helper Suite'}
          className={`w-10 h-10 p-1.5 rounded-xl border flex items-center justify-center shrink-0 shadow-lg group hover:scale-110 transition-transform ${
            theme.isLight ? 'bg-white border-slate-200/80 shadow-slate-200/50' : 'bg-slate-900/80 border-white/10 shadow-black/40'
          }`}
        >
          <img 
            src="/logo.png" 
            alt="AhBiYout Logo" 
            className="w-full h-full object-contain filter drop-shadow" 
            onError={(e) => {
              e.currentTarget.style.display = 'none';
              const fallback = e.currentTarget.nextElementSibling as HTMLElement;
              if (fallback) fallback.style.display = 'block';
            }}
          />
          <SYSTEM_ICONS.Shield className="w-5 h-5 text-indigo-400 hidden" />
        </div>

        {/* Executable Identity Badge */}
        <div 
          data-tooltip-title={lang === 'KO' ? '실행 프로세스 식별' : 'Process Identity'}
          data-tooltip-desc={lang === 'KO' ? (isStandalone ? '현재 단독 마이크로 앱 모듈로 실행 중입니다.' : 'AhBiYout 헬퍼 메인 컨트롤 프로세스로 실행 중입니다.') : 'Current active executable identity.'}
          className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-2xl font-mono text-[11px] font-bold border transition-all ${
            theme.isLight ? 'bg-indigo-50/80 border-indigo-200 text-indigo-700 shadow-sm' : 'bg-indigo-950/40 border-indigo-500/30 text-indigo-300 shadow-sm'
          }`}
        >
          <SYSTEM_ICONS.Terminal className="w-3.5 h-3.5 text-indigo-400" />
          <span>
            {isStandalone 
              ? 'AhBiYout_AllInOne.exe'
              : 'AhBiYout-Helper.exe'}
          </span>
        </div>
        
        {detectedDrives && detectedDrives.length > 1 && (
          <div className={`hidden md:flex items-center gap-2 px-3 py-1.5 rounded-2xl border bg-white/5 border-white/10`}>
            <SYSTEM_ICONS.HardDrive className="w-3.5 h-3.5 text-blue-400" />
            <select 
              value={targetDrive}
              onChange={(e) => setTargetDrive(e.target.value)}
              className="bg-transparent text-blue-400 text-[10px] font-black outline-none cursor-pointer hover:text-blue-300 transition-colors"
            >
              {detectedDrives.map(d => (
                <option key={d.drive} value={d.drive} className="bg-slate-900 text-blue-400 font-sans text-[11px] font-semibold">
                  {d.drive}:\ {d.name} {d.version !== 'Active' ? `(${d.version})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Center Navigation & Search Bar Area */}
      <div className="flex-1 h-full flex items-center justify-end md:justify-center gap-2 sm:gap-3 mx-1 sm:mx-3 relative z-30">
        {/* Environment Filter Toggle Switches (Active OS / WinPE / Universal) */}
        <div 
          className={`flex items-center p-0.5 rounded-2xl border transition-all no-drag select-none shrink-0 ${
            theme.isLight
              ? 'bg-slate-200/60 border-slate-300/80 shadow-inner'
              : 'bg-black/30 border-white/10 shadow-inner'
          }`}
          title={lang === 'KO' ? '기능 환경 스위치 (일반 윈도우 / 윈도우 PE / 양쪽 공통)' : 'Environment switches (Active OS / WinPE / Universal)'}
        >
          {/* 1. 일반 윈도우 (Active OS) */}
          <button
            type="button"
            id="env-filter-active-os-btn"
            onClick={() => setEnvFilter(prev => ({ ...prev, activeOs: !prev.activeOs }))}
            className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
              envFilter.activeOs
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                : theme.isLight
                  ? 'text-slate-500 hover:text-slate-800 hover:bg-black/5 opacity-60'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 opacity-50'
            }`}
            title={lang === 'KO' ? '일반 윈도우 (Active OS) 전용 기능 표시 토글' : 'Toggle Active Windows OS features'}
          >
            <Monitor className="w-3 h-3 shrink-0" />
            <span className="hidden md:inline">{lang === 'KO' ? '일반 윈도우' : 'Active OS'}</span>
            <span className={`w-1.5 h-1.5 rounded-full ${envFilter.activeOs ? 'bg-white animate-pulse' : 'bg-slate-500'}`} />
          </button>

          {/* 2. 윈도우 PE (WinPE Rescue) */}
          <button
            type="button"
            id="env-filter-winpe-btn"
            onClick={() => setEnvFilter(prev => ({ ...prev, winPe: !prev.winPe }))}
            className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
              envFilter.winPe
                ? 'bg-amber-600 text-white shadow-sm shadow-amber-600/30'
                : theme.isLight
                  ? 'text-slate-500 hover:text-slate-800 hover:bg-black/5 opacity-60'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 opacity-50'
            }`}
            title={lang === 'KO' ? '윈도우 PE (WinPE Rescue) 복구 전용 기능 표시 토글' : 'Toggle WinPE Rescue environment features'}
          >
            <Disc className="w-3 h-3 shrink-0" />
            <span className="hidden md:inline">{lang === 'KO' ? '윈도우 PE' : 'WinPE'}</span>
            <span className={`w-1.5 h-1.5 rounded-full ${envFilter.winPe ? 'bg-white animate-pulse' : 'bg-slate-500'}`} />
          </button>

          {/* 3. 양쪽 공통 지원 (Universal) */}
          <button
            type="button"
            id="env-filter-universal-btn"
            onClick={() => setEnvFilter(prev => ({ ...prev, universal: !prev.universal }))}
            className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
              envFilter.universal
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30'
                : theme.isLight
                  ? 'text-slate-500 hover:text-slate-800 hover:bg-black/5 opacity-60'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 opacity-50'
            }`}
            title={lang === 'KO' ? '양쪽 공통 지원 (Universal / Dual) 기능 표시 토글' : 'Toggle Universal (Active OS + WinPE) features'}
          >
            <Layers className="w-3 h-3 shrink-0" />
            <span className="hidden md:inline">{lang === 'KO' ? '양쪽 공통' : 'Universal'}</span>
            <span className={`w-1.5 h-1.5 rounded-full ${envFilter.universal ? 'bg-white animate-pulse' : 'bg-slate-500'}`} />
          </button>
        </div>

        {/* Search Input Container */}
        <div ref={searchContainerRef} className="relative no-drag w-40 sm:w-56 md:w-64 lg:w-72">
          <div 
            className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl border transition-all text-xs ${
              isSearchOpen
                ? 'ring-2 ring-indigo-500/50 border-indigo-500 shadow-md ' + (theme.isLight ? 'bg-white text-slate-900' : 'bg-slate-900 text-white')
                : theme.isLight
                  ? 'bg-slate-100 hover:bg-slate-200/70 border-slate-300/80 text-slate-800'
                  : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
            }`}
          >
            <Search className={`w-3.5 h-3.5 shrink-0 ${isSearchOpen ? 'text-indigo-500' : 'text-slate-400'}`} />
            <input
              ref={searchInputRef}
              id="header-global-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!isSearchOpen) setIsSearchOpen(true);
              }}
              onFocus={() => setIsSearchOpen(true)}
              onKeyDown={handleSearchKeyDown}
              placeholder={lang === 'KO' ? '카테고리 및 설정 검색... (Ctrl+K)' : 'Search categories & settings... (Ctrl+K)'}
              className="w-full bg-transparent outline-none placeholder:text-slate-400 text-xs font-medium truncate"
            />
            {searchQuery ? (
              <button
                id="header-search-clear-btn"
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                className="p-0.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-slate-400 hover:text-slate-200 transition-colors shrink-0 cursor-pointer"
                title={lang === 'KO' ? '검색어 지우기' : 'Clear search'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <div className="hidden sm:flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-[9px] font-mono text-slate-400 border border-black/5 dark:border-white/5 shrink-0 select-none pointer-events-none">
                <span>Ctrl</span>
                <span>K</span>
              </div>
            )}
          </div>

          {/* Search Results Dropdown Popover */}
          {isSearchOpen && (
            <div
              id="header-search-results-dropdown"
              className={`absolute top-full left-0 right-0 sm:right-auto sm:w-[390px] md:w-[430px] mt-2 rounded-2xl border shadow-2xl backdrop-blur-2xl overflow-hidden z-[99999] flex flex-col max-h-[72vh] sm:max-h-[460px] animate-in fade-in zoom-in-95 duration-100 ${
                theme.isLight
                  ? 'bg-white/98 border-slate-200 text-slate-800 shadow-slate-900/15'
                  : 'bg-slate-900/98 border-white/15 text-slate-100 shadow-black/80'
              }`}
            >
              {/* Dropdown Header with Count / Status */}
              <div className={`px-4 py-2 border-b flex items-center justify-between text-[11px] font-bold shrink-0 ${
                theme.isLight ? 'border-slate-100 bg-slate-50/80 text-slate-500' : 'border-white/5 bg-slate-950/40 text-slate-400'
              }`}>
                <span>
                  {searchQuery.trim()
                    ? (lang === 'KO' ? `검색 결과 ${filteredSearchResults.length}개` : `${filteredSearchResults.length} results found`)
                    : (lang === 'KO' ? '추천 카테고리 & 빠른 설정' : 'Recommended Categories & Settings')}
                </span>
                <span className="text-[10px] font-mono opacity-70">
                  {lang === 'KO' ? '카테고리 / 설정 / 도구' : 'Categories / Settings / Fixes'}
                </span>
              </div>

              {/* Dropdown Item List */}
              <div className="overflow-y-auto flex-1 p-1.5 space-y-1 custom-scrollbar">
                {filteredSearchResults.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    <p className="font-semibold">{lang === 'KO' ? '검색 결과가 없습니다.' : 'No matching items found.'}</p>
                    <p className="text-[11px] opacity-75 mt-1">
                      {lang === 'KO' ? '다른 키워드로 검색해 보세요 (예: 테마, 오디오, 복구, 배율, 프린터 등)' : 'Try keywords like: theme, audio, repair, zoom, network'}
                    </p>
                  </div>
                ) : (
                  filteredSearchResults.map((item, idx) => {
                    const isSelected = idx === selectedSearchIndex;
                    return (
                      <div
                        key={item.id}
                        id={`header-search-item-${item.id}`}
                        onClick={() => item.action()}
                        onMouseEnter={() => setSelectedSearchIndex(idx)}
                        className={`p-2.5 rounded-xl transition-all cursor-pointer flex items-start gap-3 text-left border ${
                          isSelected
                            ? (theme.isLight ? 'bg-indigo-50 border-indigo-200 text-indigo-950 shadow-sm' : 'bg-indigo-600/20 border-indigo-500/40 text-white shadow-sm')
                            : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                      >
                        <div className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                          isSelected
                            ? 'bg-indigo-500/20 text-indigo-400'
                            : theme.isLight ? 'bg-slate-100 text-slate-600' : 'bg-white/5 text-slate-300'
                        }`}>
                          {item.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-xs font-bold truncate">
                              {item.title}
                            </span>
                            <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-md border shrink-0 ${item.badgeColor}`}>
                              {item.badge}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 truncate">
                            {item.subtitle}
                          </p>
                        </div>
                        <div className="shrink-0 self-center">
                          <CornerDownLeft className={`w-3.5 h-3.5 ${isSelected ? 'text-indigo-400 translate-x-0.5' : 'opacity-0'} transition-all`} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Dropdown Keyboard Footer */}
              <div className={`px-4 py-2 border-t flex items-center justify-between text-[10px] font-mono select-none shrink-0 ${
                theme.isLight ? 'border-slate-100 bg-slate-50/90 text-slate-400' : 'border-white/5 bg-slate-950/60 text-slate-500'
              }`}>
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <kbd className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 border border-black/5 dark:border-white/5">↑↓</kbd>
                    <span>{lang === 'KO' ? '이동' : 'Move'}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <kbd className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 border border-black/5 dark:border-white/5">↵</kbd>
                    <span>{lang === 'KO' ? '선택' : 'Select'}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <kbd className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 border border-black/5 dark:border-white/5">Esc</kbd>
                    <span>{lang === 'KO' ? '닫기' : 'Close'}</span>
                  </span>
                </div>
                <button
                  onClick={() => setIsSearchOpen(false)}
                  className="hover:underline text-[10px] font-sans cursor-pointer"
                >
                  {lang === 'KO' ? '닫기' : 'Dismiss'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 no-drag shrink-0 relative z-10">
        {/* Settings Toggler Button */}
        <button
          onClick={() => setIsSettingsOpen(true)}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl border transition-all text-[11px] font-black uppercase tracking-wider
            ${theme.isLight 
              ? 'bg-slate-200/40 hover:bg-slate-200 border-black/5 text-slate-800' 
              : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
            } backdrop-blur-sm shadow-sm hover:scale-105 active:scale-95`}
        >
          <SYSTEM_ICONS.Settings className="w-4 h-4 text-indigo-400 animate-spin-hover" />
          <span>{lang === 'KO' ? '환경설정' : 'Settings'}</span>
        </button>

        {/* Beautiful Settings Modal Overlay - Rendered into body via createPortal to prevent falling behind header or other UI layers */}
        {isSettingsOpen && typeof document !== 'undefined' && createPortal(
          <div 
            data-theme={themeId}
            onClick={() => setIsSettingsOpen(false)}
            className="fixed inset-0 z-[99999] overflow-y-auto bg-black/60 backdrop-blur-md transition-all animate-fade-in no-drag cursor-pointer p-2 sm:p-4 md:p-6 flex justify-center items-start sm:items-center"
          >
            {/* Modal Container */}
            <div 
              onClick={(e) => e.stopPropagation()}
              style={{
                zoom: (uiScale || 100) / 100,
                maxHeight: `${Math.min(88, Math.max(50, Math.floor(84 / ((uiScale || 100) / 100))))}vh`
              }}
              className={`relative max-w-2xl w-full flex flex-col rounded-3xl border shadow-2xl transition-all scale-100 animate-zoom-in cursor-default overflow-hidden my-auto
                ${theme.isLight 
                  ? 'bg-white/95 border-slate-200 text-slate-800 shadow-slate-900/10' 
                  : 'bg-slate-900/95 border-white/10 text-slate-100 shadow-black/60'
                } backdrop-blur-2xl`}
            >
              {/* Header (Sticky / Shrink-0) */}
              <div className={`flex items-center justify-between border-b px-6 py-4 shrink-0 ${theme.isLight ? 'border-slate-200/80 bg-white/50' : 'border-white/5 bg-slate-950/30'}`}>
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-indigo-500/10 text-indigo-400 rounded-2xl border border-indigo-500/20">
                    <SYSTEM_ICONS.Settings className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-black tracking-tight">
                      {lang === 'KO' ? '환경설정' : 'Settings'}
                    </h2>
                    <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                      {lang === 'KO' ? '시스템 제어 및 사용자 환경 설정' : 'System Control & Preferences'}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsSettingsOpen(false)}
                  className="p-2 hover:bg-white/10 rounded-xl text-slate-400 hover:text-white transition-all active:scale-95 cursor-pointer"
                  title={lang === 'KO' ? '닫기' : 'Close'}
                >
                  <SYSTEM_ICONS.Close className="w-4 h-4" />
                </button>
              </div>

              {/* Category Filter Tabs */}
              <div className={`flex items-center gap-1.5 px-4 sm:px-6 py-2.5 border-b shrink-0 overflow-x-auto custom-scrollbar ${theme.isLight ? 'border-slate-200/80 bg-slate-50/70' : 'border-white/5 bg-slate-950/40'}`}>
                {[
                  { id: 'all', label: lang === 'KO' ? '전체 보기' : 'All', icon: SYSTEM_ICONS.Bolt },
                  { id: 'theme', label: lang === 'KO' ? '테마 & 화면 배율' : 'Themes & Zoom', icon: SYSTEM_ICONS.Eye },
                  { id: 'modules', label: lang === 'KO' ? '독립 모듈 & 언어' : 'Modules & Lang', icon: SYSTEM_ICONS.Settings },
                  { id: 'system', label: lang === 'KO' ? '시스템 & 개발자 정보' : 'System & Info', icon: SYSTEM_ICONS.Shield },
                ].map((tab) => {
                  const isActive = settingsTab === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setSettingsTab(tab.id as any)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                          : theme.isLight
                            ? 'bg-white hover:bg-slate-100 text-slate-600 border border-slate-200'
                            : 'bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/5'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Settings Internal Search / Filter Bar */}
              <div className={`px-4 sm:px-6 py-2.5 border-b shrink-0 ${theme.isLight ? 'border-slate-200/80 bg-slate-50/50' : 'border-white/5 bg-slate-950/20'}`}>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="settings-modal-search-field"
                    type="text"
                    value={settingsSearchQuery}
                    onChange={(e) => setSettingsSearchQuery(e.target.value)}
                    placeholder={lang === 'KO' ? '환경설정 실시간 검색 (테마, 줌, 툴팁, 모듈, 언어, 복원, 파일 속성)...' : 'Filter settings in real-time (theme, zoom, tooltip, module, lang, restore, file properties)...'}
                    className={`w-full pl-9 pr-8 py-1.5 rounded-xl border text-xs font-medium outline-none transition-all ${
                      theme.isLight
                        ? 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 shadow-sm'
                        : 'bg-black/30 border-white/10 text-white placeholder:text-slate-500 focus:border-indigo-500'
                    }`}
                  />
                  {settingsSearchQuery && (
                    <button
                      id="settings-modal-search-clear-btn"
                      type="button"
                      onClick={() => setSettingsSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-white rounded-md transition-colors cursor-pointer"
                      title={lang === 'KO' ? '지우기' : 'Clear'}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Options Body (Scrollable with custom-scrollbar & min-h-0) */}
              <div className="space-y-5 px-5 sm:px-6 py-5 overflow-y-auto flex-1 min-h-0 custom-scrollbar">
                {/* Environment Filter Configuration */}
                {(settingsTab === 'all' || settingsTab === 'system') && matchesSettingsFilter(['환경', '환경필터', '윈도우', 'pe', 'active', 'winpe', 'universal', 'rescue']) && (
                  <div className="space-y-3 p-3.5 rounded-2xl border bg-black/10 dark:bg-white/5 border-black/5 dark:border-white/10">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-xs font-black uppercase tracking-wider block flex items-center gap-2">
                          <Layers className="w-4 h-4 text-indigo-400" />
                          <span>{lang === 'KO' ? '실행 환경별 기능 필터 (Environment Filter)' : 'Execution Environment Filter'}</span>
                        </label>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {lang === 'KO' 
                            ? '일반 Windows, WinPE 복구 전용, 양쪽 공통 지원 기능 카드의 표시 여부를 선택합니다.' 
                            : 'Select which tool cards to show based on runtime environment.'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      {/* 1. Active Windows */}
                      <button
                        type="button"
                        onClick={() => setEnvFilter(prev => ({ ...prev, activeOs: !prev.activeOs }))}
                        className={`flex items-center justify-between p-2.5 rounded-xl border transition-all text-left cursor-pointer ${
                          envFilter.activeOs
                            ? 'bg-blue-600/15 border-blue-500 text-blue-400 shadow-sm'
                            : theme.isLight
                              ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-500'
                              : 'bg-white/5 hover:bg-white/10 border-white/5 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Monitor className="w-4 h-4 text-blue-400 shrink-0" />
                          <div>
                            <div className="text-xs font-bold">{lang === 'KO' ? '일반 윈도우' : 'Active OS'}</div>
                            <div className="text-[9px] text-slate-400">{lang === 'KO' ? '일반 OS 전용' : 'Host OS Only'}</div>
                          </div>
                        </div>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                          envFilter.activeOs ? 'bg-blue-500 text-white' : 'bg-slate-500/20 text-slate-400'
                        }`}>
                          {envFilter.activeOs ? 'ON' : 'OFF'}
                        </span>
                      </button>

                      {/* 2. WinPE Rescue */}
                      <button
                        type="button"
                        onClick={() => setEnvFilter(prev => ({ ...prev, winPe: !prev.winPe }))}
                        className={`flex items-center justify-between p-2.5 rounded-xl border transition-all text-left cursor-pointer ${
                          envFilter.winPe
                            ? 'bg-amber-600/15 border-amber-500 text-amber-400 shadow-sm'
                            : theme.isLight
                              ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-500'
                              : 'bg-white/5 hover:bg-white/10 border-white/5 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Disc className="w-4 h-4 text-amber-400 shrink-0" />
                          <div>
                            <div className="text-xs font-bold">{lang === 'KO' ? '윈도우 PE' : 'WinPE Rescue'}</div>
                            <div className="text-[9px] text-slate-400">{lang === 'KO' ? '오프라인 복구' : 'Offline Rescue'}</div>
                          </div>
                        </div>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                          envFilter.winPe ? 'bg-amber-500 text-white' : 'bg-slate-500/20 text-slate-400'
                        }`}>
                          {envFilter.winPe ? 'ON' : 'OFF'}
                        </span>
                      </button>

                      {/* 3. Universal */}
                      <button
                        type="button"
                        onClick={() => setEnvFilter(prev => ({ ...prev, universal: !prev.universal }))}
                        className={`flex items-center justify-between p-2.5 rounded-xl border transition-all text-left cursor-pointer ${
                          envFilter.universal
                            ? 'bg-emerald-600/15 border-emerald-500 text-emerald-400 shadow-sm'
                            : theme.isLight
                              ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-500'
                              : 'bg-white/5 hover:bg-white/10 border-white/5 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Layers className="w-4 h-4 text-emerald-400 shrink-0" />
                          <div>
                            <div className="text-xs font-bold">{lang === 'KO' ? '양쪽 공통' : 'Universal'}</div>
                            <div className="text-[9px] text-slate-400">{lang === 'KO' ? '공통 지원' : 'Dual Support'}</div>
                          </div>
                        </div>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                          envFilter.universal ? 'bg-emerald-500 text-white' : 'bg-slate-500/20 text-slate-400'
                        }`}>
                          {envFilter.universal ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Modular App Configuration */}
                {(settingsTab === 'all' || settingsTab === 'modules') && matchesSettingsFilter(['모듈', '독립', '올인원', 'modules', 'standalone', 'allinone', 'exe']) && (
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    {lang === 'KO' ? '스탠드얼론 마스터 스위트 & 실행 프로세스' : 'Standalone Master Suite & Execution Process'}
                  </label>
                  <div className="space-y-2">
                    {/* 1. All-in-One Master Suite */}
                    <button
                      onClick={() => {
                        setIsSettingsOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                        isStandalone
                          ? 'bg-purple-500/15 border-purple-500 text-purple-400 font-extrabold shadow-sm'
                          : theme.isLight
                            ? 'bg-slate-100 hover:bg-slate-200 border-transparent text-slate-700'
                            : 'bg-white/5 hover:bg-white/10 border-white/5 text-slate-300'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold flex items-center gap-1.5 text-purple-400">
                          <span>AhBiYout_AllInOne.exe</span>
                          <span className="text-[9px] px-1.5 py-0.2 bg-purple-500/20 text-purple-300 rounded font-mono">★ ALL-IN-ONE</span>
                        </div>
                        <div className="text-[10px] text-slate-400">{lang === 'KO' ? '대시보드·성능·디스크·복구·공유·테마 모든 기능 총망라 단일 스탠드얼론 바이너리' : 'All-in-One Comprehensive Master Suite (Single Standalone Binary)'}</div>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-md font-mono font-bold ${
                        isStandalone
                          ? 'bg-purple-500/20 text-purple-300'
                          : 'bg-slate-500/20 text-slate-400'
                      }`}>
                        {isStandalone ? (lang === 'KO' ? '현재 실행 중' : 'ACTIVE EXE') : (lang === 'KO' ? '단독 실행 가능' : 'STANDALONE AVAILABLE')}
                      </span>
                    </button>

                    {/* 2. Main Shell Controller */}
                    <button
                      onClick={() => {
                        setIsSettingsOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                        !isStandalone
                          ? 'bg-indigo-500/15 border-indigo-500 text-indigo-400 font-extrabold shadow-sm'
                          : theme.isLight
                            ? 'bg-slate-100 hover:bg-slate-200 border-transparent text-slate-700'
                            : 'bg-white/5 hover:bg-white/10 border-white/5 text-slate-300'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold flex items-center gap-1.5 text-indigo-400">
                          <span>AhBiYout-Helper.exe</span>
                          <span className="text-[9px] px-1.5 py-0.2 bg-indigo-500/20 text-indigo-300 rounded font-mono">SHELL</span>
                        </div>
                        <div className="text-[10px] text-slate-400">{lang === 'KO' ? '시스템 통합 메인 컨트롤러 셸 (인스톨러 기본 프로세스)' : 'Main Control Process & System Shell Controller'}</div>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-md font-mono font-bold ${
                        !isStandalone
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-slate-500/20 text-slate-400'
                      }`}>
                        {!isStandalone ? (lang === 'KO' ? '현재 실행 중' : 'RUNNING') : (lang === 'KO' ? '메인 컨트롤러' : 'MAIN CONTROLLER')}
                      </span>
                    </button>
                  </div>
                </div>
                )}

                {/* Theme Settings */}
                {(settingsTab === 'all' || settingsTab === 'theme') && matchesSettingsFilter(['테마', '색상', '다크', '라이트', 'theme', 'color', 'black', 'cyberpunk', 'velvet', 'beige']) && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                      {lang === 'KO' ? '색상 테마 (총 13종)' : 'Color Theme (13 Themes)'}
                    </label>
                    <span className="text-[10px] font-mono text-indigo-400 font-bold">
                      {THEMES[themeId]?.name || themeId}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(Object.keys(THEMES) as ThemeId[]).map((id) => {
                      const swatch = THEMES[id];
                      const isSelected = themeId === id;
                      const modeLabel = swatch.isLight 
                        ? (lang === 'KO' ? '고대비 라이트 모드' : 'High-Contrast Light Mode')
                        : (lang === 'KO' ? '저조도 엔지니어 다크 모드' : 'Low-Light Technician Dark Mode');
                      return (
                        <button
                          key={id}
                          onClick={() => setThemeId(id)}
                          data-tooltip-title={`${swatch.name} (${id.toUpperCase()})`}
                          data-tooltip-desc={lang === 'KO' 
                            ? `${swatch.name}: ${modeLabel}. 전체 UI 윈도우 및 콘솔에 ${swatch.name} 스타일 색상 팔레트가 즉시 적용됩니다.` 
                            : `${swatch.name}: ${modeLabel}. Instantly applies the ${swatch.name} palette across the entire application.`}
                          className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-all text-xs text-left cursor-pointer
                            ${isSelected 
                              ? 'bg-indigo-500/10 border-indigo-500 text-indigo-400 font-extrabold shadow-sm shadow-indigo-500/10 ring-1 ring-indigo-500/40' 
                              : theme.isLight 
                                ? 'bg-slate-100 hover:bg-slate-200 border-transparent text-slate-700' 
                                : 'bg-white/5 hover:bg-white/10 border-white/5 text-slate-300'
                            }`}
                        >
                          <div className={`w-3.5 h-3.5 rounded-full border border-black/10 shrink-0 ${swatch.primary}`} />
                          <span className="truncate text-[11px] font-bold">{swatch.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                )}

                {/* Language Settings */}
                {(settingsTab === 'all' || settingsTab === 'modules') && matchesSettingsFilter(['언어', '한국어', '영어', 'language', 'lang', 'korean', 'english']) && (
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    {lang === 'KO' ? '언어 설정' : 'Language'}
                  </label>
                  <div className="flex gap-2">
                    {[
                      { code: 'KO', label: '한국어 (KR)' },
                      { code: 'EN', label: 'English (EN)' }
                    ].map((l) => {
                      const isSelected = lang === l.code;
                      return (
                        <button
                          key={l.code}
                          onClick={() => setLang(l.code as Language)}
                          className={`flex-1 px-4 py-2.5 rounded-xl border text-center transition-all text-xs font-bold cursor-pointer
                            ${isSelected 
                              ? 'bg-indigo-500/10 border-indigo-500 text-indigo-400 font-black' 
                              : theme.isLight 
                                ? 'bg-slate-100 hover:bg-slate-200 border-transparent text-slate-600' 
                                : 'bg-white/5 hover:bg-white/10 border-white/5 text-slate-400 hover:text-slate-200'
                            }`}
                        >
                          {l.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                )}

                {/* UI Display Scale (화면 배율 조정) & Tooltip Scale */}
                {(settingsTab === 'all' || settingsTab === 'theme') && matchesSettingsFilter(['배율', '줌', '화면', '크기', '툴팁', '도움말', '말풍선', '가이드', 'zoom', 'scale', 'tooltip', 'help']) && (
                <>
                <div className={`p-4 rounded-2xl border space-y-3 ${
                  theme.isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/5 border-white/5'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20">
                        <SYSTEM_ICONS.Search className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold block">
                          {lang === 'KO' ? '화면 배율 조정' : 'Display Scale (Zoom)'}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          {lang === 'KO' ? '전체 UI 표시 크기 (75% ~ 125%)' : 'Overall interface scale (75% ~ 125%)'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full font-mono text-xs font-black bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                        {uiScale}%
                      </span>
                      {uiScale !== 100 && (
                        <button
                          onClick={() => setUiScale(100)}
                          className="text-[10px] text-slate-400 hover:text-indigo-400 underline font-semibold transition-colors"
                          title={lang === 'KO' ? '100% 초기화' : 'Reset to 100%'}
                        >
                          {lang === 'KO' ? '기본값' : 'Reset'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Slider with - / + buttons */}
                  <div className="flex items-center gap-3 pt-1">
                    <button
                      onClick={() => setUiScale(Math.max(75, uiScale - 5))}
                      className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-xs font-bold transition-all active:scale-90"
                      title={lang === 'KO' ? '5% 축소' : 'Decrease 5%'}
                    >
                      -
                    </button>
                    <input 
                      type="range"
                      min={75}
                      max={125}
                      step={5}
                      value={uiScale}
                      onChange={(e) => setUiScale(Number(e.target.value))}
                      className="flex-1 accent-indigo-500 cursor-pointer h-2 bg-slate-700/60 rounded-lg"
                    />
                    <button
                      onClick={() => setUiScale(Math.min(125, uiScale + 5))}
                      className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-xs font-bold transition-all active:scale-90"
                      title={lang === 'KO' ? '5% 확대' : 'Increase 5%'}
                    >
                      +
                    </button>
                  </div>

                  {/* Quick Preset Buttons */}
                  <div className="grid grid-cols-5 gap-1.5 pt-0.5">
                    {[75, 85, 100, 115, 125].map((val) => (
                      <button
                        key={val}
                        onClick={() => setUiScale(val)}
                        className={`py-1.5 rounded-lg text-[10px] font-bold transition-all border ${
                          uiScale === val
                            ? 'bg-indigo-500/20 border-indigo-500 text-indigo-400 font-black ring-1 ring-indigo-500/30'
                            : theme.isLight
                              ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-600'
                              : 'bg-white/5 hover:bg-white/10 border-white/5 text-slate-400'
                        }`}
                      >
                        {val === 100 ? `${val}% (기본)` : `${val}%`}
                      </button>
                    ))}
                  </div>

                  <p className="text-[10px] text-slate-500 font-mono">
                    {lang === 'KO' ? '※ 단축키: Ctrl + 마우스 휠, Ctrl + 0 (100% 복원)' : '※ Shortcut: Ctrl + Mouse Wheel, Ctrl + 0 (Reset)'}
                  </p>
                </div>

                {/* Tooltip Scale & Options (툴팁 배율 조정) */}
                <div className={`p-4 rounded-2xl border space-y-3 ${
                  theme.isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/5 border-white/5'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20">
                        <SYSTEM_ICONS.Eye className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold block">
                          {lang === 'KO' ? '툴팁 배율 조정' : 'Tooltip Scale'}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          {lang === 'KO' ? '마우스 호버 설명창(HUD) 크기 및 글자 배율 (70% ~ 150%)' : 'Hover HUD explanation window scale (70% ~ 150%)'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full font-mono text-xs font-black bg-amber-500/20 text-amber-400 border border-amber-500/30">
                        {tooltipScale}%
                      </span>
                      {tooltipScale !== 100 && (
                        <button
                          onClick={() => setTooltipScale(100)}
                          className="text-[10px] text-slate-400 hover:text-amber-400 underline font-semibold transition-colors"
                          title={lang === 'KO' ? '100% 초기화' : 'Reset to 100%'}
                        >
                          {lang === 'KO' ? '기본값' : 'Reset'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Slider with - / + buttons */}
                  <div className="flex items-center gap-3 pt-1">
                    <button
                      onClick={() => setTooltipScale(Math.max(70, tooltipScale - 5))}
                      className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-xs font-bold transition-all active:scale-90"
                      title={lang === 'KO' ? '5% 축소' : 'Decrease 5%'}
                    >
                      -
                    </button>
                    <input 
                      type="range"
                      min={70}
                      max={150}
                      step={5}
                      value={tooltipScale}
                      onChange={(e) => setTooltipScale(Number(e.target.value))}
                      className="flex-1 accent-amber-500 cursor-pointer h-2 bg-slate-700/60 rounded-lg"
                    />
                    <button
                      onClick={() => setTooltipScale(Math.min(150, tooltipScale + 5))}
                      className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-xs font-bold transition-all active:scale-90"
                      title={lang === 'KO' ? '5% 확대' : 'Increase 5%'}
                    >
                      +
                    </button>
                  </div>

                  {/* Quick Preset Buttons */}
                  <div className="grid grid-cols-5 gap-1.5 pt-0.5">
                    {[75, 90, 100, 120, 140].map((val) => (
                      <button
                        key={val}
                        onClick={() => setTooltipScale(val)}
                        className={`py-1.5 rounded-lg text-[10px] font-bold transition-all border ${
                          tooltipScale === val
                            ? 'bg-amber-500/20 border-amber-500 text-amber-400 font-black ring-1 ring-amber-500/30'
                            : theme.isLight
                              ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-600'
                              : 'bg-white/5 hover:bg-white/10 border-white/5 text-slate-400'
                        }`}
                      >
                        {val === 100 ? `${val}% (기본)` : `${val}%`}
                      </button>
                    ))}
                  </div>

                  {/* Live Mini Preview Box */}
                  <div className={`p-3 rounded-xl border flex flex-col gap-1.5 overflow-hidden ${
                    theme.isLight ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-950/80 border-indigo-500/20'
                  }`}>
                    <div className="flex items-center justify-between text-[9px] font-mono text-slate-400 font-bold border-b border-white/5 pb-1">
                      <span>{lang === 'KO' ? '툴팁 실시간 미리보기 샘플' : 'LIVE TOOLTIP PREVIEW'}</span>
                      <span className="text-amber-400 font-bold">{tooltipScale}% SCALE</span>
                    </div>
                    <div 
                      className="origin-top-left transition-transform duration-200 py-1"
                      style={{ transform: `scale(${tooltipScale / 100})`, transformOrigin: 'top left' }}
                    >
                      <div className="text-[12px] font-black text-indigo-300">
                        {lang === 'KO' ? '원클릭 시스템 최적화 가이드' : 'One-Click Optimization HUD'}
                      </div>
                      <div className="text-[10.5px] text-slate-300 leading-snug">
                        {lang === 'KO' ? '마우스 호버 시 이 배율로 안내창이 표시됩니다.' : 'Tooltip will appear in this scaled proportion.'}
                      </div>
                    </div>
                  </div>

                  {/* Tooltip Guide toggle inside */}
                  <div className="flex items-center justify-between pt-2 border-t border-white/5">
                    <div className="flex items-center gap-2">
                      <span className="text-[11.5px] font-bold">
                        {lang === 'KO' ? '도움말 가이드 상시 표시' : 'Enable Hover Tooltips'}
                      </span>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold font-mono ${
                        isTooltipEnabled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-500/20 text-slate-400'
                      }`}>
                        {isTooltipEnabled ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <button
                      onClick={() => setIsTooltipEnabled(!isTooltipEnabled)}
                      className={`w-11 h-6 rounded-full p-1 transition-all relative cursor-pointer ${isTooltipEnabled ? 'bg-indigo-500' : 'bg-slate-700'}`}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white transition-all absolute top-1 ${isTooltipEnabled ? 'left-6' : 'left-1'}`} />
                    </button>
                  </div>
                </div>
                </>
                )}

                {/* Action utilities: AI Assist, PC Install Reset */}
                {(settingsTab === 'all' || settingsTab === 'modules' || settingsTab === 'system') && matchesSettingsFilter(['ai', '비서', 'pc', '설치', '설정', 'assistant', 'setup', 'install']) && (
                <div className="grid grid-cols-2 gap-2 border-t border-white/5 pt-4">
                  <button
                    onClick={() => {
                      setIsSettingsOpen(false);
                      if (isAiModalOpen) {
                        closeModal();
                      } else {
                        openModal('AI_ASSISTANT');
                      }
                    }}
                    className={`flex items-center justify-center gap-2 px-3 py-3 rounded-xl border transition-all text-xs font-bold cursor-pointer
                      ${isAiModalOpen 
                        ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' 
                        : theme.isLight 
                          ? 'bg-slate-100 hover:bg-slate-200 border-transparent text-slate-700' 
                          : 'bg-white/5 hover:bg-white/10 border-white/5 text-slate-300'
                      }`}
                  >
                    <SYSTEM_ICONS.Sparkles className="w-4 h-4 text-blue-400" />
                    <span>{lang === 'KO' ? 'AI 보조 비서' : 'AI Assistant'}</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsSettingsOpen(false);
                      openModal('STARTUP_CHOICE');
                    }}
                    className={`flex items-center justify-center gap-2 px-3 py-3 rounded-xl border transition-all text-xs font-bold cursor-pointer
                      ${theme.isLight 
                        ? 'bg-slate-100 hover:bg-slate-200 border-transparent text-slate-700' 
                        : 'bg-white/5 hover:bg-white/10 border-white/5 text-slate-300'
                      }`}
                  >
                    <SYSTEM_ICONS.Refresh className="w-4 h-4 text-slate-400" />
                    <span>{lang === 'KO' ? 'PC 설치 설정' : 'PC Setup'}</span>
                  </button>
                </div>
                )}

                {/* Privilege Status Card */}
                {(settingsTab === 'all' || settingsTab === 'system') && matchesSettingsFilter(['관리자', '권한', 'admin', 'uac', 'administrator', 'privilege']) && (
                <div className={`p-3.5 rounded-2xl border space-y-2.5 ${
                  isAdmin === true
                    ? theme.isLight ? 'bg-emerald-50/70 border-emerald-200' : 'bg-emerald-950/20 border-emerald-500/30'
                    : theme.isLight ? 'bg-rose-50/70 border-rose-200' : 'bg-rose-950/20 border-rose-500/30'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      {lang === 'KO' ? '시스템 권한 상태' : 'Execution Privilege'}
                    </span>
                    <span className={`text-[10.5px] font-black px-2.5 py-0.5 rounded-full font-mono flex items-center gap-1.5 ${
                      isAdmin === true
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                    }`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${isAdmin === true ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400 animate-ping'}`} />
                      {isAdmin === true ? (lang === 'KO' ? '관리자 권한 (ADMIN)' : 'ADMINISTRATOR') : (lang === 'KO' ? '일반 권한 (제한됨)' : 'STANDARD USER')}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {isAdmin === true
                      ? (lang === 'KO' ? '현재 프로세스가 최고 관리자(Administrator) 보안 토큰으로 실행 중입니다. 시스템 파일 및 레지스트리 수정이 자유롭습니다.' : 'Running with full Administrator security context. System operations unrestricted.')
                      : (lang === 'KO' ? '현재 일반 권한으로 실행 중입니다. 일부 시스템 도구 사용을 위해 관리자 권한 승격이 필요합니다.' : 'Running in restricted user mode. Elevation is recommended.')}
                  </p>
                  {isAdmin !== true && (
                    <button
                      onClick={async () => {
                        const ok = await WinpeDialog.confirm(
                          lang === 'KO'
                            ? "관리자 권한(UAC)으로 프로그램을 재실행하시겠습니까?"
                            : "Restart application with Administrator privileges (UAC)?"
                        );
                        if (ok) {
                          await systemApi.restartAsAdmin();
                        }
                      }}
                      className="w-full py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-rose-950/40"
                    >
                      <SYSTEM_ICONS.Refresh className="w-3.5 h-3.5" />
                      <span>{lang === 'KO' ? '관리자 권한으로 재실행' : 'Restart as Administrator'}</span>
                    </button>
                  )}
                </div>
                )}

                {/* Developer & Official Links Info Card */}
                {(settingsTab === 'all' || settingsTab === 'system') && matchesSettingsFilter(['개발자', '회사', '홈페이지', '블로그', 'developer', 'cisnet', 'ahbiyout', 'blog']) && (
                <div className={`p-3.5 rounded-2xl border space-y-2
                  ${theme.isLight ? 'bg-slate-100/80 border-slate-200' : 'bg-slate-950/60 border-white/5'}`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-400">{lang === 'KO' ? '개발자' : 'Developer'}</span>
                    <span className="text-indigo-400 font-extrabold">AhBiYout</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] font-semibold pt-1 border-t border-white/5">
                    <a
                      href="http://www.cisnet.co.kr/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition-all flex items-center justify-between group"
                    >
                      <span>{lang === 'KO' ? '회사 홈페이지' : 'Company Site'}</span>
                      <span className="text-[9px] text-indigo-400 group-hover:translate-x-0.5 transition-transform">↗</span>
                    </a>
                    <a
                      href="https://ahbiyoutvibe.blogspot.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-xl bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 transition-all flex items-center justify-between group"
                    >
                      <span>{lang === 'KO' ? '구글 블로그' : 'Google Blog'}</span>
                      <span className="text-[9px] text-orange-300 group-hover:translate-x-0.5 transition-transform">↗</span>
                    </a>
                  </div>
                </div>
                )}

                {/* Windows File Properties Details Card (속성 -> 자세히) */}
                {(settingsTab === 'all' || settingsTab === 'system') && matchesSettingsFilter(['속성', '자세히', '버전', '저작권', '상표', 'pe', 'properties', 'details', 'version', 'copyright', 'trademark', '18.27.2']) && (
                <div className={`p-3.5 rounded-2xl border space-y-2.5
                  ${theme.isLight ? 'bg-slate-100/80 border-slate-200' : 'bg-slate-950/60 border-white/5'}`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-1.5 text-indigo-400">
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span>{lang === 'KO' ? '파일 속성 자세히 (File Properties • Details)' : 'File Properties • Details'}</span>
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-semibold">
                      PE Header
                    </span>
                  </div>

                  <div className="space-y-1.5 text-[11px] font-mono pt-1 border-t border-white/5">
                    <div className="flex justify-between items-center py-0.5 border-b border-white/[0.03]">
                      <span className="text-slate-400 font-sans">{lang === 'KO' ? '파일 설명' : 'File Description'}</span>
                      <span className="text-slate-200 font-medium text-right max-w-[210px] truncate" title="AhBiYout Sharing Helper - Windows Network & System Management Suite">
                        AhBiYout Sharing Helper
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-0.5 border-b border-white/[0.03]">
                      <span className="text-slate-400 font-sans">{lang === 'KO' ? '형식' : 'Type'}</span>
                      <span className="text-slate-300">{lang === 'KO' ? '응용 프로그램 (.exe)' : 'Application (.exe)'}</span>
                    </div>
                    <div className="flex justify-between items-center py-0.5 border-b border-white/[0.03]">
                      <span className="text-slate-400 font-sans">{lang === 'KO' ? '파일 버전' : 'File Version'}</span>
                      <span className="text-emerald-400 font-bold">18.43.6.0</span>
                    </div>
                    <div className="flex justify-between items-center py-0.5 border-b border-white/[0.03]">
                      <span className="text-slate-400 font-sans">{lang === 'KO' ? '제품 이름' : 'Product Name'}</span>
                      <span className="text-slate-200">AhBiYout-Helper</span>
                    </div>
                    <div className="flex justify-between items-center py-0.5 border-b border-white/[0.03]">
                      <span className="text-slate-400 font-sans">{lang === 'KO' ? '제품 버전' : 'Product Version'}</span>
                      <span className="text-indigo-400 font-bold">18.43.6</span>
                    </div>
                    <div className="flex justify-between items-center py-0.5 border-b border-white/[0.03]">
                      <span className="text-slate-400 font-sans">{lang === 'KO' ? '저작권' : 'Legal Copyright'}</span>
                      <span className="text-slate-300 text-right text-[10px]" title="Copyright © 1998-2026 CISNET & AhBiYout. All rights reserved.">
                        Copyright © 1998-2026 CISNET & AhBiYout. All rights reserved.
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-0.5 border-b border-white/[0.03]">
                      <span className="text-slate-400 font-sans">{lang === 'KO' ? '법적 상표' : 'Legal Trademarks'}</span>
                      <span className="text-slate-300 text-right text-[10px]">AhBiYout Helper™ CISNET. All rights reserved.</span>
                    </div>
                    <div className="flex justify-between items-center py-0.5 border-b border-white/[0.03]">
                      <span className="text-slate-400 font-sans">{lang === 'KO' ? '회사' : 'Company'}</span>
                      <span className="text-slate-200">CISNET (http://www.cisnet.co.kr/)</span>
                    </div>
                    <div className="flex justify-between items-center py-0.5 border-b border-white/[0.03]">
                      <span className="text-slate-400 font-sans">{lang === 'KO' ? '원본 파일 이름' : 'Original Filename'}</span>
                      <span className="text-slate-300">AhBiYout-Helper.exe</span>
                    </div>
                    <div className="flex justify-between items-center py-0.5">
                      <span className="text-slate-400 font-sans">{lang === 'KO' ? '언어' : 'Language'}</span>
                      <span className="text-slate-300">{lang === 'KO' ? '한국어 (대한민국) / 영어' : 'Korean / English'}</span>
                    </div>
                  </div>
                </div>
                )}
              </div>

              {/* Footer / Info (Sticky / Shrink-0) */}
              <div className={`flex items-center justify-between px-6 py-3 border-t shrink-0 font-mono text-[10px] tracking-wider ${
                theme.isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-slate-950/70 border-white/5 text-slate-400'
              }`}>
                <span className="font-semibold">AHBIYOUT HELPER CORE v18.43.6 • CISNET</span>
                <button
                  onClick={() => setIsSettingsOpen(false)}
                  className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-600/20 active:scale-95 cursor-pointer flex items-center gap-1.5"
                >
                  <SYSTEM_ICONS.Close className="w-3.5 h-3.5" />
                  <span>{lang === 'KO' ? '닫기' : 'Close'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
        
        <div className="flex items-center gap-1 ml-4 border-l border-white/10 pl-4">
          <button 
            onClick={() => systemApi.minimizeApp()} 
            className="p-2.5 hover:bg-white/10 rounded-xl text-slate-500 hover:text-white transition-all shadow-inner"
          >
            <SYSTEM_ICONS.Minimize className="w-4 h-4" />
          </button>
          <button 
            onClick={() => systemApi.maximizeApp()} 
            className="p-2.5 hover:bg-white/10 rounded-xl text-slate-500 hover:text-white transition-all shadow-inner"
          >
            <SYSTEM_ICONS.Maximize className="w-4 h-4" />
          </button>
          <button 
            onClick={() => onQuit ? onQuit() : systemApi.quitApp()} 
            className="p-2.5 hover:bg-rose-500/20 rounded-xl text-slate-500 hover:text-rose-500 transition-all group"
          >
            <SYSTEM_ICONS.Close className="w-4 h-4 group-hover:scale-110" />
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
