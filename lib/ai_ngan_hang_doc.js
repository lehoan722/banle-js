// Server-side read adapter for later V3.4C/D integration. Not called by production chat in V3.4B.
import {docChinhSachCuaHang,QUY_TAC_CHINH_SACH} from './ai_chinh_sach.js';
import {redactPII} from './online_ai_helpers.js';
export async function docTriThucDaDuyet(client,{tu=0,so=100,intentCRM='',pham_vi='tat_ca',chu_de_chinh_sach=null}={}){
 if(!Number.isSafeInteger(tu)||tu<0||!Number.isSafeInteger(so)||so<1||so>100)throw new Error('Trang tri thức không hợp lệ');
 const p=client.rpc('ai_doc_ngan_hang_v34b',{p_tu:tu,p_so:so});
 const intents=new Set(['stock','size','price','images','policy','general']);
 const crm=intentCRM!=='policy'&&intents.has(intentCRM)?client.from('online_ai_tuvan_history').select('question_redacted,final_answer,intent').eq('approved_for_knowledge',true).eq('feedback','tot').eq('intent',intentCRM).order('approved_at',{ascending:false}).limit(10):Promise.resolve({data:[],error:null});
 const [a,b,chinhSach]=await Promise.all([p,crm,docChinhSachCuaHang(client,{pham_vi,chu_de:chu_de_chinh_sach})]);if(a.error||b.error)throw new Error('Không đọc được tri thức đã duyệt');
 // Only fields needed for retrieval. No user, cart, owner identifiers or original conversation.
 // redactPII is only a first pass; full privacy/output gates must be implemented before sending to Gemini.
 return {chinh_sach_cua_hang:chinhSach,quy_tac_chinh_sach:QUY_TAC_CHINH_SACH,ngan_hang:(a.data||[]).filter(x=>x.trang_thai==='da_duyet').map(({ma_cau,nhom_nghiep_vu,cau_hoi,bien_the,cau_tra_loi,nghiep_vu,nhom_hang,du_lieu_can,kiem_tra,can_xac_nhan_chinh_sach,can_gemini,phien_ban,trang_thai})=>({ma_cau,nhom_nghiep_vu,cau_hoi,bien_the,cau_tra_loi,nghiep_vu,nhom_hang,du_lieu_can,kiem_tra,can_xac_nhan_chinh_sach,can_gemini,phien_ban,trang_thai})),crm:(b.data||[]).map(x=>({nguon:'crm_da_duyet',intent:x.intent,cau_hoi:redactPII(x.question_redacted),cau_tra_loi:redactPII(x.final_answer)})).filter(x=>x.cau_hoi&&x.cau_tra_loi)};
}
