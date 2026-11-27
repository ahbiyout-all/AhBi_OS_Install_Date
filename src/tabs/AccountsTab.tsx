
import { systemApi } from '@/services/systemApi';
import { WinpeDialog } from '@/lib/winpeDialog';
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import { SYSTEM_ICONS, I18N, THEMES } from '@/constants';
import { LocalUser, RunOnSystem, SystemCommand } from '@/types';
import ActionCard from '@/components/ActionCard';
import ToggleCard from '@/components/ToggleCard';
import { sanitizeForPowerShell, isValidWindowsUsername } from '@/utils/security';
import { useModalStore } from '@/store/useModalStore';
import { useAppStore } from '@/store/useAppStore';
import { getAccountObserver } from '@/utils/accountObserver';

interface LocalUserExtended extends LocalUser {
  PasswordRequired: boolean;
  HasPassword: boolean;
  FullName: string;
  PasswordLastSetFormatted?: string | null;
  LastLogonFormatted?: string | null;
  IsAdmin?: boolean;
}

interface AccountsTabProps {
  lang: 'KO' | 'EN';
  currentUser: string;
  setRemountKey: React.Dispatch<React.SetStateAction<number>>;
  isExecuting?: boolean;
  isHelpMode?: boolean;
  onShowHelp?: (key: string) => void;
  hasPowerShell?: boolean | null;
  targetDrive: string;
  addLog: (msg: string, type?: 'info' | 'error' | 'success' | 'warning' | 'command') => void;
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
}

