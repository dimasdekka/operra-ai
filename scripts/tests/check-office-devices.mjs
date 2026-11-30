import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const root=new URL('../../',import.meta.url),require=createRequire(new URL('apps/web/package.json',root)),ts=require('typescript'),cache=new Map();
const three=pathToFileURL(require.resolve('three').replace('three.cjs','three.module.js')).href;
function load(url){
    if(cache.has(url.href))return cache.get(url.href);
    let {outputText}=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
    outputText=outputText.replace(/from (["'])([^"']+)\1/g,(_,q,spec)=>`from "${spec.startsWith('.')?load(new URL(spec+'.ts',url)):spec==='three'?three:pathToFileURL(require.resolve(spec)).href}"`);
    const result='data:text/javascript;base64,'+Buffer.from(outputText).toString('base64');cache.set(url.href,result);return result;
}
const T=await import(three),map=await import(load(new URL('apps/web/src/office/world/map.ts',root)));
const layout=await import(load(new URL('apps/web/src/office/scene/deviceLayout.ts',root)));
const {Furniture}=await import(load(new URL('apps/web/src/office/scene/furniture.ts',root)));
const {seatSupport}=await import(load(new URL('apps/web/src/office/scene/seating.ts',root)));
const {OfficeDevices}=await import(load(new URL('apps/web/src/office/scene/OfficeDevices.ts',root)));
const {store}=await import(load(new URL('apps/web/src/office/store.ts',root)));
const tables=layout.collectDeviceTables(),work=tables.filter(t=>!t.meeting),meeting=tables.filter(t=>t.meeting);
assert(work.length>=10);assert(meeting.length>=5);
const mediaRoom=layout.meetingAreas().find(a=>a.name==='Media Room'),mediaTable=meeting.find(t=>t.room&&layout.roomKey(t.room)===layout.roomKey(mediaRoom));
const projection=layout.presentationPlacement(mediaRoom);
assert(Math.abs(projection.x-mediaTable.x)<.02&&projection.rotation===0,'Main meeting screen must be centred on the conference table');
const lobby=map.areas.find(a=>a.name==='Lobby Couches');
for(let y=lobby.y;y<lobby.y+lobby.h;y++)for(let x=lobby.x;x<lobby.x+lobby.w;x++){
 const object=map.objects[y][x];if(object&&map.SEATS[object])assert(/sofa/i.test(object),'The blue-sofa lounge has no mismatched dining chairs');
}
for(const [areaName,tableType,northType,southType]of [['Lobby Couches','loungeTableLarge','blueSofa','blueSofaBack'],['Central Couches','loungeTableWide','sofa','sofaUp']]){
 const area=map.areas.find(a=>a.name===areaName),north=[],south=[];let table;
 for(let y=area.y;y<area.y+area.h;y++)for(let x=area.x;x<area.x+area.w;x++){
  const object=map.objects[y][x];if(object===northType)north.push([x,y]);if(object===southType)south.push([x,y]);
  if(object===tableType){const origin=map.objectOrigin(x,y);if(origin[0]===x&&origin[1]===y)table=[x,y]}
 }
 assert(table&&north.length&&south.length,`${areaName}: incomplete lounge collection`);
 const [,height]=map.FOOTPRINT[tableType],centre=table[1]+(height-1)/2;
 assert.equal(centre,(north[0][1]+south[0][1])/2,`${areaName}: lounge table must be centred between the sofas`);
}
for(const area of layout.meetingAreas())for(let y=area.y;y<area.y+area.h;y++)for(let x=area.x;x<area.x+area.w;x++){
 const object=map.objects[y][x];if(object&&map.SEATS[object])assert(/office/i.test(object),'Meeting seats use ergonomic office chair models');
}
const {getDoorApproaches}=await import(load(new URL('apps/web/src/office/world/doors.ts',root)));
const checkAisles=label=>{
 for(const [x0,y0,x1,y1]of [[7,10,33,11],[20,12,21,23],[15,25,17,33]])for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)assert.equal(map.objects[map.OY+y][map.OX+x],null,`${label}: main corridor blocked at ${x},${y}`);
 for(const key of getDoorApproaches()){const [x,y]=key.split(',').map(Number);assert.equal(map.objects[y][x],null,`${label}: door landing blocked at ${key}`)}
};
checkAisles('Default layout');
const saved=JSON.parse(readFileSync(new URL('data/map-state.json',root),'utf8'));map.applyOps([{k:'reset'},...saved]);checkAisles('Saved layout');map.resetMap();
for(const room of layout.meetingAreas()){
    const p=layout.presentationPlacement(room);assert(p,`${room.name}: missing presentation wall`);
    assert(p.width>=1.8);assert(p.height+(p.width-.1)*9/32+.128<2.395,'Screen housing must fit the wall height');
    assert(!work.some(t=>t.room&&layout.roomKey(t.room)===layout.roomKey(room)),'No desktop PC belongs in a meeting room');
}
const factory=new Furniture();
for(const id of ['huddleTable','roundSmall','meetingRound']){
 const model=factory.create(id),bounds=new T.Box3().setFromObject(model);
 assert(model.getObjectByName('meeting-tabletop'),`${id}: a shared table must never use the cabinet fallback`);
 assert(bounds.max.y<=.85&&bounds.max.y>=.79);
}
for(const room of layout.meetingAreas().filter(r=>r.name.endsWith('Huddle'))){
 const attendees=[];
 for(let y=room.y;y<room.y+room.h;y++)for(let x=room.x;x<room.x+room.w;x++)if(map.seatAt(x,y))attendees.push({x,y,dir:map.seatAt(x,y).dir});
 assert.equal(attendees.length,4);
 const rectangles=attendees.map(p=>{const a=layout.meetingLaptopPlacement(p,tables),side=Math.abs(Math.sin(a.rotation))>.5;return {x:a.x,y:a.y,w:side?.34:.43,h:side?.43:.34}});
 for(let i=0;i<rectangles.length;i++)for(let j=i+1;j<rectangles.length;j++){
  const a=rectangles[i],b=rectangles[j];assert(!(Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.y-b.y)<(a.h+b.h)/2),'Four laptop footprints must not overlap');
 }
}
for(const id of ['beanbag','beanbagPink','beanbagPurple'])assert(!factory.create(id).getObjectByName('soft-back'),'Ottomans have no isolated upright back');
for(const [id,width,depth]of [['loungeTableLarge',3,2],['loungeTableWide',4,2]])assert.deepEqual(map.FOOTPRINT[id],[width,depth],'Large lounge table collision matches its actual occupied area');
for(const object of Object.keys(map.SEATS)){
    const model=factory.create(object),cushions=[];model.updateMatrixWorld(true);
    model.traverse(n=>{if(n.name==='seat-cushion')cushions.push(n)});
    assert(cushions.length,`${object}: missing replacement cushion`);
    if(/sofa|armchair/i.test(object)){
        const backs=[];model.traverse(n=>{if(n.name==='continuous-back')backs.push(n)});
        assert.equal(backs.length,1,`${object}: sofa back must be continuous`);
        const back=new T.Box3().setFromObject(backs[0]),size=back.getSize(new T.Vector3());
        assert(Math.max(size.x,size.z)>=Math.max(...(map.FOOTPRINT[object]??[1,1]))-.2,`${object}: back must span every seat`);
    }
    for(const cushion of cushions){const b=new T.Box3().setFromObject(cushion);assert(Math.abs(b.max.y-seatSupport(object).surface)<.001,`${object}: character support and cushion differ`)}
    const b=new T.Box3().setFromObject(model),[w,h]=map.FOOTPRINT[object]??[1,1];
    assert(b.max.x-b.min.x<=w+.02&&b.max.z-b.min.z<=h+.02,`${object}: replacement exceeds seat footprint`);
}
const lounge=factory.create('loungeTable'),loungeBounds=new T.Box3().setFromObject(lounge),loungeSize=loungeBounds.getSize(new T.Vector3());
assert(loungeBounds.max.y>=.76&&loungeSize.x>=1.94&&loungeSize.z>=.94,'Lounge table is a usable full-height table inside the existing footprint');
const upholstery=['chair','chairUp','officeChair','officeChairUp','redChair','blueSofa'].map(id=>factory.create(id).getObjectByName('seat-cushion').material.color.getHexString());
assert.equal(new Set(upholstery).size,1,'Indoor chairs and sofas share the same blue upholstery');
const videos=[];globalThis.document={createElement(tag){assert.equal(tag,'video');const v={addEventListener(){},removeEventListener(){},pause(){this.paused=true},play(){return Promise.resolve()}};videos.push(v);return v}};
const scene=new T.Scene(),devices=new OfficeDevices(scene,factory);devices.rebuild();
const named=name=>scene.children.filter(n=>n.name===`office-${name}`);
assert.equal(named('monitor').length,work.length);assert.equal(named('projector').length,layout.meetingAreas().length);assert.equal(named('laptop').length,0);
const seats=[];for(let y=0;y<map.MAP_H;y++)for(let x=0;x<map.MAP_W;x++)if(map.seatAt(x,y))seats.push({x,y,dir:map.seatAt(x,y).dir==='any'?'down':map.seatAt(x,y).dir});
const deskSeat=seats.find(s=>layout.tableForSeat(s,tables,false)),meetingSeat=seats.find(s=>layout.meetingLaptopPlacement(s,tables));assert(deskSeat);assert(meetingSeat);
assert.equal(devices.typingTarget(deskSeat,false),null,'Walking cannot trigger typing');
for(const seat of seats){const target=devices.typingTarget(seat,true);if(target){assert(target.z>.25&&target.z<.85,`Typing follows the actual reachable keyboard ${JSON.stringify({seat,target})}`);assert(target.y>.6&&target.y<1.2)}}
const capture={getVideoTracks:()=>[{readyState:'live'}]},otherCapture={getVideoTracks:()=>[{readyState:'live'}]};
const player={...deskSeat,id:'owner',name:'Owner',screen:true};store.meId='owner';store.players.set(player.id,player);store.screenStream=capture;
const hasVideo=node=>{let found=false;node.traverse(n=>{if(n.material?.map?.isVideoTexture)found=true});return found};
devices.update(new Set(['owner']));assert.equal(named('monitor').filter(hasVideo).length,1);assert.equal(named('laptop').length,0);
player.screen=false;devices.update(new Set(['owner']));assert.equal(named('monitor').filter(hasVideo).length,0,'Camera state never activates screen displays');
Object.assign(player,meetingSeat,{screen:true});devices.update(new Set(['owner']));
assert.equal(named('laptop').length,1);assert(hasVideo(named('laptop')[0]));assert.equal(named('monitor').filter(hasVideo).length,0);
assert.equal(named('projector').filter(hasVideo).length,1,'Only the current room receives this presentation');
const room=map.areaAt(player.x,player.y),key=layout.roomKey(room),other={...player,id:'second',name:'Second'};
store.players.set(other.id,other);store.streams.set(other.id,otherCapture);store.presentationSources[key]='second';devices.update(new Set(['owner','second']));
assert.equal(named('projector').find(hasVideo).userData.presenter,'second');
other.screen=false;devices.update(new Set(['owner']));assert.equal(named('projector').find(hasVideo).userData.presenter,'owner','Stopped presenters fall back to another active share');
devices.update(new Set());assert.equal(named('laptop').length,0,'Standing removes meeting laptops');
player.screen=false;devices.update(new Set());assert.equal(named('projector').filter(hasVideo).length,0,'Stopping sharing clears room screens');
devices.dispose();factory.dispose();store.reset();assert.equal(scene.children.length,0);assert(videos.every(v=>v.paused),'All video resources were released');
console.log(`Office device checks passed: ${Object.keys(map.SEATS).length} replacement seats match rig heights/footprints; ${work.length} workstations and ${meeting.length} meeting tables; automatic laptops, room-isolated projector selection and capture cleanup.`);
