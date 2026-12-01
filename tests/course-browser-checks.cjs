module.exports = async ({ ev, check, shot, call, pause }) => {
  const helpers = `window.el=id=>document.getElementById(id);window.click=id=>el(id).click();window.raw=()=>localStorage.getItem(PuliStorage.KEY);window.create=(name,grade='1학년',count='3')=>{click('manage-courses');click('new-course');el('course-name').value=name;el('course-grade').value=grade;el('course-count').value=count;click('save-course')};window.choose=id=>{el('course-select').value=id;el('course-select').dispatchEvent(new Event('change'))};window.inject=async value=>{const dt=new DataTransfer();dt.items.add(new File([JSON.stringify(value)],'backup.json'));el('backup-file').files=dt.files;el('backup-file').dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,100));};`;
  async function reload() { await call('Page.reload'); await pause(300); for(let i=0;i<40;i++){if(await ev('document.readyState==="complete" && !!window.PuliCourses'))break;await pause(100);} await ev(helpers); }
  await ev(helpers);
  await check(`PuliStorage.workspace.data.semesters[0].courses[0].units.length===3 && el('course-context').textContent.includes('공통수학2 (예시)')`, 'initial example appears');
  for (const width of [1280,360]) await shot(`screenshots/12-after-courses-${width===360?'360':'desktop'}.png`, width);
  await ev(`window.saved=raw();click('manage-courses');click('edit-course');el('course-name').value='취소할 이름';click('cancel-course')`);
  await check('raw()===saved', 'edit cancellation preserves original');
  await ev(`click('manage-courses');click('new-course');el('course-name').value='취소할 과목';click('cancel-course')`);
  await check('raw()===saved', 'create cancellation preserves original');
  await ev(`create(' 공통수학2 (예시) ')`);
  await check(`el('course-dialog').open && el('course-error').textContent.includes('같은') && raw()===saved`, 'duplicate blocks save');
  await ev(`el('course-name').value='가상 과목';el('course-count').value='1.5';click('save-course')`);
  await check(`el('course-error').textContent.includes('정수') && raw()===saved`, 'invalid count blocks save');
  await ev(`el('course-count').value='2';el('course-grade').value=' ';click('save-course')`);
  await check(`el('course-error').textContent.includes('학년') && raw()===saved`, 'blank grade blocks save');
  await ev(`el('course-grade').value=' 2학년 ';window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError')};click('save-course')`);
  await check(`el('course-dialog').open && el('course-name').value==='가상 과목' && raw()===saved && el('course-error').textContent.includes('저장')`, 'save failure retains draft');
  await ev(`Storage.prototype.setItem=originalSet;click('save-course');window.second=PuliStorage.workspace.data.selectedCourseId`);
  await check(`!el('course-dialog').open && el('course-context').textContent.includes('2학년')`, 'retry succeeds with trimmed grade');
  await ev(`window.before=raw();Storage.prototype.setItem=()=>{throw new Error('blocked')};choose('example-course');Storage.prototype.setItem=originalSet`);
  await check(`raw()===before && el('course-select').value===second`, 'failed selection reverts');
  await ev(`choose('example-course')`); await reload();
  await check(`el('course-select').value==='example-course'`, 'reload retains course selection');
  for (const tab of ['assessment-plan','performance','materials','exams','records']) {
    await ev(`click('tab-${tab}')`);
    await check(`!el('${tab}').hidden && el('${tab}').querySelector('.course-tab-context').textContent.includes('공통수학2 (예시)')`, 'selected course in '+tab);
  }
  await ev(`click('tab-assessment-plan');click('manage-courses');click('edit-course');el('course-name').value='긴 가상 과목명 '.repeat(25);click('save-course')`);
  await check(`PuliStorage.workspace.data.semesters[0].courses[0].units.length===3`, 'editing retains example units');
  for (const width of [1280,360]) {
    await shot(`screenshots/12-long-name-${width}.png`,width);
    await check(`document.documentElement.scrollWidth<=innerWidth && el('course-context').scrollWidth<=el('course-context').clientWidth`, width+' long name wraps');
    await ev(`click('manage-courses');click('edit-course')`);
    await shot(`screenshots/12-form-${width}.png`,width);
    await check(`['course-dialog','course-name','course-grade','course-count'].every(id=>{const b=el(id).getBoundingClientRect();return b.left>=0&&b.right<=innerWidth})`, width+' input dialog fits');
    if(width===360) await check(`el('course-count').getBoundingClientRect().top>el('course-grade').getBoundingClientRect().bottom`, '360px inputs stack');
    await ev(`click('cancel-course');click('manage-courses');click('delete-course')`);
    await shot(`screenshots/12-confirm-${width}.png`,width);
    await check(`el('course-dialog').getBoundingClientRect().right<=innerWidth && document.activeElement.id==='cancel-course-delete'`, width+' confirmation fits and focuses cancel');
    await ev(`window.before=raw();click('cancel-course-delete')`); await check('raw()===before','delete cancellation');
  }
  await ev(`window.semesters=new PuliSemesters.Semesters(PuliStorage.workspace);semesters.add('가상 두 번째 학기');create('가상 과목');window.backup=JSON.parse(raw())`);
  await check(`PuliStorage.workspace.data.semesters[0].courses.length===2 && PuliStorage.workspace.data.semesters[1].courses.length===1 && el('course-select').options.length===1`, 'same name in separate semesters and isolated list');
  await ev(`await inject({...PuliStorage.empty(),version:1});click('confirm-restore')`); await reload();
  await check(`PuliStorage.workspace.data.semesters.length===0 && el('manage-courses').disabled`, 'v1 empty import stays empty after reload');
  // Re-create a multi-semester backup after reload to exercise the real file import UI.
  await ev(`window.semesters=new PuliSemesters.Semesters(PuliStorage.workspace);semesters.add('가상 학기 1');create('가상 과목 1');create('가상 과목 2');semesters.add('가상 학기 2');create('가상 과목 1');window.backup=JSON.parse(raw());await inject(PuliStorage.empty());click('confirm-restore');await inject(backup);click('confirm-restore')`);
  await check(`raw()===JSON.stringify(backup) && el('course-context').textContent.includes('가상 과목 1')`, 'multi-semester course backup roundtrip updates UI');
  await ev(`click('manage-courses');click('delete-course');window.before=raw();window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw new Error('blocked')};click('confirm-course-delete')`);
  await check(`raw()===before && el('course-dialog').open`, 'failed delete retains data and confirmation');
  await ev(`Storage.prototype.setItem=originalSet;click('confirm-course-delete')`);
  for(const width of [1280,360]) { await shot(`screenshots/12-empty-${width}.png`,width); await check(`!el('course-empty').hidden && el('course-empty').textContent==='이 학기에 등록된 과목이 없어요. 과목을 추가해 주세요.' && document.documentElement.scrollWidth<=innerWidth`,width+' empty state'); }
  await reload(); await check(`!el('course-empty').hidden && PuliStorage.workspace.data.semesters.length===2`, 'deleted course does not regenerate');
  await ev(`PuliStorage.workspace.save(PuliStorage.empty())`); await reload();
  await check(`PuliStorage.workspace.data.semesters.length===0`, 'deleted example does not regenerate');
};
