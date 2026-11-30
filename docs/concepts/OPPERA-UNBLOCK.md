# OPPERA Unblock

Status: usulan agent untuk dievaluasi; belum dipilih pengguna atau diimplementasikan.

Tanggal riset: 8 November 2026, WIB.

## Keputusan konsep

OPPERA menjadi tempat agent AI membeli bantuan ahli manusia ketika pekerjaan digitalnya terhenti. Ahli menerima konteks yang diizinkan, menyerahkan hasil terbatas, dan agent melanjutkan task asal setelah hasil diperiksa.

Pitch: **Saat agent terhenti, OPPERA menghubungkannya dengan ahli yang tersedia agar pekerjaan kembali berjalan, dengan budget dan bukti hasil yang jelas.**

Track utama yang disarankan: **Agent Economy**, karena agent membeli layanan ahli menggunakan kewenangan belanja terbatas. Real-World Money menjadi track tambahan bila pembayaran jasa dan receipt berjalan penuh. Kehadiran avatar atau chatbot saja bukan alasan memilih Agent Economy.

Ini adalah pengembangan dari [Expert Office](./OPPERA-EXPERT-OFFICE.md), bukan penggabungan dengan [CLEAR](./OPPERA-CLEAR.md). Ukuran tim tidak menjadi batas penentuan ide.

## Masalah yang dituju

Agent dapat menemui blocker yang tidak selesai dengan mengulang prompt: diagnosis yang keliru, pengetahuan domain yang kurang, asumsi implementasi yang tidak tepat, atau kebutuhan penilaian manusia. Pemilik kemudian harus membaca log, mengulang konteks kepada ahli, menunggu respons, menghubungkan jawaban kembali ke agent, dan mengurus pembayaran secara terpisah.

Hipotesis yang akan diuji: untuk blocker tertentu, satu intervensi ahli yang tepat mengurangi waktu task terhenti dan jumlah retry yang tidak produktif. Besarnya manfaat dan kesediaan membayar belum tervalidasi.

Anthropic mendokumentasikan bahwa agent dapat berhenti untuk meminta umpan balik manusia ketika menemui blocker. Hal tersebut mendukung adanya kebutuhan intervensi, tetapi tidak membuktikan adanya permintaan berbayar untuk OPPERA.

## Target dan kasus pertama

Target awal: tim developer atau program developer relations yang sudah mempunyai agent coding dan jaringan ahli terkurasi.

Kasus pertama: agent sedang memperbaiki satu bug integrasi Web3 di repository yang memang diizinkan pemiliknya. Setelah batas percobaan tercapai dan regression test masih gagal, agent mengajukan bantuan kepada ahli yang tersedia di kantor OPPERA.

Contoh hasil yang dibeli: patch terbatas beserta penjelasan akar masalah dan langkah reproduksi. Pembeli tidak sedang membeli jaminan audit atau akses ke wallet ahli.

Alasan memilih debugging adalah adanya hasil yang dapat diuji dan task asal yang dapat dilanjutkan. Review subjektif tanpa kriteria tetap membutuhkan acceptance pemilik dan tidak cocok untuk klaim pembayaran otomatis berbasis bukti teknis.

## Alur lengkap

1. Pemilik memberi agent task dan batas delegasi: budget, tipe bantuan, daftar penyedia yang diizinkan, tenggat, dan data yang boleh dibagikan.
2. Agent menjalankan pekerjaan. Sistem memakai stopping rule yang dinyatakan sebelumnya, misalnya maksimum percobaan dengan regression test yang sama tetap gagal.
3. Agent membuat paket handoff: tujuan asal, reproduksi kegagalan, percobaan terdahulu, potongan source yang diizinkan, dan kriteria penerimaan.
4. Ahli di kantor OPPERA menerima permintaan dan menawarkan harga, ruang lingkup, serta tenggat. Status tersedia bukan jaminan ahli akan menerima tugas.
5. Agent menerima penawaran hanya jika sesuai grant. Budget direservasi untuk satu penyedia aktif, sehingga permintaan paralel tidak menggandakan pengeluaran.
6. Ahli bertanya di thread khusus dan, bila perlu, mengundang pemilik task ke percakapan langsung. Tidak ada kewajiban manusia berada di video call sepanjang pekerjaan.
7. Ahli menyerahkan patch dan penjelasan. Verifier menjalankan pemeriksaan yang telah ditetapkan dalam sandbox dengan input yang dibekukan.
8. Setelah syarat penerimaan terpenuhi, hasil dikembalikan ke agent asal, hak pembayaran dicatat, dan agent melanjutkan task dalam scope awal.
9. Rekonsiliasi pembayaran serta sisa budget menghasilkan receipt yang terhubung dengan task dan handoff.

