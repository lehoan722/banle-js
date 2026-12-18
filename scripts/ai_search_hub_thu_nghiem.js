// V1.1 doc lap; chi su dung Supabase Auth va cac module V2 hien co.
import {getSupabaseClient} from './authModulemoi.js';
import {tinhKhuyenMai} from './khuyenmai.js';
const db=getSupabaseClient(), $=id=>document.getElementById(id);
const IMAGE_BASE='https://rddjrmbyftlcvrgzlyby.supabase.co/storage/v1/object/public/anhsanpham/';
const PAGE_SIZE=10;
let allowed=false,busy=false,last=null,v2=null,engine;
const fmt=n=>n==null||!Number.isFinite(Number(n))?'—':Number(n).toLocaleString('vi-VN')+' đ';
const secs=n=>Number.isFinite(Number(n))&&n!=null?(Number(n)/1000).toFixed(2)+' s':'—';
const norm=s=>String(s??'').trim().toUpperCase();
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=String(text);return n;};
const messages={
 PHIEN_KHONG_HOP_LE:'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Hãy đăng nhập lại.',
 KHONG_CO_QUYEN:'API chưa nhận được quyền hợp lệ. Kiểm tra đã cập nhật đúng API V1.1.',
 CHI_QUAN_TRI:'Trang thử nghiệm chỉ dành cho tài khoản Admin Hoàn Tuyết đang hoạt động.',
 CHI_PREVIEW_V101:'Trang chỉ được phép gọi Hub trên Preview nhánh ai-search-hub-v101. Kiểm tra môi trường Vercel.',
 HUB_CHUA_BAT:'Hub chưa bật. Kiểm tra AI_SEARCH_HUB_BAT trên nhánh Preview.',
 HUB_DANG_BAN:'Máy chủ đang xử lý một yêu cầu khác. Thử lại sau vài giây.',
 LOI_XAC_THUC:'Không xác minh được quyền quản trị. Thử lại sau hoặc kiểm tra cấu hình Supabase.',
 THIEU_CAU_HINH_DB:'Thiếu cấu hình kết nối Supabase ở Preview.',
 HET_THOI_GIAN_HUB:'Máy chủ xử lý quá thời gian. Thử lại một lần.',
 DIEU_KIEN_MO_TA_CHUA_RO:'Điều kiện size, màu, form hoặc giá chưa rõ. Hãy mô tả lại.'
};
function status(msg='',error=false){$('status').textContent=msg;$('status').classList.toggle('error',error);}
function sync(){
 const same=last&&last.q===$('query').value.trim()&&last.cs===$('branch').value;
 for(const id of ['query','branch','search'])$(id).disabled=!allowed||busy;
 for(const b of document.querySelectorAll('[data-query]'))b.disabled=!allowed||busy;
 $('check').disabled=busy;$('logout').disabled=busy;
 $('compare').disabled=!allowed||busy||!same||!last?.first;
 $('more').hidden=last?.next==null;
 $('more').disabled=!allowed||busy||!same;
}
function clearResults(){
 last=null;v2=null;
 for(const p of ['hub','v2']){
  $(p+'Grid').replaceChildren();$(p+'Metrics').replaceChildren();$(p+'Info').textContent='';$(p+'Raw').textContent='';$(p+'Detail').hidden=true;
 }
 $('hubInfo').textContent='Chưa tìm sản phẩm.';$('v2Panel').hidden=true;$('results').classList.remove('compare');$('comparison').hidden=true;$('comparison').textContent='';
}
function setAuth(ok,msg,{login=false,logout=false}={}){
 allowed=ok;$('authStatus').textContent=msg;$('login').hidden=!login;$('logout').hidden=!logout;
 if(!ok)clearResults();sync();
}
class ApiError extends Error{constructor(code,status){super(messages[code]||('Lỗi API: '+code));this.code=code;this.status=status;}}
async function callHub(body){
 const {data,error}=await db.auth.getSession();
 const token=data?.session?.access_token;if(error||!token)throw new ApiError('PHIEN_KHONG_HOP_LE',401);
 let res;
 try{res=await fetch('/api/ai_tim_kiem',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token,'x-ai-hub-client':'preview-admin-v11'},body:JSON.stringify(body),signal:AbortSignal.timeout(90000)});}
 catch(e){throw Error(e.name==='TimeoutError'?'Yêu cầu quá 90 giây. Hãy thử lại.':'Không kết nối được API Preview. Kiểm tra mạng hoặc đăng nhập Vercel.');}
 let obj;try{obj=await res.json();}catch{throw Error('Phản hồi không phải JSON. Kiểm tra Vercel Deployment Protection và trạng thái Ready.');}
 if(!res.ok)throw new ApiError(typeof obj?.loi==='string'?obj.loi:'HTTP_'+res.status,res.status);
 return obj;
}
function handleError(e){
 if(e instanceof ApiError&&(e.status===401||e.status===403)){
  setAuth(false,e.message,{login:e.code==='PHIEN_KHONG_HOP_LE',logout:true});
 }
 status(e.message||'Không thực hiện được yêu cầu.',true);
}
async function checkAuth(){
 if(busy)return;busy=true;sync();status('');
 try{
  const {data,error}=await db.auth.getSession();
  if(error||!data?.session){setAuth(false,'Chưa có phiên đăng nhập Hoàn Tuyết.',{login:true});return;}
  $('logout').hidden=false;
  const r=await callHub({tac_vu:'kiem_tra',co_so:$('branch').value});
  if(!r?.model||!r.phien_ban_v2)throw Error('API chưa trả về cấu hình Hub hợp lệ.');
  setAuth(true,'Đã xác thực quản trị · Hub sẵn sàng · cấu hình V2 '+r.phien_ban_v2,{logout:true});
 }catch(e){setAuth(false,e.message,{login:e.status===401,logout:!$('logout').hidden});status(e.message,true);}
 finally{busy=false;sync();}
}
function metric(root,label,value){const n=el('div','metric');n.append(el('strong','',value),el('span','',label));root.append(n);}
function card(p,index,wanted,otherCodes){
 const item=el('article','product');const photo=el('div','imagebox'),im=el('img');im.alt=String(p.masp||'Ảnh sản phẩm');im.loading='lazy';im.decoding='async';
 // Khong dung URL do API/DB cung cap; chi tao URL tu ma san pham va kho anh V2.
 im.src=IMAGE_BASE+encodeURIComponent(norm(p.masp))+'.JPG';im.addEventListener('error',()=>{im.src=IMAGE_BASE+'NO-IMAGE.JPG';},{once:true});
 photo.append(im,el('span','rank','#'+(index+1)));
 const body=el('div','pbody');body.append(el('div','pcode',p.masp),el('div','pname',[p.ten,p.nhom,p.mau,p.form].filter(Boolean).join(' · ')));
 const money=el('div','price');
 if(p.gia_sau_km!=null&&Number(p.gia_sau_km)<Number(p.gia_mac)){money.append(el('span','oldprice',fmt(p.gia_mac)),el('span','',fmt(p.gia_sau_km)));}
 else money.textContent=fmt(p.gia_sau_km??p.gia_mac);
 body.append(money);
 if(p.gia_sau_km==null)body.append(el('div','muted','Giá mác · KM chưa xác minh'));
 const sizes=el('div','sizes');for(const s of p.size_con||[]){sizes.append(el('span','size'+(String(s)===String(wanted)?' wanted':''),s));}if(!sizes.children.length)sizes.textContent='Không có size xác nhận';body.append(sizes);
 if(wanted&&p.co_size_yeu_cau!==true)body.append(el('div','note',p.size0_du_phong?'Size 0 dự phòng — không khẳng định còn size '+wanted:'Chưa xác minh còn size '+wanted));
 if(p.diem_thi_giac!=null&&Number.isFinite(Number(p.diem_thi_giac)))body.append(el('div','score','Điểm tương đồng: '+Number(p.diem_thi_giac).toFixed(4)));
 if(p.can_xac_minh_dac_diem)body.append(el('div','note','Cần xem ảnh để xác nhận đặc điểm.'));
 if(otherCodes?.has(norm(p.masp)))body.append(el('div','shared','Có trong top 10 của cả hai'));
 item.append(photo,body);return item;
}
function renderCards(id,items,wanted,otherCodes){const root=$(id);root.replaceChildren(...items.map((p,i)=>card(p,i,wanted,otherCodes)));}
function describe(r){
 const filters=[r.nhom?.join(', '),r.size?'size '+r.size:'mọi size',r.mau?'màu '+r.mau:'',r.form?'form '+r.form:'',r.gia_moc_theo_gia_mac?'giá mác '+fmt(r.gia_moc_theo_gia_mac):''].filter(Boolean);
 return 'Cơ sở: '+String(r.co_so||'').toUpperCase()+' · '+filters.join(' · ')+'\n'+(r.nguon==='v2_nhom_siglip'?'AI xếp hạng hình ảnh trong nhóm; cần đối chiếu bằng mắt.':'Lọc theo điều kiện cấu trúc V2.')+'\nCấu hình V2: '+(r.phien_ban_v2??'—');
}
function refreshComparison(){
 $('comparison').hidden=true;
 if(!last?.first||!v2)return;
 const left=new Set(last.first.san_pham.map(x=>norm(x.masp))),right=new Set(v2.items.map(x=>norm(x.masp)));
 const overlap=[...left].filter(x=>right.has(x)).length;
 const comparable=String(last.first.phien_ban_v2)===String(v2.version);
 $('comparison').textContent='Top đầu: trùng '+overlap+' mã / Hub '+left.size+' mã / V2 '+right.size+' mã. Thời gian phía trình duyệt: Hub '+secs(last.elapsed)+' · V2 '+secs(v2.elapsed)+'. '+(comparable?'Cùng phiên bản cấu hình nhóm.':'Cảnh báo: cấu hình nhóm khác phiên bản, không kết luận chất lượng.')+' Dữ liệu tồn kho và bộ nhớ đệm mô hình có thể thay đổi giữa hai lượt.';
 $('comparison').hidden=false;
 renderCards('hubGrid',last.items,last.first.size,right);renderCards('v2Grid',v2.items,v2.dk?.size,left);
}
function renderHub(){
 const r=last.first,metrics=$('hubMetrics');metrics.replaceChildren();
 metric(metrics,'Mẫu hiển thị',last.items.length);metric(metrics,'Ứng viên V2',r.tong_v2??'—');metric(metrics,'Lượt đầu (trình duyệt)',secs(last.elapsed));metric(metrics,'Xử lý máy chủ',secs(r.thoi_gian_ms?.tong));
 $('hubInfo').textContent=r.trang_thai==='CHUA_XAC_DINH_NHOM'?'Chưa xác định được nhóm hàng. Hãy mô tả rõ hơn.':describe(r)+(last.items.length?'':'\nKhông có mẫu được xác minh trong trang này.');
 renderCards('hubGrid',last.items,r.size,v2?new Set(v2.items.map(x=>norm(x.masp))):null);
 $('hubDetail').hidden=false;$('hubRaw').textContent=JSON.stringify({trang_thai:r.trang_thai,nguon:r.nguon,phien_ban_v2:r.phien_ban_v2,prompts:r.prompts,thoi_gian_ms:r.thoi_gian_ms,so_ma_da_xac_minh:r.so_ma_da_xac_minh,vi_tri_tiep:last.next},null,2);
 refreshComparison();
}
async function find(more=false){
 if(!allowed||busy)return;
 const q=$('query').value.trim(),cs=$('branch').value;
 if(!q||q.length>240)return status('Nhập mô tả từ 1 đến 240 ký tự.',true);
 if(more&&(!last||last.q!==q||last.cs!==cs||last.next==null))return;
 busy=true;
 if(!more)clearResults();
 sync();status(more?'Đang tải trang tiếp theo…':'Đang tìm hàng trên máy chủ. Lần đầu có thể lâu hơn do nạp AI…');
 try{
  const start=performance.now(),offset=more?last.next:0;
  const r=await callHub({tac_vu:'tim',co_so:cs,cau_tim:q,so_luong:PAGE_SIZE,vi_tri:offset});
  const elapsed=Math.round(performance.now()-start);
  if(!Array.isArray(r.san_pham))throw Error('Kết quả Hub không đúng cấu trúc.');
  if(more){
   if(String(r.phien_ban_v2)!==String(last.first.phien_ban_v2)){last.next=null;throw Error('Cấu hình V2 đã thay đổi. Hãy tìm lại từ đầu.');}
   const seen=new Set(last.items.map(x=>norm(x.masp)));for(const item of r.san_pham)if(!seen.has(norm(item.masp))){last.items.push(item);seen.add(norm(item.masp));}
   last.next=Number.isInteger(r.vi_tri_tiep)&&r.vi_tri_tiep>offset?r.vi_tri_tiep:null;
  }else{
   last={q,cs,first:r,items:[...r.san_pham],elapsed,next:Number.isInteger(r.vi_tri_tiep)&&r.vi_tri_tiep>0?r.vi_tri_tiep:null};
  }
  renderHub();status('Hoàn thành lượt '+(more?'tải thêm':'tìm kiếm')+' · '+secs(elapsed)+'.');
 }catch(e){handleError(e);}finally{busy=false;sync();}
}
async function compare(){
 if(!allowed||busy||!last?.first||last.q!==$('query').value.trim()||last.cs!==$('branch').value)return;
 busy=true;v2=null;sync();$('v2Panel').hidden=false;$('results').classList.add('compare');$('comparison').hidden=true;
 $('v2Grid').replaceChildren();$('v2Metrics').replaceChildren();$('v2Detail').hidden=true;$('v2Raw').textContent='';$('v2Info').textContent='Đang kiểm tra quyền và chuẩn bị bộ máy V2…';
 try{
  await callHub({tac_vu:'kiem_tra',co_so:last.cs});
  const start=performance.now(),cs=last.cs,q=last.q;
  const [{taoTimKiem,docNhomHienHanh,locNhom},{phanTichMoTa}]=await Promise.all([import('../ai_tim_kiem/tim_san_pham.js?v=smart13'),import('../ai_tim_kiem/phan_tich_nhom_v13.js?v=smart13')]);
  const [c,m]=await Promise.all([db.rpc('tkn_v2_get_config'),db.from('dmmausac').select('mamau,tenmau').order('tenmau')]);
  if(c.error||m.error||!c.data?.version)throw Error('Không đọc được cấu hình/màu V2 bằng quyền đăng nhập hiện tại.');
  const version=c.data.version,groups=await docNhomHienHanh(db,cs,version);
  const dk=phanTichMoTa(q,groups,m.data||[]);
  if(!dk){v2={items:[],version,dk:null,elapsed:Math.round(performance.now()-start)};$('v2Info').textContent='V2 chưa xác định được nhóm.';refreshComparison();return;}
  let vectors=null,prompts=[],tvec=0;
  if(!dk.coCauTruc){
   const tv=performance.now();engine??=taoTimKiem(db);
   const result=await engine.taoVectorTrongNhom(dk.moTaThiGiac,{baoTienDo:msg=>{$('v2Info').textContent=msg;}});vectors=result.vectors;prompts=result.prompts;tvec=Math.round(performance.now()-tv);
  }
  $('v2Info').textContent='Đang lọc và xếp hạng bằng RPC V2 hiện tại…';
  const tf=performance.now(),day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const rows=await locNhom(db,{vectors,cs,size:dk.size||'',nhom:dk.nhomAi.length===1?dk.nhomAi[0]:'',nhomAi:dk.nhomAi,form:dk.form,mau:dk.mau,mode:dk.gia?.mode||'similar',ref:dk.gia?.ref||0,offset:0,limit:PAGE_SIZE,configVersion:version,denNgay:day});
  const tFilter=Math.round(performance.now()-tf);
  let km=new Map();
  if(rows.length){
   const x=await db.from('dmhanghoa').select('masp,khuyenmai').in('masp',rows.map(x=>x.masp));
   if(!x.error)km=new Map((x.data||[]).map(x=>[norm(x.masp),x]));
  }
  const items=rows.map(p=>{
   const key=cs==='cs1'?'ton_cs1':'ton_cs2',con=Object.entries(p.ton_sizes||{}).filter(([,x])=>Number(x?.[key])>0).map(([s])=>s),g=p.giale==null?null:Number(p.giale),k=km.get(norm(p.masp));
   return {masp:p.masp,ten:p.tensp,nhom:p.nhomhang,mau:p.mausac,form:p.form,gia_mac:g,gia_sau_km:k&&g!=null?Math.max(0,g-tinhKhuyenMai(k,g)):null,size_con:con,co_size_yeu_cau:dk.size?con.includes(dk.size):null,size0_du_phong:!!dk.size&&!con.includes(dk.size)&&con.includes('0'),diem_thi_giac:p.diem_thi_giac,can_xac_minh_dac_diem:!dk.coCauTruc};
  });
  const elapsed=Math.round(performance.now()-start);v2={items,version,dk,elapsed};
  const metrics=$('v2Metrics');metric(metrics,'Mẫu hiển thị',items.length);metric(metrics,'Ứng viên V2',Number(rows[0]?.total_count||0));metric(metrics,'Lượt tìm (trình duyệt)',secs(elapsed));metric(metrics,'Tạo vector',secs(tvec));
  $('v2Info').textContent='Cơ sở: '+cs.toUpperCase()+' · '+dk.nhomAi.join(', ')+' · '+(dk.size?'size '+dk.size:'mọi size')+'\nCấu hình V2: '+version+' · '+(dk.coCauTruc?'Lọc cấu trúc':'Xếp hạng bằng SigLIP trình duyệt')+'\nGiá KM cơ bản V2 (không gồm gợi ý xả); Hub xác minh lại giá và tồn kho.';
  renderCards('v2Grid',items,dk.size);$('v2Detail').hidden=false;$('v2Raw').textContent=JSON.stringify({phien_ban_v2:version,nhom:dk.nhomAi,prompts,thoi_gian_ms:{vector:tvec,loc_xep_hang:tFilter,tong:elapsed}},null,2);refreshComparison();status('Đã so sánh hai bộ máy.');
 }catch(e){$('v2Info').textContent='Không hoàn thành được so sánh V2. Hub vẫn sử dụng độc lập được.';handleError(e);}
 finally{busy=false;sync();}
}
$('searchForm').addEventListener('submit',e=>{e.preventDefault();find();});
$('compare').addEventListener('click',compare);$('more').addEventListener('click',()=>find(true));$('check').addEventListener('click',checkAuth);
$('query').addEventListener('input',sync);$('branch').addEventListener('change',sync);
for(const b of document.querySelectorAll('[data-query]'))b.addEventListener('click',()=>{$('query').value=b.dataset.query;sync();$('query').focus();});
$('logout').addEventListener('click',async()=>{
 if(busy)return;busy=true;setAuth(false,'Đang kết thúc phiên Preview…');
 try{const {error}=await db.auth.signOut({scope:'local'});if(error)throw error;location.assign($('login').href);}catch{busy=false;status('Không đổi được tài khoản; hãy đóng tab Preview và đăng nhập lại.',true);sync();}
});
checkAuth();
