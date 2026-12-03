const test = require('node:test'), assert = require('node:assert/strict');
const { Store, empty, example, parse } = require('../assets/storage.js');
const { Semesters } = require('../assets/semesters.js');
const { Courses } = require('../assets/courses.js');
function setup(initial = empty()) {
  let raw = initial === null ? null : JSON.stringify(initial), fail = false, n = 0;
  const store = new Store(() => ({ getItem: () => raw, setItem: (_, v) => { if (fail) throw Error('blocked'); raw = v; } }));
  store.load(); const id = () => `virtual-${++n}`;
  return { store, semesters: new Semesters(store, id), courses: new Courses(store, id), raw: () => raw, fail: () => { fail = true; } };
}
const input = (name = '가상 과목') => ({ name, grade: ' 1학년 ', classCount: '3' });
test('two semesters isolate courses, permit cross-semester names and roundtrip all data', () => {
  const s = setup(); s.semesters.add('가상 학기 1'); const first = s.store.data.selectedSemesterId;
  s.courses.add(first, input(' 공통 가상 과목 ')); const course = s.store.data.selectedCourseId;
  s.courses.add(first, input('두 번째 가상 과목'));
  s.semesters.add('가상 학기 2'); const second = s.store.data.selectedSemesterId;
  s.courses.add(second, input('공통 가상 과목'));
  assert.throws(() => s.courses.select(second, course));
  assert.throws(() => s.courses.add(first, input()));
  s.semesters.select(first); s.courses.select(first, course);
  const saved = s.store.data; s.store.load(); assert.deepEqual(s.store.data, saved);
  const target = setup(); target.store.save(parse(s.raw())); assert.deepEqual(target.store.load(), saved);
  assert.equal(saved.semesters[0].courses.length, 2); assert.equal(saved.semesters[1].courses.length, 1);
  assert.equal(saved.semesters[0].courses[0].grade, '1학년');
});
test('duplicate and blank fields and invalid class counts are rejected without changes', () => {
  const s = setup(); s.semesters.add('가상 학기'); const id = s.store.data.selectedSemesterId;
  s.courses.add(id, input()); const before = s.raw();
  for (const value of [input(' 가상 과목 '), input(' '), { ...input('새 과목'), grade: ' ' }, ...['', 0, -1, 1.5, 'abc', 2 ** 32, Infinity, Number.MAX_SAFE_INTEGER + 1].map(classCount => ({ ...input('새 과목'), classCount }))]) {
    assert.throws(() => s.courses.add(id, value)); assert.equal(s.raw(), before);
  }
});
test('edit retains IDs and units, long names survive, deletion selects first then empty', () => {
  const s = setup(example()), sid = s.store.data.selectedSemesterId, cid = s.store.data.selectedCourseId;
  s.courses.edit(sid, cid, input('긴 가상 이름'.repeat(100)));
  assert.equal(s.store.data.semesters[0].courses[0].units.length, 3);
  assert.equal(s.store.data.semesters[0].courses[0].name.length, 700);
  s.courses.add(sid, input()); s.courses.remove(sid, s.store.data.selectedCourseId);
  assert.equal(s.store.data.selectedCourseId, cid); s.courses.remove(sid, cid);
  assert.equal(s.store.data.selectedCourseId, null); assert.equal(s.store.data.semesters[0].courses.length, 0);
});
test('failed create/edit/delete/select keep storage and memory unchanged', () => {
  const s = setup(example()), sid = s.store.data.selectedSemesterId, cid = s.store.data.selectedCourseId;
  s.courses.add(sid, input()); const before = s.raw(), snapshot = s.store.data; s.fail();
  for (const run of [() => s.courses.add(sid, input('새 과목')), () => s.courses.edit(sid, cid, input('수정')), () => s.courses.select(sid, cid), () => s.courses.remove(sid, cid)]) {
    assert.throws(run); assert.equal(s.raw(), before); assert.equal(s.store.data, snapshot);
  }
});
test('only missing storage seeds examples; old stores and imports stay empty', () => {
  for (const initial of [null]) {
    const s = setup(initial); assert.deepEqual(s.store.data, example());
    s.semesters.remove(s.store.data.selectedSemesterId); assert.deepEqual(s.store.load(), empty());
  }
  for (const version of [1, 2]) {
    const s = setup(null); s.store.save(parse(JSON.stringify({ ...empty(), version })));
    assert.deepEqual(s.store.load(), empty());
  }
  assert.deepEqual(setup(empty()).store.data, empty());
  assert.deepEqual(setup({ ...empty(), version: 1 }).store.data, empty());
});
