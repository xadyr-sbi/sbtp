export const fields = ["Nama lengkap","Posisi yang dilamar","Email","Nomor HP","Domisili","LinkedIn / Portofolio"];
export const sections = ["Profil profesional","Pengalaman kerja","Pendidikan","Keahlian","Sertifikasi / Pelatihan","Organisasi","Prestasi","Bahasa"];
export type Values = Record<string,string>;

// Stable indices preserve locally saved CVs, irrespective of gallery order.
export const templates = [
  {name:"ATS Klasik", note:"Satu kolom tanpa foto untuk portal rekrutmen.", color:"#202834", main:[0,1,2,3,4,5,6,7], side:[]},
  {name:"Eksekutif", note:"Kolom navy untuk kontak dan keahlian. Pengalaman tampil di kanan.", color:"#15344a", main:[0,1,2,5,6], side:[3,4,7]},
  {name:"Industri", note:"Keahlian teknis dan sertifikasi di samping riwayat kerja.", color:"#23313c", main:[0,1,2,5,6], side:[3,4,7]},
  {name:"Lulusan Baru", note:"Pendidikan, organisasi, dan prestasi tampil lebih awal.", color:"#0a6459", main:[0,2,5,6,1,3,4,7], side:[]},
  {name:"Editorial", note:"Huruf klasik dan warna hangat untuk profil profesional.", color:"#804939", main:[0,1,2,5,6], side:[4,3,7]},
  {name:"Studio", note:"Aksen geometris dan ruang untuk portofolio serta pencapaian.", color:"#4b3cb0", main:[0,6,1,2,5], side:[3,7,4]},
];
export const gallery = [1,4,2,3,5,0];
export const sample: Values = {
  "Nama lengkap":"Nadia Pratiwi",
  "Posisi yang dilamar":"Staf Quality Control",
  Email:"nadia@example.com",
  "Nomor HP":"0812 0000 0000",
  Domisili:"Madiun, Jawa Timur",
  "LinkedIn / Portofolio":"nadia.example.com",
  "Profil profesional":"Berpengalaman empat tahun di bidang pengendalian mutu manufaktur. Terbiasa membaca gambar teknik, memeriksa dimensi komponen, dan menelusuri penyebab cacat bersama tim produksi.",
  "Pengalaman kerja":"Staf Quality Control | PT Karya Presisi | 2024 – Sekarang\n- Memeriksa 180 komponen per sif menggunakan jangka sorong dan mikrometer.\n- Menyusun panduan inspeksi yang mengurangi waktu pemeriksaan dari 15 menjadi 10 menit per lot.\n\nOperator Produksi | PT Cipta Mesin | 2022 – 2024\n- Menyetel mesin sebelum produksi dan mencatat hasil pemeriksaan awal setiap sif.\n- Mendampingi enam operator baru dalam penerapan standar kerja dan keselamatan.",
  Pendidikan:"D3 Teknik Mesin | Politeknik Madiun | 2019 – 2022\nProyek akhir tentang perbaikan alat bantu ukur untuk inspeksi komponen.",
  Keahlian:"Inspeksi visual\nKalibrasi alat ukur\nAnalisis akar masalah\nMicrosoft Excel\nGambar teknik\nPenerapan 5R",
  "Sertifikasi / Pelatihan":"Audit Internal ISO 9001\nPelatihan K3 Industri\nPengukuran Presisi",
  Prestasi:"Meraih penghargaan tim perbaikan mutu terbaik atas usulan penyederhanaan proses inspeksi pada 2025.",
  Bahasa:"Indonesia (aktif)\nInggris (menengah)"
};
export const labels = ["Profil", "Pengalaman kerja", "Pendidikan", "Keahlian", "Pelatihan & sertifikasi", "Organisasi", "Prestasi", "Bahasa", "Kontak"];
export const contacts = (data:Values) => fields.slice(2).map(k=>data[k]?.trim()).filter(Boolean);
export const isSideContact = (id:number) => id===1 || id===4 || id===5;
export function groups(id:number, data:Values){
  const t=templates[id];
  const filled=(i:number)=>i===8 ? contacts(data).length>0 : !!data[sections[i]]?.trim();
  return {
    main:t.main.filter(filled),
    side:(isSideContact(id) ? [8,...t.side] : t.side).filter(filled)
  };
}

export type Row = {kind:"text"|"title"|"detail"|"bullet"|"item", value:string, space:number};
export function rows(i:number, data:Values): Row[] {
  if(i===8) return contacts(data).map(value=>({kind:"text",value,space:5}));
  const lines=(data[sections[i]] || "").trim().split(/\r?\n/);
  const out:Row[]=[];
  let gap=0;
  for(const raw of lines){
    const value=raw.trim();
    if(!value){gap=8; continue;}
    if([1,2,5].includes(i) && value.includes("|")){
      const [title,...rest]=value.split("|").map(s=>s.trim()).filter(Boolean);
      if(title) out.push({kind:"title",value:title,space:out.length?11:0});
      if(rest.length) out.push({kind:"detail",value:rest.join("  ·  "),space:2});
    }else if(/^[-*•]\s+/.test(value)){
      out.push({kind:"bullet",value:value.slice(1).trim(),space:gap||3});
    }else{
      const item=i===3||i===4||i===7;
      out.push({kind:item?"item":"text",value,space:gap||(item?6:3)});
    }
    gap=0;
  }
  return out;
}

// Keep text legible on both white paper and dark fills.
export function mix(a:string,b:string,amount:number){
  return "#"+[1,3,5].map(i=>{
    const x=parseInt(a.slice(i,i+2),16), y=parseInt(b.slice(i,i+2),16);
    return Math.round(x+(y-x)*amount).toString(16).padStart(2,"0");
  }).join("");
}
export function palette(id:number, chosen:string){
  const base=chosen||templates[id].color;
  let ink=base;
  const light=()=>[1,3,5].reduce((v,i,j)=>{
    const c=parseInt(ink.slice(i,i+2),16)/255;
    return v+[.2126,.7152,.0722][j]*(c<.04?c/12.92:((c+.055)/1.055)**2.4);
  },0);
  if(/^#[0-9a-f]{6}$/i.test(ink)){
    while(light()>.18) ink=mix(ink,"#000000",.09);
  } else ink=templates[id].color;
  const accent=["#384251","#efbe75","#ffb631","#75d2af","#be8568","#ff9368"][id];
  return {ink,accent,pale:mix(ink,"#ffffff",id===3 ? .87 : .92), softer:mix(ink,"#ffffff",.962)};
}
