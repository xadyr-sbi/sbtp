import type { Folder } from "./model";

// Folder IDs and resource keys come exclusively from parseFolder. No document data goes to the site.
export function bantuan(folder:Folder){
  return `// Jalankan daftarPDF dari akun Google yang memiliki akses folder.
// Hanya membaca nama dan URL PDF, lalu menulisnya ke spreadsheet baru milik Anda.
function daftarPDF() {
  const id = ${JSON.stringify(folder.id)};
  const kunci = ${JSON.stringify(folder.key)};
  const batas = Date.now() + 240000;
  const kunciProses = "pdf-" + id;
  const penyimpanan = PropertiesService.getUserProperties();
  const kunciSesi = LockService.getUserLock();
  kunciSesi.waitLock(5000);
  try {
    const folder = kunci ? DriveApp.getFolderByIdAndResourceKey(id, kunci) : DriveApp.getFolderById(id);
    const proses = JSON.parse(penyimpanan.getProperty(kunciProses) || "null");
    const daftar = proses ? DriveApp.continueFileIterator(proses.token) : folder.getFilesByType(MimeType.PDF);
    const buku = proses ? SpreadsheetApp.openById(proses.buku) : SpreadsheetApp.create("Link PDF - " + folder.getName(), 1000, 2);
    const tabel = buku.getSheets()[0];
    if (!proses) {
      tabel.getRange(1,1,1,2).setValues([["Nama file asli","URL Google Drive"]]).setFontWeight("bold");
      tabel.setFrozenRows(1);
      tabel.setColumnWidth(1, 420);
      tabel.setColumnWidth(2, 560);
    }
    let posisi = proses ? proses.posisi : 2;
    while (daftar.hasNext() && Date.now() < batas) {
      const data = [];
      while (data.length < 400 && daftar.hasNext() && Date.now() < batas) {
        const file = daftar.next();
        const nama = file.getName().replace(/[\\t\\n\\r]+/g," ");
        let url = file.getUrl();
        const key = file.getResourceKey();
        if (key && !url.includes("resourcekey=")) url += (url.includes("?") ? "&" : "?") + "resourcekey=" + key;
        data.push([/^[=+@-]/.test(nama) ? "'" + nama : nama, url]);
      }
      if (!data.length) break;
      const kurang = posisi + data.length - 1 - tabel.getMaxRows();
      if (kurang > 0) tabel.insertRowsAfter(tabel.getMaxRows(), Math.max(1000,kurang));
      tabel.getRange(posisi, 1, data.length, 2).setNumberFormat("@").setValues(data);
      posisi += data.length;
      SpreadsheetApp.flush();
      if (daftar.hasNext()) penyimpanan.setProperty(kunciProses, JSON.stringify({
        token:daftar.getContinuationToken(), buku:buku.getId(), posisi:posisi
      }));
    }
    if (daftar.hasNext()) {
      console.log("Tersimpan " + (posisi-2) + " file. Jalankan daftarPDF lagi untuk melanjutkan.");
    } else {
      penyimpanan.deleteProperty(kunciProses);
      console.log("Selesai. " + (posisi-2) + " PDF. Salin dua kolom dari " + buku.getUrl());
    }
  } finally {
    kunciSesi.releaseLock();
  }
}`;
}
