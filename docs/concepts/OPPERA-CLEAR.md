# OPPERA CLEAR

Status: konsep disimpan, belum dijadwalkan untuk implementasi.

Tanggal: 8 November 2026, WIB.

## Ringkasan

OPPERA CLEAR membantu jaringan usaha menyelesaikan invoice yang sudah diakui bersama dengan menghitung kewajiban bersih dan menawarkan rencana pembayaran pengganti yang disetujui setiap peserta.

Track utama yang disarankan: **Real-World Money**.

Konsep ini merupakan pivot dari kantor virtual. Peta dan ruang kolaborasi dapat membantu peninjauan rencana, tetapi manfaat utama berasal dari clearing kewajiban pembayaran.

## Masalah

Usaha dapat memiliki piutang dan tetap kesulitan membayar vendor. Dalam jaringan yang saling bertransaksi, sebagian pihak menunggu uang yang sebenarnya sedang ditunggu pihak lain dalam jaringan yang sama.

Pembayaran terpisah tidak memperlihatkan peluang kompensasi antar-invoice. CLEAR mencari peluang tersebut tanpa mengubah posisi ekonomi bersih peserta dan tanpa memberikan pinjaman baru.

Target awal: jaringan agensi, studio, dan penyedia jasa Web3 yang mempunyai transaksi timbal balik. Kepadatan hubungan invoice adalah asumsi yang harus divalidasi, bukan fakta pasar yang sudah dibuktikan.

## Contoh perhitungan

Semua nominal berikut adalah ilustrasi dalam satu mata uang penyelesaian.

| Invoice yang diakui | Nominal |
| --- | ---: |
| A berutang kepada B | 1.000 |
| B berutang kepada C | 800 |
| C berutang kepada A | 600 |
| Total nominal invoice | 2.400 |

Posisi bersih: A membayar 400, B menerima 200, C menerima 200.

Dengan persetujuan semua pihak atas penyelesaian pengganti, rencananya dapat menjadi A membayar B sebesar 200 dan A membayar C sebesar 200. Total nominal transfer menjadi 400.

Angka 2.000 yang tidak lagi ditransfer bukan keuntungan, pendapatan, atau penghapusan utang gratis. Sebagian kewajiban dikompensasikan sesuai kesepakatan. Volume transfer bruto juga bukan ukuran yang sama dengan modal minimum yang dibutuhkan untuk membayar secara berurutan.

Jika hanya membatalkan siklus invoice, hasil awalnya berbeda: kompensasi 600 pada setiap sisi menyisakan A ke B sebesar 400 dan B ke C sebesar 200. Mengubahnya lagi menjadi dua transfer langsung berjumlah 400 membutuhkan persetujuan atas rencana pembayaran pengganti. Produk harus membedakan kedua mekanisme tersebut.

## Alur produk

1. Peserta mengimpor atau memasukkan invoice.
2. Kedua pihak mengonfirmasi identitas, aset, nominal, dan bahwa kewajibannya tidak disengketakan.
3. Peserta memilih invoice yang boleh ikut dalam satu clearing round.
4. Sistem membekukan input dan menghitung usulan penyelesaian.
5. Masing-masing peserta memeriksa posisi sebelum dan sesudah serta sisa kewajibannya.
6. Semua peserta menyetujui versi rencana yang sama sebelum tenggat.
7. Dana penyelesaian yang diperlukan disediakan sesuai aturan round.
8. Kontrak dan layanan rekonsiliasi menjalankan penyelesaian; transfer gagal tetap dapat ditelusuri dan dipulihkan.
9. Receipt mencatat invoice yang dikompensasikan, pembayaran aktual, dan kewajiban yang tersisa.

Invoice tidak boleh berstatus selesai hanya karena transaksi dikirim. Penyelesaian harus mengikuti hasil yang terkonfirmasi dan persetujuan kompensasi yang berlaku.

## Batas peran

- AI membantu ekstraksi dokumen dan penjelasan; hasil ekstraksi dikonfirmasi peserta.
- Solver menghitung menggunakan aturan deterministik dan satuan nominal integer.
- Peserta menyetujui perubahan penyelesaian kewajibannya.
- Kontrak memvalidasi kewenangan, versi rencana, batas nominal, masa berlaku, dan penggunaan invoice.
- Verifier membaca hasil settlement dan mencocokkannya dengan rencana.

Persetujuan settlement digital tidak otomatis menggantikan seluruh kebutuhan pencatatan dan pengakuan invoice bisnis. Produk perlu mengekspor dokumen penyelesaian yang dipahami para pihak.

## Aturan inti

- Invoice hanya masuk setelah dikonfirmasi pihak berutang dan pihak yang menagih.
- Invoice yang disengketakan atau sudah selesai tidak dapat dipakai kembali.
- Posisi ekonomi bersih setiap peserta dipertahankan oleh rencana.
- Perubahan peserta, invoice, nominal, aset, atau tenggat membatalkan persetujuan versi sebelumnya.
- Round tidak selesai jika persetujuan atau pendanaan yang diwajibkan belum terpenuhi.
- Tidak ada klaim bahwa CLEAR mengatasi usaha yang kewajiban bersihnya melebihi kemampuan bayar.
- Tidak ada klaim penghematan jika input tidak menghasilkan peluang yang bermanfaat.
- Kegagalan transfer tidak boleh menghasilkan invoice palsu berstatus lunas atau pembayaran ganda saat retry.
- Semantik kegagalan dan pemulihan harus dirancang untuk NEAR; sifat atomik settlement BSC milik Samafi tidak boleh diasumsikan berlaku langsung.

