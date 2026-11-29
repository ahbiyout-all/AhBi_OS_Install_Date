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

  return (
    <div className={`min-h-screen ${activeTheme.bg} text-slate-100 flex flex-col items-center justify-center p-4 md:p-8 select-none font-sans`}>
      {/* Top Bar Controls */}
      <div className="w-full max-w-2xl mb-4 flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-600/30">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white">
              {lang === 'KO' ? 'AhBi_OS_Install_Date (설치일자 변경 & 검증)' : 'AhBi_OS_Install_Date (Changer & Verifier)'}
            </h1>
            <p className="text-[10px] text-slate-400 font-mono">HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* GitHub Update Check */}
          <button
            type="button"
            onClick={() => checkGitHubUpdates(true)}
            disabled={isCheckingUpdate}
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
              updateRelease
                ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/40'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-white/10'
            }`}
            title={lang === 'KO' ? 'GitHub 업데이트 확인' : 'Check GitHub Updates'}
          >
            <ArrowUpCircle className={`w-3.5 h-3.5 text-emerald-400 ${isCheckingUpdate ? 'animate-spin' : ''}`} />
            <span>v{CURRENT_APP_VERSION}</span>
            {updateRelease && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
            )}
          </button>

          {/* Language Toggle */}
          <button
            onClick={() => setLang(lang === 'KO' ? 'EN' : 'KO')}
            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-white/10 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-indigo-400" />
            {lang === 'KO' ? 'EN' : '한국어'}
          </button>

          {/* Theme Selector */}
          <button
            onClick={() => {
              const ids = THEMES.map(t => t.id);
              const nextId = ids[(ids.indexOf(themeId) + 1) % ids.length];
              setThemeId(nextId);
            }}
            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-white/10 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Switch Theme"
          >
            <Palette className="w-3.5 h-3.5 text-indigo-400" />
            {activeTheme.name.split(' ')[0]}
          </button>
        </div>
      </div>

      {/* Administrator Privilege Checker Banner */}
      <AdminPrivilegeChecker lang={lang} themeId={themeId} />

      {/* Main Container Card */}
      <div className={`w-full max-w-2xl ${activeTheme.card} ${activeTheme.border} border rounded-3xl shadow-2xl backdrop-blur-xl flex flex-col overflow-hidden`}>
        {/* Header */}
        <div className="p-6 border-b border-white/5 bg-slate-800/40 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-600/30">
              <Clock className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="font-extrabold text-white text-lg tracking-tight">
                {lang === 'KO' ? 'OS 설치 일시 정밀 제어 콘솔' : 'OS Install Date Precision Console'}
              </h2>
              <p className="text-xs text-slate-400">
                {lang === 'KO' ? '레지스트리 InstallDate / InstallTime 실시간 수정 및 즉시 검증' : 'Live Registry Modification & Instant Verification'}
              </p>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 bg-black/10">
          {/* Status Banners */}
          {verificationStatus === 'writing' && (
            <div className="p-4 bg-indigo-500/15 border border-indigo-500/30 rounded-2xl flex items-center gap-3 text-indigo-200 animate-pulse">
              <RefreshCw className="w-5 h-5 text-indigo-400 animate-spin shrink-0" />
              <div className="text-xs">
                <span className="font-bold text-indigo-300 block">
                  {lang === 'KO' ? '1단계: HKLM 레지스트리 쓰기 진행 중...' : 'Step 1: Writing to HKLM Registry...'}
                </span>
                <p className="text-[11px] text-indigo-200/80">InstallDate 및 InstallTime 키 동시 갱신 중</p>
              </div>
            </div>
          )}

          {verificationStatus === 'verifying' && (
            <div className="p-4 bg-amber-500/15 border border-amber-500/30 rounded-2xl flex items-center gap-3 text-amber-200 animate-pulse">
              <ShieldCheck className="w-5 h-5 text-amber-400 animate-spin shrink-0" />
              <div className="text-xs">
                <span className="font-bold text-amber-300 block">
                  {lang === 'KO' ? '2단계: 실시간 레지스트리 즉시 확인 및 무결성 검증 중...' : 'Step 2: Immediate Registry Verification Check in progress...'}
                </span>
                <p className="text-[11px] text-amber-200/80">레지스트리에 기록된 실제 타임스탬프 검증 중</p>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="p-4 bg-red-500/15 border border-red-500/40 rounded-2xl flex items-start gap-3 text-red-200">
              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <span className="font-bold text-red-300 block">
                  {lang === 'KO' ? '오류 발생' : 'Error Occurred'}
                </span>
                <p className="text-red-200/90 leading-relaxed font-mono text-[11px]">{errorMessage}</p>
              </div>
            </div>
          )}

          {successMessage && (
            <div className="p-4 bg-emerald-500/15 border border-emerald-500/40 rounded-2xl flex items-start gap-3 text-emerald-200 shadow-lg shadow-emerald-500/10">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <span className="font-bold text-emerald-300 block flex items-center gap-1.5">
                  {lang === 'KO' ? '즉시 반영 및 검증 완료' : 'Update & Immediate Verification Successful'}
                  <span className="px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 text-[9px] rounded font-mono">VERIFIED</span>
                </span>
                <p className="text-emerald-200/90 leading-relaxed text-[11px] font-mono">{successMessage}</p>
              </div>
            </div>
          )}

          {/* Current Registered Date Box */}
          <div className="p-4 bg-slate-800/60 border border-white/10 rounded-2xl shadow-sm">
            <div className="flex items-center justify-between mb-1">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                {lang === 'KO' ? '현재 레지스트리 저장 일시 (실시간 확인)' : 'CURRENT REGISTERED DATE & TIME'}
              </p>
              <button 
                onClick={handleImmediateVerify}
                disabled={isLoading || isVerifying || isProcessing}
                className="text-[10px] text-indigo-400 hover:text-indigo-300 font-bold flex items-center gap-1 transition-colors disabled:opacity-50 px-2 py-0.5 rounded-lg hover:bg-indigo-500/10 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${isLoading || isVerifying ? 'animate-spin' : ''}`} />
                {isVerifying ? (lang === 'KO' ? '검증 중...' : 'Verifying...') : (lang === 'KO' ? '지금 즉시 확인' : 'Verify Now')}
              </button>
            </div>
            <div className="flex items-baseline justify-between mt-1">
              <p className={`text-base font-black text-white font-mono ${isLoading || isVerifying ? 'animate-pulse text-slate-500' : ''}`}>
                {currentDisplayDate || 'N/A'}
              </p>
              {verifiedInfo && (
                <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  {lang === 'KO' ? '레지스트리 일치 확인됨' : 'Verified'}
                </span>
              )}
            </div>
          </div>

          {/* New Date & Time Picker */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-black text-slate-300 uppercase tracking-wider pl-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                {lang === 'KO' ? '새 설치 날짜 및 시간 선택' : 'SELECT NEW DATE & TIME'}
              </label>
              <button
                type="button"
                onClick={setNow}
                className="px-2.5 py-1 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-500/30 text-[11px] font-bold rounded-lg transition-all active:scale-95 flex items-center gap-1 cursor-pointer"
              >
                <Clock className="w-3 h-3" />
                {lang === 'KO' ? '현재 시간으로 설정' : 'Set to Now'}
              </button>
            </div>

            <div className="relative">
              <input 
                type="datetime-local"
                step="1"
                value={newDate}
                onChange={(e) => {
                  setNewDate(e.target.value);
                  setErrorMessage(null);
                  setVerificationStatus('idle');
                }}
                className="w-full bg-slate-800 border border-indigo-500/30 focus:border-indigo-500 rounded-2xl px-4 py-3.5 text-base text-white font-black outline-none transition-all shadow-inner font-mono"
              />
            </div>

            {/* Presets */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-500 font-bold uppercase shrink-0">
                  {lang === 'KO' ? '날짜 프리셋:' : 'Date:'}
                </span>
                <div className="flex gap-1.5 overflow-x-auto py-0.5">
                  <button type="button" onClick={() => setDateOffsetDays(30)} className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 cursor-pointer">{lang === 'KO' ? '1개월 전' : '1 Mo Ago'}</button>
                  <button type="button" onClick={() => setDateOffsetDays(90)} className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 cursor-pointer">{lang === 'KO' ? '3개월 전' : '3 Mo Ago'}</button>
                  <button type="button" onClick={() => setDateOffsetDays(180)} className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 cursor-pointer">{lang === 'KO' ? '6개월 전' : '6 Mo Ago'}</button>
                  <button type="button" onClick={() => setDateOffsetDays(365)} className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 cursor-pointer">{lang === 'KO' ? '1년 전' : '1 Yr Ago'}</button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10px] text-slate-500 font-bold uppercase shrink-0">
                  {lang === 'KO' ? '시간 프리셋:' : 'Time:'}
                </span>
                <div className="flex gap-1.5 overflow-x-auto py-0.5">
                  <button type="button" onClick={() => setTimePreset(9, 0)} className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 cursor-pointer">09:00</button>
                  <button type="button" onClick={() => setTimePreset(12, 0)} className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 cursor-pointer">12:00</button>
                  <button type="button" onClick={() => setTimePreset(14, 30)} className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 cursor-pointer">14:30</button>
                  <button type="button" onClick={() => setTimePreset(18, 0)} className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 cursor-pointer">18:00</button>
                </div>
              </div>
            </div>

            {getFormattedPreview() && (
              <div className="p-3 bg-indigo-950/40 border border-indigo-500/20 rounded-xl text-indigo-200 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                <div>
                  <span className="text-[10px] text-slate-400 block">{lang === 'KO' ? '설정 예정 일시 프리뷰:' : 'Target Preview:'}</span>
                  <span className="font-bold text-white font-mono">{getFormattedPreview()}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-6 border-t border-white/5 bg-slate-800/40 flex items-center gap-3">
          <button 
            onClick={handleResetToSystemDefault}
            disabled={isProcessing || isVerifying}
            className="px-4 py-4 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white text-xs font-bold rounded-2xl border border-white/5 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Reset to default"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{lang === 'KO' ? '기본값 복원' : 'Reset'}</span>
          </button>

          <button 
            onClick={handleImmediateVerify}
            disabled={isProcessing || isVerifying}
            className="px-4 py-4 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-2xl border border-white/10 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isVerifying ? 'animate-spin' : ''}`} />
            {lang === 'KO' ? '즉시 확인' : 'Verify'}
          </button>

          <button 
            onClick={handleUpdate}
            disabled={isProcessing || !newDate}
            className="flex-1 py-4 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase rounded-2xl transition-all shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2.5 active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            {isProcessing ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            {lang === 'KO' ? '설치 날짜 변경 및 즉시 검증' : 'SAVE & VERIFY IMMEDIATELY'}
          </button>
        </div>
      </div>

      {/* Developer, Copyright & Official Channel Footer */}
      <footer
        className={`w-full max-w-2xl mt-4 rounded-2xl border p-4 text-[11px] transition-colors ${
          themeId === 'frost'
            ? 'bg-white/90 border-slate-200 text-slate-700 shadow-sm'
            : 'bg-slate-900/70 border-white/10 text-slate-300'
        }`}
      >
        <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-current/10">
          <span className={`font-bold tracking-tight ${themeId === 'frost' ? 'text-slate-900' : 'text-white'}`}>
            {lang === 'KO' ? '[제작자 및 공식 채널 안내]' : '[Creator & Official Channels]'}
          </span>
          <span className="font-mono text-[10px] opacity-75">
            AhBi_OS_Install_Date v{CURRENT_APP_VERSION}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 leading-relaxed">
          <div className="flex items-center justify-between gap-2">
            <span className="opacity-70 shrink-0">{lang === 'KO' ? '개발자' : 'Developer'}</span>
            <span className={`font-semibold ${themeId === 'frost' ? 'text-slate-900' : 'text-slate-100'}`}>
              {GITHUB_REPO_CONFIG.developer}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="opacity-70 shrink-0">{lang === 'KO' ? '저작권' : 'Copyright'}</span>
            <span className={`font-semibold ${themeId === 'frost' ? 'text-slate-900' : 'text-slate-100'}`}>
              © {GITHUB_REPO_CONFIG.copyright}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="opacity-70 shrink-0">{lang === 'KO' ? '소속회사' : 'Company'}</span>
            <span className={`font-semibold truncate ${themeId === 'frost' ? 'text-slate-900' : 'text-slate-100'}`}>
              {GITHUB_REPO_CONFIG.companyName}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="opacity-70 shrink-0">{lang === 'KO' ? '소속' : 'Website'}</span>
            <a
              href={GITHUB_REPO_CONFIG.companyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`font-mono underline truncate flex items-center gap-1 transition-colors ${
                themeId === 'frost' ? 'text-indigo-600 hover:text-indigo-500' : 'text-indigo-400 hover:text-indigo-300'
              }`}
            >
              {GITHUB_REPO_CONFIG.companyUrl}
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>

          <div className="flex items-center justify-between gap-2 sm:col-span-2">
            <span className="opacity-70 shrink-0">{lang === 'KO' ? 'GitHub 저장소' : 'GitHub Repository'}</span>
            <a
              href={GITHUB_REPO_CONFIG.profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`font-mono underline truncate flex items-center gap-1 transition-colors ${
                themeId === 'frost' ? 'text-indigo-600 hover:text-indigo-500' : 'text-indigo-400 hover:text-indigo-300'
              }`}
              title={GITHUB_REPO_CONFIG.repoUrl}
            >
              {GITHUB_REPO_CONFIG.profileUrl}
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>

          <div className="flex items-center justify-between gap-2 sm:col-span-2">
            <span className="opacity-70 shrink-0">{lang === 'KO' ? '공식 구글 블로그' : 'Official Google Blog'}</span>
            <a
              href={GITHUB_REPO_CONFIG.blogUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`font-mono underline truncate flex items-center gap-1 transition-colors ${
                themeId === 'frost' ? 'text-indigo-600 hover:text-indigo-500' : 'text-indigo-400 hover:text-indigo-300'
              }`}
            >
              {GITHUB_REPO_CONFIG.blogUrl}
              <ExternalLink className="w-3 h-3 shrink-0" />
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
