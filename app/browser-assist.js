'use strict';
const browserChoices=[
  ...(window.vault.platform==='darwin'?['Safari']:[]),'Google Chrome','夸克','Microsoft Edge','Firefox','Brave','Opera','Vivaldi'
];
let chosenBrowser='Google Chrome';

function browserAssistView(){
  const config=S.browserCapture;
  const safari=chosenBrowser==='Safari', firefox=chosenBrowser==='Firefox';
  const kind=safari?'safari':firefox?'firefox':'chromium';
  const ready=config.prepared.includes(kind);
  const button=(cmd,text,cls='')=>'<button class="'+cls+'" data-browser-cmd="'+cmd+'" data-kind="'+kind+'">'+text+'</button>';
  const choice=browserChoices.map(name=>'<button aria-pressed="'+(chosenBrowser===name)+'" class="'+(chosenBrowser===name?'chosen':'')+'" data-browser-cmd="choose" data-kind="'+name+'">'+name+'</button>').join('');
  const status=!ready?'尚未准备':config.registered?'本机投递文件已准备':'需重新登记本机连接';
  const intro=safari?'导入两个书签后，可在笔记或 Pin 详情页选择目标库，保存当前网页链接。':'右键图片或视频即可投递链接。小红书主页发送所属笔记，Pinterest 发送所属 Pin。';
  let help='打开扩展管理页，开启开发者模式，点「加载已解压的扩展程序」，选择 chromium 文件夹。';
  if(firefox)help='打开 about:debugging，选择「此 Firefox」和「临时载入附加组件」，载入 firefox 文件夹里的 manifest.json。重启后需重新载入。';
  if(safari)help='在 Safari「文件」菜单中选择导入书签，打开准备好的 HTML。点击投递书签后，核对链接并存入图库。';
  const grok=api.platform==='darwin'&&!safari?'<section class="pref"><div class="bar"><h2>Grok Bot 交接</h2><small>'+(config.grok?'已启用':'未启用')+'</small></div><p>使用这台 Mac 上的 Drop 系统服务。切换后需重新载入扩展。</p>'+button('grok',config.grok?'关闭 Grok 交接':'启用 Grok 交接')+'</section>':'';
  const receipt=config.last?'<div class="ba-status" role="status">'+esc(config.last.message)+(config.last.id?btn('locate','查看入库','',config.last.id):'')+'</div>':'';
  return '<div class="ba-page"><p>'+intro+'</p><div class="ba-choices">浏览器<div class="segments">'+choice+'</div></div>'+
    '<section class="pref"><div class="bar"><h2>'+chosenBrowser+'</h2><small>'+status+'</small></div>'+
    '<p>'+help+'</p><div class="actions">'+button('prepare',ready?'更新并打开文件夹':safari?'准备书签':'准备扩展','primary')+
    (ready?button('copy',firefox?'复制清单路径':'复制文件夹路径'):'')+
    (config.enabled?button('disable','停用所有浏览器投递'):'')+'</div></section>'+grok+receipt+'</div>';
}
document.addEventListener('click',async event=>{
  const b=event.target.closest('[data-browser-cmd]');
  if(!b)return;
  const {browserCmd:cmd,kind}=b.dataset;
  if(cmd==='choose'){
    if(browserChoices.includes(kind)){chosenBrowser=kind;render();}
    return;
  }
  b.disabled=true;
  try{
    if(cmd==='prepare'){await api['capture-prepare'](kind);toast('安装文件夹已打开，请按页面说明在浏览器内启用。');}
    if(cmd==='copy'){await api['capture-path'](kind);toast('路径已复制。');}
    if(cmd==='grok'){await api['capture-grok'](!S.browserCapture.grok);toast('Grok 交接设置已更新，请重新加载已准备的扩展。');}
    if(cmd==='disable'){await api['capture-disable']();toast('已停用投递。右键菜单可在浏览器的扩展管理页移除。');}
    await sync();
  }catch(e){errorMsg(e);}finally{b.disabled=false;}
});
window.addEventListener('DOMContentLoaded',()=>api.onCaptureResult(result=>toast(result.message)),{once:true});
