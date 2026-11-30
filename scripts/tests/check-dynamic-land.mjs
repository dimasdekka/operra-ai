import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
const root=new URL("../../", import.meta.url),require=createRequire(new URL('apps/web/package.json',root)),ts=require('typescript'),cache=new Map()
function moduleUrl(url){if(cache.has(url.href))return cache.get(url.href);let {outputText}=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});outputText=outputText.replace(/from (["'])(\.\.?\/[^"'\n]+)\1/g,(_,quote,s)=>`from "${moduleUrl(new URL(s+'.ts',url))}"`);const result='data:text/javascript;base64,'+Buffer.from(outputText).toString('base64');cache.set(url.href,result);return result}
const map=await import(moduleUrl(new URL('apps/web/src/office/world/map.ts',root))),build=await import(moduleUrl(new URL('apps/web/src/office/editor/operations.ts',root))),{edgeGeometry,WALL_THICKNESS}=await import(moduleUrl(new URL('apps/web/src/office/scene/architecture.ts',root)))
const walls=map.wallEdges.size;for(const edge of map.wallEdges.values()){const shape=edgeGeometry(edge);assert(Math.min(shape.width,shape.depth)<=WALL_THICKNESS+.001)}
const baseline=JSON.stringify({floor:map.floor,objects:map.objects,areas:map.areas,edges:[...map.wallEdges]}),history=[]
function apply(ops){assert(ops);const inverse=[];for(const op of ops){const undo=map.inverseOf(op);if(undo)inverse.unshift(undo);map.applyOps([op])}history.push(inverse)}
apply(build.roomOps(1,1,6,6,{name:'Test garden',floor:'grass',walled:false,kind:'garden',private:false,meeting:false}))
let area=map.areas.find(a=>a.name==='Test garden');assert.equal(area.w,6);assert.equal(area.walled,false);assert.equal(area.kind,'garden');assert.equal(map.floor[1][1],'grass')
apply([{k:'obj',x:2,y:2,o:'planterDivider'},{k:'obj',x:3,y:2,o:'planterDivider'}])
apply(build.configureAreaOps(area.name,{name:'Garden lounge',kind:'lounge',private:true,label:false},'deck'))
area=map.areas.find(a=>a.name==='Garden lounge');assert(area.private);assert.equal(area.label,false);assert.equal(map.objects[2][2],'planterDivider');assert.equal(map.floor[2][2],'deck')
assert.equal(build.configureAreaOps(area.name,{name:'Team'}),null,'Duplicate names are rejected')
assert.equal(build.configureAreaOps(area.name,{w:999}),null,'Land cannot escape map bounds')
apply(build.configureAreaOps(area.name,{w:7,h:5}));assert.equal(map.areas.find(a=>a.name===area.name).w,7)
assert.equal(build.roomOps(14,10,18,14,{name:'Overlap',floor:'grass',walled:false,private:false,meeting:false}),null)
while(history.length)map.applyOps(history.pop());assert.equal(JSON.stringify({floor:map.floor,objects:map.objects,areas:map.areas,edges:[...map.wallEdges]}),baseline,'Land editing can be fully undone')
apply(build.roomOps(1,1,3,3,{name:'Small room',floor:'wood',private:false,meeting:false,walled:true}));assert(build.configureAreaOps('Small room',{kind:'work'}),'A minimum 3x3 room remains editable');assert(build.configureAreaOps('Small room',{w:2,h:2}),'Named bounds remain editable for walled rooms; walls use their separate brush');while(history.length)map.applyOps(history.pop());
apply(build.configureAreaOps('Lobby Couches',{name:'Renamed lounge',w:6}));assert.equal(map.areaAt(17,36).name,'Renamed lounge','A renamed nested area keeps priority over its parent');while(history.length)map.applyOps(history.pop());
assert.equal(map.OBJS.length,143);assert.equal(map.isBlocked(2,2),false)
console.log(`Dynamic land checks passed; ${walls} bounded wall segments and ${map.OBJS.length} catalog assets.`)
