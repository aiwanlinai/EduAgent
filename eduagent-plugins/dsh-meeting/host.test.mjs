import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {mkdirSync,existsSync,cpSync,realpathSync,symlinkSync,copyFileSync,mkdtempSync} from 'node:fs';
const runtime=resolve(process.env.MEETING_TEST_RUNTIME||'../../../run/assembly-022/d');
const {chromium}=createRequire(join(runtime,'package.json'))('playwright');
const home=mkdtempSync(join(process.env.TEMP,'host-test-')),cwd=join(home,'workspace');mkdirSync(cwd,{recursive:true});
const scope=join(home,'profiles/web/node_modules/@local');mkdirSync(scope,{recursive:true});
const link=join(scope,'edu-meeting');mkdirSync(join(link,'locale'),{recursive:true});mkdirSync(join(link,'speech'));
for(const file of ['package.json','index.js','native.js','resources.js','typert.js','contract.js','client.js','icon.svg','locale/zh.json','locale/en.json','cordis.patch.yml','speech/server.py','speech/assist.py'])copyFileSync(resolve(file),join(link,file));
if(existsSync('offline'))cpSync('offline',join(link,'offline'),{recursive:true});
const deps=join(home,'node_modules');symlinkSync(join(runtime,'node_modules'),deps,'junction');
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(systemroot|windir|temp|tmp|comspec|pathext|number_of_processors|localappdata|appdata|userprofile)$/i.test(k)));
const token=randomBytes(32).toString('hex');
const child=spawn(process.execPath,[join(runtime,'node_modules/@deepseek-ai/dsh/lib/bin.js'),'web','--patch',resolve('cordis.patch.yml'),'--no-open','--host','127.0.0.1','--port','0'],{env:{...env,MEETING_WHISPER_DIR:process.env.MEETING_WHISPER_DIR,PATH:process.env.SystemRoot+'\\System32',TEMP:home,TMP:home,DSH_HOME:home,DSH_TOKEN:token,DSH_TELEMETRY_DISABLED:'1'},cwd,stdio:['ignore','pipe','pipe']});
let browser;const errors=[];
try{
 const {default:Service}=await import(pathToFileURL(join(link,'index.js')));
 const fake={running:new Set(),ctx:{get(name){return this[name]},agentDefaultModel:{currentSelection:()=>({provider:'fixture',model:'mock'})},llm:{async *stream(req){
  assert.equal(req.model,'mock');assert.equal(req.messages.length,1);
  yield {type:'text-delta',index:0,text:'周三'};yield {type:'text-delta',index:0,text:'讨论'};
  if(req.system.includes('纪要'))yield {type:'finish',reason:{kind:'stop'}};
 }}}};
 assert.equal(await Service.prototype.assist.call(fake,'minutes','合成会议'),'周三讨论');
 await assert.rejects(Service.prototype.assist.call(fake,'hint','合成会议'),/完整文字/);assert.equal(fake.running.size,0);console.log('synthetic model stream and interruption OK');
 const url=await new Promise((ok,bad)=>{
  const timer=setTimeout(()=>bad(Error('startup deadline')),22000);timer.unref();
  child.on('exit',code=>bad(Error('host exit '+code)));
  for(const stream of [child.stdout,child.stderr])stream.on('data',buf=>{
   const text=buf.toString();const match=text.match(/http:\/\/127\.0\.0\.1:\d+\S*/);
   if(match)ok(match[0]);
   if(/error|warn|meeting/i.test(text))console.log(text.replaceAll(token,'***').replace(/token=\S+/g,'token=***').slice(0,500));
  });
 });
 const base=new URL(url);console.log('host',base.origin);
 browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const p=await browser.newPage();p.setDefaultTimeout(9000);
 await p.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(/meeting|error/i.test(m.text()))console.log(m.text().replaceAll(token,'***').slice(0,200))});
 p.on('response',r=>{if(r.url().includes('/eduMeeting/'))console.log(new URL(r.url()).pathname,r.status());if(r.url().includes('edu-meeting'))console.log('client',r.status(),new URL(r.url()).pathname)});
 try{
 await p.goto(base.origin+'/?token='+encodeURIComponent(base.searchParams.get('token')||token),{waitUntil:'domcontentloaded'});
 await p.getByText('继续',{exact:true}).first().click({timeout:3000}).catch(()=>{});
 await p.getByText('开始使用',{exact:true}).waitFor({timeout:3000}).then(()=>p.keyboard.press('Escape')).catch(()=>{});
 const created=await p.evaluate(async path=>{
  const method='workspace/create';
  return (await fetch('/api/'+method,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'client-request',rpcId:crypto.randomUUID(),method,payload:{args:{request:{path}}}})})).json();
 },cwd);
 assert.equal(created.result.ok,true);
 await p.reload({waitUntil:'domcontentloaded'});
 await p.getByText('新会话',{exact:true}).last().click();
 await p.getByRole('button',{name:'关闭',exact:true}).first().click({timeout:2500}).catch(()=>p.keyboard.press('Escape'));
 await p.getByRole('button',{name:/会议助手|Meeting assistant/}).first().click();
 await p.locator('dialog.eduMeet[open]').waitFor();console.log('real session slot OK');
 await p.getByText(/原生 RPC 已连接/).waitFor();console.log('native RPC OK');
 assert.equal(await p.getByPlaceholder('本机服务令牌').count(),0);
 if(process.argv[2]){
  await p.getByLabel('原文语言').selectOption('en');await p.getByRole('checkbox',{name:/仅在本机/}).check();
  await p.locator('dialog.eduMeet input[type=file]').setInputFiles(process.argv[2]);
  await p.locator('dialog.eduMeet article').filter({hasText:/fellow Americans/i}).waitFor({timeout:55000});
  await p.getByText(/0 段处理中 · 0 项文字辅助/).waitFor({timeout:55000});assert.equal(await p.locator('dialog.eduMeet [role=alert]').count(),0);console.log('host Whisper OK');
 }
 await p.getByPlaceholder('粘贴会议记录或补充发言').fill('合成测试：周三讨论实验课');
 await p.getByRole('button',{name:'追加文字'}).click();
 const consent=p.getByRole('checkbox',{name:/允许把文字/});await consent.check();
 await p.getByLabel('文字助手',{exact:true}).selectOption('external');await p.getByLabel('文字助手',{exact:true}).selectOption('host');if(await consent.isChecked())throw Error('consent leaked');
 await consent.check();await p.getByRole('button',{name:'会议纪要',exact:true}).click();
 await p.getByText(/EduAgent 默认模型不可用/).waitFor();console.log('native no-model error and consent reset OK');
 await p.getByRole('button',{name:'放入对话草稿'}).click();
 await p.waitForFunction(()=>[...document.querySelectorAll('textarea,[contenteditable=true]')].some(el=>!el.closest('dialog')&&(el.value||el.innerText||'').includes('周三讨论实验课')));
 if(errors.length)throw Error(errors[0]);console.log('real draft OK');
 }catch(e){console.log(errors);console.log((await p.locator('body').innerText()).replaceAll(token,'***').slice(0,600));throw e}
}finally{await browser?.close();if(child.exitCode===null){const done=once(child,'exit');child.kill();await done}
 if(realpathSync.native(deps)===realpathSync.native(join(runtime,'node_modules'))){const {rmdirSync}=await import('node:fs');rmdirSync(deps)}
}
