export async function docGemini(system,input,{jpeg,ms=5500,fetcher=fetch}={}){
 const key=process.env.GEMINI_API_KEY,model=process.env.GEMINI_MODEL||'gemini-2.5-flash-lite';
 if(!key||process.env.ONLINE_GEMINI_BAT!=='1'||!/^[\w.-]{3,70}$/.test(model)||ms<300)throw Error('CAU_HINH');
 const parts=[{text:JSON.stringify(input)}];
 if(jpeg)parts.push({inline_data:{mime_type:'image/jpeg',data:jpeg}});
 const res=await fetcher('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{
 method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},signal:AbortSignal.timeout(ms),
 body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts}],
 generationConfig:{responseMimeType:'application/json',temperature:0.1,maxOutputTokens:1100}})});
 if(!res.ok)throw Error('HTTP_'+res.status);
 const data=await res.json(),c=data.candidates?.[0];
 if(!c||c.finishReason!=='STOP'||data.promptFeedback?.blockReason||c.safetyRatings?.some(s=>s.blocked))throw Error('TU_CHOI');
 const j=JSON.parse(c.content.parts.filter(p=>!p.thought).map(p=>p.text||'').join(''));
 if(!j||typeof j!=='object'||Array.isArray(j))throw Error('KIEU');
 const u=data.usageMetadata||{};
 return {j,usage:{model,vao:u.promptTokenCount||0,ra:u.candidatesTokenCount||0,suy_nghi:u.thoughtsTokenCount||0}};
}
