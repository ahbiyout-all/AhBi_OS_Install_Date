import { safeStorage } from '@/utils/safeStorage';

const isTauri = (): boolean => {
  return typeof window !== 'undefined' && (window as any).__TAURI_INTERNALS__ !== undefined;
};

const invoke = async <T = unknown>(cmd: string, args?: any): Promise<T> => {
  if (!isTauri()) {
    return Promise.resolve({} as T);
  }
  const { invoke: tauriInvoke } = await import('@tauri-apps/api/core');
  return await tauriInvoke<T>(cmd, args);
};

let commandQueue: Promise<any> = Promise.resolve();

const getOsInstallDateScript = (): string => `
$dateStr = "N/A"
try {
  $regKey = [Microsoft.Win32.RegistryKey]::OpenBaseKey([Microsoft.Win32.RegistryHive]::LocalMachine, [Microsoft.Win32.RegistryView]::Registry64)
  $subKey = $regKey.OpenSubKey("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion")
  if ($subKey) {
    $val = $subKey.GetValue("InstallDate")
    if ($null -ne $val) {
      $unixSec = [uint32]([BitConverter]::ToUInt32([BitConverter]::GetBytes([int]$val), 0))
      $date = [DateTimeOffset]::FromUnixTimeSeconds([long]$unixSec).ToLocalTime().DateTime
      $dateStr = $date.ToString("yyyy-MM-dd HH:mm:ss")
    }
    $subKey.Close()
  }
} catch {}
if ($dateStr -eq "N/A") {
  try {
    $val = (Get-ItemProperty "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion" -Name InstallDate -ErrorAction SilentlyContinue).InstallDate
    if ($null -ne $val) {
      $unixSec = [uint32]([BitConverter]::ToUInt32([BitConverter]::GetBytes([int]$val), 0))
      $date = [DateTimeOffset]::FromUnixTimeSeconds([long]$unixSec).ToLocalTime().DateTime
      $dateStr = $date.ToString("yyyy-MM-dd HH:mm:ss")
    }
  } catch {}
}
Write-Output $dateStr
`.trim();

