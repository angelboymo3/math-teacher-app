import React from 'react';
import { AbsoluteFill, Easing, Img, Series, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { useFonts } from './Root.jsx';
import { DEPLOY_URL } from './data.js';
import { FPS, SLOGAN, TRAILER_SCENES } from './trailerData.js';

const C = { paper: '#FAF6EC', green: '#215844', peach: '#EFB58F', soft: '#EEF0E6', peachSoft: '#F7E5D6' };
const BODY = 'Pretendard, "Malgun Gothic", sans-serif';
const HEAD = '"Gowun Dodum", Pretendard, sans-serif';
const sec = s => Math.round(s * FPS);
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const ease = Easing.out(Easing.cubic);

const useIn = (at, dur = 14) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [sec(at), sec(at) + dur], [0, 1], { ...clamp, easing: ease });
  return { opacity: p, transform: `translateY(${(1 - p) * 22}px)` };
};

const Paper = ({ children }) => (
  <AbsoluteFill style={{ background: C.paper, fontFamily: BODY, color: C.green,
    backgroundImage: 'linear-gradient(rgba(33,88,68,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(33,88,68,0.06) 1px, transparent 1px)',
    backgroundSize: '24px 24px' }}>
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 8, background: C.green }} />
    {children}
  </AbsoluteFill>
);

const Logo = ({ size = 56 }) => (
  <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
    {[6, 15, 24].flatMap(y => [6, 15, 24].map(x => <circle key={x + '-' + y} cx={x} cy={y} r="2.6" fill={x === 24 && y === 24 ? C.peach : C.green} />))}
  </svg>
);

