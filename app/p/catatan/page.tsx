"use client";

import { KolomCari } from "@/components/KolomCari";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PBand } from "@/components/ShellPengurus";
import { BelumSiap } from "@/components/CatatanInternal";
import { sb } from "@/lib/supabase/client";
import { useOrg } from "@/lib/data";
import { tglID } from "@/lib/fmt";
import { siapkanPdf, pdfCatatanInternal, unduhPdf } from "@/lib/pdf";
import { STATUS, PRIORITAS, GRUP, grup, ambilCI, waktuWib, type Kategori, type Kasus, type Entri } from "@/lib/catatanInternal";

type Staf=Pick<Kasus,"no_staff"|"nama"|"dept">;
const tautan=(id:string)=>"/p/catatan?id="+id;
const hari=()=>new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Jakarta"});

function FormCatatan({k,staf,kategori,selesai}:{
  k?:Kasus;staf:Staf;kategori:Kategori[];selesai:(id:string)=>void;
}){
  const [kelompok,pilih]=useState("");
  const [cari,cariKat]=useState("");
  const [sibuk,tunggu]=useState(false);
  const [error,gagal]=useState("");
  const aktif=kategori.filter(x=>x.aktif);
  const opsi=aktif.filter(x=>x.kelompok===kelompok && x.nama.toLowerCase().includes(cari.trim().toLowerCase()));
  async function simpan(form:HTMLFormElement){
    if(sibuk)return;
    const p=Object.fromEntries(new FormData(form));
    if(!String(k?p.tindakan:p.kronologi).trim() || (!k && !String(p.judul).trim())){
      gagal("Lengkapi isian wajib.");return;
    }
    tunggu(true);gagal("");
    try{
      const {data,error}=await sb().rpc("ci_catat",{p:{...p,...(k?{kasus:k.id}:{no_staff:staf.no_staff})}});
      if(error || !data)throw new Error();
      selesai(String(data));
    }catch{gagal("Belum dapat memastikan penyimpanan. Cek koneksi dan riwayat sebelum mencoba lagi.");tunggu(false)}
  }
  return <form className="card form" onSubmit={e=>{e.preventDefault();void simpan(e.currentTarget)}}>
    <h2>{k?"Tambah tindak lanjut":"Catatan internal baru"}</h2>
    {!k && <>
      <p><b>{staf.nama}</b> · {staf.no_staff} · {staf.dept || "-"}</p>
      <label className="fld">Tanggal kejadian<input type="date" name="tgl" defaultValue={hari()} max={hari()} required/></label>
      <label className="fld">Kelompok<select value={kelompok} onChange={e=>{pilih(e.target.value);cariKat("")}} required>
        <option value="">Pilih kelompok</option>
        {[...new Set(aktif.map(x=>x.kelompok))].map(g=><option key={g}>{g}</option>)}
      </select></label>
      {kelompok && <div className="fld"><label htmlFor="filter-kategori">Cari kategori</label><KolomCari label="Cari kategori" className="sisip"><input enterKeyHint="search" id="filter-kategori" type="search" value={cari} onChange={e=>cariKat(e.target.value)} placeholder="Misalnya Laka Kerja"/></KolomCari></div>}
      <label className="fld">Kategori<select key={kelompok+cari} name="kategori" defaultValue="" required>
        <option value="">{kelompok&&!opsi.length?"Tidak ada hasil":"Pilih kategori"}</option>
        {opsi.map(x=><option key={x.id} value={x.id}>{x.nama}</option>)}
      </select></label>
      <label className="fld">Prioritas<select name="prioritas" defaultValue="Sedang">{PRIORITAS.map(v=><option key={v}>{v}</option>)}</select></label>
      <label className="fld">Judul permasalahan<input name="judul" required maxLength={160}/></label>
      <label className="fld">Kronologi<textarea name="kronologi" required rows={5} maxLength={6000}/></label>
    </>}
    <label className="fld">Status penanganan<select name="status" defaultValue={k?.status || "Baru"}>
      {STATUS.map(v=><option key={v}>{v}</option>)}
    </select></label>
    <label className="fld">Tindak lanjut{k?"":" (opsional)"}<textarea name="tindakan" required={!!k} rows={4} maxLength={6000}/></label>
    <label className="fld">Hasil penyelesaian (opsional)<textarea name="hasil" rows={3} maxLength={6000}/></label>
    <small>Semua pengurus dapat membaca catatan ini. Nama dan waktu dicatat otomatis. Setelah disimpan, koreksi hanya melalui tindak lanjut baru.</small>
    {error && <p className="err" role="alert">{error}</p>}
    <button className="btn p" disabled={sibuk}>{sibuk?"Menyimpan…":k?"Simpan tindak lanjut":"Simpan catatan internal"}</button>
  </form>;
}

