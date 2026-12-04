// SMART CUSTOMER V2.7 – danh sách phục vụ tạm theo tab, nhân viên, cơ sở.
// Không lưu giỏ phục vụ lên Supabase; chỉ đọc/tạo khách theo quyền hiện hành.
export const HAN_PHIEN_KHACH = 8 * 3600000;
export function taoQuanLyKhach({supabase,scope,rows,busy,toast,onChange,onSize,touch}) {
  const $ = id => document.getElementById(id);
  const phone = s => /^\d{10}$/.test(s);
  const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fields = 'makh,tenkh,diem_hientai,hang_khach,active,la_ncc';
  const eligible = k => !!(k && phone(k.makh) && k.tenkh && k.active!==false && k.la_ncc!==true);
  let list=[null,null,null], active='', key='', seq=[0,0,0], typed=['','',''], timers=[], draft=null;
  let savingNew=false;
  const current=()=>scope()===key&&!!key;
  const blocked=()=>busy()||!current();
  const activeKhach=()=>list.find(k=>k?.makh===active)||null;
  const available=()=>list.filter(Boolean);
  const toastError=(message)=>toast(message,6500);
  function save(){
    if(!current())return;
    try{sessionStorage.setItem('tkn_khach_v27:'+key,JSON.stringify({list,active}));touch?.();}
    catch(e){console.warn('[SMART CUSTOMER] Không lưu được danh sách tạm',e)}
  }
  function init(){
    key=scope();list=[null,null,null];active='';typed=['','',''];seq=seq.map(x=>x+1);
    try{
      const x=JSON.parse(sessionStorage.getItem('tkn_khach_v27:'+key)||'null');
      if(x&&Array.isArray(x.list)){
        list=Array.from({length:3},(_,i)=>eligible(x.list[i])?x.list[i]:null);
        active=list.some(k=>k?.makh===x.active)?x.active:'';
      }
    }catch{}
    if(!active&&available().length===1)active=available()[0].makh;
    render();
  }
  function renderCurrent(){
    $('tknKhachCurrent').textContent=activeKhach()?`Đang phục vụ: ${activeKhach().tenkh}`:available().length?'Chọn khách đang phục vụ trước khi chọn hàng.':'';
    $('btnKhach').textContent=`Khách (${available().length}/3)`;
  }
  function render(){
    const panel=$('tknKhachRows');if(!panel)return;
    panel.innerHTML=list.map((k,i)=>`<tr class="${k&&k.makh===active?'tkn-kh-active':''}"><td>${i+1}</td><td><input type="tel" inputmode="numeric" maxlength="10" autocomplete="off" aria-label="Mã khách ${i+1}" data-kh-input="${i}" value="${esc(k?.makh||typed[i])}" ${k?'readonly':''}><div class="tkn-kh-suggest" data-kh-suggest="${i}" hidden></div></td><td>${k?`<button type="button" class="tkn-kh-name" data-history="${i}">${esc(k.tenkh)}</button><button type="button" class="tkn-kh-use" data-active="${i}">${active===k.makh?'Đang phục vụ':'Chọn'}</button>`:'—'}</td><td><button type="button" data-remove-kh="${i}" aria-label="Bỏ khách ${i+1}">×</button></td></tr>`).join('');
    for(const inp of panel.querySelectorAll('[data-kh-input]')){
      const i=+inp.dataset.khInput;let idx=-1,options=[];
      const box=panel.querySelector(`[data-kh-suggest="${i}"]`);
      const hide=()=>{box.hidden=true;idx=-1;options=[]};
      const mark=()=>Array.from(box.children).forEach((b,j)=>b.classList.toggle('on',j===idx));
      async function query(){
        clearTimeout(timers[i]);
        if(blocked()||!inp.isConnected||inp.readOnly)return;
        const q=inp.value.replace(/\D/g,'').slice(0,10);inp.value=q;typed[i]=q;
        const token=++seq[i];if(!q){hide();return}
        try{
          let req=supabase.from('dmkhachhang').select(fields);
          req=phone(q)?req.eq('makh',q):req.or(`makh.ilike.%${q}%,dienthoai.ilike.%${q}%`).order('makh').limit(20);
          const {data,error}=await req;
          if(token!==seq[i]||blocked()||!inp.isConnected||inp.value!==q)return;
          if(error)throw error;
          if(phone(q)){
            hide();
            if(data?.length){if(eligible(data[0]))choose(i,data[0]);else toastError('Mã này không phải khách hàng đang hoạt động.');}
            else newCustomer(i,q);
            return;
          }
          options=(data||[]).filter(eligible);box.replaceChildren();
          options.forEach(k=>{
            const b=document.createElement('button');b.type='button';
            b.textContent=`${k.makh} – ${k.tenkh} | Điểm: ${k.diem_hientai||0} | ${k.hang_khach||'THUONG'}`;
            b.onmousedown=e=>e.preventDefault();b.onclick=()=>choose(i,k);box.append(b);
          });
          box.hidden=!options.length||document.activeElement!==inp;idx=-1;
        }catch(e){if(token===seq[i]&&current()&&inp.isConnected)toastError('Không đọc được khách hàng. Thử lại; không tạo khách khi truy vấn lỗi.');}
      }
      inp.oninput=()=>{
        if(blocked()||inp.readOnly)return;
        seq[i]++;typed[i]=inp.value=inp.value.replace(/\D/g,'').slice(0,10);hide();
        clearTimeout(timers[i]);timers[i]=setTimeout(query,100);
      };
      inp.onkeydown=e=>{
        if(e.key==='Enter'){
          e.preventDefault();e.stopPropagation();if(blocked())return;
          if(idx>=0&&options[idx])choose(i,options[idx]);else query();
        }else if(['ArrowDown','ArrowUp'].includes(e.key)&&options.length){
          e.preventDefault();e.stopPropagation();idx=(idx+(e.key==='ArrowDown'?1:-1)+options.length)%options.length;mark();
        }else if(e.key==='Escape'){hide()}
      };
    }
    panel.querySelectorAll('[data-active]').forEach(b=>b.onclick=()=>setActive(list[+b.dataset.active]?.makh));
    panel.querySelectorAll('[data-history]').forEach(b=>b.onclick=()=>{
      const k=list[+b.dataset.history];if(!k||blocked())return;
      if(!window.HTLichSuMuaHangV1?.openFor){toastError('Module lịch sử chưa tải. Vui lòng tải lại trang.');return;}
      window.HTLichSuMuaHangV1.openFor(k.makh,k.tenkh,(group,size)=>{if(setActive(k.makh))onSize(group,size)});
    });
    panel.querySelectorAll('[data-remove-kh]').forEach(b=>b.onclick=()=>{
      if(blocked())return;const i=+b.dataset.removeKh,k=list[i];
      if(k&&rows().some(r=>!r.saleDone&&r.khach_makh===k.makh)){toastError('Khách còn sản phẩm chưa chuyển. Hãy xử lý hoặc bỏ các sản phẩm trước.');return;}
      list[i]=null;typed[i]='';seq[i]++;clearTimeout(timers[i]);
      if(k?.makh===active)active=available().length===1?available()[0].makh:'';
      save();render();onChange();
    });
    renderCurrent();
  }
  function setActive(makh){
    if(blocked()||!list.some(k=>k?.makh===makh))return false;
    if(active!==makh&&rows().some(r=>!r.saleDone&&r.khach_makh!==makh)&&!confirm('Có sản phẩm của lượt khách khác chưa chuyển. Chuyển khách đang phục vụ? Các sản phẩm vẫn giữ khách cũ.'))return false;
    active=makh;save();render();onChange();return true;
  }
  function choose(i,k){
    if(blocked()||!eligible(k)||list[i])return false;
    if(list.some((x,j)=>j!==i&&x?.makh===k.makh)){toastError('Khách đã có trong danh sách.');return false;}
    seq[i]++;typed[i]='';list[i]=k;
    // Không tự đổi khách đang phục vụ khi thêm khách thứ hai/thứ ba.
    if(available().length===1)active=k.makh;
    save();render();onChange();return true;
  }
  function newCustomer(i,makh){
    if(blocked()||draft||list[i])return;
    const d=$('tknKhachNew');draft={i,makh,key};
    d.querySelector('[name=makh]').value=makh;d.querySelector('[name=tenkh]').value='';d.querySelector('[name=tuoi]').value='';
    d.querySelector('.tkn-kh-error').textContent='';d.showModal();d.querySelector('[name=tenkh]').focus();
  }
  const newDialog=$('tknKhachNew'), cancelNew=$('tknKhachNewCancel');
  newDialog.addEventListener('close',()=>{draft=null});
  newDialog.addEventListener('cancel',e=>{if(savingNew)e.preventDefault()});
  cancelNew.onclick=()=>{if(!savingNew)newDialog.close()};
  $('tknKhachNewForm').onsubmit=async e=>{
    e.preventDefault();
    const d=newDialog,f=e.currentTarget,b=f.querySelector('[type=submit]'),err=d.querySelector('.tkn-kh-error'),x=draft;
    if(!x||blocked()||b.disabled)return;
    const tenkh=f.elements.namedItem('tenkh').value.trim(),age=f.elements.namedItem('tuoi').value.trim();
    if(!tenkh||age&&(!/^\d+$/.test(age)||+age<16||+age>80)){err.textContent='Nhập tên và tuổi từ 16 đến 80 (hoặc bỏ trống tuổi).';return;}
    savingNew=true;b.disabled=true;cancelNew.disabled=true;err.textContent='Đang lưu…';
    try{
      let q=await supabase.from('dmkhachhang').select(fields).eq('makh',x.makh).maybeSingle();
      if(q.error)throw q.error;
      if(!q.data){
        if(draft!==x||blocked()||key!==x.key)throw Error('Phiên đã thay đổi.');
        const [manv,diadiem]=key.split('|');
        const ins=await supabase.from('dmkhachhang').insert({makh:x.makh,tenkh,dienthoai:x.makh,namsinh:age?new Date().getFullYear()-Number(age):null,thangsinh:null,diem_hientai:0,hang_khach:'THUONG',so_lan_mua:0,tong_chi_tieu:0,created_by_manv:manv,created_by_tennv:localStorage.getItem('tennv')||null,created_by_diadiem:diadiem});
        if(ins.error&&ins.error.code!=='23505')throw ins.error;
        q=await supabase.from('dmkhachhang').select(fields).eq('makh',x.makh).maybeSingle();if(q.error)throw q.error;
      }
      if(!eligible(q.data))throw Error('Không xác minh được khách vừa lưu.');
      if(draft===x&&current()&&key===x.key){if(choose(x.i,q.data))d.close();else err.textContent='Khách đã có trong danh sách hoặc phiên đã thay đổi.';}
    }catch(ex){err.textContent='Không lưu/nạp được khách: '+(ex.message||ex);}
    finally{savingNew=false;b.disabled=false;cancelNew.disabled=false;}
  };
  $('btnKhach').onclick=()=>{if(!current())return;$('tknKhachPanel').hidden=!$('tknKhachPanel').hidden;};
  document.addEventListener('pointerdown',e=>{
    if(e.target.closest?.('[data-kh-input],[data-kh-suggest]'))return;
    $('tknKhachRows')?.querySelectorAll('[data-kh-suggest]').forEach(b=>b.hidden=true);
  });
  function owner(){const k=current()&&activeKhach();return k?{khach_makh:k.makh,khach_ten:k.tenkh}:{};}
  function selectForSale(selected,callback){
    if(blocked())return;
    const bound=[...new Set(selected.map(r=>r.khach_makh).filter(Boolean))];
    if(bound.length>1){toastError('Không chuyển chung sản phẩm của nhiều khách. Bỏ tích các dòng khách khác.');return;}
    const k=bound.length?list.find(k=>k?.makh===bound[0]):null;
    if(bound.length&&!k){toastError('Khách gắn với sản phẩm không còn trong danh sách. Bỏ và chọn lại sản phẩm.');return;}
    const ds=available();
    if(!ds.length){callback(null);return;}
    if(ds.length===1){callback(ds[0]);return;}
    const d=$('tknKhachSale'),box=$('tknKhachSaleChoices');
    $('tknKhachSaleCount').textContent=`${selected.length} dòng sản phẩm đã chọn${k?' · Đã gắn với '+k.tenkh:''}`;
    box.replaceChildren();
    for(const v of ds){
      if(k&&v.makh!==k.makh)continue;
      const b=document.createElement('button');b.type='button';b.textContent=`${v.tenkh} – ${v.makh}`;
      b.onclick=()=>{d.close();if(!blocked())callback(v)};box.append(b);
    }
    if(!k){const b=document.createElement('button');b.type='button';b.textContent='Không kèm khách';b.onclick=()=>{d.close();if(!blocked())callback(null)};box.append(b);}
    d.showModal();
  }
  $('tknKhachSaleCancel').onclick=()=>$('tknKhachSale').close();
  function ack(a,doneRows){
    const k=a?.customer;
    if(!current()||!k?.makh||k.ok!==true||!doneRows.length||!doneRows.every(r=>r.khach_makh===k.makh&&a.results.some(x=>String(x.row_id)===String(r.id)&&x.ok===true)))return;
    // Giữ khách nếu còn sản phẩm gắn với khách chưa sang bán.
    if(rows().some(r=>!r.saleDone&&r.khach_makh===k.makh))return;
    list=list.map((x,i)=>{if(x?.makh===k.makh){typed[i]='';seq[i]++;return null}return x;});
    if(active===k.makh)active=available().length===1?available()[0].makh:'';
    save();render();
  }
  return {init,owner,selectForSale,ack,isCurrent:current,needsChoice:()=>available().length>1&&!active,
    isCreating:()=>savingNew,clear(){
      seq=seq.map(x=>x+1);timers.forEach(clearTimeout);
      try{sessionStorage.removeItem('tkn_khach_v27:'+key)}catch{}
      window.HTLichSuMuaHangV1?.close();
      if(newDialog.open)newDialog.close();if($('tknKhachSale').open)$('tknKhachSale').close();
      list=[null,null,null];typed=['','',''];active='';key='';render();$('tknKhachPanel').hidden=true;
    }};
}
