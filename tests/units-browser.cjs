const fs=require('node:fs'),path=require('node:path');
module.exports=async({ev,check,call,pause})=>{
 const helpers=`window.el=id=>document.getElementById(id);window.click=id=>el(id).click();window.raw=()=>localStorage.getItem(PuliStorage.KEY);window.c=()=>PuliStorage.workspace.data.semesters[0].courses[0];window.action=(i,a)=>el('unit-list').children[i].querySelector('[data-action="'+a+'"]').click();window.fill=name=>el('unit-name').value=name;`;
 async function reload(){await call('Page.reload');await pause(300);await ev(helpers);}
 async function shot(label,width){if(process.env.SKIP_SCREENSHOTS==='1')return;await ev('document.fonts.ready');await ev('scrollTo(0,0)');const m=await call('Page.getLayoutMetrics');const r=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height:Math.ceil(m.cssContentSize.height),scale:1}});fs.writeFileSync(path.join(__dirname,'..','screenshots',`15-${label}-${width===360?'360':'desktop'}.png`),Buffer.from(r.data,'base64'));}
 await ev(helpers);
 for(const width of [1280,360]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});
  await ev(`PuliStorage.workspace.save(PuliStorage.example());click('tab-exams')`);
  await check(`el('unit-list').children.length===3 && document.documentElement.scrollWidth<=innerWidth`,width+' list fits');
  await ev(`window.before=raw();click('add-unit');fill('취소 초안');click('cancel-unit');action(0,'edit');fill('수정 취소');click('cancel-unit')`);
  await check(`raw()===before && !el('unit-dialog').open`,width+' add and edit cancellation');
  await ev(`click('add-unit')`);
  for(const name of [' ','도형의 방정식','가'.repeat(31)]){await ev(`fill(${JSON.stringify(name)});click('save-unit')`);await check(`raw()===before && el('unit-name-error').textContent.length>0 && el('unit-name').getAttribute('aria-invalid')==='true'`,width+' nearby validation');}
  await shot('error',width);
  await ev(`fill('가상 추가 단원');window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('blocked')};click('save-unit')`);
  await check(`raw()===before && c().units.length===3 && el('unit-dialog').open && el('unit-name').value==='가상 추가 단원' && el('unit-error').textContent.includes('저장')`,width+' failed add keeps draft');
  await ev(`Storage.prototype.setItem=originalSet;click('save-unit');window.savedId=c().units[3].id;window.before=raw();action(3,'edit');fill('가'.repeat(30));Storage.prototype.setItem=()=>{throw Error('blocked')};click('save-unit')`);
  await check(`raw()===before && el('unit-name').value==='가'.repeat(30) && el('unit-dialog').open`,width+' failed edit keeps draft');
  await ev(`Storage.prototype.setItem=originalSet;click('save-unit')`);
  await check(`c().units[3].id===savedId && c().units[3].name==='가'.repeat(30) && document.documentElement.scrollWidth<=innerWidth`,width+' rename stable ID and 30 character layout');
  await ev(`window.d=structuredClone(PuliStorage.workspace.data);d.semesters[0].courses[0].assessmentAreas[0].unitIds=[savedId,'example-unit-0'];d.semesters[0].courses[0].assessmentAreas[1].unitIds=[savedId];PuliStorage.workspace.save(d);window.before=raw();action(3,'delete')`);
  await check(`el('unit-delete-summary').textContent.includes('평가영역 2개') && document.activeElement.id==='cancel-unit-delete' && el('unit-dialog').getBoundingClientRect().right<=innerWidth`,width+' delete count and dialog fits');await shot('delete',width);
  await ev(`click('cancel-unit-delete')`);await check(`raw()===before`,width+' delete cancellation');
  await ev(`action(3,'delete');Storage.prototype.setItem=()=>{throw Error('blocked')};click('confirm-unit-delete')`);await check(`raw()===before && c().units.length===4 && el('unit-dialog').open`,width+' failed delete preserves links');
  await ev(`Storage.prototype.setItem=originalSet;click('confirm-unit-delete')`);
  await check(`c().units.length===3 && c().assessmentAreas.length===3 && c().assessmentAreas[0].unitIds.join()==='example-unit-0' && c().assessmentAreas[1].unitIds.length===0`,width+' exact link cleanup');
  const saved=await ev('raw()');await reload();await check(`raw()===${JSON.stringify(saved)} && el('unit-list').children.length===3`,width+' refresh');
  await ev(`window.d=structuredClone(PuliStorage.workspace.data);d.semesters[0].courses[0].units=[];for(const a of d.semesters[0].courses[0].assessmentAreas)a.unitIds=[];PuliStorage.workspace.save(d)`);
  await check(`el('unit-empty').textContent==='단원을 추가해 주세요' && !el('unit-empty').hidden`,width+' empty guidance');await shot('empty',width);
  await ev(`PuliStorage.workspace.save(PuliStorage.empty())`);await check(`el('add-unit').disabled && el('unit-name').disabled && el('unit-empty').textContent.includes('과목')`,width+' no course blocks inputs');await shot('no-course',width);
  await ev(`PuliStorage.workspace.save(PuliStorage.example())`);await shot('after-units',width);
 }
};
