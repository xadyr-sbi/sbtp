"use client";
import { useState } from "react";
import { Band, NavPublik } from "@/components/Publik";
import { BalikAlat } from "@/components/Alat";

const templates = [
 {name:"ATS Professional",color:"#222222",font:"helvetica",style:0},
 {name:"Modern Executive",color:"#183b63",font:"helvetica",style:1},
 {name:"Industrial Worker",color:"#805321",font:"helvetica",style:2},
 {name:"Fresh Graduate",color:"#176b58",font:"helvetica",style:3},
 {name:"Elegant Minimalist",color:"#55443d",font:"times",style:4},
 {name:"Creative Professional",color:"#6543a5",font:"helvetica",style:5},
];
const fields = ["Nama lengkap","Posisi yang dilamar","Email","Nomor HP","Domisili","LinkedIn / Portofolio"];
const sections = ["Profil profesional","Pengalaman kerja","Pendidikan","Keahlian","Sertifikasi / Pelatihan","Organisasi","Prestasi","Bahasa"];
export default function CVBuilder(){
 const [data,setData]=useState<Record<string,string>>({});
 const [idx,setIdx]=useState(0);
 const [custom,setCustom]=useState("");
 const [photo,setPhoto]=useState("");
 const [zoom,setZoom]=useState(1);
 const [x,setX]=useState(50);
 const [y,setY]=useState(50);
 const [round,setRound]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const t=templates[idx], color=custom||t.color;
 const change=(k:string,v:string)=>setData(d=>({...d,[k]:v}));
 const contact=fields.slice(2).map(k=>data[k]).filter(Boolean).join(" | ");
 const visiblePhoto=photo && idx!==0;
 async function upload(file?:File){
  if(!file)return;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10000000){setError("Pilih JPG, PNG atau WebP maksimal 10 MB.");return;}
  const url=URL.createObjectURL(file);
  try{const im=new Image();im.src=url;await im.decode();const c=document.createElement("canvas");const s=Math.min(1,1200/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*s));c.height=Math.max(1,Math.round(im.height*s));c.getContext("2d")!.drawImage(im,0,0,c.width,c.height);setPhoto(c.toDataURL("image/jpeg",.9));setZoom(1);setX(50);setY(50);setError("");}catch{setError("Foto tidak dapat dibaca.");}finally{URL.revokeObjectURL(url);}
 }
 async function pdf(){
  if(!data[fields[0]]?.trim()){setError("Isi nama lengkap terlebih dahulu.");return;}
  setBusy(true);setError("");
  try{
   const {jsPDF}=await import("jspdf");const doc=new jsPDF();let py=18;
   const left=18,right=192;
   const page=()=>{doc.addPage();py=18;};
   const lines=(str:string,size:number,bold=false,width=174)=>{doc.setFont(t.font,bold?"bold":"normal");doc.setFontSize(size);const ls=doc.splitTextToSize(str,width) as string[];for(const l of ls){if(py>278)page();doc.text(l,left,py);py+=size*.45+1;}};
   if(idx===1||idx===5){doc.setFillColor(color);doc.rect(0,0,210,5,"F");}
   if(visiblePhoto){const im=new Image();im.src=photo;await im.decode();const c=document.createElement("canvas");c.width=300;c.height=round?300:400;const ctx=c.getContext("2d")!;ctx.fillStyle="#ffffff";ctx.fillRect(0,0,c.width,c.height);if(round){ctx.beginPath();ctx.arc(150,150,150,0,Math.PI*2);ctx.clip();}const scale=Math.max(c.width/im.width,c.height/im.height)*zoom;const w=im.width*scale,h=im.height*scale;ctx.drawImage(im,(c.width-w)*x/100,(c.height-h)*y/100,w,h);doc.addImage(c.toDataURL("image/jpeg",.92),"JPEG",160,14,30,round?30:40);}
   doc.setTextColor(color);lines(data[fields[0]],24,true,visiblePhoto?135:174);
   doc.setTextColor("#333333");if(data[fields[1]])lines(data[fields[1]],13,true,visiblePhoto?135:174);if(contact)lines(contact,10,false,visiblePhoto?135:174);
   py=Math.max(py+5,visiblePhoto?(round?50:60):py+5);
   for(const k of sections){if(!data[k]?.trim())continue;if(py>260)page();doc.setTextColor(color);lines(k.toUpperCase(),11,true);doc.setDrawColor(color);doc.line(left,py-2,right,py-2);py+=3;doc.setTextColor("#222222");for(const line of data[k].split("\n")){if(line.trim())lines(line,11);else py+=3;}py+=5;}
   doc.save("CV-"+data[fields[0]].replace(/[^a-zA-Z0-9 _-]/g,"").trim()+".pdf");
  }catch{setError("PDF gagal dibuat. Silakan coba lagi.");}finally{setBusy(false);}
 }
 return <><Band><div className="hero"><div className="slogan">Pusat karier</div><h1>CV Builder 2027</h1><p>Buat CV profesional gratis, tanpa watermark.</p></div></Band><main className="page cv-builder"><BalikAlat/>
 <div className="cv-layout"><section className="cv-form"><h2>1. Pilih template</h2><div className="cv-templates">{templates.map((a,i)=><button type="button" key={a.name} aria-pressed={idx===i} onClick={()=>{setIdx(i);setCustom("");}}><span className="cv-mini" style={{borderTop:"6px solid "+a.color}}><b style={{color:a.color}}>Nama Anda</b><i/><i/><i/><i/></span>{a.name}</button>)}</div>
 <label>Warna aksen <input type="color" value={color} onChange={e=>setCustom(e.target.value)}/></label>
 <h2>2. Data pribadi</h2>{fields.map(k=><label key={k}>{k}<input value={data[k]||""} onChange={e=>change(k,e.target.value)} /></label>)}
 <h2>3. Foto (opsional)</h2><p>Template ATS tidak menggunakan foto.</p><input aria-label="Unggah foto" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{void upload(e.target.files?.[0]);e.target.value="";}}/>
 {photo&&<><label>Zoom<input type="range" min="1" max="3" step=".05" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label><label>Posisi horizontal<input type="range" min="0" max="100" value={x} onChange={e=>setX(+e.target.value)}/></label><label>Posisi vertikal<input type="range" min="0" max="100" value={y} onChange={e=>setY(+e.target.value)}/></label><label><input type="checkbox" checked={round} onChange={e=>setRound(e.target.checked)}/> Foto bulat</label><button type="button" onClick={()=>setPhoto("")}>Hapus foto</button></>}
 <h2>4. Isi CV</h2>{sections.map(k=><label key={k}>{k}<textarea rows={k==="Pengalaman kerja"?5:3} placeholder={k==="Pengalaman kerja"?"Jabatan | Perusahaan | Tahun\nTugas dan pencapaian":k==="Pendidikan"?"Sekolah / Universitas | Jurusan | Tahun":"Isi sesuai kebutuhan; kosongkan jika tidak ada."} value={data[k]||""} onChange={e=>change(k,e.target.value)}/></label>)}
 <p className="hint">Data tidak dikirim ke server. Unduh CV sebelum menutup halaman.</p></section>
 <section className="cv-preview"><h2>Preview CV</h2><div className="cv-paper" style={{fontFamily:t.font==="times"?"Georgia, serif":"Arial, sans-serif",borderTop:idx===1||idx===5?"8px solid "+color:undefined}}>
 {visiblePhoto&&<div className="cv-photo" style={{borderRadius:round?"50%":4,aspectRatio:round?"1":"3/4"}}><img alt="Foto CV" src={photo} style={{objectPosition:x+"% "+y+"%",transform:"scale("+zoom+")",transformOrigin:x+"% "+y+"%"}}/></div>}
 <h1 style={{color}}>{data[fields[0]]||"Nama Anda"}</h1><strong>{data[fields[1]]||"Posisi yang dilamar"}</strong><p>{contact}</p><div style={{clear:"both"}}/>
 {sections.filter(k=>data[k]?.trim()).map(k=><div className="cv-section" key={k}><h3 style={{color,borderColor:color}}>{k.toUpperCase()}</h3><p>{data[k]}</p></div>)}
 </div><button className="cv-download" type="button" disabled={busy} onClick={()=>void pdf()}>{busy?"Membuat PDF…":"Unduh PDF A4"}</button>{error&&<p role="alert">{error}</p>}<p className="hint">Preview mengikuti isi CV; PDF dapat terdiri dari beberapa halaman.</p></section></div></main><NavPublik/>
 <style jsx>{`
 .cv-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:20px;align-items:start;margin-top:16px}.cv-form,.cv-preview{min-width:0}.cv-form h2,.cv-preview h2{font-size:18px;margin:20px 0 12px}.cv-form label{display:block;font-weight:600;margin:10px 0}.cv-form input:not([type=checkbox]):not([type=color]),.cv-form textarea{display:block;width:100%;box-sizing:border-box;margin-top:5px;padding:10px;border:1px solid #aab2bd;border-radius:8px;font:inherit}.cv-templates{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.cv-templates button{padding:8px;border:1px solid #aab2bd;border-radius:8px;background:white;color:#222;font-size:11px;cursor:pointer}.cv-templates button[aria-pressed=true]{outline:2px solid #b91c1c}.cv-mini{display:block;background:#f5f5f5;padding:6px;text-align:left;margin-bottom:6px}.cv-mini i{display:block;height:2px;background:#ccc;margin:5px 0}.cv-paper{background:white;color:#222;min-height:560px;padding:7%;box-shadow:0 2px 12px #0002;overflow-wrap:anywhere;font-size:12px}.cv-paper h1{font-size:24px;line-height:1.2;margin:0 0 8px}.cv-paper p{white-space:pre-wrap;margin:7px 0}.cv-photo{float:right;width:22%;overflow:hidden;margin:0 0 10px 12px}.cv-photo img{width:100%;height:100%;object-fit:cover;display:block}.cv-section h3{font-size:12px;border-bottom:1px solid;padding-bottom:5px;margin:16px 0 5px}.cv-download{width:100%;padding:14px;margin-top:16px;border:0;border-radius:8px;background:#b91c1c;color:white;font-weight:bold;cursor:pointer}@media(max-width:760px){.cv-layout{grid-template-columns:1fr}.cv-paper{min-height:460px}}
 `}</style></>;
}
