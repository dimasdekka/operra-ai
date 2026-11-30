import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
const root=new URL("../../", import.meta.url),require=createRequire(new URL('apps/web/package.json',root)),ts=require('typescript'),cache=new Map()
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64')
const react=data(`export const useSyncExternalStore=()=>{};export const useEffect=()=>{};export const useLayoutEffect=()=>{};export const useId=()=>"test-id";export const useRef=v=>({current:v});export function useState(initial){const i=globalThis.hookCursor++;if(!(i in globalThis.hooks))globalThis.hooks[i]=typeof initial==='function'?initial():initial;return [globalThis.hooks[i],v=>globalThis.hooks[i]=typeof v==='function'?v(globalThis.hooks[i]):v]}`)
function moduleUrl(url){
 if(cache.has(url.href))return cache.get(url.href)
 // GPU thumbnails are covered by the browser suite; this suite exercises editor operations.
 if(url.pathname.endsWith('scene/thumbnails.ts'))return data('export const objectThumbnail=()=>"data:image/png;base64,test";export const floorThumbnail=objectThumbnail')
 if(url.pathname.endsWith('common/icons.tsx')){const names=[...readFileSync(url,'utf8').matchAll(/export const (\w+)/g)].map(m=>m[1]);const r=data(names.map(n=>`export const ${n}=()=>null`).join(';'));cache.set(url.href,r);return r}
 if(url.pathname.endsWith('.json')){const r=data('export default '+readFileSync(url,'utf8'));cache.set(url.href,r);return r}
 let {outputText}=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX},fileName:fileURLToPath(url)})
 outputText=outputText.replace(/from (["'])((?:\.\.?\/|@\/)[^"'\n]+)\1/g,(_,quote,s)=>{const next=s.startsWith('@/')?new URL('apps/web/src/'+s.slice(2),root):new URL(s,url);if(!s.endsWith('.json'))next.pathname+=readable(next,'.ts')?'.ts':'.tsx';return `from "${moduleUrl(next)}"`})
 outputText=outputText.replace(/from "react-dom"/g,`from "${data('export const createPortal=(node)=>node')}"`)
 outputText=outputText.replace(/from "react"/g,`from "${react}"`).replace(/from "react\/jsx-runtime"/g,`from "${data('export const jsx=(type,props)=>({type,props});export const jsxs=jsx;export const Fragment="fragment"')}"`)
 const r=data(outputText);cache.set(url.href,r);return r
}
function readable(u,ext){try{readFileSync(new URL(u.href+ext));return true}catch{return false}}
globalThis.hooks=[];globalThis.hookCursor=0
const local=new Map();globalThis.localStorage={getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)}
globalThis.window={addEventListener(){},removeEventListener(){}}
class Canvas{
 constructor(){this.width=128;this.height=128;this.style={};this.events=new Map();this.ctx=new Proxy({getImageData:()=>({data:new Uint8ClampedArray(this.width*this.height*4),width:this.width,height:this.height}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h})},{get:(o,k)=>o[k]??(()=>{})})}
 getContext(){return this.ctx}toDataURL(){return 'data:image/png;base64,test'}addEventListener(n,f){this.events.set(n,f)}removeEventListener(n){this.events.delete(n)}getBoundingClientRect(){return {left:0,top:0,width:1824,height:1632}}
}
globalThis.document={createElement:()=>new Canvas(),activeElement:null}
const map=await import(moduleUrl(new URL('apps/web/src/office/world/map.ts',root))),build=await import(moduleUrl(new URL('apps/web/src/office/editor/operations.ts',root))),session=await import(moduleUrl(new URL('apps/web/src/office/session.ts',root))),{store}=await import(moduleUrl(new URL('apps/web/src/office/store.ts',root)))
const {getMapDoors}=await import(moduleUrl(new URL('apps/web/src/office/world/doors.ts',root)))
const snapshot=()=>JSON.stringify({floor:map.floor,objects:map.objects,areas:map.areas,edges:[...map.wallEdges]})
const baseline=snapshot(),apply=ops=>{assert(ops);session.editMap(ops)},undo=()=>session.undoEdit()
let notifications=0;const unsubscribe=map.onMapChange(()=>notifications++)
const desk=build.selectionAt(map.OX+7,map.OY+4)
assert.equal(desk.w,3);apply(build.moveOps(desk,desk.x+1,desk.y));assert.equal(notifications,1,'One movement redraws the map once')
assert.equal(map.objects[desk.y][desk.x],null);assert.equal(map.objects[desk.y][desk.x+3],'workDesk','Overlapping movement keeps all three desk tiles')
undo();assert.equal(snapshot(),baseline);session.redoEdit();assert.equal(map.objects[desk.y][desk.x],null);undo();assert.equal(snapshot(),baseline)
assert(build.moveError(desk,0,0)===null);assert(build.moveError(desk,map.OX+8,map.OY+8),'Door apron rejects placement')
assert.equal(build.moveOps(desk,map.OX+13,map.OY+4),null,'Moving onto an occupied desk cannot replace it');assert.equal(snapshot(),baseline)
const pond=build.selectionAt(map.OX+21,map.OY+3);assert.equal(pond.w,4);assert.equal(pond.h,4);apply(build.moveOps(pond,2,40));assert.equal(map.objects[43][5],'koiPond');undo();assert.equal(snapshot(),baseline)
const table=build.selectionAt(map.OX+30,map.OY+29);assert.equal(table.w,3);assert.equal(table.h,2);apply(build.moveOps(table,2,40));undo();assert.equal(snapshot(),baseline)
apply(build.placeOps(table.o,2,40,[table.w,table.h]));assert.equal(build.selectionAt(3,41).w,3);assert.equal(build.selectionAt(3,41).h,2);undo();assert.equal(snapshot(),baseline)
const chair=build.selectionAt(map.OX+21,map.OY+1),next=build.rotateObj(chair.o);apply(build.moveOps(chair,chair.x,chair.y,next));assert.equal(map.objects[chair.y][chair.x],next);undo();assert.equal(snapshot(),baseline)
const bench=build.selectionAt(map.OX+21,map.OY+7);assert.equal(bench.w,2);apply(build.deleteSelectionOps(bench));assert.equal(map.objects[bench.y][bench.x+1],null);undo();assert.equal(snapshot(),baseline)
apply(build.floorOps('wood',2,40,3,41));assert.equal(map.floor[41][3],'wood');undo();assert.equal(snapshot(),baseline)
const roomOps=build.roomOps(2,40,8,46,{name:'Builder test',floor:'wood',private:true,meeting:true});apply(roomOps);assert(map.areas.some(a=>a.name==='Builder test'))
assert(getMapDoors().some(d=>d.roomName==='Builder test'),'New rooms get real doorway frames')
apply(build.renameAreaOps('Builder test',{name:'Renamed room'}));assert(map.areas.some(a=>a.name==='Renamed room'));undo();apply(build.demolishOps('Builder test'));assert(!map.areas.some(a=>a.name==='Builder test'));undo();undo();assert.equal(snapshot(),baseline)
const claims=await import(moduleUrl(new URL('apps/web/src/office/world/deskClaims.ts',root))),logicalDesk=claims.OFFICE_DESKS.find(d=>d.id==='focus-booth-1')
assert(claims.claimDesk(logicalDesk.id,{id:'builder',name:'Builder'}));apply(build.moveOps(desk,desk.x+1,desk.y));assert.deepEqual(logicalDesk.deskTiles[0],[desk.x+1,desk.y]);assert.equal(claims.getDeskClaim(logicalDesk.id).userId,'builder');undo();assert.deepEqual(logicalDesk.deskTiles[0],[desk.x,desk.y])
apply(build.placeOps('workDesk',2,40));const added=claims.OFFICE_DESKS.find(d=>d.deskTiles[0][0]===2&&d.deskTiles[0][1]===40&&d.active);assert(added,'New desks expose claim interaction at the actual position');apply(build.deleteSelectionOps(build.selectionAt(2,40)));assert.equal(added.active,false);undo();assert.equal(added.active,true);undo();assert.equal(snapshot(),baseline)
store.build.open=true
const {BuildPanel}=await import(moduleUrl(new URL('apps/web/src/office/ui/navigation/BuildPanel.tsx',root)))
const render=()=>{globalThis.hookCursor=0;return BuildPanel()},nodes=(n)=>n==null?[]:Array.isArray(n)?n.flatMap(nodes):typeof n==='object'?[n,...nodes(n.props?.children)]:[]
for(const tool of ['select','object','floor','erase','room']){const t=nodes(render()).find(n=>n.props?.role==='tab'&&n.props.title?.endsWith(tool==='select'?'(V)':`(${['object','floor','erase','room'].indexOf(tool)+1})`));assert(t);t.props.onClick();assert.equal(store.build.tool,tool)}
store.build.tool='floor';for(const [label,mode] of [['Tembok','wall'],['Pintu','door'],['Jendela','window'],['Buka batas','removeWall'],['Lantai','surface']]){const button=nodes(render()).find(n=>n.type==='button'&&n.props?.children===label);assert(button,`Missing wall control: ${label}`);button.props.onClick();assert.equal(store.build.floorMode,mode);}
store.build.tool='object';let tree=nodes(render()),search=tree.find(n=>n.props?.placeholder?.startsWith('Cari furnitur'));assert(search);search.props.onChange({target:{value:'no-such-object'}});assert(nodes(render()).some(n=>n.props?.role==='status'));search.props.onChange({target:{value:''}})
tree=nodes(render());const item=tree.find(n=>n.props?.draggable);let payload;item.props.onDragStart({dataTransfer:{setData:(k,v)=>payload=v}});assert(map.isObj(payload))
const reset=nodes(render()).find(n=>n.type==='button'&&n.props.children==='Reset kantor');reset.props.onClick();const confirm=nodes(render()).find(n=>n.type==='button'&&n.props.children==='Yakin? Klik lagi');assert(confirm);apply(build.placeOps('gardenChairSouth',2,40));confirm.props.onClick();assert.equal(snapshot(),baseline);assert.equal(store.undoDepth,0)
// A rejected move must not add a new cooldown before turning away from a wall.
session.leaveOffice();store.meId='motion-qa';const actor=store.upsert({id:'motion-qa',x:2,y:40,dir:'up'});
apply([{k:'wall',axis:'h',x:2,y:40,w:'wall'}]);
assert.equal(session.tryStep('up',1000),false);assert.equal(session.tryStep('right',1001),true,'A blocked direction must not stall the next valid input');
assert.equal(session.tryStep('right',1145),true);assert.equal(actor.stepStart,1141,'Carry frame overshoot into the next local step');
undo();session.leaveOffice();
store.meId='path-qa';const walker=store.upsert({id:'path-qa',x:2,y:40,dir:'right'});session.walkTo(8,40);
for(let frame=0;frame<50;frame++){
 const now=2000+frame*1000/60;session.advancePath(now);
 const visual=await import(moduleUrl(new URL('apps/web/src/office/world/motion.ts',root)));
 const actual=visual.positionAt(walker,now,140).x;
 assert(Math.abs(actual-(2+(now-2000)/140))<1e-8,'Click-to-move must use the same continuous timeline as keyboard movement');
}
session.leaveOffice();
unsubscribe();console.log('Build/movement checks passed: editor operations, desk claims, undo/redo, blocked-turn response and frame-independent local step timing.')
