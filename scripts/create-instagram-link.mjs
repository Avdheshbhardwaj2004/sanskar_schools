import { randomBytes, createHash } from "node:crypto"
import { mkdir, writeFile, rm } from "node:fs/promises"
import { spawnSync } from "node:child_process"
import path from "node:path"

// Operator-only provisioning. No public endpoint can create a setup ticket.
const nonce = randomBytes(32).toString("hex")
const hash = createHash("sha256").update(nonce).digest("hex")
const dir = path.resolve(".tools/instagram-setup")
await mkdir(dir, { recursive: true })
const file = path.join(dir, `${hash}.json`)
await writeFile(file, JSON.stringify({ expiresAt: Date.now() + 2 * 60 * 60 * 1000, status: "pending" }))
try {
  const result = spawnSync(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "r2", "object", "put", `sanskar-school-media/_integrations/instagram/setup/${hash}.json`, "--file", file, "--remote"], { stdio: ["ignore", "pipe", "pipe"] })
  if (result.status !== 0) throw new Error("Could not provision Instagram setup ticket. Check Cloudflare authentication.")
  console.log(`Private connection link (expires in 2 hours, single use):\nhttps://sanskarschools.com/instagram/connect#${nonce}`)
} finally { await rm(file, { force: true }) }
