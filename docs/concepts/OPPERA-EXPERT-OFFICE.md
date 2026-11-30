# OPPERA Expert Office

Status: usulan pengembangan yang mempertahankan inti aplikasi sekarang. Belum diimplementasikan atau dipilih pengguna sebagai arah final.

Tanggal: 8 November 2026, WIB.

## Pengembangan agent yang sedang dievaluasi

Untuk permintaan integrasi agent dan konsep yang lebih kuat, lihat [OPPERA Unblock](./OPPERA-UNBLOCK.md): agent yang pekerjaannya terhenti dapat meminta bantuan ahli manusia, membawa konteks yang diizinkan, membeli hasil kerja terbatas, lalu melanjutkan task semula setelah verifikasi.

Unblock adalah varian yang direkomendasikan untuk diuji sebagai arah agent, belum keputusan implementasi pengguna. Model ekonominya berbasis hasil kerja yang diterima. Aturan tarif per blok konsultasi di dokumen Expert Office ini tetap merupakan model konsultasi terpisah; keduanya tidak boleh menagih dua kali untuk pekerjaan yang sama.

## Keputusan produk

OPPERA menjadi kantor konsultasi Web3 tempat komunitas menghadirkan ahli, pengunjung menemukan orang yang tersedia, lalu menjalankan sesi berbayar dengan tarif, batas biaya, penerima, dan aturan pengembalian yang disepakati sebelum mulai.

Kalimat produk: **Temui ahli yang tersedia, sepakati biaya, dan selesaikan sesi dalam kantor yang sama.**

Target awal yang diusulkan adalah developer relations office untuk komunitas Web3: bantuan debugging, review arsitektur, atau konsultasi teknis langsung. Sesi review bukan audit keamanan dan tidak menjanjikan hasil teknis tertentu.

Track utama: **Real-World Money**, karena inti produknya adalah pembayaran jasa dan receipt. AI receptionist tidak dengan sendirinya menjadikan produk ini Agent Economy.

## Mengapa sesuai dengan OPPERA

Aplikasi sekarang sudah mempunyai peta kantor, avatar manusia, status ketersediaan, percakapan berbasis kedekatan, meeting, chat, kalender, dan penempatan meja. Fitur-fitur tersebut menjadi bagian langsung dari menemukan ahli dan menjalankan konsultasi.

Contoh: seorang builder menemui ahli kontrak yang sedang tersedia, menyepakati sesi maksimal 15 menit, lalu berdiskusi di ruang privat. Billing mengikuti kesepakatan sesi yang eksplisit; mendekati avatar tidak pernah memulai tagihan.

OPPERA CLEAR tetap disimpan sebagai konsep lain. Expert Office dipilih dalam dokumen ini karena kecocokannya dengan produk yang ada, bukan karena dibuktikan mempunyai peluang menang lebih tinggi.

## Masalah dan hipotesis manfaat

Hipotesis masalah yang akan diuji:

1. Pengunjung sulit mengetahui ahli yang dapat membantu saat itu juga.
2. Pemesanan, chat, meeting, dan pembayaran berada di tempat berbeda.
3. Ahli membutuhkan kepastian dana sebelum menyediakan waktu.
4. Pengunjung membutuhkan batas biaya dan jalur pengembalian ketika sesi tidak dimulai atau dihentikan.
5. Pengelola komunitas perlu mengetahui penggunaan layanan tanpa merekam percakapan secara otomatis.

Mekanisme yang ditawarkan: kehadiran ahli yang terlihat, booking terikat identitas, dana sesi yang sudah tersedia, dan penyelesaian berdasarkan unit layanan yang diterima. Besarnya masalah dan kesediaan membayar belum tervalidasi.

## Kondisi codebase sekarang

Penilaian berikut berdasarkan pembacaan source, bukan verifikasi runtime.