const AccountsTab: React.FC<AccountsTabProps> = ({ 
  lang, 
  currentUser, 
  setRemountKey, 
  isExecuting, 
  isHelpMode, 
  onShowHelp, 
  hasPowerShell,
  targetDrive,
  addLog,
  runSystemAction
}) => {
  const t = I18N[lang];
  const { themeId } = useAppStore();
  const isLight = THEMES[themeId]?.isLight;
  const { openModal } = useModalStore();

  const [activeUsers, setActiveUsers] = useState<LocalUserExtended[]>([]);
  const [newAccountName, setNewAccountName] = useState('');
  const [newAccountPassword, setNewAccountPassword] = useState('');
  const [newAccountRole, setNewAccountRole] = useState<'Standard' | 'Admin'>('Standard');
  const [targetUserName, setTargetUserName] = useState('');
  const [changePassword, setChangePassword] = useState('');
  const [adminActive, setAdminActive] = useState(false);
  const [guestActive, setGuestActive] = useState(false);
  const [adminName, setAdminName] = useState('Administrator');
  const [guestName, setGuestName] = useState('Guest');
  const [isFetching, setIsFetching] = useState(false);
  const [activeActionKey, setActiveActionKey] = useState<string | null>(null);

  // User Account List Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState<'ALL' | 'ACTIVE' | 'VULNERABLE' | 'ADMIN'>('ALL');
  
  // Card Sections Search & Filter State
  const [cardSearchQuery, setCardSearchQuery] = useState('');
  const [selectedCardFilter, setSelectedCardFilter] = useState<'ALL' | 'POLICIES' | 'ACCOUNTS' | 'CREATE' | 'GUIDE'>('ALL');
  
  const [isPasswordSharingOn, setIsPasswordSharingOn] = useState<boolean | null>(null);
  const [isPolicyLoading, setIsPolicyLoading] = useState(false);
  const [showCloneProfileModal, setShowCloneProfileModal] = useState(false);
  const [showRollbackProfileModal, setShowRollbackProfileModal] = useState(false);

  const hasSetDefaultUser = useRef(false);

  // 삭제가 금지된 시스템 보호 계정 리스트
  const PROTECTED_ACCOUNTS = ['administrator', 'guest', 'defaultaccount', 'wdagutilityaccount', 'utilityaccount'];

  const syncSharingPolicy = useCallback(async () => {
    if (!systemApi) return;
    if (hasPowerShell === null || hasPowerShell === undefined) return;
    setIsPolicyLoading(true);
    let val = "";
    if (hasPowerShell) {
      const res = await runSystemAction('accounts-fetch-sharing-policy', { cmd: { ps: '(Get-ItemProperty "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Lsa" -ErrorAction SilentlyContinue).everyoneincludesanonymous', cmd: '(Get-ItemProperty "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Lsa" -ErrorAction SilentlyContinue).everyoneincludesanonymous' } }, 'ACCOUNTS_FETCH_SHARING_POLICY', true);
      val = res.output?.trim() || "";
    } else {
      const res = await runSystemAction('accounts-fetch-sharing-policy', { cmd: { ps: 'reg query "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Lsa" /v everyoneincludesanonymous', cmd: 'reg query "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Lsa" /v everyoneincludesanonymous' } }, 'ACCOUNTS_FETCH_SHARING_POLICY', true);
      const match = res.output?.match(/everyoneincludesanonymous\s+REG_DWORD\s+0x(\d+)/);
      if (match) val = parseInt(match[1], 16).toString();
    }
    setIsPasswordSharingOn(val === "0");
    setIsPolicyLoading(false);
  }, [hasPowerShell, runSystemAction]);

  const isFetchingRef = useRef(false);

  const fetchUsers = useCallback(async () => {
    if (!systemApi || isFetchingRef.current) return;
    if (hasPowerShell === null || hasPowerShell === undefined) return;
    isFetchingRef.current = true;
    setIsFetching(true);
    try {
      let fetchedUsers: LocalUserExtended[] = [];

      if (hasPowerShell) {
        const psCmd = `
          $ErrorActionPreference = "SilentlyContinue";
          Add-Type -AssemblyName System.DirectoryServices.AccountManagement;
          $pc = New-Object System.DirectoryServices.AccountManagement.PrincipalContext([System.DirectoryServices.AccountManagement.ContextType]::Machine);
          
          $adminMembers = @();
          try {
              $adminGroup = (Get-LocalGroup | Where-Object { $_.SID.Value -eq 'S-1-5-32-544' }).Name;
              if (!$adminGroup) { $adminGroup = "Administrators" }
              $adminMembers = (Get-LocalGroupMember -Group $adminGroup | Select-Object -ExpandProperty Name | ForEach-Object { $_.Split('\\')[-1] });
          } catch {
              try {
                  $netOut = cmd.exe /c "net localgroup Administrators";
                  $lines = $netOut -split "\`r?\`n";
                  $start = $false;
                  foreach ($l in $lines) {
                      if ($l -match "^--") { $start = $true; continue }
                      if ($start -and ($l -match "completed" -or $l -match "명령을")) { break }
                      if ($start -and $l.Trim()) { $adminMembers += $l.Trim() }
                  }
              } catch {}
          }

          Get-LocalUser | Select-Object Name, FullName, Enabled, Description, PasswordRequired, PasswordLastSet, LastLogon, @{Name="SID";Expression={$_.SID.Value}} | ForEach-Object {
              $pwLastSet = if ($_.PasswordLastSet) { $_.PasswordLastSet.ToString("yyyy-MM-dd HH:mm:ss") } else { $null }
              $lastLogon = if ($_.LastLogon) { $_.LastLogon.ToString("yyyy-MM-dd HH:mm:ss") } else { $null }
              
              $isAdmin = ($_.SID.Value -match "-500$") -or ($adminMembers -contains $_.Name) -or ($_.Name -eq "Administrator") -or ($_.Name -eq "관리자");

              $hasNoPw = $false;
              if ($_.Enabled) {
                  # 1. Primary check: ADSI ChangePassword test (extremely reliable local offline check)
                  try {
                      $de = [ADSI]"WinNT://localhost/$($_.Name),user";
                      $de.ChangePassword("", "");
                      $hasNoPw = $true;
                  } catch {
                      $exStr = $_.Exception.ToString();
                      if ($exStr -match "0x8007052e" -or $exStr -match "wrong" -or $exStr -match "incorrect" -or $exStr -match "잘못된" -or $exStr -match "암호가 올바르지") {
                          $hasNoPw = $false;
                      } else {
                          $hasNoPw = $true;
                      }
                  }
                  
                  # 2. Secondary verification via ValidateCredentials if ADSI is inconclusive
                  if (!$hasNoPw) {
                      try {
                          $hasNoPw = $pc.ValidateCredentials($_.Name, "");
                      } catch {
                          $exMsg = $_.Exception.ToString();
                          if ($exMsg -match "1327" -or $exMsg -match "0x8007052f" -or $exMsg -match "0xC000006E" -or $exMsg -match "blank password" -or $exMsg -match "restriction" -or $exMsg -match "제한" -or $exMsg -match "빈 암호" -or $exMsg -match "-2147023569") {
                              $hasNoPw = $true;
                          }
                      }
                  }
              } else {
                  $hasNoPw = ($_.Name -eq "Guest") -or ($_.Name -eq "DefaultAccount");
              }
              $hasPw = !$hasNoPw;

              $_ | Add-Member -MemberType NoteProperty -Name PasswordLastSetFormatted -Value $pwLastSet -Force -PassThru | 
                   Add-Member -MemberType NoteProperty -Name LastLogonFormatted -Value $lastLogon -Force -PassThru | 
                   Add-Member -MemberType NoteProperty -Name HasPassword -Value $hasPw -Force -PassThru |
                   Add-Member -MemberType NoteProperty -Name IsAdmin -Value $isAdmin -Force -PassThru
          } | ConvertTo-Json
        `.trim();
        
        const res = await runSystemAction('accounts-fetch-users', { cmd: { ps: psCmd, cmd: psCmd } }, 'ACCOUNTS_FETCH_USERS', true);
        if (res.success && res.output) {
          try {
            const parsed = JSON.parse(res.output);
            fetchedUsers = Array.isArray(parsed) ? parsed : [parsed];
          } catch (parseErr) {
            if (!res.output.includes("Mock response") && !res.output.includes("Action executed via fallback")) {
              console.error("Failed to parse users JSON:", parseErr, res.output);
            }
          }
        }
      } 
      
      if (fetchedUsers.length === 0) {
        // CMD/WinPE Fallback: Try WMIC first for detailed info with real Enabled status
        const wmicRes = await runSystemAction('accounts-fetch-wmic', { cmd: { ps: 'wmic useraccount get name,disabled', cmd: 'wmic useraccount get name,disabled' } }, 'ACCOUNTS_FETCH_WMIC', true);
        
        if (wmicRes.success && wmicRes.output && wmicRes.output.toLowerCase().includes('disabled')) {
          const lines = wmicRes.output.split('\n');
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.toLowerCase().startsWith('disabled') || trimmed.toLowerCase().startsWith('name')) continue;
            const parts = trimmed.split(/\s+/);
            if (parts.length >= 2) {
              const disabledStr = parts[0].toUpperCase();
              const name = parts.slice(1).join(' ').trim();
              if (name) {
                const lower = name.toLowerCase();
                const isNoPwAccount = ['guest', 'defaultaccount', 'wdagutilityaccount'].includes(lower);
                const isAdmin = lower === 'administrator' || lower === '관리자';
                fetchedUsers.push({
                  Name: name,
                  FullName: '',
                  Enabled: disabledStr === 'FALSE',
                  Description: '',
                  PasswordRequired: !isNoPwAccount,
                  HasPassword: !isNoPwAccount,
                  IsAdmin: isAdmin
                });
              }
            }
          }
        }
      }

      // If WMIC is not available or returned empty, fallback to net user
      if (fetchedUsers.length === 0) {
        const res = await runSystemAction('accounts-fetch-users-cmd', { cmd: { ps: 'cmd /c "net user"', cmd: 'cmd /c "net user"' } }, 'ACCOUNTS_FETCH_USERS_CMD', true);
        if (res.success && res.output) {
          const lines = res.output.split('\n');
          const userNames: string[] = [];
          let startParsing = false;
          for (const line of lines) {
            if (line.includes('-------------------------------------------------------------------------------')) {
              startParsing = true;
              continue;
            }
            if (startParsing) {
              if (line.includes('명령을 잘 마쳤습니다') || line.includes('The command completed successfully')) break;
              const names = line.split(/\s{2,}/).filter(n => n.trim());
              userNames.push(...names);
            }
          }
          
          fetchedUsers = userNames.map(name => {
            const uName = name.trim();
            const lowerName = uName.toLowerCase();
            const isNoPwAccount = ['guest', 'defaultaccount', 'wdagutilityaccount'].includes(lowerName);
            const isAdmin = lowerName === 'administrator' || lowerName === '관리자';
            return {
              Name: uName,
              FullName: '',
              Enabled: true,
              Description: '',
              PasswordRequired: !isNoPwAccount,
              HasPassword: !isNoPwAccount,
              IsAdmin: isAdmin
            };
          });
        }
      }

      if (fetchedUsers.length > 0) {
        setActiveUsers(fetchedUsers);

        const adminObj = fetchedUsers.find((u: any) => (u.SID && u.SID.endsWith('-500')) || u.Name.toLowerCase() === 'administrator' || u.Name === '관리자');
        if (adminObj) {
          setAdminActive(adminObj.Enabled);
          setAdminName(adminObj.Name);
        } else {
          setAdminActive(false);
        }
        
        const guestObj = fetchedUsers.find((u: any) => (u.SID && u.SID.endsWith('-501')) || u.Name.toLowerCase() === 'guest' || u.Name === '손님' || u.Name === 'guset');
        if (guestObj) {
          setGuestActive(guestObj.Enabled);
          setGuestName(guestObj.Name);
        } else {
          setGuestActive(false);
        }
      } else {
        addLog(lang === 'KO' ? "사용자 목록을 가져오지 못했습니다." : "Failed to fetch user list.", 'error');
      }
    } catch (e) { 
      console.error("Failed to parse users", e); 
    } finally {
      isFetchingRef.current = false;
      setIsFetching(false);
    }
  }, [hasPowerShell, runSystemAction, addLog, lang]);

  useEffect(() => { 
    fetchUsers(); 
    syncSharingPolicy();
  }, [fetchUsers, syncSharingPolicy]);

  // Real-time SAM/Registry Observer Subscription
  useEffect(() => {
    if (hasPowerShell === null || hasPowerShell === undefined) return;
    const observer = getAccountObserver(runSystemAction, lang, false, targetDrive, addLog);
    const unsubscribe = observer.subscribe((status) => {
      setAdminActive(status.adminActive);
      setGuestActive(status.guestActive);
      if (status.adminName) {
        setAdminName(status.adminName);
      }
      if (status.guestName) {
        setGuestName(status.guestName);
      }
    });
    return () => {
      unsubscribe();
    };
  }, [runSystemAction, lang, targetDrive, addLog, hasPowerShell]);

  useEffect(() => {
    if (currentUser && !hasSetDefaultUser.current) {
      setTargetUserName(currentUser);
      hasSetDefaultUser.current = true;
    }
  }, [currentUser]);

  const handleTogglePasswordSharing = async () => {
    if (isPasswordSharingOn === null || isPolicyLoading) return;
    const previousState = isPasswordSharingOn;
    const newState = !previousState;
    // Optimistic UI update
    setIsPasswordSharingOn(newState);
    setIsPolicyLoading(true);
    const value = newState ? 0 : 1;
    
    try {
      const result = await runSystemAction('accounts-run-raw', { cmd: `reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Lsa" /v everyoneincludesanonymous /t REG_DWORD /d ${value} /f` }, lang === 'KO' ? "암호 보호 공유 설정 변경" : "Toggle Password Protected Sharing");
      
      if (result.success) {
        await syncSharingPolicy();
        addLog(lang === 'KO' ? "암호 보호 공유 설정이 변경되었습니다." : "Password protected sharing policy updated.", 'success');
      } else {
        setIsPasswordSharingOn(previousState);
        addLog(lang === 'KO' ? "설정 변경 실패." : "Failed to update policy.", 'error');
      }
    } catch {
      setIsPasswordSharingOn(previousState);
    } finally {
      setIsPolicyLoading(false);
    }
  };

  const handleCreateAccount = async () => {
    const name = newAccountName.trim();
    if (!name) return;

    if (!isValidWindowsUsername(name)) {
        await WinpeDialog.alert(lang === 'KO' ? "올바르지 않은 계정 이름 형식입니다. (특수문자 제외 20자 이내)" : "Invalid username format. (No special chars, max 20 chars)");
        return;
    }

    if (activeUsers.some(u => u.Name.toLowerCase() === name.toLowerCase())) {
        await WinpeDialog.alert(lang === 'KO' ? "이미 존재하는 계정 이름입니다." : "User already exists.");
        return;
    }

    const isAdmin = newAccountRole === 'Admin';
    const safeName = sanitizeForPowerShell(name);
    const safePass = sanitizeForPowerShell(newAccountPassword);
    
    addLog(lang === 'KO' ? `계정 생성 중: ${name}` : `Creating account: ${name}`, 'info');
    setActiveActionKey('create-account');
    
    try {
      let cmd = `$ErrorActionPreference = "SilentlyContinue"; `;
      if (safePass) {
        cmd += `New-LocalUser -Name "${safeName}" -Password (ConvertTo-SecureString "${safePass}" -AsPlainText -Force) -Description "AhBiYoutHelper Account" -PasswordNeverExpires; if (-not $?) { cmd.exe /c "net user \`"${safeName}\`" \`"${safePass}\`" /add /expires:never" }; `;
      } else {
        cmd += `New-LocalUser -Name "${safeName}" -NoPassword -Description "AhBiYoutHelper Account" -PasswordNeverExpires; if (-not $?) { cmd.exe /c "net user \`"${safeName}\`" /add /expires:never" }; `;
      }
      
      if (isAdmin) {
        cmd += `$adminGroup = (Get-LocalGroup | Where-Object { $_.SID.Value -eq 'S-1-5-32-544' }).Name; if ($adminGroup) { Add-LocalGroupMember -Group $adminGroup -Member "${safeName}" } else { Add-LocalGroupMember -Group "Administrators" -Member "${safeName}" }; if (-not $?) { cmd.exe /c "net localgroup Administrators \`"${safeName}\`" /add" }; `;
      }
      cmd += `Set-LocalUser -Name "${safeName}" -PasswordNeverExpires $true -ErrorAction SilentlyContinue; cmd.exe /c "wmic useraccount where name='${safeName}' set PasswordExpires=FALSE"`;
      
      const result = await runSystemAction('accounts-run-raw', { cmd }, lang === 'KO' ? `계정 생성: ${name}` : `Create account: ${name}`);
      
      if (result.success) {
        addLog(lang === 'KO' ? "계정이 성공적으로 생성되었습니다." : "Account created successfully.", 'success');
        setNewAccountName('');
        setNewAccountPassword('');
        setTargetUserName(name);
        await fetchUsers();
      } else {
        addLog(lang === 'KO' ? "계정 생성 실패." : "Failed to create account.", 'error');
      }
    } finally {
      setActiveActionKey(null);
    }
  };

  const handlePresetShare = async () => {
    setActiveActionKey('preset-share');
    try {
      await runSystemAction('accounts-create-share-preset', undefined, lang === 'KO' ? "공유 전용 계정 생성" : "Create Share Preset");
      await fetchUsers();
    } finally {
      setActiveActionKey(null);
    }
  };

  const handleToggleSpecialAccount = async (accountName: string, currentStatus: boolean, key: string) => {
    if (activeActionKey) return;
    const newState = !currentStatus;
    // Optimistic UI update: update activeUsers local state immediately
    setActiveUsers(prev => prev.map(u => u.Name.toLowerCase() === accountName.toLowerCase() ? { ...u, Enabled: newState } : u));
    if (key === 'adminAccount') setAdminActive(newState);
    if (key === 'guestAccount') setGuestActive(newState);

    const safeAccountName = sanitizeForPowerShell(accountName);
    setActiveActionKey(key);
    
    addLog(lang === 'KO' ? `${accountName} 계정 ${newState ? '활성화' : '비활성화'} 중` : `${accountName} account ${newState ? 'enabling' : 'disabling'}`, 'info');
    
    const cmd = newState 
      ? `$ErrorActionPreference = "SilentlyContinue"; Enable-LocalUser -Name "${safeAccountName}"; if (-not $?) { cmd.exe /c "net user \`"${safeAccountName}\`" /active:yes" }` 
      : `$ErrorActionPreference = "SilentlyContinue"; Disable-LocalUser -Name "${safeAccountName}"; if (-not $?) { cmd.exe /c "net user \`"${safeAccountName}\`" /active:no" }`;
    
    try {
      const result = await runSystemAction('accounts-run-raw', { cmd }, lang === 'KO' ? `${accountName} 계정 상태 변경` : `Toggle ${accountName} status`);
      
      if (result.success) {
        addLog(lang === 'KO' ? "계정 상태가 변경되었습니다." : "Account status updated.", 'success');
        await fetchUsers();
        const observer = getAccountObserver(runSystemAction, lang, false, targetDrive, addLog);
        await observer.forceCheck();
      } else {
        setActiveUsers(prev => prev.map(u => u.Name.toLowerCase() === accountName.toLowerCase() ? { ...u, Enabled: currentStatus } : u));
        if (key === 'adminAccount') setAdminActive(currentStatus);
        if (key === 'guestAccount') setGuestActive(currentStatus);
        addLog(lang === 'KO' ? "계정 상태 변경 실패." : "Failed to update account status.", 'error');
      }
    } catch {
      setActiveUsers(prev => prev.map(u => u.Name.toLowerCase() === accountName.toLowerCase() ? { ...u, Enabled: currentStatus } : u));
      if (key === 'adminAccount') setAdminActive(currentStatus);
      if (key === 'guestAccount') setGuestActive(currentStatus);
    } finally {
      setActiveActionKey(null);
    }
  };

  const handleUpdatePassword = async () => {
    const target = targetUserName.trim();
    if (!target) return;
    
    if (!changePassword) {
      await WinpeDialog.alert(lang === 'KO' ? "변경할 비밀번호를 입력해주세요." : "Please enter a new password.");
      return;
    }
    
    const safeTarget = sanitizeForPowerShell(target);
    const safePass = sanitizeForPowerShell(changePassword);

    setActiveActionKey('update-password');
    addLog(lang === 'KO' ? `비밀번호 변경 중: ${target}` : `Updating password for: ${target}`, 'info');
    try {
      const result = await runSystemAction('accounts-run-raw', { cmd: `$ErrorActionPreference = "SilentlyContinue"; Set-LocalUser -Name "${safeTarget}" -Password (ConvertTo-SecureString "${safePass}" -AsPlainText -Force); if (-not $?) { cmd.exe /c "net user \`"${safeTarget}\`" \`"${safePass}\`"" }` }, lang === 'KO' ? `비밀번호 변경: ${target}` : `Update password: ${target}`);
      
      if (result.success) {
        addLog(lang === 'KO' ? "비밀번호가 성공적으로 변경되었습니다." : "Password updated successfully.", 'success');
        setChangePassword('');
        await fetchUsers();
      } else {
        addLog(lang === 'KO' ? "비밀번호 변경 실패." : "Failed to update password.", 'error');
      }
    } finally {
      setActiveActionKey(null);
    }
  };

  const handleClearPassword = async () => {
    const target = targetUserName.trim();
    if (!target) return;

    if (!(await WinpeDialog.confirm(lang === 'KO' ? `'${target}' 계정의 비밀번호를 완전히 제거하고 빈 암호로 초기화하시겠습니까?` : `Remove password and set to blank for '${target}'?`))) {
      return;
    }

    const safeTarget = sanitizeForPowerShell(target);
    setActiveActionKey('clear-password');
    addLog(lang === 'KO' ? `비밀번호 초기화 중: ${target}` : `Clearing password for: ${target}`, 'info');
    try {
      const result = await runSystemAction('accounts-run-raw', { cmd: `$ErrorActionPreference = "SilentlyContinue"; try { Set-LocalUser -Name "${safeTarget}" -PasswordRequired $false } catch {}; net user "${safeTarget}" ""` }, lang === 'KO' ? `비밀번호 초기화: ${target}` : `Clear password: ${target}`);
      
      if (result.success) {
        addLog(lang === 'KO' ? "비밀번호가 초기화되었습니다." : "Password cleared.", 'success');
        await fetchUsers();
      } else {
        addLog(lang === 'KO' ? "비밀번호 초기화 실패." : "Failed to clear password.", 'error');
      }
    } finally {
      setActiveActionKey(null);
    }
  };

  const handleDeleteAccount = async (name: string) => {
    if (await WinpeDialog.confirm(lang === 'KO' ? `'${name}' 계정을 영구 삭제하시겠습니까?` : `Delete '${name}' permanently?`)) {
      const safeName = sanitizeForPowerShell(name);
      addLog(lang === 'KO' ? `계정 삭제 중: ${name}` : `Deleting account: ${name}`, 'info');
      const result = await runSystemAction('accounts-run-raw', { cmd: `$ErrorActionPreference = "SilentlyContinue"; Remove-LocalUser -Name "${safeName}"; if (-not $?) { cmd.exe /c "net user \`"${safeName}\`" /delete" }` }, lang === 'KO' ? `계정 삭제: ${name}` : `Delete account: ${name}`);
      
      if (result.success) {
        addLog(lang === 'KO' ? "계정이 삭제되었습니다." : "Account deleted.", 'success');
        if (targetUserName.toLowerCase() === name.toLowerCase()) {
          setTargetUserName('');
        }
        await fetchUsers();
      } else {
        addLog(lang === 'KO' ? "계정 삭제 실패." : "Failed to delete account.", 'error');
      }
    }
  };

  const handleMsaClean = async () => {
    const confirmMsg = lang === 'KO' 
      ? "모든 사용자 프로필의 Microsoft 계정(MSA) 연결 정보를 강제 정화하시겠습니까?"
      : "Purge all Microsoft account connection info from all profiles?";
    
    if (!(await WinpeDialog.confirm(confirmMsg))) return;

    setActiveActionKey('msaClean');
    addLog(lang === 'KO' ? "MSA 연결 정화 중..." : "Purging MSA connections...", 'info');
    
    try {
      const cmd = `
        $paths = @("HKLM:\\SOFTWARE\\Microsoft\\IdentityStore\\Cache", "HKLM:\\SOFTWARE\\Microsoft\\IdentityStore\\Identities");
        foreach ($path in $paths) {
          if (Test-Path $path) { Remove-Item -Path $path -Recurse -Force -ErrorAction SilentlyContinue }
        }
      `.trim();
      
      const result = await runSystemAction('accounts-run-raw', { cmd }, lang === 'KO' ? "MSA 연결 정화" : "Purge MSA connections");
      
      if (result.success) {
        addLog(lang === 'KO' ? "MSA 연결 정보가 정화되었습니다." : "MSA connections purged.", 'success');
      } else {
        addLog(lang === 'KO' ? "MSA 정화 실패." : "Failed to purge MSA connections.", 'error');
      }
    } finally {
      setActiveActionKey(null);
    }
  };

  const handleFixLogonScreen = async () => {
    setActiveActionKey('logonFix');
    addLog(lang === 'KO' ? "로그인 화면 사용자 목록 복구 중..." : "Restoring logon screen user list...", 'info');
    
    try {
      const cmd = `reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Authentication\\LogonUI" /v ShowTabletPCInputPanel /t REG_DWORD /d 0 /f; reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System" /v dontdisplaylastusername /t REG_DWORD /d 0 /f`;
      
      const result = await runSystemAction('accounts-run-raw', { cmd }, lang === 'KO' ? "로그인 화면 사용자 목록 복구" : "Restore logon screen user list");
      
      if (result.success) {
        addLog(lang === 'KO' ? "로그인 화면이 복구되었습니다." : "Logon screen restored.", 'success');
      } else {
        addLog(lang === 'KO' ? "로그인 화면 복구 실패." : "Failed to restore logon screen.", 'error');
      }
    } finally {
      setActiveActionKey(null);
    }
  };

  const handleOfflineAccountUnlock = () => {
    openModal('OFFLINE_ACCOUNT_REPAIR');
  };

  const handleExecuteCloneProfile = async () => {
    setActiveActionKey('cloneDefaultProfile');
    addLog(lang === 'KO' ? "현재 사용자 설정을 Windows 기본 프로필(Default)로 복제 중..." : "Cloning current user profile to Windows Default...", 'info');
    try {
      const res = await runSystemAction('accounts-clone-default-profile', {}, lang === 'KO' ? "기본 프로필 복제" : "Clone Default Profile");
      if (res.success) {
        addLog(lang === 'KO' ? "성공: 현재 사용자 설정이 Windows 기본 프로필(C:\\Users\\Default)로 복제되었습니다. (신규 계정에 자동 적용됨)" : "Success: Profile cloned to Windows Default profile.", 'success');
      } else {
        addLog(lang === 'KO' ? `복제 실패: ${res.error || res.output}` : `Failed to clone profile: ${res.error || res.output}`, 'error');
      }
    } finally {
      setActiveActionKey(null);
      setShowCloneProfileModal(false);
    }
  };

  const handleExecuteRestoreProfile = async () => {
    setActiveActionKey('restoreDefaultProfile');
    addLog(lang === 'KO' ? "백업된 Windows 기본 프로필(Default) 복원 중..." : "Restoring backed-up Windows Default profile...", 'info');
    try {
      const res = await runSystemAction('accounts-restore-default-profile', {}, lang === 'KO' ? "기본 프로필 복원" : "Restore Default Profile");
      if (res.success) {
        addLog(lang === 'KO' ? "성공: 원본 Windows 기본 프로필로 롤백 복원되었습니다." : "Success: Original Windows Default profile restored.", 'success');
      } else {
        addLog(lang === 'KO' ? `복원 실패: ${res.error || res.output}` : `Failed to restore profile: ${res.error || res.output}`, 'error');
      }
    } finally {
      setActiveActionKey(null);
      setShowRollbackProfileModal(false);
    }
  };

  const selectUser = (name: string) => setTargetUserName(name);

  const isGuestShareActive = activeUsers.some(u => u.Name === 'Guest_Share');

  // Filtered Users
  const filteredUsers = activeUsers.filter(user => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = user.Name.toLowerCase().includes(q);
      const matchFullName = (user.FullName || '').toLowerCase().includes(q);
      const matchDesc = (user.Description || '').toLowerCase().includes(q);
      if (!matchName && !matchFullName && !matchDesc) return false;
    }
    if (filterRole === 'ACTIVE') return user.Enabled;
    if (filterRole === 'VULNERABLE') return user.Enabled && !user.HasPassword;
    if (filterRole === 'ADMIN') return user.IsAdmin;
    return true;
  });

  const totalCount = activeUsers.length;
  const activeCount = activeUsers.filter(u => u.Enabled).length;
  const vulnerableCount = activeUsers.filter(u => u.Enabled && !u.HasPassword).length;
  const adminCount = activeUsers.filter(u => u.IsAdmin).length;

  const matchCard = useCallback((title?: string, desc?: string, badge?: string, extra?: string) => {
    if (!cardSearchQuery.trim()) return true;
    const q = cardSearchQuery.toLowerCase();
    return (
      (title?.toLowerCase().includes(q) ?? false) ||
      (desc?.toLowerCase().includes(q) ?? false) ||
      (badge?.toLowerCase().includes(q) ?? false) ||
      (extra?.toLowerCase().includes(q) ?? false)
    );
  }, [cardSearchQuery]);

  const cardCategoryCounts = useMemo(() => {
    // POLICIES: 6 cards
    let policiesCount = 0;
    if (matchCard(t.accounts.btnAdmin, t.accounts.btnAdminDesc, 'Administrator')) policiesCount++;
    if (matchCard(t.accounts.btnGuest, t.accounts.btnGuestDesc, 'Guest')) policiesCount++;
    if (matchCard(t.accounts.logonFix, t.accounts.logonFixDesc, 'RECOVERY')) policiesCount++;
    if (matchCard(t.accounts.msaTitle, t.accounts.msaDesc, 'CLEAN & LOGOUT')) policiesCount++;
    if (matchCard(lang === 'KO' ? '오프라인 SAM 계정 잠금 해제 & 비밀번호 복구' : 'Offline SAM Account Unlock & Password Reset', lang === 'KO' ? '윈도우 부팅 불가 또는 비밀번호 분실 시 오프라인 드라이브의 SAM 하이브를 직접 수정하여 계정 잠금을 해제하고 새 비밀번호를 부여합니다.' : 'Directly modify SAM registry hive on offline drive to unlock accounts or reset forgotten passwords in WinPE.', 'WINPE RECOVERY')) policiesCount++;
    if (matchCard(t.accounts.btnPreset, t.accounts.btnPresetDesc, 'ADSI PRESET')) policiesCount++;

    // CREATE: Account creation, Password management, Password sharing notice
    let createCount = 0;
    if (matchCard(t.accounts.createTitle, `${t.accounts.username} ${t.accounts.password}`)) createCount++;
    if (matchCard(t.accounts.pwTitle, `${t.accounts.pwDesc} ${t.accounts.targetUser} ${t.accounts.newPw}`)) createCount++;
    if (matchCard(lang === 'KO' ? '공유 전제 조건: 암호 보호 공유' : 'Prerequisite: Password Protected Sharing', lang === 'KO' ? '타 PC에서 접근 시 계정 아이디와 암호를 요구하여 안전합니다.' : 'Users will be prompted for ID/PW.')) createCount++;

    // ACCOUNTS: Account list card / users
    let accountsCount = 0;
    if (matchCard(lang === 'KO' ? '사용자 계정 목록' : 'User Accounts List', `${totalCount} accounts`)) accountsCount++;
    if (activeUsers.some(u => matchCard(u.Name, u.Description, u.FullName))) accountsCount++;

    // GUIDE: Step-by-step guest sharing
    let guideCount = 0;
    if (matchCard(t.accounts.howToGuest, 'Guest_Share 1234 Step 01 Step 02 Step 03 Step 04')) guideCount++;

    const total = policiesCount + createCount + accountsCount + guideCount;
    return {
      policies: policiesCount,
      create: createCount,
      accounts: accountsCount,
      guide: guideCount,
      total,
    };
  }, [matchCard, t, lang, activeUsers, totalCount]);

  return (
    <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
      {/* 🔍 CARD SEARCH & FILTER TOOLBAR */}
      <div className={`p-4 rounded-3xl border transition-all ${
        isLight ? 'bg-white/80 border-slate-200 shadow-sm' : 'bg-slate-900/60 border-white/10 shadow-xl'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center gap-3 justify-between">
          <div className="relative flex-1">
            <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${isLight ? 'text-slate-400' : 'text-slate-500'}`} />
            <input
              type="text"
              value={cardSearchQuery}
              onChange={(e) => setCardSearchQuery(e.target.value)}
              placeholder={lang === 'KO' ? '계정 기능, 정책 카드, 관리 도구 검색... (예: 관리자, SAM, 비밀번호, MSA, 프리셋)' : 'Search account cards, policies & tools... (e.g. Admin, SAM, Password, MSA, Preset)'}
              className={`w-full pl-10 pr-10 py-2 text-xs rounded-2xl border transition-all focus:outline-none ${
                isLight 
                  ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white' 
                  : 'bg-black/40 border-white/10 text-white placeholder-slate-500 focus:border-blue-500 focus:bg-black/60'
              }`}
            />
            {cardSearchQuery && (
              <button
                onClick={() => setCardSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-white transition-colors"
                title={lang === 'KO' ? '검색어 지우기' : 'Clear search'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Chips */}
          <div className="flex items-center gap-1.5 flex-wrap overflow-x-auto pb-1 md:pb-0 custom-scrollbar">
            {[
              { key: 'ALL', label: lang === 'KO' ? '전체' : 'All', count: cardCategoryCounts.total },
              { key: 'POLICIES', label: lang === 'KO' ? '계정 정책' : 'Policies', count: cardCategoryCounts.policies },
              { key: 'CREATE', label: lang === 'KO' ? '생성/암호' : 'Create/PW', count: cardCategoryCounts.create },
              { key: 'ACCOUNTS', label: lang === 'KO' ? '계정 목록' : 'Accounts', count: cardCategoryCounts.accounts },
              { key: 'GUIDE', label: lang === 'KO' ? '공유 가이드' : 'Guide', count: cardCategoryCounts.guide },
            ].map(({ key, label, count }) => {
              const active = selectedCardFilter === key;
              return (
                <button
                  key={key}
                  onClick={() => setSelectedCardFilter(key as any)}
                  className={`px-3 py-1 rounded-xl text-[11px] font-bold tracking-tight transition-all flex items-center gap-1.5 whitespace-nowrap ${
                    active
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                      : isLight
                        ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200 border border-white/5'
                  }`}
                >
                  <span>{label}</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-mono ${
                    active 
                      ? 'bg-blue-800 text-white' 
                      : isLight ? 'bg-slate-200 text-slate-500' : 'bg-black/40 text-slate-400'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Empty State */}
      {cardSearchQuery && cardCategoryCounts.total === 0 && (
        <div className={`p-12 text-center rounded-3xl border ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/30 border-white/5'
        }`}>
          <Search className="w-8 h-8 text-slate-500 mx-auto mb-3 opacity-40" />
          <h3 className={`text-sm font-bold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
            {lang === 'KO' ? `'${cardSearchQuery}'와(과) 일치하는 카드 또는 도구가 없습니다.` : `No cards or tools matched '${cardSearchQuery}'.`}
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            {lang === 'KO' ? '다른 검색어를 입력하시거나 카테고리 필터를 변경해 보세요.' : 'Try a different search query or change category filter.'}
          </p>
          <button
            onClick={() => { setCardSearchQuery(''); setSelectedCardFilter('ALL'); }}
            className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition-all shadow-md active:scale-95"
          >
            {lang === 'KO' ? '검색 필터 초기화' : 'Reset Search'}
          </button>
        </div>
      )}

      {/* Current User Status Banner */}
      {currentUser && (
        <div className={`p-5 rounded-[2rem] border shadow-2xl flex items-center justify-between group overflow-hidden relative transition-colors ${
          isLight ? 'bg-gradient-to-r from-slate-100 to-white border-slate-200' : 'bg-gradient-to-r from-slate-900 to-slate-950 border-white/10'
        }`}>
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/10 blur-[50px] -mr-16 -mt-16 rounded-full group-hover:bg-blue-600/20 transition-all duration-700"></div>
          <div className="flex items-center gap-5 relative z-10">
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-inner border ${
              isLight ? 'bg-blue-50 border-blue-200 text-blue-600' : 'bg-blue-600/20 border-blue-500/30 text-blue-400'
            }`}>
              <SYSTEM_ICONS.User className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest">{lang === 'KO' ? '현재 시스템 로그인 계정' : 'CURRENT SYSTEM USER'}</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
              </div>
              <h3 className={`text-xl font-black tracking-tighter ${isLight ? 'text-slate-900' : 'text-white'}`}>{currentUser}</h3>
            </div>
          </div>
          
          <div className="flex flex-col items-end gap-1 relative z-10">
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{lang === 'KO' ? '계정 활성 상태' : 'ACCOUNT STATUS'}</span>
            <div className="flex items-center gap-2.5 bg-emerald-600 px-3.5 py-1.5 rounded-xl shadow-lg shadow-emerald-600/30 border border-emerald-400/30 transition-transform hover:scale-105 cursor-default">
              <SYSTEM_ICONS.Success className="w-4 h-4 text-white" />
              <span className="text-xs font-black text-white uppercase tracking-tight">
                {lang === 'KO' ? '현재 활성 (Active)' : 'CURRENTLY ACTIVE'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Account Creation & Password Modification Grid */}
      {(selectedCardFilter === 'ALL' || selectedCardFilter === 'CREATE') && (cardCategoryCounts.create > 0 || !cardSearchQuery) && (
        <>
          {/* Password Protected Sharing Notice */}
          {matchCard(lang === 'KO' ? '공유 전제 조건: 암호 보호 공유' : 'Prerequisite: Password Protected Sharing', lang === 'KO' ? '권장 설정 활성: 타 PC에서 접근 시 계정 아이디와 암호를 요구하여 안전합니다.' : 'Recommended: Users will be prompted for ID/PW.') && (
            <div className={`p-6 rounded-3xl border transition-all duration-500 ${
              isPasswordSharingOn 
                ? (isLight ? 'bg-emerald-50/80 border-emerald-300 shadow-sm' : 'bg-emerald-950/20 border-emerald-500/30 shadow-[0_0_30px_rgba(16,185,129,0.1)]') 
                : (isLight ? 'bg-amber-50/80 border-amber-300 shadow-sm' : 'bg-amber-950/20 border-amber-500/30 shadow-[0_0_30px_rgba(245,158,11,0.1)]')
            }`}>
              <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-2xl ${isPasswordSharingOn ? 'bg-emerald-600' : 'bg-amber-600'} shadow-lg transition-colors`}>
                    <SYSTEM_ICONS.Lock className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h3 className={`text-xs font-black uppercase tracking-widest ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      {lang === 'KO' ? '공유 전제 조건: 암호 보호 공유' : 'Prerequisite: Password Protected Sharing'}
                    </h3>
                    <p className={`text-xs mt-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      {isPasswordSharingOn 
                        ? (lang === 'KO' ? '권장 설정 활성: 타 PC에서 접근 시 계정 아이디와 암호를 요구하여 안전합니다.' : 'Recommended: Users will be prompted for ID/PW.')
                        : (lang === 'KO' ? '비권장 설정: Guest_Share 계정을 사용하려면 이 옵션을 [켜기]로 변경하세요.' : 'Not recommended: Turn this ON to use Guest_Share account.')}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={handleTogglePasswordSharing} 
                  disabled={isPolicyLoading}
                  className={`px-7 py-2.5 rounded-2xl text-[11px] font-black uppercase tracking-widest transition-all shadow-xl active:scale-95 cursor-pointer ${
                    isPasswordSharingOn 
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white' 
                      : 'bg-amber-600 hover:bg-amber-500 text-white'
                  }`}
                >
                  {isPolicyLoading ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  ) : (
                    isPasswordSharingOn ? (lang === 'KO' ? '현재 켜짐' : 'Currently ON') : (lang === 'KO' ? '지금 켜기' : 'Turn ON Now')
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Account Creation & Password Modification Grid */}
          {(matchCard(t.accounts.createTitle, `${t.accounts.username} ${t.accounts.password}`) ||
            matchCard(t.accounts.pwTitle, `${t.accounts.pwDesc} ${t.accounts.targetUser} ${t.accounts.newPw}`)) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Create Account Box */}
              {matchCard(t.accounts.createTitle, `${t.accounts.username} ${t.accounts.password}`) && (
                <div className={`border rounded-3xl p-7 shadow-2xl space-y-5 transition-colors ${
                  isLight ? 'bg-white border-slate-200' : 'bg-blue-950/20 border-blue-500/20'
                }`}>
                  <div className="flex items-center gap-3">
                    <SYSTEM_ICONS.User className="w-5 h-5 text-blue-500" />
                    <h3 className="text-xs font-black text-blue-500 uppercase tracking-widest">{t.accounts.createTitle}</h3>
                  </div>
                  <div className="space-y-3.5">
                    <input 
                      type="text" 
                      placeholder={t.accounts.username} 
                      value={newAccountName} 
                      onChange={(e) => setNewAccountName(e.target.value)} 
                      className={`border rounded-xl px-4 py-3 w-full font-mono text-xs outline-none transition-all ${
                        isLight 
                          ? 'bg-slate-50 border-slate-200 text-slate-900 focus:border-blue-500 placeholder:text-slate-400' 
                          : 'bg-black/60 border-white/10 text-white focus:border-blue-500 placeholder:text-slate-500'
                      }`} 
                    />
                    <input 
                      type="password" 
                      placeholder={t.accounts.password} 
                      value={newAccountPassword} 
                      onChange={(e) => setNewAccountPassword(e.target.value)} 
                      className={`border rounded-xl px-4 py-3 w-full font-mono text-xs outline-none transition-all ${
                        isLight 
                          ? 'bg-slate-50 border-slate-200 text-slate-900 focus:border-blue-500 placeholder:text-slate-400' 
                          : 'bg-black/60 border-white/10 text-white focus:border-blue-500 placeholder:text-slate-500'
                      }`} 
                    />
                    <div className={`flex p-1.5 rounded-2xl border gap-2 ${
                      isLight ? 'bg-slate-100 border-slate-200' : 'bg-black/40 border-white/10'
                    }`}>
                      <button 
                        onClick={() => setNewAccountRole('Standard')} 
                        className={`flex-1 py-2 text-[10px] font-black uppercase rounded-xl transition-all ${
                          newAccountRole === 'Standard' 
                            ? (isLight ? 'bg-white text-slate-900 shadow-md' : 'bg-slate-700 text-white shadow-lg') 
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        {t.accounts.standard}
                      </button>
                      <button 
                        onClick={() => setNewAccountRole('Admin')} 
                        className={`flex-1 py-2 text-[10px] font-black uppercase rounded-xl transition-all ${
                          newAccountRole === 'Admin' 
                            ? 'bg-blue-600 text-white shadow-lg' 
                            : 'text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        {t.accounts.admin}
                      </button>
                    </div>
                    <button 
                      onClick={handleCreateAccount} 
                      disabled={activeActionKey === 'create-account' || !newAccountName.trim()}
                      className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-black uppercase rounded-2xl shadow-xl transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-2"
                    >
                      {activeActionKey === 'create-account' ? (
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <SYSTEM_ICONS.Plus className="w-4 h-4" />
                      )}
                      {t.accounts.btnCreate}
                    </button>
                  </div>
                </div>
              )}

              {/* Password Management Box */}
              {matchCard(t.accounts.pwTitle, `${t.accounts.pwDesc} ${t.accounts.targetUser} ${t.accounts.newPw}`) && (
                <div className={`border rounded-3xl p-7 shadow-2xl space-y-5 relative overflow-hidden transition-colors ${
                  isLight ? 'bg-white border-slate-200' : 'bg-slate-900/50 border-white/5'
                }`}>
                  {targetUserName && (
                    <div className="absolute top-0 right-0 w-48 h-48 bg-blue-500/10 blur-[80px] -mr-24 -mt-24 rounded-full pointer-events-none animate-pulse"></div>
                  )}
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <SYSTEM_ICONS.Lock className="w-5 h-5 text-slate-400" />
                      <h3 className={`text-xs font-black uppercase tracking-widest ${isLight ? 'text-slate-800' : 'text-slate-300'}`}>{t.accounts.pwTitle}</h3>
                    </div>
                    {targetUserName && (
                      <span className="text-[10px] font-black bg-blue-600 text-white px-2.5 py-1 rounded-lg uppercase tracking-widest shadow-lg animate-in zoom-in duration-300">
                        Target: {targetUserName}
                      </span>
                    )}
                  </div>
                  
                  <div className={`p-3.5 rounded-xl flex gap-3 items-start border ${
                    isLight ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-amber-900/10 border-amber-500/20 text-amber-200/80'
                  }`}>
                    <SYSTEM_ICONS.Warning className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <p className="text-[10px] leading-tight font-medium">{t.accounts.pwDesc}</p>
                  </div>

                  <div className="space-y-3.5">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase px-1">{t.accounts.targetUser}</label>
                      <input 
                        type="text" 
                        placeholder={t.accounts.targetUser} 
                        value={targetUserName} 
                        onChange={(e) => setTargetUserName(e.target.value)} 
                        className={`border rounded-xl px-4 py-3 w-full font-mono text-xs outline-none transition-colors ${
                          isLight 
                            ? 'bg-slate-50 border-slate-200 text-slate-900 focus:border-blue-500 placeholder:text-slate-400' 
                            : 'bg-black/60 border-white/10 text-white focus:border-blue-500 placeholder:text-slate-500'
                        }`} 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase px-1">{t.accounts.newPw}</label>
                      <input 
                        type="password" 
                        placeholder={t.accounts.newPw} 
                        value={changePassword} 
                        onChange={(e) => setChangePassword(e.target.value)} 
                        className={`border rounded-xl px-4 py-3 w-full font-mono text-xs outline-none transition-colors ${
                          isLight 
                            ? 'bg-slate-50 border-slate-200 text-slate-900 focus:border-blue-500 placeholder:text-slate-400' 
                            : 'bg-black/60 border-white/10 text-white focus:border-blue-500 placeholder:text-slate-500'
                        }`} 
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button 
                        onClick={handleUpdatePassword} 
                        disabled={activeActionKey === 'update-password' || !targetUserName.trim() || !changePassword}
                        className="py-3 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white text-[10px] font-black uppercase rounded-xl transition-all active:scale-95 shadow-lg border border-white/5 cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        {activeActionKey === 'update-password' ? (
                          <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          <SYSTEM_ICONS.Check className="w-3.5 h-3.5" />
                        )}
                        {t.accounts.btnChange}
                      </button>
                      <button 
                        onClick={handleClearPassword} 
                        disabled={activeActionKey === 'clear-password' || !targetUserName.trim()}
                        className="py-3 bg-rose-900/40 hover:bg-rose-600 disabled:opacity-50 text-rose-300 hover:text-white text-[10px] font-black uppercase rounded-xl transition-all active:scale-95 border border-rose-500/30 shadow-lg cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        {activeActionKey === 'clear-password' ? (
                          <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          <SYSTEM_ICONS.Trash className="w-3.5 h-3.5" />
                        )}
                        {t.accounts.btnClearPw}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* User Accounts List & Interactive Management */}
      {(selectedCardFilter === 'ALL' || selectedCardFilter === 'ACCOUNTS') && (cardCategoryCounts.accounts > 0 || !cardSearchQuery) && (
        <div className="space-y-4">
        {/* Toolbar Header */}
        <div className={`p-4 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 ${
          isLight ? 'bg-white border-slate-200' : 'bg-slate-900/40 border-white/5'
        }`}>
          {/* Search Box */}
          <div className="relative flex-1">
            <SYSTEM_ICONS.Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input 
              type="text" 
              placeholder={lang === 'KO' ? '계정 이름, 설명 검색...' : 'Search account name, description...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full pl-9 pr-8 py-2 rounded-xl border text-xs outline-none transition-all ${
                isLight 
                  ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500' 
                  : 'bg-black/50 border-white/10 text-white placeholder:text-slate-500 focus:border-blue-500'
              }`}
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              >
                <SYSTEM_ICONS.Close className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setFilterRole('ALL')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                filterRole === 'ALL'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              {lang === 'KO' ? `전체 (${totalCount})` : `All (${totalCount})`}
            </button>
            <button
              onClick={() => setFilterRole('ACTIVE')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                filterRole === 'ACTIVE'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                  : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              {lang === 'KO' ? `활성 (${activeCount})` : `Active (${activeCount})`}
            </button>
            <button
              onClick={() => setFilterRole('VULNERABLE')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                filterRole === 'VULNERABLE'
                  ? 'bg-amber-600 text-white shadow-md shadow-amber-500/20'
                  : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              {lang === 'KO' ? `취약/암호없음 (${vulnerableCount})` : `No PW (${vulnerableCount})`}
            </button>
            <button
              onClick={() => setFilterRole('ADMIN')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                filterRole === 'ADMIN'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                  : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              {lang === 'KO' ? `관리자 (${adminCount})` : `Admin (${adminCount})`}
            </button>
          </div>

          {/* Action Buttons: Input Fix & Refresh */}
          <div className="flex items-center gap-2 self-end md:self-auto">
            <button 
              onClick={() => setRemountKey(k => k + 1)} 
              className="text-[10px] font-black uppercase text-amber-500 flex items-center gap-1 hover:text-amber-400 transition-colors px-2 py-1"
            >
              <SYSTEM_ICONS.Bolt className="w-3.5 h-3.5" />
              {lang === 'KO' ? '입력창 초기화' : 'FIX INPUTS'}
            </button>
            <button 
              onClick={fetchUsers} 
              disabled={isFetching}
              className={`
                px-3.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 relative overflow-hidden cursor-pointer
                ${isFetching 
                  ? 'bg-blue-600 text-white' 
                  : isLight ? 'bg-slate-100 hover:bg-slate-200 text-blue-600' : 'text-blue-400 hover:bg-blue-500/10 border border-blue-500/20'
                }
              `}
            >
              {isFetching && (
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full animate-shimmer pointer-events-none" />
              )}
              <SYSTEM_ICONS.Refresh className={`w-3.5 h-3.5 relative z-10 ${isFetching ? 'animate-spin' : ''}`} />
              <span className="relative z-10">{isFetching ? (lang === 'KO' ? '조회 중...' : 'FETCHING...') : (lang === 'KO' ? '새로고침' : 'REFRESH')}</span>
            </button>
          </div>
        </div>

        {/* User Cards Grid */}
        {filteredUsers.length === 0 ? (
          <div className={`p-10 text-center rounded-2xl border space-y-2 ${
            isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/30 border-white/5'
          }`}>
            <SYSTEM_ICONS.User className="w-8 h-8 text-slate-500 mx-auto opacity-50" />
            <p className="text-xs font-bold text-slate-400">
              {lang === 'KO' ? '조건에 부합하는 사용자 계정이 없습니다.' : 'No user accounts match the current filter.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredUsers.map(user => {
              const isSelected = targetUserName.toLowerCase() === user.Name.toLowerCase();
              const isCurrent = user.Name.toLowerCase() === currentUser.toLowerCase();
              const isProtected = PROTECTED_ACCOUNTS.includes(user.Name.toLowerCase());
              
              const isVulnerable = user.Enabled && !user.HasPassword;
              const cardStyle = isSelected 
                ? (isLight ? 'border-blue-500 bg-blue-50 shadow-md ring-2 ring-blue-400/30' : 'border-blue-500 bg-blue-600/20 shadow-[0_0_20px_rgba(59,130,246,0.2)] scale-[1.01]') 
                : isVulnerable
                  ? (isLight ? 'border-amber-400 bg-amber-50 hover:bg-amber-100/80 shadow-sm' : 'border-amber-500/30 bg-amber-950/10 hover:bg-amber-950/20 hover:border-amber-500/60 ring-1 ring-amber-500/10 shadow-[0_0_15px_rgba(245,158,11,0.05)]')
                  : user.Enabled 
                    ? (isLight ? 'border-slate-200 bg-white hover:border-slate-300 shadow-sm' : 'border-emerald-500/30 bg-emerald-950/5 hover:bg-emerald-950/10 hover:border-emerald-500/60 ring-1 ring-emerald-500/5') 
                    : (isLight ? 'border-slate-200 bg-slate-100/60 opacity-70' : 'border-rose-900/20 bg-rose-950/10 hover:bg-rose-950/20');

              return (
                <div 
                  key={user.Name} 
                  onClick={() => selectUser(user.Name)}
                  className={`p-5 rounded-2xl border cursor-pointer group relative transition-all shadow-inner flex flex-col gap-3 ${cardStyle}`}
                >
                  {isSelected && (
                    <div className="absolute -top-2 -right-2 bg-blue-500 text-white p-1 rounded-full shadow-lg z-10 animate-bounce">
                      <SYSTEM_ICONS.Success className="w-3 h-3" />
                    </div>
                  )}
                  
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-xs font-black truncate ${
                          isSelected 
                            ? (isLight ? 'text-blue-700' : 'text-blue-300') 
                            : (isLight ? 'text-slate-900' : 'text-white')
                        }`}>
                          {user.Name}
                        </span>
                        {isCurrent && (
                          <span className="text-[8px] font-black bg-rose-600 text-white px-1.5 py-0.5 rounded-md border border-rose-400/30 shadow-lg shadow-rose-600/20 animate-pulse shrink-0">
                            ME
                          </span>
                        )}
                        {user.IsAdmin && (
                          <span className="text-[8px] font-black bg-indigo-600 text-white px-1.5 py-0.5 rounded-md border border-indigo-400/30 shadow-sm shrink-0">
                            ADMIN
                          </span>
                        )}
                      </div>
                      {user.FullName && (
                        <span className="text-[10px] text-slate-400 truncate mt-0.5" title={user.FullName}>{user.FullName}</span>
                      )}
                    </div>
                    
                    {/* Account Status Badge */}
                    <span className={`px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-tight flex items-center gap-1 shrink-0 ${
                      user.Enabled 
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${user.Enabled ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`} />
                      {user.Enabled ? (lang === 'KO' ? '활성' : 'Active') : (lang === 'KO' ? '비활성' : 'Disabled')}
                    </span>
                  </div>
                  
                  {user.Description && (
                    <p className="text-[9px] text-slate-500 truncate leading-relaxed" title={user.Description}>{user.Description}</p>
                  )}
                  
                  <div className="flex flex-col gap-1.5 mt-auto pt-1">
                    {/* Password Set Status */}
                    <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-all ${
                      user.HasPassword 
                        ? (isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-emerald-950/30 border-emerald-500/30 text-emerald-400 font-bold') 
                        : (isLight ? 'bg-rose-50 border-rose-300 text-rose-700 ring-1 ring-rose-400 font-bold animate-pulse' : 'bg-rose-950/40 border-rose-500/50 text-rose-400 animate-pulse ring-2 ring-rose-500/20 font-bold shadow-[0_0_10px_rgba(244,63,94,0.1)]')
                    }`}>
                      {user.HasPassword ? (
                        <SYSTEM_ICONS.Lock className="w-3 h-3 text-emerald-500" />
                      ) : (
                        <SYSTEM_ICONS.Warning className="w-3.5 h-3.5 text-rose-500 animate-bounce" />
                      )}
                      <span className="text-[9px] font-black uppercase tracking-tight">
                        {user.HasPassword ? t.accounts.pwRequired : t.accounts.pwNotRequired}
                      </span>
                    </div>

                    {/* Password Required Policy */}
                    <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-all ${
                      user.PasswordRequired
                        ? (isLight ? 'bg-slate-100 border-slate-200 text-slate-700' : 'bg-slate-800/80 border-slate-700 text-slate-300')
                        : (isLight ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-slate-900/40 border-slate-800 text-slate-500')
                    }`}>
                      <SYSTEM_ICONS.Shield className="w-3 h-3 text-slate-500" />
                      <span className="text-[8px] font-black uppercase tracking-tight">
                        {user.PasswordRequired ? (lang === 'KO' ? '로그인 암호 필수' : 'PW Required') : (lang === 'KO' ? '로그인 암호 선택' : 'PW Optional')}
                      </span>
                    </div>

                    {/* Historical Date Metadata */}
                    {(user.PasswordLastSetFormatted || user.LastLogonFormatted) && (
                      <div className={`mt-1 pt-1.5 border-t space-y-0.5 font-mono text-[9px] ${
                        isLight ? 'border-slate-200 text-slate-500' : 'border-white/5 text-slate-500'
                      }`}>
                        {user.PasswordLastSetFormatted && (
                          <div className="flex justify-between items-center">
                            <span>{lang === 'KO' ? '암호 변경:' : 'PW Set:'}</span>
                            <span className={isLight ? 'text-slate-700 font-bold' : 'text-slate-400'}>{user.PasswordLastSetFormatted.split(' ')[0]}</span>
                          </div>
                        )}
                        {user.LastLogonFormatted && (
                          <div className="flex justify-between items-center">
                            <span>{lang === 'KO' ? '최근 로그인:' : 'Last Logon:'}</span>
                            <span className={isLight ? 'text-slate-700 font-bold' : 'text-slate-400'}>{user.LastLogonFormatted.split(' ')[0]}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {!isProtected && !isCurrent && (
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleDeleteAccount(user.Name); }} 
                      className="absolute top-2.5 right-2.5 p-1.5 bg-rose-500/10 hover:bg-rose-600 rounded-lg text-rose-500 hover:text-white opacity-0 group-hover:opacity-100 transition-all shadow-lg active:scale-95 border border-rose-500/20 cursor-pointer"
                      title={lang === 'KO' ? '계정 영구 삭제' : 'Delete Account'}
                    >
                      <SYSTEM_ICONS.Close className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {isProtected && (
                     <div className="absolute top-2.5 right-2.5 opacity-20" title="System Protected">
                        <SYSTEM_ICONS.Shield className="w-3.5 h-3.5 text-slate-500" />
                     </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      )}

      {/* User Account Management Cards */}
      {(selectedCardFilter === 'ALL' || selectedCardFilter === 'POLICIES') && (cardCategoryCounts.policies > 0 || !cardSearchQuery) && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 px-1">
            <div className="w-1.5 h-4 bg-blue-500 rounded-full"></div>
            <h2 className="text-xs font-black text-blue-500 uppercase tracking-widest">{lang === 'KO' ? '사용자 계정 관리 & 시스템 정책' : 'User Account Management & Policies'}</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {matchCard(t.accounts.btnAdmin, t.accounts.btnAdminDesc, 'Administrator') && (
              <ToggleCard 
                icon={<SYSTEM_ICONS.Shield />} 
                title={t.accounts.btnAdmin} 
                description={t.accounts.btnAdminDesc} 
                isOn={adminActive} 
                onLabel={lang === 'KO' ? '계정 활성 (ON)' : 'ACTIVE (ON)'}
                offLabel={lang === 'KO' ? '계정 비활성 (OFF)' : 'DISABLED (OFF)'}
                onToggle={() => handleToggleSpecialAccount(adminName, adminActive, 'adminAccount')} 
                isLoading={activeActionKey === 'adminAccount'} 
                isHelpMode={isHelpMode} 
                onShowHelp={onShowHelp} 
                helpKey="adminAccount" 
                winpeReady={true} 
                safeModeReady={true} 
              />
            )}
            {matchCard(t.accounts.btnGuest, t.accounts.btnGuestDesc, 'Guest') && (
              <ToggleCard 
                icon={<SYSTEM_ICONS.User />} 
                title={t.accounts.btnGuest} 
                description={t.accounts.btnGuestDesc} 
                isOn={guestActive} 
                onLabel={lang === 'KO' ? '계정 활성 (ON)' : 'ACTIVE (ON)'}
                offLabel={lang === 'KO' ? '계정 비활성 (OFF)' : 'DISABLED (OFF)'}
                onToggle={() => handleToggleSpecialAccount(guestName, guestActive, 'guestAccount')} 
                isLoading={activeActionKey === 'guestAccount'} 
                isHelpMode={isHelpMode} 
                onShowHelp={onShowHelp} 
                helpKey="guestAccount" 
                winpeReady={true} 
                safeModeReady={true} 
              />
            )}
            {matchCard(t.accounts.logonFix, t.accounts.logonFixDesc, 'RECOVERY') && (
              <ActionCard 
                icon={<SYSTEM_ICONS.Refresh />} 
                title={t.accounts.logonFix} 
                description={t.accounts.logonFixDesc} 
                badge="RECOVERY" 
                colorClass="amber" 
                onClick={handleFixLogonScreen} 
                isLoading={activeActionKey === 'logonFix'} 
                isHelpMode={isHelpMode} 
                onShowHelp={onShowHelp} 
                helpKey="logonFix" 
                winpeReady={true} 
                safeModeReady={true} 
              />
            )}
            {matchCard(t.accounts.msaTitle, t.accounts.msaDesc, 'CLEAN & LOGOUT') && (
              <ActionCard 
                icon={<SYSTEM_ICONS.Refresh />} 
                title={t.accounts.msaTitle} 
                description={t.accounts.msaDesc} 
                badge="CLEAN & LOGOUT" 
                colorClass="indigo" 
                onClick={handleMsaClean} 
                isLoading={activeActionKey === 'msaClean'} 
                isHelpMode={isHelpMode} 
                onShowHelp={onShowHelp} 
                helpKey="msaClean" 
                winpeReady={true} 
                safeModeReady={true} 
              />
            )}
            {matchCard(lang === 'KO' ? '오프라인 SAM 계정 잠금 해제 & 비밀번호 복구' : 'Offline SAM Account Unlock & Password Reset', lang === 'KO' ? '윈도우 부팅 불가 또는 비밀번호 분실 시 오프라인 드라이브의 SAM 하이브를 직접 수정하여 계정 잠금을 해제하고 새 비밀번호를 부여합니다.' : 'Directly modify SAM registry hive on offline drive to unlock accounts or reset forgotten passwords in WinPE.', 'WINPE RECOVERY') && (
              <ActionCard 
                icon={<SYSTEM_ICONS.Lock />} 
                title={lang === 'KO' ? '오프라인 SAM 계정 잠금 해제 & 비밀번호 복구' : 'Offline SAM Account Unlock & Password Reset'} 
                description={lang === 'KO' ? '윈도우 부팅 불가 또는 비밀번호 분실 시 오프라인 드라이브의 SAM 하이브를 직접 수정하여 계정 잠금을 해제하고 새 비밀번호를 부여합니다.' : 'Directly modify SAM registry hive on offline drive to unlock accounts or reset forgotten passwords in WinPE.'} 
                badge="WINPE RECOVERY" 
                colorClass="rose" 
                onClick={handleOfflineAccountUnlock} 
                isLoading={isExecuting} 
                isHelpMode={isHelpMode} 
                onShowHelp={onShowHelp} 
                helpKey="offlineSamRepair" 
                winpeReady={true} 
                safeModeReady={true} 
              />
            )}
            {matchCard(t.accounts.btnPreset, t.accounts.btnPresetDesc, 'ADSI PRESET') && (
              <ActionCard 
                icon={<SYSTEM_ICONS.User />} 
                title={t.accounts.btnPreset} 
                description={t.accounts.btnPresetDesc} 
                badge="ADSI PRESET" 
                colorClass="emerald"
                onClick={handlePresetShare} 
                isLoading={activeActionKey === 'preset-share'} 
                isHelpMode={isHelpMode} 
                onShowHelp={onShowHelp} 
                helpKey="accountPreset" 
                safeModeReady={true} 
              />
            )}
            {matchCard(t.accounts.cloneDefaultProfile, t.accounts.cloneDefaultProfileDesc, 'DEFAULT PROFILE') && (
              <ActionCard 
                icon={<SYSTEM_ICONS.User />} 
                title={t.accounts.cloneDefaultProfile} 
                description={t.accounts.cloneDefaultProfileDesc} 
                badge="DEFAULT PROFILE" 
                colorClass="purple" 
                onClick={() => setShowCloneProfileModal(true)} 
                isLoading={activeActionKey === 'cloneDefaultProfile'} 
                isHelpMode={isHelpMode} 
                onShowHelp={onShowHelp} 
                helpKey="cloneDefaultProfile" 
                safeModeReady={true} 
              />
            )}
            {matchCard(t.accounts.restoreDefaultProfile, t.accounts.restoreDefaultProfileDesc, 'PROFILE ROLLBACK') && (
              <ActionCard 
                icon={<SYSTEM_ICONS.History />} 
                title={t.accounts.restoreDefaultProfile} 
                description={t.accounts.restoreDefaultProfileDesc} 
                badge="PROFILE ROLLBACK" 
                colorClass="amber" 
                onClick={() => setShowRollbackProfileModal(true)} 
                isLoading={activeActionKey === 'restoreDefaultProfile'} 
                isHelpMode={isHelpMode} 
                onShowHelp={onShowHelp} 
                helpKey="restoreDefaultProfile" 
                safeModeReady={true} 
              />
            )}
          </div>
        </div>
      )}

      {/* Guest Sharing Step Guide */}
      {(selectedCardFilter === 'ALL' || selectedCardFilter === 'GUIDE') && (cardCategoryCounts.guide > 0 || !cardSearchQuery) && (
        <div className="space-y-4">
          <div className={`border rounded-3xl p-6 shadow-xl animate-in fade-in duration-300 transition-all ${
            isLight 
              ? (isGuestShareActive && !isPasswordSharingOn ? 'border-amber-400 bg-amber-50' : 'border-blue-200 bg-blue-50/70') 
              : (isGuestShareActive && !isPasswordSharingOn ? 'border-amber-500/50 bg-amber-500/10 ring-2 ring-amber-500/20' : 'border-blue-500/30 bg-blue-600/10')
          }`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <SYSTEM_ICONS.Question className="w-5 h-5 text-blue-500" />
                <h4 className={`text-xs font-black uppercase tracking-widest ${isLight ? 'text-slate-900' : 'text-white'}`}>{t.accounts.howToGuest}</h4>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="space-y-2">
                <span className="text-[10px] font-black text-blue-500 uppercase">Step 01</span>
                <p className={`text-xs leading-relaxed font-medium ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>{lang === "KO" ? "위의 " : "Click the "}<span className={`font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>{lang === "KO" ? "[공유 전용 프리셋]" : "[Share Preset]"}</span>{lang === "KO" ? " 버튼을 클릭하여 계정을 생성합니다." : " button above to create an account."}</p>
              </div>
              <div className={`space-y-2 md:border-l pl-0 md:pl-6 ${isLight ? 'border-slate-200' : 'border-white/10'}`}>
                <span className="text-[10px] font-black text-blue-500 uppercase">Step 02</span>
                <p className={`text-xs leading-relaxed font-medium ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>{lang === "KO" ? "공유할 폴더 우클릭 → 속성 → 공유 → [공유] 버튼에서 " : "Right-click the folder to share → Properties → Sharing → [Share] button and add "}<span className="text-blue-500 font-mono font-bold">Guest_Share</span>{lang === "KO" ? "를 추가합니다." : "."}</p>
              </div>
              <div className={`space-y-2 md:border-l pl-0 md:pl-6 ${isLight ? 'border-slate-200' : 'border-white/10'}`}>
                <span className="text-[10px] font-black text-blue-500 uppercase">Step 03</span>
                <p className={`text-xs leading-relaxed font-medium ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>{lang === "KO" ? "접속할 PC에서 IP 주소로 접근 시 아이디 " : "When accessing via IP from another PC, enter ID "}<span className="text-blue-500 font-mono font-bold">Guest_Share</span>{lang === "KO" ? ", 암호 " : ", Password "}<span className="text-blue-500 font-mono font-bold">1234</span>{lang === "KO" ? "를 입력합니다." : "."}</p>
              </div>
              <div className={`space-y-2 md:border-l pl-0 md:pl-6 ${isLight ? 'border-slate-200' : 'border-white/10'}`}>
                <span className="text-[10px] font-black text-rose-500 uppercase">Step 04</span>
                <p className={`text-xs leading-relaxed font-medium ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>{lang === "KO" ? "공유가 끝나면 계정 목록에서 " : "When sharing is done, "}<span className="text-rose-500 font-mono font-bold">{lang === "KO" ? "삭제" : "Delete"}</span>{lang === "KO" ? "하여 즉시 외부 접근을 차단하세요." : " it from the account list to block external access immediately."}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clone Default Profile Modal */}
      {showCloneProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`w-full max-w-2xl rounded-3xl border shadow-2xl p-6 md:p-8 space-y-6 ${isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-950 border-white/10 text-white'}`}>
            <div className="flex items-center justify-between border-b pb-4 border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold">
                  <SYSTEM_ICONS.User className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black tracking-tight">{lang === 'KO' ? 'Windows 기본 프로필(Default) 복제 마스터' : 'Windows Default Profile Clone Master'}</h3>
                  <p className="text-xs text-slate-400">{lang === 'KO' ? '현재 사용자 계정 설정을 시스템 기본 프로필로 복제하여 향후 생성되는 모든 새 계정에 적용' : 'Clone current user settings to Windows Default profile for all new user accounts'}</p>
                </div>
              </div>
              <button onClick={() => setShowCloneProfileModal(false)} className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-white/5 transition-all">
                <SYSTEM_ICONS.Close className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className={`p-4 rounded-2xl border ${isLight ? 'bg-purple-50 border-purple-200 text-purple-900' : 'bg-purple-500/10 border-purple-500/30 text-purple-200'}`}>
                <div className="font-bold flex items-center gap-2 mb-1">
                  <SYSTEM_ICONS.Question className="w-4 h-4" />
                  <span>{lang === 'KO' ? '기술적 안전성 및 C 드라이브 단일 환경 보장' : 'Technical Safety & Single C: Drive Assurance'}</span>
                </div>
                <p className="leading-relaxed text-[11px] opacity-90">
                  {lang === 'KO' 
                    ? 'Windows의 reg.exe save HKCU 메모리 덤프 기술을 활용하므로 파일 점유 락(File Lock) 오류 없이 100% 안전하게 NTUSER.DAT을 추출합니다. C 드라이브 단일 파티션 환경에서도 임시 디렉터리를 통해 완전 무결하게 동작합니다.' 
                    : 'Uses reg.exe save HKCU in-memory dump technique to completely bypass NTUSER.DAT file-lock errors. Fully reliable even in single C: drive environments via system temp staging.'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                <div className={`p-3.5 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/5 border-white/10'}`}>
                  <div className="font-bold text-emerald-400 mb-1 flex items-center gap-1.5">
                    <SYSTEM_ICONS.Shield className="w-4 h-4" />
                    <span>{lang === 'KO' ? '1. 사전 안전 백업' : '1. Automatic Backup'}</span>
                  </div>
                  <p className="text-slate-400 leading-normal">
                    {lang === 'KO' 
                      ? '기존 C:\\Users\\Default 폴더를 C:\\Users\\Default_Backup_AhBiYout 으로 사전 보존하여 언제든 원클릭 롤백이 가능합니다.' 
                      : 'Existing C:\\Users\\Default is backed up to C:\\Users\\Default_Backup_AhBiYout for one-click rollback.'}
                  </p>
                </div>
                <div className={`p-3.5 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/5 border-white/10'}`}>
                  <div className="font-bold text-blue-400 mb-1 flex items-center gap-1.5">
                    <SYSTEM_ICONS.Check className="w-4 h-4" />
                    <span>{lang === 'KO' ? '2. 신규 계정 상속 ACL' : '2. ACL Permission Inheritance'}</span>
                  </div>
                  <p className="text-slate-400 leading-normal">
                    {lang === 'KO' 
                      ? '새 계정 생성 후 로그인 시 임시 프로필(Temporary Profile) 버그를 원천 차단하기 위해 icacls Everyone/Users 권한을 자동 보정합니다.' 
                      : 'Applies icacls Everyone/Users permissions to prevent Temporary Profile login errors on newly created accounts.'}
                  </p>
                </div>
              </div>

              <div className={`p-3.5 rounded-2xl border ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-black/40 border-white/10'}`}>
                <span className="font-bold block mb-1 text-slate-300">{lang === 'KO' ? '복제 대상 항목:' : 'Replicated Settings:'}</span>
                <ul className="list-disc list-inside space-y-0.5 text-slate-400 text-[11px]">
                  <li>{lang === 'KO' ? '바탕화면 배경, 테마, 창 색상 및 화면 구성' : 'Desktop wallpaper, themes, window colors, and layout'}</li>
                  <li>{lang === 'KO' ? '작업표시줄 정렬, 탐색기 옵션(확장자 표시, 숨김 파일)' : 'Taskbar alignment, Explorer folder options (file extensions, hidden files)'}</li>
                  <li>{lang === 'KO' ? 'HKCU 기본 사용자 레지스트리 프로필 (NTUSER.DAT)' : 'HKCU current user registry profile template (NTUSER.DAT)'}</li>
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
              <button
                onClick={() => setShowCloneProfileModal(false)}
                disabled={activeActionKey === 'cloneDefaultProfile'}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${isLight ? 'bg-slate-200 text-slate-700 hover:bg-slate-300' : 'bg-white/10 text-slate-300 hover:bg-white/20'}`}
              >
                {lang === 'KO' ? '취소' : 'Cancel'}
              </button>
              <button
                onClick={handleExecuteCloneProfile}
                disabled={activeActionKey === 'cloneDefaultProfile'}
                className="px-6 py-2.5 rounded-xl text-xs font-black bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-600/30 flex items-center gap-2 transition-all disabled:opacity-50"
              >
                {activeActionKey === 'cloneDefaultProfile' ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent animate-spin rounded-full" />
                    <span>{lang === 'KO' ? '복제 진행 중...' : 'Cloning...'}</span>
                  </>
                ) : (
                  <>
                    <SYSTEM_ICONS.User className="w-4 h-4" />
                    <span>{lang === 'KO' ? '지금 기본 프로필로 복제 적용' : 'Clone to Default Profile'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rollback Default Profile Modal */}
      {showRollbackProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className={`w-full max-w-md rounded-3xl border shadow-2xl p-6 space-y-5 ${isLight ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-950 border-white/10 text-white'}`}>
            <div className="flex items-center justify-between border-b pb-4 border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                  <SYSTEM_ICONS.History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black tracking-tight">{lang === 'KO' ? '기본 프로필(Default) 원본 롤백' : 'Rollback Default Profile'}</h3>
                  <p className="text-[11px] text-slate-400">{lang === 'KO' ? '이전에 백업된 원본 프로필로 되돌립니다.' : 'Restores the original Default profile from backup.'}</p>
                </div>
              </div>
              <button onClick={() => setShowRollbackProfileModal(false)} className="text-slate-400 hover:text-white p-1.5 rounded-xl hover:bg-white/5 transition-all">
                <SYSTEM_ICONS.Close className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              {lang === 'KO'
                ? 'C:\\Users\\Default_Backup_AhBiYout 에 보관되어 있는 원본 프로필을 C:\\Users\\Default 에 다시 복원하고 ACL 권한을 재설정합니다. 진행하시겠습니까?'
                : 'Restores the original backup from C:\\Users\\Default_Backup_AhBiYout to C:\\Users\\Default and re-applies ACL permissions. Proceed?'}
            </p>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
              <button
                onClick={() => setShowRollbackProfileModal(false)}
                disabled={activeActionKey === 'restoreDefaultProfile'}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${isLight ? 'bg-slate-200 text-slate-700 hover:bg-slate-300' : 'bg-white/10 text-slate-300 hover:bg-white/20'}`}
              >
                {lang === 'KO' ? '취소' : 'Cancel'}
              </button>
              <button
                onClick={handleExecuteRestoreProfile}
                disabled={activeActionKey === 'restoreDefaultProfile'}
                className="px-5 py-2 rounded-xl text-xs font-black bg-amber-600 hover:bg-amber-500 text-white shadow-lg shadow-amber-600/30 flex items-center gap-2 transition-all disabled:opacity-50"
              >
                {activeActionKey === 'restoreDefaultProfile' ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent animate-spin rounded-full" />
                    <span>{lang === 'KO' ? '복원 중...' : 'Restoring...'}</span>
                  </>
                ) : (
                  <>
                    <SYSTEM_ICONS.History className="w-4 h-4" />
                    <span>{lang === 'KO' ? '원본으로 롤백 복원' : 'Confirm Rollback'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountsTab;

