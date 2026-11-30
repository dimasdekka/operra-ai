import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const root = new URL('../../', import.meta.url)
const require = createRequire(new URL('apps/web/package.json', root))
const ts = require('typescript')
const cache = new Map()
const threeURL = pathToFileURL(require.resolve('three').replace('three.cjs', 'three.module.js')).href
function moduleURL(url) {
  if (cache.has(url.href)) return cache.get(url.href)
  let { outputText } = ts.transpileModule(readFileSync(url, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  })
  outputText = outputText.replace(/from (["'])([^"']+)\1/g, (_, quote, spec) => {
    if (spec.startsWith('.')) return `from "${moduleURL(new URL(spec + '.ts', url))}"`
    if (spec === 'three') return `from "${threeURL}"`
    if (spec.startsWith('three/')) return `from "${pathToFileURL(require.resolve(spec)).href}"`
    throw new Error(`Unexpected runtime dependency in asset factory: ${spec}`)
  })
  const result = 'data:text/javascript;base64,' + Buffer.from(outputText).toString('base64')
  cache.set(url.href, result)
  return result
}

const T = await import(threeURL)
const { Furniture } = await import(moduleURL(new URL('apps/web/src/office/scene/furniture.ts', root)))
const { OBJS, FOOTPRINT } = await import(moduleURL(new URL('apps/web/src/office/world/map.ts', root)))
const map = await import(moduleURL(new URL('apps/web/src/office/world/map.ts', root)))
const { edgeAt } = await import(moduleURL(new URL('apps/web/src/office/world/walls.ts', root)))
const { fitFootprint, WALL_THICKNESS } = await import(moduleURL(new URL('apps/web/src/office/scene/architecture.ts', root)))
const { centreOnGrid } = await import(moduleURL(new URL('apps/web/src/office/scene/tableDimensions.ts', root)))
const factory = new Furniture()
try {
  assert.deepEqual(FOOTPRINT.displayShelf,[2,1]);
  const compact=factory.create('displayShelf'),size=new T.Box3().setFromObject(compact).getSize(new T.Vector3());
  assert(size.x<2&&size.z<.45,'Display shelves must stay compact and shallow');
  const before=map.canonicalSnapshot(),oldShelf=Array.from({length:6},(_,i)=>({k:'obj',x:i%3,y:Math.floor(i/3),o:'displayShelf'}));
  map.applyOps([...before,...oldShelf,{k:'obj',x:3,y:0,o:'plant'}]);
  assert.equal(map.objects[0][0],'displayShelf');assert.equal(map.objects[0][1],'displayShelf');
  for(const [x,y]of [[2,0],[0,1],[1,1],[2,1]])assert.equal(map.objects[y][x],null,'Legacy shelf cells become usable floor');
  assert.equal(map.objects[0][3],'plant','Shelf migration retains unrelated assets');
  assert(map.needsCanonicalSnapshot(),'The next edit must publish the cleaned map rather than resurrect old shelf cells');
  const migrated=map.canonicalSnapshot();map.applyOps(migrated);assert.deepEqual(map.canonicalSnapshot(),migrated,'Shelf compaction is idempotent');map.applyOps(before);
  assert(!map.needsCanonicalSnapshot(),'Canonical compact layouts need no further migration');
  for (const id of OBJS) {
    const object = factory.create(id)
    object.updateMatrixWorld(true)
    const bounds = new T.Box3().setFromObject(object)
    assert(!bounds.isEmpty(), `${id}: empty model`)
    const size = bounds.getSize(new T.Vector3())
    assert([size.x, size.y, size.z].every(v => Number.isFinite(v) && v > 0), `${id}: invalid bounds`)
    const footprint = FOOTPRINT[id] ?? [1, 1]
    assert(Math.max(size.x, size.z) < Math.max(...footprint) * 4 + 8, `${id}: implausible map scale`)
    object.traverse(node => {
      if (!node.isMesh) return
      const positions = node.geometry.getAttribute('position')
      assert(positions && [...positions.array].every(Number.isFinite), `${id}: invalid vertices`)
    })
  }
  let fitted=0
  for(let y=0;y<map.MAP_H;y++)for(let x=0;x<map.MAP_W;x++){
    const id=map.objects[y][x];if(!id)continue;const origin=map.objectOrigin(x,y);if(origin[0]!==x||origin[1]!==y)continue
    const [w,h]=FOOTPRINT[id]??[1,1],object=factory.create(id,[w,h]),b=new T.Box3().setFromObject(object)
    const indoors=map.floor[y][x]!=='grass';
    const fit=fitFootprint(x,y,w,h,{minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z},true,indoors,centreOnGrid(id))
    if(centreOnGrid(id)){assert.equal(fit.offsetX,0,`${id}: tabletop must stay centred on its footprint`);assert.equal(fit.offsetZ,0)}
    if(indoors){
      assert(b.min.x*fit.scaleX+fit.offsetX>=-w/2-1e-8&&b.max.x*fit.scaleX+fit.offsetX<=w/2+1e-8,`${id}: model spills into a neighbouring aisle`);
      assert(b.min.z*fit.scaleZ+fit.offsetZ>=-h/2-1e-8&&b.max.z*fit.scaleZ+fit.offsetZ<=h/2+1e-8,`${id}: model spills into a neighbouring aisle`);
    }
    const solid=(axis,x,y)=>{const e=edgeAt(axis,x,y);return e&&e.kind!=='door'}
    const half=WALL_THICKNESS/2
    for(let n=0;n<h;n++){
      if(solid('v',x,y+n))assert(b.min.x*fit.scaleX+fit.offsetX>=-w/2+half-1e-8,`${id}: left wall penetration`)
      if(solid('v',x+w,y+n))assert(b.max.x*fit.scaleX+fit.offsetX<=w/2-half+1e-8,`${id}: right wall penetration`)
    }
    for(let n=0;n<w;n++){
      if(solid('h',x+n,y))assert(b.min.z*fit.scaleZ+fit.offsetZ>=-h/2+half-1e-8,`${id}: north wall penetration`)
      if(solid('h',x+n,y+h))assert(b.max.z*fit.scaleZ+fit.offsetZ<=h/2-half+1e-8,`${id}: south wall penetration`)
    }
    fitted++
  }
  console.log(`3D asset checks passed: ${OBJS.length} catalog geometries and ${fitted} default placements fit their thin wall boundaries.`)
} finally {
  factory.dispose()
}
