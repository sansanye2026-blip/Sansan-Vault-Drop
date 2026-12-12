import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {packager} from '@electron/packager';
const root=fileURLToPath(new URL('../',import.meta.url));
const pkg=JSON.parse(await fs.readFile(path.join(root,'package.json')));
const args=Object.fromEntries(process.argv.slice(2).map(arg=>{const i=arg.indexOf('=');if(i<3)throw Error('使用 --name=value 格式');return [arg.slice(2,i),arg.slice(i+1)];}));
const platform=args.platform||process.platform, arch=args.arch||process.arch;
if(!['darwin','win32'].includes(platform)||!['arm64','x64'].includes(arch))throw Error('仅支持 macOS 或 Windows 的 x64 / arm64 构建。');
const bundleName=platform==='darwin' ? pkg.productName+' Public' : pkg.productName;
const buildTemp=await fs.mkdtemp(path.join(os.tmpdir(),'sansan-vault-build-'));
const stage=path.join(buildTemp,'source');
try{
  await fs.mkdir(stage);
  await fs.cp(path.join(root,'app'),path.join(stage,'app'),{recursive:true,filter:file=>!path.basename(file).startsWith('.')});
  const {scripts,devDependencies,...manifest}=pkg;
  const out=path.resolve(args.out||path.join(root,'dist'));
  await fs.mkdir(out,{recursive:true});
  await fs.writeFile(path.join(stage,'package.json'),JSON.stringify(manifest));
  const dirs=await packager({dir:stage,tmpdir:buildTemp,out,platform,arch,
    name:bundleName,appBundleId:'studio.sansanye.vault.public',appCategoryType:'public.app-category.photography',
    protocols:platform==='darwin'?[{name:'Sansan Vault Public Capture',schemes:['sansan-vault-public']}]:undefined,
    appCopyright:'Copyright SansanYe',appVersion:pkg.version,buildVersion:pkg.version,asar:true,prune:false,
    electronVersion:devDependencies.electron,electronZipDir:args['runtime-dir']?path.resolve(args['runtime-dir']):undefined,
    icon:path.join(root,'app','media',platform==='win32'?'icon.ico':'icon.icns'),
    win32metadata:{CompanyName:'SansanYe',FileDescription:'Sansan Vault',ProductName:'Sansan Vault'},overwrite:true});
  if(platform==='darwin'&&process.platform==='darwin'){
    for(const dir of dirs){
      const bundle=path.join(dir,bundleName+'.app');
      execFileSync('/usr/bin/codesign',['--force','--deep','--sign','-',bundle],{stdio:'inherit'});
      execFileSync('/usr/bin/codesign',['--verify','--deep','--strict',bundle],{stdio:'inherit'});
    }
  }
  console.log(dirs.join('\n'));
}finally{await fs.rm(buildTemp,{recursive:true,force:true});}
