import React, { useState } from 'react';
import { SYSTEM_ICONS, I18N } from '@/constants';
import { THEME_COMMANDS } from '@/constants/themeCommands';
import { Layers } from 'lucide-react';

type StateKey = keyof typeof THEME_COMMANDS;

interface NotificationSettingsCardProps {
  lang: 'KO' | 'EN';
  states: Record<string, boolean>;
  loading: Record<string, boolean>;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string, title?: string, desc?: string) => void;
  onToggle: (key: StateKey, forcedOn?: boolean) => void;
  onBatchApply?: (keysWithState: { key: StateKey; state: boolean }[]) => Promise<void>;
  runSystemAction?: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
  addLog?: (msg: string, type?: 'info' | 'error' | 'success' | 'warning' | 'command') => void;
  syncSettings: () => Promise<void>;
}

export const NotificationSettingsCard: React.FC<NotificationSettingsCardProps> = ({
  lang,
  states,
  loading,
  isExecuting,
  isHelpMode,
  onShowHelp,
  onToggle,
  onBatchApply,
  runSystemAction,
  addLog,
  syncSettings
}) => {
  const t = I18N[lang];
  const [isApplyingPreset, setIsApplyingPreset] = useState<string | null>(null);

  // Quick Preset Handlers (Unified: true = 허용/Right, false = 차단/Left)
  const handlePreset = async (preset: 'silent' | 'balanced' | 'default') => {
    setIsApplyingPreset(preset);
    try {
      if (preset === 'silent') {
        // 방해 없는 클린 모드: 모든 알림/소리/팁/작업센터 일괄 차단 (모두 왼쪽/OFF)
        const items: { key: StateKey; state: boolean }[] = [
          { key: 'notificationsGlobal', state: false },
          { key: 'notificationSound', state: false },
          { key: 'windowsTipNotifications', state: false },
          { key: 'lockScreenNotifications', state: false },
          { key: 'hiddenNotificationTray', state: false },
          { key: 'actionCenter', state: false }
        ];
        if (onBatchApply) {
          await onBatchApply(items);
        } else {
          for (const it of items) await onToggle(it.key, it.state);
          await syncSettings();
        }
        addLog?.(lang === 'KO' ? '방해 없는 클린 모드가 적용되었습니다. (모든 알림 차단)' : 'Ultra Silent & Clean preset applied. (All notifications blocked)', 'success');
      } else if (preset === 'balanced') {
        // 표준 권장 모드: 주요 앱 알림 허용(오른쪽) + 광고/팁 차단(왼쪽)
        const items: { key: StateKey; state: boolean }[] = [
          { key: 'notificationsGlobal', state: true },
          { key: 'notificationSound', state: true },
          { key: 'lockScreenNotifications', state: true },
          { key: 'actionCenter', state: true },
          { key: 'windowsTipNotifications', state: false },
          { key: 'hiddenNotificationTray', state: false }
        ];
        if (onBatchApply) {
          await onBatchApply(items);
        } else {
          for (const it of items) await onToggle(it.key, it.state);
          await syncSettings();
        }
        addLog?.(lang === 'KO' ? '표준 권장 알림 프리셋이 적용되었습니다. (앱 알림 허용 + 팁 차단)' : 'Standard Balanced notification preset applied.', 'success');
      } else if (preset === 'default') {
        // 전체 허용 모드: 윈도우 순정 기본값 복구 (모든 알림 허용/오른쪽)
        const items: { key: StateKey; state: boolean }[] = [
          { key: 'notificationsGlobal', state: true },
          { key: 'notificationSound', state: true },
          { key: 'windowsTipNotifications', state: true },
          { key: 'lockScreenNotifications', state: true },
          { key: 'actionCenter', state: true },
          { key: 'hiddenNotificationTray', state: false }
        ];
        if (onBatchApply) {
          await onBatchApply(items);
        } else {
          for (const it of items) await onToggle(it.key, it.state);
          await syncSettings();
        }
        addLog?.(lang === 'KO' ? '윈도우 기본 알림 설정으로 복구되었습니다. (전체 알림 허용)' : 'Restored Windows default notification settings.', 'success');
      }
    } catch (e) {
      console.error('Failed to apply notification preset:', e);
    } finally {
      setIsApplyingPreset(null);
    }
  };

  const openSettings = async (type: 'notifications' | 'taskbar' | 'restartExplorer') => {
    if (!runSystemAction) return;
    if (type === 'notifications') {
      await runSystemAction('open-notification-settings', undefined, lang === 'KO' ? 'Windows 알림 설정 열기' : 'Opening Windows Notification Settings');
    } else if (type === 'taskbar') {
      await runSystemAction('open-taskbar-tray-settings', undefined, lang === 'KO' ? '작업표시줄 트레이 설정 열기' : 'Opening Taskbar Tray Settings');
    } else if (type === 'restartExplorer') {
      await runSystemAction('restart-explorer', undefined, lang === 'KO' ? '탐색기 프로세스 재시작' : 'Restarting Windows Explorer');
      await syncSettings();
    }
  };

  // High-Clarity Notification Toggle Item Renderer
  const renderNotificationItem = (
    key: StateKey,
    icon: React.ReactNode,
    title: string,
    desc: string,
    badge?: string,
    isTrayItem = false
  ) => {
    const config = THEME_COMMANDS[key] as any;
    const isOn = !!states[key];
    const isLoading = loading[key] || isExecuting;

    // Status label: Tray uses "항상 표시 (Always Show)" vs "숨김 (Hide)", others use "허용 (Allow)" vs "차단 (Block)"
    const activeLabel = isTrayItem
      ? (lang === 'KO' ? '항상 표시' : 'ALWAYS SHOW')
      : (lang === 'KO' ? '허용됨' : 'ALLOWED');
    const inactiveLabel = isTrayItem
      ? (lang === 'KO' ? '기본 숨김' : 'HIDDEN')
      : (lang === 'KO' ? '차단됨' : 'BLOCKED');

    return (
      <div
        key={key}
        onClick={() => !isLoading && onToggle(key, !isOn)}
        data-tooltip-title={title}
        data-tooltip-desc={`${desc} (${lang === 'KO' ? '클릭 시 ' + (isOn ? '차단(왼쪽)' : '허용(오른쪽)') + '으로 전환' : 'Click to toggle'})`}
        className={`relative flex items-center p-4 rounded-2xl transition-all group border-2 cursor-pointer select-none active:scale-[0.99] ${
          isOn
            ? 'border-emerald-500/40 bg-emerald-500/5 hover:border-emerald-500/60 shadow-[0_0_15px_rgba(16,185,129,0.08)]'
            : 'border-slate-700/60 bg-slate-900/40 hover:border-slate-600'
        }`}
      >
        {/* Explorer / Reboot Badge */}
        {(badge || config?.restartExplorer || config?.reboot) && (
          <div
            className={`absolute -top-2 right-4 px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider z-20 shadow-sm border ${
              config?.reboot
                ? 'bg-rose-500 text-white border-rose-400'
                : 'bg-indigo-500 text-white border-indigo-400'
            }`}
          >
            {badge || (config?.restartExplorer ? 'EXPLORER' : 'REBOOT')}
          </div>
        )}

        {/* Icon */}
        <div
          className={`p-3 mr-3.5 rounded-xl transition-all shrink-0 flex items-center justify-center border shadow-sm ${
            isOn
              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
              : 'bg-slate-800/80 text-slate-400 border-white/5 group-hover:text-slate-300'
          }`}
        >
          {React.isValidElement(icon)
            ? React.cloneElement(icon as React.ReactElement<any>, { className: 'w-5 h-5' })
            : icon}
        </div>

        {/* Content Info */}
        <div className="flex-1 min-w-0 pr-3 flex flex-col justify-center">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h4 className="text-[13.5px] sm:text-[14px] font-black tracking-tight text-white group-hover:text-slate-100 transition-colors">
              {title}
            </h4>

            {/* Explicit State Pill Badge */}
            <span
              className={`px-2 py-0.5 rounded-md font-mono text-[9px] font-extrabold flex items-center gap-1 border transition-all ${
                isOn
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm shadow-emerald-500/10'
                  : 'bg-rose-500/15 text-rose-300 border-rose-500/30 shadow-sm shadow-rose-500/10'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isOn ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                }`}
              />
              <span>{isOn ? `${activeLabel} (ON)` : `${inactiveLabel} (OFF)`}</span>
            </span>
          </div>
        </div>

        {/* Action Switch & Technical Guide Button */}
        <div className="flex items-center gap-2 shrink-0 ml-2" onClick={(e) => e.stopPropagation()}>
          {isHelpMode && onShowHelp && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onShowHelp(key, title, desc);
              }}
              className="p-1.5 bg-blue-600/20 border border-blue-500/40 rounded-lg text-blue-400 hover:bg-blue-600 hover:text-white transition-all"
              title="Technical Guide"
            >
              <SYSTEM_ICONS.Question className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Precision 2-State Switch Button */}
          <button
            type="button"
            onClick={() => !isLoading && onToggle(key, !isOn)}
            disabled={isLoading}
            aria-label={`${title} toggle`}
            className={`relative inline-flex h-7 w-14 shrink-0 cursor-pointer rounded-full border-2 transition-all duration-300 ease-in-out focus:outline-none shadow-inner ${
              isOn
                ? 'bg-emerald-600 border-emerald-400 shadow-emerald-950/40'
                : 'bg-slate-700 border-slate-600 shadow-slate-950/40'
            } ${isLoading ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105 active:scale-95'}`}
          >
            {/* Visual Direction Labels inside Track */}
            <span
              className={`absolute top-1 text-[8px] font-black uppercase tracking-tighter select-none transition-opacity duration-200 ${
                isOn ? 'left-1.5 text-emerald-100 opacity-90' : 'right-1.5 text-slate-300 opacity-80'
              }`}
            >
              {isOn ? 'ON' : 'OFF'}
            </span>

            {/* Slider Knob */}
            <span
              aria-hidden="true"
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition-transform duration-300 ease-in-out mt-[2px] ${
                isOn ? 'translate-x-7 shadow-emerald-950/40' : 'translate-x-0.5 shadow-slate-950/40'
              }`}
            />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      id="windows-notification-settings-card"
      className="bg-slate-900/60 border border-violet-500/20 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 relative overflow-hidden backdrop-blur-md"
    >
      {/* Background Ambient Glow */}
      <div className="absolute -top-24 -right-24 w-72 h-72 bg-violet-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10 border-b border-white/5 pb-4">
        <div 
          className="flex items-center gap-3.5 cursor-help"
          data-tooltip-title={t.notifications?.cardTitle || (lang === 'KO' ? '윈도우 알림 및 숨겨진 알림 통합 제어' : 'Windows Notifications & Hidden Tray Settings')}
          data-tooltip-desc={t.notifications?.cardSub || (lang === 'KO' ? '시스템 토스트 알림, 잠금화면, 소리, Windows 팁/광고 알림 및 작업표시줄 숨겨진 트레이 아이콘을 통합 제어합니다.' : 'Centrally manage system toast notifications, lock screen alerts, sounds, Windows tips/ads, and hidden taskbar tray icons.')}
        >
          <div className="p-2.5 bg-gradient-to-br from-violet-600 to-indigo-600 rounded-xl shadow-md shadow-violet-500/30 text-white shrink-0">
            <SYSTEM_ICONS.Bell className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-sm sm:text-base font-black text-white uppercase tracking-wider">
                {t.notifications?.cardTitle || (lang === 'KO' ? '윈도우 알림 및 숨겨진 알림 통합 제어' : 'Windows Notifications & Hidden Tray Settings')}
              </h3>
              <span className="px-2 py-0.5 text-[9px] font-black uppercase tracking-widest bg-violet-500/20 text-violet-300 border border-violet-500/30 rounded-full">
                {lang === 'KO' ? '통합 알림 허브' : 'Unified Hub'}
              </span>
            </div>
          </div>
        </div>

        {/* Windows System Quick Links */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            onClick={() => openSettings('notifications')}
            data-tooltip-title={lang === 'KO' ? 'Windows 알림 설정 열기' : 'Open Notification Settings'}
            data-tooltip-desc={lang === 'KO' ? 'Windows 네이티브 설정 앱(ms-settings:notifications)의 알림 관리 페이지를 즉시 실행합니다.' : 'Launch Windows Settings app notifications management page.'}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-violet-600/20 hover:border-violet-500/40 border border-white/10 rounded-xl text-[10px] font-bold text-slate-300 hover:text-white transition-all shadow-sm cursor-pointer"
          >
            <SYSTEM_ICONS.ExternalLink className="w-3.5 h-3.5 text-violet-400" />
            <span>{t.notifications?.openWindowsSettings || (lang === 'KO' ? 'Windows 알림 설정' : 'Windows Settings')}</span>
          </button>
          <button
            onClick={() => openSettings('taskbar')}
            data-tooltip-title={lang === 'KO' ? '작업표시줄 트레이 설정' : 'Taskbar Tray Settings'}
            data-tooltip-desc={lang === 'KO' ? '작업표시줄에 표시할 트레이 아이콘 및 숨겨진 알림 영역 설정 페이지를 엽니다.' : 'Open taskbar notification area and tray icons configuration page.'}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-indigo-600/20 hover:border-indigo-500/40 border border-white/10 rounded-xl text-[10px] font-bold text-slate-300 hover:text-white transition-all shadow-sm cursor-pointer"
          >
            <SYSTEM_ICONS.Monitor className="w-3.5 h-3.5 text-indigo-400" />
            <span>{t.notifications?.openTraySettings || (lang === 'KO' ? '트레이 설정' : 'Tray Settings')}</span>
          </button>
          <button
            onClick={() => openSettings('restartExplorer')}
            data-tooltip-title={lang === 'KO' ? '탐색기(Explorer) 재시작' : 'Restart Windows Explorer'}
            data-tooltip-desc={lang === 'KO' ? 'Windows 파일 탐색기 프로세스를 즉시 재시작하여 알림 및 트레이 변경사항을 갱신합니다.' : 'Restart explorer.exe process to instantly apply notification and tray changes.'}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600/10 hover:bg-emerald-600/20 border border-emerald-500/30 rounded-xl text-[10px] font-bold text-emerald-300 hover:text-white transition-all shadow-sm cursor-pointer"
          >
            <SYSTEM_ICONS.Refresh className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t.notifications?.restartExplorer || (lang === 'KO' ? '탐색기 재시작' : 'Restart Explorer')}</span>
          </button>
        </div>
      </div>

      {/* Preset Action Bar */}
      <div className="bg-slate-950/40 border border-white/5 rounded-2xl p-3 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
            {t.notifications?.presetTitle || (lang === 'KO' ? '원클릭 알림 프리셋:' : 'Notification Presets:')}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full lg:w-auto">
          {/* Silent Preset */}
          <button
            onClick={() => handlePreset('silent')}
            disabled={!!isApplyingPreset}
            data-tooltip-title={t.notifications?.presetSilent || (lang === 'KO' ? '방해 없는 클린 모드 (전체 차단)' : 'Silent & Clean')}
            data-tooltip-desc={t.notifications?.presetSilentDesc || (lang === 'KO' ? '모든 알림/사운드/팁 일괄 차단 (토글 전체 왼쪽)' : 'Block tips & mute sounds')}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
              isApplyingPreset === 'silent'
                ? 'bg-rose-600 border-rose-400 text-white shadow-lg shadow-rose-600/20'
                : 'bg-white/5 hover:bg-rose-500/10 border-white/5 hover:border-rose-500/30 text-slate-300 hover:text-white'
            }`}
          >
            <SYSTEM_ICONS.BellOff className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="text-[10px] font-black uppercase tracking-tight">
              {t.notifications?.presetSilent || (lang === 'KO' ? '클린 모드 (차단)' : 'Silent & Clean')}
            </span>
          </button>

          {/* Balanced Preset */}
          <button
            onClick={() => handlePreset('balanced')}
            disabled={!!isApplyingPreset}
            data-tooltip-title={t.notifications?.presetBalanced || (lang === 'KO' ? '표준 권장 모드' : 'Standard Balanced')}
            data-tooltip-desc={t.notifications?.presetBalancedDesc || (lang === 'KO' ? '앱 알림 유지 + 광고/팁 차단' : 'App alerts + block ads')}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
              isApplyingPreset === 'balanced'
                ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-600/20'
                : 'bg-white/5 hover:bg-indigo-500/10 border-white/5 hover:border-indigo-500/30 text-slate-300 hover:text-white'
            }`}
          >
            <SYSTEM_ICONS.Shield className="w-4 h-4 text-indigo-400 shrink-0" />
            <span className="text-[10px] font-black uppercase tracking-tight">
              {t.notifications?.presetBalanced || (lang === 'KO' ? '표준 권장 모드' : 'Standard Balanced')}
            </span>
          </button>

          {/* Default Preset */}
          <button
            onClick={() => handlePreset('default')}
            disabled={!!isApplyingPreset}
            data-tooltip-title={t.notifications?.presetDefault || (lang === 'KO' ? '전체 허용 모드 (윈도우 기본)' : 'Windows Default')}
            data-tooltip-desc={t.notifications?.presetDefaultDesc || (lang === 'KO' ? '모든 알림 및 작업 센터 허용 (토글 전체 오른쪽)' : 'Restore OS defaults')}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
              isApplyingPreset === 'default'
                ? 'bg-emerald-600 border-emerald-400 text-white shadow-lg shadow-emerald-600/20'
                : 'bg-white/5 hover:bg-emerald-500/10 border-white/5 hover:border-emerald-500/30 text-slate-300 hover:text-white'
            }`}
          >
            <SYSTEM_ICONS.Bolt className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-[10px] font-black uppercase tracking-tight">
              {t.notifications?.presetDefault || (lang === 'KO' ? '전체 허용 (순정)' : 'Windows Default')}
            </span>
          </button>
        </div>
      </div>

      {/* Prominent Toggle Direction Consistency Guide Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 rounded-2xl bg-gradient-to-r from-violet-950/60 to-indigo-950/40 border border-violet-500/30 shadow-inner">
        <div className="flex items-center gap-2">
          <span className="text-sm">💡</span>
          <div>
            <span className="text-xs font-bold text-violet-200">
              {lang === 'KO' ? '토글 방향 일관성 안내' : 'Unified Toggle Direction Standard'}
            </span>
            <span className="text-[11px] text-slate-400 ml-2 hidden md:inline">
              {lang === 'KO' ? '모든 항목이 동일한 규칙으로 일관되게 작동합니다.' : 'Every item strictly follows the same directional rule.'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px] font-extrabold shrink-0 flex-wrap">
          {/* Right = Allow / ON */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-sans font-bold">{lang === 'KO' ? '오른쪽 ➔' : 'RIGHT ➔'}</span>
            <span className="bg-emerald-500/30 px-1.5 py-0.5 rounded text-emerald-200 font-black">
              {lang === 'KO' ? '[ 허용 / 활성화 ] (ON)' : '[ ALLOW / ENABLE ] (ON)'}
            </span>
          </div>

          {/* Left = Block / OFF */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-rose-400" />
            <span className="font-sans font-bold">{lang === 'KO' ? '왼쪽 ➔' : 'LEFT ➔'}</span>
            <span className="bg-rose-500/30 px-1.5 py-0.5 rounded text-rose-200 font-black">
              {lang === 'KO' ? '[ 차단 / 비활성화 ] (OFF)' : '[ BLOCK / DISABLE ] (OFF)'}
            </span>
          </div>
        </div>
      </div>

      {/* 6 Granular Toggle Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 relative z-10">
        {/* 1. Global Toast Notifications */}
        {renderNotificationItem(
          'notificationsGlobal',
          <SYSTEM_ICONS.Bell />,
          t.themes.notificationsGlobal,
          t.themes.notificationsGlobalDesc
        )}

        {/* 2. Hidden Tray Notifications & Icons */}
        {renderNotificationItem(
          'hiddenNotificationTray',
          <SYSTEM_ICONS.Monitor />,
          t.themes.hiddenNotificationTray,
          t.themes.hiddenNotificationTrayDesc,
          'EXPLORER',
          true
        )}

        {/* 3. Lock Screen Notifications */}
        {renderNotificationItem(
          'lockScreenNotifications',
          <SYSTEM_ICONS.Lock />,
          t.themes.lockScreenNotifications,
          t.themes.lockScreenNotificationsDesc
        )}

        {/* 4. Notification Sounds */}
        {renderNotificationItem(
          'notificationSound',
          <SYSTEM_ICONS.Signal />,
          t.themes.notificationSound,
          t.themes.notificationSoundDesc
        )}

        {/* 5. Windows Tips & Suggestion Ads */}
        {renderNotificationItem(
          'windowsTipNotifications',
          <SYSTEM_ICONS.Shield />,
          t.themes.windowsTipNotifications,
          t.themes.windowsTipNotificationsDesc
        )}

        {/* 6. Action Center & Side Flyout */}
        {renderNotificationItem(
          'actionCenter',
          <Layers />,
          t.themes.actionCenter,
          t.themes.actionCenterDesc,
          'EXPLORER'
        )}
      </div>
    </div>
  );
};

export default NotificationSettingsCard;
