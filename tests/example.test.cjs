const test = require('node:test'), assert = require('node:assert/strict');
const { Store, empty, example, parse } = require('../assets/storage.js');
const { Performance } = require('../assets/performance.js');
const { Courses } = require('../assets/courses.js');
const { Semesters } = require('../assets/semesters.js');
const course = d => d.semesters[0].courses[0];
function setup(initial = null) {
  let raw = initial === null ? null : JSON.stringify(initial), writes = 0;
  const store = new Store(() => ({ getItem: () => raw, setItem: (_, value) => { raw = value; writes++; } }));
  store.load(); return { store, raw: () => raw, writes: () => writes };
}
function legacy(version, blank = false) {
  const d = blank || version === 1 ? empty() : example(); d.version = version;
  for (const s of d.semesters) for (const c of s.courses) {
    c.students = []; c.scores = [];
    if (version < 7) delete c.materialLinks;
    if (version < 6) { delete c.students; delete c.scores; }
    if (version < 4) for (const key of ['classes', 'progress', 'exams', 'questionIdeas']) delete c[key];
    if (version < 3) delete c.assessmentAreas;
  }
  return d;
}
test('첫 방문 예시는 1반에만 가상 학생 3명과 빈칸·0점·소수·만점 이하 점수를 저장한다', () => {
  const s = setup(), c = course(s.store.data);
  assert.match(c.name, /예시/);
  assert.deepEqual(c.students.map(s => s.name), ['학생1', '학생2', '학생3']);
  assert.ok(c.students.every(s => s.classId === c.classes[0].id));
  assert.ok(c.scores.length > 0 && c.scores.length < c.students.length * c.assessmentAreas.length);
  assert.ok(c.scores.some(s => s.score === 0));
  assert.equal(c.scores.filter(s => !Number.isInteger(s.score)).length, 1);
  for (const score of c.scores) assert.ok(score.score >= 0 && score.score <= c.assessmentAreas.find(a => a.id === score.assessmentAreaId).maxScore);
  const before = s.raw(); s.store.load(); assert.equal(s.raw(), before); assert.equal(s.writes(), 1);
});
test('버전 1~6 기존 저장과 빈 백업·과목 백업 가져오기는 예시를 추가하지 않는다', () => {
  for (const version of [1, 2, 3, 4, 5, 6]) for (const blank of [true, false]) {
    const d = legacy(version, blank), expected = parse(JSON.stringify(d));
    const existing = setup(d); assert.equal(existing.writes(), 0); assert.deepEqual(existing.store.data, expected);
    const target = setup(); target.store.save(parse(JSON.stringify(d)));
    assert.deepEqual(target.store.load(), expected);
    assert.ok(target.store.data.semesters.every(s => s.courses.every(c => !c.students.length && !c.scores.length)));
  }
  const saved = example(); course(saved).students[0].name = '학생4'; course(saved).scores[0].score = 7;
  const s = setup(saved); assert.deepEqual(s.store.data, saved); assert.equal(s.writes(), 0);
});
test('학생·과목·학기 예시 삭제 후 재방문해도 복원하지 않고 새 과목도 비어 있다', () => {
  for (const kind of ['students', 'course', 'semester']) {
    const s = setup(), sid = s.store.data.selectedSemesterId, cid = s.store.data.selectedCourseId;
    if (kind === 'students') for (const student of course(s.store.data).students) new Performance(s.store).remove(sid, cid, student.classId, student.id);
    if (kind === 'course') new Courses(s.store).remove(sid, cid);
    if (kind === 'semester') new Semesters(s.store).remove(sid);
    const expected = structuredClone(s.store.data); assert.deepEqual(s.store.load(), expected); assert.deepEqual(setup(JSON.parse(s.raw())).store.data, expected);
    if (kind === 'students') { assert.deepEqual(course(expected).students, []); assert.deepEqual(course(expected).scores, []); }
  }
  const s = setup(); new Courses(s.store).add(s.store.data.selectedSemesterId, { name: '가상 새 과목', grade: '1학년', classCount: 3 });
  const added = s.store.load().semesters[0].courses[1]; assert.deepEqual(added.students, []); assert.deepEqual(added.scores, []);
});
