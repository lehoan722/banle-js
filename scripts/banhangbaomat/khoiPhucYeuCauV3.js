// Khong tu gui lai hoa don va khong tu huy ma request khi mang chua ro.
export async function resolvePending({id,request,confirmCancel}) {
  try {
    const first=await request(id,false);
    if(first?.state!=='missing') return first||{state:'unknown'};
    if(!await confirmCancel()) return {state:'missing'};
    // Server kiem tra lai duoi khoa giao dich, co the da commit trong luc hien confirm.
    return await request(id,true)||{state:'unknown'};
  } catch {return {state:'unavailable'};}
}
