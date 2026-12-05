// 가상 예시만 사용하며 09b 캡처만 새로 저장합니다.
const fs = require('node:fs'), path = require('node:path');
module.exports = async ({ ev, check, call, pause, mode }) => {
  const stage = mode.endsWith('before') ? 'before' : 'after';
  const key = async key => {
    const code = key === 'Tab' ? 9 : 13;
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code, text: key === 'Enter' ? '\r' : '' });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
  };
  await ev(`window.d=PuliStorage.example();window.c=d.semesters[0].courses[0];
    c.exams=[{id:'virtual-delete-exam',name:'가상 시험',date:'',unitIds:[],rangeNote:''}];
    c.materialLinks=[{id:'virtual-delete-link',title:'가상 자료',url:'https://example.com/math',unitId:null,memo:''}];
    PuliStorage.workspace.save(d);window.el=id=>document.getElementById(id);`);
  await ev(`window.buttonContrast=()=>{
    const ctx=document.createElement('canvas').getContext('2d');
    const lum=color=>{ctx.fillStyle=color;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data].slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0)};
    const s=getComputedStyle(b),a=lum(s.color),z=lum(s.backgroundColor);return (Math.max(a,z)+.05)/(Math.min(a,z)+.05)>=4.5;
  }`);
  for (const width of [1280, 360]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
    if (stage === 'after') {
      for (const [tab, selector] of [['assessment-plan','#assessment-list [data-action="delete"]'],['performance','#performance-table th button'],['materials','#material-list [data-action="delete"]'],['exams','#exam-list [data-action="delete"]'],['exams','#unit-list [data-action="delete"]']]) {
        await ev(`el('tab-${tab}').click();document.activeElement.blur()`);
        await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});
        await check(`document.documentElement.scrollWidth<=innerWidth&&!document.querySelector('[role="tabpanel"] .stage')`, `${width}px ${tab} 넘침·준비 배지 없음`);
        await ev(`window.b=document.querySelector('${selector}');b.scrollIntoView({block:'center'})`);
        await check(`(()=>{const s=getComputedStyle(b);return s.borderTopWidth==='1px'&&s.borderTopStyle==='dashed'&&s.textDecorationLine==='none'&&s.fontWeight==='600'})()`, `${width}px ${selector} 기본 삭제 표시`);
        await check('buttonContrast()', `${width}px 기본 글자 대비 4.5:1 이상`);
        const rect = await ev(`(()=>{const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
        await call('Input.dispatchMouseEvent',{type:'mouseMoved',...rect});
        await check(`getComputedStyle(b).backgroundColor!==getComputedStyle(document.body).backgroundColor&&getComputedStyle(b).backgroundColor===getComputedStyle(el('confirm-unit-delete')).backgroundColor`, `${width}px 연한 살구색 호버`);
        await check('buttonContrast()', `${width}px 호버 글자 대비 4.5:1 이상`);
        await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});
        await ev(`b.focus()`);
        await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers:8});
        await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers:8});
        await key('Tab');
        await check(`document.activeElement===b&&getComputedStyle(b).borderTopWidth==='2px'&&getComputedStyle(b).outlineWidth==='3px'&&getComputedStyle(b).backgroundColor===getComputedStyle(el('confirm-unit-delete')).backgroundColor`, `${width}px 탭 이동·삭제 포커스`);
        await check('buttonContrast()', `${width}px 포커스 글자 대비 4.5:1 이상`);
      }
      await ev(`window.original=localStorage.getItem(PuliStorage.KEY)`);
      await key('Enter');
      await check(`el('unit-dialog').open&&getComputedStyle(el('confirm-unit-delete')).borderTopStyle==='double'&&getComputedStyle(el('confirm-unit-delete')).borderTopWidth==='3px'`, `${width}px 삭제 확인창·확정 강조 유지`);
      await ev(`el('cancel-unit-delete').click()`);await pause(60);
      await check(`localStorage.getItem(PuliStorage.KEY)===original`, `${width}px 삭제 취소 원본 유지`);
      for (const tab of ['assessment-plan','performance','materials','exams']) {
        await ev(`el('tab-${tab}').click();document.activeElement.blur();scrollTo(0,0);document.fonts.ready`);
        const height = await ev('document.documentElement.scrollHeight');
        const result = await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:1}});
        fs.writeFileSync(path.join(require('node:os').tmpdir(),`ssam-delete-${tab}-${width}.png`),Buffer.from(result.data,'base64'));
      }
    }
    await ev(`el('tab-exams').click();document.activeElement.blur();document.fonts.ready`);
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});
    await ev('scrollTo(0,0)');await pause(60);
    if (process.env.CAPTURE_DELETE === '1') {
      const height = await ev('document.documentElement.scrollHeight');
      const result = await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:1}});
      const file = path.join(__dirname,`../screenshots/09b-${stage}-notebook-delete-${width===360?'360':'desktop'}.png`);
      fs.writeFileSync(file,Buffer.from(result.data,'base64'),{flag:'wx'});
    }
  }
};
