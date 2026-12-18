import test from 'node:test';
import assert from 'node:assert/strict';
import {resources,verified} from './resources.js';
import {createHash} from 'node:crypto';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('no PATH lookup or silent fallback for a missing explicit CLI',async()=>{
 assert.deepEqual(resources('relative'),{available:false});
 const dir=await mkdtemp(join(tmpdir(),'meeting-check-'));
 try{
  const cli=join(dir,process.platform==='win32'?'whisper-cli.exe':'whisper-cli'),model=join(dir,'model.bin');
  await writeFile(cli,'fixture');assert.equal(resources(dir).cli,undefined);
  await writeFile(model,'fixture');assert.deepEqual(resources(dir),{cli,model,available:false});
 }finally{await rm(dir,{recursive:true})}
});
test('verify exact length and digest before unpacking',async t=>{
 const url='https://example.invalid/pinned';
 t.mock.method(globalThis,'fetch',async()=>({ok:true,url,body:[Buffer.from('abc')]}));
 const hash=createHash('sha256').update('abc').digest('hex');
 assert.equal((await verified([url,3,hash])).toString(),'abc');
 for(const spec of [[url,3,'invalid'],[url,4,hash],[url,2,hash]])await assert.rejects(verified(spec));
});
