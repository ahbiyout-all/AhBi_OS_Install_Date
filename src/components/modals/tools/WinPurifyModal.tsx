
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { SYSTEM_ICONS, I18N } from '@/constants';
import { Language, SystemCommand } from '@/types';

type RiskLevel = 'RECOMMENDED' | 'DEEP' | 'DANGER';
type ModuleStatus = 'pending' | 'loading' | 'success' | 'error' | 'timeout';

interface WinPurifyModule {
  id: string;
  category: 'Ultra' | 'System' | 'AppWeb' | 'Diagnostic' | 'Special';
  name: { ko: string; en: string };
  desc: { ko: string; en: string };
  impact: string; 
  cmd: SystemCommand;
  risk: RiskLevel;
  winpeReady?: boolean; // Indicates if the module can target an offline Windows drive in WinPE
}

const PURIFY_MODULES: WinPurifyModule[] = [
  // [Ultra] - 수 GB 단위 확보 가능 (10)
  { id: 'u-1', category: 'Ultra', risk: 'DANGER', impact: '2GB~10GB', name: { ko: 'WinSxS 구성 요소 베이스 초기화', en: 'WinSxS ResetBase' }, desc: { ko: '업데이트 후 구버전 파일을 완전히 삭제하여 수 GB를 확보합니다.', en: 'Permanently deletes old update versions.' }, cmd: { ps: 'Dism.exe /online /Cleanup-Image /StartComponentCleanup /ResetBase', cmd: 'Dism.exe /online /Cleanup-Image /StartComponentCleanup /ResetBase' }, winpeReady: true },
  { id: 'u-2', category: 'Ultra', risk: 'DEEP', impact: '7GB', name: { ko: '시스템 예약된 저장소 해제', en: 'Disable Reserved Storage' }, desc: { ko: '윈도우 업데이트용으로 예약된 7GB의 공간을 즉시 해제합니다.', en: 'Unlocks 7GB reserved for updates.' }, cmd: { ps: 'Set-ItemProperty -Path "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\ReserveManager" -Name "ShippedWithReserves" -Value 0', cmd: 'reg add "HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\ReserveManager" /v ShippedWithReserves /t REG_DWORD /d 0 /f' }, winpeReady: true },
  { id: 'u-3', category: 'Ultra', risk: 'DANGER', impact: '10GB~30GB', name: { ko: '이전 Windows 설치 제거 (Windows.old)', en: 'Remove Windows.old' }, desc: { ko: '업그레이드 후 남은 대용량 이전 설치 폴더를 완전히 삭제합니다.', en: 'Deletes massive legacy system folders.' }, cmd: { ps: 'if(Test-Path "C:\\Windows.old"){ Takeown /F "C:\\Windows.old" /R /D Y; Icacls "C:\\Windows.old" /grant Everyone:F /T /C /Q; Remove-Item "C:\\Windows.old" -Recurse -Force }', cmd: 'if exist "C:\\Windows.old" (takeown /F "C:\\Windows.old" /R /D Y & icacls "C:\\Windows.old" /grant Everyone:F /T /C /Q & rd /s /q "C:\\Windows.old")' }, winpeReady: true },
  { id: 'u-4', category: 'Ultra', risk: 'DEEP', impact: 'RAM Size', name: { ko: '최대 절전 모드 파일(hiberfil.sys) 삭제', en: 'Disable Hibernation' }, desc: { ko: '메모리 크기만큼 점유하는 hiberfil.sys 파일을 삭제합니다.', en: 'Deletes hiberfil.sys matching RAM size.' }, cmd: { ps: 'powercfg -h off', cmd: 'powercfg -h off' }, winpeReady: false },
  { id: 'u-5', category: 'Ultra', risk: 'DEEP', impact: '1GB~5GB', name: { ko: '업데이트 다운로드 배포 폴더 소거', en: 'Clear Update Downloads' }, desc: { ko: '다운로드 완료된 설치 패키지들을 모두 삭제합니다.', en: 'Clears downloaded update packages.' }, cmd: { ps: 'net stop wuauserv; Remove-Item "C:\\Windows\\SoftwareDistribution\\Download\\*" -Recurse -Force; net start wuauserv', cmd: 'net stop wuauserv & del /s /q /f "C:\\Windows\\SoftwareDistribution\\Download\\*" & net start wuauserv' }, winpeReady: true },
  { id: 'u-6', category: 'Ultra', risk: 'DEEP', impact: '500MB~2GB', name: { ko: '설치 프로그램 패키지 캐시 정리', en: 'Clean Package Cache' }, desc: { ko: 'ProgramData 하위의 잉여 설치 잔여물을 정리합니다.', en: 'Cleans redundant setup junk.' }, cmd: { ps: 'Remove-Item "C:\\ProgramData\\Package Cache\\*" -Recurse -Force', cmd: 'del /s /q /f "C:\\ProgramData\\Package Cache\\*"' }, winpeReady: true },
  { id: 'u-7', category: 'Ultra', risk: 'RECOMMENDED', impact: '전체 비우기', name: { ko: '모든 드라이브 휴지통 비우기', en: 'Empty All Bins' }, desc: { ko: '연결된 모든 드라이브의 휴지통을 강제로 비웁니다.', en: 'Clears all recycle bins.' }, cmd: { ps: 'Clear-RecycleBin -Force', cmd: 'rd /s /q C:\\$Recycle.Bin' }, winpeReady: true },
  { id: 'u-8', category: 'Ultra', risk: 'DEEP', impact: '300MB~1GB', name: { ko: 'DirectX 셰이더 캐시 정화', en: 'Clear Shader Cache' }, desc: { ko: '오래된 그래픽 연산 캐시를 삭제하여 공간을 확보합니다.', en: 'Clears legacy graphics cache.' }, cmd: { ps: 'Get-ChildItem "$env:LOCALAPPDATA\\D3DSCache" -Recurse | Remove-Item -Force', cmd: 'del /s /q /f "%LOCALAPPDATA%\\D3DSCache\\*"' }, winpeReady: true },
  { id: 'u-9', category: 'Ultra', risk: 'DEEP', impact: '1GB+', name: { ko: '사용자 임시 데이터(%TEMP%) 초정화', en: 'Deep User Temp' }, desc: { ko: '계정 내 수천 개의 자잘한 임시 파일을 일괄 삭제합니다.', en: 'Clears thousands of small temp files.' }, cmd: { ps: 'Get-ChildItem "$env:TEMP\\*" -Recurse -ErrorAction SilentlyContinue | Remove-Item -Force -Recurse', cmd: 'del /s /q /f "%TEMP%\\*"' }, winpeReady: true },
  { id: 'u-10', category: 'Ultra', risk: 'DEEP', impact: '500MB+', name: { ko: '윈도우 시스템 임시 폴더 정화', en: 'System Temp Purge' }, desc: { ko: 'Windows\\Temp 폴더 내의 로그 및 임시 파일을 삭제합니다.', en: 'Clears Windows system temp files.' }, cmd: { ps: 'Get-ChildItem "C:\\Windows\\Temp\\*" -Recurse -ErrorAction SilentlyContinue | Remove-Item -Force -Recurse', cmd: 'del /s /q /f "C:\\Windows\\Temp\\*"' }, winpeReady: true },
  { id: 'u-11a', category: 'Ultra', risk: 'RECOMMENDED', impact: '1GB~10GB', name: { ko: '정밀 고아 인스톨러 안전 백업 (.msi/.msp)', en: 'Deep Orphaned Installer Backup' }, desc: { ko: '모든 사용자 계정의 레지스트리를 교차 검증하여 잉여 패키지를 문서\\ahbiyout_Helper\\Installer_Backup 폴더로 안전하게 이동합니다.', en: 'Cross-validates all user registries and safely moves orphaned packages to Documents\\ahbiyout_Helper\\Installer_Backup.' }, cmd: { ps: '$i="C:\\Windows\\Installer"; if(Test-Path $i){ $f=Get-ChildItem $i -Include *.msi,*.msp -File; $r=@(); "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Installer\\UserData\\*\\Products\\*\\InstallProperties", "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Installer\\UserData\\*\\Patches\\*" | % { $r += (Get-ItemProperty $_ -Name LocalPackage -EA SilentlyContinue).LocalPackage }; $v=$r | ?{$_} | %{Split-Path $_ -Leaf} | select -Unique; $b=Join-Path [Environment]::GetFolderPath("MyDocuments") "ahbiyout_Helper\\Installer_Backup"; foreach($file in $f){ if($v -notcontains $file.Name){ if(!(Test-Path $b)){New-Item -ItemType Directory -Force -Path $b | Out-Null}; Move-Item $file.FullName -Destination $b -Force -EA SilentlyContinue } } }', cmd: 'powershell -Command "$i=\'C:\\Windows\\Installer\'; if(Test-Path $i){ $f=Get-ChildItem $i -Include *.msi,*.msp -File; $r=@(); \'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Installer\\UserData\\*\\Products\\*\\InstallProperties\', \'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Installer\\UserData\\*\\Patches\\*\' | ForEach-Object { $r += (Get-ItemProperty $_ -Name LocalPackage -EA SilentlyContinue).LocalPackage }; $v=$r | Where-Object {$_} | ForEach-Object {Split-Path $_ -Leaf} | Select-Object -Unique; $b=Join-Path [Environment]::GetFolderPath(\'MyDocuments\') \'ahbiyout_Helper\\Installer_Backup\'; foreach($file in $f){ if($v -notcontains $file.Name){ if(!(Test-Path $b)){New-Item -ItemType Directory -Force -Path $b | Out-Null}; Move-Item $file.FullName -Destination $b -Force -EA SilentlyContinue } } }"' }, winpeReady: true },
  { id: 'u-11b', category: 'Ultra', risk: 'DANGER', impact: '1GB~10GB', name: { ko: '정밀 고아 인스톨러 완전 삭제 (.msi/.msp)', en: 'Deep Orphaned Installer Delete' }, desc: { ko: '모든 사용자 계정의 레지스트리를 교차 검증하여 잉여 패키지를 영구 삭제합니다. (주의 요망)', en: 'Cross-validates all user registries and permanently deletes orphaned packages. (Use with caution)' }, cmd: { ps: '$i="C:\\Windows\\Installer"; if(Test-Path $i){ $f=Get-ChildItem $i -Include *.msi,*.msp -File; $r=@(); "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Installer\\UserData\\*\\Products\\*\\InstallProperties", "HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Installer\\UserData\\*\\Patches\\*" | % { $r += (Get-ItemProperty $_ -Name LocalPackage -EA SilentlyContinue).LocalPackage }; $v=$r | ?{$_} | %{Split-Path $_ -Leaf} | select -Unique; foreach($file in $f){ if($v -notcontains $file.Name){ Remove-Item $file.FullName -Force -EA SilentlyContinue } } }', cmd: 'powershell -Command "$i=\'C:\\Windows\\Installer\'; if(Test-Path $i){ $f=Get-ChildItem $i -Include *.msi,*.msp -File; $r=@(); \'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Installer\\UserData\\*\\Products\\*\\InstallProperties\', \'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Installer\\UserData\\*\\Patches\\*\' | ForEach-Object { $r += (Get-ItemProperty $_ -Name LocalPackage -EA SilentlyContinue).LocalPackage }; $v=$r | Where-Object {$_} | ForEach-Object {Split-Path $_ -Leaf} | Select-Object -Unique; foreach($file in $f){ if($v -notcontains $file.Name){ Remove-Item $file.FullName -Force -EA SilentlyContinue } } }"' }, winpeReady: true },

  // [System] - 수백 MB급 (10)
  { id: 's-1', category: 'System', risk: 'DEEP', impact: '200MB~500MB', name: { ko: '시스템 프리페치(Prefetch) 초기화', en: 'Reset Prefetch' }, desc: { ko: '오래된 앱 로딩 가속 데이터를 삭제합니다.', en: 'Clears legacy app launch cache.' }, cmd: { ps: 'Remove-Item "C:\\Windows\\Prefetch\\*" -Recurse -Force', cmd: 'del /s /q /f "C:\\Windows\\Prefetch\\*"' }, winpeReady: true },
  { id: 's-2', category: 'System', risk: 'RECOMMENDED', impact: '100MB~500MB', name: { ko: '시스템 아이콘/썸네일 DB 리셋', en: 'Reset Thumbnails' }, desc: { ko: '미리보기용 데이터베이스를 초기화하여 공간을 확보합니다.', en: 'Resets thumbnail cache database.' }, cmd: { ps: 'Remove-Item "$env:LOCALAPPDATA\\Microsoft\\Windows\\Explorer\\thumbcache_*.db" -Force', cmd: 'del /s /q /f "%LOCALAPPDATA%\\Microsoft\\Windows\\Explorer\\thumbcache_*.db"' }, winpeReady: true },
  { id: 's-3', category: 'System', risk: 'DEEP', impact: '100MB~1GB', name: { ko: '오류 보고 아카이브(WER) 삭제', en: 'Clear WER Reports' }, desc: { ko: '시스템 충돌 및 오류 보고용 로그를 정화합니다.', en: 'Clears Windows Error Reporting logs.' }, cmd: { ps: 'Remove-Item "C:\\ProgramData\\Microsoft\\Windows\\WER\\*" -Recurse -Force', cmd: 'del /s /q /f "C:\\ProgramData\\Microsoft\\Windows\\WER\\*"' }, winpeReady: true },
  { id: 's-4', category: 'System', risk: 'DEEP', impact: 'Variable', name: { ko: '가상 메모리 페이징 파일 재구성', en: 'Reset PageFile' }, desc: { ko: '페이징 파일을 초기화하여 공간을 관리합니다.', en: 'Resets virtual memory pagefile.' }, cmd: { ps: 'wmic pagefileset where name="C:\\\\pagefile.sys" delete', cmd: 'wmic pagefileset where name="C:\\\\pagefile.sys" delete' }, winpeReady: true },
  { id: 's-5', category: 'System', risk: 'DEEP', impact: '100MB+', name: { ko: '윈도우 이벤트 로그 아카이브 삭제', en: 'Clean Event Logs' }, desc: { ko: '누적된 시스템 기록 로그를 모두 비웁니다.', en: 'Clears all system event logs.' }, cmd: { ps: 'wevtutil el | Foreach-Object {wevtutil cl "$_"}', cmd: 'for /f %i in (\'wevtutil el\') do wevtutil cl %i' }, winpeReady: false },
  { id: 's-6', category: 'System', risk: 'DEEP', impact: '200MB+', name: { ko: '배달 최적화(DO) 로컬 캐시 삭제', en: 'Clear DO Cache' }, desc: { ko: '업데이트 공유용 로컬 캐시를 삭제합니다.', en: 'Clears Delivery Optimization cache.' }, cmd: { ps: 'Get-ChildItem "C:\\Windows\\ServiceProfiles\\NetworkService\\AppData\\Local\\Microsoft\\Windows\\DeliveryOptimization\\Cache\\*" -Recurse | Remove-Item -Force', cmd: 'del /s /q /f "C:\\Windows\\ServiceProfiles\\NetworkService\\AppData\\Local\\Microsoft\\Windows\\DeliveryOptimization\\Cache\\*"' }, winpeReady: true },
  { id: 's-7', category: 'System', risk: 'DEEP', impact: '100MB+', name: { ko: 'CryptSvc 백업 데이터 정화', en: 'Clean CryptSvc' }, desc: { ko: '인증서 관련 구버전 카탈로그를 정리합니다.', en: 'Clears legacy cert catalogs.' }, cmd: { ps: 'net stop cryptsvc; Remove-Item "C:\\Windows\\System32\\catroot2\\{F750E6C3-38EE-11D1-85E5-00C04FC295EE}\\*" -Force; net start cryptsvc', cmd: 'net stop cryptsvc & del /s /q /f "C:\\Windows\\System32\\catroot2\\{F750E6C3-38EE-11D1-85E5-00C04FC295EE}\\*" & net start cryptsvc' }, winpeReady: true },
  { id: 's-8', category: 'System', risk: 'RECOMMENDED', impact: '50MB+', name: { ko: '사용자 폰트 캐시 리셋', en: 'Reset Font Cache' }, desc: { ko: '폰트 미리보기용 임시 데이터를 비웁니다.', en: 'Resets system font cache.' }, cmd: { ps: 'Stop-Service FontCache; Remove-Item "C:\\Windows\\ServiceProfiles\\LocalService\\AppData\\Local\\FontCache\\*" -Force; Start-Service FontCache', cmd: 'net stop FontCache & del /s /q /f "C:\\Windows\\ServiceProfiles\\LocalService\\AppData\\Local\\FontCache\\*" & net start FontCache' }, winpeReady: true },
  { id: 's-9', category: 'System', risk: 'DEEP', impact: '300MB+', name: { ko: '인스톨러 패치 폴더 최적화', en: 'Clean Installer Patch' }, desc: { ko: '사용되지 않는 설치 프로그램 패치들을 정리합니다.', en: 'Scans unused installer patches.' }, cmd: { ps: 'Get-ChildItem "C:\\Windows\\Installer\\$PatchCache$" -Recurse | Remove-Item -Force', cmd: 'del /s /q /f "C:\\Windows\\Installer\\$PatchCache$\\*"' }, winpeReady: true },
  { id: 's-10', category: 'System', risk: 'DEEP', impact: 'Variable', name: { ko: '윈도우 검색 색인 DB 초기화', en: 'Reset Search Index' }, desc: { ko: '비대해진 검색 데이터베이스를 초기화합니다.', en: 'Resets Windows Search database.' }, cmd: { ps: 'Stop-Service WSearch; Remove-Item "C:\\ProgramData\\Microsoft\\Search\\Data\\Applications\\Windows\\Windows.edb" -Force; Start-Service WSearch', cmd: 'net stop WSearch & del /s /q /f "C:\\ProgramData\\Microsoft\\Search\\Data\\Applications\\Windows\\Windows.edb" & net start WSearch' }, winpeReady: true },

  // [App/Web] - 사용량에 비례한 대용량 확보 (10)
  { id: 'a-1', category: 'AppWeb', risk: 'RECOMMENDED', impact: '500MB~3GB', name: { ko: 'Edge 브라우저 전체 캐시 삭제', en: 'Edge Full Cleanup' }, desc: { ko: '엣지의 모든 방문 기록 및 미디어 캐시를 삭제합니다.', en: 'Clears all Edge web cache.' }, cmd: { ps: 'Get-ChildItem "$env:LOCALAPPDATA\\Microsoft\\Edge\\User Data\\Default\\Cache*" -Recurse | Remove-Item -Force', cmd: 'del /s /q /f "%LOCALAPPDATA%\\Microsoft\\Edge\\User Data\\Default\\Cache\\*"' }, winpeReady: true },
  { id: 'a-2', category: 'AppWeb', risk: 'RECOMMENDED', impact: '500MB~5GB', name: { ko: 'Chrome 브라우저 전체 캐시 삭제', en: 'Chrome Full Cleanup' }, desc: { ko: '크롬의 모든 웹 캐시 및 GPU 데이터를 소거합니다.', en: 'Clears all Chrome web cache.' }, cmd: { ps: 'Get-ChildItem "$env:LOCALAPPDATA\\Google\\Chrome\\User Data\\Default\\Cache*" -Recurse | Remove-Item -Force', cmd: 'del /s /q /f "%LOCALAPPDATA%\\Google\\Chrome\\User Data\\Default\\Cache\\*"' }, winpeReady: true },
  { id: 'a-3', category: 'AppWeb', risk: 'RECOMMENDED', impact: '1GB~10GB', name: { ko: '카카오톡 썸네일 및 임시파일', en: 'KakaoTalk Junk' }, desc: { ko: '채팅방 이미지 캐시를 일괄 삭제합니다.', en: 'Clears massive KakaoTalk image cache.' }, cmd: { ps: 'Get-ChildItem "$env:LOCALAPPDATA\\Kakao\\KakaoTalk\\users\\*" -Recurse -Include "thumbnails","temp" | Remove-Item -Recurse -Force', cmd: 'for /d %d in ("%LOCALAPPDATA%\\Kakao\\KakaoTalk\\users\\*") do (del /s /q /f "%d\\thumbnails\\*" & del /s /q /f "%d\\temp\\*")' }, winpeReady: true },
  { id: 'a-4', category: 'AppWeb', risk: 'DEEP', impact: '200MB+', name: { ko: '스토어 앱 유휴 캐시(AC) 정화', en: 'Clean Store App Cache' }, desc: { ko: '모든 스토어 앱의 내부 임시 폴더를 비웁니다.', en: 'Clears all UWP app temp data.' }, cmd: { ps: 'Get-ChildItem "$env:LOCALAPPDATA\\Packages\\*\\AC\\*" -Recurse | Remove-Item -Force', cmd: 'del /s /q /f "%LOCALAPPDATA%\\Packages\\*\\AC\\*"' }, winpeReady: true },
  { id: 'a-5', category: 'AppWeb', risk: 'DEEP', impact: '500MB+', name: { ko: 'Office 설치 백업(MSOCache) 제거', en: 'Remove MSOCache' }, desc: { ko: 'MS 오피스 재설치용 로컬 캐시를 삭제합니다.', en: 'Deletes Office installation cache.' }, cmd: { ps: 'Remove-Item "C:\\MSOCache" -Recurse -Force', cmd: 'rd /s /q "C:\\MSOCache"' }, winpeReady: true },
  { id: 'a-6', category: 'AppWeb', risk: 'DEEP', impact: '100MB+', name: { ko: 'Adobe Creative Cloud 로그 정리', en: 'Adobe Logs' }, desc: { ko: 'Adobe 앱들의 작업 로그를 정화합니다.', en: 'Clears Adobe CC logs.' }, cmd: { ps: 'Remove-Item "$env:LOCALAPPDATA\\Adobe\\Logs\\*" -Recurse -Force', cmd: 'del /s /q /f "%LOCALAPPDATA%\\Adobe\\Logs\\*"' }, winpeReady: true },
  { id: 'a-7', category: 'AppWeb', risk: 'RECOMMENDED', impact: '100MB+', name: { ko: '범용 앱 로그(*.log) 일괄 정화', en: 'Clean All Log Files' }, desc: { ko: '사용자 폴더 내의 모든 로그 파일을 삭제합니다.', en: 'Deletes all .log files in user folders.' }, cmd: { ps: 'Get-ChildItem "$env:LOCALAPPDATA\\*.log" -Recurse | Remove-Item -Force', cmd: 'del /s /q /f "%LOCALAPPDATA%\\*.log"' }, winpeReady: true },
  { id: 'a-8', category: 'AppWeb', risk: 'DEEP', impact: '100MB+', name: { ko: 'Teams(신규) 임시 파일 정화', en: 'Clean Teams Junk' }, desc: { ko: '신규 버전 마이크로소프트 팀즈의 캐시를 삭제합니다.', en: 'Clears MS Teams (New) cache.' }, cmd: { ps: 'Remove-Item "$env:LOCALAPPDATA\\Packages\\MSTeams_8wekyb3d8bbwe\\LocalCache\\Microsoft\\MSTeams\\*" -Recurse -Force', cmd: 'del /s /q /f "%LOCALAPPDATA%\\Packages\\MSTeams_8wekyb3d8bbwe\\LocalCache\\Microsoft\\MSTeams\\*"' }, winpeReady: true },
  { id: 'a-9', category: 'AppWeb', risk: 'DEEP', impact: '200MB+', name: { ko: 'Spotify 미디어 캐시 삭제', en: 'Clean Spotify Cache' }, desc: { ko: '스포티파이의 오프라인 미디어 캐시를 비웁니다.', en: 'Clears Spotify stream cache.' }, cmd: { ps: 'Remove-Item "$env:LOCALAPPDATA\\Spotify\\Storage\\*" -Recurse -Force', cmd: 'del /s /q /f "%LOCALAPPDATA%\\Spotify\\Storage\\*"' }, winpeReady: true },
  { id: 'a-10', category: 'AppWeb', risk: 'DEEP', impact: 'Variable', name: { ko: '디스코드(Discord) 전체 캐시', en: 'Discord Cleanup' }, desc: { ko: '디스코드의 이미지/비디오 캐시를 소거합니다.', en: 'Clears Discord media cache.' }, cmd: { ps: 'Remove-Item "$env:APPDATA\\discord\\Cache\\*" -Recurse -Force; Remove-Item "$env:APPDATA\\discord\\Code Cache\\*" -Recurse -Force', cmd: 'del /s /q /f "%APPDATA%\\discord\\Cache\\*" & del /s /q /f "%APPDATA%\\discord\\Code Cache\\*"' }, winpeReady: true },

  // [Special] - 특수 시스템 제어 및 계정 프로필 템플릿
  {
    id: 'spc-sync-default-user-profile',
    category: 'Special',
    risk: 'DANGER',
    impact: 'System Core Template',
    name: { 
      ko: '[기본 프로필 복제] 현재 사용자 설정을 Windows 기본 프로필(Default)로 복제', 
      en: '[Default Profile Clone] Sync Current User Settings to Windows Default Profile' 
    },
    desc: { 
      ko: '현재 계정의 테마, 작업표시줄, 탐색기 옵션, 바탕화면 설정을 C:\\Users\\Default로 복제하여 향후 생성되는 모든 신규 사용자 계정에 동일하게 자동 적용합니다. (기존 Default 프로필 자동 백업 및 ACL 권한 자동 보정)', 
      en: 'Duplicates theme, taskbar, explorer view, and registry settings to C:\\Users\\Default so all future user accounts inherit this setup. (Auto-backup and ACL fix included)' 
    },
    cmd: {
      ps: `$ErrorActionPreference = "SilentlyContinue"; $DefaultPath = "C:\\Users\\Default"; $TempDump = "$env:TEMP\\ahbiyout_ntuser_snapshot.dat"; $BackupPath = "C:\\Users\\Default_Backup_AhBiYout"; Write-Host "[1/6] 백업 보존..." -ForegroundColor Cyan; if (-not (Test-Path $BackupPath)) { robocopy "$DefaultPath" "$BackupPath" /E /ZB /R:1 /W:1 /XF NTUSER.DAT* | Out-Null; if (Test-Path "$DefaultPath\\NTUSER.DAT") { Copy-Item "$DefaultPath\\NTUSER.DAT" "$BackupPath\\NTUSER.DAT" -Force -ErrorAction SilentlyContinue } }; Write-Host "[2/6] 메모리 하이브 스냅샷(reg save HKCU)..." -ForegroundColor Cyan; Remove-Item $TempDump -Force -ErrorAction SilentlyContinue; reg.exe save HKCU "$TempDump" /y | Out-Null; Write-Host "[3/6] NTUSER.DAT 안전 치환..." -ForegroundColor Cyan; if (Test-Path $TempDump) { attrib -h -s -r "$DefaultPath\\NTUSER.DAT" 2>$null; Copy-Item $TempDump "$DefaultPath\\NTUSER.DAT" -Force; attrib +h +s "$DefaultPath\\NTUSER.DAT"; Remove-Item $TempDump -Force -ErrorAction SilentlyContinue }; Write-Host "[4/6] 테마/바탕화면 동기화..." -ForegroundColor Cyan; if (Test-Path "$env:USERPROFILE\\AppData\\Roaming\\Microsoft\\Windows\\Themes") { robocopy "$env:USERPROFILE\\AppData\\Roaming\\Microsoft\\Windows\\Themes" "$DefaultPath\\AppData\\Roaming\\Microsoft\\Windows\\Themes" /E /ZB /R:1 /W:1 | Out-Null }; Write-Host "[5/6] 신규 계정 상속 ACL 권한 부여..." -ForegroundColor Cyan; icacls "$DefaultPath" /grant "Everyone:(OI)(CI)F" /grant "BUILTIN\\Users:(OI)(CI)RX" /inheritance:e /T /C /Q | Out-Null; icacls "$DefaultPath\\NTUSER.DAT" /grant "Everyone:F" /grant "BUILTIN\\Users:R" /inheritance:e /C /Q | Out-Null; Write-Host "[6/6] 기본 프로필(Default) 복제 완료!" -ForegroundColor Green`,
      cmd: `powershell -Command "reg.exe save HKCU %TEMP%\\ahbiyout_ntuser_snapshot.dat /y & attrib -h -s -r C:\\Users\\Default\\NTUSER.DAT & copy /y %TEMP%\\ahbiyout_ntuser_snapshot.dat C:\\Users\\Default\\NTUSER.DAT & attrib +h +s C:\\Users\\Default\\NTUSER.DAT & icacls C:\\Users\\Default /grant Everyone:(OI)(CI)F /grant Users:(OI)(CI)RX /inheritance:e /T /Q"`
    },
    winpeReady: false
  }
];

