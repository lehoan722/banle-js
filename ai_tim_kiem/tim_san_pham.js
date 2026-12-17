import {taoBoMayTimKiem} from './bo_may_tim_van_ban.js?v=smart12';
import {taoVector} from './siglip_trinh_duyet.js?v=smart12';
export function taoTimKiem(db){return taoBoMayTimKiem({db,taoVector});}
export async function locUngVien(db,{candidates,cs,size='',nhom='',nhomAi=[],form='',mau='',mode='similar',ref=0,offset=0,limit=40,configVersion,denNgay,hybrid=false}){
 const common={p_ung_vien:candidates===null?null:candidates.map(x=>hybrid?({masp:x.masp,tang:x.tang}):({masp:x.masp})),p_diadiem:cs,p_nhomhang:nhom||'',p_size:size||'',p_form:form||null,p_mausac:mau||null,p_offset:offset,p_limit:limit,p_config_version:configVersion,p_nhom_ai:nhomAi};
 const {data,error}=await db.rpc(hybrid?(mode==='discount'?'tim_kiem_ai_giam_gia_v12':'tim_kiem_ai_loc_ung_vien_v12'):(mode==='discount'?'tim_kiem_ai_giam_gia_v2':'tim_kiem_ai_loc_ung_vien_v2'),mode==='discount'?{...common,p_den_ngay:denNgay}:{...common,p_mode:mode,p_reference_price:Number(ref||0),p_source_masp:null});if(error)throw error;return data||[];
}

export async function xepHangKetHop(db,{nhomChinh,nhomHoatDong,candidates,vectors,configVersion}){
 if(!nhomChinh.length||!vectors?.length)throw Error('Thiếu nhóm hoặc vector để xếp hạng Hybrid.');
 const {data,error}=await db.rpc('tim_kiem_ai_cham_diem_vector_v2',{p_nhom_chinh:nhomChinh,p_nhom_hoat_dong:nhomHoatDong,p_ung_vien:candidates.map(x=>x.masp),p_vectors:vectors,p_config_version:configVersion});
 if(error)throw error;
 if(!data||!Array.isArray(data.ung_vien)||data.ung_vien.length>20000)throw Error('Kết quả Hybrid không hợp lệ hoặc vượt giới hạn an toàn.');
 return data;
}
