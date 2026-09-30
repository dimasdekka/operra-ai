# Operra: rencana fitur operasional

> Rencana eksekusi dan audit kelanjutan terbaru ada di
> [PROJECT_EXECUTION_PLAN.md](PROJECT_EXECUTION_PLAN.md). Dokumen ini tetap
> menjadi spesifikasi target. Portal Collect dan reopening outcome sudah memiliki
> implementasi awal; jangan membaca snapshot audit di bawah sebagai status terkini
> atau menganggap implementasi tersebut sudah lulus acceptance produksi.

Tanggal: 24 September 2026. Dokumen ini membedakan implementasi saat ini dari
target produk. Ini adalah spesifikasi implementasi, bukan klaim bahwa semua
fitur berikut sudah tersedia. Prioritas: selesaikan Collect, tutup loop Care
dan Sales, baru perluas ke Recruit/Procure.

## 1. Snapshot audit 24 September dan definisi selesai

**Batas snapshot:** paragraf audit berikut dipertahankan sebagai konteks rencana
awal, bukan status terkini. Portal/review/reopen kemudian diimplementasikan; v3 kini
memiliki storage promise/dispute dan backfill teruji. View v4 kini membaca lifecycle
aktif untuk list/detail/task/portal dengan bentuk respons dan saldo tetap;
amendment/resolution lengkap, ledger, identitas nyata, delivery dan pilot belum selesai.
Gunakan checklist rencana utama untuk menentukan pekerjaan yang belum dikerjakan.
Update izin setelah v4: capability tindakan staff Collect sudah eksplisit dan
diuji pada HTTP/voice; membership persisten, invite/revoke sesi dan identitas
produksi tetap target berikutnya, bukan fitur selesai.
Update 28 September: sesi staff persisten, expiry dan logout server-side sudah
diimplementasikan. Membership/invite, admin revoke dan penghentian koneksi aktif
tetap belum selesai; cookie stateless lama membutuhkan login ulang.
Increment berikutnya pada 28 September: auth v2 menambah membership persisten dan
API Executive list/disable/enable. Disable mencabut semua sesi secara atomik;
enable memerlukan login baru. Update 29 September: UI anggota Executive tersedia,
termasuk review dua langkah, audit note dan recovery konflik dua tab. Invite,
role editor dan identitas produksi belum tersedia. Gunakan bukti terbaru di rencana
utama, bukan snapshot di bawah.

Collect saat ini memiliki API Finance, penyimpanan SQLite, audit, pencatatan
promise/dispute, task internal, task resolution, serta voice sandbox staff.
Work queue lintas invoice ditambahkan dan diperbaiki dalam pekerjaan ini.
Customer belum memiliki portal Collect. Voice Collect mengharuskan employee
login dan role-play; company/PO matching bukan verifikasi identitas produksi.
Invoice dan akun masih data demo. Belum ada import invoice, pengiriman reminder,
rekonsiliasi pembayaran, atau penyelesaian dispute yang membuka kembali invoice.

Definisi fitur selesai: pengguna bisa memulai, menerima hasil tersimpan,
melanjutkan setelah reload/restart, menangani kegagalan, dan menyelesaikan kasus.
Setiap aksi memiliki pemilik, status, bukti hasil, dan tindakan berikutnya.
UI hanya menyebut pesan terkirim, pembayaran diterima, atau dokumen dikoreksi
setelah sistem yang berwenang mengonfirmasi hasil tersebut.

## 2. Pengguna dan batas akses

| Pengguna | Pekerjaan | Data dan kewenangan |
| --- | --- | --- |
| Customer billing contact | Melihat invoice sendiri, janji bayar, melaporkan masalah, meminta bantuan | Hanya customer/invoice yang diotorisasi; tidak melihat catatan internal |
| Collector | Menangani antrean, mencatat kontak, memantau komitmen, follow-up | Portofolio perusahaan dan assignment; tidak mengesahkan payment sendiri |
| Finance reviewer | Memutuskan dispute, koreksi, review payment evidence | Alasan keputusan wajib; perubahan jumlah melalui dokumen penyesuaian |
| Manager | Membagi pekerjaan, melihat SLA, menyetujui pengecualian | Ringkasan dan histori perusahaan sendiri |
| Admin perusahaan | Mengelola anggota, kontak billing, channel dan integrasi | Tidak otomatis memperoleh hak memindahkan uang |
| AI Collect | Memahami percakapan, membaca scope invoice, menyiapkan tindakan | Tidak memilih tenant/customer, mengesahkan pembayaran atau menghapus audit |

Role tersebut merupakan target. Implementasi sekarang baru Finance manager dan
Executive pada akun demo. Migrasi role harus mempertahankan akses yang berlaku.

