const fs = require('node:fs'), path = require('node:path');
module.exports = async ({ ev, check, call, pause, mode }) => {
  const stage = mode.endsWith('before') ? 'before' : 'after';
  async function audit(label) {
    await check(`(()=>{
      const ctx=document.createElement('canvas').getContext('2d');
      const rgb=c=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=c;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data]};
      const lum=c=>c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
      return [...document.querySelectorAll('.notebook-empty p,.notebook-feedback p')].filter(e=>e.getClientRects().length&&e.textContent).every(e=>{
        let p=e,bg;do{bg=rgb(getComputedStyle(p).backgroundColor);p=p.parentElement}while(bg[3]<255&&p);
        const f=lum(rgb(getComputedStyle(e).color)),b=lum(bg);return (Math.max(f,b)+.05)/(Math.min(f,b)+.05)>=4.5;
      });
    })()`,label+' 안내 글자 대비 4.5:1 이상');
    await call('DOM.enable');await call('Accessibility.enable');
    const doc=await call('DOM.getDocument');
    const nodes=await call('DOM.querySelectorAll',{nodeId:doc.root.nodeId,selector:'.square-friend,.empty-symbol'});
    for(const nodeId of nodes.nodeIds) {
      const ax=await call('Accessibility.getPartialAXTree',{nodeId,fetchRelatives:false});
      if(ax.nodes.some(n=>!n.ignored))throw Error(label+' 장식이 접근성 트리에 노출됨');
    }
    console.log('PASS '+label+' 실제 접근성 트리에서 SVG·기호 제외');
    await check(`document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.square-friend')].filter(e=>e.getClientRects().length&&getComputedStyle(e).display!=='none'&&(!document.querySelector('dialog[open]')||e.closest('dialog[open]'))).every(e=>{const r=e.getBoundingClientRect();return [...document.querySelectorAll('button,input,select,textarea')].filter(b=>b.getClientRects().length&&(!document.querySelector('dialog[open]')||b.closest('dialog[open]'))).every(b=>{const q=b.getBoundingClientRect();return r.right<=q.left||r.left>=q.right||r.bottom<=q.top||r.top>=q.bottom})})`,label+' 장식과 입력·버튼 겹침 없음');
  }
  await ev(`PuliStorage.workspace.save(PuliStorage.example());window.el=id=>document.getElementById(id);
    el('manage-courses').click();el('new-course').click();el('course-name').value='빈 화면 확인용 과목';el('course-grade').value='1학년';el('course-count').value='1';el('save-course').click();
    window.original=localStorage.getItem(PuliStorage.KEY)`);
  async function capture(name,width) {
    await ev('document.activeElement.blur();scrollTo(0,0);document.fonts.ready');await pause(60);
    if(process.env.CAPTURE_EMPTY!=='1')return;
    const height=await ev('document.documentElement.scrollHeight');
    const result=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:1}});
    fs.writeFileSync(path.join(__dirname,`../screenshots/10-${stage}-notebook-empty-${name}-${width===360?'360':'desktop'}.png`),Buffer.from(result.data,'base64'),{flag:'wx'});
  }
  for(const width of [1280,360]) {
    await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
    await ev(`el('backup-status').textContent='';el('backup-status').classList.remove('backup-error')`);
    for(const [tab,name] of [['assessment-plan','plan'],['performance','performance'],['materials','materials'],['exams','exams']]) {
      await ev(`el('tab-${tab}').click()`);
      await check('document.documentElement.scrollWidth<=innerWidth',`${width}px ${name} 가로 넘침 없음`);
      if(stage==='after') {
        await check(`[...document.querySelectorAll('.notebook-empty')].filter(e=>e.getClientRects().length).every(e=>getComputedStyle(e).borderTopStyle==='dashed'&&e.querySelector('svg[aria-hidden="true"][focusable="false"]'))`,`${width}px ${name} 점선 메모와 숨긴 장식`);
        await check(`document.querySelector('[role="tabpanel"]:not([hidden]) .empty-symbol').getAttribute('aria-hidden')==='true'`,`${width}px ${name} 수학 기호 숨김`);
        await audit(`${width}px ${name}`);
      }
      await capture(name,width);
    }
    await ev(`const dt=new DataTransfer();dt.items.add(new File(['잘못된 백업'],'invalid.json'));el('backup-file').files=dt.files;el('backup-file').dispatchEvent(new Event('change'))`);await pause(100);
    await check(`el('backup-status').classList.contains('backup-error')&&localStorage.getItem(PuliStorage.KEY)===original`,`${width}px 잘못된 백업 거절·원본 유지`);
    if(stage==='after') await audit(`${width}px 백업 오류`);
    await capture('error',width);
  }
  if(stage==='after') {
    for(const width of [1280,360]) {
      await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
      await ev(`el('tab-assessment-plan').click();el('add-assessment').click();el('assessment-name').value='가상 평가영역';el('assessment-weight').value='100';el('assessment-maxScore').value='10';window.setItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('full','QuotaExceededError')};el('save-assessment').click();Storage.prototype.setItem=setItem`);
      await check(`el('assessment-dialog').open&&el('assessment-name').value==='가상 평가영역'&&localStorage.getItem(PuliStorage.KEY)===original&&el('assessment-error').textContent.length>0`,`${width}px 저장 실패 안내·초안·원본 유지`);
      await audit(`${width}px 저장 실패`);
      await ev(`el('cancel-assessment').click()`);await pause(60);
    }
    await ev(`el('tab-assessment-plan').click();el('add-assessment').click();el('assessment-name').value='가상 평가영역';el('assessment-weight').value='100';el('assessment-maxScore').value='10';el('save-assessment').click()`);await pause(60);
    await ev(`el('tab-performance').click()`);
    await check(`el('performance-empty').textContent==='학생 추가를 눌러 주세요'&&el('performance-empty').parentElement.getClientRects().length>0`,'학생 없음도 점선 메모로 표시');
    await ev(`window.d=structuredClone(PuliStorage.workspace.data);d.selectedCourseId=null;PuliStorage.workspace.save(d)`);
    for(const width of [1280,360]) {
      await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
      for(const tab of ['assessment-plan','performance','materials','exams']) {
        await ev(`el('tab-${tab}').click()`);
        await check(`[...document.querySelectorAll('[role="tabpanel"]:not([hidden]) .assessment-empty')].every(e=>!e.hidden&&e.textContent.includes('과목을 먼저 선택'))`,`${width}px ${tab} 과목 미선택 안내`);
        await audit(`${width}px ${tab} 과목 미선택`);
      }
      await ev(`el('tab-assessment-plan').focus()`);
      for(const key of ['ArrowRight','End','Home','Tab']) {
        await call('Input.dispatchKeyEvent',{type:'keyDown',key,code:key,windowsVirtualKeyCode:{ArrowRight:39,End:35,Home:36,Tab:9}[key]});
        await call('Input.dispatchKeyEvent',{type:'keyUp',key,code:key});
        await check(`!document.activeElement.closest('[aria-hidden="true"]')&&document.activeElement!==document.body`,`${width}px ${key} 키보드 이동에서 장식 제외`);
      }
    }
  }
};
