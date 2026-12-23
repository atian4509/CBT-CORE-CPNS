/** CBT CORE — Frontend SPA. URL tidak pernah berubah; token sesi hanya di memori JS. */
const S = { tok: null, u: null, page: 'overview', cache: {}, ses: null, soal: [], jw: {}, i: 0, sisa: 0, q: {}, ch: {}, tm: null, sv: null, rf: null, busy: 0 };
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = id => document.querySelectorAll('.view').forEach(v => v.hidden = v.id !== id);
function toast(m, t) { const e = $('toast'); e.textContent = m; e.className = 'toast-x show ' + (t || ''); clearTimeout(e._t); e._t = setTimeout(() => e.className = 'toast-x', 3500); }
function dlg(t, b, fn) { $('dT').textContent = t; $('dB').textContent = b; $('dlg').hidden = false; $('dOk').onclick = () => { dlgClose(); fn(); }; }
function dlgClose() { $('dlg').hidden = true; }
function theme() { const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = n; try { localStorage.setItem('cbt_theme', n); } catch (e) {} Object.values(S.ch).forEach(c => c.update()); }

/** Pemanggil backend: loading bar, error handler, auto-logout jika sesi berakhir */
function api(fn, args, ok, quiet, fail) {
  if (!quiet) { S.busy++; $('bar').classList.add('on'); }
  const done = () => { if (!quiet && --S.busy <= 0) $('bar').classList.remove('on'); };
  const err = m => { if (/Sesi berakhir/.test(m)) { toast(m, 'err'); return logout(true); } fail ? fail(m) : (toast(m || 'Gagal', 'err'), unlock()); };
  if (!GAS_URL || GAS_URL.indexOf('ISI_') === 0) { done(); return err('GAS_URL belum diisi di js/config.js'); }
  fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: fn, args: args }) })
    .then(r => r.json())
    .then(r => { done(); r && r.success ? ok && ok(r.data, r.message) : err(r && r.message); },
          e => { done(); err('Gagal terhubung ke server: ' + e.message); });
}

function unlock() { document.querySelectorAll('#gI button:disabled').forEach(b => { b.disabled = false; b.textContent = 'Mulai Kerjakan Ujian'; }); }

// ── Login / Logout ──
let tipe = 'siswa';
function setTipe(t) { tipe = t; document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); $('lu').textContent = t === 'siswa' ? 'Email / Nomor Peserta' : 'ID Staf / Username'; tampilDaftar(); }
// ── Daftar peserta (nama, instansi, email, password + kode verifikasi email) ──
const DF = { terbuka: false, instansi: [], email: '' };
function tampilDaftar() { $('ldf').hidden = !(DF.terbuka && tipe === 'siswa'); }
function muatDaftar() { api('infoDaftar', [], d => { DF.terbuka = d.terbuka; DF.instansi = d.instansi || []; tampilDaftar(); }, true, () => {}); }
function bukaDaftar(e) {
  e.preventDefault(); $('dl_inst').innerHTML = DF.instansi.map(k => `<option value="${esc(k)}">`).join('');
  $('dfForm').hidden = false; $('dvForm').hidden = true; view('v-daftar');
}
function daftarKirimUI(e) {
  e.preventDefault(); const b = $('dfb'); b.disabled = true; DF.email = $('d_email').value.trim().toLowerCase();
  api('daftarKirim', [{ nama: $('d_nama').value, instansi: $('d_inst').value, email: DF.email, password: $('d_pw').value }], (d, m) => {
    b.disabled = false; $('dvInfo').textContent = m; $('d_kode').value = ''; $('dfForm').hidden = true; $('dvForm').hidden = false; $('d_kode').focus();
  }, false, m => { b.disabled = false; toast(m, 'err'); });
}
function daftarVerifUI(e) {
  e.preventDefault(); const b = $('dvb'); b.disabled = true;
  api('daftarVerifikasi', [DF.email, $('d_kode').value], (d, m) => {
    b.disabled = false; ['d_nama', 'd_inst', 'd_email', 'd_pw', 'd_kode'].forEach(i => $(i).value = ''); setTipe('siswa'); $('un').value = DF.email; $('pw').value = ''; view('v-login'); $('pw').focus();
    dlg('Pendaftaran berhasil', 'Nomor peserta Anda: ' + d.nisn + '. Catat nomor ini. Masuk menggunakan email atau nomor peserta beserta kata sandi Anda.', () => {});
  }, false, m => { b.disabled = false; toast(m, 'err'); });
}
function daftarUlang() { $('dvForm').hidden = true; $('dfForm').hidden = false; }
function doLoginUI(e) {
  e.preventDefault(); const b = $('lb'); b.disabled = true;
  api('doLogin', [$('un').value, $('pw').value, tipe], d => {
    b.disabled = false; $('pw').value = ''; S.tok = d.token; S.u = d.user;
    d.user.peran === 'Siswa' ? openGate() : openStaff();
  }, false, m => { b.disabled = false; toast(m, 'err'); });
}
function logout(silent) {
  guardOff(); $('lck').hidden = true; $('wrn').hidden = true;
  if (S.tok && !silent) api('doLogout', [S.tok], null, true);
  [S.tm, S.sv, S.rf].forEach(clearInterval); Object.values(S.ch).forEach(c => c.destroy());
  Object.assign(S, { tok: null, u: null, cache: {}, ch: {}, q: {}, jw: {}, soal: [] }); view('v-login');
}

