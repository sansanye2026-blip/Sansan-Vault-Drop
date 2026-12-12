'use strict';

const glyphs={
 globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4.5" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/>',
 folder:'<path d="M3 8V6a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v2M3 8v10a2 2 0 0 0 2 2h12.5a2 2 0 0 0 1.9-1.5l2-7.5H7a2 2 0 0 0-1.9 1.4L3 19"/>',
 portrait:'<rect x="2.5" y="4" width="19" height="16" rx="3"/><g fill="currentColor" stroke="none"><circle cx="12" cy="10" r="3.1"/><path d="M5.8 19.4c.2-7.3 12.2-7.3 12.4 0Z"/></g>',
 aesthetic:'<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',
 jobs:'<path d="M3 12 6 5h12l3 7v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6Zm0 0h5l2 3h4l2-3h5"/>',
 chat:'<path d="M7 15H6l-3.2 3.5V15A2.5 2.5 0 0 1 1 12.6V6a3 3 0 0 1 3-3h11a3 3 0 0 1 3 3v1"/><path d="M11 8h9a2.5 2.5 0 0 1 2.5 2.5v6a2.5 2.5 0 0 1-2.5 2.4v3l-3.8-3.1H11a2.5 2.5 0 0 1-2.5-2.5v-5.8A2.5 2.5 0 0 1 11 8Z"/><path d="M12 12h7m-7 3h4"/>',
 trash:'<path d="M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14M10 10v6m4-6v6"/>',
 providers:'<path d="m10 8 3-3a4.2 4.2 0 0 1 6 6l-3 3m-2 2-3 3a4.2 4.2 0 0 1-6-6l3-3m1 5 6-6"/>',
 settings:'<path d="m9.9 2-.6 2.4-1.7.8-2.2-1.1-2.5 2.7L4 9l-.6 1.5-2.1.6v3.1l2.4.7.7 1.5-.9 2.1 2.5 2.3 2.1-1 1.6.6.6 2h3.4l.6-2 1.7-.7 2.2.9 2.4-2.5-1-2.2.6-1.5 2.3-.7v-3.3l-2.4-.6-.8-1.6 1-2-2.5-2.5-2.1 1-1.8-.7-.7-2Z"/><circle cx="12" cy="12" r="3.4"/>',
 license:'<path d="m12 3 8 3v6c0 4-3 7-8 9-5-2-8-5-8-9V6Z"/><path d="m8 12 3 3 5-6"/>',
 arrow:'<path d="m9 5 7 7-7 7"/>',external:'<path d="M6 18 18 6M8 6h10v10"/>',
 local:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
 image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.4"/><path d="m3 16 5-4 4 4 4-7 5 6"/>',
 file:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>',
 spark:'<path fill="currentColor" stroke="none" d="M14 4c1.4 7.5 1.8 8 9.5 9.5C16 15 15.4 15.5 14 23c-1.5-7.5-2-8-9.5-9.5C12 12 12.5 11.5 14 4ZM5 2c.8 3.5 1.1 3.7 4.5 4.5C6 7.2 5.8 7.6 5 11 4.3 7.6 4 7.3.5 6.5 4 5.7 4.2 5.5 5 2ZM10 0l.7 2 2 .7-2 .7L10 5.6l-.6-2.2-2.2-.7L9.4 2Z"/>',
 backup:'<path d="M3 8v11h18V8M2 4h20v4H2zM9 12h6"/>',
 check:'<path d="m5 12 4 4L19 6"/>', alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3v.1"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',restore:'<path d="M3 5v6h6M4 10a8 8 0 1 1 1.5 7M12 7v5l3 2"/>',
 sort:'<path d="M4 6h16M4 12h12M4 18h7"/>'
};
function icon(name,size=18){
 return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(glyphs[name]||glyphs.file)+'</svg>';
}
const pageNames={chat:'素材对话',jobs:'投递记录',trash:'回收站',providers:'AI 连接',settings:'图库设置',license:'版本与授权'};
let journalFilter='全部', journalLimit=80;
function shellGlyph(name,size=16){return icon(name,size);}
function navItem(action,label,symbol,isActive,value){
 return '<button type="button" class="nav-item'+(isActive?' active':'')+'" data-action="'+action+'" data-value="'+esc(value)+'" '+(isActive?'aria-current="page"':'')+'>'+icon(symbol,16)+'<span>'+esc(label)+'</span>'+(action==='page'&&value==='settings'?'<small class="beta-badge">内测版</small>':'')+'</button>';
}
function frame(content){
 const nav=(id,label,symbol=id)=>navItem('page',label,symbol,page===id,id);
 const conversation=(id,label)=>navItem('chat-col',label,'chat',page==='chat'&&col===id,id);
 const names={...pageNames,browser:'浏览器辅助',settings:'设置',studio:'工作台'};
 const title=page==='gallery'?VaultGallery.heading():names[page];
 const section=page==='gallery'?VaultGallery.subtitle():'';
 const showHeader=page!=='chat';
 let controller='';
 if(page==='gallery')controller=VaultGallery.toolbar();
 if(page==='jobs'||page==='studio'){
   controller='<div class="head-actions">'+VaultGallery.providerMenu()+
     (page==='jobs'?btn('sync-library',icon('restore',14)+'刷新','connection'):'')+'</div>';
 }
 if(page==='settings')controller=btn('quit','退出应用','connection');
 if(['trash','providers','license'].includes(page))controller=btn('page','返回设置','connection','settings');
 return '<div class="layout'+(railClosed?' rail-closed':'')+'"><aside class="rail" aria-label="资料库导航" '+(railClosed?'hidden':'')+'>'+brand+'<div class="rail-scroll"><nav class="library-nav" aria-label="资料库">'+nav('jobs','投递记录')+
 navItem('collection','人像参考库','portrait',page==='gallery'&&col==='portrait','portrait')+navItem('collection','审美积累','aesthetic',page==='gallery'&&col==='aesthetic','aesthetic')+'</nav><div class="rail-divider"></div><h2 class="navlabel">'+esc(current()?.kind==='agy'?'Antigravity':'AI 对话')+'</h2><nav aria-label="双库对话">'+conversation('portrait','人像参考 · 对话')+conversation('aesthetic','审美积累 · 对话')+'</nav><div class="rail-divider"></div>'+
 (page==='gallery'?VaultGallery.sidebar():'')+'</div><div class="rail-bottom"><nav aria-label="工具">'+nav('studio','工作台','spark')+nav('browser','浏览器辅助','globe')+nav('settings','设置')+'</nav></div></aside>'+
 '<main class="canvas page-'+page+'" data-page="'+page+'" aria-labelledby="page-title">'+
 (showHeader?'<header class="workspace-head">'+(railClosed?btn('toggle-rail','展开侧栏','connection'):'')+'<div class="workspace-heading"><h1 id="page-title">'+esc(title)+'</h1>'+(section?'<p>'+esc(section)+'</p>':'')+'</div>'+controller+'</header>':'')+content+'</main></div>';
}
const studyIds=new Set();
let studyPrompt='';
function studioPage(){
 const images=rows().filter(a=>a.mime.startsWith('image/'));
 const valid=new Set(images.map(i=>i.id));
 for(const id of studyIds)if(!valid.has(id))studyIds.delete(id);
 const selector=Object.entries(S.collections).map(([id,name])=>btn('studio-target',esc(name),id===col?'chosen':'',id)).join('');
 const cards=images.slice(0,studyLimit).map(a=>'<button class="study-image" aria-pressed="'+studyIds.has(a.id)+'" data-action="study-pick" data-value="'+esc(a.id)+'" title="'+esc(a.title)+'"><img loading="lazy" src="vault-media://thumb/'+encodeURIComponent(a.id)+'" alt=""><span>'+esc(a.title)+'</span></button>').join('');
 const selected=studyIds.size?'已选 '+studyIds.size+' 项参考':'从当前库选 1–12 项参考';
 const tools='<div class="actions">'+btn('digest','本期总分析')+'<div class="segments">'+selector+'</div>'+btn('collection','打开图库','',''+col)+'</div>';
 const choices=cards?'<div class="study-grid">'+cards+'</div>'+(images.length>studyLimit?btn('study-more','继续加载'):''):emptyPanel('image','当前资料库暂无图片','先在图库归档素材，再回到这里分析。',btn('collection','去图库','',col));
 return '<section class="drop-studio">'+tools+
   '<textarea id="study-prompt" aria-label="分析方向" placeholder="写下要比较的画面、妆造或参考方向">'+esc(studyPrompt)+'</textarea>'+
   '<div class="bar"><small>'+selected+'</small><button class="primary" data-action="study" '+(studyIds.size?'':'disabled')+'>分析所选素材</button></div>'+
   choices+(!current()?'<p class="studio-tip">当前使用本机处理，选择分析服务后即可看图分析。</p>':'')+'</section>';
}
let studyLimit=96;
function emptyPanel(symbol,title,supplement,action=''){
 return '<div class="desk-empty"><span class="empty-glyph">'+icon(symbol,26)+'</span><h2>'+esc(title)+'</h2><p>'+esc(supplement)+'</p>'+action+'</div>';
}
function jobs(){
 const assets=new Map(S.assets.map(a=>[a.id,a]));
 const list=S.jobs.map(j=>({j,asset:assets.get(j.asset),created:j.created,col:j.collection,kind:j.kind,status:j.status}));
 for(const a of S.assets)list.push({asset:a,created:a.created,col:a.collection,kind:'import',status:'done'});
 const active=['queued','running'], attention=['failed','interrupted'];
 const items=list.filter(x=>journalFilter==='全部'||(journalFilter==='处理中'?active.includes(x.status):journalFilter==='需处理'?attention.includes(x.status):x.kind==='import'))
   .sort((a,b)=>b.created-a.created);
 const count=list.filter(x=>attention.includes(x.status)).length;
 const group=['全部','需处理','处理中','已入库'].map(k=>btn('journal-filter',k==='全部'?'全部记录':k==='需处理'?'需关注（'+count+'）':k,k===journalFilter?'chosen':'',k)).join('');
 const entries=items.slice(0,journalLimit).map(x=>{
   const {asset,j,kind,status}=x;
   const title=kind==='chat'?j.prompt:asset?.title||j?.prompt||'素材';
   const type={analyze:'识图分类',chat:'素材对话',import:'素材入库'}[kind];
   const line=j?(j.detail||j.answer||statusNames[status]):asset.category;
   const details=line.length>90?'<details><summary>'+esc(line.slice(0,85))+'…</summary><p>'+esc(line)+'</p></details>':'<p>'+esc(line)+'</p>';
   const actions=(j?jobActions(j):'')+(asset&&!asset.deleted?btn('locate','查看素材','',asset.id):'')+(j?btn('open-job-chat','打开对话','',j.id):'');
   return '<article class="journal-row"><div class="journal-copy"><div class="bar"><strong>'+esc(S.collections[x.col])+' · '+type+' · '+esc(title)+'</strong><time>'+new Date(x.created).toLocaleString('sv-SE').slice(0,16)+'</time></div>'+
     details+'<div class="journal-actions">'+actions+'<small class="job-state '+esc(status)+'">'+(asset?.deleted?'已移至回收站':kind==='import'?'已入库':statusNames[status])+'</small></div></div></article>';
 }).join('');
 return '<div class="journal-filters segments" role="group" aria-label="筛选投递记录">'+group+'</div>'+
   (entries?'<div class="journal">'+entries+'</div>':emptyPanel('jobs',journalFilter==='全部'?'暂无投递记录':'暂无符合条件的记录',journalFilter==='全部'?'导入素材后可在这里查看入库和整理进度。':'可切换到全部记录查看。'))+
   (items.length>journalLimit?btn('journal-more','加载更多记录','load-records'):'');
}
function trashPage(){
 const list=S.assets.filter(a=>a.deleted).sort((a,b)=>b.deleted-a.deleted);
 if(!list.length)return emptyPanel('trash','回收站是空的','移到这里的素材可以随时恢复到原资料库。');
 return '<div class="journal">'+list.map(a=>'<article class="journal-row"><span class="journal-art">'+(a.mime.startsWith('image/')?'<img src="vault-media://thumb/'+encodeURIComponent(a.id)+'" loading="lazy" alt="">':icon('file'))+'</span><div class="journal-copy"><strong>'+esc(a.title)+'</strong><small>'+esc(S.collections[a.collection])+' · '+esc(a.category)+'</small></div><time>'+when(a.deleted)+'</time>'+btn('restore',icon('restore',14)+'恢复','',a.id)+'</article>').join('')+'</div>';
}
function setupPanel(symbol,title,body,actions=''){
 return '<section class="desk-panel"><span class="panel-icon">'+shellGlyph(symbol,21)+'</span><div><h2>'+esc(title)+'</h2>'+body+(actions?'<div class="actions">'+actions+'</div>':'')+'</div></section>';
}
function settings(){
 const mac=api.platform==='darwin';
 const dock=mac?'<label class="dock-pref"><input type="checkbox" data-action="dock" '+(S.showDock?'checked':'')+'> 在 Dock 显示图标</label>':'';
 const destination=mac?'<section class="pref"><h2>菜单栏投递</h2><label>直接松在图标上 <select id="tray-target">'+
   ['portrait','aesthetic'].map(id=>'<option value="'+id+'" '+(S.trayTarget===id?'selected':'')+'>'+(id==='portrait'?'人像参考库':'审美积累')+'</option>').join('')+
   '</select></label><p>拖到面板中的某一行，可指定本次投递的资料库。</p></section>':'';
 return '<div class="settings-stack drop-prefs">'+dock+
   '<section class="pref"><h2>档案库</h2><div class="path">'+esc(S.root)+'</div><div class="actions">'+btn('switch-library','切换图库')+btn('show-root','打开文件夹')+btn('backup','完整备份')+'</div></section>'+
   destination+flowProviders()+
   '<section class="pref"><h2>资料管理</h2><div class="actions">'+btn('page','回收站','','trash')+btn('page','版本与授权','','license')+btn('page','处理方式与模型','','providers')+'<small>内测版 '+esc(S.version)+'-beta.1</small></div></section></div>';
}
function license(){
 const a=S.access;
 return '<div class="settings-stack"><div class="plan-grid">'+setupPanel('folder','基础版','<p>免费使用</p><ul><li>两套资料库、搜索、备份和恢复</li><li>图片去白边与原图对照</li><li>自选服务，单图整理与对话</li></ul>')+
 setupPanel('spark',a.mode==='open'?'进阶工作流':'Pro 工作流','<p>'+esc(a.label)+'</p><ul><li>批量 AI 分类</li><li>新图入库后自动整理</li></ul>',a.canTrial?btn('trial','免费试用 7 天','primary'):'')+'</div>'+
 (a.mode==='open'?'':setupPanel('license','本机授权','<p>复制设备码供签发授权，收到后在这里激活。基础功能及已有素材会一直保留。模型用量由你选择的服务提供方结算。</p>',btn('copy-device','复制设备码')+btn('license-code','输入授权码')))+'</div>';
}
function progressState(next){
 const el=document.getElementById('progress');
 const pending=next.jobs.filter(j=>['queued','running'].includes(j.status));
 const job=pending.find(j=>j.status==='running')||pending[0];
 if(!job||!next.root||page==='jobs'||(page==='chat'&&job.collection===col&&(job.threadId||'')===flowThreadId(next.root,col))){el.replaceChildren();el.dataset.key='';return;}
 const text=(statusNames[job.status]||'')+' · '+(job.detail||job.prompt);
 const key=JSON.stringify([next.root,job.id,text,pending.length]);
 if(el.dataset.key===key)return;
 el.dataset.key=key;el.innerHTML=btn('open-job-chat','<span class="live-dot"></span><span><b>'+esc(text)+'</b><small>'+esc(next.collections[job.collection])+(pending.length>1?' · 队列中 '+pending.length+' 项':'')+'</small></span>'+icon('arrow',13),'progress-link',job.id);
}
