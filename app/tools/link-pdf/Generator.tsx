"use client";
import { KolomCari } from "@/components/KolomCari";
import { useEffect, useMemo, useRef, useState } from "react";
import TautanLayanan from "@/components/TautanLayanan";
import { Band, NavPublik } from "@/components/Publik";
import { BalikAlat } from "@/components/Alat";
import { Ikon } from "@/components/ui";
import { catatKunjungan } from "@/lib/lacak";
import { analyse, combine, demo, parseFolder, parseList, type RecordPDF, type Row } from "./model";
import { clientId } from "./drive";
import FolderDrive from "./FolderDrive";
import s from "./generator.module.css";

const fmt=(n:number)=>n.toLocaleString("id-ID");
const pageSize=25;
const stats=[["Total PDF","doc"],["Link siap","check"],["Perlu dicek","search"]] as const;

function DriveIcon(){
  return <svg width="34" height="31" viewBox="0 0 48 42" aria-hidden="true">
    <path fill="#0F9D58" d="M0 28 16 0h16L8 42Z"/><path fill="#4285F4" d="M8 42 16 28H48L40 42Z"/>
    <path fill="#FFBA00" d="M16 0h16l16 28H32Z"/><path fill="#00832D" d="M16 0h16l-8 14Z"/>
    <path fill="#0066DA" d="M0 28h16L8 42Z"/><path fill="#EA4335" d="M32 28h16l-8 14Z"/>
  </svg>;
}

