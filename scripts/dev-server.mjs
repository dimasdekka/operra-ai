import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const child = spawn('cargo', ['run', '--locked', '--manifest-path', 'apps/server/Cargo.toml'], {
  cwd: fileURLToPath(new URL("../", import.meta.url)),
  env: { ...process.env, PORT: process.env.PORT || '3004' },
  stdio: 'inherit', windowsHide: true,
})
child.on('error', error => { console.error(error.message); process.exitCode = 1 })
child.on('exit', code => { process.exitCode = code ?? 1 })
