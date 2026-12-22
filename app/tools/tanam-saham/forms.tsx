import { useState, type FormEvent } from "react";
import { attachment, downloadProof, isPdf } from "./arsip";
import { blank, num, pct, rp, split, today, type Kind, type Plan, type Proof, type RecordItem } from "./model";
import s from "./usaha.module.css";

function money(value:string){
  const raw=value.trim();
  const n=Number(raw.replace(/\./g,""));
  if(raw && (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(raw)||!Number.isSafeInteger(n)||n>999999999999999))
    throw Error("Nominal rupiah harus berupa angka bulat hingga 15 digit. Contoh 250.000.");
  return n;
}
function rateValue(text:string){
  const value=text.trim().replace(",",".");
  if(!/^\d{1,3}(\.\d{1,2})?$/.test(value)||Number(value)>100)throw Error("Bagian pelaksana harus 0 sampai 100%, maksimal dua angka desimal.");
  return Math.round(Number(value)*100);
}
function Rupiah({title,value,change,required=false}:{title:string;value:string;change:(v:string)=>void;required?:boolean}){
  return <label>{title}<div className={s.money}><span>Rp</span>
    <input inputMode="numeric" placeholder="0" required={required} value={value} maxLength={19}
      onChange={e=>change(e.target.value)}
      onBlur={()=>{try{if(value)change(num(money(value)));}catch{ /* Keep the input visible for correction. */ }}}/>
  </div></label>;
}

export function PlanForm({initial,submit,cancel,busy}:{initial?:Plan;submit:(p:Plan)=>void;cancel?:()=>void;busy:boolean}){
  const t=initial||blank;
  const [goal,setGoal]=useState(t.goal?num(t.goal):"");
  const [rate,setRate]=useState(initial?num(t.rate/100):"");
  const [people,setPeople]=useState(t.people?String(t.people):"");
  const [sales,setSales]=useState(t.estimate?num(t.estimate):"");
  const [cost,setCost]=useState(t.cost?num(t.cost):"");
  const [err,setErr]=useState("");
  function compute(){
    const count=Number(people);
    if(!Number.isSafeInteger(count)||count<1||count>1000000)throw Error("Isi target pemodal 1 sampai 1.000.000 orang.");
    const nominal=money(goal);
    if(!nominal)throw Error("Kebutuhan dana harus lebih besar dari nol.");
    return {goal:nominal,rate:rateValue(rate),people:count,estimate:money(sales),cost:money(cost)};
  }
  function hint(){
    try{
      const v=compute(),r=split(v.estimate-v.cost,v.rate,v.people);
      return <div className={s.note}>Porsi pemodal <b>{pct(10000-v.rate)}</b> dibagi rata antara {num(v.people)} orang.
        {(sales||cost)&&<> Estimasi laba/rugi <b>{rp(r.net)}</b>, pelaksana <b>{rp(r.manager)}</b>, tiap pemodal <b>{rp(r.each)}</b>.</>}
      </div>;
    }catch{return null;}
  }
  function onSubmit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const fd=new FormData(e.currentTarget);
    const get=(k:string)=>String(fd.get(k)||"").trim();
    try{
      const base={title:get("title"),owner:get("owner"),description:get("description"),use:get("use"),period:get("period"),risk:get("risk")};
      if(!base.title||!base.owner||!base.period)throw Error("Nama usaha, pelaksana, dan periode wajib diisi.");
      setErr("");submit({...base,...compute()});
    }catch(e){setErr((e as Error).message);}
  }
  return <form onSubmit={onSubmit} className={s.card}>
    <div className={s.heading}><h2>{initial?"Edit proposal":"Buat proposal usaha"}</h2>{cancel&&<button type="button" onClick={cancel} disabled={busy}>Batal</button>}</div>
    <p className={s.muted}>Satu proposal untuk satu periode pembagian laba. Buat proposal baru untuk periode berikutnya.</p>
    <fieldset disabled={busy}>
      <div className={s.form}>
        <label>Nama usaha<input name="title" required defaultValue={t.title} maxLength={90} placeholder="Contoh, Katering Madiun"/></label>
        <label>Nama pelaksana<input name="owner" required defaultValue={t.owner} maxLength={90} placeholder="Nama orang atau tim"/></label>
        <label>Periode usaha<input name="period" defaultValue={t.period} maxLength={60} required placeholder="Contoh, Januari – Maret 2027"/></label>
        <Rupiah title="Kebutuhan dana" value={goal} change={setGoal} required/>
        <label>Target jumlah pemodal<input type="number" inputMode="numeric" required min={1} max={1000000} step={1} value={people} onChange={e=>setPeople(e.target.value)} placeholder="Jumlah orang"/></label>
        <label>Bagian pelaksana dari laba (%)<input type="text" inputMode="decimal" placeholder="Contoh, 20" required maxLength={6} value={rate} onChange={e=>setRate(e.target.value)}/></label>
        <label className={s.full}>Tujuan dan kegiatan usaha<textarea name="description" maxLength={1200} defaultValue={t.description} rows={3} placeholder="Produk, target pembeli, cara produksi dan penjualan"/></label>
        <label className={s.full}>Rencana penggunaan dana<textarea name="use" maxLength={1200} defaultValue={t.use} rows={3} placeholder={"Bahan baku Rp2.000.000\nKemasan Rp500.000"}/></label>
        <Rupiah title="Estimasi pendapatan" value={sales} change={setSales}/>
        <Rupiah title="Estimasi biaya" value={cost} change={setCost}/>
        <label className={s.full}>Risiko dan antisipasi<textarea name="risk" maxLength={1200} defaultValue={t.risk} rows={2} placeholder="Misalnya bahan naik harga, pembeli batal, atau produk tidak terjual"/></label>
      </div>
      {hint()}
      {initial&&<p className={s.muted}>Jika persentase diubah, pembagian seluruh periode ini dihitung ulang.</p>}
      {err&&<p role="alert" className={s.error}>{err}</p>}
      <button className={s.primary}>{busy?"Menyimpan…":"Simpan proposal"}</button>
    </fieldset>
  </form>;
}

