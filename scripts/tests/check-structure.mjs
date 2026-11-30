import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const source = path.join(root, 'apps/web/src')
const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
  entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)])
const web = JSON.parse(readFileSync(path.join(root, 'apps/web/package.json'), 'utf8'))
assert(!web.dependencies.phaser && !web.dependencies.webgl, 'Only the Three.js renderer is installed')
for (const removed of ['office/game', 'office/three', 'app/dev']) {
  assert(!existsSync(path.join(source, removed)), `Obsolete source directory: ${removed}`)
}
for (const removed of ['office', 'gather']) {
  assert(!existsSync(path.join(root, 'apps/web/public/assets', removed)), `Legacy assets: ${removed}`)
}
let imports = 0
for (const file of walk(source).filter(file => /\.(ts|tsx|css)$/.test(file))) {
  const code = readFileSync(file, 'utf8')
  assert(!/\bPhaser\b|pixelArt\s*:|image-rendering:\s*pixelated|\/assets\/(?:office|gather)\//.test(code), `Legacy renderer reference: ${file}`)
  for (const match of code.matchAll(/(?:from\s*|import\s*\(|import\s*)["']([^"']+)["']/g)) {
    const spec = match[1]
    if (!spec.startsWith('.') && !spec.startsWith('@/')) continue
    const target = spec.startsWith('@/') ? path.join(source, spec.slice(2)) : path.resolve(path.dirname(file), spec)
    assert(['', '.ts', '.tsx', '.css', '/index.ts', '/index.tsx'].some(ext => existsSync(target + ext)), `Broken import ${spec} in ${file}`)
    if (file.includes(path.join('office', 'world') + path.sep)) {
      assert(!/[\\/]office[\\/](?:scene|ui|editor)[\\/]/.test(target), `World layer depends on presentation: ${file}`)
    }
    imports++
  }
}
const dev = readFileSync(path.join(root, 'scripts/dev.mjs'), 'utf8')
assert(!dev.includes('scratch/'), 'Development must run from the root checkout')
console.log(`Structure checks passed: ${imports} local imports resolve; world layer independent; legacy renderer/assets absent.`)
