import {supabase} from "./supabaseClient.js";
import {khoiTaoDangNhapDungChung,dangXuatDungChung} from "./authModule.js";
const el=id=>document.getElementById(id);
const rows=el("rules"),queue=el("queue");
let authorized=false,ruleBusy=false,queueBusy=false,queueOffset=0,queueTotal=0,queueSeq=0,ruleSeq=0;
const dirtyRows=new Set();
const money=n=>n==null?"—":Number(n).toLocaleString("vi-VN");
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
function msg(id,text,error=false){el(id).textContent=text;el(id).classList.toggle("error",error)}
function field(type,value,label){const n=node("input");n.type=type;if(type==="checkbox")n.checked=value===true;else n.value=String(value??"");n.setAttribute("aria-label",label);return n}
function cell(tr,item){const td=node("td");if(item instanceof Node)td.append(item);else td.textContent=String(item??"—");tr.append(td);return td}
function parseDigits(raw){
 if(!raw.trim())return [];
 const arr=raw.split(",").map(x=>x.trim());
 if(arr.some(x=>!/^[0-9]$/.test(x)))throw Error("Số cuối chỉ nhận 0–9, ngăn cách bằng dấu phẩy.");
 return [...new Set(arr.map(Number))].sort((a,b)=>a-b);
}
function readPositive(raw,label,max){
 const str=String(raw).trim();
 if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(str))throw Error(label+" không hợp lệ.");
 const v=Number(str.replaceAll(".",""));
 if(!Number.isSafeInteger(v)||v<1||v>max)throw Error(label+" ngoài phạm vi cho phép.");
 return v;
}
function confirmDiscard(){
 if(!dirtyRows.size)return true;
 return window.confirm("Có cấu hình chưa lưu. Bỏ thay đổi và tải lại?");
}
function lockRules(busy){
 ruleBusy=busy;
 el("reload").disabled=busy||!authorized;
 for(const control of rows.querySelectorAll("input,select,button"))control.disabled=busy;
 if(!busy)for(const control of rows.querySelectorAll("[data-scope]"))
   control.disabled=control.dataset.scope!==control.closest("tr").querySelector("select").value;
}
function renderRule(row){
 const tr=node("tr");tr.dataset.branch=row.diadiem;
 cell(tr,String(row.diadiem).toUpperCase());
 const enabled=field("checkbox",row.enabled,"Bật quy tắc "+row.diadiem);cell(tr,enabled);
 const auto=field("checkbox",row.auto_send,"Tự gửi Viettel "+row.diadiem);cell(tr,auto);
 const mode=node("select","rule-mode");mode.setAttribute("aria-label","Phương thức "+row.diadiem);
 for(const [value,label] of [["chu_ky","Theo chu kỳ"],["so_cuoi","Theo số cuối"]]){const opt=node("option","",label);opt.value=value;mode.append(opt)}
 mode.value=row.phuong_thuc_gui;cell(tr,mode);
 const cycle=field("number",row.send_every_n,"Chu kỳ "+row.diadiem);cycle.min="1";cycle.step="1";cycle.max="2147483647";cycle.dataset.scope="chu_ky";cell(tr,cycle);
 const dig=node("div","rule-digits");const digits=field("text",(row.so_cuoi_gui||[]).join(","),"Số cuối "+row.diadiem);digits.dataset.scope="so_cuoi";digits.placeholder="0,4,6,8";
 const group=node("div","digits");const buttons=[];dig.append(digits,group);cell(tr,dig);
 function paint(){
  let arr=[];try{arr=parseDigits(digits.value)}catch{}
  for(const [i,b] of buttons.entries())b.setAttribute("aria-pressed",String(arr.includes(i)));
 }
 function dirty(){dirtyRows.add(row.diadiem);tr.dataset.dirty="true";msg("rule-message","Có thay đổi chưa lưu.")}
 function switchMode(){for(const c of tr.querySelectorAll("[data-scope]"))c.disabled=ruleBusy||c.dataset.scope!==mode.value;paint()}
 for(let d=0;d<10;d++){
   const b=node("button","",String(d));b.type="button";b.dataset.scope="so_cuoi";b.setAttribute("aria-label","Số "+d+" "+row.diadiem);
   b.addEventListener("click",()=>{try{const set=new Set(parseDigits(digits.value));set.has(d)?set.delete(d):set.add(d);digits.value=[...set].sort((a,b)=>a-b).join(",");dirty();paint()}catch(e){msg("rule-message",e.message,true)}});
   buttons.push(b);group.append(b);
 }
 const daily=field("text",money(row.daily_limit),"Giới hạn ngày "+row.diadiem);cell(tr,daily);
 const invoice=field("text",money(row.invoice_limit),"Giới hạn hóa đơn "+row.diadiem);cell(tr,invoice);
 const save=node("button","save","Lưu");cell(tr,save);
 for(const c of [enabled,auto,cycle,digits,daily,invoice])c.addEventListener("input",()=>{dirty();paint()});
 mode.addEventListener("change",()=>{dirty();switchMode()});
 save.addEventListener("click",async()=>{
  if(ruleBusy||!authorized)return;
  let payload;
  try{
   const ds=parseDigits(digits.value);
   if(mode.value==="so_cuoi"&&!ds.length)throw Error("Chọn ít nhất một số cuối.");
   payload={p_diadiem:row.diadiem,p_mode:mode.value,p_digits:ds,p_enabled:enabled.checked,p_auto_send:auto.checked,
    p_cycle:readPositive(cycle.value,"Chu kỳ",2147483647),
    p_daily_limit:readPositive(daily.value,"Giới hạn ngày",1e12),
    p_invoice_limit:readPositive(invoice.value,"Giới hạn hóa đơn",1e12),p_updated_at:row.updated_at};
  }catch(e){msg("rule-message",e.message,true);return}
  if(!window.confirm("Lưu quy tắc cho "+row.diadiem.toUpperCase()+"? Áp dụng cho hóa đơn mới; phần không tự gửi vẫn ở hàng chờ."))return;
  lockRules(true);
  try{
   const {data,error}=await supabase.rpc("admin_luu_quy_tac_viettel_v2",payload);
   if(error)throw error;
   if(data?.diadiem!==row.diadiem)throw Error("Không xác minh được kết quả lưu, hãy tải lại cấu hình.");
   if(!authorized)return;dirtyRows.delete(row.diadiem);tr.replaceWith(renderRule(data));msg("rule-message","Đã lưu "+row.diadiem.toUpperCase()+".");
  }catch(e){msg("rule-message",e?.message||"Lỗi lưu cấu hình",true)}
  finally{lockRules(false)}
 });
 switchMode();return tr;
}
async function loadRules(){
 if(!authorized||ruleBusy)return;
 if(!confirmDiscard())return;
 const serial=++ruleSeq;
 lockRules(true);msg("rule-message","Đang tải...");
 try{
  const {data,error}=await supabase.from("viettel_rule_config").select("diadiem,enabled,auto_send,send_every_n,daily_limit,invoice_limit,updated_at,phuong_thuc_gui,so_cuoi_gui").order("diadiem");
  if(serial!==ruleSeq||!authorized)return;
  if(error)throw error;
  if(!Array.isArray(data)||!["cs1","cs2"].every(cs=>data.some(r=>r.diadiem===cs)))throw Error("Thiếu cấu hình CS1/CS2 hoặc không đủ quyền.");
  rows.replaceChildren(...data.filter(r=>["cs1","cs2"].includes(r.diadiem)).map(renderRule));
  dirtyRows.clear();msg("rule-message","Đã tải cấu hình.");
 }catch(e){rows.replaceChildren();msg("rule-message",e?.message||"Không tải được cấu hình.",true)}
 finally{lockRules(false)}
}
function queueControls(){
 el("queue-reload").disabled=queueBusy||!authorized;
 el("prev").disabled=queueBusy||!authorized||queueOffset===0;
 el("next").disabled=queueBusy||!authorized||queueOffset+200>=queueTotal;
 for(const b of queue.querySelectorAll("button"))b.disabled=queueBusy||!authorized;
}
function queueRow(r){
 const tr=node("tr");
 cell(tr,r.sohd);cell(tr,r.diadiem);cell(tr,r.ngay);cell(tr,money(r.thanhtoan)).className="money";
 const states={pending:"Chờ gửi",sending:"Đang gửi",error:"Lỗi gửi"};
 const s=node("span","status "+(r.external_status==="error"?"error":r.external_status==="sending"?"sending":""),states[r.external_status]||"Cần kiểm tra");
 const td=cell(tr,s);if(r.external_send===true)td.append(node("p","help","Đã xếp gửi tự động"));
 cell(tr,r.sohd_t||"Chưa có");cell(tr,r.external_invoice_no||"—");
 if(r.sohd_t){
   const a=node("a","","Xem trang hóa đơn T");a.href="./xemhoadonT.html";a.target="_blank";a.rel="noopener";cell(tr,a);
 }else if(r.external_status==="pending"&&r.external_send===false&&String(r.external_reason||"").startsWith("cho_gui_v2:")&&!r.external_invoice_no){
   const b=node("button","secondary","Chuẩn bị T");
   b.addEventListener("click",async()=>{
    if(queueBusy||!authorized)return;
    if(!window.confirm("Chỉ tiếp tục nếu đã kiểm tra hóa đơn "+r.sohd+" chưa được phát hành ở bất kỳ nhà cung cấp nào. Tạo chứng từ T nội bộ (chưa gửi Viettel)?"))return;
    queueBusy=true;queueControls();
    try{
      const {data,error}=await supabase.rpc("admin_chuan_bi_hoa_don_viettel_v2",{p_sohd:r.sohd,p_da_doi_chieu:true});
      if(error)throw error;if(!data?.ok||!data.sohdT)throw Error("Chưa xác minh kết quả.");
      window.alert("Đã chuẩn bị "+data.sohdT+". Chưa phát hành. Mở trang xem hóa đơn T để xử lý.");
    }catch(e){window.alert(e?.message||"Không tạo được chứng từ T.")}
    finally{queueBusy=false;await loadQueue(queueOffset)}
   });
   cell(tr,b);
 }else cell(tr,"Kiểm tra trước khi gửi");
 return tr;
}
async function loadQueue(target=0){
 if(!authorized||queueBusy)return;
 queueBusy=true;queueControls();const serial=++queueSeq;msg("queue-message","Đang tải...");
 try{
   const {data,error}=await supabase.rpc("admin_hang_cho_viettel_v2",{p_offset:target});
   if(serial!==queueSeq||!authorized)return;
   if(error)throw error;if(!Array.isArray(data))throw Error("Kết quả không hợp lệ");
   if(!data.length&&target>0){queueOffset=0;queueBusy=false;return await loadQueue(0)}
   queueTotal=data.length?Number(data[0].tong_dong):0;queueOffset=target;
   queue.replaceChildren(...data.map(queueRow));el("queue-count").textContent=money(queueTotal)+" hóa đơn cần xử lý";
   el("page").textContent="Trang "+(Math.floor(target/200)+1);
   msg("queue-message",data.length?"Đã tải hàng chờ.":"Không có bản ghi chờ trong dữ liệu hiện tại.");
 }catch(e){queue.replaceChildren();queueTotal=0;queueOffset=0;el("queue-count").textContent="";msg("queue-message",e?.message||"Lỗi tải hàng chờ.",true)}
 finally{queueBusy=false;queueControls()}
}
el("reload").addEventListener("click",loadRules);
el("queue-reload").addEventListener("click",()=>loadQueue(0));
el("prev").addEventListener("click",()=>loadQueue(Math.max(0,queueOffset-200)));
el("next").addEventListener("click",()=>loadQueue(queueOffset+200));
window.addEventListener("beforeunload",e=>{if(dirtyRows.size){e.preventDefault();e.returnValue=""}});
el("logout").addEventListener("click",async()=>{if(!confirmDiscard())return;authorized=false;ruleSeq++;queueSeq++;rows.replaceChildren();queue.replaceChildren();dirtyRows.clear();await dangXuatDungChung({appContainerId:"app-container"})});
khoiTaoDangNhapDungChung({loginContainerId:"login-container",appContainerId:"app-container",macDinhDiaDiem:"cs1",tuDongKhoaCoSo:false,onLoginSuccess:async()=>{
 const {data,error}=await supabase.rpc("is_admin");
 if(error||data!==true){window.alert("Chỉ ADMIN được quản lý quy tắc Viettel.");await dangXuatDungChung({appContainerId:"app-container"});return false}
 authorized=true;el("app-container").style.display="";await Promise.all([loadRules(),loadQueue(0)]);return true;
}});
