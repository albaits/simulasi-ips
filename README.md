# Simulasi IPS

Aplikasi web untuk memperkirakan IP semester sebelum nilai resmi keluar. Berisi 55 prodi S1 dan Sarjana Terapan di FT-IRS, FTSPK, FTEIC, FSAD, FTK, FDKBD, FKK, dan Vokasi ITS (Kurikulum 2023-2028). Prodi lain bisa disusun sendiri.

**Bukan aplikasi resmi ITS.** Hasilnya perkiraan. Nilai yang berlaku tetap yang ada di myITS Academic.

## Isi repo

| Berkas | Isinya |
|---|---|
| `index.html` | Kerangka halaman |
| `styles.css` | Tampilan dan gaya cetak |
| `app.js` | Hitungan, penyimpanan, dan semua tombol |
| `data/its_database.js` | Kurikulum, batas nilai, aturan SKS, contoh bobot |
| `fonts/` | Chakra Petch, Inter, JetBrains Mono (lisensi SIL OFL) |

Tidak perlu build. Buka `index.html` langsung, atau pasang lewat **Settings > Pages > Deploy from a branch > main > / (root)**.

## Cara menghitung

- Nilai akhir = jumlah (bobot x nilai). Kuis 1, Kuis 2, dan seterusnya bisa jadi komponen sendiri dengan bobot masing-masing.
- Satu komponen bisa berisi beberapa nilai. Lewat **Ubah komponen > Opsi**, pilih dirata-rata atau diambil yang terbesar.
- Komponen bisa punya batas lulus. Di bawah batas itu matkulnya jadi E, dan "Butuh berapa?" ikut menyesuaikan.
- Nilai yang masih kosong ditebak dari rata-rata nilai yang sudah ada di matkul itu, lalu digeser sesuai skenario (Pesimis -10, Optimis +10, bisa diubah).
- Batas huruf dipakai apa adanya: 86 ke atas A, 85,99 masih AB. Kalau dosenmu membulatkan, ganti lewat **Menu > Atur batas nilai dan pembulatan** atau per matkul.
- Persen bobot bisa diubah langsung di sebelah kotak nilai. Kalau totalnya belum 100%, aplikasi menghitung secara proporsional dan memberi peringatan.
- IPS = jumlah (SKS x indeks) / jumlah SKS. Matkul yang belum punya nilai tidak ikut dihitung di angka utama, tetapi ikut di rentang terendah sampai tertinggi.
- "Butuh berapa?" membulatkan ke atas dua desimal, supaya angka yang tampil pasti cukup.

## Tab Evaluasi sem 2 & 4

- Akhir semester 2: IPK harus di atas 2,00 (ikut Panduan Dosen Wali) dan minimal 18 SKS Tahap Persiapan bebas E. Pasal 69 (1) huruf a angka 1.
- Akhir semester 4: 36 SKS Tahap Persiapan minimal C. Pasal 69 (1) huruf a angka 2.
- E dan Tunda dihitung 0. Matkul yang diulang memakai nilai terakhir, Pasal 64 (14).
- Boleh mengulang setelah lulus Tahap Persiapan hanya kalau IP-nya di atas 3,25 dan masih semester 4. Pasal 70 (2) dan (3).
- Tidak ditemukan di naskah, jadi tidak ditulis di aplikasi: lama status percobaan, pengaruh cuti ke jadwal evaluasi, aturan nilai Tunda.
- Batas "Mepet" (IPK di bawah 2,25) pilihan aplikasi, bukan aturan.

## Data yang sudah dan belum pasti

