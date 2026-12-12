'use strict';
const {app,BrowserWindow,ipcMain,dialog,protocol,net,shell,Menu,nativeImage,safeStorage,clipboard,session,nativeTheme}=require('electron');
const fs=require('node:fs'),fsp=fs.promises,path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const {Library,collections,categories,formats,checkCollection,atomicJSON,short,webAddress}=require('./library.cjs');
const {localTool}=require('./media-tools.cjs');
const {presets,profile,ask,instruction,subscriptionModels}=require('./providers.cjs');
const {access,activate,startTrial,requireFeature}=require('./access.cjs');
const {createCapture}=require('./capture.cjs');
const sampleCatalog=require('./media/samples/catalog.json');
const appID='studio.sansanye.vault.public';
app.setName('Sansan Vault');
nativeTheme.themeSource='dark';
app.setAppUserModelId(appID);
const customProfile=app.commandLine.getSwitchValue('user-data-dir');
app.setPath('userData',path.isAbsolute(customProfile)?customProfile:path.join(app.getPath('appData'),'Sansan Vault Public'));
const libraryHome=app.commandLine.getSwitchValue('library-home');
const defaultRoot=path.join(path.isAbsolute(libraryHome)?libraryHome:app.getPath('documents'),'Sansan Vault Library');
protocol.registerSchemesAsPrivileged([{scheme:'vault-media',privileges:{standard:true,secure:true,stream:true,supportFetchAPI:true,corsEnabled:true}}]);
const indexFile=path.join(__dirname,'index.html'),homeURL=pathToFileURL(indexFile).href;
let win, tray, lib, settings, configFile, bootError='', running, worker=false, quitting=false,selectedDir=null,importing=false;
let captureStartup=false;
const delivery=require('./delivery.cjs').createDelivery({
  foreground:()=>quitting||!!(win&&!win.isDestroyed()&&win.isVisible()&&win.isFocused()&&!win.isMinimized()),
  open:id=>{
    if(!lib?.job(id))return;
    ensureWindow();
    if(process.platform==='darwin'){app.show();app.focus({steal:true});}
    const target=win.webContents;
    const send=()=>{
      if(target.isDestroyed())return;
      win.show();win.focus();target.send('open-job',id);
    };
    if(target.isLoadingMainFrame())target.once('did-finish-load',send);else send();
  }
});
const capture=createCapture({
  app,shell,dialog,settings:()=>settings,update,register:registerHandler,library:needLibrary,changed,window:()=>win,
  emit:value=>{if(win&&!win.isDestroyed())win.webContents.send('capture-result',value);},
  notify:(title,body)=>{const {Notification}=require('electron');if(Notification.isSupported())new Notification({title,body}).show();}
});
function persist(next){atomicJSON(configFile,next);settings=next;}
function update(changes){persist({...settings,...changes});changed();}
function changed(){if(win&&!win.isDestroyed())win.webContents.send('changed');}
function needLibrary(){if(!lib)throw Error('请先创建或打开图库。');return lib;}
function snapshot(){
  return {version:app.getVersion(),root:lib?.root||'',remembered:settings.root||'',defaultRoot,
    bootError,trayTarget:settings.trayTarget||'aesthetic',showDock:settings.showDock!==false,browserCapture:capture.state(),collections,categories,presets,profiles:settings.profiles,active:settings.active,automatic:settings.automatic,
    assets:lib?.assets().map(({object,hash,...a})=>a)||[],jobs:lib?.jobs()||[],access:access(settings),importing};
}
function ensureWindow(){
  if(!win||win.isDestroyed()){
    win=new BrowserWindow({width:1120,height:772,minWidth:860,minHeight:610,backgroundColor:'#15171b',show:false,
      title:'Sansan Vault Drop · 内测版',icon:path.join(__dirname,'media/icon.png'),autoHideMenuBar:true,
      webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,webviewTag:false}});
    win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    win.webContents.on('will-navigate',e=>e.preventDefault());
    win.on('blur',delivery.resume);
    win.on('hide',delivery.resume);
    win.on('focus',delivery.suspend);
    win.on('close',e=>{if(!quitting){e.preventDefault();win.hide();}});
    win.once('ready-to-show',()=>{if(!captureStartup||!lib)win.show();captureStartup=false;});win.loadFile(indexFile);
  }else {win.show();if(win.isMinimized())win.restore();win.focus();}
}
function route(collection){ensureWindow();win.webContents.send('collection',collection);}
function registerHandler(name,fn){
  ipcMain.handle(name,async(event,...args)=>{
    if(!win||event.sender!==win.webContents||event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==homeURL)throw Error('请求来源无效。');
    try{return {ok:true,value:await fn(...args)};}catch(e){return {ok:false,error:short(e.message,500)||'操作失败。'};}
  });
}
async function chooseFolder(title){const result=await dialog.showOpenDialog(win,{title,properties:['openDirectory','createDirectory']});return result.canceled?null:result.filePaths[0];}

