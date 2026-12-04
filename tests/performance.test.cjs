const test = require('node:test'), assert = require('node:assert/strict');
const { Store, example, parse } = require('../assets/storage.js');
const { Performance } = require('../assets/performance.js');
function setup() {
  const initial = example(); initial.semesters[0].courses[0].students = []; initial.semesters[0].courses[0].scores = [];
  let raw = JSON.stringify(initial), blocked = false, id = 0;
  const store = new Store(() => ({ getItem: () => raw, setItem: (_, v) => { if (blocked) throw Error('blocked'); raw = v; } })); store.load();
  const service = new Performance(store, () => `student-${++id}`), course = () => store.data.semesters[0].courses[0];
  const args = [store.data.selectedSemesterId, store.data.selectedCourseId, course().classes[0].id];
  const entry = value => [{ studentId: course().students[0].id, assessmentAreaId: course().assessmentAreas[0].id, value }];
  return { store, service, course, args, entry, raw: () => raw, block: () => { blocked = true; } };
}
test('numbering is per class, uses largest number, preserves IDs through deletion and reload', () => {
  const s = setup(); s.service.add(...s.args); s.service.add(...s.args); const id = s.course().students[1].id;
  s.service.remove(...s.args, s.course().students[0].id); s.service.add(...s.args);
  s.service.add(s.args[0], s.args[1], s.course().classes[1].id); s.store.load();
  assert.deepEqual(s.course().students.map(s => s.name), ['학생2', '학생3', '학생1']); assert.equal(s.course().students[0].id, id);
});
test('decimal, zero, maximum and blank remain distinct through backup roundtrip', () => {
  const s = setup(); s.service.add(...s.args);
  for (const value of ['15.5', '0', '100']) { s.service.save(...s.args, s.entry(value)); assert.equal(s.course().scores[0].score, Number(value)); assert.deepEqual(parse(s.raw()), s.store.data); }
  s.service.save(...s.args, s.entry(''), count => { assert.equal(count, 1); return true; }); assert.equal(s.course().scores.length, 0);
});
test('invalid cells reject the entire save and report each cell', () => {
  const s = setup(); s.service.add(...s.args); s.service.save(...s.args, s.entry('5')); const before = s.raw(), snapshot = s.store.data;
  for (const value of ['문자', '-1', '101', 'NaN', 'Infinity', '1e309', '0x10']) {
    assert.throws(() => s.service.save(...s.args, [...s.entry(value), { studentId: s.course().students[0].id, assessmentAreaId: s.course().assessmentAreas[1].id, value: '10' }]), e => e.cells.length === 1);
    assert.equal(s.raw(), before); assert.equal(s.store.data, snapshot);
  }
});
test('clear cancellation preserves zero; deletion removes only that student and scores', () => {
  const s = setup(); s.service.add(...s.args); s.service.save(...s.args, s.entry('0')); const before = s.raw();
  assert.equal(s.service.save(...s.args, s.entry(''), () => false), null); assert.equal(s.raw(), before);
  const other = [s.args[0], s.args[1], s.course().classes[1].id]; s.service.add(...other);
  const student = s.course().students[1]; s.service.save(...other, [{ studentId: student.id, assessmentAreaId: s.course().assessmentAreas[0].id, value: '7' }]);
  s.service.remove(...s.args, s.course().students[0].id); assert.deepEqual(s.course().students, [student]); assert.equal(s.course().scores[0].score, 7);
});
test('failed add/delete/save retain original storage and memory', () => {
  for (const action of [s => s.service.add(...s.args), s => s.service.remove(...s.args, s.course().students[0].id), s => s.service.save(...s.args, s.entry('2'))]) {
    const s = setup(); s.service.add(...s.args); const before = s.raw(), snapshot = s.store.data; s.block(); assert.throws(() => action(s)); assert.equal(s.raw(), before); assert.equal(s.store.data, snapshot);
  }
});
test('stale course/class/student contexts are rejected without writes', () => {
  const s = setup(), before = s.raw();
  assert.throws(() => s.service.add(s.args[0], 'missing', s.args[2])); assert.throws(() => s.service.add(s.args[0], s.args[1], 'missing')); assert.throws(() => s.service.remove(...s.args, 'missing')); assert.equal(s.raw(), before);
});