## 3. Alur customer Collect

1. Finance mengimpor invoice dan menghubungkannya ke customer serta billing
   contact yang sudah disahkan. Customer tidak memilih invoice dengan menebak ID.
2. Staff mengirim undangan ke kontak tersebut. Tautan acak kedaluwarsa, bisa
   dicabut, dan ditukar dengan sesi pendek; simpan hash token di server.
   Verifikasi tambahan melalui kontak terdaftar sebelum membuka data tagihan.
   Link gagal/expired menyediakan permintaan undangan ulang tanpa membocorkan invoice.
3. Halaman customer menampilkan perusahaan penagih, nomor invoice, dokumen,
   total, saldo, mata uang, jatuh tempo dan status terkini.
4. Customer memilih: janji bayar, ada masalah, sudah membayar, atau minta bantuan.
   Percakapan text/browser voice merupakan jalur tambahan atas aksi yang sama.
5. Sebelum submit, tampilkan rangkuman field. Setelah commit, tampilkan receipt
   berisi reference ID, waktu, apa yang tercatat dan tindakan berikutnya.
6. Customer dapat kembali untuk melihat hasil Finance dan responsnya sendiri.
   Internal notes, kontak customer lain dan audit teknis tidak ikut dikirim.

| Pilihan | Input | Hasil backend | Yang customer lihat |
| --- | --- | --- | --- |
| Janji bayar | Jumlah, tanggal, konfirmasi | Promise aktif, reminder terjadwal | Komitmen tercatat; saldo belum berkurang |
| Invoice bermasalah | Kategori, alasan, referensi/keterangan pendukung | Dispute terbuka dan task Finance | Nomor kasus dan waktu tindak lanjut |
| PO salah | PO yang diusulkan dan alasan | Correction request terkait dispute | Menunggu pemeriksaan, dokumen lama tetap tersedia |
| Sudah membayar | Tanggal, jumlah, reference, bukti opsional | Payment claim menunggu rekonsiliasi | Bukti diterima untuk diperiksa; belum otomatis paid |
| Minta bantuan | Pesan, channel/waktu yang diinginkan | Task dengan owner dan deadline | Permintaan bantuan tercatat, bukan janji sambungan langsung |

Bukti upload perlu pembatasan ukuran/jenis, penyimpanan privat, pemeriksaan file,
dan akses download yang terikat customer/tenant. Jangan memasukkan upload publik
sebagai jalan pintas ketika penyimpanan privat belum tersedia.

## 4. Alur staff Collect

Staff membuka antrean berdasarkan: due today, overdue follow-up, promise jatuh
tempo/terlewat, dispute menunggu review, payment claim, dan unassigned.
Filter customer, assignee, status dan tanggal; search invoice/customer;
pagination server. Prioritas berdasarkan deadline, umur piutang dan eskalasi
dengan alasan yang terlihat, bukan skor AI tanpa penjelasan.

Detail invoice memiliki ringkasan saldo, kontak, dokumen, daftar kasus terbuka,
timeline, dan next action. Tab target: Overview, Customer responses, Tasks,
Promises, Disputes, Payments, Documents, Activity. Customer portal tidak memakai
workspace ini.

Staff mengambil/ditugaskan task, mencatat hasil kerja, lalu memilih next action.
Task berstatus open, in_progress, completed atau cancelled. Deadline dan assignee
terlihat. Handoff mengganti assignee dengan histori; tidak menduplikasi kasus.
Task completed memerlukan catatan hasil dan bila relevan reference dokumen/pesan.

Contoh lengkap PO salah:

1. Customer membuat dispute PO dan usulan PO baru.
2. Collector melihat task Finance, menugaskan reviewer, dan menghentikan reminder
   otomatis untuk bagian tagihan yang sedang disengketakan.
3. Reviewer memeriksa bukti; menerima atau menolak dengan alasan.
4. Jika diterima, koreksi dokumen dilakukan melalui sistem invoice yang berwenang.
   Simpan revisi dokumen serta reference hasilnya; kegagalan tetap pending/retry.
5. Customer memperoleh dokumen baru atau alasan penolakan. Catat status delivery.
6. Setelah dispute selesai, customer dapat membuat janji bayar.
7. Saat pembayaran terverifikasi, alokasi mengurangi saldo. Lunas menutup
   collection case; sisa saldo tetap terbuka dengan next action.

Menutup task koreksi saja tidak menyelesaikan langkah 4–7. Model satu outcome
per invoice yang sekarang ada harus diganti sebelum alur ini dapat berjalan.

## 5. Status dan aturan domain

