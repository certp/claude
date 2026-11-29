import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=html.match(/\/\* BEGIN MEMORY STATS \*\/([\s\S]*?)\/\* END MEMORY STATS \*\//)?.[1];
assert.ok(source);
const {MEMORY_KEY,MEMORY_DAY,emptyMemoryLedger,validateMemoryLedger,mergeMemoryLedgers,
  readMemoryLedger,writeMemoryEvents,compactMemoryLedger,buildMemoryIndex,memoryStatus,memoryMatches,
  blankMemoryStats,examMemoryEvents,commitMemoryState,flushMemoryState}
  =new Function(source+'\nreturn {MEMORY_KEY,MEMORY_DAY,emptyMemoryLedger,validateMemoryLedger,mergeMemoryLedgers,readMemoryLedger,writeMemoryEvents,compactMemoryLedger,buildMemoryIndex,memoryStatus,memoryMatches,blankMemoryStats,examMemoryEvents,commitMemoryState,flushMemoryState};')();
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
for(const bad of [null,{}, {...ledger([]),version:4},ledger([{...event('a',true),correct:'true'}]),ledger([event('a',true,T,'invalid')]),ledger([event('a',true,-1)])])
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

// Compact wire format: preserve every event, including legacy IDs and same-time ordering.
const history=[...recovered,event('old_custom-ID',false,T-100,'ccdf','__proto__','exam'),
  event('tie_z',true,T+6,'ccaf','1','exam'),event('tie_a',false,T+6,'ccaf','1','learn'),
  event('earlier',true,T-50,'ccaf','1','exam')];
function packV2(events){
  const groups=new Map();
  for(const e of events){
    const key=e.cert+':'+e.questionId;
    if(!groups.has(key))groups.set(key,[e.cert,e.questionId,e.at,[]]);
    const group=groups.get(key);
    group[3].push([e.id,e.at-group[2],(e.correct?1:0)|(e.mode==='exam'?2:0)]);
  }
  return {schema:emptyMemoryLedger().schema,version:2,groups:[...groups.values()]};
}
const packed=compactMemoryLedger(ledger(history)),v2=packV2(history);
assert.equal(packed.version,3);
assert.equal(packed.questions.length,2);
assert.equal(packed.streams.length,1);
assert.equal(Object.hasOwn(packed,'events'),false);
assert.equal(v2.groups.length,2);
assert.deepEqual(v2.groups[0][3][0],['a',0,1]);
const sortedEvents=l=>validateMemoryLedger(l).events.sort((a,b)=>a.id.localeCompare(b.id));
assert.deepEqual(sortedEvents(packed),sortedEvents(ledger(history)));
assert.deepEqual(buildMemoryIndex(validateMemoryLedger(packed)),buildMemoryIndex(ledger(history)));
assert.equal(mergeMemoryLedgers(packed,ledger(history)).added,0);
assert.equal(mergeMemoryLedgers(ledger(history),packed).added,0);
assert.equal(mergeMemoryLedgers(packed,compactMemoryLedger(ledger([...history,event('new-device',true,T+7)]))).added,1);
assert.throws(()=>mergeMemoryLedgers(packed,compactMemoryLedger(ledger([event('a',false,T)]))),/trùng/);
const malformed=rows=>({schema:packed.schema,version:2,groups:[['ccaf','1',T,rows]]});
for(const bad of [malformed([]),malformed([['x',0,4]]),malformed([['x',0,'1']]),
  malformed([['x',.5,1]]),malformed([['x',-T,0]]),malformed([['x',0,1,0]]),
  malformed([['bad id',0,1]]),malformed([['x',0,1],['x',1,1]]),
  {...v2,groups:[['invalid','1',T,[['x',0,1]]]]},
  {...v2,groups:[['ccaf','1',Infinity,[['x',0,1]]]]}])
  assert.throws(()=>validateMemoryLedger(bad));
const legacyStorage=new Storage();
const legacyRaw=JSON.stringify(ledger(history));
legacyStorage.setItem(MEMORY_KEY,legacyRaw);
legacyStorage.fail=true;
assert.deepEqual(sortedEvents(readMemoryLedger(legacyStorage)),sortedEvents(ledger(history)));
assert.equal(legacyStorage.getItem(MEMORY_KEY),legacyRaw,'failed migration must leave original V1 untouched');
legacyStorage.fail=false;
assert.deepEqual(sortedEvents(readMemoryLedger(legacyStorage)),sortedEvents(ledger(history)));
assert.equal(JSON.parse(legacyStorage.getItem(MEMORY_KEY)).version,3);
const migratedRaw=legacyStorage.getItem(MEMORY_KEY);
readMemoryLedger(legacyStorage);
assert.equal(legacyStorage.getItem(MEMORY_KEY),migratedRaw,'repeated migration is a no-op');
assert.equal(writeMemoryEvents(history,legacyStorage),0);
assert.equal(legacyStorage.getItem(MEMORY_KEY),migratedRaw,'reimport legacy must not duplicate');
const pendingKey='legacy-pending';
legacyStorage.setItem(pendingKey,JSON.stringify({memoryPending:[history[0],event('pending-new',false,T+9)]}));
flushMemoryState(pendingKey,JSON.parse(legacyStorage.getItem(pendingKey)),legacyStorage);
assert.equal(readMemoryLedger(legacyStorage).events.length,history.length+1);
const invalidStorage=new Storage();
invalidStorage.setItem(MEMORY_KEY,'{"schema":"claude-cert-practice-memory","version":99}');
assert.throws(()=>readMemoryLedger(invalidStorage));
assert.throws(()=>writeMemoryEvents([event('x',true)],invalidStorage));
assert.equal(JSON.parse(invalidStorage.getItem(MEMORY_KEY)).version,99);
const many=Array.from({length:10000},(_,i)=>event(i.toString(16).padStart(32,'0'),i%3!==0,
  T+i*120000,'ccaf',String(i%200),i%5===0?'exam':'learn'));
const oldSize=JSON.stringify(ledger(many)).length,newSize=JSON.stringify(compactMemoryLedger(ledger(many))).length;
assert.ok(newSize<oldSize*.55,'compact storage must be at least 45% smaller on a representative sample');
console.log('PASS: V1 migration, V3 roundtrip, exact merge and size: '+oldSize+' -> '+newSize+' characters');


// V3 preserves sparse sequences, old IDs, clock rollback and exact milliseconds.
const writer='0123456789abcdef0123456789abcdef';
const wid=(n,w=writer)=>'w'+w+'_'+n.toString(36).padStart(10,'0');
const allVersions=[...history,event('ABCDEF0123456789ABCDEF0123456789',true,T),
  event('0123456789abcdef0123456789abcdef',false,T),
  event(wid(1),true,T,'ccaf','1','learn'),event(wid(3),false,T-9,'ccaf','1','exam'),
  event(wid(100000),true,8640000000000000,'ccao','2','exam'),
  event(wid(100001),false,1,'ccao','2','learn'),
  event(wid(36**10-1),true,T,'ccdf','old-question','learn'),
  event(wid(1,'f'.repeat(32)),true,T,'ccaf','1','exam')];
const mixedPacked=compactMemoryLedger(ledger(allVersions));
assert.equal(mixedPacked.streams.length,3);
assert.deepEqual(sortedEvents(mixedPacked),sortedEvents(ledger(allVersions)));
assert.deepEqual(buildMemoryIndex(validateMemoryLedger(mixedPacked)),buildMemoryIndex(ledger(allVersions)));
for(const old of [ledger(allVersions),packV2(allVersions)]){
  assert.equal(mergeMemoryLedgers(mixedPacked,old).added,0);
  assert.equal(mergeMemoryLedgers(old,mixedPacked).added,0);
  const s=new Storage();s.setItem(MEMORY_KEY,JSON.stringify(old));s.fail=true;
  assert.deepEqual(sortedEvents(readMemoryLedger(s)),sortedEvents(old));
  assert.equal(JSON.parse(s.getItem(MEMORY_KEY)).version,old.version);
  s.fail=false;readMemoryLedger(s);assert.equal(JSON.parse(s.getItem(MEMORY_KEY)).version,3);
  assert.equal(writeMemoryEvents(allVersions,s),0);
}
const subset=compactMemoryLedger(ledger(allVersions.slice(0,-1)));
assert.equal(mergeMemoryLedgers(subset,mixedPacked).added,1);
assert.equal(mergeMemoryLedgers(mixedPacked,subset).added,0);
assert.throws(()=>mergeMemoryLedgers(mixedPacked,compactMemoryLedger(ledger([event(wid(1),false,T)]))),/trùng/);
const binary=(...bytes)=>btoa(String.fromCharCode(...bytes));
const badStream=(data,w=null,base=T)=>({schema:packed.schema,version:3,questions:[[0,'1']],streams:[[w,base,data]]});
for(const bad of [
  badStream('!'),badStream('AB=='),badStream(''),badStream(binary(128)),badStream(binary(128,0)),
  badStream(binary(129,129,129,129,129,129,129,129,1)),badStream(binary(1,65,8,0)),
  badStream(binary(1,65,0)),badStream(binary(129,1)),badStream(binary(1,65,4,1),null,1),
  badStream(binary(0,0,0),btoa('0123456789abcdef')),badStream(binary(1,0,0),'AAAA'),
  {...packed,questions:[[3,'1']]},{...packed,questions:[[0,'1'],[0,'1']]}
]) assert.throws(()=>validateMemoryLedger(bad));
const migrationPending=new Storage();
migrationPending.setItem(MEMORY_KEY,JSON.stringify(packV2(allVersions)));
const journal={memoryPending:[allVersions[0],event('pending-v2',true,T)]};
migrationPending.setItem('pending',JSON.stringify(journal));
flushMemoryState('pending',journal,migrationPending);flushMemoryState('pending',journal,migrationPending);
assert.equal(readMemoryLedger(migrationPending).events.length,allVersions.length+1);
const sampleNew=Array.from({length:10000},(_,i)=>event(
  wid(i%100+1,Math.floor(i/100).toString(16).padStart(32,'0')),i%3!==0,
  T+i*120000,'ccaf',String(i%200),i%5===0?'exam':'learn'));
const size1=JSON.stringify(ledger(many)).length,size2=JSON.stringify(packV2(many)).length;
const size3Old=JSON.stringify(compactMemoryLedger(ledger(many))).length,size3New=JSON.stringify(compactMemoryLedger(ledger(sampleNew))).length;
assert.ok(size3Old<size2*.65,'legacy packing must save at least 35% vs V2');
assert.ok(size3New<size2*.23,'writer packing must save at least 77% vs V2');
assert.deepEqual(sortedEvents(compactMemoryLedger(ledger(sampleNew))),sortedEvents(ledger(sampleNew)));
console.log('PASS: V3 migration, identity, malformed binary, time boundaries and sizes: '+[size1,size2,size3Old,size3New].join(' -> '));

const storage=new Storage();
const key='ccprac.v1.ccaf.learn';
let result=commitMemoryState(key,{checked:{'1':true}},[event('learn1',true)],storage);
assert.equal(result.pending,false);
assert.equal(readMemoryLedger(storage).events.length,1);
assert.equal(JSON.parse(storage.getItem(MEMORY_KEY)).version,3);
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
assert.match(html,/A learning round is a saved snapshot/);
assert.doesNotMatch(html.slice(html.indexOf('async function startCourse('),html.indexOf('function renderHome(')),/ans:\{\}|checked:\{\}|LS\.set/);
assert.match(html,/function memoryImportText\(text,policy=/);
assert.match(html,/navigator\.clipboard\?\.writeText/);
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
assert.equal(new Set(runtime.events().map(e=>e.id)).size,4);
assert.ok(runtime.events().every(e=>/^w[0-9a-f]{32}_[0-9a-z]{10}$/.test(e.id)));
assert.equal(new Set(runtime.events().map(e=>e.id.slice(0,33))).size,1);
assert.deepEqual(runtime.events().filter(e=>e.mode==='exam').map(e=>[e.questionId,e.correct]),[['1',true],['3',false]]);
assert.equal(runtime.getExam().correct,1,'exam grading still includes blank as incorrect');
await runtime.submit();assert.equal(runtime.events().length,4);
console.log('PASS: actual learning and exam handlers, retries, reveal, canceled and duplicate submission');


const sessionSource=html.slice(html.indexOf('function optionOrders('),html.indexOf('const saveLearn'));
const sessionBank={ccaf:Object.fromEntries(['1','2','3','4'].map(id=>[id,{o:[{},{}]}]))};
const sessions=new Map();
const sessionApi=new Function('sessions','BY_ID',String.raw`
const KEY=(c,m)=>c+':'+m;
const LS={get:k=>sessions.has(k)?JSON.parse(sessions.get(k)):null,set:(k,v)=>sessions.set(k,JSON.stringify(v))};
const recoverMemorySession=(k,s)=>s;
const validTopic=(c,t)=>t||'';
const memoryFilterValue=v=>v||'all';
const learnPool=c=>Object.keys(BY_ID[c]);
const shuffle=a=>a.slice().reverse();
const countFor=(size,n)=>size==='ALL'||!size?n:Math.min(Number(size),n);
`+sessionSource+'\nreturn {loadLearn};')(sessions,sessionBank);
const savedRound={topic:'',memoryFilter:'all',size:'ALL',shuffle:true,order:['3','1','2'],idx:1,
  ans:{'3':['A'],'1':['B']},checked:{'3':true},optionOrders:{'3':[1,0],'1':[0,1],'2':[1,0]}};
sessions.set('ccaf:learn',JSON.stringify(savedRound));
assert.deepEqual(sessionApi.loadLearn('ccaf'),savedRound,'bank growth must not reset a round');
assert.deepEqual(sessionApi.loadLearn('ccaf'),savedRound,'reopening retains order and selections');
const retryRound={...savedRound,retry:true,order:['1'],fullOrder:['3','1','2'],idx:0};
sessions.set('ccaf:learn',JSON.stringify(retryRound));
assert.deepEqual(sessionApi.loadLearn('ccaf'),retryRound);
delete sessionBank.ccaf['3'];
const pruned=sessionApi.loadLearn('ccaf');
assert.deepEqual(pruned.order,['1']);assert.deepEqual(pruned.fullOrder,['1','2']);
assert.deepEqual(pruned.ans,{'1':['B']});
const emptyRound={...savedRound,memoryFilter:'weak',order:[],idx:0,ans:{},checked:{}};
sessions.set('ccaf:learn',JSON.stringify(emptyRound));
assert.deepEqual(sessionApi.loadLearn('ccaf'),emptyRound,'empty filtered round stays empty');
const transferSource=html.match(/\/\* BEGIN FULL BACKUP \*\/([\s\S]*?)\/\* END FULL BACKUP \*\//)[1];
const transferStorage=new Storage();
const transfer=new Function('localStorage',source+'\nconst QUESTION_COUNTS={ccaf:1};const KEY=(c,m)=>c+":"+m;const LS={get:k=>JSON.parse(localStorage.getItem(k))};\n'+transferSource+'\nreturn {memoryImportText,memoryExportText};')(transferStorage);
const text1=JSON.stringify(ledger(history)),text2=JSON.stringify(packV2(history));
assert.deepEqual(transfer.memoryImportText(' \n'+text1+'\n '),{added:history.length,existing:0});
assert.deepEqual(transfer.memoryImportText(text2),{added:0,existing:history.length});
const exported=transfer.memoryExportText();
assert.equal(exported.count,history.length);assert.equal(JSON.parse(exported.text).version,1);
assert.equal(JSON.parse(exported.text).memory.version,3);
assert.deepEqual(transfer.memoryImportText(exported.text),{full:true,added:0,existing:history.length,restored:0,kept:0});
for(const bad of ['','bad JSON','{}', ' '.repeat(10*1024*1024)+'{}'])assert.throws(()=>transfer.memoryImportText(bad));
assert.equal(transfer.memoryExportText().text,exported.text);
// Full backup includes each certificate's current round and settings.
const srcStore=new Storage();
const srcTransfer=new Function('localStorage',source+'\nconst KEY=(c,m)=>c+":"+m;\n'+transferSource+'\nreturn {memoryImportText,memoryExportText};')(srcStore);
const examRound={phase:'run',domains:['d1'],size:'10',ids:['1','2'],ans:{'1':['a']},idx:1,start:T,optionOrders:{'1':[1,0],'2':[0,1]}};
const resultRound={...examRound,phase:'result',end:T+10,correct:1,wrong:['2']};
const learnRound={...savedRound,ans:{'3':['a'],'1':['b']}};
srcStore.setItem('ccaf:learn',JSON.stringify({...learnRound,memoryPending:[event('pending-backup',true,T,'ccaf','3')]}));
srcStore.setItem('ccao:exam',JSON.stringify(examRound));
srcStore.setItem('ccdf:exam',JSON.stringify(resultRound));
srcStore.setItem('ccprac.v1.lang',JSON.stringify('vi'));
const full=srcTransfer.memoryExportText(),fullValue=JSON.parse(full.text);
assert.equal(full.count,1);assert.equal(fullValue.memory.version,3);
assert.deepEqual(fullValue.sessions.ccaf.learn,learnRound);
assert.deepEqual(fullValue.sessions.ccao.exam,examRound);
assert.deepEqual(fullValue.sessions.ccdf.exam,resultRound);
assert.deepEqual(fullValue.settings,{lang:'vi'});
assert.ok(JSON.parse(srcStore.getItem('ccaf:learn')).memoryPending,'export must not mutate pending journal');
const dest=new Storage();
dest.removeItem=k=>dest.map.delete(k);
const dst=new Function('localStorage',source+'\nconst KEY=(c,m)=>c+":"+m;\n'+transferSource+'\nreturn {memoryImportText,memoryExportText};')(dest);
const localRound={...learnRound,idx:0};
dest.setItem('ccaf:learn',JSON.stringify(localRound));
dest.setItem('ccprac.v1.lang',JSON.stringify('en'));
assert.deepEqual(dst.memoryImportText(full.text),{full:true,added:1,existing:0,restored:2,kept:2});
assert.deepEqual(JSON.parse(dest.getItem('ccaf:learn')),localRound);
assert.equal(JSON.parse(dest.getItem('ccprac.v1.lang')),'en');
assert.deepEqual(JSON.parse(dest.getItem('ccao:exam')),examRound);
assert.deepEqual(dst.memoryImportText(full.text,'restore'),{full:true,added:0,existing:1,restored:2,kept:0});
assert.deepEqual(JSON.parse(dest.getItem('ccaf:learn')),learnRound);
assert.equal(JSON.parse(dest.getItem('ccprac.v1.lang')),'vi');
assert.deepEqual(dst.memoryImportText(full.text,'restore'),{full:true,added:0,existing:1,restored:0,kept:0});
const beforeImport=JSON.stringify([...dest.map]);
for(const invalid of [{...fullValue,version:2},{...fullValue,sessions:{evil:{learn:learnRound}}},
  {...fullValue,settings:{lang:'xx'}},{...fullValue,sessions:{ccaf:{learn:{...learnRound,idx:99}}}},
  {...fullValue,sessions:{ccaf:{learn:{...learnRound,optionOrders:{'1':[0,9]}}}}}]){
  assert.throws(()=>dst.memoryImportText(JSON.stringify(invalid),'restore'));
  assert.equal(JSON.stringify([...dest.map]),beforeImport);
}
const failDest=new Storage();failDest.removeItem=k=>failDest.map.delete(k);
failDest.setItem('ccaf:learn',JSON.stringify(localRound));failDest.fail=true;
assert.throws(()=>dst.memoryImportText(full.text,'restore',failDest),/dữ liệu trước import/);
assert.deepEqual(JSON.parse(failDest.getItem('ccaf:learn')),localRound);
assert.equal(failDest.getItem('ccao:exam'),null);
assert.equal(failDest.getItem('ccdf:exam'),null);
assert.equal(failDest.getItem('ccprac.v1.lang'),null);
console.log('PASS: full backup, settings, exam result, keep/restore conflicts, pending journal, invalid backup and rollback');
console.log('PASS: learning snapshot restore and clipboard/file JSON transfer');
