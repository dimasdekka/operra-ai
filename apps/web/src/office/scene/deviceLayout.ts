import { areas, areaAt, objects, objectOrigin, FOOTPRINT, SEATS, type Area, type Obj } from '../world/map';
import { edgeAt } from '../world/walls';
import { seatSupport } from './seating';
import { fitFootprint } from './architecture';
import { tableDimensions } from './tableDimensions';

export const roomKey = (room: Area) => `${room.x}:${room.y}:${room.w}:${room.h}`;
export const isMeeting = (room: Area | null) => !!room && (room.meeting || room.kind === 'meeting');
const workObjects = new Set<Obj>(['workDesk','desk','deskMonitor','furnishedDesk','standingDesk','dualMonitorDesk','reception','compactReception']);
const meetingObjects = new Set<Obj>(['huddleTable','conferenceTable','glassMeetingTable','meetingRound','roundSmall','roundTable','cafeTable','table','desk','workDesk']);
export type DevicePlacement = { x: number; y: number; height: number; rotation: number };
export type TableTarget = DevicePlacement & { id: string; object: Obj; w: number; h: number; room: Area | null; meeting: boolean };
const vectors = { up:[0,-1], down:[0,1], left:[-1,0], right:[1,0], any:[0,0] };
export function collectDeviceTables(): TableTarget[] {
    const result: TableTarget[] = [];
    for(let y=0;y<objects.length;y++) for(let x=0;x<objects[y].length;x++) {
        const object=objects[y][x]; if(!object) continue;
        const origin=objectOrigin(x,y); if(!origin || origin[0]!==x || origin[1]!==y) continue;
        const room=areaAt(x,y), meeting=isMeeting(room);
        if(!(meeting?meetingObjects:workObjects).has(object)) continue;
        const [w,h]=FOOTPRINT[object]??[1,1];
        const surface=tableDimensions(object,w,h);
        const fit=fitFootprint(x,y,w,h,{minX:-surface.width/2,maxX:surface.width/2,minZ:-surface.depth/2,maxZ:surface.depth/2},false,true,true);
        const target: TableTarget={id:`table:${x}:${y}`,object,w:surface.width*fit.scaleX,h:surface.depth*fit.scaleZ,x:x+(w-1)/2+fit.offsetX,y:y+(h-1)/2+fit.offsetZ,room,meeting,height:surface.top,rotation:0};
        // Find the actual neighbouring chair, including east/west facing setups.
        let nearest=Infinity,seatX=target.x,seatY=target.y;
        for(let sy=Math.max(0,y-2);sy<=y+h+1;sy++) for(let sx=Math.max(0,x-2);sx<=x+w+1;sx++) {
            const seat=SEATS[objects[sy]?.[sx] as Obj];if(!seat)continue;
            const [dx,dy]=vectors[seat.dir],vx=target.x-sx,vy=target.y-sy,dist=Math.hypot(vx,vy);
            if(vx*dx+vy*dy>.3&&dist<nearest) { nearest=dist;target.rotation=Math.atan2(-dx,-dy);seatX=sx;seatY=sy; }
        }
        if(object==='reception'&&nearest<3){
            const horizontal=Math.abs(Math.cos(target.rotation))>.5;
            if(horizontal){target.x=seatX;target.y+=Math.sign(Math.cos(target.rotation))*(h-1)/2}
            else{target.y=seatY;target.x+=Math.sign(Math.sin(target.rotation))*(w-1)/2}
        }
        result.push(target);
    }
    return result;
}
export function tableForSeat(player: {x:number;y:number;dir:keyof typeof vectors}, tables: TableTarget[], meeting: boolean) {
    const room=areaAt(player.x,player.y), seat=SEATS[objects[player.y]?.[player.x] as Obj];
    if(!seat)return undefined;
    const [dx,dy]=vectors[seat.dir==='any'?player.dir:seat.dir];
    return tables.filter(t=>t.meeting===meeting && (t.room&&room?roomKey(t.room)===roomKey(room):t.room===room) &&
        Math.hypot(t.x-player.x,t.y-player.y)<3 && (t.x-player.x)*dx+(t.y-player.y)*dy>.25)
        .sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y))[0];
}
export function meetingLaptopPlacement(player:{x:number;y:number;dir:keyof typeof vectors},tables:TableTarget[]):DevicePlacement|null {
    if(!isMeeting(areaAt(player.x,player.y)))return null;
    const object=objects[player.y]?.[player.x],seat=object?SEATS[object]:null;if(!seat)return null;
    const table=tableForSeat(player,tables,true),[dx,dy]=vectors[seat.dir==='any'?player.dir:seat.dir];
    if(!table)return {x:player.x+dx*.31,y:player.y+dy*.31,height:seatSupport(object!).surface+.22,rotation:Math.atan2(-dx,-dy)};
    // Laptop footprints remain entirely on the tabletop, with space for adjacent attendees.
    const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
    const round=/round|meetingRound/i.test(table.object),marginX=round?.25:Math.abs(dx)>.5?.18:.26,marginY=round?.25:Math.abs(dy)>.5?.18:.26;
    return {x:clamp(player.x,table.x-table.w/2+marginX,table.x+table.w/2-marginX),y:clamp(player.y,table.y-table.h/2+marginY,table.y+table.h/2-marginY),height:table.height,rotation:Math.atan2(-dx,-dy)};
}
export function presentationPlacement(room:Area) {
    const candidates:(DevicePlacement&{width:number;score:number})[]=[];
    const mainTable=collectDeviceTables().filter(t=>t.meeting&&t.room&&roomKey(t.room)===roomKey(room)).sort((a,b)=>b.w*b.h-a.w*a.h)[0];
    const focusX=mainTable?mainTable.x+.5:room.x+room.w/2,focusY=mainTable?mainTable.y+.5:room.y+room.h/2;
    for(const side of ['north','south','west','east'] as const) {
        const horizontal=side==='north'||side==='south',length=horizontal?room.w:room.h;
        let start=0;
        while(start<length){
            const valid=(i:number)=>{const e=horizontal?edgeAt('h',room.x+i,side==='north'?room.y:room.y+room.h):edgeAt('v',side==='west'?room.x:room.x+room.w,room.y+i);return e?.kind==='wall'&&!e.decor};
            if(!valid(start)){start++;continue}let end=start+1;while(end<length&&valid(end))end++;
            if(end-start>=2){
                const width=Math.min(3.2,end-start-.18),inset=.12;
                const desired=horizontal?focusX-room.x:focusY-room.y;
                const center=Math.max(start+width/2+.09,Math.min(end-width/2-.09,desired));
                const x=(horizontal?room.x+center:side==='west'?room.x+inset:room.x+room.w-inset)-.5;
                const y=(horizontal?side==='north'?room.y+inset:room.y+room.h-inset:room.y+center)-.5;
                const near=objects[Math.max(0,Math.min(objects.length-1,Math.round(y)))]?.[Math.round(x)];
                const alignment=Math.abs(center-desired);
                candidates.push({x,y,width,height:1.38,rotation:side==='north'?0:side==='south'?Math.PI:side==='west'?Math.PI/2:-Math.PI/2,score:width*.2+(side==='north'?1.2:0)-alignment*2-(near&&!SEATS[near]?3:0)});
            }start=end;
        }
    }
    return candidates.sort((a,b)=>b.score-a.score)[0]??null;
}
export function meetingAreas(){return areas.filter(a=>isMeeting(a))}
export function activePresenter<T extends {id:string;x:number;y:number;screen:boolean}>(room:Area,players:Iterable<T>,preferred:string|null,current?:string):T|undefined {
    const sharing=[...players].filter(p=>p.screen&&(()=>{const area=areaAt(p.x,p.y);return area&&roomKey(area)===roomKey(room)})()).sort((a,b)=>a.id.localeCompare(b.id));
    return sharing.find(p=>p.id===preferred)??sharing.find(p=>p.id===current)??sharing[0];
}
