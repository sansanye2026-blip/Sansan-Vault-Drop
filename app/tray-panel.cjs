'use strict';
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {performance}=require('node:perf_hooks');
const {BrowserWindow,Menu,Tray,nativeImage,screen,ipcMain,dialog,app}=require('electron');

const labels={portrait:'人像参考库',aesthetic:'审美积累'};
const panelFile=path.join(__dirname,'tray-panel.html');
const panelURL=pathToFileURL(panelFile).href;
const panelSize={width:236,height:148};

function panelPosition(anchor,area) {
  const clamp=(value,min,max)=>Math.round(Math.max(min,Math.min(value,max)));
  const below=anchor.y+anchor.height+8;
  let y=below;
  if(below+panelSize.height>area.y+area.height-4) y=anchor.y-panelSize.height-8;
  return {x:clamp(anchor.x+(anchor.width-panelSize.width)/2,area.x+4,area.x+area.width-panelSize.width-4),
    y:clamp(y,area.y+4,area.y+area.height-panelSize.height-4),...panelSize};
}

function createDropTray({preferences,update,library,importFiles,changed,route,ensureWindow,formats}){
  const isMac=process.platform==='darwin';
  const image=nativeImage.createFromPath(path.join(__dirname,'media',isMac?'dropTrayTemplate.png':'tray.png'));
  if(isMac)image.setTemplateImage(true);
  const tray=new Tray(image);
  tray.setToolTip('Sansan Vault Drop · 内测版');
  if(isMac)tray.setIgnoreDoubleClickEvents(true);
  let panel=null,lastClick=null,receipt=null,expiry=null,dragClose=null,dragging=false,pickerOpen=false;
  let pending=Promise.resolve(),queued=0;
  const defaultTarget=()=>Object.hasOwn(labels,preferences().trayTarget)?preferences().trayTarget:'aesthetic';
  function viewState(){
    const prefs=preferences(),service=prefs.profiles.find(p=>p.id===prefs.active);
    return {target:defaultTarget(),header:dragging?'松手归档到'+labels[defaultTarget()]:receipt?.text||(service?service.name+' · 素材投递':'素材投递'),receipt};
  }
  function publish(){if(panel&&!panel.isDestroyed())panel.webContents.send('tray:state',viewState());}
  function hide(){clearTimeout(dragClose);dragging=false;if(panel&&!panel.isDestroyed())panel.hide();}
  function open(collection){lastClick=null;hide();route(collection||defaultTarget());}
  function anchorBounds(){
    const bounds=tray.getBounds();
    if(bounds.width&&bounds.height)return bounds;
    return {...screen.getCursorScreenPoint(),width:1,height:1};
  }
  function ensurePanel(){
    if(panel&&!panel.isDestroyed())return panel;
    panel=new BrowserWindow({...panelSize,show:false,frame:false,resizable:false,skipTaskbar:true,
      maximizable:false,minimizable:false,fullscreenable:false,transparent:true,alwaysOnTop:true,
      backgroundColor:'#00000000',title:'素材投递',hasShadow:true,autoHideMenuBar:true,
      ...(isMac?{type:'panel'}:{}),webPreferences:{preload:path.join(__dirname,'tray-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}});
    panel.setAlwaysOnTop(true,isMac?'status':'floating');
    if(isMac)panel.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true,skipTransformProcessType:true});
    panel.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    panel.webContents.on('will-navigate',e=>e.preventDefault());
    panel.on('closed',()=>{panel=null;});
    panel.on('blur',()=>{
      if(pickerOpen||dragging)return;
      const p=screen.getCursorScreenPoint(),r=anchorBounds();
      if(p.x>=r.x && p.x<r.x+r.width && p.y>=r.y && p.y<r.y+r.height)return;
      hide();
    });
    panel.loadFile(panelFile).catch(()=>{});
    return panel;
  }
  function show(passive=false){
    const r=anchorBounds(),w=ensurePanel();
    w.setBounds(panelPosition(r,screen.getDisplayMatching(r).workArea));
    if(passive)w.showInactive();else w.show();
    publish();
  }
  function clicked(){
    const now=performance.now(),gap=lastClick===null?Infinity:now-lastClick;
    if(gap>0&&gap<=230){open();return;}
    lastClick=now;
    if(panel?.isVisible())hide();else show();
  }
  function notify(text,target='',error=false){
    clearTimeout(expiry);dragging=false;receipt={text,target,error};show(true);
    expiry=setTimeout(()=>{receipt=null;if(!queued&&!pickerOpen)hide();},error?6500:2600);
  }
  function deliver(target,files=[],text=''){
    if(!Object.hasOwn(labels,target))throw Error('请选择资料库。');
    if(!Array.isArray(files)||files.length>300||files.some(f=>typeof f!=='string'||!path.isAbsolute(f)))throw Error('每次最多投递 300 个本机文件。');
    if(!files.length&&(typeof text!=='string'||!text.trim()||text.length>8192))throw Error('请拖入文件或网页链接。');
    const source=library();
    if(queued>=12)throw Error('投递队列已满，请稍后再试。');
    queued++;
    const run=async()=>{
      if(source!==library())throw Error('资料库已切换，请重新投递。');
      notify('正在投递到'+labels[target],target);
      if(files.length){
        const r=await importFiles(files,target);
        const parts=[];
        if(r.added)parts.push('已入库 '+r.added+' 项');
        if(r.duplicates)parts.push('已跳过重复 '+r.duplicates+' 项');
        if(r.errors.length)parts.push(r.errors.length===1?r.errors[0]:r.errors.length+' 项失败');
        notify(parts.join(' · '),target,!!r.errors.length);
        return;
      }
      const result=source.link(target,text.trim());changed();
      notify(result.duplicate?'已跳过重复链接':'网页链接已入库',target);
    };
    pending=pending.then(run).catch(e=>notify(e.message,target,true)).finally(()=>{queued--;});
    return pending;
  }
  function submit(target,files,text){
    try{return deliver(target,files,text);}catch(e){notify(e.message,target,true);}
  }
  async function pick(target){
    if(!Object.hasOwn(labels,target)||pickerOpen)return;
    try{
      library();pickerOpen=true;clearTimeout(expiry);
      const source=library();
      const choice=await dialog.showOpenDialog({title:'投递到'+labels[target],properties:['openFile','multiSelections'],filters:[{name:'素材文件',extensions:Object.keys(formats)}]});
      if(choice.canceled||!choice.filePaths.length){hide();return;}
      if(source!==library())throw Error('资料库已切换，请重新选择文件。');
      await submit(target,choice.filePaths,'');
    }catch(e){notify(e.message,target,true);}finally{pickerOpen=false;}
  }
  ipcMain.handle('tray:panel',async(ev,action,target,files,text)=>{
    if(!panel||ev.sender!==panel.webContents||ev.senderFrame!==panel.webContents.mainFrame||ev.senderFrame.url!==panelURL)throw Error('未知投递窗口。');
    if(action==='state')return viewState();
    if(action==='hide'){hide();return;}
    if(action==='keep'){clearTimeout(dragClose);dragging=false;publish();return;}
    if(action==='open'){lastClick=null;hide();ensureWindow();return;}
    if(action==='pick')return pick(target);
    if(action==='drop')return submit(target,files,text);
    throw Error('未知投递操作。');
  });
  tray.on('click',clicked);
  if(!isMac)tray.on('double-click',clicked);
  tray.on('right-click',()=>{
    lastClick=null;hide();
    const defaults=Object.entries(labels).map(([id,label])=>({label,type:'radio',checked:defaultTarget()===id,click:()=>update({trayTarget:id})}));
    const menu=Menu.buildFromTemplate([...(isMac?[{label:'直接拖到图标时归档到',submenu:defaults},{type:'separator'}]:[]),
      ...Object.entries(labels).map(([id,label])=>({label:'打开'+label,click:()=>open(id)})),{type:'separator'},
      {label:'打开素材库',click:ensureWindow},{label:'退出',click:()=>app.quit()}]);
    tray.popUpContextMenu(menu);
  });
  if(isMac){
    tray.on('drag-enter',()=>{lastClick=null;clearTimeout(dragClose);clearTimeout(expiry);dragging=true;show(true);});
    tray.on('drag-leave',()=>{
      clearTimeout(dragClose);
      dragClose=setTimeout(()=>{
        if(!panel?.isVisible()||!dragging)return;
        const p=screen.getCursorScreenPoint(),r=panel.getBounds();
        if(p.x>=r.x-10&&p.x<=r.x+r.width+10&&p.y>=r.y-12&&p.y<=r.y+r.height+10)return;
        if(!queued)hide();
      },950);
    });
    tray.on('drop-files',(_e,paths)=>{clearTimeout(dragClose);return submit(defaultTarget(),paths,'');});
    tray.on('drop-text',(_e,text)=>{clearTimeout(dragClose);return submit(defaultTarget(),[],text);});
  }
  app.once('will-quit',()=>{clearTimeout(expiry);clearTimeout(dragClose);ipcMain.removeHandler('tray:panel');});
  return tray;
}
module.exports={createDropTray,panelPosition};
