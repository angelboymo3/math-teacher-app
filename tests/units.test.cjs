const test = require('node:test'), assert = require('node:assert/strict');
const { Store, example, empty } = require('../assets/storage.js');
const { Units } = require('../assets/units.js');
const sid='example-semester', cid='example-course';
function setup(data=example()) {
  let raw=JSON.stringify(data), blocked=false;
  const store=new Store(()=>({getItem:()=>raw,setItem:(k,v)=>{if(blocked)throw Error('blocked');raw=v;}}));store.load();
  return {store,units:new Units(store,()=> 'virtual-unit'),raw:()=>raw,block:()=>blocked=true};
}
const course=s=>s.store.data.semesters[0].courses[0];
test('unit validation, stable ID and isolated edits',()=>{
 const s=setup(); const original=s.raw();
 for(const name of ['', ' ', ' 도형의 방정식 ', '가'.repeat(31)])assert.throws(()=>s.units.add(sid,cid,name));
 assert.equal(s.raw(),original);
 s.units.add(sid,cid,' 가상 단원 ');assert.equal(course(s).units[3].name,'가상 단원');
 s.units.edit(sid,cid,'virtual-unit','가'.repeat(30));assert.equal(course(s).units[3].id,'virtual-unit');
 assert.throws(()=>s.units.edit(sid,cid,'virtual-unit','집합과 명제'));
 assert.throws(()=>s.units.edit(sid,'missing','virtual-unit','수정'));
 assert.throws(()=>s.units.remove(sid,cid,'missing'));
 assert.equal(s.store.data.version, 7);
});
test('remove cleans only matching links and retains areas and other courses',()=>{
 const d=example(), c=d.semesters[0].courses[0];c.assessmentAreas[0].unitIds=['example-unit-0','example-unit-1'];c.assessmentAreas[1].unitIds=['example-unit-0'];
 const s=setup(d);s.units.remove(sid,cid,'example-unit-0');
 const expected=structuredClone(d);expected.semesters[0].courses[0].units.shift();expected.semesters[0].courses[0].assessmentAreas[0].unitIds=['example-unit-1'];expected.semesters[0].courses[0].assessmentAreas[1].unitIds=[];
 assert.deepEqual(s.store.data,expected);assert.deepEqual(s.store.load(),expected);
});
test('every failed mutation retains stored and in-memory data',()=>{
 for(const action of [s=>s.units.add(sid,cid,'가상'),s=>s.units.edit(sid,cid,'example-unit-0','가상'),s=>s.units.remove(sid,cid,'example-unit-0')]){
 const s=setup(), before=s.raw(), data=s.store.data;s.block();assert.throws(()=>action(s));assert.equal(s.raw(),before);assert.equal(s.store.data,data);
 }
});
test('v1/v2/v3 opening never writes; old long names remain readable',()=>{
 for(const version of [1,2,3]){const d=version===1?empty():example();d.version=version;if(version===2)delete d.semesters[0].courses[0].assessmentAreas;
 if(version!==1)for(const key of ['classes','progress','exams','questionIdeas', 'students', 'scores', 'materialLinks'])delete d.semesters[0].courses[0][key];
 if(version!==1)d.semesters[0].courses[0].units[0].name='가'.repeat(40);
 const s=setup(d);assert.equal(s.raw(),JSON.stringify(d));assert.equal(s.store.data.version, 7);
 if(version!==1){s.units.add(sid,cid,'가상 새 단원');assert.equal(course(s).units[0].name.length,40);}
 }
});
