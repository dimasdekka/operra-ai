"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import { CanvasTexture, SRGBColorSpace, type Mesh } from "three";

const names = ["CARE"];
const starts: [number,number,number][] = [[0,0,0]];
function Ball({index,paused}:{index:number;paused:boolean}) {
  const mesh=useRef<Mesh>(null);
  const texture=useMemo(()=>{
    const canvas=document.createElement("canvas");canvas.width=2048;canvas.height=1024;
    const ctx=canvas.getContext("2d")!;ctx.fillStyle=index===0?"#b92c21":"#555656";ctx.fillRect(0,0,2048,1024);
    ctx.strokeStyle=index===0?"#86251e":"#343636";ctx.lineWidth=2;
    const r=24;
    for(let row=-1;row<31;row++)for(let col=-1;col<53;col++){
      const x=col*r*1.73+(row%2)*r*.865,y=row*r*1.5;ctx.beginPath();
      for(let k=0;k<6;k++){const a=Math.PI/3*k+Math.PI/6;const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;k?ctx.lineTo(px,py):ctx.moveTo(px,py);}ctx.closePath();ctx.stroke();
    }
    ctx.font="700 160px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#e2dfd9";ctx.fillText(names[index],1024,512);
    const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;map.anisotropy=8;return map;
  },[index]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  useFrame((state,delta)=>{if(!mesh.current||paused)return;const t=state.clock.elapsedTime;mesh.current.position.y=starts[index][1]+Math.sin(t*.45+index*1.8)*.08;mesh.current.rotation.y+=Math.min(delta,.04)*(.09+index*.016);mesh.current.rotation.z=Math.sin(t*.22+index)*.12;});
  return <mesh ref={mesh} position={starts[index]} rotation={[.12,-Math.PI/2+index*.36,.1]}><sphereGeometry args={[.87,80,64]}/><meshPhysicalMaterial map={texture} roughness={.36} metalness={.38} clearcoat={.65} clearcoatRoughness={.3}/></mesh>;
}
export default function SculptureCanvas(){
  const root=useRef<HTMLDivElement>(null);const [paused,setPaused]=useState(true);
  useEffect(()=>{const media=matchMedia("(prefers-reduced-motion: reduce)");let visible=true;const update=()=>setPaused(media.matches||!visible||document.hidden);const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update();});if(root.current)observer.observe(root.current);media.addEventListener("change",update);document.addEventListener("visibilitychange",update);update();return()=>{observer.disconnect();media.removeEventListener("change",update);document.removeEventListener("visibilitychange",update);};},[]);
  return <div ref={root} style={{width:"100%",height:"100%"}}><Canvas dpr={[1,1.75]} frameloop={paused?"demand":"always"} camera={{position:[0,0,9.5],fov:40}} gl={{alpha:true,antialias:true}}><ambientLight intensity={1.1}/><directionalLight position={[5,6,5]} intensity={2.3}/><pointLight position={[0,0,3]} color="#ff2512" intensity={12}/><Environment resolution={128}><Lightformer position={[4,5,3]} rotation={[0,-Math.PI/4,0]} scale={[3,7,1]} intensity={2}/><Lightformer position={[-4,0,2]} scale={[3,5,1]} intensity={.7}/></Environment>{names.map((name,index)=><Ball key={name} index={index} paused={paused}/>)}</Canvas></div>;
}
