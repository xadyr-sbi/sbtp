import { redirect } from "next/navigation";
import { peranSaya } from "@/lib/supabase/server";

export default async function L({ children }: { children: React.ReactNode }) {
  const { user, peran } = await peranSaya();
  if (!user) redirect("/masuk");
  if (peran === "pengurus") redirect("/p");
  return <>{children}</>;
}
