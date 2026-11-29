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
      className={`w-full max-w-2xl mb-4 rounded-2xl border p-4 transition-colors ${
        isLight
          ? 'bg-amber-50 border-amber-300 text-amber-950 shadow-sm'
          : 'bg-amber-950/45 border-amber-500/40 text-amber-100'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`p-2 rounded-xl shrink-0 mt-0.5 ${
              isLight ? 'bg-amber-100 text-amber-700' : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            <ShieldAlert className="w-5 h-5" />
          </div>

          <div className="space-y-1 min-w-0">
            <h3
              className={`text-sm font-bold leading-snug ${
                isLight ? 'text-amber-950' : 'text-amber-200'
              }`}
            >
              {lang === 'KO' ? '관리자 권한이 필요합니다' : 'Administrator Privileges Required'}
            </h3>
            <p
              className={`text-xs leading-relaxed ${
                isLight ? 'text-amber-900/90' : 'text-amber-100/85'
              }`}
            >
              {lang === 'KO'
                ? 'HKLM 시스템 레지스트리(InstallDate / InstallTime)를 변경하려면 관리자 권한이 필요합니다. 일반 권한으로 실행 중이므로 레지스트리 쓰기가 거부될 수 있습니다.'
                : 'Elevated Administrator privileges are required to modify HKLM registry keys (InstallDate / InstallTime). Registry writes may fail under standard permissions.'}
            </p>
            {elevateError && (
              <p
                className={`text-[11px] font-medium pt-1 ${
                  isLight ? 'text-red-700' : 'text-red-300'
                }`}
              >
                {elevateError}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 sm:pt-0.5">
          <button
            type="button"
            onClick={checkPrivilege}
            disabled={isChecking || isElevating}
            className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              isLight
                ? 'bg-white hover:bg-amber-100/70 text-amber-900 border-amber-300'
                : 'bg-slate-900/70 hover:bg-slate-800 text-amber-200 border-amber-500/30'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
            <span>{lang === 'KO' ? '다시 확인' : 'Re-check'}</span>
          </button>

          <button
            type="button"
            onClick={handleRestartAsAdmin}
            disabled={isElevating || isChecking}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors shadow-sm cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            {isElevating ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5" />
            )}
            <span>
              {isElevating
                ? lang === 'KO'
                  ? '권한 요청 중...'
                  : 'Elevating...'
                : lang === 'KO'
                  ? '관리자 권한으로 재실행'
                  : 'Restart as Admin'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
