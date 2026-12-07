// Template cetak: kop surat, laporan keluhan, rekap, KTA, surat. (dipindahkan dari dashboard lama)
import { esc, tglID, tglS, today, BLNF, ROM } from "./fmt";
import { noAnggota, type Org, type Keluhan, type Karyawan, type Surat } from "./types";

const LOGO = "/logo-kop.png";
const LOGO_C = "/logo.png";

export function cetak(html: string, kta = false) {
  let p = document.getElementById("print");
  if (!p) {
    p = document.createElement("div");
    p.id = "print";
    document.body.appendChild(p);
  }
  p.innerHTML = html;
  p.classList.toggle("kta-mode", kta);
  let st = document.getElementById("pgStyle");
  if (!st) {
    st = document.createElement("style");
    st.id = "pgStyle";
    document.head.appendChild(st);
  }
  st.textContent = kta ? "@media print{@page{size:A4;margin:0}}" : "@media print{@page{size:A4;margin:20mm 20mm 20mm 30mm}}";
  const imgs = [...p.querySelectorAll("img")].filter((i) => !i.complete);
  Promise.all(imgs.map((i) => new Promise((r) => { i.onload = i.onerror = r; }))).then(() => setTimeout(() => window.print(), 60));
}

export const kop = (s: Org) =>
  `<div class="kop"><img src="${LOGO}" alt=""><div><span class="a">SERIKAT BURUH TINGKAT PERUSAHAAN</span><span class="b">FEDERASI SERIKAT BURUH INDEPENDEN</span><span class="c">(SBTP – FSBI)</span><span class="d">${esc((s.pt || "").toUpperCase())}</span><span>Nomor Bukti Pencatatan : ${esc(s.bukti || "-")}</span>${s.alamat ? `<span>${esc(s.alamat)}</span>` : ""}${s.email ? `<span>Email: ${esc(s.email)}</span>` : ""}</div></div><div class="kopx"></div>`;

export const penutup = (s: Org, tgl: string, L?: [string, string], R?: [string, string]) => {
  L = L || ["Ketua", s.ketua];
  R = R || ["Sekretaris", s.sekr];
  return `<div class="pen">${esc(s.kota)}, ${esc(tglID(tgl))}<br>Hormat kami<b>SERIKAT BURUH TINGKAT PERUSAHAAN</b><b class="rd">FEDERASI SERIKAT BURUH INDEPENDEN</b><b>(SBTP – FSBI)</b></div><div class="ttd" style="margin-top:6px"><div>${esc(L[0])}<span></span><b><u>${esc(L[1] || "....................")}</u></b></div><div>${esc(R[0])}<span></span><b><u>${esc(R[1] || "....................")}</u></b></div></div>`;
};

