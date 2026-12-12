'use strict';
const {ipcRenderer}=require('electron');
window.addEventListener('DOMContentLoaded',()=>{
 const target=document.querySelector('button');
 let job;
 ipcRenderer.on('delivery:status',(_,item)=>{
   job=item.id;
   target.dataset.status=item.status;
   target.querySelector('b').textContent=item.collection+' · '+({running:'处理中',done:'处理完成',failed:'处理失败'})[item.status];
   target.querySelector('small').textContent=item.detail||(item.status==='done'?'已写入对话，点击查看':'点击查看原因或重试');
 });
 target.addEventListener('click',()=>{if(job)ipcRenderer.send('delivery:open',job);});
});
