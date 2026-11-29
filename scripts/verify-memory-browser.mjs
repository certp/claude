import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {chromium,firefox,webkit} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=html.match(/\/\* BEGIN MEMORY STATS \*\/([\s\S]*?)\/\* END MEMORY STATS \*\//)[1];
const names='MEMORY_KEY,emptyMemoryLedger,validateMemoryLedger,compactMemoryLedger,mergeMemoryLedgers,readMemoryLedger,writeMemoryEvents,memoryEvent,buildMemoryIndex,commitMemoryState';
const program=source+'\nreturn {'+names+'};';
const api=new Function(program)();
const T=1700000000000;
const events=[
  {id:'0123456789abcdef0123456789abcdef',cert:'ccaf',questionId:'1232',correct:true,at:T,mode:'learn'},
  {id:'old_custom-ID',cert:'ccao',questionId:'1',correct:false,at:T+1,mode:'exam'},
  {id:'w0123456789abcdef0123456789abcdef_0000000001',cert:'ccaf',questionId:'1232',correct:true,at:T-10,mode:'learn'},
  {id:'w0123456789abcdef0123456789abcdef_0000000003',cert:'ccdf',questionId:'removed',correct:false,at:8640000000000000,mode:'exam'}
];
const v1={...api.emptyMemoryLedger(),events};
const v2={schema:v1.schema,version:2,groups:events.map(e=>[e.cert,e.questionId,e.at,[[e.id,0,(e.correct?1:0)|(e.mode==='exam'?2:0)]]])};
const v3=api.compactMemoryLedger(v1);
const expected=api.validateMemoryLedger(v3).events;
const engine=process.argv[2];
assert.ok(['chromium','firefox','webkit'].includes(engine));
const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Memory codec test</title>');});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
  browser=await ({chromium,firefox,webkit}[engine]).launch();
  const context=await browser.newContext(),page=await context.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port);
  const result=await page.evaluate(({program,v1,v2,v3})=>{
    const api=new Function(program)();
    const imported=api.validateMemoryLedger(v3).events;
    const migrations=[v1,v2].map(old=>{
      localStorage.setItem(api.MEMORY_KEY,JSON.stringify(old));
      const events=api.readMemoryLedger().events;
      const saved=JSON.parse(localStorage.getItem(api.MEMORY_KEY));
      return {events,saved,added:api.writeMemoryEvents(api.validateMemoryLedger(old).events)};
    });
    const a=api.memoryEvent('ccaf','1232',true,'learn',1700000000000);
    const b=api.memoryEvent('ccaf','1232',false,'exam',1700000000001);
    api.commitMemoryState('learn',{checked:true},[a]);
    api.commitMemoryState('exam',{phase:'result'},[b]);
    return {imported,migrations,a,b,exported:JSON.parse(localStorage.getItem(api.MEMORY_KEY))};
  },{program,v1,v2,v3});
  const byId=events=>events.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  assert.deepEqual(byId(result.imported),byId(expected));
  for(const m of result.migrations){
    assert.deepEqual(byId(m.events),byId(expected));
    assert.deepEqual(m.saved,v3);
    assert.equal(m.added,0);
  }
  assert.notEqual(result.a.id,result.b.id);
  assert.equal(result.a.id.slice(0,33),result.b.id.slice(0,33));
  assert.deepEqual(byId(api.validateMemoryLedger(result.exported).events),byId([...expected,result.a,result.b]));
  await page.reload();
  const after=await page.evaluate(({program})=>new Function(program)().readMemoryLedger().events.length,{program});
  assert.equal(after,expected.length+2);
  await context.close();
  console.log('PASS '+engine+': V1/V2 migration, wire fixture, writer IDs, persistence and export roundtrip');
}finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
