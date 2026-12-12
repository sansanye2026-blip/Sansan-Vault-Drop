'use strict';

window.VaultGallery = (() => {
  const symbols = {
    desktop:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
    grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    list:'<path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/>',
    link:'<path d="m10 13 4-4m-6 5-1 1a3.5 3.5 0 0 0 5 5l4-4a3.5 3.5 0 0 0 0-5m0-1 1-1a3.5 3.5 0 0 0-5-5l-4 4a3.5 3.5 0 0 0 0 5"/>',
    file:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>',
    folder:'<path d="M3 7V5a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 1h18"/>',
    down:'<path d="m8 10 4 4 4-4"/>',
    sort:'<path d="M4 6h14M4 12h10M4 18h6"/>',
    refresh:'<path d="M20 6v5h-5M4 18v-5h5"/><path d="M5.5 8A7.5 7.5 0 0 1 18 6l2 3M4 15l2 3a7.5 7.5 0 0 0 12.5-2"/>',
    search:'<circle cx="10.8" cy="10.8" r="6.7"/><path d="m16 16 4.6 4.6"/>',
    select:'<circle cx="12" cy="12" r="8.5"/><path d="m8 12 2.7 2.7 5.4-6"/>',
    check:'<path d="m5.5 12 4 4L18.5 7"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',
    info:'<rect x="3" y="4.5" width="18" height="15" rx="2.3"/><path d="M15 5v14"/>',
    close:'<path d="m6.7 6.7 10.6 10.6m0-10.6L6.7 17.3"/>',
    expand:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
    photo:'<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="9" r="1.4"/><path d="m4 17 4.5-4.5 3.4 3.4 4.7-6 4.3 5.5"/>',
    video:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m10 9 5 3-5 3z"/>',
    chat:'<path d="M20 13a4 4 0 0 1-4 4h-5l-5 4v-4H5a2 2 0 0 1-2-2V7a4 4 0 0 1 4-4h9a4 4 0 0 1 4 4z"/>',
    magic:'<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    edit:'<path d="m15 5 4 4M4 20l4.8-1L20 7.8 16.2 4 5 15.2z"/>',
    trim:'<path d="M6 3v15h15M3 6h15v15"/>',
    trash:'<path d="M4.5 7h15M9 7V4h6v3M7 7l1 13h8l1-13"/>',
    compare:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14"/>'
  };
  function icon(name) {
    return '<svg class="vg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+symbols[name]+'</svg>';
  }

  const documents = ['全部资料','网页链接','提示词','说明与记录','文档'];
  const pageSize = 120;
  const titleSort = new Intl.Collator('zh-CN',{numeric:true,sensitivity:'base'});
  let category = '', section = 'media', docType = '全部资料', sort = 'new', presentation = 'grid';
  let draft = null, menu = '', refreshPending = false;
  let currentId = '', limit = pageSize, anchor = '';
  let previousKey = '', scrollState = null, videoState = null, nextFocus = '';
  let mediaObserver = null;
  const previewCache = new Map();
  const expanded = new Set();

  function kind(asset) {
    if(asset.mime.startsWith('image/')) return '图片';
    if(asset.mime.startsWith('video/')) return '视频';
    switch(asset.mime) {
      case 'text/uri-list': return '网页链接';
      case 'text/markdown': return 'Markdown';
      case 'application/pdf': return 'PDF';
      default: return '文本';
    }
  }
  function referenceKind(a) {
    if(a.mime==='text/uri-list') return '网页链接';
    const name=a.title+' '+a.category;
    if(/提示词|prompt/i.test(name)) return '提示词';
    if(/^text\//.test(a.mime)||/说明|记录|readme/i.test(a.title)) return '说明与记录';
    return '文档';
  }
  const visual = a=>a.mime.startsWith('image/') || a.mime.startsWith('video/');
  const belongs = (a,cat)=>a.category===cat || a.category?.startsWith(cat+'/');
  const libraryRows = ()=>S.assets.filter(a=>a.collection===col && !a.deleted);
  const fileIcon = a=>kind(a)==='图片'?'photo':kind(a)==='视频'?'video':kind(a)==='网页链接'?'link':'file';
  function matched() {
    const words=search.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const result=libraryRows().filter(a=>{
      if(section==='media') {
        if(!visual(a) || (category && !belongs(a,category)) || (filter!=='全部' && kind(a)!==filter)) return false;
      } else if(visual(a) || (docType!=='全部资料' && referenceKind(a)!==docType)) return false;
      const text=[a.title,a.category,...a.tags,a.note,a.source,a.preference].join(' ').toLocaleLowerCase();
      return words.every(word=>text.includes(word));
    });
    if(sort==='old') result.reverse();
    if(sort==='name') result.sort((a,b)=>titleSort.compare(a.title,b.title));
    return result;
  }

  function reset() {
    category=''; section='media'; docType='全部资料'; currentId=''; anchor='';
    limit=pageSize; previousKey=''; scrollState=null; videoState=null; nextFocus=''; expanded.clear();
    draft=null;menu='';
    previewCache.clear();
  }
  function revealItem(id) {
    const a=libraryRows().find(item=>item.id===id);
    if(!a) return;
    section=visual(a)?'media':'docs';currentId=id;category='';docType='全部资料';
    search='';filter='全部';picking=false;selection.clear();
    const index=matched().findIndex(item=>item.id===id);
    limit=Math.max(pageSize,Math.ceil((index+1)/pageSize)*pageSize);
    nextFocus=id;render();
  }

  function actionButton(action,symbol,text,style='',value='',options={}) {
    const label=options.title||text;
    return '<button type="button" class="vg-btn '+style+'" data-'+(options.app?'action':'gallery')+'="'+action+'" data-value="'+esc(value)+'" title="'+esc(label)+'" aria-label="'+esc(label)+'"'+(options.pressed!==undefined?' aria-pressed="'+Boolean(options.pressed)+'"':'')+(options.disabled?' disabled':'')+'>'+icon(symbol)+(text?'<span>'+esc(text)+'</span>':'')+'</button>';
  }
  function sideRow(action,value,label,symbol,active) {
    return '<button type="button" class="vg-navrow'+(active?' active':'')+'" data-gallery="'+action+'" data-value="'+esc(value)+'" aria-pressed="'+active+'" title="'+esc(label)+'">'+icon(symbol)+'<span>'+esc(label)+'</span></button>';
  }
  function folderTree(assets) {
    const tree = new Map();
    for(const a of assets) {
      let branch=tree,path='';
      for(const part of String(a.category||'待整理').split('/').filter(Boolean)) {
        path+=(path?'/':'')+part;
        if(!branch.has(part)) branch.set(part,{name:part,path,children:new Map()});
        const node=branch.get(part);
        branch=node.children;
      }
    }
    const choices=S.categories[col]||[];
    const priority=n=>n.name==='待整理'?choices.length+1:choices.includes(n.name)?choices.indexOf(n.name):choices.length;
    const subtree=(nodes,depth)=>[...nodes.values()].sort((a,b)=>(depth===0?priority(a)-priority(b):0)||titleSort.compare(a.name,b.name)).map(n=>{
      const hasChildren=n.children.size>0, open=expanded.has(n.path);
      return '<div class="vg-branch vg-depth-'+Math.min(5,depth)+'">'+(hasChildren?'<button type="button" class="vg-chevron'+(open?' expanded':'')+'" aria-expanded="'+open+'" aria-label="'+(open?'收起':'展开')+esc(n.path)+'" data-gallery="branch" data-value="'+esc(n.path)+'">'+icon('down')+'</button>':'')+sideRow('category',n.path,n.name,'folder',category===n.path)+'</div>'+(open?subtree(n.children,depth+1):'');
    }).join('');
    return subtree(tree,0);
  }
  function sidebar() {
    const media=libraryRows().filter(visual);
    return '<nav class="vg-sidebar" aria-label="当前库的分类">'+sideRow('section','media','图片与视频','grid',section==='media'&&!category)+sideRow('section','docs','资料','folder',section==='docs'&&docType==='全部资料')+
      '<div class="vg-branches">'+(section==='media'?folderTree(media):documents.slice(1).map(k=>sideRow('doc-kind',k,k,k==='网页链接'?'link':'file',docType===k)).join(''))+'</div></nav>';
  }

  function thumbnail(a,index) {
    if(a.mime.startsWith('image/')) return '<img loading="'+(index<12?'eager':'lazy')+'" decoding="async" src="vault-media://thumb/'+encodeURIComponent(a.id)+'" alt="">';
    if(a.mime.startsWith('video/')) return '<video class="vg-video-thumb" aria-hidden="true" muted playsinline preload="none" data-video-id="'+esc(a.id)+'"></video><span class="vg-video-type">'+icon('video')+'</span>';
    return '<span class="vg-file-icon">'+icon(fileIcon(a))+'</span>';
  }
  function pickMark(a) {
    const selected=selection.has(a.id);
    return '<button type="button" class="vg-mark'+(selected?' checked':'')+'" data-gallery="check" data-value="'+esc(a.id)+'" aria-label="'+(selected?'取消选择 ':'选择 ')+esc(a.title)+'" aria-pressed="'+selected+'">'+icon('check')+'</button>';
  }
  function card(a,index,line) {
    const selected=selection.has(a.id), inspected=currentId===a.id;
    const isLink=kind(a)==='网页链接', label=line&&section==='docs'?(isLink?a.source:kind(a)+' · '+a.category):a.category?.replaceAll('/', ' › ');
    return '<article class="tile vg-item '+(line?'vg-row':'vg-tile')+(inspected?' is-current':'')+(selected?' is-selected':'')+'">'+
      '<button type="button" class="vg-card" data-gallery="inspect" data-value="'+esc(a.id)+'" aria-label="查看 '+esc(a.title)+'" aria-pressed="'+(picking?selected:inspected)+'">'+
      '<span class="vg-art">'+thumbnail(a,index)+'</span><span class="vg-meta"><strong>'+esc(a.title)+'</strong><small>'+esc(label)+'</small></span>'+
      (line?'<time>'+esc(new Date(a.created).toLocaleDateString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit'}))+'</time>':'')+'</button>'+pickMark(a)+'</article>';
  }
  function inspector(a) {
    const image=a.mime.startsWith('image/'), video=a.mime.startsWith('video/');
    const link=kind(a)==='网页链接';
    const d=draft?.id===a.id && draft?.root===S.root?draft.fields:{};
    const val=(field,fallback)=>esc(d[field]??fallback??'');
    const options=[...new Set([...(S.categories[col]||[]),...libraryRows().filter(visual).map(x=>x.category),'待整理'].filter(Boolean))];
    const tool=(action,symbol,text)=>actionButton(action,symbol,text,'vg-inspect-action',a.id);
    const ref=visual(a)?'':'<div class="vg-kind">'+icon(fileIcon(a))+esc(referenceKind(a))+'</div>';
    const preview=image?'<button data-gallery="preview" aria-label="查看大图" data-value="'+esc(a.id)+'"><img src="'+pic(a.id)+'" alt="'+esc(a.title)+'"></button>':video?'<video crossorigin="anonymous" controls preload="metadata" src="'+pic(a.id)+'"></video>':'';
    const textPreview=['text/plain','text/markdown'].includes(a.mime)?'<details class="vg-document-preview"><summary>预览原文</summary><pre>正在读取…</pre></details>':'';
    return '<section class="vg-inspector" aria-label="素材详情" data-inspected="'+esc(a.id)+'"><div class="vg-details-scroll">'+
      actionButton('close-inspector','close','','vg-close',a.id,{title:'收起详情'})+ref+(preview?'<div class="vg-preview">'+preview+'</div>':'')+'<h2 class="vg-detail-title">'+esc(a.title)+'</h2><time class="vg-stamp">'+esc(new Date(a.created).toLocaleString('sv-SE').slice(0,16))+'</time>'+
      (link?'<div class="vg-inline-actions">'+tool('open-link','link','打开链接')+tool('copy-link','link','复制网址')+'</div>':'')+textPreview+
      (visual(a)?'<div class="vg-kind">'+icon(fileIcon(a))+kind(a)+'<span id="vg-dimensions"></span></div>':'')+
      (image?tool('discuss','chat',flowChatProfile()?.kind==='agy'?'在 Antigravity 里继续聊':'在素材对话里继续聊'):'')+
      '<div class="vg-fields"><label class="vg-cat-label">用途分类<input id="vg-edit-category" list="vg-categories" data-detail-field="category" value="'+val('category',a.category)+'" maxlength="60"><datalist id="vg-categories">'+options.map(c=>'<option value="'+esc(c)+'"></option>').join('')+'</datalist></label>'+
      '<input class="vg-source" type="url" data-detail-field="source" value="'+val('source',a.source)+'" aria-label="来源链接" placeholder="来源链接" maxlength="4096">'+
      '<input id="vg-edit-tags" data-detail-field="tags" placeholder="标签，以顿号分隔" aria-label="标签" value="'+val('tags',a.tags.join('、'))+'">'+
      '<textarea id="vg-edit-note" data-detail-field="note" aria-label="说明" placeholder="'+(visual(a)?'说明 / 可复用提示词':'资料备注')+'" rows="3" maxlength="8000">'+val('note',a.note)+'</textarea>'+
      '<label class="vg-cat-label">偏好<select aria-label="偏好" data-detail-field="preference">'+['','喜欢','不喜欢'].map(pref=>'<option value="'+pref+'" '+((d.preference??a.preference??'')===pref?'selected':'')+'>'+(pref||'未标注')+'</option>').join('')+'</select></label></div>'+
      '<div class="vg-inline-actions">'+actionButton('save-info','check','保存','vg-save',a.id)+(link?'':tool('reveal','folder','原文件'))+tool('trash-one','trash','删除素材…')+'</div>'+
      (image?'<div class="vg-toolset"><h3>本机处理</h3><div class="vg-inline-actions">'+
        tool('split','trim','拆分拼图')+tool('trim','trim','去白边')+tool('transform','refresh','旋转或缩小')+tool('palette','photo','提取代表色')+'</div>'+
        (a.parent?tool('compare','compare','对比原图与处理版'):'')+'<h3>模型处理</h3>'+tool('ai-one','magic','识图分类')+'</div>':'')+
      (video?tool('frame','photo','提取当前帧'):'')+
      '<div class="vg-inline-actions">'+tool('copy-other','folder','复制到另一库')+(a.source&&!link?tool('open-link','link','打开来源'):'')+'</div>'+
      '<div class="vg-extra">'+tool('edit','edit','编辑完整信息')+'</div></div></section>';
  }
  function empty(items) {
    const filtered=search.trim()||category||filter!=='全部'||(section==='docs'&&docType!=='全部资料');
    return '<div class="vg-empty-result">'+icon(filtered?'search':section==='docs'?'file':'photo')+'<h2>'+(filtered?'没有匹配结果':section==='docs'?'暂无资料':'暂无素材')+'</h2><div>'+
      (filtered?actionButton('clear','refresh','清除筛选'):actionButton('pick','plus','导入文件','','',{app:true})+(section==='media'?actionButton('examples','photo','导入示例素材','','',{app:true}):actionButton('new-link','link','归档链接','','',{app:true})))+'</div></div>';
  }
  function heading(){return section==='docs'?(docType==='全部资料'?'资料':docType):(col==='portrait'?'人像参考库':'审美积累');}
  function subtitle(){return matched().length+' 项'+(section==='docs'?'资料':'素材')+(selection.size?' · 已选 '+selection.size+' 项':'');}
  function menuControl(name,symbol,label,body) {
    const open=menu===name;
    return '<div class="vg-menu-wrap"><button type="button" data-gallery="menu" data-value="'+name+'" aria-expanded="'+open+'" aria-haspopup="true" class="vg-menu-trigger" title="'+esc(label)+'">'+icon(symbol)+'<span>'+esc(label)+'</span>'+icon('down')+'</button>'+(open?'<div class="vg-menu" aria-label="'+esc(label)+'">'+body+'</div>':'')+'</div>';
  }
  function providerMenu(){
    const profile=current();
    const mode=btn('select-profile',esc('本机处理'),'','')+S.profiles.map(p=>btn('select-profile',esc(p.name),'',p.id)).join('')+'<hr>'+btn('page','处理方式设置','','providers');
    const service=profile?.kind==='agy'?'Antigravity 订阅':profile?.name||'本机处理';
    return menuControl('provider',profile?'magic':'desktop',service,mode);
  }
  function toolbar(){
    const archive=btn('pick','导入文件')+btn('new-link','归档链接')+(typeof api.paste==='function'?btn('paste','粘贴剪贴板'):'');
    return '<div class="vg-header-tools">'+providerMenu()+
      actionButton('refresh','refresh',refreshPending?'刷新中':'刷新','vg-btn-label','',{disabled:refreshPending})+actionButton('pick-mode','select',picking?'完成多选':'多选','vg-btn-label','',{app:true,pressed:picking})+
      '<label class="vg-search">'+icon('search')+'<input id="search" type="search" aria-label="搜索当前资料库" placeholder="'+(innerWidth<1000?'搜索素材':section==='media'?'搜索标题、分类、标签':'搜索标题、备注、网址')+'" value="'+esc(search)+'"></label>'+
      menuControl('archive','plus','归档',archive)+'</div>';
  }
  function viewControls(line) {
    const tabs=section==='media'?['全部','图片','视频']:documents;
    return '<div class="vg-controls"><div class="vg-tabs">'+tabs.map(tab=>'<button type="button" data-gallery="tab" data-value="'+tab+'" aria-pressed="'+((section==='media'?filter:docType)===tab)+'">'+tab+'</button>').join('')+'</div>'+
      '<div class="vg-view-tools"><select id="vg-sort" aria-label="排序方式">'+[['new','最新入库'],['old','最早入库'],['name','按标题']].map(([v,t])=>'<option value="'+v+'" '+(sort===v?'selected':'')+'>'+t+'</option>').join('')+'</select>'+
      (section==='media'?actionButton('view',line?'grid':'list','','vg-icon','',{title:line?'网格视图':'列表视图'}):'')+'</div></div>';
  }
  function view() {
    if(category){
      const assets=libraryRows().filter(visual);
      while(category&&!assets.some(a=>belongs(a,category))) category=category.split('/').slice(0,-1).join('/');
    }
    const items=matched(), ids=new Set(items.map(a=>a.id));
    for(const id of selection) if(!ids.has(id)) selection.delete(id);
    if(!ids.has(currentId)||picking) currentId='';
    const seen=Math.min(limit,items.length), a=items.find(x=>x.id===currentId);
    const line=section==='docs'||presentation==='list', pageItems=items.slice(0,seen);
    const allImages=selection.size>0&&items.every(x=>!selection.has(x.id)||x.mime.startsWith('image/'));
    const cards=(list)=>list.map((x,i)=>card(x,i,line)).join('');
    const body=section==='docs'&&docType==='全部资料'?documents.slice(1).map(k=>{
      const group=pageItems.filter(a=>referenceKind(a)===k);
      return group.length?'<h3 class="vg-doc-heading">'+k+'</h3>'+cards(group):'';
    }).join(''):cards(pageItems);
    return '<section class="gallery-workspace dropzone'+(picking?' vg-picking':'')+'" aria-label="'+esc(heading())+'素材工作区"><div class="vg-columns'+(a?' has-inspector':'')+'"><div class="vg-center">'+
      viewControls(line)+'<div class="vg-scroll"><div id="asset-grid">'+(items.length?'<div class="'+(line?'vg-list':'vg-grid')+'">'+body+'</div>':empty(items))+'</div>'+
      (seen<items.length?'<div class="vg-more">'+actionButton('more','plus','继续加载（还有 '+(items.length-seen)+' 项）')+'</div>':'')+'</div>'+
      (picking||selection.size?'<div class="vg-batch" aria-label="多选操作"><strong>'+(selection.size?'已选 '+selection.size+' 项':'点素材即可选择')+'</strong>'+(selection.size<items.length?btn('select-all','全选当前结果'):'')+(selection.size?actionButton('clear-selection','close','清空'):'')+'<span></span>'+(selection.size?'<button data-action="trash-selected" class="danger">删除所选 '+selection.size+' 项</button>':'')+'<button data-action="batch" '+(allImages?'':'disabled')+'>AI 整理</button></div>':'')+'</div>'+(a?inspector(a):'')+'</div></section>';
  }

  function scrollKey() {
    return JSON.stringify([S.root,col,section,category,filter,docType,search,sort,presentation]);
  }
  function beforeRender() {
    mediaObserver?.disconnect();
    const shell=document.querySelector('.gallery-workspace');
    if(!shell) return;
    const video=shell.querySelector('.vg-inspector video');
    videoState=video && video.readyState>0?{id:shell.querySelector('[data-inspected]')?.dataset.inspected,time:video.currentTime,paused:video.paused}:null;
    const active=document.activeElement;
    scrollState={key:previousKey,top:shell.querySelector('.vg-scroll')?.scrollTop||0,inspectorTop:shell.querySelector('.vg-details-scroll')?.scrollTop||0,
      field:active?.dataset.detailField,start:active?.selectionStart,end:active?.selectionEnd,disclosed:shell.querySelector('.vg-document-preview')?.open,
      inspected:shell.querySelector('[data-inspected]')?.dataset.inspected,action:active?.dataset.gallery,id:active?.dataset.value};
  }
  function afterRender() {
    const shell=document.querySelector('.gallery-workspace');
    if(!shell) return;
    const key=scrollKey(), inspected=shell.querySelector('[data-inspected]')?.dataset.inspected;
    const same=scrollState?.key===key;
    previousKey=key;
    const videoTiles=shell.querySelectorAll('video[data-video-id]');
    if(videoTiles.length) {
      const observer=new IntersectionObserver(entries=>{
        for(const entry of entries) if(entry.isIntersecting) {
          const video=entry.target;
          observer.unobserve(video);
          video.preload='metadata';
          video.src=pic(video.dataset.videoId)+'#t=0.01';
        }
      },{root:shell.querySelector('.vg-scroll'),rootMargin:'100px'});
      mediaObserver=observer;
      videoTiles.forEach(v=>observer.observe(v));
    }
    const documentText=shell.querySelector('.vg-document-preview pre');
    if(documentText) {
      const key=JSON.stringify([S.root,inspected]);
      if(!previewCache.has(key)) {
        if(previewCache.size>=12) previewCache.delete(previewCache.keys().next().value);
        previewCache.set(key,api.documentPreview(inspected));
      }
      previewCache.get(key).then(({text,truncated})=>{
        documentText.textContent=(text||'空文档')+(truncated?'\n…（预览仅显示前 24 KB）':'');
      }).catch(()=>{previewCache.delete(key); documentText.textContent='无法预览，可在原文件中查看。';});
    }
    if(same) {
      shell.querySelector('.vg-scroll').scrollTop=scrollState.top;
      if(inspected&&inspected===scrollState.inspected) shell.querySelector('.vg-details-scroll').scrollTop=scrollState.inspectorTop;
    }
    const preview=shell.querySelector('.vg-preview img,.vg-preview video');
    const isVideo=preview?.tagName==='VIDEO';
    if(preview) {
      const loaded=()=>{
        const w=isVideo?preview.videoWidth:preview.naturalWidth, h=isVideo?preview.videoHeight:preview.naturalHeight;
        const node=shell.querySelector('#vg-dimensions');
        if(node&&w&&h) node.textContent=' · '+w+' × '+h;
      };
      const previous=videoState;
      if(isVideo&&previous?.id===inspected) preview.addEventListener('loadedmetadata',()=>{
        preview.currentTime=previous.time;
        if(!previous.paused) preview.play().catch(()=>{});
      },{once:true});
      preview.addEventListener(isVideo?'loadedmetadata':'load',loaded,{once:true}); loaded();
    }
    if(same && inspected && inspected===scrollState.inspected) {
      const details=shell.querySelector('.vg-document-preview');
      if(details) details.open=!!scrollState.disclosed;
      if(scrollState.field){
        const field=shell.querySelector('[data-detail-field="'+CSS.escape(scrollState.field)+'"]');
        field?.focus({preventScroll:true});
        if(field&&scrollState.start!=null) field.setSelectionRange(scrollState.start,scrollState.end);
      }
    }
    if(nextFocus) {
      const focus=shell.querySelector('[data-gallery="inspect"][data-value="'+CSS.escape(nextFocus)+'"]');
      focus?.focus({preventScroll:true});focus?.scrollIntoView({block:'nearest'});nextFocus='';
    } else if(scrollState?.action&&document.activeElement===document.body) {
      document.querySelector('[data-gallery="'+CSS.escape(scrollState.action)+'"][data-value="'+CSS.escape(scrollState.id||'')+'"]')?.focus({preventScroll:true});
    }
  }

  function changeFilter() {
    selection.clear();currentId='';anchor='';limit=pageSize;render();
  }
  function choose(id,range=false,add=false) {
    const items=matched(), index=items.findIndex(a=>a.id===id);
    if(index<0) return;
    picking=true;
    if(range&&!anchor) anchor=currentId;
    const start=range?items.findIndex(a=>a.id===anchor):-1;
    if(start>=0) {
      if(!add) selection.clear();
      for(const a of items.slice(Math.min(start,index),Math.max(start,index)+1)) selection.add(a.id);
    } else {
      if(selection.has(id)) selection.delete(id);else selection.add(id);
      anchor=id;
    }
    nextFocus=id;
    render();
  }
  function showLarge(a) {
    openDialog(a.title,'<div class="vg-lightbox"><img alt="'+esc(a.title)+'" src="'+pic(a.id)+'"></div>');
  }
  async function onAction(action,id,e) {
    if(action==='menu') {menu=menu===id?'':id;render();if(menu)document.querySelector('.vg-menu button')?.focus();return;}
    if(action==='close-inspector'){currentId='';render();return;}
    if(action==='clear-selection'){selection.clear();render();return;}
    if(action==='section') {
      section=id;category='';docType='全部资料';search='';filter='全部';picking=false;changeFilter();return;
    }
    if(action==='category') {section='media';category=id;filter='全部';expanded.add(id);changeFilter();return;}
    if(action==='branch') {if(expanded.has(id)) expanded.delete(id);else expanded.add(id);render();return;}
    if(action==='tab'||action==='doc-kind') {if(section==='docs') docType=id;else filter=id;changeFilter();return;}
    if(action==='clear') {category='';search='';filter='全部';docType='全部资料';changeFilter();return;}
    if(action==='refresh') {if(refreshPending)return;refreshPending=true;render();try{await sync();toast('图库已刷新。');}finally{refreshPending=false;render();}return;}
    if(action==='more') {limit+=pageSize;render();return;}
    if(action==='view') {presentation=presentation==='list'?'grid':'list';render();return;}
    const a=S.assets.find(x=>x.collection===col&&x.id===id&&!x.deleted);
    if(!a) return;
    if(action==='check'||(action==='inspect'&&(picking||e.metaKey||e.ctrlKey||e.shiftKey))) {
      choose(id,e.shiftKey,e.metaKey||e.ctrlKey);return;
    }
    if(action==='inspect') {
      anchor=id;
      if(currentId===id) return;
      currentId=id;nextFocus=id;render();return;
    }
    if(action==='copy-link'){
      if(typeof api['copy-link']==='function')await api['copy-link'](id);
      else {
        const address=document.querySelector('.vg-source');
        if(!address)throw Error('未找到来源链接。');
        address.focus();address.select();
        if(!document.execCommand('copy'))throw Error('网址已选中，可按复制快捷键复制。');
      }
      toast('网址已复制。');return;
    }
    if(action==='save-info'){
      const fields=draft?.id===id&&draft?.root===S.root?draft.fields:{};
      await api.edit(id,{title:a.title,category:fields.category??a.category,tags:fields.tags===undefined?a.tags:fields.tags.split(/[,、，\n]/),note:fields.note??a.note,source:fields.source??a.source,preference:fields.preference??a.preference});
      if(draft?.id===id)draft=null;await sync();toast('素材信息已保存。');return;
    }
    if(action==='preview') {showLarge(a);return;}
    if(action==='copy-other'){
      const result=await api['copy-other'](id);
      await sync();
      toast((result.duplicate?'目标库已有此素材，已定位到':'已复制到')+S.collections[result.collection]);
      if(active()&&col===a.collection){col=result.collection;reset();revealItem(result.id);}
      return;
    }
    if(['split','transform','palette','frame','trim'].includes(action)){await mediaTool(action,a);return;}
    if(action==='edit') {assetDialog(id);return;}
    focusAsset=id;
    await act(action,id,e.currentTarget);
  }
  function active() {return typeof S!=='undefined'&&S?.root&&page==='gallery'&&!modal.open;}
  document.addEventListener('click',e=>{
    const t=e.target.closest?.('[data-gallery]');
    if(menu&&!e.target.closest('.vg-menu-trigger')){
      menu='';
      document.querySelectorAll('.vg-menu').forEach(n=>n.remove());
      document.querySelectorAll('.vg-menu-trigger[aria-expanded=true]').forEach(n=>n.setAttribute('aria-expanded','false'));
    }
    if(t&&(active()||(!modal.open&&t.dataset.gallery==='menu'))) onAction(t.dataset.gallery,t.dataset.value,e).catch(errorMsg);
  });
  document.addEventListener('dblclick',e=>{
    const t=e.target.closest?.('[data-gallery="inspect"]');
    if(t&&active()&&!picking) assetDialog(t.dataset.value);
  });
  document.addEventListener('compositionstart',e=>{
    if(e.target.dataset.detailField) composing=true;
  });
  document.addEventListener('compositionend',e=>{
    if(e.target.dataset.detailField) composing=false;
  });
  document.addEventListener('input',e=>{
    if(!active()||!e.target.dataset.detailField)return;
    const id=e.target.closest('[data-inspected]')?.dataset.inspected;
    if(!id)return;
    if(draft?.id!==id||draft.root!==S.root) draft={id,root:S.root,fields:{}};
    draft.fields[e.target.dataset.detailField]=e.target.value;
  });
  document.addEventListener('change',e=>{
    if(active()&&e.target.id==='vg-sort') {sort=e.target.value;limit=pageSize;render();}
  });
  document.addEventListener('keydown',e=>{
    if(menu&&e.key==='Escape'&&!modal.open){menu='';render();return;}
    if(!active()||e.isComposing||e.keyCode===229) return;
    const editing=e.target.closest?.('input,textarea,select,[contenteditable=true]');
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='f') {e.preventDefault();document.getElementById('search')?.focus();return;}
    if(menu && e.target.closest?.('.vg-menu-wrap') && ['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
      const entries=[...document.querySelectorAll('.vg-menu button')];
      if(entries.length){
        e.preventDefault();
        const pos=entries.indexOf(document.activeElement);
        const next=e.key==='Home'?0:e.key==='End'?entries.length-1:(pos+(e.key==='ArrowUp'?-1:1)+entries.length)%entries.length;
        entries[next].focus();
      }
      return;
    }
    if(e.key==='Escape'&&menu){e.preventDefault();const id=menu;menu='';render();document.querySelector('[data-gallery="menu"][data-value="'+id+'"]')?.focus();return;}
    if(editing) return;
    const card=e.target.closest?.('[data-gallery="inspect"],[data-gallery="check"]');
    if(e.key==='Escape') {
      if(picking) {picking=false;selection.clear();render();}
      else if(currentId){currentId='';render();}
      return;
    }
    if(!(card||e.target===document.body||e.target.closest?.('.gallery-workspace'))) return;
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='r') {e.preventDefault();onAction('refresh','',e).catch(errorMsg);return;}
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='a') {
      e.preventDefault();picking=true;selection=new Set(matched().map(x=>x.id));render();return;
    }
    if(picking&&selection.size&&['Delete','Backspace'].includes(e.key)) {e.preventDefault();act('trash-selected').catch(errorMsg);return;}
    if(!card) return;
    const id=card.dataset.value;
    if(e.key===' '&&!picking&&card.dataset.gallery==='inspect') {
      const a=S.assets.find(x=>x.id===id);
      if(a?.mime.startsWith('image/')) {e.preventDefault();showLarge(a);}return;
    }
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
    const list=matched(), i=list.findIndex(x=>x.id===id);
    if(i<0) return;
    const grid=document.querySelector('.vg-grid');
    const across=grid?getComputedStyle(grid).gridTemplateColumns.split(' ').length:1;
    const move={ArrowLeft:-1,ArrowRight:1,ArrowUp:-across,ArrowDown:across}[e.key];
    const j=Math.min(list.length-1,Math.max(0,i+move));
    e.preventDefault();nextFocus=list[j].id;
    if(j>=limit) limit=Math.ceil((j+1)/pageSize)*pageSize;
    if(e.shiftKey) {if(!anchor)anchor=id;choose(nextFocus,true,e.metaKey||e.ctrlKey);return;}
    if(!picking){currentId=nextFocus;}
    render();
  });
  return {view,toolbar,providerMenu,heading,subtitle,matched,sidebar,beforeRender,afterRender,reset,revealItem};
})();