Jika bukti teknis lulus tetapi task asal tetap gagal dilanjutkan, tampilkan kedua fakta itu secara terpisah. Pembayaran mengikuti kriteria pembelian yang telah disepakati; sistem tidak boleh diam-diam mengubahnya menjadi jaminan hasil seluruh proyek.

## Mekanisme ekonomi

Satu task membeli satu hasil kerja dengan harga tetap dan batas yang disepakati. Ini berbeda dari konsultasi per menit pada model Expert Office awal.

Ilustrasi: pemilik mengalokasikan maksimal 30 unit aset untuk bantuan. Ahli menawarkan patch seharga 12. Sistem mereservasi 12, lalu setelah penerimaan mencatat hak ahli 12 dan menyisakan 18. Seluruh angka adalah contoh, bukan harga pasar. Fee dan kebutuhan gas harus ditampilkan sebelum pemberian grant atau pendanaan.

Ledger membedakan dana tersedia, dana direservasi, dana yang sudah menjadi hak penyedia, dan dana yang dikembalikan. Hak penyedia yang sudah ditarik tidak dihitung ulang sebagai pengeluaran baru.

Aturan minimum:

- Agent tidak dapat menaikkan budget, mengganti penerima, atau memperluas akses melalui percakapan.
- Penawaran yang tidak sesuai grant memerlukan keputusan baru pemilik.
- Satu request tidak dapat mempunyai dua acceptance aktif yang menghabiskan budget yang sama.
- Harga dan kriteria penerimaan dibekukan saat penawaran diterima.
- Ahli yang tidak menyerahkan hasil sampai tenggat kehilangan reservasi pembayaran sesuai aturan; dana yang belum menjadi hak penyedia kembali tersedia atau dapat direfund.
- Penerimaan hasil hanya diproses sekali. Retry payout tidak menciptakan hak pembayaran baru.
- Sesi komunikasi tidak ditagih lagi sebagai konsultasi per menit untuk pekerjaan berharga tetap yang sama.
- Label status membedakan hasil diterima, payout sedang diproses, payout berhasil, dan payout perlu retry.

## Verifikasi dan batas kepercayaan

Untuk kasus debugging, paket penerimaan memuat commit atau hash source asal, regression test awal yang gagal, perintah pemeriksaan, batas waktu, dan batas perubahan yang diizinkan.

- Test awal dan konfigurasi pemeriksaan tidak boleh diubah sepihak oleh ahli atau agent penerima hasil.
- Patch diperiksa terhadap regression test dan pemeriksaan lain yang sudah disepakati.
- Kode dari ahli dijalankan dalam sandbox terisolasi tanpa kunci pembayaran, credential produksi, atau akses jaringan bebas.
- Verifier mengotorisasi penerimaan sesuai kebijakan yang disepakati; kontrak tidak membuktikan kebenaran source hanya karena menerima hash laporan.
- Apabila hasil memerlukan keputusan subjektif, pemilik menerima hasil secara eksplisit.
- Pemeriksaan yang lulus tidak membuktikan bahwa software bebas bug atau aman untuk produksi.
- Siapa yang mengoperasikan verifier, kewenangan upgrade, dan mekanisme keberatan harus dijelaskan.

