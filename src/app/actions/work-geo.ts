"use server";

import { revalidatePath } from "next/cache";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { placeCode, placeName, readPoint, type GeoKind, type GeoRule } from "@/lib/work-geo";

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

/** Titik sebuah tempat dari kode Google-nya, dibaca dari halaman peta sematan (embed) Google yang terbuka untuk umum. */
async function pointOf(code: string): Promise<{ lat: number; lng: number } | null> {
  const res = await fetch(`https://www.google.com/maps/embed?pb=!1m3!3m2!1m1!1s${code}`, { cache: "no-store", signal: AbortSignal.timeout(6000) });
  if (!res.ok) return null;
  // ["0x…:0x…","Nama, alamat",[lat,lng] : hanya titik yang menempel pada kode yang sama. Tengah peta di halaman itu bisa menunjuk kota lain.
  const m = (await res.text()).match(new RegExp(`"${code}","(?:[^"\\\\]|\\\\.)*",\\[(-?\\d+(?:\\.\\d+)?),(-?\\d+(?:\\.\\d+)?)\\]`));
  const p = m && { lat: Number(m[1]), lng: Number(m[2]) };
  return p && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180 && (p.lat || p.lng) ? p : null;
}

/** Titik dan nama tempat dari teks atau link Google Maps. Link pendek dibuka sekali untuk membaca alamat panjangnya. Hanya ke host Google di bawah. */
export async function findPoint(text: string): Promise<{ lat: number; lng: number; name?: string } | null> {
  const t = String(text ?? "").trim().slice(0, 2000);
  let link = t.match(/https:\/\/\S+/)?.[0] ?? "";
  const direct = readPoint(link || t, true);
  if (direct) return { ...direct, name: placeName(link) };
  const supabase = await createClient();
  if (!link || isDemoMode || !(await supabase.auth.getUser()).data.user) return readPoint(link || t);
  try {
    const u = new URL(link);
    if (["maps.app.goo.gl", "goo.gl"].includes(u.hostname) && !u.port && !u.username) {
      const res = await fetch(u, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(6000) });
      link = res.headers.get("location") ?? "";
    }
    const code = placeCode(link);
    const p = readPoint(link, true) ?? (code ? await pointOf(code).catch(() => null) : null) ?? readPoint(link);
    return p && { ...p, name: placeName(link) };
  } catch {
    return readPoint(link);
  }
}
