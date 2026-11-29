import React, { useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  X,
  ArrowUpCircle,
  Tag,
  FolderGit2,
  BookOpen,
  Building2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  HardDrive,
} from 'lucide-react';
import {
  GitHubReleaseInfo,
  GITHUB_REPO_CONFIG,
  CURRENT_APP_VERSION,
  PortableUpdateProgress,
  gitHubUpdaterService,
} from '@/services/gitHubUpdaterService';
import { systemApi } from '@/services/systemApi';

interface GitHubUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  releaseInfo: GitHubReleaseInfo | null;
  lang: 'KO' | 'EN';
}

export const GitHubUpdateModal: React.FC<GitHubUpdateModalProps> = ({
  isOpen,
  onClose,
  releaseInfo,
  lang,
}) => {
  const [isUpdating, setIsUpdating] = useState(false);
  const [progress, setProgress] = useState<PortableUpdateProgress | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [updateStatusMsg, setUpdateStatusMsg] = useState<string | null>(null);
  const [runtimeEnv, setRuntimeEnv] = useState<{
    runtime: 'electron' | 'tauri' | 'web';
    isPackaged: boolean;
    isPortable: boolean;
    exePath: string | null;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setIsUpdating(false);
    setProgress(null);
    setUpdateError(null);
    setUpdateStatusMsg(null);
    systemApi.getRuntimeEnv().then(setRuntimeEnv).catch(() => {});
  }, [isOpen, releaseInfo?.tag_name]);

  if (!isOpen || !releaseInfo) return null;

  const latestVersion = releaseInfo.tag_name.replace(/^v/i, '');
  const isLiteRuntime = runtimeEnv?.runtime === 'tauri';
  const isInstalledRuntime = runtimeEnv?.runtime === 'electron' && runtimeEnv.isPackaged && !runtimeEnv.isPortable;
  const { asset: portableAsset, updateMode } = gitHubUpdaterService.getSelfUpdateTarget(releaseInfo, runtimeEnv);
  const manualDownloadUrl = portableAsset?.browser_download_url || releaseInfo.html_url || GITHUB_REPO_CONFIG.releasesUrl;
  const releasePageUrl = releaseInfo.html_url || GITHUB_REPO_CONFIG.releasesUrl;
  const sizeMb = portableAsset ? (portableAsset.size / (1024 * 1024)).toFixed(1) : null;
  const canSelfReplace = !!portableAsset?.browser_download_url;

  const handleDismiss = () => {
    if (isUpdating) return;
    gitHubUpdaterService.dismissVersion(releaseInfo.tag_name);
    onClose();
  };

  const handleConfirmPortableUpdate = async () => {
    setIsUpdating(true);
    setUpdateError(null);
    setUpdateStatusMsg(null);
    setProgress({ stage: 'downloading', percent: 0 });

    const res = await gitHubUpdaterService.executePortableSelfUpdate(
      releaseInfo,
      (p) => {
        setProgress(p);
      },
      runtimeEnv
    );

    if (res.success) {
      setProgress({ stage: 'replacing', percent: 100, targetPath: res.targetPath });
      setUpdateStatusMsg(
        updateMode === 'installer'
          ? lang === 'KO'
            ? '새 설치 파일 검증 완료! 무인 설치 업그레이드를 실행하고 앱을 자동으로 다시 시작합니다...'
            : 'Installer verified! Running silent self-upgrade and relaunching...'
          : lang === 'KO'
            ? '새 실행 파일 검증 완료! 현재 파일을 셀프 교체하고 자동으로 다시 실행합니다...'
            : 'New binary verified! Self-replacing executable and relaunching...'
      );
    } else {
      setIsUpdating(false);
      setUpdateError(res.error || (lang === 'KO' ? '업데이트 실행 중 오류가 발생했습니다.' : 'Update failed.'));
    }
  };

  const getStageLabel = (stage?: string) => {
    if (stage === 'verifying') {
      return lang === 'KO' ? '2단계: 실행 파일(PE) 무결성 검증 중...' : 'Step 2: Verifying PE binary integrity...';
    }
    if (stage === 'replacing') {
      return updateMode === 'installer'
        ? lang === 'KO'
          ? '3단계: 무인 인스톨러 업그레이드 및 재실행 중...'
          : 'Step 3: Running silent installer upgrade & relaunching...'
        : lang === 'KO'
          ? '3단계: 실행 파일 셀프 교체 및 재실행 중...'
          : 'Step 3: Self-replacing executable & relaunching...';
    }
    return lang === 'KO' ? '1단계: 새 버전 실행 파일 다운로드 중...' : 'Step 1: Downloading new release executable...';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-modal-title"
    >
      <div className="w-full max-w-lg bg-slate-900 border border-indigo-500/30 rounded-3xl shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-6 py-5 bg-slate-800/70 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-600/30">
              <ArrowUpCircle className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 id="update-modal-title" className="text-base font-extrabold text-white">
                {lang === 'KO' ? '새 버전 자동 업데이트 알림' : 'New Version Auto-Update'}
              </h3>
              <p className="text-[11px] text-slate-400">
                © {GITHUB_REPO_CONFIG.copyright} · {GITHUB_REPO_CONFIG.companyName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isUpdating}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-40"
            aria-label={lang === 'KO' ? '닫기' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          {/* Version Info */}
          <div className="p-4 bg-slate-800/60 border border-white/10 rounded-2xl flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Tag className="w-3 h-3 text-slate-400" />
                {lang === 'KO' ? '현재 버전' : 'Current Version'}
              </span>
              <p className="text-sm font-black font-mono text-slate-300">v{CURRENT_APP_VERSION}</p>
            </div>
            <div className="text-indigo-400 font-black text-sm">→</div>
            <div className="space-y-0.5 text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                {lang === 'KO' ? '최신 릴리즈 버전' : 'Latest Release'}
              </span>
              <p className="text-base font-black font-mono text-emerald-400">v{latestVersion}</p>
            </div>
          </div>

          {/* Portable Self-Replace Status */}
          <div className="p-3.5 bg-indigo-950/35 border border-indigo-500/25 rounded-2xl space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-indigo-300 font-bold flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5" />
                {isInstalledRuntime
                  ? lang === 'KO'
                    ? '설치형 셀프 업데이트 대상'
                    : 'Installed Self-Update Target'
                  : isLiteRuntime
                    ? lang === 'KO'
                      ? '초경량(Lite) 셀프 교체 대상'
                      : 'Lite Self-Replace Target'
                    : lang === 'KO'
                      ? '포터블 셀프 교체 대상'
                      : 'Portable Self-Replace Target'}
              </span>
              <span className="font-mono text-[10px] text-emerald-300">
                {portableAsset ? `${portableAsset.name}${sizeMb ? ` (${sizeMb} MB)` : ''}` : 'Release Asset'}
              </span>
            </div>
            {runtimeEnv?.exePath ? (
              <p className="font-mono text-[10px] text-slate-400 truncate" title={runtimeEnv.exePath}>
                {runtimeEnv.exePath}
              </p>
            ) : (
              runtimeEnv &&
              !runtimeEnv.isPackaged && (
                <p className="text-[10px] text-amber-300/90">
                  {lang === 'KO'
                    ? '웹/개발 모드 실행 중: 패키징된 포터블(.exe)에서 실행 시 자동 셀프 교체가 수행됩니다.'
                    : 'Running in Web/Dev preview: self-replacement runs in packaged Portable (.exe) mode.'}
                </p>
              )
            )}
          </div>

          {/* Live Self-Update Progress */}
          {isUpdating && progress && (
            <div className="p-4 bg-indigo-500/15 border border-indigo-500/35 rounded-2xl space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-indigo-200 flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 text-indigo-400 animate-spin" />
                  {getStageLabel(progress.stage)}
                </span>
                <span className="font-mono font-bold text-indigo-300">{progress.percent ?? 0}%</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-500 transition-all duration-200"
                  style={{ width: `${Math.min(100, Math.max(5, progress.percent ?? 0))}%` }}
                />
              </div>
            </div>
          )}

          {updateStatusMsg && (
            <div className="p-3.5 bg-emerald-500/15 border border-emerald-500/35 rounded-2xl flex items-start gap-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{updateStatusMsg}</span>
            </div>
          )}

          {updateError && (
            <div className="p-3.5 bg-red-500/15 border border-red-500/35 rounded-2xl space-y-2 text-xs text-red-200">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{updateError}</span>
              </div>
              <a
                href={manualDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-300 hover:text-indigo-200 underline"
              >
                <Download className="w-3.5 h-3.5" />
                {lang === 'KO' ? '브라우저에서 직접 파일 다운로드' : 'Download Manually in Browser'}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {/* GitHub Repository, Blog & Company Info */}
          <div className="p-4 bg-slate-950/60 border border-white/5 rounded-2xl space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 flex items-center gap-1.5 shrink-0">
                <FolderGit2 className="w-3.5 h-3.5 text-indigo-400" />
                {lang === 'KO' ? 'GitHub 경로' : 'GitHub Path'}
              </span>
              <a
                href={releasePageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[11px] text-indigo-300 hover:text-indigo-200 underline truncate flex items-center gap-1"
              >
                {GITHUB_REPO_CONFIG.repoUrl}
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 flex items-center gap-1.5 shrink-0">
                <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
                {lang === 'KO' ? '공식 블로그' : 'Official Blog'}
              </span>
              <a
                href={GITHUB_REPO_CONFIG.blogUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[11px] text-slate-300 hover:text-white underline truncate flex items-center gap-1"
              >
                {GITHUB_REPO_CONFIG.blogUrl}
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 flex items-center gap-1.5 shrink-0">
                <Building2 className="w-3.5 h-3.5 text-indigo-400" />
                {lang === 'KO' ? '소속회사' : 'Company'}
              </span>
              <a
                href={GITHUB_REPO_CONFIG.companyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-slate-300 hover:text-white underline truncate flex items-center gap-1"
              >
                {GITHUB_REPO_CONFIG.companyName}
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            </div>
          </div>

          {/* Release Notes */}
          {releaseInfo.body && (
            <div className="p-3.5 bg-slate-800/40 border border-white/5 rounded-2xl max-h-36 overflow-y-auto">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                {lang === 'KO' ? '릴리즈 노트' : 'Release Notes'}
              </p>
              <pre className="text-[11px] text-slate-300 whitespace-pre-wrap font-sans leading-relaxed">
                {releaseInfo.body}
              </pre>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-800/50 border-t border-white/10 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleDismiss}
            disabled={isUpdating}
            className="px-3.5 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl border border-white/10 transition-colors cursor-pointer disabled:opacity-40"
          >
            {lang === 'KO' ? '나중에 하기' : 'Later'}
          </button>

          {canSelfReplace ? (
            <button
              type="button"
              onClick={handleConfirmPortableUpdate}
              disabled={isUpdating}
              className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black rounded-xl shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isUpdating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>
                {isUpdating
                  ? lang === 'KO'
                    ? '셀프 업데이트 진행 중...'
                    : 'Updating...'
                  : updateMode === 'installer'
                    ? lang === 'KO'
                      ? `확인 및 설치형 자동 업데이트${sizeMb ? ` (${sizeMb} MB)` : ''}`
                      : `Confirm & Auto-Upgrade${sizeMb ? ` (${sizeMb} MB)` : ''}`
                    : lang === 'KO'
                      ? `확인 및 셀프 자동 교체${sizeMb ? ` (${sizeMb} MB)` : ''}`
                      : `Confirm & Self-Replace${sizeMb ? ` (${sizeMb} MB)` : ''}`}
              </span>
            </button>
          ) : (
            <a
              href={manualDownloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black rounded-xl shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>{lang === 'KO' ? '릴리즈 페이지에서 다운로드' : 'Download from GitHub Releases'}</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
