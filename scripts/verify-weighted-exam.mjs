import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const first = html.indexOf('const BLUEPRINTS = ');
const last = html.indexOf('const domainLabel = ', first);
assert.ok(first >= 0 && last > first, 'Missing official blueprint configuration');
const BLUEPRINTS = new Function(html.slice(first, last) + '\nreturn BLUEPRINTS;')();
const snippet = html.match(/\/\* BEGIN WEIGHTED EXAM \*\/([\s\S]*?)\/\* END WEIGHTED EXAM \*\//);
assert.ok(snippet, 'Missing weighted exam implementation');
const DATA = Object.fromEntries(Object.keys(BLUEPRINTS).map(cert =>
  [cert, JSON.parse(readFileSync(join(root, 'data', cert + '.json'), 'utf8'))]
));
const shuffle = xs => {
  const out = [...xs];
  for(let i=out.length-1; i>0; i--){
    const j=Math.floor(Math.random()*(i+1));
    [out[i],out[j]]=[out[j],out[i]];
  }
  return out;
};
const { weightedExamQuotas, weightedExamIds, normalizeExamDomains, examSelection, examDomainQuotas, scopedExamIds, examDomainPicker, balancedExamOrder, retryExamIds } = new Function(
  'BLUEPRINTS', 'DATA', 'shuffle', snippet[1] + '\nreturn {weightedExamQuotas, weightedExamIds, normalizeExamDomains, examSelection, examDomainQuotas, scopedExamIds, examDomainPicker, balancedExamOrder, retryExamIds};'
)(BLUEPRINTS, DATA, shuffle);


// For counts c_i, the minimum number of equal adjacent pairs is
// max(0, 2*max(c_i)-n-1). An evenly spread dominant domain also
// achieves the theoretical minimum maximum run length.
function assertBalanced(sequence, message){
  const counts = new Map();
  let adjacent=0, run=0, longest=0, previous;
  for(const topic of sequence){
    counts.set(topic,(counts.get(topic)||0)+1);
    if(topic===previous){ adjacent++; run++; }
    else run=1;
    longest=Math.max(longest,run);
    previous=topic;
  }
  const max=Math.max(0,...counts.values());
  const minimum=Math.max(0,2*max-sequence.length-1);
  assert.equal(adjacent,minimum,message+': avoidable same-domain adjacency');
  assert.equal(longest,Math.ceil(max/(sequence.length-max+1)),message+': avoidable long domain run');
}

const official = {
  ccaf: [16,11,12,12,9],
  ccao: [8,13,7,10,7,9,6],
  ccdf: [8,17,2,1,9,6,4,6]
};

for(const [cert, blueprint] of Object.entries(BLUEPRINTS)){
  assert.ok(Math.abs(blueprint.domains.reduce((sum,d)=>sum+d.weight,0)-100) < 1e-9,
    cert + ': published weights must total 100%');
  const bank=DATA[cert].qs.filter(q=>q.topic!=='review');
  const byId=new Map(bank.map(q=>[q.id,q]));
  const pools=Object.fromEntries(blueprint.domains.map(d =>
    [d.id, bank.filter(q=>q.topic===d.id).map(q=>q.id)]));
  const quotas=weightedExamQuotas(cert,blueprint.items,pools);
  assert.deepEqual(blueprint.domains.map(d=>quotas[d.id]),official[cert],
    cert + ': official mock must use the largest-remainder domain distribution');
  for(const n of [10,20,30,blueprint.items,bank.length]){
    const expected=weightedExamQuotas(cert,n,pools);
    for(let run=0;run<25;run++){
      const ids=weightedExamIds(cert,n);
      assert.equal(ids.length,n,cert+': incorrect sample size');
      assert.equal(new Set(ids).size,n,cert+': duplicate questions');
      assert.ok(ids.every(id=>byId.has(id)),cert+': out-of-scope or nonexistent question was sampled');
      const actual=Object.fromEntries(blueprint.domains.map(d=>[d.id,0]));
      for(const id of ids)actual[byId.get(id).topic]++;
      assert.deepEqual(actual,expected,cert+': weighted composition does not match quotas');
      assertBalanced(ids.map(id=>byId.get(id).topic),cert+' official '+n);
    }
  }
  console.log('PASS '+cert+': '+bank.length+' eligible questions, official domain distribution '+official[cert].join('/'));
}

// A depleted domain must not block the requested total sample size.
const synthetic = {d1:['x'],d2:Array.from({length:30},(_,i)=>String(i)),
  d3:[],d4:[],d5:[]};
const quotas=weightedExamQuotas('ccaf',20,synthetic);
assert.equal(quotas.d1,1);
assert.equal(Object.values(quotas).reduce((sum,n)=>sum+n,0),20);
console.log('PASS: capacity-aware redistribution');

for(const [cert, blueprint] of Object.entries(BLUEPRINTS)){
  const all = normalizeExamDomains(cert);
  const bank = DATA[cert].qs;
  const byId = new Map(bank.map(q=>[q.id,q]));
  assert.deepEqual(normalizeExamDomains(cert,undefined,all[0]),[all[0]],'legacy single-domain migration');
  assert.deepEqual(normalizeExamDomains(cert,undefined,''),all,'legacy all-domain migration');
  assert.deepEqual(normalizeExamDomains(cert,[]),[],'explicit empty selection');
  assert.deepEqual(normalizeExamDomains(cert,['invalid']),all,'stale domain migration');
  assert.deepEqual(normalizeExamDomains(cert,[all[1],all[0],all[1],'invalid']),all.slice(0,2));
  const empty = examSelection(cert,[]);
  assert.equal(empty.total,0);
  assert.deepEqual(scopedExamIds(cert,10,empty),[]);
  assert.doesNotMatch(examDomainPicker(cert,empty),/\bchecked\b/);
  for(let mask=1;mask<(1<<all.length);mask++){
    const selected=all.filter((_,i)=>mask & (1<<i));
    const scope=examSelection(cert,selected);
    const markup=examDomainPicker(cert,scope);
    assert.equal((markup.match(/\bchecked\b/g)||[]).length,selected.length);
    for(const requested of [10,20,30,blueprint.items,scope.total]){
      const n=Math.min(requested,scope.total);
      const expected=examDomainQuotas(cert,n,scope);
      const ids=scopedExamIds(cert,n,scope);
      assert.equal(ids.length,n);
      assert.equal(new Set(ids).size,n);
      assert.ok(ids.every(id=>selected.includes(byId.get(id).topic)));
      assertBalanced(ids.map(id=>byId.get(id).topic),cert+' mixed '+selected.join('/')+' '+n);
      const retry=retryExamIds(cert,ids);
      assert.deepEqual(new Set(retry),new Set(ids));
      assert.equal(retry.length,ids.length);
      assertBalanced(retry.map(id=>byId.get(id).topic),cert+' retry');
      for(const d of blueprint.domains){
        assert.equal(ids.filter(id=>byId.get(id).topic===d.id).length,expected[d.id]);
      }
      if(!scope.all && n>=selected.length)assert.ok(selected.every(id=>expected[id]>0));
      if(n===scope.total)assert.deepEqual(new Set(ids),new Set(bank.filter(q=>selected.includes(q.topic)).map(q=>q.id)));
      if(scope.all)assert.deepEqual(expected,weightedExamQuotas(cert,n,scope.pools));
    }
  }
  console.log('PASS '+cert+': all nonempty domain combinations, coverage, size, legacy settings and exclusion');
}
assert.match(html,/if\(!count\) return;/);
assert.match(html,/id="btn-start" \$\{n\?'':'disabled'\}/);
assert.match(html,/EXM = \{phase:'intro', domains:EXM\.domains/);
assert.match(html,/EXM = \{domains:EXM\.domains, size:EXM\.size/);

// Exhaustively cover small synthetic distributions (including empty groups,
// ties, single domains, and heavily skewed mixes). Check exact membership,
// optimal adjacency/run length, and that caller-owned arrays are not mutated.
for(let mask=0;mask<6**4;mask++){
  let digits=mask;
  const groups=Array.from({length:4},(_,i)=>{
    const n=digits%6; digits=Math.floor(digits/6);
    return Array.from({length:n},(_,j)=>i+':'+j);
  });
  const snapshot=JSON.stringify(groups);
  const result=balancedExamOrder(groups);
  assert.deepEqual([...result].sort(),groups.flat().sort());
  assert.equal(JSON.stringify(groups),snapshot);
  assertBalanced(result.map(id=>id.split(':')[0]),'synthetic '+mask);
}
// Deterministically exercise different random choices, avoiding flaky
// probabilistic assertions while proving the order is not fixed.
const makeInterleave = randomize => new Function('BLUEPRINTS','DATA','shuffle',
  snippet[1]+'\nreturn balancedExamOrder;')(BLUEPRINTS,DATA,randomize);
const groups=[['a1','a2'],['b1','b2'],['c1','c2']];
const forward=makeInterleave(xs=>xs.slice())(groups);
const reverse=makeInterleave(xs=>xs.slice().reverse())(groups);
assert.notDeepEqual(forward,reverse);
assertBalanced(forward.map(id=>id[0]),'forward random choices');
assertBalanced(reverse.map(id=>id[0]),'reverse random choices');
assert.match(html,/ids: retryExamIds\(route.cert,EXM.wrong\)/);
console.log('PASS: balanced shuffle, optimal domain spacing, randomized choices and retries');