const thumbnails=new Map(), pendingThumbnails=new Map(), thumbnailWaiters=[];
let thumbnailBytes=0, thumbnailWorkers=0;
async function thumbnailFor(file) {
  const cached=thumbnails.get(file);
  if(cached) {
    thumbnails.delete(file);thumbnails.set(file,cached);
    return cached;
  }
  if(pendingThumbnails.has(file)) return pendingThumbnails.get(file);
  const job=(async()=>{
    if(thumbnailWorkers>=3) await new Promise(resolve=>thumbnailWaiters.push(resolve));
    else thumbnailWorkers++;
    try {
      const thumb=await nativeImage.createThumbnailFromPath(file,{width:256,height:256});
      if(thumb.isEmpty())return null;
      const bytes=thumb.toPNG();
      if(!bytes.length)return null;
      thumbnails.set(file,bytes);thumbnailBytes+=bytes.length;
      while(thumbnailBytes>32*1024*1024&&thumbnails.size) {
        const oldest=thumbnails.keys().next().value;
        thumbnailBytes-=thumbnails.get(oldest).length;thumbnails.delete(oldest);
      }
      return bytes;
    } catch {return null;}
    finally {
      const next=thumbnailWaiters.shift();
      if(next)next();else thumbnailWorkers--;
    }
  })();
  pendingThumbnails.set(file,job);
  try {return await job;} finally {pendingThumbnails.delete(file);}
}
async function readKey(p){
  const encrypted=settings.keys[p.id];if(!encrypted)return '';
  try{return (await safeStorage.decryptStringAsync(Buffer.from(encrypted,'base64'))).result;}
  catch{throw Error('系统密钥存储暂不可用，请解锁系统账户或重新填写 Key。');}
}
function mediaImage(asset){
  if(!asset.mime.startsWith('image/'))throw Error('此操作需要图片。');
  const f=lib.file(asset);if(fs.statSync(f).size>60*1024*1024)throw Error('图片超过 60 MB，请先缩小再分析。');
  let pic=nativeImage.createFromPath(f);
  if(pic.isEmpty())throw Error('无法解码这张图片，请尝试 PNG、JPEG 或 WebP。');
  const {width,height}=pic.getSize();
  if(Math.max(width,height)>2048)pic=pic.resize(width>=height?{width:2048}:{height:2048});
  return pic.toJPEG(90);
}
function selected(id=settings.active){const p=settings.profiles.find(x=>x.id===id);if(!p)throw Error('请先在 AI 连接中添加并选择服务。');return p;}
function validThread(threadId='') {
  if(threadId!=='' && !(typeof threadId==='string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(threadId)))throw Error('无效的会话。');
  return threadId;
}
function draftKey(col,threadId) {checkCollection(col);return validThread(threadId)?col+'/'+threadId:col;}
function queue(collection,ids,kind,prompt,profileId,threadId=''){
  validThread(threadId);
  const p=selected(profileId);const source=needLibrary();
  if(kind==='analyze'){
    const unique=[...new Set(ids)];if(!unique.length)throw Error('请选择至少一张图片。');
    if(unique.length>1)requireFeature(settings,'batch');
    const valid=unique.map(id=>source.asset(id));
    if(valid.some(a=>a.collection!==collection||a.deleted||!a.mime.startsWith('image/')))throw Error('请选择当前资料库里的图片。');
    source.db.exec('BEGIN IMMEDIATE');try{for(const a of valid)source.addJob(collection,a.id,p,kind,'分析图片并整理分类',threadId);source.db.exec('COMMIT');}catch(e){source.db.exec('ROLLBACK');throw e;}
  }else{
    const message=short(prompt,6000);if(!message)throw Error('请输入问题。');
    source.addJob(collection,ids[0]||null,p,'chat',message,threadId);
  }
  changed();void drain();
}
async function drain(){
  if(worker||!lib||quitting)return;worker=true;
  try{
    let job;
    while(!quitting&&(job=lib.next())){
      const source=lib;const controller=new AbortController();running={id:job.id,controller};
      try{
        const config=JSON.parse(job.config);
        const live=settings.profiles.find(x=>x.id===config.id&&x.rev===config.rev);
        if(!live)throw Error('原连接已更改或移除。可选择当前服务重新提交。');
        source.status(job.id,'running','正在准备素材');changed();delivery.report(job.id,collections[job.collection],'running','正在准备素材');
        const asset=job.asset?source.asset(job.asset):null;
        if(asset && (asset.deleted || asset.collection!==job.collection))throw Error('素材已移除或不在当前资料库。');
        const image=asset?mediaImage(asset):null;
        const history=job.kind==='chat'?source.db.prepare("SELECT prompt,answer FROM jobs WHERE collection=? AND status='done' AND threadId=? AND rowid<(SELECT rowid FROM jobs WHERE id=?) ORDER BY rowid DESC LIMIT 5")
          .all(job.collection,job.threadId,job.id).reverse().map(h=>[h.prompt.slice(0,1100),h.answer.slice(0,1700)]):[];
        const key=await readKey(live);
        if(controller.signal.aborted)throw Error('已取消。');
        source.status(job.id,'running','等待 '+live.name+' 返回结果');changed();delivery.report(job.id,collections[job.collection],'running','等待 '+live.name+' 返回结果');
        const answer=await ask(live,key,instruction(job,history,asset),image,controller.signal);
        if(!controller.signal.aborted)source.complete(job,answer,(id,op)=>localTool(source,id,op,{},nativeImage));
      }catch(e){
        if(!controller.signal.aborted)source.status(job.id,'failed',short(e.message,320));
      }finally{
        running=null;changed();
        if(!quitting)delivery.report(job.id,collections[job.collection],source.job(job.id).status);
      }
    }
  }finally{worker=false;}
}
async function importFiles(files,collection,parent=null,{automatic=true,sampleFields=null}={}){
  checkCollection(collection);const source=needLibrary();if(importing)throw Error('上一批素材仍在导入。');
  importing=true;changed();let added=0,duplicates=0;const errors=[],images=[],ids=[];
  try{
    for(const file of files){
      try{const row=await source.importFile(file,collection,parent,sampleFields?.get(file));ids.push(row.id);if(row.duplicate)duplicates++;else{added++;if(source.asset(row.id).mime.startsWith('image/'))images.push(row.id);}}
      catch(e){errors.push(path.basename(file)+' · '+short(e.message,140));}
    }
    if(automatic&&!parent&&images.length&&settings.automatic&&settings.active&&access(settings).pro){queue(collection,images,'analyze');}
    return {added,duplicates,errors,ids};
  }finally{importing=false;changed();}
}
async function readClipboardInto(col,onlyImage){
  checkCollection(col);const library=needLibrary();
  const image=clipboard.readImage();
  if(!image.isEmpty()){
    const size=image.getSize();
    if(size.width*size.height>40_000_000) throw Error('请将超大图片作为文件拖入图库。');
    const dir=await fsp.mkdtemp(path.join(os.tmpdir(),'vault-paste-'));
    try {
      const file=path.join(dir,'剪贴板图片.png');await fsp.writeFile(file,image.toPNG());
      if(lib!==library)throw Error('图库已切换，请在当前图库重新粘贴。');
      const result=await importFiles([file],col,null,{automatic:!onlyImage});
      if(!result.ids[0])throw Error(result.errors[0]||'不能读取剪贴板图片。');
      return onlyImage?result.ids[0]:result;
    } finally{await fsp.rm(dir,{recursive:true,force:true});}
  }
  if(onlyImage)throw Error('剪贴板里没有图片。');
  const result=library.link(col,clipboard.readText().trim());changed();
  return {ids:[result.id],added:result.duplicate?0:1,duplicates:result.duplicate?1:0,errors:[]};
}
const imageExts=Object.keys(formats).filter(ext=>formats[ext].startsWith('image/'));
async function attachFile(file,col){
  if(!file || !path.isAbsolute(file) || !imageExts.includes(path.extname(file).slice(1).toLowerCase())) throw Error('请选择一张支持的图片。');
  const result=await importFiles([file],col,null,{automatic:false});
  if(!result.ids.length)throw Error(result.errors[0]||'读取图片失败。');
  return result.ids[0];
}
function events(){
  registerHandler('quit',()=>{setImmediate(()=>app.quit());});
  registerHandler('tray-target',id=>update({trayTarget:checkCollection(id)}));
  registerHandler('paste-image',col=>readClipboardInto(col,true));
  registerHandler('paste',col=>readClipboardInto(col,false));
  registerHandler('copy-link',id=>{const a=needLibrary().asset(id);if(a.deleted||!a.source)throw Error('没有可复制的网址。');clipboard.writeText(webAddress(a.source));});
  registerHandler('show-dock',async enabled=>{
    if(process.platform!=='darwin')return;
    if(enabled)await app.dock.show();else app.dock.hide();
    update({showDock:!!enabled});
  });
  registerHandler('study',(col,ids,prompt)=>{
    checkCollection(col);const source=needLibrary(),profile=selected();
    if(!Array.isArray(ids)||!ids.length||ids.length>12)throw Error('请选择 1–12 张图片。');
    const unique=[...new Set(ids)];if(unique.length>1)requireFeature(settings,'batch');
    const message=short(prompt,5000)||'说明可复用的画面细节，给出图中可见的依据。';
    source.db.exec('BEGIN IMMEDIATE');
    try{for(const id of unique){const asset=source.asset(id);if(asset.deleted||asset.collection!==col||!asset.mime.startsWith('image/'))throw Error('请重新选择当前资料库里的图片。');source.addJob(col,id,profile,'chat',message);}
      source.db.exec('COMMIT');}catch(e){source.db.exec('ROLLBACK');throw e;}
    changed();void drain();
  });
  registerHandler('attach-image',async col=>{
    checkCollection(col);const source=needLibrary();
    const choice=await dialog.showOpenDialog(win,{title:'选择对话附图',properties:['openFile'],filters:[{name:'图片',extensions:imageExts}]});
    if(choice.canceled||!choice.filePaths.length)return null;
    if(lib!==source)throw Error('图库已切换，请在当前图库重新附图。');
    return attachFile(choice.filePaths[0],col);
  });
  registerHandler('attach-drop',(file,col)=>attachFile(file,col));
  registerHandler('copy-answer',id=>{
    const answer=needLibrary().job(id)?.answer;
    if(!answer)throw Error('这条回复暂时没有可复制的内容。');
    clipboard.writeText(answer);
  });
  registerHandler('show-root',async()=>{const error=await shell.openPath(needLibrary().root);if(error)throw Error(error);});

  registerHandler('state',snapshot);
  registerHandler('document-preview',id=>needLibrary().documentPreview(id));
  registerHandler('choose-library',async(mode)=>{
    const chosen=await chooseFolder(mode==='open'?'打开含 vault.json 的公开版图库':'选择存放图库的位置');if(!chosen)return null;
    selectedDir={mode,root:mode==='open'?chosen:path.join(chosen,'Sansan Vault Library')};return selectedDir.root;
  });
  registerHandler('setup',(mode)=>{
    if(lib)throw Error('当前图库已打开。');
    const root=selectedDir?.root||defaultRoot;
    if(mode==='open'&&selectedDir?.mode!=='open')throw Error('请先选择已有图库。');
    const next=new Library(root,mode!=='open');try{if(mode==='open')next.pausePending();persist({...settings,root});}catch(e){next.db.close();throw e;}
    lib=next;bootError='';selectedDir=null;changed();void drain();return snapshot();
  });
  registerHandler('switch-library',async()=>{
    const root=await chooseFolder('打开另一个含 vault.json 的图库或完整备份');if(!root||root===lib?.root)return false;
    if(worker||importing||lib?.next())throw Error('请等待当前导入和处理任务结束后再切换。');
    const next=new Library(root,false);try{delivery.clear();next.pausePending();persist({...settings,root,automatic:false,drafts:{}});}catch(e){next.db.close();throw e;}
    const previous=lib;lib=next;previous?.db.close();changed();void drain();return true;
  });
  registerHandler('pick',async collection=>{
    const r=await dialog.showOpenDialog(win,{properties:['openFile','multiSelections'],filters:[{name:'素材',extensions:Object.keys(formats)}]});
    return r.canceled?null:importFiles(r.filePaths,collection);
  });
  registerHandler('drop',(files,col)=>{if(!Array.isArray(files)||files.length>300)throw Error('每批最多 300 个文件。');return importFiles(files,col);});
  registerHandler('example',col=>{
    checkCollection(col);
    const samples=new Map(sampleCatalog.filter(work=>work.collection===col).reverse().map(work=>[
      path.join(__dirname,'media','samples',work.file),
      {title:work.title,category:work.category,tags:work.tags,source:work.source,
        note:work.note+'\n\n'+work.artist+' · '+work.year+'\n'+work.originalTitle+'\n芝加哥艺术博物馆 · CC0 1.0'}
    ]));
    return importFiles([...samples.keys()],col,null,{automatic:false,sampleFields:samples});
  });
  registerHandler('link',(col,url)=>{const r=needLibrary().link(col,url);changed();return r;});
  registerHandler('edit',(id,v)=>{needLibrary().edit(id,v);changed();});
  registerHandler('trash',(ids,restore)=>{
    const source=needLibrary();
    source.trash(ids,restore===true);
    if(!restore&&running&&source.job(running.id)?.status==='cancelled')running.controller.abort();
    changed();
  });
  registerHandler('reveal',id=>{const a=needLibrary().asset(id);shell.showItemInFolder(lib.file(a));});
  registerHandler('open-link',async id=>{const a=needLibrary().asset(id);if(a.source) await shell.openExternal(webAddress(a.source));});
  registerHandler('backup',async()=>{const dest=await chooseFolder('选择图库备份的位置');return dest?needLibrary().backup(dest):null;});
  registerHandler('docs',kind=>{if(Object.hasOwn(presets,kind)&&presets[kind].docs)return shell.openExternal(presets[kind].docs);});
  registerHandler('connect',async input=>{
    const prior=settings.profiles.find(x=>x.id===input.id),p=profile({...input,id:prior?.id||crypto.randomUUID()});
    let key=short(input.key,4096);const needsKey=!['ollama','agy'].includes(p.kind);
    if(needsKey&&!key&&prior&&prior.kind===p.kind&&prior.base===p.base)key=await readKey(prior);
    if(needsKey&&!key&&p.kind!=='compatible')throw Error('请输入该服务的 API Key。');
    if(!needsKey)key='';
    const colors=[['蓝','blue',Buffer.from([230,52,15,255])],['红','red',Buffer.from([20,22,235,255])]];
    const [color,en,px]=colors[crypto.randomInt(colors.length)];
    const probe=nativeImage.createFromBitmap(Buffer.alloc(96*96*4,px),{width:96,height:96}).toJPEG(95);
    const reply=await ask(p,key,'仔细看这张纯色图片。它主要是什么颜色？只写一个颜色词，可以用中文或英文。',probe);
    if(!reply.toLowerCase().includes(en)&&!reply.includes(color))throw Error('服务返回了文本，但没有正确识别测试色卡。请核对视觉模型 ID。');
    const keys={...settings.keys};delete keys[p.id];
    if(key){if(!await safeStorage.isAsyncEncryptionAvailable())throw Error('系统密钥存储不可用，未保存 API Key。');keys[p.id]=(await safeStorage.encryptStringAsync(key)).toString('base64');}
    const saved={...p,rev:crypto.randomUUID()};update({profiles:[...settings.profiles.filter(x=>x.id!==p.id),saved],keys,active:p.id,automatic:settings.automatic&&settings.active===p.id&&prior?.base===p.base&&prior?.kind===p.kind});
    return saved;
  });
  registerHandler('select',id=>{if(id&&!settings.profiles.some(x=>x.id===id))throw Error('找不到此连接。');if(settings.active!==(id||''))update({active:id||'',automatic:false});});
  registerHandler('disconnect',id=>{const keys={...settings.keys};delete keys[id];update({keys,profiles:settings.profiles.filter(x=>x.id!==id),...(settings.active===id?{active:'',automatic:false}:{})});});
  registerHandler('automatic',on=>{if(on){requireFeature(settings,'automatic');selected();}update({automatic:!!on});});
  registerHandler('analyze',(col,ids,profile,thread)=>queue(checkCollection(col),ids,'analyze','',profile,thread));
  registerHandler('chat',(col,id,text,profile,thread)=>queue(checkCollection(col),id?[id]:[],'chat',text,profile,thread));
  registerHandler('job',(id,action)=>{
    const j=needLibrary().job(id);if(!j)throw Error('找不到任务。');
    if(action==='cancel'&&['queued','running'].includes(j.status)){lib.status(id,'cancelled','用户取消');if(running?.id===id)running.controller.abort();}
    else if(action==='retry'&&['failed','interrupted','cancelled'].includes(j.status)){
      const conf=JSON.parse(j.config);
      if(!settings.profiles.some(p=>p.id===conf.id&&p.rev===conf.rev))throw Error('原连接配置已变化，请用当前服务重新提交。');
      lib.status(id,'queued');void drain();
    }changed();
  });
  registerHandler('trial',()=>{startTrial(settings,update);});
  registerHandler('activate',code=>{activate(settings,code,update);});
  registerHandler('copy-device',()=>clipboard.writeText(settings.device));
  registerHandler('draft',(col,value,thread)=>{const key=draftKey(col,thread);const map={...settings.drafts};if(value)map[key]=String(value).slice(0,6000);else delete map[key];persist({...settings,drafts:map});});
  registerHandler('draft-read',(col,thread)=>settings.drafts?.[draftKey(col,thread)]||'');
  registerHandler('agy-models',subscriptionModels);
  registerHandler('copy-other',id=>{
    const result=needLibrary().copyOther(id);
    changed();
    return result;
  });
  function processMedia(id,op,options){
    const result=localTool(needLibrary(),id,op,options,nativeImage);
    if(result.added)changed();
    return result;
  }
  registerHandler('media-tool',processMedia);
  registerHandler('trim',id=>processMedia(id,'trim').ids[0]);
}
if(!app.requestSingleInstanceLock())app.quit();
else{
  app.on('open-url',(event,url)=>{event.preventDefault();if(capture.accept(url)&&!app.isReady())captureStartup=true;});
  captureStartup=process.argv.slice(1).some(arg=>capture.accept(arg));
  app.on('second-instance',(_event,argv)=>{if(!argv.some(arg=>capture.accept(arg)))ensureWindow();});app.on('activate',()=>{if(app.isReady())ensureWindow();});
  app.on('before-quit',()=>{quitting=true;delivery.clear();if(running){lib.status(running.id,'interrupted','退出时中断，可重试');running.controller.abort();}});
  app.whenReady().then(()=>{
    const dir=app.getPath('userData');fs.mkdirSync(dir,{recursive:true});configFile=path.join(dir,'settings.json');
    settings=fs.existsSync(configFile)?JSON.parse(fs.readFileSync(configFile)): {device:crypto.randomUUID(),profiles:[],keys:{},active:'',root:'',automatic:false};
    persist(settings);
    if(settings.root){try{lib=new Library(settings.root,false);}catch(e){bootError=e.message;}}
    session.defaultSession.setPermissionRequestHandler((_,__,cb)=>cb(false));
    protocol.handle('vault-media',async req=>{
      try{const u=new URL(req.url);if(!['asset','thumb'].includes(u.hostname))throw Error();const a=needLibrary().asset(u.pathname.slice(1));
        if(!a.mime.startsWith('image/')&&!a.mime.startsWith('video/'))throw Error();
        const file=lib.file(a);
        if(u.hostname==='thumb'&&a.mime.startsWith('image/')) {
          const bytes=await thumbnailFor(file);
          if(bytes) return new Response(bytes,{headers:{'Content-Type':'image/png'}});
        }
        const response=await net.fetch(pathToFileURL(file).href,{headers:req.headers.has('Range')?{Range:req.headers.get('Range')}:{}});
        if(!a.mime.startsWith('video/'))return response;
        const headers=new Headers(response.headers);
        headers.set('Access-Control-Allow-Origin','null');
        return new Response(response.body,{status:response.status,headers});
      }catch{return new Response('素材不可读取',{status:404});}
    });
    if(process.platform==='darwin'&&settings.showDock===false)app.dock.hide();
    events();ensureWindow();capture.wire();
    tray=require('./tray-panel.cjs').createDropTray({preferences:()=>settings,update,library:needLibrary,
      importFiles,changed,route,ensureWindow,formats});
    Menu.setApplicationMenu(Menu.buildFromTemplate([...(process.platform==='darwin'?[{role:'appMenu'}]:[]),{role:'editMenu'},{role:'windowMenu'}]));
    void drain();
  }).catch(e=>{dialog.showErrorBox('Sansan Vault 未能启动',e.message);app.quit();});
}
