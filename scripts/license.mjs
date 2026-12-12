import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const [cmd,keyFile,device,date]=process.argv.slice(2);
const policyFile=fileURLToPath(new URL('../app/access-policy.json',import.meta.url));
if (cmd==='init' && keyFile) {
  if(fs.existsSync(keyFile)||fs.existsSync(policyFile))throw Error('密钥或授权策略已存在，停止以免替换已有签名。');
  const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
  fs.mkdirSync(path.dirname(keyFile),{recursive:true,mode:0o700});
  fs.writeFileSync(keyFile, privateKey.export({type:'pkcs8',format:'pem'}),{flag:'wx',mode:0o600});
  fs.writeFileSync(policyFile,JSON.stringify({mode:'tiered',publicKey:publicKey.export({type:'spki',format:'pem'})},null,2)+'\n',{flag:'wx'});
  console.log('公开验签策略已生成。私钥仅保存在指定的发行方目录。');
} else if(cmd==='issue' && keyFile && /^[\da-f-]{36}$/i.test(device||'') && /^\d{4}-\d{2}-\d{2}$/.test(date||'')){
  const expires=Date.parse(date+'T23:59:59.999Z');
  if(!Number.isSafeInteger(expires)||expires<=Date.now()||new Date(expires).toISOString().slice(0,10)!==date)throw Error('到期日需要是未来的有效日期（UTC）。');
  const key=crypto.createPrivateKey(fs.readFileSync(keyFile));
  const expected=JSON.parse(fs.readFileSync(policyFile)).publicKey;
  if(crypto.createPublicKey(key).export({type:'spki',format:'pem'})!==expected)throw Error('私钥与当前公开版的验签公钥不匹配。');
  const payload=Buffer.from(JSON.stringify({product:'sansan-vault-public',plan:'pro',device,expires})).toString('base64url');
  const message='SV1.'+payload;
  console.log(message+'.'+crypto.sign(null,Buffer.from(message),key).toString('base64url'));
} else {
  console.error('用法：node scripts/license.mjs issue <私钥路径> <设备码> YYYY-MM-DD');process.exitCode=2;
}
