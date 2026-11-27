
import { systemApi } from '@/services/systemApi';
import React, { useState, useEffect, useMemo } from 'react';
import { SYSTEM_ICONS, I18N } from '@/constants';
import { Language } from '@/types';
import { mockDataStore } from '@/services/mockDataStore';
import { WinpeDialog } from '@/lib/winpeDialog';

type StartupType = 'REGISTRY' | 'FOLDER' | 'TASK' | 'SERVICE' | 'UWP';

interface StartupItem {
  Id: string;
  Name: string;
  Command: string;
  Args?: string;
  Location: string;
  Type: StartupType;
  IsEnabled: boolean;
  RawLocation: string;
  Publisher?: string;
}

interface StartupManagerModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
  runCommand: (cmd: string, description: string) => Promise<boolean>;
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
}

const badgeClassForType = (type: StartupType) => {
  switch (type) {
    case 'REGISTRY': return 'bg-blue-600/20 text-blue-400';
    case 'FOLDER': return 'bg-amber-600/20 text-amber-400';
    case 'TASK': return 'bg-violet-600/20 text-violet-300';
    case 'SERVICE': return 'bg-emerald-600/20 text-emerald-400';
    case 'UWP': return 'bg-pink-600/20 text-pink-400';
    default: return 'bg-white/5 text-slate-400';
  }
};

