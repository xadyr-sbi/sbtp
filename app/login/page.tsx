"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Kepala from "@/components/Kepala";
import { createClient } from "@/lib/supabase/client";

function FormLogin() {
  const router = useRouter();
  const params = useSearchParams();
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGalat("");
    setProses(true);
    const f = new FormData(e.currentTarget);
    const { error } = await createClient().auth.signInWithPassword({
      email: String(f.get("email")),
      password: String(f.get("password")),
    });
    setProses(false);
    if (error) {
      setGalat("Email atau kata sandi salah.");
      return;
    }
    const lanjut = params.get("lanjut");
    router.replace(lanjut && lanjut.startsWith("/dashboard") ? lanjut : "/dashboard");
    router.refresh();
  }

  return (
    <form className="kartu" onSubmit={onSubmit}>
      <h1>Login Pengurus</h1>
      <p className="redup" style={{ marginTop: 0 }}>Khusus pengurus SBTP-FSBI.</p>
      {galat && <div className="pesan galat">{galat}</div>}
      <div className="medan">
        <label>Email</label>
        <input name="email" type="email" required autoComplete="email" />
      </div>
      <div className="medan">
        <label>Kata sandi</label>
        <input name="password" type="password" required autoComplete="current-password" />
      </div>
      <button className="tombol" disabled={proses} style={{ width: "100%", justifyContent: "center" }}>
        {proses ? "Masuk…" : "Masuk"}
      </button>
    </form>
  );
}

export default function Login() {
  return (
    <>
      <Kepala kanan={<Link href="/" className="tombol abu">← Ringkasan</Link>} />
      <main className="wadah" style={{ maxWidth: 420, paddingTop: "3rem" }}>
        <Suspense>
          <FormLogin />
        </Suspense>
      </main>
    </>
  );
}
