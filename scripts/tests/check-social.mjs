import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
const root=new URL('../../',import.meta.url),require=createRequire(new URL('apps/web/package.json',root)),ts=require('typescript'),cache=new Map()
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64')
function load(url){
 if(cache.has(url.href))return cache.get(url.href)
 let {outputText}=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}})
 outputText=outputText.replace(/from (["'])(\.\.?\/[^"'\n]+)\1/g,(_,q,p)=>`from "${load(new URL(p+'.ts',url))}"`)
 outputText=outputText.replace(/from "react"/g,`from "${data('export const useSyncExternalStore=()=>{}')}"`)
 const result=data(outputText);cache.set(url.href,result);return result
}
globalThis.location=new URL('http://localhost:3003/app')
globalThis.document={visibilityState:'visible'}
globalThis.window={addEventListener(){},removeEventListener(){}}
const timers=new Map();let timerId=0
globalThis.setTimeout=(run,delay)=>{const id=++timerId;timers.set(id,{run,delay});return id}
globalThis.clearTimeout=id=>timers.delete(id)
class TestSocket{
 static OPEN=1;static instances=[];readyState=0;sent=[]
 constructor(url){this.url=new URL(url);TestSocket.instances.push(this)}
 send(raw){assert.equal(this.readyState,1);this.sent.push(JSON.parse(raw))}
 open(){this.readyState=1;this.onopen()}
 frame(msg){this.onmessage({data:JSON.stringify(msg)})}
 close(){this.readyState=3;this.onclose?.()}
}
globalThis.WebSocket=TestSocket
const {Socket}=await import(load(new URL('apps/web/src/office/net/socket.ts',root)))
const statuses=[],client=new Socket(()=>{},open=>statuses.push(open))
client.connect();client.send({t:'join',name:'Ana',role:'Design',look:{},x:1,y:2})
const first=TestSocket.instances.at(-1);assert.equal(first.sent.length,0);first.open();assert.equal(first.sent[0].t,'join')
client.send({t:'move',x:8,y:9,dir:'down'});client.send({t:'update',patch:{name:'Ana Updated'}})
first.close();assert.equal(client.send({t:'chat',scope:'channel',channel:'general',text:'offline'}),false)
const retry=[...timers.values()].find(t=>t.delay===750);assert(retry);timers.clear();retry.run()
const second=TestSocket.instances.at(-1);assert.notEqual(first,second);assert.equal(first.url.searchParams.get('session'),second.url.searchParams.get('session'))
second.open();assert.deepEqual(second.sent.map(m=>m.t),['join']);assert.equal(second.sent[0].name,'Ana Updated');assert.equal(second.sent[0].x,8)
client.close();assert(![...timers.values()].some(t=>t.delay===750));assert.deepEqual(statuses,[true,false,true,false])

const session=await import(load(new URL('apps/web/src/office/session.ts',root))),{store}=await import(load(new URL('apps/web/src/office/store.ts',root)))
const actor=(id,name)=>({id,name,x:20,y:20,look:{},dir:'down',status:'available',mic:false,cam:false,hand:false,screen:false,lockedWith:[],statusText:''})
session.joinOffice('Ana',{}, {x:20,y:20});const live=TestSocket.instances.at(-1);live.open()
const welcome={t:'welcome',id:'ana',players:[actor('ana','Ana'),actor('budi','Budi')],history:[],channels:[{name:'general',topic:''}],meetings:[],mapOps:[]}
live.frame(welcome);assert(store.connected);store.drafts.budi='Hello Budi'
store.upsert(actor('ai:test','Nara'));assert(!session.computeNearby().has('ai:test'),'AI staff never become WebRTC/proximity peers');assert(session.sendChat('Plan this task','ai:test'));assert.equal(live.sent.at(-1).to,'ai:test');store.players.delete('ai:test');
assert(session.sendChat('Hello Budi','budi'));assert.equal(live.sent.at(-1).to,'budi');assert.equal(live.sent.at(-1).scope,'dm');assert(!store.drafts.budi)
const dm={id:'dm-1',from:'budi',fromName:'Budi',to:'ana',text:'Hello Ana',scope:'dm',ts:1}
live.frame({t:'chat',msg:dm});live.frame({t:'chat',msg:dm});assert.equal(session.messagesFor('budi').length,1);assert.equal(store.unread.budi,1)
session.openConversation('budi');assert.equal(store.unread.budi,0)
document.visibilityState='hidden';live.frame({t:'chat',msg:{...dm,id:'dm-2'}});assert.equal(store.unread.budi,1);document.visibilityState='visible'
assert.equal(session.sendChat('nobody','nearby'),false);store.nearby.add('budi');assert(session.sendChat('nearby','nearby'));assert.deepEqual(live.sent.at(-1).recipients,['budi'])
assert.equal(session.sendChat('missing','#missing'),false);assert.equal(session.sendChat('offline','missing-user'),false);assert.equal(session.sendChat('big','#general','x'.repeat(600001)),false)
assert.equal(session.createChannel('general','duplicate'),false);assert(session.createChannel('design','Design updates'));assert.equal(live.sent.at(-1).t,'channel:create')
live.close();store.drafts.budi='Keep my draft';assert.equal(session.sendChat('Keep my draft','budi'),false);assert.equal(store.drafts.budi,'Keep my draft')
live.open();live.frame({...welcome,history:[dm]});assert.equal(session.messagesFor('budi').length,2,'Reconnect deduplicates private history');assert.equal(store.drafts.budi,'Keep my draft')
live.frame({...welcome,id:'new-visit',players:[actor('new-visit','Ana')],history:[]});assert.equal(store.chat.length,0,'A new guest identity cannot inherit the previous private inbox')
// Screen capture starts only from the browser picker, handles cancellation,
// reuses the active stream, and cannot leak a late permission result after leaving.
let picks=0,resolvePicker;
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getDisplayMedia:()=>{picks++;return new Promise(resolve=>{resolvePicker=resolve})}}}});
const capture=()=>{const track={stops:0,ended:null,addEventListener(name,run){assert.equal(name,'ended');this.ended=run},stop(){this.stops++}};return {track,getVideoTracks:()=>[track],getTracks:()=>[track]}};
const opening=session.startScreenShare();await session.startScreenShare();assert.equal(picks,1,'Repeated clicks open only one picker');
const shared=capture();resolvePicker(shared);await opening;assert.equal(store.screenStream,shared);assert.equal(store.me.screen,true);
await session.startScreenShare();assert.equal(picks,1,'Existing capture is reused');
session.stopScreenShare();assert.equal(store.screenStream,null);assert.equal(store.me.screen,false);assert.equal(shared.track.stops,1);
const nextOpening=session.startScreenShare(),nextCapture=capture();resolvePicker(nextCapture);await nextOpening;
shared.track.ended();assert.equal(store.screenStream,nextCapture,'An old track cannot stop a newer share');
nextCapture.track.ended();assert.equal(store.screenStream,null);assert.equal(store.me.screen,false);
navigator.mediaDevices.getDisplayMedia=async()=>{throw new DOMException('Cancelled','NotAllowedError')};await session.startScreenShare();assert.equal(store.screenStream,null);
navigator.mediaDevices.getDisplayMedia=()=>new Promise(resolve=>{resolvePicker=resolve});
const leaving=session.startScreenShare();session.leaveOffice();const late=capture();resolvePicker(late);await leaving;assert.equal(late.track.stops,1);assert.equal(store.screenStream,null);
timers.clear()
const invite=await import(load(new URL('apps/web/src/office/services/invites.ts',root)))
assert.equal(invite.officeLink('https://office.example/path?token=secret#hash'),'https://office.example/app')
assert(invite.localOnly('http://localhost:3003/app'));assert(!invite.localOnly('http://192.168.1.20:3003/app'));assert.throws(()=>invite.officeLink('javascript:alert(1)'))
session.openInvite();assert(store.inviteOpen)
console.log('Social checks passed: reconnect handshake/identity, no stale replay, chat routing, deduplication, unread state, offline draft preservation, channel validation and invite links.')
