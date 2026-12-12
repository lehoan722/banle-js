// scripts/salesCopilotBridgeBannv.js
// V5.1 ISOLATED-TAB + CLEARANCE-PENDING FIX
// Mỗi lần Sang bán gắn copilot_tx riêng vào tab mới.
// Chỉ tab có đúng copilot_tx mới được đọc payload tương ứng. Tab bán cũ hoàn toàn không tranh nhận dữ liệu.
// FIX: mã có quyền xả có thể dừng ở ô Khuyến mại để NV xác nhận; trạng thái này là hợp lệ, không báo lỗi giả.

(function(){
  "use strict";

  const PAGE_BRANCH = location.pathname.toLowerCase().includes("bannvcs2") ? "cs2" : "cs1";
  const tx = (()=>{
    try{return String(new URLSearchParams(location.search).get("copilot_tx")||"").trim()}catch{return ""}
  })();

  // Trang bán mở bình thường (không đi từ nút Sang bán) thì bridge đứng yên.
  if(!tx){
    window.SalesCopilotBridge={consume:async()=>false,version:"5.1-isolated-tab-clearance-safe-idle"};
    return;
  }

  const safeTx = tx.replace(/[^A-Za-z0-9_-]/g,"_");
  const KEY = `sales_copilot_pending_v2_${safeTx}`;
  const ACK_KEY = `sales_copilot_ack_v2_${safeTx}`;

  const cancelled=()=>!!localStorage.getItem(KEY+"_cancel");
  let running=false;
  let finished=false;

  function sleep(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
  function text(v){return String(v==null?"":v).trim()}
  function normMasp(v){return text(v).toUpperCase()}
  function normSize(v){return text(v).toUpperCase()}

  async function waitUntil(check,timeout=12000,interval=60){
    const started=Date.now();
    while(Date.now()-started<timeout){
      try{const value=check();if(value)return value}catch(_){}
      await sleep(interval);
    }
    return null;
  }

  function getPayload(){
    try{
      const raw=localStorage.getItem(KEY);
      if(!raw)return null;
      const p=JSON.parse(raw);
      if(!p||p.id!==tx||!Array.isArray(p.items)||!p.items.length)return null;
      return p;
    }catch(e){
      console.warn("[COPILOT BRIDGE V5] payload lỗi",e);
      return null;
    }
  }

  function pageBasicReady(){
    return !!(document.getElementById("masp")&&document.getElementById("soluong")&&document.getElementById("size"));
  }

  function findSaleRow(maspRaw,sizeRaw){
    const masp=normMasp(maspRaw),size=normSize(sizeRaw);
    const tbody=document.querySelector("#bangketqua tbody");
    if(!tbody||!masp)return null;
    return Array.from(tbody.querySelectorAll("tr")).find(row=>{
      const cells=row.cells||[];
      const rowMasp=normMasp(cells[0]?.textContent||"");
      const rowSize=normSize(cells[2]?.textContent||"");
      return rowMasp===masp&&(size?rowSize===size:true);
    })||null;
  }

  async function prefillCustomer(payload){
    const makh=text(payload?.makh);
    if(!makh)return;
    const el=document.getElementById("makh");
    if(!el)return;
    el.value=makh;
    el.dispatchEvent(new Event("input",{bubbles:true}));
    el.focus();
    el.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",code:"Enter",keyCode:13,which:13,bubbles:true,cancelable:true}));
    await sleep(120);
  }

  async function getDirectApi(){
    return await waitUntil(()=>typeof window.hoadonNhanTuSalesCopilot==="function"?window.hoadonNhanTuSalesCopilot:null,15000,60);
  }

  function detectClearancePending(maspRaw,sizeRaw){
    const masp=normMasp(maspRaw);
    const size=normSize(sizeRaw)||"0";
    try{
      const ctx=window.__KM_XA_CTX;
      const kmEl=document.getElementById("khuyenmai");
      const maspEl=document.getElementById("masp");
      const sizeEl=document.getElementById("size");

      const ctxMasp=normMasp(ctx?.masp);
      const pendingSize=normSize(ctx?.pendingSize||sizeEl?.value||"0")||"0";
      const formMasp=normMasp(maspEl?.value).replace(/_(38|39|40|41|42|43|44|45|46|47|48|0)$/,"");
      const clearanceEnabled=kmEl?.dataset?.clearanceEnabled==="1" || Number(ctx?.maxPct||0)>0;
      const waiting=window.__HT_NV_BASIC_PRICE_ONLY?.()!==true && !!ctx && !ctx?.confirmed && clearanceEnabled && kmEl?.readOnly===false && kmEl?.dataset?.clearanceEnabled==="1";
      const sameMasp=(ctxMasp===masp)||(formMasp===masp);
      const sameSize=(pendingSize===size)||(size==="0"&&pendingSize==="0");

      if(waiting&&sameMasp&&sameSize){
        return {
          ok:true,
          pending_clearance:true,
          masp,
          size,
          max_pct:Number(ctx?.maxPct||kmEl?.dataset?.clearanceMaxPct||0),
          default_km:Number(ctx?.defaultKm||kmEl?.dataset?.clearanceDefaultKm||0),
          hint_value:String(ctx?.hintValue||kmEl?.value||"")
        };
      }
    }catch(e){
      console.warn("[COPILOT BRIDGE V5.1] Không kiểm tra được trạng thái chờ KM:",e);
    }
    return null;
  }

  async function addOne(item){
    const masp=normMasp(item?.masp);
    const size=normSize(item?.size);
    const qty=Math.max(1,parseInt(item?.soluong||1,10)||1);
    if(!masp)throw new Error("Thiếu mã sản phẩm từ Tìm kiếm nhanh.");

    const api=await getDirectApi();
    if(!api)throw new Error("Module hóa đơn chưa sẵn sàng nhận dữ liệu trực tiếp. Hãy tải lại trang bán một lần.");

    const result=await api({masp,size,soluong:qty,source:"sales-copilot"});

    if(!result||result.ok!==true){
      // Với hàng có quyền xả, hoadon.js cố ý chưa thêm dòng ngay:
      // nó nạp mã/size/giá/KM rồi dừng ở ô Khuyến mại để NV xác nhận.
      // Vì vậy lỗi "đã xử lý nhưng chưa thấy sản phẩm" có thể chỉ là trạng thái chờ KM hợp lệ.
      const pending=detectClearancePending(masp,size);
      if(pending){
        console.info("[COPILOT BRIDGE V5.1] Đã nhận mã và đang chờ NV xác nhận KM:",pending);
        return pending;
      }
      throw new Error(result?.error||`Không thêm được ${masp}/${size||"0"}.`);
    }

    const row=await waitUntil(()=>findSaleRow(masp,size),1800,45);
    if(!row)console.warn("[COPILOT BRIDGE V5.1] State đã xác nhận nhưng DOM chưa render kịp:",{masp,size,result});
    return result;
  }

  function cleanTxFromAddressBar(){
    try{
      const url=new URL(location.href);
      url.searchParams.delete("copilot_tx");
      const next=url.pathname+(url.searchParams.toString()?`?${url.searchParams.toString()}`:"")+url.hash;
      history.replaceState({},document.title,next);
    }catch(_){}
  }

  // Chỉ dùng cho V2 FAST mới; các nguồn Copilot cũ giữ nguyên consume cũ.
  function batchQty(masp,size){
    // DOM is synchronous in capNhatBangHTML; use it as the independent receipt.
    const tbody=document.querySelector("#bangketqua tbody");
    if(!tbody)throw new Error("Chưa có bảng bán.");
    return Array.from(tbody.rows).reduce((total,row)=>{
      const c=row.cells;
      if(normMasp(c[0]?.innerText||c[0]?.textContent)!==masp || (normSize(c[2]?.innerText||c[2]?.textContent)||"0")!==size)return total;
      return total+(Number(String(c[3]?.innerText||c[3]?.textContent||"0").replace(/[^\d.-]/g,""))||0);
    },0);
  }
  async function consumeTknBatch(payload){
    const results=[];
    let customer=null;
    // Claim once; do not replay an interrupted invoice automatically.
    localStorage.removeItem(KEY);
    try{
      if(!await waitUntil(()=>window.__HT_TKN_NV_READY===true&&pageBasicReady()&&document.querySelector("#bangketqua tbody"),90000,100))throw new Error("Trang bán chưa đăng nhập/khởi tạo xong.");
      if(cancelled())throw Error("Lượt chuyển đã hủy.");
      const api=await getDirectApi();
      if(!api)throw new Error("Không tìm thấy API hóa đơn.");
      if(cancelled())throw Error("Lượt chuyển đã hủy.");
      if(payload.tkn_customer_v27===true){
        // Không chuyển dữ liệu từ phiên của nhân viên khác.
        const manv=text(document.getElementById("manv")?.value||localStorage.getItem("manv"));
        if(!payload.manv||text(payload.manv)!==manv)throw Error("Sai nhân viên nhận dữ liệu.");
        // Tab riêng phải trống; không nhập thêm vào hóa đơn đang có hàng của khách khác.
        const existing=Array.from(document.querySelectorAll("#bangketqua tbody tr")).some(r=>text(r.cells?.[0]?.textContent)&&Number(text(r.cells?.[3]?.textContent).replace(/[^0-9.-]/g,""))>0);
        if(existing||text(document.getElementById("hd_state")?.value).toLowerCase()==="xem")throw Error("Tab nhận không phải hóa đơn mới. Không trộn hóa đơn.");
        try{
          const load=await waitUntil(()=>typeof window.HTTknNapKhachV27==="function"?window.HTTknNapKhachV27:null,3000,60);
          if(!load)throw Error("Chưa có module nạp khách V2.7.");
          customer=await load(payload);
          if(!customer||typeof customer.ok!=="boolean")throw Error("Chưa xác nhận được mã khách.");
        }catch(e){customer={ok:false,makh:text(payload.makh),error:text(e?.message||e)};}
        // Việc nạp khách thất bại KHÔNG chặn chuyển sản phẩm.
        // Xóa trường khách chưa xác minh trên hóa đơn mới; NV có thể nhập lại sau khi nhận hàng.
        if(!customer.ok){
          const m=document.getElementById("makh"), n=document.getElementById("khachhang");
          // Tab mới chưa có hàng, bỏ dữ liệu khách không được xác minh trước khi nạp sản phẩm.
          if(m)m.value="";if(n)n.value="";
          for(const id of ["diem_hientai","diem_tru","tien_doi_diem","km_diem_hienthi"]){const e=document.getElementById(id);if(e)e.value="0";}
          const hang=document.getElementById("hang_khach");if(hang)hang.value="";
          try{window.resetZaloJoinedUI?.()}catch{}
        }
      }
      let blockedByUncertain=false;
      for(const item of payload.items){
        const masp=normMasp(item.masp),size=normSize(item.size)||"0",qty=Math.max(1,parseInt(item.soluong||1,10)||1);
        const base={row_id:item.row_id,masp,size};
        if(cancelled()||blockedByUncertain||window.__HT_TKN_NV_READY!==true){results.push({...base,ok:false,status:"not_processed",error:"Trang bán chưa sẵn sàng hoặc kết quả dòng trước chưa rõ."});continue;}
        let before=null, result=null, error="";
        try{
          before=batchQty(masp,size);
          result=await api({masp,size,soluong:qty,source:"sales-copilot",tknBatch:true});
        }catch(e){error=String(e?.message||e);}
        try{
          if(before===null)throw new Error(error||"Không đọc được bảng trước khi thêm.");
          const delta=batchQty(masp,size)-before;
          if(delta===qty){results.push({...base,ok:true,status:"added"});}
          else if(delta===0 && result?.ok===false && !error){results.push({...base,ok:false,status:"failed",error:error||result?.error||"Không thêm được dòng."});}
          else {blockedByUncertain=true;results.push({...base,ok:false,status:"uncertain",error:error||`Số lượng thay đổi ${delta}, yêu cầu ${qty}.`});}
        }catch(e){blockedByUncertain=true;results.push({...base,ok:false,status:"uncertain",error:String(e?.message||e)});}
        // Continue after a definite rejection; stop on an ambiguous write. Basic NV never requests manual KM.
        // Avoid retrying any item here: a partial write must be checked by the operator.
      }
    }catch(e){for(const item of payload.items.slice(results.length))results.push({row_id:item.row_id,masp:item.masp,size:item.size,ok:false,status:"not_processed",error:String(e?.message||e)});}
    if(customer?.ok&&payload.makh&&(text(document.getElementById("makh")?.value)!==text(payload.makh)||text(document.getElementById("khachhang")?.value)!==text(payload.tenkh))){customer={ok:false,makh:text(payload.makh),error:"Mã khách thay đổi trong quá trình nhận hàng."};}
    finished=true;
    const ack={id:payload.id,transfer_id:tx,customer,consumed_at:new Date().toISOString(),results,count:results.filter(r=>r.ok).length,ok:results.every(r=>r.ok),mode:"tkn-batch-v551"};
    try{localStorage.setItem(ACK_KEY,JSON.stringify(ack));localStorage.removeItem(KEY);}catch(e){console.error("Không ghi được ACK",e);}
    cleanTxFromAddressBar();
    if(cancelled()){alert("Lượt chuyển này đã bị hủy. Kiểm tra và hủy hóa đơn nháp này nếu chưa lưu; không lưu trùng.");return false;}
    if(!ack.ok)alert(`Đã nhận ${ack.count}/${payload.items.length} sản phẩm. Dòng chưa nhận: ${results.filter(r=>!r.ok).map(r=>`${r.masp}/${r.size}: ${r.error||r.status}`).join("; ")}. Kiểm tra bảng bán trước khi gửi lại.`);
    if(payload.tkn_customer_v27===true&&payload.makh&&customer?.ok!==true)alert("Đã nhận "+ack.count+"/"+payload.items.length+" sản phẩm. Chưa nạp được khách "+text(payload.makh)+". Nhân viên nhập mã khách tại trang bán trước khi lưu hóa đơn."+(customer?.error?"\nLý do: "+customer.error:""));
    else if(customer?.warning)alert(customer.warning);
    return ack.ok;
  }

  async function consume(){
    if(running||finished)return false;
    const payload=getPayload();
    if(!payload)return false;
    if(payload.diadiem&&text(payload.diadiem).toLowerCase()!==PAGE_BRANCH)return false;

    running=true;
    try{
      if(payload.tkn_batch_v1===true)return await consumeTknBatch(payload);
      const basicReady=await waitUntil(()=>pageBasicReady(),12000,60);
      if(!basicReady)throw new Error("Trang bán chưa tạo xong các ô mã/size/số lượng.");

      const apiReady=await getDirectApi();
      if(!apiReady)throw new Error("Không tìm thấy API nhận dữ liệu của module hóa đơn.");

      await prefillCustomer(payload);

      let pendingClearance=null;
      let processedCount=0;
      for(const item of payload.items){
        const result=await addOne(item);
        processedCount++;
        if(result?.pending_clearance===true){
          pendingClearance=result;
          // Một tab đang chờ xác nhận KM thì không được tự đẩy tiếp item khác lên form.
          break;
        }
      }

      finished=true;
      localStorage.removeItem(KEY);
      const ack={
        id:payload.id,
        transfer_id:tx,
        consumed_at:new Date().toISOString(),
        count:processedCount,
        ok:true,
        pending_clearance:!!pendingClearance,
        pending_masp:pendingClearance?.masp||null,
        pending_size:pendingClearance?.size||null,
        mode:"direct-api-v5.1-isolated-tab-clearance-safe"
      };
      localStorage.setItem(ACK_KEY,JSON.stringify(ack));
      cleanTxFromAddressBar();

      try{
        window.focus();
        if(pendingClearance){
          const kmEl=document.getElementById("khuyenmai");
          if(kmEl){
            kmEl.focus({preventScroll:true});
            kmEl.select?.();
          }
        }else{
          document.getElementById("masp")?.focus();
        }
      }catch(_){}
      return true;
    }catch(e){
      console.error("[COPILOT BRIDGE V5] lỗi nhận dữ liệu:",e);
      finished=true;
      try{localStorage.removeItem(KEY)}catch(_){}
      const ack={id:tx,transfer_id:tx,consumed_at:new Date().toISOString(),count:0,ok:false,error:String(e?.message||e),mode:"direct-api-v5.1-isolated-tab-clearance-safe"};
      try{localStorage.setItem(ACK_KEY,JSON.stringify(ack))}catch(_){}
      alert("❌ Không nhận được dữ liệu từ Tìm kiếm nhanh: "+(e?.message||e));
      return false;
    }finally{running=false}
  }

  // Payload thường đã có trước khi tab mở; polling nhẹ để chờ auth + main.js + hoadon.js sẵn sàng.
  const timer=setInterval(()=>{if(finished){clearInterval(timer);return}consume()},400);
  setTimeout(consume,80);
  window.addEventListener("focus",()=>{if(!finished)setTimeout(consume,20)});
  document.addEventListener("visibilitychange",()=>{if(!finished&&document.visibilityState==="visible")setTimeout(consume,20)});

  window.SalesCopilotBridge={consume,version:"5.1-isolated-tab-clearance-safe"};
})();
