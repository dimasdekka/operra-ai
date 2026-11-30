import * as T from 'three';

export type TypingTarget={x:number;y:number;z:number};
type Arm={upper:T.Object3D;lower:T.Object3D;hand:T.Object3D;finger:T.Object3D;thumb?:T.Object3D;keys:T.Object3D[];a:number;b:number;side:number;swing:number};
/** Post-animation arm IK; both production skeletons reach the actual keyboard. */
export class TypingRig {
    private arms:Arm[]=[];
    private phase=0;
    private blend=0;
    private target:TypingTarget|null=null;
    constructor(model:T.Object3D,private point:(node:T.Object3D)=>T.Vector3,private aim:(node:T.Object3D,child:T.Object3D,direction:T.Vector3)=>void,private twist:(node:T.Object3D,axis:T.Vector3,angle:number)=>void){
        for(const [fallbackSide,prefix,suffix]of [[-1,'Left','L'],[1,'Right','R']]as const){
            const find=(...names:string[])=>names.map(n=>model.getObjectByName(n)).find(Boolean);
            const upper=find(prefix+'Arm',`UpperArm${suffix}`,`UpperArm.${suffix}`),lower=find(prefix+'ForeArm',`LowerArm${suffix}`,`LowerArm.${suffix}`),hand=find(prefix+'Hand',`Palm${suffix}`,`Palm.${suffix}`),finger=find(prefix+'HandIndex1',`MiddleHand${suffix}`,`MiddleHand.${suffix}`);
            if(!upper||!lower||!hand||!finger)continue;
            const side=Math.sign(point(upper).x)||fallbackSide;
            const keys=[prefix+'HandIndex1',prefix+'HandIndex2',prefix+'HandThumb1',`Fingers${suffix}`].map(n=>find(n)).filter((n):n is T.Object3D=>!!n);
            const thumb=find(prefix+'HandThumb1',`Thumb1${suffix}`,`Thumb1.${suffix}`);
            this.arms.push({upper,lower,hand,finger,thumb,keys,a:point(upper).distanceTo(point(lower)),b:point(lower).distanceTo(point(hand)),side,swing:0});
        }
    }
    recalibrate(factor:number){for(const arm of this.arms){arm.a*=factor;arm.b*=factor}}
    reset(){this.blend=0;this.target=null}
    /** Office idle/walk clips use relaxed shoulders and a restrained opposing arm swing. */
    relax(dt:number,walking:boolean,strides:{side:number;forward:number}[]=[]){
        this.reset();this.phase+=Math.max(0,dt)*(walking?6:1.2);
        for(const arm of this.arms){
            const stride=strides.find(s=>s.side===arm.side);
            const goal=walking?(stride?-T.MathUtils.clamp(stride.forward-.14,-.65,.65)*.9:Math.sin(this.phase+(arm.side>0?Math.PI:0))*.5):Math.sin(this.phase)*.008;
            arm.swing=T.MathUtils.damp(arm.swing,goal,16,Math.max(0,dt));
            this.aim(arm.upper,arm.lower,new T.Vector3(arm.side*.065,-1,arm.swing));
            this.aim(arm.lower,arm.hand,new T.Vector3(-arm.side*.025,-1,.12+arm.swing*.72));
            this.aim(arm.hand,arm.finger,new T.Vector3(0,-1,arm.swing*.3));
        }
    }
    apply(dt:number,target:TypingTarget|null,tapping=true){
        this.phase=(this.phase+Math.max(0,dt)*7)% (Math.PI*200);
        this.blend=T.MathUtils.damp(this.blend,target?1:0,10,Math.max(0,dt));
        if(target)this.target=target;
        if(!this.target||this.blend<.001)return;
        for(const arm of this.arms){
            const joints=[arm.upper,arm.lower,arm.hand,...arm.keys],rest=joints.map(n=>n.quaternion.clone());
            const tap=tapping?Math.sin(this.phase+(arm.side>0?Math.PI*.73:0)):0;
            const wrist=new T.Vector3(this.target.x+arm.side*.13,this.target.y+.025+tap*.004,this.target.z-.055);
            const shoulder=this.point(arm.upper),delta=wrist.clone().sub(shoulder),distance=T.MathUtils.clamp(delta.length(),Math.abs(arm.a-arm.b)+1e-6,arm.a+arm.b-1e-6),direction=delta.normalize();
            const along=(arm.a*arm.a-arm.b*arm.b+distance*distance)/(2*distance),bend=Math.sqrt(Math.max(0,arm.a*arm.a-along*along));
            const outward=new T.Vector3(arm.side*.9,-1,-.12);outward.addScaledVector(direction,-outward.dot(direction)).normalize();
            const elbow=shoulder.clone().addScaledVector(direction,along).addScaledVector(outward,bend);
            this.aim(arm.upper,arm.lower,elbow.sub(shoulder));
            this.aim(arm.lower,arm.hand,wrist.sub(this.point(arm.lower)));
            const forward=new T.Vector3(0,-.12,1).normalize();
            this.aim(arm.hand,arm.finger,forward);
            // Aiming one finger leaves wrist roll unconstrained. Keep palms down,
            // thumbs towards each other, instead of inheriting the sitting clip's twist.
            if(arm.thumb){
                const lateral=this.point(arm.thumb).sub(this.point(arm.hand));
                lateral.addScaledVector(forward,-lateral.dot(forward)).normalize();
                const inward=new T.Vector3(-arm.side,0,0);
                this.twist(arm.hand,forward,Math.atan2(forward.dot(lateral.clone().cross(inward)),lateral.dot(inward)));
            }
            if(tapping)arm.keys.forEach((finger,i)=>finger.quaternion.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.045*Math.sin(this.phase*1.35+i*.9+arm.side))));
            joints.forEach((joint,i)=>joint.quaternion.slerpQuaternions(rest[i],joint.quaternion.clone(),this.blend));
            arm.upper.updateWorldMatrix(true,true);
        }
    }
}