| Area | Kondisi yang ditemukan | Implikasi |
| --- | --- | --- |
| Kantor | `Office.tsx` menggabungkan peta, overlay, chat, kalender, dan meeting | Pertahankan shell dan pengalaman kantor |
| Kehadiran | Status available, busy, away; role berupa teks profil | Status dapat dipakai untuk discovery; role bukan hak akses |
| Identitas | Handler WebSocket membuat ID baru per koneksi | Perlu identitas pengguna stabil dan sesi autentikasi |
| Meja | Klaim di `deskClaims.ts` disimpan dalam localStorage, termasuk pencocokan nama | Tidak dapat dipakai sebagai bukti kepemilikan atau hak menerima dana |
| Percakapan | Proximity dan area privat diatur di sisi client | Perlu otorisasi server untuk ruang berbayar dan signaling |
| Media | WebRTC mesh dan signaling melalui hub | Bisa dipakai kembali; koneksi bukan bukti kualitas konsultasi |
| Kalender | Meeting OPPERA dan kode koneksi Google Calendar tersedia | Booking bisnis perlu model dan penyimpanan sendiri; sinkronisasi Google opsional |
| State backend | Players, chat, channels, meetings berada di memori hub | Perlu database untuk akun, booking, persetujuan, dan riwayat bisnis |
| Persistensi | Port repository yang diperiksa khusus untuk perubahan map | Tambahkan repository domain bisnis; jangan menyisipkan pembayaran ke data map |
| Pembayaran | Tidak ditemukan integrasi wallet, booking escrow, atau settlement | Seluruh domain pembayaran masih perlu dibangun |

## Alur utama pengguna

### Ahli

1. Mendaftar dan membuktikan kontrol atas akun penerima pembayaran.
2. Membuat layanan dengan topik, unit durasi, harga, dan batas sesi.
3. Membuka slot pada kalender atau menandai diri tersedia untuk permintaan langsung.
4. Menerima booking setelah dana sesi terkonfirmasi.
5. Memulai sesi bersama pengunjung dan melihat batas biaya yang sama.
6. Mengakhiri sesi dan memeriksa hak penerimaan serta receipt.

### Pengunjung

1. Masuk ke lobi dan melihat ahli serta layanan tanpa kewajiban membayar.
2. Memilih ahli dari peta atau daftar; navigasi peta bukan syarat booking.
3. Meninjau topik, harga, batas biaya, aturan pembatalan, dan penerima.
4. Mengautentikasi identitas dan mendanai booking.
5. Masuk ke ruang yang diotorisasi dan memulai sesi bersama ahli.
6. Meninjau serta menerima unit sesi yang selesai.
7. Mengakhiri sesi, lalu melihat pembayaran dan pengembalian sisa dana.

### Pengelola kantor

Mengundang ahli, menetapkan izin workspace, mengatur ruang dan kebijakan layanan. Pengelola tidak mendapat hak mengubah penerima atau nominal booking yang sudah disetujui secara sepihak.

## Mekanisme pembayaran yang diusulkan

Mulai dengan unit layanan yang jelas, misalnya blok lima menit. Ini keputusan usulan yang perlu diuji, bukan tarif produk yang sudah ditetapkan.

Contoh: pelanggan menyediakan maksimum 30 unit stablecoin untuk tiga blok. Dua blok diterima, sehingga ahli berhak atas 20 dan pelanggan berhak mengambil kembali 10. Fee platform, bila dipakai, harus ditampilkan sebelum pendanaan dan masuk dalam perhitungan integer yang sama.

Aturan:

- Kesepakatan booking menyimpan versi, dua pihak, aset, harga per blok, maksimum blok, masa berlaku, dan aturan pengembalian.
- Sesi dimulai setelah kedua pihak menyatakan siap; masuk ke area atau menyalakan mic tidak cukup.
- Unit selesai baru menjadi hak ahli setelah acceptance eksplisit yang terikat booking, urutan unit, dan nominal kumulatif.
- Acceptance dicatat oleh jalur yang diverifikasi kontrak. Timer client atau pesan WebSocket bukan dasar pembayaran.
- Jumlah yang telah diterima tidak dapat berkurang atau dibayar ulang.
- Sesi berhenti menerima unit baru ketika salah satu pihak mengakhiri, batas tercapai, atau batas waktu terlewati.
- Dana yang belum menjadi hak ahli dapat diklaim kembali pelanggan menurut aturan tenggat yang sudah ditetapkan.
- Hak penarikan ahli dan refund pelanggan dicatat terpisah agar masing-masing dapat retry tanpa membayar dua kali.
- Transfer gagal mempertahankan hak klaim dan status yang jujur; hash transaksi saja bukan konfirmasi pembayaran.

