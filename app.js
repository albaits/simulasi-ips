/*
 * SIMULASI IPS
 * Bagian 1: hitungan murni, tanpa DOM (bisa diuji lewat Node).
 * Bagian 2: data dan penyimpanan.
 * Bagian 3: tampilan.
 * Bagian 4: aksi pengguna.
 */

/* ========================= 1. HITUNGAN ========================= */
const Hitung = (function () {
  'use strict';

  // Buang sisa galat floating-point (0.1 + 0.2, 85.49999999999999, dan sejenisnya).
  const bersih = x => Math.round((x + Number.EPSILON) * 1e6) / 1e6;
  const jepit = x => Math.min(100, Math.max(0, x));

  // mode: 'bulat' (85,5 jadi 86), 'dua' (2 desimal), 'mentah' (apa adanya)
  function bulatkan(x, mode) {
    const b = bersih(x);
    if (mode === 'bulat') return Math.floor(b + 0.5);
    if (mode === 'dua') return Math.floor(bersih(b * 100) + 0.5) / 100;
    return b;
  }

  // Nilai mentah terkecil yang masih lolos suatu batas, sesuai mode pembulatan.
  function mentahMinimal(batas, mode) {
    if (batas <= 0) return 0;
    if (mode === 'bulat') return Math.ceil(batas) - 0.5;
    if (mode === 'dua') return bersih(Math.ceil(bersih(batas * 100)) / 100 - 0.005);
    return batas;
  }

  // skala = [{huruf, indeks, min}], urut dari yang tertinggi.
  function keGrade(mentah, skala, mode) {
    const v = bulatkan(mentah, mode);
    return skala.find(s => v >= s.min) || skala[skala.length - 1];
  }

  /*
   * komponen = [{id, nama, bobot, nilai: [angka|null, ...], lulus: angka|null}]
   * Komponen dengan beberapa nilai (Kuis 1, Kuis 2) dibagi rata bobotnya.
   * Nilai kosong ditebak dari rata-rata nilai yang sudah ada, ditambah "geser".
   * Komponen di bawah batas lulusnya membuat matkul jadi E.
   */
  function matkul(komponen, skala, mode, geser) {
    const total = bersih(komponen.reduce((s, k) => s + k.bobot, 0));
    const hasil = { total, pas: Math.abs(total - 100) < 0.005, terisi: 0, kosong: 100, terkumpul: 0,
      rata: null, min: 0, max: 100, mentah: null, akhir: null, grade: null, gradeMin: null, gradeMax: null, gagal: null };
    if (total <= 0) return hasil;
    let terisi = 0, jumlah = 0;
    for (const k of komponen) {
      const w = k.bobot / k.nilai.length / total * 100;
      for (const v of k.nilai) if (v !== null) { terisi += w; jumlah += w * v / 100; }
    }
    hasil.terisi = bersih(terisi);
    hasil.kosong = bersih(100 - hasil.terisi);
    hasil.terkumpul = bersih(jumlah);
    hasil.min = hasil.terkumpul;
    hasil.max = bersih(hasil.terkumpul + hasil.kosong);
    // Rata-rata komponen bila nilai kosongnya diisi "isi". Kembalikan yang tidak lulus.
    const tidakLulus = isi => komponen.find(k => k.lulus != null && k.bobot > 0 &&
      bersih(k.nilai.reduce((s, v) => s + (v === null ? isi : v), 0) / k.nilai.length) < k.lulus);
    const E = skala[skala.length - 1];
    hasil.gradeMin = tidakLulus(0) ? E : keGrade(hasil.min, skala, mode);
    hasil.gradeMax = tidakLulus(100) ? E : keGrade(hasil.max, skala, mode);
    if (hasil.terisi > 0) {
      hasil.rata = bersih(jumlah / terisi * 100);
      const tebak = jepit(hasil.rata + (geser || 0));
      hasil.mentah = bersih(jumlah + hasil.kosong / 100 * tebak);
      hasil.akhir = bulatkan(hasil.mentah, mode);
      const g = tidakLulus(tebak);
      if (g) hasil.gagal = { nama: g.nama, lulus: g.lulus, pasti: !g.nilai.includes(null) };
      hasil.grade = g ? E : keGrade(hasil.mentah, skala, mode);
    }
    return hasil;
  }

  /*
   * Target Solver. target = 'semua' atau id komponen.
   * kira = {idKomponen: perkiraan} untuk komponen kosong yang tidak dicari.
   */
  function butuhBerapa(komponen, skala, mode, target, kira) {
    const total = komponen.reduce((s, k) => s + k.bobot, 0);
    if (total <= 0) return { siap: false, kurang: [], baris: [] };
    let pasti = 0, dicari = 0, minimal = 0, gagal = null; const kurang = [];
    for (const k of komponen) {
      const kosong = k.nilai.filter(v => v === null).length;
      if (k.lulus != null && k.bobot > 0) {
        const ada = k.nilai.reduce((s, v) => s + (v || 0), 0), perlu = k.lulus * k.nilai.length - ada;
        const x = kira && kira[k.id];
        if (kosong && (target === 'semua' || target === k.id)) minimal = Math.max(minimal, perlu / kosong);
        else if (bersih(perlu - (kosong && x != null ? x * kosong : 0)) > 0 && !(kosong && x == null)) gagal = k.nama;
      }
      const w = k.bobot / k.nilai.length / total * 100;
      for (const v of k.nilai) {
        if (v !== null) pasti += w * v / 100;
        else if (target === 'semua' || target === k.id) dicari += w;
        else if (kira && kira[k.id] != null) pasti += w * kira[k.id] / 100;
        else if (k.bobot > 0 && !kurang.includes(k.nama)) kurang.push(k.nama);
      }
    }
    if (kurang.length) return { siap: false, kurang, baris: [] };
    const baris = skala.map((s, i) => {
      const bebas = i === skala.length - 1; // E tidak butuh syarat lulus
      if (gagal && !bebas) return { huruf: s.huruf, status: 'tidak', nilai: null };
      const perlu = mentahMinimal(s.min, mode) - pasti;
      if (dicari <= 1e-9) return { huruf: s.huruf, status: bersih(perlu) <= 0 ? 'aman' : 'tidak', nilai: null };
      const x = bersih(Math.max(perlu / dicari * 100, bebas ? 0 : minimal));
      if (x <= 0) return { huruf: s.huruf, status: 'aman', nilai: 0 };
      if (x > 100) return { huruf: s.huruf, status: 'tidak', nilai: x };
      return { huruf: s.huruf, status: 'butuh', nilai: Math.min(100, Math.ceil(bersih(x * 100)) / 100) };
    });
    return { siap: true, kurang: [], baris, gagal, dicari: bersih(dicari) };
  }

  // daftar = [{sks, indeks}]
  function ip(daftar) {
    const sks = daftar.reduce((s, d) => s + d.sks, 0);
    const mutu = bersih(daftar.reduce((s, d) => s + d.sks * d.indeks, 0));
    return { sks, mutu, ip: sks > 0 ? mutu / sks : null };
  }

  // ulang = [{sks, indeks}] nilai lama yang digantikan (Pasal 64 ayat 14: nilai terakhir yang diakui)
  function ipk(sksLama, ipkLama, ulang, baru) {
    const u = ip(ulang), b = ip(baru);
    const sks = sksLama - u.sks + b.sks;
    const mutu = sksLama * ipkLama - u.mutu + b.mutu;
    return { sks, ip: sks > 0 && mutu >= -1e-9 ? Math.min(4, Math.max(0, mutu / sks)) : null, valid: sksLama >= u.sks };
  }

  function batasSks(semesterDepan, ips, aturan) {
    if (semesterDepan <= 2) return { sks: aturan.tahapAwal, tetap: true };
    if (ips === null) return { sks: null, tetap: false };
    const v = Math.floor(bersih(ips * 100) + 0.5) / 100;
    return { sks: aturan.tabel.find(t => v >= t.minIps).sks, tetap: false };
  }

  // Ubah bobot supaya totalnya tepat 100, sisa pembulatan masuk ke bobot terbesar.
  function normalkan(bobot) {
    if (!bobot.length) return [];
    const t = bobot.reduce((a, b) => a + b, 0);
    const sen = bobot.map(b => Math.round((t > 0 ? b / t : 1 / bobot.length) * 10000));
    sen[sen.indexOf(Math.max(...sen))] += 10000 - sen.reduce((a, b) => a + b, 0);
    return sen.map(x => x / 100);
  }

  // Level warna dari IPS yang tampil di layar: 5 paling aman, 1 paling rawan. 0 = belum ada nilai.
  function level(ips) {
    if (ips === null) return 0;
    const v = Math.floor(bersih(ips * 100) + 0.5) / 100;
    return v < 2 ? 1 : v < 2.5 ? 2 : v < 3 ? 3 : v < 3.5 ? 4 : 5;
  }

  /*
   * Evaluasi Tahap Persiapan di akhir semester 2 atau 4.
   * baris = [{sks, sem, tp, n, n2, s2}]: tp = matkul Tahap Persiapan, n = indeks nilai atau null,
   * n2 = indeks hasil mengulang di semester s2. E dan Tunda sama-sama berindeks 0.
   */
  const sampai = (baris, sem) => baris.filter(b => b.sem <= sem).map(b => ({ ...b, x: b.n2 !== null && b.s2 <= sem ? b.n2 : b.n }));
  const jumlah = a => a.reduce((s, b) => s + b.sks, 0);
  function evaluasi(baris, sem, A) {
    const semua = sampai(baris, sem), ada = semua.filter(b => b.x !== null), kosong = semua.filter(b => b.x === null);
    const i = ip(ada.map(b => ({ sks: b.sks, indeks: b.x })));
    const tp = ada.filter(b => b.tp), tpKosong = jumlah(kosong.filter(b => b.tp));
    const nol = tp.filter(b => b.x === 0), kurangC = tp.filter(b => b.x < 2);
    const h = { ipk: i.ip, mutu: i.mutu, sksAda: i.sks, sksKosong: jumlah(kosong), tpKosong, nol, kurangC,
      bebasE: jumlah(tp) - jumlah(nol), sksC: jumlah(tp) - jumlah(kurangC), ipTp: ip(tp.map(b => ({ sks: b.sks, indeks: b.x }))).ip };
    if (sem === 2) {
      h.status = i.ip === null ? 'kosong' : bersih(i.ip) <= A.ipk || h.bebasE + tpKosong < A.sksBebasE ? 'rawan' : i.ip < A.mepet || nol.length ? 'waspada' : 'aman';
    } else {
      const habis = ada.some(b => b.sem === 4), utuh = h.sksC + tpKosong + jumlah(kurangC) >= A.sksPersiapan;
      h.lulus = h.sksC >= A.sksPersiapan && !kurangC.length && !tpKosong;
      h.status = !tp.length ? 'kosong' : kurangC.length ? (habis ? 'rawan' : 'waspada') : !utuh || (habis && tpKosong) ? 'waspada' : 'aman';
    }
    return h;
  }
  // Rata-rata indeks matkul kosong yang harus DILEWATI supaya IPK di atas batas.
  const kejarIpk = (h, batas) => h.sksKosong ? bersih((batas * (h.sksAda + h.sksKosong) - h.mutu) / h.sksKosong) : null;
  // IPK kalau semua yang kosong, dan ulangan matkul di bawah C, mendapat indeks x.
  const andai = (baris, sem, x) => ip(sampai(baris, sem).map(b => ({ sks: b.sks, indeks: b.x === null || (sem === 4 && b.tp && b.x < 2) ? x : b.x }))).ip;
  /* Boleh mengulang? b = matkulnya, e4 = evaluasi semester 4, kini = semester sekarang. */
  function bolehUlang(b, e4, kini, A) {
    if (b.x < 2) return b.tp ? 'wajib' : 'perlu';
    if (!b.tp) return 'tanya';
    if (!e4.lulus) return 'belum';
    if (e4.ipTp <= A.ipUlang) return 'tidak';
    return kini === 4 ? 'boleh' : kini > 4 ? 'lewat' : 'nanti';
  }

  return { level, evaluasi, kejarIpk, andai, bolehUlang, bersih, jepit, bulatkan, mentahMinimal, keGrade, matkul, butuhBerapa, ip, ipk, batasSks, normalkan };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Hitung;

if (typeof document !== 'undefined') (function () {
  'use strict';

  /* ================= 2. DATA DAN PENYIMPANAN ================= */
  const DB = window.ITS_DB;
  const KUNCI = 'simulasi-ips-v1';
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const idBaru = () => Math.random().toString(36).slice(2, 9);
  const angka = (x, d) => x === null || x === undefined ? '–' : x.toLocaleString('id-ID', { minimumFractionDigits: d === undefined ? 0 : d, maximumFractionDigits: d === undefined ? 2 : d });
  // Nilai akhir dipotong dua desimal, supaya 85,999 tidak tampil sebagai 86 padahal belum A.
  const nilaiAkhir = x => x === null ? '–' : angka(Math.floor(Hitung.bersih(x * 100)) / 100);
  const ip2 = x => x === null ? '–' : angka(Math.floor(Hitung.bersih(x * 100) + 0.5) / 100, 2);
  const HURUF = DB.SKALA.map(s => s.huruf);
  const indeksDari = h => DB.SKALA.find(s => s.huruf === h).indeks;
  const MODE = {
    mentah: 'Tidak dibulatkan (86 baru A)',
    bulat: 'Dibulatkan (85,5 jadi 86)',
    dua: 'Dua desimal (85,995 jadi 86)'
  };
  const SUMBER_BOBOT = { contoh: 'Bukan bobot resmi', kelas: 'Dari catatan kelas, cek RPS dosenmu', manual: 'Bobot isianmu', teman: 'Bobot dari teman' };

  // Baca angka gaya Indonesia. Kembalikan null bila kosong, NaN bila bukan angka.
  function baca(s) {
    s = String(s).trim().replace(',', '.');
    if (s === '') return null;
    return /^-?\d*\.?\d+$|^-?\d+\.$/.test(s) ? parseFloat(s) : NaN;
  }
  const idSah = x => typeof x === 'string' && /^[\w-]{1,20}$/.test(x);
  const batasi = (x, a, b, cad) => { x = Number(x); return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : cad; };
  const teks = (s, n) => String(s === undefined || s === null ? '' : s).slice(0, n || 80).trim();

  const komponenBaru = (nama, bobot, n, ambil, lulus) => ({ id: idBaru(), nama, bobot, n: n || 1, ambil: ambil === 'besar' ? 'besar' : 'rata', lulus: typeof lulus === 'number' ? lulus : null });
  const semuaMatkulDb = DB.FAKULTAS.flatMap(f => f.departemen).flatMap(d => [...Object.values(d.semester).flatMap(s => [...s.matkul, ...Object.values(s.peminatan || {}).flat()]), ...(d.pilihan || [])]);
  const prodiAsal = () => { const f = DB.FAKULTAS.find(x => x.id === S.asal.fakultas); return f && f.departemen.find(x => x.id === S.asal.departemen); };
  const aturanSendiri = () => !!(prodiAsal() || {}).aturanSendiri; // prodi di luar Peraturan Rektor 33/2025
  const matkulProdi = d => d ? [...Object.values(d.semester).flatMap(s => [...s.matkul, ...Object.values(s.peminatan || {}).flat()]), ...(d.pilihan || [])] : [];
  // Bobot kelas hanya berlaku di prodinya, karena kode seperti SM234101 dipakai banyak prodi.
  const bobotKelas = m => { const d = m.kode && matkulProdi(prodiAsal()).find(x => x.kode === m.kode); return d ? d.kelas : null; };
  const dariContoh = j => (DB.CONTOH_BOBOT[j] || DB.CONTOH_BOBOT.teori).komponen.map(k => komponenBaru(...k));

  function matkulBaru(o) {
    const kls = !o.komponen && o.kelas;
    return {
      id: idBaru(), kode: teks(o.kode, 16), nama: teks(o.nama, 80) || 'Matkul baru', sks: batasi(o.sks, 0, 24, 2),
      status: o.status || 'manual', catatan: teks(o.catatan, 300), sumber: kls ? 'kelas' : o.sumber || 'contoh',
      hitung: 'ya', ulang: null, ambang: null, bulat: null,
      komponen: o.komponen ? o.komponen.map(k => komponenBaru(...k)) : kls ? kls.komponen.map(k => komponenBaru(...k)) : dariContoh(o.jenis)
    };
  }

  function keadaanAwal() {
    const w = DB.AWAL, dep = DB.FAKULTAS.find(f => f.id === w.fakultas).departemen.find(d => d.id === w.departemen);
    return {
      v: 1, aturan: 2, bulat: 'mentah', hitungE: true,
      ambang: Object.fromEntries(DB.SKALA.map(s => [s.huruf, s.min])),
      asal: { ...w, peminatan: '' },
      matkul: dep.semester[w.semester].matkul.map(matkulBaru),
      skenario: [
        { id: 'realistis', nama: 'Realistis', geser: 0, nilai: {} },
        { id: 'pesimis', nama: 'Pesimis', geser: -10, nilai: {} },
        { id: 'optimis', nama: 'Optimis', geser: 10, nilai: {} }
      ],
      aktif: 'realistis', cari: {}, ipk: { sks: null, ip: null }, preset: [], buka: null,
      tab: 'ips', eval: {}, mulai: false
    };
  }

  function rapikanAmbang(o, cad) {
    if (!o || typeof o !== 'object') return cad;
    const h = {}; let atas = 100.01;
    for (const x of HURUF) {
      const v = x === 'E' ? 0 : Number(o[x]);
      if (!Number.isFinite(v) || v < 0 || v > 100 || (x !== 'E' && v >= atas)) return cad;
      h[x] = v; atas = v;
    }
    return h;
  }
  function rapikanKomponen(k) {
    return { id: idSah(k.id) ? k.id : idBaru(), nama: teks(k.nama, 40) || 'Komponen', bobot: Hitung.bersih(batasi(k.bobot, 0, 100, 0)), n: Math.round(batasi(k.n, 1, 20, 1)),
      ambil: k.ambil === 'besar' ? 'besar' : 'rata', lulus: typeof k.lulus === 'number' ? batasi(k.lulus, 0, 100, null) : null };
  }
  function rapikanMatkul(m) {
    const h = matkulBaru({ kode: m.kode, nama: m.nama, sks: m.sks, komponen: [] });
    if (idSah(m.id)) h.id = m.id;
    h.status = ['ok', 'cek', 'slot', 'manual'].includes(m.status) ? m.status : 'manual';
    h.catatan = teks(m.catatan, 300);
    h.sumber = m.sumber in SUMBER_BOBOT ? m.sumber : 'manual';
    h.hitung = ['ya', 'tunda', 'tidak'].includes(m.hitung) ? m.hitung : 'ya';
    h.ulang = HURUF.includes(m.ulang) ? m.ulang : null;
    h.bulat = m.bulat in MODE ? m.bulat : null;
    h.ambang = rapikanAmbang(m.ambang, null);
    h.komponen = (Array.isArray(m.komponen) ? m.komponen : []).slice(0, 15).map(rapikanKomponen);
    return h;
  }
  // Satu baris tab Evaluasi. tp = Tahap Persiapan, g = grade, p = perkiraan dari tab IPS, g2 = grade hasil mengulang di semester s2.
  const hurufSah = (h, tunda) => HURUF.includes(h) || (tunda && h === 'T') ? h : null;
  function rapikanEval(b) {
    b = b || {}; const sem = Math.round(batasi(b.sem, 1, 4, 1));
    return { id: idSah(b.id) ? b.id : idBaru(), kode: teks(b.kode, 16), nama: teks(b.nama, 80) || 'Matkul', sks: batasi(b.sks, 0, 24, 2), sem, tp: b.tp === true,
      g: hurufSah(b.g, true), p: hurufSah(b.p), g2: hurufSah(b.g2), s2: Math.round(batasi(b.s2, sem, 4, Math.min(4, sem + 2))) };
  }
  // Data dari sebelum ada popup awal: kalau sudah berisi sesuatu, pemiliknya tidak ditanya lagi.
  const sudahDipakai = d => ['fakultas', 'departemen', 'semester'].some(k => d.asal[k] !== DB.AWAL[k]) || d.preset.length > 0 || d.ipk.sks !== null || d.ipk.ip !== null ||
    d.skenario.some(s => Object.values(s.nilai).some(n => n.g || Object.values(n.k).some(a => a.some(v => v !== null)))) ||
    d.matkul.some(m => m.status === 'manual' || !['contoh', 'kelas'].includes(m.sumber)) || Object.values(d.eval).some(a => a.some(b => b.g || b.g2));
  // Susun ulang data dari luar (localStorage atau berkas) supaya bentuknya pasti benar.
  function rapikan(o) {
    const d = keadaanAwal();
    if (!o || o.v !== 1 || !Array.isArray(o.matkul) || !Array.isArray(o.skenario)) throw new Error('bentuk');
    // Sebelum aturan 2, bawaannya dibulatkan. Sekarang batas huruf dipakai apa adanya.
    d.bulat = !(o.bulat in MODE) || (o.aturan !== 2 && o.bulat === 'bulat') ? 'mentah' : o.bulat;
    d.hitungE = o.hitungE !== false;
    d.ambang = rapikanAmbang(o.ambang, d.ambang);
    if (o.asal && typeof o.asal === 'object') d.asal = { fakultas: teks(o.asal.fakultas, 30), departemen: teks(o.asal.departemen, 60), semester: Math.round(batasi(o.asal.semester, 1, 14, 1)), peminatan: teks(o.asal.peminatan, 60) };
    d.matkul = o.matkul.slice(0, 40).map(rapikanMatkul);
    const sk = o.skenario.slice(0, 6).map(s => {
      const h = { id: idSah(s.id) ? s.id : idBaru(), nama: teks(s.nama, 24) || 'Skenario', geser: Math.round(batasi(s.geser, -50, 50, 0)), nilai: {} };
      for (const m of d.matkul) {
        const n = s.nilai && s.nilai[m.id]; if (!n) continue;
        const t = { k: {} };
        if (HURUF.includes(n.g) || n.g === '-') t.g = n.g;
        for (const k of m.komponen) {
          const a = n.k && n.k[k.id];
          if (Array.isArray(a)) t.k[k.id] = Array.from({ length: k.n }, (_, i) => typeof a[i] === 'number' ? batasi(a[i], 0, 100, null) : null);
        }
        h.nilai[m.id] = t;
      }
      return h;
    });
    if (sk.length) d.skenario = sk;
    d.aktif = d.skenario.some(s => s.id === o.aktif) ? o.aktif : d.skenario[0].id;
    for (const m of d.matkul) {
      const c = o.cari && o.cari[m.id]; if (!c) continue;
      const kira = {};
      for (const k of m.komponen) if (c.kira && typeof c.kira[k.id] === 'number') kira[k.id] = batasi(c.kira[k.id], 0, 100, null);
      d.cari[m.id] = { t: m.komponen.some(k => k.id === c.t) ? c.t : 'semua', kira };
    }
    if (o.ipk) d.ipk = { sks: typeof o.ipk.sks === 'number' ? batasi(o.ipk.sks, 0, 200, null) : null, ip: typeof o.ipk.ip === 'number' ? batasi(o.ipk.ip, 0, 4, null) : null };
    if (Array.isArray(o.preset)) d.preset = o.preset.slice(0, 20).map(p => ({ id: idBaru(), nama: teks(p.nama, 60) || 'Preset', isi: bacaPaket(p.isi) }));
    d.buka = d.matkul.some(m => m.id === o.buka) ? o.buka : null;
    d.tab = o.tab === 'evaluasi' ? 'evaluasi' : 'ips';
    if (o.eval && typeof o.eval === 'object') for (const [k, a] of Object.entries(o.eval).slice(0, 60)) if (/^[\w-]+\/[\w-]+$/.test(k) && Array.isArray(a)) d.eval[k] = a.slice(0, 60).map(rapikanEval);
    d.mulai = o.mulai === true || sudahDipakai(d);
    return d;
  }

  let S;
  try { S = rapikan(JSON.parse(localStorage.getItem(KUNCI))); } catch (e) { S = keadaanAwal(); }
  let gagalSimpan = false;
  function simpan() {
    try { localStorage.setItem(KUNCI, JSON.stringify(S)); gagalSimpan = false; }
    catch (e) { if (!gagalSimpan) toast('Browser menolak menyimpan data. Unduh cadangan lewat Menu supaya tidak hilang.'); gagalSimpan = true; }
  }

  /* --- akses nilai per skenario ---
   * Skenario pertama jadi dasar. Skenario lain mengikuti dasar kecuali ditimpa. */
  const dasar = () => S.skenario[0];
  const skAktif = () => S.skenario.find(s => s.id === S.aktif) || dasar();
  const cariMatkul = id => S.matkul.find(m => m.id === id);
  function nilaiSendiri(sk, m, k, i) {
    const n = sk.nilai[m.id], a = n && n.k && n.k[k.id];
    return a && typeof a[i] === 'number' ? a[i] : null;
  }
  function nilaiPakai(sk, m, k, i) {
    const v = nilaiSendiri(sk, m, k, i);
    return v !== null || sk === dasar() ? v : nilaiSendiri(dasar(), m, k, i);
  }
  function langsung(sk, m) {
    const sendiri = sk.nilai[m.id] && sk.nilai[m.id].g;
    const g = sendiri || (sk !== dasar() && dasar().nilai[m.id] ? dasar().nilai[m.id].g : null);
    return g && g !== '-' ? g : null;
  }
  function wadah(sk, m) { return sk.nilai[m.id] || (sk.nilai[m.id] = { k: {} }); }
  // Komponen "ambil yang terbesar" dihitung sebagai satu nilai.
  const isian = (sk, m) => m.komponen.map(k => {
    const v = Array.from({ length: k.n }, (_, i) => nilaiPakai(sk, m, k, i)), ada = v.filter(x => x !== null);
    return { id: k.id, nama: k.nama, bobot: k.bobot, lulus: k.lulus, nilai: k.ambil === 'besar' ? [ada.length ? Math.max(...ada) : null] : v };
  });
  const skala = m => { const a = (m && m.ambang) || S.ambang; return DB.SKALA.map(s => ({ huruf: s.huruf, indeks: s.indeks, min: a[s.huruf] })); };
  const mode = m => (m && m.bulat) || S.bulat;

  function hitungMatkul(m, sk) {
    const h = Hitung.matkul(isian(sk, m), skala(m), mode(m), sk.geser);
    const g = langsung(sk, m);
    h.langsung = g;
    if (g) { const s = skala(m).find(x => x.huruf === g); h.grade = h.gradeMin = h.gradeMax = s; }
    if (!h.gradeMin) { const s = skala(m); h.gradeMin = s[s.length - 1]; h.gradeMax = s[0]; }
    return h;
  }
  function hitungSkenario(sk) {
    const baris = S.matkul.map(m => ({ m, h: hitungMatkul(m, sk) }));
    const ikut = baris.filter(b => b.m.hitung === 'ya');
    const ada = ikut.filter(b => b.h.grade);
    const masuk = ada.filter(b => S.hitungE || b.h.grade.huruf !== 'E');
    const r = Hitung.ip(masuk.map(b => ({ sks: b.m.sks, indeks: b.h.grade.indeks })));
    return {
      sk, baris, ikut, ada, masuk, ips: r.ip, sks: r.sks, mutu: r.mutu,
      sksTotal: ikut.reduce((s, b) => s + b.m.sks, 0),
      min: Hitung.ip(ikut.map(b => ({ sks: b.m.sks, indeks: b.h.gradeMin.indeks }))).ip,
      max: Hitung.ip(ikut.map(b => ({ sks: b.m.sks, indeks: b.h.gradeMax.indeks }))).ip
    };
  }

  /* --- paket bobot: bentuk ringkas untuk link dan berkas, tanpa nilai --- */
  const buatPaket = daftar => daftar.map(m => [m.kode, m.nama, m.sks, m.komponen.map(k => k.lulus !== null ? [k.nama, k.bobot, k.n, k.ambil, k.lulus] : k.ambil === 'besar' ? [k.nama, k.bobot, k.n, k.ambil] : [k.nama, k.bobot, k.n])]);
  function bacaPaket(a) {
    if (!Array.isArray(a)) throw new Error('bentuk');
    return a.slice(0, 40).map(m => {
      if (!Array.isArray(m) || !Array.isArray(m[3])) throw new Error('bentuk');
      return [teks(m[0], 16), teks(m[1], 80) || 'Matkul', batasi(m[2], 0, 24, 2),
        m[3].slice(0, 15).map(k => [teks(k[0], 40) || 'Komponen', Hitung.bersih(batasi(k[1], 0, 100, 0)), Math.round(batasi(k[2], 1, 20, 1)), k[3] === 'besar' ? 'besar' : 'rata', typeof k[4] === 'number' ? batasi(k[4], 0, 100, null) : null])];
    });
  }
  function kodekan(o) {
    let s = ''; new TextEncoder().encode(JSON.stringify(o)).forEach(b => { s += String.fromCharCode(b); });
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function uraikan(t) {
    const s = atob(t.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(s, c => c.charCodeAt(0))));
  }
  const adaNilai = m => S.skenario.some(s => { const n = s.nilai[m.id]; return n && Object.values(n.k || {}).some(a => a.some(v => typeof v === 'number')); });
  // Ganti susunan bobot tanpa menghilangkan nilai. "Kuis" berisi 2 nilai cocok dengan "Kuis 1" dan "Kuis 2".
  function pasangBobot(m, daftar, sumber) {
    const lama = m.komponen, cari = n => lama.find(k => k.nama.toLowerCase() === n.toLowerCase());
    const baru = daftar.map(d => komponenBaru(...d));
    for (const s of S.skenario) {
      const w = s.nilai[m.id]; if (!w) continue;
      const k2 = {};
      for (const b of baru) {
        const sama = cari(b.nama), nomor = b.nama.match(/^(.+) (\d+)$/), induk = !sama && nomor && cari(nomor[1]);
        const a = sama ? w.k[sama.id] : induk && induk.n > 1 && induk.ambil === 'rata' && w.k[induk.id] ? [w.k[induk.id][nomor[2] - 1]] : null;
        if (a) k2[b.id] = Array.from({ length: b.n }, (_, i) => typeof a[i] === 'number' ? a[i] : null);
      }
      w.k = k2;
    }
    m.komponen = baru; m.sumber = sumber; delete S.cari[m.id];
  }
  // Terapkan bobot ke matkul yang cocok. Nilai yang sudah diisi tidak hilang.
  function terapkanPaket(paket) {
    let ubah = 0, tambah = 0;
    for (const [kode, nama, sks, komp] of paket) {
      const m = S.matkul.find(x => (kode && x.kode.toUpperCase() === kode.toUpperCase()) || x.nama.toLowerCase() === nama.toLowerCase());
      if (m) { pasangBobot(m, komp, 'teman'); ubah++; }
      else { S.matkul.push(matkulBaru({ kode, nama, sks, komponen: komp, sumber: 'teman' })); tambah++; }
    }
    return { ubah, tambah };
  }
  // Matkul tersimpan ikut dibetulkan setelah datanya diperbarui. Suntingan pengguna berstatus manual, jadi aman.
  function perbaruiSks() {
    const db = matkulProdi(prodiAsal());
    for (const m of S.matkul) {
      if (m.status === 'manual') continue;
      const d = db.find(x => x.nama === m.nama) || (m.status === 'cek' && m.kode && db.find(x => x.kode === m.kode));
      if (d) Object.assign(m, { kode: d.kode, sks: d.sks, status: d.status, catatan: d.catatan });
    }
  }
  // Data lama yang masih memakai contoh bobot dan belum berisi nilai ikut diperbarui.
  function perbaruiBobot() {
    const kena = S.matkul.filter(m => m.sumber === 'contoh' && bobotKelas(m) && !adaNilai(m));
    kena.forEach(m => pasangBobot(m, bobotKelas(m).komponen, 'kelas'));
    return kena.length;
  }

  /* ========================= 3. TAMPILAN ========================= */
  const kelasGrade = h => 'g-' + h;
  const lencana = (g, extra) => g ? `<span class="lencana ${kelasGrade(g.huruf)} ${extra || ''}">${g.huruf}</span>` : `<span class="lencana g-kosong ${extra || ''}">Isi</span>`;

  // Mistar nilai: 0 sampai 100, diwarnai per batas huruf.
  function mistar(m, h) {
    const sk = skala(m); let atas = 100, pita = '';
    for (const s of sk) { const w = atas - s.min; if (w > 0) pita = `<i class="${kelasGrade(s.huruf)}" style="width:${w}%"></i>` + pita; atas = s.min; }
    const lang = h.langsung, ket = lang ? `Grade ${lang} diisi langsung`
      : h.mentah === null ? 'Belum ada nilai' : `Perkiraan ${angka(h.mentah)}, paling rendah ${angka(h.min)}, paling tinggi ${angka(h.max)}`;
    return `<div class="mistar" role="img" aria-label="${ket}"><div class="pita">${pita}</div>` +
      (!lang && h.terisi > 0 && h.kosong > 0.005 ? `<div class="rentang" style="left:${h.min}%;width:${h.max - h.min}%"></div>` : '') +
      (!lang && h.mentah !== null ? `<div class="jarum" style="left:${h.mentah}%"></div>` : '') + '</div>';
  }

  /* ---------- kop, bar, dan warna suasana ---------- */
  const adaE = R => R.ada.filter(b => b.h.grade.huruf === 'E').length;
  function tampilKop() {
    document.querySelectorAll('.tab button').forEach(b => { if (b.dataset.tab === S.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $('utama').hidden = S.tab !== 'ips'; $('evaluasi').hidden = S.tab !== 'evaluasi';
  }
  function tampilBar(R) {
    const ket = !R.ikut.length ? 'Belum ada matkul' : R.ips === null ? 'Isi satu nilai untuk mulai' : `Bisa ${ip2(R.min)} sampai ${ip2(R.max)}`, a = document.querySelector('.bar-angka');
    const h = `<b>${R.sk === dasar() ? 'Perkiraan IPS' : `IPS ${esc(R.sk.nama.toLowerCase())}`}</b><span>${ket}</span>`;
    if (!a) $('barIps').innerHTML = `<span class="bar-angka">${ip2(R.ips)}</span><span class="bar-ket"></span>`;
    else if (a.textContent !== ip2(R.ips)) a.outerHTML = `<span class="bar-angka">${ip2(R.ips)}</span>`; // elemen baru memutar animasi angka
    document.querySelector('.bar-ket').innerHTML = h;
  }
  // Warna aksen mengikuti level IPS. Kilat sekali saja saat IPS baru jatuh di bawah 2,00 atau ada E baru.
  let suasanaLalu = null;
  function tampilSuasana(R, bolehKilat) {
    const e = adaE(R), lvl = Hitung.level(R.ips), rendah = lvl === 1, akar = document.documentElement;
    akar.dataset.level = lvl;
    // Rona 4 (merah) di IPS 2,00 ke bawah, kuning di tengah, 144 (hijau) di 4,00.
    akar.style.setProperty('--rona', Math.round(4 + Math.max(0, (R.ips || 0) - 2) * 70));
    if (bolehKilat && suasanaLalu && ((rendah && !suasanaLalu.rendah) || e > suasanaLalu.e)) {
      const b = document.body; b.classList.remove('kilat'); void b.offsetWidth; b.classList.add('kilat');
    }
    suasanaLalu = { rendah, e };
  }
  document.addEventListener('animationend', ev => { if (ev.animationName === 'getar') document.body.classList.remove('kilat'); });

  /* ---------- langkah 1: jurusan dan semester ---------- */
  const cariProdi = v => { const [f, d] = String(v).split('/'), fak = DB.FAKULTAS.find(x => x.id === f); return fak && fak.departemen.find(x => x.id === d); };
  const jumlahSks = a => angka(a.reduce((s, m) => s + m.sks, 0));
  // Matkul satu semester. Peminatan hanya ada di sebagian prodi.
  function matkulSemester(d, n, pem) {
    const s = d.semester[n]; if (!s.peminatan) return s.matkul;
    return [...s.matkul, ...(s.peminatan[pem] || Object.values(s.peminatan)[0])];
  }
  const pilihanProdi = (v, tambahan) => (tambahan || '') + DB.FAKULTAS.map(f => `<optgroup label="${esc(f.nama)}">${f.departemen.map(d => `<option value="${f.id}/${d.id}"${v === `${f.id}/${d.id}` ? ' selected' : ''}>${esc(d.nama)}</option>`).join('')}</optgroup>`).join('');
  const pilihanSemester = (d, n) => Object.keys(d.semester).map(x => `<option value="${x}"${+x === n ? ' selected' : ''}>Semester ${x}</option>`).join('');
  const pilihanPeminatan = (s, p) => Object.keys(s.peminatan).map(x => `<option${x === p ? ' selected' : ''}>${esc(x)}</option>`).join('');
  function tampilKepala() {
    const d = prodiAsal(), s = d && d.semester[S.asal.semester];
    const cek = S.matkul.filter(m => m.status === 'cek').length;
    const catatan = d ? [d.catatan, s && s.catatan].filter(Boolean) : [];
    $('kepala').innerHTML = `<div class="pilih">
        <label>Jurusan<select data-act="pilih-prodi" data-kunci="prodi">${pilihanProdi(`${S.asal.fakultas}/${S.asal.departemen}`, d ? '' : `<option value="" selected>${esc(S.asal.departemen || 'Susunan sendiri')}</option>`)}</select></label>
        ${d ? `<label>Semester<select data-act="pilih-semester" data-kunci="semester">${pilihanSemester(d, S.asal.semester)}</select></label>` : ''}
        ${s && s.peminatan ? `<label class="penuh">Peminatan<select data-act="pilih-peminatan" data-kunci="peminatan">${pilihanPeminatan(s, S.asal.peminatan)}</select></label>` : ''}</div>
      ${d ? `<p class="status">${cek ? `<span class="tanda cek">${cek} matkul perlu cek</span>` : '<span class="tanda ok">Terverifikasi</span>'} <a href="${d.sumber}" target="_blank" rel="noopener">${d.handbook ? 'Sumber kurikulum' : 'myITS Handbook'}</a>${d.handbook ? ` <a href="${d.handbook}" target="_blank" rel="noopener">myITS Handbook</a>` : ''}</p>` : ''}
      ${catatan.map(c => `<p class="ket">${esc(c)}</p>`).join('')}`;
  }
  function muatSemester(fak, dep, sem, pem) {
    const d = cariProdi(`${fak}/${dep}`), n = d.semester[sem] ? sem : 1, dulu = salinan();
    S.matkul = matkulSemester(d, n, pem).map(matkulBaru);
    S.asal = { fakultas: fak, departemen: dep, semester: n, peminatan: pem || '' };
    S.skenario.forEach(s => { s.nilai = {}; }); S.cari = {}; S.buka = null; mengatur = null;
    gambar(); toast(`${d.nama} semester ${n} dimuat.`, dulu);
  }

  /* ---------- langkah 2: isi nilai ---------- */
  let mengatur = null, opsiBuka = null; // matkul yang bobotnya sedang diatur, komponen yang opsinya terbuka
  function tampilDaftar() {
    $('daftar').innerHTML = S.matkul.length ? S.matkul.map(kartu).join('') : '<p class="kosong-daftar">Belum ada matkul. Pilih jurusan di atas atau tambah sendiri.</p>';
  }
  function kartu(m) {
    const buka = S.buka === m.id;
    return `<article class="mk${buka ? ' buka' : ''}${m.hitung !== 'ya' ? ' redup' : ''}" data-mk="${m.id}">
      <button class="mk-kepala" data-act="buka-matkul" aria-expanded="${buka}" aria-controls="isi-${m.id}">
        <span class="mk-nama"><b>${esc(m.nama)}</b><span class="mk-sub" data-bag="sub"></span></span>
        <span class="mk-nilai" data-bag="nilai"></span>
        <span class="mk-mistar" data-bag="mistar"></span>
      </button>
      <div class="mk-isi" id="isi-${m.id}" ${buka ? '' : 'hidden'}>${!buka ? '' : mengatur === m.id ? aturBobot(m) : isiMatkul(m)}</div></article>`;
  }
  function isiMatkul(m) {
    const sk = skAktif(), ikut = sk !== dasar(), g = (sk.nilai[m.id] && sk.nilai[m.id].g) || '';
    const gDasar = ikut && dasar().nilai[m.id] && dasar().nilai[m.id].g;
    const opsi = (v, t) => `<option value="${v}"${v === g ? ' selected' : ''}>${t}</option>`;
    const kosongTeks = gDasar && gDasar !== '-' ? `Ikut ${esc(dasar().nama)} (${gDasar})` : 'Belum tahu';
    return `${['cek', 'slot'].includes(m.status) ? `<p class="ket">${m.status === 'cek' ? '<span class="tanda cek">Perlu cek</span> ' : ''}${esc(m.catatan)}</p>` : ''}
      ${ikut ? `<p class="ket">Nilai di sini hanya untuk skenario ${esc(sk.nama)}.</p>` : ''}
      <div class="komp nilai-semua"><div class="k judul-kolom" aria-hidden="true"><span></span><span>Bobot</span><span>Nilai</span></div>${m.komponen.map(k => barisNilai(m, k, sk)).join('')}</div>
      <div class="sumber"><div data-bag="bobot"></div><span data-bag="sumber"></span></div>
      <div class="coba">${pilihSusunan(m, 'Coba bobot lain')}<button class="tb" data-act="atur-bobot">Ubah komponen</button></div>
      <section class="butuh"><h3 data-bag="judul"></h3><div data-bag="cari"></div><div data-bag="target"></div></section>
      <details class="lain"><summary>Lainnya</summary><div class="lain-isi">
        <div data-bag="rinci"></div>
        <label class="kecil">Grade sudah keluar?<select data-act="grade-langsung">${opsi('', kosongTeks)}${gDasar && gDasar !== '-' ? opsi('-', 'Hitung dari nilai') : ''}${HURUF.map(h => opsi(h, h)).join('')}</select></label>
        <div class="aksi"><button class="tb kecil" data-act="ubah-matkul">Ubah matkul</button><button class="tb kecil bahaya" data-act="hapus-matkul">Hapus matkul</button></div></div></details>`;
  }
  const kotakBobot = k => `<span class="k-persen"><input class="k-bobot" data-isi="bobot" data-kunci="b-${k.id}" inputmode="decimal" autocomplete="off" value="${String(k.bobot).replace('.', ',')}" aria-label="Bobot ${esc(k.nama)} dalam persen">%</span>`;
  // Susunan jadi, persennya ikut ditulis supaya gampang dibandingkan.
  function pilihSusunan(m, judul) {
    const isi = d => d.map(k => `${k[0]} ${angka(k[1])}`).join(', '), kls = bobotKelas(m);
    return `<select data-act="contoh-bobot" aria-label="${judul}"><option value="">${judul}</option>${kls ? `<option value="kelas">Catatan kelas: ${esc(isi(kls.komponen))}</option>` : ''}${Object.entries(DB.CONTOH_BOBOT).map(([k, v]) => `<option value="${k}">${esc(v.nama)}: ${esc(isi(v.komponen))}</option>`).join('')}</select>`;
  }
  function barisNilai(m, k, sk) {
    const inp = Array.from({ length: k.n }, (_, i) => {
      const v = nilaiSendiri(sk, m, k, i), d = sk === dasar() ? null : nilaiSendiri(dasar(), m, k, i);
      return `<input class="nilai" enterkeyhint="next" data-isi="nilai" data-i="${i}" data-kunci="n-${k.id}-${i}" inputmode="decimal" autocomplete="off" value="${v === null ? '' : String(v).replace('.', ',')}" placeholder="${d === null ? (k.n > 1 ? `ke-${i + 1}` : '0–100') : String(d).replace('.', ',')}" aria-label="Nilai ${esc(k.nama)}${k.n > 1 ? ' ' + (i + 1) : ''}">`;
    }).join('');
    const tanda = [k.n > 1 && k.ambil === 'besar' ? 'diambil yang terbesar' : '', k.lulus !== null ? `di bawah ${angka(k.lulus)} jadi E` : ''].filter(Boolean).join(', ');
    return `<div class="k${k.n > 1 ? ' lebar' : ''}" data-k="${k.id}"><span class="k-label">${esc(k.nama)}${tanda ? `<small>${tanda}</small>` : ''}</span>${kotakBobot(k)}<div class="k-nilai${k.n > 1 ? ' banyak' : ''}">${inp}</div></div>`;
  }
  // Mode ubah bobot: nama, persen, dan opsi tiap komponen. Kotak nilainya disembunyikan dulu.
  function aturBobot(m) {
    return `<h3>Samakan dengan RPS dosenmu</h3>
      <div class="komp atur">${m.komponen.map(barisBobot).join('')}</div>
      <div class="bobot-total" data-bag="bobot"></div>
      <div class="cepat"><span id="cp-${m.id}">Tambah komponen</span><div role="group" aria-labelledby="cp-${m.id}">${pilihanKomponen(m).map(n => `<button class="tb kecil" data-act="tambah-komponen" data-nama="${esc(n)}">${esc(n)}</button>`).join('')}<button class="tb kecil" data-act="tambah-komponen" data-nama="">Lainnya</button></div></div>
      <button class="tb utama" data-act="selesai-bobot">Selesai</button>`;
  }
  // Kuis dan tugas besar otomatis diberi nomor berikutnya: Kuis 1, Kuis 2, Kuis 3.
  function pilihanKomponen(m) {
    const ada = m.komponen.map(k => k.nama.toLowerCase());
    const lanjut = n => { const j = ada.filter(x => x === n.toLowerCase() || x.startsWith(n.toLowerCase() + ' ')); if (!j.length) return n + ' 1'; let i = 2; while (ada.includes(`${n} ${i}`.toLowerCase())) i++; return `${n} ${i}`; };
    return [lanjut('Kuis'), lanjut('Tugas besar'), ...['Tugas', 'Praktikum', 'Proyek', 'Presentasi', 'Keaktifan', 'ETS', 'EAS'].filter(n => !ada.includes(n.toLowerCase()))];
  }
  function barisBobot(k) {
    return `<div class="k" data-k="${k.id}">
      <input class="k-nama" data-isi="nama" data-kunci="m-${k.id}" maxlength="40" value="${esc(k.nama)}" aria-label="Nama komponen">
      ${kotakBobot(k)}
      <button class="tb kecil" data-act="opsi" aria-expanded="${opsiBuka === k.id}" aria-label="Opsi ${esc(k.nama)}">Opsi</button>
      ${opsiBuka === k.id ? opsiKomponen(k) : ''}</div>`;
  }
  function opsiKomponen(k) {
    return `<div class="k-opsi">
      <div class="langkah"><span>Banyak nilai</span><button class="tb kecil" data-act="nilai-kurang" aria-label="Kurangi kolom nilai"${k.n < 2 ? ' disabled' : ''}>−</button><b>${k.n}</b><button class="tb kecil" data-act="nilai-tambah" aria-label="Tambah kolom nilai"${k.n >= 20 ? ' disabled' : ''}>+</button></div>
      ${k.n > 1 ? `<label class="kecil">Cara menghitungnya<select data-act="cara-ambil"><option value="rata">Dirata-rata</option><option value="besar"${k.ambil === 'besar' ? ' selected' : ''}>Ambil yang terbesar</option></select></label>` : ''}
      <label class="kecil">Batas lulus, di bawahnya jadi E<input data-isi="lulus" data-kunci="l-${k.id}" inputmode="decimal" autocomplete="off" placeholder="tidak ada" value="${k.lulus === null ? '' : String(k.lulus).replace('.', ',')}"></label>
      <div class="aksi">${k.n > 1 && k.ambil === 'rata' ? `<button class="tb kecil" data-act="pisah">Pisah jadi ${k.n} komponen</button>` : ''}<button class="tb kecil bahaya" data-act="hapus-komponen">Hapus ${esc(k.nama)}</button></div></div>`;
  }

  const taruh = (el, bag, html) => { const e = el.querySelector(`[data-bag="${bag}"]`); if (e && e.innerHTML !== html) e.innerHTML = html; };
  function segarkanMatkul(m, h) {
    const el = document.querySelector(`[data-mk="${m.id}"]`); if (!el) return;
    const ket = [`${angka(m.sks)} SKS`, m.hitung === 'tunda' ? 'nilai belum keluar' : m.hitung === 'tidak' ? 'tidak dihitung' : '', m.ulang ? 'mengulang' : '', m.status === 'cek' && S.buka !== m.id ? '<em>perlu cek</em>' : m.status === 'slot' ? 'pilih sendiri' : ''].filter(Boolean).join(', ');
    taruh(el, 'sub', ket + (!h.pas && !h.langsung ? ` <em class="awas">bobot ${angka(h.total)}%</em>` : ''));
    taruh(el, 'nilai', `${h.langsung || h.akhir === null ? '' : `<span class="angka">${nilaiAkhir(h.akhir)}</span>`}${lencana(h.grade)}`);
    taruh(el, 'mistar', h.langsung || h.mentah === null ? '' : mistar(m, h));
    if (S.buka !== m.id) return;
    taruh(el, 'bobot', h.pas ? '<span class="pas">Total 100%</span>' :
      `<p class="salah">Total bobot ${angka(h.total)}%, harus 100%.</p> <button class="tb kecil" data-act="normalkan">Jadikan 100%</button>`);
    if (mengatur === m.id) return;
    taruh(el, 'sumber', `<span class="tanda ${['contoh', 'kelas'].includes(m.sumber) ? 'cek' : 'ok'}">${SUMBER_BOBOT[m.sumber]}</span>`);
    taruh(el, 'rinci', rincian(m, h));
    tampilCari(el, m, h);
    tampilTarget(el, m, h);
  }
  function rincian(m, h) {
    const b = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`;
    const kode = m.kode ? b('Kode', esc(m.kode)) : '';
    if (!h.grade) return kode ? `<dl class="fakta">${kode}</dl>` : '';
    const mutu = b('Mutu', `${angka(m.sks)} × ${angka(h.grade.indeks, 2)} = ${angka(m.sks * h.grade.indeks)}`);
    if (h.langsung) return `<dl class="fakta">${kode}${mutu}</dl>`;
    return `<dl class="fakta">${kode}${h.akhir === h.mentah ? '' : b('Sebelum dibulatkan', nilaiAkhir(h.mentah))}${b('Poin terkumpul', `${angka(h.terkumpul)} dari ${angka(h.terisi)}`)}
      ${h.kosong > 0.005 ? b('Kemungkinan', `${h.gradeMin.huruf} sampai ${h.gradeMax.huruf}`) : ''}${mutu}</dl>`;
  }
  const kompKosong = (m, sk) => isian(sk, m).filter(k => k.bobot > 0 && k.nilai.includes(null));
  function tampilCari(el, m, h) {
    const kosong = kompKosong(m, skAktif()), c = S.cari[m.id] || { t: 'semua', kira: {} };
    const t = kosong.some(k => k.id === c.t) ? c.t : 'semua', satu = kosong.length === 1 ? kosong[0] : kosong.find(k => k.id === t);
    taruh(el, 'judul', h.langsung ? 'Grade sudah diisi' : !kosong.length ? 'Hasilnya' : satu ? `Butuh berapa di ${esc(satu.nama)}?` : 'Butuh rata-rata berapa di sisanya?');
    const tanda = h.langsung ? 'langsung' : kosong.map(k => k.id + k.nama).join() + '|' + t;
    const kotak = el.querySelector('[data-bag="cari"]');
    if (kotak.dataset.tanda === tanda) return;
    kotak.dataset.tanda = tanda;
    if (h.langsung || kosong.length < 2) { kotak.innerHTML = ''; return; }
    kotak.innerHTML = `<select data-act="cari-target" aria-label="Cari nilai untuk"><option value="semua">Semua yang masih kosong</option>${kosong.map(k => `<option value="${k.id}"${k.id === t ? ' selected' : ''}>${esc(k.nama)} saja</option>`).join('')}</select>` +
      (t === 'semua' ? '' : `<div class="kira">${kosong.filter(k => k.id !== t).map(k => `<label class="kecil">Kalau ${esc(k.nama)} dapat <input data-isi="kira" data-k="${k.id}" data-kunci="k-${k.id}" inputmode="decimal" autocomplete="off" value="${c.kira[k.id] == null ? '' : String(c.kira[k.id]).replace('.', ',')}" placeholder="${h.rata === null ? '' : angka(h.rata, 0)}"></label>`).join('')}</div>`);
  }
  function tampilTarget(el, m, h) {
    if (h.langsung) return taruh(el, 'target', `<p class="ket">Kamu mengisi grade ${h.langsung}. Ubah lewat “Lainnya”.</p>`);
    if (h.total <= 0) return taruh(el, 'target', '<p class="ket">Isi bobotnya dulu.</p>');
    const isi = isian(skAktif(), m), c = S.cari[m.id] || { t: 'semua', kira: {} };
    const kosong = isi.filter(k => k.bobot > 0 && k.nilai.includes(null)), t = kosong.some(k => k.id === c.t) ? c.t : 'semua';
    const kira = {}; for (const k of kosong) { const v = c.kira[k.id]; kira[k.id] = v != null ? v : h.rata; }
    const gugur = h.gagal ? `<p class="salah">${esc(h.gagal.nama)} ${h.gagal.pasti ? 'di bawah' : 'diperkirakan di bawah'} ${angka(h.gagal.lulus)}, jadi matkul ini E.</p>` : '';
    const r = Hitung.butuhBerapa(isi, skala(m), mode(m), t, kira);
    if (!r.siap) return taruh(el, 'target', `<p class="ket">Isi dulu perkiraan ${esc(r.kurang.join(', '))}.</p>`);
    if (r.gagal) return taruh(el, 'target', gugur || `<p class="salah">${esc(r.gagal)} di bawah batas lulus, jadi matkul ini E.</p>`);
    taruh(el, 'target', `${gugur}<ul class="target">${r.baris.filter(b => !['D', 'E'].includes(b.huruf)).map(b => `<li class="t-${b.status}">${lencana({ huruf: b.huruf })}<span>${
      b.status === 'butuh' ? `<b>${angka(b.nilai)}</b>` : b.status === 'aman' ? (kosong.length ? 'Aman' : 'Dapat') : 'Tidak bisa'}</span></li>`).join('')}</ul>`);
  }

  /* ---------- langkah 3: hasil ---------- */
  function tampilRingkasan(R) {
    const jumlah = Object.fromEntries(HURUF.map(h => [h, 0])); R.ada.forEach(b => { jumlah[b.h.grade.huruf] += b.m.sks; });
    const n = R.ada.reduce((s, b) => s + b.m.sks, 0), sem = S.asal.semester + 1, bs = Hitung.batasSks(sem, R.ips, DB.BATAS_SKS), ada = HURUF.filter(h => jumlah[h]);
    $('panelRingkas').innerHTML = `${n ? `<div class="sebar" role="img" aria-label="${ada.map(h => `${h} ${jumlah[h]} SKS`).join(', ')}">${ada.map(h => `<span class="${kelasGrade(h)}" style="flex:${jumlah[h]}"><b>${h}</b><small>${angka(jumlah[h])} SKS</small></span>`).join('')}</div>` : ''}
      <dl class="fakta"><div><dt>Perkiraan IPS</dt><dd class="besar">${ip2(R.ips)}</dd></div>
      <div><dt>SKS yang sudah ada nilainya</dt><dd>${angka(R.sks)} dari ${angka(R.sksTotal)}</dd></div>
      ${aturanSendiri() ? '' : `<div><dt>Batas SKS semester ${sem}</dt><dd>${bs.sks === null ? '–' : `${bs.sks} SKS`}</dd></div>`}</dl>`;
    $('cumlaude').parentElement.hidden = aturanSendiri();
    // Skenario: ketuk untuk melihatnya di seluruh halaman.
    $('panelBanding').innerHTML = R.ips === null ? '' : `<h3>Kalau nilai sisanya berubah</h3><div class="banding" role="group" aria-label="Skenario">${S.skenario.map(s => {
      const r = s === R.sk ? R : hitungSkenario(s), aktif = s.id === S.aktif;
      return `<button data-act="pilih-skenario" data-sk="${s.id}" aria-pressed="${aktif}"><span>${esc(s.nama)}${s.geser ? `<small>${s.geser > 0 ? '+' : '−'}${Math.abs(s.geser)} poin</small>` : ''}</span><b>${ip2(r.ips)}</b></button>`;
    }).join('')}</div>`;
    tampilIpk(R);
  }
  function tampilIpk(R) {
    const { sks, ip } = S.ipk, ada = sks > 0 && ip !== null;
    const ulang = R.masuk.filter(b => b.m.ulang).map(b => ({ sks: b.m.sks, indeks: indeksDari(b.m.ulang) }));
    const p = Hitung.ipk(ada ? sks : 0, ada ? ip : 0, ada ? ulang : [], R.masuk.map(b => ({ sks: b.m.sks, indeks: b.h.grade.indeks })));
    const v = R.ips === null ? null : p.ip;
    $('ipkSingkat').textContent = v === null ? '' : ip2(v);
    let h = '';
    if (sks > 0 !== (ip !== null) && (sks > 0 || ip !== null)) h += '<p class="salah">Isi SKS dan IPK dua-duanya.</p>';
    if (ada && !p.valid) h += '<p class="salah">SKS matkul mengulang lebih besar dari SKS lama. Cek lagi angkanya.</p>';
    if (v !== null) h += `<p class="ipk-besar"><b>${ip2(v)}</b> perkiraan IPK${ada ? `, ${v - ip >= 0.005 ? 'naik' : ip - v >= 0.005 ? 'turun' : 'tetap'}${Math.abs(v - ip) >= 0.005 ? ' ' + ip2(Math.abs(v - ip)) : ''}` : ''}</p>`;
    $('ipkHasil').innerHTML = h;
  }
  function tampilCumlaude() {
    $('cumlaude').innerHTML = `<p><span class="tanda cek">Verifikasi naskah asli</span></p><p>IPK di atas 3,50 dan lulus paling lama 4 tahun. Predikatnya ikut IPKP, yaitu IP dari semua matkul yang pernah diambil, termasuk yang diulang.</p>
      <div class="gulir"><table><thead><tr><th>Predikat</th><th>IPKP</th><th>Nilai terendah</th></tr></thead><tbody>${DB.PREDIKAT.map(x => `<tr><td>${x.nama}</td><td>${x.ipkp}</td><td>${x.terendah}</td></tr>`).join('')}</tbody></table></div>
      <p class="ket"><a href="${DB.SUMBER.peraturan}" target="_blank" rel="noopener">Pasal 77 Peraturan Rektor 33/2025</a>. Kolom nilai terendah kurang jelas di pindaiannya.</p>`;
  }

  /* ---------- tab evaluasi ---------- */
  const kunciEval = () => prodiAsal() ? `${S.asal.fakultas}/${S.asal.departemen}` : 'custom/custom';
  // Daftar semester 1-4 prodi ini, disimpan per prodi supaya ganti jurusan tidak menghapus isian.
  function daftarEval() {
    const k = kunciEval(), d = prodiAsal();
    return S.eval[k] || (S.eval[k] = d ? [1, 2, 3, 4].flatMap(n => d.semester[n] ? matkulSemester(d, n, S.asal.peminatan).map(m => rapikanEval({ kode: m.kode, nama: m.nama, sks: m.sks, sem: n, tp: n < 3 })) : []) : []);
  }
  // Perkiraan grade di tab IPS ikut masuk ke tab Evaluasi. Grade yang diisi sendiri selalu menang.
  function sinkronEval() {
    for (const b of daftarEval()) {
      const m = S.matkul.find(x => (b.kode && x.kode === b.kode) || x.nama === b.nama); if (!m) continue;
      const g = m.hitung === 'ya' && hitungMatkul(m, dasar()).grade; b.p = g ? g.huruf : null;
    }
  }
  const indeksEval = h => h === null ? null : h === 'T' ? 0 : indeksDari(h);
  const barisEval = () => daftarEval().map(b => ({ b, sks: b.sks, sem: b.sem, tp: b.tp, n: indeksEval(b.g || b.p), n2: indeksEval(b.g2), s2: b.s2 }));
  // Sebagian prodi totalnya di bawah 36 SKS di halaman resminya, jadi syaratnya ikut data prodi itu.
  function aturanEval() {
    const d = prodiAsal(), t = d ? [1, 2].reduce((s, n) => s + d.semester[n].matkul.reduce((a, m) => a + m.sks, 0), 0) : 36;
    return { ...DB.EVALUASI, sksPersiapan: Math.min(DB.EVALUASI.sksPersiapan, t) };
  }
  const LAMPU = { kosong: 'Belum ada nilai', aman: 'Aman', waspada: 'Waspada / Mepet', rawan: 'Rawan Tidak Lolos' };
  const namaMk = a => a.map(x => esc(x.b.nama)).join(', ');
  function syaratEval(e, sem, A) {
    const y = (ok, t) => `<li class="${ok === null ? 'nanti' : ok ? 'ya' : 'tdk'}">${t}</li>`, sisa = e.tpKosong ? `, ${angka(e.tpKosong)} SKS belum ada nilainya` : '';
    if (sem === 2) return y(e.ipk === null ? null : Hitung.bersih(e.ipk) > A.ipk, `IPK ${ip2(e.ipk)}, harus di atas ${angka(A.ipk, 2)}`) +
      y(e.bebasE >= A.sksBebasE ? true : e.bebasE + e.tpKosong >= A.sksBebasE ? null : false, `${angka(e.bebasE)} SKS bebas E, minimal ${A.sksBebasE}${sisa}`) +
      (e.nol.length ? y(false, `E atau Tunda: ${namaMk(e.nol)}. Harus beres sebelum akhir semester 4.`) : '');
    return y(e.lulus ? true : e.kurangC.length || e.sksC + e.tpKosong < A.sksPersiapan ? false : null, `${angka(e.sksC)} dari ${A.sksPersiapan} SKS Tahap Persiapan sudah minimal C${sisa}`) +
      (e.kurangC.length ? y(false, `Masih di bawah C: ${namaMk(e.kurangC)}`) : '') + (e.ipk === null ? '' : `<li class="info">IPK ${ip2(e.ipk)}</li>`);
  }
  let bukaSem = null, tanya = { id: null, t: 'B', kini: null };
  function tampilEval() {
    const luar = aturanSendiri();
    ['kejar', 'ulangEval'].forEach(id => { $(id).hidden = luar; }); $('hukum').parentElement.hidden = luar; document.querySelector('.isi-eval').hidden = luar;
    if (luar) { $('lampu').innerHTML = `<article class="panel l-kosong"><h3>${esc(prodiAsal().nama)}</h3><p>Punya peraturan akademik sendiri, jadi evaluasi ini tidak berlaku. Tanya dosen walimu.</p></article>`; return; }
    const A = aturanEval(), B = barisEval(), e = { 2: Hitung.evaluasi(B, 2, A), 4: Hitung.evaluasi(B, 4, A) }, semBaru = Math.min(4, S.asal.semester);
    if (!bukaSem) bukaSem = new Set([semBaru]);
    const adaPerkiraan = daftarEval().some(b => !b.g && b.p);
    $('lampu').innerHTML = [2, 4].map(n => `<article class="panel l-${e[n].status}"><h3>Akhir semester ${n}</h3>
      <p class="lampu-status"><i aria-hidden="true"></i><b>${LAMPU[e[n].status]}${e[n].status === 'aman' && (n === 2 ? e[2].sksKosong : e[4].tpKosong) ? ' sejauh ini' : ''}</b></p>
      <ul>${syaratEval(e[n], n, A)}</ul></article>`).join('');
    // Yang harus dikejar
    const perlu = Hitung.kejarIpk(e[2], A.ipk), cukup = perlu === null ? null : [...DB.SKALA].reverse().find(s => s.indeks > perlu), kurangE = Math.max(0, A.sksBebasE - e[2].bebasE);
    const li = [];
    if (e[2].sksKosong) {
      li.push(perlu < 0 ? 'IPK akhir semester 2 sudah pasti di atas batas.' : cukup ? `Sampai akhir semester 2, IP ${angka(e[2].sksKosong)} SKS sisanya harus di atas <b>${ip2(perlu)}</b>. Cukup kalau semuanya minimal <b>${cukup.huruf}</b>.` : 'Dengan matkul yang tersisa, IPK di atas 2,00 belum terkejar di akhir semester 2. Bicarakan dengan dosen wali.');
      if (kurangE) li.push(`Butuh <b>${angka(kurangE)} SKS</b> lagi yang bebas E.`);
    }
    if (e[4].kurangC.length) li.push(`Ulang sampai minimal <b>C</b>: ${namaMk(e[4].kurangC)}.`);
    if (e[4].tpKosong) li.push('Matkul semester 1 dan 2 lainnya targetkan minimal <b>C</b>.');
    const skala2 = ['A', 'B', 'C'];
    $('kejar').innerHTML = `<h3>Yang harus dikejar</h3>${li.length ? `<ul class="kejar">${li.map(x => `<li>${x}</li>`).join('')}</ul>` : '<p>Tidak ada. Syarat Tahap Persiapan sudah terisi.</p>'}
      ${e[4].sksKosong || e[4].kurangC.length ? `<table><thead><tr><th>Kalau sisanya dapat</th><th>IPK sem 2</th><th>IPK sem 4</th></tr></thead><tbody>${skala2.map(h => `<tr><td>${lencana({ huruf: h })}</td><td>${ip2(Hitung.andai(B, 2, indeksDari(h)))}</td><td>${ip2(Hitung.andai(B, 4, indeksDari(h)))}</td></tr>`).join('')}</tbody></table>${e[4].kurangC.length ? '<p class="ket">IPK sem 4 menganggap yang di bawah C diulang dengan nilai yang sama.</p>' : ''}` : ''}`;
    // Isian
    const d = prodiAsal();
    $('ketEval').innerHTML = `${d ? esc(d.nama) : 'Susunan sendiri'}. Ganti jurusan di tab IPS.${adaPerkiraan ? ' Tanda ≈ berarti perkiraan dari tab IPS.' : ''}`;
    $('semesterEval').innerHTML = [1, 2, 3, 4].map(n => {
      const a = B.filter(x => x.sem === n), isi = a.filter(x => x.n !== null), r = Hitung.ip(isi.map(x => ({ sks: x.sks, indeks: x.n })));
      return `<details class="sem" data-sem="${n}"${bukaSem.has(n) ? ' open' : ''}><summary><b>Semester ${n}</b><span>${angka(a.reduce((s, x) => s + x.sks, 0))} SKS</span><span class="sem-ip">${r.ip === null ? 'belum ada nilai' : `IPS ${ip2(r.ip)}`}</span></summary>
        ${a.map(({ b }) => barisIsiEval(b)).join('') || '<p class="ket">Belum ada matkul.</p>'}</details>`;
    }).join('');
    tampilUlang(B, e[4], A);
  }
  const pilihGrade = (b, kol, kosong, tunda) => `<select data-act="${kol}" data-kunci="${kol}-${b.id}" class="grade ${b[kol === 'eval-g' ? 'g' : 'g2'] ? 'isi' : ''}" aria-label="${kol === 'eval-g' ? 'Grade' : 'Grade hasil mengulang'} ${esc(b.nama)}"><option value="">${kosong}</option>${[...HURUF, ...(tunda ? ['T'] : [])].map(h => `<option value="${h}"${b[kol === 'eval-g' ? 'g' : 'g2'] === h ? ' selected' : ''}>${h === 'T' ? 'Tunda' : h}</option>`).join('')}</select>`;
  function barisIsiEval(b) {
    const h = b.g || b.p, gagal = h && indeksEval(h) < 2;
    return `<div class="ev" data-ev="${b.id}"><button class="ev-nama" data-act="ubah-eval" aria-label="Ubah ${esc(b.nama)}"><b>${esc(b.nama)}</b><small>${angka(b.sks)} SKS${b.tp ? ', Tahap Persiapan' : ''}</small></button>
      ${pilihGrade(b, 'eval-g', b.p ? `≈ ${b.p}` : 'Belum', true)}
      ${gagal || b.g2 ? `<div class="ev-ulang"><span>Diulang di semester ${b.s2}, dapat</span>${pilihGrade(b, 'eval-g2', 'Belum')}</div>` : ''}</div>`;
  }
  const PUTUSAN = {
    wajib: ['Wajib diulang', 'ok', 'Harus minimal C sebelum akhir semester 4.', 'Pasal 69 (1)a.2'],
    perlu: ['Perlu diulang', 'ok', 'Syarat lulus sarjana: semua nilai minimal C.', 'Pasal 69 (1)b'],
    belum: ['Belum dilarang', 'cek', 'Larangannya berlaku setelah Tahap Persiapan lulus semua.', 'Pasal 70 (2)'],
    tidak: ['Tidak boleh', 'tdk', 'Tahap Persiapan sudah lulus dan IP-nya tidak di atas 3,25.', 'Pasal 70 (2) dan (3)'],
    boleh: ['Boleh', 'ok', 'IP di atas 3,25 dan masih di semester 4.', 'Pasal 70 (3)'],
    nanti: ['Tunggu semester 4', 'cek', 'IP-mu sudah di atas 3,25.', 'Pasal 70 (3)'],
    lewat: ['Tidak boleh', 'tdk', 'Hanya bisa selama semester 4.', 'Pasal 70 (3)'],
    tanya: ['Tanya dosen wali', 'cek', 'Larangannya cuma untuk matkul Tahap Persiapan.', 'Pasal 70 (2)']
  };
  function tampilUlang(B, e4, A) {
    const ada = B.map(x => ({ ...x, x: x.n2 !== null ? x.n2 : x.n })).filter(x => x.x !== null), op = (v, t, c) => `<option value="${v}"${String(v) === String(c) ? ' selected' : ''}>${t}</option>`;
    const judul = '<h3>Boleh mengulang nggak?</h3>';
    if (!ada.length) { $('ulangEval').innerHTML = judul + '<p class="ket">Isi minimal satu grade dulu.</p>'; return; }
    const x = ada.find(a => a.b.id === tanya.id) || ada.reduce((a, b) => b.x < a.x ? b : a), semAda = Math.max(...ada.map(a => a.sem)), kini = tanya.kini || Math.min(5, semAda + 1);
    const p = PUTUSAN[Hitung.bolehUlang(x, e4, kini, A)], ips = kini > 1 ? Hitung.ip(B.filter(b => b.sem === kini - 1 && b.n !== null).map(b => ({ sks: b.sks, indeks: b.n }))).ip : null;
    const lama = Hitung.ip(ada.map(a => ({ sks: a.sks, indeks: a.x }))).ip, baru = Hitung.ip(ada.map(a => ({ sks: a.sks, indeks: a === x ? indeksDari(tanya.t) : a.x }))).ip;
    const j = Hitung.batasSks(kini, ips, DB.BATAS_SKS), beda = baru - lama;
    $('ulangEval').innerHTML = `${judul}<label>Matkul<select data-act="tanya" data-kunci="tanya-id" name="id">${ada.map(a => op(a.b.id, `${esc(a.b.nama)} (${a.b.g2 || a.b.g || a.b.p})`, x.b.id)).join('')}</select></label>
      <div class="dua"><label>Target<select data-act="tanya" data-kunci="tanya-t" name="t">${HURUF.map(h => op(h, h, tanya.t)).join('')}</select></label>
      <label>Kamu di semester<select data-act="tanya" data-kunci="tanya-kini" name="kini">${[1, 2, 3, 4, 5].map(n => op(n, n === 5 ? '5 ke atas' : n, kini)).join('')}</select></label></div>
      <p class="putusan p-${p[1]}"><b>${p[0]}</b> ${p[2]}</p><p class="ket">${p[3]}</p>
      <dl class="fakta"><div><dt>IPK</dt><dd>${ip2(lama)} jadi ${ip2(baru)} (${beda < 0 ? '−' : '+'}${ip2(Math.abs(beda))})</dd></div><div><dt>Memakai jatah</dt><dd>${angka(x.sks)} dari ${j.sks === null ? '18 sampai 24' : j.sks} SKS</dd></div></dl>
      ${beda < 0 ? '<p class="salah">Nilai terakhir yang dipakai, jadi IPK-mu bisa turun.</p>' : ''}`;
  }
  function tampilHukum() {
    $('hukum').innerHTML = `<p><span class="tanda ok">Terverifikasi Naskah</span></p>
      <ul class="hukum">${DB.HUKUM.map(([j, t, p]) => `<li><b>${esc(j)}</b><p>${esc(t)}</p><small>${esc(p)}</small></li>`).join('')}</ul>
      <p class="ket">Catatan: E dan Tunda dihitung 0 untuk simulasi aman. Lampu “Mepet” (IPK di bawah 2,25) batas dari aplikasi. IPK pas 2,00, masa percobaan, dan efek cuti tetap konfirmasi ke dosen wali & myITS Academic.</p>
      <p class="ket"><a href="${DB.SUMBER.peraturan}" target="_blank" rel="noopener">Peraturan Rektor 33/2025</a>, <a href="${DB.SUMBER.dosenWali}" target="_blank" rel="noopener">Panduan Dosen Wali</a></p>`;
  }

  let jedaWarna = 0;
  // Saat mengetik, warna menunggu sebentar supaya "85" tidak dianggap "8" dulu.
  function segarkan(mengetik) {
    const R = hitungSkenario(skAktif());
    R.baris.forEach(b => segarkanMatkul(b.m, b.h));
    tampilBar(R); tampilRingkasan(R); sinkronEval(); simpan();
    clearTimeout(jedaWarna);
    if (mengetik) jedaWarna = setTimeout(() => tampilSuasana(R, true), 450); else tampilSuasana(R, false);
  }
  // Gambar ulang semuanya, lalu kembalikan fokus ke kotak yang sama.
  function gambar() {
    const f = document.activeElement, kunci = f && f.dataset ? f.dataset.kunci : null;
    tampilKop(); tampilKepala(); tampilDaftar(); segarkan(); tampilEval();
    if (kunci) { const e = document.querySelector(`main [data-kunci="${kunci}"]`); if (e) { e.focus({ preventScroll: true }); if (e.select && e.tagName === 'INPUT') e.select(); } }
  }

  /* ---------- toast ---------- */
  const kotakToast = document.getElementById('toast'); // dipegang terus, karena isi dialog tempatnya menumpang bisa digambar ulang
  let jam;
  function toast(pesan, batal) {
    const t = kotakToast;
    t.innerHTML = `<span>${esc(pesan)}</span>${batal ? '<button class="tb kecil">Batalkan</button>' : ''}`;
    t.classList.add('tampil');
    // Toast harus tetap terlihat saat ada dialog terbuka.
    const d = document.querySelector('dialog[open]'); (d || document.body).appendChild(t);
    if (batal) t.querySelector('button').onclick = () => { S = batal; t.classList.remove('tampil'); $('dlgMulai').close(); isiIpk(); gambar(); };
    clearTimeout(jam); jam = setTimeout(() => t.classList.remove('tampil'), batal ? 8000 : 3600);
  }
  const salinan = () => JSON.parse(JSON.stringify(S));

  /* ---------- dialog ---------- */
  const kepalaDlg = (id, j) => `<div class="dlg-kepala"><h2 id="${id}">${j}</h2><button class="ikon" data-act="tutup" aria-label="Tutup">×</button></div>`;
  function bukaDialog(id) {
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    if (DIALOG[id]) DIALOG[id]();
    $(id).showModal();
  }
  const isianAmbang = (a, wajib) => `<div class="ambang">${HURUF.filter(h => h !== 'E').map(h => `<label>${lencana({ huruf: h })}<input name="amb-${h}" inputmode="decimal" autocomplete="off" value="${a ? String(a[h]).replace('.', ',') : ''}" placeholder="${wajib ? '' : String(S.ambang[h]).replace('.', ',')}" aria-label="Batas bawah ${h}"></label>`).join('')}</div>`;
  function bacaAmbang(f, cad) {
    const o = {}; let isi = false;
    for (const h of HURUF) { if (h === 'E') { o.E = 0; continue; } const v = baca(f.elements['amb-' + h].value); if (v !== null) isi = true; o[h] = v === null ? S.ambang[h] : v; }
    return isi ? rapikanAmbang(o, undefined) : cad;
  }
  const pilihanMode = (v, kosong) => (kosong ? `<option value="">${kosong}</option>` : '') + Object.entries(MODE).map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join('');

  // Saran nama matkul: prodi sendiri dulu, lalu prodi lain untuk lintas jurusan.
  function saranMatkul() {
    const lihat = new Set();
    return [...matkulProdi(prodiAsal()), ...semuaMatkulDb].filter(x => x.kode && !/X/.test(x.kode) && !lihat.has(x.nama) && lihat.add(x.nama));
  }
  let sunting = null, terima = null, suntingEval = null, mulai = {};
  const DIALOG = {
    // Popup awal: fakultas, departemen, semester. Satu pertanyaan per layar.
    dlgMulai() {
      const f = DB.FAKULTAS.find(x => x.id === mulai.f), d = f && f.departemen.find(x => x.id === mulai.d), langkah = d ? 3 : f ? 2 : 1;
      const b = (v, t) => `<button class="tb" data-act="mulai" data-v="${v}">${esc(t)}</button>`;
      $('dlgMulai').innerHTML = kepalaDlg('jMulai', ['Fakultas apa?', 'Departemen apa?', 'Semester berapa?'][langkah - 1]) + `<p class="ket">Langkah ${langkah} dari 3${d ? `, ${esc(d.nama)}` : ''}</p>
        <div class="opsi-mulai${d ? ' angka-mulai' : ''}">${d ? Object.keys(d.semester).map(n => b(n, n)).join('') : f ? f.departemen.map(x => b(x.id, x.nama)).join('') : DB.FAKULTAS.map(x => b(x.id, x.nama)).join('') + b('lain', 'Lainnya')}</div>
        ${f ? '<button class="tb kecil" data-act="mulai-kembali">Kembali</button>' : ''}`;
      $('jMulai').tabIndex = -1; $('jMulai').focus(); // pembaca layar membacakan pertanyaan barunya
    },
    dlgMenu() {
      const b = (act, j, d) => `<button class="menu" data-act="${act}"${d ? ` data-dialog="${d}"` : ''}>${j}</button>`;
      $('dlgMenu').innerHTML = kepalaDlg('jMenu', 'Menu') +
        b('buka', 'Bagikan bobot ke teman', 'dlgBagi') +
        b('buka', 'Ambil matkul dari semester lain', 'dlgMuat') +
        b('buka', 'Atur skenario', 'dlgSkenario') +
        b('buka', 'Atur batas nilai dan pembulatan', 'dlgAtur') +
        b('salin-ringkasan', 'Salin ringkasan') +
        b('cetak', 'Cetak atau simpan PDF') +
        b('unduh-cadangan', 'Unduh cadangan') +
        b('pilih-berkas', 'Buka cadangan atau berkas bobot') +
        b('kosongkan-nilai', 'Kosongkan semua nilai') +
        b('reset', 'Mulai dari awal');
    },
    dlgAtur() {
      $('dlgAtur').innerHTML = kepalaDlg('jAtur', 'Aturan nilai') + `<form data-form="atur">
        <fieldset><legend>Batas bawah tiap huruf</legend>${isianAmbang(S.ambang, true)}
        <p class="ket">Bawaan dari Peraturan Rektor 33/2025 Pasal 68: 86, 76, 66, 61, 56, 41. Dosen tertentu bisa beda, atur lewat “Ubah matkul”.</p></fieldset>
        <label>Pembulatan nilai akhir<select name="bulat">${pilihanMode(S.bulat)}</select></label>
        <p class="ket">Ada dosen yang membulatkan, ada yang tidak.</p>
        <label class="centang"><input type="checkbox" name="hitungE"${S.hitungE ? ' checked' : ''}> Hitung nilai E sebagai 0 di IPS</label>
        <p class="ket">Pasal 68 ayat 5 menyebut IPS dihitung dari matkul yang lulus. Matikan kalau mau ikut bunyi itu. Rentang terendah selalu menghitung E sebagai 0.</p>
        <p class="salah" data-galat hidden></p>
        <div class="dlg-aksi"><button type="button" class="tb" data-act="ambang-its">Pakai batas ITS</button><button class="tb utama">Simpan aturan</button></div></form>`;
    },
    dlgMatkul() {
      const m = sunting ? cariMatkul(sunting) : null;
      const op = (v, t, c) => `<option value="${v}"${v === c ? ' selected' : ''}>${t}</option>`;
      $('dlgMatkul').innerHTML = kepalaDlg('jMatkul', m ? 'Ubah matkul' : 'Tambah matkul') + `<form data-form="matkul">
        <label>Nama matkul<input name="nama" required maxlength="80" list="saran" autocomplete="off" value="${m ? esc(m.nama) : ''}"></label>
        <datalist id="saran">${saranMatkul().map(s => `<option value="${esc(s.nama)}">${s.kode}, ${s.sks} SKS</option>`).join('')}</datalist>
        <div class="dua"><label>Kode<input name="kode" maxlength="16" autocomplete="off" value="${m ? esc(m.kode) : ''}" placeholder="boleh kosong"></label>
        <label>SKS<input name="sks" required inputmode="numeric" autocomplete="off" value="${m ? String(m.sks).replace('.', ',') : ''}"></label></div>
        ${m ? '' : `<label>Contoh bobot awal<select name="jenis">${Object.entries(DB.CONTOH_BOBOT).map(([k, v]) => `<option value="${k}">${v.nama}</option>`).join('')}</select></label>`}
        <label>Status<select name="hitung">${op('ya', 'Dihitung di IPS', m && m.hitung)}${op('tunda', 'Nilai belum keluar atau tunda', m && m.hitung)}${op('tidak', 'Tidak dihitung', m && m.hitung)}</select></label>
        <label>Mengulang?<select name="ulang"><option value="">Tidak, baru pertama kali</option>${HURUF.map(h => op(h, `Ya, dulu dapat ${h}`, m && m.ulang)).join('')}</select></label>
        <details${m && (m.ambang || m.bulat) ? ' open' : ''}><summary>Aturan khusus dosen ini</summary>
          <label>Pembulatan<select name="bulat">${pilihanMode(m && m.bulat, 'Ikut aturan umum')}</select></label>
          <p class="ket">Batas bawah tiap huruf. Kosongkan semua untuk ikut aturan umum.</p>${isianAmbang(m && m.ambang, false)}</details>
        <p class="salah" data-galat hidden></p>
        <div class="dlg-aksi"><button type="button" class="tb" data-act="tutup">Batal</button><button class="tb utama">${m ? 'Simpan perubahan' : 'Tambah matkul'}</button></div></form>`;
    },
    dlgEval() {
      const b = daftarEval().find(x => x.id === suntingEval), op = (v, c) => `<option${v === c ? ' selected' : ''}>${v}</option>`, sem = b ? b.sem : 1;
      $('dlgEval').innerHTML = kepalaDlg('jEval', b ? 'Ubah matkul' : 'Tambah matkul') + `<form data-form="eval">
        <label>Nama matkul<input name="nama" required maxlength="80" autocomplete="off" value="${b ? esc(b.nama) : ''}"></label>
        <div class="dua"><label>Kode<input name="kode" maxlength="16" autocomplete="off" placeholder="boleh kosong" value="${b ? esc(b.kode) : ''}"></label>
        <label>SKS<input name="sks" required inputmode="numeric" autocomplete="off" value="${b ? String(b.sks).replace('.', ',') : ''}"></label></div>
        <label>Semester<select name="sem">${[1, 2, 3, 4].map(n => op(n, sem)).join('')}</select></label>
        <label class="centang"><input type="checkbox" name="tp"${!b || b.tp ? ' checked' : ''}> Matkul Tahap Persiapan</label>
        <div class="dua"><label>Hasil mengulang<select name="g2"><option value="">Belum</option>${HURUF.map(h => op(h, b && b.g2)).join('')}</select></label>
        <label>Diulang di semester<select name="s2">${[1, 2, 3, 4].map(n => op(n, b ? b.s2 : 3)).join('')}</select></label></div>
        <p class="salah" data-galat hidden></p>
        <div class="dlg-aksi">${b ? '<button type="button" class="tb bahaya" data-act="hapus-eval">Hapus</button>' : ''}<button class="tb utama">Simpan</button></div></form>`;
    },
    dlgMuat() {
      $('dlgMuat').innerHTML = kepalaDlg('jMuat', 'Ambil matkul dari semester lain') + `<form data-form="muat">
        <label>Jurusan<select name="prodi" data-act="muat-ubah">${pilihanProdi(`${S.asal.fakultas}/${S.asal.departemen}`)}<option value="custom"${prodiAsal() ? '' : ' selected'}>Preset buatanku</option></select></label>
        <div data-bag="muat"></div>
        <div class="dlg-aksi" data-bag="muat-aksi"></div></form>
        <details><summary>Simpan daftar sekarang jadi preset</summary><form data-form="simpan-preset"><label>Nama preset<input name="nama" required maxlength="60" placeholder="mis. Teknik Kelautan semester 1"></label><button class="tb">Simpan preset</button></form></details>`;
      isiMuat();
    },
    dlgSkenario() {
      $('dlgSkenario').innerHTML = kepalaDlg('jSkenario', 'Atur skenario') + `<p class="ket">${esc(dasar().nama)} jadi patokan. Skenario lain memakai nilai yang sama, kecuali yang kamu ganti di sana.</p>
        <form data-form="skenario">${S.skenario.map((s, i) => `<div class="sk-baris"><label>Nama<input name="n${i}" maxlength="24" required value="${esc(s.nama)}"></label><label>Geser tebakan<input name="g${i}" inputmode="numeric" autocomplete="off" value="${s.geser}"></label>
        <button type="button" class="tb kecil" data-act="gandakan" data-sk="${s.id}"${S.skenario.length > 5 ? ' disabled' : ''}>Duplikat</button>${i ? `<button type="button" class="tb kecil bahaya" data-act="hapus-skenario" data-sk="${s.id}">Hapus</button>` : ''}</div>`).join('')}
        <p class="ket">Geser tebakan mengatur nilai yang masih kosong. Contoh: −10 berarti rata-ratamu dikurangi 10 poin.</p>
        <div class="dlg-aksi"><button class="tb utama">Simpan skenario</button></div></form>`;
    },
    dlgBagi() {
      const lokal = location.protocol === 'file:';
      $('dlgBagi').innerHTML = kepalaDlg('jBagi', 'Bagikan bobot') + `<p>Yang ikut: nama matkul, SKS, dan bobot komponen. Nilaimu tidak ikut.</p>
        <fieldset data-bag="bagi-pilih"><legend>Pilih matkul</legend>${S.matkul.map(m => `<label class="centang"><input type="checkbox" data-act="bagi-ubah" value="${m.id}"${m.sumber !== 'contoh' ? ' checked' : ''}><span>${esc(m.nama)}<small>${SUMBER_BOBOT[m.sumber]}</small></span></label>`).join('')}</fieldset>
        <p class="ket">Matkul yang bobotnya masih contoh tidak dicentang, supaya temanmu tidak mengira itu bobot asli.</p>
        ${lokal ? '<p class="salah">Link baru bisa dipakai teman setelah aplikasi ini kamu pasang di GitHub Pages. Untuk sekarang pakai berkas.</p>' : ''}
        <label>Link<input id="linkBagi" readonly data-kunci="link"></label>
        <div class="dlg-aksi"><button class="tb" data-act="unduh-bobot">Unduh berkas</button><button class="tb utama" data-act="salin-link">Salin link</button></div>`;
      segarkanLink();
    },
    dlgTerima() {
      $('dlgTerima').innerHTML = kepalaDlg('jTerima', 'Bobot dari teman') + `<p>Berisi ${terima.length} matkul. Nilai yang sudah kamu isi tetap aman selama nama komponennya sama.</p>
        <ul class="terima">${terima.map(m => `<li><b>${esc(m[1])}</b> <span>${angka(m[2])} SKS</span><br>${m[3].map(k => `${esc(k[0])} ${angka(k[1])}%${k[3] === 'besar' ? ' (nilai terbesar)' : ''}${k[4] !== null ? ` (batas lulus ${angka(k[4])})` : ''}`).join(', ')}</li>`).join('')}</ul>
        <p class="ket">Aplikasi ini tidak bisa memastikan bobotnya benar. Cocokkan dengan RPS.</p>
        <div class="dlg-aksi"><button class="tb" data-act="tutup">Jangan pakai</button><button class="tb utama" data-act="pakai-terima">Pakai bobot ini</button></div>`;
    }
  };
  const tanyaAwal = () => { mulai = {}; bukaDialog('dlgMulai'); $('jMulai').focus(); };
  function isiMuat() {
    const d = $('dlgMuat'), dep = cariProdi(d.querySelector('[name=prodi]').value);
    const lama = { sem: d.querySelector('[name=semester]'), pem: d.querySelector('[name=peminatan]') };
    let isi, bisa = true;
    if (!dep) {
      bisa = S.preset.length > 0;
      isi = bisa ? `<label>Preset<select name="preset">${S.preset.map(p => `<option value="${p.id}">${esc(p.nama)} (${p.isi.length} matkul)</option>`).join('')}</select></label><button type="button" class="tb kecil bahaya" data-act="hapus-preset">Hapus preset ini</button>`
        : '<p class="ket">Belum ada preset. Susun matkulmu, lalu simpan di bawah.</p><button type="button" class="tb" data-act="mulai-kosong">Mulai dengan daftar kosong</button>';
    } else {
      const mau = +(lama.sem ? lama.sem.value : S.asal.semester), n = dep.semester[mau] ? mau : 1, s = dep.semester[n], pem = lama.pem ? lama.pem.value : S.asal.peminatan, daftar = matkulSemester(dep, n, pem);
      isi = `<label>Semester<select name="semester" data-act="muat-ubah">${pilihanSemester(dep, n)}</select></label>
        ${s.peminatan ? `<label>Peminatan<select name="peminatan" data-act="muat-ubah">${pilihanPeminatan(s, pem)}</select></label>` : ''}
        <ul class="daftar-muat">${daftar.map(m => `<li>${esc(m.nama)} <span>${m.sks} SKS</span></li>`).join('')}</ul>`;
    }
    d.querySelector('[data-bag="muat"]').innerHTML = isi;
    d.querySelector('[data-bag="muat-aksi"]').innerHTML = bisa ? '<button class="tb" name="cara" value="ganti">Ganti daftar</button><button class="tb utama" name="cara" value="tambah">Tambahkan ke daftar</button>' : '';
  }
  const terpilihBagi = () => { const id = [...$('dlgBagi').querySelectorAll('[data-act="bagi-ubah"]:checked')].map(x => x.value); return S.matkul.filter(m => id.includes(m.id)); };
  function segarkanLink() {
    const p = terpilihBagi(), i = $('linkBagi');
    i.value = p.length ? location.href.split('#')[0] + '#bobot=' + kodekan({ v: 1, m: buatPaket(p) }) : '';
    i.placeholder = 'Pilih minimal satu matkul';
    $('dlgBagi').querySelectorAll('.dlg-aksi button').forEach(b => { b.disabled = !p.length; });
  }

  /* ---------- keluaran: teks, berkas, cetak ---------- */
  function ringkasEval() {
    if (aturanSendiri()) return [];
    const A = aturanEval(), B = barisEval();
    return [2, 4].map(n => { const e = Hitung.evaluasi(B, n, A); return `Evaluasi akhir semester ${n}: ${LAMPU[e.status]}${e.ipk === null ? '' : ` (IPK ${ip2(e.ipk)}, ${n === 2 ? `${angka(e.bebasE)} SKS bebas E` : `${angka(e.sksC)} dari ${A.sksPersiapan} SKS minimal C`}${e.tpKosong ? `, ${angka(e.tpKosong)} SKS belum ada nilainya` : ''})`}`; });
  }
  function ringkasanTeks() {
    const R = hitungSkenario(skAktif());
    return [`Simulasi IPS (${R.sk.nama}): ${ip2(R.ips)}`, `Rentang ${ip2(R.min)} sampai ${ip2(R.max)}, ${angka(R.sks)} dari ${angka(R.sksTotal)} SKS dihitung`, '',
      ...R.baris.map(({ m, h }) => `${m.nama} (${angka(m.sks)} SKS): ${m.hitung !== 'ya' ? 'tidak dihitung' : !h.grade ? 'belum ada nilai' : h.langsung ? h.langsung : `${h.grade.huruf}, ${nilaiAkhir(h.akhir)}${h.kosong > 0.005 ? ' (perkiraan)' : ''}`}`),
      '', ...ringkasEval(), '', 'Perkiraan, bukan nilai resmi ITS.'].join('\n');
  }
  async function salin(t, pesan) {
    try { await navigator.clipboard.writeText(t); }
    catch (e) {
      const a = document.createElement('textarea'); a.value = t; (document.querySelector('dialog[open]') || document.body).appendChild(a); a.select();
      const ok = document.execCommand('copy'); a.remove();
      if (!ok) return toast('Browser menolak menyalin. Salin manual dari kotaknya.');
    }
    toast(pesan);
  }
  function unduh(nama, o) {
    const u = URL.createObjectURL(new Blob([JSON.stringify(o, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = u; a.download = nama; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000);
  }
  function siapkanCetak() {
    const R = hitungSkenario(skAktif());
    $('cetak').innerHTML = `<h1>Simulasi IPS: ${ip2(R.ips)}</h1><p>Skenario ${esc(R.sk.nama)}. Rentang ${ip2(R.min)} sampai ${ip2(R.max)}. SKS dihitung ${angka(R.sks)} dari ${angka(R.sksTotal)}, total mutu ${angka(R.mutu)}.</p>
      <table><thead><tr><th>Kode</th><th>Mata kuliah</th><th>SKS</th><th>Komponen</th><th>Nilai</th><th>Grade</th><th>Mutu</th></tr></thead><tbody>${R.baris.map(({ m, h }) => `<tr><td>${esc(m.kode)}</td><td>${esc(m.nama)}</td><td>${angka(m.sks)}</td>
      <td>${isian(R.sk, m).map(k => `${esc(k.nama)} ${angka(k.bobot)}%: ${k.nilai.map(v => v === null ? '–' : angka(v)).join(' / ')}`).join('<br>')}</td>
      <td>${h.langsung ? '' : h.akhir === null ? '–' : `${nilaiAkhir(h.akhir)}${h.akhir === h.mentah ? '' : `<br><small>mentah ${nilaiAkhir(h.mentah)}</small>`}`}</td><td>${m.hitung !== 'ya' ? 'tidak dihitung' : h.grade ? h.grade.huruf : '–'}</td><td>${m.hitung === 'ya' && h.grade ? angka(m.sks * h.grade.indeks) : '–'}</td></tr>`).join('')}</tbody></table>
      ${aturanSendiri() ? '' : `<h2>Evaluasi Tahap Persiapan</h2><p>${ringkasEval().join('<br>')}</p>
      <table><thead><tr><th>Sem</th><th>Mata kuliah</th><th>SKS</th><th>Grade</th><th>Mengulang</th></tr></thead><tbody>${daftarEval().filter(b => b.g || b.p).map(b => `<tr><td>${b.sem}</td><td>${esc(b.nama)}</td><td>${angka(b.sks)}</td><td>${b.g === 'T' ? 'Tunda' : b.g || `${b.p} (perkiraan)`}</td><td>${b.g2 ? `${b.g2} (sem ${b.s2})` : '–'}</td></tr>`).join('')}</tbody></table>`}
      <p>${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}. Perkiraan, bukan dokumen atau nilai resmi ITS. Bobot yang masih contoh: ${S.matkul.filter(m => m.sumber === 'contoh').map(m => esc(m.nama)).join(', ') || 'tidak ada'}.</p>`;
  }
  window.addEventListener('beforeprint', siapkanCetak);

  /* ========================= 4. AKSI ========================= */
  const mkDari = e => { const a = e.closest('[data-mk]'); return a ? cariMatkul(a.dataset.mk) : null; };
  const kDari = (e, m) => { const a = e.closest('.k'); return a ? m.komponen.find(k => k.id === a.dataset.k) : null; };
  const tandaiManual = m => { m.sumber = 'manual'; };

  const AKSI = {
    'buka-matkul'(e) {
      const m = mkDari(e); S.buka = S.buka === m.id ? null : m.id; mengatur = null; opsiBuka = null; gambar();
      const el = document.querySelector(`[data-mk="${m.id}"]`); el.querySelector('.mk-kepala').focus({ preventScroll: true });
      const y = el.getBoundingClientRect().top - $('bar').offsetHeight - 8;
      if (S.buka && y < 0) window.scrollBy({ top: y });
    },
    'atur-bobot'(e) { mengatur = mkDari(e).id; opsiBuka = null; gambar(); const x = document.querySelector('.atur .k-bobot'); if (x) x.focus(); },
    'selesai-bobot'(e) { const id = mkDari(e).id; mengatur = null; opsiBuka = null; gambar(); document.querySelector(`[data-mk="${id}"] [data-act="atur-bobot"]`).focus(); },
    'pilih-skenario'(e) { S.aktif = e.dataset.sk; gambar(); const b = document.querySelector(`.banding [data-sk="${S.aktif}"]`); if (b) b.focus(); },
    'tambah-komponen'(e) {
      const m = mkDari(e); if (m.komponen.length >= 15) return toast('Paling banyak 15 komponen per matkul.');
      const nama = e.dataset.nama, k = komponenBaru(nama || 'Komponen baru', 0, 1); m.komponen.push(k); tandaiManual(m); gambar();
      const x = document.querySelector(`[data-kunci="${nama ? 'b' : 'm'}-${k.id}"]`); x.focus(); x.select();
      
    },
    opsi(e) { const m = mkDari(e), k = kDari(e, m); opsiBuka = opsiBuka === k.id ? null : k.id; gambar(); document.querySelector(`.k[data-k="${k.id}"] [data-act=opsi]`).focus(); },
    pisah(e) {
      const m = mkDari(e), k = kDari(e, m), dulu = salinan(), i = m.komponen.indexOf(k); if (m.komponen.length + k.n - 1 > 15) return toast('Paling banyak 15 komponen per matkul.');
      const bagi = Hitung.normalkan(Array(k.n).fill(1)).map(x => Hitung.bersih(Math.round(x * k.bobot) / 100)); bagi[0] = Hitung.bersih(k.bobot - bagi.slice(1).reduce((a, b) => a + b, 0));
      const daftar = m.komponen.flatMap(x => x === k ? bagi.map((b, j) => [`${k.nama} ${j + 1}`, b, 1, 'rata', k.lulus]) : [[x.nama, x.bobot, x.n, x.ambil, x.lulus]]);
      pasangBobot(m, daftar, 'manual'); opsiBuka = null; gambar(); toast(`${k.nama} dipisah jadi ${k.n} komponen.`, dulu); document.querySelector(`[data-kunci="b-${m.komponen[i].id}"]`).focus();
    },
    'hapus-komponen'(e) { const m = mkDari(e), k = kDari(e, m), dulu = salinan(); m.komponen = m.komponen.filter(x => x !== k); opsiBuka = null; tandaiManual(m); gambar(); toast(`${k.nama} dihapus.`, dulu); },
    'nilai-tambah'(e) { const m = mkDari(e), k = kDari(e, m); k.n++; tandaiManual(m); gambar(); document.querySelector(`.k[data-k="${k.id}"] [data-act=nilai-tambah]`).focus(); },
    'nilai-kurang'(e) {
      const m = mkDari(e), k = kDari(e, m), dulu = salinan(), ada = S.skenario.some(s => nilaiSendiri(s, m, k, k.n - 1) !== null);
      k.n--; S.skenario.forEach(s => { const a = s.nilai[m.id] && s.nilai[m.id].k[k.id]; if (a) a.length = Math.min(a.length, k.n); }); tandaiManual(m); gambar(); document.querySelector(`.k[data-k="${k.id}"] [data-act=nilai-${k.n > 1 ? 'kurang' : 'tambah'}]`).focus(); if (ada) toast(`Nilai ${k.nama} terakhir dihapus.`, dulu);
    },
    normalkan(e) { const m = mkDari(e), b = Hitung.normalkan(m.komponen.map(k => k.bobot)); if (!b.length) return toast('Tambah komponen dulu.'); const dulu = salinan(); m.komponen.forEach((k, i) => { k.bobot = b[i]; }); tandaiManual(m); gambar(); toast('Total bobot sekarang 100%.', dulu); },
    'ubah-matkul'(e) { sunting = mkDari(e).id; bukaDialog('dlgMatkul'); },
    'tambah-matkul'() { if (S.matkul.length >= 40) return toast('Paling banyak 40 matkul.'); sunting = null; bukaDialog('dlgMatkul'); },
    'hapus-matkul'(e) { const m = mkDari(e), dulu = salinan(); S.matkul = S.matkul.filter(x => x !== m); S.skenario.forEach(s => delete s.nilai[m.id]); delete S.cari[m.id]; gambar(); toast(`${m.nama} dihapus.`, dulu); },
    buka(e) { bukaDialog(e.dataset.dialog); },
    tutup(e) { e.closest('dialog').close(); },
    mulai(e) {
      const v = e.dataset.v;
      if (v === 'lain') { $('dlgMulai').close(); return AKSI['mulai-kosong'](); }
      if (mulai.d) { $('dlgMulai').close(); S.mulai = true; return muatSemester(mulai.f, mulai.d, +v, ''); }
      mulai = mulai.f ? { f: mulai.f, d: v } : { f: v }; DIALOG.dlgMulai();
    },
    'mulai-kembali'() { mulai = mulai.d ? { f: mulai.f } : {}; DIALOG.dlgMulai(); },
    tab(e) { S.tab = e.dataset.tab; gambar(); window.scrollTo(0, 0); },
    'tambah-eval'() { if (daftarEval().length >= 60) return toast('Paling banyak 60 matkul.'); suntingEval = null; bukaDialog('dlgEval'); },
    'ubah-eval'(e) { suntingEval = e.closest('[data-ev]').dataset.ev; bukaDialog('dlgEval'); },
    'hapus-eval'() { const dulu = salinan(), k = kunciEval(); S.eval[k] = S.eval[k].filter(b => b.id !== suntingEval); $('dlgEval').close(); gambar(); toast('Matkul dihapus dari tab Evaluasi.', dulu); },
    'reset-eval'() { const dulu = salinan(); delete S.eval[kunciEval()]; gambar(); toast('Tab Evaluasi kembali ke awal.', dulu); },
    'kosongkan-nilai'() { const dulu = salinan(); S.skenario.forEach(s => { s.nilai = {}; }); S.cari = {}; $('dlgMenu').close(); gambar(); toast('Semua nilai dikosongkan.', dulu); },
    reset() { const dulu = salinan(), p = S.preset; S = keadaanAwal(); mengatur = null; S.preset = p; $('dlgMenu').close(); isiIpk(); gambar(); tanyaAwal(); toast('Kembali ke awal.', dulu); },
    'salin-ringkasan'() { $('dlgMenu').close(); salin(ringkasanTeks(), 'Ringkasan disalin.'); },
    cetak() { $('dlgMenu').close(); siapkanCetak(); window.print(); },
    'unduh-cadangan'() { unduh('simulasi-ips-cadangan.json', { jenis: 'cadangan', data: S }); toast('Cadangan diunduh. Isinya termasuk nilaimu, jadi simpan sendiri.'); },
    'unduh-bobot'() { unduh('bobot-matkul.json', { jenis: 'bobot', v: 1, m: buatPaket(terpilihBagi()) }); toast('Berkas bobot diunduh.'); },
    'salin-link'() { salin($('linkBagi').value, 'Link disalin.'); },
    'pilih-berkas'() { $('berkas').value = ''; $('berkas').click(); },
    'ambang-its'() { const f = $('dlgAtur').querySelector('form'); DB.SKALA.forEach(s => { if (s.huruf !== 'E') f.elements['amb-' + s.huruf].value = s.min; }); },
    'pakai-terima'() { const dulu = salinan(), r = terapkanPaket(terima); S.mulai = true; $('dlgTerima').close(); gambar(); toast(`${r.ubah} matkul diperbarui, ${r.tambah} ditambahkan.`, dulu); },
    'hapus-preset'() { const id = $('dlgMuat').querySelector('[name=preset]').value, dulu = salinan(); S.preset = S.preset.filter(p => p.id !== id); simpan(); isiMuat(); toast('Preset dihapus.', dulu); },
    'mulai-kosong'() { const dulu = salinan(); S.matkul = []; S.skenario.forEach(s => { s.nilai = {}; }); S.cari = {}; S.asal = { fakultas: 'custom', departemen: '', semester: S.asal.semester }; $('dlgMuat').close(); gambar(); toast('Daftar dikosongkan.', dulu); },
    gandakan(e) {
      simpanFormSkenario(); const s = S.skenario.find(x => x.id === e.dataset.sk), b = { id: idBaru(), nama: teks(s.nama + ' 2', 24), geser: s.geser, nilai: JSON.parse(JSON.stringify(s.nilai)) };
      S.skenario.push(b); S.aktif = b.id; gambar(); DIALOG.dlgSkenario(); toast(`${b.nama} dibuat.`);
    },
    'hapus-skenario'(e) { simpanFormSkenario(); const dulu = salinan(); S.skenario = S.skenario.filter(x => x.id !== e.dataset.sk); if (!S.skenario.some(s => s.id === S.aktif)) S.aktif = dasar().id; gambar(); DIALOG.dlgSkenario(); toast('Skenario dihapus.', dulu); }
  };
  function simpanFormSkenario() {
    const f = $('dlgSkenario').querySelector('form');
    S.skenario.forEach((s, i) => { s.nama = teks(f.elements['n' + i].value, 24) || s.nama; const g = baca(f.elements['g' + i].value.replace('−', '-')); if (g !== null && !isNaN(g)) s.geser = Math.round(batasi(g, -50, 50, 0)); });
  }

  document.addEventListener('click', ev => {
    const e = ev.target.closest('[data-act]');
    if (e && e.tagName === 'BUTTON' && AKSI[e.dataset.act]) return AKSI[e.dataset.act](e);
    if (ev.target.tagName === 'DIALOG') ev.target.close();
  });

  // Enter di kotak nilai pindah ke kotak nilai berikutnya.
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' || ev.target.dataset.isi !== 'nilai') return;
    ev.preventDefault();
    const semua = [...ev.target.closest('.komp').querySelectorAll('input.nilai')], n = semua[semua.indexOf(ev.target) + 1];
    if (n) { n.focus(); n.select(); } else ev.target.blur();
  });

  // Saat mengetik: hitung langsung. Saat selesai mengetik (change): rapikan isinya.
  document.addEventListener('input', ev => {
    const e = ev.target, jenis = e.dataset.isi;
    if (e.id === 'ipkSks' || e.id === 'ipkLama') { const v = baca(e.value); S.ipk[e.id === 'ipkSks' ? 'sks' : 'ip'] = v === null || isNaN(v) ? null : batasi(v, 0, e.id === 'ipkSks' ? 200 : 4, null); return segarkan(); }
    if (!jenis) return;
    const m = mkDari(e);
    if (jenis === 'nama') { kDari(e, m).nama = teks(e.value, 40) || 'Komponen'; tandaiManual(m); return simpan(); }
    const v = baca(e.value), ok = v !== null && !isNaN(v);
    if (jenis === 'kira') { const c = S.cari[m.id]; c.kira[e.dataset.k] = ok ? Hitung.jepit(v) : null; return segarkan(); }
    const k = kDari(e, m);
    if (jenis === 'lulus') { k.lulus = ok ? Hitung.jepit(v) : null; tandaiManual(m); }
    if (jenis === 'bobot') { k.bobot = ok ? Hitung.jepit(v) : 0; tandaiManual(m); }
    if (jenis === 'nilai') {
      const w = wadah(skAktif(), m), a = w.k[k.id] || (w.k[k.id] = []);
      for (let i = 0; i < k.n; i++) if (a[i] === undefined) a[i] = null;
      a[+e.dataset.i] = ok ? Hitung.jepit(v) : null;
    }
    segarkan(true);
  });
  document.addEventListener('toggle', ev => { const n = ev.target.dataset && +ev.target.dataset.sem; if (n) bukaSem[ev.target.open ? 'add' : 'delete'](n); }, true);
  document.addEventListener('change', ev => {
    const e = ev.target, m = mkDari(e), isi = e.dataset.isi;
    if (isi === 'nilai' || isi === 'bobot' || isi === 'kira' || isi === 'lulus' || e.id === 'ipkSks' || e.id === 'ipkLama') {
      const v = baca(e.value), maks = e.id === 'ipkSks' ? 200 : e.id === 'ipkLama' ? 4 : 100;
      if (v !== null && isNaN(v)) { toast(`“${teks(e.value, 12)}” bukan angka. Contoh yang benar: 85 atau 85,5.`); e.value = isi === 'bobot' ? '0' : ''; }
      else if (v !== null && (v < 0 || v > maks)) { e.value = String(batasi(v, 0, maks, 0)); toast(`Angkanya harus 0 sampai ${maks}, jadi kuubah ke ${e.value}.`); }
      else if (v === null && isi === 'bobot') e.value = '0';
      if (isi === 'lulus') setTimeout(gambar, 0);
      return;
    }
    if (e.id === 'berkas') return bacaBerkas(e.files[0]);
    const act = e.dataset.act;
    if (act === 'contoh-bobot' && e.value) {
      const dulu = salinan(), kls = e.value === 'kelas';
      pasangBobot(m, kls ? bobotKelas(m).komponen : DB.CONTOH_BOBOT[e.value].komponen, kls ? 'kelas' : 'contoh'); opsiBuka = null; gambar();
      toast(kls ? 'Bobot dari catatan kelas dipasang.' : 'Contoh bobot dipasang. Sesuaikan dengan RPS.', dulu);
    }
    if (act === 'cara-ambil') { const k = kDari(e, m); k.ambil = e.value; tandaiManual(m); gambar(); const x = document.querySelector(`.k[data-k="${k.id}"] [data-act="cara-ambil"]`); if (x) x.focus(); }
    if (act === 'grade-langsung') { const w = wadah(skAktif(), m); if (e.value) w.g = e.value; else delete w.g; segarkan(true); }
    if (act === 'eval-g' || act === 'eval-g2') { const b = daftarEval().find(x => x.id === e.closest('[data-ev]').dataset.ev); b[act === 'eval-g' ? 'g' : 'g2'] = e.value || null; return gambar(); }
    if (act === 'tanya') { tanya[e.name] = e.name === 'kini' ? +e.value : e.value; return gambar(); }
    if (act === 'cari-target') { const c = S.cari[m.id] || (S.cari[m.id] = { t: 'semua', kira: {} }); c.t = e.value; segarkan(); const s = document.querySelector(`[data-mk="${m.id}"] [data-act="cari-target"]`); if (s) s.focus(); }
    if (act === 'pilih-prodi' && e.value) { const [f, d] = e.value.split('/'); return muatSemester(f, d, S.asal.semester, ''); }
    if (act === 'pilih-semester') return muatSemester(S.asal.fakultas, S.asal.departemen, +e.value, S.asal.peminatan);
    if (act === 'pilih-peminatan') return muatSemester(S.asal.fakultas, S.asal.departemen, S.asal.semester, e.value);
    if (act === 'muat-ubah') { const n = e.name; isiMuat(); const s = $('dlgMuat').querySelector(`[name=${n}]`); if (s) s.focus(); }
    if (act === 'bagi-ubah') segarkanLink();
    // Pilih nama dari saran: isi kode dan SKS otomatis.
    if (e.name === 'nama' && e.form && e.form.dataset.form === 'matkul' && !sunting) {
      const s = saranMatkul().find(x => x.nama === e.value);
      if (s) { e.form.elements.kode.value = s.kode; e.form.elements.sks.value = s.sks; e.form.elements.jenis.value = s.jenis; }
    }
  });

  const FORM = {
    eval(f) {
      const x = f.elements, sks = baca(x.sks.value), nama = teks(x.nama.value), sem = +x.sem.value;
      if (!nama) return 'Isi nama matkulnya.';
      if (sks === null || isNaN(sks) || sks < 0 || sks > 24) return 'SKS harus angka 0 sampai 24.';
      if (x.g2.value && +x.s2.value < sem) return 'Semester mengulang tidak bisa sebelum semester matkulnya.';
      const a = daftarEval(), i = a.findIndex(b => b.id === suntingEval), b = rapikanEval({ ...a[i], nama, sks, kode: x.kode.value, sem, tp: x.tp.checked, g2: x.g2.value, s2: +x.s2.value });
      if (i < 0) a.push(b); else a[i] = b;
      bukaSem.add(sem); toast(i < 0 ? 'Matkul ditambahkan.' : 'Perubahan disimpan.');
    },
    atur(f) {
      const a = bacaAmbang(f, undefined); if (!a) return 'Batas harus angka 0–100 dan urut turun dari A ke D.';
      S.ambang = a; S.bulat = f.elements.bulat.value; S.hitungE = f.elements.hitungE.checked; toast('Aturan nilai disimpan.');
    },
    matkul(f) {
      const x = f.elements, sks = baca(x.sks.value), nama = teks(x.nama.value);
      if (!nama) return 'Isi nama matkulnya.';
      if (sks === null || isNaN(sks) || sks < 0 || sks > 24) return 'SKS harus angka 0 sampai 24.';
      const amb = bacaAmbang(f, null); if (amb === undefined) return 'Batas huruf harus angka 0–100 dan urut turun dari A ke D.';
      let m = sunting ? cariMatkul(sunting) : null; const baru = !m;
      if (baru) { m = matkulBaru({ kode: x.kode.value, nama, sks, jenis: x.jenis.value }); S.matkul.push(m); S.buka = m.id; }
      else if (m.nama !== nama || m.sks !== sks || m.kode !== teks(x.kode.value, 16)) { m.status = 'manual'; m.catatan = ''; }
      Object.assign(m, { nama, sks, kode: teks(x.kode.value, 16), hitung: x.hitung.value, ulang: x.ulang.value || null, bulat: x.bulat.value || null, ambang: amb });
      toast(baru ? 'Matkul ditambahkan.' : 'Perubahan disimpan.');
    },
    muat(f, tombol) {
      const x = f.elements, dulu = salinan(); let baru, asal;
      if (x.prodi.value === 'custom') {
        const p = S.preset.find(q => q.id === x.preset.value); baru = p.isi.map(([kode, nama, sks, komponen]) => matkulBaru({ kode, nama, sks, komponen, sumber: 'manual' }));
        asal = { fakultas: 'custom', departemen: p.nama, semester: S.asal.semester };
      } else {
        const d = cariProdi(x.prodi.value), pem = x.peminatan ? x.peminatan.value : '';
        baru = matkulSemester(d, +x.semester.value, pem).map(matkulBaru); asal = { fakultas: x.prodi.value.split('/')[0], departemen: d.id, semester: +x.semester.value, peminatan: pem };
      }
      if (tombol && tombol.value === 'tambah') {
        const ada = new Set(S.matkul.map(m => m.kode || m.nama)); baru = baru.filter(m => !ada.has(m.kode || m.nama)).slice(0, 40 - S.matkul.length); S.matkul.push(...baru);
        toast(`${baru.length} matkul ditambahkan.`, dulu);
      } else { S.matkul = baru; S.asal = asal; S.skenario.forEach(s => { s.nilai = {}; }); S.cari = {}; S.buka = null; toast('Daftar matkul diganti.', dulu); }
    },
    'simpan-preset'(f) {
      if (!S.matkul.length) return toast('Daftar matkulnya masih kosong.');
      if (S.preset.length >= 20) return toast('Paling banyak 20 preset. Hapus salah satu dulu.');
      S.preset.push({ id: idBaru(), nama: teks(f.elements.nama.value, 60), isi: buatPaket(S.matkul) }); toast('Preset disimpan. Ada di pilihan “Preset buatanku”.');
    },
    skenario() { simpanFormSkenario(); toast('Skenario disimpan.'); }
  };
  document.addEventListener('submit', ev => {
    const f = ev.target; if (!FORM[f.dataset.form]) return; ev.preventDefault();
    const galat = FORM[f.dataset.form](f, ev.submitter), g = f.querySelector('[data-galat]');
    if (typeof galat === 'string') { g.textContent = galat; g.hidden = false; return; }
    f.closest('dialog').close(); gambar();
    const t = kotakToast; if (t.parentNode !== document.body) document.body.appendChild(t);
  });
  document.addEventListener('close', ev => {
    if (ev.target.id === 'dlgMulai' && !S.mulai) { S.mulai = true; simpan(); }
    const t = kotakToast; if (ev.target.contains && ev.target.contains(t)) document.body.appendChild(t); }, true);

  async function bacaBerkas(b) {
    if (!b) return;
    try {
      if (b.size > 2e6) throw new Error('besar');
      const o = JSON.parse(await b.text());
      if (o.jenis === 'cadangan') { const baru = rapikan(o.data), dulu = salinan(); S = baru; $('dlgMenu').close(); isiIpk(); gambar(); toast('Cadangan dibuka.', dulu); }
      else if (o.jenis === 'bobot') { terima = bacaPaket(o.m); if (!terima.length) throw new Error('kosong'); bukaDialog('dlgTerima'); }
      else throw new Error('jenis');
    } catch (e) { toast('Berkas ini tidak dikenali. Pakai berkas .json yang diunduh dari aplikasi ini.'); }
  }
  function cekLink() {
    const h = location.hash; if (!h.startsWith('#bobot=')) return;
    try { terima = bacaPaket(uraikan(h.slice(7)).m); if (!terima.length) throw new Error('kosong'); bukaDialog('dlgTerima'); }
    catch (e) { toast('Link bobotnya rusak atau terpotong. Minta temanmu kirim ulang.'); }
    history.replaceState(null, '', location.pathname + location.search);
  }
  window.addEventListener('hashchange', cekLink);
  function isiIpk() { $('ipkSks').value = S.ipk.sks === null ? '' : S.ipk.sks; $('ipkLama').value = S.ipk.ip === null ? '' : String(S.ipk.ip).replace('.', ','); }

  perbaruiSks();
  const diperbarui = perbaruiBobot();
  isiIpk(); tampilCumlaude(); tampilHukum(); gambar(); cekLink();
  if (!S.mulai && !document.querySelector('dialog[open]')) tanyaAwal();
  if (diperbarui) toast(`Bobot ${diperbarui} matkul diperbarui dari catatan kelas.`);
})();
