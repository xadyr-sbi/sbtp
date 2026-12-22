import { redirect } from "next/navigation";
import { peranSaya } from "@/lib/supabase/server";
import TanamSaham from "./TanamSaham";

export default async function TanamSahamPengurus() {
  const { user, peran } = await peranSaya();
  if (!user) redirect("/masuk");
  if (peran !== "pengurus") redirect(peran === "anggota" ? "/anggota" : "/masuk?belum=1");
  return <TanamSaham />;
}
