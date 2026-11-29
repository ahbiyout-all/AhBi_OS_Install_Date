import { safeStorage } from '@/utils/safeStorage';
import { systemApi } from '@/services/systemApi';

export interface PortableUpdateProgress {
  stage: string;
  percent: number;
  downloadedBytes?: number;
  totalBytes?: number;
  targetPath?: string;
}

export interface GitHubAsset {
  name: string;
  browser_download_url: string;
  size: number;
  content_type: string;
  download_count?: number;
}

export interface GitHubReleaseInfo {
  tag_name: string;
  name: string;
  body: string;
  published_at: string;
  html_url: string;
  author: {
    login: string;
    avatar_url: string;
    html_url: string;
  };
  assets: GitHubAsset[];
  prerelease: boolean;
}

export interface UpdateCheckResult {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseInfo: GitHubReleaseInfo | null;
  error?: string;
  isDismissed?: boolean;
}

export const GITHUB_REPO_CONFIG = {
  developer: 'AhBiYout',
  copyright: 'AhBiYout',
  owner: 'AhBiYout-all',
  repo: 'AhBi_OS_Install_Date',
  profileUrl: 'https://github.com/AhBiYout-all',
  apiUrl: 'https://api.github.com/repos/AhBiYout-all/AhBi_OS_Install_Date/releases/latest',
  releasesUrl: 'https://github.com/AhBiYout-all/AhBi_OS_Install_Date/releases',
  repoUrl: 'https://github.com/AhBiYout-all/AhBi_OS_Install_Date',
  blogUrl: 'https://ahbiyoutvibe.blogspot.com/',
  companyName: '(주)청운정보시스템 (cisnet.co.kr)',
  companyUrl: 'https://www.cisnet.co.kr',
};

// Current App Version (Synced with package.json SSoT)
export const CURRENT_APP_VERSION = '1.4.0';

class GitHubUpdaterService {
  private cacheKey = 'ahbi_github_update_cache';
  private dismissedKey = 'ahbi_dismissed_update_version';

  private parseSemVer(ver: string): number[] {
    const clean = ver.trim().replace(/^v/i, '');
    const parts = clean.split('.').map(p => {
      const num = parseInt(p, 10);
      return isNaN(num) ? 0 : num;
    });
    while (parts.length < 3) parts.push(0);
    return parts.slice(0, 3);
  }

  public compareVersions(v1: string, v2: string): number {
    const [maj1, min1, pat1] = this.parseSemVer(v1);
    const [maj2, min2, pat2] = this.parseSemVer(v2);

    if (maj1 !== maj2) return maj1 > maj2 ? 1 : -1;
    if (min1 !== min2) return min1 > min2 ? 1 : -1;
    if (pat1 !== pat2) return pat1 > pat2 ? 1 : -1;
    return 0;
  }

  public isNewerVersion(remoteVersion: string, currentVersion: string = CURRENT_APP_VERSION): boolean {
    return this.compareVersions(remoteVersion, currentVersion) > 0;
  }

  public isVersionDismissed(version: string): boolean {
    const dismissed = safeStorage.getItem(this.dismissedKey);
    return dismissed === version.replace(/^v/i, '');
  }

  public dismissVersion(version: string): void {
    safeStorage.setItem(this.dismissedKey, version.replace(/^v/i, ''));
  }

  private isTauriRuntime(): boolean {
    return typeof window !== 'undefined' && (window as any).__TAURI_INTERNALS__ !== undefined;
  }

  public getPortableAsset(releaseInfo: GitHubReleaseInfo | null, preferLite?: boolean): GitHubAsset | null {
    if (!releaseInfo) return null;
    const assets = Array.isArray(releaseInfo.assets) ? releaseInfo.assets : [];
    const useLite = preferLite ?? this.isTauriRuntime();

    if (useLite) {
      return (
        assets.find(a => /lite.*\.exe$/i.test(a.name) && !/setup/i.test(a.name)) ||
        assets.find(a => /portable.*\.exe$/i.test(a.name)) ||
        assets.find(a => /\.exe$/i.test(a.name) && !/setup/i.test(a.name)) ||
        assets.find(a => /\.exe$/i.test(a.name)) ||
        null
      );
    }

    return (
      assets.find(a => /portable.*\.exe$/i.test(a.name) && !/lite/i.test(a.name)) ||
      assets.find(a => /portable.*\.exe$/i.test(a.name)) ||
      assets.find(a => /\.exe$/i.test(a.name) && !/setup/i.test(a.name) && !/lite/i.test(a.name)) ||
      assets.find(a => /\.exe$/i.test(a.name)) ||
      null
    );
  }

