'use strict';
globalThis.captureTarget=(()=>{
  function webUrl(raw,base) {
    if(typeof raw!=='string'||!raw||raw.length>8192||/[\x00-\x1f\x7f]/.test(raw))return '';
    try {const u=new URL(raw,base);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password&&u.hostname?u.href:'';}catch{return '';}
  }
  function site(raw){
    const url=webUrl(raw);if(!url)return '';const host=new URL(url).hostname.toLowerCase();
    if(/(^|\.)xiaohongshu\.com$/.test(host))return 'xhs';
    if(/(^|\.)pinterest\.(com|co\.uk|ca|de|fr|es|it|jp|com\.au)$/.test(host))return 'pin';
    return '';
  }
  function item(raw,platform) {
    const url=webUrl(raw);if(!platform||site(url)!==platform)return '';
    const path=new URL(url).pathname;
    if(platform==='xhs')return /^\/(?:explore|discovery\/item|search_result)\/[a-f0-9]{24}\/?$/i.test(path)||/^\/user\/profile\/[a-f0-9]{24}\/[a-f0-9]{24}\/?$/i.test(path)?url:'';
    return /^\/pin\/(?:[^/]*--)?\d+\/?$/.test(path)?url:'';
  }
  function cardLink(platform,direct,links,declared='',cover=''){
    const candidates=[direct,...links].map(raw=>item(raw,platform)).filter(Boolean);
    const id=url=>new URL(url).pathname.split('/').filter(Boolean).at(-1).split('--').at(-1).toLowerCase();
    const known=[direct,cover].map(raw=>item(raw,platform)).filter(Boolean).map(id);
    if(platform==='xhs'&&/^[a-f0-9]{24}$/i.test(declared))known.push(declared.toLowerCase());
    const ids=new Set(known.length?known:candidates.map(id));
    if(ids.size!==1)return '';
    const matching=candidates.filter(url=>ids.has(id(url)));
    return matching.find(url=>platform==='xhs'&&new URL(url).searchParams.get('xsec_token')?.trim())||matching[0]||'';
  }
  function resolve(page,link){
    const base=webUrl(page),platform=site(base);if(!base)return '';
    if(platform)return item(link,platform)||item(base,platform);
    const address=webUrl(link);
    return address&&!/\.(?:jpe?g|png|web[pm]|gif|mp4|m3u8|avif|mov)($|[?#])/i.test(address)?address:base;
  }
  return {webUrl,site,item,resolve,cardLink};
})();
