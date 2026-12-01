// V5.5.5 — preserve dialog scroll per tab; independent admin settings dialog. No global CSS or shared module changes.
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
  const fold=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().trim();
  const pickCodes=id=>{const used=new Set(draft.groups.flatMap(g=>g.items.map(i=>i.code)));return (id==='tkn-add-code'?[...catalog.keys()].filter(c=>!used.has(c)):id==='tkn-target'?[...catalog.keys()].filter(c=>c!==source&&!(draft.rules[source]||[]).includes(c)):allCodes()).sort((a,b)=>a.localeCompare(b));};
  const picker=(id,placeholder,selected='')=>`<div class="tkn-picker" data-picker="${id}"><input type="hidden" id="${id}" value="${esc(selected)}"><input type="text" class="tkn-pick-input" role="combobox" aria-label="${esc(placeholder)}" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-list" autocomplete="off" spellcheck="false" placeholder="${esc(placeholder)}" value="${esc(selected?label(selected):'')}"><div class="tkn-pick-list" role="listbox" id="${id}-list" hidden></div></div>`;
  const closePicker=w=>{w.querySelector('.tkn-pick-list').hidden=true;const input=w.querySelector('.tkn-pick-input');input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');};
  const showPicker=(w,all=false)=>{if(busy)return;const input=w.querySelector('.tkn-pick-input'),list=w.querySelector('.tkn-pick-list'),id=w.dataset.picker,q=all?'':fold(input.value),words=q.split(/\s+/).filter(Boolean);const codes=pickCodes(id).filter(c=>words.every(t=>fold(label(c)).includes(t))).sort((a,b)=>Number(!fold(a).startsWith(q))-Number(!fold(b).startsWith(q))||a.localeCompare(b));list.innerHTML=codes.length?codes.map((c,i)=>`<button type="button" role="option" aria-selected="false" id="${id}-opt-${i}" data-pick-code="${esc(c)}" tabindex="-1">${esc(label(c))}</button>`).join(''):'<div class="tkn-pick-empty">Không tìm thấy nhóm phù hợp</div>';list.hidden=false;input.setAttribute('aria-expanded','true');input.removeAttribute('aria-activedescendant');};
  const choosePicker=(w,c)=>{const id=w.dataset.picker;if(!pickCodes(id).includes(c))return;w.querySelector('input[type=hidden]').value=c;w.querySelector('.tkn-pick-input').value=label(c);closePicker(w);if(id==='tkn-source'){source=c;render();}};
  const finishPicker=w=>{const input=w.querySelector('.tkn-pick-input'),hidden=w.querySelector('input[type=hidden]');if(w.dataset.picker==='tkn-source'){hidden.value=source;input.value=label(source);}else if(hidden.value){input.value=label(hidden.value);}closePicker(w);};
  const current=()=>draft.groups.find(g=>g.id===gid);
  const move=(arr,i,d)=>{const j=i+d;if(j>=0&&j<arr.length)[arr[i],arr[j]]=[arr[j],arr[i]];};
  if(!document.querySelector('link[data-tkn-settings]')){const link=document.createElement('link');link.rel='stylesheet';link.href='/scripts/timKiemNhanhSettings_v2.css?v=20261130-02';link.dataset.tknSettings='1';document.head.append(link);}
  dlg=document.createElement('dialog');dlg.className='tkn-settings-v55';dlg.setAttribute('aria-label','Cài đặt Tìm kiếm nhanh V2');document.body.append(dlg);
  const btn=(action,text,attrs='')=>`<button type="button" data-act="${action}" ${attrs}>${text}</button>`;
  const reorder=(kind,i,n)=>btn(kind+'-up','↑',`data-i="${i}" ${i===0?'disabled':''} aria-label="Lên"`)+btn(kind+'-down','↓',`data-i="${i}" ${i===n-1?'disabled':''} aria-label="Xuống"`);
  const scrollByTab=new Map();
  let renderedTab=null;
  const render=()=>{
   const previousBody=dlg.querySelector('.tkn-body');
   if(previousBody&&renderedTab!==null)scrollByTab.set(renderedTab,previousBody.scrollTop);
   const scrollTop=scrollByTab.get(tab)||0;
   const g=current(),used=new Set(draft.groups.flatMap(x=>x.items.map(i=>i.code))),rel=draft.rules[source]||[];
   const displayCodes=[...new Set(draft.groups.flatMap(x=>x.items.map(i=>i.code)))];
   const configuredCodes=[...new Set([...displayCodes,...Object.keys(draft.rules)])].filter(c=>(draft.rules[c]||[]).length);
   const invalidRule=c=>!catalog.has(c)||(draft.rules[c]||[]).some(x=>!catalog.has(x)||x===c);
   configuredCodes.sort((a,b)=>Number(invalidRule(b))-Number(invalidRule(a)));
   const validTargets=[...catalog.keys()].sort((a,b)=>a.localeCompare(b));
   const replacementOptions=validTargets.map(c=>`<option value="${esc(c)}">${esc(label(c))}</option>`).join('');
   const missingCodes=displayCodes.filter(c=>!(draft.rules[c]||[]).length);
   const overviewLine=c=>`${label(c)}${(draft.rules[c]||[]).length?' - '+(draft.rules[c]||[]).map(x=>x).join(' - '):''}`;
   let body='';
   if(tab==='groups'){
    body=`<h3>Nhóm lớn</h3><div class="tkn-list">${draft.groups.map((x,i)=>`<div class="tkn-row ${x.id===gid?'tkn-current':''}">${btn('pick-group',esc(x.name),`data-id="${esc(x.id)}"`)}<input aria-label="Tên nhóm lớn" data-field="big-name" data-i="${i}" value="${esc(x.name)}"><label><input type="checkbox" data-field="big-active" data-i="${i}" ${x.active?'checked':''}> Hiện</label><span class="tkn-actions">${reorder('big',i,draft.groups.length)}${btn('delete-big','Bỏ',`data-i="${i}"`)}</span></div>`).join('')}</div><div class="tkn-row"><input id="tkn-new-big" placeholder="Tên nhóm lớn mới" maxlength="100">${btn('add-big','+ Nhóm lớn')}</div>`;
    if(g)body+=`<h3>Nhóm nhỏ: ${esc(g.name)}</h3><div class="tkn-list">${g.items.map((x,i)=>`<div class="tkn-row"><strong>${esc(x.code)}${catalog.has(x.code)?'':' *'}</strong><input aria-label="Tên hiển thị" data-field="small-name" data-i="${i}" value="${esc(x.name)}"><label><input type="checkbox" data-field="small-active" data-i="${i}" ${x.active?'checked':''}> Hiện</label><span class="tkn-actions">${reorder('small',i,g.items.length)}${btn('delete-small','Bỏ',`data-i="${i}"`)}</span><select aria-label="Chuyển nhóm" data-field="move-small" data-i="${i}"><option value="">Chuyển sang…</option>${draft.groups.filter(a=>a.id!==g.id).map(a=>`<option value="${esc(a.id)}">${esc(a.name)}</option>`).join('')}</select></div>`).join('')}</div><div class="tkn-row">${picker('tkn-add-code','Gõ mã / tên nhóm cần thêm…')}${btn('add-small','+ Thêm')}</div><p class="tkn-muted">* Mã cũ chưa có trong danh mục; giữ để tương thích, không tự đổi mã. Bỏ nút không xóa hàng hóa hoặc quy tắc tương đương.</p>`;
    body+=`<h3>Xem trước</h3>${draft.groups.filter(x=>x.active).map(x=>`<div class="tkn-preview"><b>${esc(x.name)}</b>${x.items.filter(i=>i.active).map(i=>`<span>${esc(i.name)}</span>`).join('')}</div>`).join('')}`;
   }else if(tab==='rules'){
    body=`<h3>Nhóm tìm kiếm tương đương</h3><div class="tkn-row"><span>Nhóm nguồn</span>${picker('tkn-source','Gõ mã / tên nhóm nguồn…',source)}</div><p><strong>1. ${esc(label(source))}</strong> — luôn ưu tiên trước</p>${!catalog.has(source)?'<p class="tkn-warn">Mã nguồn cũ không còn trong danh mục. Hãy đổi mã nguồn hoặc bỏ quy tắc.</p>':''}${rel.length?`<div class="tkn-row"><select id="tkn-replace-source" aria-label="Mã nguồn mới"><option value="">Chọn mã nguồn mới…</option>${replacementOptions}</select>${btn('replace-source','Đổi mã nguồn')}${btn('delete-source','Bỏ cả quy tắc')}</div>`:''}<div class="tkn-list">${rel.map((c,i)=>`<div class="tkn-row"><strong>${i+2}. ${esc(label(c))}${!catalog.has(c)||c===source?' — cần sửa':''}</strong><span class="tkn-actions">${reorder('rule',i,rel.length)}${btn('delete-rule','Bỏ',`data-i="${i}"`)}</span><select data-field="replace-target" data-i="${i}" aria-label="Đổi mã bổ sung"><option value="">Đổi mã bổ sung…</option>${validTargets.filter(x=>x!==source&&!rel.includes(x)).map(x=>`<option value="${esc(x)}">${esc(label(x))}</option>`).join('')}</select></div>`).join('')}</div><div class="tkn-row">${picker('tkn-target','Gõ mã / tên nhóm bổ sung…')}${btn('add-rule','+ Thêm')}</div><p class="tkn-muted">Không tự mở rộng chiều ngược hoặc dây chuyền. Áp dụng cho Phù hợp, Rẻ hơn, Cao cấp hơn và Giảm giá. Nhóm ẩn vẫn có thể được tìm.</p>${rel.length>8?'<p class="tkn-warn">Nhiều nhóm bổ sung có thể làm truy vấn chậm.</p>':''}<div class="tkn-rule-overview"><h3>Danh sách nhóm tương đương đã tạo (${configuredCodes.length})</h3><p class="tkn-muted">Hiển thị cả quy tắc của mã cũ, mã ẩn và mã không còn trong nhóm giao diện. Quy tắc cần sửa được đưa lên đầu.</p><div class="tkn-rule-summary">${configuredCodes.length?configuredCodes.map((c,idx)=>`<button type="button" class="tkn-rule-line ${c===source?'tkn-rule-line-current':''}" data-act="pick-rule-source" data-code="${esc(c)}"><span class="tkn-rule-no">${idx+1}.</span> <span>${esc(label(c))}${invalidRule(c)?' — cần sửa mã':''}</span> <span class="tkn-rule-map">- ${(draft.rules[c]||[]).map(x=>esc(x)).join(' - ')}</span></button>`).join(''):'<div class="tkn-muted">Chưa có nhóm tương đương nào được tạo.</div>'}</div><div class="tkn-rule-missing"><b>Chưa cấu hình:</b> ${missingCodes.length?missingCodes.map(c=>`<button type="button" class="tkn-chip-link" data-act="pick-rule-source" data-code="${esc(c)}">${esc(c)}</button>`).join(' '):'<span class="tkn-muted">Đã cấu hình hết các nhóm đang hiển thị.</span>'}</div></div>`;
   }else{
    body=`<h3>Lịch sử cấu hình (100 bản gần nhất)</h3>${history.map(h=>`<div class="tkn-row"><span><b>V${esc(h.version)}</b> · ${esc(new Date(h.updated_at).toLocaleString('vi-VN'))}<br><small>${esc(h.updated_by||'Khởi tạo')}${h.restored_from?' · Khôi phục V'+esc(h.restored_from):''}</small></span>${btn('view-history','Xem',`data-version="${esc(h.version)}"`)}${btn('restore','Khôi phục',`data-version="${esc(h.version)}" ${h.version===payload.version?'disabled':''}`)}</div>`).join('')}<div id="tkn-history-preview"></div>`;
   }
   dlg.innerHTML=`<header><b>⚙ Cài đặt Tìm kiếm nhanh V2</b>${btn('close','✕','aria-label="Đóng"')}</header><nav>${[['groups','Nhóm hàng'],['rules','Tương đương'],['history','Lịch sử']].map(([k,n])=>btn('tab',n,`data-tab="${k}" class="${tab===k?'tkn-on':''}"`)).join('')}</nav><div class="tkn-body" style="overflow-anchor:none;scroll-behavior:auto">${body}</div><footer><span id="tkn-status" role="status">V${esc(payload.version)} · ${dirty?'Chưa lưu':'Đã đồng bộ'}</span>${btn('close','Đóng')}${btn('save','Lưu và áp dụng','class="tkn-primary" '+(!dirty||busy?'disabled':''))}</footer>`;
   renderedTab=tab;
   dlg.querySelector('.tkn-body').scrollTop=scrollTop;
  };
  function mark(){dirty=true;const el=dlg.querySelector('#tkn-status');if(el)el.textContent=`V${payload.version} · Chưa lưu`;const b=dlg.querySelector('[data-act="save"]');if(b)b.disabled=false;}
  function close(){if(busy)return;if(dirty&&!confirm('Bỏ thay đổi chưa lưu?'))return;dlg.close();}
  async function publish(name,args){busy=true;dlg.querySelectorAll('button,input,select').forEach(e=>e.disabled=true);try{await rpc(name,args);dirty=false;payload=await rpc('tkn_v2_get_config');draft=clone(payload.config);gid=draft.groups.some(g=>g.id===gid)?gid:draft.groups[0]?.id||'';await onSaved?.(payload);if(tab==='history')history=await rpc('tkn_v2_history');}finally{busy=false;render();}}
  dlg.addEventListener('cancel',e=>{e.preventDefault();close();});
  dlg.addEventListener('close',()=>{dlg.remove();opened=false;},{once:true});
  dlg.addEventListener('input',e=>{const el=e.target,i=Number(el.dataset.i);if(el.dataset.field==='big-name'){draft.groups[i].name=el.value;mark();}if(el.dataset.field==='small-name'){current().items[i].name=el.value;mark();}if(el.classList.contains('tkn-pick-input')){const w=el.closest('[data-picker]');w.querySelector('input[type=hidden]').value='';showPicker(w); }});
  dlg.addEventListener('change',e=>{if(busy)return;const el=e.target,i=Number(el.dataset.i),f=el.dataset.field;const g=current();if(f==='big-active'){draft.groups[i].active=el.checked;mark();render();}if(f==='small-active'){g.items[i].active=el.checked;mark();render();}if(f==='replace-target'&&el.value){draft.rules[source][i]=el.value;mark();render();}if(f==='move-small'&&el.value){draft.groups.find(x=>x.id===el.value).items.push(g.items.splice(i,1)[0]);mark();render();}});
  dlg.addEventListener('focusin',e=>{const w=e.target.closest('[data-picker]');dlg.querySelectorAll('[data-picker]').forEach(x=>{if(x!==w)finishPicker(x);});if(e.target.classList.contains('tkn-pick-input')){e.target.select();showPicker(w,true);}});
  dlg.addEventListener('focusout',e=>{const w=e.target.closest('[data-picker]');if(w&&!w.contains(e.relatedTarget))finishPicker(w);});
  dlg.addEventListener('pointerdown',e=>{const option=e.target.closest('[data-pick-code]');if(option)e.preventDefault();});
  dlg.addEventListener('click',e=>{const option=e.target.closest('[data-pick-code]');if(option&&!busy){choosePicker(option.closest('[data-picker]'),option.dataset.pickCode);return;}const input=e.target.closest('.tkn-pick-input');if(input&&input.getAttribute('aria-expanded')==='false'){input.select();showPicker(input.closest('[data-picker]'),true);}if(!e.target.closest('[data-picker]'))dlg.querySelectorAll('[data-picker]').forEach(finishPicker);});
  dlg.addEventListener('keydown',e=>{if(!e.target.classList.contains('tkn-pick-input'))return;const input=e.target,w=input.closest('[data-picker]'),list=w.querySelector('.tkn-pick-list');if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();finishPicker(w);return;}if(!['ArrowDown','ArrowUp','Enter'].includes(e.key))return;e.preventDefault();if(list.hidden){showPicker(w,true);if(e.key==='Enter')return;}const opts=[...list.querySelectorAll('[data-pick-code]')],i=opts.findIndex(o=>o.getAttribute('aria-selected')==='true');if(e.key==='Enter'){const exact=opts.find(o=>fold(o.dataset.pickCode)===fold(input.value));const choice=i>=0?opts[i]:exact|| (opts.length===1?opts[0]:null);if(choice)choosePicker(w,choice.dataset.pickCode);return;}if(!opts.length)return;const next=i<0?(e.key==='ArrowDown'?0:opts.length-1):Math.max(0,Math.min(opts.length-1,i+(e.key==='ArrowDown'?1:-1)));opts.forEach((o,j)=>o.setAttribute('aria-selected',String(j===next)));input.setAttribute('aria-activedescendant',opts[next].id);const optionRect=opts[next].getBoundingClientRect(),listRect=list.getBoundingClientRect();if(optionRect.top<listRect.top+list.clientTop)list.scrollTop+=optionRect.top-listRect.top-list.clientTop;else if(optionRect.bottom>listRect.top+list.clientTop+list.clientHeight)list.scrollTop+=optionRect.bottom-listRect.top-list.clientTop-list.clientHeight;});
  dlg.addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b||busy)return;const a=b.dataset.act,i=Number(b.dataset.i),g=current();try{
   if(a==='close'){close();return;}
   if(a==='tab'){tab=b.dataset.tab;if(tab==='history')history=await rpc('tkn_v2_history');render();return;}
   if(a==='pick-group'){gid=b.dataset.id;render();return;}
   if(a==='pick-rule-source'){source=b.dataset.code;render();return;}
   if(a==='save'){const bad=Object.keys(draft.rules).find(c=>(draft.rules[c]||[]).length&&(!catalog.has(c)||draft.rules[c].some(x=>!catalog.has(x)||x===c)));if(bad){tab='rules';source=bad;render();alert('Cần sửa quy tắc mã cũ: '+bad+'. Chọn mã mới hoặc bỏ quy tắc.');return;}const clean=clone(draft);for(const c of Object.keys(clean.rules))if(!clean.rules[c].length)delete clean.rules[c];await publish('tkn_v2_save_config',{p_config:clean,p_expected:payload.version});return;}
   if(a==='restore'){if(!confirm('Khôi phục cấu hình này? Thay đổi chưa lưu sẽ bị bỏ.'))return;await publish('tkn_v2_restore_config',{p_version:Number(b.dataset.version),p_expected:payload.version});return;}
   if(a==='view-history'){const h=history.find(x=>String(x.version)===b.dataset.version);dlg.querySelector('#tkn-history-preview').innerHTML=`<pre>${esc(JSON.stringify(h?.snapshot,null,2))}</pre>`;return;}
   if(a==='add-big'){const name=dlg.querySelector('#tkn-new-big').value.trim();if(!name)throw new Error('Nhập tên nhóm lớn');gid='G_'+crypto.randomUUID().replaceAll('-','').toUpperCase();draft.groups.push({id:gid,name,active:true,items:[]});}
   else if(a==='delete-big'){if(!confirm('Bỏ nhóm lớn và các nút nhóm con khỏi giao diện?'))return;draft.groups.splice(i,1);if(!current())gid=draft.groups[0]?.id||'';}
   else if(a==='add-small'){const c=dlg.querySelector('#tkn-add-code').value;if(!c)throw new Error('Hãy chọn một nhóm trong danh sách gợi ý.');g.items.push({code:c,name:catalog.get(c).name,active:true});}
   else if(a==='delete-small'){g.items.splice(i,1);}
   else if(a==='add-rule'){const c=dlg.querySelector('#tkn-target').value;if(!c)throw new Error('Hãy chọn một nhóm trong danh sách gợi ý.');(draft.rules[source]??=[]).push(c);}
   else if(a==='delete-rule'){draft.rules[source].splice(i,1);if(!draft.rules[source].length)delete draft.rules[source];}
   else if(a==='delete-source'){if(!confirm('Bỏ toàn bộ quy tắc tương đương của '+source+'?'))return;delete draft.rules[source];}
   else if(a==='replace-source'){const c=dlg.querySelector('#tkn-replace-source').value;if(!catalog.has(c)||c===source)throw new Error('Chọn mã nguồn mới khác mã hiện tại.');const existing=draft.rules[c]||[];if(!confirm('Đổi nguồn '+source+' thành '+c+(existing.length?' và gộp với quy tắc đang có':'')+'? Mã trùng và tự tương đương sẽ được bỏ.'))return;const merged=[...new Set([...existing,...(draft.rules[source]||[])])].filter(x=>x!==c);delete draft.rules[source];if(merged.length)draft.rules[c]=merged;else delete draft.rules[c];source=c;}
   else if(/^(big|small|rule)-(up|down)$/.test(a)){const [kind,dir]=a.split('-');move(kind==='big'?draft.groups:kind==='small'?g.items:draft.rules[source],i,dir==='up'?-1:1);}
   else return;mark();render();
  }catch(err){alert(err.message||String(err));}});
  if(!allCodes().includes(source))source=allCodes()[0]||'';
  render();dlg.showModal();
 }catch(e){dlg?.remove();opened=false;throw e;}
}
