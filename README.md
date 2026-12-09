# Website Contoh: Sistem Pencatatan Laundry

Demo sederhana untuk ditunjukkan ke pemilik UMKM laundry. Website ini dibuat dengan HTML, CSS, dan JavaScript biasa, tanpa framework dan tanpa server.

## Cara membuka
Klik dua kali `index.html`, dan halaman langsung terbuka di browser.
Data disimpan di **localStorage** browser, jadi data tidak hilang saat halaman ditutup, tetapi hanya ada di browser dan laptop itu saja.

## Isi folder
| File | Isi |
|---|---|
| `index.html` | Struktur halaman (5 tab) |
| `style.css` | Tampilan (desain + versi HP + cetak nota) |
| `app.js` | Semua logika: simpan data, hitung total, rekap |

## Fitur
1. **Beranda**: omzet hari ini, jumlah order, cucian yang diproses/siap diambil, total belum dibayar, antrian cucian, dan grafik 7 hari.
2. **Order baru**: input pelanggan, layanan, dan berat. Total dihitung otomatis dan pratinjau nota muncul langsung.
3. **Transaksi**: cari dan filter, ubah status (Diproses → Siap diambil → Sudah diambil), tandai lunas, lihat/cetak nota, kirim WA ke pelanggan, hapus.
4. **Rekap bulanan**: omzet, sudah/belum dibayar, grafik per hari, rekap per layanan, dan pelanggan paling sering. Ada tombol salin rekap.
5. **Pengaturan**: nama usaha, alamat, dan daftar harga yang bisa diubah. Ada tombol reset data contoh atau kosongkan data.

## Kalau mau dikembangkan jadi proyek beneran
Ganti localStorage dengan database (misalnya PHP + MySQL atau Laravel). Rancangan tabelnya:

- `pelanggan` (id, nama, no_hp)
- `layanan` (id, nama, harga, satuan, estimasi_jam)
- `transaksi` (id, kode, pelanggan_id, layanan_id, berat, harga, total, status, lunas, catatan, tgl_masuk, tgl_estimasi, tgl_diambil)
- `users` (id, nama, username, password, role: owner/kasir)

Ide fitur tambahan: login owner dan kasir, cek status cucian oleh pelanggan lewat kode nota, laporan PDF, dan stok deterjen/pewangi.

Catatan: semua nama, nomor, dan transaksi di dalamnya adalah data contoh.
