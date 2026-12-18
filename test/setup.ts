import { afterAll, beforeAll } from "bun:test"
import { type ChildProcess, spawn } from "node:child_process"

// Use a free port unless PORT is set explicitly, so a dev server or another process on 3055 cannot break the run.
// Must run before serverPortBun is first evaluated, hence the dynamic import below.
if (!process.env.PORT) {
  const probe = Bun.listen({ hostname: "127.0.0.1", port: 0, socket: { data() {} } })
  process.env.PORT = String(probe.port)
  probe.stop(true)
}

const { serverPortBun } = await import("../src/server/ports/serverPortBun.js")

const BASE_URL = `http://127.0.0.1:${serverPortBun}`
const HEALTH_URL = BASE_URL + "/health"

process.env.MARKDOWN_RENDER_TOKEN = "dev-only-markdown-token"

let serverProcess: ChildProcess | null = null
let didStartServer = false

async function isServerRunning(): Promise<boolean> {
  try {
    const response = await fetch(HEALTH_URL, { signal: AbortSignal.timeout(1500) })
    return response.ok
  } catch {
    return false
  }
}

beforeAll(async () => {
  console.log("Checking if server is already running...")

  if (await isServerRunning()) {
    console.log(`Server already running at ${BASE_URL} (health check passed) → skipping start`)
    process.env.EMAIL_GENERATOR_URL = BASE_URL
    return
  }

  console.log("No running server detected → starting server...")

  serverProcess = spawn("bun", ["run", "src/server/server.ts"], {
    stdio: "inherit",
  })

  didStartServer = true

  const startTime = Date.now()
  while (Date.now() - startTime < 30000) {
    if (await isServerRunning()) {
      console.log(`Server ready at ${BASE_URL} ✓`)
      process.env.EMAIL_GENERATOR_URL = BASE_URL
      return
    }
    await Bun.sleep(400)
  }

  throw new Error("Server failed to become healthy within 30 seconds")
})

afterAll(async () => {
  if (!didStartServer) {
    console.log("We did not start the server → skipping shutdown")
    return
  }

  console.log("Shutting down server...")

  if (serverProcess && !serverProcess.killed) {
    serverProcess.kill("SIGTERM")

    await new Promise<void>((resolve) => {
      serverProcess?.once("exit", () => resolve())
      setTimeout(resolve, 5000)
    })

    console.log("Server shutdown complete.")
  }
})
