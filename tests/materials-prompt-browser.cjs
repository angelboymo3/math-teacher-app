const fs = require('node:fs'), path = require('node:path');
module.exports = async ({ ev, check, call, pause, mode }) => {
  const capture = async (state, width) => {
    if (process.env.SKIP_SCREENSHOTS === '1' && mode !== 'prompt-capture') return;
    const file = path.resolve(`screenshots/12-${state}-materials-prompt-${width === 360 ? '360' : 'desktop'}.png`);
    if (fs.existsSync(file)) throw Error('기존 캡처 덮어쓰기 금지: ' + file);
    await ev('document.fonts.ready');
    await ev('scrollTo(0,0)');
    const {cssContentSize} = await call('Page.getLayoutMetrics');
    fs.writeFileSync(file, Buffer.from((await call('Page.captureScreenshot', {format:'png', captureBeyondViewport:true, clip:{x:0,y:0,width:cssContentSize.width,height:cssContentSize.height,scale:1}})).data, 'base64'));
  };
  await ev(`PuliStorage.workspace.save(PuliStorage.example());document.getElementById('tab-materials').click()`);
  for (const width of [1280, 360]) {
    await call('Emulation.setDeviceMetricsOverride', {width,height:1100,deviceScaleFactor:1,mobile:false});
    if (mode === 'prompt-before') { await capture('before', width); continue; }
    await ev(`window.p=id=>document.getElementById('prompt-'+id);window.set=(id,value)=>{p(id).value=value;p(id).dispatchEvent(new Event('input',{bubbles:true}));p(id).dispatchEvent(new Event('change',{bubbles:true}));};window.make=()=>p('form').requestSubmit();window.raw=()=>localStorage.getItem(PuliStorage.KEY);window.initial=raw();`);
    await check(`p('unit').value==='' && p('format').value==='개념 퀴즈' && p('level').value==='표준' && p('tool').value==='아무 도구나' && p('goal').value===''`, width+' 기본값');
    await check(`p('unit').options.length===PuliStorage.workspace.data.semesters[0].courses[0].units.length+2`, width+' 현재 과목 단원 목록');
    await ev(`make()`);
    await check(`p('goal-error').textContent && p('unit-error').textContent && document.activeElement===p('unit')`, width+' 빈칸 오류와 초점');
    await capture('error', width);
    await ev(`set('unit','example-unit-0');set('goal','함수의 뜻을 설명하고 간단한 예를 찾는다.');make()`);
    await check(`!p('result').hidden && p('output').value.includes('학생 개인정보를 사용하지 마세요') && p('output').value.endsWith('브라우저에서 사용할 수 있는 수업자료로 만들어 주세요')`, width+' 기본 요청문 생성');
    await capture('after', width);
    if (mode === 'prompt-capture') { await ev(`p('form').reset();p('form').dispatchEvent(new Event('input'))`); continue; }
    await check(`(() => {
      const rgb=c=>c.match(/[\\d.]+/g).slice(0,3).map(Number);
      const lum=c=>rgb(c).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
      return [...document.querySelectorAll('.materials-prompt label,.materials-prompt p,.materials-prompt h3,.materials-prompt input,.materials-prompt select,.materials-prompt textarea,.materials-prompt button')].filter(n=>n.getClientRects().length).every(n=>{
        const fg=lum(getComputedStyle(n).color),bg=lum(getComputedStyle(document.documentElement).backgroundColor);
        return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)>=4.5;
      });
    })()`,width+' 글자 대비 4.5:1 이상');
    for (const [tool,last] of [['Claude 대화','HTML 페이지 하나로 만들어 링크로 열 수 있게 해 주세요'],['Codex','index.html 한 파일로 만들고 로컬에서 열어 확인해 주세요']]) {
      await ev(`set('tool',${JSON.stringify(tool)})`);
      await check(`p('result').hidden && !p('output').value && !p('status').textContent`, width+' 입력 변경 결과 해제');
      await ev('make()'); await check(`p('output').value.endsWith(${JSON.stringify(last)})`, width+' 도구별 마지막 문장');
    }
    for (const [key,limit] of [['unit',100],['format',100],['level',50]]) {
      await ev(`set('${key}','custom');make()`);
      await check(`p('${key}-custom-error').textContent && !p('${key}-custom-wrap').hidden`, width+' 직접 입력 빈칸 오류');
      await ev(`set('${key}-custom','가'.repeat(${limit+1}));make()`);
      await check(`p('${key}-custom').getAttribute('aria-invalid')==='true'`, width+' 직접 입력 길이 오류');
      await ev(`set('${key}-custom','가상 직접 입력');make()`);
      await check(`p('output').value.includes('가상 직접 입력')`, width+' 직접 입력 반영');
    }
    await ev(`set('goal','가'.repeat(1001));make()`);
    await check(`p('goal-error').textContent && p('result').hidden`,width+' 학습 목표 길이 오류');
    await ev(`set('goal','함수의 뜻을 설명한다.');make();Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('blocked')}}});p('copy').click()`);
    await pause(30);
    await check(`p('status').textContent.includes('직접 복사') && p('output').readOnly && document.activeElement===p('output') && p('output').selectionEnd===p('output').value.length`, width+' 복사 실패 선택 가능한 원문');
    await ev(`Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.copied=t;}}});p('copy').click()`); await pause(30);
    await check(`copied===p('output').value && p('status').textContent.includes('복사했습니다')`,width+' 복사 성공');
    await ev(`Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>new Promise(r=>window.finishCopy=r)}});p('copy').click();set('goal','바뀐 목표');finishCopy()`);await pause(30);
    await check(`!p('status').textContent && p('result').hidden && !p('copy').disabled && raw()===initial`,width+' 비동기 복사 중 수정·저장 원본 유지');
    await ev(`p('unit').focus()`);
    await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',windowsVirtualKeyCode:9});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',windowsVirtualKeyCode:9});
    await check(`document.activeElement===p('unit-custom')`,width+' 키보드 직접 입력 이동');
    await check(`[...p('form').querySelectorAll('input,select,textarea')].every(n=>document.querySelector('label[for="'+n.id+'"]')) && document.documentElement.scrollWidth<=innerWidth`,width+' 연결된 라벨·가로 넘침 없음');
    for (const id of ['goal','format','format-custom','level','level-custom','tool']) {
      await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',windowsVirtualKeyCode:9});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',windowsVirtualKeyCode:9});
      await check(`document.activeElement===p('${id}')`,width+' 키보드 이동 '+id);
    }
    await ev(`new PuliCourses.Courses(PuliStorage.workspace).add('example-semester',{name:'가상 다른 과목',grade:'1학년',classCount:1})`);
    await check(`p('goal').value==='' && p('unit').options.length===2 && p('result').hidden`,width+' 과목 전환 초기화');
    await ev(`PuliStorage.workspace.save(PuliStorage.example());set('goal','복원 전 목표');const dt=new DataTransfer();dt.items.add(new File([JSON.stringify(PuliStorage.example())],'backup.json'));document.getElementById('backup-file').files=dt.files;document.getElementById('backup-file').dispatchEvent(new Event('change'));`);await pause(100);
    await ev(`document.getElementById('confirm-restore').click()`);
    await check(`p('goal').value==='' && p('result').hidden`,width+' 같은 과목 백업 가져오기 초기화');
    await ev(`set('goal','새로고침 전 목표')`);await call('Page.reload');await pause(300);
    await check(`document.getElementById('prompt-goal').value==='' && document.getElementById('prompt-result').hidden`,width+' 새로고침 초기화');
  }
};
