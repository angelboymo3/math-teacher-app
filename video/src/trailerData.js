// 트레일러에 쓰는 내용. 화면 설명은 앱에 실제로 있는 기능만 쓴다.
export const FPS = 30;
export const SLOGAN = ['평가 계획부터 진도, 점수,', '수업자료까지 한 격자에'];

export const TRAILER_SCENES = [
  { kind: 'hook', sec: 9 },
  { kind: 'tabs', sec: 6 },
  {
    kind: 'feature', sec: 7, tag: '수업자료', heading: '수업자료 링크도,\nAI에 맡길 요청문도 한곳에',
    bullets: ['링크를 단원에 연결해 보관', '요청문 만들기로 AI에 붙여 넣을 문장 완성', '학생 개인정보를 쓰지 않는 문장 포함'],
    img: 'trailer-materials.png', panel: { x: 60, y: 870, y2: 1500, scale: 0.85 },
    subs: [[0.5, 3.5, '쓰던 수업자료 링크를 단원에 연결해 보관하고,'], [3.5, 6.8, '비슷한 자료를 AI에 요청할 문장도 만들어 줍니다.']]
  },
  {
    kind: 'feature', sec: 6, tag: '정기고사 · 진도 격자', heading: '반마다 어디까지 나갔는지 한눈에',
    bullets: ['반 × 단원 격자', '미시작 · 진행 중 · 완료 표시', '칸마다 메모'],
    img: 'trailer-exams.png', panel: { x: 60, y: 1060, y2: 1060, scale: 0.85 },
    subs: [[0.5, 3.5, '반마다 단원 진도를 한 표에서 확인하고,'], [3.5, 5.8, '칸을 눌러 상태와 메모를 바꿉니다.']]
  },
  {
    kind: 'feature', sec: 5, tag: '수행평가', heading: '수행평가 점수를 반별 격자에 바로 입력',
    bullets: ['평가영역별 만점 안에서 입력', '소수점 점수도 가능', '번호형 가상 학생으로 관리'],
    img: 'trailer-performance.png', panel: { x: 60, y: 925, y2: 925, scale: 0.85 },
    subs: [[0.5, 4.8, '평가영역별 점수를 반별 격자에 입력합니다.']]
  },
  {
    kind: 'feature', sec: 5, tag: '정기고사', heading: '시험 일정과 범위를 단원으로 정리',
    bullets: ['시험 날짜와 범위 단원 선택', '범위 메모 한 줄'],
    img: 'trailer-exams.png', panel: { x: 80, y: 850, y2: 850, scale: 1.15 },
    subs: [[0.5, 4.8, '시험 일정과 범위를 단원 선택으로 정리합니다.']]
  },
  { kind: 'end', sec: 7 }
];

export const TRAILER_FRAMES = TRAILER_SCENES.reduce((a, s) => a + Math.round(s.sec * FPS), 0);
export const TRAILER_TEXT = SLOGAN.join('') + TRAILER_SCENES.map(s => (s.tag || '') + (s.heading || '')).join('') + '학기마다 흩어지는 수업 준비 고등학교 수학 선생님을 위한 수학 쌤그리드 배포 주소 한 학기 운영 노트';
