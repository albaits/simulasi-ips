/*
 * DATABASE KURIKULUM DAN ATURAN NILAI
 * -----------------------------------
 * Semua data yang mungkin berubah ada di berkas ini. app.js tidak perlu disentuh
 * untuk menambah jurusan, semester, atau contoh bobot.
 *
 * status tiap matkul:
 *   'ok'  = kode, nama, dan SKS tercantum di halaman resmi DTMM, tanpa ada sumber
 *           resmi lain yang bertentangan, dan jumlah SKS semesternya cocok.
 *   'cek' = sumber resmi berbeda atau datanya belum lengkap. Lihat "catatan".
 *
 * jenis = contoh bobot yang dipasang pertama kali. Lihat CONTOH_BOBOT di bawah.
 *         Itu BUKAN bobot resmi. Bobot asli ada di RPS masing-masing dosen.
 *
 * kelas = bobot dari catatan kuliah satu kelas. Dipakai lebih dulu daripada "jenis".
 *         Kelas lain bisa berbeda, jadi aplikasi menampilkan label untuk cek RPS.
 *
 * Bentuk komponen: [nama, bobot %, banyak nilai, cara, batas lulus]
 *   cara        = 'rata' (dirata-rata) atau 'besar' (diambil yang terbesar)
 *   batas lulus = angka 0-100, atau null. Di bawah batas ini matkulnya jadi E.
 */
