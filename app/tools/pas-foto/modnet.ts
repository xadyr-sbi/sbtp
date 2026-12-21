import { dariMask } from "./olah";

export async function portrait(base: HTMLCanvasElement) {
  const scale = Math.min(512 / Math.min(base.width,base.height), 768 / Math.max(base.width,base.height));
  const align = (n:number) => Math.max(32, Math.round(n*scale/32)*32);
  const canvas = document.createElement("canvas");
  const w = canvas.width = align(base.width);
  const h = canvas.height = align(base.height);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(base,0,0,w,h);
  const pixels = ctx.getImageData(0,0,w,h).data;
  const worker = new Worker("/modnet/matte.mjs",{type:"module"});
  let timer = 0;
  try {
    const mask = await new Promise<Float32Array>((resolve,reject)=>{
      timer = window.setTimeout(()=>reject(Error("Waktu proses MODNet habis")),120000);
      worker.onerror = e=>reject(Error(e.message));
      worker.onmessage = ({data})=>data.error ? reject(Error(data.error)) : resolve(data.alpha);
      worker.postMessage({pixels,w,h},[pixels.buffer]);
    });
    return dariMask(base,mask,w,h,true);
  } finally { clearTimeout(timer); worker.terminate(); }
}