export const nomorKeluhan = (s: Org, tgl: string, urut: number) => {
  const [y, m] = tgl.split("-");
  return "KEL-" + String(urut).padStart(3, "0") + "/" + String(s.kode).replace(/^ex\//, "") + "/" + ROM[+m - 1] + "/" + y;
};

export const laporanKeluhan = (s: Org, k: Partial<Keluhan>) =>
  `<div class="paper">${kop(s)}<h4>LAPORAN KELUHAN ANGGOTA</h4><p style="text-align:center;margin-top:-8px">Nomor: ${esc(k.nomor || "-")}</p>
  <h5>A. Data pelapor</h5><table class="bx"><tr><th style="width:32%">Nama</th><td>${esc(k.nama)}</td></tr><tr><th>No. Staff</th><td>${esc(k.no_staff)}</td></tr><tr><th>Departemen / posisi</th><td>${esc(k.dept)} / ${esc(k.posisi)}</td></tr><tr><th>Status keanggotaan</th><td>${esc(k.serikat)}</td></tr><tr><th>No. HP</th><td>${esc(k.telp || "-")}</td></tr></table>
  <h5>B. Pokok keluhan</h5><table class="bx"><tr><th style="width:32%">Tanggal lapor</th><td>${esc(tglID(k.tgl))}</td></tr><tr><th>Kategori</th><td>${esc(k.kat)}</td></tr><tr><th>Judul</th><td><b>${esc(k.judul)}</b></td></tr><tr><th>Status</th><td>${esc(k.status)}${k.selesai ? " (" + esc(tglID(k.selesai)) + ")" : ""}</td></tr><tr><th>Ditangani oleh</th><td>${esc(k.pic || "-")}</td></tr></table>
  <h5>C. Kronologi</h5><p>${esc(k.kro || "-")}</p><h5>D. Tuntutan / harapan pelapor</h5><p>${esc(k.tun || "-")}</p><h5>E. Tindak lanjut &amp; hasil</h5><p>${esc(k.tl || "-")}</p>
  ${penutup(s, today(), ["Pelapor", k.nama || ""], ["Ketua", s.ketua])}</div>`;

export function rekapKeluhan(s: Org, bulan: string, L: Keluhan[], STS: string[]) {
  const [y, m] = bulan.split("-");
  const cnt = (f: (k: Keluhan) => string) => {
    const o: Record<string, number> = {};
    L.forEach((k) => { const v = f(k) || "-"; o[v] = (o[v] || 0) + 1; });
    return Object.entries(o).sort((a, b) => b[1] - a[1]);
  };
  const kat = cnt((k) => k.kat), st = STS.map((x) => [x, L.filter((k) => k.status === x).length] as [string, number]).filter((x) => x[1]), dep = cnt((k) => k.dept || "").slice(0, 8);
  const mx = Math.max(1, ...kat.map((x) => x[1]), ...st.map((x) => x[1]), ...dep.map((x) => x[1]));
  const hb = (list: [string, number][]) => list.length ? `<div class="hbp">${list.map(([a, b]) => `<span>${esc(a)}</span><span style="width:${(b / mx) * 100}%"></span><span>${b}</span>`).join("")}</div>` : "<p>-</p>";
  const open = L.filter((k) => k.status !== "Selesai").length;
  return `<div class="paper">${kop(s)}<h4>REKAP KELUHAN ANGGOTA<br>BULAN ${BLNF[+m - 1].toUpperCase()} ${y}</h4>
   <table class="bx"><tr><th>Keluhan masuk</th><th>Selesai</th><th>Belum selesai</th></tr><tr><td>${L.length}</td><td>${L.length - open}</td><td>${open}</td></tr></table>
   <h5>Per kategori</h5>${hb(kat)}<h5>Per status</h5>${hb(st)}<h5>Per departemen</h5>${hb(dep)}
   <h5>Daftar keluhan</h5><table class="bx" style="font-size:9.5pt"><tr><th>No.</th><th>Tgl</th><th>Pelapor</th><th>Departemen</th><th>Kategori</th><th>Judul</th><th>Status</th></tr>${[...L].sort((a, b) => a.tgl.localeCompare(b.tgl)).map((k) => `<tr><td>${esc(k.nomor)}</td><td>${esc(tglS(k.tgl))}</td><td>${esc(k.nama)}</td><td>${esc(k.dept)}</td><td>${esc(k.kat)}</td><td>${esc(k.judul)}</td><td>${esc(k.status)}</td></tr>`).join("") || '<tr><td colspan="7">Tidak ada keluhan.</td></tr>'}</table>
   ${penutup(s, today())}</div>`;
}

export function daftarKeluhan(s: Org, dari: string, sampai: string, L: Keluhan[]) {
  const sorted = [...L].sort((a, b) => a.tgl.localeCompare(b.tgl));
  const open = sorted.filter((k) => k.status !== "Selesai").length;
  const blok = (k: Keluhan) => `<div class="kblok"><div class="kh"><b>${esc(k.nomor || "-")}</b> · ${esc(tglID(k.tgl))} · <span class="kst">${esc(k.status)}</span>${k.selesai ? " (selesai " + esc(tglID(k.selesai)) + ")" : ""}</div>
    <table class="bx"><tr><th style="width:28%">Pelapor</th><td>${esc(k.nama)}${k.no_staff ? " · " + esc(k.no_staff) : ""}</td></tr>
    <tr><th>Departemen / posisi</th><td>${esc(k.dept || "-")}${k.posisi ? " / " + esc(k.posisi) : ""}</td></tr>
    <tr><th>Kategori</th><td>${esc(k.kat)}</td></tr>
    <tr><th>Judul</th><td><b>${esc(k.judul)}</b></td></tr>
    <tr><th>Kronologi</th><td>${esc(k.kro || "-")}</td></tr>
    <tr><th>Tuntutan / harapan</th><td>${esc(k.tun || "-")}</td></tr>
    <tr><th>Tindak lanjut &amp; hasil</th><td>${esc(k.tl || "-")}</td></tr>
    <tr><th>Ditangani oleh</th><td>${esc(k.pic || "-")}</td></tr></table></div>`;
  return `<div class="paper">${kop(s)}<h4>DAFTAR KELUHAN ANGGOTA</h4>
   <p style="text-align:center;margin-top:-8px">Periode: ${esc(tglID(dari))} – ${esc(tglID(sampai))}</p>
   <table class="bx"><tr><th>Keluhan masuk</th><th>Selesai</th><th>Belum selesai</th></tr><tr><td>${sorted.length}</td><td>${sorted.length - open}</td><td>${open}</td></tr></table>
   ${sorted.length ? sorted.map(blok).join("") : "<p>Tidak ada keluhan pada periode ini.</p>"}
   ${penutup(s, today())}</div>`;
}

// ---------- KTA ----------
export const ktaHead = (s: Org) =>
  `<span class="lg"><img src="${LOGO_C}" alt=""></span><div><span>SERIKAT BURUH TINGKAT PERUSAHAAN</span><span class="b">FEDERASI SERIKAT BURUH INDEPENDEN</span><span class="c">(SBTP – FSBI)</span><span>${esc((s.pt || "").toUpperCase())}</span></div>`;

export function lembarKta(s: Org, L: Karyawan[], foto: Record<string, string>) {
  const front = (k: Karyawan) => `<div class="pc"><div class="h">${ktaHead(s)}</div><div class="tl">KARTU TANDA ANGGOTA</div><img class="wmf" src="${LOGO_C}" alt="">${foto[k.no_staff] ? `<img class="ph" src="${foto[k.no_staff]}" alt="">` : '<div class="ph"></div>'}
    <dl><dt>No. Anggota</dt><dd>${esc(noAnggota(k.no_staff))}</dd><dt>Nama</dt><dd>${esc(k.nama)}</dd><dt>Departemen</dt><dd>${esc(k.dept)}</dd><dt>Perusahaan</dt><dd>${esc(s.pt)}</dd><dt>Masuk kerja</dt><dd>${esc(tglID(k.masuk))}</dd></dl>
    <div class="sg">Ketua,${s.ttd ? `<img src="${s.ttd}" alt="">` : "<br><br>"}<b>${esc(s.ketua)}</b></div><div class="st"></div></div>`;
  const back = () => `<div class="pc bk"><div class="bh">KETENTUAN</div><ol><li>Kartu ini milik anggota yang namanya tercantum dan tidak dapat dipindahtangankan.</li><li>Berlaku selama masih menjadi anggota dan membayar iuran sesuai AD/ART.</li><li>Wajib dikembalikan bila keanggotaan berakhir.</li><li>Kehilangan kartu segera lapor ke sekretariat.</li></ol>
    <div class="ft"><b>SBTP – FSBI ${esc(s.pt)}</b><br>${s.bukti ? "No. Bukti Pencatatan: " + esc(s.bukti) + "<br>" : ""}${s.alamat ? esc(s.alamat) + "<br>" : ""}${[s.email && "Email: " + esc(s.email), s.wa && "WA " + esc(s.wa)].filter(Boolean).join(" · ")}</div><img class="wm" src="${LOGO_C}" alt=""><div class="st"></div></div>`;
  let h = "";
  for (let i = 0; i < L.length; i += 10) {
    const pg = L.slice(i, i + 10);
    h += `<div class="sheet">${pg.map(front).join("")}</div>`;
    const bk: string[] = [];
    for (let r = 0; r < Math.ceil(pg.length / 2); r++) bk.push(pg[r * 2 + 1] ? back() : "<div></div>", back());
    h += `<div class="sheet">${bk.join("")}</div>`;
  }
  return h;
}

export const daftarKode = (s: Org, L: { no: string; nama: string; dept: string; kode: string }[]) =>
  `<div class="paper">${kop(s)}<h4>KODE AKTIVASI AKUN ANGGOTA</h4><p>Buka dashboard serikat, pilih <b>Masuk → Aktivasi</b>, ketuk <b>Pakai kode dari pengurus</b>, isi No. Staff dan kode di bawah, lalu buat kata sandi sendiri. Kode hanya bisa dipakai sekali. Jangan berikan kode kepada orang lain.</p>
  <table class="bx" style="font-size:10pt"><tr><th>No. Staff</th><th>Nama</th><th>Departemen</th><th>Kode</th></tr>${L.map((x) => `<tr><td>${esc(x.no)}</td><td>${esc(x.nama)}</td><td>${esc(x.dept)}</td><td style="font-family:monospace;font-size:12pt;letter-spacing:.1em"><b>${esc(x.kode)}</b></td></tr>`).join("")}</table></div>`;

// ---------- SURAT ----------
type Tpl = { n: string; hal: string; lamp: string; kpd: (s: Org) => string; isi: (s: Org) => string };
export const TPL: Record<string, Tpl> = {
  undangan: { n: "Undangan rapat anggota", hal: "Undangan Rapat Anggota", lamp: "-", kpd: (s) => "Seluruh Anggota " + s.nama + "\ndi Tempat", isi: (s) => `Dengan hormat,\nDalam rangka konsolidasi dan penguatan organisasi, kami mengundang seluruh anggota ${s.nama} untuk hadir dalam rapat anggota yang akan dilaksanakan pada:\n\nHari/tanggal : ....................\nPukul        : .......... WIB s.d. selesai\nTempat       : ....................\nAcara        : 1. Laporan pengurus\n               2. Pembahasan ....................\n               3. Lain-lain\n\nMengingat pentingnya acara tersebut, kehadiran Saudara/i sangat kami harapkan. Atas perhatiannya kami ucapkan terima kasih.` },
  bipartit: { n: "Permohonan perundingan bipartit (jam kerja 06.00)", hal: "Permohonan Perundingan Bipartit tentang Pemberlakuan Jam Kerja 06.00–14.00", lamp: "1 (satu) berkas hasil survei anggota", kpd: (s) => "Pimpinan / Direktur " + s.pt + "\ndi Tempat", isi: (s) => `Dengan hormat,\nSehubungan dengan rencana pemberlakuan jam kerja pukul 06.00–14.00 sebagaimana dimungkinkan dalam Perjanjian Kerja Bersama, kami Pengurus ${s.nama} menyampaikan bahwa anggota kami menyatakan keberatan karena jam masuk tersebut dinilai terlalu pagi, terutama bagi pekerja yang bertempat tinggal jauh, pekerja perempuan, dan pekerja yang mengandalkan angkutan umum.\n\nTanpa mengurangi hak perusahaan untuk menerapkan ketentuan PKB, kami memohon diadakan perundingan bipartit untuk membahas pelaksanaannya, dengan usulan sebagai berikut:\n1. Jam 06.00 diberlakukan hanya pada bagian yang benar-benar membutuhkan, atau dengan sistem bergilir;\n2. Penyediaan antar-jemput dan/atau tunjangan transport bagi pekerja yang berangkat sebelum pukul 05.00, serta makanan/minuman bergizi bagi pekerja perempuan sesuai ketentuan perundang-undangan;\n3. Pengecualian bagi pekerja perempuan hamil/menyusui dan kondisi khusus lainnya;\n4. Masa uji coba selama 3 (tiga) bulan dan evaluasi bersama.\n\nKami mengusulkan perundingan dilaksanakan pada hari ............ tanggal ............ pukul ............ WIB di ............ . Atas perhatian dan kerja samanya kami ucapkan terima kasih.` },
  keluhan: { n: "Penyampaian keluhan anggota ke HRD", hal: "Penyampaian Keluhan Anggota", lamp: "1 (satu) berkas laporan keluhan", kpd: (s) => "Pimpinan / HRD " + s.pt + "\ndi Tempat", isi: (s) => `Dengan hormat,\nBersama ini kami Pengurus ${s.nama} menyampaikan keluhan anggota kami sebagaimana laporan terlampir, dengan pokok persoalan sebagai berikut:\n\n1. ....................\n2. ....................\n\nKami memohon perusahaan dapat menindaklanjuti keluhan tersebut dan mengundang serikat dalam perundingan bipartit paling lambat 7 (tujuh) hari kerja sejak surat ini diterima. Atas perhatian dan kerja samanya kami ucapkan terima kasih.` },
  disnaker: { n: "Pemberitahuan pencatatan ke Disnaker", hal: "Pemberitahuan Pembentukan dan Permohonan Pencatatan Serikat Buruh", lamp: "1 (satu) berkas", kpd: () => "Kepala Dinas yang membidangi Ketenagakerjaan\nKabupaten ....................\nu.p. Kepala Bidang Hubungan Industrial\ndi ....................", isi: (s) => `Dengan hormat,\nBerdasarkan Pasal 18 Undang-Undang Nomor 21 Tahun 2000 tentang Serikat Pekerja/Serikat Buruh dan Keputusan Menteri Tenaga Kerja dan Transmigrasi Nomor KEP.16/MEN/2001, bersama ini kami memberitahukan telah dibentuk Serikat Buruh Tingkat Perusahaan – Federasi Serikat Buruh Independen (SBTP – FSBI) di ${s.pt}, pada tanggal .................... dengan jumlah anggota pembentuk ........ orang.\n\nSebagai kelengkapan kami lampirkan:\n1. Daftar nama anggota pembentuk;\n2. Anggaran Dasar dan Anggaran Rumah Tangga;\n3. Susunan dan nama pengurus;\n4. Berita acara dan daftar hadir rapat pembentukan;\n5. Fotokopi KTP pengurus dan surat keterangan sekretariat.\n\nKami mohon organisasi kami dapat dicatat dan diberikan nomor bukti pencatatan sesuai Pasal 20 UU No. 21 Tahun 2000. Atas perhatiannya kami ucapkan terima kasih.` },
  perusahaan: { n: "Pemberitahuan keberadaan serikat ke perusahaan", hal: "Pemberitahuan Keberadaan Serikat Buruh", lamp: "1 (satu) berkas susunan pengurus", kpd: (s) => "Pimpinan / Direktur " + s.pt + "\ndi Tempat", isi: (s) => `Dengan hormat,\nBersama ini kami memberitahukan bahwa ${s.nama} telah tercatat pada instansi ketenagakerjaan dengan Nomor Bukti Pencatatan ${s.bukti || "...................."}. Pemberitahuan ini kami sampaikan sesuai Pasal 23 Undang-Undang Nomor 21 Tahun 2000.\n\nSebagai mitra kerja, kami berharap dapat membangun hubungan industrial yang harmonis dan berkeadilan. Bersama ini kami sampaikan pula:\n1. Susunan pengurus periode ............;\n2. Permohonan pemotongan iuran anggota melalui upah (check-off) berdasarkan surat kuasa anggota;\n3. Permohonan pertemuan perkenalan pengurus dengan manajemen dan keanggotaan dalam LKS Bipartit.\n\nAtas perhatian dan kerja samanya kami ucapkan terima kasih.` },
  bebas: { n: "Surat bebas (kosong)", hal: "", lamp: "-", kpd: () => "", isi: () => "Dengan hormat,\n\n\nDemikian surat ini kami sampaikan. Atas perhatiannya kami ucapkan terima kasih." },
};

function isiHTML(txt: string) {
  const out: string[] = [];
  let list: string[] = [], fd: [string, string][] | null = null;
  const fdHtml = (f: [string, string][]) => `<table class="fd">${f.map((r) => `<tr><td>${esc(r[0])}</td><td>:</td><td>${r[1]}</td></tr>`).join("")}</table>`;
  const flush = () => { if (list.length) { out.push(list.join("")); list = []; } if (fd) { out.push(fdHtml(fd)); fd = null; } };
  const item = (n: string, t: string, cls = "") => `<div class="li ${cls}"><span>${esc(n)}</span><div>${esc(t)}</div></div>`;
  for (const raw of String(txt || "").split("\n")) {
    const line = raw.replace(/\s+$/, ""), t = line.trim();
    if (!t) { flush(); out.push('<div class="gap"></div>'); continue; }
    const ind = /^\s{2,}/.test(line), nm = t.match(/^((?:\d{1,2}|[a-zA-Z])[.)])\s+(.*)$/), fld = t.match(/^([^:]{1,28}?)\s*:\s*(.*)$/);
    if (fd && ind) {
      const v = nm ? `<div class="li d2"><span>${esc(nm[1])}</span><div>${esc(nm[2])}</div></div>` : esc(t);
      const last = fd[fd.length - 1];
      if (/<div class="li/.test(v) && !/<div class="li/.test(last[1])) {
        const m = last[1].match(/^((?:\d{1,2}|[a-zA-Z])[.)])\s+(.*)$/);
        if (m) last[1] = `<div class="li d2"><span>${esc(m[1])}</span><div>${esc(m[2])}</div></div>`;
      }
      last[1] += v.startsWith("<div") ? v : "<br>" + v;
      continue;
    }
    if (nm) { if (fd) { out.push(fdHtml(fd)); fd = null; } list.push(item(nm[1], nm[2])); continue; }
    if (fld && !/[.,;]$/.test(fld[1]) && fld[1].split(" ").length <= 4 && !/^https?$/i.test(fld[1])) {
      if (list.length) { out.push(list.join("")); list = []; }
      (fd = fd || []).push([fld[1].trim(), esc(fld[2])]);
      continue;
    }
    flush();
    const short = t.length < 40 && /[,:]$/.test(t);
    out.push(`<div class="${short ? "np" : "ip"}">${esc(t)}</div>`);
  }
  flush();
  return out.join("").replace(/^(<div class="gap"><\/div>)+|(<div class="gap"><\/div>)+$/g, "").replace(/(<div class="gap"><\/div>){2,}/g, '<div class="gap"></div>');
}

