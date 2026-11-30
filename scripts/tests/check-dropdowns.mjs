import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
const root=new URL('../../',import.meta.url),require=createRequire(new URL('apps/web/package.json',root)),ts=require('typescript')
const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64')
let hooks=[],cursor=0,effectCursor=0,effects=[],pending=[],changed=false
const timers=new Map();let timer=0
globalThis.setTimeout=(run,delay)=>{timers.set(++timer,{run,delay});return timer};globalThis.clearTimeout=id=>timers.delete(id)
const docEvents=new Map(),winEvents=new Map()
const trigger={rect:{left:200,top:120,right:400,bottom:162,width:200},focuses:0,getBoundingClientRect(){return this.rect},focus(){this.focuses++},contains:t=>t===trigger,closest(){return this.dialog??null}}
const panel={shown:false,opens:0,showPopover(){this.shown=true;this.opens++},hidePopover(){this.shown=false},matches(){return this.shown},contains:t=>t===panel,querySelector:s=>({scrollIntoView(){panel.scrolled=s}})}
globalThis.HTMLElement=class{showPopover(){}}
globalThis.ResizeObserver=class{observe(){}disconnect(){}}
globalThis.window={innerWidth:800,innerHeight:600,addEventListener:(n,fn)=>winEvents.set(n,fn),removeEventListener:n=>winEvents.delete(n)}
globalThis.document={body:{},addEventListener:(n,fn)=>docEvents.set(n,fn),removeEventListener:n=>docEvents.delete(n)}
globalThis.getComputedStyle=()=>({colorScheme:'light',getPropertyValue:()=>''})
globalThis.dropdownHooks={
 state(initial){const i=cursor++;if(!(i in hooks))hooks[i]=typeof initial==='function'?initial():initial;return [hooks[i],next=>{const value=typeof next==='function'?next(hooks[i]):next;if(hooks[i]!==value){hooks[i]=value;changed=true}}]},
 ref(initial){const i=cursor++;return hooks[i]??(hooks[i]={current:initial})},
 effect(run,deps){const i=effectCursor++,old=effects[i];if(!old||deps.some((d,n)=>d!==old.deps[n])){pending.push(()=>{old?.cleanup?.();effects[i]={deps,cleanup:run()}})}},
}
let {outputText}=ts.transpileModule(readFileSync(new URL('apps/web/src/office/ui/common/Dropdown.tsx',root),'utf8'),{fileName:'Dropdown.tsx',compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}})
outputText=outputText.replace(/from "react"/,`from "${data('export const useState=v=>globalThis.dropdownHooks.state(v);export const useRef=v=>globalThis.dropdownHooks.ref(v);export const useEffect=(r,d)=>globalThis.dropdownHooks.effect(r,d);export const useLayoutEffect=useEffect;export const useId=()=>"test-dropdown"')}"`)
outputText=outputText.replace(/from "react-dom"/,`from "${data('export const createPortal=(node,target)=>({portal:node,target})')}"`).replace(/from "\.\/icons"/,`from "${data('export const Check="Check";export const ChevronDown="ChevronDown"')}"`)
outputText=outputText.replace(/from "react\/jsx-runtime"/,`from "${data('export const jsx=(type,props)=>({type,props});export const jsxs=jsx')}"`)
const {Dropdown}=await import(data(outputText)),changes=[]
let props={label:'Office type',value:'b',options:[{value:'a',label:'Unavailable',disabled:true},{value:'b',label:'Work'},{value:'c',label:'Creative',group:'Team'},{value:'d',label:'Garden'}],onChange:value=>changes.push(value)},tree
function render(){for(let guard=0;guard<12;guard++){cursor=0;effectCursor=0;changed=false;tree=Dropdown(props);tree.props.children[0].props.ref.current=trigger;const portal=tree.props.children[1];if(portal)portal.portal.props.ref.current=panel;const jobs=pending.splice(0);for(const run of jobs)run();if(!changed)return tree}throw Error('Dropdown effects did not settle')}
const button=()=>tree.props.children[0]
function key(key){const event={key,ctrlKey:false,metaKey:false,altKey:false,preventDefault(){this.prevented=true},stopPropagation(){this.stopped=true}};button().props.onKeyDown(event);render();return event}
render();assert.equal(button().props['aria-expanded'],false)
key('ArrowDown');assert.equal(button().props['aria-expanded'],true);assert(panel.shown);assert.equal(button().props['aria-activedescendant'],'test-dropdown-1')
assert(key('ArrowDown').stopped);assert.equal(button().props['aria-activedescendant'],'test-dropdown-2')
key('End');assert.equal(button().props['aria-activedescendant'],'test-dropdown-3');key('Home');assert.equal(button().props['aria-activedescendant'],'test-dropdown-1','Disabled options are skipped')
key('c');assert.equal(button().props['aria-activedescendant'],'test-dropdown-2');key('Enter');assert.deepEqual(changes,['c']);assert.equal(button().props['aria-expanded'],false);assert.equal(trigger.focuses,1)
for(const [id,t]of [...timers])if(t.delay===170){timers.delete(id);t.run()}render();assert.equal(panel.shown,false,'Exit transition cleans up the top layer')
trigger.rect={left:750,top:500,right:950,bottom:542,width:200};trigger.dialog={name:'native dialog'};key('ArrowUp');let popup=tree.props.children[1];assert.equal(popup.target,trigger.dialog);assert(popup.portal.props.style.left<=568,'Popup fits the horizontal viewport');assert(popup.portal.props.style.bottom>0,'Low triggers open upward')
const escape=key('Escape');assert(escape.stopped);assert.equal(button().props['aria-expanded'],false)
key('ArrowDown');docEvents.get('pointerdown')({target:{}});render();assert.equal(button().props['aria-expanded'],false)
props={...props,disabled:true};render();assert(button().props.disabled);key('ArrowDown');assert.equal(button().props['aria-expanded'],false)
console.log('Dropdown checks passed: keyboard/typeahead selection, disabled options, focus return, outside dismissal, animated cleanup, viewport flipping and native-dialog top layer.')
