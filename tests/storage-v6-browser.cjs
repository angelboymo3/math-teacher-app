const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async({ev,check,shot,call,pause,profile})=>{
  const helpers=`window.el=id=>document.getElementById(id);window.click=id=>el(id).click();window.raw=()=>localStorage.getItem(PuliStorage.KEY);window.c=()=>PuliStorage.workspace.data.semesters[0].courses[0];window.seed=()=>{const d=PuliStorage.example(),c=d.semesters[0].courses[0];c.students=[{id:'student-1',classId:c.classes[0].id,name:'학생1'},{id:'student-2',classId:c.classes[2].id,name:'학생1'}];c.scores=[{studentId:'student-1',assessmentAreaId:'example-area-report',score:15.5},{studentId:'student-2',assessmentAreaId:'example-area-report',score:0}];PuliStorage.workspace.save(d);};window.inject=async d=>{const dt=new DataTransfer();dt.items.add(new File([JSON.stringify(d)],'backup.json'));el('backup-file').files=dt.files;el('backup-file').dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,100));};window.areaAction=action=>el('assessment-list').querySelector('[data-area-id="example-area-report"] [data-action='+action+']').click();`;
  await ev(helpers);
  for(const width of [1280,360]){
    await call('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});
    await ev(`seed();click('tab-assessment-plan');window.before=raw();window.snapshot=PuliStorage.workspace.data;areaAction('delete')`);
    await check(`el('assessment-delete-summary').textContent.includes('점수 2칸(0점 포함)')`,width+' delete counts zero cells');
    await shot('screenshots/20-delete-storage-v6-'+width+'.png',width);
    await check(`document.documentElement.scrollWidth<=innerWidth && el('assessment-dialog').scrollWidth<=el('assessment-dialog').clientWidth`,width+' deletion fits');
    await ev(`click('cancel-assessment-delete')`);await check(`raw()===before && PuliStorage.workspace.data===snapshot`,width+' area cancel retains data');
    await ev(`areaAction('edit');el('assessment-maxScore').value='15';el('assessment-form').requestSubmit()`);
    await check(`raw()===before && el('assessment-maxScore-error').textContent.includes('이미 입력된 점수') && el('assessment-maxScore').getAttribute('aria-invalid')==='true'`,width+' max reduction reason');
    await shot('screenshots/20-error-storage-v6-'+width+'.png',width);
    await ev(`click('cancel-assessment');areaAction('delete');window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('blocked')};click('confirm-assessment-delete')`);
    await check(`raw()===before && PuliStorage.workspace.data===snapshot && el('assessment-dialog').open`,width+' failed area deletion keeps original');
    await ev(`Storage.prototype.setItem=originalSet;click('confirm-assessment-delete')`);
    await check(`c().scores.length===0 && c().students.length===2 && !c().assessmentAreas.some(a=>a.id==='example-area-report')`,width+' area and scores deleted together');
    await ev(`seed();window.before=raw();window.snapshot=PuliStorage.workspace.data;click('manage-courses');click('edit-course');el('course-count').value='2';el('course-name').value='가상 수정';window.nativeConfirm=window.confirm;window.confirm=message=>{window.confirmText=message;return false};click('save-course');window.confirm=nativeConfirm`);
    await check(`confirmText.includes('학생 1명') && confirmText.includes('점수 1칸(0점 포함)') && raw()===before && PuliStorage.workspace.data===snapshot`,width+' reduction counts and cancellation');
    let saving=ev(`click('save-course')`);await pause(150);await call('Page.handleJavaScriptDialog',{accept:false});await saving;
    await check(`raw()===before && PuliStorage.workspace.data===snapshot`,width+' native reduction cancel');
    await ev(`Storage.prototype.setItem=()=>{throw Error('blocked')}`);
    saving=ev(`click('save-course')`);await pause(150);await call('Page.handleJavaScriptDialog',{accept:true});await saving;
    await check(`raw()===before && PuliStorage.workspace.data===snapshot && el('course-dialog').open`,width+' failed reduction preserves original');
    await ev(`Storage.prototype.setItem=originalSet`);
    saving=ev(`click('save-course')`);await pause(150);await call('Page.handleJavaScriptDialog',{accept:true});await saving;
    await check(`c().students.length===1 && c().scores.length===1 && c().scores[0].score===15.5 && c().classes.length===2`,width+' native confirmed reduction');
    for(const version of [1,2,3,4,5,6]){
      const d=await ev(`(()=>{const d=${version}===1?PuliStorage.empty():PuliStorage.example();d.version=${version};for(const s of d.semesters)for(const c of s.courses){if(d.version<7)delete c.materialLinks;if(d.version<6){delete c.students;delete c.scores;}if(d.version<4)for(const k of ['classes','progress','exams','questionIdeas'])delete c[k];if(d.version<3)delete c.assessmentAreas;}return d;})()`);
      await ev(`localStorage.setItem(PuliStorage.KEY,${JSON.stringify(JSON.stringify(d,null,2))});PuliStorage.workspace.load();window.before=raw()`);
      const folder=path.join(profile,`v6-${width}-${version}`);fs.mkdirSync(folder);await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:folder});await ev(`click('export-backup')`);
      let file;for(let i=0;i<40;i++){file=fs.readdirSync(folder).find(f=>f.endsWith('.json'));if(file)break;await pause(100);}assert.ok(file);
      const backup=JSON.parse(fs.readFileSync(path.join(folder,file),'utf8'));assert.equal(backup.version,7);
      await check(`raw()===before`,width+` v${version} opening/export preserves bytes`);
      await ev(`await inject(${JSON.stringify(d)});click('cancel-restore')`);await check('raw()===before',width+` v${version} restore cancel`);
      await ev(`await inject(${JSON.stringify(d)});click('confirm-restore')`);await check('PuliStorage.workspace.data.version===7',width+` v${version} restore confirmed`);
    }
    await ev(`seed();window.backup=JSON.parse(raw());await inject(PuliStorage.empty());click('confirm-restore');await inject(backup);click('confirm-restore')`);
    await check(`JSON.stringify(PuliStorage.workspace.data)===JSON.stringify(backup) && c().scores[1].score===0`,width+' populated v6 replacement roundtrip');
    await call('Page.reload');await pause(300);await ev(helpers);
    await check(`c().scores[0].score===15.5 && c().scores[1].score===0`,width+' reload preserves scores');
    for(const tab of ['assessment-plan','performance','materials','exams','records']){await ev(`click('tab-${tab}')`);await check(`!el('${tab}').hidden && document.documentElement.scrollWidth<=innerWidth`,width+' '+tab+' fits');}
    await ev(`click('tab-assessment-plan')`);await shot('screenshots/20-after-storage-v6-'+(width===360?'360':'desktop')+'.png',width);
  }
};