const updateOsInstallDateScript = (payload?: any): string => {
  const targetIso = payload?.isoDate || (payload?.date ? new Date(payload.date).toISOString() : new Date().toISOString());
  return `
$isoDate = "${targetIso}"
$dt = try { [DateTimeOffset]::Parse($isoDate).ToLocalTime() } catch { [DateTimeOffset]::new([DateTime]::Parse($isoDate).ToLocalTime()) }
$unix = [uint32]$dt.ToUnixTimeSeconds()
$dwordInt32 = [BitConverter]::ToInt32([BitConverter]::GetBytes($unix), 0)
$fileTime = [long]$dt.ToFileTime()
$formatted = $dt.ToString("yyyy-MM-dd HH:mm:ss")

try {
  $acl = Get-Acl "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion" -ErrorAction SilentlyContinue
  if ($acl) {
    $adminSid = [System.Security.Principal.SecurityIdentifier]'S-1-5-32-544'
    $rule = New-Object System.Security.AccessControl.RegistryAccessRule($adminSid, "FullControl", "ContainerInherit,ObjectInherit", "None", "Allow")
    $acl.SetAccessRule($rule)
    Set-Acl "HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion" $acl -ErrorAction SilentlyContinue
  }
} catch {}

try {
  & reg.exe add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion" /v InstallDate /t REG_DWORD /d $unix /f /reg:64 2>&1 | Out-Null
  & reg.exe add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion" /v InstallTime /t REG_QWORD /d $fileTime /f /reg:64 2>&1 | Out-Null
  & reg.exe add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion" /v InstallDate /t REG_DWORD /d $unix /f /reg:32 2>&1 | Out-Null
  & reg.exe add "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion" /v InstallTime /t REG_QWORD /d $fileTime /f /reg:32 2>&1 | Out-Null
} catch {}

try {
  $regKey64 = [Microsoft.Win32.RegistryKey]::OpenBaseKey([Microsoft.Win32.RegistryHive]::LocalMachine, [Microsoft.Win32.RegistryView]::Registry64)
  $subKey64 = $regKey64.OpenSubKey("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion", [Microsoft.Win32.RegistryKeyPermissionCheck]::ReadWriteSubTree)
  if ($subKey64) {
    $subKey64.SetValue("InstallDate", $dwordInt32, [Microsoft.Win32.RegistryValueKind]::DWord)
    $subKey64.SetValue("InstallTime", $fileTime, [Microsoft.Win32.RegistryValueKind]::QWord)
    $subKey64.Close()
  }
} catch {}

$verifiedUnix = $null
$verifiedDateStr = "N/A"
try {
  $regKey = [Microsoft.Win32.RegistryKey]::OpenBaseKey([Microsoft.Win32.RegistryHive]::LocalMachine, [Microsoft.Win32.RegistryView]::Registry64)
  $subKey = $regKey.OpenSubKey("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion")
  if ($subKey) {
    $rawVal = $subKey.GetValue("InstallDate")
    if ($null -ne $rawVal) {
      $verifiedUnix = [uint32]([BitConverter]::ToUInt32([BitConverter]::GetBytes([int]$rawVal), 0))
      $verifiedDate = [DateTimeOffset]::FromUnixTimeSeconds([long]$verifiedUnix).ToLocalTime().DateTime
      $verifiedDateStr = $verifiedDate.ToString("yyyy-MM-dd HH:mm:ss")
    }
    $subKey.Close()
  }
} catch {}

if ($verifiedUnix -eq $unix) {
  Write-Output "SUCCESS: OS Install Date updated and verified: $verifiedDateStr (Unix: $verifiedUnix)"
} else {
  Write-Output "::ERROR:: Registry verification mismatch for $formatted (Expected Unix: $unix, Read: $verifiedUnix / $verifiedDateStr)"
  exit 1
}
`.trim();
};

const formatDateTimeSeconds = (raw?: string): string => {
  if (!raw) return '2024-01-15 10:30:00';
  const clean = String(raw).trim().replace('T', ' ');
  const [dPart, tPart = '00:00:00'] = clean.split(' ');
  const tParts = tPart.split(':');
  while (tParts.length < 3) tParts.push('00');
  return `${dPart} ${tParts.slice(0, 3).map(s => s.padStart(2, '0')).join(':')}`;
};

const getWebMockResponse = (action: string, payload?: any): string => {
  if (action === 'get-os-install-date') {
    return safeStorage.getItem('ahbiyout_custom_install_date') || safeStorage.getItem('mock_os_install_date') || '2024-01-15 10:30:00';
  }
  if (action === 'update-os-install-date') {
    const formatted = formatDateTimeSeconds(payload?.date);
    safeStorage.setItem('ahbiyout_custom_install_date', formatted);
    safeStorage.setItem('mock_os_install_date', formatted);
    return `SUCCESS: OS Install Date updated and verified: ${formatted}`;
  }
  return `[Mock] Action '${action}' completed.`;
};

