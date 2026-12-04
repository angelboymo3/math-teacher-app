const test = require('node:test'), assert = require('node:assert/strict');
const { Store, example, empty, parse } = require('../assets/storage.js');
const { Exams } = require('../assets/exams.js');
const course = d => d.semesters[0].courses[0];
function setup(d) {
  let raw = JSON.stringify(d, null, 2), writes = 0;
  const store = new Store(() => ({getItem: () => raw, setItem: (_, v) => { raw = v; writes++; }}));
  store.load(); return {store, raw: () => raw, writes: () => writes};
}
test('v1–4 migrate in memory and export without overwriting; explicit restore saves v5', () => {
  for (const version of [1, 2, 3, 4]) {
    const d = version === 1 ? empty() : example(); d.version = version;
    if (version > 1) {
      const c = course(d); delete c.materialLinks; delete c.students; delete c.scores;
      if (version < 4) for (const key of ['classes', 'progress', 'exams', 'questionIdeas', 'students', 'scores', 'materialLinks']) delete c[key];
      else c.exams = [{id:'old-exam', name:'가상 시험', date:'', unitIds:[c.units[0].id]}];
      if (version === 2) delete c.assessmentAreas;
    }
    const original = JSON.stringify(d), s = setup(d), raw = s.raw();
    const exported = parse(JSON.stringify(s.store.data));
    assert.equal(exported.version, 7); assert.equal(s.raw(), raw); assert.equal(s.writes(), 0);
    assert.equal(JSON.stringify(d), original);
    if (version === 4) assert.equal(course(exported).exams[0].rangeNote, '');
    else if (version > 1) assert.deepEqual(course(exported).exams, []);
    s.store.save(exported); assert.deepEqual(s.store.load(), exported);
  }
});
test('v5 note-only, units-only and 100-character notes survive save/reload/export', () => {
  const s = setup(example()), exams = new Exams(s.store, (() => {let n=0; return () => 'note-'+ ++n;})());
  for (const [unitIds, rangeNote] of [[[], '교과서 p.30~55'], [['example-unit-0'], ''], [[], '가'.repeat(100)], [[], '𝑥'.repeat(100)]]) {
    exams.add('example-semester', 'example-course', {name:'가상 시험', date:'', unitIds, rangeNote});
    assert.equal(course(s.store.data).exams.at(-1).rangeNote, rangeNote);
  }
  assert.deepEqual(parse(s.raw()), s.store.load());
});
test('invalid notes and missing v5 field reject backups atomically', () => {
  const d=example(); course(d).exams=[{id:'exam',name:'가상 시험',date:'',unitIds:[],rangeNote:''}];
  const s=setup(d), raw=s.raw(), memory=s.store.data;
  for(const value of ['가'.repeat(101), null, 3, [], {}, true, undefined]) {
    const bad=structuredClone(d); course(bad).exams[0].rangeNote=value;
    assert.throws(()=>parse(JSON.stringify(bad))); assert.throws(()=>s.store.save(bad));
    assert.equal(s.raw(),raw); assert.equal(s.store.data,memory);
  }
  const exams=new Exams(s.store);
  for(const rangeNote of ['가'.repeat(101), null, 3]) assert.throws(()=>exams.edit('example-semester','example-course','exam',{name:'가상 시험',date:'',unitIds:[],rangeNote}), e=>e.field==='rangeNote');
  assert.equal(s.raw(),raw);
});