function Detail({k,kat}:{k:Kasus;kat?:Kategori}){
  const {org}=useOrg();
  const [log,set]=useState<Entri[]>([]);
  const [versi,muat]=useState(0);
  const [error,gagal]=useState(false);
  const [pdf,tunggu]=useState(false);
  const [pesan,info]=useState("");
  useEffect(()=>{
    let hidup=true;
    ambilCI<Entri>("ci_riwayat","*",undefined,k.id).then(r=>{if(hidup)set(r)}).catch(()=>{if(hidup)gagal(true)});
    return ()=>{hidup=false};
  },[k.id,versi]);
  const status=log.at(-1)?.status || k.status;
  async function unduh(){
    tunggu(true);
    try{
      await siapkanPdf();
      unduhPdf(pdfCatatanInternal(org,{...k,status},kat,log),"Catatan-"+k.nomor.replaceAll("/","-")+".pdf");
    }catch{info("PDF belum dapat dibuat. Silakan coba lagi.")}
    finally{tunggu(false)}
  }
  if(error)return <BelumSiap/>;
  return <>
    <section className="card" style={{overflowWrap:"anywhere"}}>
      <div className="row-h"><b>{k.nomor}</b><button className="btn s" disabled={!log.length||pdf} onClick={unduh}>{pdf?"Menyiapkan…":"Unduh PDF"}</button></div>
      <h2>{k.judul}</h2>
      <div>{k.nama} · {k.no_staff} · {k.dept}</div>
      <small>{tglID(k.tgl)} · {kat?.kelompok} · {kat?.nama}</small>
      <div>Prioritas {k.prioritas} · {status}</div>
      <Link href={"/p/catatan?staf="+encodeURIComponent(k.no_staff)}>Riwayat karyawan</Link>
    </section>
    {!log.length && <p>Memuat riwayat…</p>}
    {log.map((e,i)=><section className="card" key={e.id} style={{overflowWrap:"anywhere"}}>
      <h2>{i?"Tindak lanjut "+i:"Catatan awal"} · {e.status}</h2>
      <small>{e.petugas} · {waktuWib(e.waktu)}</small>
      {[["Kronologi",e.kronologi],["Tindakan",e.tindakan],["Hasil",e.hasil]].map(([label,isi])=>isi &&
        <div key={label}><b>{label}</b><p style={{whiteSpace:"pre-wrap"}}>{isi}</p></div>)}
    </section>)}
    {pesan && <p role="status">{pesan}</p>}
    {!!log.length && <FormCatatan k={{...k,status}} staf={k} kategori={[]} selesai={()=>{
      set([]);muat(v=>v+1);info("Tindak lanjut tersimpan.");
    }}/>}
  </>;
}

