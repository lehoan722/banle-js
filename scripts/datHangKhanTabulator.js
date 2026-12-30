/* Hoan Tuyet - bang Dat Hang Khan / Tabulator 6.3.1.
 * Chi quan ly giao dien; ham ghi du lieu duoc cung cap boi module datHangChuyenKhoKhan.
 */
let loader = null;
const tableStates = new Map();
const instances = new Map();
export function loadUrgentTabulator() {
  if (window.Tabulator) return Promise.resolve(true);
  if (loader) return loader;
  loader = new Promise(resolve => {
    const cssId='dhkhan-tabulator-css';
    if (!document.getElementById(cssId)) {
      const link=document.createElement('link'); link.id=cssId; link.rel='stylesheet';
      link.href='https://cdn.jsdelivr.net/npm/tabulator-tables@6.6.1/dist/css/tabulator.min.css';
      document.head.appendChild(link);
    }
    const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tabulator-tables@6.6.1/dist/js/tabulator.min.js';
    script.onload=()=>resolve(Boolean(window.Tabulator));script.onerror=()=>resolve(false);
    document.head.appendChild(script);
  });
  return loader;
}
export function destroyUrgentTables() {
  for (const [key, table] of instances) {
    try {
      tableStates.set(key, { filters:table.getHeaderFilters(),sorters:table.getSorters().map(s=>({column:s.field||s.column?.getField?.(),dir:s.dir})) });
      table.destroy();
    } catch(e) {console.warn('[DHKhan] Destroy:',e);}
  }
  instances.clear();
}
const escapeHtml=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function createUrgentTable(element,rows,section,{isAdmin,currentCoso,statusOptions,statusText,effectiveStatus,fmtTime,onStatus,onNote,onProduct,onChecked,deleteIds,moveIds}) {
  if (!window.Tabulator) return null;
  const canMove=section==='canmove';
  const inputFilter={headerFilter:'input',headerFilterPlaceholder:'Tìm...',headerFilterFunc:'like'};
  const textColumn=(title,field,width=105,extra={})=>({title,field,width,headerSort:true,...inputFilter,...extra});
  const checkboxCol=(title,type,ids)=>({title,field:`${type}_ui`,width:46,minWidth:44,cssClass:"dhkhan-check-cell",hozAlign:'center',headerSort:false,
    formatter:cell=>{ const r=cell.getRow().getData();const ch=document.createElement('input');ch.type='checkbox';
      ch.className=type==='delete'?'dhkhan-delete-check':'dhkhan-move';ch.dataset.id=r.id;ch.checked=ids.has(Number(r.id));
      ch.disabled=type==='delete'?!isAdmin:!(canMove&&effectiveStatus(r)==='moi');
      ch.addEventListener('click',e=>e.stopPropagation());
      ch.setAttribute('aria-label',title+' '+r.masp);
      const label=document.createElement('label');label.className='dhkhan-check-hit';label.appendChild(ch);
      ch.addEventListener('change',()=>onChecked(type,Number(r.id),ch.checked));return label;
    }});
  const columns=[
    checkboxCol('Xóa','delete',deleteIds),checkboxCol('CK','move',moveIds),
    textColumn('Mã sản phẩm','masp',180,{formatter:cell=>`<span style="color:#9b1c1c;font-weight:800;text-decoration:underline;cursor:pointer">${escapeHtml(cell.getValue())}</span>`,cellClick:(e,cell)=>onProduct(cell.getRow().getData())}),
    {title:'Trạng thái',field:'trang_thai_hienthi',width:150,minWidth:142,
      headerFilter:'list',headerFilterParams:{values:{'':'Tất cả','moi':'Mới','giao_ca':'Giao ca','da_chuyen':'Đã chuyển','khong_thay':'Không thấy','het':'Hết'},clearable:true},
      formatter:cell=>{const r=cell.getRow().getData();const select=document.createElement('select');select.className='dhkhan-status-select';select.dataset.id=r.id;
        select.style.cssText='width:100%;min-width:0;font-size:16px;box-sizing:border-box;';select.disabled=!canMove;
        const real=effectiveStatus(r);select.innerHTML=statusOptions(real);
        select.addEventListener('click',e=>e.stopPropagation());
        select.addEventListener('change',()=>onStatus(r,select.value,select,section));return select;
      }},
    textColumn('Size','size',58),
    {title:'SL',field:'soluong',width:52,hozAlign:'center',headerFilter:'input'},
    textColumn('NV đặt','manv_dat',88,{formatter:cell=>{const r=cell.getRow().getData();const span=document.createElement('span');span.textContent=r.nguon==='auto_sau_ban'?'AUTO':(r.manv_dat||'');if(r.sohd_nguon)span.title='HĐ nguồn: '+r.sohd_nguon;return span;}}),
    textColumn('Nguồn','nguon_hienthi',85),
    textColumn('Giờ đặt','gio_dat_hienthi',95),
    textColumn('NV thực hiện','manv_thuc_hien',104),
    textColumn('Giờ thực hiện','gio_thuc_hien_hienthi',95),
    {title:'Nhật ký trạng thái',field:'ghichu_dat',minWidth:160,widthGrow:3,maxWidth:460,headerFilter:'input',headerFilterPlaceholder:'Tìm...',formatter:cell=>`<div title="Nhật ký trạng thái tự động (chỉ đọc)" style="white-space:normal;overflow-wrap:anywhere;word-break:break-word;line-height:1.4;max-width:100%;padding:2px 0">${escapeHtml(cell.getValue()||'')}</div>`,variableHeight:true,editor:false},

  ];
  const table=new window.Tabulator(element,{
    index:'id',data:rows,layout:'fitDataStretch',height:'100%',
    headerFilterLiveFilterDelay:250,
    columns:columns.map(c=>({...c,headerSort:false})),placeholder:'Không có dữ liệu',pagination:false,
    movableColumns:false,resizableColumns:true,
    selectableRows:false,selectableRange:true,clipboard:"copy",clipboardCopyRowRange:'active',
    rowFormatter:row=>{let st=row.getData().trang_thai_hienthi;
      let bg=st==='giao_ca'?'#fff1bf':st==='da_chuyen'?'#e8f7ec':st==='khong_thay'?'#fff3e0':st==='het'?'#eee':st==='huy'?'#eee7ff':'#fff';
      row.getElement().style.background=bg;
    }
  });
  instances.set(section,table);
  table.on('tableBuilt',()=>{
    const prev=tableStates.get(section);
    if(prev){(prev.filters||[]).forEach(f=>{try{table.setHeaderFilterValue(f.field,f.value)}catch(_){}});
    }
  });
  return table;
}
export function copyUrgentVisible(section) {
  const table=instances.get(section);
  if(!table) return false;
  table.copyToClipboard('active');return true;
}

