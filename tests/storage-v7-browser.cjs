const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
module.exports=async ctx=>{
  const {ev,check,shot,call,pause,profile}=ctx;
  await require('./storage-v6-browser.cjs')({...ctx,shot:async()=>{}});
  for(const width of [1280,360]){
    await call('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});
    await ev(`window.d=PuliStorage.example();d.semesters[0].courses[0].materialLinks=[{id:'virtual-link-1',title:'함수 연습',url:'https://example.com/math',unitId:'example-unit-0',memo:'수업 마무리용'},{id:'virtual-link-2',title:'가상 참고 자료',url:'https://example.com/reference',unitId:null,memo:''}];PuliStorage.workspace.save(d);window.before=raw()`);
    const folder=path.join(profile,'v7-'+width);fs.mkdirSync(folder);
    await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:folder});await ev("click('export-backup')");
    let file;for(let i=0;i<40;i++){file=fs.readdirSync(folder).find(f=>f.endsWith('.json'));if(file)break;await pause(100);}assert.ok(file);
    const backup=JSON.parse(fs.readFileSync(path.join(folder,file),'utf8'));assert.equal(backup.version,7);assert.equal(backup.semesters[0].courses[0].materialLinks.length,2);
    await ev("await inject(PuliStorage.empty());click('cancel-restore')");
    await check('raw()===before',width+' 버전 7 가져오기 취소 보존');
    await ev("await inject(PuliStorage.empty());click('confirm-restore')");
    await ev(`await inject(${JSON.stringify(backup)});click('confirm-restore')`);
    await check('raw()===before',width+' 버전 7 실제 다운로드와 전체 교체 왕복');
    await ev("window.bad=JSON.parse(raw());bad.semesters[0].courses[0].materialLinks[0].url='javascript:alert(1)';await inject(bad)");
    await check("raw()===before && !el('restore-dialog').open",width+' 위험한 주소 가져오기 거절');
    await call('Page.reload');await pause(300);
    await check("PuliStorage.workspace.data.semesters[0].courses[0].materialLinks.length===2",width+' 재열기 링크 보존');
    for(const tab of ['assessment-plan','performance','materials','exams','records']){
      await ev(`document.getElementById('tab-${tab}').click()`);
      await check(`!document.getElementById('${tab}').hidden && document.documentElement.scrollWidth<=innerWidth`,width+' '+tab+' 화면 정상');
    }
    await ev("document.getElementById('tab-assessment-plan').click()");
    await shot('screenshots/23-after-material-links-'+(width===360?'360':'desktop')+'.png',width);
    await ev("window.el=id=>document.getElementById(id);window.click=id=>el(id).click();window.raw=()=>localStorage.getItem(PuliStorage.KEY);window.inject=async d=>{const dt=new DataTransfer();dt.items.add(new File([JSON.stringify(d)],'backup.json'));el('backup-file').files=dt.files;el('backup-file').dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,100));}");
  }
};
