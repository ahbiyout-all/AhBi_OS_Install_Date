# 📦 AhBi_OS_Install_Date GitHub 운영 및 릴리즈 문서

## 👤 제작자 및 공식 채널 안내
- **개발자**: AhBiYout
- **저작권**: AhBiYout
- **GitHub 저장소**: [https://github.com/AhBiYout-all](https://github.com/AhBiYout-all) ([AhBi_OS_Install_Date](https://github.com/AhBiYout-all/AhBi_OS_Install_Date))
- **공식 구글 블로그**: [https://ahbiyoutvibe.blogspot.com/](https://ahbiyoutvibe.blogspot.com/)
- **소속**: [https://www.cisnet.co.kr](https://www.cisnet.co.kr)
- **소속회사**: (주)청운정보시스템 (cisnet.co.kr)

---

## 📌 현재 버전 및 SemVer 2.0.0 관리 기준
- **현재 공식 버전**: **v1.4.0** (2026년 11월 29일)
- **버전 동기화 스크립트**: `node scripts/sync_version.js <X.Y.Z>`
- **변경 규모별 3단계 승급 규칙** (`AGENTS.md` 준수):
  - **MAJOR (`v(X+1).0.0`)**: 핵심 아키텍처 대개편, 하위 호환 불가 변경, 코어 엔진 전면 교체
  - **MINOR (`vX.(Y+1).0`)**: 신규 기능·모듈 추가, 주요 UI/UX 개편, 기능성 확장
  - **PATCH (`vX.Y.(Z+1)`)**: 버그 수정, 빌드·스크립트 정합성 개선, 텍스트·문서 최신화

---

## 💿 Inno Setup 6 폴더 풀림 설치, 무인 설치 및 방화벽 자동 등록 (`installer/AhBi_OS_Install_Date.iss`)
- **전용 Inno Setup 스크립트 및 고유 AppID**:
  - 고정 GUID `AppId={{8F4A2C9E-3B17-4D6A-9E52-1C7B8A4F3012}`와 전용 설치 구조(`{app}\`, `{app}\bin`, `{app}\Logs`, `{app}\Backups`)를 적용했으며, Windows **프로그램 추가/제거**에 정식 등록됩니다.
- **폴더 풀림(Unpacked Multi-File) 설치 & 불필요 파일 차단**:
  - 문서(`.md`, `.txt`, `.log`), 라이선스 덤프(`LICENSE.electron.txt`, `LICENSES.chromium.html`), 디버그 심볼(`.pdb`), 중복 포터블 폴더(`modules/`)를 제거하고 순수 실행 파일과 `bin\ahbiyout_core.exe`만 개별 파일로 배포합니다.
- **엄격한 설치 진행 순서**:
  1. 실행 중인 앱 강제 종료 (`AhBi_OS_Install_Date.exe`, `AhBi_OS_Install_Date-Lite.exe`, `ahbiyout_core.exe`)
  2. 기존 설치 버전(Inno Setup / 구형 NSIS) 탐지 시 무인 자동 제거
  3. 한국어 / 영어 사용권 계약(라이선스) 동의
  4. 폴더 풀림 개별 파일 설치 및 프로그램 추가/제거 등록
  5. 바탕화면 바로가기 체크박스(기본 선택)
  6. 설치 완료 후 앱 실행
- **무인 설치(Unattended) CLI 옵션**:
  - 기본 무인 설치: `AhBi_OS_Install_Date-Setup-v1.4.0.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART`
  - 경로·작업·언어 지정: `/DIR="C:\Program Files\AhBi_OS_Install_Date" /TASKS="desktopicon" /LANG=korean` (또는 `english`)
- **Windows 방화벽 규칙 사전 조용히 등록 (기본 이름 + 버전 포함 이름 동시 등록)**:
  - `{app}\AhBi_OS_Install_Date.exe` → `AhBi_OS_Install_Date`, `AhBi_OS_Install_Date v1.4.0` (Inbound/Outbound)
  - `{app}\bin\ahbiyout_core.exe` → `AhBi_OS_Install_Date Core (ahbiyout_core)`, `AhBi_OS_Install_Date Core (ahbiyout_core) v1.4.0` (Inbound/Outbound)
  - 프로그램 제거 시 등록된 방화벽 규칙을 함께 정리합니다.

---

## 🔄 GitHub Releases 실시간 자동 업데이트 구조
- **모듈 위치**: `src/services/gitHubUpdaterService.ts`, `src/components/GitHubUpdateModal.tsx`, `src/services/systemApi.ts`, `main.js`, `src-tauri/src/lib.rs`
- **동작 방식**:
  1. 앱 시작 시 `https://api.github.com/repos/AhBiYout-all/AhBi_OS_Install_Date/releases/latest` 엔드포인트를 조회합니다.
  2. 로컬 버전(`CURRENT_APP_VERSION`)과 원격 릴리즈 태그를 SemVer 기준으로 비교합니다.
  3. 새 버전이 감지되면 업데이트 알림 팝업창을 자동으로 띄우며(상단 버전 배지에도 알림 표시), 사용자가 업데이트를 확인하면 실행 에디션에 맞춰 **설치형(`Setup` → `/VERYSILENT` 무인 업그레이드 후 재실행)**, **포터블(`Portable` → PE 검증 후 셀프 교체)**, **라이트(`Lite` → PE 검증 후 셀프 교체)** 를 자동으로 수행합니다.
  4. 상단 버전 배지 버튼을 통해 언제든 수동 재조회할 수 있습니다.

---

## ⚙ GitHub Actions 자동 검증·빌드 및 릴리즈 반영 (`.github/workflows/`)
- **지원 대상**: Windows PC (`windows-latest`, x64) 전용
- **모바일 타겟 제외 정책**: `AhBi_OS_Install_Date`는 Windows HKLM 레지스트리 전용 유틸리티이므로 Android(`APK`/`AAB`) 및 iOS(`IPA`) 빌드·배포 파이프라인을 포함하지 않습니다.
- **CI 검증 워크플로 (`.github/workflows/ci.yml`)**:
  - Node 24 네이티브 액션(`checkout@v5`, `setup-node@v5`, `upload-artifact@v6`), `vswhere.exe` + `vcvarsall.bat x64`, Inno Setup 6(`ISCC.exe`) 및 Rust/Tauri 환경에서 TypeScript 타입 검사(`npm run lint`), 스크립트 구문 검사, Vite 프로덕션 빌드, MSVC C++17/UTF-8 사이드카 컴파일, 언팩 파일 감사(문서·포터블 중복 0건), Inno Setup 6 설치형/포터블/초경량 라이트(`.exe`) 빌드를 자동 검증하고 `SHA256SUMS.txt`와 함께 아티팩트로 저장합니다.
- **릴리즈 자동 빌드 및 결과 반영 (`.github/workflows/release.yml`)**:
  - `main` 브랜치 푸시, `v*.*.*` 태그 푸시 또는 수동 워크플로(`workflow_dispatch`) 실행 시 **1단계(`build-and-verify`)**에서 검증·빌드·언팩 감사·Inno Setup 6 컴파일·초경량 라이트 바이너리 컴파일·SHA-256 해시 및 검증 리포트를 생성해 Actions 아티팩트로 업로드하고, **2단계(`publish-release`)**에서 `.exe` 무결성을 확인한 뒤 `target_commitish` 기반으로 릴리즈 본문(실행 로그 링크·파일 크기·체크섬)과 함께 GitHub Release 자산으로 자동 게시합니다.
  - 최종 GitHub Release 첨부 자산: **초경량 라이트 단일 파일(`AhBi_OS_Install_Date-Lite-*.exe`, ~4~6 MB)**, **Inno Setup 6 폴더 풀림 설치형 인스톨러(`AhBi_OS_Install_Date-Setup-*.exe`)**, **포터블 파일(`AhBi_OS_Install_Date-Portable-*.exe`)**, **해시 검증 파일(`SHA256SUMS.txt`)**, **Actions 빌드 검증 리포트(`BUILD_VERIFICATION_REPORT.md`)**.

---

## 🛡 GitHub 저장소 업로드 관리 및 개인정보 보호 (`.gitignore`)
- **핵심 파일 선별 원칙**: 실제 앱 빌드에 필요한 소스 코드(`src/`, `src-tauri/`), Inno Setup 스크립트(`installer/`), 설정 파일(`package.json`, `vite.config.ts`, `tsconfig.json`), 공개 리소스(`public/`), 빌드 스크립트 및 공식 문서(`docs/`, `README.md`)만 원격 저장소에 포함합니다.
- **업로드 제외 대상**:
  - 로컬 GitHub 푸시/동기화 보조 스크립트 (`github_sync.bat`, `github_release.bat`, `prepare_github_core.bat`, `repair_dependency_sync.bat`, `scripts/export_github_core.js`, `github_core/`)
  - 빌드 산출물 및 바이너리 (`dist/`, `release/`, `bin/`, `modules/`, `target/`, `*.exe`, `*.dll`, `*.msi`, `*.apk`, `*.ipa`)
  - 환경변수·인증키·개인정보 (`.env*`, `*.pem`, `*.key`, 개인 이메일 포함 파일)

---

## 📋 GitHub Release 게시용 템플릿 (복사용)

```markdown
## 📅 AhBi_OS_Install_Date v1.4.0 Release Notes

### ✨ 주요 변경 사항
- (이번 릴리즈의 핵심 기능 개선 및 수정 사항을 작성하세요)

### ⬇ 설치 및 포터블 파일 (Windows x64)
- `AhBi_OS_Install_Date-Lite-v1.4.0.exe` (초경량 Tauri WebView2 단일 실행 파일 · 약 4~6 MB)
- `AhBi_OS_Install_Date-Setup-v1.4.0.exe` (Inno Setup 6 폴더 풀림 설치형 인스톨러 · 방화벽 규칙 자동 등록 · `/VERYSILENT` 무인 설치 지원)
- `AhBi_OS_Install_Date-Portable-v1.4.0.exe` (단독 실행 및 자동 업데이트 셀프 교체용 포터블)

### 👤 제작자 및 공식 채널 안내
- **개발자 / 저작권**: AhBiYout
- **GitHub 저장소**: https://github.com/AhBiYout-all/AhBi_OS_Install_Date
- **공식 구글 블로그**: https://ahbiyoutvibe.blogspot.com/
- **소속회사**: (주)청운정보시스템 (cisnet.co.kr) — https://www.cisnet.co.kr
```
