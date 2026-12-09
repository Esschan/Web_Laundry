/* =========================================================
   Pencatatan Laundry: logika aplikasi
   Tanpa server. Semua data disimpan di localStorage browser.
   ========================================================= */
'use strict';

const KEY = 'laundry-demo-v1';
const JAM = 36e5; // 1 jam dalam milidetik

/* ---------- Helper ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const pad = n => String(n).padStart(2, '0');
const rupiah = n => 'Rp' + Math.round(n || 0).toLocaleString('id-ID');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const kunciHari = d => { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const kunciBulan = d => kunciHari(d).slice(0, 7);
const fmtTgl = d => new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
const fmtJam = d => new Date(d).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
const fmtTglJam = d => `${fmtTgl(d)}, ${fmtJam(d)}`;
const fmtQty = (n, satuan) => `${Number(n).toLocaleString('id-ID')} ${satuan}`;
const namaBulan = kb => { const [y, m] = kb.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }); };

function waktuRelatif(d) {
  d = new Date(d);
  const hariIni = new Date(); hariIni.setHours(0, 0, 0, 0);
  const hari = new Date(d); hari.setHours(0, 0, 0, 0);
  const selisih = Math.round((hari - hariIni) / (24 * JAM));
  const jam = fmtJam(d);
  if (selisih === 0) return `hari ini ${jam}`;
  if (selisih === 1) return `besok ${jam}`;
  if (selisih === -1) return `kemarin ${jam}`;
  return `${d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} ${jam}`;
}

/* Jumlahkan berat/jumlah per satuan, mis. "120,5 kg · 8 pcs" */
function ringkasQty(list) {
  const per = {};
  list.forEach(t => { per[t.satuan] = (per[t.satuan] || 0) + Number(t.qty); });
  const teks = Object.entries(per).map(([s, n]) => fmtQty(Math.round(n * 10) / 10, s));
  return teks.join(' · ') || '0 kg';
}

const STATUS = { proses: 'Diproses', selesai: 'Siap diambil', diambil: 'Sudah diambil' };
const STATUS_BERIKUT = { proses: 'selesai', selesai: 'diambil' };
const LABEL_BERIKUT = { proses: 'Tandai selesai', selesai: 'Sudah diambil' };

/* ---------- Data awal ---------- */
const USAHA_AWAL = { nama: 'Laundry Bersih', alamat: 'Jl. Melati No. 12, Sleman', hp: '081234500000' };

const LAYANAN_AWAL = [
  { id: 'ckl', nama: 'Cuci kering lipat', harga: 7000, satuan: 'kg', jam: 48 },
  { id: 'cks', nama: 'Cuci setrika', harga: 9000, satuan: 'kg', jam: 48 },
  { id: 'str', nama: 'Setrika saja', harga: 6000, satuan: 'kg', jam: 24 },
  { id: 'exp', nama: 'Express cuci setrika', harga: 15000, satuan: 'kg', jam: 6 },
  { id: 'bed', nama: 'Bed cover', harga: 25000, satuan: 'pcs', jam: 72 },
  { id: 'sel', nama: 'Selimut', harga: 20000, satuan: 'pcs', jam: 48 },
  { id: 'spt', nama: 'Cuci sepatu', harga: 35000, satuan: 'pcs', jam: 72 },
];

const PELANGGAN_CONTOH = [
  ['Rina Wulandari', '081234560101'], ['Budi Santoso', '081234560102'], ['Siti Aminah', '081234560103'],
  ['Kos Melati (Bu Yani)', '081234560113'], ['Andi Pratama', '081234560104'], ['Dewi Lestari', '081234560105'],
  ['Agus Setiawan', '081234560106'], ['Maya Sari', '081234560107'], ['Joko Susilo', '081234560108'],
  ['Lina Marlina', '081234560109'], ['Fajar Nugroho', '081234560110'], ['Putri Ayu', '081234560111'],
  ['Hendra Wijaya', '081234560112'], ['Teguh Raharjo', '081234560114'],
];

const CATATAN_CONTOH = ['Jangan pakai pewangi', 'Pisahkan baju putih', 'Ada noda kopi di kemeja', 'Lipat saja, tidak usah digantung'];