(function (global) {
  'use strict';

  const SUMBER = {
    dtmm: 'https://www.its.ac.id/tmaterial/en/academic/study-program/bachelor-degree-s1/',
    dtmmId: 'https://www.its.ac.id/tmaterial/id/program-sarjana-s1/',
    peraturan: 'https://www.its.ac.id/pendidikan/wp-content/uploads/sites/112/2026/01/SALINAN_Peraturan-Rektor-Nomor-33-Tahun-2025-tentang-Peraturan-Akademik-1.pdf'
  };

  // Peraturan Rektor ITS No. 33 Tahun 2025, Pasal 68 ayat (3).
  // "min" adalah batas bawah nilai angka setelah pembulatan.
  const SKALA = [
    { huruf: 'A', indeks: 4, min: 86, sebutan: 'Istimewa' },
    { huruf: 'AB', indeks: 3.5, min: 76, sebutan: 'Sangat Baik' },
    { huruf: 'B', indeks: 3, min: 66, sebutan: 'Baik' },
    { huruf: 'BC', indeks: 2.5, min: 61, sebutan: 'Cukup Baik' },
    { huruf: 'C', indeks: 2, min: 56, sebutan: 'Cukup' },
    { huruf: 'D', indeks: 1, min: 41, sebutan: 'Kurang' },
    { huruf: 'E', indeks: 0, min: 0, sebutan: 'Sangat Kurang' }
  ];

  // Pasal 51. Semester 1 dan 2 paling banyak 20 SKS, berapa pun IPS-nya.
  const BATAS_SKS = {
    tahapAwal: 20,
    tabel: [
      { minIps: 3.5, sks: 24 },
      { minIps: 3, sks: 22 },
      { minIps: 2.5, sks: 20 },
      { minIps: 0, sks: 18 }
    ]
  };

  // Pasal 77 ayat (2) huruf a, program sarjana. Dibaca dari hasil pindaian.
  // Angka IPK dan IPKP konsisten di tiga salinan resmi. Kolom "nilai terendah"
  // belum konsisten, jadi aplikasi menampilkan label "Verifikasi naskah asli".
  const PREDIKAT = [
    { nama: 'Summa Cum Laude', ipk: '> 3,50', ipkp: '> 3,90', studi: '≤ 4 tahun', terendah: 'B' },
    { nama: 'Magna Cum Laude', ipk: '> 3,50', ipkp: '> 3,75 dan < 4,00', studi: '≤ 4 tahun', terendah: 'BC (satu salinan terbaca B)' },
    { nama: 'Cum Laude', ipk: '> 3,50', ipkp: '≤ 3,75', studi: '≤ 4 tahun', terendah: 'BC (hanya dari slide sosialisasi)' }
  ];

  const CONTOH_BOBOT = {
    teori: { nama: 'Teori standar', komponen: [['Kuis', 20, 2], ['Tugas', 20, 1], ['ETS', 30, 1], ['EAS', 30, 1]] },
    praktikum: { nama: 'Kelas + praktikum', komponen: [['Praktikum', 20, 1], ['Kuis', 15, 2], ['Tugas', 10, 1], ['ETS', 25, 1], ['EAS', 30, 1]] },
    tugasbesar: { nama: 'Kelas + tugas besar', komponen: [['Tugas besar', 30, 1], ['Tugas', 10, 1], ['ETS', 30, 1], ['EAS', 30, 1]] },
    proyek: { nama: 'Project-based', komponen: [['Tugas', 30, 1], ['Proyek', 40, 1], ['Presentasi', 20, 1], ['Keaktifan', 10, 1]] }
  };

  const mk = (kode, nama, sks, jenis, status, catatan, kelas) =>
    ({ kode, nama, sks, jenis: jenis || 'teori', status: status || 'ok', catatan: catatan || '', kelas: kelas || null });
  const beda = (a, b) => `Halaman DTMM berbahasa Inggris menulis ${a} SKS, halaman Indonesia ${b} SKS. Cocokkan dengan FRS di myITS Academic.`;

  // Dari catatan kuliah satu kelas DTMM, semester gasal 2026/2027.
  const KELAS = {
    kalkulus1: {
      komponen: [['Kuis 1', 15, 2, 'besar'], ['Kuis 2', 15], ['Tugas', 20], ['ETS', 25], ['EAS', 25]],
      aturan: 'Kuis 1 diadakan dua kali dan diambil nilai terbesar. Tugas 20% sudah termasuk nilai lain-lain. Tidak ada remidi untuk kuis dan ETS.'
    },
    fisikaMekanika: {
      // Di catatan tertulis "Kuis I/II 25%" untuk keduanya, jadi dibagi rata.
      // Batas lulus praktikum tidak tertulis. 56 (batas C) adalah perkiraan.
      komponen: [['Praktikum', 25, 1, 'rata', 56], ['Tugas', 10], ['Kuis 1', 12.5], ['Kuis 2', 12.5], ['ETS', 20], ['EAS', 20]],
      aturan: 'Praktikum harus lulus, kalau tidak langsung E. Batas 56 masih perkiraan, ubah lewat Opsi kalau dosenmu menyebut angka lain. Tugas harus lengkap. Tidak hadir lebih dari 20% juga langsung E.'
    },
    gambarTeknik: {
      komponen: [['Tugas kecil', 20], ['Tugas besar 1', 15], ['Tugas besar 2', 15], ['ETS', 25], ['EAS', 25]],
      aturan: 'Tugas besar 1 dan 2 totalnya 30%, di sini dibagi rata. Bobot terbesar tugas besar ada di tanya jawab.'
    }
  };

  const DTMM = {
    id: 'dtmm',
    nama: 'Teknik Material dan Metalurgi (DTMM)',
    kurikulum: 'Kurikulum 2023–2028',
    sumber: SUMBER.dtmm,
    semester: {
      1: { total: 18, matkul: [
        mk('SM234101', 'Kalkulus 1', 3, 'teori', 'ok', '', KELAS.kalkulus1),
        mk('SF234102', 'Fisika Mekanika', 4, 'praktikum', 'cek', beda(4, 3), KELAS.fisikaMekanika),
        mk('SK234101', 'Kimia 1', 4, 'praktikum', 'cek', beda(4, 3)),
        mk('TL234101', 'Pengantar Teknik Material dan Metalurgi', 2),
        mk('TL234102', 'Gambar Teknik dan Mesin', 2, 'tugasbesar', 'ok', '', KELAS.gambarTeknik),
        mk('TL234103', 'Pemrograman Komputer', 3, 'teori', 'cek', beda(3, 2))
      ] },
      2: { total: 18, matkul: [
        mk('SM234202', 'Kalkulus 2', 3),
        mk('SF234203', 'Fisika Listrik dan Magnet', 3),
        mk('TL234204', 'Statistika', 2),
        mk('TL234205', 'Metalurgi 1', 3, 'praktikum'),
        mk('TL234206', 'Diagram Fasa dan Transformasi', 2),
        mk('TL234207', 'Perilaku Mekanik Material', 3),
        mk('TL234208', 'Mesin Konversi Energi', 2)
      ] },
      3: { total: 19, matkul: [
        mk('TL234309', 'Kalkulus 3', 3),
        mk('TL234310', 'Fisika 3', 3),
        mk('TL234311', 'Kimia 2', 2),
        mk('TL234312', 'Biologi', 2),
        mk('TL234313', 'Metalurgi 2', 3, 'praktikum'),
        mk('TL234314', 'Termodinamika Material', 3),
        mk('TL234315', 'Analisis Numerik dan Permodelan', 3)
      ] },
      4: { total: 21, matkul: [
        mk('TL234416', 'Kimia Material', 2, 'praktikum'),
        mk('TL234417', 'Fenomena Transport', 4),
        mk('TL234418', 'Elemen Mesin', 2),
        mk('TL234419', 'Biomaterial', 2),
        mk('TL234420', 'Perlakuan Panas', 3, 'praktikum'),
        mk('TL234421', 'Proses Manufaktur 1', 3, 'tugasbesar'),
        mk('TL234422', 'Material Keramik dan Gelas', 3),
        mk('TL234423', 'Material Polimer', 2, 'tugasbesar')
      ] },
      5: { total: 21, matkul: [
        mk('TL234524', 'Proses Pembuatan Besi dan Baja', 3),
        mk('TL234525', 'Teknologi Pengelasan', 3, 'tugasbesar'),
        mk('TL234526', 'Korosi dan Pengendalian Korosi', 3, 'praktikum'),
        mk('TL234527', 'Karakterisasi Material', 3, 'tugasbesar'),
        mk('TL234528', 'Mekanika Patahan dan Analisis Kegagalan', 3),
        mk('TL234529', 'Teknologi Pengecoran', 3, 'tugasbesar'),
        mk('TL2345XX', 'Pilihan 1', 3, 'teori', 'cek', 'Slot matkul pilihan. Ganti dengan nama dan kode yang kamu ambil.')
      ] },
      6: { total: 21, matkul: [
        mk('UG234916', 'Aplikasi Teknologi dan Transformasi Digital', 3, 'proyek'),
        mk('UG234912', 'Bahasa Indonesia', 2),
        mk('UG234913', 'Kewarganegaraan', 2),
        mk('TL234630', 'Ekstraksi Metalurgi dan Proses Pemurnian', 3, 'praktikum'),
        mk('TL234631', 'Metode Elemen Hingga', 3),
        mk('TL234632', 'Proses Manufaktur 2', 2, 'tugasbesar'),
        mk('TL234633', 'Material Komposit', 3),
        mk('TL234634', 'Manajemen Produksi', 3)
      ] },
      7: { total: 20, matkul: [
        mk('UG234914', 'Bahasa Inggris', 2),
        mk('UG184915', 'Kewirausahaan Berbasis Teknologi', 3, 'proyek', 'cek', 'Halaman Inggris menulis 2 SKS, halaman Indonesia 3 SKS. Dipakai 3 karena jumlah semesternya pas 20.'),
        mk('UG23490X', 'Agama', 2, 'teori', 'cek', 'Kode menyesuaikan agama yang diambil.'),
        mk('UG234911', 'Pancasila', 2),
        mk('TL234735', 'Desain Proses Industri', 3, 'tugasbesar'),
        mk('TL234736', 'Metodologi Penelitian', 3),
        mk('TL234737', 'Kerja Praktek', 2, 'proyek'),
        mk('TL234739', 'Pilihan 2 (pengayaan)', 3, 'teori', 'cek', 'Slot matkul pilihan. Ganti dengan nama dan kode yang kamu ambil.')
      ] },
      8: { total: 7, matkul: [
        mk('TL234838', 'Tugas Akhir', 4, 'proyek'),
        mk('TL2348XX', 'Pilihan 3', 3, 'teori', 'cek', 'Slot matkul pilihan. Ganti dengan nama dan kode yang kamu ambil.')
      ] }
    },
    // Muncul sebagai saran nama saat menambah matkul manual.
    pilihan: [
      ['TL234540', 'Inspeksi Tanpa Merusak dan Berbasis Resiko'], ['TL234541', 'Korosi Temperatur Tinggi'],
      ['TL234542', 'Material Elektronik'], ['TL234543', 'Material Konversi dan Penyimpanan Energi'],
      ['TL234544', 'Material Magnetik'], ['TL234545', 'Teknologi Polimer'], ['TL234546', 'Komposit Kayu'],
      ['TL234547', 'Deformasi dan Proses Pembentukan'], ['TL234548', 'Keselamatan dan Kesehatan Kerja'],
      ['TL234849', 'Kekuatan Material Lanjut'], ['TL234850', 'Komputasi Dinamika Fluida'],
      ['TL234851', 'Mekanika Komposit'], ['TL234852', 'Teknologi Pelapisan'], ['TL234853', 'Teknologi Daur Ulang'],
      ['TL234854', 'Material untuk Maritim'], ['TL234855', 'Pengolahan Mineral'], ['TL234856', 'Magang 1'],
      ['TL234857', 'Magang 2'], ['TL234858', 'Topik Khusus']
    ].map(([kode, nama]) => mk(kode, nama, 3))
  };

  // Tambah fakultas atau departemen baru di sini. Contohnya ada di README.md.
  const FAKULTAS = [
    { id: 'ftirs', nama: 'Fakultas Teknologi Industri dan Rekayasa Sistem (FT-IRS)', departemen: [DTMM] }
  ];

  const DB = { versi: '2026-12-25', SUMBER, SKALA, BATAS_SKS, PREDIKAT, CONTOH_BOBOT, FAKULTAS };
  global.ITS_DB = DB;
  if (typeof module !== 'undefined' && module.exports) module.exports = DB;
})(typeof window !== 'undefined' ? window : globalThis);
