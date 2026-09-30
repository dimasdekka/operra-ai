# Operra — rencana eksekusi menuju produk operasional

Tanggal audit: 24 September 2026.

Status: eksekusi disetujui; M0 belum lengkap dan M1/OP-04b sudah sampai storage v4
serta cutover pembacaan lifecycle dan izin tindakan staff Collect. Bukti terbaru M1 ada di dokumen ini;
[laporan eksekusi M0](M0_EXECUTION_REPORT.md) menyimpan bukti baseline/browser M0.
Belum siap produksi.
Persetujuan implementasi tidak mengotorisasi deployment,
pembelian layanan, pengiriman pesan, pemrosesan pembayaran, atau migrasi data nyata.

## Mulai dari sini — status dan urutan baca

Update eksekusi terbaru: **build produksi pulih setelah optimasi impor ikon** (29 September 2026, Asia/Jakarta).
Tanggal increment lama dipertahankan sebagaimana dicatat. Dokumen ini adalah rencana utama;
tidak perlu membaca seluruh file Markdown untuk mengetahui pekerjaan berikutnya.

| Yang ingin diketahui | Baca | Fungsi |
| --- | --- | --- |
| Sudah sampai mana, apa selanjutnya | Dokumen ini | Urutan kerja dan backlog utama |
| Apa yang benar-benar sudah diuji | Ringkasan bukti di bawah, bagian bukti OP-04, dan [M0_EXECUTION_REPORT.md](M0_EXECUTION_REPORT.md) | Bukti M1 terbaru dipisahkan dari baseline/browser M0 |
| Cara menjalankan proyek | [README proyek](../README.md) | Setup dan batas mode demo/production |
| Detail target customer/staff | [PRODUCT_WORKFLOWS.md](PRODUCT_WORKFLOWS.md) | Spesifikasi target, bukan daftar fitur selesai |
| Detail implementasi satu fitur | COLLECT_SLICE, SALES_SLICE, CARE_AI_CHAT, EMAIL_STUDIO | Referensi sesuai fitur yang dikerjakan |
| Konteks keputusan dan demo lama | AI_HANDOFF, PRD, HACKATHON_NOTES, DEMO_FLOW, dokumen desain | Riwayat/referensi; tidak menggantikan status di sini |

File di `graphify-out/` adalah hasil pemetaan kode, bukan backlog tambahan.
Tidak ada dokumen historis yang dihapus; pernyataan lamanya harus dibaca sesuai
tanggal, dan bukti terbaru di laporan eksekusi didahulukan.

| Tahap | Status aktual | Pekerjaan tersisa |
| --- | --- | --- |
| M0 / OP-01–03 | Startup aman diimplementasikan; alur portal, revoke dan Care→Finance forbidden telah diuji | Audit baseline seluruh diff/route serta matriks UI lebih luas belum lengkap |
| M1 / OP-04 | OP-04b: v3 backfill + transactional dual-write; v4 list/detail/task/portal membaca lifecycle aktif | Kontrak izin/error/idempotency lanjutan, aturan revisi/penyelesaian, ledger payment dan model task |
| M2 / OP-05–07 | Sesi/membership persisten; UI dan API Executive disable/enable + revoke sesi; kredensial masih demo | Invite dan akun nyata, role editor, audit viewer, koneksi aktif, import invoice, identitas billing contact |
| M3 / OP-08–10 | Sebagian alur demo tersedia, bukan lifecycle pilot lengkap | Assignment/deadline, queue/detail, koreksi dispute, revisi promise, ledger payment |
| M4 / OP-11 | Belum terbukti operasional | Outbox, sender, delivery/retry/reconciliation |
| M5 / OP-12 | Belum dimulai | Staging, backup/restore, monitoring, UAT, go/no-go |
| M6 | Ditunda sesuai dependensi | Lengkapi Care/Sales, kemudian customer voice; Recruit/Procure tetap planned |

**Urutan berikutnya:** pemeriksaan UI M0 tetap terbuka; fondasi OP-04a dapat diuji
terpisah tanpa membuka pilot. Gate build produksi sudah lulus setelah optimasi impor
Phosphor. Cutover baca OP-04b selesai; berikutnya lengkapi
invite OP-05, lalu integrasi identitas nyata dan audit viewer.
Membership persisten sekarang menjadi sumber profil/role untuk sesi staff;
API dan layar disable/enable Executive sudah tersedia dalam mode demo. Jangan
mengulang redesign landing atau menganggap build hijau berarti siap produksi.

### Ringkasan hasil terakhir — bukan klaim seluruh produk selesai

- **Backend terakhir:** rerun 29 September, 437 tes passed (71,32 detik), termasuk 24 tes membership.
  Ada satu warning deprecation Starlette/httpx yang sudah ada sebelumnya.
- **Frontend terbaru:** UI Members lulus typecheck dan 12 tes regresi frontend
  yang sudah ada (tes voice, bukan tes komponen Members). Browser membuktikan
  disable/login denial/enable/login baru, Finance forbidden, review focus/cancel,
  konflik dua tab dan refresh. Detail serta batas UI ada pada bukti 29 September.
  Build produksi kini lulus sampai exit 0, validasi tipe dan 13 halaman statis;
  smoke HTTP hasil build juga lulus. Ini bukan pengujian ulang seluruh UI/role.
- **Frontend historis:** typecheck/build dan browser pada increment
  projection v2; ringkasan staff/customer dan portal 360 px diperiksa. Increment
  v4 tidak mengubah frontend; build tersebut dipakai untuk acceptance browser
  customer submit dispute → Finance accept/reply → customer history → Finance reopen.
  Increment izin setelah v4 hanya mengubah backend; tidak ada browser/build ulang.
  Sebelum push 7f74ca4, typecheck dan 12 tes frontend lulus. Increment backend membership
  tidak mengubah UI dan tidak menjalankan browser/build frontend ulang.
- **Data:** v4 diuji pada DB tes dan DB browser sintetis terpisah. Tidak ada migrasi DB
  operasional, deploy, pengiriman provider atau pemrosesan pembayaran nyata.
- **Perbedaan penting:** tabel promise/dispute sudah terpisah dan semua jalur
  penulisan outcome yang diubah memakai transaksi bersama. API/UI sekarang membaca
  lifecycle aktif melalui view v4. Kolom status legacy masih ditulis untuk
  kompatibilitas/pemeriksaan konsistensi, bukan sumber status UI. Ini belum ledger.

### Checklist pekerjaan tersisa — acuan untuk melanjutkan

| Urutan | Belum selesai | Kriteria selesai berikutnya |
| --- | --- | --- |
| 1 — OP-05 | Undangan, identitas dan audit anggota | UI list/review/disable/enable/conflict sudah ada; berikutnya invite expiry/revoke/accept, identitas nyata dan audit viewer. Lengkapi pengujian network/error/expired-session UI. Kontrak import/task/ledger mengikuti fiturnya |
| Paralel — OP-01/03 | Tutup baseline dan matriks UI M0 | Audit diff/route lengkap; role terkait diuji pada 360/768/1440, keyboard/focus, zoom 200%, light/dark dan error/loading |
| 2 — OP-05 | Akun dan permissions nyata | Invite anggota, expiry/revoke, company/department/record checks; bukan login demo |
| 3 — OP-06/07 | Invoice nyata dan identitas billing contact | Import preview/error/duplicate/retry, validasi saldo/currency, verifikasi kontak dan session/history isolation |
| 4 — OP-08 | Operasi queue/detail staff | Owner/assignment, deadline, filter/pagination, deep link dan draft aman saat refresh |
| 5 — OP-09 | Revisi janji dan penyelesaian dispute | Aturan revised/broken/fulfilled, koreksi invoice, bukti hasil dan notifikasi customer; bukan sekadar reopen |
| 6 — OP-10 | Ledger pembayaran | Verifikasi bukti, partial/full/reject/reversal, duplicate reference dan audit; claim saja tidak mengubah saldo |
| 7 — OP-11 | Komunikasi nyata yang dapat dipulihkan | Outbox, sender, delivery/failed/unknown, retry/restart dan reconciliation dibuktikan pada inbox uji |
| 8 — OP-12 | Gate pilot | Staging, monitoring, latihan restore, retention/RPO/RTO, runbook, UAT dan go/no-go owner |
| Sesudah pilot — M6 | Care/Sales dan perluasan | Human reply sampai diterima customer; lead intake/owner/pipeline/booking; voice setelah alur manual; Recruit/Procure tetap planned |

