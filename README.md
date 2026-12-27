# Wis Rentcar

Website pengenalan Wis Rentcar — rental mobil dan layanan perjalanan.

## File website

- `index.html` dan aset gambar ada di folder `outputs`.
- `wis-rentcar-website.zip` berisi salinan paket website dan backend ulasan untuk disimpan di laptop.

## Ulasan pelanggan

Pengunjung mengirim nama, kota asal, bintang, dan komentar melalui formulir. Ulasan masuk ke antrean admin dan baru tampil di website setelah disetujui.

## Panel admin ulasan

Database gratis menggunakan Google Sheets, dibuat otomatis oleh Apps Script. Spreadsheet menyimpan antrean ulasan, ulasan yang disetujui, dan daftar akun admin. Panel admin terpisah dibuat dengan Google Apps Script HTML Service. Admin login dengan Google lalu dapat meminta pendaftaran langsung di halaman admin. Permintaan pendaftaran dikirim ke `akunspekgabut@gmail.com`; pemilik menyetujui atau menolak lewat tautan Gmail. Untuk memasangnya:

1. Buka project Apps Script yang mengelola ulasan.
2. Ganti isi `Code.gs` dengan `apps-script/Code.gs`, lalu tambahkan file HTML bernama `Admin` dan salin `apps-script/Admin.html`.
3. Deploy ulang deployment publik yang sudah dipakai website dengan opsi **Execute as: Me** dan akses **Anyone**. URL itu tetap dipakai sebagai `REVIEW_API_URL` di `index.html`.
4. Buat deployment Web app kedua untuk panel admin dengan **Execute as: User accessing the web app** dan akses **Anyone with Google account**. Spreadsheet database dibagikan ke admin saat permintaan Gmail disetujui.
5. Buka URL deployment kedua dengan tambahan `?page=admin`, misalnya `https://script.google.com/macros/s/ID_DEPLOYMENT_ADMIN/exec?page=admin`.
6. Admin login menggunakan akun Google. Akun pemilik `akunspekgabut@gmail.com` otomatis dapat mengelola panel. Akun lain mengirim permintaan pendaftaran dari halaman admin dan menunggu persetujuan pemilik lewat Gmail. Persetujuan lewat tautan Gmail juga membagikan spreadsheet database ke admin yang disetujui.

Deployment pertama menjalankan penerimaan ulasan publik. Deployment kedua memakai identitas akun yang sedang login, dan server memeriksa daftar admin yang tersimpan di Google Sheets sebelum mengizinkan tindakan.



