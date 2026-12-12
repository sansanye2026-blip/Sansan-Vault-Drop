'use strict';
const {createHash,randomUUID}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');

// Keep the source resolution along the axis being scanned, as on Drop.
function whiteBands(bytes,width,height,horizontal){
  const length=horizontal?height:width;
  const span=horizontal?width:height;
  if(length<96||span<32)return [];
  const n=Math.min(160,span),margin=Math.max(1,Math.floor(n/30));
  const ranges=[];
  let start=-1;
  for(let i=0;i<=length;i++){
    let white=0;
    if(i<length)for(let j=margin;j<n-margin;j++){
      const sample=Math.floor((j+.5)*span/n);
      const pos=4*(horizontal?i*width+sample:sample*width+i);
      const lo=Math.min(bytes[pos],bytes[pos+1],bytes[pos+2]);
      const hi=Math.max(bytes[pos],bytes[pos+1],bytes[pos+2]);
      if(lo>=230&&hi-lo<=20&&bytes[pos+3]>240)white++;
    }
    if(white*100>=(n-2*margin)*93){
      if(start===-1)start=i;
    }else if(start!==-1){
      ranges.push([start,i]);start=-1;
    }
  }
  return ranges;
}

function panelRanges(length,white,expected,fringe=0){
  const edge=Math.max(3,Math.floor(length/16));
  const first=white[0],last=white.at(-1);
  const from=first?.[0]===0&&first[1]<=edge?first[1]:0;
  const to=last?.[1]===length&&length-last[0]<=edge?last[0]:length;
  if(expected===1)return [[from,to]];
  const gaps=[];
  for(const [left,right] of white){
    if(left<=from+length/12||right>=to-length/12||right-left<1||right-left>Math.max(4,length/30))continue;
    // Only lossy formats need an extra pixel to remove the JPEG transition.
    const prior=gaps.at(-1);
    if(prior&&prior[1]>=left-fringe)prior[1]=right+fringe;
    else gaps.push([left-fringe,right+fringe]);
  }
  const panels=[];
  let cursor=from;
  for(const [left,right] of gaps){panels.push([cursor,left]);cursor=right;}
  panels.push([cursor,to]);
  const widths=panels.map(([a,b])=>b-a);
  if(panels.length>=2&&panels.length<=6&&Math.min(...widths)>=length/10&&
    (expected?expected===panels.length:Math.min(...widths)*2>=Math.max(...widths)))return panels;
  const count=expected||1;
  const stop=i=>from+Math.floor((to-from)*i/count);
  return Array.from({length:count},(_,i)=>[stop(i),stop(i+1)]);
}
function detectPanels(buf,w,h,rows=0,columns=0,fringe=0){
  if(![rows,columns].every(n=>Number.isInteger(n)&&n>=0&&n<=6)||rows*columns>12||Boolean(rows)!==Boolean(columns))throw Error('行列数应为 1–6 的整数，总数最多 12 张。');
  const ys=panelRanges(h,whiteBands(buf,w,h,true),rows,fringe);
  const xs=panelRanges(w,whiteBands(buf,w,h,false),columns,fringe);
  if(xs.length*ys.length>12)throw Error('检测到的分区超过 12 个，请指定行列。');
  return ys.flatMap(([y,bottom])=>xs.map(([x,right])=>({x,y,width:right-x,height:bottom-y})));
}

