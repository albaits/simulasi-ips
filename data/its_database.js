/*
 * DATABASE KURIKULUM DAN ATURAN NILAI
 * -----------------------------------
 * Semua data yang mungkin berubah ada di berkas ini. app.js tidak perlu disentuh
 * untuk menambah jurusan, semester, atau contoh bobot.
 *
 * status tiap matkul:
 *   'ok'  = kode, nama, dan SKS tercantum di sumber resmi prodinya, tanpa ada sumber
 *           resmi lain yang bertentangan, dan jumlah SKS semesternya cocok.
 *   'slot' = tempat matkul pilihan atau agama. SKS-nya pasti, matkulnya kamu yang pilih.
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
    dosenWali: 'https://www.its.ac.id/pembelajaran/wp-content/uploads/sites/170/2026/02/TUPOKSI-DOSEN-WALI-PUBLISHED.pdf',
    peraturan: 'https://www.its.ac.id/pendidikan/wp-content/uploads/sites/112/2026/01/SALINAN_Peraturan-Rektor-Nomor-33-Tahun-2025-tentang-Peraturan-Akademik-1.pdf'
  };

  // Peraturan Rektor ITS No. 33 Tahun 2025, Pasal 68 ayat (3).
  // "min" adalah batas bawah nilai angka. Bawaan aplikasi: tanpa pembulatan.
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

  // Tab Evaluasi. "aman" adalah pilihan aplikasi, bukan aturan.
  // Batas IPK mengikuti Panduan Dosen Wali: harus DI ATAS 2,00.
  const EVALUASI = { ipk: 2, mepet: 2.25, sksBebasE: 18, sksPersiapan: 36, ipUlang: 3.25 };

  // [judul, isi, pasal]. Hanya yang sudah dicocokkan dengan naskah.
  const HUKUM = [
    ['Evaluasi sem 2', 'IPK cukup dan min. 18 dari 36 SKS bebas E. Kalau tidak, status percobaan.', 'Pasal 69 (1)a.1'],
    ['Evaluasi sem 4', '36 SKS Tahap Persiapan selesai, nilai min. C.', 'Pasal 69 (1)a.2'],
    ['Risiko DO', 'Gagal evaluasi Tahap Persiapan bisa berujung studi berhenti lewat Keputusan Rektor.', 'Pasal 75 (1)c dan (2)'],
    ['Mengulang', 'Sudah lulus Tahap Persiapan, matkulnya tidak boleh diulang. Kecuali IP di atas 3,25 dan masih di sem 4.', 'Pasal 70 (2) dan (3)'],
    ['Nilai ulangan', 'Yang dipakai nilai terakhir, jadi bisa turun.', 'Pasal 64 (14)'],
    ['Batas SKS', 'Sem 1–2 maks. 20. Sem 3 ke atas ikut IPS: 18, 20, 22, atau 24.', 'Pasal 51 (1) dan (2)'],
    ['Semester Antara', 'Maks. 1× setahun dan 9 SKS.', 'Pasal 33'],
    ['Cuti', 'Bisa setelah 2 semester (kecuali hamil atau berobat), tidak dihitung masa studi.', 'Pasal 72 (3), 74 (1) dan (9)']
  ];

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
        mk('SF234102', 'Fisika Mekanika', 4, 'praktikum', 'ok', '', KELAS.fisikaMekanika),
        mk('SK234101', 'Kimia 1', 4, 'praktikum'),
        mk('TL234101', 'Pengantar Teknik Material dan Metalurgi', 2),
        mk('TL234102', 'Gambar Teknik dan Mesin', 2, 'tugasbesar', 'ok', '', KELAS.gambarTeknik),
        mk('TL234103', 'Pemrograman Komputer', 3)
      ] },
      2: { total: 18, matkul: [
        mk('SM234201', 'Kalkulus 2', 3),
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
        mk('TL234315', 'Analisis Numerik dan Pemodelan', 3)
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
        mk('TL2345XX', 'Pilihan 1', 3, 'teori', 'slot', 'Slot matkul pilihan. Ganti dengan nama dan kode yang kamu ambil.')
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
      // Halaman Inggris menulis total 20, tetapi rincian barisnya berjumlah 19.
      7: { total: 19, matkul: [
        mk('UG234914', 'Bahasa Inggris', 2),
        mk('UG234915', 'Kewirausahaan Berbasis Teknologi', 2, 'proyek'),
        mk('UG23490X', 'Agama', 2, 'teori', 'slot', 'Kode menyesuaikan agama yang diambil.'),
        mk('UG234911', 'Pancasila', 2),
        mk('TL234735', 'Desain Proses Industri', 3, 'tugasbesar'),
        mk('TL234736', 'Metodologi Penelitian', 3),
        mk('TL234737', 'Kerja Praktek', 2, 'proyek'),
        mk('TL234739', 'Pilihan 2 (pengayaan)', 3, 'teori', 'slot', 'Slot matkul pilihan. Ganti dengan nama dan kode yang kamu ambil.')
      ] },
      8: { total: 7, matkul: [
        mk('TL234839', 'Tugas Akhir', 4, 'proyek'),
        mk('TL2348XX', 'Pilihan 3', 3, 'teori', 'slot', 'Slot matkul pilihan. Ganti dengan nama dan kode yang kamu ambil.')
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

  /* ---------- PRODI LAIN ----------
   * Format teks supaya mudah ditambah:
   *   #1 18            = semester 1, jumlah resminya 18 SKS
   *   KODE|Nama|SKS    = satu matkul (status "ok")
   *   KODE|Nama|SKS|alasan  = satu matkul yang perlu dicek
   *   #P               = daftar matkul pilihan (jadi saran saat menambah matkul)
   *   #!1 catatan      = catatan untuk semester 1
   *   #@ Nama          = matkul di bawahnya khusus peminatan itu
   * Matkul pilihan, pengayaan, dan agama otomatis jadi "slot".
   */
  function susun(teks) {
    const hasil = { semester: {}, pilihan: [] }; let tujuan = null, sem = null;
    for (const baris of teks.split('\n').map(b => b.trim()).filter(Boolean)) {
      let m;
      if ((m = baris.match(/^#!(\d) (.+)$/))) { hasil.semester[m[1]].catatan = m[2]; continue; }
      if (baris === '#P') { tujuan = hasil.pilihan; continue; }
      if ((m = baris.match(/^#(\d) (\d+)$/))) { sem = hasil.semester[m[1]] = { total: +m[2], matkul: [] }; tujuan = sem.matkul; continue; }
      if ((m = baris.match(/^#@ (.+?)(?: (\d+))?$/))) { sem.peminatan = sem.peminatan || {}; tujuan = sem.peminatan[m[1]] = []; if (m[2]) tujuan.total = +m[2]; continue; }
      const [kode, nama, sks, alasan] = baris.split('|');
      const slot = /pilihan|pengayaan/i.test(nama) && tujuan !== hasil.pilihan;
      const catatan = alasan || (nama === 'Agama' ? 'Kode menyesuaikan agama yang diambil.' : slot ? 'Matkul pilihan. Ganti dengan yang kamu ambil.' : '');
      const jenis = /tugas akhir|proyek akhir|skripsi|kerja prakt|capstone|perancangan arsitektur \d|praktek p|kemah kerja|kuliah lapangan|tugas desain|internship|magang/i.test(nama) ? 'proyek'
        : /^(SF|SK)234[12]0/.test(kode) && +sks >= 4 ? 'praktikum' : 'teori';
      const status = !catatan ? 'ok' : !alasan || alasan[0] === '~' ? 'slot' : 'cek'; // "~" = pilihan, bukan data yang diragukan
      tujuan.push(mk(kode === '-' ? '' : kode, nama, +sks, jenis, status, catatan.replace(/^~/, '')));
    }
    return hasil;
  }
  const prodi = (id, nama, sumber, catatan, teks) => Object.assign({ id, nama, kurikulum: 'Kurikulum 2023–2028', sumber, catatan }, susun(teks));

  const SIPIL = prodi('sipil', 'Teknik Sipil', 'https://www.its.ac.id/tsipil/wp-content/uploads/sites/30/2024/02/Dokumen-Kurikulum-S1.pdf', '', `
    #1 18
    SM234101|Kalkulus 1|3
    SF234102|Fisika Mekanika|4
    CS234101|Statistika Dasar|3
    CS234102|Pengantar Geologi|2
    CS234103|Pemrograman Komputer|3
    CS234104|Mekanika Teknik|3
    #2 18
    SM234201|Kalkulus 2|3
    SF234203|Fisika Listrik dan Magnet|3
    SK234102|Kimia|3
    CS234201|Hidrologi|2
    CS234202|Rekayasa Lalu Lintas dan Transportasi|2
    CS234203|Menggambar Bangunan Sipil|2
    CS234204|Mekanika Bahan|3
    #3 21
    CS234301|Kalkulus 3|3
    CS234302|Metode Numerik|3
    CS234303|Manajemen Konstruksi|2
    CS234304|Mekanika Fluida dan Hidrolika|3
    CS234305|Konstruksi Jalan Rel|2
    CS234306|Geometrik Jalan Raya|2
    CS234307|Pemodelan dan Analisa Struktur|3
    CS234308|Teknologi Beton dan Material Maju|3
    #4 21
    CS234401|Mekanika Tanah dan Teknik Pondasi|4
    CS234402|Teknik Pengambilan Keputusan|2
    CS234403|Operasi Konstruksi|2
    CS234404|Perencanaan dan Perancangan Drainase|3
    CS234405|Perencanaan Bandara|2
    CS234406|Perkerasan Jalan Raya|2
    CS234407|Elemen Struktur Baja|3
    CS234408|Elemen Struktur Beton Bertulang|3
    #5 21
    CS234501|Timbunan dan Konstruksi Penahan Tanah|5
    CS234502|Perencanaan dan Pengendalian Proyek Konstruksi|2
    CS234503|Perencanaan dan Perancangan Irigasi|3
    CS234504|Perencanaan Bangunan Pantai|2
    CS234505|Perencanaan Pelabuhan|2
    CS234506|Rekayasa Jembatan Baja dan Beton|3
    CS234507|Struktur Bangunan Baja|2
    CS234508|Struktur Bangunan Beton Bertulang|2
    #6 17
    CS234601|Perancangan Struktur Bangunan Gedung|3
    CS234602|Perancangan Bangunan Sungai|3
    CS234603|Desain, Pengadaan, dan Kontrak Konstruksi|2
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    #7 16
    CS234701|Perancangan Jalan dan Jembatan|3
    CS234702|Teknik Penulisan Ilmiah|2
    CS234703|Kerja Praktik|3
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234914|Bahasa Inggris|2
    -|Pengayaan|2
    #8 12
    -|Matkul pilihan (gabungan 6 SKS)|6
    CS234801|Tugas Akhir|6
    #P
    CS234604|Metode Elemen Hingga|3
    CS234605|Dinamika Struktur|3
    CS234606|Struktur Bangunan Beton Bertulang Tahan Gempa|3
    CS234607|Struktur Bangunan Baja Tahan Gempa|3
    CS234608|Rekayasa Jembatan Bentang Panjang|2
    CS234609|Evaluasi dan Perkuatan Struktur|3
    CS234610|Struktur Kayu|2
    CS234611|Pondasi Lanjut|2
    CS234612|Pondasi Beban Dinamis|2
    CS234613|Metode Perbaikan Tanah|2
    CS234614|Pondasi di atas Lapisan Batuan|3
    CS234615|Jaringan Perpipaan Air Baku|2
    CS234616|Pemodelan Pantai|2
    CS234617|Pengelolaan Sumber Daya Air|2
    CS234618|Pengoperasian dan Pemeliharaan Bangunan Air|2
    CS234619|Perencanaan dan Perancangan Waduk|2
    CS234620|Perencanaan dan Perancangan Tenaga Air|2
    CS234704|Ekonomi Jalan Raya|2
    CS234705|Fasilitas Angkutan Penumpang dan Barang|2
    CS234706|Permintaan Transportasi|2
    CS234707|Geometrik Jalan Rel|2
    CS234708|Struktur Fasilitas Pelabuhan|2
    CS234709|Konektivitas Transportasi Udara|2
    CS234710|Manajemen Pelabuhan|2
    CS234711|Analisis Kuantitatif untuk Manajemen|2
    CS234712|Optimasi Waktu dan Biaya Proyek Konstruksi|2
    CS234713|Penilaian Properti|2
    CS234714|Studi Kelayakan Proyek Konstruksi|2
    CS234715|Topik Khusus|2
    CS234716|Kapita Selekta|3
    CS234717|Magang Industri|9`);

  const ARSITEKTUR = prodi('arsitektur', 'Arsitektur', 'https://www.its.ac.id/arsitektur/program-studi/program-sarjana/', '', `
    #1 18
    SF234204|Fisika Dasar|3
    CA234101|Dasar Perancangan Arsitektur 1|6
    CA234102|Pengantar Arsitektur|3
    CA234103|Metode Riset Arsitektur|3
    CA234104|Ekologi Arsitektur|3
    #2 18
    SM234151|Matematika|3
    CA234201|Dasar Perancangan Arsitektur 2|6
    CA234202|Metode Perancangan Arsitektur|3
    CA234203|Dasar Struktur dan Konstruksi Bangunan|3
    CA234204|Sains dan Teknologi Arsitektur|3
    #3 20
    CA234301|Perancangan Arsitektur 1|6
    CA234302|Asas Perancangan Arsitektur|2
    CA234303|Struktur dan Konstruksi Arsitektural|3
    CA234304|Teori Arsitektur|3
    CA234305|Utilitas Bangunan|3
    CA234306|Arsitektur Lansekap|3
    #4 20
    CA234401|Perancangan Arsitektur 2|6
    CA234402|Asas Perancangan Arsitektur Kontekstual|2
    CA234403|Perancangan Tanggap Bencana|3
    CA234404|Arsitektur Setelah Pandemi|2
    CA234405|Sejarah Arsitektur|3
    CA234406|Dasar Perumahan dan Permukiman|2
    CA234407|Dasar Perancangan Kota|2
    #5 20
    CA234501|Perancangan Arsitektur 3|6
    CA234502|Asas Perancangan Arsitektur Inovatif|2
    CA234503|Berpikir Merancang Digital|3
    CA234504|Dasar Manajemen Perancangan|3
    CA234505|Arsitektur Nusantara|3
    CA234506|Arsitektur Kontemporer|3
    #6 20
    CA234601|Perancangan Arsitektur 4|6
    CA234602|Perancangan Berkelanjutan (pengayaan)|3
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG234911|Pancasila|2
    UG23490X|Agama|2
    -|Pilihan 1|3
    #7 20
    CA234701|Perancangan Arsitektur 5|6
    CA234702|Proposal Tugas Akhir|4
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    -|Pilihan 2|3
    #8 8
    CA234801|Tugas Akhir|6
    CA234802|Etika dalam Arsitektur|2
    #P
    CA234603|Riset Arsitektur|3
    CA234612|Studi Perilaku Lingkungan Inklusif|3
    CA234613|Arsitektur Kesehatan|3
    CA234622|Estetika Arsitektur Nusantara|3
    CA234623|Pengantar Tektonika Arsitektur|3
    CA234624|Modernisasi Arsitektur Nusantara|3
    CA234632|Arsitektur Daur Ulang|3
    CA234642|Perumahan Swadaya|3
    CA234652|Teori Perancangan Kota|3
    CA234711|Kerja Praktek|3
    CA234712|Pemodelan Informasi Bangunan|3
    CA234721|Iklim dan Geografi Arsitektur Nusantara|3
    CA234722|Stilistika Arsitektur|3
    CA234731|Arsitektur Biofilik|3
    CA234732|Arsitektur Tropis Rendah Karbon|3
    CA234741|Perumahan Formal|3
    CA234742|Perencanaan dan Perancangan Permukiman|3
    CA234751|Perancangan Ruang Luar|3
    CA234752|Lansekap Inovatif|3`);

  const LINGKUNGAN = prodi('lingkungan', 'Teknik Lingkungan', 'https://www.its.ac.id/international/wp-content/uploads/sites/66/2025/03/Enviro-Dept_Undegraduate-Cataloque-2023-2028_OK.pdf',
    '', `
    #1 19
    SM234101|Kalkulus 1|3
    SF234101|Fisika 1|5
    SK234101|Kimia 1|4
    CL234101|Mikrobiologi|4
    CL234102|Menggambar Teknik|3
    #2 17
    SM234201|Kalkulus 2|3
    SF234202|Fisika Listrik dan Magnet|4
    CL234201|Statistik|3
    CL234202|Perpetaan|3
    CL234203|Kimia 2|4
    #3 20
    CL234301|Mekanika Tanah dan Geohidrologi|3
    CL234302|Hidrolika|3
    CL234303|Pengetahuan Struktur|2
    CL234304|Teknik Analisis Pencemar Lingkungan|3
    CL234305|Pengelolaan Sumber Daya Air|3
    CL234306|Pencemaran Udara dan Teknologi Pengendalian Emisi|3
    CL234307|Keselamatan dan Kesehatan Kerja|3
    #4 20
    CL234401|Sistem Distribusi Air Minum|4
    CL234402|Sistem Penyaluran Air Limbah|4
    CL234403|Sistem Drainase Perkotaan|4
    CL234404|Unit Operasi|3
    CL234405|Unit Proses|3
    CL234406|Sistem Manajemen dan Audit Lingkungan|2
    #5 20
    CL234501|Perencanaan Bangunan Pengolahan Air Minum|4
    CL234502|Perencanaan Bangunan Pengolahan Air Limbah|4
    CL234503|Analisis Mengenai Dampak Lingkungan|3
    CL234504|Perencanaan Pengelolaan Sampah|4
    CL234505|Manajemen dan Penganggaran Proyek|3
    CL234506|Metodologi Penelitian|2
    #6 20
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    CL234601|Perencanaan Tempat Pemrosesan Akhir Sampah|4
    CL234602|Pengelolaan Limbah Bahan Berbahaya dan Beracun|3
    -|Pilihan 1|2
    -|Pilihan 2|2
    -|Pengayaan|3
    #7 20
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234914|Bahasa Inggris|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    CL234701|Teknologi Remediasi Lingkungan|3
    CL234702|Desain Infrastruktur Lingkungan Berkelanjutan|4
    -|Pilihan 3|2
    -|Pilihan 4|2
    #8 8
    CL234801|Tugas Akhir|6
    CL234802|Kerja Praktik|2`);

  const PWK = prodi('pwk', 'Perencanaan Wilayah dan Kota (PWK)', 'https://www.its.ac.id/pwk/struktur-kurikulum/', '', `
    #1 18
    CP234101|Statistik Perencanaan|3
    CP234102|Sistem Sumberdaya Alam dan Lingkungan|4
    CP234103|Pengantar Perencanaan Wilayah dan Kota|2
    CP234104|Sistem Sosial dan Kependudukan|3
    CP234105|Pengantar Ekonomi|2
    CP234106|Komputasi dan Komunikasi Perencanaan|4
    #2 18
    CP234207|Morfologi Kota|2
    CP234208|Proses Perencanaan|3
    CP234209|Sistem Informasi Perencanaan|3
    CP234210|Perumahan dan Permukiman|3
    CP234211|Ekonomi Kota|2
    CP234212|Hukum dan Administrasi Perencanaan|2
    SM234151|Matematika|3
    #3 21
    CP234313|Perencanaan Kota|3
    CP234314|Sistem Transportasi|3
    CP234315|Infrastruktur Wilayah dan Kota|3
    CP234316|Metode Analisis Perencanaan|3
    CP234317|Tata Guna Lahan|3
    CP234318|Pengembangan Masyarakat|3
    CP234319|Perencanaan Tapak|3
    #4 21
    CP234420|Ekonomi Wilayah|3
    CP234421|Perencanaan Wilayah|3
    CP234422|Perencanaan Pesisir|2
    CP234423|Praktek Perencanaan Kota|4
    CP234424|Analisis dan Lokasi Keruangan|3
    CP234425|Praktek Perencanaan Transportasi|4
    CP234426|Perancangan Kota|2
    #5 20
    CP234527|Praktek Perencanaan Wilayah|4
    CP234528|Pembangunan Berkelanjutan|3
    CP234529|Metodologi Penelitian|3
    CP234530|Teknik Evaluasi Perencanaan|2
    CP234531|Praktek Perencanaan Pesisir|4
    CP234532|Teori Perencanaan|2
    CP234533|Pembiayaan Pembangunan|2
    #6 20
    CP234634|Praktek Perancangan Kota|4
    CP234635|Pengendalian Pembangunan|3
    CP234636|Resiliensi Iklim dan Bencana|3
    CP234637|Proposal Tugas Akhir|3
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    #7 20
    -|Pengayaan 1|3
    -|Pengayaan 2|3
    -|Pengayaan lintas departemen|2
    CP234738|Kerja Praktek|4
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG234914|Bahasa Inggris|2
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    #8 6
    CP234856|Tugas Akhir|6`);

  const GEOMATIKA = prodi('geomatika', 'Teknik Geomatika', 'https://www.its.ac.id/tgeomatika/akademik/program-studi/program-studi-sarjana-teknik-geomatikas1/', '', `
    #1 18
    SM234101|Kalkulus 1|3
    SF234102|Fisika Mekanika|4
    CM234101|Aljabar Linear|3
    CM234102|Ilmu Kebumian|3
    CM234103|Pemetaan Terestris Dasar|3
    CM234104|Toponimi|2
    #2 18
    SM234201|Kalkulus 2|3
    CM234205|Fisika Gelombang|3
    CM234206|Statistika|3
    SK234102|Kimia|3
    CM234207|Pemetaan Terestris Lanjut|3
    CM234208|Pemrograman Komputer|3
    #3 21
    CM234309|Geometri Analitik|3
    CM234310|Oseanografi Fisik|3
    CM234311|Hitung Perataan|3
    CM234312|Sistem Basis Data|3
    CM234313|Survei Rekayasa|3
    CM234314|Fotogrametri|3
    CM234315|Kartografi|3
    #4 21
    CM234416|Proyeksi Peta|2
    CM234417|Sistem dan Transformasi Koordinat|3
    CM234418|Penginderaan Jauh|3
    CM234419|Administrasi Pertanahan|2
    CM234420|Geodesi Satelit|2
    CM234421|Fotogrametri Digital|3
    CM234422|Sistem Informasi Geografis|3
    CM234423|Manajemen Survei dan Pemetaan|3
    #5 20
    CM234524|Jaring Kontrol Geodesi|3
    CM234525|Survei Hidrografi|3
    CM234526|Geodesi Fisik|3
    CM234527|Manajemen Pertanahan|2
    CM234528|Survei Sistem Satelit Navigasi Global|3
    CM234529|Pemrograman Spasial|3
    -|Pilihan 1|3
    #6 20
    UG234915|Kewirausahaan Berbasis Teknologi|2
    CM234630|Penginderaan Dasar Laut|3
    UG23490X|Agama|2
    UG234911|Pancasila|2
    CM234631|Kemah Kerja|4
    CM234632|Analisis Informasi Geospasial|3
    UG234914|Bahasa Inggris|2
    -|Pilihan 2|2
    #7 20
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    UG234912|Bahasa Indonesia|2
    CM234733|Kerja Praktik|3
    -|Pengayaan|3
    CM234734|Metodologi Penelitian|2
    -|Pilihan 3|2
    -|Pilihan 4|3
    #8 6
    CM234835|Tugas Akhir|6
    #P
    CM234990|Aplikasi Fotogrametri|2
    CM234976|Aplikasi Pemetaan Tematik|3
    CM234965|Astronomi Geodesi|2
    CM234941|Etika Profesi|2
    CM234960|Geodesi Lingkungan|3
    CM234964|Geodesi Meteorologi|2
    CM234963|Geodinamika dan Deformasi|2
    CM234970|Hiperspektral|2
    CM234980|Hukum Laut|2
    CM234940|Industri Geospasial|2
    CM234974|Informasi Geospasial Tematik|2
    CM234971|Infrastruktur Informasi Geospasial|2
    CM234950|Kadaster Laut|3
    CM234951|Kadaster Tiga Dimensi|3
    CM234994|Kecerdasan Buatan Geospasial|3
    UG234917|Kuliah Kerja Nyata Tematik|3
    CM234993|Lidargrametri|2
    CM234981|Marin Optik|2
    CM234996|Mitigasi dan Manajemen Bencana|2
    CM234982|Pasang Surut Air Laut|2
    CM234958|Pemetaan Batas Wilayah|3
    CM234953|Pemetaan Partisipatif|2
    CM234955|Pemetaan Pertambangan|3
    CM234962|Pemodelan Geoid|2
    CM234984|Pemodelan Hidrodinamika|2
    CM234983|Pengelolaan Wilayah Pesisir dan Laut|2
    CM234975|Penginderaan Jauh Gelombang Mikro|3
    CM234973|Penginderaan Jauh Terapan|3
    CM234956|Penilaian Tanah dan Properti|2
    CM234961|Satelit Altimetri|2
    CM234998|SIG Terapan|3
    CM234995|Sistem Informasi Geografis Berbasis Web|2
    CM234972|Sistem Informasi Perencanaan|3
    CM234952|Sistem Informasi Pertanahan|3
    CM234997|Spasial Data Mining|2
    CM234954|Survei Batas Wilayah|3
    CM234957|Survei Bawah Tanah|2
    CM234985|Survei Rekayasa Laut|2
    CM234992|Tematik Kartografi dan Geovisualisasi|2`);

  const GEOFISIKA = prodi('geofisika', 'Teknik Geofisika', 'https://www.its.ac.id/tgeofisika/id/akademik/program-studi/program-sarjana-teknik-geofisika/',
    '', `
    #1 17
    SM234101|Kalkulus 1|3
    SF234102|Fisika Mekanika|4
    CF234101|Geologi Fisik|3
    CF234102|Perpetaan|2
    CF234103|Pengantar Ilmu Kebumian|2
    CF234104|Komputasi Geofisika|3
    #2 19
    SM234201|Kalkulus 2|3
    SF234202|Fisika Listrik dan Magnet|4
    SK234102|Kimia|3
    CF234205|Petrologi|3
    CF234206|Elektronika Dasar|3
    CF234207|Pemodelan Data Geofisika|3
    #3 22
    CF234308|Geodinamika|2
    CF234309|Geologi Struktur|3
    CF234310|Fisika Batuan|4
    CF234311|Geofisika Matematika|3
    CF234312|Seismologi|2
    CF234313|Eksplorasi Seismik|3
    CF234314|Eksplorasi Gaya Berat dan Magnetik|3
    -|Pilihan semester 3|2
    #4 20
    CF234415|Prinsip Stratigrafi|3
    CF234416|Analisis Data Digital Geofisika|3
    CF234417|Analisis Data Well Log|3
    CF234418|Geoteknik|3
    CF234419|Eksplorasi Geolistrik|3
    CF234420|Eksplorasi Elektromagnetik|3
    -|Pilihan semester 4|2
    #5 20
    -|Pilihan 1|2
    -|Pilihan 2|2
    -|Pilihan 3|2
    -|Pilihan 4|2
    -|Pilihan 5|2
    -|Pilihan 6|2
    -|Pilihan 7|2
    -|Pilihan 8|2
    -|Pilihan 9|2
    -|Pilihan 10|2
    #!5 Semua matkul semester ini pilihan atau MBKM.
    #6 21
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    -|Pengayaan|2
    CF234621|Mitigasi Bencana Geologi|3
    -|Pilihan atau MBKM (gabungan 10 SKS)|10
    #7 21
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234914|Bahasa Inggris|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    CF234722|Seminar|2
    CF234723|Kuliah Lapangan Terpadu 2|4
    -|Pilihan atau MBKM (gabungan 6 SKS)|6
    #8 6
    CF234824|Tugas Akhir|4
    -|Pilihan atau MBKM|2
    #P
    CF234325|Kapita Selekta 1|2
    CF234426|Elektronika Digital|2
    CF234427|Mekanika Batuan|2
    CF234428|Geologi Minyak dan Gas Bumi|2
    CF234429|Petromagnetik|2
    CF234443|Termodinamika|2
    CF234444|Geostatistika|2
    CF234445|Sistem Informasi Geografis|2
    CF234530|Interpretasi Data Seismik|2
    CF234531|Eksplorasi Seismik Pasif|2
    CF234532|Instrumentasi Geofisika|2
    CF234533|Rekayasa Kegempaan|2
    CF234534|Geofisika Kelautan|2
    CF234535|Wawasan Geofisika Global|2
    CF234536|Kerja Praktik|2
    CF234546|Vulkanologi|2
    CF234547|Manajemen Eksplorasi|2
    CF234548|Kapita Selekta 2|2
    CF234549|Eksplorasi Mineral dan Batubara|2
    CF234550|Geowisata|2
    CF234637|Akuisisi dan Pengolahan Data Seismik|2
    CF234638|Geofisika Reservoir|2
    CF234639|Eksplorasi Elektromagnetik Pasif|2
    CF234651|Hidrogeologi|2
    CF234652|Kuliah Lapangan Terpadu 1|2
    CF234740|Eksplorasi Geotermal|2
    CF234741|Geotomografi|2
    CF234753|Eksplorasi Air Tanah|2
    CF234754|Geofisika Bencana|2
    CF234755|Geofisika Arkeologi|2
    CF234756|Geofisika Pertanian|2
    CF234757|Magang|9`);

  const PERTAMBANGAN = prodi('pertambangan', 'Teknik Pertambangan', 'https://www.its.ac.id/tgeomatika/en/academics/study-program/curriculum-pertambangan/', '', `
    #1 19
    SM234101|Kalkulus 1|3
    SF234102|Fisika Mekanika|4
    SK234101|Kimia 1|4
    CT234101|Geologi Fisik|3
    CT234102|Pemrograman Komputer|3
    CT234103|Pengantar Teknik Pertambangan|2
    #2 17
    SM234201|Kalkulus 2|3
    SF234203|Fisika Listrik dan Magnet|3
    CT234204|Kimia 2|3
    CT234205|Gambar Teknik|3
    CT234206|Metode Numerik Dasar|2
    CT234207|Statistika Dasar|3
    #3 20
    CT234308|Geologi Struktur|3
    CT234309|Genesa Cebakan Mineral dan Batubara|3
    CT234310|Kristal, Mineral dan Batuan|3
    CT234311|Mekanika Batuan|3
    CT234312|Mekanika Fluida|3
    CT234313|Mekanika Teknik|3
    CT234314|Literasi Data dan Kecerdasan Buatan|2
    #4 21
    CT234415|Hidrologi dan Hidrogeologi Tambang|2
    CT234416|Tambang Terbuka|3
    CT234417|Tambang Bawah Tanah|3
    CT234418|Geoteknik dan Kestabilan Bawah Tanah|3
    CT234419|K3 dan Ketenagakerjaan|2
    CT234420|Pemetaan dan Teknik Eksplorasi Tambang|3
    CT234421|Karakterisasi Bahan Tambang|3
    CT234422|Kebijakan Pertambangan|2
    #5 20
    CT234523|Geostatistika dan Pembelajaran Mesin pada Pertambangan|3
    CT234524|Manajemen Tambang|2
    CT234525|Pemodelan Cadangan Tambang|3
    CT234526|Pengelolaan Limbah Tambang|3
    CT234527|Pertambangan Berkelanjutan|3
    CT234528|Teknik Pengeboran dan Peledakan|3
    CT234529|Ventilasi Tambang|3
    #6 21
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    CT234630|Analisis Investasi Tambang|2
    CT234631|Endapan Mineral Kritis dan Strategis|2
    CT234632|Pengolahan Bahan Tambang|3
    CT234633|Perencanaan Tambang Terbuka|4
    CT234634|Penutupan Tambang|3
    #7 20
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG23490X|Agama|2
    UG234911|Pancasila|2
    CT234735|Perencanaan Tambang Bawah Tanah|4
    CT234736|Kerja Praktik|3
    -|Pengayaan|3
    -|Pilihan 1|2
    #8 6
    CT234846|Tugas Akhir|4
    -|Pilihan 2|2`);

  const MESIN = prodi('mesin', 'Teknik Mesin', 'https://www.its.ac.id/tmesin/akademik/program-studi/program-studi-s1/mata-kuliah-s1/', '', `
    #1 17
    SF234102|Fisika Mekanika|4
    TM234102|Fisika Statika|2
    SM234101|Kalkulus 1|3
    SK234102|Kimia|3
    TM234103|Menggambar Mesin|3
    TM234101|Pengantar Teknik Mesin|2
    #2 19
    TM234201|Algoritma Dasar|2
    SF234202|Fisika Listrik dan Magnet|4
    SM234201|Kalkulus 2|3
    TM234202|Kinematika dan Dinamika Teknik|3
    TM234203|Mekanika Kekuatan Material|4
    TM234204|Metalurgi I|3
    #3 20
    TM234302|Dinamika Permesinan|3
    TM234307|Elemen Mesin I|3
    TM234304|Instrumentasi, Pengukuran dan Metrologi|4
    TM234301|Matematika Rekayasa|3
    TM234303|Mekanika Fluida Dasar I|2
    TM234305|Metalurgi II|3
    TM234306|Termodinamika I|2
    #4 20
    TM234403|Elemen Mesin II|3
    TM234402|Mekanika Fluida Dasar II|3
    TM234401|Proses Manufaktur I|3
    TM234406|Sistem Dinamik dan Pengendalian|4
    TM234404|Statistik dan Perencanaan Eksperimen|4
    TM234405|Termodinamika II|3
    #5 21
    TM234501|Analisa Numerik|3
    TM234503|Capstone I|2
    TM234507|Mekanika Getaran|3
    TM234502|Mekatronika|3
    TM234505|Mesin Konversi Energi|3
    TM234504|Perpindahan Panas|4
    TM234506|Proses Manufaktur II|3
    #6 21
    UG234914|Bahasa Inggris|2
    TM234602|Capstone II|3
    UG234915|Kewirausahaan Berbasis Teknologi|2
    TM234601|Manajemen Operasional|3
    UG234911|Pancasila|2
    -|Pilihan 1|3
    -|Pilihan 2|3
    -|Pengayaan|3
    #7 20
    UG23490X|Agama|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    TM234702|Proposal Tugas Akhir|2
    TM234701|Teknik dan Manajemen Perawatan|3
    -|Pilihan 3|3
    -|Pilihan 4|3
    #8 6
    TM234801|Kerja Praktek|2
    TM234802|Tugas Akhir|4`);

  const RKP = prodi('rkp', 'Rekayasa Keselamatan Proses (RKP)', 'https://www.its.ac.id/tmesin/akademik/program-studi/program-studi-rkp/', '', `
    #1 18
    SM234101|Kalkulus 1|3
    TS234101|Probabilitas|2
    SF234102|Fisika Mekanika|4
    TS234102|Menggambar Teknik|3
    TS234103|Pengantar Rekayasa Keselamatan Proses|3
    SK234102|Kimia|3
    #2 18
    SM234201|Kalkulus 2|3
    TS234204|Statistika|3
    TS234205|Dasar Rekayasa Mesin|3
    TS234206|Anatomi dan Fisiologi|3
    SF234202|Fisika Listrik dan Magnet|4
    SB234101|Biologi|2
    #3 21
    TS234307|Aljabar Linear|3
    TS234308|Rekayasa Keandalan Sistem|3
    TS234309|Dasar Keselamatan Konstruksi|3
    TS234310|Dasar-dasar Proses|3
    TS234311|Karakterisasi Material|3
    TS234312|Pengendalian Bahan Kimia|3
    TS234313|Ergonomi/Rekayasa Faktor Manusia|3
    #4 21
    TS234414|Rekayasa Proteksi dan Keselamatan|3
    TS234415|Pencegahan Kelalaian Manusia|3
    TS234416|Termofluida|3
    TS234417|Rekayasa Perancangan Proses|3
    TS234418|Kekuatan Material|3
    TS234419|Bahan Bakar dan Pembakaran|3
    TS234420|Perancangan Instalasi Kelistrikan|3
    #5 20
    TS234521|Sistem Pengendalian Keselamatan Cerdas|3
    TS234522|Manajemen Risiko|3
    TS234523|Rekayasa Lingkungan dan Keberlanjutan|3
    TS234524|Analisa Kegagalan Material dan Struktur|3
    TS234525|Metodologi Pemecahan Masalah Keselamatan|2
    -|Pilihan 1|3
    -|Pilihan 2|3
    #6 19
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    TS234626|Manajemen Kebencanaan|3
    TS234627|Investigasi dan Pembelajaran Kecelakaan|3
    TS234628|Manajemen Keselamatan Proses|3
    -|Pilihan 3|3
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    #7 19
    UG234915|Kewirausahaan Berbasis Teknologi|2
    -|Pengayaan|3
    TS234729|Sistem Manajemen K3|3
    TS234730|Perancangan Sistem Keselamatan|3
    UG23490X|Agama|2
    TS234731|Kerja Praktik|2
    UG234911|Pancasila|2
    UG234914|Bahasa Inggris|2
    #8 8
    TS234832|Tugas Akhir|5
    -|Pilihan 4|3`);

  const KIMIA = prodi('tkimia', 'Teknik Kimia', 'https://www.its.ac.id/tkimia/kurikulum-2023-2028/', '', `
    #1 18
    SM234101|Kalkulus 1|3
    SF234101|Fisika 1|5
    SK234102|Kimia|3
    TK234101|Pengenalan Teknik Kimia|3
    TK234102|Kimia Analisa|4
    #2 18
    SM234201|Kalkulus 2|3
    SF234203|Fisika Listrik dan Magnet|3
    TK234201|Pengantar Industri Kimia|2
    TK234202|Kimia Organik|4
    TK234203|Kimia Fisika|4
    TK234204|Statistika|2
    #3 20
    TK234301|Termodinamika Teknik Kimia 1|3
    TK234302|Mikrobiologi Industri|3
    TK234303|Azas Teknik Kimia 1|3
    TK234304|Bahan Konstruksi|2
    TK234305|Transfer Momentum|3
    TK234306|Matematika Teknik Kimia|4
    TK234307|Sistem Utilitas Pabrik Kimia|2
    #4 20
    TK234401|Operasi Teknik Kimia 1|4
    TK234402|Termodinamika Teknik Kimia 2|3
    TK234403|Transfer Massa dan Panas|4
    TK234404|Azas Teknik Kimia 2|3
    TK234405|Teknik Reaksi Kimia 1|3
    TK234406|Komputasi Numerik Teknik Kimia|3
    #5 21
    TK234501|Desain Alat Industri Kimia|4
    TK234502|Operasi Teknik Kimia 2|4
    TK234503|Operasi Teknik Kimia 3|4
    TK234504|Keselamatan Pabrik Kimia|3
    TK234505|Pengolahan Limbah Industri|3
    TK234506|Teknik Reaksi Kimia 2|3
    #6 21
    UG234914|Bahasa Inggris|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    TK234601|Pengendalian Proses|4
    TK234602|Ekonomi Teknik|2
    -|Pilihan 1|3
    -|Pengayaan|3
    #7 21
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG23490X|Agama|2
    UG234911|Pancasila|2
    TK234701|Kerja Praktik|2
    TK234702|Desain Pabrik Kimia|3
    TK234703|Sintesa dan Simulasi Proses|3
    TK234704|Tugas Penelitian|4
    -|Pilihan 2|3
    #8 5
    TK234801|Tugas Desain Pabrik Kimia|5
    #P
    TK234705|Teknologi Pemisahan|3
    TK234706|Pengelolaan Limbah Padat, Limbah Industri dan B3|3
    TK234709|Teknologi Polimer|3
    TK234711|Teknologi Pengolahan Gas Alam dan Aplikasi Software Hysys|3`);

  const PANGAN = prodi('pangan', 'Teknik Pangan', 'https://handbook.its.ac.id/prodi/EBCF4F4C-C5FB-4332-B299-125C8C64EC07', '', `
    #1 18
    SF234101|Fisika 1|5
    SM234101|Kalkulus 1|3
    SK234102|Kimia|3
    TP234101|Pengantar Teknik dan Industri Pangan|2
    TP234102|Kimia Pangan|2
    TP234103|Kimia Analisa|3
    #2 18
    SB234101|Biologi|2
    SM234201|Kalkulus 2|3
    TP234201|Kimia Koloid dan Hidrokoloid|2
    TP234202|Analisa Data|2
    TP234203|Mutu Pangan|2
    TP234204|Fisika Pangan|3
    TP234205|Kimia Organik Pangan|4
    #3 21
    TP234301|Mikrobiologi Pangan|3
    TP234302|Sifat-sifat Fungsional Komponen Pangan|3
    TP234303|Termodinamika Proses Pangan|3
    TP234304|Neraca Massa dan Energi|4
    TP234305|Matematika Teknik Proses|3
    TP234306|Fenomena Perpindahan Proses Pangan|3
    TP234307|Teknik Ekstraksi Bahan Pangan|2
    #4 21
    TP234401|Satuan Operasi Teknik Pangan I|4
    TP234402|Keselamatan Kerja dan Lingkungan|3
    TP234403|Keamanan Pangan|3
    TP234404|Komputasi Proses Pangan|3
    TP234405|Pengemasan Pangan|2
    TP234406|Kinetika Reaksi Proses Pangan|4
    TP234407|Sistem Utilitas Pabrik Pangan|2
    #5 20
    TP234501|Satuan Operasi Teknik Pangan II|4
    TP234502|Perancangan Proses Pangan|3
    TP234503|Pengendalian Proses Pangan|3
    TP234504|Biokimia Pangan|3
    TP234505|Desain Alat Industri Pangan|3
    TP234506|Desain Pabrik Pangan dan Ekonomi|4
    #6 20
    TP234601|Metodologi Penelitian|2
    TP234602|Pengembangan Produk Pangan|3
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234912|Bahasa Indonesia|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    -|Pilihan 1|3
    -|Pilihan 2|3
    #7 20
    TP234701|Manajemen Industri Pangan|2
    TP234702|Tugas Penelitian|4
    TP234703|Kerja Praktek|2
    UG234913|Kewarganegaraan|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    -|Pilihan 3|3
    -|Pilihan 4|3
    #8 6
    TP234801|Tugas Desain Pabrik Pangan|6
    #P
    TP234603|Kimia dan Teknologi Aditif Pangan|3
    TP234604|Alat-alat Industri Pangan|3
    TP234605|Diversifikasi Bisnis Pangan|3
    TP234606|Gizi dan Pangan|3
    TP234607|Pangan Halal dan Analisanya|3
    TP234608|Ketahanan Pangan|3
    TP234704|Teknologi Lipida|3
    TP234705|Teknologi Superkritis dan Pemisahan Lanjut|3
    TP234706|Teknologi Enzim|3
    TP234707|Teknologi Minyak Atsiri|3
    TP234708|Teknologi Perisa|3
    TP234709|Aplikasi Industri Protein Nabati|3`);

  const FISIKA = prodi('tfisika', 'Teknik Fisika', 'https://www.its.ac.id/tfisika/id/akademik2/program-studi/program-sarjana/', '', `
    #1 17
    SM234101|Kalkulus 1|3
    SF234102|Fisika Mekanika|4
    SK234102|Kimia|3
    TF234101|Pengantar Teknik Fisika|2
    TF234102|Pemrograman Komputer|2
    TF234103|Fenomena Gelombang|3
    #2 19
    SM234201|Kalkulus 2|3
    SF234202|Fisika Listrik dan Magnet|4
    TF234201|Termodinamika|3
    TF234202|Elektromagnetika|2
    TF234203|Metode Numerik|2
    TF234204|Statistik dan Stokastik|3
    TF234205|Menggambar Teknik|2
    #3 21
    TF234301|Matematika Rekayasa|3
    TF234302|Rangkaian Listrik dan Elektronika|3
    TF234303|Optika|2
    TF234304|Fisika Kuantum|3
    TF234305|Mekanika Fluida|3
    TF234306|Akustik|2
    TF234307|Aplikasi Pengkondisian Sinyal|2
    TF234308|Teknik Keandalan|3
    #4 21
    TF234401|Teknik Optik|3
    TF234402|Sistem Logika dan Digital|2
    TF234403|Getaran|2
    TF234404|Dinamika Sistem|3
    TF234405|Perpindahan Panas dan Massa|3
    TF234406|Fisika Bahan|3
    TF234407|Sistem Pengukuran dan Kalibrasi|3
    TF234408|Aplikasi Pengukuran|2
    #5 20
    TF234501|Pemrosesan Sinyal dan Optimisasi|3
    TF234502|Sistem Fotonik|3
    TF234503|Sistem Pengendalian Otomatik|3
    TF234504|Rekayasa Bahan|3
    TF234505|Rekayasa Kenyamanan Termal|3
    TF234506|Fisika Bangunan|3
    TF234507|Aplikasi Pengendalian - Smart Building|2
    #6 20
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    UG234912|Bahasa Indonesia|2
    TF234601|Rekayasa Konversi dan Konservasi Energi|3
    TF234603|Material Cerdas|2
    TF234604|Sistem Instrumentasi|3
    TF234605|Aplikasi Smart Instrument|2
    -|Pengayaan|3
    #7 20
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    TF234701|Proyek Rekayasa Interdisiplin|3
    TF234702|Metodologi Penelitian dan Proposal Tugas Akhir|3
    TF234703|Kerja Praktek|2
    -|Pilihan 1|2
    -|Pilihan 2|2
    #8 6
    TF234801|Tugas Akhir|4
    -|Pilihan 3|2
    #P
    TF234710|Sistem Pengendalian Modern|2
    TF234711|Pengendalian Proses|2
    TF234712|Sistem Logika Fuzzy|2
    TF234713|Proteksi dan Pengamanan|2
    TF234714|Instrumentasi dan Elektrik Industri|2
    TF234720|Kontrol Vibrasi|2
    TF234721|Bising Lingkungan|2
    TF234722|Sistem Audio|2
    TF234730|Ekonomi Energi|2
    TF234731|Rekayasa Hidrodinamika|2
    TF234732|Manajemen Energi|2
    TF234733|Kapita Selekta Energi|2
    TF234740|Teknik Karakterisasi Material|2
    TF234741|Material Energi|2
    TF234742|Teknik Pengendalian Korosi|2
    TF234743|Komputasi Material|2
    TF234750|Fotonika Biomedis|2
    TF234751|Holografi Digital|2
    TF234752|Sistem Komunikasi Serat Optik|2
    TF234811|Jaringan Syaraf Tiruan|2
    TF234812|Pengendalian Plant Wide|2
    TF234813|Manajemen Resiko|2
    TF234814|Instrumentasi Medis|2
    TF234815|Kapita Selekta Instrumentasi dan Kontrol|2
    TF234816|Identifikasi dan Estimasi|2
    TF234820|Auditory Neuroscience|2
    TF234821|Predictive Maintenance|2
    TF234822|Komputasi Vibrasi|2
    TF234823|Akustik Bawah Air|2
    TF234830|Aerodinamika|2
    TF234831|Energi Baru dan Terbarukan|2
    TF234832|Komputasi Dinamika Fluida|2
    TF234833|Mesin-mesin Fluida|2
    TF234840|Kapita Selekta Bahan|2
    TF234841|Teknologi Sensor|2
    TF234842|Teknologi Material Nano|2
    TF234843|Seleksi dan Desain Material|2
    TF234850|Laser di Industri|2
    TF234851|Instrumen Optik|2
    TF234852|Spektroskopi Optik|2
    TF234853|Image Processing|2`);

  const INDUSTRI = prodi('industri', 'Teknik Sistem dan Industri', 'https://www.its.ac.id/tindustri/program-studi/program-sarjana-s-t/', '', `
    #1 17
    SF234102|Fisika Mekanika|4
    SM234101|Kalkulus 1|3
    SK234102|Kimia|3
    TI234102|Menggambar Teknik|2
    TI234101|Pengantar Teknik Sistem dan Industri|2
    TI234103|Statistika 1|3
    #2 19
    SB234101|Biologi|2
    TI234204|Ergonomi Industri|3
    SF234203|Fisika Listrik dan Magnet|3
    SM234201|Kalkulus 2|3
    TI234207|Pengantar Ilmu Ekonomi|2
    TI234206|Proses Manufaktur|3
    TI234205|Statistika 2|3
    #3 21
    TI234311|Algoritma dan Pemrograman Komputer|2
    TI234308|Aljabar Linier|2
    TI234314|Analisis dan Estimasi Biaya|3
    TI234315|Keselamatan dan Kesehatan Kerja|2
    TI234312|Penelitian Operasional 1|3
    TI234313|Sistem Manufaktur|3
    TI234309|Statistika 3|3
    TI234310|Teknik Tata Cara dan Pengukuran Kerja|3
    #4 20
    TI234419|Ekonomi Teknik|3
    TI234422|Pemeliharaan dan Teknik Keandalan|2
    TI234416|Penelitian Operasional 2|3
    TI234421|Pengendalian dan Penjaminan Kualitas|3
    TI234417|Perancangan dan Pengembangan Produk|3
    TI234420|Perancangan Sistem Informasi Bisnis|3
    TI234418|Perencanaan Produksi dan Pengendalian Persediaan|3
    #5 20
    TI234527|Simulasi Sistem Industri|3
    TI234523|Sistem Logistik|3
    TI234524|Otomasi Industri|3
    TI234525|Manajemen Proyek|2
    TI234526|Perencanaan Fasilitas|3
    -|Pilihan 1|3
    -|Pilihan 2|3
    #6 20
    TI234628|Analitika Data|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    UG234912|Bahasa Indonesia|2
    TI234631|Kerja Praktek|2
    UG234913|Kewarganegaraan|2
    TI234629|Pemodelan Sistem|3
    TI234630|Manajemen Rantai Pasok|3
    -|Pilihan 3|3
    #7 21
    UG23490X|Agama|2
    UG234914|Bahasa Inggris|2
    UG234911|Pancasila|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    TI234732|Manajemen Organisasi dan Sumber Daya Manusia|3
    TI234733|Sistem Industri Berkelanjutan|2
    TI234734|Perancangan Industri|3
    -|Pilihan 4|3
    -|Pengayaan|2
    #8 6
    TI234835|Tugas Akhir|6`);

  /* ---------- FTEIC ---------- */
  const ELEKTRO = prodi('elektro', 'Teknik Elektro', 'https://www.its.ac.id/telektro/en/academics/bachelor-degree/curriculum/undergraduate-curriculum-2023/', '', `
    #1 19
    SM234101|Kalkulus 1|3
    SF234101|Fisika 1|5
    EE234101|Pengantar Teknologi Elektro|2
    EE234102|Aljabar Linier dan Variabel Kompleks|3
    EE234103|Rangkaian Listrik 1|3
    EC234101|Dasar Pemrograman|3
    #2 17
    SM234201|Kalkulus 2|3
    SF234201|Fisika 2|5
    SK234102|Kimia|3
    EE234201|Persamaan Diferensial|3
    EE234202|Rangkaian Listrik 2|3
    #3 21
    EE234301|Matematika Diskrit|3
    EE234302|Probabilitas dan Statistik|2
    EE234303|Elektromagnetika|3
    EE234304|Pengukuran Besaran Listrik|2
    EE234305|Sinyal dan Sistem|3
    EE234306|Rangkaian Elektronika|3
    EE234307|Sistem Digital|2
    EE234308|Lab. Teknik Elektro 1|3
    #4 21
    EE234401|Metode Numerik|2
    EE234402|Dasar Sistem dan Jaringan Telekomunikasi|2
    EE234403|Proses Stokastik|2
    EE234404|Dasar Sistem Tenaga Listrik|3
    EE234405|Dasar Sistem Kontrol|3
    EE234406|Rangkaian Analog|3
    EE234407|Sistem Mikroprosesor dan Mikrokontroler|3
    EE234408|Lab. Teknik Elektro 2|3
    #5 20
    EE234501|Pengolahan Sinyal Digital|2
    EE234502|Elektronika Daya|3
    EE234503|Instrumentasi Sistem Kontrol|3
    EE234504|Teknologi IoT|2
    #@ Teknik Sistem Tenaga
    EE234511|Analisis Sistem Tenaga|4
    EE234512|Mesin Listrik|3
    EE234513|Teknik Tegangan Tinggi|3
    #@ Teknik Sistem Kontrol
    EE234531|Analisis dan Desain Sistem Kontrol|3
    EE234532|Otomasi Sistem|2
    EE234533|Sistem Kontrol Digital|2
    EE234534|Teknik Optimisasi|3
    #@ Elektronika
    EE234551|Dasar Sistem Elektronika Cerdas|2
    EE234552|Elektronika Industri dan Robotika|3
    EE234553|Perancangan Komponen Terprogram|2
    EE234554|Perancangan Sistem Elektronika Analog|3
    #@ Telekomunikasi 21
    EL234504|Antena dan Propagasi Radio|4
    EL234403|Elektronika Telekomunikasi|3
    EL234402|Sistem Komunikasi|4
    #6 20
    UG23490X|Agama|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    UG234913|Kewarganegaraan|2
    -|Pengayaan|3
    EE234601|Kerja Praktik|2
    EE234602|Capstone Design|4
    #@ Teknik Sistem Tenaga
    EE234611|Lab. Sistem Tenaga|2
    EE234612|Pembangkitan Tenaga Listrik|2
    #@ Teknik Sistem Kontrol
    EE234631|Lab. Kontrol Digital dan Otomasi|2
    EE234632|Komputasi Sistem Linier|2
    #@ Elektronika
    EE234651|Divais Semikonduktor dan Rangkaian Terintegrasi|4
    #@ Telekomunikasi
    EL234506|Etika Profesi, Standar, dan Regulasi Telekomunikasi|2
    EL234601|Manajemen Proyek Telekomunikasi|2
    #7 20
    UG234911|Pancasila|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG234912|Bahasa Indonesia|2
    EE234799|Pra Tugas Akhir|2
    #@ Teknik Sistem Tenaga
    EE234711|Transmisi dan Distribusi|4
    -|Pilihan 1|3
    -|Pilihan 2|3
    #@ Teknik Sistem Kontrol
    EE234731|Kontrol dan Pengolahan Sinyal Optimal|4
    -|Pilihan 1|2
    -|Pilihan 2|2
    -|Pilihan 3|2
    #@ Elektronika
    EE234751|Sistem Elektronika Tertanam|4
    -|Pilihan 1|2
    -|Pilihan 2|2
    -|Pilihan 3|2
    #@ Telekomunikasi 19
    EE234771|Lab. Telekomunikasi|3
    EL234501|Rekayasa Internet|3
    EL234406|Jaringan Komunikasi Nirkabel|3
    #8 6
    EE234899|Tugas Akhir|6
    #P
    EE234712|Desain Sistem Kelistrikan Industri|3
    EE234713|Dinamika dan Stabilitas Sistem Tenaga Listrik|3
    EE234714|Energi Baru dan Terbarukan|3
    EE234715|Fenomena Transien Tegangan Tinggi|3
    EE234716|Instalasi Tenaga Listrik|3
    EE234717|Kecerdasan Artifisial dalam Sistem Tenaga Listrik|3
    EE234718|Kualitas Daya Listrik|3
    EE234719|Manajemen Proyek dan Keselamatan Kerja|3
    EE234720|Pengoperasian Sistem Tenaga Listrik|3
    EE234721|Pemeliharaan Peralatan Listrik|3
    EE234722|Pengendalian Modern SKBB|3
    EE234723|Pengaman Sistem Tenaga Listrik|3
    EE234724|Pengemudian Motor Listrik|3
    EE234725|Peralatan Tegangan Tinggi|3
    EE234726|Perencanaan Sistem Tenaga Listrik|3
    EE234733|Analisis Jaringan|2
    EE234734|Kontrol Penggerak Elektrik|2
    EE234735|Robotika|2
    EE234736|Sistem Kontrol Adaptif|2
    EE234737|Sistem Kontrol Cerdas|2
    EE234738|Sistem Kontrol Tertanam|2
    EE234739|Sistem Kontrol Proses|2
    EE234740|Sistem Multi Agen|2
    EE234741|Sistem Otonom|2
    EE234742|Teknik Keandalan Sistem|2
    EE234752|Divais Optoelektronika|2
    EE234753|Penginderaan Visual Elektronika|2
    EE234754|Sistem Kontrol Elektronika|2
    EE234755|Sistem Robot Otonom|2
    EE234992|Topik Khusus|3`);

  const BIOMEDIK = prodi('biomedik', 'Teknik Biomedik', 'https://www.its.ac.id/tbiomedik/id/akademik/kurikulum/', '', `
    #1 18
    EB234101|Anatomi dan Fisiologi|3
    EE234101|Pengantar Teknologi Elektro dan Informatika Cerdas|2
    EC234101|Dasar Pemrograman|3
    SM234101|Kalkulus 1|3
    SF234101|Fisika 1|5
    EB234102|Probabilitas dan Statistika|2
    #2 18
    EB234203|Rangkaian Listrik|2
    SM234201|Kalkulus 2|3
    SF234203|Fisika Listrik dan Magnet|3
    SK234102|Kimia|3
    EB234201|Dasar Sistem Komunikasi dan Laboratorium|3
    EB234202|Teknik Digital dan Laboratorium|4
    #3 20
    EB234301|Dasar Bioelektrokimia|3
    EB234302|Elektronika Dasar dan Laboratorium|4
    EB234303|Matematika Teknik|3
    EB234304|Dasar Pengolahan Sinyal|4
    EB234305|Rangkaian Listrik Lanjut dan Laboratorium|3
    EB234306|Metode Numerik|3
    #4 21
    EB234401|Dasar Mikroprosesor dan Mikrokontroler|3
    EB234402|Dasar Sistem Pengaturan dan Laboratorium|4
    EB234403|Dasar Biomekanika|3
    EB234404|Pengolahan Sinyal Biomedika dan Laboratorium|3
    EB234405|Biomaterial|3
    EB234406|Sistem Instrumentasi Biomedika dan Laboratorium|5
    #5 21
    EB234501|Sistem Mikroelektronika Biomedika|3
    EB234502|Pencitraan Biomedika|3
    EB234503|Human-Machine Interaction|3
    EB234504|Dasar Sistem Cerdas|3
    EB234505|Teknik Biomagnetika|3
    EB234506|Biomodeling|3
    -|Pilihan 1|3
    #6 21
    EB234601|Teknik Klinika|2
    EB234602|Kelistrikan Biomedika|2
    EB234603|Project Design|4
    EB234604|Kerja Praktik|2
    -|Pilihan 2|3
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG234912|Bahasa Indonesia|2
    UG234911|Pancasila|2
    #7 21
    EB234701|Biocybernetics|3
    EB234702|Analisis Sinyal Nonstasioner|3
    EB234703|Pra Tugas Akhir|2
    -|Pilihan 3|3
    -|Pengayaan|3
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    #8 4
    EB234801|Tugas Akhir|4
    #P
    EB234901|Rancangan Sistem Instrumentasi Biomedika Cerdas|3
    EB234902|Sistem Telemedicine|3
    EB234903|Sistem Diagnosis Berbasis Decision Support System|3
    EB234904|Assistive and Welfare Technologies|3
    EB234905|Robotika Medika|3
    EB234906|Teknik Rehabilitasi|3
    EB234907|Pencitraan Ultrasonik|3
    EB234908|Pengolahan Citra Medika|3
    EB234909|Multimodal Biomedical Data Analysis|3
    EB234910|Manajemen Informasi Medika|3
    EB234911|Database Medika dan Optimasi|3
    EB234912|Komputasi Genomik|3`);

  const KOMPUTER = prodi('komputer', 'Teknik Komputer', 'https://www.its.ac.id/komputer/id/akademik/kurikulum/', '', `
    #1 17
    SM234101|Kalkulus 1|3
    SF234103|Fisika Mekanika|3
    EE234101|Pengantar Teknologi Elektro dan Informatika Cerdas|2
    EC234101|Dasar Pemrograman|3
    EC234102|Aljabar Linear|3
    EC234103|Probabilitas dan Statistik|3
    #2 19
    SM234201|Kalkulus 2|3
    SF234202|Fisika Listrik dan Magnet|4
    EC234201|Pemrograman Lanjut|3
    EC234202|Metode Numerik|2
    EC234203|Matematika Diskrit|3
    EC234204|Desain dan Rekayasa Sistem|2
    EC234205|Rangkaian Listrik|2
    #3 20
    EC234301|Rangkaian Digital|3
    EC234302|Persamaan Diferensial dan Deret|4
    EC234303|Struktur Data dan Analisa Algoritma|3
    EC234304|Pengolahan Sinyal Digital|3
    EC234305|Kalkulus Peubah Banyak|4
    EC234306|Rangkaian Elektronika|3
    #4 20
    EC234401|Sistem Manajemen Basis Data|3
    EC234402|Arsitektur dan Organisasi Sistem Komputer|3
    EC234403|Jaringan Komputer|3
    EC234404|Kompetensi Teknologi Elektro|2
    EC234405|Sistem Operasi|3
    EC234406|Sistem Mikroprosesor dan Mikrokontroler|3
    EC234407|Pengantar Robotika|3
    #5 21
    EC234501|Pembelajaran Mesin|3
    EC234502|Sekuriti Sistem Komputer|3
    EC234503|Pengolahan Citra dan Video|3
    EC234504|Sistem Tertanam|3
    EC234505|Desain dan Aplikasi Internet of Things|3
    #@ Multimedia
    EC234522|Teknologi Cloud dan Edge|3
    EC234523|Layanan dan Aplikasi Internet|3
    #@ Internet of Things
    EC234531|Jaringan Komputer Lanjut|3
    EC234532|Pemrograman Mobile|3
    #@ Robotika
    EC234541|Sistem Konkurens Waktu Nyata|3
    EC234542|Mobile Robot|3
    #6 20
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    EC234601|Proyek Telematika|4
    EC234602|Kompetensi Teknik Komputer I|2
    -|Pilihan 1|3
    #7 21
    UG234911|Pancasila|2
    UG234912|Bahasa Indonesia|2
    UG234917|Kuliah Kerja Nyata Tematik|3
    EC234701|Penulisan Ilmiah|2
    EC234702|Magang|4
    EC234703|Kompetensi Teknik Komputer II|2
    -|Pilihan 2|3
    -|Pilihan 3|3
    #8 6
    EC234801|Tugas Akhir|6
    #P
    EC234621|Kecerdasan Bisnis|3
    EC234622|Deep Learning untuk Multimedia|3
    EC234623|Interaksi Komputer Manusia|3
    EC234624|Teknologi Bahasa|3
    EC234625|Desain Pemrograman Game|3
    EC234631|Visi Komputer|3
    EC234632|Pemrograman Sistem dan Jaringan|3
    EC234641|Persepsi Robot|3
    EC234642|Interaksi Manusia-Robot|3
    EC234721|Komputasi Ubiquitous|3
    EC234722|Multimedia Cerdas untuk Game|3
    EC234723|Pengolahan Sinyal Biomedis|3
    EC234724|Pembelajaran Mesin dalam Informatika Kesehatan|3
    EC234731|Jaringan Sensor Nirkabel|3
    EC234732|Kecerdasan Web dan Big Data|3
    EC234733|Komputasi Edge|3
    EC234741|Robotika Lanjut|3
    EC234742|Robotika Kreatif|3
    EC234743|Capstone Robotika|3
    EC234799|Topik Khusus Teknik Komputer|3`);

  const INFORMATIKA = prodi('informatika', 'Teknik Informatika', 'https://www.its.ac.id/informatika/wp-content/uploads/sites/44/2023/11/Module-Handbook-Bachelor-of-Informatics-Program-ITS.pdf', '', `
    #1 17
    SM234101|Kalkulus 1|3
    EF234101|Dasar Pemrograman|4
    EF234102|Sistem Digital|3
    EF234103|Aljabar Linier|3
    EF234104|Sistem Basis Data|4
    #2 19
    EF234201|Struktur Data|4
    EF234202|Sistem Operasi|4
    EF234203|Organisasi Komputer|3
    EF234204|Komputasi Numerik|3
    SM234201|Kalkulus 2|3
    EE234101|Pengantar Teknologi Elektro dan Informatika Cerdas|2
    #3 21
    EF234301|Pemrograman Web|3
    EF234302|Pemrograman Berorientasi Objek|3
    EF234303|Jaringan Komputer|4
    EF234304|Teori Graf|3
    EF234305|Matematika Diskrit|3
    EK234201|Konsep Kecerdasan Artifisial|3
    EF234307|Konsep Pengembangan Perangkat Lunak|2
    #4 20
    EF234401|Pemrograman Jaringan|3
    EF234402|Probabilitas dan Statistik|3
    EF234403|Otomata|2
    EF234404|Manajemen Basis Data|3
    EF234405|Perancangan dan Analisis Algoritma|3
    EF234406|Pembelajaran Mesin|3
    ER234301|Perancangan Perangkat Lunak|3
    #5 21
    EF234501|Pemrograman Berbasis Kerangka Kerja|3
    EF234502|Keamanan Informasi|3
    EF234503|Pemodelan dan Simulasi|3
    EF234504|Grafika Komputer|3
    EF234505|Rekayasa Sistem Berbasis Pengetahuan|3
    -|Pilihan 1|3
    -|Pilihan 2|3
    #6 21
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    EF234601|Pemrograman Perangkat Bergerak|3
    EF234602|Interaksi Manusia dan Komputer|3
    -|Pilihan bidang keahlian|3
    EF234603|Kerja Praktik|4
    #7 20
    UG234912|Bahasa Indonesia|2
    UG234911|Pancasila|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    EF234701|Etika Profesi|2
    EF234702|Proposal Tugas Akhir|2
    -|Pilihan 3|3
    -|Pilihan 4|3
    -|Pengayaan|3
    #8 5
    EF234801|Tugas Akhir|5
    #P
    EF234506|Teknologi Antar Jaringan|3
    EF234507|Jaringan Nirkabel|3
    EF234508|Sistem Terdistribusi|3
    EF234509|Pemrograman Kompetitif|3
    EF234510|Riset Operasi|3
    EF234511|Teknik Pengembangan Game|3
    EF234513|Sistem Enterprise|3
    EF234514|Tata Kelola Teknologi Informasi|3
    EF234517|Pengolahan Citra dan Visi Komputer|3
    EF234518|Penambangan Data|3
    EF234604|Komputasi Bergerak|3
    EF234605|Komputasi Pervasif dan Jaringan Sensor|3
    EF234606|Keamanan Jaringan|3
    EF234607|Keamanan Aplikasi|3
    EF234610|Simulasi Berbasis Agen|3
    EF234611|Teknik Peramalan|3
    EF234612|Animasi Komputer dan Pemodelan 3D|3
    EF234613|Game Edukasi dan Simulasi|3
    EF234614|Perancangan Pengalaman Pengguna|3
    EF234615|Audit Sistem|3
    EF234616|Basis Data Terdistribusi|3
    EF234617|Sistem Informasi Geografis|3
    EF234618|Game Engine|3
    EF234619|Deep Learning|3
    EF234703|Teknologi IoT|3
    EF234704|Komputasi Awan|3
    EF234705|Forensik Digital|3
    EF234710|Game Cerdas|3
    EF234711|Realitas X|3
    EF234712|Big Data|3
    EF234713|Komputasi Kuantum|3
    EF234722|Magang|6`);

  const SISFOR = prodi('sisfor', 'Sistem Informasi', 'https://www.its.ac.id/si/wp-content/uploads/sites/45/2026/07/Buku-Kurikulum-Prodi-Sarjana-Sistem-Informasi-2023-Final.pdf', '', `
    #1 18
    ES234102|Organisasi dan Fungsional Bisnis|3
    EE234101|Pengantar Teknologi Elektro dan Informatika Cerdas|2
    SM234152|Matematika|2
    ES234103|Logika dan Struktur Diskrit|3
    ES234104|Pengantar Ekonomi dan Bisnis|2
    ES234105|Design Thinking|3
    ES234106|Infrastruktur TI|3
    #2 18
    ES234207|Manajemen Proses Bisnis|4
    ES234208|Sistem Basis Data|4
    ES234209|Probabilistik dan Statistika untuk Teknologi Informasi|4
    ES234210|Rekayasa Kebutuhan Perangkat Lunak|3
    ES234211|Pemrograman Dasar|3
    #3 20
    ES234312|Sistem Enterprise|4
    ES234313|Administrasi Basis Data|3
    ES234314|Riset Operasi|3
    ES234315|Analitika Data dan Diagnostik|3
    ES234316|Manajemen Proyek Tangkas|3
    ES234317|Algoritma dan Struktur Data|4
    #4 21
    ES234418|Desain Pengalaman Pengguna|3
    ES234419|Data Lakehouse|3
    ES234420|Pemrograman Web|3
    ES234421|Etika Teknologi Informasi|2
    ES234422|Pemodelan dan Analitika Prediktif|4
    ES234423|Manajemen Risiko TI|3
    ES234424|Desain dan Manajemen Jaringan Komputer|3
    #5 21
    ES234525|Monitoring dan Evaluasi Organisasi TI|3
    ES234526|Perancangan dan Pengembangan Perangkat Lunak|4
    ES234527|Teknologi Berkembang|3
    ES234528|Manajemen Layanan TI|3
    ES234529|Perencanaan Strategis SI/TI|4
    ES234530|Proteksi Aset Informasi|4
    #6 20
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    ES234632|Pengembangan Sistem dan Operasi|4
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    -|Pilihan 1|3
    -|Pilihan 2|3
    -|Pilihan 3 atau pengayaan|3
    #7 20
    UG234914|Bahasa Inggris|2
    UG234912|Bahasa Indonesia|2
    UG234911|Pancasila|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    ES234631|SI Capstone|4
    ES234733|Pra Tugas Akhir|2
    -|Pilihan 4|3
    -|Pilihan 5|3
    #8 6
    ES234849|Tugas Akhir|6
    #P
    ES234934|Manajemen Rantai Pasok|3
    ES234935|Manajemen Hubungan Pelanggan|3
    ES234936|Sistem Keputusan Berbasis Model|3
    ES234937|Grafik Pengetahuan|3
    ES234938|Pengolahan Bahasa Alami|3
    ES234939|Sistem Data-Intensif|3
    ES234940|Pemodelan dan Analitika Preskriptif|3
    ES234941|Komputasi Lunak|3
    ES234942|Pemodelan Sistem Kognitif|3
    ES234943|Tata Kelola dan Audit TI|3
    ES234944|Manajemen Perubahan Organisasi|3
    ES234945|Manajemen Investasi TI|3
    ES234946|Teknologi Machine Learning|3
    ES234947|Tata Kelola Keamanan Informasi|3`);

  const TI_WAJIB = 'Ini matkul wajibnya. Tambahkan pilihanmu lewat “Tambah matkul”.';
  const TEKINFO = prodi('tekinfo', 'Teknologi Informasi', 'https://www.its.ac.id/it/akademik/program-studi/program-studi-sarjana-s1/', '', `
    #1 19
    ET234103|Algoritma dan Teknik Pemrograman|4
    ET234102|Arsitektur dan Organisasi Komputer|3
    SF234204|Fisika Dasar|3
    ET234104|Hukum dan Etika Teknologi Informasi|2
    SM234101|Kalkulus 1|3
    EE234101|Pengantar Teknologi Elektro dan Informatika Cerdas|2
    ET234101|Statistika dan Probabilitas|2
    #2 17
    ET234202|Arsitektur Enterprise|3
    SM234201|Kalkulus 2|3
    ET234204|Sistem Basis Data|4
    ET234201|Sistem Operasi|4
    ET234203|Struktur Data dan Pemrograman Berorientasi Objek|3
    #3 20
    ET234301|Ethical Hacking dan Uji Keamanan Siber|4
    ET234303|Internet of Things|3
    ET234302|Keamanan Jaringan Komputer|3
    ET234306|Komunikasi Data dan Jaringan Komputer|4
    ET234304|Komunikasi Profesional|2
    ET234305|Pemrograman Web|4
    #4 20
    ET234404|Big Data dan Data Lakehouse|3
    ET234406|Integrasi Sistem|3
    ET234405|Kecerdasan Artifisial dan Machine Learning|4
    ET234401|Manajemen Insiden Keamanan Siber|3
    ET234402|Security Operations Center|3
    ET234403|Teknologi Komputasi Awan|4
    #5 19
    ET234502|Keamanan Web dan Aplikasi|3
    ET234501|Kriptografi|3
    ET234506|Pemrograman Mobile|3
    ET234505|Strategi Optimasi Komputasi Awan|3
    ET234503|Tata Kelola Teknologi Informasi|3
    ET234504|Teknologi Smart City|4
    #6 10
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    ET234601|Interaksi Manusia dan Komputer|3
    ET234703|Manajemen Proyek|3
    #!6 ${TI_WAJIB}
    #7 18
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    UG234912|Bahasa Indonesia|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG234911|Pancasila|2
    ET234701|Kerja Praktik|2
    ET234702|Penulisan Ilmiah|2
    ET234602|Pengembangan Sistem dan Teknologi Informasi (Capstone)|3
    #!7 ${TI_WAJIB}
    #8 6
    ET234801|Tugas Akhir|6
    #!8 ${TI_WAJIB}
    #P
    ET234612|Teknologi Multimedia|3
    ET234614|Operasional Pengembang|3
    ET234615|Desain dan Manajemen Jaringan Komputer|3
    ET234616|Jaringan Nirkabel|3
    ET234617|Rekayasa Perangkat Lunak|3
    UG234917|Kuliah Kerja Nyata Tematik|3
    ET234711|Business Intelligence|3
    ET234712|Forensik Digital|3
    ET234713|Malware dan Cyber Threat Intelligence|3
    ET234714|Manajemen Keamanan Siber|3
    ET234715|Quantum Computing untuk Cybersecurity|3
    ET234716|Privasi/Perlindungan Data dan Ergonomi pada Cybersecurity|3
    ET234717|Audit Keamanan Informasi|3
    ET234718|Skalabilitas dan Reliabilitas Sistem|3
    ET234811|Pengadaan IT|3
    ET234812|Penjaminan Kualitas TI|3
    ET234813|Teknologi Blockchain|3
    ET234814|Sistem Cerdas|3
    ET234815|Otomasi Sistem|3
    ET234816|Keamanan Sistem Cyber-Physical dan Kota Cerdas|3
    ET234821|Magang Bidang Keamanan Siber|2
    ET234822|Magang Bidang Pengembangan Aplikasi|2
    ET234823|Magang Bidang Kreasi Digital|2`);

  const TELKOM = prodi('telkom', 'Teknik Telekomunikasi', 'https://www.its.ac.id/telektro/en/academics/telecommunications-engineering-undergraduate-study-program/telecommunication-curriculum/', '', `
    #1 18
    SM234101|Kalkulus 1|3
    SF234102|Fisika Mekanika|4
    EE234102|Aljabar Linier dan Variabel Kompleks|3
    EE234101|Pengantar Teknologi Elektro|2
    EC234101|Dasar Pemrograman|3
    EL234101|Rangkaian Listrik|3
    #2 18
    SM234201|Kalkulus 2|3
    SF234201|Fisika 2|5
    SK234102|Kimia|3
    EE234301|Matematika Diskrit|3
    EE234307|Sistem Digital|2
    EL234201|Pengantar Teknik Telekomunikasi|2
    #3 21
    EE234201|Persamaan Diferensial|3
    EL234301|Probabilitas dan Statistik|3
    EE234306|Rangkaian Elektronika|3
    EL234302|Sinyal dan Sistem|3
    EL234303|Elektromagnetika|4
    EL234304|Jaringan Komunikasi Data|3
    EL234305|Lab. Teknik Telekomunikasi 1|2
    #4 20
    EL234401|Proses Stokastik|2
    EL234402|Sistem Komunikasi|4
    EL234403|Elektronika Telekomunikasi|3
    EL234404|Pengolahan Sinyal Digital|3
    EL234405|Sistem Tertanam dalam Telekomunikasi|3
    EL234406|Jaringan Komunikasi Nirkabel|3
    EL234407|Lab. Teknik Telekomunikasi 2|2
    #5 21
    EE234504|Teknologi Internet of Things|2
    EL234501|Rekayasa Internet|3
    EL234502|Pengolahan Sinyal Multimedia|3
    EL234503|Sistem Komunikasi Optik dan VLC|3
    EL234504|Antena dan Propagasi Radio|4
    EL234505|Kecerdasan Buatan dan Machine Learning dalam Telekomunikasi|2
    EL234506|Etika Profesi, Standar, dan Regulasi Telekomunikasi|2
    EL234507|Lab. Teknik Telekomunikasi 3|2
    #6 21
    UG23490X|Agama|2
    EL234602|Kerja Praktek|3
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    UG234913|Kewarganegaraan|2
    EL234601|Manajemen Proyek Telekomunikasi|2
    EE234602|Proyek Rekayasa Elektro|4
    EL234603|Lab. Teknik Telekomunikasi 4|2
    -|Pilihan 1|3
    #7 21
    UG234911|Pancasila|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG234912|Bahasa Indonesia|2
    UG234914|Bahasa Inggris|2
    EL234799|Penulisan Ilmiah|2
    -|Pilihan 2|3
    -|Pilihan 3|3
    -|Pilihan 4|3
    -|Pengayaan|2
    #8 4
    EL234899|Tugas Akhir|4
    #P
    EE234991|Internship 1|3
    EE234793|Internship 2|6
    EE234794|Internship 3|9
    EL234701|Pembelajaran Luar Kampus Teknik Telekomunikasi 1|3
    EL234702|Pembelajaran Luar Kampus Teknik Telekomunikasi 2|3
    EL234703|Pembelajaran Luar Kampus Teknik Telekomunikasi 3|3
    EL234704|Kapita Selekta Telekomunikasi|2
    EL234705|Topik Khusus Telekomunikasi|2
    EL234706|Layanan dalam Jaringan|3
    EL234707|Sekuriti dan Kriptografi|3
    EL234708|Sistem Broadcast|3
    EL234709|Rangkaian Gelombang Mikro|3
    EL234710|Rekayasa Sistem Radar|3
    EL234711|Jaringan Satelit, Pengindraan Jauh, dan Navigasi|3
    EL234712|Teknologi Komunikasi Generasi Baru|3
    EL234713|Komputasi Kuantum dan Informasi Kuantum|3
    EL234714|Pengkodean Kanal|2
    EL234715|Sistem Komunikasi Wahana Nirawak|2
    EL234716|Radio Berbasis Perangkat Lunak|2
    EL234717|Jaringan Berbasis Perangkat Lunak|2
    EL234718|Komputasi dalam Jaringan|3`);

  const RPL = prodi('rpl', 'Rekayasa Perangkat Lunak', 'https://www.its.ac.id/informatika/wp-content/uploads/sites/44/2020/04/Dokumen-Kurikulum-RPL-ITS-2023.pdf', '', `
    #1 19
    SM234101|Kalkulus 1|3
    ER234101|Aljabar Linier|3
    ER234102|Pengembangan Perangkat Lunak|3
    ER234103|Dasar Pemrograman|3
    ER234104|Sistem Digital dan Organisasi Komputer|3
    ER234105|Basis Data|4
    #2 17
    EE234101|Pengantar Teknologi Elektro dan Informatika Cerdas|2
    ER234201|Struktur Data|3
    ER234202|Komputasi Numerik|3
    ER234203|Pemrograman Berorientasi Objek|3
    ER234204|Matematika Diskrit|3
    ER234205|Rekayasa Kebutuhan|3
    #3 21
    ER234301|Perancangan Perangkat Lunak|3
    ER234302|Pemrograman Web|3
    ER234303|Konsep Kecerdasan Artifisial|3
    ER234304|Perancangan dan Analisis Algoritma|3
    ER234305|Pemrograman Perangkat Bergerak|3
    ER234306|Teori Graf|3
    ER234307|Sistem Operasi dan Jaringan Komputer|3
    #4 21
    ER234401|Probabilitas dan Statistik|3
    ER234402|Konstruksi Perangkat Lunak|3
    ER234403|Arsitektur Perangkat Lunak|3
    ER234404|Analisis dan Perancangan Sistem Informasi|3
    ER234405|Interaksi Manusia dan Komputer|3
    ER234406|Otomata|3
    ER234407|Pemrograman Berbasis Kerangka Kerja|3
    #5 21
    ER234501|Metode Formal|3
    ER234502|Pengujian Perangkat Lunak|3
    ER234503|Kualitas Perangkat Lunak|3
    ER234504|Manajemen Proyek Perangkat Lunak|3
    ER234505|Evolusi Perangkat Lunak|3
    -|Pilihan 1|3
    -|Pilihan 2|3
    #6 20
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    ER234601|Proyek Perangkat Lunak|4
    ER234602|Kerja Praktek|5
    -|Pilihan 3|3
    #7 17
    ER234702|Proposal Tugas Akhir|2
    UG234912|Bahasa Indonesia|2
    UG234911|Pancasila|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    ER234701|Etika Profesi|2
    -|Pilihan 4|3
    -|Pilihan 5|3
    #8 8
    ER234801|Tugas Akhir|5
    -|Pengayaan|3`);

  const RKA = prodi('rka', 'Rekayasa Kecerdasan Artifisial', 'https://www.its.ac.id/informatika/wp-content/uploads/sites/44/2020/04/Dokumen-Kurikulum-Prodi-RKA-Revisi-1.pdf', '', `
    #1 19
    SM234101|Kalkulus 1|3
    EE234101|Pengantar Teknologi Elektro dan Informatika Cerdas|2
    EA234101|Aljabar Linier|3
    EA234102|Dasar Pemrograman|3
    EA234103|Matematika Diskrit|2
    EA234104|Sistem Operasi|3
    EA234105|Basis Data|3
    #2 17
    SM234201|Kalkulus 2|3
    EA234201|Probabilitas dan Statistik|3
    EA234202|Konsep Kecerdasan Artifisial|3
    EA234203|Struktur Data|3
    EA234204|Jaringan Komputer|3
    EA234205|Teori Graf|2
    #3 21
    EA234301|Keamanan Informasi|3
    EA234302|Perancangan dan Analisis Algoritma|3
    EA234303|Pemrograman Berorientasi Objek|3
    EA234304|Pembelajaran Mesin|4
    EA234305|Kecerdasan Komputasional|4
    EA234306|Penambangan Data|4
    #4 21
    EA234401|Konsep Pengembangan dan Perancangan Perangkat Lunak|3
    EA234402|Grafika Komputer|3
    EA234403|Interaksi Manusia dan Komputer|3
    EA234404|Pemrograman Web|3
    EA234405|Deep Learning|3
    EA234406|Pengolahan Citra Digital|3
    EA234407|Pemrosesan Bahasa Natural|3
    #5 21
    EA234502|Pemodelan 3D|3
    EA234503|Visi Komputer|3
    EA234504|Gim Cerdas|3
    EA234505|Realitas X|3
    EA234506|Visualisasi Informasi|3
    -|Pilihan 1|3
    -|Pilihan 2|3
    #6 20
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    EA234601|Capstone Project|4
    EA234602|Etika Profesi|2
    UG234919|Kebudayaan dan Kebangsaan (Pengayaan 1)|3
    -|Pilihan 3|3
    #7 20
    EA234701|Kerja Praktik|4
    UG234912|Bahasa Indonesia|2
    UG234911|Pancasila|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    EA234702|Proposal Tugas Akhir|3
    -|Pengayaan 2|3
    -|Pilihan 4|3
    #8 5
    EA234801|Tugas Akhir|5`);

  /* ---------- FSAD ---------- */

  const FISIKAMURNI = prodi('fisika', 'Fisika', 'https://handbook.its.ac.id/prodi/8667A78C-F0B2-4217-9F2C-5532E6F8C249', '', `
    #1 18
    SB234101|Biologi|2
    SF234101|Fisika 1|5
    SF234111|Fisika Matematika I|2
    SF234112|The Wonder of Physics|2
    SK234101|Kimia 1|4
    SM234101|Kalkulus 1|3
    #2 18
    SF234201|Fisika 2|5
    SF234210|Kimia II|2
    SF234211|Fisika Matematika II|4
    SF234212|Pengantar Fisika Komputasi|2
    SF234213|Sains dan Etika|2
    SM234201|Kalkulus 2|3
    #3 20
    SF234301|Termodinamika|4
    SF234302|Fisika Matematika III|4
    SF234303|Metode Analisis Pengukuran|2
    SF234305|Elektronika|4
    SF234306|Fisika Laboratorium I|2
    SF234307|Sains dan Teknologi Energi|2
    SF234404|Manajemen Laboratorium|2
    #4 20
    SF234304|Metode Penulisan Ilmiah|2
    SF234401|Mekanika|4
    SF234402|Fisika Modern|4
    SF234403|Fisika Komputasi|4
    SF234405|Fisika Laboratorium II|2
    SF234406|Gelombang|4
    #5 20
    SF234501|Fisika Kuantum|4
    SF234502|Medan Elektromagnet|4
    -|Pilihan 1|2
    -|Pilihan 2|2
    -|Pilihan 3|2
    -|Pilihan 4|2
    -|Pilihan 5|2
    -|Pilihan 6|2
    #6 20
    SF234601|Fisika Statistik|4
    SF234602|Fisika Laboratorium III|2
    UG234911|Pancasila|2
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234914|Bahasa Inggris|2
    -|Pilihan 7|2
    -|Pilihan 8|2
    -|Pilihan 9|2
    #7 20
    SF234701|Fisika Zat Padat|4
    SF234702|Fisika Nuklir|4
    UG23490X|Agama|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    -|Pilihan 10|2
    -|Pilihan 11|3
    #8 8
    SF234801|Tugas Akhir|6
    -|Pengayaan|2
    #P
    SF234541|Teori Grup|2
    SF234542|Fisika Matematika Lanjut|2
    SF234543|Teori Kuantum Relativistik|2
    SF234551|Struktur Material|2
    SF234552|Fisika Keramik|2
    SF234553|Fisika Logam|2
    SF234554|Fisika Polimer|2
    SF234561|Optoelektronika|2
    SF234562|Fiber Optik Sensor|3
    SF234563|Fotonika|3
    SF234571|Fisika Instrumentasi|2
    SF234572|Fisika Akustik|2
    SF234574|Fisika Bangunan|2
    SF234581|Geologi|2
    SF234582|Eksplorasi Geolistrik|2
    SF234583|Seismologi|2
    SF234584|Eksplorasi Gravitasi dan Magnetik|2
    SF234591|Fisika Radiologi dan Dosimetri|2
    SF234592|Anatomi dan Fisiologi|2
    SF234593|Radiobiologi|2
    SF234594|Fisika Kedokteran Nuklir|2
    SF234641|Pengantar Fisika Partikel|2
    SF234651|Sintesis dan Pemrosesan|2
    SF234652|Kapita Selekta: Dinamika Fluida dan Perpindahan Panas|2
    SF234661|Antena dan Propagasi|2
    SF234671|Sensor dan Transduser|2
    SF234681|Metode Inversi|2
    SF234691|Fisika Radiologi Diagnostik dan Intervensional|2
    SF234695|Laboratorium Fisika Medis|2
    SF234731|Coop Penelitian|2
    SF234732|Kapita Selekta|2
    SF234741|Pengantar Teori Relativitas|3
    SF234742|Topik Khusus pada Fisika Kuantum|3
    SF234751|Karakterisasi Material|3
    SF234752|Material Lanjut|2
    SF234761|Pemodelan Optik dan Antena|3
    SF234762|Pengolahan Citra|2
    SF234771|Sistem Kontrol dan Analisis Data|3
    SF234772|Elektro Akustik|2
    SF234781|Eksplorasi Seismik|3
    SF234782|Eksplorasi Elektromagnetik|2
    SF234791|Fisika Radioterapi|2
    SF234792|Fisika Kesehatan dan Proteksi Radiasi|3
    SF234831|Tarian Alam Semesta|2
    SF234832|Teknologi Kuantum|2
    SF234833|Kapita Selekta (Optik)|2
    SF234834|Mekanika Fluida|2
    SF234835|Energi Terbarukan|2`);

  const MATEMATIKA = prodi('matematika', 'Matematika', 'https://handbook.its.ac.id/prodi/EFFE57F9-FF3A-49A4-BB65-B9DE93FF91AD', '', `
    #1 18
    SF234103|Fisika Mekanika|3
    SM234101|Kalkulus 1|3
    SM234102|Geometri Analitik|3
    SM234103|Logika Matematika|3
    SM234104|Metode Statistika|3
    SM234105|Algoritma dan Pemrograman Komputer 1|3
    #2 18
    SF234203|Fisika Listrik dan Magnet|3
    SK234102|Kimia|3
    SM234201|Kalkulus 2|3
    SM234202|Matematika Diskrit|3
    SM234203|Aljabar Linier Elementer|3
    SM234204|Algoritma dan Pemrograman Komputer 2|3
    #3 20
    SM234301|Aljabar I|3
    SM234302|Analisis I|4
    SM234303|Riset Operasi I|4
    SM234304|Metode Numerik|3
    SM234305|Persamaan Diferensial Biasa|3
    SM234306|Kalkulus Peubah Banyak|3
    #4 20
    SM234401|Aljabar II|3
    SM234402|Analisis II|2
    SM234403|Metode Matematika|3
    SM234404|Teori Peluang|3
    SM234405|Analisis Vektor|3
    SM234406|Persamaan Diferensial Parsial|3
    SM234407|Fungsi Peubah Kompleks|3
    #5 21
    SM234501|Aljabar Linier|4
    SM234502|Teknik Simulasi|3
    SM234503|Matematika Statistika|3
    SM234504|Matematika Sistem|3
    SM234505|Pemodelan Matematika|4
    SM234506|Karier Matematika|2
    SM234507|Penulisan Ilmiah Matematika|2
    #6 21
    UG234911|Pancasila|2
    UG234912|Bahasa Indonesia|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    -|Pengayaan|3
    -|Pilihan 1|2
    -|Pilihan 2|2
    -|Pilihan 3|2
    -|Pilihan 4|2
    -|Pilihan 5|2
    #7 20
    SM234701|Kerja Praktek|3
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    -|Pilihan 6|2
    -|Pilihan 7|2
    -|Pilihan 8|2
    -|Pilihan 9|2
    -|Pilihan 10|2
    #8 6
    SM234801|Tugas Akhir|6
    #P
    SM234611|Analisis Kombinatorik|3
    SM234612|Geometri Diferensial|2
    SM234613|Pengantar Teori Graph|2
    SM234614|Logika Formal|2
    SM234615|Pengantar Analisis Fungsional|3
    SM234621|Persamaan Diferensial Biasa Numerik|3
    SM234622|Persamaan Diferensial Tak Linier|2
    SM234623|Pengantar Komputasi Dinamika Fluida|3
    SM234624|Pengantar Optimasi Dinamis|3
    SM234625|Pemodelan Matematika Sistem|2
    SM234631|Riset Operasi 2|3
    SM234632|Metode Peramalan|2
    SM234633|Proses Stokastik|2
    SM234634|Pengantar Matematika Derivatif|2
    SM234635|Pengantar Analisis Risiko|2
    SM234636|Matematika Bisnis|2
    SM234641|Kecerdasan Tiruan|2
    SM234642|Sistem Basis Data|2
    SM234643|Pengantar Bioinformatika|2
    SM234644|Pengantar Sains Data|2
    SM234645|Teori Fuzzy dan Aplikasi|2
    SM234651|Perangkat Lunak Matematika|3
    SM234652|Desain dan Analisis Algoritma|2
    SM234653|Pengolahan Citra Digital|3
    SM234654|Rekayasa Perangkat Lunak|2
    SM234655|Pengantar Verifikasi Sistem|2
    SM234702|Magang A|2
    SM234703|Magang B|4
    SM234704|Magang C|6
    SM234711|Pengantar Aproksimasi|3
    SM234712|Aljabar Fuzzy|2
    SM234713|Kalkulus Quantum|3
    SM234714|Pengantar Kalkulus Stokastik|2
    SM234715|Kapita Selekta Aljabar|2
    SM234716|Kapita Selekta Analisis|2
    SM234721|Pengantar Sistem dan Kontrol|2
    SM234722|Estimasi Optimum|2
    SM234723|Persamaan Diferensial Parsial Numerik|2
    SM234724|Pengantar Optimasi Numerik|3
    SM234725|Kapita Selekta Pemodelan, Sistem, dan Simulasi|2
    SM234731|Pengantar Matematika Keuangan|2
    SM234732|Pengendalian Kualitas Statistika|2
    SM234733|Kapita Selekta Matematika Industri|2
    SM234741|Pengantar Pembelajaran Mesin|2
    SM234742|Penambangan Data|2
    SM234743|Pengembangan Aplikasi Web|2
    SM234744|Teknologi Basis Data|2
    SM234745|Sistem Pendukung Keputusan|2
    SM234746|Kapita Selekta Sains Data|2
    SM234751|Pengantar Komputasi Kuantum|2
    SM234752|Kriptografi|2
    SM234753|Struktur Data|2
    SM234754|Komputasi Cloud|2
    SM234755|Kapita Selekta Sains Komputasi|2`);

  const STATISTIKA = prodi('statistika', 'Statistika', 'https://handbook.its.ac.id/prodi/1616B98F-B040-4778-BF57-3232112407F6', '', `
    #1 19
    SB234101|Biologi|2
    SF234103|Fisika Mekanika|3
    SM234101|Kalkulus 1|3
    SS234101|Pemrograman Komputer|4
    SS234102|Matriks|4
    SS234103|Pengantar Metode Statistika|3
    #2 17
    SM234201|Kalkulus 2|3
    SS234204|Analisis Numerik|3
    SS234205|Basis Data|3
    SS234206|Komputasi Statistika|4
    SS234207|Pengantar Teori Peluang|4
    #3 21
    SS234308|Analisis Regresi|3
    SS234309|Statistika Ofisial|3
    SS234310|Teknik Sampling dan Survei|3
    SS234311|Statistika Matematika|5
    SS234312|Matematika Lanjut|4
    SS234313|Desain Eksperimen|3
    #4 21
    SS234414|Proses Stokastik|3
    SS234415|Statistika Pengontrolan Kualitas|3
    SS234416|Pengantar Ekonometrika|3
    SS234417|Statistika Non Parametrik|3
    SS234418|Pengantar Analisis Survival|3
    SS234419|Analisis Multivariat Terapan|3
    SS234420|Analisis Data Kategorik|3
    #5 20
    SS234521|Teknik Simulasi|3
    SS234522|Data Mining dan Visualisasi|3
    SS234523|Analisis Data Statistik|3
    SS234524|Inovasi Bisnis Statistik|5
    SS234525|Pengantar Analisis Deret Waktu|3
    SS234526|Statistical Machine Learning|3
    #6 20
    UG234911|Pancasila|2
    UG234912|Bahasa Indonesia|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    -|Pengayaan|3
    -|Pilihan 1|3
    -|Pilihan 2|3
    -|Pilihan 3|3
    #7 20
    SS234742|Metodologi Penelitian|2
    SS234758|Kerja Praktik|2
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    -|Pilihan 4|3
    -|Pilihan 5|3
    -|Pilihan 6|3
    #8 6
    SS234862|Tugas Akhir|6
    #P
    SS234627|Sistem Informasi Manajemen|3
    SS234628|Struktur Data dan Algoritma|3
    SS234629|Analisis Keputusan Bisnis|3
    SS234630|Analisis Reliabilitas|3
    SS234631|Manajemen Operasi|3
    SS234632|Matematika Keuangan|3
    SS234633|Akuntansi|3
    SS234634|Analisis Finansial|3
    SS234635|Aktuaria|3
    SS234636|Regresi Non Parametrik|3
    SS234637|Metode Riset Sosial|3
    SS234638|Pengantar Statistika Klimatologi|3
    SS234639|Magang|3
    SS234640|Topik Khusus Statistika Teori|3
    SS234741|Analisis Bayesian Komputasional|3
    SS234743|Manajemen Kualitas|3
    SS234744|Perancangan Kualitas|3
    SS234745|Analitika Bisnis|3
    SS234746|Riset Operasi|3
    SS234747|Analisis Risiko dan Optimasi Portofolio|3
    SS234748|Teori Ekonomi|3
    SS234749|Ekonometrika Deret Waktu|3
    SS234750|Studi Kependudukan|3
    SS234751|Riset Pemasaran|3
    SS234752|Pengantar Statistika Spasial|3
    SS234753|Pengantar Biostatistika dan Epidemologi|3
    SS234754|Pengantar Uji Klinis|3
    SS234755|Pengantar Statistika Bioinformatik|3
    SS234756|Pemodelan Persamaan Struktural|3
    SS234757|Pengantar Meta Analisis|3
    SS234759|Topik Khusus Statistika Pemodelan|3
    SS234760|Topik Khusus Statistika Terapan|3
    SS234761|Topik Khusus Sains Data|3`);

  const KIMIAMURNI = prodi('kimia', 'Kimia', 'https://handbook.its.ac.id/prodi/5AEC816E-1AE2-423B-BAFB-100663660180', '', `
    #1 17
    SB234101|Biologi|2
    SF234102|Fisika Mekanika|4
    SK234101|Kimia 1|4
    SK234103|Pengantar Metode Statistik|2
    SK234104|Manajemen Kesehatan dan Keselamatan Kerja Laboratorium|2
    SM234101|Kalkulus 1|3
    #2 19
    SF234203|Fisika Listrik dan Magnet|3
    SK234201|Kimia 2|3
    SK234202|Fisika Modern|2
    SK234203|Kimia Matematika dan Komputasi|3
    SK234211|Analisa Kuantitatif|3
    SK234241|Sifat Fisis Gas dan Cairan|2
    SM234201|Kalkulus 2|3
    #3 21
    SK234301|Literatur Kimia|2
    SK234311|Analisa Kualitatif|2
    SK234312|Metode Pemisahan dan Pemurnian|5
    SK234313|Kemometrik|2
    SK234341|Struktur Atom dan Molekul|3
    SK234342|Termodinamika Kimia|4
    SK234351|Dasar Kimia Organik|3
    #4 20
    SK234411|Metode Pengukuran Instrumen|5
    SK234421|Struktur, Sifat, dan Reaktivitas Senyawa Anorganik|5
    SK234441|Dinamika Kimia|5
    SK234451|Reaksi Senyawa Organik|5
    #5 20
    SK234501|Kolokium|2
    SK234521|Unsur dan Senyawa Anorganik|4
    SK234531|Biokimia|4
    SK234541|Spektroskopi Molekul|3
    SK234551|Sintesis Senyawa Organik|4
    SK234552|Identifikasi Senyawa Organik|3
    #6 20
    SK234621|Sintesis dan Karakterisasi Material Anorganik|5
    SK234631|Bioproses|4
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    UG234914|Bahasa Inggris|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    -|Pilihan 1|2
    #7 20
    SK234701|Proyek Aplikasi Kimia|2
    UG234911|Pancasila|2
    UG234912|Bahasa Indonesia|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    -|Pengayaan|2
    -|Pilihan 2|2
    -|Pilihan 3|2
    -|Pilihan 4|2
    -|Pilihan 5|2
    -|Pilihan 6|2
    #8 8
    SK234801|Skripsi|8
    #P
    SK234711|Kimia Lingkungan|2
    SK234712|Elektrometri|2
    SK234713|Radiometri|2
    SK234714|Analisis Terapan|2
    SK234715|Kimia Penyamakan Kulit|3
    SK234721|Senyawa Kompleks|2
    SK234722|Kimia Katalis|3
    SK234723|Kimia Koloid|2
    SK234724|Kimia Permukaan|3
    SK234725|Polimer|2
    SK234726|Kimia Bahan Bangunan|2
    SK234727|Bisnis Kimia|3
    SK234728|Pengolahan Bahan Galian|3
    SK234731|Rekayasa Genetika|2
    SK234732|Bioremediasi|2
    SK234733|Kimia Mikrobiologi|2
    SK234734|Kimia Bahan Makanan|3
    SK234741|Fitokimia|3
    SK234742|Kimia Pewangi dan Perisa|2
    SK234743|Sintesis dan Modifikasi Senyawa Aktif|2
    SK234744|Kimia Jamu|3
    SK234751|Stereokimia Organik|2
    SK234752|Geokimia Batubara|2
    SK234753|Penyimpanan Energi|3
    SK234754|Dasar Komputasi Molekular|3
    SK234755|Kimia Penangkap dan Penyimpanan Karbon|2
    SK234761|Kerja Praktik|2
    SK234762|Kimia Kelautan|2
    SK234811|Kemo-Biosensor|2
    SK234812|Kimia Forensik|2
    SK234813|Metode Analisis Korosi|3
    SK234814|Kimia Analisis|2
    SK234821|Senyawa Organologam|2
    SK234822|Bioanorganik|2
    SK234823|Kimia Zat Padat|2
    SK234824|Kimia Industri|2
    SK234825|Kimia Keramik|3
    SK234826|Kimia Plastik|3
    SK234827|Kimia Membran|3
    SK234828|Geokimia dan Mineralogi|3
    SK234829|Hilirisasi Mineral Tambang|3
    SK234831|Fermentasi|2
    SK234832|Enzimologi|2
    SK234833|Bioaktivitas|2
    SK234841|Sistematika Kimiawi Tumbuhan|2
    SK234842|Kimia Obat|2
    SK234843|Pengantar Kimia Pewangi dan Pewarna|3
    SK234844|Teknik Sintesis Organik|2
    SK234851|Pengantar Geokimia Organik|3
    SK234852|Analisis Biomarka|2
    SK234853|Kimia Hulu Migas|3
    SK234854|Kimia Kosmetik|2
    SK234855|Pengenalan Ilmu Fotokimia|2
    SK234861|Kapita Selekta|2
    SK234862|Kimia Bahan Beracun dan Berbahaya|3
    SK234863|Magang|6`);

  const SAIK = prodi('saik', 'Sains Analitik dan Instrumentasi Kimia', 'https://handbook.its.ac.id/prodi/BE20CC2E-C39B-4AD3-BE5C-87C97C36E7F4', '', `
    #1 18
    SB234101|Biologi|2
    SF234102|Fisika Mekanika|4
    SI234101|Manajemen dan Keselamatan Kerja Laboratorium|2
    SI234102|Sistem Instrumentasi Akuisisi Data|3
    SK234101|Kimia 1|4
    SM234101|Kalkulus 1|3
    #2 18
    SF234203|Fisika Listrik dan Magnet|3
    SI234203|Analisis Kimia Kualitatif|2
    SI234204|Analisis Volumetri dan Gravimetri|3
    SI234205|Operasi Matriks dan Algoritma|2
    SI234206|Kemometrik|3
    SI234207|Penulisan Ilmiah|2
    SM234201|Kalkulus 2|3
    #3 20
    SI234308|Kimia Fisika|3
    SI234309|Spektroskopi|3
    SI234310|Kimia Organik|3
    SI234311|Kimia Anorganik|2
    SI234312|Kromatografi|3
    SI234313|Analisis Kimia Instrumen|3
    SI234314|Analisis Produk Halal|3
    #4 20
    SI234415|Metode Pemisahan Kimia|4
    SI234416|Spektrometri|4
    SI234417|Kimia Nanomaterial|3
    SI234418|Elektrometri|3
    SI234419|Bio dan Kemosensor|3
    SI234420|Kimia Informatika|3
    #5 21
    SI234521|Sistem Akreditasi Laboratorium|2
    SI234522|Analisis Khusus|3
    SI234523|Sensor dan Aktuator|3
    SI234524|Bioinformatika|2
    SI234525|Karakterisasi Material dan Analisis Korosi|4
    SI234526|Instrumentasi Industri Kimia|4
    SI234527|Analisis Termal|3
    #6 19
    SI234628|Seminar|4
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    #7 22
    SI234729|Kerja Praktek|8
    SI234730|Pengendalian dan Penjaminan Mutu|2
    SI234752|Proyek Analisis Kimia|3
    SI234732|Analisis Kualitas Air|3|~Matkul pilihan. Ganti dengan yang kamu ambil.
    SI234733|Analisis Kualitas Udara|3|~Matkul pilihan. Ganti dengan yang kamu ambil.
    SI234734|Analisis Kimia Forensik|3|~Matkul pilihan. Ganti dengan yang kamu ambil.
    #8 8
    SI234831|Skripsi|8
    #P
    SI234835|Analisis Kimia Tanah|3
    SI234836|Analisis Kimia Bahan Makanan|3
    SI234837|Analisis Kimia Obat|3
    SI234838|Analisis Kimia Plastik|3
    SI234839|Analisis Mikrofluida|3
    SI234840|Analisis Antarmuka|3
    SI234841|Analisis Medis|3
    SI234842|Analisis Agrokimia|2
    SI234843|Kimia Narkotika|2
    SI234844|Analisis Biomassa|2
    SI234845|Komunikasi Sains dan Penjangkauan Publik|2
    SI234846|Desain Eksperimen|2
    SI234847|Hubungan Kuantitatif Struktur dan Aktivitas Molekul|2
    SI234848|Analisis Bahan Peledak|2
    SI234849|Analisis Baterai|2
    SI234850|Manajemen dan Pengolahan Limbah B3|2
    SI234851|Kimia Adsorpsi|3
    SI234853|Analisis Bahan Bakar|2`);

  const BIOLOGI = prodi('biologi', 'Biologi', 'https://handbook.its.ac.id/prodi/D72BF81A-4EE3-4FC0-9B18-D082BFC4FDD7', '', `
    #1 18
    SB234101|Biologi|2
    SB234102|Biologi Eksperimen|2
    SB234103|Oseanografi|3
    SB234104|Ekologi 1|3
    SB234105|Biosafety|2
    SF234204|Fisika Dasar|3
    SM234101|Kalkulus 1|3
    #2 18
    SB234201|Biokimia|4
    SB234202|Struktur Tumbuhan|4
    SB234203|Struktur Hewan|4
    SB234204|Mikrobiologi|3
    SK234102|Kimia|3
    #3 21
    SB234301|Genetika|4
    SB234302|Biologi Sel|3
    SB234303|Perkembangan Tumbuhan|4
    SB234304|Perkembangan Hewan|4
    SB234305|Biodiversitas|3
    SB234306|Teknik Analisis Mikroba|3
    #4 21
    SB234401|Biologi Molekuler|3
    SB234402|Sistematika Tumbuhan|4
    SB234403|Sistematika Hewan|4
    SB234404|Ekologi 2|4
    SB234405|Sistematika Mikrobia|3
    SB234406|Biologi Konservasi|3
    #5 20
    SB234501|Mikrobiologi Lingkungan|3
    SB234502|Biologi Laut|4
    SB234503|Fisiologi Tumbuhan|4
    SB234504|Fisiologi Hewan|4
    SB234505|Metodologi Penelitian dan Biostatistika|3
    SB234506|Evolusi|2
    #6 20
    SB234601|Bioteknologi|4
    SB234602|Biomonitoring|3
    UG234911|Pancasila|2
    UG234912|Bahasa Indonesia|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    -|Pengayaan|2
    -|Pilihan 1|3
    #7 20
    SB234701|Kerja Praktek|2
    SB234702|Seminar|2
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    -|Pilihan 2|3
    -|Pilihan 3|3
    -|Pilihan 4|3
    #8 6
    SB234801|Tugas Akhir|6
    #P
    SB234319|Biogeografi|2
    SB234610|Mikrobiologi Medis|2
    SB234611|Senyawa Bioaktif Mikrobia|2
    SB234612|Virologi|2
    SB234613|Budidaya Jamur|2
    SB234614|Pengantar Biologi Molekuler|2
    SB234615|Pengantar Tanaman Transgenik|2
    SB234616|Biologi Perikanan|2
    SB234617|Budidaya Hewan Laut|2
    SB234618|Pengantar Bioinformatika|2
    SB234619|Zoologi Terapan|2
    SB234620|Ekologi Bentang Alam|2
    SB234621|Ekologi Predator|3
    SB234622|Ekologi dan Konservasi Avifauna|3
    SB234731|Agensia Hayati|3
    SB234732|Algologi|3
    SB234733|Botani Ekonomi|2
    SB234734|Fisiologi Cekaman Tumbuhan|3
    SB234735|Fitohormon|3
    SB234736|Manajemen Tumbuhan|3
    SB234737|Mikroteknik|3
    SB234738|Bahan Alam Laut|3
    SB234739|Endokrinologi|2
    SB234740|Entomologi|3
    SB234741|Kultur Sel Hewan|2
    SB234742|Ornitologi|3
    SB234743|Perilaku Hewan|2
    SB234744|Biologi Khamir|3
    SB234745|Enzimologi|3
    SB234746|Fermentasi|2
    SB234747|Metalomik Mikrobia|2
    SB234748|Mikrobiologi Laut|2
    SB234749|Mikrobiologi Pangan|2
    SB234751|Biologi Karang|3
    SB234752|Ekologi Populasi|2
    SB234753|Ekologi Serangga|3
    SB234754|Limnologi|3
    SB234755|Pengantar AMDAL|2
    SB234756|Penginderaan Jauh|2
    SB234757|Selam Ilmiah|3
    SB234759|Perikanan Berkelanjutan|2
    SB234831|Botani Industri|3
    SB234832|Biologi Mangrove|3
    SB234833|Biosintesis Metabolit Tumbuhan|3
    SB234834|Budidaya Tanaman Terpadu|2
    SB234835|Genomik Tumbuhan|3
    SB234836|Kultur In-Vitro Tumbuhan|3
    SB234837|Tumbuhan dan Mikoriza|3
    SB234838|Akuakultur|2
    SB234839|Anatomi dan Fisiologi Manusia|2
    SB234840|Hama Penyakit Ikan|3
    SB234841|Histologi Hewan|3
    SB234843|Invertebrata Laut|3
    SB234844|Bakteriologi|3
    SB234845|Bioremediasi|3
    SB234846|Fisiologi Mikrobia|3
    SB234847|Mikologi|3
    SB234848|Mikrobiologi Industri|3
    SB234849|Rekayasa Genetika Mikroba|3
    SB234850|Sumber Daya Pesisir dan Laut|3
    SB234851|Ekologi Bentik|2
    SB234852|Ekologi Hutan Tropis|2
    SB234853|Ekologi Lahan Basah|2
    SB234854|Ekologi Plankton|2
    SB234855|Interaksi Hewan-Tumbuhan|2
    SB234856|Pengelolaan Sumber Daya Hayati|3`);

  const BIOTEK = prodi('bioteknologi', 'Bioteknologi', 'https://handbook.its.ac.id/prodi/0042FC9D-0EAB-4614-AA95-0967DD94EC55', '', `
    #1 18
    SB234101|Biologi|2
    SF234204|Fisika Dasar|3
    SK234102|Kimia|3
    SM234101|Kalkulus 1|3
    ST234101|Pengantar Bioteknologi|3
    ST234102|Biosafety|2
    ST234103|Bioetik dan Regulasi GMO|2
    #2 18
    ST234201|Biodiversitas|3
    ST234202|Biokimia|4
    ST234203|Biologi Sel|3
    ST234204|Genetika|4
    ST234205|Mikrobiologi|4
    #3 21
    ST234301|Biologi Molekuler|3
    ST234302|Bioteknologi Lingkungan|3
    ST234303|Fisiologi Hewan|4
    ST234304|Fisiologi Tumbuhan|4
    ST234305|Nanobioteknologi|2
    ST234306|Rekayasa Genetika|3
    ST234307|Pengantar Bioinformatika|2
    #4 20
    ST234401|Bioteknologi Industri|3
    ST234402|Fisiologi Mikrobia|3
    ST234403|Instrumentasi Bioteknologi|3
    ST234404|Kultur Sel dan Jaringan Hewan|3
    ST234405|Kultur Sel dan Jaringan Tumbuhan|3
    ST234406|Monitoring dan Mitigasi GMO|2
    ST234407|Teknologi Enzim|3
    #5 21
    ST234501|Bioteknologi Bahan Alam|3
    ST234502|Bioteknologi Medis|3
    ST234503|Bioteknologi Pertanian|3
    ST234504|Bioteknologi Pangan|3
    ST234505|Bioteknologi Akuatik|3
    ST234506|Teknologi Omics|3
    ST234507|Metodologi Penelitian dan Biostatistika|3
    #6 10
    ST234601|Bioteknopreneurship|2
    UG234911|Pancasila|2
    UG234912|Bahasa Indonesia|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    #!6 Ini matkul wajibnya. Tambahkan pilihanmu lewat “Tambah matkul”.
    #7 11
    ST234701|Seminar|2
    ST234702|Kerja Praktik|2
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    #!7 Ini matkul wajibnya. Tambahkan pilihanmu lewat “Tambah matkul”.
    #8 6
    ST234801|Tugas Akhir|6
    #P
    ST234602|Bioteknologi Farmaceutical|2
    ST234603|Bioteknologi Forensik|2
    ST234604|Immunologi|2
    ST234605|Teknologi Aplikasi Mikrobia untuk Kesehatan Tanah dan Tanaman|2
    ST234703|Analisa Mikrobioma|2
    ST234704|Teknologi Bioproses|2
    ST234705|Teknologi Pemuliaan Hewan|2
    ST234706|Teknologi Pemuliaan Tanaman|2
    ST234707|Pengantar Biosensor|2
    ST234708|Fitoremediasi|3`);

  const AKTUARIA = prodi('aktuaria', 'Sains Aktuaria', 'https://www.its.ac.id/aktuaria/akademik/program-studi/sarjana/', '', `
    #1 18
    SM234101|Kalkulus 1|3
    SA234101|Program Komputer|3
    SA234102|Metode Statistika|3
    SA234103|Ekonomi|3
    SA234104|Pengantar Ilmu Aktuaria|3
    SA234105|Aljabar Linear Elementer|3
    #2 18
    SM234201|Kalkulus 2|3
    SA234201|Komputasi Aktuaria|3
    SA234202|Teori Peluang|3
    SA234203|Akuntansi Aktuaria|3
    SA234204|Manajemen Investasi dan Portofolio|3
    SA234205|Persamaan Diferensial|3
    #3 22
    SA234301|Model Linear|4
    SA234302|Statistika Matematika I|3
    SA234303|Keuangan Perusahaan|3
    SA234304|Metode Nonparametrik|3
    SA234305|Pengantar Asuransi Kelautan|3
    SA234306|Matematika Finansial|3
    SA234307|Aktuaria|3
    #4 21
    SA234401|Metode Peramalan Finansial|3
    SA234402|Teori Risiko Asuransi|3
    SA234403|Proses Stokastik Aktuaria|3
    SA234404|Analisis Data Finansial|3
    SA234405|Pengantar Asuransi dan Keuangan Syariah|3
    SA234406|Matematika Finansial Lanjut|3
    SA234407|Aktuaria Lanjut|3
    #5 21
    SA234501|Data Mining Aktuaria|3
    SA234502|Teori Risiko Asuransi Lanjut|3
    SA234503|Pengantar Asuransi Bencana|3
    SA234504|Manajemen Aktuaria|3
    SA234505|Analisis Survival|3
    SA234506|Simulasi Aktuaria|3
    SA234507|Konsultasi Aktuaria|3
    #6 20
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG234911|Pancasila|2
    UG234912|Bahasa Indonesia|2
    UG234914|Bahasa Inggris|2
    -|Pilihan 1|3
    -|Pilihan 2|3
    -|Pilihan 3|3
    -|Pengayaan|3
    #7 18
    SA234701|Metode Penelitian|3
    SA234702|Kerja Praktik|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    -|Pilihan 4|3
    -|Pilihan 5|3
    #8 6
    SA234801|Tugas Akhir|6
    #P
    SA234835|Statistika Matematika II|3
    SA234901|Ekonometrika Finansial|3
    SA234903|CO-OP 1|3
    SA234904|CO-OP 2|3
    SA234905|Statistika Extreme Value|3
    SA234906|Model Linear Tergeneralisir|3
    SA234907|Neural Networks|3
    SA234908|Personal Finance|3
    SA234909|Matematika Finansial Derivatif|3
    SA234910|Business Intelligence|3
    SA234911|Optimasi|3`);

  const SAINSDATA = prodi('sainsdata', 'Sains Data', 'https://handbook.its.ac.id/prodi/D3934141-56B7-4782-9CEC-843BE2D53124', '', `
    #1 19
    SB234101|Biologi|2
    SD234101|Aljabar Linier|3
    SD234102|Statistika Dasar|3
    SD234103|Dasar Pemrograman|3
    SD234104|Pengantar Sains Data|2
    SF234103|Fisika Mekanika|3
    SM234101|Kalkulus 1|3
    #2 17
    SD234201|Teori Statistika I|3
    SD234202|Metode Numerik|3
    SD234203|Manajemen Basis Data|2
    SD234204|Pemrograman Open Source|3
    SD234205|Visualisasi Data Eksploratori|3
    SM234201|Kalkulus 2|3
    #3 21
    SD234301|Matematika Diskrit|3
    SD234302|Teori Statistika II|3
    SD234303|Data Warehouse|4
    SD234304|Teknik Sampling dan Data Wrangling|4
    SD234305|Pengantar Struktur Data dan Algoritma|3
    SD234306|Pemodelan Statistika|4
    #4 20
    SD234401|Data Privacy and Security|2
    SD234402|Komputasi Sains Data|3
    SD234403|Pemodelan Stokastik|3
    SD234404|Analisis Data Multivariat|3
    SD234405|Data Mining|3
    SD234406|Desain dan Analisis Simulasi|3
    SD234407|Metode Optimasi|3
    #5 20
    SD234501|Pengolahan Citra dan Suara|4
    SD234502|Unsupervised Machine Learning|3
    SD234503|Metode Optimasi Metaheuristik|3
    SD234504|Supervised Machine Learning|3
    SD234505|Analisis Big Data|4
    SD234506|Text Mining|3
    #6 21
    SD234601|Proyek Sains Data|4
    SD234602|Analitika Bisnis|3
    UG234911|Pancasila|2
    UG234912|Bahasa Indonesia|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    -|Pengayaan|3
    -|Pilihan 1|3
    #7 20
    SD234701|Metodologi Penelitian Ilmiah|2
    SD234702|Kerja Praktik|2
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    -|Pilihan 2|3
    -|Pilihan 3|3
    -|Pilihan 4|3
    #8 6
    SD234801|Tugas Akhir|6
    #P
    SD234611|Visualisasi Data Spasio-Temporal|3
    SD234612|Manajemen Resiko Keuangan|3
    SD234613|Pemasaran Digital|3
    SD234614|Bisnis Digital|3
    SD234615|Pengantar Komputasi Paralel|3
    SD234711|Teknologi Cloud Computing|3
    SD234712|Komputasi Bayesian|3
    SD234713|Peramalan Spasiotemporal|3
    SD234714|Teknologi Bioinformatika|3
    SD234715|Topik Khusus|3
    SD234716|Magang|3`);

  const INOVASI = prodi('inovasi', 'Inovasi Digital', 'https://handbook.its.ac.id/prodi/700017A5-F653-4121-B4D1-A5E554321F48', '', `
    #1 18
    EE234101|Pengantar Teknologi Elektro dan Informatika Cerdas|2
    SM234151|Matematika|3
    EI234101|Pemrograman Dasar|3
    EI234102|Kreasi Startup|3
    EI234103|Design Thinking|3
    EI234104|Ekonomi dan Bisnis|4
    #2 18
    EI234205|Statistika Bisnis|3
    EI234206|Sistem Basis Data|3
    EI234207|Manajemen Proyek Agile|3
    EI234208|Ide Capstone|3
    EI234209|Lean Startup|3
    EI234210|Bercerita dalam Bisnis|3
    #3 19
    EI234311|Teknologi Big Data|3
    EI234312|Pola Pikir Produk|3
    EI234313|Kepemimpinan dan Tim|4
    EI234314|Model Bisnis|3
    EI234315|Proposisi Nilai|3
    EI234316|Akuisisi Pelanggan|3
    #4 20
    EI234417|Rancang Bangun Perangkat Lunak|4
    EI234418|MVP Capstone|3
    EI234419|Negosiasi|3
    EI234420|Startup Legal|3
    EI234421|Analisis Finansial Startup|3
    EI234422|Pemasaran dan Penjualan Berbasis Data|4
    #5 21
    EI234523|Teknologi Bergerak|3
    EI234524|Perdagangan Elektronik|3
    EI234525|Strategi Digital|3
    EI234526|Program CRM dan Loyalitas|3
    EI234527|Investasi dan Modal Ventura|3
    EI234528|Intelijen Bisnis|3
    EI234529|Pemasaran Digital|3
    #6 20
    EI234630|Kewirausahaan dan Inovasi Sosial|4
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    -|Pilihan 1|3
    -|Pilihan 2|3
    -|Pilihan 3|3
    #7 20
    EI234731|Perancangan Organisasi Kreatif|4
    EI234732|Manajemen Strategis Teknologi dan Inovasi|4
    EI234733|Keamanan Informasi|4
    UG234911|Pancasila|2
    UG234912|Bahasa Indonesia|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    #8 8
    EI234834|Tugas Akhir|8
    #P
    EI234935|Sprint|3
    EI234936|Desain Pengalaman Pengguna|3
    EI234937|Motivasi Startup|3
    EI234938|Manajemen Perubahan Organisasi|3
    EI234939|Model Bisnis Baru|3
    EI234940|Pasar Internet|3
    EI234941|Komputasi Awan|3
    EI234942|Manajemen Pertumbuhan Startup|3
    EI234943|Strategi Rantai Nilai Global|3`);

  /* ---------- FDKBD ---------- */
  const hb = id => 'https://handbook.its.ac.id/prodi/' + id;
  const BISDIG = prodi('bisdig', 'Bisnis Digital', hb('D3DCA087-789A-4BB5-B885-82C7EFAA31EC'), '', `
    #1 17
    DG234101|Pengantar Bisnis|3
    DG234102|Pengantar Ekonomi|4
    DG234103|Pengantar Sistem Digital|3
    DG234104|Akuntansi Finansial|3
    DW234101|Design Thinking|2
    SM234152|Matematika|2
    #2 19
    DG234201|Berpikir Sistem|3
    DG234202|Manajemen Pemasaran|3
    DG234203|Manajemen Operasional|3
    DG234204|Manajemen Keuangan|3
    DG234205|Manajemen Organisasi dan Sumber Daya Manusia|3
    DG234206|Penciptaan Usaha Baru|4
    #3 20
    DG234301|Aspek Hukum dalam Bisnis|3
    DG234302|Statistika untuk Bisnis|3
    DG234303|Etika Bisnis|2
    DG234304|Komunikasi Bisnis|3
    DG234305|Pemrograman untuk Bisnis|3
    DG234306|Desain Pengalaman Pengguna dan Aplikasi|3
    DG234307|Pemasaran Digital|3
    #4 21
    DG234401|Sistem Basis Data|3
    DG234402|Pemodelan Kuantitatif untuk Bisnis|3
    DG234403|Manajemen Proyek|3
    DG234404|Akuntansi Manajerial|3
    DG234405|Manajemen Strategis|3
    DG234406|Artificial Intelligence and Internet of Things|3
    DG234407|Bisnis Internasional|3
    #5 21
    DG234501|Valuasi Bisnis dan Teknologi|3
    DG234502|Inovasi dan Pengembangan Produk Baru|3
    DG234503|Komunikasi Pemasaran Terpadu|3
    DG234504|Metode Penelitian untuk Bisnis|3
    DG234505|Retail and E-Commerce|3
    DG234506|Teknologi Finansial|3
    DG234507|Pemrograman Web dan Mobile|3
    #6 20
    DG234601|Seminar|3
    DG234602|Konsultasi Bisnis|4
    DG234603|Analitika Bisnis|3
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    -|Pilihan 1|3
    #7 20
    DG234701|Kerja Praktik|3
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    -|Pilihan 2|3
    -|Pilihan 3|3
    -|Pengayaan|3
    #8 6
    DG234801|Tugas Akhir|6
    #P
    DG234911|Manajemen Rantai Pasok|3
    DG234921|Manajemen Investasi dan Portofolio|3
    DG234931|Manajemen Merek|3
    DG234942|Manajemen Perubahan|3
    DG234922|Manajemen Keuangan Internasional|3
    DG234932|Riset Pemasaran|3
    DG234933|Manajemen Hubungan Pelanggan|3
    DG234941|Manajemen Kinerja|3
    DG234943|Manajemen Pengetahuan|3
    DG234944|Manajemen Antar Budaya|3
    DG234951|Kewirausahaan Sosial|4
    DG234961|Sains Data|3`);

  const INTERIOR = prodi('interior', 'Desain Interior', 'https://www.its.ac.id/interior/id/akademik/kurikulum-2/', '', `
    #1 18
    DI234101|Dasar Desain dan Artistik Interior|4
    DI234102|Gambar Perspektif Interior|4
    DI234103|Dasar Gambar Teknik|3
    DI234104|Sejarah Desain|3
    DI234105|Teknik Presentasi|2
    DW234101|Design Thinking|2
    #2 18
    DI234201|Residential Design|5
    DI234202|Gambar Teknik Interior|3
    DI234203|Metodologi Desain|2
    DI234204|Ergonomi Interior|3
    DI234205|Statistika Interior|2
    SM234151|Matematika|3
    #3 21
    DI234301|Hospitality Design|5
    DI234302|Desain Furnitur Multifungsi|4
    DI234303|Perilaku Manusia dalam Desain Interior|3
    DI234304|Interior Computer Graphic Presentation|3
    DI234305|Visual Merchandising|3
    DI234306|Azas Desain Universal|3
    #4 21
    DI234401|Office & Commercial Space Design|5
    DI234402|Desain Furnitur Terintegrasi|4
    DI234403|Metodologi Riset Interior|3
    DI234404|Interior Computer Aided Documentation|3
    DI234405|Estetika dan Semiotika Desain|3
    DI234406|Struktur dan Konstruksi Interior|3
    #5 20
    DI234501|Health Space Design|5
    DI234502|Manajemen Proyek Konstruksi|3
    DI234503|Desain Nusantara|3
    DI234504|Interior Physical Performance|3
    DI234505|Interior Digital Fabrication|3
    -|Pilihan 1|3
    #6 20
    DI234601|Desain Asesoris|3
    DI234602|Branding and Marketing Interior|3
    DI234603|Desain Lingkungan Bina Berkelanjutan|3
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    -|Pilihan 2|3
    #7 20
    DI234701|Tourism Design|4
    DI234702|Proposal Tugas Akhir|3
    DI234703|Kerja Praktek Profesi|3
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    -|Pengayaan|3
    #8 6
    DI234801|Tugas Akhir|6
    #P
    DI234506|Azas Desain Islami|3
    DI234508|Startup Interior|3
    DI234509|Fotografi Digital Interior|3
    DI234510|Akustik Ruang|3
    DI234511|Dekorasi Interior|3
    DI234605|Desain Tekstil Interior|3
    DI234507|Taman Indoor|3
    DI234606|Interior User Experience|3
    DI234607|Desain Interior Transportasi Maritim|3
    UG234917|Kuliah Kerja Nyata Tematik|3`);

  const DKV = prodi('dkv', 'Desain Komunikasi Visual', 'https://www.its.ac.id/dkv/id/akademik/program-studi/kurikulum/', '', `
    #1 18
    DV234101|Dasar Desain Komunikasi Visual 2D|6
    DV234102|Gambar Bentuk|4
    DV234103|Ilmu Komunikasi|3
    DV234104|Sejarah Desain Komunikasi Visual|3
    DW234106|Design Thinking|2
    #2 18
    DV234201|Dasar Desain Komunikasi Visual 3D|6
    DV234202|Gambar Teknik|3
    DV234203|Tipografi|3
    DV234204|Studi Kreatifitas|3
    SM234151|Matematika|3
    #3 20
    DV234301|DKV Fungsi Komunikasi Visual|6
    DV234302|Komunikasi Marketing dan Periklanan|3
    DV234303|Metodologi Riset|2
    DV234304|Videografi|3
    DV234305|Penulisan Kreatif|3
    DV234306|Fotografi|3
    #4 20
    DV234401|DKV Teknologi|6
    DV234402|Desain Pengalaman Pengguna|3
    DV234403|Ilustrasi Digital|4
    DV234404|Teknologi Grafika|3
    DV234405|Game Studies|2
    DV234406|Budaya Visual|2
    #5 20
    DV234501|DKV Sosial Budaya|6
    DV234509|Motion Grafis|4
    DV234510|Etika Bisnis|3
    DV234511|Branding|3
    -|Pilihan 1|4
    #6 20
    DV234601|DKV Kewirausahaan Kreatif|6
    DV234609|Manajemen Desain|3
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    -|Pilihan 2|4
    #7 20
    DV234701|DKV Komprehensif|6
    DV234702|Kerja Praktek|3
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    -|Pengayaan|3
    #8 8
    DV234801|Tugas Akhir|8
    #P
    DV234502|Komik dan Novel Grafis|4
    DV234503|Digital Content Creation|4
    DV234504|Corporate Branding|4
    DV234505|Arcade Game|4
    DV234506|Komputer Grafis Animasi|4
    DV234507|Fotografi Eksperimen|4
    DV234508|Desain Kemasan|4
    DV234602|Buku Visual|4
    DV234603|Immersive Creative Media|4
    DV234604|Branding Kawasan|4
    DV234605|Serious Game|4
    DV234606|Animasi Eksperimental|4
    DV234607|Sinematografi|4
    DV234608|Branding Produk|4
    DV234703|Kapita Estetika|3`);

  const DESPRO = prodi('despro', 'Desain Produk', 'https://www.its.ac.id/despro/akademik/kurikulum-2/', '', `
    #1 18
    DP234101|Kreativitas Produk|3
    DP234102|Sejarah Desain|3
    DP234103|Gambar Produk 1|5
    DP234104|Dasar Desain 1|5
    DW234101|Design Thinking|2
    #2 18
    DP234205|Gambar Teknik|3
    DP234206|Penulisan Ilmiah|2
    DP234207|Gambar Produk 2|5
    DP234208|Dasar Desain 2|5
    SM234151|Matematika|3
    #3 20
    DP234309|Metode Desain|3
    DP234310|Ergonomi|3
    DP234311|Semantika Produk|3
    DP234312|CAD|3
    DP234313|Prototipe dan Model|3
    DP234314|Studio Desain Produk 1|5
    #4 20
    DP234415|Desain Interaksi|3
    DP234416|Bahan & Proses|3
    DP234417|Apresiasi Desain|3
    DP234418|CAE & Rendering|3
    DP234419|Rekayasa Sistem Desain|3
    DP234420|Studio Desain Produk 2|5
    #5 19
    DP234521|Desain dan Gaya Hidup|3
    DP234522|Teknik Presentasi|3
    DP234523|CAM|4
    DP234524|Studio Desain Produk 3|6
    -|Pilihan 1|3
    #6 19
    DP234631|Product Planning|2
    DP234632|Studio Desain Produk 4|7
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    -|Pilihan 2|3
    #7 20
    DP234739|Manajemen Desain|3
    DP234740|Etika Profesi|2
    DP234741|Magang|5
    DP234742|Pra Tugas Akhir|2
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    #8 10
    DP234843|Seminar|2
    DP234844|Tugas Akhir|8
    #P
    DP234525|Apparel|3
    DP234526|Furniture|3
    DP234527|Car Styling|3
    DP234528|Perhiasan|3
    DP234529|Toys|3
    DP234530|Alat Kesehatan|3
    DP234633|Desain Pengalaman Pengguna|3
    DP234634|Desain dan Metaverse|3
    DP234635|Militari Produk|3
    DP234636|Fotografi Produk|3
    DP234637|Pemasaran dan Bisnis Desain|3
    DP234638|Desain dan Etnografi|3`);

  // Handbook menaruh DB234954, DB234955, dan DB234956 sebagai wajib, tetapi silabus 2023-2028 tidak. Di sini jadi pilihan.
  const MANBIS = prodi('manbis', 'Manajemen Bisnis', 'https://www.its.ac.id/mb/akademik/program-studi/sarjana/', '', `
    #1 17
    DB234101|Pengantar Manajemen Bisnis|3
    DB234102|Akuntansi Finansial|3
    DB234103|Pemodelan Data|4
    DB234104|Ekonomi Mikro|3
    DB234105|Berpikir Desain untuk Inovasi|2
    SM234152|Matematika|2
    #2 19
    DB234201|Ekonomi Makro|3
    DB234202|Manajemen Pemasaran|3
    DB234203|Manajemen Operasional|3
    DB234204|Manajemen Keuangan|3
    DB234205|Manajemen Sumber Daya Manusia|3
    DB234206|Penciptaan Usaha Baru|4
    #3 21
    DB234301|Sistem Informasi Bisnis|3
    DB234302|Desain dan Perilaku Organisasi|3
    DB234303|Aspek Hukum dalam Bisnis|3
    DB234304|Perilaku Konsumen|3
    DB234305|Statistika untuk Bisnis|3
    DB234306|Kewirausahaan Sosial|4
    DB234307|Etika Bisnis dan Tanggung Jawab Sosial Perusahaan|2
    #4 20
    DB234401|Metode Penelitian untuk Bisnis|3
    DB234402|Pemodelan Kuantitatif untuk Bisnis|3
    DB234403|Manajemen Proyek|3
    DB234404|Akuntansi Manajerial|3
    DB234405|Manajemen Strategis|3
    DB234406|Kecerdasan Buatan untuk Bisnis|2
    DB234407|Bisnis Internasional|3
    #5 21
    DB234501|Manajemen Investasi dan Portofolio|3
    DB234502|Komunikasi Bisnis|3
    DB234503|Valuasi Bisnis dan Teknologi|3
    DB234504|Manajemen Jasa|3
    DB234505|Manajemen Risiko dan Tata Kelola|3
    DB234506|Manajemen Teknologi dan Inovasi|3
    DB234507|Pemasaran Digital|3
    #6 18
    DB234601|Seminar|3
    DB234602|Konsultasi Bisnis|4
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    -|Pilihan 1|3
    -|Pilihan 2|3
    #7 22
    DB234701|Kerja Praktek|3
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234912|Bahasa Indonesia|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    -|Pilihan 3|3
    -|Pilihan 4|3
    -|Pilihan 5 atau pengayaan|3
    #8 6
    DB234801|Tugas Akhir|6
    #P
    DB234911|Analitika Bisnis|3
    DB234912|Manajemen Logistik dan Rantai Pasok|3
    DB234913|Manajemen Proses Bisnis|3
    DB234914|Pengambilan Keputusan Multi Kriteria|3
    DB234915|Penyelesaian Masalah dalam Bisnis dan Manajemen|4
    DB234916|Simulasi Bisnis|3
    DB234921|Keuangan Syariah|3
    DB234922|Keuangan Usaha Baru|3
    DB234923|Manajemen Keuangan Internasional|3
    DB234924|Manajemen Keuangan Pribadi|3
    DB234925|Manajemen Perbankan|3
    DB234926|Teknologi Finansial|3
    DB234927|Pembiayaan Proyek|3
    DB234931|Komunikasi Antar Budaya|3
    DB234932|Komunikasi Pemasaran Terpadu|3
    DB234933|Manajemen Merek|3
    DB234934|Pemasaran Jasa|3
    DB234935|Pemasaran Strategis|3
    DB234936|Riset Pemasaran|3
    DB234937|Manajemen Penjualan|3
    DB234941|Manajemen Kinerja|3
    DB234942|Pelatihan dan Pengembangan|3
    DB234943|Penilaian Kinerja dan Kompensasi|3
    DB234944|Perencanaan Sumber Daya Manusia Strategis|3
    DB234951|Isu Kontemporer dalam Bisnis dan Manajemen|4
    DB234952|Kepemimpinan Wirausaha|3
    DB234953|Pembangunan Berkelanjutan|3
    DB234954|Pengembangan Pasar untuk Kewirausahaan|3
    DB234955|Operasional Kewirausahaan|3
    DB234956|Keuangan Kewirausahaan|3
    UG234917|Kuliah Kerja Nyata Tematik|3`);

  const SAINSKOM = prodi('sainskom', 'Sains Komunikasi', hb('6AFBFF6E-AB70-4D17-A58F-A09ACCCDF4A4'), '', `
    #1 18
    DB234105|Berpikir Desain untuk Inovasi|2
    DK234101|Dasar-Dasar Komunikasi|3
    DK234102|Pengantar Kehumasan dan Protokoler|3
    DK234103|Pengantar Filsafat Komunikasi|2
    DK234104|Pengantar Sosiologi dan Antropologi|3
    DK234105|Teknologi Informasi dan Komunikasi|3
    SM234152|Matematika|2
    #2 18
    DK234206|Komunikasi Interpersonal|3
    DK234207|Komunikasi Kelompok|3
    DK234208|Komunikasi Organisasi dan Korporat|3
    DK234209|Komunikasi Massa|3
    DK234210|Kehumasan Siber|2
    DK234211|Statistika Sosial|2
    DK234212|Literasi Media Digital|2
    #3 20
    DK234313|Manajemen Hubungan Masyarakat|3
    DK234314|Jurnalisme|3
    DK234315|Teori Komunikasi|3
    DK234316|Media dan Kajian Budaya|3
    DK234317|Etika Komunikasi dan Media|3
    DK234318|Media Siaran|2
    DK234319|Komunikasi dan Perilaku Konsumen|3
    #4 20
    DK234420|Dasar-Dasar Fotografi dan Videografi|3
    DK234421|Kebijakan dan Regulasi Media|3
    DK234422|Gender dan Komunikasi|2
    DK234423|Psikologi Komunikasi|2
    DK234424|Manajemen Komunikasi Krisis|2
    DK234425|Komunikasi Politik|3
    DK234426|Komunikasi Bisnis|3
    DK234427|Sains Data dalam Studi Komunikasi|2
    #5 21
    DK234528|Produksi Siaran|3
    DK234529|Strategi Komunikasi|3
    DK234530|Metodologi Penelitian Komunikasi|4
    DK234531|Komunikasi Publik|3
    DK234532|Netnografi|2
    DK234533|Proyek Sains Data|3
    DK234534|Komunikasi Antarbudaya|3
    #6 19
    DK234635|Kewirausahaan Media Komunikasi|3
    DK234636|Komunikasi Global|3
    DK234637|Kuliah Praktik Terintegrasi|3
    DK234638|Digital Marketing and Branding|3
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    #!6 ${TI_WAJIB}
    #7 8
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234914|Bahasa Inggris|2
    UG234919|Kebudayaan dan Kebangsaan|2
    #!7 ${TI_WAJIB}
    #8 6
    DK234801|Tugas Akhir|6
    #!8 ${TI_WAJIB}
    #P
    DK234639|Desain Komunikasi Visual|2
    DK234640|Videografi|2
    DK234641|Fotografi|2
    DK234642|Penulisan Kreatif|2
    DK234643|Produksi Media Digital|2
    DK234744|Produksi Berita Cetak dan Digital|2
    DK234745|Produksi Berita dan Fitur Radio dan Televisi|2
    DK234746|Teori Kritis|2
    DK234747|Analisis Wacana|2
    DK234848|Postmodernisme dan Isu-Isu Kontemporer|2
    DK234849|Kajian Dampak Media|2`);

  const STUDPEM = prodi('studpem', 'Studi Pembangunan', 'https://www.its.ac.id/sp/akademik/program-studi-s1/mk-sp/', '', `
    #1 18
    DB234105|Berpikir Desain untuk Inovasi|2
    DS234101|Pengantar Studi Pembangunan|3
    DS234102|Pengantar Sosiologi dan Antropologi|3
    DS234103|Dasar-dasar Ilmu Politik|2
    DS234105|Pengantar Administrasi Publik|2
    DS234106|Pemikiran Ekonomi|2
    DS234107|Demografi|2
    SM234152|Matematika|2
    #2 18
    DS234208|Pengantar Ilmu Lingkungan|2
    DS234209|Ekonomi Mikro|2
    DS234210|Dasar-dasar Komunikasi|2
    DS234211|TIK dalam Pembangunan|2
    DS234212|Sistem Hukum Indonesia|2
    DS234213|Statistik Deskriptif|2
    DS234214|Sosiologi Pembangunan|3
    DS234215|Geografi Pembangunan|3
    #3 21
    DS234316|Manusia dan Ruang Hidup|3
    DS234317|Statistik Sosial|2
    DS234318|Gender dan Pembangunan|3
    DS234319|Infrastruktur Pembangunan|3
    DS234320|Ekonomi Makro|2
    DS234321|Komunikasi Pembangunan|2
    DS234322|Kebijakan Publik dan Pembangunan|2
    DS234323|Etika Pembangunan|2
    DS234324|Dasar-dasar Manajemen|2
    #4 21
    DS234425|Pemetaan Sosial dalam Pembangunan|3
    DS234426|CSR dan CSV|3
    DS234427|Pendidikan Masyarakat dalam Pembangunan Berkelanjutan|3
    DS234428|Manajemen Proyek|3
    DS234429|Pengembangan Potensi Daerah|3
    DS234430|Analisis Dampak Lingkungan Sosial|3
    DS234431|Berpikir Sistem dalam Pengambilan Keputusan|3
    #5 21
    DS234532|Metode Penelitian Kualitatif|2
    DS234533|Metode Penelitian Kuantitatif|2
    DS234534|Kebijakan Maritim|2
    DS234535|Masyarakat Berkelanjutan Teori dan Praktek|3
    DS234536|Manajemen Pariwisata, Budaya dan Peninggalan Sejarah|3
    DS234537|Ekonomi Publik|2
    DS234538|Pembangunan dan Advokasi Masyarakat|3
    DS234539|Pengembangan Teknologi Tepat Guna|2
    DS234540|Perencanaan Pembangunan|2
    #6 18
    DS234641|Kerja Praktek Terintegrasi|3
    DS234642|Metode Penulisan Ilmiah|2
    DS234643|Kewirausahaan Sosial|3
    DS234644|Pelibatan Masyarakat Perspektif Lintas Disiplin|3
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    #!6 ${TI_WAJIB}
    #7 8
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    #!7 ${TI_WAJIB}
    #8 6
    DS234801|Tugas Akhir / Skripsi|6
    #!8 ${TI_WAJIB}
    #P
    DS234645|Manajemen Keuangan Daerah|2
    DS234746|Kajian Agraria|2
    DS234748|Sosiologi Ekonomi|2
    DS234749|Manajemen Sumber Daya Manusia|2
    DS234750|Manajemen Pariwisata dan Lingkungan|2
    DS234758|Komunikasi Antar Budaya|3
    DS234747|Perdagangan dan Keuangan Global|2
    DS234751|Pariwisata dan Identitas Budaya|2
    DS234754|Perencanaan Tata Ruang Maritim dan Pengembangan Kelautan|2
    DS234755|Ekonomi Politik|2
    DS234759|Isu-isu Keberterimaan Teknologi dan Dimensi Budaya|3
    DS234752|Pengelolaan Budaya Maritim|2
    DS234753|Manajemen Inovasi|2
    DS234756|Isu-isu Kontemporer dalam Keadilan Sosial|2
    DS234757|Organisasi dan Kepemimpinan|2`);

  /* ---------- FKK ---------- */
  const MEDIS = '~Handbook juga mencatat versi “di Bidang Medis”, SKS-nya sama.';
  const DOKTER = prodi('dokter', 'Kedokteran', hb('F47AC10B-58CC-4372-A567-0E02B2C3D479'), 'Kedokteran punya peraturan akademik sendiri. Cek lagi batas hurufnya.', `
    #1 20
    KK234101|Biologi Kedokteran|2
    KK234102|Anatomi Manusia|5
    KK234103|Histologi|3
    KK234104|Scientific Enquiry and Evidence-Based Medicine|2
    KK234105|Etik dan Profesionalisme|2
    UG23490X|Agama|2
    UG234912|Bahasa Indonesia|2
    UG234914|Bahasa Inggris|2
    #2 20
    KK234201|Fisiologi Kedokteran|5
    KK234202|Biokimia Kedokteran|4
    KK234203|Keterampilan Klinis A|3
    KK234301|Mikrobiologi Klinik|2
    KK234302|Parasitologi Klinik|2
    UG234911|Pancasila|2
    UG234913|Kewarganegaraan|2
    #3 18
    KK234204|Teknologi Kedokteran|2
    KK234303|Patologi Anatomi|2
    KK234304|Patologi Klinik|2
    KK234305|Farmakologi Klinik dan Terapi|4
    KK234307|Ilmu Kesehatan Masyarakat dan Kedokteran Pencegahan 1|3
    KK234308|Keterampilan Klinis B|3
    KK234310|Kegawatdaruratan Dasar|2
    #4 19
    KK234205|Data Sains Kedokteran|2
    KK234306|Proposal Penelitian|3
    KK234401|Blok Kardiovaskular|5
    KK234402|Blok Respirasi|5
    KK234404|Blok Tumbuh Kembang|4
    #5 20
    KK234501|Blok Reproduksi|5
    KK234502|Blok Urinari|5
    KK234503|Blok Endokrin|4
    KK234504|Keterampilan Klinis C|3
    KK234604|Ilmu Kesehatan Masyarakat dan Kedokteran Pencegahan 2|3
    #6 21
    KK234601|Blok Indra|5
    KK234602|Blok Muskuloskeletal|5
    KK234603|Blok Neuropsikiatri|5
    KK234704|Sistem Pelayanan Kesehatan|3
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3|${MEDIS}
    #7 20
    KK234701|Blok Infeksi Tropis|5
    KK234702|Blok Gastro-Intestinal|5
    KK234703|Blok Hemato-Imunologi|5
    KK234705|Blok Kegawatdaruratan Lanjut|3
    UG234915|Kewirausahaan Berbasis Teknologi|2|${MEDIS}
    #8 15
    KK234801|Keterampilan Klinis Komprehensif|2
    KK234802|Forensik dan Hukum Kedokteran|2
    KK234803|Agama dan Aplikasinya|2
    KK234804|Penulisan Skripsi dan Publikasi Ilmiah|5
    -|Pilihan 1|4
    #P
    KK234805|Fabrikasi Digital untuk Kedokteran|4
    KK234806|Nanomedicine|4
    KK234807|Herbal Medicine|4
    KK234808|Tuberculosis|4
    KK234809|Biomolekuler|4`);
  DOKTER.aturanSendiri = true; // Pertor 26/2024, bukan 33/2025: tanpa tab evaluasi, batas SKS, dan syarat cum laude

  const MEDTECH = prodi('medtech', 'Teknologi Kedokteran', 'https://www.its.ac.id/medtech/akademik/kurikulum-dan-handbook/', '', `
    #1 18
    KT234101|Anatomi|3
    KT234102|Biologi Kedokteran|3
    KT234103|Pengantar Elektronika Medis|3
    SF234103|Fisika Mekanika|3
    SK234102|Kimia|3
    SM234101|Kalkulus 1|3
    #2 18
    KT234201|Pengantar Penulisan Karya Ilmiah|2
    KT234202|Fisiologi Kedokteran|3
    KT234203|Elektronika Digital|3
    KT234204|Algoritma dan Pemrograman Komputer|3
    KT234205|Pengantar Teknologi Kedokteran|2
    KT234206|Statistika|2
    SF234203|Fisika Listrik dan Magnet|3
    #3 21
    KT234301|Desain Teknologi Berbantu Komputer untuk Medis|3
    KT234303|Pengantar Sistem Internet of Things|3
    KT234304|Pengantar Biomekanik|3
    KT234305|Telinga dan Pendengaran|3
    KT234306|Pengolahan Sinyal Biomedik|3
    KT234307|Manajemen Data|3
    KT234308|Teknologi Pencitraan Medis|3
    #4 21
    KT234401|Teknologi dalam Ilmu Kedokteran Medik|3
    KT234402|Teknologi pada Bidang Keperawatan|3
    KT234403|Critical and Design Thinking|3
    KT234404|Pemrograman Perangkat Bergerak|3
    KT234405|Sistem Tertanam pada Teknologi Kedokteran|3
    KT234406|Ilmu Data Medis|3
    KT234407|Desain Teknologi Difabel dan Alat Bantu|3
    #5 21
    KT234501|Teknologi dalam Ilmu Kedokteran Bedah|3
    KT234502|Komunikasi Data Medis|3
    KT234503|Interaksi Pasien dengan Teknologi Kedokteran|3
    KT234505|Pembelajaran Mesin untuk Data Medis|3
    KT234506|Purwarupa Cepat untuk Alat Kesehatan|3
    KT234507|Visualisasi Data Medis|3
    KT234508|Desain Teknologi Kesehatan|3
    #6 21
    KT234601|Metode Penelitian Teknologi Kedokteran|2
    KT234602|Magang|3
    UG23490X|Agama|2
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    -|Pilihan 1|3
    -|Pilihan 2|3
    -|Pilihan 3|3
    #7 20
    KT234701|Sistem Informasi Manajemen Rumah Sakit|3
    KT234702|Tatalaksana Klinis dan Rintisan Bisnis Digital|3
    UG234911|Pancasila|2
    UG234912|Bahasa Indonesia|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    -|Pilihan 4|3
    -|Pilihan 5|3
    #8 4
    KT234801|Tugas Akhir|4
    #P
    KT234610|Penggalian Data Medis|3
    KT234611|Desain Teknologi untuk Pembelajaran|3
    KT234612|Pemrograman Unmanned Aerial Vehicle (UAV)|3
    KT234613|Sistem Monitoring Elektronik Kesehatan|3
    KT234614|Big Data dalam Kesehatan|3
    KT234615|Animasi Komputer untuk Aplikasi Medis|3
    KT234616|Pemrograman Web untuk Aplikasi Medis|3
    KT234617|Komputasi Biomekanika|3
    KT234620|Teknologi untuk Lansia|3
    KT234622|Prostesis Auditori|3
    KT234718|Biomekanika Olahraga|3
    KT234719|Rehabilitasi Medik|3
    KT234721|Robotika untuk Kedokteran|3
    KT234723|Pemodelan Kadaver Buatan|3`);

  /* ---------- FAKULTAS VOKASI ---------- */
  // Magang dipilih salah satu: 14, 17, atau 20 SKS. Dipakai yang membuat totalnya 144.
  const MAGANG = '~Ada juga paket magang dengan SKS lain. Ubah kalau punyamu beda.';
  const LOGISTIK = prodi('logistik', 'Analitika Logistik Terapan', hb('63F4CE53-17D4-4339-A83E-87E4461FEA36'), '', `
    #1 17
    UG23490X|Agama|2
    VA231101|Algoritma dan Pemrograman|3
    VA231102|Pengantar Analitika Data|3
    VA231103|Pengantar Sistem Logistik|3
    VW231901|Matematika|3
    VW231902|Fisika Terapan|3
    #2 19
    UG234911|Pancasila|2
    VA231204|Pemrograman Web|3
    VA231205|Teknik Pengukuran Kerja|2
    VA231206|Riset Operasi I|3
    VA231207|Aljabar Linear|3
    VA231208|Sistem Produksi|3
    VW231903|Kimia Terapan|3
    #3 20
    UG234913|Kewarganegaraan|2
    VA231310|Pemrograman Basis Data|3
    VA231311|Teknik Sampling dan Survey|3
    VA231312|Riset Operasi II|3
    VA231313|Teknik Regresi|3
    VA231314|Sistem Pengadaan dan Persediaan|3
    VA231315|Sistem Distribusi Logistik|3
    #4 20
    UG234912|Bahasa Indonesia|2
    VA231416|Komputasi Analitika|3
    VA231417|Manajemen Perawatan dan Analitika Keandalan|3
    VA231418|Teknik Peramalan|3
    VA231419|Teknik Rancangan Percobaan|3
    VA231420|Sistem Pergudangan|3
    VA231421|Sistem Transportasi Logistik|3
    #5 20
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    VA231522|Eksplorasi dan Visualisasi Data|3
    VA231523|Teknik Multivariat|3
    VA231524|Teknik Analitika Preskriptif dan Simulasi|3
    VA231525|Manajemen Rantai Pasok|3
    VA231526|Bisnis Logistik Retail|2
    VA231527|Analisis Biaya Logistik|3
    #6 16
    UG234914|Bahasa Inggris|2
    VA231628|Analitika Data Teks|2
    VA231629|Pembelajaran Mesin dan Kecerdasan Buatan|3
    VA231631|Riset dan Analitika Pemasaran|3
    VA231632|Bisnis Logistik Agro dan Pangan|2
    VA231633|Manajemen Ekspor dan Impor|2
    VA231634|Analitika Data Spasial|2
    #7 15
    UG234915|Kewirausahaan Berbasis Teknologi|2
    VA231630|Kapita Selekta|2
    VA231735|Manajemen Mutu dan K3L|3
    VA231736|Bisnis Logistik Jasa|2
    VA231737|Proyek Akhir|6
    #8 17
    VW231907|Magang|17|${MAGANG}`);

  const STATBIS = prodi('statbis', 'Statistika Bisnis', hb('453C9122-2D78-46AC-9782-81F10687A568'), '', `
    #1 17
    UG23490X|Agama|2
    VS231101|Peluang Terapan|3
    VS231102|Algoritma dan Pemrograman|3
    VS231103|Pengantar Ekonomi dan Bisnis|3
    VW231901|Matematika|3
    VW231902|Fisika Terapan|3
    #2 19
    UG234911|Pancasila|2
    VS231207|Pengantar Statistika Bisnis|3
    VS231208|Vektor dan Matrik|3
    VS231209|Pemrograman Web|3
    VS231210|Industri dan Lembaga Keuangan|2
    VS231211|Riset Operasi|3
    VW231903|Kimia Terapan|3
    #3 19
    UG234912|Bahasa Indonesia|2
    VS231314|Rancangan Percobaan|3
    VS231315|Teknik Pengambilan Sampel|3
    VS231316|Manajemen Basis Data|3
    VS231318|Statistika Ofisial|2
    VS231319|Pengantar Teknik Sistem dan Industri|3
    VS231424|Manajemen Keuangan|3
    #4 19
    UG234913|Kewarganegaraan|2
    VS231317|Matematika Keuangan|3
    VS231421|Metode Regresi|3
    VS231422|Statistika Non Parametrik|2
    VS231423|Komputasi Statistika|3
    VS231425|Pengendalian Kualitas Statistik|4
    VS231426|Teknik Pengukuran Produktivitas|2
    #5 19
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    VS231528|Metode Multivariat|3
    VS231529|Pemodelan Data Kategori|2
    VS231530|Eksplorasi dan Visualisasi Data|3
    VS231531|Metode Peramalan Bisnis|3
    VS231532|Manajemen Investasi dan Portofolio|2
    VS231533|Manajemen Rantai Pasok|3
    #6 18
    VS231635|Metode Data Tidak Terstruktur|2
    VS231636|Proyek Analitik|2
    VS231637|Metode Data Waktu Hidup|2
    VS231638|Metode Riset Sosial dan Bisnis|4
    VS231639|Ekonometrika|3
    VS231640|Manajemen Risiko|2
    VW231904|Rekayasa Teknologi Cerdas|3
    #7 17
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    VS231742|Pembelajaran Mesin|3
    VS231743|Proyek Akhir|6
    VS231744|Dasar-dasar Appraisal|2
    VS231745|Manajemen Mutu|2
    #8 17
    VW231907|Magang|17|${MAGANG}
    #P
    VS231849|Manajemen K3 dan Lingkungan|2
    VS231850|Kuliah Kerja Nyata Tematik|3
    VS231851|Kerja Praktek|2`);

  const INFRA = prodi('infra', 'Teknik Infrastruktur Sipil', hb('EB5FA1D7-C62C-43AF-8793-EDF01AFE234A'), '', `
    #1 19
    UG234911|Pancasila|2
    VC231101|Gambar Teknik|2
    VC231102|Pemetaan|3
    VC231103|Mekanika Teknik Statis Tertentu|3
    VW231901|Matematika|3
    VW231902|Fisika Terapan|3
    VW231903|Kimia Terapan|3
    #2 17
    UG23490X|Agama|2
    VC231204|Mekanika Tanah|3
    VC231205|Gambar Teknik dengan Komputer|2
    VC231206|Praktikum Pemetaan|2
    VC231207|Mekanika Bahan|2
    VC231208|Teknologi Beton dan Bahan Bangunan|2
    VC231209|Rekayasa Lalu Lintas dan Perkerasan Jalan|4
    #3 20
    UG234913|Kewarganegaraan|2
    VC231310|Mekanika Teknik Statis Tak Tentu|2
    VC231311|Desain Elemen Struktur Beton|2
    VC231312|Desain Elemen Struktur Baja|2
    VC231313|Dinamika Struktur dan Rekayasa Kegempaan|2
    VC231314|Analisa Struktur Bangunan Sipil dan BIM 3D|4
    VC231315|Geometrik Jalan Raya|3
    VC231316|Rekayasa Pondasi|3
    #4 21
    UG234912|Bahasa Indonesia|2
    VC231417|Rekayasa Struktur Gedung Beton|2
    VC231418|Rekayasa Struktur Bangunan Baja|2
    VC231419|Teknologi Pelaksanaan dan Alat Berat Konstruksi|4
    VC231420|Struktur Komposit|2
    VC231421|Durabilitas dan Degradasi Material Bangunan|2
    VC231422|Manajemen Konstruksi dan RAB|4
    VW231904|Rekayasa Teknologi Cerdas|3
    #5 20
    UG234914|Bahasa Inggris|2
    VC231523|Rekayasa Jembatan|3
    VC231524|Struktur Beton Pracetak dan Pratekan|4
    VC231525|Evaluasi dan Rehabilitasi Struktur Bangunan Sipil|4
    VC231526|SMK3L|3
    VC231527|Desain Gedung Beton dan Baja|4
    #6 20
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    VC231628|Rekayasa Dermaga|3
    VC231629|Rekayasa Bangunan Gedung Tinggi|2
    VC231630|Rekayasa Jembatan Bentang Panjang|2
    VC231631|Desain Evaluasi dan Rehabilitasi Struktur Bangunan Sipil|3
    VC231835|Aspek Hukum dalam Industri Konstruksi|2
    VC231836|Manajemen Pengelolaan Bangunan Sipil|3
    #7 17
    VC231733|Penulisan Laporan Teknik|3
    VW231905|Magang|14|${MAGANG}
    #8 10
    VC231632|Proyek DED Jembatan|4
    VC231834|Proyek Akhir|6`);

  const OTOMASI = prodi('otomasi', 'Teknologi Rekayasa Otomasi', hb('034ABE53-94C4-455F-A23A-0143A9B0F8DC'), '', `
    #1 18
    UG23490X|Agama|2
    VE230101|Probabilitas dan Statistik|2
    VE230102|Material Listrik dan Elektronika|2
    VE230103|Rangkaian dan Pengukuran Listrik|6
    VE230104|Rangkaian Digital|3
    VW230101|Matematika|3
    #2 18
    VE230205|Listrik Magnet|3
    VE230206|Rangkaian Elektronika|4
    VE230207|Algoritma dan Pemrograman|2
    VE230208|Analisis Sinyal dan Sistem|3
    VW230202|Fisika Terapan|3
    VW230203|Kimia Terapan|3
    #3 20
    UG234911|Pancasila|2
    UG234913|Kewarganegaraan|2
    VE230309|Mesin Listrik dan Kontrol Gerak|4
    VE230310|Mikroprosesor dan Sistem Embedded|5
    VE230311|Instrumentasi Industri|3
    VE230312|Proyek 1: Desain Sistem Kontrol|4
    #4 19
    VE230413|Metode Numerik|2
    VE230414|Pengolahan Citra Digital|3
    VE230415|Sistem Kontrol Proses|3
    VE230416|DCS dan SCADA|3
    VE230417|PLC dan Aplikasinya|4
    VE230418|Proyek 2: Bengkel Otomasi Industri|4
    #5 18
    UG234912|Bahasa Indonesia|2
    VE230519|Optimasi Industri|3
    VE230520|Teknik Perawatan dan Perbaikan|3
    VE230521|Sistem Kendaraan Cerdas|3
    VE230522|Proyek 3: Robotika Industri|4
    VW230504|Rekayasa Teknologi Cerdas|3
    #6 19
    VE230623|Standar, Regulasi dan Keselamatan Kerja|2
    VE230624|Manajemen Kualitas Terpadu|3
    VW230605|Proyek Industri: Magang|14|${MAGANG}
    #7 18
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    VE230725|Sistem Kontrol Lanjut|3
    VE230726|Industrial Internet of Things|4
    VE230727|Proyek 4: Digitalisasi Industri|4
    #8 14
    VE230828|Ergonomi Industri|3
    VE230829|Manajemen Proyek|3
    VE230830|Strategi Pemasaran Produk|2
    VE230831|Proyek Akhir|6
    #P
    UG234917|Kuliah Kerja Nyata Tematik|3`);

  const INSTRUMENTASI = prodi('instrumentasi', 'Teknologi Rekayasa Instrumentasi', hb('67CD7E82-4860-4412-ACCF-463239B68EA1'), '', `
    #1 19
    UG234911|Pancasila|2
    VI231101|Pengantar Teknik Instrumentasi|2
    VI231102|Dasar Sistem Instrumentasi|3
    VI231103|Rangkaian Listrik|3
    VW231901|Matematika|3
    VW231902|Fisika Terapan|3
    VW231903|Kimia Terapan|3
    #2 19
    UG23490X|Agama|2
    VI231204|Teknologi Sensor dan Transmitter|3
    VI231205|Standard dan Kode|2
    VI231206|Elektronika Analog|3
    VI231207|Matematika Terapan|3
    VI231208|Algoritma dan Pemrograman|3
    VI231209|Mekanika Fluida Terapan|3
    #3 19
    UG234913|Kewarganegaraan|2
    VI231310|Teknik Pengukuran|3
    VI231311|Teknik Kalibrasi|3
    VI231312|Elektronika Digital|3
    VI231313|Dinamika Sistem|2
    VI231314|Sistem Pengolahan Sinyal|3
    VI231315|Termodinamika Terapan|3
    #4 20
    UG234912|Bahasa Indonesia|2
    VI231416|Menggambar Instrumentasi|3
    VI231417|Teknik Otomasi|3
    VI231418|Interkoneksi Sistem Instrumentasi|3
    VI231419|Teknologi Aktuator|3
    VI231420|Pemrograman Kontroller|3
    VI231421|Perpindahan Panas|3
    #5 17
    UG234914|Bahasa Inggris|2
    VI231522|Sistem Kontrol Terdistribusi|3
    VI231523|Reliability, Availability, & Maintainability|3
    VI231524|Process Safety|3
    VI231525|Sistem Instrumentasi Industri|3
    VI231526|Teknologi IoT|3
    #6 19
    UG234915|Kewirausahaan Berbasis Teknologi|2
    VI231627|Engineering Commissioning|3
    VI231628|Predictive Maintenance|3
    VI231629|Proposal Proyek Akhir|2
    VI231630|Rotating Equipment|3
    VI231631|Perancangan Sistem Kontrol dan Proses|3
    VW231904|Rekayasa Teknologi Cerdas|3
    #7 17
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    VI231732|Troubleshooting|3
    VI231733|Proyek Akhir|6
    VI231734|SCADA|3
    VI231735|Kapita Selekta Industri|2
    #8 14
    VW231905|Magang|14|${MAGANG}
    #P
    UG234917|Kuliah Kerja Nyata Tematik|3`);

  const KIMIAINDUSTRI = prodi('kimiaindustri', 'Teknologi Rekayasa Kimia Industri', hb('C13BB265-634C-4BE6-BBC6-9BB693B9B0F8'), '', `
    #1 18
    UG23490X|Agama|2
    VK231101|Kimia Analisa|4
    VK231102|Pengenalan Teknik Kimia Industri|3
    VW231901|Matematika|3
    VW231902|Fisika Terapan|3
    VW231903|Kimia Terapan|3
    #2 18
    UG234911|Pancasila|2
    VK231201|Dasar-Dasar Proses|2
    VK231202|Kimia Organik|4
    VK231203|Matematika Teknik Kimia 1|2
    VK231204|Neraca Massa|3
    VK231205|Mikrobiologi Industri|3
    VK231206|Program Komputer|2
    #3 20
    UG234912|Bahasa Indonesia|2
    VK231301|Matematika Teknik Kimia 2|3
    VK231302|Mekanika Fluida dan Partikel|4
    VK231303|Termodinamika Teknik Kimia|3
    VK231304|Neraca Energi|3
    VK231305|Bahan Konstruksi dan Korosi|3
    VK231306|Keselamatan Kesehatan Kerja dan Lingkungan|2
    #4 18
    UG234913|Kewarganegaraan|2
    VK231401|Perpindahan Panas dan Peralatan|4
    VK231402|Teknik Reaksi Kimia 1|2
    VK231403|Statistika Pengendalian Mutu|3
    VK231404|Teknik Tenaga Listrik|2
    VK231405|Bioteknologi Industri|3
    VK231406|Proyek Inovasi 1|2
    #5 19
    UG234914|Bahasa Inggris|2
    VK231501|Proses Pemisahan dan Peralatan|4
    VK231502|Teknik Reaksi Kimia 2|2
    VK231503|Bejana dan Alat Penukar Panas|3
    VK231504|Teknologi Material|3
    VK231505|Pengolahan Limbah Industri|3
    VK231506|Proyek Inovasi 2|2
    #6 19
    UG234915|Kewirausahaan Berbasis Teknologi|2
    VK231601|Instrumen Pengendalian Proses|4
    VK231602|Sistem Utilitas Pabrik|3
    VK231603|Transport Phenomena|2
    VK231604|Sintesa Proses|3
    VK231605|Keselamatan Pabrik Kimia|2
    VK231606|Proyek Inovasi 3|3
    #7 18
    VK231701|Teknik Komunikasi Lanjut|2
    VK231702|Manajemen Operasi|2
    VW231905|Magang|14|${MAGANG}
    #8 14
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    VK231801|Ekonomi Teknik|2
    VK231802|Proyek Akhir|6
    VW231904|Rekayasa Teknologi Cerdas|3`);

  const KONVERSI = prodi('konversi', 'Teknologi Rekayasa Konversi Energi', hb('8BB97C0E-E1DF-488D-8031-85114780514F'), '', `
    #1 18
    UG234914|Bahasa Inggris|2
    VN231101|Menggambar Teknik|3
    VN231102|Ilmu Bahan|2
    VN231103|Statika|2
    VN231104|Pengukuran Teknik|3
    VW231901|Matematika|3
    VW231902|Fisika Terapan|3
    #2 18
    UG234912|Bahasa Indonesia|2
    VN231205|Menggambar Mesin|3
    VN231206|Bahan Teknik|2
    VN231207|Termodinamika|3
    VN231208|Kinematika dan Dinamika|3
    VN231209|Mekanika Kekuatan Material|2
    VW231903|Kimia Terapan|3
    #3 20
    VN231310|Computer Aided Drawing|3
    VN231311|Mekanika Fluida|3
    VN231312|Perpindahan Panas|3
    VN231313|Elemen Mesin 1|3
    VN231314|Mekatronika|3
    VN231315|Proses Manufaktur|3
    VN231316|Mesin-mesin Listrik|2
    #4 20
    VN231417|Teknik Otomotif 1|3
    VN231418|Pendingin dan AC|3
    VN231419|Elemen Mesin 2|3
    VN231420|Pompa|3
    VN231421|Sistem Hidrolik|3
    VN231422|Energi Baru Terbarukan 1|3
    VN231423|K3L|2
    #5 20
    VN231524|Energi Baru Terbarukan 2|3
    VN231525|Teknik Otomotif 2|3
    VN231526|Kompresor|3
    VN231527|Sistem Pneumatik|3
    VN231528|Teknik & Manajemen Perawatan|3
    VN231529|Turbin|2
    VN231530|Green Vehicle|3
    #6 19
    UG234915|Kewirausahaan Berbasis Teknologi|2
    VN231631|Manajemen Proyek dan Etika|3
    VW231905|Magang|14|${MAGANG}
    #7 17
    UG234911|Pancasila|2
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    VN231732|Boiler|2
    VN231733|Metode Komputasi|3
    VN231734|Sistem Pengendalian Mesin|3
    VN231736|Penulisan Ilmiah|2
    #8 12
    UG23490X|Agama|2
    VN231735|Piping and Instrumentation Diagram|2
    VN231837|Proyek Akhir|5
    VW231904|Rekayasa Teknologi Cerdas|3`);

  const MANUFAKTUR = prodi('manufaktur', 'Teknologi Rekayasa Manufaktur', hb('96694983-0508-46A3-B669-2EEF9AB3F1FC'), '', `
    #1 18
    UG23490X|Agama|2
    VM231101|Menggambar Teknik|3
    VM231102|Statika|2
    VM231103|Ilmu Bahan|2
    VM231104|Proses Manufaktur 1|3
    VW231901|Matematika|3
    VW231902|Fisika Terapan|3
    #2 18
    UG234914|Bahasa Inggris|2
    VM231205|Menggambar Mesin dan CAD|3
    VM231206|Mekanika Kekuatan Material|2
    VM231207|Bahan Teknik|3
    VM231208|Termodinamika|2
    VM231209|Proses Manufaktur 2|3
    VW231903|Kimia Terapan|3
    #3 17
    UG234912|Bahasa Indonesia|2
    VM231310|Metrologi dan Standarisasi|2
    VM231311|Mekanika Fluida|2
    VM231312|Kinematika-Dinamika|3
    VM231313|Elemen Mesin 1|3
    VM231314|MK3L|2
    VM231315|CAD-CAE|3
    #4 19
    UG234911|Pancasila|2
    VM231416|Statistika Industri|2
    VM231417|Mekatronika|3
    VM231418|Mekanika Getaran|3
    VM231419|Elemen Mesin 2|3
    VM231420|Pemesinan Non Konvensional|3
    VM231421|Menggambar Mesin dan CAD Lanjut|3
    #5 20
    VM231522|Pesawat Pengangkat|2
    VM231523|Teknologi Pembentukan|3
    VM231524|Teknologi Pengecoran|3
    VM231525|Teknologi Pengelasan|3
    VM231526|Teknik dan Manajemen Perawatan|3
    VM231527|Perencanaan Produk dan Ekonomika Teknik|3
    VW231904|Rekayasa Teknologi Cerdas|3
    #6 20
    VM231628|Instrumentasi dan Otomasi Manufaktur|3
    VM231629|Manajemen Operasional, Perencanaan Produksi dan Pengendalian Persediaan|3
    VW231905|Magang|14|${MAGANG}
    #7 18
    VM231730|Sistem Pengendalian|2
    VM231731|Tool Design|3
    VM231732|Pneumatik dan Hidrolik|3
    VM231733|Perlakuan Panas|3
    VM231734|CNC|3
    VM231735|Penulisan Ilmiah|2
    VM231736|Manufaktur Aditif|2
    #8 14
    UG234913|Kewarganegaraan|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    VM231837|CAD-CAM|2
    VM231838|Proyek Akhir|5`);

  // Fakultas Teknologi Kelautan. Susunan slot pilihan ikut halaman prodi, kecuali Teknik Lepas Pantai (lihat README).
  const KELAUTAN = prodi('kelautan', 'Teknik Kelautan', 'https://www.its.ac.id/tkelautan/en/bachelor-degree/', '', `
    #1 18
    MO234101|Pengantar Teknologi Kelautan|2
    MO234102|Statistik|2
    MO234103|Biologi Kelautan|2
    MO234104|Ilmu Bahan dan Teknologi Mekanik|3
    SF234103|Fisika Mekanika|3
    SK234102|Kimia|3
    SM234101|Kalkulus 1|3
    #2 18
    MO234201|Mekanika Fluida|3
    MO234202|Analisis Struktur 1|3
    MO234203|Oseanografi 1|3
    MO234204|Teori Bangunan Apung|3
    SF234203|Fisika Listrik dan Magnet|3
    SM234201|Kalkulus 2|3
    #3 21
    MO234301|Matematika Rekayasa|3
    MO234302|Fisika Gelombang Laut|3
    MO234303|Oseanografi 2|3
    MO234304|Mekanika Tanah dan Pondasi|4
    MO234305|Struktur Pelindung Pantai|3
    MO234306|Analisis Struktur 2|3
    MO234307|Perancangan Dasar Bangunan Apung|2
    #4 20
    MO234401|Dinamika Struktur|3
    MO234402|Hidrodinamika Bangunan Laut|3
    MO234403|Teknologi Migas dan Sumber Daya Kelautan|3
    MO234404|Teknik dan Manajemen Pelabuhan|3
    MO234405|Konstruksi Bangunan Laut|3
    MO234406|Analisis Risiko dan Keandalan|2
    MO234407|Perancangan Bangunan Laut Terpancang|3
    #5 21
    MO234501|Ekonomi Teknik dan Manajemen Proyek|3
    MO234502|Teknologi Produksi dan Perawatan Bangunan Laut|3
    MO234503|Pengelolaan Wilayah Pesisir dan Pulau-pulau Kecil Terpadu|3
    MO234504|Sistem Konversi Energi Laut|3
    MO234505|Teknologi dan Inspeksi Las|3
    MO234506|Perancangan Pipa Laut|3
    MO234507|Perancangan Bangunan Laut Terapung|3
    #6 21
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    MO234601|Metodologi Penelitian|3
    MO234602|Sistem Operasi dan K3 Kelautan|3
    MO234603|Perencanaan Sistem Infrastruktur Kelautan|3
    MO234604|Riset Operasi dan Optimasi|3
    -|Pilihan 1|3
    #7 20
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234914|Bahasa Inggris|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    MO234701|Kerja Praktek|2
    -|Pilihan 2|3
    -|Pilihan 3|3
    -|Pengayaan|3
    #8 5
    MO234801|Tugas Akhir|5
    #P
    MO234711|Pemodelan Fisik dan Eksperimen|3
    MO234712|Sistem Tambat Bangunan Apung|3
    MO234713|Tahanan dan Sistem Penggerak|3
    MO234714|Pemodelan Dinamika Fluida|3
    MO234721|Korosi Bangunan Laut|3
    MO234722|Perancangan Berbasis Resiko|3
    MO234723|Teknologi dan Manajemen Galangan|3
    MO234724|Rekayasa dan Pekerjaan Bawah Air|3
    MO234725|Manajemen Industri Kelautan|3
    MO234726|Teknologi Instrumentasi Kelautan|3
    MO234727|Perencanaan Bisnis dan Teknopreneurship Lanjut|3
    MO234731|Teknologi dan Struktur Beton|3
    MO234732|Perancangan Struktur Baja|3
    MO234733|Teori Pelat dan Cangkang|3
    MO234734|Rekayasa Struktur Laut Dalam|3
    MO234735|Kelelahan dan Mekanika Kepecahan|3
    MO234741|Penginderaan Jauh dan Sistem Informasi Geografi|3
    MO234742|Mekanika Transportasi Sedimen|3
    MO234743|Lapis Batas Turbulen dan Pemodelan|3
    MO234744|Pengerukan dan Reklamasi|3
    MO234745|Mekanika Saluran Terbuka dan Muara|3
    MO234751|Teknologi Ocean Outfall|3
    MO234752|Pencemaran Laut|3
    MO234753|Manajemen Bencana|3
    MO234754|Geologi dan Geofisika Laut|3
    MO234755|Standar dan Inspeksi Kelautan|3
    MO234756|Survey dan Analisa Hidro-oseanografi|3
    MO234757|Geofisika Pantai|3`);

  const LEPASPANTAI = prodi('lepaspantai', 'Teknik Lepas Pantai', 'https://its.ac.id/tkelautan/wp-content/uploads/sites/40/2018/08/Kurikulum-2023_Prodi-S1-TLP.pdf', '', `
    #1 18
    MP234101|Pengantar Teknologi Kelautan|2
    MP234102|Oseanografi|3
    MP234103|Mekanika Teknik 1|3
    SF234102|Fisika Mekanika|4
    SK234102|Kimia|3
    SM234101|Kalkulus 1|3
    #2 18
    MP234204|Teori Bangunan Lepas Pantai 1|2
    MP234205|Ilmu Bahan Teknik|2
    MP234206|Mekanika Fluida|3
    MP234207|Pengantar Rekayasa Bawah Laut|2
    MP234208|Mekanika Teknik 2|3
    SF234203|Fisika Listrik dan Magnet|3
    SM234201|Kalkulus 2|3
    #3 21
    MP234310|Statistika|3
    MP234311|Hidrodinamika Lepas Pantai 1|3
    MP234312|Teori Bangunan Lepas Pantai 2|3
    MP234313|Teknologi Pengelasan dan Inspeksi Bangunan Lepas Pantai|4
    MP234314|Teknologi Reservoir|3
    MP234315|Geoteknik Lepas Pantai 1|3
    MP234316|Riset Operasi dan Optimasi|2
    #4 20
    MP234417|Korosi Bangunan Laut|2
    MP234418|Geoteknik Lepas Pantai 2|3
    MP234419|Desain Pipa Bawah Laut 1|3
    MP234420|Dinamika Struktur|3
    MP234421|Metode Numerik|3
    MP234422|Hidrodinamika Lepas Pantai 2|3
    MP234423|Perancangan Dasar Bangunan LP Terapung|3
    #5 21
    MP234524|Ekonomi Teknik dan Manajemen Proyek|2
    MP234525|Desain dan Konstruksi Bangunan LP Terpancang|3
    MP234526|Metode Elemen Hingga|3
    MP234527|Kekuatan Bangunan LP|3
    MP234528|Keandalan dan Integritas Struktur Lepas Pantai|2
    MP234529|Metode Penelitian dan Penulisan Ilmiah|2
    MP234530|Desain dan Konstruksi Bangunan LP Terapung|3
    MP234531|Sistem Operasi Lepas Pantai|3
    #6 21
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    MP234632|Kelelahan dan Kepecahan Struktur Lepas Pantai|3
    MP234633|Proyek Desain Struktur Terpancang LP|3
    MP234634|Desain dan Dinamika Sistem Tambat|3
    -|Pilihan 1|3
    #7 20
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234914|Bahasa Inggris|2
    MP234735|Kerja Praktek|2
    MP234736|Proyek Desain Struktur Terapung LP|3
    MP234737|Pengayaan|3
    -|Pilihan 2|3
    -|Pilihan 3|3
    #8 5
    MP234838|Tugas Akhir|5
    #P
    MP234639|Teknologi Pembongkaran BLP dan Restorasi Lingkungan|3
    MP234640|Desain Berbasis Peluang dan Resiko|3
    MP234641|Desain Struktur Lepas Pantai Terpancang Minimum|3
    MP234642|Teori Plat dan Cangkang|3
    MP234643|Hidrodinamika Eksperimen|3
    MP234644|Rekayasa Struktur Laut Dalam|3
    MP234645|Tahanan dan Sistem Penggerak|3
    MP234646|Sains Data dan Analisis Data Besar|3
    MP234647|Sistem Kendali Jarak Jauh dan Autonomous Lepas Pantai|3
    MP234648|Penginderaan Jauh, Optik dan Akustik Bawah Air|3
    MP234749|Geologi Laut|3
    MP234750|Desain Pipa Bawah Laut 2|3
    MP234751|Manajemen Bencana Kelautan|3
    MP234752|Teknologi Inspeksi Bawah Laut|3
    MP234753|Korosi dan Teknologi Perlindungan Lanjut|3
    MP234754|Teknologi Produksi BLP|3`);

  const PERKAPALAN = prodi('perkapalan', 'Teknik Perkapalan', 'https://www.its.ac.id/tkapal/wp-content/uploads/sites/38/2018/03/00.-Dokumen-Kurikulum-PSSTP-ITS_20230522-Hasil-setelah-Review-9-Mei.pdf', '', `
    #1 18
    MN234101|Statika dan Dinamika|3
    MN234102|Ilmu Material|3
    MN234103|Gambar Teknik|3
    MN234104|Pengantar Teknologi Kelautan|2
    SF234102|Fisika Mekanika|4
    SM234101|Kalkulus 1|3
    #2 18
    MN234201|Fisika Fluida|3
    MN234202|Teori Bangunan Kapal 1|3
    MN234203|Mekanika Teknik 1|3
    SF234203|Fisika Listrik dan Magnet|3
    SK234102|Kimia|3
    SM234201|Kalkulus 2|3
    #3 21
    MN234301|Kalkulus 3|3
    MN234302|Statistika dan Probabilitas|2
    MN234303|Teori Bangunan Kapal 2|4
    MN234304|Teori Desain Kapal|4
    MN234305|Mekanika Teknik 2|2
    MN234306|Struktur dan Kekuatan Kapal 1|4
    MN234307|Hambatan Kapal|2
    #4 20
    MN234401|Pemrograman Komputer|2
    MN234402|Teknik Sistem dan Digital Dasar|2
    MN234403|Struktur dan Kekuatan Kapal 2|3
    MN234404|Propulsi Kapal|2
    MN234405|Teknologi dan Inspeksi Pengelasan|4
    MN234406|Sistem dan Permesinan Kapal|4
    MN234407|Desain Kapal|3
    #5 20
    MN234501|Desain Konstruksi Kapal|3
    MN234502|Peraturan Statutori|3
    MN234503|Dinamika Kapal|4
    MN234504|Metode Elemen Hingga|3
    MN234505|Teknologi dan Manajemen Produksi Kapal|4
    MN234506|Hidrodinamika|3
    #6 21
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    MN234601|Teknologi Digital Kapal|3
    MN234602|Inspeksi dan Reparasi Kapal|4
    MN234603|Perencanaan Produksi Kapal|4
    MN234604|Riset Operasi dan Optimisasi Kapal|2
    #7 20
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    MN234701|Metodologi Penelitian|2
    MN234702|Kerja Praktek|2
    -|Pilihan 1|3
    -|Pilihan 2|3
    -|Pengayaan|3
    #8 6
    MN234801|Tugas Akhir|6
    #P
    MN234901|Desain dan Produksi Kapal Dibantu Komputer|3
    MN234902|Desain Kapal Khusus|3
    MN234903|Desain Interior Kapal|3
    MN234904|Manajemen Keuangan|3
    MN234905|Getaran Kapal|3
    MN234906|Aplikasi Elemen Hingga|3
    MN234907|Kelelahan dan Kepecahan|3
    MN234908|Pengujian Non Destruktif|3
    MN234909|Pengantar Dinamika Fluida Komputasi|3
    MN234910|Dinamika Fluida Eksperimental|3
    MN234911|Kapal Cepat|3
    MN234912|Manajemen Resiko|3
    MN234913|Manajemen Mutu|3
    MN234914|Kapal Non Ferro|3
    MN234915|Korosi|3
    MN234916|Kapal Tanpa Awak|3
    MN234917|Sistem Penggerak Alternatif|3
    MN234918|Rancang Bangun Model Kapal|3`);

  const SISKAL = prodi('siskal', 'Teknik Sistem Perkapalan', 'https://www.its.ac.id/siskal/study-program/bachelor-degree/', '', `
    #1 18
    ME234101|Menggambar Teknik dan CAD|2
    ME234102|Ilmu Bahan|3
    ME234103|Analisa Numerik|2
    ME234111|Pengantar Teknologi Kelautan|2
    SF234103|Fisika Mekanika|3
    SK234102|Kimia|3
    SM234101|Kalkulus 1|3
    #2 18
    ME234201|Mekanika Teknik|3
    ME234202|Teori Bangunan Kapal|3
    ME234203|Fisika Fluida|3
    ME234204|Termodinamika|3
    SF234203|Fisika Listrik dan Magnet|3
    SM234201|Kalkulus 2|3
    #3 20
    ME234301|Elektronika Kapal|3
    ME234302|Statistika|3
    ME234303|Matematika Maritim|3
    ME234304|Konstruksi Kapal|2
    ME234305|Mesin Fluida|3
    ME234306|Tahanan dan Propulsi Kapal|4
    ME234307|Desain I: Rencana Garis|2
    #4 21
    ME234401|Perpindahan Panas|3
    ME234402|Marine Diesel|4
    ME234403|Sistem Transmisi dan Getaran Permesinan|3
    ME234404|Permesinan Bantu|3
    ME234405|Rekayasa Keandalan dan Ketersediaan Sistem|3
    ME234406|Keselamatan Kapal|3
    ME234407|Desain II: Propeller dan Sistem Perporosan|2
    #5 19
    ME234501|Boiler, Turbin Uap dan Turbin Gas|3
    ME234502|Listrik Perkapalan|4
    ME234503|Pengaturan Udara dan Sistem Refrigerasi|3
    ME234504|Sistem Perpipaan Kapal|3
    ME234505|Inspeksi Las|2
    ME234506|Desain III: Rencana Umum, Fire & Safety Plan|2
    -|Pilihan 1|2
    #6 19
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    ME234601|Sistem Pengendalian|3
    ME234602|Bisnis Maritim|2
    -|Pilihan 2|2
    -|Pilihan 3|2
    -|Pengayaan|3
    #7 18
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    ME234701|Desain IV: Sistem Permesinan dan Kelistrikan Kapal|4
    ME234702|Survei dan Reparasi Kapal|4
    ME234703|Metodologi Penelitian|2
    #8 12
    ME234801|Manajemen Perawatan|3
    ME234802|Tugas Akhir|5
    ME234803|Kerja Praktek|2
    -|Pilihan 4|2
    #P
    ME234901|Kinerja Kapal dan Efisiensi Energi|2
    ME234902|Pemantauan dan Perawatan Berbasis Kondisi|2
    ME234903|Hukum Maritim|2
    ME234904|Teknologi LNG|2
    ME234905|Peraturan Statutory dan Class|2
    ME234906|Kinerja Mesin dan Pemantauan Emisi|2
    ME234907|Sistem Instrumentasi dan Monitoring Kelautan|2
    ME234908|Manajemen Integritas Rekayasa Perpipaan|2
    ME234909|Teknologi Kapal Perikanan|2
    ME234910|Riset Operasi dan Pengambilan Keputusan|2
    ME234911|Permesinan Bongkar Muat|2
    ME234912|Teknologi Pembakaran Motor Diesel|2
    ME234913|Sistem Permesinan Bangunan Lepas Pantai|2
    ME234914|Keandalan Manusia|2
    ME234915|Sistem Konversi Energi Laut|2
    ME234916|Sistem Propulsi Kapal Hibrid|2
    ME234917|Propulsi dan Manuver Kapal|2
    ME234918|Dinamika Sistem Maritim|2
    ME234919|Analisa Sistem Kelistrikan Kapal|2
    ME234920|Perawatan Berbasis Keandalan|2
    ME234921|Elektronika Daya|2
    ME234922|Komputasi Cerdas|2
    ME234923|Analisis Elemen Hingga|2
    ME234924|Analisis Kerusakan dan Pemecahan Masalah|2
    ME234925|Manajemen Risiko dan Keselamatan|2
    ME234926|Masa Depan dan Perubahan dalam Legislasi Internasional|2
    ME234927|Kesehatan dan Keselamatan Kerja|2
    ME234928|Teknologi Bahan Bakar|2
    ME234929|Teknologi Bebas Emisi|2
    ME234930|Sistem Komunikasi dan Navigasi Kelautan|2
    ME234931|Teknologi Kontainer Pendingin|2
    ME234932|Manajemen Operasional Pelabuhan|2
    ME234933|Komputasi Dinamika Fluida Kelautan|2
    ME234934|Pengolahan CNC dan Produksi Bidang Kelautan|2
    ME234935|Pencemaran Laut|2
    ME234936|Teknologi Kapal Submersible|2
    ME234937|Desain Kelistrikan Energi Laut|2
    ME234938|Inspeksi Berbasis Risiko|2
    ME234939|Realitas Augmentasi dan Realitas Virtual Bidang Kelautan|2
    ME234941|Otomasi Kapal|2
    ME234942|CAD/CAM dan Pemodelan 3D|2
    ME234943|Sistem Penggerak Kapal Alternatif|2
    ME234944|Manajemen Lalu Lintas Laut|2
    ME234945|IoT dalam Operasional dan Perawatan Kapal|2
    ME234946|Survei Kargo Laut|2
    ME234947|Sistem Pemanen Energi 4.0 Bidang Kelautan|2
    ME234948|Kegiatan Pasca Operasi Hulu Migas|2
    ME234991|Pengenalan Keselamatan Kapal|3`);

  const TRANSLA = prodi('transla', 'Teknik Transportasi Laut', 'https://www.its.ac.id/seatrans/en/current-students/curriculum/', '', `
    #1 18
    MS234101|Ilmu Material Dasar|3
    MS234102|Menggambar Teknik|3
    MS234103|Pengantar Teknologi Kelautan|2
    MS234503|Statistik dan Probabilitas|3
    SF234102|Fisika Mekanika|4
    SM234101|Kalkulus 1|3
    #2 18
    MS234104|Pengantar Teori Ekonomi|3
    MS234201|Teori Bangunan Kapal|3
    MS234203|Matematika Rekayasa|3
    SF234203|Fisika Listrik dan Magnet|3
    SK234102|Kimia|3
    SM234201|Kalkulus 2|3
    #3 20
    MS234202|Pengantar Ilmu Lingkungan|3
    MS234303|Teori Desain Kapal|3
    MS234304|Ekonomi Transportasi Laut|3
    MS234305|Riset Operasi|3
    MS234306|Hambatan dan Propulsi|3
    MS234307|Desain Konstruksi Kapal|3
    MS234407|Aljabar Linier|2
    #4 20
    MS234301|Rencana Garis Kapal|2
    MS234302|Analisis Sistem|3
    MS234403|Analisis Jaringan Transportasi Laut|3
    MS234404|Perencanaan Pelabuhan|3
    MS234405|Bisnis Pelayaran|3
    MS234406|Logistik Maritim|3
    MS234506|Metode Pengambilan Keputusan|3
    #5 21
    MS234401|Desain Kapal|4
    MS234402|Pemodelan Transportasi Laut|3
    MS234502|Manajemen Pelabuhan|3
    MS234505|Telematika Transportasi Laut|3
    MS234507|Pemrograman Komputer|2
    MS234508|Analisis dan Visualisasi Data|3
    MS234601|Manajemen Risiko|3
    #6 20
    UG23490X|Agama|2
    UG234911|Pancasila|2
    UG234914|Bahasa Inggris|2
    UG234915|Kewirausahaan Berbasis Teknologi|2
    MS234504|Pembiayaan dan Asuransi Kapal|3
    MS234602|Manajemen Strategis|3
    -|Pilihan 1|3
    -|Pengayaan|3
    #7 21
    UG234912|Bahasa Indonesia|2
    UG234913|Kewarganegaraan|2
    UG234916|Aplikasi Teknologi dan Transformasi Digital|3
    MS234501|Perencanaan Transportasi Laut|4
    MS234701|Metodologi Penelitian|2
    MS234702|Kerja Praktek|2
    -|Pilihan 2|3
    -|Pilihan 3|3
    #8 6
    MS234801|Tugas Akhir|6
    #P
    MS234703|Sistem dan Peralatan Kapal|3
    MS234704|Produksi dan Reparasi Kapal|3
    MS234705|Manajemen Proyek|3
    MS234706|Manajemen Rantai Pasok|3
    MS234707|Perencanaan Pelabuhan Lanjut|3
    MS234708|Kebijakan Publik Maritim|3`);

  // Tambah fakultas atau departemen baru di sini. Contohnya ada di README.md.
  const FAKULTAS = [
    { id: 'ftirs', nama: 'Fakultas Teknologi Industri dan Rekayasa Sistem (FT-IRS)', departemen: [MESIN, RKP, KIMIA, PANGAN, FISIKA, INDUSTRI, DTMM] },
    { id: 'ftspk', nama: 'Fakultas Teknik Sipil, Perencanaan, dan Kebumian (FTSPK)', departemen: [SIPIL, ARSITEKTUR, LINGKUNGAN, PWK, GEOMATIKA, GEOFISIKA, PERTAMBANGAN] },
    { id: 'fteic', nama: 'Fakultas Teknologi Elektro dan Informatika Cerdas (FTEIC)', departemen: [ELEKTRO, BIOMEDIK, KOMPUTER, INFORMATIKA, SISFOR, TEKINFO, TELKOM, INOVASI, RPL, RKA] },
    { id: 'fsad', nama: 'Fakultas Sains dan Analitika Data (FSAD)', departemen: [FISIKAMURNI, MATEMATIKA, STATISTIKA, KIMIAMURNI, BIOLOGI, AKTUARIA, SAIK, SAINSDATA, BIOTEK] },
    { id: 'ftk', nama: 'Fakultas Teknologi Kelautan (FTK)', departemen: [PERKAPALAN, SISKAL, KELAUTAN, LEPASPANTAI, TRANSLA] },
    { id: 'fdkbd', nama: 'Fakultas Desain Kreatif dan Bisnis Digital (FDKBD)', departemen: [BISDIG, INTERIOR, DKV, DESPRO, MANBIS, SAINSKOM, STUDPEM] },
    { id: 'fkk', nama: 'Fakultas Kedokteran dan Kesehatan (FKK)', departemen: [DOKTER, MEDTECH] },
    { id: 'fv', nama: 'Fakultas Vokasi (FV)', departemen: [LOGISTIK, STATBIS, INFRA, OTOMASI, INSTRUMENTASI, KIMIAINDUSTRI, KONVERSI, MANUFAKTUR] }
  ];

  // Halaman myITS Handbook tiap prodi, pembanding kode dan SKS (dicocokkan 27 Des 2026).
  const HANDBOOK = {
    mesin: 'C29CCE8A-538B-490B-82DB-8289379ADFA2',
    rkp: 'D6EA6499-735A-428F-91BD-1CB7B841FD81',
    tkimia: '645097C2-4AF2-484D-92E6-21C2C23B0987',
    tfisika: '863442C4-D29D-4501-A214-633ED93C9EC9',
    industri: '2EE85414-6DF5-4B23-8F5A-11A6FAD4BECC',
    dtmm: '26DA76A5-A839-4843-A7AE-63D7E5DA53C7',
    sipil: 'C02F49C4-BE61-4FA6-84D6-D09C9925DC55',
    arsitektur: 'F4AAF55C-3380-4B66-B5A1-1734C27759B5',
    lingkungan: '0500E4A7-8602-443B-8C29-F0EA2710386C',
    pwk: '30B93AD7-014D-46C9-96BC-E7632C0C9441',
    geomatika: '1863CCC1-54AB-4039-A22C-D8CD48B71CFD',
    geofisika: '13E3BDC6-44C2-4E02-8957-A64847976B10',
    pertambangan: '1AC97980-D78E-47F7-A68D-6BE73735D260',
    elektro: 'BB6C6194-15DE-4B00-A3D1-0D28B6CAAECA',
    biomedik: 'D4207330-5463-4516-8A98-440819E21967',
    komputer: '40631500-0DCF-4ADE-84A6-95BA96AFC2A8',
    informatika: 'A8D54190-92E3-44E9-9E93-E01A50AC6C85',
    sisfor: '49564EE9-59CE-4D5A-AD4F-16EA41B3A4B4',
    tekinfo: 'E5182B3D-4B79-42D0-8885-ADFFCC742D5D',
    telkom: 'D422D24C-0BAE-49C4-96D6-49F37FF29B26',
    rpl: 'B4D44190-92E3-44E9-9E93-E01A10AC6CA7',
    rka: 'C5D44190-92E3-44E9-9E93-E01A10AC6CB8',
    aktuaria: '8B9A4CAE-9121-4691-B6BF-BFF8D972F3BA',
    kelautan: 'ED5493E9-FF31-405C-8959-402589A8DB4A',
    lepaspantai: '70143FF2-864B-4824-83FB-17025EBAC44A',
    perkapalan: '93CE9DA7-77D1-4C17-91AB-0200D403E91A',
    siskal: '5BBCB13F-FB50-4D23-91FF-BB7239107643',
    transla: 'FE4620A8-32DF-4999-A12E-58ACDFF39344',
    interior: '984DE858-3D40-4221-B39C-1B83C602D0C1',
    dkv: '67260218-7EBC-4934-A2F4-C47F2C4D5CAA',
    despro: 'DC327AB5-43E4-449F-80FF-1787852B67A8',
    manbis: 'C3DCA087-789A-4BB5-B885-82C7EFAA31DB',
    studpem: 'CE51EB09-5D79-4870-BC83-C9E70C27C2A9',
    medtech: '4412A992-575D-4160-B7BB-2126A6084912'
  };
  FAKULTAS.forEach(f => f.departemen.forEach(d => { if (HANDBOOK[d.id]) d.handbook = 'https://handbook.its.ac.id/prodi/' + HANDBOOK[d.id]; }));

  const AWAL = { fakultas: 'ftirs', departemen: 'dtmm', semester: 1 };

  const DB = { AWAL, versi: '2026-12-27e', SUMBER, SKALA, BATAS_SKS, EVALUASI, HUKUM, PREDIKAT, CONTOH_BOBOT, FAKULTAS };
  global.ITS_DB = DB;
  if (typeof module !== 'undefined' && module.exports) module.exports = DB;
})(typeof window !== 'undefined' ? window : globalThis);
