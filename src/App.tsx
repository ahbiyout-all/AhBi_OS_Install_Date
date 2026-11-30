import React, { useState, useEffect } from 'react';
import { Calendar, ShieldCheck, CheckCircle2, AlertTriangle, RefreshCw, Clock, RotateCcw, Globe, Palette, Sparkles, ArrowUpCircle, ExternalLink } from 'lucide-react';
import { safeStorage } from '@/utils/safeStorage';
import { systemApi } from '@/services/systemApi';
import {
  gitHubUpdaterService,
  GitHubReleaseInfo,
  GITHUB_REPO_CONFIG,
  CURRENT_APP_VERSION,
} from '@/services/gitHubUpdaterService';
import { GitHubUpdateModal } from '@/components/GitHubUpdateModal';
import { AdminPrivilegeChecker } from '@/components/AdminPrivilegeChecker';

type Language = 'KO' | 'EN';
type VerificationStatus = 'idle' | 'writing' | 'verifying' | 'verified' | 'failed';

const THEMES = [
  { id: 'black', name: 'Midnight Obsidian', bg: 'bg-slate-950', card: 'bg-slate-900/80', border: 'border-slate-800', accent: 'bg-indigo-600' },
  { id: 'emerald', name: 'Cyber Emerald', bg: 'bg-zinc-950', card: 'bg-zinc-900/80', border: 'border-emerald-900/40', accent: 'bg-emerald-600' },
  { id: 'cyberpunk', name: 'Neon Cyberpunk', bg: 'bg-purple-950', card: 'bg-purple-900/80', border: 'border-purple-800/50', accent: 'bg-fuchsia-600' },
  { id: 'frost', name: 'Frost Ice', bg: 'bg-slate-100', card: 'bg-white', border: 'border-slate-200', accent: 'bg-blue-600', text: 'text-slate-900' }
];

const formatForDateTimeInput = (rawStr: any): string => {
  if (!rawStr || typeof rawStr !== 'string' || rawStr === 'Checking...' || rawStr === 'N/A') {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  }

  const clean = rawStr.trim();
  if (clean.includes('T')) {
    const parts = clean.split('T');
    const datePart = parts[0];
    let timePart = parts[1] || '00:00:00';
    if (timePart.split(':').length === 2) timePart += ':00';
    return `${datePart}T${timePart}`;
  }

  if (clean.includes(' ')) {
    const [datePart, timePart] = clean.split(' ');
    const timeComponents = (timePart || '00:00:00').split(':');
    while (timeComponents.length < 3) {
      timeComponents.push('00');
    }
    return `${datePart}T${timeComponents.join(':')}`;
  }

  return `${clean}T12:00:00`;
};

