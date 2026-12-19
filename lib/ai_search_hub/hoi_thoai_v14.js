// Natural Vietnamese request parsing. No external LLM and no personal data persistence.
import {chuan,phanTichMoTa} from '../../ai_tim_kiem/phan_tich_nhom_v13.js';
import {MAC_DINH,boSungMaNhom,giaiNhom} from '../online_ai_phan_loai.js';
export const clean=q=>String(q??'').normalize('NFC').trim().replace(/\s+/g,' ');
export const personal=q=>/\b\d{9,}\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[ .-]*){10,}|\b(?:dia chi|so dien thoai|cccd|can cuoc)\b/.test(chuan(q))||/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(q);
export const notSearch=/\b(nhan vien|nguoi that|khieu nai|chuyen khoan|thanh toan|dat hang|giu hang|chot don|doi tra|doi hang|bao hanh|gia bao nhieu|bao nhieu tien|con hang|het hang|la gi|nghia la gi|phoi|ket hop|doi mau|doi size|ma san pham|ma sp|masp|giao hang|ship|van chuyen|tra hang|hoan tien)\b/;
export const moreRe=/\b(them mau|gui them|mau khac|khac nua|them vai mau|them may mau|them mot so mau|them cho|them anh|them em)\b/;
export const moreOnly=q=>/^(?:(?:da|anh|em|cho|gui|them|xem|mau|khac|nua|minh|toi|vai|may|mot|so|nhe|nha|a|di) ?){2,14}$/.test(chuan(q))&&moreRe.test(chuan(q));
export const likelyGroup=/^(?:ao|quan|giay|dep|polo|sneaker|len|so mi|short|jean|jeans|bo rach|phong|thun|that lung|vi nam|mu|non|bo coc|bo dai|sip|kaki|denim)(?: |$)/;
const tokens=q=>clean(q).split(' ');
// V1.4.1: also accept subject + request verb and conventional quantity "it/mot it".
// Match on folded tokens but keep accents/meaning in remainder.
export function rutGonHoi(raw){
 const t=tokens(raw),n=t.map(chuan).join(' ');
 const m=n.match(/^(?:(?:da|shop|xin|vui long) )*(?:(?:anh|em|toi|minh|chi|bac|chu) (?:(?:muon|can|dang can|dang tim) |(?=(?:gui|tim|chon|cho|xem|tham khao|lay) )))?(?:(?:gui|tim|chon|cho|xem|tham khao|co|lay) )?(?:(?:cho|anh|em|toi|minh|chi|bac|chu|xem|them|mot it|it|vai|may|mot vai|mot so|cac|nhung|mau|san pham) )+/);
 // Never drop a prefix without a request cue (e.g. 'anh ...' in a measurement).
 const hit=m&&/\b(gui|tim|chon|cho|xem|tham khao|muon|can|mau|san pham|lay)\b/.test(m[0]);
 let out=hit?t.slice(m[0].trim().split(' ').length):t;
 while(out.length>1&&/^(?:a|nhe|nha|nhi|di|voi|khong)$/.test(chuan(out.at(-1)))){
  // "không" is only polite in a clear availability question, otherwise preserve negation.
  if(chuan(out.at(-1))==='khong')break;
  out.pop();
 }
 return out.join(' ');
}
export function sizeToken(q){
 let x=chuan(q).replace(/\s+/g,'');
 return ({mo:'m',lo:'l',et:'s',xxl:'2xl',xxxl:'3xl'})[x]||x.replace(/^([2-8])x$/,'$1xl');
}
export function sizeOnly(q){
 const m=chuan(q).match(/^(?:(?:da|anh|em|minh|toi) )*(?:(?:mac|di|lay|muon) )?(?:(?:size|sz|sai|xai|co) )?(\d{1,2}|[2-8] ?x(?: ?l)?|xxxl|xxl|xl|s|m|l|mo|lo|et)(?: nhe| nha| a)?$/);
 // Do not treat bare 'mờ'/'lỡ' as size outside an explicit size clause.
 if(!m||(['mo','lo','et'].includes(m[1])&&!/\b(size|sz|sai|xai|co)\b/.test(chuan(q))))return '';
 return sizeToken(m[1]);
}
export function tachSoDo(q){
 let rest=clean(q),h={},ambiguous=false;
 function take(re,key,fn){rest=rest.replace(re,(all,lead,...args)=>{
   const n=fn(...args);if(!Number.isFinite(n)||n<(key==='chieu_cao'?50:10)||n>(key==='chieu_cao'?250:300)){ambiguous=true;return all;}
   if(h[key]!=null&&h[key]!==n)ambiguous=true;h[key]=n;return lead+' ';
 });}
 const num=x=>Number(String(x).replace(',','.'));
 // Explicit units or height/weight words; never interpret a naked two-digit number as measurement.
 take(/(^|\s)(?:cao\s+)?([12])\s*m\s*(\d{1,2})(?![\d.,a-z])/giu,'chieu_cao',(a,b)=>100*Number(a)+Number(b)*(b.length===1?10:1));
 take(/(^|\s)(?:cao\s+)?([12])[.,](\d{1,2})\s*m\b/giu,'chieu_cao',(a,b)=>100*Number(a)+Number(b)*(b.length===1?10:1));
 take(/(^|\s)(?:cao\s+)?(\d{2,3}(?:[.,]\d+)?)\s*cm\b/giu,'chieu_cao',num);
 take(/(^|\s)cao\s+(\d{2,3}(?:[.,]\d+)?)(?![\d.,a-z])/giu,'chieu_cao',num);
 take(/(^|\s)(?:nặng\s+|nang\s+)?(\d{1,3}(?:[.,]\d+)?)\s*(?:kg|cân|can)(?![\p{L}\d])/giu,'can_nang',num);
 take(/(^|\s)(?:nặng|nang)\s+(\d{1,3}(?:[.,]\d+)?)(?![\d.,a-z])/giu,'can_nang',num);
 // Vietnamese shorthand m7 / m 7 only when accompanied by an explicit weight or 'cao'.
 if(h.can_nang!=null||/\bcao\s+m/i.test(rest)||/^m\s*\d{1,2}$/i.test(rest.trim()))take(/(^|\s)(?:cao\s+)?m\s*(\d{1,2})(?![\d.,a-z])/giu,'chieu_cao',b=>100+Number(b)*(b.length===1?10:1));
 const only=Object.keys(h).length>0&&/^(?:(?:da|anh|em|toi|minh|cao|nang|la|va|khoang|nhe|a|nha|can) ?)*$/.test(chuan(rest));
 return {h,rest:clean(rest),only,ambiguous};
}
// Explicit list keeps vague descriptors from becoming standalone product families.
const vague=new Set(['da','gio','phao','au','vai','tho','ni','rach','tay','moi','bet','luoi','khoa','chui','coc','co be','co tron','dai tay','coc tay','ngan tay','trang coc','trang dai','keo khoa','chui dau','the thao']);
function aliasHits(q,rules){
 const n=chuan(q);
 return (rules||[]).flatMap(r=>(r.aliases||[]).map(a=>({r,a:chuan(a)}))).filter(({a})=>a&&!vague.has(a)&&(n===a||n.startsWith(a+' '))).sort((a,b)=>b.a.length-a.a.length);
}
export function coAlias(q,rules=MAC_DINH){return aliasHits(rutGonHoi(q),rules).length>0;}
const same=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
export function suaMoTa(q,g,c,rules=MAC_DINH){
 // Basic shortcuts use actual V2 catalogue; no hardcoded group codes.
 let raw=clean(q),n=chuan(raw);
 if(/^bo rach(?: |$)/.test(n))raw='quần '+raw;
 if(/^phong(?: |$)/.test(n)&&!/^phong (?:nen|hop|thu|chat)\b/.test(n))raw='áo '+raw;
 if(/^thun(?: |$)/.test(n))raw='áo '+raw;
 raw=raw.replace(/\b(size|sz|sai|xai|cỡ|co)\s*[:.]?\s*([2-8]\s*x(?:\s*l)?|xxxl|xxl|mờ|mo|lờ|lo|ét|et)(?=\s|$)/giu,(_,k,v)=>'size '+sizeToken(v));
 // Resolve exact longest current dictionary alias, never widen/override an active mismatch.
 const hits=aliasHits(raw,rules),a=hits[0]?.a;
 if(!a)return raw;
 const sameHits=hits.filter(x=>x.a===a),ids=new Set(sameHits.map(x=>x.r.id));
 if(ids.size!==1)return raw;
 const rule=hits[0].r;if(!rule.groups?.length)return raw;
 const allowed=giaiNhom(boSungMaNhom(rule),g.map(x=>({code:x.manhom,name:x.tennhom})),g);
 if(!allowed.length)return raw;
 try{const direct=phanTichMoTa(raw,g,c);if(direct&&same(direct.nhomAi,allowed))return raw;}catch{}
 const tail=tokens(raw).slice(a.split(' ').length).join(' ');
 // Keep visual semantics: a canonical alias or explicit visual phrase must actually parse as such.
 for(const alias of [...rule.aliases,...(rule.visual||[])]){
  try{
   const d=phanTichMoTa(alias,g,c);
   if(!d||!same(d.nhomAi,allowed)||(rule.visual?.length?!d.chiTiet:!!d.chiTiet))continue;
   const candidate=clean(alias+' '+tail);
   const full=phanTichMoTa(candidate,g,c);
   if(full&&same(full.nhomAi,allowed))return candidate;
  }catch{}
 }
 return raw;
}
