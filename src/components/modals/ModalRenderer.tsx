import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useModalStore, ModalType } from '@/store/useModalStore';
import { useAppStore } from '@/store/useAppStore';
import { RunSystemAction, LogEntry } from '@/types';
import { safeStorage } from '@/utils/safeStorage';
import { CURRENT_APP_VERSION } from '@/services/gitHubUpdaterService';
import ModalWrapper, { ModalTypeStyle } from './ModalWrapper';
import LazyFallback from '@/components/LazyFallback';
import { ModalMinimizedDock } from './ModalMinimizedDock';
import { QuickModalLauncher } from './QuickModalLauncher';
import { ModalErrorBoundary } from './ModalErrorBoundary';

// Lazy loaded modals for maximum bundle splitting and RAM optimization
const AiAssistantModal = React.lazy(() => import('./shell/AiAssistantModal'));
const StartupChoiceModal = React.lazy(() => import('./shell/StartupChoiceModal'));
const LicenseAgreementModal = React.lazy(() => import('./shell/LicenseAgreementModal'));
const HelpDetailModal = React.lazy(() => import('./shell/HelpDetailModal'));
const MobileConnectModal = React.lazy(() => import('./shell/MobileConnectModal'));
const SetupWizardModal = React.lazy(() => import('./shell/SetupWizardModal'));
const GitHubUpdateModal = React.lazy(() => import('./shell/GitHubUpdateModal'));

const ChkdskWizardModal = React.lazy(() => import('./repair/ChkdskWizardModal'));
const DismRepairModal = React.lazy(() => import('./repair/DismRepairModal'));
const GpeditInstallerModal = React.lazy(() => import('./repair/GpeditInstallerModal'));
const AppRepairModal = React.lazy(() => import('./repair/AppRepairModal'));
const OfflineAccountModal = React.lazy(() => import('./repair/OfflineAccountModal'));
const BootRepairWizardModal = React.lazy(() => import('./repair/BootRepairWizardModal'));
const OsInstallDateModal = React.lazy(() => import('./repair/OsInstallDateModal'));

const SystemAppManagerModal = React.lazy(() => import('./tools/SystemAppManagerModal'));
const StartupManagerModal = React.lazy(() => import('./tools/StartupManagerModal'));
const EdgeManagerModal = React.lazy(() => import('./tools/EdgeManagerModal'));
const WinPurifyModal = React.lazy(() => import('./tools/WinPurifyModal'));
const AppHealthModal = React.lazy(() => import('./tools/AppHealthModal'));
const SharingGuideModal = React.lazy(() => import('./tools/SharingGuideModal'));
const DllIntegrityModal = React.lazy(() => import('./tools/DllIntegrityModal'));

const GamingModeModal = React.lazy(() => import('./power/GamingModeModal'));

// Disk Management Modals
const BatchCreateModal = React.lazy(() => import('./disk/BatchCreateModal'));
const WimIndexModal = React.lazy(() => import('./disk/WimIndexModal'));
const WimOptionsModal = React.lazy(() => import('./disk/WimOptionsModal'));
const WimCaptureModal = React.lazy(() => import('./disk/WimCaptureModal'));
const WimExportModal = React.lazy(() => import('./disk/WimExportModal'));
const VhdCreateModal = React.lazy(() => import('./disk/VhdCreateModal'));
const IsoManagerModal = React.lazy(() => import('./disk/IsoManagerModal'));
const VssManagerModal = React.lazy(() => import('./disk/VssManagerModal'));
const VSSStatusMonitor = React.lazy(() => import('./disk/VSSStatusMonitor'));
const ResizePartitionModal = React.lazy(() => import('./disk/ResizePartitionModal'));
const ImagingProgressModal = React.lazy(() => import('./disk/ImagingProgressModal'));
const CreatePartitionModal = React.lazy(() => import('./disk/CreatePartitionModal'));
const DiskSmartModal = React.lazy(() => import('./disk/DiskSmartModal'));
const ChangeLetterModal = React.lazy(() => import('./disk/ChangeLetterModal'));
const FormatPartitionModal = React.lazy(() => import('./disk/FormatPartitionModal'));
const DeletePartitionModal = React.lazy(() => import('./disk/DeletePartitionModal'));

