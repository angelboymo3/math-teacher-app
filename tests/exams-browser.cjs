const fs=require('fs'),path=require('path');
module.exports=async({ev,check,call,pause,profile})=>{
const helpers="window.el=id=>document.getElementById(id);window.click=id=>el(id).click();window.raw=()=>localStorage.getItem(PuliStorage.KEY);window.c=()=>PuliStorage.workspace.data.semesters[0].courses[0];window.row=(i=0)=>el('exam-list').children[i];window.action=(a,i=0)=>row(i).querySelector('[data-action='+a+']').click();";
async function key(key,code,n,text){await call('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode:n,...(text?{text}:{})});await call('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:n});}
async function capture(name,width){if(process.env.SKIP_SCREENSHOTS==='1')return;await ev('document.fonts.ready');const m=await call('Page.getLayoutMetrics');const r=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height:Math.ceil(m.cssContentSize.height),scale:1}});fs.writeFileSync(path.join(__dirname,'..','screenshots','18-'+name+'-'+(width===360?'360':'desktop')+'.png'),Buffer.from(r.data,'base64'));}
for(const width of [1280,360]){
 await call('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});await ev(helpers);
 await ev("PuliStorage.workspace.save(PuliStorage.example());click('tab-exams');window.before=raw()");
 await check("el('exam-empty').textContent==='시험 일정을 추가해 주세요'",width+' empty guidance');
 await ev("el('add-exam').focus()");await key('Enter','Enter',13,'\r');
 await check("el('exam-dialog').open && document.activeElement.id==='exam-name'",width+' keyboard opens');
 await key('Tab','Tab',9);await check("document.activeElement.id==='exam-date'",width+' keyboard date');
 await key('Tab','Tab',9);await key(' ','Space',32,' ');
 await check("el('exam-units').querySelector('input').checked",width+' keyboard checkbox');
 await ev("el('exam-name').value='취소 초안';click('cancel-exam')");await check("raw()===before",width+' add cancel');
 await ev("click('add-exam');click('save-exam')");await check("raw()===before && el('exam-name').getAttribute('aria-invalid')==='true'",width+' required name');
 await ev("el('exam-name').value='가'.repeat(31);click('save-exam')");await check("el('exam-error').textContent.includes('30') && raw()===before",width+' long name rejected');
 await ev("el('exam-name').value='중간고사';el('exam-date').value='2026-02-31';click('save-exam')");
 await check("el('exam-date').getAttribute('aria-invalid')==='true' && raw()===before",width+' invalid date rejected');
 await ev("el('exam-date').value='';click('save-exam')");
 await check("row().textContent.includes('날짜 미정') && row().textContent.includes('범위 미정')",width+' unknowns saved');
 await ev("action('edit');el('exam-name').value='취소 수정';click('cancel-exam');window.before=raw();action('delete');click('cancel-exam-delete')");
 await check("raw()===before && c().exams[0].name==='중간고사'",width+' edit and delete cancel');
 await ev("action('edit');el('exam-date').value='2026-12-20';el('exam-units').querySelectorAll('input')[2].click();el('exam-units').querySelectorAll('input')[0].click();window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('blocked')};click('save-exam')");
 await check("raw()===before && el('exam-dialog').open && el('exam-date').value==='2026-12-20' && el('exam-units').querySelectorAll('input:checked').length===2 && el('exam-error').textContent.includes('저장')",width+' failed save preserves original and draft');
 await capture('editor',width);
 await check("document.documentElement.scrollWidth<=innerWidth && el('exam-dialog').getBoundingClientRect().right<=innerWidth",width+' editor fits');
 await ev("Storage.prototype.setItem=originalSet;click('save-exam');click('add-exam');el('exam-name').value='기말고사';el('exam-date').value='2026-12-01';click('save-exam');click('add-exam');el('exam-name').value='추가 시험';click('save-exam')");
 await check("row(0).textContent.includes('기말고사') && row(2).textContent.includes('날짜 미정') && row(1).textContent.indexOf('도형')<row(1).textContent.indexOf('함수')",width+' sorted dates and scope');
 await capture('after-exams',width);
 await check("document.documentElement.scrollWidth<=innerWidth",width+' page fits');
 await ev("new PuliUnits.Units(PuliStorage.workspace).edit('example-semester','example-course','example-unit-0','이름 변경')");
 await check("row(1).textContent.includes('이름 변경')",width+' renamed unit reflected');
 await ev("el('unit-list').children[0].querySelector('[data-action=delete]').click()");
 await check("el('unit-delete-summary').textContent.includes('시험 1개') && el('unit-delete-summary').textContent.includes('평가영역 0개, 진도 0칸')",width+' deletion impact');
 await ev("click('confirm-unit-delete')");await check("c().exams.length===3 && c().exams[0].unitIds.length===1 && !row(1).textContent.includes('이름 변경')",width+' removes scope only');
 await ev("action('delete');window.before=raw();Storage.prototype.setItem=()=>{throw Error('blocked')};click('confirm-exam-delete')");
 await check("raw()===before && el('exam-dialog').open",width+' failed delete preserves data');
 await ev("Storage.prototype.setItem=originalSet;click('confirm-exam-delete')");await check("c().exams.length===2",width+' confirmed delete');
 const saved=await ev('raw()');await call('Page.reload');await pause(300);await ev(helpers);
 await check("raw()==="+JSON.stringify(saved)+" && c().exams.length===2",width+' reload retains exams');
 await ev("click('add-exam');el('exam-name').value='escape 초안'");await key('Escape','Escape',27);await pause(100);
 await check("!el('exam-dialog').open && document.activeElement.id==='add-exam'",width+' escape and focus return');
 await ev("window.d=structuredClone(PuliStorage.workspace.data);d.semesters[0].courses[0].units=[];d.semesters[0].courses[0].exams.forEach(e=>e.unitIds=[]);PuliStorage.workspace.save(d);click('add-exam')");
 await check("el('exam-units').textContent==='단원이 없어요'",width+' no units');
 await ev("click('cancel-exam');PuliStorage.workspace.save(PuliStorage.empty())");await check("el('add-exam').disabled && el('exam-name').disabled && el('exam-empty').textContent.includes('과목')",width+' no course blocks input');
}
await ev("PuliStorage.workspace.save(PuliStorage.example());new PuliExams.Exams(PuliStorage.workspace).add('example-semester','example-course',{name:'백업 시험',date:'2026-12-15',unitIds:['example-unit-0','example-unit-2']});window.expected=raw()");
const expected=await ev('raw()'),downloads=path.join(profile,'downloads');fs.mkdirSync(downloads);await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});await ev("click('export-backup')");
let file;for(let i=0;i<40;i++){file=fs.readdirSync(downloads).find(f=>f.endsWith('.json'));if(file)break;await pause(100);}if(!file)throw Error('download missing');
const exported=fs.readFileSync(path.join(downloads,file),'utf8');
await ev("PuliStorage.workspace.save(PuliStorage.empty());window.dt=new DataTransfer();dt.items.add(new File(["+JSON.stringify(exported)+"],'backup.json'));el('backup-file').files=dt.files;el('backup-file').dispatchEvent(new Event('change'))");await pause(150);
await check("el('restore-dialog').open && PuliStorage.workspace.data.semesters.length===0",'import waits for confirmation');
await ev("click('confirm-restore')");await check("raw()==="+JSON.stringify(expected),'actual export/import roundtrip');
};
