import { useEffect, useRef, useState } from 'react'
import { aiRequest, type AiEmployee } from '../../services/ai'
import { Dropdown } from '../common/Dropdown'
import { download, frame, record } from './reel'

const sectors = [
  ['video','Video vertikal'], ['promo','Promosi'], ['sales','Penjualan'],
  ['support','Layanan pelanggan'], ['operations','Operasional'],
  ['analysis','Analisis data'], ['custom','Bidang lainnya']
].map(([value,label])=>({value,label}))

export function Studio({employee,token}:{employee:AiEmployee,token:string}) {
  const [sector,setSector] = useState('video')
  const [brand,setBrand] = useState('')
  const [brief,setBrief] = useState('')
  const [result,setResult] = useState('')
  const [error,setError] = useState('')
  const [progress,setProgress] = useState<number|null>(null)
  const [waiting,setWaiting] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const request = useRef<AbortController|null>(null)
  const lines = result.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
  const video = sector==='video'
  const busy = waiting || progress!==null
  const invalid = lines.length>12 || lines.some(line=>Array.from(line).length>100)
  useEffect(()=>()=>request.current?.abort(),[])
  useEffect(()=>{
    if(canvas.current && progress===null) frame(canvas.current,lines.length?lines:['Teks pembuka video'],brand,0.3)
  },[result,brand,video,progress])
  async function run(render:boolean) {
    const controller = new AbortController()
    request.current = controller
    setError('')
    try {
      if(render) {
        setProgress(0)
        await record(canvas.current!,lines,brand,controller.signal,setProgress)
      } else {
        setWaiting(true)
        const response = await aiRequest<{output:string}>('/employees/'+encodeURIComponent(employee.id)+'/tasks',token,'POST',
          {sector,brief:brief.trim()},controller.signal)
        if(!response.output?.trim()) throw Error('Model tidak memberikan hasil.')
        setResult(response.output)
      }
    } catch(e) {
      if(!controller.signal.aborted) setError(e instanceof Error?e.message:'Tugas gagal.')
    } finally {
      setWaiting(false)
      setProgress(null)
    }
  }
  return <section className="ai-form ai-studio">
    <div className="ai-form-title"><div><h3>Studio tugas</h3><p>{employee.name} · {employee.model}</p></div>
      <Dropdown label="Jenis tugas" value={sector} options={sectors} onChange={s=>{if(!busy)setSector(s)}}/>
    </div>
    <label>Brief tugas<textarea rows={3} maxLength={8000} disabled={busy} value={brief} onChange={e=>setBrief(e.target.value)} placeholder="Sebutkan tujuan, audiens, fakta produk, dan gaya bahasa."/></label>
    <div className="ai-model-row">
      <button className="btn btn-primary" disabled={!employee.enabled||!brief.trim()||busy||token.length<20} onClick={()=>void run(false)}>{waiting?'Sedang dikerjakan…':result?'Buat ulang hasil':'Kerjakan dengan AI'}</button>
      {busy&&<button className="ai-chat" onClick={()=>request.current?.abort()}>Batalkan</button>}
      {!employee.enabled&&<small>Aktifkan karyawan untuk memberi tugas.</small>}
    </div>
    {error&&<div className="ai-error" role="alert">{error}</div>}
    <div className={video?'studio-reel':''}>
      <div className="ai-form">
        {video&&<label>Nama merek<input value={brand} disabled={busy} maxLength={36} onChange={e=>setBrand(e.target.value)}/></label>}
        <label>Hasil kerja<textarea rows={7} disabled={busy} value={result} onChange={e=>setResult(e.target.value)} placeholder={video?'Tulis sendiri atau gunakan hasil AI. Satu baris untuk setiap adegan.':'Hasil AI bisa kamu sunting di sini.'}/></label>
        {video&&<small>Animasi teks tanpa audio · 720 × 1280 · {lines.length*3} detik. Maksimal 12 baris, 100 karakter per baris. Biarkan tab terbuka selama ekspor.</small>}
        {video&&invalid&&<strong role="alert">Persingkat teks atau pecah menjadi beberapa adegan.</strong>}
      </div>
      {video&&<canvas ref={canvas} width={720} height={1280} aria-label="Pratinjau video"/>}
    </div>
    <div className="ai-model-row">
      <button className="ai-chat" disabled={busy||!lines.length} onClick={()=>download(new Blob([result],{type:'text/plain;charset=utf-8'}),sector+'.txt')}>Unduh teks</button>
      {video&&<button className="btn btn-primary" disabled={busy||invalid||!lines.length} onClick={()=>void run(true)}>{progress===null?'Ekspor video':progress+'%'}</button>}
    </div>
  </section>
}
