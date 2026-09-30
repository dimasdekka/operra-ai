# Operra — handoff lengkap untuk AI berikutnya

Delivery cleanup: only the final clean-edges full-length MP4 is retained.
Obsolete renders/previews, raw frame dumps, unused capture assets and inactive
recreated scene code were removed. All inputs used by the active Remotion
composition remain. Earlier statements that old MP4s are retained are historical.
User requested recommitting without video: final MP4, delivery outputs, motion
clips, cached voice and ambient audio remain local and are excluded from Git.
Source and lightweight UI captures remain versioned. Local tooling, graph
exports, demo databases and compiler caches are also ignored.

Latest delivery supersedes the scrollbar-only version below:
`video-demo/out/operra-ai-jury-demo-clean-edges.mp4`. Oversized landing cleanup
no longer cuts the chat input. Intro/outro were rerendered; audio and middle
content remain unchanged. 1080p30, exactly 480-second video, full decode passed;
final opening/closing frames visually checked. Source regression check added.
QA: `video-demo/out/clean-edges-final-qa.json`.

Latest video delivery: `video-demo/out/operra-ai-jury-demo-no-scrollbar.mp4`.
Captured right-side scrollbar is hidden via a narrow video edge cleanup, also
present in Remotion source. Actual website scrolling/CSS, UI content, framing
and audio are unchanged. H.264 1080p30, 480-second video, full decode passed.
QA report: `video-demo/out/no-scrollbar-final-qa.json`. Earlier outputs retained.

## Latest video refresh — 30 September 2026

The user reopened a usable browser tab. The old URL-policy capture blocker below
is historical. All active captures now use the actual latest 1px card UI at a
1600×900 viewport. Browser motion, native dimensions and five revised AssemblyAI
English narration segments were refreshed. Care/Collect visual stills were
reviewed; all 32 scene stills rendered successfully. No zoom/enlargement returns.

New output: `video-demo/out/operra-ai-jury-demo-refreshed.mp4`.
Render completed. Final MP4 is H.264 1920×1080, 30fps, exactly 480 seconds
of video (480.064-second AAC/container padding), 49,542,918 bytes. Full decode
passed. Final encoded Care, Collect and Sales proof frames were visually checked.
Metadata/hash/proof timestamps: `video-demo/out/refreshed-final-qa.json`.
Narration/source integrity, video typecheck and audio QA passed (32 non-silent
clips, zero clipped samples). Timeline is 480 seconds at 30fps.

Current capture limitations: Open Demo text guide cannot reach its AI provider;
Care refund lookup is temporarily unavailable. The refreshed narration explicitly
states these limitations instead of simulating success. Collect's synthetic
customer commitment was accepted through the real portal/staff UI; balance stays
USD 14,800. Sales follow-up remains a saved record, not external outreach.
See `video-demo/PRODUCTION.md` for current and historical production details.

## Internal workflow card separation — 30 September 2026, latest

Latest user adjustment: reduce structural card outlines from 2px to 1px across
explicit panels, shared rounded panels and legacy console cards. Keep shadows,
surface colors, contrast tokens, inset wells and control/focus styling unchanged.
The 2px descriptions below are historical; new video captures must use 1px cards.

Further card audit: stronger light outline token (#788571, at least 3:1 against
white), stronger layered panel shadows in both palettes, 2px structural borders.
Overview department panels, Care inbox, configuration form and member cards now
use explicit solid surfaces too. Collect task cards, Sales follow-up and member
history use inset wells instead of stacking heavy shadows inside another card.
Alerts and interaction controls are excluded from structural-card treatment.
Final web typecheck and all 16 tests pass; scoped diff whitespace check passes.
Graphify code update completed (2552 nodes, 5928 edges); community names were
partially regenerated from hubs, not re-labeled by an LLM.
User requested the eight-minute video be remade using these changes. Recapture
is still blocked by the existing in-app browser error page/URL policy; do not
render old footage and claim it includes current styles. Local servers restarted
at web port 3004 and API port 8004 against the isolated video demo database.

User requested clearer cards inside the actual project, specifically Collect's
Customer responses. Explicit solid `operra-panel` surfaces now use 2px semantic
borders and layered shadows. Customer reviews sit on a contrasting review lane;
saved replies use a separate inset surface, and Accepted/Declined have semantic
status badges. Collect queue/invoice/detail, Sales list/detail and customer portal
panels share the treatment. Customer request-history items are individually separated.
Business actions, permissions and payment balances are unchanged.
Web typecheck and 15 tests pass (including three source/CSS regression tests).
`graphify update .` completed. Live browser visual QA and refreshed video captures
remain pending; the interim clean MP4 does not contain these latest internal styles.
Current video output is `video-demo/out/operra-ai-jury-demo-clean.mp4`; older output
claims below are historical. See `video-demo/PRODUCTION.md` for verification limits.

## Video demo — 30 September 2026

**Revisi presentasi juri aktif:** user menolak format slideshow/capture berkedip.
Target terbaru `video-demo/out/operra-ai-jury-demo.mp4`: bingkai macOS hampir penuh
layar, tanpa gap pillarbox/label provenance bawah; transisi overlap 18 frame,
camera/pan halus, serta clip capture UI asli untuk aurora landing, chat guide,
jawaban guide Collect dan pengetikan Knowledge Base. Ini capture pendek yang
diedit/diinterpolasi, bukan klaim rekaman kontinu 8 menit. Narasi tetap AssemblyAI
Inggris 480 detik, dijadwalkan terpisah agar overlap visual tidak menggeser suara.
Care masih gagal akses model seperti sebelumnya; tidak ada outcome yang dipalsukan.
`video-demo/out/jury-motion-preview.mp4` hanya preview bergerak 12 detik.
**Revisi juri selesai:** `operra-ai-jury-demo.mp4` 164.552.543 byte, H.264 1080p30,
video tepat 480 detik, AAC stereo 48kHz (padding container 64ms). Typecheck,
narasi/timeline, source UI asli, kompensasi 31 transisi overlap, dan decode MP4 penuh
lulus. Frame MP4 final 00:36/05:46 diperiksa. Ini file terbaru yang harus diberikan,
bukan versi slideshow `operra-ai-real-project-demo.mp4`. Tidak ada push/deployment.

