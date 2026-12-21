window.fsbiExtract=async file=>{
 if(file.size>12*1024*1024)throw Error("Batas berkas 12 MB.");
 const raw=new Uint8Array(await file.arrayBuffer());
 if(/\.txt$/i.test(file.name))return new TextDecoder().decode(raw);
 if(/\.docx$/i.test(file.name)){
  const {unzipSync}=await import('./zip.mjs');
  const doc=unzipSync(raw,{filter:f=>f.name==='word/document.xml'&&f.originalSize<12000000})['word/document.xml'];
  if(!doc)throw Error('Isi DOCX tidak ditemukan atau terlalu besar.');
  const xml=new DOMParser().parseFromString(new TextDecoder().decode(doc),'application/xml');
  return [...xml.getElementsByTagNameNS('*','p')].map(p=>p.textContent).join('\n');
 }
 if(!/\.pdf$/i.test(file.name))throw Error('Pilih PDF teks, DOCX atau TXT.');
 const pdf=await import('./pdf.min.mjs');
 pdf.GlobalWorkerOptions.workerSrc='/k-ai/pdf.worker.min.mjs';
 const job=pdf.getDocument({data:raw,isEvalSupported:false,disableFontFace:true,useSystemFonts:false});
 try{
  const doc=await job.promise;
  if(doc.numPages>400)throw Error('Batas 400 halaman.');
  let text='';
  for(let i=1;i<=doc.numPages;i++){
   const page=await doc.getPage(i);
   const p=await page.getTextContent();
   text+=p.items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join('')+'\n';
   page.cleanup();
   if(text.length>500000)throw Error('Pisahkan dokumen menjadi beberapa bagian.');
  }
  return text;
 }finally{await job.destroy()}
};
