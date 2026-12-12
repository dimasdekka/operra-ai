export function download(blob: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}

export function frame(canvas: HTMLCanvasElement, lines: string[], brand: string, time: number) {
  const ctx = canvas.getContext('2d')!
  const index = Math.min(Math.floor(time), lines.length - 1)
  const progress = time - index
  const bg = ctx.createLinearGradient(0, 0, 720, 1280)
  bg.addColorStop(0, '#101931')
  bg.addColorStop(1, index % 2 ? '#473174' : '#174965')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 720, 1280)
  const glow = ctx.createRadialGradient(530, 390, 0, 530, 390, 510)
  glow.addColorStop(0, '#99efff55')
  glow.addColorStop(1, '#abaaff00')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 720, 1280)
  ctx.strokeStyle = '#ffffff38'
  for (let n = 0; n < 4; n++) {
    ctx.beginPath()
    ctx.arc(625, 270 + 65 * Math.sin(time * 2), 140 + n * 42, 0, 2 * Math.PI)
    ctx.stroke()
  }
  ctx.fillStyle = '#b4f6ed'
  ctx.font = 'bold 26px sans-serif'
  ctx.fillText(brand, 60, 140, 590)
  ctx.fillText(String(index + 1).padStart(2, '0') + '   /   ' + lines.length, 60, 1090)
  ctx.fillRect(60, 1130, 600 * time / lines.length, 6)
  ctx.save()
  ctx.fillStyle = 'white'
  ctx.font = 'bold 58px sans-serif'
  const rows = ['']
  for (const word of (lines[index] || '').split(/\s+/)) {
    const next = (rows[rows.length - 1] + ' ' + word).trim()
    if (ctx.measureText(next).width > 600 && rows.at(-1)) rows.push(word)
    else rows[rows.length - 1] = next
  }
  const enter = Math.min(1, progress * 5)
  ctx.globalAlpha = 0.25 + enter * 0.75
  const height = Math.min(76, 720 / rows.length)
  ctx.scale(1, height / 76)
  rows.forEach((row, i) => ctx.fillText(row, 60, (660 + 50 * (1 - enter) ** 3) * 76 / height + (i - (rows.length - 1) / 2) * 76, 600))
  ctx.restore()
}

export async function record(canvas: HTMLCanvasElement, lines: string[], brand: string, signal: AbortSignal, update: (n:number)=>void) {
  if (!window.MediaRecorder || !canvas.captureStream) throw Error('Gunakan Chrome atau Edge untuk ekspor video.')
  const mimeType = ['video/webm;codecs=vp8','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported(t))
  if (!mimeType) throw Error('Format video tidak didukung browser ini.')
  const stream = canvas.captureStream(30)
  try {
    const recorder = new MediaRecorder(stream, {mimeType, videoBitsPerSecond: 3000000})
    const chunks: Blob[] = []
    await new Promise<void>((resolve,reject)=>{
      let timer: number
      const stop = () => {
        clearInterval(timer)
        if (recorder.state !== 'inactive') recorder.stop()
      }
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
      recorder.onerror = () => { stop(); reject(Error('Perekaman gagal.')) }
      recorder.onstop = () => { signal.removeEventListener('abort',stop); resolve() }
      recorder.start(1000)
      const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack
      frame(canvas, lines, brand, 0)
      track.requestFrame?.()
      signal.addEventListener('abort',stop,{once:true})
      let elapsed = 0
      let previous = performance.now()
      timer = window.setInterval(()=>{
        const now = performance.now()
        elapsed += Math.min(200, now - previous)
        previous = now
        const t = elapsed/3000
        frame(canvas, lines, brand, Math.min(t,lines.length))
        track.requestFrame?.()
        update(Math.min(100,Math.floor(t/lines.length*100)))
        if (t >= lines.length) stop()
      }, 1000/30)
    })
    if (signal.aborted) return
    if (!chunks.length) throw Error('Video kosong. Coba rekam kembali.')
    download(new Blob(chunks,{type:mimeType}),mimeType.includes('mp4')?'promo.mp4':'promo.webm')
  } finally {
    stream.getTracks().forEach(track=>track.stop())
  }
}
