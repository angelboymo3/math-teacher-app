
const fs=require('fs'),path=require('path');
module.exports=async({ev,check,shot,call,pause,profile})=>{
const helpers="window.el=id=>document.getElementById(id);window.click=id=>el(id).click();window.raw=()=>localStorage.getItem(PuliStorage.KEY);window.c=()=>PuliStorage.workspace.data.semesters[0].courses[0];window.cell=(i=0)=>el('progress-table').querySelectorAll('button')[i];";
await ev(helpers);
async function capture(name,width){if(process.env.SKIP_SCREENSHOTS==='1')return;await ev('document.fonts.ready');const m=await call('Page.getLayoutMetrics');const r=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height:Math.ceil(m.cssContentSize.height),scale:1}});fs.writeFileSync(path.join(__dirname,'..','screenshots','17-'+name+'-'+(width===360?'360':'desktop')+'.png'),Buffer.from(r.data,'base64'));}
for(const width of [1280,360]){
 await call('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});
 await ev("PuliStorage.workspace.save(PuliStorage.example());click('tab-exams');window.before=raw();cell().click();el('progress-note').value='취소 초안';click('cancel-progress')");
 await pause(100);
 await check("raw()===before && document.activeElement===cell() && cell().textContent==='미시작'",width+' cancel and defaults');
 await pause(100);await ev("cell().focus()");
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r'});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
 await pause(50);await check("el('progress-dialog').open && document.activeElement.id==='progress-state'",width+' keyboard opens');
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
 await check("document.activeElement.id==='progress-note'",width+' keyboard tab order');
 await ev("el('progress-state').value='in_progress';el('progress-note').value='가'.repeat(99)+'\\n'+'나'.repeat(100);window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('blocked')};click('save-progress')");
 await check("raw()===before && c().progress.length===0 && el('progress-dialog').open && el('progress-note').value.length===200 && el('progress-error').textContent.includes('저장')",width+' failure retains draft');
 await capture('editor',width);
 await check("el('progress-note').scrollWidth<=el('progress-note').clientWidth && el('progress-dialog').getBoundingClientRect().right<=innerWidth",width+' long memo wraps and editor fits');
 await ev("Storage.prototype.setItem=originalSet;click('save-progress');cell(1).click();el('progress-state').value='completed';click('save-progress');cell(3).click();el('progress-note').value='다른 반 메모';click('save-progress')");
 await check("c().progress.length===3 && cell().textContent.includes('진행 중') && cell(1).textContent==='완료' && cell(3).textContent.includes('다른 반 메모')",width+' independent cells');
 await check("document.documentElement.scrollWidth<=innerWidth && getComputedStyle(cell().querySelector('.progress-note')).whiteSpace==='nowrap'",width+' page fits and note truncates');
 await ev("window.left=el('progress-table').querySelector('tbody th').getBoundingClientRect().left;el('progress-scroll').scrollLeft=200");
 await check("Math.abs(el('progress-table').querySelector('tbody th').getBoundingClientRect().left-left)<2",width+' sticky class column');
 await ev("el('progress-scroll').scrollLeft=0");
 await capture('after-progress',width);
 await ev("cell().click();window.before=raw();el('progress-note').value='가'.repeat(201);click('save-progress')");
 await check("raw()===before && el('progress-dialog').open && el('progress-error').textContent.includes('200')",width+' note limit');
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await check("!el('progress-dialog').open && raw()===before",width+' escape cancels');
 await ev("new PuliUnits.Units(PuliStorage.workspace).edit('example-semester','example-course','example-unit-0','이름 변경')");
 await check("cell().getAttribute('aria-label').includes('이름 변경') && c().progress.length===3",width+' rename keeps progress');
 await ev("el('unit-list').children[0].querySelector('[data-action=delete]').click()");
 await check("el('unit-delete-summary').textContent.includes('진도 2칸')",width+' delete count');
 await ev("click('confirm-unit-delete')");
 await check("c().progress.length===1 && c().progress[0].unitId==='example-unit-1'",width+' delete cleans matching cells');
 const saved=await ev('raw()');await call('Page.reload');await pause(300);await ev(helpers);
 await check("raw()==="+JSON.stringify(saved)+" && cell().textContent==='완료'",width+' refresh retains progress');
 await ev("window.d=structuredClone(PuliStorage.workspace.data);d.semesters[0].courses[0].units=[];d.semesters[0].courses[0].progress=[];PuliStorage.workspace.save(d)");
 await check("el('progress-scroll').hidden && el('progress-empty').textContent==='단원을 추가해 주세요'",width+' no units guidance');
 await ev("PuliStorage.workspace.save(PuliStorage.empty())");
 await check("el('progress-scroll').hidden && el('progress-empty').textContent.includes('과목')",width+' no course guidance');
}
await ev("PuliStorage.workspace.save(PuliStorage.example());new PuliProgress.Progress(PuliStorage.workspace).save('example-semester','example-course','example-class-0','example-unit-0','completed','백업 메모')");
const downloads=path.join(profile,'downloads');fs.mkdirSync(downloads);await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});await ev("click('export-backup')");
let file;for(let i=0;i<40;i++){file=fs.readdirSync(downloads).find(f=>f.endsWith('.json'));if(file)break;await pause(100);}if(!file)throw Error('download missing');
const exported=fs.readFileSync(path.join(downloads,file),'utf8');
await ev("PuliStorage.workspace.save(PuliStorage.empty());window.dt=new DataTransfer();dt.items.add(new File(["+JSON.stringify(exported)+"],'backup.json'));el('backup-file').files=dt.files;el('backup-file').dispatchEvent(new Event('change'))");await pause(150);
await check("el('restore-dialog').open && PuliStorage.workspace.data.semesters.length===0",'import waits for confirmation');
await ev("click('confirm-restore')");await check("c().progress[0].note==='백업 메모' && cell().textContent.includes('완료')",'actual backup download and import roundtrip');
};