Pisahkan status invoice dari aktivitas collection:

| Entitas | Lifecycle target |
| --- | --- |
| Invoice | draft → open → partially_paid → paid; void melalui kewenangan khusus |
| Overdue | Turunan due date + saldo positif; dapat tetap overdue saat ada promise |
| Promise | active → fulfilled / broken / superseded / cancelled |
| Dispute | open → reviewing → resolved / rejected; reopen menyimpan alasan |
| Task | open → in_progress → completed / cancelled |
| Payment claim | submitted → reviewing → verified / rejected |
| Delivery | queued → sending → accepted → delivered / failed / unknown |

Saldo = nilai invoice + penyesuaian sah − alokasi pembayaran sah. Integer minor
units dengan aturan desimal mata uang; untuk tahap awal batasi ke mata uang
dua desimal yang didukung, jangan mengasumsikan semua currency dibagi 100.
Jumlah lintas currency tidak boleh dijumlahkan menjadi satu KPI.

Promise tidak mengurangi saldo. Promise parsial didukung; revisi menggantikan
promise lama dengan histori. Total janji aktif tidak boleh melebihi saldo.
Evaluasi broken setelah batas waktu pada timezone perusahaan; payment yang
terlambat sinkron tidak boleh menimbulkan penagihan ganda. Dispute dan promise
dapat hidup bersamaan untuk bagian berbeda dengan alokasi yang eksplisit.

Pembayaran diverifikasi dari sumber accounting/provider, atau review manual
yang menyimpan reference bukti dan reviewer. Klaim customer bukan uang diterima.
Payment reversal menghasilkan entri baru dan membuka kembali saldo terkait.
Perubahan concurrent memakai revision/version: konflik mengembalikan 409 dan
mengharuskan refresh. Retry ID sama dengan body sama mengembalikan hasil lama;
body berbeda ditolak. Semua perubahan dan audit bisnis commit secara atomik.

## 6. Data dan kontrak implementasi

Tambahkan migrasi versioned pada database yang ada, bukan reset seed:

| Data | Field penting |
| --- | --- |
| Billing customer/contact | tenant_id, customer_id, verified contact, timezone, channel preference |
| Invoice | external_id, customer_id, document_version, original_amount, balance, currency, due_date, version |
| Promise | invoice_id, amount, date, status, source, customer confirmation, supersedes_id |
| Dispute/correction | invoice_id, category, reason, affected_amount, proposed_change, reviewer, decision |
| Payment/allocation | source, unique external_reference, amount, invoice_id, verified_at, reversal_of |
| Task | invoice/case_id, assignee, due_at, status, resolution, version |
| Portal session | hashed token, contact_id, invoice scope, expiry, revocation |
| Outbox/delivery | business event, recipient, channel, retry_count, next_attempt, provider_id, status |

Jangan menafsirkan `promised`/`disputed` lama sebagai paid. Backfill invoice lama
dengan saldo awal dan konversi outcome menjadi entitas promise/dispute terpisah.
Simpan seluruh action lama. Uji migrasi terhadap salinan database, lalu backup
sebelum rollout. Legacy endpoints tetap kompatibel selama frontend beralih.

Kontrak target (belum diimplementasikan):

- Staff `/v1/collect/invoices/import`: preview validasi lalu commit batch retry-safe.
- Staff `/v1/collect/invoices/{id}/invitations`: buat/cabut akses billing contact.
- Public `/v1/public/collect/sessions`: tukar undangan dan verifikasi sesi.
- Public `/v1/public/collect/invoice`: hanya invoice scope sesi.
- Public `.../promises`, `.../disputes`, `.../payment-claims`, `.../help-requests`:
  body tidak menerima tenant_id, actor_id atau invoice scope bebas.
- Staff `/v1/collect/tasks`: filter/pagination; assignment dan resolution versioned.
- Staff `.../disputes/{id}/resolve`, `.../corrections/{id}/review`:
  keputusan, alasan, version dan request_id.
- Staff `.../payment-claims/{id}/review`: verify/reject dengan evidence reference.
- Integration webhook: signature, dedup event ID, out-of-order handling, reconciliation.

MVP pertama menggunakan portal browser dan tindakan manual staff yang lengkap.
Email/telepon diaktifkan setelah adapter serta hasil pengiriman bisa diverifikasi.
Scheduler persisten memakai outbox, backoff dan dead-letter queue; restart tidak
boleh menghilangkan follow-up. Recheck saldo, dispute, opt-out dan due date
sebelum setiap pengiriman; batalkan reminder yang sudah tidak relevan.

## 7. AI dan voice

