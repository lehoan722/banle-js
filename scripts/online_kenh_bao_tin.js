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
export {taoTheSanPhamMoi as taoTheSanPham} from './online_the_san_pham_v21313a.js?v=21313a1';
