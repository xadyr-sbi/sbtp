import {ISTILAH,cariPasal,normalkan,type Pasal,type Hasil} from './hukum';
const kamus=[...new Set([...Object.keys(ISTILAH),...Object.values(ISTILAH).flat(),'pesangon','lembur','intimidasi','berserikat','serikat','pekerja','pengusaha','pemecatan','pencatatan','perusahaan','perjanjian','karyawan','kontrak'])].filter(x=>!x.includes(' '));
function dekat(a:string,b:string){
 if(Math.abs(a.length-b.length)>1)return false;
 let i=0;while(i<a.length&&a[i]===b[i])i++;
 return a.slice(i+1)===b.slice(i+1)||a.slice(i)===b.slice(i+1)||a.slice(i+1)===b.slice(i)||
 (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
export function koreksi(teks:string){
 return normalkan(teks).split(' ').map(t=>t.length<5||kamus.includes(t)?t:kamus.find(k=>dekat(t,k))||t).join(' ');
}
export function nomor(q:string){
 const m=q.match(/\bpasal\s*(\d{1,4})\b/i)||q.match(/^\s*(\d{1,4})\s*$/);
 return m?Number(m[1]):null;
}
export function hybrid(input:string,all:Pasal[],scores:Record<string,number>={}):Hasil[]{
 const q=koreksi(input),no=nomor(q);
 if(!q)return [];
 const uu=q.match(/\buu\s*(?:no\s*)?(21|27)\b/);
 const data=uu?all.filter(p=>p.uu.startsWith('uu'+uu[1]+'-')):all;
 if(no!==null)return data.filter(p=>p.no===no).map(p=>({p,skor:100}));
 const rank=new Map<Pasal,number>();
 const boost=(p:Pasal,n:number)=>rank.set(p,(rank.get(p)||0)+n);
 const variants=[q];
 if(/pulang (?:lebih |makin )?(?:malam|larut)|kerja (?:sampai|hingga) malam/.test(q)){
  const lembur=cariPasal('lembur',data);
  lembur.slice(0,3).forEach(({p},i)=>boost(p,1/(i+1)));
 }
 if(/lebih waktu|jam tambahan|kerja ekstra|pulang malam/.test(q))variants.push('lembur');
 if(/berhenti bekerja|diberhentikan|dipecat/.test(q))variants.push('pemutusan hubungan kerja');
 if(/organisasi|berserikat/.test(q))variants.push('serikat pekerja');
 for(const t of new Set(variants)){
  const list=cariPasal(t,data);
  list.forEach(({p,skor},i)=>boost(p,1/(i+5)+0.12*skor/(list[0]?.skor||1)));
 }
 const semantic=data.filter(p=>scores[p.uu+':'+p.no]>=0.32).sort((a,b)=>scores[b.uu+':'+b.no]-scores[a.uu+':'+a.no]).slice(0,10);
 semantic.forEach((p,i)=>boost(p,1.6/(i+5)));
 for(const p of data){
  if(/serikat|organisasi/.test(q)&&/larang|halang|intimidasi|ancam|mutasi|dipindah/.test(q)&&((p.uu==='uu21-2000'&&p.no===28)||(p.uu==='uu27-2026'&&p.no===169)))boost(p,1);
  if(/serikat/.test(q)&&/bentuk|pendiri|mendirikan|syarat|catat/.test(q)&&p.uu==='uu21-2000'&&[5,11,18].includes(p.no))boost(p,p.no===5?1.3:1);
 }
 return [...rank].map(([p,skor])=>({p,skor})).sort((a,b)=>b.skor-a.skor).slice(0,40);
}
