const el=id=>document.getElementById(id)
let tem=[],size=null,anh='',daQuet=false,auth
const chuan=s=>s.toUpperCase().replace(/\s/g,'')
const tin=(s,loi=false)=>{el('tin').textContent=s;el('tin').classList.toggle('loi',loi)}
function nut(cha,ten,fn){
  const n=document.createElement('button')
  n.textContent=ten;n.onclick=fn;el(cha).append(n);return n
}
function nhan(t){return (t.size?'Size '+t.size:'Chưa rõ size')+(t.mo?' ?':'')}
function phong(t){
  const a=el('anh'),c=el('cat'),w=a.naturalWidth,h=a.naturalHeight
  const [y,x,v,u]=t.b
  const dx=Math.max(12,(u-x)*.35),dy=Math.max(15,(v-y)*.8)
  const l=Math.max(0,x-dx)*w/1000,top=Math.max(0,y-dy)*h/1000
  const rw=Math.min(w,(u+dx)*w/1000)-l,rh=Math.min(h,(v+dy)*h/1000)-top
  c.width=Math.max(1,Math.round(rw));c.height=Math.max(1,Math.round(rh))
  c.getContext('2d').drawImage(a,l,top,rw,rh,0,0,c.width,c.height)
  el('ten').textContent=t.ma+' · '+nhan(t)+(t.mo?' · Kiểm tra lại tem':'')
  el('phong').showModal()
}
function ve(){
  const q=chuan(el('ma').value),ds=tem.filter(t=>chuan(t.ma).startsWith(q))
  const sizes=[...new Set(ds.map(t=>t.size))].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}))
  if(!sizes.includes(size))size=null
  for(const id of ['size','dau','ds'])el(id).replaceChildren()
  for(const s of [null,...sizes]){
    const mo=s&&ds.filter(t=>t.size===s).some(t=>t.mo)
    const n=nut('size',s===null?'Mọi size':s?s+(mo?'?':''):'Chưa rõ',()=>{size=s;ve()})
    n.setAttribute('aria-pressed',String(s===size))
  }
  const ketQua=ds.filter(t=>size===null||t.size===size)
  el('dem').textContent=daQuet?ketQua.length+' hộp khớp · '+tem.length+' tem đã đọc':anh?'Ảnh đã sẵn sàng. Bấm Quét ảnh.':'Chọn hoặc chụp ảnh kệ để bắt đầu.'
  el('goiy').textContent=!daQuet?'Chụp thẳng mặt tem, đủ sáng. Nếu kệ rộng, chụp từng phần.':
    !ketQua.length?'Chưa thấy mã phù hợp. Thử rút ngắn đầu mã, xóa bộ lọc hoặc chụp gần hơn.':
    'Chạm khung hoặc dòng bên dưới để xem tem. Màu vàng và dấu ? là kết quả cần kiểm tra. AI có thể đọc sai hoặc bỏ sót.'
  for(const t of ketQua){
    const [y,x,v,u]=t.b,title=t.ma+' · '+nhan(t)
    const n=nut('dau','',()=>phong(t));n.setAttribute('aria-label',title)
    n.className='tem'+(t.mo?' mo':'')+(x<300?' phai':'')
    Object.assign(n.style,{left:x/10+'%',top:y/10+'%',width:(u-x)/10+'%',height:(v-y)/10+'%'})
    const s=document.createElement('span');s.textContent=nhan(t);n.append(s)
    nut('ds',title,()=>phong(t))
  }
}
function ban(b){
  for(const id of ['chon','chup','xoa','kiemtra','danglai'])el(id).disabled=b
  el('quet').disabled=b||!anh
  el('quet').textContent=b?'Đang xử lý…':daQuet?'Quét lại':'Quét ảnh'
}
function xoa(){
  anh='';tem=[];size=null;daQuet=false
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
    let k=Math.min(1,2560/Math.max(a.naturalWidth,a.naturalHeight)),data=''
    for(let i=0;i<6;i++,k*=.82){
      c.width=Math.max(1,Math.round(a.naturalWidth*k));c.height=Math.max(1,Math.round(a.naturalHeight*k))
      c.getContext('2d').drawImage(a,0,0,c.width,c.height)
      data=c.toDataURL('image/jpeg',i===0 ? .94 : .87)
      if(data.length<3650000)break
    }
    c.width=1
    if(!data.startsWith('data:image/jpeg;base64,')||data.length>=3650000)throw Error()
    anh=data.split(',')[1];tem=[];size=null;daQuet=false
    el('anh').src=data;el('khung').hidden=el('xoa').hidden=false;tin('');ve()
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
async function gui(token,kiem,signal){
  const r=await fetch('/api/online/session',{method:'POST',signal,cache:'no-store',
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
    body:JSON.stringify({action:'doc_tem_ke_v1',...(kiem?{chi_kiem_tra:true}:{anh})})})
  const j=await r.json().catch(()=>null)
  return {r,j}
}
async function xuLy(kiem){
  if(dangXuLy||doiDangNhap||(!kiem&&!anh))return
  const id=lan
  dangXuLy=true;ban(true);baoPhien('Đang kiểm tra phiên…')
  if(!kiem)tin('Đang đọc tem. Giữ trang này mở…')
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),70000)
  try{
    let token=await layToken(),daDoi=false
    if(id!==lan)return
    let {r,j}=await gui(token,kiem,ac.signal)
    if(r.status===401&&id===lan){
      baoPhien('Đang làm mới phiên và thử lại một lần…')
      try{token=await layToken(token)}
      catch(e){e.message=(j?.error||'[401]')+' '+e.message;throw e}
      if(id!==lan)return
      daDoi=true
      ;({r,j}=await gui(token,kiem,ac.signal))
    }
    if(id!==lan)return
    if(r.status===401)throw loiPhien((j?.error||'[401] Phiên bị từ chối.')+' Hãy đăng nhập lại.')
    if(!r.ok)throw Error(j?.error||'Máy chủ trả về HTTP '+r.status)
    if(kiem?j?.phien_hop_le!==true:!Array.isArray(j?.tem))
      throw Error('[BAN_CAP_NHAT] Kiểm tra lại tệp lib/doc_tem_ke.js trên Vercel.')
    baoPhien(daDoi?'Đã khôi phục phiên.':'Phiên đăng nhập hợp lệ.')
    if(kiem)return
    tem=j.tem;daQuet=true;size=null;ve()
    tin('Đổi mã hoặc size để lọc ngay trên máy.'+(j.boQua?' Đã bỏ qua '+j.boQua+' dòng trùng hoặc lỗi.':''))
  }catch(e){
    if(id!==lan)return
    const s=e.name==='AbortError'?'Quá thời gian chờ. Hãy thử lại.':e.message
    baoPhien(s,true)
    if(!kiem)tin(daQuet?'Đang giữ kết quả lần trước.':'',true)
    if(e.dangLai)moDangNhap(s)
  }finally{
    clearTimeout(timer);dangXuLy=false;ban(false)
  }
}
for(const [id,input] of [['chup','may'],['chon','tep']]){
  el(id).onclick=()=>el(input).click()
  el(input).onchange=e=>{const f=e.target.files[0];e.target.value='';nap(f)}
}
el('ma').value=new URLSearchParams(location.search).get('masp')||''
el('ma').oninput=()=>{size=null;ve()}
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
