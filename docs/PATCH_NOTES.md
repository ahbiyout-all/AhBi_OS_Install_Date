# 🛠 AhBi_OS_Install_Date v1.4.0 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.4.0 (Dedicated Inno Setup 6 Unpacked Installer, Silent Firewall Rules, Unattended Setup & Self-Update)
- **배포일**: 2026년 11월 29일
- **구분**: 마이너 (MINOR)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. 고유 AppID 기반 전용 Inno Setup 6 스크립트 및 폴더 풀림(Unpacked Multi-File) 설치 (`installer/AhBi_OS_Install_Date.iss`, `installer/Korean.isl`, `installer/LICENSE_KO.txt`, `installer/LICENSE_EN.txt`, `package.json`)
- **고유 `AppId` 및 표준 설치 디렉터리 구성**:
  - 고정 GUID `AppId={{8F4A2C9E-3B17-4D6A-9E52-1C7B8A4F3012}` 및 `{app}\bin`, `{app}\Logs`, `{app}\Backups` 폴더 구조를 보장하는 전용 Inno Setup 6 스크립트(`installer/AhBi_OS_Install_Date.iss`)를 신설했습니다.
  - English GitHub Actions Runner 환경에서도 한국어 UI가 깨지지 않도록 Inno Setup 6 `Default.isl` 기반 한국어 오버레이(`installer/Korean.isl`)와 UTF-8 BOM 인코딩을 적용했습니다.
