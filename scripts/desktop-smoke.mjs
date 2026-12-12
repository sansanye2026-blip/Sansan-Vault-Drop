import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const exe=path.resolve(process.argv[2]||'');
if(!process.argv[2])throw Error('请指定已打包的应用可执行文件');
const dir=await fs.mkdtemp(path.join(os.tmpdir(),'vault-desktop-'));
const profile=path.join(dir,'profile');
const child=spawn(exe,['--user-data-dir='+profile,'--library-home='+path.join(dir,'libraries'),'--remote-debugging-port=0'],{stdio:['ignore','ignore','inherit']});
const closed=new Promise((resolve,reject)=>{child.on('close',resolve);child.on('error',reject);});let done=false;closed.then(()=>done=true,()=>done=true);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){const start=Date.now();let error;while(Date.now()-start<30000){if(done)throw Error('应用提前退出');try{const result=await fn();if(result)return result;}catch(e){error=e;}await sleep(180);}throw error||Error('未等到预期界面状态');}
let socket;
try{
  const port=await until(async()=>(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);
  const site='http://127.0.0.1:'+port;
  const tab=await until(async()=>(await (await fetch(site+'/json/list')).json()).find(t=>t.type==='page'));
  socket=new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok,no)=>{socket.onopen=ok;socket.onerror=no;});
  const waiters=new Map();let id=0;
  socket.onmessage=e=>{const m=JSON.parse(e.data);waiters.get(m.id)?.(m);waiters.delete(m.id);};
  async function evaluate(expression){
    const packet=new Promise(resolve=>waiters.set(++id,resolve));
    socket.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression,awaitPromise:true,returnByValue:true}}));
    const m=await packet;if(m.error||m.result.exceptionDetails)throw Error(m.error?.message||m.result.exceptionDetails.text);
    return m.result.result.value;
  }
  async function clickSelector(selector) {
    const query = 'document.querySelector('+JSON.stringify(selector)+')';
    await until(()=>evaluate(query+' && !'+query+'.disabled'));
    await evaluate(query+'.click()');
  }
  const click = action => clickSelector('[data-action="'+action+'"]');
  await click('next');
  await click('finish');
  await click('examples');
  await until(()=>evaluate("document.querySelector('.tile img')?.naturalWidth>0"));
  const snapshot=await evaluate('vault.state()');
  const count=snapshot.assets.length;
  assert.ok(count>=2);assert.equal(snapshot.profiles.length,0);assert.ok(snapshot.root.startsWith(dir));assert.equal(snapshot.access.pro,false);
  const second = '.vg-grid .tile:nth-child(2) [data-gallery="inspect"]';
  const selected = await evaluate('document.querySelector('+JSON.stringify(second)+').dataset.value');
  await clickSelector(second);
  await until(()=>evaluate("document.querySelector('section.vg-inspector')?.dataset.inspected==="+JSON.stringify(selected)+" && document.querySelector('.vg-preview img')?.naturalWidth>0"));
  await clickSelector('[data-gallery="preview"]');
  await until(()=>evaluate("document.querySelector('dialog[open] .vg-lightbox img')?.naturalWidth>0"));
  await click('close');
  await clickSelector('[data-gallery="section"][data-value="docs"]');
  await until(()=>evaluate("Boolean(document.querySelector('[data-gallery=tab][data-value=网页链接]')) && !document.querySelector('.vg-grid')"));
  await clickSelector('[data-gallery="section"][data-value="media"]');
  await clickSelector('[data-gallery="view"]');
  await until(()=>evaluate("document.querySelectorAll('.vg-list .tile').length==="+count));
  await click('pick-mode');
  await click('select-all');
  await click('trash-selected');
  await click('confirm');
  await until(()=>evaluate('(async()=>(await vault.state()).assets.filter(x=>x.deleted).length==='+count+')()'));
  await clickSelector('[data-action="page"][data-value="settings"]');
  await clickSelector('[data-action="page"][data-value="trash"]');
  await click('restore');
  await until(()=>evaluate('(async()=>(await vault.state()).assets.filter(x=>x.deleted).length==='+String(count-1)+')()'));
  console.log('桌面验收通过，包括首次建库、示例导入、固定侧栏详情、独立大图、资料筛选、网格和列表、多选删除及从回收站恢复。');
}finally{
  socket?.close();if(!done)child.kill();await closed;
  await fs.rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}
