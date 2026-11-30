import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Link2, UserPlus, X } from '../common/icons'
import { useOffice } from '../../store'
import { copyText, localOnly, officeLink } from '../../services/invites'
import { Dropdown } from '../common/Dropdown'

export function InviteDialog() {
  const office = useOffice()
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [links, setLinks] = useState<string[]>([])
  const [link, setLink] = useState(() => officeLink())
  const [copied, setCopied] = useState(false)
  const [feedback, setFeedback] = useState('')
  const close = () => { office.inviteOpen = false; office.emit() }
  useEffect(() => {
    if (!office.inviteOpen) { dialog.current?.close(); return }
    setCopied(false); setFeedback('')
    const base = officeLink(); setLink(base); setLinks([base])
    dialog.current?.showModal()
    const controller = new AbortController()
    if (localOnly(base)) void fetch('/__office/links', {signal:controller.signal})
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!Array.isArray(data?.origins)) return
        const candidates = data.origins.filter((v:unknown):v is string => typeof v === 'string' && /^https?:\/\//.test(v)).map((v:string)=>officeLink(v))
        setLinks([...new Set([base, ...candidates])])
        if (candidates[0]) setLink(candidates[0])
      }).catch(()=>{})
    return () => controller.abort()
  }, [office.inviteOpen])
  useEffect(()=>{if(!copied)return;const timer=setTimeout(()=>setCopied(false),2400);return()=>clearTimeout(timer)},[copied])
  const copy = async () => {
    if (await copyText(link)) { setCopied(true); setFeedback('Tautan disalin. Bagikan ke rekanmu.') }
    else { input.current?.focus(); input.current?.select(); setFeedback('Salin tautan yang dipilih dengan Ctrl+C.') }
  }
  return createPortal(<dialog ref={dialog} className="modal invite-dialog" aria-labelledby="invite-title" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===dialog.current){const r=dialog.current.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}}}>
    <header className="modal-head"><span className="invite-symbol"><UserPlus size={24}/></span><button className="icon-btn" aria-label="Tutup undangan" onClick={close}><X size={18}/></button></header>
    <h2 id="invite-title">Kantor lebih hidup bersama.</h2>
    <p>Bagikan tautan ini. Rekanmu bisa memilih karakter, masuk ke kantor yang sama, lalu mulai mengobrol.</p>
    {office.inviteOpen&&links.length>1&&<label className="field"><span className="field-label">Alamat kantor</span><Dropdown label="Alamat kantor" value={link} options={links.map(value=>({value,label:localOnly(value)?'Perangkat ini':new URL(value).host}))} onChange={value=>{setLink(value);setCopied(false);setFeedback('')}}/></label>}
    <div className="invite-link-row"><Link2 size={17}/><input ref={input} aria-label="Tautan undangan kantor" value={link} readOnly onFocus={e=>e.currentTarget.select()}/><button className="btn btn-blue" onClick={()=>void copy()}>{copied?<Check size={16}/>:null}{copied?'Disalin':'Salin'}</button></div>
    {localOnly(link)?<p className="invite-note">Alamat localhost hanya bisa dibuka di komputer ini. Gunakan alamat jaringan atau domain kantor untuk mengundang perangkat lain.</p>:new URL(link).protocol==='http:'&&<p className="invite-note">Untuk alamat jaringan lokal, gunakan Wi-Fi yang sama. Kamera, mikrofon, dan berbagi layar di perangkat lain memerlukan HTTPS.</p>}
    <div className="invite-actions">{typeof navigator.share==='function'&&<button className="btn btn-ghost" onClick={()=>void navigator.share({title:'Bergabung di OPERRA',text:'Ayo masuk ke kantor OPERRA bersama.',url:link}).catch(e=>{if(e.name!=='AbortError')setFeedback('Tidak bisa membuka menu berbagi. Gunakan tombol Salin.')})}>Bagikan tautan</button>}<button className="btn btn-ghost" onClick={close}>Selesai</button></div>
    <p className="invite-feedback" role="status">{feedback || 'Tautan membuka kantor bersama ini, tanpa mengirim email otomatis.'}</p>
  </dialog>, document.body)
}
