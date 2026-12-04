const test = require('node:test'), assert = require('node:assert/strict');
const { KEY, Store, empty, example, parse, validate, counts, weightTenths } = require('../assets/storage.js');
const { AssessmentPlan } = require('../assets/assessment-plan.js');
const { Courses } = require('../assets/courses.js');
const { Semesters } = require('../assets/semesters.js');
const sid = 'example-semester', cid = 'example-course';
const input = (name = '가상 평가', weight = '33.3') => ({ name, weight, maxScore: '100' });
function blankExample() { const d = example(); d.semesters[0].courses[0].assessmentAreas = []; d.semesters[0].courses[0].scores = []; return d; }
function setup(initial = blankExample(), createId) {
  let raw = JSON.stringify(initial, null, 2), writes = 0, blocked = false, id = 0;
  const store = new Store(() => ({ getItem: () => raw, setItem: (key, value) => {
    assert.equal(key, KEY); if (blocked) throw new Error('blocked'); writes++; raw = value;
  } }));
  store.load();
  return { store, plan: new AssessmentPlan(store, createId ?? (() => `virtual-area-${++id}`)), raw: () => raw, writes: () => writes, block: () => { blocked = true; } };
}
const course = s => s.store.data.semesters[0].courses[0];
function legacy() {
  const value = example(); value.version = 2;
  value.semesters.push({ id: 'virtual-semester', name: '가상 학기', courses: [
    { id: 'virtual-course', name: '가상 과목', grade: '2학년', classCount: 2, units: [] }
  ] });
  for (const key of ['assessmentAreas', 'classes', 'progress', 'exams', 'questionIdeas', 'students', 'scores', 'materialLinks']) delete value.semesters[0].courses[0][key];
  return value;
}
test('v1/v2 load, export and import preserve content and original bytes until explicit save', () => {
  for (const value of [{ ...empty(), version: 1 }, legacy()]) {
    const original = JSON.stringify(value, null, 2), s = setup(value);
    assert.equal(s.writes(), 0); assert.equal(s.raw(), original);
    const upgraded = parse(original);
    assert.equal(upgraded.version, 7);
    assert.deepEqual(s.store.data, upgraded);
    const restoredOldShape = structuredClone(upgraded); restoredOldShape.version = value.version;
    for (const semester of restoredOldShape.semesters) for (const c of semester.courses) for (const key of ['assessmentAreas', 'classes', 'progress', 'exams', 'questionIdeas', 'students', 'scores', 'materialLinks']) delete c[key];
    assert.deepEqual(restoredOldShape, value);
    assert.deepEqual(parse(JSON.stringify(validate(s.store.data))), upgraded);
    assert.equal(s.raw(), original); assert.equal(s.writes(), 0);
    s.store.save(upgraded); assert.equal(s.writes(), 1);
    assert.deepEqual(JSON.parse(s.raw()), upgraded);
    assert.deepEqual(s.store.load(), upgraded);
  }
  assert.deepEqual(counts(legacy()), { semesters: 2, courses: 2 });
});
test('create/edit retains ID and links; delete removes only the area; v4 roundtrip', () => {
  const s = setup();
  s.plan.add(sid, cid, { ...input(' 가상 평가 '), unitIds: ['example-unit-0'], achievementNotes: '가상 성취수준\n설명' });
  const id = course(s).assessmentAreas[0].id;
  s.plan.edit(sid, cid, id, input('바뀐 평가', 40));
  assert.deepEqual(course(s).assessmentAreas[0], { id, name: '바뀐 평가', weight: 40, maxScore: 100, achievementNotes: '가상 성취수준\n설명', unitIds: ['example-unit-0'] });
  new Courses(s.store).edit(sid, cid, { name: '바뀐 과목', grade: '1학년', classCount: 3 });
  const data = structuredClone(s.store.data); data.semesters[0].courses[0].units[0].name = '바뀐 단원'; s.store.save(data);
  assert.equal(course(s).assessmentAreas[0].unitIds[0], 'example-unit-0');
  assert.deepEqual(setup(parse(s.raw())).store.data, s.store.data);
  s.plan.remove(sid, cid, id);
  assert.equal(course(s).assessmentAreas.length, 0); assert.equal(course(s).units.length, 3);
});
test('weights use integer tenths, support 0/100 and do not require a total of 100', () => {
  const s = setup(); assert.equal(s.plan.total(sid, cid), 0);
  for (const [i, weight] of [0.1, 0.2, 0.7, 99].entries()) s.plan.add(sid, cid, input(`가상 영역 ${i}`, weight));
  assert.equal(s.plan.total(sid, cid), 100);
  s.plan.add(sid, cid, input('추가 영역', 33.3)); assert.equal(s.plan.total(sid, cid), 133.3);
  s.plan.add(sid, cid, input('영 비율', 0)); s.plan.add(sid, cid, input('전체 비율', 100));
  assert.equal(s.plan.total(sid, cid), 233.3);
  for (let i = 0; i <= 1000; i++) assert.equal(weightTenths(i / 10), i);
});
test('invalid fields, duplicates and links never write or change shared data', () => {
  const s = setup(); s.plan.add(sid, cid, input());
  const raw = s.raw(), snapshot = s.store.data;
  const bad = [input(' '), input(' 가상 평가 '), ...['', ' ', null, false, [], -1, 101, 0.01, '1e1', NaN, Infinity].map(weight => input('새 영역', weight)),
    ...['', 0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1].map(maxScore => ({ ...input('새 영역'), maxScore })),
    { ...input('새 영역'), achievementNotes: 1 }, { ...input('새 영역'), unitIds: ['missing'] },
    { ...input('새 영역'), unitIds: ['example-unit-0', 'example-unit-0'] }];
  for (const value of bad) {
    assert.throws(() => s.plan.add(sid, cid, value));
    assert.equal(s.raw(), raw); assert.equal(s.store.data, snapshot);
  }
  assert.throws(() => s.plan.edit(sid, cid, 'missing', input()));
  assert.throws(() => s.plan.remove(sid, cid, 'missing'));
});
test('unselected and cross-course contexts are rejected; same names in other courses allowed', () => {
  const s = setup(); s.plan.add(sid, cid, input());
  let n = 0; const courses = new Courses(s.store, () => n++ ? 'virtual-class' : 'virtual-course');
  courses.add(sid, { name: '가상 과목', grade: '1학년', classCount: 1 });
  for (const run of [() => s.plan.add(sid, cid, input('새 영역')), () => s.plan.edit(sid, cid, 'virtual-area-1', input()), () => s.plan.remove(sid, cid, 'virtual-area-1')]) assert.throws(run);
  assert.throws(() => s.plan.add(sid, 'virtual-course', { ...input(), unitIds: ['example-unit-0'] }));
  s.plan.add(sid, 'virtual-course', input());
  new Semesters(s.store, () => 'virtual-semester').add('가상 학기');
  assert.throws(() => s.plan.add(sid, 'virtual-course', input('새 영역')));
  assert.throws(() => setup(empty()).plan.add(sid, cid, input()));
});
test('selection is rechecked immediately before save', () => {
  const s = setup(blankExample(), () => { new Semesters(s.store, () => 'virtual-semester').add('가상 학기'); return 'virtual-area'; });
  assert.throws(() => s.plan.add(sid, cid, input()), /선택/);
  assert.equal(course(s).assessmentAreas.length, 0);
  assert.equal(s.store.data.selectedSemesterId, 'virtual-semester');
});
test('save failures preserve data for create/edit/delete and old-store migration', () => {
  const s = setup(); s.plan.add(sid, cid, input()); const raw = s.raw(), snapshot = s.store.data;
  s.block();
  for (const run of [() => s.plan.add(sid, cid, input('새 영역')), () => s.plan.edit(sid, cid, 'virtual-area-1', input('수정')), () => s.plan.remove(sid, cid, 'virtual-area-1')]) {
    assert.throws(run); assert.equal(s.raw(), raw); assert.equal(s.store.data, snapshot);
  }
  const old = setup(legacy()), oldRaw = old.raw(); old.block();
  assert.throws(() => old.plan.add(sid, cid, input())); assert.equal(old.raw(), oldRaw);
});
test('v4 backup strictly rejects invalid areas and cross-course, duplicate or missing unit links', () => {
  const s = setup(parse(JSON.stringify(legacy()))); s.plan.add(sid, cid, input());
  const edits = [
    d => { delete d.semesters[0].courses[0].assessmentAreas; },
    d => { d.semesters[0].courses[0].assessmentAreas = {}; },
    d => { d.semesters[1].courses[0].units.push({ id: 'foreign-unit', name: '가상 다른 단원' }); d.semesters[0].courses[0].assessmentAreas[0].unitIds = ['foreign-unit']; },
    ...[a => { a.id = cid; }, a => { a.weight = 1.01; }, a => { a.weight = '10'; }, a => { a.maxScore = 0; }, a => { a.achievementNotes = null; }, a => { a.unitIds = ['missing']; }, a => { a.unitIds = ['example-unit-0', 'example-unit-0']; }, a => { a.extra = true; }].map(edit => d => edit(d.semesters[0].courses[0].assessmentAreas[0])),
    d => { const a = d.semesters[0].courses[0].assessmentAreas; a.push({ ...a[0], id: 'another-area' }); }
  ];
  for (const edit of edits) {
    const d = structuredClone(s.store.data), raw = s.raw(); edit(d);
    assert.throws(() => parse(JSON.stringify(d))); assert.throws(() => s.store.save(d)); assert.equal(s.raw(), raw);
  }
});

