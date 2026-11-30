import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"

const root = new URL("../../", import.meta.url)
const require = createRequire(new URL("apps/web/package.json", root))
const ts = require("typescript")
const compiled = new Map()
function moduleUrl(url) {
  if (compiled.has(url.href)) return compiled.get(url.href)
  const source = readFileSync(url, "utf8")
  let { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    fileName: fileURLToPath(url),
  })
  outputText = outputText.replace(/from "(\.\.?\/[^"\n]+)"/g, (_, specifier) =>
    `from "${moduleUrl(new URL(`${specifier}.ts`, url))}"`)
  const result = `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
  compiled.set(url.href, result)
  return result
}


const memory=new Map();globalThis.window={};globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
const desks=await import(moduleUrl(new URL('apps/web/src/office/world/deskClaims.ts',root)));
const map=await import(moduleUrl(new URL('apps/web/src/office/world/map.ts',root)));
assert.equal(desks.OFFICE_DESKS.length,10);
for(const desk of desks.OFFICE_DESKS){assert.equal(map.objects[desk.chairTile[1]][desk.chairTile[0]],'officeChairUp');assert(map.findPath(map.SPAWN.x,map.SPAWN.y,...desk.chairTile));for(const [x,y] of desk.deskTiles)assert.equal(map.objects[y][x],'workDesk')}
const [a,b,c]=desks.OFFICE_DESKS.map(d=>d.id),user={id:'test-player',name:'OVN'};
assert.equal(desks.deskClaimLabel(user),'Claim this desk');
assert(desks.claimDesk(a,user));assert.equal(desks.getDeskClaim(a).userName,'OVN');
assert.equal(desks.deskClaimLabel(user),'Move desk here');
const first=desks.getUserDesk(user),atDesk={...user,x:first.chairTile[0],y:first.chairTile[1]};
assert.equal(desks.getWorkingDesk(atDesk,false)?.id,a);
assert.equal(desks.getWorkingDesk(atDesk,true),undefined,'Walking never opens a laptop');
assert.equal(desks.getWorkingDesk({...atDesk,x:atDesk.x+1},false),undefined,'Work begins only at the claimed chair');
assert(desks.claimDesk(b,user));assert.equal(desks.getDeskClaim(a),null);
assert.equal(desks.getWorkingDesk(atDesk,false),undefined,'Moving a desk closes the previous laptop');
assert.equal(desks.claimDesk(b,{id:'other',name:'Other'}),false);assert.equal(desks.getDeskClaim(b).userId,user.id);
assert.equal(desks.claimDesk('missing',user),false);
assert(desks.claimDesk(c,{id:'other',name:'Other'}));assert.equal(desks.claimDesk(c,user),false);assert(desks.getDeskClaim(b));
desks.unclaimDesk(b);assert.equal(desks.getDeskClaim(b),null);
assert.equal(desks.deskClaimLabel(user),'Claim this desk');
assert(memory.get('oppera_claimed_desks').includes('Other'));
console.log('Desk checks passed: 10 reachable desks; claim, move, persistence, release and occupied-desk protection.');
