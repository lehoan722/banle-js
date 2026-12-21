const el=(t,text='',cls='')=>{const x=document.createElement(t);x.textContent=text;x.className=cls;return x;};
function btn(text,fn,cls=''){const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;}
export async function nenAnh18(file){
 if(!file||file.size>18*1024*1024||!/^image\/(?:jpeg|png|webp|heic|heif)$/i.test(file.type))throw Error('Chọn ảnh JPG, PNG, WebP hoặc HEIC tối đa 18 MB.');
 const url=URL.createObjectURL(file);
 try{
  const im=new Image();im.src=url;await im.decode();
  if(Math.min(im.naturalWidth,im.naturalHeight)<60||im.naturalWidth*im.naturalHeight>50000000)throw Error('Kích thước ảnh không phù hợp.');
  // Giữ tỷ lệ ảnh gốc như Tìm ảnh V2; không thêm viền trắng làm sai vector.
  const r=Math.min(1,1280/Math.max(im.naturalWidth,im.naturalHeight));
  const w=Math.round(im.naturalWidth*r),h=Math.round(im.naturalHeight*r);
  if(Math.min(w,h)<60)throw Error('Ảnh quá hẹp, hãy cắt ảnh lại.');
  const c=el('canvas');c.width=w;c.height=h;const cx=c.getContext('2d');
  cx.fillStyle='white';cx.fillRect(0,0,w,h);cx.drawImage(im,0,0,w,h);
  for(const q of [.82,.7,.58]){const src=c.toDataURL('image/jpeg',q);if(src.length<850000)return src;}
  throw Error('Ảnh quá lớn.');
 }finally{URL.revokeObjectURL(url);}
}
export function moAnh({request}){
 if(document.getElementById('ht-anh18'))return;
 const d=el('dialog','','ht18-photo');d.id='ht-anh18';
 const head=el('div','','ht18-photo-head'),title=el('strong','Gửi ảnh cho shop'),close=btn('×',()=>d.close(),'secondary');close.setAttribute('aria-label','Đóng');head.append(title,close);
 const note=el('p','Chọn một ảnh thời trang. Ảnh lưu riêng trong hội thoại 7 ngày. Nếu đã cho phép AI, ảnh có thể được phân tích bởi AI Hoàn Tuyết và Gemini.','ht18-photo-note');
 const choices=el('div','','ht18-photo-choices'),preview=el('img');preview.alt='Ảnh đang chọn';preview.hidden=true;
 const actions=el('div','','ht18-photo-actions'),notice=el('p','','ht18-photo-note');notice.setAttribute('role','status');
 let current=null,seq=0,busy=false;
 const reset=()=>{seq++;current=null;preview.hidden=true;preview.removeAttribute('src');choices.hidden=false;actions.hidden=true;title.textContent='Gửi ảnh cho shop';notice.textContent='';};
 for(const [camera,label] of [[true,'📷  Chụp ảnh'],[false,'▧  Thư viện ảnh']]){
  const f=el('input');f.type='file';f.accept='image/jpeg,image/png,image/webp,image/heic,image/heif';f.hidden=true;if(camera)f.setAttribute('capture','environment');
  f.onchange=async()=>{const file=f.files?.[0];f.value='';if(!file)return;const id=++seq;notice.textContent='Đang chuẩn bị ảnh…';try{const src=await nenAnh18(file);if(id!==seq||!d.open)return;current={id:crypto.randomUUID(),src};preview.src=src;preview.hidden=false;choices.hidden=true;actions.hidden=false;title.textContent='Xem trước ảnh';notice.textContent='';}catch(e){if(id===seq)notice.textContent=e.message||'Không đọc được ảnh. Thử JPG hoặc PNG.';}};
  choices.append(f,btn(label,()=>f.click(),'secondary'));
 }
 actions.append(btn('Chọn lại',reset,'secondary'),btn('Gửi ảnh',()=>{if(!current||busy)return;busy=true;const item=current;d.close();void request('gui_anh_v17',{client_id:item.id,anh:{dong_y:true,jpeg:item.src.split(',')[1]}}).catch(()=>{});}));
 d.append(head,choices,preview,actions,note,notice);reset();document.body.append(d);d.addEventListener('close',()=>{seq++;current=null;d.remove();});d.showModal();
}
