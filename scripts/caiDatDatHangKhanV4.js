// HOANTUYET SMART KHAN V4.0 - Settings lazy loaded, admin RPC only.
let active=null;
const agg=(a)=>[...new Set(a)];
function el(tag,txt,attrs={}) {const n=document.createElement(tag); if(txt!=null)n.textContent=txt;Object.assign(n,attrs);return n;}
function button(txt,fn){const b=el('button',txt,{type:'button'});b.addEventListener('click',fn);return b;}
async function rpc(db,name,args){const {data,error}=await db.rpc(name,args);if(error)throw Error(error.message||'Lỗi RPC');return data;}
export async function openCaiDatDatHangKhanV4(db){
 if(active)return;
 const ov=el('div');active=ov;ov.style.cssText='position:fixed;inset:0;background:#0008;z-index:300500;display:flex;align-items:center;justify-content:center;padding:8px;box-sizing:border-box';
 const panel=el('section');panel.role='dialog';panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Cài đặt AUTO khẩn');panel.style.cssText='width:660px;max-width:100%;max-height:94dvh;overflow:auto;background:white;color:#222;border:2px solid #b91c1c;border-radius:10px;padding:14px;box-sizing:border-box;font:15px system-ui,sans-serif';
 const close=()=>{ov.remove();active=null;}; const head=el('div');head.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:8px;position:sticky;top:0;background:white;z-index:2';head.append(el('h3','Cài đặt AUTO khẩn V4.0'),button('Đóng ×',close));panel.append(head);ov.append(panel);document.body.append(ov);
 const msg=el('div','Đang xác minh quyền và tải cấu hình…');msg.setAttribute('role','status');panel.append(msg);
 try{
  const c=await rpc(db,'ht_dhkhan_v4_doc_cauhinh');if(!ov.isConnected)return;
  const groups=Array.isArray(c.danhmuc)?c.danhmuc:[], selected=new Set(c.nhom||[]);let exceptions=(c.loaitru||[]).map(x=>({...x}));
  msg.textContent='';
  const section=(title)=>{const s=el('fieldset');s.style.cssText='margin:10px 0;padding:9px;border:1px solid #ccc;min-width:0';s.append(el('legend',title));panel.append(s);return s;};
  const row=(parent,...items)=>{const r=el('div');r.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:7px;margin:6px 0';r.append(...items);parent.append(r);return r;};
  const check=(label,checked)=>{const l=el('label');const i=el('input',null,{type:'checkbox',checked});l.append(i,document.createTextNode(' '+label));return [l,i];};
  const select=(pairs,val)=>{const s=el('select');for(const [v,t] of pairs)s.append(el('option',t,{value:v}));s.value=val;return s;};
  const [enableLabel,enable]=check('Bật tự động đặt hàng khẩn sau bán',!!c.bat);panel.append(enableLabel);
  const gs=section('Nhóm hàng ưu tiên');const search=el('input',null,{type:'search',placeholder:'Tìm mã / tên nhóm…'});search.style.width='100%';gs.append(search);
  const count=el('span');const list=el('div');list.style.cssText='max-height:230px;overflow:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:5px';
  const visible=()=>groups.filter(g=>((g.manhom||'')+' '+(g.tennhom||'')).toLocaleLowerCase().includes(search.value.toLocaleLowerCase()));
  const drawGroups=()=>{list.replaceChildren();for(const g of visible()){const id=String(g.manhom).trim().toUpperCase();const [lab,cb]=check(g.manhom+' – '+(g.tennhom||''),selected.has(id));cb.onchange=()=>{cb.checked?selected.add(id):selected.delete(id);count.textContent=selected.size+' nhóm đã chọn';};list.append(lab);}count.textContent=selected.size+' nhóm đã chọn';};
  row(gs,button('Chọn tất cả đang lọc',()=>{visible().forEach(g=>selected.add(g.manhom.trim().toUpperCase()));drawGroups();}),button('Bỏ chọn tất cả',()=>{selected.clear();drawGroups();}),count);gs.append(list);search.oninput=drawGroups;drawGroups();
  const rules=section('Phạm vi và số lượng');const scope=select([['size','Chỉ size vừa bán'],['all','Tất cả size của mã vừa bán']],c.phamvi);const qty=select([['one','Tối đa 1 chiếc mỗi size'],['rule','Theo luật chuyển kho']],c.soluong);row(rules,el('span','Phạm vi'),scope);row(rules,el('span','Số lượng'),qty);
  const dates=section('Ngày nhập mua gần nhất');const [ageLabel,age]=check('Chỉ đặt mã có nhập mua gần đây',c.ngay_nhap!=null);const days=el('input',null,{type:'number',min:'1',max:'3650',step:'1',value:String(c.ngay_nhap??180)});days.style.width='90px';days.disabled=!age.checked;age.onchange=()=>days.disabled=!age.checked;row(dates,ageLabel,days,el('span','ngày'));row(dates,...[30,90,180,365].map(n=>button(n+' ngày',()=>{age.checked=true;days.disabled=false;days.value=n;})));
  const ex=section('Mã hàng loại trừ (chỉ AUTO)');const code=el('input',null,{placeholder:'Nhập / quét mã sản phẩm',autocomplete:'off'});const direction=select([['both','Cả hai hướng'],['1v2','Không chuyển 1 về 2'],['2v1','Không chuyển 2 về 1']],'both');
  const hints=el('div');const listEx=el('div');listEx.style.cssText='max-height:200px;overflow:auto';let timer,requestNo=0;
  const find=async()=>{const seq=++requestNo;hints.replaceChildren();if(code.value.trim().length<2)return;try{const rows=await rpc(db,'ht_dhkhan_v4_tim_masp',{p:code.value.trim()});if(seq!==requestNo||!ov.isConnected)return;for(const r of rows||[])hints.append(button(r.masp+' '+(r.tensp||''),()=>{code.value=r.masp;hints.replaceChildren();requestNo++;}));}catch(e){if(seq===requestNo)msg.textContent=e.message;}};
  code.oninput=()=>{clearTimeout(timer);requestNo++;timer=setTimeout(find,250);};
  const filterEx=el('input',null,{type:'search',placeholder:'Tìm mã đã loại trừ...'});
  const labels={both:'Cả hai hướng','1v2':'Không chuyển 1 về 2','2v1':'Không chuyển 2 về 1'};
  const drawEx=()=>{listEx.replaceChildren();exceptions.forEach((x,i)=>{if(!x.masp.includes(filterEx.value.trim().toUpperCase()))return;const s=select(Object.entries(labels),x.huong);s.onchange=()=>{exceptions[i].huong=s.value;};row(listEx,el('strong',x.masp),s,button('Xóa',()=>{exceptions.splice(i,1);drawEx();}));});};
  const add=async()=>{const v=code.value.trim().toUpperCase();if(!v)return;try{const hit=(await rpc(db,'ht_dhkhan_v4_tim_masp',{p:v})).find(x=>x.masp.trim().toUpperCase()===v);if(!hit){msg.textContent='Mã sản phẩm không tồn tại';return;}if(exceptions.some(x=>x.masp===v&&x.huong===direction.value)){msg.textContent='Mã và hướng đã có';return;}exceptions.push({masp:v,huong:direction.value});code.value='';hints.replaceChildren();drawEx();msg.textContent='';}catch(e){msg.textContent=e.message;}};
  code.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();add();}};row(ex,code,direction,button('+ Thêm',add));ex.append(hints,filterEx,listEx);filterEx.oninput=drawEx;drawEx();
  const footer=el('div');footer.style.cssText='position:sticky;bottom:0;background:white;padding:8px 0;display:flex;gap:10px;align-items:center;flex-wrap:wrap';
  const feedback=el('span');feedback.setAttribute('role','status');
  const save=button('Lưu cấu hình',async()=>{if(enable.checked&&!selected.size){feedback.textContent='Chọn ít nhất một nhóm';return;}const n=Number(days.value);if(age.checked&&(!Number.isInteger(n)||n<1||n>3650)){feedback.textContent='Nhập 1–3650 ngày';return;}save.disabled=true;feedback.textContent='Đang lưu…';try{const ret=await rpc(db,'ht_dhkhan_v4_luu_cauhinh',{p:{phien:c.phien,bat:enable.checked,nhom:agg([...selected]),loaitru:exceptions,phamvi:scope.value,soluong:qty.value,ngay_nhap:age.checked?n:null}});c.phien=ret.phien;feedback.textContent='Đã lưu. Áp dụng cho phát sinh bán mới, cả hai cơ sở.';}catch(e){feedback.textContent=e.message;}finally{save.disabled=false;}});
  save.style.cssText='background:#a71919;color:white;border:0;border-radius:5px;padding:10px 18px;font-weight:bold';footer.append(save,feedback);panel.append(footer);
 }catch(e){msg.textContent='Không mở được cấu hình: '+e.message;}
}
