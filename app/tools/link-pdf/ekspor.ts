import { columns, csv, headers, type Row } from "./model";

export function simpan(blob:Blob,name:string){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download=name;
  document.body.appendChild(a);
  a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
export async function ekspor(rows:Row[],example:boolean,format:"Excel"|"CSV"){
  const title=(example?"Contoh-":"")+"Link-PDF";
  if(format==="CSV"){
    simpan(new Blob([csv(rows)],{type:"text/csv;charset=utf-8"}),title+".csv");
    return;
  }
  const mod=(await import("exceljs")) as unknown as typeof import("exceljs") & {default?:typeof import("exceljs")};
  const Excel=mod.default??mod;
  const book=new Excel.Workbook();
  book.creator="SBTP-FSBI Madiun";
  const s=book.addWorksheet("Daftar PDF",{views:[{state:"frozen",ySplit:5,xSplit:1,showGridLines:false}],
    pageSetup:{orientation:"landscape",fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:"1:5"}});
  [19,21,32,21,61,53].forEach((width,i)=>{s.getColumn(i+1).width=width;});
  const bg=(argb:string)=>({type:"pattern" as const,pattern:"solid" as const,fgColor:{argb:"FF"+argb}});
  const font=(color:string,bold=false,size=10)=>({name:"Calibri",size,bold,color:{argb:"FF"+color}});
  for(const [i,text] of ["link dibuat otomatis menggunakan fsbimadiun.or.id",example?
    "Simulasi dengan data fiktif. URL contoh tidak membuka dokumen karyawan.":
    "Izin akses mengikuti Google Drive. Periksa baris yang ditandai sebelum membagikan link."].entries()){
    s.mergeCells(i+1,1,i+1,6);
    const c=s.getCell(i+1,1);
    c.value=text;c.fill=bg(i?"FFF0F2":"AA0925");c.font=font(i?"74202E":"FFFFFF",!i,i?11:16);
    c.alignment={vertical:"middle",indent:1};s.getRow(i+1).height=i?24:35;
  }
  const ready=rows.filter(r=>r.status==="Siap").length;
  const summary=s.getRow(3);
  summary.values=["Total PDF",rows.length,"Siap",ready,"Perlu dicek",rows.length-ready];
  summary.height=26;
  summary.eachCell(c=>{c.font=font("203043",true,11);c.fill=bg("F0F3F6");c.alignment={horizontal:"center",vertical:"middle"};});
  s.getRow(4).height=7;
  const head=s.getRow(5);
  head.values=headers;head.height=25;
  head.eachCell(c=>{c.fill=bg("AA0925");c.font=font("FFFFFF",true,11);c.alignment={vertical:"middle",indent:1};});
  rows.forEach((record,i)=>{
    const row=s.addRow(columns(record));
    row.height=Math.max(34,15*Math.ceil(Math.max((record.original||record.file).length/42,record.name.length/24,record.url.length/48))+6);
    row.eachCell((c,j)=>{
      c.font=font("172635");
      c.alignment={vertical:"middle",wrapText:true,indent:1};
      if(i%2)c.fill=bg("F4F7F9");
      if(j===1||j===2)c.numFmt="@";
    });
    const status=row.getCell(4);
    status.fill=bg(record.status==="Siap"?"E4F6ED":record.status==="No. ganda"?"FFF0D5":"FFE4E9");
    status.font=font(record.status==="Siap"?"14603E":record.status==="No. ganda"?"915200":"A20C32",true);
    if(!example){
      const url=row.getCell(5);
      url.value={text:record.url,hyperlink:record.url};
      url.font={...font("105BB4"),underline:true};
    }
  });
  s.autoFilter={from:"A5",to:"F"+(rows.length+5)};
  const data=await book.xlsx.writeBuffer();
  simpan(new Blob([data],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),title+".xlsx");
}