export const systemApi = {
  runPowerShell: async (script: string, actionName?: string): Promise<{ success: boolean; output?: string; error?: string }> => {
    return new Promise((resolve) => {
      commandQueue = commandQueue
        .then(() => systemApi._executePowerShell(script, actionName))
        .catch(() => systemApi._executePowerShell(script, actionName))
        .then(resolve);
    });
  },

  _executePowerShell: async (script: string, actionName?: string): Promise<{ success: boolean; output?: string; error?: string }> => {
    if (isTauri()) {
      try {
        return await invoke<{ success: boolean; output?: string; error?: string }>('run_powershell', { script });
      } catch (error: any) {
        return { success: false, error: error?.toString() || 'Tauri invoke error' };
      }
    }
    if (typeof window !== 'undefined' && window.electron?.runPowerShell) {
      return await window.electron.runPowerShell(script);
    }
    return { success: true, output: getWebMockResponse(actionName || '') };
  },

  executeSystemAction: async (action: string, payload?: any): Promise<{ success: boolean; output?: string; error?: string }> => {
    if (!isTauri() && typeof window !== 'undefined' && window.electron?.executeSystemAction) {
      return await window.electron.executeSystemAction(action, payload);
    }

    if (isTauri()) {
      if (action === 'get-os-install-date') {
        return await systemApi.runPowerShell(getOsInstallDateScript(), action);
      }
      if (action === 'update-os-install-date') {
        return await systemApi.runPowerShell(updateOsInstallDateScript(payload), action);
      }
      if (payload?.script) {
        return await systemApi.runPowerShell(payload.script, action);
      }
      return { success: false, error: `Unsupported action: ${action}` };
    }

    return { success: true, output: getWebMockResponse(action, payload) };
  },

  runNativeCpp: async (action: string, payload?: any): Promise<{ success: boolean; output?: string; error?: string }> => {
    const payloadStr = payload ? JSON.stringify(payload) : '';
    if (isTauri()) {
      try {
        return await invoke<{ success: boolean; output?: string; error?: string }>('run_cpp_sidecar', { action, payloadJson: payloadStr });
      } catch (error: any) {
        return { success: false, error: error?.toString() || 'Tauri sidecar error' };
      }
    }
    if (typeof window !== 'undefined' && window.electron?.runCppSidecar) {
      return await window.electron.runCppSidecar(action, payload);
    }
    return { success: true, output: getWebMockResponse(action, payload) };
  },

  getPath: async (name: string): Promise<string> => {
    if (isTauri()) {
      try {
        return await invoke<string>('get_path', { name });
      } catch {
        return `C:\\Program Files\\AhBi_OS_Install_Date\\${name}`;
      }
    }
    if (typeof window !== 'undefined' && window.electron?.getPath) {
      return await window.electron.getPath(name);
    }
    return `C:\\Program Files\\AhBi_OS_Install_Date\\${name}`;
  },

  saveFile: async (data: { filename: string; content: string; folder?: string }): Promise<{ success: boolean; path?: string; error?: string }> => {
    if (isTauri()) {
      try {
        return await invoke<{ success: boolean; path?: string; error?: string }>('save_file', data);
      } catch (error: any) {
        return { success: false, error: error?.toString() || 'Save file error' };
      }
    }
    if (typeof window !== 'undefined' && window.electron?.saveFile) {
      return await window.electron.saveFile(data);
    }
    return { success: false, error: 'Not supported in web preview' };
  },

  checkIsAdmin: async (): Promise<boolean> => {
    if (isTauri()) {
      try {
        return await invoke<boolean>('check_is_admin');
      } catch {
        return true;
      }
    }
    if (typeof window !== 'undefined' && window.electron?.checkIsAdmin) {
      try {
        return await window.electron.checkIsAdmin();
      } catch {
        return true;
      }
    }
    return true;
  },

  restartAsAdmin: async (): Promise<boolean> => {
    if (isTauri()) {
      try {
        const res = await invoke<{ success: boolean }>('restart_as_admin');
        return !!res?.success;
      } catch {
        return false;
      }
    }
    if (typeof window !== 'undefined' && window.electron?.restartAsAdmin) {
      const res = await window.electron.restartAsAdmin();
      return !!res?.success;
    }
    return true;
  },

  quitApp: async () => {
    if (isTauri()) {
      try {
        await invoke('quit_app');
      } catch {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        await getCurrentWindow().close();
      }
    } else if (typeof window !== 'undefined' && window.electron?.quitApp) {
      window.electron.quitApp();
    } else if (typeof window !== 'undefined') {
      window.close();
    }
  },

  openExternalUrl: async (url: string): Promise<{ success: boolean; error?: string }> => {
    const trimmed = String(url || '').trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      return { success: false, error: 'Unsupported URL protocol' };
    }
    if (isTauri()) {
      try {
        const res = await invoke<{ success: boolean; error?: string }>('open_external_url', { url: trimmed });
        return { success: !!res?.success, error: res?.error };
      } catch (error: any) {
        return { success: false, error: error?.toString() || 'Failed to open URL in Tauri' };
      }
    }
    if (typeof window !== 'undefined' && window.electron?.openExternal) {
      return await window.electron.openExternal(trimmed);
    }
    if (typeof window !== 'undefined') {
      window.open(trimmed, '_blank', 'noopener,noreferrer');
      return { success: true };
    }
    return { success: false, error: 'No runtime window available' };
  },

  getRuntimeEnv: async (): Promise<{ runtime: 'electron' | 'tauri' | 'web'; isPackaged: boolean; isPortable: boolean; exePath: string | null }> => {
    if (isTauri()) {
      try {
        const res = await invoke<{ runtime: string; is_packaged: boolean; is_portable: boolean; exe_path: string | null }>('get_runtime_env');
        return {
          runtime: 'tauri',
          isPackaged: !!res?.is_packaged,
          isPortable: !!res?.is_portable,
          exePath: res?.exe_path || null,
        };
      } catch {
        return { runtime: 'tauri', isPackaged: true, isPortable: true, exePath: null };
      }
    }
    if (typeof window !== 'undefined' && window.electron?.getRuntimeEnv) {
      try {
        const res = await window.electron.getRuntimeEnv();
        return {
          runtime: 'electron',
          isPackaged: !!res?.isPackaged,
          isPortable: !!res?.isPortable,
          exePath: res?.exePath || null,
        };
      } catch {
        return { runtime: 'electron', isPackaged: false, isPortable: false, exePath: null };
      }
    }
    return { runtime: 'web', isPackaged: false, isPortable: false, exePath: null };
  },

  performPortableSelfUpdate: async (
    downloadUrl: string,
    expectedSize?: number,
    onProgress?: (data: { stage: string; percent: number; downloadedBytes?: number; totalBytes?: number; targetPath?: string }) => void,
    updateMode?: 'installer' | 'portable'
  ): Promise<{ success: boolean; code?: string; targetPath?: string; message?: string; error?: string }> => {
    if (isTauri()) {
      try {
        onProgress?.({ stage: 'downloading', percent: 30, downloadedBytes: 0, totalBytes: expectedSize });
        const res = await invoke<{ success: boolean; output?: string; error?: string }>('perform_portable_self_update', {
          downloadUrl,
          expectedSize: expectedSize || null,
        });
        if (res?.success) {
          onProgress?.({ stage: 'replacing', percent: 100, targetPath: res.output });
          return {
            success: true,
            targetPath: res.output,
            message: '포터블 파일 교체를 위해 앱을 종료하고 새 버전을 실행합니다.',
          };
        }
        return {
          success: false,
          code: 'TAURI_UPDATE_FAILED',
          error: res?.error || 'Tauri 포터블 셀프 교체에 실패했습니다.',
        };
      } catch (error: any) {
        return { success: false, code: 'TAURI_INVOKE_ERROR', error: error?.toString() || 'Tauri update error' };
      }
    }

    if (typeof window !== 'undefined' && window.electron?.performPortableSelfUpdate) {
      let unsubscribe: (() => void) | undefined;
      if (onProgress && window.electron.onPortableUpdateProgress) {
        unsubscribe = window.electron.onPortableUpdateProgress(onProgress);
      }
      try {
        return await window.electron.performPortableSelfUpdate({ downloadUrl, expectedSize, updateMode });
      } finally {
        unsubscribe?.();
      }
    }

    return {
      success: false,
      code: 'WEB_PREVIEW',
      error: '웹 미리보기 환경에서는 로컬 실행 파일 자동 교체를 직접 실행할 수 없습니다. 설치된 앱이나 포터블(.exe)에서 실행하거나 아래 수동 다운로드를 이용하세요.',
    };
  }
};
