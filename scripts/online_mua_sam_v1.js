import {goiYSize181,soDoTuSize181,loiGio181,locSoDoGoiY181} from './online_size_v181.js?v=181';
import {chiaSeCuaHang,moTheV17,lienHeDatHang19a} from './online_mua_sam_mo_v17.js?v=19a2';
import {hanhDong19a} from './online_ai_hanh_dong_v19a.js?v=19a';
import {taoBoNhoV16} from './online_bo_nho_v16.js?v=19a2';
import {choNhanThe} from './online_khong_gian_khach_v14b.js?v=14b';
import {huyAnhDem,taiAnhDem} from './online_anh_dem_v14.js?v=19a1';
import {nutNhom,nutLon,apDungGiaoDien,anhSanPham,ganTem,anhGoc} from './online_smartshop_giao_dien_v12.js?v=16';
import {theGon,phongAnh} from './online_giao_dien_v181.js?v=181';
const el=(tag,t='',cls='')=>{const x=document.createElement(tag);x.textContent=t;if(cls)x.className=cls;return x;};
const btn=(t,f,cls='')=>{const x=el('button',t,cls);x.type='button';x.onclick=f;return x;};
const money=x=>Number.isFinite(Number(x))&&x!=null?Number(x).toLocaleString('vi-VN')+' đ':'Hỏi shop';
const code=x=>String(x||'').trim().toUpperCase();
const icon=g=>g.kind==='giay'?'👟':g.kind==='quan'?'👖':/ret|dong|rét|đông|ấm/i.test(g.name)?'🧥':'👕';
const labelSize=(k,s)=>k==='giay'?s:k==='quan'?s+' / '+(Number(s)-10):s+' / '+['S','M','L','XL','2XL','3XL','4XL','5XL','6XL','7XL','8XL'][Number(s)-38];
const valid=s=>/^(0|3[89]|4[0-8])$/.test(String(s));
const labelState={con_hang:'Còn hàng',can_xac_nhan:'Cần xác nhận',het_hang:'Hết hàng',hoi_shop:'Hỏi shop'};
// UI validation only; server remains authoritative for stock, size and price.
export function kiemTraBoLocV18(kind,q){
 const cao=Number(q.chieu_cao),nang=Number(q.can_nang),low=q.min===''?0:Number(q.min),high=q.max===''?100000000:Number(q.max);
 if(kind==='giay'&&!q.size)return {field:'size',message:'Chọn size giày thường dùng.'};
 if(kind!=='phukien'&&kind!=='giay'){
  if(q.chieu_cao!==''&&!(cao>=50&&cao<=250))return {field:'tall',message:'Chiều cao phải từ 50 đến 250 cm.'};
  if(q.can_nang!==''&&!(nang>=10&&nang<=300))return {field:'weight',message:'Cân nặng phải từ 10 đến 300 kg.'};
  if(!q.size&&(!(cao>=50&&cao<=250)||!(nang>=10&&nang<=300)))return {field:!(cao>=50&&cao<=250)?'tall':'weight',message:'Chọn size thường mặc hoặc nhập đủ chiều cao, cân nặng.'};
 }
 if(!Number.isSafeInteger(low)||!Number.isSafeInteger(high)||low<0||high>100000000||low>high)return {field:'min',message:'Khoảng giá không hợp lệ.'};
 return null;
}
export function demGioV18(draft){return draft.trang_thai==='nhap'?(draft.items||[]).reduce((n,x)=>n+Math.max(0,Number(x.so_luong??1)||0),0):0;}
export function khoiTaoMuaSam({row,root,floating,request,ask,chatHeader,chatOpen,quickSend,quickPhoto,onEpoch,home,albumRoot,album=[],cacheKey=null,onAlbumChanged,onAlbumZoom}){
 let menu=null,menuAt=0,menuPromise=null,loading=false,used=null,epoch=null,epochAt=0,expires=null,draft={items:[],yeu_thich:[],trang_thai:'nhap'},allowed=new Set(),profile={},screens=[],screen=null,photoOK=false,config={},configVer=-1,homeReady=false,donAt=0,quyenAt=0;
 const recentLimit=()=>[40,80,120,160,200].includes(config.recent_limit_v16)?config.recent_limit_v16:200;
 const recent=taoBoNhoV16(cacheKey,recentLimit,()=>{try{panel.close();}catch{};document.body.replaceChildren(el('p','Không gian đã thay đổi. Đang kiểm tra quyền…'));location.reload();});
 let cacheReady=false;function initRecent(){if(cacheReady)return;cacheReady=true;void recent.init().then(drawState);}
 const panel=el('dialog','','ht-ss-v1 ht18-shop-dialog');panel.setAttribute('aria-label','Trung tâm mua sắm Hoàn Tuyết');
 const head=el('div','','ht-ss-head'),title=el('strong','Tự mua sắm');
 const back=btn('‹',()=>goBack()),homeBtn=btn('⌂',()=>goHome()),msg=btn('💬',()=>openChat()),basket=btn('',()=>showDraft(),'ht18-cart-head');const basketLabel=el('span','Giỏ hàng','ht18-cart-label'),basketCount=el('span','0','ht18-cart-count');basket.append(el('span','🛒','ht18-cart-icon'),basketLabel,basketCount);
 back.setAttribute('aria-label','Quay lại');homeBtn.setAttribute('aria-label','Trang chủ');msg.setAttribute('aria-label','Nhắn shop');basket.setAttribute('aria-label','Đã chọn mua');
 head.append(back,homeBtn,title,msg,basket);
 const labels=[];function quotaBar(){const q=el('div','','ht-ss-quota');const count=el('span','Mua sắm không giới hạn'),history=btn('Xem lại ảnh',()=>showAll(),'secondary');q.append(count,history);labels.push({q,count,history});return q;}
 const note=el('div','','ht-ss-note');note.setAttribute('role','status');
 const main=el('div','','ht-ss-main');const bottom=el('form','','ht-ss-quick');const input=el('input');input.placeholder='Nhắn tin cho shop…';input.maxLength=1000;input.setAttribute('aria-label','Tin nhắn nhanh');const send=el('button','Gửi');send.type='submit';
 const photo=btn('📷',()=>{panel.close();quickPhoto?.();});photo.setAttribute('aria-label','Gửi ảnh');photo.hidden=true;
 bottom.append(photo,input,send);bottom.onsubmit=e=>{e.preventDefault();const body=input.value.trim();if(body&&quickSend?.(body)){input.value='';note.textContent='Đã đưa tin vào hàng gửi. Xem phản hồi ở Tin nhắn.';}};
 const filterBar=el('div','','ht18-filter-bar');filterBar.hidden=true;panel.append(head,quotaBar(),filterBar,note,main,bottom);document.body.append(panel);
 root.classList.add('ht-ss-home');
 const topquota=quotaBar();root.insertBefore(topquota,row);if(chatHeader)chatHeader.after(quotaBar());
 const open=btn('🛍 Tự mua sắm',()=>start(false)),saleBtn=btn('🏷 Hàng giảm giá',()=>start(true)),cart=btn('🛒 Đã chọn mua',()=>showDraft()),favHome=btn('♡ Yêu thích',()=>showFav()),my=btn('♙ Hồ sơ / Size',()=>showProfile());
 const zalo=el('a','☎ Gọi Zalo CS2','ht-ss-zalo');zalo.href='https://zalo.me/0392029106';zalo.target='_blank';zalo.rel='noopener noreferrer';
 const floatCart=floating?btn('🛒 Giỏ hàng (0)',()=>showDraft(),'ht18-float-cart'):null;if(floatCart)floating.append(floatCart);
 row.classList.add('ht-ss-home-grid');saleBtn.classList.add('ht-ss12-sale');row.append(open,saleBtn,cart,favHome,my,zalo);
 const gridHome=document.getElementById('ht14-home-preview-grid')||el('div','','ht-ss-group-grid ht-ss12-home-cats'),catTitle=document.getElementById('ht14-home-preview-title')||el('h2','Khám phá bộ sưu tập','ht-ss12-cat-title');catTitle.hidden=false;gridHome.setAttribute('aria-busy','true');if(!gridHome.children.length)for(let i=0;i<2;i++)gridHome.append(el('div','','ht-ss12-skeleton'));
 const contacts=el('div','','ht-ss12-contacts');row.after(catTitle,gridHome,contacts);document.getElementById('ht14-home-preview')?.remove();
 nutLon(open,'🛍','Tự mua sắm');nutLon(saleBtn,'🏷','Giảm giá');nutLon(my,'♙','Hồ sơ / Size');nutLon(row.firstElementChild,'💬','Nhắn shop');
 const albumDetails=el('details','','ht-ss12-album'),albumTitle=el('summary','Mẫu shop đã gửi');
 let shopCodes=new Set(),albumSig=null,shopVersion=null;
 if(albumRoot){albumDetails.append(albumTitle);albumRoot.before(albumDetails);albumDetails.append(albumRoot);row.after(albumDetails);albumDetails.hidden=true;}
 function syncShopAlbum(items){
  if(!albumRoot||!Array.isArray(items))return;
  const sig=JSON.stringify(items);if(sig===albumSig)return;
  const oldKeys=new Set([...albumRoot.querySelectorAll('article[data-ht211-masp]')].map(x=>x.dataset.ht211Masp+'|'+x.dataset.ht113Size));
  const first=albumSig===null;albumSig=sig;
  shopCodes=new Set(items.map(x=>code(x.masp)));
  for(const im of albumRoot.querySelectorAll('img'))huyAnhDem(im);
  albumRoot.replaceChildren();
  for(const p of items){
   const c={...p,masp:String(p.masp||''),ten:p.tensp||p.ten||p.masp,size:String(p.size??''),tinh_trang:'hoi_shop'};
   if(!c.masp)continue;
   const a=el('article','','card');a.dataset.ht211Masp=c.masp;a.dataset.ht113Size=c.size;
   const im=el('img');im.hidden=true;im.alt=c.ten;im.loading='lazy';im.decoding='async';im.dataset.ssSrc=anhGoc(c.masp);im.tabIndex=0;
   im.onclick=()=>{if(!im.hidden&&im.naturalWidth){onAlbumZoom?.(c.masp);phongAnh(anhGoc(c.masp),c.masp);}};im.onkeydown=e=>{if(e.key==='Enter')im.click();};
   const price=el('p','','price');if(c.gia_bao!=null&&Number(c.gia_bao)>Number(c.gia_sau_km??c.gia_bao))price.append(el('del',money(c.gia_bao),'old-price'));price.append(el('span',money(c.gia_sau_km??c.gia_bao)));
   a.append(im,el('div','Mã: '+c.masp+(c.size?' · Size: '+c.size:''),'desc'),price,el('p',c.ghichu||'','desc'));
   albumRoot.append(a);albumSetup(a,c);
  }
  albumTitle.textContent='Mẫu shop đã gửi ('+items.length+')';
  albumDetails.hidden=!items.length;
  // New gallery / new samples expand automatically; an unchanged poll never resets the view.
  if(items.length&&(first||items.some(p=>!oldKeys.has(String(p.masp)+'|'+String(p.size??'')))))albumDetails.open=true;
  onAlbumChanged?.();
 }

 function setConfig(d){
  if(!d||d.version===configVer)return;configVer=d.version;config=d.config||{};apDungGiaoDien(config);
  const h=document.querySelector('body > header');if(h){h.replaceChildren(el('h2',config.brand||'HOÀNTUYẾT','ht-ss12-brand'),el('div',config.subtitle||'SINCE 2004','ht-ss12-subtitle'));}
  nutLon(saleBtn,'🏷',config.sale_label||'Giảm giá');zalo.href='https://zalo.me/'+(config.zalo_cs2||'0392029106');zalo.textContent='☎ Gọi Zalo CS2';
  contacts.replaceChildren();for(const [label,url] of [['Zalo CS1',config.zalo_cs1?'https://zalo.me/'+config.zalo_cs1:''],['Facebook',config.facebook]])if(url){const a=el('a',label,'ht-ss12-contact');a.href=url;a.target='_blank';a.rel='noopener noreferrer';contacts.append(a);}
 }
 const menuCacheKey='ht_ss15c_menu_'+(document.body.dataset.ht15cCs||'legacy');
 let lastMenuDrawn=null;function drawHome(d){setConfig(d.giaodien);const sig=JSON.stringify([d.groups,d.giaodien]);if(lastMenuDrawn===sig)return;lastMenuDrawn=sig;gridHome.replaceChildren();gridHome.setAttribute('aria-busy','false');catTitle.hidden=false;for(const [j,g] of d.groups.entries())gridHome.append(nutNhom(g,null,config,()=>{if(loading)return;show();go(g.name,{push:false});void run(async()=>{const fresh=await getMenu();drawHome(fresh);const gg=fresh.groups.find(x=>String(x.id)===String(g.id));if(!gg)throw Error('Nhóm hàng đã thay đổi. Vui lòng chọn lại.');const sub=el('div','','ht-ss-group-grid');for(const [j,i] of gg.items.entries())sub.append(nutNhom(gg,i,config,()=>filters(gg,i,false),j<2));main.append(sub);});},j<2));if(!d.groups.length)gridHome.append(el('p','Chưa có nhóm hàng đang mở.'));}
 try{const cached=JSON.parse(localStorage.getItem(menuCacheKey)||'null');if(cached&&Date.now()-cached.at<86400000&&Array.isArray(cached.groups))drawHome(cached);}catch{}
 async function ready(){if(homeReady&&(Date.now()-menuAt<60000||panel.open||loading))return;homeReady=true;try{const d=await getMenu();drawHome(d);}catch(e){gridHome.setAttribute('aria-busy','false');if(!lastMenuDrawn)gridHome.replaceChildren();const retry=btn('Chưa kết nối · Tải lại nhóm hàng',()=>{homeReady=false;void ready();});retry.dataset.ht14Retry='1';gridHome.querySelectorAll('[data-ht14-retry]').forEach(el=>el.remove());gridHome.append(retry);homeReady=false;}}

 const card=el('button','','ht-ss-member');card.type='button';card.onclick=async()=>{if(document.body.dataset.ht17Guest==='1')return moTheV17(new URLSearchParams(location.search).get('t'));await choNhanThe();const t=new URLSearchParams(location.search).get("t");location.href="/hoantuyet_the_khach.html"+(t?"?gio="+encodeURIComponent(t):"");};card.append(el('strong','HOÀNTUYẾT · Không gian của bạn'),el('small','Thẻ khách hàng điện tử  ›'));root.prepend(card);card.after(btn('Chia sẻ cửa hàng',chiaSeCuaHang,'ht17-share'));
 if(document.body.dataset.ht15cJoined==='0'){const group=window.HT_ZALO?.getActiveGroup?.();const url=group?.url||window.HT_ZALO?.getGroupUrl?.();if(/^https:\/\/zalo\.me\/g\//.test(url||'')){const link=el('a','🎁 Tham gia cộng đồng khuyến mại HOÀNTUYẾT','ht-ss12-contact');link.href=url;link.target='_blank';link.rel='noopener noreferrer';card.after(link);}}

 const statusText=()=>recent.count()?'Không giới hạn · '+recent.count()+' mẫu gần đây':'Mua sắm không giới hạn';
 function drawState(){
  for(const {q,count,history} of labels){count.textContent=statusText();q.classList.remove('warn');history.disabled=used==null;}
  const qty=demGioV18(draft);
  basketCount.textContent=String(qty);basket.setAttribute('aria-label','Giỏ hàng, '+qty+' sản phẩm');if(floatCart){floatCart.textContent='🛒 Giỏ hàng ('+qty+')';floatCart.setAttribute('aria-label','Giỏ hàng, '+qty+' sản phẩm');}nutLon(cart,'🛒','Giỏ hàng ('+qty+')');nutLon(favHome,'♡','Yêu thích ('+(draft.yeu_thich?.length||0)+'/50)');
  document.querySelectorAll('[data-ss-fav]').forEach(b=>{const on=draft.yeu_thich?.includes(b.dataset.ssFav);b.textContent=on?'♥':'♡';b.setAttribute('aria-pressed',String(!!on));b.setAttribute('aria-label',on?'Bỏ yêu thích':'Yêu thích');});
  document.querySelectorAll('[data-ss-buy]').forEach(b=>{const [m,s]=b.dataset.ssBuy.split('|');const on=draft.trang_thai==='nhap'&&draft.items?.some(x=>code(x.masp)===m&&String(x.size)===s);b.textContent=on?(b.dataset.ssAlbumBuy?'✓ Đã chọn':'✓ Mua'):(b.dataset.ssAlbumBuy?'Chọn mua':'+ Mua');b.setAttribute('aria-pressed',String(!!on));});
 }
 function update(d){
  if(!d)return false;const qstamp=Date.parse(d.quyen_luc)||0;if(qstamp&&quyenAt&&qstamp<quyenAt)return false;if(qstamp)quyenAt=qstamp;else if(d.luot===null)quyenAt=0;const stamp=Date.parse(d.cap_luc)||0;if(stamp&&epochAt&&stamp<epochAt)return false;const changed=!!epoch&&Object.hasOwn(d,'luot')&&epoch!==d.luot;
  if(changed){allowed.clear();onEpoch?.();}
  if(d.luot!=null)initRecent();
  if(d.luot===null){syncShopAlbum([]);shopVersion=null;donAt=0;draft={items:[],yeu_thich:[],trang_thai:'nhap'};}if(Object.hasOwn(d,'luot'))epoch=d.luot;if(stamp)epochAt=stamp;else if(d.luot===null)epochAt=0;
  if(Object.hasOwn(d,'da_gui'))used=d.da_gui==null?null:changed||used==null?Number(d.da_gui):Math.max(used,Number(d.da_gui));
  if(Object.hasOwn(d,'mo_lai_luc'))expires=d.mo_lai_luc;else if(changed||used<100)expires=null;
  const prior=new Set(allowed);
  if(Array.isArray(d.ma_da_cap))allowed=new Set(d.ma_da_cap.map(code));
  else if(d.luot===null)allowed.clear();
  if(!Array.isArray(d.ma_da_cap)&&Array.isArray(d.cards))for(const c of d.cards)allowed.add(code(c.masp));
  const donStamp=Date.parse(d.don_cap_luc)||0;if(Array.isArray(d.items)&&(!donAt||donStamp>=donAt)){draft={...draft,items:d.items,trang_thai:d.trang_thai||draft.trang_thai,ma_don:d.ma_don||draft.ma_don};if(donStamp)donAt=donStamp;}
  if(Array.isArray(d.yeu_thich)&&(!donAt||donStamp>=donAt))draft.yeu_thich=d.yeu_thich.map(code);
  if(d.ho_so)profile=d.ho_so;
  if(Array.isArray(d.mau_shop_gui)&&d.luot!=null){syncShopAlbum(d.mau_shop_gui);shopVersion=d.mau_shop_phien||null;if(d.mau_shop_nhan==='ok'&&d.mau_shop_gui.length)albumDetails.open=true;}
  drawState();gateAlbum();gateCards();if(!changed&&[...prior].some(m=>!allowed.has(m)))onEpoch?.();if(!panel.open&&changed)note.textContent='';if(changed&&d.luot!==null&&used!=null)void ready();return true;
 }
 function has(m){return allowed.has(code(m))||shopCodes.has(code(m));}
 function gateAlbum(){
  for(const card of document.querySelectorAll('article[data-ht211-masp]')){
   const ma=code(card.dataset.ht211Masp),im=card.querySelector('img[data-ss-src]'),again=card.querySelector('[data-ss-reopen]');
   if(!im)continue;const ok=has(ma);im.hidden=!ok; if(ok&&!im.getAttribute('src')&&!im.dataset.ht14Loading){im.dataset.ht14Loading='1';taiAnhDem(im,im.dataset.ssSrc,im.dataset.ssSrc,false,true);}else if(!ok){delete im.dataset.ht14Loading;huyAnhDem(im);}
   if(again)again.hidden=ok;
  }
 }
 function gateCards(){
  const roots=[main,...screens.flatMap(x=>x.nodes||[])];for(const root of roots){const nodes=[...(root.matches?.('[data-ss-code]')?[root]:[]),...(root.querySelectorAll?.('[data-ss-code]')||[])];for(const a of nodes){const m=a.dataset.ssCode;if(screen?.name==='Sản phẩm yêu thích'&&root===main&&!draft.yeu_thich?.includes(m)){a.remove();continue;}if(has(m))continue;const im=a.querySelector('img');if(im){huyAnhDem(im);im.hidden=true;im.onclick=null;im.onkeydown=null;if(!a.querySelector('[data-ss-reopen-new]')){const again=btn('Xem ảnh',()=>reopen({masp:m,size:a.dataset.ssSize},a),'secondary');again.dataset.ssReopenNew='1';im.after(again);}}}}
 }
 function show(){if(!panel.open)panel.showModal();}
 function openChat(){panel.close();chatOpen?.();}
 function syncFilterBar(){filterBar.replaceChildren(...(screen?.toolbar||[]));filterBar.hidden=!screen?.toolbar?.length;}
 function goHome(){screen?.cleanup?.();for(const x of screens)x.cleanup?.();screens=[];screen=null;syncFilterBar();if(panel.open)panel.close();home?.();window.scrollTo(0,0);}
 function resume(){if(screen){show();return true;}return false;}
 function stash(){if(!screen)return;screen.scroll=main.scrollTop;screen.nodes=[...main.childNodes];screens.push(screen);if(screens.length>12)screens.shift()?.cleanup?.();}
 function go(n,{push=true}={}){if(push)stash();else screen?.cleanup?.();screen={name:n,nodes:[],scroll:0};syncFilterBar();title.textContent=n;main.replaceChildren();note.textContent='';main.scrollTop=0;back.disabled=!screens.length;}
 function goBack(){if(loading)return;screen?.cleanup?.();if(!screens.length){screen=null;syncFilterBar();panel.close();return;}screen=screens.pop();syncFilterBar();title.textContent=screen.name;main.replaceChildren(...screen.nodes);main.scrollTop=screen.scroll;note.textContent='';back.disabled=!screens.length;drawState();gateCards();for(const im of main.querySelectorAll('article[data-ss-code] img[data-ht14-src]'))if(!im.hidden&&!im.getAttribute('src')&&has(im.closest('article').dataset.ssCode))taiAnhDem(im,im.dataset.ht14Src,im.dataset.ht14Full);}
 panel.addEventListener('cancel',e=>{e.preventDefault();goBack();});
 async function run(fn){if(loading)return;loading=true;note.textContent='Đang tải…';panel.setAttribute('aria-busy','true');try{await fn();}catch(e){note.textContent=e.message||'Chưa kết nối được shop.';}finally{loading=false;panel.setAttribute('aria-busy','false');if(note.textContent==='Đang tải…')note.textContent='';}}
 async function getMenu(force=false){if(!force&&menu&&Date.now()-menuAt<60000)return menu;if(menuPromise)return menuPromise;menuPromise=request('ss_menu').then(d=>{if(update(d)===false)throw Error('Lượt ảnh vừa thay đổi, mở lại mua sắm.');menu=d;menuAt=Date.now();try{localStorage.setItem(menuCacheKey,JSON.stringify({at:menuAt,groups:d.groups,giaodien:d.giaodien}));}catch{}return d;}).finally(()=>menuPromise=null);return menuPromise;}
 async function start(sale){if(loading)return;show();go(sale?'Hàng giảm giá':'Tự mua sắm');await run(async()=>{const d=await getMenu();drawHome(d);const grid=el('div','','ht-ss-group-grid');for(const [j,g] of d.groups.entries())grid.append(nutNhom(g,null,config,()=>items(g,sale),j<2));main.append(grid);});}
 function items(g,sale,preset=null){if(loading)return;go(g.name);const grid=el('div','','ht-ss-group-grid');const list=preset?.choices?.length?g.items.filter(i=>preset.choices.includes(i.code)):g.items;if(!list.length){say('Nhóm hàng vừa thay đổi. Anh chọn lại nhóm.');return;}for(const [j,i] of list.entries())grid.append(nutNhom(g,i,config,()=>filters(g,i,sale,preset),j<2));main.append(grid);}
 function field(label,control){const w=el('label',label);w.append(control);return w;}
 function select(options){const s=el('select');for(const [v,t] of options){const o=el('option',t);o.value=v;s.append(o);}return s;}
 function number(placeholder){const x=el('input');x.type='number';x.inputMode='numeric';x.placeholder=placeholder;return x;}
 function fromProfile(k,v){const s=String(v||'').toUpperCase(),letters=['S','M','L','XL','2XL','3XL','4XL','5XL','6XL','7XL','8XL'];return valid(s)?s:k==='quan'&&Number(s)>=28&&Number(s)<=37?String(Number(s)+10):letters.includes(s)?String(38+letters.indexOf(s)):'';}
 let sizeRules=null,sizeRulesAt=0,sizeRulesPending=null;
 function getSizeRules(){
  if(sizeRules&&Date.now()-sizeRulesAt<60000)return Promise.resolve(sizeRules);
  if(sizeRulesPending)return sizeRulesPending;
  sizeRulesPending=request('ss_size_rules').then(d=>{if(!d?.noi_dung)throw Error('Chưa tải được cấu hình size');sizeRules=d.noi_dung;sizeRulesAt=Date.now();return sizeRules;}).finally(()=>sizeRulesPending=null);
  return sizeRulesPending;
 }
 function filters(g,item,sale,preset=null){
  if(loading)return;go(item.name);const f=el('form','','ht-ss-fields ht18-fields'),h=profile||{};
  f.noValidate=true;const hint=el('p',g.kind==='phukien'?'Chọn tiêu chí nếu muốn lọc thêm.':g.kind==='giay'?'Chọn size giày thường dùng.':'Chọn size hoặc nhập chiều cao và cân nặng.','ht18-filter-hint');
  const who=select([['self','Mua cho bản thân'],['other','Mua cho người khác']]);who.value='self';f.append(field('Mua cho',who));
  const size=select([['','Theo số đo / chọn size'],...Array.from({length:11},(_,i)=>[String(38+i),labelSize(g.kind,String(38+i))])]);
  if(g.kind==='giay')size.options[0].textContent='Chọn size giày';
  const tall=number('VD: 170'),weight=number('VD: 70'),save=el('input');save.type='checkbox';save.checked=true;
  const apparel=!['giay','phukien'].includes(g.kind);
  let cfg=null,estimatedTall=false,estimatedWeight=false,mode='profile',timer=null;
  const hintDefault=hint.textContent;
  const value=x=>x.value===''?NaN:Number(x.value);
  function estimateStyle(){tall.classList.toggle('ht181-estimated',estimatedTall);weight.classList.toggle('ht181-estimated',estimatedWeight);}
  function forward(){
   if(!apparel||!cfg)return;
   const list=goiYSize181(cfg,value(tall),value(weight));
   if(list.length){size.value=list[0];hint.textContent='Size gợi ý: '+size.selectedOptions[0]?.textContent+(estimatedTall||estimatedWeight?' · Có số đo tham khảo.':' · Có thể đổi size.');}
   else if(mode==='measure'){size.value='';hint.textContent=hintDefault;}
  }
  function inverse(){
   if(!apparel||!cfg||!size.value)return;
   const oldTall=value(tall),oldWeight=value(weight);
   const r=soDoTuSize181(cfg,size.value,estimatedTall?NaN:oldTall,estimatedWeight?NaN:oldWeight);
   if(!r){hint.textContent='Chưa có số đo tương ứng trong bảng size. Vẫn tìm theo size đã chọn.';return;}
   // Keep an unchanged real measurement real; all derived values are estimates.
   estimatedTall=estimatedTall||oldTall!==r.chieu_cao;estimatedWeight=estimatedWeight||oldWeight!==r.can_nang;
   tall.value=String(r.chieu_cao);weight.value=String(r.can_nang);estimateStyle();
   hint.textContent=(estimatedTall||estimatedWeight)?'Số đo tham khảo theo size đã chọn. Có thể sửa theo số đo thật.':'Size đã chọn · Số đo hiện tại phù hợp.';
  }
  function prefill(){clearTimeout(timer);const self=who.value==='self';mode='profile';estimatedTall=false;estimatedWeight=false;size.value=self?fromProfile(g.kind,h['size_'+g.kind]):'';tall.value=self?h.chieu_cao||'':'';weight.value=self?h.can_nang||'':'';save.checked=self;save.disabled=!self;hint.textContent=hintDefault;estimateStyle();if(apparel&&cfg){if(!size.value){forward();}else if(!tall.value||!weight.value)inverse();else hint.textContent='Size đã lưu trong hồ sơ. Sửa số đo để cập nhật size gợi ý.';}}
  function measured(which){if(!apparel)return;if(which==='tall')estimatedTall=false;else estimatedWeight=false;estimateStyle();mode='measure';size.value='';clearTimeout(timer);timer=setTimeout(forward,180);}
  tall.addEventListener('input',()=>measured('tall'));weight.addEventListener('input',()=>measured('weight'));
  size.addEventListener('change',()=>{clearTimeout(timer);mode=size.value?'size':'measure';if(size.value){inverse();}else{forward();}});
  who.onchange=prefill;if(preset)who.value=preset.self===false?'other':'self';prefill();
  if(preset){save.checked=false;if(preset.height&&preset.weight){tall.value=preset.height;weight.value=preset.weight;size.value='';mode='measure';}if(preset.size&&g.kind!=='phukien'){size.value=preset.size;mode='size';}}
  if(g.kind!=='phukien')f.append(field('Size muốn tìm',size));
  if(apparel){f.append(field('Chiều cao (cm)',tall),field('Cân nặng (kg)',weight));
   void getSizeRules().then(c=>{cfg=c;if(mode==='size'||mode==='profile'&&size.value&&(!tall.value||!weight.value))inverse();else if(mode==='measure'||!size.value)forward();else if(mode==='profile')hint.textContent='Size đã lưu trong hồ sơ. Sửa số đo để cập nhật size gợi ý.';}).catch(()=>{hint.textContent='Chưa tải được bảng size. Vẫn có thể chọn size hoặc tìm theo số đo.';});
  }
  const mau=select([['','Tất cả màu'],...(menu?.colors||[]).map(c=>[c.code,c.name])]),form=select([['','Tất cả kiểu dáng'],['BO','Ôm'],['VUA','Vừa'],['RONG','Rộng']]),min=number('Từ giá'),max=number('Đến giá');
  if(preset){if(preset.mau)mau.value=preset.mau;if(preset.form)form.value=preset.form;if(preset.min!=null)min.value=preset.min;if(preset.max!=null)max.value=preset.max;}
  f.append(field('Màu sắc',mau));if(g.kind!=='phukien')f.append(field('Kiểu dáng',form));f.append(field('Từ giá (đ)',min),field('Đến giá (đ)',max));if(g.kind!=='phukien')f.append(field('Lưu size / số đo của tôi vào hồ sơ',save));
  const formBox=el('section','','ht18-filter-box');formBox.append(hint,f);main.append(formBox);
  const toggle=btn('⌄ Bộ lọc',()=>setExpanded(formBox.hidden),'secondary ht18-filter-toggle'),summary=el('span','Chưa tìm mẫu','ht18-filter-summary'),apply=btn('Xem mẫu',()=>submit(),'ht18-apply');
  toggle.setAttribute('aria-expanded','true');toggle.disabled=true;screen.toolbar=[toggle,summary,apply];syncFilterBar();
  let gallery;
  function setExpanded(open){formBox.hidden=!open;toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'⌃ Bộ lọc':'⌄ Bộ lọc';gallery?.setExpanded(open);if(open)main.scrollTop=0;}
  function invalid(message,control){setExpanded(true);note.textContent=message;control?.focus({preventScroll:true});return false;}
  function submit(){
   if(loading)return;
   clearTimeout(timer);if(mode==='measure')forward();
   const q={gid:g.id,code:item.code,size:g.kind==='phukien'?'0':size.value,chieu_cao:['giay','phukien'].includes(g.kind)?'':tall.value,can_nang:['giay','phukien'].includes(g.kind)?'':weight.value,mau:mau.value,form:form.value,min:min.value,max:max.value,sale,strict_group:!!preset,self:who.value==='self',save:who.value==='self'&&save.checked};
   const error=kiemTraBoLocV18(g.kind,q);if(error)return invalid(error.message,({size,tall,weight,min})[error.field]);
   const low=q.min===''?0:Number(q.min),high=q.max===''?100000000:Number(q.max);
   summary.textContent=[q.size&&g.kind!=='phukien'?'Size '+size.selectedOptions[0]?.textContent:!q.size&&q.chieu_cao?q.chieu_cao+' cm / '+q.can_nang+' kg':'',q.mau?mau.selectedOptions[0]?.textContent:'',q.form?form.selectedOptions[0]?.textContent:'',q.min||q.max?money(low)+' – '+(q.max?money(high):'không giới hạn'):''].filter(Boolean).join(' · ')||'Tất cả mẫu phù hợp';
   toggle.disabled=false;setExpanded(false);gallery.apply(locSoDoGoiY181(q,estimatedTall,estimatedWeight));
  }
  f.onsubmit=e=>{e.preventDefault();submit();};f.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&e.target.type!=='checkbox'){e.preventDefault();submit();}});
  gallery=results(item,{onError:()=>setExpanded(true),applyButton:apply});
  if(preset&&(g.kind==='phukien'||size.value||preset.height&&preset.weight))submit();
 }
 function gridOf(cards,{numbered=false}={}){const grid=el('div','','ht-ss-cards');let n=0;for(const c of cards)if(has(c.masp)){n++;grid.append(renderCard(c,undefined,numbered?n:0,n<=2));}return grid;}
 function grouped(cards){const names=new Map(),rank=new Map();for(const g of menu?.groups||[])for(const i of g.items){rank.set(code(i.code),rank.size);names.set(code(i.code),i.name);}const by=new Map();for(const c of cards){const k=code(c.nhom||c.nhom_v17)||code(String(c.masp||'').match(/-([^.]+)\./)?.[1])||'KHAC';if(!by.has(k))by.set(k,[]);by.get(k).push(c);}let n=0;const frag=document.createDocumentFragment();for(const [k,a] of [...by].sort((x,y)=>(rank.get(x[0])??9999)-(rank.get(y[0])??9999)||x[0].localeCompare(y[0]))){frag.append(el('h3',names.get(k)||(k==='KHAC'?'Nhóm khác':k),'ht-ss12-section'));const grid=el('div','','ht-ss-cards');for(const c of a)if(has(c.masp))grid.append(renderCard(c,undefined,++n,n<=2));frag.append(grid);}return frag;}
 function results(item,{onError,applyButton}){
  const grid=el('div','','ht-ss-cards'),more=btn('Xem tiếp mẫu',()=>search(!!scope)),sentinel=el('div','','ht-ss16-sentinel');main.append(grid,more,sentinel);more.hidden=true;
  let q=null,expanded=true;
  const thisScreen=screen,seen=new Set();let cursor=0,scope='',hasMore=true,ordinal=0,lastGroup='',auto=true,startedAt=0,observer,timer;
  const active=()=>panel.open&&screen===thisScreen&&sentinel.isConnected;
  function schedule(){clearTimeout(timer);if(!active()||expanded||!scope||!hasMore||!auto||config.auto_more_v16===false)return;
   const r=sentinel.getBoundingClientRect(),m=main.getBoundingClientRect();if(r.top<=m.bottom+650)timer=setTimeout(()=>{if(active()&&!loading)void search(true);},Math.max(100,2200-(Date.now()-startedAt)));
  }
  function trim(){const arts=[...grid.querySelectorAll('article[data-ss-code]')],remove=arts.slice(0,Math.max(0,arts.length-200));if(!remove.length)return;
   const first=arts[remove.length],before=first.getBoundingClientRect().top;
   for(const a of remove)a.remove();
   for(const h of grid.querySelectorAll('[data-ss16-group]'))if(!h.nextElementSibling||h.nextElementSibling.hasAttribute('data-ss16-group'))h.remove();
   const after=first.getBoundingClientRect().top;main.scrollTop+=after-before;
  }
  async function search(next){
   if(!q||loading||!active()||next&&(!scope||!hasMore||expanded))return;
   if(next&&Date.now()-startedAt<2000){clearTimeout(timer);timer=setTimeout(()=>{if(active())void search(true);},2100-(Date.now()-startedAt));return;}
   startedAt=Date.now();auto=true;more.disabled=true;applyButton.disabled=true;
   let successful=false;
   await run(async()=>{
    const d=await request('ss_search',{...q,v16:true,next,cursor:next?cursor:0,scope:next?scope:''});
    if(!active())return;if(update(d)===false)throw Error('Dữ liệu vừa thay đổi. Bấm thử lại.');
    if(!next){grid.replaceChildren();seen.clear();ordinal=0;lastGroup='';}
    const incoming=d.cards||[];const before=cursor;
    for(const c of incoming){
     const id=code(c.masp);if(seen.has(id))continue;seen.add(id);
     const g=code(c.nhom)||'KHAC';
     if(g!==lastGroup){const h=el('h3',c.nhom_ten||menu?.groups?.flatMap(x=>x.items).find(x=>x.code===g)?.name||item.name,'ht-ss12-section');h.dataset.ss16Group=g;h.style.gridColumn='1/-1';grid.append(h);lastGroup=g;}
     grid.append(renderCard(c,undefined,++ordinal,ordinal<=2));
    }
    cursor=Number(d.next_cursor)||0;scope=d.scope||'';hasMore=d.more===true;
    if(hasMore&&cursor===before&&next){auto=false;note.textContent='Chưa tải thêm được. Bấm Xem tiếp để thử lại.';}
    else note.textContent=!hasMore?(ordinal?'Đã xem hết mẫu phù hợp.':'Không có mẫu phù hợp. Đổi bộ lọc hoặc nhắn shop.'):incoming.length?'':'Đang tìm tiếp nhóm phù hợp…';
    if(incoming.length)void recent.save(incoming).then(drawState);
    trim();more.textContent=hasMore?'Xem tiếp mẫu ('+ordinal+' đã tải)':'Đã xem hết mẫu phù hợp';successful=true;
   });
   applyButton.disabled=false;if(!successful){auto=false;if(active()&&!scope)onError?.();}more.hidden=expanded||!scope;more.disabled=!hasMore;if(successful)schedule();
  }
  if(typeof IntersectionObserver==='function'){observer=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))schedule();},{root:main,rootMargin:'650px'});observer.observe(sentinel);}
  thisScreen.cleanup=()=>{clearTimeout(timer);observer?.disconnect();};
  // New filters start a fresh cursor; opening the filter pauses auto-pagination.
  return {apply(nextQuery){clearTimeout(timer);q={...nextQuery};cursor=0;scope='';hasMore=true;ordinal=0;lastGroup='';seen.clear();grid.replaceChildren();more.hidden=true;startedAt=0;auto=true;main.scrollTop=0;void search(false);},setExpanded(open){expanded=open;more.hidden=open||!scope;clearTimeout(timer);if(!open)schedule();}};
 }

 function cardActions(c,askFn,album=null){const box=el('div','','ht-ss-card-actions'),fav=btn('♡',()=>changeFav(c,fav),'secondary'),askB=btn('☏',askFn,'secondary'),buy=addButton(c,album);fav.dataset.ssFav=code(c.masp);askB.textContent='💬';askB.setAttribute('aria-label','Hỏi mẫu này');box.append(askB,fav,buy);return box;}
 async function changeFav(c,b){b.disabled=true;try{if(shopCodes.has(code(c.masp))&&!allowed.has(code(c.masp))&&!draft.yeu_thich.includes(code(c.masp))){const grant=await request('ss_reopen',{v16:true,masp:c.masp,size:c.size||'',...(c.mau_chia_se_v19a2?{mau_chia_se_v19a2:true}:{})});if(update(grant)===false)return;}update(await request('ss_favorite',{masp:c.masp,value:!draft.yeu_thich.includes(code(c.masp))}));if(screen?.name==='Sản phẩm yêu thích'&&!draft.yeu_thich.includes(code(c.masp)))b.closest('article')?.remove();}catch(e){say(e.message);}finally{b.disabled=false;}}
 function say(t){if(panel.open)note.textContent=t;else {const n=el('div',t,'ht-ss-inline-status');topquota.after(n);setTimeout(()=>n.remove(),4500);}}
 function addButton(c,album=null){if(album)return albumBuy(c,album);const b=btn('+ Mua',async()=>{b.disabled=true;try{const on=draft.trang_thai==='nhap'&&draft.items?.some(x=>code(x.masp)===code(c.masp)&&String(x.size)===String(c.size));const d=await request('ss_select',{masp:c.masp,size:String(c.size),so_luong:on?0:1,...(c.mau_chia_se_v19a2?{mau_chia_se_v19a2:true}:{})});update(d);say(on?'Đã bỏ mẫu khỏi đơn.':'Đã thêm mẫu vào đơn chọn mua.');}catch(e){say(e.message);if(/khuyen mai vua thay doi/i.test(e.message)){try{const fresh=await request('ss_reopen',{v16:true,masp:c.masp,size:c.size,...(c.mau_chia_se_v19a2?{mau_chia_se_v19a2:true}:{})});if(update(fresh)!==false&&fresh.cards?.[0]){const art=b.closest('article');if(art&&art.classList.contains('ht-ss-card'))art.replaceWith(renderCard(fresh.cards[0]));say('Giá vừa được cập nhật, vui lòng bấm Mua lại nếu đồng ý.');}}catch{}}}finally{b.disabled=false;}});b.dataset.ssBuy=code(c.masp)+'|'+String(c.size);b.hidden=!valid(c.size);b.setAttribute('aria-label','Chọn / bỏ chọn mua mẫu');if(draft.trang_thai==='nhap'&&draft.items?.some(x=>code(x.masp)===code(c.masp)&&String(x.size)===String(c.size)))b.textContent='✓ Mua';return b;}
 function albumBuy(c,album){
  const tell=(t,bad=false)=>{album.status.textContent=t;album.status.classList.toggle('ht19-buy-error',bad);};
  const b=btn('Chọn mua',async()=>{
   if(!valid(c.size)){tell('Vui lòng chọn size trước khi mua.',true);album.pick.focus();return;}
   b.disabled=true;album.pick.disabled=true;const key=code(c.masp)+'|'+String(c.size);
   try{
    const on=draft.trang_thai==='nhap'&&draft.items?.some(x=>code(x.masp)+'|'+String(x.size)===key);
    const flags=c.mau_chia_se_v19a2?{mau_chia_se_v19a2:true}:{};
    if(!on){
     // Reopen is scoped to the authorized album / room. It grants the selected size for legacy albums
     // and checks current price before the customer accepts, without sending a purchase yet.
     const fresh=await request('ss_reopen',{v16:true,masp:c.masp,size:String(c.size),...flags});
     if(update(fresh)===false||!b.isConnected)throw Error('Mẫu đã thay đổi. Vui lòng chọn lại.');
     const f=fresh.cards?.find(x=>code(x.masp)===code(c.masp)&&String(x.size)===String(c.size));
     if(!f||f.gia_sau_km==null||!Number.isFinite(Number(f.gia_sau_km)))throw Error('Chưa xác minh giá hoặc mẫu.');
     const price=b.closest('article')?.querySelector('.price'),net=Number(f.gia_sau_km),changed=album.price.value!==net;
     if(price){price.replaceChildren();if(f.gia_bao!=null&&Number(f.gia_bao)>net)price.append(el('del',money(f.gia_bao),'old-price'));price.append(el('span',money(net)));}
     album.price.value=net;
     if(f.tinh_trang==='het_hang')throw Error('Số lượng hàng không đủ.');
     if(changed){tell('Giá vừa được cập nhật. Bấm Chọn mua lại nếu đồng ý.',true);return;}
    }
    const d=await request('ss_select',{masp:c.masp,size:String(c.size),so_luong:on?0:1,...flags});
    if(update(d)===false||!Array.isArray(d?.items))throw Error('Chưa xác nhận được giỏ hàng.');
    const added=draft.trang_thai==='nhap'&&draft.items?.some(x=>code(x.masp)+'|'+String(x.size)===key);
    if(!!added===!!on)throw Error('Chưa xác nhận thay đổi giỏ hàng.');
    tell(on?'Đã bỏ mẫu khỏi giỏ.':'Đã thêm mẫu vào giỏ.');
   }catch(e){tell(loiGio181(e),true);}
   finally{b.disabled=false;album.pick.disabled=false;}
  });
  b.dataset.ssBuy=code(c.masp)+'|'+String(c.size);b.dataset.ssAlbumBuy='1';b.setAttribute('aria-label','Chọn / bỏ chọn mua mẫu');
  return b;
 }
 let drawQueued=false;function actions(c,askFn,album=null){const a=cardActions(c,askFn,album);if(!drawQueued){drawQueued=true;queueMicrotask(()=>{drawQueued=false;drawState();});}return a;}
 function renderCard(c,askFn,index=0,priority=false){
  const a=el('article','','ht-ss-card'),im=el('img'),price=el('div','','ht-ss12-price');a.dataset.ssCode=code(c.masp);a.dataset.ssSize=String(c.size||'');
  const url=anhSanPham(im,c,config,priority);im.tabIndex=0;im.onclick=()=>phongAnh(url,c.masp);im.onkeydown=e=>{if(e.key==='Enter')im.click();};
  if(c.gia_bao!=null&&Number(c.gia_bao)>Number(c.gia_sau_km??c.gia_bao))price.append(el('del',money(c.gia_bao)));
  price.append(el('strong',money(c.gia_sau_km??c.gia_bao)));a.append(im,el('b',c.ten&&c.ten!==c.masp?c.ten:c.masp),...(c.ten&&c.ten!==c.masp?[el('small',c.masp,'ht-ss12-code')]:[]),price,el('small',(String(c.size)==='0'?'Không phân size · ':c.size?'Size '+(c.size_hien_thi||c.size)+' · ':'')+(labelState[c.tinh_trang]||'Kiểm tra khi mua')),actions(c,askFn||(()=>{panel.close();ask(c);})));
  ganTem(a,c,index);return a;
 }
 async function showAll(){if(loading)return;show();go('Sản phẩm đã xem gần đây');await run(async()=>{
  initRecent();let cards=(await recent.read()).filter(c=>has(c.masp));
  if(!cards.length){const d=await request('ss_all',{v16:true});if(update(d)===false)return;cards=(d.cards||[]).slice(-recentLimit());await recent.save(cards);}
  if(!cards.length)main.append(el('p','Chưa có sản phẩm đã xem.'));
  else main.append(el('p','Giá tại lần xem trước; shop kiểm tra lại giá, tồn khi chọn mua.','ht-ss12-ytnote'),grouped(cards.map(c=>({...c,tinh_trang:'hoi_shop'}))));
  drawState();
 });}

 async function showFav(){if(loading)return;show();go('Sản phẩm yêu thích');await run(async()=>{const d=await request('ss_favorites');if(update(d)===false)return;drawFavPage(d.cards||[]);});}
 function drawFavPage(cards){main.replaceChildren();const list=el('div','','ht-ss-cards');const by=new Map(cards.map(x=>[code(x.masp),x]));for(const ma of draft.yeu_thich||[]){const c=by.get(ma);if(c&&has(c.masp))list.append(renderCard(c));else list.append(oldCard({masp:ma}));}main.append(el('p','Đã lưu '+(draft.yeu_thich?.length||0)+'/50 mẫu · Không giới hạn mua sắm. Thêm mẫu thứ 51 tự bỏ mẫu cũ nhất. Giá tham khảo, kiểm tra khi mua.','ht-ss12-ytnote'),list);if(!draft.yeu_thich?.length)main.append(el('p','Chưa có sản phẩm yêu thích.'));drawState();}
 async function showPurchased(){if(loading)return;show();go('Sản phẩm đã mua');await run(async()=>{const d=await request('ss_purchased');if(update(d)===false)return;main.append(el('p','Ảnh đơn đã mua được shop xác nhận. Giá lúc mua, không phải giá hiện tại.','ht-ss12-ytnote'));if(!d.cards?.length)main.append(el('p','Chưa có đơn mua được quản lý xác nhận trong không gian này.'));else main.append(grouped(d.cards));});}
 function oldCard(c){const a=el('article','','ht-ss-card ht-ss-old');a.append(el('b',c.masp),el('small','Ảnh chưa được cấp trong lượt này'),btn('Xem ảnh',()=>reopen(c,a),'secondary'),actions(c,()=>{panel.close();ask(c);}));return a;}
 async function reopen(c,a){await run(async()=>{const d=await request('ss_reopen',{v16:true,masp:c.masp,size:c.size||'',...(c.mau_chia_se_v19a2?{mau_chia_se_v19a2:true}:{})});if(update(d)===false)return;if(d.cards?.length)void recent.save(d.cards).then(drawState);if(d.cards?.[0]&&a?.isConnected){if(a.classList.contains('ht-ss12-orderphoto')){const im=el('img');const u=anhSanPham(im,d.cards[0],config);im.onclick=()=>phongAnh(u,c.masp);a.replaceChildren(im);ganTem(a,d.cards[0]);}else a.replaceWith(renderCard(d.cards[0]));}});}
 async function showDraft(){if(loading)return;show();go('Sản phẩm đã chọn mua');await run(async()=>drawDraft(await request('ss_draft')));}
 function drawDraft(d){if(update(d)===false)return;main.replaceChildren();const arr=d.trang_thai==='nhap'?(d.items||[]):[];
  const wrap=el('section','','ht-ss12-invoice');wrap.append(el('h2','Đơn hàng của bạn'));if(!arr.length)wrap.append(el('p','Chưa có sản phẩm trong đơn mới.'));
  const sum=arr.reduce((n,p)=>n+Number(p.gia)*Number(p.so_luong||1),0);
  for(const p of arr){const line=el('div','','ht-ss12-orderline'),photo=el('div','','ht-ss12-orderphoto');photo.dataset.ssCode=code(p.masp);photo.dataset.ssSize=String(p.size||'');
   if(has(p.masp)){const im=el('img');const u=anhSanPham(im,p,config);im.onclick=()=>phongAnh(u,p.masp);photo.append(im);ganTem(photo,{gia_bao:p.gia_bao,gia_sau_km:p.gia});}
   else photo.append(btn('Xem ảnh',()=>run(async()=>{const x=await request('ss_reopen',{v16:true,masp:p.masp,size:p.size});if(update(x)!==false){const im=el('img');const u=anhSanPham(im,p,config);im.onclick=()=>phongAnh(u,p.masp);photo.replaceChildren(im);}}),'secondary'));
   const info=el('div','','ht-ss12-orderinfo');info.append(el('strong',p.ten||p.masp),el('small',p.masp+' · Size '+p.size),el('span',labelState[p.tinh_trang]||'Kiểm tra khi chốt','ht-ss12-stock'+(p.tinh_trang!=='con_hang'?' ht181-stock-warning':'')),el('b',money(Number(p.gia)*Number(p.so_luong||1))));
   const qty=el('div','','ht-ss12-qty'),n=Number(p.so_luong||1);
   const warning=el('div','','ht181-item-warning');warning.hidden=true;warning.setAttribute('role','alert');
   const warn=t=>{warning.textContent=t;warning.hidden=false;};
   async function changeItem(payload){
    if(loading)return;warning.hidden=true;
    await run(async()=>{
     try{await request('ss_select',payload);}catch(e){warn(loiGio181(e));return;}
     try{drawDraft(await request('ss_draft'));}catch{warn('Đã gửi thay đổi, chưa tải lại được giỏ. Hãy mở lại giỏ hàng để kiểm tra.');}
    });
   }
   const change=sl=>changeItem({masp:p.masp,size:p.size,so_luong:sl});
   qty.append(btn('−',()=>change(n-1),'secondary'),el('span',String(n)),btn('+',()=>change(Math.min(10,n+1)),'secondary'),btn('Xóa',()=>change(0),'secondary'));info.append(qty);
   if(String(p.size)!=='0'){
    const edit=el('details','','ht181-size-edit');edit.append(el('summary','Đổi size'));
    const changeSize=select(Array.from({length:11},(_,i)=>[String(38+i),'Size '+(38+i)]));changeSize.value=String(p.size);changeSize.setAttribute('aria-label','Đổi size '+p.masp);
    const applySize=btn('Áp dụng',()=>{if(changeSize.value===String(p.size))return;void changeItem({masp:p.masp,size:changeSize.value,size_cu:String(p.size),so_luong:n});},'secondary');
    const r=el('div','','ht-ss12-qty');r.append(changeSize,applySize);edit.append(r);info.append(edit);
   }
   info.append(warning);
   line.append(photo,info);wrap.append(line);
  }
  const total=el('div','','ht-ss12-total');total.append(el('span','Tổng tiền hàng'),el('strong',money(sum)));wrap.append(total,el('small','Có thể sử dụng điểm tối đa 5% ('+money(Math.floor(sum*.05))+') theo số dư đã xác thực. Tích thêm 2% khi hoàn thành giao dịch. Chưa trừ điểm, chưa giữ hàng.'));
  if(arr.length){const checkout=btn('Xác nhận đặt hàng',async()=>{if(loading||checkout.disabled)return;checkout.disabled=true;try{
   if(document.body.dataset.ht17Guest==='1'&&!await lienHeDatHang19a(new URLSearchParams(location.search).get('t')))return;
   if(confirm('Gửi đơn này cho shop xác nhận? Chưa thanh toán và chưa trừ điểm.'))await run(async()=>{drawDraft(await request('ss_submit',{ma_don:d.ma_don}));say('Đã gửi đơn shop xác nhận. Bạn vẫn có thể tiếp tục mua sắm.');});
  }catch(e){say(e.message);}finally{checkout.disabled=false;}},'ht-ss12-checkout');wrap.append(checkout);}
  main.append(wrap,btn('Tiếp tục mua sắm',()=>start(false),'secondary'),btn('Sản phẩm đã mua',()=>showPurchased(),'secondary'));
  const orders=d.lich_don||[];if(orders.length){main.append(el('h3','Đơn đã gửi shop','ht-ss12-section'));for(const o of orders){const details=el('details','','ht-ss12-invoice');const amount=o.items.reduce((n,p)=>n+Number(p.gia)*Number(p.so_luong||1),0);details.append(el('summary','Đơn '+String(o.ma_don).slice(0,8)+' · '+money(amount)+(o.da_mua?' · Đã mua':' · Chờ shop xác nhận')),el('small',new Date(o.gui_luc).toLocaleString('vi-VN')));for(const x of o.items)details.append(el('div',(x.ten||x.masp)+' · Size '+x.size+' × '+(x.so_luong||1)+' · '+money(Number(x.gia)*Number(x.so_luong||1)),'ht-ss-line'));main.append(details);}}
 }
 function showProfile(){if(loading)return;show();go('Hồ sơ mua sắm cá nhân');for(const [k,t] of [['chieu_cao','Chiều cao (cm)'],['can_nang','Cân nặng (kg)'],['size_ao','Size áo'],['size_quan','Size quần'],['size_giay','Size giày']])main.append(el('div',t+': '+(profile[k]||'Chưa có'),'ht-ss-line'));main.append(el('p','Để cập nhật size hoặc số đo, chọn nhóm hàng và xác nhận lưu hồ sơ khi tìm mẫu.'),btn('Chọn nhóm hàng',()=>start(false)),el('p','Chưa hiển thị điểm/hoá đơn POS khi chưa xác thực chủ thẻ. Đơn chọn mua của phiên vẫn xem được.'),btn('Đơn đã chọn',()=>showDraft(),'secondary'),btn('Sản phẩm đã mua',()=>showPurchased(),'secondary'));}
 function albumSetup(card,c){ganTem(card,c);const im=card.querySelector('img');if(im){im.dataset.ssSrc=im.dataset.ssSrc||im.getAttribute('src')||'';im.removeAttribute('src');im.hidden=true;im.addEventListener('load',()=>{if(!im.hidden&&im.isConnected&&has(c.masp)&&im.naturalWidth){void recent.save([{...c,ten:c.tensp||c.ten||c.masp}]).then(drawState);}}, {once:true});}const again=btn('Xem ảnh mẫu',async()=>{again.disabled=true;try{const d=await request('ss_reopen',{v16:true,masp:c.masp,size:valid(c.size)?c.size:'',...(c.mau_chia_se_v19a2?{mau_chia_se_v19a2:true}:{})});if(update(d)===false)return;if(d.cards?.[0]&&im)phongAnh(im.src,c.masp);}catch(e){say(e.message);}finally{again.disabled=false;}},'secondary');again.dataset.ssReopen='1';if(im)im.after(again);{
  const pick=select([['','Chọn size để mua'],...Array.from({length:11},(_,i)=>[String(38+i),'Size '+(38+i)]),['0','Không phân size']]);
  pick.value=valid(c.size)?String(c.size):'';pick.setAttribute('aria-label','Chọn size '+c.masp);pick.classList.add('ht19-album-size');
  const container=el('div','','ht19-album-actions'),status=el('p','','ht19-buy-status'),price={value:c.gia_sau_km!=null?Number(c.gia_sau_km):c.gia_bao!=null?Number(c.gia_bao):null};status.setAttribute('role','status');
  const draw=()=>{status.textContent='';status.classList.remove('ht19-buy-error');container.replaceChildren(actions({...c,size:pick.value},()=>ask({...c,size:pick.value}),{pick,status,price}));};
  pick.onchange=draw;draw();card.append(pick,container,status);
 }gateAlbum();}
 function setPhoto(v){photoOK=v;photo.hidden=!v;}
 async function moTheoY(a){if(a.op==='search'){
   const safe=hanhDong19a(a);if(!safe||loading)return;
   await start(safe.sale);if(!menu)return;const g=menu.groups.find(x=>String(x.id)===safe.group),i=g?.items.find(x=>x.code===safe.code);
   if(!i||safe.mau&&!menu.colors?.some(c=>c.code===safe.mau)){say('Danh mục hoặc màu đã thay đổi. Anh chọn lại bộ lọc nhé.');return;}
   items(g,safe.sale);filters(g,i,safe.sale,safe);
  }else if(a.op==='group'){const safe=hanhDong19a(a);if(!safe)return;await start(safe.sale);if(!menu)return;const g=menu.groups.find(x=>String(x.id)===safe.group);if(g)items(g,safe.sale,a.size||a.mau||a.choices||a.height||a.min!=null||a.max!=null?safe:null);}else if(a.op==='sale')await start(true);else if(a.op==='start')await start(false);else if(a.op==='chat')openChat();else if(a.op==='fav')await showFav();else if(a.op==='cart')await showDraft();else if(a.op==='register')card.click();}
 drawState();return {mauShopPhien:()=>shopVersion,moTheoY,addButton,actions,update,has,albumSetup,showAll,resume,goHome,setPhoto,openChat,quotaBar,ready,renderCard,albumDetails};
}
