// Realtime chi la tin hieu goi API; khong doc du lieu tu payload broadcast.
export function taoKenhBaoTin({client,baoLai,trangThai}) {
 let channel=null,key=null,connected=false,received=false,closed=false,timer=null,gen=0,lastWake=0;
 function setState(v){connected=v;if(!v)received=false;trangThai?.(v);}
 function wake(){if(closed||document.hidden||timer)return;timer=setTimeout(()=>{timer=null;if(!closed&&!document.hidden){lastWake=Date.now();baoLai();}},Math.max(250,800-(Date.now()-lastWake)));}
 async function ketNoi(id){
  if(!id||!/^[0-9a-f-]{36}$/i.test(id)||closed||id===key&&channel)return;
  const v=++gen;const prev=channel;channel=null;key=id;setState(false);if(prev)try{await client.removeChannel(prev);}catch{}
  if(v!==gen||closed)return;
  try{channel=client.channel('ht-online-'+id,{config:{private:false,broadcast:{self:false,ack:false}}});channel.on('broadcast',{event:'cap_nhat'},()=>{received=true;wake();}).subscribe(status=>{if(v!==gen||closed)return;setState(status==='SUBSCRIBED');if(connected)wake();});}catch{channel=null;setState(false);}
 }
 function dong(){closed=true;gen++;clearTimeout(timer);timer=null;const prev=channel;channel=null;key=null;setState(false);if(prev)void client.removeChannel(prev).catch(()=>{});}
 return {ketNoi,dong,get connected(){return connected;},get healthy(){return connected&&received;}};
}
export function taoTheSanPham(p,{onView}={}){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const box=el('div');box.className='ht113-the-sp';const img=el('img');img.alt=String(p.tensp||p.masp);img.loading='lazy';img.src='https://rddjrmbyftlcvrgzlyby.supabase.co/storage/v1/object/public/anhsanpham/'+encodeURIComponent(String(p.masp))+'.JPG';img.onerror=()=>img.remove();
 const body=el('div');body.append(el('strong',p.tensp||p.masp),el('div',String(p.masp)+(p.size?' · Size '+(p.size_hien_thi||p.size):'')));const price=el('div');price.className='ht113-gia';const gross=Number(p.gia_bao),net=Number(p.gia_sau_km??p.gia_bao);const fmt=n=>n.toLocaleString('vi-VN')+' đ';if(Number.isFinite(gross)&&Number.isFinite(net)&&net<gross)price.append(el('del',fmt(gross)),document.createTextNode(' '));if(Number.isFinite(net))price.append(el('strong',fmt(net)));body.append(price,el('small','Giá tại thời điểm gửi; shop xác nhận lại trước khi mua.'));box.append(img,body);if(onView){const b=el('button','Xem mẫu');b.type='button';b.className='secondary';b.onclick=()=>onView(p);body.append(b);}return box;
}
