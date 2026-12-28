import {tachHanhDong19a} from './online_ai_hanh_dong_v19a.js?v=19a';
import {maBoNho} from './online_bo_nho_v16.js?v=19a2';
import {khoiTaoMuaSam} from './online_mua_sam_v1.js?v=19a4';
import {anhKhach,theGon,anhThamChieu} from './online_giao_dien_v181.js?v=181';
import {taoLichSu,nhomTheSanPham,canNhanVien,tenNguonAI} from './online_lich_su_hoi_thoai.js?v=18';
import {taoTrangThaiTon} from './online_nhu_cau_v212.js?v=19a1';
import {taoKenhBaoTin,taoTheSanPham} from './online_kenh_bao_tin.js?v=21313a1'
import {xemChiTietTinNhan} from './online_the_san_pham_v21313a.js?v=21313a1';
import {playAlertBeep,unlockBeepAudio,isBeepUnlocked} from './soundBeep.js';
// Public cart interaction; never import staff auth or expose private customer data.
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
function btn(text,fn,cls){const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;}
const nowLabel=t=>new Date(t).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
const hexSecret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
export function khoiTaoTuongTacKhach({token,itemsRoot,products,endpoint,anon,preview=false}){
 if(preview)return;
 const storageKey='ht211_guest_'+token;
 let secret=null,started=false,analytics=false,favorites=new Set(),pending=[],observer=null,seen=new Map(),timers=new Map(),sentVisit=false,requesting=false,activeProduct=null,activeRef=null,starting=null,consentBusy=false;
 try{secret=localStorage.getItem(storageKey);}catch{}
 if(!/^[a-f0-9]{64}$/.test(secret||''))secret=null;
 if(!secret)secret=hexSecret();
 const outbox=new Map();let sendChain=Promise.resolve(),aiStatusSince=0,aiStatusId='';
 const root=el('section',undefined,'ht211 ht211-guest');
 const row=el('div',undefined,'ht211-row');const status=el('p','','ht211-status');status.setAttribute('role','status');
 const chat=el('section',undefined,'ht211 ht211-chat');chat.hidden=true;chat.setAttribute('aria-label','Hội thoại với Hoàn Tuyết');
 const chatHead=el('div',undefined,'ht211-row ht313-head-khach');chatHead.append(el('h3','Tư vấn cùng Hoàn Tuyết'));
 const soundButton=btn('🔊 Âm thanh',toggleSound,'secondary');
 chatHead.append(soundButton,btn('‹ Quay lại',()=>{chat.hidden=true;updateBadge();muaSam.resume();},'secondary'),btn('⌂ Home',()=>{chat.hidden=true;updateBadge();muaSam.goHome();},'secondary'));
 const messages=el('div',undefined,'ht211-messages');messages.setAttribute('aria-live','polite');
 let lichSu=taoLichSu(),dangTaiCu=false;
 const taiCu=btn('↑ Xem tin nhắn cũ',()=>void taiLichSu(),'secondary ht313b-tai-cu');taiCu.hidden=true;
 function hienNutCu(){taiCu.hidden=!lichSu.coTheTai()&&!lichSu.gioiHan();taiCu.disabled=dangTaiCu||lichSu.gioiHan();taiCu.textContent=lichSu.gioiHan()?'Đã tải giới hạn lịch sử trong phiên':dangTaiCu?'Đang tải…':'↑ Xem tin nhắn cũ';}
 async function taiLichSu(){if(dangTaiCu||!lichSu.coTheTai())return;const cache=lichSu;const first=cache.danhSach()[0];if(!first)return;dangTaiCu=true;hienNutCu();try{const d=await api('lich_su',{truoc:String(first.id)});if(cache!==lichSu)return;muaSam.update(d.smartshop);cache.them(d);drawMessages(cache.danhSach(),true);}catch(e){if(cache===lichSu)chatStatus.textContent='Không tải được lịch sử: '+e.message;}finally{if(cache===lichSu){dangTaiCu=false;hienNutCu();}}}
 const typing=el('p','','ht113-typing');typing.hidden=true;typing.setAttribute('role','status');
 const aiPanel=el('div',undefined,'ht213-ai');aiPanel.hidden=true;const aiNote=el('p','','ht211-status');aiNote.setAttribute('role','status');const aiChoice=btn('Cho phép trợ lý AI (phiên cũ)',()=>void chonAi(true));const aiHuman=btn('Nhắn nhân viên',()=>void chonAi(false),'secondary');aiPanel.append(aiNote,aiChoice,aiHuman);
 const chatNote=el('details',undefined,'ht211-privacy ht313-huong-dan');chatNote.append(el('summary','Hướng dẫn / quyền riêng tư'),el('p','Để nhận phản hồi, hãy giữ trang này mở hoặc quay lại trên cùng trình duyệt. Không gửi thông tin nhạy cảm.')); 
 const productLabel=el('p','','ht211-ref');const compose=el('form',undefined,'ht211-compose');const input=el('textarea');input.rows=2;input.maxLength=1000;input.placeholder='Nhập câu hỏi cho shop…';input.setAttribute('aria-label','Nội dung tin nhắn');
 const send=el('button','Gửi');send.type='submit';const photo=btn('📷',async()=>{
  try{const {moAnh}=await import('./online_anh_v17.js?v=191');
   moAnh({request:async(op,payload)=>{enqueueSend(op,payload,'[Ảnh mẫu] Nhờ shop tìm kiểu tương tự.',null,'data:image/jpeg;base64,'+payload.anh.jpeg);}});
  }catch(e){chatStatus.textContent=e.message;}
 });photo.hidden=true;photo.setAttribute('aria-label','Gửi ảnh cho shop');compose.append(photo,input,send);
 const chatStatus=el('p','','ht211-status');chatStatus.setAttribute('role','status');
 const clearProduct=btn('Hỏi chung',()=>{activeProduct=null;activeRef=null;productLabel.replaceChildren();clearProduct.hidden=true;},'secondary');clearProduct.hidden=true;
 const jump=btn('↑',()=>{
  if(messages.scrollTop<40){messages.scrollTop=messages.scrollHeight;markRead();}
  else messages.scrollTop=0;
  updateBadge();
 },'secondary ht18-jump');jump.hidden=false;
 chatNote.append(el('p','Khi shop giao cho trợ lý AI, câu hỏi, số đo và một phần hội thoại có thể được xử lý bởi Gemini (Google). Tin AI được ghi nhãn. Bạn có thể chọn chỉ nhắn nhân viên.'),aiPanel);chat.append(chatHead,chatNote,taiCu,messages,jump,typing,productLabel,clearProduct,compose,chatStatus);chat.classList.add('ht112-chat');document.body.append(chat);
 const openButton=btn('💬 Nhắn shop',()=>openChat());row.append(openButton);root.append(row);
 const floating=el('div',undefined,'ht211 ht112-floating');const floatButton=btn('💬 Nhắn shop',()=>openChat());const badge=el('span','','ht112-badge');badge.hidden=true;floatButton.append(badge);floating.append(floatButton);document.body.append(floating);
 const toast=el('div',undefined,'ht211 ht112-toast');toast.hidden=true;const toastText=el('div','','ht112-toast-text');toastText.setAttribute('role','status');toast.append(el('strong','Hoàn Tuyết vừa trả lời'),toastText,btn('Xem tin nhắn',()=>{toast.hidden=true;void openChat();}),btn('Đóng',()=>{toast.hidden=true;},'secondary'));document.body.append(toast);
 const alertKey=storageKey+'_bao_'+secret;const soundKey='ht_online_khach_am_thanh';
 function getLocal(k){try{return localStorage.getItem(k);}catch{return null;}}
 function putLocal(k,v){try{localStorage.setItem(k,String(v));}catch{}}
 let soundOn=getLocal(soundKey)!=='off',unread=0,lastAlert=Number(getLocal(alertKey))||0,ready=false,ackBusy=false,toastTimer,latestStaff=0,serverCount=0,serverRead=0,ackTarget=0;
 function updateSound(){soundButton.textContent=soundOn?'🔊 Âm thanh':'🔇 Âm thanh';soundButton.setAttribute('aria-pressed',String(soundOn));}
 function toggleSound(){soundOn=!soundOn;putLocal(soundKey,soundOn?'on':'off');updateSound();if(soundOn)void unlockBeepAudio().then(ok=>{if(ok)try{playAlertBeep();}catch{}});}
 function unlock(){if(soundOn)void unlockBeepAudio();}
 document.addEventListener('click',unlock,true);document.addEventListener('touchend',unlock,true);document.addEventListener('keydown',unlock,true);updateSound();
 function atBottom(){return messages.scrollHeight-messages.scrollTop-messages.clientHeight<55;}
 function canRead(){return !chat.hidden&&!document.hidden&&!document.body.classList.contains('album-modal-open')&&!document.body.classList.contains('ht313a-modal-open')&&atBottom();}
 function updateBadge(){document.body.classList.toggle('ht313-khach-mo-chat',!chat.hidden);unread=serverCount;badge.hidden=!unread;badge.textContent=unread>99?'99+':String(unread);if(openButton.querySelector('.ht-ss12-label'))openButton.querySelector('.ht-ss12-label').textContent=unread?'Nhắn shop ('+unread+')':'Nhắn shop';else openButton.textContent=unread?'💬 Nhắn shop ('+unread+')':'💬 Nhắn shop';floatButton.setAttribute('aria-label','Nhắn shop'+(unread?', '+unread+' tin chưa đọc':''));floating.hidden=!chat.hidden;const top=messages.scrollTop<40;jump.textContent=top?'↓':'↑';jump.setAttribute('aria-label',top?'Đến tin mới nhất':'Đến đầu tin nhắn đã tải');jump.hidden=chat.hidden||messages.scrollHeight<=messages.clientHeight+15;}
 function notify(list){if(document.hidden)return;lastAlert=Math.max(lastAlert,Number(getLocal(alertKey))||0);const fresh=list.filter(m=>m.sender==='staff'&&Number(m.id)>Math.max(lastAlert,serverRead));if(!fresh.length)return;const last=fresh[fresh.length-1];lastAlert=Number(last.id);putLocal(alertKey,lastAlert);toastText.textContent=String(last.body||'').slice(0,180);toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.hidden=true;},8500);if(soundOn&&isBeepUnlocked())try{playAlertBeep();}catch{} }
 function markRead(){if(!ready||!canRead()||latestStaff<=serverRead||ackBusy)return;ackBusy=true;ackTarget=latestStaff;api('read',{tin_nhan_da_doc_id:ackTarget}).then(d=>apply(d)).catch(()=>{}).finally(()=>{ackBusy=false;});}
 messages.addEventListener('scroll',()=>{updateBadge();markRead();},{passive:true});
 window.addEventListener('storage',e=>{if(document.body.dataset.ht15c==='1'&&e.key==='ht_v14b_gio'){try{if(JSON.parse(e.newValue||'null')?.gio!==token){document.body.replaceChildren();location.reload();}}catch{document.body.replaceChildren();location.reload();}}if(e.key===alertKey)lastAlert=Math.max(lastAlert,Number(e.newValue)||0);});
 const viewport=window.visualViewport;function fitViewport(){const offset=viewport?Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop):0;chat.style.setProperty('--ht112-ban-phim',offset+'px');chat.style.setProperty('--ht112-chieu-cao',(viewport?.height||window.innerHeight)+'px');chat.style.setProperty('--ht313-top',(viewport?.offsetTop||0)+'px');chat.style.setProperty('--ht313-left',(viewport?.offsetLeft||0)+'px');chat.style.setProperty('--ht313-width',(viewport?.width||window.innerWidth)+'px');}viewport?.addEventListener('resize',fitViewport);viewport?.addEventListener('scroll',fitViewport);window.addEventListener('resize',fitViewport);fitViewport();
 
 // Khong con checkbox tren giao dien chinh. Thong bao ngan, co tuy chon tat; giu lua chon phien cu.
 const privacy=el('details',undefined,'ht113-privacy');privacy.append(el('summary','Quyền riêng tư'),el('p','Shop ghi nhận trạng thái đang xem giỏ, lượt xem và phóng ảnh để hỗ trợ tư vấn. Bạn có thể tắt thống kê ảnh mà vẫn nhắn tin bình thường.'));
 const consent=btn('Tắt thống kê lượt xem',()=>void changeConsent(),'secondary');privacy.append(consent);
 const rtLabel=el('span','Đang kết nối…','ht113-realtime');root.append(rtLabel,status);privacy.append(el('p','Tư vấn có thể sử dụng trợ lý AI Gemini (Google) khi shop bật; bạn có thể chọn nhắn nhân viên trong phần quyền riêng tư của hội thoại.'));itemsRoot.after(privacy);const aiNotice=el('small','Tư vấn có thể sử dụng trợ lý AI Hoàn Tuyết (Gemini).', 'ht211-privacy');root.append(aiNotice);
 const khoiPhuc=btn('Lấy lại hội thoại trên thiết bị mới',async()=>{
   if(!confirm('Chỉ lấy mã nếu cần xem lại phòng cũ của chính bạn. Liên hệ trực tiếp shop để xác nhận thiết bị mới.'))return;
   try{await ensure();const d=await api('ma_ghep_v17');window.alert('Mã thiết bị '+d.ma+' (10 phút). Chỉ đưa mã này cho nhân viên Hoàn Tuyết. Sau khi shop duyệt hãy tải lại trang.');}
   catch(e){status.textContent=e.message;}
 },'secondary');
 if(document.body.dataset.ht15c!=='1'&&document.body.dataset.ht17Guest!=='1')privacy.append(khoiPhuc);
 privacy.append(el('p','Số đo và size bạn tự cung cấp trong tin nhắn có thể được lưu vào thông tin tư vấn của phòng. Bạn có thể đề nghị sửa qua tin nhắn hoặc xóa bằng nút bên dưới. Nếu mua hộ, hãy nói rõ trước khi gửi số đo.'));
 if(document.body.dataset.ht15c!=='1'&&document.body.dataset.ht17Guest!=='1')privacy.append(btn('Kết thúc phiên trên thiết bị này',()=>{if(confirm('Kết thúc phiên? Để xem lại hội thoại cũ, bạn cần liên hệ shop xác nhận thiết bị.')){try{localStorage.removeItem(storageKey);localStorage.removeItem(alertKey);}catch{}location.reload();}},'secondary'));
 itemsRoot.before(root);
 privacy.append(btn('Xóa thông tin tư vấn size',async()=>{if(!confirm('Xóa thông tin tư vấn size của phiên này?'))return;try{await ensure();apply(await api('ho_so',{ho_so:{}}));status.textContent='Đã xóa hồ sơ tư vấn.';}catch(e){status.textContent=e.message;}},'secondary'));
 const ton=taoTrangThaiTon({root,itemsRoot,products,kiemTra:async masps=>{await ensure();return request('ton_kho_goi_y_v32',{masps});},hoi:(code,size)=>openChat(code,'Shop kiểm tra giúp tôi size '+size+' nhé.')});
 const muaSam=khoiTaoMuaSam({row,root,floating,albumRoot:itemsRoot,cacheKey:maBoNho(token,secret),request:async(op,payload)=>{await ensure();return request(op,payload);},
 onAlbumChanged:()=>{ton.capNhatMau();observer?.disconnect();observer=null;for(const t of timers.values())clearTimeout(t);timers.clear();if(analytics)enableTracking();},onAlbumZoom:m=>queue('zoom',m),
 ask:c=>openChat(null,"Shop tư vấn giúp tôi mã "+c.masp+(c.size?" size "+c.size:"")+" nhé."),
 chatHeader:chatHead,chatOpen:()=>openChat(),home:()=>{chat.hidden=true;updateBadge();},
 quickSend:body=>enqueueSend('send',{body,client_id:crypto.randomUUID()},body,null),
 quickPhoto:()=>{void openChat();photo.click();},
 onEpoch:()=>{lastMessageSignature='';if(started)drawMessages(lichSu.danhSach(),true);}
 });
 const controls=new Map();let lastMessageSignature='';let lastStaffId=0,staffRead=0,typingUntil=0;
 let realtime=null,rtLoading=null,rtKey=null,rtClosed=false,pollAgain=false,lastPollAt=0,typingAt=0,typingTimer=null;
 const displayTyping=()=>{const ai=aiState?.ai_bat&&aiState?.ai_khach_dong_y&&aiState?.ai_toan_shop&&aiState?.ai_trang_thai==='dang_xu_ly'&&Date.now()-aiStatusSince<46000;const on=(typingUntil>Date.now()||ai)&&!chat.hidden;typing.hidden=!on;typing.textContent=on?'● ● ●  Shop đang soạn tin trả lời…':'';};
 function rtState(ok){rtLabel.textContent=ok?'● Nhắn tin trực tuyến':'Nhắn tin · Chế độ dự phòng 5 giây';}
 async function connectRealtime(key){if(!key||rtClosed)return;rtKey=key;if(realtime){void realtime.ketNoi(key);return;}if(rtLoading)return;rtLoading=(async()=>{try{const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');if(rtClosed)return;const client=createClient(endpoint,anon,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});realtime=taoKenhBaoTin({client,baoLai:()=>void poll(),trangThai:rtState});void realtime.ketNoi(rtKey);}catch{rtState(false);}})().finally(()=>{rtLoading=null;});}
 function viewProduct(p){if(muaSam.albumDetails)muaSam.albumDetails.open=true;chat.hidden=true;updateBadge();const cards=[...itemsRoot.querySelectorAll('article[data-ht211-masp]')];const card=cards.find(c=>c.dataset.ht211Masp===p.masp&&c.dataset.ht113Size===String(p.size||''))||cards.find(c=>c.dataset.ht211Masp===p.masp);if(card){card.scrollIntoView({behavior:'smooth',block:'center'});card.classList.add('ht113-focus');setTimeout(()=>card.classList.remove('ht113-focus'),1800);}else{status.textContent='Danh sách đang mở chưa có mẫu này. Hãy tải lại giỏ để kiểm tra mẫu mới.';root.scrollIntoView({behavior:'smooth'});if(confirm('Danh sách đang mở chưa có mẫu này. Tải lại giỏ để lấy danh sách mới?'))location.reload();}}
 function sendTyping(value){if(!started||document.hidden)return;void request('typing',{value}).catch(()=>{});}
 input.addEventListener('input',()=>{if(!input.value.trim()){clearTimeout(typingTimer);typingAt=0;sendTyping(false);return;}if(Date.now()-typingAt>=4000){typingAt=Date.now();sendTyping(true);}clearTimeout(typingTimer);typingTimer=setTimeout(()=>{typingAt=0;sendTyping(false);},4500);});
 setInterval(displayTyping,1000);
 let requestChain=Promise.resolve(),sessionRedirect=false;
 function api(op,payload={}){const task=requestChain.then(()=>request(op,payload));requestChain=task.catch(()=>{});return task;}
 async function request(op,payload={}){
  if(sessionRedirect)throw Object.assign(Error('Không gian đã kết thúc.'),{status:403});
  if(['start','read'].includes(op)){
   const source=new URLSearchParams(location.search).get('mau');
   payload={...payload,...(op==='read'?{mau_shop_phien:muaSam.mauShopPhien()}:{}),...(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(source||'')?{mau_shop_nhan:source}:{})};
  }
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),op==='gui_anh_v17'?48000:op==='ai_xu_ly'?29000:['ss_search','ss_all','ss_favorites','ss_purchased','ss_draft','ss_reopen','ss_submit'].includes(op)?35000:12000);
  try{const res=await fetch('/api/online/session',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({action:'tuong_tac_khach_v211',args:{token,secret,op,payload}}),signal:controller.signal});
  const out=await res.json().catch(()=>({}));if(!res.ok){if(res.status===403&&document.body.dataset.ht17Guest==='1'&&/Không gian không còn quyền/i.test(out.error||'')){
    sessionRedirect=true;try{localStorage.removeItem(storageKey);localStorage.removeItem(alertKey);sessionStorage.removeItem('ht_ss17_intent');}catch{}
    document.body.replaceChildren();location.replace('/muasam');
   }else if(res.status===403&&document.body.dataset.ht15c==='1'&&/Không gian không còn quyền|mở lại trang chủ/i.test(out.error||'')){sessionRedirect=true;document.body.replaceChildren();location.reload();}const e=new Error(out.error||'Không kết nối được shop.');e.status=res.status;throw e;}return out.data;}finally{clearTimeout(timer);}
 }
 function remember(){try{localStorage.setItem(storageKey,secret);}catch{status.textContent='Trình duyệt không lưu phiên; hội thoại có thể mất khi tải lại.';}}
 function drawFav(){for(const [code,buttons] of controls)for(const b of buttons){const on=favorites.has(code);b.setAttribute('aria-pressed',String(on));b.textContent=on?'♥ Đã thích':'♡ Yêu thích';}}
 function drawMessages(list,prepend=false){if(!prepend)list=lichSu.capNhat(list);hienNutCu();
 for(const m of list){for(const [k,v] of outbox){if(m.client_id===k||v.serverId&&String(m.id)===String(v.serverId))outbox.delete(k);}}
 list=list.map(m=>m.the_san_pham&&!muaSam.has(m.the_san_pham.masp||m.masp)?{...m,the_san_pham:null,anh_het_han_v11:true}:m);
 list=[...list,...[...outbox.values()].map(v=>({id:'local-'+v.payload.client_id,sender:'customer',masp:v.code,body:v.body,created_at:v.created,localState:v.state,localImage:v.src,localId:v.payload.client_id}))];
 const sig=JSON.stringify([list.map(({localImage,...m})=>m),staffRead]);if(sig===lastMessageSignature)return;const wasBottom=!prepend&&messages.scrollHeight-messages.scrollTop-messages.clientHeight<55;const first=!lastMessageSignature;const oldTop=messages.scrollTop;const anchor=[...messages.children].find(n=>n.dataset.mid&&n.getBoundingClientRect().bottom>messages.getBoundingClientRect().top);const anchorId=anchor?.dataset.mid;const anchorOffset=anchor?anchor.getBoundingClientRect().top-messages.getBoundingClientRect().top:0;lastMessageSignature=sig;const horizontal=new Map([...messages.querySelectorAll(".ht313b-nhom")].map(n=>[n.dataset.mid,n.querySelector(".ht313b-vuot").scrollLeft]));messages.replaceChildren();if(!list.length)messages.append(el('p','Chưa có tin nhắn. Shop sẵn sàng tư vấn cho bạn.','ht211-status'));for(const m of list){const b=el('div',undefined,'ht211-msg'+(m.sender==='customer'?' mine':''));b.dataset.mid=String(m.id);if(m.the_san_pham&&m.do_ai_gui){b.dataset.aiCard="1";b.dataset.time=String(Date.parse(m.created_at));}if(m.the_san_pham){const p=m.the_san_pham;const ask=()=>openChat(p.masp,'Shop tư vấn giúp tôi mã '+p.masp+' size '+(p.size_hien_thi||p.size||'')+' nhé.',String(m.id));b.dataset.gon=(m.do_ai_gui?tenNguonAI(m):'Hoàn Tuyết')+' · '+nowLabel(m.created_at);b.dataset.aiCard='1';b.dataset.time=String(Date.parse(m.created_at));const card=muaSam.renderCard(p,ask);b.append(card);
 if(m.do_ai_gui&&p.nhom_v17&&/^[A-Z0-9_.-]{1,24}$/.test(p.nhom_v17)){
  const choose=btn('Chọn kiểu này · '+p.ten_v17,()=>{
    if(send.disabled||input.value.trim()&&!confirm('Thay nội dung đang soạn bằng lựa chọn này?'))return;
    activeProduct=null;activeRef=null;productLabel.replaceChildren();clearProduct.hidden=true;input.value='Chọn kiểu '+p.nhom_v17+' · '+p.ten_v17+' [#'+m.id+']';compose.requestSubmit();
  });choose.style.width='100%';b.append(choose);
 }
 }else if(m.masp){if(m.sender==='customer'&&muaSam.has(m.masp))anhThamChieu(m,b);else b.append(el('div','Mã: '+m.masp+(m.anh_het_han_v11?' · Ảnh thuộc lượt cũ':''),'ht211-ref'));}const aiAction=m.sender==='staff'&&m.do_ai_gui?tachHanhDong19a(m.body):{text:String(m.body||''),action:null};b.append(el('div',aiAction.text.replace(/ \[#\d+\]$/,'')));if(aiAction.action){const label={search:'Xem mẫu theo bộ lọc',group:'Chọn kiểu hàng',cart:'Mở giỏ hàng',start:'Mở Tự mua sắm',sale:'Xem hàng giảm giá'}[aiAction.action.op];const a=btn(label,()=>void muaSam.moTheoY(aiAction.action));a.style.marginTop='8px';b.append(a);}b.append(el('small',(m.sender==='customer'?'Bạn':m.do_ai_gui?tenNguonAI(m):'Hoàn Tuyết')+' · '+nowLabel(m.created_at)+(m.sender==='customer'?(m.localState?' · '+({sending:'Đang gửi',sent:'Đã gửi',failed:'Chưa gửi được'}[m.localState]||'Đang gửi'):(Number(m.id)<=staffRead?' · Shop đã đọc':' · Đã gửi')):''),'ht113-receipt'));anhKhach(m,b,()=>request('xem_anh_v17',{id:String(m.id)}));if(m.localState==='failed')b.append(btn('Thử lại',()=>resend(m.localId),'secondary'));messages.append(b);if(m.sender==='staff')lastStaffId=Math.max(lastStaffId,Number(m.id));}nhomTheSanPham(messages,true);for(const n of messages.querySelectorAll(".ht313b-nhom"))n.querySelector(".ht313b-vuot").scrollLeft=horizontal.get(n.dataset.mid)||0;if(!chat.hidden){if(first||wasBottom){
 const batch=messages.lastElementChild;
 if(!first&&batch?.matches('.ht313b-nhom')&&batch.offsetHeight>messages.clientHeight){
  const start=batch.previousElementSibling||batch;
  messages.scrollTop+=start.getBoundingClientRect().top-messages.getBoundingClientRect().top-4;
 }else messages.scrollTop=messages.scrollHeight;
}else{const next=[...messages.querySelectorAll("[data-mid]")].find(n=>n.dataset.mid===anchorId);messages.scrollTop=next?messages.scrollTop+next.getBoundingClientRect().top-messages.getBoundingClientRect().top-anchorOffset:oldTop;}}}
 let aiState=null,aiBusy=false,aiChoiceBusy=false,aiLastAttempt=0,aiLastId=0;
 function drawAI(d){aiState=d;const enabled=!!(d.ai_san_sang&&d.ai_toan_shop&&d.ai_gio_duoc_phep&&d.ai_bat);const agreed=!!d.ai_khach_dong_y;aiPanel.hidden=!(enabled||agreed||['can_nhan_vien','het_han_muc'].includes(d.ai_trang_thai));aiChoice.hidden=!enabled||agreed;aiHuman.hidden=!agreed&&!enabled;aiChoice.disabled=aiChoiceBusy;aiHuman.disabled=aiChoiceBusy;aiNote.textContent=enabled&&!agreed?'Tư vấn AI: nếu bật, số đo và size bạn tự cung cấp trong tin nhắn có thể được lưu vào hồ sơ tư vấn của phiên này. Câu hỏi, số đo và một phần hội thoại có thể được gửi tới Gemini của Google để hỗ trợ tư vấn. Bạn có thể xóa hồ sơ hoặc chỉ nhắn nhân viên.':enabled&&agreed?(d.ai_trang_thai==='dang_xu_ly'?'Trợ lý AI đang kiểm tra và trả lời…':'Trợ lý AI Hoàn Tuyết đang hỗ trợ. Giá và size cần shop xác nhận trước khi mua.'):'Nhân viên Hoàn Tuyết tiếp tục hỗ trợ bạn. Bạn có thể tắt quyền sử dụng AI của phiên này.';}
 async function chonAi(value){if(aiChoiceBusy)return;aiChoiceBusy=true;aiChoice.disabled=aiHuman.disabled=true;try{await ensure();await api('ai_chon',{dong_y:value});await poll();if(value)chatStatus.textContent='Đã bật tư vấn AI. Gửi câu hỏi mới để được hỗ trợ.';else chatStatus.textContent='Đã chọn nhắn nhân viên.';}catch(e){chatStatus.textContent=e.message;}finally{aiChoiceBusy=false;if(aiState)drawAI(aiState);}}
 function kickAI(d){const list=d.messages||[];const last=list[list.length-1];if(!d.ai_san_sang||!d.ai_toan_shop||!d.ai_gio_duoc_phep||!d.ai_bat||!d.ai_khach_dong_y||!last||last.sender!=='customer'||aiBusy||[...outbox.values()].some(v=>v.state==='sending')||document.hidden)return;const id=Number(last.id);if(id===aiLastId&&Date.now()-aiLastAttempt<12000)return;aiLastId=id;aiLastAttempt=Date.now();aiBusy=true;void request('ai_xu_ly',{}).then(()=>{if(started&&!document.hidden)void poll();}).catch(()=>{}).finally(()=>{aiBusy=false;});}
 function apply(d){const last=d.messages?.at(-1);const ident=String(last?.id||'');if(d.ai_trang_thai==='dang_xu_ly'&&ident!==aiStatusId){aiStatusId=ident;aiStatusSince=Date.now();}else if(d.ai_trang_thai!=='dang_xu_ly')aiStatusId='';photo.hidden=d.anh_chat_v17!==true;muaSam.setPhoto(d.anh_chat_v17===true);const applied=muaSam.update(d.smartshop);
 if(applied!==false&&['ok','invalid'].includes(d.smartshop?.mau_shop_nhan)){
  const u=new URL(location.href);u.searchParams.delete('mau');history.replaceState(history.state,'',u.pathname+u.search+u.hash);
  if(d.smartshop.mau_shop_nhan==='invalid')status.textContent='Bộ mẫu shop gửi không còn hiệu lực. Nhờ shop gửi lại mẫu.';
 }else if(d.smartshop?.mau_shop_nhan==='retry')status.textContent='Chưa nhận được bộ mẫu shop gửi. Đang tự thử lại…';
 if(d.smartshop?.mau_shop_nhan==='ok')status.textContent='';
 void muaSam.ready();drawAI(d);ton.capNhat(d.ho_so_tu_van||{});started=true;remember();analytics=!!d.analytics;consent.textContent=analytics?'Tắt thống kê lượt xem':'Bật thống kê lượt xem';staffRead=Number(d.tin_khach_da_doc_id)||0;typingUntil=Date.parse(d.shop_dang_nhap_den)||0;displayTyping();void connectRealtime(d.kenh_bao_tin);favorites=new Set(d.favorites||[]);drawFav();const list=d.messages||[];serverRead=Number(d.tin_nhan_da_doc_id)||0;serverCount=Number(d.so_tin_chua_doc)||0;drawMessages(list);latestStaff=lastStaffId;ready=true;
 if(serverCount>0)notify(list);
 updateBadge();markRead();if(analytics){enableTracking();}else stopTracking();kickAI(d);}
 async function ensure(){if(started)return;if(starting)return starting;starting=(async()=>{apply(await api('start',{dang_xem:!document.hidden,chinh_sach_ai:'v33'}));lastPollAt=Date.now();})().finally(()=>{starting=null;});return starting;}
 async function openChat(code=undefined,prefill='',ref=null){if(document.body.classList.contains('album-modal-open'))document.getElementById('album-image-close')?.click();const wasClosed=chat.hidden;chat.hidden=false;toast.hidden=true;updateBadge();if(wasClosed)requestAnimationFrame(()=>{messages.scrollTop=messages.scrollHeight;markRead();});if(code!==undefined){
 if(prefill&&input.value.trim()&&input.value.trim()!==prefill&&!confirm('Thay nội dung đang soạn bằng câu hỏi mẫu này?'))return;
 activeProduct=code;activeRef=ref;productLabel.replaceChildren();clearProduct.hidden=!code;
 if(code){if(muaSam.has(code))anhThamChieu({sender:'customer',masp:code,body:prefill||'Hỏi mẫu này'},productLabel);else productLabel.textContent='Mã: '+code;}
 }if(prefill)input.value=prefill;chatStatus.textContent='Đang kết nối…';try{await ensure();await poll();chatStatus.textContent='';markRead();}catch(e){chatStatus.textContent=e.message;}}
 async function poll(){if(!started||document.hidden)return;if(requesting){pollAgain=true;return;}requesting=true;lastPollAt=Date.now();try{const d=await api('read',{dang_xem:true});apply(d);chatStatus.textContent='';}catch(e){chatStatus.textContent=e.message;if(e.status===403){muaSam.update({luot:null,da_gui:null,ma_da_cap:[],items:[],yeu_thich:[]});outbox.clear();ton.capNhat({});lichSu=taoLichSu();dangTaiCu=false;messages.replaceChildren();lastMessageSignature='';hienNutCu();started=false;stopTracking();realtime?.dong();realtime=null;rtState(false);}}finally{requesting=false;if(pollAgain){pollAgain=false;setTimeout(()=>void poll(),350);}}}
 function redrawOutbox(){drawMessages(lichSu.danhSach(),true);messages.scrollTop=messages.scrollHeight;updateBadge();}
 function resend(id){const v=outbox.get(id);if(v?.state!=='failed')return;v.state='sending';redrawOutbox();queueSend(v);}
 function queueSend(v){
  sendChain=sendChain.catch(()=>{}).then(async()=>{
   try{await ensure();const d=await request(v.op,v.payload);if(outbox.get(v.payload.client_id)!==v)return;v.serverId=String(d.message_id);v.state='sent';redrawOutbox();void poll();}
   catch(e){if(outbox.get(v.payload.client_id)===v){v.state='failed';chatStatus.textContent=e.message;redrawOutbox();}}
  });
 }
 function enqueueSend(op,payload,body,code,src){
  if(outbox.size>=10){chatStatus.textContent='Còn nhiều tin chưa đồng bộ. Hãy chờ hoặc thử lại.';return false;}
  const v={op,payload,body,code,src,created:new Date().toISOString(),state:'sending'};
  outbox.set(payload.client_id,v);redrawOutbox();queueSend(v);return true;
 }
 compose.addEventListener('submit',e=>{
  e.preventDefault();const body=input.value.trim();if(!body||send.disabled)return;
  // Neu nguoi dung doi ma bang tay, khong gan sai tham chieu.
  const typed=body.match(/(?:mã|ma|masp)\s+(?:sp\s+)?([a-z0-9][a-z0-9_.+-]+)/i)?.[1]?.toUpperCase();
  const code=typed&&activeProduct&&typed!==String(activeProduct).toUpperCase()?null:activeProduct;
  if(!enqueueSend('send',{body,masp:code,client_id:crypto.randomUUID(),...(code&&activeRef?{tin_tham_chieu:activeRef}:{})},body,code))return;
  input.value='';activeProduct=null;activeRef=null;productLabel.replaceChildren();clearProduct.hidden=true;clearTimeout(typingTimer);typingAt=0;sendTyping(false);
 });
 let cardIndex=0;for(const card of itemsRoot.querySelectorAll('article[data-ht211-masp]')){const code=card.dataset.ht211Masp;card.dataset.ht113Size=String(products?.[cardIndex++]?.size||'');muaSam.albumSetup(card,{...products?.[cardIndex-1],masp:code,size:card.dataset.ht113Size});const image=card.querySelector('img');image?.addEventListener('click',()=>queue('zoom',code));}
 function queue(kind,masp=''){if(!analytics||document.hidden||!started)return;const key=kind+'|'+masp;const t=Date.now();if(t-(seen.get(key)||0)<5000)return;seen.set(key,t);if(pending.length<100)pending.push({id:crypto.randomUUID(),kind,masp});if(pending.length>=20)void flush();}
 let flushing=false;
 async function flush(){if(!analytics||!started||flushing||!pending.length)return;flushing=true;const batch=pending.slice(0,20);try{await api('events',{items:batch});const sent=new Set(batch.map(x=>x.id));pending=pending.filter(x=>!sent.has(x.id));}catch(e){if(e.status===403||e.status===429){pending=[];if(e.status===403)stopTracking();}}finally{flushing=false;}}
 function stopTracking(){observer?.disconnect();observer=null;for(const t of timers.values())clearTimeout(t);timers.clear();pending=[];}
 function enableTracking(){if(!analytics||observer||document.hidden)return;if(!sentVisit){sentVisit=true;queue('visit');}if(!('IntersectionObserver' in window))return;observer=new IntersectionObserver(entries=>{for(const entry of entries){const target=entry.target;clearTimeout(timers.get(target));timers.delete(target);if(entry.isIntersecting&&entry.intersectionRatio>=.5&&!document.hidden){const t=setTimeout(()=>{timers.delete(target);if(target.complete&&target.naturalWidth>0&&target.getClientRects().length&&!document.body.classList.contains('album-modal-open')&&!document.body.classList.contains('ht313a-modal-open')&&chat.hidden)queue('view',target.closest('article').dataset.ht211Masp);},2000);timers.set(target,t);}}},{threshold:[0,.5,1]});for(const img of itemsRoot.querySelectorAll('article[data-ht211-masp] img'))observer.observe(img);}
 async function changeConsent(){if(consentBusy)return;consentBusy=true;consent.disabled=true;try{await ensure();const want=!analytics;const d=await api('consent',{value:want});apply(d);if(!want){sentVisit=false;seen.clear();}status.textContent=want?'Đã bật thống kê tương tác.':'Đã tắt và xóa dữ liệu xem ảnh của phiên này.';}catch(e){status.textContent=e.message;}finally{consent.disabled=false;consentBusy=false;}}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(typingTimer);typingAt=0;void flush();observer?.disconnect();observer=null;for(const t of timers.values())clearTimeout(t);timers.clear();}else{if(!started){ensure().catch(e=>{status.textContent=e.message;});return;}if(analytics)enableTracking();void poll();markRead();}});
 setInterval(()=>{if(!document.hidden&&started&&Date.now()-lastPollAt>=(realtime?.healthy?10000:4500))void poll();},1000);setInterval(()=>{if(!document.hidden)void flush();},5000);
 window.addEventListener('pagehide',()=>{rtClosed=true;realtime?.dong();realtime=null;});window.addEventListener('pageshow',()=>{if(sessionRedirect){location.replace('/muasam');return;}rtClosed=false;if(started){void connectRealtime(rtKey);void poll();}});window.addEventListener('focus',()=>{if(started)void poll();});
 // Tao phien khi vao gio, ke ca chua bam chat, de hien dien va luot xem hoat dong.
 if(!document.hidden)ensure().then(()=>{try{const a=JSON.parse(sessionStorage.getItem('ht_ss17_intent')||'null');sessionStorage.removeItem('ht_ss17_intent');if(a?.link===token)void muaSam.moTheoY(a);}catch{}}).catch(e=>{status.textContent=e.message;rtState(false);});
}
