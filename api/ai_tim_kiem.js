// V1.1: giu nguyen kenh CLI Bearer key; them kenh quan tri Preview.
// Khong mo them Vercel Function. Khong tin is_admin tu frontend.
import {timingSafeEqual,createHash} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {timHangHub,LoiHub} from '../lib/ai_search_hub/tim_hang.js';
let busy=false;
const hash=s=>createHash('sha256').update(s).digest();
function authorized(req){
 const k=process.env.AI_SEARCH_HUB_KEY||'',v=req.headers.authorization;
 return k.length>=32&&typeof v==='string'&&v.length<=512&&v.startsWith('Bearer ')&&timingSafeEqual(hash(v.slice(7)),hash(k));
}
function taoDb(){
 const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return null;
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init={})=>fetch(input,{...init,signal:init.signal?AbortSignal.any([init.signal,AbortSignal.timeout(18000)]):AbortSignal.timeout(18000)})}});
}
async function xacThucAdmin(db,req){
 const h=req.headers.authorization;
 if(typeof h!=='string'||h.length>8192||!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(h))return 401;
 const {data,error}=await db.auth.getUser(h.slice(7));
 if(error||!data?.user?.id)return 401;
 const {data:a,error:e}=await db.from('admin_users').select('user_id,active,is_admin').eq('user_id',data.user.id).maybeSingle();
 if(e)return 503;
 return a?.active===true&&a?.is_admin===true?200:403;
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({loi:'CHI_POST'});}
 if(process.env.AI_SEARCH_HUB_BAT!=='1')return res.status(503).json({loi:'HUB_CHUA_BAT'});
 const ui=req.headers['x-ai-hub-client']==='preview-admin-v11';
 if(ui){
  // Fail closed: chi nhanh thu nghiem va moi truong Preview.
  if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='ai-search-hub-v101')return res.status(403).json({loi:'CHI_PREVIEW_V101'});
 }else if(!authorized(req))return res.status(401).json({loi:'KHONG_CO_QUYEN'});
 if(!String(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))return res.status(415).json({loi:'CAN_JSON'});
 let body;try{body=typeof req.body==='string'?JSON.parse(req.body):req.body;if(Buffer.byteLength(JSON.stringify(body)||'')>4096)throw Error();}catch{return res.status(400).json({loi:'JSON_KHONG_HOP_LE'});}
 // Kiem tra vector chi dung kenh CLI cu; UI chi doc cau hinh va tim hang.
 if(ui&&(!body||!['tim','kiem_tra'].includes(body.tac_vu)))return res.status(400).json({loi:'TAC_VU_KHONG_HOP_LE'});
 let db;
 try{
  db=taoDb();if(!db)return res.status(503).json({loi:'THIEU_CAU_HINH_DB'});
  if(ui){
   const status=await xacThucAdmin(db,req);
   if(status!==200)return res.status(status).json({loi:status===401?'PHIEN_KHONG_HOP_LE':status===403?'CHI_QUAN_TRI':'LOI_XAC_THUC'});
  }
 }catch{return res.status(503).json({loi:'LOI_XAC_THUC'});}
 if(busy){res.setHeader('Retry-After','3');return res.status(429).json({loi:'HUB_DANG_BAN'});}
 busy=true;
 try{
  const out=await timHangHub(db,body);return res.status(200).json(out);
 }catch(e){const code=e instanceof LoiHub?e.ma:'HUB_XU_LY_THAT_BAI';console.error('[ai_search_hub]',code);return res.status(e instanceof LoiHub?e.status:503).json({loi:code});}
 finally{busy=false;}
}