export default function Generator(){
  useEffect(()=>{catatKunjungan("generator link PDF");},[]);
  const [mode,setMode]=useState(clientId?"folder":"paste");
  const [text,setText]=useState("");
  const [docs,setDocs]=useState<RecordPDF[]>([]);
  const [example,setExample]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [filter,setFilter]=useState("");
  const [search,setSearch]=useState("");
  const [page,setPage]=useState(0);
  const [busy,setBusy]=useState("");
  const [edit,setEdit]=useState<Row|null>(null);
  const [folderSeed,setFolderSeed]=useState("");
  const [session,setSession]=useState(0);
  const paste=useRef<HTMLTextAreaElement>(null);
  const results=useRef<HTMLDivElement>(null);
  const rows=useMemo(()=>analyse(docs),[docs]);
  const ready=useMemo(()=>rows.filter(r=>r.status==="Siap").length,[rows]);
  const counts=[rows.length,ready,rows.length-ready];
  const shown=useMemo(()=>{
    const term=search.trim().toLowerCase();
    return rows.filter(r=>(!filter||(filter==="check"?r.status!=="Siap":r.status===filter))&&
      (!term||[r.staff,r.number,r.name,r.file].some(x=>x.toLowerCase().includes(term))));
  },[rows,filter,search]);
  const start=page*pageSize;
  const resetFilters=()=>{setPage(0);setFilter("");setSearch("");setEdit(null);};
  function viewResults(){requestAnimationFrame(()=>results.current?.scrollIntoView({block:"start",behavior:"smooth"}));}
  function accept(items:RecordPDF[],source:string,skipped=0,repeat=0){
    const merged=combine(example?[]:docs,items);
    const same=merged.repeated+repeat;
    setDocs(merged.docs);setExample(false);setError("");resetFilters();
    setNotice(source+" — "+fmt(items.length)+" link dibaca."+(same?" "+fmt(same)+" link berulang digabung.":"")+
      (skipped?" "+fmt(skipped)+" entri tidak terbaca atau bukan PDF dilewati.":"")+
      (items.some(x=>!x.file)?" Ada link tanpa nama. Lengkapi lewat Edit nama atau gunakan Baca folder.":""));
    viewResults();
  }
  function importList(){
    if(text.includes("/folders/")&&parseFolder(text)&&!text.trim().match(/\s/)){
      setFolderSeed(text.trim());setMode("folder");setError("");setText("");return;
    }
    const data=parseList(text);
    if(!data.docs.length){setError("Belum ada link file Google Drive yang terbaca. Salin nama beserta URL, atau pilih Baca folder untuk link folder.");return;}
    accept(data.docs,"Daftar dari Drive",data.skipped,data.repeated);
    setText("");
  }
  function clear(){
    if(!example&&docs.length&&!window.confirm("Kosongkan semua hasil di tab ini? File di Drive tetap ada."))return;
    resetFilters();setDocs([]);setExample(false);setText("");setNotice("");setError("");
    setFolderSeed("");setSession(n=>n+1);
  }
  function tryDemo(){
    setDocs(demo());setExample(true);setNotice("Simulasi 10 PDF. Link contoh tidak aktif. Impor data Anda untuk mengganti simulasi.");setError("");resetFilters();viewResults();
  }
  async function download(type:"Excel"|"CSV"){
    setBusy(type);setNotice("");
    try{
      const {ekspor}=await import("./ekspor");
      await ekspor(shown,example,type);
      setNotice((example?"Contoh ":"")+type+" dibuat untuk "+fmt(shown.length)+" baris."+(type==="CSV"?" Gunakan Excel (.xlsx) agar angka nol di depan tetap terlihat.":""));
    }catch{setNotice("Unduhan gagal. Coba CSV atau bagi daftar dengan filter.");}
    finally{setBusy("");}
  }
  function setName(){
    if(!edit)return;
    const file=edit.file.trim();
    if(!file)return;
    setDocs(docs.map(d=>d.id===edit.id?{...d,original:d.original||d.file,file:/\.pdf$/i.test(file)?file:file+".pdf"}:d));
    setEdit(null);setPage(0);setNotice("Nama diperbarui hanya di daftar ini. Nama di Google Drive tetap sama.");
  }
  return <>
    <Band><div className="hero"><div className="slogan">Tools dokumen</div>
      <h1>Generator Link PDF</h1>
      <p>Susun link Google Drive, periksa nomor karyawan, lalu unduh Excel.</p>
    </div></Band>
    <main className={"page "+s.root}>
      <div className={s.top}><BalikAlat/><span>Tanpa login FSBI</span></div>
      <section className={s.card}>
        <div className={s.between}>
          <div className={s.line}><DriveIcon/><h2>Google Drive</h2></div>
          <a className={s.open} href="https://drive.google.com/drive/my-drive" target="_blank" rel="noopener noreferrer">Buka Drive <Ikon n="out" s={15}/></a>
        </div>
        <div className={s.tabs}>
          <button aria-pressed={mode==="paste"} onClick={()=>setMode("paste")}><Ikon n="copy" s={16}/>Salin dari Drive</button>
          <button aria-pressed={mode==="folder"} onClick={()=>setMode("folder")}><Ikon n="doc" s={16}/>Baca folder</button>
        </div>
        <div hidden={mode!=="folder"}>
          <FolderDrive key={session+"-"+folderSeed} initial={folderSeed} onImport={accept} onPaste={()=>{setMode("paste");requestAnimationFrame(()=>paste.current?.focus());}}/>
        </div>
        {mode==="paste"&&<div className={s.stack}>
          <p>Di Chrome komputer, pilih PDF di Drive lalu tekan <b>Ctrl+C</b>. Tempel di bawah dengan <b>Ctrl+V</b>. Bisa juga menempel dua kolom dari spreadsheet (nama file dan link).</p>
          <textarea ref={paste} rows={3} aria-label="Daftar nama file dan link" value={text} spellCheck={false}
            placeholder={"100001 0004567891 ADI PRATAMA.pdf    https://drive.google.com/file/d/…/view"}
            onChange={e=>{setText(e.target.value);setError("");}}
            onPaste={e=>{
              const html=e.clipboardData.getData("text/html");
              const plain=e.clipboardData.getData("text/plain");
              if(!html || (plain.includes("\t")&&plain.includes("https://drive.google.com/")))return;
              const data=parseList(plain,html);
              if(!data.docs.length||!data.docs.some(d=>d.file))return;
              e.preventDefault();
              const t=e.currentTarget;
              const lines=data.docs.map(x=>x.file+"\t"+x.url).join("\n");
              const pre=text.slice(0,t.selectionStart),post=text.slice(t.selectionEnd);
              setText([pre,lines,post].filter(Boolean).join("\n"));
              setError(data.skipped?fmt(data.skipped)+" entri selain link PDF Drive dilewati.":"");
            }}/>
          <div className={s.between}>
            <div className={s.line}>
              <label className={s.file}><Ikon n="up" s={16}/>Impor TXT / TSV / CSV
                <input type="file" accept=".tsv,.csv,.txt" onChange={async e=>{
                  const file=e.target.files?.[0];e.target.value="";if(!file)return;
                  if(file.size>20*1024*1024){setError("Maksimal 20 MB per daftar. Pisahkan menjadi beberapa bagian.");return;}
                  try{setText(await file.text());setError("");}catch{setError("File gagal dibaca.");}
                }}/>
              </label>
              {!docs.length&&<button className={s.flat} onClick={tryDemo}>Coba contoh</button>}
            </div>
            <button className={s.primary} disabled={!text.trim()||!!busy} onClick={importList}><Ikon n="plus" s={17}/>{!example&&docs.length?"Tambah ke daftar":"Proses daftar"}</button>
          </div>
          {error&&<p role="alert" className={s.warn}>{error}</p>}
          <p className={s.hint}>Contoh nama file <b>100001 0004567891 ADI PRATAMA.pdf</b>. Untuk ribuan PDF atau jika hanya URL yang tersalin, pilih <button className={s.inline} onClick={()=>setMode("folder")}>Baca folder</button>. Anda juga bisa menambahkan daftar secara bertahap.</p>
        </div>}
        <div className={s.privacy}><Ikon n="lock" s={16}/><span>Nama dan link diproses di tab ini. Izin Drive tetap sama. <a style={{color:"var(--red2)",textDecoration:"underline"}} href="/kebijakan-privasi" target="_blank" rel="noopener noreferrer">Kebijakan Privasi</a></span></div>
      </section>
      <div className={s.stats} ref={results}>
        {stats.map(([label,icon],i)=><button key={label} aria-pressed={filter===["","Siap","check"][i]} onClick={()=>{resetFilters();setFilter(["","Siap","check"][i]);}}>
          <span><Ikon n={icon} s={23}/></span><div>{label}<b>{fmt(counts[i])}</b></div>
        </button>)}
      </div>
      <section className={s.card}>
        <div className={s.between}>
          <div className={s.line}><h2>Daftar link PDF</h2>{example&&<b className={s.badge}>Data contoh</b>}</div>
          {rows.length>0&&<div className={s.line}>
            <button className={s.flat} disabled={!!busy} onClick={clear}><Ikon n="trash" s={16}/>Kosongkan</button>
            <button disabled={!!busy||!shown.length} onClick={()=>download("CSV")}>CSV</button>
            <button className={s.excel} disabled={!!busy||!shown.length} onClick={()=>download("Excel")}><Ikon n="down" s={18}/>{busy?"Menyiapkan…":"Unduh Excel"}</button>
          </div>}
        </div>
        {notice&&<p role="status" className={s.info}>{notice}</p>}
        {!rows.length?<div className={s.empty}><Ikon n="doc" s={34}/><b>Belum ada PDF</b><p>Hasil akan tampil di sini setelah Anda memproses daftar.</p><button onClick={tryDemo}>Lihat contoh hasil</button></div>:
          <>
            <div className={s.line}>
              <KolomCari label="Cari nomor atau nama" className={"sisip " + s.grow}><input enterKeyHint="search" type="search" placeholder="Cari nomor, nama, atau file" aria-label="Cari nomor atau nama" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/></KolomCari>
              <select aria-label="Filter status" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}>
                <option value="">Semua status</option><option value="Siap">Siap</option><option value="check">Perlu dicek</option><option value="No. ganda">No. ganda</option><option value="Cek nama file">Cek nama file</option>
              </select>
            </div>
            <div className={s.between}><p className={s.hint}>Unduhan mencakup {fmt(shown.length)} dari {fmt(rows.length)} baris sesuai filter, termasuk halaman lain.</p>
              {(filter||search)&&<button className={s.inline} onClick={resetFilters}>Hapus filter</button>}
            </div>
            {edit&&<form className={s.picker} onSubmit={e=>{e.preventDefault();setName();}}>
              <label htmlFor="fix"><b>Edit nama di daftar</b> (tanpa mengubah Drive)</label>
              <input id="fix" value={edit.file} onChange={e=>setEdit({...edit,file:e.target.value})} autoFocus required maxLength={1000} placeholder="No. karyawan No. identitas Nama.pdf"/>
              <div className={s.line}><button className={s.primary} disabled={!edit.file.trim()}>Simpan</button><button type="button" onClick={()=>setEdit(null)}>Batal</button></div>
            </form>}
            {!shown.length?<p className={s.empty}>Tidak ada hasil yang cocok.</p>:
              <div className={s.table}>
                <div className={s.head}><span>No. karyawan</span><span>No. identitas</span><span>Nama karyawan</span><span>Status</span><span>Link PDF</span></div>
                {shown.slice(start,start+pageSize).map(row=><div key={row.id} className={s.row}>
                  <span className={s.staff}>{row.staff||"—"}</span><span className={s.num}>{row.number||"—"}</span>
                  <div className={s.name}><b>{row.name||row.file||"Nama belum tersedia"}</b>
                    <small>{row.original||row.file||row.url}</small>
                    {!example&&<button className={s.inline} onClick={()=>{setEdit(row);viewResults();}}>Edit nama</button>}
                  </div>
                  <span className={s.status} data-kind={row.status}>{row.status}</span>
                  <div className={s.links}>{example?<span>Contoh</span>:<>
                    <a href={row.url} target="_blank" rel="noopener noreferrer">Buka PDF <Ikon n="out" s={14}/></a>
                    <button className={s.inline} onClick={async()=>{try{await navigator.clipboard.writeText(row.url);setNotice("Link disalin.");}catch{window.prompt("Salin link berikut",row.url);}}}>Salin link</button>
                  </>}</div>
                </div>)}
              </div>}
            {shown.length>0&&<div className={s.between}><span>{fmt(start+1)}–{fmt(Math.min(shown.length,start+pageSize))} dari {fmt(shown.length)}</span>
              <div className={s.line}><button aria-label="Sebelumnya" disabled={!page} onClick={()=>{setPage(page-1);viewResults();}}><Ikon n="left" s={16}/></button>
              <button aria-label="Berikutnya" disabled={start+pageSize>=shown.length} onClick={()=>{setPage(page+1);viewResults();}}><Ikon n="right" s={16}/></button></div></div>}
          </>}
      </section>
      <p className={s.hint}>“Siap” berarti nama file mengikuti format dan nomor karyawan unik. Periksa hak akses penerima sebelum membagikan link. Unduh hasil sebelum menutup atau memuat ulang tab.</p>
      <TautanLayanan />
    </main><NavPublik/>
  </>;
}
