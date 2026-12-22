"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Band, NavPublik } from "@/components/Publik";
import { BalikAlat } from "@/components/Alat";
import { fields, sections, templates, gallery, palette, sample, type Values } from "./model";
import { cropPhoto, initialCrop, readPhoto } from "./photo";
import { compose, type Design } from "./compose";
import { Sheet } from "./Paper";
import styles from "./cv.module.css";

const storageKey="fsbi-cv-v1";
const example="/cv-contoh.webp";
const demo=(id:number):Design=>({id,custom:"",data:sample,photo:id!==0,round:true,scale:1});
const miniatures=templates.map((_,id)=>compose(demo(id))[0]);
const accents=["#15344a","#106156","#404e9c","#79435d","#804939","#262728"];
const placeholders=[
  "Tulis bidang kerja, pengalaman, dan hal yang Anda kuasai dalam 2–3 kalimat.",
  "Operator Produksi | PT Contoh | 2023 – Sekarang\n- Memeriksa produk sebelum pengemasan.\n- Melatih dua operator baru.",
  "SMK Teknik Mesin | SMK Contoh | 2020 – 2023\nPraktik kerja lapangan di bagian produksi.",
  "Inspeksi visual\nMicrosoft Excel\nPengoperasian mesin",
  "Pelatihan K3 Industri, 2025\nSertifikasi kompetensi, 2024",
  "Sekretaris | Karang Taruna | 2023 – 2025\n- Menyusun laporan kegiatan bulanan.",
  "Ceritakan penghargaan atau hasil kerja yang bisa dibuktikan.",
  "Indonesia (aktif)\nInggris (menengah)"
];
const clamp=(n:unknown,min:number,max:number,defaultValue:number)=>
  typeof n==="number" && Number.isFinite(n)?Math.max(min,Math.min(n,max)):defaultValue;

function Entry({index,value,onChange}:{index:number;value:string;onChange:(v:string)=>void}){
  const [parts,setParts]=useState(["","",""]);
  const names=index===2?["Jurusan / gelar","Sekolah / kampus","Periode"]:["Jabatan",index===1?"Perusahaan":"Organisasi","Periode"];
  return <div className={styles.entry}>
    <div className={styles.grid}>
      {names.map((label,i)=><label key={label}>{label}
        <input value={parts[i]} placeholder={i===2?"2023 – 2025":undefined} onChange={e=>setParts(parts.map((p,j)=>i===j?e.target.value:p))}/>
      </label>)}
    </div>
    <button type="button" className={styles.light} disabled={!parts[0].trim()} onClick={()=>{
      onChange([value.trim(),parts.map(s=>s.trim()).join(" | ")].filter(Boolean).join("\n\n")+"\n");
      setParts(["","",""]);
    }}>+ Tambahkan ke {sections[index].toLowerCase()}</button>
  </div>;
}

