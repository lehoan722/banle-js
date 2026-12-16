// V3.4C.3.1: phan tich tu dien thuan JS, ke thua C2; KHONG tao vector.
const MAX_PROMPTS=10;
const STOP=new Set('toi minh em anh chi khach can tim mot chiec cai mau dang kieu loai cho voi co khong hoi rat va cua hang san pham giup muon lay xem nhu the nay nay kia de di mac do hang phan phia bang tren duoi'.split(' '));
const CONTEXT_STOP=new Set(['nam','nu','mau','kieu','loai']);
const PHRASE_HINTS=[
  ['ao phong co be','áo phông cổ bẻ'],['ao thun co be','áo thun cổ bẻ'],['ao phong co co','áo phông có cổ'],['ao thun co co','áo thun có cổ'],
  ['dep mot quai','dép một quai'],['dep 1 quai','dép 1 quai'],['dep hai quai','dép hai quai'],['dep 2 quai','dép 2 quai'],['dep xo ngon','dép xỏ ngón'],['dep le','dép lê'],
  ['chay bo','chạy bộ'],['chong nuoc','chống nước'],['vai luoi','vải lưới'],['thoang khi','thoáng khí'],['mu giay bang vai luoi','mũ giày bằng vải lưới'],['phan mu giay','mũ giày'],['phan mu','mũ giày'],['mu giay','mũ giày'],['vai kin','vải kín']
];
const norm=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-z0-9\s-]/g,' ').replace(/\s+/g,' ').trim();
const uniq=a=>[...new Set(a.filter(Boolean))];
function detectType(q,typeConfigs){const n=norm(q);let best=null;for(const cfg of typeConfigs){for(const alias of cfg.aliases||[]){const a=norm(alias);if(!a)continue;const re=new RegExp(`(?:^|\\s)${a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\\ /g,'\\s+').replace(/ /g,'\\s+')}(?:$|\\s)`);if(re.test(n)){const len=a.split(/\s+/).length;if(!best||len>best.len||len===best.len&&Number(cfg.muc_uu_tien||0)>Number(best.cfg.muc_uu_tien||0))best={cfg,len,alias:a}}}}return best?.cfg||null}
function phraseSuggestions(n,tokens,used){const out=[];const add=x=>{if(x&&!out.includes(x))out.push(x)};for(const[needle,label]of PHRASE_HINTS)if((' '+n+' ').includes(' '+needle+' '))add(label);for(let len=3;len>=2;len--)for(let i=0;i<=tokens.length-len;i++){if(Array.from({length:len},(_,j)=>used[i+j]).some(Boolean))continue;const seg=tokens.slice(i,i+len),meaningful=seg.filter(w=>!STOP.has(w)&&!CONTEXT_STOP.has(w)&&w.length>1);if(meaningful.length>=2)add(seg.join(' '))}for(let i=0;i<tokens.length;i++){if(used[i]||STOP.has(tokens[i])||CONTEXT_STOP.has(tokens[i])||tokens[i].length<=2)continue;if(!out.some(x=>norm(x).split(' ').includes(tokens[i])))add(tokens[i])}return out.slice(0,8)}
function parse(q,dict){const n=norm(q),tokens=n.split(/\s+/).filter(Boolean),used=Array(tokens.length).fill(false),matches=[],protectedRanges=[];for(const[needle]of PHRASE_HINTS){const pp=needle.split(/\s+/);if(pp.length<2)continue;for(let i=0;i<=tokens.length-pp.length;i++)if(pp.every((w,j)=>tokens[i+j]===w))protectedRanges.push([i,i+pp.length-1])}for(const d of dict){const p=String(d.cum_tu_khong_dau||'').split(/\s+/).filter(Boolean);if(!p.length)continue;for(let i=0;i<=tokens.length-p.length;i++){if(p.length===1&&protectedRanges.some(([a,b])=>i>=a&&i<=b))continue;if(p.every((w,j)=>tokens[i+j]===w)&&p.every((_,j)=>!used[i+j])){matches.push({...d,start:i,end:i+p.length-1});for(let j=0;j<p.length;j++)used[i+j]=true}}}return{n,tokens,matches:matches.sort((a,b)=>a.start-b.start),unknown:phraseSuggestions(n,tokens,used)}}
function variants(p,typeCfg){const sorted=p.matches.slice().sort((a,b)=>a.start-b.start),types=sorted.filter(x=>x.loai==='loai_hang'),main=types[0],mods=sorted.filter(x=>x!==main&&x.en_chinh),baseMods=mods.map(x=>x.en_chinh).filter(Boolean),out=[];
  if(typeCfg?.text_prompts?.length){for(const t of typeCfg.text_prompts)out.push([...baseMods,String(t||'').trim()].filter(Boolean).join(' '))}
  if(main){const names=uniq([main.en_chinh,...(Array.isArray(main.en_bien_the)?main.en_bien_the:[])]).slice(0,3);for(const t of names)out.push([...baseMods,t].join(' '));for(const m of mods){const alt=Array.isArray(m.en_bien_the)?m.en_bien_the[0]:null;if(alt)out.push([...mods.map(x=>x===m?alt:x.en_chinh).filter(Boolean),main.en_chinh].join(' '))}}
  else {const x=sorted.map(a=>a.en_chinh).filter(Boolean);if(x.length)out.push(x.join(' '));else out.push(p.n)}
  return uniq(out).slice(0,6)
}
function prompts(ens){const out=[];for(const e of ens){out.push({kind:'RAW',text:e});out.push({kind:'PHOTO',text:'a photo of '+e})}return out.slice(0,MAX_PROMPTS)}

export function phanTichVanBanV3(cau,nguon){
 const dict=(Array.isArray(nguon?.tu_dien)?nguon.tu_dien:[]).map(d=>({cum_tu_khong_dau:norm(d.cum_khong_dau),cum_tu_vi:d.cum_tu,en_chinh:d.tieng_anh,en_bien_the:d.bien_the,loai:d.loai,muc_uu_tien:Number(d.uu_tien)||0})).filter(x=>x.cum_tu_khong_dau&&x.en_chinh).sort((a,b)=>b.cum_tu_khong_dau.split(/\s+/).length-a.cum_tu_khong_dau.split(/\s+/).length||b.muc_uu_tien-a.muc_uu_tien);
 // The surveyed dictionary has ao da (ao da with tone) = wool coat; distinguish explicit accented leather phrase.
 const raw=String(cau||'').normalize('NFC').toLowerCase();
 if(/(?:^|\s)áo\s+da(?=\s|$|[,.!?])/u.test(raw)){const da=dict.find(x=>x.cum_tu_khong_dau==='ao khoac da'&&x.en_chinh==='leather jacket');if(da){for(let i=dict.length-1;i>=0;i--)if(dict[i].cum_tu_khong_dau==='ao da')dict.splice(i,1);dict.unshift({...da,cum_tu_khong_dau:'ao da',cum_tu_vi:'áo da'});}}
 const types=(Array.isArray(nguon?.chung_loai)?nguon.chung_loai:[]).map(x=>({loai_key:x.ma_loai,ten_hien_thi:x.ten_loai,aliases:x.tu_dong_nghia,text_prompts:x.mo_ta_tim_anh,nhom_boost:x.nhom_phu_hop,muc_uu_tien:x.uu_tien}));
 const p=parse(String(cau||'').slice(0,1000),dict),type=detectType(cau,types);
 return {tu:p.matches,chu_de:type,mo_ta_tim_anh:prompts(variants(p,type)).map(x=>x.text),chua_hieu:p.unknown};
}
