
const test=require('node:test'),assert=require('node:assert/strict');
const {Store,example,parse}=require('../assets/storage.js');
const {Progress,cell}=require('../assets/progress.js');
const {Units}=require('../assets/units.js');
const {Courses}=require('../assets/courses.js');
const sid='example-semester',cid='example-course',cl='example-class-',un='example-unit-';
function setup(){let raw=JSON.stringify(example()),blocked=false,writes=0;const store=new Store(()=>({getItem:()=>raw,setItem:(k,v)=>{if(blocked)throw Error('blocked');raw=v;writes++;}}));store.load();return {store,p:new Progress(store),raw:()=>raw,block:()=>blocked=true,writes:()=>writes};}
const course=s=>s.store.data.semesters[0].courses[0];
test('progress defaults and independent cells, repeated save replaces pair',()=>{
 const s=setup();assert.deepEqual(cell(course(s),cl+0,un+0),{classId:cl+0,unitId:un+0,status:'not_started',note:''});assert.equal(s.writes(),0);
 for(const [c,u] of [[0,0],[0,1],[1,0]])s.p.save(sid,cid,cl+c,un+u,'in_progress',c+':'+u);
 s.p.save(sid,cid,cl+0,un+0,'completed','완료');assert.equal(course(s).progress.length,3);assert.equal(cell(course(s),cl+0,un+1).note,'0:1');assert.equal(cell(course(s),cl+1,un+0).note,'1:0');
 assert.deepEqual(s.store.load(),parse(s.raw()));assert.equal(s.store.data.version, 7);
});
test('invalid progress and failed storage preserve original data',()=>{
 const s=setup(),before=s.raw(),original=s.store.data;
 for(const args of [[cl+0,un+0,'wrong',''],[cl+0,un+0,'completed','가'.repeat(201)],['missing',un+0,'completed',''],[cl+0,'missing','completed','']])assert.throws(()=>s.p.save(sid,cid,...args));
 assert.throws(()=>s.p.save(sid,'missing',cl+0,un+0,'completed',''));s.block();assert.throws(()=>s.p.save(sid,cid,cl+0,un+0,'completed','초안'));assert.equal(s.raw(),before);assert.equal(s.store.data,original);
});
test('rename retains progress; deletion saves linked cleanup once',()=>{
 const s=setup();s.p.save(sid,cid,cl+0,un+0,'completed','메모');s.p.save(sid,cid,cl+0,un+1,'in_progress','유지');
 const units=new Units(s.store);units.edit(sid,cid,un+0,'가상 변경');assert.equal(cell(course(s),cl+0,un+0).note,'메모');
 const count=s.writes();units.remove(sid,cid,un+0);assert.equal(s.writes(),count+1);assert.equal(course(s).progress.length,1);assert.equal(course(s).progress[0].note,'유지');
});
test('class reduction cancellation and cleanup; backup and 200 character newlines roundtrip',()=>{
 const s=setup(),note='가'.repeat(99)+'\n'+'나'.repeat(100);s.p.save(sid,cid,cl+0,un+0,'completed',note);s.p.save(sid,cid,cl+2,un+0,'in_progress','삭제');
 const courses=new Courses(s.store),fields={name:course(s).name,grade:'1학년',classCount:1},before=s.raw();
 courses.edit(sid,cid,fields,()=>false);assert.equal(s.raw(),before);
 courses.edit(sid,cid,fields,info=>{assert.equal(info.progressCount,1);return true;});assert.equal(course(s).progress.length,1);
 const exported=s.raw();s.store.save(example());s.store.save(parse(exported));assert.equal(cell(course(s),cl+0,un+0).note,note);
});
