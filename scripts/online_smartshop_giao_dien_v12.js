import {taiAnhDem} from './online_anh_dem_v14.js?v=14b';
export const el=(tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;return e;};
const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/gi,'d').toLowerCase();
const ROOT='./anh_nhom_smartshop/';
const BASE='https://rddjrmbyftlcvrgzlyby.supabase.co/storage/v1/object/public/anhsanpham/';
const imageKey=/^smartshop-v12\/[a-f0-9-]{36}\.webp$/;
export function anhCaiDat(key){return imageKey.test(String(key||''))?BASE+key:'';}
export function anhNhom(g,i,cfg={}){
 const key=i?'nho:'+i.code:'lon:'+g.id, custom=anhCaiDat(cfg.anh?.[key]);if(custom)return custom;
 const n=fold(g.name),small=fold(i?.name),c=String(i?.code||'').toUpperCase();
 const big=/phu kien|tui|that lung|vi da/.test(n)?5:/\bbo\b|the thao/.test(n)?4:/giay|dep/.test(n)?3:/quan/.test(n)?2:/ret|dong|khoac|len/.test(n)?1:0;
 if(!i)return ROOT+'nhom_lon_'+big+'.webp';
 let k=['LT'].includes(c)||/len.*tron/.test(small)?0:['LB'].includes(c)||/len.*be/.test(small)?1:/ao da|khoac da/.test(small)?2:/phao/.test(small)?3:/ao gio/.test(small)?4:/giu nhiet|thu dong.*tron/.test(small)?5:/polo|phong.*be/.test(small)?6:/so mi/.test(small)?7:/quan.*(au|vai|tay)/.test(small)?8:/jean|quan bo/.test(small)?9:/giay.*da|giay tay/.test(small)?10:/sneaker|giay.*the thao/.test(small)?11:-1;
 return k<0?ROOT+'nhom_lon_'+big+'.webp':ROOT+'nhom_nho_'+k+'.webp';
}
export function nutNhom(g,i,cfg,click,first=false){
 const b=el('button','','ht-ss-cat ht-ss12-category');b.type='button';b.onclick=click;
 const im=el('img');im.alt='';const target=anhNhom(g,i,cfg),fallback=anhNhom(g,i,{});im.src=!i?fallback:target;im.loading=first?'eager':'lazy';im.decoding='async';im.onerror=()=>{im.onerror=null;im.src=fallback;};if(!i&&target!==fallback){const custom=new Image();custom.decoding='async';custom.onload=()=>{im.src=target;};custom.src=target;}b.append(im,el('span',i?.name||g.name));return b;
}
export function nutLon(b,icon,label){
 b.replaceChildren(el('span',icon,'ht-ss12-icon'),el('span',label,'ht-ss12-label'));return b;
}
export function apDungGiaoDien(cfg={}){
 const body=document.body;body.classList.add('ht-ss12-page');body.dataset.ssTheme=['dark','light','navy'].includes(cfg.theme)?cfg.theme:'navy';body.classList.toggle('ss12-sparkle',cfg.sparkle!==false);body.classList.toggle('ss12-sale-fx',cfg.sale_effect!==false);
 const bg=anhCaiDat(cfg.background);
 if(bg)body.style.setProperty('--ss12-bg-image','url("'+bg+'")');else body.style.removeProperty('--ss12-bg-image');
 document.documentElement.style.background=body.dataset.ssTheme==='light'?'#f1f4f7':body.dataset.ssTheme==='dark'?'#131313':'#111c2b';
 try{localStorage.setItem('ht_ss121_style',JSON.stringify({theme:body.dataset.ssTheme,sparkle:cfg.sparkle!==false,sale_effect:cfg.sale_effect!==false,background:bg?cfg.background:''}));}catch{}
}
export function pctGiam(c){
 const gross=Number(c.gia_bao),net=Number(c.gia_sau_km??c.gia_bao);
 if(c.gia_bao==null||!Number.isFinite(gross)||gross<=0||!Number.isFinite(net)||net<0||net>=gross)return 0;
 return Math.max(1,Math.min(100,Math.round((gross-net)*100/gross)));
}
export const anhGoc=ma=>BASE+encodeURIComponent(String(ma))+'.JPG';
export function anhSanPham(im,c,cfg={},priority=false){
 const full=anhGoc(c.masp);im.alt=c.ten||c.masp;im.loading=priority?'eager':'lazy';im.decoding='async';im.fetchPriority=priority?'high':'auto';
 const thumb=cfg.thumb===true?full.replace('/object/public/','/render/image/public/')+'?width=440&height=586&quality=75&resize=contain':full;
 taiAnhDem(im,thumb,full,priority);return full;
}
export function ganTem(a,c,index){
 let wrap=a.querySelector('.ht-ss12-photo'),im=a.querySelector('img');if(!im)return;
 if(!wrap){wrap=el('div','','ht-ss12-photo');im.before(wrap);wrap.append(im);}
 wrap.querySelectorAll('.ht-ss12-pct,.ht-ss12-num').forEach(x=>x.remove());
 const pct=pctGiam(c);if(pct)wrap.append(el('span','−'+pct+'%','ht-ss12-pct'));
 if(index)wrap.append(el('span',String(index),'ht-ss12-num'));
}
