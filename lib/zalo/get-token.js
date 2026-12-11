import {taoDbApi,xacThucApi,tuChoiApi} from '../xac_thuc_api_nghiep_vu.js';
export default async function handler(req, res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).json({ok:false,error:'Use POST with personal Admin Bearer token'});
  try {
    const a=await xacThucApi(req,taoDbApi());
    if(!a.ok)return tuChoiApi(res,a);
    if(!a.admin)return tuChoiApi(res,{status:403});
    const code = req.body?.code;

    if (typeof code!=="string"||!code.trim()||code.length>2048) {
      return res.status(400).json({
        ok: false,
        error: "Thiếu code trong JSON body"
      });
    }

    const response = await fetch("https://oauth.zaloapp.com/v4/oa/access_token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        secret_key: process.env.ZALO_OA_SECRET_KEY
      },
      body: new URLSearchParams({
        code,
        app_id: process.env.ZALO_APP_ID,
        grant_type: "authorization_code"
      })
    });

    const data = await response.json();
    return res.status(200).json(data);

  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: "Zalo token exchange failed"
    });
  }
}
