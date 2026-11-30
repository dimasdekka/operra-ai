# Lima konsep baru untuk NEAR Hackathon

Tanggal riset: 8 November 2026, WIB.

Status: alternatif riset, belum dipilih atau diimplementasikan. CLEAR, Expert Office, dan Unblock tetap disimpan. Nama di bawah adalah nama kerja konsep, bukan merek yang sudah diperiksa ketersediaannya.

## Cara membaca shortlist

Lima konsep ini baru terhadap shortlist OPPERA sebelumnya. Kebaruan global tidak dapat dipastikan dari pencarian publik. Mekanisme dasar sebagian sudah mempunyai riset dan produk pembanding; peluang diferensiasi ditulis secara eksplisit.

Prioritas merupakan penilaian kualitatif berdasarkan masalah, mekanisme, hubungan dengan NEAR, dan kekuatan bukti demo. Tidak ada skor peluang menang atau batas berdasarkan jumlah anggota tim.

| Prioritas | Konsep | Masalah | Mekanisme inti | Track utama |
| --- | --- | --- | --- | --- |
| 1 | DemandMerge | Agent berbeda membiayai pekerjaan data yang bertumpang tindih | Gabungkan kebutuhan dan eksekusi, lalu bagi biaya berdasarkan rencana yang disetujui | AI Swarms |
| 2 | BlindQuote | Pembeli sulit membandingkan kontrak tanpa membuka rahasia bisnis | Benchmark lintas perusahaan di runtime terattestasi dengan kontrol pengungkapan | Privacy & Private AI |
| 3 | BundleGuard | Agent membeli satu komponen sebelum tahu seluruh kebutuhan tersedia | Reservasi paket lintas penyedia sebelum mengikat pembelian | AI Swarms |
| 4 | FairStart | Pengguna menunggu pihak lain mendanai barang publik | Pendanaan ambang dengan bonus refund awal yang didanai sponsor | Social Money |
| 5 | ClaimLock | Piutang yang sama dapat diajukan berulang untuk pembiayaan | Identitas klaim yang diakui debitur dan penguncian pembiayaan bersama | Unstoppable DeFi |

## 1. DemandMerge

### Produk dan kasus

Agent yang membutuhkan pekerjaan data publik serupa menyatakan dataset, cakupan, versi, batas usia data, tenggat, hak penggunaan, dan maksimum biaya. Coordinator mencari pekerjaan yang bisa digabung, membeli eksekusinya sekali, dan membagikan hasil serta biayanya sesuai persetujuan.

Kasus pertama: beberapa agent analisis membutuhkan rekonstruksi histori saldo atau snapshot pemegang token pada chain dan blok yang sama. Sebagian rentang pemrosesan mereka bertumpang tindih. Penyedia mengerjakan bagian bersama sekali, lalu menghasilkan artefak sesuai kebutuhan masing-masing.

Riset shared query execution menunjukkan bahwa menggabungkan query dapat mengurangi pekerjaan pemrosesan dibanding menjalankannya terpisah. Itu dasar teknis yang relevan, bukan bukti bahwa permintaan berbayar untuk produk ini sudah ada.

### Mekanisme pembeda

Penghematan berasal dari pekerjaan duplikat yang dihapus, bukan asumsi penjual memberi diskon volume. Sebuah rencana memuat pekerjaan bersama, bagian khusus setiap pembeli, sumber data, versi, lisensi, biaya, dan alokasi pembayaran.

Harga setiap peserta tidak boleh melebihi batasnya; baseline standalone harus berasal dari penawaran atau pengukuran yang benar-benar sebanding. Rencana hanya dipakai jika seluruh peserta yang diperlukan menyetujuinya dan hasil memenuhi spesifikasi.

Penggabungan awal memakai identitas data yang deterministik. Kemiripan kalimat atau embedding tidak cukup untuk menganggap dua hasil dapat saling menggantikan.

### NEAR dan track