Tradeoff penting: pelanggan dapat menolak acceptance setelah menerima sebagian layanan. Model ini membatasi paparan ahli pada satu unit yang belum diterima; ia tidak menghilangkan risiko tersebut. Setelah satu unit belum diterima, sesi berbayar berikutnya berhenti. Perubahan ke model arbiter, pembayaran di muka per unit, atau penagihan otomatis perlu kesepakatan produk baru dan tidak boleh disembunyikan dalam implementasi.

Heartbeat, durasi koneksi, dan keberadaan avatar adalah sinyal operasional. Ketiganya tidak membuktikan perhatian, mutu saran, atau keberhasilan menyelesaikan masalah.

## State yang perlu dibedakan

Booking: `requested`, `funding_pending`, `funded`, `ready`, `active`, `ended`, `expired`, `cancelled`.

Settlement: `not_due`, `claimable`, `payout_pending`, `refund_pending`, `partially_settled`, `settled`, `retry_required`.

Putus koneksi sementara tidak otomatis membatalkan booking atau memindahkan uang. Setelah reconnect, server membangun ulang tampilan dari booking tersimpan dan hasil chain.

Kondisi ahli tidak hadir mempunyai jalur expiry dan refund yang dapat dijalankan tanpa menunggu browser ahli. Kebijakan penalti pelanggan yang tidak hadir belum menjadi bagian konsep ini; model awal mempertahankan hak hanya atas unit yang sudah diterima.

## Yang dipertahankan dan diubah

| Fitur sekarang | Pengembangan yang diusulkan | Prioritas |
| --- | --- | --- |
| Peta kantor dan avatar | Representasi ahli, lobi, dan ruang sesi | Pertahankan |
| Available/busy/away | Ketersediaan layanan disinkronkan dengan booking aktif | Awal |
| Meja pribadi | Profil layanan terikat pengguna stabil dan workspace | Awal |
| People panel | Daftar ahli, topik, harga, slot, dan status | Awal |
| Chat/DM | Percakapan booking yang persisten dengan ACL server | Awal |
| Kalender | Booking, availability, benturan jadwal, dan expiry | Awal |
| Meeting overlay | Session ID, batas biaya, unit diterima, dan tombol akhir | Awal |
| Notifications | Permintaan sesi, pendanaan, pengingat, claim, dan refund | Awal |
| Command palette | Cari ahli, layanan, booking, dan receipt | Berikutnya |
| Build mode | Pengaturan ruangan oleh pengelola | Berikutnya |
| Google Calendar | Sinkronisasi opsional tanpa menjadi sumber otorisasi | Berikutnya |

Tidak ada keputusan palet, tipografi, atau redesign visual dalam dokumen ini. Perubahan di atas adalah pemetaan fungsi, bukan spesifikasi desain layar.

## Perubahan arsitektur

### Identitas dan workspace

- Tambahkan pengguna stabil, keanggotaan workspace, dan peran admin/expert/guest yang divalidasi server.
- Hubungkan ID koneksi dengan pengguna terautentikasi; jangan memakai nama avatar untuk otorisasi.
- Verifikasi kontrol akun penerima sebelum dapat diterapkan pada layanan baru.
- Pisahkan data dan broadcast antar-workspace.
- Simpan klaim meja di server dengan aturan konflik; meja bukan wallet atau aset keuangan.

### Domain bisnis

Entitas minimum: `Workspace`, `Membership`, `ExpertProfile`, `ServiceOffer`, `AvailabilitySlot`, `Booking`, `SessionAcceptance`, `SettlementRecord`, `AuditEvent`.

Nominal menggunakan integer dan decimal aset yang diketahui, bukan floating point. Simpan snapshot syarat layanan pada booking sehingga perubahan harga ahli hanya berlaku untuk booking baru.

### Backend

