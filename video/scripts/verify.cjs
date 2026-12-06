// 영상에 쓴 "시킨 말"과 "바꾼 이유"가 prompts.md / CHECKLIST.md 에 실제로 있는지 확인한다.
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..', '..');
const norm = t => t.replace(/[“”"]/g, '"').replace(/[‘’']/g, "'").replace(/\s+/g, ' ');
const prompts = norm(fs.readFileSync(path.join(root, 'prompts.md'), 'utf8'));
const checklist = norm(fs.readFileSync(path.join(root, 'CHECKLIST.md'), 'utf8'));
const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'data.js'), 'utf8');
const scenes = new Function(src.replace(/export /g, '').replace(/^.*import.*$/gm, '') + '; return SCENES;')();
let bad = 0;
for (const s of scenes.filter(x => x.kind === 'compare')) {
  for (const p of s.prompt) if (!prompts.includes(norm(p))) { bad++; console.error(`[비교 ${s.no}] prompts.md에 없는 시킨 말: ${p}`); }
  for (const r of s.reason) if (!checklist.includes(norm(r))) { bad++; console.error(`[비교 ${s.no}] CHECKLIST.md에 없는 이유: ${r}`); }
  for (const k of ['before', 'after']) if (!fs.existsSync(path.join(root, 'screenshots', s[k].img))) { bad++; console.error(`[비교 ${s.no}] 없는 캡처: ${s[k].img}`); }
}
if (bad) { console.error(`확인 실패 ${bad}건`); process.exit(1); }
console.log('확인 통과: 시킨 말·이유·캡처가 모두 저장소 파일과 일치합니다.');
