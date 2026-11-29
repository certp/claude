import { QUESTION_COUNTS } from '../catalog/question-bank.js';
import { LS, KEY } from '../core/storage.js';
import { BACKUP_LANG_KEY, memoryExportText, memoryImportText } from './backup-service.js';
import { $ } from '../core/utils.js';
import { appState } from '../core/app-state.js';

function memoryDataHTML(){
  const pending=Object.keys(QUESTION_COUNTS).some(cert=>['learn','exam'].some(mode=>LS.get(KEY(cert,mode))?.memoryPending?.length));
  return '<section class="panel memory-data"><div><h3>Sao lưu toàn bộ dữ liệu</h3><p class="sub">Sao lưu thống kê, tiến độ Học/Thi và ngôn ngữ của cả ba chứng chỉ. Hỗ trợ copy/paste và file JSON.</p></div>'+
    '<div class="actions"><button type="button" class="btn" id="memory-export" aria-expanded="false" aria-controls="memory-transfer">Export toàn bộ</button>'+
    '<button type="button" class="btn" id="memory-import" aria-expanded="false" aria-controls="memory-transfer">Import backup</button></div>'+
    '<div class="memory-transfer" id="memory-transfer" hidden>'+
    '<label for="memory-text" id="memory-text-label"></label>'+
    '<textarea id="memory-text" rows="5" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea>'+
    '<label id="backup-policy-wrap" hidden>Khi dữ liệu tiến độ hoặc ngôn ngữ bị trùng: <select id="backup-policy"><option value="keep">Giữ dữ liệu thiết bị này (mặc định)</option><option value="restore">Ưu tiên dữ liệu từ backup</option></select></label>'+
    '<div class="actions"><button type="button" class="btn primary" id="memory-transfer-action"></button>'+
    '<button type="button" class="btn" id="memory-transfer-file"></button>'+
    '<button type="button" class="btn" id="memory-transfer-close">Đóng</button></div>'+
    '<input type="file" id="memory-file" accept=".json,application/json" hidden></div>'+
    '<p class="memory-message'+(pending?' error':'')+'" id="memory-message" role="status">'+(pending?'Có thống kê chưa ghi được vào bộ nhớ. Hãy kiểm tra dung lượng rồi tải lại trang hoặc export để thử lưu lại.':'')+'</p></section>';
}
function bindMemoryData(onImported){
  const exportButton=$('#memory-export'),importButton=$('#memory-import'),input=$('#memory-file');
  const panel=$('#memory-transfer'),area=$('#memory-text'),label=$('#memory-text-label');
  const action=$('#memory-transfer-action'),fileButton=$('#memory-transfer-file'),close=$('#memory-transfer-close');
  if(!exportButton||!importButton||!input||!panel||!area||!label||!action||!fileButton||!close)return;
  const policyWrap=$('#backup-policy-wrap'),policy=$('#backup-policy');
  let mode=null;
  const message=(text,error=false)=>{
    const el=$('#memory-message');if(el){el.textContent=text;el.classList.toggle('error',error);}
  };
  const open=(next,text='')=>{
    mode=next;
    panel.hidden=false;
    exportButton.setAttribute('aria-expanded',String(mode==='export'));
    importButton.setAttribute('aria-expanded',String(mode==='import'));
    label.textContent=mode==='export'?'JSON backup toàn bộ — sao chép nội dung':'Dán JSON backup (hoặc thống kê V1/V2/V3) từ thiết bị khác';
    policyWrap.hidden=mode!=='import';policy.value='keep';
    area.readOnly=mode==='export';
    area.placeholder=mode==='import'?'Dán dữ liệu JSON vào đây…':'';
    area.value=text;
    action.textContent=mode==='export'?'Sao chép':'Hợp nhất dữ liệu';
    fileButton.textContent=mode==='export'?'Tải file JSON':'Chọn file JSON';
    area.focus();if(mode==='export')area.select();
  };
  const hide=()=>{
    mode=null;panel.hidden=true;area.value='';input.value='';
    exportButton.setAttribute('aria-expanded','false');importButton.setAttribute('aria-expanded','false');
  };
  exportButton.onclick=()=>{
    try{
      const result=memoryExportText();
      open('export',result.text);
      message('Đã tạo full backup với '+result.count+' lượt trả lời, tiến độ Học/Thi và cài đặt.');
    }catch(error){message('Không thể export: '+error.message,true);}
  };
  importButton.onclick=()=>{open('import');message('');};
  close.onclick=()=>{const trigger=mode==='export'?exportButton:importButton;hide();trigger.focus();};
  const importText=async text=>{
    try{
      const result=memoryImportText(text,policy.value);
      hide();
      if(result.full){
        appState.language=LS.get(BACKUP_LANG_KEY)||'en';
              }
      onImported();
      message('Đã hợp nhất '+result.added+' lượt mới; '+result.existing+' lượt đã tồn tại.'+
        (result.full?' Khôi phục '+result.restored+' mục; giữ '+result.kept+' mục trên thiết bị này.':''));
    }catch(error){message('Không thể import: '+error.message,true);}
  };
  action.onclick=async()=>{
    if(mode==='import'){importText(area.value);return;}
    if(mode!=='export')return;
    const text=area.value;
    area.focus();area.select();
    // Clipboard API may be unavailable or denied on Safari/non-HTTPS hosts.
    // Keep the selectable JSON visible and never claim success on failure.
    let copied=false;
    try{
      if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);copied=true;}
      else if(typeof document.execCommand==='function')copied=document.execCommand('copy');
    }catch(error){}
    if(!panel.isConnected||mode!=='export'||area.value!==text)return;
    message(copied?'Đã sao chép JSON.':'Không thể tự động sao chép. Hãy dùng Cmd+C / Ctrl+C hoặc menu Sao chép trên thiết bị.',!copied);
  };
  fileButton.onclick=()=>{
    if(mode==='import'){input.click();return;}
    if(mode!=='export')return;
    try{
      const url=URL.createObjectURL(new Blob([area.value],{type:'application/json'}));
      const anchor=document.createElement('a');anchor.href=url;
      anchor.download='claude-backup-'+new Date().toISOString().slice(0,10)+'.json';
      document.body.append(anchor);anchor.click();anchor.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      message('Đã tạo file JSON.');
    }catch(error){message('Không thể export: '+error.message,true);}
  };
  input.onchange=async()=>{
    const file=input.files?.[0];input.value='';
    if(!file||mode!=='import')return;
    try{
      if(file.size>10*1024*1024)throw Error('File vượt quá 10 MB.');
      const text=await file.text();
      if(!panel.isConnected||mode!=='import')return;
      area.value=text;await importText(text);
    }catch(error){if(panel.isConnected&&mode==='import')message('Không thể import: '+error.message,true);}
  };
}

export { memoryDataHTML, bindMemoryData };
