import React from 'react';
import { AbsoluteFill, Easing, Img, Series, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { DEPLOY_URL, FPS, INTRO_SUBS, OUTRO_RULES, SCENES, sceneFrames } from './data.js';
import { useFonts } from './Root.jsx';

const C = { paper: '#FAF6EC', green: '#215844', peach: '#EFB58F', soft: '#EEF0E6', peachSoft: '#F7E5D6', ink: '#1d3b30' };
const BODY = 'Pretendard, "Malgun Gothic", sans-serif';
const HEAD = '"Gowun Dodum", Pretendard, sans-serif';
const sec = s => Math.round(s * FPS);
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };

const useIn = (at, dur = 14) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [sec(at), sec(at) + dur], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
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
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}><Logo size={34} /><span style={{ fontWeight: 600 }}>수학 쌤그리드 · 만든 과정</span></div>
    <div style={{ fontWeight: 600 }}>{right}</div>
  </div>
);

const Subtitle = ({ lines }) => (
  <div style={{ position: 'absolute', left: 60, right: 60, bottom: 62, height: 110, display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: C.green, color: C.paper, borderRadius: 14, padding: '0 40px', textAlign: 'center', fontSize: 40, fontWeight: 600, lineHeight: 1.3 }}>
    <div>{lines.map((l, i) => <div key={i}>{l}</div>)}</div>
  </div>
);
const Evidence = ({ text }) => (
  <div style={{ position: 'absolute', left: 60, right: 60, bottom: 22, fontSize: 20, opacity: 0.75, textAlign: 'center' }}>근거: {text}</div>
);

const useActiveSub = subs => {
  const f = useCurrentFrame();
  const hit = subs.find(([a, b]) => f >= sec(a) && f < sec(b));
  return hit ? hit[2] : null;
};

const Panel = ({ side, data, at, x }) => {
  const style = useIn(at, 16);
  const W = 880, H = 400, s = data.scale;
  const before = side === 'before';
  return (
    <div style={{ position: 'absolute', left: x, top: 146, width: W, ...style }}>
      <div style={{ display: 'inline-block', padding: '6px 20px', borderRadius: 999, fontSize: 26, fontWeight: 700, marginBottom: 10,
        background: before ? C.soft : C.green, color: before ? C.green : C.paper, border: `2px solid ${C.green}` }}>{before ? '고치기 전' : '고친 후'}</div>
      <div style={{ position: 'relative', width: W, height: H, overflow: 'hidden', background: '#fff', border: `3px ${before ? 'dashed' : 'solid'} ${C.green}`, borderRadius: 10 }}>
        <Img src={staticFile('screenshots/' + data.img)} style={{ position: 'absolute', left: -data.x * s, top: -data.y * s, width: 1280 * s }} />
      </div>
      <div style={{ marginTop: 12, fontSize: 25, lineHeight: 1.35, fontWeight: 500 }}>{data.caption}</div>
    </div>
  );
};

const Compare = ({ s }) => {
  const title = useIn(0.2), prompt = useIn(s.at.prompt), reason = useIn(s.at.reason);
  const sub = useActiveSub(s.subs);
  return (
    <Paper>
      <TopBar right={`비교 ${s.no} / 4`} />
      <div style={{ position: 'absolute', top: 62, left: 60, display: 'flex', alignItems: 'baseline', gap: 22, ...title }}>
        <span style={{ fontFamily: HEAD, fontSize: 64, color: C.peach, WebkitTextStroke: '1px ' + C.green }}>{s.no}</span>
        <span style={{ fontFamily: HEAD, fontSize: 58 }}>{s.title}</span>
      </div>
      <Panel side="before" data={s.before} at={s.at.before} x={60} />
      <Panel side="after" data={s.after} at={s.at.after} x={980} />
      <div style={{ position: 'absolute', left: 60, top: 684, width: 900, height: 212, overflow: 'hidden', boxSizing: 'border-box', padding: '16px 26px', border: `2px dashed ${C.green}`, borderRadius: 12, background: C.paper, ...prompt }}>
        <div style={{ display: 'inline-block', background: C.peach, padding: '2px 14px', borderRadius: 8, fontWeight: 700, fontSize: 22, marginBottom: 8 }}>AI에게 시킨 말</div>
        {s.prompt.map((p, i) => <div key={i} style={{ fontSize: 27, fontWeight: 600, lineHeight: 1.38 }}>“{p}”</div>)}
      </div>
      <div style={{ position: 'absolute', left: 980, top: 684, width: 880, height: 212, overflow: 'hidden', boxSizing: 'border-box', padding: '16px 26px', border: `2px solid ${C.green}`, borderRadius: 12, background: C.peachSoft, ...reason }}>
        <div style={{ display: 'inline-block', background: C.green, color: C.paper, padding: '2px 14px', borderRadius: 8, fontWeight: 700, fontSize: 22, marginBottom: 8 }}>바꾼 이유</div>
        {s.reason.map((p, i) => <div key={i} style={{ fontSize: s.reason[0].length > 60 ? 25 : 28, fontWeight: 500, lineHeight: 1.38 }}>{p}</div>)}
      </div>
      {sub && <Subtitle lines={[sub]} />}
      <Evidence text={s.evidence} />
    </Paper>
  );
};

