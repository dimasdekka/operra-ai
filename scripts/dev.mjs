import { spawn } from "node:child_process"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { createServer } from "node:net"
import { mkdir, open, readFile, unlink } from "node:fs/promises"
import { setTimeout as delay } from "node:timers/promises"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
try { process.loadEnvFile(resolve(root,".env")) } catch(error) { if(error.code!=="ENOENT")throw error }
const lockPath = resolve(root, ".local/dev-start.lock")
const children = new Set()
let stopping = false, ownsLock = false

async function releaseLock() {
  if (ownsLock) { ownsLock = false; await unlink(lockPath).catch(() => {}) }
}
async function terminate(child) {
  if (!child.pid || child.exitCode !== null) return
  if (process.platform !== "win32") {
    try { process.kill(-child.pid, "SIGTERM") } catch { child.kill("SIGTERM") }
    return
  }
  await new Promise(done => {
    const killer = spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true })
    killer.once("error", () => { child.kill(); done() }); killer.once("exit", done)
  })
}
async function stop(code = 0) {
  if (stopping) return
  stopping = true
  await Promise.all([...children].map(terminate)); await releaseLock(); process.exit(code)
}
process.once("SIGINT", () => void stop())
process.once("SIGTERM", () => void stop())

async function isOppera(port) {
  try {
    const route = port === 3004 ? "/health" : "/__office/instance"
    const response = await fetch(`http://127.0.0.1:${port}${route}`, { signal: AbortSignal.timeout(1500) })
    if (response.ok) {
      const data = await response.json().catch(() => null)
      if (data?.service === (port === 3004 ? "oppera-clean-server" : "oppera-vite")) return true
    }
    // Support an already-running checkout from before the instance endpoint existed.
    if (port === 3003) {
      const main = await fetch(`http://127.0.0.1:${port}/src/main.tsx`, { signal: AbortSignal.timeout(3000) })
      const text = await main.text()
      return main.ok && text.includes("/src/office/Office.tsx") && text.includes("/src/styles/office-3d.css")
    }
  } catch {}
  return false
}
function portAvailable(port) {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once("error", error => error.code === "EADDRINUSE" ? resolve(false) : reject(error))
    probe.listen(port, "0.0.0.0", () => probe.close(() => resolve(true)))
  })
}
async function acquireLock() {
  await mkdir(dirname(lockPath), { recursive: true })
  for (let i = 0; i < 120; i++) {
    try {
      const file = await open(lockPath, "wx"); ownsLock = true
      await file.writeFile(JSON.stringify({ pid: process.pid })); await file.close(); return
    } catch (error) {
      if (error.code !== "EEXIST") throw error
      try {
        const { pid } = JSON.parse(await readFile(lockPath, "utf8"))
        try { process.kill(pid, 0) } catch (error) { if (error.code === "ESRCH") { await unlink(lockPath); continue } }
      } catch {}
      if (i === 0) console.log("Another OPPERA session is starting. Waiting for it...")
      await delay(500)
    }
  }
  throw new Error("Another OPPERA startup is still in progress. Wait for its build to finish.")
}
async function ensureService(label, port, command, args, cwd = root) {
  if (await isOppera(port)) { console.log(`Reusing the existing ${label} server on port ${port}.`); return }
  if (!await portAvailable(port)) {
    for (let i = 0; i < 12; i++) { if (await isOppera(port)) { console.log(`Reusing the existing ${label} server on port ${port}.`); return }; await delay(250) }
    throw new Error(`Port ${port} is used by another application. OPPERA did not stop that application.`)
  }
  const buffered = label === "Vite"
  let output = "", startupError = null
  const child = spawn(command, args, { cwd, env: { ...process.env, PORT: String(port) }, stdio: buffered ? ["ignore", "pipe", "pipe"] : "inherit", windowsHide: true, detached: process.platform !== "win32" })
  children.add(child)
  let ready = false
  if (buffered) for (const stream of [child.stdout, child.stderr]) stream.on("data", chunk => { if (ready) process.stdout.write(chunk); else output += chunk })
  child.once("error", error => { startupError = error })
  child.once("exit", code => {
    children.delete(child)
    if (ready && !stopping) { console.error(`${label} stopped. Shutting down the development session.`); void stop(code ?? 1) }
  })
  for (let i = 0; i < 600; i++) {
    if (startupError) throw startupError
    if (await isOppera(port)) {
      // A manual Vite startup can win the port after our initial probe.
      if (child.exitCode !== null) { console.log(`Reusing the existing ${label} server on port ${port}.`); return }
      if (buffered && /Port \d+ is already in use/.test(output)) { await terminate(child); children.delete(child); console.log(`Reusing the existing ${label} server on port ${port}.`); return }
      ready = true; if (output) process.stdout.write(output); return
    }
    if (child.exitCode !== null) { if (output) process.stderr.write(output); throw new Error(`${label} could not start (exit ${child.exitCode}).`) }
    await delay(250)
  }
  throw new Error(`${label} did not become ready. Check its build output.`)
}
async function main() {
  await acquireLock()
  try {
    await ensureService("Rust", 3004, "cargo", ["run", "--locked", "--manifest-path", "apps/server/Cargo.toml"])
    await ensureService("Vite", 3003, process.execPath, [resolve(root, "apps/web/node_modules/vite/bin/vite.js"), "--host", "0.0.0.0", "--port", "3003"], resolve(root, "apps/web"))
    const docs = await fetch("http://127.0.0.1:3004/api/docs/pages").then(r => r.ok && r.headers.get("content-type")?.includes("application/json"))
    if (!docs) console.warn("The running Rust server predates OperraDocs. Restart that server to enable /api/docs/pages.")
    const ai=await fetch('http://127.0.0.1:3004/health').then(r=>r.json()).catch(()=>null)
    if(!ai?.features?.includes('ai-workforce'))console.warn('The running Rust server predates AI workforce. Restart that server to enable /api/ai.')
    console.log("OPPERA is ready: http://localhost:3003/app | OperraDocs: http://localhost:3003/docs")
  } finally { await releaseLock() }
}
main().catch(error => { console.error(error.message); void stop(1) })
