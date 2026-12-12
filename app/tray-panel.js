'use strict';
const api=window.dropTray;
const rows=[...document.querySelectorAll('.zone')];
const status=document.querySelector('#status');
const original=rows.map(row=>row.querySelector('small').textContent);
function paint(state){
  status.textContent=state.header;status.title=state.header;
  document.body.classList.toggle('error',!!state.receipt?.error);
  rows.forEach((row,index)=>{
    const note=state.receipt?.target===row.dataset.target?state.receipt.text:original[index];
    row.querySelector('small').textContent=note;row.title=note;
  });
}
function failure(error){status.textContent=error.message||'投递失败';document.body.classList.add('error');}
api.onState(paint);api.state().then(paint).catch(failure);
document.querySelector('#open').addEventListener('click',()=>api.open().catch(failure));
for(const row of rows) row.addEventListener('click',()=>api.pick(row.dataset.target).catch(failure));
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();api.hide().catch(failure);}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const i=rows.indexOf(document.activeElement);rows[i===0?1:0].focus();}
});
let activeRow=null;
function highlight(row){
  if(activeRow===row)return;
  activeRow=row;
  rows.forEach(r=>r.classList.toggle('over',r===row));
}
document.addEventListener('dragenter',e=>{e.preventDefault();api.keep().catch(failure);});
document.addEventListener('dragover',e=>{
  e.preventDefault();
  const row=e.target.closest('.zone');highlight(row);
  e.dataTransfer.dropEffect=row?'copy':'none';
});
document.addEventListener('dragleave',e=>{if(!document.body.contains(e.relatedTarget))highlight(null);});
document.addEventListener('drop',e=>{
  e.preventDefault();highlight(null);
  const row=e.target.closest('.zone');if(!row)return;
  const list=e.dataTransfer.getData('text/uri-list').split(/\r?\n/).find(line=>line.trim()&&!line.startsWith('#'));
  const text=list||e.dataTransfer.getData('text/plain');
  api.drop(row.dataset.target,Array.from(e.dataTransfer.files),text).catch(failure);
});
