import { blank, calculate, keyName, kinds, saveFile, type Project, type Proof } from "./model";

const store="proyek";
let connection:Promise<IDBDatabase>|undefined;
function db(){
  if(!connection)connection=new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open("fsbi-modal-v1",1);
    req.onupgradeneeded=()=>req.result.createObjectStore(store,{keyPath:"id"});
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(Error("Penyimpanan browser tidak tersedia."));
  });
  return connection;
}
export type Summary={id:string; title:string; period:string; revision:number};
export async function projects(){
  const c=await db();
  return new Promise<Summary[]>((resolve,reject)=>{
    const results:Summary[]=[];
    const cursor=c.transaction(store).objectStore(store).openCursor();
    cursor.onsuccess=()=>{
      const it=cursor.result;
      if(!it){resolve(results.sort((a,b)=>b.revision-a.revision));return;}
      const {id,plan,revision}=it.value as Project;
      results.push({id,title:plan.title,period:plan.period,revision});
      it.continue();
    };
    cursor.onerror=()=>reject(Error("Daftar usaha tidak bisa dibuka."));
  });
}
export async function read(id:string){
  const c=await db();
  return new Promise<Project>((resolve,reject)=>{
    const req=c.transaction(store).objectStore(store).get(id);
    req.onsuccess=()=>req.result?resolve(req.result):reject(Error("Usaha tidak ditemukan. Muat ulang halaman."));
    req.onerror=()=>reject(Error("Data tidak dapat dibaca."));
  });
}
export async function write(p:Project,remove=false){
  const c=await db();
  const next={...p,revision:Math.max(Date.now(),p.revision+1)};
  return new Promise<Project>((resolve,reject)=>{
    let conflict=false;
    const tx=c.transaction(store,"readwrite");
    tx.oncomplete=()=>resolve(next);
    tx.onabort=()=>reject(Error(conflict?"Data berubah di tab lain. Muat ulang sebelum melanjutkan.":"Gagal menyimpan. Cek ruang kosong dan izin penyimpanan browser."));
    const table=tx.objectStore(store),req=table.get(p.id);
    req.onsuccess=()=>{
      if((req.result?.revision??0)!==p.revision){conflict=true;tx.abort();return;}
      if(remove)table.delete(p.id);
      else table.put(next);
    };
  });
}
function toData(file:Blob){
  return new Promise<string>((resolve,reject)=>{
    const f=new FileReader();
    f.onload=()=>resolve(String(f.result));
    f.onerror=()=>reject(Error("Berkas tidak dapat dibaca."));
    f.readAsDataURL(file);
  });
}
export async function attachment(file:File):Promise<Proof>{
  if(file.size>10*1024*1024||!file.size)throw Error("Pilih berkas berisi data hingga 10 MB.");
  if(file.type==="application/pdf"){
    if(await file.slice(0,5).text()!=="%PDF-")throw Error("PDF tidak valid.");
    return {name:file.name,src:await toData(file)};
  }
  if(!["image/png","image/jpeg","image/webp"].includes(file.type))throw Error("Pilih foto JPG, PNG, WebP, atau PDF.");
  const link=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=link;await img.decode();
    const scale=Math.min(1,1650/Math.max(img.width,img.height));
    const c=document.createElement("canvas");
    c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));
    const ctx=c.getContext("2d")!;
    ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);
    ctx.drawImage(img,0,0,c.width,c.height);
    return {name:file.name.replace(/\.[^.]+$/,"")+".jpg",src:c.toDataURL("image/jpeg",.87)};
  }catch{throw Error("Foto tidak terbaca. Pilih foto lain.");}
  finally{URL.revokeObjectURL(link);}
}
export function isPdf(p:Proof){return p.src.startsWith("data:application/pdf;base64,");}
export function downloadProof(p:Proof){
  // Use the same local Blob download as reports, including for large attachments.
  const pdf=isPdf(p);
  const binary=atob(p.src.slice(p.src.indexOf(",")+1));
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  const file=new Blob([bytes],{type:pdf?"application/pdf":"image/jpeg"});
  const base=p.name.replace(/\.[^.]+$/,"").trim()||"Bukti";
  saveFile(file,base+(pdf?".pdf":".jpg"));
}
export async function restore(file:File){
  if(file.size>85*1024*1024)throw Error("Ukuran cadangan melebihi 85 MB.");
  try{
    const raw=JSON.parse(await file.text());
    if(raw?.format!=="fsbi-usaha-1")throw Error();
    const p:Project=raw.project;
    const text=(x:unknown,max=3000)=>typeof x==="string"&&x.length<=max;
    const money=(x:number)=>Number.isSafeInteger(x)&&x>=0&&x<=999999999999999;
    for(const k of Object.keys(blank) as (keyof typeof blank)[]){
      if(typeof blank[k]==="string"?!text(p.plan[k]):!money(p.plan[k] as number))throw Error();
    }
    if(!p.plan.title.trim()||!p.plan.owner.trim()||!p.plan.goal||!p.plan.people||p.plan.rate>10000||!Array.isArray(p.entries))throw Error();
    const names=new Set<string>();
    for(const r of p.entries){
      if(!kinds.includes(r.kind)||!text(r.title,120)||!r.title.trim()||!text(r.note)||!text(r.unit,30)||
        !text(r.date)||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!money(r.amount)||!Number.isFinite(r.qty)||
        (r.kind==="Produksi"?r.amount!==0||r.qty<=0||r.qty>1e9||!r.unit.trim():!r.amount||r.qty!==0))throw Error();
      if(r.kind==="Pemodal"){
        if(names.has(keyName(r.title)))throw Error();
        names.add(keyName(r.title));
      }
      r.id=crypto.randomUUID();
      if(!Array.isArray(r.proofs)||r.proofs.length>5)throw Error();
      for(const a of r.proofs){
        if(!text(a.name,512)||typeof a.src!=="string"||a.src.length>14000000||
          (a.src.length-a.src.indexOf(",")-1)%4!==0||
          !/^data:(image\/jpeg;base64,\/9j\/|application\/pdf;base64,JVBERi0)[A-Za-z0-9+/]+={0,2}$/.test(a.src))throw Error();
      }
    }
    calculate(p);
    return {...p,id:crypto.randomUUID(),revision:0};
  }catch{throw Error("Berkas cadangan tidak valid. Pilih berkas JSON dari alat ini.");}
}
