module.exports = async ({ ev, check, shot, call, pause }) => {
  const helpers = `window.el=id=>document.getElementById(id);window.click=id=>el(id).click();window.c=()=>PuliStorage.workspace.data.semesters[0].courses[0];window.inputs=()=>[...el('performance-table').querySelectorAll('input')];window.inject=async d=>{const dt=new DataTransfer();dt.items.add(new File([JSON.stringify(d)],'backup.json'));el('backup-file').files=dt.files;el('backup-file').dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,100));};`;
  const reload = async () => { await call('Page.reload'); await pause(300); await ev(helpers); await ev("click('tab-performance')"); await pause(50); };
  await ev(helpers);
  for (const width of [1280, 360]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 1100, deviceScaleFactor: 1, mobile: false });
    if (width === 360) { await ev('localStorage.removeItem(PuliStorage.KEY)'); await reload(); }
    await ev("click('tab-performance')"); await pause(50);
    await check(`c().students.map(s=>s.name).join()==='학생1,학생2,학생3' && el('performance-class').value===c().classes[0].id && c().name.includes('(예시)')`, width+' 첫 방문 가상 학생 3명');
    await check(`inputs().length===9 && inputs().filter(i=>i.value==='').length===5 && inputs().some(i=>i.value==='0') && inputs().some(i=>i.value==='15.5') && c().scores.every(s=>s.score<=c().assessmentAreas.find(a=>a.id===s.assessmentAreaId).maxScore)`, width+' 빈칸·0점·소수·만점 확인');
    await check(`document.documentElement.scrollWidth<=innerWidth`, width+' 화면 가로 넘침 없음');
    await shot('screenshots/22-after-example-'+(width===360?'360':'desktop')+'.png', width);
    await ev("el('performance').scrollIntoView()"); await pause(50);
    if(process.env.SKIP_SCREENSHOTS!=='1') require('node:fs').writeFileSync(require('node:path').join(__dirname,'../screenshots/22-grid-example-'+width+'.png'),Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'));
    await ev(`el('performance-class').selectedIndex=1;el('performance-class').dispatchEvent(new Event('change'))`);
    await check(`inputs().length===0 && !el('performance-empty').hidden`, width+' 2반은 비어 있음');
    await ev(`el('performance-class').selectedIndex=0;el('performance-class').dispatchEvent(new Event('change'))`);
    for (let i=0;i<3;i++) { const deleting=ev(`el('performance-table').querySelector('button').click()`); await pause(100); await call('Page.handleJavaScriptDialog',{accept:true}); await deleting; }
    await reload(); await check(`c().students.length===0 && c().scores.length===0`,width+' 삭제 후 재방문에도 비어 있음');
    for (const version of [1,2,3,4,5,6]) for (const blank of [true,false]) {
      await ev(`window.d=${blank || version===1} ? PuliStorage.empty() : PuliStorage.example();d.version=${version};for(const s of d.semesters)for(const c of s.courses){c.students=[];c.scores=[];if(d.version<7)delete c.materialLinks;if(d.version<6){delete c.students;delete c.scores;}if(d.version<4)for(const k of ['classes','progress','exams','questionIdeas'])delete c[k];if(d.version<3)delete c.assessmentAreas;}await inject(d);`);
      await check(`el('restore-dialog').open`, width+' 버전 '+version+' 가져오기 확인창');
      await ev(`click('confirm-restore')`); await reload();
      await check(`PuliStorage.workspace.data.semesters.every(s=>s.courses.every(c=>!c.students.length&&!c.scores.length))`,width+' 버전 '+version+(blank?' 빈 백업':' 과목 백업')+' 예시 추가 없음');
    }
  }
};