// Cập nhật dữ liệu TRÊN bảng đang mở: không hủy popup, bộ lọc,
// vị trí cuộn, trang hiện tại hay ô trạng thái đang được chọn.
export function hasUrgentTables() {
  return instances.has('canmove') && instances.has('onlyview');
}
export async function updateUrgentTables(canMove,onlyView) {
  if(!hasUrgentTables()) return false;
  for(const [section, incoming] of [['canmove',canMove],['onlyview',onlyView]]) {
    const table=instances.get(section);
    if(!table) return false;
    const oldRows=table.getData();
    const sameOrder=oldRows.length===incoming.length && oldRows.every((r,i)=>String(r.id)===String(incoming[i].id));
    const holder=table.element;
    const scrollHolder=holder?.querySelector('.tabulator-tableholder');
    const left=scrollHolder?.scrollLeft ?? 0;
    const top=scrollHolder?.scrollTop ?? 0;
    const active=document.activeElement;
    const activeFilter=active?.closest?.('.tabulator-header-filter');
    const activeField=activeFilter?.closest?.('.tabulator-col')?.getAttribute('tabulator-field')||null;
    let caret=null;try{caret=active?.selectionStart;}catch(_){}
    try {
      if(sameOrder) await table.updateData(incoming);
      else await table.replaceData(incoming);
    } catch(e) {
      console.warn('[DHKhan] Cập nhật Tabulator tại chỗ lỗi:',e);
      return false;
    }
    if(scrollHolder){ scrollHolder.scrollLeft=left;scrollHolder.scrollTop=top; }
    // Nếu nhân viên đang nhập từ khóa lọc, giữ con trỏ ở chính ô đó.
    if(activeField && active?.isConnected){
      try {active.focus({preventScroll:true}); if(Number.isInteger(caret))active.setSelectionRange(caret,caret);}catch(_){}
    }
  }
  return true;
}

// Xóa GIÁ TRỊ của mọi ô lọc đang nhập, không phá bảng.
export function clearUrgentFilters() {
  tableStates.clear();
  for (const table of instances.values()) {
    try {
      table.clearHeaderFilter();
      table.clearFilter();
      table.clearSort();
    } catch(e) {console.warn('[DHKhan] Xóa bộ lọc lỗi:',e);}
  }
}

export function redrawUrgentTable(section){ const t=instances.get(section); if(t) { try{t.redraw();}catch(e){console.warn(e);} } }
