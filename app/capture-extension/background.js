'use strict';
if(typeof importScripts==='function')importScripts('target.js','pairing.js');
const api=globalThis.browser||chrome;
const menus=api.menus||api.contextMenus;
const labels={portrait:'公开版 · 人像参考库',aesthetic:'公开版 · 审美积累','grok-portrait':'Grok Bot · 人像参考库','grok-aesthetic':'Grok Bot · 审美积累'};
const destinations=Object.keys(labels).filter(d=>!d.startsWith('grok-')||pairing.grok);
api.runtime.onInstalled.addListener(async()=>{
  await menus.removeAll();
  for(const dest of destinations)menus.create({id:dest,title:labels[dest],contexts:['image','video','link','page'],documentUrlPatterns:['http://*/*','https://*/*']});
});
let transferTab;
menus.onClicked.addListener(async(info,tab)=>{
  const dest=info.menuItemId;if(!destinations.includes(dest))return;
  const page=info.frameUrl||info.pageUrl;
  let picked=captureTarget.resolve(page,info.linkUrl);
  if(captureTarget.site(page)&&tab?.id!==undefined){
    try{
      const latest=await api.tabs.sendMessage(tab.id,{action:'selected-reference'},{frameId:info.frameId??0});
      if(latest?.page===page)picked=captureTarget.item(latest.url,captureTarget.site(page));
    }catch{/* A page opened before installation can still supply its native link. */}
  }
  const params=new URLSearchParams({dest,request:crypto.randomUUID()});
  if(picked)params.set('url',picked);
  const target=api.runtime.getURL('transfer.html'),url=target+'#'+params.toString();
  if(transferTab!==undefined){
    try {
      const previous=await api.tabs.get(transferTab);
      if(previous.url?.split('#')[0]===target){
        await api.tabs.update(transferTab,{url,active:true});
        return;
      }
    }catch{/* The user closed the transfer page. */}
  }
  const opened=await api.tabs.create({url});transferTab=opened.id;
});
