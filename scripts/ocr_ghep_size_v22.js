export const norm=s=>String(s??'').normalize('NFKC').toUpperCase().replace(/Đ/g,'D').replace(/\s+/g,'');
export function sizeChuan(s,small=false){const t=norm(s).match(/^(?:(?:SIZE|EUR|EU|尺码|码数)[:：]?)?(\d{1,3})(?:MM|\(2[.,]?5\))?$/);if(!t)return null;const n=+t[1];if(n>=38&&n<=46)return n;if(n>=240&&n<=275&&(n-240)%5===0)return 38+(n-240)/5;if(small&&n>=4&&n<=11)return n+34;return null;}
export function matchRank(s,q,method='contains',fuzzy=false){s=norm(s);q=norm(q);if(!q)return 3;if(s===q)return 4;if(method==='exact')return 0;if(s.startsWith(q))return 3;if(method==='contains'&&s.includes(q))return 2;if(!fuzzy||q.length<4)return 0;const equiv=c=>({O:'0',Q:'0',I:'1',L:'1',Z:'2',S:'5',G:'6',B:'8',A:'4'}[c]||c);for(let i=0;i<=(method==='contains'?s.length-q.length:0);i++){const p=s.slice(i,i+q.length);if(p.length===q.length&&[...p].every((c,j)=>equiv(c)===equiv(q[j])))return 1;}return 0;}
const cx=b=>(b[0]+b[2])/2,cy=b=>(b[1]+b[3])/2,w=b=>b[2]-b[0],h=b=>b[3]-b[1];
const ov=(a,b)=>Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]))/Math.max(1,Math.min(w(a)*h(a),w(b)*h(b)));
export function ghepSize(results,rawLines,labels=[],image=null){
 const lines=rawLines.filter(l=>l.b?.length===4&&l.conf>=45);const unique=[];for(const l of [...lines].sort((a,b)=>b.conf-a.conf)){if(!unique.some(n=>norm(n.raw)===norm(l.raw)&&ov(n.b,l.b)>.65))unique.push(l);}
 const nums=unique.filter(l=>sizeChuan(l.raw,true)!==null);const headers=unique.filter(l=>/^(SIZE|尺码|码数)$/.test(norm(l.raw)));const codes=unique.filter(l=>/^(CODE|STYLENO\.?)$/.test(norm(l.raw)));
 for(const r of results){const b=r.b,H=Math.max(8,h(b)),W=Math.max(12,w(b)),x=cx(b),y=cy(b);let options=[];const offer=(l,score,reason,small=false,override=null)=>{const s=override??sizeChuan(l.raw,small);if(s===null||l.conf<45||ov(b,l.b)>.25)return;options.push({size:s,raw:l.raw,conf:l.conf,b:l.b,score,reason});};
 // Single-row table: require CODE/STYLE heading over code and SIZE heading to its right.
 const head=codes.filter(l=>Math.abs(cx(l.b)-x)<W*.8&&y-cy(l.b)>0&&y-cy(l.b)<H*3).sort((a,b)=>Math.abs(cy(a.b)-y)-Math.abs(cy(b.b)-y))[0];
 if(head){const sh=headers.filter(l=>cx(l.b)>x&&cx(l.b)-x<Math.max(W*6,H*20)&&Math.abs(cy(l.b)-cy(head.b))<H*1.6).sort((a,b)=>cx(a.b)-cx(b.b))[0];if(sh){const row=nums.filter(l=>cx(l.b)>x+W*.45&&cx(l.b)<cx(sh.b)+Math.max(W*1.9,H*5)&&Math.abs(cy(l.b)-y)<H*1.1&&cy(l.b)>cy(sh.b)+h(sh.b)*.4);const printed=row.filter(l=>h(l.b)<H*.65);const grid=printed.length>=3||row.some(l=>h(l.b)<H*.65)&&row.some(l=>sizeChuan(l.raw)!==null&&Math.abs(cy(l.b)-cy(sh.b))<H*.8);for(const l of row){if(grid&&(h(l.b)<H*.75||sizeChuan(l.raw)===null))continue;if(Math.abs(cx(l.b)-cx(sh.b))<Math.max(W*1.5,H*5)||grid)offer(l,grid?75:90,'cot SIZE',true);}
 // Grid labels: printed numeric row plus red ink underneath; infer column only when clear.
 if(image&&grid&&printed.length>=3){for(const l of printed){const p=l.b,bb=[p[0]-w(p)*.25,p[3],p[2]+w(p)*.25,p[3]+H*1.05];const ink=image(bb);if(ink>.035)offer(l,96+Math.min(5,ink*20),'o size co muc do',false);}}
 }}
 // Manufacturer label: prefer two agreeing size systems on the same row below code.
 const local=nums.filter(l=>Math.abs(cx(l.b)-x)<Math.max(W*1.45,H*5)&&Math.abs(cy(l.b)-y)<Math.max(H*5,W*.7)&&ov(b,l.b)<.2);
 for(const l of local){const s=sizeChuan(l.raw);if(s===null)continue;const p=local.find(n=>n!==l&&sizeChuan(n.raw)===s&&/^\d{3}/.test(norm(n.raw))!==/^\d{3}/.test(norm(l.raw))&&Math.abs(cy(n.b)-cy(l.b))<Math.max(h(l.b),h(n.b))*1.4&&Math.abs(cx(n.b)-cx(l.b))<Math.max(W*1.8,H*5));if(p)offer(l,88,'hai he size khop');}
 // Printed EU value beside a millimetre token, including noisy OCR suffix: mark only as candidate.
 for(const l of local){if(!/^(3[89]|4[0-6])$/.test(norm(l.raw)))continue;const s=sizeChuan(l.raw);const p=unique.find(n=>new RegExp('^'+(240+(s-38)*5)+'(?:[^0-9]|[0-9]{1,3})').test(norm(n.raw))&&cx(n.b)>cx(l.b)&&cx(n.b)-cx(l.b)<Math.max(W,H*5)&&Math.abs(cy(n.b)-cy(l.b))<Math.max(h(l.b),h(n.b))&&cy(l.b)>y+H*.5);if(p&&Math.abs(cx(l.b)-x)<W*.85)offer(l,82,'size EU va chuoi mm can kiem tra');}
 // Explicit size heading immediately beside or above a number, inside a shared detected label.
 const shared=labels.filter(a=>ov(a.b,b)>.8&&w(a.b)<W*9&&h(a.b)<Math.max(H*12,W*2));for(const a of shared){for(const l of nums){if(ov(a.b,l.b)<.8||ov(b,l.b)>.2)continue;const same=headers.some(k=>ov(a.b,k.b)>.8&&Math.abs(cx(k.b)-cx(l.b))<Math.max(w(k.b),w(l.b))*1.5&&cy(l.b)>cy(k.b));if(same)offer(l,84,'cung tem va tieu de size',true);}}
 // Keep less certain local evidence separate. Never use a lone small number as size.
 if(!options.length){for(const l of local){if(sizeChuan(l.raw)===null)continue;const dy=cy(l.b)-y,dx=Math.abs(cx(l.b)-x);if(dy>H*.5&&dx<W*.9&&dy<Math.max(H*4,W*.65)&&l.conf>=85)offer(l,60,'gan ma, can xac minh');}}
 options.sort((a,b)=>b.score-a.score||b.conf-a.conf);const best=options[0],conflict=best&&options.some(a=>a.size!==best.size&&a.score>=best.score-8);r.size=best&&!conflict&&best.score>=80?best.size:null;r.size_status=conflict?'mau_thuan':r.size!==null?'ung_vien':'chua_ro';r.size_evidence=options.slice(0,12);}
 return results;
}
