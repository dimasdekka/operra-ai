# Konsep OPPERA

Tanggal analisis: 8 November 2026, WIB.

Dokumen di direktori ini adalah usulan produk, bukan keterangan fitur yang sudah diimplementasikan. Tidak ada perubahan aplikasi dalam pekerjaan dokumentasi ini. Scope tidak dibatasi berdasarkan jumlah anggota tim.

| Dokumen | Status | Tujuan |
| --- | --- | --- |
| [OPPERA CLEAR](./OPPERA-CLEAR.md) | Disimpan untuk dievaluasi kembali | Clearing invoice antar-usaha; membutuhkan pivot produk dan mesin perhitungan baru |
| [OPPERA Expert Office](./OPPERA-EXPERT-OFFICE.md) | Usulan pengembangan dari aplikasi sekarang | Kantor konsultasi Web3 berbayar yang menggunakan peta, kehadiran, kalender, chat, dan audio/video OPPERA |
| [OPPERA Unblock](./OPPERA-UNBLOCK.md) | Varian agent untuk dievaluasi | Agent membeli bantuan ahli manusia untuk memulihkan task yang terhenti, lalu melanjutkan pekerjaan semula |
| [Lima konsep baru](./OPPERA-FIVE-NEW-CONCEPTS.md) | Shortlist riset, belum dipilih | Lima mekanisme alternatif: DemandMerge, BlindQuote, BundleGuard, FairStart, dan ClaimLock |

## Keputusan yang dibedakan

- CLEAR disimpan sebagai konsep terpisah. Menyimpannya tidak berarti memulai implementasi.
- Expert Office adalah rekomendasi untuk mempertahankan inti kantor virtual saat ini; belum menjadi keputusan pengguna untuk membangunnya.
- Unblock mempersempit integrasi agent pada pemulihan pekerjaan yang terhenti. Ia memakai kantor untuk koordinasi ahli dan mengukur apakah task asal kembali berjalan, bukan sekadar jumlah sesi atau pembayaran.
- Kecocokan dengan codebase, kekuatan mekanisme ekonomi, dan peluang kompetitif adalah pertimbangan berbeda. Expert Office paling langsung memakai fitur yang ada; CLEAR mempunyai fokus optimasi kewajiban pembayaran yang lebih kuat.
- Tidak ada dokumen yang menjanjikan kemenangan hackathon. Klaim pembeda perlu diuji dengan penggunaan nyata dan dibandingkan lagi menjelang submission.

## Fondasi yang diperiksa

- Frontend kantor: `apps/web/src/office/Office.tsx`.
- State dan protokol: `apps/web/src/office/store.ts`, `apps/web/src/shared/protocol.ts`.
- Peta dan meja: `apps/web/src/office/game/`, termasuk `deskClaims.ts`.
- Kolaborasi: `apps/web/src/office/session.ts` dan `net/rtc.ts`.
- Kalender: `apps/web/src/office/services/calendar.ts`.
- Backend: `apps/server/src/application/hub.rs` dan `interfaces/websocket.rs`.

Penilaian kondisi aplikasi berdasarkan pembacaan source. Aplikasi belum dijalankan atau diuji ulang dalam pekerjaan dokumentasi ini.
