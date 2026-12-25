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

  return { bersih, jepit, bulatkan, mentahMinimal, keGrade, matkul, butuhBerapa, ip, ipk, batasSks, normalkan };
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
  const ip2 = x => x === null ? '–' : angka(Math.floor(Hitung.bersih(x * 100) + 0.5) / 100, 2);
  const HURUF = DB.SKALA.map(s => s.huruf);
  const indeksDari = h => DB.SKALA.find(s => s.huruf === h).indeks;
  const MODE = {
    bulat: 'Bulat terdekat (85,5 jadi 86)',
    dua: 'Dua desimal (85,995 jadi 86)',
    mentah: 'Tanpa pembulatan (85,99 tetap AB)'
  };
  const SUMBER_BOBOT = { contoh: 'Bukan bobot resmi', kelas: 'Dari catatan kelas, cek RPS dosenmu', manual: 'Bobot kamu isi sendiri', teman: 'Bobot dari teman' };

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
  const semuaMatkulDb = DB.FAKULTAS.flatMap(f => f.departemen).flatMap(d => [...Object.values(d.semester).flatMap(s => s.matkul), ...(d.pilihan || [])]);
  const bobotKelas = m => { const d = m.kode && semuaMatkulDb.find(x => x.kode === m.kode); return d ? d.kelas : null; };
  const dariContoh = j => (DB.CONTOH_BOBOT[j] || DB.CONTOH_BOBOT.teori).komponen.map(k => komponenBaru(...k));

  function matkulBaru(o) {
    const kls = !o.komponen && o.kelas;
    return {
      id: idBaru(), kode: teks(o.kode, 16), nama: teks(o.nama, 80) || 'Matkul baru', sks: batasi(o.sks, 0, 12, 2),
      status: o.status || 'manual', catatan: teks(o.catatan, 300), sumber: kls ? 'kelas' : o.sumber || 'contoh',
      hitung: 'ya', ulang: null, ambang: null, bulat: null,
      komponen: o.komponen ? o.komponen.map(k => komponenBaru(...k)) : kls ? kls.komponen.map(k => komponenBaru(...k)) : dariContoh(o.jenis)
    };
  }

  function keadaanAwal() {
    const dep = DB.FAKULTAS[0].departemen[0];
    return {
      v: 1, tema: 'gelap', sambutan: true, bulat: 'bulat', hitungE: true,
      ambang: Object.fromEntries(DB.SKALA.map(s => [s.huruf, s.min])),
      asal: { fakultas: DB.FAKULTAS[0].id, departemen: dep.id, semester: 1 },
      matkul: dep.semester[1].matkul.map(matkulBaru),
      skenario: [
        { id: 'realistis', nama: 'Realistis', geser: 0, nilai: {} },
        { id: 'pesimis', nama: 'Pesimis', geser: -10, nilai: {} },
        { id: 'optimis', nama: 'Optimis', geser: 10, nilai: {} }
      ],
      aktif: 'realistis', cari: {}, ipk: { sks: null, ip: null }, preset: [], buka: null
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
    h.status = ['ok', 'cek', 'manual'].includes(m.status) ? m.status : 'manual';
    h.catatan = teks(m.catatan, 300);
    h.sumber = m.sumber in SUMBER_BOBOT ? m.sumber : 'manual';
    h.hitung = ['ya', 'tunda', 'tidak'].includes(m.hitung) ? m.hitung : 'ya';
    h.ulang = HURUF.includes(m.ulang) ? m.ulang : null;
    h.bulat = m.bulat in MODE ? m.bulat : null;
    h.ambang = rapikanAmbang(m.ambang, null);
    h.komponen = (Array.isArray(m.komponen) ? m.komponen : []).slice(0, 15).map(rapikanKomponen);
    return h;
  }
  // Susun ulang data dari luar (localStorage atau berkas) supaya bentuknya pasti benar.
  function rapikan(o) {
    const d = keadaanAwal();
    if (!o || o.v !== 1 || !Array.isArray(o.matkul) || !Array.isArray(o.skenario)) throw new Error('bentuk');
    d.tema = o.tema === 'terang' ? 'terang' : 'gelap';
    d.sambutan = o.sambutan !== false;
    d.bulat = o.bulat in MODE ? o.bulat : 'bulat';
    d.hitungE = o.hitungE !== false;
    d.ambang = rapikanAmbang(o.ambang, d.ambang);
    if (o.asal && typeof o.asal === 'object') d.asal = { fakultas: teks(o.asal.fakultas, 30), departemen: teks(o.asal.departemen, 60), semester: Math.round(batasi(o.asal.semester, 1, 14, 1)) };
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
      return [teks(m[0], 16), teks(m[1], 80) || 'Matkul', batasi(m[2], 0, 12, 2),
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
  // Data lama yang masih memakai contoh bobot dan belum berisi nilai ikut diperbarui.
  function perbaruiBobot() {
    const kena = S.matkul.filter(m => m.sumber === 'contoh' && bobotKelas(m) && !adaNilai(m));
    kena.forEach(m => pasangBobot(m, bobotKelas(m).komponen, 'kelas'));
    return kena.length;
  }

  /* ========================= 3. TAMPILAN ========================= */
  const kelasGrade = h => 'g-' + h;
  const lencana = (g, extra) => g ? `<span class="lencana ${kelasGrade(g.huruf)} ${extra || ''}">${g.huruf}</span>` : `<span class="lencana g-kosong ${extra || ''}">?</span>`;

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

  function tampilBar(R) {
    const belum = R.ikut.length - R.ada.length;
    const ket = !R.ikut.length ? 'Belum ada matkul yang dihitung' : R.ips === null ? 'Isi satu nilai untuk mulai'
      : `Bisa ${ip2(R.min)} sampai ${ip2(R.max)}` + (belum ? `<span class="sisa">, ${belum} matkul belum diisi</span>` : '');
    $('barIps').innerHTML = `<span class="bar-angka">${ip2(R.ips)}</span><span class="bar-ket"><b>IPS ${esc(R.sk.nama.toLowerCase())}</b><span>${ket}</span></span>` +
      `<dl class="bar-info"><div><dt>SKS dihitung</dt><dd>${angka(R.sks)} dari ${angka(R.sksTotal)}</dd></div><div><dt>Bobot mutu</dt><dd>${angka(R.mutu)}</dd></div></dl>`;
  }
  function tampilSkenario() {
    $('skenario').innerHTML = S.skenario.map(s => `<button class="sk" data-act="pilih-skenario" data-sk="${s.id}" aria-pressed="${s.id === S.aktif}">${esc(s.nama)}</button>`).join('') +
      '<button class="sk atur" data-act="buka" data-dialog="dlgSkenario">Atur</button>';
  }
  function tampilSambutan() {
    $('sambutan').innerHTML = !S.sambutan ? '' : `<div class="sambutan"><h2>Cara pakai</h2><ol>
      <li>Buka satu matkul, lalu samakan bobotnya dengan RPS dosenmu.</li>
      <li>Isi nilai yang sudah keluar. Yang belum, biarkan kosong.</li>
      <li>Lihat bagian “Butuh berapa?” untuk tahu nilai EAS yang harus dikejar.</li></ol>
      <button class="tb" data-act="tutup-sambutan">Mengerti</button></div>`;
  }
  function tampilKepala() {
    const f = DB.FAKULTAS.find(x => x.id === S.asal.fakultas), d = f && f.departemen.find(x => x.id === S.asal.departemen);
    const cek = S.matkul.filter(m => m.status === 'cek').length;
    let status = '';
    if (d) status = cek ? `<span class="tanda cek">Perlu cek kurikulum: ${cek} matkul</span>` : S.matkul.some(m => m.status === 'ok') ? '<span class="tanda ok">Terverifikasi</span>' : '';
    $('kepala').innerHTML = `<h1>${d ? `Semester ${S.asal.semester}` : esc(S.asal.departemen || 'Daftar matkulmu')}</h1>
      <p>${d ? `${esc(d.nama)}, ${esc(d.kurikulum)}` : 'Susunan sendiri'} ${status}</p>`;
  }

  function tampilDaftar() {
    $('daftar').innerHTML = S.matkul.length ? S.matkul.map(kartu).join('') :
      '<p class="kosong-daftar">Belum ada matkul. Muat dari daftar semester atau tambah sendiri lewat tombol di bawah.</p>';
  }
  function kartu(m) {
    const buka = S.buka === m.id;
    return `<article class="mk${buka ? ' buka' : ''}${m.hitung !== 'ya' ? ' redup' : ''}" data-mk="${m.id}">
      <button class="mk-kepala" data-act="buka-matkul" aria-expanded="${buka}" aria-controls="isi-${m.id}">
        <span class="mk-nama"><b>${esc(m.nama)}</b><span class="mk-sub" data-bag="sub"></span></span>
        <span class="mk-nilai" data-bag="nilai"></span>
        <span class="mk-mistar" data-bag="mistar"></span>
      </button>
      <div class="mk-isi" id="isi-${m.id}" ${buka ? '' : 'hidden'}>${buka ? isiMatkul(m) : ''}</div></article>`;
  }
  function isiMatkul(m) {
    const sk = skAktif(), ikut = sk !== dasar(), g = (sk.nilai[m.id] && sk.nilai[m.id].g) || '';
    const gDasar = ikut && dasar().nilai[m.id] && dasar().nilai[m.id].g;
    const opsi = (v, t) => `<option value="${v}"${v === g ? ' selected' : ''}>${t}</option>`;
    const kosongTeks = gDasar && gDasar !== '-' ? `Ikut ${esc(dasar().nama)} (${gDasar})` : 'Hitung dari komponen';
    return `${m.status === 'cek' ? `<p class="catatan"><span class="tanda cek">Perlu cek kurikulum</span> ${esc(m.catatan)}</p>` : ''}
      <div class="baris-atas">
        <span class="tanda ${['contoh', 'kelas'].includes(m.sumber) ? 'cek' : 'ok'}">${SUMBER_BOBOT[m.sumber]}</span>
        <label class="kecil">Ganti bobot <select data-act="contoh-bobot"><option value="">Pilih…</option>${bobotKelas(m) ? '<option value="kelas">Dari catatan kelas</option>' : ''}${Object.entries(DB.CONTOH_BOBOT).map(([k, v]) => `<option value="${k}">Contoh: ${v.nama.toLowerCase()}</option>`).join('')}</select></label>
      </div>
      ${m.sumber === 'kelas' && bobotKelas(m) ? `<p class="catatan">${esc(bobotKelas(m).aturan)}</p>` : ''}
      <div class="komp">
        <div class="komp-judul" aria-hidden="true"><span>Komponen</span><span>Bobot %</span><span>Nilai 0–100</span></div>
        ${m.komponen.map(k => barisKomponen(m, k, sk)).join('')}
      </div>
      <div class="bobot-total" data-bag="bobot"></div>
      <div class="cepat"><span id="cp-${m.id}">Tambah komponen</span><div role="group" aria-labelledby="cp-${m.id}">${pilihanKomponen(m).map(n => `<button class="tb kecil" data-act="tambah-komponen" data-nama="${esc(n)}">${esc(n)}</button>`).join('')}<button class="tb kecil" data-act="tambah-komponen" data-nama="">Lainnya</button></div></div>
      ${ikut ? `<p class="ket">Angka abu-abu ikut ${esc(dasar().nama)}. Ketik untuk menggantinya di ${esc(sk.nama)} saja.</p>` : ''}
      <div class="rinci" data-bag="rinci"></div>
      <section class="butuh"><h3>Butuh berapa?</h3><div data-bag="cari"></div><div data-bag="target"></div></section>
      <div class="baris-bawah">
        <label class="kecil">Grade akhir <select data-act="grade-langsung">${opsi('', kosongTeks)}${gDasar && gDasar !== '-' ? opsi('-', 'Hitung dari komponen') : ''}${HURUF.map(h => opsi(h, `Langsung ${h}`)).join('')}</select></label>
        <span class="aksi"><button class="tb kecil" data-act="ubah-matkul">Ubah matkul</button><button class="tb kecil bahaya" data-act="hapus-matkul">Hapus matkul</button></span>
      </div>`;
  }
  // Kuis dan tugas besar otomatis diberi nomor berikutnya: Kuis 1, Kuis 2, Kuis 3.
  function pilihanKomponen(m) {
    const ada = m.komponen.map(k => k.nama.toLowerCase());
    const lanjut = n => { const j = ada.filter(x => x === n.toLowerCase() || x.startsWith(n.toLowerCase() + ' ')); if (!j.length) return n + ' 1'; let i = 2; while (ada.includes(`${n} ${i}`.toLowerCase())) i++; return `${n} ${i}`; };
    return [lanjut('Kuis'), lanjut('Tugas besar'), ...['Tugas', 'Praktikum', 'Proyek', 'Presentasi', 'Keaktifan', 'ETS', 'EAS'].filter(n => !ada.includes(n.toLowerCase()))];
  }
  let opsiBuka = null;
  function barisKomponen(m, k, sk) {
    const inp = Array.from({ length: k.n }, (_, i) => {
      const v = nilaiSendiri(sk, m, k, i), d = sk === dasar() ? null : nilaiSendiri(dasar(), m, k, i);
      return `<input class="nilai" enterkeyhint="next" data-isi="nilai" data-i="${i}" data-kunci="n-${k.id}-${i}" inputmode="decimal" autocomplete="off" value="${v === null ? '' : String(v).replace('.', ',')}" placeholder="${d === null ? (k.n > 1 ? i + 1 : '') : String(d).replace('.', ',')}" aria-label="Nilai ${esc(k.nama)}${k.n > 1 ? ' ' + (i + 1) : ''}">`;
    }).join('');
    return `<div class="k" data-k="${k.id}">
      <input class="k-nama" data-isi="nama" data-kunci="m-${k.id}" maxlength="40" value="${esc(k.nama)}" aria-label="Nama komponen">
      <input class="k-bobot" data-isi="bobot" data-kunci="b-${k.id}" inputmode="decimal" autocomplete="off" value="${String(k.bobot).replace('.', ',')}" aria-label="Bobot ${esc(k.nama)} dalam persen">
      <div class="k-nilai">${inp}</div>
      <div class="k-aksi"><button class="tb kecil" data-act="opsi" aria-expanded="${opsiBuka === k.id}" aria-label="Opsi ${esc(k.nama)}">Opsi</button></div>
      ${tandaKomponen(k)}${opsiBuka === k.id ? opsiKomponen(k) : ''}</div>`;
  }
  function tandaKomponen(k) {
    const t = [k.n > 1 && k.ambil === 'besar' ? 'Diambil nilai terbesar' : '', k.lulus !== null ? `Di bawah ${angka(k.lulus)} matkulnya jadi E` : ''].filter(Boolean);
    return t.length ? `<p class="k-tanda">${t.join('. ')}</p>` : '';
  }
  function opsiKomponen(k) {
    return `<div class="k-opsi">
      <div class="langkah"><span>Banyak nilai</span><button class="tb kecil" data-act="nilai-kurang" aria-label="Kurangi kolom nilai"${k.n < 2 ? ' disabled' : ''}>−</button><b>${k.n}</b><button class="tb kecil" data-act="nilai-tambah" aria-label="Tambah kolom nilai"${k.n >= 20 ? ' disabled' : ''}>+</button></div>
      <label class="kecil">Kalau lebih dari satu nilai<select data-act="cara-ambil"><option value="rata">Dirata-rata</option><option value="besar"${k.ambil === 'besar' ? ' selected' : ''}>Ambil yang terbesar</option></select></label>
      <label class="kecil">Batas lulus, di bawahnya jadi E<input data-isi="lulus" data-kunci="l-${k.id}" inputmode="decimal" autocomplete="off" placeholder="tidak ada" value="${k.lulus === null ? '' : String(k.lulus).replace('.', ',')}"></label>
      <div class="aksi">${k.n > 1 && k.ambil === 'rata' ? `<button class="tb kecil" data-act="pisah">Pisah jadi ${k.n} komponen</button>` : ''}<button class="tb kecil bahaya" data-act="hapus-komponen">Hapus ${esc(k.nama)}</button></div></div>`;
  }

  const taruh = (el, bag, html) => { const e = el.querySelector(`[data-bag="${bag}"]`); if (e && e.innerHTML !== html) e.innerHTML = html; };
  function segarkanMatkul(m, h) {
    const el = document.querySelector(`[data-mk="${m.id}"]`); if (!el) return;
    const ket = m.hitung === 'tunda' ? 'nilai belum keluar, tidak dihitung' : m.hitung === 'tidak' ? 'tidak dihitung'
      : h.langsung ? 'grade diisi langsung' : h.total <= 0 ? 'bobot belum diisi' : `${angka(h.terisi, 0)}% nilai terisi`;
    taruh(el, 'sub', `${m.kode ? esc(m.kode) + ', ' : ''}${angka(m.sks)} SKS, ${ket}${m.ulang ? ', mengulang' : ''}${!h.pas && !h.langsung ? ' <em class="awas">bobot ' + angka(h.total) + '%</em>' : ''}`);
    taruh(el, 'nilai', `${h.langsung || h.akhir === null ? '' : `<span class="angka">${angka(h.akhir)}</span>`}${lencana(h.grade)}`);
    taruh(el, 'mistar', mistar(m, h));
    if (S.buka !== m.id) return;
    taruh(el, 'bobot', h.pas ? '<span class="pas">Total bobot 100%</span>' :
      `<span class="salah">Total bobot ${angka(h.total)}%, harus 100%. ${h.total > 0 ? 'Sementara dihitung secara proporsional.' : 'Isi bobotnya dulu.'}</span> <button class="tb kecil" data-act="normalkan">Normalkan ke 100%</button>`);
    taruh(el, 'rinci', rincian(m, h));
    tampilCari(el, m, h);
    tampilTarget(el, m, h);
  }
  function rincian(m, h) {
    const b = (t, v) => `<div><dt>${t}</dt><dd>${v}</dd></div>`;
    if (h.langsung) return `<dl>${b('Grade', h.langsung)}${b('Indeks', angka(h.grade.indeks, 2))}${b('Kontribusi mutu', `${angka(m.sks)} × ${angka(h.grade.indeks, 2)} = ${angka(m.sks * h.grade.indeks)}`)}</dl>`;
    const awal = b('Nilai terkumpul', `${angka(h.terkumpul)} dari ${angka(h.terisi)} poin`);
    const gugur = h.gagal ? `<p class="salah">${esc(h.gagal.nama)} ${h.gagal.pasti ? 'di bawah' : 'diperkirakan di bawah'} batas lulus ${angka(h.gagal.lulus)}, jadi matkul ini E berapa pun nilai akhirnya.</p>` : '';
    if (!h.grade) return `<dl>${awal}</dl><p class="ket">Isi minimal satu nilai supaya grade-nya bisa diperkirakan.</p>`;
    return `${gugur}<dl>${awal}${b(h.kosong > 0.005 ? 'Perkiraan akhir' : 'Nilai akhir', `${angka(h.akhir)} <small>mentah ${angka(h.mentah)}</small>`)}
      ${b('Indeks', `${angka(h.grade.indeks, 2)} (${h.grade.huruf})`)}${b('Kontribusi mutu', `${angka(m.sks)} × ${angka(h.grade.indeks, 2)} = ${angka(m.sks * h.grade.indeks)}`)}
      ${h.kosong > 0.005 ? b('Kemungkinan', `${h.gradeMin.huruf} (${angka(h.min)}) sampai ${h.gradeMax.huruf} (${angka(h.max)})`) : ''}</dl>`;
  }
  const kompKosong = (m, sk) => isian(sk, m).filter(k => k.bobot > 0 && k.nilai.includes(null));
  function tampilCari(el, m, h) {
    const kosong = kompKosong(m, skAktif()), c = S.cari[m.id] || { t: 'semua', kira: {} };
    const t = kosong.some(k => k.id === c.t) ? c.t : 'semua';
    const tanda = h.langsung ? 'langsung' : kosong.map(k => k.id + k.nama).join() + '|' + t;
    const kotak = el.querySelector('[data-bag="cari"]');
    if (kotak.dataset.tanda === tanda) return;
    kotak.dataset.tanda = tanda;
    if (h.langsung || kosong.length < 2) { kotak.innerHTML = kosong.length === 1 && !h.langsung ? `<p class="ket">Nilai ${esc(kosong[0].nama)} yang kamu butuhkan:</p>` : ''; return; }
    kotak.innerHTML = `<label class="kecil">Cari nilai untuk <select data-act="cari-target"><option value="semua">semua yang kosong, dipukul rata</option>${kosong.map(k => `<option value="${k.id}"${k.id === t ? ' selected' : ''}>${esc(k.nama)} saja</option>`).join('')}</select></label>` +
      (t === 'semua' ? '' : `<div class="kira">${kosong.filter(k => k.id !== t).map(k => `<label class="kecil">Anggap ${esc(k.nama)} dapat <input data-isi="kira" data-k="${k.id}" data-kunci="k-${k.id}" inputmode="decimal" autocomplete="off" value="${c.kira[k.id] == null ? '' : String(c.kira[k.id]).replace('.', ',')}" placeholder="${h.rata === null ? '' : angka(h.rata, 0)}"></label>`).join('')}</div>`);
  }
  function tampilTarget(el, m, h) {
    if (h.langsung) return taruh(el, 'target', `<p class="ket">Grade ${h.langsung} diisi langsung, jadi tidak ada yang perlu dicari.</p>`);
    if (h.total <= 0) return taruh(el, 'target', '<p class="ket">Isi bobot komponennya dulu.</p>');
    const isi = isian(skAktif(), m), c = S.cari[m.id] || { t: 'semua', kira: {} };
    const kosong = isi.filter(k => k.bobot > 0 && k.nilai.includes(null)), t = kosong.some(k => k.id === c.t) ? c.t : 'semua';
    const kira = {}; for (const k of kosong) { const v = c.kira[k.id]; kira[k.id] = v != null ? v : h.rata; }
    const r = Hitung.butuhBerapa(isi, skala(m), mode(m), t, kira);
    if (!r.siap) return taruh(el, 'target', `<p class="ket">Isi dulu perkiraan untuk ${esc(r.kurang.join(', '))}.</p>`);
    if (r.gagal) return taruh(el, 'target', `<p class="salah">${esc(r.gagal)} tidak mencapai batas lulus, jadi grade di atas E tidak tercapai.</p>`);
    const selesai = !kosong.length;
    taruh(el, 'target', `<ul class="target">${r.baris.filter(b => !['D', 'E'].includes(b.huruf)).map(b => `<li class="t-${b.status}">${lencana({ huruf: b.huruf })}<span>${
      b.status === 'butuh' ? `<b>${angka(b.nilai)}</b>` : b.status === 'aman' ? (selesai ? 'Tercapai' : 'Sudah aman') : 'Tidak tercapai'}</span></li>`).join('')}</ul>
      <p class="ket">Batas A di matkul ini: nilai mentah ${angka(Hitung.mentahMinimal(skala(m)[0].min, mode(m)), 1)} ke atas.${kosong.some(k => k.lulus != null) ? ' Batas lulus komponen sudah ikut dihitung.' : ''}</p>`);
  }

  function tampilRingkasan(R) {
    // Semua matkul di satu mistar
    const sk = skala(null); let atas = 100, huruf = '';
    for (const s of sk) { huruf = `<span style="left:${(s.min + atas) / 2}%">${s.huruf}</span>` + huruf; atas = s.min; }
    $('panelMistar').innerHTML = `<h2>Semua matkul di satu mistar</h2>${S.matkul.length ? `<div class="mb"><div class="mb-skala" aria-hidden="true">${huruf}</div>${R.baris.map(({ m, h }) =>
      `<div class="mb-baris"><span class="mb-nama">${esc(m.nama)}</span><span class="mb-nilai">${h.langsung || (h.akhir === null ? '–' : angka(h.akhir))}</span>${mistar(m, h)}</div>`).join('')}</div>
      <p class="ket">Garis tegak adalah perkiraan nilaimu. Palang terang menunjukkan nilai yang masih mungkin.</p>` : '<p class="ket">Belum ada matkul.</p>'}`;
    // Banding skenario
    const semua = S.skenario.map(s => s === R.sk ? R : hitungSkenario(s)), acuan = semua[0].ips;
    $('panelBanding').innerHTML = `<h2>Banding skenario</h2><ul class="banding">${semua.map(r => {
      const beda = r.ips === null || acuan === null ? null : Hitung.bersih(r.ips - acuan);
      const s = r === semua[0] ? 'jadi patokan' : beda === null ? '' : Math.abs(beda) < 0.005 ? 'sama' : `${beda > 0 ? '+' : '−'}${ip2(Math.abs(beda))}`;
      return `<li${r.sk.id === S.aktif ? ' class="aktif"' : ''}><span>${esc(r.sk.nama)}</span><span class="batang"><i style="width:${(r.ips || 0) / 4 * 100}%"></i></span><b>${ip2(r.ips)}</b><small>${s}</small></li>`;
    }).join('')}</ul><p class="ket">Nilai kosong ditebak dari rata-ratamu di matkul itu${skAktif().geser ? `, ${skAktif().geser > 0 ? 'ditambah' : 'dikurangi'} ${Math.abs(skAktif().geser)} poin di ${esc(skAktif().nama)}` : ''}.</p>`;
    // Distribusi, SKS depan
    const jumlah = Object.fromEntries(HURUF.map(h => [h, 0])); R.ada.forEach(b => { jumlah[b.h.grade.huruf] += b.m.sks; });
    const n = R.ada.reduce((s, b) => s + b.m.sks, 0), sem = S.asal.semester + 1, bs = Hitung.batasSks(sem, R.ips, DB.BATAS_SKS);
    $('panelRingkas').innerHTML = `<h2>Sebaran grade</h2>${n ? `<div class="sebar" role="img" aria-label="${HURUF.filter(h => jumlah[h]).map(h => `${h} ${jumlah[h]} SKS`).join(', ')}">${HURUF.filter(h => jumlah[h]).map(h => `<span class="${kelasGrade(h)}" style="flex:${jumlah[h]}"><b>${h}</b><small>${angka(jumlah[h])} SKS</small></span>`).join('')}</div>` : '<p class="ket">Muncul setelah ada nilai yang diisi.</p>'}
      <dl class="fakta"><div><dt>SKS dihitung</dt><dd>${angka(R.sks)} dari ${angka(R.sksTotal)}</dd></div><div><dt>Total bobot mutu</dt><dd>${angka(R.mutu)}</dd></div>
      <div><dt>Batas SKS semester ${sem}</dt><dd>${bs.sks === null ? '–' : `${bs.sks} SKS`}</dd></div></dl>
      <p class="ket">${bs.tetap ? 'Semester 1 dan 2 paling banyak 20 SKS, berapa pun IPS-nya.' : 'Mengikuti IPS semester ini, dan tetap perlu persetujuan dosen wali.'} Dasar: Peraturan Rektor 33/2025 Pasal 51.</p>`;
    tampilIpk(R);
  }
  function tampilIpk(R) {
    const { sks, ip } = S.ipk, ada = sks > 0 && ip !== null;
    const ulang = R.masuk.filter(b => b.m.ulang).map(b => ({ sks: b.m.sks, indeks: indeksDari(b.m.ulang) }));
    const p = Hitung.ipk(ada ? sks : 0, ada ? ip : 0, ada ? ulang : [], R.masuk.map(b => ({ sks: b.m.sks, indeks: b.h.grade.indeks })));
    const v = R.ips === null ? null : p.ip;
    $('ipkSingkat').textContent = v === null ? '' : ip2(v);
    let h = '';
    if (sks > 0 !== (ip !== null) && (sks > 0 || ip !== null)) h += '<p class="salah">Isi SKS dan IPK dua-duanya supaya bisa digabung.</p>';
    if (ada && !p.valid) h += '<p class="salah">SKS matkul mengulang lebih besar dari SKS yang sudah dihitung. Cek lagi angkanya.</p>';
    if (v !== null) {
      h += `<p class="ipk-besar"><b>${ip2(v)}</b> perkiraan IPK${ada ? `, ${v - ip >= 0.005 ? 'naik' : ip - v >= 0.005 ? 'turun' : 'tetap'}${Math.abs(v - ip) >= 0.005 ? ' ' + ip2(Math.abs(v - ip)) : ''}` : ' (sama dengan IPS karena belum ada data lama)'}</p>`;
      if (ada && ulang.length) h += '<p class="ket">Nilai lama matkul mengulang sudah diganti dengan nilai terbaru, sesuai Pasal 64 ayat 14.</p>';
    } else h += '<p class="ket">Muncul setelah ada nilai yang diisi.</p>';
    const bulatV = v === null ? null : Math.floor(Hitung.bersih(v * 100) + 0.5) / 100;
    h += `<h3>Ambang cum laude <span class="tanda cek">Verifikasi naskah asli</span></h3>
      <p>${bulatV === null ? 'Ketiga predikat butuh IPK di atas 3,50.' : bulatV > 3.5 ? `IPK ${ip2(v)} sudah di atas syarat umum 3,50.` : `IPK ${ip2(v)} belum melewati syarat umum, yaitu di atas 3,50.`} Predikatnya lalu ditentukan oleh IPKP:</p>
      <div class="gulir"><table><thead><tr><th>Predikat</th><th>IPKP</th><th>Nilai terendah</th></tr></thead><tbody>${DB.PREDIKAT.map(x => `<tr><td>${x.nama}</td><td>${x.ipkp}</td><td>${x.terendah}</td></tr>`).join('')}</tbody></table></div>
      <p class="ket">IPKP menghitung semua matkul yang pernah diambil, termasuk yang tidak lulus dan yang diulang, tanpa Tugas Akhir. Jadi IPKP bisa lebih rendah dari IPK. Masa studi paling lama 4 tahun. Naskah pindaiannya kurang jelas, terutama kolom nilai terendah, jadi <a href="${DB.SUMBER.peraturan}" target="_blank" rel="noopener">cek Pasal 77 di naskah asli</a>.</p>`;
    $('ipkHasil').innerHTML = h;
  }

  function segarkan() {
    const R = hitungSkenario(skAktif());
    R.baris.forEach(b => segarkanMatkul(b.m, b.h));
    tampilBar(R); tampilRingkasan(R); simpan();
  }
  // Gambar ulang semuanya, lalu kembalikan fokus ke kotak yang sama.
  function gambar() {
    const f = document.activeElement, kunci = f && f.dataset ? f.dataset.kunci : null;
    document.documentElement.dataset.tema = S.tema;
    document.querySelector('meta[name="theme-color"]').content = S.tema === 'gelap' ? '#1b2127' : '#ffffff';
    tampilSkenario(); tampilSambutan(); tampilKepala(); tampilDaftar(); segarkan();
    if (kunci) { const e = document.querySelector(`#daftar [data-kunci="${kunci}"]`); if (e) { e.focus({ preventScroll: true }); if (e.select) e.select(); } }
  }

  /* ---------- toast ---------- */
  let jam;
  function toast(pesan, batal) {
    const t = $('toast');
    t.innerHTML = `<span>${esc(pesan)}</span>${batal ? '<button class="tb kecil">Batalkan</button>' : ''}`;
    t.classList.add('tampil');
    // Toast harus tetap terlihat saat ada dialog terbuka.
    const d = document.querySelector('dialog[open]'); (d || document.body).appendChild(t);
    if (batal) t.querySelector('button').onclick = () => { S = batal; t.classList.remove('tampil'); isiIpk(); gambar(); };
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

  let sunting = null, terima = null;
  const DIALOG = {
    dlgMenu() {
      const b = (act, j, k, d) => `<button class="menu" data-act="${act}"${d ? ` data-dialog="${d}"` : ''}><b>${j}</b><span>${k}</span></button>`;
      $('dlgMenu').innerHTML = kepalaDlg('jMenu', 'Menu') +
        b('buka', 'Bagikan bobot ke teman', 'Lewat link atau berkas. Nilaimu tidak ikut.', 'dlgBagi') +
        b('salin-ringkasan', 'Salin ringkasan', 'Teks siap tempel ke chat.') +
        b('cetak', 'Cetak atau simpan PDF', 'Satu halaman berisi semua matkul.') +
        b('unduh-cadangan', 'Unduh cadangan', 'Semua data termasuk nilai, untuk dirimu sendiri.') +
        b('pilih-berkas', 'Buka berkas', 'Cadangan milikmu atau bobot dari teman.') +
        b('buka', 'Aturan nilai', 'Batas huruf, pembulatan, dan nilai E.', 'dlgAtur') +
        b('tema', S.tema === 'gelap' ? 'Pakai tema terang' : 'Pakai tema gelap', 'Tersimpan di browser ini.') +
        b('kosongkan-nilai', 'Kosongkan nilai', 'Matkul dan bobotnya tetap ada.') +
        b('reset', 'Mulai dari awal', 'Kembali ke daftar semester 1.');
    },
    dlgAtur() {
      $('dlgAtur').innerHTML = kepalaDlg('jAtur', 'Aturan nilai') + `<form data-form="atur">
        <fieldset><legend>Batas bawah tiap huruf</legend>${isianAmbang(S.ambang, true)}
        <p class="ket">Bawaan dari Peraturan Rektor 33/2025 Pasal 68: 86, 76, 66, 61, 56, 41. Dosen tertentu bisa beda, atur lewat “Ubah matkul”.</p></fieldset>
        <label>Pembulatan nilai akhir<select name="bulat">${pilihanMode(S.bulat)}</select></label>
        <p class="ket">Peraturan tidak menjelaskan nasib nilai seperti 85,5, jadi tiap dosen bisa berbeda.</p>
        <label class="centang"><input type="checkbox" name="hitungE"${S.hitungE ? ' checked' : ''}> Hitung nilai E sebagai 0 di IPS</label>
        <p class="ket">Pasal 68 ayat 5 menyebut IPS dihitung dari matkul yang lulus. Matikan kalau mau ikut bunyi itu. Rentang terendah selalu menghitung E sebagai 0.</p>
        <p class="salah" data-galat hidden></p>
        <div class="dlg-aksi"><button type="button" class="tb" data-act="ambang-its">Pakai batas ITS</button><button class="tb utama">Simpan aturan</button></div></form>`;
    },
    dlgMatkul() {
      const m = sunting ? cariMatkul(sunting) : null;
      const saran = semuaMatkulDb;
      const op = (v, t, c) => `<option value="${v}"${v === c ? ' selected' : ''}>${t}</option>`;
      $('dlgMatkul').innerHTML = kepalaDlg('jMatkul', m ? 'Ubah matkul' : 'Tambah matkul') + `<form data-form="matkul">
        <label>Nama matkul<input name="nama" required maxlength="80" list="saran" autocomplete="off" value="${m ? esc(m.nama) : ''}"></label>
        <datalist id="saran">${saran.map(s => `<option value="${esc(s.nama)}">${s.kode}, ${s.sks} SKS</option>`).join('')}</datalist>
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
    dlgMuat() {
      const f = DB.FAKULTAS.find(x => x.id === S.asal.fakultas) ? S.asal.fakultas : DB.FAKULTAS[0].id;
      $('dlgMuat').innerHTML = kepalaDlg('jMuat', 'Ganti semester atau jurusan') + `<form data-form="muat">
        <label>Fakultas<select name="fakultas" data-act="muat-ubah">${DB.FAKULTAS.map(x => `<option value="${x.id}"${x.id === f ? ' selected' : ''}>${esc(x.nama)}</option>`).join('')}<option value="custom">Jurusan lain (preset buatan sendiri)</option></select></label>
        <div data-bag="muat"></div>
        <div class="dlg-aksi" data-bag="muat-aksi"></div></form>
        <details><summary>Simpan daftar sekarang jadi preset jurusan</summary><form data-form="simpan-preset"><label>Nama preset<input name="nama" required maxlength="60" placeholder="mis. Teknik Mesin semester 1"></label><p class="ket">Yang disimpan matkul, SKS, dan bobotnya. Nilai tidak ikut.</p><button class="tb">Simpan preset</button></form></details>`;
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
  function isiMuat() {
    const d = $('dlgMuat'), f = d.querySelector('[name=fakultas]').value, fak = DB.FAKULTAS.find(x => x.id === f);
    const lama = { dep: d.querySelector('[name=departemen]'), sem: d.querySelector('[name=semester]') };
    const depId = lama.dep ? lama.dep.value : S.asal.departemen, sem = +(lama.sem ? lama.sem.value : S.asal.semester);
    const aksi = '<button class="tb" name="cara" value="tambah">Tambahkan ke daftar</button><button class="tb utama" name="cara" value="ganti">Ganti daftar</button>';
    let isi, bisa = true;
    if (!fak) {
      bisa = S.preset.length > 0;
      isi = bisa ? `<label>Preset<select name="preset">${S.preset.map(p => `<option value="${p.id}">${esc(p.nama)} (${p.isi.length} matkul)</option>`).join('')}</select></label><button type="button" class="tb kecil bahaya" data-act="hapus-preset">Hapus preset ini</button>`
        : '<p class="ket">Belum ada preset. Tambah matkul jurusanmu satu per satu, lalu simpan jadi preset lewat bagian di bawah. Kamu juga bisa membuka berkas bobot dari teman.</p><button type="button" class="tb" data-act="mulai-kosong">Mulai dengan daftar kosong</button>';
    } else {
      const dep = fak.departemen.find(x => x.id === depId) || fak.departemen[0], pakai = dep.semester[sem] ? sem : 1, s = dep.semester[pakai];
      const cek = s.matkul.filter(m => m.status === 'cek').length;
      isi = `<label>Departemen<select name="departemen" data-act="muat-ubah">${fak.departemen.map(x => `<option value="${x.id}"${x === dep ? ' selected' : ''}>${esc(x.nama)}</option>`).join('')}</select></label>
        <label>Semester<select name="semester" data-act="muat-ubah">${Object.keys(dep.semester).map(n => `<option value="${n}"${+n === pakai ? ' selected' : ''}>Semester ${n}, ${dep.semester[n].total} SKS</option>`).join('')}</select></label>
        <p>${cek ? `<span class="tanda cek">Perlu cek kurikulum: ${cek} matkul</span>` : '<span class="tanda ok">Terverifikasi</span>'} ${esc(dep.kurikulum)}, <a href="${dep.sumber}" target="_blank" rel="noopener">halaman resmi</a></p>
        <ul class="daftar-muat">${s.matkul.map(m => `<li>${esc(m.nama)} <span>${m.sks} SKS${m.status === 'cek' ? ', perlu cek' : ''}</span></li>`).join('')}</ul>`;
    }
    d.querySelector('[data-bag="muat"]').innerHTML = isi;
    d.querySelector('[data-bag="muat-aksi"]').innerHTML = bisa ? aksi : '';
  }
  const terpilihBagi = () => { const id = [...$('dlgBagi').querySelectorAll('[data-act="bagi-ubah"]:checked')].map(x => x.value); return S.matkul.filter(m => id.includes(m.id)); };
  function segarkanLink() {
    const p = terpilihBagi(), i = $('linkBagi');
    i.value = p.length ? location.href.split('#')[0] + '#bobot=' + kodekan({ v: 1, m: buatPaket(p) }) : '';
    i.placeholder = 'Pilih minimal satu matkul';
    $('dlgBagi').querySelectorAll('.dlg-aksi button').forEach(b => { b.disabled = !p.length; });
  }

  /* ---------- keluaran: teks, berkas, cetak ---------- */
  function ringkasanTeks() {
    const R = hitungSkenario(skAktif());
    return [`Simulasi IPS (${R.sk.nama}): ${ip2(R.ips)}`, `Rentang ${ip2(R.min)} sampai ${ip2(R.max)}, ${angka(R.sks)} dari ${angka(R.sksTotal)} SKS dihitung`, '',
      ...R.baris.map(({ m, h }) => `${m.nama} (${angka(m.sks)} SKS): ${m.hitung !== 'ya' ? 'tidak dihitung' : !h.grade ? 'belum ada nilai' : h.langsung ? h.langsung : `${h.grade.huruf}, ${angka(h.akhir)}${h.kosong > 0.005 ? ' (perkiraan)' : ''}`}`),
      '', 'Perkiraan, bukan nilai resmi ITS.'].join('\n');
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
      <td>${h.langsung ? '' : h.akhir === null ? '–' : `${angka(h.akhir)}<br><small>mentah ${angka(h.mentah)}</small>`}</td><td>${m.hitung !== 'ya' ? 'tidak dihitung' : h.grade ? h.grade.huruf : '–'}</td><td>${m.hitung === 'ya' && h.grade ? angka(m.sks * h.grade.indeks) : '–'}</td></tr>`).join('')}</tbody></table>
      <p>${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}. Perkiraan, bukan dokumen atau nilai resmi ITS. Bobot yang masih contoh: ${S.matkul.filter(m => m.sumber === 'contoh').map(m => esc(m.nama)).join(', ') || 'tidak ada'}.</p>`;
  }
  window.addEventListener('beforeprint', siapkanCetak);

  /* ========================= 4. AKSI ========================= */
  const mkDari = e => { const a = e.closest('[data-mk]'); return a ? cariMatkul(a.dataset.mk) : null; };
  const kDari = (e, m) => { const a = e.closest('.k'); return a ? m.komponen.find(k => k.id === a.dataset.k) : null; };
  const tandaiManual = m => { m.sumber = 'manual'; };

  const AKSI = {
    'buka-matkul'(e) {
      const m = mkDari(e); S.buka = S.buka === m.id ? null : m.id; gambar();
      const el = document.querySelector(`[data-mk="${m.id}"]`); el.querySelector('.mk-kepala').focus({ preventScroll: true });
      const y = el.getBoundingClientRect().top - $('bar').offsetHeight - 8;
      if (S.buka && y < 0) window.scrollBy({ top: y });
    },
    'tutup-sambutan'() { S.sambutan = false; gambar(); },
    'pilih-skenario'(e) { S.aktif = e.dataset.sk; gambar(); const b = document.querySelector(`.sk[data-sk="${S.aktif}"]`); if (b) b.focus(); },
    'tambah-komponen'(e) {
      const m = mkDari(e); if (m.komponen.length >= 15) return toast('Paling banyak 15 komponen per matkul.');
      const nama = e.dataset.nama, k = komponenBaru(nama || 'Komponen baru', 0, 1); m.komponen.push(k); tandaiManual(m); gambar();
      const x = document.querySelector(`[data-kunci="${nama ? 'b' : 'm'}-${k.id}"]`); x.focus(); x.select();
      if (nama) toast(`${nama} ditambahkan. Isi bobotnya, lalu sesuaikan yang lain supaya totalnya 100%.`);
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
    normalkan(e) { const m = mkDari(e), b = Hitung.normalkan(m.komponen.map(k => k.bobot)); if (!b.length) return toast('Tambah komponen dulu.'); const dulu = salinan(); m.komponen.forEach((k, i) => { k.bobot = b[i]; }); tandaiManual(m); gambar(); toast('Bobot dinormalkan ke 100%.', dulu); },
    'ubah-matkul'(e) { sunting = mkDari(e).id; bukaDialog('dlgMatkul'); },
    'tambah-matkul'() { if (S.matkul.length >= 40) return toast('Paling banyak 40 matkul.'); sunting = null; bukaDialog('dlgMatkul'); },
    'hapus-matkul'(e) { const m = mkDari(e), dulu = salinan(); S.matkul = S.matkul.filter(x => x !== m); S.skenario.forEach(s => delete s.nilai[m.id]); delete S.cari[m.id]; gambar(); toast(`${m.nama} dihapus.`, dulu); },
    buka(e) { bukaDialog(e.dataset.dialog); },
    tutup(e) { e.closest('dialog').close(); },
    tema() { S.tema = S.tema === 'gelap' ? 'terang' : 'gelap'; $('dlgMenu').close(); gambar(); },
    'kosongkan-nilai'() { const dulu = salinan(); S.skenario.forEach(s => { s.nilai = {}; }); S.cari = {}; $('dlgMenu').close(); gambar(); toast('Semua nilai dikosongkan.', dulu); },
    reset() { const dulu = salinan(), p = S.preset, t = S.tema; S = keadaanAwal(); S.preset = p; S.tema = t; $('dlgMenu').close(); isiIpk(); gambar(); toast('Kembali ke awal.', dulu); },
    'salin-ringkasan'() { $('dlgMenu').close(); salin(ringkasanTeks(), 'Ringkasan disalin.'); },
    cetak() { $('dlgMenu').close(); siapkanCetak(); window.print(); },
    'unduh-cadangan'() { unduh('simulasi-ips-cadangan.json', { jenis: 'cadangan', data: S }); toast('Cadangan diunduh. Isinya termasuk nilaimu, jadi simpan sendiri.'); },
    'unduh-bobot'() { unduh('bobot-matkul.json', { jenis: 'bobot', v: 1, m: buatPaket(terpilihBagi()) }); toast('Berkas bobot diunduh.'); },
    'salin-link'() { salin($('linkBagi').value, 'Link disalin.'); },
    'pilih-berkas'() { $('berkas').value = ''; $('berkas').click(); },
    'ambang-its'() { const f = $('dlgAtur').querySelector('form'); DB.SKALA.forEach(s => { if (s.huruf !== 'E') f.elements['amb-' + s.huruf].value = s.min; }); },
    'pakai-terima'() { const dulu = salinan(), r = terapkanPaket(terima); $('dlgTerima').close(); gambar(); toast(`${r.ubah} matkul diperbarui, ${r.tambah} ditambahkan.`, dulu); },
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
    if (jenis === 'bobot') { k.bobot = ok ? Hitung.jepit(v) : 0; tandaiManual(m); const t = e.closest('.mk-isi').querySelector('.baris-atas .tanda'); t.textContent = SUMBER_BOBOT.manual; t.className = 'tanda ok'; }
    if (jenis === 'nilai') {
      const w = wadah(skAktif(), m), a = w.k[k.id] || (w.k[k.id] = []);
      for (let i = 0; i < k.n; i++) if (a[i] === undefined) a[i] = null;
      a[+e.dataset.i] = ok ? Hitung.jepit(v) : null;
    }
    segarkan();
  });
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
    if (act === 'grade-langsung') { const w = wadah(skAktif(), m); if (e.value) w.g = e.value; else delete w.g; segarkan(); }
    if (act === 'cari-target') { const c = S.cari[m.id] || (S.cari[m.id] = { t: 'semua', kira: {} }); c.t = e.value; segarkan(); const s = document.querySelector(`[data-mk="${m.id}"] [data-act="cari-target"]`); if (s) s.focus(); }
    if (act === 'muat-ubah') { const n = e.name; isiMuat(); const s = $('dlgMuat').querySelector(`[name=${n}]`); if (s) s.focus(); }
    if (act === 'bagi-ubah') segarkanLink();
    // Pilih nama dari saran: isi kode dan SKS otomatis.
    if (e.name === 'nama' && e.form && e.form.dataset.form === 'matkul' && !sunting) {
      const s = semuaMatkulDb.find(x => x.nama === e.value);
      if (s) { e.form.elements.kode.value = s.kode; e.form.elements.sks.value = s.sks; e.form.elements.jenis.value = s.jenis; }
    }
  });

  const FORM = {
    atur(f) {
      const a = bacaAmbang(f, undefined); if (!a) return 'Batas harus angka 0–100 dan urut turun dari A ke D.';
      S.ambang = a; S.bulat = f.elements.bulat.value; S.hitungE = f.elements.hitungE.checked; toast('Aturan nilai disimpan.');
    },
    matkul(f) {
      const x = f.elements, sks = baca(x.sks.value), nama = teks(x.nama.value);
      if (!nama) return 'Isi nama matkulnya.';
      if (sks === null || isNaN(sks) || sks < 0 || sks > 12) return 'SKS harus angka 0 sampai 12.';
      const amb = bacaAmbang(f, null); if (amb === undefined) return 'Batas huruf harus angka 0–100 dan urut turun dari A ke D.';
      let m = sunting ? cariMatkul(sunting) : null; const baru = !m;
      if (baru) { m = matkulBaru({ kode: x.kode.value, nama, sks, jenis: x.jenis.value }); S.matkul.push(m); S.buka = m.id; }
      else if (m.nama !== nama || m.sks !== sks || m.kode !== teks(x.kode.value, 16)) { m.status = 'manual'; m.catatan = ''; }
      Object.assign(m, { nama, sks, kode: teks(x.kode.value, 16), hitung: x.hitung.value, ulang: x.ulang.value || null, bulat: x.bulat.value || null, ambang: amb });
      toast(baru ? 'Matkul ditambahkan.' : 'Perubahan disimpan.');
    },
    muat(f, tombol) {
      const x = f.elements, dulu = salinan(); let baru, asal;
      if (x.fakultas.value === 'custom') {
        const p = S.preset.find(q => q.id === x.preset.value); baru = p.isi.map(([kode, nama, sks, komponen]) => matkulBaru({ kode, nama, sks, komponen, sumber: 'manual' }));
        asal = { fakultas: 'custom', departemen: p.nama, semester: S.asal.semester };
      } else {
        const d = DB.FAKULTAS.find(q => q.id === x.fakultas.value).departemen.find(q => q.id === x.departemen.value);
        baru = d.semester[x.semester.value].matkul.map(matkulBaru); asal = { fakultas: x.fakultas.value, departemen: d.id, semester: +x.semester.value };
      }
      if (tombol && tombol.value === 'tambah') {
        const ada = new Set(S.matkul.map(m => m.kode || m.nama)); baru = baru.filter(m => !ada.has(m.kode || m.nama)).slice(0, 40 - S.matkul.length); S.matkul.push(...baru);
        toast(`${baru.length} matkul ditambahkan.`, dulu);
      } else { S.matkul = baru; S.asal = asal; S.skenario.forEach(s => { s.nilai = {}; }); S.cari = {}; S.buka = null; toast('Daftar matkul diganti.', dulu); }
    },
    'simpan-preset'(f) {
      if (!S.matkul.length) return toast('Daftar matkulnya masih kosong.');
      if (S.preset.length >= 20) return toast('Paling banyak 20 preset. Hapus salah satu dulu.');
      S.preset.push({ id: idBaru(), nama: teks(f.elements.nama.value, 60), isi: buatPaket(S.matkul) }); toast('Preset disimpan. Ada di pilihan “Jurusan lain”.');
    },
    skenario() { simpanFormSkenario(); toast('Skenario disimpan.'); }
  };
  document.addEventListener('submit', ev => {
    const f = ev.target; if (!FORM[f.dataset.form]) return; ev.preventDefault();
    const galat = FORM[f.dataset.form](f, ev.submitter), g = f.querySelector('[data-galat]');
    if (typeof galat === 'string') { g.textContent = galat; g.hidden = false; return; }
    f.closest('dialog').close(); gambar();
    const t = $('toast'); if (t.parentNode !== document.body) document.body.appendChild(t);
  });
  document.addEventListener('close', ev => { const t = $('toast'); if (ev.target.contains && ev.target.contains(t)) document.body.appendChild(t); }, true);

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

  const diperbarui = perbaruiBobot();
  isiIpk(); gambar(); cekLink();
  if (diperbarui) toast(`Bobot ${diperbarui} matkul diperbarui dari catatan kelas.`);
})();
