export type RecordPDF = {id:string; url:string; file:string; original?:string};
export type Row = RecordPDF & {staff:string; number:string; name:string; status:"Siap"|"No. ganda"|"Cek nama file"};
export type Folder = {id:string; key:string; title?:string; driveId?:string};
export type ImportResult = {docs:RecordPDF[]; skipped:number; repeated:number};
const safeId=/^[A-Za-z0-9_-]{5,200}$/;
function parseDrive(raw:string) {
  try {
    const u=new URL(raw.trim());
    if (u.protocol==="https:" && u.host==="drive.google.com" && !u.username && !u.password) return u;
  } catch {}
}
function resource(u:URL){
  const key=u.searchParams.get("resourcekey")||"";
  return safeId.test(key)?key:"";
}
export function parseFolder(input:string):Folder|null {
  const u=parseDrive(input);
  if (!u) return null;
  const id=u.pathname.match(/\/folders\/([\w-]+)\/?$/)?.[1] ||
    (u.pathname==="/open"?u.searchParams.get("id"):null);
  return id && safeId.test(id)?{id,key:resource(u)}:null;
}
export function fileLink(raw:string, label:string):RecordPDF|null {
  const u=parseDrive(raw);
  if (!u) return null;
  const id=u.pathname.match(/^\/file\/(?:u\/\d+\/)?d\/([\w-]+)(?:\/|$)/)?.[1] ||
    (/^\/(?:open|uc)$/.test(u.pathname)?u.searchParams.get("id"):null);
  if(!id || !safeId.test(id))return null;
  const file=label.trim().replace(/[\r\n\t]+/g," ").replace(/[\x00-\x1f]/g,"");
  if(/\.[a-z\d]{1,6}$/i.test(file)&&!file.toLowerCase().endsWith(".pdf"))return null;
  const key=resource(u);
  return {id,file:/^https?:\/\//i.test(file)?"":file,url:"https://drive.google.com/file/d/"+id+"/view"+(key?"?resourcekey="+key:"")};
}

export function downloadDriveUrl(raw?: string | null): string | null {
  const pdf = fileLink(raw ?? "", "");
  if (!pdf) return null;
  const params = new URLSearchParams({ export: "download", id: pdf.id });
  const key = new URL(pdf.url).searchParams.get("resourcekey");
  if (key) params.set("resourcekey", key);
  return "https://drive.google.com/uc?" + params.toString();
}

export function combine(current:RecordPDF[],batch:RecordPDF[]) {
  const all=new Map(current.map(p=>[p.id,p]));
  let repeated=0;
  for(const doc of batch) {
    const old=all.get(doc.id);
    if(old)repeated++;
    all.set(doc.id,{...doc,file:doc.file||old?.file||"",...(old?.original?{original:old.original}:{}),url:old?.url.includes("?resourcekey=")&&!doc.url.includes("?")?old.url:doc.url});
  }
  return {docs:Array.from(all.values()),repeated};
}

export function parseList(text:string,html=""):ImportResult{
  const batch:RecordPDF[]=[];
  let skipped=0;
  if(html && typeof document!=="undefined"){
    // Keep pasted markup inert. Never place it into the page.
    const template=document.createElement("template");
    template.innerHTML=html;
    for(const a of Array.from(template.content.querySelectorAll("a[href]"))){
      const label=a.textContent?.trim()||a.getAttribute("title")||"";
      const item=fileLink(a.getAttribute("href")||"",label);
      if(item)batch.push(item);else skipped++;
    }
    if(batch.length && !(text.includes("\t")&&text.includes("https://drive.google.com/")))return {...combine([],batch),skipped};
    batch.length=0; skipped=0;
  }
  for(const line of text.replace(/^\uFEFF/,"").split(/\r?\n|\r/)){
    const value=line.trim();
    if(!value||/^nama file( asli)?[\t,;]+(?:url|link)/i.test(value))continue;
    const matches=Array.from(value.matchAll(/https:\/\/drive\.google\.com\/[^\s,;"<>]+/gi));
    if(!matches.length){skipped++;continue;}
    for(const m of matches){
      let label="";
      if(matches.length===1) {
        const before=value.slice(0,m.index).replace(/"$/,"").replace(/[\s,;|]+$/,"");
        const after=value.slice((m.index||0)+m[0].length).replace(/^"/,"").replace(/^[\s,;|]+/,"");
        label=(before||after).replace(/^"|"$/g,"").replace(/""/g,'"');
        if(label.includes("\t"))label=label.split("\t").find(s=>/\.pdf$/i.test(s))||"";
      }
      const item=fileLink(m[0],label);
      if(item)batch.push(item);else skipped++;
    }
  }
  return {...combine([],batch),skipped};
}

export function analyse(docs:RecordPDF[]):Row[]{
  const count=new Map<string,number>();
  const records=docs.map(p=>{
    const stem=p.file.replace(/\.pdf$/i,"").trim();
    const match=stem.match(/^(\d+)[\s_-]+(\d+)[\s_-]+(.+)$/u);
    const partial=stem.match(/^(\d+)[\s_-]+(.+)$/u);
    const staff=match?.[1]||partial?.[1]||"";
    const number=match?.[2]||"";
    const name=(match?.[3]||partial?.[2]||"").replace(/_/g," ").trim();
    if(staff) count.set(staff,(count.get(staff)||0)+1);
    return {...p,staff,number,name};
  });
  return records.map((p):Row=>({...p,status:!p.staff||!p.number||!p.name||!(/\.pdf$/i.test(p.file))||!/[\p{L}]/u.test(p.name)?"Cek nama file":
    (count.get(p.staff)||0)>1?"No. ganda":"Siap"}))
    .sort((a,b)=>(a.staff||"~").localeCompare(b.staff||"~","en")||a.file.localeCompare(b.file));
}
export function demo():RecordPDF[]{
  return ["100001 0004567891 ADI PRATAMA","100002 0004567892 RINA LESTARI","100003 0004567893 DWI SAPUTRA","100003 0004567893 DWI SAPUTRA (1)","100004 0004567894 MAYA PUTRI","100005 0004567895 AGUS SUSANTO","100006 DINA RAHAYU","100007 0004567897 BUDI UTOMO","100008 0004567898 SARI DEWI","100009 0004567899 EKO WIJAYA"]
    .map((n,i)=>({file:n+".pdf",id:"demo"+i,url:"https://drive.google.com/open?id=DEMO"+(i+1)}));
}
export const headers=["No. karyawan","No. identitas","Nama karyawan","Status","URL Google Drive","Nama file asli"];
export const columns=(r:Row)=>[r.staff,r.number,r.name,r.status,r.url,r.original||r.file];
export function csv(rows:Row[]){
  const quote=(t:string)=>'"'+(/^[\s\uFEFF]*[=+@-]/.test(t)?"'":"")+t.replace(/"/g,'""')+'"';
  return "\uFEFF"+[headers,...rows.map(columns)].map(row=>row.map(quote).join(",")).join("\r\n");
}
