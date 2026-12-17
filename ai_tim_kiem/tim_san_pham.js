import {taoBoMayTimKiem} from './bo_may_tim_van_ban.js?v=smart13';
import {taoVector} from './siglip_trinh_duyet.js?v=smart13';
export function taoTimKiem(db){return taoBoMayTimKiem({db,taoVector});}
export async function docNhomHienHanh(db,cs,configVersion){const {data,error}=await db.rpc('tim_kiem_ai_nhom_v13',{p_diadiem:cs,p_config_version:configVersion});if(error)throw error;return data||[];}
export async function locNhom(db,{vectors=null,cs,size='',nhom='',nhomAi=[],form='',mau='',mode='similar',ref=0,offset=0,limit=40,configVersion,denNgay}){
 if(!nhomAi.length)throw Error('Chưa xác định nhóm hàng.');
 const common={p_vectors:vectors,p_diadiem:cs,p_nhomhang:nhom||'',p_size:size||'',p_form:form||null,p_mausac:mau||null,p_offset:offset,p_limit:limit,p_config_version:configVersion,p_nhom_ai:nhomAi};
 const {data,error}=await db.rpc(mode==='discount'?'tim_kiem_ai_giam_gia_nhom_v13':'tim_kiem_ai_loc_nhom_v13',mode==='discount'?{...common,p_den_ngay:denNgay}:{...common,p_mode:mode,p_reference_price:Number(ref||0),p_source_masp:null});if(error)throw error;return data||[];
}
