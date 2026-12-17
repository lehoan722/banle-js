// V1.3: ke thua tu dien/prompt V3, chi tao vector. Khong goi tim vector toan kho.
const MAX_PROMPTS=10;
export function taoBoMayTimKiem({db,taoVector}){
const supabase=db;
let dict=[],typeConfigs=[];
const STOP=new Set('toi minh em anh chi khach can tim mot chiec cai mau dang kieu loai cho voi co khong hoi rat va cua hang san pham giup muon lay xem nhu the nay nay kia de di mac do hang phan phia bang tren duoi'.split(' '));
const CONTEXT_STOP=new Set(['nam','nu','mau','kieu','loai']);
const PHRASE_HINTS=[
  ['ao phong co be','áo phông cổ bẻ'],['ao thun co be','áo thun cổ bẻ'],['ao phong co co','áo phông có cổ'],['ao thun co co','áo thun có cổ'],
  ['dep mot quai','dép một quai'],['dep 1 quai','dép 1 quai'],['dep hai quai','dép hai quai'],['dep 2 quai','dép 2 quai'],['dep xo ngon','dép xỏ ngón'],['dep le','dép lê'],
  ['chay bo','chạy bộ'],['chong nuoc','chống nước'],['vai luoi','vải lưới'],['thoang khi','thoáng khí'],['mu giay bang vai luoi','mũ giày bằng vải lưới'],['phan mu giay','mũ giày'],['phan mu','mũ giày'],['mu giay','mũ giày'],['vai kin','vải kín']
];
const norm=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-z0-9\s-]/g,' ').replace(/\s+/g,' ').trim();
const uniq=a=>[...new Set(a.filter(Boolean))];
const l2=a=>{let z=0;for(const x of a)z+=Number(x)*Number(x);const n=Math.sqrt(z)||1;return Array.from(a,x=>Number(x)/n)};
const vec=v=>'['+v.map(x=>Number(x).toPrecision(9)).join(',')+']';

async function loadDict(){if(dict.length)return dict;const{data,error}=await supabase.rpc('dictionary_lay_tu_dien');if(error)throw error;dict=data||[];dict.sort((a,b)=>b.cum_tu_khong_dau.split(/\s+/).length-a.cum_tu_khong_dau.split(/\s+/).length||b.muc_uu_tien-a.muc_uu_tien);return dict}
async function loadTypeConfigs(){if(typeConfigs.length)return typeConfigs;const{data,error}=await supabase.rpc('timkiem_ai_loai_hang_v31');if(error)throw error;typeConfigs=(data||[]).map(x=>({...x,aliases:Array.isArray(x.aliases)?x.aliases:[],text_prompts:Array.isArray(x.text_prompts)?x.text_prompts:[],nhom_boost:Array.isArray(x.nhom_boost)?x.nhom_boost:[]}));return typeConfigs}

