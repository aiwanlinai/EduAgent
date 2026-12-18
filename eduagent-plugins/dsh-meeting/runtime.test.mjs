import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {discoverModel,findPython,modelFiles} from './runtime.js';
const dir=mkdtempSync(join(tmpdir(),'meeting-env-'));
try{
 const model=join(dir,'models','base');mkdirSync(model,{recursive:true});
 const env={};discoverModel(env,dir,dir);assert.deepEqual(env,{});
 for(const f of modelFiles)writeFileSync(join(model,f),'');
 discoverModel(env,dir,dir);assert.equal(env.MEETING_MODEL_PATH,model);
 for(const f of ['model.bin','whisper-cli.exe'])writeFileSync(join(dir,f),'');
 discoverModel(env,dir,dir);assert.deepEqual(env,{MEETING_MODEL_PATH:model});
 const bundled={};discoverModel(bundled,dir,dir);assert.equal(bundled.MEETING_WHISPER_DIR,dir);
 assert.equal(await findPython('python.exe'),null);
 assert.equal(await findPython(join(dir,'absent.exe')),null);
}finally{rmSync(dir,{recursive:true,force:true})}
console.log('Model discovery and invalid interpreter checks OK');
