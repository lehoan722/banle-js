export const chuan=s=>String(s??'').toUpperCase().replace(/\s/g,'')
export function chiaVung(w,h,n=6){
 const cot=w>h?3:2,hang=n/cot,ds=[]
 for(let y=0;y<hang;y++)for(let x=0;x<cot;x++){
  ds.push([Math.max(0,(y-.14)/hang)*1000,Math.max(0,(x-.14)/cot)*1000,
   Math.min(1,(y+1.14)/hang)*1000,Math.min(1,(x+1.14)/cot)*1000])
 }
 return ds
}
export function toaDo(b,v){
 return [v[0]+b[0]*(v[2]-v[0])/1000,v[1]+b[1]*(v[3]-v[1])/1000,
 v[0]+b[2]*(v[2]-v[0])/1000,v[1]+b[3]*(v[3]-v[1])/1000]
}
function trung(a,b){
 const h=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))
 const w=Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]))
 const aa=(a[2]-a[0])*(a[3]-a[1]),bb=(b[2]-b[0])*(b[3]-b[1])
 return h*w/Math.min(aa,bb)>.65
}
export function ghep(ds){
 const out=[]
 for(const t of ds){
  let g=out.find(g=>trung(g.b,t.b))
  if(!g){g={...t,doc:[],kiem:null};out.push(g)}
  g.doc.push({...t})
 }
 return out.map((g,i)=>({...g,id:i+1}))
}
export function trangThai(t){
 if(!t.kiem||!t.kiem.ma||!t.kiem.size||t.kiem.mo)return false
 return t.doc.length>0&&t.doc.every(d=>!d.mo&&chuan(d.ma)===chuan(t.kiem.ma)&&chuan(d.size)===chuan(t.kiem.size))
}
export function ungVien(t){return [...t.doc,...(t.kiem?[t.kiem]:[])]}
export function khop(t,q,s=null){return ungVien(t).some(d=>(!q||chuan(d.ma).startsWith(chuan(q)))&&(s===null||d.size===s))}
