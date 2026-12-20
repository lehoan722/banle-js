// Cache chi trong RAM; khong ghi thong tin hoi thoai vao localStorage.
export function taoLichSu(){
 let older=[],latest=[],more=true,loaded=false;
 const key=m=>String(m.id);
 const merge=(a,b)=>[...new Map([...a,...b].map(m=>[key(m),m])).values()].sort((x,y)=>BigInt(x.id)<BigInt(y.id)?-1:BigInt(x.id)>BigInt(y.id)?1:0);
 return {
  capNhat(list){if(latest.length&&list.length&&!list.some(m=>latest.some(x=>key(x)===key(m)))){older=[];more=true;loaded=false;}else if(loaded&&list.length){older=merge(older,latest.filter(m=>BigInt(m.id)<BigInt(list[0].id))).slice(-1000);}latest=list;return merge(older,latest);},
  them(data){older=merge(data.messages||[],older).slice(-1000);more=!!data.con_tin_cu;loaded=true;return merge(older,latest);},
  danhSach(){return merge(older,latest);},
  coTheTai(){return more&&latest.length>0&&(loaded||latest.length>=100)&&older.length<1000;},
  gioiHan(){return older.length>=1000;}
 };
}
export function nhomTheSanPham(root,doc=false){
 const nodes=[...root.children];let group=[];
 function flush(){if(group.length>(doc?0:1)){const box=document.createElement('div');box.className='ht313b-nhom';box.dataset.mid=group[0].dataset.mid;const label=document.createElement('div');label.className='ht313b-nhom-label';label.textContent=doc?group.length+' mẫu · '+group[0].dataset.gon:group.length+' mẫu gợi ý · Vuốt ngang';const strip=document.createElement('div');strip.className='ht313b-vuot';strip.tabIndex=0;strip.setAttribute('aria-label','Danh sách mẫu gợi ý');group[0].before(box);box.append(label,strip);for(const n of group)strip.append(n);}group=[];}
 for(const n of nodes){if(n.dataset.aiCard==='1'){if(group.length&&(group.length>=10||n.dataset.gon!==group[0].dataset.gon||Math.abs(Number(n.dataset.time)-Number(group[0].dataset.time))>1500))flush();group.push(n);}else flush();}flush();
}
export const canNhanVien=r=>!!r.is_open&&['can_nhan_vien','het_han_muc'].includes(r.ai_trang_thai);

// Unknown source on older messages must not be guessed.
const nhanNguonAI=Object.freeze({hub_siglip:'Search Hub AI · SigLIP',hub_v2:'Search Hub AI · V2',hub:'Search Hub AI',gemini:'Gemini + AI Hoàn Tuyết',gemini_hub:'Gemini + Search Hub AI',chinh_sach:'AI Chính sách Hoàn Tuyết',ai_shop:'AI Hoàn Tuyết'});
export const tenNguonAI=m=>Object.hasOwn(nhanNguonAI,m?.nguon_ai)?nhanNguonAI[m.nguon_ai]:'AI Hoàn Tuyết (chưa lưu nguồn)';
