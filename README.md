# Simulasi IPS

Aplikasi web untuk memperkirakan IP semester sebelum nilai resmi keluar. Dibuat untuk mahasiswa DTMM ITS, jurusan lain bisa pakai preset sendiri.

**Bukan aplikasi resmi ITS.** Hasilnya perkiraan. Nilai yang berlaku tetap yang ada di myITS Academic.

## Isi repo

| Berkas | Isinya |
|---|---|
| `index.html` | Kerangka halaman |
| `styles.css` | Tampilan, tema gelap dan terang, gaya cetak |
| `app.js` | Hitungan, penyimpanan, dan semua tombol |
| `data/its_database.js` | Kurikulum, batas nilai, aturan SKS, contoh bobot |
| `fonts/` | Huruf Archivo (lisensi SIL OFL) |

Tidak perlu build. Buka `index.html` langsung, atau pasang lewat **Settings > Pages > Deploy from a branch > main > / (root)**.

## Cara menghitung

- Nilai akhir = jumlah (bobot x nilai). Kuis 1, Kuis 2, dan seterusnya bisa jadi komponen sendiri dengan bobot masing-masing.
- Satu komponen bisa berisi beberapa nilai. Lewat tombol **Opsi**, pilih dirata-rata atau diambil yang terbesar.
- Komponen bisa punya batas lulus. Di bawah batas itu matkulnya jadi E, dan "Butuh berapa?" ikut menyesuaikan.
- Nilai yang masih kosong ditebak dari rata-rata nilai yang sudah ada di matkul itu, lalu digeser sesuai skenario (Pesimis -10, Optimis +10, bisa diubah).
- Pembulatan bawaan: ke bilangan bulat terdekat. 85,50 jadi 86, 85,49 jadi 85. Jadi batas A adalah nilai mentah 85,5. Bisa diganti secara umum atau per matkul.
- IPS = jumlah (SKS x indeks) / jumlah SKS. Matkul yang belum punya nilai tidak ikut dihitung di angka utama, tetapi ikut di rentang terendah sampai tertinggi.
- "Butuh berapa?" membulatkan ke atas dua desimal, supaya angka yang tampil pasti cukup.

## Data yang sudah dan belum pasti

| Data | Status | Keterangan |
|---|---|---|
| Batas huruf 86/76/66/61/56/41 | Terverifikasi | Peraturan Rektor 33/2025 Pasal 68 ayat 3 |
| Batas SKS 18/20/22/24, semester 1 dan 2 maksimal 20 | Terverifikasi | Pasal 51 |
| Matkul mengulang memakai nilai terakhir | Terverifikasi | Pasal 64 ayat 14 |
| DTMM semester 2, 3, 4, 6 | Terverifikasi | Halaman resmi DTMM, Kurikulum 2023-2028 |
| Fisika Mekanika, Kimia 1, Pemrograman Komputer | **Perlu cek** | Halaman Inggris 4, 4, 3 SKS. Halaman Indonesia 3, 3, 2 SKS. Dipakai versi Inggris (total 18). |
| Kewirausahaan Berbasis Teknologi | **Perlu cek** | 2 atau 3 SKS. Dipakai 3 karena total semester 7 jadi 20. |
| Agama, Pilihan 1, 2, 3 | **Perlu cek** | Kode atau nama tergantung yang diambil |
| Pembulatan nilai seperti 85,5 | **Tidak diatur** | Peraturan tidak menjelaskan. Tanya dosennya. |
| Nilai E di IPS | **Ambigu** | Pasal 68 ayat 5 menyebut "yang lulus". Bawaan aplikasi: E dihitung 0. |
| Ambang predikat cum laude | **Verifikasi naskah asli** | Angka IPK dan IPKP sama di tiga salinan. Kolom nilai terendah tidak konsisten. |
| Bobot Kalkulus 1, Fisika Mekanika, Gambar Teknik dan Mesin | **Dari catatan satu kelas** | Kelas atau dosen lain bisa beda. Cek RPS. |
| Kuis 1 dan 2 Fisika (12,5% + 12,5%), Tugas besar 1 dan 2 Gambar Teknik (15% + 15%) | **Perkiraan** | Catatan hanya menulis totalnya, jadi dibagi rata |
| Batas lulus praktikum Fisika 56 | **Perkiraan** | Catatan hanya menulis "harus lulus" |
| Contoh bobot matkul lain | **Bukan bobot resmi** | Ganti sesuai RPS |

Nama matkul semester 4 sampai 8 sebagian diterjemahkan dari halaman berbahasa Inggris, jadi ejaan bahasa Indonesianya bisa sedikit berbeda dari transkrip.

## Menambah semester atau jurusan

Buka `data/its_database.js`, lalu tambahkan departemen ke daftar `FAKULTAS`:

```js
{
  id: 'mesin',
  nama: 'Teknik Mesin',
  kurikulum: 'Kurikulum 2023–2028',
  sumber: 'https://alamat-halaman-kurikulum-resmi',
  semester: {
    1: { total: 18, matkul: [
      // mk(kode, nama, sks, contoh bobot, status, catatan, bobot kelas)
      mk('KODE001', 'Nama Matkul', 3),
      mk('KODE002', 'Matkul Praktikum', 4, 'praktikum', 'cek', 'Alasan perlu dicek')
    ] }
  }
}
```

Bobot dari catatan kelas ditulis di `KELAS`, misalnya `['Kuis 1', 15, 2, 'besar']` artinya nama, bobot, banyak nilai, dan cara mengambilnya. Tambahkan angka kelima untuk batas lulus.

Pilihan contoh bobot: `teori`, `praktikum`, `tugasbesar`, `proyek`. Pakai status `'ok'` hanya kalau kode, nama, dan SKS-nya sudah dicocokkan dengan sumber resmi.

Kalau SKS semester 1 sudah dicocokkan dengan FRS, ubah angkanya di berkas yang sama, ganti `'cek'` jadi `'ok'`, dan sesuaikan `total`.

Tanpa mengubah kode: susun matkul di aplikasi, lalu simpan lewat **Ganti semester atau jurusan > Simpan daftar sekarang jadi preset jurusan**.

## Privasi

Nilai hanya tersimpan di browser pemakai (`localStorage`). Link dan berkas "Bagikan bobot" tidak berisi nilai. Berkas "Cadangan" berisi nilai, jadi jangan dibagikan.