export function Evidence({proofs}:{proofs:Proof[]}){
  const [show,setShow]=useState<Proof|null>(null);
  if(!proofs.length)return null;
  return <div className={s.files}>
    {proofs.map((p,i)=><button type="button" key={i} onClick={()=>isPdf(p)?downloadProof(p):setShow(show===p?null:p)}>
      {isPdf(p)?"Unduh PDF":"Lihat foto"} {i+1}
    </button>)}
    {show&&proofs.includes(show)&&<div className={s.photo}>
      <img src={show.src} alt={show.name}/><button type="button" onClick={()=>downloadProof(show)}>Unduh foto</button>
      <button type="button" onClick={()=>setShow(null)}>Tutup</button>
    </div>}
  </div>;
}

export function EntryForm({kind,initial,submit,cancel,busy}:{kind:Kind;initial?:RecordItem;submit:(r:RecordItem)=>void;cancel:()=>void;busy:boolean}){
  const [amount,setAmount]=useState(initial?.amount?num(initial.amount):"");
  const [files,setFiles]=useState<Proof[]>(initial?.proofs||[]);
  const [loading,setLoading]=useState(false);
  const [err,setErr]=useState("");
  const production=kind==="Produksi",person=kind==="Pemodal";
  async function select(list:File[]){
    if(!list.length)return;
    if(files.length+list.length>5){setErr("Maksimal 5 bukti per catatan.");return;}
    setLoading(true);setErr("");
    try{
      const next=[...files];
      for(const f of list)next.push(await attachment(f));
      setFiles(next);
    }catch(e){setErr((e as Error).message);}
    finally{setLoading(false);}
  }
  function onSubmit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(loading||busy)return;
    const fd=new FormData(e.currentTarget);
    const get=(k:string)=>String(fd.get(k)||"").trim();
    try{
      const entry:RecordItem={kind,id:initial?.id||crypto.randomUUID(),date:get("date"),title:get("title"),note:get("note"),
        amount:production?0:money(amount),qty:production?Number(get("qty").replace(",",".")):0,unit:get("unit"),proofs:files};
      if(!entry.title||!/^\d{4}-\d{2}-\d{2}$/.test(entry.date))throw Error("Lengkapi tanggal dan nama catatan.");
      if(production&&(!entry.unit||!/^\d+([,.]\d{1,3})?$/.test(get("qty"))||entry.qty<=0||entry.qty>1e9))
        throw Error("Isi satuan dan jumlah positif, maksimal 3 desimal tanpa titik ribuan.");
      if(!production&&!entry.amount)throw Error("Nominal harus lebih dari nol.");
      setErr("");submit(entry);
    }catch(e){setErr((e as Error).message);}
  }
  return <form className={s.card} onSubmit={onSubmit}>
    <div className={s.heading}><h2>{initial?"Edit":"Tambah"} {kind.toLowerCase()}</h2>
      <button type="button" onClick={cancel} disabled={loading||busy}>Batal</button>
    </div>
    {person&&<p className={s.muted}>Satu catatan per orang. Jika menyetor lagi, edit total setorannya. Pakai kode berbeda jika namanya sama.</p>}
    <fieldset disabled={loading||busy}>
      <div className={s.form}>
        <label>Tanggal<input type="date" name="date" required defaultValue={initial?.date||today()}/></label>
        <label>{person?"Nama atau kode pemodal":production?"Nama produk":"Uraian"}<input required name="title" maxLength={120} defaultValue={initial?.title}/></label>
        {production?<><label>Jumlah produksi<input required name="qty" inputMode="decimal" defaultValue={initial?.qty} placeholder="Contoh, 25"/></label>
          <label>Satuan<input required name="unit" maxLength={30} defaultValue={initial?.unit} placeholder="pcs, kg, kotak"/></label></>:
          <Rupiah title={person?"Total setoran":"Nominal"} value={amount} change={setAmount} required/>}
        <label className={s.full}>Catatan<textarea name="note" rows={2} maxLength={500} defaultValue={initial?.note} placeholder="Keterangan tambahan, nomor nota, atau rincian kegiatan"/></label>
        <label className={s.full}>Unggah bukti {kind.toLowerCase()}
          <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" multiple onChange={e=>{
            const list=Array.from(e.target.files||[]);e.target.value="";void select(list);
          }}/>
        </label>
      </div>
      <p className={s.muted}>{loading?"Memproses bukti…":"Opsional · Hingga 5 foto atau PDF, masing-masing maksimal 10 MB. Foto dikompresi di perangkat."}</p>
      {files.map((f,i)=><div key={i} className={s.heading}><span>{f.name}</span><button type="button" onClick={()=>setFiles(files.filter((_,j)=>j!==i))}>Lepas</button></div>)}
      <Evidence proofs={files}/>
      {err&&<p role="alert" className={s.error}>{err}</p>}
      <button className={s.primary}>{busy?"Menyimpan…":"Simpan "+kind.toLowerCase()}</button>
    </fieldset>
  </form>;
}