test('names and optional notes trim at save; duplicate edit reports the input field', () => {
  const s = setup();
  s.plan.add(sid, cid, { ...input('  가상 평가  '), achievementNotes: '  첫 줄\n둘째 줄  ' });
  assert.equal(course(s).assessmentAreas[0].name, '가상 평가');
  assert.equal(course(s).assessmentAreas[0].achievementNotes, '첫 줄\n둘째 줄');
  s.plan.add(sid, cid, input('다른 평가'));
  const before = s.raw();
  assert.throws(() => s.plan.edit(sid, cid, 'virtual-area-2', input(' 가상 평가 ')), error => error.field === 'name');
  assert.equal(s.raw(), before);
  s.plan.edit(sid, cid, 'virtual-area-1', { ...input(), achievementNotes: '   ' });
  assert.equal(course(s).assessmentAreas[0].achievementNotes, '');
});

test('three example areas seed only missing storage; stored v1/v2/v3 and imports never gain examples', () => {
  let raw = null;
  const store = new Store(() => ({ getItem: () => raw, setItem: (_, value) => { raw = value; } }));
  store.load();
  const areas = store.data.semesters[0].courses[0].assessmentAreas;
  assert.deepEqual(areas.map(a => [a.name, a.weight, a.maxScore, a.achievementNotes]), [
    ['지필평가', 60, 100, ''], ['수행평가1(탐구 보고서)', 20, 20, ''], ['수행평가2(발표)', 20, 20, '']
  ]);
  const plan = new AssessmentPlan(store);
  for (const a of areas) plan.remove(sid, cid, a.id);
  assert.equal(store.load().semesters[0].courses[0].assessmentAreas.length, 0);
  for (const value of [{ ...empty(), version: 1 }, legacy(), blankExample()]) {
    raw = JSON.stringify(value); const before = raw; store.load();
    assert.equal(raw, before);
    assert.ok(store.data.semesters.every(s => s.courses.every(c => c.assessmentAreas.length === 0)));
    store.save(parse(before)); store.load();
    assert.ok(store.data.semesters.every(s => s.courses.every(c => c.assessmentAreas.length === 0)));
  }
});
