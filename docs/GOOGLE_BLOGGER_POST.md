# 📝 AhBi_OS_Install_Date Google Blogger 공식 포스트 문서

> 본 문서는 **Google Blogger(블로그스팟)** 게시 시 그대로 복사해 사용할 수 있도록 **[작성 모드 (서식 있는 텍스트)]**와 **[HTML 편집 모드]** 2가지 형식으로 관리됩니다.  
> **구성 순서**: 제목 → 본문 → 업데이트 → 앱 그림 → 다운로드 → 버전정보 → 시스템 요구 사항 → 제작자 및 공식 채널 안내 → 전체 업데이트(기능 개선 중심) → 추천 태그

---

## 1. [작성 모드 (서식 있는 텍스트)]

### 📌 제목
`[Windows 유틸리티] AhBi_OS_Install_Date v1.4.0 — 윈도우 OS 설치 날짜(InstallDate / InstallTime) 정밀 변경 및 실시간 검증 도구`

---

### 📄 본문
안녕하세요, 개발자 **AhBiYout**입니다.  
**AhBi_OS_Install_Date**는 Windows 운영체제의 레지스트리(`HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion`)에 기록된 **OS 설치 일시(`InstallDate`, `InstallTime`)**를 원하는 날짜와 시간으로 정밀하게 수정하고, 쓰기 직후 레지스트리 반영 여부를 **실시간으로 즉시 재조회·검증**하는 Windows PC 전용 경량 유틸리티입니다.

#### ✨ 주요 기능
- **레지스트리 동시 정밀 수정**: `InstallDate` (`REG_DWORD`, Unix Epoch 초 단위)와 `InstallTime` (`REG_QWORD`, Windows FILETIME 100나노초 단위)을 오차 없이 동시에 갱신합니다.
- **쓰기 후 즉시 무결성 검증**: 레지스트리 저장 직후 실제 값을 다시 읽어 요청한 일시(±2초 허용)와 일치하는지 자동 대조하여 `VERIFIED` 또는 불일치 경고 상태를 즉시 표시합니다.
- **2038년 이후 날짜 완벽 지원**: 무부호 32비트(`uint32`) 변환 처리를 적용하여 2038년 이후 연도 설정에서도 오버플로우 없이 정확하게 동작합니다.
- **편의 기능 & 다국어/테마**: 날짜·시간 프리셋(1개월/3개월/6개월/1년 전, 현재 시간, 주요 시각), 한국어/영어 전환, 4가지 UI 테마(Midnight Obsidian, Cyber Emerald, Neon Cyberpunk, Frost Ice)를 제공합니다.
- **클린 폴더 풀림 인스톨러 & 무인 설치·방화벽 자동 등록**: 전용 Inno Setup 6 설치 프로그램이 실행 중 앱 강제 종료 → 기존 버전 제거 → 한/영 라이선스 → 불필요 문서·중복 파일 없는 개별 파일 설치 → 프로그램 추가/제거 정식 등록 → 방화벽 규칙(기본 이름 + 버전명 동시 등록)을 자동 구성하며 `/VERYSILENT` 무인 설치도 지원합니다.
- **GitHub Releases 실시간 자동 업데이트 & 전 에디션 셀프 업데이트**: 앱 실행 시 최신 릴리즈를 자동 확인해 알림 팝업을 띄우며, 사용자가 확인하면 설치형(`Setup` 무인 업그레이드)·포터블(`Portable`)·라이트(`Lite`) 모두 무결성(PE 헤더) 검증 후 자동 업데이트 및 재실행을 수행합니다.

---

### 🔄 업데이트
- **최신 버전**: `v1.4.0` (배포일: 2026년 11월 29일)
- **이번 버전 주요 개선**:
  - 고유 AppID(`{8F4A2C9E-3B17-4D6A-9E52-1C7B8A4F3012}`) 기반 전용 Inno Setup 6 인스톨러를 구축해 문서·중복 포터블 파일 없는 클린 폴더 풀림(Unpacked Multi-File) 설치를 구현했습니다.
  - 기존 실행 앱 강제 종료 → 이전 버전 제거 → 한/영 라이선스 → 설치 → 바탕화면 바로가기 체크 → 앱 실행 순서 및 Windows 프로그램 추가/제거 공식 등록, `/VERYSILENT` 무인 설치 옵션을 지원합니다.
  - 설치 마무리 단계에서 앱 본체와 C++ 사이드카(`ahbiyout_core.exe`)의 방화벽 규칙을 기본 이름과 버전 포함 이름으로 동시에 조용히 등록하며, 설치형(`Setup`)까지 포함한 사용자 확인 후 셀프 업데이트를 지원합니다.

