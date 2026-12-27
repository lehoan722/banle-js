import {el,anhNhom,anhCaiDat} from './online_smartshop_giao_dien_v12.js?v=121';
const button=(t,f,cls='')=>{const b=el('button',t,cls);b.type='button';b.onclick=f;return b;};
const field=(name,input)=>{const x=el('label',name);x.append(input);return x;};
export async function moCaiDatSmartShop({api}){
 const call=(op,payload={})=>api('tuong_tac_nhan_vien_v211',{op,payload});
 let d=await call('ss_admin_get'),cfg=structuredClone(d.config),dirty=false,busy=false;
 const dialog=el('dialog','','ht-ss12-admin'),head=el('header'),status=el('p');status.setAttribute('role','status');const main=el('div'),foot=el('footer');
 const close=()=>{if(!busy&&(!dirty||confirm('Thoát và bỏ các thay đổi chưa công bố?')))dialog.close();};head.append(el('h2','Cài đặt SmartShop'),button('Đóng',close));
 dialog.append(head,status,main,foot);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 async function work(fn){if(busy)return;busy=true;dialog.setAttribute('aria-busy','true');status.textContent='Đang xử lý…';try{await fn();}catch(e){status.textContent=e.message;}finally{busy=false;dialog.setAttribute('aria-busy','false');}}
 async function upload(file){if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>15000000)throw Error('Chọn ảnh JPG, PNG hoặc WebP dưới 15 MB');
  const im=await createImageBitmap(file),factor=Math.min(1,960/im.width,640/im.height),canvas=el('canvas');canvas.width=Math.max(1,Math.round(im.width*factor));canvas.height=Math.max(1,Math.round(im.height*factor));canvas.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height);im.close();
  let data=canvas.toDataURL('image/webp',.78);if(data.length>300000)data=canvas.toDataURL('image/webp',.55);if(!data.startsWith('data:image/webp;base64,')||data.length>300000)throw Error('Không nén được ảnh. Hãy chọn ảnh nhỏ hơn.');
  const r=await call('ss_admin_image',{anh:data.split(',')[1]});return r.key;
 }
 function paint(){
  main.replaceChildren();foot.replaceChildren();const brand=el('section');brand.append(el('h3','HOÀNTUYẾT · SINCE 2004 – giao diện'));
  for(const [k,t] of [['sale_label','Tên nút giảm giá'],['zalo_cs1','Zalo CS1'],['zalo_cs2','Zalo CS2'],['facebook','Link Facebook']]){
   const i=el('input');i.value=cfg[k]||'';i.maxLength=k==='facebook'?300:k.startsWith('zalo')?11:60;i.oninput=()=>{cfg[k]=i.value;dirty=true;};brand.append(field(t,i));
  }
  const theme=el('select');for(const [v,t] of [['navy','Xanh đen – vàng champagne'],['dark','Đen – vàng ánh kim'],['light','Sáng']])theme.append(new Option(t,v));theme.value=cfg.theme;theme.onchange=()=>{cfg.theme=theme.value;dirty=true;};brand.append(field('Màu giao diện',theme));
  for(const [k,t] of [['sparkle','Ánh kim logo/thẻ'],['sale_effect','Nút giảm giá nổi bật'],['thumb','Ảnh sản phẩm thu nhỏ qua Supabase Image Transform (chỉ bật nếu dịch vụ đã được cấp và chấp nhận phí)']]){
   const i=el('input');i.type='checkbox';i.checked=!!cfg[k];i.onchange=()=>{cfg[k]=i.checked;dirty=true;};brand.append(field(t,i));
  }
  const bg=el('img');bg.style.cssText='width:100%;max-height:150px;object-fit:cover;border-radius:8px';bg.hidden=!cfg.background;if(cfg.background)bg.src=anhCaiDat(cfg.background);
  const file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';file.onchange=()=>work(async()=>{cfg.background=await upload(file.files[0]);dirty=true;paint();status.textContent='Ảnh nền đã tải lên, chưa công bố.';});
  brand.append(bg,field('Ảnh nền tùy chọn',file),button('Bỏ ảnh nền',()=>{cfg.background='';dirty=true;paint();}));main.append(brand,el('h3','Ảnh đại diện từ danh mục Tìm kiếm nhanh V2'));
  function tile(g,i,wrap){const key=i?'nho:'+i.code:'lon:'+g.id,art=el('article'),im=el('img');im.src=anhNhom(g,i,cfg);im.alt=i?.name||g.name;im.loading='lazy';const f=el('input');f.type='file';f.accept=file.accept;f.onchange=()=>work(async()=>{cfg.anh[key]=await upload(f.files[0]);dirty=true;im.src=anhNhom(g,i,cfg);f.value='';status.textContent='Ảnh đã tải lên, bấm Công bố để khách thấy.';});art.append(im,el('b',i?.name||g.name),f,button('Dùng ảnh mặc định',()=>{delete cfg.anh[key];dirty=true;im.src=anhNhom(g,i,cfg);}));wrap.append(art);}
  const groups=el('div','','ht-ss12-admin-group');for(const g of d.groups)tile(g,null,groups);main.append(groups);
  for(const g of d.groups){const details=el('details'),grid=el('div','','ht-ss12-admin-group');details.append(el('summary',g.name+' · nhóm nhỏ'));for(const i of g.items)tile(g,i,grid);details.append(grid);main.append(details);}
  const limit=el('details');limit.open=true;limit.append(el('summary','Mua sắm không giới hạn'));
  for(const [k,t,options,dk] of [['page_size_v16','Mẫu mỗi lần tải',[10,20,30,40],40],['recent_limit_v16','Mẫu gần đây trong bộ nhớ',[40,80,120,160,200],200]]){
   const i=el('select');for(const n of options)i.append(new Option(String(n),String(n)));i.value=String(cfg[k]??dk);i.onchange=()=>{cfg[k]=Number(i.value);dirty=true;};limit.append(field(t,i));
  }
  const auto=el('input');auto.type='checkbox';auto.checked=cfg.auto_more_v16!==false;auto.onchange=()=>{cfg.auto_more_v16=auto.checked;dirty=true;};limit.append(field('Tự tải tiếp khi cuộn',auto),el('p','Không giới hạn số mẫu tự mua sắm. Nhóm tương đương và ưu tiên dùng cấu hình V2. Yêu thích tối đa 50; giá và tồn luôn kiểm tra khi mua. Hạn mức tư vấn AI vẫn giữ riêng.'));main.append(limit);

  const history=el('details');history.append(el('summary','Lịch sử công bố (30 phiên bản gần nhất)'));for(const h of d.history||[]){const b=button('Khôi phục phiên bản '+h.id+' · '+new Date(h.cap_luc).toLocaleString('vi-VN'),()=>{if(confirm('Công bố lại cấu hình phiên bản '+h.id+'?'))void work(async()=>{await call('ss_admin_restore',{version:d.version,restore:h.id});d=await call('ss_admin_get');cfg=structuredClone(d.config);dirty=false;paint();status.textContent='Đã khôi phục, khách nhận cấu hình sau khi tải lại.';});});history.append(b);}main.append(history);
  foot.append(button('Công bố',()=>work(async()=>{await call('ss_admin_save',{version:d.version,config:cfg});d=await call('ss_admin_get');cfg=structuredClone(d.config);dirty=false;paint();status.textContent='Đã công bố cấu hình mới.';}),'primary'),button('Tải lại',()=>{if(!dirty||confirm('Bỏ thay đổi chưa công bố?'))void work(async()=>{d=await call('ss_admin_get');cfg=structuredClone(d.config);dirty=false;paint();status.textContent='Đã tải lại.';});}),button('Đóng',close));
 }
 paint();dialog.showModal();
}
