import {chuan,chiaVung,toaDo,ghep,trangThai,ungVien,khop} from './xu_ly_tem.js?v=12'
const el=id=>document.getElementById(id)
let tem=[],size=null,anh='',daQuet=false,auth
let vung=[],ketVung=[],daGhep=false,dung=false,boDieuKhien=null,nhatKy=[],tenAnh='',kichThuoc=''
const trangThaiQuet=()=>vung.length&&ketVung.filter(Boolean).length===vung.length&&daGhep&&tem.every(t=>t.kiem)
function catAnh(b,toiDa=1800,le=0){
 const a=el('anh'),w=a.naturalWidth,h=a.naturalHeight
 const [y,x,v,u]=b,dy=(v-y)*le,dx=(u-x)*le
 const l=Math.max(0,x-dx)*w/1000,top=Math.max(0,y-dy)*h/1000
 const rw=Math.min(w,(u+dx)*w/1000)-l,rh=Math.min(h,(v+dy)*h/1000)-top
 const c=document.createElement('canvas'),k=Math.min(2,toiDa/Math.max(rw,rh))
 c.width=Math.max(1,Math.round(rw*k));c.height=Math.max(1,Math.round(rh*k))
 c.getContext('2d').drawImage(a,l,top,rw,rh,0,0,c.width,c.height)
 const data=c.toDataURL('image/jpeg',.96).split(',')[1];c.width=1
 return data
}
function tienDo(){
 const n=ketVung.filter(Boolean).length,k=tem.filter(t=>t.kiem).length
 el('tiendo').textContent='Vùng đã đọc '+n+'/'+vung.length+' · Tem đã kiểm tra '+k+'/'+tem.length+
  (trangThaiQuet()?' · Đã hoàn thành các bước. Vẫn có thể bỏ sót tem.':' · Chưa hoàn tất, chưa kết luận đủ hàng.')
}
function taiBaoCao(){
 const data={phien_ban:'1.2',anh:tenAnh,kichThuoc,thoi_diem:new Date().toISOString(),
  hoan_tat:!!trangThaiQuet(),ketVung,tem,nhatKy}
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 const a=document.createElement('a');a.href=url;a.download='ket_qua_doc_tem_'+Date.now()+'.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
const tin=(s,loi=false)=>{el('tin').textContent=s;el('tin').classList.toggle('loi',loi)}
function nut(cha,ten,fn){
  const n=document.createElement('button')
  n.textContent=ten;n.onclick=fn;el(cha).append(n);return n
}
function nhan(t){return (t.size?'Size '+t.size:'Chưa rõ size')}
function phong(t){
 const c=el('cat'),a=el('anh'),[y,x,v,u]=t.b,w=a.naturalWidth,h=a.naturalHeight
 const rw=(u-x)*w/1000,rh=(v-y)*h/1000
 c.width=Math.max(1,Math.round(rw));c.height=Math.max(1,Math.round(rh))
 c.getContext('2d').drawImage(a,x*w/1000,y*h/1000,rw,rh,0,0,c.width,c.height)
 el('ten').textContent='Tem #'+t.id+' · '+(trangThai(t)?'Hai lượt đọc trùng nhau':'Cần kiểm tra')
 el('chitiet').textContent=t.doc.map(d=>'Đọc vùng '+(d.vung+1)+': '+(d.ma||'Chưa rõ mã')+' / '+nhan(d)).join('\n')+
  '\nĐọc lại: '+(t.kiem?(t.kiem.ma||'Chưa rõ mã')+' / '+nhan(t.kiem):'Chưa kiểm tra')+
  '\nHai lượt trùng nhau vẫn có thể cùng đọc sai. Hãy đối chiếu ảnh tem.'
 el('phong').showModal()
}
function ve(){
 const q=chuan(el('ma').value),ds=tem.filter(t=>khop(t,q))
 const sizes=[...new Set(ds.flatMap(t=>ungVien(t).map(d=>d.size)))].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}))
 if(!sizes.includes(size))size=null
 for(const id of ['size','dau','ds'])el(id).replaceChildren()
 for(const s of [null,...sizes]){
  const n=nut('size',s===null?'Mọi size':s||'Chưa rõ',()=>{size=s;ve()})
  n.setAttribute('aria-pressed',String(s===size))
 }
 const ketQua=ds.filter(t=>khop(t,q,size)),tot=ketQua.filter(trangThai)
 el('dem').textContent=daQuet?tot.length+' tem khớp qua 2 lượt · '+(ketQua.length-tot.length)+' tem cần kiểm tra':
  anh?'Ảnh sẵn sàng. Bấm Đọc kỹ ảnh.':'Chọn hoặc chụp ảnh kệ để bắt đầu.'
 el('goiy').textContent='Xanh là hai lượt đọc trùng mã và size, chưa phải xác nhận tồn kho. Vàng cần kiểm tra. Xóa đầu mã để xem cả tem chưa đọc rõ.'
 for(const t of ketQua){
  const d=t.kiem||t.doc[0],ok=trangThai(t),[y,x,v,u]=t.b
  const title='#'+t.id+' · '+(d.ma||'Chưa rõ mã')+' · '+nhan(d)+' · '+(ok?'Hai lượt trùng':'Cần kiểm tra')
  const n=nut('dau','',()=>phong(t));n.setAttribute('aria-label',title)
  n.className='tem'+(ok?'':' mo')+(x<300?' phai':'')
  Object.assign(n.style,{left:x/10+'%',top:y/10+'%',width:(u-x)/10+'%',height:(v-y)/10+'%'})
  const sp=document.createElement('span');sp.textContent='#'+t.id+' '+nhan(d)+(ok?'':' ?');n.append(sp)
  nut('ds',title,()=>phong(t))
 }
 if(daQuet)tienDo()
 el('chuaroma').textContent=daQuet?tem.filter(t=>ungVien(t).every(d=>!d.ma)).length+' tem chưa rõ mã trong toàn ảnh. Xóa đầu mã để xem.':''
 el('xuat').disabled=!daQuet
}
function ban(b){
  for(const id of ['chon','chup','xoa','kiemtra','danglai','lamlai'])el(id).disabled=b
  el('dung').hidden=!b;el('quet').disabled=b||!anh||!!trangThaiQuet()
  el('quet').textContent=b?'Đang đọc…':daQuet?'Tiếp tục đọc':'Đọc kỹ ảnh'
}
function xoa(){
  anh='';tem=[];size=null;daQuet=false;vung=[];ketVung=[];daGhep=false;nhatKy=[]
  el('tiendo').textContent=''
  el('anh').removeAttribute('src');el('khung').hidden=el('xoa').hidden=true
  el('cat').width=1;el('ten').textContent='';tin('');ve();ban(false)
}
async function nap(file){
  if(!file)return
  ban(true);tin('Đang chuẩn bị ảnh…')
  const url=URL.createObjectURL(file)
  try{
    const a=new Image();a.src=url;await a.decode()
    const c=document.createElement('canvas')
    const k=Math.min(1,4096/Math.max(a.naturalWidth,a.naturalHeight),Math.sqrt(12000000/(a.naturalWidth*a.naturalHeight)))
    c.width=Math.max(1,Math.round(a.naturalWidth*k));c.height=Math.max(1,Math.round(a.naturalHeight*k))
    c.getContext('2d').drawImage(a,0,0,c.width,c.height)
    const data=c.toDataURL('image/jpeg',.98)
    kichThuoc=a.naturalWidth+'×'+a.naturalHeight+' → '+c.width+'×'+c.height
    c.width=1
    if(!data.startsWith('data:image/jpeg;base64,'))throw Error()
    await new Promise((resolve,reject)=>{el('anh').onload=resolve;el('anh').onerror=reject;el('anh').src=data})
    anh=data.split(',')[1];tem=[];size=null;daQuet=false;daGhep=false;ketVung=[];nhatKy=[];tenAnh=file.name
    vung=chiaVung(el('anh').naturalWidth,el('anh').naturalHeight)
    el('khung').hidden=el('xoa').hidden=false
    tin('Ảnh '+kichThuoc+'. 6 vùng đọc và các lượt kiểm tra tem sẽ được gửi tới Gemini.')
    el('tiendo').textContent='';ve()
  }catch{tin('Không mở được ảnh mới. Thử JPEG, PNG hoặc chụp lại. Ảnh cũ nếu có vẫn được giữ.',true)}
  finally{URL.revokeObjectURL(url);ban(false)}
}
// Chỉ thử lại khi API từ chối phiên trước bước gọi Gemini.
let dangXuLy=false,doiDangNhap=false,lan=0
const baoPhien=(s,loi=false)=>{
  el('phien').textContent=s
  el('phien').style.color=loi?'#992d16':'#105c50'
}
function moDangNhap(lyDo){
  dung=true;boDieuKhien?.abort()
  doiDangNhap=true
  lan++
  if(el('phong').open)el('phong').close()
  el('app-container').style.display='none'
  el('login-container').style.display='flex'
  el('login-password-nv').value=''
  el('login-error').style.color='#992d16'
  el('login-error').textContent=lyDo
  el('login-manv').focus()
}
function loiPhien(s){return Object.assign(Error(s),{dangLai:true})}
async function layToken(cu){
  const k=await auth.getSession()
  if(k.error&&(!k.error.status||k.error.status>=500||k.error.status===429)&&k.error.name!=='AuthSessionMissingError')
    throw Error('[DOC_PHIEN] Chưa đọc được phiên. Thử lại hoặc bấm Đăng nhập lại.')
  const token=k.data?.session?.access_token
  if(!token)throw loiPhien('[MAT_PHIEN] Cần đăng nhập lại.')
  // Tab khác có thể vừa cấp phiên mới. Dùng phiên đó trước.
  if(!cu||cu!==token)return token
  const moi=await auth.refreshSession()
  if(moi.error&&(moi.error.status>=500||moi.error.status===429||moi.error.name==='AuthRetryableFetchError'))
    throw Error('[KET_NOI_GIA_HAN] Chưa gia hạn được. Thử lại sau.')
  if(moi.error||!moi.data?.session?.access_token)
    throw loiPhien('[GIA_HAN] Không gia hạn được phiên. Hãy đăng nhập lại.')
  return moi.data.session.access_token
}
async function goi(payload){
 const ac=new AbortController();boDieuKhien=ac
 const timer=setTimeout(()=>ac.abort(),65000)
 try{
  let token=await layToken()
  for(let i=0;i<2;i++){
   if(dung)throw Error('Đã dừng')
   const r=await fetch('/api/online/session',{method:'POST',signal:ac.signal,cache:'no-store',
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
    body:JSON.stringify({action:'doc_tem_ke_v1',...payload})})
   const j=await r.json().catch(()=>null)
   if(r.status===401&&i===0){token=await layToken(token);continue}
   if(r.status===401)throw loiPhien(j?.error||'Hãy đăng nhập lại.')
   if(!r.ok)throw Error(j?.error||'HTTP '+r.status)
   if(payload.chi_kiem_tra?j?.phien_hop_le!==true:j?.phien_ban!==12||!Array.isArray(j?.tem))
    throw Error('Chưa cập nhật đủ tệp máy chủ V1.2.')
   return j
  }
 }finally{clearTimeout(timer);boDieuKhien=null}
}
async function xuLy(kiem){
 if(dangXuLy||doiDangNhap||(!kiem&&!anh))return
 const id=lan
 dangXuLy=true;dung=false;ban(true)
 try{
  if(kiem){await goi({chi_kiem_tra:true});baoPhien('Phiên đăng nhập hợp lệ.');return}
  daQuet=true
  for(let i=0;i<vung.length;i++){
   if(dung||id!==lan)break
   if(ketVung[i])continue
   tin('Bước 1/2 · Đang đọc vùng '+(i+1)+'/6. Giữ màn hình mở.');tienDo()
   const j=await goi({che_do:'vung',anh:catAnh(vung[i])})
   if(id!==lan)break
   ketVung[i]=j.tem.map(t=>({...t,b:toaDo(t.b,vung[i]),vung:i}))
   nhatKy.push({buoc:'vung',i,model:j.model,ketqua:j.tem,gio:new Date().toISOString()})
   tem=ghep(ketVung.flatMap(x=>x||[]));ve()
  }
  if(dung||id!==lan)return
  if(!daGhep){tem=ghep(ketVung.flatMap(x=>x||[]));daGhep=true}
  while(tem.some(t=>!t.kiem)&&!dung&&id===lan){
   const nhom=tem.filter(t=>!t.kiem).slice(0,6)
   let imgs=[],tong=0
   for(const t of nhom){
    const data=catAnh(t.b,1000,.08)
    if(imgs.length&&tong+data.length>3400000)break
    imgs.push({id:t.id,anh:data});tong+=data.length
   }
   tin('Bước 2/2 · Đọc lại tem '+imgs.map(x=>'#'+x.id).join(', '));tienDo()
   const j=await goi({che_do:'kiem',anh_tem:imgs})
   if(id!==lan)break
   if(j.tem.length!==imgs.length||imgs.some(x=>j.tem.filter(t=>t.id===x.id).length!==1))
     throw Error('Kết quả kiểm tra thiếu ID tem. Bấm Tiếp tục.')
   for(const r of j.tem)tem.find(t=>t.id===r.id).kiem=r
   nhatKy.push({buoc:'kiem',model:j.model,ketqua:j.tem,gio:new Date().toISOString()});ve()
  }
  if(id===lan&&!dung)tin('Đã đọc xong. Chọn mã và size, chạm tem để đối chiếu hai lượt đọc. Tải kết quả để lưu lần kiểm tra này.')
 }catch(e){
  if(id!==lan)return
  const msg=dung?'Đã dừng. Các vùng hoàn tất được giữ lại.':e.name==='AbortError'?'Quá thời gian. Bấm Tiếp tục để đọc phần còn lại.':e.message
  tin(msg,true)
  nhatKy.push({loi:msg,gio:new Date().toISOString()})
  if(e.dangLai)moDangNhap(msg)
 }finally{
  dangXuLy=false;ban(false);ve()
  if(dung)tin('Đã dừng. Bấm Tiếp tục để đọc phần còn lại.')
 }
}
for(const [id,input] of [['chup','may'],['chon','tep']]){
  el(id).onclick=()=>el(input).click()
  el(input).onchange=e=>{const f=e.target.files[0];e.target.value='';nap(f)}
}
el('ma').value=new URLSearchParams(location.search).get('masp')||''
el('ma').oninput=()=>{size=null;ve()}
el('dung').onclick=()=>{dung=true;boDieuKhien?.abort()}
el('xuat').onclick=taiBaoCao
el('lamlai').onclick=()=>{
 if(!anh||!confirm('Đọc lại toàn bộ sẽ gọi Gemini lại và bỏ kết quả hiện tại trên trang. Đã tải kết quả nếu cần so sánh?'))return
 tem=[];ketVung=[];daGhep=false;daQuet=false;nhatKy=[];size=null;ve();xuLy(false)
}
el('kiemtra').onclick=()=>xuLy(true)
el('danglai').onclick=()=>moDangNhap('Xác nhận lại tài khoản trên trang này.')
el('quet').onclick=()=>xuLy(false);el('xoa').onclick=xoa;ve()
try{
  const m=await import('./authModule.js')
  auth=m.getSupabaseClient().auth
  let chuAnh=''
  m.khoiTaoDangNhapDungChung({tuDongKhoaCoSo:false,onLoginSuccess:(nv,ctx)=>{
    const nguoi=[ctx?.diadiem,nv?.manv,ctx?.session?.user?.id].join('|').toUpperCase()
    if(chuAnh&&chuAnh!==nguoi){xoa();el('ma').value=''}
    chuAnh=nguoi
    el('bao').hidden=true
    if(doiDangNhap){
      doiDangNhap=false
      tin('')
      baoPhien('Đã đăng nhập lại. '+(anh?'Ảnh vẫn còn. Bấm Quét ảnh.':'Bấm Kiểm tra phiên để xác nhận.'))
    }
  }})
  auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'&&el('bao').hidden&&!doiDangNhap)moDangNhap('Phiên đã đóng. Đăng nhập lại để tiếp tục.')})
}catch{el('bao').textContent='Không tải được đăng nhập. Kiểm tra kết nối và mở trang từ website Hoàn Tuyết.'}
