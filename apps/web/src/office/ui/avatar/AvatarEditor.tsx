import {useState} from 'react'
import type {AvatarLook} from '../../../shared/protocol'
import {CharacterStage} from '../../scene/CharacterStage'
import {appearance} from '../../avatar/appearance'
import {chooseOutfit,OUTFITS} from '../../avatar/outfits'
import {AvatarPreview} from './AvatarPreview'
const COLORS=['#25334b','#464953','#82929e','#b8a78e','#394f4a','#e5edf7','#fbfaf7','#a1a5b5']
const SKINS=['#f3d9bb','#dfb58e','#bf8b63','#8e5e41','#624330']
const HAIR=['#292b2b','#49372a','#825935','#b39863','#b9b7a9','#9a5145']
export function AvatarEditor({look,onChange,name}:{look:AvatarLook;onChange:(look:AvatarLook)=>void;name?:string}){
 const [walking,setWalking]=useState(false),[customize,setCustomize]=useState(false),clean=appearance(look)
 const set=(patch:Partial<AvatarLook>)=>onChange({...clean,...patch})
 return <div className="avatar-studio">
  <section className="avatar-studio-scene"><span className="studio-kicker">YOUR OFFICE PERSONA</span><CharacterStage look={clean} walking={walking}/><span className="studio-formal-badge">Formal collection</span><div className="studio-name"><i/>{name||'Your character'}</div><p>Drag to rotate · Scroll to zoom</p><button type="button" className="studio-preview-toggle" aria-pressed={walking} onClick={()=>setWalking(!walking)}>{walking?'Stand still':'Preview walk'}</button></section>
  <section className="studio-options">
   <div className="studio-section-title"><span>Show up as yourself.</span><p>Choose your character and a look for the day.</p></div>
   <fieldset><legend>Character</legend><div className="studio-models">{(['studio-man','studio-woman'] as const).map((model,i)=><button key={model} type="button" aria-label={i?'Female character':'Male character'} aria-pressed={clean.model===model} onClick={()=>set({model})}><AvatarPreview look={{...clean,model}} size={52} crop="head"/><div><strong>{i?'Female':'Male'}</strong><small>{clean.model===model?'Selected':'Choose character'}</small></div><span className="studio-choice-check" aria-hidden>{clean.model===model?'✓':''}</span></button>)}</div></fieldset>
   <fieldset><legend>Formal outfits <span className="studio-legend-note">Ready for your workday</span></legend><div className="studio-outfits">{OUTFITS.map(outfit=><button type="button" key={outfit.id} aria-label={'Select '+outfit.name} aria-pressed={clean.outfit===outfit.id} onClick={()=>onChange(chooseOutfit(clean,outfit.id))}><span className="outfit-jacket" style={{'--outfit-coat':outfit.jacket?outfit.coat:outfit.shirt,'--outfit-shirt':outfit.shirt} as React.CSSProperties}><span/></span><span className="outfit-copy"><strong>{outfit.name}</strong><small>{outfit.description}</small></span><span className="studio-choice-check" aria-hidden>{clean.outfit===outfit.id?'✓':''}</span></button>)}</div></fieldset>
   <div className="studio-personal-colors">{([{key:'skin',label:'Skin tone',colors:SKINS},{key:'hair',label:'Hair',colors:HAIR}] as const).map(group=><fieldset key={group.key}><legend>{group.label}</legend><div className="studio-swatches">{group.colors.map(c=><button type="button" key={c} style={{background:c}} aria-label={`${group.label} ${c}`} aria-pressed={clean[group.key]===c} onClick={()=>set({[group.key]:c})}/>)}</div></fieldset>)}</div>
   <button type="button" className="studio-customize" aria-expanded={customize} onClick={()=>setCustomize(!customize)}>Customize outfit colors <span>{customize?'−':'+'}</span></button>
   {customize&&<div className="studio-personal-colors">{([{key:clean.jacket?'jacketColor':'shirt',label:clean.jacket?'Blazer':'Shirt'},{key:'pants',label:clean.model==='studio-woman'?'Skirt':'Trousers'}] as const).map(group=><fieldset key={group.key}><legend>{group.label}</legend><div className="studio-swatches">{COLORS.map(c=><button type="button" key={c} style={{background:c}} aria-label={`${group.label} ${c}`} aria-pressed={clean[group.key]===c} onClick={()=>set({[group.key]:c})}/>)}</div></fieldset>)}</div>}
  </section>
 </div>
}
