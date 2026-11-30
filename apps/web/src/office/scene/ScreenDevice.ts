import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { worldPoint } from './coordinates';
import type { DevicePlacement } from './deviceLayout';

type Feed={video:HTMLVideoElement;texture:T.VideoTexture;users:number};
/** One decoder/texture per capture, shared across monitors and presentation screens. */
export class ScreenFeeds {
    private feeds=new Map<MediaStream,Feed>();
    acquire(stream:MediaStream) {
        const existing=this.feeds.get(stream);if(existing){existing.users++;return existing}
        const video=document.createElement('video');video.muted=true;video.playsInline=true;video.autoplay=true;video.srcObject=stream;
        const texture=new T.VideoTexture(video);texture.colorSpace=T.SRGBColorSpace;texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;
        const feed={video,texture,users:1};this.feeds.set(stream,feed);void video.play().catch(()=>{});return feed;
    }
    release(stream:MediaStream) {
        const feed=this.feeds.get(stream);if(!feed||--feed.users>0)return;
        feed.video.pause();feed.video.srcObject=null;feed.texture.dispose();this.feeds.delete(stream);
    }
}
const sharedFeeds=new ScreenFeeds();
export type DeviceKind='monitor'|'laptop'|'projector';
export class ScreenDevice {
    readonly root=new T.Group();
    private geometries:T.BufferGeometry[]=[];
    private materials:T.Material[]=[];
    private display:T.MeshBasicMaterial;
    private plane:T.Mesh;
    private idle=new T.Group();
    private stream:MediaStream|null=null;
    private feed:Feed|null=null;
    private aspect:number;
    constructor(readonly kind:DeviceKind,private feeds=sharedFeeds,width=3.2) {
        this.root.name=`office-${kind}`;
        const shell=new T.MeshStandardMaterial({color:kind==='projector'?'#e2e6df':'#4d5b5b',metalness:.35,roughness:.42});this.materials.push(shell);
        const box=(w:number,h:number,d:number,x:number,y:number,z:number,mat=shell)=>{
            const geo=new RoundedBoxGeometry(w,h,d,1,Math.min(.015,w/4,h/4,d/4));this.geometries.push(geo);
            const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.castShadow=true;this.root.add(mesh);return mesh;
        };
        let w:number,h:number,y:number,z:number,tilt=0;
        if(kind==='laptop') {
            box(.43,.018,.29,0,.013,.025);
            const keyboard=new T.MeshStandardMaterial({color:'#9aa8a6',roughness:.65});this.materials.push(keyboard);
            for(let row=0;row<4;row++)box(.32,.003,.018,0,.024,-.06+row*.028,keyboard);
            box(.12,.003,.06,0,.024,.105,keyboard);
            tilt=-.13;w=.392;h=w*9/16;y=.142;z=-.126;
            const lid=box(.43,.255,.018,0,y,z-.012);lid.rotation.x=tilt;
        } else if(kind==='monitor') {
            box(.32,.025,.24,0,.015,-.12);box(.055,.22,.055,0,.13,-.14);
            box(.74,.445,.045,0,.43,-.15);w=.68;h=w*9/16;y=.43;z=-.125;
            const keyboard=new T.MeshStandardMaterial({color:'#aeb9b5',roughness:.65});this.materials.push(keyboard);
            box(.49,.018,.16,-.055,.015,.33,keyboard);box(.065,.025,.10,.30,.02,.33,keyboard);
            for(let row=0;row<4;row++)box(.43,.002,.009,-.055,.025,.28+row*.024,shell);
            box(.18,.34,.32,.63,.17,-.12);
            box(.13,.012,.006,.63,.29,.044,keyboard);
        } else {
            w=width-.10;h=w*9/16;y=0;z=.026;
            box(width,h+.14,.045,0,0,0);box(width+.08,.075,.11,0,h/2+.09,0);
            const rail=new T.MeshStandardMaterial({color:'#667572',roughness:.45});this.materials.push(rail);
            box(width+.05,.035,.055,0,-h/2-.08,.015,rail);
        }
        this.aspect=w/h;
        this.display=new T.MeshBasicMaterial({color:kind==='projector'?'#e9eee8':'#1d3d4c',toneMapped:false});this.materials.push(this.display);
        const geometry=new T.PlaneGeometry(w,h);this.geometries.push(geometry);
        this.plane=new T.Mesh(geometry,this.display);this.plane.position.set(0,y,z);this.plane.rotation.x=tilt;this.root.add(this.plane);
        this.idle.position.copy(this.plane.position);this.idle.rotation.copy(this.plane.rotation);this.idle.position.z+=.001;
        const panel=new T.MeshBasicMaterial({color:'#91b5bc',transparent:true,opacity:.7});this.materials.push(panel);
        const idleGeo=new T.PlaneGeometry(w*.55,h*.47);this.geometries.push(idleGeo);
        const window=new T.Mesh(idleGeo,panel);window.position.set(-w*.08,h*.05,.001);this.idle.add(window);
        const barGeo=new T.PlaneGeometry(w*.88,h*.035);this.geometries.push(barGeo);
        const bar=new T.Mesh(barGeo,panel);bar.position.set(0,-h*.43,.001);this.idle.add(bar);this.root.add(this.idle);
        this.plane.onBeforeRender=()=>{
            const video=this.feed?.video;if(!video?.videoWidth||!video.videoHeight){this.plane.scale.set(1,1,1);return}
            const ratio=video.videoWidth/video.videoHeight;
            this.plane.scale.set(Math.min(1,ratio/this.aspect),Math.min(1,this.aspect/ratio),1);
        };
        // Keep the live plane separate and batch the immutable casing/keyboard.
        this.root.updateMatrixWorld(true);
        for(const material of [shell,...this.materials.filter(m=>m instanceof T.MeshStandardMaterial&&m!==shell)]){
            const meshes=this.root.children.filter(n=>n instanceof T.Mesh&&n.material===material) as T.Mesh[];
            if(meshes.length<2)continue;
            const parts=meshes.map(m=>m.geometry.clone().applyMatrix4(m.matrix));
            const merged=mergeGeometries(parts,false);parts.forEach(g=>g.dispose());if(!merged)continue;
            this.geometries.push(merged);meshes.forEach(m=>m.removeFromParent());
            const mesh=new T.Mesh(merged,material);mesh.castShadow=true;this.root.add(mesh);
        }
    }
    placeAt(target:DevicePlacement,scale=1) {
        const p=worldPoint(target.x,target.y);this.root.position.set(p.x,target.height,p.z);this.root.rotation.y=target.rotation;this.root.scale.setScalar(scale);
    }
    setStream(stream:MediaStream|null) {
        if(this.stream===stream)return;
        if(this.stream)this.feeds.release(this.stream);this.stream=stream;this.feed=stream?this.feeds.acquire(stream):null;
        this.display.map=this.feed?.texture??null;this.display.color.set(stream?'#ffffff':this.kind==='projector'?'#e9eee8':'#1d3d4c');this.display.needsUpdate=true;
        this.idle.visible=!stream;this.plane.scale.set(1,1,1);
    }
    dispose() {
        this.setStream(null);this.root.removeFromParent();this.geometries.forEach(g=>g.dispose());this.materials.forEach(m=>m.dispose());
    }
}
