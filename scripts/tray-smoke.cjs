'use strict';
const {app,BrowserWindow}=require('electron');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const project=process.env.PUBLIC_TRAY_TEST_APP||path.resolve(__dirname,'../app');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'public-tray-'));
const profile=path.join(temp,'profile'),root=path.join(temp,'library');
const {Library}=require(path.join(project,'library.cjs'));
fs.mkdirSync(profile);new Library(root,true).db.close();
fs.writeFileSync(path.join(profile,'settings.json'),JSON.stringify({root,device:crypto.randomUUID(),profiles:[],keys:{},active:'',automatic:false}));
app.commandLine.appendSwitch('user-data-dir',profile);
app.commandLine.appendSwitch('library-home',temp);
const moduleUnderTest=require(path.join(project,'tray-panel.cjs'));
const actual=moduleUnderTest.createDropTray;let tray,panel,main;
moduleUnderTest.createDropTray=options=>(tray=actual(options));
require(path.join(project,'main.cjs'));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(test,msg){
  const end=Date.now()+8000;let err;
  while(Date.now()<end){try{const result=await test();if(result)return result;}catch(e){err=e;}await wait(35);}
  throw Error(msg+': '+(err?.message||'timed out'));
}
async function getAssets(){return main.webContents.executeJavaScript('vault.state().then(s=>s.assets)');}
(async()=>{
  await until(()=>tray,'tray ready');
  await until(()=>{main=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/index.html'));return main?.isVisible();},'main ready');
  main.hide();
  tray.emit('click',{});
  await until(()=>{panel=BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/tray-panel.html'));return panel?.isVisible();},'panel opens');
  assert.equal(main.isVisible(),false);
  assert.deepEqual(await panel.webContents.executeJavaScript("Array.from(document.querySelectorAll('.zone b'),e=>e.textContent)"),['人像参考库','审美积累']);
  await wait(320);tray.emit('click',{});
  assert.equal(panel.isVisible(),false);assert.equal(main.isVisible(),false);
  await wait(320);tray.emit('click',{});await wait(75);tray.emit(process.platform==='win32'?'double-click':'click',{});
  await until(()=>main.isVisible()&&!panel.isVisible(),'rapid double click shows library');
  main.hide();
  if(process.platform==='darwin'){
    const address='https://example.org/direct-tray';
    tray.emit('drag-enter');assert.equal(panel.isVisible(),true);assert.equal(main.isVisible(),false);
    tray.emit('drop-text',{},address);
    await until(async()=>(await getAssets()).find(a=>a.source===address&&a.collection==='aesthetic'),'default target stores URL');
    tray.emit('drop-text',{},address);
    await until(()=>panel.webContents.executeJavaScript("document.querySelector('#status').textContent.includes('重复')"),'duplicate receipt');
    const sample=path.join(temp,'状态栏归档.md');
    fs.writeFileSync(sample,'公开版面板拖入文件测试');
    tray.emit('drop-files',{},[sample]);
    await until(async()=>(await getAssets()).some(a=>a.title==='状态栏归档'&&a.collection==='aesthetic'),'native files');
  } else {
    await wait(320);tray.emit('click',{});
  }
  // Chromium's drag protocol gives the renderer real File objects from disk.
  const other=path.join(temp,'人像区拖入.md');fs.writeFileSync(other,'选择人像区域的到达测试');
  const row=await panel.webContents.executeJavaScript("(() => { const r=document.querySelector('[data-target=portrait]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()");
  panel.webContents.debugger.attach('1.3');
  const {x,y}=row,data={items:[],files:[other],dragOperationsMask:1};
  for(const type of ['dragEnter','dragOver','drop'])await panel.webContents.debugger.sendCommand('Input.dispatchDragEvent',{type,x,y,data});
  panel.webContents.debugger.detach();
  await until(async()=>(await getAssets()).some(a=>a.title==='人像区拖入'&&a.collection==='portrait'),'renderer drop saves to selected library');
  assert.equal(main.isVisible(),false);
  console.log('通过单击、慢点、快速双击、双库目标和实际窗口文件拖入验证。后台投递期间主窗口保持隐藏。');

})().then(()=>app.quit()).catch(err=>{console.error(err);app.exit(1);});
app.on('quit',()=>{try{fs.rmSync(temp,{recursive:true,force:true});}catch{}});
