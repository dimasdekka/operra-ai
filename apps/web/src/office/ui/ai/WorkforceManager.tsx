import { Studio } from './Studio'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { aiRequest,type AiDirectory,type AiEmployee,type AiProvider,type ProviderKind } from '../../services/ai'
import { useOffice } from '../../store'
import { openConversation } from '../../session'
import { OFFICE_DESKS,getDeskClaim } from '../../world/deskClaims'
import { isBlocked,MAP_H,MAP_W,SPAWN } from '../../world/map'
import { Dropdown } from '../common/Dropdown'
import { X,Plus,MessageCircle,Settings,Users,Zap,Trash2,Check,RotateCw } from '../common/icons'
import { LetterAvatar } from '../avatar/LetterAvatar'
import { AvatarPreview } from '../avatar/AvatarPreview'

const empty:AiDirectory={providers:[],employees:[],managementEnabled:false}
const preset:Record<ProviderKind,{baseUrl:string;apiKeyEnv:string}>={openai:{baseUrl:'http://127.0.0.1:20128/v1',apiKeyEnv:'NINE_ROUTER_API_KEY'},anthropic:{baseUrl:'https://api.anthropic.com/v1',apiKeyEnv:'ANTHROPIC_API_KEY'},gemini:{baseUrl:'https://generativelanguage.googleapis.com/v1beta',apiKeyEnv:'GEMINI_API_KEY'}}
const defaultLook={model:'studio-man' as const,outfit:'oxford' as const,skin:'#edc9af',hair:'#292726',hairStyle:0,shirt:'#eef1f2',pants:'#344554'}

