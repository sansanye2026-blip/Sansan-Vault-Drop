const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),http=require('node:http'),crypto=require('node:crypto');
const {Library}=require('../app/library.cjs');
const {profile,ask,instruction}=require('../app/providers.cjs');
const {access,verifiedExpiry,startTrial,requireFeature}=require('../app/access.cjs');
const sample=path.join(__dirname,'../app/media/sand.jpg');
async function fixture(t){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'vault-test-'));
  const root=path.join(dir,'library'),lib=new Library(root,true);
  t.after(async()=>{if(lib.db.isOpen)lib.db.close();await fs.rm(dir,{force:true,recursive:true});});
  return {dir,root,lib};
}
const p={kind:'ollama',id:'profile-a',name:'本机',model:'local-vision',base:'http://127.0.0.1:11434',rev:'1'};
const analysis={title:'暖色几何层次',category:'配色',tags:['暖调','暖调','层次'],note:'沙色和深绿的层次形成明暗对照。'};
test('图库从空目录建立，原件查重，双库独立，回收恢复与链接',async t=>{
  const {lib}=await fixture(t);
  const a=await lib.importFile(sample,'portrait');
  assert.equal((await lib.importFile(sample,'portrait')).id,a.id);
  const b=await lib.importFile(sample,'aesthetic',null,{source:'https://example.com/pin/1'});
  assert.notEqual(b.id,a.id);assert.equal(lib.asset(b.id).object,lib.asset(a.id).object);
  lib.edit(b.id,analysis);assert.deepEqual(lib.assets().find(x=>x.id===b.id).tags,['暖调','层次']);
  lib.trash([a.id,b.id]);assert.equal(lib.assets().filter(x=>!x.deleted).length,0);
  lib.trash([a.id,b.id],true);assert.equal(lib.assets().filter(x=>!x.deleted).length,2);
  assert.equal(lib.link('aesthetic','https://example.com/pin/1').duplicate,false);
  assert.equal(lib.link('aesthetic','https://example.com/pin/1').duplicate,true);
  assert.throws(()=>lib.link('portrait','file:///etc/passwd'));assert.throws(()=>lib.file({object:'../other'}));
  assert.throws(()=>lib.addJob('portrait',b.id,p,'chat','test'));assert.throws(()=>lib.link('none','https://example.org'));
});
test('分类与任务一起提交，模型错误和中断可以恢复',async t=>{
  const {root,lib}=await fixture(t);const a=await lib.importFile(sample,'aesthetic');
  const id=lib.addJob('aesthetic',a.id,p,'analyze','看图');lib.status(id,'running');
  assert.throws(()=>lib.complete(lib.job(id),'自述已处理'));assert.equal(lib.asset(a.id).category,'待整理');
  lib.complete(lib.job(id),JSON.stringify(analysis));assert.equal(lib.asset(a.id).category,'配色');assert.equal(lib.job(id).status,'done');
  const second=lib.addJob('aesthetic',a.id,p,'chat','色彩？');lib.status(second,'running');lib.db.close();
  const re=new Library(root);try{assert.equal(re.job(second).status,'interrupted');assert.equal(re.assets().length,1);}finally{re.db.close();}
});
test('可迁移备份含原件与对话；恢复备份不自动重发旧任务',async t=>{
  const {dir,lib}=await fixture(t);const a=await lib.importFile(sample,'portrait');
  const id=lib.addJob('portrait',a.id,p,'chat','光线如何？');lib.status(id,'running');lib.complete(lib.job(id),'柔和');
  const pending=lib.addJob('portrait',a.id,p,'analyze','排队');
  const backup=await lib.backup(dir);const recovered=new Library(backup);
  try{
    assert.equal(recovered.job(id).answer,'柔和');assert.equal(recovered.job(pending).status,'interrupted');
    assert.equal(lib.job(pending).status,'queued');
    assert.deepEqual(await fs.readFile(recovered.file(recovered.asset(a.id))),await fs.readFile(sample));
    assert.ok(!(await fs.readdir(backup)).includes('settings.json'));
  }finally{recovered.db.close();}
});
test('拒绝将非空目录或损坏的既有图库当作新图库',async t=>{
  const {dir,root,lib}=await fixture(t);
  assert.throws(()=>new Library(dir,true));lib.db.close();await fs.unlink(path.join(root,'library.sqlite'));
  assert.throws(()=>new Library(root,true),/索引缺失/);assert.throws(()=>new Library(path.join(dir,'missing'),false));
});
test('试用与到期降级、全免费开关和设备绑定签名',()=>{
  const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
  const config={mode:'tiered',publicKey}, now=Date.now(),device='device-a';
  const data=Buffer.from(JSON.stringify({product:'sansan-vault-public',plan:'pro',device,expires:now+100000})).toString('base64url');
  const prefix='SV1.'+data, code=prefix+'.'+crypto.sign(null,Buffer.from(prefix),privateKey).toString('base64url');
  assert.equal(access({device,license:code},config,now).pro,true);
  assert.equal(verifiedExpiry(code,'another',publicKey,now),0);assert.equal(verifiedExpiry(code,device,publicKey,now+100001),0);
  assert.equal(verifiedExpiry(code.replace('SV1.','SV2.'),device,publicKey,now),0);
  let s={device};assert.throws(()=>requireFeature(s,'batch'));startTrial(s,patch=>Object.assign(s,patch));requireFeature(s,'automatic');
  assert.throws(()=>startTrial(s,()=>{}));
  assert.equal(access(s,config,s.trialStart+7*86400000).pro,false);
  assert.equal(access(s,{mode:'open'},now+9*86400000).pro,true);
});
test('各服务的图像请求头、图片输入与响应解析',async t=>{
  const seen=[];const server=http.createServer(async(req,res)=>{
    const buffer=[];for await(const chunk of req)buffer.push(chunk);
    seen.push({url:req.url,headers:req.headers,body:JSON.parse(Buffer.concat(buffer))});
    const response=req.url.includes(':generateContent')?{candidates:[{content:{parts:[{thought:true,text:'hidden'},{text:'蓝'}]}}]}:
      req.url.endsWith('/api/chat')?{message:{content:'蓝'}}:{choices:[{message:{content:'蓝'}}]};
    res.setHeader('content-type','application/json');res.end(JSON.stringify(response));
  });
  await new Promise((ok,no)=>{server.on('error',no);server.listen(0,'127.0.0.1',ok);});
  t.after(()=>new Promise(ok=>{server.closeAllConnections();server.close(ok);}));
  const base='http://127.0.0.1:'+server.address().port, image=Buffer.from('test image');
  for(const kind of ['gemini','ollama','ark','bailian','compatible'])assert.equal(await ask({kind,base,model:'vision'},'test-key','看图',image),'蓝');
  assert.equal(seen[0].headers['x-goog-api-key'],'test-key');assert.equal(seen[0].body.contents[0].parts[1].inlineData.data,image.toString('base64'));
  assert.equal(seen[1].body.messages[0].images[0],image.toString('base64'));
  for (const r of seen.slice(2)){assert.equal(r.headers.authorization,'Bearer test-key');assert.ok(r.body.messages[0].content[1].image_url.url.startsWith('data:image/jpeg;base64,'));}
});
test('连接限定安全传输，模型与不同库的指令独立',()=>{
  assert.throws(()=>profile({kind:'compatible',base:'http://remote.example',model:'vision'}));
  assert.throws(()=>profile({kind:'compatible',base:'https://u:p@example.com',model:'vision'}));
  assert.throws(()=>profile({kind:'gemini',model:'x/y'}));
  assert.equal(profile({kind:'compatible',base:'http://127.0.0.1:8080/v1/',model:'vision'}).base,'http://127.0.0.1:8080/v1');
  assert.match(instruction({collection:'portrait',kind:'analyze'}),/妆发/);
  assert.match(instruction({collection:'aesthetic',kind:'analyze'}),/构图/);
});
test('切换图库不会继续投递，以及附图追问能读到已有分析',async t=>{
  const {lib}=await fixture(t);const a=await lib.importFile(sample,'portrait');
  lib.edit(a.id,analysis);const id=lib.addJob('portrait',a.id,p,'chat','再说一下色彩。');
  assert.match(instruction(lib.job(id),[],lib.asset(a.id)),/沙色和深绿/);
  lib.pausePending();assert.equal(lib.job(id).status,'interrupted');assert.equal(lib.next(),undefined);
});

