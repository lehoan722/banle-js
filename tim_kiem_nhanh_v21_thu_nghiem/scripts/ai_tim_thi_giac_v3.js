// ============================================================
// HOAN TUYET - TIM KIEM TEXT AI MODULE V3.1 HYBRID
// Dictionary V2.2 + SigLIP Text + Visual Anchor + Taxonomy Boost
// -> candidate MASP -> TKN V3 loc ton/size/co so -> productList chung.
// ============================================================
import { getSupabaseClient } from "/scripts/authModule.js";

const BUILD="V2.1-C2-V3.1-HYBRID";
const MODEL_ID="Xenova/siglip-base-patch16-224",DTYPE="q8",VECTOR_VERSION="python-fp32-v1";
const PER_PROMPT_TOP=350,MAX_PROMPTS=10,MAX_CANDIDATES=1600;
const supabase=getSupabaseClient();
let hf=null,tokenizer=null,model=null,dict=[],typeConfigs=[];
const STOP=new Set('toi minh em anh chi khach can tim mot chiec cai mau dang kieu loai cho voi co khong hoi rat va cua hang san pham giup muon lay xem nhu the nay nay kia de di mac do hang phan phia bang tren duoi'.split(' '));
const CONTEXT_STOP=new Set(['nam','nu','mau','kieu','loai']);
const PHRASE_HINTS=[
  ['ao phong co be','áo phông cổ bẻ'],['ao thun co be','áo thun cổ bẻ'],['ao phong co co','áo phông có cổ'],['ao thun co co','áo thun có cổ'],
  ['dep mot quai','dép một quai'],['dep 1 quai','dép 1 quai'],['dep hai quai','dép hai quai'],['dep 2 quai','dép 2 quai'],['dep xo ngon','dép xỏ ngón'],['dep le','dép lê'],
  ['chay bo','chạy bộ'],['chong nuoc','chống nước'],['vai luoi','vải lưới'],['thoang khi','thoáng khí'],['mu giay bang vai luoi','mũ giày bằng vải lưới'],['phan mu giay','mũ giày'],['phan mu','mũ giày'],['mu giay','mũ giày'],['vai kin','vải kín']
];
const $=id=>document.getElementById(id);
const norm=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-z0-9\s-]/g,' ').replace(/\s+/g,' ').trim();
const uniq=a=>[...new Set(a.filter(Boolean))];
const l2=a=>{let z=0;for(const x of a)z+=Number(x)*Number(x);const n=Math.sqrt(z)||1;return Array.from(a,x=>Number(x)/n)};
const vec=v=>'['+v.map(x=>Number(x).toPrecision(9)).join(',')+']';
function toast(msg,ms=3200){const el=$("toast");if(!el)return;el.textContent=msg;el.style.display="block";clearTimeout(window.__tknV31AiToast);window.__tknV31AiToast=setTimeout(()=>el.style.display="none",ms)}