export function WorkforceManager(){
  const office=useOffice(),dialog=useRef<HTMLDialogElement>(null)
  const [data,setData]=useState<AiDirectory>(empty),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[token,setToken]=useState('')
  const [tab,setTab]=useState<'employees'|'providers'>('employees'),[employee,setEmployee]=useState<AiEmployee|null>(null),[provider,setProvider]=useState<AiProvider|null>(null),[models,setModels]=useState<string[]>([]),[notice,setNotice]=useState('')
  const [studio,setStudio]=useState(false),[search,setSearch]=useState('')
  const matches=models.filter(m=>m.toLowerCase().includes(search.toLowerCase().trim()))
  const close=()=>{office.aiOpen=false;office.emit()}
  async function refresh(signal?:AbortSignal){setLoading(true);setError('');try{setData(await aiRequest<AiDirectory>('','','GET',undefined,signal))}catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:'Tidak dapat memuat karyawan AI.')}finally{if(!signal?.aborted)setLoading(false)}}
  useEffect(()=>{
    if(!office.aiOpen)return
    const abort=new AbortController();dialog.current?.showModal();void refresh(abort.signal)
    return ()=>{abort.abort();dialog.current?.close()}
  },[office.aiOpen])
  const canManage=data.managementEnabled&&token.length>=20
  async function action(run:()=>Promise<unknown>,success:string){setBusy(true);setError('');setNotice('');try{await run();await refresh();setNotice(success);return true}catch(e){setError(e instanceof Error?e.message:'Perubahan gagal disimpan.');return false}finally{setBusy(false)}}
  function recruit(){setStudio(false);setSearch('');
    let spot={...SPAWN};const occupied=new Set([...office.players.values()].map(p=>`${p.x},${p.y}`))
    outer:for(let d=0;d<8;d++)for(let y=Math.max(0,SPAWN.y-d);y<Math.min(MAP_H,SPAWN.y+d+1);y++)for(let x=Math.max(0,SPAWN.x-d);x<Math.min(MAP_W,SPAWN.x+d+1);x++)if(!isBlocked(x,y)&&!occupied.has(`${x},${y}`)){spot={x,y};break outer}
    setEmployee({id:'',name:'',role:'Asisten kerja',instructions:'Bantu menyusun pekerjaan, menjawab pertanyaan dan memberikan hasil yang jelas. Tanyakan informasi yang kurang sebelum membuat asumsi penting.',providerId:data.providers[0]?.id??'',model:'',look:defaultLook,...spot,enabled:true});setModels([]);setError('')
  }
  async function loadModels(id:string){setBusy(true);setError('');try{const result=await aiRequest<{models:string[]}>(`/providers/${encodeURIComponent(id)}/models`,token);setModels(result.models);if(!result.models.length)setNotice('Daftar model kosong. Masukkan ID model secara manual.')}catch(e){setError(e instanceof Error?e.message:'Tidak dapat membaca model.')}finally{setBusy(false)}}
  if(!office.aiOpen)return null
  const desks=OFFICE_DESKS.filter(d=>d.active!==false)
  return createPortal(<dialog ref={dialog} className="ai-dialog" onCancel={e=>{e.preventDefault();close()}} onClose={close} aria-labelledby="ai-title">
    <section className="modal ai-workforce">
      <header className="ai-header"><div className="ai-brand"><span className="ai-brand-icon"><Zap size={22}/></span><div><span className="ai-eyebrow">OPERRA WORKFORCE</span><h2 id="ai-title">Tim manusia. Rekan AI.</h2><p>Keahlian berbeda, satu ruang kerja.</p></div></div><button className="icon-btn" aria-label="Tutup karyawan AI" onClick={close}><X/></button></header>
      <div className="ai-tabs"><button aria-pressed={tab==='employees'} onClick={()=>{setTab('employees');setProvider(null)}}><Users size={17}/> Karyawan <span>{data.employees.length}</span></button><button aria-pressed={tab==='providers'} onClick={()=>{setTab('providers');setEmployee(null)}}><Settings size={17}/> Koneksi model <span>{data.providers.length}</span></button><button className="ai-reload" aria-label="Muat ulang karyawan AI" disabled={loading||busy} onClick={()=>void refresh()}><RotateCw size={16}/></button></div>
      <div className="ai-content">
        <aside className="ai-directory">
          <div className="ai-list-heading"><strong>{tab==='employees'?'Karyawan AI':'Provider'}</strong><button className="ai-add" disabled={busy} onClick={()=>tab==='employees'?recruit():setProvider({id:'',name:'9Router',kind:'openai',...preset.openai})}><Plus size={15}/>{tab==='employees'?'Rekrut':'Tambah'}</button></div>
          {loading&&<p className="ai-muted" role="status">Memuat tim…</p>}
          {tab==='employees'?data.employees.map(e=>{const live=office.players.get(e.id);return <button key={e.id} className={`ai-person ${employee?.id===e.id?'is-selected':''}`} onClick={()=>{setEmployee({...e});setStudio(false);setSearch('');setModels([]);setError('')}}><LetterAvatar name={e.name} size={36}/><div><strong>{e.name}<span className="ai-badge">AI</span></strong><span>{e.role}</span><small className={live?.status==='busy'?'is-working':''}>{!e.enabled?'Dijeda':live?.status==='busy'?'Sedang berpikir':live?'Siap diajak kerja':'Menunggu koneksi kantor'}</small></div></button>}):data.providers.map(p=><button key={p.id} className={`ai-person ${provider?.id===p.id?'is-selected':''}`} onClick={()=>setProvider({...p})}><span className="ai-provider-icon"><Zap size={18}/></span><div><strong>{p.name}</strong><span>{p.kind==='openai'?'OpenAI compatible':p.kind==='anthropic'?'Anthropic Messages':'Gemini'}</span></div></button>)}
          {!loading&&(tab==='employees'?data.employees:data.providers).length===0&&<div className="ai-list-empty"><Zap size={26}/><h3>{tab==='employees'?'Rekan baru, kemungkinan baru.':'Hubungkan model pilihanmu.'}</h3><p>{tab==='employees'?'Beri nama, peran, dan model pada karyawan AI pertamamu.':'9Router, OpenAI, Claude, Gemini, atau gateway yang kompatibel.'}</p></div>}
        </aside>
        <main className="ai-editor">
          {!data.managementEnabled&&<div className="ai-setup"><strong>Siapkan akses pengelola</strong><p>Isi <code>OPERRA_AI_ADMIN_TOKEN</code> minimal 20 karakter di file <code>.env</code> pada root proyek, lalu restart <code>pnpm dev</code>. Gunakan nilainya pada kolom di bawah.</p></div>}
          <label className="ai-token">Akses pengelola<input type="password" autoComplete="off" spellCheck={false} placeholder="Token administrator AI" value={token} onChange={e=>setToken(e.target.value)}/><small>Token hanya berada di memori sesi ini.</small></label>
          {error&&<div className="ai-error" role="alert">{error}<button onClick={()=>void refresh()} disabled={loading||busy}>Coba muat ulang</button></div>}
          {notice&&<div className="ai-success" role="status"><Check size={15}/>{notice}</div>}
          {tab==='employees'&&employee?.id&&<div className="ai-tabs ai-mode">
            <button aria-pressed={!studio} onClick={()=>setStudio(false)}>Profil</button>
            <button aria-pressed={studio} onClick={()=>setStudio(true)}>Studio tugas</button>
          </div>}
          {tab==='employees'&&employee?.id&&studio?<Studio key={employee.id} employee={data.employees.find(e=>e.id===employee.id)??employee} token={token}/>:tab==='employees'&&employee?<form className="ai-form" onSubmit={async e=>{e.preventDefault();if(isBlocked(employee.x,employee.y)){setError('Posisi ini terhalang furnitur. Pilih kursi atau area kosong.');return}if(await action(()=>aiRequest('/employees',token,'POST',employee),'Karyawan AI tersimpan.'))setEmployee(null)}}>
            <div className="ai-form-title"><div><h3>{employee.id?'Profil karyawan':'Rekrut karyawan AI'}</h3><p>Peran dan instruksi menentukan cara ia membantu.</p></div>{employee.id&&<button type="button" className="ai-chat" onClick={()=>{close();openConversation(employee.id)}}><MessageCircle size={16}/>Chat</button>}</div>
            <div className="ai-grid"><label>Nama<input required maxLength={32} placeholder="Contoh: Nara" value={employee.name} onChange={e=>setEmployee({...employee,name:e.target.value})}/></label><label>Jabatan<input required maxLength={64} placeholder="Contoh: Product researcher" value={employee.role} onChange={e=>setEmployee({...employee,role:e.target.value})}/></label></div>
            <label>Instruksi kerja<textarea rows={4} maxLength={16000} value={employee.instructions} onChange={e=>setEmployee({...employee,instructions:e.target.value})}/><small>Keahlian, gaya komunikasi, dan hasil yang kamu harapkan.</small></label>
            <div className="ai-grid"><div className="ai-field"><span>Provider</span><Dropdown label="Provider karyawan AI" value={employee.providerId} options={data.providers.map(p=>({value:p.id,label:p.name}))} onChange={id=>{setEmployee({...employee,providerId:id,model:''});setModels([])}}/></div><label>ID model<input required maxLength={200} placeholder="ID model dari provider" value={employee.model} onChange={e=>setEmployee({...employee,model:e.target.value})}/></label></div>
            <div className="ai-model-row"><button type="button" className="btn btn-ghost" disabled={!employee.providerId||!canManage||busy} onClick={()=>void loadModels(employee.providerId)}><RotateCw size={14}/>Muat model</button>{models.length>0&&<><input aria-label="Cari model" placeholder="Cari Muse, Claude, GPT, Gemini..." value={search} onChange={e=>setSearch(e.target.value)}/>{matches.length>0&&<Dropdown label="Model tersedia" value={employee.model} options={matches.map(m=>({value:m,label:m}))} onChange={model=>setEmployee({...employee,model})}/>}<small>{matches.length} dari {models.length} model tersedia</small></>}</div>
            {!data.providers.length&&<p className="ai-muted">Tambahkan koneksi model pada tab Koneksi model terlebih dahulu.</p>}
            <div className="ai-avatar-row"><div className="ai-avatar-preview"><AvatarPreview look={employee.look} size={132}/></div><div><div className="ai-field"><span>Karakter</span><Dropdown label="Karakter karyawan AI" value={employee.look.model??'studio-man'} options={[{value:'studio-man',label:'Male'},{value:'studio-woman',label:'Female'}]} onChange={model=>setEmployee({...employee,look:{...employee.look,model:model as 'studio-man'|'studio-woman'}})}/></div><div className="ai-field"><span>Outfit formal</span><Dropdown label="Outfit karyawan AI" value={employee.look.outfit??'oxford'} options={[{value:'oxford',label:'Oxford shirt'},{value:'executive',label:'Navy suit'},{value:'charcoal',label:'Charcoal suit'},{value:'sand',label:'Sand blazer'}]} onChange={outfit=>setEmployee({...employee,look:{...employee.look,outfit:outfit as NonNullable<AiEmployee['look']['outfit']>}})}/></div></div></div>
            <div className="ai-field"><span>Tempat kerja</span><Dropdown label="Meja karyawan AI" value={desks.find(d=>d.chairTile[0]===employee.x&&d.chairTile[1]===employee.y)?.id??'free'} options={[{value:'free',label:`Area kerja (${employee.x}, ${employee.y})`},...desks.map(d=>({value:d.id,label:d.displayName,disabled:!!getDeskClaim(d.id)||[...office.players.values()].some(p=>p.id!==employee.id&&p.x===d.chairTile[0]&&p.y===d.chairTile[1])}))]} onChange={id=>{const d=desks.find(d=>d.id===id);if(d)setEmployee({...employee,x:d.chairTile[0],y:d.chairTile[1]})}}/></div>
            <label className="ai-checkbox"><input type="checkbox" checked={employee.enabled} onChange={e=>setEmployee({...employee,enabled:e.target.checked})}/>Hadir di kantor dan menerima pesan</label>
            <footer className="ai-form-actions">{employee.id&&<button type="button" className="ai-delete" disabled={!canManage||busy} onClick={async()=>{if(await action(()=>aiRequest('/employees/'+encodeURIComponent(employee.id),token,'DELETE'),'Karyawan AI dihapus.'))setEmployee(null)}}><Trash2 size={15}/>Hapus</button>}<button className="btn btn-primary" disabled={!canManage||busy||!employee.providerId}>{busy?'Menyimpan…':'Simpan karyawan'}</button></footer>
          </form>:tab==='providers'&&provider?<form className="ai-form" onSubmit={async e=>{e.preventDefault();if(await action(()=>aiRequest('/providers',token,'POST',provider),'Koneksi provider tersimpan.'))setProvider(null)}}>
            <div className="ai-form-title"><div><h3>Koneksi model</h3><p>Satu koneksi dapat dipakai beberapa karyawan.</p></div></div>
            <label>Nama koneksi<input required maxLength={80} value={provider.name} onChange={e=>setProvider({...provider,name:e.target.value})}/></label>
            <div className="ai-field"><span>Protokol API</span><Dropdown label="Protokol provider AI" value={provider.kind} options={[{value:'openai',label:'OpenAI compatible · 9Router / gateway'},{value:'anthropic',label:'Anthropic · Claude'},{value:'gemini',label:'Google · Gemini'}]} onChange={kind=>setProvider({...provider,kind:kind as ProviderKind,...preset[kind as ProviderKind]})}/></div>
            <label>Base URL<input required type="url" placeholder="http://127.0.0.1:20128/v1" value={provider.baseUrl} onChange={e=>setProvider({...provider,baseUrl:e.target.value})}/><small>Untuk OpenAI langsung: https://api.openai.com/v1</small></label>
            <label>Nama environment variable API key<input maxLength={100} spellCheck={false} placeholder="NINE_ROUTER_API_KEY" value={provider.apiKeyEnv} onChange={e=>setProvider({...provider,apiKeyEnv:e.target.value})}/><small>Isi nama variabelnya. Simpan nilai API key di .env server. Kosongkan bila gateway lokal tidak memerlukan key.</small></label>
            <div className="ai-setup"><strong>Bebas memilih model</strong><p>Gemini, Claude, GPT, atau model lain dapat memakai satu gateway 9Router. Muse dapat ditambahkan jika tersedia endpoint API yang kompatibel.</p></div>
            <footer className="ai-form-actions">{provider.id&&<button type="button" className="ai-delete" disabled={!canManage||busy} onClick={async()=>{if(await action(()=>aiRequest('/providers/'+encodeURIComponent(provider.id),token,'DELETE'),'Koneksi dihapus.'))setProvider(null)}}><Trash2 size={15}/>Hapus</button>}<button className="btn btn-primary" disabled={!canManage||busy}>{busy?'Menyimpan…':'Simpan koneksi'}</button></footer>
          </form>:<div className="ai-welcome"><span><Users size={30}/></span><h3>Bangun tim dengan keahlian yang tepat.</h3><p>Pilih karyawan atau koneksi untuk mengatur detailnya. Setelah hadir di kantor, ajak AI berdiskusi melalui pesan langsung.</p><div className="ai-capability"><Check size={15}/>Buka Studio tugas dari profil untuk membuat video, promosi, SOP, atau analisis.</div><small>Versi ini belum menjalankan kode, membuka file, atau melakukan tindakan eksternal.</small></div>}
        </main>
      </div>
    </section>
  </dialog>,document.body)
}