const Intro = () => {
  const f = useCurrentFrame();
  const a = useIn(0.3), b = useIn(1.2), shot = useIn(2);
  const subs = INTRO_SUBS.find(([x, y]) => f >= sec(x) && f < sec(y));
  const tabs = ['평가 계획', '수행평가', '수업자료', '정기고사'];
  return (
    <Paper>
      <TopBar right="만든 과정 소개" />
      <div style={{ position: 'absolute', left: 80, top: 180, ...a }}><Logo size={120} /></div>
      <div style={{ position: 'absolute', left: 80, top: 330, ...b }}>
        <div style={{ fontFamily: HEAD, fontSize: 96, lineHeight: 1.1 }}>수학 쌤그리드</div>
        <div style={{ fontFamily: HEAD, fontSize: 52, marginTop: 6 }}>SsamGrid</div>
        <div style={{ fontSize: 34, marginTop: 22, fontWeight: 600 }}>수학 교사를 위한 한 학기 운영 노트</div>
      </div>
      <div style={{ position: 'absolute', left: 80, top: 650, display: 'flex', gap: 14 }}>
        {tabs.map((t, i) => { const st = useIn(3 + i * 0.7);
          return <div key={t} style={{ padding: '10px 22px', border: `2px solid ${C.green}`, borderRadius: '10px 10px 0 0', background: i === 0 ? C.peachSoft : C.paper, fontSize: 28, fontWeight: 700, ...st }}>{t}</div>; })}
      </div>
      <div style={{ position: 'absolute', right: 80, top: 130, width: 860, height: 700, overflow: 'hidden', border: `3px solid ${C.green}`, borderRadius: 10, background: '#fff', ...shot }}>
        <Img src={staticFile('screenshots/app-example.png')} style={{ position: 'absolute', left: 0, top: 0, width: 860 }} />
      </div>
      {subs && <Subtitle lines={subs[2]} />}
    </Paper>
  );
};

const Outro = () => {
  const f = useCurrentFrame();
  const head = useIn(0.3), shot = useIn(1), url = useIn(1.5);
  return (
    <Paper>
      <TopBar right="마무리" />
      <div style={{ position: 'absolute', left: 60, top: 100, fontFamily: HEAD, fontSize: 56, ...head }}>AI에게 시킨 방식</div>
      <div style={{ position: 'absolute', left: 60, top: 190, width: 1000 }}>
        {OUTRO_RULES.map(([t, d], i) => { const st = useIn(3 + i * 3.5);
          return (
            <div key={t} style={{ marginBottom: 22, padding: '14px 26px', border: `2px dashed ${C.green}`, borderRadius: 12, background: i % 2 ? C.paper : C.peachSoft, ...st }}>
              <div style={{ fontSize: 36, fontWeight: 700 }}><span style={{ color: C.peach, WebkitTextStroke: '0.8px ' + C.green, marginRight: 12 }}>{i + 1}</span>{t}</div>
              <div style={{ fontSize: 26, marginTop: 4 }}>{d}</div>
            </div>); })}
      </div>
      <div style={{ position: 'absolute', right: 60, top: 100, width: 760, height: 590, overflow: 'hidden', border: `3px solid ${C.green}`, borderRadius: 10, background: '#fff', ...shot }}>
        <Img src={staticFile('screenshots/app-example.png')} style={{ position: 'absolute', left: 0, top: 0, width: 760 }} />
      </div>
      <div style={{ position: 'absolute', right: 60, top: 715, width: 760, textAlign: 'center', ...url }}>
        <div style={{ fontSize: 28, fontWeight: 600 }}>배포 주소</div>
        <div style={{ fontFamily: HEAD, fontSize: 37, marginTop: 4 }}>{DEPLOY_URL}</div>
      </div>
      <Subtitle lines={[f < sec(15.5) ? '한 번에 한 단계씩, 선을 그어 가며 고쳐 왔습니다.' : '고치기 전과 후, 바꾼 이유까지 저장소에 남겼습니다.']} />
    </Paper>
  );
};

export const ProcessVideo = () => {
  useFonts();
  return (
    <Series>
      {SCENES.map((s, i) => (
        <Series.Sequence key={i} durationInFrames={sceneFrames(s)}>
          {s.kind === 'intro' ? <Intro /> : s.kind === 'outro' ? <Outro /> : <Compare s={s} />}
        </Series.Sequence>
      ))}
    </Series>
  );
};
