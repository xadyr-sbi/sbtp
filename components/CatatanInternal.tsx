"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { sb } from "@/lib/supabase/client";
import { Ikon, toast } from "@/components/ui";
import { useOrg } from "@/lib/data";
import { ambilCI, type Entri, GRUP, grup, type Kategori, type Kasus } from "@/lib/catatanInternal";

export function BelumSiap(){
  return <p role="alert">Data internal belum bisa dimuat. Periksa koneksi dan <Link href="/p/pengaturan#database">migrasi 033 di Pengaturan</Link>.</p>;
}

export function StatistikCI(){
  const {org}=useOrg();
  const [unduh,tunggu]=useState<number|null>(null);
  async function simpan(i:number){
    if(unduh!==null)return;
    tunggu(i);
    try{
      const [semua,kategori,pdf]=await Promise.all([
        ambilCI<Kasus>("ci_kasus","*"),
        ambilCI<Kategori>("ci_kategori","*"),
        import("@/lib/pdf"),
      ]);
      const kasus=semua.filter(k=>grup(k.status)===i);
      set(GRUP.map((_,n)=>semua.filter(k=>grup(k.status)===n).length));
      if(!kasus.length){toast("Tidak ada catatan untuk status ini.");return}
      const log=new Map<string,Entri[]>();
      for(let j=0;j<kasus.length;j+=20){
        const ids=kasus.slice(j,j+20).map(k=>k.id);
        for(let offset=0;;offset+=500){
          const {data,error}=await sb().from("ci_riwayat")
            .select("id,kasus,petugas,waktu,status,kronologi,tindakan,hasil")
            .in("kasus",ids).order("id").range(offset,offset+499);
          if(error||!data)throw new Error();
          for(const e of data as (Entri & {kasus:string})[]){
            if(!log.has(e.kasus))log.set(e.kasus,[]);
            log.get(e.kasus)!.push(e);
          }
          if(data.length<500)break;
        }
      }
      if(kasus.some(k=>log.get(k.id)?.at(-1)?.status!==k.status)){
        toast("Riwayat belum lengkap atau status berubah. Silakan unduh ulang.");return;
      }
      await pdf.siapkanPdf();
      pdf.unduhPdf(pdf.pdfDaftarInternal(org,GRUP[i],kasus,kategori,log),"Catatan Internal - "+GRUP[i]+".pdf");
    }catch{toast("PDF gagal dibuat. Periksa koneksi dan coba lagi.")}
    finally{tunggu(null)}
  }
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
        <div className="stat" key={label} style={{display:"grid",gap:8,minWidth:0}}>
          <Link href={"/p/catatan?grup="+i}><b>{angka[i]}</b><span>{label}</span></Link>
          <button type="button" className="btn s" aria-label={"Unduh PDF "+label}
            disabled={!angka[i] || unduh!==null} onClick={()=>simpan(i)}
            style={{padding:"0 4px",gap:4,fontSize:12,minHeight:36,opacity:angka[i]?1:0.5}}>
            <Ikon n="down" s={15}/>{unduh===i?"Menyiapkan…":"Unduh PDF"}
          </button>
        </div>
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
