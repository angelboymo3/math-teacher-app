const test = require('node:test'), assert = require('node:assert/strict');
const { Store, empty, example, validate, parse } = require('../assets/storage.js');
const { Courses } = require('../assets/courses.js');
const { AssessmentPlan } = require('../assets/assessment-plan.js');
const sid = 'example-semester', cid = 'example-course', area = 'example-area-report';
const course = d => d.semesters[0].courses[0];
function fixture() {
  const d = example(), c = course(d);
  c.students = [{id:'student-1',classId:c.classes[0].id,name:'학생1'}, {id:'student-2',classId:c.classes[2].id,name:'학생1'}];
  c.scores = [{studentId:'student-1',assessmentAreaId:area,score:15.5}, {studentId:'student-2',assessmentAreaId:area,score:0}, {studentId:'student-2',assessmentAreaId:c.assessmentAreas[0].id,score:100}];
  return d;
}
function legacy(version) {
  const d = version === 1 ? empty() : fixture(); d.version = version;
  for (const s of d.semesters) for (const c of s.courses) {
    delete c.materialLinks; delete c.students; delete c.scores;
    if (version < 4) for (const key of ['classes','progress','exams','questionIdeas']) delete c[key];
    else c.exams = [{id:'old-exam',name:'가상 시험',date:'',unitIds:[],...(version >= 5 ? {rangeNote:'가상 범위'} : {})}];
    if (version < 3) delete c.assessmentAreas;
  }
  return d;
}
function setup(d = fixture()) {
  let raw = JSON.stringify(d, null, 2), writes = 0, blocked = false;
  const store = new Store(() => ({getItem:()=>raw, setItem:(_,v)=>{if(blocked)throw new Error('blocked');raw=v;writes++;}})); store.load();
  return {store, plan:new AssessmentPlan(store), courses:new Courses(store), raw:()=>raw, writes:()=>writes, block:()=>{blocked=true;}};
}
test('v1–5 opening/export never writes; restore preserves all old fields and adds empty lists', () => {
  for (const version of [1,2,3,4,5]) {
    const d = legacy(version), before = structuredClone(d), s = setup(d), raw = s.raw();
    const exported = parse(JSON.stringify(s.store.data));
    assert.equal(exported.version,7); assert.equal(s.raw(),raw); assert.equal(s.writes(),0); assert.deepEqual(d,before);
    if (version > 1) {
      const c = course(exported); assert.deepEqual(c.students,[]); assert.deepEqual(c.scores,[]);
      for (const [key,value] of Object.entries(course(d))) {
        if (key === 'exams') assert.deepEqual(c.exams,value.map(e=>({...e,rangeNote:e.rangeNote??''})));
        else assert.deepEqual(c[key],value);
      }
    }
    s.store.save(exported); assert.equal(s.writes(),1); assert.deepEqual(s.store.load(),exported);
  }
});
test('v6 roundtrip distinguishes missing cells from zero and preserves decimal/max scores', () => {
  const d = fixture(), s = setup(d); assert.deepEqual(parse(s.raw()),d);
  s.store.save(parse(s.raw())); assert.deepEqual(s.store.load(),d);
  assert.equal(course(s.store.data).scores.length,3);
  assert.equal(course(s.store.data).scores[1].score,0);
});
test('invalid students, links, duplicate pairs and scores reject without changing storage or memory', () => {
  const edits = [
    c=>delete c.students, c=>delete c.scores, c=>c.students=null, c=>c.scores={},
    c=>c.students[0].classId='missing', c=>c.students[1].id=c.students[0].id,
    c=>c.students[1].classId=c.students[0].classId,
    ...['학생0','학생01','학생-1','학생1.5',' 학생1','학생1 ','학생1\n','학생','가상 이름',1].map(name=>c=>c.students[0].name=name),
    c=>c.scores[0].studentId='missing',c=>c.scores[0].assessmentAreaId='missing',
    c=>c.scores.push({...c.scores[0]}),c=>c.students[0].extra=true,c=>c.scores[0].extra=true,
    ...[-1,20.1,NaN,Infinity,-Infinity,'15.5','',null,undefined].map(score=>c=>c.scores[0].score=score)
  ];
  const s=setup(), raw=s.raw(), snapshot=s.store.data;
  for (const edit of edits) {const d=fixture();edit(course(d));assert.throws(()=>s.store.save(d));assert.throws(()=>parse(JSON.stringify(d)));assert.equal(s.raw(),raw);assert.equal(s.store.data,snapshot);}
  const d=fixture(), foreign=course(example());
  foreign.scores=[];foreign.id='foreign';foreign.name='가상 다른 과목';foreign.units=[];foreign.assessmentAreas=[{id:'foreign-area',name:'가상 영역',weight:100,maxScore:100,achievementNotes:'',unitIds:[]}];
  foreign.classes=[{id:'foreign-class',name:'1반'}];foreign.classCount=1;foreign.students=[{id:'foreign-student',classId:'foreign-class',name:'학생1'}];
  d.semesters[0].courses.push(foreign);
  validate(d);
  for (const edit of [c=>c.students[0].classId='foreign-class',c=>c.scores[0].studentId='foreign-student',c=>c.scores[0].assessmentAreaId='foreign-area']) {const changed=structuredClone(d);edit(course(changed));assert.throws(()=>validate(changed));}
});
test('area deletion removes zero and decimal scores in one write, retains other cells and students',()=>{
  const s=setup(), students=course(s.store.data).students;
  s.plan.remove(sid,cid,area);assert.equal(s.writes(),1);assert.equal(course(s.store.data).scores.length,1);assert.deepEqual(course(s.store.data).students,students);
});
test('class reduction counts students and zero scores; cancel changes nothing, accept writes once',()=>{
  const s=setup(), raw=s.raw(), snapshot=s.store.data, input={name:'가상 수정',grade:'2학년',classCount:2};
  const confirm=answer=>summary=>{assert.equal(summary.studentCount,1);assert.equal(summary.scoreCount,2);assert.equal(summary.classes.length,1);return answer;};
  assert.equal(s.courses.edit(sid,cid,input,confirm(false)),null);assert.equal(s.raw(),raw);assert.equal(s.store.data,snapshot);assert.equal(s.writes(),0);
  s.courses.edit(sid,cid,input,confirm(true));assert.equal(s.writes(),1);assert.equal(course(s.store.data).students.length,1);assert.deepEqual(course(s.store.data).scores,[course(snapshot).scores[0]]);
});
test('max below recorded score is rejected with field reason; equal max and higher max work',()=>{
  const s=setup(), raw=s.raw(), snapshot=s.store.data, input={name:'가상 수정',weight:20,maxScore:15};
  assert.throws(()=>s.plan.edit(sid,cid,area,input),e=>e.field==='maxScore'&&e.message.includes('이미 입력된 점수'));assert.equal(s.raw(),raw);assert.equal(s.store.data,snapshot);
  s.plan.edit(sid,cid,area,{...input,maxScore:16});assert.equal(course(s.store.data).scores[0].score,15.5);
  s.plan.edit(sid,cid,'example-area-written',{...input,name:'가상 지필',maxScore:100});
});
test('failed cleanup, max edit and legacy restore preserve original bytes and shared snapshot',()=>{
  for(const action of [s=>s.plan.remove(sid,cid,area),s=>s.courses.edit(sid,cid,{name:'가상 수정',grade:'1학년',classCount:1},()=>true),s=>s.plan.edit(sid,cid,area,{name:'가상 수정',weight:20,maxScore:30}),s=>s.store.save(parse(JSON.stringify(legacy(5))))]){
    const s=setup(),raw=s.raw(),snapshot=s.store.data;s.block();assert.throws(()=>action(s));assert.equal(s.raw(),raw);assert.equal(s.store.data,snapshot);assert.equal(s.writes(),0);
  }
});
