import {statSync} from 'node:fs';
import {mkdir,mkdtemp,writeFile,rename,rm,copyFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {homedir} from 'node:os';
import {isAbsolute,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const windows=process.platform==='win32'&&process.arch==='x64';
const folder=join(homedir(),'.edu-meeting','whisper-1.8.3-tiny-q5_1');
const files=['whisper-cli.exe','whisper.dll','ggml.dll','ggml-base.dll','ggml-cpu.dll'];
const model=['https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-tiny-q5_1.bin',32152673,'818710568da3ca15689e31a743197b520007872ff9576237bda97bd1b469c3d7'];
const engine=['https://github.com/ggml-org/whisper.cpp/releases/download/v1.8.3/whisper-bin-x64.zip',3968674,'d824b1e37599f882b396e73f1ee0bfd5d0529f700314c48311dcbd00b803321d'];
function file(path){try{const s=statSync(path);return s.isFile()&&s.size>0}catch{return false}}
export function resources(explicit=process.env.MEETING_WHISPER_DIR){
 const candidates=explicit?[explicit]:windows?[fileURLToPath(new URL('./offline/',import.meta.url)),folder,join(dirname(process.execPath),'../product/r/a')]:[];
 for(const dir of candidates){
  if(!isAbsolute(dir))continue;
  const cli=join(dir,process.platform==='win32'?'whisper-cli.exe':'whisper-cli'),model=join(dir,'model.bin');
  if(file(cli)&&file(model))return {cli,model,available:false};
 }
 return {available:windows&&!explicit};
}
export async function verified([url,size,hash],signal){
 const res=await fetch(url,{signal,credentials:'omit'});
 if(!res.ok||!res.url.startsWith('https:')){await res.body?.cancel();throw Error('下载失败')}
 const chunks=[];let n=0;
 for await(const part of res.body){n+=part.length;if(n>size)throw Error('下载超限');chunks.push(part)}
 const data=Buffer.concat(chunks);
 if(n!==size||createHash('sha256').update(data).digest('hex')!==hash)throw Error('文件校验失败');
 return data;
}
export async function install(cancel){
 if(!windows)throw Error('仅支持 Windows x64');
 const signal=AbortSignal.any([cancel,AbortSignal.timeout(300000)]);
 const root=dirname(folder);await mkdir(root,{recursive:true});
 const temp=await mkdtemp(join(root,'install-'));
 try{
  const out=join(temp,'ready');await mkdir(out);
  await writeFile(join(temp,'engine.zip'),await verified(engine,signal));
  // Only unpack the exact pinned upstream archive, never a user-provided ZIP.
  await promisify(execFile)(join(process.env.SystemRoot,'System32','tar.exe'),['-xf','engine.zip'],{cwd:temp,windowsHide:true,timeout:30000,signal});
  const paths=await readdir(temp,{recursive:true});
  for(const f of files){
   const src=paths.find(path=>path.split(/[\\/]/).pop()===f);
   if(!src)throw Error('组件不完整');
   await copyFile(join(temp,src),join(out,f));
  }
  await writeFile(join(out,'model.bin'),await verified(model,signal));
  signal.throwIfAborted();await rename(out,folder);
 }finally{await rm(temp,{recursive:true,force:true,maxRetries:3})}
}
