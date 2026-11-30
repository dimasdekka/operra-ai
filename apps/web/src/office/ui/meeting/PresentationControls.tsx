import { useOffice } from '../../store';
import { areaAt } from '../../world/map';
import { isMeeting, roomKey } from '../../scene/deviceLayout';
import { startScreenShare, stopScreenShare } from '../../session';
import { Dropdown } from '../common/Dropdown';

export function PresentationControls(){
    const office=useOffice(),me=office.me,room=me?areaAt(me.x,me.y):null;
    if(!me||!room||!isMeeting(room)||office.build.open||office.meetingViewOpen||['chat','calendar','docs'].includes(office.sidebar))return null;
    const key=roomKey(room),presenters=[...office.players.values()].filter(p=>{
        const area=areaAt(p.x,p.y);return p.screen&&area&&roomKey(area)===key;
    }).sort((a,b)=>a.name.localeCompare(b.name));
    const selected=office.presentationSources[key]??'';
    return <section className="meeting-device-controls" aria-label="Presentasi ruangan">
        <div className="meeting-device-heading"><strong>Presentasi</strong><span>{presenters.length?'Tampil di layar ruangan':'Siap untuk berbagi ide'}</span></div>
        <Dropdown label="Layar presentasi" value={presenters.some(p=>p.id===selected)?selected:''}
            options={[{value:'',label:'Otomatis'},...presenters.map(p=>({value:p.id,label:p.name}))]}
            onChange={value=>{office.presentationSources[key]=value;office.emit()}}/>
        <button className="btn btn-primary" onClick={()=>{if(office.screenStream)stopScreenShare();else void startScreenShare()}}>{office.screenStream?'Stop sharing':'Present screen'}</button>
    </section>;
}
