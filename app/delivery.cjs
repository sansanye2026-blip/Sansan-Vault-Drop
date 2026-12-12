'use strict';
const {BrowserWindow,screen,ipcMain}=require('electron');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

function createDelivery({foreground,open}){
  let panel,current,timer,ready=false;
  const filename=path.join(__dirname,'delivery.html');
  const allowed=pathToFileURL(filename).href;
  function hide(){if(panel&&!panel.isDestroyed())panel.hide();}
  function clear(){clearTimeout(timer);current=null;hide();}
  function suspend(){if(current?.status==='running')hide();else clear();}
  function show(){
    if(!current||foreground()){hide();return;}
    if(!panel||panel.isDestroyed()){
      ready=false;
      panel=new BrowserWindow({
        width:330,height:76,show:false,focusable:false,skipTaskbar:true,alwaysOnTop:true,
        frame:false,resizable:false,movable:false,transparent:true,hasShadow:false,
        ...(process.platform==='darwin'?{type:'panel'}:{}),
        webPreferences:{preload:path.join(__dirname,'delivery-preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false}
      });
      panel.webContents.setWindowOpenHandler(()=>({action:'deny'}));
      panel.webContents.on('will-navigate',e=>e.preventDefault());
      panel.webContents.once('did-finish-load',()=>{ready=true;show();});
      panel.loadFile(filename).catch(()=>clear());
      return;
    }
    if(!ready)return;
    const area=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
    panel.setPosition(Math.round(area.x+area.width-348),Math.round(area.y+area.height-94));
    panel.webContents.send('delivery:status',current);
    panel.showInactive();
  }
  function resume(){if(current?.status==='running')show();}
  function report(id,collection,status,detail){
    clearTimeout(timer);
    if(!['running','done','failed'].includes(status))return clear();
    if(status!=='running'&&foreground())return clear();
    current={id,collection,status,detail};
    if(status!=='running')timer=setTimeout(clear,status==='failed'?5800:3200);
    show();
  }
  ipcMain.on('delivery:open',(event,id)=>{
    if(!current||current.id!==id||!panel||panel.isDestroyed()||!panel.isVisible()||
       event.sender!==panel.webContents||event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==allowed)return;
    suspend();open(id);
  });
  return {report,suspend,resume,clear};
}
module.exports={createDelivery};