/* Angka acak yang bisa diulang (supaya data contoh selalu sama polanya) */
function acak(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function buatKode(tgl, daftar = db.transaksi) {
  const d = new Date(tgl);
  const awalan = `LB${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`;
  let maks = 0;
  for (const t of daftar) {
    if (t.kode.startsWith(awalan)) maks = Math.max(maks, Number(t.kode.slice(awalan.length)) || 0);
  }
  return awalan + String(maks + 1).padStart(3, '0');
}

/* Membuat sekitar 45 hari transaksi contoh, mundur dari hari ini */
function dataContoh() {
  const rnd = acak(20261209);
  const sekarang = new Date();
  const bobotLayanan = ['ckl', 'ckl', 'ckl', 'cks', 'cks', 'cks', 'cks', 'str', 'str', 'exp', 'bed', 'sel', 'spt'];
  const transaksi = [];

  for (let mundur = 45; mundur >= 0; mundur--) {
    const hari = new Date(sekarang.getFullYear(), sekarang.getMonth(), sekarang.getDate() - mundur);
    const akhirPekan = hari.getDay() === 0 || hari.getDay() === 6;
    const n = 3 + Math.floor(rnd() * 5) + (akhirPekan ? 2 : 0);

    const waktu = [];
    for (let i = 0; i < n; i++) {
      const t = new Date(hari);
      t.setHours(7 + Math.floor(rnd() * 13), Math.floor(rnd() * 60));
      if (t <= sekarang) waktu.push(t);
    }
    waktu.sort((a, b) => a - b);

    for (const masuk of waktu) {
      const [nama, hp] = PELANGGAN_CONTOH[Math.floor(Math.pow(rnd(), 1.7) * PELANGGAN_CONTOH.length)];
      const idLayanan = bobotLayanan[Math.floor(rnd() * bobotLayanan.length)];
      const l = LAYANAN_AWAL.find(x => x.id === idLayanan);
      const qty = l.satuan === 'kg' ? Math.round((1.5 + rnd() * 6) * 2) / 2 : 1 + Math.floor(rnd() * 2);
      const estimasi = new Date(masuk.getTime() + l.jam * JAM);

      let status = 'proses', diambil = null;
      if (estimasi < sekarang) {
        const lewatJam = (sekarang - estimasi) / JAM;
        if (lewatJam < 5 && rnd() < 0.4) {
          status = 'proses'; // sedikit terlambat dari jadwal
        } else if (lewatJam > 96 || rnd() < 0.5) {
          status = 'diambil';
          diambil = new Date(Math.min(sekarang, estimasi.getTime() + (2 + rnd() * 30) * JAM));
        } else {
          status = 'selesai';
        }
      }

      transaksi.push({
        id: uid() + transaksi.length,
        kode: buatKode(masuk, transaksi),
        nama, hp,
        layananId: l.id, layanan: l.nama, satuan: l.satuan,
        qty, harga: l.harga, total: Math.round(qty * l.harga),
        status,
        lunas: status === 'diambil' || rnd() < 0.45,
        catatan: rnd() < 0.12 ? CATATAN_CONTOH[Math.floor(rnd() * CATATAN_CONTOH.length)] : '',
        masuk: masuk.toISOString(),
        estimasi: estimasi.toISOString(),
        diambil: diambil ? diambil.toISOString() : null,
      });
    }
  }

  return {
    usaha: { ...USAHA_AWAL },
    layanan: LAYANAN_AWAL.map(l => ({ ...l })),
    transaksi,
  };
}

/* ---------- Penyimpanan ---------- */
function muat() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.layanan) && Array.isArray(s.transaksi) && s.usaha) return s;
  } catch (e) { /* data rusak: pakai data contoh */ }
  const baru = dataContoh();
  localStorage.setItem(KEY, JSON.stringify(baru));
  return baru;
}
function simpan() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch (e) { toast('Gagal menyimpan data di browser ini.'); }
}

let db = muat();
let notaAktif = null;

const cariTrx = id => db.transaksi.find(t => t.id === id);
const cariLayanan = id => db.layanan.find(l => l.id === id);

