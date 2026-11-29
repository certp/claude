import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const walk=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  const path=join(dir,entry.name);
  return entry.isDirectory()?walk(path):[path];
});
const modules=walk(join(root,'src')).filter(path=>path.endsWith('.js'));
const graph=new Map();
for(const path of modules){
  const source=readFileSync(path,'utf8');
  const parsed=spawnSync(process.execPath,['--check',path],{encoding:'utf8'});
  assert.equal(parsed.status,0,parsed.stderr);
  const deps=[...source.matchAll(/^import .* from '([^']+)';$/gm)].map(m=>resolve(dirname(path),m[1]));
  for(const dep of deps)assert.ok(modules.includes(dep),'Missing module '+dep);
  graph.set(path,deps);
}
const visited=new Set();
function visit(path,ancestors=[]){
  assert.ok(!ancestors.includes(path),'Circular dependency: '+[...ancestors,path].map(p=>relative(root,p)).join(' -> '));
  if(visited.has(path))return;
  for(const dep of graph.get(path)||[])visit(dep,[...ancestors,path]);
  visited.add(path);
}
const entry=join(root,'src','app.js');
visit(entry);
assert.equal(visited.size,modules.length,'Unused or disconnected app modules');
for(const path of modules.filter(path=>path!==entry))await import(pathToFileURL(path));
const html=readFileSync(join(root,'index.html'),'utf8');
assert.match(html,/<script type="module" src=".\/src\/app\.js"><\/script>/);
assert.doesNotMatch(html,/<style>|<script>/);
assert.ok(html.split('\n').length<30,'HTML shell must remain small');
for(const name of ['base','practice','responsive']){
  assert.ok(html.includes('./styles/'+name+'.css'));
  assert.ok(readFileSync(join(root,'styles',name+'.css'),'utf8').length>0);
}
console.log('PASS: '+modules.length+' native modules, syntax, resolved imports, no circular dependencies and small HTML shell');
