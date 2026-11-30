"use client"
import type { AvatarLook } from "../../../shared/protocol"
import { Mic, MicOff, Video, VideoOff } from "../common/icons"
import { useEffect, useRef, useState } from "react"
import { appearance } from "../../avatar/appearance"
import { AvatarEditor } from "../avatar/AvatarEditor"
import { CharacterStage } from "../../scene/CharacterStage"
import { readProfile, returningProfile, saveProfile } from "../../services/profile"

export function JoinScreen({
  onJoin,
}: {
  onJoin: (p: { name: string; role: string; look: AvatarLook; stream: MediaStream | null }) => void
}) {
  const [name, setName] = useState("")
  const [role, setRole] = useState("")
  const [look, setLook] = useState<AvatarLook | null>(null)
  const [step, setStep] = useState<"returning" | "avatar" | "media">(()=>returningProfile()?'returning':'avatar')
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [mic, setMic] = useState(true)
  const [cam, setCam] = useState(true)
  const [mediaError, setMediaError] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const ownedStream = useRef<MediaStream | null>(null)
  const handedOff = useRef(false)
  useEffect(() => () => { if (!handedOff.current) ownedStream.current?.getTracks().forEach(t => t.stop()) }, [])

  useEffect(() => {
    const p = readProfile()
    setName(typeof p.name==='string'?p.name:"")
    setRole(typeof p?.role === "string" ? p.role : "")
    setLook(returningProfile()?.look??appearance({model:"studio-man",skin:"#dfb58e",hair:"#49372a",hairStyle:0,shirt:"#7e9c83",pants:"#39494a",shoes:"#443d36"}))
  }, [])

  useEffect(() => {
    if (step !== "media") return
    setMediaError(null)
    let cancelled = false
    if (!navigator.mediaDevices?.getUserMedia) { setMediaError("Camera and microphone are unavailable. You can join without them."); return }
    navigator.mediaDevices
      .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: { width: 640, height: 360 } })
      .then((s) => {
        if (cancelled) s.getTracks().forEach((t) => t.stop())
        else { ownedStream.current = s; setStream(s) }
      })
      .catch(() => setMediaError("Camera and microphone are blocked. You can still join and enable them later."))
    return () => {
      cancelled = true
      if (!handedOff.current) { ownedStream.current?.getTracks().forEach(t => t.stop()); ownedStream.current = null; setStream(null) }
    }
  }, [step])

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream
  }, [stream, cam])

  useEffect(() => {
    stream?.getAudioTracks().forEach((t) => (t.enabled = mic))
  }, [mic, stream])
  useEffect(() => {
    stream?.getVideoTracks().forEach((t) => (t.enabled = cam))
  }, [cam, stream])

  if (!look) return <div className="join-screen" />

  const trimmed = name.trim()

  const finish = () => {
    saveProfile({name:trimmed,role:role.trim(),look,setupComplete:true})
    // A disabled camera is stopped so the device light turns off.
    if (stream && !cam) {
      for (const t of stream.getVideoTracks()) {
        t.stop()
        stream.removeTrack(t)
      }
    }
    handedOff.current = true
    onJoin({ name: trimmed, role: role.trim(), look, stream })
  }

  return (
    <div className={`join-screen ${step==='returning'?'is-returning':''}`}>
      <div className="join-card">
        <header className="join-header">
          <span className="brand-mark" aria-hidden>
            O
          </span>
          <span className="brand-name">OPERRA <small>THE 3D OFFICE</small></span>
          {step!=='returning'&&<ol className="join-steps" aria-label="Steps">
            <li className={step === "avatar" ? "is-active" : ""}>1. Avatar</li>
            <li className={step === "media" ? "is-active" : ""}>2. Camera &amp; mic</li>
          </ol>}
        </header>

        {step==='returning' ? <div className="returning-profile">
          <div className="returning-character"><CharacterStage look={look} diorama/></div>
          <span className="returning-eyebrow">PROFIL TERSIMPAN</span>
          <h1 className="join-title">Sampai jumpa lagi, {trimmed}.</h1>
          <p>Karakter dan outfit kamu sudah siap. Masuk kembali kapan saja.</p>
          <button type="button" className="btn btn-primary" onClick={finish}>Masuk kantor</button>
          <div className="returning-options"><button className="btn btn-ghost" onClick={()=>setStep('avatar')}>Ubah profil</button><button className="btn btn-ghost" onClick={()=>setStep('media')}>Atur kamera &amp; mikrofon</button></div>
          <small>Saat reload, kamu langsung masuk dengan profil ini.</small>
        </div> : step === "avatar" ? (
          <>
            <h1 className="join-title">Siapkan profil kantormu.</h1>
            <p className="join-setup-note">Cukup sekali. Karakter dan outfit ini akan dipakai saat kamu kembali.</p>
            <AvatarEditor look={look} onChange={setLook} name={trimmed || "You"} />
            <form
              className="join-footer join-identity"
              onSubmit={(e) => {
                e.preventDefault()
                if (trimmed) setStep("media")
              }}
            >
              <label className="field grow">
                <span className="field-label">Name</span>
                <input
                  className="input"
                  value={name}
                  maxLength={32}
                  autoFocus={window.matchMedia("(min-width: 769px)").matches}
                  placeholder="What should people call you?"
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className="field grow">
                <span className="field-label">Role <span className="join-optional">(optional)</span></span>
                <input className="input" value={role} maxLength={48} placeholder="e.g. Designer, Developer" onChange={(e) => setRole(e.target.value)} />
              </label>
              <button className="btn btn-primary" disabled={!trimmed}>
                Next
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className="join-title">Check your hair and audio before going in</h1>
            <div className="media-check">
              <div className="media-preview">
                {stream && cam ? (
                  <video ref={videoRef} autoPlay playsInline muted className="mirror" />
                ) : (
                  <CharacterStage look={look} diorama />
                )}
                <div className="media-preview-name">{trimmed}</div>
                <div className="media-toggles">
                  <button
                    type="button"
                    className={`round-btn ${mic ? "" : "is-off"}`}
                    aria-label={mic ? "Mute microphone" : "Unmute microphone"}
                    onClick={() => setMic(!mic)}
                    disabled={!stream}
                  >
                    {mic ? <Mic size={18} /> : <MicOff size={18} />}
                  </button>
                  <button
                    type="button"
                    className={`round-btn ${cam ? "" : "is-off"}`}
                    aria-label={cam ? "Turn camera off" : "Turn camera on"}
                    onClick={() => setCam(!cam)}
                    disabled={!stream}
                  >
                    {cam ? <Video size={18} /> : <VideoOff size={18} />}
                  </button>
                </div>
              </div>
              {mediaError && <p className="hint warn">{mediaError}</p>}
            </div>
            <div className="join-footer">
              <button type="button" className="btn btn-ghost" onClick={() => setStep("avatar")}>
                Back
              </button>
              <button type="button" className="btn btn-primary" onClick={finish} autoFocus>
                Join the office
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