const TOTAL_COUNT = PURIFY_MODULES.length;

interface Scenario {
    id: string;
    label: { ko: string; en: string };
    color: string;
    targets: string[];
    icon: keyof typeof SYSTEM_ICONS;
    expect: string;
}

const SCENARIOS: Scenario[] = [
    { id: 'extreme', icon: 'Bolt', label: { ko: '초극한 용량 확보 (모든 모듈)', en: 'Extreme Space Recovery' }, color: 'rose', targets: ['-'], expect: '10GB ~ 50GB+' },
    { id: 'safe', icon: 'Shield', label: { ko: '안전한 일상 정화 (추천)', en: 'Daily Safe Cleanup' }, color: 'emerald', targets: ['u-7', 'u-9', 'u-10', 's-2', 's-8', 'a-1', 'a-2', 'a-7'], expect: '2GB ~ 5GB' },
    { id: 'system', icon: 'Monitor', label: { ko: '윈도우 시스템 심층 정화', en: 'System Core Purge' }, color: 'blue', targets: ['u-1', 'u-2', 'u-5', 'u-6', 's-'], expect: '10GB ~ 20GB' },
    { id: 'apps', icon: 'FolderOpen', label: { ko: '앱/브라우저 데이터 다이어트', en: 'App Data Diet' }, color: 'amber', targets: ['a-', 'u-8'], expect: '5GB ~ 15GB' }
];