- Buat modul domain booking, services, sessions, dan payments di luar logika gerak avatar.
- Tambahkan penyimpanan persisten, use case, serta repository domain bisnis.
- Gunakan perintah bisnis terautentikasi untuk booking dan acceptance; WebSocket menyebarkan hasil terotorisasi.
- Jadwalkan expiry dan rekonsiliasi di worker backend, tidak bergantung tab tetap terbuka.
- Gunakan idempotency untuk funding, acceptance, dan pencatatan hasil settlement.
- Simpan indeks ketersediaan agar satu ahli tidak menerima dua booking yang bertabrakan.

### Otorisasi ruang

- Periksa izin membaca history, menerima event, bergabung ke sesi, dan mengirim signaling di server.
- Audit jalur welcome/history dan seluruh broadcast sebelum menambahkan percakapan sesi sensitif.
- Tandai area privat di map sebagai perilaku media; jangan menganggapnya kontrol akses.
- Jangan memberi peserta lain akses hanya karena koordinat mereka berdekatan.

### Kontrak dan wallet

- Tambahkan kontrak booking escrow dan adaptor chain terpisah dari realtime hub.
- Tampilkan aset, jumlah maksimum, penerima, fee, dan syarat sebelum pengguna menyetujui transaksi.
- Ikat acceptance dengan booking dan nomor urut, serta validasi pihak, masa berlaku, dan batas kumulatif.
- Pisahkan hak klaim dari keberhasilan transfer untuk mendukung pemulihan.
- Jelaskan siapa yang dapat meng-upgrade kontrak atau mengakses dana selama demo. Jangan menyebut non-custodial tanpa membuktikan model kewenangannya.
- Pilih metode autentikasi, signing, SDK, dan deployment setelah membaca dokumentasi resmi terkini. Dokumen ini tidak menetapkan API kriptografi tertentu.

### Frontend

Perluasan diperkirakan menyentuh `Office.tsx`, `store.ts`, `shared/protocol.ts`, `session.ts`, rail/sidebar, people panel, kalender, dan meeting overlay. Tambahkan modul layanan bisnis terpisah sehingga renderer peta tetap membaca state kehadiran, bukan menjalankan settlement.

## Peran AI

AI receptionist dapat merangkum permintaan, menyarankan ahli dari katalog yang benar-benar ada, dan menyiapkan agenda dengan persetujuan pengguna. Ia tidak menentukan harga, mengubah penerima, membuktikan mutu sesi, atau menandatangani pembayaran.

Sesi manusia yang dibantu AI tetap merupakan pembayaran jasa manusia. Agent Economy baru menjadi kandidat bila agent benar-benar membeli atau menjual layanan berbayar dalam alur tambahan yang bekerja.

## Roadmap berdasarkan dependensi

1. **Fondasi identitas:** pengguna stabil, workspace, ACL, database, dan klaim meja server.
2. **Layanan dan booking:** katalog ahli, availability, versi harga, kalender, dan pencegahan benturan.
3. **Sesi terotorisasi:** binding booking ke room/media, ready dua pihak, reconnect, dan expiry.
4. **Ekonomi sesi:** funding, acceptance unit, hak payout/refund, dan rekonsiliasi.
5. **Alur penuh:** discovery sampai receipt yang dapat dijalankan pengguna lain.
6. **Pengembangan berikutnya:** AI receptionist, sponsor office hours, paket sesi, dan pembayaran lintas chain.

Tahapan ini tidak menetapkan jumlah orang atau estimasi waktu. Fitur lanjutan dimulai setelah dependensinya terbukti bekerja.

## Batas awal

Satu komunitas dengan ahli terkurasi, satu jenis layanan konsultasi, satu aset pembayaran, dan sesi satu lawan satu. Peta, daftar ahli, chat, kalender, dan media dipakai sebagai bagian alur yang sama.

Marketplace terbuka, token sendiri, NFT meja, penilaian mutu otomatis, perekaman wajib, lending, dan CLEAR tidak masuk ke implementasi awal.

## Demo penerimaan

