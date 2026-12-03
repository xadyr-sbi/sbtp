"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function TombolKeluar() {
  const router = useRouter();
  return (
    <button
      className="tombol abu kecil"
      onClick={async () => {
        await createClient().auth.signOut();
        router.replace("/login");
        router.refresh();
      }}
    >
      Keluar
    </button>
  );
}
