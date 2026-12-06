// Tem lưới: xác định hàng in sẵn theo đường nghiêng, đọc hàng viết tay riêng.
const cx=b=>(b[0]+b[2])/2,cy=b=>(b[1]+b[3])/2,w=b=>b[2]-b[0],h=b=>b[3]-b[1];
const inside=(a,b)=>cx(b)>=a[0]&&cx(b)<=a[2]&&cy(b)>=a[1]&&cy(b)<=a[3];
const n=s=>String(s).normalize('NFKC').trim().toUpperCase().replace(/\s+/g,'');
const eu=s=>/^(3[89]|4[0-6])$/.test(n(s))?+n(s):null;
export function luoiSize(r,lines,labels){
 const H=h(r.b),W=w(r.b); if(H>W*1.4)return null;
 const aa=labels.filter(a=>inside(a.b,r.b)&&w(a.b)>W*2&&w(a.b)<W*12&&h(a.b)<H*6).sort((a,b)=>w(a.b)*h(a.b)-w(b.b)*h(b.b));
 for(const a of aa){const ls=lines.filter(l=>inside(a.b,l.b));const hd=ls.filter(l=>/^(CODE|STYLENO\.?)$/.test(n(l.raw))&&Math.abs(cx(l.b)-cx(r.b))<W&&cy(l.b)<cy(r.b)).sort((a,b)=>cy(b.b)-cy(a.b))[0];if(!hd)continue;
 const sh=ls.find(l=>n(l.raw)==='SIZE'&&cx(l.b)>cx(hd.b)+W&&Math.abs(cy(l.b)-cy(hd.b))<H*1.5);if(!sh)continue;
 const slope=(cy(sh.b)-cy(hd.b))/(cx(sh.b)-cx(hd.b));if(Math.abs(slope)>.3)continue;
 const Y=b=>cy(b)-slope*(cx(b)-cx(r.b));const headY=Y(hd.b);
 const printed=ls.filter(l=>/^[-]?(3[89]|4[0-6])$/.test(n(l.raw))&&h(l.b)<H*.65&&cx(l.b)>r.b[2]+H*.05&&Y(l.b)>headY&&Y(l.b)<Y(r.b)-H*.15);
 const distinct=new Set(printed.map(l=>n(l.raw).replace(/^-/ ,'')));if(distinct.size<2)continue;
 const rowY=printed.map(l=>Y(l.b)).sort((a,b)=>a-b)[Math.floor(printed.length/2)];
 const left=Math.max(a.b[0],r.b[2]+H*.05,Math.min(...printed.map(l=>l.b[0]))-W*.65),right=a.b[2];
 const top=Math.max(a.b[1],rowY+slope*(right-cx(r.b))+H*.17),bottom=a.b[3];
 const crop=[Math.floor(left),Math.floor(top),Math.ceil(right),Math.ceil(bottom)];
 return {label:a.b,crop,printed,rowY,slope,Y,lines:ls.filter(l=>cx(l.b)>left&&Y(l.b)>rowY+H*.35&&h(l.b)>=H*.48&&Y(l.b)<Y(r.b)+H*.85)};
 }return null;
}
export function bangChungLuoi(r,g,ink){const out=[];for(const l of g.lines){const s=eu(l.raw);if(s===null||l.conf<45)continue;const red=ink?Math.max(ink(l.b,'do'),ink(l.b,'xanh')):0;const targeted=l.kind==='do_luoi';if(ink&&red<.012&&!targeted)continue;const score=targeted&&l.conf>=75?94:red>=.018&&l.conf>=50?88: l.conf>=75?81: 65;out.push({size:s,raw:l.raw,b:l.b,conf:l.conf,score,reason:'chu size hang viet tay; khong suy tu cot in',red});}return out;}
