# 🛠 AhBi_OS_Install_Date v1.0.1 패치 노트 (Patch Notes)

## 📅 패치 개요
- **버전**: v1.0.1 (App Name Rebranding: AhBi_OS_Install_Date)
- **배포일**: 2026년 11월 27일
- **구분**: 패치 (PATCH)

---

## 🔍 핵심 변경 사항 (Key Changes)

### 1. 공식 앱 이름 개편 (`AhBi_OS_Install_Date`)
- 공식 애플리케이션 명칭 및 실행 파일 명칭을 **`AhBi_OS_Install_Date`**로 전면 개편했습니다.
- `metadata.json`, `package.json`, `public/config.json`, `index.html`, `src/App.tsx` 전반의 타이틀, 실행 파일명(`AhBi_OS_Install_Date.exe`), 번들 모듈 경로(`AhBi_OS_Install_Date.js`) 및 헤더 브랜딩을 새로운 표준 네임에 맞춰 일괄 동기화했습니다.

### 2. Windows 레지스트리 설치 일시 정밀 변경 및 즉시 검증
- HKLM 레지스트리(InstallDate, InstallTime) 쓰기 및 즉시 쿼리 검증, 현재 시간 설정, 날짜/시간 프리셋, 시스템 기본값 복원 기능 무결성 유지.

---

## 📋 버전 동기화 체계 (Single Source of Truth)
- `package.json` (`v1.0.1`)
- `public/config.json` (`v1.0.1`)
- `metadata.json` (`AhBi_OS_Install_Date`)
- `docs/PATCH_NOTES.md` (`v1.0.1`)
