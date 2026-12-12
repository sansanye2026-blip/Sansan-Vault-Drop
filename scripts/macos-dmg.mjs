import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
const [build,file]=process.argv.slice(2);
if(process.platform!=='darwin'||!build||!file)throw Error('在 macOS 上指定打包目录和输出 DMG 路径。');
const src=path.resolve(build), dest=path.resolve(file);
const stage=await fs.mkdtemp(path.join(os.tmpdir(),'vault-disk-'));
try{
  await fs.mkdir(path.dirname(dest),{recursive:true});
  execFileSync('/usr/bin/ditto',[path.join(src,'Sansan Vault Public.app'),path.join(stage,'Sansan Vault Public.app')]);
  await fs.symlink('/Applications',path.join(stage,'Applications'));
  const notices=path.join(stage,'Licenses');await fs.mkdir(notices);
  for(const doc of ['LICENSE','LICENSES.chromium.html'])await fs.copyFile(path.join(src,doc),path.join(notices,doc));
  execFileSync('/usr/bin/hdiutil',['create','-ov','-format','UDZO','-fs','HFS+','-volname','Sansan Vault Drop 内测版','-srcfolder',stage,dest],{stdio:'inherit'});
  execFileSync('/usr/bin/hdiutil',['verify',dest],{stdio:'inherit'});
}finally{await fs.rm(stage,{recursive:true,force:true});}
