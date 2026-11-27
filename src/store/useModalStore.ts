import { create } from 'zustand';

export type ModalType = 
  | 'AI_ASSISTANT' 
  | 'HELP_DETAIL' 
  | 'SETUP_WIZARD' 
  | 'MOBILE_CONNECT' 
  | 'GPEDIT' 
  | 'CHKDSK' 
  | 'DISM' 
  | 'APP_REPAIR'
  | 'SYSTEM_APP' 
  | 'STARTUP_MANAGER' 
  | 'EDGE_MANAGER' 
  | 'WIN_PURIFY' 
  | 'APP_HEALTH' 
  | 'SHARING_GUIDE' 
  | 'GAMING_MODE'
  | 'STARTUP_CHOICE'
  | 'LICENSE_AGREEMENT'
  | 'DISK_BATCH_CREATE'
  | 'WIM_INDEX_SELECT'
  | 'WIM_APPLY_OPTIONS'
  | 'WIM_CAPTURE_OPTIONS'
  | 'WIM_EXPORT_OPTIONS'
  | 'VHD_CREATE_OPTIONS'
  | 'ISO_MANAGER'
  | 'DISK_RESIZE'
  | 'DISK_CREATE'
  | 'DISK_CHANGE_LETTER'
  | 'DISK_FORMAT'
  | 'DISK_DELETE'
  | 'OFFLINE_ACCOUNT_REPAIR'
  | 'BOOT_REPAIR'
  | 'IMAGING_PROGRESS'
  | 'OS_INSTALL_DATE'
  | 'DISK_SMART_DIAGNOSTIC'
  | 'VSS_MANAGER'
  | 'VSS_STATUS_MONITOR'
  | 'GITHUB_UPDATE'
  | 'DLL_INTEGRITY';

interface ModalState {
  activeModal: ModalType | null;
  modalData: any;
  minimizedModals: ModalType[];
  modalDataMap: Record<string, any>;
  openModal: (type: ModalType, data?: any) => void;
  closeModal: () => void;
  minimizeModal: (type: ModalType) => void;
  restoreModal: (type: ModalType) => void;
  closeSpecificModal: (type: ModalType) => void;
  isMinimized: (type: ModalType) => boolean;
}

export const useModalStore = create<ModalState>((set, get) => ({
  activeModal: null,
  modalData: null,
  minimizedModals: [],
  modalDataMap: {},
  openModal: (type, data = null) => set((state) => {
    // Keep running background minimized modals, but open the new one as active
    return { 
      activeModal: type, 
      modalData: data, 
      modalDataMap: { ...state.modalDataMap, [type]: data },
      minimizedModals: state.minimizedModals.filter(m => m !== type) 
    };
  }),
  closeModal: () => set((state) => {
    const active = state.activeModal;
    const newDataMap = { ...state.modalDataMap };
    if (active) delete newDataMap[active];
    return { 
      activeModal: null, 
      modalData: null, 
      modalDataMap: newDataMap,
      minimizedModals: active ? state.minimizedModals.filter(m => m !== active) : state.minimizedModals 
    };
  }),
  minimizeModal: (type) => set((state) => {
    if (!state.minimizedModals.includes(type)) {
      return {
        minimizedModals: [...state.minimizedModals, type],
        activeModal: state.activeModal === type ? null : state.activeModal
      };
    }
    return {};
  }),
  restoreModal: (type) => set((state) => ({
    activeModal: type,
    modalData: state.modalDataMap[type] || null,
    minimizedModals: state.minimizedModals.filter(m => m !== type)
  })),
  closeSpecificModal: (type) => set((state) => {
    const newDataMap = { ...state.modalDataMap };
    delete newDataMap[type];
    return {
      activeModal: state.activeModal === type ? null : state.activeModal,
      minimizedModals: state.minimizedModals.filter(m => m !== type),
      modalDataMap: newDataMap,
      modalData: state.activeModal === type ? null : state.modalData
    };
  }),
  isMinimized: (type) => get().minimizedModals.includes(type),
}));