function colors(pic){
  const {width,height}=pic.getSize();
  const small=pic.resize(width>=height?{width:120}:{height:120});
  const buffer=small.toBitmap(),bins=new Map();
  for(let i=0;i<buffer.length;i+=4){
    if(buffer[i+3]<230)continue;
    const r=buffer[i+2],g=buffer[i+1],b=buffer[i];
    const index=(r>>5)*64+(g>>5)*8+(b>>5);
    const sums=bins.get(index)||[0,0,0,0];
    sums[0]+=r;sums[1]+=g;sums[2]+=b;sums[3]++;
    bins.set(index,sums);
  }
  const chips=[];
  for(const values of [...bins.values()].sort((a,b)=>b[3]-a[3])){
    const rgb=values.slice(0,3).map(x=>Math.round(x/values[3]));
    if(chips.every(c=>Math.hypot(...c.map((v,i)=>v-rgb[i]))>42))chips.push(rgb);
    if(chips.length===7)break;
  }
  if(!chips.length)throw Error('未检测到可用的不透明色块。');
  return chips.map(c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase());
}
function cropRect(bytes,w,h){
  let l=w,r=-1,t=h,b=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;
    if(bytes[i+3]>16&&Math.min(bytes[i],bytes[i+1],bytes[i+2])<242){
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=y;
    }
  }
  if(r<l||(!l&&!t&&r===w-1&&b===h-1))throw Error('没有检测到可去除的连续白边。');
  return {x:l,y:t,width:r-l+1,height:b-t+1};
}
function rotate(picture,clockwise,nativeImage){
  const {width:w,height:h}=picture.getSize();
  const pixels=picture.toBitmap();
  const src=new Uint32Array(pixels.buffer,pixels.byteOffset,w*h);
  const dest=new Uint32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const index=clockwise?x*h+(h-1-y):(w-1-x)*h+y;
    dest[index]=src[y*w+x];
  }
  return nativeImage.createFromBitmap(Buffer.from(dest.buffer),{width:h,height:w});
}

function localTool(source,id,op,options={},nativeImage){
  const a=source.asset(id);
  const frame=op==='frame';
  if(a.deleted||!a.mime.startsWith(frame?'video/':'image/'))throw Error('请选择有效的素材。');
  const file=source.file(a);
  if(frame){
    if(!(options.bytes instanceof Uint8Array)||options.bytes.length>64*1024*1024||!Number.isFinite(options.time)||options.time<0)throw Error('视频帧无效。');
  }else if(fs.statSync(file).size>60*1024*1024)throw Error('请使用 60 MB 以内的图片。');
  const pic=frame?nativeImage.createFromBuffer(Buffer.from(options.bytes)):nativeImage.createFromPath(file);
  const {width:w,height:h}=pic.getSize();
  if(!w||!h||w*h>24_000_000)throw Error('请使用 2400 万像素以内的可读图像。');
  if(op==='palette')return {colors:colors(pic)};
  const parts=[];
  const add=(image,label)=>{
    if(image.isEmpty())throw Error('无法读取图像分区，请调整行列。');
    const bytes=image.toPNG();
    const hash=createHash('sha256').update(bytes).digest('hex');
    const name=hash+'.png';
    const dest=path.join(source.root,'objects',name);
    if(!fs.existsSync(dest)){
      const stage=dest+'.'+randomUUID()+'.part';
      try{fs.writeFileSync(stage,bytes,{flag:'wx'});fs.renameSync(stage,dest);}
      finally{fs.rmSync(stage,{force:true});}
    }
    parts.push({name,hash,label});
  };
  if(op==='split'){
    const boxes=detectPanels(pic.toBitmap(),w,h,options.rows,options.columns,['image/jpeg','image/webp'].includes(a.mime)?1:0);
    if(boxes.length<2)throw Error('未检测到清晰的白色分隔线，请手动指定行列。');
    boxes.forEach((rect,i)=>add(pic.crop(rect),'分图 '+(i+1)));
  }else if(op==='frame')add(pic,'第 '+options.time.toFixed(2)+' 秒');
  else if(op==='trim')add(pic.crop(cropRect(pic.toBitmap(),w,h)),'去白边');
  else if(op==='left'||op==='right')add(rotate(pic,op==='right',nativeImage),op==='right'?'顺时针 90°':'逆时针 90°');
  else if(op==='resize'){
    const size=options.size;
    if(!Number.isInteger(size)||size<1||size>=Math.max(w,h))throw Error('长边需为小于原图长边的正整数。');
    add(pic.resize(w>=h?{width:size,quality:'best'}:{height:size,quality:'best'}),'长边 '+size);
  }else throw Error('此操作不可用。');
  return source.saveVersions(a,parts);
}
module.exports={localTool,detectPanels,panelRanges};
