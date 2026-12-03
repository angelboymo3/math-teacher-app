const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
module.exports = async ({ev,check,shot,call,pause,profile}) => {
  const helpers = `window.el=id=>document.getElementById(id);window.click=id=>el(id).click();window.raw=()=>localStorage.getItem(PuliStorage.KEY);window.c=()=>PuliStorage.workspace.data.semesters[0].courses[0];window.editCount=n=>{click('manage-courses');click('edit-course');el('course-count').value=n;};window.inject=async value=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const dt=new DataTransfer();dt.items.add(new File([JSON.stringify(value)],'backup.json'));el('backup-file').files=dt.files;el('backup-file').dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,100));};`;
  await ev(helpers);
  for (const width of [1280,360]) {
    await call('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});
    await ev(`PuliStorage.workspace.save(PuliStorage.example());window.d=structuredClone(PuliStorage.workspace.data);d.semesters[0].courses[0].progress=[{classId:c().classes[2].id,unitId:c().units[0].id,status:'in_progress',note:'가상 복습'}];d.semesters[0].courses[0].exams=[{id:'exam-a',name:'가상 시험',date:'',rangeNote:'',unitIds:[c().units[0].id]}];d.semesters[0].courses[0].questionIdeas=[{id:'idea-a',text:'가상 문항'}];PuliStorage.workspace.save(d);window.before=raw();window.snapshot=PuliStorage.workspace.data;editCount(2);el('course-name').value='취소할 과목 수정'`);
    await check(`el('course-dialog').getBoundingClientRect().right<=innerWidth && document.documentElement.scrollWidth<=innerWidth`,width+' edit fits');
    let saving = ev(`click('save-course')`); await pause(150); await call('Page.handleJavaScriptDialog',{accept:false}); await saving;
    await check(`raw()===before && PuliStorage.workspace.data===snapshot && el('course-dialog').open`,width+' native reduction cancel preserves everything');
    saving = ev(`click('save-course')`); await pause(150); await call('Page.handleJavaScriptDialog',{accept:true}); await saving;
    await check(`c().classCount===2 && c().classes.length===2 && c().progress.length===0 && c().exams.length===1 && c().questionIdeas.length===1 && !el('course-dialog').open`,width+' confirmed reduction removes only end class and progress');
    await ev(`window.oldIds=c().classes.map(x=>x.id);editCount(4);click('save-course')`);
    await check(`c().classes.length===4 && c().classCount===4 && c().classes[0].id===oldIds[0] && c().classes[1].id===oldIds[1] && new Set(c().classes.map(x=>x.id)).size===4 && c().classes[3].name==='4반'`,width+' growth keeps IDs and adds classes');
    const downloads=path.join(profile,'v4-'+width);fs.mkdirSync(downloads);await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});await ev(`window.before=raw();click('export-backup')`);
    let file;for(let i=0;i<40;i++){file=fs.readdirSync(downloads).find(f=>f.endsWith('.json'));if(file)break;await pause(100);}assert.ok(file);
    const backup=JSON.parse(fs.readFileSync(path.join(downloads,file),'utf8'));assert.deepEqual(backup,await ev('PuliStorage.workspace.data'));
    await check('raw()===before',width+' v4 export does not write');
    await ev(`await inject(PuliStorage.empty());click('cancel-restore')`);await check('raw()===before',width+' replacement cancellation');
    await ev(`await inject(PuliStorage.empty());click('confirm-restore');await inject(${JSON.stringify(backup)});click('confirm-restore')`);
    await check('raw()===before',width+' populated lists survive actual backup replacement');
    await call('Page.reload');await pause(300);await ev(helpers);
    await check(`c().exams.length===1 && c().questionIdeas.length===1`,width+' reload retains new lists');
    for(const tab of ['assessment-plan','performance','materials','exams','records']) {
      await ev(`click('tab-${tab}')`);await check(`!el('${tab}').hidden && document.documentElement.scrollWidth<=innerWidth`,width+' '+tab+' fits');
    }
    await ev(`PuliStorage.workspace.save(PuliStorage.example());click('tab-assessment-plan')`);
    await shot('screenshots/16-after-storage-v4-'+(width===360?'360':'desktop')+'.png',width);
  }
};
