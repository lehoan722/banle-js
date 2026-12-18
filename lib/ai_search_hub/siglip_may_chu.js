import {timingSafeEqual,createHash} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {timHangHub,LoiHub} from '../lib/ai_search_hub/tim_hang.js';
let busy=false;
const hash=s=>createHash('sha256').update(s).digest();
function authorized(req){const k=process.env.AI_SEARCH_HUB_KEY||'';const v=req.headers.authorization;if(k.length<32||typeof v!=='string'||v.length>512||!v.startsWith('Bearer '))return false;return timingSafeEqual(hash(v.slice(7)),hash(k));}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({loi:'CHI_POST'});}
 if(process.env.AI_SEARCH_HUB_BAT!=='1')return res.status(503).json({loi:'HUB_CHUA_BAT'});
 if(!authorized(req))return res.status(401).json({loi:'KHONG_CO_QUYEN'});
 if(!String(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))return res.status(415).json({loi:'CAN_JSON'});
 let body;try{body=typeof req.body==='string'?JSON.parse(req.body):req.body;if(Buffer.byteLength(JSON.stringify(body)||'')>4096)throw Error();}catch{return res.status(400).json({loi:'JSON_KHONG_HOP_LE'});}
 if(busy){res.setHeader('Retry-After','3');return res.status(429).json({loi:'HUB_DANG_BAN'});}
 const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return res.status(503).json({loi:'THIEU_CAU_HINH_DB'});
 busy=true;
 try{
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init={})=>fetch(input,{...init,signal:init.signal?AbortSignal.any([init.signal,AbortSignal.timeout(18000)]):AbortSignal.timeout(18000)})}});
  const out=await timHangHub(db,body);return res.status(200).json(out);
 }catch(e){const code=e instanceof LoiHub?e.ma:'HUB_XU_LY_THAT_BAI';console.error('[ai_search_hub]',code);return res.status(e instanceof LoiHub?e.status:503).json({loi:code});}
 finally{busy=false;}
}