- **언팩 설치 파일 점검 및 불필요한 문서·중복 포터블 파일 완전 제거** (`package.json`, `build_installer.bat`, `build_release.bat`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`):
  - 기존 `package.json`의 `extraFiles`에 포함되어 설치 폴더와 인스톨러 용량을 약 85 MB 이상 불리던 중복 포터블 폴더(`modules/`)를 제거하고, `bin\ahbiyout_core.exe`만 선별 복사하도록 정비했습니다.
  - `LICENSE.electron.txt`, `LICENSES.chromium.html`, `*.md`, `*.txt`, `*.log`, `*.pdb`, `*Portable*` 등 불필요한 문서·포터블 파일을 패키징 및 `.iss` `[Files]` 단계에서 엄격히 제외하고, CI/Release 워크플로에 자동 감사(`Audit Unpacked Files`) 단계를 추가했습니다.

### 2. 엄격한 설치 순서, Windows 프로그램 추가/제거 정식 등록 및 무인 설치 지원 (`installer/AhBi_OS_Install_Date.iss`, `install.bat`)
- **표준 설치 진행 순서 구현**:
  1. 기존 실행 중인 앱 강제 종료 (`AhBi_OS_Install_Date.exe`, `AhBi_OS_Install_Date-Lite.exe`, `ahbiyout_core.exe`)
  2. 기존 설치 버전(Inno Setup GUID 및 구형 NSIS/수동 등록 항목) 탐지 시 무인 자동 제거
  3. 한국어 / 영어 선택 및 사용권 계약(라이선스) 동의 (`LICENSE_KO.txt` / `LICENSE_EN.txt`)
  4. 폴더 풀림(Unpacked Multi-File) 개별 파일 설치 및 Windows **프로그램 추가/제거** 공식 등록
  5. **바탕화면 바로가기** 체크박스(기본 선택) 제공
  6. 설치 완료 후 앱 실행(`skipifsilent` 적용으로 무인 설치 시 자동 건너뛰기)
- **무인 설치(Unattended / Silent) 지원**:
  - `/SILENT`, `/VERYSILENT`, `/SUPPRESSMSGBOXES`, `/NORESTART`, `/DIR="경로"`, `/TASKS="desktopicon"`, `/LANG=korean|english` 표준 Inno Setup 무인 설치 옵션을 모두 지원합니다.

### 3. 설치 단계 Windows 방화벽 규칙 사전 자동 등록 (기본 이름 + 버전 이름 동시 등록) (`installer/AhBi_OS_Install_Date.iss`, `install.bat`)
- **모든 필수 실행 파일의 방화벽 규칙 조용한 사전 등록(`ssPostInstall`)**:
  - 앱 본체(`{app}\AhBi_OS_Install_Date.exe`)와 C++ 네이티브 사이드카(`{app}\bin\ahbiyout_core.exe`) 모두에 대해 인바운드·아웃바운드 허용 규칙을 `netsh.exe`로 조용히 등록합니다.
  - 기본 앱 이름(`AhBi_OS_Install_Date`, `AhBi_OS_Install_Date Core (ahbiyout_core)`)과 버전 정보가 포함된 이름(`AhBi_OS_Install_Date v1.4.0`, `AhBi_OS_Install_Date Core (ahbiyout_core) v1.4.0`)을 **함께** 등록하며, 프로그램 제거(`usUninstall`) 시 등록된 방화벽 규칙도 깔끔하게 정리합니다.

### 4. 사용자 확인 후 전 에디션 셀프 업데이트 구조 확장 (`main.js`, `src/services/systemApi.ts`, `src/services/gitHubUpdaterService.ts`, `src/components/GitHubUpdateModal.tsx`)
- **설치형(`Setup`) · 포터블(`Portable`) · 라이트(`Lite`) 통합 셀프 업데이트**:
  - 기존 포터블/라이트 셀프 교체 업데이트에 더해, Inno Setup으로 설치된 환경에서도 사용자가 업데이트 알림에서 승인을 누르면 최신 `AhBi_OS_Install_Date-Setup-*.exe`를 내려받아 PE 헤더 검증 후 `/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP- /DIR="..."` 무인 업그레이드 및 자동 재실행을 수행합니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json`, `package-lock.json`, `public/config.json`, `public/module-manifest.json`, `src/services/gitHubUpdaterService.ts`, `src/services/ahbiyout_core.rc`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `installer/AhBi_OS_Install_Date.iss`, `installer.nsh`, `install.bat`, `build*.bat`, `github_sync.bat`, `docs/PATCH_NOTES.md`, `docs/GOOGLE_BLOGGER_POST.md`, `docs/GITHUB_GUIDE.md` (`v1.4.0`)

---

# 🛠 AhBi_OS_Install_Date v1.3.0 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.3.0 (Lightweight Lite Edition — Compact Single-File Tauri WebView2 Binary)
- **배포일**: 2026년 11월 29일
- **구분**: 마이너 (MINOR)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. 초경량 라이트 에디션(`AhBi_OS_Install_Date-Lite`) 추가 생성 (`src-tauri/`, `build_lite.bat`, `package.json`)
- **95% 이상 용량 절감된 Windows 단일 실행 파일 추가**:
  - 기존 Chromium 내장 Electron 버전(`Setup` / `Portable`)과 별도로, Windows 기본 Edge WebView2 및 Rust 기반 Tauri v2 백엔드(`opt-level = "z"`, `lto = true`, `strip = true`, `panic = "abort"`)로 빌드되는 **초경량 단일 실행 파일(`AhBi_OS_Install_Date-Lite-v1.3.0.exe`, 약 4~6 MB)** 을 추가했습니다.
  - `src-tauri/capabilities/default.json` 권한 프로파일을 추가하고, 창 크기를 한 화면 최적화 규격(`1024×768`, 최소 `800×600`, 화면 중앙 정렬)에 맞췄으며, `whoami /groups` 무결성 SID 보조 판별과 최신 C++ 사이드카(`ahbiyout_core.exe`) 자동 동기화를 적용했습니다.
- **로컬 빌드 및 GitHub Actions·릴리즈 파이프라인 통합** (`build_lite.bat`, `build.bat`, `build_all.bat`, `build_release.bat`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`):
  - `npm run build:lite` 및 `build_lite.bat` 단독 빌드를 신설하고, `build.bat` `[6]`번 메뉴 및 `build_all.bat` / `build_release.bat`에 라이트 에디션 빌드를 편입했습니다.
  - GitHub Actions CI 및 Release 워크플로가 `AhBi_OS_Install_Date-Lite-v1.3.0.exe`를 자동 컴파일해 SHA-256 체크섬·파일 크기 비교 리포트와 함께 GitHub Release에 함께 게시합니다.

### 2. 라이트 에디션 전용 셀프 교체 자동 업데이트 분기 (`src/services/gitHubUpdaterService.ts`, `src/components/GitHubUpdateModal.tsx`, `src/App.tsx`)
- **에디션별 자산 자동 매칭**: 라이트(`Tauri`) 런타임에서 실행 시 GitHub Releases의 `Lite` 바이너리(`AhBi_OS_Install_Date-Lite-*.exe`)를 우선 선택해 가벼운 용량 그대로 셀프 교체 업데이트를 수행하며, 기존 Electron 포터블은 `Portable` 자산을 유지합니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json`, `package-lock.json`, `public/config.json`, `public/module-manifest.json`, `src/services/gitHubUpdaterService.ts`, `src/services/ahbiyout_core.rc`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `installer.nsh`, `install.bat`, `build*.bat`, `github_sync.bat`, `docs/PATCH_NOTES.md`, `docs/GOOGLE_BLOGGER_POST.md`, `docs/GITHUB_GUIDE.md` (`v1.3.0`)

---

# 🛠 AhBi_OS_Install_Date v1.2.3 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.2.3 (Single-Screen Vertical Layout Compaction & Frost Ice Light Contrast Polish)
- **배포일**: 2026년 11월 29일
- **구분**: 패치 (PATCH)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. 한 화면 수용을 위한 세로 간격 최적화 및 2열 레이아웃 재구성 (`src/App.tsx`, `src/components/AdminPrivilegeChecker.tsx`, `src/index.css`)
- **루트 스케일 정상화 및 스크롤 안전성 확보** (`src/index.css`):
  - 전역 `html { font-size: 120%; }`로 인해 모든 여백과 텍스트가 20% 과대 확대되던 현상을 `100%` 표준 배율로 복원하고, `body` 세로 축을 `overflow-y: auto`로 전환해 최소 창 크기(`800×600`)에서도 UI 잘림이 없도록 개선했습니다.
- **콘솔·프리셋·프리뷰 공간 압축 배치** (`src/App.tsx`, `src/components/AdminPrivilegeChecker.tsx`):
  - 메인 컨테이너 폭을 `max-w-3xl`로 확장하고 패딩·행 간격을 전반적으로 압축했습니다.
  - 날짜·시간 입력창과 **설정 예정 일시 프리뷰**를 2열(`12-column` 그리드)로 나란히 배치하고, **날짜 프리셋**(`1개월 전`~`1년 전`)과 **시간 프리셋**(`09:00`~`18:00`)을 좌우 1행으로 통합했습니다.
  - 관리자 권한 경고 배너(`AdminPrivilegeChecker`)와 하단 제작자·공식 채널 푸터를 각각 1행 배너 및 3열×2행 컴팩트 패널로 재구성해 기본 창(`1024×768`) 한 화면에 모든 요소가 스크롤 없이 수용됩니다.
- **라이트 테마(`Frost Ice`) 대비 보완** (`src/App.tsx`, `src/components/AdminPrivilegeChecker.tsx`):
  - 헤더 버튼, 카드 본문, 입력 필드, 프리셋 버튼, 상태 배너 및 하단 푸터 전반에 라이트/다크 테마 분기 색상을 일관되게 적용했습니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json`, `package-lock.json`, `public/config.json`, `public/module-manifest.json`, `src/services/gitHubUpdaterService.ts`, `src/services/ahbiyout_core.rc`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `installer.nsh`, `install.bat`, `build*.bat`, `github_sync.bat`, `docs/PATCH_NOTES.md`, `docs/GOOGLE_BLOGGER_POST.md`, `docs/GITHUB_GUIDE.md` (`v1.2.3`)

---

# 🛠 AhBi_OS_Install_Date v1.2.2 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.2.2 (MSVC C++ Sidecar Build Fix, Electron-Builder Cache Hardening & Node 24 Actions Migration)
- **배포일**: 2026년 11월 28일
- **구분**: 패치 (PATCH)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. Windows MSVC C++ 사이드카 및 네이티브 리소스 컴파일 오류 수정
- **매크로/타입 충돌 및 헤더 누락 해결** (`src/native/AhBiAccountSam.cpp`, `src/native/AhBiTimerOpt.h`, `src/native/AhBiMemPurge.cpp`, `src/native/AhBiFileUnlock.cpp`, `src/native/AhBiCpuTopology.cpp`, `src/native/AhBiNetFast.cpp`, `src/native/AhBiDiskRaw.cpp`, `src/native/AhBiShareAcl.cpp`, `src/native/AhBiVssLite.cpp`, `src/services/ahbiyout-core.cpp`):
  - `<windows.h>`의 `min`/`max` 매크로 충돌을 방지하기 위해 `NOMINMAX` 및 `(std::min)` 괄호 처리를 적용했습니다.
  - `<windows.h>`만 포함할 때 발생하던 `NTSTATUS` 미정의 오류를 보완하고, 표준 C/C++ 헤더(`<cstdio>`, `<cstdlib>`, `<cstring>`, `<cwchar>`, `<cwctype>`) 포함을 명시화했습니다.
  - `AhBiTimerOpt.cpp`에서 `AhBiTimer_GetStatusJson()`이 동일 비재귀 뮤텍스를 중복 잠그던 자가 데드락 위험을 내부 헬퍼 분리로 해소했습니다.
- **리소스 경로 및 UTF-8 컴파일 플래그 통일** (`src/services/ahbiyout_core.rc`, `package.json`, `build.bat`, `build_cpp.bat`, `build_release.bat`):
  - `.rc` 아이콘 참조 경로를 프로젝트 루트(`../../icon.ico`)에 맞게 교정하고, `rc.exe /c 65001 /i .` 및 `cl.exe /std:c++17 /utf-8` 플래그를 일괄 적용했습니다.

### 2. GitHub Actions Node 24 런타임 마이그레이션, 자동 릴리즈 및 `.exe` 아티팩트 보장
- **Node 20 지원 중단(Deprecation) 경고 제거** (`.github/workflows/ci.yml`, `.github/workflows/release.yml`):
  - `actions/checkout@v5`, `actions/setup-node@v5` (`node-version: 24`), `actions/upload-artifact@v6`, `actions/download-artifact@v8`, `softprops/action-gh-release@v3`로 전면 업그레이드하고, Node 20 기반 `ilammy/msvc-dev-cmd@v1`을 `vswhere.exe` + `vcvarsall.bat x64` 네이티브 PowerShell 설정으로 대체했습니다.
- **릴리즈 자동 생성 및 `.exe` 빌드 산출물 누락 방지** (`package.json`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`):
  - `package.json`의 `win.artifactName` 충돌을 제거하고 `electron-builder` 호출에 `--publish never`를 명시하여 `Setup.exe` / `Portable.exe`가 누락 없이 생성되도록 수정했습니다.
  - `winCodeSign-2.6.0.7z` macOS 심볼릭 링크 예외 처리(`-xr!darwin*`), CI 아티팩트의 Windows `.exe` 단독 포함 보장, 그리고 `main` 브랜치 푸시·`v*` 태그·수동 실행 모두에서 `target_commitish` 기반으로 GitHub Release를 자동 생성·갱신하도록 보완했습니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json`, `package-lock.json`, `public/config.json`, `public/module-manifest.json`, `src/services/gitHubUpdaterService.ts`, `src/services/ahbiyout_core.rc`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `installer.nsh`, `install.bat`, `build*.bat`, `github_sync.bat`, `docs/PATCH_NOTES.md`, `docs/GOOGLE_BLOGGER_POST.md`, `docs/GITHUB_GUIDE.md` (`v1.2.2`)

---

# 🛠 AhBi_OS_Install_Date v1.2.1 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.2.1 (GitHub Actions CI & Release Verification Results Integration)
- **배포일**: 2026년 11월 28일
- **구분**: 패치 (PATCH)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. GitHub Actions CI 검증 워크플로 신설 (`.github/workflows/ci.yml`)
- `main` 브랜치 푸시, Pull Request 및 수동 실행 시 TypeScript 타입 검사(`npm run lint`), Node 스크립트 구문 검증, Vite 프로덕션 번들, MSVC C++ 사이드카(`ahbiyout_core.exe`) 컴파일 및 포터블 스모크 빌드를 자동 수행합니다.
- 빌드 결과 및 SHA-256 해시를 GitHub Actions Step Summary와 아티팩트(`ahbi-web-dist-*`, `ahbi-windows-ci-*`)로 저장합니다.

### 2. GitHub Actions 빌드 결과를 GitHub Release에 자동 반영 (`.github/workflows/release.yml`, `docs/GITHUB_GUIDE.md`)
- `release.yml`을 **검증·빌드(`build-and-verify`) → 릴리즈 게시(`publish-release`)** 2단계 파이프라인으로 고도화했습니다.
- C++ 네이티브 리소스(`ahbiyout_core.rc`) 링크 및 단독 모듈(`modules/AhBi_OS_Install_Date.exe`) 사전 스테이징을 포함하고, 빌드 결과를 `SHA256SUMS.txt` 및 `BUILD_VERIFICATION_REPORT.md`로 생성해 Actions 아티팩트로 업로드한 뒤 최종 GitHub Release 자산과 릴리즈 본문(Actions 실행 링크, 파일 크기, SHA-256 체크섬)에 함께 첨부합니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json`, `package-lock.json`, `public/config.json`, `public/module-manifest.json`, `src/services/gitHubUpdaterService.ts`, `src/services/ahbiyout_core.rc`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `installer.nsh`, `install.bat`, `build*.bat`, `github_sync.bat`, `docs/PATCH_NOTES.md`, `docs/GOOGLE_BLOGGER_POST.md`, `docs/GITHUB_GUIDE.md` (`v1.2.1`)

---

# 🛠 AhBi_OS_Install_Date v1.2.0 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.2.0 (Administrator Privilege Checker & Elevation Banner)
- **배포일**: 2026년 11월 28일
- **구분**: 마이너 (MINOR)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. 관리자 권한(Administrator Privilege) 자동 점검 및 경고 배너 컴포넌트 탑재
- **초기 로드 권한 자동 진단 (`src/components/AdminPrivilegeChecker.tsx`, `src/App.tsx`)**:
  - 앱 실행 시 즉시 현재 프로세스의 관리자 권한 승격 여부를 확인하고, 일반 권한으로 실행 중인 경우 콘솔 상단에 경고 배너를 표시합니다.
  - 배너 내부에서 **관리자 권한으로 재실행(UAC 승격 요청)** 및 **권한 다시 확인** 버튼을 즉시 실행할 수 있으며, 다국어(KO/EN)와 라이트(`Frost Ice`)·다크 테마에 맞춘 고대비 UI를 지원합니다.
- **데스크톱 권한 감지 신뢰도 보강 (`main.js`, `src-tauri/src/lib.rs`)**:
  - Electron 및 Tauri 백엔드의 관리자 권한 판별 시 `net session` 외에도 `whoami /groups` 무결성 수준 SID(`S-1-16-12288`, `S-1-16-16384`) 보조 확인을 추가해 서비스 구성과 무관하게 정확히 감지하도록 개선했습니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json`, `package-lock.json`, `public/config.json`, `public/module-manifest.json`, `src/services/gitHubUpdaterService.ts`, `src/services/ahbiyout_core.rc`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `installer.nsh`, `install.bat`, `build*.bat`, `github_sync.bat`, `docs/PATCH_NOTES.md`, `docs/GOOGLE_BLOGGER_POST.md`, `docs/GITHUB_GUIDE.md` (`v1.2.0`)

---

# 🛠 AhBi_OS_Install_Date v1.1.3 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.1.3 (Full App Name Consistency Audit & Broken Script Reference Fix)
- **배포일**: 2026년 11월 28일
- **구분**: 패치 (PATCH)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. 전체 프로젝트 앱 명칭(`AhBi_OS_Install_Date`) 일괄 정합성 점검 및 구형 표기 교정
- **패키지·네이티브 리소스 정합성 통일** (`package-lock.json`, `src/services/ahbiyout_core.rc`, `scripts/sync_version.js`, `AGENTS.md`):
  - `package-lock.json` 루트 패키지명(`ahbiyout-helper` → `ahbi-os-install-date`) 및 버전(`18.20.0` → `1.1.3`)을 `package.json`과 일치시키고 미사용 `bun.lock`을 삭제했습니다.
  - `src/services/ahbiyout_core.rc`의 레거시 버전(`18.19.4`)을 현재 SemVer 버전에 맞게 통일하고 `sync_version.js` 자동 동기화 대상에 편입했습니다.
- **데스크톱 백엔드·로그·C++ 네이티브 엔진 표기 정비** (`main.js`, `src-tauri/src/lib.rs`, `src/services/ahbiyout-core.cpp`, `src/native/*`, `build_cpp.bat`):
  - `main.js` 및 `src-tauri/src/lib.rs`의 오류 로그 파일명, 문서 로그 폴더(`AhBi_OS_Install_Date_Logs`), 데이터·임시 디렉토리(`AhBi_OS_Install_Date`), 창 제목 fallback을 모두 `AhBi_OS_Install_Date` 기준으로 통일했습니다.
  - C++ 사이드카(`ahbiyout-core.cpp`) 및 `src/native/*.h`, `src/native/*.cpp` 37개 네이티브 모듈의 구형 제품명 주석과 문자열을 `AhBi_OS_Install_Date`로 교정했습니다.

### 2. 빌드·배포 스크립트 잔존 구형 참조 복구 (`build_release.bat`, `build.bat`, `scripts/export_github_core.js`)
- `build_release.bat` 및 `scripts/export_github_core.js`에서 v1.1.2에서 정리된 구형 스크립트(`build_tauri_modules.bat`, `build_modules.bat`)를 참조하던 구문을 `npm run build:allinone` 및 `build_all.bat` 기준으로 복구했습니다.
- `build.bat` 2번 메뉴 안내 문구 및 누락되었던 라벨 분기(`RUN_TAURI_STANDALONE` → `RUN_STANDALONE_TAURI`)를 정상화했습니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json`, `package-lock.json`, `public/config.json`, `public/module-manifest.json`, `src/services/gitHubUpdaterService.ts`, `src/services/ahbiyout_core.rc`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `installer.nsh`, `install.bat`, `build*.bat`, `github_sync.bat`, `docs/PATCH_NOTES.md`, `docs/GOOGLE_BLOGGER_POST.md`, `docs/GITHUB_GUIDE.md` (`v1.1.3`)

---

# 🛠 AhBi_OS_Install_Date v1.1.2 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.1.2 (Redundant Build Scripts Cleanup & Pipeline Optimization)
- **배포일**: 2026년 11월 28일
- **구분**: 패치 (PATCH)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. 불필요한 중복 자동 빌드 스크립트 일괄 정리
- 프로젝트 루트에서 사용되지 않거나 중복되는 구형 빌드 스크립트(`build_modules.bat`, `build_modules.ps1`, `build_tauri_modules.bat`, `build_tauri_modules.ps1`, `build.ps1`, `prepare_github_core.bat`, `repair_dependency_sync.bat`)를 안전하게 삭제했습니다.
- 핵심 빌드 파이프라인인 `build.bat`, `build_all.bat`, `build_installer.bat`, `build_release.bat`, `build_cpp.bat`, `build_web.bat`가 `build-config-allinone.json` 및 `npm run build:allinone` 기반으로 일원화되도록 오케스트레이션을 정비했습니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json`, `public/config.json`, `public/module-manifest.json`, `src/services/gitHubUpdaterService.ts`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `installer.nsh`, `install.bat`, `build*.bat`, `github_*.bat`, `docs/PATCH_NOTES.md`, `docs/GOOGLE_BLOGGER_POST.md`, `docs/GITHUB_GUIDE.md` (`v1.1.2`)

---

# 🛠 AhBi_OS_Install_Date v1.1.1 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.1.1 (Self-Reflection Deep Audit & Stability Fixes)
- **배포일**: 2026년 11월 28일
- **구분**: 패치 (PATCH)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. Electron 데스크톱 창 제어 및 포트 정합성 오류 수정 (`main.js`)
- 커스텀 창 제어 버튼이 없는 UI에서 창 제목 표시줄·닫기/최소화 버튼이 숨겨지던 `titleBarStyle: 'hidden'` 설정을 `autoHideMenuBar: true`로 수정해 기본 창 이동·닫기·최소화 제어를 정상 복구했습니다.
- 개발 모드 기본 fallback 포트를 구형 `28080`에서 표준 `3000`으로 교정하고, 기본 창 제목을 `AhBi_OS_Install_Date`로 통일했습니다.

### 2. 포터블 셀프 교체 안정성 강화 및 Tauri 백엔드 일관성 보완 (`main.js`, `src-tauri/src/lib.rs`)
- Electron/Tauri 포터블 셀프 교체 재시도 횟수를 `25회`에서 `40회`(최대 12초)로 확장해 포터블 래퍼의 파일 잠금 해제 지연 상황에서도 안정적으로 교체되도록 보강했습니다.
- `src-tauri/src/lib.rs`에 교체 실패 시 `.bak` 백업 자동 복구(Rollback) 로직을 추가하고 창 제목을 `AhBi_OS_Install_Date`로 통일했습니다.

### 3. 초기 일시 표시 상태 및 업데이트 알림 시인성 개선 (`src/App.tsx`, `src/components/GitHubUpdateModal.tsx`, `.env.example`)
- 앱 초기 렌더링 시 임시 고정 날짜(`2024-01-15 10:30:00`) 대신 `'Checking...'` 상태를 표시해 실제 레지스트리 조회 완료 전 오인을 방지했습니다.
- 상단 버전 버튼에 신규 릴리즈 대기 상태 표시등(인디케이터)을 추가하고, 웹/개발 환경 실행 시 업데이트 모달 내 안내 문구를 명확화했습니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json`, `public/config.json`, `public/module-manifest.json`, `src/services/gitHubUpdaterService.ts`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `installer.nsh`, `install.bat`, `build*.bat`, `github_*.bat`, `docs/PATCH_NOTES.md`, `docs/GOOGLE_BLOGGER_POST.md`, `docs/GITHUB_GUIDE.md` (`v1.1.1`)

---

# 🛠 AhBi_OS_Install_Date v1.1.0 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.1.0 (Portable Self-Replacing Auto-Update Module)
- **배포일**: 2026년 11월 28일
- **구분**: 마이너 (MINOR)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. 포터블 실행 파일 셀프 교체(Self-Replace) 자동 업데이트 모듈 탑재
- **Electron & Tauri 데스크톱 셀프 교체 엔진** (`main.js`, `preload.js`, `src-tauri/src/lib.rs`, `src/services/systemApi.ts`):
  - 자동 업데이트 알림 팝업에서 사용자가 업데이트를 확인하면 GitHub Releases에서 최신 포터블 실행 파일(`AhBi_OS_Install_Date-Portable-*.exe`)을 HTTPS로 다운로드합니다.
  - 다운로드 직후 파일 크기 및 Windows PE(`MZ`) 헤더 무결성을 검증하고, 현재 프로세스 종료 대기 → 백업 및 포터블 `.exe` 원자적 교체 → 새 버전 자동 재실행 → 임시 파일 정리까지 자동 수행합니다.
- **실시간 진행률 및 단계 표시 UI** (`src/components/GitHubUpdateModal.tsx`, `src/services/gitHubUpdaterService.ts`):
  - 다운로드 진행률(%), PE 헤더 검증, 셀프 교체 및 재시작 단계를 모달 내부에서 실시간으로 표시합니다.

### 2. GitHub Releases 포터블(.exe) 릴리즈 자산 빌드 추가 (`.github/workflows/release.yml`)
- Windows 릴리즈 워크플로에서 기존 NSIS 설치 파일(`AhBi_OS_Install_Date-Setup-*.exe`)과 함께 셀프 교체용 포터블 실행 파일(`AhBi_OS_Install_Date-Portable-*.exe`)을 자동 빌드해 릴리즈 자산으로 첨부합니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json`, `public/config.json`, `public/module-manifest.json`, `src/services/gitHubUpdaterService.ts`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `installer.nsh`, `install.bat`, `build*.bat`, `github_*.bat`, `docs/PATCH_NOTES.md`, `docs/GOOGLE_BLOGGER_POST.md`, `docs/GITHUB_GUIDE.md` (`v1.1.0`)

---

# 🛠 AhBi_OS_Install_Date v1.0.9 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.0.9 (Google Blogger & GitHub Official Documentation Suite)
- **배포일**: 2026년 11월 28일
- **구분**: 패치 (PATCH)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. Google Blogger 게시용 공식 문서 생성 (`docs/GOOGLE_BLOGGER_POST.md`)
- **[작성 모드 (서식 있는 텍스트)]** 및 **[HTML 편집 모드]** 2가지 포맷으로 즉시 복사·게시 가능한 문서를 작성했습니다.
- 요청된 순서(`제목 → 본문 → 업데이트 → 앱 그림 → 다운로드 → 버전정보 → 시스템 요구 사항 → 제작자 및 공식 채널 안내 → 전체 업데이트(기능 개선 기록) → 추천 태그`)를 준수하고, 추천 태그는 한·영 혼합 16개(20개 이하 / 200자 이내)로 구성했습니다.

### 2. GitHub 운영·릴리즈 공식 문서 생성 및 SSoT 버전 동기화 확장 (`docs/GITHUB_GUIDE.md`, `scripts/sync_version.js`, `AGENTS.md`, `README.md`)
- GitHub Releases 자동 업데이트, Windows 전용 NSIS 인스톨러 워크플로, `.gitignore` 보안·제외 정책, 릴리즈 노트 템플릿을 정리한 `docs/GITHUB_GUIDE.md`를 신설했습니다.
- `scripts/sync_version.js`가 `docs/GOOGLE_BLOGGER_POST.md` 및 `docs/GITHUB_GUIDE.md`의 최신 버전 표기를 자동 동기화하도록 확장했습니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json`, `public/config.json`, `public/module-manifest.json`, `src/services/gitHubUpdaterService.ts`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `installer.nsh`, `install.bat`, `build*.bat`, `github_*.bat`, `docs/PATCH_NOTES.md`, `docs/GOOGLE_BLOGGER_POST.md`, `docs/GITHUB_GUIDE.md` (`v1.0.9`)

---

# 🛠 AhBi_OS_Install_Date v1.0.8 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.0.8 (Footer Creator, Copyright & Official Channel Panel)
- **배포일**: 2026년 11월 28일
- **구분**: 패치 (PATCH)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. 하단 푸터 제작자 및 공식 채널 안내 영역 확장 (`src/App.tsx`)
- 앱 하단 푸터에 **개발자(`AhBiYout`)**, **저작권(`AhBiYout`)**, **소속회사(`(주)청운정보시스템 (cisnet.co.kr)`)**, **소속(`https://www.cisnet.co.kr`)**, **GitHub 저장소(`https://github.com/AhBiYout-all`)**, **공식 구글 블로그(`https://ahbiyoutvibe.blogspot.com/`)** 전체 항목과 클릭 가능한 공식 링크를 명시적으로 표시했습니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json`, `public/config.json`, `public/module-manifest.json`, `src/services/gitHubUpdaterService.ts`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `installer.nsh`, `install.bat`, `build*.bat`, `github_*.bat`, `docs/PATCH_NOTES.md` (`v1.0.8`)

---

# 🛠 AhBi_OS_Install_Date v1.0.7 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.0.7 (Official Developer, Copyright & Company Affiliation Metadata Update)
- **배포일**: 2026년 11월 28일
- **구분**: 패치 (PATCH)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. 제작자·저작권·공식 채널 및 소속회사 정보 일괄 갱신
- **개발자 / 저작권**: `AhBiYout`으로 일원화하고 `package.json`, `build-config-allinone.json`, `src-tauri/tauri.conf.json`, `src/services/ahbiyout_core.rc`, `metadata.json`의 저작권·상표권 표기를 정비했습니다.
- **소속회사 정보 변경**: 기존 `CISNET` 단독 표기를 **`(주)청운정보시스템 (cisnet.co.kr)`** 및 공식 홈페이지 **`https://www.cisnet.co.kr`**로 변경했습니다(`App.tsx` 하단 푸터, `GitHubUpdateModal.tsx`, `gitHubUpdaterService.ts`, `install.bat`, `tauri.conf.json`, `ahbiyout_core.rc`, `README.md`).
- **공식 채널**: GitHub 저장소(`https://github.com/AhBiYout-all`) 및 공식 구글 블로그(`https://ahbiyoutvibe.blogspot.com/`) 링크를 UI와 문서 전반에 동기화했습니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json` (`v1.0.7`)
- `public/config.json` (`v1.0.7`)
- `public/module-manifest.json` (`v1.0.7`)
- `src/services/gitHubUpdaterService.ts` (`v1.0.7`)
- `src-tauri/tauri.conf.json` & `src-tauri/Cargo.toml` (`v1.0.7`)
- `installer.nsh`, `install.bat`, `build*.bat`, `github_*.bat` (`v1.0.7`)
- `docs/PATCH_NOTES.md` (`v1.0.7`)

---

# 🛠 AhBi_OS_Install_Date v1.0.6 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.0.6 (GitHub Releases Auto-Updater & Clean Push Pipeline)
- **배포일**: 2026년 11월 28일
- **구분**: 마이너 (MINOR)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. GitHub Releases 기반 실시간 자동 업데이트 및 팝업 알림 시스템 추가
- `src/services/gitHubUpdaterService.ts` 및 `src/components/GitHubUpdateModal.tsx`를 구축하여 앱 실행 시 `https://github.com/AhBiYout-all/AhBi_OS_Install_Date` 최신 릴리즈를 자동 조회하고, 새 버전이 감지되면 업데이트 버튼·GitHub 경로·공식 블로그(`https://ahbiyoutvibe.blogspot.com/`)·버전 정보가 포함된 팝업창이 자동 실행되도록 연동했습니다.
- 상단 버전 배지 버튼과 하단 개발자(`AhBiYout`) 공식 채널 링크를 추가해 수동 업데이트 확인도 지원합니다.

### 2. Windows PC 전용 인스톨러 릴리즈 워크플로 정리 (`.github/workflows/release.yml`)
- Windows 레지스트리 전용 유틸리티 특성상 동작하지 않는 Android(APK)/iOS 타겟은 배제하고, `windows-latest` 러너에서 NSIS Windows 설치 파일(`AhBi_OS_Install_Date-Setup-*.exe`)만 생성해 GitHub Release 자산으로 첨부하도록 개편했습니다.

### 3. `.gitignore` 및 자동 푸시 스크립트(`github_sync.bat`) 보안·제외 규칙 강화
- `github_sync.bat`, `github_release.bat`, `prepare_github_core.bat`, `repair_dependency_sync.bat`, `scripts/export_github_core.js`, `github_core/`, 빌드 산출물, 모바일 바이너리(`*.apk`/`*.ipa`), `.env`·개인 이메일 정보 등이 GitHub에 업로드되지 않도록 `.gitignore`와 푸시 전 자동 제외·차단 검사를 강화했습니다.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json` (`v1.0.6`)
- `public/config.json` (`v1.0.6`)
- `public/module-manifest.json` (`v1.0.6`)
- `src/services/gitHubUpdaterService.ts` (`v1.0.6`)
- `src-tauri/tauri.conf.json` & `src-tauri/Cargo.toml` (`v1.0.6`)
- `installer.nsh`, `install.bat`, `build*.bat`, `github_*.bat` (`v1.0.6`)
- `docs/PATCH_NOTES.md` (`v1.0.6`)

---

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
