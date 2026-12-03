// SMART AUTH — chi ghi nho ma NV/email va co so; khong dung token Warehouse.
const KEY = 'ht_online_v2_thong_tin_dang_nhap';
const NOTICE = 'ht_online_v2_ly_do_dang_nhap_lai';
const API = '/api/online/session';
let maXacNhan = '', restarting = false;
const $ = id => document.getElementById(id);
const read = (storage,key) => { try { return storage.getItem(key); } catch { return null; } };
const store = (storage,key,val) => { try { if(val===null) storage.removeItem(key); else storage.setItem(key,val); } catch {} };
const parse = text => { try { return JSON.parse(text || 'null'); } catch { return null; } };
const csHopLe = x => ['cs1','cs2'].includes(x);
const safeText = s => String(s ?? '').trim().slice(0,254);

async function request(action,args={},signal=null,proof='') {
  const headers = {'Content-Type':'application/json'};
  if(proof)headers['X-HT-Online-V2']=proof;
  const res=await fetch(API,{method:'POST',headers,credentials:'same-origin',cache:'no-store',signal:signal||undefined,body:JSON.stringify({action,args})});
  const body=await res.json().catch(()=>({}));
  if(!res.ok)throw Object.assign(new Error(body.error||`Không kết nối được Online (HTTP ${res.status}).`),{status:res.status,code:body.code||''});
  return body.data;
}
function closeSensitiveView(){
  $('app').hidden=true;$('online-account-bar').hidden=true;$('online-account').textContent='';
  const viewer=$('online-image-viewer');if(viewer)viewer.hidden=true;
  for(const d of document.querySelectorAll('dialog[open]'))d.close();
}
export function phienOnlineConHieuLuc(){return !!maXacNhan&&!restarting;}
export async function goiApiOnlineV2(action,args={},signal=null){
  if(!phienOnlineConHieuLuc())throw new Error('Vui lòng đăng nhập Online V2.');
  try{return await request(action,args,signal,maXacNhan);}
  catch(e){
    // Chi ket thuc phien neu loi xac thuc; khong thoat khi thieu quyen mot gio/phong.
    if(e.code==='ONLINE_AUTH_PHIEN'||((e.status===401||e.status===403)&&e.code?.startsWith('ONLINE_AUTH_'))){
      if(!restarting){
        restarting=true;maXacNhan='';closeSensitiveView();
        store(sessionStorage,NOTICE,e.message);
        window.dispatchEvent(new Event('ht-online-v2-het-phien'));
        location.reload();
      }
    }
    throw e;
  }
}
export async function thoatOnlineV2(){
  const proof=maXacNhan;maXacNhan='';restarting=true;closeSensitiveView();
  if(proof){
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),3500);
    try{await request('dang_xuat_online_v2',{},ctrl.signal,proof);}catch{}finally{clearTimeout(timer);}
  }
}
export function khoiTaoDangNhapOnlineV2(onLogin){
  const form=$('online-login-form'),panel=$('online-login-panel'),identifier=$('online-login-id'),password=$('online-login-password'),branch=$('online-login-cs'),remember=$('online-login-remember'),submit=$('online-login-submit'),status=$('online-login-status'),toggle=$('online-login-show');
  const saved=parse(read(localStorage,KEY))||{};
  // Go y tu menu hien tai, sau do toi tai khoan Online da ghi nho. Chi goi y — khong xac thuc ngam.
  const menuManv=safeText(read(sessionStorage,'manv')||read(localStorage,'manv'));
  const menuBranch=read(sessionStorage,'diadiem')||read(localStorage,'diadiem');
  const menuKind=read(sessionStorage,'auth_kind')||read(localStorage,'auth_kind');
  const menuEmail=menuKind==='admin'?safeText(read(localStorage,'last_login_email')||read(sessionStorage,'last_login_email')):'';
  const transfer=parse(read(sessionStorage,'ht_online_v2_transfer'));
  const fromSearch=new URLSearchParams(location.search).has('transfer');
  const transferManv=fromSearch?safeText(transfer?.manv):'';
  identifier.value=transferManv||menuEmail||menuManv||safeText(saved.identifier);
  branch.value=csHopLe(menuBranch)?menuBranch:csHopLe(saved.cs)?saved.cs:'cs1';
  remember.checked=saved.remember!==false;
  password.value='';
  const notice=read(sessionStorage,NOTICE);store(sessionStorage,NOTICE,null);
  if(notice){status.textContent=notice;status.className='online-login-status loi';}
  closeSensitiveView();panel.hidden=false;
  let busy=false;
  toggle.addEventListener('click',()=>{const show=password.type==='password';password.type=show?'text':'password';toggle.textContent=show?'Ẩn':'Hiện';toggle.setAttribute('aria-pressed',String(show));});
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(busy||restarting)return;
    const id=identifier.value.trim(),cs=branch.value,pw=password.value;
    if(!id||!pw||!csHopLe(cs)){status.textContent='Vui lòng nhập đầy đủ tài khoản, mật khẩu và cơ sở.';status.className='online-login-status loi';return;}
    busy=true;submit.disabled=true;identifier.readOnly=true;password.readOnly=true;branch.disabled=true;toggle.disabled=true;remember.disabled=true;
    status.textContent='Đang xác thực tài khoản…';status.className='online-login-status';
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),25000);
    let confirmed=false;
    try{
      const result=await request('dang_nhap_online_v2',{identifier:id,password:pw,diadiem:cs},ctrl.signal);
      if(!/^[0-9a-f]{64}$/.test(result?.ma_xac_nhan||''))throw new Error('Server chưa trả phiên Online hợp lệ. Vui lòng kiểm tra bản cập nhật API.');
      // Kiểm tra cookie mới thật sự hoạt động trước khi tải bất kỳ giỏ/phòng nào.
      maXacNhan=result.ma_xac_nhan;
      const user=await request('identity_v2',{},ctrl.signal,maXacNhan);
      if(!user?.id||!user.manv||user.id!==result.tai_khoan?.id||user.manv!==result.tai_khoan?.manv||user.cs!==cs||user.cs!==result.tai_khoan?.cs||(!id.includes('@')&&user.manv.toUpperCase()!==id.toUpperCase()))throw new Error('Danh tính phiên Online không khớp tài khoản vừa đăng nhập. Vui lòng thử lại.');
      if(remember.checked)store(localStorage,KEY,JSON.stringify({identifier:id,cs,remember:true}));else store(localStorage,KEY,JSON.stringify({remember:false}));
      password.value='';password.type='password';toggle.textContent='Hiện';toggle.setAttribute('aria-pressed','false');
      status.textContent='';panel.hidden=true;confirmed=true;
      await onLogin(user);
    }catch(e){
      if(confirmed){
        // Loi tai du lieu sau khi xac thuc: khong tu dang nhap lai/khong doi tai khoan.
        const loading=$('loading');loading.hidden=false;loading.textContent='Đã xác thực, nhưng chưa tải được dữ liệu Online: '+(e.message||e);
      }else{
        maXacNhan='';password.value='';panel.hidden=false;closeSensitiveView();
        status.textContent=e.name==='AbortError'?'Kết nối quá thời gian chờ. Vui lòng thử đăng nhập lại.':e.message||'Đăng nhập không thành công.';status.className='online-login-status loi';
      }
    }finally{clearTimeout(timer);busy=false;submit.disabled=false;identifier.readOnly=false;password.readOnly=false;branch.disabled=false;toggle.disabled=false;remember.disabled=false;}
  });
  // Khoi phuc tab tu back-forward cache cung phai xac nhan lai, khong hien du lieu cu.
  window.addEventListener('pagehide',()=>{closeSensitiveView();maXacNhan='';});
  window.addEventListener('pageshow',e=>{if(e.persisted){restarting=true;location.reload();}});
}
