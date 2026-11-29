; ============================================================================
; AhBi_OS_Install_Date - Dedicated Inno Setup 6 Installer Script
; Features:
;   - Unique fixed GUID AppId & dedicated installation directory layout
;   - Unpacked Multi-File deployment (Zero docs, zero duplicate portable EXEs)
;   - Strict order: Force-kill running apps -> Uninstall old version ->
;       KO/EN License -> Install -> Desktop Shortcut Checkbox -> Launch App
;   - Formal Windows Add/Remove Programs registration
;   - Full Unattended / Silent Installation support (/SILENT, /VERYSILENT)
;   - Silent Windows Firewall rule registration (Base + Versioned names for all EXEs)
; ============================================================================

#define MyAppName "AhBi_OS_Install_Date"
#ifndef MyAppVersion
  #define MyAppVersion "1.4.0"
#endif
#define MyAppPublisher "AhBiYout ((주)청운정보시스템 / cisnet.co.kr)"
#define MyAppURL "https://github.com/AhBiYout-all/AhBi_OS_Install_Date"
#define MyAppBlogURL "https://ahbiyoutvibe.blogspot.com/"
#define MyAppExeName "AhBi_OS_Install_Date.exe"
#define MyCoreExeName "ahbiyout_core.exe"
#define MyCoreRuleLabel "AhBi_OS_Install_Date Core (ahbiyout_core)"

