'use strict';

const flowGlyphs = {
  portrait:glyphs.portrait,
  aesthetic:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',
  folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>',
  open:'<path d="M3.5 15V6.5A1.5 1.5 0 0 1 5 5h4l2 2h7a1.5 1.5 0 0 1 1.5 1.5V10M5 12h16l-3 7H3l2-7Z"/>',
  local:'<rect x="4.5" y="4" width="15" height="12.5" rx="2"/><path d="M2 20h20m-13-3.5-.5 3.5m6.5-3.5.5 3.5"/>',
  connect:'<circle cx="5" cy="12" r="2.5"/><circle cx="17.5" cy="5.5" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/><path d="m7.2 10.8 8-4.2M7.2 13.2l8 4.2"/>',
  down:'<path d="m7 10 5 5 5-5"/>', check:'<path d="m5 12 4.5 4.5L19 7"/>',
  spark:glyphs.spark,
  attach:'<path d="m7 13 7.2-7.2a3.5 3.5 0 1 1 5 5L10 20a5 5 0 0 1-7-7l9-9m-5 12 8.3-8.3"/>',
  clear:'<path d="m6.5 6.5 11 11m0-11-11 11"/>', send:'<path d="M12 20V4m-6.5 7L12 4l6.5 7"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.3"/><path d="m3.5 17 5.2-5.2 3.3 3.3 3-3L20.5 18"/>',
  sliders:'<path d="M4 7h8m4 0h4M4 17h3m4 0h9"/><circle cx="14" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  swatch:'<path d="M4 4h6v13a3 3 0 0 1-6 0V4Zm6 6 5-5 4 4-9 9m2 1h8v-5h-3"/><path d="M6.7 17h.5"/>',
  light:'<path d="M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4"/><circle cx="12" cy="12" r="3.3"/>',
  copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 8V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h4"/>',
  history:'<path d="M3.5 10a8.5 8.5 0 1 1 .9 6M3 4.5V10h5.5M12 7v5l3.5 2"/>',
  compose:'<path d="M12 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M11 13l-.4 3.4 3.4-.4L21 9l-3-3z"/>',
  clipboard:'<path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="8" y="3" width="8" height="4" rx="1.5"/>',
  textlines:'<path d="M4 6h16M4 10h12M4 14h16M4 18h9"/>',
  alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3v.2"/>',
  stop:'<rect x="6" y="6" width="12" height="12" fill="currentColor" rx="2"/>',
  sidebar:'<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M9 5v14"/>',
  arrowUpRight:'<path d="M6.5 17.5l11-11m-9 .1 9-.1v9"/>'
};
function flowIcon(name) {
  return '<svg aria-hidden="true" class="flow-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+(flowGlyphs[name]||'')+'</svg>';
}
function flowThumbnail(id){return 'vault-media://thumb/'+encodeURIComponent(id);}
function flowButton(action,label,cls='',value='',attrs='') {
  return '<button type="button" class="'+cls+'" data-action="'+action+'" data-value="'+esc(value)+'" '+attrs+'>'+label+'</button>';
}
const flowPrompts = {
  portrait:[['portrait','拆解人物造型','拆解图中的服装、妆发、姿态和拍摄视角，指出最值得复用的细节。'],['textlines','提炼生图提示词','根据图中可见细节写一条可直接用于生图的中文提示词。保留人物造型、光线和构图，给出可替换的部分。']],
  aesthetic:[['light','拆解画面语言','从构图、光影、色彩和材质拆解图片，指出最值得在新画面复用的做法。'],['swatch','提炼风格提示词','提炼这张图的视觉风格，写出可复用的中文提示词，并给出三项关键的光色或构图约束。']]
};
let flowOpening=false, flowSetupError='', flowJumpToLatest=false;
const flowSources=new Map();
const flowSending=new Set();
const flowHistoryLimits=new Map();
const flowHistoryPage=40;
let flowPickerLimit=72;
const flowDraftVersions=new Map();
function flowReadSetting(key,fallback='') {
  try{return localStorage.getItem(key)??fallback;}catch{return fallback;}
}
function flowSetSetting(key,value) {
  try{if(value)localStorage.setItem(key,value);else localStorage.removeItem(key);}catch{}
}
function flowThreadId(library,collection){return flowReadSetting('vault:active-thread:'+library+'\n'+collection);}
function flowContext(library,collection,thread=flowThreadId(library,collection)){return library+'\n'+collection+(thread?'\n'+thread:'');}
function flowDraftVersion(library,collection,thread){return flowDraftVersions.get(flowContext(library,collection,thread))||0;}
function flowSavedSource(library,collection,thread){
  const key=flowContext(library,collection,thread);
  if(!flowSources.has(key))flowSources.set(key,flowReadSetting('vault:chat-image:'+key));
  return flowSources.get(key);
}
function flowRememberSource(library,collection,id,thread){
  const key=flowContext(library,collection,thread);
  if(flowSavedSource(library,collection,thread)===id)return;
  flowSources.set(key,id);flowSetSetting('vault:chat-image:'+key,id);
}
function flowChatProfile(){
  const preferred=flowReadSetting('vault:chat-profile:'+S.root+'\n'+col);
  return S.profiles.find(p=>p.id===preferred)||current();
}
function flowHistory() {
  const groups=new Map();
  for(const j of S.jobs.filter(j=>j.collection===col).slice().reverse()){
    const id=j.threadId||j.thread||'';
    if(!groups.has(id))groups.set(id,{id,title:j.prompt||'素材对话',time:j.created});
    groups.get(id).time=j.created;
  }
  const active=flowThreadId(S.root,col);
  if(!groups.has(active))groups.set(active,{id:active,title:chatText.trim().slice(0,65)||(chatSource?'附图草稿':'新对话'),time:Date.now()});
  let drafts=[];
  try{drafts=JSON.parse(flowReadSetting('vault:thread-drafts:'+S.root+'\n'+col,'[]'));}catch{}
  if(Array.isArray(drafts))for(const draft of drafts)if(!groups.has(draft.id))groups.set(draft.id,draft);
  return [...groups.values()].sort((a,b)=>b.time-a.time);
}
function flowRememberDraftThread(){
  const thread=flowThreadId(S.root,col);
  const key='vault:thread-drafts:'+S.root+'\n'+col;
  let list=[];
  try{list=JSON.parse(flowReadSetting(key,'[]'));}catch{}
  list=(Array.isArray(list)?list:[]).filter(t=>t.id!==thread);
  if(chatText.trim()||chatSource)list.push({id:thread,title:chatText.trim().slice(0,65)||'附图草稿',time:Date.now()});
  flowSetSetting(key,JSON.stringify(list));
}
async function flowSelectThread(thread) {
  flowRememberDraftThread();flowRememberSource(S.root,col,chatSource);
  flowSetSetting('vault:active-thread:'+S.root+'\n'+col,thread);
  chatSource=flowSavedSource(S.root,col);chatText='';
  if(modal.open)closeDialog();
  await switchPage('chat');document.querySelector('#chat-text')?.focus();
}

