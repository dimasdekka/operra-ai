/** Original rounded-lens field; follows the refraction approach described by kube.io. */
export function lensField(width:number,height:number,radius:number,bezel=16,index=1.5){
    const ratio=Math.min(1,384/Math.max(width,height)),w=Math.max(2,Math.round(width*ratio)),h=Math.max(2,Math.round(height*ratio));
    const pixels=new Uint8ClampedArray(w*h*4),r=Math.max(1,Math.min(radius,width/2,height/2)),edge=Math.min(bezel,r);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const px=(x+.5)/ratio-width/2,py=(y+.5)/ratio-height/2;
        const qx=Math.abs(px)-(width/2-r),qy=Math.abs(py)-(height/2-r),ox=Math.max(qx,0),oy=Math.max(qy,0),length=Math.hypot(ox,oy);
        const distance=r-length-Math.min(Math.max(qx,qy),0);
        let nx=0,ny=0,amount=0;
        if(distance>=0&&distance<edge){
            if(length>0){nx=ox/length*Math.sign(px);ny=oy/length*Math.sign(py)}
            else if(qx>qy)nx=Math.sign(px);else ny=Math.sign(py);
            const t=Math.max(.005,Math.min(.995,distance/edge));
            const profile=(u:number)=>Math.pow(Math.max(0,1-Math.pow(1-u,4)),.25);
            const slope=(profile(Math.min(1,t+.001))-profile(Math.max(0,t-.001)))/.002;
            const incident=Math.atan(slope),refracted=Math.asin(Math.sin(incident)/index);
            amount=Math.min(1,Math.tan(incident-refracted)*.72)*(1-t);
        }
        const i=(y*w+x)*4;pixels[i]=128-nx*amount*127;pixels[i+1]=128-ny*amount*127;pixels[i+2]=128;pixels[i+3]=255;
    }
    return {width:w,height:h,pixels};
}
