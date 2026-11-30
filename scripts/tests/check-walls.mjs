import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
const root=new URL('../../',import.meta.url),require=createRequire(new URL('apps/web/package.json',root)),ts=require('typescript'),cache=new Map()
function load(url){if(cache.has(url.href))return cache.get(url.href);let {outputText}=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});outputText=outputText.replace(/from (["'])(\.\.?\/[^"'\n]+)\1/g,(_,q,p)=>`from "${load(new URL(p+'.ts',url))}"`);const result='data:text/javascript;base64,'+Buffer.from(outputText).toString('base64');cache.set(url.href,result);return result}
const map=await import(load(new URL('apps/web/src/office/world/map.ts',root))),walls=await import(load(new URL('apps/web/src/office/world/walls.ts',root))),build=await import(load(new URL('apps/web/src/office/editor/operations.ts',root))),geometry=await import(load(new URL('apps/web/src/office/scene/architecture.ts',root)))
const snapshot=()=>JSON.stringify({floor:map.floor,objects:map.objects,areas:map.areas,edges:[...walls.wallEdges]})
const baseline=snapshot(),edges=[...walls.wallEdges]
const {wallGeometryPlan,doorLeafGeometry,DOOR_JAMB_WIDTH,DOOR_OPENING_HEIGHT,DOOR_LEAF_TOP,DOOR_LEAF_BOTTOM,DOOR_HEAD_HEIGHT,DOOR_HEAD_STOP_HEIGHT}=await import(load(new URL('apps/web/src/office/scene/wallGeometry.ts',root)));
assert(DOOR_OPENING_HEIGHT-DOOR_LEAF_TOP<=.005,'Only a narrow working clearance above the leaf');
assert(DOOR_OPENING_HEIGHT-DOOR_HEAD_STOP_HEIGHT<DOOR_LEAF_TOP,'Recessed head stop covers the clearance');
assert(Math.abs(DOOR_OPENING_HEIGHT+DOOR_HEAD_HEIGHT-2.34)<1e-8,'Door head meets the wall top');
assert(DOOR_LEAF_BOTTOM>=.02,'Door clears the intact floor');
const {getMapDoors}=await import(load(new URL('apps/web/src/office/world/doors.ts',root)));
function checkRenderPlan(label){
 const plan=wallGeometryPlan(walls.wallEdges.values()),pieces=[...plan.runs,...plan.corners];
 assert.equal(plan.runs.flatMap(r=>r.edges).length,[...walls.wallEdges.values()].filter(e=>e.kind!=='door').length);
 for(const door of getMapDoors())for(const sign of [-1,1]){
  const h=door.orientation==='horizontal',width=door.tiles.length;
  pieces.push({x:door.center.x+(h?sign*width/2:0),y:door.center.y+(h?0:sign*width/2),width:h?DOOR_JAMB_WIDTH:geometry.WALL_THICKNESS,depth:h?geometry.WALL_THICKNESS:DOOR_JAMB_WIDTH});
 }
 for(let i=0;i<pieces.length;i++)for(let j=i+1;j<pieces.length;j++){
  const a=pieces[i],b=pieces[j],overlapX=(a.width+b.width)/2-Math.abs(a.x-b.x),overlapY=(a.depth+b.depth)/2-Math.abs(a.y-b.y);
  assert(!(overlapX>1e-8&&overlapY>1e-8),`${label}: overlapping wall/jamb ${JSON.stringify(a)} / ${JSON.stringify(b)}`);
 }
}
checkRenderPlan('Default map');
for(const width of [1,2,3,4])for(const double of [false,true])for(let i=0;i<(double?2:1);i++){
 const leaf=doorLeafGeometry(width,double,i);
 for(let step=0;step<=50;step++){
  const angle=-Math.PI*.48*leaf.direction*step/50;
  for(const x of [0,leaf.direction*leaf.width])for(const z of [-.055,0]){
   const px=leaf.hingeX+Math.cos(angle)*x+Math.sin(angle)*z,pz=leaf.hingeZ-Math.sin(angle)*x+Math.cos(angle)*z;
   for(const sign of [-1,1])assert(!(Math.abs(px-sign*width/2)<DOOR_JAMB_WIDTH/2-1e-8&&Math.abs(pz)<geometry.WALL_THICKNESS/2-1e-8),'Door leaf penetrates its jamb');
  }
 }
}
assert(!map.floor.flat().includes('wall'),'No floor cell is consumed by a wall')
assert(edges.length>100)
const rectangular=map.areas.filter(a=>a.walled&&a.geometry==='edges');
assert.equal(rectangular.length,10,'Every default enclosed room has an explicit rectangle');
for(const area of rectangular){
 const right=area.x+area.w,bottom=area.y+area.h;
 for(let x=area.x;x<right;x++){assert(walls.edgeAt('h',x,area.y),`${area.name}: broken north side`);assert(walls.edgeAt('h',x,bottom),`${area.name}: broken south side`)}
 for(let y=area.y;y<bottom;y++){assert(walls.edgeAt('v',area.x,y),`${area.name}: broken west side`);assert(walls.edgeAt('v',right,y),`${area.name}: broken east side`)}
 for(const [,edge] of edges){
  const interior=edge.axis==='h'?edge.y>area.y&&edge.y<bottom&&edge.x>=area.x&&edge.x<right:edge.x>area.x&&edge.x<right&&edge.y>=area.y&&edge.y<bottom;
  assert(!interior,`${area.name}: internal wall fragment or stepped corner at ${edge.axis}:${edge.x},${edge.y}`);
 }
}
assert(edges.filter(([,edge])=>edge.kind==='window').every(([,edge])=>edge.axis==='h'),'Imported window runs retain their original horizontal orientation');
const reachable=new Set([`${map.SPAWN.x},${map.SPAWN.y}`]),queue=[[map.SPAWN.x,map.SPAWN.y]];
for(let head=0;head<queue.length;head++){const [x,y]=queue[head];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,key=`${nx},${ny}`;if(!reachable.has(key)&&!map.isBlocked(nx,ny)&&walls.canCross(x,y,nx,ny)){reachable.add(key);queue.push([nx,ny])}}}
const isolated=[];for(let y=0;y<map.MAP_H;y++)for(let x=0;x<map.MAP_W;x++)if(!map.isBlocked(x,y)&&!reachable.has(`${x},${y}`))isolated.push([x,y]);
const {legacyWallCells}=await import(load(new URL('apps/web/src/office/world/legacyWalls.ts',root)));const trappedReclaimed=isolated.filter(([x,y])=>legacyWallCells.has(x+','+y));
assert.equal(trappedReclaimed.length,0,'Reclaimed wall floor must connect to reachable space: '+JSON.stringify(trappedReclaimed));
let doors=0,solid=0
for(const [,e] of edges){const h=e.axis==='h',a=h?[e.x,e.y-1]:[e.x-1,e.y],b=[e.x,e.y];assert.equal(walls.canCross(...a,...b),e.kind==='door');assert.equal(walls.canCross(...b,...a),e.kind==='door');const g=geometry.edgeGeometry(e);assert(Math.min(g.width,g.depth)<=.2,'Walls stay physically thin');if(e.kind==='door')doors++;else solid++}
const apply=ops=>{assert(ops?.length);const undo=ops.map(map.inverseOf).filter(Boolean).reverse();map.applyOps(ops);return ()=>map.applyOps(undo)}
// Both neighbouring tiles remain usable. A wide asset must not straddle the edge.
let undo=apply([{k:'wall',axis:'v',x:4,y:40,w:'wall'}]);assert.equal(map.isBlocked(3,40),false);assert.equal(map.isBlocked(4,40),false);assert.equal(build.placeError('plant',3,40),null);assert.equal(build.placeError('plant',4,40),null);assert(build.placeError('workDesk',3,40));assert(map.findPath(3,40,4,40).length>1,'Walking routes around a wall instead of crossing it');undo();assert.equal(snapshot(),baseline)
undo=apply([{k:'wall',axis:'v',x:4,y:40,w:'door'}]);assert.equal(map.findPath(3,40,4,40).length,1);assert(build.placeError('plant',3,40),'Door landing is reserved');undo();assert.equal(snapshot(),baseline)
// Wall brush edits are reversible and never paint the floor as a wall.
const originalFloor=map.floor[40][3];undo=apply(build.wallLineOps({axis:'h',x:2,y:40},{x:6,y:40},'wall'));assert.equal(map.floor[40][3],originalFloor);assert(walls.edgeAt('h',3,40));
const removeWindow=apply(build.placeOps('wallWindow',2,40,[3,1]));assert.equal(walls.edgeAt('h',2,40).kind,'window');
const removeFurniture=apply(build.placeOps('bookshelf',2,40));assert.equal(walls.edgeAt('h',2,40).kind,'window','Placing floor furniture must preserve the independent window layer');removeFurniture();removeWindow();
const fit=geometry.fitFootprint(3,40,1,1,{minX:-.5,maxX:.5,minZ:-.5,maxZ:.5},true);assert(fit.scaleZ<1);assert(-.5*fit.scaleZ+fit.offsetZ>=-.5+geometry.WALL_THICKNESS/2,'A full-sized model cannot penetrate the thin boundary');undo();assert.equal(snapshot(),baseline)
// A room uses all its floor cells, encloses its perimeter and has an open doorway.
undo=apply(build.roomOps(2,40,7,45,{name:'Edge test',floor:'wood',private:true,meeting:true}));const area=map.areas.find(a=>a.name==='Edge test');assert.deepEqual([area.x,area.y,area.w,area.h],[2,40,6,6]);assert(!map.floor.slice(40,46).some(row=>row.slice(2,8).includes('wall')));assert(!walls.canCross(3,40,3,39));assert(walls.canCross(4,45,4,46));undo();assert.equal(snapshot(),baseline)
// Legacy snapshots convert without losing a furniture edit; explicit edges replay afterwards.
const persisted=JSON.parse(readFileSync(new URL('data/map-state.json',root),'utf8'));map.applyOps([{k:'reset'},...persisted]);assert(!map.floor.flat().includes('wall'));const stable=snapshot();map.applyOps([{k:'reset'},...persisted]);assert.equal(snapshot(),stable,'Migration is deterministic across reconnects')
checkRenderPlan('Saved map');
map.applyOps([{k:'reset'},...persisted,{k:'wall',axis:'v',x:4,y:40,w:'window',decor:null}]);assert.equal(walls.edgeAt('v',4,40).kind,'window');map.applyOps([{k:'reset'},...persisted,{k:'wall',axis:'v',x:4,y:40,w:null}]);assert.equal(walls.edgeAt('v',4,40),undefined,'A persisted tombstone removes a boundary after migration')
// The first legacy edit publishes a complete v2 snapshot. Future floor edits
// must not re-enter the tile-wall importer or regenerate deleted boundaries.
const version2=map.canonicalSnapshot();assert(version2.length<5000,'Default migration fits the server transaction budget');
const expected=snapshot();map.applyOps(version2);assert.equal(snapshot(),expected,'Canonical state replays without a second migration');
map.applyOps([{k:'floor',x:14,y:9,f:'marble'},{k:'wall',axis:'h',x:14,y:9,w:null}]);
const painted=snapshot(),saved=map.canonicalSnapshot().filter(op=>op.k!=='reset');map.applyOps([{k:'reset'},...saved]);assert.equal(snapshot(),painted,'Floor painting and wall removal survive canonical reconnect');
const {migrateLegacyWalls}=await import(load(new URL('apps/web/src/office/world/legacyWalls.ts',root)))
const legacy=Array.from({length:7},()=>Array(7).fill('grass')),objects=Array.from({length:7},()=>Array(7).fill(null));for(let y=1;y<=5;y++)for(let x=1;x<=5;x++)legacy[y][x]=x===1||x===5||y===1||y===5?'wall':'wood';legacy[5][3]='wood';objects[1][2]='wallWindow';objects[3][3]='bookshelf';
const report=migrateLegacyWalls(legacy,objects,[{name:'Room',x:2,y:2,w:3,h:3,private:true,walled:true}],new Set(['wallWindow']));assert(report.reclaimed>0);assert(!legacy.flat().includes('wall'));assert.equal(objects[3][3],'bookshelf');assert.equal(objects[1][2],null);assert([...walls.wallEdges.values()].some(e=>e.kind==='window'));assert([...walls.wallEdges.values()].some(e=>e.kind==='door'));map.resetMap();
console.log(`Edge-wall checks passed: ${solid} thin solid/window edges, ${doors} door edges; usable border floors, crossing rules, furniture fit, brush/room undo and saved-state migration.`)
