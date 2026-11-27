
import { THEME_COMMANDS } from '@/constants/themeCommands';
import { systemApi } from '@/services/systemApi';
import { WinpeDialog } from '@/lib/winpeDialog';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { SYSTEM_ICONS, I18N, THEMES, ThemeId } from '@/constants';
import ToggleCard from '@/components/ToggleCard';
import ActionCard from '@/components/ActionCard';
import { MouseCursorTestArea } from '@/components/MouseCursorTestArea';
import NotificationSettingsCard from '@/components/NotificationSettingsCard';

interface ThemesTabProps {
  lang: 'KO' | 'EN';
  addLog?: (msg: string, type?: 'info' | 'error' | 'success' | 'warning' | 'command') => void;
  runSystemAction?: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
  themeId: ThemeId;
  setThemeId: (id: ThemeId) => void;
  editionId?: string;
  winVersion?: string;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
}

const SHELL_REFRESH_CMD = `
    $code = '[DllImport("shell32.dll")] public static extern void SHChangeNotify(uint wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);';
    $type = Add-Type -MemberDefinition $code -Name "Shell32" -Namespace "WinAPI" -PassThru;
    $type::SHChangeNotify(0x08000000, 0x0000, [IntPtr]::Zero, [IntPtr]::Zero);
`.trim();

const THEME_REFRESH_CMD = `
    $code = '[DllImport("user32.dll", SetLastError = true)] public static extern int SendMessageTimeout(IntPtr hWnd, uint Msg, IntPtr wParam, string lParam, uint fuFlags, uint uTimeout, out IntPtr lpdwResult);';
    $type = Add-Type -MemberDefinition $code -Name "User32" -Namespace "WinAPI" -PassThru;
    $res = [IntPtr]::Zero;
    $type::SendMessageTimeout(0xFFFF, 0x001A, [IntPtr]::Zero, "Environment", 0x0002, 5000, [ref]$res);
`.trim();

const SCREENSAVER_PATHS: Record<string, string> = {
  none: "",
  text3d: "C:\\Windows\\System32\\ssText3d.scr",
  ribbons: "C:\\Windows\\System32\\Ribbons.scr",
  bubbles: "C:\\Windows\\System32\\Bubbles.scr",
  blank: "C:\\Windows\\System32\\scrnsave.scr",
  photos: "C:\\Windows\\System32\\PhotoScreensaver.scr",
  mystify: "C:\\Windows\\System32\\Mystify.scr"
};

type StateKey = keyof typeof THEME_COMMANDS;

