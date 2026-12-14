// SMART AUTH — chi ghi nho ma NV/email va co so; khong dung token Warehouse.
const KEY = 'ht_online_v2_thong_tin_dang_nhap';
const SOURCE='ht_online_v31_source';
const TRUST_HINT='ht_online_v31_trust_hint';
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
  const audit=window.HTOnlineAudit?.enabled?window.HTOnlineAudit:null;
  const name=action+(action==='tuong_tac_nhan_vien_v211'?'.'+String(args.op||''):'');
  const t=performance.now();if(audit)headers['X-HT-Online-Audit']='1';
  let res;try{res=await fetch(API,{method:'POST',headers,credentials:'same-origin',cache:'no-store',signal:signal||undefined,body:JSON.stringify({action,args})});}catch(e){audit?.api(name,performance.now()-t,0,'',0);throw e;}
  const h=performance.now();const body=await res.json().catch(()=>({}));
  audit?.api(name,performance.now()-t,res.status,res.headers.get('Server-Timing'),performance.now()-h);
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
 const proof=maXacNhan;if(!proof)return;
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),8000);
 try{await request('dang_xuat_online_v2',{},ctrl.signal,proof);}
 finally{clearTimeout(timer);}
 maXacNhan='';restarting=true;store(localStorage,TRUST_HINT,null);closeSensitiveView();
}
export function khoiTaoDangNhapOnlineV2(onLogin){
  const form=$('online-login-form'),panel=$('online-login-panel'),identifier=$('online-login-id'),password=$('online-login-password'),branch=$('online-login-cs'),remember=$('online-login-remember'),trusted=$('online-login-trusted'),submit=$('online-login-submit'),status=$('online-login-status'),toggle=$('online-login-show');
  const saved=parse(read(localStorage,KEY))||{};
  // Go y tu menu hien tai, sau do toi tai khoan Online da ghi nho. Chi goi y — khong xac thuc ngam.
  const menuManv=safeText(read(sessionStorage,'manv')||read(localStorage,'manv'));
  const menuBranch=read(sessionStorage,'diadiem')||read(localStorage,'diadiem');
  const menuKind=read(sessionStorage,'auth_kind')||read(localStorage,'auth_kind');
  const menuEmail=menuKind==='admin'?safeText(read(localStorage,'last_login_email')||read(sessionStorage,'last_login_email')):'';
  const transfer=parse(read(sessionStorage,'ht_online_v2_transfer'));
  const fromSearch=new URLSearchParams(location.search).has('transfer');
  const source=parse(read(sessionStorage,SOURCE));const freshSource=source&&Date.now()-source.at<3600000?source:null;
  const transferManv=fromSearch?safeText(transfer?.manv):safeText(freshSource?.manv);
  identifier.value=transferManv||menuEmail||menuManv||safeText(saved.identifier);
  branch.value=csHopLe(freshSource?.cs)?freshSource.cs:csHopLe(menuBranch)?menuBranch:csHopLe(saved.cs)?saved.cs:'cs1';
  remember.checked=saved.remember!==false;
  password.value='';
  const notice=read(sessionStorage,NOTICE);store(sessionStorage,NOTICE,null);
  if(notice){status.textContent=notice;status.className='online-login-status loi';}
  closeSensitiveView();panel.hidden=false;
  let busy=false;trusted.checked=false;
  toggle.addEventListener('click',()=>{const show=password.type==='password';password.type=show?'text':'password';toggle.textContent=show?'Ẩn':'Hiện';toggle.setAttribute('aria-pressed',String(show));});
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(busy||restarting)return;
    const id=identifier.value.trim(),cs=branch.value,pw=password.value;
    if(!id||!pw||!csHopLe(cs)){status.textContent='Vui lòng nhập đầy đủ tài khoản, mật khẩu và cơ sở.';status.className='online-login-status loi';return;}
    busy=true;submit.disabled=true;identifier.readOnly=true;password.readOnly=true;branch.disabled=true;toggle.disabled=true;remember.disabled=true;trusted.disabled=true;
    status.textContent='Đang xác thực tài khoản…';status.className='online-login-status';
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),25000);
    let confirmed=false;
    try{
      const result=await request('dang_nhap_online_v2',{identifier:id,password:pw,diadiem:cs,trusted:trusted.checked},ctrl.signal);
      if(!/^[0-9a-f]{64}$/.test(result?.ma_xac_nhan||''))throw new Error('Server chưa trả phiên Online hợp lệ. Vui lòng kiểm tra bản cập nhật API.');
      // Kiểm tra cookie mới thật sự hoạt động trước khi tải bất kỳ giỏ/phòng nào.
      maXacNhan=result.ma_xac_nhan;
      const user=await request('identity_v2',{},ctrl.signal,maXacNhan);
      if(!user?.id||!user.manv||user.id!==result.tai_khoan?.id||user.manv!==result.tai_khoan?.manv||user.cs!==cs||user.cs!==result.tai_khoan?.cs||(!id.includes('@')&&user.manv.toUpperCase()!==id.toUpperCase()))throw new Error('Danh tính phiên Online không khớp tài khoản vừa đăng nhập. Vui lòng thử lại.');
      if(trusted.checked)store(localStorage,TRUST_HINT,'1');else store(localStorage,TRUST_HINT,null);
      store(sessionStorage,SOURCE,null);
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
    }finally{clearTimeout(timer);busy=false;submit.disabled=false;identifier.readOnly=false;password.readOnly=false;branch.disabled=false;toggle.disabled=false;remember.disabled=false;trusted.disabled=false;}
  });
  // Khong luu proof hay mat khau. Cookie HttpOnly duoc server xac minh moi lan mo.
  // Chi goi khi da bat tin cay tren origin nay, tranh them round-trip cho may dung chung.
  if(read(localStorage,TRUST_HINT)==='1'&&!notice){
    busy=true;submit.disabled=true;panel.hidden=true;$('loading').hidden=false;$('loading').textContent='Đang khôi phục phiên Online…';
    const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000);
    void (async()=>{let confirmed=false;try{
      const result=await request('khoi_phuc_online_v2',{manv:transferManv||'',cs:freshSource?.cs||''},ctrl.signal);
      if(!/^[0-9a-f]{64}$/.test(result?.ma_xac_nhan||'')||!result.tai_khoan?.id||!result.tai_khoan?.trusted)throw new Error('Phiên thiết bị không hợp lệ.');
      maXacNhan=result.ma_xac_nhan;confirmed=true;store(sessionStorage,SOURCE,null);panel.hidden=true;await onLogin(result.tai_khoan);
    }catch(e){if(confirmed){$('loading').textContent='Đã xác thực nhưng chưa tải được Online: '+e.message;}else{maXacNhan='';panel.hidden=false;$('loading').hidden=true;closeSensitiveView();status.textContent=e.status===401?'Phiên thiết bị hết hạn. Vui lòng đăng nhập lại.':e.message||'Không khôi phục được phiên.';status.className='online-login-status loi';if(e.status===401)store(localStorage,TRUST_HINT,null);}}
    finally{clearTimeout(timer);busy=false;submit.disabled=false;}})();
  }
  // Khoi phuc tab tu back-forward cache cung phai xac nhan lai, khong hien du lieu cu.
  window.addEventListener('pagehide',()=>{closeSensitiveView();maXacNhan='';});
  window.addEventListener('pageshow',e=>{if(e.persisted){restarting=true;location.reload();}});
}
