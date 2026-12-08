/* Hoan Tuyet - tem vo hop QR. 35 x 19 mm, QR includes quiet zone. */
(()=>{
const cache=new Map();const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function fail(s){alert(s);throw new Error(s)}
window.taoTemVoHopQR=function(t){
 const ma=String(t.masp??'').trim().toUpperCase(), size=String(t.size??'').trim().toUpperCase();
 if(!ma||ma.length>80||/[\x00-\x1f]/.test(ma))fail('Mã sản phẩm không hợp lệ: '+ma);
 const payload=ma+(size&&size!=='0'?'_'+size:'');if(payload.length>100)fail('Mã QR quá dài: '+ma);
 if(cache.has(payload))return cache.get(payload);
 if(typeof QRious!=='function')fail('Không tải được thư viện tạo QR. Không in tem này.');
 const qr=new QRious({value:payload,size:580,padding:80,level:'M',background:'white',foreground:'black'});
 const ctx=document.createElement('canvas').getContext('2d');const chars=Array.from(ma), lines=[chars.slice(0,4).join(''),chars.slice(4,10).join(''),chars.slice(10).join('')].filter(Boolean);
 const fs=lines.length===1?[100]:lines.length===2?[100,66]:[91,48,27], ys=lines.length===1?[125]:lines.length===2?[87,159]:[76,130,167];
 const text=lines.map((v,i)=>{ctx.font=`700 ${fs[i]}px Arial`;const width=ctx.measureText(v).width;return `<text x="80" y="${ys[i]}" font-family="Arial,sans-serif" font-weight="700" font-size="${fs[i]}" text-anchor="middle" ${width>154?'textLength="154" lengthAdjust="spacingAndGlyphs"':''}>${esc(v)}</text>`;}).join('');
 const html=`<div class="tem tem-vohop-qr-tomy108" style="width:35mm;height:19mm;display:flex;align-items:center;justify-content:space-between;background:#fff;box-sizing:border-box;overflow:hidden;border:0;margin:0;padding:0 .25mm;"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 180" style="width:16mm;height:18mm;flex:none;display:block;fill:#000">${text}</svg><img alt="QR ${esc(payload)}" src="${qr.toDataURL()}" style="width:18mm;height:18mm;flex:none;display:block;image-rendering:pixelated;"/></div>`;
 if(cache.size>=1000)cache.clear();cache.set(payload,html);return html;
};})();
