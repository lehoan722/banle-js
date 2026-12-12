// StockQuick V4.1.5: dat hang NCC chi tinh va copy, khong ghi co so du lieu.
const SIZES = ['0','38','39','40','41','42','43','44','45','46','47','48'];
const SERIES = [ ['S','M','L','XL','2XL','3XL','4XL','5XL','6XL','7XL','8XL'], ['2','3','4','5','6','7','8','9','10','11','12'], ['46','48','50','52','54','56','58','60','62','64','66'], ['240','245','250','255','260','265','270','275','280','285','290'], ['165','170','175','180','185','190','195','200','205','210','215'] ];
export function quyDoiSize(first) {
  const s=String(first??'').trim().toUpperCase();
  if (!s) return null;
  const series=SERIES.find(a=>a[0]===s); if(series) return [...series];
  if (/^\d{1,4}$/.test(s) && Number(s)>0) return Array.from({length:SIZES.length-1},(_,i)=>String(Number(s)+i));
  return null;
}
export function tinhBu(ton, target, eligible) {return eligible?Math.max(0,target-ton):0;}
export function lapDong(rows) {
  const by=new Map();
  const score=r=>['ton_cs1','ton_cs2','tong_nhap','tong_ban'].reduce((a,k)=>a+Math.abs(Number(r[k]||0)),0);
  for(const r of rows||[]) {const s=String(r.size??'').replace(/^size\s+/i,'').trim(); if(!SIZES.includes(s))continue; if(!by.has(s)||score(r)>score(by.get(s)))by.set(s,r);}
  const imported=SIZES.slice(1).filter(s=>Number(by.get(s)?.tong_nhap||0)>0).map(Number);
  // Hang cu: chi suy ra dai size tu phat sinh size chuan khi khong co nhap mua.
  const evidence=SIZES.slice(1).filter(s=>score(by.get(s)||{})>0).map(Number);
  const range=imported.length?imported:evidence;
  const source=imported.length?'nhap_mua':evidence.length?'phat_sinh':'khong_co';
  const min=range.length?Math.min(...range):null,max=range.length?Math.max(...range):null;
  return SIZES.map(s=>{const r=by.get(s)||{};return {size:s,ton:Number(r.ton_cs1||0)+Number(r.ton_cs2||0),eligible:s!=='0'&&min!==null&&Number(s)>=min&&Number(s)<=max,nhap:Number(r.tong_nhap||0),source};});
}
export function noiDungCopy(masp, rows) {return ['ĐẶT HÀNG',masp,'SIZE\tSỐ LƯỢNG',...rows.filter(r=>r.qty>0).map(r=>`${r.label}\t${r.qty}`)].join('\n');}
// Hai cua so doc lap, khong dung backdrop. Thu hep StockQuick chi khi can.
const docked=new WeakMap();
const clamp=(n,min,max)=>Math.max(min,Math.min(n,Math.max(min,max)));
export function keoPopup(box,handle) {
  if(!handle)return;
  handle.style.cssText+=';cursor:move;user-select:none;touch-action:none;';
  let drag=null;
  handle.addEventListener('pointerdown',e=>{
    if(e.button!==0||e.target.closest('button,input,select,textarea,a'))return;
    const r=box.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top};
    handle.setPointerCapture(e.pointerId);e.preventDefault();e.stopPropagation();
  });
  handle.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    box.dataset.sqDragged='1';
    box.style.left=clamp(drag.left+e.clientX-drag.x,4,document.documentElement.clientWidth-box.offsetWidth-4)+'px';
    box.style.top=clamp(drag.top+e.clientY-drag.y,4,window.innerHeight-box.offsetHeight-4)+'px';
  });
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(ev,()=>{drag=null;});
}
export function enterVongSize(box,selector,starters=[]) {
  const fields=Array.from(box.querySelectorAll(selector));
  for(const field of [...fields,...starters.filter(Boolean)])field.setAttribute('enterkeyhint','next');
  box.addEventListener('keydown',e=>{
    if(e.key!=='Enter'||e.isComposing)return;
    // Enter tren nut chi bi chan; luu/copy bang click, khong submit form nen.
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat)return;
    const i=fields.indexOf(e.target);
    if(i<0&&!starters.includes(e.target))return;
    const next=i<0?(e.target.closest('tr')?.querySelector(selector)||fields[0]):fields[(i+1)%fields.length];next?.focus();next?.select?.();
  },true);
}
export function ganBenTrai(box,popup) {
  if(!popup?.isConnected)return;
  docked.get(popup)?.();
  const old={maxWidth:popup.style.maxWidth,minWidth:popup.style.minWidth,width:popup.style.width,left:popup.style.left,right:popup.style.right,transform:popup.style.transform,boxSizing:popup.style.boxSizing};
  const fit=()=>{
    const w=document.documentElement.clientWidth;
    const bw=w<=600?Math.floor(w*.46):Math.min(300,Math.floor(w*.30));
    box.style.setProperty('width',`${bw}px`,'important'); box.style.setProperty('max-width',`${bw}px`,'important');
    popup.style.boxSizing='border-box';popup.style.minWidth='0'; popup.style.maxWidth=`${Math.min(900,Math.max(0,w-bw-24))}px`; popup.style.left='auto';popup.style.right='6px';popup.style.transform='none';
    const r=popup.getBoundingClientRect();
    const moved=box.dataset.sqDragged==='1';
    box.style.left=clamp(moved?box.getBoundingClientRect().left:r.left-box.offsetWidth-6,4,w-box.offsetWidth-4)+'px';
    box.style.top=clamp(moved?box.getBoundingClientRect().top:r.top,4,window.innerHeight-box.offsetHeight-4)+'px';
  };
  const cleanup=()=>{obs.disconnect();ro?.disconnect();window.removeEventListener('resize',fit);window.visualViewport?.removeEventListener('resize',fit);Object.assign(popup.style,old);docked.delete(popup);if(box.isConnected)box.remove();};
  const obs=new MutationObserver(()=>{if(!box.isConnected||!popup.isConnected||!popup.classList.contains('show'))cleanup();});
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(box.isConnected&&popup.isConnected)fit();}):null;
  docked.set(popup,cleanup);fit();ro?.observe(popup);window.addEventListener('resize',fit);window.visualViewport?.addEventListener('resize',fit);
  obs.observe(document.body,{childList:true});if(popup.parentNode!==document.body)obs.observe(popup.parentNode,{childList:true});obs.observe(popup,{attributes:true,attributeFilter:['class']});
}