  public getInstallerAsset(releaseInfo: GitHubReleaseInfo | null): GitHubAsset | null {
    if (!releaseInfo) return null;
    const assets = Array.isArray(releaseInfo.assets) ? releaseInfo.assets : [];
    return (
      assets.find(a => /setup.*\.exe$/i.test(a.name) && !/lite/i.test(a.name)) ||
      assets.find(a => /setup.*\.exe$/i.test(a.name)) ||
      null
    );
  }

  public getInstallerDownloadUrl(releaseInfo: GitHubReleaseInfo | null): string {
    const setupAsset = this.getInstallerAsset(releaseInfo);
    return setupAsset?.browser_download_url || releaseInfo?.html_url || GITHUB_REPO_CONFIG.releasesUrl;
  }

  public getPortableDownloadUrl(releaseInfo: GitHubReleaseInfo | null): string {
    const portableAsset = this.getPortableAsset(releaseInfo);
    return portableAsset?.browser_download_url || releaseInfo?.html_url || GITHUB_REPO_CONFIG.releasesUrl;
  }

  public getSelfUpdateTarget(
    releaseInfo: GitHubReleaseInfo | null,
    runtimeEnv?: { runtime: 'electron' | 'tauri' | 'web'; isPackaged: boolean; isPortable: boolean } | null
  ): { asset: GitHubAsset | null; updateMode: 'installer' | 'portable' } {
    if (runtimeEnv?.runtime === 'tauri') {
      return { asset: this.getPortableAsset(releaseInfo, true), updateMode: 'portable' };
    }
    if (runtimeEnv?.runtime === 'electron' && runtimeEnv.isPackaged && !runtimeEnv.isPortable) {
      const setupAsset = this.getInstallerAsset(releaseInfo);
      if (setupAsset) {
        return { asset: setupAsset, updateMode: 'installer' };
      }
    }
    return { asset: this.getPortableAsset(releaseInfo, false), updateMode: 'portable' };
  }

  public async executePortableSelfUpdate(
    releaseInfo: GitHubReleaseInfo | null,
    onProgress?: (progress: PortableUpdateProgress) => void,
    runtimeEnv?: { runtime: 'electron' | 'tauri' | 'web'; isPackaged: boolean; isPortable: boolean } | null
  ): Promise<{ success: boolean; code?: string; targetPath?: string; message?: string; error?: string }> {
    const { asset, updateMode } = this.getSelfUpdateTarget(releaseInfo, runtimeEnv);
    if (!asset?.browser_download_url) {
      return {
        success: false,
        code: 'ASSET_NOT_FOUND',
        error: '릴리즈에서 교체 가능한 업데이트(.exe) 자산을 찾지 못했습니다.',
      };
    }

    return await systemApi.performPortableSelfUpdate(asset.browser_download_url, asset.size, onProgress, updateMode);
  }

  public async checkForUpdates(force = false): Promise<UpdateCheckResult> {
    const currentVer = CURRENT_APP_VERSION;

    try {
      if (!force) {
        const cached = safeStorage.getItem(this.cacheKey);
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            const isFresh = Date.now() - parsed.timestamp < 10 * 60 * 1000;
            if (isFresh && parsed.data) {
              const release: GitHubReleaseInfo = parsed.data;
              return {
                hasUpdate: this.isNewerVersion(release.tag_name, currentVer),
                currentVersion: currentVer,
                latestVersion: release.tag_name.replace(/^v/i, ''),
                releaseInfo: release,
                isDismissed: this.isVersionDismissed(release.tag_name),
              };
            }
          } catch {
            // ignore corrupted cache
          }
        }
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const response = await fetch(GITHUB_REPO_CONFIG.apiUrl, {
        headers: {
          Accept: 'application/vnd.github.v3+json',
        },
        signal: controller.signal,
      }).catch(() => null);

      clearTimeout(timeoutId);

      if (!response || !response.ok) {
        return {
          hasUpdate: false,
          currentVersion: currentVer,
          latestVersion: currentVer,
          releaseInfo: null,
          error: response ? `GitHub API HTTP ${response.status}` : 'GitHub 릴리즈 조회 실패 (오프라인 또는 시간 초과)',
        };
      }

      const data: GitHubReleaseInfo = await response.json();

      safeStorage.setItem(
        this.cacheKey,
        JSON.stringify({
          timestamp: Date.now(),
          data,
        })
      );

      return {
        hasUpdate: this.isNewerVersion(data.tag_name, currentVer),
        currentVersion: currentVer,
        latestVersion: data.tag_name.replace(/^v/i, ''),
        releaseInfo: data,
        isDismissed: this.isVersionDismissed(data.tag_name),
      };
    } catch (err: any) {
      return {
        hasUpdate: false,
        currentVersion: currentVer,
        latestVersion: currentVer,
        releaseInfo: null,
        error: err?.message || '업데이트 확인 중 오류가 발생했습니다.',
      };
    }
  }
}

export const gitHubUpdaterService = new GitHubUpdaterService();