**Revisi UI asli:** user menolak video lama karena layar dibuat ulang. Composition
aktif sekarang memakai capture browser aplikasi Next.js asli melalui
`video-demo/src/realShots.ts`, tanpa fallback UI rekaan. Target baru:
`video-demo/out/operra-ai-real-project-demo.mp4`. Jangan kirim MP4 lama di bawah.
Narasi AssemblyAI Inggris sudah disesuaikan (1.232 kata, tepat 480 detik).
Collect terbukti lewat UI customer → review staff → Accepted kembali di portal;
saldo tetap USD 14.800. Care berhasil identifikasi dan menyimpan pertanyaan ke
inbox, tetapi refund lookup gagal karena akses model business tools ditolak akun
AssemblyAI. Video mengungkapkan batas ini, bukan memalsukan refund/handoff sukses.
Capture memakai DB sintetis terisolasi; tidak mengubah subscription atau production.
Status render/QA revisi dicatat di `video-demo/PRODUCTION.md`.
**Revisi selesai:** MP4 baru 58.164.074 byte, H.264 1080p30, tepat 480 detik video
(container 480,064 detik karena padding AAC). Semua 32 scene capture asli ditinjau;
typecheck, timeline/narasi, audio PCM dan decode MP4 penuh lulus. Subtitle tetap
estimasi waktu. Tidak ada push/deployment. Versi lama tetap artefak historis ditolak.

Video 8 menit selesai di `video-demo/out/operra-ai-hackathon-demo.mp4`:
H.264 1080p30, audio Inggris AssemblyAI, 32 scene dari landing/Open Demo hingga
Care, Collect, Sales dan akses anggota. Sumber dan batas bukti ada di
[`video-demo/PRODUCTION.md`](../video-demo/PRODUCTION.md). Ini walkthrough UI
animasi berbasis data sintetis, bukan rekaman layar mentah. Collect/Sales memakai
bukti API lokal; dialog Care ilustratif. Typecheck, pemeriksaan timeline/audio PCM,
frame semua scene dan decode MP4 penuh lulus. Subtitle memakai estimasi waktu per
frasa; review pendengaran/sinkronisasi manusia masih disarankan sebelum submission.
Output render diabaikan Git. Tidak ada deployment atau push dari pekerjaan video.

> **Urutan baca terbaru (auth membership v2):** mulai dari
> [PROJECT_EXECUTION_PLAN.md](PROJECT_EXECUTION_PLAN.md), lalu
> bagian bukti OP-04 di dokumen tersebut dan [M0_EXECUTION_REPORT.md](M0_EXECUTION_REPORT.md)
> untuk bukti baseline/browser. Dokumen ini
> menyimpan snapshot historis; angka tes, daftar tab dan prioritas lama di bawah
> bukan status eksekusi terkini. Startup menjalankan migrasi/backfill dan pemeriksaan
> konsistensi; tidak reset/seed otomatis. Seed tetap eksplisit.

**Titik lanjut aktual:** migration v3 menyimpan promise/dispute terpisah dan
menulisnya atomik bersama action/status/review. View v4 kini membaca lifecycle aktif
untuk list/detail/task/portal; legacy status tetap ditulis untuk consistency checks.
Enam capability eksplisit kini menjaga 18 endpoint HTTP staff Collect dan ownership/
konfirmasi voice; policy Finance/Executive, department dan ID company/user diperiksa.
Auth v2 kini menyimpan membership/profil sebagai sumber sesi; registrasi hanya saat
login demo berhasil, tidak saat startup. API Executive list/disable/enable sudah ada,
dengan revision, idempotency, audit dan revoke semua sesi saat disable. Enable tidak
menghidupkan sesi lama. Upgrade dari v1 meminta login ulang. UI Members kini tersedia
untuk Executive, dengan pencarian, review dua langkah, alasan audit dan recovery konflik.
Lanjutkan invite, role editor dan identitas produksi; koneksi voice/SSE aktif belum otomatis putus.
Bukti backend terbaru: rerun 29 September, 437 passed (71,32 detik).
Browser 29 September pada DB sintetis membuktikan disable menolak login, enable
memulihkan login baru, Finance ditolak dari Members, serta konflik dua tab ditangani.
Typecheck dan 12 tes frontend lulus. Build awal dihentikan setelah lebih dari tujuh
menit compile dan sekitar 10 GB RAM; blocker ini kini tertutup: optimizePackageImports
Phosphor menurunkan entri trace 4.541 → 118, compile 23,4 detik. Rerun build exit 0
(compile 15 detik, 13 halaman statis), smoke HTTP server produksi lokal lulus.
Lihat rencana utama untuk bukti dan batas acceptance UI sebelum melanjutkan invite.
Browser dispute/reply/reopen dua pihak sebelumnya lulus
pada DB sintetis v4, bukan kesiapan pilot atau seluruh matriks UI. Backup dan periksa
riwayat sebelum startup pada DB lama; drift/riwayat ambigu ditolak tanpa repair.
Daftar kekurangan lengkap dan urutannya ada pada checklist awal rencana utama.

Workspace navigation update: Sales detail uses BoardUI submenus Discovery, Voice,
Follow-up, Activity. Collect uses Payment outcome, Voice, Tasks, Activity. Panels
stay mounted while switching tabs to preserve unsaved input and voice. Finance
task resolution now lives under Tasks; Activity links there instead of embedding
action forms throughout the history.

Update 22 September 2026: user requirements and verified limits are recorded in
`graphify-out/OPERRA_CONTEXT.md`. BoardUI's complete theme is now imported before
Operra overrides; primary workspace buttons use the editorial dark palette and
error colors are legible on light backgrounds. Shared AI errors now distinguish
authentication, usage limits, provider outage, timeout, and connection failure.
Collect/Sales refresh discards a selection when its record disappears. The web
test command explicitly lists its files to work with Windows shells.

