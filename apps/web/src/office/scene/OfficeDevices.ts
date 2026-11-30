import * as T from 'three';
import { store } from '../store';
import { ScreenDevice } from './ScreenDevice';
import { collectDeviceTables, meetingLaptopPlacement, meetingAreas, presentationPlacement, activePresenter, roomKey, tableForSeat, type TableTarget } from './deviceLayout';
import { worldPoint } from './coordinates';
import type { Furniture } from './furniture';
import { objects, SEATS, type Obj, type Area } from '../world/map';
import { facing } from './coordinates';
import type { TypingTarget } from './TypingRig';
import type { Dir } from '../../shared/protocol';

/** Scene-owned devices follow editable furniture; captured tracks remain session-owned. */
export class OfficeDevices {
    private tables:TableTarget[]=[];
    private monitors=new Map<string,ScreenDevice>();
    private laptops=new Map<string,ScreenDevice>();
    private presentations:{room:Area;screen:ScreenDevice;presenter?:string}[]=[];
    private fixtures=new T.Group();
    constructor(private scene:T.Scene,private furniture:Furniture){scene.add(this.fixtures)}
    rebuild(){
        this.clear();this.tables=collectDeviceTables();
        for(const table of this.tables.filter(t=>!t.meeting)){
            const screen=new ScreenDevice('monitor');screen.placeAt(table,Math.min(1,(table.w-.12)/1.12,(table.h-.08)/.70));
            this.monitors.set(table.id,screen);this.scene.add(screen.root);
        }
        for(const room of meetingAreas()){
            const place=presentationPlacement(room);if(!place)continue;
            const screen=new ScreenDevice('projector',undefined,place.width);screen.placeAt(place);
            this.presentations.push({room,screen});this.scene.add(screen.root);
            const table=this.tables.filter(t=>t.meeting&&t.room&&roomKey(t.room)===roomKey(room)).sort((a,b)=>b.w*b.h-a.w*a.h)[0];
            const aimX=table?.x??room.x+(room.w-1)/2,aimY=table?.y??room.y+(room.h-1)/2;
            const p=worldPoint(aimX,aimY),unit=new T.Group();
            unit.position.set(p.x,2.55,p.z);this.fixtures.add(unit);
            this.furniture.box(unit,.045,.24,.045,0,.18,0,'#7d8987');
            this.furniture.box(unit,.37,.13,.27,0,0,0,'#e2e6df');
            this.furniture.box(unit,.09,.07,.025,0,-.005,-.145,'#344541');
            unit.rotation.y=Math.atan2(place.x-aimX,place.y-aimY)+Math.PI;
        }
    }
    private streamFor(id:string,sharing:boolean){
        if(!sharing)return null;
        const stream=id===store.meId?store.screenStream:store.streams.get(id);
        return stream?.getVideoTracks().some(t=>t.readyState==='live')?stream:null;
    }
    typingTarget(player:{x:number;y:number;dir:Dir},seated:boolean):TypingTarget|null {
        if(!seated||store.build.open)return null;
        const laptop=meetingLaptopPlacement(player,this.tables),table=tableForSeat(player,this.tables,false);
        const place=laptop??table;if(!place)return null;
        const scale=laptop?1:Math.min(1,(table!.w-.12)/1.12,(table!.h-.08)/.70);
        const keyX=laptop?0:-.055*scale,keyZ=(laptop?-.018:.33)*scale;
        const x=place.x+Math.cos(place.rotation)*keyX+Math.sin(place.rotation)*keyZ-player.x;
        const y=place.y-Math.sin(place.rotation)*keyX+Math.cos(place.rotation)*keyZ-player.y;
        const seat=SEATS[objects[player.y]?.[player.x] as Obj],dir=seat?.dir&&seat.dir!=='any'?seat.dir:player.dir,angle=facing[dir];
        return {x:x*Math.cos(angle)-y*Math.sin(angle),z:x*Math.sin(angle)+y*Math.cos(angle),y:place.height+.025*scale};
    }
    update(seated:Set<string>){
        const occupied=new Map<string,string>();
        for(const player of [...store.players.values()].sort((a,b)=>a.id.localeCompare(b.id))){
            let laptop=this.laptops.get(player.id);
            const place=seated.has(player.id)?meetingLaptopPlacement(player,this.tables):null;
            if(place&&!store.build.open){
                if(!laptop){laptop=new ScreenDevice('laptop');this.laptops.set(player.id,laptop);this.scene.add(laptop.root)}
                laptop.placeAt(place);laptop.setStream(this.streamFor(player.id,player.screen));
            }else if(laptop){laptop.dispose();this.laptops.delete(player.id)}
            if(seated.has(player.id)){
                const table=tableForSeat(player,this.tables,false);
                if(table&&!occupied.has(table.id))occupied.set(table.id,player.id);
            }
        }
        for(const [id,laptop]of this.laptops)if(!store.players.has(id)){laptop.dispose();this.laptops.delete(id)}
        for(const [id,monitor]of this.monitors){
            const player=store.players.get(occupied.get(id)??'');
            monitor.root.visible=!store.build.open;monitor.setStream(player?this.streamFor(player.id,player.screen):null);
        }
        for(const presentation of this.presentations){
            const player=activePresenter(presentation.room,store.players.values(),store.presentationSources[roomKey(presentation.room)]??null,presentation.presenter);
            presentation.presenter=player?.id;presentation.screen.root.visible=!store.build.open;
            presentation.screen.root.userData.presenter=player?.id??null;
            presentation.screen.root.userData.room=roomKey(presentation.room);
            presentation.screen.setStream(player?this.streamFor(player.id,player.screen):null);
        }
        this.fixtures.visible=!store.build.open;
    }
    private clear(){
        this.monitors.forEach(s=>s.dispose());this.monitors.clear();this.laptops.forEach(s=>s.dispose());this.laptops.clear();
        this.presentations.forEach(p=>p.screen.dispose());this.presentations=[];this.fixtures.clear();
    }
    dispose(){this.clear();this.fixtures.removeFromParent()}
}