function detectType(q){const n=norm(q);let best=null;for(const cfg of typeConfigs){for(const alias of cfg.aliases||[]){const a=norm(alias);if(!a)continue;const re=new RegExp(`(?:^|\\s)${a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\\ /g,'\\s+').replace(/ /g,'\\s+')}(?:$|\\s)`);if(re.test(n)){const len=a.split(/\s+/).length;if(!best||len>best.len||len===best.len&&Number(cfg.muc_uu_tien||0)>Number(best.cfg.muc_uu_tien||0))best={cfg,len,alias:a}}}}return best?.cfg||null}
function phraseSuggestions(n,tokens,used){const out=[];const add=x=>{if(x&&!out.includes(x))out.push(x)};for(const[needle,label]of PHRASE_HINTS)if((' '+n+' ').includes(' '+needle+' '))add(label);for(let len=3;len>=2;len--)for(let i=0;i<=tokens.length-len;i++){if(Array.from({length:len},(_,j)=>used[i+j]).some(Boolean))continue;const seg=tokens.slice(i,i+len),meaningful=seg.filter(w=>!STOP.has(w)&&!CONTEXT_STOP.has(w)&&w.length>1);if(meaningful.length>=2)add(seg.join(' '))}for(let i=0;i<tokens.length;i++){if(used[i]||STOP.has(tokens[i])||CONTEXT_STOP.has(tokens[i])||tokens[i].length<=2)continue;if(!out.some(x=>norm(x).split(' ').includes(tokens[i])))add(tokens[i])}return out.slice(0,8)}
function parse(q){const n=norm(q),tokens=n.split(/\s+/).filter(Boolean),used=Array(tokens.length).fill(false),matches=[],protectedRanges=[];for(const[needle]of PHRASE_HINTS){const pp=needle.split(/\s+/);if(pp.length<2)continue;for(let i=0;i<=tokens.length-pp.length;i++)if(pp.every((w,j)=>tokens[i+j]===w))protectedRanges.push([i,i+pp.length-1])}for(const d of dict){const p=String(d.cum_tu_khong_dau||'').split(/\s+/).filter(Boolean);if(!p.length)continue;for(let i=0;i<=tokens.length-p.length;i++){if(p.length===1&&protectedRanges.some(([a,b])=>i>=a&&i<=b))continue;if(p.every((w,j)=>tokens[i+j]===w)&&p.every((_,j)=>!used[i+j])){matches.push({...d,start:i,end:i+p.length-1});for(let j=0;j<p.length;j++)used[i+j]=true}}}return{n,tokens,matches:matches.sort((a,b)=>a.start-b.start),unknown:phraseSuggestions(n,tokens,used)}}
function variants(p,typeCfg){const sorted=p.matches.slice().sort((a,b)=>a.start-b.start),types=sorted.filter(x=>x.loai==='loai_hang'),main=types[0],mods=sorted.filter(x=>x!==main&&x.en_chinh),baseMods=mods.map(x=>x.en_chinh).filter(Boolean),out=[];
  if(typeCfg?.text_prompts?.length){for(const t of typeCfg.text_prompts)out.push([...baseMods,String(t||'').trim()].filter(Boolean).join(' '))}
  if(main){const names=uniq([main.en_chinh,...(Array.isArray(main.en_bien_the)?main.en_bien_the:[])]).slice(0,3);for(const t of names)out.push([...baseMods,t].join(' '));for(const m of mods){const alt=Array.isArray(m.en_bien_the)?m.en_bien_the[0]:null;if(alt)out.push([...mods.map(x=>x===m?alt:x.en_chinh).filter(Boolean),main.en_chinh].join(' '))}}
  else {const x=sorted.map(a=>a.en_chinh).filter(Boolean);if(x.length)out.push(x.join(' '));else out.push(p.n)}
  return uniq(out).slice(0,6)
}
function prompts(ens){const out=[];for(const e of ens){out.push({kind:'RAW',text:e});out.push({kind:'PHOTO',text:'a photo of '+e})}return out.slice(0,MAX_PROMPTS)}
async function textVec(t){return l2(await taoVector(t));}
function extractSize(raw){let q=String(raw||'').trim(),size='';const letterMap={S:'38',M:'39',L:'40',XL:'41','2XL':'42','3XL':'43','4XL':'44','5XL':'45','6XL':'46','7XL':'47','8XL':'48'};let m=q.match(/(?:\bsize\b|\bsz\b|\bsai\b|\bcỡ\b)\s*[:\-]?\s*(38|39|40|41|42|43|44|45|46|47|48)\b/i);if(m){size=m[1];q=(q.slice(0,m.index)+' '+q.slice(m.index+m[0].length)).replace(/\s+/g,' ').trim();return{query:q,size}}m=q.match(/(?:\bsize\b|\bsz\b|\bcỡ\b)\s*[:\-]?\s*(8XL|7XL|6XL|5XL|4XL|3XL|2XL|XL|L|M|S)\b/i);if(m){size=letterMap[m[1].toUpperCase()]||'';q=(q.slice(0,m.index)+' '+q.slice(m.index+m[0].length)).replace(/\s+/g,' ').trim()}return{query:q||String(raw||'').trim(),size}}

// API dung chung: khong doc/ghi giao dien, khong tu ghi hoc.
let hangDoi=Promise.resolve();
function taoVectorTrongNhom(raw,{conHieuLuc=()=>true,baoTienDo=()=>{}}={}){
 const run=async()=>{
  const check=()=>{if(!conHieuLuc())throw Error('DA_HUY_TIM_AI');};check();
  const original=String(raw||'').trim();if(!original)throw Error('Chưa nhập mô tả.');
  dict=[];typeConfigs=[];await Promise.all([loadDict(),loadTypeConfigs()]);check();
  const typeCfg=detectType(original),p=parse(original),ens=variants(p,typeCfg),ps=prompts(ens).slice(0,6);
  // Keep a raw query fallback if V3 dictionary has uncovered words. No global vector lookup.
  if(p.unknown.length&&!ps.some(x=>x.text===original)){if(ps.length===6)ps.pop();ps.push({kind:'RAW_VI',text:original});}
  const vectors=[];for(const x of ps){check();baoTienDo(`Đang tạo vector mô tả ${vectors.length+1}/${ps.length}…`);const v=await textVec(x.text);check();if(v.length!==768||v.some(z=>!Number.isFinite(z))||!v.some(z=>z!==0))throw Error('Vector văn bản không tương thích 768 chiều.');vectors.push(vec(v));}
  return {vectors,prompts:ps.map(x=>x.text),loaiKey:typeCfg?.loai_key||'',nhomTax:typeCfg?.nhom_boost||[],unknown:p.unknown};
 };const job=hangDoi.then(run);hangDoi=job.catch(()=>{});return job;
}
return {taoVectorTrongNhom};
}
