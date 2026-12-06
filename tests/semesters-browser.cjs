// Optional Windows Chrome UI verification. Uses only Node.js built-ins and a disposable profile.
const fs=require('node:fs'),http=require('node:http'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process');
const mode=process.argv[2],pause=ms=>new Promise(r=>setTimeout(r,ms));let browser,ws,id=0;const pending=new Map();
const root=path.resolve(__dirname,'..');
let blockFonts=false;
const requests=[];
const allowed=['assets/materials-prompt.js','assets/material-links.js','assets/material-links-ui.js','index.html','assets/styles.css','assets/fonts/gowun-dodum.css','assets/app.js','assets/storage.js','assets/assessment-plan.js','assets/assessment-plan-ui.js','assets/backup.js','assets/semesters.js','assets/semester-ui.js','assets/courses.js','assets/course-ui.js','assets/units.js','assets/units-ui.js','assets/progress.js','assets/progress-ui.js','assets/exams.js','assets/exams-ui.js','assets/performance.js','assets/performance-ui.js'];
const server=http.createServer((req,res)=>{const f=req.url==='/'?'index.html':req.url.slice(1);const font=/^assets\/fonts\/[a-zA-Z0-9_-]+\.woff2$/.test(f);if((!allowed.includes(f)&&!font)||(font&&blockFonts)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',font?'font/woff2':f.endsWith('css')?'text/css':f.endsWith('js')?'text/javascript':'text/html;charset=utf-8');res.end(fs.readFileSync(path.join(root,f)));});
function call(method,params={}){const n=++id;return new Promise((resolve,reject)=>{pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});}
async function ev(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,replMode:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
async function check(e,label){if(!await ev(e))throw Error(label);console.log('PASS '+label);}
async function shot(file,width){await call('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});await ev('document.fonts.ready');await ev('scrollTo(0,0)');await pause(100);if(process.env.SKIP_SCREENSHOTS==='1')return;fs.writeFileSync(path.join(root,file),Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'));}
(async()=>{try{
await new Promise((r,j)=>{server.once('error',j);server.listen(4187,'127.0.0.1',r)});const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ssam-semesters-'));
browser=spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=9227','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let tabs;for(let i=0;i<50;i++){try{tabs=await(await fetch('http://127.0.0.1:9227/json')).json();if(tabs.length)break;}catch{}await pause(200);}if(!tabs)throw Error('Chrome did not start');
ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true})});ws.addEventListener('message',e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}});
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.method==='Network.requestWillBeSent')requests.push(m.params.request.url);});await call('Network.enable');
await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1280,height:1100,deviceScaleFactor:1,mobile:false});await call('Page.navigate',{url:'http://127.0.0.1:4187/'});
for(let i=0;i<40;i++){if(await ev('document.readyState==="complete" && !!window.PuliStorage'))break;await pause(100);}
if(mode?.startsWith('prompt-')){await require('./materials-prompt-browser.cjs')({ev,check,call,pause,mode});return;}
if(mode?.startsWith('logo-')){await require('./notebook-logo-browser.cjs')({ev,check,call,pause,mode});return;}
if(mode?.startsWith('empty-')){await require('./notebook-empty-browser.cjs')({ev,check,call,pause,mode});return;}
if(mode?.startsWith('delete-')){await require('./notebook-delete-browser.cjs')({ev,check,call,pause,mode});return;}
if(mode?.startsWith('components-')){await require('./notebook-components-browser.cjs')({ev,check,call,pause,mode});return;}
if(mode==='links-after'){await require('./material-links-browser.cjs')({ev,check,shot,call,pause,profile});return;}
if(mode==='links-before'){await ev("document.getElementById('tab-materials').click()");await shot('screenshots/25-before-links-desktop.png',1280);await shot('screenshots/25-before-links-360.png',360);return;}
if(mode==='tabs-before'){await shot('screenshots/24-before-tabs-5-desktop.png',1280);await shot('screenshots/24-before-tabs-5-360.png',360);return;}
if(mode==='tabs-after'){await require('./tabs-browser.cjs')({ev,check,shot,call,pause});return;}
if(mode==='example-before'){await ev("document.getElementById('tab-performance').click()");await shot('screenshots/22-before-example-desktop.png',1280);await shot('screenshots/22-before-example-360.png',360);return;}
if(mode==='example-after'){await require('./example-browser.cjs')({ev,check,shot,call,pause});return;}
if(mode==='performance-before'){await ev("document.getElementById('tab-performance').click()");await shot('screenshots/21-before-performance-desktop.png',1280);await shot('screenshots/21-before-performance-360.png',360);return;}
if(mode==='performance-after'){await require('./performance-browser.cjs')({ev,check,shot,call,pause,profile});return;}
if(mode==='v7-after'){await require('./storage-v7-browser.cjs')({ev,check,shot,call,pause,profile});return;}
if(mode==='v6-before'){await shot('screenshots/20-before-storage-v6-desktop.png',1280);await shot('screenshots/20-before-storage-v6-360.png',360);return;}
if(mode==='v6-after'){await require('./storage-v6-browser.cjs')({ev,check,shot,call,pause,profile});return;}
if(mode==='range-note-before'){await ev("PuliStorage.workspace.save(PuliStorage.example());document.getElementById('tab-exams').click();document.getElementById('add-exam').click()");await shot('screenshots/19-before-range-note-desktop.png',1280);await shot('screenshots/19-before-range-note-360.png',360);return;}
if(mode==='range-note-after'){await require('./range-note-browser.cjs')({ev,check,shot,call,pause,profile});return;}
if(mode==='exams-before'){await ev("PuliStorage.workspace.save(PuliStorage.example());document.getElementById('tab-exams').click()");await shot('screenshots/18-before-exams-desktop.png',1280);await shot('screenshots/18-before-exams-360.png',360);return;}
if(mode==='exams-after'){await require('./exams-browser.cjs')({ev,check,shot,call,pause,profile});return;}
if(mode==='progress-before'){await ev("PuliStorage.workspace.save(PuliStorage.example());document.getElementById('tab-exams').click()");await shot('screenshots/17-before-progress-desktop.png',1280);await shot('screenshots/17-before-progress-360.png',360);return;}
if(mode==='progress-after'){await require('./progress-browser.cjs')({ev,check,shot,call,pause,profile});return;}
if(mode==='v4-before'){await shot('screenshots/16-before-storage-v4-desktop.png',1280);await shot('screenshots/16-before-storage-v4-360.png',360);return;}
if(mode==='v4-after'){await require('./storage-v4-browser.cjs')({ev,check,shot,call,pause,profile});return;}
if(mode==='units-before'){await ev("document.getElementById('tab-exams').click()");await shot('screenshots/15-before-units-desktop.png',1280);await shot('screenshots/15-before-units-360.png',360);return;}
if(mode==='units-after'){await require('./units-browser.cjs')({ev,check,shot,call,pause,profile});return;}
if(mode==='assessment-ui-before'){await shot('screenshots/14-before-assessment-ui-desktop.png',1280);await shot('screenshots/14-before-assessment-ui-360.png',360);return;}
if(mode==='assessment-before'){await shot('screenshots/13-before-assessment-storage-desktop.png',1280);await shot('screenshots/13-before-assessment-storage-360.png',360);return;}
if(mode==='courses-before'){await shot('screenshots/12-before-courses-desktop.png',1280);await shot('screenshots/12-before-courses-360.png',360);return;}
if(mode==='assessment-ui-after'){await require('./assessment-ui-browser.cjs')({ev,check,shot,call,pause,profile});return;}
if(mode==='assessment-after'){await require('./assessment-plan-browser.cjs')({ev,check,shot,call,pause,profile});return;}
if(mode==='courses-after'){await require('./course-browser-checks.cjs')({ev,check,shot,call,pause});return;}
if(mode==='before'){await shot('screenshots/07-before-semesters.png',1280);return;}
if(mode==='notebook-before'){
await shot('screenshots/08-before-notebook-base-desktop.png',1280);await shot('screenshots/08-before-notebook-base-360.png',360);return;
}
if(mode==='notebook-after'){
await ev('document.fonts.ready');
await check(`document.title.includes('수학 쌤그리드')&&!document.title.includes('풀이과정')`,'current browser tab title');
await check(`getComputedStyle(document.documentElement).backgroundSize.split(',').every(s=>s.trim()==='24px 24px') && getComputedStyle(document.documentElement).backgroundImage.includes('0.05')`,'24px grid at 5 percent');
await check(`[...document.fonts].every(f=>f.display==='swap')`,'all fonts use swap fallback');
await call('DOM.enable');await call('CSS.enable');
async function actualFont(selector,expected){const doc=await call('DOM.getDocument');const node=await call('DOM.querySelector',{nodeId:doc.root.nodeId,selector});const result=await call('CSS.getPlatformFontsForNode',{nodeId:node.nodeId});if(!result.fonts.some(f=>f.isCustomFont&&f.familyName.includes(expected)&&f.glyphCount>0))throw Error('Font not used: '+JSON.stringify(result));console.log('PASS rendered local font '+expected);}
await actualFont('h1','Gowun Dodum');await actualFont('.brand p','Pretendard');
await check(`getComputedStyle(document.querySelector('h1')).fontWeight==='400' && getComputedStyle(document.querySelector('h2')).fontWeight==='400'`,'regular heading weights');
await check(`['.assessment-summary','dialog','#semester-name','#semester-select','.section-heading','.semester-controls'].every(s=>{const c=getComputedStyle(document.querySelector(s));return c.backgroundColor==='rgb(250, 246, 236)'&&c.backgroundImage==='none'})`,'opaque paper behind content and fields');
await ev(`window.contrastAudit=()=>{const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');canvas.width=canvas.height=1;const rgb=c=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=c;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data];};const lum=c=>c.slice(0,3).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);let min=100;const failures=[];for(const el of document.querySelectorAll('button,input,select,p,label,h1,h2,h3,a,span')){if(!el.getClientRects().length||el.closest('[aria-hidden="true"]')||el.matches('.skip-link')||!el.textContent.trim()&&!el.matches('input'))continue;let parent=el,bg;while(parent){bg=rgb(getComputedStyle(parent).backgroundColor);if(bg[3]===255)break;parent=parent.parentElement;}const fg=rgb(getComputedStyle(el).color);const ratio=(Math.max(lum(fg),lum(bg))+.05)/(Math.min(lum(fg),lum(bg))+.05);min=Math.min(min,ratio);if(ratio<4.5)failures.push({tag:el.tagName,text:el.textContent.slice(0,30),ratio});}return {min,failures};};window.layoutAudit=()=>document.documentElement.scrollWidth<=innerWidth&&['h1','.brand p','.backup-tools','.semester-toolbar','.section-heading','.assessment-summary'].every(s=>{const el=document.querySelector(s),b=el.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth&&el.scrollWidth<=el.clientWidth+1});`);
for(const width of [1280,360]){
await call('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});await ev('document.fonts.ready');
await check('layoutAudit()',width+'px no overflow or clipped text');const audit=await ev('contrastAudit()');if(audit.failures.length)throw Error(JSON.stringify(audit));console.log('PASS text contrast '+width+'px minimum '+audit.min.toFixed(2)+':1');
await shot(width===1280?'screenshots/08-after-notebook-base-desktop.png':'screenshots/08-after-notebook-base-360.png',width);
}
await ev(`document.querySelector('#manage-semesters').click();document.querySelector('#new-semester').click()`);
await check(`contrastAudit().failures.length===0 && document.querySelector('#semester-dialog').getBoundingClientRect().right<=360`,'mobile input dialog readability');
await ev(`document.querySelector('#cancel-semester').click()`);
if(requests.some(url=>!url.startsWith('http://127.0.0.1:4187/')&&!url.startsWith('data:')))throw Error('External request '+JSON.stringify(requests));
const fontRequests=[...new Set(requests.filter(x=>x.endsWith('.woff2')))];if(!fontRequests.length)throw Error('No font requests');console.log('PASS only local requests; loaded font files '+fontRequests.length);
const layoutSource=await ev('layoutAudit.toString()');
blockFonts=true;await call('Network.setCacheDisabled',{cacheDisabled:true});await call('Network.clearBrowserCache');await call('Page.reload',{ignoreCache:true});
for(let i=0;i<40;i++){if(await ev('document.readyState==="complete"'))break;await pause(100);}await ev('document.fonts.ready');
await ev('window.layoutAudit='+layoutSource);
await check(`[...document.fonts].some(f=>f.status==='error')&&document.querySelector('h1').getBoundingClientRect().height>0&&getComputedStyle(document.querySelector('h1')).visibility==='visible'&&layoutAudit()`,'missing fonts keep visible readable fallback');
const doc=await call('DOM.getDocument');const title=await call('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'h1'});const fallback=await call('CSS.getPlatformFontsForNode',{nodeId:title.nodeId});if(!fallback.fonts.some(f=>!f.isCustomFont&&f.glyphCount>0))throw Error('No fallback glyphs');console.log('PASS system fallback actually rendered');
return;
}
await ev(`window.click=id=>document.getElementById(id).click();window.raw=()=>localStorage.getItem(PuliStorage.KEY);window.oldRaw=JSON.stringify({...PuliStorage.empty(),version:1},null,2);PuliStorage.workspace.save(PuliStorage.parse(oldRaw));window.emptyRaw=raw()`);
await check(`raw()===emptyRaw && document.querySelector('#semester-empty').textContent==='등록된 학기가 없습니다. 학기를 먼저 만들어 주세요.'`,'v1 import stays empty with guidance');
await shot('.semester-empty-desktop.png',1280);await shot('.semester-empty-mobile.png',360);
await ev(`click('manage-semesters');click('new-semester');document.querySelector('#semester-name').value='취소할 학기';click('cancel-semester')`);
await check(`raw()===emptyRaw && PuliStorage.workspace.data.semesters.length===0`,'cancel creates nothing');
await ev(`window.create=async name=>{click('manage-semesters');click('new-semester');document.querySelector('#semester-name').value=name;click('save-semester');await new Promise(r=>setTimeout(r,30));};await create('  2026학년도 2학기  ')`);
await check(`JSON.parse(raw()).version===7 && PuliStorage.workspace.data.semesters[0].name==='2026학년도 2학기'`,'semester save keeps v4 and trims');
await ev(`window.firstId=PuliStorage.workspace.data.selectedSemesterId;await create('2027학년도 1학기');window.secondId=PuliStorage.workspace.data.selectedSemesterId`);
await check(`PuliStorage.workspace.data.semesters.length===2 && firstId!==secondId`,'two semesters created');
await ev(`document.querySelector('#semester-select').value=firstId;document.querySelector('#semester-select').dispatchEvent(new Event('change'))`);
await check(`JSON.parse(raw()).selectedSemesterId===firstId && document.querySelector('#semester-context').textContent.includes('2026학년도 2학기')`,'selection saved and shown');
await ev(`click('manage-semesters');click('rename-semester');document.querySelector('#semester-name').value='2026학년도 겨울학기';click('cancel-semester')`);
await check(`PuliStorage.workspace.data.semesters[0].name==='2026학년도 2학기'`,'rename cancellation');
await ev(`click('manage-semesters');click('rename-semester');document.querySelector('#semester-name').value='2027학년도 1학기';window.before=raw();click('save-semester')`);
await check(`document.querySelector('#semester-dialog').open && document.querySelector('#semester-error').textContent.includes('같은') && raw()===before`,'duplicate rejected without closing');
await ev(`document.querySelector('#semester-name').value=' ';click('save-semester')`);
await check(`document.querySelector('#semester-error').textContent.includes('입력') && raw()===before`,'blank rejected');
await ev(`document.querySelector('#semester-name').value='2026학년도 겨울학기';window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('full','QuotaExceededError')};click('save-semester')`);
await check(`raw()===before && document.querySelector('#semester-name').value==='2026학년도 겨울학기' && document.querySelector('#semester-dialog').open`,'failed save preserves draft and storage');
await ev(`Storage.prototype.setItem=originalSet;click('save-semester')`);
await check(`PuliStorage.workspace.data.semesters[0].name==='2026학년도 겨울학기'`,'rename retry succeeds');
await ev(`window.before=raw();Storage.prototype.setItem=function(){throw new DOMException('full','QuotaExceededError')};document.querySelector('#semester-select').value=secondId;document.querySelector('#semester-select').dispatchEvent(new Event('change'));Storage.prototype.setItem=originalSet`);
await check(`raw()===before && document.querySelector('#semester-select').value===firstId`,'failed selection reverts');
await ev(`document.querySelector('#semester-select').value=secondId;document.querySelector('#semester-select').dispatchEvent(new Event('change'))`);
await shot('screenshots/07-after-semesters.png',1280);await shot('screenshots/07-after-semesters-360.png',360);
await check(`document.documentElement.scrollWidth<=360 && document.querySelector('#semester-select').getBoundingClientRect().right<=360`,'360px main layout');
await ev(`click('manage-semesters');click('rename-semester')`);await shot('.semester-form-mobile.png',360);await shot('.semester-form-desktop.png',1280);
await ev(`click('cancel-semester')`);
const downloads=path.join(profile,'downloads');fs.mkdirSync(downloads);await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});await ev(`click('export-backup')`);
let file;for(let i=0;i<40;i++){file=fs.readdirSync(downloads).find(f=>f.endsWith('.json'));if(file)break;await pause(100);}if(!file)throw Error('download missing');const exported=fs.readFileSync(path.join(downloads,file),'utf8');if(JSON.parse(exported).semesters.length!==2)throw Error('backup missing semesters');console.log('PASS actual semester backup download');
await ev(`window.inject=async text=>{const dt=new DataTransfer();dt.items.add(new File([text],'backup.json'));const el=document.querySelector('#backup-file');el.files=dt.files;el.dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,100));};await inject(oldRaw);click('confirm-restore')`);
await check(`document.querySelector('#semester-select').disabled&&!document.querySelector('#semester-empty').hidden`,'backup restoration updates semester UI');
await ev('inject('+JSON.stringify(exported)+')');await ev(`click('confirm-restore')`);
await check(`document.querySelector('#semester-select').options.length===2 && PuliStorage.workspace.data.selectedSemesterId===secondId`,'semester backup restore and selection');
await ev(`window.data=structuredClone(PuliStorage.workspace.data);data.semesters[1].courses=[{id:'virtual-course',name:'가상 과목',grade:'1학년',classCount:1,units:[],assessmentAreas: [], classes: [{ id: 'virtual-class', name: '1반' }], progress: [], exams: [], questionIdeas: [], students: [], scores: [], materialLinks: []}];PuliStorage.workspace.save(data);click('manage-semesters');click('delete-semester')`);
await check(`document.querySelector('#semester-delete-summary').textContent.includes('함께 삭제되는 과목 수: 1개')`,'delete shows course count');
await shot('.semester-delete-desktop.png',1280);await shot('.semester-delete-mobile.png',360);
await ev(`window.before=raw();click('cancel-semester-delete')`);await check(`raw()===before`,'delete cancellation');
await ev(`click('manage-semesters');click('delete-semester');window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('full','QuotaExceededError')};click('confirm-semester-delete')`);
await check(`raw()===before&&document.querySelector('#semester-dialog').open`,'failed delete retains original');
await ev(`Storage.prototype.setItem=originalSet;click('confirm-semester-delete')`);
await check(`PuliStorage.workspace.data.selectedSemesterId===firstId&&PuliStorage.workspace.data.semesters.length===1`,'delete selects first remaining semester');
await ev(`click('manage-semesters');click('delete-semester');click('confirm-semester-delete')`);
await check(`PuliStorage.workspace.data.selectedSemesterId===null&&PuliStorage.workspace.data.semesters.length===0&&!document.querySelector('#semester-empty').hidden`,'last deletion returns empty state');
}finally{if(ws){try{await call('Browser.close')}catch{}ws.close();}if(browser)browser.kill();await new Promise(r=>server.close(r));console.log('Temporary server stopped.');}})().catch(e=>{console.error(e);process.exitCode=1});