Backfill promise/dispute v3 dan cutover baca v4 sudah diimplementasikan; jangan mengulangnya sebagai
pekerjaan kosong. Model task baru, ledger, seluruh lifecycle amendment/resolution,
dan pemindahan tabel portal/Care/Sales/Email ke katalog migrasi masih belum selesai.
Sebelum data nyata: putuskan bahasa, currency, timezone, volume, sumber invoice/payment,
metode verifikasi kontak, sender, hosting/retention, reviewer pilot, deadline dan budget.
Owner dan estimasi per ticket belum ditetapkan; tabel ini tidak menjanjikan tanggal rilis.

Bagian bukti per increment di bawah bersifat kronologis. Kalimat “berikutnya” pada
increment lama adalah sisa pekerjaan saat itu; checklist di atas dan bukti increment
terakhir mengesampingkannya. Tanggal bukti lama dipertahankan, bukan hasil tes ulang
pada pembaruan dokumentasi ini.

### Pemulihan build produksi — 29 September 2026

- Trace percobaan terhenti memuat 4.541 entri modul Phosphor. Beberapa komponen
  masih memakai named imports dari indeks paket; konfigurasi Next belum memasukkan
  paket ini ke `experimental.optimizePackageImports`.
- `apps/web/next.config.ts` kini mengoptimalkan `@phosphor-icons/react` dan indeks
  SSR-nya. Tidak menghapus ikon/fitur, menonaktifkan typecheck, menaikkan heap, atau
  mengubah dependency. Pendekatan sesuai [panduan resmi Phosphor](https://github.com/phosphor-icons/react)
  dan [Next.js](https://nextjs.org/docs/app/api-reference/config/next-config-js/optimizePackageImports).
- Percobaan pertama setelah perbaikan: compile 23,4 detik; trace memuat 118 entri
  Phosphor. Ini jumlah entri trace, bukan ukuran bundle atau benchmark cold-cache
  yang terkontrol. Handle terminal kemudian tidak tersedia, sehingga tidak dipakai
  sebagai bukti exit final.
- Rerun dengan log tersimpan: **exit 0**, compile 15,0 detik, validasi tipe lulus,
  **13/13 halaman statis** selesai termasuk Members (First Load JS 141 kB).
  Log lokal: `.codex-tmp/members-build-optimized.log`; output `.next-members-check`.
- `next start` lokal berhasil; HTTP `/`, `/login`, `/workspace/members` mengembalikan
  200 HTML. Ini smoke serving anonim, bukan bukti login/aksi Members pada production
  server. Browser flow sebelumnya tetap bukti terpisah. 12 tes frontend diulang: lulus.
- Impor katalog ikon berlebihan terbukti menjadi bottleneck yang dapat diperbaiki;
  angka puncak RAM setelah optimasi belum diukur. Gate build ditutup, kesiapan pilot
  tetap terbuka. Full backend tidak diulang lagi karena increment ini konfigurasi web saja.

### Bukti UI Members — 29 September 2026

- Route `/workspace/members` dan navigasi khusus Executive memakai Button/Input/Textarea
  BoardUI yang sudah terpasang, semantic tokens, serta layout kartu responsif.
- Daftar/search, proteksi akun sendiri, alasan audit 5–1.000 karakter dan konfirmasi
  dua langkah tersedia. Draft mengunci refresh/search. Retry memakai request_id dan
  payload yang sama; setelah aksi, status dibaca ulang, bukan dipercaya dari receipt lama.
- Browser pada DB `.codex-tmp/members-ui-20260928.db`: Dimas login/register, direct
  Members ditolak; Anika melihat dua anggota dan akun sendiri terlindungi; disable
  Dimas menghasilkan Disabled dan login ditolak; enable dari tab kedua menghasilkan
  Active dan login Finance berhasil kembali. Review tab pertama yang stale ditolak
  dengan pesan konflik dan tombol refresh status, tanpa menimpa perubahan terbaru.
- Fokus menuju heading pada review/konfirmasi; cancel mengembalikan fokus ke tombol
  pemicu (diperbaiki pada increment ini). Catatan kosong menonaktifkan Review change.
- Lebar aktual 360 dan 768 diperiksa lewat DOM serta screenshot, tanpa horizontal
  overflow. Lebar DOM 1440 juga tidak overflow, tetapi capture viewport masih terpotong
  pada lebar surface sebelumnya; jangan klaim acceptance visual 1440 lengkap.
- TypeScript lulus; 12 tes regresi voice frontend lulus. Percobaan pertama tes
  terhalang akses sandbox ke package.json TypeScript; rerun berizin lulus tanpa
  perubahan dependency. Rerun backend khusus membership: **24 passed** (7,12 detik),
  satu warning deprecation Starlette/httpx. Full backend juga dijalankan ulang:
  **437 passed** (71,32 detik), satu warning yang sama.
- Percobaan build awal ke `.next-members-check` **saat itu belum terverifikasi**: dihentikan
  setelah lebih dari tujuh menit pada tahap compile; worker memakai sekitar 10 GB
  RAM dan belum memberi hasil akhir. Tidak ada error kompilasi yang dilaporkan
  sebelum dihentikan. Penyebab konsumsi resource belum ditetapkan; jangan menyebut
  ini build lulus atau menyimpulkan Members penyebabnya. Output sementara diabaikan Git.
  **Status terbaru:** percobaan berikutnya sudah lulus setelah optimasi impor ikon;
  lihat bagian pemulihan build di atas. Kegagalan awal dipertahankan sebagai riwayat.
- Belum diuji melalui browser: ambiguous network retry, 401 saat review terbuka,
  dark mode, zoom 200%, serta seluruh matriks role/route. Invite, role editor,
  audit viewer, identitas produksi dan pemutusan voice/SSE aktif tetap terbuka.
- Semua perubahan dan bukti lokal; tidak ada push, deploy, migrasi DB operasional
  atau pengiriman data ke provider pada increment ini.

### Bukti membership staff — 28 September 2026

- Migrasi auth v2 menambah membership `(company_id,user_id)`, status/revision,
  profil server dan audit perubahan. Tidak membuat akun saat startup. Membership
  demo hanya didaftarkan saat penerbitan sesi setelah login demo yang berhasil;
  data existing tidak ditimpa dan akun disabled tidak otomatis aktif kembali.
- Auth membaca profil membership aktif setiap verifikasi sesi dan login. Profil
  baru hanya berasal dari identitas demo server, bukan role/company dari browser.
  Ini belum provisioning akun nyata atau dukungan login multi-company.
- `GET /v1/auth/members`: daftar anggota yang sudah terdaftar di perusahaan actor,
  tanpa token/hash/password; Executive aktif saja. Daftar ini bukan semua kartu
  akun demo, karena akun yang belum login belum mempunyai membership.
- `POST /v1/auth/members/{user_id}/status`: Executive mengirim request_id UUID,
  active/disabled, expected_revision positif, note dan confirmation boolean true.
  Self-change ditolak agar Executive aktif tidak mengunci dirinya sendiri.
  Tidak boleh mengubah company atau role lewat body request.
- Disable, pencabutan semua sesi anggota, increment revision dan audit dilakukan
  atomik. Enable tidak menghidupkan sesi lama. Exact retry mengembalikan receipt
  perubahan lama, bukan status terkini; UI harus refresh daftar setelah aksi.
  Body berbeda pada request_id sama, revision stale dan no-op ditolak dengan 409.
  Actor tanpa hak 403, target di luar company/tidak ada 404, body invalid 422.
- Upgrade dari auth v1 mencabut sesi lama sekali saat migrasi, tanpa menghapus
  record. Staff perlu login ulang; sesi lama tidak hidup kembali setelah login baru.
  Backup DB sebelum startup; pengujian hanya memakai DB sintetis.
- Tes mencakup dua sesi staff, disable/enable/retry, login ulang, restart, perubahan
  profil server, lintas company, actor stale, rollback saat audit gagal, race
  login/disable dan pencegahan profil awal dengan role yang ditingkatkan.
- Focused membership + voice tools: **37 passed** (10,04 detik). Full backend:
  **437 passed** (77,44 detik), satu warning deprecation Starlette/httpx.
  Rerun pertama menemukan 13 setup error di fixture voice yang belum menginisialisasi
  auth; fixture diperbaiki tanpa fallback auth dan regresi penuh kemudian lulus.
- Batas: **backend/API saja**, belum UI anggota, invitation, role editor, provider
  identitas produksi, pagination daftar, atau pemutusan voice/SSE aktif. Production
  tetap fail-closed. Tidak ada browser acceptance baru, deployment, atau push baru.
- Graphify diperbarui AST-only setelah penelusuran auth; semantik docs belum diulang.

### Bukti sesi staff — 28 September 2026

- Migrasi scope `auth` v1 menambah `auth_sessions` tanpa seed akun, menghapus data,
  atau mengubah migrasi Collect. Init ulang mempertahankan sesi dan revocation.
- Login demo sekarang menghasilkan token acak per sesi; hanya digest HMAC yang
  disimpan di SQLite. Token terikat secret server, user dan company. Verifikasi
  membaca sesi aktif dari DB dan identitas demo server, bukan role dalam cookie.
- Logout mencabut sesi server sebelum menghapus cookie. Mengulang logout dengan
  cookie kosong/invalid/revoked tetap aman; sesi perangkat lain tidak ikut dicabut.
  Sesi kedaluwarsa ditolak tepat pada batas expiry. Sesi valid dan revocation
  bertahan setelah restart dan berlaku lintas instance yang memakai DB sama.
- **Perubahan kompatibilitas:** cookie signed/stateless versi lama ditolak.
  Staff perlu login ulang setelah upgrade. Backup DB sebelum startup karena ada
  migrasi schema auth baru; belum diterapkan pada DB operasional dalam pekerjaan ini.
- Focused auth/startup/Collect voice: **57 passed** (13,84 detik), dengan warning
  Starlette/httpx yang sudah ada. Bukti HTTP memakai TestClient dan DB sintetis;
  tidak ada browser acceptance baru atau provider call.
  Full backend: **413 passed** (122,52 detik), satu warning yang sama.
- Batas: ini baru fondasi sesi, **bukan membership/invite atau auth produksi**.
  Tidak ada daftar perangkat/admin revoke/logout-all. Koneksi WebSocket/SSE yang
  sudah terbuka tidak otomatis diputus oleh logout; request/handshake berikutnya
  memeriksa sesi lagi. Penanganan koneksi aktif dan audit admin masih backlog OP-05.
- Graphify membantu menemukan alur auth/logout dan diperbarui AST-only sesudah
  perubahan kode; semantik dokumen tidak dibangun ulang.

### Bukti fondasi izin Collect — 26 September 2026

- `features/collect/permissions.py` mendefinisikan enam capability: baca,
  catat outcome, reopen, kelola task, kelola akses customer, dan review customer.
  Grant role ditulis eksplisit; capability baru tidak otomatis diberikan.
- Finance Manager dan Executive tetap memperoleh hak yang sama. Role lain
  ditolak meski identitas uji mencantumkan department Finance. ID user/company
  kosong atau tidak adanya department Finance juga ditolak.
- Semua **18 endpoint HTTP staff Collect** memakai capability yang sesuai;
  inventory tes dicocokkan dengan OpenAPI. Public portal tetap memakai grant,
  bukan staff cookie. Query record tetap memakai company dari identitas server.
- Voice sandbox memakai izin pencatatan outcome pada pembuatan sesi, detail,
  konfirmasi, pemeriksaan ownership yang dipakai WebSocket, dan bridge konfirmasi.
  Izin ini tidak mengaktifkan telepon keluar atau membuat identitas customer terverifikasi.
- **45 tes izin passed** (1,13 detik); **393 tes backend passed** (61,58 detik),
  satu warning deprecation Starlette/httpx. Tes memeriksa matriks enam role/enam
  capability, identitas tidak konsisten, inventory route, 401/403 tanpa mutasi
  invoice/action/portal/session, dan pemeriksaan ulang izin voice.
- Ini policy manager saat ini, **bukan** membership persisten, invite, pencabutan
  sesi, role editor, atau auth produksi. Tidak ada perubahan schema, UI, deploy,
  data operasional, maupun provider call. Browser terakhir tetap bukti v4 di bawah.
- Graphify digunakan untuk menelusuri AuthUser/dependency/route lalu diperbarui
  AST-only; label komunitas sebagian memakai nama hub, semantik docs belum diperbarui.

### Bukti OP-04b — read cutover v4

- Migration v4 mengganti `collect_invoice_states` agar status berasal dari promise
  `recorded` atau dispute `under_review`; record `reopened` tetap menjadi histori.
  Bentuk respons API dan jumlah saldo tidak berubah. Guard pencatatan outcome
  staff juga membaca view ini. SQL/checksum migrasi v1–v3 tidak diubah.
- Gate sebelum migrasi memverifikasi parity riwayat/lifecycle dalam transaksi.
  Drift ditolak tanpa repair otomatis; kegagalan migrasi berikutnya me-rollback
  view dan ledger migrasi ke versi sebelumnya.
- Lima tes baru membuktikan parity upgrade/retry, penolakan drift, rollback view,
  serta list/detail/task/portal untuk promise dan dispute. Fixture sengaja
  membedakan status legacy untuk membuktikan sumber baca; tenant lain tetap terisolasi.
- Focused lifecycle/migration/portal: **107 passed** (36,27 detik).
  Full backend: **348 passed** (99,54 detik), satu warning Starlette/httpx.
- Browser dengan DB baru `.codex-tmp/read-cutover-browser-v4.db`: Finance membuat
  link; customer mengirim dispute; Finance menerima dan membalas; customer melihat
  Accepted dan balasan; Finance reopen dengan catatan. Kedua pihak kembali melihat
  dispute None active dan saldo **USD 14,800 tetap**, receipt customer dipertahankan.
- Tidak ada perubahan frontend pada increment ini. Browser memakai build lokal
  yang sudah tersedia; bukan klaim build/typecheck ulang atau matriks UI semua role.
  Tidak ada migrasi data nyata, pengiriman provider, atau pembayaran.
- Graphify diperbarui AST-only; label komunitas berubah dan semantik dokumen
  tidak dihitung ulang. Graph bukan sumber status penyelesaian backlog.

## 1. Keputusan utama

Target yang direkomendasikan: **pilot Collect untuk satu perusahaan**, dengan
alur customer dan Finance selesai dari invoice masuk sampai hasil penanganan
terlihat customer. Setelah pilot lulus, selesaikan Care dan Sales dengan standar
yang sama. Recruit dan Procure tetap jelas berstatus planned sampai ada scope baru.

Asumsi awal yang masih perlu dikonfirmasi: penggunaan bisnis sungguhan lebih
penting daripada memperbanyak fitur demo; belum ada deadline, kapasitas tim,
provider, volume, atau anggaran yang disepakati. Karena itu tahapan di bawah
berdasarkan dependensi dan hasil, bukan janji tanggal selesai.

Prinsip kerja:

- Setiap increment mencakup aturan bisnis, penyimpanan, API, UI kedua pihak,
  failure states, dan tes. Bukan backend selesai dahulu sementara UI tertinggal.
- Mulai dengan operasi manual yang lengkap dan dapat diaudit. AI menjadi cara
  tambahan untuk melakukan pekerjaan yang sama, bukan sumber kebenaran bisnis.
- Gunakan Next.js, FastAPI, dan BoardUI yang sudah ada. Hindari rewrite besar.
- Tidak membuka fitur ke customer nyata sebelum gate identitas, privasi,
  integritas data, dan recovery lulus.
- Pisahkan “kode tersedia”, “tes otomatis lulus”, “alur browser lulus”,
  “provider nyata terverifikasi”, dan “siap pilot”. Kelimanya tidak setara.

## 2. Snapshot audit sebelum eksekusi (24 September 2026)

Bagian ini mempertahankan alasan rencana awal. Temuan startup reset nomor 1
sudah diperbaiki; pembatasan mode production pada nomor 2 sudah ditambahkan,
tetapi auth produksi belum dibuat. Bukti test/build dan acceptance terbaru ada
di laporan M0, bukan pada snapshot historis berikut.

Graphify dipakai untuk navigasi `CollectRepository`, `AuthService`,
`CareWorkspace`, dan `SalesRepository`, lalu dicocokkan dengan source terkini.
Graph yang diperiksa belum memuat simbol portal Collect baru; source adalah
acuan untuk penambahan tersebut. Audit ini bukan audit keamanan menyeluruh.

| Area | Ada di kode sekarang | Batas/gap sebelum operasional |
| --- | --- | --- |
| Collect staff | Invoice seed, promise/dispute, task queue dan closure, activity, review customer, reopening outcome | Belum ada intake invoice nyata, assignment/deadline lengkap, ledger pembayaran, status domain terpisah |
| Collect customer | `/collect`, link invoice tujuh hari yang dapat dicabut, empat jenis respons, receipt/history dan balasan Finance | Bearer link, bukan identitas billing contact terverifikasi; histori terikat grant; acceptance visual/end-to-end terbaru belum selesai |
| Collect review | Review persisten; promise/dispute diterapkan atomik; reopening memakai expected outcome ID | Reopen bukan koreksi invoice, penyelesaian finansial, atau lifecycle dispute lengkap |
| Care | Customer portal, chat/voice, lookup order/refund, handoff accept/resolve, inbox staff | Jalur balasan manusia sampai diterima customer belum lengkap pada routes/workspace yang diperiksa; sesi/recovery dan verifikasi identitas perlu diperkuat |
| Sales | Discovery manual/AI draft, review, qualification, follow-up internal, voice sandbox | Lead nyata, owner/pipeline lengkap dan hasil booking/delivery eksternal belum tersedia |
| Email Studio | Template/history, draft, approval, adapter SMTP, status hasil/ketidakpastian | Dokumentasi menyebut sender belum dikonfigurasi; delivery nyata belum dibuktikan; bukan scheduler/outbox produksi |
| Auth | Akun demo, cookie session, gate department dan tenant | Belum onboarding perusahaan/anggota produksi, pencabutan sesi yang memadai, atau role operasional rinci |
| Platform | SQLite persisten, tool executor/audit, test suite backend dan behavioral voice | Runtime/build/browser baseline perlu dicatat ulang; state voice/event sebagian in-memory; belum release acceptance |
| Recruit/Procure | Halaman planned | Jangan dijual sebagai workflow yang sudah berjalan |

Temuan yang harus ditangani lebih dulu:

1. `apps/api/app/main.py` memanggil `reset_and_seed()` ketika customer demo
   sentinel tidak ditemukan. `repositories/company.py` menghapus isi beberapa
   tabel Care di fungsi tersebut. Startup produksi tidak boleh menggunakan
   keberadaan satu customer demo sebagai alasan untuk menghapus data.
2. `services/auth.py` berisi akun/password demo; `config.py` memiliki secret
   fallback; auth cookie saat ini memakai `secure=False`. Ini boundary demo,
   bukan konfigurasi siap customer nyata.
3. `collect_invoices.status` masih `overdue/promised/disputed` dan satu
   `amount_cents`. Status janji/dispute tidak boleh menggantikan status pembayaran.
4. Portal baru menyimpan histori per grant. Mengganti tautan tidak memberi
   customer histori grant lama. Jangan menggabungkannya sebelum identitas serta
   hak billing contact jelas.
5. Review portal mempunyai audit tabel sendiri, sedangkan tool actions melalui
   executor. Tetapkan satu aturan transaksi/audit bisnis; jangan kehilangan
   atomisitas hanya untuk menyatukan tampilan log.
6. README dan beberapa dokumen lama bertentangan dengan source terbaru.
   Sinkronkan status, tanpa menghapus catatan bukti pengujian historis.

Tidak ada hasil full-suite, visual acceptance, atau live-provider baru yang
diklaim oleh dokumen planning ini. Keberadaan file tes bukan bukti tes lulus.

## 3. Scope rilis pertama

**Masuk pilot Collect:**

- Satu perusahaan pilot; pemisahan tenant tetap diuji dengan tenant kedua sintetis.
- Akun staff nyata, billing contact terverifikasi, dan akses invoice terbatas.
- Import CSV dengan preview validasi, duplicate protection, dan hasil batch.
- Invoice/detail dokumen, saldo, due date, status dan riwayat yang benar.
- Customer: janji bayar, masalah invoice, lapor sudah membayar, minta bantuan.
- Staff: review/reply, assignment, due date, dispute resolution, revisi promise,
  dan verifikasi pembayaran manual dengan referensi sumber serta audit.
- Satu kanal pemberitahuan operasional setelah sender/recipient disetujui.
- Dashboard yang berasal dari record bisnis, backup/restore dan runbook dukungan.

**Ditunda dari pilot pertama:**

- Auto-debit, pemindahan uang, diskon/write-off otomatis, outbound telephony.
- Banyak konektor ERP/CRM sekaligus, bulk campaign, advanced forecasting.
- Kalkulasi pajak/invoicing penuh: invoice tetap berasal dari sistem yang berwenang.
- Split dispute/promise yang kompleks pada banyak bagian invoice. Pilot dapat
  memakai satu kasus dispute aktif dan satu promise aktif; pembatasan harus
  terlihat. Partial payment tetap wajib benar.
- Perekrutan/pengadaan, redesign landing berulang, dan multi-agent orchestration.

Mata uang pilot, bahasa customer, timezone perusahaan, sumber invoice dan
sumber bukti pembayaran harus ditetapkan sebelum kontrak import difinalkan.
Jangan menganggap semua mata uang punya dua desimal.

## 4. Pengguna, kewenangan, dan pekerjaan utama

Ini role target, bukan daftar role yang seluruhnya sudah tersedia.

| Peran | Bisa melakukan | Batas yang harus diuji |
| --- | --- | --- |
| Customer billing contact | Melihat invoice yang diberi akses, submit/revisi permintaan sesuai aturan, membaca balasan | Tidak memilih tenant/invoice bebas; tidak melihat internal notes atau data customer lain |
| Collector | Mengelola assigned queue, mencatat kontak, menjawab bantuan, mengusulkan tindak lanjut | Tidak mengesahkan payment, adjustment, atau akses perusahaan lain |
| Finance reviewer | Review dispute/payment claim, verifikasi sumber pembayaran, approve adjustment sesuai izin | Alasan/bukti wajib; verifikasi transaksi tidak boleh hanya berdasarkan klaim customer |
| Manager | Assign/reassign, monitor deadline, menangani pengecualian | Histori assignment tetap ada; tidak otomatis boleh semua aksi finansial |
| Company admin | Anggota, role, identitas perusahaan, konfigurasi integrasi | Hak admin tidak otomatis berarti hak approve pembayaran |
| Executive | Ringkasan dan drill-down sesuai izin perusahaan | Migrasi dari role demo yang luas harus eksplisit, tidak diam-diam memperluas izin |
| Care / Sales staff | Mengoperasikan departemen masing-masing | Mengakses URL/API Collect langsung tetap ditolak |
| AI | Membaca data dalam scope, menyiapkan draft dan next-action proposal | Tidak memberi izin pada dirinya sendiri, mark paid, mengirim tanpa approval, atau menimpa keputusan manusia |

Role dapat dirangkap oleh anggota tim kecil melalui permission eksplisit.
Aturan pemisahan pembuat dan approver untuk perubahan bernilai material ditentukan
perusahaan; jangan diam-diam menganggap selalu ada dua orang reviewer.
Pemeriksaan izin dilakukan server-side pada setiap aksi, bukan hanya menyembunyikan
tombol. Prinsipnya mengikuti [OWASP Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

## 5. Alur Collect yang harus selesai

### A. Onboarding dan invoice masuk

Admin membuat perusahaan/anggota → Finance mengimpor invoice dan billing contact
→ preview menampilkan field salah, duplicate, dan total per currency → staff
memperbaiki → commit batch → invoice masuk queue beserta source reference.
Retry batch yang sama tidak menggandakan invoice. File salah tidak boleh
menyebabkan sebagian data masuk tanpa laporan yang eksplisit.

### B. Customer membuat janji bayar

Staff mengirim undangan → customer membuktikan akses ke kontak terdaftar →
melihat invoice → mengisi jumlah/tanggal → review ringkasan → konfirmasi →
receipt “menunggu review Finance” → Finance menerima/menolak dengan alasan →
customer melihat hasil. Janji diterima menjadi active, bukan paid.

Revisi janji membuat versi baru yang menyupersede versi lama. Evaluasi jatuh
tempo memakai timezone perusahaan dan payment yang sudah tercatat; broken
promise menghasilkan next action, bukan otomatis mengirim penagihan berulang.

### C. Ada masalah invoice / PO

Customer menjelaskan kategori, alasan, dan referensi → dispute tercatat →
reviewer ditugaskan → reminder untuk scope yang disengketakan ditahan →
reviewer meminta informasi atau memberi keputusan → koreksi dilakukan di
sistem invoice berwenang → reference dan versi dokumen hasil disimpan →
customer mendapat hasil → collection dapat dilanjutkan.

Jika koreksi dokumen belum dilakukan, status tetap menunggu koreksi. Tombol
“task selesai” tidak boleh menyatakan dokumen sudah diperbaiki.

### D. Customer melaporkan sudah membayar

Customer memasukkan jumlah, tanggal, dan reference → payment claim pending →
Finance mencocokkan sumber accounting/bank yang diizinkan → verifikasi atau
penolakan dengan bukti/alasan → pembayaran dan allocation dicatat atomik →
saldo diperbarui → customer melihat saldo tersisa atau paid.

Duplicate reference tidak boleh menggandakan allocation. Partial payment tetap
menyisakan saldo. Reversal adalah entri baru dengan referensi asal, bukan hapus
histori. Tidak ada transfer uang melalui aplikasi pada pilot ini.

### E. Bantuan dan follow-up

Customer bertanya → queue assigned/unassigned → staff mengambil tugas →
balasan customer-visible terpisah dari internal note → customer membaca dan
dapat menindaklanjuti → staff menyelesaikan dengan resolution note → riwayat
tetap tersedia setelah logout, reload, dan restart.

Jika pesan keluar gagal, kasus tidak boleh terlihat seolah customer sudah
menerima jawaban. Portal receipt, balasan tersimpan, dan delivery email adalah
tiga hasil yang berbeda.

## 6. Domain dan arsitektur yang harus dirapikan

| Entitas | Status target awal | Aturan penting |
| --- | --- | --- |
| Invoice | open / partially_paid / paid / void | Overdue dihitung dari due date + saldo, bukan mengganti payment status |
| Promise | pending_review / active / fulfilled / broken / superseded / cancelled / declined | Tidak mengurangi saldo; jumlah/date tervalidasi ulang saat approval |
| Dispute | open / reviewing / awaiting_correction / resolved / rejected | Penolakan dan resolusi memiliki alasan; reopening versioned |
| Payment claim | submitted / reviewing / verified / rejected | Claim terpisah dari payment ledger |
| Task | open / in_progress / completed / cancelled | Owner, due_at, resolution dan version |
| Delivery | queued / sending / accepted / delivered / failed / unknown | Status unknown tidak boleh di-retry membabi buta |

Saldo dihitung dari original amount + adjustment sah − allocation sah.
Simpan uang dalam integer minor units dengan metadata currency. Overpayment
tidak boleh dibuang atau menghasilkan saldo negatif diam-diam; pilot menolaknya
atau menempatkannya sebagai unapplied credit sesuai keputusan bisnis.

Desain implementasi:

- Versioned migrations dan backup sebelum migrasi; backfill legacy action
  tanpa mengubah promise/dispute menjadi pembayaran.
- Service layer per fitur menangani command, transaksi dan audit. Routes,
  UI dan AI memanggil aturan domain yang sama, bukan tiga implementasi berbeda.
- Setiap write memakai request ID, version/precondition, actor/source, serta
  audit atomik. Same key/body mengembalikan hasil yang sama; key berbeda body
  konflik; stale version menghasilkan konflik yang dapat dipulihkan di UI.
- Permission dan tenant scope berasal dari sesi terotorisasi. External_id unik
  per tenant dan source; payload customer tidak menentukan scope sendiri.
- Outbox ditulis dalam transaksi business event. Worker melakukan delivery dengan
  backoff, dedup, lease, dan status unknown/reconciliation. Jangan menjanjikan
  exactly-once untuk efek jaringan eksternal.
- Contract API terdokumentasi dan diuji bersama frontend. Tentukan bentuk error
  field, forbidden, expired, conflict, retryable dan delivery_unknown.
- SQLite boleh tetap untuk development. Pilihan storage pilot ditetapkan melalui
  keputusan deployment: kebutuhan concurrency, durable disk, backup, restore,
  dan jumlah proses. Jangan deploy state in-memory ke banyak worker tanpa desain.
- Pisahkan demo/dev/test/staging/production; seeding hanya perintah eksplisit
  untuk environment demo/test. Startup production gagal aman jika konfigurasi
  wajib hilang, bukan kembali memakai secret demo.

Approval harus melekat pada data/transaksi yang ditinjau; data berubah berarti
approval lama tidak berlaku. Ini sejalan dengan [OWASP Transaction Authorization](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html).

## 7. Rencana UI/UX — bagian dari setiap increment

Tetap gunakan BoardUI asli, semantic tokens, composite typography dan `cx()`.
Pertahankan identitas visual Operra; perubahan diarahkan ke hierarki pekerjaan
dan kejelasan feedback, bukan menambah dekorasi.

### Staff workspace

- Desktop: queue/list di kiri, detail kasus di kanan; layar kecil: list → detail
  dengan Back yang mempertahankan filter dan posisi. Hindari beberapa antrean
  besar ditumpuk sebelum detail sehingga tindakan utama tenggelam.
- Header detail selalu menunjukkan customer, invoice, saldo, due date, owner,
  status bisnis, dan next action. Pisahkan status invoice dari badge task/dispute.
- Empat area utama: Overview, Customer, Work, Activity. Payments/documents menjadi
  bagian detail kontekstual; tidak perlu delapan tab setara sejak pilot pertama.
- Search/filter/pagination server-side, saved view sederhana: My work,
  Unassigned, Due today, Waiting for customer, Payment review.
- Label balasan publik dan internal note harus sangat jelas; preview sebelum
  publish. Review payment menampilkan perubahan saldo sebelum dan sesudah.
- Refresh queue tidak membuang draft atau menghentikan sesi voice. Konflik edit
  menawarkan refresh/review dengan draft lokal aman, bukan overwrite diam-diam.

### Customer portal

- Mobile-first: siapa penagihnya, invoice apa, saldo berapa, kapan due, lalu
  empat tindakan dengan istilah sederhana.
- Form → review → konfirmasi → receipt → next step. Tampilkan hal yang benar-benar
  tersimpan dan apa yang masih menunggu Finance.
- Perpanjangan akses tidak menghilangkan histori setelah identitas contact
  terverifikasi; contact yang berbeda tidak otomatis memperoleh histori lama.
- Amount/currency/date konsisten dengan bahasa dan timezone pilihan; sediakan
  instruksi error di field yang bermasalah.
- Expired/revoked link, offline, timeout, duplicate submit, pending dan declined
  masing-masing punya pesan dan jalur pemulihan yang dapat digunakan.

### Kriteria desain yang dapat diuji

- Semua layar inti diperiksa pada lebar 360, 768 dan 1440 px, keyboard, zoom 200%,
  light/dark jika keduanya ditawarkan; tidak ada kontrol utama terpotong.
- Tidak hanya warna untuk status; label, focus, error association dan pengumuman
  hasil tersedia. Targetkan WCAG 2.2 AA pada alur pilot dan lakukan penilaian,
  bukan mengklaim patuh hanya karena memakai component library.
  Acuan: [W3C WCAG 2.2 quick reference](https://www.w3.org/WAI/WCAG22/quickref/).
- Uji tugas dengan minimal tiga pengguna representatif: customer mengirim issue,
  collector menemukan pekerjaan berikutnya, reviewer menyelesaikan satu claim.
  Catat keberhasilan tanpa bantuan, kebingungan label dan langkah yang terbuang.
- Loading, kosong, gagal, forbidden, stale, berhasil dan uncertain adalah state
  desain wajib. Data gagal dimuat tidak ditampilkan sebagai angka nol.

## 8. Tahapan, dependensi, dan gate kelulusan

Owner berikut adalah fungsi tanggung jawab, bukan asumsi bahwa orangnya sudah ada.
Satu orang boleh merangkap, tetapi reviewer hasil harus ditentukan.

| Tahap | Deliverable | Penanggung jawab | Gate sebelum lanjut |
| --- | --- | --- | --- |
| M0 — baseline aman | Audit diff, inventaris route/role, runtime stabil, status docs, demo isolation, bukti test/build/browser | Engineering + QA | Tidak ada startup reset di mode operasional; baseline dapat direproduksi; gap lama tercatat |
| M1 — fondasi bisnis | Migrations, status terpisah, permission model, error/idempotency contracts | Backend + Finance owner | Legacy data terjaga; konflik/retry/restart/tenant diuji; aturan saldo disepakati |
| M2 — data dan akses | Auth anggota nyata, company settings, CSV intake, billing contact/session | Full-stack + admin pilot | Import non-seed berhasil; expired/revoked/foreign access ditolak; histori akses jelas |
| M3 — operasi Collect lengkap | Portal + staff review/reply, owner/deadline, dispute correction, promise amendment, ledger/manual reconciliation | Full-stack + Finance + UX | Skenario B–E selesai dengan dua sesi terpisah; partial payment dan correction failure benar |
| M4 — komunikasi yang dapat dipercaya | Satu sender, outbox, hasil delivery, suppress/reminder rules | Backend + integrasi + QA | Inbox uji menerima pesan; gagal/unknown terlihat; restart dan duplikat tidak menagih dua kali |
| M5 — pilot terkendali | Staging, observability, backup/restore, akses terbatas, UAT, support/runbook | QA + operasional + pemilik produk | Checklist rilis lulus dan penerimaan Finance/customer dicatat |
| M6 — perluasan | Care handoff lengkap, Sales intake/pipeline, lalu customer voice | Pemilik fitur + QA | Tiap fitur memenuhi gate manual dan browser sendiri sebelum automation/voice |

Dependensi utama: M0 → M1 → M2 → M3 → M4 → M5. Desain UI dan persiapan test
berjalan bersama tiap tahap; bukan milestone kosmetik terpisah. Auth model dapat
dirancang paralel dengan domain M1, dan adapter delivery dievaluasi menggunakan
data sintetis; keduanya tidak boleh dibuka lebih dulu kepada customer nyata.

Voice boleh diuji terpisah menggunakan data sintetis setelah provider disetujui,
tetapi tidak memblokir penyelesaian workflow manual. Estimasi per ticket dibuat
setelah M0 dan keputusan pilot; jangan menjanjikan seluruh tahap dalam satu sprint.

## 9. Backlog pertama yang siap dipecah menjadi pekerjaan

P0 = penghalang data nyata / integritas; P1 = wajib untuk pilot lengkap;
P2 = perluasan setelah pilot. Urutan dalam milestone tetap mengikuti dependensi.

| ID | Pri. | Pekerjaan | Bukti selesai minimum |
| --- | --- | --- | --- |
| OP-01 | P0 | Bekukan baseline dan kelompokkan dirty diff tanpa membuang perubahan pengguna | Daftar perubahan milik siapa, route satu kali, versi runtime, full-suite/typecheck/build dengan hasil tercatat |
| OP-02 | P0 | Pisahkan demo seed/reset dan konfigurasi produksi | Startup tanpa sentinel demo tidak menghapus data; reset tidak dapat dijalankan di mode produksi; tes DB berisi data sintetis bertahan restart |
| OP-03 | P0 | Karakterisasi portal baru dan samakan dokumen | Customer submit → staff review → customer baca/reload; revoke; stale reopen; bukti dua sesi browser, bukan hanya API tests |
| OP-04 | P0 | Migrasi invoice/promise/dispute/payment/task | Legacy actions utuh; status migrasi benar; rerun migration aman; restore diuji |
| OP-05 | P0 | Auth dan permissions pilot | Invite anggota, login/logout/expiry/revoke, department/tenant/record checks; demo accounts tidak aktif di mode pilot |
| OP-06 | P1 | Intake invoice dan billing contacts | Preview row error/duplicate; batch commit/retry; source reference; saldo/currency tervalidasi |
| OP-07 | P0 | Customer identity/session dan histori yang aman | Undangan singkat + pembuktian kontak, throttling, revoke; replacement session benar; tidak ada contact lain melihat histori |
| OP-08 | P1 | Queue dan detail UI staff | Assignment, deadline/filter/page, deep link; draft aman saat refresh; desktop/mobile/keyboard screenshots |
| OP-09 | P1 | Dispute resolution dan promise amendment | Salah PO → awaiting correction → dokumen hasil → customer diberi tahu → janji baru; keputusan concurrent tidak overwrite |
| OP-10 | P1 | Payment claim → ledger verification | Bukti wajib; partial/full/reject/reversal; duplicate reference; actor dan audit; tidak ada uang berubah dari claim saja |
| OP-11 | P1 | Delivery outbox + Email Studio integration | Approved bound message → accepted/delivered/failed/unknown; retry/restart/reconciliation; tetap ada batas sender/recipient |
| OP-12 | P1 | Rilis pilot dan pengukuran | Backup restore, alarm, runbook, UAT, acceptance per role, issue triage dan keputusan go/no-go |

Ticket harus menyebut scope, non-goals, schema/contract change, acceptance,
test evidence, migration/rollback, dan UI states. Pecah OP-04/05/08/09/10 jika
terlalu besar untuk satu perubahan yang bisa direview. Jangan edit file domain
yang sama secara paralel sebelum kontraknya disepakati.

## 10. Test matrix dan definisi selesai

| Kelompok | Skenario wajib | Bukti yang disimpan |
| --- | --- | --- |
| Access | Customer lain/tenant lain/role lain, direct URL/API, expired/revoked session | Automated API tests + browser permission states |
| Validation | Amount/date/currency, melebihi saldo, note kosong/panjang, invalid import | Field-level UI + server rejection; tidak ada partial write |
| Idempotency | Double-click, lost response, retry sesudah restart, key reuse beda body | Satu efek bisnis, receipt tetap dapat ditemukan |
| Concurrency | Dua reviewer, invoice berubah sebelum approve, reopen stale, assignment race | Conflict eksplisit, keputusan pertama tidak tertimpa |
| Domain | Promise broken/revised; dispute ditolak/diterima; partial/full/reversal | Saldo dan status sesuai ledger; histori utuh |
| Customer–staff | Submit → queue → owner → reply → receipt/history → follow-up | Dua sesi browser tanpa berbagi staff cookie |
| Delivery | Timeout setelah send, duplicate webhook, out-of-order event, revoked recipient | Tidak mengaku delivered tanpa bukti; recovery terdokumentasi |
| Recovery | API offline, reload, deploy/restart, failed migration, restore backup | Tidak kehilangan committed outcome; draft tidak menjadi outcome |
| UI | 360/768/1440, keyboard/focus, panjang nama/note, empty/error/loading | Screenshot state penting + task-based usability notes |
| AI/voice | Provider unavailable, mic denied, interruption, revised draft, disconnect | Manual fallback; tidak ada write dari draft belum dikonfirmasi |

Setiap fitur selesai hanya jika:

1. Customer dan staff dapat menyelesaikan tugasnya, bukan hanya melihat halaman.
2. Hasil persisten terbukti sesudah reload/restart dan penerimaan ulang aman.
3. Permission, audit dan failure recovery diuji.
4. Browser acceptance lulus pada role dan viewport terkait; TypeScript bukan UI test.
5. Teks UI membedakan saved, reviewed, sent, delivered, dan paid.
6. Dokumentasi, demo data, migration dan support notes sesuai implementasi.
7. Tidak ada blocker integritas, akses, atau kehilangan data yang terbuka.

Usulan ukuran pilot: waktu respons pertama, umur queue, jumlah unassigned/overdue
tasks, completion rate tiap alur, error rate, delivery_unknown dan backlog,
saldo/recovered amount per currency. Tetapkan periode, denominator dan data source;
setiap KPI dapat dibuka ke record penyusunnya. Target numerik performance/SLA
ditentukan setelah volume dan baseline diukur, bukan dibuat agar dashboard terlihat baik.

## 11. Rilis, rollback, dan operasional

- Development/test memakai data sintetis. Staging terpisah dan pengiriman dibatasi
  ke inbox uji. Aktivasi pilot memerlukan persetujuan perusahaan dan kontak tujuan.
- Perubahan schema memakai expand/backfill/verify/contract. Rollback aplikasi harus
  kompatibel dengan data baru; destructive down-migration bukan jalan pemulihan default.
- Latihan restore backup sebelum membuka pilot, bukan hanya membuktikan file backup ada.
  Tetapkan retention, target kehilangan data maksimum dan waktu pemulihan dengan owner.
- Feature flag untuk delivery/AI/voice; mematikan integrasi tetap menyisakan portal
  dan operasi manual. Read-only mode tersedia untuk gangguan integritas.
- Log correlation ID, tenant dan business reference secukupnya; jangan log token,
  credential, atau isi sensitif tanpa kebutuhan/retention yang disetujui.
- Alarm minimal: API errors, job overdue/dead-letter, delivery unknown, kegagalan
  auth berulang, backup failure, dan provider unavailable.
- Pilot dibuka bertahap kepada cohort yang disepakati. Perluasan hanya setelah
  owner meninjau hasil dan incident, bukan otomatis karena semua test berwarna hijau.

## 12. Sesudah Collect

**Care:** lengkapi take ownership → human reply → customer receive → resolution
reason → reopen. Amankan identitas sebelum lookup sensitif, buat resume/recovery
sesi, perbaiki definisi KPI resolved, dan uji provider/mic nyata secara terpisah.

**Sales:** tambah public/internal intake, dedup contact, owner dan pipeline,
consent/outreach rules, follow-up outcome, kemudian satu calendar/CRM adapter.
Internal follow-up bukan appointment sampai pihak calendar mengonfirmasi.

**AI/voice customer:** gunakan sesi customer yang sudah terotorisasi; server
menetapkan scope; shared business commands tetap sama. Semua draft mempunyai
review/confirmation yang sesuai dan alternatif form. Ukur task completion,
correctness, handoff, latency dan biaya per sesi; jangan hanya menilai suara lancar.

**Recruit/Procure:** baru discovery scope setelah prioritas di atas lulus.
Recruit memerlukan review manusia atas bukti dan keputusan; Procure memerlukan
approval anggaran/vendor. Keduanya bukan varian UI chatbot yang bisa langsung disalin.

## 13. Keputusan pengguna yang diperlukan pada waktunya

| Keputusan | Default rencana sementara | Dibutuhkan paling lambat |
| --- | --- | --- |
| Sasaran terdekat | Pilot Collect satu perusahaan | Sebelum scope M1 dikunci |
| Bahasa, currency, timezone, volume | Belum ditentukan; jangan menyimpulkan dari seed USD | Sebelum OP-06 |
| Sumber invoice/payment | CSV intake + verifikasi manual berbukti; tidak memindahkan uang | Sebelum OP-06/10 |
| Pembuktian billing contact dan sender | Kontak terdaftar + mekanisme verifikasi yang disetujui | Sebelum OP-07 |
| Hosting/storage/retention | Keputusan tertulis setelah kebutuhan concurrency/recovery diketahui | Sebelum staging pilot |
| Tim, deadline, budget provider | Belum ada estimasi kalender yang bisa dipertanggungjawabkan | Setelah baseline M0 |

Tidak perlu menunggu semua keputusan untuk memulai M0. Tidak perlu membeli atau
menghubungkan layanan apa pun untuk audit baseline dan perencanaan domain.

### Langkah implementasi pertama — konteks rencana awal

Kerjakan OP-01 → OP-02 → OP-03 sebagai satu milestone baseline yang jelas:
pertahankan dirty changes, cegah reset otomatis di mode operasional, dan buktikan
portal yang sudah ditulis melalui dua sesi customer/staff. Hasil milestone adalah
laporan bukti dan daftar bug terurut, bukan klaim seluruh Operra sudah selesai.
Status pelaksanaan terbaru ada di tabel awal dan bukti increment di bawah;
paragraf ini bukan instruksi untuk mengulang OP-02 yang sudah diimplementasikan.

## Sumber lokal audit

- `apps/api/app/main.py`, `app/config.py`, `app/services/auth.py`,
  `app/api/routes/auth.py`, `app/repositories/company.py`.
- `apps/api/app/features/collect/{repository,routes,portal}.py` dan
  `apps/api/tests/test_collect_portal.py`.
- `apps/web/src/features/collect/{collect-workspace,customer-portal,customer-review}.tsx`.
- `apps/api/app/features/care/routes.py`, `apps/web/src/features/care/care-workspace.tsx`.
- `docs/{AI_HANDOFF,COLLECT_SLICE,PRODUCT_WORKFLOWS,EMAIL_STUDIO,SALES_SLICE,FEATURE_STRUCTURE}.md`.

`PRODUCT_WORKFLOWS.md` melengkapi spesifikasi target; snapshot implementasi dan
urutan prioritas dalam dokumen ini lebih baru daripada bagian audit lamanya.

## Bukti implementasi OP-04a — fondasi migrasi (25 September 2026)

Scope ini adalah bagian awal OP-04, bukan penyelesaian M1 atau izin migrasi data
operasional. Implementasi dan tes hanya dijalankan terhadap database sintetis.

- `app/storage/migrations.py`: versi berurutan per scope, nama/checksum immutable,
  transaksi `BEGIN IMMEDIATE` untuk serialisasi, dan rollback seluruh batch pending.
  Riwayat versi berlubang/lebih baru/checksum berubah ditolak. SQL migrasi tidak
  boleh melakukan commit sendiri, mengubah PRAGMA atau attach database lain.
- `features/collect/migrations.py`: baseline v1 membuat/adopsi tabel invoice dan
  action yang sudah ada tanpa backfill atau perubahan saldo/status. Kolom wajib
  dan foreign-key consistency diperiksa sebelum mencatat keberhasilan. Ini bukan
  pembanding penuh semua tipe/constraint/index schema legacy yang mungkin diedit.
- `CollectRepository.initialize_collect()` menggunakan runner tersebut. Pada
  startup berikutnya, database legacy mendapat ledger `operra_schema_migrations`;
  baris invoice/action tidak ditulis ulang. Fresh database tetap tidak di-seed.
- Tabel portal, Care, Sales dan Email belum dipindahkan ke katalog migrasi.
  Baseline v1 bukan model domain baru: `overdue/promised/disputed` masih dipakai.
- `app/storage/maintenance.py`: SQLite backup API menyalin snapshot termasuk WAL
  yang sudah committed, memeriksa integritas, dan hanya menerima tujuan baru.
  Tidak ada restore in-place, hapus file lama, atau destructive down-migration.
  Jika copy gagal setelah file tujuan dibuat, file parsial ditinggalkan untuk
  inspeksi; jangan menganggapnya backup sah tanpa keluaran sukses.

Tes final terfokus: **42 passed** untuk migrasi + startup. Meliputi rerun/upgrade, rollback
DDL dan DML, konkurensi, riwayat versi rusak, transaksi pemanggil, adopsi legacy
tanpa perubahan rowid/action order, schema salah/orphan, serta backup→restore→upgrade
dengan data WAL. Full backend: **285 passed** (97,80 detik); setelah itu guard
untuk database yang sudah di-attach pemanggil ditambahkan dan tercakup pada 42
tes terfokus yang diulang (2,13 detik). Ada satu warning deprecation Starlette/httpx
yang sudah ada sebelumnya. Tidak ada perubahan frontend dalam increment ini.

### Runbook recovery dasar (belum gate rilis pilot)

Dari `apps/api`, dengan path eksplisit dan direktori tujuan yang sudah ada:

```powershell
..\..\.venv\Scripts\python.exe -m app.storage.maintenance --source <database.db> --destination <backup-baru.db>
..\..\.venv\Scripts\python.exe -m app.storage.maintenance --source <backup-baru.db> --destination <restore-baru.db>
```

Untuk pemulihan nyata: hentikan writer dan aplikasi terlebih dahulu, simpan DB
lama, restore ke path baru, cocokkan versi aplikasi/schema, lalu validasi record
dan alur bisnis sebelum mengubah `OPERRA_DATABASE_PATH`. Copy tidak otomatis
mengalihkan aplikasi. Backup sebelum maintenance dan pengujian restore tidak
menggantikan keputusan retention, akses file backup, RPO/RTO dan penerimaan owner.
Perlakukan backup sebagai data sensitif dengan izin filesystem yang sesuai.

**OP-04b tersisa:** lifecycle independen, pemetaan setiap legacy action tanpa
kehilangan audit, migration backfill dan jalur tulis domain baru bersama tes
konflik/retry/tenant. Jangan menandai invoice paid dari promise atau laporan customer.

## Bukti OP-04b tahap expand — kontrak baca status (25 September 2026)

Migration v2 menambah view `collect_invoice_states`, tanpa menulis ulang invoice,
saldo, action maupun rowid. Baseline v1 tidak diubah. Ini proyeksi kompatibilitas
dari status legacy, **bukan** tabel lifecycle independen dan bukan ledger pembayaran.

- `balance_status`: `outstanding` untuk saldo positif; selain itu `unknown`.
  Tidak menyimpulkan paid/partial dari promise atau klaim customer.
- `promise_status`: `recorded` ketika legacy `promised`; `none` untuk dua state
  legacy lain; `unknown` untuk nilai tak dikenal. `none` berarti tidak aktif,
  bukan tidak pernah ada janji dalam riwayat.
- `dispute_status`: `under_review` ketika legacy `disputed`; `none` untuk dua
  state legacy lain; `unknown` untuk nilai tak dikenal. Reopen tidak menghapus audit.
- List/detail staff (termasuk schema hasil tool), snapshot invoice task, dan
  public portal membaca proyeksi yang sama. Jalur tulis lama tetap transactional;
  tidak ada kolom state kedua yang harus disinkronkan. `status` lama dipertahankan.
- Komponen ringkasan bersama menampilkan Balance / Payment promise / Invoice
  dispute menggunakan token dan typography BoardUI. Janji diberi keterangan
  `Recorded · not a payment`; portal memvalidasi tiga field sebelum merender.

Verifikasi: **292 tes backend passed**, typecheck dan production build passed.
Tes mencakup upgrade v1→v2/rerun tanpa perubahan baris, state legacy tak dikenal,
isolasi tenant, direct staff write/retry/list/task, review customer accepted/declined
untuk empat jenis permintaan, serta reopen dan saldo tetap utuh. Ada satu warning
deprecation Starlette/httpx yang sudah ada sebelumnya. `git diff --check` lolos;
graph diperbarui melalui `graphify update .`.

Browser pada build produksi lokal dengan DB sintetis: login Finance, catat janji
invoice INV-8821, periksa ringkasan staff dan customer. Keduanya menunjukkan
outstanding $14,800.00 dan janji recorded, bukan paid. Screenshot ringkasan staff
dan portal diperiksa; portal mobile viewport 360 px memiliki client/scroll width
350/350 tanpa overflow horizontal. Override viewport dipulihkan. Ini bukan audit
responsif semua role/halaman. Tidak ada deploy, pengiriman provider, atau migrasi
database operasional. Tautan dan janji browser hanya untuk data uji lokal.

Langkah berikutnya: desain dan implementasi penyimpanan promise/dispute independen
beserta backfill dari action log, preservasi audit dan jalur review/reopen atomik.
Ledger payment, amendment janji, correction dispute dan gate pilot tetap belum selesai.

## OP-04b — pemeriksaan riwayat sebelum backfill (increment 25 September)

`app/features/collect/backfill.py` menyediakan planner read-only untuk memetakan
legacy action menjadi kandidat riwayat promise/dispute. Tidak ada migration v3,
perubahan startup, perubahan schema, atau cutover jalur tulis dalam increment ini.

Kontrak pemetaan:

- Replay mengikuti urutan `created_at,rowid` yang digunakan aplikasi, bukan urutan
  UUID. Tenant dan invoice tetap menjadi batas; ID sama di tenant lain tidak tercampur.
- Promise/dispute merujuk action asal; actor, timestamp dan catatan asli tidak
  ditulis ulang. Janji historis bertanggal lampau tetap sah untuk dipetakan.
- Reopen harus menunjuk outcome aktif yang sama, cocok previous/resulting status,
  memiliki konfirmasi dan catatan. State hasil disebut `reopened`, bukan fulfilled,
  paid, resolved atau cancelled. Outcome sesudahnya menjadi record terpisah.
- Status tanpa riwayat pendukung, outcome tumpang tindih, JSON/payload/audit rusak,
  jenis action/status tak dikenal, saldo legacy invalid, dan orphan action menjadi
  issue terstruktur. Invoice bermasalah tidak memperoleh kandidat plan.
- Task yang dikenal tidak diubah menjadi outcome; planner ini tidak memvalidasi
  lifecycle task, ledger, identitas customer, atau seluruh schema. Tidak ada
  inferensi pembayaran maupun perbaikan otomatis data ambigu.

Jalankan dari `apps/api` dengan path backup eksplisit:

```powershell
..\..\.venv\Scripts\python.exe -m app.features.collect.backfill --source <backup.db>
```

Pembacaan menggunakan SQLite `mode=ro`, `query_only` dan satu transaksi snapshot,
termasuk committed WAL. Path yang belum ada ditolak, bukan dibuat sebagai DB baru.
CLI mengeluarkan jumlah invoice serta referensi issue tanpa nama customer, amount,
atau isi note. Referensi tenant/invoice tetap internal: jangan publikasikan output.
Exit `0`: tidak ditemukan masalah dalam scope planner; `2`: ada issue yang harus
ditinjau; `1`: file/schema/integritas tidak dapat diperiksa. `ready=true` bukan
izin migrasi atau tanda siap produksi. Kandidat wajib dihitung dan diverifikasi
ulang dalam transaksi migrasi kelak, bukan memakai snapshot lama sebagai otoritas.

Tes mencakup history promise→reopen→dispute, timestamp tie, tenant/orphan,
invalid payload dan balance, byte database tetap sama pada fixture non-WAL,
committed/uncommitted WAL, exit CLI, serta hasil direct staff dan review portal.
Verifikasi increment: **37 tes planner passed**, **329 tes full backend passed**
(84,09 detik), satu warning deprecation Starlette/httpx yang sudah ada. Graph kode
diperbarui dengan `graphify update .`; tidak ada build frontend baru karena tidak
ada perubahan frontend.
Tidak ada database operasional yang diperiksa atau diubah. Tidak ada perubahan UI
dalam increment ini; bukti browser sebelumnya tidak dianggap pengujian baru.

Berikutnya: migration penyimpanan lifecycle dengan gate pemeriksaan ini, backfill
atomik, perbandingan hasil sebelum/sesudah, lalu integrasi semua jalur tulis dan
pengujian rollback/retry/concurrency. Jangan menganggap planner sebagai backfill selesai.

## OP-04b — storage dan transactional dual-write (26 September 2026)

Increment ini menerapkan migration v3, bukan hanya planner. Migration v1/v2 dan
checksum lamanya tetap utuh. Tabel `collect_promises` dan `collect_disputes`
menyimpan record terpisah; sumber actor/timestamp/note tetap action log asli.
Foreign key komposit mengikat tenant, invoice dan action yang sama. Unique index
membatasi satu record aktif per jenis/invoice; helper transaksi juga memeriksa
kedua tabel agar aturan legacy satu outcome aktif tetap berlaku.

- Runner mendukung precondition bernama yang masuk checksum. Validator wajib
  tersedia dan hanya boleh membaca; write, PRAGMA, commit/rollback ditolak.
- Gate history v1 direplay di bawah `BEGIN IMMEDIATE` yang sama dengan v3. History
  ambigu menolak seluruh pending batch sebelum schema/backfill v3 dijalankan.
- Backfill mempertahankan nominal, tanggal dan action asal janji, beserta relasi
  reopen; tidak mengubah invoice/action/rowid atau menandai pembayaran selesai.
- Staff manual dan voice melalui repository, acceptance customer melalui portal,
  serta review-outcome sekarang menulis record lifecycle dalam transaksi yang sama
  dengan action, status legacy dan audit review. Retry exact tetap satu efek bisnis.
- Reopen hanya mengubah record aktif dengan expected action ID yang cocok. Review
  tanpa record aktif ditolak, termasuk status legacy yang rusak. Tidak ada silent repair.
- Setelah migrasi, initialization memeriksa kesamaan lifecycle dengan replay audit
  dalam snapshot terkunci. Drift/missing record menghentikan startup tanpa repair.
  Pemeriksaan ini membaca seluruh history Collect; kapasitas/latensi pada volume
  besar belum diukur dan bukan klaim skalabilitas produksi.

**Batas transisi:** view/API/UI masih membaca projection v2 dari status legacy.
Ini storage/backfill + dual-write, bukan cutover domain sepenuhnya. State yang
tersedia baru recorded/under_review/reopened. Revisi janji, broken/fulfilled,
penyelesaian/koreksi dispute, task lifecycle baru dan ledger payment belum selesai.
Tidak ada perubahan frontend, build frontend baru atau browser acceptance baru.

Tes mencakup v2→v3/rerun/restart, history antar-tenant dengan ID sama, timestamp tie,
data ambigu, missing validator, larangan write dari validator, rollback seluruh
batch setelah backfill, initialization concurrent, retry staff, composite FK,
rollback audit portal serta rollback ketika update lifecycle reopen gagal.
Fixture startup diperbaiki untuk mencatat dispute lewat jalur bisnis, bukan hanya
mengubah kolom status tanpa audit. Kasus corrupt tetap diuji sebagai penolakan.

Hasil final increment: **343 tes full backend passed** (92,53 detik), termasuk
13 tes lifecycle khusus; satu warning deprecation Starlette/httpx yang sudah ada.
`git diff --check` lolos dan graph kode diperbarui. Bukti ini tidak mencakup
browser ulang atau deployment karena kontrak UI tidak diubah.

**Sebelum menjalankan versi ini pada DB yang sudah ada:** buat dan periksa backup
melalui runbook OP-04a, lalu jalankan planner terhadap salinannya. Startup berikutnya
akan mencoba migration v3; jika gagal, jangan hapus ledger, reset DB atau membuat
action fiktif untuk meloloskan gate. Tinjau issue pada backup dengan Finance owner.
Jangan menjalankan writer versi lama setelah v3. Downgrade/restore harus melalui
prosedur offline ke path baru dan verifikasi data; tidak ada destructive down-migration.
Seluruh eksekusi pada increment ini hanya memakai database tes sementara.

Berikutnya: ubah pembacaan status/detail menjadi bersumber pada lifecycle, dengan
kontrak API kompatibel serta tes konsistensi staff/customer/task. Setelah itu baru
perluas state dan aturan amendment/resolution; jangan langsung mengaktifkan pilot.
