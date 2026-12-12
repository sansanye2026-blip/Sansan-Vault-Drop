'use strict';
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { pipeline } = require('node:stream/promises');
const { Transform } = require('node:stream');

const collections = { portrait: '人像参考', aesthetic: '审美积累' };
const categories = {
  portrait: ['灵感参考','服装','妆容','姿态','人物光影','提示词配图'],
  aesthetic: ['场景氛围','光影构图','配色','版式排版','封面包装','材质质感','字体字幕','运镜剪辑','UI 产品']
};
const formats = {
  jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp', gif:'image/gif',
  mp4:'video/mp4', webm:'video/webm', mov:'video/quicktime', pdf:'application/pdf',
  txt:'text/plain', md:'text/markdown'
};
const marker = 'sansan-vault.public.library';
const uid = () => crypto.randomUUID();
function checkCollection(c) { if (!Object.hasOwn(collections,c)) throw Error('请选择一个资料库。'); return c; }
function short(value, limit=200) { return typeof value === 'string' ? value.trim().slice(0,limit) : ''; }
function atomicJSON(file, value) {
  const tmp = file + '.' + uid() + '.tmp';
  try { fs.writeFileSync(tmp, JSON.stringify(value, null, 2), {mode:0o600,flag:'wx'}); fs.renameSync(tmp,file); }
  finally { fs.rmSync(tmp,{force:true}); }
}
function cleanTags(tags) { return [...new Set((Array.isArray(tags)?tags:[]).map(x=>short(x,40)).filter(Boolean))].slice(0,15); }
function webAddress(value) {
  const u = new URL(value);
  if (!['https:','http:'].includes(u.protocol) || u.username || u.password) throw Error('请输入 HTTP 或 HTTPS 网页链接。');
  return u.href;
}
class Library {
  constructor(root, create=false) {
    this.root=path.resolve(root);
    const manifest=path.join(this.root,'vault.json');
    const existing=fs.existsSync(manifest);
    if (!existing) {
      if (!create) throw Error('未找到公开版图库。请重新定位原图库文件夹。');
      fs.mkdirSync(this.root,{recursive:true});
      if (fs.readdirSync(this.root).length) throw Error('请选择空目录，或打开已有的公开版图库。');
      fs.writeFileSync(manifest,JSON.stringify({format:marker,version:1}),{flag:'wx'});
    }
    const m=JSON.parse(fs.readFileSync(manifest));
    if (m.format!==marker || m.version!==1) throw Error('图库格式无法识别，请选择正确的目录。');
    const dbPath=path.join(this.root,'library.sqlite');
    if (existing && !fs.existsSync(dbPath)) throw Error('图库索引缺失，请从完整备份恢复。');
    fs.mkdirSync(path.join(this.root,'objects'),{recursive:true});
    this.db=new DatabaseSync(dbPath);
    this.db.exec(`
      PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS assets(id TEXT PRIMARY KEY,collection TEXT NOT NULL,title TEXT NOT NULL,category TEXT NOT NULL,
        tags TEXT NOT NULL DEFAULT '[]',note TEXT NOT NULL DEFAULT '',mime TEXT NOT NULL,object TEXT,hash TEXT,source TEXT NOT NULL DEFAULT '',
        parent TEXT,created INTEGER NOT NULL,deleted INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS by_hash ON assets(collection,hash,deleted);
      CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,collection TEXT NOT NULL,asset TEXT,provider TEXT NOT NULL,
        config TEXT NOT NULL,kind TEXT NOT NULL,prompt TEXT NOT NULL,status TEXT NOT NULL,answer TEXT NOT NULL DEFAULT '',
        detail TEXT NOT NULL DEFAULT '',created INTEGER NOT NULL,threadId TEXT NOT NULL DEFAULT '');
      UPDATE jobs SET status='interrupted',detail='上次处理已中断，可重试' WHERE status='running';`);
    this.db.exec('BEGIN IMMEDIATE');
    try{
      if(!this.db.prepare('PRAGMA table_info(jobs)').all().some(c=>c.name==='threadId'))
        this.db.exec("ALTER TABLE jobs ADD COLUMN threadId TEXT NOT NULL DEFAULT ''");
      if(!this.db.prepare('PRAGMA table_info(assets)').all().some(c=>c.name==='preference'))
        this.db.exec("ALTER TABLE assets ADD COLUMN preference TEXT NOT NULL DEFAULT ''");
      this.db.exec('CREATE INDEX IF NOT EXISTS by_thread ON jobs(collection,threadId,status)');
      this.db.exec('COMMIT');
    }catch(error){this.db.exec('ROLLBACK');this.db.close();throw error;}
  }
  assets(){return this.db.prepare('SELECT * FROM assets ORDER BY created DESC,rowid DESC').all().map(x=>({...x,tags:JSON.parse(x.tags)}));}
  asset(id){const x=this.db.prepare('SELECT * FROM assets WHERE id=?').get(id);if(!x)throw Error('找不到素材。');return x;}
  file(asset){
    if(!/^[a-f0-9]{64}\.[a-z0-9]{1,6}$/.test(asset.object||'')) throw Error('素材文件路径无效。');
    return path.join(this.root,'objects',asset.object);
  }
  async documentPreview(id) {
    const asset=this.asset(id);
    if(asset.deleted || !['text/plain','text/markdown'].includes(asset.mime)) throw Error('请选择资料库中的文本或 Markdown 文件。');
    const handle=await fsp.open(this.file(asset),'r');
    try {
      const limit=24*1024;
      const buffer=Buffer.alloc(limit+1);
      const {bytesRead}=await handle.read(buffer,0,buffer.length,0);
      const truncated=bytesRead>limit;
      const text=new TextDecoder('utf-8').decode(buffer.subarray(0,Math.min(bytesRead,limit)),{stream:truncated});
      return {text,truncated};
    } finally {await handle.close();}
  }
  async importFile(file, collection, parent=null, fields={}) {
    checkCollection(collection);
    const ext=path.extname(file).slice(1).toLowerCase();
    const mime=formats[ext]; if(!mime)throw Error('暂不支持此格式。');
    if(!(await fsp.stat(file)).isFile()) throw Error('请选择文件。');
    const stage=path.join(this.root,'objects','.'+uid()+'.part');
    const digest=crypto.createHash('sha256');
    try {
      await pipeline(fs.createReadStream(file),new Transform({transform(chunk,enc,cb){digest.update(chunk);cb(null,chunk);}}),
        fs.createWriteStream(stage,{flags:'wx'}));
      const hash=digest.digest('hex');
      const match=this.db.prepare('SELECT * FROM assets WHERE collection=? AND hash=? AND deleted=0 AND IFNULL(parent,\'\')=? LIMIT 1').get(collection,hash,parent||'');
      const object=hash+'.'+(ext==='jpeg'?'jpg':ext);
      const dst=this.file({object});
      if (!fs.existsSync(dst)) fs.renameSync(stage,dst);
      if(match)return {id:match.id,duplicate:true};
      const id=uid();
      const defaultCategory=mime.startsWith('image/')?'待整理':mime.startsWith('video/')?'视频':'资料';
      this.db.prepare('INSERT INTO assets(id,collection,title,category,tags,note,source,mime,object,hash,parent,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
        .run(id,collection,short(fields.title)||path.basename(file,path.extname(file)),short(fields.category,60)||defaultCategory,
          JSON.stringify(cleanTags(fields.tags)),short(fields.note,8000),short(fields.source,4096),mime,object,hash,parent,Date.now());
      return {id,duplicate:false};
    } finally {await fsp.rm(stage,{force:true}).catch(()=>{});}
  }
  link(collection,input){
    checkCollection(collection);const address=webAddress(input);
    const match=this.db.prepare("SELECT id FROM assets WHERE collection=? AND source=? AND mime='text/uri-list' AND deleted=0").get(collection,address);
    if(match)return {id:match.id,duplicate:true};
    const id=uid();this.db.prepare('INSERT INTO assets(id,collection,title,category,mime,source,created) VALUES(?,?,?,?,?,?,?)')
      .run(id,collection,new URL(address).hostname,'网页链接','text/uri-list',address,Date.now());return {id,duplicate:false};
  }
  edit(id,fields){
    const existing=this.asset(id);const title=short(fields.title);if(!title)throw Error('标题不能为空。');
    let source=existing.source;
    if(fields.source!==undefined&&fields.source!==existing.source){
      source=short(fields.source,4096);
      if(source||existing.mime==='text/uri-list')source=webAddress(source);
      if(existing.mime==='text/uri-list'&&this.db.prepare("SELECT id FROM assets WHERE collection=? AND mime='text/uri-list' AND source=? AND deleted=0 AND id<>?").get(existing.collection,source,id))throw Error('这个网址已在当前库中。');
    }
    const preference=fields.preference??existing.preference;
    if(!['','喜欢','不喜欢'].includes(preference))throw Error('偏好选项无效。');
    this.db.prepare('UPDATE assets SET title=?,category=?,tags=?,note=?,source=?,preference=? WHERE id=? AND deleted=0')
      .run(title,short(fields.category,60)||'待整理',JSON.stringify(cleanTags(fields.tags)),short(fields.note,8000),source,preference,id);
  }
  saveVersions(a,parts){
    const ids=[];
    let added=0;
    const match=this.db.prepare('SELECT id FROM assets WHERE collection=? AND parent=? AND hash=? AND deleted=0');
    const insert=this.db.prepare('INSERT INTO assets(id,collection,title,category,tags,note,source,mime,object,hash,parent,created,preference) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)');
    this.db.exec('SAVEPOINT save_versions');
    try{
      for(const part of parts){
        const found=match.get(a.collection,a.id,part.hash);
        if(found){ids.push(found.id);continue;}
        const id=uid();
        insert.run(id,a.collection,short(a.title,160)+' · '+part.label,a.category,a.tags,a.note,a.source,
          'image/png',part.name,part.hash,a.id,Date.now(),a.preference);
        ids.push(id);added++;
      }
      this.db.exec('RELEASE save_versions');
      return {ids:[...new Set(ids)],added};
    }catch(error){
      this.db.exec('ROLLBACK TO save_versions; RELEASE save_versions');
      throw error;
    }
  }
  copyOther(id){
    const a=this.asset(id);
    if(a.deleted)throw Error('请先恢复这份素材。');
    const collection=a.collection==='portrait'?'aesthetic':'portrait';
    const other=a.object?
      this.db.prepare('SELECT id FROM assets WHERE collection=? AND hash=? AND deleted=0').get(collection,a.hash):
      this.db.prepare("SELECT id FROM assets WHERE collection=? AND source=? AND mime='text/uri-list' AND deleted=0").get(collection,a.source);
    if(other)return {id:other.id,collection,duplicate:true};
    const copy=uid();
    this.db.prepare('INSERT INTO assets(id,collection,title,category,tags,note,source,mime,object,hash,created,preference) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(copy,collection,a.title,a.category,a.tags,a.note,a.source,a.mime,a.object,a.hash,Date.now(),a.preference);
    return {id:copy,collection,duplicate:false};
  }
  trash(ids,restore=false){
    const stmt=this.db.prepare('UPDATE assets SET deleted=? WHERE id=?');
    const stop=this.db.prepare("UPDATE jobs SET status='cancelled',detail='素材已移至回收站' WHERE asset=? AND status IN ('queued','running')");
    this.db.exec('BEGIN IMMEDIATE');
    try {
      for(const id of ids){
        stmt.run(restore?0:Date.now(),id);
        if(!restore)stop.run(id);
      }
      this.db.exec('COMMIT');
    }
    catch(e){this.db.exec('ROLLBACK');throw e;}
  }
  addJob(collection, asset, profile, kind, prompt, threadId='') {
    checkCollection(collection);
    if(asset){const item=this.asset(asset);if(item.collection!==collection||item.deleted)throw Error('素材不在当前资料库。');}
    const id=uid();this.db.prepare('INSERT INTO jobs(id,collection,asset,provider,config,kind,prompt,status,created,threadId) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .run(id,collection,asset,profile.id,JSON.stringify(profile),kind,prompt,'queued',Date.now(),threadId);return id;
  }
  pausePending(){this.db.exec("UPDATE jobs SET status='interrupted',detail='切换图库时暂停，可手动重试' WHERE status='queued'");}
  jobs(){
    return this.db.prepare(`SELECT id,collection,asset,provider,kind,prompt,status,answer,detail,created,threadId,
      CASE WHEN json_valid(config) THEN json_extract(config,'$.model') END AS model,
      CASE WHEN json_valid(config) THEN json_extract(config,'$.name') END AS providerName
      FROM jobs ORDER BY created DESC,rowid DESC`).all();
  }
  job(id){return this.db.prepare('SELECT * FROM jobs WHERE id=?').get(id);}
  next(){return this.db.prepare("SELECT * FROM jobs WHERE status='queued' ORDER BY created,rowid LIMIT 1").get();}
  status(id,status,detail=''){this.db.prepare('UPDATE jobs SET status=?,detail=? WHERE id=?').run(status,detail,id);}
  complete(job,answer,processLayout){
    this.db.exec('BEGIN IMMEDIATE');
    try{
      if(this.job(job.id)?.status!=='running')throw Error('任务已取消。');
      let message=answer;
      if(job.kind==='analyze'){
        const raw=answer.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,'');let v;
        try{v=JSON.parse(raw);}catch{throw Error('模型未返回可读取的分类结果，可更换模型或重试。');}
        if(!short(v.title)||!short(v.category)||!short(v.note))throw Error('模型返回的分类字段不完整。');
        this.edit(job.asset,{title:v.title,category:v.category,note:v.note,tags:v.tags});message=v.category+' · '+v.note;
        if(processLayout&&['split','trim'].includes(v.layout)&&!this.asset(job.asset).parent){
          try{
            const result=processLayout(job.asset,v.layout);
            message+='\n\n'+(v.layout==='split'?'自动拆图':'去白边')+' · '+(result.added?'已保存 '+result.added+' 张处理版':'已找到相同处理版')+'，保留原图。';
          }catch(error){
            message+='\n\n已完成分类并保留原图。'+short(error.message,120);
          }
        }
      }
      this.db.prepare("UPDATE jobs SET status='done',answer=?,detail='' WHERE id=?").run(short(message,24000),job.id);
      this.db.exec('COMMIT');
    }catch(e){this.db.exec('ROLLBACK');throw e;}
  }
  async backup(parent){
    const dest=path.join(parent,'Sansan Vault Backup '+new Date().toISOString().replace(/[:.]/g,'-'));
    if(path.resolve(parent)===this.root||path.resolve(parent).startsWith(this.root+path.sep))throw Error('请选择图库以外的备份位置。');
    await fsp.mkdir(dest);let snap;
    try{
      this.db.prepare('VACUUM INTO ?').run(path.join(dest,'library.sqlite'));
      snap=new DatabaseSync(path.join(dest,'library.sqlite'));
      snap.exec("UPDATE jobs SET status='interrupted',detail='备份中未完成的任务，可手动重试' WHERE status IN ('running','queued')");
      await fsp.mkdir(path.join(dest,'objects'));
      const files=snap.prepare('SELECT DISTINCT object FROM assets WHERE object IS NOT NULL').all();
      for(const row of files)await fsp.copyFile(this.file(row),path.join(dest,'objects',row.object));
      snap.close();snap=null;
      await fsp.copyFile(path.join(this.root,'vault.json'),path.join(dest,'vault.json'));return dest;
    }catch(e){snap?.close();await fsp.rm(dest,{recursive:true,force:true});throw e;}
  }
}
module.exports={Library,collections,categories,formats,atomicJSON,cleanTags,webAddress,short,checkCollection};
