# 📅 AhBi_OS_Install_Date

A lightweight Windows utility dedicated to modifying OS installation date and time (`InstallDate` / `InstallTime`) in the HKLM Registry with real-time verification.

## 👤 제작자 및 공식 채널 안내
- **개발자**: AhBiYout
- **저작권**: AhBiYout
- **GitHub 저장소**: [https://github.com/AhBiYout-all](https://github.com/AhBiYout-all) ([AhBi_OS_Install_Date](https://github.com/AhBiYout-all/AhBi_OS_Install_Date))
- **공식 구글 블로그**: [https://ahbiyoutvibe.blogspot.com/](https://ahbiyoutvibe.blogspot.com/)
- **소속**: [https://www.cisnet.co.kr](https://www.cisnet.co.kr)
- **소속회사**: (주)청운정보시스템 (cisnet.co.kr)

## 🚀 주요 기능
- **레지스트리 정밀 수정**: `HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion`의 `InstallDate` (`REG_DWORD`)와 `InstallTime` (`REG_QWORD`)을 동시에 갱신합니다.
- **즉시 무결성 검증**: 변경 직후 레지스트리를 즉시 재조회해 요청 일시와 일치하는지 검증 상태를 표시합니다.
- **GitHub Releases 실시간 자동 업데이트 및 포터블 셀프 교체**: 실행 시 최신 릴리즈를 자동 확인해 팝업창을 띄우며, 사용자가 확인하면 최신 포터블 파일(`AhBi_OS_Install_Date-Portable-*.exe`)을 내려받아 무결성(PE) 검증 후 실행 중인 포터블 파일을 **셀프 교체·재실행**합니다.
- **다국어 및 멀티 테마 지원**: 한국어/영어 전환 및 4종 테마(Midnight Obsidian, Cyber Emerald, Neon Cyberpunk, Frost Ice)를 지원합니다.

## 💻 지원 플랫폼
- **Windows PC (x64)** — Windows 레지스트리 전용 유틸리티이므로 Android(APK) 및 iOS 환경에서는 동작하지 않습니다.

## 📚 공식 문서 (`docs/`)
- **패치 노트**: [`docs/PATCH_NOTES.md`](docs/PATCH_NOTES.md)
- **구글 블로거용 문서 (작성 모드 / HTML 편집 모드)**: [`docs/GOOGLE_BLOGGER_POST.md`](docs/GOOGLE_BLOGGER_POST.md)
- **깃허브용 운영·릴리즈 문서**: [`docs/GITHUB_GUIDE.md`](docs/GITHUB_GUIDE.md)

---
© 1998-2026 AhBiYout. All Rights Reserved.
