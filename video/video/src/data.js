// 과정 영상에 쓰는 내용. 시킨 말은 prompts.md, 바꾼 이유는 CHECKLIST.md 의 문장 그대로다.
// (npm run verify 가 두 파일에 이 문장이 실제로 있는지 확인한다)
export const FPS = 30;

export const SCENES = [
  { kind: 'intro', sec: 20 },
  {
    kind: 'compare', sec: 35, no: 1, title: '모눈 노트 디자인',
    prompt: ['배경에 아주 연한 모눈 무늬(CSS로). 글씨가 읽기 어려워지면 안 돼.'],
    before: { img: '08-before-notebook-base-desktop.png', x: 60, y: 20, scale: 0.75, caption: '처음: 짙은 녹색과 흰색 위주, 같은 글꼴, 모눈 없는 단색 바탕' },
    after: { img: '08-after-notebook-base-desktop.png', x: 60, y: 20, scale: 0.75, caption: '바꾼 것: 종이색·짙은 녹색·살구색, 본문 Pretendard + 제목 고운돋움, 연한 모눈 배경' },
    reason: ['짙은 녹색과 흰색 위주라 단조로워서', '빈 공간이 너무 휑해서 앱 이름 "쌤그리드"에 맞춰 연한 모눈 무늬를 넣었다.'],
    at: { prompt: 1, before: 6, after: 13, reason: 21 },
    subs: [
      [1.5, 6, 'AI에게 이렇게 요청했습니다.'],
      [6, 13, '처음에는 짙은 녹색과 흰색 위주의 단조로운 화면이었습니다.'],
      [13, 21, '종이색·녹색·살구색, 두 가지 글꼴, 연한 모눈 배경으로 바꿨습니다.'],
      [21, 34, '단조로웠고, 빈 공간이 휑해서 "쌤그리드" 이름에 맞춰 모눈 무늬를 넣었습니다.']
    ],
    evidence: 'CHECKLIST 색·글꼴·배경 줄  |  캡처 08-before / 08-after-notebook-base'
  },
  {
    kind: 'compare', sec: 30, no: 2, title: '앱 이름',
    prompt: ["화면에 보이는 이름을 '풀이과정'에서 '수학 쌤그리드 (SsamGrid)'로 바꿔 줘.", '저장소 이름, 배포 주소, 폴더 이름, localStorage 저장 키 등 내부 이름은 바꾸지 마.'],
    before: { img: '04-before-rename.png', x: 60, y: 20, scale: 0.75, caption: '처음: 앱 이름 "풀이과정", 부제 "한 학기의 수업을, 한 권의 노트에."' },
    after: { img: '05-after-rename.png', x: 60, y: 20, scale: 0.75, caption: '바꾼 것: "수학 쌤그리드 (SsamGrid)", "수학 교사를 위한 한 학기 운영 노트"' },
    reason: ['학교 수업·평가를 한 격자(그리드)에 정리한다는 뜻을 담고 싶었다.'],
    at: { prompt: 1, before: 6, after: 12, reason: 18 },
    subs: [
      [1.5, 6, '이름만 바꾸고 내부 이름은 건드리지 못하게 선을 그었습니다.'],
      [6, 12, '처음 이름은 "풀이과정"이었습니다.'],
      [12, 18, '"수학 쌤그리드 (SsamGrid)"로 바꿨습니다.'],
      [18, 29, '수업·평가를 한 격자에 정리한다는 뜻을 담고 싶었습니다.']
    ],
    evidence: 'CHECKLIST 이름 줄  |  캡처 04-before-rename / 05-after-rename'
  },
  {
    kind: 'compare', sec: 30, no: 3, title: '세특 기록 탭 제거',
    prompt: ['세특 기록 탭을 아예 뺄 순 없어?'],
    before: { img: '24-before-tabs-5-desktop.png', x: 60, y: 500, scale: 1, caption: '처음: 탭 5개. 세특 기록은 "첫 버전 · 준비 중" 빈 화면' },
    after: { img: '24-after-tabs-4-desktop.png', x: 60, y: 500, scale: 1, caption: '바꾼 것: 세특 기록 탭을 삭제해 탭 4개' },
    reason: ['세특은 단순하게 하기엔 무리가 있다. (역량, 수행평가, 태도 등 다양한 영역에서 입력되어야 하는데 지금의 기능으로는 아직 부족한 것 같아서)'],
    at: { prompt: 1, before: 6, after: 12, reason: 18 },
    subs: [
      [1.5, 6, '만들다 만 탭을 그대로 두지 않고, 빼 달라고 물어봤습니다.'],
      [6, 12, '처음에는 탭이 5개였고, 세특 기록은 준비 중이었습니다.'],
      [12, 18, '세특 기록 탭을 삭제해 탭 4개가 됐습니다.'],
      [18, 29, '세특은 다양한 영역을 입력해야 해서 지금 기능으로는 아직 부족합니다.']
    ],
    evidence: 'CHECKLIST 탭 구성 줄  |  캡처 24-before-tabs-5 / 24-after-tabs-4'
  },
  {
    kind: 'compare', sec: 30, no: 4, title: '빈 화면과 네모 친구',
    prompt: ['캐릭터는 직접 코드(SVG)로 그린 오리지널이어야 해. 기존 만화·게임·브랜드 캐릭터를 닮으면 안 돼.', '어떤 기존 캐릭터·마스코트·로고를 닮지 않게 한다.'],
    before: { img: '10-before-notebook-empty-plan-desktop.png', x: 60, y: 600, scale: 0.75, caption: '처음: 빈 화면에 안내 문구만' },
    after: { img: '10-after-notebook-empty-plan-desktop.png', x: 60, y: 640, scale: 0.75, caption: '바꾼 것: 점선 메모 칸, 탭마다 수학 기호, 직접 그린 네모 친구' },
    reason: ['빈 화면은 오류상태가 아니고 내가 직접 입력해야하는 창이라는 걸 안내하기 위해서.'],
    at: { prompt: 1, before: 6, after: 12, reason: 18 },
    subs: [
      [1.5, 6, '캐릭터는 직접 그린 오리지널이어야 한다고 못 박았습니다.'],
      [6, 12, '처음 빈 화면은 안내 문구만 있었습니다.'],
      [12, 18, '점선 메모 칸과 수학 기호, 직접 그린 네모 친구를 넣었습니다.'],
      [18, 29, '빈 화면은 오류가 아니라, 내가 직접 입력하는 창이라는 걸 알려 줍니다.']
    ],
    evidence: 'CHECKLIST 빈 화면 줄  |  캡처 10-before / 10-after-notebook-empty-plan'
  },
  { kind: 'outro', sec: 20 }
];

