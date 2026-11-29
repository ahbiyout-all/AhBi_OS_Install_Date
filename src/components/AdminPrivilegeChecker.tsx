import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, ShieldCheck, RefreshCw } from 'lucide-react';
import { systemApi } from '@/services/systemApi';

interface AdminPrivilegeCheckerProps {
  lang: 'KO' | 'EN';
  themeId: string;
  onPrivilegeChange?: (isAdmin: boolean) => void;
}

export const AdminPrivilegeChecker: React.FC<AdminPrivilegeCheckerProps> = ({
  lang,
  themeId,
  onPrivilegeChange,
}) => {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [isChecking, setIsChecking] = useState<boolean>(true);
  const [isElevating, setIsElevating] = useState<boolean>(false);
  const [elevateError, setElevateError] = useState<string | null>(null);

  const checkPrivilege = useCallback(async () => {
    setIsChecking(true);
    setElevateError(null);
    try {
      const elevated = await systemApi.checkIsAdmin();
      setIsAdmin(elevated);
      onPrivilegeChange?.(elevated);
    } catch {
      setIsAdmin(false);
      onPrivilegeChange?.(false);
    } finally {
      setIsChecking(false);
    }
  }, [onPrivilegeChange]);

  useEffect(() => {
    let active = true;
    const runInitialCheck = async () => {
      setIsChecking(true);
      try {
        const elevated = await systemApi.checkIsAdmin();
        if (!active) return;
        setIsAdmin(elevated);
        onPrivilegeChange?.(elevated);
      } catch {
        if (!active) return;
        setIsAdmin(false);
        onPrivilegeChange?.(false);
      } finally {
        if (active) setIsChecking(false);
      }
    };
    runInitialCheck();
    return () => {
      active = false;
    };
  }, [onPrivilegeChange]);

  const handleRestartAsAdmin = async () => {
    setIsElevating(true);
    setElevateError(null);
    try {
      const ok = await systemApi.restartAsAdmin();
      if (!ok) {
        setElevateError(
          lang === 'KO'
            ? '관리자 권한 승격 요청이 취소되었거나 현재 환경에서 지원되지 않습니다.'
            : 'Elevation request was cancelled or is not supported in this environment.'
        );
      }
    } catch (err: any) {
      setElevateError(
        err?.message ||
          (lang === 'KO'
            ? '관리자 권한으로 다시 시작하지 못했습니다.'
            : 'Failed to restart with administrator privileges.')
      );
    } finally {
      setIsElevating(false);
    }
  };

  if (isAdmin === null || isAdmin === true) {
    return null;
  }

  const isLight = themeId === 'frost';

  return (
    <div
      role="alert"
      aria-live="polite"
      className={`w-full max-w-3xl mb-2 rounded-xl border px-3.5 py-2 transition-colors ${
        isLight
          ? 'bg-amber-50 border-amber-300 text-amber-950 shadow-sm'
          : 'bg-amber-950/45 border-amber-500/40 text-amber-100'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div
            className={`p-1.5 rounded-lg shrink-0 ${
              isLight ? 'bg-amber-100 text-amber-700' : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <h3
                className={`text-xs font-bold leading-snug ${
                  isLight ? 'text-amber-950' : 'text-amber-200'
                }`}
              >
                {lang === 'KO' ? '관리자 권한 필요' : 'Administrator Privileges Required'}
              </h3>
              <p
                className={`text-[11px] leading-snug ${
                  isLight ? 'text-amber-900/90' : 'text-amber-100/85'
                }`}
              >
                {lang === 'KO'
                  ? 'HKLM 레지스트리(InstallDate / InstallTime) 쓰기를 위해 관리자 권한으로 실행해 주세요.'
                  : 'Elevated Administrator rights are required to write HKLM registry keys.'}
              </p>
            </div>
            {elevateError && (
              <p
                className={`text-[11px] font-medium pt-0.5 ${
                  isLight ? 'text-red-700' : 'text-red-300'
                }`}
              >
                {elevateError}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={checkPrivilege}
            disabled={isChecking || isElevating}
            className={`min-h-[34px] px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              isLight
                ? 'bg-white hover:bg-amber-100/70 text-amber-900 border-amber-300'
                : 'bg-slate-900/70 hover:bg-slate-800 text-amber-200 border-amber-500/30'
            }`}
          >
            <RefreshCw className={`w-3 h-3 ${isChecking ? 'animate-spin' : ''}`} />
            <span>{lang === 'KO' ? '다시 확인' : 'Re-check'}</span>
          </button>

          <button
            type="button"
            onClick={handleRestartAsAdmin}
            disabled={isElevating || isChecking}
            className="min-h-[34px] px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition-colors shadow-sm cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            {isElevating ? (
              <RefreshCw className="w-3 h-3 animate-spin" />
            ) : (
              <ShieldCheck className="w-3 h-3" />
            )}
            <span>
              {isElevating
                ? lang === 'KO'
                  ? '승격 중...'
                  : 'Elevating...'
                : lang === 'KO'
                  ? '관리자 재실행'
                  : 'Restart Admin'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
