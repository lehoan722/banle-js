import {taoHoSoKhach,taoTrangThaiTon} from './online_nhu_cau_v212.js?v=212';
import {taoKenhBaoTin,taoTheSanPham} from './online_kenh_bao_tin.js?v=2113';
import {playAlertBeep,unlockBeepAudio,isBeepUnlocked} from './soundBeep.js';
// Public cart interaction; never import staff auth or expose private customer data.
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
function btn(text,fn,cls){const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;}
const nowLabel=t=>new Date(t).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit'});
const hexSecret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
export function khoiTaoTuongTacKhach({token,itemsRoot,products,endpoint,anon,preview=false}){
 if(preview)return;
 const storageKey='ht211_guest_'+token;
 let secret=null,started=false,analytics=false,favorites=new Set(),pending=[],observer=null,seen=new Map(),timers=new Map(),sentVisit=false,requesting=false,activeProduct=null,sendPending=null,starting=null,consentBusy=false;
 try{secret=localStorage.getItem(storageKey);}catch{}
 if(!/^[a-f0-9]{64}$/.test(secret||''))secret=null;
 if(!secret)secret=hexSecret();
 const root=el('section',undefined,'ht211 ht211-guest');
 const row=el('div',undefined,'ht211-row');const status=el('p','','ht211-status');status.setAttribute('role','status');
 const chat=el('section',undefined,'ht211 ht211-chat');chat.hidden=true;chat.setAttribute('aria-label','Hội thoại với Hoàn Tuyết');
 const chatHead=el('div',undefined,'ht211-row');chatHead.append(el('h3','Tư vấn cùng Hoàn Tuyết'));
 const soundButton=btn('🔊 Âm thanh',toggleSound,'secondary');
 chatHead.append(soundButton,btn('Thu gọn',()=>{chat.hidden=true;updateBadge();},'secondary'));
 const messages=el('div',undefined,'ht211-messages');messages.setAttribute('aria-live','polite');
 const typing=el('p','','ht113-typing');typing.hidden=true;typing.setAttribute('role','status');
 const chatNote=el('p','Để nhận phản hồi, hãy giữ trang này mở hoặc quay lại trên cùng trình duyệt. Không gửi thông tin nhạy cảm.','ht211-privacy');
 const productLabel=el('p','','ht211-ref');const compose=el('form',undefined,'ht211-compose');const input=el('textarea');input.rows=2;input.maxLength=1000;input.placeholder='Nhập câu hỏi cho shop…';input.setAttribute('aria-label','Nội dung tin nhắn');
 const send=el('button','Gửi');send.type='submit';compose.append(input,send);
 const chatStatus=el('p','','ht211-status');chatStatus.setAttribute('role','status');
 const clearProduct=btn('Hỏi chung',()=>{activeProduct=null;productLabel.textContent='';},'secondary');
 const jump=btn('↓ Tin mới nhất',()=>{messages.scrollTop=messages.scrollHeight;markRead();},'secondary ht112-jump');jump.hidden=true;
 chat.append(chatHead,chatNote,messages,jump,typing,productLabel,clearProduct,compose,chatStatus);chat.classList.add('ht112-chat');document.body.append(chat);
 const openButton=btn('💬 Nhắn shop',()=>openChat());const consultButton=btn('Yêu cầu tư vấn',()=>{hoSo.mo(true);});
 row.append(openButton,consultButton);root.append(row);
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
 function canRead(){return !chat.hidden&&!document.hidden&&!document.body.classList.contains('album-modal-open')&&atBottom();}
 function updateBadge(){unread=serverCount;badge.hidden=!unread;badge.textContent=unread>99?'99+':String(unread);openButton.textContent=unread?'💬 Nhắn shop ('+unread+')':'💬 Nhắn shop';floatButton.setAttribute('aria-label','Nhắn shop'+(unread?', '+unread+' tin chưa đọc':''));floating.hidden=!chat.hidden;jump.textContent=unread?'↓ '+unread+' tin mới – xem ngay':'↓ Tin mới nhất';jump.hidden=!(!chat.hidden&&!atBottom()&&unread>0);}
 function notify(list){if(document.hidden)return;lastAlert=Math.max(lastAlert,Number(getLocal(alertKey))||0);const fresh=list.filter(m=>m.sender==='staff'&&Number(m.id)>Math.max(lastAlert,serverRead));if(!fresh.length)return;const last=fresh[fresh.length-1];lastAlert=Number(last.id);putLocal(alertKey,lastAlert);toastText.textContent=String(last.body||'').slice(0,180);toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.hidden=true;},8500);if(soundOn&&isBeepUnlocked())try{playAlertBeep();}catch{} }
 function markRead(){if(!ready||!canRead()||latestStaff<=serverRead||ackBusy)return;ackBusy=true;ackTarget=latestStaff;api('read',{tin_nhan_da_doc_id:ackTarget}).then(d=>apply(d)).catch(()=>{}).finally(()=>{ackBusy=false;});}
 messages.addEventListener('scroll',()=>{updateBadge();markRead();},{passive:true});
 window.addEventListener('storage',e=>{if(e.key===alertKey)lastAlert=Math.max(lastAlert,Number(e.newValue)||0);});
 const viewport=window.visualViewport;function fitViewport(){const offset=viewport?Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop):0;chat.style.setProperty('--ht112-ban-phim',offset+'px');chat.style.setProperty('--ht112-chieu-cao',(viewport?.height||window.innerHeight)+'px');}viewport?.addEventListener('resize',fitViewport);viewport?.addEventListener('scroll',fitViewport);fitViewport();
 
 // Khong con checkbox tren giao dien chinh. Thong bao ngan, co tuy chon tat; giu lua chon phien cu.
 const privacy=el('details',undefined,'ht113-privacy');privacy.append(el('summary','Shop ghi nhận lượt xem để hỗ trợ tư vấn · Quyền riêng tư'),el('p','Shop ghi nhận trạng thái đang xem giỏ, lượt xem và phóng ảnh để hỗ trợ tư vấn. Bạn có thể tắt thống kê ảnh mà vẫn nhắn tin bình thường.'));
 const consent=btn('Tắt thống kê lượt xem',()=>void changeConsent(),'secondary');privacy.append(consent);
 const rtLabel=el('span','Đang kết nối…','ht113-realtime');root.append(privacy,rtLabel,status);
 root.append(btn('Kết thúc phiên trên thiết bị này',()=>{if(confirm('Kết thúc phiên? Bạn sẽ không xem lại được hội thoại cũ trên thiết bị này nếu chưa có tài khoản khách hàng.')){try{localStorage.removeItem(storageKey);localStorage.removeItem(alertKey);}catch{}location.reload();}},'secondary'));
 itemsRoot.before(root);
 const hoSo=taoHoSoKhach({root,luu:async h=>{await ensure();apply(await api('ho_so',{ho_so:h}));},tiepTuc:()=>openChat(null,'Shop tư vấn giúp tôi chọn sản phẩm phù hợp nhé.')});
 const ton=taoTrangThaiTon({root,itemsRoot,products,kiemTra:async masps=>{await ensure();return request('ton_kho',{masps});},hoi:(code,size)=>openChat(code,'Shop kiểm tra giúp tôi size '+size+' nhé.')});
 const controls=new Map();let lastMessageSignature='';let lastStaffId=0,staffRead=0,typingUntil=0;
 let realtime=null,rtLoading=null,rtKey=null,rtClosed=false,pollAgain=false,lastPollAt=0,typingAt=0,typingTimer=null;
 const displayTyping=()=>{const on=typingUntil>Date.now()&&!chat.hidden;typing.hidden=!on;typing.textContent=on?'Hoàn Tuyết đang nhập tin nhắn…':'';};
 function rtState(ok){rtLabel.textContent=ok?'● Nhắn tin trực tuyến':'Nhắn tin · Chế độ dự phòng 5 giây';}
 async function connectRealtime(key){if(!key||rtClosed)return;rtKey=key;if(realtime){void realtime.ketNoi(key);return;}if(rtLoading)return;rtLoading=(async()=>{try{const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');if(rtClosed)return;const client=createClient(endpoint,anon,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});realtime=taoKenhBaoTin({client,baoLai:()=>void poll(),trangThai:rtState});void realtime.ketNoi(rtKey);}catch{rtState(false);}})().finally(()=>{rtLoading=null;});}
 function viewProduct(p){chat.hidden=true;updateBadge();const cards=[...itemsRoot.querySelectorAll('article[data-ht211-masp]')];const card=cards.find(c=>c.dataset.ht211Masp===p.masp&&c.dataset.ht113Size===String(p.size||''))||cards.find(c=>c.dataset.ht211Masp===p.masp);if(card){card.scrollIntoView({behavior:'smooth',block:'center'});card.classList.add('ht113-focus');setTimeout(()=>card.classList.remove('ht113-focus'),1800);}else{status.textContent='Danh sách đang mở chưa có mẫu này. Hãy tải lại giỏ để kiểm tra mẫu mới.';root.scrollIntoView({behavior:'smooth'});if(confirm('Danh sách đang mở chưa có mẫu này. Tải lại giỏ để lấy danh sách mới?'))location.reload();}}
 function sendTyping(value){if(!started||document.hidden)return;void api('typing',{value}).catch(()=>{});}
 input.addEventListener('input',()=>{if(!input.value.trim()){clearTimeout(typingTimer);typingAt=0;sendTyping(false);return;}if(Date.now()-typingAt>=4000){typingAt=Date.now();sendTyping(true);}clearTimeout(typingTimer);typingTimer=setTimeout(()=>{typingAt=0;sendTyping(false);},4500);});
 setInterval(displayTyping,1000);
 let requestChain=Promise.resolve();
 function api(op,payload={}){const task=requestChain.then(()=>request(op,payload));requestChain=task.catch(()=>{});return task;}
 async function request(op,payload={}){
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),12000);
  try{const res=await fetch('/api/online/session',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({action:'tuong_tac_khach_v211',args:{token,secret,op,payload}}),signal:controller.signal});
  const out=await res.json().catch(()=>({}));if(!res.ok){const e=new Error(out.error||'Không kết nối được shop.');e.status=res.status;throw e;}return out.data;}finally{clearTimeout(timer);}
 }
 function remember(){try{localStorage.setItem(storageKey,secret);}catch{status.textContent='Trình duyệt không lưu phiên; hội thoại có thể mất khi tải lại.';}}
 function drawFav(){for(const [code,buttons] of controls)for(const b of buttons){const on=favorites.has(code);b.setAttribute('aria-pressed',String(on));b.textContent=on?'♥ Đã thích':'♡ Yêu thích';}}
 function drawMessages(list){const sig=JSON.stringify([list,staffRead]);if(sig===lastMessageSignature)return;const wasBottom=messages.scrollHeight-messages.scrollTop-messages.clientHeight<55;const first=!lastMessageSignature;const oldTop=messages.scrollTop;const anchor=[...messages.children].find(n=>n.dataset.mid&&n.getBoundingClientRect().bottom>messages.getBoundingClientRect().top);const anchorId=anchor?.dataset.mid;const anchorOffset=anchor?anchor.getBoundingClientRect().top-messages.getBoundingClientRect().top:0;lastMessageSignature=sig;messages.replaceChildren();if(!list.length)messages.append(el('p','Chưa có tin nhắn. Shop sẵn sàng tư vấn cho bạn.','ht211-status'));for(const m of list){const b=el('div',undefined,'ht211-msg'+(m.sender==='customer'?' mine':''));b.dataset.mid=String(m.id);if(m.the_san_pham)b.append(taoTheSanPham(m.the_san_pham,{onView:viewProduct}));else if(m.masp)b.append(el('div','Mã: '+m.masp,'ht211-ref'));b.append(el('div',m.body),el('small',(m.sender==='customer'?'Bạn':'Hoàn Tuyết')+' · '+nowLabel(m.created_at)+(m.sender==='customer'?(Number(m.id)<=staffRead?' · Shop đã đọc':' · Đã gửi'):''),'ht113-receipt'));messages.append(b);if(m.sender==='staff')lastStaffId=Math.max(lastStaffId,Number(m.id));}if(!chat.hidden){if(first||wasBottom)messages.scrollTop=messages.scrollHeight;else{const next=[...messages.children].find(n=>n.dataset.mid===anchorId);messages.scrollTop=next?messages.scrollTop+next.getBoundingClientRect().top-messages.getBoundingClientRect().top-anchorOffset:oldTop;}}}
 function apply(d){hoSo.capNhat(d.ho_so_tu_van||{});started=true;remember();analytics=!!d.analytics;consent.textContent=analytics?'Tắt thống kê lượt xem':'Bật thống kê lượt xem';staffRead=Number(d.tin_khach_da_doc_id)||0;typingUntil=Date.parse(d.shop_dang_nhap_den)||0;displayTyping();void connectRealtime(d.kenh_bao_tin);favorites=new Set(d.favorites||[]);drawFav();const list=d.messages||[];serverRead=Number(d.tin_nhan_da_doc_id)||0;serverCount=Number(d.so_tin_chua_doc)||0;drawMessages(list);latestStaff=lastStaffId;ready=true;
 if(serverCount>0)notify(list);
 updateBadge();markRead();if(analytics){enableTracking();}else stopTracking();}
 async function ensure(){if(started)return;if(starting)return starting;starting=(async()=>{apply(await api('start',{dang_xem:!document.hidden}));lastPollAt=Date.now();})().finally(()=>{starting=null;});return starting;}
 async function openChat(code=undefined,prefill=''){if(document.body.classList.contains('album-modal-open'))document.getElementById('album-image-close')?.click();const wasClosed=chat.hidden;chat.hidden=false;toast.hidden=true;updateBadge();if(wasClosed)requestAnimationFrame(()=>{messages.scrollTop=messages.scrollHeight;markRead();});if(code!==undefined){activeProduct=code;productLabel.textContent=code?'Đang hỏi sản phẩm: '+code:'';}if(prefill&&!input.value)input.value=prefill;chatStatus.textContent='Đang kết nối…';try{await ensure();await poll();chatStatus.textContent='';markRead();}catch(e){chatStatus.textContent=e.message;}}
 async function poll(){if(!started||document.hidden)return;if(requesting){pollAgain=true;return;}requesting=true;lastPollAt=Date.now();try{const d=await api('read',{dang_xem:true});apply(d);chatStatus.textContent='';}catch(e){chatStatus.textContent=e.message;if(e.status===403){started=false;stopTracking();realtime?.dong();realtime=null;rtState(false);}}finally{requesting=false;if(pollAgain){pollAgain=false;setTimeout(()=>void poll(),350);}}}
 compose.addEventListener('submit',async e=>{e.preventDefault();const body=input.value.trim();if(!body||send.disabled)return;send.disabled=true;chatStatus.textContent='Đang gửi…';try{await ensure();if(!sendPending||sendPending.body!==body||sendPending.masp!==activeProduct)sendPending={body,masp:activeProduct,client_id:crypto.randomUUID()};clearTimeout(typingTimer);typingAt=0;await api('send',sendPending);sendPending=null;if(input.value.trim()===body)input.value='';chatStatus.textContent='Đã gửi cho shop.';await poll();messages.scrollTop=messages.scrollHeight;markRead();}catch(e){chatStatus.textContent=e.message+' — có thể bấm gửi lại.';}finally{send.disabled=false;}});
 let cardIndex=0;for(const card of itemsRoot.querySelectorAll('article[data-ht211-masp]')){const code=card.dataset.ht211Masp;card.dataset.ht113Size=String(products?.[cardIndex++]?.size||'');const a=el('div',undefined,'ht211-card-actions');const favorite=btn('♡ Yêu thích',async()=>{favorite.disabled=true;try{await ensure();const value=!favorites.has(code);await api('favorite',{masp:code,value});if(value)favorites.add(code);else favorites.delete(code);drawFav();status.textContent='';}catch(e){status.textContent=e.message;}finally{favorite.disabled=false;}},'secondary');favorite.setAttribute('aria-pressed','false');if(!controls.has(code))controls.set(code,[]);controls.get(code).push(favorite);a.append(favorite,btn('Hỏi mẫu này',()=>openChat(code)));card.append(a);const image=card.querySelector('img');image?.addEventListener('click',()=>queue('zoom',code));}
 function queue(kind,masp=''){if(!analytics||document.hidden||!started)return;const key=kind+'|'+masp;const t=Date.now();if(t-(seen.get(key)||0)<5000)return;seen.set(key,t);if(pending.length<100)pending.push({id:crypto.randomUUID(),kind,masp});if(pending.length>=20)void flush();}
 let flushing=false;
 async function flush(){if(!analytics||!started||flushing||!pending.length)return;flushing=true;const batch=pending.slice(0,20);try{await api('events',{items:batch});const sent=new Set(batch.map(x=>x.id));pending=pending.filter(x=>!sent.has(x.id));}catch(e){if(e.status===403||e.status===429){pending=[];if(e.status===403)stopTracking();}}finally{flushing=false;}}
 function stopTracking(){observer?.disconnect();observer=null;for(const t of timers.values())clearTimeout(t);timers.clear();pending=[];}
 function enableTracking(){if(!analytics||observer||document.hidden)return;if(!sentVisit){sentVisit=true;queue('visit');}if(!('IntersectionObserver' in window))return;observer=new IntersectionObserver(entries=>{for(const entry of entries){const target=entry.target;clearTimeout(timers.get(target));timers.delete(target);if(entry.isIntersecting&&entry.intersectionRatio>=.5&&!document.hidden){const t=setTimeout(()=>{timers.delete(target);if(target.complete&&target.naturalWidth>0&&target.getClientRects().length&&!document.body.classList.contains('album-modal-open'))queue('view',target.closest('article').dataset.ht211Masp);},2000);timers.set(target,t);}}},{threshold:[0,.5,1]});for(const img of itemsRoot.querySelectorAll('article[data-ht211-masp] img'))observer.observe(img);}
 async function changeConsent(){if(consentBusy)return;consentBusy=true;consent.disabled=true;try{await ensure();const want=!analytics;const d=await api('consent',{value:want});apply(d);if(!want){sentVisit=false;seen.clear();}status.textContent=want?'Đã bật thống kê tương tác.':'Đã tắt và xóa dữ liệu xem ảnh của phiên này.';}catch(e){status.textContent=e.message;}finally{consent.disabled=false;consentBusy=false;}}
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(typingTimer);typingAt=0;void flush();observer?.disconnect();observer=null;for(const t of timers.values())clearTimeout(t);timers.clear();}else{if(!started){ensure().then(()=>ton.tai()).catch(e=>{status.textContent=e.message;});return;}if(analytics)enableTracking();void poll();markRead();}});
 setInterval(()=>{if(!document.hidden&&started&&Date.now()-lastPollAt>=(realtime?.healthy?10000:4500))void poll();},1000);setInterval(()=>{if(!document.hidden)void flush();},5000);
 window.addEventListener('pagehide',()=>{rtClosed=true;realtime?.dong();realtime=null;});window.addEventListener('pageshow',()=>{rtClosed=false;if(started){void connectRealtime(rtKey);void poll();}});window.addEventListener('focus',()=>{if(started)void poll();});
 // Tao phien khi vao gio, ke ca chua bam chat, de hien dien va luot xem hoat dong.
 if(!document.hidden)ensure().then(()=>ton.tai()).catch(e=>{status.textContent=e.message;rtState(false);});
}
