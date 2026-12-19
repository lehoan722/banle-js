function el(t,text='',css=''){const x=document.createElement(t);x.textContent=text;x.style.cssText=css;return x;}
function btn(text,fn,secondary=false){
 const b=el('button',text,'border:0;border-radius:10px;padding:11px 14px;font:600 15px system-ui;cursor:pointer;background:'+(secondary?'#e8eff7;color:#18364e':'#116750;color:white'));
 b.type='button';b.onclick=fn;return b;
}
export function moAnh({request,hoi}){
 if(document.getElementById('ht-anh16'))return;
 const d=el('dialog','','width:min(600px,94vw);max-height:89dvh;overflow:auto;padding:16px;box-sizing:border-box;border:0;border-radius:18px;color:#173752;font:16px/1.5 system-ui');d.id='ht-anh16';
 const title=el('div','','display:flex;align-items:center;justify-content:space-between;gap:8px');
 title.append(el('strong','Tìm mẫu giống ảnh','font-size:21px'),btn('Đóng',()=>d.close(),true));
 const note=el('p','Chọn đúng một ảnh rõ của quần áo, giày dép hoặc phụ kiện. Cắt bỏ mặt người, giấy tờ và thông tin riêng. Lần đầu, SigLIP cần tải mô hình lớn về máy. Nên dùng Wi-Fi.','font-size:14px');
 const line=el('div','','display:flex;flex-wrap:wrap;gap:8px'),preview=el('img','','display:block;max-width:100%;max-height:190px;margin:10px auto;border-radius:12px');
 const notice=el('p','','font-size:15px;color:#205e70');notice.setAttribute('role','status');
 const grid=el('div','','display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px');
 const agree=el('input');agree.type='checkbox';agree.style.cssText='height:18px;width:18px;vertical-align:middle';
 const label=el('label','','display:block;font-size:14px;margin:12px 0');label.append(agree,' Tôi đồng ý gửi bản ảnh thu nhỏ đã qua lọc sơ bộ cho shop và Gemini (Google) để kiểm tra và tìm mẫu. Shop không lưu ảnh vào giỏ hay lịch sử chat.');
 const go=btn('Kiểm tra và tìm mẫu',search);
 let current=null,worker=null,timer,busy=false,seq=0;
 function update(){go.disabled=busy||!current||!agree.checked;go.style.opacity=go.disabled?'.5':'1';for(const b of line.querySelectorAll('button'))b.disabled=busy;agree.disabled=busy;}
 function clear(){seq++;current=null;preview.removeAttribute('src');preview.style.display='none';grid.replaceChildren();agree.checked=false;notice.textContent='';update();}
 const pick=camera=>{
  const f=el('input');f.type='file';f.accept='image/jpeg,image/png,image/webp';if(camera)f.setAttribute('capture','environment');f.hidden=true;
  f.onchange=async()=>{
   const file=f.files[0];f.value='';if(!file||busy)return;
   clear();const ticket=seq;
   if(file.size>12*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type)){notice.textContent='Chọn ảnh JPG, PNG hoặc WebP tối đa 12 MB.';return;}
   const url=URL.createObjectURL(file);
   try{
    const im=new Image();im.src=url;await im.decode();if(ticket!==seq)return;
    const scale=Math.min(1,720/Math.max(im.width,im.height)),c=el('canvas');
    c.width=Math.round(im.width*scale);c.height=Math.round(im.height*scale);
    if(Math.min(c.width,c.height)<60||im.width*im.height>50000000)throw Error();
    const cx=c.getContext('2d');cx.fillStyle='white';cx.fillRect(0,0,c.width,c.height);cx.drawImage(im,0,0,c.width,c.height);
    const thumb=c.toDataURL('image/jpeg',.81);if(thumb.length>850000)throw Error();
    preview.src=thumb;preview.alt='Ảnh tham khảo đang chọn';preview.style.display='block';
    current={c,jpeg:thumb.split(',')[1]};update();
   }catch{if(ticket===seq)notice.textContent='Ảnh không đọc được hoặc kích thước không phù hợp. Hãy chọn ảnh khác.';}finally{URL.revokeObjectURL(url);}
  };
  line.append(f,btn(camera?'Chụp ảnh':'Chọn từ máy',()=>f.click(),true));
 };
 pick(true);pick(false);line.append(btn('Bỏ ảnh',clear,true));agree.onchange=update;
 function scan(c){
  return new Promise((resolve,reject)=>{
   const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data,rgb=new Uint8ClampedArray(c.width*c.height*3);
   for(let i=0,j=0;i<data.length;i+=4){rgb[j++]=data[i];rgb[j++]=data[i+1];rgb[j++]=data[i+2];}
   worker=new Worker(new URL('./online_siglip_v16.js?v=16',import.meta.url),{type:'module'});
   timer=setTimeout(()=>reject(Error()),180000);
   worker.onerror=()=>reject(Error());
   worker.onmessage=({data:x})=>{if(x.progress)notice.textContent=x.progress;else if(x.failed)reject(Error());else resolve(x.vector);};
   worker.postMessage({rgb,w:c.width,h:c.height},[rgb.buffer]);
  });
 }
 function end(){worker?.terminate();worker=null;clearTimeout(timer);}
 async function search(){
  if(go.disabled)return;busy=true;update();grid.replaceChildren();let sent=false;
  try{
   notice.textContent='Đang kiểm tra trên thiết bị bằng SigLIP. Vui lòng giữ trang mở…';
   const vector=await scan(current.c);end();if(!d.open)return;
   if(!vector){notice.textContent='Chưa nhận ra món thời trang phù hợp. Ảnh chưa được gửi. Vui lòng chụp riêng sản phẩm.';return;}
   notice.textContent='Gemini đang kiểm tra ảnh. Search Hub sẽ đối chiếu với hàng ở cửa hàng…';sent=true;
   const result=await request('anh_v16',{dong_y:true,vector,jpeg:current.jpeg});
   if(!d.open)return;
   notice.textContent='Gemini + SigLIP · '+result.nhom+' · '+(result.mau.length?'Mẫu gần giống, chưa lọc theo size của bạn. Shop sẽ xác nhận giá và size.':'Chưa tìm được mẫu còn hàng phù hợp.');
   for(const p of result.mau){
    const a=el('article','','padding:9px;border-radius:12px;background:#f0f5f8;overflow-wrap:anywhere;font-size:14px');
    const photo=el('img','','width:100%;aspect-ratio:3/4;object-fit:contain;background:white;border-radius:8px');photo.alt=p.ten;photo.src='https://rddjrmbyftlcvrgzlyby.supabase.co/storage/v1/object/public/anhsanpham/'+encodeURIComponent(p.masp)+'.JPG';
    a.append(photo,el('strong',p.masp),el('div',p.gia.toLocaleString('vi-VN')+' đ'),el('div',p.sizes.length?'Size kho '+p.sizes.join(', '):'Hỏi shop về size'),btn('Hỏi mẫu này',()=>{d.close();hoi(p.masp);}));grid.append(a);
   }
   notice.scrollIntoView({block:'nearest'});
  }catch(e){notice.textContent=sent?e.message:'Máy chưa chạy được SigLIP. Ảnh chưa gửi. Hãy kiểm tra mạng hoặc nhắn mô tả cho shop.';}
  finally{end();busy=false;update();}
 }
 d.append(title,note,line,preview,label,go,notice,grid);clear();document.body.append(d);d.onclose=()=>{end();clear();d.remove();};d.showModal();
}