// ── Peserta: token → ujian ──
function openGate() { $('gN').textContent = S.u.nama; $('gK').textContent = 'No. Peserta ' + S.u.id + ' · ' + S.u.kelas; $('gI').innerHTML = ''; $('tk').value = ''; view('v-gate'); }
function cekTokenUI() {
  api('cekToken', [S.tok, $('tk').value], d => {
    S.ses = d;
    $('gI').innerHTML = `<div class="gl in"><b>${esc(d.mapel)}</b><div class="mut small">${d.durasi} menit · ${d.jumlah} soal</div><div class="mut small">TWK ${d.komposisi.TWK} · TIU ${d.komposisi.TIU} · TKP ${d.komposisi.TKP}</div>${d.mulai || d.selesai ? `<div class=\"mut small\">Jadwal: ${fmtJ(d.mulai)} – ${fmtJ(d.selesai)} WIB</div>` : ''}
      <button class="btn-p w-100 mt-3" onclick="mulai()">Mulai Kerjakan Ujian <i class="bi bi-arrow-right"></i></button></div>`;
  });
}
const lsKey = () => 'cbt_' + S.ses.idSesi + '_' + S.u.id;
function mulai() {
  reqFs(); // harus di dalam klik pengguna agar layar penuh diizinkan browser
  const mb = document.querySelector('#gI button'); if (mb) { mb.disabled = true; mb.textContent = 'Menyiapkan soal…'; }
  api('mulaiUjian', [S.tok, S.ses.idSesi], d => {
    if (d.terkunci) return showLock(); $('lck').hidden = true;
    if (d.selesai) return hasil(d.hasil);
    Object.assign(S, { soal: d.soal, jw: d.jawaban || {}, sisa: d.sisa, i: 0, q: {} });
    try { const l = JSON.parse(localStorage.getItem(lsKey()) || 'null'); if (l) Object.keys(l.q || {}).forEach(id => { S.jw[id] = l.jw[id]; S.q[id] = l.q[id]; }); } catch (e) {}
    $('eM').textContent = S.ses.mapel; $('eS').textContent = S.u.nama + ' · No. Peserta ' + S.u.id;
    view('v-exam'); drawQ(); startTimer(); flush(); guardOn();
  });
}
const KN = { TWK: 'Tes Wawasan Kebangsaan', TIU: 'Tes Intelegensia Umum', TKP: 'Tes Karakteristik Pribadi' };
function drawQ() {
  const q = S.soal[S.i]; if (!q) return; const a = S.jw[q.id] || {};
  $('qNo').textContent = `Soal ${S.i + 1} dari ${S.soal.length}`; $('qB').textContent = q.kat + ' · ' + KN[q.kat];
  $('qTx').textContent = q.teks; $('qImg').hidden = !q.img; if (q.img) $('qImg').src = q.img;
  $('qOp').innerHTML = q.opsi.map((o, k) => `<button class="opt ${a.j === o.k ? 'sel' : ''}" onclick="pilih('${o.k}')"><span class="ltr">${'ABCDE'[k]}</span><span>${esc(o.t)}</span></button>`).join('');
  $('qR').checked = !!a.r; drawGrid();
}
function drawGrid() {
  let t = 0, r = 0, h = '', last = '';
  S.soal.forEach((q, k) => {
    const a = S.jw[q.id] || {}; if (a.j) t++; if (a.r) r++;
    if (q.kat !== last) { last = q.kat; h += `<div class="gh">${q.kat} · ${S.soal.filter(x => x.kat === q.kat).length} soal</div>`; }
    h += `<button class="gb ${a.r ? 'rg' : a.j ? 'tj' : ''} ${k === S.i ? 'cur' : ''}" onclick="jump(${k})">${k + 1}</button>`;
  });
  $('qGrid').innerHTML = h; $('qSt').textContent = `${t} terjawab · ${r} ragu-ragu · ${S.soal.length - t} kosong`;
}
/** Optimistic UI: UI + localStorage instan, sinkron ke server di latar belakang (batch) */
function queue(id) {
  const a = S.jw[id]; S.q[id] = { id: id, j: a.j || '', r: a.r ? 1 : 0 };
  try { localStorage.setItem(lsKey(), JSON.stringify({ jw: S.jw, q: S.q })); } catch (e) {}
  $('eSv').textContent = 'Menyimpan…'; if (Object.keys(S.q).length >= 5) flush();
}
function pilih(k) { const q = S.soal[S.i], c = S.jw[q.id] || {}; S.jw[q.id] = { j: c.j === k ? '' : k, r: c.r }; queue(q.id); drawQ(); }
function ragu() { const q = S.soal[S.i], c = S.jw[q.id] || {}; S.jw[q.id] = { j: c.j || '', r: $('qR').checked }; queue(q.id); drawGrid(); }
function jump(k) { S.i = k; drawQ(); flush(); }
function nav(d) { jump(Math.min(S.soal.length - 1, Math.max(0, S.i + d))); }
function flush(cb) {
  const b = Object.values(S.q); if (!b.length) return cb && cb();
  api('simpan', [S.tok, S.ses.idSesi, b], () => {
    b.forEach(x => { const c = S.q[x.id]; if (c && c.j === x.j && c.r === x.r) delete S.q[x.id]; });
    try { localStorage.setItem(lsKey(), JSON.stringify({ jw: S.jw, q: S.q })); } catch (e) {}
    $('eSv').textContent = 'Tersimpan ' + new Date().toLocaleTimeString('id-ID'); cb && cb();
  }, true, m => { $('eSv').textContent = 'Offline — jawaban aman di perangkat'; if (/terkunci/i.test(m)) return showLock(); if (/habis/i.test(m)) return submit(true); cb && cb(); });
}
const fmt = s => { s = Math.max(0, s); return [Math.floor(s / 3600), Math.floor(s % 3600 / 60), s % 60].map(x => String(x).padStart(2, '0')).join(':'); };
function startTimer() {
  [S.tm, S.sv].forEach(clearInterval); $('eT').textContent = fmt(S.sisa);
  S.tm = setInterval(() => { S.sisa--; $('eT').textContent = fmt(S.sisa); $('eT').parentElement.classList.toggle('warn', S.sisa < 300); if (S.sisa <= 0) submit(true); }, 1000);
  S.sv = setInterval(() => flush(), 8000);
}
function confirmFinish() { dlg('Selesaikan ujian?', 'Jawaban akan dikunci dan dinilai. Anda tidak dapat kembali ke ruang ujian.', () => submit(false)); }
function submit(auto) {
  [S.tm, S.sv].forEach(clearInterval); if (auto) toast('Waktu habis, ujian diserahkan otomatis.', 'err');
  flush(() => api('selesai', [S.tok, S.ses.idSesi], d => { try { localStorage.removeItem(lsKey()); } catch (e) {} hasil(d); },
    false, m => { toast(m, 'err'); setTimeout(() => submit(auto), 5000); }));
}
function hasil(d) {
  guardOff(); $('lck').hidden = true;
  const g = d.pg || {}, ok = (v, p) => Number(v) >= Number(p);
  const rows = [['TWK', d.twk, d.maks.TWK, g.TWK], ['TIU', d.tiu, d.maks.TIU, g.TIU], ['TKP', d.tkp, d.maks.TKP, g.TKP]];
  $('rN').textContent = d.nilai; $('rV').textContent = d.lolos ? 'MEMENUHI PASSING GRADE' : 'BELUM MEMENUHI PASSING GRADE'; $('rV').className = 'pill ' + (d.lolos ? 'ok' : 'er');
  $('rDet').innerHTML = rows.map(x => `<tr><td><b>${x[0]}</b></td><td>${x[1]} / ${x[2]}</td><td>${x[3]}</td><td>${bd(ok(x[1], x[3]) ? 'Memenuhi' : 'Tidak Memenuhi')}</td></tr>`).join('') +
    (g.total ? `<tr><td><b>Total</b></td><td>${d.nilai}</td><td>${g.total}</td><td>${bd(ok(d.nilai, g.total) ? 'Memenuhi' : 'Tidak Memenuhi')}</td></tr>` : '');
  view('v-result');
}

// ── Admin / Operator ──
const NAV = [['overview', 'Overview', 'bi-house-door', 'DASHBOARD UJIAN SKD'], ['siswa', 'Peserta & Akun', 'bi-people', 'MANAJEMEN PESERTA'], ['guru', 'Akun Operator', 'bi-person-badge', 'MANAJEMEN AKUN OPERATOR'], ['sesi', 'Sesi & Token', 'bi-calendar-check', 'SESI UJIAN & TOKEN AKSES'],
  ['soal', 'Bank Soal', 'bi-book', 'BANK SOAL TWK · TIU · TKP'], ['monitoring', 'Monitoring Ujian', 'bi-bar-chart', 'MONITORING UJIAN REAL-TIME'], ['pelanggaran', 'Pelanggaran', 'bi-shield-exclamation', 'LOG PELANGGARAN & KUNCI UJIAN'], ['rekap', 'Rekap Skor', 'bi-file-earmark-bar-graph', 'REKAP SKOR & HASIL SKD'], ['pengaturan', 'Pengaturan', 'bi-gear', 'PENGATURAN SISTEM']];
const LBL = { NISN: 'No. Peserta', Kelas: 'Instansi', Mapel: 'Paket', NilaiTWK: 'TWK', NilaiTIU: 'TIU', NilaiTKP: 'TKP', Nilai: 'Total Skor', JumlahBenar: 'Benar (TWK+TIU)', WaktuMulai: 'Mulai', WaktuSelesai: 'Selesai', ID_Sesi: 'ID Sesi', ID_Soal: 'ID Soal' };
function openStaff() {
  const items = NAV.filter(n => !(['siswa', 'guru', 'pengaturan'].includes(n[0]) && S.u.peran !== 'Admin'));
  $('nav').innerHTML = items.map(n => `<a data-p="${n[0]}" onclick="go('${n[0]}')"><i class="bi ${n[2]}"></i>${n[1]}</a>`).join('');
  view('v-staff'); go('overview'); clearInterval(S.rf);
  items.slice(1).forEach((n, k) => setTimeout(() => load(n[0], true), 800 * (k + 1))); // prefetch: pindah menu terasa instan
  S.rf = setInterval(() => { if (['overview', 'monitoring', 'pelanggaran'].includes(S.page)) load(S.page, true); }, 15000);
}
function go(p) {
  S.page = p; $('side').classList.remove('open');
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.p === p));
  const n = NAV.find(x => x[0] === p); $('pT').textContent = n[3]; $('pS').textContent = S.u.nama + ' · ' + S.u.peran;
  if (S.cache[p]) render(p, S.cache[p]); else $('pg').innerHTML = '<div class="sk"></div>'; // tampil instan dari cache
  load(p, !!S.cache[p]);
}
function load(p, quiet) {
  api(p === 'overview' ? 'dashboard' : p === 'pengaturan' ? 'getPengaturan' : 'tabel', ['overview', 'pengaturan'].includes(p) ? [S.tok] : [S.tok, p === 'monitoring' ? 'rekap' : p],
    d => { S.cache[p] = d; if (S.page === p) render(p, d); }, quiet);
}
function render(p, d) { p === 'overview' ? overview(d) : p === 'pengaturan' ? pengaturan(d) : table(p, d); }
function overview(d) {
  const pc = v => d.total ? Math.round(v / d.total * 100) + '%' : '0%', g = d.pg;
  const K = [['Total Peserta', d.total, 'c-blue', 'bi-people'], ['Selesai', d.selesai, 'c-green', 'bi-check-circle'], ['Memenuhi PG', d.lulus, 'c-cyan', 'bi-award'], ['Tidak Memenuhi PG', d.tidakLulus, 'c-orange', 'bi-exclamation-triangle'], ['Mengerjakan', d.mengerjakan, 'c-purple', 'bi-clock']];
  $('pg').innerHTML = `<div class="mut small mb-2">Passing grade: TWK ${g.TWK} · TIU ${g.TIU} · TKP ${g.TKP}${g.total ? ' · Total ' + g.total : ''}</div><div class="row g-3 mb-3">${K.map(k => `<div class="col-6 col-xl"><div class="kpi ${k[2]}"><small><i class="bi ${k[3]}"></i> ${k[0]}</small><b>${k[1]}</b><span class="mut small">${pc(k[1])} dari total</span></div></div>`).join('')}</div>
  <div class="row g-3 mb-3"><div class="col-md-4"><div class="gl cd"><h6>Distribusi Status Peserta</h6><div class="cv"><canvas id="c1" role="img" aria-label="Distribusi status peserta"></canvas></div></div></div>
  <div class="col-md-4"><div class="gl cd"><h6>Rata-rata Skor per Subtes vs Passing Grade</h6><div class="cv"><canvas id="c2" role="img" aria-label="Rata-rata skor per subtes"></canvas></div></div></div>
  <div class="col-md-4"><div class="gl cd"><h6>Pengerjaan Berdasarkan Hari</h6><div class="cv"><canvas id="c3" role="img" aria-label="Pengerjaan per hari"></canvas></div></div></div></div>
  <div class="gl cd"><h6>Aktivitas Ujian Terbaru</h6><div class="tw"><table><tr><th>No. Peserta</th><th>Nama</th><th>Instansi</th><th>Status</th><th>Total Skor</th></tr>
  ${d.recent.map(r => `<tr><td>${esc(r.nisn)}</td><td>${esc(r.nama)}</td><td>${esc(r.instansi)}</td><td>${bd(r.status)}</td><td>${esc(r.nilai)}</td></tr>`).join('') || '<tr><td colspan="5" class="mut">Belum ada aktivitas.</td></tr>'}</table></div></div>`;
  const tx = '#9aa3c7', op = { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: tx } } } };
  Object.values(S.ch).forEach(c => c.destroy());
  S.ch.a = new Chart($('c1'), { type: 'doughnut', data: { labels: ['Memenuhi PG', 'Tidak Memenuhi', 'Mengerjakan', 'Belum Mulai'], datasets: [{ data: [d.lulus, d.tidakLulus, d.mengerjakan, d.belum], backgroundColor: ['#34d399', '#fb7185', '#fbbf24', '#a855f7'], borderWidth: 0 }] }, options: { ...op, cutout: '68%', plugins: { legend: { position: 'bottom', labels: { color: tx } } } } });
  S.ch.b = new Chart($('c2'), { type: 'bar', data: { labels: ['TWK', 'TIU', 'TKP'], datasets: [{ label: 'Rata-rata', data: [d.rata.TWK, d.rata.TIU, d.rata.TKP], backgroundColor: '#7c6cff', borderRadius: 6 }, { label: 'Passing grade', data: [g.TWK, g.TIU, g.TKP], backgroundColor: '#fbbf24', borderRadius: 6 }] }, options: { ...op, scales: { x: { ticks: { color: tx } }, y: { beginAtZero: true, ticks: { color: tx } } } } });
  S.ch.c = new Chart($('c3'), { type: 'bar', data: { labels: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'], datasets: [{ data: d.hari, backgroundColor: '#7c6cff', borderRadius: 6 }] }, options: { ...op, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: tx } }, y: { beginAtZero: true, ticks: { color: tx, precision: 0 } } } } });
}
const bd = s => `<span class="bd s-${String(s).split(' ')[0]}">${esc(s)}</span>`;
const TB = {
  siswa: [['bi-download', 'Template', "tpl('siswa')"], ['bi-upload', 'Import Excel/CSV', "pick('siswa')"]],
  soal: [['bi-download', 'Template', "tpl('soal')"], ['bi-upload', 'Import Excel/CSV', "pick('soal')"]],
  rekap: [['bi-file-earmark-excel', 'Export Excel', 'exportRekap()']],
  guru: [['bi-person-plus', 'Tambah Operator', 'formGuru()']]
};
function table(p, d) {
  const act = !!ACT[p]; let rows = p === 'pelanggaran' ? d.rows.slice().reverse() : d.rows;
  if (p === 'monitoring') { // hanya peserta yang sedang mengerjakan, dengan kolom yang relevan
    rows = rows.filter(r => r[d.cols.indexOf('Status')] === 'Mengerjakan');
    const pick = ['ID_Sesi', 'NISN', 'Nama', 'Status', 'WaktuMulai'].map(c => d.cols.indexOf(c)).filter(i => i > -1);
    rows = rows.map(r => pick.map(i => r[i])); d = Object.assign({}, d, { cols: pick.map(i => d.cols[i]) });
  }
  S.rows = rows; S.cols = d.cols;
  $('pg').innerHTML = `<div class="gl cd"><div class="d-flex gap-2 mb-3 flex-wrap align-items-center"><input id="sq" placeholder="Cari data…" aria-label="Cari" oninput="srch('${p}')" style="max-width:300px"><span class="mut small" id="cnt"></span>
  <span class="ms-auto d-flex gap-2 flex-wrap">${(TB[p] || []).filter(b => !b[3] || S.u.peran === 'Admin').map(b => `<button class="btn-g act" onclick="${b[2]}"><i class="bi ${b[0]}"></i> ${b[1]}</button>`).join('')}</span></div>
  <div class="tw"><table><thead><tr>${d.cols.map(c => `<th>${esc(LBL[c] || c)}</th>`).join('')}${act ? '<th class="ak">Aksi</th>' : ''}</tr></thead><tbody id="tb"></tbody></table></div></div>`;
  tbody(p);
}
let _st; const srch = p => { clearTimeout(_st); _st = setTimeout(() => tbody(p), 250); }; // debounce pencarian
const fmtJ = s => { const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2})$/.exec(String(s || '')); return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}` : '—'; }; // yyyy-MM-dd HH:mm → dd/MM/yyyy HH:mm
const ACT = { siswa: [['del', 'Hapus', 1]], guru: [['edit', 'Edit'], ['del', 'Hapus', 1]], sesi: [['edit', 'Edit'], ['tog', ''], ['acak', 'Acak Token'], ['del', 'Hapus', 1]], soal: [['del', 'Hapus', 1]], pelanggaran: [['kunci', 'Buka Kunci'], ['del', 'Hapus', 1]], monitoring: [['reset', 'Reset']], rekap: [['reset', 'Reset'], ['hrek', 'Hapus', 1]] };
function tbody(p) { // render maks. 200 baris; tombol aksi memakai indeks baris (tanpa escape string di onclick)
  const q = ($('sq') ? $('sq').value : '').toLowerCase(), si = S.cols.indexOf('Status'), pi = S.cols.indexOf('Peran'), adm = S.u.peran === 'Admin';
  S.fr = S.rows.filter(r => !q || r.join(' ').toLowerCase().includes(q));
  $('cnt').textContent = S.fr.length > 200 ? `Menampilkan 200 dari ${S.fr.length} data — gunakan pencarian` : S.fr.length + ' data';
  const btn = (r, i, a) => `<button class="btn-g act ${a[2] ? 'dg' : ''}" onclick="rowAct('${a[0]}',${i})">${a[0] === 'tog' ? (r[si] === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan') : a[1]}</button>`;
  $('tb').innerHTML = S.fr.slice(0, 200).map((r, i) => `<tr>${r.map((c, x) => `<td>${x === si ? bd(c) : p === 'sesi' && (S.cols[x] === 'Mulai' || S.cols[x] === 'Selesai') ? esc(fmtJ(c)) : esc(String(c).length > 70 ? String(c).slice(0, 70) + '…' : c)}</td>`).join('')}${
    ACT[p] ? `<td class="nw">${ACT[p].filter(a => (adm || ['kunci', 'acak', 'buka', 'reset', 'hrek'].includes(a[0])) && !(p === 'guru' && r[pi] !== 'Guru')).map(a => btn(r, i, a)).join(' ')}</td>` : ''}</tr>`).join('') || `<tr><td colspan="${S.cols.length + 1}" class="mut">Tidak ada data.</td></tr>`;
}
// ── Excel: template, import, export (SheetJS, di browser) ──
const xl = () => typeof XLSX !== 'undefined' || (toast('Pustaka Excel belum termuat, coba lagi sebentar.', 'err'), false);
function xlsDown(f, h, rows) { if (!xl()) return; const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([h].concat(rows)), 'Data'); XLSX.writeFile(wb, f); }
const TPL = {
  siswa: ['template-peserta.xlsx', ['No_Peserta', 'Nama', 'Instansi', 'Email', 'Password'], [['', 'Contoh Peserta', 'Kementerian Contoh', 'peserta1@contoh.id', ''], ['', 'Peserta Kedua', 'Pemda Contoh', '', 'rahasia1']]],
  soal: ['template-bank-soal.xlsx', ['ID_Soal', 'Paket', 'Kategori', 'Pertanyaan', 'A', 'B', 'C', 'D', 'E', 'Kunci', 'PoinA', 'PoinB', 'PoinC', 'PoinD', 'PoinE', 'Bobot', 'URL_Gambar'], [
    ['', 'SKD Demo', 'TWK', 'Sila ke-3 Pancasila adalah ...', 'Ketuhanan', 'Kemanusiaan', 'Persatuan Indonesia', 'Kerakyatan', 'Keadilan sosial', 'C', '', '', '', '', '', 5, ''],
    ['', 'SKD Demo', 'TIU', '2, 4, 8, 16, ...', '24', '30', '32', '36', '64', 'C', '', '', '', '', '', 5, ''],
    ['', 'SKD Demo', 'TKP', 'Rekan kesulitan menyelesaikan tugas. Sikap Anda ...', 'Menawarkan bantuan', 'Menyarankan minta bantuan atasan', 'Membiarkan', 'Mengkritik', 'Menghindar', '', 5, 4, 3, 2, 1, '', '']]]
};
function tpl(k) { xlsDown(TPL[k][0], TPL[k][1], TPL[k][2]); }
function pick(k) { S.imp = k; $('fi').value = ''; $('fi').click(); }
function fileChosen(inp) {
  const f = inp.files[0]; if (!f || !xl()) return; const k = S.imp, rd = new FileReader();
  rd.onload = () => {
    let rows; try { const wb = XLSX.read(rd.result, { type: 'array' }); rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false }); } catch (e) { return toast('File tidak bisa dibaca.', 'err'); }
    if (!rows.length) return toast('File kosong atau tanpa baris data.', 'err');
    dlg('Import ' + rows.length + ' baris?', f.name + ' akan ditambahkan ke ' + (k === 'siswa' ? 'daftar peserta' : 'bank soal') + '. Data yang sudah ada dilewati.', () =>
      api(k === 'siswa' ? 'importSiswa' : 'importSoal', [S.tok, rows], (d, m) => {
        toast(m + (d.dilewati ? ' ' + d.dilewati + ' dilewati.' : '') + (d.galat.length ? ' ' + d.galat[0] : ''), d.galat.length ? 'err' : 'ok');
        if (d.kredensial && d.kredensial.length) xlsDown('kredensial-peserta-baru.xlsx', ['No_Peserta', 'Nama', 'Instansi', 'Email', 'PIN'], d.kredensial.map(c => [c.NISN, c.Nama, c.Kelas, c.Email, c.PIN]));
        delete S.cache[S.page]; load(S.page);
      }));
  };
  rd.readAsArrayBuffer(f);
}
function exportRekap() { if (!S.fr || !S.fr.length) return toast('Tidak ada data untuk diekspor.', 'err'); xlsDown('rekap-skor-' + new Date().toISOString().slice(0, 10) + '.xlsx', S.cols.map(c => LBL[c] || c), S.fr); }
// ── Form akun operator ──
function frm(title, fields, fn, vals) { // field: [key, label, type | 'select:A|B', opsional, readonly]
  vals = vals || {}; $('fT').textContent = title;
  $('fB').innerHTML = fields.map(f => { const id = 'f_' + f[0], v = vals[f[0]] == null ? '' : vals[f[0]];
    return `<label for="${id}" class="small mut mt-2">${f[1]}</label>` + (f[2] === 'textarea' ? `<textarea id="${id}" rows="3" autocomplete="off">${esc(v)}</textarea>` : f[2].startsWith('select:') ? `<select id="${id}">${f[2].slice(7).split('|').map(o => `<option${o === v ? ' selected' : ''}>${o}</option>`).join('')}</select>` : `<input id="${id}" type="${f[2]}" value="${esc(v)}"${f[4] ? ' readonly' : ''} autocomplete="off">`); }).join('');
  $('frm').hidden = false;
  $('fOk').onclick = () => {
    const d = {}; fields.forEach(f => d[f[0]] = $('f_' + f[0]).value.trim());
    const bad = fields.find(f => !f[3] && !d[f[0]]); if (bad) return toast('Kolom "' + bad[1] + '" wajib diisi.', 'err');
    if (fields.some(f => f[2] === 'password' && d[f[0]] && d[f[0]].length < 6)) return toast('Kata sandi minimal 6 karakter.', 'err');
    $('frm').hidden = true; fn(d);
  };
}
const reload = p => { delete S.cache[p]; load(p); };
function formGuru(r) {
  const e = !!r;
  frm(e ? 'Edit Akun Operator' : 'Tambah Akun Operator', [['id', 'ID Operator / NIP', 'text', 0, e], ['nama', 'Nama Lengkap & Gelar', 'text'], ['mapel', 'Paket Soal yang dikelola (sama persis dengan Bank Soal)', 'text'], ['username', 'Username (kosong = ID)', 'text', 1], ['password', e ? 'Kata Sandi baru (kosongkan jika tidak diubah)' : 'Kata Sandi (min. 6 karakter)', 'password', e]],
    d => api(e ? 'editGuru' : 'tambahGuru', [S.tok, d], (x, m) => { toast(m, 'ok'); reload('guru'); }), e ? { id: r[0], nama: r[1], mapel: r[3], username: r[4] } : {});
}
function formSiswa() {
  frm('Tambah Peserta', [['nama', 'Nama Lengkap', 'text'], ['instansi', 'Instansi', 'text'], ['email', 'Email (opsional)', 'email', 1], ['password', 'Kata sandi / PIN (kosong = PIN acak 6 digit)', 'text', 1]],
    d => api('tambahSiswa', [S.tok, d], (x, m) => { reload('siswa'); x.pin ? dlg('Akun peserta dibuat', 'No. Peserta ' + x.nisn + ' — PIN: ' + x.pin + '. Catat sekarang, PIN tidak ditampilkan lagi.', () => {}) : toast(m, 'ok'); }));
}
function formSesi(r) {
  const e = !!r, yn = x => x === true || String(x).toUpperCase() === 'TRUE' ? 'Ya' : 'Tidak';
  frm(e ? 'Edit Sesi Ujian' : 'Tambah Sesi Ujian', [['id', 'ID Sesi (mis. SESI-02-FSK)', 'text', 0, e], ['mapel', 'Paket Soal (sama persis dengan Bank Soal)', 'text'], ['kelas', 'Instansi yang diizinkan (pisahkan koma; kosong = semua peserta)', 'text', 1], ['token', 'Token (kosong = acak)', 'text', 1], ['durasi', 'Durasi (menit)', 'number'], ['mulai', 'Mulai (WIB; kosong = langsung bisa)', 'datetime-local', 1], ['selesai', 'Selesai (WIB; peserta baru tidak bisa mulai setelah ini; kosong = tanpa batas)', 'datetime-local', 1], ['status', 'Status', 'select:Aktif|Ditutup'], ['acakSoal', 'Acak urutan soal', 'select:Ya|Tidak'], ['acakOpsi', 'Acak pilihan jawaban', 'select:Ya|Tidak']],
    d => api('simpanSesi', [S.tok, d, e], (x, m) => { toast(m, 'ok'); reload('sesi'); }),
    e ? { id: r[0], mapel: r[1], kelas: r[2], token: r[3], durasi: r[4], mulai: String(r[5] || '').replace(' ', 'T'), selesai: String(r[6] || '').replace(' ', 'T'), status: r[7], acakSoal: yn(r[8]), acakOpsi: yn(r[9]) } : { durasi: 100, status: 'Aktif', acakSoal: 'Ya', acakOpsi: 'Tidak' });
}
const KEYC = { siswa: ['NISN'], guru: ['ID'], sesi: ['ID_Sesi'], soal: ['ID_Soal'], pelanggaran: ['ID_Sesi', 'NISN', 'Jenis', 'Waktu'] };
function hapusBaris(p, r) { // optimistic: baris hilang seketika, server menyusul
  const kv = KEYC[p].map(c => String(r[S.cols.indexOf(c)])), cat = { sesi: ' Rekap nilai sesi ini tidak ikut terhapus.', siswa: ' Rekap skor peserta tetap tersimpan.' }[p] || '';
  dlg('Hapus data ini?', kv.join(' · ') + ' akan dihapus permanen.' + cat, () => {
    S.rows = S.rows.filter(x => x !== r); if (S.cache[p]) S.cache[p].rows = S.cache[p].rows.filter(x => x !== r); tbody(p); toast('Data dihapus.', 'ok');
    api('hapus', [S.tok, p, kv], null, true, m => { toast(m, 'err'); reload(p); });
  });
}
function formSoal() {
  const g = S.u.peran === 'Guru';
  frm('Tambah Soal', [['id', 'ID Soal (kosong = otomatis)', 'text', 1], ['mapel', 'Paket Soal (sama persis dengan Sesi Ujian)', 'text', 0, g], ['kategori', 'Kategori', 'select:TWK|TIU|TKP'], ['teks', 'Pertanyaan', 'textarea'], ['a', 'Pilihan A', 'text'], ['b', 'Pilihan B', 'text'], ['c', 'Pilihan C', 'text', 1], ['d', 'Pilihan D', 'text', 1], ['e', 'Pilihan E', 'text', 1],
    ['kunci', 'Kunci Jawaban (khusus TWK & TIU)', 'select:A|B|C|D|E'], ['bobot', 'Bobot TWK/TIU (kosong = 5)', 'number', 1],
    ['poina', 'TKP: poin pilihan A (1-5)', 'number', 1], ['poinb', 'TKP: poin pilihan B (1-5)', 'number', 1], ['poinc', 'TKP: poin pilihan C (1-5)', 'number', 1], ['poind', 'TKP: poin pilihan D (1-5)', 'number', 1], ['poine', 'TKP: poin pilihan E (1-5)', 'number', 1], ['url', 'URL gambar (opsional, https://…)', 'text', 1]],
    d => api('tambahSoal', [S.tok, d], (x, m) => { toast(m, 'ok'); reload('soal'); }), { mapel: g ? S.u.mapel : '', kategori: 'TWK', kunci: 'A' });
}
function hapusSemua() {
  frm('Hapus SEMUA soal', [['k', 'Ketik HAPUS untuk konfirmasi (tidak bisa dibatalkan)', 'text']],
    d => d.k !== 'HAPUS' ? toast('Konfirmasi salah, tidak ada yang dihapus.', 'err') : api('hapusSemuaSoal', [S.tok], (x, m) => { toast(m, 'ok'); reload('soal'); }));
}
function rowAct(a, i) {
  const r = S.fr[i], p = S.page, g = n => r[S.cols.indexOf(n)];
  if (a === 'del') return hapusBaris(p, r);
  if (a === 'edit') return p === 'guru' ? formGuru(r) : formSesi(r);
  if (a === 'acak') return acak(g('ID_Sesi'));
  if (a === 'buka' || a === 'reset') return resetHasil(String(g('ID_Sesi')), String(g('NISN')), g('Nama'), false);
  if (a === 'hrek') return resetHasil(String(g('ID_Sesi')), String(g('NISN')), g('Nama'), true);
  if (a === 'kunci') return kunci(g('ID_Sesi'), String(g('NISN')));
  if (a === 'tog') { const si = S.cols.indexOf('Status'); r[si] = r[si] === 'Aktif' ? 'Ditutup' : 'Aktif'; tbody(p); api('statusSesi', [S.tok, g('ID_Sesi')], (x, m) => toast(m, 'ok'), true, m => { toast(m, 'err'); reload(p); }); }
}
TB.siswa.push(['bi-person-plus', 'Tambah Peserta', 'formSiswa()', 1]); TB.sesi = [['bi-plus-circle', 'Tambah Sesi', 'formSesi()', 1]]; TB.soal.push(['bi-plus-circle', 'Tambah Soal', 'formSoal()']); TB.soal.push(['bi-trash', 'Hapus Semua', 'hapusSemua()', 1]);
// ── Pengaturan ──
function pengaturan(d) {
  $('pg').innerHTML = `<div class="row g-3"><div class="col-lg-6"><div class="gl cd"><h6>Identitas &amp; Penilaian</h6>
    <label class="small mut" for="s_nm">Nama penyelenggara / instansi</label><input id="s_nm" maxlength="80" placeholder="mis. Panitia Seleksi Contoh" value="${esc(d.namaSekolah || '')}">
    <div class="small mut mt-3 mb-1">Passing grade (nilai ambang batas). Peserta memenuhi bila SEMUA subtes mencapai ambangnya. Sesuaikan dengan ketentuan formasi yang berlaku.</div>
    <div class="row g-2"><div class="col-6"><label class="small mut" for="s_twk">TWK</label><input id="s_twk" type="number" min="0" value="${esc(d.pg.TWK)}"></div><div class="col-6"><label class="small mut" for="s_tiu">TIU</label><input id="s_tiu" type="number" min="0" value="${esc(d.pg.TIU)}"></div>
    <div class="col-6"><label class="small mut" for="s_tkp">TKP</label><input id="s_tkp" type="number" min="0" value="${esc(d.pg.TKP)}"></div><div class="col-6"><label class="small mut" for="s_tot">Total minimal (0 = tidak dipakai)</label><input id="s_tot" type="number" min="0" value="${esc(d.pg.total)}"></div></div>
    <label class="small mut mt-2" for="s_mx">Batas pelanggaran sebelum ujian dikunci (1-10)</label><input id="s_mx" type="number" min="1" max="10" value="${esc(d.maxLanggar)}">
    <label class="small mut mt-2" for="s_dft">Pendaftaran mandiri peserta (lewat email)</label><select id="s_dft"><option value="Ya"${d.daftarTerbuka ? ' selected' : ''}>Dibuka</option><option value="Tidak"${d.daftarTerbuka ? '' : ' selected'}>Ditutup</option></select>
    <button class="btn-p mt-3" onclick="simpanCfg()">Simpan Pengaturan</button></div></div>
  <div class="col-lg-6"><div class="gl cd"><h6>Ganti Kata Sandi Saya</h6>
    <label class="small mut" for="s_old">Sandi lama</label><input id="s_old" type="password" autocomplete="current-password">
    <label class="small mut mt-2" for="s_new">Sandi baru (min. 6 karakter)</label><input id="s_new" type="password" autocomplete="new-password">
    <button class="btn-p mt-3" onclick="ganti()">Ganti Sandi</button></div></div>
  <div class="col-12"><div class="gl cd"><h6>Data &amp; Sistem</h6><div class="d-flex gap-2 flex-wrap"><a class="btn-g act" href="${esc(d.ssUrl)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;text-decoration:none">Buka Database Supabase</a><button class="btn-g act" onclick="bersih()">Bersihkan Cache</button></div>
    <p class="mut small mt-2 mb-0">Gunakan "Bersihkan Cache" setelah mengubah data langsung di Supabase (Table Editor).</p></div></div></div>`;
}
function setSekolah(n) { // nama lembaga: login, sidebar, judul tab (disimpan lokal agar muncul instan)
  n = (n || '').trim(); const l = $('lsch'); l.textContent = n; l.hidden = !n; $('bsub').textContent = n || 'COMPUTER ASSISTED TEST';
  document.title = n ? n + ' — CBT Core' : 'CBT Core'; try { localStorage.setItem('cbt_nama', n); } catch (e) {}
}
function simpanCfg() { api('simpanPengaturan', [S.tok, { pgTWK: $('s_twk').value, pgTIU: $('s_tiu').value, pgTKP: $('s_tkp').value, pgTotal: $('s_tot').value, maxLanggar: $('s_mx').value, namaSekolah: $('s_nm').value, daftarTerbuka: $('s_dft').value === 'Ya' }], (d, m) => { S.cache.pengaturan = Object.assign(S.cache.pengaturan || {}, d); delete S.cache.overview; setSekolah(d.namaSekolah); DF.terbuka = d.daftarTerbuka; tampilDaftar(); toast(m, 'ok'); }); }
function ganti() { api('gantiSandi', [S.tok, $('s_old').value, $('s_new').value], (d, m) => { $('s_old').value = $('s_new').value = ''; toast(m, 'ok'); }); }
function bersih() { api('bersihkanCache', [S.tok], (d, m) => toast(m, 'ok')); }
function acak(id) { dlg('Acak token baru?', 'Token lama langsung tidak berlaku.', () => api('acakToken', [S.tok, id], (d, m) => { toast(m, 'ok'); load('sesi'); })); }
function buka(id, nisn) { // optimistic: baris hilang seketika, server menyusul di latar belakang
  dlg('Buka ulang akses?', 'Jawaban & rekap peserta ' + nisn + ' pada sesi ini akan direset.', () => {
    const keep = r => !(r[0] === id && String(r[1]) === nisn); S.rows = S.rows.filter(keep);
    ['monitoring', 'rekap'].forEach(x => { if (S.cache[x]) S.cache[x].rows = S.cache[x].rows.filter(keep); }); tbody(S.page); toast('Akses dibuka ulang.', 'ok');
    api('bukaUlang', [S.tok, id, nisn], null, true, m => { toast(m, 'err'); load(S.page); });
  });
}

