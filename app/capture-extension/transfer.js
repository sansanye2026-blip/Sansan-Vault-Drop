'use strict';
window.addEventListener('hashchange',()=>location.reload());
(async()=>{
  const params=new URLSearchParams(location.hash.slice(1));
  const dest=params.get('dest'),url=captureTarget.webUrl(params.get('url'));
  const labels={portrait:'人像参考库',aesthetic:'审美积累','grok-portrait':'Grok Bot · 人像参考库','grok-aesthetic':'Grok Bot · 审美积累'};
  const status=document.getElementById('status'),button=document.getElementById('open');
  if(!Object.hasOwn(labels,dest)||dest.startsWith('grok-')&&!pairing.grok||!url){status.textContent='没有识别到这张卡片所属的笔记或 Pin。请先打开详情，再右键投递。';return;}
  document.getElementById('title').textContent='发送至'+labels[dest];
  document.getElementById('address').textContent=url;
  const raw=Uint8Array.from(pairing.key.match(/../g),v=>parseInt(v,16));
  const key=await crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign']);
  async function makeHref(){
    const time=String(Date.now()),nonce=crypto.randomUUID();
    const bytes=new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode([dest,url,time,nonce].join('\n'))));
    const sig=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
    return 'sansan-vault-public://capture?'+new URLSearchParams({dest,url,time,nonce,sig}).toString();
  }
  button.href=await makeHref();button.hidden=false;
  status.textContent='浏览器会询问是否打开公开版。若没有弹出，请点击下方按钮。入库结果以 Vault 的回执为准。';
  button.click();
  // A stalled browser launch can be retried without reusing an expired signature.
  const renew=setInterval(async()=>{button.href=await makeHref();},60000);
  window.addEventListener('pagehide',()=>clearInterval(renew),{once:true});
})().catch(()=>{document.getElementById('status').textContent='链接投递准备失败，请在公开版中重新准备扩展。';});