export function suratHTML(s: Org, L: Surat) {
  const tem = (L.tem || "").split("\n").map((x) => x.trim()).filter(Boolean);
  return `${kop(s)}<table class="hd"><tr><td>Nomor</td><td>:</td><td>${esc(L.no)}</td></tr><tr><td>Lampiran</td><td>:</td><td>${esc(L.lamp)}</td></tr><tr><td>Perihal</td><td>:</td><td><b>${esc(L.hal)}</b></td></tr></table>
  <p style="margin-top:14px">Kepada Yth.<br>${esc(L.kpd).replace(/\n/g, "<br>")}</p><div class="isi">${isiHTML(L.isi)}</div>
  <div class="ttw">${penutup(s, L.tgl)}</div>
  ${tem.length ? `<div class="tem"><u>Tembusan:</u>${tem.map((t, i) => `<div class="li"><span>${i + 1}.</span><div>${esc(t)}</div></div>`).join("")}</div>` : ""}`;
}

export const nomorSurat = (s: Org, tgl: string, arsip: { no: string }[]) => {
  const [y, m] = (tgl || today()).split("-");
  const nums = arsip.map((x) => parseInt(x.no, 10)).filter((n) => !isNaN(n));
  const n = Math.max(parseInt(s.noAwal, 10) || 0, 0, ...nums) + 1;
  return n + "/" + s.kode + "/" + ROM[+m - 1] + "/" + y;
};
