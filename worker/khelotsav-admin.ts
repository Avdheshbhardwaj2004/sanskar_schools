import { spreadsheet } from "./xlsx"

const headers = {"cache-control":"no-store", "x-content-type-options":"nosniff", "x-robots-tag":"noindex, nofollow"}
const json = (body: unknown,status=200)=>Response.json(body,{status,headers})
const columns = "id,reference,category,visitor,phone,email,school,companion,message,attendees,status,created_at AS createdAt"

// Called only after the school Worker's existing session and active-user checks.
export async function khelotsavAdmin(request: Request,env: Env) {
  const url=new URL(request.url),path=url.pathname
  if(path==="/api/admin/khelotsav" && request.method==="GET"){
    const page=Math.max(1,Math.min(100000,Number(url.searchParams.get("page"))||1))
    const term=(url.searchParams.get("q")||"").slice(0,100)
    const where="WHERE visitor LIKE ? OR phone LIKE ? OR school LIKE ? OR reference LIKE ?"
    const query=`%${term}%`,params=[query,query,query,query]
    const [rows,count,attendees]=await Promise.all([
      env.DB.prepare(`SELECT ${columns}, id_key <> '' AS hasId FROM khelotsav_registrations ${where} ORDER BY created_at DESC LIMIT 50 OFFSET ?`).bind(...params,(page-1)*50).all(),
      env.DB.prepare(`SELECT COUNT(*) AS total FROM khelotsav_registrations ${where}`).bind(...params).first<{total:number}>(),
      env.DB.prepare("SELECT COUNT(*) AS registrations, COALESCE(SUM(attendees),0) AS attendees FROM khelotsav_registrations").first(),
    ])
    return json({ok:true,rows:rows.results,total:count?.total||0,page,stats:attendees})
  }
  if(path==="/api/admin/khelotsav.xlsx" && request.method==="GET"){
    const rows=await env.DB.prepare(`SELECT ${columns} FROM khelotsav_registrations ORDER BY created_at DESC`).all<Record<string,unknown>>()
    const workbook=spreadsheet(["Reference","Visitor","Category","Mobile","Email","School","Companion","People attending","Query / message","Status","Registered (India time)"],rows.results.map(r=>[r.reference,r.visitor,r.category,r.phone,r.email,r.school,r.companion,r.attendees,r.message,r.status,new Date(Number(r.createdAt)).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",hour12:false})]))
    return new Response(Uint8Array.from(workbook).buffer,{headers:{...headers,"content-type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","content-disposition":'attachment; filename="Khelotsav-registrations.xlsx"'}})
  }
  const match=path.match(/^\/api\/admin\/khelotsav\/([0-9a-f-]{36})(?:\/(selfie|id))?$/)
  if(!match)return json({message:"Not found."},404)
  if(match[2] && request.method==="GET"){
    const row=await env.DB.prepare("SELECT selfie_key,id_key FROM khelotsav_registrations WHERE id = ?").bind(match[1]).first<{selfie_key:string,id_key:string}>()
    const key=row && (match[2]==="selfie"?row.selfie_key:row.id_key)
    if(!key)return json({message:"Photo not found."},404)
    const object=await env.FILES.get(key)
    if(!object)return json({message:"Photo not found."},404)
    return new Response(object.body,{headers:{...headers,"content-type":"image/jpeg","content-disposition":'inline; filename="visitor-photo.jpg"',"content-security-policy":"default-src 'none'; sandbox"}})
  }
  if(!match[2] && request.method==="PATCH"){
    const data=await request.json().catch(()=>null) as {status?:string}|null
    if(!data?.status || !["new","contacted","confirmed","attended","cancelled"].includes(data.status))return json({message:"Choose a valid status."},422)
    const result=await env.DB.prepare("UPDATE khelotsav_registrations SET status = ? WHERE id = ?").bind(data.status,match[1]).run()
    return result.meta.changes?json({ok:true}):json({message:"Registration not found."},404)
  }
  return json({message:"Method not allowed."},405)
}