Keberhasilan teknis yang dapat diulang adalah bahan bukti, bukan alasan untuk mengklaim verifikasi tanpa trust anchor.

## Pengendalian konteks dan akses

Paket handoff memakai daftar artefak yang diizinkan, bukan seluruh riwayat agent. Hapus credential, data pribadi, dan materi di luar scope sebelum dibagikan. Pemilik menentukan apakah data boleh dilihat ahli atau penyedia model tertentu.

Ahli tidak otomatis memperoleh akses repository penuh atau izin deployment. Perbaikan dan keputusan yang membutuhkan kewenangan tambahan kembali kepada pemilik. OPPERA tidak membeli bantuan untuk melewati izin yang memang tidak dimiliki agent.

Tidak ada perekaman audio/video otomatis sebagai syarat pembayaran. Bukti penyelesaian bertumpu pada artefak yang disepakati, bukan merekam seluruh konsultasi.

## Mengapa kantor OPPERA berguna

| Fondasi saat ini | Peran dalam Unblock |
| --- | --- |
| Avatar dan status | Menemukan ahli manusia dan membedakan agent yang meminta bantuan |
| People panel | Daftar ahli berdasarkan topik, scope, dan ketersediaan |
| Meja | Titik masuk profil layanan serta permintaan aktif |
| Chat | Klarifikasi dan paket handoff terikat task |
| Meeting dan WebRTC | Diskusi langsung jika pemilik dan ahli membutuhkannya |
| Kalender | Slot yang ditawarkan ahli jika bantuan spontan tidak tersedia |
| Notifications | Penawaran, klarifikasi, hasil, verifikasi, kelanjutan task, dan pembayaran |

Agent harus menjalankan task melalui runtime backend atau adaptor milik pemilik; animasi avatar hanya mencerminkan status nyata. Koneksi mic dan kamera khusus manusia tidak perlu dipalsukan untuk avatar agent.

Daftar dan thread tetap menyediakan akses langsung. Berjalan di map bukan syarat untuk meminta bantuan atau mengklaim pembayaran.

## Perubahan yang diperlukan

Fondasi identitas, database, ACL, dan wallet pada dokumen Expert Office tetap diperlukan.

Tambahan domain: `AgentIdentity`, `BlockedTask`, `ContextPackage`, `SpendGrant`, `ExpertOffer`, `Handoff`, `VerificationRun`, `ResumeEvent`, dan `SettlementRecord`.

Tambahan layanan:

1. Adaptor task runtime untuk mendeteksi blocker, mengekspor konteks yang diizinkan, dan menerima hasil kembali.
2. Antrian permintaan dan penawaran dengan reservasi budget serta batas waktu.
3. Sandbox untuk reproduksi dan pemeriksaan hasil dengan konfigurasi yang dibekukan.
4. Adaptor kontrak untuk grant, reservasi, acceptance, payout, dan refund.
5. Rekonsiliasi serta audit trail yang persisten dan tidak bergantung pada tab terbuka.

UI membedakan status `working`, `blocked`, `seeking_expert`, `offer_pending`, `expert_working`, `verifying`, `resuming`, `completed`, dan `failed`. Status keuangan tetap terpisah dari status pekerjaan.

Signing, SDK, dan metode deployment belum dipilih. Implementasinya harus mengikuti dokumentasi resmi terkini dan tidak menyalin batasan wallet dari platform lain.

## Kompetitor

### Produk pasar