Agent pembeli dan penyedia berkoordinasi atas pekerjaan serta biaya. Kontrak NEAR mencatat persetujuan rencana, reservasi, hak pembayaran, refund, dan pencegahan penggunaan receipt ganda. Penyimpanan hasil besar berada di luar chain dengan komitmen artefak serta aturan akses yang jelas.

AI Swarms paling cocok karena koordinasi antar-agent menghasilkan efisiensi ekonomi. Agent Economy relevan jika pembelian jasa berjalan penuh.

### Kompetitor dan kebaruan

- Peserta [C0-op](https://github.com/AlphaTechini/co-op) mengagregasi pembelian untuk tier harga volume.
- Peserta [Flock](https://github.com/ClaudeOpusPremiumAgent/flock) mempublikasikan demand pooling dan sealed offers.
- Shared query execution dan cache sudah mempunyai riset serta implementasi.

Pembeda usulan adalah koordinasi permintaan pekerjaan yang saling tumpang tindih, sebelum ada hasil, dengan pembagian biaya antarpembeli yang berbeda. Jika implementasinya hanya diskon GPU atau cache milik satu operator, pembeda ini tidak terbukti.

### Demo dan risiko

Jalankan pekerjaan tiga agent secara terpisah, lalu gabungkan dengan dataset dan spesifikasi yang sama. Periksa keluaran, jumlah pekerjaan, biaya terukur, waktu tunggu, settlement, dan kasus penggabungan ditolak karena blok atau lisensi berbeda.

Risiko utama: koordinasi lebih mahal daripada penghematan, sedikit overlap, pembeli perlu hasil terlalu cepat, harga penyedia tidak mengikuti biaya aktual, atau hasil tidak boleh dibagikan. Mulai dari data publik dengan hak penggunaan yang memang memungkinkan berbagi hasil, bukan menjual ulang akses API pihak lain tanpa izin.

Kesesuaian OPPERA: kantor dapat menjadi ruang koordinasi buyer/supplier agent, tetapi engine matching pekerjaan dan verifikasi artefak adalah bagian baru.

## 2. BlindQuote

### Produk dan kasus

Perusahaan ingin tahu apakah penawaran SaaS atau layanan digitalnya mahal, tetapi tidak ingin menyerahkan kontrak mentah kepada operator benchmark atau perusahaan lain.

BlindQuote menawarkan benchmark dengan dokumen dan data mentah diproses dalam runtime terattestasi. Perusahaan memberi izin penggunaan untuk kelompok pembanding tertentu. Sistem mengeluarkan statistik yang dibatasi, bukan kontrak atau harga individual perusahaan lain.

Kasus pertama: membandingkan harga satu produk dengan paket, jumlah seat, durasi, periode kontrak, mata uang, dan cakupan layanan yang benar-benar sebanding.

### Mekanisme pembeda

AI membantu normalisasi kontrak; field yang digunakan dalam benchmark harus dapat dikonfirmasi pemilik. Aggregator hanya menerima record yang memenuhi aturan asal-usul dan comparability.

Runtime memverifikasi izin data, minimum cohort, kebijakan output, dan budget pengungkapan sebelum menjawab. Ukuran cohort saja tidak mencegah inferensi dari query berulang atau kelompok yang saling tumpang tindih; pembatasan query dan mekanisme privasi statistik perlu dirancang serta dievaluasi.

Revocation menghentikan penggunaan pada benchmark berikutnya sesuai kebijakan. Ia tidak dapat menarik kembali informasi yang sudah diterima orang lain.

### NEAR dan track

Track utama Privacy & Private AI. NEAR dapat mencatat komitmen versi kebijakan, izin, hak akses query, dan receipt pembayaran; kontrak tidak menyimpan dokumen atau harga individual.

Confidential inference untuk ekstraksi dan confidential aggregation adalah dua jaminan berbeda. Bukti inferensi saja tidak membuktikan bahwa aggregator, log aplikasi, atau output juga menjaga data. Transfer pembayaran publik juga tidak otomatis rahasia.

### Kompetitor dan kebaruan

- [Tropic](https://help.tropicapp.io/hc/en-us/articles/38828729074331-Understanding-Price-Benchmarks-in-Tropic) dan [Vendr](https://www.vendr.com/) sudah mempublikasikan benchmark kontrak dan harga software.
- Peserta [Sealed Ledger](https://x.com/0_x_0_0_0/status/2119101579794256070) mempublikasikan pemeriksaan receipts dan CSV dalam TEE. Materi demo yang dibaca menunjukkan audit dokumen; perbandingan ini tidak mengasumsikan seluruh kemampuan produknya sudah diperiksa.

Pembeda yang diajukan adalah model kepercayaan dan kontrol kontribusi data: pemilik tidak perlu membuka kontraknya kepada operator layanan, dan akses statistik dibatasi secara dapat diperiksa. Perbedaan ini perlu dibuktikan melalui arsitektur, bukan label AI privat.

### Demo dan risiko

Beberapa perusahaan memasukkan dokumen yang diizinkan. Tampilkan normalisasi, benchmark cohort sebanding, penolakan kelompok terlalu kecil, query inferensi yang ditolak, revocation untuk query berikutnya, dan bukti runtime. Dokumen demo sintetis harus diberi label.

Risiko utama: data awal tidak cukup, kontrak palsu, pembandingan tidak setara, kebocoran melalui output, biaya confidential compute, dan perusahaan tidak mengizinkan penggunaan data untuk benchmark. Akses yang diberikan harus sesuai hak pemilik dokumen.

Kesesuaian OPPERA: ruang procurement dan diskusi tim dapat digunakan; ingestion, aggregation, dan kebijakan privasi perlu dibuat baru.

## 3. BundleGuard

### Produk dan kasus

Sebuah agent membeli compute untuk pekerjaan analisis, tetapi lisensi dataset yang dibutuhkan ternyata tidak tersedia. Pembelian compute sendirian tidak menghasilkan pekerjaan yang diminta.

BundleGuard membantu agent membeli paket kebutuhan yang saling bergantung. Ia mencari kombinasi penyedia yang memenuhi spesifikasi, budget, kompatibilitas, dan masa berlaku, lalu mengikat pembelian hanya setelah semua hak akses yang diwajibkan berhasil direservasi.

### Mekanisme pembeda

Pembeli menyatakan kebutuhan sebagai satu paket. Supplier agent mengirim penawaran dan aturan reservasi; coordinator dapat mengganti kandidat yang gagal sebelum commit.

Contoh: satu izin dataset, satu kuota komputasi, dan satu hak penyimpanan hasil untuk periode yang sama. Mengganti penyedia compute tetap harus mempertahankan kompatibilitas serta batas keseluruhan.

Jaminan awal dibatasi pada hak digital yang benar-benar dikelola atau di-escrow oleh penyedia dalam protokol. Token yang menyatakan hak GPU tidak membuktikan GPU akan berfungsi. Pembelian layanan dunia luar tidak dapat dibuat dapat dibatalkan hanya dengan mencatat hash.

### NEAR dan track

AI Swarms menjadi track utama jika buyer, coordinator, dan supplier agent benar-benar berkoordinasi. Kontrak NEAR menangani reservasi yang didukung penyedia, expiry, commit, dan hak payout/refund.

Tidak ada asumsi semua panggilan lintas kontrak atau lintas chain dapat di-rollback bersama. Implementasi harus menjelaskan batas commit, state hak akses, dan pemulihan ketika transfer gagal. Biaya reservasi yang tidak refundable harus diketahui pembeli sebelum setuju; jaminan refund penuh hanya boleh diberikan jika memang didukung protokol.

### Kompetitor dan kebaruan

- C0-op dan Flock adalah pembanding procurement antar-agent.
- Peserta [AllTogether](https://x.com/MAarashAlijo/status/2119059717540712799) mempublikasikan beberapa budget acara yang dibayar bersama atau direfund.
- Combinatorial procurement serta compensating transactions merupakan mekanisme yang sudah dikenal.

Pembeda usulan adalah perencanaan kombinasi layanan yang dapat disubstitusi, reservasi hak akses, dan pemeriksaan kompatibilitas sebelum commit. Jika demonya hanya beberapa target pendanaan yang semuanya harus terisi, ia terlalu dekat dengan pola assurance funding yang sudah ada.

### Demo dan risiko

Jalankan pembelian terpisah yang meninggalkan komponen tidak terpakai, lalu paket dengan satu supplier tidak tersedia. Tunjukkan supplier alternatif atau pembatalan reservasi sesuai aturan, tanpa biaya yang tidak disetujui. Ulangi dengan quote kedaluwarsa dan retry commit.

Risiko utama: supplier tidak mendukung reservasi, biaya kesempatan penjual, inventori yang tidak nyata, dan biaya pencarian melebihi manfaat. Tiga penyedia demo milik operator boleh dipakai untuk membuktikan protokol jika diberi label; itu belum membuktikan pasar pihak ketiga.

Kesesuaian OPPERA: kantor menjadi ruang negosiasi buyer dan supplier. Inventory serta reservation engine adalah fitur baru.

## 4. FairStart

### Produk dan kasus

Banyak pihak membutuhkan maintenance library atau dataset publik, tetapi setiap pengguna menunggu pihak lain mendanai. Pengembalian kontribusi saat target gagal belum memberi insentif untuk menjadi kontributor awal.

FairStart memakai funding threshold dengan early refund bonus yang disediakan sponsor. Sponsor berkepentingan agar proyek terbentuk dan menanggung biaya bonus jika penggalangan dana gagal.

### Mekanisme pembeda

Contoh ilustratif: target 10.000 unit, sponsor mengunci pool bonus 500. Kontribusi yang diterima selama early window memenuhi syarat. Jika target gagal pada tenggat, principal direfund dan pool bonus dibagi proporsional di antara kontribusi awal yang memenuhi syarat.

Jika target berhasil, kontribusi masuk ke treasury atau escrow pekerjaan sesuai ketentuan; bonus yang tidak digunakan kembali kepada sponsor. Keberhasilan penggalangan dana dan keberhasilan delivery adalah state berbeda. Pembayaran pekerjaan harus mempunyai aturan delivery sendiri.

Sponsor tidak boleh menarik bonus sebelum hasil funding diketahui. Batas kontribusi, early window, tenggat, biaya, serta aturan pembagian dibekukan. Pembagian proporsional dipilih agar memecah kontribusi ke banyak wallet tidak memberi bonus tetap tambahan; ini bukan bukti sistem bebas kolusi.

### NEAR dan track

Social Money adalah track utama. Kontrak NEAR menegakkan escrow kontribusi dan bonus, threshold, waktu, serta hak refund. Treasury komunitas yang sudah ada dapat menerima funding sukses sehingga produk tidak perlu membangun multisig sendiri.

### Kompetitor dan kebaruan

- [AllTogether](https://x.com/MAarashAlijo/status/2119059717540712799) sudah memakai pendanaan kondisional.
- [Patch Fund](https://x.com/surthenort40906/status/2117717450783633412) dan [Proof of Ship](https://github.com/hey-research-lab/proof-of-ship-near) adalah pembanding pendanaan pekerjaan komunitas.
- [Allo DAC](https://github.com/0xZakk/allo-dac) sudah bereksperimen dengan refund bonus. Dominant assurance contracts bukan penemuan baru.

Pembeda produk yang perlu diuji adalah kampanye maintenance dependency dengan sponsor risiko koordinasi, early window, dan funding outcome yang transparan. Sekadar memindahkan kontrak DAC ke NEAR belum membuktikan inovasi.

### Demo dan risiko

Tampilkan funding gagal yang menghasilkan refund serta bonus dari dana sponsor yang benar-benar terkunci; tampilkan funding sukses dengan bonus kembali ke sponsor. Uji late contributor, split wallet, sponsor mencoba menarik pool, dan claim ganda.

Riset eksperimen mendukung potensi refund bonus untuk koordinasi pendanaan, tetapi tidak menjamin efek yang sama pada pengguna OPPERA. Hindari menyebut bonus sebagai keuntungan tanpa risiko atau menjamin proyek pasti didanai.

Risiko utama: tidak ada sponsor yang mau membayar kegagalan koordinasi, kontribusi strategis, dana terkunci, dan proyek yang berhasil didanai tetapi gagal diserahkan.

Kesesuaian OPPERA: ruang komunitas, diskusi scope, dan review pekerjaan dapat digunakan; mekanisme bonus dan treasury integration baru.

## 5. ClaimLock

### Produk dan kasus

Pemberi dana ingin membiayai invoice yang sudah diakui, tetapi tidak mengetahui apakah klaim yang sama sudah dijaminkan kepada pihak lain. Pemeriksaan lokal setiap lender tidak cukup untuk melihat pembiayaan di tempat lain.

ClaimLock menjadi registry bersama untuk piutang digital yang diakui debitur dan pembiayaan dalam jaringan peserta. Satu klaim mempunyai identitas kanonis dan status pembebanan yang tidak dapat diubah peminjam sendirian.

### Mekanisme pembeda

Invoice dikonfirmasi penerbit dan debitur. Identitas sumbernya harus lebih kuat dari hash PDF: dokumen bisa diedit atau diterbitkan ulang dengan nomor berbeda. Keterkaitan dengan purchase order, bukti penerimaan, serta identitas debitur perlu diatur.

Dalam model awal satu invoice hanya boleh mempunyai satu pembiayaan aktif. Saat lender memberi dana, kontrak mencatat penguncian klaim dan aturan penerimaan pembayaran. Pembayaran debitur melalui jalur yang disepakati mengalir sesuai hak lender dan pemilik piutang; setelah selesai status diselesaikan.

Contoh demo: invoice 1.000 unit yang sudah diakui memperoleh pembiayaan 600 dari lender pertama. Upaya menjaminkan klaim yang sama kepada lender kedua ditolak. Nilai advance dan fee adalah ketentuan para pihak, bukan penilaian kredit yang ditentukan AI.

### NEAR dan track

Unstoppable DeFi menjadi track utama hanya jika alur pembiayaan, penguncian hak, pembayaran, dan pelunasan benar-benar berjalan. Registry invoice saja lebih dekat ke Real-World Money atau infrastruktur.

NEAR dapat menegakkan status klaim serta pembiayaan di dalam protokol. Catatan token atau NFT tidak otomatis membuktikan prioritas klaim hukum di luar protokol, dan registry tidak menghentikan pembiayaan di lender yang tidak ikut.

### Kompetitor dan kebaruan

- [Swift Trade Finance Validation](https://docs.developer.swift.com/docs/api-guides/trade-finance-validation-service-api) mempublikasikan layanan berbasis MonetaGo untuk mendeteksi duplicate financing.
- Peserta [setllend](https://x.com/setllend/status/2118690228798124037) mempublikasikan pasar pinjaman fixed-rate. Ia menjadi pembanding kategori kredit; materi yang diperiksa belum membuktikan bahwa proteksi invoice merupakan bagian produknya.
- Peserta Settl dan Settleform adalah pembanding invoicing dan pembayaran.

Pembeda yang diajukan adalah piutang digital yang disahkan debitur, registry status bersama, dan pembiayaan yang menegakkan penguncian itu di NEAR. Pemeriksaan hash duplikat saja sudah mempunyai produk pasar dan tidak cukup untuk klaim baru.

### Demo dan risiko

Tampilkan klaim yang diakui, pembiayaan pertama, dua pengajuan pembiayaan bersamaan, penolakan duplikat, pembayaran debitur, dan pelunasan. Uji invoice yang diedit atau diakui pihak tidak sah.

Risiko terbesar: invoice palsu, default debitur, borrower memakai lender di luar jaringan, serta hak penagihan yang tidak diakui para pihak. Konsep ini mengurangi satu jenis risiko; ia tidak membuat invoice menjadi aset bebas risiko.

Kesesuaian OPPERA: dapat memakai ruang finance antar-organisasi, tetapi underwriting, registry, dan pembiayaan merupakan domain baru yang cukup jauh dari kantor realtime.

## Penilaian akhir

DemandMerge paling dekat dengan pola Samafi: kebutuhan yang saling tumpang tindih menghasilkan efisiensi melalui koordinasi. BlindQuote paling jelas menggabungkan masalah bisnis dan confidential compute. Keduanya menjadi prioritas validasi, tanpa mengasumsikan penghematan atau permintaan sudah terbukti.

BundleGuard kuat jika kegagalan pembelian komplementer dapat ditunjukkan dengan supplier yang benar-benar mendukung reservasi. FairStart mempunyai dasar insentif yang dapat diuji, tetapi mekanismenya sudah dikenal. ClaimLock menyasar risiko finansial nyata, dengan tantangan identitas dan cakupan jaringan paling berat.

Setiap kandidat harus mempunyai bukti masalah, prototype yang menjalankan mekanisme, dan kasus yang menunjukkan kapan produk tidak membantu. Peta kantor OPPERA boleh dipertahankan jika membantu pekerjaan; keberhasilan konsep tidak dinilai dari jumlah fitur kantor yang digunakan.

## Dasar riset dan keterbatasan

Direktori resmi menampilkan 252 proyek pada pengecekan terakhir. Sebelumnya, 251 nama dan pilihan track telah dibaca; hanya kandidat kompetitor tertentu yang demo atau README-nya diperiksa secara mendalam. Ini bukan audit seluruh submission atau bukti bahwa tidak ada pesaing identik. Angka track lama tidak digunakan untuk menghitung peluang menang.

Sumber utama:

- [Direktori resmi](https://nearhackathon.com/api/projects?page=1).
- [Track AI Swarms](https://github.com/nearai/near-hackathon-prompt-examples/blob/main/tracks/05-swarms.md).
- [Track Privacy & Private AI](https://github.com/nearai/near-hackathon-prompt-examples/blob/main/tracks/03-privacy.md).
- [Track Social Money](https://github.com/nearai/near-hackathon-prompt-examples/blob/main/tracks/12-social.md).
- [Track Unstoppable DeFi](https://github.com/nearai/near-hackathon-prompt-examples/blob/main/tracks/01-defi.md).
- [Shared query execution, SoCC 2018](https://arxiv.org/abs/1809.00159).
- [Tropic: Price Benchmarks](https://help.tropicapp.io/hc/en-us/articles/38828729074331-Understanding-Price-Benchmarks-in-Tropic).
- [OECD: Privacy-enhancing technologies for AI](https://www.oecd.org/en/publications/sharing-trustworthy-ai-models-with-privacy-enhancing-technologies_a266160b-en.html).
- [Microsoft: Compensating Transaction pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction).
- [Tabarrok: Dominant assurance contracts](https://mason.gmu.edu/~atabarro/PrivateProvision.pdf).
- [Cason, Tabarrok, Zubrickas: Early refund bonuses](https://web.ics.purdue.edu/~cason/early_refund_crowdfunding.pdf).
- [Allo DAC](https://github.com/0xZakk/allo-dac).
- [Swift: Trade Finance Validation Service](https://docs.developer.swift.com/docs/api-guides/trade-finance-validation-service-api).

Tidak ada kode aplikasi, deployment, atau transaksi yang dibuat saat menulis shortlist ini.
