import "server-only";
import { isDemoMode } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { GEO_EMPTY, type GeoKind, type GeoPlace, type GeoRule } from "@/lib/work-geo";

/** Aturan lokasi untuk layar pemilik, plus titik yang sudah pernah disimpan di tempat lain. null = SQL 182 belum dijalankan. */
export async function getGeoRule(kind: GeoKind, id: string): Promise<{ rule: GeoRule; known: GeoPlace[] } | null> {
  if (isDemoMode) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("work_geo").select("workspace_id, shop_id, active, radius, places, free_users").limit(100);
  if (error) return null;
  const rows = (data ?? []) as (GeoRule & { workspace_id: string | null; shop_id: string | null })[];
  const mine = rows.find((r) => (kind === "ws" ? r.workspace_id : r.shop_id) === id);
  const known = new Map<string, GeoPlace>();
  for (const r of rows) if (r !== mine) for (const p of r.places) known.set(`${p.lat},${p.lng}`, p);
  return { rule: mine ? { active: mine.active, radius: mine.radius, places: mine.places.map((p) => ({ name: p.name, lat: p.lat, lng: p.lng })), free_users: mine.free_users } : GEO_EMPTY, known: [...known.values()].slice(0, 10) };
}
