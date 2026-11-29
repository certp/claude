import { topicIds } from '../catalog/selectors.js';
import { MEMORY_KEY, MEMORY_LABELS, memoryFilterValue } from './ledger.js';
import { readMemoryLedger } from './history.js';
import { blankMemoryStats, buildMemoryIndex, memoryStatus, memoryMatches } from './statistics.js';

let cachedMemoryRaw, cachedMemoryIndex=new Map(), memoryReadError=false;
function currentMemoryIndex(){
  try{
    const raw=localStorage.getItem(MEMORY_KEY);
    if(raw!==cachedMemoryRaw || memoryReadError){
      cachedMemoryIndex=buildMemoryIndex(readMemoryLedger());
      cachedMemoryRaw=localStorage.getItem(MEMORY_KEY);
    }
    memoryReadError=false;
  }catch(error){memoryReadError=true;cachedMemoryIndex=new Map();}
  return cachedMemoryIndex;
}
function questionMemory(cert,id){
  return currentMemoryIndex().get(cert+':'+id)||blankMemoryStats();
}
function memoryTagHTML(cert,id){
  const s=questionMemory(cert,id);
  if(memoryReadError)return '<span class="memory-tag">Không đọc được thống kê</span>';
  const status=memoryStatus(s);
  return '<span class="memory-tag '+status+'" title="Thống kê tích lũy từ Học và Thi">'+MEMORY_LABELS[status]+
    ' · <span class="memory-wrong">Sai '+s.wrong+'</span> · <span class="memory-right">Đúng '+s.right+'</span></span>';
}
function learnPool(cert,topic,filter){
  const ids=topicIds(cert,topic), index=currentMemoryIndex(), now=Date.now();
  const selected=memoryFilterValue(filter);
  return ids.filter(id=>memoryMatches(index.get(cert+':'+id)||blankMemoryStats(),selected,now));
}
function memoryFilterOptions(cert,topic,filter){
  const ids=topicIds(cert,topic),index=currentMemoryIndex(),now=Date.now();
  return Object.entries(MEMORY_LABELS).map(([value,label])=>{
    const count=ids.filter(id=>memoryMatches(index.get(cert+':'+id)||blankMemoryStats(),value,now)).length;
    return '<option value="'+value+'"'+(value===memoryFilterValue(filter)?' selected':'')+'>'+label+' ('+count+')</option>';
  }).join('');
}

export { questionMemory, memoryTagHTML, learnPool, memoryFilterOptions };
