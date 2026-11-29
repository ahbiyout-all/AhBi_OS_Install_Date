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
- **현재 공식 버전**: **v1.3.0** (2026년 11월 29일)
- **버전 동기화 스크립트**: `node scripts/sync_version.js <X.Y.Z>`
- **변경 규모별 3단계 승급 규칙** (`AGENTS.md` 준수):
  - **MAJOR (`v(X+1).0.0`)**: 핵심 아키텍처 대개편, 하위 호환 불가 변경, 코어 엔진 전면 교체
  - **MINOR (`vX.(Y+1).0`)**: 신규 기능·모듈 추가, 주요 UI/UX 개편, 기능성 확장
  - **PATCH (`vX.Y.(Z+1)`)**: 버그 수정, 빌드·스크립트 정합성 개선, 텍스트·문서 최신화

---

## 🔄 GitHub Releases 실시간 자동 업데이트 구조
- **모듈 위치**: `src/services/gitHubUpdaterService.ts`, `src/components/GitHubUpdateModal.tsx`, `src/services/systemApi.ts`, `main.js`, `src-tauri/src/lib.rs`
- **동작 방식**:
  1. 앱 시작 시 `https://api.github.com/repos/AhBiYout-all/AhBi_OS_Install_Date/releases/latest` 엔드포인트를 조회합니다.
  2. 로컬 버전(`CURRENT_APP_VERSION`)과 원격 릴리즈 태그를 SemVer 기준으로 비교합니다.
  3. 새 버전이 감지되면 업데이트 알림 팝업창을 자동으로 띄우며(상단 버전 배지에도 알림 표시), 사용자가 업데이트를 확인하면 최신 포터블 실행 파일(`AhBi_OS_Install_Date-Portable-*.exe`)을 다운로드하고 PE 헤더 검증 후 백업/자동 복구를 포함한 **셀프 교체(Self-Replace)** 를 거쳐 새 버전을 자동 재실행합니다.
  4. 상단 버전 배지 버튼을 통해 언제든 수동 재조회할 수 있습니다.

---

## ⚙ GitHub Actions 자동 검증·빌드 및 릴리즈 반영 (`.github/workflows/`)
- **지원 대상**: Windows PC (`windows-latest`, x64) 전용
- **모바일 타겟 제외 정책**: `AhBi_OS_Install_Date`는 Windows HKLM 레지스트리 전용 유틸리티이므로 Android(`APK`/`AAB`) 및 iOS(`IPA`) 빌드·배포 파이프라인을 포함하지 않습니다.
- **CI 검증 워크플로 (`.github/workflows/ci.yml`)**:
  - Node 24 네이티브 액션(`checkout@v5`, `setup-node@v5`, `upload-artifact@v6`) 및 네이티브 `vswhere.exe` + `vcvarsall.bat x64` · Rust/Tauri 환경에서 `main` 브랜치 푸시·PR 및 수동 실행 시 TypeScript 타입 검사(`npm run lint`), 스크립트 구문 검사, Vite 프로덕션 빌드, MSVC C++17/UTF-8 사이드카 컴파일, 초경량 라이트(`AhBi_OS_Install_Date-Lite.exe`) 및 Windows 설치/포터블 `.exe` 빌드를 자동 검증하고 산출물과 `SHA256SUMS.txt`를 아티팩트로 저장합니다.
- **릴리즈 자동 빌드 및 결과 반영 (`.github/workflows/release.yml`)**:
  - `main` 브랜치 푸시, `v*.*.*` 태그 푸시 또는 수동 워크플로(`workflow_dispatch`) 실행 시 **1단계(`build-and-verify`)**에서 검증·빌드(`winCodeSign` 심볼릭 링크 예외 처리 및 `--publish never` 포함)·초경량 라이트 바이너리 컴파일·SHA-256 해시 및 검증 리포트를 생성해 Actions 아티팩트로 업로드하고, **2단계(`publish-release`)**에서 `.exe` 무결성을 확인한 뒤 `target_commitish` 기반으로 릴리즈 본문(실행 로그 링크·파일 크기·체크섬)과 함께 GitHub Release 자산으로 자동 게시합니다.
  - 최종 GitHub Release 첨부 자산: **초경량 라이트 단일 파일(`AhBi_OS_Install_Date-Lite-*.exe`, ~4~6 MB)**, **Windows NSIS 설치 파일(`AhBi_OS_Install_Date-Setup-*.exe`)**, **포터블 파일(`AhBi_OS_Install_Date-Portable-*.exe`)**, **해시 검증 파일(`SHA256SUMS.txt`)**, **Actions 빌드 검증 리포트(`BUILD_VERIFICATION_REPORT.md`)**.

---

## 🛡 GitHub 저장소 업로드 관리 및 개인정보 보호 (`.gitignore`)
- **핵심 파일 선별 원칙**: 실제 앱 빌드에 필요한 소스 코드(`src/`, `src-tauri/`), 설정 파일(`package.json`, `vite.config.ts`, `tsconfig.json`, `build-config-allinone.json`), 공개 리소스(`public/`), 빌드 스크립트 및 공식 문서(`docs/`, `README.md`)만 원격 저장소에 포함합니다.
- **업로드 제외 대상**:
  - 로컬 GitHub 푸시/동기화 보조 스크립트 (`github_sync.bat`, `github_release.bat`, `prepare_github_core.bat`, `repair_dependency_sync.bat`, `scripts/export_github_core.js`, `github_core/`)
  - 빌드 산출물 및 바이너리 (`dist/`, `release/`, `bin/`, `modules/`, `target/`, `*.exe`, `*.dll`, `*.msi`, `*.apk`, `*.ipa`)
  - 환경변수·인증키·개인정보 (`.env*`, `*.pem`, `*.key`, 개인 이메일 포함 파일)

---

## 📋 GitHub Release 게시용 템플릿 (복사용)

```markdown
## 📅 AhBi_OS_Install_Date v1.3.0 Release Notes

### ✨ 주요 변경 사항
- (이번 릴리즈의 핵심 기능 개선 및 수정 사항을 작성하세요)

### ⬇ 설치 및 포터블 파일 (Windows x64)
- `AhBi_OS_Install_Date-Lite-v1.3.0.exe` (초경량 Tauri WebView2 단일 실행 파일 · 약 4~6 MB)
- `AhBi_OS_Install_Date-Setup-v1.3.0.exe` (Windows 설치형 인스톨러)
- `AhBi_OS_Install_Date-Portable-v1.3.0.exe` (단독 실행 및 자동 업데이트 셀프 교체용 포터블)

### 👤 제작자 및 공식 채널 안내
- **개발자 / 저작권**: AhBiYout
- **GitHub 저장소**: https://github.com/AhBiYout-all/AhBi_OS_Install_Date
- **공식 구글 블로그**: https://ahbiyoutvibe.blogspot.com/
- **소속회사**: (주)청운정보시스템 (cisnet.co.kr) — https://www.cisnet.co.kr
```