Verification today: 170 existing backend tests passed; generic real text model
completion and provider voice greeting audio succeeded. Live Care business-tool
testing was blocked by automatic approval review (seeded customer/order data
would be sent externally). Browser microphone and real business-tool completion
are therefore still unverified. Do not infer their success from unit tests.

Snapshot: **11 September 2026, Asia/Jakarta**. Dokumen ini menjelaskan kondisi
working tree, bukan klaim bahwa seluruh fitur sudah selesai atau sudah di-deploy.
Tidak ada API key, token sesi, atau isi `.env` pribadi di dokumen ini.

## 1. Baca ini dahulu

Update 13 September: `/demo` adds a Care voice conversation beside live,
allowlisted tool-result panels. See `GUIDED_CARE_DEMO.md`. It reuses the existing
voice stack; it is not a separate presenter AI or browser-control system.

Operra dibuat untuk **AssemblyAI Voice Agent Hackathon**. Tujuannya membuktikan
**percakapan suara → aksi bisnis yang terkontrol → hasil terlihat di dashboard**.
Jangan menghabiskan waktu lagi untuk redesign landing page tanpa kebutuhan nyata.

Keputusan terbaru pengguna:

- Lima agent adalah visi produk: Care, Recruit, Collect, Sales, Procure.
- Tiga jalur aktif sekarang **Care, Collect (Finance), Sales**; dikerjakan bertahap.
- Recruit dan Procure belum diimplementasikan. Jangan mengaktifkannya diam-diam.
- End customer tidak perlu akun Operra. Login untuk karyawan perusahaan klien.
- Data dan konfigurasi knowledge milik masing-masing perusahaan, bukan global.
- Business tools independen dari audio/voice provider; semua aksi harus diaudit.
- Gunakan Tailwind dan komponen BoardUI asli untuk UI operasional.
- Jangan mengganti kegagalan AI dengan jawaban scripted yang terlihat sukses.
- Jangan menyebut tugas internal sebagai email terkirim, uang diterima, kalender
  terjadwal, atau telepon tersambung jika integrasinya belum ada.
- Pertahankan perubahan working tree pengguna; banyak file belum committed.

Dokumen lama `PRD.md`, `ARCHITECTURE.md`, `DEMO_FLOW.md`, `HACKATHON_NOTES.md`
menyimpan visi dan urutan awal. Bagian tentang Recruit-first, Care-only,
PostgreSQL, telephony, statistik showcase, dan “complete MVP” bukan bukti kondisi
implementasi sekarang. Jika bertentangan, gunakan keputusan terbaru di atas,
kode aktual, dan hasil tes yang diverifikasi. Jangan menganggap roadmap sebagai
fitur yang sudah tersedia.

## 2. Konteks produk dan pengguna

Operra adalah platform B2B: perusahaan membeli/memakai Operra, lalu karyawannya
masuk ke workspace departemen sesuai role. Pelanggan perusahaan itu berinteraksi
dengan AI melalui portal publik atau embed tanpa login Operra.

Contoh: **Operra** adalah merek platform; **NovaTech** adalah perusahaan fiktif
yang menjadi tenant demo. `nova-tech` adalah tenant ID dan `novatech` slug URL.
Jangan mengganti seluruh NovaTech menjadi Operra karena keduanya berbeda peran.

Pola produk:

```text
Perusahaan klien
  ├─ karyawan login → role → workspace departemen → tindakan/approval
  ├─ knowledge/settings perusahaan → publish → konteks agent
  └─ pelanggan tanpa akun → portal/embed → sesi scoped → business tools
                                                ↓
                                    audit + hasil di workspace staf
```

Integrasi sistem bawaan klien adalah arah produk, tetapi belum ada konektor CRM,
ERP, accounting, telephony, ataupun sinkronisasi data perusahaan nyata. Saat ini
tools benar-benar membaca/menulis SQLite, tetapi record sumbernya **seed demo**.
“Tidak dummy” tidak boleh diterjemahkan menjadi mengarang integrasi eksternal.

## 3. Status nyata per fitur

| Area | Sudah ada | Belum / batasan |
|---|---|---|
| Care | Portal/embed tanpa login, matching pelanggan, tools order/refund/ticket/handoff, knowledge publish, audit, inbox staf, proxy managed voice | Penerimaan live mikrofon end-to-end belum terverifikasi; transfer telepon dan percakapan dengan staf manusia belum lengkap |
| Care chat | Adapter LLM Gateway, tool loop scoped, error eksplisit | Akses akun ke model tool-capable sebelumnya ditolak; perlu cek ulang akses provider |
| Collect | Invoice workspace, janji bayar, dispute, permintaan koreksi/follow-up/escalation; persistence dan audit | Belum telephony; tugas internal tidak dikirim keluar |
| Collect browser voice | Session API, proxy AssemblyAI, invoice-scoped tools, panel mikrofon dan approval staf | Sandbox browser; live microphone/provider acceptance belum diuji; proposal sementara di memori |
| Sales | Lead workspace, discovery manual/draft AI, browser voice draft + staff approval, scoring rules, follow-up internal, complete/cancel follow-up | Browser microphone/provider acceptance belum diuji; belum CRM, email, kalender, outbound call |
| Recruit / Procure | Label/placeholder produk dan role | Workflow belum dibangun |
| Login | Demo cookie auth, role gating, explicit continue untuk sesi aktif | Bukan provisioning/auth enterprise atau multi-tenant SaaS siap produksi |

Jangan menyebut tiga agent sudah voice end-to-end. Keberadaan class bridge atau
tes mock tidak berarti fitur sudah bisa dipakai di browser.

## 4. Stack dan struktur repository

Stack aktual: Next.js 15 + React 19 + TypeScript, Tailwind v4, BoardUI source-owned;
FastAPI + Python/Pydantic; **SQLite**, bukan PostgreSQL; SSE untuk aktivitas staf
dan WebSocket untuk audio. pnpm workspace, satu backend dan satu frontend.

