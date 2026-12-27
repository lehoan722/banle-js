// Data only; never execute model-provided code or arbitrary URLs.
const id=x=>typeof x==='string'&&/^[\p{L}\d_. +()-]{1,100}$/u.test(x);
const code=x=>typeof x==='string'&&/^[A-Z0-9_. +()-]{1,100}$/.test(x);
export function hanhDong19a(a){
 if(!a||typeof a!=='object')return null;
 if(['cart','start','sale'].includes(a.op))return {op:a.op};
 if(!['group','search'].includes(a.op)||!id(a.group))return null;
 if(a.op==='search'&&!code(a.code))return null;
 const out={op:a.op,group:a.group,...(a.op==='search'?{code:a.code}:{})};
 if(a.op==='group'&&a.choices){if(!Array.isArray(a.choices)||a.choices.length>12||!a.choices.every(code))return null;out.choices=[...new Set(a.choices)];}
 if(a.size!=null&&a.size!==''){if(!/^(0|3[89]|4[0-8])$/.test(a.size))return null;out.size=String(a.size);}
 if(a.mau){if(!id(a.mau))return null;out.mau=a.mau;}
 if(a.form){if(!['BO','VUA','RONG'].includes(a.form))return null;out.form=a.form;}
 for(const k of ['min','max'])if(a[k]!=null){if(!Number.isSafeInteger(a[k])||a[k]<0||a[k]>100000000)return null;out[k]=a[k];}
 if((out.min??0)>(out.max??100000000))return null;
 if(a.height!=null||a.weight!=null){if(!Number.isFinite(a.height)||a.height<50||a.height>250||!Number.isFinite(a.weight)||a.weight<10||a.weight>300)return null;out.height=a.height;out.weight=a.weight;}
 out.sale=a.sale===true;out.self=a.self!==false;
 return out;
}
const marker=/\n\[\[HT19A:([^\n\]]{1,900})\]\]$/;
export function ganHanhDong19a(text,a){
 const safe=hanhDong19a(a);if(!safe)return text;const marker='\n[[HT19A:'+encodeURIComponent(JSON.stringify(safe))+']]';return marker.length<=850?String(text).slice(0,1000-marker.length)+marker:text;
}
export function tachHanhDong19a(text){
 text=String(text||'');const m=text.match(marker);if(!m)return {text,action:null};
 try{return {text:text.slice(0,m.index),action:hanhDong19a(JSON.parse(decodeURIComponent(m[1])))};}catch{return {text:text.slice(0,m.index),action:null};}
}
