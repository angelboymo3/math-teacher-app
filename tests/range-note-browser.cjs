const fs=require('fs'), path=require('path');
module.exports = async ({ev, check, call, pause}) => {
  async function shot(file,width) {
    if(process.env.SKIP_SCREENSHOTS==='1')return;
    await ev('document.fonts.ready');
    const m=await call('Page.getLayoutMetrics');
    const result=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height:Math.ceil(m.cssContentSize.height),scale:1}});
    fs.writeFileSync(path.join(__dirname,'..',file),Buffer.from(result.data,'base64'));
  }
  const helpers = "window.el=id=>document.getElementById(id);window.click=id=>el(id).click();window.raw=()=>localStorage.getItem(PuliStorage.KEY);window.c=()=>PuliStorage.workspace.data.semesters[0].courses[0];window.edit=()=>el('exam-list').querySelector('[data-action=edit]').click();";
  for (const width of [1280,360]) {
    await call('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});
    await ev(helpers);
    await ev("PuliStorage.workspace.save(PuliStorage.example());click('tab-exams');window.before=raw();click('add-exam');el('exam-name').value='가상 시험';el('exam-rangeNote').value='취소 메모';click('cancel-exam')");
    await check('raw()===before',width+' add cancellation');
    await ev("click('add-exam');el('exam-name').value='가상 시험';el('exam-rangeNote').value='가'.repeat(101);click('save-exam')");
    await check("raw()===before && el('exam-dialog').open && el('exam-rangeNote-error').textContent.includes('100') && el('exam-rangeNote').getAttribute('aria-invalid')==='true'",width+' inline 101-character error');
    await shot('screenshots/19-error-range-note-'+(width===360?'360':'desktop')+'.png',width);
    await ev("el('exam-rangeNote').value='가'.repeat(100);click('save-exam')");
    await check("c().exams[0].rangeNote.length===100 && !el('exam-list').textContent.includes('범위 미정') && el('exam-list').querySelector('.exam-range-note').textContent==='가'.repeat(100)",width+' note only');
    await check('document.documentElement.scrollWidth<=innerWidth',width+' long note wraps without page overflow');
    await shot('screenshots/19-after-range-note-'+(width===360?'360':'desktop')+'.png',width);
    await ev("window.before=raw();edit();el('exam-rangeNote').value='수정 취소';click('cancel-exam')");
    await check('raw()===before',width+' edit cancellation');
    await call('Page.reload'); await pause(300); await ev(helpers);
    await check("c().exams[0].rangeNote==='가'.repeat(100) && el('exam-list').querySelector('.exam-range-note').textContent==='가'.repeat(100)",width+' reload retains note');
    await ev("edit();el('exam-rangeNote').value='교과서 p.30~55, 프린트 3장'");
    await shot('screenshots/19-editor-range-note-'+(width===360?'360':'desktop')+'.png',width);
    await check("el('exam-dialog').scrollWidth<=el('exam-dialog').clientWidth && document.documentElement.scrollWidth<=innerWidth",width+' editor fits');
    await ev("el('exam-rangeNote').value='';el('exam-units').querySelector('input').click();click('save-exam')");
    await check("!el('exam-list').querySelector('.exam-range-note') && el('exam-list').textContent.includes('도형의 방정식') && !el('exam-list').textContent.includes('범위 미정')",width+' units only');
    await ev("edit();el('exam-units').querySelector('input').click();click('save-exam')");
    await check("el('exam-list').textContent.includes('범위 미정')",width+' no units or note');
  }
};
