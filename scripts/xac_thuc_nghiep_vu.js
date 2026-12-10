// V2.13.1A.2B - browser. Does not issue or store an authentication session.
export async function xacThucNghiepVu(manv,password,mucDich,diadiem,loai) {
  const cs=diadiem==='cs2'?'cs2':diadiem==='cs1'?'cs1':(location.pathname.toLowerCase().includes('cs2')||localStorage.getItem('diadiem')==='cs2'?'cs2':'cs1');
  let resp,data;
  try {
    resp=await fetch('/api/login-cs1',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({hanhdong:'xac_thuc_nghiep_vu',manv,passwordNV:password,muc_dich:mucDich,diadiem:cs,loai})});
    data=await resp.json();
  }catch{throw Error('Không kết nối được máy chủ xác thực.');}
  if(!resp.ok||data?.ok!==true||!data.nhanvien)throw Error(data?.error||'Xác thực không thành công.');
  return data.nhanvien;
}
export function hoiMatKhauNghiepVu(manv) {
  return new Promise(resolve=>{
    const dialog=document.createElement('dialog');
    dialog.style.cssText='border:1px solid #cbd5e1;border-radius:12px;padding:20px;width:min(360px,90vw);font:16px Arial;z-index:2147483647';
    const form=document.createElement('form');form.method='dialog';
    const label=document.createElement('label');label.textContent='Nhập lại mật khẩu của '+manv;label.style.display='block';
    const input=document.createElement('input');input.type='password';input.autocomplete='current-password';input.required=true;input.maxLength=256;input.style.cssText='width:100%;box-sizing:border-box;padding:10px;margin:12px 0';label.append(input);
    const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Hủy';cancel.style.marginRight='12px';
    const ok=document.createElement('button');ok.type='submit';ok.textContent='Xác nhận';
    form.append(label,cancel,ok);dialog.append(form);document.body.append(dialog);
    let done=false;const finish=v=>{if(done)return;done=true;input.value='';dialog.close();dialog.remove();resolve(v);};
    cancel.onclick=()=>finish(null);dialog.addEventListener('cancel',e=>{e.preventDefault();finish(null);});
    form.addEventListener('submit',e=>{e.preventDefault();finish(input.value);});
    if(typeof dialog.showModal!=='function'){dialog.remove();resolve(null);return;}
    dialog.showModal();input.focus();
  });
}
