import type { Env } from "../env/Env.js"
import { getPackageVersion } from "../ops/getPackageVersion.js"
import { bunCacheFetch } from "./cache/bunCacheFetch.js"
import { setHeaderTimingSingleValue } from "./headers/setHeaderTimingSingleValue.js"
import { setHeaderVersion } from "./headers/setHeaderVersion.js"
import { createApp } from "./hono.js"
import { serverPortBun } from "./ports/serverPortBun.js"

const app = createApp()
const env = { ...process.env, VERSION: process.env.VERSION || getPackageVersion() } as Env
const host = process.env.HOST || "127.0.0.1"

app.get("/memoryUsage", async (c) => {
  const memoryUsageMB = Math.trunc(process.memoryUsage().rss / 1024 / 1024)
  const r = new Response(JSON.stringify({ memoryUsageMB }), {
    headers: { "Content-Type": "application/json" },
  })
  return setHeaderVersion(r, c.env?.VERSION ?? getPackageVersion())
})

const server = Bun.serve({
  hostname: host,
  port: serverPortBun,
  async fetch(req) {
    const startedAt = Date.now()
    const response = await bunCacheFetch(req, () => app.fetch(req, env))
    return setHeaderTimingSingleValue(response, "total", startedAt)
  },
})

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, async () => {
    await server.stop()
    process.exit(0)
  })
}

console.log(`Server running on http://${host}:${serverPortBun}`)
