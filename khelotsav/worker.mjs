const reply = (body, status = 200) => Response.json(body, {status, headers: {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}});
function photo(value) {
  if (typeof value !== 'string' || value.length > 2400000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  try {const bytes = Uint8Array.from(atob(value.split(',')[1]), c => c.charCodeAt(0));
    return bytes.length >= 100 && bytes[0] === 255 && bytes[1] === 216 && bytes.at(-2) === 255 && bytes.at(-1) === 217 ? bytes : null;
  } catch {return null;}
}
export async function register(request, env) {
  if (request.method !== 'POST') return reply({message:'Use POST.'},405);
  if (request.headers.get('origin') !== new URL(request.url).origin) return reply({message:'Open the registration page to continue.'},403);
  if (!env.DB || !env.FILES) return reply({message:'Registration is temporarily unavailable. Please try again shortly.'},503);
  if (env.REGISTRATION_LIMITER && !(await env.REGISTRATION_LIMITER.limit({key:request.headers.get('CF-Connecting-IP') || 'local'})).success) return reply({message:'Please wait a minute before trying again.'},429);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return reply({message:'Invalid request.'},415);
  const reader=request.body?.getReader();if(!reader)return reply({message:'Missing registration.'},400);
  const chunks=[];let size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>5*1024*1024){await reader.cancel();return reply({message:'Photos are too large.'},413);}chunks.push(value);}
  let p;try{p=JSON.parse(await new Blob(chunks).text());}catch{return reply({message:'Invalid registration.'},400);}
  if (!p || typeof p !== 'object') return reply({message:'Invalid registration.'},400);
  if (p.company) return reply({message:'Unable to accept registration.'},422);
  const text=(v,min,max)=>typeof v==='string' && v.trim().length>=min && v.length<=max;
  const student=p.category==='Student';
  const selfie=photo(p.selfie),id=photo(p.id);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(p.ref||'') || !['Student','Guardian','Other'].includes(p.category) || !text(p.visitor,2,100) || !text(p.phone,10,20) || !/^(?:\+?91[ -]?)?[6-9][0-9]{9}$/.test(p.phone.trim()) || !text(p.email,0,150) || (p.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) || !text(p.message,0,1000) || p.consent!==true || !selfie || (student && (!text(p.school,2,150)||!text(p.companion,0,100)||!id))) return reply({message:'Check your details, consent, ID photo and live selfie.'},422);
  const idRequired={message:'Choose a photo ID and take a clear photo before registering.'};
  // Older visitor forms sent neither field. Allow their exact retries only.
  const legacyVisitor=!student && p.id===undefined && p.idType===undefined;
  if(!student && !legacyVisitor && (!id || !['voter-id','other-id','masked-aadhaar'].includes(p.idType))) return reply(idRequired,422);
  if(!student && p.idType==='masked-aadhaar' && p.aadhaarMasked!==true) return reply({message:'Confirm that the first eight Aadhaar digits and the QR code are hidden in the photo.'},422);
  const data={category:p.category,visitor:p.visitor.trim(),phone:p.phone.trim(),email:p.email.trim(),message:p.message.trim(),school:student?p.school.trim():'',companion:student?p.companion.trim():'',selfie:p.selfie,id:id?p.id:'',...(!student && id ? {idType:p.idType} : {})};
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data))))).map(b=>b.toString(16).padStart(2,'0')).join('');
  const ref=p.ref.toLowerCase(),reference='KHEL-'+ref.toUpperCase();
  try {
    const previous=await env.DB.prepare('SELECT payload_hash FROM khelotsav_registrations WHERE id = ?').bind(ref).first();
    if(previous)return previous.payload_hash===hash?reply({ok:true,reference}):reply({message:'These details differ from a registration already saved with this reference. Contact the school for a correction.'},409);
    if(legacyVisitor)return reply(idRequired,422);
    const prefix=`khelotsav/${ref}/${hash}`;
    const selfieKey=`${prefix}/selfie.jpg`,idKey=`${prefix}/${student?'school-id':p.idType}.jpg`;
    await env.FILES.put(selfieKey,selfie,{httpMetadata:{contentType:'image/jpeg'}});
    await env.FILES.put(idKey,id,{httpMetadata:{contentType:'image/jpeg'}});
    await env.DB.prepare(`INSERT OR IGNORE INTO khelotsav_registrations (id,reference,category,visitor,phone,email,school,companion,message,attendees,selfie_key,id_key,payload_hash,status,consent_at,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'new',?,?)`).bind(ref,reference,data.category,data.visitor,data.phone,data.email,data.school,data.companion,data.message,data.companion?2:1,selfieKey,idKey,hash,Date.now(),Date.now()).run();
    const saved=await env.DB.prepare('SELECT payload_hash FROM khelotsav_registrations WHERE id = ?').bind(ref).first();
    if(!saved || saved.payload_hash!==hash){if(saved){await env.FILES.delete([selfieKey,idKey]);}return reply({message:'This reference already has different details. Contact the school.'},409);}
    return reply({ok:true,reference});
  }catch{return reply({message:'We could not confirm your registration. Retry here with the same details; your reference stays the same.'},503);}
}
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname==='/api/register')return register(request,env);
    if(url.pathname==='/api/status'){
      try{await env.DB.prepare('SELECT id FROM khelotsav_registrations LIMIT 1').all();return reply({ready:Boolean(env.FILES)});}catch{return reply({ready:false},503);}
    }
    if(url.pathname.startsWith('/api/'))return reply({message:'Not found.'},404);
    const response=await env.ASSETS.fetch(request),headers=new Headers(response.headers);
    headers.set('Permissions-Policy','camera=(self), microphone=(), geolocation=()');headers.set('Referrer-Policy','strict-origin-when-cross-origin');headers.set('X-Content-Type-Options','nosniff');
    headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
    return new Response(response.body,{status:response.status,headers});
  }
};