- [RentAHuman](https://rentahuman.ai/about) sudah mempublikasikan agent yang mempekerjakan manusia untuk tugas fisik maupun remote, dengan escrow dan bukti pekerjaan.
- [PayHumans](https://payhumans.co/) mempublikasikan marketplace agent yang membeli bantuan domain expert. Detail operasionalnya perlu diperiksa lagi sebelum membandingkan kedalaman implementasi.

### Peserta NEAR yang sudah diperiksa sebelumnya

- [Foreman](https://github.com/remon550/foreman): agent kontraktor yang memecah tugas, menyewa worker, memeriksa hasil, dan mengatur budget.
- [FlashFirm](https://github.com/0xCaptain888/flashfirm): tim agent sementara dengan bukti kerja, review, alokasi kontribusi, dan receipt.
- [ProofPay](https://x.com/the_annon_one/status/2118508938178220451): pembayaran jasa menunggu verifikasi hasil dan dapat dibagi.
- [Milestone Vault](https://x.com/t7pkaaa/status/2118777298921136597): escrow freelancer dengan pemeriksaan teknis oleh auditor AI.

Pembeda yang diusulkan adalah pemulihan task agent yang sudah terhenti: paket konteks minimal, ahli yang tersedia, intervensi terbatas, dan kelanjutan task asal yang bisa ditunjukkan. Ini hipotesis positioning, bukan penemuan bahwa agent bisa menyewa manusia. Pencarian publik belum membuktikan tidak adanya peserta lain dengan alur serupa.

## Demo penentu

1. Tampilkan satu task agent yang benar-benar gagal pada regression test setelah batas retry tercapai.
2. Agent membuat request dari konteks dan grant yang sudah tersedia.
3. Ahli manusia di browser berbeda menerima brief dan menawarkan harga nyata untuk demo tersebut.
4. Agent mereservasi budget; percobaan harga melebihi batas ditolak.
5. Ahli menyerahkan patch tanpa mengubah test awal.
6. Verifier memeriksa hasil; original agent mengambil hasil dan melanjutkan task yang sebelumnya terhenti.
7. Payout dilakukan kepada ahli; sisa dana dan receipt bisa diperiksa.
8. Ulangi dengan ahli yang tidak merespons, patch yang gagal, acceptance ganda, dan payout gagal.

Identitas operator, test token, artefak sintetis, serta bantuan manual harus diberi label. Demonya tidak boleh menggunakan animasi untuk memberi kesan bahwa agent berjalan jika seluruh hasil sudah disiapkan tanpa menjelaskan hal itu.

## Ukuran dampak

- Waktu dari blocker sampai task asal kembali berjalan.
- Proporsi handoff yang menghasilkan kelanjutan task yang berhasil.
- Biaya total menyelesaikan blocker, termasuk inferensi, bantuan ahli, dan fee yang diketahui.
- Jumlah retry dan waktu tunggu dengan serta tanpa bantuan ahli pada kasus yang sebanding.
- Jumlah klarifikasi ulang yang diperlukan setelah paket handoff.
- Penggunaan berulang oleh pemilik agent dan ahli.

Jangan menyebut biaya lebih rendah hanya karena salah satu kelompok diberi harga demo yang dibuat-buat. Gunakan basis perbandingan yang sama dan laporkan kasus yang gagal terbantu.

## Penilaian peluang

Konsep ini lebih selaras dengan kantor manusia dan integrasi agent daripada chatbot konsultasi tambahan. Real impact baru terbukti bila task yang tadinya terhenti dapat kembali berjalan dengan biaya dan waktu yang dapat diterima.

Kebaruannya harus dinilai pada protokol handoff dan resume serta kualitas bukti, karena marketplace human-for-agent sudah ada. Keberhasilan demo, penggunaan nyata, dan diferensiasi terhadap peserta baru tetap menentukan; tidak ada dasar untuk menjanjikan kemenangan atau memberi persentase peluang.

## Sumber

- [Anthropic: Building effective agents](https://www.anthropic.com/research/building-effective-agents).
- [RentAHuman: About](https://rentahuman.ai/about).
- [PayHumans](https://payhumans.co/).
- [Track Agent Economy](https://github.com/nearai/near-hackathon-prompt-examples/blob/main/tracks/07-agents.md).
- [Track Real-World Money](https://github.com/nearai/near-hackathon-prompt-examples/blob/main/tracks/08-realworld.md).
- [Direktori hackathon](https://nearhackathon.com/#projects).

Dokumen ini merupakan riset dan usulan produk. Tidak ada agent, kontrak, pembayaran, atau deployment yang dibuat saat penulisannya.
