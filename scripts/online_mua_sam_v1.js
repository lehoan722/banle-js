import {theGon,phongAnh} from './online_giao_dien_v17.js?v=18';
const el=(tag,t='',cls='')=>{const x=document.createElement(tag);x.textContent=t;if(cls)x.className=cls;return x;};
const btn=(t,f,cls='')=>{const x=el('button',t,cls);x.type='button';x.onclick=f;return x;};
const money=x=>Number.isFinite(Number(x))&&x!=null?Number(x).toLocaleString('vi-VN')+' đ':'Hỏi shop';
const code=x=>String(x||'').trim().toUpperCase();
const icon=g=>g.kind==='giay'?'👟':g.kind==='quan'?'👖':/ret|dong|rét|đông|ấm/i.test(g.name)?'🧥':'👕';
const labelSize=(k,s)=>k==='giay'?s:k==='quan'?s+' / '+(Number(s)-10):s+' / '+['S','M','L','XL','2XL','3XL','4XL','5XL','6XL','7XL','8XL'][Number(s)-38];
const valid=s=>/^(3[89]|4[0-8])$/.test(String(s));
const labelState={con_hang:'Còn hàng',can_xac_nhan:'Cần xác nhận',het_hang:'Hết hàng',hoi_shop:'Hỏi shop'};
export function khoiTaoMuaSam({row,root,request,ask,chatHeader,chatOpen,quickSend,quickPhoto,onEpoch,home,album=[]}){
 let menu=null,menuAt=0,menuPromise=null,loading=false,used=null,epoch=null,epochAt=0,expires=null,draft={items:[],yeu_thich:[],trang_thai:'nhap'},allowed=new Set(),profile={},screens=[],screen=null,photoOK=false;
 const panel=el('dialog','','ht-ss-v1');panel.setAttribute('aria-label','Trung tâm mua sắm Hoàn Tuyết');
 const head=el('div','','ht-ss-head'),title=el('strong','Tự mua sắm');
 const back=btn('‹',()=>goBack()),homeBtn=btn('⌂',()=>goHome()),msg=btn('💬',()=>openChat()),basket=btn('🛒',()=>showDraft());
 back.setAttribute('aria-label','Quay lại');homeBtn.setAttribute('aria-label','Trang chủ');msg.setAttribute('aria-label','Nhắn shop');basket.setAttribute('aria-label','Đã chọn mua');
 head.append(back,homeBtn,title,msg,basket);
 const labels=[];function quotaBar(){const q=el('div','','ht-ss-quota');const count=el('span','Đang tải hạn mức…'),history=btn('Xem lại ảnh',()=>showAll(),'secondary');q.append(count,history);labels.push({q,count,history});return q;}
 const note=el('div','','ht-ss-note');note.setAttribute('role','status');
 const main=el('div','','ht-ss-main');const bottom=el('form','','ht-ss-quick');const input=el('input');input.placeholder='Nhắn tin cho shop…';input.maxLength=1000;input.setAttribute('aria-label','Tin nhắn nhanh');const send=el('button','Gửi');send.type='submit';
 const photo=btn('📷',()=>{panel.close();quickPhoto?.();});photo.setAttribute('aria-label','Gửi ảnh');photo.hidden=true;
 bottom.append(photo,input,send);bottom.onsubmit=e=>{e.preventDefault();const body=input.value.trim();if(body&&quickSend?.(body)){input.value='';note.textContent='Đã đưa tin vào hàng gửi. Xem phản hồi ở Tin nhắn.';}};
 panel.append(head,quotaBar(),note,main,bottom);document.body.append(panel);
 root.classList.add('ht-ss-home');
 const topquota=quotaBar();root.insertBefore(topquota,row);if(chatHeader)chatHeader.after(quotaBar());
 const open=btn('🛍 Tự mua sắm',()=>start(false)),saleBtn=btn('🏷 Hàng giảm giá',()=>start(true)),cart=btn('🛒 Đã chọn mua',()=>showDraft()),favHome=btn('♡ Yêu thích',()=>showFav()),my=btn('♙ Hồ sơ / Size',()=>showProfile());
 const zalo=el('a','☎ Gọi Zalo CS2','ht-ss-zalo');zalo.href='https://zalo.me/0392029106';zalo.target='_blank';zalo.rel='noopener noreferrer';
 row.classList.add('ht-ss-home-grid');row.append(open,saleBtn,cart,favHome,my,zalo);
 const card=el('div','','ht-ss-member');card.append(el('strong','Thẻ khách hàng điện tử Hoàn Tuyết'),el('small','Hồ sơ mua sắm cá nhân · Điểm và hóa đơn thật sẽ hiển thị sau khi xác thực chủ thẻ'));root.prepend(card);
 const statusText=()=>used==null?'Chưa xác định hạn mức':used>=100?'100/100 ảnh · '+(expires?'Mở lượt mới '+new Date(expires).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'}):'Đã hết hạn mức'):used>=70?'Đã xem '+used+'/100 · Còn '+(100-used):'Đã xem '+used+'/100 ảnh';
 function drawState(){
  for(const {q,count,history} of labels){count.textContent=statusText();q.classList.toggle('warn',used>=70);history.disabled=used==null;}
  cart.textContent='🛒 Đã chọn mua ('+(draft.items?.length||0)+')';favHome.textContent='♡ Yêu thích ('+(draft.yeu_thich?.length||0)+')';
  document.querySelectorAll('[data-ss-fav]').forEach(b=>{const on=draft.yeu_thich?.includes(b.dataset.ssFav);b.textContent=on?'♥':'♡';b.setAttribute('aria-pressed',String(!!on));b.setAttribute('aria-label',on?'Bỏ yêu thích':'Yêu thích');});
  document.querySelectorAll('[data-ss-buy]').forEach(b=>{const [m,s]=b.dataset.ssBuy.split('|');const on=draft.items?.some(x=>code(x.masp)===m&&String(x.size)===s);b.textContent=on?'✓ Mua':'+ Mua';b.setAttribute('aria-pressed',String(!!on));});
 }
 function update(d){
  if(!d)return false;const stamp=Date.parse(d.cap_luc)||0;if(stamp&&epochAt&&stamp<epochAt)return false;const changed=!!epoch&&Object.hasOwn(d,'luot')&&epoch!==d.luot;
  if(changed){allowed.clear();screens=[];screen=null;menu=null;for(const x of document.querySelectorAll('dialog[open]'))if(x!==panel&&x.querySelector('img'))try{x.close()}catch{};main.replaceChildren(el('p','Đã mở lượt ảnh mới. Ảnh cũ đã thu hồi. Vui lòng chọn nhóm hàng hoặc xem lại mẫu đã lưu.'));title.textContent='Lượt mua sắm mới';main.append(btn('Tự mua sắm',()=>start(false)),btn('Yêu thích',()=>showFav(),'secondary'),btn('Đã chọn mua',()=>showDraft(),'secondary'));onEpoch?.();}
  if(Object.hasOwn(d,'luot'))epoch=d.luot;if(stamp)epochAt=stamp;else if(d.luot===null)epochAt=0;
  if(Object.hasOwn(d,'da_gui'))used=d.da_gui==null?null:changed||used==null?Number(d.da_gui):Math.max(used,Number(d.da_gui));
  if(Object.hasOwn(d,'mo_lai_luc'))expires=d.mo_lai_luc;else if(changed||used<100)expires=null;
  if(Array.isArray(d.ma_da_cap)){if(changed||d.luot===null)allowed=new Set(d.ma_da_cap.map(code));else for(const m of d.ma_da_cap)allowed.add(code(m));}
  if(Array.isArray(d.cards))for(const c of d.cards)allowed.add(code(c.masp));
  if(Array.isArray(d.items))draft={...draft,items:d.items,trang_thai:d.trang_thai||draft.trang_thai,ma_don:d.ma_don};
  if(Array.isArray(d.yeu_thich))draft.yeu_thich=d.yeu_thich.map(code);
  if(d.ho_so)profile=d.ho_so;
  drawState();gateAlbum();if(!panel.open&&changed)note.textContent='';return true;
 }
 function has(m){return allowed.has(code(m));}
 function gateAlbum(){
  for(const card of document.querySelectorAll('article[data-ht211-masp]')){
   const ma=code(card.dataset.ht211Masp),im=card.querySelector('img[data-ss-src]'),again=card.querySelector('[data-ss-reopen]');
   if(!im)continue;const ok=has(ma);im.hidden=!ok; if(ok&&!im.getAttribute('src'))im.src=im.dataset.ssSrc;else if(!ok){im.removeAttribute('src');}
   if(again)again.hidden=ok;
  }
 }
 function show(){if(!panel.open)panel.showModal();}
 function openChat(){panel.close();chatOpen?.();}
 function goHome(){screens=[];screen=null;if(panel.open)panel.close();home?.();window.scrollTo(0,0);}
 function resume(){if(screen){show();return true;}return false;}
 function stash(){if(!screen)return;screen.scroll=main.scrollTop;screen.nodes=[...main.childNodes];screens.push(screen);}
 function go(n,{push=true}={}){if(push)stash();screen={name:n,nodes:[],scroll:0};title.textContent=n;main.replaceChildren();note.textContent='';main.scrollTop=0;back.disabled=!screens.length;}
 function goBack(){if(loading)return;if(!screens.length){screen=null;panel.close();return;}screen=screens.pop();title.textContent=screen.name;main.replaceChildren(...screen.nodes);main.scrollTop=screen.scroll;note.textContent='';back.disabled=!screens.length;drawState();}
 panel.addEventListener('cancel',e=>{e.preventDefault();goBack();});
 async function run(fn){if(loading)return;loading=true;note.textContent='Đang tải…';panel.setAttribute('aria-busy','true');try{await fn();}catch(e){note.textContent=e.message||'Chưa kết nối được shop.';}finally{loading=false;panel.setAttribute('aria-busy','false');if(note.textContent==='Đang tải…')note.textContent='';}}
 async function getMenu(force=false){if(!force&&menu&&Date.now()-menuAt<60000)return menu;if(menuPromise)return menuPromise;menuPromise=request('ss_menu').then(d=>{if(update(d)===false)throw Error('Lượt ảnh vừa thay đổi, mở lại mua sắm.');menu=d;menuAt=Date.now();return d;}).finally(()=>menuPromise=null);return menuPromise;}
 async function start(sale){if(loading)return;show();go(sale?'Hàng giảm giá':'Tự mua sắm');await run(async()=>{const d=await getMenu();const grid=el('div','','ht-ss-group-grid');for(const g of d.groups)grid.append(btn(icon(g)+' '+g.name,()=>items(g,sale),'ht-ss-cat'));main.append(grid);});}
 function items(g,sale){if(loading)return;go(g.name);const grid=el('div','','ht-ss-group-grid');for(const i of g.items)grid.append(btn(i.name,()=>filters(g,i,sale),'ht-ss-cat'));main.append(grid);}
 function field(label,control){const w=el('label',label);w.append(control);return w;}
 function select(options){const s=el('select');for(const [v,t] of options){const o=el('option',t);o.value=v;s.append(o);}return s;}
 function number(placeholder){const x=el('input');x.type='number';x.inputMode='numeric';x.placeholder=placeholder;return x;}
 function fromProfile(k,v){const s=String(v||'').toUpperCase(),letters=['S','M','L','XL','2XL','3XL','4XL','5XL','6XL','7XL','8XL'];return valid(s)?s:k==='quan'&&Number(s)>=28&&Number(s)<=37?String(Number(s)+10):letters.includes(s)?String(38+letters.indexOf(s)):'';}
 function filters(g,item,sale){
  if(loading)return;go(item.name);const f=el('div','','ht-ss-fields'),h=profile||{};
  const who=select([['self','Mua cho bản thân'],['other','Mua cho người khác']]);who.value='self';f.append(field('Mua cho',who));
  const size=select([['','Theo số đo / chọn size'],...Array.from({length:11},(_,i)=>[String(38+i),labelSize(g.kind,String(38+i))])]);
  const tall=number('170'),weight=number('70'),save=el('input');save.type='checkbox';save.checked=true;
  function prefill(){const self=who.value==='self';size.value=self?fromProfile(g.kind,h['size_'+g.kind]):'';tall.value=self?h.chieu_cao||'':'';weight.value=self?h.can_nang||'':'';save.checked=self;save.disabled=!self;}
  who.onchange=prefill;prefill();f.append(field('Size muốn tìm',size));
  if(g.kind!=='giay')f.append(field('Chiều cao (cm)',tall),field('Cân nặng (kg)',weight));
  const mau=select([['','Tất cả màu'],...menu.colors.map(c=>[c.code,c.name])]),form=select([['','Tất cả kiểu dáng'],['BO','Ôm'],['VUA','Vừa'],['RONG','Rộng']]),min=number('Từ giá'),max=number('Đến giá');
  f.append(field('Màu sắc',mau),field('Kiểu dáng',form),field('Từ giá (đ)',min),field('Đến giá (đ)',max),field('Lưu size / số đo của tôi vào hồ sơ',save));
  main.append(f,btn('Xem mẫu',()=>{const q={gid:g.id,code:item.code,size:size.value,chieu_cao:g.kind==='giay'?'':tall.value,can_nang:g.kind==='giay'?'':weight.value,mau:mau.value,form:form.value,min:min.value,max:max.value,sale,self:who.value==='self',save:who.value==='self'&&save.checked};results(item,q);}));
 }
 function gridOf(cards){const grid=el('div','','ht-ss-cards');for(const c of cards)if(has(c.masp))grid.append(renderCard(c));return grid;}
 function results(item,q){if(loading)return;go(item.name);const grid=el('div','','ht-ss-cards'),more=btn('Xem tiếp 10 mẫu',()=>search(true));main.append(grid,more);const thisScreen=screen;
  async function search(next){await run(async()=>{const d=await request('ss_search',{...q,next});const firstEpoch=epoch;if(update(d)===false)return;if(screen!==thisScreen||firstEpoch&&epoch!==firstEpoch){return;}if(!next)grid.replaceChildren();for(const c of d.cards||[])grid.append(renderCard(c));more.disabled=used>=100||(!(d.cards||[]).length&&!d.thieu);note.textContent=used>=100?'Hết hạn mức ảnh mới. Vẫn có thể chọn mua, xem lại và nhắn shop.':!(d.cards||[]).length?'Không còn mẫu theo điều kiện này. Đổi bộ lọc hoặc nhắn shop.':'';});}
  void search(false);
 }
 function cardActions(c,askFn){const box=el('div','','ht-ss-card-actions'),fav=btn('♡',()=>changeFav(c,fav),'secondary'),askB=btn('☏',askFn,'secondary'),buy=addButton(c);fav.dataset.ssFav=code(c.masp);askB.textContent='💬';askB.setAttribute('aria-label','Hỏi mẫu này');box.append(fav,askB,buy);return box;}
 async function changeFav(c,b){b.disabled=true;try{update(await request('ss_favorite',{masp:c.masp,value:!draft.yeu_thich.includes(code(c.masp))}));if(screen?.name==='Sản phẩm yêu thích'&&!draft.yeu_thich.includes(code(c.masp)))b.closest('article')?.remove();}catch(e){say(e.message);}finally{b.disabled=false;}}
 function say(t){if(panel.open)note.textContent=t;else {const n=el('div',t,'ht-ss-inline-status');topquota.after(n);setTimeout(()=>n.remove(),4500);}}
 function addButton(c){const b=btn('+ Mua',async()=>{b.disabled=true;try{update(await request('ss_select',{masp:c.masp,size:String(c.size)}));say('Đã cập nhật danh sách mua.');}catch(e){say(e.message);}finally{b.disabled=false;}});b.dataset.ssBuy=code(c.masp)+'|'+String(c.size);b.hidden=!valid(c.size);b.setAttribute('aria-label','Chọn / bỏ chọn mua mẫu');if(draft.items?.some(x=>code(x.masp)===code(c.masp)&&String(x.size)===String(c.size)))b.textContent='✓ Mua';return b;}
 function actions(c,askFn){const a=cardActions(c,askFn);queueMicrotask(drawState);return a;}
 function renderCard(c){
  const a=theGon(c,()=>{});a.className='ht-ss-card';a.lastChild.remove();a.dataset.ssCode=code(c.masp);a.append(el('small',(c.size?'Size '+(c.size_hien_thi||c.size)+' · ':'')+(labelState[c.tinh_trang]||'Kiểm tra khi mua')),actions(c,()=>{panel.close();ask(c);}));
  return a;
 }
 async function showAll(){if(loading)return;show();go('Ảnh đã xem trong lượt');await run(async()=>{const d=await request('ss_all');if(update(d)===false)return;if(!d.cards?.length)main.append(el('p','Chưa có ảnh trong lượt hiện tại.'));else main.append(gridOf(d.cards));drawState();});}
 async function showFav(){if(loading)return;show();go('Sản phẩm yêu thích');await run(async()=>{const d=await request('ss_all');if(update(d)===false)return;drawFavPage(d.cards||[]);});}
 function drawFavPage(cards){main.replaceChildren();const list=el('div','','ht-ss-cards');const by=new Map(cards.map(x=>[code(x.masp),x]));for(const ma of draft.yeu_thich||[]){const c=by.get(ma);if(c)list.append(renderCard(c));else list.append(oldCard({masp:ma}));}main.append(list);if(!draft.yeu_thich?.length)main.append(el('p','Chưa có sản phẩm yêu thích.'));drawState();}
 function oldCard(c){const a=el('article','','ht-ss-card ht-ss-old');a.append(el('b',c.masp),el('small','Ảnh chưa được cấp trong lượt này'),btn('Xem ảnh',()=>reopen(c,a),'secondary'),actions(c,()=>{panel.close();ask(c);}));return a;}
 async function reopen(c,a){await run(async()=>{const d=await request('ss_reopen',{masp:c.masp,size:c.size||''});if(update(d)===false)return;if(d.cards?.[0]&&a?.isConnected)a.replaceWith(renderCard(d.cards[0]));});}
 async function showDraft(){if(loading)return;show();go('Sản phẩm đã chọn mua');await run(async()=>drawDraft(await request('ss_draft')));}
 function drawDraft(d){if(update(d)===false)return;main.replaceChildren();const arr=d.items||[];if(!arr.length)main.append(el('p','Chưa chọn sản phẩm.'));
  const sum=arr.reduce((n,p)=>n+Number(p.gia)*Number(p.so_luong||1),0);for(const p of arr){const line=el('div','','ht-ss-line');line.append(el('strong',p.masp+' · size '+p.size+' × '+(p.so_luong||1)),el('span',money(p.gia)),btn('Xem ảnh',async()=>{await run(async()=>{const x=await request('ss_reopen',{masp:p.masp,size:p.size});if(update(x)===false)return;if(x.cards?.[0]){const im=theGon(x.cards[0],()=>{}).querySelector('img');phongAnh(im.src,p.masp);}});},'secondary'));if(d.trang_thai==='nhap')line.append(btn('Bỏ chọn',()=>run(async()=>drawDraft(await request('ss_select',{masp:p.masp,size:p.size}))), 'secondary'));main.append(line);}
  main.append(el('strong','Tạm tính: '+money(sum)),el('p','Điểm sử dụng tối đa 5% ('+money(Math.floor(sum*.05))+'); tích thêm 2% khi tính tiền và xác thực chủ thẻ. Chưa trừ/cộng điểm, chưa giữ hàng.'));
  if(d.trang_thai==='cho_shop')main.append(el('strong','Đã gửi shop · Chờ xác nhận '+String(d.ma_don||'').slice(0,8)));
  else if(arr.length)main.append(btn('Gửi đơn cho shop xác nhận',()=>{if(confirm('Gửi các mẫu đã chọn cho shop? Chưa thanh toán và chưa trừ điểm.'))void run(async()=>drawDraft(await request('ss_submit')));}));
  main.append(btn('Tiếp tục mua sắm',()=>start(false),'secondary'));
 }
 function showProfile(){if(loading)return;show();go('Hồ sơ mua sắm cá nhân');for(const [k,t] of [['chieu_cao','Chiều cao (cm)'],['can_nang','Cân nặng (kg)'],['size_ao','Size áo'],['size_quan','Size quần'],['size_giay','Size giày']])main.append(el('div',t+': '+(profile[k]||'Chưa có'),'ht-ss-line'));main.append(el('p','Để cập nhật size hoặc số đo, chọn nhóm hàng và xác nhận lưu hồ sơ khi tìm mẫu.'),btn('Chọn nhóm hàng',()=>start(false)),el('p','Chưa hiển thị điểm/hoá đơn POS khi chưa xác thực chủ thẻ. Đơn chọn mua của phiên vẫn xem được.'),btn('Đơn đã chọn',()=>showDraft(),'secondary'));}
 function albumSetup(card,c){const im=card.querySelector('img');if(im){im.dataset.ssSrc=im.dataset.ssSrc||im.getAttribute('src')||'';im.removeAttribute('src');im.hidden=true;}const again=btn('Xem ảnh mẫu',async()=>{again.disabled=true;try{const d=await request('ss_reopen',{masp:c.masp,size:c.size||''});if(update(d)===false)return;if(d.cards?.[0]&&im)phongAnh(im.src,c.masp);}catch(e){say(e.message);}finally{again.disabled=false;}},'secondary');again.dataset.ssReopen='1';if(im)im.after(again);card.append(actions(c,()=>ask(c)));gateAlbum();}
 function setPhoto(v){photoOK=v;photo.hidden=!v;}
 return {addButton,actions,update,has,albumSetup,showAll,resume,goHome,setPhoto,openChat,quotaBar};
}
