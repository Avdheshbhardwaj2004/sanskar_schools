import { CONNECTION_KEY, verifyInstagramToken } from "./instagram"

const headers = { "cache-control": "no-store", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" }

export async function connectInstagram(request: Request, env: Env) {
  const reply = (message: string, status: number) => Response.json({ ok: status === 200, message }, { status, headers })
  if (request.headers.get("origin") !== new URL(request.url).origin) return reply("Invalid request origin.", 403)
  const nonce = request.headers.get("x-instagram-setup") || ""
  if (!/^[a-f0-9]{64}$/.test(nonce)) return reply("This connection link is invalid or expired.", 403)
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce))
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("")
  const key = `_integrations/instagram/setup/${hash}.json`
  const ticket = await env.FILES.get(key)
  if (!ticket) return reply("This connection link is invalid or expired.", 403)
  const data = await ticket.json<{ expiresAt: number; status: string }>()
  if (data.status !== "pending" || !Number.isFinite(data.expiresAt) || data.expiresAt <= Date.now()) return reply("This connection link has expired or was already used. Request a new link.", 403)
  let token: string
  try {
    const body = await request.text()
    if (body.length > 8192) return reply("Token is too long.", 400)
    const input = JSON.parse(body)
    if (typeof input.accessToken !== "string") throw new Error()
    token = input.accessToken.trim()
    if (!/^[A-Za-z0-9_.-]{32,4096}$/.test(token)) throw new Error()
  } catch { return reply("Paste the complete Instagram access token.", 400) }
  // Atomic claim: concurrent requests and replays cannot reuse the capability.
  const claimed = await env.FILES.put(key, JSON.stringify({ expiresAt: data.expiresAt, status: "used" }), { onlyIf: { etagMatches: ticket.etag } })
  if (!claimed) return reply("This connection link was already used. Request a new link.", 403)
  try {
    const userId = await verifyInstagramToken(token)
    await env.FILES.put(CONNECTION_KEY, JSON.stringify({ token, userId, connectedAt: Date.now() }), { httpMetadata: { contentType: "application/json" } })
    return reply("Instagram connected. The school's latest reels will appear on the homepage automatically.", 200)
  } catch {
    // Never reflect the submitted credential or an upstream error response.
    return reply("Could not verify access to @sanskarpublicschoolmathura. Generate a new token and request a new connection link.", 400)
  }
}

export function instagramConnectPage(request: Request) {
  if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405, headers: { ...headers, Allow: "GET, HEAD" } })
  const nonce = crypto.randomUUID()
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connect Instagram | Sanskar Public School</title>
<style nonce="${nonce}">*{box-sizing:border-box}body{margin:0;padding:32px 20px;background:#f6f4ef;color:#182a23;font:16px/1.6 system-ui,sans-serif}main{max-width:480px;margin:6vh auto;padding:28px;background:white;border-radius:20px;box-shadow:0 8px 40px #182a2310}h1{font-size:26px;line-height:1.2}label{display:block;font-weight:600;margin-top:24px}input,button{font:inherit;width:100%;border-radius:10px;padding:14px;margin-top:8px}input{border:1px solid #a7b6ae}button{border:0;background:#215c44;color:white;font-weight:600;cursor:pointer}button:disabled{opacity:.6;cursor:default}small{display:block;margin-top:16px;color:#52655a}a{color:#215c44}#status{overflow-wrap:anywhere}</style></head>
<body><main><p>Sanskar Public School</p><h1>Connect Instagram</h1><p>Connect <strong>@sanskarpublicschoolmathura</strong> to show its latest two reels on the school website.</p><form><label for="token">Instagram access token</label><input id="token" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" required minlength="32" maxlength="4096"><button type="submit">Connect Instagram</button></form><p id="status" role="status" aria-live="polite"></p><small>Paste the token generated in Meta's Instagram API setup. It is sent securely to the school website and stored privately. This connection link can be used once.</small><p><a href="/">Back to school website</a></p></main>
<script nonce="${nonce}">
const key=location.hash.slice(1);history.replaceState(null,'',location.pathname);
const form=document.querySelector('form'),input=document.querySelector('input'),button=document.querySelector('button'),status=document.getElementById('status');
if(!/^[a-f0-9]{64}$/.test(key)){form.hidden=true;status.textContent='Open the complete private connection link provided to you.';}
form.addEventListener('submit',async event=>{event.preventDefault();button.disabled=true;status.textContent='Verifying your school account…';const accessToken=input.value.trim();input.value='';try{const response=await fetch('/api/instagram/connect',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json','X-Instagram-Setup':key},body:JSON.stringify({accessToken})});const result=await response.json();status.textContent=result.message||'Connection failed. Request a new link.';form.hidden=true;}catch{status.textContent='Connection interrupted. Request a new link before trying again.';form.hidden=true;}});
</script></body></html>`
  return new Response(request.method === "HEAD" ? null : html, { headers: { ...headers, "content-type": "text/html; charset=utf-8", "content-security-policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` } })
}
