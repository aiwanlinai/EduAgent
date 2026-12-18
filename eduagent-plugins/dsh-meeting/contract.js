export function contract(z){
 const pkg='@local/edu-meeting',service='eduMeeting';
 const codec=(key,schema)=>({mode:'strict',create:()=>schema,schema,typeSymbol:pkg+'#'+key});
 const describe=(method,keys,result)=>({id:`${pkg}#${service}/${method}`,service,namespace:service,method,invocation:{kind:'direct'},parameters:keys.map(name=>({name,wire:name,source:'json',codec:codec(name,z.string())})),result:codec(method+'Result',result),sourceLocation:{file:'index.js',line:1,column:1}});
 return {package:pkg,descriptors:[describe('environment',[],z.object({local:z.boolean(),cloud:z.boolean(),host:z.boolean(),available:z.boolean(),progress:z.string()})),
  describe('installTiny',['confirm'],z.string()),describe('recognize',['engine','lang','audio'],z.string()),describe('external',['task','text'],z.string()),describe('assist',['task','text'],z.string())]};
}
