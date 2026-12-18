import {readFileSync} from 'node:fs';
const offline=process.argv[2]==='--offline';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {join,dirname} from 'node:path';
const load=createRequire(new URL('../../dist/EduWork-0.4.15/EduWork/resources/product/d/package.json',import.meta.url));
const {chromium}=load('playwright');
const browser=await chromium.launch({executablePath:(!offline&&process.argv[2])||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
try{
 const p=await browser.newPage(),errors=[],calls=[],engines=[];p.setDefaultTimeout(9000);
 p.on('pageerror',e=>errors.push(e.message));
 if(offline){
  p.on('console',m=>{if(m.type()==='error')console.error(m.text())});
  p.on('response',r=>console.log(r.status(),r.url()));
  p.on('request',req=>{if(req.url().endsWith('/transcribe'))calls.push(req.headers()['x-engine'])});
 }else await p.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url());
  if(url.origin==='http://127.0.0.1:39887')return r.fulfill({contentType:'text/html',body:'<!doctype html><div id="app"></div>'});
  if(url.origin!=='http://127.0.0.1:8765')return r.abort();
  const task=url.pathname==='/assist'?req.postDataJSON().task:'audio';calls.push(task);
  if(task==='audio')engines.push(req.headers()['x-engine']);
  return r.fulfill({headers:{'Access-Control-Allow-Origin':'http://127.0.0.1:39887'},json:{text:{hint:'建议明天答复',zh:'明天',audio:'Tomorrow',minutes:'会议摘要'}[task]}});
 });
 await p.goto('http://127.0.0.1:39887');
 for(const n of ['react','react-dom'])await p.addScriptTag({path:join(dirname(load.resolve(n)),'umd',n+'.production.min.js')});
 await p.evaluate(()=>{
  window.__ModuleLoader__={load:m=>m.factory(()=>React).apply({effect:f=>f(),locale:{register:(_,dict)=>window.dict=dict.zh,bind:()=>k=>window.dict[k]},slots:{inject:(_,f)=>f(),register:({inject},C)=>ReactDOM.createRoot(document.getElementById('app')).render(React.createElement(C,{...inject(),useInput:f=>f({draft:'已有内容'}),inputActions:{setDraft:v=>window.draft=v}}))}})};
  navigator.mediaDevices.getDisplayMedia=async()=>{
   const ctx=window.testAudio=new AudioContext(),dest=ctx.createMediaStreamDestination();
   const src=ctx.createOscillator();src.connect(dest);src.start();src.stop(ctx.currentTime+0.8);return dest.stream;
  };
 });
 await p.addScriptTag({path:'client.js'});
 const click=name=>p.getByRole('button',{name,exact:true}).click(),box=name=>p.getByRole('checkbox',{name});
 await click('会议助手');await p.locator('summary').first().click();await click('改为手动连接');await p.getByLabel('文字助手',{exact:true}).selectOption('external');await p.getByPlaceholder('本机服务令牌').fill(offline?readFileSync(0,'utf8'):'fake');
 await box('仅在本机').check();await p.getByLabel('识别引擎').selectOption('cloud');assert.equal(await box('豆包').isChecked(),false);
 await p.getByLabel('识别引擎').selectOption('local');
 if(offline){
  await click('检测配置');await p.getByText('本地模型：已配置',{exact:false}).waitFor();
  await p.getByLabel('原文语言').selectOption('en');await box('仅在本机').check();
  await p.locator('input[type=file]').setInputFiles(process.argv[3]);
  await p.locator('article,[role=alert]').first().waitFor({timeout:60000});assert.equal(await p.locator('[role=alert]').count(),0);
  await p.getByRole('button',{name:'放入对话草稿'}).click({timeout:65000});
  const text=await p.evaluate(()=>window.draft);
  assert.match(text,/导入录音/);assert.match(text,/fellow Americans/i);assert.match(text,/your country/i);assert.doesNotMatch(text,/缺失/);
  assert.deepEqual(calls,['local','local']);assert.deepEqual(errors,[]);console.log('Edge -> file decode -> two HTTP chunks -> bundled Whisper -> draft OK:',text);
 }else{
 await p.getByLabel('字幕翻译',{exact:true}).selectOption('zh');
 await box('麦克风').uncheck();await box('系统音频').check();await box('允许把文字').check();await box('自动提词').check();await box('仅在本机').check();await click('开始采集');
 await p.locator('article').filter({hasText:'明天'}).waitFor();await click('暂停');await click('继续');await click('结束');
 await p.evaluate(()=>Object.defineProperty(window,'documentPictureInPicture',{value:undefined}));
 await click('悬浮字幕');const cap=p.locator('section [aria-live=polite]');
 assert.equal(await cap.textContent(),'Tomorrow\n明天');await click('双语');assert.equal(await cap.textContent(),'Tomorrow');
 await click('原文');assert.equal(await cap.textContent(),'明天');await click('A+');assert.equal(await cap.evaluate(el=>el.style.fontSize),'20px');
 await click('关闭字幕');await click('会议助手');console.log('overlay captions and sizing OK');
 await click('会议纪要');await click('保存到本机');await click('放入对话草稿');
 const draft=await p.evaluate(()=>window.draft);for(const part of ['已有内容','Tomorrow','明天','建议明天答复','会议摘要'])assert.ok(draft.includes(part));
 assert.deepEqual(calls.sort(),['audio','hint','minutes','zh']);assert.deepEqual(errors,[]);console.log('Edge: synthetic system audio, consent reset, translation, hint, pause/resume, minutes, local save and draft OK');
 await click('会议助手');await p.getByText('本机历史 · 1').click();
 const search=p.getByPlaceholder('搜索标题、发言、译文或笔记');await search.fill('不存在的会议');await p.getByText('匹配 0 条').waitFor();
 await search.fill('明天');await p.getByText('匹配 1 条').waitFor();p.on('dialog',d=>d.accept());await click('新建');await click('打开');
 assert.equal(await box('允许把文字').isChecked(),false);
 async function download(name){const waiting=p.waitForEvent('download');await click(name);const file=await waiting;return readFileSync(await file.path(),'utf8')}
 const data=JSON.parse(await download('导出 JSON'));assert.deepEqual(Object.keys(data).sort(),['goal','lines','lost','notes','title','version']);assert.equal(data.lines[0].translation,'明天');
 const notes=await download('仅导出笔记');assert.match(notes,/会议摘要/);assert.doesNotMatch(notes,/Tomorrow/);
 await click('删除');await p.getByText('本机历史 · 0').waitFor();console.log('history search, restore, deletion and both exports OK');
 await click('新建');await p.getByLabel('识别引擎').selectOption('cloud');assert.equal(await box('豆包').isChecked(),false);
 await box('豆包').check();await click('开始采集');await p.locator('article').filter({hasText:'Tomorrow'}).waitFor();await click('结束');
 assert.deepEqual(engines,['local','cloud']);assert.deepEqual(errors,[]);console.log('mock ASR engine routing OK');
 }
}finally{await browser.close()}