| Data | Status | Keterangan |
|---|---|---|
| Batas huruf 86/76/66/61/56/41 | Terverifikasi | Peraturan Rektor 33/2025 Pasal 68 ayat 3 |
| Batas SKS 18/20/22/24, semester 1 dan 2 maksimal 20 | Terverifikasi | Pasal 51 |
| Matkul mengulang memakai nilai terakhir | Terverifikasi | Pasal 64 ayat 14 |
| Matkul tanpa tanda "perlu cek" | Terverifikasi | Kode, nama, dan SKS dari dokumen resmi prodinya. Link ada di aplikasi. |
| Kode dan SKS 55 prodi | Terverifikasi | Dicocokkan satu per satu dengan myITS Handbook, 27 Desember 2026. Kalau halaman prodi berbeda, dipakai myITS Handbook. |
| Matkul bertanda "pilih sendiri" | Slot | Tempat matkul pilihan atau agama. Matkulnya tergantung yang diambil. |
| Teknologi Informasi, Sains Komunikasi, Studi Pembangunan semester 6-8, Bioteknologi semester 6-7 | Catatan | Matkul wajibnya saja. Pilihannya ditambah sendiri. |
| Teknik Pangan: slot pilihan semester 6-7 | Catatan | Totalnya 12 SKS, pembagian per semesternya dihitung dari syarat lulus 144 SKS |
| Teknik Lepas Pantai: slot pilihan semester 6-7 | Catatan | Minimal 3 matkul (9 SKS). Pembagian 1 di semester 6 dan 2 di semester 7 cuma perkiraan. |
| Teknik Sistem Perkapalan: slot pilihan | Catatan | Ikut pohon kurikulum di halaman prodinya. Pengayaannya 3 SKS, jadi totalnya 145. |
| Manajemen Bisnis: DB234954, DB234955, DB234956 | Catatan | Handbook menulis wajib, silabus 2023-2028 tidak mencantumkannya. Dipakai sebagai pilihan. |
| Kedokteran | Catatan | Ikut Peraturan Rektor 26/2024, jadi tab evaluasi, batas SKS, dan cum laude disembunyikan. Batas hurufnya belum dicek. |
| Vokasi: magang | Catatan | Paketnya 14, 17, atau 20 SKS. Dipakai yang membuat total 144 (Statistika Bisnis 145). |
| Teknologi Rekayasa Konstruksi Bangunan Air | **Belum ada** | Kosong di Handbook, dan SKS di RPS-nya tidak konsisten |
| D3 Vokasi | **Belum ada** | Kosong di Handbook |
| Teknik Telekomunikasi: Persamaan Diferensial dan Matematika Diskrit | Catatan | Urutan semesternya ikut Handbook, terbalik dengan halaman prodi |
| SKS semua matkul DTMM | Terverifikasi | Mengikuti halaman berbahasa Inggris. Fisika Mekanika 4, Kimia 1 4, Pemrograman Komputer 3. |
| Pembulatan nilai seperti 85,5 | **Tidak diatur** | Peraturan tidak menjelaskan. Tanya dosennya. |
| Nilai E di IPS | **Ambigu** | Pasal 68 ayat 5 menyebut "yang lulus". Bawaan aplikasi: E dihitung 0. |
| Ambang predikat cum laude | **Verifikasi naskah asli** | Angka IPK dan IPKP sama di tiga salinan. Kolom nilai terendah tidak konsisten. |
| Bobot Kalkulus 1, Fisika Mekanika, Gambar Teknik dan Mesin | **Dari catatan satu kelas DTMM** | Hanya muncul di DTMM. Kelas atau dosen lain bisa beda. |
| Kuis 1 dan 2 Fisika (12,5% + 12,5%), Tugas besar 1 dan 2 Gambar Teknik (15% + 15%) | **Perkiraan** | Catatan hanya menulis totalnya, jadi dibagi rata |
| Batas lulus praktikum Fisika 56 | **Perkiraan** | Catatan hanya menulis "harus lulus" |
| Contoh bobot matkul lain | **Bukan bobot resmi** | Ganti sesuai RPS |

Nama matkul semester 4 sampai 8 sebagian diterjemahkan dari halaman berbahasa Inggris, jadi ejaan bahasa Indonesianya bisa sedikit berbeda dari transkrip.

## Menambah semester atau jurusan

Buka `data/its_database.js`, tulis prodinya, lalu masukkan ke daftar `FAKULTAS`:

```js
const CONTOH = prodi('contoh', 'Nama Prodi', 'https://alamat-kurikulum-resmi', '', `
  #1 18
  SM234101|Kalkulus 1|3
  KODE002|Nama Matkul|4|Alasan perlu dicek
  #!1 Catatan untuk semester 1
  #5 20
  KODE003|Matkul bersama|10
  #@ Nama Peminatan
  KODE004|Matkul peminatan|10
  #P
  KODE005|Matkul pilihan|2`);
```

`#1 18` artinya semester 1 berjumlah 18 SKS. Kolom keempat membuat matkul itu bertanda perlu cek.

Bobot dari catatan kelas ditulis di `KELAS`, misalnya `['Kuis 1', 15, 2, 'besar']` artinya nama, bobot, banyak nilai, dan cara mengambilnya. Tambahkan angka kelima untuk batas lulus.

Pilihan contoh bobot: `teori`, `praktikum`, `tugasbesar`, `proyek`. Pakai status `'ok'` hanya kalau kode, nama, dan SKS-nya sudah dicocokkan dengan sumber resmi.

Kalau SKS semester 1 sudah dicocokkan dengan FRS, ubah angkanya di berkas yang sama, ganti `'cek'` jadi `'ok'`, dan sesuaikan `total`.

Tanpa mengubah kode: susun matkul di aplikasi, lalu simpan lewat **Menu > Ambil matkul dari semester lain > Simpan daftar sekarang jadi preset**.

## Privasi

Nilai hanya tersimpan di browser pemakai (`localStorage`). Link dan berkas "Bagikan bobot" tidak berisi nilai. Berkas "Cadangan" berisi nilai, jadi jangan dibagikan.