function flowChoice(action,icon,title,description,active) {
  return flowButton(action,'<span class="flow-choice-icon">'+flowIcon(icon)+'</span><span class="flow-choice-text"><b>'+title+'</b><small>'+esc(description)+'</small></span><span class="flow-radio">'+(active?flowIcon('check'):'')+'</span>','flow-choice'+(active?' chosen':''),'','aria-pressed="'+active+'"');
}
function flowWelcome() {
  const first=step===1,error=flowSetupError||S.bootError;
  const choices=first?
    flowChoice('choose-new','folder','创建新图库',setupMode==='new'&&folder?folder:S.defaultRoot,setupMode==='new')+
    flowChoice('choose-open','open','打开已有图库',setupMode==='open'&&folder?folder:'选择含 vault.json 的现有图库或完整备份',setupMode==='open'):
    flowChoice('setup-local','local','本机整理','离线归档、查重、去白边与备份',afterSetup==='local')+
    flowChoice('setup-ai','spark','连接自己的 AI','选择模型分析图片，并在资料库对话中继续追问',afterSetup==='ai');
  return '<div class="flow-welcome"><section class="flow-setup-window"><header class="flow-setup-top"><span class="flow-drop-mark" aria-hidden="true"></span><div><b>Sansan Vault Drop</b><small>本APP由SansanYe制作 · 内测版</small></div></header>'+
    '<div class="flow-setup-body"><p class="flow-stage">图库设置 · '+step+' / 2</p><h1>'+(first?'建立你的素材库':'选择处理方式')+'</h1>'+
    '<p>'+(first?'人像参考库与审美积累会在同一位置建立。':'模型和处理方式可以随时在设置中更改。')+'</p>'+
    (error?'<div class="flow-error" role="alert">'+esc(error)+'</div>':'')+
    '<div class="flow-settings-group"><h2>'+(first?'档案库':'处理方式')+'</h2><div class="flow-choices">'+choices+'</div></div>'+
    '<footer class="flow-setup-footer">'+(!first?flowButton('back','上一步','quiet'):'')+
    flowButton(first?'next':'finish',flowOpening?'正在打开…':first?'下一步':afterSetup==='ai'?'设置分析服务':'打开素材库','primary','',''+(flowOpening?'disabled':''))+'</footer></div></section></div>';
}
function flowInlineText(raw) {
  return raw.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g).map(part=>{
    if(part.length>2&&part.startsWith('`')&&part.endsWith('`'))return '<code>'+esc(part.slice(1,-1))+'</code>';
    if(part.length>4&&part.startsWith('**')&&part.endsWith('**'))return '<strong>'+esc(part.slice(2,-2))+'</strong>';
    return esc(part);
  }).join('');
}
function flowAnswerText(raw) {
  const html=[];
  let lines=[],mode='p';
  const flush=()=>{
    if(!lines.length)return;
    if(mode==='pre')html.push('<pre><code>'+esc(lines.join('\n'))+'</code></pre>');
    else if(mode==='ul'||mode==='ol')html.push('<'+mode+'>'+lines.map(line=>'<li>'+flowInlineText(line)+'</li>').join('')+'</'+mode+'>');
    else html.push('<'+mode+'>'+flowInlineText(lines.join('\n'))+'</'+mode+'>');
    lines=[];
  };
  const append=(type,line)=>{if(type!==mode){flush();mode=type;}lines.push(line);};
  for(const line of raw.split(/\r?\n/)){
    if(/^\s*```/.test(line)){flush();mode=mode==='pre'?'p':'pre';continue;}
    if(mode==='pre'){lines.push(line);continue;}
    if(!line.trim()){flush();mode='p';continue;}
    const bullet=line.match(/^\s*[-*] +(.+)/);
    if(bullet){append('ul',bullet[1]);continue;}
    const numbered=line.match(/^\s*\d{1,3}[.)、] +(.+)/);
    if(numbered){append('ol',numbered[1]);continue;}
    const heading=line.match(/^#{1,6} +(.+)/);
    if(heading){flush();html.push('<h3>'+flowInlineText(heading[1])+'</h3>');mode='p';continue;}
    const quote=line.match(/^> ?(.*)/);
    append(quote?'blockquote':'p',quote?quote[1]:line);
  }
  flush();return html.join('');
}
function flowTurn(job,assets,profiles) {
  const asset=assets.get(job.asset);
  const provider=job.providerName||profiles.get(job.provider)?.name||'AI 助手';
  const attachment=asset&&!asset.deleted?flowButton('asset','<img alt="" src="'+flowThumbnail(asset.id)+'" loading="lazy"><span>图库参考</span>','flow-inline-attachment',asset.id,'title="'+esc(asset.title)+'" aria-label="查看素材 '+esc(asset.title)+'"'):'';
  const pending=['queued','running'].includes(job.status);
  const failed=['failed','interrupted','cancelled'].includes(job.status);
  const answer=job.answer||job.detail||statusNames[job.status];
  const user='<article class="flow-turn" data-turn="'+esc(job.id)+'"><div class="flow-turn-user">'+attachment+'<p>'+esc(job.prompt)+'</p><time>'+when(job.created)+'</time></div>';
  if(!job.answer&&(pending||failed)){
    return user+'<div class="flow-state-row"><div role="'+(failed?'alert':'status')+'" class="flow-reply '+(pending?'pending':'failed')+'">'+
      (pending?'<i class="flow-spinner"></i>':flowIcon('alert'))+'<p>'+esc(answer)+'</p></div><div class="flow-job-actions">'+jobActions(job)+'</div></div></article>';
  }
  return user+'<div class="flow-turn-agent"><div class="flow-answer-head"><span class="flow-agent-glyph">'+flowIcon('spark')+'</span><b>'+esc(provider)+'</b>'+
    (job.model?'<small title="'+esc(job.model)+'">'+esc(job.model)+'</small>':'')+
    (job.kind==='analyze'?'<span class="flow-kind">素材整理</span>':'')+
    (asset&&!asset.deleted&&job.answer?flowButton('flow-use-image',flowIcon('image')+'追问这张','flow-continue',asset.id):'')+
    (job.answer?flowButton('flow-copy',flowIcon('copy'),'flow-mini',job.id,'title="复制回答" aria-label="复制回答"'):'')+'</div>'+
    '<div class="flow-reply">'+(job.answer?flowAnswerText(job.answer):'<p>'+esc(answer)+'</p>')+'</div></div></article>';
}
function displayModel(p) {
  if(p.kind!=='agy')return p.model+' · '+p.name;
  return p.model.replace(/^gemini-(\d+)-([a-z]+)-(low|medium|high|xhigh)$/i,
    (_,version,family,level)=>'Gemini '+version+' '+family[0].toUpperCase()+family.slice(1)+' · '+level[0].toUpperCase()+level.slice(1));
}
function flowConnectionSelect() {
  const profile=flowChatProfile();
  if(!S.profiles.length)return flowButton('new-profile',flowIcon('connect')+'连接模型','flow-model-empty');
  return '<label class="flow-model">'+flowIcon('sliders')+'<select id="flow-model" aria-label="本库对话模型" title="模型仅应用到这个库的对话">'+
    (!profile?'<option value="" selected>选择模型</option>':'')+
    S.profiles.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===profile?.id?'selected':'')+'>'+esc(displayModel(p))+'</option>').join('')+'<option value="manage">管理连接…</option></select></label>';
}
function flowChat() {
  const source=rows().find(a=>a.id===chatSource&&a.mime.startsWith('image/'));
  if(chatSource&&!source){chatSource='';flowRememberSource(S.root,col,'');}
  const thread=flowThreadId(S.root,col);
  const jobsForLibrary=S.jobs.filter(j=>j.collection===col&&(j.threadId||j.thread||'')===thread);
  const historyLimit=flowHistoryLimits.get(flowContext(S.root,col))||flowHistoryPage;
  const recent=jobsForLibrary.slice(0,historyLimit).reverse();
  const pending=jobsForLibrary.find(j=>['running','queued'].includes(j.status));
  const earlier=jobsForLibrary.length>historyLimit?'<div class="flow-earlier">'+flowButton('flow-earlier','载入较早的 '+Math.min(flowHistoryPage,jobsForLibrary.length-historyLimit)+' 条记录')+'</div>':'';
  const assets=new Map(S.assets.map(a=>[a.id,a])),profiles=new Map(S.profiles.map(p=>[p.id,p]));
  const title=col==='portrait'?'人像参考库':'审美积累';
  const profile=flowChatProfile();
  const subtitle=(profile?.kind==='agy'?'Antigravity':profile?.name||'素材对话')+' · '+(col==='portrait'?'人物 · 妆造 · 姿态':'构图 · 色彩 · 质感');
  const header='<header class="flow-chat-head">'+(typeof railClosed!=='undefined'&&railClosed?flowButton('toggle-rail',flowIcon('sidebar'),'flow-mini','','aria-label="展开侧栏"'):'')+
    '<span class="flow-target-icon">'+flowIcon(col)+'</span><div class="flow-head-copy"><h1 id="page-title">'+title+'</h1><p title="'+esc(subtitle)+'">'+esc(subtitle)+'</p></div><div class="flow-head-tools">'+flowConnectionSelect()+
    flowButton('flow-history',flowIcon('history')+flowIcon('down'),'flow-history','','title="历史会话" aria-label="历史会话"'+(pending?' disabled':''))+
    flowButton('flow-new-thread',flowIcon('compose')+'新对话','','',pending||(!jobsForLibrary.length&&!chatText.trim()&&!source)?'disabled':'')+'</div></header>';
  const blank='<div class="flow-chat-empty"><span class="flow-orbit">'+flowIcon('spark')+'</span><h2>想从这些素材里看出什么？</h2><p>拖入图片，或从图库带入素材继续追问。</p><div class="flow-suggestions">'+flowPrompts[col].map(([ic,name],i)=>flowButton('flow-prompt',flowIcon(ic)+name,'',String(i))).join('')+'</div></div>';
  const attached=source?'<div class="flow-attached"><img alt="'+esc(source.title)+'" title="'+esc(source.title)+'" src="'+flowThumbnail(source.id)+'"><span>本次素材</span>'+flowButton('flow-detach',flowIcon('clear'),'flow-mini','','aria-label="移除附图" title="移除附图"')+'</div>':'';
  const sendTitle=!profile?'连接 AI':!chatText.trim()&&source?'整理图片':'发送';
  const send=pending?'<div class="flow-sending"><small>'+esc(pending.detail||statusNames[pending.status])+'</small>'+flowButton('cancel',flowIcon('stop')+'停止','',pending.id)+'</div>':
    flowButton('send',flowIcon(profile?'send':'connect')+'<span>'+sendTitle+'</span>','flow-send primary','','title="回车发送 · Shift + 回车换行" aria-label="'+sendTitle+'"'+(profile&&!chatText.trim()&&!source?' disabled':''));
  const tools='<div class="flow-composer-tools"><div class="flow-attach-tools">'+flowButton('flow-local-image',flowIcon('attach')+'附上图片','flow-tool','','title="导入本机图片到此库并附在对话"')+
    flowButton('flow-paste-image',flowIcon('clipboard')+'粘贴图片','flow-tool')+
    flowButton('flow-pick-image',flowIcon('image')+'图库图片','flow-tool')+'</div>'+send+'</div>';
  return '<section class="flow-chat" aria-label="'+title+'对话">'+header+
    '<div id="flow-chat-stream" class="flow-stream" data-col="'+esc(col)+'" data-thread="'+esc(thread)+'" data-library="'+esc(S.root)+'" tabindex="0" aria-label="对话记录"><div class="flow-stream-inner'+(!jobsForLibrary.length?' no-turns':'')+'">'+
    (recent.length?earlier+recent.map(j=>flowTurn(j,assets,profiles)).join(''):blank)+'</div></div>'+
    '<div class="flow-compose-wrap">'+flowButton('flow-latest',flowIcon('down')+'查看最新','flow-latest','','hidden')+'<div class="flow-composer">'+attached+
    '<textarea rows="2" maxlength="6000" id="chat-text" aria-label="消息" placeholder="输入问题，或拖一张图片到这里">'+esc(chatText)+'</textarea>'+tools+'</div></div></section>';
}
function flowAttachChoices(needle='') {
  const q=needle.trim().toLocaleLowerCase();
  const items=rows().filter(a=>a.mime.startsWith('image/')&&(!q||[a.title,a.category,...a.tags].some(v=>v.toLocaleLowerCase().includes(q))));
  if(!items.length)return '<div class="flow-picker-empty"><span class="flow-orbit">'+flowIcon('image')+'</span><p>'+(q?'没有匹配的图片':'这个资料库还没有图片')+'</p></div>';
  const cards=items.slice(0,flowPickerLimit).map(a=>flowButton('flow-attach','<span class="flow-pick-thumb"><img src="'+flowThumbnail(a.id)+'" loading="lazy" alt=""></span><b>'+esc(a.title)+'</b>','flow-pick-card'+(chatSource===a.id?' chosen':''),a.id,'aria-pressed="'+(a.id===chatSource)+'" title="'+esc(a.title)+'"')).join('');
  return cards+(items.length>flowPickerLimit?flowButton('flow-picker-more','显示更多图片','flow-picker-more'):'');
}
function flowPickImage() {
  flowPickerLimit=72;
  openDialog('选择对话附图','<div class="flow-image-picker"><label><span>'+esc(S.collections[col])+'</span><input id="flow-image-search" type="search" placeholder="搜索图片标题、分类或标签" aria-label="搜索图库图片"></label><div id="flow-pick-list">'+flowAttachChoices()+'</div></div>');
  modal.querySelector('input').focus();
}
function flowProviders() {
  const online=!!current();
  const control=flowButton('flow-mode','本机处理',!online?'chosen':'','local','aria-pressed="'+!online+'"')+
    flowButton('flow-mode','AI 分析服务',online?'chosen':'','ai','aria-pressed="'+online+'"');
  const select='<select id="flow-active-profile" aria-label="当前分析服务"><option value="" '+(!online?'selected':'')+'>本机处理</option>'+
    S.profiles.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===S.active?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select>';
  const prompt=online?'分析和对话使用选定的服务，原件保留在本机。':'拖入的素材保存在本机，可以查重、检索和去白边。';
  const p=current();
  const auto=S.automatic&&S.access.pro&&online;
  return '<section class="flow-providers"><div class="flow-settings-group"><h2>处理方式</h2><div class="flow-mode-control" role="group" aria-label="处理方式">'+control+'</div><p>'+prompt+'</p></div>'+
    '<div class="flow-settings-group"><h2>分析服务设置</h2><div class="flow-pref-line"><label for="flow-active-profile">分析服务</label>'+select+'</div>'+
    (p?'<div class="flow-pref-line"><b>当前模型</b><span>'+esc(p.model)+'</span></div>':'')+
    '<div class="flow-pref-actions">'+flowButton('new-profile',flowIcon('plus')+'添加连接')+(p?flowButton('profile','编辑连接','',p.id)+flowButton('rm-profile','移除连接','quiet',p.id):'')+'</div>'+
    '<p>可接入云端 API、本机模型或已登录的 Antigravity CLI。</p></div>'+
    '<div class="flow-settings-group"><h2>自动整理</h2>'+flowButton('auto','<span class="flow-checkbox">'+(auto?flowIcon('check'):'')+'</span>新图导入后自动识图并分类'+(S.access.pro?'':' · Pro'),'flow-check-control','','role="checkbox" aria-checked="'+Boolean(auto)+'"')+
    '<p>使用当前模型逐张分析，将分类和说明写回对应资料库。</p></div></section>';
}
function flowProfileDialog(id,chosen) {
  const p=S.profiles.find(x=>x.id===id),kind=chosen||p?.kind||'ark';
  const pre=S.presets[kind];if(!pre)return;
  const same=p?.kind===kind,noKey=['ollama','agy'].includes(kind);
  const select='<select id="provider-kind" data-id="'+esc(p?.id||'')+'">'+Object.entries(S.presets).map(([k,v])=>'<option value="'+esc(k)+'" '+(k===kind?'selected':'')+'>'+esc(v.label)+'</option>').join('')+'</select>';
  const keyPrompt=same?'留空保留已存密钥':kind==='compatible'?'按服务要求填写':'输入服务商提供的密钥';
  const details=field('分析服务',select)+field('连接名称','<input maxlength="60" id="provider-name" value="'+esc(same?p.name:pre.label)+'">')+
    (kind==='compatible'?field('服务地址（Base URL）','<input id="provider-base" type="url" placeholder="https://…/v1" value="'+esc(same?p.base:'')+'">'):'')+
    field('模型 ID','<input id="provider-model" maxlength="200" spellcheck="false" aria-label="模型 ID" placeholder="填写账户可用的视觉模型 ID" value="'+esc(same?p.model:'')+'">')+
    (kind==='agy'?'<div class="model-refresh">'+flowButton('refresh-models','刷新订阅可用模型')+'<span id="model-status" role="status"></span></div><datalist id="agy-options"></datalist>':'')+
    (!noKey?field('API Key','<input type="password" autocomplete="off" spellcheck="false" id="provider-key" placeholder="'+keyPrompt+'">','密钥通过系统加密，保存在这台设备。'):'');
  openDialog(p?'编辑分析服务':'添加分析服务','<div class="flow-profile-form"><div class="flow-settings-group"><div class="flow-field-group">'+details+'</div><p>'+esc(pre.hint)+'</p>'+(pre.docs?flowButton('docs','官方设置指南'+flowIcon('arrowUpRight'),'flow-docs',kind):'')+'</div>'+
    '<div class="flow-verify"><p>使用内置色卡测试，按服务商规则计量。</p>'+flowButton('test-profile','测试识图并使用','primary',p?.id||'')+'</div></div>');
  if(kind==='agy'){
    const input=modal.querySelector('#provider-model');
    input.setAttribute('list','agy-options');
    void refreshModels();
  }
}
async function refreshModels(){
  const button=modal.querySelector('[data-action="refresh-models"]');
  const status=modal.querySelector('#model-status');
  const input=modal.querySelector('#provider-model');
  const options=modal.querySelector('#agy-options');
  if(!button||button.disabled)return;
  button.disabled=true;status.textContent='正在读取…';
  try{
    const models=await api['agy-models']();
    if(!button.isConnected)return;
    options.replaceChildren(...models.map(p=>new Option(p.label,p.id)));
    if(!input.value&&!busy)input.value=(models.find(m=>m.id==='gemini-4-hydrogen-low')||models[0]).id;
    status.textContent='已读取 '+models.length+' 个模型';
    const picker=document.createElement('select');
    picker.setAttribute('aria-label','选择订阅模型');
    picker.id='subscription-choices';
    picker.append(new Option('手动输入模型 ID…',''),...models.map(p=>new Option(p.label,p.id)));
    picker.value=models.some(m=>m.id===input.value)?input.value:'';
    const row=input.closest('label');
    const pickerRow=document.createElement('label');
    pickerRow.className='field';
    pickerRow.textContent='订阅模型';
    pickerRow.append(picker);
    function choose(manual){
      row.hidden=!!picker.value;
      if(picker.value)input.value=picker.value;
      else if(manual){input.focus();input.select();}
    }
    picker.addEventListener('change',()=>choose(true));
    picker.disabled=busy;
    options.parentElement.querySelector('#subscription-choices')?.closest('label')?.remove();
    row.before(pickerRow);choose(false);
  }catch(err){status.textContent=err.message;}
  finally{button.disabled=busy;}
}
function captureFlowView() {
  const stream=document.querySelector('#flow-chat-stream');
  if(!stream)return null;
  const latest=stream.scrollHeight-stream.scrollTop-stream.clientHeight<40;
  const edge=stream.getBoundingClientRect().top;
  const anchor=latest?null:Array.from(stream.querySelectorAll('[data-turn]')).find(turn=>turn.getBoundingClientRect().bottom>edge);
  return {last:stream.querySelector('[data-turn]:last-child')?.textContent||'',showLatest:!document.querySelector('.flow-latest')?.hidden,root:stream.dataset.library,col:stream.dataset.col,thread:stream.dataset.thread,top:stream.scrollTop,latest,
    anchor:anchor?.dataset.turn||'',offset:anchor?anchor.getBoundingClientRect().top-edge:0};
}
function restoreFlowView(previous) {
  const stream=document.querySelector('#flow-chat-stream');
  if(!stream)return;
  const same=previous&&previous.col===stream.dataset.col&&previous.root===stream.dataset.library&&previous.thread===stream.dataset.thread;
  if(flowJumpToLatest||!same||previous.latest)stream.scrollTop=stream.scrollHeight;
  else{
    stream.scrollTop=previous.top;
    const anchor=previous.anchor&&stream.querySelector('[data-turn="'+CSS.escape(previous.anchor)+'"]');
    if(anchor)stream.scrollTop+=anchor.getBoundingClientRect().top-stream.getBoundingClientRect().top-previous.offset;
  }
  const latest=document.querySelector('.flow-latest');
  if(latest)latest.hidden=!same||previous.latest||flowJumpToLatest||(!previous.showLatest&&previous.last===(stream.querySelector('[data-turn]:last-child')?.textContent||''));
  flowJumpToLatest=false;
}
async function handleFlowAction(action,value,button) {
  if(S?.root&&page==='chat')flowRememberSource(S.root,col,chatSource);
  if(action==='page'&&value==='chat'&&page!=='chat'&&!chatSource)chatSource=flowSavedSource(S.root,col);
  if(action==='finish'){
    if(flowOpening)return true;
    flowOpening=true;flowSetupError='';render();
    try{
      await api.setup(setupMode);
      page=afterSetup==='ai'?'providers':'gallery';await sync();
      if(afterSetup==='ai')flowProfileDialog();
    }catch(error){flowSetupError=error.message;}
    finally{flowOpening=false;if(!S.root)render();}
    return true;
  }
  if(action==='next'||action==='back'||action==='choose-new'||action==='choose-open')flowSetupError='';
  if(action==='refresh-models'){await refreshModels();return true;}
  if(action==='test-profile'){
    if(busy){toast('正在验证连接，请稍候。');return true;}
    const form=modal.querySelector('.flow-profile-form');
    if(!form)return true;
    const fieldValue=name=>form.querySelector('#provider-'+name)?.value||'';
    const config={id:value,kind:fieldValue('kind'),base:fieldValue('base'),name:fieldValue('name'),model:fieldValue('model').trim(),key:fieldValue('key')};
    const errorBox=modal.querySelector('.err');
    if(!config.model){errorBox.textContent='请填写账户可用的视觉模型 ID。';form.querySelector('#provider-model').focus();return true;}
    errorBox.textContent='';busy=true;
    const token=dialogSeq,controls=Array.from(form.querySelectorAll('button,input,select'));
    form.setAttribute('aria-busy','true');controls.forEach(el=>{el.disabled=true;});button.textContent='正在验证识图…';
    try{
      await api.connect(config);
      if(token===dialogSeq&&modal.open)closeDialog();
      toast('测试色卡识别成功，连接已保存。');
    }catch(error){
      if(token===dialogSeq&&modal.open){errorBox.textContent=error.message;errorBox.scrollIntoView({block:'nearest'});}
      else toast(error.message);
    }finally{
      busy=false;form.removeAttribute('aria-busy');form.querySelectorAll('button,input,select').forEach(el=>{el.disabled=false;});button.textContent='测试识图并使用';
    }
    return true;
  }
  if(action==='flow-mode'){
    if(value==='local'){if(S.active)await api.select('');}
    else if(!current()&&S.profiles.length)await api.select(S.profiles[0].id);
    else if(!current())flowProfileDialog();
    return true;
  }
  if(action==='flow-latest'){
    const stream=document.querySelector('#flow-chat-stream');if(stream)stream.scrollTop=stream.scrollHeight;
    if(button)button.hidden=true;return true;
  }
  if(action==='flow-earlier'){
    const key=flowContext(S.root,col),stream=document.getElementById('flow-chat-stream');
    const previous=stream.scrollHeight,top=stream.scrollTop;
    flowHistoryLimits.set(key,(flowHistoryLimits.get(key)||flowHistoryPage)+flowHistoryPage);
    render();const next=document.getElementById('flow-chat-stream');
    if(next){next.scrollTop=next.scrollHeight-previous+top;next.focus({preventScroll:true});}return true;
  }
  if(action==='flow-picker-more'){
    const list=modal.querySelector('#flow-pick-list'),prior=flowPickerLimit;
    flowPickerLimit+=72;list.innerHTML=flowAttachChoices(modal.querySelector('#flow-image-search').value);
    list.querySelectorAll('.flow-pick-card')[prior]?.focus();return true;
  }
  if(action==='flow-pick-image'){flowPickImage();return true;}
  if(action==='flow-prompt'){
    const prompt=flowPrompts[col]?.[Number(value)]?.[2];
    if(!prompt)return true;
    const input=document.querySelector('#chat-text');
    if(input){input.value=[input.value,prompt].filter(Boolean).join('\n').slice(0,6000);input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();input.setSelectionRange(input.value.length,input.value.length);}
    return true;
  }
  if(action==='flow-attach'||action==='flow-use-image'||action==='flow-detach'){
    chatSource=action==='flow-detach'?'':value;flowRememberSource(S.root,col,chatSource);
    if(modal.open)closeDialog();render();document.querySelector('#chat-text')?.focus();return true;
  }
  if(action==='flow-history'){
    const thread=flowThreadId(S.root,col);
    const list=flowHistory().map(t=>flowButton('flow-select-thread','<span>'+esc(t.title)+'</span><small>'+when(t.time)+'</small>'+(t.id===thread?flowIcon('check'):''),t.id===thread?'chosen':'',t.id,'aria-pressed="'+(t.id===thread)+'"')).join('');
    openDialog('历史会话','<div class="flow-history-list">'+list+'</div>');return true;
  }
  if(action==='flow-new-thread'||action==='flow-select-thread'){
    await flowSelectThread(action==='flow-new-thread'?crypto.randomUUID():value);return true;
  }
  if(action==='flow-local-image'||action==='flow-paste-image'){
    const target=col,library=S.root,thread=flowThreadId(S.root,col);
    const id=await api[action==='flow-local-image'?'attach-image':'paste-image'](target);
    if(id&&S.root===library){
      flowRememberSource(library,target,id,thread);await sync();
      if(page==='chat'&&col===target&&S.root===library&&thread===flowThreadId(library,target)){chatSource=id;render();document.querySelector('#chat-text')?.focus();toast('图片已加入图库，并附在本条消息。');}
    }
    return true;
  }
  if(action==='flow-copy'){await api['copy-answer'](value);toast('回答已复制。');return true;}
  if(action==='auto'&&S.access.pro&&!current()){flowProfileDialog();return true;}
  if(action==='chat-col'){
    if(value===col&&page==='chat')return true;
    col=value;
    chatSource=flowSavedSource(S.root,col);search='';filter='全部';
    await switchPage('chat');return true;
  }
  if(action==='send'&&flowChatProfile()){
    const target=col,library=S.root,raw=chatText,thread=flowThreadId(S.root,col),profile=flowChatProfile();
    const source=chatSource,key=flowContext(library,target,thread),revision=flowDraftVersion(library,target,thread);
    if(flowSending.has(key)||S.jobs.some(j=>j.collection===target&&(j.threadId||j.thread||'')===thread&&['queued','running'].includes(j.status)))return true;
    if(!raw.trim()&&!chatSource){document.querySelector('#chat-text')?.focus();return true;}
    flowSending.add(key);flowJumpToLatest=true;
    try{
      if(raw.trim())await api.chat(target,chatSource,raw.trim(),profile.id,thread);
      else await api.analyze(target,[chatSource],profile.id,thread);
      if(S.root===library&&source&&flowSavedSource(library,target,thread)===source){
        flowRememberSource(library,target,'',thread);
        if(page==='chat'&&col===target&&flowThreadId(library,target)===thread&&chatSource===source)chatSource='';
      }
      if(S.root===library&&revision===flowDraftVersion(library,target,thread)){
        if(page==='chat'&&col===target&&flowThreadId(library,target)===thread)chatText='';
        await api.draft(target,'',thread);
      }
      await sync();
      if(page==='chat'&&col===target&&S.root===library&&flowThreadId(library,target)===thread){
        const stream=document.querySelector('#flow-chat-stream');
        if(stream)stream.scrollTop=stream.scrollHeight;
        document.querySelector('#chat-text')?.focus({preventScroll:true});
      }
    }finally{flowSending.delete(key);}
    return true;
  }
  return false;
}
document.addEventListener('scroll',event=>{
  const stream=event.target;
  if(stream?.id==='flow-chat-stream'&&stream.scrollHeight-stream.scrollTop-stream.clientHeight<40){
    const latest=document.querySelector('.flow-latest');if(latest)latest.hidden=true;
  }
},true);
document.addEventListener('input',event=>{
  if(event.target.id==='chat-text'&&S?.root){
    flowDraftVersions.set(flowContext(S.root,col),flowDraftVersion(S.root,col)+1);
    const send=document.querySelector('.flow-send'),profile=flowChatProfile();
    const newThread=document.querySelector('[data-action="flow-new-thread"]');
    if(newThread){const jobs=S.jobs.filter(job=>job.collection===col&&(job.threadId||job.thread||'')===flowThreadId(S.root,col));newThread.disabled=jobs.some(job=>['running','queued'].includes(job.status))||(!event.target.value.trim()&&!chatSource&&!jobs.length);}
    if(send&&profile){
      const ready=event.target.value.trim();send.disabled=!ready&&!chatSource;
      const label=!ready&&chatSource?'整理图片':'发送';send.querySelector('span').textContent=label;send.setAttribute('aria-label',label);
    }
  }
  if(event.target.id==='flow-image-search'){
    flowPickerLimit=72;const list=document.querySelector('#flow-pick-list');if(list)list.innerHTML=flowAttachChoices(event.target.value);
  }
});
document.addEventListener('change',event=>{
  if(event.target.id==='flow-active-profile'){api.select(event.target.value).catch(errorMsg);return;}
  if(event.target.id!=='flow-model')return;
  const select=event.target;
  if(select.value==='manage'){switchPage('providers').catch(errorMsg);return;}
  flowSetSetting('vault:chat-profile:'+S.root+'\n'+col,select.value);
  render();document.getElementById('flow-model')?.focus({preventScroll:true});
});
document.addEventListener('keydown',event=>{
  if(event.key!=='Enter'||event.isComposing||event.keyCode===229||!event.target.matches('.flow-profile-form input'))return;
  event.preventDefault();if(!event.repeat)modal.querySelector('[data-action="test-profile"]')?.click();
});
document.addEventListener('dragover',event=>{
  if(page==='chat'&&!modal.open&&event.dataTransfer?.types.includes('Files')&&event.target.closest('.flow-chat')){
    event.preventDefault();document.querySelector('.flow-chat')?.classList.add('dragging');
  }
});
document.addEventListener('dragleave',event=>{
  if(!event.relatedTarget?.closest?.('.flow-chat'))document.querySelector('.flow-chat')?.classList.remove('dragging');
});
document.addEventListener('drop',async event=>{
  const chat=event.target.closest('.flow-chat');
  if(!chat||page!=='chat'||modal.open||typeof api.attachDrop!=='function')return;
  event.preventDefault();chat.classList.remove('dragging');
  const files=Array.from(event.dataTransfer?.files||[]);
  if(!files.length)return;
  if(files.length!==1){toast('每条消息可以附一张图片，请拖入一张。');return;}
  const target=col,library=S.root,thread=flowThreadId(S.root,col);
  try{
    const id=await api.attachDrop(files[0],target);
    if(id&&S.root===library){
      flowRememberSource(library,target,id,thread);await sync();
      if(page==='chat'&&col===target&&S.root===library&&thread===flowThreadId(library,target)){chatSource=id;render();document.querySelector('#chat-text')?.focus();toast('图片已加入图库，并附在本条消息。');}
    }
  }catch(error){errorMsg(error);}
});
