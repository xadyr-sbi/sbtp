import { redirect } from "next/navigation";
import { peranSaya } from "@/lib/supabase/server";
import ShellPengurus from "@/components/ShellPengurus";

export default async function L({ children }: { children: React.ReactNode }) {
  const { user, peran } = await peranSaya();
  if (!user) redirect("/masuk");
  if (peran !== "pengurus") redirect(peran === "anggota" ? "/anggota" : "/masuk?belum=1");
  return <ShellPengurus email={user.email || ""}>{children}</ShellPengurus>;
}
