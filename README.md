# Wis Rentcar

Website pengenalan Wis Rentcar — rental mobil dan layanan perjalanan.

## Publish with GitHub Pages

Repository Settings → Pages → Build and deployment → GitHub Actions.


## Ulasan pelanggan

Formulir ulasan meminta nama, kota asal, penilaian bintang, dan komentar. Saat dikirim, WhatsApp terbuka dengan pesan permintaan persetujuan untuk nomor Wis Rentcar. Ulasan tidak langsung tampil di website.

GitHub Pages menayangkan file statis dan tidak bisa membaca persetujuan WhatsApp atau menyimpan ulasan dari pengunjung. Setelah pelanggan mengirim pesan dan Wis Rentcar menyetujui ulasan, tambahkan ulasan tersebut di dalam elemen `.review-list` pada `index.html`, lalu simpan dan publikasikan perubahan website. Jangan memasukkan ulasan sebelum persetujuan diterima.