Customer memulai sesi dari portal yang sudah terotorisasi. Server menetapkan
invoice/customer scope. AI dapat membaca invoice, menjelaskan, dan mengusulkan
promise/dispute/help request. UI menampilkan rangkuman yang dapat dikoreksi.
Customer confirmation atau staff review menentukan write sesuai jenis aksi.
AI tidak berwenang menandai paid, memberi potongan, atau menyetujui koreksi.

Simpan business outcome sebelum menyebut berhasil. Provider terputus menampilkan
status terputus dan menyediakan form manual. Draft yang belum disetujui tidak
menjadi outcome. Draft/transcript punya aturan retention; izin mikrofon dan
penggunaan provider ditampilkan pada entry voice. Jalankan acceptance memakai
dua browser terpisah (customer/staff), bukan hanya role-play satu employee.

## 8. Fitur utama lain

| Fitur | Customer/eksternal | Staff | Pekerjaan wajib berikutnya |
| --- | --- | --- | --- |
| Care | Chat/voice bantuan, order/refund, nomor kasus | Ambil handoff, balas, selesaikan/reopen | Tutup loop handoff sampai respons diterima customer; durable sessions dan live provider acceptance |
| Sales | Lead masuk, discovery, pilih waktu follow-up | Review kebutuhan, assign owner, tindak lanjut | Intake lead nyata, contact consent, booking/delivery dengan hasil terkonfirmasi dan pipeline outcome |
| Collect | Portal invoice dan respons billing di atas | Collection queue sampai rekonsiliasi | Prioritas implementasi utama |
| Recruit | Undangan kandidat, interview, status tindak lanjut | Review bukti, keputusan manusia, jadwal | Masih planned; bangun satu loop kandidat–HR setelah tiga fitur utama selesai |
| Procure | Karyawan membuat kebutuhan dan memantau permintaan | Validasi vendor/anggaran, approval, status pemenuhan | Masih planned; request sampai keputusan/hasil pembelian tercatat |

Dashboard bersama menghitung pekerjaan dari business records. Pisahkan jumlah
kasus selesai, task selesai, pesan terkirim, dan uang diterima. Care resolution
rate memiliki denominator dan rentang waktu; Collect menampilkan saldo, aging,
promise aktif, broken promise, dan recovered amount per currency. Sales score
adalah aturan qualification, bukan probabilitas closing. Link KPI membuka
record yang membentuk angka itu. Keadaan unavailable bukan angka nol.

## 9. Urutan kerja dan acceptance gate

| Tahap | Deliverable | Syarat selesai |
| --- | --- | --- |
| 0 — perbaikan sekarang | Queue staff, kontrak konsisten, hapus duplikasi, status loading/error, tests | API tunggal, task terbuka lintas invoice, tenant terisolasi, closure/retry benar |
| 1 — domain lengkap | Migrasi status, dispute resolution, promise amendment, payment claims | PO dispute → resolution → promise dapat dilakukan; histori lama tetap ada |
| 2 — data dan customer | Import, billing contact, invitation/session, portal dan receipt | Dua browser customer/staff; customer response muncul di queue dan bertahan restart |
| 3 — operasi staff | Assignment, deadline, filter, pagination, customer-visible reply | Satu kasus diselesaikan owner, reviewer dan customer dengan audit lengkap |
| 4 — delivery dan payment | Outbox, satu delivery adapter, satu sumber rekonsiliasi | Retry/restart aman, delivery failure terlihat, partial/full payment mengubah saldo benar |
| 5 — voice customer | Scope sesi portal, draft review, manual fallback | Live provider/mikrofon; interruption, perubahan keputusan, disconnect diuji |
| 6 — kesiapan penggunaan | Real employee auth, onboarding, backup/restore, observability | Tidak bergantung akun/password demo; acceptance end-to-end lulus |

Skenario penerimaan wajib: akses tenant/customer lain ditolak; undangan expired
dan revoked ditolak; double submit menghasilkan satu record; concurrent review
tidak overwrite; promise terlewat masuk antrean; dispute terselesaikan dapat
dilanjutkan; payment parsial menyisakan saldo; callback duplikat tidak menggandakan
uang; koreksi gagal tidak mengaku sukses; reload/restart mempertahankan hasil;
provider mati tetap memungkinkan form; keyboard/mobile dan empty/error states.

Pilihan eksternal yang masih perlu ditetapkan menjelang tahap 4: sistem invoice
yang menjadi sumber utama, kanal pengiriman pertama, identitas pengirim, sumber
payment, dan deployment target. Spesifikasi domain serta portal dapat dikerjakan
sebelum pilihan provider tersebut; jangan mengarang integrasi yang belum terpasang.
