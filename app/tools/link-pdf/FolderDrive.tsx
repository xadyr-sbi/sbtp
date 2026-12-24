import { KolomCari } from "@/components/KolomCari";
import Script from "next/script";
import {useEffect,useRef,useState} from "react";
import {Ikon} from "@/components/ui";
import {authorize,clientId,folders,scanFolder,type Scan} from "./drive";
import {parseFolder,type Folder,type RecordPDF} from "./model";
import {bantuan} from "./bantuan";
import s from "./generator.module.css";

type Props={initial:string; onImport:(docs:RecordPDF[],source:string)=>void; onPaste:()=>void};
const message=(e:unknown)=>e instanceof Error && !(e instanceof TypeError)?e.message:"Koneksi terputus. Periksa internet Anda lalu coba lagi.";
const nomor=(n:number)=>n.toLocaleString("id-ID");

export default function FolderDrive({initial,onImport,onPaste}:Props){
  const [url,setUrl]=useState(initial);
  const [picked,setPicked]=useState<Folder|null>(null);
  const current=picked||parseFolder(url);
  const [code,setCode]=useState("");
  const [copied,setCopied]=useState(false);
  const [err,setErr]=useState("");
  const [loaded,setLoaded]=useState(false);
  const [connected,setConnected]=useState(false);
  const [busy,setBusy]=useState("");
  const [query,setQuery]=useState("");
  const [open,setOpen]=useState(false);
  const [result,setResult]=useState<Awaited<ReturnType<typeof folders>>|null>(null);
  const [progress,setProgress]=useState("");
  const [paused,setPaused]=useState(false);
  const auth=useRef<Awaited<ReturnType<typeof authorize>>|null>(null);
  const abort=useRef<AbortController|null>(null);
  const job=useRef<Scan|null>(null);
  const timeout=useRef<ReturnType<typeof setTimeout>|null>(null);
  const script=useRef<HTMLTextAreaElement>(null);
  function stop(){
    abort.current?.abort();abort.current=null;
    auth.current=null;
    if(timeout.current)clearTimeout(timeout.current);
  }
  useEffect(()=>()=>{stop();job.current=null;},[]);
  function disconnect(){
    stop();job.current=null;
    setOpen(false);setConnected(false);setBusy("");setResult(null);setPaused(false);
    setProgress("");setUrl("");setPicked(null);setErr("");setQuery("");
  }
  function reset(){
    job.current=null;setPaused(false);setProgress("");setErr("");setCode("");setCopied(false);
  }
  async function connect(){
    const control=new AbortController();
    abort.current=control; setBusy("auth");setErr("");
    try{
      const response=await authorize();
      if(control.signal.aborted)return;
      auth.current=response;setConnected(true);setCode("");
      timeout.current=setTimeout(()=>{
        auth.current=null;setConnected(false);setOpen(false);setResult(null);
      },Math.max(1,response.until-Date.now()));
    }catch(e){if(!control.signal.aborted)setErr(message(e));}
    finally{if(!control.signal.aborted)setBusy("");}
  }
  function checkSession(e:unknown){
    if(message(e).includes("Sesi Google")){
      auth.current=null;setConnected(false);setOpen(false);setResult(null);
      if(timeout.current)clearTimeout(timeout.current);
    }
  }
  async function choose(next=""){
    if(!auth.current)return;
    const control=new AbortController();abort.current=control;
    setBusy("search");setOpen(true);setErr("");if(!next)setResult(null);
    try{
      const found=await folders(auth.current.token,control.signal,query,next);
      if(!control.signal.aborted)setResult(found);
    }catch(e){if(!control.signal.aborted){checkSession(e);setErr(message(e));}}
    finally{if(!control.signal.aborted)setBusy("");}
  }
  async function run(resume=false){
    if(!auth.current||!current)return;
    const scan:Scan=resume&&job.current?job.current:{folder:current,next:"",pages:0,docs:new Map()};
    job.current=scan;
    const control=new AbortController();abort.current=control;
    setBusy("scan");setErr("");setOpen(false);setPaused(false);setProgress("Membaca folder…");
    try{
      await scanFolder(auth.current.token,control.signal,scan,()=>{
        if(!control.signal.aborted)setProgress(nomor(scan.docs.size)+" PDF terbaca dari "+nomor(scan.pages)+" halaman Drive.");
      });
      if(control.signal.aborted)return;
      setProgress("");job.current=null;
      if(!scan.docs.size){setErr("Tidak ada PDF di folder ini. Pilih subfoldernya jika diperlukan.");return;}
      setPicked(scan.folder);
      onImport([...scan.docs.values()],scan.folder.title||"Google Drive");
    }catch(e){
      if(control.signal.aborted)return;
      checkSession(e);
      setErr(message(e));setPaused(!!scan.pages);setProgress(scan.pages?nomor(scan.docs.size)+" PDF tersimpan sementara di tab ini.":"");
    }finally{if(!control.signal.aborted)setBusy("");}
  }
  function pause(){
    abort.current?.abort();setBusy("");setPaused(!!job.current);setProgress("Dijeda setelah "+nomor(job.current?.docs.size||0)+" PDF.");
  }
  async function copy(){
    try{await navigator.clipboard.writeText(code);setCopied(true);}
    catch{script.current?.focus();script.current?.select();setErr("Salin teks yang dipilih secara manual.");}
  }
  const scriptButton = (
        <button className={s.primary} onClick={()=>{if(!current){setErr("Tempel link folder dari drive.google.com, bukan link satu file.");return;}setErr("");setCode(bantuan(current));}}>Siapkan skrip</button>
  );
  return <div className={s.stack}>
    {clientId&&<>
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onReady={()=>setLoaded(true)} onError={()=>setErr("Google tidak dapat dimuat. Gunakan Salin dari Drive.")}/>
      <div className={s.line}>
        {connected?<><b className={s.green}>Drive terhubung</b><button onClick={disconnect}>Putuskan sesi</button></>:
          <><p className={s.hint}>Izin Google mencakup metadata semua file di Drive Anda. Alat ini membaca daftar folder serta nama dan link PDF, tanpa mengunduh isi PDF.</p>
          <button className={s.primary} onClick={connect} disabled={!loaded||!!busy}>{busy==="auth"?"Menunggu Google…":"Hubungkan Google Drive"}</button></>}
      </div>
    </>}
    {!clientId&&<p>Untuk ribuan PDF, buat daftar di akun Google Anda dengan Apps Script. Anda cukup memasang skrip sekali untuk folder ini. Koneksi langsung situs ke akun Google belum aktif.</p>}
    <label className={s.label} htmlFor="drive-folder">Folder Google Drive</label>
    <div className={s.line}>
      <input id="drive-folder" aria-label="Link folder Google Drive" className={s.grow} type="text" disabled={!!busy} value={picked?.title||url} autoComplete="off" spellCheck={false} placeholder="Tempel link folder Google Drive"
        onChange={e=>{reset();setPicked(null);setUrl(e.target.value);}}/>
      {connected&&<button disabled={!!busy} onClick={()=>open?setOpen(false):choose()}>{open?"Tutup":"Pilih folder"}</button>}
      {clientId?<button disabled={!connected||!!busy||!current} className={s.primary} onClick={()=>run()}><Ikon n="down" s={17}/>{paused?"Mulai ulang":"Ambil dari Drive"}</button>:
        scriptButton}
    </div>
    <p className={s.hint}>Hanya PDF langsung di folder yang dipilih. Subfolder tidak ikut dibaca.</p>
    {clientId&&url&&!current&&<p role="alert" className={s.warn}>Masukkan link folder Google Drive yang valid.</p>}
    {open&&<div className={s.picker}>
      <form className={s.line} onSubmit={e=>{e.preventDefault();if(!busy)void choose();}}>
        <KolomCari label="Cari folder" submit disabled={!!busy} className={"sisip " + s.grow}><input enterKeyHint="search" aria-label="Cari folder" placeholder="Cari nama folder" value={query} onChange={e=>{setQuery(e.target.value);setResult(null);}} disabled={!!busy}/></KolomCari>
      </form>
      {busy==="search"&&<p>Mencari folder…</p>}
      {result?.items.map(f=><button className={s.folder} key={f.id} onClick={()=>{reset();setPicked(f);setUrl("");setOpen(false);}} disabled={!!busy}><Ikon n="doc" s={17}/>{f.title} <small>…{f.id.slice(-6)}</small></button>)}
      {result&&(!result.items.length||result.partial)&&<p className={s.hint}>Jika folder tidak muncul, tempel link folder.</p>}
      {result?.next&&<button onClick={()=>choose(result.next)} disabled={!!busy}>Folder berikutnya</button>}
    </div>}
    {progress&&<div className={s.line}><span role="status">{progress}</span>
      {busy==="scan"&&<button onClick={pause}>Jeda</button>}
      {paused&&<button disabled={!connected||!!busy} onClick={()=>run(true)}>Lanjutkan</button>}
    </div>}
    {err&&<p role="alert" className={s.warn}>{err}</p>}
    {connected&&err&&open&&<p className={s.hint}>Jika pencarian folder gagal, salin link folder dari Google Drive, tempel di kolom atas lalu klik Ambil dari Drive.</p>}
    {clientId&&!busy&&<div className={s.line}>
      <span className={s.hint}>{connected?"Alternatif jika koneksi gagal. Gunakan link folder untuk membuat daftar lewat Apps Script.":"Akun belum mendapat akses Google? Tempel link folder di atas untuk menggunakan Apps Script."}</span>
      {scriptButton}
    </div>}
    {code&&<div className={s.picker}>
      <h3>Ambil daftar PDF lewat Google Apps Script</h3>
      <ol className={s.steps}>
        <li>Periksa dan salin skrip di bawah. Buka <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener noreferrer">proyek Google Apps Script baru</a> di akun yang punya akses folder.</li>
        <li>Ganti isi Code.gs dengan skrip ini. Simpan, pilih <b>daftarPDF</b>, lalu klik <b>Jalankan</b>. Tinjau izin Google untuk membaca Drive dan membuat spreadsheet. Tidak perlu deploy.</li>
        <li>Buka link spreadsheet di log eksekusi setelah muncul “Selesai”. Jika proses dijeda, jalankan lagi di proyek yang sama.</li>
        <li>Salin kedua kolom yang terisi, lalu tempel ke alat ini. Jaga privasi spreadsheet karena memuat nama dan link dokumen.</li>
      </ol>
      <details><summary>Lihat skrip untuk folder ini</summary><textarea aria-label="Skrip Google" readOnly ref={script} rows={9} value={code}/></details>
      <div className={s.line}><button onClick={copy} className={s.primary}><Ikon n="copy" s={16}/>{copied?"Skrip tersalin":"Salin skrip"}</button>
        <button onClick={onPaste}>Tempel hasil</button></div>
    </div>}
  </div>;
}
