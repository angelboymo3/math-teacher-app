// 로고만 확인하며 실제 학생 자료와 이전 단계 캡처는 사용하지 않는다.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
module.exports = async ({ ev, check, call, pause, mode }) => {
  const stage = mode.endsWith('before') ? 'before' : 'after';
  const metricsPath = path.join(os.tmpdir(), 'ssam-logo-before-metrics.json');
  const metrics = {};
  await ev(`PuliStorage.workspace.save(PuliStorage.empty());window.original=localStorage.getItem(PuliStorage.KEY)`);
  for (const width of [1280,360]) {
    await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
    await ev('document.fonts.ready');await ev('document.activeElement.blur();scrollTo(0,0)');await pause(60);
    metrics[width] = await ev(`(()=>{const h=document.querySelector('.masthead').getBoundingClientRect(),b=document.querySelector('.brand-mark').getBoundingClientRect();return {height:h.height,markWidth:b.width,markHeight:b.height}})()`);
    await check(`document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.masthead,footer')].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})`,`${width}px 헤더·푸터 넘침 없음`);
    if(stage==='after') {
      await check(`[...document.querySelectorAll('.logo-grid')].length===2&&[...document.querySelectorAll('.logo-grid')].every(svg=>svg.querySelectorAll('circle').length===9&&svg.querySelectorAll('.logo-accent').length===1&&svg.querySelector('.logo-accent').getAttribute('cx')==='24'&&svg.querySelector('.logo-accent').getAttribute('cy')==='24')`,`${width}px 두 로고의 점 9개·오른쪽 아래 살구색 위치 일치`);
      await check(`[...document.querySelectorAll('.logo-grid')].every(svg=>[...svg.querySelectorAll('circle')].every(c=>getComputedStyle(c).fill===(c.classList.contains('logo-accent')?'rgb(239, 181, 143)':'rgb(33, 88, 68)')))`,`${width}px 기존 녹색·살구색만 사용`);
      await check(`document.querySelector('h1').textContent==='수학 쌤그리드 (SsamGrid)'&&document.querySelector('footer p').textContent.trim()==='수학 쌤그리드 (SsamGrid)'`,`${width}px 앱 이름 유지`);
      await call('DOM.enable');await call('Accessibility.enable');
      const doc=await call('DOM.getDocument');
      const nodes=await call('DOM.querySelectorAll',{nodeId:doc.root.nodeId,selector:'.brand-mark,.footer-mark,.logo-grid,.logo-grid circle'});
      for(const nodeId of nodes.nodeIds) {
        const ax=await call('Accessibility.getPartialAXTree',{nodeId,fetchRelatives:false});
        if(ax.nodes.some(n=>!n.ignored))throw Error('로고가 접근성 트리에 노출됨');
      }
      console.log(`PASS ${width}px 접근성 트리에서 로고·점 제외`);
      if(fs.existsSync(metricsPath)) {
        const before=JSON.parse(fs.readFileSync(metricsPath,'utf8'))[width],after=metrics[width];
        if(Object.keys(before).some(k=>Math.abs(before[k]-after[k])>1))throw Error('기존 헤더 크기가 달라짐');
        console.log(`PASS ${width}px 수정 전 헤더 높이·로고 자리 크기 유지`);
      }
      await check(`localStorage.getItem(PuliStorage.KEY)===original`,`${width}px 저장 원본 유지`);
    }
    if(process.env.CAPTURE_LOGO==='1') {
      const height=await ev('document.documentElement.scrollHeight');
      const result=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:{x:0,y:0,width,height,scale:1}});
      fs.writeFileSync(path.join(__dirname,`../screenshots/11-${stage}-notebook-logo-${width===360?'360':'desktop'}.png`),Buffer.from(result.data,'base64'),{flag:'wx'});
    }
  }
  if(stage==='before')fs.writeFileSync(metricsPath,JSON.stringify(metrics));
};
