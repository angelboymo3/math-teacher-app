const fs = require('node:fs'), path = require('node:path');
module.exports = async ({ ev, check, shot, call, pause }) => {
  const helpers = `window.el=id=>document.getElementById(id);window.click=id=>el(id).click();window.raw=()=>localStorage.getItem(PuliStorage.KEY);window.areas=()=>PuliStorage.workspace.data.semesters.find(s=>s.id===PuliStorage.workspace.data.selectedSemesterId)?.courses.find(c=>c.id===PuliStorage.workspace.data.selectedCourseId)?.assessmentAreas;window.rowAction=(index,action)=>el('assessment-list').children[index].querySelector('[data-action="'+action+'"]').click();window.fill=(name,weight,maxScore,notes='')=>{el('assessment-name').value=name;el('assessment-weight').value=weight;el('assessment-maxScore').value=maxScore;el('assessment-achievementNotes').value=notes;};window.inject=async value=>{const dt=new DataTransfer();dt.items.add(new File([JSON.stringify(value)],'backup.json'));el('backup-file').files=dt.files;el('backup-file').dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,100));};`;
  async function reload() {
    await call('Page.reload'); await pause(300);
    for(let i=0;i<40;i++){if(await ev('document.readyState==="complete" && !!document.getElementById("assessment-list").children.length || document.readyState==="complete" && !!window.PuliAssessmentPlan'))break;await pause(100);}
    await ev(helpers);
  }
  async function capture(label, width, full = false) {
    if (process.env.SKIP_SCREENSHOTS === '1') { await call('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false}); return; }
    await call('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});
    await ev('document.fonts.ready');
    await ev('scrollTo(0,0)');
    const metrics = await call('Page.getLayoutMetrics');
    const args = full ? { captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.ceil(metrics.cssContentSize.height), scale: 1 } } : {};
    const result = await call('Page.captureScreenshot', { format: 'png', ...args });
    fs.writeFileSync(path.join(__dirname, '..', 'screenshots', `14-${label}-${width===360?'360':'desktop'}.png`), Buffer.from(result.data, 'base64'));
  }
  await ev(helpers);
  await check(`areas().length===3 && areas()[0].weight===60 && el('assessment-total').textContent.includes('100%') && el('assessment-warning').hidden`, 'first-visit example areas and 100 percent');
  for (const width of [1280, 360]) {
    await ev('PuliStorage.workspace.save(PuliStorage.example())'); await reload();
    await capture('after-assessment-ui', width, true);
    await check(`document.documentElement.scrollWidth<=innerWidth && [...el('assessment-list').children].every(r=>r.getBoundingClientRect().right<=innerWidth)`, width+' list fits');
    await ev(`window.before=raw();click('add-assessment');fill('취소할 영역',10,20,'초안');`);
    await check(`raw()===before && el('assessment-list').children.length===3 && document.activeElement.id==='assessment-name'`, width+' unsaved add is a draft');
    await capture('form',width);
    await check(`['assessment-dialog','assessment-name','assessment-weight','assessment-maxScore','assessment-achievementNotes'].every(id=>{const r=el(id).getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})`, width+' form fits');
    if(width===360) await check(`el('assessment-maxScore').getBoundingClientRect().top>el('assessment-weight').getBoundingClientRect().bottom`, '360 stacked inputs');
    await ev(`click('cancel-assessment')`); await pause(50);
    await check(`raw()===before && !el('assessment-dialog').open && document.activeElement.id==='add-assessment'`, width+' add cancel and focus return');
    await ev(`rowAction(0,'edit');fill('취소한 수정',5,10);click('cancel-assessment')`);
    await check(`raw()===before && el('assessment-list').children[0].textContent.includes('지필평가')`, width+' edit cancellation');
    await ev(`click('add-assessment')`);
    for (const [name, weight, maxScore, field] of [
      [' ',20,20,'name'], [' 지필평가 ',20,20,'name'], ['가상 평가',-1,20,'weight'], ['가상 평가',101,20,'weight'],
      ['가상 평가','',20,'weight'], ['가상 평가',1.23,20,'weight'], ['가상 평가','abc',20,'weight'],
      ['가상 평가',20,0,'maxScore'], ['가상 평가',20,-1,'maxScore'], ['가상 평가',20,1.5,'maxScore'], ['가상 평가',20,'','maxScore']
    ]) {
      await ev(`fill(${JSON.stringify(name)},${JSON.stringify(weight)},${JSON.stringify(maxScore)});click('save-assessment')`);
      await check(`raw()===before && el('assessment-dialog').open && el('assessment-${field}-error').textContent.length>0 && el('assessment-${field}').getAttribute('aria-invalid')==='true' && document.activeElement.id==='assessment-${field}'`, width+' invalid '+field+' keeps draft and reports nearby');
    }
    await capture('error',width);
    await ev(`fill(' 가상 추가 평가 ',0.1,10,'  첫 줄\\n둘째 줄  ');window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError')};click('save-assessment')`);
    await check(`raw()===before && areas().length===3 && el('assessment-list').children.length===3 && el('assessment-dialog').open && el('assessment-achievementNotes').value==='  첫 줄\\n둘째 줄  ' && el('assessment-error').textContent.includes('저장')`, width+' failed add preserves draft and list');
    await ev(`Storage.prototype.setItem=originalSet;click('save-assessment')`);
    await check(`!el('assessment-dialog').open && areas()[3].name==='가상 추가 평가' && areas()[3].achievementNotes==='첫 줄\\n둘째 줄' && !el('assessment-warning').hidden && el('assessment-warning').textContent.includes('100.1%')`, width+' retry trims and allows non-100 total');
    await ev(`window.savedId=areas()[3].id;window.before=raw();rowAction(3,'edit');fill('지필평가',10,10);click('save-assessment')`);
    await check(`raw()===before && el('assessment-name-error').textContent.includes('같은')`, width+' duplicate edit blocked');
    await ev(`fill(' 가상 수정 평가 ',25,30,'  수정 메모  ');Storage.prototype.setItem=()=>{throw new Error('blocked')};click('save-assessment')`);
    await check(`raw()===before && el('assessment-name').value===' 가상 수정 평가 ' && el('assessment-dialog').open`, width+' failed edit retains draft');
    await ev(`Storage.prototype.setItem=originalSet;click('save-assessment')`);
    await check(`areas()[3].id===savedId && areas()[3].name==='가상 수정 평가' && areas()[3].achievementNotes==='수정 메모'`, width+' edit preserves ID and trims notes');
    await ev(`rowAction(0,'edit');fill('지필평가',20,100);click('save-assessment')`);
    await check(`el('assessment-total').textContent==='반영 비율 합계: 85%' && el('assessment-warning').textContent==='합계가 100%가 아니에요(현재 85%). 저장은 되지만 확인해 주세요.' && getComputedStyle(el('assessment-warning')).borderLeftStyle==='solid'`, width+' 85 percent warning text and border');
    await capture('warning',width,true);
    await ev(`window.before=raw();rowAction(3,'delete')`);
    await check(`el('assessment-delete-summary').textContent.includes('가상 수정 평가') && document.activeElement.id==='cancel-assessment-delete'`, width+' delete confirmation');
    await capture('delete',width);
    await check(`el('assessment-dialog').getBoundingClientRect().right<=innerWidth`, width+' delete dialog fits');
    await ev(`click('cancel-assessment-delete')`); await check(`raw()===before`, width+' delete cancelled');
    await ev(`rowAction(3,'delete');Storage.prototype.setItem=()=>{throw new Error('blocked')};click('confirm-assessment-delete')`);
    await check(`raw()===before && el('assessment-dialog').open && areas().length===4`, width+' failed delete keeps data');
    await ev(`Storage.prototype.setItem=originalSet;click('confirm-assessment-delete')`);
    await check(`areas().length===3 && !el('assessment-dialog').open`, width+' confirmed delete');
    await ev(`rowAction(0,'edit');fill('긴 가상 이름 '.repeat(50),0.1,100,'<img src=x onerror=alert(1)>\\n'+'긴 가상 메모 '.repeat(50));click('save-assessment')`);
    await check(`document.documentElement.scrollWidth<=innerWidth && el('assessment-list').querySelectorAll('img').length===0 && el('assessment-list').textContent.includes('<img')`, width+' long names and notes wrap as safe text');
    await capture('long-name',width,true);
    const saved = await ev('raw()'); await reload();
    await check(`raw()===${JSON.stringify(saved)} && el('assessment-list').textContent.includes('긴 가상 이름')`, width+' refresh preserves list');
    await ev(`window.courses=new PuliCourses.Courses(PuliStorage.workspace);courses.add('example-semester',{name:'가상 두 번째 과목',grade:'1학년',classCount:1})`);
    await check(`areas().length===0 && el('assessment-list').children.length===0 && el('assessment-empty').textContent==="아직 평가영역이 없어요. '영역 추가'로 첫 영역을 만들어 보세요." && el('assessment-total').textContent.includes('0%')`, width+' isolated course empty state');
    await capture('empty',width,true);
    await ev(`click('add-assessment');fill('지필평가',100,100);click('save-assessment');window.secondCourse=PuliStorage.workspace.data.selectedCourseId;courses.select('example-semester','example-course')`);
    await check(`areas().length===3 && el('assessment-list').textContent.includes('긴 가상 이름')`, width+' course switch keeps separate lists');
    await ev(`window.backup=JSON.parse(raw());await inject(PuliStorage.empty());click('confirm-restore')`);
    await check(`el('assessment-empty').textContent==='과목을 먼저 선택해 주세요.' && el('add-assessment').disabled && el('assessment-list').children.length===0`, width+' no course disables add');
    await capture('no-course',width,true);
    await ev(`await inject(backup);click('confirm-restore')`);
    await check(`raw()===JSON.stringify(backup) && el('assessment-list').children.length===3`, width+' v3 backup roundtrip restores areas');
    await ev(`for(let i=0;i<3;i++){rowAction(0,'delete');click('confirm-assessment-delete')}`); await reload();
    await check(`areas().length===0 && el('assessment-list').children.length===0 && !el('assessment-empty').hidden`, width+' deleted examples never regenerate');
    // A saved v3 course without areas is not seeded on load or backup import.
    await ev(`window.older=PuliStorage.example();older.version=3;for(const key of ['classes','progress','exams','questionIdeas', 'students', 'scores', 'materialLinks'])delete older.semesters[0].courses[0][key];older.semesters[0].courses[0].assessmentAreas=[];localStorage.setItem(PuliStorage.KEY,JSON.stringify(older))`); await reload();
    await check(`areas().length===0`, width+' existing v3 never gains example areas');
    await ev(`window.before=raw();await inject(JSON.parse(raw()));click('confirm-restore')`);
    await check(`areas().length===0 && JSON.stringify(PuliStorage.parse(raw()))===JSON.stringify(PuliStorage.parse(before))`, width+' import never adds examples');
  }
};
