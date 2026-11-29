import * as ledger from '../src/memory/ledger.js';
const api=ledger;
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {chromium,firefox,webkit} from 'playwright';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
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
const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/app'){res.setHeader('Content-Type','text/html');res.end(html);return;}
  if(/^\/src\/[a-z0-9/-]+\.js$/.test(path)){
    res.setHeader('Content-Type','application/javascript');res.end(readFileSync(new URL('..'+path,import.meta.url)));return;
  }
  if(/^\/styles\/[a-z-]+\.css$/.test(path)){
    res.setHeader('Content-Type','text/css');res.end(readFileSync(new URL('..'+path,import.meta.url)));return;
  }
  if(/^\/data\/(?:ccaf|ccao|ccdf)\.json$/.test(path)){
    res.setHeader('Content-Type','application/json');
    res.end(readFileSync(new URL('..'+path,import.meta.url)));return;
  }
  res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Memory codec test</title>');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
  browser=await ({chromium,firefox,webkit}[engine]).launch();
  const context=await browser.newContext(),page=await context.newPage();
  const pageErrors=[];
  page.on('pageerror',error=>pageErrors.push(error.message));
  await page.goto('http://127.0.0.1:'+server.address().port);
  const result=await page.evaluate(async ({v1,v2,v3})=>{
    const api={...await import('/src/memory/ledger.js'),...await import('/src/memory/history.js')};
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
  },{v1,v2,v3});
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
  const after=await page.evaluate(async ()=>(await import('/src/memory/history.js')).readMemoryLedger().events.length);
  assert.equal(after,expected.length+2);
  // Actual UI: verify course navigation, selected/checked answers, shuffled order,
  // retries, pasted legacy exports and clipboard denial fallback.
  await page.evaluate(()=>localStorage.clear());
  await page.goto('http://127.0.0.1:'+server.address().port+'/app');
  const assertNoBackup=async()=>{
    assert.equal(await page.locator('.memory-data, #memory-export, #memory-import').count(),0);
  };
  const assertHomeBackup=async()=>{
    await page.locator('.home > .memory-data').waitFor();
    assert.equal(await page.locator('.memory-data').count(),1);
    await page.locator('#memory-export').waitFor();
    await page.locator('#memory-import').waitFor();
  };
  await assertHomeBackup();
  const enter=async cert=>{
    await page.locator('[data-cert="'+cert+'"]').click();
    await page.locator('#main-slot .qcard').waitFor();
    await assertNoBackup();
  };
  const home=async()=>{
    await page.locator('#btn-home').click();
    await page.locator('[data-cert="ccaf"]').waitFor();
    await assertHomeBackup();
  };
  const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ccprac.v1.ccaf.learn')));
  await enter('ccaf');
  await page.locator('#question-count').selectOption('10');
  await page.locator('[data-order="rnd"]').click();
  const questions=JSON.parse(readFileSync(new URL('../data/ccaf.json',import.meta.url),'utf8')).qs;
  const byQuestion=new Map(questions.map(q=>[q.id,q]));
  const initial=await stored();
  const first=byQuestion.get(initial.order[0]);
  for(const k of first.a)await page.locator('#main-slot [data-opt="'+k+'"]').click();
  await page.locator('#btn-check').click();
  await page.locator('#btn-next').click();
  const next=byQuestion.get(initial.order[1]);
  await page.locator('#main-slot [data-opt="'+next.o[0].k+'"]').click();
  const snapshot=await stored();
  assert.equal(snapshot.checked[first.id],true);
  assert.equal(snapshot.idx,1);
  assert.deepEqual(snapshot.ans[next.id],[next.o[0].k]);
  await home();await enter('ccao');await home();await enter('ccaf');
  assert.deepEqual(await stored(),snapshot);
  assert.equal(await page.locator('#main-slot [data-opt="'+next.o[0].k+'"]').getAttribute('aria-pressed'),'true');
  await page.reload();await page.locator('#main-slot .qcard').waitFor();
  assert.deepEqual(await stored(),snapshot);
  await assertNoBackup();
  await home();
  // Copy/paste stays available without Clipboard API permission, on Home only.
  await page.locator('#memory-export').click();
  const exportText=await page.locator('#memory-text').inputValue();
  assert.equal(JSON.parse(exportText).schema,'claude-cert-practice-backup');
  assert.equal(JSON.parse(exportText).memory.version,3);
  assert.equal(await page.locator('#memory-text').getAttribute('readonly'),'');
  assert.equal(api.validateMemoryLedger(JSON.parse(exportText).memory).events.length,1);
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('denied'))}});
  });
  await page.locator('#memory-transfer-action').click();
  await page.locator('#memory-message').filter({hasText:'Không thể tự động sao chép'}).waitFor();
  assert.equal(await page.locator('#memory-text').inputValue(),exportText);
  await page.locator('#memory-import').click();
  await page.locator('#memory-text').fill('bad JSON');
  await page.locator('#memory-transfer-action').click();
  await page.locator('#memory-message').filter({hasText:'Không thể import'}).waitFor();
  assert.equal(await page.locator('#memory-text').inputValue(),'bad JSON');
  await page.locator('#memory-text').fill(exportText);
  await page.locator('#memory-transfer-action').click();
  await page.locator('#memory-message').filter({hasText:'0 lượt mới; 1 lượt đã tồn tại'}).waitFor();
  assert.deepEqual(await stored(),snapshot,'import must not reset active round');
  await page.locator('#memory-import').click();
  await page.locator('#memory-text').fill(JSON.stringify(v1));
  await page.locator('#memory-transfer-action').click();
  await page.locator('#memory-message').filter({hasText:'4 lượt mới'}).waitFor();
  assert.deepEqual(await stored(),snapshot);
  await page.locator('#memory-export').click();
  const homeText=await page.locator('#memory-text').inputValue();
  assert.equal(api.validateMemoryLedger(JSON.parse(homeText).memory).events.length,5);
  await enter('ccaf');
  assert.deepEqual(await stored(),snapshot);
  await home();
  // Restore a full backup from a different device, with a conflicting active round
  // and an unfinished exam. Verify that the UI reloads imported state immediately.
  const full=JSON.parse(homeText);
  full.sessions.ccaf.learn={...snapshot,idx:0};
  full.sessions.ccaf.exam={phase:'run',domains:['d1'],size:'10',ids:snapshot.order,idx:1,
    ans:{[snapshot.order[0]]:[first.a[0]]},start:T,optionOrders:snapshot.optionOrders};
  full.settings={lang:'vi'};
  await page.locator('#memory-import').click();
  await page.locator('#memory-text').fill(JSON.stringify(full));
  await page.locator('#backup-policy').selectOption('keep');
  await page.locator('#memory-transfer-action').click();
  await page.locator('#memory-message').filter({hasText:'giữ 1 mục'}).waitFor();
  assert.deepEqual(await stored(),snapshot);
  await page.locator('#memory-import').click();
  await page.locator('#memory-text').fill(JSON.stringify(full));
  await page.locator('#backup-policy').selectOption('restore');
  await page.locator('#memory-transfer-action').click();
  await page.locator('#memory-message').filter({hasText:'Khôi phục 1 mục'}).waitFor();
  assert.equal((await stored()).idx,0);
  await enter('ccaf');
  assert.equal(await page.locator('[data-lang="vi"]').getAttribute('class'),'on');
  await page.goto('http://127.0.0.1:'+server.address().port+'/app#/ccao/exam');
  await page.locator('#btn-start').waitFor();
  await assertNoBackup();
  await page.goto('http://127.0.0.1:'+server.address().port+'/app#/ccaf/exam');
  await page.locator('#main-slot .qcard').waitFor();
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('ccprac.v1.ccaf.exam'))),full.sessions.ccaf.exam);
  await assertNoBackup();
  await home();
  await page.locator('#memory-export').click();
  const examBackup=JSON.parse(await page.locator('#memory-text').inputValue());
  assert.deepEqual(examBackup.sessions.ccaf.exam,full.sessions.ccaf.exam);
  assert.equal(api.validateMemoryLedger(examBackup.memory).events.length,5);
  await page.goto('http://127.0.0.1:'+server.address().port+'/app#/ccaf/exam');
  await page.locator('#btn-submit').click();
  await page.locator('#modal-root [data-x="1"]').click();
  await page.locator('#btn-retake').waitFor();
  await assertNoBackup();
  await home();
  assert.deepEqual(pageErrors,[],'No uncaught application errors');
  await context.close();
  console.log('PASS '+engine+': actual course resume, reload, paste import, clipboard fallback and round preservation');
  console.log('PASS '+engine+': V1/V2 migration, wire fixture, writer IDs, persistence and export roundtrip');
}finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