test('无损拼图保留彩色边缘，清除一像素白缝，普通图不拆分',()=>{
  const {detectPanels}=require('../app/media-tools.cjs');
  const pixels=Buffer.alloc(180*301*4,255);
  for(let y=0;y<301;y++)if(y!==150)for(let x=0;x<180;x++)pixels[(180*y+x)*4]=20;
  assert.deepEqual(detectPanels(pixels,180,301),[
    {x:0,y:0,width:180,height:150},{x:0,y:151,width:180,height:150}
  ]);
  assert.deepEqual(detectPanels(Buffer.alloc(220*140*4,255),220,140),[{x:0,y:0,width:220,height:140}]);
  assert.throws(()=>detectPanels(pixels,180,301,6,6));
});
test('分类同步保存处理版，继承偏好与来源，跨库复制去重，删除时取消未完任务',async t=>{
  const {lib}=await fixture(t);
  const {id}=await lib.importFile(sample,'portrait');
  lib.edit(id,{...analysis,source:'https://example.org/test',preference:'喜欢'});
  const j=lib.addJob('portrait',id,p,'analyze','整理');lib.status(j,'running');
  const part={name:'one.png',hash:'one',label:'分图 1'};
  lib.complete(lib.job(j),JSON.stringify({...analysis,layout:'split'}),(id,op)=>{
    assert.equal(op,'split');return lib.saveVersions(lib.asset(id),[part,part]);
  });
  assert.match(lib.job(j).answer,/已保存 1 张/);
  assert.equal(lib.saveVersions(lib.asset(id),[part]).added,0);
  const child=lib.assets().find(a=>a.parent===id);
  assert.equal(child.preference,'喜欢');assert.equal(child.source,'https://example.org/test');
  const copy=lib.copyOther(id);assert.equal(copy.collection,'aesthetic');assert.equal(lib.copyOther(id).duplicate,true);
  const q=lib.addJob('portrait',id,p,'chat','分析');lib.trash([id]);assert.equal(lib.job(q).status,'cancelled');
  assert.throws(()=>lib.complete(lib.job(q),'无效回执'));lib.trash([id],true);
  assert.equal(lib.job(q).status,'cancelled');
});
