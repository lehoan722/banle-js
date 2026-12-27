import {tuVanSmart19a} from '../online_ai_smartshop_v19a.js';
import {tachHanhDong19a} from '../../scripts/online_ai_hanh_dong_v19a.js';
import {yDinh20} from './phan_loai_v20.js';
import {ma,khop,macDinh,docQuyTac,co} from './quy_tac_v19.js';
import {dichDanh,hoiMau,traMa19,dap,soLuong} from './ton_mau_v19.js';
import {anhGanNhat,timAnh19} from './anh_v19.js';
import {viet,ho} from './ho_so_v17.js';
import {phoiDo18} from './tu_van_v18.js';
import {tuVanV17} from './tim_v17.js';
import {personal} from './hoi_thoai_v14.js';
import {docHoc} from './hoc_v16.js';
import {nguonTraLoiV15} from './bo_nho_v15.js';
export function rpc19(db,deadline){
 return async (name,args)=>{
  const ms=Math.min(6000,deadline-Date.now());
  if(ms<100)throw Error('TIMEOUT');
  const {data,error}=await db.rpc(name,args).abortSignal(AbortSignal.timeout(ms));
  if(error||data==null)throw Error(name);
  return data;
 };
}
const staff='Dạ, em chuyển yêu cầu này để nhân viên shop hỗ trợ anh nhé.';
export function doiChuDe19(txt){
 const q=viet(txt);
 if(/^chon kieu /.test(q))return true;
 if(/^(?:anh |toi |minh )?(?:size |sai )?(?:ao|quan|giay|dep) (?:thuong |hay )?(?:size |sai |la )?(?:\d{2}|[2-8]?xl|s|m|l)(?: (?:nhe|a))?$/.test(q))return false;
 if(/\b(gui them|gui tiep|bo khac|bo do khac|mau khac|xem tiep)\b/.test(q)&&!/\b(ao|quan|giay|dep|polo|so mi|jean|dam cuoi|di lam|di choi|du tiec|di tiec|mua dong|du lich)\b/.test(q))return false;
 if(/\b(phoi|mix|bo do|set do|dam cuoi|du tiec|di tiec)\b/.test(q))return true;
 if(/\b(mau nay|mau do|chiec nay|doi nay|san pham nay|ma nay|mau vua gui)\b/.test(q)&&!/\b(doi sang|tim khac|phoi|chon kieu)\b/.test(q))return false;
 return /\b(ao|quan|giay|dep|sandal|sneaker|polo|so mi|jean|jeans|len|khoac|bo ni|bo dai|bo coc)\b/.test(q)
   &&(!/\b(size|sai|co) (?:ao|quan|giay) (?:thuong |cu |cua )?\d/.test(q)||/\b(tim|gui|xem|chon|mau|doi sang|co hang)\b/.test(q))
   &&(!/^(?:anh |toi |minh )?(?:thuong |hay )?(?:di giay|mac ao|mac quan) (?:size |sai )?\d{2}$/.test(q));
}
export async function dieuPhoi19(db,job,deadline,ctx={}){
 const {c=macDinh,trace={},anh,gem,preview=false}=ctx;
 const rpc=ctx.rpc||rpc19(db,deadline);
 const t=String(job.cau_hoi||'').trim(),q=viet(t),old=job.tim_v17||{},sp=old.sp19;
 trace.y_dinh20=yDinh20(t);
 let ref=dichDanh(job);
 let common={...ctx,c,db,job,rpc,deadline,trace};
 const marker=t.match(/^Chọn kiểu ([a-z0-9_.-]{1,24}) .*?\[#(\d{1,18})\]$/i);
 if(marker&&!preview){
  const {data,error}=await db.from('online_tin_nhan').select('the_san_pham').eq('phong_id',job.phong_id).eq('id',marker[2]).eq('nguoi_gui','staff').eq('do_ai_gui',true).limit(1).abortSignal(AbortSignal.timeout(1600));
  if(error||ma(data?.[0]?.the_san_pham?.nhom_v17)!==ma(marker[1]))return dap('Em chưa kiểm tra được lựa chọn này. Anh chọn lại kiểu trong hội thoại giúp em nhé.');
  job={...job,cau_hoi:'Chọn kiểu '+marker[1]};common={...common,job};
 }
 if(!marker&&personal(t)&&!ref)return null;
 if(/\b(gap nhan vien|gap nguoi that|cho nhan vien|nhan vien tu van|chot don|giu hang|chuyen khoan|khieu nai)\b/.test(q))return dap(staff,{}, {handoff:true});
 const newTopic=doiChuDe19(t);
 if(sp&&!newTopic&&/^(co|vang|ok|dung roi|chot|lay luon|dong y|kiem tra giup anh|chot nhe)$/.test(q)&&!sp.pending)return dap('Dạ, em chuyển nhân viên kiểm tra mẫu '+sp.ref+(sp.raw?' size '+sp.raw:'')+' cho anh. Nếu đã có số liên hệ với shop, anh xác nhận dùng số đó hoặc nhắn số muốn được gọi lại nhé.',{sp19:sp},{handoff:true});
 if(sp?.pending&&/^(co|vang|ok|dung roi|dung|dung mau nay)$/.test(q))ref=sp.ref;
 const image=!ref&&!preview&&anhGanNhat(job);
 if(image&&(image!==sp?.photo||t.startsWith('[Ảnh mẫu]')||sp?.pending))return timAnh19(common,image);
 if(image&&sp?.photo===image&&!/\b(tuong tu|mau khac|gui them)\b/.test(q))ref=sp.ref;
 const rule=!marker&&!/^chon kieu /.test(q)&&khop(c.bai,q);
 if(rule)trace.bai=c.bai.indexOf(rule)+1;
 const colors=hoiMau(t)||rule?.loai==='mau';
 const follow=/\b(gui lai|xem lai|cho xem anh)\b/.test(q)||colors||rule?.loai==='ton'||/\b(con hang|con khong|con size|mau nay|gia bao nhieu|bao nhieu tien|gia the nao|con ko|lay \d|mua \d)\b/.test(q)||/^(?:size |sai |sz |co )?(?:\d\d|[2-8]xl|xxxl|xxl|xl|s|m|l)(?: (?:nhe|a|con khong))?$/.test(q);
 if(!ref&&!newTopic&&follow&&sp&&sp.gift===(ho.test(q)||job.ho_so?.doi_tuong==='nguoi_khac')&&!/\b(tim|gui them|chon kieu|goi y|doi sang)\b/.test(q))ref=sp.ref;
 if(ref&&!/\b(re hon|cao cap hon|so sanh|phoi do)\b/.test(q)){
  const resend=/\b(gui lai|xem lai|gui anh cua mau nay|cho xem anh)\b/.test(q)&&!newTopic;
  // Một ảnh nhận diện đã trả lời không trở thành lệnh gửi lại ở từng tin sau.
  const canPhoto=sp?.ref===ref&&sp.photo&&(resend||!sp.raw&&!sp.pending);
  return traMa19({...common,ref,mau:colors,photo:canPhoto?sp.photo:''});
 }
 if(ref)return null;
 if(rule?.loai==='nhan_vien')return dap(staff,{}, {handoff:true});
 if(rule?.loai==='tra_loi'&&!colors&&!/\b(gia|ton kho|con hang|het hang|con size|size nao)\b/.test(q))return dap(rule.dich,{},{source:'hoc_v19'});
 if(rule?.loai==='mau'||rule?.loai==='ton'||(!newTopic&&!old.gid&&/\b(mau gi|nhung mau nao|may mau|con hang khong)\b/.test(q)))return dap('Anh bấm “Hỏi mẫu này” ở sản phẩm cần tra hoặc nhắn mã để em kiểm tra nhé.');
 const bo19=rule?.loai==='phoi'?c.bo.find(x=>x.bat&&x.ten===rule.dich):null;
 const moreSame=!newTopic&&sp?.nhom&&!sp.pending&&/\b(gui them|gui tiep|mau khac|xem tiep|tuong tu)\b/.test(q)&&sp.gift===(ho.test(q)||job.ho_so?.doi_tuong==='nguoi_khac');
 const maNhom19=rule?.loai==='nhom'?ma(rule.dich):moreSame?ma(sp.nhom):'';
 // Chủ đề mới không kế thừa mã/ảnh hoặc bộ phối đang hỏi dở.
 const next={...job,tim_v17:newTopic?{...old,sp19:undefined,anh_id:undefined,phoi:undefined}:old,quyTac19:c,gioiHan19:c.gioi_han,bo19,maNhom19};
 if(moreSame&&/^(?:\d{2}|[2-8]?XL|XXL|XXXL|S|M|L)$/.test(sp.raw)&&!/\b(size|sai|sz|co)\s+(?:\d{2}|[2-8]?xl|s|m|l)\b/.test(q)){
   next.cau_hoi=t+' size '+sp.raw;
 }
 if(!rule&&!maNhom19&&!marker&&!/^chon kieu /.test(q)&&!personal(t)){
  const words=await docHoc(db);
  const learned=words.filter(w=>co(q,viet(w.cum_tu))).sort((a,b)=>b.cum_tu.length-a.cum_tu.length)[0];
  if(learned){
   const v=viet(learned.cum_tu);
   next.cau_hoi=(' '+q+' ').replace(' '+v+' ',' '+learned.nghia+' ').trim();
   trace.tu_dien=true;
  }
 }
 if(!maNhom19){
  const outfit=await phoiDo18(db,next,deadline,{gem,anh});
  if(outfit){trace.loai='Phối đồ';trace.dip=outfit.tim?.phoi?.dip;return outfit}
 }
 const out=await tuVanV17(db,next,deadline,anh);
 if(out){trace.loai='Tìm nhanh V2';trace.nhom=out.tim?.code||out.tim?.gid;return out}
 if(maNhom19)return dap('Anh nhắn lại size hoặc chọn kiểu để em tra mẫu phù hợp nhé.');
 return null;
}
export function tomTat(trace,out){
 return {...trace,nguon:out?.source||'Không có kết quả',nhan:nguonTraLoiV15(out),gemini:!!out?.usage?.model,so_the:out?.cards?.length||0,nhom:trace.nhom||out?.tim?.code||'',chuyen:!!out?.handoff};
}
export async function thu19(db,c,q,cs,sizes={}){
 const ho_so={};
 for(const k of ['size_ao','size_quan','size_giay'])if(/^(\d\d|[2-8]?XL|XXL|XXXL|S|M|L)$/.test(ma(sizes?.[k])))ho_so[k]=ma(sizes[k]);
 const job={diadiem:cs,cau_hoi:q,ho_so,tim_v17:{},hoi_thoai:[],ma_da_gui:[]};
 const trace={cs},out=(process.env.ONLINE_SMARTSHOP_V19A!=='0'?await tuVanSmart19a(db,job,{rules:c}):null)||await dieuPhoi19(db,job,Date.now()+18000,{c,trace,preview:true});
 if(out?.smart19a){const t=tachHanhDong19a(out.answer);return {tra_loi:t.text+(t.action?' · Hành động: '+(t.action.code||t.action.op):''),ma:[],log:tomTat(trace,out)};}
 return {tra_loi:out?.answer||'Chưa khớp quy tắc V1.9 hoặc bộ lọc V2. Phòng thật còn có các luồng chính sách và hội thoại cũ.',ma:(out?.cards||[]).map(x=>x.masp),log:tomTat(trace,out)};
}
export async function nhatKy19(db,trace,out,ok,start){
 try{
  const thong_tin={...tomTat(trace,out),ms:Date.now()-start,ok:!!ok};
  if(thong_tin.ma&&/\d{9,}/.test(thong_tin.ma))delete thong_tin.ma;
  const {error}=await db.from('online_nhat_ky_v19').insert({thong_tin}).abortSignal(AbortSignal.timeout(800));
  if(error)throw Error();
 }catch{console.warn('[V19] Không lưu được nhật ký')}
}