export const INTRO_SUBS = [
  [1, 6, ['수학 쌤그리드(SsamGrid)', '수학 교사를 위한 한 학기 운영 노트']],
  [6, 12, ['평가 계획 · 수행평가 · 수업자료 · 정기고사를', '한 곳에 모았습니다.']],
  [12, 19.5, ['매 학기 반복되는 수업 준비를 AI와 함께 편리하게 시작해봅니다.', '사용자 기준으로 만들었습니다.']]
];

export const OUTRO_RULES = [
  ['큰 작업은 계획부터', '새 데이터 구조나 새 탭은 계획만 받고 검토한 뒤 승인했습니다.'],
  ['한 번에 한 단계씩', '단계마다 수정 전 캡처, 구현, 확인, 수정 후 캡처, 커밋 순서로 했습니다.'],
  ['학생 정보는 가상 자료만', '학생 데이터는 브라우저에만 저장하고, 예시는 가상 자료만 씁니다.'],
  ['중요한 부분은 건드리지 못하게', '저장 키·내부 이름은 바꾸지 말고 기록은 지우지 말라고 선을 그었습니다.']
];
export const DEPLOY_URL = 'angelboymo3.github.io/math-teacher-app';
export const sceneFrames = s => Math.round(s.sec * FPS);
export const TOTAL_FRAMES = SCENES.reduce((a, s) => a + sceneFrames(s), 0);
