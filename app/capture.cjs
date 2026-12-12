'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {promisify}=require('node:util'),execFile=promisify(require('node:child_process').execFile);
const scheme='sansan-vault-public';
const collections={portrait:'人像参考库',aesthetic:'审美积累'};
const labels={...collections,'grok-portrait':'Grok Bot · 人像参考库','grok-aesthetic':'Grok Bot · 审美积累'};
const jsURL=raw=>{
  if(typeof raw!=='string'||!raw||Buffer.byteLength(raw)>8192||/[\x00-\x1f\x7f]/.test(raw))throw Error('网页地址无效。');
  const u=new URL(raw);
  if(!['http:','https:'].includes(u.protocol)||!u.hostname||u.username||u.password)throw Error('仅接受 http 或 https 网页链接。');
  return u.href;
};
function parse(raw,config,now=Date.now()){
  if(!config?.enabled)throw Error('请先在公开版的「浏览器辅助」准备投递入口。');
  if(typeof raw!=='string'||raw.length>30000)throw Error('投递链接太长。');
  const u=new URL(raw),q=u.searchParams,keys=[...q.keys()];
  if(u.protocol!==scheme+':'||u.host!=='capture'||u.username||u.password||u.hash||u.pathname||new Set(keys).size!==keys.length)throw Error('投递地址无效。');
  const dest=q.get('dest'),url=jsURL(q.get('url'));
  if(!Object.hasOwn(labels,dest)||dest.startsWith('grok-')&&!config.grok)throw Error('这个投递目标尚未启用。');
  if(keys.length===2&&keys.includes('dest')&&keys.includes('url')&&config.safari&&Object.hasOwn(collections,dest))return {dest,url,unsigned:true};
  if(keys.length!==5||!['time','nonce','sig','dest','url'].every(k=>q.has(k)))throw Error('请从已配对的扩展重新投递。');
  const time=q.get('time'),nonce=q.get('nonce'),sig=q.get('sig');
  if(!/^\d{13}$/.test(time)||Math.abs(now-Number(time))>300000||!/^[-\da-f]{36}$/.test(nonce)||!/^[\da-f]{64}$/.test(sig)||!/^[\da-f]{64}$/.test(config.key))throw Error('投递已过期，请重新右键投递。');
  const expected=crypto.createHmac('sha256',Buffer.from(config.key,'hex')).update([dest,url,time,nonce].join('\n')).digest();
  if(!crypto.timingSafeEqual(expected,Buffer.from(sig,'hex')))throw Error('扩展与当前公开版没有配对，请重新准备扩展。');
  return {dest,url,nonce};
}
function manifest(kind,version){
  const matches=['*://*.xiaohongshu.com/*',...['com','co.uk','ca','de','fr','es','it','jp','com.au'].map(t=>'*://*.pinterest.'+t+'/*')];
  const m={manifest_version:3,name:'Sansan Vault Public · 链接投递',version:version.split('-')[0],description:'右键投递所选图片或视频所属网页到本机资料库。',permissions:['contextMenus'],icons:{'16':'icon16.png','48':'icon48.png','128':'icon128.png'},content_scripts:[{matches,js:['target.js','content.js'],run_at:'document_start'}]};
  if(kind==='firefox'){m.permissions=['menus'];m.background={scripts:['target.js','pairing.js','background.js']};m.browser_specific_settings={gecko:{id:'public-capture@sansanye.studio',strict_min_version:'142.0',data_collection_permissions:{required:['none']}}};}
  else m.background={service_worker:'background.js'};
  return m;
}
function safariBookmarks(){
  const marks=Object.entries(collections).map(([dest,label])=>{
    const script="javascript:(()=>{if(!/^https?:$/.test(location.protocol))return;location.href='sansan-vault-public://capture?'+new URLSearchParams({dest:'"+dest+"',url:location.href}).toString()})()";
    return '<DT><A HREF="'+script+'">发送到'+label+'</A>';
  });
  return '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Sansan Vault Public</TITLE><H1>Sansan Vault Public</H1><DL><p>\n'+marks.join('\n')+'\n</DL><p>';
}
// Fixed native service names plus an isolated pasteboard. No general clipboard is read.
const serviceScript=`ObjC.import('AppKit');function run(argv){
 const names={'grok-portrait':'Grok Bot · 人像参考库','grok-aesthetic':'Grok Bot · 审美积累'};
 const installed=$.NSWorkspace.sharedWorkspace.URLForApplicationWithBundleIdentifier('studio.sansanye.vaultdrop');
 if(!installed||installed.isNil())return 'missing';
 if(argv.length===0)return 'available';
 const service=names[argv[0]];if(!service)return 'missing';
 const board=$.NSPasteboard.pasteboardWithUniqueName;
 try {board.setStringForType($(argv[1]),$('public.url'));return $.NSPerformService($(service),board)?'accepted':'unavailable';}
 finally {board.releaseGlobally;}
}`;
async function nativeService(...args){
  if(process.platform!=='darwin')throw Error('Grok Bot 交接需要 macOS 上已安装并配置的 Sansan Vault Drop。');
  const result=await execFile('/usr/bin/osascript',['-l','JavaScript','-e',serviceScript,...args],{timeout:20000,maxBuffer:2048});
  if(!['accepted','available'].includes(result.stdout.trim()))throw Error('没有找到可用的 Drop 系统服务，请打开已安装的 Sansan Vault Drop，并在系统设置中启用相应服务。');
}
function createCapture({app,shell,dialog,settings,update,register,library,changed,notify,window,emit}){
  const queue=[],seen=new Map();let running=false,ready=false,waiting=false,unsignedPrompt=false,lastNotice=null;
  const config=()=>settings()?.browserCapture||{};
  const base=()=>path.join(app.getPath('userData'),'Browser Assist');
  const client=()=>app.isDefaultProtocolClient(scheme);
  function state(){const c=config();return {enabled:!!c.enabled,grok:!!c.grok,safari:!!c.safari,prepared:c.prepared||[],registered:client(),last:lastNotice};}
  function receipt(ok,message,item={}){
    lastNotice={ok,message,time:Date.now(),...item};changed();emit(lastNotice);
    if(!window()?.isFocused())notify(ok?'浏览器投递':'浏览器投递失败',message);
  }
  async function prepare(kind,show=true){
    if(!['chromium','firefox','safari'].includes(kind)||kind==='safari'&&process.platform!=='darwin')throw Error('不支持这个浏览器。');
    const c=config(),dir=path.join(base(),kind);
    const key=c.key||crypto.randomBytes(32).toString('hex');
    await fs.mkdir(dir,{recursive:true,mode:0o700});
    if(kind==='safari'){await fs.writeFile(path.join(dir,'Sansan Vault 书签.html'),safariBookmarks());}
    else{
      await fs.cp(path.join(__dirname,'capture-extension'),dir,{recursive:true});
      await fs.writeFile(path.join(dir,'manifest.json'),JSON.stringify(manifest(kind,app.getVersion()),null,2));
      await fs.writeFile(path.join(dir,'pairing.js'),"'use strict';globalThis.pairing="+JSON.stringify({key,grok:!!c.grok})+';\n',{mode:0o600});
    }
    if(!client()&&app.isPackaged&&!app.setAsDefaultProtocolClient(scheme))throw Error('系统未能登记公开版链接协议，请将公开版安装到应用目录后重试。');
    update({browserCapture:{...c,enabled:true,key,safari:!!c.safari||kind==='safari',prepared:[...new Set([...(c.prepared||[]),kind])]}});
    if(show){const error=await shell.openPath(dir);if(error)throw Error(error);}
    return state();
  }
  function exclusive(fn){
    return async(...args)=>{
      if(waiting)throw Error('浏览器设置正在更新，请稍后重试。');
      waiting=true;
      try{return await fn(...args);}finally{waiting=false;}
    };
  }
  async function drain(){
    if(!ready||running)return;
    running=true;
    try{while(queue.length){
      const raw=queue.shift();
      try{
        const request=parse(raw,config());
        const {dest,url,nonce,unsigned}=request;
        for(const [n,time] of seen)if(Date.now()-time>300000)seen.delete(n);
        if(nonce&&seen.has(nonce))continue;
        if(unsigned){
          unsignedPrompt=true;
          let result;
          try {result=await dialog.showMessageBox({type:'question',title:'Safari 链接投递',message:'将网页链接存入'+labels[dest]+'？',detail:url,buttons:['取消','存入图库'],defaultId:1,cancelId:0});}finally{unsignedPrompt=false;}
          if(result.response!==1||!config().enabled||!config().safari)continue;
        }
        if(dest.startsWith('grok-')){
          await nativeService(dest,url);receipt(true,'链接已交给 '+labels[dest]+' 的 Drop 系统服务；后续送达请看 Drop 投递记录。');
        }else{
          const db=library();const r=db.link(dest,url);
          receipt(true,labels[dest]+(r.duplicate?'已有相同链接。':'已保存网页链接。'),{id:r.id,collection:dest});
        }
        if(nonce)seen.set(nonce,Date.now());
      }catch(e){receipt(false,e.message||'链接投递失败。');}
    }}finally{running=false;}
  }
  function accept(raw){if(typeof raw!=='string'||!raw.startsWith(scheme+':'))return false;if(queue.length<12&&!(unsignedPrompt&&!raw.includes('sig='))&&!queue.includes(raw))queue.push(raw);void drain();return true;}
  function wire(){
    register('capture-prepare',exclusive(kind=>prepare(kind)));
    register('capture-path',kind=>{
      if(!['safari','chromium','firefox'].includes(kind)||!config().prepared?.includes(kind))throw Error('请先准备对应的浏览器文件。');
      const dir=path.join(base(),kind);
      require('electron').clipboard.writeText(kind==='firefox'?path.join(dir,'manifest.json'):dir);
    });
    register('capture-grok',exclusive(async enabled=>{
      if(typeof enabled!=='boolean')throw Error('设置无效。');
      if(enabled)await nativeService();
      const old=config();update({browserCapture:{...old,grok:enabled}});
      for(const kind of old.prepared||[])if(kind!=='safari')await prepare(kind,false);
      return state();
    }));
    register('capture-disable',exclusive(()=>{
      update({browserCapture:{enabled:false}});queue.length=0;seen.clear();lastNotice=null;changed();return state();
    }));
    ready=true;void drain();
  }
  return {accept,state,wire};
}
module.exports={createCapture,parse,manifest,scheme,safariBookmarks};
