'use strict';
const {contextBridge,ipcRenderer,webUtils}=require('electron');
const call=(action,...args)=>ipcRenderer.invoke('tray:panel',action,...args);
contextBridge.exposeInMainWorld('dropTray',{
  state:()=>call('state'),onState:callback=>ipcRenderer.on('tray:state',(_e,state)=>callback(state)),
  keep:()=>call('keep'),hide:()=>call('hide'),open:()=>call('open'),pick:target=>call('pick',target),
  drop:(target,files,text)=>call('drop',target,Array.from(files,f=>webUtils.getPathForFile(f)).filter(Boolean),text)
});
