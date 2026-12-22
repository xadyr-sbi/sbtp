export type Crop = {zoom:number; x:number; y:number; round:boolean};
export const initialCrop:Crop={zoom:1,x:50,y:50,round:true};

async function decode(src:string){
  const im=new Image();
  im.src=src;
  await im.decode();
  return im;
}
export async function readPhoto(file:File){
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>10000000){
    throw Error("Pilih JPG, PNG, atau WebP hingga 10 MB.");
  }
  const url=URL.createObjectURL(file);
  try{
    const im=await decode(url);
    const c=document.createElement("canvas");
    const s=Math.min(1,1200/Math.max(im.width,im.height));
    c.width=Math.max(1,Math.round(im.width*s));
    c.height=Math.max(1,Math.round(im.height*s));
    const ctx=c.getContext("2d")!;
    ctx.fillStyle="#fff";
    ctx.fillRect(0,0,c.width,c.height);
    ctx.drawImage(im,0,0,c.width,c.height);
    return c.toDataURL("image/jpeg",.91);
  }catch{throw Error("Foto tidak dapat dibaca. Silakan pilih foto lain.");}
  finally{URL.revokeObjectURL(url);}
}
export async function cropPhoto(src:string,{round,zoom,x,y}:Crop){
  if(!src)return "";
  const im=await decode(src);
  const c=document.createElement("canvas");
  c.width=450;c.height=round?450:600;
  const ctx=c.getContext("2d")!;
  if(round){
    ctx.beginPath();ctx.arc(225,225,225,0,Math.PI*2);ctx.clip();
  }
  const scale=Math.max(c.width/im.width,c.height/im.height)*zoom;
  const w=im.width*scale,h=im.height*scale;
  ctx.drawImage(im,(c.width-w)*x/100,(c.height-h)*y/100,w,h);
  return round?c.toDataURL("image/png"):c.toDataURL("image/jpeg",.94);
}
