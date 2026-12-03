"use client";
import { useCallback, useEffect, useState } from "react";
import { sb } from "./supabase/client";
import { DEF_ORG, type Org, type Karyawan } from "./types";

export function useOrg() {
  const [org, setOrg] = useState<Org>(DEF_ORG);
  const load = useCallback(async () => {
    const { data } = await sb().from("pengaturan").select("v").eq("k", "org").maybeSingle();
    if (data?.v) setOrg({ ...DEF_ORG, ...(data.v as Partial<Org>) });
  }, []);
  useEffect(() => { load(); }, [load]);
  return { org, setOrg, reload: load };
}

export async function simpanPengaturan(k: string, v: unknown) {
  const { error } = await sb().from("pengaturan").upsert({ k, v, updated_at: new Date().toISOString() }, { onConflict: "k" });
  if (error) throw error;
}

export async function ambilPengaturan<T>(k: string, def: T): Promise<T> {
  const { data } = await sb().from("pengaturan").select("v").eq("k", k).maybeSingle();
  return (data?.v as T) ?? def;
}

/** Ambil semua baris (lebih dari 1000) */
export async function semua<T>(table: string, select = "*", order?: string): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; ; i += 1000) {
    let q = sb().from(table).select(select).range(i, i + 999);
    if (order) q = q.order(order);
    const { data, error } = await q;
    if (error) throw error;
    out.push(...((data as unknown) as T[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

let cacheKar: { t: number; d: Karyawan[] } | null = null;
export async function ambilKaryawan(force = false): Promise<Karyawan[]> {
  if (!force && cacheKar && Date.now() - cacheKar.t < 60000) return cacheKar.d;
  const d = await semua<Karyawan>("karyawan", "*", "no_staff");
  cacheKar = { t: Date.now(), d };
  return d;
}
export const lupakanKaryawan = () => { cacheKar = null; };

export async function ambilFotoMap(nos?: string[]): Promise<Record<string, string>> {
  let rows: { no_staff: string; data: string }[] = [];
  if (nos) {
    for (let i = 0; i < nos.length; i += 100) {
      const { data } = await sb().from("foto").select("no_staff,data").in("no_staff", nos.slice(i, i + 100));
      rows = rows.concat((data as typeof rows) || []);
    }
  } else rows = await semua("foto", "no_staff,data");
  return Object.fromEntries(rows.map((r) => [r.no_staff, r.data]));
}