export default function App() {
  const [lang, setLang] = useState<Language>('KO');
  const [themeId, setThemeId] = useState<string>('black');
  const [currentDisplayDate, setCurrentDisplayDate] = useState<string>('Checking...');
  const [newDate, setNewDate] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('idle');
  const [verifiedInfo, setVerifiedInfo] = useState<{ dateStr: string; timestamp?: string } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState<boolean>(false);
  const [updateRelease, setUpdateRelease] = useState<GitHubReleaseInfo | null>(null);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState<boolean>(false);
  const [isLiteEdition, setIsLiteEdition] = useState<boolean>(false);

  const normalizeTargetDateTime = (raw: string): string => {
    const clean = formatForDateTimeInput(raw);
    return clean.replace('T', ' ');
  };

  const runSystemAction = async (action: string, payload?: any, description?: string) => {
    return await systemApi.executeSystemAction(action, payload);
  };

  const fetchCurrentDate = async (showToast = false) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await runSystemAction('get-os-install-date', {}, 'Fetch Install Date');
      if (res.success && res.output) {
        const dateStr = res.output.trim();
        if (dateStr && dateStr !== 'N/A' && !dateStr.includes('Error') && !dateStr.includes('::ERROR::')) {
          setCurrentDisplayDate(dateStr);
          setNewDate(formatForDateTimeInput(dateStr));
          setVerifiedInfo({ dateStr });
          if (showToast) {
            setSuccessMessage(lang === 'KO' ? `✅ 현재 레지스트리 검증 확인 완료: ${dateStr}` : `✅ Registry date verified: ${dateStr}`);
          }
        }
      } else if (res.error) {
        setErrorMessage(res.error);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || (lang === 'KO' ? '설치 날짜 조회 실패' : 'Failed to query install date'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleImmediateVerify = async () => {
    setIsVerifying(true);
    setErrorMessage(null);
    try {
      const res = await runSystemAction('get-os-install-date', {}, 'Verify OS Install Date');
      if (res.success && res.output) {
        const dateStr = res.output.trim();
        if (dateStr && dateStr !== 'N/A' && !dateStr.includes('Error') && !dateStr.includes('::ERROR::')) {
          setCurrentDisplayDate(dateStr);
          setVerifiedInfo({ dateStr, timestamp: new Date().toLocaleTimeString() });
          setVerificationStatus('verified');
          setSuccessMessage(lang === 'KO' ? `✅ 레지스트리 즉시 검증 완료: ${dateStr}` : `✅ Registry verified: ${dateStr}`);
        } else {
          setVerificationStatus('failed');
          setErrorMessage(lang === 'KO' ? '레지스트리에서 설치 날짜를 읽어오지 못했습니다.' : 'Failed to read install date from registry.');
        }
      } else {
        setVerificationStatus('failed');
        setErrorMessage(res.error || (lang === 'KO' ? '검증 쿼리 실패' : 'Verification query failed'));
      }
    } catch (err: any) {
      setVerificationStatus('failed');
      setErrorMessage(err?.message || (lang === 'KO' ? '검증 중 오류 발생' : 'Error during verification'));
    } finally {
      setIsVerifying(false);
    }
  };

  const checkGitHubUpdates = async (manual = false) => {
    setIsCheckingUpdate(true);
    try {
      const res = await gitHubUpdaterService.checkForUpdates(manual);
      if (res.hasUpdate && res.releaseInfo) {
        setUpdateRelease(res.releaseInfo);
        if (manual || !res.isDismissed) {
          setIsUpdateModalOpen(true);
        }
      } else if (manual) {
        if (res.error) {
          setErrorMessage(
            lang === 'KO'
              ? `업데이트 확인 실패: ${res.error}`
              : `Update check failed: ${res.error}`
          );
        } else {
          setSuccessMessage(
            lang === 'KO'
              ? `✅ 현재 최신 버전(v${CURRENT_APP_VERSION})을 사용 중입니다.`
              : `✅ You are running the latest version (v${CURRENT_APP_VERSION}).`
          );
        }
      }
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  useEffect(() => {
    fetchCurrentDate();
    checkGitHubUpdates(false);
    systemApi.getRuntimeEnv().then((env) => {
      if (env.runtime === 'tauri') {
        setIsLiteEdition(true);
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || !/^https?:\/\//i.test(href)) return;

      const isNativeShell =
        typeof window !== 'undefined' &&
        ((window as any).__TAURI_INTERNALS__ !== undefined || !!window.electron?.openExternal);
      if (!isNativeShell) return;

      e.preventDefault();
      void systemApi.openExternalUrl(href);
    };

    document.addEventListener('click', handleDocumentClick, true);
    return () => document.removeEventListener('click', handleDocumentClick, true);
  }, []);

  const handleResetToSystemDefault = async () => {
    setIsProcessing(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      safeStorage.removeItem('ahbiyout_custom_install_date');
      safeStorage.removeItem('mock_os_install_date');
      await fetchCurrentDate(false);
      setVerificationStatus('idle');
      setSuccessMessage(lang === 'KO' ? '현재 시스템 레지스트리 상태를 다시 불러왔습니다.' : 'Reloaded current system registry state.');
    } catch (err: any) {
      console.error('Reset error:', err);
    } finally {
      setIsProcessing(false);
    }
  };

  const setNow = () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    setNewDate(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`);
  };

  const setDateOffsetDays = (daysAgo: number) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    const pad = (n: number) => String(n).padStart(2, '0');
    setNewDate(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T10:00:00`);
  };

  const setTimePreset = (hours: number, minutes: number = 0) => {
    if (!newDate) {
      setNow();
      return;
    }
    const [datePart] = newDate.split('T');
    const pad = (n: number) => String(n).padStart(2, '0');
    setNewDate(`${datePart}T${pad(hours)}:${pad(minutes)}:00`);
  };

  const handleUpdate = async () => {
    if (!newDate) return;
    setIsProcessing(true);
    setVerificationStatus('writing');
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const normalizedTarget = normalizeTargetDateTime(newDate);
      const dateObj = new Date(formatForDateTimeInput(newDate));
      if (isNaN(dateObj.getTime())) {
        setErrorMessage(lang === 'KO' ? '유효하지 않은 날짜 형식입니다.' : 'Invalid date format.');
        setVerificationStatus('failed');
        setIsProcessing(false);
        return;
      }
      const isoDate = dateObj.toISOString();

      const res = await runSystemAction(
        'update-os-install-date',
        { isoDate, date: formatForDateTimeInput(newDate) },
        lang === 'KO' ? 'OS 설치 날짜 및 시간 변경' : 'Update OS Install Date & Time'
      );

      if (res.success && !res.error && !(res.output || '').includes('::ERROR::')) {
        setVerificationStatus('verifying');
        const verifyRes = await runSystemAction('get-os-install-date', {}, 'Immediate Post-Write Verification');
        const verifiedDateStr = verifyRes.success && verifyRes.output ? verifyRes.output.trim() : '';

        if (!verifiedDateStr || verifiedDateStr === 'N/A' || verifiedDateStr.includes('Error') || verifiedDateStr.includes('::ERROR::')) {
          setVerificationStatus('failed');
          setErrorMessage(
            lang === 'KO'
              ? '레지스트리 쓰기 후 즉시 검증에서 값을 읽어오지 못했습니다.'
              : 'Failed to read back install date during immediate verification.'
          );
          return;
        }

        const expectedMs = new Date(normalizedTarget.replace(' ', 'T')).getTime();
        const actualMs = new Date(verifiedDateStr.replace(' ', 'T')).getTime();
        const isTimestampMatched = !isNaN(expectedMs) && !isNaN(actualMs) && Math.abs(actualMs - expectedMs) <= 2000;

        if (!isTimestampMatched) {
          setVerificationStatus('failed');
          setCurrentDisplayDate(verifiedDateStr);
          setErrorMessage(
            lang === 'KO'
              ? `레지스트리 반영 불일치: 요청(${normalizedTarget}) vs 실제 확인(${verifiedDateStr}). 관리자 권한으로 실행했는지 확인하세요.`
              : `Registry mismatch: expected ${normalizedTarget}, read back ${verifiedDateStr}. Ensure elevated Administrator privileges.`
          );
          return;
        }

        setVerificationStatus('verified');
        setCurrentDisplayDate(verifiedDateStr);
        setVerifiedInfo({ dateStr: verifiedDateStr, timestamp: new Date().toLocaleTimeString() });
        setSuccessMessage(
          lang === 'KO'
            ? `✅ OS 설치 날짜 레지스트리 저장 및 즉시 검증 완료! (확인된 일시: ${verifiedDateStr})`
            : `✅ OS install date saved & verified in registry! (${verifiedDateStr})`
        );
      } else {
        setVerificationStatus('failed');
        setErrorMessage(res.error || res.output || (lang === 'KO' ? '레지스트리 변경에 실패했습니다.' : 'Failed to update registry.'));
      }
    } catch (err: any) {
      setVerificationStatus('failed');
      setErrorMessage(err?.message || (lang === 'KO' ? '오류가 발생했습니다.' : 'An error occurred.'));
    } finally {
      setIsProcessing(false);
    }
  };

  const getFormattedPreview = (): string => {
    if (!newDate) return '';
    try {
      const d = new Date(newDate);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleString(lang === 'KO' ? 'ko-KR' : 'en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
      });
    } catch {
      return '';
    }
  };

  const activeTheme = THEMES.find(t => t.id === themeId) || THEMES[0];
  const isLight = themeId === 'frost';

  return (
    <div
      className={`min-h-screen ${activeTheme.bg} ${
        isLight ? 'text-slate-900' : 'text-slate-100'
      } flex flex-col items-center justify-center px-4 py-2.5 sm:py-3 select-none font-sans`}
    >
      {/* Top Bar Controls */}
      <header className="w-full max-w-3xl mb-2 flex items-center justify-between gap-4 px-1">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 bg-indigo-600 rounded-lg shadow-sm shrink-0">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className={`text-sm font-bold tracking-tight truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
              {lang === 'KO' ? 'AhBi_OS_Install_Date' : 'AhBi_OS_Install_Date'}
            </h1>
            <p className={`text-[11px] font-mono truncate ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => checkGitHubUpdates(true)}
            disabled={isCheckingUpdate}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
              updateRelease
                ? isLight
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/40'
                : isLight
                  ? 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-white/10'
            }`}
            title={lang === 'KO' ? 'GitHub 업데이트 확인' : 'Check GitHub Updates'}
          >
            <ArrowUpCircle className={`w-3.5 h-3.5 ${isLight ? 'text-emerald-600' : 'text-emerald-400'} ${isCheckingUpdate ? 'animate-spin' : ''}`} />
            <span className="tabular-nums">v{CURRENT_APP_VERSION}{isLiteEdition ? ' Lite' : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => setLang(lang === 'KO' ? 'EN' : 'KO')}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isLight
                ? 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-white/10'
            }`}
          >
            <Globe className={`w-3.5 h-3.5 ${isLight ? 'text-indigo-600' : 'text-indigo-400'}`} />
            <span>{lang === 'KO' ? 'EN' : '한국어'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const ids = THEMES.map(t => t.id);
              const nextId = ids[(ids.indexOf(themeId) + 1) % ids.length];
              setThemeId(nextId);
            }}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isLight
                ? 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-white/10'
            }`}
            title="Switch Theme"
          >
            <Palette className={`w-3.5 h-3.5 ${isLight ? 'text-indigo-600' : 'text-indigo-400'}`} />
            <span>{activeTheme.name.split(' ')[0]}</span>
          </button>
        </div>
      </header>

      {/* Administrator Privilege Checker Banner */}
      <AdminPrivilegeChecker lang={lang} themeId={themeId} />

      {/* Main Container Card */}
      <main className={`w-full max-w-3xl ${activeTheme.card} ${activeTheme.border} border rounded-2xl shadow-xl backdrop-blur-xl flex flex-col overflow-hidden`}>
        {/* Card Header */}
        <div
          className={`px-4 py-2.5 border-b flex items-center justify-between gap-3 ${
            isLight ? 'border-slate-200 bg-slate-50/90' : 'border-white/5 bg-slate-800/40'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-indigo-600 rounded-xl shadow-sm shrink-0">
              <Clock className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className={`font-bold text-sm sm:text-base tracking-tight truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {lang === 'KO' ? 'OS 설치 일시 정밀 제어 콘솔' : 'OS Install Date Precision Console'}
              </h2>
              <p className={`text-[11px] truncate ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                {lang === 'KO' ? '레지스트리 InstallDate / InstallTime 실시간 수정 및 즉시 검증' : 'Live Registry Modification & Instant Verification'}
              </p>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className={`px-4 py-3 space-y-2.5 ${isLight ? 'bg-white' : 'bg-black/10'}`}>
          {/* Status Banners */}
          {verificationStatus === 'writing' && (
            <div className={`px-3 py-2 rounded-xl border flex items-center gap-2.5 ${
              isLight ? 'bg-indigo-50 border-indigo-200 text-indigo-900' : 'bg-indigo-500/15 border-indigo-500/30 text-indigo-200'
            }`}>
              <RefreshCw className="w-4 h-4 text-indigo-500 animate-spin shrink-0" />
              <div className="text-xs flex flex-wrap items-baseline gap-x-2">
                <span className="font-bold">
                  {lang === 'KO' ? '1단계: HKLM 레지스트리 쓰기 진행 중...' : 'Step 1: Writing to HKLM Registry...'}
                </span>
                <span className="text-[11px] opacity-80">InstallDate · InstallTime</span>
              </div>
            </div>
          )}

          {verificationStatus === 'verifying' && (
            <div className={`px-3 py-2 rounded-xl border flex items-center gap-2.5 ${
              isLight ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-amber-500/15 border-amber-500/30 text-amber-200'
            }`}>
              <ShieldCheck className="w-4 h-4 text-amber-500 animate-spin shrink-0" />
              <div className="text-xs flex flex-wrap items-baseline gap-x-2">
                <span className="font-bold">
                  {lang === 'KO' ? '2단계: 실시간 레지스트리 즉시 검증 중...' : 'Step 2: Immediate Registry Verification in progress...'}
                </span>
                <span className="text-[11px] opacity-80">{lang === 'KO' ? '실제 타임스탬프 대조 중' : 'Verifying saved timestamp'}</span>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className={`px-3 py-2 rounded-xl border flex items-center gap-2.5 ${
              isLight ? 'bg-red-50 border-red-200 text-red-900' : 'bg-red-500/15 border-red-500/40 text-red-200'
            }`}>
              <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
              <p className="text-[11px] font-mono leading-snug truncate">{errorMessage}</p>
            </div>
          )}

          {successMessage && (
            <div className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 ${
              isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
            }`}>
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <p className="text-[11px] font-mono truncate">{successMessage}</p>
              </div>
              <span className={`text-[10px] font-mono font-bold shrink-0 ${isLight ? 'text-emerald-700' : 'text-emerald-300'}`}>
                VERIFIED
              </span>
            </div>
          )}

          {/* Current Registered Date Box */}
          <div
            className={`px-3.5 py-2.5 rounded-xl border ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-800/60 border-white/10'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className={`text-[11px] font-bold flex items-center gap-1.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                <ShieldCheck className={`w-3.5 h-3.5 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
                <span>{lang === 'KO' ? '현재 레지스트리 저장 일시' : 'Current Registered Date & Time'}</span>
              </p>
              <button
                type="button"
                onClick={handleImmediateVerify}
                disabled={isLoading || isVerifying || isProcessing}
                className={`text-[11px] font-semibold flex items-center gap-1 transition-colors disabled:opacity-50 px-2 py-0.5 rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                  isLight ? 'text-indigo-600 hover:bg-indigo-50' : 'text-indigo-400 hover:bg-indigo-500/10 hover:text-indigo-300'
                }`}
              >
                <RefreshCw className={`w-3 h-3 ${isLoading || isVerifying ? 'animate-spin' : ''}`} />
                <span>{isVerifying ? (lang === 'KO' ? '검증 중...' : 'Verifying...') : (lang === 'KO' ? '지금 즉시 확인' : 'Verify Now')}</span>
              </button>
            </div>
            <div className="flex items-baseline justify-between gap-3 mt-1">
              <p className={`text-base font-bold font-mono tabular-nums ${
                isLoading || isVerifying
                  ? 'animate-pulse text-slate-400'
                  : isLight
                    ? 'text-slate-900'
                    : 'text-white'
              }`}>
                {currentDisplayDate || 'N/A'}
              </p>
              {verifiedInfo && (
                <span className={`text-[11px] font-semibold flex items-center gap-1 shrink-0 ${
                  isLight ? 'text-emerald-700' : 'text-emerald-400'
                }`}>
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{lang === 'KO' ? '레지스트리 일치 확인됨' : 'Verified'}</span>
                </span>
              )}
            </div>
          </div>

          {/* New Date & Time Picker + Inline Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className={`text-xs font-bold flex items-center gap-1.5 ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                <Calendar className={`w-3.5 h-3.5 ${isLight ? 'text-indigo-600' : 'text-indigo-400'}`} />
                <span>{lang === 'KO' ? '새 설치 날짜 및 시간 선택' : 'Select New Date & Time'}</span>
              </label>
              <button
                type="button"
                onClick={setNow}
                className={`px-2.5 py-1 border text-[11px] font-semibold rounded-lg transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                  isLight
                    ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
                    : 'bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 border-indigo-500/30'
                }`}
              >
                <Clock className="w-3 h-3" />
                <span>{lang === 'KO' ? '현재 시간으로 설정' : 'Set to Now'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-stretch">
              <div className="sm:col-span-6">
                <input
                  type="datetime-local"
                  step="1"
                  value={newDate}
                  onChange={(e) => {
                    setNewDate(e.target.value);
                    setErrorMessage(null);
                    setVerificationStatus('idle');
                  }}
                  className={`w-full h-full border rounded-xl px-3 py-2 text-sm font-bold outline-none transition-colors font-mono tabular-nums ${
                    isLight
                      ? 'bg-slate-50 border-slate-300 focus:border-indigo-500 text-slate-900'
                      : 'bg-slate-800 border-indigo-500/30 focus:border-indigo-500 text-white'
                  }`}
                />
              </div>

              <div
                className={`sm:col-span-6 px-3 py-2 rounded-xl border flex items-center gap-2 min-w-0 ${
                  isLight
                    ? 'bg-indigo-50/70 border-indigo-200 text-indigo-950'
                    : 'bg-indigo-950/40 border-indigo-500/20 text-indigo-200'
                }`}
              >
                <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${isLight ? 'text-indigo-600' : 'text-indigo-400'}`} />
                <div className="min-w-0">
                  <span className={`text-[10px] block leading-tight ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                    {lang === 'KO' ? '설정 예정 일시 프리뷰' : 'Target Preview'}
                  </span>
                  <span className={`text-xs font-bold font-mono tabular-nums truncate block ${isLight ? 'text-slate-900' : 'text-white'}`}>
                    {getFormattedPreview() || (lang === 'KO' ? '날짜를 선택하세요' : 'Select date')}
                  </span>
                </div>
              </div>
            </div>

            {/* Side-by-Side Date & Time Presets */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className={`text-[11px] font-semibold shrink-0 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  {lang === 'KO' ? '날짜:' : 'Date:'}
                </span>
                <div className="flex gap-1 overflow-x-auto">
                  {[
                    { days: 30, ko: '1개월 전', en: '1M Ago' },
                    { days: 90, ko: '3개월 전', en: '3M Ago' },
                    { days: 180, ko: '6개월 전', en: '6M Ago' },
                    { days: 365, ko: '1년 전', en: '1Y Ago' }
                  ].map((item) => (
                    <button
                      key={item.days}
                      type="button"
                      onClick={() => setDateOffsetDays(item.days)}
                      className={`px-2 py-1 text-[11px] font-semibold rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        isLight
                          ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-white/5'
                      }`}
                    >
                      {lang === 'KO' ? item.ko : item.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center sm:justify-end gap-1.5 min-w-0">
                <span className={`text-[11px] font-semibold shrink-0 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  {lang === 'KO' ? '시간:' : 'Time:'}
                </span>
                <div className="flex gap-1 overflow-x-auto">
                  {[
                    { h: 9, m: 0, label: '09:00' },
                    { h: 12, m: 0, label: '12:00' },
                    { h: 14, m: 30, label: '14:30' },
                    { h: 18, m: 0, label: '18:00' }
                  ].map((t) => (
                    <button
                      key={t.label}
                      type="button"
                      onClick={() => setTimePreset(t.h, t.m)}
                      className={`px-2 py-1 text-[11px] font-mono tabular-nums font-semibold rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        isLight
                          ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-white/5'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Card Footer Actions */}
        <div
          className={`px-4 py-2.5 border-t flex items-center gap-2 ${
            isLight ? 'border-slate-200 bg-slate-50/90' : 'border-white/5 bg-slate-800/40'
          }`}
        >
          <button
            type="button"
            onClick={handleResetToSystemDefault}
            disabled={isProcessing || isVerifying}
            className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
              isLight
                ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-white/10'
            }`}
            title="Reset to default"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{lang === 'KO' ? '기본값 복원' : 'Reset'}</span>
          </button>

          <button
            type="button"
            onClick={handleImmediateVerify}
            disabled={isProcessing || isVerifying}
            className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
              isLight
                ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-white/10'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isVerifying ? 'animate-spin' : ''}`} />
            <span>{lang === 'KO' ? '즉시 확인' : 'Verify'}</span>
          </button>

          <button
            type="button"
            onClick={handleUpdate}
            disabled={isProcessing || !newDate}
            className="flex-1 min-h-[40px] px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2 whitespace-nowrap active:scale-[0.99] disabled:opacity-50 cursor-pointer"
          >
            {isProcessing ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>{lang === 'KO' ? '설치 날짜 변경 및 즉시 검증' : 'Save & Verify Immediately'}</span>
          </button>
        </div>
      </main>

      {/* Compact Developer, Copyright & Official Channel Footer */}
      <footer
        className={`w-full max-w-3xl mt-2 rounded-xl border px-4 py-2.5 text-[11px] transition-colors ${
          isLight
            ? 'bg-white/95 border-slate-200 text-slate-700 shadow-sm'
            : 'bg-slate-900/70 border-white/10 text-slate-300'
        }`}
      >
        <div className={`flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b ${isLight ? 'border-slate-200' : 'border-white/10'}`}>
          <span className={`font-bold tracking-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
            {lang === 'KO' ? '[제작자 및 공식 채널 안내]' : '[Creator & Official Channels]'}
          </span>
          <span className="font-mono text-[10px] opacity-75 tabular-nums">
            AhBi_OS_Install_Date{isLiteEdition ? ' Lite' : ''} v{CURRENT_APP_VERSION}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-x-4 gap-y-1 leading-snug">
          <div className="sm:col-span-4 flex items-center justify-between gap-1.5 min-w-0">
            <span className="opacity-70 shrink-0">{lang === 'KO' ? '개발자' : 'Developer'}</span>
            <span className={`font-semibold truncate ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
              {GITHUB_REPO_CONFIG.developer}
            </span>
          </div>

          <div className="sm:col-span-4 flex items-center justify-between gap-1.5 min-w-0">
            <span className="opacity-70 shrink-0">{lang === 'KO' ? '저작권' : 'Copyright'}</span>
            <span className={`font-semibold truncate ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
              © {GITHUB_REPO_CONFIG.copyright}
            </span>
          </div>

          <div className="sm:col-span-4 flex items-center justify-between gap-1.5 min-w-0">
            <span className="opacity-70 shrink-0">{lang === 'KO' ? '소속회사' : 'Company'}</span>
            <span className={`font-semibold truncate ${isLight ? 'text-slate-900' : 'text-slate-100'}`}>
              {GITHUB_REPO_CONFIG.companyName}
            </span>
          </div>

          <div className="sm:col-span-3 flex items-center justify-between gap-1.5 min-w-0">
            <span className="opacity-70 shrink-0">{lang === 'KO' ? '소속' : 'Website'}</span>
            <a
              href={GITHUB_REPO_CONFIG.companyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`font-mono underline truncate flex items-center gap-1 transition-colors ${
                isLight ? 'text-indigo-600 hover:text-indigo-500' : 'text-indigo-400 hover:text-indigo-300'
              }`}
            >
              <span className="truncate">{GITHUB_REPO_CONFIG.companyUrl.replace(/^https?:\/\//, '')}</span>
              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
            </a>
          </div>

          <div className="sm:col-span-5 flex items-center justify-between gap-1.5 min-w-0">
            <span className="opacity-70 shrink-0">{lang === 'KO' ? 'GitHub 저장소' : 'GitHub'}</span>
            <a
              href={GITHUB_REPO_CONFIG.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`font-mono underline truncate flex items-center gap-1 transition-colors ${
                isLight ? 'text-indigo-600 hover:text-indigo-500' : 'text-indigo-400 hover:text-indigo-300'
              }`}
              title={GITHUB_REPO_CONFIG.repoUrl}
            >
              <span className="truncate">{`${GITHUB_REPO_CONFIG.owner}/${GITHUB_REPO_CONFIG.repo}`}</span>
              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
            </a>
          </div>

          <div className="sm:col-span-4 flex items-center justify-between gap-1.5 min-w-0">
            <span className="opacity-70 shrink-0">{lang === 'KO' ? '공식 구글 블로그' : 'Blog'}</span>
            <a
              href={GITHUB_REPO_CONFIG.blogUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`font-mono underline truncate flex items-center gap-1 transition-colors ${
                isLight ? 'text-indigo-600 hover:text-indigo-500' : 'text-indigo-400 hover:text-indigo-300'
              }`}
            >
              <span className="truncate">{GITHUB_REPO_CONFIG.blogUrl.replace(/^https?:\/\//, '')}</span>
              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
            </a>
          </div>
        </div>
      </footer>

      {/* Auto Update Notification Modal */}
      <GitHubUpdateModal
        isOpen={isUpdateModalOpen}
        onClose={() => setIsUpdateModalOpen(false)}
        releaseInfo={updateRelease}
        lang={lang}
      />
    </div>
  );
}
