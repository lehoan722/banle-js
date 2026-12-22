import {tachSoDo} from './hoi_thoai_v14.js';
export const viet=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d').replace(/[^a-z0-9]+/g,' ').trim();
export const ho=/\b(?:mua ho|mua giup|mua tang|tang cho|cho nguoi khac|cho nguoi (?:cao|nang|khoang|[0-9]+)|cho (?:con|vo|chong|bo|me|ban(?! than)|chau|be)|(?<!quan )(?:con|vo|chong|bo|me|ban|chau|be) (?:anh|toi|minh|chi|em|cao|mac|di|nang)|con trai|con gai|cho em trai|cho anh trai|cho chi gai)\b/;
const minh=/\b(?:cho (?:chinh )?(?:ban than|minh|toi)(?: thoi)?|cho chinh (?:anh|em|chi)|quay lai (?:cho )?(?:anh|em|chi)|mua cho (?:anh|chi) (?:mac|di)|cua (?:anh|toi|chi) (?:thi|la))\b/;
export function noiBo(x,loai){
 let s=viet(x).replaceAll(' ','').toUpperCase();
 if(loai==='giay')return /^(?:3[89]|4[0-8])$/.test(s)?s:'';
 if(loai==='quan'&&/^([23]\d)$/.test(s)&&+s>=28&&+s<=37)return String(+s+10);
 s=({MO:'M',LO:'L',ET:'S',XXL:'2XL',XXXL:'3XL'})[s]||s.replace(/^([2-8])X$/,'$1XL');
 const i=['S','M','L','XL','2XL','3XL','4XL','5XL','6XL','7XL','8XL'].indexOf(s);
 if(i>=0)return String(38+i);
 return /^(?:3[89]|4[0-8])$/.test(s)?s:'';
}
export function kichCo(txt){
 const q=viet(txt),out={};
 const re=/\b(ao|quan|giay|dep|polo|jean|sneaker)\s+(?:(?:phong|thun|bo|jean|jeans|polo|so mi|the thao|da|tay|tay dai|kaki|thuong|hay|van|mac|di|la|cua anh|size|sz|sai|co|so|form)\s+){0,6}(\d{2}|[2-8]xl|xxxl|xxl|xl|s|m|l|mo|lo|et)\b/g;
 for(const m of q.matchAll(re)){
  const k=/giay|dep|sneaker/.test(m[1])?'giay':/quan|jean/.test(m[1])?'quan':'ao';
  if(noiBo(m[2],k))out['size_'+k]=m[2].toUpperCase();
 }
 return out;
}
export function capNhatTuTin(txt){
 const s=String(txt||'').trim().normalize('NFC'),q=viet(s);
 if(ho.test(q)&&!/\b(gia su|neu|khong phai|khong mua ho)\b/.test(q))return {doi_tuong:'nguoi_khac'};
 if(/\b(?:gia su|neu|khong phai|khong mac|khong di|khong cao|khong nang|bao nhieu|dung khong|hay la)\b/.test(q)||s.includes('?'))return {};
 const h=minh.test(q)||/^(?:chinh )?(?:anh|toi|minh|chi) (?:thuong |hay )?(?:di giay|mac ao|mac quan)/.test(q)?{doi_tuong:'ban_than'}:{};
 const a=tachSoDo(s.replace(/\b([1-9])\s+(?:lăm|lam|năm|nam)(?=\s*(?:kg|cân|can))/giu,(_,d)=>d+'5').replace(/[,;.!](?=\s|$)/g,' '));
 if(!a.ambiguous)Object.assign(h,a.h);
 if(/\b(?:tim|gui|xem|lay|chon|cho toi|kiem tra|muon mua|con hang)\b/.test(q)&&!/(thuong mac|thuong di|hay mac|hay di|anh mac|anh di|toi mac|toi di)/.test(q))return h;
 if(/\b(?:thuong|hay|van|mac|di giay|di dep|cua anh|cua toi|size cua)\b/.test(q)||Object.keys(a.h).length){
  if(!/\b(?:hoac|den|hay size)\b|\d\s*[-/]\s*\d/.test(s.toLowerCase()))Object.assign(h,kichCo(q));
 }
 return h;
}
