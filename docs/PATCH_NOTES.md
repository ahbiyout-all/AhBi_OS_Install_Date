# 🛠 AhBi_OS_Install_Date v1.0.5 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.0.5 (Real Registry Bridge & Post-Write Verification Fix)
- **배포일**: 2026년 11월 28일
- **구분**: 패치 (PATCH)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. 실제 Windows 레지스트리 브리지 연동 누락 수정 (`src/App.tsx`)
- `App.tsx`의 `runSystemAction`이 웹 미리보기용 `safeStorage` 분기에서 가로채여 Electron/Tauri 데스크톱 환경에서도 실제 HKLM 레지스트리 브리지(`systemApi.executeSystemAction`)를 호출하지 않던 치명적 버그를 수정했습니다.
- 쓰기 직후 `get-os-install-date` 재조회 결과와 사용자가 요청한 목표 일시를 직접 비교(±2초 허용)해, 레지스트리가 실제로 일치하지 않으면 `VERIFIED` 대신 실패(`failed`) 상태를 표시하도록 검증 로직을 강화했습니다.

### 2. 2038년 이후 DWORD 오버플로우 방지 및 PowerShell 오류 판정 교정
- `main.js`와 `src/services/systemApi.ts`의 `InstallDate`(`REG_DWORD`) 쓰기/읽기 스크립트에 `BitConverter` 기반 무부호 32비트(`uint32`) 변환을 적용해 2038년 이후 날짜에서도 오버플로우가 발생하지 않도록 보완했습니다.
- `main.js`와 `src-tauri/src/lib.rs`의 PowerShell 종료 판정식을 `||`에서 `&&`(`exit code == 0 && !::ERROR::`)로 수정해 레지스트리 쓰기·검증 불일치 시 정확히 실패로 보고되도록 개선했습니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json` (`v1.0.5`)
- `public/config.json` (`v1.0.5`)
- `public/module-manifest.json` (`v1.0.5`)
- `src-tauri/tauri.conf.json` & `src-tauri/Cargo.toml` (`v1.0.5`)
- `installer.nsh`, `install.bat`, `build*.bat`, `github_*.bat` (`v1.0.5`)
- `docs/PATCH_NOTES.md` (`v1.0.5`)

---

# 🛠 AhBi_OS_Install_Date v1.0.4 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.0.4 (Legacy Code & Unused Assets Cleanup)
- **배포일**: 2026년 11월 28일
- **구분**: 패치 (PATCH)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. 미사용 레거시 프론트엔드 모듈 및 컴포넌트 일괄 삭제
- 단일 기능(`OS 설치 날짜 및 시간 변경 & 즉시 검증`)에 불필요한 구형 다중 탭·컴포넌트·스토어·훅·유틸리티(`src/tabs/`, `src/components/`, `src/store/`, `src/hooks/`, `src/constants/`, `src/lib/`, `src/types/`, `src/constants.tsx`, `src/data.ts`, `src/i18n.ts`, `src/themes.ts` 등)를 전부 제거했습니다.

### 2. 불필요한 이미지·스크래치 에셋 및 미사용 서비스 정리
- 루트 및 `public/`·`src/` 내 미사용 구형 이미지와 임시 파일(`AhBiYout_Helper_icon.png`, `AhBiYout_Helper_logo.png`, `public/logo.png`, `public/assets/`, `src/assets/`)을 삭제했습니다.
- 미사용 서비스(`diskService.ts`, `sensorService.ts`, `powerShellCommands.ts`, `mockDataStore.ts`, `gitHubUpdaterService.ts` 등 9종)를 정리하고 `src/services/systemApi.ts`, `src/types.ts`, `vite.config.ts`, `scripts/sync_version.js`를 경량화했습니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json` (`v1.0.4`)
- `public/config.json` (`v1.0.4`)
- `public/module-manifest.json` (`v1.0.4`)
- `src-tauri/tauri.conf.json` & `src-tauri/Cargo.toml` (`v1.0.4`)
- `installer.nsh`, `install.bat`, `build*.bat`, `github_*.bat` (`v1.0.4`)
- `docs/PATCH_NOTES.md` (`v1.0.4`)

---

