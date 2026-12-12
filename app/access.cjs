'use strict';
const crypto = require('node:crypto');
const policy = require('./access-policy.json');
const day = 86_400_000;
function verifiedExpiry(code, device, publicKey, now) {
  if (typeof code !== 'string' || code.length > 3500) return 0;
  const fields = code.split('.');
  if (fields.length !== 3 || fields[0] !== 'SV1') return 0;
  try {
    const [prefix, data, signature] = fields;
    if (!/^[A-Za-z0-9_-]+$/.test(data) || !/^[A-Za-z0-9_-]{86}$/.test(signature)) return 0;
    if (!crypto.verify(null, Buffer.from(prefix+'.'+data), publicKey, Buffer.from(signature,'base64url'))) return 0;
    const grant = JSON.parse(Buffer.from(data, 'base64url'));
    return grant.product==='sansan-vault-public' && grant.plan==='pro' && grant.device===device &&
      Number.isSafeInteger(grant.expires) && grant.expires>now ? grant.expires : 0;
  } catch { return 0; }
}
function access(settings, config=policy, now=Date.now()) {
  const mode=config.mode;
  if (mode==='open') return {mode,pro:true,canTrial:false,label:'全部功能已免费开放'};
  const expiry=verifiedExpiry(settings.license,settings.device,config.publicKey,now);
  const trial=Number.isSafeInteger(settings.trialStart) && settings.trialStart<=now ? settings.trialStart+7*day : 0;
  const end=Math.max(expiry,trial), pro=end>now;
  const date=pro?new Date(end).toLocaleDateString('zh-CN'):'';
  return {mode,pro,canTrial:!pro && settings.trialStart==null,expires:pro?end:null,
    label:pro?(expiry>=trial?'Pro 授权至 ':'试用至 ')+date:(settings.trialStart==null?'可免费试用 7 天':'基础版 · 试用已结束')};
}
function startTrial(settings,update) {
  if (!access(settings).canTrial) throw Error('本机当前无法开始新的试用。');
  update({trialStart:Date.now()});
}
function activate(settings,code,update) {
  const clean=String(code).trim(), now=Date.now();
  const expiry=verifiedExpiry(clean,settings.device,policy.publicKey,now);
  if (!expiry) throw Error('授权码无效、已到期或属于其他设备。');
  if(expiry<verifiedExpiry(settings.license,settings.device,policy.publicKey,now))throw Error('本机现有授权的有效期更长。');
  update({license:clean});
}
function requireFeature(settings,feature) {
  if(!['batch','automatic'].includes(feature))throw Error('未知授权功能。');
  if(!access(settings).pro)throw Error('此功能需要有效的 Pro 或试用授权。');
}
module.exports={access,startTrial,activate,requireFeature,verifiedExpiry};
