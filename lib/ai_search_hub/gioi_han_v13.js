// One heavy Hub job per instance (not a global database rate limit). Reads only.
// Never wait in a queue; on timeout keep the slot until underlying inference settles.
let busy=false;
const loi=(ma,status)=>Object.assign(new Error(ma),{ma,status});
export async function chayHubGioiHan(db,deadline,fn){
 if(busy)throw loi('HUB_DANG_BAN',429);
 const ms=deadline-Date.now();if(ms<200)throw loi('HET_THOI_GIAN_HUB',504);
 busy=true;const ac=new AbortController();let timer;
 const scoped={rpc:(...a)=>{const q=db.rpc(...a);return typeof q?.abortSignal==='function'?q.abortSignal(ac.signal):q;},from:(...a)=>db.from(...a)};
 const work=Promise.resolve().then(()=>fn(scoped,Math.max(1,deadline-Date.now()),ac.signal)).finally(()=>{busy=false;});
 try{return await Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>{ac.abort();reject(loi('HET_THOI_GIAN_HUB',504));},ms);})]);}
 finally{clearTimeout(timer);}
}