---

### 🖼 앱 그림
*(블로거 작성 모드에서 아래 위치에 실제 실행 화면 캡처 이미지를 삽입하세요)*

> **[이미지 삽입 위치]**  
> - 권장 캡처 1: `AhBi_OS_Install_Date` 메인 콘솔 화면 (현재 레지스트리 확인 및 날짜 변경·즉시 검증 완료 배너 포함)  
> - 권장 캡처 2: GitHub 자동 업데이트 알림 팝업창 화면

---

### ⬇ 다운로드
- **공식 GitHub Releases (Windows 설치 파일)**:  
  👉 [https://github.com/AhBiYout-all/AhBi_OS_Install_Date/releases/latest](https://github.com/AhBiYout-all/AhBi_OS_Install_Date/releases/latest)
- **제공 파일**:
  - `AhBi_OS_Install_Date-Lite-v1.4.0.exe` (**초경량 단일 실행 버전**, 약 4~6 MB · Windows 10/11 권장)
  - `AhBi_OS_Install_Date-Setup-v1.4.0.exe` (Inno Setup 6 폴더 풀림 설치형 인스톨러 · 방화벽 규칙 자동 등록 · `/VERYSILENT` 무인 설치 지원)
  - `AhBi_OS_Install_Date-Portable-v1.4.0.exe` (포터블 · Chromium 내장)
- **권장 실행 방법**: 레지스트리 `HKLM` 경로 수정을 위해 설치 및 실행 시 **관리자 권한**으로 실행해 주세요.

---

### ℹ 버전정보
- **프로그램명**: `AhBi_OS_Install_Date`
- **현재 버전**: **v1.4.0**
- **배포일**: 2026년 11월 29일
- **지원 플랫폼**: Windows PC (x64) 전용 *(Android APK / iOS 미지원)*
- **저작권**: © 1998-2026 AhBiYout. All Rights Reserved.

---

### 💻 시스템 요구 사항
- **운영체제**: Windows 10 / Windows 11 (64-bit, x64)
- **권한**: 로컬 관리자(Administrator) 권한 필수 (`HKLM` 레지스트리 쓰기 권한)
- **네트워크**: 실시간 자동 업데이트 확인 기능 사용 시 인터넷 연결 필요 (날짜 변경 기능 자체는 오프라인 동작)
- **디스크 여유 공간**: 약 150 MB 이상

---

### 👤 제작자 및 공식 채널 안내
- **개발자**: AhBiYout
- **저작권**: AhBiYout
- **GitHub 저장소**: [https://github.com/AhBiYout-all](https://github.com/AhBiYout-all) ([프로젝트 바로가기](https://github.com/AhBiYout-all/AhBi_OS_Install_Date))
- **공식 구글 블로그**: [https://ahbiyoutvibe.blogspot.com/](https://ahbiyoutvibe.blogspot.com/)
- **소속**: [https://www.cisnet.co.kr](https://www.cisnet.co.kr)
- **소속회사**: (주)청운정보시스템 (cisnet.co.kr)

---

### 📜 전체 업데이트 (기능 개선 기록)
- **v1.4.0**: 고유 AppID 전용 Inno Setup 6 폴더 풀림 설치 전환, 문서·중복 포터블 파일 완전 제거, 무인 설치(`/VERYSILENT`), 방화벽 규칙(기본명·버전명) 동시 자동 등록 및 설치형(`Setup`) 포함 전 에디션 셀프 업데이트 지원
- **v1.3.0**: Windows WebView2·Tauri 기반 **초경량 라이트 단일 실행 버전(`AhBi_OS_Install_Date-Lite`)** 추가 생성, 릴리즈 동시 배포 및 라이트 전용 자동 업데이트 매칭 지원
- **v1.2.3**: 한 화면 수용을 위한 세로 간격 압축, 프리뷰·프리셋 2열 배치, 3열 푸터 정렬 및 `Frost Ice` 라이트 테마 대비 보완
- **v1.2.2**: Windows MSVC C++ 사이드카·리소스 컴파일 오류 수정, 타이머 조회 데드락 해소, Electron-Builder Windows 캐시 안정화 및 GitHub Actions Node 24 전환
- **v1.2.1**: GitHub Actions CI 자동 검증 파이프라인 구축 및 빌드 결과·검증 리포트·SHA-256 체크섬 GitHub Release 자동 첨부
- **v1.2.0**: 앱 실행 시 관리자 권한 자동 점검 및 비승격 상태 경고 배너·원클릭 UAC 재실행 컴포넌트 탑재
- **v1.1.3**: 전체 프로젝트의 `AhBi_OS_Install_Date` 앱 명칭·버전 메타데이터·로그 경로 일관성 전면 정비 및 릴리즈 빌드 스크립트 연결 수정
- **v1.1.2**: 불필요한 구형 중복 자동 빌드 스크립트 일괄 정리 및 빌드 오케스트레이션 최적화
- **v1.1.1**: 데스크톱 창 제어 복구, 초기 조회 상태 정확도 개선, 포터블 셀프 교체 재시도·백업 복구 안정화 및 업데이트 알림 표시 강화
- **v1.1.0**: 포터블 실행 파일 자동 다운로드·무결성(PE) 검증·셀프 교체 및 자동 재실행 모듈 탑재
- **v1.0.9**: Google Blogger(작성 모드 / HTML 편집 모드) 및 GitHub 공식 문서 체계 구축, 문서·버전 자동 동기화 확장
- **v1.0.8**: 앱 하단 푸터 제작자·저작권·소속회사·GitHub·블로그 안내 패널 확장 및 테마 시인성 개선
- **v1.0.7**: 공식 제작자·저작권(`AhBiYout`) 및 소속회사(`(주)청운정보시스템 (cisnet.co.kr)`) 메타데이터 일괄 갱신
- **v1.0.6**: GitHub Releases 실시간 자동 업데이트 확인 및 업데이트 알림 팝업창 도입, Windows 전용 인스톨러 배포 적용
- **v1.0.5**: 실제 Windows HKLM 레지스트리 브리지 연동, 쓰기 후 즉시 일치 검증 강화, 2038년 이후 `uint32` 오버플로우 방지 적용
- **v1.0.4**: OS 설치 날짜·시간 변경 및 검증 중심의 단일 콘솔 UI·아키텍처 경량화
- **v1.0.3**: C++ 네이티브 사이드카 및 Windows 실행·인스톨러 빌드 파이프라인 정합성 개선
- **v1.0.2**: 신규 공식 GitHub 저장소(`AhBiYout-all/AhBi_OS_Install_Date`) 연동 및 업데이트 경로 통합
- **v1.0.1**: 공식 애플리케이션 명칭 `AhBi_OS_Install_Date` 적용 및 핵심 기능 기반 구축

---

### 🏷 추천 태그 (16개 / 180자)
```text
AhBi_OS_Install_Date, 윈도우설치날짜변경, InstallDate, InstallTime, 레지스트리편집, Windows유틸리티, 시스템관리, 윈도우최적화, AhBiYout, 청운정보시스템, Windows11, Windows10, RegistryTool, PC유틸리티, OS설치일시, SystemUtility
```

---
---

## 2. [HTML 편집 모드]

> Blogger 글쓰기 화면 상단 좌측의 **연필 아이콘 → `HTML 보기`**로 전환한 뒤, 아래 HTML 코드를 **제목**과 **본문(HTML)**에 각각 복사해 붙여 넣으세요.

### 📌 제목 (Blogger 제목 입력란)
```text
[Windows 유틸리티] AhBi_OS_Install_Date v1.4.0 — 윈도우 OS 설치 날짜(InstallDate / InstallTime) 정밀 변경 및 실시간 검증 도구
```

### 🧩 본문 HTML (Blogger HTML 편집기 붙여넣기용)
```html
<div style="font-family: 'Pretendard', 'Noto Sans KR', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #1e293b; line-height: 1.75; max-width: 780px; margin: 0 auto;">

  <!-- 1. 본문 -->
  <section style="margin-bottom: 28px;">
    <h2 style="font-size: 20px; font-weight: 800; color: #0f172a; border-left: 4px solid #4f46e5; padding-left: 12px; margin-bottom: 12px;">
      1. 프로그램 소개
    </h2>
    <p style="margin: 0 0 12px 0;">
      안녕하세요, 개발자 <strong>AhBiYout</strong>입니다.<br />
      <strong>AhBi_OS_Install_Date</strong>는 Windows 운영체제 레지스트리(<code>HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion</code>)에 기록된
      <strong>OS 설치 일시(InstallDate / InstallTime)</strong>를 원하는 날짜와 시간으로 정밀하게 변경하고,
      저장 직후 레지스트리 실제 값을 다시 조회해 정상 반영 여부를 <strong>실시간으로 즉시 검증</strong>해 주는 Windows PC 전용 유틸리티입니다.
    </p>
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px;">
      <strong style="display: block; color: #312e81; margin-bottom: 8px;">핵심 기능 요약</strong>
      <ul style="margin: 0; padding-left: 20px;">
        <li><strong>레지스트리 동시 정밀 수정</strong>: <code>InstallDate</code>(REG_DWORD)와 <code>InstallTime</code>(REG_QWORD) 동시 갱신</li>
        <li><strong>쓰기 직후 즉시 무결성 검증</strong>: 저장 후 레지스트리를 재조회해 요청 시각과 ±2초 이내 일치 여부 자동 검증</li>
        <li><strong>2038년 이후 날짜 지원</strong>: 무부호 32비트(<code>uint32</code>) 변환을 통한 오버플로우 방지</li>
        <li><strong>클린 폴더 풀림 설치 &amp; 무인 설치·방화벽 자동 등록</strong>: 전용 Inno Setup 6 인스톨러가 불필요 파일 없이 설치하고 방화벽 규칙(기본명+버전명)을 조용히 등록</li>
        <li><strong>실시간 자동 업데이트 &amp; 전 에디션 셀프 업데이트</strong>: 최신 릴리즈 감지 팝업에서 사용자 확인 시 설치형(Setup 무인 업그레이드)·포터블·라이트 모두 자동 업데이트 및 재실행</li>
      </ul>
    </div>
  </section>

  <!-- 2. 업데이트 -->
  <section style="margin-bottom: 28px;">
    <h2 style="font-size: 20px; font-weight: 800; color: #0f172a; border-left: 4px solid #4f46e5; padding-left: 12px; margin-bottom: 12px;">
      2. 최신 업데이트 안내
    </h2>
    <div style="background-color: #eef2ff; border: 1px solid #c7d2fe; border-radius: 12px; padding: 16px;">
      <p style="margin: 0 0 8px 0;"><strong>최신 버전:</strong> <code>v1.4.0</code> (2026년 11월 29일 배포)</p>
      <ul style="margin: 0; padding-left: 20px;">
        <li>고유 AppID 전용 <strong>Inno Setup 6 폴더 풀림(Unpacked Multi-File) 인스톨러</strong> 적용 및 불필요한 문서·중복 포터블 파일 완전 제거</li>
        <li>기존 실행 앱 종료 → 이전 버전 삭제 → 한/영 라이선스 → 설치 → 바탕화면 바로가기 체크 → 앱 실행 순서, 프로그램 추가/제거 등록 및 <code>/VERYSILENT</code> 무인 설치 지원</li>
        <li>설치 단계에서 앱 본체 및 <code>ahbiyout_core.exe</code> 방화벽 규칙(기본 이름 + 버전 이름) 조용히 자동 등록 및 설치형(<code>Setup</code>) 셀프 업데이트 지원</li>
      </ul>
    </div>
  </section>

  <!-- 3. 앱 그림 -->
  <section style="margin-bottom: 28px;">
    <h2 style="font-size: 20px; font-weight: 800; color: #0f172a; border-left: 4px solid #4f46e5; padding-left: 12px; margin-bottom: 12px;">
      3. 앱 실행 화면
    </h2>
    <div style="border: 2px dashed #cbd5e1; border-radius: 12px; padding: 24px; text-align: center; background-color: #f8fafc; color: #475569;">
      <p style="margin: 0; font-weight: 700;">[이곳에 AhBi_OS_Install_Date 실행 화면 스크린샷 이미지를 삽입하세요]</p>
      <p style="margin: 6px 0 0 0; font-size: 13px;">권장 이미지: OS 설치 일시 콘솔 및 실시간 검증 완료 화면 / GitHub 업데이트 알림 팝업 화면</p>
    </div>
  </section>

  <!-- 4. 다운로드 -->
  <section style="margin-bottom: 28px;">
    <h2 style="font-size: 20px; font-weight: 800; color: #0f172a; border-left: 4px solid #4f46e5; padding-left: 12px; margin-bottom: 12px;">
      4. 다운로드
    </h2>
    <div style="background-color: #0f172a; color: #f8fafc; border-radius: 12px; padding: 20px; text-align: center;">
      <p style="margin: 0 0 12px 0; font-size: 14px; color: #cbd5e1;">
        공식 GitHub Releases에서 초경량 라이트 파일(<code>AhBi_OS_Install_Date-Lite-v1.4.0.exe</code>, 약 4~6 MB), Inno Setup 6 설치형(<code>AhBi_OS_Install_Date-Setup-v1.4.0.exe</code>), 포터블(<code>AhBi_OS_Install_Date-Portable-v1.4.0.exe</code>)을 내려받을 수 있습니다.
      </p>
      <a href="https://github.com/AhBiYout-all/AhBi_OS_Install_Date/releases/latest" target="_blank" rel="noopener noreferrer"
         style="display: inline-block; background-color: #4f46e5; color: #ffffff; text-decoration: none; font-weight: 700; padding: 12px 24px; border-radius: 8px; font-size: 15px;">
        GitHub 공식 최신 설치 파일 다운로드
      </a>
      <p style="margin: 10px 0 0 0; font-size: 12px; color: #94a3b8;">
        ※ HKLM 시스템 레지스트리 수정을 위해 반드시 관리자 권한으로 실행해 주세요.
      </p>
    </div>
  </section>

  <!-- 5. 버전정보 -->
  <section style="margin-bottom: 28px;">
    <h2 style="font-size: 20px; font-weight: 800; color: #0f172a; border-left: 4px solid #4f46e5; padding-left: 12px; margin-bottom: 12px;">
      5. 버전 정보
    </h2>
    <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
      <tbody>
        <tr>
          <th style="text-align: left; padding: 10px 12px; background-color: #f1f5f9; border: 1px solid #e2e8f0; width: 32%;">프로그램명</th>
          <td style="padding: 10px 12px; border: 1px solid #e2e8f0;">AhBi_OS_Install_Date</td>
        </tr>
        <tr>
          <th style="text-align: left; padding: 10px 12px; background-color: #f1f5f9; border: 1px solid #e2e8f0;">현재 버전</th>
          <td style="padding: 10px 12px; border: 1px solid #e2e8f0;"><strong>v1.4.0</strong></td>
        </tr>
        <tr>
          <th style="text-align: left; padding: 10px 12px; background-color: #f1f5f9; border: 1px solid #e2e8f0;">배포일</th>
          <td style="padding: 10px 12px; border: 1px solid #e2e8f0;">2026년 11월 29일</td>
        </tr>
        <tr>
          <th style="text-align: left; padding: 10px 12px; background-color: #f1f5f9; border: 1px solid #e2e8f0;">지원 플랫폼</th>
          <td style="padding: 10px 12px; border: 1px solid #e2e8f0;">Windows PC (x64) 전용 (APK/iOS 미지원)</td>
        </tr>
        <tr>
          <th style="text-align: left; padding: 10px 12px; background-color: #f1f5f9; border: 1px solid #e2e8f0;">저작권</th>
          <td style="padding: 10px 12px; border: 1px solid #e2e8f0;">© 1998-2026 AhBiYout. All Rights Reserved.</td>
        </tr>
      </tbody>
    </table>
  </section>

  <!-- 6. 시스템 요구 사항 -->
  <section style="margin-bottom: 28px;">
    <h2 style="font-size: 20px; font-weight: 800; color: #0f172a; border-left: 4px solid #4f46e5; padding-left: 12px; margin-bottom: 12px;">
      6. 시스템 요구 사항
    </h2>
    <ul style="margin: 0; padding-left: 20px;">
      <li><strong>운영체제:</strong> Windows 10 / Windows 11 (64-bit, x64)</li>
      <li><strong>실행 권한:</strong> 관리자(Administrator) 권한 필수</li>
      <li><strong>네트워크:</strong> GitHub 자동 업데이트 조회 시 인터넷 연결 필요 (레지스트리 수정은 오프라인 동작)</li>
      <li><strong>저장 공간:</strong> 150 MB 이상의 여유 공간</li>
    </ul>
  </section>

  <!-- 7. 제작자 및 공식 채널 안내 -->
  <section style="margin-bottom: 28px;">
    <h2 style="font-size: 20px; font-weight: 800; color: #0f172a; border-left: 4px solid #4f46e5; padding-left: 12px; margin-bottom: 12px;">
      7. 제작자 및 공식 채널 안내
    </h2>
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; font-size: 14px;">
      <ul style="margin: 0; padding-left: 20px;">
        <li><strong>개발자:</strong> AhBiYout</li>
        <li><strong>저작권:</strong> AhBiYout</li>
        <li><strong>GitHub 저장소:</strong> <a href="https://github.com/AhBiYout-all" target="_blank" rel="noopener noreferrer">https://github.com/AhBiYout-all</a> (<a href="https://github.com/AhBiYout-all/AhBi_OS_Install_Date" target="_blank" rel="noopener noreferrer">AhBi_OS_Install_Date</a>)</li>
        <li><strong>공식 구글 블로그:</strong> <a href="https://ahbiyoutvibe.blogspot.com/" target="_blank" rel="noopener noreferrer">https://ahbiyoutvibe.blogspot.com/</a></li>
        <li><strong>소속:</strong> <a href="https://www.cisnet.co.kr" target="_blank" rel="noopener noreferrer">https://www.cisnet.co.kr</a></li>
        <li><strong>소속회사:</strong> (주)청운정보시스템 (cisnet.co.kr)</li>
      </ul>
    </div>
  </section>

  <!-- 8. 전체 업데이트 (기능 개선 기록) -->
  <section style="margin-bottom: 28px;">
    <h2 style="font-size: 20px; font-weight: 800; color: #0f172a; border-left: 4px solid #4f46e5; padding-left: 12px; margin-bottom: 12px;">
      8. 전체 업데이트 (기능 개선 기록)
    </h2>
    <ul style="margin: 0; padding-left: 20px; font-size: 14px;">
      <li><strong>v1.4.0:</strong> 고유 AppID 전용 Inno Setup 6 폴더 풀림 설치 전환, 문서·중복 포터블 파일 제거, 무인 설치, 방화벽 규칙(기본명·버전명) 동시 자동 등록 및 설치형(Setup) 셀프 업데이트 지원</li>
      <li><strong>v1.3.0:</strong> Windows WebView2·Tauri 기반 초경량 라이트 단일 실행 버전(AhBi_OS_Install_Date-Lite) 추가 생성 및 자동 업데이트 매칭 지원</li>
      <li><strong>v1.2.3:</strong> 한 화면 수용을 위한 세로 간격 압축, 프리뷰·프리셋 2열 배치, 3열 푸터 정렬 및 Frost Ice 라이트 테마 대비 보완</li>
      <li><strong>v1.2.2:</strong> Windows MSVC C++ 사이드카·리소스 컴파일 오류 수정, 타이머 조회 데드락 해소, Electron-Builder Windows 캐시 안정화 및 GitHub Actions Node 24 전환</li>
      <li><strong>v1.2.1:</strong> GitHub Actions CI 자동 검증 파이프라인 구축 및 빌드 결과·검증 리포트·SHA-256 체크섬 GitHub Release 자동 첨부</li>
      <li><strong>v1.2.0:</strong> 앱 실행 시 관리자 권한 자동 점검 및 비승격 상태 경고 배너·원클릭 UAC 재실행 컴포넌트 탑재</li>
      <li><strong>v1.1.3:</strong> 전체 프로젝트의 AhBi_OS_Install_Date 앱 명칭·버전 메타데이터·로그 경로 일관성 전면 정비 및 릴리즈 빌드 스크립트 연결 수정</li>
      <li><strong>v1.1.2:</strong> 불필요한 구형 중복 자동 빌드 스크립트 일괄 정리 및 빌드 오케스트레이션 최적화</li>
      <li><strong>v1.1.1:</strong> 데스크톱 창 제어 복구, 초기 조회 상태 정확도 개선, 포터블 셀프 교체 재시도·백업 복구 안정화 및 업데이트 알림 표시 강화</li>
      <li><strong>v1.1.0:</strong> 포터블 실행 파일 자동 다운로드·무결성(PE) 검증·셀프 교체 및 자동 재실행 모듈 탑재</li>
      <li><strong>v1.0.9:</strong> Google Blogger(작성 모드 / HTML 편집 모드) 및 GitHub 공식 문서 체계 구축, 문서·버전 자동 동기화 확장</li>
      <li><strong>v1.0.8:</strong> 앱 하단 푸터 제작자·저작권·소속회사·GitHub·블로그 안내 패널 확장 및 테마 시인성 개선</li>
      <li><strong>v1.0.7:</strong> 공식 제작자·저작권(AhBiYout) 및 소속회사((주)청운정보시스템 / cisnet.co.kr) 메타데이터 일괄 갱신</li>
      <li><strong>v1.0.6:</strong> GitHub Releases 실시간 자동 업데이트 확인 및 업데이트 알림 팝업창 도입, Windows 전용 인스톨러 배포 지원</li>
      <li><strong>v1.0.5:</strong> 실제 Windows HKLM 레지스트리 브리지 연동, 쓰기 후 즉시 일치 검증 강화, 2038년 이후 uint32 오버플로우 방지 적용</li>
      <li><strong>v1.0.4:</strong> OS 설치 날짜·시간 변경 및 검증 중심의 단일 콘솔 UI·아키텍처 경량화</li>
      <li><strong>v1.0.3:</strong> C++ 네이티브 사이드카 및 Windows 실행·인스톨러 빌드 파이프라인 정합성 개선</li>
      <li><strong>v1.0.2:</strong> 신규 공식 GitHub 저장소(AhBiYout-all/AhBi_OS_Install_Date) 연동 및 업데이트 경로 통합</li>
      <li><strong>v1.0.1:</strong> 공식 애플리케이션 명칭 AhBi_OS_Install_Date 적용 및 핵심 기능 기반 구축</li>
    </ul>
  </section>

  <!-- 9. 추천 태그 (Blogger 라벨 입력란 복사 권장) -->
  <section style="border-top: 1px solid #e2e8f0; padding-top: 16px; font-size: 13px; color: #475569;">
    <strong>추천 태그 (라벨):</strong>
    AhBi_OS_Install_Date, 윈도우설치날짜변경, InstallDate, InstallTime, 레지스트리편집, Windows유틸리티, 시스템관리, 윈도우최적화, AhBiYout, 청운정보시스템, Windows11, Windows10, RegistryTool, PC유틸리티, OS설치일시, SystemUtility
  </section>

</div>
```

### 🏷 추천 태그 (Blogger 우측 `라벨` 입력란 전용 — 16개 / 180자)
```text
AhBi_OS_Install_Date, 윈도우설치날짜변경, InstallDate, InstallTime, 레지스트리편집, Windows유틸리티, 시스템관리, 윈도우최적화, AhBiYout, 청운정보시스템, Windows11, Windows10, RegistryTool, PC유틸리티, OS설치일시, SystemUtility
```
