declare global {
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }

  interface Window {
    electron?: {
      runPowerShell: (command: string) => Promise<{ success: boolean; output?: string; error?: string }>;
      saveFile: (data: { filename: string; content: string; folder?: string }) => Promise<{ success: boolean; path?: string; error?: string }>;
      getPath: (name: string) => Promise<string>;
      showOpenDialog: (options: any) => Promise<{ canceled: boolean; filePaths: string[] }>;
      showSaveDialog: (options: any) => Promise<{ canceled: boolean; filePath?: string }>;
      quitApp: () => void;
      cleanupAndQuit: (baseDir: string) => Promise<void>;
      executeSystemAction: (action: string, payload?: any) => Promise<{ success: boolean; output?: string; error?: string; commandUsed?: string }>;
      runCppSidecar: (action: string, payload?: any) => Promise<{ success: boolean; output?: string; error?: string }>;
      checkIsAdmin?: () => Promise<boolean>;
      restartAsAdmin: () => Promise<{ success: boolean; error?: string }>;
      minimizeApp: () => void;
      maximizeApp: () => void;
      getNativeDiskInfo: () => Promise<{ success: boolean; data?: any; error?: string }>;
      runCmd: (cmd: string) => Promise<{ success: boolean; output?: string; error?: string }>;
      getRuntimeEnv?: () => Promise<{ runtime: string; isPackaged: boolean; isPortable: boolean; exePath: string | null }>;
      openExternal?: (url: string) => Promise<{ success: boolean; error?: string }>;
      performPortableSelfUpdate?: (payload: { downloadUrl: string; expectedSize?: number; updateMode?: 'installer' | 'portable' }) => Promise<{ success: boolean; code?: string; targetPath?: string; message?: string; error?: string }>;
      onPortableUpdateProgress?: (callback: (data: { stage: string; percent: number; downloadedBytes?: number; totalBytes?: number; targetPath?: string }) => void) => () => void;
      platform: string;
    };
    aistudio?: AIStudio;
  }
}

export {};
