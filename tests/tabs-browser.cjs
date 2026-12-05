module.exports = async ({ev, check, shot, call, pause}) => {
  const names = ['assessment-plan', 'performance', 'materials', 'exams'];
  for (const width of [1280, 360]) {
    await call('Emulation.setDeviceMetricsOverride', {width, height:1100, deviceScaleFactor:1, mobile:false});
    const saved = await ev('localStorage.getItem(PuliStorage.KEY)');
    await ev(`window.tabList=[...document.querySelectorAll('[role="tab"]')]`);
    await check(`tabList.length===4 && document.querySelectorAll('[role="tabpanel"]').length===4 && !document.getElementById('records') && !document.getElementById('tab-records')`, width+' 네 탭과 화면');
    for (const name of names) {
      await ev(`document.getElementById('tab-${name}').click()`);
      await check(`location.hash==='#${name}' && !document.getElementById('${name}').hidden && document.querySelectorAll('[role="tab"][aria-selected="true"]').length===1 && document.documentElement.scrollWidth<=innerWidth`, width+' '+name+' 이동과 화면 폭');
    }
    for (const [key, index] of [['Home',0],['ArrowLeft',3],['ArrowRight',0],['End',3],['ArrowLeft',2],['ArrowRight',3]]) {
      await call('Input.dispatchKeyEvent', {type:'keyDown',key});
      await call('Input.dispatchKeyEvent', {type:'keyUp',key});
      await check(`document.activeElement===tabList[${index}] && location.hash===tabList[${index}].hash && tabList[${index}].getAttribute('aria-selected')==='true'`, width+' 키보드 '+key);
    }
    await call('Page.reload'); await pause(300);
    await check(`location.hash==='#exams' && !document.getElementById('exams').hidden`,width+' 새로고침 주소 유지');
    await ev(`document.getElementById('tab-materials').click();history.back()`); await pause(150);
    await check(`location.hash==='#exams' && !document.getElementById('exams').hidden`,width+' 뒤로 이동');
    await ev('history.forward()'); await pause(150);
    await check(`location.hash==='#materials' && !document.getElementById('materials').hidden`,width+' 앞으로 이동');
    await call('Page.navigate',{url:'http://127.0.0.1:4187/#records'}); await pause(300);
    await check(`location.hash==='#assessment-plan' && !document.getElementById('assessment-plan').hidden && document.getElementById('app-error').hidden`,width+' 예전 주소 첫 탭 전환');
    await check(`localStorage.getItem(PuliStorage.KEY)===${JSON.stringify(saved)}`,width+' 탭 이동 후 저장 원본 유지');
    await shot('screenshots/24-after-tabs-4-'+(width===360?'360':'desktop')+'.png',width);
  }
};
