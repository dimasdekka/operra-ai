import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
mkdirSync('.local/test-artifacts/assets',{recursive:true})
for(const name of ['studio-man','studio-woman']){
  const b=readFileSync(`apps/web/public/assets/3d/characters/${name}.glb`),size=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+size).toString()),binary=20+size+8
  console.log(name,JSON.stringify({animations:j.animations?.map(a=>a.name),materials:j.materials?.map(m=>m.name),images:j.images,meshes:j.meshes?.map(m=>m.name)}))
  for(let i=0;i<(j.images??[]).length;i++){const view=j.bufferViews[j.images[i].bufferView];writeFileSync(`.local/test-artifacts/assets/${name}-texture-${i}.png`,b.subarray(binary+view.byteOffset,binary+view.byteOffset+view.byteLength))}
}