const AccordionSection: React.FC<{
  title: string;
  indicatorClass: string;
  textClass: string;
  children: React.ReactNode;
  defaultExpanded?: boolean;
  isExpanded?: boolean;
  onToggle?: () => void;
  count?: number;
}> = ({ title, indicatorClass, textClass, children, defaultExpanded = false, isExpanded: controlledExpanded, onToggle, count }) => {
  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);
  const activeExpanded = controlledExpanded !== undefined ? controlledExpanded : internalExpanded;
  const handleToggle = onToggle || (() => setInternalExpanded(!activeExpanded));

  return (
    <section className="space-y-4">
      <button 
        onClick={handleToggle}
        className="w-full flex items-center justify-between px-1 py-1 hover:opacity-80 transition-opacity group text-left"
      >
        <div className="flex items-center gap-3">
          <div className={`w-1.5 h-4 rounded-full ${indicatorClass}`}></div>
          <h2 className={`text-[11px] font-black uppercase tracking-widest ${textClass}`}>{title}</h2>
          {count !== undefined && (
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800/80 text-slate-300 border border-slate-700/60 shadow-inner">
              {count}
            </span>
          )}
        </div>
        <div className="p-1.5 rounded-lg bg-white/5 group-hover:bg-white/10 transition-colors">
          <SYSTEM_ICONS.ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-300 ${activeExpanded ? 'rotate-180' : ''}`} />
        </div>
      </button>
      {activeExpanded && (
        <div className="grid grid-cols-1 gap-4 animate-in slide-in-from-top-2 duration-300">
          {children}
        </div>
      )}
    </section>
  );
};

const ThemesTab: React.FC<ThemesTabProps> = ({ lang, addLog, runSystemAction, themeId, setThemeId, editionId, winVersion, isExecuting, isHelpMode, onShowHelp, hasPowerShell }) => {
  const t = I18N[lang];
  const [saverType, setSaverType] = useState('none');
  const [saverTimeout, setSaverTimeout] = useState(10);
  const [saverSecure, setSaverSecure] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<Set<StateKey>>(new Set());
  
  const [states, setStates] = useState<Record<string, boolean>>({
    darkMode: true, taskbarLeft: false, classicMenu: false, fileExt: false, hiddenFiles: false, 
    bingSearch: false, thisPC: false, transparency: true, desktopIcons: false, widgets: false, 
    searchBox: false, chatIcon: false, taskView: false, mouseAccel: false, mouseSnap: false, 
    compactMode: false, clockSeconds: false, menuDelay: false, windowAnimation: true, 
    fullPath: false, smallTaskbar: false, searchHighlights: false, noShortcutSuffix: false, 
    hideRecommended: false, taskbarLabels: false, startupSound: false, lockSpotlight: false, tcpPing: false, separateWindows: false,
    sudoWin: false, recall: false, smartAppControl: false, taskbarEndTask: false, vbs: false,
    notificationsGlobal: true, hiddenNotificationTray: false, lockScreenNotifications: true, notificationSound: true, windowsTipNotifications: true, actionCenter: true, focusAssist: false
  });

  const [loading, setLoading] = useState<Record<string, boolean>>({});

  // Real-time Card Search & Category Filtering
  const isLight = THEMES[themeId]?.isLight;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    recommended: true,
    explorer: true,
    mouse: false,
    essentials: false,
    notifications: false,
    screensaver: false
  });

  const toggleSection = (key: string) => {
    setExpandedSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const expandAll = () => {
    setExpandedSections({
      recommended: true,
      explorer: true,
      mouse: true,
      essentials: true,
      notifications: true,
      screensaver: true
    });
  };

  const collapseAll = () => {
    setExpandedSections({
      recommended: false,
      explorer: false,
      mouse: false,
      essentials: false,
      notifications: false,
      screensaver: false
    });
  };

  const matchCard = useCallback((title: string, desc?: string, badge?: string) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      title.toLowerCase().includes(q) ||
      (desc ? desc.toLowerCase().includes(q) : false) ||
      (badge ? badge.toLowerCase().includes(q) : false)
    );
  }, [searchQuery]);

  const recommendedItems = useMemo(() => [
    { key: 'darkMode', title: t.themes.darkMode, desc: t.themes.darkModeDesc },
    { key: 'recall', title: t.themes.recall, desc: t.themes.recallDesc },
    { key: 'smartAppControl', title: t.themes.smartAppControl, desc: t.themes.smartAppControlDesc },
    { key: 'vbs', title: t.themes.vbs, desc: t.themes.vbsDesc },
    { key: 'hideRecommended', title: t.themes.hideRecommended, desc: t.themes.hideRecommendedDesc },
    { key: 'taskbarLabels', title: t.themes.taskbarLabels, desc: t.themes.taskbarLabelsDesc },
    { key: 'taskbarEndTask', title: t.themes.taskbarEndTask, desc: t.themes.taskbarEndTaskDesc },
    { key: 'sudoWin', title: t.themes.sudoWin, desc: t.themes.sudoWinDesc },
    { key: 'startupSound', title: t.themes.startupSound, desc: t.themes.startupSoundDesc },
    { key: 'bingSearch', title: t.themes.bingSearch, desc: t.themes.bingSearchDesc },
    { key: 'tcpPing', title: lang === 'KO' ? 'TCP 핑 최적화 (Nagle)' : 'TCP Ping Optimization', desc: lang === 'KO' ? '네트워크 응답 지연을 최소화합니다.' : 'Reduces network response delay.' },
    { key: 'energyRec', title: t.themes.energyRec, desc: t.themes.energyRecDesc, badge: '23H2+' }
  ], [lang, t]);

  const explorerItems = useMemo(() => [
    { key: 'fileExt', title: t.themes.fileExt, desc: t.themes.fileExtDesc },
    { key: 'hiddenFiles', title: t.themes.hiddenFiles, desc: t.themes.hiddenFilesDesc },
    { key: 'thisPC', title: t.themes.thisPC, desc: t.themes.thisPCDesc },
    { key: 'classicMenu', title: t.themes.classic, desc: t.themes.classicDesc },
    { key: 'taskbarLeft', title: t.themes.taskbar, desc: t.themes.taskbarDesc },
    { key: 'transparency', title: t.themes.transparency, desc: t.themes.transparencyDesc },
    { key: 'compactMode', title: t.themes.compactMode, desc: t.themes.compactModeDesc },
    { key: 'fullPath', title: t.themes.fullPath, desc: t.themes.fullPathDesc },
    { key: 'searchHighlights', title: t.themes.searchHighlights, desc: t.themes.searchHighlightsDesc }
  ], [t]);

  const mouseItems = useMemo(() => [
    { key: 'mouseAccel', title: t.themes.mouseAccel, desc: t.themes.mouseAccelDesc },
    { key: 'mouseSnap', title: t.themes.mouseSnap, desc: t.themes.mouseSnapDesc },
    { key: 'classicMouse', title: lang === 'KO' ? '레거시 마우스 설정' : 'LEGACY MOUSE', desc: 'Control Panel' },
    { key: 'modernMouse', title: lang === 'KO' ? '모던 포인터 설정' : 'MODERN POINTER', desc: 'Settings App' },
    { key: 'mouseCursorTest', title: lang === 'KO' ? '실시간 마우스 포인터 & 이벤트 테스터' : 'Mouse Pointer & Event Real-time Tester', desc: lang === 'KO' ? '클릭 감도 및 포인터 정밀도 테스트' : 'Click rate and pointer testing' }
  ], [lang, t]);

  const essentialsItems = useMemo(() => [
    { key: 'menuDelay', title: t.themes.menuDelay, desc: t.themes.menuDelayDesc },
    { key: 'windowAnimation', title: t.themes.windowAnimation, desc: t.themes.windowAnimationDesc },
    { key: 'clockSeconds', title: t.themes.clockSeconds, desc: t.themes.clockSecondsDesc },
    { key: 'smallTaskbar', title: t.themes.smallTaskbar, desc: `${t.themes.smallTaskbarDesc} ${lang === 'KO' ? '(일부 Win11 버전 미지원)' : '(Not supported on some Win11 builds)'}` },
    { key: 'separateWindows', title: t.themes.separateWindows, desc: t.themes.separateWindowsDesc },
    { key: 'noShortcutSuffix', title: t.themes.noShortcutSuffix, desc: t.themes.noShortcutSuffixDesc },
    { key: 'widgets', title: t.themes.widgets, desc: t.themes.widgetsDesc },
    { key: 'searchBox', title: t.themes.searchBox, desc: t.themes.searchBoxDesc },
    { key: 'chatIcon', title: t.themes.chatIcon, desc: t.themes.chatIconDesc },
    { key: 'taskView', title: t.themes.taskView, desc: t.themes.taskViewDesc },
    { key: 'lockSpotlight', title: t.themes.lockSpotlight, desc: t.themes.lockSpotlightDesc },
    { key: 'godMode', title: t.themes.godMode, desc: t.themes.godModeDesc, badge: 'ADMIN' }
  ], [lang, t]);

  const notificationMatches = useMemo(() => {
    return matchCard(
      lang === 'KO' ? 'Windows 알림 & 숨겨진 트레이 설정' : 'Windows Notifications & Hidden Tray Settings',
      lang === 'KO' ? '알림 배너, 소리, 잠금 화면 알림, 트레이 아이콘, 집중 지원, 바로 알림' : 'Notifications, sound, lock screen, system tray, focus assist'
    );
  }, [lang, matchCard]);

  const screensaverMatches = useMemo(() => {
    return matchCard(
      t.screensaver.title,
      lang === 'KO' ? '화면 보호기 종류, 대기 시간, 암호 보호 설정, scr 파일, 절전' : 'Screensaver type, timeout, password protect, scr file, sleep'
    );
  }, [lang, t, matchCard]);

  const matchedRecommended = useMemo(() => recommendedItems.filter(i => matchCard(i.title, i.desc, i.badge)), [recommendedItems, matchCard]);
  const matchedExplorer = useMemo(() => explorerItems.filter(i => matchCard(i.title, i.desc)), [explorerItems, matchCard]);
  const matchedMouse = useMemo(() => mouseItems.filter(i => matchCard(i.title, i.desc)), [mouseItems, matchCard]);
  const matchedEssentials = useMemo(() => essentialsItems.filter(i => matchCard(i.title, i.desc, i.badge)), [essentialsItems, matchCard]);

  const totalVisibleCount = useMemo(() => {
    let cnt = 0;
    if (selectedCategory === 'ALL' || selectedCategory === 'RECOMMENDED') cnt += matchedRecommended.length;
    if (selectedCategory === 'ALL' || selectedCategory === 'EXPLORER') cnt += matchedExplorer.length;
    if (selectedCategory === 'ALL' || selectedCategory === 'MOUSE') cnt += matchedMouse.length;
    if (selectedCategory === 'ALL' || selectedCategory === 'ESSENTIALS') cnt += matchedEssentials.length;
    if ((selectedCategory === 'ALL' || selectedCategory === 'NOTIFICATIONS') && notificationMatches) cnt += 1;
    if ((selectedCategory === 'ALL' || selectedCategory === 'SCREENSAVER') && screensaverMatches) cnt += 1;
    return cnt;
  }, [selectedCategory, matchedRecommended, matchedExplorer, matchedMouse, matchedEssentials, notificationMatches, screensaverMatches]);

  const themeCategories = useMemo(() => [
    { id: 'ALL', label: lang === 'KO' ? '전체' : 'All', count: recommendedItems.length + explorerItems.length + mouseItems.length + essentialsItems.length + 2 },
    { id: 'RECOMMENDED', label: lang === 'KO' ? '권장 설정' : 'Recommended', count: recommendedItems.length },
    { id: 'EXPLORER', label: lang === 'KO' ? '탐색기 & 작업표시줄' : 'Explorer & Taskbar', count: explorerItems.length },
    { id: 'MOUSE', label: lang === 'KO' ? '마우스 & 포인터' : 'Mouse & Pointer', count: mouseItems.length },
    { id: 'ESSENTIALS', label: lang === 'KO' ? '필수 최적화' : 'Essentials', count: essentialsItems.length },
    { id: 'NOTIFICATIONS', label: lang === 'KO' ? '알림 & 트레이' : 'Notifications', count: 1 },
    { id: 'SCREENSAVER', label: lang === 'KO' ? '화면 보호기' : 'Screensaver', count: 1 }
  ], [lang, recommendedItems, explorerItems, mouseItems, essentialsItems]);

  const syncSettings = useCallback(async () => {
    if (!systemApi) return;
    if (hasPowerShell === null || hasPowerShell === undefined) return;
    setIsSyncing(true);
    const psCmd = `
      $ErrorActionPreference = "SilentlyContinue";
      function Get-RegVal($path, $name, $def) {
          try {
            if (!(Test-Path $path)) { return $def }
            $val = Get-ItemPropertyValue -Path $path -Name $name -ErrorAction SilentlyContinue
            if ($null -eq $val) { return $def }
            return $val
          } catch { return $def }
      }
      $adv = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced"
      $search = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Search"
      $searchS = "HKCU:\Software\Microsoft\Windows\CurrentVersion\SearchSettings"
      $cabinet = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\CabinetState"
      $personal = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize"
      $ci = "HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy"
      $mouse = "HKCU:\Control Panel\Mouse"
      $desktop = "HKCU:\Control Panel\Desktop"
      $metrics = "HKCU:\Control Panel\Desktop\WindowMetrics"
      $polExpl = "HKLM:\SOFTWARE\Policies\Microsoft\Windows\Explorer"
      $polExplCU = "HKCU:\Software\Policies\Microsoft\Windows\Explorer"
      $bootAnim = "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Authentication\LogonUI\BootAnimation"
      $contentDM = "HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager"
      $sudo = "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Sudo"
      $ai = "HKLM:\SOFTWARE\Policies\Microsoft\Windows\WindowsAI"
      $pushNotif = "HKCU:\Software\Microsoft\Windows\CurrentVersion\PushNotifications"
      $polPushNotif = "HKCU:\Software\Policies\Microsoft\Windows\CurrentVersion\PushNotifications"
      $notifSettings = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Notifications\Settings"
      $expl = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer"
      $linkVal = Get-RegVal "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer" "link" @(30,0,0,0)
      $noSuffix = if($null -ne $linkVal -and $linkVal.Count -gt 0) { $linkVal[0] -eq 0 } else { $false }
      $mSpeed = Get-RegVal $mouse "MouseSpeed" "1"
      $tcpKeys = Get-ChildItem "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces"
      $isTcpOn = $false
      foreach($k in $tcpKeys){ $ack = Get-RegVal $k.PSPath "TcpAckFrequency" 0; if($ack -eq 1){ $isTcpOn = $true; break } }
      $res = @{
        states = @{
          darkMode = (Get-RegVal $personal "AppsUseLightTheme" 1 -eq 0);
          taskbarLeft = (Get-RegVal $adv "TaskbarAl" 1 -eq 0);
          classicMenu = (Test-Path "HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}");
          fileExt = (Get-RegVal $adv "HideFileExt" 1 -eq 0);
          hiddenFiles = (Get-RegVal $adv "Hidden" 2 -eq 1);
          bingSearch = (Get-RegVal $search "BingSearchEnabled" 1 -eq 0);
          thisPC = (Get-RegVal $adv "LaunchTo" 2 -eq 1);
          transparency = (Get-RegVal $personal "EnableTransparency" 1 -eq 1);
          widgets = (Get-RegVal $adv "TaskbarDa" 1 -eq 0);
          searchBox = (Get-RegVal $search "SearchboxTaskbarMode" 1 -eq 0);
          chatIcon = (Get-RegVal $adv "TaskbarMn" 1 -eq 0);
          taskView = (Get-RegVal $adv "ShowTaskViewButton" 1 -eq 0);
          mouseAccel = ($mSpeed -eq "0");
          mouseSnap = (Get-RegVal $mouse "SnapToDefaultButton" 0 -eq 1);
          compactMode = (Get-RegVal $adv "UseCompactMode" 0 -eq 1);
          clockSeconds = (Get-RegVal $adv "ShowSecondsInSystemClock" 0 -eq 1);
          menuDelay = (Get-RegVal $desktop "MenuShowDelay" "400" -eq "0");
          windowAnimation = (Get-RegVal $metrics "MinAnimate" "1" -ne "0");
          fullPath = (Get-RegVal $cabinet "FullPath" 0 -eq 1);
          smallTaskbar = (Get-RegVal $adv "TaskbarSi" 1 -eq 0);
          separateWindows = (Get-RegVal $adv "TabsInApps" 1 -eq 0);
          searchHighlights = (Get-RegVal $searchS "IsDynamicSearchBoxEnabled" 1 -eq 0);
          noShortcutSuffix = $noSuffix;
          hideRecommended = (Get-RegVal $polExpl "HideRecommendedSection" 0 -eq 1);
          taskbarLabels = (Get-RegVal $adv "TaskbarGlomLevel" 2 -eq 0);
          startupSound = (Get-RegVal $bootAnim "DisableStartupSound" 1 -eq 0);
          lockSpotlight = (Get-RegVal $contentDM "RotatingLockScreenEnabled" 1 -eq 0);
          tcpPing = $isTcpOn;
          smartAppControl = (Get-RegVal $ci "VerifiedAndReputablePolicyState" 0 -ne 0);
          sudoWin = (Get-RegVal $sudo "Enabled" 0 -eq 1);
          recall = (Get-RegVal $ai "DisableAIDataAnalysis" 0 -eq 1);
          taskbarEndTask = (Get-RegVal $adv "TaskbarEndTask" 0 -eq 1);
          vbs = ((bcdedit /enum | Select-String "hypervisorlaunchtype") -match "Off");
          notificationsGlobal = (Get-RegVal $pushNotif "ToastEnabled" 1 -ne 0) -and (Get-RegVal $polPushNotif "NoToastApplicationNotification" 0 -eq 0);
          hiddenNotificationTray = ((Get-RegVal $expl "EnableAutoTray" 1 -eq 0) -or (Get-RegVal "HKCU:\Software\Microsoft\Windows\CurrentVersion\Policies\Explorer" "NoAutoTray" 0 -eq 1));
          lockScreenNotifications = (Get-RegVal $notifSettings "NOC_GLOBAL_SETTING_ALLOW_TOASTS_ABOVE_LOCK" 1 -ne 0);
          notificationSound = (Get-RegVal $notifSettings "NOC_GLOBAL_SETTING_ALLOW_CRITICAL_TOASTS_SOUND" 1 -ne 0);
          windowsTipNotifications = (Get-RegVal $contentDM "SubscribedContent-338389Enabled" 1 -ne 0);
          actionCenter = (Get-RegVal $polExplCU "DisableNotificationCenter" 0 -eq 0);
          focusAssist = (Get-RegVal $notifSettings "NOC_GLOBAL_SETTING_ALLOW_NOTIFICATION_IN_FOCUS_ASSIST" 1 -eq 0);
        };
        screensaver = @{
          active = (Get-RegVal $desktop "ScreenSaveActive" "0" -eq "1");
          timeout = [int]((Get-RegVal $desktop "ScreenSaveTimeOut" "600") / 60);
          secure = (Get-RegVal $desktop "ScreenSaverIsSecure" "0" -eq "1");
          exe = (Get-RegVal $desktop "SCRNSAVE.EXE" "");
        }
      }
      $res | ConvertTo-Json -Depth 3
    `.trim();
    try {
      if (runSystemAction) {
        const res = await runSystemAction('theme-sync-settings', { cmd: { ps: psCmd, cmd: psCmd } }, 'THEME_SYNC_SETTINGS', true);
        if (res && res.success && res.output) {
          const output = res.output.trim();
          const jsonStart = output.indexOf('{');
          const jsonEnd = output.lastIndexOf('}');
          if (jsonStart !== -1 && jsonEnd !== -1) {
              const data = JSON.parse(output.substring(jsonStart, jsonEnd + 1));
              if (data.states) {
                setStates(prev => {
                  const next = { ...prev };
                  for (const [k, v] of Object.entries(data.states)) {
                    if (typeof v === 'boolean') {
                      next[k] = v;
                    }
                  }
                  return next;
                });
              }
              if (data.screensaver) {
                  const ss = data.screensaver;
                  setSaverTimeout(ss.timeout || 10);
                  setSaverSecure(!!ss.secure);
                  if (ss.active && ss.exe) {
                      const found = Object.entries(SCREENSAVER_PATHS).find(([k, v]) => v && ss.exe && v.toLowerCase() === ss.exe.toLowerCase());
                      setSaverType(found ? found[0] : 'none');
                  } else setSaverType('none');
              }
          }
        }
      }
    } catch (e) {
      if (e instanceof Error && !e.message.includes("Mock response") && !e.message.includes("Action executed via fallback")) {
        console.error("Failed to sync theme settings:", e);
        addLog?.(lang === 'KO' ? "테마 설정을 동기화하는 데 실패했습니다." : "Failed to sync theme settings.", 'error');
      }
    }
    setIsSyncing(false);
  }, [hasPowerShell, runSystemAction, addLog, lang]);

  useEffect(() => { syncSettings(); }, [syncSettings]);

  const handleSystemToggle = async (id: StateKey, forcedOn?: boolean) => {
    setLoading(prev => ({ ...prev, [id]: true }));
    const targetOn = forcedOn !== undefined ? forcedOn : !states[id];
    const prevOn = states[id];

    // Optimistic UI reflection so toggle immediately reflects in UI
    setStates(prev => ({ ...prev, [id]: targetOn }));

    try {
      if (runSystemAction) {
        const res = await runSystemAction('theme-toggle', { id, newState: targetOn }, `TOGGLE_${id.toUpperCase()}_${targetOn ? 'ON' : 'OFF'}`);
        if (res && res.success) {
            await syncSettings();
        } else {
            setStates(prev => ({ ...prev, [id]: prevOn }));
            if (res?.error) {
              addLog?.(lang === 'KO' ? `${id} 변경 실패: ${res.error}` : `Failed to update ${id}: ${res.error}`, 'error');
            }
        }
      } else {
        addLog?.(lang === 'KO' ? `${id} 설정이 변경되었습니다.` : `${id} state updated.`, 'info');
      }
    } catch (err: any) {
      console.error(`Error toggling theme state ${id}:`, err);
      setStates(prev => ({ ...prev, [id]: prevOn }));
      addLog?.(lang === 'KO' ? `${id} 오류: ${err?.message || err}` : `Error toggling ${id}: ${err?.message || err}`, 'error');
    } finally {
      setLoading(prev => ({ ...prev, [id]: false }));
    }
  };

  const handleNotificationBatchApply = async (keysWithState: { key: StateKey; state: boolean }[]) => {
    setStates(prev => {
      const next = { ...prev };
      keysWithState.forEach(item => { next[item.key] = item.state; });
      return next;
    });

    try {
      if (runSystemAction) {
        for (const item of keysWithState) {
          await runSystemAction('theme-toggle', { id: item.key, newState: item.state }, `TOGGLE_${item.key.toUpperCase()}_${item.state ? 'ON' : 'OFF'}`, true);
        }
        await syncSettings();
      }
    } catch (e) {
      console.error("Failed notification batch apply:", e);
      await syncSettings();
    }
  };

  const handleSelectionToggle = (id: StateKey) => {
    if (!isBatchMode) return;
    const next = new Set(selectedKeys);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedKeys(next);
  };

  const handleApplyBatch = async (mode: 'on' | 'off') => {
    if (selectedKeys.size === 0) return;
    setIsSyncing(true);
    
    // Set loading state for all selected keys
    const newLoading = { ...loading };
    selectedKeys.forEach(key => newLoading[key] = true);
    setLoading(newLoading);
    
    if (runSystemAction) {
      const res = await runSystemAction('theme-batch-toggle', { keys: Array.from(selectedKeys), mode }, `BATCH_TOGGLE_${mode.toUpperCase()}`);
      if (res && res.success) {
        setSelectedKeys(new Set());
        setIsBatchMode(false);
        await syncSettings();
      }
    } else {
      const updatedStates = { ...states };
      selectedKeys.forEach(k => { updatedStates[k] = (mode === 'on'); });
      setStates(updatedStates);
      setSelectedKeys(new Set());
      setIsBatchMode(false);
    }
    
    // Clear loading state for all selected keys
    const clearedLoading = { ...loading };
    selectedKeys.forEach(key => clearedLoading[key] = false);
    setLoading(clearedLoading);
    setIsSyncing(false);
  };

  const selectAll = () => {
    setSelectedKeys(new Set(Object.keys(THEME_COMMANDS) as StateKey[]));
  };

  const handleApplySaver = async () => {
    const active = saverType === 'none' ? '0' : '1';
    const timeout = saverTimeout * 60;
    const secure = saverSecure ? '1' : '0';
    const scrPath = SCREENSAVER_PATHS[saverType];
    const cmds = [
      `Set-ItemProperty -Path "HKCU:\\Control Panel\\Desktop" -Name ScreenSaveActive -Value "${active}" -Force`,
      `Set-ItemProperty -Path "HKCU:\\Control Panel\\Desktop" -Name ScreenSaveTimeOut -Value "${timeout}" -Force`,
      `Set-ItemProperty -Path "HKCU:\\Control Panel\\Desktop" -Name ScreenSaverIsSecure -Value "${secure}" -Force`
    ];
    if (saverType !== 'none' && scrPath) cmds.push(`Set-ItemProperty -Path "HKCU:\\Control Panel\\Desktop" -Name "SCRNSAVE.EXE" -Value "${scrPath}" -Force`);
    else cmds.push(`Remove-ItemProperty -Path "HKCU:\\Control Panel\\Desktop" -Name "SCRNSAVE.EXE" -ErrorAction SilentlyContinue`);
    
    const spiCmd = `
      $code = '[DllImport("user32.dll", SetLastError = true)] public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, IntPtr pvParam, uint fWinIni);'
      $spi = Add-Type -MemberDefinition $code -Name "SPI" -Namespace "WinAPI" -PassThru
      $spi::SystemParametersInfo(0x0011, ${active}, [IntPtr]::Zero, 3) | Out-Null
      $spi::SystemParametersInfo(0x000F, ${timeout}, [IntPtr]::Zero, 3) | Out-Null
      $spi::SystemParametersInfo(0x0077, ${secure}, [IntPtr]::Zero, 3) | Out-Null
    `.trim().replace(/\n/g, '; ');
    cmds.push(spiCmd);
    cmds.push(THEME_REFRESH_CMD);
    
    if (runSystemAction) {
      await runSystemAction('theme-apply-saver', { cmd: { ps: cmds.join('; '), cmd: cmds.join('; ') } }, 'THEME_APPLY_SAVER');
      syncSettings();
    }
  };

  const handleSaveBat = async () => {
    if (!systemApi) return;
    const active = saverType === 'none' ? '0' : '1';
    const timeout = saverTimeout * 60;
    const secure = saverSecure ? '1' : '0';
    const scrPath = SCREENSAVER_PATHS[saverType];
    
    let batContent = `@echo off\n`;
    batContent += `chcp 65001 >nul\n`;
    batContent += `echo. \n`;
    batContent += `echo [AHBIYOUT Helper - ${lang === 'KO' ? '화면 보호기 설정' : 'Screensaver Setup'}]\n`;
    batContent += `echo. \n`;
    
    batContent += `reg add "HKCU\\Control Panel\\Desktop" /v ScreenSaveActive /t REG_SZ /d "${active}" /f >nul\n`;
    batContent += `echo. \n`;
    
    batContent += `reg add "HKCU\\Control Panel\\Desktop" /v ScreenSaveTimeOut /t REG_SZ /d "${timeout}" /f >nul\n`;
    batContent += `echo. \n`;
    
    batContent += `reg add "HKCU\\Control Panel\\Desktop" /v ScreenSaverIsSecure /t REG_SZ /d "${secure}" /f >nul\n`;
    batContent += `echo. \n`;
    
    if (saverType !== 'none' && scrPath) {
      batContent += `reg add "HKCU\\Control Panel\\Desktop" /v SCRNSAVE.EXE /t REG_SZ /d "${scrPath}" /f >nul\n`;
    } else {
      batContent += `reg delete "HKCU\\Control Panel\\Desktop" /v SCRNSAVE.EXE /f 2>nul\n`;
    }
    batContent += `echo. \n`;
    
    const psCmd = `powershell -Command "$code = '[DllImport(\\"user32.dll\\", SetLastError = true)] public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, IntPtr pvParam, uint fWinIni);'; $spi = Add-Type -MemberDefinition $code -Name \\"SPI\\" -Namespace \\"WinAPI\\" -PassThru; $spi::SystemParametersInfo(0x0011, ${active}, [IntPtr]::Zero, 3) | Out-Null; $spi::SystemParametersInfo(0x000F, ${timeout}, [IntPtr]::Zero, 3) | Out-Null; $spi::SystemParametersInfo(0x0077, ${secure}, [IntPtr]::Zero, 3) | Out-Null;"`;
    batContent += `${psCmd}\n`;
    batContent += `echo. \n`;
    
    batContent += `echo ${lang === 'KO' ? '화면 보호기 설정이 성공적으로 적용되었습니다.' : 'Screensaver settings applied successfully.'}\n`;
    batContent += `echo. \n`;
    batContent += `pause\n`;
    
    const res = await systemApi.saveFile({ filename: `Screensaver_${saverType}.bat`, content: batContent, folder: 'documents' });
    if (res.success) {
      await WinpeDialog.alert(lang === 'KO' ? `파일 저장됨: ${res.path}` : `File saved: ${res.path}`);
      if (res.path && runSystemAction) {
        const lastSlashIndex = Math.max(res.path.lastIndexOf('\\'), res.path.lastIndexOf('/'));
        if (lastSlashIndex !== -1) {
          const folderPath = res.path.substring(0, lastSlashIndex);
          await runSystemAction('open-log-folder', { safeLogPath: folderPath }, lang === 'KO' ? '빌드 폴더 열기' : 'Open Build Folder');
        }
      }
    }
  };

  const THEME_CARD_LABELS: Record<string, { onKO: string; offKO: string; onEN: string; offEN: string }> = {
    darkMode: { onKO: '다크모드 (ON)', offKO: '라이트모드 (OFF)', onEN: 'DARK (ON)', offEN: 'LIGHT (OFF)' },
    recall: { onKO: 'Recall 차단 (ON)', offKO: 'Recall 허용 (OFF)', onEN: 'BLOCKED (ON)', offEN: 'ALLOWED (OFF)' },
    smartAppControl: { onKO: '보안 활성 (ON)', offKO: '보안 비활성 (OFF)', onEN: 'ENABLED (ON)', offEN: 'DISABLED (OFF)' },
    vbs: { onKO: 'VBS 끔 (ON)', offKO: 'VBS 켬 (OFF)', onEN: 'DISABLED (ON)', offEN: 'ENABLED (OFF)' },
    hideRecommended: { onKO: '추천 제거 (ON)', offKO: '추천 표시 (OFF)', onEN: 'CLEARED (ON)', offEN: 'SHOWN (OFF)' },
    taskbarLabels: { onKO: '제목 표시 (ON)', offKO: '아이콘 결합 (OFF)', onEN: 'SHOW TITLES (ON)', offEN: 'COMBINED (OFF)' },
    taskbarEndTask: { onKO: '작업종료 켬 (ON)', offKO: '기본값 (OFF)', onEN: 'ENABLED (ON)', offEN: 'DISABLED (OFF)' },
    sudoWin: { onKO: 'Sudo 활성 (ON)', offKO: 'Sudo 비활성 (OFF)', onEN: 'ENABLED (ON)', offEN: 'DISABLED (OFF)' },
    startupSound: { onKO: '사운드 재생 (ON)', offKO: '사운드 끔 (OFF)', onEN: 'PLAY (ON)', offEN: 'MUTED (OFF)' },
    bingSearch: { onKO: '웹검색 차단 (ON)', offKO: '웹검색 허용 (OFF)', onEN: 'BLOCKED (ON)', offEN: 'ALLOWED (OFF)' },
    tcpPing: { onKO: '핑 최적화 (ON)', offKO: '기본값 (OFF)', onEN: 'OPTIMIZED (ON)', offEN: 'DEFAULT (OFF)' },
    fileExt: { onKO: '확장명 표시 (ON)', offKO: '확장명 숨김 (OFF)', onEN: 'VISIBLE (ON)', offEN: 'HIDDEN (OFF)' },
    hiddenFiles: { onKO: '숨김파일 표시 (ON)', offKO: '숨김파일 보호 (OFF)', onEN: 'VISIBLE (ON)', offEN: 'HIDDEN (OFF)' },
    thisPC: { onKO: '내 PC 시작 (ON)', offKO: '홈 시작 (OFF)', onEN: 'THIS PC (ON)', offEN: 'HOME (OFF)' },
    classicMenu: { onKO: 'Win10 클래식 (ON)', offKO: 'Win11 모던 (OFF)', onEN: 'CLASSIC (ON)', offEN: 'MODERN (OFF)' },
    taskbarLeft: { onKO: '왼쪽 정렬 (ON)', offKO: '가운데 정렬 (OFF)', onEN: 'LEFT (ON)', offEN: 'CENTER (OFF)' },
    transparency: { onKO: '투명도 끔 (ON)', offKO: '투명도 켬 (OFF)', onEN: 'OPAQUE (ON)', offEN: 'TRANSPARENT (OFF)' },
    compactMode: { onKO: '좁은 간격 (ON)', offKO: '기본 간격 (OFF)', onEN: 'COMPACT (ON)', offEN: 'NORMAL (OFF)' },
    fullPath: { onKO: '전체경로 표시 (ON)', offKO: '폴더명만 (OFF)', onEN: 'FULL PATH (ON)', offEN: 'DEFAULT (OFF)' },
    searchHighlights: { onKO: '아이콘 제거 (ON)', offKO: '아이콘 표시 (OFF)', onEN: 'REMOVED (ON)', offEN: 'SHOWN (OFF)' },
    mouseAccel: { onKO: '가속 끔/원시 (ON)', offKO: '가속 켬 (OFF)', onEN: 'RAW INPUT (ON)', offEN: 'ACCEL ON (OFF)' },
    mouseSnap: { onKO: '자동 이동 (ON)', offKO: '수동 이동 (OFF)', onEN: 'ENABLED (ON)', offEN: 'DISABLED (OFF)' },
    menuDelay: { onKO: '즉시 팝업 (ON)', offKO: '기본 딜레이 (OFF)', onEN: 'FAST (ON)', offEN: 'DEFAULT (OFF)' },
    windowAnimation: { onKO: '애니메이션 끔 (ON)', offKO: '애니메이션 켬 (OFF)', onEN: 'OFF (ON)', offEN: 'ON (OFF)' },
    clockSeconds: { onKO: '초 표시 (ON)', offKO: '초 숨김 (OFF)', onEN: 'VISIBLE (ON)', offEN: 'HIDDEN (OFF)' },
    smallTaskbar: { onKO: '작은 크기 (ON)', offKO: '일반 크기 (OFF)', onEN: 'SMALL (ON)', offEN: 'NORMAL (OFF)' },
    separateWindows: { onKO: '창 분리 (ON)', offKO: '탭 병합 (OFF)', onEN: 'SEPARATE (ON)', offEN: 'TABS (OFF)' },
    noShortcutSuffix: { onKO: '문구 차단 (ON)', offKO: '문구 추가 (OFF)', onEN: 'BLOCKED (ON)', offEN: 'ALLOWED (OFF)' },
    widgets: { onKO: '위젯 숨김 (ON)', offKO: '위젯 표시 (OFF)', onEN: 'HIDDEN (ON)', offEN: 'SHOWN (OFF)' },
    searchBox: { onKO: '검색창 숨김 (ON)', offKO: '검색창 표시 (OFF)', onEN: 'HIDDEN (ON)', offEN: 'SHOWN (OFF)' },
    chatIcon: { onKO: '채팅 숨김 (ON)', offKO: '채팅 표시 (OFF)', onEN: 'HIDDEN (ON)', offEN: 'SHOWN (OFF)' },
    taskView: { onKO: '작업보기 숨김 (ON)', offKO: '작업보기 표시 (OFF)', onEN: 'HIDDEN (ON)', offEN: 'SHOWN (OFF)' },
    lockSpotlight: { onKO: '광고 차단 (ON)', offKO: '광고 허용 (OFF)', onEN: 'BLOCKED (ON)', offEN: 'ALLOWED (OFF)' },
  };

  const renderToggleCard = (key: StateKey, icon: React.ReactNode, title: string, desc: string) => {
    const config = THEME_COMMANDS[key] as any;
    const badge = config?.minVer ? `${config.minVer}+` : config?.reboot ? "REBOOT" : config?.restartExplorer ? "EXPLORER" : undefined;
    if (!matchCard(title, desc, badge)) {
      return null;
    }
    const labels = THEME_CARD_LABELS[key];
    const onLabel = labels ? (lang === 'KO' ? labels.onKO : labels.onEN) : (lang === 'KO' ? '적용 (ON)' : 'ENABLED (ON)');
    const offLabel = labels ? (lang === 'KO' ? labels.offKO : labels.offEN) : (lang === 'KO' ? '해제 (OFF)' : 'DISABLED (OFF)');

    return (
      <ToggleCard 
        key={key}
        icon={icon} 
        title={title} 
        description={desc} 
        isOn={states[key]} 
        onLabel={onLabel}
        offLabel={offLabel}
        onToggle={(val) => handleSystemToggle(key, val)} 
        isLoading={loading[key] || isExecuting}
        isSelected={selectedKeys.has(key)}
        onClick={isBatchMode ? () => handleSelectionToggle(key) : undefined}
        badge={badge}
        isHelpMode={isHelpMode}
        onShowHelp={onShowHelp}
        helpKey={key}
      />
    );
  };

  return (
    <div className="space-y-12 animate-in slide-in-from-bottom-4 duration-500">
      {/* Real-time Card Search & Category Filter Toolbar */}
      <div className={`p-4 md:p-5 rounded-2xl border space-y-4 shadow-xl ${isLight ? 'bg-slate-50/90 border-slate-200' : 'bg-slate-950/50 border-white/10'}`}>
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <SYSTEM_ICONS.Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'KO' ? '개인설정 & 테마 카드 검색 (예: 다크모드, 작업표시줄, 마우스, 탐색기, 알림, sudo, ping)...' : 'Search theme cards (e.g., dark mode, taskbar, mouse, explorer, notifications, sudo, ping)...'}
              className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-xs md:text-sm font-medium outline-none transition-all ${
                isLight
                  ? 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 shadow-sm'
                  : 'bg-black/50 border-white/10 text-white placeholder:text-slate-500 focus:border-indigo-500'
              }`}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 rounded-md transition-colors"
                title={lang === 'KO' ? '검색어 지우기' : 'Clear search'}
              >
                <SYSTEM_ICONS.Close className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Controls: Match Count, Expand/Collapse */}
          <div className="flex items-center gap-2 self-end md:self-auto">
            <span className={`text-xs font-mono px-3 py-1.5 rounded-xl border ${
              isLight ? 'bg-white border-slate-200 text-slate-700' : 'bg-white/5 border-white/10 text-slate-300'
            }`}>
              {lang === 'KO' ? `${totalVisibleCount}개 항목 발견` : `${totalVisibleCount} items found`}
            </span>
            <button
              type="button"
              onClick={expandAll}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                isLight ? 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700' : 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-300'
              }`}
            >
              {lang === 'KO' ? '모두 펼치기' : 'Expand All'}
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
                isLight ? 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700' : 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-300'
              }`}
            >
              {lang === 'KO' ? '모두 접기' : 'Collapse All'}
            </button>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {themeCategories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                selectedCategory === cat.id
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                  : isLight
                  ? 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  : 'bg-white/5 border border-white/5 text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{cat.label}</span>
              <span className="ml-1.5 text-[10px] opacity-75 font-mono">({cat.count})</span>
            </button>
          ))}
        </div>
      </div>

      {totalVisibleCount === 0 && searchQuery.trim() && (
        <div className="py-12 px-4 text-center rounded-3xl border border-dashed border-slate-700/50 bg-slate-900/20 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 mx-auto flex items-center justify-center">
            <SYSTEM_ICONS.Search className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-300">
              {lang === 'KO' ? `"${searchQuery}"에 일치하는 설정 카드가 없습니다.` : `No settings cards found matching "${searchQuery}".`}
            </h3>
            <p className="text-xs text-slate-500">
              {lang === 'KO' ? '다른 검색어를 입력하거나 카테고리 필터를 전체로 변경해 보세요.' : 'Try another search term or switch category filter to All.'}
            </p>
          </div>
          <button
            onClick={() => { setSearchQuery(''); setSelectedCategory('ALL'); }}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-all shadow-lg active:scale-95"
          >
            {lang === 'KO' ? '검색 필터 초기화' : 'Reset Filters'}
          </button>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-1">
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-4 bg-blue-500 rounded-full"></div>
          <h2 className={`text-[11px] font-black uppercase tracking-widest ${isLight ? 'text-slate-800' : 'text-white'}`}>{t.tabs.themes}</h2>
        </div>
        
        <div className="flex items-center gap-2">
          <div className="hidden lg:flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/5 rounded-xl">
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
              {editionId} {winVersion}
            </span>
          </div>

          {!isBatchMode ? (
            <button 
              onClick={() => { setIsBatchMode(true); setSelectedKeys(new Set()); }}
              className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-white/5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all"
            >
              <SYSTEM_ICONS.Bolt className="w-3.5 h-3.5" />
              {lang === 'KO' ? '배치 선택 모드' : 'BATCH SELECTION'}
            </button>
          ) : (
            <div className="flex gap-2 animate-in slide-in-from-right-2">
               <button onClick={selectAll} className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white text-[9px] font-black uppercase rounded-xl border border-white/10">{lang === 'KO' ? '전체 선택' : 'SELECT ALL'}</button>
               <button onClick={() => setSelectedKeys(new Set())} className="px-3 py-2 bg-white/10 hover:bg-white/20 text-slate-400 text-[9px] font-black uppercase rounded-xl border border-white/10">{lang === 'KO' ? '해제' : 'CLEAR'}</button>
               <button onClick={() => setIsBatchMode(false)} className="px-3 py-2 bg-rose-600 hover:bg-rose-500 text-white text-[9px] font-black uppercase rounded-xl shadow-lg">{lang === 'KO' ? '종료' : 'EXIT'}</button>
            </div>
          )}

          <button 
            onClick={syncSettings} 
            disabled={isSyncing} 
            className={`
              flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all relative overflow-hidden
              ${isSyncing 
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' 
                : 'bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white'
              }
            `}
          >
            {isSyncing && (
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full animate-shimmer pointer-events-none" />
            )}
            <SYSTEM_ICONS.Refresh className={`w-3.5 h-3.5 relative z-10 ${isSyncing ? 'animate-spin' : ''}`} />
            <span className="relative z-10">{lang === 'KO' ? (isSyncing ? '동기화 중...' : '동기화') : (isSyncing ? 'SYNCING...' : 'SYNC')}</span>
          </button>
        </div>
      </div>

      {isBatchMode && (
        <div className="sticky top-2 z-[150] mx-1 p-5 bg-indigo-600 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-indigo-400/30 flex flex-col md:flex-row items-center justify-between gap-4 animate-in zoom-in-95 duration-300">
          <div className="flex items-center gap-4">
            <div className="p-2.5 bg-white/20 rounded-xl"><SYSTEM_ICONS.Bolt className="w-6 h-6 text-white animate-pulse" /></div>
            <div>
              <span className="text-white font-black text-sm uppercase tracking-tighter">
                {selectedKeys.size > 0 
                  ? (lang === 'KO' ? `${selectedKeys.size}개 항목 선택됨` : `${selectedKeys.size} Items Selected`)
                  : (lang === 'KO' ? '항목을 클릭하여 선택하세요' : 'Click items to select')}
              </span>
              <p className="text-[10px] text-indigo-100 font-bold opacity-80 uppercase tracking-widest">
                {lang === 'KO' ? '일괄 적용(ON) 또는 일괄 해제(OFF)를 선택하세요.' : 'Choose Batch Apply (ON) or Batch Disable (OFF).'}
              </p>
            </div>
          </div>
          <div className="flex gap-2 w-full md:w-auto">
            <button 
              onClick={() => handleApplyBatch('on')} 
              disabled={selectedKeys.size === 0}
              className="flex-1 md:flex-none px-8 py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed text-white text-[10px] font-black uppercase rounded-xl shadow-xl transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <SYSTEM_ICONS.Success className="w-4 h-4" /> {lang === 'KO' ? '일괄 적용 (ON)' : 'BATCH APPLY (ON)'}
            </button>
            <button 
              onClick={() => handleApplyBatch('off')} 
              disabled={selectedKeys.size === 0}
              className="flex-1 md:flex-none px-8 py-3 bg-rose-500 hover:bg-rose-400 disabled:opacity-50 disabled:cursor-not-allowed text-white text-[10px] font-black uppercase rounded-xl shadow-xl transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <SYSTEM_ICONS.Close className="w-4 h-4" /> {lang === 'KO' ? '일괄 해제 (OFF)' : 'BATCH DISABLE (OFF)'}
            </button>
          </div>
        </div>
      )}

      {/* Themes & Customization Policy Direction Minimal Indicator */}
      <div 
        data-tooltip-title={lang === 'KO' ? '토글 동작 원칙' : 'Toggle Standard Rules'}
        data-tooltip-desc={lang === 'KO' ? '오른쪽(ON) = 활성화 및 최적화 적용, 왼쪽(OFF) = 윈도우 기본값 복구 및 해제로 일관되게 작동합니다.' : 'Right (ON) = Enable & Apply optimization, Left (OFF) = Revert to OS default & Disable.'}
        className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-900/60 border border-indigo-500/20 text-xs shadow-sm cursor-help"
      >
        <div className="flex items-center gap-2">
          <span className="text-xs">💡</span>
          <span className="text-[11px] font-bold text-indigo-300">
            {lang === 'KO' ? '토글 규칙' : 'Toggle Rules'}
          </span>
          <span className="text-[10px] text-slate-500 font-mono hidden sm:inline">
            (호버 시 상세 툴팁)
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[9.5px] font-bold">
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            {lang === 'KO' ? '오른쪽 ➔ [ 적용 (ON) ]' : 'RIGHT ➔ [ ON ]'}
          </span>
          <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
            {lang === 'KO' ? '왼쪽 ➔ [ 기본값 (OFF) ]' : 'LEFT ➔ [ OFF ]'}
          </span>
        </div>
      </div>

      {/* Windows Notifications & Hidden Tray Settings Card */}
      {(selectedCategory === 'ALL' || selectedCategory === 'NOTIFICATIONS') && notificationMatches && (
        <NotificationSettingsCard
          lang={lang}
          states={states}
          loading={loading}
          isExecuting={isExecuting}
          isHelpMode={isHelpMode}
          onShowHelp={onShowHelp}
          onToggle={handleSystemToggle}
          onBatchApply={handleNotificationBatchApply}
          runSystemAction={runSystemAction}
          addLog={addLog}
          syncSettings={syncSettings}
        />
      )}

      {/* Recommended Section */}
      {(selectedCategory === 'ALL' || selectedCategory === 'RECOMMENDED') && matchedRecommended.length > 0 && (
        <AccordionSection 
          title={t.themes.recommendedTitle} 
          indicatorClass="bg-cyan-400 animate-pulse" 
          textClass="text-cyan-400"
          count={matchedRecommended.length}
          isExpanded={searchQuery.trim() ? true : expandedSections.recommended}
          onToggle={() => toggleSection('recommended')}
        >
          {renderToggleCard('darkMode', <SYSTEM_ICONS.Bolt />, t.themes.darkMode, t.themes.darkModeDesc)}
          {renderToggleCard('recall', <SYSTEM_ICONS.Shield />, t.themes.recall, t.themes.recallDesc)}
          {renderToggleCard('smartAppControl', <SYSTEM_ICONS.Shield />, t.themes.smartAppControl, t.themes.smartAppControlDesc)}
          {renderToggleCard('vbs', <SYSTEM_ICONS.Shield />, t.themes.vbs, t.themes.vbsDesc)}
          {renderToggleCard('hideRecommended', <SYSTEM_ICONS.Monitor />, t.themes.hideRecommended, t.themes.hideRecommendedDesc)}
          {renderToggleCard('taskbarLabels', <SYSTEM_ICONS.Monitor />, t.themes.taskbarLabels, t.themes.taskbarLabelsDesc)}
          {renderToggleCard('taskbarEndTask', <SYSTEM_ICONS.Bolt />, t.themes.taskbarEndTask, t.themes.taskbarEndTaskDesc)}
          {renderToggleCard('sudoWin', <SYSTEM_ICONS.Lock />, t.themes.sudoWin, t.themes.sudoWinDesc)}
          {renderToggleCard('startupSound', <SYSTEM_ICONS.Signal />, t.themes.startupSound, t.themes.startupSoundDesc)}
          {renderToggleCard('bingSearch', <SYSTEM_ICONS.Bolt />, t.themes.bingSearch, t.themes.bingSearchDesc)}
          {renderToggleCard('tcpPing', <SYSTEM_ICONS.Signal />, lang === 'KO' ? 'TCP 핑 최적화 (Nagle)' : 'TCP Ping Optimization', lang === 'KO' ? '네트워크 응답 지연을 최소화합니다.' : 'Reduces network response delay.')}
          {matchCard(t.themes.energyRec, t.themes.energyRecDesc, "23H2+") && (
            <ActionCard icon={<SYSTEM_ICONS.Bolt />} title={t.themes.energyRec} description={t.themes.energyRecDesc} colorClass="emerald" badge="23H2+" onClick={() => runSystemAction('open-energy-rec', undefined, 'Opening Energy Recommendations')} isLoading={isExecuting} isHelpMode={isHelpMode} onShowHelp={onShowHelp} helpKey="energyRec" />
          )}
        </AccordionSection>
      )}

      {/* Explorer & Layout Section */}
      {(selectedCategory === 'ALL' || selectedCategory === 'EXPLORER') && matchedExplorer.length > 0 && (
        <AccordionSection 
          title={t.themes.explorerTitle} 
          indicatorClass="bg-emerald-500" 
          textClass="text-emerald-500"
          count={matchedExplorer.length}
          isExpanded={searchQuery.trim() ? true : expandedSections.explorer}
          onToggle={() => toggleSection('explorer')}
        >
          {renderToggleCard('fileExt', <SYSTEM_ICONS.FolderOpen />, t.themes.fileExt, t.themes.fileExtDesc)}
          {renderToggleCard('hiddenFiles', <SYSTEM_ICONS.FolderOpen />, t.themes.hiddenFiles, t.themes.hiddenFilesDesc)}
          {renderToggleCard('thisPC', <SYSTEM_ICONS.Monitor />, t.themes.thisPC, t.themes.thisPCDesc)}
          {renderToggleCard('classicMenu', <SYSTEM_ICONS.Monitor />, t.themes.classic, t.themes.classicDesc)}
          {renderToggleCard('taskbarLeft', <SYSTEM_ICONS.Monitor />, t.themes.taskbar, t.themes.taskbarDesc)}
          {renderToggleCard('transparency', <SYSTEM_ICONS.Bolt />, t.themes.transparency, t.themes.transparencyDesc)}
          {renderToggleCard('compactMode', <SYSTEM_ICONS.FolderOpen />, t.themes.compactMode, t.themes.compactModeDesc)}
          {renderToggleCard('fullPath', <SYSTEM_ICONS.FolderOpen />, t.themes.fullPath, t.themes.fullPathDesc)}
          {renderToggleCard('searchHighlights', <SYSTEM_ICONS.Bolt />, t.themes.searchHighlights, t.themes.searchHighlightsDesc)}
        </AccordionSection>
      )}

      {/* Mouse & Inputs Section */}
      {(selectedCategory === 'ALL' || selectedCategory === 'MOUSE') && matchedMouse.length > 0 && (
        <AccordionSection 
          title={t.themes.mouseTitle} 
          indicatorClass="bg-orange-500" 
          textClass="text-orange-500"
          count={matchedMouse.length}
          isExpanded={searchQuery.trim() ? true : expandedSections.mouse}
          onToggle={() => toggleSection('mouse')}
        >
          {renderToggleCard('mouseAccel', <SYSTEM_ICONS.Bolt />, t.themes.mouseAccel, t.themes.mouseAccelDesc)}
          {renderToggleCard('mouseSnap', <SYSTEM_ICONS.Bolt />, t.themes.mouseSnap, t.themes.mouseSnapDesc)}
          {(matchCard(lang === 'KO' ? '레거시 마우스 설정' : 'LEGACY MOUSE', 'Control Panel') || matchCard(lang === 'KO' ? '모던 포인터 설정' : 'MODERN POINTER', 'Settings App')) && (
            <div className="grid grid-cols-1 gap-2">
              {matchCard(lang === 'KO' ? '레거시 마우스 설정' : 'LEGACY MOUSE', 'Control Panel') && (
                <button onClick={() => runSystemAction('open-classic-mouse', undefined, 'Opening Classic Mouse Settings')} className="flex items-center justify-between p-4 bg-slate-800/40 border border-slate-700 rounded-xl hover:bg-orange-500/10 hover:border-orange-500/50 transition-all text-left group">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-slate-900 rounded-lg text-orange-400 group-hover:scale-110 transition-transform"><SYSTEM_ICONS.Monitor className="w-4 h-4" /></div>
                    <div className="flex flex-col"><span className={`text-[10px] font-black uppercase tracking-tight ${isLight ? 'text-slate-800' : 'text-white'}`}>{lang === 'KO' ? '레거시 마우스 설정' : 'LEGACY MOUSE'}</span><span className="text-[7px] text-slate-500 font-bold uppercase tracking-widest">Control Panel</span></div>
                  </div>
                  <SYSTEM_ICONS.Bolt className="w-3 h-3 text-slate-600 group-hover:text-orange-400" />
                </button>
              )}
              {matchCard(lang === 'KO' ? '모던 포인터 설정' : 'MODERN POINTER', 'Settings App') && (
                <button onClick={() => runSystemAction('open-modern-mouse', undefined, 'Opening Modern Mouse Settings')} className="flex items-center justify-between p-4 bg-slate-800/40 border border-slate-700 rounded-xl hover:bg-indigo-500/10 hover:border-indigo-500/50 transition-all text-left group">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-slate-900 rounded-lg text-indigo-400 group-hover:scale-110 transition-transform"><SYSTEM_ICONS.User className="w-4 h-4" /></div>
                    <div className="flex flex-col"><span className={`text-[10px] font-black uppercase tracking-tight ${isLight ? 'text-slate-800' : 'text-white'}`}>{lang === 'KO' ? '모던 포인터 설정' : 'MODERN POINTER'}</span><span className="text-[7px] text-slate-500 font-bold uppercase tracking-widest">Settings App</span></div>
                  </div>
                  <SYSTEM_ICONS.Bolt className="w-3 h-3 text-slate-600 group-hover:text-indigo-400" />
                </button>
              )}
            </div>
          )}
          {matchCard(lang === 'KO' ? '실시간 마우스 포인터 & 이벤트 테스터' : 'Mouse Pointer & Event Real-time Tester') && (
            <MouseCursorTestArea lang={lang} addLog={addLog} />
          )}
        </AccordionSection>
      )}

      {/* Essentials Section */}
      {(selectedCategory === 'ALL' || selectedCategory === 'ESSENTIALS') && matchedEssentials.length > 0 && (
        <AccordionSection 
          title={t.themes.essentialsTitle} 
          indicatorClass="bg-blue-500" 
          textClass="text-blue-500"
          count={matchedEssentials.length}
          isExpanded={searchQuery.trim() ? true : expandedSections.essentials}
          onToggle={() => toggleSection('essentials')}
        >
          {renderToggleCard('menuDelay', <SYSTEM_ICONS.Clock />, t.themes.menuDelay, t.themes.menuDelayDesc)}
          {renderToggleCard('windowAnimation', <SYSTEM_ICONS.Bolt />, t.themes.windowAnimation, t.themes.windowAnimationDesc)}
          {renderToggleCard('clockSeconds', <SYSTEM_ICONS.Clock />, t.themes.clockSeconds, t.themes.clockSecondsDesc)}
          {renderToggleCard('smallTaskbar', <SYSTEM_ICONS.Monitor />, t.themes.smallTaskbar, `${t.themes.smallTaskbarDesc} ${lang === 'KO' ? '(일부 Win11 버전 미지원)' : '(Not supported on some Win11 builds)'}`)}
          {renderToggleCard('separateWindows', <SYSTEM_ICONS.Monitor />, t.themes.separateWindows, t.themes.separateWindowsDesc)}
          {renderToggleCard('noShortcutSuffix', <SYSTEM_ICONS.Save />, t.themes.noShortcutSuffix, t.themes.noShortcutSuffixDesc)}
          {renderToggleCard('widgets', <SYSTEM_ICONS.Shield />, t.themes.widgets, t.themes.widgetsDesc)}
          {renderToggleCard('searchBox', <SYSTEM_ICONS.Bolt />, t.themes.searchBox, t.themes.searchBoxDesc)}
          {renderToggleCard('chatIcon', <SYSTEM_ICONS.Lock />, t.themes.chatIcon, t.themes.chatIconDesc)}
          {renderToggleCard('taskView', <SYSTEM_ICONS.Monitor />, t.themes.taskView, t.themes.taskViewDesc)}
          {renderToggleCard('lockSpotlight', <SYSTEM_ICONS.Lock />, t.themes.lockSpotlight, t.themes.lockSpotlightDesc)}
          {matchCard(t.themes.godMode, t.themes.godModeDesc, "ADMIN") && (
            <ActionCard icon={<SYSTEM_ICONS.Bolt />} title={t.themes.godMode} description={t.themes.godModeDesc} colorClass="indigo" badge="ADMIN" isLoading={isExecuting} isHelpMode={isHelpMode} onShowHelp={onShowHelp} helpKey="godMode" onClick={() => runSystemAction('create-godmode-fixed', { name: lang === 'KO' ? "만능_제어판" : "GodMode" }, 'Creating GodMode Folder')} />
          )}
        </AccordionSection>
      )}

      {/* Screensaver Logic */}
      {(selectedCategory === 'ALL' || selectedCategory === 'SCREENSAVER') && screensaverMatches && (
        <section className={`border rounded-3xl p-8 shadow-2xl space-y-8 ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900/40 border-white/10'}`}>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-600 rounded-2xl shadow-lg shadow-blue-500/20"><SYSTEM_ICONS.Monitor className="w-6 h-6 text-white" /></div>
            <div><h3 className={`text-sm font-black uppercase tracking-widest ${isLight ? 'text-slate-800' : 'text-white'}`}>{t.screensaver.title}</h3></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-6">
              <div className="space-y-2"><label className="text-[10px] font-bold text-slate-500 uppercase px-1">{t.screensaver.type}</label>
                  <select value={saverType ?? 'none'} onChange={(e) => setSaverType(e.target.value)} className="w-full bg-black/60 border border-white/10 rounded-xl px-5 py-3.5 font-black uppercase text-[11px] text-white outline-none focus:border-blue-500 transition-all">
                    {Object.keys(t.screensaver.types).map(key => <option key={key} value={key} className="bg-slate-900">{t.screensaver.types[key]}</option>)}
                  </select>
              </div>
              <div className="space-y-2"><div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase"><span>{t.screensaver.timeout}</span><span className="text-blue-400">{saverTimeout ?? 10} Min</span></div><input type="range" min="1" max="120" value={saverTimeout ?? 10} onChange={(e) => setSaverTimeout(parseInt(e.target.value) || 10)} className="w-full accent-blue-500 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer" /></div>
              <div className="flex items-center gap-3 bg-white/5 p-3 rounded-xl border border-white/5"><input type="checkbox" id="secure" checked={saverSecure} onChange={(e) => setSaverSecure(e.target.checked)} className="w-4 h-4 accent-blue-500 rounded border-white/10 bg-black/40" /><label htmlFor="secure" className="text-[10px] font-bold text-slate-400 uppercase cursor-pointer select-none">{t.screensaver.secure}</label></div>
            </div>
            <div className="flex flex-col justify-end gap-3">
              <button onClick={handleApplySaver} className="py-4 bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-black uppercase rounded-2xl shadow-xl transition-all active:scale-95">{t.screensaver.applyNow}</button>
              <button onClick={handleSaveBat} className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-white/10 text-[9px] font-black uppercase rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg"><SYSTEM_ICONS.Save className="w-3.5 h-3.5" />{t.screensaver.saveBat}</button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

export default ThemesTab;
