import { calculate, label, saveFile, type Project } from "./model";
import { isPdf } from "./arsip";
import type { Anchor, Worksheet, Cell, CellValue } from "exceljs";

const currency='"Rp" #,##0;[Red]("Rp" #,##0);"Rp" 0';
const navy="FF153849", green="FF086A60", white="FFFFFFFF";
function paint(cell:Cell,argb:string){
  cell.fill={type:"pattern",pattern:"solid",fgColor:{argb}};
}
function body(ws:Worksheet,values:CellValue[],height=27){
  const row=ws.addRow(values);
  row.height=height;
  row.eachCell(c=>{
    c.font={name:"Calibri",size:11,color:{argb:navy}};
    c.alignment={vertical:"middle",wrapText:true,indent:1};
    paint(c,row.number%2?"FFF0F7F6":white);
  });
  return row;
}
function formula(expression:string,result:number){
  return {formula:expression,result};
}
const amount=(ws:Worksheet,...cols:number[])=>cols.forEach(c=>ws.getColumn(c).numFmt=currency);
export async function exportBook(p:Project){
  const mod=(await import("exceljs")) as unknown as typeof import("exceljs") & { default?:typeof import("exceljs") };
  const Excel=mod.default??mod;
  const wb=new Excel.Workbook();
  wb.creator="FSBI Madiun";
  wb.calcProperties.fullCalcOnLoad=true;
  const {plan:t,entries}=p;
  const {capital,sales,expenses,investors,real,projected,balance,need}=calculate(p);
  function sheet(name:string,description:string,names:string[],widths:number[]){
    const ws=wb.addWorksheet(name,{views:[{state:"frozen",ySplit:3,showGridLines:false}],
      pageSetup:{paperSize:9,orientation:widths.length>=5?"landscape":"portrait",fitToPage:true,fitToWidth:1,fitToHeight:0,printTitlesRow:"1:3"}});
    widths.forEach((w,i)=>ws.getColumn(i+1).width=w);
    [t.title+"  /  "+name,description].forEach((v,i)=>{
      const row=ws.addRow([v]);row.height=i?35:40;
      ws.mergeCells(i+1,1,i+1,widths.length);
      const c=row.getCell(1);paint(c,i?"FFE7EFEE":navy);
      c.font={name:"Calibri",size:i?11:15,bold:!i,color:{argb:i?navy:white}};
      c.alignment={vertical:"middle",indent:1,wrapText:true};
    });
    const head=ws.addRow(names);head.height=30;
    head.eachCell(c=>{
      c.font={name:"Calibri",size:11,bold:true,color:{argb:white}};
      c.alignment={vertical:"middle",indent:1,wrapText:true};paint(c,green);
    });
    return ws;
  }
  const main=sheet("Ringkasan",t.owner+"  ·  "+t.period+"  ·  Realisasi satu periode, sebelum pembayaran bagi hasil.",
    ["Indikator","Nilai","Penjelasan"],[31,25,52]);
  const plan=sheet("Proposal","Rencana usaha. Estimasi belum tentu sama dengan hasil aktual.",
    ["Uraian","Isi proposal"],[31,75]);
  const people=sheet("Pemodal","Satu baris untuk setiap orang. Jumlah setoran tidak memengaruhi bagian laba.",
    ["Tanggal","Nama / kode","Setoran","Bagian laba","Keterangan","Bukti"],[16,29,22,22,40,14]);
  const cash=sheet("Kas","Pendapatan dan pengeluaran operasional. Modal dicatat di lembar Pemodal.",
    ["Tanggal","Uraian","Pendapatan","Pengeluaran","Catatan","Bukti"],[16,30,22,22,43,14]);
  const production=sheet("Produksi","Hasil produksi per satuan. Pendapatan baru dicatat di Kas saat ada penjualan.",
    ["Tanggal","Produk","Jumlah","Satuan","Catatan","Bukti"],[16,29,15,16,48,14]);
  const evidence=sheet("Bukti","Foto disematkan di sini. PDF tercatat menurut nama berkas dan disertakan dalam cadangan JSON.",
    ["ID","Tanggal","Jenis","Uraian","Nilai / jumlah","Nama berkas","Bukti"],[11,16,18,28,22,32,34]);
  amount(people,3,4);amount(cash,3,4);
  function detail(key:string,value:CellValue,explain:string,format=currency,highlight=false){
    const row=body(main,[key,value,explain],34);
    row.getCell(2).numFmt=format;
    if(highlight)row.eachCell(c=>{paint(c,"FFD8EEE9");c.font={...c.font,bold:true};});
  }
  detail("Kebutuhan dana",formula("Proposal!B8",t.goal),"Target dari proposal.");
  detail("Modal terkumpul",formula("SUM(Pemodal!C:C)",capital),"Setoran untuk modal usaha.");
  detail("Kekurangan dana",formula("MAX(0,B4-B5)",Math.max(0,need)),"Nol bila target sudah terpenuhi.");
  detail("Jumlah pemodal",formula("COUNT(Pemodal!C:C)",real.count),"Jumlah orang yang sudah menyetor.","0");
  detail("Pendapatan",formula("SUM(Kas!C:C)",sales),"Total pemasukan usaha.");
  detail("Pengeluaran",formula("SUM(Kas!D:D)",expenses),"Biaya operasional tercatat.");
  detail("Laba / rugi tercatat",formula("B8-B9",real.net),"Pendapatan dikurangi biaya.",currency,true);
  detail("Persentase pelaksana",t.rate/10000,"Diatur oleh pelaksana untuk periode ini.","0.00%");
  detail("Bagian pelaksana",formula("ROUNDDOWN(ROUND(MAX(0,B10)*B11,4),0)",real.manager),"Dibulatkan ke bawah dalam rupiah.");
  detail("Porsi untuk pemodal",formula("MAX(0,B10)-B12",real.pool),"Sisa laba setelah bagian pelaksana.");
  detail("Per pemodal",formula("IF(B7>0,ROUNDDOWN(B13/B7,0),0)",real.each),"Sama untuk setiap pemodal, berapa pun setorannya.",currency,true);
  detail("Total alokasi pemodal",formula("B7*B14",real.distributed),"Jumlah pemodal × bagian per orang.");
  detail("Belum terbagi",formula("B13-B15",real.left),"Sisa pembulatan atau belum ada pemodal.");
  detail("Kas sebelum bagi hasil",formula("B5+B10",balance),"Modal + pendapatan − pengeluaran.");
  detail("Kas setelah alokasi",formula("B17-B12-B15",balance-real.manager-real.distributed),"Simulasi setelah alokasi, bukan bukti pembayaran.");
  detail("Kelebihan modal",formula("MAX(0,B5-B4)",Math.max(0,-need)),"Selisih di atas kebutuhan modal.");

  function field(key:string,value:CellValue,fmt?:string){
    const txt=typeof value==="string"?value:"";
    const lines=txt.split("\n").reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/60)),0);
    const row=body(plan,[key,value],Math.min(400,Math.max(30,lines*18+12)));
    if(fmt)row.getCell(2).numFmt=fmt;
  }
  field("Nama usaha",t.title);field("Pelaksana",t.owner);field("Periode",t.period);
  field("Tujuan dan kegiatan",t.description);
  field("Kebutuhan dana",t.goal,currency);field("Target pemodal",t.people,"0");
  field("Penggunaan dana",t.use);field("Risiko dan mitigasi",t.risk);
  field("Estimasi pendapatan",t.estimate,currency);field("Estimasi pengeluaran",t.cost,currency);
  field("Proyeksi laba / rugi",formula("B12-B13",projected.net),currency);
  field("Porsi pelaksana",formula("Ringkasan!B11",t.rate/10000),"0.00%");
  field("Proyeksi pelaksana",formula("ROUNDDOWN(ROUND(MAX(0,B14)*B15,4),0)",projected.manager),currency);
  field("Proyeksi per pemodal",formula("IF(B9>0,ROUNDDOWN((MAX(0,B14)-B16)/B9,0),0)",projected.each),currency);
  field("Sisa proyeksi",formula("MAX(0,B14)-B16-B17*B9",projected.left),currency);
  field("Aturan pembagian","Jika ada laba, pelaksana menerima persentase yang ditentukan. Sisanya dibagi rata per pemodal yang terdaftar. Bila rugi, tidak ada pembagian. Modal pokok dicatat terpisah.");
  let seq=0;
  for(const r of [...entries].sort((a,b)=>a.date.localeCompare(b.date))){
    const ids:string[]=[];
    for(const proof of r.proofs){
      const id="B"+(++seq);ids.push(id);
      const pdf=isPdf(proof);
      const row=body(evidence,[id,r.date,r.kind,r.title,label(r),proof.name,pdf?"PDF di cadangan":""],pdf?68:150);
      if(!pdf){
        const file=wb.addImage({base64:proof.src,extension:"jpeg"});
        const img=new Image();img.src=proof.src;await img.decode();
        const size=Math.min(202/img.width,180/img.height);
        // Two corners keep editAs on a twoCellAnchor, which also works in strict readers.
        // ExcelJS accepts native offsets in EMUs (9,525 per pixel at 96 dpi).
        const corner=(x:number,y:number)=>({
          nativeCol:6,nativeRow:row.number-1,
          nativeColOff:Math.round(x*9525),nativeRowOff:Math.round(y*9525)
        } as Anchor);
        const width=img.width*size,height=img.height*size;
        const left=(224-width)/2,top=(200-height)/2;
        evidence.addImage(file,{tl:corner(left,top),br:corner(left+width,top+height),editAs:"oneCell"});
      }
    }
    const last=[r.note,ids.join(", ")];
    const h=Math.min(395,Math.max(49,18*Math.ceil(r.note.length/33)+14,17*Math.ceil(r.title.length/22)+8));
    if(r.kind==="Pemodal")body(people,[r.date,r.title,r.amount,formula("Ringkasan!$B$14",real.each),...last],h);
    else if(r.kind==="Produksi")body(production,[r.date,r.title,r.qty,r.unit,...last],h);
    else body(cash,[r.date,r.title,r.kind==="Pendapatan"?r.amount:null,r.kind==="Pengeluaran"?r.amount:null,...last],h);
  }
  for(const ws of [people,cash,production,evidence]){
    if(ws.rowCount>3)ws.autoFilter={from:{row:3,column:1},to:{row:ws.rowCount,column:ws.columnCount}};
  }
  const data=await wb.xlsx.writeBuffer();
  saveFile(new Blob([data],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),"Laporan-"+t.title+"-"+t.period+".xlsx");
}
