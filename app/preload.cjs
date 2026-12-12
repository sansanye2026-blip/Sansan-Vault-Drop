const {contextBridge,ipcRenderer,webUtils}=require('electron');
const methods=['state','choose-library','setup','switch-library','pick','example','link','edit','trash','reveal','open-link','backup','docs','connect','select','disconnect','automatic','analyze','chat','job','trial','activate','copy-device','trim','draft','draft-read','attach-image','show-root','copy-answer','paste','paste-image','copy-link','show-dock','study'];
async function invoke(name,...args){const reply=await ipcRenderer.invoke(name,...args);if(!reply.ok)throw Error(reply.error);return reply.value;}
methods.push('quit','tray-target','media-tool','copy-other','agy-models','capture-path','capture-prepare','capture-grok','capture-disable');
const api=Object.fromEntries(methods.map(k=>[k,(...args)=>invoke(k,...args)]));
api.platform=process.platform;
api.onCaptureResult=fn=>ipcRenderer.on('capture-result',(_event,value)=>fn(value));
api.attachDrop=(file,col)=>invoke('attach-drop',webUtils.getPathForFile(file),col);
api.documentPreview=id=>invoke('document-preview',id);
api.drop=(files,col)=>invoke('drop',Array.from(files,f=>webUtils.getPathForFile(f)).filter(Boolean),col);
api.onChange=fn=>{ipcRenderer.on('changed',()=>fn());};
api.onJob=fn=>ipcRenderer.on('open-job',(_,id)=>fn(id));
api.onCollection=fn=>{ipcRenderer.on('collection',(_,c)=>fn(c));};
contextBridge.exposeInMainWorld('vault',api);