interface ModalRendererProps {
  runSystemAction: RunSystemAction;
  runOnSystem: any;
  addLog: (msg: string, type?: LogEntry['type']) => void;
  logs: LogEntry[];
  editionId: string | null;
  hasPowerShell: boolean | null;
}

const ModalRenderer: React.FC<ModalRendererProps> = ({ 
  runSystemAction, 
  runOnSystem,
  addLog,
  logs, 
  editionId, 
  hasPowerShell 
}) => {
  const { 
    activeModal, 
    openModal,
    closeModal, 
    modalData, 
    minimizedModals, 
    modalDataMap, 
    minimizeModal, 
    restoreModal, 
    closeSpecificModal 
  } = useModalStore();
  const { lang, targetDrive } = useAppStore();
  const [isQuickLauncherOpen, setIsQuickLauncherOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+Shift+P or Cmd+Shift+P to toggle Quick Modal Launcher
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setIsQuickLauncherOpen(prev => !prev);
      }
    };

    const handleCustomTrigger = () => {
      setIsQuickLauncherOpen(true);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('open-quick-modal-launcher', handleCustomTrigger);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('open-quick-modal-launcher', handleCustomTrigger);
    };
  }, []);

  useEffect(() => {
    if (activeModal) {
      addLog(`[MODAL] OPENED: ${activeModal}`, 'info');
    }
  }, [activeModal, addLog]);

  const prevModalRef = useRef<ModalType | null>(null);
  useEffect(() => {
    if (prevModalRef.current && !activeModal && !minimizedModals.includes(prevModalRef.current)) {
       addLog(`[MODAL] CLOSED: ${prevModalRef.current}`, 'info');
    }
    prevModalRef.current = activeModal;
  }, [activeModal, minimizedModals, addLog]);

  const getWrappedRunSystemAction = (type: ModalType) => {
    return async (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => {
      const modalPrefix = `[MODAL:${type}] `;
      const desc = description ? `${modalPrefix}${description}` : undefined;
      return runSystemAction(action, payload, desc, silence, isHighRisk);
    };
  };

  const getWrappedRunOnSystem = (type: ModalType) => {
    return async (cmds: any[], silence?: boolean, needsReboot?: boolean, description?: string, isHighRisk?: boolean) => {
      const modalPrefix = `[MODAL:${type}] `;
      const desc = description ? `${modalPrefix}${description}` : undefined;
      return runOnSystem(cmds, silence, needsReboot, desc, isHighRisk);
    };
  };

  // List of modal types that support minimization
  const minimizableModalTypes: ModalType[] = [
    'SETUP_WIZARD', 'CHKDSK', 'DISM', 'GPEDIT', 'APP_REPAIR',
    'SYSTEM_APP', 'STARTUP_MANAGER', 'EDGE_MANAGER', 'WIN_PURIFY', 'APP_HEALTH', 'GAMING_MODE',
    'OFFLINE_ACCOUNT_REPAIR', 'BOOT_REPAIR', 'IMAGING_PROGRESS', 'DISK_BATCH_CREATE', 'ISO_MANAGER', 'VSS_MANAGER'
  ];

  // Collect all modals that should be currently mounted
  const modalsToRender: { type: ModalType; isMinimized: boolean }[] = [];
  if (activeModal) {
    modalsToRender.push({ type: activeModal, isMinimized: false });
  }
  minimizedModals.forEach((m) => {
    if (activeModal !== m) {
      modalsToRender.push({ type: m, isMinimized: true });
    }
  });

  return (
    <>
      {/* Minimized Modals Floating Dock */}
      <ModalMinimizedDock lang={lang} />

      {/* Global Quick Modal Launcher (Spotlight / Run dialog) */}
      <QuickModalLauncher 
        isOpen={isQuickLauncherOpen} 
        onClose={() => setIsQuickLauncherOpen(false)} 
        lang={lang} 
      />

      {modalsToRender.length > 0 && (
        <Suspense fallback={<div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 backdrop-blur-md animate-in fade-in"><LazyFallback isModal={true} message={lang === 'KO' ? '기능 위저드 모듈 로딩 중...' : 'Loading Modal Module...'} /></div>}>
          {modalsToRender.map(({ type, isMinimized }) => {
            const data = modalDataMap[type] || (type === activeModal ? modalData : null);
            const handleClose = () => closeSpecificModal(type);
            const handleMinimize = minimizableModalTypes.includes(type) ? () => minimizeModal(type) : undefined;
            
            const wrappedRunSystemAction = getWrappedRunSystemAction(type);
            const wrappedRunOnSystem = getWrappedRunOnSystem(type);

            const specificCommonProps = {
              isOpen: true,
              onClose: handleClose,
              lang,
              targetDrive,
              runSystemAction: wrappedRunSystemAction,
              runOnSystem: wrappedRunOnSystem,
              addLog,
            };

            const runCommand = async (cmd: string, desc: string) => {
              const res = await wrappedRunSystemAction('repair-run-external', { cmd }, desc, true, false);
              return res.success;
            };

            return (
              <ModalErrorBoundary key={type} modalName={type} onClose={handleClose} lang={lang}>
            {type === 'AI_ASSISTANT' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="sidebar">
                <AiAssistantModal {...specificCommonProps} logs={logs} editionId={editionId} />
              </ModalWrapper>
            )}
            {type === 'STARTUP_CHOICE' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-md">
                <StartupChoiceModal 
                  isOpen={true} 
                  onChoice={(mode) => {
                    if (data?.onSelect) data.onSelect(mode);
                    handleClose();
                  }} 
                  lang={lang} 
                  runOnSystem={wrappedRunOnSystem}
                  addLog={addLog}
                />
              </ModalWrapper>
            )}
            {type === 'LICENSE_AGREEMENT' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-md">
                <LicenseAgreementModal 
                  isOpen={true}
                  lang={lang}
                  onClose={handleClose}
                />
              </ModalWrapper>
            )}
            {type === 'HELP_DETAIL' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center">
                <HelpDetailModal 
                  isOpen={true}
                  onClose={handleClose}
                  helpKey={data?.helpKey || (data?.topicKey === 'repair' ? 'masterRepair' : data?.topicKey) || ''}
                  lang={lang}
                  overrideTitle={data?.overrideTitle}
                  overrideDesc={data?.overrideDesc}
                />
              </ModalWrapper>
            )}
            {type === 'MOBILE_CONNECT' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-md">
                <MobileConnectModal {...specificCommonProps} />
              </ModalWrapper>
            )}
            {type === 'SETUP_WIZARD' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-3xl" preventCloseOnOutsideClick={true}>
                <SetupWizardModal 
                  {...specificCommonProps} 
                  mode={data?.mode || 'host'} 
                  onFinish={data?.onFinish || (() => {})}
                  runCommand={data?.runCommand || (async (mode: any, stepIndex: any, desc: any) => {
                    const res = await wrappedRunSystemAction('sharing-wizard-step', { mode, stepIndex, desc }, `Wizard Step: ${desc}`);
                    return res;
                  })}
                  hasPowerShell={hasPowerShell}
                />
              </ModalWrapper>
            )}
            {type === 'CHKDSK' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-3xl" preventCloseOnOutsideClick={true}>
                <ChkdskWizardModal 
                  {...specificCommonProps} 
                  runCommand={runCommand}
                  initialDrive={data?.initialDrive || data?.driveLetter}
                />
              </ModalWrapper>
            )}
            {type === 'DISM' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-3xl" preventCloseOnOutsideClick={true}>
                <DismRepairModal 
                  {...specificCommonProps} 
                  runCommand={runCommand}
                  targetDrive={targetDrive}
                  hasPowerShell={hasPowerShell}
                />
              </ModalWrapper>
            )}
            {type === 'GPEDIT' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-3xl" preventCloseOnOutsideClick={true}>
                <GpeditInstallerModal 
                  {...specificCommonProps} 
                  runCommand={runCommand}
                />
              </ModalWrapper>
            )}
            {type === 'APP_REPAIR' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-5xl" preventCloseOnOutsideClick={true}>
                <AppRepairModal {...specificCommonProps} hasPowerShell={hasPowerShell} />
              </ModalWrapper>
            )}
            {type === 'SYSTEM_APP' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-4xl">
                <SystemAppManagerModal 
                  {...specificCommonProps} 
                  runCommand={runCommand}
                />
              </ModalWrapper>
            )}
            {type === 'STARTUP_MANAGER' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-3xl">
                <StartupManagerModal 
                  {...specificCommonProps} 
                  runCommand={runCommand}
                />
              </ModalWrapper>
            )}
            {type === 'EDGE_MANAGER' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center">
                <EdgeManagerModal {...specificCommonProps} hasPowerShell={hasPowerShell} />
              </ModalWrapper>
            )}
            {type === 'WIN_PURIFY' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-3xl" preventCloseOnOutsideClick={true}>
                <WinPurifyModal 
                  {...specificCommonProps} 
                  hasPowerShell={hasPowerShell}
                  targetDrive={targetDrive}
                  onProgress={data?.onProgress}
                />
              </ModalWrapper>
            )}
            {type === 'APP_HEALTH' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-5xl" preventCloseOnOutsideClick={true}>
                <AppHealthModal {...specificCommonProps} hasPowerShell={hasPowerShell} />
              </ModalWrapper>
            )}
            {type === 'SHARING_GUIDE' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-4xl">
                <SharingGuideModal {...specificCommonProps} />
              </ModalWrapper>
            )}
            {type === 'GAMING_MODE' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center">
                <GamingModeModal 
                  {...specificCommonProps} 
                  mode={data?.mode || 'optimize'}
                  onFinish={data?.onFinish}
                />
              </ModalWrapper>
            )}
            {type === 'OFFLINE_ACCOUNT_REPAIR' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-2xl" preventCloseOnOutsideClick={true}>
                <OfflineAccountModal 
                  isOpen={true}
                  onClose={handleClose}
                  lang={lang}
                  targetDrive={targetDrive}
                  runSystemAction={wrappedRunSystemAction}
                />
              </ModalWrapper>
            )}
            {type === 'OS_INSTALL_DATE' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-lg">
                <OsInstallDateModal 
                  isOpen={true}
                  onClose={handleClose}
                  lang={lang}
                  currentDate={typeof data === 'string' ? data : (data?.currentDate || safeStorage.getItem('ahbiyout_custom_install_date') || 'Checking...')}
                  runSystemAction={wrappedRunSystemAction}
                />
              </ModalWrapper>
            )}
            {type === 'BOOT_REPAIR' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-2xl" preventCloseOnOutsideClick={true}>
                <BootRepairWizardModal 
                  isOpen={true}
                  onClose={handleClose}
                  lang={lang}
                  targetDrive={targetDrive}
                  runSystemAction={wrappedRunSystemAction}
                />
              </ModalWrapper>
            )}
            {type === 'IMAGING_PROGRESS' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-md" preventCloseOnOutsideClick={true}>
                <ImagingProgressModal 
                  isOpen={true}
                  onClose={handleClose}
                  lang={lang}
                  title={data?.title || (lang === 'KO' ? '이미징 디스크 작업' : 'Disk Imaging Operation')}
                  source={data?.source || 'Source'}
                  destination={data?.destination || 'Destination'}
                  command={data?.command || { ps: 'Get-Date', cmd: 'echo "Ready"' }}
                  onComplete={data?.onComplete || (() => {})}
                  isHighRisk={data?.isHighRisk || false}
                  runSystemAction={wrappedRunSystemAction}
                />
              </ModalWrapper>
            )}
            {type === 'DISK_BATCH_CREATE' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-md">
                <BatchCreateModal 
                  lang={lang}
                  onClose={handleClose}
                  onExecute={data?.onExecute || ((params) => {
                    wrappedRunSystemAction('disk_batch_create', params, 'Batch Partition Create');
                    handleClose();
                  })}
                  disks={data?.disks || []}
                  isExecuting={data?.isExecuting || false}
                  initialParams={data?.initialParams || { disk: 0, efiSize: '300', winSize: '100000', layoutType: 'standard_uefi' }}
                />
              </ModalWrapper>
            )}
            {type === 'WIM_INDEX_SELECT' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-lg">
                <WimIndexModal 
                  lang={lang}
                  onClose={handleClose}
                  onSelect={data?.onSelect || (() => handleClose())}
                  indices={data?.indices || []}
                  isExecuting={data?.isExecuting || false}
                  selectedIndex={data?.selectedIndex || '1'}
                />
              </ModalWrapper>
            )}
            {type === 'WIM_APPLY_OPTIONS' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-md">
                <WimOptionsModal 
                  lang={lang}
                  onClose={handleClose}
                  onApply={data?.onApply || ((opts) => {
                    wrappedRunSystemAction('wim_apply', opts, 'WIM Apply');
                    handleClose();
                  })}
                  isExecuting={data?.isExecuting || false}
                  initialOptions={data?.initialOptions || { doFormat: false, createBootFiles: true, efiLetter: 'AUTO' }}
                  applyDir={data?.applyDir || 'C:\\'}
                  imageFile={data?.imageFile || 'D:\\install.wim'}
                  fetchWimIndices={data?.fetchWimIndices}
                />
              </ModalWrapper>
            )}
            {type === 'WIM_CAPTURE_OPTIONS' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-md">
                <WimCaptureModal
                  lang={lang}
                  onClose={handleClose}
                  onCapture={data?.onCapture || ((opts) => {
                    wrappedRunSystemAction('wim_capture', opts, 'WIM Capture');
                    handleClose();
                  })}
                  isExecuting={data?.isExecuting || false}
                  initialOptions={data?.initialOptions || { name: 'Windows Backup', compress: 'fast', checkIntegrity: true, verify: true, useVss: true }}
                  captureDir={data?.captureDir || 'C:\\'}
                  imageFile={data?.imageFile || 'D:\\backup.wim'}
                />
              </ModalWrapper>
            )}
            {type === 'WIM_EXPORT_OPTIONS' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-md">
                <WimExportModal
                  lang={lang}
                  onClose={handleClose}
                  onExport={data?.onExport || ((opts) => {
                    wrappedRunSystemAction('wim_export', opts, 'WIM Export');
                    handleClose();
                  })}
                  isExecuting={data?.isExecuting || false}
                  initialOptions={data?.initialOptions || { compress: 'recovery', checkIntegrity: true }}
                  sourceImage={data?.sourceImage || 'D:\\install.wim'}
                  destImage={data?.destImage || 'D:\\install.esd'}
                  fetchWimIndices={data?.fetchWimIndices}
                />
              </ModalWrapper>
            )}
            {type === 'VHD_CREATE_OPTIONS' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-md">
                <VhdCreateModal
                  lang={lang}
                  onClose={handleClose}
                  onCreate={data?.onCreate || ((opts) => {
                    wrappedRunSystemAction('vhd_create', opts, 'Create VHD');
                    handleClose();
                  })}
                  isExecuting={data?.isExecuting || false}
                />
              </ModalWrapper>
            )}
            {type === 'ISO_MANAGER' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-xl">
                <IsoManagerModal
                  lang={lang}
                  onClose={handleClose}
                  onDismount={data?.onDismount}
                  onMountNew={data?.onMountNew}
                  fetchMountedImages={data?.fetchMountedImages}
                />
              </ModalWrapper>
            )}
            {type === 'VSS_MANAGER' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-4xl">
                <VssManagerModal
                  lang={lang}
                  onClose={handleClose}
                  onOpenStatusMonitor={data?.onOpenStatusMonitor || (() => openModal('VSS_STATUS_MONITOR'))}
                  fetchShadowCopies={data?.fetchShadowCopies}
                  createShadowCopy={data?.createShadowCopy}
                  deleteShadowCopy={data?.deleteShadowCopy}
                  deleteAllShadowCopies={data?.deleteAllShadowCopies}
                  mountShadowCopy={data?.mountShadowCopy}
                  unmountShadowCopy={data?.unmountShadowCopy}
                  openExplorerPath={data?.openExplorerPath}
                  restartVSS={data?.restartVSS}
                  fetchShadowStorage={data?.fetchShadowStorage}
                  addShadowStorage={data?.addShadowStorage}
                  resizeShadowStorage={data?.resizeShadowStorage}
                  deleteShadowStorage={data?.deleteShadowStorage}
                  restoreFiles={data?.restoreFiles}
                />
              </ModalWrapper>
            )}
            {type === 'VSS_STATUS_MONITOR' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-4xl">
                <VSSStatusMonitor
                  lang={lang}
                  onClose={handleClose}
                  onOpenVssManager={data?.onOpenVssManager || (() => openModal('VSS_MANAGER'))}
                  fetchVssDiagnostics={data?.fetchVssDiagnostics}
                  repairServiceBlockages={data?.repairServiceBlockages}
                  resizeStorageToUnbounded={data?.resizeStorageToUnbounded}
                  resetVssWriters={data?.resetVssWriters}
                  purgeOrphanShadows={data?.purgeOrphanShadows}
                  addDefaultStorageAssociation={data?.addDefaultStorageAssociation}
                />
              </ModalWrapper>
            )}
            {type === 'DISK_RESIZE' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-md">
                <ResizePartitionModal 
                  lang={lang}
                  onClose={handleClose}
                  onExecute={data?.onExecute || ((params) => {
                    wrappedRunSystemAction('disk_resize', params, 'Resize Partition');
                    handleClose();
                  })}
                  isExecuting={data?.isExecuting || false}
                  initialParams={data?.initialParams || { disk: 0, part: 1, action: 'extend', sizeMB: 1024, maxShrinkMB: 1024, maxExtendMB: 1024, currentSizeMB: 10240 }}
                  disks={data?.disks || []}
                />
              </ModalWrapper>
            )}
            {type === 'DISK_CREATE' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-md">
                <CreatePartitionModal 
                  lang={lang}
                  onClose={handleClose}
                  onExecute={data?.onExecute || ((params) => {
                    wrappedRunSystemAction('disk_create', params, 'Create Partition');
                    handleClose();
                  })}
                  disks={data?.disks || []}
                  isExecuting={data?.isExecuting || false}
                  initialParams={data?.initialParams || { disk: 0, size: 'MAX', type: 'Primary' }}
                />
              </ModalWrapper>
            )}
            {type === 'DISK_SMART_DIAGNOSTIC' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-3xl">
                <DiskSmartModal 
                  lang={lang}
                  onClose={handleClose}
                  diskNumber={data?.diskNumber ?? data?.driveIndex ?? 0}
                  friendlyName={data?.friendlyName || (data?.driveIndex !== undefined ? `PhysicalDrive ${data.driveIndex}` : 'PhysicalDrive 0')}
                />
              </ModalWrapper>
            )}
            {type === 'DISK_CHANGE_LETTER' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-md">
                <ChangeLetterModal 
                  lang={lang}
                  onClose={handleClose}
                  onExecute={data?.onExecute || ((params) => {
                    wrappedRunSystemAction('disk_change_letter', params, 'Change Letter');
                    handleClose();
                  })}
                  disks={data?.disks || []}
                  isExecuting={data?.isExecuting || false}
                  initialParams={data?.initialParams || { disk: 0, part: 1, currentLetter: 'C' }}
                />
              </ModalWrapper>
            )}
            {type === 'DISK_FORMAT' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-md">
                <FormatPartitionModal 
                  lang={lang}
                  onClose={handleClose}
                  onExecute={data?.onExecute || ((params) => {
                    wrappedRunSystemAction('disk_format', params, 'Format Partition');
                    handleClose();
                  })}
                  disks={data?.disks || []}
                  isExecuting={data?.isExecuting || false}
                  initialParams={data?.initialParams || { disk: 0, part: 1, currentLabel: 'LocalDisk' }}
                />
              </ModalWrapper>
            )}
            {type === 'DISK_DELETE' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-md">
                <DeletePartitionModal 
                  lang={lang}
                  onClose={handleClose}
                  onExecute={data?.onExecute || ((params) => {
                    wrappedRunSystemAction('disk_delete', params, 'Delete Partition');
                    handleClose();
                  })}
                  disks={data?.disks || []}
                  isExecuting={data?.isExecuting || false}
                  initialParams={data?.initialParams || { disk: 0, part: 1 }}
                />
              </ModalWrapper>
            )}
            {type === 'GITHUB_UPDATE' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-2xl">
                <GitHubUpdateModal 
                  isOpen={true}
                  onClose={handleClose}
                  lang={lang}
                  releaseInfo={data?.releaseInfo}
                  currentVersion={data?.currentVersion || CURRENT_APP_VERSION}
                  latestVersion={data?.latestVersion || CURRENT_APP_VERSION}
                />
              </ModalWrapper>
            )}
            {type === 'DLL_INTEGRITY' && (
              <ModalWrapper isOpen={true} onClose={handleClose} onMinimize={handleMinimize} isMinimized={isMinimized} type="center" maxWidth="max-w-4xl">
                <DllIntegrityModal 
                  onClose={handleClose}
                  lang={lang}
                  addLog={addLog}
                />
              </ModalWrapper>
            )}
          </ModalErrorBoundary>
        );
          })}
        </Suspense>
      )}
    </>
  );
};

export default ModalRenderer;
