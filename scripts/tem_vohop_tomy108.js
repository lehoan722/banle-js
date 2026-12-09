/* Hoan Tuyet V4.0A - tem vo hop 5 ky tu lon; QR chi de quet gan. */
(()=>{
'use strict';
const cache=new Map();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ctx=document.createElement('canvas').getContext('2d');
const FONT='Arial, sans-serif';
const QR_MM=8; // 7 hoac 8 sau khi kiem thu may quet; bao gom vien trang
const TOP=170-QR_MM*10-3; // don vi 0.1 mm; giu khoang cach 0.3 mm
function fail(s){alert(s);throw new Error(s)}
// Fit theo bien muc that, khong theo chieu cao dong CSS. Giu ty le doc toi da.
function fit(v,x,y,w,h,stretch=false){
 if(!v)return '';
 ctx.font='700 100px '+FONT;
 const m=ctx.measureText(v), l=m.actualBoundingBoxLeft??0,r=m.actualBoundingBoxRight??m.width;
 const a=m.actualBoundingBoxAscent??75,d=m.actualBoundingBoxDescent??0;
 const bw=Math.max(1,l+r), bh=Math.max(1,a+d);
 const uniform=Math.min(w/bw,h/bh), sx=stretch?w/bw:uniform, sy=uniform;
 const tx=x+(w-bw*sx)/2+l*sx, ty=y+(h-bh*sy)/2+a*sy;
 return `<text font-family="${FONT}" font-size="100" font-weight="700" transform="translate(${tx} ${ty}) scale(${sx} ${sy})">${esc(v)}</text>`;
}
function splitBottom(s,w,h){
 if(!s)return [];
 const chars=Array.from(s); ctx.font='700 100px '+FONT;
 const score=(v,hh)=>{const m=ctx.measureText(v);return Math.min(w/Math.max(1,m.width),hh/Math.max(1,(m.actualBoundingBoxAscent??75)+(m.actualBoundingBoxDescent??0)));};
 const oneScore=score(s,h); let best=[s], bestScore=0, bestBalance=Infinity;
 for(let i=1;i<chars.length;i++){
  const a=chars.slice(0,i).join(''),b=chars.slice(i).join('');
  const q=Math.min(score(a,(h-3)/2),score(b,(h-3)/2));
  const balance=Math.abs(ctx.measureText(a).width-ctx.measureText(b).width);
  if(q>bestScore+1e-8||(Math.abs(q-bestScore)<1e-8&&balance<bestBalance)){best=[a,b];bestScore=q;bestBalance=balance;}
 }
 return bestScore>oneScore*1.12?best:[s];
}
window.taoTemVoHopQR=function(t){
 const ma=String(t.masp??'').trim().toUpperCase(),size=String(t.size??'').trim().toUpperCase();
 if(!ma||ma.length>80||/[\x00-\x1f]/.test(ma))fail('Mã sản phẩm không hợp lệ: '+ma);
 const payload=ma+(size&&size!=='0'?'_'+size:'');
 if(payload.length>100)fail('Mã QR quá dài: '+ma);
 if(cache.has(payload))return cache.get(payload);
 if(typeof QRious!=='function')fail('Không tải được thư viện tạo QR. Không in tem này.');
 // QRious padding la pixel; 100/580 dam bao it nhat 4 module ngay ca QR version 1.
 const qr=new QRious({value:payload,size:580,padding:100,level:'M',background:'white',foreground:'black'});
 const chars=Array.from(ma), first=chars.slice(0,5).join(''),rest=chars.slice(5).join('');
 const q=QR_MM*10, by=10+TOP+3, bw=330-q-5;
 const lines=splitBottom(rest,bw,q), lh=lines.length===2?(q-3)/2:q;
 const top=fit(first,10,10,330,TOP,true);
 const bottom=lines.map((v,i)=>fit(v,10,by+i*(lh+3),bw,lh)).join('');
 const html=`<div class="tem tem-vohop-qr-tomy108" style="width:35mm;height:19mm;display:block;position:relative;background:#fff;box-sizing:border-box;overflow:hidden;border:0;margin:0;padding:0;"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 350 190" style="width:35mm;height:19mm;display:block;fill:#000;">${top}${bottom}</svg><img alt="QR ${esc(payload)}" src="${qr.toDataURL()}" style="position:absolute;right:1mm;bottom:1mm;width:${QR_MM}mm;height:${QR_MM}mm;display:block;image-rendering:pixelated;"/></div>`;
 if(cache.size>=1000)cache.clear();cache.set(payload,html);return html;
};})();