## Peran NEAR

NEAR menjadi tempat pelaksanaan dan pencatatan kesepakatan: otorisasi peserta, komitmen rencana, proteksi penggunaan ulang invoice, dan settlement aset.

Penghitungan dapat berjalan di luar chain. Integrasi lintas chain dapat ditambahkan setelah satu aset dan satu jaringan mempunyai alur penuh yang benar. Penyimpanan invoice mentah di chain bukan kebutuhan produk.

Privasi perlu dinyatakan sesuai implementasi. Mengenkripsi invoice atau memakai confidential compute tidak otomatis menyembunyikan nominal dan penerima transfer publik.

## Hubungan dengan Samafi

| Samafi | CLEAR |
| --- | --- |
| Intent rebalance aset | Invoice yang diakui kedua pihak |
| Pencocokan kebutuhan transaksi | Pencocokan kewajiban pembayaran |
| Rencana transfer yang disetujui | Rencana kompensasi dan pembayaran pengganti |
| Pemeriksaan settlement | Rekonsiliasi invoice dan pembayaran |

Pola yang diikuti adalah masalah ekonomi spesifik, mekanisme perhitungan, persetujuan terbatas, dan bukti hasil. CLEAR tidak menyalin model aset atau menyatakan solver Samafi langsung dapat digunakan.

## Kompetitor dan pembanding

Peserta hackathon berikut dikonfirmasi dalam direktori publik pada analisis 8 November 2026. Fitur berasal dari demo atau README mereka, bukan audit independen.

| Proyek | Fokus publik | Perbedaan yang diusulkan untuk CLEAR |
| --- | --- | --- |
| [Settl](https://x.com/Settl_near/status/2117575722101604404) | Pembayaran invoice lintas chain dan split | Clearing kewajiban sebelum pembayaran |
| [Settleform](https://github.com/Sketchify-Dev/settleform) | Invoice lintas aset dengan penerimaan USDC | Penyelesaian beberapa invoice antar-organisasi |
| [Terra matcher](https://github.com/archtum66-dev/terra-matcher) | Pencocokan pertukaran aset | Pencocokan kewajiban invoice |
| [Loca](https://x.com/loca_near/status/2116960298532007969) | Kredit antar-agent | Koordinasi kewajiban tanpa pinjaman baru |

Pembanding di luar hackathon:

- [4Mica](https://4mica.io/) mempublikasikan credit-backed clearing dan netting pembayaran agent.
- [Riset Byppay](https://arxiv.org/abs/2606.26126) membahas clearing pada jaringan invoice, termasuk pengurangan melalui jalur terbuka.

Netting bukan penemuan baru dan perbandingan ini tidak membuktikan pasar kosong. Diferensiasi perlu dibuktikan pada kemudahan penggunaan, persetujuan antar-usaha, rekonsiliasi, dan kualitas eksekusi.

## Demo dan bukti

- Jalankan contoh tiga peserta di atas dengan identitas yang berbeda.
- Perlihatkan posisi ekonomi sebelum dan sesudah, kompensasi, serta transfer aktual secara terpisah.
- Uji perubahan rencana setelah persetujuan, invoice ganda, persetujuan lewat tenggat, dan kegagalan transfer.
- Tunjukkan input tanpa peluang kompensasi dan hasil yang jujur.
- Bandingkan hasil solver dengan implementasi referensi terpisah.
- Gunakan jaringan invoice nyata yang diizinkan dan dianonimkan bila tersedia; data sintetis harus diberi label.

## Risiko produk dan validasi

Risiko utama adalah kurangnya hubungan invoice timbal balik, keengganan mengungkap data bisnis, keterlambatan persetujuan, dan kebutuhan pencatatan kompensasi yang diterima para pihak.

Sebelum memilih konsep ini untuk dibangun, dapatkan contoh jaringan invoice, hitung peluang kompensasinya, dan minta peserta menilai apakah mereka bersedia menyetujui rencana penyelesaian bersama. Mekanisme yang benar belum membuktikan permintaan pasar.

## Sumber

- [Dokumentasi Samafi](https://docs.samafi.xyz/).
- [Why Sama](https://docs.samafi.xyz/why-sama).
- [Matching Samafi](https://docs.samafi.xyz/concepts/matching).
- [Riset clearing jaringan invoice](https://arxiv.org/abs/2606.26126).
- [BIS: Innovations in payments](https://www.bis.org/publications/innovations-payments).
- [Track Real-World Money](https://github.com/nearai/near-hackathon-prompt-examples/blob/main/tracks/08-realworld.md).
- [Direktori proyek resmi](https://nearhackathon.com/#projects).
