// Dialog quản trị. Chỉ dùng textContent cho nội dung do khách cung cấp.
const el=(tag,t='')=>{const e=document.createElement(tag);e.textContent=t;return e;};
const button=(t,f)=>{const b=el('button',t);b.type='button';b.onclick=f;return b;};
export async function moHocTu(api){
 if(document.getElementById('hoc-tu16'))return;
 const d=el('dialog');d.id='hoc-tu16';d.className='ht-online-cai-dat';d.style.cssText='width:min(780px,94vw);max-height:88dvh;overflow:auto;box-sizing:border-box;padding:16px;color:#18364e';
 const header=el('div'),status=el('p'),list=el('div'),foot=el('div');
 status.setAttribute('role','status');
 let duyet=false,trang=0,busy=false;
 const cho=button('Chờ duyệt',()=>load(false,0)),da=button('Đã học',()=>load(true,0));
 header.style.cssText='display:flex;gap:8px;flex-wrap:wrap;align-items:center';
 header.append(el('h2','Học từ mới · V1.6'),cho,da,button('Đóng',()=>d.close()));
 d.append(header,el('p','Chỉ duyệt cụm từ dùng chung. Bỏ qua tên người, địa chỉ và thông tin riêng. Nghĩa đã duyệt áp dụng cho lượt tư vấn tiếp theo ở cả hai cơ sở nếu nhóm đang bật.'),status,list,foot);
 document.body.append(d);d.onclose=()=>d.remove();d.showModal();
 async function save(row,op,loai,nghia){
  if(busy)return;
  busy=true;
  try{
   await api('hoc_tu_v16',{op,loai,nghia,cum_tu:row.cum_tu,phien_ban:row.phien_ban});
   busy=false;await load(duyet,trang);
  }catch(e){status.textContent=e.message;status.scrollIntoView({block:'nearest'});}finally{busy=false;}
 }
 async function load(mode,page){
  if(busy)return;busy=true;duyet=mode;trang=page;
  cho.disabled=!duyet;da.disabled=duyet;list.replaceChildren();foot.replaceChildren();status.textContent='Đang tải…';
  try{
   const a=await api('hoc_tu_v16',{op:'doc',duyet,trang});
   status.textContent=(duyet?'Đã học':'Chờ duyệt')+' · Trang '+(trang+1)+' · '+a.ds.length+' cụm từ';
   const groups=el('details'),sel=el('select'),examples=el('ul');
   sel.setAttribute('aria-label','Chọn nhóm hàng để xem câu hỏi mẫu');sel.style.maxWidth='100%';
   for(const name of a.danh_muc)sel.add(new Option(name,name));
   const show=()=>{
    const g=sel.value.toLocaleLowerCase('vi').split(/[,;/]/)[0].trim();examples.replaceChildren();
    if(!g)return;
    const extra=/phông|thun|polo/.test(g)?'in hình':/jean|quần bò/.test(g)?'rách gối':/giày|dép/.test(g)?'màu đen':/sơ mi/.test(g)?'kẻ ngang':'màu trắng';
    for(const t of ['Shop có '+g+' không?', 'Cho anh xem '+g+' '+extra+' nhé', 'Gửi thêm mấy mẫu '+g+' khác nữa'])examples.append(el('li',t));
   };
   sel.onchange=show;show();
   groups.append(el('summary','Nhóm hàng đang bật và câu hỏi mẫu'),el('p','Chọn tên nhóm để lấy câu thử. Danh sách gộp hai cơ sở, kết quả tìm phụ thuộc kho của từng giỏ.'),sel,examples);list.append(groups);
   for(const [i,row] of a.ds.entries()){
    const box=el('section');box.style.cssText='border:1px solid #cfdee7;border-radius:12px;padding:14px;margin:12px 0;overflow-wrap:anywhere';
    box.append(el('strong',(row.hien_thi||row.cum_tu)+' · '+row.so_lan+' lượt'),el('p',row.nguon+' gợi ý — '+(row.goi_y||'Chưa rõ nghĩa')));
    if(duyet)box.append(el('p','Đã học — '+row.nghia),button('Thu hồi để sửa',()=>save(row,'thu_hoi')));
    else{
     const kind=el('select'),value=el('input'),dl=el('datalist');dl.id='nghia16-'+i;
     kind.add(new Option('Nhóm hàng','nhom'));kind.add(new Option('Đặc điểm','dac_diem'));kind.value=row.loai;
     kind.setAttribute('aria-label','Loại nghĩa');value.setAttribute('aria-label','Nghĩa muốn dạy');value.setAttribute('list',dl.id);value.maxLength=55;value.value=row.nghia||row.goi_y||'';value.placeholder='Chọn hoặc sửa nghĩa…';
     const fill=()=>{dl.replaceChildren(...a[kind.value].map(v=>new Option(v,v)));};fill();kind.onchange=()=>{value.value='';fill();};
     const fields=el('div');fields.style.cssText='display:flex;gap:8px;flex-wrap:wrap';value.style.cssText='flex:1;min-width:135px;max-width:100%';
     fields.append(kind,value,dl,button('Duyệt nghĩa này',()=>save(row,'duyet',kind.value,value.value.trim())),button('Bỏ qua',()=>save(row,'bo_qua')));box.append(fields);
    }
    list.append(box);
   }
   if(trang)foot.append(button('Trang trước',()=>load(duyet,trang-1)));
   if(a.tiep)foot.append(button('Trang tiếp',()=>load(duyet,trang+1)));
  }catch(e){status.textContent=e.message;}finally{busy=false;}
 }
 await load(false,0);
}