1. Dua pengguna berbeda membuka kantor yang sama dan melihat status ahli konsisten.
2. Pengunjung memilih layanan, meninjau syarat, dan mendanai booking.
3. Hanya peserta booking yang dapat bergabung ke ruang serta menerima history dan signaling sesi.
4. Kedua pihak mulai; acceptance pertama mengubah nominal kumulatif yang dapat diklaim.
5. Acceptance kedua diikuti penghentian sesi lebih awal menghasilkan hak ahli 20 dan refund 10 dari contoh budget 30.
6. Ahli dan pelanggan mengklaim hak masing-masing; receipt hanya menampilkan hasil terkonfirmasi.
7. Ulangi acceptance atau claim yang sama; nominal tidak bertambah dan dana tidak dibayar ulang.
8. Putuskan koneksi dan restart backend; booking serta hak keuangan tetap ada.
9. Tunjukkan ahli tidak hadir, peserta ilegal, perpindahan ke room lain, dan transfer gagal yang dapat di-retry.

Gunakan test token yang diberi label jika demo berjalan di testnet. Klaim pembayaran stablecoin nyata memerlukan alur aset nyata yang diverifikasi terpisah. Tidak ada transaksi atau deployment yang dilakukan saat dokumen ini dibuat.

## Kompetisi dan peluang hackathon

- [Gather](https://www.gather.town/) sudah menawarkan kolaborasi dan kehadiran di kantor virtual.
- [Clarity](https://clarity.fm/how-it-works) sudah menawarkan panggilan ahli dengan tarif per menit.
- [MentorCruise](https://mentorcruise.com/) menawarkan mentorship, chat, dan sesi satu kali.
- Peserta NEAR [Pull Up](https://x.com/trextxxy/status/2118765763851092192) mempublikasikan deposit kehadiran acara; mekanismenya berbeda dari pembayaran sesi konsultasi, tetapi masalah no-show beririsan.
- Peserta [MilestonePay](https://github.com/kickenad/milestonepay-near) mempublikasikan escrow jasa dengan approval, review window, dan sengketa; ini pembanding untuk aturan pembayaran.

Gabungan kantor, ahli, dan escrow belum membuktikan inovasi atau permintaan pasar. Kekuatan submission perlu datang dari alur konsultasi nyata yang selesai, hak keuangan yang jelas saat sesi terputus, dan penggunaan fondasi realtime yang lebih berguna daripada sekadar tampilan map.

Dibanding CLEAR, konsep ini mempertahankan jauh lebih banyak bagian produk saat ini. Dibanding kantor agent generik, konsep ini memberi fungsi langsung pada kehadiran manusia, kalender, dan percakapan. Itu adalah penilaian kecocokan produk, bukan perkiraan probabilitas menang.

## Validasi yang dibutuhkan

- Apakah ahli bersedia membuka waktu konsultasi spontan dalam kantor bersama?
- Apakah pengunjung memilih sesi singkat ini dibanding meminta bantuan gratis atau booking biasa?
- Apakah acceptance per unit membantu kepercayaan atau justru terlalu mengganggu percakapan?
- Apakah risiko satu unit belum diterima dapat diterima ahli?
- Apakah pelanggan mempunyai alasan memakai pembayaran stablecoin?
- Apakah sesi berikutnya terjadi tanpa bantuan pembuat aplikasi?

Ukur waktu dari permintaan ke sesi dimulai, pendanaan yang berhasil, sesi yang selesai, penolakan acceptance, refund yang terselesaikan, dan penggunaan berulang. Jangan memakai lama avatar online sebagai ukuran nilai konsultasi.

## Sumber dan batas analisis

- Source lokal yang dirangkum pada [indeks konsep](./README.md).
- [Track resmi Real-World Money](https://github.com/nearai/near-hackathon-prompt-examples/blob/main/tracks/08-realworld.md).
- [Clarity: How it works](https://clarity.fm/how-it-works).
- [MentorCruise](https://mentorcruise.com/).
- [Direktori hackathon](https://nearhackathon.com/#projects).

Kompetitor diperiksa dari materi publik pada 8 November 2026. Aplikasi lokal dan kompetitor tidak diaudit atau diuji ulang saat membuat dokumen ini.
