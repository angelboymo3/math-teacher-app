// Optional Windows Chrome UI verification. Uses only Node.js built-ins and a disposable profile.
const fs=require('node:fs'),http=require('node:http'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process');
const mode=process.argv[2],pause=ms=>new Promise(r=>setTimeout(r,ms));let browser,ws,id=0;const pending=new Map();
const root=path.resolve(__dirname,'..');
const allowed=['index.html','assets/styles.css','assets/app.js','assets/storage.js','assets/backup.js','assets/semesters.js','assets/semester-ui.js'];
const server=http.createServer((req,res)=>{const f=req.url==='/'?'index.html':req.url.slice(1);if(!allowed.includes(f)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',f.endsWith('css')?'text/css':f.endsWith('js')?'text/javascript':'text/html;charset=utf-8');res.end(fs.readFileSync(path.join(root,f)));});
function call(method,params={}){const n=++id;return new Promise((resolve,reject)=>{pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});}
async function ev(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,replMode:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
async function check(e,label){if(!await ev(e))throw Error(label);console.log('PASS '+label);}
async function shot(file,width){await call('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});await ev('scrollTo(0,0)');await pause(100);fs.writeFileSync(path.join(root,file),Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'));}
(async()=>{try{
await new Promise((r,j)=>{server.once('error',j);server.listen(4187,'127.0.0.1',r)});const profile=fs.mkdtempSync(path.join(os.tmpdir(),'ssam-semesters-'));
browser=spawn(process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=9227','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let tabs;for(let i=0;i<50;i++){try{tabs=await(await fetch('http://127.0.0.1:9227/json')).json();if(tabs.length)break;}catch{}await pause(200);}if(!tabs)throw Error('Chrome did not start');
ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true})});ws.addEventListener('message',e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}});
await call('Page.enable');await call('Emulation.setDeviceMetricsOverride',{width:1280,height:1100,deviceScaleFactor:1,mobile:false});await call('Page.navigate',{url:'http://127.0.0.1:4187/'});
for(let i=0;i<40;i++){if(await ev('document.readyState==="complete" && !!window.PuliStorage'))break;await pause(100);}
if(mode==='before'){await shot('screenshots/07-before-semesters.png',1280);return;}
await ev(`window.click=id=>document.getElementById(id).click();window.raw=()=>localStorage.getItem(PuliStorage.KEY);window.oldRaw=JSON.stringify({...PuliStorage.empty(),version:1},null,2);localStorage.setItem(PuliStorage.KEY,oldRaw);click('reload-storage')`);
await check(`raw()===oldRaw && document.querySelector('#semester-empty').textContent==='등록된 학기가 없습니다. 학기를 먼저 만들어 주세요.'`,'v1 preserved and empty guidance');
await shot('.semester-empty-desktop.png',1280);await shot('.semester-empty-mobile.png',360);
await ev(`click('manage-semesters');click('new-semester');document.querySelector('#semester-name').value='취소할 학기';click('cancel-semester')`);
await check(`raw()===oldRaw && PuliStorage.workspace.data.semesters.length===0`,'cancel creates nothing');
await ev(`window.create=async name=>{click('manage-semesters');click('new-semester');document.querySelector('#semester-name').value=name;click('save-semester');await new Promise(r=>setTimeout(r,30));};await create('  2026학년도 2학기  ')`);
await check(`JSON.parse(raw()).version===2 && PuliStorage.workspace.data.semesters[0].name==='2026학년도 2학기'`,'first save converts v1 and trims');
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
await ev(`window.data=structuredClone(PuliStorage.workspace.data);data.semesters[1].courses=[{id:'virtual-course',name:'가상 과목',grade:'1학년',classCount:1,units:[]}];PuliStorage.workspace.save(data);click('manage-semesters');click('delete-semester')`);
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
