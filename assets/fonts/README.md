# 로컬 글꼴 안내

앱은 이 폴더의 글꼴만 읽습니다. 외부 CDN, Google Fonts API, 외부 CSS를 요청하지 않습니다. 모든 글꼴은 `font-display: swap`으로 연결해 로딩 중이거나 실패한 경우 시스템 고딕을 표시합니다.

| 글꼴 | 배포 버전 | 굵기 | WOFF2 파일 수 | 합계 바이트 |
| --- | --- | --- | --- | --- |
| Pretendard | 공식 v1.3.9 | 400·600·700 | 3 | 2,342,904 |
| 고운돋움 | Fontsource 5.3.0 / Google Fonts v12 | Regular 400 | 96 | 1,741,192 |
| 합계 | | | 99 | 4,084,096 |

Pretendard 개별 파일: Regular 765,892바이트, SemiBold 785,856바이트, Bold 791,156바이트. 전체 글꼴은 약 4.08MB(3.90MiB)입니다. 고운돋움은 글자 범위별 조각 파일이며 실제 사용한 글자가 있는 조각만 읽습니다. 특정 화면의 글자만 남기지 않아 이후 다른 한글 이름도 입력할 수 있습니다. 파일별 크기와 SHA-256 확인값은 `manifest.json`에 기록했습니다.

## 출처와 라이선스

- Pretendard: https://github.com/orioncactus/pretendard/tree/v1.3.9/packages/pretendard/dist/web/static/woff2
- Pretendard 라이선스 원문: https://github.com/orioncactus/pretendard/blob/v1.3.9/LICENSE → `Pretendard-LICENSE.txt`
- 고운돋움 원저작자: https://github.com/yangheeryu/Gowun-Dodum
- WOFF2 배포본: https://registry.npmjs.org/@fontsource/gowun-dodum/-/gowun-dodum-5.3.0.tgz
- 고운돋움 라이선스 원문: 배포본 `package/LICENSE` → `GowunDodum-OFL.txt`
- 고운돋움 메타데이터 원본: `GowunDodum-metadata.json` (Google Fonts 배포 버전 v12)

두 글꼴은 SIL Open Font License 1.1입니다. 저작권·라이선스 안내를 함께 보존하면 상업적 앱 사용과 앱에 포함한 재배포가 가능합니다. 글꼴 파일 자체만 판매할 수는 없으며, 글꼴에는 해당 라이선스가 계속 적용됩니다. 글꼴 바이너리는 수정하지 않았습니다. 고운돋움 연결 CSS만 로컬 경로와 WOFF2 전용으로 정리했습니다.

`.gowun-font.tgz`는 내려받은 임시 압축 파일입니다. 필요한 WOFF2, 연결 CSS, 라이선스와 메타데이터를 이 폴더에 옮겼으므로 앱 실행·배포에는 필요하지 않습니다. 사용자의 삭제 확인 전까지 로컬에 보관하며 Git에서는 제외합니다.
