const test = require('node:test'), assert = require('node:assert/strict');
const { Store, empty, example, validate, parse } = require('../assets/storage.js');
const { Courses } = require('../assets/courses.js');
const course = d => d.semesters[0].courses[0];
function fixture() {
  const d = example();
  course(d).materialLinks = [{id:'virtual-link-1',title:'함수 연습',url:'https://example.com/math',unitId:course(d).units[0].id,memo:'수업 마무리용'}];
  return d;
}
function setup(d) {
  let raw = JSON.stringify(d, null, 2), writes = 0;
  const store = new Store(() => ({getItem:()=>raw,setItem:(_,v)=>{raw=v;writes++;}}));store.load();
  return {store,raw:()=>raw,writes:()=>writes};
}
test('버전 1~6 복원은 원본과 모든 기존 항목을 보존하고 저장 확정 때만 7로 기록한다',()=>{
  for(const version of [1,2,3,4,5,6]){
    const d=version===1?empty():example();d.version=version;
    for(const s of d.semesters)for(const c of s.courses){
      delete c.materialLinks;
      if(version<6){delete c.students;delete c.scores;}
      if(version<4)for(const k of ['classes','progress','exams','questionIdeas'])delete c[k];
      if(version<3)delete c.assessmentAreas;
    }
    const before=structuredClone(d),s=setup(d),raw=s.raw(),out=parse(JSON.stringify(s.store.data));
    assert.equal(out.version,7);assert.equal(s.writes(),0);assert.equal(s.raw(),raw);assert.deepEqual(d,before);
    if(version>1){assert.deepEqual(course(out).materialLinks,[]);for(const [key,value] of Object.entries(course(d)))assert.deepEqual(course(out)[key],value);}
    s.store.save(out);assert.equal(s.writes(),1);assert.deepEqual(s.store.load(),out);
  }
});
test('버전 7 링크는 공백 정리 후 저장·가져오기·재열기에서 같고 경계 길이와 미연결을 허용한다',()=>{
  const d=fixture(),link=course(d).materialLinks[0];
  Object.assign(link,{title:'  '+ '가'.repeat(100)+'  ',url:' https://example.com/'+ 'a'.repeat(2048-20)+' ',memo:' '+ '나'.repeat(500)+' ',unitId:null});
  const normalized=validate(d),s=setup(example());s.store.save(d);
  assert.deepEqual(s.store.data,normalized);assert.deepEqual(parse(JSON.stringify(d)),normalized);assert.deepEqual(s.store.load(),normalized);
  assert.equal(course(normalized).materialLinks[0].url.length,2048);
});
test('잘못된 링크·주소·번호·중복은 저장과 가져오기 모두 원본 변경 없이 거절한다',()=>{
  const edits=[
    c=>delete c.materialLinks,c=>c.materialLinks=null,c=>c.materialLinks.push({...c.materialLinks[0]}),
    ...['',null,3].map(id=>c=>c.materialLinks[0].id=id),
    c=>c.materialLinks[0].id=c.units[0].id,c=>c.materialLinks[0].extra=true,c=>delete c.materialLinks[0].memo,
    ...['',3,'missing',{},false].map(unitId=>c=>c.materialLinks[0].unitId=unitId),
    ...['',' ','가'.repeat(101),null,1].map(title=>c=>c.materialLinks[0].title=title),
    ...[null,1,'가'.repeat(501)].map(memo=>c=>c.materialLinks[0].memo=memo),
    ...['',' ','https://','http://example.com','javascript:alert(1)','data:text/html,test','https://bad host','https://example.com/\npath','https://example.com/\\path','https://[bad]','https://example.com:99999','https://example.com/'+ 'a'.repeat(2049),null,1].map(url=>c=>c.materialLinks[0].url=url)
  ];
  const s=setup(fixture()),raw=s.raw(),snapshot=s.store.data;
  for(const edit of edits){const d=fixture();edit(course(d));assert.throws(()=>s.store.save(d));assert.throws(()=>parse(JSON.stringify(d)));assert.equal(s.raw(),raw);assert.equal(s.store.data,snapshot);}
  const d=fixture(),foreign=structuredClone(course(example()));
  foreign.id='virtual-other-course';foreign.name='가상 다른 과목';foreign.units=[{id:'virtual-other-unit',name:'가상 단원'}];foreign.classes=[{id:'virtual-other-class',name:'1반'}];foreign.classCount=1;
  for(const k of ['assessmentAreas','students','scores','progress','exams','questionIdeas','materialLinks'])foreign[k]=[];
  d.semesters[0].courses.push(foreign);validate(d);course(d).materialLinks[0].unitId='virtual-other-unit';assert.throws(()=>validate(d));
});
test('예시 과목과 새 과목은 빈 링크 목록으로 시작한다',()=>{
  const s=setup(example());assert.deepEqual(course(s.store.data).materialLinks,[]);
  let n=0;new Courses(s.store,()=> 'virtual-new-'+ ++n).add('example-semester',{name:'가상 새 과목',grade:'1학년',classCount:1});
  assert.deepEqual(s.store.data.semesters[0].courses[1].materialLinks,[]);
});
