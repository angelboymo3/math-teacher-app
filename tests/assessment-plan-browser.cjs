const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
module.exports = async ({ ev, check, shot, call, pause, profile }) => {
  const helpers = `window.el=id=>document.getElementById(id);window.click=id=>el(id).click();window.raw=()=>localStorage.getItem(PuliStorage.KEY);window.inject=async value=>{const dt=new DataTransfer();dt.items.add(new File([JSON.stringify(value)],'backup.json'));el('backup-file').files=dt.files;el('backup-file').dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,100));};`;
  async function reload() {
    await call('Page.reload'); await pause(300);
    for (let i = 0; i < 40; i++) { if (await ev('document.readyState==="complete" && !!window.PuliAssessmentPlan')) break; await pause(100); }
    await ev(helpers);
  }
  await ev(helpers);
  await check(`PuliStorage.workspace.data.version===7 && el('course-context').textContent.includes('공통수학2 (예시)') && PuliStorage.workspace.data.semesters[0].courses[0].units.length===3`, 'fresh example and assessment module load');
  for (const width of [1280, 360]) {
    await ev('PuliStorage.workspace.save(PuliStorage.example())');
    await reload();
    await shot(`screenshots/13-after-assessment-storage-${width===360?'360':'desktop'}.png`, width);
    await check(`document.documentElement.scrollWidth<=innerWidth && el('assessment-list').children.length===3 && el('assessment-warning').hidden`, width+' initial assessment list fits');
    for (const version of [1, 2, 3]) {
      const value = await ev(`(()=>{const d=PuliStorage.example();if(${version}===1)return {...PuliStorage.empty(),version:1};d.semesters.push({id:'virtual-semester',name:'가상 두 번째 학기',courses:[{id:'virtual-course',name:'가상 과목',grade:'2학년',classCount:2,units:[],assessmentAreas:[]}]});d.version=${version};for(const s of d.semesters)for(const c of s.courses)for(const key of ['classes','progress','exams','questionIdeas', 'students', 'scores', 'materialLinks'])delete c[key];if(d.version===2){for(const s of d.semesters)for(const c of s.courses)delete c.assessmentAreas;}else{d.semesters[0].courses[0].assessmentAreas=[{id:'virtual-area',name:'가상 평가',weight:33.3,maxScore:100,achievementNotes:'가상 메모',unitIds:['example-unit-0']}];}return d;})()`);
      const original = JSON.stringify(value, null, 2);
      await ev(`localStorage.setItem(PuliStorage.KEY,${JSON.stringify(original)})`); await reload();
      await check(`raw()===${JSON.stringify(original)} && PuliStorage.workspace.data.version===7`, width+` v${version} load preserves original bytes`);
      const downloads = path.join(profile, `downloads-${width}-${version}`); fs.mkdirSync(downloads);
      await call('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
      await ev(`click('export-backup')`);
      let file;
      for (let i=0;i<40;i++) { file=fs.readdirSync(downloads).find(f=>f.endsWith('.json'));if(file)break;await pause(100); }
      assert.ok(file, 'backup download');
      const exported = JSON.parse(fs.readFileSync(path.join(downloads,file),'utf8'));
      assert.equal(exported.version, 7);
      assert.deepEqual(exported,await ev('PuliStorage.workspace.data'));
      await check(`raw()===${JSON.stringify(original)}`, width+` v${version} export preserves original bytes`);
      await ev(`await inject(${JSON.stringify(value)})`);
      const count = version === 1 ? 0 : 2;
      await check(`el('restore-dialog').open && el('restore-summary').textContent.includes('학기 ${count}개 · 과목 ${count}개') && el('restore-dialog').getBoundingClientRect().right<=innerWidth`, width+` v${version} actual counts and confirmation fit`);
      await ev(`click('cancel-restore')`);
      await check(`raw()===${JSON.stringify(original)}`, width+` v${version} import cancellation preserves original`);
      await ev(`await inject(${JSON.stringify(value)});click('confirm-restore')`);
      await check(`JSON.parse(raw()).version===7 && PuliStorage.workspace.data.semesters.length===${count}`, width+` v${version} confirmed import replaces store`);
      await reload();
      await check(`PuliStorage.workspace.data.semesters.length===${count}`, width+` v${version} reload retains imported data without reseeding`);
    }
    await ev(`window.before=raw();window.bad=structuredClone(PuliStorage.workspace.data);bad.semesters[0].courses[0].assessmentAreas[0].unitIds=['missing'];await inject(bad)`);
    await check(`raw()===before && !el('restore-dialog').open && el('backup-status').textContent.includes('연결 단원')`, width+' invalid backup rejected without replacement');
    await ev(`window.plan=new PuliAssessmentPlan.AssessmentPlan(PuliStorage.workspace);plan.edit('example-semester','example-course','virtual-area',{name:'가상 평가 수정',weight:0.1,maxScore:20});plan.add('example-semester','example-course',{name:'가상 추가 평가',weight:0.2,maxScore:30});`);
    await check(`plan.total('example-semester','example-course')===0.3`, width+' browser uses exact tenths');
  }
};
