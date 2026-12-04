const test = require('node:test');
const assert = require('node:assert/strict');
const { KEY, empty, parse, Store } = require('../assets/storage.js');
const { Semesters } = require('../assets/semesters.js');
function setup(initial = empty()) {
  let raw = JSON.stringify(initial), fail = false, number = 0;
  const storage = { getItem: () => raw, setItem: (key, value) => {
    assert.equal(key, KEY);
    if (fail) { const error = new Error(); error.name = 'QuotaExceededError'; throw error; }
    raw = value;
  } };
  const store = new Store(() => storage); store.load();
  return { store, semesters: new Semesters(store, () => `semester-${++number}`), raw: () => raw, fail: value => { fail = value; } };
}
test('create two semesters, select, rename and retain stable identifiers', () => {
  const { store, semesters } = setup();
  semesters.add('  2026학년도 2학기  '); const first = store.data.selectedSemesterId;
  semesters.add('2027학년도 1학기'); const second = store.data.selectedSemesterId;
  assert.notEqual(first, second);
  semesters.select(first);
  semesters.rename(first, '2026학년도 겨울학기');
  assert.equal(store.data.selectedSemesterId, first);
  assert.equal(store.data.semesters[0].name, '2026학년도 겨울학기');
  assert.equal(store.data.semesters[1].name, '2027학년도 1학기');
});
test('blank and duplicate names are rejected without writes', () => {
  const s = setup(); s.semesters.add('학기 1'); s.semesters.add('학기 2'); const before = s.raw();
  for (const name of ['', '   ', ' 학기 1 ']) assert.throws(() => s.semesters.add(name));
  assert.throws(() => s.semesters.rename('semester-2', '학기 1'));
  assert.throws(() => s.semesters.rename('semester-2', ' '));
  assert.equal(s.raw(), before);
  s.semesters.rename('semester-1', ' 학기 1 ');
  assert.equal(s.store.data.semesters[0].name, '학기 1');
});
test('draft preparation and cancellation do not mutate the store', () => {
  const s = setup(); s.semesters.add('기존 학기'); const before = s.raw();
  const draft = s.semesters.draft(); draft.semesters[0].name = '취소할 이름';
  assert.equal(s.raw(), before);
  assert.equal(s.store.data.semesters[0].name, '기존 학기');
});
test('failed create, rename, select and delete retain persisted and shared state', () => {
  const s = setup(); s.semesters.add('학기 1'); s.semesters.add('학기 2');
  const before = s.raw(), snapshot = s.store.data; s.fail(true);
  for (const operation of [() => s.semesters.add('학기 3'), () => s.semesters.rename('semester-1', '바꿀 이름'), () => s.semesters.select('semester-1'), () => s.semesters.remove('semester-2')]) {
    assert.throws(operation); assert.equal(s.raw(), before); assert.equal(s.store.data, snapshot);
  }
});
test('delete chooses first remaining semester and last deletion empties selection', () => {
  const s = setup(); s.semesters.add('학기 1'); s.semesters.add('학기 2'); s.semesters.add('학기 3');
  s.semesters.remove('semester-2');
  assert.equal(s.store.data.selectedSemesterId, 'semester-1');
  assert.equal(s.store.data.selectedCourseId, null);
  s.semesters.remove('semester-1'); assert.equal(s.store.data.selectedSemesterId, 'semester-3');
  s.semesters.remove('semester-3'); assert.deepEqual(s.store.data, empty());
});
test('v1 initial store remains empty until an explicit save', () => {
  const s = setup({ ...empty(), version: 1 });
  assert.equal(JSON.parse(s.raw()).version, 1);
  s.semesters.add('첫 학기'); assert.equal(s.store.data.semesters.length, 1);
  assert.equal(JSON.parse(s.raw()).version, 7);
  assert.equal(s.store.data.semesters[0].courses.length, 0);
});
test('renaming preserves nested courses; selection never points to another semester course', () => {
  const s = setup(); s.semesters.add('학기 1');
  const data = s.semesters.draft();
  data.semesters[0].courses = [{ id: 'virtual-course', name: '가상 과목', grade: '1학년', classCount: 1, units: [], assessmentAreas: [], classes: [{ id: 'virtual-class', name: '1반' }], progress: [], exams: [], questionIdeas: [], students: [], scores: [], materialLinks: [] }];
  data.selectedCourseId = 'virtual-course'; s.store.save(data);
  s.semesters.rename('semester-1', '이름 수정');
  assert.equal(s.store.data.selectedCourseId, 'virtual-course');
  assert.deepEqual(s.store.data.semesters[0].courses, data.semesters[0].courses);
  s.semesters.add('학기 2'); assert.equal(s.store.data.selectedCourseId, null);
  s.semesters.remove('semester-1'); assert.equal(s.store.data.semesters[0].courses.length, 0);
});
test('semester backup restores names and selection and notifies shared views', () => {
  const source = setup(); source.semesters.add('학기 1'); source.semesters.add('학기 2'); source.semesters.select('semester-1');
  const target = setup(); let notification;
  target.store.subscribe(data => { notification = data; });
  target.store.save(parse(JSON.stringify(source.store.data)));
  assert.deepEqual(target.store.data, source.store.data);
  assert.equal(notification, target.store.data);
  target.store.load(); assert.equal(notification, target.store.data);
});
test('missing identifiers are rejected; failed saves do not notify success', () => {
  const s = setup(); s.semesters.add('학기 1'); let count = 0;
  s.store.subscribe(() => { count++; });
  for (const action of [() => s.semesters.rename('missing', '수정'), () => s.semesters.select('missing'), () => s.semesters.remove('missing')]) assert.throws(action);
  s.fail(true); assert.throws(() => s.semesters.add('학기 2'));
  assert.equal(count, 0);
});
