import * as T from 'three'
import { seatSupport } from './seating'
import { TypingRig, type TypingTarget } from './TypingRig'

type Leg = { hip:T.Object3D; knee:T.Object3D; foot:T.Object3D; upper:number; lower:number; neutralFoot:T.Quaternion;neutralUpper:T.Quaternion;neutralLower:T.Quaternion }
/** Pose correction after animation sampling; map/collision coordinates stay unchanged. */
export class CharacterRig {
  private typing:TypingRig
  private legs:Leg[]=[]
  private spine:T.Object3D[]=[]
  private standingHip=.8
  private sitAmount=0
  private sole=.05
  readonly clothingClearance:number
  private rootRotation=new T.Quaternion()
  private head:T.Object3D|undefined
  private pelvis:T.Object3D|undefined
  constructor(private root:T.Group,private visual:T.Group,model:T.Object3D) {
    this.clothingClearance=model.getObjectByName('OfficeSkirtUpper') ? .07 : 0
    const find=(...names:string[])=>names.map(name=>model.getObjectByName(name)).find(Boolean)
    this.spine=['Spine','Spine1','Spine2','Abdomen','Torso','Neck','Head'].map(name=>find(name)).filter((n):n is T.Object3D=>!!n)
    this.head=find('Head')
    this.pelvis=find('Hips')
    root.updateMatrixWorld(true)
    root.getWorldQuaternion(this.rootRotation)
    for(const side of ['L','R']) {
      const prefix=side==='L'?'Left':'Right'
      const hip=find(prefix+'UpLeg','UpperLeg'+side),knee=find(prefix+'Leg','LowerLeg'+side),foot=find(prefix+'Foot','Foot'+side)
      if(hip&&knee&&foot)this.legs.push({hip,knee,foot,upper:this.point(hip).distanceTo(this.point(knee)),lower:this.point(knee).distanceTo(this.point(foot)),neutralFoot:new T.Quaternion(),neutralUpper:new T.Quaternion(),neutralLower:new T.Quaternion()})
    }
    // Idle animation already contains foot yaw and leg twist. Calibrate from the
    // skeleton's bind pose instead, then restore every sampled animation transform.
    const saved:{node:T.Object3D;p:T.Vector3;q:T.Quaternion;s:T.Vector3}[]=[],skeletons=new Set<T.Skeleton>();
    model.traverse(node=>{saved.push({node,p:node.position.clone(),q:node.quaternion.clone(),s:node.scale.clone()});if(node instanceof T.SkinnedMesh)skeletons.add(node.skeleton)});
    skeletons.forEach(s=>s.pose());root.updateMatrixWorld(true);
    for(const leg of this.legs){
      const toe=leg.foot.children.find(n=>/toe/i.test(n.name));
      const q=leg.foot.getWorldQuaternion(new T.Quaternion()).premultiply(this.rootRotation.clone().invert());
      const forward=toe?this.point(toe).sub(this.point(leg.foot)):new T.Vector3(0,1,0).applyQuaternion(q);
      const align=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-Math.atan2(forward.x,forward.z));
      leg.neutralFoot.copy(q).premultiply(align);
      leg.neutralUpper.copy(leg.hip.getWorldQuaternion(new T.Quaternion())).premultiply(this.rootRotation.clone().invert()).premultiply(align);
      leg.neutralLower.copy(leg.knee.getWorldQuaternion(new T.Quaternion())).premultiply(this.rootRotation.clone().invert()).premultiply(align);
    }
    for(const {node,p,q,s}of saved){node.position.copy(p);node.quaternion.copy(q);node.scale.copy(s)}root.updateMatrixWorld(true);
    const floor=new T.Box3().setFromObject(model,true).min.y
    this.sole=this.legs.length?Math.max(.025,Math.min(...this.legs.map(l=>this.point(l.foot).y))-floor):.05
    this.typing=new TypingRig(model,node=>this.point(node),(node,child,direction)=>this.aim(node,child,direction),(node,axis,angle)=>{
      const rotation=node.getWorldQuaternion(new T.Quaternion()).premultiply(this.rootRotation.clone().invert());
      rotation.premultiply(new T.Quaternion().setFromAxisAngle(axis,angle));this.orient(node,rotation);
    })
  }
  private point(node:T.Object3D) { return this.root.worldToLocal(node.getWorldPosition(new T.Vector3())) }
  private orient(node:T.Object3D,rotation:T.Quaternion) {
    const parent=node.parent?.getWorldQuaternion(new T.Quaternion()).invert()??new T.Quaternion()
    node.quaternion.copy(parent.multiply(this.rootRotation).multiply(rotation))
    node.updateWorldMatrix(true,true)
  }
  private aim(node:T.Object3D,child:T.Object3D,direction:T.Vector3) {
    const from=this.point(child).sub(this.point(node)).normalize()
    if(!from.lengthSq()||!direction.lengthSq())return
    const q=node.getWorldQuaternion(new T.Quaternion()).premultiply(this.rootRotation.clone().invert())
    q.premultiply(new T.Quaternion().setFromUnitVectors(from,direction.clone().normalize()))
    this.orient(node,q)
  }
  /** Two-bone IK in the sagittal plane, with the knee bending forward. */
  private legIK(leg:Leg,target:T.Vector3) {
    this.orient(leg.hip,leg.neutralUpper);
    this.orient(leg.knee,leg.neutralLower);
    const hip=this.point(leg.hip)
    const upper=leg.upper,lower=leg.lower
    const delta=target.clone().sub(hip),distance=T.MathUtils.clamp(delta.length(),Math.abs(upper-lower)+.0000001,upper+lower-.0000001)
    const direction=delta.normalize(),along=(upper*upper-lower*lower+distance*distance)/(2*distance)
    const bend=Math.sqrt(Math.max(0,upper*upper-along*along))
    const forward=new T.Vector3(0,direction.z,-direction.y).normalize()
    const joint=hip.clone().addScaledVector(direction,along).addScaledVector(forward,bend)
    this.aim(leg.hip,leg.knee,joint.sub(hip))
    if(leg.foot.parent===leg.knee)this.aim(leg.knee,leg.foot,target.clone().sub(this.point(leg.knee)))
    else {
      // The female rig has independent IK foot bones rather than shin children.
      const q=leg.knee.getWorldQuaternion(new T.Quaternion()).premultiply(this.rootRotation.clone().invert())
      const from=new T.Vector3(0,1,0).applyQuaternion(q)
      q.premultiply(new T.Quaternion().setFromUnitVectors(from,target.clone().sub(this.point(leg.knee)).normalize()))
      this.orient(leg.knee,q)
      const world=this.root.localToWorld(target.clone())
      leg.foot.position.copy(leg.foot.parent?leg.foot.parent.worldToLocal(world):world)
      leg.foot.updateWorldMatrix(true,true)
    }
    this.orient(leg.foot,leg.neutralFoot)
  }
  recalibrate(factor:number) { this.sole*=factor;this.standingHip*=factor;for(const leg of this.legs){leg.upper*=factor;leg.lower*=factor}this.typing.recalibrate(factor) }
  apply(dt:number,state:'idle'|'walk'|'sit',surface=seatSupport('chair'),typing:TypingTarget|null=null) {
    this.visual.position.set(0,0,0)
    this.root.updateMatrixWorld(true)
    this.root.getWorldQuaternion(this.rootRotation)
    if(this.pelvis&&state!=='walk'){
      const rotation=this.pelvis.getWorldQuaternion(new T.Quaternion()).premultiply(this.rootRotation.clone().invert());
      const pitch=new T.Euler().setFromQuaternion(rotation,'YXZ').x;
      this.orient(this.pelvis,new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),pitch));
    }
    const upright=new T.Vector3(0,1,state==='walk'?.035:0)
    // Both office skeletons use +Y along the spine. A one-axis aim preserves
    // the source clip's axial twist, leaving shoulders and the face misaligned.
    const torsoRotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),upright.clone().normalize());
    for(let i=0;i<this.spine.length-1;i++)this.orient(this.spine[i],torsoRotation);
    if(this.head)this.orient(this.head,new T.Quaternion());
    if(state==='idle') {
      this.sitAmount=0
      for(const leg of this.legs){this.aim(leg.hip,leg.knee,new T.Vector3(0,-1,0));const h=this.point(leg.hip),k=this.point(leg.knee);this.legIK(leg,new T.Vector3(h.x,k.y-leg.lower,h.z));}
      if(this.legs.length)this.visual.position.y=this.sole-Math.min(...this.legs.map(l=>this.point(l.foot).y))
      this.root.updateMatrixWorld(true)
      if(this.legs.length)this.standingHip=this.legs.reduce((sum,l)=>sum+this.point(l.hip).y,0)/this.legs.length
    } else if(state==='sit'&&this.legs.length) {
      this.sitAmount=Math.min(1,this.sitAmount+Math.max(0,dt)/.18)
      const center=this.legs.reduce((sum,l)=>sum.add(this.point(l.hip)),new T.Vector3()).multiplyScalar(1/this.legs.length)
      const hipHeight=T.MathUtils.lerp(this.standingHip,surface.surface+surface.pelvisClearance+this.clothingClearance,this.sitAmount)
      const approach=typing?T.MathUtils.clamp(typing.z-.54,0,.15):0
      this.visual.position.set(-center.x,hipHeight-center.y,(surface.pelvisDepth+(this.clothingClearance ? .06 : 0)+approach)*this.sitAmount-center.z)
      this.root.updateMatrixWorld(true)
      for(const leg of this.legs){const p=this.point(leg.hip);this.legIK(leg,new T.Vector3(p.x,this.sole,T.MathUtils.lerp(.02,surface.ankleDepth,this.sitAmount)))}
    } else this.sitAmount=0
    if(state==='sit')this.typing.apply(dt,typing??{x:0,y:surface.surface+.18,z:.32},!!typing);
    else this.typing.relax(dt,state==='walk',this.legs.map(leg=>{
      const hip=this.point(leg.hip),knee=this.point(leg.knee);
      return {side:Math.sign(hip.x),forward:(knee.z-hip.z)/leg.upper};
    }))
    this.root.updateMatrixWorld(true)
    this.root.userData.headHeight=(this.head?this.point(this.head).y:1.45)+.28
  }
}
