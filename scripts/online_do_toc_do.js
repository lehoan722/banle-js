/* V3.1.3 – opt-in, local-only performance audit. No customer data, credentials or URLs. */
(()=>{
 const KEY='ht_online_audit_v313';const MAX=600;let state={on:false,rows:[]};
 try{const old=JSON.parse(sessionStorage.getItem(KEY)||'null');if(old&&Array.isArray(old.rows))state={on:old.on===true,rows:old.rows.slice(-MAX)};}catch{}
 const p=new URLSearchParams(location.search);if(p.get('audit')==='1'){state.on=true;try{const u=new URL(location.href);u.searchParams.delete('audit');history.replaceState(history.state,'',u.pathname+u.search+u.hash);}catch{}}
 const safe=s=>String(s||'').replace(/[^a-zA-Z0-9_.-]/g,'_').slice(0,100);
 const round=n=>Math.round(n*10)/10;
 function persist(){try{sessionStorage.setItem(KEY,JSON.stringify(state));}catch{}}
 function add(name,ms,extra={}){if(!state.on||!Number.isFinite(ms))return;state.rows.push({at:new Date().toISOString(),stage:safe(name),ms:round(ms),...extra});if(state.rows.length>MAX)state.rows.splice(0,state.rows.length-MAX);}
 function begin(name){if(!state.on)return ()=>{};const t=performance.now();let done=false;return (ok=true)=>{if(done)return;done=true;add(name,performance.now()-t,{ok:!!ok});};}
 function paint(name){if(!state.on||document.hidden)return;const end=begin(name);requestAnimationFrame(()=>requestAnimationFrame(()=>end()));}
 function api(name,ms,status,server,bodyMs){if(!state.on)return;const timings=[];for(const raw of String(server||'').split(',')){const m=raw.trim().match(/^([A-Za-z0-9_.-]{1,100});dur=([0-9.]+)$/);if(m&&Number.isFinite(Number(m[2])))timings.push({stage:m[1],ms:Number(m[2])});}add('api.'+name,ms,{http:Number(status)||0,body_ms:round(bodyMs||0),server:timings});}
 function update(){const b=document.getElementById('online-audit-toggle');if(b)b.textContent=state.on?'Đo tốc độ: ĐANG BẬT':'Đo tốc độ';const box=document.getElementById('online-audit-panel');if(box)box.hidden=!state.on;}
 function nav(){const n=performance.getEntriesByType('navigation')[0];if(!n)return;const out={};for(const k of ['duration','responseStart','responseEnd','domInteractive','domContentLoadedEventEnd','loadEventEnd','requestStart','connectStart','connectEnd'])out[k]=round(n[k]||0);return out;}
 function resources(){const out={};for(const r of performance.getEntriesByType('resource')){const k=safe(r.initiatorType);const x=out[k]||={count:0,total_ms:0,max_ms:0};x.count++;x.total_ms=round(x.total_ms+r.duration);x.max_ms=round(Math.max(x.max_ms,r.duration));}return out;}
 function exportFile(){persist();const report={version:'3.1.3',created_at:new Date().toISOString(),navigation:nav(),resource_summary:resources(),rows:state.rows};const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='HOANTUYET_ONLINE_DO_TOC_DO_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
 window.HTOnlineAudit={get enabled(){return state.on;},begin,paint,api,add};
 function init(){document.getElementById('online-audit-toggle')?.addEventListener('click',()=>{state.on=!state.on;persist();update();});document.getElementById('online-audit-export')?.addEventListener('click',exportFile);document.getElementById('online-audit-clear')?.addEventListener('click',()=>{state.rows=[];persist();});document.getElementById('online-audit-stop')?.addEventListener('click',()=>{state.on=false;persist();update();});update();persist();if(state.on)add('page.script_ready',performance.now());}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
 window.addEventListener('pagehide',persist);document.addEventListener('visibilitychange',()=>{if(document.hidden)persist();});
})();
