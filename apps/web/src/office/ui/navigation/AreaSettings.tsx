import {useState} from "react"
import type {Area,Floor} from "../../world/map"
import {FLOORS,floor} from "../../world/map"
import {configureAreaOps,FLOOR_LABEL} from "../../editor/operations"
import {editMap} from "../../session"
import {store} from "../../store"
import {Dropdown} from "../common/Dropdown"
export const AREA_TYPES=[['work','Ruang kerja'],['meeting','Meeting'],['garden','Taman'],['lounge','Lounge'],['cafe','Kafe'],['custom','Lainnya']] as const
export function AreaSettings({area,onClose}:{area:Area;onClose:()=>void}){
 const [draft,setDraft]=useState({...area,kind:area.kind??(area.meeting?'meeting':'custom')})
 const [surface,setSurface]=useState<Floor>(floor[area.y]?.[area.x]==='wall'?'hall':floor[area.y]?.[area.x]??'grass'),[paint,setPaint]=useState(false)
 const set=(patch:Partial<Area>)=>setDraft({...draft,...patch})
 return <form className="bp-form area-settings" onSubmit={e=>{e.preventDefault();const ops=configureAreaOps(area.name,draft,paint?surface:undefined);if(!ops){store.toast('Nama harus unik, dan batas lahan harus berada di map tanpa bertumpuk area lain.');return}editMap(ops);onClose()}}>
 <strong>Atur area: {area.name}</strong>
 <label className="field">Nama<input className="input" aria-label="Nama area" value={draft.name} maxLength={40} onChange={e=>set({name:e.target.value})}/></label>
 <label className="field">Fungsi<Dropdown label="Fungsi area" value={draft.kind} options={AREA_TYPES.map(([value,label])=>({value,label}))} onChange={value=>set({kind:value as Area['kind'],meeting:value==='meeting',private:value==='meeting'})}/></label>
 <label className="bp-check"><input type="checkbox" checked={draft.private} onChange={e=>set({private:e.target.checked})}/>Percakapan privat dalam area</label>
 <label className="bp-check"><input type="checkbox" checked={!!draft.meeting} onChange={e=>set({meeting:e.target.checked,private:e.target.checked||draft.private})}/>Aktifkan tampilan meeting</label>
 <label className="bp-check"><input type="checkbox" checked={draft.label!==false} onChange={e=>set({label:e.target.checked})}/>Tampilkan nama area</label>
 <label className="bp-check"><input type="checkbox" checked={paint} onChange={e=>setPaint(e.target.checked)}/>Ganti lantai seluruh area</label>
 {paint&&<Dropdown label="Lantai area" value={surface} options={FLOORS.filter(f=>f!=='wall').map(value=>({value,label:FLOOR_LABEL[value]}))} onChange={value=>setSurface(value as Floor)}/>}
 <div className="area-bounds">{(['x','y','w','h'] as const).map(k=><label key={k}>{({x:'Posisi X',y:'Posisi Y',w:'Lebar',h:'Panjang'})[k]}<input className="input" type="number" aria-label={'Batas '+k} min={k==='w'||k==='h'?(area.walled===false?2:1):0} value={draft[k]} onChange={e=>set({[k]:Number(e.target.value)})}/></label>)}</div>
 <p className="bp-hint">Angka di atas mengatur batas area. Ubah tembok dan pintu lewat tab Material.</p>
 <button type="button" className="btn btn-ghost" onClick={()=>{editMap([{k:"areaDel",name:area.name}]);onClose()}}>Hapus definisi area (pertahankan aset)</button><div className="area-buttons"><button type="submit" className="btn btn-primary">Simpan area</button><button type="button" className="btn btn-ghost" onClick={onClose}>Batal</button></div>
 </form>
}
