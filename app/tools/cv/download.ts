import type { Design, Paper } from "./compose";
import { contacts, fields, groups, isSideContact, labels, palette, rows } from "./model";

export async function pdf(pages:Paper[], image:string, filename:string){
  const {jsPDF}=await import("jspdf");
  const doc=new jsPDF({unit:"pt",format:"a4",compress:true,putOnlyUsedFonts:true});
  pages.forEach((sheet,index)=>{
    if(index)doc.addPage();
    for(const o of sheet){
      switch(o.type){
        case "photo":
          doc.addImage(image,image.startsWith("data:image/png")?"PNG":"JPEG",o.x,o.y,o.w,o.h);
          break;
        case "text":
          doc.setFont(o.font<2?"helvetica":"times",o.font===3?"italic":o.font===1||o.font===4?"bold":"normal");
          doc.setFontSize(o.size);
          doc.setTextColor(o.color);
          doc.setCharSpace(o.track);
          doc.text(o.s,o.x,o.y);
          break;
        case "rect":
          doc.setFillColor(o.color);
          doc.rect(o.x,o.y,o.w,o.h,"F");
          break;
        case "circle":
          doc.setFillColor(o.color);
          doc.circle(o.x,o.y,o.r,"F");
          break;
        case "poly":{
          doc.setFillColor(o.color);
          const steps=o.points.slice(1).map(([x,y],i)=>[x-o.points[i][0],y-o.points[i][1]]);
          doc.lines(steps,o.points[0][0],o.points[0][1],[1,1],"F",true);
          break;
        }
      }
    }
  });
  doc.save(filename+".pdf");
}

// Let Word repaginate real paragraphs, including edits the applicant makes later.
export async function word({id,custom,data,round,scale}:Design, image:string, filename:string){
  const {Document,Packer,Paragraph,TextRun,ImageRun,BorderStyle,Table,TableRow,TableCell,WidthType,TableLayoutType}=await import("docx");
  type Para=InstanceType<typeof Paragraph>;
  type Block=Para|InstanceType<typeof Table>;
  const {main,side}=groups(id,data);
  const colors=palette(id,custom);
  const ink=colors.ink.slice(1), accent=colors.accent.slice(1), pale=colors.pale.slice(1);
  const align=id===0||id===4?"center":"left";
  const line=(color:string,size=7)=>({style:BorderStyle.SINGLE,size,color,space:4});
  const none={style:BorderStyle.NONE,size:0,color:"FFFFFF"};
  const borders={top:none,left:none,right:none,bottom:none,insideHorizontal:none,insideVertical:none};
  const twips=11906-1360;
  function cell(paras:Para[],percent:number,fill="FFFFFF",padding=200){
    const width=Math.round(percent*twips/100);
    return new TableCell({width:{size:width,type:WidthType.DXA},shading:{fill},
      margins:{top:padding,bottom:padding,left:padding,right:padding},children:paras});
  }
  function table(cells:InstanceType<typeof TableCell>[],widths:number[]){
    return new Table({
      width:{size:twips,type:WidthType.DXA},layout:TableLayoutType.FIXED,borders,
      columnWidths:widths.map(w=>Math.round(w*twips/100)),
      rows:[new TableRow({children:cells})]
    });
  }
  const run=(text:string,size:number,color:string,bold=false,serif=false,italics=false)=>
    new TextRun({text,size:Math.round(size*2),color,bold,italics,font:serif?"Times New Roman":"Arial"});
  const photo:Para[]=[];
  if(image){
    const bytes=Uint8Array.from(atob(image.split(",")[1]),v=>v.charCodeAt(0));
    const type=image.startsWith("data:image/png")?"png" as const:"jpg" as const;
    photo.push(new Paragraph({alignment:"center",spacing:{after:100},children:[
      new ImageRun({type,data:bytes,transformation:{width:120,height:round?120:160}})
    ]}));
  }
  const name=data[fields[0]].trim(), job=data[fields[1]]?.trim();
  const header:Para[]=[new Paragraph({alignment:align,spacing:{after:80,before:80},keepNext:!!job,
    children:[run(id===1||id===2?name.toUpperCase():name,id===5?30:26,id===2?"FFFFFF":ink,id!==4,id===0||id===4)]})];
  if(job)header.push(new Paragraph({alignment:align,spacing:{after:150},children:[
    run(id===1||id===4?job.toUpperCase():job,12,id===2?accent:ink,id===2)
  ]}));
  const contact:Para[]=[];
  if(!isSideContact(id) && contacts(data).length)contact.push(new Paragraph({
    alignment:align,spacing:{before:80,after:100},children:[run(contacts(data).join("   ·   "),10,"394957")]
  }));
  function column(keys:number[],secondary:boolean){
    const out:Para[]=[];
    const dark=id===1&&secondary;
    for(const [index,k] of keys.entries()){
      const labelColor=dark?accent:ink;
      const label=id===5?"0"+(index+1+(secondary?main.length:0))+"   "+labels[k]:id===4||id===3?labels[k]:labels[k].toUpperCase();
      out.push(new Paragraph({keepNext:true,spacing:{before:260,after:130},
        border:id===2?{left:line(accent,24)}:id===4?undefined:{bottom:line(id===1?accent:labelColor)},
        children:[run(label,id===4?15:secondary?10:11,labelColor,id!==4,id===4||id===0,id===4)]}));
      for(const item of rows(k,data)){
        const title=item.kind==="title",detail=item.kind==="detail";
        const bullet=item.kind==="bullet" || (item.kind==="item" && (k===3||id===2));
        const color=dark?"FFFFFF":title?ink:detail?"536171":"2D3744";
        const size=(title?12:secondary||detail?10:10.8)*scale;
        out.push(new Paragraph({
          keepNext:title,spacing:{before:Math.round(item.space*15),after:30,line:266},
          indent:bullet?{left:180,hanging:180}:undefined,wordWrap:true,
          children:[run((bullet?"•  ":"")+item.value,size,color,title)]
        }));
      }
    }
    return out;
  }
  const children:Block[]=[];
  const primary=column(main,false), secondary=column(side,true);
  if(id===1){
    children.push(table([cell([...photo,...secondary,new Paragraph("")],34,ink,260),
      cell([...header,...primary],66,"FFFFFF",270)],[34,66]));
  }else{
    if(id===2||id===3||id===5){
      const fill=id===2?ink:pale;
      const cells=[cell(header,photo.length?75:100,fill,250)];
      const widths=[photo.length?75:100];
      if(photo.length){
        cells.push(cell(photo,25,fill,130));widths.push(25);
        if(id===3){widths.reverse();cells.reverse();}
      }
      children.push(table(cells,widths));
    }else children.push(...header,...photo);
    children.push(...contact);
    if(!side.length)children.push(...primary);
    else if(id===4)children.push(table([cell(secondary,34,pale),cell(primary.length?primary:[new Paragraph("")],66)],[34,66]));
    else children.push(table([cell(primary.length?primary:[new Paragraph("")],66),
      cell(secondary,34,id===5?pale:"F2F5F7")],[66,34]));
  }
  const doc=new Document({sections:[{properties:{page:{size:{width:11906,height:16838},
    margin:{top:630,bottom:630,left:680,right:680}}},children}]});
  const url=URL.createObjectURL(await Packer.toBlob(doc));
  const a=document.createElement("a");
  a.href=url;
  a.download=filename+".docx";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
