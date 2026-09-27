import { test } from "node:test"
import assert from "node:assert/strict"
import { createHash, randomBytes } from "node:crypto"
import { Miniflare } from "miniflare"
import { workerModules } from "./worker-modules.mjs"

test("Instagram phone connection validates and consumes private setup tickets", async t => {
  const token = "test-only-instagram-connection-token-123456789"
  let wrongAccount = false, fail = false, calls = 0
  const mf = new Miniflare({ modules: workerModules, compatibilityDate: "2026-05-22", compatibilityFlags: ["nodejs_compat"], r2Buckets: ["FILES"], outboundService: request => {
    calls++
    assert.equal(request.headers.get("authorization"), `Bearer ${token}`)
    const url = new URL(request.url)
    assert.equal(url.hostname, "graph.instagram.com")
    if (fail) return new Response(token, { status: 500 })
    if (url.pathname.endsWith("/media")) return Response.json({ data: [] })
    return Response.json({ user_id: "12345", username: wrongAccount ? "another_school" : "sanskarpublicschoolmathura" })
  } })
  t.after(() => mf.dispose())
  const bucket = await mf.getR2Bucket("FILES")
  async function ticket(expiresAt = Date.now() + 60000) {
    const nonce = randomBytes(32).toString("hex")
    const hash = createHash("sha256").update(nonce).digest("hex")
    await bucket.put(`_integrations/instagram/setup/${hash}.json`, JSON.stringify({ status: "pending", expiresAt }))
    return nonce
  }
  const submit = (nonce, origin = "https://school.test") => mf.dispatchFetch("https://school.test/api/instagram/connect", { method: "POST", headers: { origin, "content-type": "application/json", "x-instagram-setup": nonce }, body: JSON.stringify({ accessToken: token }) })
  await t.test("setup page has restrictive privacy headers and no third-party scripts", async () => {
    const response = await mf.dispatchFetch("https://school.test/instagram/connect")
    assert.equal(response.status, 200)
    assert.equal(response.headers.get("cache-control"), "no-store")
    assert.equal(response.headers.get("referrer-policy"), "no-referrer")
    assert.match(response.headers.get("content-security-policy"), /frame-ancestors 'none'/)
    const html = await response.text()
    assert.match(html, /history.replaceState/)
    assert.doesNotMatch(html, /<script[^>]+src=/)
  })
  await t.test("rejects absent, expired and cross-origin capabilities without contacting Meta", async () => {
    assert.equal((await submit("invalid")).status, 403)
    assert.equal((await submit(randomBytes(32).toString("hex"))).status, 403)
    assert.equal((await submit(await ticket(Date.now() - 1))).status, 403)
    assert.equal((await submit(await ticket(), "https://other.test")).status, 403)
    assert.equal((await submit(await ticket(), "")).status, 403)
    assert.equal(calls, 0)
  })
  await t.test("wrong account and upstream errors never persist or reflect credentials", async () => {
    for (const mode of ["wrong", "fail"]) {
      wrongAccount = mode === "wrong"; fail = mode === "fail"
      const nonce = await ticket()
      const response = await submit(nonce)
      assert.equal(response.status, 400)
      assert.ok(!(await response.text()).includes(token))
      assert.equal(await bucket.get("_integrations/instagram/connection.json"), null)
      assert.equal((await submit(nonce)).status, 403)
    }
    wrongAccount = false; fail = false
  })
  await t.test("only one concurrent claim succeeds and the saved connection enables the public feed", async () => {
    const nonce = await ticket()
    const responses = await Promise.all([submit(nonce), submit(nonce)])
    assert.deepEqual(responses.map(response => response.status).sort(), [200, 403])
    for (const response of responses) assert.ok(!(await response.text()).includes(token))
    const saved = await (await bucket.get("_integrations/instagram/connection.json")).json()
    assert.equal(saved.userId, "12345")
    assert.equal(saved.token, token)
    const response = await mf.dispatchFetch("https://school.test/api/instagram/reels")
    const body = await response.text()
    assert.equal(JSON.parse(body).status, "ready")
    assert.ok(!body.includes(token))
    assert.equal((await submit(nonce)).status, 403)
  })
})