/** Reset / Hapus hasil satu peserta agar bisa mengerjakan ulang. Menunggu server (loading bar) lalu baris hilang dari tabel. */
function resetHasil(id, nisn, nama, hapus) {
  const isi = `${nama} (${nisn}) · sesi ${id}. ` + (hapus
    ? 'Skor, jawaban, dan catatan pelanggaran peserta pada sesi ini dihapus permanen. Peserta dapat mengerjakan dari awal dengan token sesi.'
    : 'Skor dan jawaban dihapus; catatan pelanggaran tetap tersimpan sebagai arsip. Peserta dapat mengerjakan dari awal dengan token sesi.');
  dlg(hapus ? 'Hapus hasil peserta ini?' : 'Reset hasil peserta ini?', isi, () => api(hapus ? 'hapusHasil' : 'resetPeserta', [S.tok, id, nisn], (d, m) => {
    const ci = S.cols.indexOf('ID_Sesi'), ni = S.cols.indexOf('NISN'), keep = r => !(String(r[ci]) === id && String(r[ni]) === nisn);
    S.rows = S.rows.filter(keep); ['monitoring', 'rekap'].forEach(x => { if (S.cache[x]) S.cache[x].rows = S.cache[x].rows.filter(keep); });
    delete S.cache.overview; if (hapus) delete S.cache.pelanggaran; tbody(S.page); toast(m, 'ok');
  }, false, m => toast(m, 'err')));
}

