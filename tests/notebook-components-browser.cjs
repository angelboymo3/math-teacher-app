// 격자와 링크가 있는 가상 보관함만 사용합니다. 기존 단계 캡처는 건드리지 않습니다.
const fs = require('node:fs'), path = require('node:path');
module.exports = async ({ ev, check, call, pause, mode }) => {
  const stage = mode.endsWith('before') ? 'before' : 'after';
  await ev(`window.contrast=()=>{
    const ctx=document.createElement('canvas').getContext('2d');
    const rgb=c=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=c;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data]};
    const lum=c=>c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
    return [...document.querySelectorAll('body *')].filter(e=>!e.closest('[aria-hidden="true"]')&&e.getClientRects().length&&(e.matches('input,select,textarea')||[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))).every(e=>{
      let p=e,bg;do{bg=rgb(getComputedStyle(p).backgroundColor);p=p.parentElement}while(bg[3]<255&&p);
      const f=lum(rgb(getComputedStyle(e).color)),b=lum(bg);return (Math.max(f,b)+.05)/(Math.min(f,b)+.05)>=4.5;
    });
  }`);
  const key = async key => { await call('Input.dispatchKeyEvent',{type:'keyDown',key,code:key,text:key==='Enter'?'\r':'',windowsVirtualKeyCode:key==='Tab'?9:13});await call('Input.dispatchKeyEvent',{type:'keyUp',key,code:key,windowsVirtualKeyCode:key==='Tab'?9:13}); };
  await ev(`window.d=PuliStorage.example();window.c=d.semesters[0].courses[0];
    c.progress=[{classId:c.classes[0].id,unitId:c.units[0].id,status:'in_progress',note:''},{classId:c.classes[1].id,unitId:c.units[0].id,status:'completed',note:''}];
    c.materialLinks=[{id:'virtual-notebook-link',title:'함수 연습 자료 (가상)',url:'https://example.com/math',unitId:c.units[0].id,memo:'수업 마무리 연습'}];
    PuliStorage.workspace.save(d);window.el=id=>document.getElementById(id);`);
  for (const width of [1280,360]) {
    for (const [name,tab] of [['plan','assessment-plan'],['exams','exams'],['performance','performance'],['materials','materials']]) {
      await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
      await ev(`el('tab-${tab}').click();document.fonts.ready`);await pause(60);
      await check('document.documentElement.scrollWidth<=innerWidth',`${width}px ${name} 가로 넘침 없음`);
      if(stage==='after') await check('contrast()',`${width}px ${name} 글자 대비 4.5:1 이상`);
      if(stage==='after' && width===360) await check(`[...document.querySelectorAll('[role="tab"]')].every(t=>{const r=t.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})`,'360px 네 탭과 선택 표시 모두 노출');
      if(process.env.SKIP_SCREENSHOTS!=='1') {
        const height=await ev('document.documentElement.scrollHeight');
        const result=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:1}});
        fs.writeFileSync(path.join(__dirname,`../screenshots/09-${stage}-notebook-${name}-${width===360?'360':'desktop'}.png`),Buffer.from(result.data,'base64'));
      }
    }
    if(stage==='after') {
      await ev(`window.original=localStorage.getItem(PuliStorage.KEY);el('tab-exams').click();document.querySelector('.progress-cell').focus()`);
      await key('Tab');
      await check(`document.activeElement.matches('.progress-cell') && getComputedStyle(document.activeElement).outlineWidth==='3px'`,`${width}px 진도 칸 키보드 이동·포커스`);
      await key('Enter');
      await check(`el('progress-dialog').open && document.activeElement===el('progress-state')`,`${width}px 키보드로 진도 편집 열기`);
      await key('Tab');
      await check(`document.activeElement===el('progress-note') && getComputedStyle(document.activeElement).outlineWidth==='3px'`,`${width}px 글 상자 포커스`);
      await ev(`el('cancel-progress').click();await new Promise(r=>setTimeout(r,60));el('tab-performance').click();await new Promise(r=>setTimeout(r,60));document.querySelector('#performance-table input').focus()`);
      await key('Tab');
      await check(`document.activeElement.matches('#performance-table input') && getComputedStyle(document.activeElement).outlineWidth==='3px'`,`${width}px 점수 칸 키보드 이동·포커스`);
      const dialogs = [
        ['학기 관리',`el('manage-semesters').click()`],['학기 입력',`el('manage-semesters').click();el('new-semester').click()`],['학기 삭제',`el('manage-semesters').click();el('delete-semester').click()`],
        ['과목 관리',`el('manage-courses').click()`],['과목 입력',`el('manage-courses').click();el('edit-course').click()`],['과목 삭제',`el('manage-courses').click();el('delete-course').click()`],
        ['평가 입력',`el('tab-assessment-plan').click();el('add-assessment').click()`],['평가 삭제',`el('tab-assessment-plan').click();document.querySelector('#assessment-list [data-action="delete"]').click()`],
        ['시험 입력',`el('tab-exams').click();el('add-exam').click()`],['단원 입력',`el('tab-exams').click();el('add-unit').click()`],['단원 삭제',`el('tab-exams').click();document.querySelector('#unit-list [data-action="delete"]').click()`],
        ['진도 입력',`el('tab-exams').click();document.querySelector('.progress-cell').click()`],['링크 입력',`el('tab-materials').click();el('add-material').click()`],['링크 삭제',`el('tab-materials').click();document.querySelector('#material-list [data-action="delete"]').click()`],
        ['백업 교체',`const dt=new DataTransfer();dt.items.add(new File([JSON.stringify(d)],'virtual.json'));el('backup-file').files=dt.files;el('backup-file').dispatchEvent(new Event('change'));`]
      ];
      for (const [name,open] of dialogs) {
        await ev(open);await pause(80);
        await check(`(()=>{const d=document.querySelector('dialog[open]'),r=d?.getBoundingClientRect();return d&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight+1&&d.scrollWidth<=d.clientWidth+1})()`,`${width}px ${name} 대화상자 영역`);
        await key('Tab');
        await check('contrast()',`${width}px ${name} 글자 대비 4.5:1 이상`);
        await check(`document.activeElement.closest('dialog[open]') && parseFloat(getComputedStyle(document.activeElement).outlineWidth)>=3`,`${width}px ${name} 키보드 포커스`);
        const result=await call('Page.captureScreenshot',{format:'png'});
        fs.writeFileSync(path.join(require('node:os').tmpdir(),`ssam-dialog-${width}-${dialogs.findIndex(x=>x[0]===name)}.png`),Buffer.from(result.data,'base64'));
        await ev(`document.querySelector('dialog[open]').close()`);await pause(60);
      }
      await ev(`el('tab-assessment-plan').click();el('add-assessment').click();el('save-assessment').click()`);
      await check(`(()=>{const s=getComputedStyle(el('assessment-name'));return el('assessment-name').getAttribute('aria-invalid')==='true'&&s.borderTopStyle==='dashed'&&parseFloat(s.borderTopWidth)>=2&&s.fontWeight==='700'&&el('assessment-name-error').textContent.length>0&&contrast()})()`,`${width}px 오류 테두리·굵은 글자·설명·대비`);
      await ev(`el('cancel-assessment').click()`);await pause(60);
      await check(`localStorage.getItem(PuliStorage.KEY)===original`,`${width}px 화면·키보드 검사 중 저장 원본 유지`);
    }
  }
};
