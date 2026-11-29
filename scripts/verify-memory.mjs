import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=html.match(/\/\* BEGIN MEMORY STATS \*\/([\s\S]*?)\/\* END MEMORY STATS \*\//)?.[1];
assert.ok(source);
const {MEMORY_KEY,MEMORY_DAY,emptyMemoryLedger,validateMemoryLedger,mergeMemoryLedgers,
  readMemoryLedger,writeMemoryEvents,buildMemoryIndex,memoryStatus,memoryMatches,
  blankMemoryStats,examMemoryEvents,commitMemoryState,flushMemoryState}
  =new Function(source+'\nreturn {MEMORY_KEY,MEMORY_DAY,emptyMemoryLedger,validateMemoryLedger,mergeMemoryLedgers,readMemoryLedger,writeMemoryEvents,buildMemoryIndex,memoryStatus,memoryMatches,blankMemoryStats,examMemoryEvents,commitMemoryState,flushMemoryState};')();
const T=1700000000000;
const event=(id,correct,at=T,cert='ccaf',questionId='1',mode='learn')=>({id,correct,at,cert,questionId,mode});
const ledger=events=>({...emptyMemoryLedger(),events});
const get=events=>buildMemoryIndex(ledger(events)).get('ccaf:1')||blankMemoryStats();
assert.equal(memoryStatus(get([]),T),'new');
assert.equal(memoryStatus(get([event('a',false)]),T),'learning');
assert.equal(memoryStatus(get([event('a',false),event('b',false)]),T),'wrong');
assert.equal(memoryStatus(get([event('a',false),event('b',true),event('c',false),event('d',true)]),T),'wrong');
const good=[event('a',true,T),event('b',true,T+1),event('c',true,T+2)];
assert.equal(memoryStatus(get(good),T+2),'good');
assert.equal(memoryStatus(get(good),T+2+7*MEMORY_DAY-1),'good');
assert.equal(memoryStatus(get(good),T+2+7*MEMORY_DAY),'stale');
const lapse=[...good,event('d',false,T+3)];
assert.equal(memoryStatus(get(lapse),T+3),'forgotten');
assert.equal(memoryStatus(get([...lapse,event('e',true,T+4)]),T+4),'forgotten');
const recovered=[...lapse,event('e',true,T+4),event('f',true,T+5),event('g',true,T+6)];
assert.equal(memoryStatus(get(recovered),T+6),'good');
assert.equal(get(recovered).right,6);assert.equal(get(recovered).wrong,1);
assert.equal(get(recovered).streak,3);assert.equal(get(recovered).lastWrongAt,T+3);
assert.equal(memoryMatches(get(lapse),'weak',T+3),true);
assert.equal(memoryMatches(get(recovered),'weak',T+6),false);
assert.equal(memoryMatches(get(recovered),'ever-wrong',T+6),true);
assert.equal(memoryMatches(get([]),'new',T),true);
assert.deepEqual(get([...recovered].reverse()),get(recovered),'import order must not change classification');
const mixed=[...good,event('x',false,T,'ccao'),event('y',false,T,'ccaf','2','exam')];
const idx=buildMemoryIndex(ledger(mixed));
assert.equal(idx.get('ccaf:1').right,3);assert.equal(idx.get('ccao:1').wrong,1);assert.equal(idx.get('ccaf:2').wrong,1);
const merge=mergeMemoryLedgers(ledger(good),ledger([...good,event('d',false,T+3)]));
assert.equal(merge.added,1);
assert.equal(mergeMemoryLedgers(merge.ledger,merge.ledger).added,0);
assert.throws(()=>mergeMemoryLedgers(ledger(good),ledger([event('a',false)])),/trùng/);
for(const bad of [null,{}, {...ledger([]),version:2},ledger([{...event('a',true),correct:'true'}]),ledger([event('a',true,T,'invalid')]),ledger([event('a',true,-1)])])
  assert.throws(()=>validateMemoryLedger(bad));
const questions={'1':{a:['a','c']},'2':{a:['b']},'3':{a:['a']},'4':{a:['a']}};
let next=0;
const exam=examMemoryEvents('ccaf',['1','2','3','4'],{'1':['c','a'],'2':['a'],'3':[]},questions,T,()=> 'exam'+(++next));
assert.deepEqual(exam.map(e=>[e.questionId,e.correct,e.mode]),[['1',true,'exam'],['2',false,'exam']]);
class Storage {
  map=new Map(); fail=false;
  getItem(k){return this.map.get(k)??null;}
  setItem(k,v){if(this.fail&&k===MEMORY_KEY)throw Error('quota');this.map.set(k,v);}
}
const storage=new Storage();
const key='ccprac.v1.ccaf.learn';
let result=commitMemoryState(key,{checked:{'1':true}},[event('learn1',true)],storage);
assert.equal(result.pending,false);
assert.equal(readMemoryLedger(storage).events.length,1);
assert.equal(writeMemoryEvents([event('learn1',true)],storage),0);
storage.fail=true;
result=commitMemoryState(key,{checked:{'1':true,'2':true}},[event('learn2',false,T,'ccaf','2')],storage);
assert.equal(result.pending,true);
assert.equal(JSON.parse(storage.getItem(key)).memoryPending.length,1);
storage.fail=false;
const saved=JSON.parse(storage.getItem(key));
assert.equal(flushMemoryState(key,saved,storage).memoryPending,undefined);
assert.equal(readMemoryLedger(storage).events.length,2);
flushMemoryState(key,saved,storage);
assert.equal(readMemoryLedger(storage).events.length,2,'reload after journal write must not duplicate events');
const blank=commitMemoryState('exam',{phase:'result'},[],storage);
assert.equal(blank.pending,false);
assert.equal(readMemoryLedger(storage).events.length,2);
assert.throws(()=>writeMemoryEvents([event('learn1',false)],storage));
assert.equal(readMemoryLedger(storage).events.length,2,'conflict must not alter local ledger');
assert.match(html,/if\(!id \|\| LRN\.checked\[id\] \|\| REVEAL\)return;/);
assert.match(html,/saveMemoryTransition\(key,next,\[memoryEvent\(route\.cert,id,same\(selected,q\.a\),'learn'\)\]\)/);
assert.match(html,/saveMemoryTransition\(key,next,examMemoryEvents/);
assert.match(html,/o\.mode==='exam'\?'':o\.memoryTag\|\|''/);
assert.match(html,/memoryTag:memoryTagFor\(activeReviewId\)/);
assert.match(html,/if\(!LRN\.order\.length\)/);
assert.match(html,/function setMemoryFilter/);
assert.match(html,/s\.memoryFilter!=='all'/);
assert.match(html,/Lịch sử vẫn được giữ|lịch sử vẫn được giữ/);
assert.doesNotThrow(()=>new Function(html.match(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/)[1]));
console.log('PASS: memory classification, cert isolation, exam omissions, idempotent merge, storage journal, filter and UI integration');

// Execute real learning and exam handlers with isolated storage and UI stubs.
const handlers=html.slice(html.indexOf('function learnCheck(){'),html.indexOf('function setOrder('))+'\n'+html.slice(html.indexOf('async function submitExam(){'),html.indexOf('function renderExamIntro('));
const makeRuntime=new Function('storage',source+'\n'+"\nlet sequence=0;\nconst crypto={getRandomValues(bytes){bytes[bytes.length-1]=++sequence;return bytes;}};\nconst route={cert:'ccaf',mode:'learn'};\nconst KEY=(cert,mode)=>'ccprac.v1.'+cert+'.'+mode;\nconst BY_ID={ccaf:{'1':{m:1,a:['a']},'2':{m:1,a:['b']},'3':{m:2,a:['a','c']}}};\nconst same=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));\nconst localStorage=storage;\nlet LRN={order:['1','2','3'],idx:0,ans:{'1':['a']},checked:{}},EXM,REVEAL=false,reviewFilter,reviewId;\nlet confirm=true;\nconst confirmBox=async()=>confirm;\nconst exSel=id=>EXM.ans[id]||[];\nconst exAnswered=()=>EXM.ids.filter(id=>exSel(id).length).length;\nconst ensureMemorySession=(key,state)=>flushMemoryState(key,state,storage);\nconst saveMemoryTransition=(key,next,events)=>commitMemoryState(key,next,events,storage).state;\nconst paintLearn=()=>{},renderExam=()=>{},window={scrollTo(){}};\n"+'\n'+handlers+"\nreturn {\n  check:learnCheck, submit:submitExam,\n  learn:(state,reveal=false)=>{route.mode='learn';LRN=state;REVEAL=reveal;},\n  exam:(state,accepted=true)=>{route.mode='exam';EXM=state;confirm=accepted;},\n  getLearn:()=>LRN,getExam:()=>EXM,\n  events:()=>readMemoryLedger(storage).events\n};\n");
const runtime=makeRuntime(new Storage());
runtime.check();runtime.check();
assert.equal(runtime.events().length,1,'double click must count only once');
assert.equal(runtime.getLearn().checked['1'],true);
runtime.learn(runtime.getLearn());runtime.check();
assert.equal(runtime.events().length,1,'restoring checked learning state must not count again');
runtime.learn({order:['1'],idx:0,ans:{'1':['a']},checked:{}},true);runtime.check();
assert.equal(runtime.events().length,1,'reveal must not record');
runtime.learn({order:['1'],idx:0,ans:{'1':['b']},checked:{}});runtime.check();
assert.equal(runtime.events().length,2,'new retry may count again');
const examState={phase:'run',ids:['1','2','3'],ans:{'1':['a'],'3':['a']},start:T};
runtime.exam(examState,false);await runtime.submit();
assert.equal(runtime.events().length,2,'canceled submission must not record');
runtime.exam(examState);await Promise.all([runtime.submit(),runtime.submit()]);
assert.equal(runtime.getExam().phase,'result');
assert.equal(runtime.events().length,4,'submit must record only answered items once');
assert.deepEqual(runtime.events().slice(2).map(e=>[e.questionId,e.correct]),[['1',true],['3',false]]);
assert.equal(runtime.getExam().correct,1,'exam grading still includes blank as incorrect');
await runtime.submit();assert.equal(runtime.events().length,4);
console.log('PASS: actual learning and exam handlers, retries, reveal, canceled and duplicate submission');
