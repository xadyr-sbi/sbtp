"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PBand } from "@/components/ShellPengurus";
import { Ikon } from "@/components/ui";
import { addEntry, calculate, kinds, label, num, pct, rp, saveFile, type Kind, type Project, type RecordItem } from "./model";
import { projects, read, restore, write, type Summary } from "./arsip";
import { EntryForm, Evidence, PlanForm } from "./forms";
import s from "./usaha.module.css";

const tabs=["Ringkasan","Proposal","Pemodal","Kas","Produksi","Bagi hasil","Bukti"] as const;
type Tab=typeof tabs[number];
const section=(kind:Kind):Tab=>kind==="Pendapatan"||kind==="Pengeluaran"?"Kas":kind;
const help:Record<Tab,string>={
  Ringkasan:"",Proposal:"",Pemodal:"Setiap orang mendapat bagian sama dari porsi pemodal, berapa pun setorannya.",
  Kas:"Catat penjualan dan biaya usaha. Jangan masukkan setoran modal atau pembagian laba sebagai transaksi kas di sini.",
  Produksi:"Masukkan produk jadi dan bukti kegiatan. Penjualan dicatat terpisah di Kas.",
  "Bagi hasil":"",Bukti:"Bukti dilampirkan saat menambah atau mengedit pemodal, transaksi kas, dan hasil produksi."
};
const example:Project={
  id:"contoh",revision:0,
  plan:{title:"Katering Madiun",owner:"Tim Dapur",period:"Januari 2027",description:"Menyiapkan paket makan siang untuk pekerja.",
    use:"Bahan baku Rp1.500.000, kemasan Rp300.000, dan cadangan Rp200.000.",goal:2000000,people:3,rate:2500,
    estimate:3000000,cost:1800000,risk:"Jumlah pesanan berubah. Konfirmasi pesanan sehari sebelumnya."},
  entries:([
    ["Pemodal","Pemodal A",1000000],["Pemodal","Pemodal B",600000],["Pemodal","Pemodal C",400000],
    ["Pengeluaran","Bahan dan kemasan",1800000],["Produksi","Nasi kotak",0],["Pendapatan","Penjualan paket makan",3000000]
  ] as [Kind,string,number][]).map(([kind,title,amount],i)=>({
    kind,title,amount,id:String(i),date:"2027-01-0"+(i+1),note:"",qty:kind==="Produksi"?200:0,unit:kind==="Produksi"?"kotak":"",proofs:[]
  }))
};
function Stat({title,value}:{title:string;value:string}){
  return <div className={s.stat}><small>{title}</small><strong>{value}</strong></div>;
}
function Line({title,value}:{title:string;value:string}){
  return <div className={s.line}><span>{title}</span><strong>{value}</strong></div>;
}
function Distribution({project,full=false}:{project:Project;full?:boolean}){
  const {real:r,investors,balance}=calculate(project);
  const {rate,owner}=project.plan;
  return <section className={s.card}>
    <div className={s.heading}><h2>Pembagian laba</h2><span className={s.tag}>Realisasi</span></div>
    <Line title="Laba / rugi tercatat" value={rp(r.net)}/>
    <div className={s.split} aria-hidden><i style={{width:pctWidth(rate)}}/></div>
    <div className={s.legend}><span>Pelaksana {pct(rate)}</span><span>Pemodal {pct(10000-rate)}</span></div>
    <Line title={"Bagian "+owner} value={rp(r.manager)}/>
    <Line title="Porsi seluruh pemodal" value={rp(r.pool)}/>
    <div className={s.per}><span>Per pemodal · {r.count} orang</span><b>{rp(r.each)}</b></div>
    {r.net<=0&&<p className={s.muted}>Belum ada laba positif untuk dibagikan. Kerugian tidak dialokasikan otomatis.</p>}
    {!r.count&&<p className={s.muted}>Tambahkan pemodal untuk menghitung bagian per orang. Target dalam proposal hanya digunakan untuk proyeksi.</p>}
    {full&&<>
      {investors.map(e=><Line key={e.id} title={e.title} value={rp(r.each)}/>)}
      <Line title="Total alokasi pemodal" value={rp(r.distributed)}/>
      <Line title="Total untuk pelaksana dan pemodal" value={rp(r.distributed+r.manager)}/>
    </>}
    {(full||r.left>0)&&<Line title="Sisa belum terbagi" value={rp(r.left)}/>}
    {full&&<>
      <Line title="Perkiraan kas setelah pembagian" value={rp(balance-r.manager-r.distributed)}/>
      <p className={s.muted}>Pelaksana menerima persentase dari laba positif, dibulatkan ke bawah ke rupiah penuh. Sisanya dibagi rata per pemodal aktual. Selisih pembulatan tetap di kas.</p>
      <p className={s.muted}>Jika pelaksana juga terdaftar sebagai pemodal, ia mendapat kedua bagian. Hasil ini adalah perhitungan satu periode, belum mencatat pembayaran atau pengembalian modal.</p>
    </>}
  </section>;
}
function pctWidth(rate:number){return (rate/100)+"%";}