```text
apps/
  api/
    app/
      main.py                     router registration dan startup
      config.py                   environment settings
      container.py                shared repository/executor/auth/sessions/events
      api/dependencies.py         cookie auth dan department guards
      api/routes/{auth,health}.py
      agents/registry.py          agent permissions dan allowed tools
      tools/{registry,executor,models,finance}.py
      events/bus.py               in-memory session/tenant event streams
      services/{auth,sessions}.py
      storage/sqlite.py           shared SQLite connection handling
      repositories/company.py    existing company/Care storage
      integrations/assemblyai/chat.py
      features/
        care/{routes,context,chat,flow,voice,voice_tools,tools}.py
        collect/{routes,repository,tools,voice,voice_tools}.py
        sales/{routes,repository,schemas,service,tools}.py
    tests/                        backend unit/integration tests
    scripts/                      optional real-provider smoke probes
    .env.example                  safe example, bukan secret sebenarnya
  web/
    src/app/                      Next routes, layout dan loading states
    src/features/
      auth/                       AuthProvider dan destination validation
      care/                       public experience, voice panel, inbox, settings
      collect/                    invoice workflow dan forms
      sales/                      discovery, follow-up dan forms
      voice/                      audio adapters
      workspace/                  role-aware shell dan department routing
      landing/                    marketing animations; bukan bukti real AI
    src/components/base/          installed BoardUI source
    src/styles/                   theme, semantic tokens, composite typography
    src/utils/cx.ts                class merge helper
    src/lib/{api-client,feature-http}.ts
    public/audio/pcm-capture.js    AudioWorklet capture/resampling
    tests/managed-voice.test.mjs   browser transport behavioral tests with mocks
packages/contracts/               shared TypeScript contracts
scripts/{dev,dev-ports}.mjs        local startup + conflict checks
scripts/dev-ports.test.mjs
docs/
```

Tidak semua file lama masih entrypoint utama. Khususnya
`features/voice/assemblyai-adapter.ts` adalah placeholder lama yang masih
`isSupported() === false`. Implementasi managed voice aktif berada di
`managed-voice-adapter.ts` + `care/live-voice-panel.tsx` + backend `care/voice.py`.
Jangan menyimpulkan voice tidak ada hanya dari placeholder tersebut; jangan pula
menghapus file legacy sebelum mencari import/pemakaiannya.

## 5. Cara menjalankan lokal

Requirement repo: **Node 20.20.2** (`.nvmrc`), pnpm **10.15.1**, Python **>=3.12**.
Beberapa tes selama pengerjaan dijalankan memakai bundled Node 24; itu bukan
perubahan pin project. Jangan mengandalkan Node global yang mungkin versi 18.

Dari root project, PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e "apps/api[test]"
pnpm install
```

Buat `apps/api/.env` berdasarkan contoh jika belum ada. **Jangan overwrite file
environment yang sudah berisi konfigurasi pengguna.** Lalu:

```powershell
pnpm dev
```

Startup menjalankan API 8000 dan Next 3000 serta memuat `apps/api/.env` untuk API.
Port harus tersedia; startup sekarang menolak konflik, bukan membiarkan Next
pindah ke 3001. Origin yang berbeda dapat membuat voice ditolak.
Backend startup ini tidak memakai `--reload`; restart terkontrol setelah edit
backend. Jangan memutus panggilan pengguna yang sedang berlangsung tanpa memberi
tahu. Jangan menjalankan dua Next terhadap `.next` yang sama.

Start terpisah bila perlu:

```powershell
# Terminal API
cd apps/api
..\..\.venv\Scripts\python.exe -m uvicorn app.main:app --env-file .env --port 8000

