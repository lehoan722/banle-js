const el=(t,s='')=>{const n=document.createElement(t);n.textContent=s;return n};
let lanDong=0,viewer=null;
const clamp=(v,l)=>Math.min(l,Math.max(-l,v));
export function zoomTaiDiem181({z,x,y},next,px,py,w,h,dx=0,dy=0){
 const scale=Math.min(6,Math.max(1,next)),ratio=scale/z;
 return {z:scale,x:clamp(x+dx+(px-x)*(1-ratio),w*(scale-1)/2),y:clamp(y+dy+(py-y)*(1-ratio),h*(scale-1)/2)};
}

export function phongAnh(src,ma){
 if(viewer||performance.now()-lanDong<280)return;
 const d=el('dialog'),img=el('img'),close=el('button','Đóng ×'),cap=el('div',ma+' · Lăn chuột / chụm ngón để phóng to');viewer=d;
 d.style.cssText='position:fixed;inset:0;margin:0;border:0;background:#0b131f;color:white;padding:0;width:100vw;height:100dvh;max-width:none;max-height:none;overflow:hidden;touch-action:none';
 close.style.cssText='position:absolute;right:10px;top:max(12px,env(safe-area-inset-top));border-radius:24px;border:0;padding:12px 17px;font:bold 16px system-ui';
 cap.style.cssText='position:absolute;bottom:3%;width:100%;text-align:center;font:14px system-ui;pointer-events:none;text-shadow:0 1px 4px black';
 img.style.cssText='width:100%;height:100%;object-fit:contain;touch-action:none;user-select:none;cursor:zoom-in';img.alt=ma;img.draggable=false;img.src=src;
 d.append(img,cap,close);document.body.append(d);d.onclose=()=>{lanDong=performance.now();viewer=null;d.remove();};
 close.onclick=e=>{e.stopPropagation();d.close();};d.showModal();
 const points=new Map();let z=1,x=0,y=0,tap=false,start,gesture=false;
 const geometry=()=>{const w=d.clientWidth,h=d.clientHeight;const fit=img.naturalWidth&&img.naturalHeight?Math.min(w/img.naturalWidth,h/img.naturalHeight):1;return {w:img.naturalWidth?img.naturalWidth*fit:w,h:img.naturalHeight?img.naturalHeight*fit:h,cx:w/2,cy:h/2};};
 const paint=()=>{img.style.transform='translate('+x+'px,'+y+'px) scale('+z+')';img.style.cursor=z>1?'grab':'zoom-in';cap.textContent=ma+' · '+Math.round(z*100)+'% · '+(z>1?'Kéo để xem, lăn để thu nhỏ':'Lăn chuột / chụm ngón để phóng to');};
 d.addEventListener('wheel',e=>{
  e.preventDefault();if(!d.open||points.size)return;tap=false;gesture=true;
  const g=geometry(),r=d.getBoundingClientRect(),delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?g.h:1);
  const next=z*Math.exp(-Math.max(-500,Math.min(500,delta))*0.002);
  ({z,x,y}=zoomTaiDiem181({z,x,y},next,e.clientX-r.left-g.cx,e.clientY-r.top-g.cy,g.w,g.h));paint();
 },{passive:false});

 const state=()=>{const [a,b=a]=points.values();return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,w:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),z,dx:x,dy:y}};
 img.onpointerdown=e=>{img.setPointerCapture(e.pointerId);points.set(e.pointerId,e);if(points.size===1){tap=true;gesture=false;}else{tap=false;gesture=true;}start=state();};
 img.onpointermove=e=>{
  if(!points.has(e.pointerId))return;points.set(e.pointerId,e);const p=state(),dx=p.x-start.x,dy=p.y-start.y;
  if(points.size===1&&tap&&Math.hypot(dx,dy)<=8)return;
  if(Math.hypot(dx,dy)>8||points.size>1){tap=false;gesture=true;}
  const next=points.size>1?start.z*p.w/start.w:start.z,g=geometry(),r=d.getBoundingClientRect();
  ({z,x,y}=zoomTaiDiem181({z:start.z,x:start.dx,y:start.dy},next,start.x-r.left-g.cx,start.y-r.top-g.cy,g.w,g.h,dx,dy));paint();
 };
 img.onpointerup=e=>{points.delete(e.pointerId);if(points.size)start=state();else if(tap&&!gesture&&(e.pointerType!=='mouse'||z===1)){
  // Giu dialog toi khi click tong hop da den, khong de click xuyen xuong the anh.
  e.stopPropagation();setTimeout(()=>{if(d.open&&tap&&!points.size)d.close();},260);
 }};
 img.onpointercancel=e=>{points.delete(e.pointerId);tap=false;gesture=true;if(points.size)start=state();};
 img.onclick=e=>{e.preventDefault();e.stopPropagation();if(tap&&!gesture&&!points.size&&z===1)d.close();};
}
const productUrl=ma=>'https://rddjrmbyftlcvrgzlyby.supabase.co/storage/v1/object/public/anhsanpham/'+encodeURIComponent(ma)+'.JPG';
export function anhThamChieu(m,b){
 if(m.sender!=='customer'||!m.masp||m.the_san_pham||!m.body)return;
 const wrap=el('div');wrap.className='ht18-quote';wrap.style.cssText='display:flex;align-items:center;gap:8px;padding:5px 0;margin-bottom:5px;border-bottom:1px solid #c7d5e2';
 const img=el('img'),label=el('div',m.masp),size=String(m.body).match(/(?:size|sai|sz)\s+([\w-]+)/i)?.[1];
 img.src=productUrl(m.masp);img.alt=m.masp;img.loading='lazy';img.style.cssText='width:76px;height:70px;border-radius:5px;object-fit:contain;cursor:zoom-in';img.onclick=()=>phongAnh(img.src,m.masp);img.onerror=()=>img.remove();
 if(size)label.append(el('small','Size '+size));wrap.append(img,label);b.append(wrap);
}
export function anhKhach(m,b,load){
 if(m.sender!=='customer'||!String(m.body).startsWith('[Ảnh mẫu]'))return;
 const wrap=el('div');wrap.style.cssText='margin:5px 0;max-width:260px';const img=el('img');img.alt='Ảnh mẫu khách gửi';img.style.cssText='width:100%;max-height:260px;object-fit:contain;border-radius:8px;cursor:zoom-in';img.hidden=true;
 const btn=el('button','Đang tải ảnh…');btn.type='button';let busy=false,ready=false;
 const show=src=>{img.src=src;img.hidden=false;btn.hidden=true;ready=true;img.onclick=()=>phongAnh(src,'Ảnh mẫu');};
 if(m.localImage){show(m.localImage);wrap.append(img);b.append(wrap);return;}
 async function fetchOnce(){if(busy||ready||!wrap.isConnected)return;busy=true;try{const a=await load();if(wrap.isConnected&&a?.jpeg)show('data:image/jpeg;base64,'+a.jpeg);else throw Error('Ảnh không còn');}catch(e){btn.textContent=e.status===403?'Ảnh hết hạn hoặc không còn quyền xem.':'Tải lại ảnh';}finally{busy=false;}}
 btn.onclick=fetchOnce;wrap.append(btn,img);b.append(wrap);
 if(Date.now()-Date.parse(m.created_at)>7*86400000){btn.disabled=true;btn.textContent='Ảnh đã hết hạn';return;}
 if('IntersectionObserver'in window){const io=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){io.disconnect();void fetchOnce();}});io.observe(wrap);setTimeout(()=>io.disconnect(),120000);}else setTimeout(()=>void fetchOnce(),0);
}
export function theGon(p,ask){
 const a=el('article'),img=el('img'),price=el('div'),btn=el('button','Hỏi mẫu này');
 img.src=productUrl(p.masp);img.alt=p.masp;img.loading='lazy';img.tabIndex=0;img.onclick=()=>phongAnh(img.src,p.masp);img.onkeydown=e=>{if(e.key==='Enter')img.click()};
 const n=p.gia_sau_km??p.gia_bao,fmt=x=>Number(x).toLocaleString('vi-VN')+' đ';
 if(n!=null&&Number(p.gia_bao)>Number(n))price.append(el('del',fmt(p.gia_bao)+' '));
 price.append(el('strong',n!=null?fmt(n):'Hỏi giá'));btn.type='button';btn.onclick=ask;
 a.append(img,el('b',p.masp),price,btn);return a;
}
