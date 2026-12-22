export const kinds = ["Pemodal","Pengeluaran","Pendapatan","Produksi"] as const;
export type Kind = typeof kinds[number];
export type Proof = {name:string; src:string};
export type RecordItem = {
  id:string; kind:Kind; date:string; title:string; note:string;
  amount:number; qty:number; unit:string; proofs:Proof[];
};
export type Plan = {
  title:string; owner:string; description:string; use:string; period:string;
  goal:number; people:number; rate:number; estimate:number; cost:number; risk:string;
};
export type Project = {id:string; plan:Plan; entries:RecordItem[]; revision:number};
export const blank:Plan = {title:"",owner:"",description:"",use:"",period:"",goal:0,people:0,rate:0,estimate:0,cost:0,risk:""};
export function today(){
  const t=new Date();
  return new Date(t.getTime()-t.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
const format=new Intl.NumberFormat("id-ID",{maximumFractionDigits:3});
export const num=(n:number)=>format.format(n);
export const rp=(n:number)=>(n<0?"−":"")+"Rp"+num(Math.abs(n));
export const pct=(rate:number)=>num(rate/100)+"%";
export const label=(r:RecordItem)=>r.kind==="Produksi"?num(r.qty)+" "+r.unit:rp(r.amount);
export const keyName=(s:string)=>s.trim().toLocaleLowerCase("id-ID").replace(/\s+/g," ");
export function split(net:number,rate:number,count:number){
  if(!Number.isSafeInteger(net)||!Number.isInteger(rate)||rate<0||rate>10000||!Number.isSafeInteger(count)||count<0)
    throw Error("Periksa nominal, persentase, dan jumlah pemodal.");
  const profit=Math.max(net,0);
  // Store percentages in hundredths. Distribute whole rupiah only.
  const manager=Number(BigInt(profit)*BigInt(rate)/10000n);
  const pool=profit-manager;
  const each=count?Math.floor(pool/count):0;
  const distributed=each*count;
  return {net,manager,pool,each,distributed,left:pool-distributed,count};
}
export function calculate({entries,plan}:Project){
  const investors=entries.filter(r=>r.kind==="Pemodal");
  const sum=(kind:Kind)=>entries.reduce((n,r)=>n+(r.kind===kind?r.amount:0),0);
  const capital=sum("Pemodal"),sales=sum("Pendapatan"),expenses=sum("Pengeluaran");
  const balance=capital+sales-expenses;
  if([capital,sales,expenses,capital+sales].some(n=>n>999999999999999)) throw Error("Total nominal melebihi batas 15 digit.");
  const real=split(sales-expenses,plan.rate,investors.length);
  const projected=split(plan.estimate-plan.cost,plan.rate,plan.people);
  const made=new Map<string,number>();
  for(const e of entries)if(e.kind==="Produksi"){
    const unit=keyName(e.unit);
    made.set(unit,Math.round(((made.get(unit)||0)+e.qty)*1000)/1000);
  }
  return {capital,sales,expenses,balance,investors,real,projected,made,need:plan.goal-capital};
}
export function addEntry(p:Project,entry:RecordItem){
  if(entry.kind==="Pemodal" && p.entries.some(e=>e.id!==entry.id && e.kind==="Pemodal" && keyName(e.title)===keyName(entry.title))){
    throw Error("Pemodal sudah ada. Edit total setoran orang tersebut atau gunakan kode unik untuk dua orang yang namanya sama.");
  }
  const entries=p.entries.some(e=>e.id===entry.id)?p.entries.map(e=>e.id===entry.id?entry:e):[...p.entries,entry];
  const next={...p,entries};
  calculate(next);
  return next;
}
export function saveFile(blob:Blob,name:string){
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");
  link.href=url;
  link.download=name.replace(/[\\/:*?"<>|]/g,"-");
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