/* ---------- Toast ---------- */
let toastTimer;
function toast(pesan) {
  const el = $('#toast');
  el.textContent = pesan;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ---------- Navigasi tab (pakai #hash) ---------- */
const HALAMAN = ['beranda', 'order', 'transaksi', 'rekap', 'pengaturan'];
function route() {
  const h = location.hash.slice(1);
  const hal = HALAMAN.includes(h) ? h : 'beranda';
  $$('.page').forEach(s => { s.hidden = s.id !== 'hal-' + hal; });
  $$('#tabs a').forEach(a => {
    const aktif = a.getAttribute('href') === '#' + hal;
    a.classList.toggle('active', aktif);
    if (aktif) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (hal === 'order') renderPreview();
}

/* ---------- Header ---------- */
function renderHeader() {
  $('#brandName').textContent = db.usaha.nama;
  $('#todayText').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  document.title = `Pencatatan ${db.usaha.nama}`;
}

/* ---------- Komponen kecil ---------- */
const kartuStat = (label, nilai, sub = '', cls = '') =>
  `<div class="stat ${cls}"><div class="stat-label">${label}</div><div class="stat-val">${nilai}</div>${sub ? `<div class="stat-sub">${sub}</div>` : ''}</div>`;

const badgeStatus = s => `<span class="badge s-${s}">${STATUS[s]}</span>`;
const badgeBayar = lunas => lunas ? '<span class="badge b-lunas">Lunas</span>' : '<span class="badge b-belum">Belum lunas</span>';

/* ---------- Beranda ---------- */
function renderBeranda() {
  const hariIni = kunciHari(new Date());
  const sekarang = new Date();
  const orderHariIni = db.transaksi.filter(t => kunciHari(t.masuk) === hariIni);
  const omzet = orderHariIni.reduce((a, t) => a + t.total, 0);
  const diproses = db.transaksi.filter(t => t.status === 'proses');
  const siap = db.transaksi.filter(t => t.status === 'selesai');
  const belum = db.transaksi.filter(t => !t.lunas);
  const totalBelum = belum.reduce((a, t) => a + t.total, 0);

  $('#statsHariIni').innerHTML =
    kartuStat('Omzet hari ini', rupiah(omzet), `dari ${orderHariIni.length} order`, 'accent') +
    kartuStat('Order masuk', orderHariIni.length, ringkasQty(orderHariIni)) +
    kartuStat('Sedang diproses', diproses.length, 'cucian') +
    kartuStat('Siap diambil', siap.length, 'menunggu pelanggan', siap.length ? 'warn' : '') +
    kartuStat('Belum dibayar', rupiah(totalBelum), `${belum.length} nota`, totalBelum ? 'bad' : '');

  // Antrian: belum diambil, urut dari jadwal selesai paling dekat
  const antrian = db.transaksi.filter(t => t.status !== 'diambil').sort((a, b) => new Date(a.estimasi) - new Date(b.estimasi));
  const MAKS = 10;
  $('#antrian').innerHTML = antrian.length
    ? antrian.slice(0, MAKS).map(t => {
        const telat = t.status === 'proses' && new Date(t.estimasi) < sekarang;
        const ket = t.status === 'proses'
          ? (telat ? `Terlambat, jadwal ${waktuRelatif(t.estimasi)}` : `Selesai ${waktuRelatif(t.estimasi)}`)
          : `Siap sejak ${waktuRelatif(t.estimasi)}`;
        return `
          <div class="antri ${telat ? 'telat' : ''} ${t.status === 'selesai' ? 'siap' : ''}">
            <div class="antri-main">
              <div class="antri-top"><b>${esc(t.nama)}</b><span class="kode">${esc(t.kode)}</span></div>
              <div class="small muted">${esc(t.layanan)} · ${fmtQty(t.qty, t.satuan)} · ${rupiah(t.total)}</div>
              ${t.lunas ? '' : '<div style="margin-top:4px">' + badgeBayar(false) + '</div>'}
            </div>
            <div class="antri-side">
              ${badgeStatus(t.status)}
              <div class="small ${telat ? 'txt-red' : 'muted'}">${ket}</div>
              <div class="aksi">
                <button class="btn sm" data-act="nota" data-id="${t.id}" type="button">Nota</button>
                ${t.status === 'selesai' ? `<button class="btn sm" data-act="wa" data-id="${t.id}" type="button">Kabari WA</button>` : ''}
                <button class="btn sm primary" data-act="next" data-id="${t.id}" type="button">${LABEL_BERIKUT[t.status]}</button>
              </div>
            </div>
          </div>`;
      }).join('') + (antrian.length > MAKS ? `<p class="lebih muted">dan ${antrian.length - MAKS} cucian lainnya. <a href="#transaksi">Lihat semua</a></p>` : '')
    : '<div class="kosong-box">Tidak ada cucian yang menunggu. 🎉</div>';

  // Grafik omzet 7 hari
  const hari7 = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const k = kunciHari(d);
    const total = db.transaksi.filter(t => kunciHari(t.masuk) === k).reduce((a, t) => a + t.total, 0);
    hari7.push({ d, total, today: i === 0 });
  }
  const maks = Math.max(1, ...hari7.map(h => h.total));
  $('#chart7').innerHTML = hari7.map(h => `
    <div class="bar-row ${h.today ? 'today' : ''}" title="${fmtTgl(h.d)}: ${rupiah(h.total)}">
      <span class="bar-lbl">${h.today ? 'Hari ini' : h.d.toLocaleDateString('id-ID', { weekday: 'short' }) + ' ' + h.d.getDate()}</span>
      <div class="bar-track"><div class="bar" style="width:${(h.total / maks * 100).toFixed(1)}%"></div></div>
      <span class="bar-val">${rupiah(h.total)}</span>
    </div>`).join('') +
    `<p class="chart-note muted">Total 7 hari: <b>${rupiah(hari7.reduce((a, h) => a + h.total, 0))}</b></p>`;
}

/* ---------- Order baru ---------- */
let satuanTerakhir = null;

function renderPilihanLayanan() {
  const sel = $('#fLayanan');
  const pilihan = sel.value;
  sel.innerHTML = db.layanan.map(l => `<option value="${l.id}">${esc(l.nama)} (${rupiah(l.harga)}/${l.satuan})</option>`).join('');
  if (cariLayanan(pilihan)) sel.value = pilihan;
  aturSatuan();
}

function aturSatuan() {
  const l = cariLayanan($('#fLayanan').value) || db.layanan[0];
  const f = $('#fBerat');
  const pcs = l.satuan !== 'kg';
  $('#lblBerat').textContent = pcs ? `Jumlah (${l.satuan})` : 'Berat (kg)';
  f.step = pcs ? '1' : '0.1';
  f.min = pcs ? '1' : '0.1';
  if (satuanTerakhir && satuanTerakhir !== l.satuan) f.value = pcs ? 1 : 3;
  satuanTerakhir = l.satuan;
}

/* Daftar pelanggan lama, untuk saran nama + isi otomatis no. HP */
let petaPelanggan = new Map();
function renderPelangganList() {
  petaPelanggan = new Map();
  [...db.transaksi].sort((a, b) => new Date(a.masuk) - new Date(b.masuk))
    .forEach(t => petaPelanggan.set(t.nama.trim().toLowerCase(), { nama: t.nama, hp: t.hp }));
  $('#daftarPelanggan').innerHTML = [...petaPelanggan.values()]
    .sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
    .map(p => `<option value="${esc(p.nama)}">`).join('');
}

function draftDariForm() {
  const l = cariLayanan($('#fLayanan').value) || db.layanan[0];
  const qty = Math.max(0, parseFloat($('#fBerat').value) || 0);
  const sekarang = new Date();
  return {
    kode: buatKode(sekarang),
    nama: $('#fNama').value.trim(),
    hp: $('#fHp').value.trim(),
    layananId: l.id, layanan: l.nama, satuan: l.satuan,
    qty, harga: l.harga, total: Math.round(qty * l.harga),
    status: 'proses',
    lunas: $('#fLunas').checked,
    catatan: $('#fCatatan').value.trim(),
    masuk: sekarang.toISOString(),
    estimasi: new Date(sekarang.getTime() + l.jam * JAM).toISOString(),
    diambil: null,
  };
}

function renderPreview() {
  $('#previewNota').innerHTML = htmlNota(draftDariForm(), true);
}

function simpanOrder(e) {
  e.preventDefault();
  const t = draftDariForm();
  if (!t.nama) return toast('Nama pelanggan belum diisi.');
  if (!t.hp) return toast('No. WhatsApp belum diisi.');
  if (!(t.qty > 0)) return toast('Berat/jumlah harus lebih dari 0.');
  t.id = uid();
  db.transaksi.push(t);
  simpan();

  e.target.reset();
  delete $('#fHp').dataset.auto;
  satuanTerakhir = null;
  renderAll();
  bukaNota(t.id);
  toast(`Order ${t.kode} tersimpan.`);
}

/* ---------- Nota ---------- */
function htmlNota(t, draft = false) {
  const u = db.usaha;
  const kontak = [u.alamat, u.hp].filter(Boolean).map(esc).join(' · ');
  return `
    ${draft ? '<div class="t-draft">Pratinjau nota</div>' : ''}
    <div class="t-head">
      <div class="t-brand">${esc(u.nama)}</div>
      ${kontak ? `<div class="t-addr">${kontak}</div>` : ''}
    </div>
    <div class="t-sec t-kode"><span class="muted">No. nota</span><b>${esc(t.kode)}</b></div>
    <dl class="t-sec t-meta">
      <dt>Pelanggan</dt><dd>${esc(t.nama) || '<span class="muted">-</span>'}</dd>
      <dt>No. HP</dt><dd>${esc(t.hp) || '<span class="muted">-</span>'}</dd>
      <dt>Masuk</dt><dd>${fmtTglJam(t.masuk)}</dd>
      <dt>Estimasi selesai</dt><dd>${fmtTglJam(t.estimasi)}</dd>
      ${t.diambil ? `<dt>Diambil</dt><dd>${fmtTglJam(t.diambil)}</dd>` : ''}
    </dl>
    <div class="t-sec">
      <div class="t-line">
        <div>${esc(t.layanan)}<br><small>${fmtQty(t.qty, t.satuan)} × ${rupiah(t.harga)}</small></div>
        <div>${rupiah(t.total)}</div>
      </div>
      ${t.catatan ? `<div class="t-note">Catatan: ${esc(t.catatan)}</div>` : ''}
    </div>
    <div class="t-sec t-total"><span>Total</span><span>${rupiah(t.total)}</span></div>
    <div class="t-status">${badgeBayar(t.lunas)} ${badgeStatus(t.status)}</div>
    <p class="t-foot">Terima kasih! Tunjukkan nota ini saat mengambil cucian.</p>`;
}

function bukaNota(id) {
  const t = cariTrx(id);
  if (!t) return;
  notaAktif = id;
  $('#isiNota').innerHTML = htmlNota(t);
  const dlg = $('#dlgNota');
  if (!dlg.open) dlg.showModal();
}

/* ---------- WhatsApp ---------- */
function nomorWa(hp) {
  let n = String(hp || '').replace(/\D/g, '');
  if (n.startsWith('0')) n = '62' + n.slice(1);
  else if (n.startsWith('8')) n = '62' + n;
  return n;
}

function pesanWa(t) {
  const u = db.usaha;
  const isi = `${t.layanan} ${fmtQty(t.qty, t.satuan)}, total ${rupiah(t.total)}`;
  const bayar = t.lunas ? 'sudah lunas' : 'belum dibayar';
  if (t.status === 'proses') {
    return `Halo ${t.nama}, cucian Anda sudah kami terima di ${u.nama}.\n\nNo. nota: ${t.kode}\n${isi} (${bayar})\nEstimasi selesai: ${fmtTglJam(t.estimasi)}\n\nTerima kasih 🙏`;
  }
  if (t.status === 'selesai') {
    return `Halo ${t.nama}, cucian Anda dengan no. nota ${t.kode} sudah selesai dan bisa diambil${u.alamat ? ' di ' + u.alamat : ''}.\n\n${isi} (${bayar})\n\nTerima kasih 🙏`;
  }
  return `Terima kasih ${t.nama} sudah mempercayakan cucian ke ${u.nama}.\nNo. nota ${t.kode}, ${isi}.\n\nSampai jumpa lagi 🙏`;
}

function kirimWa(t) {
  const n = nomorWa(t.hp);
  if (n.length < 9) return toast('No. WhatsApp pelanggan belum benar.');
  window.open(`https://wa.me/${n}?text=${encodeURIComponent(pesanWa(t))}`, '_blank', 'noopener');
}

/* ---------- Aksi transaksi ---------- */
function majukanStatus(t) {
  const next = STATUS_BERIKUT[t.status];
  if (!next) return;
  if (next === 'diambil') {
    if (!t.lunas && confirm(`Nota ${t.kode} belum lunas (${rupiah(t.total)}).\nTandai lunas sekalian?`)) t.lunas = true;
    t.diambil = new Date().toISOString();
  }
  t.status = next;
  simpan();
  renderAll();
  toast(`${t.kode}: ${STATUS[next]}`);
}

function ubahLunas(t) {
  if (t.lunas && !confirm(`Batalkan status lunas untuk ${t.kode}?`)) return;
  t.lunas = !t.lunas;
  simpan();
  renderAll();
  toast(t.lunas ? `${t.kode} ditandai lunas.` : `${t.kode} ditandai belum lunas.`);
}

function hapusTrx(t) {
  if (!confirm(`Hapus transaksi ${t.kode} atas nama ${t.nama}?\nData yang dihapus tidak bisa dikembalikan.`)) return;
  db.transaksi = db.transaksi.filter(x => x.id !== t.id);
  simpan();
  if (notaAktif === t.id) $('#dlgNota').close();
  renderAll();
  toast(`Transaksi ${t.kode} dihapus.`);
}

/* ---------- Daftar transaksi ---------- */
function renderTransaksi() {
  const q = $('#cari').value.trim().toLowerCase();
  const f = $('#filterStatus').value;
  const cocokFilter = t => ({
    aktif: t.status !== 'diambil',
    semua: true,
    proses: t.status === 'proses',
    selesai: t.status === 'selesai',
    diambil: t.status === 'diambil',
    belum: !t.lunas,
  }[f]);

  const list = db.transaksi
    .filter(cocokFilter)
    .filter(t => !q || [t.nama, t.kode, t.hp].some(v => String(v).toLowerCase().includes(q)))
    .sort((a, b) => new Date(b.masuk) - new Date(a.masuk));

  $('#tbodyTransaksi').innerHTML = list.length ? list.map(t => `
    <tr>
      <td data-label="Kode"><span class="kode">${esc(t.kode)}</span></td>
      <td data-label="Masuk"><div class="cell-stack"><span>${fmtTgl(t.masuk)}</span><span class="muted">${fmtJam(t.masuk)}</span></div></td>
      <td data-label="Pelanggan"><div class="cell-stack"><b>${esc(t.nama)}</b><span class="muted">${esc(t.hp)}</span></div></td>
      <td data-label="Layanan"><div class="cell-stack"><span>${esc(t.layanan)}</span><span class="muted">${fmtQty(t.qty, t.satuan)}${t.catatan ? ' · ' + esc(t.catatan) : ''}</span></div></td>
      <td data-label="Total" class="num"><b>${rupiah(t.total)}</b></td>
      <td data-label="Status"><div class="cell-stack">${badgeStatus(t.status)}${STATUS_BERIKUT[t.status] ? `<button class="btn sm" data-act="next" data-id="${t.id}" type="button">${LABEL_BERIKUT[t.status]}</button>` : ''}</div></td>
      <td data-label="Bayar"><button class="badge ${t.lunas ? 'b-lunas' : 'b-belum'}" data-act="lunas" data-id="${t.id}" type="button" title="${t.lunas ? 'Klik untuk membatalkan lunas' : 'Klik untuk menandai lunas'}">${t.lunas ? 'Lunas ✓' : 'Belum · tandai lunas'}</button></td>
      <td data-label="Aksi"><div class="aksi">
        <button class="btn sm" data-act="nota" data-id="${t.id}" type="button">Nota</button>
        <button class="btn sm" data-act="wa" data-id="${t.id}" type="button">WA</button>
        <button class="btn sm red" data-act="hapus" data-id="${t.id}" type="button">Hapus</button>
      </div></td>
    </tr>`).join('')
    : `<tr class="kosong"><td colspan="8">${db.transaksi.length ? 'Tidak ada transaksi yang cocok.' : 'Belum ada transaksi. Buat dari menu Order baru.'}</td></tr>`;

  const total = list.reduce((a, t) => a + t.total, 0);
  $('#infoJumlah').textContent = `Menampilkan ${list.length} transaksi, total ${rupiah(total)}.`;
}

/* ---------- Rekap bulanan ---------- */
function dataRekap(bulan) {
  return db.transaksi.filter(t => kunciBulan(t.masuk) === bulan);
}

function renderRekap() {
  const inp = $('#bulanRekap');
  if (!inp.value) inp.value = kunciBulan(new Date());
  const bulan = inp.value;
  const data = dataRekap(bulan);

  const omzet = data.reduce((a, t) => a + t.total, 0);
  const lunas = data.filter(t => t.lunas).reduce((a, t) => a + t.total, 0);
  const [y, m] = bulan.split('-').map(Number);
  const bulanLalu = kunciBulan(new Date(y, m - 2, 1));
  const omzetLalu = dataRekap(bulanLalu).reduce((a, t) => a + t.total, 0);
  let banding = '';
  if (omzetLalu > 0) {
    const pct = Math.round((omzet - omzetLalu) / omzetLalu * 100);
    banding = `${pct >= 0 ? 'Naik' : 'Turun'} ${Math.abs(pct)}% dari ${namaBulan(bulanLalu)}`;
  }

  $('#statsRekap').innerHTML =
    kartuStat('Omzet', rupiah(omzet), banding, 'accent') +
    kartuStat('Jumlah order', data.length, ringkasQty(data)) +
    kartuStat('Sudah dibayar', rupiah(lunas)) +
    kartuStat('Belum dibayar', rupiah(omzet - lunas), '', omzet - lunas ? 'bad' : '') +
    kartuStat('Rata-rata per order', rupiah(data.length ? omzet / data.length : 0));

  // Grafik per hari
  const jumlahHari = new Date(y, m, 0).getDate();
  const hariIni = kunciHari(new Date());
  const perHari = Array.from({ length: jumlahHari }, (_, i) => {
    const k = `${bulan}-${pad(i + 1)}`;
    return { tgl: i + 1, k, total: data.filter(t => kunciHari(t.masuk) === k).reduce((a, t) => a + t.total, 0) };
  });
  const maks = Math.max(0, ...perHari.map(h => h.total));
  const puncak = perHari.find(h => h.total === maks && maks > 0);
  $('#chartBulan').innerHTML = perHari.map(h => {
    const cls = [h.k === hariIni && 'today', h.k > hariIni && 'future', h === puncak && 'top', h.tgl % 2 === 0 && 'genap'].filter(Boolean).join(' ');
    return `<div class="col ${cls}" title="${h.tgl} ${namaBulan(bulan)}: ${rupiah(h.total)}">
      <div class="col-bar" style="height:${maks ? (h.total / maks * 100).toFixed(1) : 0}%"></div><span>${h.tgl}</span></div>`;
  }).join('');
  const catatan = $('#chartBulan').nextElementSibling;
  const teksCatatan = puncak ? `Hari paling ramai: <b>${puncak.tgl} ${namaBulan(bulan)}</b> (${rupiah(puncak.total)}).` : 'Belum ada transaksi di bulan ini.';
  if (catatan && catatan.classList.contains('chart-note')) catatan.innerHTML = teksCatatan;
  else $('#chartBulan').insertAdjacentHTML('afterend', `<p class="chart-note muted">${teksCatatan}</p>`);

  // Per layanan
  const perLayanan = kelompok(data, t => t.layanan);
  $('#tbodyLayanan').innerHTML = perLayanan.length
    ? perLayanan.sort((a, b) => b.total - a.total).map(g => `
      <tr><td>${esc(g.kunci)}</td><td class="num">${g.items.length}</td><td class="num">${ringkasQty(g.items)}</td><td class="num"><b>${rupiah(g.total)}</b></td></tr>`).join('')
    : '<tr class="kosong"><td colspan="4">Belum ada data.</td></tr>';

  // Pelanggan paling sering
  const perPelanggan = kelompok(data, t => nomorWa(t.hp) || t.nama.toLowerCase());
  $('#tbodyPelanggan').innerHTML = perPelanggan.length
    ? perPelanggan.sort((a, b) => b.items.length - a.items.length || b.total - a.total).slice(0, 8).map((g, i) => `
      <tr><td>${i + 1}. ${esc(g.items[g.items.length - 1].nama)}</td><td class="num">${g.items.length}</td><td class="num">${rupiah(g.total)}</td></tr>`).join('')
    : '<tr class="kosong"><td colspan="3">Belum ada data.</td></tr>';
}

function kelompok(list, fnKunci) {
  const map = new Map();
  list.forEach(t => {
    const k = fnKunci(t);
    if (!map.has(k)) map.set(k, { kunci: k, items: [], total: 0 });
    const g = map.get(k);
    g.items.push(t);
    g.total += t.total;
  });
  return [...map.values()];
}

function teksRekap() {
  const bulan = $('#bulanRekap').value;
  const data = dataRekap(bulan);
  const omzet = data.reduce((a, t) => a + t.total, 0);
  const lunas = data.filter(t => t.lunas).reduce((a, t) => a + t.total, 0);
  const baris = [
    `Rekap ${db.usaha.nama}, ${namaBulan(bulan)}`,
    '',
    `Omzet: ${rupiah(omzet)}`,
    `Jumlah order: ${data.length} (${ringkasQty(data)})`,
    `Sudah dibayar: ${rupiah(lunas)}`,
    `Belum dibayar: ${rupiah(omzet - lunas)}`,
    '',
    'Per layanan:',
    ...kelompok(data, t => t.layanan).sort((a, b) => b.total - a.total)
      .map(g => `- ${g.kunci}: ${g.items.length} order, ${ringkasQty(g.items)}, ${rupiah(g.total)}`),
  ];
  return baris.join('\n');
}

async function salinTeks(teks) {
  try {
    await navigator.clipboard.writeText(teks);
    return true;
  } catch (e) {
    // cadangan untuk browser yang menolak clipboard (mis. dibuka dari file://)
    const ta = document.createElement('textarea');
    ta.value = teks;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

/* ---------- Pengaturan ---------- */
function renderPengaturan() {
  $('#sNama').value = db.usaha.nama;
  $('#sAlamat').value = db.usaha.alamat;
  $('#sHp').value = db.usaha.hp;
  $('#tbodyHarga').innerHTML = db.layanan.map(l => `
    <tr>
      <td>${esc(l.nama)}</td>
      <td><label class="inp-group"><span>Rp</span><input type="number" min="0" step="500" value="${l.harga}" data-harga="${l.id}" aria-label="Harga ${esc(l.nama)}"><span>/${l.satuan}</span></label></td>
      <td><label class="inp-group"><input type="number" min="1" step="1" value="${l.jam}" data-jam="${l.id}" aria-label="Estimasi ${esc(l.nama)}"><span>jam</span></label></td>
    </tr>`).join('');
}

/* ---------- Render semua ---------- */
function renderAll() {
  renderHeader();
  renderBeranda();
  renderPilihanLayanan();
  renderPelangganList();
  renderPreview();
  renderTransaksi();
  renderRekap();
  renderPengaturan();
}

/* ---------- Event ---------- */
function pasangEvent() {
  window.addEventListener('hashchange', route);

  // Tombol aksi di mana saja (beranda, tabel transaksi)
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const t = cariTrx(b.dataset.id);
    if (!t) return;
    ({ next: majukanStatus, lunas: ubahLunas, nota: x => bukaNota(x.id), wa: kirimWa, hapus: hapusTrx })[b.dataset.act]?.(t);
  });

  // Form order
  const form = $('#formOrder');
  form.addEventListener('submit', simpanOrder);
  form.addEventListener('input', renderPreview);
  $('#fLayanan').addEventListener('change', () => { aturSatuan(); renderPreview(); });
  $('#fNama').addEventListener('input', e => {
    const p = petaPelanggan.get(e.target.value.trim().toLowerCase());
    const hp = $('#fHp');
    if (p && (!hp.value || hp.dataset.auto)) { hp.value = p.hp; hp.dataset.auto = '1'; renderPreview(); }
  });
  $('#fHp').addEventListener('input', e => { delete e.target.dataset.auto; });

  // Transaksi
  $('#cari').addEventListener('input', renderTransaksi);
  $('#filterStatus').addEventListener('change', renderTransaksi);

  // Rekap
  $('#bulanRekap').addEventListener('change', renderRekap);
  $('#btnSalinRekap').addEventListener('click', async () => {
    toast(await salinTeks(teksRekap()) ? 'Rekap disalin. Tinggal tempel di WA atau catatan.' : 'Gagal menyalin rekap.');
  });

  // Pengaturan
  $('#formUsaha').addEventListener('submit', e => {
    e.preventDefault();
    db.usaha = { nama: $('#sNama').value.trim() || USAHA_AWAL.nama, alamat: $('#sAlamat').value.trim(), hp: $('#sHp').value.trim() };
    simpan();
    renderAll();
    toast('Data usaha disimpan.');
  });
  $('#tbodyHarga').addEventListener('change', e => {
    const el = e.target;
    const l = cariLayanan(el.dataset.harga || el.dataset.jam);
    if (!l) return;
    const n = Math.round(Number(el.value));
    if (el.dataset.harga) { if (n < 0 || !Number.isFinite(n)) return (el.value = l.harga); l.harga = n; }
    else { if (n < 1 || !Number.isFinite(n)) return (el.value = l.jam); l.jam = n; }
    simpan();
    renderPilihanLayanan();
    renderPreview();
    toast(`${l.nama}: ${rupiah(l.harga)}/${l.satuan}, ${l.jam} jam.`);
  });
  $('#btnReset').addEventListener('click', () => {
    if (!confirm('Ganti semua data dengan data contoh? Transaksi yang ada sekarang akan hilang.')) return;
    db = dataContoh();
    simpan();
    renderAll();
    toast('Data contoh sudah diisi ulang.');
  });
  $('#btnKosong').addEventListener('click', () => {
    if (!confirm('Hapus SEMUA transaksi? Data usaha dan daftar harga tetap disimpan.\nData yang dihapus tidak bisa dikembalikan.')) return;
    db.transaksi = [];
    simpan();
    renderAll();
    toast('Semua transaksi dikosongkan.');
  });

  // Dialog nota
  const dlg = $('#dlgNota');
  $('#btnTutup').addEventListener('click', () => dlg.close());
  $('#btnCetak').addEventListener('click', () => window.print());
  $('#btnWaNota').addEventListener('click', () => { const t = cariTrx(notaAktif); if (t) kirimWa(t); });
  dlg.addEventListener('click', e => {
    // klik di luar kotak dialog = tutup
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close();
  });
  dlg.addEventListener('close', () => { notaAktif = null; });
}

/* ---------- Mulai ---------- */
pasangEvent();
renderAll();
route();
