import crypto from 'node:crypto';
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const MAX_BODY=128*1024;
async function rawBody(req){
 if(Buffer.isBuffer(req.rawBody)||typeof req.rawBody==='string'){
  const b=Buffer.from(req.rawBody);if(!b.length||b.length>MAX_BODY)throw Error('RAW_BODY');return b;
 }
 if(req.readableEnded||typeof req[Symbol.asyncIterator]!=='function')throw Error('RAW_BODY');
 const parts=[];let n=0;
 for await(const chunk of req){const b=Buffer.from(chunk);n+=b.length;if(n>MAX_BODY)throw Error('RAW_BODY');parts.push(b);}
 if(!n)throw Error('RAW_BODY');return Buffer.concat(parts);
}
export async function verifyZaloWebhook(req,now=Date.now()){
 const secret=process.env.ZALO_WEBHOOK_SECRET,app=process.env.ZALO_APP_ID;
 if(!secret||!app)return {ok:false,status:503};
 const sig=String(req.headers?.['x-zevent-signature']||'').trim().match(/^(?:mac\s*=\s*)?([0-9a-f]{64})$/i);
 if(!sig)return {ok:false,status:401};
 let raw,body;
 try{raw=await rawBody(req);body=JSON.parse(raw.toString('utf8'));}catch{return {ok:false,status:400};}
 const timestamp=String(body?.timestamp??'');
 if(body?.app_id!==app||!/^\d{13}$/.test(timestamp)||Math.abs(now-Number(timestamp))>15*60*1000)return {ok:false,status:401};
 // Zalo OA documented format: SHA256(appId + raw JSON + timestamp + OAsecretKey).
 const expected=crypto.createHash('sha256').update(app,'utf8').update(raw).update(timestamp,'utf8').update(secret,'utf8').digest();
 if(!crypto.timingSafeEqual(expected,Buffer.from(sig[1],'hex')))return {ok:false,status:401};
 return {ok:true,body};
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== "POST") {
    return res.status(200).json({ ok: true, message: "Webhook alive" });
  }

  try {
    const verified=await verifyZaloWebhook(req);
    if(!verified.ok)return res.status(verified.status).json({ok:false,error:'Webhook verification failed'});
    const body=verified.body;

    const eventName = body.event_name || "";

    const sender = body.sender || {};
    const recipient = body.recipient || {};
    const messageObj = body.message || {};

    const zaloUserId =
      sender.id ||
      sender.user_id ||
      body.user_id ||
      null;

    const userIdByApp =
      sender.user_id_by_app ||
      body.user_id_by_app ||
      null;

    const messageText =
      messageObj.text ||
      body.text ||
      null;

    if (!zaloUserId && !userIdByApp) {
      return res.status(200).json({
        ok: true,
        skipped: true,
        reason: "No Zalo user id"
      });
    }

    const { error } = await supabase
      .from("zalo_users")
      .upsert(
        {
          zalo_user_id: zaloUserId ? String(zaloUserId) : null,
          user_id_by_app: userIdByApp ? String(userIdByApp) : null,
          last_event: eventName,
          last_message: messageText,
          updated_at: new Date().toISOString()
        },
        {
          onConflict: "zalo_user_id"
        }
      );

    if (error) throw error;

    return res.status(200).json({
      ok: true,
      zalo_user_id: zaloUserId,
      user_id_by_app: userIdByApp
    });
  } catch (err) {
    console.error("ZALO WEBHOOK ERROR");

    return res.status(503).json({ok:false,error:'Webhook processing failed'});
  }
}
