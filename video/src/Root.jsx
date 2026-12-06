import React, { useEffect, useState } from 'react';
import { Composition, continueRender, delayRender, staticFile } from 'remotion';
import { ProcessVideo } from './ProcessVideo.jsx';
import { TrailerVideo } from './TrailerVideo.jsx';
import { TRAILER_FRAMES, TRAILER_TEXT } from './trailerData.js';
import { FPS, TOTAL_FRAMES, SCENES, OUTRO_RULES } from './data.js';

// 제목에 쓰는 글자를 미리 불러서, 렌더할 때 글꼴이 바뀌어 보이지 않게 한다.
const HEADING_TEXT = '수학 쌤그리드 SsamGrid 비교 모눈 노트 디자인 앱 이름 세특 기록 탭 제거 빈 화면과 네모 친구 만든 과정 평가 계획 수행평가 수업자료 정기고사 0123456789/'
  + SCENES.map(s => s.title || '').join('') + OUTRO_RULES.map(r => r[0]).join('') + TRAILER_TEXT;

export const useFonts = () => {
  const [handle] = useState(() => delayRender('글꼴 불러오기'));
  useEffect(() => {
    const done = () => continueRender(handle);
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = staticFile('fonts/gowun-dodum.css');
    const faces = [['400', 'Regular'], ['600', 'SemiBold'], ['700', 'Bold']].map(([w, n]) => {
      const f = new FontFace('Pretendard', `url(${staticFile('fonts/Pretendard-' + n + '.woff2')})`, { weight: w });
      document.fonts.add(f); return f.load();
    });
    link.onload = () => Promise.all([...faces, document.fonts.load('400 60px "Gowun Dodum"', HEADING_TEXT)]).then(done, done);
    link.onerror = done;
    document.head.appendChild(link);
  }, [handle]);
};

export const Root = () => (
  <>
    <Composition id="ProcessVideo" component={ProcessVideo} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1920} height={1080} />
    <Composition id="TrailerVideo" component={TrailerVideo} durationInFrames={TRAILER_FRAMES} fps={FPS} width={1920} height={1080} />
  </>
);