function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function input(value,cls,mode='numeric'){const e=el('input',undefined,cls);e.type='text';e.inputMode=mode;e.autocomplete='off';e.value=value;return e;}
const integer=v=>/^\d{1,6}$/.test(String(v).trim())?Number(v):null;
export function moDatHangNcc(popup,payload,copy) {
  document.getElementById('sq-dat-hang-ncc')?.remove();document.getElementById('dhkhan-create-box')?.remove();
  const masp=popup.dataset.masp;const data=lapDong(payload.rows);
  if(!payload.rows?.length){alert('Chưa có dữ liệu tồn kho để đặt hàng.');return;}
  const box=el('section');box.id='sq-dat-hang-ncc';box.style.cssText='position:fixed;left:6px;top:8px;width:300px;max-width:46vw;max-height:calc(100vh - 20px);max-height:calc(100dvh - 20px);overflow:auto;box-sizing:border-box;padding:8px;background:#fff;color:#111;border:2px solid #2563eb;border-radius:8px;box-shadow:0 4px 18px #0003;z-index:300100;font:14px Arial,sans-serif;';
  const style=el('style');style.textContent=`#sq-dat-hang-ncc *{box-sizing:border-box} #sq-dat-hang-ncc table{width:100%;border-collapse:collapse;table-layout:fixed} #sq-dat-hang-ncc td,#sq-dat-hang-ncc th{border:1px solid #ddd;padding:2px;text-align:center;font:inherit} #sq-dat-hang-ncc input{width:100%;min-width:0;max-width:100%;height:30px;padding:2px;text-align:center;border:1px solid #ccc;background:white;color:#111;font:inherit;border-radius:3px} #sq-dat-hang-ncc .sq-ncc-anchor,#sq-dat-hang-ncc .sq-ncc-target{color:#c00;font-weight:bold} #sq-dat-hang-ncc button{padding:6px;border:1px solid #aaa;border-radius:4px;cursor:pointer;font:inherit} #sq-dat-hang-ncc .sq-ncc-copy{background:#155bb6;color:#fff;font-weight:bold} #sq-dat-hang-ncc .sq-ncc-out{background:#f3f4f6} @media(max-width:600px){#sq-dat-hang-ncc{font-size:12px!important;padding:4px!important} #sq-dat-hang-ncc input{font-size:16px;height:31px} #sq-dat-hang-ncc td,#sq-dat-hang-ncc th{padding:1px}}`;
  const title=el('div','ĐẶT HÀNG NCC');title.style.fontWeight='bold';box.append(style,title,el('div',masp));keoPopup(box,title);
  const table=el('table'),head=el('thead'),hr=el('tr'),target=input('','sq-ncc-target');target.placeholder='SL bù';target.title='Tồn mục tiêu mỗi size, cả hai cơ sở';target.setAttribute('aria-label','Mức tồn mục tiêu mỗi size');
  const h1=el('th','SIZE'),h2=el('th'),h3=el('th','TỒN SB');h2.append(target);hr.append(h1,h2,h3);head.append(hr);table.append(head);const tbody=el('tbody');table.append(tbody);box.append(table);
  const fields=data.map((r,i)=>{const tr=el('tr'),a=el('td'),b=el('td'),c=el('td',''+r.ton),label=input(r.size,i===1?'sq-ncc-anchor':'','text'),qty=input('','sq-ncc-qty');label.setAttribute('aria-label',`Size NCC tương ứng ${r.size}`);qty.setAttribute('aria-label',`Số lượng đặt size ${r.size}`);label.title=`Size kho ${r.size}`;if(i===0)label.readOnly=true;if(!r.eligible)tr.className='sq-ncc-out';if(r.ton<0)c.style.color='#b91c1c';a.append(label);b.append(qty);tr.append(a,b,c);tbody.append(tr);return {r,label,qty,c};});
  const msg=el('div',''),total=el('div','Tổng đặt: 0'),note=el('div','Nhập mức tồn mục tiêu ở ô đỏ. Size ngoài dải nhập: chỉ nhập tay. Tồn SB = tồn chứng từ + SL đặt.');note.style.cssText='font-size:11px;color:#555;margin:5px 0';
  if(data.some(r=>r.ton<0))note.textContent+=' Có tồn âm: kiểm tra trước khi gửi.';
  if(data[0].source==='phat_sinh')note.textContent+=' Hàng cũ: dải size suy từ bán/tồn, chưa xác nhận bằng nhập mua. Kiểm tra trước khi gửi.';
  if(data[0].source==='khong_co')note.textContent+=' Không có phát sinh size chuẩn; không tự bù.';
  const actions=el('div');actions.style.cssText='display:flex;gap:5px;flex-wrap:wrap;margin-top:6px';const cp=el('button','Copy','sq-ncc-copy'),close=el('button','Đóng');cp.type=close.type='button';actions.append(cp,close);box.append(total,note,actions,msg);
  function update(){let sum=0,valid=true;for(const f of fields){const q=f.qty.value.trim()===''?0:integer(f.qty.value);if(q===null){valid=false;f.c.textContent='?';continue;}sum+=q;f.c.textContent=String(f.r.ton+q);}total.textContent=`Tổng đặt: ${sum}`;cp.disabled=!valid||(target.value.trim()!==''&&integer(target.value)===null);}
  target.addEventListener('input',()=>{const t=integer(target.value);if(t===null){if(!target.value.trim()){fields.forEach(f=>{f.qty.value='';});update();msg.textContent='';}else {msg.textContent='Nhập số nguyên không âm.';update();}return;}msg.textContent='';for(const f of fields){const q=tinhBu(f.r.ton,t,f.r.eligible);f.qty.value=q?String(q):'';}update();});
  const doiChuoi=()=>{const a=quyDoiSize(fields[1].label.value);if(!a){msg.textContent='Size đầu không có chuỗi tự động; có thể sửa từng size.';return;}a.slice(1).forEach((s,i)=>fields[i+2].label.value=s);msg.textContent='';};
  fields[1].label.addEventListener('input',doiChuoi);fields[1].label.addEventListener('change',()=>{fields[1].label.value=fields[1].label.value.trim().toUpperCase();doiChuoi();});enterVongSize(box,'.sq-ncc-qty',[target,...fields.map(f=>f.label)]);
  fields.forEach(f=>f.qty.addEventListener('input',update));
  cp.onclick=async()=>{const rr=fields.map(f=>({label:f.label.value.trim(),qty:f.qty.value.trim()?integer(f.qty.value):0}));if(rr.some(r=>r.qty===null||r.qty>0&&(!r.label||/[\t\r\n]/.test(r.label)))){msg.textContent='Kiểm tra size và số lượng.';return;}const ordered=rr.filter(r=>r.qty>0);if(!ordered.length){msg.textContent='Chưa có số lượng đặt.';return;}if(new Set(ordered.map(r=>r.label.toUpperCase())).size!==ordered.length){msg.textContent='Có size đặt trùng nhau.';return;}const text=noiDungCopy(masp,rr);try{if(await copy(text)){msg.textContent='Đã copy đơn đặt hàng.';return;}}catch{}msg.textContent='Không copy tự động được. Hãy chọn và copy nội dung dưới đây.';let ta=box.querySelector('textarea');if(!ta){ta=el('textarea');ta.style.width='100%';ta.readOnly=true;box.append(ta);}ta.value=text;ta.select();};
  close.onclick=()=>box.remove();box.addEventListener('click',e=>e.stopPropagation());box.addEventListener('mousedown',e=>e.stopPropagation());box.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')box.remove();});
  document.body.append(box);ganBenTrai(box,popup);update();
}
