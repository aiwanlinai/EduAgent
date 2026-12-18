import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {existsSync} from 'node:fs';
import {homedir} from 'node:os';
import {join,dirname,isAbsolute} from 'node:path';

const run=promisify(execFile);
const root=join(homedir(),'.edu-meeting');
const win=process.platform==='win32';
export const modelFiles=['model.bin','config.json','tokenizer.json'];
export function discoverModel(env,home=root,bundled=join(dirname(process.execPath),'../product/r/a')){
 if(env.MEETING_MODEL_PATH||env.MEETING_WHISPER_DIR)return;
 if(['whisper-cli.exe','model.bin'].every(f=>existsSync(join(bundled,f))))env.MEETING_WHISPER_DIR=bundled;
 else for(const name of ['small','base','tiny']){
  const dir=join(home,'models',name);
  if(modelFiles.every(f=>existsSync(join(dir,f)))){env.MEETING_MODEL_PATH=dir;break}
 }
}
// Avoid searching the workspace or executing arbitrary PATH entries with host credentials.
export async function findPython(explicit=process.env.MEETING_PYTHON){
 const candidates=[join(root,'venv',win?'Scripts/python.exe':'bin/python')];
 if(win){
  for(const version of ['312','311','313','314','310','39']){
   for(const base of [process.env.LOCALAPPDATA&&join(process.env.LOCALAPPDATA,'Programs/Python'),process.env.ProgramFiles]){
    if(base&&isAbsolute(base))candidates.push(join(base,'Python'+version,'python.exe'));
   }
  }
 }else candidates.push('/opt/homebrew/bin/python3','/usr/local/bin/python3','/usr/bin/python3');
 const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>/^(systemroot|windir|temp|tmp)$/i.test(key)));
 for(const file of explicit?[explicit]:candidates){
  if(!isAbsolute(file)||!existsSync(file))continue;
  try{
   await run(file,['-I','-B','-c','import sys,wave,http.server;sys.exit(not ((3,9)<=sys.version_info<(4,0)))'],{env,cwd:dirname(file),windowsHide:true,timeout:3000});
   return file;
  }catch{/* Missing standard library, unsupported version or unavailable executable. */}
 }
 return null;
}
