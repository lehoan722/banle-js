// V5.5 — independent admin settings dialog. No global CSS or shared module changes.
const norm=x=>String(x??'').trim().toUpperCase();
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=x=>JSON.parse(JSON.stringify(x));
let opened=false;
export async function openSettings({supabase,onSaved}){
 if(opened)return;opened=true;
 let dlg;
 try{
  const rpc=async(name,args={})=>{const {data,error}=await supabase.rpc(name,args);if(error)throw error;return data;};
  let payload=await rpc('tkn_v2_get_config');
  if(!payload?.is_admin)throw new Error('Chỉ Admin được sửa cấu hình.');
  let draft=clone(payload.config),tab='groups',gid=draft.groups[0]?.id||'',source='SMD',history=[],busy=false,dirty=false;
  const catalog=new Map();
  // Read all pages (PostgREST default row limit); collapse legacy case variants.
  for(let offset=0;;offset+=500){
   const {data,error}=await supabase.from('dmnhomhang').select('manhom,tennhom,diadiem').order('manhom').range(offset,offset+499);
   if(error)throw error;
   for(const x of data||[]){const c=norm(x.manhom);if(c&&!catalog.has(c))catalog.set(c,{code:c,name:x.tennhom||c,branch:x.diadiem});}
   if(!data||data.length<500)break;
  }
  // Existing legacy references remain selectable only for retaining old behavior.
  const legacy=new Map();for(const g of draft.groups)for(const i of g.items)if(!catalog.has(i.code))legacy.set(i.code,i.name);
  for(const [c,a] of Object.entries(draft.rules))for(const k of [c,...a])if(!catalog.has(k))legacy.set(k,k);
  const allCodes=()=>[...new Set([...catalog.keys(),...legacy.keys()])].sort((a,b)=>a.localeCompare(b));
  const label=c=>`${c} — ${catalog.get(c)?.name||legacy.get(c)||c}${catalog.has(c)?'':' (mã cũ)'}`;
  const opt=(codes,selected='')=>codes.map(c=>`<option value="${esc(c)}" ${c===selected?'selected':''}>${esc(label(c))}</option>`).join('');
  const current=()=>draft.groups.find(g=>g.id===gid);
  const move=(arr,i,d)=>{const j=i+d;if(j>=0&&j<arr.length)[arr[i],arr[j]]=[arr[j],arr[i]];};
  if(!document.querySelector('link[data-tkn-settings]')){const link=document.createElement('link');link.rel='stylesheet';link.href='/scripts/timKiemNhanhSettings_v2.css?v=20261130-01';link.dataset.tknSettings='1';document.head.append(link);}
  dlg=document.createElement('dialog');dlg.className='tkn-settings-v55';dlg.setAttribute('aria-label','Cài đặt Tìm kiếm nhanh V2');document.body.append(dlg);
  const btn=(action,text,attrs='')=>`<button type="button" data-act="${action}" ${attrs}>${text}</button>`;
  const reorder=(kind,i,n)=>btn(kind+'-up','↑',`data-i="${i}" ${i===0?'disabled':''} aria-label="Lên"`)+btn(kind+'-down','↓',`data-i="${i}" ${i===n-1?'disabled':''} aria-label="Xuống"`);
  const render=()=>{
   const g=current(),used=new Set(draft.groups.flatMap(x=>x.items.map(i=>i.code))),rel=draft.rules[source]||[];
   let body='';
   if(tab==='groups'){
    body=`<h3>Nhóm lớn</h3><div class="tkn-list">${draft.groups.map((x,i)=>`<div class="tkn-row ${x.id===gid?'tkn-current':''}">${btn('pick-group',esc(x.name),`data-id="${esc(x.id)}"`)}<input aria-label="Tên nhóm lớn" data-field="big-name" data-i="${i}" value="${esc(x.name)}"><label><input type="checkbox" data-field="big-active" data-i="${i}" ${x.active?'checked':''}> Hiện</label><span class="tkn-actions">${reorder('big',i,draft.groups.length)}${btn('delete-big','Bỏ',`data-i="${i}"`)}</span></div>`).join('')}</div><div class="tkn-row"><input id="tkn-new-big" placeholder="Tên nhóm lớn mới" maxlength="100">${btn('add-big','+ Nhóm lớn')}</div>`;
    if(g)body+=`<h3>Nhóm nhỏ: ${esc(g.name)}</h3><div class="tkn-list">${g.items.map((x,i)=>`<div class="tkn-row"><strong>${esc(x.code)}${catalog.has(x.code)?'':' *'}</strong><input aria-label="Tên hiển thị" data-field="small-name" data-i="${i}" value="${esc(x.name)}"><label><input type="checkbox" data-field="small-active" data-i="${i}" ${x.active?'checked':''}> Hiện</label><span class="tkn-actions">${reorder('small',i,g.items.length)}${btn('delete-small','Bỏ',`data-i="${i}"`)}</span><select aria-label="Chuyển nhóm" data-field="move-small" data-i="${i}"><option value="">Chuyển sang…</option>${draft.groups.filter(a=>a.id!==g.id).map(a=>`<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select></div>`).join('')}</div><div class="tkn-row"><input id="tkn-filter" placeholder="Tìm mã / tên nhóm"><select id="tkn-add-code" aria-label="Nhóm mới"><option value="">Chọn mã nhóm thật…</option>${opt([...catalog.keys()].filter(c=>!used.has(c)).sort())}</select>${btn('add-small','+ Thêm')}</div><p class="tkn-muted">* Mã cũ chưa có trong danh mục; giữ để tương thích, không tự đổi mã. Bỏ nút không xóa hàng hóa hoặc quy tắc tương đương.</p>`;
    body+=`<h3>Xem trước</h3>${draft.groups.filter(x=>x.active).map(x=>`<div class="tkn-preview"><b>${esc(x.name)}</b>${x.items.filter(i=>i.active).map(i=>`<span>${esc(i.name)}</span>`).join('')}</div>`).join('')}`;
   }else if(tab==='rules'){
    body=`<h3>Nhóm tìm kiếm tương đương</h3><label>Nhóm nguồn <select data-field="source">${opt(allCodes(),source)}</select></label><p><strong>1. ${esc(label(source))}</strong> — luôn ưu tiên trước</p><div class="tkn-list">${rel.map((c,i)=>`<div class="tkn-row"><strong>${i+2}. ${esc(label(c))}</strong><span class="tkn-actions">${reorder('rule',i,rel.length)}${btn('delete-rule','Bỏ',`data-i="${i}"`)}</span></div>`).join('')}</div><div class="tkn-row"><select id="tkn-target"><option value="">Chọn nhóm bổ sung…</option>${opt(allCodes().filter(c=>c!==source&&!rel.includes(c)))}</select>${btn('add-rule','+ Thêm')}</div><p class="tkn-muted">Không tự mở rộng chiều ngược hoặc dây chuyền. Áp dụng cho Phù hợp, Rẻ hơn, Cao cấp hơn và Giảm giá. Nhóm ẩn vẫn có thể được tìm.</p>${rel.length>8?'<p class="tkn-warn">Nhiều nhóm bổ sung có thể làm truy vấn chậm.</p>':''}`;
   }else{
    body=`<h3>Lịch sử cấu hình (100 bản gần nhất)</h3>${history.map(h=>`<div class="tkn-row"><span><b>V${esc(h.version)}</b> · ${esc(new Date(h.updated_at).toLocaleString('vi-VN'))}<br><small>${esc(h.updated_by||'Khởi tạo')}${h.restored_from?' · Khôi phục V'+esc(h.restored_from):''}</small></span>${btn('view-history','Xem',`data-version="${esc(h.version)}"`)}${btn('restore','Khôi phục',`data-version="${esc(h.version)}" ${h.version===payload.version?'disabled':''}`)}</div>`).join('')}<div id="tkn-history-preview"></div>`;
   }
   dlg.innerHTML=`<header><b>⚙ Cài đặt Tìm kiếm nhanh V2</b>${btn('close','✕','aria-label="Đóng"')}</header><nav>${[['groups','Nhóm hàng'],['rules','Tương đương'],['history','Lịch sử']].map(([k,n])=>btn('tab',n,`data-tab="${k}" class="${tab===k?'tkn-on':''}"`)).join('')}</nav><div class="tkn-body">${body}</div><footer><span id="tkn-status" role="status">V${esc(payload.version)} · ${dirty?'Chưa lưu':'Đã đồng bộ'}</span>${btn('close','Đóng')}${btn('save','Lưu và áp dụng','class="tkn-primary" '+(!dirty||busy?'disabled':''))}</footer>`;
  };
  function mark(){dirty=true;const el=dlg.querySelector('#tkn-status');if(el)el.textContent=`V${payload.version} · Chưa lưu`;const b=dlg.querySelector('[data-act="save"]');if(b)b.disabled=false;}
  function close(){if(busy)return;if(dirty&&!confirm('Bỏ thay đổi chưa lưu?'))return;dlg.close();}
  async function publish(name,args){busy=true;dlg.querySelectorAll('button,input,select').forEach(e=>e.disabled=true);try{await rpc(name,args);dirty=false;payload=await rpc('tkn_v2_get_config');draft=clone(payload.config);gid=draft.groups.some(g=>g.id===gid)?gid:draft.groups[0]?.id||'';await onSaved?.(payload);if(tab==='history')history=await rpc('tkn_v2_history');}finally{busy=false;render();}}
  dlg.addEventListener('cancel',e=>{e.preventDefault();close();});
  dlg.addEventListener('close',()=>{dlg.remove();opened=false;},{once:true});
  dlg.addEventListener('input',e=>{const el=e.target,i=Number(el.dataset.i);if(el.dataset.field==='big-name'){draft.groups[i].name=el.value;mark();}if(el.dataset.field==='small-name'){current().items[i].name=el.value;mark();}if(el.id==='tkn-filter'){const q=norm(el.value),used=new Set(draft.groups.flatMap(g=>g.items.map(i=>i.code)));dlg.querySelector('#tkn-add-code').innerHTML='<option value="">Chọn mã nhóm thật…</option>'+opt([...catalog.keys()].filter(c=>!used.has(c)&&norm(label(c)).includes(q)).sort());}});
  dlg.addEventListener('change',e=>{if(busy)return;const el=e.target,i=Number(el.dataset.i),f=el.dataset.field;const g=current();if(f==='big-active'){draft.groups[i].active=el.checked;mark();render();}if(f==='small-active'){g.items[i].active=el.checked;mark();render();}if(f==='move-small'&&el.value){draft.groups.find(x=>x.id===el.value).items.push(g.items.splice(i,1)[0]);mark();render();}if(f==='source'){source=el.value;render();}});
  dlg.addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b||busy)return;const a=b.dataset.act,i=Number(b.dataset.i),g=current();try{
   if(a==='close'){close();return;}
   if(a==='tab'){tab=b.dataset.tab;if(tab==='history')history=await rpc('tkn_v2_history');render();return;}
   if(a==='pick-group'){gid=b.dataset.id;render();return;}
   if(a==='save'){await publish('tkn_v2_save_config',{p_config:draft,p_expected:payload.version});return;}
   if(a==='restore'){if(!confirm('Khôi phục cấu hình này? Thay đổi chưa lưu sẽ bị bỏ.'))return;await publish('tkn_v2_restore_config',{p_version:Number(b.dataset.version),p_expected:payload.version});return;}
   if(a==='view-history'){const h=history.find(x=>String(x.version)===b.dataset.version);dlg.querySelector('#tkn-history-preview').innerHTML=`<pre>${esc(JSON.stringify(h?.snapshot,null,2))}</pre>`;return;}
   if(a==='add-big'){const name=dlg.querySelector('#tkn-new-big').value.trim();if(!name)throw new Error('Nhập tên nhóm lớn');gid='G_'+crypto.randomUUID().replaceAll('-','').toUpperCase();draft.groups.push({id:gid,name,active:true,items:[]});}
   else if(a==='delete-big'){if(!confirm('Bỏ nhóm lớn và các nút nhóm con khỏi giao diện?'))return;draft.groups.splice(i,1);if(!current())gid=draft.groups[0]?.id||'';}
   else if(a==='add-small'){const c=dlg.querySelector('#tkn-add-code').value;if(!c)return;g.items.push({code:c,name:catalog.get(c).name,active:true});}
   else if(a==='delete-small'){g.items.splice(i,1);}
   else if(a==='add-rule'){const c=dlg.querySelector('#tkn-target').value;if(!c)return;(draft.rules[source]??=[]).push(c);}
   else if(a==='delete-rule'){draft.rules[source].splice(i,1);}
   else if(/^(big|small|rule)-(up|down)$/.test(a)){const [kind,dir]=a.split('-');move(kind==='big'?draft.groups:kind==='small'?g.items:draft.rules[source],i,dir==='up'?-1:1);}
   else return;mark();render();
  }catch(err){alert(err.message||String(err));}});
  if(!allCodes().includes(source))source=allCodes()[0]||'';
  render();dlg.showModal();
 }catch(e){dlg?.remove();opened=false;throw e;}
}