// ── Anti-nyontek (sisi klien; penegakan kunci ada di server) ──
const AC = { on: false, last: 0, fs: false };
function reqFs() { const e = document.documentElement; if (e.requestFullscreen && !document.fullscreenElement) e.requestFullscreen().catch(() => {}); }
function guardOn() {
  AC.on = true; AC.fs = !!document.fullscreenElement; document.body.classList.add('noselect');
  $('wm').textContent = Array(80).fill(S.u.nama + ' · ' + S.u.id).join('   '); // watermark identitas: menyulitkan foto/screenshot disebar
}
function guardOff() { AC.on = false; document.body.classList.remove('noselect'); $('wm').textContent = ''; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
function showLock() { AC.on = false; $('wrn').hidden = true; $('lck').hidden = false; }
function warn(t, b) { $('wT').textContent = t; $('wB').textContent = b; $('wrn').hidden = false; $('wOk').onclick = () => { $('wrn').hidden = true; reqFs(); }; }
function viol(j) {
  if (!AC.on || Date.now() - AC.last < 2500) return; AC.last = Date.now(); // blur + visibilitychange sering terpicu bersamaan
  api('lapor', [S.tok, S.ses.idSesi, j], d => {
    if (d.terkunci) return showLock();
    warn('Peringatan ' + d.n + ' dari ' + d.max, 'Terdeteksi: ' + j.toLowerCase() + '. Pelanggaran ke-' + d.max + ' akan mengunci ujian Anda.');
  }, true, m => { if (/terkunci/i.test(m)) showLock(); });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) viol('Pindah tab'); });
