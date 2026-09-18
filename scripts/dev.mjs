import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { assertPortAvailable } from "./dev-ports.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const windows = process.platform === "win32";
const python = resolve(root, windows ? ".venv/Scripts/python.exe" : ".venv/bin/python");
if (!existsSync(python)) {
  console.error("Python environment missing. Follow the installation steps in README.md first.");
  process.exit(1);
}
const apiEnv = existsSync(resolve(root, "apps/api/.env")) ? ["--env-file", ".env"] : [];
try {
  await Promise.all([assertPortAvailable(3000), assertPortAvailable(8000)]);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
const api = spawn(python, ["-m", "uvicorn", "app.main:app", "--port", "8000", ...apiEnv], { cwd: resolve(root, "apps/api"), stdio: "inherit" });
// Pin the origin: silently switching ports breaks the API's voice origin check.
const web = spawn(process.execPath, [resolve(root, "apps/web/node_modules/next/dist/bin/next"), "dev", "--port", "3000"], { cwd: resolve(root, "apps/web"), stdio: "inherit" });
let closing = false;
function close(code = 0) {
  if (closing) return;
  closing = true;
  for (const child of [api, web]) {
    if (windows && child.pid) spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    else child.kill("SIGTERM");
  }
  process.exitCode = code;
}
for (const child of [api, web]) {
  child.on("error", error => { console.error(error.message); close(1); });
  child.on("exit", code => { if (!closing) close(code ?? 1); });
}
process.on("SIGINT", () => close());
process.on("SIGTERM", () => close());
