// Read only from the claimed room. Persist explicitly supplied measurements, not estimates.
// A user-edit/clear of the profile wins over earlier chat; don't rehydrate deleted measurements.
import {tachSoDo,clean} from './hoi_thoai_v14.js';
import {chuan} from '../../ai_tim_kiem/phan_tich_nhom_v13.js';
const other=/\b(?:be|vo|chong|con|ban|bo|me|ong|ba|nguoi)\s+(?:anh|em|toi|minh|chi|khac)\b|\b(?:mua tang|nguoi khac|con trai|con gai|mua cho ban|mua cho con|mua cho bo|mua cho me|mua cho vo|mua cho chong)\b/;
export const noiVeNguoiKhac=q=>other.test(chuan(q))||/\b(?:vo|chong|con|be|me|bo|ban|ong|ba) (?:cao|nang)\b/.test(chuan(q));
export function soDoRieng(q){
 const n=chuan(q);if(noiVeNguoiKhac(q)||/\b(?:khong phai|khong cao|khong nang|neu|gia su)\b/.test(n))return {};
 const v=tachSoDo(clean(q).replace(/[;,!?]+(?=\s|$)/g,' '));
 return v.ambiguous?{}:v.h;
}
export function lichSuKhachV15(job){
 return (job.hoi_thoai_khach||job.hoi_thoai||[]).filter(m=>m?.nguoi_gui==='customer'&&(!m.phong_id||m.phong_id===job.phong_id)&&String(m.id)!==String(job.tin_id));
}
export function boNhoV15(job){
 const base=(job.ho_so&&typeof job.ho_so==='object'&&!Array.isArray(job.ho_so))?job.ho_so:{};
 const patch={};
 // History may fill missing fields only before the first explicit profile save.
 if(!job.ho_so_cap_nhat_luc&&base.doi_tuong!=='nguoi_khac'){
  for(const m of lichSuKhachV15(job))for(const [k,v] of Object.entries(soDoRieng(m.noi_dung)))if(base[k]==null)patch[k]=v;
 }
 const current=base.doi_tuong==='nguoi_khac'?{}:soDoRieng(job.cau_hoi);
 // Last explicit correction wins. Don't copy another person's measurements into the profile.
 Object.assign(patch,current);
 return {ho_so:{...base,...patch},patch,current};
}
export const maChuan=x=>String(x??'').trim().toUpperCase();
export function maDaGuiV15(job){
 return new Set([...(job.ma_da_gui||[]).map(maChuan),...(job.hoi_thoai||[]).filter(m=>m.nguoi_gui==='staff').map(m=>maChuan(m.masp||m.the_san_pham?.masp))].filter(Boolean));
}
export const MAX_THE_V15=10;
export function locTheV15(cards,job){
 const used=maDaGuiV15(job);return (cards||[]).filter(x=>{const k=maChuan(x?.masp);if(!k||used.has(k))return false;used.add(k);return true;}).slice(0,MAX_THE_V15);
}
export function nguonTraLoiV15(out){
 if(!out?.answer)return null;
 if(out.policy)return 'chinh_sach';
 if(out.phanLoaiGemini)return 'gemini_hub';
 if(out.source==='hub_v15_siglip'||out.source==='hub_v14_siglip')return 'hub_siglip';
 if(['hub_v17_nhom','hub_v17_v2'].includes(out.source)||out.source==='hub_v15_v2'||out.source==='hub_v14_v2')return 'hub_v2';
 if(out.usage?.model)return out.source?.startsWith('gemini_hub')?'gemini_hub':'gemini';
 if(out.source?.startsWith('hub_'))return 'hub';
 return 'ai_shop';
}

// Source is looked up by the message IDs returned by the existing, authenticated RPC.
 // Never use a client-provided message or room ID to fetch sources.
const validSource=new Set(['hub_siglip','hub_v2','hub','gemini','gemini_hub','chinh_sach','ai_shop']);
export async function ganNguonTraLoiV15(db,data){
 if(!Array.isArray(data?.messages))return data;
 const messages=data.messages.filter(m=>m?.sender==='staff'&&m.do_ai_gui&&/^[1-9][0-9]{0,17}$/.test(String(m.id)));
 if(!messages.length)return data;
 try{
  const ids=[...new Set(messages.map(m=>String(m.id)))];
  const found=new Map();for(let i=0;i<ids.length;i+=100){
   const {data:rows,error}=await db.rpc('online_ai_nguon_tin_v15',{p_ids:ids.slice(i,i+100)}).abortSignal(AbortSignal.timeout(1500));
   if(error)throw error;for(const row of rows||[])if(validSource.has(row.nguon_ai))found.set(String(row.id),row.nguon_ai);
  }
  for(const m of messages)if(found.has(String(m.id)))m.nguon_ai=found.get(String(m.id));
 }catch(e){console.warn('[Online V1.5] CHUA_DOC_NGUON',e?.code||'TIMEOUT');}
 return data;
}
