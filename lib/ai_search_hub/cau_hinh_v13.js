// Separate kill switches: staff assist and automatic production pilot.
export const DOMAIN_CHINH_THUC=Object.freeze(['hoantuyet.vn','www.hoantuyet.vn','app.hoantuyet.vn']);
export const uuidHub=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
const bat=x=>typeof x==='string'&&x.trim()==='1';
export function laProductionHub(env=process.env){
 const e=env.VERCEL_ENV,t=env.VERCEL_TARGET_ENV,r=env.VERCEL_GIT_COMMIT_REF;
 return (e==='production'||t==='production')&&(!e||e==='production')&&(!t||t==='production')&&(!r||r==='main');
}
export function originChinhThucHub(req,env=process.env){
 const h=req?.headers||{}, host=String(h.host||'').toLowerCase();
 return laProductionHub(env)&&DOMAIN_CHINH_THUC.includes(host)&&h.origin==='https://'+host&&(!h['sec-fetch-site']||h['sec-fetch-site']==='same-origin');
}
export function hubCRMChoPhep(req,env=process.env){return originChinhThucHub(req,env)&&bat(env.AI_SEARCH_HUB_BAT)&&bat(env.AI_SEARCH_HUB_CRM_BAT);}
export function danhSachPhongThu(env=process.env){
 const s=String(env.AI_SEARCH_HUB_PHONG_THU||'').trim();if(!s)return [];
 const a=s.split(',').map(x=>x.trim().toLowerCase());
 return a.length<=10&&a.every(uuidHub)?[...new Set(a)]:[];
}
export function hubTuDongChoPhep(phong,env=process.env){
 return laProductionHub(env)&&bat(env.AI_SEARCH_HUB_BAT)&&bat(env.AI_SEARCH_HUB_AUTO_BAT)&&uuidHub(phong)&&danhSachPhongThu(env).includes(phong.toLowerCase());
}
export function trangThaiHub(req,phong,env=process.env){
 return {hub_crm_bat:hubCRMChoPhep(req,env),hub_auto_phong:originChinhThucHub(req,env)&&hubTuDongChoPhep(phong,env)};
}
