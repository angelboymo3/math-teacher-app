const test = require('node:test'), assert = require('node:assert/strict');
const { Store, example, empty, validate, parse } = require('../assets/storage.js');
const { Courses } = require('../assets/courses.js');
const { Units } = require('../assets/units.js');
const sid = 'example-semester', cid = 'example-course';
const course = d => d.semesters[0].courses[0];
function fixture() {
  const d = example(), c = course(d);
  c.progress = c.classes.map((item, i) => ({ classId: item.id, unitId: c.units[0].id, status: ['not_started','in_progress','completed'][i], note: '가상 복습 메모' }));
  c.exams = [{ id: 'exam-a', name: '가상 중간고사', date: '', rangeNote: '', unitIds: c.units.slice(0,2).map(u => u.id) }];
  c.questionIdeas = [{ id: 'idea-a', text: '그래프 해석 문항' }];
  return d;
}
function setup(d = fixture()) {
  let raw = JSON.stringify(d, null, 2), writes = 0, n = 0;
  const store = new Store(() => ({ getItem: () => raw, setItem: (_, v) => { writes++; raw = v; } })); store.load();
  return { store, courses: new Courses(store, () => 'new-id-' + ++n), raw: () => raw, writes: () => writes };
}
test('v1/v2/v3 migrate only in memory, preserve old fields, and restore as v4', () => {
  for (const version of [1,2,3]) {
    const d = version === 1 ? empty() : example(); d.version = version;
    for (const s of d.semesters) for (const c of s.courses) {
      for (const key of ['classes','progress','exams','questionIdeas', 'students', 'scores', 'materialLinks']) delete c[key];
      if (version === 2) delete c.assessmentAreas;
      c.units[0].id = 'migrated-class-1';
    }
    const original = structuredClone(d), s = setup(d), raw = s.raw();
    assert.equal(s.store.data.version, 7); assert.equal(s.writes(), 0);
    assert.deepEqual(d, original);
    const exported = parse(JSON.stringify(validate(s.store.data)));
    assert.equal(s.raw(), raw); assert.equal(s.writes(), 0);
    if (version !== 1) {
      const c = course(exported), old = course(d);
      for (const key of ['id','name','grade','classCount','units']) assert.deepEqual(c[key], old[key]);
      assert.deepEqual(c.assessmentAreas, old.assessmentAreas ?? []);
      assert.deepEqual(c.classes.map(x => x.name), ['1반','2반','3반']);
      assert.equal(c.classes.length, c.classCount);
      assert.ok(c.classes.every(x => x.id !== 'migrated-class-1'));
      for (const key of ['progress','exams','questionIdeas']) assert.deepEqual(c[key], []);
    }
    s.store.save(exported); assert.deepEqual(s.store.load(), exported);
  }
});
test('v4 rejects duplicate IDs, bad links, statuses, pairs and long notes atomically', () => {
  const s = setup(), before = s.raw(), snapshot = s.store.data;
  const edits = [
    c => c.classes[1].id = c.classes[0].id,
    c => c.exams[0].id = c.classes[0].id,
    c => c.questionIdeas[0].id = c.exams[0].id,
    c => c.classCount++, c => c.classes = null,
    c => c.progress[0].classId = 'missing', c => c.progress[0].unitId = 'missing',
    c => c.progress[0].status = 'done', c => c.progress.push({...c.progress[0]}),
    c => c.progress[0].note = '가'.repeat(201), c => c.progress[0].note = null,
    c => c.exams[0].unitIds = ['missing'], c => c.exams[0].unitIds.push(c.exams[0].unitIds[0]),
    c => c.questionIdeas[0].text = '', c => delete c.progress,
    c => c.progress[0].extra = true
  ];
  for (const edit of edits) {
    const d = fixture(); edit(course(d));
    assert.throws(() => parse(JSON.stringify(d))); assert.throws(() => s.store.save(d));
    assert.equal(s.raw(), before); assert.equal(s.store.data, snapshot);
  }
  const d = fixture(), foreign = structuredClone(course(d));
  foreign.id = 'foreign-course'; foreign.name = '가상 다른 과목'; foreign.units = [{id:'foreign-unit',name:'다른 단원'}];
  foreign.classes = [{id:'foreign-class',name:'1반'}]; foreign.classCount = 1;
  foreign.students = []; foreign.scores = []; foreign.progress = []; foreign.exams = []; foreign.questionIdeas = []; foreign.assessmentAreas = [];
  d.semesters[0].courses.push(foreign);
  for (const [key,id] of [['classId','foreign-class'],['unitId','foreign-unit']]) {
    const changed = structuredClone(d); course(changed).progress[0][key] = id; assert.throws(() => validate(changed));
  }
  course(d).progress[0].note = '가'.repeat(200); assert.deepEqual(parse(JSON.stringify(d)), d);
});
test('new courses and examples create classes only; resize keeps IDs and cancels all edits', () => {
  const s = setup(), original = structuredClone(course(s.store.data));
  const fields = {name:'가상 수정 과목',grade:'2학년',classCount:5};
  s.courses.edit(sid,cid,fields);
  let c = course(s.store.data); assert.deepEqual(c.classes.slice(0,3),original.classes);
  assert.deepEqual(c.classes.map(x=>x.name),['1반','2반','3반','4반','5반']);
  const before = s.raw(), snapshot = s.store.data;
  assert.equal(s.courses.edit(sid,cid,{...fields,classCount:2}, summary => {
    assert.deepEqual(summary.classes.map(x=>x.name),['3반','4반','5반']); assert.equal(summary.progressCount,1); return false;
  }), null);
  assert.equal(s.raw(),before); assert.equal(s.store.data,snapshot);
  s.courses.edit(sid,cid,{...fields,classCount:2},()=>true);
  c = course(s.store.data); assert.equal(c.classCount,2); assert.equal(c.classes.length,2); assert.equal(c.progress.length,2);
  assert.deepEqual(c.exams,original.exams); assert.deepEqual(c.questionIdeas,original.questionIdeas);
  s.courses.edit(sid,cid,{...fields,classCount:5});
  assert.ok(course(s.store.data).classes.slice(2).every(x=>!snapshot.semesters[0].courses[0].classes.some(y=>y.id===x.id)));
  s.courses.add(sid,{...fields,name:'가상 새 과목',classCount:2});
  const added = s.store.data.semesters[0].courses[1];
  assert.equal(added.classCount,added.classes.length);
  for (const c of [added,course(example())]) for(const key of ['progress','exams','questionIdeas'])assert.deepEqual(c[key],[]);
});
test('populated new lists survive save/load/export/import and unit edits; deletion cleans links', () => {
  const d = fixture(), s = setup(d);
  assert.deepEqual(parse(s.raw()),d); s.store.save(parse(s.raw())); assert.deepEqual(s.store.load(),d);
  const units = new Units(s.store);
  units.edit(sid,cid,'example-unit-0','가상 바뀐 단원');
  for(const key of ['classes','progress','exams','questionIdeas'])assert.deepEqual(course(s.store.data)[key],course(d)[key]);
  units.remove(sid,cid,'example-unit-0');
  assert.deepEqual(course(s.store.data).progress,[]);
  assert.deepEqual(course(s.store.data).exams[0].unitIds,['example-unit-1']);
  assert.deepEqual(course(s.store.data).questionIdeas,course(d).questionIdeas);
});
