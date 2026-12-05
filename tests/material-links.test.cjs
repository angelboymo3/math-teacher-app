const test = require('node:test'), assert = require('node:assert/strict');
const { Store, example, parse } = require('../assets/storage.js');
const { MaterialLinks } = require('../assets/material-links.js');
const { Units } = require('../assets/units.js');
const { Courses } = require('../assets/courses.js');
function setup() {
  let raw = JSON.stringify(example()), fail = false, n = 0;
  const store = new Store(() => ({ getItem: () => raw, setItem: (_, value) => { if (fail) throw Error('blocked'); raw = value; } }));
  store.load();
  return { store, links: new MaterialLinks(store, () => 'virtual-link-' + ++n), raw: () => raw, fail: value => fail = value };
}
const sid = 'example-semester', cid = 'example-course';
const input = () => ({ title: ' 가상 자료 ', url: ' https://example.com/math ', unitId: 'example-unit-0', memo: ' 메모 ' });
const course = s => s.store.data.semesters[0].courses[0];
test('링크 수정은 번호 유지, 재열기와 백업 왕복', () => {
  const s = setup(), draft = input(), before = s.raw(); draft.title = '바꾼 초안'; assert.equal(s.raw(), before);
  s.links.save(sid, cid, null, draft); const id = course(s).materialLinks[0].id;
  s.links.save(sid, cid, id, { ...input(), unitId: null });
  assert.deepEqual(course(s).materialLinks[0], { id, title: '가상 자료', url: 'https://example.com/math', unitId: null, memo: '메모' });
  assert.deepEqual(parse(s.raw()), s.store.load()); s.links.remove(sid, cid, id); assert.equal(course(s).materialLinks.length, 0);
});
test('링크 저장·삭제·단원 삭제 실패는 원본과 초안을 유지한다', () => {
  const s = setup(); s.links.save(sid, cid, null, input()); const id = course(s).materialLinks[0].id;
  const raw = s.raw(), snapshot = s.store.data, draft = input(), copy = structuredClone(draft); s.fail(true);
  for (const action of [() => s.links.save(sid, cid, null, draft), () => s.links.save(sid, cid, id, draft), () => s.links.remove(sid, cid, id), () => new Units(s.store).remove(sid, cid, draft.unitId)]) {
    assert.throws(action); assert.equal(s.raw(), raw); assert.equal(s.store.data, snapshot); assert.deepEqual(draft, copy);
  }
});
test('주소와 길이 검사는 입력·백업이 공유하고 해당 입력칸을 알려준다', () => {
  const s = setup();
  for (const [field, values] of Object.entries({ title: ['', '가'.repeat(101)], url: ['javascript:alert(1)', 'http://example.com', 'https://', 'https://bad host', 'https://example.com/\nabc', 'https://example.com/' + 'a'.repeat(2048)], memo: ['가'.repeat(501)], unitId: ['foreign'] })) {
    for (const value of values) {
      const draft = { ...input(), [field]: value }, before = s.raw();
      assert.throws(() => s.links.save(sid, cid, null, draft), error => error.field === field);
      const d = example(); d.semesters[0].courses[0].materialLinks = [{ id: 'virtual-invalid', ...draft }];
      assert.throws(() => parse(JSON.stringify(d))); assert.equal(s.raw(), before);
    }
  }
});
test('과목 분리와 오래된 선택 보호, 단원 삭제는 해당 연결만 해제', () => {
  const s = setup(); s.links.save(sid, cid, null, input());
  s.links.save(sid, cid, null, { ...input(), unitId: 'example-unit-1' });
  new Units(s.store).remove(sid, cid, 'example-unit-0');
  assert.deepEqual(course(s).materialLinks.map(x => x.unitId), [null, 'example-unit-1']);
  new Courses(s.store, (() => { let n=0; return () => 'virtual-course-' + ++n; })()).add(sid, { name: '가상 다른 과목', grade: '1학년', classCount: 1 });
  assert.equal(s.store.data.semesters[0].courses[1].materialLinks.length, 0);
  assert.throws(() => s.links.save(sid, cid, null, input())); assert.equal(course(s).materialLinks.length, 2);
});
