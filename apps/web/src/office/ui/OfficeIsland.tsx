import { useEffect, useRef, useState } from 'react';
import LiveIsland from './vendor/react-live-island';
import { useOffice } from '../store';
import { areaAt } from '../world/map';
import { toggleMic, toggleCam, startScreenShare, stopScreenShare } from '../session';
import { isRecording, stopRecording } from '../recorder';
import { ChevronDown, Mic, MicOff, Video, VideoOff, Monitor, X, MessageCircle } from './common/icons';
import { islandStatus } from './islandStatus';

export function OfficeIsland(){
    const office=useOffice(),me=office.me,ref=useRef<HTMLDivElement>(null),triggerRef=useRef<HTMLButtonElement>(null);
    const [expanded,setExpanded]=useState(false);
    const visible=!!me&&!office.settingsOpen&&!office.inviteOpen&&!office.aiOpen&&!office.meetingViewOpen&&!office.build.open&&!['chat','calendar','docs'].includes(office.sidebar);
    const close=()=>{ref.current?.querySelector<HTMLElement>('.live-island-overlay')?.click();requestAnimationFrame(()=>triggerRef.current?.focus({preventScroll:true}))};
    useEffect(()=>{if(!visible)setExpanded(false)},[visible]);
    useEffect(()=>{
        if(expanded)requestAnimationFrame(()=>ref.current?.querySelector<HTMLButtonElement>('.island-collapse')?.focus({preventScroll:true}));
        else requestAnimationFrame(()=>{if(ref.current?.contains(document.activeElement))triggerRef.current?.focus({preventScroll:true})});
    },[expanded]);
    if(!me||!visible)return null;
    const status=islandStatus({connected:office.connected,sharing:!!office.screenStream,recording:isRecording(),room:areaAt(me.x,me.y),nearby:office.nearby.size});
    const people=[me.id,...office.nearby].map(id=>office.players.get(id)).filter(Boolean);
    return <div ref={ref} className="office-island-host" onKeyDown={e=>{if(e.key==='Escape'&&expanded){e.stopPropagation();close()}}}>
        <LiveIsland wrapperClassName="operra-island" className="operra-island-surface" top={14}
            smallWidth="min(254px,calc(100vw - 100px))" smallHeight={46}
            largeWidth="min(320px,calc(100vw - 100px))" largeHeight={176} largeRadius={26}
            onChange={setExpanded}>
            {small=>small?<button ref={triggerRef} type="button" className="island-trigger" aria-expanded={false} aria-controls="office-island-details">
                <span className={`island-indicator is-${status.kind}`} aria-hidden="true"/>
                <span className="island-title">{status.title}</span><ChevronDown size={14}/>
            </button>:<section id="office-island-details" className="island-details" aria-label="Office activity" onClick={e=>e.stopPropagation()}>
                <header><div><span className="island-eyebrow">LIVE ACTIVITY</span><h2>{status.title}</h2></div><button type="button" className="island-collapse" aria-label="Collapse activity" onClick={close}><X size={17}/></button></header>
                <p>{status.detail}</p>
                <div className="island-people"><span>{people.length} {people.length===1?'person':'people'}</span><span>{people.slice(0,3).map(p=>p!.name).join(', ')}{people.length>3?'…':''}</span></div>
                <div className="island-actions">
                    <button type="button" aria-label={me.mic?'Mute microphone':'Unmute microphone'} title={me.mic?'Mute microphone':'Unmute microphone'} aria-pressed={me.mic} onClick={()=>void toggleMic()}>{me.mic?<Mic size={17}/>:<MicOff size={17}/>}<span>Mic</span></button>
                    <button type="button" aria-label={me.cam?'Turn camera off':'Turn camera on'} title={me.cam?'Turn camera off':'Turn camera on'} aria-pressed={me.cam} onClick={()=>void toggleCam()}>{me.cam?<Video size={17}/>:<VideoOff size={17}/>}<span>Camera</span></button>
                    <button type="button" aria-label={office.screenStream?'Stop sharing':'Share screen'} title={office.screenStream?'Stop sharing':'Share screen'} className={office.screenStream?'is-sharing':''} onClick={()=>office.screenStream?stopScreenShare():void startScreenShare()}><Monitor size={18}/></button>
                    <button type="button" aria-label="Open conversation" title="Open conversation" onClick={()=>{if(office.inMeeting)office.meetingMinimized=false;else office.stageView='grid';office.emit()}}><MessageCircle size={18}/></button>
                    {isRecording()&&<button type="button" aria-label="Stop recording" title="Stop recording" onClick={()=>stopRecording()}><span className="island-record-stop"/></button>}
                </div>
            </section>}
        </LiveIsland>
        <span className="sr-only" role="status" aria-atomic="true">{status.title}</span>
    </div>;
}