export default function TanamSaham(){
  const [list,setList]=useState<Summary[]>([]);
  const [project,setProject]=useState<Project|null>(null);
  const [tab,setTab]=useState<Tab>("Ringkasan");
  const [mode,setMode]=useState<"new"|"edit"|"view">("view");
  const [form,setForm]=useState<{kind:Kind;initial?:RecordItem}|null>(null);
  const [busy,setBusy]=useState("loading");
  const [err,setErr]=useState("");
  const [problem,setProblem]=useState(false);
  const [notice,setNotice]=useState("");
  const [filter,setFilter]=useState("");
  const start=useRef<HTMLDivElement>(null);
  const errorEl=useRef<HTMLParagraphElement>(null);

  useEffect(()=>{
    let mounted=true;
    (async()=>{
      try{
        const all=await projects();
        const current=all.length?await read(all[0].id):null;
        if(mounted){setList(all);setProject(current);}
      }catch{if(mounted)setProblem(true);}
      finally{if(mounted)setBusy("");}
    })();
    return ()=>{mounted=false;};
  },[]);
  useEffect(()=>{if(err)errorEl.current?.scrollIntoView({block:"nearest"});},[err]);
  const p=project||example;
  const demo=!project;
  const t=p.plan;
  const {capital,need,sales,expenses,real,projected,balance,made}=calculate(p);
  const attachments=p.entries.reduce((n,r)=>n+r.proofs.length,0);
  const percent=Math.min(100,100*capital/t.goal);
  const shown=p.entries.filter(r=>tab==="Bukti"?r.proofs.length:section(r.kind)===tab)
    .filter(r=>!filter||filter===r.kind).reverse().sort((a,b)=>b.date.localeCompare(a.date));
  const editing=!!form||mode!=="view";
  function scroll(){
    requestAnimationFrame(()=>start.current?.scrollIntoView({block:"start"}));
  }
  function view(next:Tab="Ringkasan",message=""){
    setMode("view");setTab(next);setForm(null);setNotice(message);setErr("");setFilter("");scroll();
  }
  function add(kind:Kind,initial?:RecordItem){
    setForm({kind,initial});setNotice("");setErr("");scroll();
  }
  async function run(task:string,fn:()=>Promise<void>){
    if(busy)return;
    setBusy(task);setErr("");setNotice("");
    try{await fn();}
    catch(e){setErr(e instanceof Error?e.message:"Proses gagal. Silakan coba lagi.");}
    finally{setBusy("");}
  }
  async function persist(next:Project,nextTab:Tab){
    if(JSON.stringify(next).length>80*1024*1024)throw Error("Bukti dalam satu periode melebihi 80 MB. Perkecil lampiran atau pisahkan periode.");
    const saved=await write(next);
    setProject(saved);
    const info={id:saved.id,title:saved.plan.title,period:saved.plan.period,revision:saved.revision};
    setList(old=>[info,...old.filter(i=>i.id!==saved.id)]);
    view(nextTab,"Tersimpan di browser ini.");
  }
  function removeItem(r:RecordItem){
    if(!project||!window.confirm("Hapus catatan “"+r.title+"” beserta lampirannya? Perhitungan akan diperbarui."))return;
    void run("save",()=>persist({...project,entries:project.entries.filter(e=>e.id!==r.id)},tab));
  }
  function removeProject(){
    if(!project||!window.confirm("Hapus usaha “"+t.title+"” beserta semua data dan bukti periode ini dari browser? Unduh cadangan terlebih dahulu jika masih diperlukan."))return;
    void run("save",async()=>{
      await write(project,true);
      const all=await projects();setList(all);setProject(all.length?await read(all[0].id):null);view();
    });
  }
  function select(id:string){
    void run("read",async()=>{const item=await read(id);setProject(item);view();});
  }
  function backup(){
    if(project)saveFile(new Blob([JSON.stringify({format:"fsbi-usaha-1",project})],{type:"application/json"}),"Cadangan-"+t.title+"-"+t.period+".json");
  }
  function loadBackup(file?:File){
    if(!file)return;
    void run("save",async()=>{const restored=await restore(file);await persist(restored,"Ringkasan");});
  }
  const excel=<button type="button" className={s.excel} disabled={!!busy} onClick={()=>void run("excel",async()=>{
    const {exportBook}=await import("./laporan");await exportBook(p);
    setNotice("Excel dibuat. Foto disertakan di lembar Bukti. Untuk menyimpan PDF, unduh juga cadangan.");
  })}>{busy==="excel"?"Menyiapkan…":demo?"Unduh contoh Excel":"Unduh Excel"}</button>;
  const action=(kind:Kind)=><button className={s.primary} disabled={!!busy} key={kind} onClick={()=>add(kind)}>+ {kind}</button>;
  const openNew=()=>{setMode("new");setNotice("");setErr("");scroll();};
  return <>
    <PBand judul="Tanam Saham" sub="Tools pengurus" />
    <main className={s.root}>
      <div className={s.heading}>
        <Link href="/p/tools" className="small" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 700, textDecoration: "none" }}>
          <Ikon n="left" s={16} />Tools pengurus
        </Link>
        <span className={s.tag}>Khusus pengurus</span>
      </div>
      <p className={s.muted}>Data usaha disimpan hanya di browser ini. Alat ini untuk pencatatan dan simulasi. Tidak ada jual beli saham, penghimpunan uang, atau transfer dana.</p>
      {problem&&<p role="alert" className={s.error}>Penyimpanan browser tidak tersedia. Aktifkan penyimpanan situs lalu muat ulang agar dapat menyimpan usaha.</p>}
      {busy==="loading"?<p>Membuka data di perangkat…</p>:<>
      {!editing&&<div className={s.toolbar}>
        {project?<select aria-label="Pilih usaha" value={p.id} disabled={!!busy} onChange={e=>select(e.target.value)}>
          {list.map(it=><option key={it.id} value={it.id}>{it.title} · {it.period}</option>)}
        </select>:<strong>Mulai usaha Anda</strong>}
        <div className={s.actions}>
          <button disabled={!!busy||problem} className={s.primary} onClick={openNew}>+ Buat proposal</button>
          {excel}
        </div>
      </div>}
      <div ref={start} className={s.start}>
        {err&&<p className={s.error} ref={errorEl} role="alert">{err}</p>}
        {notice&&<p className={s.note} role="status">{notice}</p>}
        {mode!=="view"?<PlanForm initial={mode==="edit"?p.plan:undefined} busy={!!busy} cancel={()=>view(tab)}
          submit={plan=>void run("save",()=>persist(mode==="edit"?{...p,plan}:{plan,id:crypto.randomUUID(),entries:[],revision:0},"Ringkasan"))}/>:
          form?<EntryForm {...form} cancel={()=>view(tab)} busy={!!busy} submit={r=>void run("save",()=>persist(addEntry(p,r),section(r.kind)))}/>:<>
            <section className={s.banner}>
              <div className={s.heading}>
                <div><small>{demo?"CONTOH SIMULASI":"PERIODE USAHA"} · {t.period}</small><h2>{t.title}</h2><span>Pelaksana · {t.owner}</span></div>
                <b>{num(real.count)} / {num(t.people)} pemodal</b>
              </div>
              <div className={s.fund}><strong>{rp(capital)}</strong> dari {rp(t.goal)}</div>
              <progress value={percent} max={100} aria-label="Modal terkumpul"/>
              <div className={s.heading}><span>{need===0?"Target tercapai":need>0?"Kurang "+rp(need):"Melebihi target "+rp(-need)}</span><span>{num(Math.floor(1000*capital/t.goal)/10)}%</span></div>
            </section>
            {demo&&<p className={s.note}>Angka di bawah ini hanya contoh. Pilih <b>+ Buat proposal</b> untuk memasukkan data sendiri.</p>}
            <nav className={s.tabs} aria-label="Pengelolaan usaha">
              {tabs.map(key=><button key={key} aria-current={tab===key?"page":undefined} onClick={()=>view(key)}>{key}{key==="Bukti"?" ("+attachments+")":""}</button>)}
            </nav>
            {tab==="Ringkasan"?<>
              <div className={s.metrics}>
                <Stat title="Pendapatan" value={rp(sales)}/><Stat title="Pengeluaran" value={rp(expenses)}/>
                <Stat title="Laba / rugi" value={rp(real.net)}/><Stat title="Kas sebelum bagi hasil" value={rp(balance)}/>
              </div>
              <div className={s.columns}>
                <section className={s.card}>
                  <h2>{demo?"Contoh kegiatan":"Tambah catatan"}</h2>
                  {!demo&&<div className={s.shortcuts}>{kinds.map(k=>action(k))}</div>}
                  <Line title="Setoran modal" value={rp(capital)}/>
                  <Line title="Catatan produksi" value={num(p.entries.filter(e=>e.kind==="Produksi").length)}/>
                  {Array.from(made).map(([u,n])=><Line key={u} title={"Hasil ("+u+")"} value={num(n)}/>)}
                  <Line title="Bukti terlampir" value={num(attachments)}/>
                  <p className={s.muted}>Laba dihitung dari pendapatan dikurangi seluruh biaya yang dicatat. Modal dan jumlah produksi tidak menambah pendapatan.</p>
                  <button onClick={()=>view("Proposal")}>Lihat proposal →</button>
                </section>
                <div><Distribution project={p}/><button className={s.more} onClick={()=>view("Bagi hasil")}>Rincian bagi hasil →</button></div>
              </div>
            </>:tab==="Proposal"?<div className={s.columns}>
              <section className={s.card}>
                <div className={s.heading}><h2>Proposal usaha</h2>
                  {!demo&&<button disabled={!!busy} onClick={()=>{setMode("edit");scroll();}}>Edit proposal</button>}
                </div>
                <Line title="Kebutuhan dana" value={rp(t.goal)}/><Line title="Target pemodal" value={num(t.people)+" orang"}/>
                <h3>Tujuan dan kegiatan</h3><p className={s.pre}>{t.description||"Belum diisi"}</p>
                <h3>Penggunaan dana</h3><p className={s.pre}>{t.use||"Belum diisi"}</p>
                <h3>Risiko dan antisipasi</h3><p className={s.pre}>{t.risk||"Belum diisi"}</p>
              </section>
              <section className={s.card}><h2>Proyeksi satu periode</h2>
                <Line title="Pendapatan" value={rp(t.estimate)}/><Line title="Pengeluaran" value={rp(t.cost)}/>
                <Line title="Laba / rugi" value={rp(projected.net)}/>
                <Line title={"Pelaksana · "+pct(t.rate)} value={rp(projected.manager)}/>
                <Line title={"Pemodal · "+pct(10000-t.rate)} value={rp(projected.pool)}/>
                <Line title="Per pemodal sesuai target" value={rp(projected.each)}/>
                <Line title="Sisa pembulatan" value={rp(projected.left)}/>
                <p className={s.muted}>Proyeksi memakai target pemodal. Bagi hasil aktual memakai data Pemodal dan Kas.</p>
                {!demo&&<button className={s.danger} disabled={!!busy} onClick={removeProject}>Hapus usaha ini</button>}
              </section>
            </div>:tab==="Bagi hasil"?<Distribution project={p} full/>:
            <section className={s.card}>
              <div className={s.heading}><h2>{tab} · {shown.length} catatan</h2>
                {!demo&&tab!=="Bukti"&&<div className={s.actions}>{kinds.filter(k=>section(k)===tab).map(k=>action(k))}</div>}
              </div>
              <p className={s.muted}>{help[tab]}</p>
              {(tab==="Kas"||tab==="Bukti")&&<select value={filter} aria-label="Filter jenis" onChange={e=>setFilter(e.target.value)}>
                <option value="">Semua jenis</option>{kinds.filter(k=>tab==="Bukti"||section(k)==="Kas").map(k=><option key={k}>{k}</option>)}
              </select>}
              {!shown.length&&<p className={s.note}>Belum ada catatan untuk ditampilkan.</p>}
              {shown.map(r=><article key={r.id} className={s.item}>
                <small>{r.date} · {r.kind}</small>
                <div className={s.heading}><h3>{r.title}</h3><strong>{label(r)}</strong></div>
                {r.note&&<p className={s.pre}>{r.note}</p>}
                <Evidence proofs={r.proofs}/>
                {!demo&&<div className={s.actions}>
                  <button disabled={!!busy} onClick={()=>add(r.kind,r)}>Edit</button>
                  <button disabled={!!busy} className={s.danger} onClick={()=>removeItem(r)}>Hapus</button>
                </div>}
              </article>)}
            </section>}
            <section className={s.card}>
              <h2>Excel dan cadangan</h2>
              <p className={s.muted}>Excel memuat proposal, laporan, rincian pemodal, kas, produksi, dan foto bukti. PDF hanya tercantum nama berkasnya. Cadangan JSON memuat semua data termasuk PDF.</p>
              <div className={s.actions}>
                {excel}
                {!demo&&<button disabled={!!busy} onClick={backup}>Unduh cadangan</button>}
                <label className={s.restore}>Pulihkan cadangan<input type="file" accept=".json,application/json" disabled={!!busy||problem}
                  onChange={e=>{void loadBackup(e.target.files?.[0]);e.target.value="";}}/></label>
              </div>
              <p className={s.muted}>Cadangkan sebelum pindah perangkat atau menghapus data browser. Pemulihan membuat salinan baru. Hanya bagikan berkas ke pihak tepercaya. Orang yang memakai browser ini dapat melihat data tersimpan.</p>
            </section>
          </>}
      </div></>}
    </main>
  </>;
}
