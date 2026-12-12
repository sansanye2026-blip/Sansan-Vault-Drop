'use strict';
const api=window.vault, root=document.querySelector('#root'), modal=document.querySelector('#modal');
let S, page='gallery', col='portrait', filter='全部', search='', selection=new Set(), picking=false, focusAsset=null, step=1,setupMode='new',folder='',afterSetup='local',busy=false;
let sending=false, chatSource='', chatText='',toastTimer,refreshSerial=0,confirmAction=null,dialogSeq=0;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn=(action,label,cls='',value='')=>'<button class="'+cls+'" data-action="'+action+'" data-value="'+esc(value)+'">'+label+'</button>';
const field=(label,control,hint='')=>'<label class="field">'+label+control+(hint?'<small>'+hint+'</small>':'')+'</label>';
const pic=id=>'vault-media://asset/'+encodeURIComponent(id);
const statusNames={queued:'排队中',running:'处理中',failed:'失败',done:'已完成',cancelled:'已取消',interrupted:'已中断'};
const when=ms=>new Date(ms).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
document.body.classList.toggle('platform-mac',api.platform==='darwin');
const brand='<div class="brand"><span class="drop-symbol" aria-hidden="true"></span><div><b>Sansan Vault Drop</b><small>本APP由SansanYe制作</small></div></div>';
let railClosed=false;
let navSerial=0, composing=false;
function toast(text){const el=document.querySelector('#notice');el.textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.textContent='',4600);}
function errorMsg(e){if(modal.open&&modal.querySelector('.err'))modal.querySelector('.err').textContent=e.message;else toast(e.message||String(e));}
function openDialog(title,body){dialogSeq++;modal.innerHTML='<div class="bar dialoghead"><h2 id="dialog-title">'+esc(title)+'</h2>'+btn('close','关闭','quiet')+'</div>'+body+'<div class="err" role="alert"></div>';if(!modal.open)modal.showModal();}
function closeDialog(){dialogSeq++;if(modal.open)modal.close();confirmAction=null;}
function confirmDo(title,msg,fn){openDialog(title,'<p>'+esc(msg)+'</p><div class="actions section">'+btn('close','返回')+btn('confirm',title,'primary')+'</div>');confirmAction=fn;}
function current(){return S?.profiles.find(x=>x.id===S.active);}
function rows(){return S.assets.filter(a=>a.collection===col&&!a.deleted);}
async function sync(){
 const serial=++refreshSerial;try{const next=await api.state();if(serial!==refreshSerial)return;const previous=S;S=next;if(!composing)render();
 if(previous?.root===S.root&&S.root){const finished=S.jobs.find(j=>['failed','done'].includes(j.status)&&previous.jobs.some(old=>old.id===j.id&&['queued','running'].includes(old.status)));if(finished&&page!=='jobs'&&page!=='chat')toast(finished.status==='failed'?'整理失败，可在投递记录查看原因。':'处理完成，结果已写入对应资料库的对话。');}}catch(e){errorMsg(e);}
}
function matched(){return VaultGallery.matched();}
function jobActions(j){return ['failed','interrupted','cancelled'].includes(j.status)?btn('retry','重试','',''+j.id):['running','queued'].includes(j.status)?btn('cancel','取消','',''+j.id):'';}
function render(){
 if(!S)return;
 if(!S.root){root.innerHTML=flowWelcome();progressState(S);return;}
 const active=document.activeElement,focused=active?.id||'';
 const saveInput=['chat-text','search'].includes(focused);
 const cursor=saveInput?[active.selectionStart,active.selectionEnd]:null;
 const oldMain=root.querySelector('main'),scroll=oldMain?.dataset.page===page?oldMain.scrollTop:0;
 const railTop=root.querySelector('.rail-scroll')?.scrollTop||0;
 VaultGallery.beforeRender();
 const flowView=captureFlowView();
 const pages={gallery:VaultGallery.view,chat:flowChat,jobs,providers:flowProviders,settings,license,studio:studioPage,browser:browserAssistView,trash:trashPage};
 root.innerHTML=frame(pages[page]());
 root.querySelector('main').scrollTop=scroll;root.querySelector('.rail-scroll').scrollTop=railTop;
 VaultGallery.afterRender();restoreFlowView(flowView);progressState(S);
 if(saveInput){const next=document.getElementById(focused);if(next){next.focus({preventScroll:true});next.setSelectionRange(...cursor);}}
}
function assetDialog(id){
 const a=S.assets.find(x=>x.id===id);if(!a){toast('素材已移除。');return;}
 focusAsset=id;const img=a.mime.startsWith('image/'),vid=a.mime.startsWith('video/');
 const parent=S.assets.find(x=>x.id===a.parent);
 openDialog(a.title,(img||vid?'<div class="preview">'+(img?'<img src="'+pic(id)+'" alt="'+esc(a.title)+'">':'<video controls src="'+pic(id)+'"></video>')+'</div>':'')+
 field('素材标题','<input id="edit-title" value="'+esc(a.title)+'">')+field('用途分类','<input id="edit-cat" list="cats" value="'+esc(a.category)+'"><datalist id="cats">'+S.categories[a.collection].map(c=>'<option>'+esc(c)+'</option>').join('')+'</datalist>')+
 field('标签','<input id="edit-tags" value="'+esc(a.tags.join('，'))+'" placeholder="以逗号分隔">')+field('说明','<textarea id="edit-note">'+esc(a.note)+'</textarea>')+
 '<div class="actions">'+(a.deleted?btn('restore','恢复素材','primary',id):btn('save-asset','保存修改','primary')+(img?btn('ai-one','AI 整理')+btn('discuss','对话追问')+btn('trim','去白边'):'')+
 (a.mime==='text/uri-list'?btn('open-link','打开原链接','',id):btn('reveal','显示原文件','',id))+(parent?btn('compare','对照原图'):'')+btn('trash-one','移到回收站','quiet danger'))+'</div>');
}
function profileDialog(id,kind){flowProfileDialog(id,kind);}
function showPrompt(title,label,action,multi=false){openDialog(title,field(label,multi?'<textarea id="input-value"></textarea>':'<input id="input-value">')+btn(action,'确定','primary'));modal.querySelector('#input-value').focus();}
function imported(r){if(r)toast('新增 '+r.added+' 项，跳过重复 '+r.duplicates+' 项'+(r.errors.length?'。失败 '+r.errors.length+' 项：'+r.errors.slice(0,2).join('；'):''));}
async function switchPage(dest){
 const visit=++navSerial,library=S.root,target=col;
 const thread=flowThreadId(library,target),revision=flowDraftVersion(library,target,thread);
 page=dest;selection.clear();picking=false;
 if(dest==='chat')chatText='';
 render();document.querySelector('main')?.scrollTo(0,0);
 if(dest==='chat'){
   const draft=await api['draft-read'](target,thread);
   if(navSerial===visit&&S.root===library&&col===target&&flowThreadId(library,target)===thread&&flowDraftVersion(library,target,thread)===revision){chatText=draft;render();}
 }
}
async function act(a,v,e){
 if(a==='quit'){await api.quit();return;}
 if(a==='study-more'){studyLimit+=96;render();return;}
 if(a==='toggle-rail'){
   railClosed=!railClosed;
   try{localStorage.setItem('vault.sidebar.closed',railClosed);}catch{}
   render();root.querySelector('[data-action="toggle-rail"]')?.focus({preventScroll:true});return;
 }
 if(a==='paste'){const target=col;const res=await api.paste(target);await sync();if(page==='gallery'&&col===target&&res.ids[0])VaultGallery.revealItem(res.ids[0]);imported(res);return;}
 if(a==='dock'){await api['show-dock'](!S.showDock);return;}
 if(a==='open-job-chat'){
   const j=S.jobs.find(job=>job.id===v);if(!j){toast('未找到这条记录。');return;}
   col=j.collection;
   const thread=j.threadId||'',key=flowContext(S.root,col,thread);
   flowSetSetting('vault:active-thread:'+S.root+'\n'+col,thread);
   const index=S.jobs.filter(job=>job.collection===col&&(job.threadId||'')===thread).findIndex(job=>job.id===v);
   flowHistoryLimits.set(key,Math.max(index+1,flowHistoryLimits.get(key)||flowHistoryPage));
   chatSource=flowSavedSource(S.root,col);
   await switchPage('chat');
   const turn=document.querySelector('[data-turn="'+CSS.escape(v)+'"]');
   turn?.scrollIntoView({block:'center'});
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)turn?.animate([{opacity:.72},{opacity:1}],{duration:300});
   return;
 }
 if(a==='studio-target'){studyLimit=96;col=v;studyIds.clear();render();return;}
 if(a==='study-pick'){if(studyIds.has(v))studyIds.delete(v);else if(studyIds.size<12)studyIds.add(v);else toast('每次最多选择 12 项。');render();return;}
 if(a==='study'||a==='digest'){
   if(!current()){await switchPage('providers');return;}
   let ids=[...studyIds].filter(id=>rows().some(r=>r.id===id));
   if(a==='study'){
     if(ids.length>1&&!S.access.pro){await switchPage('license');return;}
     await api.study(col,ids,studyPrompt);
   }else{
     const catalog=rows().slice(0,30).map(r=>({标题:r.title,分类:r.category,标签:r.tags,备注:r.note.slice(0,90)}));
     if(!catalog.length){toast('请先向本库导入素材。');return;}
     await api.chat(col,null,'根据这些近期素材的已存标题、分类和备注，归纳反复出现的风格与可复用方向。指出资料不足的部分。\n'+JSON.stringify(catalog).slice(0,5400));
   }
   flowSetSetting('vault:active-thread:'+S.root+'\n'+col,'');chatSource='';await switchPage('chat');return;
 }
 if(a==='sync-library'){await sync();toast('已检查当前图库。');return;}
 if(await handleFlowAction(a,v,e))return;
 if(a==='journal-filter'){journalFilter=v;journalLimit=80;render();return;}
 if(a==='journal-more'){journalLimit+=80;render();return;}
 if(a==='show-root'){await api['show-root']();return;}
 if(a==='locate'){
   const found=S.assets.find(x=>x.id===v&&!x.deleted);
   if(!found){toast('素材已移入回收站。');return;}
   col=found.collection;VaultGallery.reset();await switchPage('gallery');VaultGallery.revealItem(found.id);return;
 }

 if(a==='close'){closeDialog();return;}
 if(a==='confirm'){const run=confirmAction;closeDialog();await run?.();return;}
 if(a==='choose-new'||a==='choose-open'){const mode=a==='choose-new'?'new':'open';const f=await api['choose-library'](mode);if(f){setupMode=mode;folder=f;render();}return;}
 if(a==='next'||a==='back'){step=a==='next'?2:1;render();return;}
 if(a.startsWith('setup-')){afterSetup=a.slice(6);render();return;}
 if(a==='page'){if(v==='studio'){studyIds.clear();for(const id of selection)if(studyIds.size<12&&rows().some(a=>a.id===id&&a.mime.startsWith('image/')))studyIds.add(id);}await switchPage(v);return;}
 if(a==='collection'||a==='chat-col'){VaultGallery.reset();col=v;search='';filter='全部';chatSource='';await switchPage(a==='collection'?'gallery':'chat');return;}
 if(a==='filter'){filter=v;selection.clear();render();return;}
 if(a==='pick-mode'){picking=!picking;selection.clear();render();return;}
 if(a==='select-all'){selection=new Set(matched().map(x=>x.id));render();return;}
 if(a==='pick'||a==='examples'){imported(await api[a==='pick'?'pick':'example'](col));return;}
 if(a==='new-link'){showPrompt('收藏链接','网页或视频链接','save-link');return;}
 if(a==='save-link'){const target=col;const r=await api.link(target,modal.querySelector('input').value);closeDialog();await sync();if(page==='gallery'&&col===target)VaultGallery.revealItem(r.id);toast(r.duplicate?'这条链接已经在库中。':'链接已归档。');return;}
 if(a==='asset'){assetDialog(v);return;}
 if(a==='save-asset'){const val=id=>modal.querySelector('#'+id).value;await api.edit(focusAsset,{title:val('edit-title'),category:val('edit-cat'),tags:val('edit-tags').split(/[,，、]/),note:val('edit-note')});closeDialog();toast('素材信息已保存。');return;}
 if(a==='discuss'){col=S.assets.find(x=>x.id===focusAsset).collection;chatSource=focusAsset;flowRememberSource(S.root,col,chatSource);closeDialog();await switchPage('chat');document.querySelector('#chat-text')?.focus();return;}
 if(a==='ai-one'||a==='batch'){
   if(!current()){closeDialog();await switchPage('providers');toast('先添加一个视觉模型连接。');return;}
   if(a==='batch'&&!selection.size)throw Error('请先选择图片。');
   const ids=a==='batch'?[...selection]:[focusAsset];if(ids.length>1&&!S.access.pro){await switchPage('license');return;}
   const target=S.assets.find(x=>x.id===ids[0]).collection;
   await api.analyze(target,ids);closeDialog();
   col=target;flowSetSetting('vault:active-thread:'+S.root+'\n'+target,'');
   chatSource=flowSavedSource(S.root,col);flowJumpToLatest=true;
   await switchPage('chat');return;
 }
 if(a==='trash-one'||a==='trash-selected'){const ids=a==='trash-one'?[focusAsset]:[...selection];if(!ids.length)throw Error('请先选择素材。');confirmDo('移到回收站','这 '+ids.length+' 项可随时在回收站恢复。',async()=>{await api.trash(ids,false);selection.clear();picking=false;await sync();toast('已移到回收站。');});return;}
 if(a==='restore'){await api.trash([v],true);closeDialog();toast('素材已恢复。');return;}
 if(a==='reveal'||a==='open-link'||a==='docs'){await api[a](v);return;}
 if(a==='trim'){const asset=S.assets.find(a=>a.id===focusAsset);closeDialog();await mediaTool('trim',asset);return;}
 if(a==='compare'){const child=S.assets.find(x=>x.id===focusAsset);openDialog('原图与处理版','<div class="compare">'+[[child.parent,'原图'],[child.id,'处理版']].map(([id,title])=>'<figure><img src="'+pic(id)+'" alt="'+title+'"><figcaption>'+title+'</figcaption></figure>').join('')+'</div>');return;}
 if(a==='switch-library'){if(await api['switch-library']()){VaultGallery.reset();journalFilter='全部';search='';filter='全部';chatSource='';chatText='';await switchPage('gallery');await sync();}return;}
 if(a==='backup'){const dir=await api.backup();if(dir)toast('完整备份已保存到 '+dir);return;}
 if(a==='new-profile'||a==='profile'){profileDialog(v);return;}
 if(a==='select-profile'){await api.select(v);toast(v?'已切换 AI 连接。':'已切换为本机整理。');return;}
 if(a==='rm-profile'){confirmDo('移除连接','本机保存的此连接及密钥会被移除，素材与历史结果会保留。',()=>api.disconnect(v));return;}
 if(a==='auto'){if(!S.access.pro){await switchPage('license');return;}await api.automatic(!S.automatic);return;}
 if(a==='retry'||a==='cancel'){await api.job(v,a);return;}
 if(a==='send'){await switchPage('providers');return;}
 if(a==='trial'){await api.trial();toast('Pro 试用已开始，到期自动回到基础版。');return;}
 if(a==='license-code'){showPrompt('激活本机 Pro','粘贴授权码','redeem',true);return;}
 if(a==='redeem'){await api.activate(modal.querySelector('textarea').value);closeDialog();toast('授权已生效。');return;}
 if(a==='copy-device'){await api['copy-device']();toast('设备码已复制。');}
}
document.addEventListener('keydown',event=>{
 if(event.key.toLowerCase()==='s'&&(event.metaKey||event.ctrlKey)&&event.altKey&&S?.root&&!document.querySelector('dialog[open]')){
   event.preventDefault();act('toggle-rail').catch(errorMsg);
 }
});
document.addEventListener('click',e=>{const el=e.target.closest('[data-action]');if(el)act(el.dataset.action,el.dataset.value,el).catch(errorMsg);});
function updateSearch(input){
 search=input.value;const ids=new Set(matched().map(a=>a.id));selection=new Set([...selection].filter(id=>ids.has(id)));render();
}
document.addEventListener('compositionstart',e=>{if(['search','chat-text'].includes(e.target.id))composing=true;});
document.addEventListener('compositionend',e=>{composing=false;if(e.target.id==='search')updateSearch(e.target);});
document.addEventListener('input',e=>{
 if(e.target.id==='study-prompt')studyPrompt=e.target.value;
 if(e.target.id==='search'&&!composing&&!e.isComposing)updateSearch(e.target);
 if(e.target.id==='chat-text'){chatText=e.target.value;api.draft(col,chatText,flowThreadId(S.root,col)).catch(errorMsg);}
});
document.addEventListener('change',e=>{if(e.target.dataset.pick){const id=e.target.dataset.pick;if(e.target.checked)selection.add(id);else selection.delete(id);render();}
 if(e.target.id==='tray-target')api['tray-target'](e.target.value).catch(errorMsg);
 if(e.target.id==='provider-kind')profileDialog(e.target.dataset.id,e.target.value);
 if(e.target.id==='chat-image')chatSource=e.target.value;});