async function loadDict(){if(dict.length)return dict;const{data,error}=await supabase.rpc('dictionary_lay_tu_dien');if(error)throw error;dict=data||[];dict.sort((a,b)=>b.cum_tu_khong_dau.split(/\s+/).length-a.cum_tu_khong_dau.split(/\s+/).length||b.muc_uu_tien-a.muc_uu_tien);return dict}
async function loadTypeConfigs(){if(typeConfigs.length)return typeConfigs;const{data,error}=await supabase.rpc('timkiem_ai_loai_hang_v31');if(error)throw error;typeConfigs=(data||[]).map(x=>({...x,aliases:Array.isArray(x.aliases)?x.aliases:[],text_prompts:Array.isArray(x.text_prompts)?x.text_prompts:[],nhom_boost:Array.isArray(x.nhom_boost)?x.nhom_boost:[]}));return typeConfigs}
async function ensureModel(){if(model&&tokenizer)return;if(!hf){hf=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1');hf.env.allowLocalModels=false;hf.env.useBrowserCache=true}toast('🧠 Đang nạp AI văn bản lần đầu trên thiết bị…',5000);tokenizer=await hf.AutoTokenizer.from_pretrained(MODEL_ID);model=await hf.SiglipTextModel.from_pretrained(MODEL_ID,{dtype:DTYPE,device:'wasm'})}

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
async function textVec(t){await ensureModel();const x=tokenizer([t],{padding:'max_length',truncation:true}),o=await model(x);return l2(Array.from(o.pooler_output.data))}
async function searchVector(v){const{data,error}=await supabase.rpc('tim_san_pham_tuong_tu_vector_v3',{p_vector:vec(v),p_so_luong:PER_PROMPT_TOP,p_phien_ban_vector:VECTOR_VERSION});if(error)throw error;return data||[]}
function fuseText(parts){const K=60,m=new Map();for(const p of parts)p.rows.forEach((r,i)=>{const key=String(r.masp||'').trim().toUpperCase();if(!key)return;const x=m.get(key)||{masp:key,rrf:0,best:-999};x.rrf+=1/(K+i+1);const c=Number(r.diem_giong||0);if(c>x.best)x.best=c;m.set(key,x)});const rows=[...m.values()].sort((a,b)=>b.rrf-a.rrf||b.best-a.best).slice(0,MAX_CANDIDATES);return rows.map((x,i)=>({...x,textRank:i+1,textRankScore:1/(1+i/80)}))}
async function visualAnchorCandidates(typeCfg){if(!typeCfg?.loai_key)return[];const{data,error}=await supabase.rpc('timkiem_visual_anchor_candidates_v31',{p_loai_key:typeCfg.loai_key,p_so_luong:800,p_phien_ban_vector:VECTOR_VERSION});if(error)throw error;return(data||[]).map((x,i)=>({masp:String(x.masp||'').trim().toUpperCase(),visual_score:Number(x.visual_score||0),visual_rrf:Number(x.visual_rrf||0),visualRank:i+1,visualRankScore:1/(1+i/80)})).filter(x=>x.masp)}
async function taxonomyMap(typeCfg,masps){const out=new Map();if(!typeCfg?.loai_key||!masps.length)return out;for(let i=0;i<masps.length;i+=800){const chunk=masps.slice(i,i+800);const{data,error}=await supabase.rpc('timkiem_ai_taxonomy_boost_v31',{p_loai_key:typeCfg.loai_key,p_masps:chunk});if(error)throw error;for(const x of(data||[]))out.set(String(x.masp||'').trim().toUpperCase(),Number(x.taxonomy_boost||0))}return out}
function hybridFuse(textRows,visualRows,taxMap,hasAnchors){const m=new Map();for(const x of textRows)m.set(x.masp,{masp:x.masp,text:x.textRankScore||0,visual:0,textRaw:x.best||0});for(const x of visualRows){const row=m.get(x.masp)||{masp:x.masp,text:0,visual:0,textRaw:0};row.visual=Math.max(row.visual,x.visualRankScore||0);row.visualRaw=Math.max(Number(row.visualRaw||0),Number(x.visual_score||0));m.set(x.masp,row)}for(const row of m.values()){const tax=Number(taxMap.get(row.masp)||0);row.tax=tax;row.score=hasAnchors?(0.55*row.text+0.30*row.visual+tax):(0.82*row.text+tax);if(!row.text&&row.visual)row.score*=0.92}return[...m.values()].sort((a,b)=>b.score-a.score||b.textRaw-a.textRaw).slice(0,MAX_CANDIDATES).map((x,i)=>({masp:x.masp,score:x.score,rank:i+1}))}
function extractSize(raw){let q=String(raw||'').trim(),size='';const letterMap={S:'38',M:'39',L:'40',XL:'41','2XL':'42','3XL':'43','4XL':'44','5XL':'45','6XL':'46','7XL':'47','8XL':'48'};let m=q.match(/(?:\bsize\b|\bsz\b|\bsai\b|\bcỡ\b)\s*[:\-]?\s*(38|39|40|41|42|43|44|45|46|47|48)\b/i);if(m){size=m[1];q=(q.slice(0,m.index)+' '+q.slice(m.index+m[0].length)).replace(/\s+/g,' ').trim();return{query:q,size}}m=q.match(/(?:\bsize\b|\bsz\b|\bcỡ\b)\s*[:\-]?\s*(8XL|7XL|6XL|5XL|4XL|3XL|2XL|XL|L|M|S)\b/i);if(m){size=letterMap[m[1].toUpperCase()]||'';q=(q.slice(0,m.index)+' '+q.slice(m.index+m[0].length)).replace(/\s+/g,' ').trim()}return{query:q||String(raw||'').trim(),size}}

// Adapter V2.1: khong doc/ghi state V3, khong ghi hoc khi thu nghiem.
let hangDoi=Promise.resolve();
export function timBangVanBan(raw,{conHieuLuc=()=>true,baoTienDo=()=>{}}={}){
 const run=async()=>{
  const check=()=>{if(!conHieuLuc())throw new Error('DA_HUY_TIM_AI');};
  check();
  const original=String(raw||'').trim(); if(!original)throw Error('Chưa nhập mô tả.');
  await Promise.all([loadDict(),loadTypeConfigs()]);check();
  const extracted=extractSize(original),typeCfg=detectType(extracted.query),p=parse(extracted.query),ens=variants(p,typeCfg),ps=prompts(ens);
  const parts=[];
  for(const x of ps){check();baoTienDo(`AI V3: đang tìm ngữ nghĩa ${parts.length+1}/${ps.length}…`);const v=await textVec(x.text);check();if(v.length!==768||v.some(z=>!Number.isFinite(z)))throw Error('Vector văn bản không tương thích 768 chiều.');const rows=await searchVector(v);check();parts.push({...x,rows});}
  const textRows=fuseText(parts);let visualRows=[];if(typeCfg)visualRows=await visualAnchorCandidates(typeCfg);check();
  const unionMasps=uniq([...textRows.map(x=>x.masp),...visualRows.map(x=>x.masp)]);const taxMap=typeCfg?await taxonomyMap(typeCfg,unionMasps):new Map();check();
  const candidates=hybridFuse(textRows,visualRows,taxMap,visualRows.length>0);
  return {candidates,size:extracted.size,loaiKey:typeCfg?.loai_key||'',loaiLabel:typeCfg?.ten_hien_thi||'',prompts:ps.map(x=>x.text),unknown:p.unknown};
 };
 const job=hangDoi.then(run);hangDoi=job.catch(()=>{});return job;
}
export async function docTrangUngVien(db,{candidates,cs,size='',nhom='',form='',mau='',mode='similar',ref=0,offset=0,limit=40}){
 const {data,error}=await db.rpc('timkiemnhanh_ai_candidates_v3',{p_diadiem:cs,p_candidates:candidates,p_size:size,p_nhomhang:nhom||null,p_form:form||null,p_mausac:mau||null,p_mode:mode,p_reference_price:Number(ref||0),p_offset:offset,p_limit:limit});
 if(error)throw error;return data||[];
}
