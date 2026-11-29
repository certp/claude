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
