import {fileLink, type Folder, type RecordPDF} from "./model";

export const clientId=process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim()||"";
const scope="https://www.googleapis.com/auth/drive.metadata.readonly";
type AuthResponse={access_token?:string;expires_in?:number;error?:string;scope?:string};
type Identity={accounts:{oauth2:{
  initTokenClient:(config:{client_id:string;scope:string;include_granted_scopes:boolean;
    callback:(result:AuthResponse)=>void;error_callback:()=>void})=>{requestAccessToken:()=>void};
}}};
export function authorize(){
  return new Promise<{token:string;until:number}>((resolve,reject)=>{
    const google=(window as Window & {google?:Identity}).google;
    if(!clientId||!google?.accounts?.oauth2) return reject(Error("Layanan Google belum siap. Coba lagi atau gunakan Salin dari Drive."));
    const timer=setTimeout(()=>reject(Error("Waktu masuk habis. Silakan hubungkan ulang.")),120000);
    const error=()=>{clearTimeout(timer);reject(Error("Google Drive belum terhubung. Periksa izin atau jendela pop-up."));};
    try{
      google.accounts.oauth2.initTokenClient({client_id:clientId,scope,include_granted_scopes:false,
        callback:r=>{
          if(r.error||!r.access_token||!r.scope?.split(" ").includes(scope)){error();return;}
          clearTimeout(timer);
          resolve({token:r.access_token,until:Date.now()+(Number(r.expires_in||3600)-45)*1000});
        },error_callback:error
      }).requestAccessToken();
    }catch{error();}
  });
}
type Item={id:string;name:string;webViewLink?:string;resourceKey?:string;driveId?:string;mimeType?:string;trashed?:boolean};
type Page={files?:Item[];nextPageToken?:string;incompleteSearch?:boolean};
const folderType="application/vnd.google-apps.folder";
async function request<T>(token:string,signal:AbortSignal,path:string,params:Record<string,string>,folder?:Folder):Promise<T>{
  const url=new URL("https://www.googleapis.com/drive/v3/files"+path);
  url.search=new URLSearchParams({...params,supportsAllDrives:"true"}).toString();
  const headers:Record<string,string>={Authorization:"Bearer "+token};
  if(folder?.key)headers["X-Goog-Drive-Resource-Keys"]=folder.id+"/"+folder.key;
  for(let attempt=0;;attempt++){
    if(signal.aborted)throw Error("Dihentikan.");
    const res=await fetch(url,{signal,headers,cache:"no-store",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"});
    if(res.ok)return await res.json() as T;
    if(res.status===401)throw Error("Sesi Google berakhir. Hubungkan ulang, lalu lanjutkan.");
    if(res.status===404)throw Error("Folder tidak ditemukan atau akun ini tidak punya akses.");
    const reason=(await res.json().catch(()=>null))?.error?.errors?.[0]?.reason;
    const limited=res.status===429||reason==="rateLimitExceeded"||reason==="userRateLimitExceeded";
    if((limited||res.status>=500)&&attempt<3){
      await new Promise(resolve=>setTimeout(resolve,750*2**attempt));
      continue;
    }
    if(limited)throw Error("Batas permintaan Google tercapai. Coba lanjutkan sebentar lagi.");
    if(res.status===400 && params.pageToken)throw Error("Halaman Drive kedaluwarsa. Mulai lagi dari awal.");
    throw Error("Google Drive gagal membaca folder. Periksa akses akun dan konfigurasi Drive API.");
  }
}
export async function folders(token:string,signal:AbortSignal,search:string,pageToken=""){
  const escaped=search.trim().replace(/\\/g,"\\\\").replace(/'/g,"\\'");
  const q="trashed = false and mimeType = '"+folderType+"'"+(escaped?" and name contains '"+escaped+"'":"");
  const page=await request<Page>(token,signal,"",{
    q,orderBy:"modifiedTime desc",fields:"nextPageToken,incompleteSearch,files(id,name,resourceKey,driveId)",pageSize:"50",
    includeItemsFromAllDrives:"true",...(pageToken?{pageToken}:{})
  });
  return {items:(page.files||[]).map((x):Folder=>({id:x.id,title:x.name,key:x.resourceKey||"",driveId:x.driveId})),next:page.nextPageToken||"",partial:!!page.incompleteSearch};
}
export type Scan={folder:Folder; next:string; pages:number; docs:Map<string,RecordPDF>};
export async function scanFolder(token:string,signal:AbortSignal,scan:Scan,progress:()=>void){
  if(!scan.pages){
    const info=await request<Item>(token,signal,"/"+encodeURIComponent(scan.folder.id),{fields:"id,name,mimeType,trashed,driveId,resourceKey"},scan.folder);
    if(info.mimeType!==folderType||info.trashed)throw Error("Pilih folder Google Drive yang masih aktif.");
    scan.folder={...scan.folder,title:info.name,driveId:info.driveId,key:info.resourceKey||scan.folder.key};
  }
  const folder=scan.folder;
  do{
    const page=await request<Page>(token,signal,"",{
      q:"'"+folder.id+"' in parents and mimeType = 'application/pdf' and trashed = false",
      pageSize:"1000",includeItemsFromAllDrives:"true",fields:"nextPageToken,incompleteSearch,files(id,name,webViewLink,resourceKey)",
      ...(folder.driveId?{corpora:"drive",driveId:folder.driveId}:{}),...(scan.next?{pageToken:scan.next}:{})
    },folder);
    if(signal.aborted)throw Error("Dihentikan.");
    if(page.incompleteSearch)throw Error("Google belum mengembalikan daftar lengkap. Coba lanjutkan.");
    for(const x of page.files||[]){
      const fallback="https://drive.google.com/file/d/"+x.id+"/view"+(x.resourceKey?"?resourcekey="+encodeURIComponent(x.resourceKey):"");
      const parsed=fileLink(x.webViewLink||fallback,"")||fileLink(fallback,"");
      if(!parsed || parsed.id!==x.id)throw Error("Satu link Drive tidak dapat dibaca. Periksa sumbernya.");
      scan.docs.set(x.id,{...parsed,file:x.name});
    }
    scan.pages++;
    scan.next=page.nextPageToken||"";
    progress();
  }while(scan.next);
}
