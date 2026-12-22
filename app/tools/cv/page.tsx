"use client";
import { useState, useEffect } from "react";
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
 const [idx,setIdx]=useState(1);
 const [custom,setCustom]=useState("");
 const [photo,setPhoto]=useState("");
 const [zoom,setZoom]=useState(1);
 const [x,setX]=useState(50);
 const [y,setY]=useState(50);
 const [round,setRound]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [ready,setReady]=useState(false);
 const [save,setSave]=useState(false);
 useEffect(()=>{try{const raw=localStorage.getItem("fsbi-cv-v1");if(raw){const d=JSON.parse(raw);setData(d.data||{});setIdx(Number.isInteger(d.idx)&&templates[d.idx]?d.idx:1);setCustom(d.custom||"");setPhoto(typeof d.photo==="string" && d.photo.startsWith("data:image/jpeg;base64,")?d.photo:"");setZoom(d.zoom||1);setX(d.x??50);setY(d.y??50);setRound(!!d.round);setSave(true);}}catch{}setReady(true);},[]);
 useEffect(()=>{if(!ready)return;try{if(save)localStorage.setItem("fsbi-cv-v1",JSON.stringify({data,idx,custom,photo,zoom,x,y,round}));else localStorage.removeItem("fsbi-cv-v1");}catch{setError("Penyimpanan lokal penuh atau tidak tersedia.");}},[ready,save,data,idx,custom,photo,zoom,x,y,round]);
 const t=templates[idx], color=custom||t.color;
 const change=(k:string,v:string)=>setData(d=>({...d,[k]:v}));
 const contact=fields.slice(2).map(k=>data[k]).filter(Boolean).join(" | ");
 const visiblePhoto=photo && idx!==0;
 async function upload(file?:File){
  if(!file)return;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10000000){setError("Pilih JPG, PNG atau WebP maksimal 10 MB.");return;}
  const url=URL.createObjectURL(file);
  try{const im=new Image();im.src=url;await im.decode();const c=document.createElement("canvas");const s=Math.min(1,1200/Math.max(im.width,im.height));c.width=Math.max(1,Math.round(im.width*s));c.height=Math.max(1,Math.round(im.height*s));const ctx=c.getContext("2d")!;ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);setPhoto(c.toDataURL("image/jpeg",.9));setZoom(1);setX(50);setY(50);setError("");}catch{setError("Foto tidak dapat dibaca.");}finally{URL.revokeObjectURL(url);}
 }
 const centered = idx === 3 || idx === 4;
 const order = [
   [0,1,2,3,4,5,6,7], [0,1,6,2,3,4,5,7], [3,4,1,2,0,5,6,7],
   [0,2,5,6,1,3,4,7], [0,1,2,5,3,4,6,7], [0,3,6,1,2,5,4,7]
 ][idx].map(i => sections[i]).filter(k => data[k]?.trim());
 const heading = (k:string) => idx === 4 ? k : k.toUpperCase();
 const filename = "CV-" + (data[fields[0]] || "").trim().replace(/[\\/:*?"<>|]/g,"-");
 const [format,setFormat] = useState("");
 async function crop(){
   if(!visiblePhoto) return "";
   const im = new Image();
   im.src = photo;
   await im.decode();
   const c = document.createElement("canvas");
   c.width = 450;
   c.height = round ? 450 : 600;
   const ctx = c.getContext("2d")!;
   ctx.fillStyle = "#fff";
   ctx.fillRect(0,0,c.width,c.height);
   if(round){
     ctx.beginPath();
     ctx.arc(225,225,225,0,Math.PI*2);
     ctx.clip();
   }
   const scale = Math.max(c.width/im.width,c.height/im.height)*zoom;
   const w = im.width*scale, h = im.height*scale;
   ctx.drawImage(im,(c.width-w)*x/100,(c.height-h)*y/100,w,h);
   return c.toDataURL("image/jpeg",.94);
 }
 async function word(image:string){
   const {Document,Packer,Paragraph,TextRun,ImageRun,BorderStyle}=await import("docx");
   const children: InstanceType<typeof Paragraph>[]=[];
   const hex=color.slice(1);
   const rule=(size:number)=>({color:hex,style:BorderStyle.SINGLE,size,space:4});
   const align = centered ? "center" : "left";
   const font = idx===4 ? "Times New Roman" : "Arial";
   if(image){
     const bytes=Uint8Array.from(atob(image.split(",")[1]),v=>v.charCodeAt(0));
     children.push(new Paragraph({
       alignment: centered ? "center" : "right", keepNext:true,
       children:[new ImageRun({type:"jpg",data:bytes,transformation:{width:100,height:round?100:133}})]
     }));
   }
   const header = [data[fields[0]],data[fields[1]],contact];
   header.forEach((s,i)=>{
     if(!s) return;
     children.push(new Paragraph({
       alignment:align, spacing:{after:90},keepNext:true,
       border:i===0 && idx===1 ? {top:rule(28)} : undefined,
       children:[new TextRun({text:s,size:[48,26,20][i],bold:i<2 && idx!==4,color:i?"333333":hex,font})]
     }));
   });
   for(const k of order){
     children.push(new Paragraph({
       spacing:{before:210,after:110},keepNext:true,
       alignment:idx===4?"center":"left",
       border:idx===5?{left:rule(24)}:idx===2?{top:rule(10)}:idx===4?undefined:{bottom:rule(5)},
       children:[new TextRun({text:heading(k),size:idx===4?30:22,bold:idx!==4,color:hex,font})]
     }));
     for(const line of data[k].trim().split("\n")){
       children.push(new Paragraph({spacing:{after:50},children:[new TextRun({text:line,size:22,color:"222222",font})]}));
     }
   }
   const doc=new Document({sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:900,bottom:900,left:1000,right:1000}}},children}]});
   const url=URL.createObjectURL(await Packer.toBlob(doc));
   const a=document.createElement("a");
   a.href=url;
   a.download=filename+".docx";
   a.click();
   setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 async function pdf(image:string){
   const {jsPDF}=await import("jspdf");
   const doc=new jsPDF();
   let py=21;
   if(idx===1){doc.setFillColor(color);doc.rect(18,11,174,3,"F");}
   if(image){
     const h=round?30:40;
     doc.addImage(image,"JPEG",centered?90:162,15,30,h);
     if(centered) py=h+26;
   }
   function page(){doc.addPage();py=20;}
   function lines(str:string,size:number,bold=false,center=false,width=174){
     doc.setFont(t.font,bold?"bold":"normal");
     doc.setFontSize(size);
     for(const line of doc.splitTextToSize(str,width) as string[]){
       if(py>278)page();
       doc.text(line,center?105:18,py,{align:center?"center":"left"});
       py+=size*.45+1;
     }
   }
   const width=image&&!centered?137:174;
   doc.setTextColor(color);
   lines(data[fields[0]],24,idx!==4,centered,width);
   doc.setTextColor("#333333");
   if(data[fields[1]])lines(data[fields[1]],13,idx!==4,centered,width);
   if(contact)lines(contact,10,false,centered,width);
   if(image&&!centered)py=Math.max(py,round?48:58);
   for(const k of order){
     py+=6;
     if(py>260)page();
     doc.setTextColor(color);
     doc.setDrawColor(color);
     doc.setLineWidth(idx===2 ? .55 : .25);
     if(idx===5){doc.setFillColor(color);doc.rect(18,py-4,1.6,5,"F");}
     else if(idx!==4){const y=py+(idx===2?-5:2);doc.line(18,y,192,y);}
     doc.setFont(t.font,idx===4?"normal":"bold");
     doc.setFontSize(idx===4?15:11);
     doc.text(heading(k),idx===4?105:idx===5?22:18,py,{align:idx===4?"center":"left"});
     py+=9;
     doc.setTextColor("#222222");
     for(const line of data[k].trim().split("\n")){
       if(line.trim()) lines(line,11); else py+=3;
     }
   }
   doc.save(filename+".pdf");
 }
 async function download(kind:"Word"|"PDF"){
   if(!data[fields[0]]?.trim()){setError("Isi nama lengkap terlebih dahulu.");return;}
   setBusy(true);
   setFormat(kind);
   setError("");
   try{
     const image=await crop();
     if(kind==="Word") await word(image); else await pdf(image);
   }catch{setError(kind+" gagal dibuat. Silakan coba lagi.");}
   finally{setBusy(false);setFormat("");}
 }
 return <><Band><div className="hero"><div className="slogan">Pusat karier</div><h1>CV Builder 2027</h1><p>Buat CV profesional gratis, tanpa watermark.</p></div></Band><main className="page cv-builder"><BalikAlat/>
 <div className="cv-layout"><section className="cv-form"><h2>1. Pilih template</h2><div className="cv-templates">{templates.map((a,i)=><button type="button" key={a.name} aria-pressed={idx===i} onClick={()=>{setIdx(i);setCustom("");}}><span className="cv-mini" style={{textAlign:i===3||i===4?"center":"left",fontFamily:i===4?"Georgia,serif":"Arial",borderTop:i===1?"5px solid "+a.color:undefined,borderLeft:i===5?"4px solid "+a.color:undefined}}><b style={{color:a.color}}>Nama Anda</b><i style={{background:i===2?a.color:undefined}}/><i/><i style={{width:"65%"}}/><i/></span>{a.name}</button>)}</div>
 <label>Warna aksen <input type="color" value={color} onChange={e=>setCustom(e.target.value)}/></label>
 <a href="#lihat-cv">Lihat pratinjau dan unduh ↓</a><h2 id="isi-cv">2. Data pribadi</h2>{fields.map(k=><label key={k}>{k}<input value={data[k]||""} onChange={e=>change(k,e.target.value)} /></label>)}
 <h2>3. Foto (opsional)</h2><p>{idx===0?"Pilih template selain ATS untuk menampilkan foto.":"JPG, PNG atau WebP hingga 10 MB."}</p><input aria-label="Unggah foto" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{void upload(e.target.files?.[0]);e.target.value="";}}/>
 {photo&&<><div className="cv-photo" style={{float:"none",width:112,margin:"12px auto",aspectRatio:round?"1":"3/4",borderRadius:round?"50%":4}}><img alt="Potongan foto" src={photo} style={{objectPosition:x+"% "+y+"%",transform:"scale("+zoom+")",transformOrigin:x+"% "+y+"%"}}/></div><label>Zoom<input type="range" min="1" max="3" step=".05" value={zoom} onChange={e=>setZoom(+e.target.value)}/></label><label>Posisi horizontal<input type="range" min="0" max="100" value={x} onChange={e=>setX(+e.target.value)}/></label><label>Posisi vertikal<input type="range" min="0" max="100" value={y} onChange={e=>setY(+e.target.value)}/></label><label><input type="checkbox" checked={round} onChange={e=>setRound(e.target.checked)}/> Foto bulat</label><button type="button" onClick={()=>setPhoto("")}>Hapus foto</button></>}
 <h2>4. Isi CV</h2>{sections.map(k=><label key={k}>{k}<textarea rows={k==="Pengalaman kerja"?5:3} placeholder={k==="Pengalaman kerja"?"Jabatan | Perusahaan | Tahun\nTugas dan pencapaian":k==="Pendidikan"?"Sekolah / Universitas | Jurusan | Tahun":"Isi sesuai kebutuhan; kosongkan jika tidak ada."} value={data[k]||""} onChange={e=>change(k,e.target.value)}/></label>)}
 <label><input type="checkbox" checked={save} onChange={e=>setSave(e.target.checked)}/> Simpan otomatis di perangkat ini</label><p className="hint">Data tidak dikirim ke server. Matikan untuk menghapus salinan di browser ini. Hindari penyimpanan pada perangkat umum.</p></section>
 <section className="cv-preview" id="lihat-cv"><h2>Pratinjau CV</h2><div className={"cv-paper cv-style-"+idx} style={{fontFamily:t.font==="times"?"Georgia, serif":"Arial, sans-serif",}}>
 <div style={{textAlign:centered?"center":"left",borderTop:idx===1?"6px solid "+color:undefined,paddingTop:idx===1?10:0}}>{visiblePhoto&&<div className="cv-photo" style={{float:centered?"none":"right",margin:centered?"0 auto 12px":"0 0 10px 12px",width:"17.24%",borderRadius:round?"50%":4,aspectRatio:round?"1":"3/4"}}><img alt="Foto CV" src={photo} style={{objectPosition:x+"% "+y+"%",transform:"scale("+zoom+")",transformOrigin:x+"% "+y+"%"}}/></div>}
 <h1 style={{color}}>{data[fields[0]]||"Nama Anda"}</h1><strong>{data[fields[1]]||"Posisi yang dilamar"}</strong><p>{contact}</p><div style={{clear:"both"}}/></div>
 {order.map(k=><div className="cv-section" key={k}><h3 style={{color,borderColor:color}}>{heading(k)}</h3><p>{data[k]}</p></div>)}
 </div><button className="cv-download" type="button" disabled={busy} onClick={()=>void download("PDF")}>{format==="PDF"?"Membuat PDF…":"Unduh PDF A4"}</button><button className="cv-download" type="button" disabled={busy} onClick={()=>void download("Word")}>{format==="Word"?"Membuat Word…":"Unduh Word (.docx)"}</button>{error&&<p role="alert">{error}</p>}<p className="hint">Posisi foto dan pembagian halaman dapat berbeda di Word. <a href="#isi-cv">Kembali ke formulir ↑</a></p></section></div></main><NavPublik/>
 <style jsx>{`
 .cv-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr);gap:20px;align-items:start;margin-top:16px}.cv-form,.cv-preview{min-width:0}.cv-form h2,.cv-preview h2{font-size:18px;margin:20px 0 12px}.cv-form label{display:block;font-weight:600;margin:10px 0}.cv-form input:not([type=checkbox]):not([type=color]),.cv-form textarea{display:block;width:100%;box-sizing:border-box;margin-top:5px;padding:10px;border:1px solid #aab2bd;border-radius:8px;font:inherit}.cv-templates{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.cv-templates button{padding:8px;border:1px solid #aab2bd;border-radius:8px;background:white;color:#222;font-size:11px;cursor:pointer}.cv-templates button[aria-pressed=true]{outline:2px solid #b91c1c}.cv-mini{display:block;background:#f5f5f5;padding:6px;text-align:left;margin-bottom:6px}.cv-mini i{display:block;height:2px;background:#ccc;margin:5px 0}.cv-paper{background:white;color:#222;width:100%;box-sizing:border-box;aspect-ratio:210/297;min-height:420px;padding:7%;box-shadow:0 2px 12px #0002;overflow-wrap:anywhere;font-size:12px}.cv-style-2 .cv-section h3{border-top:2px solid;border-bottom:none;padding-top:6px}.cv-style-4 .cv-section h3{text-align:center;font-size:16px;font-weight:400;border:none}.cv-style-4 strong{font-weight:400}.cv-preview,#isi-cv{scroll-margin-top:90px}@media(min-width:761px){.cv-preview{position:sticky;top:84px;max-height:calc(100dvh - 100px);overflow:auto;padding:8px}}.cv-style-4 h1{font-weight:400;letter-spacing:1px}.cv-style-5 .cv-section h3{border-left:4px solid;border-bottom:none;padding-left:8px}.cv-paper h1{font-size:24px;line-height:1.2;margin:0 0 8px}.cv-paper p{white-space:pre-wrap;margin:7px 0}.cv-photo{float:right;width:22%;overflow:hidden;margin:0 0 10px 12px}.cv-photo img{max-width:none;width:100%;height:100%;object-fit:cover;display:block}.cv-section h3{font-size:12px;border-bottom:1px solid;padding-bottom:5px;margin:16px 0 5px}.cv-download{width:100%;padding:14px;margin-top:16px;border:0;border-radius:8px;background:#b91c1c;color:white;font-weight:bold;cursor:pointer}@media(max-width:760px){.cv-layout{grid-template-columns:1fr}.cv-paper{min-height:460px}}
 `}</style></>;
}
