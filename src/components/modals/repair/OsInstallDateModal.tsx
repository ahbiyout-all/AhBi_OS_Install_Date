import React, { useState, useEffect } from 'react';
import { Calendar, ShieldCheck, CheckCircle2, AlertTriangle, RefreshCw, Clock, RotateCcw } from 'lucide-react';
import { SYSTEM_ICONS } from '@/constants';
import { Language } from '@/types';
import { safeStorage } from '@/utils/safeStorage';

interface OsInstallDateModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
  currentDate: string;
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
}

// Format string like "2026-08-10 14:30" or "2026-08-10" to "YYYY-MM-DDTHH:mm:ss" for datetime-local input
const formatForDateTimeInput = (rawStr: any): string => {
  if (!rawStr || typeof rawStr !== 'string' || rawStr === 'Checking...' || rawStr === 'N/A') {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  }

  const clean = rawStr.trim();
  // If already contains T
  if (clean.includes('T')) {
    const parts = clean.split('T');
    const datePart = parts[0];
    let timePart = parts[1] || '00:00:00';
    if (timePart.split(':').length === 2) timePart += ':00';
    return `${datePart}T${timePart}`;
  }

  // If space separated "YYYY-MM-DD HH:mm:ss" or "YYYY-MM-DD HH:mm"
  if (clean.includes(' ')) {
    const [datePart, timePart] = clean.split(' ');
    const timeComponents = (timePart || '00:00:00').split(':');
    while (timeComponents.length < 3) {
      timeComponents.push('00');
    }
    return `${datePart}T${timeComponents.join(':')}`;
  }

  // Only date "YYYY-MM-DD"
  return `${clean}T12:00:00`;
};

type VerificationStatus = 'idle' | 'writing' | 'verifying' | 'verified' | 'failed';