[Setup]
AppId={{8F4A2C9E-3B17-4D6A-9E52-1C7B8A4F3012}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} v{#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppBlogURL}
AppUpdatesURL={#MyAppURL}/releases/latest
AppCopyright=Copyright (c) 1998-2026 AhBiYout. All Rights Reserved.
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
AllowNoIcons=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=admin
Uninstallable=yes
CreateUninstallRegKey=yes
UninstallDisplayIcon={app}\{#MyAppExeName}
UninstallDisplayName={#MyAppName}
VersionInfoVersion={#MyAppVersion}.0
VersionInfoCompany={#MyAppPublisher}
VersionInfoDescription={#MyAppName} Installer
VersionInfoProductName={#MyAppName}
VersionInfoProductVersion={#MyAppVersion}
SetupIconFile=..\icon.ico
OutputDir=..\release
OutputBaseFilename=AhBi_OS_Install_Date-Setup-v{#MyAppVersion}
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
ShowLanguageDialog=yes
UsePreviousLanguage=no
DisableWelcomePage=no
CloseApplications=yes
RestartApplications=no
AppMutex=Global\AhBi_OS_Install_Date_Mutex

[Languages]
Name: "korean"; MessagesFile: "compiler:Default.isl,Korean.isl"; LicenseFile: "LICENSE_KO.txt"
Name: "english"; MessagesFile: "compiler:Default.isl"; LicenseFile: "LICENSE_EN.txt"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: checkedonce

[Dirs]
Name: "{app}\bin"
Name: "{app}\Logs"
Name: "{app}\Backups"

[Files]
; Unpacked Multi-File deployment strictly excluding docs, text licenses, logs, debug symbols, and portable duplicates
Source: "..\release\win-unpacked\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: "*.md,*.txt,*.log,*.pdb,*.iss,*.isl,*.bat,*.ps1,LICENSE*,LICENSES.chromium.html,*Portable*,modules\*,docs\*"
Source: "..\bin\{#MyCoreExeName}"; DestDir: "{app}\bin"; Flags: ignoreversion skipifsourcedoesntexist

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{group}\{cm:UninstallProgram,{#MyAppName}}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#MyAppName}}"; Flags: nowait postinstall skipifsilent

[Code]
const
  MY_APP_GUID = '{8F4A2C9E-3B17-4D6A-9E52-1C7B8A4F3012}';

var
  CleanupExecuted: Boolean;

procedure ForceKillRunningApps();
var
  ResultCode: Integer;
  TaskkillPath: String;
begin
  TaskkillPath := ExpandConstant('{sys}\taskkill.exe');
  Exec(TaskkillPath, '/F /T /IM "{#MyAppExeName}"', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Exec(TaskkillPath, '/F /T /IM "AhBi_OS_Install_Date-Lite.exe"', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Exec(TaskkillPath, '/F /T /IM "{#MyCoreExeName}"', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Sleep(350);
end;

procedure SplitCommandAndParams(const RawCmd: String; var ExePath, Params: String);
var
  Trimmed: String;
  EndQuotePos, SpacePos: Integer;
begin
  Trimmed := Trim(RawCmd);
  ExePath := '';
  Params := '';
  if Trimmed = '' then Exit;

  if Trimmed[1] = '"' then
  begin
    Delete(Trimmed, 1, 1);
    EndQuotePos := Pos('"', Trimmed);
    if EndQuotePos > 0 then
    begin
      ExePath := Copy(Trimmed, 1, EndQuotePos - 1);
      Params := Trim(Copy(Trimmed, EndQuotePos + 1, Length(Trimmed)));
    end
    else
      ExePath := Trimmed;
  end
  else
  begin
    SpacePos := Pos('.exe ', Lowercase(Trimmed));
    if SpacePos > 0 then
    begin
      ExePath := Copy(Trimmed, 1, SpacePos + 3);
      Params := Trim(Copy(Trimmed, SpacePos + 5, Length(Trimmed)));
    end
    else
      ExePath := Trimmed;
  end;
end;

procedure RunSilentUninstallFromKey(const RootKey: Integer; const SubKey: String);
var
  RawCmd, ExePath, Params, LowerExe: String;
  ResultCode: Integer;
begin
  RawCmd := '';
  if not RegQueryStringValue(RootKey, SubKey, 'QuietUninstallString', RawCmd) then
  begin
    if not RegQueryStringValue(RootKey, SubKey, 'UninstallString', RawCmd) then
      Exit;
  end;

  SplitCommandAndParams(RawCmd, ExePath, Params);
  if (ExePath = '') or (not FileExists(ExePath)) then Exit;

  LowerExe := Lowercase(ExtractFileName(ExePath));
  if Pos('unins', LowerExe) = 1 then
  begin
    if Pos('/verysilent', Lowercase(Params)) = 0 then
      Params := Params + ' /VERYSILENT /SUPPRESSMSGBOXES /NORESTART';
  end
  else
  begin
    if (Pos('/s', Lowercase(Params)) = 0) and (Pos('/silent', Lowercase(Params)) = 0) then
      Params := Params + ' /S';
  end;

  Exec(ExePath, Trim(Params), '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Sleep(500);
end;

procedure ScanAndUninstallByDisplayName(const RootKey: Integer);
var
  Subkeys: TArrayOfString;
  I: Integer;
  BaseKey, SubKey, DisplayName: String;
begin
  BaseKey := 'SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall';
  if not RegGetSubkeyNames(RootKey, BaseKey, Subkeys) then Exit;

  for I := 0 to GetArrayLength(Subkeys) - 1 do
  begin
    SubKey := BaseKey + '\' + Subkeys[I];
    if RegQueryStringValue(RootKey, SubKey, 'DisplayName', DisplayName) then
    begin
      if (Pos('AhBi_OS_Install_Date', DisplayName) = 1) then
        RunSilentUninstallFromKey(RootKey, SubKey);
    end;
  end;
end;

procedure UninstallPreviousVersions();
var
  InnoSubKey: String;
begin
  InnoSubKey := 'SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\' + MY_APP_GUID + '_is1';

  { 1. Uninstall prior Inno Setup installations }
  RunSilentUninstallFromKey(HKLM, InnoSubKey);
  RunSilentUninstallFromKey(HKCU, InnoSubKey);

  { 2. Uninstall prior NSIS / manual installations }
  RunSilentUninstallFromKey(HKLM, 'SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\com.ahbiyout.osinstalldate');
  RunSilentUninstallFromKey(HKLM, 'SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\{com.ahbiyout.osinstalldate}');
  RunSilentUninstallFromKey(HKCU, 'SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\com.ahbiyout.osinstalldate');
  RunSilentUninstallFromKey(HKLM, 'SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\AhBiOSInstallDate');

  { 3. Fallback scan by DisplayName }
  ScanAndUninstallByDisplayName(HKLM);
  ScanAndUninstallByDisplayName(HKLM32);
  ScanAndUninstallByDisplayName(HKCU);
end;

procedure AddFirewallRule(const RuleName, ExePath, Direction: String);
var
  ResultCode: Integer;
  Params: String;
  NetshPath: String;
begin
  if not FileExists(ExePath) then Exit;
  NetshPath := ExpandConstant('{sys}\netsh.exe');

  Params := 'advfirewall firewall delete rule name="' + RuleName + '"';
  Exec(NetshPath, Params, '', SW_HIDE, ewWaitUntilTerminated, ResultCode);

  Params := 'advfirewall firewall add rule name="' + RuleName + '" dir=' + Direction + ' action=allow program="' + ExePath + '" enable=yes profile=any';
  Exec(NetshPath, Params, '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
end;

procedure UnregisterFirewallRules();
var
  ResultCode: Integer;
  PsPath, PsCmd, NetshPath: String;
begin
  PsPath := ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe');
  if FileExists(PsPath) then
  begin
    PsCmd := '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "Get-NetFirewallRule -DisplayName ''AhBi_OS_Install_Date*'' -ErrorAction SilentlyContinue | Remove-NetFirewallRule -ErrorAction SilentlyContinue"';
    Exec(PsPath, PsCmd, '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  end;

  NetshPath := ExpandConstant('{sys}\netsh.exe');
  Exec(NetshPath, 'advfirewall firewall delete rule name="{#MyAppName}"', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Exec(NetshPath, 'advfirewall firewall delete rule name="{#MyAppName} v{#MyAppVersion}"', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Exec(NetshPath, 'advfirewall firewall delete rule name="{#MyCoreRuleLabel}"', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Exec(NetshPath, 'advfirewall firewall delete rule name="{#MyCoreRuleLabel} v{#MyAppVersion}"', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
end;

procedure RegisterFirewallRules();
var
  MainExe, CoreExe: String;
begin
  MainExe := ExpandConstant('{app}\{#MyAppExeName}');
  CoreExe := ExpandConstant('{app}\bin\{#MyCoreExeName}');

  UnregisterFirewallRules();

  { Register base app name AND versioned app name for all required binaries }
  AddFirewallRule('{#MyAppName}', MainExe, 'in');
  AddFirewallRule('{#MyAppName}', MainExe, 'out');
  AddFirewallRule('{#MyAppName} v{#MyAppVersion}', MainExe, 'in');
  AddFirewallRule('{#MyAppName} v{#MyAppVersion}', MainExe, 'out');

  if FileExists(CoreExe) then
  begin
    AddFirewallRule('{#MyCoreRuleLabel}', CoreExe, 'in');
    AddFirewallRule('{#MyCoreRuleLabel}', CoreExe, 'out');
    AddFirewallRule('{#MyCoreRuleLabel} v{#MyAppVersion}', CoreExe, 'in');
    AddFirewallRule('{#MyCoreRuleLabel} v{#MyAppVersion}', CoreExe, 'out');
  end;
end;

function InitializeSetup(): Boolean;
begin
  if not CleanupExecuted then
  begin
    CleanupExecuted := True;
    ForceKillRunningApps();
    UninstallPreviousVersions();
  end;
  Result := True;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssInstall then
  begin
    ForceKillRunningApps();
  end
  else if CurStep = ssPostInstall then
  begin
    RegisterFirewallRules();
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usUninstall then
  begin
    ForceKillRunningApps();
    UnregisterFirewallRules();
  end;
end;