function Daftar({list,kategori,awal}:{list:Kasus[];kategori:Kategori[];awal:string}){
  const [q,cari]=useState("");
  const [kat,pilih]=useState("");
  const [dept,departemen]=useState("");
  const [status,ubah]=useState(awal);
  const [dari,mulai]=useState("");
  const [sampai,akhir]=useState("");
  const [limit,tambah]=useState(25);
  const peta=new Map(kategori.map(v=>[v.id,v]));
  const hasil=list.filter(k=>
    (!kat||k.kategori===kat) && (!dept||k.dept===dept) &&
    (!status||status===k.status||status==="g"+grup(k.status)) &&
    (!dari||k.tgl>=dari) && (!sampai||k.tgl<=sampai) &&
    [k.nomor,k.nama,k.no_staff,k.judul].join(" ").toLowerCase().includes(q.trim().toLowerCase()));
  return <>
    <section className="card form">
      <div className="fld"><label htmlFor="filter-catatan">Cari catatan</label><KolomCari label="Cari catatan" className="sisip"><input enterKeyHint="search" id="filter-catatan" type="search" value={q} onChange={e=>cari(e.target.value)} placeholder="Nama, no. staf, registrasi atau judul"/></KolomCari></div>
      <div className="two">
        <label className="fld">Tanggal kejadian dari<input type="date" value={dari} onChange={e=>mulai(e.target.value)}/></label>
        <label className="fld">Sampai<input type="date" value={sampai} onChange={e=>akhir(e.target.value)}/></label>
      </div>
      <label className="fld">Departemen<select value={dept} onChange={e=>departemen(e.target.value)}>
        <option value="">Semua departemen</option>{[...new Set(list.map(k=>k.dept))].sort().map(v=><option key={v}>{v}</option>)}
      </select></label>
      <label className="fld">Kategori<select value={kat} onChange={e=>pilih(e.target.value)}>
        <option value="">Semua kategori</option>{kategori.map(v=><option key={v.id} value={v.id}>{v.nama}</option>)}
      </select></label>
      <label className="fld">Status<select value={status} onChange={e=>ubah(e.target.value)}>
        <option value="">Semua status</option>
        {GRUP.map((v,i)=><option key={v} value={"g"+i}>Kelompok · {v}</option>)}
        {STATUS.map(v=><option key={v}>{v}</option>)}
      </select></label>
      <div className="row-h"><b>{hasil.length} catatan</b>
        <button className="btn s" onClick={()=>{cari("");pilih("");departemen("");ubah("");mulai("");akhir("");tambah(25)}}>Hapus filter</button>
      </div>
    </section>
    {hasil.map((k,i)=>i<limit && <Link key={k.id} href={tautan(k.id)} className="card" style={{overflowWrap:"anywhere",color:"var(--ink)"}}>
      <div className="row-h"><small>{k.nomor}</small><b style={{color:"var(--red2)"}}>{k.status}</b></div>
      <h2>{k.judul}</h2>
      <div>{k.nama} · {k.no_staff} · {k.dept}</div>
      <small>{tglID(k.tgl)} · {peta.get(k.kategori)?.nama} · {k.prioritas}</small>
    </Link>)}
    {hasil.length>limit && <button className="btn" onClick={()=>tambah(n=>n+25)}>Tampilkan lagi</button>}
  </>;
}

function Isi(){
  const sp=useSearchParams();
  const router=useRouter();
  const baru=sp.get("baru")||"", no=sp.get("staf")||"", id=sp.get("id")||"";
  const [staf,setStaf]=useState<Staf|null>(null);
  const [kategori,setKat]=useState<Kategori[]>([]);
  const [list,setList]=useState<Kasus[]|null>(null);
  const [error,gagal]=useState(false);
  useEffect(()=>{
    let hidup=true;
    async function muat(){
      const kat=await ambilCI<Kategori>("ci_kategori","*");
      if(!kat.length)throw new Error();
      let rows:Kasus[]=[];
      if(baru){
        const {data,error}=await sb().from("karyawan").select("no_staff,nama,dept").eq("no_staff",baru).single();
        if(error||!data)throw new Error();
        if(hidup)setStaf(data as Staf);
      }else if(id){
        const {data,error}=await sb().from("ci_kasus").select("*").eq("id",id).single();
        if(error||!data)throw new Error();
        rows=[data as Kasus];
      }else rows=await ambilCI<Kasus>("ci_kasus","*",no);
      if(hidup){setKat(kat);setList(rows)}
    }
    muat().catch(()=>{if(hidup)gagal(true)});
    return ()=>{hidup=false};
  },[baru,id,no]);
  return <>
    <div className="row-h">
      <Link href="/p/catatan">Semua catatan</Link>
      <Link className="btn s" href="/p/karyawan">Pilih karyawan</Link>
    </div>
    {error ? <BelumSiap/> : !list ? <p>Memuat…</p> : staf ?
      <FormCatatan staf={staf} kategori={kategori} selesai={v=>router.replace(tautan(v))}/> :
      id ? <Detail k={list[0]} kat={kategori.find(v=>v.id===list[0].kategori)}/> :
      <>
        {no ? <h2>Riwayat · {list[0]?.nama} ({no})</h2> :
          <small>Untuk mencatat kasus baru, pilih karyawan lalu tekan Catat Internal.</small>}
        <Daftar list={list} kategori={kategori} awal={sp.has("grup")?"g"+sp.get("grup"):""}/>
      </>}
  </>;
}

function Panel(){
  const sp=useSearchParams();
  return <Isi key={sp.toString()}/>;
}

export default function Catatan(){
  return <>
    <PBand judul="Catatan Internal" sub="Khusus pengurus SBTP–FSBI"/>
    <main className="page" style={{maxWidth:820}}>
      <Suspense fallback={<p>Memuat…</p>}><Panel/></Suspense>
    </main>
  </>;
}
