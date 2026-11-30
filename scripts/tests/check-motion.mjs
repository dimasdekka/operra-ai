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
  outputText=outputText.replace(/from "react"/g, `from "data:text/javascript,export const useSyncExternalStore=()=>{}"`);
  const result = `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
  compiled.set(url.href, result)
  return result
}


const {store,STEP_MS}=await import(moduleUrl(new URL('apps/web/src/office/store.ts',root)));
const {positionAt,nextStepStart}=await import(moduleUrl(new URL('apps/web/src/office/world/motion.ts',root)));
const registry=await import(moduleUrl(new URL('apps/web/src/office/ui/overlayPositions.ts',root)));
const map=await import(moduleUrl(new URL('apps/web/src/office/world/map.ts',root)));
const {COURTYARD,LAYOUT_DOORS}=await import(moduleUrl(new URL('apps/web/src/office/world/layout.ts',root)));
// Frame rates that do not divide the 140ms step must retain constant velocity.
for(const fps of [20,30,60,90,120,144]){
 const actor=store.upsert({id:'clock-'+fps,x:0,y:0,dir:'right'}),start=1000;
 let previous=Number.NEGATIVE_INFINITY;
 for(let frame=0;frame<fps*4;frame++){
  const now=start+frame*1000/fps,scheduled=nextStepStart(previous,now,STEP_MS);
  if(scheduled!==null){store.stepTo(actor,actor.x+1,0,'right',scheduled);previous=scheduled}
  const pose=positionAt(actor,now,STEP_MS);
  assert(Math.abs(pose.x-(now-start)/STEP_MS)<1e-8,`Movement drift/pause at ${fps}fps frame ${frame}`);
  assert(pose.walking,'Continuous input must not flip the walk animation to idle between tiles');
 }
 assert.equal(nextStepStart(previous,previous+2000,STEP_MS),previous+2000,'A background pause must not replay missed steps');
}
assert.equal(positionAt({fromX:1,fromY:2,x:1,y:2,stepStart:1000},1001,STEP_MS).walking,false,'An unchanged position is idle');
const a=store.upsert({id:'test',x:0,y:0,dir:'right'});
store.stepTo(a,1,0,'right',1000);a.rx=0.65;
store.stepTo(a,2,0,'right',1000+STEP_MS+4);
assert.equal(a.fromX,1,'Next step must start at the completed position, not stale rendered rx');
assert.equal(positionAt(a,1000+STEP_MS+4+STEP_MS/2,STEP_MS).x,1.5);
const started=a.stepStart;store.stepTo(a,2,0,'up',started+20);assert.equal(a.stepStart,started,'Repeated target/direction updates must not restart animation');
for(let i=3;i<80;i++){store.stepTo(a,i,0,'right',1000+(i-1)*(STEP_MS+4));assert.equal(a.fromX,i-1)}
const node={style:{}};registry.registerMapOverlay('head:test',node);assert.equal(node.style.display,'none');
for(let i=0;i<100;i++){registry.positionMapOverlay('head:test',{x:i*0.37,y:45.25,visible:true});assert.equal(node.style.transform,'translate3d('+(i*.37).toFixed(2)+'px, 45.25px, 0)')}
registry.positionMapOverlay('head:test',{x:12,y:14,visible:false});assert.equal(node.style.display,'none');registry.clearMapOverlayPositions();assert.equal(node.style.display,'none');registry.registerMapOverlay('head:test',null);
const pond=[];for(let y=0;y<map.MAP_H;y++)for(let x=0;x<map.MAP_W;x++)if(map.objects[y][x]==='koiPond')pond.push([x,y]);assert.equal(pond.length,16);
assert.equal((Math.min(...pond.map(p=>p[0]))+Math.max(...pond.map(p=>p[0]))+1)/2,map.OX+COURTYARD.x+COURTYARD.w/2);
assert.equal((Math.min(...pond.map(p=>p[1]))+Math.max(...pond.map(p=>p[1]))+1)/2,map.OY+COURTYARD.y+COURTYARD.h/2);
console.log('Motion/geometry checks passed: continuous steps, duplicate-target handling, stable head transforms and centered pond footprint.');