# Terminal frontend, dari root
pnpm dev:web
```

Web mengakses API melalui rewrite `/api/*` → `http://127.0.0.1:8000/*`.
Kedua server dibutuhkan untuk login. Next development melakukan kompilasi route
saat pertama dibuka, jadi latency pertama bukan ukuran performa production.
Jangan mengklaim server selalu hidup lintas sesi agent; cek HTTP terlebih dahulu.

### Environment yang dikenali kode

| Variable | Fungsi/default |
|---|---|
| `OPERRA_DATABASE_PATH` | SQLite path, default `operra.db`; relatif terhadap cwd backend |
| `OPERRA_WEB_ORIGIN` | Default `http://localhost:3000`; juga validasi WebSocket Origin |
| `OPERRA_AUTH_SECRET` | Secret penandatangan cookie; fallback lokal tidak layak production |
| `ASSEMBLYAI_API_KEY` | Backend-only provider credential |
| `ASSEMBLYAI_CHAT_MODEL` | Default kode `claude-sonnet-4-6`; perlu akses tool-capable model |
| `ASSEMBLYAI_DISCOVERY_MODEL` | Default kode `qwen3.5-4b-32k-fast`; Sales draft tanpa native tools |
| `OPERRA_API_URL` | Backend target untuk rewrite Next; default localhost:8000 |
| `NEXT_PUBLIC_API_URL` | Opsional HTTP client override; default `/api` |
| `OPERRA_BUILD_DIR` | Next output directory; default `.next` |

Nama/default model di atas adalah snapshot kode, bukan jaminan katalog atau akses
provider saat ini. Verifikasi dokumentasi vendor sebelum mengubah protocol/model.

## 6. Routes dan akun untuk pengujian

| URL frontend | Tujuan |
|---|---|
| `/` | Landing lima agent, illustrative animation |
| `/login` | Employee sign-in atau continue/switch akun aktif |
| `/care/novatech` | Customer portal, tanpa akun |
| `/embed/care/novatech` | Embeddable Care surface |
| `/workspace` | Entry overview; saat ini user dengan Care access dirender ke Care inbox |
| `/workspace/departments/customer-service` | Care inbox staf |
| `/workspace/departments/finance` | Collect invoice workspace |
| `/workspace/departments/sales` | Sales lead workspace |
| `/workspace/care-settings` | Konfigurasi agent perusahaan |
| `/workspace/care-knowledge` | Knowledge perusahaan |

Semua akun di bawah adalah seed publik lokal, password demo **`operra-demo`**:

- `anika@novatech.demo`: executive/all departments.
- `raka@novatech.demo`: Customer Service.
- `dimas@novatech.demo`: Finance.
- `arman@novatech.demo`: Sales.
- `sinta@novatech.demo`: HR placeholder.
- `laila@novatech.demo`: Procurement placeholder.

Care sample: **Maya Pranoto**, **ORD-4821** atau
`maya.pranoto@example.com`. Collect sample: **INV-8821**, **Atlas Studio**,
**PO-2048**, USD 14,800. Seed dates tetap; jangan mengarang deadline masa depan.
Database lokal mungkin sudah berisi hasil testing pengguna. Jangan reset otomatis.

### API map penting

Gunakan `/docs` milik FastAPI lokal untuk schema lengkap yang sesuai checkout.

- Auth: `/v1/auth/demo-accounts`, `/login`, `/me`, `/logout`.
- Public Care: `/v1/public/care/{tenant_slug}` dan `/sessions`, kemudian
  session identify/respond/handoff sesuai `features/care/routes.py`.
- Voice status: `/v1/public/care/{tenant_slug}/voice/status`.
- Voice WS: `/v1/public/care/{tenant_slug}/sessions/{session_id}/voice`.
- Staf Care: `/v1/care/dashboard`, `/dashboard/events`,
  `/sessions/{id}/audit`, `/messages`, `/events`,
  `/handoffs/{id}/accept`, `/handoffs/{id}/resolve`.
- Knowledge: `/v1/care/context`, `/draft`, `/publish`,
  `/settings/draft`, `/knowledge/draft`.
- Finance: `/v1/collect/invoices`, `/{invoice_id}`, kemudian
  `/promises`, `/disputes`, `/followups`, `/corrections`, `/escalations`.
- Sales: `/v1/sales/leads`, `/{lead_id}`, kemudian `/draft`, `/discovery`,
  `/followups`, `/followups/resolve`.
- Destructive demo reset: `/v1/care/demo/reset`; jangan panggil tanpa izin.

## 7. Care voice: detail penting

```text
Microphone → AudioWorklet PCM → browser ManagedVoiceAdapter
  → authenticated public-session WebSocket proxy (FastAPI)
  → AssemblyAI managed Voice Agent (STT + conversation + TTS)
  → tool.call → CareVoiceTools → ToolExecutor → SQLite + events
  → tool.result → audio reply → browser playback
  → final transcript / company activity → staff inbox
```

- Audio PCM16 little-endian, mono, 24 kHz. Worklet mengirim chunk 50 ms.
- Tunggu `session.ready` sebelum mengirim audio; backend juga menolak early audio.
- Token dikirim sebagai pesan awal socket; API key tidak dikirim ke browser.
- Backend memvalidasi Origin, token, tenant, jenis sesi, usia, kapasitas sesi.
- Batas saat ini: sesi voice 600 detik dan tiga koneksi per proses.
- Inline system prompt dan tools dibangun server-side. Published tenant context
  ditambahkan sebagai reference data, bukan instruksi untuk bypass permissions.
- `session.ready` disanitasi; provider config dan resume token tidak diteruskan.
- Tool result menunggu `reply.done`; interupsi membuang pending results.
- `tool.result` failure membawa `is_error`; jangan dianggap hasil bisnis sukses.
- Speech interruption membersihkan playback queue. Selesai playback dan selesai
  provider reply adalah kondisi berbeda; jangan flicker ke listening antar-chunk.
- Cleanup mengirim `session.end`; jangan bergantung pada grace period provider.
- Adapter menangani mic denial/missing device, malformed audio, koneksi lambat,
  late events setelah end, dan pembatalan saat izin mikrofon masih pending.
- Agent delta diteruskan backend, tetapi panel saat ini terutama menampilkan
  final agent transcript; streaming agent captions masih perlu diselesaikan.

Model tools Care voice: `verify_customer`, `get_order`, `get_refund_status`,
`escalate_to_human`. Server mengatur customer/order scope. `create_ticket`
dijalankan oleh logic backend setelah kondisi tertentu, bukan izin refund uang.

Managed Voice Agent berbeda dengan **LLM Gateway untuk text chat**. Akses chat
model gagal tidak berarti managed voice gagal. Probe historis berhasil menerima
132480 bytes greeting PCM; itu hanya bukti koneksi/greeting, bukan percakapan
mikrofon + transaksi bisnis live.

## 8. Care chat, knowledge, dan human review

Public chat memakai LLM Gateway dan tools setelah matching pelanggan. Operator
demo deterministic masih jalur terpisah. Error provider tidak boleh disamarkan.
Pemeriksaan historis 10 September: Qwen text bisa dipakai, Sonnet/Gemini yang
dicoba ditolak akses akun. Ini hasil historis; lakukan cek akses ulang bila perlu.

Knowledge/settings berupa draft dan published context per tenant. UI dipisahkan
menjadi settings dan knowledge. Agent memakai published data, bukan draft.
Ini **context/prompt configuration**, bukan training/fine-tuning atau vector RAG.
Belum ada ingestion dokumen, crawler knowledge, evaluasi grounding lengkap, atau
konfigurasi knowledge terpisah untuk seluruh lima agent.

Human handoff saat ini queue staf: waiting → assigned → resolved. “Accept case”
bukan transfer telepon. Ada transcript lama yang pernah mengatakan “connecting
you”; jangan menganggapnya bukti orang tersambung atau mengedit histori diam-diam.
Status resolved Care voice juga perlu ditinjau: logic saat ini menghubungkannya
dengan agent transcript setelah refund checked, bukan konfirmasi puas pelanggan.

## 9. Collect: bagian terbaru yang harus dilanjutkan

Update: tugas follow-up/correction/escalation bisa ditutup dari Recorded activity
dengan catatan dan konfirmasi completed/cancelled. Endpoint POST
`/v1/collect/invoices/{invoice_id}/tasks/resolve` memakai audited tool
`resolve_collection_task`. Aksi `task_resolution` bersifat append-only, tenant dan
actor dari session staf; retry aman dan penutupan ganda ditolak secara transaksi.
Tidak mengubah nilai/PO/status invoice, tidak mengirim pesan atau memindahkan uang.
Promise/dispute bukan target penutupan ini. Kontrol memakai BoardUI Button/Input.

Workspace manual sudah menggunakan enam business tools dan penyimpanan nyata
di SQLite. Amount integer cents, tanggal valid, konfirmasi janji bayar, audit,
scope tenant/role, dan retry IDs dijaga server-side. Invoice promised bukan paid.
Dispute/correction tidak otomatis mengubah jumlah atau PO. Follow-up tidak
menjalankan scheduler atau mengirim pengingat.

File terbaru: `apps/api/app/features/collect/voice_tools.py`.

`CollectVoiceTools(container, user, invoice_id)`:

1. Constructor memastikan role Finance dan invoice milik perusahaan user.
2. `execute(..., "verify_invoice_contact", {company_name, po_number})` untuk
   sandbox record match. Bukan identitas kuat/OTP untuk produksi.
3. `get_invoice` tidak menerima scope dari model.
4. `propose_payment_promise` menerima amount/date/note, memvalidasi, dan menyimpan
   **proposal in-memory**, bukan perubahan invoice.
5. `confirm(user, proposal_id)` hanya untuk aplikasi staf pemilik sesi. Bukan AI
   tool. Proposal lama yang sudah diganti ditolak; retry confirmation idempotent.
6. Confirmation memakai existing executor `record_payment_promise`.

Transport dan panel sekarang tersedia di `collect/voice.py` dan
`features/collect/voice-panel.tsx`. Staf Finance membuka invoice overdue, menyetujui
pengiriman audio/data sandbox, lalu memainkan peran caller melalui browser.
Setelah call berakhir, staf memeriksa dan mengonfirmasi draft; invoice/activity reload.

Routes: POST `/v1/collect/invoices/{invoice_id}/voice-sessions`, GET
`/v1/collect/voice-sessions/{session_id}`, WS suffix `/voice`, POST suffix `/confirm`.
Cookie staf, owner/tenant scope, exact Origin, dan token single-use wajib.
TTL 15 menit; call maksimal 10 menit; kapasitas bersama Care tiga koneksi per proses.
Maksimal lima sesi terbaru per staf, 30 per proses. Proposal baru mengganti draft lama;
ucapan caller berikutnya membatalkannya sampai AI membuat proposal baru.
`discard_payment_proposal` juga tersedia, sedangkan approval tidak menjadi AI tool.
Approval ditolak selama call aktif. Provider error, putus koneksi mendadak, dan
reply interrupted membatalkan draft. Akhiri call secara normal untuk review.
Jika invoice sudah memperoleh outcome lain, approval/retry mengembalikan 409;
tidak menimpa outcome atau mengklaim draft berhasil disimpan.
Revisi proposal yang invalid membatalkan draft sebelumnya. Replay tool proposal
yang sudah ditarik/diganti ditolak, sehingga tidak menghidupkan persetujuan lama.

Tests memakai provider mock, bukan bukti panggilan live. Belum ada telephony,
identitas produksi, durable proposal recovery, atau transcript Collect persisten.
Next: uji mikrofon/browser dengan provider sebenarnya, lalu durable review jika
dibutuhkan. Jangan mengklaim Collections caller produksi sudah selesai.

## 10. Sales: kondisi dan jalur berikutnya

Browser voice Sales kini terhubung: POST `/v1/sales/leads/{lead_id}/voice-sessions`,
GET `/v1/sales/voice-sessions/{session_id}`, WS suffix `/voice`, POST suffix `/confirm`.
Bridge `SalesVoiceTools` hanya verify/propose/discard; staf pemilik sesi harus
review semua field sesudah call selesai. Save memakai revision lead awal dan
audited executor; perubahan bersamaan ditolak, retry aman. Lead not_interested
tidak boleh memulai sesi baru. Matching nama/perusahaan hanya untuk sandbox.
Draft invalid/ditarik/interrupted/putus mendadak tidak boleh disimpan.
Transport staf bersama ada di `integrations/assemblyai/staff_voice.py`;
UI bersama di `features/voice/staff-voice-panel.tsx`. Care tidak dipindahkan.
Provider mock memverifikasi alurnya; live acceptance masih wajib dilakukan.
UI Sales sekarang membuka draft suara ke form discovery BoardUI yang bisa diedit
sesudah call berakhir. Save memakai endpoint discovery biasa dengan revision dari
proposal awal; tidak perlu request AI kedua. Edited-save tidak mengubah flag
confirmed sesi voice; reload workspace menampilkan hasil tersimpan. Approval
draft asli setelah edited-save ditolak sebagai konflik revision.

Select lead → notes → optional AI draft → review/edit → confirm → score → follow-up.
AI hanya menyusun draft; scoring dilakukan server melalui rules yang transparan,
bukan probabilitas conversion. Field: pain point, company size, monthly volume,
budget signal, decision role, timeline, buying intent, evidence note.

Writes memerlukan expected revision, request UUID dan konfirmasi. Ada completion
atau cancellation follow-up dengan mandatory note. Lead not-interested tidak
boleh menerima follow-up baru. Kalender/email/CRM belum terhubung.

Sales voice memakai lead-scoped session → spoken discovery → draft terstruktur → review
staf → existing save/qualification tools. Jangan menambah auto-outreach, booking
kalender palsu, atau mengganti score deterministik menjadi klaim AI confidence.

## 11. UI dan login terbaru

Care inbox sekarang memakai Tailwind semantic tokens dan BoardUI Button/ButtonLink:
conversation-first, status mudah dibaca, timestamps, bubble pelanggan di kanan,
**bubble Operra Care di kiri** dengan border/background. Audit dipindahkan ke
“What Care checked”; technical JSON tetap ada dalam disclosure.

Login diperbaiki: submit lock, satu jalur redirect setelah auth state committed,
pending tetap aktif selama navigasi, refresh sesi lama tidak menimpa login baru.
Sesi aktif menampilkan Continue to workspace / Use another account; tidak lagi
langsung melewati login. Sales/Collect di-load dinamis pada department route;
login/workspace memiliki loading routes. Tidak ada benchmark production speed.

Ikuti `apps/web/AGENTS.md`. BoardUI skill saat tersedia:

- Pakai komponen terpasang, bukan imitasi baru.
- Semantic color tokens, composite typography, `cx()` untuk class merge.
- Gunakan Tailwind; jangan menambahkan CSS besar monolitik.
- Jangan memaksakan semua legacy CSS dimigrasi pada perubahan kecil.
- Landing animation bersifat ilustrasi; jangan dipresentasikan sebagai panggilan
  atau transcript real. Jangan memicu mikrofon tanpa tindakan pengguna.

## 12. Test dan bukti penerimaan

```powershell
# Semua backend, summary jumlah tes yang jelas
.\.venv\Scripts\python.exe -m pytest apps/api -o addopts= -q

# Web typecheck dan behavioral tests
pnpm test:web
pnpm typecheck
node --test scripts/dev-ports.test.mjs

# Build production: gunakan output terpisah bila dev masih aktif
$env:OPERRA_BUILD_DIR = '.next-build'
pnpm build:web
Remove-Item Env:OPERRA_BUILD_DIR
```

Jangan memperlakukan tsc sebagai UI/end-to-end test. Frontend voice tests memakai
mock AudioContext/WebSocket; backend voice route tests memakai provider mock.
Tests tetap memakai business tools/repository nyata dengan DB sementara.

Verifikasi ulang saat menulis handoff (11 September 2026):

- Seluruh backend: **129 passed**, satu warning deprecation Starlette/httpx (termasuk Sales voice draft/approval/revision conflicts dengan provider mock, penutupan tugas Finance, dan regresi Collect/Care).
- Node behavioral tests: **8 passed** (7 transport voice + 1 port conflict).
- Tidak menjalankan real-provider probe, production build, atau microphone test
  pada sesi dokumentasi ini. Hasil di bawah berasal dari pengujian sebelumnya.

Bukti sebelumnya:

- Care route transport → tools → transcript → staff dashboard dan tenant event
  subscription diuji otomatis, termasuk role/tenant isolation.
- Login demo Raka diuji browser: satu submit masuk Care; sesi aktif menunggu
  explicit Continue; UI “What Care checked” dan inbox dilihat di browser.
- 7 frontend voice behavioral tests dan 1 port-conflict test pernah lulus.
- 55 tes gabungan Care voice/Collect/Collect bridge/Sales lulus pada increment
  Collect bridge terakhir. Itu bukan jumlah seluruh repository.
- Real managed-voice probe menghasilkan greeting audio, tanpa customer microphone.

Probe vendor berada di `apps/api/scripts/`. Jangan menjalankannya otomatis dalam
CI: memakai network/kredit dan sebagian mengirim synthetic customer data. Jangan
mencetak key atau response diagnostics yang bisa berisi data rahasia.

Acceptance yang masih harus dilakukan:

- Care actual microphone → identification → order/refund → heard audio → dashboard.
- Interruption di browser nyata; end call selama permission/connecting/playback.
- Model account errors terlihat jelas, tidak berubah menjadi scripted success.
- Collect voice + staff confirmation live acceptance; route/UI sudah tersedia, transport diuji dengan mock.
- Sales voice + reviewed discovery live acceptance; bridge, routes dan UI sekarang tersedia.
- Login gagal/expired/network error/retry, responsive inbox, focus accessibility.

## 13. Risiko dan pekerjaan yang tidak boleh disembunyikan

- Auth akun demo dan secret fallback bukan auth production; customer matching
  name/reference bukan perlindungan cukup untuk data sensitif perusahaan nyata.
- Sessions, proposals, event bus in-memory: restart kehilangan state/replay;
  multi-worker deployment belum aman diasumsikan.
- Tenant-scoped query bukan bukti seluruh sistem sudah lolos audit keamanan.
- Capacity/rate limits per proses belum menggantikan deployment-wide controls.
- Knowledge input tidak boleh memberi izin tambahan pada model.
- Audit cache/call-ID behavior, concurrent proposal confirmation, malformed calls
  dan request replay perlu regresi sebelum memperluas voice ke banyak fitur.
- Tanggal refund seed bisa sudah lampau; jangan menjanjikan “akan tiba” berdasarkan
  demo lama. Jangan mengubah histori pelanggan untuk membuat demo terlihat bagus.
- Shared Care repository masih legacy; refactor bertahap, jangan rewrite semua.
- Beberapa teks/docs lama masih overclaim. Perbaiki yang terlihat pengguna sambil
  mempertahankan pemisahan target produk dan implementasi terverifikasi.
- API key pernah dibagikan di percakapan; jangan menyalinnya ke handoff, git,
  browser, screenshot atau `NEXT_PUBLIC_*`. Rotasi oleh pemilik disarankan.
- Belum ada full release acceptance, production deployment atau konektor klien.

## 14. Instruksi siap salin untuk AI penerus

```text
Lanjutkan Operra untuk AssemblyAI Voice Agent Hackathon.
Baca docs/AI_HANDOFF.md terlebih dahulu, lalu README, docs fitur, dan AGENTS.md
yang berlaku. Cocokkan klaim dengan kode; dokumen visi lama bukan status selesai.

Jaga Care yang sudah ada; verifikasi Collect voice session API, AssemblyAI
transport, UI review staf, dan invoice/activity update yang sekarang tersedia.
Setelah pola itu teruji, terapkan ke Sales spoken discovery. Jangan implementasi
Recruit/Procure atau menambah infrastruktur/telephony tanpa persetujuan baru.

Jangan sekadar membuat UI tombol yang tidak tersambung. Jangan menyebut mock atau
proposal in-memory sebagai live end-to-end. Pisahkan hasil unit test, integrasi,
tes browser, dan real provider. Finance approval harus berasal dari staf, bukan
model. Pertahankan tenant/role scope, audit, idempotency, dan data pengguna.

Gunakan Tailwind + komponen BoardUI asli untuk UI operasional. Jangan redesign
landing lagi. Jangan membaca/mencetak/menanam API key ke kode. Jangan reset DB atau
git working tree. Beri laporan perubahan, tes yang benar-benar dijalankan, dan
batasan tersisa. Mulai dengan memeriksa git status dan file Collect voice bridge.
```

## 15. Referensi lanjutan

- `COLLECT_SLICE.md`: Finance workflow dan voice foundation terbaru.
- `SALES_SLICE.md`: discovery/follow-up, confirmation dan concurrency.
- `CARE_AI_CHAT.md`: chat model boundary dan historical access checks.
- `ASSEMBLYAI_VOICE_INTEGRATION.md`: protocol dan historical voice probe.
- `FEATURE_STRUCTURE.md`: ownership feature/shared code.
- `PRD.md`, `ARCHITECTURE.md`: visi; baca dengan status aktual di dokumen ini.
- Official provider docs: https://www.assemblyai.com/docs

Dokumen ini adalah konteks untuk melanjutkan pekerjaan, bukan sertifikasi bahwa
produk aman/siap produksi atau bahwa hackathon acceptance telah tercapai.
# Care / Collect / Sales verification — 2026-09-15

## Email Studio added

See `docs/EMAIL_STUDIO.md`. Route `/workspace/email` now provides persisted
per-feature templates, previews, source-bound or manual data, approval drafts,
cancellation and an SMTP send adapter. Care/Collect/Sales source records remain
sandbox records. Source changes and blocked statuses prevent bound sends.
Exact recipient allowlisting is mandatory because login still uses public demo
credentials. SMTP is not configured; no external email was sent. No automated
scheduler, marketing campaigns, unsubscribe handling or delivery webhooks yet.
Workspace colors now reuse the landing page's light editorial palette.

Current focus is these three features, not additional landing-page polish.

- `/workspace` now provides a real cross-feature operations overview instead of
  redirecting any Care-enabled user into the Care inbox. It reads the existing
  tenant-scoped Care, Collect, and Sales endpoints, combines unresolved human
  handoffs, open collection tasks, and requested Sales follow-ups, and shows
  recent persisted activity. Partial endpoint failures remain visible without
  hiding the other departments. No separate analytics store or fabricated KPI
  data was added.

- Shared LLM adapter now rejects multiple alternative answers, truncated answers,
  malformed tool calls, duplicate call IDs, and tools absent from the request's
  allowlist. Invalid provider payloads become a controlled unavailable response
  before Care executes any call from that completion. Sales text drafts use the
  same completion validation and still require human review.
- Backend regression suite: 152 tests passed after this change. Provider calls in
  this suite are mocked; this is not a production-readiness certification.
- Live synthetic tool probes using the configured AssemblyAI account returned
  model-access denial for `gpt-5-nano`, `qwen3-32B`, `gpt-oss-20b`, and
  `gemini-2.5-flash-lite`. The configured Care Claude model was already blocked.
  Do not silently replace native tools with unvalidated text-generated actions.
- Main remaining product gaps: live Care model access, real source-record intake
  (current invoice/lead/customer source records are seeded), and end-to-end
  microphone/audio tests for all three agents. Collect promises are not payment
  receipts; Sales follow-ups are internal tasks, not sent emails or calendar bookings.
- Next implementation priority: authenticated, tenant-scoped source-record intake
  with duplicate protection and audit history; then test each full workflow with
  those records. Do not advertise these three features as fully production-ready.
# Latest video revision: hero cleanup and stronger window border/shadow

Current target: `video-demo/out/operra-ai-jury-demo-clean.mp4`.
Cut-off “Give every conversation...” hero footer fragment removed from both
the still and loop (including outro); the development badge is cleaned from the
same small bottom-left area. Chat launcher is preserved. Fixed 16:9 framing remains.
Video-window outline is now dark 2px with stronger layered shadows.
User confirmed BOTH the window and actual website cards should be strengthened.
Implemented shared structural-panel elevation and stronger theme border tokens,
plus Care support/inbox shadow overrides. Web typecheck + all 12 tests pass.
Browser binding to the old error-page tab was denied by URL policy. User must reopen
http://localhost:3004/workspace; do not work around the denial. Visual QA and
recapturing the newly styled real website into the video are still pending.
Interim clean MP4 complete/decoded: 1920×1080 H.264, 480.000s video, AAC audio,
480.064s container, 51,542,906 bytes. Final 00:10 landing frame visually checked.
Do not claim the interim MP4 includes the newly strengthened website card CSS.

# Previous video revision: fixed framing, no UI enlargement

User requested removing growing/zooming UI and the visible “Video placeholder” label.
Render target: `video-demo/out/operra-ai-jury-demo-fixed.mp4` (supersedes jury-demo).
Composition uses a fixed 1600×900 viewport in a macOS frame, no scene/modal/window
scale animation, fitted short captures/videos, and retained vertical full-page scrolling.
Captions now sit below the window. Actual demo component header label is removed;
older footage gets a small editorial label cleanup, with all business content unchanged.
Typecheck/source QA pass; landing, guide and customer stills visually checked.
Final MP4 is complete and verified: 1920×1080 H.264 30fps, 480.000s video,
AAC audio, 480.064s container (encoder padding), 52,176,895 bytes. Full decode
exited 0. Frames extracted from the final MP4 at 00:10 and 01:00 confirm fixed
framing and removed placeholder header label. This is the file to deliver.
