const el=(t,s='')=>{const n=document.createElement(t);n.textContent=s;return n};
export function phongAnh(src,ma){
 const d=el('dialog'),img=el('img'),close=el('button','Đóng ×'),cap=el('div',ma+' · Chạm ảnh để đóng');
 d.style.cssText='border:0;background:#0b131f;color:white;padding:0;width:100vw;height:100dvh;max-width:none;max-height:none;overflow:hidden;touch-action:none';
 close.style.cssText='position:absolute;right:10px;top:max(12px,env(safe-area-inset-top));border-radius:24px;border:0;padding:12px 17px;font:bold 16px system-ui';
 cap.style.cssText='position:absolute;bottom:3%;width:100%;text-align:center;font:14px system-ui;pointer-events:none;text-shadow:0 1px 4px black';
 img.style.cssText='width:100%;height:100%;object-fit:contain;touch-action:none;user-select:none;cursor:zoom-out';
 img.alt=ma;img.draggable=false;img.src=src;
 d.append(img,cap,close);document.body.append(d);d.onclose=()=>d.remove();close.onclick=()=>d.close();d.showModal();
 const points=new Map();let z=1,x=0,y=0,tap,start;
 const state=()=>{const [a,b=a]=points.values();return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,w:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),z,dx:x,dy:y}};
 img.onpointerdown=e=>{img.setPointerCapture(e.pointerId);points.set(e.pointerId,e);tap=points.size===1;start=state()};
 img.onpointermove=e=>{
  if(!points.has(e.pointerId))return;
  points.set(e.pointerId,e);const p=state(),dx=p.x-start.x,dy=p.y-start.y;
  if(Math.hypot(dx,dy)>6)tap=false;
  z=Math.min(6,Math.max(1,start.z*p.w/start.w));
  const clamp=(v,l)=>Math.min(l,Math.max(-l,v));
  x=clamp(start.dx+dx+(start.x-innerWidth/2-start.dx)*(1-z/start.z),innerWidth*(z-1)/2);
  y=clamp(start.dy+dy+(start.y-innerHeight/2-start.dy)*(1-z/start.z),innerHeight*(z-1)/2);
  img.style.transform='translate('+x+'px,'+y+'px) scale('+z+')';
 };
 img.onpointerup=img.onpointercancel=e=>{points.delete(e.pointerId);if(points.size)start=state();else if(tap&&e.type==='pointerup')d.close()};
}
export function anhKhach(m,b,load){
 if(m.sender!=='customer'||!String(m.body).startsWith('[Ảnh mẫu]'))return;
 const btn=el('button','Xem ảnh khách gửi');btn.type='button';
 btn.onclick=async()=>{btn.disabled=true;try{const a=await load();if(btn.isConnected)phongAnh('data:image/jpeg;base64,'+a.jpeg,'Ảnh mẫu')}catch(e){btn.textContent=e.message||'Thử lại'}finally{btn.disabled=false}};
 b.append(btn);
}
export function theGon(p,ask){
 const a=el('article'),img=el('img'),price=el('div'),btn=el('button','Hỏi mẫu này');
 img.src='https://rddjrmbyftlcvrgzlyby.supabase.co/storage/v1/object/public/anhsanpham/'+encodeURIComponent(p.masp)+'.JPG';
 img.alt=p.masp;img.loading='lazy';img.tabIndex=0;img.onclick=()=>phongAnh(img.src,p.masp);img.onkeydown=e=>{if(e.key==='Enter')img.click()};
 const n=p.gia_sau_km??p.gia_bao,fmt=x=>Number(x).toLocaleString('vi-VN')+' đ';
 if(n!=null&&Number(p.gia_bao)>Number(n))price.append(el('del',fmt(p.gia_bao)+' '));
 price.append(el('strong',n!=null?fmt(n):'Hỏi giá'));btn.type='button';btn.onclick=ask;
 a.append(img,el('b',p.masp),price,btn);return a;
}
