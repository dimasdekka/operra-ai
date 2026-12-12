import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
const root=new URL('../../',import.meta.url),require=createRequire(new URL('apps/web/package.json',root)),ts=require('typescript'),cache=new Map()
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64')
let values=[],stateIndex=0,effectIndex=0,deps=[],pending=[]
globalThis.profileHooks={
 state(initial){const i=stateIndex++;if(!(i in values))values[i]=typeof initial==='function'?initial():initial;return [values[i],value=>{values[i]=value}]},
 effect(run,next){const i=effectIndex++;if(!deps[i]||next.some((v,n)=>v!==deps[i][n])){deps[i]=next;pending.push(run)}},
}
globalThis.profileCalls={joins:[],active:0,leave(){this.active=0},join(...args){this.joins.push(args);this.active++}}
function load(url){
 if(cache.has(url.href))return cache.get(url.href)
 let {outputText}=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX},fileName:url.pathname})
 outputText=outputText.replace(/from (["'])(\.\.?\/[^"'\n]+)\1/g,(_,q,p)=>{
  if(url.pathname.endsWith('/Office.tsx')){
   const mocks={
    './session':'export const joinOffice=(...args)=>globalThis.profileCalls.join(...args);export const leaveOffice=()=>globalThis.profileCalls.leave()',
    './store':'export const store={localStream:null};export const useOffice=()=>({meetingViewOpen:false})',
    './world/map':'export const SPAWN={x:1,y:2}',
    './scene/Office3D':'export const Office3D="Office3D"',
    './ui/modals/InviteDialog':'export const InviteDialog="InviteDialog"',
    './ui/OfficeIsland':'export const OfficeIsland="OfficeIsland"',
    './ui/ai/WorkforceManager':'export const WorkforceManager="WorkforceManager"',
    './ui/meeting/VideoBar':'export const ConversationGrid="ConversationGrid"',
    './ui':['BuildPanel','CalendarMain','ChatMain','CommandPalette','OfficeOverlay','JoinScreen','MapControls','MeetingRestore','MeetingView','Minimap','Rail','SettingsModal','Sidebar','Spotlight','StageHeader','ToastBar','Toolbar','VideoBar'].map(n=>`export const ${n}="${n}"`).join(';'),
   }
   if(mocks[p])return `from "${data(mocks[p])}"`
  }
  return `from "${load(new URL(p+'.ts',url))}"`
 })
 outputText=outputText.replace(/from "react"/g,`from "${data('export const useState=v=>globalThis.profileHooks.state(v);export const useEffect=(run,deps)=>globalThis.profileHooks.effect(run,deps);export const lazy=()=>"LazyComponent";export const Suspense="Suspense"')}"`)
 outputText=outputText.replace(/from "react\/jsx-runtime"/g,`from "${data('export const jsx=(type,props)=>({type,props});export const jsxs=jsx;export const Fragment="fragment"')}"`)
 const result=data(outputText);cache.set(url.href,result);return result
}
const storage=new Map();globalThis.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)}
const profile=await import(load(new URL('apps/web/src/office/services/profile.ts',root)))
const look={model:'studio-woman',skin:'#8e5e41',hair:'#49372a',hairStyle:0,shirt:'#ffffff',pants:'#333333',outfit:'charcoal',jacketColor:'#123456'}
for(const bad of ['null','[]','"profile"','{bad',JSON.stringify({name:'Ana'}),JSON.stringify({name:'',look}),JSON.stringify({name:'Ana',look:{}}),JSON.stringify({name:'Ana',look,setupComplete:false})]){
 storage.set(profile.PROFILE_KEY,bad);assert.equal(profile.returningProfile(),null)
}
storage.set(profile.PROFILE_KEY,JSON.stringify({name:' Ana ',look,role:' Designer ',timeZone:'Asia/Jakarta'}))
const saved=profile.returningProfile();assert.equal(saved.name,'Ana');assert.equal(saved.role,'Designer');assert.equal(saved.look.model,'studio-woman');assert.equal(saved.look.jacketColor,'#123456');assert.equal(saved.look.outfit,'charcoal')
profile.saveProfile({name:'Dina'});assert.equal(profile.readProfile().timeZone,'Asia/Jakarta');assert.equal(profile.readProfile().look.model,'studio-woman')
const workingStorage=globalThis.localStorage;globalThis.localStorage={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}};assert.equal(profile.returningProfile(),null);assert.equal(profile.saveProfile({name:'Ana'}),false);globalThis.localStorage=workingStorage

const {default:Office}=await import(load(new URL('apps/web/src/office/Office.tsx',root)))
const reset=()=>{values=[];deps=[];pending=[];globalThis.profileCalls.joins=[];globalThis.profileCalls.active=0}
const render=()=>{stateIndex=0;effectIndex=0;return Office()}
storage.clear();reset();let first=render();assert.equal(first.type,'JoinScreen');const firstEffect=pending.shift();firstEffect();assert.equal(profileCalls.joins.length,0)
first.props.onJoin({name:'Ana',role:'Designer',look,stream:null});assert.equal(profile.readProfile().setupComplete,true);assert.equal(profileCalls.active,1);assert.equal(render().type,'div')
// A fresh mount represents a page reload. React StrictMode repeats effect setup/cleanup.
reset();const resumed=render();assert.equal(resumed.type,'div','Completed setup bypasses the onboarding screen');const resumeEffect=pending.shift(),cleanup=resumeEffect();assert.equal(profileCalls.active,1);assert.equal(profileCalls.joins[0][0],'Ana');cleanup();assert.equal(profileCalls.active,0);const cleanupAgain=resumeEffect();assert.equal(profileCalls.active,1,'StrictMode leaves exactly one active office connection')
const stage=resumed.props.children.find(n=>n.type?.name==='Stage');stage.props.onLeave();assert.equal(render().type,'JoinScreen','Explicit leave does not trigger automatic re-entry');assert.equal(profileCalls.active,0);assert(profile.returningProfile(),'Leaving keeps the saved avatar');cleanupAgain()
console.log('Profile checks passed: legacy saved setup, malformed/blocked storage, profile merging, first join, reload auto-entry, StrictMode cleanup and explicit leave.')