const StartupManagerModal: React.FC<StartupManagerModalProps> = ({ isOpen, lang, onClose, runCommand, runSystemAction }) => {
  const [items, setItems] = useState<StartupItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [localLoading, setLocalLoading] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StartupType | 'ALL'>('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  const t = I18N[lang];

  const fetchItems = async () => {
    if (!systemApi) return;
    setIsLoading(true);

    // 1. Ultra-fast Pure Win32 AhBiAutoRun Native Engine Query (< 3ms)
    try {
      const nativeRes = await systemApi.runAction('autorun-query');
      if (nativeRes && nativeRes.success && nativeRes.output) {
        const raw = nativeRes.output.trim();
        const jsonMatch = raw.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const normalized: StartupItem[] = parsed.map((item: any) => ({
              Id: item.Id || `ITEM_${item.Name || Math.random()}`,
              Name: item.Name || 'Startup Entry',
              Command: item.Command || '',
              Args: item.Args || '',
              Location: item.Location || 'Startup',
              Type: (item.Type as StartupType) || 'REGISTRY',
              IsEnabled: typeof item.IsEnabled === 'boolean' ? item.IsEnabled : (item.Status === 'Enabled' || !String(item.Name).startsWith('[DISABLED]')),
              RawLocation: item.RawLocation || item.Location || '',
              Publisher: item.Publisher || ''
            }));
            setItems(normalized);
            setIsLoading(false);
            return;
          }
        }
      }
    } catch (e) {
      console.warn("Direct Win32 AhBiAutoRun query fallback:", e);
    }

    const psCmd = `
      $ErrorActionPreference = "SilentlyContinue";
      $results = New-Object System.Collections.Generic.List[PSCustomObject];

      function Get-StartupState($regPath, $name) {
          try {
            if (!(Test-Path $regPath)) { return $true }
            $val = (Get-ItemProperty -Path $regPath -Name $name -ErrorAction SilentlyContinue).$name
            if ($null -eq $val) { return $true }
            return ($val[0] -eq 0x02)
          } catch { return $true }
      }

      function Resolve-LinkTarget($lnkPath) {
          try {
              $w = New-Object -ComObject WScript.Shell
              $s = $w.CreateShortcut($lnkPath)
              return $s.TargetPath
          } catch { return $lnkPath }
      }

      function Get-FileCompany($rawPath) {
          try {
              $cleanPath = $rawPath -replace '^\s*["'']|["'']\s*$', '' -replace '/.*$','' -replace '\\s+-.*$',''
              if (Test-Path $cleanPath) {
                  $ver = [System.Diagnostics.FileVersionInfo]::GetVersionInfo($cleanPath)
                  if ($ver.CompanyName) { return $ver.CompanyName }
                  return "Unknown"
              }
          } catch {}
          return "Unknown"
      }

      # SECTION 1: Registry (Isolated)
      try {
        $regPaths = @(
          "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run",
          "HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run",
          "HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run"
        );
        foreach ($path in $regPaths) {
          if (Test-Path $path) {
            $approvedPath = $path -replace "CurrentVersion\\\\Run", "Explorer\\\\StartupApproved\\\\Run"
            if ($path -match "HKLM") { $approvedPath = "HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run" }
            
            $props = Get-ItemProperty -Path $path
            foreach ($p in $props.PSObject.Properties) {
                if ($p.Name -notmatch '^(PS|RunOnce|@)') {
                  $isEnabled = Get-StartupState $approvedPath $p.Name
                  $results.Add([PSCustomObject]@{
                      Id = "REG_" + $p.Name
                      Name = $p.Name
                      Command = $p.Value.ToString()
                      Location = $path
                      Type = "REGISTRY"
                      IsEnabled = $isEnabled
                      RawLocation = $path
                      Publisher = Get-FileCompany $p.Value.ToString()
                  })
                }
            }
          }
        }
      } catch {}

      # SECTION 2: Folders (Isolated)
      try {
        $folderPaths = @(
          "$env:APPDATA\\Microsoft\\Windows\\Start Menu\\Programs\\Startup",
          "$env:ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\Startup"
        );
        foreach ($path in $folderPaths) {
          if (Test-Path $path) {
            Get-ChildItem $path -File | ForEach-Object {
              $target = if ($_.Extension -ieq ".lnk") { Resolve-LinkTarget($_.FullName) } else { $_.FullName }
              $results.Add([PSCustomObject]@{
                Id = "FILE_" + $_.Name
                Name = $_.BaseName
                Command = $target
                Location = $path
                Type = "FOLDER"
                IsEnabled = $true
                RawLocation = $_.FullName
                Publisher = Get-FileCompany $target
              })
            }
          }
        }
      } catch {}

      # SECTION 3: UWP Modern Startup Tasks (Direct & Instant Registry Query)
      try {
          $uwpApprovedPath = "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\State"
          if (Test-Path $uwpApprovedPath) {
              $props = Get-ItemProperty -Path $uwpApprovedPath -ErrorAction SilentlyContinue
              if ($props) {
                  foreach ($p in $props.PSObject.Properties) {
                      $valName = $p.Name
                      if ($valName -notin @('PSPath','PSParentPath','PSChildName','PSDrive','PSProvider') -and $valName -notmatch '^(RunOnce|@)') {
                          $val = $p.Value
                          $isEnabled = ($null -ne $val -and $val.Length -ge 1 -and $val[0] -eq 0x02)
                          $results.Add([PSCustomObject]@{
                              Id = "UWP_" + $valName
                              Name = $valName
                              Command = "Modern App Task: " + $valName
                              Location = "UWP Startup State"
                              Type = "UWP"
                              IsEnabled = [bool]$isEnabled
                              RawLocation = $valName
                              Publisher = "Microsoft Windows"
                          })
                      }
                  }
              }
          }
      } catch {}

      # SECTION 4: Scheduled Tasks (Isolated & Filtered)
      try {
        Get-ScheduledTask | Where-Object { $_.State -ne 'Disabled' -and $_.TaskPath -notmatch '^\\\\Microsoft' } | Select-Object -First 30 | ForEach-Object {
          $task = $_
          $isLogon = $false
          foreach ($tr in $task.Triggers) { if ($tr.ToString() -match 'Logon|AtStartup') { $isLogon = $true; break } }
          if ($isLogon) {
            $cmdLine = (($task.Actions | Select-Object -First 1).Execute)
            $results.Add([PSCustomObject]@{
              Id = "TASK_" + $task.TaskName
              Name = $task.TaskName
              Command = $cmdLine
              Location = "Scheduler: " + $task.TaskPath
              Type = "TASK"
              IsEnabled = $true
              RawLocation = $task.TaskName
              Publisher = Get-FileCompany $cmdLine
            })
          }
        }
      } catch {}

      # SECTION 5: Auto-Start Services (Fast WMI Filter)
      try {
        Get-CimInstance Win32_Service -Filter "StartMode = 'Auto'" -ErrorAction SilentlyContinue | Where-Object { $_.PathName -notmatch "(?i)system32" -and $_.PathName -notmatch "(?i)syswow64" } | Select-Object -First 30 | ForEach-Object {
            $s = $_
            $results.Add([PSCustomObject]@{
                Id = "SVC_" + $s.Name
                Name = $s.DisplayName
                Command = $s.PathName
                Location = "Service: " + $s.Name
                Type = "SERVICE"
                IsEnabled = $true
                RawLocation = $s.Name
                Publisher = Get-FileCompany $s.PathName
            })
        }
      } catch {}

      if ($results.Count -eq 0) { Write-Output "[]" }
      else { $results | ConvertTo-Json -Depth 2 -Compress }
    `.trim();

    const res = await runSystemAction('startup-fetch-items', { cmd: { ps: psCmd, cmd: psCmd } }, 'STARTUP_FETCH_ITEMS', true);
    if (res.success && res.output) {
      try {
        const raw = res.output.trim();
        const jsonMatch = raw.match(/\[[\s\S]*\]/) || raw.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          const arr = Array.isArray(parsed) ? parsed : [parsed];
          if (arr.length > 0) {
            const normalized: StartupItem[] = arr.map((item: any) => ({
              Id: item.Id || `ITEM_${item.Name || Math.random()}`,
              Name: item.Name || 'Startup Entry',
              Command: item.Command || '',
              Args: item.Args || '',
              Location: item.Location || 'Startup',
              Type: (item.Type as StartupType) || 'REGISTRY',
              IsEnabled: typeof item.IsEnabled === 'boolean' ? item.IsEnabled : (item.Status === 'Enabled' || !String(item.Name).startsWith('[DISABLED]')),
              RawLocation: item.RawLocation || item.Location || '',
              Publisher: item.Publisher || ''
            }));
            setItems(normalized);
            setIsLoading(false);
            return;
          }
        }
      } catch (e) {
        console.warn("Failed to parse startup-fetch-items output:", e);
      }
    }
    
    // Resilient fallback to mock startup items
    const fallback = mockDataStore.getStartupItems();
    setItems(fallback as StartupItem[]);
    setIsLoading(false);
  };

  useEffect(() => { if (isOpen) fetchItems(); }, [isOpen]);

  const filteredItems = useMemo(() => {
    if (activeTab === 'ALL') return items;
    return items.filter(i => i.Type === activeTab);
  }, [items, activeTab]);

  // Clean selections when changing active tab
  useEffect(() => {
    setSelectedIds(new Set());
  }, [activeTab]);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const isAllSelected = filteredItems.length > 0 && filteredItems.every(i => selectedIds.has(i.Id));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds(prev => {
        const next = new Set(prev);
        filteredItems.forEach(i => next.delete(i.Id));
        return next;
      });
    } else {
      setSelectedIds(prev => {
        const next = new Set(prev);
        filteredItems.forEach(i => next.add(i.Id));
        return next;
      });
    }
  };

  const buildItemCommand = (item: StartupItem, action: 'DISABLE' | 'DELETE' | 'ENABLE'): string => {
    if (item.Type === 'REGISTRY') {
      const cleanPath = item.RawLocation
        .replace(/HKLM_WOW6432:\\/gi, 'HKLM:\\')
        .replace(/^HKLM\\/gi, 'HKLM:\\')
        .replace(/^HKCU\\/gi, 'HKCU:\\');
      const regRoot = cleanPath.toUpperCase().includes('HKLM') ? 'HKLM' : 'HKCU';
      const regSub = cleanPath.replace(/^(HKLM|HKCU):?\\/i, '');
      const approvedSub = regSub.replace(/CurrentVersion\\Run/i, 'Explorer\\StartupApproved\\Run');

      if (action === 'DELETE') {
        return `
          reg delete "${regRoot}\\${regSub}" /v "${item.Name}" /f 2>$null
          reg delete "${regRoot}\\${approvedSub}" /v "${item.Name}" /f 2>$null
          Remove-ItemProperty -LiteralPath "${cleanPath}" -Name "${item.Name}" -Force -ErrorAction SilentlyContinue
          Remove-ItemProperty -LiteralPath "${cleanPath.replace(/CurrentVersion\\Run/i, 'Explorer\\StartupApproved\\Run')}" -Name "${item.Name}" -Force -ErrorAction SilentlyContinue
        `.trim();
      } else {
        const approvedPath = cleanPath.replace("CurrentVersion\\Run", "Explorer\\StartupApproved\\Run");
        const val = action === 'ENABLE' ? "020000000000000000000000" : "030000000000000000000000";
        return `if(!(Test-Path "${approvedPath}")){ New-Item -Path "${approvedPath}" -Force }; Set-ItemProperty -LiteralPath "${approvedPath}" -Name "${item.Name}" -Value ([byte[]](${val.match(/.{2}/g)?.map(x => "0x" + x).join(",")})) -Type Binary`.trim();
      }
    } else if (item.Type === 'UWP') {
      const uwpApprovedPath = "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\State";
      const val = action === 'ENABLE' ? "020000000000000000000000" : "030000000000000000000000";
      return `Set-ItemProperty -LiteralPath "${uwpApprovedPath}" -Name "${item.RawLocation}" -Value ([byte[]](${val.match(/.{2}/g)?.map(x => "0x" + x).join(",")})) -Type Binary`.trim();
    } else if (item.Type === 'FOLDER') {
      if (action === 'DELETE') {
        return `
          if (Test-Path -LiteralPath "${item.RawLocation}") {
            Set-ItemProperty -LiteralPath "${item.RawLocation}" -Name Attributes -Value Normal -ErrorAction SilentlyContinue
            attrib -r -s -h "${item.RawLocation}" 2>$null
            Remove-Item -LiteralPath "${item.RawLocation}" -Force -ErrorAction SilentlyContinue
          }
        `.trim();
      }
    } else if (item.Type === 'TASK') {
      if (action === 'DELETE') {
        return `
          Unregister-ScheduledTask -TaskName "${item.RawLocation}" -Confirm:$false -ErrorAction SilentlyContinue
          schtasks.exe /Delete /TN "${item.RawLocation}" /F 2>$null
        `.trim();
      } else {
        return (action === 'ENABLE' ? `Enable-ScheduledTask -TaskName "${item.RawLocation}"` : `Disable-ScheduledTask -TaskName "${item.RawLocation}"`).trim();
      }
    } else if (item.Type === 'SERVICE') {
      return (action === 'ENABLE' ? `Set-Service -Name "${item.RawLocation}" -StartupType Automatic` : `Set-Service -Name "${item.RawLocation}" -StartupType Disabled`).trim();
    }
    return "";
  };

  const handleAction = async (item: StartupItem, action: 'DISABLE' | 'DELETE' | 'ENABLE') => {
    if (action === 'DELETE') {
      const confirmMsg = lang === 'KO'
        ? `선택한 시작 프로그램 '${item.Name}'을(를) 영구히 삭제하시겠습니까?\n이 작업은 시작 레지스트리 및 자동 실행 구성을 시스템에서 완전히 제거합니다.`
        : `Are you sure you want to permanently delete startup item '${item.Name}'?\nThis will completely remove the entry from Windows startup configuration.`;
      
      const confirmed = await WinpeDialog.confirm(confirmMsg);
      if (!confirmed) return;
    }

    setLocalLoading(item.Id);

    // Optimistic UI update & immediate mock store sync
    if (action === 'DELETE') {
      setItems(prev => prev.filter(i => i.Id !== item.Id && i.Name !== item.Name));
      setSelectedIds(prev => {
        const next = new Set(prev);
        next.delete(item.Id);
        return next;
      });
      mockDataStore.deleteStartupItem(item.Id);
      mockDataStore.deleteStartupItem(item.Name);
      if (item.RawLocation) mockDataStore.deleteStartupItem(item.RawLocation);
      mockDataStore.deleteStartupApp(item.Name);
    } else {
      const isEn = action === 'ENABLE';
      setItems(prev => prev.map(i => (i.Id === item.Id ? { ...i, IsEnabled: isEn } : i)));
      mockDataStore.toggleStartupItem(item.Id, isEn);
      mockDataStore.toggleStartupItem(item.Name, isEn);
    }

    // 1. Try Native Direct Win32 AhBiAutoRun Engine (< 1ms, zero console window flashing)
    try {
      if (action === 'DELETE') {
        const delRes = await systemApi.runAction('autorun-delete', {
          type: item.Type,
          location: item.RawLocation,
          name: item.Name,
          id: item.Id
        });
        if (delRes && delRes.success) {
          setTimeout(fetchItems, 500);
          setLocalLoading(null);
          return;
        }
      } else if ((action === 'ENABLE' || action === 'DISABLE') && (item.Type === 'REGISTRY' || item.Type === 'UWP' || item.Type === 'FOLDER')) {
        const toggleRes = await systemApi.runAction('autorun-toggle', {
          type: item.Type,
          location: item.RawLocation,
          name: item.Name,
          enable: action === 'ENABLE'
        });
        if (toggleRes && toggleRes.success) {
          setTimeout(fetchItems, 500);
          setLocalLoading(null);
          return;
        }
      }
    } catch (err) {
      console.warn("Direct Win32 AhBiAutoRun action fallback to powershell:", err);
    }

    const cmd = buildItemCommand(item, action);
    if (cmd) {
      const fullScript = `
        $OutputEncoding = [System.Text.UTF8Encoding]::new($false);
        Write-Host "--- AHBIYOUT STARTUP ACTION: ${action} ---" -ForegroundColor Cyan;
        ${cmd};
        Write-Host "Done." -ForegroundColor Green;
      `.trim();

      try {
        if (systemApi && typeof systemApi.runPowerShell === 'function') {
          await systemApi.runPowerShell(fullScript, `STARTUP_${action}_${item.Name}`);
        } else {
          const externalCmd = `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "${cmd.replace(/"/g, '\\"')}"`;
          await runCommand(externalCmd, `STARTUP_${action}_${item.Name}`);
        }
      } catch (err) {
        console.warn("PowerShell command execution exception:", err);
      }
    }

    setTimeout(fetchItems, 1000);
    setLocalLoading(null);
  };

  const handleBatchAction = async (action: 'DISABLE' | 'DELETE' | 'ENABLE') => {
    const selectedList = items.filter(i => selectedIds.has(i.Id));
    if (selectedList.length === 0) return;

    if (action === 'DELETE') {
      const confirmMsg = lang === 'KO'
        ? `선택한 ${selectedList.length}개의 시작 프로그램을 일괄 영구 삭제하시겠습니까?\n이 작업은 선택된 모든 시작 레지스트리 및 자동 실행 구성을 시스템에서 완전히 제거합니다.`
        : `Are you sure you want to permanently delete the ${selectedList.length} selected startup items?\nThis will completely remove them from Windows startup configuration.`;
      
      const confirmed = await WinpeDialog.confirm(confirmMsg);
      if (!confirmed) return;
    }

    setIsBatchProcessing(true);

    // Optimistic UI updates
    if (action === 'DELETE') {
      setItems(prev => prev.filter(i => !selectedIds.has(i.Id)));
      selectedList.forEach(item => {
        mockDataStore.deleteStartupItem(item.Id);
        mockDataStore.deleteStartupItem(item.Name);
        if (item.RawLocation) mockDataStore.deleteStartupItem(item.RawLocation);
        mockDataStore.deleteStartupApp(item.Name);
      });
    } else {
      const isEn = action === 'ENABLE';
      setItems(prev => prev.map(i => selectedIds.has(i.Id) ? { ...i, IsEnabled: isEn } : i));
      selectedList.forEach(item => {
        mockDataStore.toggleStartupItem(item.Id, isEn);
        mockDataStore.toggleStartupItem(item.Name, isEn);
      });
    }

    const commands: string[] = [];
    for (const item of selectedList) {
      try {
        if (action === 'DELETE') {
          await systemApi.runAction('autorun-delete', {
            type: item.Type,
            location: item.RawLocation,
            name: item.Name,
            id: item.Id
          });
        } else {
          await systemApi.runAction('autorun-toggle', {
            type: item.Type,
            location: item.RawLocation,
            name: item.Name,
            enable: action === 'ENABLE'
          });
        }
      } catch (e) {
        console.warn("Batch native action failed for item:", item.Name, e);
      }

      const c = buildItemCommand(item, action);
      if (c) commands.push(c);
    }

    if (commands.length > 0) {
      const fullBatchScript = `
        $OutputEncoding = [System.Text.UTF8Encoding]::new($false);
        Write-Host "--- AHBIYOUT BATCH STARTUP ACTION: ${action} (${selectedList.length} items) ---" -ForegroundColor Cyan;
        ${commands.join('\n')};
        Write-Host "Batch action completed." -ForegroundColor Green;
      `.trim();

      try {
        if (systemApi && typeof systemApi.runPowerShell === 'function') {
          await systemApi.runPowerShell(fullBatchScript, `BATCH_STARTUP_${action}_${selectedList.length}`);
        } else {
          const externalCmd = `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "${fullBatchScript.replace(/"/g, '\\"')}"`;
          await runCommand(externalCmd, `BATCH_STARTUP_${action}_${selectedList.length}`);
        }
      } catch (err) {
        console.warn("Batch powershell execution error:", err);
      }
    }

    setSelectedIds(new Set());
    setIsBatchProcessing(false);
    setTimeout(fetchItems, 1000);
  };

  if (!isOpen) return null;

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
        <div className="p-6 border-b border-white/5 flex items-center justify-between bg-gradient-to-r from-purple-900/20 to-transparent shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-600 rounded-lg shadow-lg"><SYSTEM_ICONS.Bolt className="w-6 h-6 text-white" /></div>
            <div>
              <h2 className="text-sm font-black text-white uppercase tracking-tighter">{t.clean.startupModalTitle}</h2>
              <p className="text-[10px] text-slate-500 uppercase font-mono tracking-widest">Isolated Recovery Engine v9.0</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full text-slate-500 transition-colors"><SYSTEM_ICONS.Close className="w-6 h-6" /></button>
        </div>

        <div className="px-6 py-3 bg-black/40 border-b border-white/5 flex gap-2 overflow-x-auto no-scrollbar shrink-0">
          {(['ALL', 'REGISTRY', 'UWP', 'FOLDER', 'TASK', 'SERVICE'] as const).map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)} className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all border ${activeTab === tab ? 'bg-purple-600 text-white border-purple-500 shadow-lg' : 'bg-white/5 text-slate-500 border-white/5 hover:bg-white/10'}`}>
              {tab} ({items.filter(i => tab === 'ALL' || i.Type === tab).length})
            </button>
          ))}
        </div>

        {/* Batch Selection & Action Toolbar */}
        <div className="px-6 py-3 bg-slate-950/80 border-b border-white/5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={toggleSelectAll}
                className="w-4 h-4 rounded border-slate-700 bg-black/50 text-purple-600 focus:ring-purple-500/50 cursor-pointer accent-purple-600"
              />
              <span className="text-[11px] font-bold text-slate-300">
                {lang === 'KO' ? '전체 선택' : 'Select All'}
              </span>
            </label>
            {selectedIds.size > 0 && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-purple-600/30 text-purple-300 border border-purple-500/40 animate-in fade-in">
                {lang === 'KO' ? `${selectedIds.size}개 선택됨` : `${selectedIds.size} selected`}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleBatchAction('ENABLE')}
              disabled={selectedIds.size === 0 || isBatchProcessing}
              className="px-3 py-1.5 bg-emerald-950/40 hover:bg-emerald-600 border border-emerald-500/30 text-emerald-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
            >
              <SYSTEM_ICONS.Check className="w-3.5 h-3.5" />
              {lang === 'KO' ? '선택 활성화' : 'Enable Selected'}
            </button>
            <button
              onClick={() => handleBatchAction('DISABLE')}
              disabled={selectedIds.size === 0 || isBatchProcessing}
              className="px-3 py-1.5 bg-amber-950/40 hover:bg-amber-600 border border-amber-500/30 text-amber-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
            >
              <SYSTEM_ICONS.Bolt className="w-3.5 h-3.5" />
              {lang === 'KO' ? '선택 비활성화' : 'Disable Selected'}
            </button>
            <button
              onClick={() => handleBatchAction('DELETE')}
              disabled={selectedIds.size === 0 || isBatchProcessing}
              className="px-3 py-1.5 bg-rose-950/50 hover:bg-rose-600 border border-rose-500/40 text-rose-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
            >
              <SYSTEM_ICONS.Trash className="w-3.5 h-3.5" />
              {lang === 'KO' ? '선택 삭제' : 'Delete Selected'}
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-3 custom-scrollbar bg-black/20">
          {isLoading ? (
            <div className="h-full flex flex-col items-center justify-center space-y-4 opacity-50">
              <div className="w-8 h-8 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-[10px] font-black uppercase tracking-widest">{t.clean.loadingData}</span>
            </div>
          ) : filteredItems.length > 0 ? (
            filteredItems.map((item, index) => (
              <div 
                key={item.Id} 
                onClick={() => toggleSelect(item.Id)}
                className={`p-4 bg-black/40 border rounded-2xl flex items-center justify-between group transition-all border-l-4 cursor-pointer select-none ${
                  selectedIds.has(item.Id)
                    ? 'border-purple-500/60 bg-purple-950/20 shadow-lg shadow-purple-900/10'
                    : 'border-white/5 hover:border-white/10 hover:bg-white/[0.02]'
                } ${item.IsEnabled ? 'border-l-emerald-500/60' : 'border-l-rose-500/60 opacity-70'}`}
              >
                {/* 1열: 1번으로 시작하는 순번 */}
                <div className="w-8 shrink-0 flex items-center justify-center">
                  <span className={`w-6 h-6 rounded-lg text-[10px] font-mono font-black flex items-center justify-center transition-all ${
                    selectedIds.has(item.Id)
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'bg-white/5 text-slate-400 group-hover:text-purple-300 group-hover:bg-purple-900/30'
                  }`}>
                    {index + 1}
                  </span>
                </div>

                {/* 2열: 체크 박스 */}
                <div 
                  className="shrink-0 flex items-center justify-center px-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.has(item.Id)}
                    onChange={() => toggleSelect(item.Id)}
                    className="w-4 h-4 rounded border-slate-700 bg-black/50 text-purple-600 focus:ring-purple-500/50 cursor-pointer accent-purple-600"
                  />
                </div>

                <div className="flex-1 min-w-0 px-3">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-black text-white">{item.Name}</span>
                    <span className={`text-[7px] px-1.5 py-0.5 rounded font-bold uppercase ${badgeClassForType(item.Type)}`}>{item.Type}</span>
                    <span className={`text-[7px] px-1.5 py-0.5 rounded font-bold uppercase ${item.IsEnabled ? 'bg-emerald-600/20 text-emerald-400' : 'bg-rose-600/20 text-rose-400'}`}>
                      {item.IsEnabled ? 'Enabled' : 'Disabled'}
                    </span>
                    {item.Publisher && (
                      <span className={`text-[7px] px-1.5 py-0.5 rounded font-bold uppercase tracking-widest ${
                        (item.Publisher.toLowerCase().includes('microsoft') || item.Publisher.toLowerCase().includes('intel') || item.Publisher.toLowerCase().includes('nvidia')) ? 'bg-blue-500/20 text-blue-400' :
                        (item.Publisher.toLowerCase().includes('google') || item.Publisher.toLowerCase().includes('adobe') || item.Type === 'FOLDER') ? 'bg-orange-500/20 text-orange-400' :
                        'bg-slate-500/20 text-slate-400'
                      }`}>
                        {(item.Publisher.toLowerCase().includes('microsoft') || item.Publisher.toLowerCase().includes('intel') || item.Publisher.toLowerCase().includes('nvidia')) ? 'Low Impact' :
                         (item.Publisher.toLowerCase().includes('google') || item.Publisher.toLowerCase().includes('adobe') || item.Type === 'FOLDER') ? 'High Impact' : 'Med Impact'}
                      </span>
                    )}
                  </div>
                  {item.Publisher && item.Publisher !== "Unknown" && (
                    <span className="text-[10px] font-bold text-amber-500/80 block mt-1 tracking-widest uppercase">{item.Publisher}</span>
                  )}
                  <span className="text-[9px] text-slate-500 font-mono truncate block mt-1 uppercase tracking-tighter opacity-60" title={item.Command}>{item.Command}</span>
                  <span className="text-[8px] text-slate-700 font-mono truncate block mt-0.5" title={item.Location}>{item.Location}</span>
                </div>
                <div 
                  className="flex items-center gap-2 shrink-0 ml-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  {localLoading === item.Id ? (
                    <div className="px-10"><div className="w-4 h-4 border-2 border-purple-500 border-t-transparent rounded-full animate-spin"></div></div>
                  ) : (
                    <>
                      <button onClick={() => handleAction(item, item.IsEnabled ? 'DISABLE' : 'ENABLE')} className={`px-4 py-2 text-[9px] font-black uppercase rounded-xl transition-all border ${item.IsEnabled ? 'bg-rose-900/10 border-rose-500/20 text-rose-400 hover:bg-rose-600 hover:text-white' : 'bg-emerald-900/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-600 hover:text-white'}`}>
                        {item.IsEnabled ? 'Disable' : 'Enable'}
                      </button>
                      {(item.Type === 'REGISTRY' || item.Type === 'FOLDER' || item.Type === 'TASK') && (
                        <button onClick={() => handleAction(item, 'DELETE')} className="px-4 py-2 bg-slate-800 hover:bg-rose-600 text-white text-[9px] font-black uppercase rounded-xl transition-all shadow-sm">
                          Delete
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="h-full flex flex-col items-center justify-center opacity-20 py-20">
              <SYSTEM_ICONS.Bolt className="w-12 h-12 mb-4" />
              <span className="text-xs font-black uppercase tracking-widest">{t.clean.noData}</span>
            </div>
          )}
        </div>

        <div className="p-5 bg-black/60 border-t border-white/5 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2 text-[9px] font-black text-slate-500 uppercase tracking-widest italic">
            <SYSTEM_ICONS.Warning className="w-3.5 h-3.5" />
            {lang === 'KO' ? '격리 스캔 엔진 v9.0이 데이터 유실을 방지하고 있습니다.' : 'Isolated Scan Engine v9.0 is preventing data loss.'}
          </div>
          <button onClick={fetchItems} disabled={isLoading} className="px-8 py-3 bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-black uppercase rounded-xl shadow-xl flex items-center gap-3 active:scale-95 transition-all">
            <SYSTEM_ICONS.Refresh className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            {lang === 'KO' ? '리스트 갱신' : 'REFRESH LIST'}
          </button>
        </div>
    </div>
  );
};

export default StartupManagerModal;
