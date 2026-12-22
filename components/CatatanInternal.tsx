"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { sb } from "@/lib/supabase/client";
import { ambilCI, GRUP, grup, type Kategori, type Kasus } from "@/lib/catatanInternal";

export function BelumSiap(){
  return <p role="alert">Data internal belum bisa dimuat. Periksa koneksi dan <Link href="/p/pengaturan#database">migrasi 033 di Pengaturan</Link>.</p>;
}

export function StatistikCI(){
  const [angka,set]=useState<number[]|null>(null);
  useEffect(()=>{
    ambilCI<Pick<Kasus,"status">>("ci_kasus","status").then(rows=>{
      const total=[0,0,0,0];
      for(const r of rows) total[grup(r.status)]++;
      set(total);
    }).catch(()=>set([]));
  },[]);
  return <section className="card">
    <div className="row-h"><h2>Catatan internal</h2><Link href="/p/catatan">Lihat semua</Link></div>
    {!angka ? <small>Memuat statistik…</small> : !angka.length ? <BelumSiap/> :
      <div className="grid2 grid4">{GRUP.map((label,i)=>
        <Link className="stat" key={label} href={"/p/catatan?grup="+i}><b>{angka[i]}</b><span>{label}</span></Link>
      )}</div>}
    <small className="hint">Khusus pengurus. Selesai mencakup kasus yang ditutup.</small>
  </section>;
}

export function RiwayatStaf({no}:{no:string}){
  const [list,set]=useState<Kasus[]|null>(null);
  const [gagal,err]=useState(false);
  useEffect(()=>{
    let hidup=true;
    ambilCI<Kasus>("ci_kasus","id,nomor,judul,status",no).then(r=>{if(hidup)set(r)}).catch(()=>{if(hidup)err(true)});
    return ()=>{hidup=false};
  },[no]);
  return <section className="dl-grup">
    <h3>Catatan internal pengurus {list && "("+list.length+")"}</h3>
    {gagal ? <BelumSiap/> : !list ? "Memuat…" : !list.length ? <small>Belum ada catatan internal.</small> :
      list.slice(0,3).map(k=><p key={k.id}><Link href={"/p/catatan?id="+k.id}>{k.nomor} · {k.judul}</Link> · {k.status}</p>)}
    {!!list?.length && <Link href={"/p/catatan?staf="+encodeURIComponent(no)}>Semua riwayat karyawan ini →</Link>}
  </section>;
}

export function KelolaKategori(){
  const [daftar,set]=useState<Kategori[]>([]);
  const [pesan,info]=useState("");
  const [sibuk,tunggu]=useState(false);
  const [versi,refresh]=useState(0);
  useEffect(()=>{
    ambilCI<Kategori>("ci_kategori","*").then(set).catch(()=>set([]));
  },[versi]);
  const kelompok=[...new Set(daftar.map(k=>k.kelompok))];
  async function simpan(k?:Kategori,form?:HTMLFormElement){
    if(sibuk)return;
    tunggu(true);info("");
    try{
      const fd=form?new FormData(form):null;
      const tabel=sb().from("ci_kategori");
      const q=k?tabel.update({aktif:!k.aktif}).eq("id",k.id):
        tabel.insert({kelompok:String(fd?.get("kelompok")),nama:String(fd?.get("nama")).trim()});
      const {error}=await q.select("id").single();
      if(error){info(error.code==="23505"?"Kategori sudah ada.":"Gagal menyimpan kategori.");return}
      form?.reset();refresh(v=>v+1);info("Kategori tersimpan.");
    }catch{info("Periksa koneksi internet.")}
    finally{tunggu(false)}
  }
  return <details className="card" id="kategori-internal" onToggle={e=>{if(e.currentTarget.open)refresh(v=>v+1)}}>
    <summary style={{cursor:"pointer",fontWeight:600}}>Kategori Catatan Internal</summary>
    <p className="hint">Kategori yang dinonaktifkan tetap tercantum pada riwayat sebelumnya.</p>
    {!daftar.length ? <BelumSiap/> : <>
      <form className="form" onSubmit={e=>{e.preventDefault();void simpan(undefined,e.currentTarget)}}>
        <label className="fld">Kelompok<select name="kelompok">{kelompok.map(g=><option key={g}>{g}</option>)}</select></label>
        <label className="fld">Kategori baru<input name="nama" maxLength={100} required/></label>
        <button className="btn p" disabled={sibuk}>Tambah kategori</button>
      </form>
      <p role="status">{pesan}</p>
      {kelompok.map(g=><details key={g} style={{paddingBlock:8}}>
        <summary style={{cursor:"pointer"}}>{g}</summary>
        {daftar.filter(k=>k.kelompok===g).map(k=><div className="row-h" key={k.id} style={{paddingBlock:5}}>
          <span style={{overflowWrap:"anywhere"}}>{k.nama}{!k.aktif && " (nonaktif)"}</span>
          <button className="btn s" disabled={sibuk} onClick={()=>simpan(k)}>{k.aktif?"Nonaktifkan":"Aktifkan"}</button>
        </div>)}
      </details>)}
    </>}
  </details>;
}
