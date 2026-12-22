import { contacts, fields, groups, labels, palette, rows, type Values } from "./model";
import { measure, wrap, type Font } from "./metrics";

export const W=595.28, H=841.89;
export type Shape =
  | {type:"text", x:number, y:number, s:string, size:number, font:Font, color:string, track:number}
  | {type:"rect", x:number, y:number, w:number, h:number, color:string}
  | {type:"circle", x:number, y:number, r:number, color:string}
  | {type:"poly", points:number[][], color:string}
  | {type:"photo", x:number, y:number, w:number, h:number, round:boolean};
export type Paper=Shape[];
export type Design={id:number, custom:string, data:Values, photo:boolean, round:boolean, scale:number};
const white="#ffffff", body="#2d3744", muted="#536171", hair="#d8dfe3";

export function compose({id,custom,data,photo,round,scale}:Design): Paper[]{
  const {ink,accent,pale,softer}=palette(id,custom);
  const {main,side}=groups(id,data);
  const sidebar=side.length>0;
  const name=data[fields[0]]?.trim()||"";
  const role=data[fields[1]]?.trim()||"";
  const info=contacts(data);
  const pages:Paper[]=[];
  function paper(n:number){
    if(!pages[n]){
      const sheet:Paper=[{type:"rect",x:0,y:0,w:W,h:H,color:id===4?"#fffcf8":white}];
      if(id===1)sheet.push({type:"rect",x:0,y:0,w:197,h:H,color:ink});
      if(id===5 && sidebar)sheet.push({type:"rect",x:390,y:0,w:W-390,h:H,color:pale});
      if(n){
        sheet.push({type:"rect",x:id===1?225:36,y:24,w:id===1?336:523,h:1,color:ink});
        sheet.push({type:"text",s:String(n+1),x:542,y:823,size:9,font:1,color:ink,track:0});
      }
      pages[n]=sheet;
    }
    return pages[n];
  }
  let p=paper(0);
  const rect=(x:number,y:number,w:number,h:number,color:string)=>p.push({type:"rect",x,y,w,h,color});
  const dot=(x:number,y:number,r:number,color:string)=>p.push({type:"circle",x,y,r,color});
  const poly=(points:number[][],color:string)=>p.push({type:"poly",points,color});
  const text=(s:string,x:number,y:number,size:number,font:Font,color:string,track=0)=>{
    if(s)p.push({type:"text",s,x,y,size,font,color,track});
  };
  const ph=(x:number,y:number,w:number)=>{
    const h=round?w:w*4/3;
    p.push({type:"photo",x,y,w,h,round});
    return h;
  };
  const title=(s:string,x:number,y:number,w:number,size:number,font:Font,color:string,track=0,center=false)=>{
    if(!s)return y;
    let lines=wrap(s,w,size,font,track);
    while(lines.length>2 && size>14){size-=2;lines=wrap(s,w,size,font,track);}
    for(const line of lines){
      const pos=center?x+(w-measure(line,size,font,track))/2:x;
      text(line,pos,y+size*.84,size,font,color,track);
      y+=size*1.14;
    }
    return y;
  };
  const contactLine=(y:number,center:boolean)=>{
    if(!info.length)return y;
    const lines=wrap(info.join("   ·   "),W-78,10,0);
    for(const line of lines){
      text(line,center?(W-measure(line,10,0))/2:39,y+10,10,0,muted);
      y+=15;
    }
    return y+2;
  };
  let x=40,w=W-80,top=40,sx=0,sw=0,sy=0;
  switch(id){
    case 0:{
      top=title(name,40,36,w,29,4,ink,.3,true);
      if(role)top=title(role,40,top+3,w,12,0,body,.3,true);
      top=contactLine(top+8,true)+21;
      break;
    }
    case 1:{
      x=226;w=W-x-30;sx=23;sw=151;
      sy=38;
      if(photo){
        if(round){
          dot(98.5,102,67,accent);
          dot(98.5,102,65,ink);
        }
        sy+=ph(36.5,40,124)+30;
      }else if(name){
        const initials=name.split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join("").toUpperCase();
        dot(98.5,87,49,accent);dot(98.5,87,47.6,ink);
        title(initials,sx,63,sw,40,2,accent,1.5,true);
        sy=170;
      }
      rect(x,43,42,4,accent);
      top=title(name.toUpperCase(),x,62,w,36,1,ink,.2);
      if(role)top=title(role.toUpperCase(),x,top+7,w,11,1,muted,1.6);
      top+=33;
      break;
    }
    case 2:{
      const start=p.length;
      top=title(name.toUpperCase(),38,41,photo?375:478,30,1,white,.2);
      if(role)top=title(role,38,top+7,photo?375:478,15,1,accent);
      top=Math.max(top+35,photo?(round?147:163):127);
      const header=p.splice(start);
      rect(0,0,W,top,ink);
      for(let i=0;i<3;i++){
        const a=W-88+i*22;
        poly([[a,0],[a+10,0],[a-65,top],[a-75,top]],mixStripe(i));
      }
      function mixStripe(i:number){return i===1?accent:"#465967";}
      rect(0,top-5,W,5,accent);
      p.push(...header);
      if(photo){
        const pw=round?103:91;
        const py=(top-5-(round?pw:pw*4/3))/2;
        if(round)dot(495,(top-5)/2,pw/2+3,white);
        else rect(495-pw/2-3,py-3,pw+6,pw*4/3+6,white);
        ph(495-pw/2,py,pw);
      }
      top=contactLine(top+13,false)+24;
      if(sidebar){w=317;sx=395;sw=164;sy=top;rect(374,top,1,H-top-38,hair);}
      break;
    }
    case 3:{
      const start=p.length;
      const left=photo?166:38;
      top=title(name,left,40,W-40-left,32,1,ink);
      if(role)top=title(role,left,top+6,W-40-left,14,0,ink);
      const end=Math.max(top+33,photo?(round?150:173):123);
      const header=p.splice(start);
      rect(0,0,W,end,pale);
      dot(20,end-23,17,accent);dot(20,end-23,11,pale);
      rect(0,end-40,20,34,pale);
      rect(0,0,9,end,ink);
      p.push(...header);
      if(photo){
        const pw=round?101:93;
        if(round)dot(91,end/2,pw/2+4,white);
        ph(91-pw/2,(end-(round?pw:pw*4/3))/2,pw);
      }
      top=contactLine(end+14,false)+22;
      x=183;w=W-x-38;
      break;
    }
    case 4:{
      const start=p.length;
      top=title(name,32,32,W-64,38,2,ink,.7,true);
      if(role)top=title(role.toUpperCase(),32,top+8,W-64,10,0,body,2.1,true);
      top+=29;
      const header=p.splice(start);
      rect(0,0,W,top,pale);
      p.push(...header);
      if(photo){
        const pw=round?99:81, h=round?pw:pw*4/3;
        const pos=top-h*.18;
        rect(64,top+h*.32,148,.7,accent);rect(W-212,top+h*.32,148,.7,accent);
        if(round)dot(W/2,top+h*.32,pw/2+4,"#fffcf8");
        ph((W-pw)/2,pos,pw);
        top=pos+h;
      }
      top+=24;
      if(sidebar){sx=37;sw=152;sy=top;x=224;w=W-260;rect(206,top,.6,H-top-36,accent);}
      break;
    }
    case 5:{
      if(sidebar){w=317;sx=413;sw=157;sy=211;}
      const start=p.length;
      top=title(name,x,42,sidebar?329:photo?350:415,40,1,ink);
      if(role)top=title(role,x,top+5,sidebar?325:photo?350:415,14,1,body);
      top=Math.max(top+37,176);
      const header=p.splice(start);
      rect(0,0,W,top-8,pale);
      dot(483,78,70,accent);
      poly([[W-56,0],[W,0],[W,54]],ink);
      if(photo){
        const pw=round?122:92;
        ph(477-pw/2,23,pw);
      }else{
        dot(448,104,38,ink); dot(495,52,20,pale);
      }
      p.push(...header);
      rect(38,top-10,60,4,ink);
      top+=20;sy=top;
      break;
    }
  }

  // Each column advances independently, retaining its width on following A4 sheets.
  function column(list:number[],left:number,width:number,startY:number,isSide:boolean){
    let n=0,y=startY;
    p=paper(0);
    const inverse=id===1&&isSide;
    const labelColor=inverse?accent:ink;
    const textColor=inverse?white:body;
    const divider=inverse?"#8093a2":hair;
    const gutter=id===3;
    function reserve(height:number){
      if(y+height<=H-38)return;
      p=paper(++n);y=46;
    }
    for(const [index,key] of list.entries()){
      let items=rows(key,data);
      if((id===0 || id===3) && [3,4,7].includes(key) && items.every(item=>item.kind==="item")){
        items=[{kind:"text",space:0,value:items.map(item=>item.value).join(" · ")}];
      }
      if(!items.length)continue;
      const corporate=id===1 && !isSide;
      const classic=id===4;
      const size=(isSide?10:10.8)*scale;
      const sectionTop=gutter?12:classic?27:id===0?24:26;
      reserve(sectionTop+Math.min(3,items.length+1)*size*1.55);
      const label=key===4 && isSide && id===1 ? "Sertifikasi & kursus" : labels[key];
      if(gutter){
        rect(38,y,519,.75,hair);
        dot(43,y+19,3.4,ink);
        title(label,54,y+12,119,key===4?10.5:12,1,ink);
      }else if(id===0){
        text(label.toUpperCase(),left,y+11,11.5,4,ink,.6);
        rect(left,y+16,width,.8,ink);
      }else if(classic){
        text(label,left,y+15,isSide?15:18,3,ink);
        rect(left,y+21,28,.8,accent);
      }else if(id===2){
        rect(left,y+1,5,13,accent);
        text(label.toUpperCase(),left+11,y+12,isSide?9:11,1,ink,.6);
      }else if(id===5){
        text("0"+(index+1+(isSide?main.length:0)),left,y+11,9,1,ink);
        text(label,left+19,y+11,isSide?11:14,1,ink);
        rect(left,y+17,width,.8,ink);
      }else{
        const fs=isSide?9.2:11, tracking=isSide ? .8 : 1.5;
        const s=label.toUpperCase();
        text(s,left,y+11,fs,1,labelColor,tracking);
        const lineStart=measure(s,fs,1,tracking)+10;
        if(width-lineStart>10)rect(left+lineStart,y+7,width-lineStart,.7,divider);
      }
      y+=sectionTop;
      for(const [j,item] of items.entries()){
        const job=item.kind==="title", detail=item.kind==="detail";
        const bullet=item.kind==="bullet" || (item.kind==="item" && (key===3||id===2));
        const indent=bullet?12:0;
        const fs=job?size+1.4:detail?size-.7:size;
        const f:Font=job?1:0;
        const color=job?ink:detail?muted:textColor;
        const lh=fs*(isSide?1.4:1.43);
        const parts=wrap(item.value,width-indent-1,fs,f);
        if(j)y+=item.space*scale;
        if(job && j)reserve(Math.min(100,lh*parts.length+33));
        if(bullet && parts.length===2)reserve(lh*2);
        for(const [k,line] of parts.entries()){
          reserve(lh);
          if(!k && bullet){
            const mark=inverse||id===2?accent:ink;
            if(id===2)rect(left+1,y+fs*.47,4,4,mark);
            else dot(left+3,y+fs*.63,1.95,mark);
          }
          if(!k && corporate && job)rect(left-9,y+3,2.2,fs,accent);
          text(line,left+indent,y+fs,fs,f,color);
          y+=lh;
        }
      }
      y+=(isSide?24:id===0?17:id===3?14:id===1?26:21)*scale;
    }
  }
  column(main,x,w,top,false);
  if(sidebar)column(side,sx,sw,sy,true);
  return pages;
}