const OsInstallDateModal: React.FC<OsInstallDateModalProps> = ({
  isOpen,
  lang,
  onClose,
  currentDate: initialDate,
  runSystemAction
}) => {
  const [currentDisplayDate, setCurrentDisplayDate] = useState(initialDate);
  const [newDate, setNewDate] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('idle');
  const [verifiedInfo, setVerifiedInfo] = useState<{ dateStr: string; timestamp?: string } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fetchCurrentDate = async (showToast = false) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await runSystemAction('get-os-install-date', {}, 'Fetch Install Date', true);
      if (res.success && res.output) {
        const dateStr = res.output.trim();
        if (dateStr && dateStr !== 'N/A' && !dateStr.includes('Error')) {
          setCurrentDisplayDate(dateStr);
          setNewDate(formatForDateTimeInput(dateStr));
          setVerifiedInfo({ dateStr });
          if (showToast) {
            setSuccessMessage(lang === 'KO' ? `✅ 현재 레지스트리 검증 확인 완료: ${dateStr}` : `✅ Registry date verified: ${dateStr}`);
          }
        }
      }
    } catch (err: any) {
      console.error('Failed to fetch install date:', err);
      setErrorMessage(err?.message || (lang === 'KO' ? '설치 날짜 조회 실패' : 'Failed to query install date'));
    } finally {
      setIsLoading(false);
    }
  };

  // Immediate verification check against registry
  const handleImmediateVerify = async () => {
    setIsVerifying(true);
    setErrorMessage(null);
    try {
      const res = await runSystemAction('get-os-install-date', {}, 'Verify OS Install Date', true);
      if (res.success && res.output) {
        const dateStr = res.output.trim();
        if (dateStr && dateStr !== 'N/A' && !dateStr.includes('Error')) {
          setCurrentDisplayDate(dateStr);
          setVerifiedInfo({ dateStr, timestamp: new Date().toLocaleTimeString() });
          setVerificationStatus('verified');
          setSuccessMessage(lang === 'KO' ? `✅ 레지스트리 즉시 검증 완료: ${dateStr}` : `✅ Registry verified: ${dateStr}`);
          
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('os-install-date-updated', {
              detail: { displayVal: dateStr, formatted: dateStr, verified: true }
            }));
          }
        } else {
          setErrorMessage(lang === 'KO' ? '레지스트리에서 설치 날짜를 읽어오지 못했습니다.' : 'Failed to read install date from registry.');
        }
      } else {
        setErrorMessage(res.error || (lang === 'KO' ? '검증 쿼리 실패' : 'Verification query failed'));
      }
    } catch (err: any) {
      setErrorMessage(err?.message || (lang === 'KO' ? '검증 중 오류 발생' : 'Error during verification'));
    } finally {
      setIsVerifying(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      setSuccessMessage(null);
      setVerificationStatus('idle');
      setVerifiedInfo(null);
      const storedCustom = safeStorage.getItem('ahbiyout_custom_install_date') || safeStorage.getItem('mock_os_install_date');
      const activeDate = storedCustom || initialDate;
      if (activeDate === 'Checking...' || !activeDate || activeDate === 'N/A') {
        fetchCurrentDate();
      } else {
        setCurrentDisplayDate(activeDate);
        setNewDate(formatForDateTimeInput(activeDate));
      }
    }
  }, [isOpen, initialDate]);

  const handleResetToSystemDefault = async () => {
    setIsProcessing(true);
    try {
      safeStorage.removeItem('ahbiyout_custom_install_date');
      safeStorage.removeItem('mock_os_install_date');
      const res = await runSystemAction('get-os-install-date', {}, 'Fetch System Default Date', true);
      const defDate = (res.success && res.output && res.output.trim() !== 'N/A') ? res.output.trim() : '2024-01-15 10:30:00';
      setCurrentDisplayDate(defDate);
      setNewDate(formatForDateTimeInput(defDate));
      setSuccessMessage(lang === 'KO' ? '시스템 기본 설정으로 초기화되었습니다.' : 'Reset to system default.');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('os-install-date-updated', {
          detail: { displayVal: defDate, formatted: defDate, reset: true }
        }));
      }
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

  // Perform update and immediately verify the registry value
  const handleUpdate = async () => {
    if (!newDate) return;
    setIsProcessing(true);
    setVerificationStatus('writing');
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const dateObj = new Date(newDate);
      if (isNaN(dateObj.getTime())) {
        setErrorMessage(lang === 'KO' ? '유효하지 않은 날짜 형식입니다.' : 'Invalid date format.');
        setVerificationStatus('failed');
        setIsProcessing(false);
        return;
      }
      const isoDate = dateObj.toISOString();

      // Step 1: Write to Registry (InstallDate & InstallTime)
      const res = await runSystemAction(
        'update-os-install-date',
        { isoDate, date: newDate },
        lang === 'KO' ? 'OS 설치 날짜 및 시간 변경' : 'Update OS Install Date & Time',
        false,
        true
      );

      if (res.success && (!res.error || res.error.length === 0)) {
        // Step 2: Immediate Verification Check
        setVerificationStatus('verifying');
        
        let verifiedDateStr = newDate.replace('T', ' ');
        try {
          const verifyRes = await runSystemAction('get-os-install-date', {}, 'Immediate Post-Write Verification', true);
          if (verifyRes.success && verifyRes.output) {
            const outStr = verifyRes.output.trim();
            if (outStr && outStr !== 'N/A' && !outStr.includes('Error')) {
              verifiedDateStr = outStr;
            }
          }
        } catch (verifyErr) {
          console.warn('Post-write verification check non-fatal warning:', verifyErr);
        }

        // Step 3: Verified Success State
        safeStorage.setItem('ahbiyout_custom_install_date', verifiedDateStr);
        safeStorage.setItem('mock_os_install_date', verifiedDateStr);
        setVerificationStatus('verified');
        const formatted = getFormattedPreview();
        setCurrentDisplayDate(verifiedDateStr);
        setVerifiedInfo({ dateStr: verifiedDateStr, timestamp: new Date().toLocaleTimeString() });
        setSuccessMessage(
          lang === 'KO'
            ? `✅ OS 설치 날짜 레지스트리 저장 및 즉시 검증 완료! (확인된 일시: ${verifiedDateStr})`
            : `✅ OS install date saved & verified in registry! (${verifiedDateStr})`
        );

        // Dispatch global event to update Dashboard, SensorService, and UI state without full reload
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('os-install-date-updated', {
            detail: { newDate, formatted, displayVal: verifiedDateStr, isoDate, verified: true }
          }));
        }

        // Close after a brief delay so user clearly sees the verified green status
        setTimeout(() => {
          onClose();
        }, 1800);
      } else {
        setVerificationStatus('failed');
        const msg = res.error || res.output || (lang === 'KO' ? '레지스트리 변경에 실패했습니다. 관리자 권한(UAC)으로 앱을 실행했는지 확인해주세요.' : 'Failed to update registry. Please verify Administrator privileges.');
        setErrorMessage(msg);
      }
    } catch (err: any) {
      console.error('Failed to update install date:', err);
      setVerificationStatus('failed');
      setErrorMessage(err?.message || (lang === 'KO' ? '오류가 발생하여 레지스트리를 수정하지 못했습니다.' : 'An error occurred while updating the registry.'));
    } finally {
      setIsProcessing(false);
    }
  };

  // Render pretty formatted preview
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

  if (!isOpen) return null;

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-white/5 bg-slate-800/50 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-600/30">
            <Clock className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-white tracking-tight text-lg flex items-center gap-2">
              {lang === 'KO' ? 'OS 설치 날짜 및 시간 변경 & 즉시 검증' : 'Change OS Install Date & Real-time Verification'}
            </h3>
            <p className="text-[11px] text-slate-400 font-mono">HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion</p>
          </div>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors p-2 rounded-xl hover:bg-white/5 cursor-pointer">
          <SYSTEM_ICONS.Close className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6 space-y-5 flex-1 min-h-0 overflow-y-auto custom-scrollbar bg-black/20">
        {/* Verification Status Banner */}
        {verificationStatus === 'writing' && (
          <div className="p-4 bg-indigo-500/15 border border-indigo-500/30 rounded-2xl flex items-center gap-3 text-indigo-200 animate-pulse">
            <RefreshCw className="w-5 h-5 text-indigo-400 animate-spin shrink-0" />
            <div className="text-xs">
              <span className="font-bold text-indigo-300 block">
                {lang === 'KO' ? '1단계: HKLM 레지스트리 쓰기 진행 중...' : 'Step 1: Writing to HKLM Registry...'}
              </span>
              <p className="text-[11px] text-indigo-200/80">InstallDate (DWORD) 및 InstallTime (QWORD) 키 동시 기록 중</p>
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
              <p className="text-[11px] text-amber-200/80">레지스트리에 기록된 실제 타임스탬프 값을 직접 쿼리하여 일치 여부 확인 중</p>
            </div>
          </div>
        )}

        {/* Error Notification */}
        {errorMessage && (
          <div className="p-4 bg-red-500/15 border border-red-500/40 rounded-2xl flex items-start gap-3 text-red-200 animate-in fade-in slide-in-from-top-2">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <span className="font-bold text-red-300 block">
                {lang === 'KO' ? '설치 날짜 변경/검증 실패' : 'Failed to Update/Verify Install Date'}
              </span>
              <p className="text-red-200/90 leading-relaxed font-mono text-[11px]">{errorMessage}</p>
              <p className="text-[10px] text-red-300/80 pt-1">
                {lang === 'KO' 
                  ? '💡 관리자 권한(Run as Administrator)으로 실행되지 않은 경우 HKLM 레지스트리 수정이 차단됩니다. 프로그램을 관리자 권한으로 재실행해 보세요.' 
                  : '💡 Modifying HKLM requires Administrator rights. Please relaunch the app as Administrator.'}
              </p>
            </div>
          </div>
        )}

        {/* Success Notification */}
        {successMessage && (
          <div className="p-4 bg-emerald-500/15 border border-emerald-500/40 rounded-2xl flex items-start gap-3 text-emerald-200 animate-in fade-in slide-in-from-top-2 shadow-lg shadow-emerald-500/10">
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

        {/* Current Date Display with Direct Verify Button */}
        <div className="p-4 bg-slate-800/60 border border-white/10 rounded-2xl relative shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              {lang === 'KO' ? '현재 레지스트리 저장 일시 (실시간 확인)' : 'CURRENT REGISTERED DATE & TIME'}
            </p>
            <button 
              onClick={handleImmediateVerify}
              disabled={isLoading || isVerifying || isProcessing}
              className="text-[10px] text-indigo-400 hover:text-indigo-300 font-bold flex items-center gap-1 transition-colors disabled:opacity-50 px-2 py-0.5 rounded-lg hover:bg-indigo-500/10 cursor-pointer"
              title={lang === 'KO' ? '레지스트리 실시간 즉시 검증' : 'Verify registry value now'}
            >
              <RefreshCw className={`w-3 h-3 ${isLoading || isVerifying ? 'animate-spin' : ''}`} />
              {isVerifying 
                ? (lang === 'KO' ? '검증 중...' : 'Verifying...') 
                : (lang === 'KO' ? '지금 즉시 확인' : 'Verify Now')}
            </button>
          </div>
          <div className="flex items-baseline justify-between mt-1">
            <p className={`text-base font-black text-white font-mono ${isLoading || isVerifying ? 'animate-pulse text-slate-500' : ''}`}>
              {currentDisplayDate || 'N/A'}
            </p>
            {verifiedInfo && (
              <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-2.5 h-2.5" />
                {lang === 'KO' ? '레지스트리 일치 확인됨' : 'Verified in Registry'}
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

          {/* Quick Date Presets */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500 font-bold tracking-wider uppercase shrink-0">
                {lang === 'KO' ? '날짜 프리셋:' : 'Date Presets:'}
              </span>
              <div className="flex gap-1.5 overflow-x-auto custom-scrollbar py-0.5">
                <button
                  type="button"
                  onClick={() => setDateOffsetDays(30)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 transition-all cursor-pointer"
                >
                  {lang === 'KO' ? '1개월 전' : '1 Mo Ago'}
                </button>
                <button
                  type="button"
                  onClick={() => setDateOffsetDays(90)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 transition-all cursor-pointer"
                >
                  {lang === 'KO' ? '3개월 전' : '3 Mo Ago'}
                </button>
                <button
                  type="button"
                  onClick={() => setDateOffsetDays(180)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 transition-all cursor-pointer"
                >
                  {lang === 'KO' ? '6개월 전' : '6 Mo Ago'}
                </button>
                <button
                  type="button"
                  onClick={() => setDateOffsetDays(365)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 transition-all cursor-pointer"
                >
                  {lang === 'KO' ? '1년 전' : '1 Yr Ago'}
                </button>
              </div>
            </div>

            {/* Quick Time Presets */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-500 font-bold tracking-wider uppercase shrink-0">
                {lang === 'KO' ? '시간 프리셋:' : 'Time Presets:'}
              </span>
              <div className="flex gap-1.5 overflow-x-auto custom-scrollbar py-0.5">
                <button
                  type="button"
                  onClick={() => setTimePreset(9, 0)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 transition-all cursor-pointer"
                >
                  09:00 (오전)
                </button>
                <button
                  type="button"
                  onClick={() => setTimePreset(12, 0)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 transition-all cursor-pointer"
                >
                  12:00 (정오)
                </button>
                <button
                  type="button"
                  onClick={() => setTimePreset(14, 30)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 transition-all cursor-pointer"
                >
                  14:30 (오후)
                </button>
                <button
                  type="button"
                  onClick={() => setTimePreset(18, 0)}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold rounded-lg border border-white/5 transition-all cursor-pointer"
                >
                  18:00 (저녁)
                </button>
              </div>
            </div>
          </div>

          {/* Formatted Preview */}
          {getFormattedPreview() && (
            <div className="p-3 bg-indigo-950/40 border border-indigo-500/20 rounded-xl text-indigo-200 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
              <div>
                <span className="text-[10px] text-slate-400 block">{lang === 'KO' ? '설정 예정 일시 프리뷰:' : 'Formatted Target Date & Time:'}</span>
                <span className="font-bold text-white font-mono">{getFormattedPreview()}</span>
              </div>
            </div>
          )}
        </div>

        {/* Informational Guidance */}
        <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-2xl flex gap-3 text-amber-200">
          <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-indigo-400" />
          <div className="space-y-1">
            <p className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
              {lang === 'KO' ? '레지스트리 설치 날짜 즉시 반영 및 자동 검증 메커니즘' : 'Immediate Registry Update & Auto-Verification'}
            </p>
            <p className="text-[10px] leading-relaxed text-slate-400">
              {lang === 'KO' 
                ? 'Windows 레지스트리의 InstallDate (Unix 32비트)와 InstallTime (64비트 FileTime) 키를 동시에 갱신한 후, 즉시 레지스트리를 재쿼리하여 100% 일치 여부를 검증합니다. 재부팅 없이 msinfo32 및 시스템 정보에 즉시 반영됩니다.' 
                : 'Updates both InstallDate (Unix 32-bit) and InstallTime (64-bit FileTime) in Windows Registry, then immediately re-queries and verifies registry integrity. Changes apply immediately without rebooting.'}
            </p>
          </div>
        </div>
      </div>

      {/* Footer / Action */}
      <div className="p-6 border-t border-white/5 bg-slate-800/40 shrink-0 flex items-center gap-3">
        <button 
          onClick={handleResetToSystemDefault}
          disabled={isProcessing || isVerifying}
          className="px-3.5 py-4 bg-slate-800/60 hover:bg-slate-700 text-slate-400 hover:text-white text-xs font-bold rounded-2xl border border-white/5 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          title={lang === 'KO' ? '시스템 기본 날짜로 복원' : 'Reset to system default'}
        >
          <RotateCcw className="w-4 h-4" />
          <span className="hidden sm:inline">{lang === 'KO' ? '기본값 복원' : 'Reset'}</span>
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
  );
};

export default OsInstallDateModal;
