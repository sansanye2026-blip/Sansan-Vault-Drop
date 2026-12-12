'use strict';

async function mediaTool(op,asset,options={}){
  const id=asset.id;
  if(op==='split'&&!options.run){
    openDialog('拆分拼图',
      '<div class="edit-sample"><img alt="" src="'+pic(id)+'"></div>'+
      '<div class="field"><span>按白色分隔线识别，自动去掉接缝与窄白边。</span>'+
      btn('auto-split','自动拆分','primary',id)+'</div>'+
      '<div class="actions">'+field('行数','<input id="split-rows" type="number" min="1" max="6" value="3">')+
      field('列数','<input id="split-cols" type="number" min="1" max="6" value="1">')+btn('grid-split','按行列拆分','',id)+'</div>');
    return;
  }
  if(op==='transform'){
    const width=document.querySelector('.vg-preview img')?.naturalWidth||0;
    const height=document.querySelector('.vg-preview img')?.naturalHeight||0;
    openDialog('旋转或缩小','<div class="edit-sample"><img alt="" src="'+pic(id)+'"></div>'+
      '<div class="actions">'+btn('left','逆时针 90°','',id)+btn('right','顺时针 90°','',id)+'</div>'+
      field('等比例缩小至长边（像素）','<input type="number" min="1" id="scale-size" value="'+Math.max(1,Math.floor(Math.max(width,height)/2))+'">')+
      btn('resize','保存缩小版','primary',id));
    return;
  }
  if(op==='frame'){
    const video=document.querySelector('.vg-preview video');
    if(!video||video.readyState<2||video.seeking)throw Error('请先将视频停在需要的画面。');
    video.pause();
    const canvas=document.createElement('canvas');
    canvas.width=video.videoWidth;canvas.height=video.videoHeight;
    if(canvas.width*canvas.height>24000000)throw Error('视频帧超过 2400 万像素。');
    canvas.getContext('2d').drawImage(video,0,0);
    const time=video.currentTime;
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)throw Error('无法读取当前视频帧。');
    options={time,bytes:new Uint8Array(await blob.arrayBuffer())};
  }
  const library=S.root,visit=navSerial,sequence=dialogSeq;
  const result=await api['media-tool'](id,op,options);
  if(library!==S.root||visit!==navSerial||sequence!==dialogSeq)return;
  if(op==='palette'){
    openDialog('sRGB 代表色','<div class="edit-sample"><img alt="" src="'+pic(id)+'"></div><div class="swatch-list">'+
      result.colors.map(color=>'<div><canvas width="84" height="58" data-swatch="'+esc(color)+'"></canvas><code>'+esc(color)+'</code></div>').join('')+'</div>');
    for(const canvas of modal.querySelectorAll('canvas')){
      const ctx=canvas.getContext('2d');
      ctx.fillStyle=canvas.dataset.swatch;ctx.fillRect(0,0,canvas.width,canvas.height);
    }
    return;
  }
  closeDialog();
  await sync();
  if(library===S.root&&visit===navSerial&&page==='gallery'&&col===asset.collection)VaultGallery.revealItem(result.ids[0]);
  toast(result.added?'已保存 '+result.added+' 张处理版，原件已保留。':'已找到相同的处理版。');
}
document.addEventListener('click',async event=>{
  const button=event.target.closest('#modal [data-action]');
  if(!button)return;
  const {action,value}=button.dataset;
  if(!['grid-split','auto-split','left','right','resize'].includes(action))return;
  const asset=S.assets.find(a=>a.id===value);
  if(!asset||button.disabled)return;
  const options={run:true};
  if(action==='grid-split'){
    options.rows=modal.querySelector('#split-rows').valueAsNumber;
    options.columns=modal.querySelector('#split-cols').valueAsNumber;
    if(!options.rows||!options.columns||options.rows*options.columns<2){errorMsg(Error('请指定至少两张分图。'));return;}
  }
  if(action==='resize')options.size=modal.querySelector('#scale-size').valueAsNumber;
  button.disabled=true;
  try{await mediaTool(action.endsWith('-split')?'split':action,asset,options);}
  catch(err){errorMsg(err);}
  finally{button.disabled=false;}
});