interface WinPurifyModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
  runSystemAction: (action: string, payload?: any, description?: string, silence?: boolean, isHighRisk?: boolean) => Promise<{ success: boolean; output?: string; error?: string }>;
  hasPowerShell?: boolean;
  targetDrive: string;
  onProgress?: (progress: number) => void;
}

const WinPurifyModal: React.FC<WinPurifyModalProps> = ({ 
  isOpen, 
  lang, 
  onClose, 
  runSystemAction, 
  hasPowerShell,
  targetDrive,
  onProgress
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [selectedModules, setSelectedModules] = useState<Set<string>>(new Set());
  const [isExecuting, setIsExecuting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [moduleStatuses, setModuleStatuses] = useState<Record<string, ModuleStatus>>({});
  const [logs, setLogs] = useState<string[]>([]);
  const logEndRef = useRef<HTMLDivElement>(null);
  
  const currentSessionIdRef = useRef<number>(0);
  const t = I18N[lang];

  useEffect(() => {
    if (isExecuting) {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, isExecuting]);

  const categories = useMemo(() => ['ALL', 'Ultra', 'System', 'AppWeb', 'Special'], []);
  const drives = ['C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
  
  const filteredModules = useMemo(() => {
    if (activeCategory === 'ALL') return PURIFY_MODULES;
    return PURIFY_MODULES.filter(m => m.category === activeCategory);
  }, [activeCategory]);

  const handleScenarioSelect = (scenario: Scenario) => {
      const next = new Set<string>();
      if (scenario.targets.includes('-')) {
          PURIFY_MODULES.forEach(m => next.add(m.id));
      } else {
          PURIFY_MODULES.forEach(m => { 
            if (scenario.targets.some(target => m.id.startsWith(target))) next.add(m.id); 
          });
      }
      setSelectedModules(next);
  };

  const handleRunPurify = async () => {
    if (selectedModules.size === 0) return;
    setIsExecuting(true);
    const sessionId = ++currentSessionIdRef.current;
    const modulesToRun = PURIFY_MODULES.filter(m => selectedModules.has(m.id));
    setModuleStatuses({});
    setLogs([`[INFO] Starting Storage Purification Sequence: ${modulesToRun.length} modules selected.`]);
    setProgress(0);
    if (onProgress) onProgress(0);

    await runSystemAction('clean-run-raw', { cmd: {
      ps: `Write-Host "--- WinPurify Pro v9.0 Storage Master: ${modulesToRun.length} Modules ---" -ForegroundColor Cyan`,
      cmd: `echo --- WinPurify Pro v9.0 Storage Master: ${modulesToRun.length} Modules ---`
    } }, "STORAGE_MASTER_START");

    let completedCount = 0;
    for (const m of modulesToRun) {
      if (sessionId !== currentSessionIdRef.current) break;
      setModuleStatuses(prev => ({ ...prev, [m.id]: 'loading' }));
      const moduleName = lang === 'KO' ? m.name.ko : m.name.en;
      setLogs(prev => [...prev, `[RUNNING] ${moduleName}...`]);
      
      let cmdToRun: SystemCommand;
      const baseCmd = typeof m.cmd === 'string' ? { ps: m.cmd, cmd: m.cmd } : m.cmd;

      cmdToRun = {
        ps: `$ErrorActionPreference = 'SilentlyContinue'; ${baseCmd.ps}`,
        cmd: baseCmd.cmd
      };
      
      const result = await runSystemAction('clean-run-raw', { cmd: cmdToRun }, `STORAGE_MODULE: ${moduleName}`);
      setModuleStatuses(prev => ({ ...prev, [m.id]: result.success ? 'success' : 'error' }));
      
      const logEntries = [];
      logEntries.push(result.success ? `[SUCCESS] ${moduleName} completed.` : `[ERROR] ${moduleName} failed.`);
      if (result.output) logEntries.push(`[OUTPUT]\n${result.output.trim()}`);
      if (result.error) logEntries.push(`[ERROR_DETAILS]\n${result.error.trim()}`);
      
      setLogs(prev => [...prev, ...logEntries]);
      
      completedCount++;
      const currentProgress = Math.round((completedCount / modulesToRun.length) * 100);
      setProgress(currentProgress);
      if (onProgress) onProgress(currentProgress);
    }

    if (sessionId === currentSessionIdRef.current) {
      setIsExecuting(false);
      setLogs(prev => [...prev, `[DONE] Storage purification sequence finished.`]);
      setProgress(100);
      if (onProgress) onProgress(100);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="flex flex-col h-full bg-slate-900 overflow-hidden">
        <div className="px-6 py-2 border-b border-white/5 flex items-center justify-between bg-gradient-to-r from-rose-900/20 to-transparent shrink-0">
          <div className="flex items-center gap-4">
            <div className="p-2 bg-rose-600 rounded-xl shadow-xl shadow-rose-600/20 shrink-0"><SYSTEM_ICONS.Clean className="w-5 h-5 text-white" /></div>
            <div>
              <div className="flex items-center gap-2 mb-0.5">
                <h2 className="text-base font-black text-white uppercase tracking-tighter leading-none">WinPurify Pro Storage Master v9.0</h2>
                <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded text-[8px] font-black text-emerald-400 uppercase tracking-tighter">SAFE MODE</span>
              </div>
              <p className="text-[10px] text-slate-500 uppercase font-mono tracking-[0.2em] mt-0.5 italic">CAPACITY OPTIMIZATION ENGINE ({TOTAL_COUNT} TARGETS)</p>
            </div>
          </div>
          <div className="flex items-center gap-4">

            <button onClick={onClose} disabled={isExecuting} className="p-3 hover:bg-white/5 rounded-full text-slate-500 hover:text-white transition-all shrink-0"><SYSTEM_ICONS.Close className="w-7 h-7" /></button>
          </div>
        </div>

        <div className="px-6 py-2 bg-black/40 border-b border-white/5 grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0">
            {SCENARIOS.map(sc => (
                <button 
                  key={sc.id} 
                  onClick={() => handleScenarioSelect(sc)}
                  className={`p-2 rounded-2xl border transition-all text-left flex flex-col gap-1 group ${selectedModules.size > 0 && sc.id === 'extreme' && selectedModules.size === TOTAL_COUNT ? `bg-${sc.color}-600/20 border-${sc.color}-500/50 shadow-lg` : 'bg-white/5 border-white/5 hover:bg-white/10'}`}
                >
                    <div className="flex items-center justify-between">
                        <div className={`p-1 rounded-lg bg-${sc.color}-600/20 text-${sc.color}-400 group-hover:scale-110 transition-transform`}>
                            {React.createElement(SYSTEM_ICONS[sc.icon], { className: 'w-3 h-3' })}
                        </div>
                        <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Expect: {sc.expect}</span>
                    </div>
                    <span className="text-[11px] font-black text-white uppercase tracking-tighter leading-tight">{lang === 'KO' ? sc.label.ko : sc.label.en}</span>
                </button>
            ))}
        </div>

        <div className="flex flex-1 min-h-0 overflow-hidden relative">
          <div className="w-60 bg-black/40 border-r border-white/5 flex flex-col shrink-0">
            <div className="p-5 border-b border-white/5 bg-white/5 shrink-0"><span className="text-[12px] font-black text-slate-500 uppercase tracking-widest">FILTER BY IMPACT</span></div>
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar-compact py-3">
              {categories.map(cat => (
                <button key={cat} onClick={() => setActiveCategory(cat)} className={`w-full px-7 py-5 text-left text-[13px] font-black uppercase tracking-widest transition-all relative flex items-center justify-between group ${activeCategory === cat ? 'bg-rose-600 text-white shadow-xl' : 'text-slate-500 hover:bg-white/5'}`}>
                  <span>{cat === 'ALL' ? (lang === 'KO' ? '전체목록' : 'Full List') : cat === 'Special' ? (lang === 'KO' ? '특수 기능 (Special)' : 'Special') : cat}</span>
                  {activeCategory === cat && <div className="absolute right-0 top-0 bottom-0 w-1.5 bg-white/30"></div>}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 flex flex-col min-h-0 bg-black/20">
            <div className="flex-1 min-h-0 overflow-y-auto p-6 flex flex-col gap-[5px] custom-scrollbar pr-4">
              {filteredModules.map((m) => {
                const isSelected = selectedModules.has(m.id);
                const status = moduleStatuses[m.id] || 'pending';
                return (
                  <button key={m.id} disabled={isExecuting} onClick={() => {
                    const next = new Set(selectedModules);
                    if (next.has(m.id)) next.delete(m.id);
                    else next.add(m.id);
                    setSelectedModules(next);
                  }}
                    className={`flex items-center gap-4 px-4 py-[5px] w-full rounded-xl border transition-all text-left group relative overflow-hidden shrink-0 ${status === 'loading' ? 'bg-rose-600/20 border-rose-400 shadow-[0_0_15px_rgba(225,29,72,0.2)]' : status === 'success' ? 'bg-emerald-600/10 border-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.1)]' : isSelected ? 'bg-rose-600/10 border-rose-500 shadow-xl' : 'bg-white/5 border-white/5 hover:border-white/20'}`}>
                    
                    {/* Checkbox */}
                    <div className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-all overflow-hidden ${status === 'loading' ? 'border-rose-400 border-t-transparent animate-spin rounded-full' : status === 'success' ? 'bg-emerald-500 border-emerald-500' : isSelected ? 'bg-rose-600 border-rose-600' : 'border-slate-700'}`}>
                      {(status === 'success' || isSelected) && status !== 'loading' && <SYSTEM_ICONS.Success className="w-2.5 h-2.5 text-white" />}
                    </div>
                    
                    <div className="flex-1 min-w-0 flex flex-col justify-center py-0.5">
                      <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 truncate">
                            <span className={`text-[13px] font-bold tracking-tight truncate ${isSelected ? 'text-white' : 'text-slate-300 group-hover:text-white'}`}>{lang === 'KO' ? m.name.ko : m.name.en}</span>
                          </div>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded uppercase shrink-0 font-mono tracking-tighter leading-none flex items-center ${isSelected ? 'bg-rose-600/30 text-rose-400' : 'bg-black/40 text-slate-500'}`}>{m.impact}</span>
                      </div>
                      
                      <div className="flex items-center gap-3 mt-0.5">
                        <p className="text-[11px] font-medium text-slate-500 truncate flex-1">{lang === 'KO' ? m.desc.ko : m.desc.en}</p>
                        <span className="text-[9px] font-mono text-slate-700 truncate uppercase tracking-tighter opacity-40 max-w-[120px] shrink-0">
                          {typeof m.cmd === 'string' ? m.cmd : m.cmd.ps}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Execution Log */}
            {isExecuting && (
              <div className="h-48 bg-black/90 border-t border-white/10 p-4 font-mono text-[10px] overflow-y-auto custom-scrollbar z-20 flex flex-col shrink-0">
                <div className="flex items-center justify-between mb-2 pb-2 border-b border-white/5 shrink-0">
                  <div className="flex items-center gap-3">
                    <span className="text-rose-400 font-black uppercase tracking-widest">Real-time Execution Log</span>
                    <span className="text-slate-500 animate-pulse">SYSTEM_ACTIVE</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-white font-bold">{progress}%</span>
                    <div className="w-32 h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-rose-500 transition-all duration-300" style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                  {logs.map((log, i) => (
                    <div key={i} className={`mb-1 whitespace-pre-wrap ${log.startsWith('[SUCCESS]') ? 'text-emerald-400' : log.startsWith('[ERROR]') ? 'text-rose-500' : log.startsWith('[OUTPUT]') ? 'text-slate-300' : log.startsWith('[ERROR_DETAILS]') ? 'text-rose-400' : 'text-slate-400'}`}>
                      {log}
                    </div>
                  ))}
                  <div ref={logEndRef} />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-2 bg-black/60 border-t border-white/5 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-4">
            <div className="p-2 bg-emerald-500/10 rounded-xl shrink-0"><SYSTEM_ICONS.Shield className="w-5 h-5 text-emerald-500" /></div>
            <div>
              <p className="text-[12px] text-slate-300 font-black uppercase tracking-widest leading-none">{isExecuting ? 'Storage Purification in Progress...' : (lang === 'KO' ? `${selectedModules.size}개 용량 확보 모듈 선택됨` : `${selectedModules.size} Targets Selected`)}</p>
              <p className="text-[10px] text-slate-600 font-bold italic mt-0.5 leading-none uppercase tracking-tight opacity-60">High-impact physical storage reclamation active.</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setSelectedModules(new Set())} 
              disabled={selectedModules.size === 0 || isExecuting} 
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-[10px] font-black uppercase rounded-xl transition-all active:scale-95"
            >
              {lang === 'KO' ? '선택 해제' : 'Deselect All'}
            </button>
            <button onClick={handleRunPurify} disabled={selectedModules.size === 0 || isExecuting} className="px-6 py-2 bg-rose-600 hover:bg-rose-500 disabled:bg-slate-800 text-white text-[10px] font-black uppercase rounded-xl shadow-2xl shadow-rose-600/30 flex items-center gap-3 transition-all active:scale-95 group overflow-hidden relative">
              <SYSTEM_ICONS.Clean className={`w-4 h-4 ${isExecuting ? 'animate-spin' : ''}`} /> 
              {isExecuting ? 'PURIFYING STORAGE...' : (lang === 'KO' ? '선택한 용량 확보 시퀀스 실행' : 'RUN STORAGE RECLAMATION')}
            </button>
          </div>
        </div>
    </div>
  );
};

export default WinPurifyModal;