const TopBar = ({ right }) => (
  <div style={{ position: 'absolute', top: 28, left: 60, right: 60, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 24 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}><Logo size={34} /><span style={{ fontWeight: 600 }}>수학 쌤그리드 (SsamGrid)</span></div>
    <div style={{ fontWeight: 600 }}>{right}</div>
  </div>
);

const Subtitle = ({ text }) => (
  <div style={{ position: 'absolute', left: 60, right: 60, bottom: 62, height: 110, display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: C.green, color: C.paper, borderRadius: 14, padding: '0 40px', textAlign: 'center', fontSize: 40, fontWeight: 600, lineHeight: 1.3 }}>{text}</div>
);

const useSub = subs => {
  const f = useCurrentFrame();
  const hit = subs.find(([a, b]) => f >= sec(a) && f < sec(b));
  return hit ? hit[2] : null;
};

// 스크린샷 일부를 잘라 보여 주는 칸. y 에서 y2 로 천천히 내려간다.
const Shot = ({ img, x, y, y2, scale, W = 1000, H = 620, at = 0.6, dur = 6 }) => {
  const f = useCurrentFrame();
  const style = useIn(at, 16);
  const top = interpolate(f, [sec(at + 0.8), sec(at + dur)], [y, y2], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  return (
    <div style={{ position: 'absolute', right: 60, top: 190, width: W, height: H, overflow: 'hidden', background: '#fff', border: `3px solid ${C.green}`, borderRadius: 10, ...style }}>
      <Img src={staticFile('screenshots/' + img)} style={{ position: 'absolute', left: -x * scale, top: -top * scale, width: 1280 * scale }} />
    </div>
  );
};

const NOTES = [
  { t: '평가 계획\n(문서 파일)', x0: 130, y0: 520, r0: -9, x1: 130, y1: 560 },
  { t: '수행평가 점수\n(표 파일)', x0: 520, y0: 600, r0: 6, x1: 450, y1: 560 },
  { t: '반별 진도\n(손글씨 메모)', x0: 900, y0: 470, r0: -5, x1: 770, y1: 560 },
  { t: '수업자료\n(링크 모음)', x0: 1290, y0: 590, r0: 8, x1: 1090, y1: 560 },
  { t: '시험 범위\n(메모)', x0: 1560, y0: 440, r0: -7, x1: 1410, y1: 560 },
  { t: '프린트\n(여러 장)', x0: 330, y0: 760, r0: 11, x1: 290, y1: 730 },
  { t: '즐겨찾기\n(저장한 주소)', x0: 1130, y0: 780, r0: -10, x1: 610, y1: 730 }
];

const Hook = () => {
  const f = useCurrentFrame();
  const who = useIn(0.2), hero = useIn(0.8);
  const sub = useSub([[0.5, 4.5, '고등학교 수학 선생님, 수업 준비가 여기저기 흩어져 있지 않나요?'], [4.5, 9, '평가 계획, 점수, 진도, 수업자료, 시험 범위가 따로 놀고 있다면']]);
  const gather = interpolate(f, [sec(6), sec(8.2)], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  return (
    <Paper>
      <TopBar right="수학 교사를 위한 앱" />
      <div style={{ position: 'absolute', left: 80, top: 100, fontSize: 40, fontWeight: 700, ...who }}>
        <span style={{ background: C.peach, padding: '2px 16px', borderRadius: 8 }}>고등학교 수학 선생님을 위한</span>
      </div>
      <div style={{ position: 'absolute', left: 80, top: 180, fontFamily: HEAD, fontSize: 96, lineHeight: 1.1, ...hero }}>학기마다 흩어지는<br />수업 준비</div>
      {NOTES.map((n, i) => {
        const st = useIn(1.4 + i * 0.35);
        const x = n.x0 + (n.x1 - n.x0) * gather, y = n.y0 + (n.y1 - n.y0) * gather, r = n.r0 * (1 - gather);
        return (
          <div key={i} style={{ position: 'absolute', left: x, top: y, width: 250, padding: '16px 14px', textAlign: 'center', whiteSpace: 'pre-line', fontSize: 28, fontWeight: 600, lineHeight: 1.35,
            background: i % 2 ? C.peachSoft : '#fff', border: `2px ${gather > 0.9 ? 'dashed' : 'solid'} ${C.green}`, borderRadius: 6, boxShadow: '4px 6px 0 rgba(33,88,68,0.10)',
            opacity: st.opacity, transform: `translateY(${(1 - st.opacity) * 22}px) rotate(${r}deg)` }}>{n.t}</div>
        );
      })}
      {sub && <Subtitle text={sub} />}
    </Paper>
  );
};

const Tabs = () => {
  const a = useIn(0.3), b = useIn(1.2);
  const sub = useSub([[0.5, 3, '수학 쌤그리드는 한 학기 운영을 한 노트에 모았습니다.'], [3, 6, '평가 계획 · 수행평가 · 수업자료 · 정기고사']]);
  return (
    <Paper>
      <TopBar right="수학 쌤그리드" />
      <div style={{ position: 'absolute', left: 60, top: 150, width: 760, ...a }}>
        <Logo size={96} />
        <div style={{ fontFamily: HEAD, fontSize: 60, lineHeight: 1.25, marginTop: 24 }}>{SLOGAN[0]}<br />{SLOGAN[1]}</div>
      </div>
      <div style={{ position: 'absolute', left: 60, top: 600, display: 'flex', gap: 12, flexWrap: 'wrap', width: 800 }}>
        {['평가 계획', '수행평가', '수업자료', '정기고사'].map((t, i) => { const st = useIn(2 + i * 0.5);
          return <div key={t} style={{ padding: '10px 22px', border: `2px solid ${C.green}`, borderRadius: '10px 10px 0 0', background: i === 0 ? C.peachSoft : C.paper, fontSize: 30, fontWeight: 700, ...st }}>{t}</div>; })}
      </div>
      <Shot img="app-example.png" x={0} y={20} y2={20} scale={0.83} at={0.8} dur={1} />
      <Subtitle text={sub} />
    </Paper>
  );
};

const Feature = ({ s }) => {
  const tag = useIn(0.1), head = useIn(0.3);
  const sub = useSub(s.subs);
  return (
    <Paper>
      <TopBar right="수학 쌤그리드" />
      <div style={{ position: 'absolute', left: 60, top: 100, width: 800, ...tag }}>
        <span style={{ background: C.green, color: C.paper, padding: '4px 18px', borderRadius: 8, fontSize: 30, fontWeight: 700 }}>{s.tag}</span>
      </div>
      <div style={{ position: 'absolute', left: 60, top: 170, width: 740, fontFamily: HEAD, fontSize: 54, lineHeight: 1.25, whiteSpace: 'pre-line', ...head }}>{s.heading}</div>
      <div style={{ position: 'absolute', left: 60, top: 480, width: 740 }}>
        {s.bullets.map((b, i) => { const st = useIn(1 + i * 0.7);
          return <div key={b} style={{ marginBottom: 18, padding: '12px 22px', border: `2px dashed ${C.green}`, borderRadius: 12, background: i % 2 ? C.paper : C.peachSoft, fontSize: 28, fontWeight: 600, ...st }}>{b}</div>; })}
      </div>
      <Shot img={s.img} {...s.panel} dur={s.sec - 1.6} />
      {sub && <Subtitle text={sub} />}
    </Paper>
  );
};

const End = () => {
  const a = useIn(0.3), b = useIn(1.6), c = useIn(2.4);
  const sub = useSub([[0.5, 3.5, '학생 정보는 서버 없이 내 브라우저에만 저장됩니다.'], [3.5, 7, '수학 쌤그리드 — 수학 교사를 위한 한 학기 운영 노트']]);
  return (
    <Paper>
      <TopBar right="지금 열어 보세요" />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 130, textAlign: 'center', ...a }}>
        <Logo size={110} />
        <div style={{ fontFamily: HEAD, fontSize: 84, lineHeight: 1.2, marginTop: 20 }}>{SLOGAN[0]}<br />{SLOGAN[1]}</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 610, textAlign: 'center', ...b }}>
        <div style={{ fontSize: 30, fontWeight: 600 }}>배포 주소</div>
        <div style={{ display: 'inline-block', marginTop: 10, padding: '10px 36px', border: `3px dashed ${C.green}`, borderRadius: 14, background: C.peachSoft, fontFamily: HEAD, fontSize: 58 }}>{DEPLOY_URL}</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 790, textAlign: 'center', fontSize: 30, fontWeight: 600, ...c }}>JSON으로 내보내고 가져오기 · 로그인 없이 바로 사용</div>
      {sub && <Subtitle text={sub} />}
    </Paper>
  );
};

export const TrailerVideo = () => {
  useFonts();
  return (
    <Series>
      {TRAILER_SCENES.map((s, i) => (
        <Series.Sequence key={i} durationInFrames={sec(s.sec)}>
          {s.kind === 'hook' ? <Hook /> : s.kind === 'tabs' ? <Tabs /> : s.kind === 'end' ? <End /> : <Feature s={s} />}
        </Series.Sequence>
      ))}
    </Series>
  );
};
