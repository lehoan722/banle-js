// Self-shopping only. AI keeps timTheoV2 and its own limits.
const ma=x=>String(x||'').trim().toUpperCase();
const sizeOK=s=>/^(0|3[89]|4[0-8])$/.test(String(s));
const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date());
export async function timMuaSamV16({rpc,cs,ver,dk,items,offset=0,limit=40,deadline=Infinity,anhBatch}){
 const names=new Map(items.map(i=>[i.code,i.name])),cards=[],seen=new Set();
 let more=true,scans=0;
 const sale=dk.mode==='discount';
 while(more&&cards.length<limit&&scans++<4&&Date.now()+800<deadline){
  const start=offset,args={p_diadiem:cs,p_nhomhang:dk.code,p_size:dk.size,p_mausac:dk.mau||null,p_config_version:ver,p_offset:start,p_limit:40};
  const rows=await rpc(sale?'online_giam_v17':'online_tim_v17',sale?{...args,p_size:dk.size==='0'?'38':dk.size,p_den_ngay:day()}:{...args,p_mode:'similar',p_form:dk.form||null,p_reference_price:0,p_source_masp:null});
  if(!Array.isArray(rows))throw Error('Ket qua V2 khong hop le');
  if(!rows.length){more=false;break;}
  const candidates=rows.filter(x=>names.has(ma(x.nhomhang))&&x.active&&(!dk.form||ma(x.form)===dk.form));
  const codes=[...new Set(candidates.map(x=>ma(x.masp)))];
  const [fresh,km,photos]=codes.length?await Promise.all([
   rpc('online_v2_stock_priced',{p_masps:codes,p_diadiem:cs}),
   sale?[]:rpc('online_mua_sam_km_v12',{p_masps:codes}).catch(()=>[]),
   anhBatch?anhBatch(codes).catch(()=>null):null
  ]):[[],[],null];
  if(!Array.isArray(fresh))throw Error('Chua doc duoc ton kho');
  const fm=new Map(fresh.map(x=>[ma(x.masp),x])),pm=new Map((km||[]).map(x=>[ma(x.masp),x])),am=photos?new Map(codes.map((c,i)=>[c,photos[i]])):null;
  for(const row of rows){
   offset++;
   const code=ma(row.masp),group=ma(row.nhomhang),f=fm.get(code);
   if(!names.has(group)||seen.has(code)||!f?.active||f.gia_sau_km==null||am?.get(code)===false)continue;
   const gross=Number(f.giale);let net=Number(f.gia_sau_km),pct=0;
   if(!(gross>0&&net>=0&&net<=gross))continue;
   const size=sale?String(row.matched_size||dk.size):row.is_size0_fallback?'0':String(dk.size);
   if(dk.size==='0'&&size!=='0'||!sizeOK(size)||!(Number(row.ton_sizes?.[size]?.['ton_'+cs])>0)||!(Number(f.ton_sizes?.[size]?.['ton_'+cs])>0))continue;
   const promo=sale?{max_pct:row.giam_gia_hieu_luc,source:row.giam_gia_nguon}:pm.get(code),n=Number(promo?.max_pct);
   if(Number.isInteger(n)&&n>0&&n<=100&&String(promo?.source).toUpperCase()!=='ADMIN_LOCK'){
    const reduced=gross-Math.round(gross*n/100);
    if(reduced<=net){net=reduced;pct=n;}
   }
   if(sale&&net>=gross)continue;
   if(net<dk.gia.min||net>dk.gia.max)continue;
   seen.add(code);cards.push({masp:code,ten:String(row.tensp||f.tensp||code),nhom:group,nhom_ten:names.get(group),size,size_hien_thi:size,gia_bao:gross,gia_sau_km:net,tinh_trang:'con_hang',...(pct?{giam_pct20:pct}:{})});
   if(cards.length>=limit)break;
  }
  const total=Number(rows[0]?.total_count);
  more=offset<start+rows.length||rows.length===40&&(!Number.isFinite(total)||offset<total);
 }
 return {cards,offset,more,thieu:more&&cards.length<limit};
}
