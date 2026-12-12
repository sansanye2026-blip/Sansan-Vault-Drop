'use strict';
(()=>{
  if(globalThis.__sansanPublicCapture)return;
  globalThis.__sansanPublicCapture=true;
  const api=globalThis.browser||chrome;
  let last=null;
  window.addEventListener('contextmenu',event=>{
    if(!event.isTrusted)return;
    const element=event.composedPath().find(node=>node?.nodeType===1);
    const platform=captureTarget.site(location.href);
    const anchor=element?.closest('a[href]'),link=anchor?.href;
    const selector=platform==='xhs'?'section.note-item,[data-note-id],.note-item':'[data-test-id="pin"],[data-test-id="pinWrapper"]';
    const card=element?.closest(selector);
    let url=captureTarget.resolve(location.href,link);
    if(card){
      const own=[...card.querySelectorAll('a[href]')].filter(a=>a.closest(selector)===card);
      const cover=own.find(a=>a.matches('.cover'))?.href;
      const author=anchor&&!captureTarget.item(link,platform)&&anchor.matches('.author,[rel=author]');
      url=author?'':captureTarget.cardLink(platform,link,own.map(a=>a.href),card.getAttribute('data-note-id')||'',cover);
    }
    last={url,time:Date.now(),page:location.href};
    // The site replaces its own menu. Let the browser show its extension menu
    // when a supported note is actually under the pointer.
    if(platform==='xhs'&&url)event.stopImmediatePropagation();
  },true);
  api.runtime.onMessage.addListener((message,_sender,reply)=>{
    if(message?.action!=='selected-reference')return;
    reply(last&&last.page===location.href&&Date.now()-last.time<90000?last:null);
  });
})();
