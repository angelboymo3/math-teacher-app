# video 폴더

수학 쌤그리드의 과정 소개 영상과 트레일러를 Remotion(React)으로 만드는 코드입니다. 영상 코드는 AI(Claude)가 작성했습니다.

## 구성

- `src/data.js`: 영상에 쓰는 문장(AI에게 시킨 말, 바꾼 이유, 자막). 시킨 말은 `prompts.md`, 바꾼 이유는 `CHECKLIST.md`의 문장 그대로입니다.
- `src/ProcessVideo.jsx`: 과정 소개 영상(도입, 비교 4개, 마무리)
- `src/Root.jsx`, `src/index.jsx`: 영상 등록과 글꼴 불러오기
- `scripts/verify.cjs`: 영상에 쓴 시킨 말·이유·캡처가 저장소 파일과 같은지 확인
- `scripts/sync.cjs`: `screenshots/`와 `assets/fonts/`의 파일을 `video/public/`으로 복사(커밋하지 않음)
- `assets/app-example.png`: 도입·마무리 장면에 쓰는 현재 앱 화면

## 실행

```
cd video
npm install
npm run verify
npm run render:process
```

결과는 `video/out/process.mp4`에 만들어집니다. `node_modules`, `public`, `out`은 커밋하지 않습니다.
