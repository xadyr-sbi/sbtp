import { redirect } from "next/navigation";
import Kepala from "@/components/Kepala";
import Samping from "@/components/Samping";
import TombolKeluar from "@/components/TombolKeluar";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <>
      <Kepala
        kanan={
          <>
            <span className="redup" style={{ fontSize: ".85rem", alignSelf: "center" }}>{user.email}</span>
            <TombolKeluar />
          </>
        }
      />
      <div className="dash">
        <Samping />
        <main className="isi">{children}</main>
      </div>
    </>
  );
}