window.addEventListener('blur', () => viol('Jendela tidak fokus'));
document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) AC.fs = true; else if (AC.on && AC.fs) { AC.fs = false; viol('Keluar layar penuh'); } });
['copy', 'cut', 'paste', 'contextmenu', 'dragstart'].forEach(ev => document.addEventListener(ev, e => { if (AC.on) e.preventDefault(); }));
document.addEventListener('keydown', e => {
  if (!AC.on) return; const x = e.key.toLowerCase(), m = e.ctrlKey || e.metaKey;
  if (e.key === 'F12' || e.key === 'PrintScreen' || (m && ['c', 'v', 'x', 'a', 'p', 's', 'u'].includes(x)) || (m && e.shiftKey && ['i', 'j', 'c'].includes(x))) e.preventDefault();
});
function kunci(id, nisn) { dlg('Buka kunci ujian?', 'Siswa ' + nisn + ' dapat melanjutkan dan hitungan pelanggaran direset.', () => api('bukaKunci', [S.tok, id, nisn], (d, m) => toast(m, 'ok'))); }

document.addEventListener('DOMContentLoaded', () => {
  try { document.documentElement.dataset.theme = localStorage.getItem('cbt_theme') || 'dark'; } catch (e) {}
  try { setSekolah(localStorage.getItem('cbt_nama') || ''); } catch (e) {}
  try { if (GAS_URL.indexOf('ISI_') !== 0) fetch(GAS_URL).then(r => r.json()).then(r => r && r.data && setSekolah(r.data.nama)).catch(() => {}); } catch (e) {} // pemanasan backend + ambil nama lembaga
  $('ld').style.opacity = 0; setTimeout(() => $('ld').remove(), 300); view('v-login'); muatDaftar();
  $('tk').addEventListener('keydown', e => { if (e.key === 'Enter') cekTokenUI(); });
});
