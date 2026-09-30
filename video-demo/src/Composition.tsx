import {AbsoluteFill, Audio, Easing, Img, Loop, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {TransitionSeries,linearTiming} from '@remotion/transitions';
import {fade} from '@remotion/transitions/fade';
import {loadFont} from '@remotion/fonts';
import timeline from './timeline.json';
import {Subtitles} from './components/Subtitles';
import {realShots, type Shot} from './realShots';
import {motionClips} from './motionPlan';
loadFont({family:'Geist',url:staticFile('fonts/Geist-Regular.woff2'),weight:'400'});
export type Segment=(typeof timeline)[number];
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
const smooth={...clamp,easing:Easing.bezier(.22,1,.36,1)};
const W=1600,H=900;

// Only hide the development badge and the final pixels of the next section.
// The landing chat input starts at x=416 and must remain completely unobstructed.
const LandingFooterCleanup=()=> <>
 <div style={{position:'absolute',left:12,bottom:12,width:56,height:56,borderRadius:'50%',background:'#fff',pointerEvents:'none'}}/>
 <div style={{position:'absolute',left:0,right:0,bottom:0,height:8,background:'#fff',pointerEvents:'none'}}/>
</>;

const ActualCapture=({shot,frame,duration}:{shot:Shot;frame:number;duration:number})=>{
 const progress=interpolate(frame,[0,duration],[0,1],smooth);
 const imageWidth=shot.nativeHeight/shot.nativeWidth<.58?Math.min(W,H*shot.nativeWidth/shot.nativeHeight):W;
 const baseHeight=imageWidth*shot.nativeHeight/shot.nativeWidth;
 const targetY=shot.y+(shot.endY-shot.y)*progress;
 const imageY=Math.min(Math.max(0,baseHeight-H),targetY);
 const fixedSidebar=/^(overview|knowledge|settings|members|care-inbox|collect-|sales-)/.test(shot.file)&&baseHeight>H;
 const sidebarFile=shot.file.startsWith('collect-')?'collect-invoice-screen':shot.file;
 return <><Img src={staticFile(`real-ui/${shot.file}.jpg`)} style={{position:'absolute',width:imageWidth,maxWidth:'none',left:(W-imageWidth)/2,top:-imageY}}/>{fixedSidebar&&<div style={{position:'absolute',left:0,top:0,width:240*imageWidth/shot.nativeWidth,height:H,overflow:'hidden'}}><Img src={staticFile(`real-ui/${sidebarFile}.jpg`)} style={{position:'absolute',width:imageWidth,maxWidth:'none',left:0,top:0}}/></div>}{shot.file==='landing-motion'&&<LandingFooterCleanup/>}</>;
};

const ScreenMotion=({s}:{s:Segment})=>{
 const f=useCurrentFrame();
 const shots=realShots[s.id];
 if(!shots?.length) throw Error(`Missing original UI: ${s.id}`);
 const motion=motionClips[s.id];
 const shotDuration=s.duration/shots.length;
 return <AbsoluteFill style={{overflow:'hidden',background:'#f1f0eb'}}>
  {shots.map((shot,i)=>{
   const start=i*shotDuration;
   // Incoming capture fades over the preceding capture, never over an empty frame.
   const opacity=i===0?1:interpolate(f,[start-12,start+12],[0,1],smooth);
   return <AbsoluteFill key={`${shot.file}-${i}`} style={{opacity}}>
    <ActualCapture shot={shot} frame={Math.max(0,f-start)} duration={shotDuration}/>
   </AbsoluteFill>;
  })}
  {motion&&<AbsoluteFill>
   <AbsoluteFill style={{opacity:interpolate(f,[motion.from,motion.from+16],[0,1],smooth)}}>
    <Img src={staticFile(`motion/${motion.name}-last.jpg`)} style={{width:W,height:H,objectFit:'contain',position:'absolute',left:0,top:0}}/>
   </AbsoluteFill>
   <Sequence from={motion.from} durationInFrames={motion.frames} layout="none">
    <OffthreadVideo muted src={staticFile(`motion/${motion.name}.mp4`)} style={{width:W,height:H,objectFit:'contain',position:'absolute',left:0,top:0}}/>
   </Sequence>
  </AbsoluteFill>}
  {(s.id==='01'||s.id==='02'||s.id==='32')&&<AbsoluteFill><Loop durationInFrames={376} layout="none"><OffthreadVideo muted src={staticFile('motion/landing-loop.mp4')} style={{width:W,height:H,objectFit:'contain',position:'absolute',left:0,top:0}}/></Loop><LandingFooterCleanup/></AbsoluteFill>}
  {/* Captured browser scrollbar only: preserve content, scrolling and window size. */}
  <div data-scrollbar-cleanup style={{position:'absolute',right:0,top:0,bottom:0,width:12,background:'#f1f0eb',pointerEvents:'none'}}/>
 </AbsoluteFill>;
};

export const DemoScene=({segment:s,withAudio=true}:{segment:Segment;withAudio?:boolean})=>{
 const f=useCurrentFrame();
 return <AbsoluteFill style={{fontFamily:'Geist, sans-serif',background:'radial-gradient(ellipse at 18% 12%,#dae4d3 0%,#b4c3ad 38%,#778a75 100%)'}}>
  {withAudio&&<Sequence from={11}><Audio src={staticFile(`voice/${s.id}.wav`)} playbackRate={s.rate}/></Sequence>}
  <div style={{position:'absolute',left:40,top:26,right:40,display:'flex',justifyContent:'space-between',alignItems:'center',color:'#1b291c',translate:`0px ${interpolate(f,[0,28],[12,0],smooth)}px`}}>
   <div style={{fontSize:31,letterSpacing:-.7}}>{s.title}</div>
   <div style={{fontSize:17,padding:'10px 18px',border:'1px solid #34483330',borderRadius:30,background:'#f6f7ef75'}}>{s.chapter}</div>
  </div>
  <div style={{position:'absolute',left:160,top:76,width:W,height:948,borderRadius:17,overflow:'hidden',boxShadow:'0 32px 68px #101c1370,0 12px 24px #101c1355,0 0 0 1px #ffffffb0',border:'2px solid #344438',background:'#fff'}}>
   <div style={{height:48,background:'linear-gradient(#f6f6f3,#e5e7e1)',borderBottom:'1px solid #cdd1c8',display:'flex',alignItems:'center',padding:'0 20px',position:'relative'}}>
    <div style={{display:'flex',gap:9}}>{['#ff5f57','#febc2e','#28c840'].map(color=><div key={color} style={{width:13,height:13,borderRadius:'50%',background:color,border:'1px solid #00000012'}}/>)}</div>
    <div style={{position:'absolute',left:'36%',right:'36%',height:29,background:'#fff9',borderRadius:7,border:'1px solid #bdc4b640',display:'flex',justifyContent:'center',alignItems:'center',gap:8,fontSize:14,color:'#4d594b'}}><span style={{fontSize:12}}>◈</span>Operra · {s.chapter}</div>
    <div style={{marginLeft:'auto',fontSize:13,color:'#75816f'}}>OPERRA AI</div>
   </div>
   <div style={{height:H,position:'relative',overflow:'hidden'}}><ScreenMotion s={s}/></div>
  </div>
  <Subtitles captions={s.captions}/>
 </AbsoluteFill>;
};

export const OperraDemo=()=> <AbsoluteFill>
 <Audio src={staticFile('ambient.wav')} volume={.28}/>
 {timeline.map(s=><Sequence key={`voice-${s.id}`} from={s.from+11} durationInFrames={s.duration-11} layout="none"><Audio src={staticFile(`voice/${s.id}.wav`)} playbackRate={s.rate}/></Sequence>)}
 <TransitionSeries>{timeline.flatMap((s,i)=>[
  <TransitionSeries.Sequence key={`scene-${s.id}`} durationInFrames={s.duration+(i===timeline.length-1?0:18)}><DemoScene segment={s} withAudio={false}/></TransitionSeries.Sequence>,
  ...(i===timeline.length-1?[]:[<TransitionSeries.Transition key={`cut-${s.id}`} presentation={fade()} timing={linearTiming({durationInFrames:18})}/>]),
 ])}</TransitionSeries>
</AbsoluteFill>;
