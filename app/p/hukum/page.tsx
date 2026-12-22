import { PengaturanGemini } from "@/components/GeminiHukum";
import DokHukum from "@/components/DokHukum";
import {PBand} from "@/components/ShellPengurus";
export default function Page(){
 return <><PBand judul="Ketenagakerjaan AI" sub="Pustaka pengurus"/><main className="page" style={{maxWidth:820}}><PengaturanGemini/><DokHukum admin/></main></>;
}