document.addEventListener('keydown',e=>{if(e.target.id==='chat-text'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();if(!e.repeat)act('send').catch(errorMsg);}});
document.addEventListener('dragover',e=>{e.preventDefault();document.querySelector('.dropzone')?.classList.add('drag');});
document.addEventListener('dragleave',()=>document.querySelector('.dropzone')?.classList.remove('drag'));
document.addEventListener('drop',async e=>{
 e.preventDefault();document.querySelector('.dropzone')?.classList.remove('drag');
 if(page!=='gallery'||!S?.root||modal.open||!e.target.closest('.gallery-workspace'))return;
 const target=col,library=S.root;
 try{
   const files=Array.from(e.dataTransfer.files);
   if(files.length){
     const result=await api.drop(files,target);imported(result);
     if(result.ids?.length===1 && S.root===library && col===target && page==='gallery'){await sync();VaultGallery.revealItem(result.ids[0]);}
   }else{
     const value=(e.dataTransfer.getData('text/uri-list').split(/\r?\n/).find(v=>v&&!v.startsWith('#'))||e.dataTransfer.getData('text/plain')).trim();
     if(!/^https?:\/\//i.test(value))return;
     const result=await api.link(target,value);await sync();
     if(page==='gallery'&&S.root===library&&col===target)VaultGallery.revealItem(result.id);
     toast(result.duplicate?'已定位库中相同的链接。':'链接已归档。');
   }
 }catch(err){errorMsg(err);}
});
api.onChange(()=>{void sync();});api.onCollection(c=>{if(S?.root)act('collection',c).catch(errorMsg);});void sync();

api.onJob(async id=>{
 try{
   await sync();
   if(!S?.root){await sync();if(!S?.root)return;}
   closeDialog();await act('open-job-chat',id);
 }catch(error){errorMsg(error);}
});
