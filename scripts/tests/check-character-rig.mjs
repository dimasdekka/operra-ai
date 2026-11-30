import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
const root=new URL('../../',import.meta.url),require=createRequire(new URL('apps/web/package.json',root)),ts=require('typescript')
const three=pathToFileURL(require.resolve('three')).href,T=await import(three)
const {GLTFLoader}=await import(pathToFileURL(require.resolve('three/addons/loaders/GLTFLoader.js')).href)
globalThis.ProgressEvent=class{constructor(type,properties){Object.assign(this,properties)}}
const modules=new Map();
function load(url){if(modules.has(url.href))return modules.get(url.href);let {outputText}=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});outputText=outputText.replace(/from ['"]three['"]/g,`from '${three}'`).replace(/from (['"])(three\/[^'"\n]+)\1/g,(_,q,p)=>`from '${pathToFileURL(require.resolve(p)).href}'`).replace(/from (['"])(\.\.?\/[^'"\n]+)\1/g,(_,q,p)=>`from '${load(new URL(p+'.ts',url))}'`);const result='data:text/javascript;base64,'+Buffer.from(outputText).toString('base64');modules.set(url.href,result);return result}
const {CharacterRig}=await import(load(new URL('apps/web/src/office/scene/CharacterRig.ts',root)))
const {seatSupport}=await import(load(new URL('apps/web/src/office/scene/seating.ts',root)))
const {Furniture}=await import(load(new URL('apps/web/src/office/scene/furniture.ts',root))),furniture=new Furniture();
const chair=furniture.create('officeChair');chair.updateMatrixWorld(true);
const seatBounds=new T.Box3().setFromObject(chair.getObjectByName('seat-cushion')).expandByScalar(-.012);
const baseBounds=[];chair.traverse(n=>{if(n.name==='star-base'||n.name==='caster')baseBounds.push(new T.Box3().setFromObject(n).expandByScalar(-.003))});
for(const name of ['studio-man','studio-woman']){
 const bytes=readFileSync(new URL(`apps/web/public/assets/3d/characters/${name}.glb`,root)),length=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+length))
 // Keep the exact production mesh, skin and clips. Only GPU textures are omitted.
 json.buffers[0].uri='data:application/octet-stream;base64,'+bytes.subarray(28+length).toString('base64');delete json.images;delete json.textures;delete json.materials;for(const mesh of json.meshes)for(const primitive of mesh.primitives)delete primitive.material
 const asset=await new GLTFLoader().parseAsync(JSON.stringify(json),''),model=asset.scene,rootNode=new T.Group(),visual=new T.Group(),mixer=new T.AnimationMixer(model)
 const clips=new Map(asset.animations.map(clip=>[clip.name,mixer.clipAction(clip)]));clips.get('idle').play();mixer.update(0);model.updateMatrixWorld(true)
 const bounds=new T.Box3().setFromObject(model,true);visual.scale.setScalar(1.68/bounds.getSize(new T.Vector3()).y);model.position.y-=bounds.min.y;visual.add(model);rootNode.add(visual)
 rootNode.position.set(18,0,-12);rootNode.rotation.y=Math.PI/2;const rig=new CharacterRig(rootNode,visual,model);for(let sample=0;sample<4;sample++){mixer.update(1/60);rig.apply(0,'idle');}const corrected=new T.Box3().setFromObject(model,true);const factor=1.68/corrected.getSize(new T.Vector3()).y;visual.scale.multiplyScalar(factor);rig.recalibrate(factor)
 const point=name=>rootNode.worldToLocal(model.getObjectByName(name).getWorldPosition(new T.Vector3()))
 const checkUpright=()=>{
  const head=model.getObjectByName('Head').getWorldQuaternion(new T.Quaternion()).premultiply(rootNode.getWorldQuaternion(new T.Quaternion()).invert());
  const up=new T.Vector3(0,1,0).applyQuaternion(head),forward=new T.Vector3(0,0,1).applyQuaternion(head);
  assert(Math.abs(up.x)<.008&&Math.abs(up.z)<.008,`${name}: head must not roll or droop during office poses`);
  assert(forward.z>.999,`${name}: face follows avatar facing rather than residual clip twist`);
  const left=point(name==='studio-man'?'LeftArm':'UpperArmL'),right=point(name==='studio-man'?'RightArm':'UpperArmR');
  assert(Math.abs(left.y-right.y)<.015,`${name}: shoulders must stay level (${left.y-right.y})`);
  assert(Math.abs(left.z-right.z)<.02,`${name}: torso must not twist away from the chair (${left.z-right.z})`);
 };
 const checkFeetAligned=()=>{
  for(const leg of rig.legs){
   const toe=leg.foot.children.find(n=>/toe/i.test(n.name));
   const q=leg.foot.getWorldQuaternion(new T.Quaternion()).premultiply(rootNode.getWorldQuaternion(new T.Quaternion()).invert());
   const forward=toe?point(toe.name).sub(point(leg.foot.name)):new T.Vector3(0,1,0).applyQuaternion(q);
   assert(Math.abs(forward.x)<.004&&forward.z>0,`${name}: both shoes must face forward rather than inherit idle foot yaw (${forward.toArray()})`);
  }
 };
 const legs=name==='studio-man'?[['LeftUpLeg','LeftLeg','LeftFoot'],['RightUpLeg','RightLeg','RightFoot']]:[['UpperLegL','LowerLegL','FootL'],['UpperLegR','LowerLegR','FootR']]
 for(let frame=0;frame<240;frame++){mixer.update(1/60);rig.apply(1/60,'idle');checkUpright();checkFeetAligned();for(const [hip,knee,foot]of legs){const h=point(hip),k=point(knee),f=point(foot);assert(Math.abs(h.z-k.z)<.005);assert(Math.abs(k.z-f.z)<.005)}const neck=point('Neck'),base=point(name==='studio-man'?'Spine':'Abdomen');assert(Math.abs(neck.z-base.z)<.012,'Office idle spine stays upright')}
 assert(Math.abs(new T.Box3().setFromObject(model,true).getSize(new T.Vector3()).y-1.68)<.05)
 clips.get('idle').stop();clips.get('sit').play()
 for(const object of ['officeChair','sofa','beanbag']){
  const support=seatSupport(object)
  for(let frame=0;frame<40;frame++){mixer.update(1/60);rig.apply(1/60,'sit',support);checkUpright();checkFeetAligned()}
  const hips=legs.map(([h])=>point(h)),height=hips.reduce((sum,h)=>sum+h.y,0)/hips.length
  assert(Math.abs(height-support.surface-support.pelvisClearance-rig.clothingClearance)<.005,`${name} pelvis matches ${object} cushion`)
  for(const [hip,knee,foot]of legs){assert(point(knee).z>point(hip).z+.1,'Knee bends toward the front');assert(point(foot).y>.015&&point(foot).y<.13,'Feet stay near the floor')}
  let rear=Infinity,underside=Infinity,culprit=null
  rootNode.updateWorldMatrix(true,true)
  model.traverse(node=>{if(!node.isMesh)return;const positions=node.geometry.getAttribute('position'),v=new T.Vector3();for(let i=0;i<positions.count;i++){node.getVertexPosition(i,v).applyMatrix4(node.matrixWorld);rootNode.worldToLocal(v);if(Math.abs(v.x)<.13&&v.y>support.surface+.12&&v.y<1.3)rear=Math.min(rear,v.z);if(Math.abs(v.x)<.13&&v.z>-.15&&v.z<.10&&v.y>support.surface-.18&&v.y<support.surface+.18){if(v.y<underside){underside=v.y;culprit={mesh:node.name,parent:node.parent?.name,p:v.toArray(),joints:node.isSkinnedMesh?Array.from({length:4},(_,slot)=>[node.skeleton.bones[node.geometry.getAttribute('skinIndex').getComponent(i,slot)].name,node.geometry.getAttribute('skinWeight').getComponent(i,slot)]):[]}}}}})
  if(underside<support.surface-.012)console.log(name,object,JSON.stringify({culprit,legs:legs.map(names=>names.map(n=>[n,point(n).toArray()]))}));assert(rear>-.225,`${name} body stays in front of the chair back`);assert(underside>=support.surface-.012,`${name} body stays above ${object} cushion: ${underside} < ${support.surface}`)
  if(object==='officeChair'){
   const hits=[];
   model.traverse(node=>{if(!node.isMesh)return;const positions=node.geometry.getAttribute('position'),v=new T.Vector3();for(let i=0;i<positions.count;i++){
    node.getVertexPosition(i,v).applyMatrix4(node.matrixWorld);rootNode.worldToLocal(v);
    if(seatBounds.containsPoint(v)||baseBounds.some(b=>b.containsPoint(v)))hits.push({mesh:node.name,point:v.toArray()});
   }});
   assert.equal(hits.length,0,`${name}: seated skin intersects cushion/caster ${JSON.stringify(hits.slice(0,4))}`);
  }
 }
 const wrists=name==='studio-man'?['LeftHand','RightHand']:['PalmL','PalmR'];
 const shoulders=name==='studio-man'?['LeftArm','RightArm']:['UpperArmL','UpperArmR'];
 const handSides=shoulders.map(n=>Math.sign(point(n).x));
 const keyboard={x:.055,y:.865,z:.67},handFrames=[];
 for(let frame=0;frame<100;frame++){
  mixer.update(1/60);rig.apply(1/60,'sit',seatSupport('officeChair'),keyboard);
  checkUpright();
  if(frame>55)handFrames.push(wrists.map(n=>point(n)));
 }
 for(let i=0;i<wrists.length;i++){
  const wrist=point(wrists[i]),target=new T.Vector3(keyboard.x+handSides[i]*.13,keyboard.y+.025,keyboard.z-.055);
  assert(wrist.distanceTo(target)<.075,`${name}: typing wrist misses keyboard (${wrist.distanceTo(target)}) ${wrist.toArray()}`);
  const travel=Math.max(...handFrames.map(f=>f[i].y))-Math.min(...handFrames.map(f=>f[i].y));
  assert(travel>.006,`${name}: ${wrists[i]} needs visible typing movement (${travel})`);
  assert((wrist.x-keyboard.x)*handSides[i]>0,'Typing hands remain on their own side of the keyboard');
  const elbow=point(name==='studio-man'?(i?'RightForeArm':'LeftForeArm'):(i?'LowerArmR':'LowerArmL'));
  assert((elbow.x-keyboard.x)*handSides[i]>.08,'Elbows must stay outside their own wrist lane');
  const thumb=model.getObjectByName(name==='studio-man'?(i?'RightHandThumb1':'LeftHandThumb1'):(i?'Thumb1R':'Thumb1L'));
  if(thumb){const p=rootNode.worldToLocal(thumb.getWorldPosition(new T.Vector3()));assert(Math.abs(p.y-wrist.y)<.012,'Typing palms must face the keyboard rather than stand sideways');assert((p.x-wrist.x)*handSides[i]<0,'Thumbs point inward without crossing wrists')}
 }
 const typingHits=[];model.traverse(node=>{if(!node.isMesh)return;const positions=node.geometry.getAttribute('position'),v=new T.Vector3();for(let i=0;i<positions.count;i++){node.getVertexPosition(i,v).applyMatrix4(node.matrixWorld);rootNode.worldToLocal(v);if(seatBounds.containsPoint(v)||baseBounds.some(b=>b.containsPoint(v)))typingHits.push(v.toArray())}});
 assert.equal(typingHits.length,0,`${name}: typing cannot push the body into its chair ${JSON.stringify(typingHits.slice(0,3))}`);
 for(const keyboard of [{x:0,y:.865,z:.698},{x:0,y:.865,z:.768},{x:0,y:.695,z:.328}]){
  for(let frame=0;frame<50;frame++){mixer.update(1/60);rig.apply(1/60,'sit',seatSupport('officeChair'),keyboard)}
  for(let i=0;i<wrists.length;i++){
   const wrist=point(wrists[i]),target=new T.Vector3(keyboard.x+handSides[i]*.105,keyboard.y+.035,keyboard.z-.045);
   assert(wrist.distanceTo(target)<.075,`${name}: meeting/lap laptop target is unreachable ${wrist.distanceTo(target)}`);
  }
 }
 for(const rotation of [0,Math.PI/2,Math.PI,-Math.PI/2]){rootNode.rotation.y=rotation;for(let frame=0;frame<15;frame++){mixer.update(1/60);rig.apply(1/60,'sit',seatSupport('officeChair'),keyboard);checkUpright()}for(const wrist of wrists)assert(point(wrist).toArray().every(Number.isFinite));for(const [, ,foot]of legs)assert(Number.isFinite(point(foot).y))}
 clips.get('sit').stop();clips.get('walk').reset().play()
 const gait=[];
 for(let frame=0;frame<120;frame++){mixer.update(1/60);rig.apply(1/60,'walk');const neck=point('Neck'),base=point(name==='studio-man'?'Spine':'Abdomen');assert(Math.abs(neck.z-base.z)<.04,'Walking keeps a small natural torso lean');for(const [hip,knee,foot]of legs)for(const bone of [hip,knee,foot])assert(point(bone).toArray().every(Number.isFinite));if(frame>15)gait.push(wrists.map((w,i)=>({hand:point(w).z-point(shoulders[i]).z,leg:point(legs[i][1]).z-point(legs[i][0]).z})))}
 for(let side=0;side<2;side++){
  const frames=gait.map(f=>f[side]),mean=key=>frames.reduce((sum,f)=>sum+f[key],0)/frames.length;
  const handMean=mean('hand'),legMean=mean('leg');
  assert(Math.max(...frames.map(f=>f.hand))-Math.min(...frames.map(f=>f.hand))>.15,`${name}: walking needs visible arm swing`);
  assert(frames.reduce((sum,f)=>sum+(f.hand-handMean)*(f.leg-legMean),0)<0,`${name}: each arm must swing opposite its same-side leg`);
 }
 clips.get('walk').stop();clips.get('idle').reset().play();mixer.update(1/60);rig.apply(1/60,'idle');assert(Math.abs(point('Neck').z-point(name==='studio-man'?'Spine':'Abdomen').z)<.012,'Returning from walking restores upright idle')
}
furniture.dispose();
console.log('Character rig checks passed: actual male/female skeletons at translated/rotated scene origins, upright poses, seat clearance, keyboard reach, separated elbows/wrists, palms down, subtle typing and four seated orientations.')
