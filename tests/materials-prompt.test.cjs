const test = require('node:test'), assert = require('node:assert/strict');
const {build, endings} = require('../assets/materials-prompt.js');
const input = {unit:'가상 단원',goal:'함수의 의미를 설명한다.',format:'개념 퀴즈',level:'표준',tool:'아무 도구나'};
test('요청문에 입력값·개인정보 보호 문장·도구별 마지막 문장 포함', () => {
  for (const [tool, ending] of Object.entries(endings)) {
    const result = build({...input, tool}); assert.deepEqual(result.errors, {});
    assert.equal(result.text.split('\n').at(-1), ending);
    assert.ok(result.text.includes('학생 개인정보를 사용하지 마세요'));
    for (const key of ['unit','goal','format','level']) assert.ok(result.text.includes(input[key]));
  }
});
test('직접 입력, 공백과 글자 수 경계 검사', () => {
  for (const [key,limit] of [['unit',100],['goal',1000],['format',100],['level',50]]) {
    for (const value of ['', '   ', '가'.repeat(limit+1)]) assert.ok(build({...input,[key]:value}).errors[key]);
    assert.deepEqual(build({...input,[key]:'가'.repeat(limit)}).errors, {});
  }
  assert.ok(build({...input,format:'가상 토론 활동',level:'기초부터 표준까지'}).text.includes('가상 토론 활동'));
});
test('저장 키·버전·백업 이름 유지, 요청문 모듈은 저장·네트워크 호출 없음', () => {
  const fs=require('node:fs'), storage=require('../assets/storage.js');
  assert.equal(storage.KEY,'puli-process.workspace'); assert.equal(storage.example().version,7);
  assert.ok(fs.readFileSync('assets/storage.js','utf8').includes('puli-process-backup'));
  assert.doesNotMatch(fs.readFileSync('assets/materials-prompt.js','utf8'), /localStorage|store\.save|fetch\(|XMLHttpRequest|WebSocket/);
});
