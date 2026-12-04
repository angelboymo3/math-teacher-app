const test=require('node:test'),assert=require('node:assert/strict');
const {Store,example,parse}=require('../assets/storage.js');
const {Exams,validDate,sorted}=require('../assets/exams.js');
const {Units}=require('../assets/units.js');
const sid='example-semester',cid='example-course',u='example-unit-';
function setup(){let raw=JSON.stringify(example()),blocked=false,n=0;const store=new Store(()=>({getItem:()=>raw,setItem:(k,v)=>{if(blocked)throw Error('blocked');raw=v;}}));store.load();return {store,e:new Exams(store,()=> 'exam-'+(++n)),raw:()=>raw,block:()=>blocked=true};}
const course=s=>s.store.data.semesters[0].courses[0];
test('calendar rejects impossible dates and accepts real leap days and unknown date',()=>{
 for(const d of ['', '2024-02-29','2000-02-29','2026-12-31','0001-01-01'])assert.equal(validDate(d),true,d);
 for(const d of ['2026-02-31','2026-02-29','1900-02-29','2026-04-31','2026-00-01','2026-13-01','2026-01-00','2026-1-01','0000-01-01',' 2026-01-01',null])assert.equal(validDate(d),false,d);
});
test('unknown date/range, multiple units in course order, date sorting and editing',()=>{
 const s=setup();s.e.add(sid,cid,{name:' 미정 ',date:'',unitIds:[]});s.e.add(sid,cid,{name:'늦은 시험',date:'2026-12-20',unitIds:[u+2,u+0]});s.e.add(sid,cid,{name:'이른 시험',date:'2026-12-01',unitIds:[]});
 assert.deepEqual(sorted(course(s)).map(e=>e.name),['이른 시험','늦은 시험','미정']);assert.deepEqual(course(s).exams[1].unitIds,[u+0,u+2]);
 s.e.edit(sid,cid,'exam-1',{name:'수정',date:'2026-11-01',unitIds:[u+1]});assert.equal(sorted(course(s))[0].name,'수정');assert.equal(s.store.data.version, 7);
 assert.deepEqual(parse(s.raw()),s.store.load());
});
test('invalid input and failed add/edit/delete keep memory and stored data',()=>{
 const s=setup();s.e.add(sid,cid,{name:'시험',date:'',unitIds:[]});
 const before=s.raw(),memory=s.store.data;
 for(const input of [{name:' '},{name:'가'.repeat(31)},{date:'2026-02-31'},{unitIds:['foreign']}])assert.throws(()=>s.e.add(sid,cid,{name:'시험',date:'',unitIds:[],...input}));
 assert.throws(()=>s.e.add(sid,'other',{name:'시험',date:'',unitIds:[]}));s.block();
 for(const action of [()=>s.e.add(sid,cid,{name:'새 시험',date:'',unitIds:[]}),()=>s.e.edit(sid,cid,'exam-1',{name:'수정',date:'',unitIds:[]}),()=>s.e.remove(sid,cid,'exam-1')])assert.throws(action);
 assert.equal(s.raw(),before);assert.equal(s.store.data,memory);
});
test('unit rename retains identity and deletion only removes linked scope; exam deletion',()=>{
 const s=setup();s.e.add(sid,cid,{name:'시험',date:'',unitIds:[u+0,u+1]});const units=new Units(s.store);
 units.edit(sid,cid,u+0,'변경 단원');assert.deepEqual(course(s).exams[0].unitIds,[u+0,u+1]);
 units.remove(sid,cid,u+0);assert.equal(course(s).exams.length,1);assert.deepEqual(course(s).exams[0].unitIds,[u+1]);
 units.remove(sid,cid,u+1);assert.deepEqual(course(s).exams[0].unitIds,[]);
 s.e.remove(sid,cid,'exam-1');assert.equal(course(s).exams.length,0);
});
