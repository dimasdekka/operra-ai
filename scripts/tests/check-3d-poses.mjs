import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
const root=new URL("../../", import.meta.url),require=createRequire(new URL('apps/web/package.json',root)),ts=require('typescript'),cache=new Map()
function moduleUrl(url){
 if(cache.has(url.href))return cache.get(url.href)
 let {outputText}=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}})
 outputText=outputText.replace(/from (["'])(\.\.?\/[^"'\n]+)\1/g,(_,quote,s)=>`from "${moduleUrl(new URL(s+'.ts',url))}"`)
 const result='data:text/javascript;base64,'+Buffer.from(outputText).toString('base64');cache.set(url.href,result);return result
}
const {avatarPose}=await import(moduleUrl(new URL('apps/web/src/office/scene/pose.ts',root)))
const map=await import(moduleUrl(new URL('apps/web/src/office/world/map.ts',root)))
let count=0
for(let y=0;y<map.MAP_H;y++)for(let x=0;x<map.MAP_W;x++){
 const seat=map.seatAt(x,y);if(!seat)continue;count++
 const pose=avatarPose(x,y,false,'right');assert(pose.seated);assert.equal(pose.facing,seat.dir==='any'?'right':seat.dir)
 const moving=avatarPose(x,y,true,'left');assert.equal(moving.seated,false);assert.equal(moving.lift,0);assert.equal(moving.headHeight,1.95);assert.equal(moving.facing,'left')
 assert.equal(pose.lift,0,'The rig aligns the pelvis rather than lifting the whole actor');if(/sofa|armchair/i.test(map.objects[y][x]))assert.equal(pose.support.surface,.45);else if(/bean/i.test(map.objects[y][x]))assert.equal(pose.support.surface,.34);else assert.equal(pose.support.surface,.43)
}
assert(count>=63);assert.equal(avatarPose(-1,-1,false,'up').seated,false)
console.log(`3D pose checks passed: ${count} seat tiles, all orientations, walking transitions and sofa heights.`)