# 🛠 AhBi_OS_Install_Date v1.0.3 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.0.3 (Automated Build Scripts & Pipeline Audit)
- **배포일**: 2026년 11월 28일
- **구분**: 패치 (PATCH)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. 자동 빌드 스크립트 아티팩트 및 실행 파일명 일괄 정렬 (`AhBi_OS_Install_Date`)
- `build.bat`, `build_release.bat`, `build_installer.bat`, `build_modules.bat/.ps1`, `build_tauri_modules.bat/.ps1`, `build.ps1`, `build-config-allinone.json`, `src-tauri/Cargo.toml`, `installer.nsh`, `install.bat` 내 잔존하던 구형 실행 파일명(`AhBiYout-Helper.exe`, `AhBiYout_AllInOne.exe` 등)을 `AhBi_OS_Install_Date.exe`, `AhBi_OS_Install_Date-Setup-*.exe`, `AhBi_OS_Install_Date-Portable-*.exe`로 일괄 통합했습니다.

### 2. C++ 네이티브 사이드카(`ahbiyout_core.exe`) 링커 및 소스 목록 보완
- COM GUID(`IID_IPersistFile`, `IID_IShellLinkW`) 심볼 누락으로 인한 링크 실패를 방지하기 위해 `package.json` (`compile:sidecar`), `.github/workflows/release.yml`, `build.bat`, `build_release.bat`, `build.ps1`, `build_tauri_modules.ps1`에 `Uuid.lib`(MSVC) / `-luuid`(GCC/Clang) 링커 라이브러리를 추가했습니다.
- `build_tauri_modules.ps1`에서 누락되었던 `src/native/*.cpp` 18개 네이티브 모듈 전체를 컴파일 대상에 포함했습니다.

### 3. 기본 포트(`3000`) 및 SSoT 버전 동기화 파이프라인 정비
- `build.bat`, `build_web.bat`, `build.ps1`, `.github/workflows/release.yml`의 기본 `VITE_PORT`를 표준 `3000`으로 통일했습니다.
- `scripts/sync_version.js`에서 삭제된 구형 파일 대상을 제거하고 `public/module-manifest.json`, `src-tauri/Cargo.toml`, `install.bat`, `build_installer.bat`를 SSoT 동기화 대상에 추가했습니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json` (`v1.0.3`)
- `public/config.json` (`v1.0.3`)
- `public/module-manifest.json` (`v1.0.3`)
- `src-tauri/tauri.conf.json` & `src-tauri/Cargo.toml` (`v1.0.3`)
- `src/services/gitHubUpdaterService.ts` (`v1.0.3`)
- `installer.nsh`, `install.bat`, `build*.bat`, `github_*.bat` (`v1.0.3`)
- `docs/PATCH_NOTES.md` (`v1.0.3`)

---

# 🛠 AhBi_OS_Install_Date v1.0.2 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.0.2 (GitHub Repository Migration & Pipeline Sync)
- **배포일**: 2026년 11월 28일
- **구분**: 패치 (PATCH)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. 신규 공식 GitHub 저장소 연동 (`https://github.com/ahbiyout-all/AhBi_OS_Install_Date`)
- 신규 개설된 공식 GitHub 저장소(`ahbiyout-all/AhBi_OS_Install_Date`)에 맞춰 프로젝트 전체 저장소 URL 및 원격 푸시 파이프라인을 일괄 전환했습니다.
- **업데이트 대상**:
  - `src/services/gitHubUpdaterService.ts` & `GitHubUpdateModal.tsx` (릴리즈/업데이트 조회 API 경로 전환)
  - `github_sync.bat`, `github_release.bat`, `prepare_github_core.bat`, `repair_dependency_sync.bat` (원격 `origin` 자동 설정 및 태그 푸시 연동)
  - `.github/workflows/release.yml` (릴리즈 아티팩트 및 릴리즈명 `AhBi_OS_Install_Date` 동기화)
  - `package.json`, `public/config.json`, `public/module-manifest.json`, `src-tauri/tauri.conf.json`, `README.md`, `.gitignore`

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json` (`v1.0.2`)
- `public/config.json` (`v1.0.2`)
- `public/module-manifest.json` (`v1.0.2`)
- `src-tauri/tauri.conf.json` (`v1.0.2`)
- `src/services/gitHubUpdaterService.ts` (`v1.0.2`)
- `docs/PATCH_NOTES.md` (`v1.0.2`)

---

# 🛠 AhBi_OS_Install_Date v1.0.1 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.0.1 (App Name Rebranding: AhBi_OS_Install_Date)
- **배포일**: 2026년 11월 27일
- **구분**: 패치 (PATCH)

## 🔍 핵심 변경 사항 (Key Changes)
### 1. 공식 앱 이름 개편 (`AhBi_OS_Install_Date`)
- 공식 애플리케이션 명칭 및 실행 파일 명칭을 **`AhBi_OS_Install_Date`**로 전면 개편했습니다.
