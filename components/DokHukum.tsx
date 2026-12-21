"use client";
import {useEffect,useState} from "react";
import {sb} from "@/lib/supabase/client";
import {koreksi} from "@/lib/mesinHukum";
import {istilahCari} from "@/lib/hukum";

type Doc={id:string;judul:string;sumber:string;isi:string;akses:string;status:string};
const table='fsbi_hukum_ai';
const cloud=process.env.NEXT_PUBLIC_HUKUM_DB==="1";
const kosong={id:"",judul:"",sumber:"",isi:"",akses:"pengurus",status:"draf"};
type Reader=(f:File)=>Promise<string>;
async function extract(f:File){
 const win=window as Window & {fsbiExtract?:Reader};
 if(!win.fsbiExtract)await new Promise<void>((ok,fail)=>{
  const s=document.createElement('script');s.type='module';s.src='/k-ai/extract.mjs';
  s.onload=()=>ok();s.onerror=()=>fail(Error('Pembaca dokumen gagal dimuat.'));document.head.appendChild(s);
 });
 return win.fsbiExtract!(f);
}
export default function DokHukum({admin=false,q=""}:{admin?:boolean;q?:string}){
 const [docs,setDocs]=useState<Doc[]>([]),[form,set]=useState<Doc>(kosong);
 const [msg,note]=useState(""),[busy,wait]=useState(false),[review,check]=useState(false);
 useEffect(()=>{
  let active=true;
  if(!cloud)return;
  let seq=0;
  async function read(){
   const n=++seq;
   let req=sb().from(table).select('*').order('dibuat',{ascending:false});
   if(!admin)req=req.eq('status','terbit');
   const {data,error}=await req;
   if(!active||seq!==n)return;
   setDocs((data||[]) as Doc[]);
   if(error)note('Gagal membaca koleksi. Periksa koneksi, SQL dan izin akun.');
  }
  const {data:sub}=sb().auth.onAuthStateChange(()=>{setDocs([]);seq++;setTimeout(()=>{if(active)void read()},0)});
  void read();
  return ()=>{active=false;sub.subscription.unsubscribe()};
 },[admin]);
 async function save(status:string){
  if(!admin||!cloud||busy)return;
  if(!form.judul.trim()||!form.sumber.trim()||!form.isi.trim()||form.isi.length>500000)return note('Lengkapi semua kolom. Batas teks 500.000 karakter.');
  if(status==='terbit'&&(!review||!form.id))return;
  const {id,...body}={...form,status};
  wait(true);
  try{
   const t=sb().from(table);
   const {data,error}=await (id?t.update(body).eq('id',id):t.insert(body)).select().single();
   if(error)throw error;
   const row=data as Doc;
   setDocs([row,...docs.filter(x=>x.id!==row.id)]);set(row);check(false);note('Tersimpan • '+status);
  }catch{note('Gagal menyimpan. Periksa izin, ukuran teks dan ruang penyimpanan.')}finally{wait(false)}
 }
 function change(part:Partial<Doc>){check(false);set(old=>({...old,...part}));note("")}
 if(!cloud)return admin?<p>Aktifkan database hukum sesuai panduan.</p>:null;
 const terms=istilahCari(koreksi(q)).filter(t=>t.length>=3);
 const matches=docs.filter(d=>d.status==='terbit'&&(!q.trim()||terms.some(t=>(d.judul+' '+d.isi).toLowerCase().includes(t))));
 return <>
 {q.trim()&&matches.length>0&&<section className="card"><h2>Referensi pengurus • kata kunci</h2>{matches.map(d=><details key={d.id}><summary>{d.judul} · {d.akses}</summary><p>{d.sumber}</p><div style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",maxHeight:320,overflow:"auto"}}>{d.isi}</div></details>)}</section>}
 {msg&&<p role="status">{msg}</p>}
 {admin&&<details className="card" open={admin||undefined}>
 <summary style={{cursor:"pointer"}}><b>Kelola referensi hukum</b> · {docs.length}</summary>
 <p className="hint">Hanya teks yang disimpan. Gunakan PDF teks, DOCX atau TXT, maks. 12 MB. Periksa hasil ekstraksi.</p>
 <fieldset disabled={busy} style={{border:0,padding:0,display:"grid",gap:12}}>
 <select aria-label="Pilih dokumen" value={form.id} onChange={e=>change(docs.find(d=>d.id===e.target.value)||kosong)}><option value="">+ Dokumen baru</option>{docs.map(d=><option key={d.id} value={d.id}>{d.status} · {d.judul}</option>)}</select>
 <input type="file" aria-label="Berkas hukum" accept=".pdf,.docx,.txt" onChange={async e=>{
 const f=e.target.files?.[0];e.target.value="";if(!f)return;
 wait(true);note("Membaca dokumen…");
 try{const isi=(await extract(f)).replace(/\u0000/g,"").trim();if(!isi||isi.length>500000)throw Error('Tidak ada teks atau terlalu panjang. Gunakan OCR untuk hasil pindai, atau bagi dokumen.');
 change({...kosong,judul:f.name.slice(0,160),isi});note("Periksa kembali teks dan nomor pasal.");
 }catch(err){note(err instanceof Error?err.message:"Dokumen tidak terbaca.")}finally{wait(false)}
 }}/>
 <input placeholder="Nomor dan judul peraturan" maxLength={160} value={form.judul} onChange={e=>change({judul:e.target.value})}/>
 <input placeholder="Tautan resmi atau nomor arsip" maxLength={500} value={form.sumber} onChange={e=>change({sumber:e.target.value})}/>
 <textarea placeholder="Tempel teks pasal atau perbaiki hasil ekstraksi" rows={7} maxLength={500000} value={form.isi} onChange={e=>change({isi:e.target.value})}/>
 <label>Pembaca <select value={form.akses} onChange={e=>change({akses:e.target.value})}><option value="pengurus">Pengurus saja</option><option value="anggota">Anggota dan pengurus</option><option value="publik">Publik</option></select></label>
 <button className="btn s" onClick={()=>save("draf")}>Simpan draf{form.status==="terbit"?" dan tarik dari pencarian":""}</button>
 {form.id&&<><label><input type="checkbox" checked={review} onChange={e=>check(e.target.checked)}/> Saya sudah memeriksa teks, sumber, status berlaku dan pembaca.</label>
 <button disabled={!review} className="btn p" onClick={()=>save("terbit")}>Terbitkan untuk {form.akses}</button>
 <button className="btn s" onClick={()=>save("arsip")}>Arsipkan</button></>}
 </fieldset></details>}
 </>;
}
