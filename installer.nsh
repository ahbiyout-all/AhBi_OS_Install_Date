; AhBi_OS_Install_Date - Custom NSIS Installation Script (v1.0.5)
; Configures installer details, directory architecture (modules, bin, Logs, Backups), and desktop shortcuts

!macro customHeader
  ShowInstDetails show
  ShowUnInstDetails show
!macroend

!macro customInstall
  DetailPrint "============================================================"
  DetailPrint "  AhBi_OS_Install_Date - SYSTEM INSTALLATION & DEPLOYMENT"
  DetailPrint "============================================================"
  DetailPrint "Target Installation Folder: $INSTDIR"
  
  ; 1. Create directory architecture
  DetailPrint "[1/5] Creating directory architecture..."
  CreateDirectory "$INSTDIR\modules"
  DetailPrint "  -> Created Folder: $INSTDIR\modules"
  CreateDirectory "$INSTDIR\bin"
  DetailPrint "  -> Created Folder: $INSTDIR\bin"
  CreateDirectory "$INSTDIR\Logs"
  DetailPrint "  -> Created Folder: $INSTDIR\Logs"
  CreateDirectory "$INSTDIR\Backups"
  DetailPrint "  -> Created Folder: $INSTDIR\Backups"
  
  ; 2. Determine source executable path
  DetailPrint "[2/5] Verifying Main Control Process..."
  StrCpy $0 "$INSTDIR\AhBi_OS_Install_Date.exe"
  IfFileExists $0 have_source 0
  StrCpy $0 "$INSTDIR\${APP_EXECUTABLE_FILENAME}"

have_source:
  DetailPrint "  -> Main Source Binary: $0"

  ; 3. Extract / deploy standalone AhBi_OS_Install_Date.exe into modules folder
  DetailPrint "[3/5] Deploying standalone module into modules..."
  IfFileExists "$INSTDIR\modules\AhBi_OS_Install_Date.exe" +2 0
    CopyFiles /SILENT $0 "$INSTDIR\modules\AhBi_OS_Install_Date.exe"
  DetailPrint "  -> Module (Standalone): $INSTDIR\modules\AhBi_OS_Install_Date.exe"

  ; 4. Deploy C++ Native Sidecar Core into bin folder
  DetailPrint "[4/5] Linking Native C++ Core Sidecar..."
  IfFileExists "$INSTDIR\ahbiyout_core.exe" 0 +3
    CopyFiles /SILENT "$INSTDIR\ahbiyout_core.exe" "$INSTDIR\bin\ahbiyout_core.exe"
    Delete "$INSTDIR\ahbiyout_core.exe"
    
  DetailPrint "  -> Core Binary: $INSTDIR\bin\ahbiyout_core.exe"

  ; 5. Create Desktop and Start Menu Shortcuts
  DetailPrint "[5/5] Creating Desktop & Start Menu Shortcuts..."
  CreateShortCut "$DESKTOP\AhBi_OS_Install_Date.lnk" "$0" "" "$0" 0
  DetailPrint "  -> Desktop Shortcut Created: $DESKTOP\AhBi_OS_Install_Date.lnk"

  CreateDirectory "$SMPROGRAMS\AhBi_OS_Install_Date"
  CreateShortCut "$SMPROGRAMS\AhBi_OS_Install_Date\AhBi_OS_Install_Date.lnk" "$0"
  CreateShortCut "$SMPROGRAMS\AhBi_OS_Install_Date\AhBi_OS_Install_Date Standalone.lnk" "$INSTDIR\modules\AhBi_OS_Install_Date.exe"
  DetailPrint "  -> Start Menu Shortcuts Configured"

  DetailPrint "============================================================"
  DetailPrint "  [SUCCESS] All files and modules installed to $INSTDIR"
  DetailPrint "============================================================"
!macroend

!macro customUnInstall
  DetailPrint "Removing AhBi_OS_Install_Date Shortcuts and Modules..."
  Delete "$DESKTOP\AhBi_OS_Install_Date.lnk"
  RMDir /r "$SMPROGRAMS\AhBi_OS_Install_Date"
  RMDir /r "$INSTDIR\modules"
  RMDir /r "$INSTDIR\bin"
  RMDir /r "$INSTDIR\Logs"
  RMDir /r "$INSTDIR\Backups"
  DetailPrint "Cleanup completed."
!macroend