export default function CVBuilder(){
  const [idx,setIdx]=useState(1);
  const [data,setData]=useState<Values>({});
  const [custom,setCustom]=useState("");
  const [scale,setScale]=useState(1);
  const [photo,setPhoto]=useState("");
  const [crop,setCrop]=useState(initialCrop);
  const [image,setImage]=useState("");
  const [uploading,setUploading]=useState(false);
  const [error,setError]=useState("");
  const [photoError,setPhotoError]=useState("");
  const [busy,setBusy]=useState("");
  const [step,setStep]=useState(0);
  const [ready,setReady]=useState(false);
  const [save,setSave]=useState(false);
  const [saveError,setSaveError]=useState("");
  const [page,setPage]=useState(0);
  const [showSample,setShowSample]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const work=useRef<HTMLDivElement>(null);
  const nameInput=useRef<HTMLInputElement>(null);

  useEffect(()=>{
    try{
      const raw=localStorage.getItem(storageKey);
      if(raw){
        const d=JSON.parse(raw);
        const values:Values={};
        for(const k of [...fields,...sections])if(typeof d.data?.[k]==="string")values[k]=d.data[k];
        setData(values);
        if(Number.isInteger(d.idx)&&templates[d.idx])setIdx(d.idx);
        if(typeof d.custom==="string" && /^#[a-f0-9]{6}$/i.test(d.custom))setCustom(d.custom);
        if(typeof d.photo==="string" && d.photo.startsWith("data:image/jpeg;base64,"))setPhoto(d.photo);
        setScale(clamp(d.scale,.9,1.1,1));
        setCrop({round:d.round!==false,zoom:clamp(d.zoom,1,3,1),x:clamp(d.x,0,100,50),y:clamp(d.y,0,100,50)});
        setSave(true);
      }
    }catch{setSaveError("Draf tidak dapat dibuka di browser ini.");}
    setReady(true);
  },[]);
  useEffect(()=>{
    if(!ready||!save)return;
    try{
      localStorage.setItem(storageKey,JSON.stringify({data,idx,custom,scale,photo,...crop}));
      setSaveError("");
    }catch{setSaveError("Draf belum tersimpan. Penyimpanan perangkat tidak tersedia atau penuh.");}
  },[ready,save,data,idx,custom,scale,photo,crop]);

  useEffect(()=>{
    let active=true;
    if(!photo){setImage("");return;}
    const timer=window.setTimeout(()=>{
      cropPhoto(photo,crop).then(src=>{if(active)setImage(src);}).catch(()=>{
        if(active){setImage("");setPhotoError("Foto tidak dapat diproses. Silakan ganti foto.");}
      });
    },75);
    return ()=>{active=false;clearTimeout(timer);};
  },[photo,crop]);

  const selected=templates[idx];
  const hasData=!!photo||Object.values(data).some(v=>v.trim());
  const exampleMode=!hasData||showSample;
  const design:Design={id:idx,data,custom,photo:idx!==0&&!!photo,round:crop.round,scale};
  const pages=useMemo(()=>compose(exampleMode?
    {...demo(idx),custom,scale,round:crop.round}:
    {id:idx,data,custom,photo:idx!==0&&!!photo,round:crop.round,scale}),
    [idx,data,custom,photo,crop.round,scale,exampleMode]);
  const current=Math.min(page,pages.length-1);
  const source=exampleMode?example:image;
  const change=(key:string,value:string)=>{
    setShowSample(false);setError("");setData(old=>({...old,[key]:value}));
  };
  function go(next:number){
    dialog.current?.close();
    setStep(next);
    if(next!==0)setShowSample(false);
    requestAnimationFrame(()=>work.current?.scrollIntoView({block:"start"}));
  }
  function choose(id:number){
    if(id!==idx){setIdx(id);setCustom("");}
    setPage(0);setError("");
  }
  async function upload(file?:File){
    if(!file)return;
    setUploading(true);setPhotoError("");
    try{
      const src=await readPhoto(file);
      setImage("");setPhoto(src);setCrop({...initialCrop,round:idx!==2});setShowSample(false);
    }catch(e){setPhotoError(e instanceof Error?e.message:"Foto tidak dapat dibaca.");}
    finally{setUploading(false);}
  }
  async function download(kind:"Word"|"PDF"){
    if(!data[fields[0]]?.trim()){
      go(1);setError("Isi nama lengkap sebelum mengunduh CV.");
      requestAnimationFrame(()=>nameInput.current?.focus());
      return;
    }
    if(exampleMode)return;
    setBusy(kind);setError("");
    try{
      const {word,pdf}=await import("./download");
      const filename="CV-"+data[fields[0]].trim().replace(/[\\/:*?"<>|]/g,"-");
      const pic=design.photo?await cropPhoto(photo,crop):"";
      if(kind==="PDF")await pdf(pages,pic,filename);
      else await word(design,pic,filename);
    }catch{setError(kind+" gagal dibuat. Periksa koneksi dan coba lagi.");}
    finally{setBusy("");}
  }
  const preview=<Sheet page={pages[current]} image={source} label={(exampleMode?"Contoh CV ":"CV ")+selected.name+", halaman "+(current+1)}/>;
  const pager=pages.length>1&&<div className={styles.pager}>
    <button disabled={!current} onClick={()=>setPage(current-1)} aria-label="Halaman sebelumnya">←</button>
    <span>{current+1} / {pages.length}</span>
    <button disabled={current===pages.length-1} onClick={()=>setPage(current+1)} aria-label="Halaman berikutnya">→</button>
  </div>;
  const controls=<div className={styles.options}>
    <div className={styles.row}><b>Warna</b>
      <button className={styles.link} onClick={()=>{setCustom("");setScale(1);}}>Atur ulang gaya</button>
    </div>
    <div className={styles.swatches}>
      {Array.from(new Set([selected.color,...accents])).map(color=><button key={color} aria-label={"Warna "+color}
        aria-pressed={(custom||selected.color)===color} style={{backgroundColor:color}} onClick={()=>setCustom(color)}>
        {(custom||selected.color)===color?"✓":""}</button>)}
      <label title="Warna lain"><input type="color" aria-label="Warna lain" value={custom||selected.color} onChange={e=>setCustom(e.target.value)}/>+</label>
    </div>
    {custom&&palette(idx,custom).ink!==custom&&<small>Warna terang digelapkan agar tulisan terbaca.</small>}
    <label className={styles.row}>Ukuran teks
      <select value={scale} onChange={e=>setScale(+e.target.value)}>
        <option value="0.9">Ringkas</option><option value="1">Standar</option><option value="1.1">Besar</option>
      </select>
    </label>
  </div>;

  return <>
    <Band><div className={styles.hero}>
      <h1>CV Builder <span>2027</span></h1><p>Pilih desain, isi pengalaman, lalu unduh CV Anda.</p>
    </div></Band>
    <main className={styles.root}>
      <div className={styles.top}><BalikAlat/><span>Gratis · Tanpa watermark</span></div>
      <div ref={work} className={styles.work}>
        <nav className={styles.tabs} aria-label="Langkah membuat CV">
          {["Template","Isi CV","Pratinjau"].map((label,i)=><button key={i} onClick={()=>go(i)} aria-current={step===i?"step":undefined}><span>{i+1}</span>{label}</button>)}
        </nav>
        <div className={styles.layout} data-step={step}>
          <section hidden={step!==0} className={styles.panel}>
            <div className={styles.row}><h2>Pilih template</h2><small>6 desain A4</small></div>
            <div className={styles.gallery}>
              {gallery.map(i=><button key={i} aria-pressed={idx===i} onClick={()=>{
                choose(i);
                if(window.matchMedia("(max-width: 800px)").matches)dialog.current?.showModal();
              }}>
                <span className={styles.mini}><Sheet page={miniatures[i]} image={example} label={"Contoh "+templates[i].name}/></span>
                {idx===i&&<span className={styles.tick} aria-hidden>✓</span>}
                <b>{templates[i].name}</b>
              </button>)}
            </div>
            <p className={styles.hint}>{selected.note}</p>
            <button className={styles.primary} onClick={()=>go(1)}>Pakai {selected.name} →</button>
            {step===0&&controls}
          </section>

          <section hidden={step!==1} className={styles.panel}>
            <div className={styles.row}><h2>Isi CV</h2><button className={styles.link} onClick={()=>go(0)}>{selected.name} · Ganti</button></div>
            <p className={styles.hint}>Bagian kosong otomatis disembunyikan. Hanya nama yang wajib diisi.</p>
            {error&&<p role="alert" className={styles.alert}>{error}</p>}
            <div className={styles.grid}>
              {fields.map((key,i)=><label key={key}>{key}
                <input ref={i===0?nameInput:undefined} type={i===2?"email":i===3?"tel":"text"} maxLength={i<2?90:135} required={!i}
                  placeholder={sample[key]} value={data[key]||""} onChange={e=>change(key,e.target.value)}/>
              </label>)}
            </div>
            <details className={styles.group} open={!!photo}>
              <summary>Foto profil <small>{idx===0?"Disembunyikan di ATS":"Opsional"}</small></summary>
              {idx===0&&<p className={styles.hint}>Pilih desain selain ATS Klasik untuk menampilkan foto.</p>}
              <label className={styles.upload}>{uploading?"Memproses…":photo?"Ganti foto":"Pilih foto"}<input type="file" aria-label="Unggah foto"
                disabled={uploading} accept="image/jpeg,image/png,image/webp" onChange={e=>{void upload(e.target.files?.[0]);e.target.value="";}}/></label>
              <small>JPG, PNG, atau WebP hingga 10 MB</small>
              {photoError&&<p className={styles.alert} role="alert">{photoError}</p>}
              {photo&&<>
                <div className={styles.crop}>
                  <div style={{borderRadius:crop.round?"50%":3,aspectRatio:crop.round?"1":"3 / 4"}}>
                    <img src={photo} alt="Potongan foto" style={{objectPosition:crop.x+"% "+crop.y+"%",transform:"scale("+crop.zoom+")",transformOrigin:crop.x+"% "+crop.y+"%"}}/>
                  </div>
                  <div>{(["zoom","x","y"] as const).map((key,i)=><label key={key}>{["Perbesar","Geser horizontal","Geser vertikal"][i]}
                    <input type="range" min={i?0:1} max={i?100:3} step={i?1:.05} value={crop[key]} onChange={e=>setCrop({...crop,[key]:+e.target.value})}/>
                  </label>)}</div>
                </div>
                <div className={styles.row}>
                  <label><input type="checkbox" checked={crop.round} onChange={e=>setCrop({...crop,round:e.target.checked})}/> Foto bulat</label>
                  <button className={styles.link} onClick={()=>{setPhoto("");setImage("");setPhotoError("");}}>Hapus foto</button>
                </div>
              </>}
            </details>
            {sections.map((key,i)=><details className={styles.group} key={key} open={i===0}>
              <summary>{key}{!!data[key]?.trim()&&<small>Terisi</small>}</summary>
              {[1,2,5].includes(i)&&<>
                <p className={styles.hint}>Mulai dari yang terbaru. Tambahkan judul, lalu tulis pencapaian di kolom bawah. Awali setiap poin dengan tanda minus dan spasi.</p>
                <Entry index={i} value={data[key]||""} onChange={v=>change(key,v)}/>
              </>}
              <label>{[1,2,5].includes(i)?"Isi yang tampil di CV":"Tulis "+key.toLowerCase()}
                <textarea aria-label={key} rows={i===1?7:4} value={data[key]||""} placeholder={placeholders[i]} onChange={e=>change(key,e.target.value)}/>
              </label>
            </details>)}
            <div className={styles.options}>
              <label><input type="checkbox" checked={save} disabled={!ready} onChange={e=>{
                setSave(e.target.checked);
                if(!e.target.checked){
                  try{localStorage.removeItem(storageKey);setSaveError("");}
                  catch{setSaveError("Draf di perangkat tidak dapat dihapus.");}
                }
              }}/> Simpan otomatis di perangkat ini</label>
              <small>Data dan foto diproses di browser. Matikan untuk menghapus draf tersimpan. Hindari perangkat umum.</small>
              {saveError&&<p role="alert" className={styles.alert}>{saveError}</p>}
            </div>
            <button className={styles.primary} onClick={()=>go(2)}>Pratinjau dan unduh →</button>
          </section>

          {step===2&&<section className={styles.panel+" "+styles.settings}>
            <h2>{selected.name}</h2>
            <p className={styles.hint}>{selected.note}</p>
            <div className={styles.actions}><button className={styles.light} onClick={()=>go(0)}>Ganti desain</button><button className={styles.light} onClick={()=>go(1)}>Edit isi</button></div>
            {controls}
          </section>}
          <section className={styles.preview} aria-label="Pratinjau A4">
            <div className={styles.row}>
              <h2>{exampleMode?"Contoh CV":"CV Anda"}</h2>
              {pager}
              <button className={styles.link} onClick={()=>dialog.current?.showModal()}>Perbesar ↗</button>
            </div>
            <div className={styles.paper}>{preview}</div>
            {hasData&&step===0&&<button className={styles.link} onClick={()=>{setPage(0);setShowSample(!showSample);}}>{showSample?"Tampilkan data saya":"Lihat dengan data contoh"}</button>}
            {exampleMode&&<small>Data dan foto contoh hanya untuk pratinjau.</small>}
            {step===2&&controls}
            {exampleMode?<button className={styles.primary} onClick={()=>go(1)}>Isi CV saya →</button>:
              <div className={styles.actions}>
                {(["PDF","Word"] as const).map(kind=><button key={kind} disabled={!!busy||uploading}
                  className={kind==="PDF"?styles.primary:styles.light} onClick={()=>void download(kind)}>
                  {busy===kind?"Memproses…":kind==="PDF"?"Unduh PDF A4":"Unduh Word"}</button>)}
              </div>}
            {error&&step!==1&&<p role="alert" className={styles.alert}>{error}</p>}
            {!exampleMode&&<small>Gunakan PDF untuk mempertahankan desain. Tata letak Word dapat berubah saat diedit.</small>}
          </section>
        </div>
      </div>
      <dialog ref={dialog} className={styles.dialog} aria-label="Lihat template">
        <div className={styles.row}><h2>{selected.name}</h2>{pager}
          <button className={styles.light} onClick={()=>dialog.current?.close()}>Tutup</button>
        </div>
        <div className={styles.zoom}>{preview}</div>
        {step===0&&<>
          <small>{exampleMode?"Data contoh · ":""}{selected.note}</small>
          <div className={styles.switcher}>
            <button className={styles.light} aria-label="Template sebelumnya" onClick={()=>choose(gallery[(gallery.indexOf(idx)+5)%6])}>←</button>
            <button className={styles.primary} onClick={()=>go(1)}>Pakai template</button>
            <button className={styles.light} aria-label="Template berikutnya" onClick={()=>choose(gallery[(gallery.indexOf(idx)+1)%6])}>→</button>
          </div>
        </>}
      </dialog>
    </main>
    <NavPublik/>
  </>;
}
