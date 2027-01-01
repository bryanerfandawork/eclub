"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { readPoint, type GeoKind, type GeoRule } from "@/lib/work-geo";

const UUID = /^[0-9a-f-]{36}$/;

/** Pemilik menyimpan aturan lokasi kerja satu Aktivitas atau satu bisnis. Hak dan paketnya dicek lagi di database. */
export async function saveGeoRule(kind: GeoKind, id: string, r: GeoRule): Promise<{ error?: string }> {
  if (isDemoMode) return { error: "Mode demo: belum bisa disimpan." };
  if (!UUID.test(id)) return { error: "Data belum lengkap." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("work_geo_save", {
    p_ws: kind === "ws" ? id : null,
    p_shop: kind === "shop" ? id : null,
    p: { active: !!r.active, radius: Math.round(Number(r.radius)) || 100, places: (r.places ?? []).slice(0, 10), free: (r.free_users ?? []).filter((x) => UUID.test(x)) },
  });
  if (error) return { error: error.code === "P0001" ? error.message : "Belum tersimpan. Coba lagi." };
  revalidatePath(kind === "ws" ? `/tim/${id}` : "/bisnis/shift");
  return {};
}

/** Titik dari teks atau link Google Maps. Link pendek dibuka sekali untuk membaca alamat panjangnya, hanya ke host Google di bawah. */
export async function findPoint(text: string): Promise<{ lat: number; lng: number } | null> {
  const t = String(text ?? "").trim().slice(0, 2000);
  const direct = readPoint(t);
  if (direct) return direct;
  const supabase = await createClient();
  if (isDemoMode || !(await supabase.auth.getUser()).data.user) return null;
  const raw = t.match(/https:\/\/\S+/)?.[0];
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (!["maps.app.goo.gl", "goo.gl"].includes(u.hostname) || u.port || u.username) return null;
    const res = await fetch(u, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(6000) });
    return readPoint(res.headers.get("location") ?? "");
  } catch {
    return null;
  }
}
